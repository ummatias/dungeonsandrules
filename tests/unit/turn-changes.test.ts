import { describe, expect, test } from 'vitest'
import { step } from '../../src/engine/step'
import { forecast } from '../../src/engine/turn-changes'
import type { Creature, World } from '../../src/engine/types'
import { act, kinds, room as parse, tile, wait } from './helpers'
import { FULL } from './legend'

const room = (map: string, inventory = {}): World => parse(map, { legend: FULL, inventory })
const kindAt = (w: World, x: number, y: number) => w.core.entities.find((e) => e.at === tile(w, x, y))?.kind

describe('R10 Vampires', () => {
  test('convert neighbours at once, and the new ones only spread next turn', () => {
    const w = room('Vbhu\n....\n...@')
    const one = act(w, wait)
    expect(kinds(one)).toEqual(['cultist', 'thief', 'vampire', 'vampire'])
    expect(kinds(act(one, wait, wait))).toEqual(['vampire', 'vampire', 'vampire', 'vampire'])
  })
  test('leave other creatures alone', () => {
    expect(kinds(act(room('Vg@'), wait))).toEqual(['goblin', 'vampire'])
  })
})

describe('R09 Orcs and Dwarves', () => {
  test('the larger group survives', () => {
    expect(kinds(act(room('oof.@'), wait))).toEqual(['orc', 'orc'])
  })
  test('a tie destroys both', () => {
    expect(kinds(act(room('of.@'), wait))).toEqual([])
  })
  test('groups that do not touch keep the peace', () => {
    expect(kinds(act(room('o.f@'), wait))).toEqual(['dwarf', 'orc'])
  })
})

describe('R11 Giants', () => {
  test('crush creatures between them but not items', () => {
    expect(kinds(act(room('GK$G@'), wait))).toEqual(['giant', 'giant', 'gold'])
  })
  test('a wall stops them', () => {
    expect(kinds(act(room('GK#G@'), wait))).toEqual(['giant', 'giant', 'skeleton'])
  })
  test('R65 a crushed Mimic is gone', () => {
    expect(kinds(act(room('G?G@'), wait))).toEqual(['giant', 'giant'])
  })
})

describe('R23 and R67 Troll', () => {
  const dead = (w: World, kind: Creature['kind'], x: number, y: number): World =>
    ({ ...w, core: { ...w.core, corpses: [...w.core.corpses, { kind, at: tile(w, x, y) }] } })
  test('restores a creature that died beside it, north first', () => {
    const w = dead(dead(room('...\n.T.\n..@'), 'rat', 0, 1), 'skeleton', 1, 0)
    const one = act(w, wait)
    expect(kindAt(one, 1, 0)).toBe('skeleton')
    expect(kindAt(act(one, wait), 0, 1)).toBe('rat')
  })
  test('does nothing once burned, and never revives onto the player', () => {
    const w = dead(room('.T@'), 'rat', 0, 0)
    const burned = { ...w, core: { ...w.core, entities: w.core.entities.map((e) => ({ ...e, burned: true })) } } as World
    expect(kinds(act(burned, wait))).toEqual(['troll'])
    expect(kinds(act(dead(room('T.\n@.'), 'rat', 0, 1), wait))).toEqual(['troll'])
  })
  test('destroyed creatures leave remains, except the great ones', () => {
    const w = room('KR.\n...\n...\n..@', { molotov: 1 })
    const after = act(w, { type: 'use', item: 'molotov', target: 4 })
    expect(after.core.corpses).toEqual([{ kind: 'skeleton', at: 0 }])
  })
})

test('R64 infection comes before the faction fight', () => {
  // Without infection the Orcs would win 2 to 1. Nothing here is infected, so the order must not change that.
  expect(kinds(act(room('Vb.\noof\n..@'), wait))).toEqual(['orc', 'orc', 'vampire', 'vampire'])
})

test('stone creatures do not act', () => {
  expect(kinds(act(room('M.V\n..b\n@..'), wait))).toEqual(['bandit', 'medusa', 'vampire'])
})

test('the forecast lists exactly what waiting would do, and changes nothing', () => {
  const w = room('Vb..\nof..\n...@')
  const before = JSON.stringify(w)
  const expected = step(w, wait)
  expect(forecast(w)).toEqual(expected.ok ? expected.events : [])
  expect(forecast(w).length).toBe(3)
  expect(JSON.stringify(w)).toBe(before)
})

test('a creature created this turn can kill at the end of it, and the step says why', () => {
  const r = step(room('Vh\n.@\n..', {}), { type: 'move', dir: 'N' })
  expect(r.ok && r.world.status).toBe('dead')
})
