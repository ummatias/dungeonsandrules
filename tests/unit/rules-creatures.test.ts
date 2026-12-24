import { describe, expect, test } from 'vitest'
import { evaluate } from '../../src/engine/evaluate'
import type { World } from '../../src/engine/types'
import { info, pic, picture, room as parse, rulesAt, tile } from './helpers'
import { FULL } from './legend'

const room = (map: string): World => parse(map, { legend: FULL })
const neutral = (w: World, id: string, how: 'full' | 'aura' = 'full'): World =>
  ({ ...w, core: { ...w.core, entities: w.core.entities.map((e) => (e.id === id && e.type === 'creature' ? { ...e, neutral: how } : e)) } })

describe('auras', () => {
  test('R71 Mummy curses the empty floor beside it', () => {
    expect(picture(room('...\n.U.\n.K.\n@..'))).toBe(pic('.X.\nXXX\n.X.\n...'))
    expect(rulesAt(room('.U@'), 0, 0)).toEqual(['R71'])
  })
  test('R73 Ogre reaches occupied tiles too', () => {
    expect(rulesAt(room('.O.\n.g.\n@..'), 1, 1)).toEqual(['R73'])
  })
  test('R74 Demon corrupts the eight tiles around it', () => {
    expect(picture(room('...\n.d.\n...\n@..'))).toBe(pic('XXX\nXXX\nXXX\n...'))
  })
  test('R25 Snake poison has its own category', () => {
    expect(info(room('.n.@'), 0, 0).deadly[0]).toMatchObject({ rule: 'R25', category: 'poison' })
  })
  test('R18 and R59 Ooze slimes empty floor and adds to Lava', () => {
    expect(rulesAt(room('z.L@'), 1, 0)).toEqual(['R18', 'R45'])
  })
  test('R13 Reaper covers a 5x5 square but walls stay blocked', () => {
    expect(picture(room('......\n......\n#.R...\n......\n......\n@.....'))).toBe(pic('XXXXX.\nXXXXX.\nBXXXX.\nXXXXX.\nXXXXX.\n......'))
  })
  test('neutralizing only the aura leaves the occupied tile deadly', () => {
    const w = neutral(room('...\n.R.\n@..'), 'reaper-1', 'aura')
    expect(picture(w)).toBe(pic('...\n.X.\n...'))
    expect(info(w, 0, 0).countered).toHaveLength(1)
  })
})

describe('lines', () => {
  test('R72 Witch curses the nearest item in line, and all tied items', () => {
    const w = room('$.H$.\n.....\n..$..\n@....')
    expect(rulesAt(w, 3, 0)).toEqual(['R72'])
    expect(rulesAt(w, 0, 0)).toEqual([])
    const tied = room('$H$@')
    expect([rulesAt(tied, 0, 0), rulesAt(tied, 2, 0)]).toEqual([['R72'], ['R72']])
    expect(rulesAt(room('$#H@'), 0, 0)).toEqual([])
  })
  test('R75 Cyclops gaze runs to the wall, and a Mirror turns it clockwise', () => {
    expect(picture(room('C..#.\n.....\n@....'))).toBe(pic('XXXB.\nX....\nX....'))
    const turned = room('C./..\n.....\n....@')
    expect(rulesAt(turned, 2, 2)).toEqual(['R75'])
    expect(rulesAt(turned, 4, 0)).toEqual([])
  })
  test('R76 Minotaur blocks empty tiles in line without making them deadly', () => {
    const w = room('N..#.\n.....\n@....')
    expect(picture(w)).toBe(pic('XBBB.\nB....\nB....'))
    expect(info(w, 1, 0).blocked[0].rule).toBe('R76')
  })
  test('R24 Spider webs two tiles each way, stopping at walls and burnt tiles', () => {
    const w = room('S...\n#...\n...@')
    expect(picture(w)).toBe(pic('XBB.\nB...\n....'))
    expect(info({ ...w, core: { ...w.core, cleared: [1] } }, 1, 0).blocked).toEqual([])
  })
})

describe('groups', () => {
  test('R77 a lone Zombie is only deadly itself, a horde also kills beside it', () => {
    expect(picture(room('.Z.\n...\n@..'))).toBe(pic('.X.\n...\n...'))
    expect(picture(room('.ZZ.\n....\n@...'))).toBe(pic('XXXX\n.XX.\n....'))
  })
  test('R26 and R27 a Thief beside treasure makes it deadly, not itself', () => {
    const w = room('h$.\ne..\n..@')
    expect(rulesAt(w, 1, 0)).toEqual(['R26'])
    expect(rulesAt(w, 0, 1)).toEqual(['R27'])
    expect(rulesAt(w, 0, 0)).toEqual([])
  })
})

