import { expect, test, type Page as Tab } from '@playwright/test'
import { evaluate } from '../../src/engine/evaluate'
import { orth } from '../../src/engine/grid'
import { content } from '../../src/grid/content'
import { FLOORS, generateGrid, type Grid } from '../../src/grid/generate'
import { settle } from '../../src/grid/page'
import { newRun, type RunState } from '../../src/run/run'

let problems: string[] = []
test.beforeEach(({ page }) => {
  problems = []
  page.on('pageerror', (e) => problems.push(e.message))
  page.on('console', (m) => { if (m.type() === 'error') problems.push(m.text()) })
})
test.afterEach(() => expect(problems).toEqual([]))

const first = generateGrid('e2e', 0)
const cell = (tab: Tab, i: number) => tab.locator(`[data-tile="${i}"]`)

/** Opens the game with this page drawn for every floor, which spares the tests the wait. */
async function open(tab: Tab, grid: Grid = first, change: Partial<RunState> = {}): Promise<void> {
  const run: RunState = { ...newRun('e2e'), grids: FLOORS.map(() => grid), ...change }
  await tab.addInitScript((save) => { if (!localStorage.getItem('rulesanddungeons.grid')) localStorage.setItem('rulesanddungeons.grid', save) }, JSON.stringify(run))
  await tab.goto('/')
  await tab.getByRole('button', { name: /^Continue/ }).click()
}
async function walk(tab: Tab, { page, route }: Grid): Promise<void> {
  for (let n = 1; n < route.length; n++) {
    const by = route[n] - route[n - 1]
    await tab.keyboard.press(by === 1 ? 'ArrowRight' : by === -1 ? 'ArrowLeft' : by === page.w ? 'ArrowDown' : 'ArrowUp')
  }
}
/** A cell that kills, next to the route, and the steps that lead to it. */
function trap({ page, route }: Grid): { steps: Grid; tile: number } {
  const { tiles } = evaluate(settle(page).world.core)
  for (let n = 0; n < route.length; n++) {
    const tile = orth(page, route[n]).find((i) => !route.includes(i) && tiles[i].deadly.length && !tiles[i].blocked.length)
    if (tile !== undefined) return { steps: { page, route: [...route.slice(0, n + 1), tile] }, tile }
  }
  throw new Error('No trap beside the route')
}

test('a new run draws a page and starts on Start', async ({ page: tab }) => {
  await tab.goto('/')
  await tab.getByRole('button', { name: 'New run' }).click()
  await expect(tab.getByRole('grid')).toBeVisible({ timeout: 20_000 })
  await expect(tab.getByRole('gridcell')).toHaveCount(8 * FLOORS[0].h)
  await expect(tab.getByRole('gridcell', { name: /^Start.*you are here/ })).toBeFocused()
})

test('all three floors can be won with the keyboard', async ({ page: tab }) => {
  await open(tab)
  for (const next of ['On to The Foundry', 'On to The Drowned Court']) {
    await walk(tab, first)
    await expect(tab.getByRole('button', { name: next })).toBeFocused()
    await tab.keyboard.press('Enter')
    await expect(tab.getByRole('gridcell', { name: /^Start.*you are here/ })).toBeFocused()
  }
  await walk(tab, first)
  await expect(tab.getByRole('heading', { name: 'You made it out' })).toBeVisible()
})

test('nothing gives a danger away before it is found', async ({ page: tab }) => {
  await open(tab)
  // Cells of one kind must look and read the same, whether they kill or not.
  const seen = await tab.locator('.cell').evaluateAll((els) => els.map((el) => {
    const label = el.getAttribute('aria-label')!
    return {
      tile: Number((el as HTMLElement).dataset.tile), name: label.split(',')[0], extra: label.split(',').slice(3).join(),
      looks: el.className.replace(' inline', '') + el.innerHTML + (el.getAttribute('title') ?? '') + (el.getAttribute('style') ?? ''),
    }
  }))
  const byName = new Map<string, string>()
  for (const s of seen) {
    if (s.name === 'Start') continue
    expect(s.extra).toBe('')
    expect(s.looks).toBe(byName.get(s.name) ?? s.looks)
    byName.set(s.name, s.looks)
  }
  const { tile } = trap(first)
  await cell(tab, tile).hover()
  await expect(tab.locator('.card')).toContainText(content(first.page.cells[tile]).name)
  await expect(tab.locator('.reason')).toHaveCount(0)
})

