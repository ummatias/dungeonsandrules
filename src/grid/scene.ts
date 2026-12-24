import { evaluate, isOpaque } from '../engine/evaluate'
import { components, next, orth, xOf, yOf } from '../engine/grid'
import type { Cause, RuleId, World } from '../engine/types'
import { content, type Kind } from './content'
import { toCore, type Page, type Past } from './page'
import type { Outcome } from './play'

export type Act =
  // Before the player's first step
  | 'crush' | 'fight' | 'bite' | 'rise' | 'vanish'
  // Dangers held off by something else
  | 'light' | 'hush' | 'calm' | 'reflect' | 'silence'
  // The step itself
  | 'walk' | 'hop' | 'leave' | 'take' | 'shoot' | 'blast' | 'guard'
  // Bars
  | 'web' | 'charge' | 'stone'
  // Deaths
  | 'strike' | 'swarm' | 'burn' | 'fall' | 'impale' | 'sink' | 'shock' | 'gaze' | 'curse' | 'poison' | 'aura' | 'wail' | 'dark'

/** One thing to show. */
export interface Beat {
  readonly act: Act
  readonly at: number
  /** The cells it comes from, or goes to for the Bow. */
  readonly from: readonly number[]
  /** Other cells it reaches. */
  readonly also?: readonly number[]
  /** The way a gaze travels, which Mirrors can bend. */
  readonly path?: readonly number[]
}

const HARM: Readonly<Record<RuleId, Act>> = {
  R01: 'strike', R02: 'swarm', R03: 'swarm', R07: 'aura', R08: 'curse', R13: 'aura', R16: 'gaze', R17: 'dark', R19: 'wail', R21: 'stone', R22: 'stone',
  R24: 'web', R25: 'poison', R26: 'strike', R27: 'strike', R45: 'burn', R49: 'shock', R55: 'impale', R56: 'fall', R71: 'curse', R72: 'curse',
  R73: 'strike', R74: 'aura', R75: 'gaze', R76: 'charge', R77: 'swarm', R78: 'sink',
}
const RELIEF: Readonly<Record<RuleId, Act>> = { R07: 'hush', R12: 'calm', R22: 'reflect', R29: 'light', R30: 'light', R31: 'silence' }
/** Losing a fight, a bite and a rescue on one cell is as much as anyone wants to watch. */
const MOST_PAST = 3

const distance = (p: Page, a: number, b: number): number => Math.abs(xOf(p, a) - xOf(p, b)) + Math.abs(yOf(p, a) - yOf(p, b))
const nearest = (p: Page, to: number, cells: readonly number[]): number[] => [...cells].sort((a, b) => distance(p, a, to) - distance(p, b, to)).slice(0, 1)

/** The Giants on both sides of a cell, and everything between them. */
function giantsAround(page: Page, tile: number): { from: number[]; between: number[] } | null {
  const { terrain } = toCore(page)
  for (const [back, ahead] of [['W', 'E'], ['N', 'S']] as const) {
    const look = (dir: typeof back | typeof ahead): number[] | null => {
      const path: number[] = []
      for (let i = next(page, tile, dir); i >= 0 && !isOpaque(terrain[i]); i = next(page, i, dir)) {
        path.push(i)
        if (page.cells[i] === 'giant') return path
      }
      return null
    }
    const a = look(back)
    const b = look(ahead)
    if (a && b) return { from: [a.at(-1)!, b.at(-1)!], between: [tile, ...a.slice(0, -1), ...b.slice(0, -1)] }
  }
  return null
}

const lastOf = (past: readonly Past[], at: number): Past | undefined => past.findLast((e) => e.at === at)

/** One change among the creatures, with who caused it. */
function changeBeat(page: Page, past: readonly Past[], e: Past): Beat {
  const { at } = e
  if (e.type === 'revive') return { act: 'rise', at, from: orth(page, at).filter((n) => page.cells[n] === 'troll').slice(0, 1) }
  if (e.type === 'transform') {
    const earlier = past.slice(0, past.indexOf(e))
    const biters = orth(page, at).filter((n) => page.cells[n] === 'vampire' || earlier.some((p) => p.at === n && p.type === 'transform'))
    return { act: 'bite', at, from: biters.slice(0, 1) }
  }
  if (e.rule === 'R11') {
    const giants = giantsAround(page, at)
    if (giants) {
      const also = giants.between.filter((i) => { const last = lastOf(past, i); return last?.type === 'destroy' && last.rule === 'R11' })
      return { act: 'crush', at, from: giants.from, also }
    }
  }
  if (e.rule === 'R09') {
    const own = page.cells[at]
    const foe: Kind = own === 'orc' ? 'dwarf' : 'orc'
    const group = components(page, page.cells.flatMap((k, i) => (k === own ? [i] : []))).find((g) => g.includes(at)) ?? [at]
    const foes = group.flatMap((i) => orth(page, i)).filter((i) => page.cells[i] === foe)
    if (foes.length) return { act: 'fight', at, from: nearest(page, at, foes) }
  }
  return { act: 'vanish', at, from: [] }
}

