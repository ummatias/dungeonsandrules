import { describe, expect, test } from 'vitest'
import { evaluate } from '../../src/engine/evaluate'
import { act, info, kinds, pic, picture, room, rulesAt, tile, wait } from './helpers'

describe('R01 basic occupancy', () => {
  test('a Skeleton makes only its own tile deadly', () => {
    expect(picture(room('...\n.K.\n..@'))).toBe(pic('...\n.X.\n...'))
  })
  test('a Goblin is harmless and can be stepped on', () => {
    expect(picture(room('g@'))).toBe('..')
  })
  test('the cause names the rule, the source and a sentence', () => {
    const [cause] = info(room('K@'), 0, 0).deadly
    expect(cause).toMatchObject({ rule: 'R01', category: 'occupancy', sources: ['skeleton-1'], from: [0] })
    expect(cause.text).toContain('O Esqueleto')
  })
})

describe('R02 Rat threshold', () => {
  test('nine Rats are safe, even in one corner', () => {
    expect(picture(room('rrrrr\nrrrr@'))).toBe(pic('.....\n.....'))
  })
  test('ten Rats are all deadly, counted across walls', () => {
    const w = room('rrrrr#\nrrrr#r\n@.....')
    expect(rulesAt(w, 0, 0)).toEqual(['R02'])
    expect(rulesAt(w, 5, 1)).toEqual(['R02'])
  })
})

describe('R03 and R04 Wolf packs', () => {
  test('a lone Wolf is safe, diagonal Wolves are not a pack', () => {
    expect(picture(room('w.\n.w\n@.'))).toBe(pic('..\n..\n..'))
  })
  test('two connected Wolves are deadly and name each other', () => {
    const w = room('ww@')
    expect(rulesAt(w, 0, 0)).toEqual(['R03'])
    expect(info(w, 0, 0).deadly[0].sources).toEqual(['wolf-1', 'wolf-2'])
  })
  test('destroying the middle Wolf splits a pack into harmless Wolves', () => {
    const w = room('w....\nw....\nw...@')
    const middle = w.core.entities[1]
    const split = { ...w, core: { ...w.core, entities: w.core.entities.filter((e) => e !== middle) } }
    expect(picture(split)).toBe(pic('.....\n.....\n.....'))
  })
})

describe('R05 and R06 Mimic', () => {
  test('copies the nearest creature in line', () => {
    const w = room('?.K.@')
    expect(rulesAt(w, 0, 0)).toEqual(['R05'])
    expect(info(w, 0, 0).deadly[0].sources).toEqual(['mimic-1', 'skeleton-1'])
  })
  test('a Wall hides the source, leaving the Mimic harmless', () => {
    expect(rulesAt(room('?#K.@'), 0, 0)).toEqual([])
  })
  test('looks past another Mimic to the creature behind it', () => {
    const w = room('??K@')
    expect(rulesAt(w, 0, 0)).toEqual(['R05'])
    expect(rulesAt(w, 1, 0)).toEqual(['R05'])
  })
  test('tied sources all apply', () => {
    const w = room('g?K.@')
    expect(evaluate(w.core).creatures.get('mimic-1')!.actsAs).toEqual(['skeleton', 'goblin'])
    expect(rulesAt(w, 1, 0)).toEqual(['R05'])
  })
  test('a Mimic acting as a Wolf joins the pack', () => {
    const w = room('w?@')
    expect(rulesAt(w, 0, 0)).toEqual(['R03'])
  })
})

describe('R07 and R30 Wraith aura', () => {
  test('kills on the eight empty tiles around it', () => {
    expect(picture(room('.....\n..W..\n.....\n@....'))).toBe(pic('.XXX.\n.XXX.\n.XXX.\n.....'))
  })
  test('an active Mage suppresses the aura but not the Wraith tile', () => {
    const w = room('.....\n..W..\n.....\n@...m')
    expect(picture(w)).toBe(pic('.....\n..X..\n.....\n.....'))
    expect(info(w, 1, 1).countered[0]).toMatchObject({ rule: 'R07' })
  })
  test('torchlight clears only the lit part of the aura', () => {
    const w = room('.....\n..W..\n.....\nt...@\n.....')
    expect(rulesAt(w, 1, 2)).toHaveLength(1)
    const lit = room('.....\n..W..\nt....\n....@')
    expect(rulesAt(lit, 1, 2)).toEqual([])
    expect(info(lit, 1, 2).countered[0].rule).toBe('R30')
    expect(rulesAt(lit, 2, 1)).toEqual(['R01'])
  })
})

