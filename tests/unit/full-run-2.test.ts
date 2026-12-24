import { expect, test } from 'vitest'
import { play } from './play-run'

test.each([2, 3])('a full run can be won, whatever the player carries (path %i)', (pick) => {
  const run = play(`full-${pick}`, pick)
  expect(run.phase).toBe('won')
  expect(run.floor).toBe(2)
  expect(run.stats.rooms).toBeGreaterThan(18)
})
