import { expect, test } from 'vitest'
import type { Kind } from '../../src/grid/content'
import type { Grid } from '../../src/grid/generate'
import { floorName, mark, newRun, nextFloor, reasonsFor, retry, stepTo, withGrid, worldOf, type RunState } from '../../src/run/run'
import { loadRun, saveRun, type Store } from '../../src/run/storage'

const grid: Grid = {
  page: { w: 4, h: 2, cells: ['start', 'gold', 'moss', 'exit', 'skeleton', 'spider', 'wall', 'wall'] satisfies Kind[] }, route: [0, 1, 2, 3],
}
// The web bars the Gold, so the open variant swaps the Spider for a Skeleton.
const open: Grid = { ...grid, page: { ...grid.page, cells: grid.page.cells.map((c) => (c === 'spider' ? 'skeleton' : c)) } }
const start = (g: Grid): RunState => [0, 1, 2].reduce((r, f) => withGrid(r, f, g), newRun('t'))
const go = (run: RunState, ...tiles: number[]): RunState => tiles.reduce((r, t) => stepTo(r, t).run, run)
const memory = (): Store => {
  const data = new Map<string, string>()
  return { getItem: (k) => data.get(k) ?? null, setItem: (k, v) => void data.set(k, v), removeItem: (k) => void data.delete(k) }
}

test('dying keeps marks and knowledge, and the next attempt starts over', () => {
  const dead = go(mark(start(open), 5, 'deadly'), 1, 5)
  expect(dead.phase).toBe('dead')
  expect(reasonsFor(dead, 5)[0].text).toContain('Esqueleto')
  const again = retry(dead)
  expect(again).toMatchObject({ phase: 'playing', walked: [], earlier: [1], attempts: 2, marks: { 5: 'deadly' }, found: { 5: 'deadly' } })
  expect(worldOf(again).inventory.gold).toBeUndefined()
})

test('a barred cell counts once', () => {
  const run = go(start(grid), 1, 1)
  expect(run).toMatchObject({ phase: 'playing', walked: [], bumps: 1, found: { 1: 'barred' } })
})

test('clearing all three floors wins and records each result', () => {
  let run = go(start(open), 1, 2, 3)
  expect(run.phase).toBe('cleared')
  run = go(nextFloor(run), 1, 2, 3)
  run = go(nextFloor(run), 1, 2, 3)
  expect(run.phase).toBe('won')
  expect(run.results).toEqual(Array(3).fill({ attempts: 1, bumps: 0, steps: 3, treasure: 1 }))
})

test('marks toggle and replace each other', () => {
  const run = mark(start(open), 2, 'safe')
  expect(run.marks).toEqual({ 2: 'safe' })
  expect(mark(run, 2, 'deadly').marks).toEqual({ 2: 'deadly' })
  expect(mark(run, 2, 'safe').marks).toEqual({})
})

test('a run survives saving, and damaged or old saves are recognised', () => {
  const store = memory()
  expect(loadRun(store).status).toBe('none')
  const run = go(start(open), 1, 2)
  saveRun(store, run)
  const loaded = loadRun(store)
  expect(loaded).toEqual({ status: 'found', run })
  saveRun(store, { ...run, walked: [3] })
  expect(loadRun(store).status).toBe('unreadable')
  saveRun(store, { ...run, version: -1 })
  expect(loadRun(store).status).toBe('outdated')
  store.setItem('rulesanddungeons.grid', '{')
  expect(loadRun(store).status).toBe('unreadable')
})

test('after the third floor the run goes on for as long as the player likes', () => {
  let run = start(open)
  for (let f = 0; f < 3; f++) run = nextFloor(go(run, 1, 2, 3))
  expect(run).toMatchObject({ floor: 3, phase: 'playing', walked: [], attempts: 1 })
  for (let f = 3; f < 6; f++) {
    run = go(withGrid(run, f, open), 1, 2, 3)
    expect(run.phase).toBe('cleared')
    run = nextFloor(run)
  }
  expect(run).toMatchObject({ floor: 6, phase: 'playing' })
  expect(run.results).toHaveLength(6)
  // Pages behind the player are let go, so a long run still fits in the browser's storage.
  expect(run.grids.filter(Boolean)).toHaveLength(0)
  expect([2, 3, 4].map(floorName)).toEqual(['A Corte Submersa', 'O Abismo 1', 'O Abismo 2'])
})

test('a run in infinite mode survives saving, also before its maze is drawn', () => {
  const store = memory()
  let run = start(open)
  for (let f = 0; f < 3; f++) run = nextFloor(go(run, 1, 2, 3))
  saveRun(store, run)
  expect(loadRun(store)).toEqual({ status: 'found', run })
  run = go(withGrid(run, 3, open), 1, 2)
  saveRun(store, run)
  expect(loadRun(store)).toEqual({ status: 'found', run })
})
