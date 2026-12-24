import { BALANCE } from './balance'
import { evaluate, footprint } from './evaluate'
import { chebyshev, DIRS, orth, square, xOf, yOf } from './grid'
import { demonsBehind, TREASURE } from './items'
import { step } from './step'
import { nextGas } from './terrain-rules'
import { forecast } from './turn-changes'
import type { Action, Core, ItemKind, World } from './types'

export type Solution =
  | { readonly status: 'solved'; readonly path: Action[]; readonly states: number }
  | { readonly status: 'unsolvable' | 'unknown'; readonly states: number }

interface Node {
  readonly world: World
  readonly parent: Node | null
  readonly action: Action | null
}

/**
 * Breadth-first search over player position, room state, inventory and timers (section 8.3).
 * 'unknown' means the limit was reached, and is never treated as proof either way.
 */
export function solve(start: World, { maxStates = 20_000 } = {}): Solution {
  const cores = new Map<string, { id: number; core: Core }>()
  const intern = (world: World): { key: string; world: World } => {
    const k = coreKey(world.core)
    let known = cores.get(k)
    if (!known) cores.set(k, (known = { id: cores.size, core: world.core }))
    const key = `${known.id}|${world.player}|${inventoryKey(world)}`
    return { key, world: known.core === world.core ? world : { ...world, core: known.core } }
  }
  const first = intern(start)
  const seen = new Set([first.key])
  const queue: Node[] = [{ world: first.world, parent: null, action: null }]

  for (let head = 0; head < queue.length; head++) {
    const node = queue[head]
    for (const action of usefulActions(node.world)) {
      const r = step(node.world, action)
      if (!r.ok || r.world.status === 'dead') continue
      const child = { world: r.world, parent: node, action }
      if (r.world.status === 'won') return { status: 'solved', path: pathTo(child), states: seen.size }
      const { key, world } = intern(r.world)
      if (seen.has(key)) continue
      seen.add(key)
      if (seen.size > maxStates) return { status: 'unknown', states: seen.size }
      queue.push({ ...child, world })
    }
  }
  return { status: 'unsolvable', states: seen.size }
}

function pathTo(end: Node): Action[] {
  const path: Action[] = []
  for (let n: Node | null = end; n?.action; n = n.parent) path.push(n.action)
  return path.reverse()
}

/** Actions worth trying. Targets with identical results are listed once. */
export function usefulActions(world: World): Action[] {
  const { core, player } = world
  const actions: Action[] = DIRS.map((dir) => ({ type: 'move', dir }))
  if (isChanging(world)) actions.push({ type: 'wait' })
  const beside = orth(core, player)
  for (const e of core.entities) {
    if (e.type === 'fixture' && (e.kind === 'lever' || (e.kind === 'bell' && e.on)) && beside.includes(e.at)) actions.push({ type: 'interact', target: e.at })
  }
  if (world.inventory.boots) actions.push(...DIRS.map((dir): Action => ({ type: 'jump', dir })))
  for (const item of Object.keys(world.inventory) as ItemKind[]) {
    if (world.inventory[item]) actions.push(...itemActions(world, item))
  }
  return actions
}

/** True when the room can change while the player only waits. */
function isChanging(world: World): boolean {
  return world.core.timers.length > 0 || forecast(world).length > 0 || nextGas(world.core) !== world.core.gas
}

function itemActions(world: World, item: ItemKind): Action[] {
  const { core, player } = world
  const use = (target: number): Action => ({ type: 'use', item, target })
  switch (item) {
    case 'torch':
    case 'mirror': {
      const lines = placementLines(core, item)
      return orth(core, player).filter((t) => lines.has(xOf(core, t)) || lines.has(-1 - yOf(core, t))).map(use)
    }
    case 'molotov':
      return distinct(square(core, player, BALANCE.throwRange), (t) => {
        const area = square(core, t, 1)
        return core.entities.filter((e) => e.type === 'creature' && footprint(core, e).some((i) => area.includes(i))).map((e) => e.id).join()
      }).map(use)
    case 'frost':
      return distinct(square(core, player, BALANCE.throwRange), (t) => square(core, t, 1).filter((i) => core.terrain[i] === 'lava').join()).map(use)
    case 'firebomb': {
      const { tiles } = evaluate(core)
      return distinct(square(core, player, BALANCE.throwRange), (t) => square(core, t, 1).filter((i) =>
        core.terrain[i] === 'planks' || core.terrain[i] === 'drymoss' || tiles[i].blocked.some((c) => c.rule === 'R24')
        || core.entities.some((e) => e.kind === 'troll' && e.at === i)).join()).map(use)
    }
    case 'acid':
      return core.entities.filter((e) => e.type === 'creature' || (e.type === 'fixture' && e.kind !== 'lever'))
        .map((e) => footprint(core, e).find((i) => chebyshev(core, i, player) <= BALANCE.throwRange)).filter((i) => i !== undefined).map(use)
    case 'seal':
      return core.entities.filter((e) => e.kind === 'reaper').map((e) => use(e.at))
    case 'vial':
      return core.entities.some((e) => e.kind === 'demon')
        ? distinct(square(core, player, BALANCE.throwRange), (t) => demonsBehind(core, t).map((d) => d.id).join()).map(use) : []
    case 'antidote':
      return world.antidote || !core.entities.some((e) => e.kind === 'snake') ? [] : [use(player)]
    case 'smoke':
      return core.entities.some((e) => e.type === 'creature' && SEEING.has(e.kind)) ? square(core, player, 1).map(use) : []
    case 'displacement':
      return square(core, player, BALANCE.teleportRange).map(use)
    case 'flare': {
      const lines = placementLines(core, 'torch')
      return lines.size ? [use(player)] : []
    }
    case 'hourglass':
      return core.timers.length || nextGas(core) !== core.gas ? [use(player)] : []
    case 'rune': {
      const all = core.entities.filter((e) => e.type === 'creature')
      return all.flatMap((a, n) => all.slice(n + 1).filter((b) => b.kind !== a.kind).map((b): Action => ({ type: 'use', item, target: a.at, target2: b.at })))
    }
    default:
      return []
  }
}

