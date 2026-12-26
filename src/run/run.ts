import type { World } from '../engine/types'
import { FLOORS, GENERATOR_VERSION, type Grid } from '../grid/generate'
import { settle, type Settled } from '../grid/page'
import { enter, explain, type Outcome, type Reason } from '../grid/play'

export type Mark = 'safe' | 'deadly'
export type Found = 'deadly' | 'barred'

export interface RunState {
  readonly version: number
  readonly seed: string
  readonly floor: number
  /** `won` is leaving the third floor. The run can still go on from there, in infinite mode. */
  readonly phase: 'playing' | 'dead' | 'cleared' | 'won'
  /** Pages are kept with the run until they are left behind, so a floor never changes once it is drawn. */
  readonly grids: readonly (Grid | null)[]
  /** Every cell entered in this attempt, in order. */
  readonly walked: readonly number[]
  /** The longest walk of the earlier attempts on this floor. */
  readonly earlier: readonly number[]
  readonly marks: Readonly<Record<number, Mark>>
  /** What the player learned the hard way on this floor. */
  readonly found: Readonly<Record<number, Found>>
  readonly attempts: number
  readonly bumps: number
  readonly results: readonly FloorResult[]
}
export interface FloorResult {
  readonly attempts: number
  readonly bumps: number
  readonly steps: number
  readonly treasure: number
}

const FLOOR_NAMES = ['As Catacumbas', 'A Fundição', 'A Corte Submersa'] as const
export const isInfinite = (floor: number): boolean => floor >= FLOORS.length
export const floorName = (floor: number): string => FLOOR_NAMES[floor] ?? `O Abismo ${floor - FLOORS.length + 1}`

export function newRun(seed: string): RunState {
  return {
    version: GENERATOR_VERSION, seed, floor: 0, phase: 'playing', grids: FLOORS.map(() => null), walked: [], earlier: [],
    marks: {}, found: {}, attempts: 1, bumps: 0, results: [],
  }
}

export const withGrid = (run: RunState, floor: number, grid: Grid): RunState =>
  ({ ...run, grids: Array.from({ length: Math.max(run.grids.length, floor + 1) }, (_, i) => run.grids[i] ?? (i === floor ? grid : null)) })

export function gridOf(run: RunState): Grid {
  const grid = run.grids[run.floor]
  if (!grid) throw new Error(`Floor ${run.floor + 1} has not been drawn yet`)
  return grid
}

const settledPages = new WeakMap<Grid, Settled>()
export function settledOf(run: RunState): Settled {
  const grid = gridOf(run)
  let settled = settledPages.get(grid)
  if (!settled) settledPages.set(grid, (settled = settle(grid.page)))
  return settled
}

const worlds = new WeakMap<readonly number[], World>()
/** The world after this attempt's steps. Replaying them always gives the same result, so only the steps are saved. */
export function worldOf(run: RunState): World {
  let world = worlds.get(run.walked)
  if (!world) {
    const { page } = gridOf(run)
    world = settledOf(run).world
    for (const tile of run.walked) {
      const r = enter(page, world, tile)
      if (r.type !== 'moved') throw new Error(`The saved walk does not fit the page at cell ${tile}`)
      world = r.world
    }
    worlds.set(run.walked, world)
  }
  return world
}

export function stepTo(run: RunState, tile: number): { readonly run: RunState; readonly outcome: Outcome } {
  if (run.phase !== 'playing') return { run, outcome: { type: 'refused', reason: 'Esta tentativa acabou.' } }
  const outcome = enter(gridOf(run).page, worldOf(run), tile)
  if (outcome.type === 'refused') return { run, outcome }
  if (outcome.type === 'barred') {
    // Bumping into the same bar again teaches nothing new, so it costs nothing.
    const known = run.found[tile] === 'barred'
    return { run: { ...run, bumps: run.bumps + (known ? 0 : 1), found: { ...run.found, [tile]: 'barred' } }, outcome }
  }
  const walked = [...run.walked, tile]
  worlds.set(walked, outcome.world)
  const { status } = outcome.world
  if (status === 'dead') return { run: { ...run, walked, phase: 'dead', found: { ...run.found, [tile]: 'deadly' } }, outcome }
  if (status === 'playing') return { run: { ...run, walked }, outcome }
  const result: FloorResult = { attempts: run.attempts, bumps: run.bumps, steps: walked.length, treasure: treasure(outcome.world) }
  const phase = run.floor === FLOORS.length - 1 ? 'won' : 'cleared'
  return { run: { ...run, walked, phase, results: [...run.results, result] }, outcome }
}

/** The same page again from Start. Marks and hard-won knowledge stay. */
export function retry(run: RunState): RunState {
  const reached = run.phase === 'dead' ? run.walked.slice(0, -1) : run.walked
  return {
    ...run, phase: 'playing', walked: [], attempts: run.attempts + 1,
    earlier: reached.length > run.earlier.length ? reached : run.earlier,
  }
}

export function nextFloor(run: RunState): RunState {
  if (run.phase !== 'cleared' && run.phase !== 'won') return run
  const floor = run.floor + 1
  // Pages left behind are let go, or a long infinite run would fill the browser's storage.
  const grids = Array.from({ length: Math.max(run.grids.length, floor + 1) }, (_, i) => (i < floor ? null : run.grids[i] ?? null))
  return { ...run, floor, grids, phase: 'playing', walked: [], earlier: [], marks: {}, found: {}, attempts: 1, bumps: 0 }
}

/** Sets a mark, or removes it when the cell already carries it. */
export function mark(run: RunState, tile: number, as: Mark): RunState {
  const { [tile]: was, ...others } = run.marks
  return { ...run, marks: was === as ? others : { ...others, [tile]: as } }
}

export const treasure = ({ inventory }: World): number =>
  (inventory.gold ?? 0) + (inventory.scroll ?? 0) * 2 + (inventory.gem ?? 0) * 5

/** Why the last step killed, or why a cell is barred. */
export function reasonsFor(run: RunState, tile: number, outcome?: Outcome): Reason[] {
  const { page } = gridOf(run)
  const { past } = settledOf(run)
  const world = worldOf(run)
  if (world.death?.tile === tile) return explain(page, past, world.death.causes, tile)
  return outcome?.type === 'barred' ? explain(page, past, outcome.causes, tile) : []
}
