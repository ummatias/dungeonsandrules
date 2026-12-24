import type { ItemKind } from '../engine/types'
import type { Archetype } from './room'
import { Rng } from './rng'

export type Risk = 1 | 2 | 3
export type RewardKind = 'gold' | 'gem' | 'tool' | 'equipment' | 'choice' | 'descent'

export interface FloorRoom {
  readonly id: number
  readonly layer: number
  readonly lane: number
  readonly type: Archetype
  readonly risk: Risk
  readonly reward: RewardKind
  readonly next: readonly number[]
}
export interface Floor {
  readonly seed: string
  readonly index: number
  readonly rooms: readonly FloorRoom[]
  readonly layers: number
}

export const MIN_ROOMS = 16
export const MAX_ROOMS = 22
const MIDDLE_LAYERS = 7

/** Builds a layered graph: one entrance, one boss, edges only forward and never crossing. */
export function generateFloor(seed: string, index: number): Floor {
  const rng = new Rng(`floor/${seed}/${index}`)
  const widths = pickWidths(rng)
  const starts = widths.map((_, l) => widths.slice(0, l).reduce((a, b) => a + b, 0))
  const next: number[][] = Array.from({ length: starts[widths.length - 1] + 1 }, () => [])
  for (let l = 0; l < widths.length - 1; l++) connect(rng, next, starts[l], widths[l], starts[l + 1], widths[l + 1])

  const restLayer = widths.length - 2
  const rooms: FloorRoom[] = []
  widths.forEach((width, layer) => {
    const restLane = layer === restLayer || layer === 4 ? rng.int(0, width - 1) : -1
    for (let lane = 0; lane < width; lane++) {
      const type = layer === 0 ? 'traversal' : layer === widths.length - 1 ? 'boss' : lane === restLane ? 'rest' : pickType(rng, layer, rooms.filter((r) => r.layer === layer).map((r) => r.type))
      const id = starts[layer] + lane
      rooms.push({ id, layer, lane, type, risk: layer === 0 ? 1 : riskOf(type, rng), reward: rewardOf(type, rng), next: next[id] })
    }
  })
  return { seed, index, rooms, layers: widths.length }
}

function pickWidths(rng: Rng): number[] {
  for (;;) {
    const middle = Array.from({ length: MIDDLE_LAYERS }, (_, i) => (i === 0 ? rng.int(2, 3) : rng.int(2, 4)))
    // One narrow layer in the middle makes the branches meet again.
    middle[rng.int(3, 4)] = rng.int(1, 2)
    middle[MIDDLE_LAYERS - 1] = rng.int(2, 3)
    const total = middle.reduce((a, b) => a + b, 2)
    if (total >= MIN_ROOMS && total <= MAX_ROOMS) return [1, ...middle, 1]
  }
}

/** Walks both layers side by side, adding an edge at every step. This reaches every room and cannot cross. */
function connect(rng: Rng, next: number[][], a: number, na: number, b: number, nb: number): void {
  let i = 0
  let j = 0
  next[a].push(b)
  while (i < na - 1 || j < nb - 1) {
    const canI = i < na - 1
    const canJ = j < nb - 1
    const both = canI && canJ && rng.chance(0.45)
    const stepI: boolean = both || (canI && (!canJ || rng.chance(na / (na + nb))))
    if (stepI) i++
    if (both || !stepI) j++
    next[a + i].push(b + j)
  }
}

function pickType(rng: Rng, layer: number, taken: readonly Archetype[]): Archetype {
  const weights: [Archetype, number][] = [
    ['traversal', 3], ['interaction', 3], ['puzzle', 4], ['treasure', 2],
    ['challenge', layer >= 3 ? 3 : 0], ['elite', layer >= 5 ? 2 : 0],
  ]
  // Rooms side by side should differ, so that choosing a branch means something.
  const pool = weights.flatMap(([type, w]) => Array<Archetype>(taken.includes(type) ? 0 : w).fill(type))
  return rng.pick(pool)
}

function riskOf(type: Archetype, rng: Rng): Risk {
  if (type === 'rest') return 1
  if (type === 'boss' || type === 'elite') return 3
  if (type === 'challenge') return rng.chance(0.5) ? 3 : 2
  return rng.chance(0.4) ? 2 : 1
}

function rewardOf(type: Archetype, rng: Rng): RewardKind {
  switch (type) {
    case 'boss': return 'descent'
    case 'rest': return 'choice'
    case 'treasure': return 'gem'
    case 'elite': return 'equipment'
    case 'challenge': return rng.chance(0.5) ? 'equipment' : 'tool'
    case 'puzzle': return 'tool'
    default: return rng.chance(0.3) ? 'tool' : 'gold'
  }
}

/** Room difficulty from 1 to 6. `adjust` is the change earned between rooms and is stored with the run. */
export function roomTier(room: FloorRoom, floor: number, adjust: number): number {
  const tier = 1 + Math.floor(room.layer / 3) + (room.risk - 1) * 0.5 + floor + adjust
  return Math.max(1, Math.min(6, Math.floor(tier)))
}

/** Tools offered as rewards, by the floor that first offers them. */
export const TOOLS_BY_FLOOR: readonly (readonly ItemKind[])[] = [
  ['molotov', 'frost', 'torch', 'mirror', 'acid', 'displacement'],
  ['firebomb', 'hourglass', 'rune', 'antidote'],
  ['smoke', 'flare', 'seal', 'vial'],
]
