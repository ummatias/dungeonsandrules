import { describe, expect, test } from 'vitest'
import type { Action, Inventory, ItemKind, World } from '../../src/engine/types'
import { act, go, info, kinds, pic, picture, refused, room as parse, rulesAt, tile, wait } from './helpers'
import { GEAR } from './legend'

const room = (map: string, inventory: Inventory = {}): World => parse(map, { legend: GEAR, inventory })
const use = (item: ItemKind, target?: number, target2?: number): Action => ({ type: 'use', item, target, target2 })

describe('R41 Acid Flask', () => {
  test('destroys one creature or mechanism in range', () => {
    const w = room('@.KK', { acid: 2 })
    expect(kinds(act(w, use('acid', 2)))).toEqual(['skeleton'])
    expect(kinds(act(room('@.G', { acid: 1 }), use('acid', 2)))).toEqual([])
  })
  test('refuses floor, walls, items and levers', () => {
    const w = room('@#$l.', { acid: 1 })
    for (const t of [1, 2, 3]) expect(refused(w, use('acid', t))).toMatch(/criatura ou mecanismo/)
    expect(refused(room('@...K', { acid: 1 }), use('acid', 4))).toMatch(/alcance/)
  })
  test('removes Ooze slime at once', () => {
    expect(picture(act(room('u..@', { acid: 1 }), use('acid', 0)))).toBe('....')
  })
})

describe('Antidote', () => {
  test('protects from Snake poison only, for this room', () => {
    const w = room('n.@', { antidote: 1 })
    expect(act(w, go('W')).status).toBe('dead')
    const safe = act(w, use('antidote'), go('W'))
    expect(safe.status).toBe('playing')
    expect(act(safe, go('W')).status).toBe('dead')
    expect(refused(act(room('n.@', { antidote: 2 }), use('antidote')), use('antidote'))).toMatch(/já está/)
  })
})

describe('Reaper Seal and Cleansing Vial', () => {
  test('the Seal calms the aura but not the tile', () => {
    expect(picture(act(room('R..@', { seal: 1 }), use('seal', 0)))).toBe('X...')
    expect(refused(room('K..@', { seal: 1 }), use('seal', 0))).toMatch(/Ceifador/)
  })
  test('the Vial works on the Demon or on its corruption', () => {
    expect(picture(act(room('E..@', { vial: 1 }), use('vial', 0)))).toBe('X...')
    expect(picture(act(room('E..@', { vial: 1 }), use('vial', 1)))).toBe('X...')
    expect(picture(act(room('.E..E.@', { vial: 1 }), use('vial', 5)))).toBe('.X..X..')
    expect(refused(room('E..@', { vial: 1 }), use('vial', 2))).toMatch(/Demônio/)
  })
  test('R20 a Golem in line refuses both', () => {
    expect(refused(room('XR..@', { seal: 1 }), use('seal', 1))).toMatch(/Golem/)
  })
})

describe('R54 Fire Bomb', () => {
  test('burns webs for good without hurting the Spider', () => {
    const w = act(room('z..@', { firebomb: 1 }), use('firebomb', 1))
    expect(picture(w)).toBe('X...')
    expect(picture(act(w, wait, wait))).toBe('X...')
  })
  test('ignites planks and dry moss for three actions, then leaves ash', () => {
    const w = act(room('pdo..@', { firebomb: 1 }), use('firebomb', 1 + 1))
    expect(w.core.terrain.slice(0, 3)).toEqual(['planks', 'burning', 'moss'])
    expect(rulesAt(w, 1, 0)).toEqual(['R54'])
    expect(act(w, wait, wait, wait).core.terrain[1]).toBe('burning')
    expect(act(w, wait, wait, wait, wait).core.terrain[1]).toBe('ash')
  })
  test('R23 stops a Troll from raising the dead', () => {
    const w = room('KT..@', { firebomb: 1, acid: 1 })
    expect(kinds(act(w, go('W'), use('acid', 0)))).toEqual(['skeleton', 'troll'])
    expect(kinds(act(w, go('W'), use('firebomb', 1), use('acid', 0)))).toEqual(['troll'])
  })
})

describe('Smoke Bomb', () => {
  test('blocks a gaze for this action and the next', () => {
    const w = act(room('C.....\n......\n@.....', { smoke: 1 }), go('E'), use('smoke', 7))
    expect(rulesAt(w, 0, 2)).toEqual([])
    expect(rulesAt(act(w, wait), 0, 2)).toEqual([])
    expect(rulesAt(act(w, wait, wait), 0, 2)).toEqual(['R75'])
  })
  test('does not stop auras or light, and only reaches next to you', () => {
    const w = room('t.R..\n.....\n....@', { smoke: 1 })
    expect(refused(w, use('smoke', 0))).toMatch(/ao seu lado/)
    const smoked = act(room('t..@', { smoke: 1 }), use('smoke', 2))
    expect(info(smoked, 3, 0).lit).toBe(true)
  })
})

