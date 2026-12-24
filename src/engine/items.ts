import { BALANCE } from './balance'
import { creatureName, itemName } from './catalog'
import { evaluate, footprint, isSolidFixture } from './evaluate'
import { chebyshev, components, orth, square, xOf, yOf } from './grid'
import { obstacle, remember, type Turn } from './turn'
import type { Action, Core, Creature, CreatureKind, Entity, ItemKind, Terrain } from './types'
import { exposure } from './wards'

/** Items that act on a chosen tile. The Rune needs two. */
export const TARGETED: ReadonlySet<ItemKind> = new Set<ItemKind>([
  'torch', 'mirror', 'molotov', 'frost', 'acid', 'seal', 'vial', 'firebomb', 'smoke', 'displacement', 'rune',
])
/** Items that only add to the score. */
export const TREASURE: ReadonlySet<ItemKind> = new Set<ItemKind>(['gold', 'gem', 'scroll'])
/** Items that work by being carried. */
export const WORN: ReadonlySet<ItemKind> = new Set<ItemKind>(['shield', 'mask', 'boots', 'gloves'])
/** Creatures too great to be moved by a Rune. */
const GREAT: ReadonlySet<CreatureKind> = new Set<CreatureKind>(['reaper', 'titan', 'oracle', 'chuck', 'golem'])
const FLAMMABLE: ReadonlySet<Terrain> = new Set<Terrain>(['planks', 'drymoss'])

type Use = Extract<Action, { type: 'use' }>
/** Returns why the item cannot be used, or null after using it. */
type Effect = (turn: Turn, target: number, action: Use) => string | null

const creatureAt = (core: Core, tile: number): Creature | undefined =>
  core.entities.find((e): e is Creature => e.type === 'creature' && footprint(core, e).includes(tile))
const isShielded = (core: Core, c: Creature): boolean => evaluate(core).creatures.get(c.id)!.notes.some((n) => n.rule === 'R20') || c.kind === 'golem'

function outOfRange(turn: Turn, item: ItemKind, target: number, range: number = BALANCE.throwRange): string | null {
  return chebyshev(turn.core, turn.player, target) > range ? `That is out of range. The ${itemName(item)} reaches ${range} tiles.` : null
}

function calm(turn: Turn, creatures: readonly Creature[]): void {
  turn.patch({ entities: turn.core.entities.map((e) => (e.type === 'creature' && creatures.includes(e) && e.neutral !== 'full' ? { ...e, neutral: 'aura' } : e)) })
}

/** The Demons a Vial calms from this tile: the one standing there, or all behind the connected corruption. */
export function demonsBehind(core: Core, target: number): Creature[] {
  const { tiles } = evaluate(core)
  const demons = core.entities.filter((e): e is Creature => e.type === 'creature' && e.kind === 'demon' && e.neutral === undefined)
  const here = demons.find((d) => d.at === target)
  if (here) return [here]
  const corrupted = new Set(tiles.flatMap((t, i) => (t.deadly.some((c) => c.rule === 'R74') ? [i] : [])))
  if (!corrupted.has(target)) return []
  const area = components(core, [...corrupted, ...demons.map((d) => d.at)]).find((g) => g.includes(target))!
  return demons.filter((d) => area.includes(d.at))
}

const placed: Effect = (turn, target, { item }) => {
  const name = itemName(item)
  if (!orth(turn.core, turn.player).includes(target)) return `Place the ${name} on a tile next to you.`
  const { terrain, entities } = turn.core
  if (obstacle(turn.core, target) || terrain[target] === 'exit' || terrain[target] === 'lava' || terrain[target] === 'pit' || entities.some((e) => e.at === target)) {
    return `The ${name} needs an empty floor tile.`
  }
  turn.events.push({ type: 'place', kind: item, at: target })
  turn.patch({ entities: [...entities, { type: 'fixture', id: `placed-${item}-${target}`, kind: item as 'torch' | 'mirror', at: target, on: true }] })
  return null
}

