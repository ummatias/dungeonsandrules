import { expect, test } from 'vitest'
import { generateRoom } from '../../src/gen/room'
import { everySeedIsWinnable } from './room-check'

everySeedIsWinnable(['traversal', 'interaction', 'puzzle', 'treasure', 'rest'])

test('the same request gives the same room, another seed does not', () => {
  const ask = { seed: 'same', archetype: 'puzzle', tier: 3, floor: 0 } as const
  expect(generateRoom(ask)).toEqual(generateRoom(ask))
  expect(generateRoom({ ...ask, seed: 'other' }).world.core).not.toEqual(generateRoom(ask).world.core)
})

test('puzzle rooms cannot be walked through', () => {
  for (let i = 0; i < 60; i++) {
    const room = generateRoom({ seed: `p${i}`, archetype: 'puzzle', tier: 3, floor: 0 })
    if (!room.fallback) expect(room.solution.some((a) => a.type !== 'move')).toBe(true)
  }
})
