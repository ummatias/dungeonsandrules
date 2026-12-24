import { describe, expect, test } from 'vitest'
import type { Kind } from '../../src/grid/content'
import { settle, type Page } from '../../src/grid/page'
import { enter } from '../../src/grid/play'
import { goneCells, replay, sceneOf, type Beat } from '../../src/grid/scene'

const page = (text: string): Page => {
  const rows = text.trim().split('\n').map((r) => r.trim().split(/\s+/) as Kind[])
  return { w: rows[0].length, h: rows.length, cells: rows.flat() }
}
/** The scene of the last of these steps. */
function play(p: Page, ...tiles: number[]): readonly Beat[] {
  const { world, past } = settle(p)
  let before = world
  let beats: readonly Beat[] = []
  for (const t of tiles) {
    const outcome = enter(p, before, t)
    beats = sceneOf(p, past, before, t, outcome)
    if (outcome.type === 'moved') before = outcome.world
  }
  return beats
}
const acts = (beats: readonly Beat[]): string[] => beats.map((b) => b.act)

describe('what happened before the step is shown first', () => {
  test('two Giants run together and crush everything between them', () => {
    const p = page(`start moss moss moss
                    giant skeleton goblin giant`)
    const beats = play(p, 1, 5)
    expect(acts(beats)).toEqual(['crush', 'walk'])
    expect(beats[0]).toMatchObject({ at: 5, from: [4, 7] })
    expect([...beats[0].also!].sort()).toEqual([5, 6])
  })
  test('the nearest enemy of the losing group attacks', () => {
    const beats = play(page('start dwarf orc orc'), 1)
    expect(beats[0]).toMatchObject({ act: 'fight', at: 1, from: [2] })
  })
  test('a bitten creature turns before it kills', () => {
    const beats = play(page('start thief vampire'), 1)
    expect(acts(beats)).toEqual(['bite', 'walk', 'strike'])
    expect(beats[0].from).toEqual([2])
  })
  test('torchlight is shown clearing a Wraith aura', () => {
    const p = page(`start moss torch
                    rubble rubble wraith`)
    expect(play(p, 1)[0]).toMatchObject({ act: 'light', at: 1, from: [2] })
  })
})

describe('what the step causes is shown after it', () => {
  test('Planks beside Lava burn', () => {
    expect(play(page('start planks lava'), 1)).toMatchObject([{ act: 'walk' }, { act: 'burn', at: 1, from: [2] }])
  })
  test.each([
    ['start pit', 'fall'], ['start spikes', 'impale'], ['start swamp', 'sink'], ['start skeleton', 'strike'], ['start wolf wolf', 'swarm'],
    ['start moss snake', 'poison'], ['start moss mummy', 'curse'], ['start gold thief', 'strike'], ['start moss moss cyclops', 'gaze'],
    ['start electric generator', 'shock'], ['start shadow wisp', 'dark'], ['start moss reaper', 'aura'], ['start goblin banshee', 'wail'],
  ])('%s: %s', (text, act) => {
    expect(acts(play(page(text), 1))).toEqual(['walk', act])
  })
  test('a web and a Minotaur stop the step', () => {
    expect(play(page('start moss spider'), 1)).toMatchObject([{ act: 'web', at: 1, from: [2] }])
    expect(play(page('start moss moss minotaur'), 1)).toMatchObject([{ act: 'charge', at: 1, from: [3] }])
  })
  test('items act where they are picked up', () => {
    expect(acts(play(page('start gold exit'), 1))).toEqual(['walk', 'take'])
    expect(play(page('start bow moss moss moss moss skeleton'), 1)).toMatchObject([{ act: 'walk' }, { act: 'shoot', at: 1, from: [6] }])
    const blast = play(page('start molotov skeleton exit'), 1)
    expect(acts(blast)).toEqual(['walk', 'blast'])
    expect(blast[1].also).toContain(2)
  })
  test('plain steps stay quick', () => {
    expect(acts(play(page('start moss exit'), 1))).toEqual(['walk'])
    expect(acts(play(page('start goblin exit'), 1))).toEqual(['walk', 'hop'])
    expect(acts(play(page('start exit'), 1))).toEqual(['walk', 'leave'])
  })
})

test('cells only show as empty once the player has seen why', () => {
  const p = page(`start moss gold moss
                  giant skeleton goblin giant`)
  const { world, past } = settle(p)
  expect(goneCells(p, past, world, [])).toEqual(new Set())
  const step = (w: typeof world, t: number) => { const r = enter(p, w, t); if (r.type !== 'moved') throw new Error(r.type); return r.world }
  expect(goneCells(p, past, step(world, 1), [1])).toEqual(new Set())
  expect(goneCells(p, past, step(step(world, 1), 5), [1, 5])).toEqual(new Set([5, 6]))
  expect(goneCells(p, past, step(step(world, 1), 2), [1, 2])).toEqual(new Set([2]))
})

test('a cleared page can replay any cell', () => {
  const p = page('start planks lava dwarf orc orc')
  const { world, past } = settle(p)
  expect(acts(replay(p, past, world, 1))).toEqual(['burn'])
  // The Dwarf lost its fight, but the Lava beside its cell still kills.
  expect(acts(replay(p, past, world, 3))).toEqual(['fight', 'burn'])
  expect(acts(replay(p, past, world, 0))).toEqual([])
})
