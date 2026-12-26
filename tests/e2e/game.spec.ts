import { expect, test } from '@playwright/test'
import { content, KINDS } from '../../src/grid/content'
import { FLOORS } from '../../src/grid/generate'
import { cell, drawn, first, listen, open, SCENES, trap, walk } from './helpers'

let problems: string[] = []
test.beforeEach(({ page }) => {
  problems = []
  page.on('pageerror', (e) => problems.push(e.message))
  page.on('console', (m) => { if (m.type() === 'error') problems.push(m.text()) })
})
test.afterEach(() => expect(problems).toEqual([]))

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

// ---- Infinite mode ----

for (const view of ['flat', 'iso'] as const) {
  test(`the run goes on after the third floor (${view})`, async ({ page: tab }) => {
    // The mazes after the third floor are short here, to walk several of them quickly.
    await open(tab, first, { floor: 2, grids: [null, null, first, first, first] }, view)
    await walk(tab, first)
    await expect(tab.getByRole('heading', { name: 'Você escapou' })).toBeVisible()
    await expect(tab.getByRole('button', { name: 'Começar nova partida' })).toBeVisible()
    await expect(tab.getByRole('button', { name: 'Seguir no modo infinito' })).toBeFocused()
    await tab.keyboard.press('Enter')
    await expect(tab.getByRole('heading', { name: 'O Abismo 1' })).toBeVisible()
    await expect(tab.getByText('Modo infinito')).toBeVisible()
    await walk(tab, first)
    await expect(tab.getByRole('heading', { name: 'Labirinto concluído' })).toBeVisible()
    await tab.getByRole('button', { name: 'Avançar: O Abismo 2' }).click()
    await expect(tab.getByRole('heading', { name: 'O Abismo 2' })).toBeVisible()
    await tab.reload()
    await tab.getByRole('button', { name: 'Continuar: O Abismo 2' }).click()
    await expect(tab.getByRole('heading', { name: 'O Abismo 2' })).toBeVisible()
  })
}

test('a run won earlier can go on, and its first infinite maze is really drawn with 30 rows', async ({ page: tab }) => {
  test.setTimeout(90_000)
  await open(tab, first, { floor: 2, phase: 'won', walked: first.route.slice(1) })
  await tab.getByRole('button', { name: 'Seguir no modo infinito' }).click()
  await expect(tab.getByRole('heading', { name: 'O Abismo 1' })).toBeVisible()
  await expect(tab.getByRole('gridcell')).toHaveCount(8 * 30, { timeout: 60_000 })
  await expect(tab.getByText('Modo infinito · 30 linhas')).toBeVisible()
})
