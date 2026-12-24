import { creatureName, CREATURES, FIXTURES, ITEMS, TERRAIN } from '../engine/catalog'
import { evaluate } from '../engine/evaluate'
import { DIRS, next } from '../engine/grid'
import { step } from '../engine/step'
import { nextGas } from '../engine/terrain-rules'
import { exposure, type Ward } from '../engine/wards'
import { forecast } from '../engine/turn-changes'
import type { Action, Cause, Core, Countered, Dir, Entity, FixtureKind, GameEvent, Link, World } from '../engine/types'

export type TileState = 'safe' | 'deadly' | 'blocked' | 'protected'

export interface TileCard {
  readonly tile: number
  readonly state: TileState
  readonly name: string
  readonly text: string
  /** What else shares the tile: the ground under a creature, an item, light. */
  readonly notes: readonly string[]
  readonly causes: readonly Cause[]
  readonly countered: readonly Countered[]
  readonly sources: readonly number[]
  /** What the end of the next turn will do here, if nothing changes first. */
  readonly omens: readonly string[]
  readonly entity: Entity | null
  /** Dangers the player's own gear holds off here. */
  readonly wards: readonly Ward[]
  /** Tiles this one switches, or is switched by. */
  readonly links: readonly number[]
}

export function describeTile(world: World, tile: number): TileCard {
  const { core } = world
  const evaluation = evaluate(core)
  const info = evaluation.tiles[tile]
  const terrain = core.terrain[tile]
  const ground = TERRAIN[terrain] ?? { name: terrain, text: '' }
  const here = core.entities.filter((e) => e.at === tile)
  const entity = here.find((e) => e.type === 'creature') ?? here.find((e) => e.type === 'fixture') ?? here[0] ?? null
  const entry = entity && (entity.type === 'creature' ? CREATURES[entity.kind] : entity.type === 'fixture' ? FIXTURES[entity.kind] : ITEMS[entity.kind])
  const frozen = terrain === 'lava' ? core.timers.find((t) => t.kind === 'frozen' && t.at === tile) : undefined

  const notes: string[] = []
  if (entity?.type === 'creature') notes.push(...evaluation.creatures.get(entity.id)!.notes.map((n) => n.text))
  if (frozen) notes.push(frozen.left > 0 ? `Frozen solid for ${frozen.left} more ${frozen.left === 1 ? 'action' : 'actions'}.` : 'Frozen, but it thaws with your next action.')
  if (entry && terrain !== 'floor') notes.push(`On ${ground.name}. ${ground.text}`)
  if (info.lit) notes.push('Lit by torchlight.')

  const links = linksOf(core, tile)
  if (links.switches.length) notes.push(`Switches: ${[...new Set(links.switches.map((l) => l.name))].join(', ')}.`)
  if (links.switchedBy.length) notes.push(`Switched by the ${terrainOrFixture(core, links.switchedBy[0])}.`)

  const { deadly, warded } = exposure(world, tile)
  const blocked = info.blocked.length > 0
  const state: TileState = blocked ? 'blocked' : deadly.length ? 'deadly' : warded.length || info.countered.length ? 'protected' : 'safe'
  const causes = blocked ? info.blocked : deadly
  return {
    tile, state, notes, causes, entity,
    name: frozen && !entry ? 'Frozen Lava' : entry?.name ?? ground.name,
    text: frozen && !entry ? 'Safe while it lasts, unless active Lava is beside it.' : entry?.text ?? ground.text,
    countered: info.countered,
    wards: blocked ? [] : warded,
    links: [...links.switches.flatMap((l) => l.tiles), ...links.switchedBy].filter((t) => t !== tile),
    omens: [...gasOmen(core, tile), ...forecast(world).flatMap((e) => ('at' in e && e.at === tile ? [`After your next turn: ${omen(e)}`] : []))],
    sources: [...new Set([...causes.flatMap((c) => c.from), ...info.countered.flatMap((c) => c.from), ...warded.flatMap((w) => w.cause.from)])].filter((s) => s !== tile),
  }
}

