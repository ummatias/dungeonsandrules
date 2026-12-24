import { evaluate } from '../engine/evaluate'
import { solve } from '../engine/solver'
import { TREASURE } from '../engine/step'
import type { Action, CreatureKind, ItemKind, Terrain, World } from '../engine/types'
import { DoesNotFit, Draft, type Area } from './draft'
import { draftOf, ENCOUNTERS, type Encounter } from './encounters'
import { LOCKS, type Lock } from './locks'
import { Rng } from './rng'

/** Raise this when a change alters generated rooms. Saves record it (section 8.4). */
export const GENERATOR_VERSION = 5

export const ARCHETYPES = ['traversal', 'interaction', 'puzzle', 'treasure', 'challenge', 'rest', 'elite', 'boss'] as const
export type Archetype = (typeof ARCHETYPES)[number]

export interface RoomRequest {
  readonly seed: string
  readonly archetype: Archetype
  /** 1 (gentle) to 6 (brutal). */
  readonly tier: number
  readonly floor: number
}

export interface GeneratedRoom {
  readonly world: World
  readonly title: string
  readonly locks: readonly string[]
  readonly solution: readonly Action[]
  readonly fallback: boolean
}

interface Shape {
  /** Widths of the sections between barriers. */
  readonly sections: readonly number[]
  readonly h: number
  readonly locks: (rng: Rng, tier: number) => (Lock['kind'] | 'any')[]
  readonly hazards: number
  readonly treasure: number
}

const SHAPES: Record<Archetype, Shape> = {
  traversal: { sections: [9], h: 8, locks: () => [], hazards: 9, treasure: 2 },
  interaction: { sections: [4, 4], h: 8, locks: () => ['lever'], hazards: 4, treasure: 1 },
  puzzle: { sections: [4, 4], h: 8, locks: () => ['item'], hazards: 3, treasure: 1 },
  treasure: { sections: [9], h: 8, locks: () => [], hazards: 8, treasure: 5 },
  challenge: { sections: [4, 3, 3], h: 8, locks: () => ['any', 'any'], hazards: 3, treasure: 2 },
  rest: { sections: [7], h: 6, locks: () => [], hazards: 0, treasure: 0 },
  elite: { sections: [4, 4, 3], h: 9, locks: () => ['item', 'any'], hazards: 5, treasure: 3 },
  boss: { sections: [4, 3, 4], h: 9, locks: () => ['item', 'item'], hazards: 6, treasure: 0 },
}

const TITLES: Partial<Record<Archetype, readonly string[]>> = {
  traversal: ['Broken Hall', 'Narrow Way', 'Old Crossing', 'Cracked Gallery'],
  treasure: ['Forgotten Hoard', 'Gilded Trap', 'Counting Room'],
  rest: ['Quiet Alcove', 'Cold Hearth', 'Still Chamber'],
}

const ATTEMPTS = 60
/** Longer rooms are tiring rather than hard. */
const LONGEST_SOLUTION = 45
/** Rooms that need a longer search are rejected instead of shipped unproven. */
const STATE_LIMIT = 5_000

export function generateRoom(request: RoomRequest): GeneratedRoom {
  const base = `${GENERATOR_VERSION}/${request.seed}/${request.archetype}/${request.tier}/${request.floor}`
  for (let attempt = 0; attempt < ATTEMPTS; attempt++) {
    try {
      const room = tryRoom(request, new Rng(`${base}/${attempt}`))
      if (room) return room
    } catch (e) {
      if (!(e instanceof DoesNotFit)) throw e
    }
  }
  return fallbackRoom(new Rng(base))
}

const LOOT: readonly ItemKind[] = ['gold', 'gold', 'gold', 'gold', 'scroll', 'gem']

/** How often a room type uses a curated encounter, when one fits. Guardians are always curated. */
const CURATED: Partial<Record<Archetype, number>> = { boss: 1, elite: 0.25, challenge: 0.2, puzzle: 0.15 }

