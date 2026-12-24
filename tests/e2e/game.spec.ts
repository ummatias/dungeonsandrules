import { expect, test, type Page } from '@playwright/test'
import { DIRS } from '../../src/engine/grid'
import { solve } from '../../src/engine/solver'
import { step } from '../../src/engine/step'
import type { Action, World } from '../../src/engine/types'
import { choices, choose, enterRoom, floorOf, newRun, recordAction, roomOf, type RunState } from '../../src/run/run'
import { enterFirst, press, resume, roomWith, startRun } from './player'

let problems: string[] = []
test.beforeEach(({ page }) => {
  problems = []
  page.on('pageerror', (e) => problems.push(e.message))
  page.on('console', (m) => { if (m.type() === 'error') problems.push(m.text()) })
})
test.afterEach(() => expect(problems).toEqual([]))

async function clearRoom(page: Page, entered: RunState): Promise<RunState> {
  let run = entered
  for (const action of roomOf(entered).solution) run = recordAction(run, await press(page, run.room!.world, action))
  return run
}

/** Finds a short way to die: walk safely until some neighbouring tile is deadly. */
function wayToDie(world: World): Action[] {
  const queue: { world: World; path: Action[] }[] = [{ world, path: [] }]
  const seen = new Set([world.player])
  for (const node of queue) {
    for (const dir of DIRS) {
      const r = step(node.world, { type: 'move', dir })
      if (!r.ok) continue
      const path: Action[] = [...node.path, { type: 'move', dir }]
      if (r.world.status === 'dead') return path
      if (r.world.status === 'playing' && !seen.has(r.world.player)) { seen.add(r.world.player); queue.push({ world: r.world, path }) }
    }
  }
  throw new Error('This room cannot kill')
}

test('game - three rooms in a row can be cleared with the keyboard', async ({ page }) => {
  let run = await startRun(page, 'e2e-1')
  for (let n = 0; n < 3; n++) {
    run = await clearRoom(page, await enterFirst(page, run))
    await expect(page.getByRole('heading', { name: 'Room cleared' })).toBeVisible()
    await page.locator('.offer').first().click()
    run = choose(run, run.offer[0])
    await expect(page.locator('.map')).toBeVisible()
  }
  await expect(page.locator('.node.done')).toHaveCount(3)
  await expect(page.locator('.node.open')).toHaveCount(choices(run).length)
})

test('game - a deadly step is explained first and only kills when repeated', async ({ page }) => {
  let { world } = (await enterFirst(page, await startRun(page, 'e2e-2'))).room!
  const path = wayToDie(world)
  for (const action of path.slice(0, -1)) world = await press(page, world, action)
  const key = { N: 'ArrowUp', E: 'ArrowRight', S: 'ArrowDown', W: 'ArrowLeft' }[(path.at(-1) as { dir: 'N' }).dir]
  await page.keyboard.press(key)
  await expect(page.locator('.notice.danger')).toContainText('Do it again')
  await expect(page.locator('.card .state')).toHaveText('Deadly')
  await expect(page.locator('.room')).toHaveAttribute('data-status', 'playing')
  await page.keyboard.press(key)
  await expect(page.getByRole('heading', { name: 'You died' })).toBeVisible()
  await expect(page.locator('.report .cause').first()).toContainText(/R\d\d/)

  await page.reload()
  await expect(page.getByRole('button', { name: /Continue/ })).toHaveCount(0)
})

test('game - reloading in a room resumes at the same spot', async ({ page }) => {
  const run = await enterFirst(page, await startRun(page, 'e2e-3'))
  const world = await press(page, run.room!.world, roomOf(run).solution[0])
  await page.reload()
  await page.getByRole('button', { name: /Continue/ }).click()
  await expect(page.locator('.room')).toHaveAttribute('data-player', String(world.player))
})

test('game - a restart rewinds the room and removes its reward', async ({ page }) => {
  let run = await enterFirst(page, await startRun(page, 'e2e-4'))
  const start = run.room!.world.player
  await press(page, run.room!.world, roomOf(run).solution[0])
  await page.getByRole('button', { name: 'Restart room' }).click()
  await expect(page.locator('.room')).toHaveAttribute('data-player', String(start))
  run = await clearRoom(page, run)
  await expect(page.getByText('it gives no reward')).toBeVisible()
  await page.getByRole('button', { name: 'Back to the map' }).click()
  await expect(page.locator('.map')).toBeVisible()
})

