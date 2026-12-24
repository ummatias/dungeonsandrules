import type { Page as Tab } from '@playwright/test'
import { evaluate } from '../../src/engine/evaluate'
import { orth } from '../../src/engine/grid'
import type { Kind } from '../../src/grid/content'
import { FLOORS, generateGrid, type Grid } from '../../src/grid/generate'
import { settle } from '../../src/grid/page'
import { newRun, type RunState } from '../../src/run/run'
import type { View } from '../../src/ui/view-choice'
import saved from './longest.json' with { type: 'json' }
import bank from '../../src/assets/sounds.json' with { type: 'json' }

export const first = generateGrid('e2e', 0)
/** A 28-row floor from the generator, saved because drawing one takes a quarter of a minute: `generateGrid('e2e', 2)`. An older one still works. */
export const longest = saved as Grid
export const cell = (tab: Tab, i: number) => tab.locator(`[data-tile="${i}"]`)

/** Opens the game with this page drawn for every floor, which spares the tests the wait. */
export async function open(tab: Tab, grid: Grid = first, change: Partial<RunState> = {}, view: View = 'flat'): Promise<void> {
  const run: RunState = { ...newRun('e2e'), grids: FLOORS.map(() => grid), ...change }
  await tab.addInitScript((save) => { if (!localStorage.getItem('rulesanddungeons.grid')) localStorage.setItem('rulesanddungeons.grid', save) }, JSON.stringify(run))
  await tab.addInitScript((v) => { if (!localStorage.getItem('rulesanddungeons.view')) localStorage.setItem('rulesanddungeons.view', v) }, view)
  await tab.goto('/')
  await tab.getByRole('button', { name: /^Continuar/ }).click()
}
export async function walk(tab: Tab, { page, route }: Grid): Promise<void> {
  for (let n = 1; n < route.length; n++) {
    const by = route[n] - route[n - 1]
    await tab.keyboard.press(by === 1 ? 'ArrowRight' : by === -1 ? 'ArrowLeft' : by === page.w ? 'ArrowDown' : 'ArrowUp')
  }
}
/** A cell that kills, next to the route, and the steps that lead to it. */
export function trap({ page, route }: Grid): { steps: Grid; tile: number } {
  const { tiles } = evaluate(settle(page).world.core)
  for (let n = 0; n < route.length; n++) {
    const tile = orth(page, route[n]).find((i) => !route.includes(i) && tiles[i].deadly.length && !tiles[i].blocked.length)
    if (tile !== undefined) return { steps: { page, route: [...route.slice(0, n + 1), tile] }, tile }
  }
  throw new Error('No trap beside the route')
}

/** A page written as words, one row per line, for trying a certain scene. */
export function drawn(text: string, route: readonly number[] = []): Grid {
  const rows = text.trim().split('\n').map((r) => r.trim().split(/\s+/) as Kind[])
  return { page: { w: rows[0].length, h: rows.length, cells: rows.flat() }, route }
}

/** Every kind of scene, played to its end in the browser. The page fails the test if one throws or never finishes. */
export const SCENES: readonly (readonly [string, string, number])[] = [
  ['fight', 'start dwarf orc orc', 1], ['bite and strike', 'start thief vampire moss', 1], ['fall', 'start pit moss moss', 1], ['impale', 'start spikes moss moss', 1],
  ['sink', 'start swamp moss moss', 1], ['swarm', 'start wolf wolf wolf', 1], ['poison', 'start moss snake moss', 1], ['curse', 'start moss mummy moss', 1],
  ['gaze', 'start moss moss cyclops', 1], ['shock', 'start electric generator moss', 1], ['dark', 'start shadow wisp moss', 1], ['aura', 'start moss moss reaper', 1],
  ['wail', 'start goblin banshee moss', 1], ['web', 'start moss spider moss', 1], ['charge', 'start moss moss minotaur', 1], ['stone', 'start goblin moss medusa', 1],
  ['reflect', 'start medusa mirror moss', 1], ['take', 'start gold moss exit', 1], ['shoot', 'start bow moss moss moss moss skeleton', 1],
  ['blast', 'start molotov skeleton exit', 1], ['light', 'start shadow torch wisp', 1], ['leave', 'start exit moss moss', 1], ['hush', 'start moss wraith mage', 1],
]
/** Notes the name of every sound the browser really starts. */
export async function listen(tab: Tab): Promise<{ heard: () => Promise<string[]>; ready: () => Promise<void> }> {
  await tab.addInitScript(() => {
    const heard: number[] = []
    Object.assign(window, { heard, decoded: false })
    const decode = AudioContext.prototype.decodeAudioData
    AudioContext.prototype.decodeAudioData = async function (bytes: ArrayBuffer) {
      const buffer = await decode.call(this, bytes)
      setTimeout(() => Object.assign(window, { decoded: true }))
      return buffer
    }
    const start = AudioBufferSourceNode.prototype.start
    AudioBufferSourceNode.prototype.start = function (when = 0, offset = 0, length?: number) {
      heard.push(Math.round(offset * 1000))
      start.call(this, when, offset, length)
    }
  })
  const names = Object.entries(bank.sprite)
  // The page turn comes with the very first press. On a busy machine it is dropped as too late, so tests do not count on it.
  const heard = async () => (await tab.evaluate(() => (window as unknown as { heard: number[] }).heard))
    .map((ms) => names.reduce((best, n) => (Math.abs(Number(n[1][0]) - ms) < Math.abs(Number(best[1][0]) - ms) ? n : best))[0].replace(/_\d$/, '')).filter((n) => n !== 'page')
  return { heard, ready: async () => { await tab.waitForFunction(() => (window as unknown as { decoded: boolean }).decoded) } }
}