describe('amplifiers', () => {
  test('R16 and R57 Gargoyle makes harmless creatures in line deadly until a wall', () => {
    expect(rulesAt(room('y.w.@'), 2, 0)).toEqual(['R16'])
    expect(rulesAt(room('y#w.@'), 2, 0)).toEqual([])
  })
  test('R19 Banshee makes neighbouring creatures deadly but not empty floor', () => {
    const w = room('g..\n.B.\n@..')
    expect(rulesAt(w, 0, 0)).toEqual(['R19'])
    expect(rulesAt(w, 1, 0)).toEqual([])
  })
})

describe('suppressors', () => {
  test('R15 and R66 Chuck silences creatures but not terrain or item hazards', () => {
    const w = room('cKR^\nmp..\nh$..\n@...')
    expect(rulesAt(w, 1, 0)).toEqual([])
    expect(rulesAt(w, 3, 0)).toEqual(['R55'])
    expect(rulesAt(w, 1, 1)).toEqual(['R08'])
    expect(rulesAt(w, 1, 2)).toEqual(['R26'])
    expect(info(w, 1, 0).countered[0].rule).toBe('R15')
  })
  test('R20 Golem keeps aligned creatures dangerous under Chuck', () => {
    const w = room('X.K\nc.K\n@..')
    expect(rulesAt(w, 2, 0)).toEqual(['R01'])
    // Chuck stands between: this Skeleton is not in line with the Golem.
    expect(rulesAt(w, 2, 1)).toEqual([])
    expect(rulesAt(room('X#K\nc..\n@..'), 2, 0)).toEqual([])
  })
  test('R20 Golem also protects against neutralization', () => {
    const w = neutral(room('X.K@'), 'skeleton-1')
    expect(rulesAt(w, 2, 0)).toEqual(['R01'])
    expect(rulesAt(neutral(room('..K@'), 'skeleton-1'), 2, 0)).toEqual([])
  })
  test('a petrified Golem protects nobody', () => {
    const w = neutral(room('M...\n....\nX.K.\n...@'), 'skeleton-1')
    expect(rulesAt(w, 2, 2)).toEqual([])
  })
  test('R12 Oracle needs four deadly neighbours', () => {
    const three = room('KK.\nKa.\n^.@')
    expect(rulesAt(three, 0, 0)).toEqual(['R01'])
    const four = room('KKK\nKa.\n^.@')
    expect(rulesAt(four, 0, 0)).toEqual([])
    expect(info(four, 0, 0).countered[0].rule).toBe('R12')
    expect(rulesAt(four, 0, 2)).toEqual(['R55'])
  })
  test('R12 nothing a creature does reaches the Oracle itself', () => {
    expect(rulesAt(room('aRB@'), 0, 0)).toEqual([])
    expect(evaluate(room('M.a@').core).creatures.get('oracle-1')!.petrified).toBe(false)
  })
  test('R60 Oracle also cancels Banshee amplification in its area', () => {
    const w = room('KKK.\nBag.\n...@')
    expect(rulesAt(w, 0, 0)).toEqual([])
    expect(rulesAt(w, 2, 1)).toEqual([])
  })
  test('R07 a neutralized Mage protects nobody', () => {
    expect(rulesAt(neutral(room('.W..m@'), 'mage-1'), 0, 0)).toEqual(['R07'])
  })
})

describe('R14 Titan', () => {
  const w = room('.....t\nI.....\n......\n......\n......\n......\n@.....')
  test('its four tiles and the three rows in front are deadly', () => {
    expect(picture(w)).toBe(pic('......\nXX....\nXX....\nXXXXXX\nXXXXXX\nXXXXXX\n......'))
  })
  test('the band can be switched off', () => {
    const off = { ...w, core: { ...w.core, entities: w.core.entities.map((e) => (e.kind === 'titan' ? { ...e, on: false } : e)) } } as World
    expect(rulesAt(off, 3, 4)).toEqual([])
    expect(rulesAt(off, 1, 2)).toEqual(['R14'])
  })
  test('it blocks light', () => {
    const lit = room('...\nI..\n...\n@..\nt..')
    expect(info(lit, 0, 3).lit).toBe(true)
    expect(info(lit, 0, 0).lit).toBe(false)
  })
})

test('a Mimic copies auras from its own tile', () => {
  const w = room('?..z\n....\n...@')
  expect(rulesAt(w, 0, 1)).toEqual(['R05'])
  expect(info(w, 0, 1).deadly[0].text).toContain('Gosma')
})

test('every deadly or blocked tile explains itself', () => {
  const w = room('UHOTdC.\nNSnZZo.\nfVGaRc.\nyizBXhb\nu$epmW?\nMwrgK.@')
  for (const t of evaluate(w.core).tiles) {
    for (const c of [...t.deadly, ...t.blocked, ...t.countered.map((x) => x.cause)]) {
      expect(c.text.length).toBeGreaterThan(10)
      expect(c.from.length).toBeGreaterThan(0)
    }
  }
  expect(tile(w, 0, 0)).toBe(0)
})
