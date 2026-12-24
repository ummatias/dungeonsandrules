import { describe, expect, test } from 'vitest'
import { evaluate } from '../../src/engine/evaluate'
import { solve } from '../../src/engine/solver'
import { step, TREASURE } from '../../src/engine/step'
import type { Action, World } from '../../src/engine/types'
import { draftOf, ENCOUNTERS } from '../../src/gen/encounters'
import { act } from './helpers'

const world = (id: string): World => draftOf(ENCOUNTERS.find((e) => e.id === id)!).toWorld(false, false)
const without = (w: World, id: string): World => ({
  ...w, core: { ...w.core, entities: w.core.entities.flatMap((e) => (e.id !== id ? [e] : e.type === 'fixture' ? [{ ...e, links: [] }] : [])) },
})

describe.each(ENCOUNTERS)('$title', (encounter) => {
  test('can be won in every orientation', () => {
    for (const flip of [false, true]) for (const turn of [false, true]) {
      expect(solve(draftOf(encounter).toWorld(flip, turn)).status).toBe('solved')
    }
  })
  if (encounter.keysMatter) {
    test('needs every tool and lever in it', () => {
      const w = draftOf(encounter).toWorld(false, false)
      const keys = w.core.entities.filter((e) => (e.type === 'pickup' && !TREASURE.has(e.kind)) || e.kind === 'lever')
      expect(keys.length).toBeGreaterThan(0)
      for (const key of keys) expect(solve(without(w, key.id)).status, key.id).toBe('unsolvable')
    })
  }
})

/** Plays the solution up to the first use of an item, then uses it on another tile instead. */
function waste(w: World, item: 'acid' | 'molotov', pick: (cur: World, target: number) => boolean): World[] {
  const start: World = { ...w, inventory: { [item]: 1 }, core: { ...w.core, entities: w.core.entities.filter((e) => e.kind !== item) } }
  const results: World[] = []
  const seen = new Set([start.player])
  const queue = [start]
  for (const cur of queue) {
    cur.core.terrain.forEach((_, target) => {
      const r = step(cur, { type: 'use', item, target })
      if (r.ok && r.world.status === 'playing' && pick(cur, target)) results.push(r.world)
    })
    for (const dir of ['N', 'E', 'S', 'W'] as const) {
      const r = step(cur, { type: 'move', dir } satisfies Action)
      if (r.ok && r.world.status === 'playing' && !seen.has(r.world.player)) { seen.add(r.world.player); queue.push(r.world) }
    }
  }
  return results
}

test('Plague: acid spent on the Ooze leaves ten deadly Rats', () => {
  const spent = waste(world('plague'), 'acid', (cur, t) => cur.core.entities.some((e) => e.kind === 'ooze' && e.at === t))
  expect(spent.length).toBeGreaterThan(0)
  for (const w of spent) expect(solve(w).status).toBe('unsolvable')
})

test('The Silent Choir: losing one voice makes the gap deadly again', () => {
  const choir = world('silent-choir')
  const gap = choir.player + 4
  const skeletons = choir.core.entities.filter((e) => e.kind === 'skeleton')
  expect(evaluate(choir.core).tiles[gap].deadly).toEqual([])
  expect(skeletons).toHaveLength(4)
  for (const lost of skeletons.filter((e) => e.at !== gap)) {
    const core = { ...choir.core, entities: choir.core.entities.filter((e) => e !== lost) }
    const voices = core.entities.filter((e) => e.kind === 'skeleton' || e.kind === 'banshee').length
    expect(voices).toBe(4)
    const oneLess = { ...core, entities: core.entities.filter((e) => e.kind !== 'banshee') }
    expect(evaluate(oneLess).tiles[gap].deadly.length).toBeGreaterThan(0)
  }
})

test('The Forge Press: the crushed Skeleton comes back unless fire stops the Troll', () => {
  const w = world('forge-press')
  const { path } = solve(w) as { path: Action[] }
  const skeletonAfter = (actions: readonly Action[]): boolean =>
    act(w, ...actions).core.entities.some((e) => e.kind === 'skeleton')
  const fire = path.findIndex((a) => a.type === 'use' && a.item === 'firebomb')
  const lever = path.findIndex((a) => a.type === 'interact')
  expect(fire).toBeGreaterThan(lever)
  expect(skeletonAfter(path.slice(0, fire))).toBe(true)
  expect(skeletonAfter(path)).toBe(false)
})
