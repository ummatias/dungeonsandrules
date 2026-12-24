import { BALANCE } from './balance'
import { litBy, type Effect, type Room } from './evaluate'
import { around, DIRS } from './grid'
import type { Creature, RuleId } from './types'

/** Dangers that belong to an item, so nothing that silences creatures touches them. */
const ITEM_RULES: ReadonlySet<RuleId> = new Set<RuleId>(['R08', 'R26', 'R27'])

/**
 * R20. Creatures that cannot be neutralized: those in line with a working Golem. Golems can shield each other,
 * so protection spreads until nothing changes.
 */
export function golemProtection(room: Room): Map<string, Creature> {
  const protectedBy = new Map<string, Creature>()
  const golems = room.creatures.filter((c) => c.kind === 'golem' && !room.petrified.has(c.id))
  if (!golems.length) return protectedBy
  const working = golems.filter((g) => g.neutral !== 'full')
  for (const golem of working) {
    for (const dir of DIRS) {
      for (const i of room.sight(golem.at, dir)) {
        const ally = room.occupant.get(i)
        if (!ally || ally === golem || protectedBy.has(ally.id)) continue
        protectedBy.set(ally.id, golem)
        if (golems.includes(ally) && !working.includes(ally)) working.push(ally)
      }
    }
  }
  return protectedBy
}

/** Cancels creature effects. Every cancelled effect keeps a record of what cancelled it. */
export function suppress(room: Room): void {
  const cancel = (e: Effect, rule: RuleId, text: string, from: number[]): void => {
    if (!e.counter && !ITEM_RULES.has(e.rule)) e.counter = { rule, text, from }
  }
  const resists = (e: Effect): boolean => room.protectedBy.has(e.emitter.id)
  const chuck = room.roles.find((r) => r.kind === 'chuck')
  const mage = room.roles.find((r) => r.kind === 'mage')

  for (const e of room.effects) {
    const ownTile = e.cause.category === 'occupancy' || e.cause.category === 'amplify'
    if (e.emitter.neutral === 'aura' && !ownTile && !resists(e)) cancel(e, e.rule, 'This creature has been calmed. Only its own tile still kills.', [e.emitter.at])
    if (chuck && !resists(e)) cancel(e, 'R15', 'Chuck is here, so no creature can hurt you.', [chuck.creature.at])
    if (e.as !== 'wraith' || e.cause.category !== 'aura') continue
    if (mage && !resists(e)) cancel(e, 'R07', 'The Mage silences every Wraith aura in the room.', [mage.creature.at])
    if (room.lit[e.tile]) cancel(e, 'R30', 'Torchlight clears the Wraith aura here.', litBy(room, e.tile))
  }

  // Every Oracle counts its neighbours before any Oracle calms them, so their order cannot matter.
  const stillDeadly = new Set(room.effects.filter((e) => !e.counter).map((e) => e.tile))
  const calm = room.roles.filter((r) => r.kind === 'oracle').flatMap(({ creature }) => {
    const near = around(room.core, creature.at)
    const threats = near.filter((i) => room.occupant.has(i) && stillDeadly.has(i)).length
    room.note(creature, 'R12', `${threats} deadly ${threats === 1 ? 'creature stands' : 'creatures stand'} around it. It calms them all from ${BALANCE.oracleThreshold} on.`, [])
    return threats >= BALANCE.oracleThreshold ? [{ creature, near: new Set(near) }] : []
  })
  for (const { creature, near } of calm) {
    for (const e of room.effects) {
      if (near.has(e.tile) && !resists(e)) cancel(e, 'R12', `At least ${BALANCE.oracleThreshold} deadly creatures surround the Oracle, so creatures around it cannot hurt you.`, [creature.at])
    }
  }
}
