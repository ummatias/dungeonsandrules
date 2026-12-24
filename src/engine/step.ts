import { BALANCE } from './balance'
import { itemName } from './catalog'
import { evaluate, footprint, isSolidFixture } from './evaluate'
import { chebyshev, next, orth, square } from './grid'
import { creaturePhase, destroy, type Change } from './turn-changes'
import type {
  Action, Cause, Core, Entity, Fixture, GameEvent, ItemKind, Link, StepResult, Terrain, Timer, World,
} from './types'

/** Items that act on a chosen tile. */
export const TARGETED: ReadonlySet<ItemKind> = new Set<ItemKind>(['torch', 'mirror', 'molotov', 'frost'])
/** Items that only add to the score. */
export const TREASURE: ReadonlySet<ItemKind> = new Set<ItemKind>(['gold', 'gem', 'scroll'])

const refuse = (reason: string): StepResult => ({ ok: false, reason })

const changes = new WeakMap<Core, Map<string, Change>>()

/**
 * Runs a change to the room once per starting core. Repeating it returns the same core object, so its
 * evaluation is reused too. `key` must name everything the change depends on besides the core.
 */
function remember(turn: Turn, key: string, change: () => void): void {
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
class Turn {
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

  lethalCauses(): Cause[] {
    return [...evaluate(this.core).tiles[this.player].deadly]
  }
}

/** Plays one action. The same world and action always give the same result, so this also serves as the preview. */
export function step(world: World, action: Action): StepResult {
  if (world.status !== 'playing') return refuse('This room is over.')
  const turn = new Turn(world)
  const problem = apply(turn, action)
  if (problem) return refuse(problem)

  // Danger is checked on arrival, before pickup, so taking an item cannot cancel its own hazard.
  let causes = turn.player === world.player ? [] : turn.lethalCauses()
  if (!causes.length) {
    collect(turn)
    endOfTurn(turn, world.core)
    causes = turn.lethalCauses()
  }

  const base = {
    core: turn.core, player: turn.player, inventory: turn.inventory, antidote: turn.antidote, shieldUsed: turn.shieldUsed,
  }
  if (causes.length) {
    turn.events.push({ type: 'death' })
    return { ok: true, events: turn.events, world: { ...base, status: 'dead', death: { tile: turn.player, action, causes } } }
  }
  const won = turn.core.terrain[turn.player] === 'exit'
  if (won) turn.events.push({ type: 'win' })
  return { ok: true, events: turn.events, world: { ...base, status: won ? 'won' : 'playing' } }
}

/** Why the player cannot stand on a tile, or null when they can (even if it would kill them). */
export function obstacle(core: Core, tile: number): string | null {
  if (tile < 0) return 'That is the edge of the room.'
  return evaluate(core).tiles[tile].blocked[0]?.text ?? null
}

function apply(turn: Turn, action: Action): string | null {
  switch (action.type) {
    case 'wait':
      return null
    case 'move': {
      const to = next(turn.core, turn.player, action.dir)
      const problem = obstacle(turn.core, to)
      if (problem) return problem
      turn.events.push({ type: 'move', from: turn.player, to })
      turn.player = to
      return null
    }
    case 'interact':
      return interact(turn, action.target)
    case 'use':
      return useItem(turn, action)
    case 'jump':
      return 'You need the Boots of the Bridge to jump.'
  }
}

function interact(turn: Turn, target: number): string | null {
  const fixture = turn.core.entities.find((e): e is Fixture => e.type === 'fixture' && e.at === target)
  if (!fixture || fixture.kind !== 'lever') return 'There is nothing to use there.'
  if (!orth(turn.core, turn.player).includes(target)) return 'Stand next to it first.'
  remember(turn, `interact/${target}`, () => {
    turn.events.push({ type: 'activate', at: target })
    turn.patch({ entities: turn.core.entities.map((e) => (e === fixture ? { ...fixture, on: !fixture.on } : e)) })
    toggle(turn, fixture.links ?? [])
  })
  return null
}

/** Switches all linked targets at the same moment. */
export function toggle(turn: Turn, links: readonly Link[]): void {
  const changes = new Map<number, Terrain>()
  const switched = new Set<string>()
  for (const link of links) {
    if (link.type === 'terrain') changes.set(link.at, turn.core.terrain[link.at] === link.a ? link.b : link.a)
    if (link.type === 'entity') switched.add(link.id)
  }
  if (switched.size) {
    turn.patch({ entities: turn.core.entities.map((e) => (switched.has(e.id) && e.type !== 'pickup' ? { ...e, on: e.on === false } : e)) })
  }
  if (changes.size) turn.setTerrain(changes)
}

function useItem(turn: Turn, action: Extract<Action, { type: 'use' }>): string | null {
  const { item, target } = action
  const name = itemName(item)
  if (!turn.inventory[item]) return `You are not carrying a ${name}.`
  if (!TARGETED.has(item)) return `The ${name} cannot be used like that.`
  if (target === undefined || target < 0 || target >= turn.core.terrain.length) return `Choose a tile for the ${name}.`

  if (item === 'torch' || item === 'mirror') {
    if (!orth(turn.core, turn.player).includes(target)) return `Place the ${name} on a tile next to you.`
    const { terrain, entities } = turn.core
    if (obstacle(turn.core, target) || terrain[target] === 'exit' || terrain[target] === 'lava' || entities.some((e) => e.at === target)) {
      return `The ${name} needs an empty floor tile.`
    }
    turn.give(item, -1)
    remember(turn, `place/${item}/${target}`, () => {
      turn.events.push({ type: 'place', kind: item, at: target })
      turn.patch({ entities: [...entities, { type: 'fixture', id: `placed-${item}-${target}`, kind: item, at: target, on: true }] })
    })
    return null
  }

  if (chebyshev(turn.core, turn.player, target) > BALANCE.throwRange) return `That is out of range. The ${name} reaches ${BALANCE.throwRange} tiles.`
  if (turn.core.terrain[target] === 'wall') return `The ${name} cannot target a Wall.`
  turn.give(item, -1)
  remember(turn, `throw/${item}/${target}`, () => {
    const area = square(turn.core, target, 1)
    turn.events.push({ type: 'throw', kind: item, at: target, area })
    if (item === 'molotov') {
      turn.destroy(turn.core.entities.filter((e) => footprint(turn.core, e).some((i) => area.includes(i)) && !(e.type === 'fixture' && isSolidFixture(e))), 'R34')
    } else {
      turn.addTimers('frozen', area.filter((i) => turn.core.terrain[i] === 'lava'), BALANCE.frozenTurns)
    }
  })
  return null
}

function collect(turn: Turn): void {
  const found = turn.core.entities.filter((e) => e.type === 'pickup' && e.at === turn.player)
  if (!found.length) return
  remember(turn, `collect/${turn.player}`, () => turn.patch({ entities: turn.core.entities.filter((e) => !found.includes(e)) }))
  for (const e of found) {
    if (e.type !== 'pickup') continue
    turn.give(e.kind, 1)
    turn.events.push({ type: 'collect', kind: e.kind, at: e.at })
  }
}

/** World changes after the player acts. Timers started by this very action do not tick yet. */
function endOfTurn(turn: Turn, before: Core): void {
  turn.adopt(creaturePhase(turn.core, turn.player))
  if (!turn.core.timers.length) return
  const started = turn.core.timers.filter((t) => !before.timers.includes(t))
  remember(turn, `end/${started.length}`, () => tickTimers(turn, started))
}

function tickTimers(turn: Turn, started: readonly Timer[]): void {
  const timers: Timer[] = [...started]
  for (const t of turn.core.timers) {
    if (started.includes(t)) continue
    if (t.left > 0) timers.push({ ...t, left: t.left - 1 })
    else turn.events.push({ type: 'expire', kind: t.kind, at: t.at })
  }
  turn.patch({ timers })
}