/** A curated encounter, turned at random, with treasure and a few extra hazards. Proven again like any other room. */
function curatedRoom(e: Encounter, { archetype, tier, floor }: RoomRequest, rng: Rng): GeneratedRoom | null {
  const d = draftOf(e)
  const area = { x0: 0, x1: d.w - 1 }
  decorate(d, rng, area, floor)
  for (let n = 0; n < Math.floor(tier / 2); n++) placeHazard(d, rng, area, Math.min(tier, 2), floor, [], true)
  for (let n = 0; n < SHAPES[archetype].treasure; n++) d.item(rng.pick(LOOT), ...d.spot(rng, area))
  const world = d.toWorld(rng.chance(0.5), rng.chance(0.5))
  const solution = validate(world, e.keysMatter)
  return solution && { world, solution, title: e.title, locks: [e.id], fallback: false }
}

function tryRoom(request: RoomRequest, rng: Rng): GeneratedRoom | null {
  const { archetype, tier, floor } = request
  const curated = ENCOUNTERS.filter((e) => e.archetypes.includes(archetype) && e.floors.includes(floor))
  if (curated.length && rng.chance(CURATED[archetype] ?? 0)) return curatedRoom(rng.pick(curated), request, rng)
  const shape = SHAPES[archetype]
  const locks = chooseLocks(shape.locks(rng, tier), tier, floor, rng)
  const d = new Draft(shape.sections.reduce((a, b) => a + b, 0) + locks.length, shape.h)
  const areas = layAreas(widen(shape.sections, locks))

  const entry = rng.int(1, d.h - 2)
  const way = rng.int(1, d.h - 2)
  d.player = d.i(0, entry)
  d.reserve(1, entry)
  d.set(d.w - 1, way, 'exit')
  d.reserve(d.w - 2, way)

  locks.forEach((lock, n) => {
    lock.build(d, { x: areas[n].x1 + 1, y: rng.int(1, d.h - 2), before: areas[n], after: areas[n + 1], rng })
  })
  for (const area of areas) decorate(d, rng, area, floor)
  const hazards = shape.hazards && shape.hazards + Math.floor(tier / 2)
  for (let n = 0; n < hazards; n++) placeHazard(d, rng, rng.pick(areas), tier, floor, locks)
  for (let n = 0; n < shape.treasure; n++) d.item(rng.pick(LOOT), ...d.spot(rng, rng.pick(areas)))

  const world = d.toWorld(rng.chance(0.5), rng.chance(0.5))
  const solution = validate(world, locks.length > 0)
  if (!solution) return null
  if (archetype === 'traversal' && solution.length < d.w + 1) return null
  return {
    world, solution, fallback: false,
    locks: locks.map((l) => l.id),
    title: locks.length ? locks[locks.length - 1].title : rng.pick(TITLES[archetype] ?? ['Chamber']),
  }
}

/** Gives a lock the approach it asks for by narrowing the section behind it. The room keeps its size. */
function widen(sections: readonly number[], locks: readonly Lock[]): number[] {
  const widths = [...sections]
  locks.forEach((lock, n) => {
    const extra = (lock.approach ?? 0) - widths[n]
    if (extra <= 0) return
    if (widths[n + 1] - extra < 2) throw new DoesNotFit(`approach of ${lock.id}`)
    widths[n] += extra
    widths[n + 1] -= extra
  })
  return widths
}

function layAreas(sections: readonly number[]): Area[] {
  let x = 0
  return sections.map((width) => {
    const area = { x0: x, x1: x + width - 1 }
    x += width + 1
    return area
  })
}

