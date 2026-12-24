import { expect, test, type Page as Tab } from '@playwright/test'
import { evaluate } from '../../src/engine/evaluate'
import { orth } from '../../src/engine/grid'
import { content, KINDS, type Kind } from '../../src/grid/content'
import { FLOORS, generateGrid, type Grid } from '../../src/grid/generate'
import { settle } from '../../src/grid/page'
import { newRun, type RunState } from '../../src/run/run'
import bank from '../../src/assets/sounds.json' with { type: 'json' }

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
  await tab.getByRole('button', { name: /^Continuar/ }).click()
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
  await tab.getByRole('button', { name: 'Nova partida' }).click()
  await expect(tab.getByRole('grid')).toBeVisible({ timeout: 20_000 })
  await expect(tab.getByRole('gridcell')).toHaveCount(8 * FLOORS[0].h)
  await expect(tab.getByRole('gridcell', { name: /^Início.*você está aqui/ })).toBeFocused()
})

test('all three floors can be won with the keyboard', async ({ page: tab }) => {
  await open(tab)
  for (const next of ['Avançar: A Fundição', 'Avançar: A Corte Submersa']) {
    await walk(tab, first)
    await expect(tab.getByRole('button', { name: next })).toBeFocused()
    await tab.keyboard.press('Enter')
    await expect(tab.getByRole('gridcell', { name: /^Início.*você está aqui/ })).toBeFocused()
  }
  await walk(tab, first)
  await expect(tab.getByRole('heading', { name: 'Você escapou' })).toBeVisible()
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
    if (s.name === 'Início') continue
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
  await expect(cell(tab, 40)).toHaveAccessibleName(/marcada como mortal/)
  await walk(tab, steps)
  await expect(tab.getByRole('heading', { name: 'Você morreu' })).toBeVisible()
  await expect(tab.locator('.reason').first()).toBeVisible()
  await tab.reload()
  await tab.getByRole('button', { name: /^Continuar/ }).click()
  await expect(tab.getByRole('heading', { name: 'Você morreu' })).toBeVisible()
  await tab.getByRole('button', { name: 'Tentar de novo do Início' }).click()
  await expect(tab.getByText('Tentativa 2')).toBeVisible()
  await expect(cell(tab, tile)).toHaveAccessibleName(/descoberta como mortal/)
  await expect(cell(tab, 40)).toHaveAccessibleName(/marcada como mortal/)
})

test('a cell marked deadly is not entered by mistake', async ({ page: tab }) => {
  await open(tab)
  const to = first.route[1]
  await cell(tab, to).click({ button: 'right' })
  await cell(tab, to).click()
  await expect(tab.getByRole('status')).toContainText('Você marcou esta célula como mortal')
  await expect(tab.getByRole('gridcell', { name: /^Início.*você está aqui/ })).toBeVisible()
})

test('looking around with Shift does not step', async ({ page: tab }) => {
  await open(tab)
  await tab.keyboard.press('Shift+ArrowDown')
  await expect(cell(tab, first.route[0] + 8)).toBeFocused()
  await expect(cell(tab, first.route[0])).toHaveAccessibleName(/você está aqui/)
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
  await expect(tab.getByRole('heading', { name: 'Andar concluído' })).toBeVisible()
})

/** A page written as words, one row per line, for trying a certain scene. */
function drawn(text: string, route: readonly number[] = []): Grid {
  const rows = text.trim().split('\n').map((r) => r.trim().split(/\s+/) as Kind[])
  return { page: { w: rows[0].length, h: rows.length, cells: rows.flat() }, route }
}

test('the page scrolls along with the explorer', async ({ page: tab }) => {
  await tab.setViewportSize({ width: 1440, height: 700 })
  await open(tab)
  await walk(tab, { ...first, route: first.route.slice(0, -1) })
  const place = () => tab.evaluate(() => {
    const desk = document.querySelector('.desk')!
    const box = desk.getBoundingClientRect()
    const here = document.querySelector('.cell.here')!.getBoundingClientRect()
    return { inside: here.top >= box.top && here.bottom <= box.bottom, scrolled: desk.scrollTop > 100 }
  })
  await expect.poll(place).toEqual({ inside: true, scrolled: true })
})

