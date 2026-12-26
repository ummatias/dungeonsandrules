import { evaluate } from '../engine/evaluate'
import { DIRS, next, orth, xOf, yOf } from '../engine/grid'
import { exposure } from '../engine/wards'
import type { Core, World } from '../engine/types'
import { Rng } from './rng'
import { content, KINDS, type Kind } from './content'
import { settle, type Page, type Settled } from './page'
import { enter } from './play'

/** Raise this when a change alters which page a seed gives. */
export const GENERATOR_VERSION = 1

export interface FloorPlan {
  readonly h: number
  /** Cells on the route that look deadly but are safe. */
  readonly tricks: number
  /** Cells beside the route that look safe but are not. */
  readonly traps: number
  /** One of each group should appear, so every floor teaches its rules. */
  readonly must: readonly (readonly Kind[])[]
}

export const WIDTH = 8
export const FLOORS: readonly FloorPlan[] = [
  { h: 14, tricks: 2, traps: 8, must: [['orc'], ['dwarf'], ['wolf'], ['lava'], ['thief'], ['snake', 'mummy'], ['zombie'], ['rat']] },
  { h: 20, tricks: 4, traps: 14, must: [['orc'], ['dwarf'], ['wolf'], ['vampire'], ['cultist'], ['giant'], ['mage', 'torch'], ['wraith'], ['wisp'], ['shadow'], ['bow'], ['spider']] },
  { h: 28, tricks: 6, traps: 22, must: [['orc'], ['dwarf'], ['vampire'], ['giant'], ['mimic'], ['reaper', 'demon'], ['cyclops', 'medusa', 'minotaur'], ['mirror', 'oracle'], ['gargoyle', 'banshee'], ['witch', 'ogre'], ['molotov', 'bow'], ['wisp', 'electric'], ['wraith']] },
]

/** Infinite mode starts after the last floor, and every maze has this many rows more than the one before. */
const GROWTH = 2
/** Rows of the sections a larger maze is put together from. Searching a whole one at once takes far too long. */
const SECTION = 10

export function planOf(floor: number): FloorPlan {
  if (floor < FLOORS.length) return FLOORS[floor]
  const last = FLOORS[FLOORS.length - 1]
  return scaled(last, last.h + GROWTH * (floor - FLOORS.length + 1))
}
const scaled = (plan: FloorPlan, h: number): FloorPlan =>
  ({ ...plan, h, tricks: Math.round((plan.tricks * h) / plan.h), traps: Math.round((plan.traps * h) / plan.h) })

export interface Grid {
  readonly page: Page
  /** A way out, proven by walking it through the engine. */
  readonly route: readonly number[]
}

const TREASURE: ReadonlySet<Kind> = new Set<Kind>(['gold', 'gem', 'scroll'])
const MOVES = 2_000
const RESTARTS = 60
/** Attempts at one section, and at joining the sections, before trying others. */
const REPAIRS = 1_000

export function generateGrid(seed: string, floor: number): Grid {
  for (let n = 0; n < RESTARTS; n++) {
    const rng = new Rng(`${seed}/${floor}/${n}`)
    const plan = planOf(floor)
    const grid = floor < FLOORS.length ? new Search(rng, floor, plan, layRoute(rng, WIDTH, plan.h)).run() : join(rng, floor, plan)
    if (grid) return grid
  }
  throw new Error(`No page found for seed "${seed}", floor ${floor + 1}`)
}

/** Solves a large maze section by section, puts them under each other and mends what goes wrong where they meet. */
function join(rng: Rng, floor: number, plan: FloorPlan): Grid | null {
  const count = Math.max(2, Math.round(plan.h / SECTION))
  const cells: Kind[] = []
  const route: number[] = []
  for (let n = 0; n < count; n++) {
    const h = Math.floor((plan.h * (n + 1)) / count) - Math.floor((plan.h * n) / count)
    // Each group of kinds belongs to one section, so that together they have them all.
    const part: FloorPlan = { ...scaled(plan, h), must: plan.must.filter((_, i) => i % count === n) }
    const from = route.length ? route[route.length - 1] % WIDTH : undefined
    let solved: Grid | null = null
    for (let k = 0; k < RESTARTS && !solved; k++) solved = new Search(rng, floor, part, layRoute(rng, WIDTH, h, from)).run()
    if (!solved) return null
    const above = cells.length
    // Only the first Start and the last Exit are real.
    cells.push(...solved.page.cells.map((k): Kind => ((k === 'start' && n > 0) || (k === 'exit' && n < count - 1) ? 'moss' : k)))
    route.push(...solved.route.map((i) => i + above))
  }
  return new Search(rng, floor, plan, route).mend(cells)
}