function chooseLocks(wanted: (Lock['kind'] | 'any')[], tier: number, floor: number, rng: Rng): Lock[] {
  const chosen: Lock[] = []
  for (const kind of wanted) {
    const fits = LOCKS.filter((l) => (kind === 'any' || l.kind === kind) && l.tier <= tier + 1 && (l.floor ?? 0) <= floor && !chosen.includes(l))
    // Prefer locks near the room's tier, so later rooms keep introducing harder ones.
    const best = fits.filter((l) => l.tier >= tier - 2)
    chosen.push(rng.pick(best.length ? best : fits))
  }
  return chosen
}

/** Returns a proven solution, or null when the room breaks any rule of section 8.3. */
export function validate(world: World, keysMustMatter: boolean): Action[] | null {
  if (evaluate(world.core).tiles[world.player].deadly.length) return null
  const result = solve(world, { maxStates: STATE_LIMIT })
  if (result.status !== 'solved' || result.path.length > LONGEST_SOLUTION) return null
  if (keysMustMatter) {
    const tools = world.core.entities.filter((e) => (e.type === 'pickup' && !TREASURE.has(e.kind as ItemKind)) || (e.type === 'fixture' && (e.kind === 'lever' || e.kind === 'bell')))
    for (const tool of tools) {
      const entities = tool.type === 'pickup' || tool.kind === 'bell'
        ? world.core.entities.filter((e) => e !== tool)
        : world.core.entities.map((e) => (e === tool && e.type === 'fixture' ? { ...e, links: [] } : e))
      if (solve({ ...world, core: { ...world.core, entities } }, { maxStates: STATE_LIMIT }).status !== 'unsolvable') return null
    }
  }
  if (keysMustMatter && Object.keys(world.core.plates).length) {
    if (solve({ ...world, core: { ...world.core, plates: {} } }, { maxStates: STATE_LIMIT }).status !== 'unsolvable') return null
  }
  return result.path
}

/** Harmless variety underfoot, by floor. */
const GROUND: readonly (readonly Terrain[])[] = [['rubble', 'rubble', 'moss', 'shadow'], ['rubble', 'planks', 'drymoss', 'shadow'], ['moss', 'rubble', 'shadow', 'reflect_cw', 'reflect_ccw']]

function decorate(d: Draft, rng: Rng, area: Area, floor: number): void {
  const n = rng.int(1, 3)
  const ground = GROUND[Math.min(floor, GROUND.length - 1)]
  for (let k = 0; k < n; k++) {
    const [x, y] = d.spot(rng, area)
    d.terrain[d.i(x, y)] = rng.pick(ground)
  }
}

type Put = (d: Draft, x: number, y: number, rng: Rng) => void
const lone = (kind: CreatureKind): Put => (d, x, y) => { d.creature(kind, x, y) }
/** A creature with a companion on a free tile beside it, when there is one. */
const pair = (kind: CreatureKind, mate: (d: Draft, x: number, y: number, rng: Rng) => void): Put => (d, x, y, rng) => {
  d.creature(kind, x, y)
  const [dx, dy] = rng.pick([[1, 0], [0, 1], [-1, 0], [0, -1]])
  if (d.isFree(x + dx, y + dy)) mate(d, x + dx, y + dy, rng)
}