/** Creatures whose rules depend on what they see. */
const SEEING: ReadonlySet<string> = new Set(['medusa', 'mimic', 'witch', 'cyclops', 'minotaur', 'gargoyle', 'golem'])

/**
 * Columns (x) and rows (-1 - y) where a placed Torch or Mirror could ever matter. Walls are ignored, because
 * a door may open later. That keeps "unsolvable" a proof rather than a guess.
 */
const placementLines = perCore((core: Core, item: 'torch' | 'mirror'): ReadonlySet<number> => {
  // Once something can bend a ray, it can reach any row or column, so nothing can be ruled out.
  const bends = core.terrain.some((t) => t === 'reflect_cw' || t === 'reflect_ccw') || core.entities.some((e) => e.kind === 'prism')
  if (bends || (item === 'mirror' && core.entities.some((e) => e.kind === 'cyclops'))) return new Set(core.terrain.map((_, i) => xOf(core, i)))
  const spots = item === 'mirror'
    ? core.entities.filter((e) => e.kind === 'medusa').map((e) => e.at)
    : [
        ...core.entities.filter((e) => e.kind === 'wraith' || e.kind === 'mimic').flatMap((e) => square(core, e.at, 1)),
        ...core.terrain.flatMap((t, i) => (t === 'shadow' ? [i] : [])),
      ]
  return new Set(spots.flatMap((i) => [xOf(core, i), -1 - yOf(core, i)]))
})

function perCore<K extends string, T>(make: (core: Core, key: K) => T): (core: Core, key: K) => T {
  const known = new WeakMap<Core, Map<K, T>>()
  return (core, key) => {
    let byKey = known.get(core)
    if (!byKey) known.set(core, (byKey = new Map()))
    let value = byKey.get(key)
    if (value === undefined) byKey.set(key, (value = make(core, key)))
    return value
  }
}

/** One target per different result; targets with an empty result are dropped. */
function distinct(targets: readonly number[], resultOf: (t: number) => string): number[] {
  const byResult = new Map<string, number>()
  for (const t of targets) {
    const result = resultOf(t)
    if (result && !byResult.has(result)) byResult.set(result, t)
  }
  return [...byResult.values()]
}

const coreKeys = new WeakMap<Core, string>()

/** Identifies a room state. Treasure is left out unless a creature in the room makes it dangerous. */
function coreKey(core: Core): string {
  let key = coreKeys.get(core)
  if (key === undefined) {
    const kinds = new Set(core.entities.map((e) => e.kind))
    const cursed = kinds.has('mage') || kinds.has('witch') || kinds.has('thief')
    const entities = core.entities
      .filter((e) => cursed || e.type !== 'pickup' || !TREASURE.has(e.kind))
      .map((e) => (e.type === 'pickup' ? `${e.kind}@${e.at}`
        : e.type === 'fixture' ? `${e.kind}@${e.at}${e.on ? '+' : '-'}${e.turn ?? ''}`
          : `${e.kind}@${e.at}${e.neutral ?? ''}${e.burned ? 'b' : ''}${e.on ?? ''}`))
      .sort()
    const timers = core.timers.map((t) => `${t.kind}@${t.at}:${t.left}`).sort()
    const corpses = kinds.has('troll') ? core.corpses.map((c) => `${c.kind}@${c.at}`).sort() : []
    key = [core.terrain.join(), entities.join(), timers.join(), [...core.gas].sort((a, b) => a - b).join(), [...core.cleared].sort().join(), corpses.join()].join(';')
    coreKeys.set(core, key)
  }
  return key
}

function inventoryKey(world: World): string {
  const items = (Object.keys(world.inventory) as ItemKind[])
    .filter((k) => world.inventory[k] && !TREASURE.has(k)).sort().map((k) => `${k}${world.inventory[k]}`)
  return `${items.join()}${world.antidote ? 'A' : ''}${world.shieldUsed ? 'S' : ''}`
}
