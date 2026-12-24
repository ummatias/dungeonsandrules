import { creatureNoun, fixtureNoun, terrainNoun } from './catalog'
import { CREATURE_RULES, groupRules } from './creature-rules'
import { at, DIRS, next, orth, xOf, yOf } from './grid'
import { floorTurn, trace } from './rays'
import { golemProtection, suppress } from './suppress'
import { terrainRules } from './terrain-rules'
import type {
  Beam, Cause, Core, Creature, CreatureInfo, CreatureKind, Dir, Entity, Evaluation, Fixture, HazardCategory, RuleId, Terrain, TileInfo,
} from './types'

const BLOCKING: ReadonlySet<Terrain> = new Set<Terrain>(['wall', 'door', 'water'])
const OPAQUE: ReadonlySet<Terrain> = new Set<Terrain>(['wall', 'door'])
/** Fixtures small enough to step over. */
const FLAT_FIXTURES: ReadonlySet<string> = new Set(['torch', 'mirror'])

export const blocksMovement = (t: Terrain): boolean => BLOCKING.has(t)
export const isOpaque = (t: Terrain): boolean => OPAQUE.has(t)
export const isSolidFixture = (f: Fixture): boolean => !FLAT_FIXTURES.has(f.kind)

/** The tiles an entity stands on. A Titan covers 2x2, with `at` as its north-west tile. */
export function footprint(core: Core, e: Entity): number[] {
  if (e.kind !== 'titan') return [e.at]
  const x = xOf(core, e.at)
  const y = yOf(core, e.at)
  return [e.at, at(core, x + 1, y), at(core, x, y + 1), at(core, x + 1, y + 1)].filter((i) => i >= 0)
}

const NO_TILES: ReadonlySet<number> = new Set()

/** Shared by every tile nothing happens to. Most tiles are quiet, and the solver evaluates thousands of rooms. */
const QUIET: TileInfo = Object.freeze({ deadly: [], blocked: [], countered: [], lit: false })
const QUIET_LIT: TileInfo = Object.freeze({ ...QUIET, lit: true })

/** A lethal effect made by a creature. It can still be cancelled before it reaches the tile. */
export interface Effect {
  readonly tile: number
  readonly emitter: Creature
  readonly cause: Cause
  /** The rule behind the effect. The cause of a copied effect names R05 instead. */
  readonly rule: RuleId
  /** The kind whose rule made this effect; differs from the emitter's for a Mimic. */
  readonly as: CreatureKind
  counter?: { rule: RuleId; text: string; from: number[] }
}

/** A creature together with a kind it currently acts as. */
export interface Role {
  readonly creature: Creature
  readonly kind: CreatureKind
  readonly source: Creature
}

/** Working state for one evaluation. Rules read the core through it and add effects to it. */
export class Room {
  readonly tiles: TileInfo[]
  readonly lit: boolean[]
  readonly creatures: Creature[]
  readonly fixtures: Fixture[]
  readonly effects: Effect[] = []
  readonly beams: Beam[] = []
  readonly occupant = new Map<number, Creature>()
  readonly petrified = new Set<string>()
  /** Creatures that cannot be neutralized, with the Golem that shields each. */
  protectedBy = new Map<string, Creature>()
  readonly notes = new Map<string, { rule: RuleId; text: string; from: number[] }[]>()
  roles: Role[] = []
  readonly smoke: ReadonlySet<number>
  /** Creatures a ringing Bell silences. */
  readonly hushed = new Set<string>()

  constructor(readonly core: Core) {
    this.tiles = Array<TileInfo>(core.terrain.length).fill(QUIET)
    this.lit = Array<boolean>(core.terrain.length).fill(false)
    this.creatures = core.entities.filter((e) => e.type === 'creature')
    this.fixtures = core.entities.filter((e) => e.type === 'fixture')
    this.smoke = new Set(core.timers.filter((t) => t.kind === 'smoke').map((t) => t.at))
    for (const c of this.creatures) for (const i of footprint(core, c)) this.occupant.set(i, c)
  }

  /** The tile's own record, created the first time something happens to it. */
  tile(i: number): TileInfo {
    if (this.tiles[i] === QUIET) this.tiles[i] = { deadly: [], blocked: [], countered: [], lit: false }
    return this.tiles[i]
  }

  /** What a creature sees in one direction: up to a Wall or smoke. A Titan can be seen, but nothing behind it can. */
  sight(from: number, dir: Dir): number[] {
    return this.smoke.size ? this.line(from, dir, this.smoke) : this.line(from, dir)
  }

  /** Like sight, but smoke does not matter. Light, webs and sound use this. */
  line = (from: number, dir: Dir, smoke: ReadonlySet<number> = NO_TILES): number[] => {
    const path: number[] = []
    if (smoke.has(from)) return path
    for (let i = next(this.core, from, dir); i >= 0 && !isOpaque(this.core.terrain[i]) && !smoke.has(i); i = next(this.core, i, dir)) {
      path.push(i)
      if (this.occupant.get(i)?.kind === 'titan') break
    }
    return path
  }