const gasOmen = (core: Core, tile: number): string[] =>
  (!core.gas.includes(tile) && nextGas(core).includes(tile) ? ['After your next turn: Poison Gas reaches this tile.'] : [])

function terrainOrFixture(core: Core, tile: number): string {
  const fixture = core.entities.find((e) => e.type === 'fixture' && e.at === tile)
  return fixture ? FIXTURES[fixture.kind as FixtureKind]!.name : TERRAIN[core.terrain[tile]]!.name
}

/** What a tile switches, and what switches it. */
function linksOf(core: Core, tile: number): { switches: { name: string; tiles: number[] }[]; switchedBy: number[] } {
  const describe = (l: Link): { name: string; tiles: number[] } => {
    if (l.type === 'vent') return { name: 'the vents, which clear all gas', tiles: [...core.gas] }
    if (l.type === 'terrain') return { name: TERRAIN[core.terrain[l.at]]!.name, tiles: [l.at] }
    const e = core.entities.find((x) => x.id === l.id)
    if (!e) return { name: 'something that is gone', tiles: [] }
    return e.type === 'creature' ? { name: `the ${creatureName(e.kind)}'s band`, tiles: [e.at] } : { name: terrainOrFixture(core, e.at), tiles: [e.at] }
  }
  const switchers = [
    ...core.entities.flatMap((e) => (e.type === 'fixture' && e.links ? [{ at: e.at, links: e.links }] : [])),
    ...Object.entries(core.plates).map(([at, links]) => ({ at: Number(at), links })),
  ]
  return {
    switches: switchers.filter((s) => s.at === tile).flatMap((s) => s.links.map(describe)),
    switchedBy: switchers.filter((s) => s.links.some((l) => l.type !== 'vent' && describe(l).tiles.includes(tile))).map((s) => s.at),
  }
}

function omen(e: GameEvent): string {
  switch (e.type) {
    case 'transform': return `becomes a ${creatureName(e.to)}.`
    case 'revive': return `the ${creatureName(e.kind)} that fell here rises again.`
    case 'destroy': return e.rule === 'R09' ? 'destroyed in the fight between Orcs and Dwarves.' : 'crushed between two Giants.'
    default: return 'something changes here.'
  }
}

/** Every tile that is deadly or blocked because of one entity, alone or in a group. */
export function affectedBy(world: World, id: string): number[] {
  return evaluate(world.core).tiles.flatMap((t, i) => ([...t.deadly, ...t.blocked].some((c) => c.sources.includes(id)) ? [i] : []))
}

export type Forecast =
  | { readonly kind: 'fine'; readonly world: World }
  | { readonly kind: 'deadly'; readonly world: World; readonly causes: readonly Cause[] }
  | { readonly kind: 'refused'; readonly reason: string }

/** What an action would do. Uses the same function as the real turn, so the two can never disagree. */
export function foresee(world: World, action: Action): Forecast {
  const r = step(world, action)
  if (!r.ok) return { kind: 'refused', reason: r.reason }
  if (r.world.status === 'dead') return { kind: 'deadly', world: r.world, causes: r.world.death?.causes ?? [] }
  return { kind: 'fine', world: r.world }
}

/** The shortest walk that is safe at every step, judged by playing it out. */
export function walkPath(world: World, target: number): Dir[] | null {
  const queue: { world: World; path: Dir[] }[] = [{ world, path: [] }]
  const seen = new Set([world.player])
  for (const node of queue) {
    for (const dir of DIRS) {
      const to = next(world.core, node.world.player, dir)
      if (to < 0 || seen.has(to)) continue
      const f = foresee(node.world, { type: 'move', dir })
      if (f.kind !== 'fine') continue
      seen.add(to)
      const path = [...node.path, dir]
      if (to === target) return path
      if (f.world.status === 'playing') queue.push({ world: f.world, path })
    }
  }
  return null
}
