import { expect, type Page } from '@playwright/test'
import { step } from '../../src/engine/step'
import type { Action, Dir, World } from '../../src/engine/types'
import { choices, enterRoom, newRun, type RunState } from '../../src/run/run'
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

/** Performs one action with the keyboard, as a player would, and returns the expected world. */
export async function press(page: Page, world: World, action: Action): Promise<World> {
  if (action.type === 'move') await page.keyboard.press(ARROWS[action.dir])
  else if (action.type === 'wait') await page.keyboard.press('Space')
  else if (action.type === 'interact') await page.keyboard.press('e')
  else if (action.type === 'use') {
    const tools = Object.entries(world.inventory).filter(([k, n]) => n && !TREASURE.has(k as never)).map(([k]) => k)
    await page.keyboard.press(String(tools.indexOf(action.item) + 1))
    if (action.target !== undefined) {
      const { w } = world.core
      const dx = (action.target % w) - (world.player % w)
      const dy = Math.floor(action.target / w) - Math.floor(world.player / w)
      for (let k = 0; k < Math.abs(dx); k++) await page.keyboard.press(ARROWS[dx > 0 ? 'E' : 'W'])
      for (let k = 0; k < Math.abs(dy); k++) await page.keyboard.press(ARROWS[dy > 0 ? 'S' : 'N'])
      await page.keyboard.press('Enter')
    }
  }
  const result = step(world, action)
  if (!result.ok) throw new Error(result.reason)
  await expect(page.locator('.room')).toHaveAttribute('data-player', String(result.world.player))
  await expect(page.locator('.room')).toHaveAttribute('data-status', result.world.status)
  await expect(page.locator('.room')).toHaveAttribute('data-busy', 'false')
  return result.world
}
