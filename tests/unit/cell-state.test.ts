import { expect, test } from 'vitest'
import type { Kind } from '../../src/grid/content'
import { FLOORS, type Grid } from '../../src/grid/generate'
import { mark, newRun, retry, stepTo, type RunState } from '../../src/run/run'
import { cellStates } from '../../src/ui/cell-state'

function begin(text: string): RunState {
  const cells = text.split(' ') as Kind[]
  const grid: Grid = { page: { w: cells.length, h: 1, cells }, route: [] }
  return { ...newRun('t'), grids: FLOORS.map(() => grid) }
}
const on = (run: RunState, i: number): string[] => Object.entries(cellStates(run)[i].flags).filter(([, v]) => v).map(([k]) => k)

test('before the first step only Start says anything', () => {
  const run = begin('start gold skeleton exit')
  expect([0, 1, 2, 3].map((i) => on(run, i))).toEqual([['here'], [], [], []])
  expect(cellStates(run)[2].label).toBe('Esqueleto, linha 1, coluna 3')
})
test('marks, taken items and the walk show', () => {
  const run = mark(mark(stepTo(stepTo(begin('start gold moss skeleton exit'), 1).run, 2).run, 3, 'deadly'), 4, 'safe')
  expect(on(run, 1)).toEqual(['gone', 'walked'])
  expect(on(run, 2)).toEqual(['here', 'walked'])
  expect(on(run, 3)).toEqual(['mark-deadly'])
  expect(on(run, 4)).toEqual(['mark-safe'])
  expect(cellStates(run)[3].label).toMatch(/marcada como mortal$/)
})
test('a death shows its cell and stays known in the next attempt', () => {
  const dead = stepTo(begin('start planks lava exit'), 1).run
  expect(on(dead, 1)).toEqual(expect.arrayContaining(['here', 'fatal', 'found-deadly']))
  expect(on(retry(dead), 1)).toEqual(['found-deadly'])
})
test('answers show only once the floor is cleared', () => {
  const run = begin('skeleton start exit')
  expect(on(run, 0)).toEqual([])
  expect(on(stepTo(run, 2).run, 0)).toEqual(['lethal'])
})
