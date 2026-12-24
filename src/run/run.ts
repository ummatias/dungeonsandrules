import type { Inventory, ItemKind, World } from '../engine/types'
import { generateFloor, roomTier, TOOLS_BY_FLOOR, type Floor, type FloorRoom } from '../gen/floor'
import { generateRoom, GENERATOR_VERSION, type GeneratedRoom, type RoomRequest } from '../gen/room'
import { Rng } from '../gen/rng'

export const FLOORS = 3
export const FLOOR_NAMES = ['The Catacombs', 'The Foundry', 'The Drowned Court'] as const
const GOLD_REWARD = 3
/** A clear counts as clean up to this many times the shortest solution. */
const CLEAN_FACTOR = 1.6
const CLEAN_STREAK = 2
/** Equipment lasts the whole run and is never offered twice. */
const EQUIPMENT_REWARDS: readonly ItemKind[] = ['shield', 'mask', 'boots']

export interface ActiveRoom {
  readonly id: number
  readonly tier: number
  readonly world: World
  /** What the explorer carried on entry, for an exact restart. */
  readonly entered: Inventory
  readonly restarted: boolean
  readonly actions: number
}

export interface RunState {
  readonly version: number
  readonly seed: string
  readonly floor: number
  readonly phase: 'map' | 'room' | 'reward' | 'dead' | 'won'
  readonly inventory: Inventory
  /** Rooms cleared on this floor, in order. */
  readonly cleared: readonly number[]
  readonly room: ActiveRoom | null
  /** Rewards to pick one from. Empty when the room gives nothing. */
  readonly offer: readonly ItemKind[]
  readonly adjust: number
  readonly streak: number
  readonly stats: { readonly rooms: number; readonly actions: number; readonly restarts: number }
}

export function newRun(seed: string): RunState {
  return {
    version: GENERATOR_VERSION, seed, floor: 0, phase: 'map', inventory: {}, cleared: [], room: null, offer: [],
    adjust: 0, streak: 0, stats: { rooms: 0, actions: 0, restarts: 0 },
  }
}

let floorCache: { key: string; floor: Floor } | null = null
export function floorOf(run: RunState): Floor {
  const key = `${run.seed}/${run.floor}`
  if (floorCache?.key !== key) floorCache = { key, floor: generateFloor(run.seed, run.floor) }
  return floorCache.floor
}

const ROOMS_KEPT = 8
const roomCache = new Map<string, GeneratedRoom>()
const requestFor = (run: RunState, room: FloorRoom, tier: number): RoomRequest =>
  ({ seed: `${run.seed}/${run.floor}/${room.id}`, archetype: room.type, tier, floor: run.floor })

/** Keeps a finished room. The same request always builds the same room, so it does not matter who built it. */
export function keepRoom(request: RoomRequest, room: GeneratedRoom): void {
  roomCache.set(JSON.stringify(request), room)
  if (roomCache.size > ROOMS_KEPT) roomCache.delete(roomCache.keys().next().value!)
}

function generated(run: RunState, room: FloorRoom, tier: number): GeneratedRoom {
  const request = requestFor(run, room, tier)
  const known = roomCache.get(JSON.stringify(request))
  if (known) return known
  const made = generateRoom(request)
  keepRoom(request, made)
  return made
}

/** The rooms that may be entered next and are not built yet. */
export function upcoming(run: RunState): RoomRequest[] {
  const { rooms } = floorOf(run)
  return choices(run).map((id) => requestFor(run, rooms[id], roomTier(rooms[id], run.floor, run.adjust)))
    .filter((r) => !roomCache.has(JSON.stringify(r)))
}

/** The room being played, as generated: title and proven solution included. */
export function roomOf(run: RunState): GeneratedRoom {
  if (!run.room) throw new Error('No room is being played')
  return generated(run, floorOf(run).rooms[run.room.id], run.room.tier)
}

/** Rooms that can be entered now. */
export function choices(run: RunState): readonly number[] {
  if (run.phase !== 'map') return []
  const last = run.cleared.at(-1)
  return last === undefined ? [0] : floorOf(run).rooms[last].next
}

