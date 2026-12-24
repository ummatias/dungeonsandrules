import { creatureNoun, type Noun } from '../engine/catalog'
import { DIRS, next, orth } from '../engine/grid'
import { step } from '../engine/step'
import type { Cause, GameEvent, ItemKind, RuleId, World } from '../engine/types'
import { evaluate } from '../engine/evaluate'
import { content } from './content'
import type { Page, Past } from './page'

/** Items that act the moment they are stepped on, in addition to the Bow, which the engine already handles. */
const AT_ONCE: readonly ItemKind[] = ['molotov', 'antidote']

export type Outcome =
  | { readonly type: 'moved'; readonly world: World; readonly events: readonly GameEvent[] }
  /** Something other than a Wall stopped the player, who did not move. */
  | { readonly type: 'barred'; readonly tile: number; readonly causes: readonly Cause[] }
  | { readonly type: 'refused'; readonly reason: string }

/** Steps onto a neighbouring cell. */
export function enter(page: Page, world: World, tile: number): Outcome {
  const dir = DIRS.find((d) => next(world.core, world.player, d) === tile)
  if (tile < 0 || !dir) return { type: 'refused', reason: 'Você só pode pisar em uma célula ao lado da sua, sem diagonais.' }
  if (world.status !== 'playing') return { type: 'refused', reason: 'Esta tentativa acabou.' }
  if (content(page.cells[tile]).looks === 'wall') return { type: 'refused', reason: `Não dá para entrar nesta célula: ${content(page.cells[tile]).name}.` }
  const { blocked } = evaluate(world.core).tiles[tile]
  if (blocked.length) return { type: 'barred', tile, causes: blocked }

  const first = step(world, { type: 'move', dir })
  if (!first.ok) return { type: 'refused', reason: first.reason }
  let now = first.world
  const events = [...first.events]
  for (const item of AT_ONCE) {
    if (now.status !== 'playing' || !now.inventory[item]) continue
    const used = step(now, { type: 'use', item, target: now.player })
    if (!used.ok) {
      // A second Antidote changes nothing.
      now = { ...now, inventory: { ...now.inventory, [item]: 0 } }
      continue
    }
    now = used.world
    events.push(...used.events)
  }
  return { type: 'moved', world: now, events }
}

export interface Reason {
  readonly rule: RuleId
  readonly text: string
  readonly from: readonly number[]
}

const PAST: Record<Past['type'], (was: Noun) => string> = {
  transform: (was) => `${was.The} que estava aqui foi ${was.feminine ? 'mordida' : 'mordido'} e virou Vampiro.`,
  destroy: (was) => `${was.The} que estava aqui já tinha sido ${was.feminine ? 'destruída' : 'destruído'}.`,
  revive: (was) => `${was.The} que está aqui foi ${was.feminine ? 'destruída' : 'destruído'}, mas um Troll ao lado fez a criatura se levantar de novo.`,
}
/** What happened to the creature drawn on a cell before the first step. */
function pastText(page: Page, e: Past): string {
  const { holds } = content(page.cells[e.at])
  return 'creature' in holds ? PAST[e.type](creatureNoun(holds.creature)) : ''
}

/** Why a cell that looks dangerous was safe all along. Empty when its own rule already says so. */
export function whySafe(page: Page, past: readonly Past[], world: World, tile: number): Reason[] {
  const last = past.findLast((e) => e.at === tile)
  const reasons: Reason[] = last ? [{ rule: last.rule, text: pastText(page, last), from: [tile] }] : []
  const { countered } = evaluate(world.core).tiles[tile]
  reasons.push(...countered.map((c) => ({ rule: c.rule, text: `${c.cause.text} ${c.text}`, from: c.from })))
  const being = world.core.entities.find((e) => e.type === 'creature' && e.at === tile)
  const notes = being && evaluate(world.core).creatures.get(being.id)?.notes
  if (notes && content(page.cells[tile]).looks === 'deadly') reasons.push(...notes)
  return reasons
}

/** Why a cell killed or stopped the player, including what happened to its sources before the first step. */
export function explain(page: Page, past: readonly Past[], causes: readonly Cause[], tile = -1): Reason[] {
  const told = new Set<number>()
  const reasons: Reason[] = causes.map(({ rule, text, from }) => ({ rule, text, from }))
  for (const at of [tile, ...causes.flatMap((c) => c.from)]) {
    const last = past.findLast((e) => e.at === at)
    if (!last || told.has(at)) continue
    told.add(at)
    const near = last.type === 'transform' ? orth(page, at).filter((n) => page.cells[n] === 'vampire' || past.some((e) => e.at === n && e.type === 'transform')) : []
    reasons.push({ rule: last.rule, text: pastText(page, last), from: [at, ...near] })
  }
  return reasons
}
