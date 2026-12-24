import { describe, expect, test } from 'vitest'
import { evaluate } from '../../src/engine/evaluate'
import type { World } from '../../src/engine/types'
import { CONTENT, type Kind } from '../../src/grid/content'
import { generateGrid, proves } from '../../src/grid/generate'
import { settle, type Page } from '../../src/grid/page'
import { enter, explain, whySafe } from '../../src/grid/play'
import { SAMPLE, SAMPLE_ROUTE } from '../../src/ui/sample'

/** A page written as words, one row per line. */
const page = (text: string): Page => {
  const rows = text.trim().split('\n').map((r) => r.trim().split(/\s+/) as Kind[])
  for (const k of rows.flat()) if (!(k in CONTENT)) throw new Error(`Unknown content ${k}`)
  return { w: rows[0].length, h: rows.length, cells: rows.flat() }
}
const deadly = (p: Page): number[] => evaluate(settle(p).world.core).tiles.flatMap((t, i) => (t.deadly.length ? [i] : []))
const walk = (p: Page, ...tiles: number[]): World => tiles.reduce((w, t) => {
  const r = enter(p, w, t)
  if (r.type !== 'moved') throw new Error(`${r.type} at ${t}`)
  return r.world
}, settle(p).world)

describe('settling the page', () => {
  test('the losing side of a fight leaves safe cells', () => {
    expect(deadly(page('start dwarf orc orc'))).toEqual([2, 3])
  })
  test('bites spread from one to the next', () => {
    const p = page('start moss cultist thief vampire')
    expect(settle(p).past.map((e) => e.at)).toEqual([3, 2])
    expect(deadly(p)).toEqual([2, 3, 4])
  })
  test('Giants crush what stands between them', () => {
    expect(deadly(page('start giant skeleton zombie giant'))).toEqual([1, 4])
    expect(deadly(page('start giant wall zombie giant'))).toEqual([1, 3, 4])
  })
  test('a Troll that keeps restarting a fight makes the page unstable, so it is never used', () => {
    expect(settle(page('start dwarf orc orc')).stable).toBe(true)
    expect(settle(page('start troll dwarf orc orc')).stable).toBe(false)
  })
})

describe('stepping', () => {
  test('a deadly cell ends the attempt and names the rule', () => {
    const w = walk(page('start skeleton exit'), 1)
    expect(w.status).toBe('dead')
    expect(w.death!.causes[0].rule).toBe('R01')
  })
  test('the Exit wins', () => {
    expect(walk(page('start moss exit'), 1, 2).status).toBe('won')
  })
  test('a web stops the player without moving them', () => {
    const p = page('start moss moss spider')
    const r = enter(p, settle(p).world, 1)
    expect(r).toMatchObject({ type: 'barred', tile: 1 })
  })
  test('Walls are refused at no cost, and so are cells that do not touch', () => {
    const p = page('start wall moss')
    expect(enter(p, settle(p).world, 1).type).toBe('refused')
    expect(enter(p, settle(p).world, 2).type).toBe('refused')
  })
  test('the Molotov goes off when stepped on', () => {
    expect(walk(page('start molotov skeleton exit'), 1, 2, 3).status).toBe('won')
  })
  test('the Bow silences what stands exactly five cells away', () => {
    expect(walk(page('start bow moss moss moss moss skeleton exit'), 1, 2, 3, 4, 5, 6, 7).status).toBe('won')
    expect(walk(page('start bow moss moss moss skeleton exit'), 1, 2, 3, 4, 5).status).toBe('dead')
  })
  test('the Antidote and the Mask work from then on', () => {
    expect(walk(page('start antidote moss exit\nwall wall snake wall'), 1, 2, 3).status).toBe('won')
    expect(walk(page('start moss moss exit\nwall wall snake wall'), 1, 2).status).toBe('dead')
    expect(walk(page('start mask skeleton skeleton exit'), 1, 2, 3, 4).status).toBe('won')
  })
})

test('an explanation tells what happened before the first step', () => {
  const p = page('start cultist vampire')
  const { past } = settle(p)
  const reasons = explain(p, past, walk(p, 1).death!.causes)
  expect(reasons.map((r) => r.rule)).toEqual(['R01', 'R10'])
  expect(reasons[1].text).toBe('O Cultista que estava aqui foi mordido e virou Vampiro.')
  expect(reasons[1].from).toContain(2)
})

test('the sample on the title screen is solved correctly, and its captions are true', () => {
  expect(proves(SAMPLE, SAMPLE_ROUTE)).toBe(true)
  const bad = deadly(SAMPLE)
  expect(bad).not.toContain(SAMPLE.cells.indexOf('dwarf'))
  expect(bad).toContain(SAMPLE.cells.indexOf('gold'))
})

test('the same seed always draws the same page', () => {
  expect(generateGrid('same', 0)).toEqual(generateGrid('same', 0))
})

test('a safe surprise can be explained', () => {
  const why = (p: Page, i: number): string => { const { past, world } = settle(p); return whySafe(p, past, world, i).map((r) => r.text).join(' ') }
  expect(why(page('start dwarf orc orc'), 1)).toContain('O Anão que estava aqui já tinha sido destruído.')
  expect(why(page('start shadow torch wisp'), 1)).toContain('luz da Tocha')
  expect(why(page('start medusa mirror moss'), 1)).toContain('Espelho')
  expect(why(page('start moss moss moss'), 1)).toBe('')
})
