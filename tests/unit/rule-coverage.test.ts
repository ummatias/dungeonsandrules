import { readdirSync, readFileSync } from 'node:fs'
import { describe, expect, test } from 'vitest'
import { evaluate } from '../../src/engine/evaluate'
import { room } from './helpers'

describe('R63 Mage, Wraith and Scroll', () => {
  const legend = { W: { creature: 'wraith' }, M: { creature: 'mage' }, c: { item: 'scroll' } } as const
  const deadly = (map: string): number[] => evaluate(room(map, { legend }).core).tiles.flatMap((t, i) => (t.deadly.length ? [i] : []))

  test('a cursed Mage and its Scroll are deadly, yet the Wraith aura stays silent', () => {
    expect(deadly('.W....Mc.@')).toEqual([1, 6, 7])
  })
  test('without the Mage the aura returns and the Scroll is harmless', () => {
    expect(deadly('.W.....c.@')).toEqual([0, 1, 2])
  })
})

test('every rule has a test named after it, except the two left out', () => {
  const dir = new URL('.', import.meta.url)
  const source = readdirSync(dir).filter((f) => f.endsWith('.test.ts')).map((f) => readFileSync(new URL(f, dir), 'utf8')).join('\n')
  const named = new Set([...source.matchAll(/(?:test|describe)(?:\.each\(.*\))?\(\s*(['"`])(.*?)\1,/g)].flatMap((m) => {
    const ids = [...m[2].matchAll(/R(\d\d)/g)].map((x) => Number(x[1]))
    const range = /R(\d\d)\s*(?:-|to)\s*R?(\d\d)/.exec(m[2])
    return range ? [...ids, ...Array.from({ length: Number(range[2]) - Number(range[1]) + 1 }, (_, i) => Number(range[1]) + i)] : ids
  }))
  // R32 (Sword) is reserved by the plan. R40 (Anchor Charm) guards against a danger no rule creates.
  expect(Array.from({ length: 78 }, (_, i) => i + 1).filter((n) => !named.has(n))).toEqual([32, 40])
})