/** A route that never touches itself, so every step along it is a real choice. */
export function layRoute(rng: Rng, w: number, h: number, from?: number): number[] {
  let x = from ?? rng.int(0, w - 1)
  let y = 0
  const route = [y * w + x]
  const go = (dx: number, dy: number, n: number): void => {
    for (let k = 0; k < n; k++) route.push((y += dy) * w + (x += dx))
  }
  while (y < h - 1) {
    const to = rng.pick(Array.from({ length: w }, (_, i) => i).filter((i) => Math.abs(i - x) >= 2))
    if (y > 0 || rng.chance(0.5)) go(Math.sign(to - x), 0, Math.abs(to - x))
    const left = h - 1 - y
    go(0, 1, left <= 3 ? left : rng.int(2, 3))
  }
  return route
}

/** Walks the route through the engine exactly as a player would. */
export function proves(page: Page, route: readonly number[]): boolean {
  let { world } = settle(page)
  for (const tile of route.slice(1)) {
    const r = enter(page, world, tile)
    if (r.type !== 'moved') return false
    world = r.world
  }
  return world.status === 'won'
}

interface Judged {
  readonly cost: number
  /** Cells worth changing next. */
  readonly sore: readonly number[]
  readonly sound: boolean
}

const looksSafe = (k: Kind): boolean => content(k).looks === 'safe'
const isOpen = (core: Core, i: number): boolean => {
  const t = evaluate(core).tiles[i]
  return !t.deadly.length && !t.blocked.length
}

/** Steps from `from` to `to` over the given cells, or -1. */
function distance(size: Pick<Page, 'w' | 'h'>, from: number, to: number, open: (i: number) => boolean): number {
  const seen = new Map([[from, 0]])
  for (const at of seen.keys()) {
    if (at === to) return seen.get(at)!
    for (const n of orth(size, at)) if (!seen.has(n) && open(n)) seen.set(n, seen.get(at)! + 1)
  }
  return -1
}

class Search {
  private readonly onRoute: ReadonlySet<number>
  private readonly free: readonly number[]
  private readonly kinds: readonly Kind[]
  private readonly bag: readonly Kind[]
  private readonly calmBag: readonly Kind[]

  constructor(private readonly rng: Rng, floor: number, private readonly plan: FloorPlan, private readonly route: readonly number[]) {
    this.onRoute = new Set(route)
    this.free = route.slice(1, -1)
    this.kinds = KINDS.filter((k) => content(k).weight > 0 && content(k).floor <= floor)
    this.bag = this.kinds.flatMap((k) => Array<Kind>(Math.round(content(k).weight * 2)).fill(k))
    this.calmBag = this.bag.filter((k) => looksSafe(k))
  }

  run(): Grid | null {
    const { rng, route, plan } = this
    const cells = Array.from({ length: WIDTH * plan.h }, (_, i): Kind => rng.pick(this.onRoute.has(i) ? this.calmBag : this.bag))
    cells[route[0]] = 'start'
    cells[route[route.length - 1]] = 'exit'
    return this.improve(cells, MOVES, 1.2)
  }

  /** Starts from a page that is nearly right, so it changes little. */
  mend(cells: readonly Kind[]): Grid | null {
    return this.improve(cells, REPAIRS, 0.2)
  }

  private improve(cells: readonly Kind[], moves: number, warmth: number): Grid | null {
    const { rng, route } = this
    let now = this.judge(cells)
    for (let n = 0; n < moves; n++) {
      // The longer the search runs, the more small blemishes it accepts.
      if (now.sound && now.cost < 1 + (3 * n) / moves) break
      const heat = warmth * (1 - n / moves) ** 2 + 0.02
      const tried = this.change(cells, now)
      const then = this.judge(tried)
      if (then.cost <= now.cost || rng.chance(Math.exp((now.cost - then.cost) / heat))) {
        cells = tried
        now = then
      }
    }
    const page = this.page(cells)
    return now.sound && proves(page, route) ? { page, route } : null
  }

