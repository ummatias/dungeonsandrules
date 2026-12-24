import { readdirSync, readFileSync } from 'node:fs'
import { expect, test } from 'vitest'
import { content, KINDS } from '../../src/grid/content'

/** Common English words that are not also Portuguese ones. */
const ENGLISH = /(?<!\p{L})(the|and|you|your|with|this|that|are|is|was|of|to|it|its|on|in|deadly|safe|until|unless|wall|walls|creature|creatures|cell|tile|room)(?!\p{L})/iu

test('no sentence the player can read is still in English', () => {
  const files = ['src/engine', 'src/grid', 'src/ui', 'src/run'].flatMap((d) => readdirSync(d).map((f) => `${d}/${f}`)).filter((f) => f.endsWith('.ts'))
  const left = files.flatMap((file) => readFileSync(file, 'utf8').split('\n')
    // Comments and messages for developers stay in English.
    .filter((line) => !/^\s*(\/\/|\/?\*)|^import |new Error\(|console\./.test(line)).map((line) => line.replace(/\s\/\/ .*$/, '').replace(/\/\*\*.*?\*\//, ''))
    .flatMap((line) => [...line.matchAll(/'([^']*)'|"([^"]*)"|`([^`]*)`/g)].map((m) => (m[1] ?? m[2] ?? m[3]).replace(/\$\{[^}]*\}/g, 'x')))
    .filter((text) => /^\p{Lu}[^]*\s/u.test(text) && text !== 'Dungeons and Rules' && ENGLISH.test(text)).map((text) => `${file}: ${text}`))
  expect(left).toEqual([])
})

test('every cell has its own name', () => {
  const names = KINDS.map((k) => content(k).name)
  expect(new Set(names).size).toBe(names.length)
})
