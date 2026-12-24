import { expect } from 'vitest'
import { evaluate } from '../../src/engine/evaluate'
import { parseRoom, type ParseOptions } from '../../src/engine/parse'
import { step } from '../../src/engine/step'
import type { Action, World } from '../../src/engine/types'

export const room = (map: string, options?: ParseOptions): World => parseRoom(map, options)
export const tile = (w: World, x: number, y: number): number => y * w.core.w + x
export const info = (w: World, x: number, y: number) => evaluate(w.core).tiles[tile(w, x, y)]
export const rulesAt = (w: World, x: number, y: number): string[] => info(w, x, y).deadly.map((c) => c.rule)

/** A picture of the room: X deadly, B blocked, . enterable. */
export function picture(w: World): string {
  const { tiles } = evaluate(w.core)
  const rows: string[] = []
  for (let y = 0; y < w.core.h; y++) {
    rows.push(tiles.slice(y * w.core.w, (y + 1) * w.core.w).map((t) => (t.blocked.length ? 'B' : t.deadly.length ? 'X' : '.')).join(''))
  }
  return rows.join('\n')
}
export const pic = (s: string): string => s.trim().split('\n').map((r) => r.trim()).join('\n')

export function act(w: World, ...actions: Action[]): World {
  return actions.reduce((cur, a) => {
    const r = step(cur, a)
    if (!r.ok) throw new Error(`Refused ${JSON.stringify(a)}: ${r.reason}`)
    return r.world
  }, w)
}
export function refused(w: World, a: Action): string {
  const r = step(w, a)
  expect(r.ok).toBe(false)
  return r.ok ? '' : r.reason
}
export const kinds = (w: World): string[] => w.core.entities.map((e) => e.kind).sort()
export const go = (dir: 'N' | 'E' | 'S' | 'W'): Action => ({ type: 'move', dir })
export const wait: Action = { type: 'wait' }