  private page(cells: readonly Kind[]): Page {
    return { w: WIDTH, h: this.plan.h, cells }
  }

  private set(cells: readonly Kind[], changes: readonly (readonly [number, Kind])[]): Kind[] {
    const out = [...cells]
    for (const [i, k] of changes) if (i >= 0 && content(out[i]).weight > 0) out[i] = k
    return out
  }

  private change(cells: readonly Kind[], now: Judged): Kind[] {
    const { rng } = this
    if (rng.chance(0.2)) return this.set(cells, this.stamp())
    const at = now.sore.length && rng.chance(0.65) ? rng.pick(now.sore) : rng.int(0, cells.length - 1)
    return this.set(cells, [[at, rng.pick(this.onRoute.has(at) && rng.chance(0.7) ? this.calmBag : this.bag)]])
  }

  /** Several cells at once that only make sense together. Random single changes would rarely find them. */
  private stamp(): (readonly [number, Kind])[] {
    const { rng, plan } = this
    const size = { w: WIDTH, h: plan.h }
    const n = rng.int(0, this.free.length - 1)
    const at = this.free[n]
    const off = orth(size, at).filter((i) => !this.onRoute.has(i))
    const beast = rng.pick(this.bag.filter((k) => content(k).looks === 'deadly' && 'creature' in content(k).holds))
    const has = (k: Kind): boolean => this.kinds.includes(k)
    const ideas: (() => (readonly [number, Kind])[])[] = [
      () => {                                                       // A fight the player walks through
        const [weak, strong]: Kind[] = rng.shuffle(['orc', 'dwarf'])
        const a = rng.pick(off)
        const b = rng.pick(orth(size, a).filter((i) => i !== at && !this.onRoute.has(i)).concat(-1))
        return [[at, weak], [a, strong], [b, strong]]
      },
      () => {                                                       // A pack or horde beside the route
        const k: Kind = rng.pick(['wolf', 'wolf', 'zombie'])
        const a = rng.pick(off)
        return [[a, k], [rng.pick(orth(size, a).filter((i) => !this.onRoute.has(i)).concat(-1)), k]]
      },
      () => {                                                       // Treasure beside a Thief
        const a = rng.pick(off)
        return [[a, rng.pick(['gold', 'gem'])], [rng.pick(orth(size, a).filter((i) => i !== at)), 'thief']]
      },
    ]
    if (has('giant')) {
      ideas.push(() => {
        const ends = [this.reach(at, rng.pick(['E', 'N'])), []] as number[][]
        const dir = rng.chance(0.5) ? (['W', 'E'] as const) : (['N', 'S'] as const)
        ends[0] = this.reach(at, dir[0])
        ends[1] = this.reach(at, dir[1])
        if (!ends[0].length || !ends[1].length) return []
        return [[at, beast], [rng.pick(ends[0]), 'giant'], [rng.pick(ends[1]), 'giant']]
      })
      ideas.push(() => {                                            // A bite that reaches the edge of the route
        const a = rng.pick(off)
        return [[a, rng.pick(['cultist', 'thief', 'bandit'])], [rng.pick(orth(size, a).filter((i) => !this.onRoute.has(i)).concat(-1)), 'vampire']]
      })
      ideas.push(() => [[at, 'shadow'], [rng.pick([...this.reach(at, 'N'), ...this.reach(at, 'E'), ...this.reach(at, 'S'), ...this.reach(at, 'W')]), 'torch']])
      ideas.push(() => {                                            // A Bow, and its target further along
        const later = this.free.slice(n + 1).filter((i) => {
          const dx = Math.abs(xOf(size, i) - xOf(size, at))
          const dy = Math.abs(yOf(size, i) - yOf(size, at))
          return dx + dy === 5 && dx * dy === 0
        })
        return later.length ? [[at, 'bow'], [rng.pick(later), beast]] : []
      })
      ideas.push(() => [[rng.pick(off), 'wraith'], [rng.int(0, WIDTH * plan.h - 1), 'mage']])
    }
    if (has('molotov')) {
      ideas.push(() => (n + 1 < this.free.length ? [[at, 'molotov'], [this.free[n + 1], beast]] : []))
      ideas.push(() => {
        const line = this.reach(at, rng.pick(DIRS))
        return line.length ? [[at, 'medusa'], [rng.pick(line), 'mirror']] : []
      })
      ideas.push(() => (n + 3 < this.free.length ? [[at, 'mask'], [this.free[n + 1], beast], [this.free[n + 2], beast]] : []))
      ideas.push(() => [[at, 'electric']])
    }
    return off.length ? rng.pick(ideas)() : []
  }