describe('R08 and R44 Mage and Scroll', () => {
  const legend = { c: { item: 'scroll' as const } }
  test('a Scroll beside a Mage makes both deadly, diagonals included', () => {
    const w = room('m..\n.c.\n..@', { legend })
    expect(picture(w)).toBe(pic('X..\n.X.\n...'))
    expect(rulesAt(w, 0, 0)).toEqual(['R08'])
  })
  test('a distant Scroll is harmless', () => {
    expect(picture(room('m.c@', { legend }))).toBe('....')
  })
})

describe('R17, R28, R29 light and shadow', () => {
  const legend = { i: { creature: 'wisp' as const } }
  test('Shadow is safe without a Wisp', () => {
    expect(rulesAt(room('s@'), 0, 0)).toEqual([])
  })
  test('a Wisp makes every Shadow deadly', () => {
    expect(rulesAt(room('s.#.i\n@....', { legend }), 0, 0)).toEqual(['R17'])
  })
  test('light protects lit Shadow and stops at Walls (R58)', () => {
    const w = room('ts#s\n@..i', { legend })
    expect(rulesAt(w, 1, 0)).toEqual([])
    expect(info(w, 1, 0).countered[0].rule).toBe('R29')
    expect(rulesAt(w, 3, 0)).toEqual(['R17'])
  })
  test('light passes through creatures', () => {
    expect(info(room('tK.@'), 2, 0).lit).toBe(true)
  })
})

describe('R21, R22, R62 Medusa', () => {
  test('petrifies creatures in line, which then block and lose their effects', () => {
    const w = room('M.W.\n....\n...@')
    expect(picture(w)).toBe(pic('X.B.\n....\n....'))
    expect(evaluate(w.core).creatures.get('wraith-1')).toMatchObject({ petrified: true, active: false })
  })
  test('a Wall protects a creature from the gaze', () => {
    expect(evaluate(room('M#K@').core).creatures.get('skeleton-1')!.petrified).toBe(false)
  })
  test('a Mirror in line petrifies the Medusa, frees her victims and makes her tile safe', () => {
    const w = room('M.K\n...\n/.@')
    expect(rulesAt(w, 0, 0)).toEqual([])
    expect(info(w, 0, 0).blocked).toEqual([])
    expect(rulesAt(w, 2, 0)).toEqual(['R01'])
  })
  test('a Wall between Mirror and Medusa breaks the reflection', () => {
    expect(rulesAt(room('M#/@'), 0, 0)).toEqual(['R01'])
  })
  test('two Medusas facing each other petrify each other', () => {
    expect(picture(room('M.M\n@..'))).toBe(pic('B.B\n...'))
  })
})

describe('R45, R46, R55 terrain', () => {
  test('Lava kills on its tile and the four beside it', () => {
    expect(picture(room('...\n.L.\n...\n@..'))).toBe(pic('.X.\nXXX\n.X.\n...'))
  })
  test('Walls and closed doors block', () => {
    expect(picture(room('#D@'))).toBe('BB.')
  })
  test('Spikes kill, Rubble and Bridge are safe', () => {
    expect(picture(room('^,=@'))).toBe('X...')
  })
  test('overlapping causes are all reported', () => {
    expect(rulesAt(room('LK@'), 1, 0)).toEqual(['R01', 'R45'])
  })
})

describe('R34 Molotov', () => {
  test('destroys everything within one tile of the target and nothing else', () => {
    const w = room('ww.\nw$K\n...\nK.@', { inventory: { molotov: 1 } })
    const after = act(w, { type: 'use', item: 'molotov', target: tile(w, 1, 1) })
    expect(kinds(after)).toEqual(['skeleton'])
    expect(after.inventory.molotov).toBe(0)
  })
  test('leaves terrain and levers alone', () => {
    const w = room('lL#\n..@', { inventory: { molotov: 1 } })
    const after = act(w, { type: 'use', item: 'molotov', target: 0 })
    expect(kinds(after)).toEqual(['lever'])
    expect(after.core.terrain).toEqual(w.core.terrain)
  })
})

describe('R38 Frost Bomb', () => {
  test('freezes Lava for three further actions, then it returns', () => {
    const w = room('LLLL\n....\n....\n...@', { inventory: { frost: 1 } })
    let cur = act(w, { type: 'use', item: 'frost', target: 1 })
    expect(picture(cur)).toBe(pic('..XX\n...X\n....\n....'))
    cur = act(cur, wait, wait, wait)
    expect(rulesAt(cur, 0, 0)).toEqual([])
    cur = act(cur, wait)
    expect(rulesAt(cur, 0, 0)).toEqual(['R45'])
  })
})

test('evaluation is pure and repeatable', () => {
  const w = room('M.W?\nLs/t\nrwg@')
  const before = JSON.stringify(w)
  const first = JSON.stringify(evaluate(w.core).tiles)
  expect(JSON.stringify(evaluate({ ...w.core }).tiles)).toBe(first)
  expect(JSON.stringify(w)).toBe(before)
})