/** A thrown item with a 3x3 area. */
const thrown = (land: (turn: Turn, area: readonly number[]) => void): Effect => (turn, target, { item }) => {
  const far = outOfRange(turn, item, target)
  if (far) return far
  if (turn.core.terrain[target] === 'wall') return `The ${itemName(item)} cannot target a Wall.`
  const area = square(turn.core, target, 1)
  turn.events.push({ type: 'throw', kind: item, at: target, area })
  land(turn, area)
  return null
}

const touches = (core: Core, e: Entity, area: readonly number[]): boolean => footprint(core, e).some((i) => area.includes(i))

const EFFECTS: Partial<Record<ItemKind, Effect>> = {
  torch: placed,
  mirror: placed,
  molotov: thrown((turn, area) => {
    turn.destroy(turn.core.entities.filter((e) => touches(turn.core, e, area) && !(e.type === 'fixture' && isSolidFixture(e))), 'R34')
  }),
  frost: thrown((turn, area) => turn.addTimers('frozen', area.filter((i) => turn.core.terrain[i] === 'lava'), BALANCE.frozenTurns)),
  firebomb: thrown((turn, area) => {
    const { core } = turn
    const { tiles } = evaluate(core)
    const webs = area.filter((i) => tiles[i].blocked.some((c) => c.rule === 'R24') && !core.cleared.includes(i))
    const fuel = area.filter((i) => FLAMMABLE.has(core.terrain[i]))
    if (webs.length) turn.patch({ cleared: [...core.cleared, ...webs] })
    if (area.some((i) => creatureAt(core, i)?.kind === 'troll')) {
      turn.patch({ entities: turn.core.entities.map((e) => (e.kind === 'troll' && area.includes(e.at) ? { ...e, burned: true } : e)) })
    }
    if (fuel.length) {
      turn.setTerrain(new Map(fuel.map((i) => [i, 'burning'])))
      turn.addTimers('burning', fuel, BALANCE.burningTurns)
    }
  }),
  acid: (turn, target) => {
    const far = outOfRange(turn, 'acid', target)
    if (far) return far
    const victim = creatureAt(turn.core, target)
      ?? turn.core.entities.find((e) => e.type === 'fixture' && e.kind !== 'lever' && e.at === target)
    if (!victim) return 'The Acid Flask needs a creature or mechanism it can dissolve.'
    turn.events.push({ type: 'throw', kind: 'acid', at: target, area: [target] })
    turn.destroy([victim], 'R41')
    return null
  },
  antidote: (turn) => {
    if (turn.antidote) return 'The Antidote is already protecting you.'
    turn.antidote = true
    turn.events.push({ type: 'use', kind: 'antidote' })
    return null
  },
  seal: (turn, target) => {
    const far = outOfRange(turn, 'seal', target)
    if (far) return far
    const reaper = creatureAt(turn.core, target)
    if (reaper?.kind !== 'reaper') return 'The Reaper Seal only works on a Reaper.'
    if (reaper.neutral) return 'This Reaper is already calm.'
    if (isShielded(turn.core, reaper)) return 'A Crystal Golem shields this Reaper.'
    turn.events.push({ type: 'throw', kind: 'seal', at: target, area: [target] })
    calm(turn, [reaper])
    return null
  },
  vial: (turn, target) => {
    const far = outOfRange(turn, 'vial', target)
    if (far) return far
    const demons = demonsBehind(turn.core, target)
    if (!demons.length) return 'The Cleansing Vial needs a Demon or a tile a Demon has corrupted.'
    if (demons.every((d) => isShielded(turn.core, d))) return 'A Crystal Golem shields this Demon.'
    turn.events.push({ type: 'throw', kind: 'vial', at: target, area: [target] })
    calm(turn, demons)
    return null
  },
  smoke: (turn, target) => {
    if (chebyshev(turn.core, turn.player, target) > 1) return 'Drop the Smoke Bomb on your own tile or right next to you.'
    const area = square(turn.core, target, 1)
    turn.events.push({ type: 'throw', kind: 'smoke', at: target, area })
    turn.addTimers('smoke', area.filter((i) => turn.core.terrain[i] !== 'wall'), BALANCE.smokeTurns)
    return null
  },
  displacement: (turn, target) => {
    const far = outOfRange(turn, 'displacement', target, BALANCE.teleportRange)
    if (far) return far
    // The Shield is not spent on purpose, so a tile it would have to cover does not count as safe.
    const unsafe = target === turn.player || obstacle(turn.core, target) || creatureAt(turn.core, target)
      || exposure({ core: turn.core, inventory: turn.inventory, antidote: turn.antidote, shieldUsed: true }, target).deadly.length
    if (unsafe) return 'The Displacement Scroll needs a safe, empty tile.'
    turn.events.push({ type: 'teleport', from: turn.player, to: target })
    turn.arrive(target)
    return null
  },
  flare: (turn) => {
    turn.events.push({ type: 'use', kind: 'flare' })
    turn.addTimers('flare', [turn.player], BALANCE.flareTurns)
    return null
  },
  hourglass: (turn) => {
    turn.events.push({ type: 'use', kind: 'hourglass' })
    turn.addTimers('stasis', [-1], BALANCE.stasisTurns)
    return null
  },
  rune: (turn, target, { target2 = -1 }) => {
    const pair = [creatureAt(turn.core, target), creatureAt(turn.core, target2)]
    const [a, b] = pair
    for (const c of pair) if (c && GREAT.has(c.kind)) return `The ${creatureName(c.kind)} is too great for the Rune of Exchange.`
    if (!a || !b) return 'The Rune of Exchange needs two creatures.'
    if (a.kind === b.kind) return 'Choose two different creatures.'
    if (isShielded(turn.core, a) || isShielded(turn.core, b)) return 'A Crystal Golem shields one of these creatures.'
    turn.events.push({ type: 'swap', a: a.at, b: b.at })
    turn.patch({ entities: turn.core.entities.map((e) => (e === a ? { ...a, at: b.at } : e === b ? { ...b, at: a.at } : e)) })
    return null
  },
}
/** These depend on where the player stands or change the player, so their result cannot be shared between turns. */
const PERSONAL: ReadonlySet<ItemKind> = new Set<ItemKind>(['displacement', 'antidote'])

