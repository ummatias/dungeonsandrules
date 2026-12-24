import { expect, test } from 'vitest'
import { CREATURES, FIXTURES, ITEMS } from '../../src/engine/catalog'
import { ENCOUNTERS } from '../../src/gen/encounters'
import { TOOLS_BY_FLOOR } from '../../src/gen/floor'
import { LOCKS } from '../../src/gen/locks'
import { ARCHETYPES, generateRoom, type Archetype, type GeneratedRoom } from '../../src/gen/room'

const make = (archetype: Archetype, tier: number, floor: number, n: number): GeneratedRoom[] =>
  Array.from({ length: n }, (_, i) => generateRoom({ seed: `balance-${i}`, archetype, tier, floor }))
const mean = (xs: readonly number[]): number => xs.reduce((a, b) => a + b, 0) / xs.length
const length = (rooms: readonly GeneratedRoom[]): number => mean(rooms.map((r) => r.solution.length))

test('each floor ends with its own guardian', () => {
  expect([0, 1, 2].map((floor) => new Set(make('boss', 3 + floor, floor, 6).map((r) => r.title)))).toEqual([
    new Set(['The Stone Queen']), new Set(['The Forge Press']), new Set(['The Last Watch']),
  ])
})

test('trials take longer than passages, and gauntlets longer than puzzles', () => {
  expect(length(make('challenge', 3, 1, 24))).toBeGreaterThan(length(make('traversal', 3, 1, 24)))
  expect(length(make('elite', 3, 1, 16))).toBeGreaterThan(length(make('puzzle', 3, 1, 24)))
})

test('every lock, curated room, creature, item and mechanism turns up', () => {
  const locks = new Set<string>()
  const kinds = new Set<string>(['shield', 'mask', 'boots', ...TOOLS_BY_FLOOR.flat()]) // Rewards
  const look = (rooms: readonly GeneratedRoom[]): void => rooms.forEach((r) => {
    r.locks.forEach((l) => locks.add(l))
    r.world.core.entities.forEach((e) => kinds.add(e.kind))
  })
  for (const floor of [0, 1, 2]) {
    for (const tier of [1, 3, 5]) for (const type of ['puzzle', 'interaction'] as const) look(make(type, tier, floor, 60))
    for (const type of ['challenge', 'elite', 'boss'] as const) look(make(type, 4, floor, 24))
  }
  expect([...LOCKS, ...ENCOUNTERS].map((l) => l.id).filter((id) => !locks.has(id))).toEqual([])
  expect(Object.keys({ ...CREATURES, ...FIXTURES, ...ITEMS }).filter((k) => !kinds.has(k))).toEqual([])
})

test('no archetype needs an unreasonable number of steps', () => {
  for (const type of ARCHETYPES) for (const r of make(type, 4, 2, 8)) expect(r.solution.length, r.title).toBeLessThanOrEqual(45)
})