  neutralized(c: Creature): boolean {
    return (c.neutral === 'full' || this.hushed.has(c.id)) && !this.protectedBy.has(c.id)
  }

  active(c: Creature): boolean {
    return !this.petrified.has(c.id) && !this.neutralized(c)
  }

  /** Passable ground with no creature or solid fixture on it. */
  isEmptyFloor(i: number): boolean {
    return !blocksMovement(this.core.terrain[i]) && !this.occupant.has(i)
      && !this.fixtures.some((f) => f.at === i && isSolidFixture(f))
  }

  emptyBeside(i: number): number[] {
    return orth(this.core, i).filter((n) => this.isEmptyFloor(n))
  }

  note(c: Creature, rule: RuleId, text: string, from: number[]): void {
    const list = this.notes.get(c.id) ?? []
    list.push({ rule, text, from })
    this.notes.set(c.id, list)
  }

  /** Adds a lethal effect. Effects from a Mimic are reported as R05 and name what it copies. */
  lethal(role: Role, tile: number, rule: RuleId, category: HazardCategory, text: string, partners: readonly Creature[] = []): void {
    // R12: nothing a creature does reaches an Oracle. Walls and water stay blocked, never deadly.
    if (this.occupant.get(tile)?.kind === 'oracle' || blocksMovement(this.core.terrain[tile])) return
    if (this.effects.some((e) => e.tile === tile && e.emitter === role.creature && e.rule === rule && e.as === role.kind)) return
    const copied = role.source !== role.creature
    const others = partners.filter((p) => p !== role.creature)
    const involved = copied ? [role.creature, role.source, ...others.filter((p) => p !== role.source)] : [role.creature, ...others]
    const members = copied ? involved : [...involved].sort((a, b) => this.creatures.indexOf(a) - this.creatures.indexOf(b))
    this.effects.push({
      tile,
      emitter: role.creature,
      rule,
      as: role.kind,
      cause: {
        rule: copied ? 'R05' : rule,
        category,
        sources: members.map((m) => m.id),
        from: members.map((m) => m.at),
        text: copied ? `O Mímico age como ${creatureNoun(role.kind).the} que ele vê. ${text}` : text,
      },
    })
  }

  hazard(tile: number, rule: RuleId, category: HazardCategory, from: number[], text: string, sources: string[] = []): void {
    this.tile(tile).deadly.push({ rule, category, sources, from, text })
  }

  block(tile: number, rule: RuleId, category: HazardCategory, from: number[], text: string, sources: string[] = []): void {
    this.tile(tile).blocked.push({ rule, category, sources, from, text })
  }
}

const cache = new WeakMap<Core, Evaluation>()

/** The state of every tile, derived only from the core. Cached per core object, because cores never change. */
export function evaluate(core: Core): Evaluation {
  let result = cache.get(core)
  if (!result) {
    result = compute(core)
    cache.set(core, result)
  }
  return result
}

function compute(core: Core): Evaluation {
  const room = new Room(core)
  spreadLight(room)
  ringBells(room)
  // A Golem that Medusa turns to stone stops shielding others, so protection is worked out again afterwards.
  room.protectedBy = golemProtection(room)
  petrify(room)
  room.protectedBy = golemProtection(room)
  for (const [id, golem] of room.protectedBy) {
    if (id === golem.id) continue
    room.note(room.creatures.find((c) => c.id === id)!, 'R20', 'Está alinhado com um Golem, então nada pode neutralizar esta criatura.', [golem.at])
  }
  assignRoles(room)
  for (const role of room.roles) CREATURE_RULES[role.kind]?.(room, role)
  groupRules(room)
  suppress(room)
  settle(room)
  blockTiles(room)
  terrainRules(room)
  return {
    tiles: room.tiles.map((t, i) => (!room.lit[i] ? t : t === QUIET ? QUIET_LIT : { ...t, lit: true })),
    beams: room.beams,
    creatures: new Map(room.creatures.map((c): [string, CreatureInfo] => [c.id, {
      active: room.active(c),
      petrified: room.petrified.has(c.id),
      neutralized: room.neutralized(c),
      actsAs: room.roles.filter((r) => r.creature === c).map((r) => r.kind),
      notes: room.notes.get(c.id) ?? [],
    }])),
  }
}

function spreadLight(room: Room): void {
  const prisms = new Map(room.fixtures.filter((f) => f.kind === 'prism').map((f) => [f.at, f.turn ?? 'cw']))
  const lights = [
    ...room.fixtures.filter((f) => f.kind === 'torch' && f.on),
    ...room.core.timers.filter((t) => t.kind === 'flare').map((t) => ({ id: 'flare', at: t.at })),
  ]
  for (const torch of lights) {
    room.lit[torch.at] = true
    for (const dir of DIRS) {
      const path = trace(torch.at, dir, (i) => prisms.get(i) ?? floorTurn(room, i), room.line)
      for (const i of path) room.lit[i] = true
      if (path.length) room.beams.push({ kind: 'light', source: torch.id, path: [torch.at, ...path] })
    }
  }
}