  /** Cells off the route in one direction. */
  private reach(from: number, dir: 'N' | 'E' | 'S' | 'W'): number[] {
    const size = { w: WIDTH, h: this.plan.h }
    const out: number[] = []
    for (let i = next(size, from, dir); i >= 0; i = next(size, i, dir)) if (!this.onRoute.has(i)) out.push(i)
    return out
  }

  /** Lower is better. A page is sound when its route works and no easy way around the puzzle exists. */
  private judge(cells: readonly Kind[]): Judged {
    const page = this.page(cells)
    const { route, plan } = this
    const settled = settle(page)
    if (!settled.stable) return { cost: 500, sore: cells.flatMap((k, i) => (k === 'troll' ? [i] : [])), sound: false }
    const sore: number[] = []
    const end = route[route.length - 1]

    const { broken, tricks, last } = this.walk(page, settled, sore)
    let cost = broken * 6
    const unfair = isOpen(settled.world.core, route[0]) ? 0 : 1
    cost += unfair * 6

    // No way that only uses cells that look safe, and no way much shorter than the route.
    const { core } = settled.world
    const obvious = distance(page, route[0], end, (i) => looksSafe(cells[i]) && isOpen(core, i))
    let easy = obvious >= 0 ? 1 : 0
    for (const c of new Set([core, last])) {
      const d = distance(page, route[0], end, (i) => isOpen(c, i))
      if (d >= 0 && d < route.length * 0.75) easy++
    }
    cost += easy * 4

    const { tiles } = evaluate(core)
    let traps = 0
    const beside = new Set(route.flatMap((i) => orth(page, i)).filter((i) => !this.onRoute.has(i)))
    for (const i of beside) if (looksSafe(cells[i]) && (tiles[i].deadly.length || tiles[i].blocked.length)) traps++
    cost += Math.max(0, plan.tricks - tricks) * 1.5 + Math.max(0, plan.traps - traps) * 0.4

    const count = new Map<Kind, number>()
    cells.forEach((k) => count.set(k, (count.get(k) ?? 0) + 1))
    for (const [k, n] of count) {
      const over = n - Math.max(1, Math.ceil((content(k).most * cells.length) / 100))
      if (over > 0) {
        cost += over * 0.5
        cells.forEach((c, i) => { if (c === k) sore.push(i) })
      }
    }
    for (const group of plan.must) if (!group.some((k) => count.has(k))) cost += 1.5
    if (count.get('giant') === 1) cost += 0.7
    if (count.has('electric') !== count.has('generator')) cost += 2
    return { cost, sore, sound: broken === 0 && easy === 0 && unfair === 0 && tricks > 0 }
  }

  /** Plays the route through the engine and keeps going past every failure, to count them all. */
  private walk(page: Page, settled: Settled, sore: number[]): { broken: number; tricks: number; last: Core } {
    let world: World = settled.world
    let broken = 0
    let tricks = 0
    // Taking treasure only matters to a Witch, or a Mimic acting as one. Otherwise the page need not be worked out again.
    const idle = (k: Kind): boolean => !('item' in content(k).holds) || (TREASURE.has(k) && !cursed)
    const cursed = page.cells.includes('witch')
    for (const tile of this.route.slice(1)) {
      if (idle(page.cells[tile]) && !evaluate(world.core).tiles[tile].blocked.length && !exposure(world, tile).deadly.length) {
        world = { ...world, player: tile }
        if (content(page.cells[tile]).looks === 'deadly') tricks++
        continue
      }
      const r = enter(page, world, tile)
      if (r.type === 'moved' && r.world.status !== 'dead') {
        world = r.world
        if (content(page.cells[tile]).looks === 'deadly') tricks++
        continue
      }
      broken++
      sore.push(tile)
      const causes = r.type === 'barred' ? r.causes : r.type === 'moved' ? r.world.death!.causes : []
      sore.push(...causes.flatMap((c) => c.from))
      world = { ...world, player: tile, status: 'playing' }
    }
    return { broken, tricks, last: world.core }
  }
}
