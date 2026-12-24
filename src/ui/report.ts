import { ITEMS } from '../engine/catalog'
import { xOf, yOf } from '../engine/grid'
import { ruleTitle } from '../engine/rules'
import type { ItemKind } from '../engine/types'
import { icon } from '../render/frames'
import { FLOOR_NAMES, haul, rewardAmount, roomOf, type RunState } from '../run/run'
import { h } from './dom'

const VERBS = { move: 'You stepped onto', jump: 'You landed on', wait: 'You waited on', interact: 'You stood on', use: 'You stood on' } as const

function numbers(run: RunState): HTMLElement {
  const rows: [string, string][] = [
    ['Reached', `Floor ${run.floor + 1}, ${FLOOR_NAMES[run.floor]}`], ['Rooms cleared', String(run.stats.rooms)],
    ['Actions', String(run.stats.actions)], ['Restarts', String(run.stats.restarts)], ['Haul', String(haul(run.inventory))], ['Seed', run.seed],
  ]
  return h('dl', { class: 'facts' }, ...rows.flatMap(([k, v]) => [h('dt', {}, k), h('dd', {}, v)]))
}

/** Names the exact tile, action, rules and sources (section 6.4). */
export function deathReport(run: RunState, onNew: () => void, onTitle: () => void): HTMLElement {
  const { world } = run.room!
  const death = world.death!
  const inventory = world.inventory
  return h('section', { class: 'report', 'aria-label': 'Death report' },
    h('h2', { class: 'big' }, 'You died'),
    h('p', {}, `${VERBS[death.action.type]} tile (${xOf(world.core, death.tile) + 1}, ${yOf(world.core, death.tile) + 1}) in ${roomOf(run).title}. Nothing protected you from ${death.causes.length === 1 ? 'this rule' : 'these rules'}:`),
    ...death.causes.map((c) => h('p', { class: 'cause deadly' }, h('strong', {}, `${ruleTitle(c.rule)} `, h('small', {}, c.rule)), c.text)),
    numbers({ ...run, inventory }),
    h('div', { class: 'actions' }, h('button', { class: 'primary', onclick: onNew }, 'Start a new run'), h('button', { onclick: onTitle }, 'Title screen')))
}

export function rewardReport(run: RunState, onChoose: (item: ItemKind | null) => void): HTMLElement {
  const { offer } = run
  const room = run.room!
  const best = roomOf(run).solution.length
  return h('section', { class: 'report', 'aria-label': 'Room cleared' },
    h('h2', { class: 'big' }, 'Room cleared'),
    h('p', {}, `${room.actions} ${room.actions === 1 ? 'action' : 'actions'}. The shortest way takes ${best}.`),
    offer.length === 0 && h('p', { class: 'note' }, 'You restarted this room, so it gives no reward.'),
    offer.length > 1 && h('p', {}, 'Take one:'),
    ...offer.map((item) => h('button', { class: 'offer', onclick: () => onChoose(item) },
      icon(`i_${item}`, 2), h('span', {}, h('strong', {}, rewardAmount(item) > 1 ? `${rewardAmount(item)} ${ITEMS[item]!.name}` : ITEMS[item]!.name), ITEMS[item]!.text))),
    offer.length === 0 && h('button', { class: 'primary', onclick: () => onChoose(null) }, 'Back to the map'))
}

export function victoryReport(run: RunState, onNew: () => void, onTitle: () => void): HTMLElement {
  return h('section', { class: 'report', 'aria-label': 'Victory' },
    h('h2', { class: 'big' }, 'You made it out'),
    h('p', {}, 'Three floors, every rule read in time.'),
    numbers(run),
    h('div', { class: 'actions' }, h('button', { class: 'primary', onclick: onNew }, 'Start a new run'), h('button', { onclick: onTitle }, 'Title screen')))
}