const pastOf = (page: Page, past: readonly Past[], tile: number): Beat[] =>
  past.filter((e) => e.at === tile).slice(-MOST_PAST).map((e) => changeBeat(page, past, e))

/** Each kind of danger once, however many creatures cause it. */
function harms(world: World, causes: readonly Cause[], at: number): Beat[] {
  const beats = new Map<Act, Beat>()
  for (const cause of causes) {
    const act = HARM[cause.rule] ?? 'curse'
    const path = act === 'gaze' ? evaluate(world.core).beams.find((b) => b.kind === 'gaze' && cause.sources.includes(b.source) && b.path.includes(at))?.path : undefined
    const from = [...new Set([...(beats.get(act)?.from ?? []), ...cause.from])]
    beats.set(act, { act, at, from, path: beats.get(act)?.path ?? path?.slice(0, path.indexOf(at) + 1) })
  }
  return [...beats.values()].slice(0, 2)
}

/** What keeps a cell safe that would otherwise kill. */
function reliefs(world: World, at: number): Beat[] {
  const { tiles, creatures } = evaluate(world.core)
  const beats = new Map<Act, Beat>()
  for (const { rule, from } of tiles[at].countered) if (RELIEF[rule]) beats.set(RELIEF[rule], { act: RELIEF[rule], at, from })
  const being = world.core.entities.find((e) => e.type === 'creature' && e.at === at)
  for (const { rule, from } of (being && creatures.get(being.id)?.notes) ?? []) if (rule === 'R22') beats.set('reflect', { act: 'reflect', at, from })
  return [...beats.values()].slice(0, 1)
}

/** Everything one step shows, in order. It only ever tells about the cell that was stepped on. */
export function sceneOf(page: Page, past: readonly Past[], before: World, tile: number, outcome: Outcome): readonly Beat[] {
  if (outcome.type === 'refused') return []
  const beats = pastOf(page, past, tile)
  if (outcome.type === 'barred') return [...beats, ...harms(before, outcome.causes, tile).slice(0, 1)]

  const { world, events } = outcome
  const walk: Beat = { act: 'walk', at: tile, from: [before.player] }
  if (world.death) return [...beats, walk, ...harms(before, world.death.causes, tile)]
  beats.push(...reliefs(before, tile), walk)

  const guarded = events.some((e) => e.type === 'shield')
  if (guarded) beats.push({ act: 'guard', at: tile, from: [] })
  const blast = events.find((e) => e.type === 'throw')
  const got = events.find((e) => e.type === 'collect')
  if (got?.kind === 'bow') {
    const was = new Map(before.core.entities.map((e) => [e.id, e]))
    const hit = world.core.entities.filter((e) => { const old = was.get(e.id); return e.type === 'creature' && e.neutral && old?.type === 'creature' && !old.neutral })
    beats.push({ act: 'shoot', at: tile, from: hit.map((e) => e.at) })
  } else if (blast) beats.push({ act: 'blast', at: tile, from: [], also: blast.area })
  else if (got) beats.push({ act: 'take', at: tile, from: [] })
  const later = events.filter((e): e is Past => (e.type === 'destroy' && e.rule !== 'R34') || e.type === 'transform' || e.type === 'revive')
  beats.push(...later.slice(0, MOST_PAST).map((e) => changeBeat(page, later, e)))

  if (world.status === 'won') beats.push({ act: 'leave', at: tile, from: [] })
  else if (before.core.entities.some((e) => e.type === 'creature' && e.at === tile)) beats.push({ act: 'hop', at: tile, from: [] })
  return beats
}

/** What happened on a cell and what it would do, for studying a cleared page. */
export function replay(page: Page, past: readonly Past[], world: World, tile: number): readonly Beat[] {
  if (content(page.cells[tile]).looks === 'wall') return []
  const { deadly, blocked } = evaluate(world.core).tiles[tile]
  const causes = blocked.length ? blocked : deadly
  return [...pastOf(page, past, tile), ...(causes.length ? harms(world, causes, tile) : reliefs(world, tile))]
}

/** Cells whose creature or item is gone, as far as the player has seen it happen. */
export function goneCells(page: Page, past: readonly Past[], world: World, walked: readonly number[]): ReadonlySet<number> {
  const start = new Set(toCore(page).entities.map((e) => e.at))
  const now = new Set(world.core.entities.map((e) => e.at))
  const before = new Set(start)
  for (const e of past) {
    if (e.type === 'destroy') before.delete(e.at)
    else before.add(e.at)
  }
  const seen = new Set(walked)
  for (const i of walked) for (const e of past) if (e.at === i) changeBeat(page, past, e).also?.forEach((n) => seen.add(n))
  return new Set([...start].filter((i) => !now.has(i) && (seen.has(i) || before.has(i))))
}
