import { describe, expect, test } from 'vitest'
import type { Action, Inventory, Link, World } from '../../src/engine/types'
import { act, go, info, pic, picture, room as parse, rulesAt, wait } from './helpers'
import { GEAR } from './legend'

const room = (map: string, inventory: Inventory = {}, more: Parameters<typeof parse>[1] = {}): World =>
  parse(map, { ...more, legend: { ...GEAR, ...more?.legend }, inventory })
const touch = (target: number): Action => ({ type: 'interact', target })

describe('deadly ground', () => {
  test('R56 pits and R78 swamp kill, bridges do not', () => {
    expect(picture(room('PS=o@'))).toBe('XX...')
    expect([...rulesAt(room('PS@'), 0, 0), ...rulesAt(room('PS@'), 1, 0)]).toEqual(['R56', 'R78'])
  })
})

describe('R35 and R61 Resonance Bell', () => {
  test('silences its row and column until the end of the next action, once', () => {
    const w = act(room('bK.\n@..'), touch(0))
    expect(rulesAt(w, 1, 0)).toEqual([])
    expect(rulesAt(act(w, wait), 1, 0)).toEqual([])
    expect(rulesAt(act(w, wait, wait), 1, 0)).toEqual(['R01'])
    expect(() => act(w, touch(0))).toThrow(/tocou/)
  })
  test('walls stop it, terrain ignores it and a Golem resists it', () => {
    expect(rulesAt(act(room('b#K\n@..'), touch(0)), 2, 0)).toEqual(['R01'])
    expect(rulesAt(act(room('b^.\n@..'), touch(0)), 1, 0)).toEqual(['R55'])
    expect(rulesAt(act(room('bKX\n@..'), touch(0)), 1, 0)).toEqual(['R01'])
  })
})

describe('R36, R52 and R68 bent light', () => {
  const lit = (w: World): string => {
    const out: string[] = []
    for (let y = 0; y < w.core.h; y++) out.push(Array.from({ length: w.core.w }, (_, x) => (info(w, x, y).lit ? '*' : '.')).join(''))
    return out.join('\n')
  }
  test('a Prism turns the ray once', () => {
    expect(lit(room('t.c.\n#...\n#..@'))).toBe(pic('***.\n..*.\n..*.'))
    expect(lit(room('#..@\n#...\nt.a.'))).toBe(pic('..*.\n..*.\n***.'))
  })
  test('reflective floor turns light and gazes, and loops end', () => {
    expect(lit(room('t.).\n#...\n#..@'))).toBe(pic('***.\n..*.\n..*.'))
    expect(rulesAt(room('C.).\n#...\n#..@'), 2, 2)).toEqual(['R75'])
    expect(lit(room('t).).\n#....\n#).).\n@....'))).toContain('*')
  })
  test('a lever flips a Prism', () => {
    const w = room('#....\nt.c..\n#..l@', {}, { legend: { l: { fixture: 'lever', links: [{ type: 'entity', id: 'prism-1' }] } } })
    expect([info(w, 2, 2).lit, info(w, 2, 0).lit]).toEqual([true, false])
    const flipped = act(w, touch(13))
    expect([info(flipped, 2, 2).lit, info(flipped, 2, 0).lit]).toEqual([false, true])
  })
})

describe('R48, R49, R50 and R69 electricity', () => {
  test('runs from a Generator through water and electric floor', () => {
    expect(picture(room('G~e.e@'))).toBe('BBX...')
    expect(rulesAt(room('Ge@'), 1, 0)).toEqual(['R49'])
  })
  test('Gloves protect from it, but not from lava', () => {
    expect(act(room('Ge.@', { gloves: 1 }), go('W'), go('W')).status).toBe('playing')
    expect(act(room('eL.@', { gloves: 1 }), go('W')).status).toBe('dead')
  })
  test('a Pressure Plate powers the floor before the step is judged', () => {
    const links: Link[] = [{ type: 'entity', id: 'generator-1' }]
    const w = room('Gex@', {}, { legend: { G: { fixture: 'generator', on: false } }, plates: { 2: links } })
    expect(rulesAt(w, 1, 0)).toEqual([])
    const on = act(w, go('W'))
    expect(on.status).toBe('playing')
    expect(rulesAt(on, 1, 0)).toEqual(['R49'])
  })
  test('R70 freezing lava leaves electricity on', () => {
    const w = act(room('GeL..@', { frost: 1 }), { type: 'use', item: 'frost', target: 2 })
    expect(picture(w)).toBe('BX....')
  })
})

describe('R51 Pressure Plate', () => {
  test('switches its targets each time it is entered', () => {
    const w = room('D.x@', {}, { plates: { 2: [{ type: 'terrain', at: 0, a: 'door', b: 'door_open' }] } })
    const open = act(w, go('W'))
    expect(open.core.terrain[0]).toBe('door_open')
    expect(act(open, wait).core.terrain[0]).toBe('door_open')
    expect(act(open, go('W'), go('E')).core.terrain[0]).toBe('door')
  })
})

describe('R53 Poison Gas', () => {
  test('spreads one tile per action over empty floor and kills', () => {
    const w = room('....K.@', {}, { gas: [0] })
    expect(picture(w)).toBe('X...X..')
    expect(picture(act(w, wait))).toBe('XX..X..')
    expect(picture(act(w, wait, wait, wait, wait, wait))).toBe('XXXXX..')
    expect(act(room('..@', {}, { gas: [0] }), wait, wait).status).toBe('dead')
  })
  test('walls stop it and a vent clears it', () => {
    const w = room('.#.l@', {}, { gas: [0], legend: { l: { fixture: 'lever', links: [{ type: 'vent' }] } } })
    expect(act(w, wait, wait).core.gas).toEqual([0])
    expect(act(w, touch(3)).core.gas).toEqual([])
  })
  test('the Hourglass holds it back', () => {
    const w = room('.....@', { hourglass: 1 }, { gas: [0] })
    expect(act(w, { type: 'use', item: 'hourglass' }, wait).core.gas).toEqual([0])
    expect(act(w, { type: 'use', item: 'hourglass' }, wait, wait).core.gas).toEqual([0, 1])
  })
})