test('Giants crush on stage first, and the crushed cells then show as empty', async ({ page: tab }) => {
  await open(tab, drawn(`start moss moss moss
                         giant skeleton goblin giant`))
  await expect(tab.locator('.actor')).toHaveCount(0)
  await tab.keyboard.press('ArrowRight')
  await expect(cell(tab, 1)).toHaveAccessibleName(/você está aqui/)
  await expect(cell(tab, 6)).not.toHaveClass(/gone/)
  await tab.keyboard.press('ArrowDown')
  // Two Giants, two victims and the explorer.
  await expect(tab.locator('.actor')).not.toHaveCount(0)
  await expect(cell(tab, 5)).not.toHaveAccessibleName(/você está aqui/)
  await expect(cell(tab, 5)).toHaveAccessibleName(/você está aqui/)
  await expect(cell(tab, 6)).toHaveClass(/gone/)
  await expect(tab.locator('.actor')).toHaveCount(0)
  await expect(tab.locator('.away')).toHaveCount(0)
})

test('a key ends a death scene without doing anything else', async ({ page: tab }) => {
  await open(tab, drawn('start planks lava exit'))
  await tab.keyboard.press('ArrowRight')
  await expect(tab.getByRole('heading', { name: 'Você morreu' })).toHaveCount(0)
  await tab.keyboard.press('ArrowRight')
  await expect(tab.getByRole('heading', { name: 'Você morreu' })).toBeVisible({ timeout: 300 })
  await expect(tab.getByText('Tentativa 1')).toBeVisible()
})

test('leaving during a scene is safe', async ({ page: tab }) => {
  await open(tab, drawn('start planks lava exit'))
  await tab.keyboard.press('ArrowRight')
  await tab.getByRole('button', { name: 'Menu' }).click()
  await expect(tab.getByRole('button', { name: /^Continuar/ })).toBeVisible()
  await tab.waitForTimeout(1500)
})

test('less motion means no scenes', async ({ page: tab }) => {
  await tab.emulateMedia({ reducedMotion: 'reduce' })
  await open(tab, drawn('start planks lava exit'))
  await tab.keyboard.press('ArrowRight')
  await expect(tab.getByRole('heading', { name: 'Você morreu' })).toBeVisible({ timeout: 300 })
})

/** Every kind of scene, played to its end in the browser. The page fails the test if one throws or never finishes. */
const SCENES: readonly (readonly [string, string, number])[] = [
  ['fight', 'start dwarf orc orc', 1], ['bite and strike', 'start thief vampire moss', 1], ['fall', 'start pit moss moss', 1], ['impale', 'start spikes moss moss', 1],
  ['sink', 'start swamp moss moss', 1], ['swarm', 'start wolf wolf wolf', 1], ['poison', 'start moss snake moss', 1], ['curse', 'start moss mummy moss', 1],
  ['gaze', 'start moss moss cyclops', 1], ['shock', 'start electric generator moss', 1], ['dark', 'start shadow wisp moss', 1], ['aura', 'start moss moss reaper', 1],
  ['wail', 'start goblin banshee moss', 1], ['web', 'start moss spider moss', 1], ['charge', 'start moss moss minotaur', 1], ['stone', 'start goblin moss medusa', 1],
  ['reflect', 'start medusa mirror moss', 1], ['take', 'start gold moss exit', 1], ['shoot', 'start bow moss moss moss moss skeleton', 1],
  ['blast', 'start molotov skeleton exit', 1], ['light', 'start shadow torch wisp', 1], ['leave', 'start exit moss moss', 1], ['hush', 'start moss wraith mage', 1],
]
for (const [name, text, tile] of SCENES) {
  test(`scene: ${name}`, async ({ page: tab }) => {
    const { heard, ready } = await listen(tab)
    await open(tab, drawn(text))
    await ready()
    await tab.keyboard.press('ArrowRight')
    await expect(tab.locator('.actor')).not.toHaveCount(0)
    await expect(tab.locator('.actor')).toHaveCount(0, { timeout: 4000 })
    await expect(tab.locator('.away')).toHaveCount(0)
    await expect(cell(tab, tile)).toHaveAccessibleName(/você está aqui|descoberta como bloqueada/)
    // Something besides the click, the steps and the result.
    expect((await heard()).filter((n) => !/^(step|dead|cleared)/.test(n))).not.toEqual([])
  })
}

