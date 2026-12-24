import { describe, expect, test } from 'vitest'
import { solve, usefulActions } from '../../src/engine/solver'
import { act, room } from './helpers'

describe('solver', () => {
  test('finds the shortest safe path', () => {
    const r = solve(room('@K>\n...'))
    expect(r.status).toBe('solved')
    expect(r.status === 'solved' && r.path).toHaveLength(4)
  })
  test('proves a sealed room unsolvable', () => {
    expect(solve(room('@#>')).status).toBe('unsolvable')
  })
  test('picks up and uses an item when it is the only way', () => {
    const w = room('@o.K>\n#####', { legend: { o: { item: 'molotov' } } })
    const r = solve(w)
    if (r.status !== 'solved') throw new Error(r.status)
    expect(r.path.some((a) => a.type === 'use')).toBe(true)
    expect(act(w, ...r.path).status).toBe('won')
  })
  test('pulls a lever to open a door', () => {
    const w = room('l@D>', { legend: { l: { fixture: 'lever', links: [{ type: 'terrain', at: 2, a: 'door', b: 'door_open' }] } } })
    const r = solve(w)
    expect(r.status === 'solved' && r.path.map((a) => a.type)).toEqual(['interact', 'move', 'move'])
  })
  test('crosses frozen Lava before it thaws', () => {
    const w = room('...L...\n@o.L..>\n...L...', { legend: { o: { item: 'frost' } } })
    const r = solve(w)
    expect(r.status === 'solved' && act(w, ...r.path).status).toBe('won')
  })
  test('reports unknown instead of guessing when it hits its limit', () => {
    expect(solve(room('@.....>'), { maxStates: 2 }).status).toBe('unknown')
  })
  test('only tries placements that could ever matter, even through a door', () => {
    const uses = (map: string, item: 'torch' | 'mirror') => usefulActions(room(map, { inventory: { [item]: 1 } })).filter((a) => a.type === 'use').length
    expect(uses('...\n.@.\n...\n...', 'mirror')).toBe(0)
    expect(uses('...D.M\n.@....\n......', 'mirror')).toBe(1)
    expect(uses('.....\n.@...\n.....\n....W', 'torch')).toBe(1)
  })
  test('treasure does not multiply the search', () => {
    const r = solve(room('@$$$$$$\n$$$$$$$\n$$$$$$$\n#######'))
    expect(r.status).toBe('unsolvable')
    expect(r.states).toBeLessThan(30)
  })
})