export function useItem(turn: Turn, action: Use): string | null {
  const { item } = action
  const name = itemName(item)
  if (!turn.inventory[item]) return `You are not carrying a ${name}.`
  if (WORN.has(item)) return `The ${name} works on its own while you carry it.`
  const effect = EFFECTS[item]
  if (!effect) return `The ${name} cannot be used.`
  const target = TARGETED.has(item) ? action.target ?? -1 : turn.player
  if (target < 0 || target >= turn.core.terrain.length) return `Choose a tile for the ${name}.`

  let problem: string | null = null
  if (PERSONAL.has(item)) problem = effect(turn, target, action)
  else {
    problem = check(turn, effect, target, action)
    if (!problem) remember(turn, `use/${item}/${target}/${action.target2 ?? ''}`, () => { effect(turn, target, action) })
  }
  if (!problem) turn.give(item, -1)
  return problem
}

/** Tries an effect on a scratch copy, so a refusal leaves no trace. */
function check(turn: Turn, effect: Effect, target: number, action: Use): string | null {
  const { core } = turn
  const mark = turn.events.length
  const problem = effect(turn, target, action)
  turn.core = core
  turn.events.length = mark
  return problem
}

/** R31. Deadly creatures exactly five tiles away. Walls make no difference. */
export function drawBow(turn: Turn): void {
  const { core, player } = turn
  const { tiles } = evaluate(core)
  const hit = core.entities.filter((e): e is Creature => {
    if (e.type !== 'creature' || !tiles[e.at].deadly.length || isShielded(core, e)) return false
    const dx = Math.abs(xOf(core, e.at) - xOf(core, player))
    const dy = Math.abs(yOf(core, e.at) - yOf(core, player))
    return (dx === 0 && dy === BALANCE.bowDistance) || (dy === 0 && dx === BALANCE.bowDistance)
  })
  if (hit.length) turn.patch({ entities: core.entities.map((e) => (hit.includes(e as Creature) ? { ...e, neutral: 'full' } as Creature : e)) })
}