describe('Displacement Scroll', () => {
  test('moves you to a safe empty tile within three', () => {
    const w = room('@#..K.', { displacement: 1 })
    expect(act(w, use('displacement', 2)).player).toBe(2)
    expect(refused(w, use('displacement', 1))).toMatch(/segura/)
    expect(refused(w, use('displacement', 5))).toMatch(/alcance/)
    expect(refused(room('@.K', { displacement: 1 }), use('displacement', 2))).toMatch(/segura/)
  })
})

describe('Emergency Flare', () => {
  test('lights the row and column for three more actions', () => {
    const w = act(room('si.@\n....', { flare: 1 }), use('flare'))
    expect(rulesAt(w, 0, 0)).toEqual([])
    expect(rulesAt(act(w, go('S'), wait, wait), 0, 0)).toEqual([])
    expect(rulesAt(act(w, go('S'), wait, wait, wait), 0, 0)).toEqual(['R17'])
  })
})

describe('R39 Mirror Shield', () => {
  const map = 'C...\n#...\n#..@'
  test('blocks one gaze per room, for as long as that action lasts', () => {
    const w = room(map, { shield: 1 })
    const once = act(w, go('N'), go('N'))
    expect(once.status).toBe('playing')
    expect(once.shieldUsed).toBe(true)
    expect(act(once, wait).status).toBe('dead')
    expect(act(once, go('S')).status).toBe('playing')
    expect(act(once, go('S'), go('N')).status).toBe('dead')
  })
  test('does not block a creature tile, an aura or lava', () => {
    expect(act(room('K@', { shield: 1 }), go('W')).status).toBe('dead')
    expect(act(room('L.@', { shield: 1 }), go('W')).status).toBe('dead')
    expect(act(room('R..@', { shield: 1 }), go('W')).status).toBe('dead')
  })
  test("blocks the Witch's curse once", () => {
    expect(act(room('H.$@', { shield: 1 }), go('W')).inventory.gold).toBe(1)
  })
})

describe('R33 Mask', () => {
  test('crosses a chain of identical deadly creatures, not a single one', () => {
    const w = room('.KK@', { mask: 1 })
    expect(act(w, go('W'), go('W'), go('W')).status).toBe('playing')
    expect(act(room('.K@', { mask: 1 }), go('W')).status).toBe('dead')
    expect(act(room('.Kw@', { mask: 1 }), go('W'), go('W')).status).toBe('dead')
  })
  test('does not protect from other hazards on the chain', () => {
    expect(act(room('LKK@', { mask: 1 }), go('W'), go('W')).status).toBe('dead')
  })
})

describe('R47 Boots of the Bridge', () => {
  const jump = (dir: 'N' | 'E' | 'S' | 'W'): Action => ({ type: 'jump', dir })
  test('jump exactly one deadly tile and land safely', () => {
    expect(act(room('.P@', { boots: 1 }), jump('W')).player).toBe(0)
    expect(refused(room('.P@'), jump('W'))).toMatch(/Botas/)
  })
  test('refuse walls, safe ground and bad landings', () => {
    expect(refused(room('.#@', { boots: 1 }), jump('W'))).toMatch(/por cima/)
    expect(refused(room('..@', { boots: 1 }), jump('W'))).toMatch(/célula mortal/)
    expect(refused(room('.PP@', { boots: 1 }), jump('W'))).toMatch(/onde cair/)
    expect(refused(room('P@', { boots: 1 }), jump('W'))).toMatch(/onde cair/)
  })
})

describe('R37 Hourglass', () => {
  test('its own turn and the next one do not count', () => {
    const frozen = act(room('L...@', { frost: 1, hourglass: 1 }), go('W'), use('frost', 0))
    const left = (w: World): number | undefined => w.core.timers.find((t) => t.kind === 'frozen')?.left
    expect(left(frozen)).toBe(3)
    const held = act(frozen, use('hourglass'))
    expect(left(held)).toBe(3)
    expect(left(act(held, wait))).toBe(3)
    expect(left(act(held, wait, wait))).toBe(2)
  })
})

describe('R42 Rune of Exchange', () => {
  test('swaps two different ordinary creatures at once', () => {
    const w = act(room('Kg.@', { rune: 1 }), use('rune', 0, 1))
    expect(picture(w)).toBe('.X..')
    expect(w.inventory.rune).toBe(0)
  })
  test('refuses great, shielded or identical creatures and empty tiles', () => {
    expect(refused(room('Rg.@', { rune: 1 }), use('rune', 0, 1))).toMatch(/Ceifador/)
    expect(refused(room('XKg@', { rune: 1 }), use('rune', 1, 2))).toMatch(/Golem/)
    expect(refused(room('KK.@', { rune: 1 }), use('rune', 0, 1))).toMatch(/diferentes/)
    expect(refused(room('K..@', { rune: 1 }), use('rune', 0, 1))).toMatch(/criatura/)
  })
})

test('R31 taking the Bow neutralizes deadly creatures exactly five tiles away, through walls', () => {
  const w = act(room('K..#.B@....K'), go('W'))
  expect(picture(w)).toBe(pic('...B.......X'))
  expect(w.inventory.bow ?? 0).toBe(0)
  expect(refused(room('@.', { mask: 1 }), use('mask'))).toMatch(/por conta própria/)
  expect(tile(w, 5, 0)).toBe(w.player)
})
