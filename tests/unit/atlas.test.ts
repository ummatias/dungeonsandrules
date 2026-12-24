import { readFileSync } from 'node:fs'
import { expect, test } from 'vitest'
import { content, KINDS } from '../../src/grid/content'
import { spriteOf } from '../../src/render/frames'

test('everything a cell can hold has art', () => {
  const { frames } = JSON.parse(readFileSync('src/assets/atlas.json', 'utf8')) as { frames: Record<string, unknown> }
  const missing = [...KINDS.map(spriteOf), 'hero_front', 'hero_fallen', 'i_gold'].filter((n) => !(n in frames) && !(`${n}_0` in frames))
  expect(missing).toEqual([])
})

test('names fit a cell on a phone', () => {
  expect(KINDS.filter((k) => content(k).name.length > 9)).toEqual([])
})