export function enterRoom(run: RunState, id: number): RunState {
  if (!choices(run).includes(id)) throw new Error(`Room ${id} cannot be entered from here`)
  const node = floorOf(run).rooms[id]
  const tier = roomTier(node, run.floor, run.adjust)
  const world = { ...generated(run, node, tier).world, inventory: run.inventory }
  return { ...run, phase: 'room', room: { id, tier, world, entered: run.inventory, restarted: false, actions: 0 } }
}

/** Stores the world after an action, and moves the run on if the room has ended. */
export function recordAction(run: RunState, world: World): RunState {
  if (!run.room) throw new Error('No room is being played')
  const room: ActiveRoom = { ...run.room, world, actions: run.room.actions + 1 }
  const next: RunState = { ...run, room, stats: { ...run.stats, actions: run.stats.actions + 1 } }
  if (world.status === 'dead') return { ...next, phase: 'dead' }
  if (world.status !== 'won') return next

  const par = roomOf(run).solution.length
  const clean = !room.restarted && room.actions <= Math.ceil(par * CLEAN_FACTOR)
  const streak = clean ? run.streak + 1 : 0
  const change = room.restarted ? -1 : streak >= CLEAN_STREAK ? 1 : 0
  const node = floorOf(run).rooms[room.id]
  const finished = node.type === 'boss' && run.floor === FLOORS - 1
  return {
    ...next,
    phase: finished ? 'won' : 'reward',
    // Insulated Gloves last one room.
    inventory: { ...world.inventory, gloves: 0 },
    cleared: [...run.cleared, room.id],
    offer: finished || room.restarted ? [] : offerFor(run, node, world.inventory),
    adjust: Math.max(-1, Math.min(1, run.adjust + change)),
    streak: change ? 0 : streak,
    stats: { ...next.stats, rooms: run.stats.rooms + 1 },
  }
}

/** Puts the room back exactly as it was entered. It then gives no reward. */
export function restartRoom(run: RunState): RunState {
  if (!run.room) throw new Error('No room is being played')
  const world = { ...roomOf(run).world, inventory: run.room.entered }
  return {
    ...run, phase: 'room',
    room: { ...run.room, world, restarted: true, actions: 0 },
    stats: { ...run.stats, restarts: run.stats.restarts + 1 },
  }
}

/** Takes one offered reward and returns to the map, or goes down after a boss. */
export function choose(run: RunState, item: ItemKind | null): RunState {
  if (run.phase !== 'reward' || !run.room) throw new Error('There is no reward to take')
  if (item ? !run.offer.includes(item) : run.offer.length > 0) throw new Error(`${item ?? 'Nothing'} was not offered`)
  const inventory = item ? { ...run.inventory, [item]: (run.inventory[item] ?? 0) + rewardAmount(item) } : run.inventory
  const descends = floorOf(run).rooms[run.room.id].type === 'boss'
  return {
    ...run, inventory, phase: 'map', room: null, offer: [],
    floor: descends ? run.floor + 1 : run.floor,
    cleared: descends ? [] : run.cleared,
  }
}

export const rewardAmount = (item: ItemKind): number => (item === 'gold' ? GOLD_REWARD : 1)

function offerFor(run: RunState, room: FloorRoom, owned: Inventory): ItemKind[] {
  const rng = new Rng(`reward/${run.seed}/${run.floor}/${room.id}`)
  const equipment = EQUIPMENT_REWARDS.filter((k) => !owned[k])
  const tools = TOOLS_BY_FLOOR.slice(0, run.floor + 1).flat()
  switch (room.reward) {
    case 'gold': return ['gold']
    case 'gem': return ['gem']
    case 'tool': return rng.shuffle(tools).slice(0, 2)
    case 'choice': return rng.shuffle(tools).slice(0, 3)
    case 'equipment':
    case 'descent': return equipment.length ? rng.shuffle(equipment).slice(0, 2) : rng.shuffle(tools).slice(0, 3)
  }
}

/** The worth of everything collected. */
export const haul = (inventory: Inventory): number => (inventory.gold ?? 0) + (inventory.scroll ?? 0) * 2 + (inventory.gem ?? 0) * 5

