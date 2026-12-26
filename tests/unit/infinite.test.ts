import { expect, test } from 'vitest'
import { FLOORS, planOf } from '../../src/grid/generate'

test('every infinite maze has two rows more than the one before', () => {
  const rows = Array.from({ length: 30 }, (_, i) => planOf(FLOORS.length - 1 + i).h)
  expect(rows[0]).toBe(28)
  expect(rows.slice(1).every((h, i) => h === rows[i] + 2)).toBe(true)
})
test('traps and tricks grow with the maze', () => {
  expect(planOf(16)).toMatchObject({ h: 56, tricks: 12, traps: 44 })
})