test('a deadly step explains itself, and the next attempt keeps the page and the marks', async ({ page: tab }) => {
  await open(tab)
  const { steps, tile } = trap(first)
  await cell(tab, 40).click({ button: 'right' })
  await expect(cell(tab, 40)).toHaveAccessibleName(/marked deadly/)
  await walk(tab, steps)
  await expect(tab.getByRole('heading', { name: 'You died' })).toBeVisible()
  await expect(tab.locator('.reason').first()).toBeVisible()
  await tab.reload()
  await tab.getByRole('button', { name: /^Continue/ }).click()
  await expect(tab.getByRole('heading', { name: 'You died' })).toBeVisible()
  await tab.getByRole('button', { name: 'Try again from Start' }).click()
  await expect(tab.getByText('Attempt 2')).toBeVisible()
  await expect(cell(tab, tile)).toHaveAccessibleName(/found to be deadly/)
  await expect(cell(tab, 40)).toHaveAccessibleName(/marked deadly/)
})

test('a cell marked deadly is not entered by mistake', async ({ page: tab }) => {
  await open(tab)
  const to = first.route[1]
  await cell(tab, to).click({ button: 'right' })
  await cell(tab, to).click()
  await expect(tab.getByRole('status')).toContainText('You marked this cell deadly')
  await expect(tab.getByRole('gridcell', { name: /^Start.*you are here/ })).toBeVisible()
})

test('looking around with Shift does not step', async ({ page: tab }) => {
  await open(tab)
  await tab.keyboard.press('Shift+ArrowDown')
  await expect(cell(tab, first.route[0] + 8)).toBeFocused()
  await expect(cell(tab, first.route[0])).toHaveAccessibleName(/you are here/)
})

test('a cleared page shows why each cell was deadly', async ({ page: tab }) => {
  await open(tab)
  await walk(tab, first)
  await cell(tab, trap(first).tile).hover()
  await expect(tab.locator('.reason').first()).toBeVisible()
})

test('a mouse click onto the Exit shows the result', async ({ page: tab }) => {
  await open(tab, first, { walked: first.route.slice(1, -1) })
  await cell(tab, first.route.at(-1)!).click()
  await expect(tab.getByRole('heading', { name: 'Floor cleared' })).toBeVisible()
})

test.describe('touch', () => {
  test.use({ hasTouch: true, viewport: { width: 375, height: 812 } })
  test('the first tap reads, the second steps', async ({ page: tab }) => {
    await open(tab)
    const to = first.route[1]
    await cell(tab, to).tap()
    await expect(tab.locator('.card h2')).toHaveText(content(first.page.cells[to]).name)
    await expect(cell(tab, to)).not.toHaveAccessibleName(/you are here/)
    await cell(tab, to).tap()
    await expect(cell(tab, to)).toHaveAccessibleName(/you are here/)
  })
})

for (const [width, height] of [[375, 812], [768, 1024], [1440, 900]] as const) {
  test(`the page fits at ${width} px`, async ({ page: tab }) => {
    await tab.setViewportSize({ width, height })
    await open(tab)
    expect(await tab.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBe(0)
    expect(await tab.locator('.cell .name').evaluateAll((els) => els.filter((n) => n.getBoundingClientRect().width > n.parentElement!.clientWidth).map((n) => n.textContent))).toEqual([])
    const small = await tab.locator('button:visible').evaluateAll((els) => els.filter((b) => b.getBoundingClientRect().height < 44 || b.getBoundingClientRect().width < 42).map((b) => b.textContent))
    expect(small).toEqual([])
  })
}

test('a damaged save is reported and does not block a new run', async ({ page: tab }) => {
  await tab.addInitScript(() => localStorage.setItem('rulesanddungeons.grid', '{'))
  await tab.goto('/')
  await expect(tab.getByText('could not be read')).toBeVisible()
  await expect(tab.getByRole('button', { name: 'New run' })).toBeEnabled()
})