/** Notes the name of every sound the browser really starts. */
async function listen(tab: Tab): Promise<{ heard: () => Promise<string[]>; ready: () => Promise<void> }> {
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

test('a death is heard in order, from the step to the result', async ({ page: tab }) => {
  const { heard, ready } = await listen(tab)
  await open(tab, drawn('start planks lava exit'))
  await ready()
  await tab.keyboard.press('ArrowRight')
  await expect(tab.getByRole('heading', { name: 'Você morreu' })).toBeVisible()
  expect(await heard()).toEqual(['step_wood', 'ember', 'burn', 'thud', 'dead'])
})

test('Giants are heard only once their cell is entered', async ({ page: tab }) => {
  const { heard, ready } = await listen(tab)
  await open(tab, drawn(`start moss moss moss
                         giant skeleton goblin giant`))
  await ready()
  await cell(tab, 5).hover()
  await tab.keyboard.press('ArrowRight')
  await expect(cell(tab, 1)).toHaveAccessibleName(/você está aqui/)
  expect(await heard()).toEqual(['step_moss'])
  await tab.keyboard.press('ArrowDown')
  await expect(cell(tab, 5)).toHaveAccessibleName(/você está aqui/)
  expect((await heard()).slice(1)).toEqual(expect.arrayContaining(['stomp', 'squash', 'crush', 'step']))
})

test('marks and refused steps are heard, and M turns sound off for good', async ({ page: tab }) => {
  const { heard, ready } = await listen(tab)
  await open(tab, drawn('start planks moss exit'))
  await ready()
  await tab.keyboard.press('Shift+ArrowRight')
  await tab.keyboard.press('x')
  await tab.keyboard.press('ArrowRight')
  await tab.keyboard.press('x')
  await tab.keyboard.press('c')
  const before = ['mark_deadly', 'no', 'mark_off', 'mark_safe']
  expect(await heard()).toEqual(before)
  await tab.keyboard.press('m')
  await expect(tab.getByRole('button', { name: 'Som desligado' })).toBeVisible()
  await tab.keyboard.press('ArrowRight')
  await expect(cell(tab, 1)).toHaveAccessibleName(/você está aqui/)
  expect(await heard()).toEqual(before)
  await tab.reload()
  await tab.keyboard.press('Shift')
  await ready()
  await tab.getByRole('button', { name: 'Som desligado' }).click()
  await expect(tab.getByRole('button', { name: 'Som ligado' })).toBeVisible()
  await expect.poll(heard).toEqual(['click'])
})

test('less motion still has sound', async ({ page: tab }) => {
  await tab.emulateMedia({ reducedMotion: 'reduce' })
  const { heard, ready } = await listen(tab)
  await open(tab, drawn('start planks lava exit'))
  await ready()
  await tab.keyboard.press('ArrowRight')
  await expect.poll(heard).toEqual(['burn', 'dead'])
})

test('the game plays on when the sound file is missing', async ({ page: tab }) => {
  // Vite also asks for "sounds.wav?import", which is code and not the audio itself.
  let asked = 0
  await tab.route(/sounds\.wav$/, (route) => { asked++; return route.fulfill({ status: 200, body: 'not audio' }) })
  await open(tab, drawn('start planks moss exit'))
  await tab.keyboard.press('ArrowRight')
  await expect(cell(tab, 1)).toHaveAccessibleName(/você está aqui/)
  expect(asked).toBe(1)
})

test.describe('touch', () => {
  test.use({ hasTouch: true, viewport: { width: 375, height: 812 } })
  test('the first tap reads, the second steps', async ({ page: tab }) => {
    await open(tab)
    const to = first.route[1]
    await cell(tab, to).tap()
    await expect(tab.locator('.card h2')).toHaveText(content(first.page.cells[to]).name)
    await expect(cell(tab, to)).not.toHaveAccessibleName(/você está aqui/)
    await cell(tab, to).tap()
    await expect(cell(tab, to)).toHaveAccessibleName(/você está aqui/)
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

test('every name fits its cell on a phone', async ({ page: tab }) => {
  await tab.setViewportSize({ width: 375, height: 812 })
  const cells = KINDS.filter((k) => k !== 'start')
  while (cells.length % 8 !== 7) cells.push('moss')
  await open(tab, { page: { w: 8, h: (cells.length + 1) / 8, cells: ['start', ...cells] }, route: [] })
  expect(await tab.locator('.cell .name').evaluateAll((els) => els.filter((n) => n.getBoundingClientRect().width > n.parentElement!.clientWidth).map((n) => n.textContent))).toEqual([])
})

test('the page is in Portuguese and has an icon', async ({ page: tab }) => {
  await tab.goto('/')
  await expect(tab).toHaveTitle('Dungeons and Rules')
  await expect(tab.locator('html')).toHaveAttribute('lang', 'pt-BR')
  for (const link of await tab.locator('link[rel*="icon"]').all()) {
    const answer = await tab.request.get(new URL((await link.getAttribute('href'))!, tab.url()).href)
    expect(answer.headers()['content-type']).toBe('image/png')
  }
  await expect(tab.locator('link[rel="icon"]')).toHaveCount(1)
})

test('a damaged save is reported and does not block a new run', async ({ page: tab }) => {
  await tab.addInitScript(() => localStorage.setItem('rulesanddungeons.grid', '{'))
  await tab.goto('/')
  await expect(tab.getByText('Não foi possível ler')).toBeVisible()
  await expect(tab.getByRole('button', { name: 'Nova partida' })).toBeEnabled()
})