/** A saved run standing in a puzzle room, with the moves that lead to throwing its only tool away. */
function wasteableRoom(): { run: RunState; path: Action[] } {
  for (let n = 0; n < 200; n++) {
    const start = { ...newRun(`waste-${n}`), cleared: [0] }
    const id = choices(start).find((c) => floorOf(start).rooms[c].type === 'puzzle')
    if (id === undefined) continue
    const run = enterRoom(start, id)
    const { solution } = roomOf(run)
    const use = solution.findIndex((a) => a.type === 'use')
    let world = run.room!.world
    for (const a of solution.slice(0, use)) world = (step(world, a) as { world: World }).world
    const { item } = solution[use] as { item: 'molotov' }
    const waste = world.core.terrain.map((_, target): Action => ({ type: 'use', item, target })).find((a) => {
      const r = step(world, a)
      return r.ok && r.world.status === 'playing' && solve(r.world).status === 'unsolvable'
    })
    if (waste) return { run, path: [...solution.slice(0, use), waste] }
  }
  throw new Error('No seed offers a tool that can be wasted')
}

test('game - wasting the only tool brings up the dead-end notice and a restart', async ({ page }) => {
  const { run, path } = wasteableRoom()
  await page.addInitScript((save) => { localStorage.setItem('rulesanddungeons.run', save) }, JSON.stringify(run))
  await page.goto('/')
  await page.getByRole('button', { name: /Continue/ }).click()
  let { world } = run.room!
  for (const action of path) world = await press(page, world, action)
  await expect(page.locator('.notice.stuck')).toContainText('no longer be won')
  await page.locator('.notice.stuck button').click()
  await expect(page.locator('.room')).toHaveAttribute('data-player', String(run.room!.world.player))
  await expect(page.locator('.notice')).toContainText('no reward')
})

for (const [lock, floor] of [['trade-places', 1], ['bell-toll', 1], ['bad-air', 1], ['evil-eye', 2], ['bent-light', 2], ['reaper-seal', 2]] as const) {
  test(`deep rooms - ${lock} can be solved with the keyboard`, async ({ page }) => {
    const run = roomWith(lock, floor)
    await resume(page, run)
    await clearRoom(page, run)
    await expect(page.getByRole('heading', { name: 'Room cleared' })).toBeVisible()
  })
}

test('game - beating the last guardian ends in victory', async ({ page }) => {
  let start: RunState = { ...newRun('finale'), floor: 2 }
  const { rooms } = floorOf(start)
  const boss = rooms.find((r) => r.type === 'boss')!
  start = enterRoom({ ...start, cleared: [rooms.find((r) => r.next.includes(boss.id))!.id] }, boss.id)
  await resume(page, start)
  await clearRoom(page, start)
  await expect(page.getByRole('heading', { name: 'You made it out' })).toBeVisible()
  await page.getByRole('button', { name: 'Start a new run' }).click()
  await expect(page.getByRole('heading', { name: 'The Catacombs' })).toBeVisible()
})

test('map - shows the whole floor and refuses unconnected rooms', async ({ page }) => {
  const run = await startRun(page, 'e2e-5')
  const { rooms } = floorOf(run)
  await expect(page.locator('.node')).toHaveCount(rooms.length)
  await page.locator('.node.boss').click()
  await expect(page.locator('.detail')).toContainText('Guardian')
  await expect(page.getByRole('button', { name: 'Enter room' })).toHaveCount(0)
})

for (const [name, width, height] of [['phone', 375, 667], ['tablet', 768, 1024], ['desktop', 1440, 900]] as const) {
  test(`layout - ${name} fits without sideways scrolling and keeps controls on screen`, async ({ page }) => {
    await page.setViewportSize({ width, height })
    await enterFirst(page, await startRun(page, 'e2e-6'))
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
    for (const label of ['Move up-left', 'Move up-right', 'Move down-left', 'Move down-right']) {
      const box = (await page.getByRole('button', { name: label }).boundingBox())!
      expect(Math.min(box.width, box.height)).toBeGreaterThanOrEqual(44)
      expect(box.y + box.height).toBeLessThanOrEqual(height)
    }
    const canvas = (await page.locator('canvas').boundingBox())!
    expect(canvas.width).toBeGreaterThan(300)
    expect(canvas.height).toBeGreaterThan(200)
  })
}

test('board - tapping the tile beside the explorer moves there', async ({ page }) => {
  const run = await enterFirst(page, await startRun(page, 'e2e-7'))
  const { core, player } = run.room!.world
  const first = roomOf(run).solution.find((a) => a.type === 'move') as { dir: 'N' | 'E' | 'S' | 'W' }
  const box = (await page.locator('canvas').boundingBox())!
  const zoom = Math.floor(Math.min(box.width / ((core.w + core.h) * 16), box.height / ((core.w + core.h) * 8 + 36), 6))
  const [dx, dy] = { N: [0, -1], E: [1, 0], S: [0, 1], W: [-1, 0] }[first.dir]
  const x = (player % core.w) + dx
  const y = Math.floor(player / core.w) + dy
  const left = box.x + (box.width - (core.w + core.h) * 16 * zoom) / 2
  const top = box.y + (box.height - ((core.w + core.h) * 8 + 36) * zoom) / 2
  await page.mouse.click(left + (core.h * 16 + (x - y) * 16) * zoom, top + (26 + (x + y) * 8 + 7) * zoom)
  await expect(page.locator('.room')).toHaveAttribute('data-player', String(y * core.w + x))
})
