import { describe, expect, test } from 'vitest'
import { generateFloor, roomTier } from '../../src/gen/floor'

const seeds = Array.from({ length: 500 }, (_, i) => `floor-${i}`)

describe('floor graph over 500 seeds', () => {
  const floors = seeds.map((s) => generateFloor(s, 0))

  test('holds 16 to 22 rooms with one entrance and one boss', () => {
    for (const f of floors) {
      expect(f.rooms.length).toBeGreaterThanOrEqual(16)
      expect(f.rooms.length).toBeLessThanOrEqual(22)
      expect(f.rooms.filter((r) => r.type === 'boss')).toHaveLength(1)
      const entered = new Set(f.rooms.flatMap((r) => r.next))
      expect(f.rooms.filter((r) => !entered.has(r.id)).map((r) => r.id)).toEqual([0])
    }
  })
  test('edges only go one layer forward, and every room leads to the boss', () => {
    for (const f of floors) {
      for (const r of f.rooms) {
        if (r.type === 'boss') expect(r.next).toEqual([])
        else expect(r.next.length).toBeGreaterThan(0)
        for (const n of r.next) expect(f.rooms[n].layer).toBe(r.layer + 1)
      }
    }
  })
  test('edges never cross', () => {
    for (const f of floors) {
      const edges = f.rooms.flatMap((r) => r.next.map((n) => [r, f.rooms[n]] as const))
      for (const [a, b] of edges) {
        for (const [c, d] of edges) if (a.layer === c.layer && a.lane < c.lane) expect(b.lane).toBeLessThanOrEqual(d.lane)
      }
    }
  })
  test('branches, narrows before the boss, and always offers a rest', () => {
    for (const f of floors) {
      const widths = f.rooms.reduce<number[]>((w, r) => ((w[r.layer] = (w[r.layer] ?? 0) + 1), w), [])
      expect(f.rooms.some((r) => r.next.length > 1)).toBe(true)
      expect(Math.min(...widths.slice(2, -1))).toBeLessThanOrEqual(2)
      expect(f.rooms.some((r) => r.type === 'rest')).toBe(true)
    }
  })
  test('the same seed gives the same floor', () => {
    expect(generateFloor('abc', 1)).toEqual(generateFloor('abc', 1))
    expect(generateFloor('abc', 1)).not.toEqual(generateFloor('abd', 1))
  })
})

test('the entrance is always low risk', () => {
  for (const s of seeds) expect(generateFloor(s, 0).rooms[0].risk).toBe(1)
})

test('tier rises with depth, risk and adjustment, within limits', () => {
  const f = generateFloor('tier', 0)
  const boss = f.rooms.at(-1)!
  expect(roomTier(f.rooms[0], 0, 0)).toBe(1)
  expect(roomTier(boss, 0, 0)).toBeGreaterThan(roomTier(f.rooms[0], 0, 0))
  expect(roomTier(f.rooms[0], 0, -5)).toBe(1)
  expect(roomTier(boss, 9, 5)).toBe(6)
})
