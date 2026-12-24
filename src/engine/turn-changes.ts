import { evaluate, footprint, isOpaque } from './evaluate'
import { components, DIRS, next, orth } from './grid'
import type { Core, Corpse, Creature, CreatureKind, Entity, GameEvent, RuleId, World } from './types'

/** Creatures too great to leave remains a Troll could use. */
const NO_REMAINS: ReadonlySet<CreatureKind> = new Set<CreatureKind>(['troll', 'reaper', 'titan', 'oracle', 'chuck', 'golem'])
const INFECTABLE: ReadonlySet<CreatureKind> = new Set<CreatureKind>(['bandit', 'thief', 'cultist'])

export interface Change {
  readonly core: Core
  readonly events: readonly GameEvent[]
}

/** Removes entities at the same moment and leaves remains where ordinary creatures fell. */
export function destroy(core: Core, targets: readonly Entity[], rule: RuleId): Change {
  if (!targets.length) return { core, events: [] }
  const fallen = targets.flatMap((e): Corpse[] => (e.type === 'creature' && !NO_REMAINS.has(e.kind) ? [{ kind: e.kind, at: e.at }] : []))
  return {
    core: { ...core, entities: core.entities.filter((e) => !targets.includes(e)), corpses: fallen.length ? [...core.corpses, ...fallen] : core.corpses },
    events: targets.map((e) => ({ type: 'destroy', id: e.id, kind: e.kind, at: e.at, rule })),
  }
}

/** Active creatures of the given kinds. Stone and neutralized creatures do not act. */
function active(core: Core, ...kinds: CreatureKind[]): Creature[] {
  const found = core.entities.filter((e): e is Creature => e.type === 'creature' && kinds.includes(e.kind))
  if (!found.length) return found
  const { creatures } = evaluate(core)
  return found.filter((c) => creatures.get(c.id)!.active)
}

/** R10. Every Vampire bites at once, so new Vampires wait for the next turn. */
function infect(core: Core): Change {
  const bitten = new Set(active(core, 'vampire').flatMap((v) => orth(core, v.at)))
  const events: GameEvent[] = []
  const entities = core.entities.map((e) => {
    if (e.type !== 'creature' || !INFECTABLE.has(e.kind) || !bitten.has(e.at)) return e
    events.push({ type: 'transform', id: e.id, to: 'vampire', at: e.at, rule: 'R10' })
    return { ...e, kind: 'vampire' as const }
  })
  return events.length ? { core: { ...core, entities }, events } : { core, events }
}

/** R09. All clashes are judged on the same moment; a group that loses or ties any clash is destroyed. */
function factionFights(core: Core): Change {
  const orcs = active(core, 'orc')
  const dwarves = active(core, 'dwarf')
  if (!orcs.length || !dwarves.length) return { core, events: [] }
  const armies = [orcs, dwarves].map((side) => components(core, side.map((c) => c.at)))
  const lost = new Set<number>()
  for (const orcGroup of armies[0]) {
    for (const dwarfGroup of armies[1]) {
      if (!orcGroup.some((i) => orth(core, i).some((n) => dwarfGroup.includes(n)))) continue
      if (orcGroup.length <= dwarfGroup.length) orcGroup.forEach((i) => lost.add(i))
      if (dwarfGroup.length <= orcGroup.length) dwarfGroup.forEach((i) => lost.add(i))
    }
  }
  return destroy(core, [...orcs, ...dwarves].filter((c) => lost.has(c.at)), 'R09')
}

/** R11. Creatures strictly between two Giants, with no Wall in the way. */
function crush(core: Core): Change {
  const giants = active(core, 'giant')
  if (giants.length < 2) return { core, events: [] }
  const between = new Set<number>()
  for (const giant of giants) {
    for (const dir of ['E', 'S'] as const) {
      const path: number[] = []
      for (let i = next(core, giant.at, dir); i >= 0 && !isOpaque(core.terrain[i]); i = next(core, i, dir)) {
        if (giants.some((g) => g.at === i)) {
          path.forEach((p) => between.add(p))
          break
        }
        path.push(i)
      }
    }
  }
  return destroy(core, core.entities.filter((e) => e.type === 'creature' && footprint(core, e).some((i) => between.has(i))), 'R11')
}

/** R23. Each Troll in turn restores one creature that fell beside it. */
function regenerate(start: Core, player: number): Change {
  let core = start
  const events: GameEvent[] = []
  if (!start.corpses.length) return { core, events }
  for (const troll of active(core, 'troll')) {
    if (troll.burned) continue
    for (const dir of DIRS) {
      const at = next(core, troll.at, dir)
      const remains = core.corpses.findLast((c) => c.at === at)
      if (!remains || at === player || evaluate(core).tiles[at].blocked.length) continue
      if (core.entities.some((e) => e.type === 'creature' && footprint(core, e).includes(at))) continue
      let id = `${remains.kind}-risen-${at}`
      while (core.entities.some((e) => e.id === id)) id += '+'
      core = {
        ...core, corpses: core.corpses.filter((c) => c !== remains),
        entities: [...core.entities, { type: 'creature', id, kind: remains.kind, at }],
      }
      events.push({ type: 'revive', id, kind: remains.kind, at, rule: 'R23' })
      break
    }
  }
  return { core, events }
}

/** False when no creature here can act at the end of a turn, which spares most rooms the whole phase. */
function hasActors(core: Core): boolean {
  let orc = false
  let dwarf = false
  let giants = 0
  for (const { kind } of core.entities) {
    if (kind === 'vampire' || (kind === 'troll' && core.corpses.length)) return true
    orc ||= kind === 'orc'
    dwarf ||= kind === 'dwarf'
    if (kind === 'giant') giants++
  }
  return (orc && dwarf) || giants > 1
}

const known = new WeakMap<Core, Map<number, Change>>()

/** What creatures do to each other after the player acts. The player's tile matters only to Trolls. */
export function creaturePhase(core: Core, player: number): Change {
  const who = core.corpses.length ? player : -1
  let byPlayer = known.get(core)
  if (!byPlayer) known.set(core, (byPlayer = new Map()))
  let result = byPlayer.get(who)
  if (!result) {
    let at = core
    const events: GameEvent[] = []
    if (hasActors(core)) for (const phase of [infect, factionFights, crush, (c: Core) => regenerate(c, player)]) {
      const change = phase(at)
      at = change.core
      events.push(...change.events)
    }
    byPlayer.set(who, (result = { core: at, events }))
  }
  return result
}

/** What the end of the next turn will do if nothing else changes. Pure, so it can be shown at any time. */
export const forecast = (world: World): readonly GameEvent[] => creaturePhase(world.core, world.player).events
