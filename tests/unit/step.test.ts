import { describe, expect, test } from 'vitest'
import { step } from '../../src/engine/step'
import { act, go, info, refused, room, rulesAt, tile } from './helpers'

describe('movement', () => {
  test('moves one tile and keeps the same core', () => {
    const w = room('.@.')
    const after = act(w, go('W'))
    expect(after.player).toBe(0)
    expect(after.core).toBe(w.core)
  })
  test('refuses walls and the room edge without changing anything', () => {
    const w = room('#@')
    expect(refused(w, go('W'))).toMatch(/Parede/)
    expect(refused(w, go('N'))).toMatch(/borda/)
  })
  test('reaching the exit wins', () => {
    const r = step(room('@>'), go('E'))
    expect(r.ok && r.world.status).toBe('won')
    expect(r.ok && r.events.at(-1)).toEqual({ type: 'win' })
  })
  test('no action is accepted after the room has ended', () => {
    expect(refused(act(room('@>.'), go('E')), go('E'))).toMatch(/acabou/)
  })
})

describe('death', () => {
  test('records the tile, the action and every cause', () => {
    const dead = act(room('@KL'), go('E'))
    expect(dead.status).toBe('dead')
    expect(dead.death).toMatchObject({ tile: 1, action: go('E') })
    expect(dead.death!.causes.map((c) => c.rule)).toEqual(['R01', 'R45'])
  })
  test('collecting a cursed Scroll does not cancel its own danger', () => {
    const dead = act(room('mc@', { legend: { c: { item: 'scroll' } } }), go('W'))
    expect(dead.status).toBe('dead')
  })
  test('a deadly exit still kills', () => {
    expect(act(room('L>@'), go('W')).status).toBe('dead')
  })
})

describe('items', () => {
  test('walking onto an item collects it', () => {
    const after = act(room('$@'), go('W'))
    expect(after.inventory.gold).toBe(1)
    expect(after.core.entities).toEqual([])
  })
  test('cannot use what you do not carry', () => {
    expect(refused(room('.@'), { type: 'use', item: 'molotov', target: 0 })).toMatch(/não tem/)
  })
  test('refuses targets out of range', () => {
    const w = room('K....@', { inventory: { molotov: 1 } })
    expect(refused(w, { type: 'use', item: 'molotov', target: 0 })).toMatch(/alcance/)
  })
  test('a Torch goes on an adjacent empty floor and lights its lines', () => {
    const w = room('...@', { inventory: { torch: 1 } })
    expect(refused(w, { type: 'use', item: 'torch', target: 0 })).toMatch(/ao seu lado/)
    const after = act(w, { type: 'use', item: 'torch', target: 2 })
    expect(info(after, 0, 0).lit).toBe(true)
    expect(act(after, go('W')).player).toBe(2)
  })
  test('a placed Mirror turns the gaze back', () => {
    const w = room('M...\n...@', { inventory: { mirror: 1 } })
    const after = act(w, { type: 'use', item: 'mirror', target: tile(w, 3, 0) })
    expect(info(after, 0, 0).deadly).toEqual([])
  })
})

describe('R43 levers', () => {
  const links = [
    { type: 'terrain' as const, at: 0, a: 'door' as const, b: 'door_open' as const },
    { type: 'terrain' as const, at: 1, a: 'spikes' as const, b: 'spikes_off' as const },
  ]
  test('switch every linked target at once, and back again', () => {
    const w = room('D^.\n.l@', { legend: { l: { fixture: 'lever', links } } })
    const pull = { type: 'interact' as const, target: tile(w, 1, 1) }
    const on = act(w, pull)
    expect(on.core.terrain.slice(0, 2)).toEqual(['door_open', 'spikes_off'])
    expect(act(on, pull).core.terrain.slice(0, 2)).toEqual(['door', 'spikes'])
  })
  test('need the player beside them, and block the way', () => {
    const w = room('l.@', { legend: { l: { fixture: 'lever', links: [] } } })
    expect(refused(w, { type: 'interact', target: 0 })).toMatch(/ao lado/)
    expect(refused(act(w, go('W')), go('W'))).toMatch(/Alavanca/)
  })
})

test('R14 a lever can switch off a Titan band, and back on', () => {
  const w = room('I..l@\n.....\n.....\n.....', { legend: { I: { creature: 'titan', dir: 'E' }, l: { fixture: 'lever', links: [{ type: 'entity', id: 'titan-1' }] } } })
  const start = { ...w, player: tile(w, 4, 0), core: { ...w.core, entities: w.core.entities } }
  expect(rulesAt(start, 3, 2)).toEqual(['R14'])
  const off = act({ ...start }, { type: 'interact', target: 3 })
  expect(rulesAt(off, 3, 2)).toEqual([])
  expect(rulesAt(act(off, { type: 'interact', target: 3 }), 3, 2)).toEqual(['R14'])
})
