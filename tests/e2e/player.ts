import { expect, type Page } from '@playwright/test'
import { step, TARGETED } from '../../src/engine/step'
import type { Action, Dir, World } from '../../src/engine/types'
import { choices, enterRoom, floorOf, newRun, roomOf, type RunState } from '../../src/run/run'
import { TREASURE } from '../../src/engine/step'

const ARROWS: Record<Dir, string> = { N: 'ArrowUp', E: 'ArrowRight', S: 'ArrowDown', W: 'ArrowLeft' }

export async function startRun(page: Page, seed: string): Promise<RunState> {
  await page.goto('/')
  await page.getByText('Play a certain seed').click()
  await page.getByLabel('The same seed always builds').fill(seed)
  await page.getByRole('button', { name: 'New run' }).click()
  await expect(page.getByRole('heading', { name: 'The Catacombs' })).toBeVisible()
  return newRun(seed)
}

export async function enterFirst(page: Page, run: RunState): Promise<RunState> {
  await page.locator(`[data-room="${choices(run)[0]}"]`).click()
  await page.getByRole('button', { name: 'Enter room' }).click()
  await expect(page.locator('.room')).toHaveAttribute('data-busy', 'false')
  return enterRoom(run, choices(run)[0])
}

async function point(page: Page, { core }: World, from: number, to: number): Promise<void> {
  const dx = (to % core.w) - (from % core.w)
  const dy = Math.floor(to / core.w) - Math.floor(from / core.w)
  for (let k = 0; k < Math.abs(dx); k++) await page.keyboard.press(ARROWS[dx > 0 ? 'E' : 'W'])
  for (let k = 0; k < Math.abs(dy); k++) await page.keyboard.press(ARROWS[dy > 0 ? 'S' : 'N'])
}

/** Performs one action with the keyboard, as a player would, and returns the expected world. */
export async function press(page: Page, world: World, action: Action): Promise<World> {
  if (action.type === 'move') await page.keyboard.press(ARROWS[action.dir])
  else if (action.type === 'wait') await page.keyboard.press('Space')
  else if (action.type === 'interact') await page.keyboard.press('e')
  else if (action.type === 'use') {
    const tools = Object.entries(world.inventory).filter(([k, n]) => n && !TREASURE.has(k as never)).map(([k]) => k)
    await page.keyboard.press(String(tools.indexOf(action.item) + 1))
    if (TARGETED.has(action.item)) {
      let cursor = world.player
      for (const target of [action.target!, ...(action.target2 === undefined ? [] : [action.target2])]) {
        await point(page, world, cursor, target)
        await page.keyboard.press('Enter')
        cursor = target
      }
    }
  }
  const result = step(world, action)
  if (!result.ok) throw new Error(result.reason)
  await expect(page.locator('.room')).toHaveAttribute('data-player', String(result.world.player))
  await expect(page.locator('.room')).toHaveAttribute('data-status', result.world.status)
  await expect(page.locator('.room')).toHaveAttribute('data-busy', 'false')
  return result.world
}

/** A saved run standing in the first room, in seed order, that uses the given lock. */
export function roomWith(lock: string, floor: number): RunState {
  for (let n = 0; n < 400; n++) {
    const start = { ...newRun(`${lock}-${n}`), floor }
    const { rooms } = floorOf(start)
    for (const id of rooms[0].next) {
      if (rooms[id].type !== 'puzzle' && rooms[id].type !== 'interaction') continue
      const run = enterRoom({ ...start, cleared: [0] }, id)
      if (roomOf(run).locks.includes(lock)) return run
    }
  }
  throw new Error(`No early room uses ${lock}`)
}

export async function resume(page: Page, run: RunState): Promise<void> {
  await page.addInitScript((save) => { if (!localStorage.getItem('rulesanddungeons.run')) localStorage.setItem('rulesanddungeons.run', save) }, JSON.stringify(run))
  await page.goto('/')
  await page.getByRole('button', { name: /Continue/ }).click()
}
