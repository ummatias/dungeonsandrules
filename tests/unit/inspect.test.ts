import { describe, expect, test } from 'vitest'
import { affectedBy, describeTile, foresee, walkPath } from '../../src/ui/inspect'
import { go, room, tile } from './helpers'

describe('rule card', () => {
  test('a deadly tile lists every cause with its rule', () => {
    const w = room('LK@')
    const card = describeTile(w, 1)
    expect(card.state).toBe('deadly')
    expect(card.name).toBe('Skeleton')
    expect(card.causes.map((c) => c.rule)).toEqual(['R01', 'R45'])
    expect(card.sources).toContain(0)
  })
  test('a cancelled danger is shown as protected, with the reason', () => {
    const w = room('.....\n..W..\nt....\n....@')
    const card = describeTile(w, tile(w, 1, 2))
    expect(card.state).toBe('protected')
    expect(card.countered[0]).toMatchObject({ rule: 'R30' })
  })
  test('walls are blocked and plain floor is safe', () => {
    const w = room('#.@')
    expect(describeTile(w, 0).state).toBe('blocked')
    expect(describeTile(w, 1)).toMatchObject({ state: 'safe', name: 'Floor' })
  })
  test('explains what a Mimic is doing', () => {
    expect(describeTile(room('?.K@'), 0).notes.join()).toContain('Skeleton')
  })
})

test('focusing a creature finds every tile it endangers', () => {
  const w = room('...\n.W.\n...\n@..')
  expect(affectedBy(w, 'wraith-1').sort((a, b) => a - b)).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8])
})

describe('looking ahead', () => {
  test('tells a safe, a deadly and a refused move apart', () => {
    const w = room('.#.\n.@K\n...')
    expect(foresee(w, go('W')).kind).toBe('fine')
    expect(foresee(w, go('E'))).toMatchObject({ kind: 'deadly' })
    expect(foresee(w, go('N'))).toMatchObject({ kind: 'refused' })
  })
  test('sees a death caused by a timer running out', () => {
    const w = room('@..\n...', {})
    const thawing = { ...w, core: { ...w.core, terrain: w.core.terrain.map((t, i) => (i === 0 ? 'lava' as const : t)), timers: [{ kind: 'frozen' as const, at: 0, left: 0 }] } }
    expect(foresee(thawing, { type: 'wait' }).kind).toBe('deadly')
  })
})

describe('walking', () => {
  test('finds the shortest path around danger', () => {
    expect(walkPath(room('@K.\n...'), 2)).toEqual(['S', 'E', 'E', 'N'])
  })
  test('gives nothing when only a deadly path exists', () => {
    expect(walkPath(room('@K.'), 2)).toBeNull()
  })
})

test('a tile says what the end of the next turn will do to it', () => {
  const w = room('Vh.\n...\n..@', { legend: { V: { creature: 'vampire' }, h: { creature: 'thief' } } })
  expect(describeTile(w, 1).omens).toEqual(['After your next turn: becomes a Vampire.'])
  expect(describeTile(w, 2).omens).toEqual([])
})

describe('gear and links', () => {
  test('a tile the player is protected on is not called deadly', () => {
    const w = room('n.@', { legend: { n: { creature: 'snake' } } })
    expect(describeTile(w, 1).state).toBe('deadly')
    const card = describeTile({ ...w, antidote: true }, 1)
    expect(card.state).toBe('protected')
    expect(card.wards.map((x) => x.item)).toEqual(['antidote'])
  })
  test('a lever names what it switches, and its target names the lever', () => {
    const w = room('D.l@', { legend: { l: { fixture: 'lever', links: [{ type: 'terrain', at: 0, a: 'door', b: 'door_open' }] } } })
    expect(describeTile(w, 2).links).toEqual([0])
    expect(describeTile(w, 2).notes.join()).toContain('Switches: Closed Door')
    expect(describeTile(w, 0).links).toEqual([2])
  })
  test('gas about to arrive is announced', () => {
    expect(describeTile(room('...@', { gas: [0] }), 1).omens.join()).toContain('Gas')
  })
})