const HAZARDS: readonly { readonly tier: number; readonly floor?: number; readonly put: (d: Draft, x: number, y: number, rng: Rng) => void }[] = [
  { tier: 1, put: (d, x, y) => { d.creature('skeleton', x, y) } },
  { tier: 1, put: (d, x, y) => { d.set(x, y, 'spikes') } },
  { tier: 1, put: (d, x, y) => { d.set(x, y, 'wall') } },
  { tier: 1, put: (d, x, y, rng) => { d.creature(rng.pick<CreatureKind>(['goblin', 'wolf', 'rat']), x, y) } },
  { tier: 1, put: (d, x, y, rng) => {
    d.creature('wolf', x, y)
    const [dx, dy] = rng.pick([[1, 0], [0, 1]])
    if (d.isFree(x + dx, y + dy)) d.creature('wolf', x + dx, y + dy)
  } },
  { tier: 1, put: (d, x, y) => { d.set(x, y, 'lava') } },
  { tier: 2, put: (d, x, y) => { d.creature('wraith', x, y) } },
  { tier: 2, put: (d, x, y) => { d.creature('mimic', x, y) } },
  { tier: 3, put: (d, x, y) => { d.creature('mage', x, y) } },
  { tier: 1, put: lone('snake') },
  { tier: 1, put: (d, x, y) => { d.set(x, y, 'pit') } },
  { tier: 1, put: (d, x, y) => { d.set(x, y, 'swamp') } },
  { tier: 1, floor: 2, put: (d, x, y) => { d.set(x, y, 'water') } },
  { tier: 2, put: lone('mummy') },
  { tier: 2, put: lone('spider') },
  { tier: 2, put: pair('zombie', lone('zombie')) },
  { tier: 2, put: pair('mage', (d, x, y) => { d.item('scroll', x, y) }) },
  { tier: 1, put: pair('thief', (d, x, y) => { d.item('gold', x, y) }) },
  { tier: 1, floor: 1, put: lone('ogre') },
  { tier: 2, floor: 1, put: lone('ooze') },
  { tier: 2, floor: 1, put: lone('troll') },
  { tier: 2, floor: 1, put: pair('orc', lone('orc')) },
  { tier: 2, floor: 1, put: pair('dwarf', lone('orc')) },
  { tier: 2, floor: 1, put: lone('giant') },
  { tier: 3, floor: 1, put: lone('minotaur') },
  { tier: 3, floor: 1, put: lone('gargoyle') },
  { tier: 3, floor: 1, put: lone('witch') },
  { tier: 3, floor: 1, put: lone('medusa') },
  { tier: 2, floor: 2, put: lone('demon') },
  { tier: 2, floor: 2, put: lone('wisp') },
  { tier: 3, floor: 2, put: pair('vampire', (d, x, y, rng) => { d.creature(rng.pick<CreatureKind>(['thief', 'cultist', 'bandit']), x, y) }) },
  { tier: 3, floor: 2, put: lone('banshee') },
  { tier: 3, floor: 2, put: lone('golem') },
  { tier: 3, floor: 2, put: lone('cyclops') },
  { tier: 4, floor: 2, put: lone('oracle') },
  { tier: 5, floor: 2, put: lone('reaper') },
]

function placeHazard(d: Draft, rng: Rng, area: Area, tier: number, floor: number, locks: readonly Lock[], calm = false): void {
  // Curated rooms rely on exact counts and sight lines, so their extras never touch either.
  if (calm) {
    const [x, y] = d.spot(rng, area)
    d.set(x, y, rng.pick(['spikes', 'pit', 'swamp'] as const))
    return
  }
  const ratsMatter = locks.some((l) => l.id === 'rat-gate')
  const options = HAZARDS.filter((h) => h.tier <= tier && (h.floor ?? 0) <= floor && !(ratsMatter && h === HAZARDS[3]))
  const [x, y] = d.spot(rng, area)
  // Half the time, use what this floor introduced, so each floor has its own cast.
  const fresh = options.filter((h) => h.floor === floor)
  rng.pick(floor > 0 && fresh.length && rng.chance(0.5) ? fresh : options).put(d, x, y, rng)
}

/** An open room with a single Skeleton. Used only when every attempt fails, so a floor can always be built. */
function fallbackRoom(rng: Rng): GeneratedRoom {
  const d = new Draft(7, 5)
  d.player = d.i(0, 2)
  d.set(6, 2, 'exit')
  d.creature('skeleton', 3, rng.int(1, 3))
  const world = d.toWorld(false, rng.chance(0.5))
  const solution = validate(world, false)
  if (!solution) throw new Error('The fallback room must always be winnable')
  return { world, solution, title: 'Empty Hall', locks: [], fallback: true }
}