/** R35. Sound crosses creatures and smoke but not Walls. */
function ringBells(room: Room): void {
  for (const bell of room.core.timers) {
    if (bell.kind !== 'bell') continue
    for (const dir of DIRS) {
      for (const i of room.line(bell.at, dir)) {
        const heard = room.occupant.get(i)
        if (heard && !room.hushed.has(heard.id)) {
          room.hushed.add(heard.id)
          room.note(heard, 'R35', 'O Sino paralisa esta criatura por um momento.', [bell.at])
        }
      }
    }
  }
}

/** R21 and R22. Reflections settle first, then every remaining gaze lands at the same moment. */
function petrify(room: Room): void {
  const gazing = room.creatures.filter((c) => c.kind === 'medusa' && room.active(c))
  const mirrors = room.fixtures.filter((f) => f.kind === 'mirror')
  const looking: { medusa: Creature; paths: number[][] }[] = []
  for (const medusa of gazing) {
    const paths = DIRS.map((d) => trace(medusa.at, d, (i) => floorTurn(room, i), (from, dir) => room.sight(from, dir)))
    const mirror = mirrors.find((m) => paths.some((p) => p.includes(m.at)))
    if (mirror) {
      room.petrified.add(medusa.id)
      room.note(medusa, 'R22', 'O Espelho devolveu o olhar da Medusa. Ela virou pedra, e a célula dela é segura.', [mirror.at])
      room.beams.push({ kind: 'gaze', source: medusa.id, path: [mirror.at, medusa.at] })
    } else looking.push({ medusa, paths })
  }
  const struck = new Map<Creature, Creature>()
  for (const { medusa, paths } of looking) {
    for (const path of paths) {
      if (path.length) room.beams.push({ kind: 'gaze', source: medusa.id, path: [medusa.at, ...path] })
      for (const i of path) {
        const victim = room.occupant.get(i)
        if (victim && victim.kind !== 'oracle' && !struck.has(victim)) struck.set(victim, medusa)
      }
    }
  }
  for (const [victim, medusa] of struck) {
    if (room.petrified.has(victim.id)) continue
    room.petrified.add(victim.id)
    for (const i of footprint(room.core, victim)) {
      room.block(i, 'R21', 'line', [medusa.at], `${creatureNoun(victim.kind).The} virou pedra sob o olhar da Medusa. Bloqueia o caminho e não faz mais nada.`, [medusa.id])
    }
    room.note(victim, 'R21', 'Virou pedra sob o olhar da Medusa.', [medusa.at])
  }
}

/** R05 and R06. Each active creature acts as itself; a Mimic acts as whatever it sees nearest. */
function assignRoles(room: Room): void {
  for (const creature of room.creatures) {
    if (!room.active(creature)) continue
    if (creature.kind !== 'mimic') {
      room.roles.push({ creature, kind: creature.kind, source: creature })
      continue
    }
    const seen = DIRS.flatMap((d) => {
      const path = room.sight(creature.at, d)
      const distance = path.findIndex((i) => room.occupant.has(i) && room.occupant.get(i)!.kind !== 'mimic')
      return distance < 0 ? [] : [{ distance, source: room.occupant.get(path[distance])! }]
    })
    const nearest = Math.min(...seen.map((s) => s.distance))
    const sources = seen.filter((s) => s.distance === nearest).map((s) => s.source)
    if (!sources.length) room.note(creature, 'R05', 'Não vê nenhuma criatura para imitar, então é inofensivo.', [])
    for (const source of sources) {
      const copies = room.active(source)
      room.note(creature, 'R05', copies ? `Age como ${creatureNoun(source.kind).the} que ele vê.` : `Imita ${creatureNoun(source.kind).the} que ele vê, que está sem efeito, então é inofensivo.`, [source.at])
      if (copies && !room.roles.some((r) => r.creature === creature && r.kind === source.kind)) {
        room.roles.push({ creature, kind: source.kind, source })
      }
    }
  }
}

export function litBy(room: Room, tile: number): number[] {
  return room.beams.filter((b) => b.kind === 'light' && b.path.includes(tile)).slice(0, 1).map((b) => b.path[0])
}

function settle(room: Room): void {
  for (const { tile, cause, counter } of room.effects) {
    if (counter) room.tile(tile).countered.push({ cause, ...counter })
    else room.tile(tile).deadly.push(cause)
  }
}

function blockTiles(room: Room): void {
  room.core.terrain.forEach((t, i) => {
    if (blocksMovement(t)) room.block(i, t === 'water' ? 'R48' : 'R46', 'terrain', [i], `${terrainNoun(t).The} bloqueia o caminho.`)
  })
  for (const f of room.fixtures) {
    if (isSolidFixture(f)) room.block(f.at, 'R43', 'terrain', [f.at], `${fixtureNoun(f.kind).The} bloqueia o caminho. Fique ao lado para usar.`, [f.id])
  }
}

