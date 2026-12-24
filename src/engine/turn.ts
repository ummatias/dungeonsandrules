import { evaluate } from './evaluate'
import { destroy, type Change } from './turn-changes'
import type { Core, Entity, GameEvent, ItemKind, Link, Terrain, Timer, World } from './types'
import { exposure, type Exposure } from './wards'

const changes = new WeakMap<Core, Map<string, Change>>()

/**
 * Runs a change to the room once per starting core. Repeating it returns the same core object, so its
 * evaluation is reused too. `key` must name everything the change depends on besides the core.
 */
export function remember(turn: Turn, key: string, change: () => void): void {
  let known = changes.get(turn.core)
  if (!known) changes.set(turn.core, (known = new Map()))
  const hit = known.get(key)
  if (hit) {
    turn.core = hit.core
    turn.events.push(...hit.events)
    return
  }
  const mark = turn.events.length
  change()
  known.set(key, { core: turn.core, events: turn.events.slice(mark) })
}

/** Draft of the turn in progress. The world passed in is never touched. */
export class Turn {
  core: Core
  player: number
  inventory: World['inventory']
  antidote: boolean
  shieldUsed: boolean
  readonly events: GameEvent[] = []

  constructor(world: World) {
    this.core = world.core
    this.player = world.player
    this.inventory = world.inventory
    this.antidote = world.antidote
    this.shieldUsed = world.shieldUsed
  }

  patch(part: Partial<Core>): void {
    this.core = { ...this.core, ...part }
  }

  give(kind: ItemKind, amount: number): void {
    this.inventory = { ...this.inventory, [kind]: (this.inventory[kind] ?? 0) + amount }
  }

  setTerrain(changes: ReadonlyMap<number, Terrain>): void {
    this.patch({ terrain: this.core.terrain.map((t, i) => changes.get(i) ?? t) })
  }

  addTimers(kind: Timer['kind'], tiles: readonly number[], left: number): void {
    const keep = this.core.timers.filter((t) => t.kind !== kind || !tiles.includes(t.at))
    this.patch({ timers: [...keep, ...tiles.map((at) => ({ kind, at, left }))] })
  }

  destroy(targets: readonly Entity[], rule: `R${string}`): void {
    this.adopt(destroy(this.core, targets, rule))
  }

  adopt(change: Change): void {
    this.core = change.core
    this.events.push(...change.events)
  }

  /** The dangers on the player's tile and what the player carries against them. */
  exposure(): Exposure {
    return exposure(this, this.player)
  }

  /** R51. Plates act the moment someone arrives, as part of the same action. */
  arrive(tile: number): void {
    this.player = tile
    if (this.core.terrain[tile] !== 'plate') return
    remember(this, `plate/${tile}`, () => {
      this.events.push({ type: 'activate', at: tile })
      toggle(this, this.core.plates[tile] ?? [])
    })
  }
}

/** Switches all linked targets at the same moment. */
export function toggle(turn: Turn, links: readonly Link[]): void {
  const changes = new Map<number, Terrain>()
  const switched = new Set<string>()
  if (links.some((l) => l.type === 'vent')) turn.patch({ gas: [] })
  for (const link of links) {
    if (link.type === 'terrain') changes.set(link.at, turn.core.terrain[link.at] === link.a ? link.b : link.a)
    if (link.type === 'entity') switched.add(link.id)
  }
  if (switched.size) {
    turn.patch({
      entities: turn.core.entities.map((e) => {
        if (!switched.has(e.id) || e.type === 'pickup') return e
        return e.kind === 'prism' ? { ...e, turn: e.turn === 'ccw' ? 'cw' : 'ccw' } : { ...e, on: e.on === false }
      }),
    })
  }
  if (changes.size) turn.setTerrain(changes)
}

/** Why the player cannot stand on a tile, or null when they can (even if it would kill them). */
export function obstacle(core: Core, tile: number): string | null {
  if (tile < 0) return 'That is the edge of the room.'
  return evaluate(core).tiles[tile].blocked[0]?.text ?? null
}
