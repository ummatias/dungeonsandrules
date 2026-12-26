import { expect, test, type Page as Tab } from '@playwright/test'
import { KINDS } from '../../src/grid/content'
import { cell, drawn, first, listen, longest, open, SCENES, trap, walk } from './helpers'

let problems: string[] = []
test.beforeEach(({ page }) => {
  problems = []
  page.on('pageerror', (e) => problems.push(e.message))
  page.on('console', (m) => { if (m.type() === 'error') problems.push(m.text()) })
})
test.afterEach(() => expect(problems).toEqual([]))

const VIEW = 'rulesanddungeons.view'
const board = (tab: Tab) => tab.locator('.iso-view')
/** The middle of a floor tile on the screen, once the view has come to rest. */
async function middle(tab: Tab, tile: number): Promise<{ x: number; y: number }> {
  await tab.waitForFunction(() => document.querySelector('.world')!.getAnimations().length === 0)
  const box = (await tab.locator(`[data-iso="${tile}"]`).boundingBox())!
  return { x: box.x + box.width / 2, y: box.y + box.height * (12 / 30) }
}
async function click(tab: Tab, tile: number, button: 'left' | 'right' = 'left'): Promise<void> {
  const { x, y } = await middle(tab, tile)
  await tab.mouse.move(x, y)
  await tab.mouse.click(x, y, { button })
}
const chosen = (tab: Tab) => tab.evaluate((k) => localStorage.getItem(k), VIEW)

for (const [width, height, iso] of [[1440, 900, true], [1000, 900, true], [768, 1024, false], [375, 812, false]] as const) {
  test(`a first visit at ${width} px opens in ${iso ? 'isometric' : 'flat'}`, async ({ page: tab }) => {
    await tab.setViewportSize({ width, height })
    await tab.goto('/')
    await tab.getByRole('button', { name: 'Nova partida' }).click()
    await expect(tab.locator('.floor')).toBeVisible({ timeout: 20_000 })
    await expect(board(tab)).toBeVisible({ visible: iso })
    // Only a real choice is remembered.
    expect(await chosen(tab)).toBeNull()
  })
}

test('V and the button switch the view, keep the run, and the choice lasts', async ({ page: tab }) => {
  await open(tab, first, {}, 'iso')
  await walk(tab, { ...first, route: first.route.slice(0, 4) })
  const at = first.route[3]
  await expect(cell(tab, at)).toHaveAccessibleName(/você está aqui/)
  await tab.keyboard.press('Shift+ArrowDown')
  await tab.keyboard.press('x')
  await tab.keyboard.press('v')
  await expect(board(tab)).toBeHidden()
  await expect(cell(tab, at)).toHaveAccessibleName(/você está aqui/)
  await expect(tab.locator('.cell.mark-deadly')).toHaveCount(1)
  await expect(tab.locator('.cell:focus')).toHaveCount(1)
  expect(await chosen(tab)).toBe('flat')
  await tab.getByRole('button', { name: 'Vista isométrica (V)' }).click()
  await expect(board(tab)).toBeVisible()
  await expect(tab.locator('.world .mark-deadly')).toHaveCount(1)
  await expect(tab.locator('.cell:focus')).toHaveCount(1)
  await tab.reload()
  await tab.getByRole('button', { name: /^Continuar/ }).click()
  await expect(board(tab)).toBeVisible()
})

test('all three floors can be won in isometric', async ({ page: tab }) => {
  await open(tab, first, {}, 'iso')
  for (const next of ['Avançar: A Fundição', 'Avançar: A Corte Submersa']) {
    await walk(tab, first)
    await expect(tab.getByRole('button', { name: next })).toBeFocused()
    await tab.keyboard.press('Enter')
    await expect(tab.getByRole('gridcell', { name: /^Início.*você está aqui/ })).toBeFocused()
  }
  await walk(tab, first)
  await expect(tab.getByRole('heading', { name: 'Você escapou' })).toBeVisible()
})

test('a floor can be won while switching between the views', async ({ page: tab }) => {
  await open(tab, first, {}, 'iso')
  for (let n = 1; n < first.route.length; n++) {
    await walk(tab, { ...first, route: first.route.slice(n - 1, n + 1) })
    await tab.keyboard.press('v')
  }
  await expect(tab.getByRole('heading', { name: 'Andar concluído' })).toBeVisible()
  await expect(tab.getByText('Tentativa 1')).toBeVisible()
})

test('nothing in the isometric view gives a danger away', async ({ page: tab }) => {
  await open(tab, first, {}, 'iso')
  // Apart from its place and the read row and column, a cell may only depend on its kind.
  const seen = await tab.evaluate(() => [...document.querySelectorAll<HTMLElement>('[data-iso], [data-thing]')].map((el) => {
    const i = el.dataset.iso ?? el.dataset.thing!
    return { key: `${el.dataset.iso ? 'tile' : 'thing'} ${document.querySelector(`[data-tile="${i}"]`)!.className.match(/k-\w+/)![0]}`, looks: el.className.replace(' sheer', '') + el.innerHTML }
  }))
  const byKind = new Map<string, string>()
  for (const { key, looks } of seen) {
    expect(looks).toBe(byKind.get(key) ?? looks)
    byKind.set(key, looks)
  }
  await expect(tab.locator('.world .hatch-deadly, .world .hatch-barred, .world .cause, .world .sign')).toHaveCount(0)
})

test('a click counts for the floor under the pointer, on every cell of the longest floor', async ({ page: tab }) => {
  await open(tab, longest, {}, 'iso')
  const wrong = await tab.evaluate(async () => {
    const root = document.querySelector<HTMLElement>('.iso-view')!
    const wrong: string[] = []
    for (const tile of document.querySelectorAll<HTMLElement>('[data-iso]')) {
      const box = tile.getBoundingClientRect()
      root.dispatchEvent(new PointerEvent('pointermove', { pointerType: 'mouse', clientX: box.x + box.width / 2, clientY: box.y + box.height * 0.4 }))
      const i = Number(tile.dataset.iso)
      const where = document.querySelector('.card .where')?.textContent
      if (where !== `Linha ${Math.floor(i / 8) + 1}, coluna ${(i % 8) + 1}`) wrong.push(`${i}: ${where}`)
    }
    return wrong
  })
  expect(wrong).toEqual([])
})

test('the mouse steps, marks and drags without mixing them up', async ({ page: tab }) => {
  await open(tab, first, {}, 'iso')
  const to = first.route[1]
  await click(tab, to, 'right')
  await expect(cell(tab, to)).toHaveAccessibleName(/marcada como mortal/)
  await click(tab, to)
  await expect(tab.getByRole('status')).toContainText('Você marcou esta célula como mortal')
  await click(tab, to, 'right')
  await expect(cell(tab, to)).toHaveAccessibleName(/marcada como segura/)
  // A drag that starts on a cell looks around and neither steps nor takes the keyboard away.
  const { x, y } = await middle(tab, to)
  await tab.mouse.move(x, y)
  await tab.mouse.down()
  await tab.mouse.move(x - 150, y - 120, { steps: 4 })
  await tab.mouse.up()
  await expect(cell(tab, to)).not.toHaveAccessibleName(/você está aqui/)
  await expect(tab.locator('.cell:focus')).toHaveCount(1)
  await tab.getByRole('button', { name: 'Voltar ao explorador' }).click()
  await expect(tab.getByRole('button', { name: 'Voltar ao explorador' })).toBeHidden()
  await click(tab, to)
  await expect(cell(tab, to)).toHaveAccessibleName(/você está aqui/)
})

test('only the read cell is named, and its row and column light up', async ({ page: tab }) => {
  await open(tab, first, {}, 'iso')
  const start = first.route[0]
  await expect(tab.locator('.label')).toHaveCount(0)
  await tab.keyboard.press('Shift+ArrowDown')
  await expect(tab.locator('.label')).toHaveCount(1)
  await expect(tab.locator('.label')).toHaveAttribute('data-label', String(start + 8))
  await expect(tab.locator('.tag').first()).toHaveText('Linha 2')
  await expect(tab.locator('.lane').first()).toBeAttached()
  await expect(cell(tab, start)).toHaveAccessibleName(/você está aqui/)
  // A mark on the named cell stays visible, inside the name.
  await tab.keyboard.press('x')
  await expect(tab.locator('.label .mark-deadly')).toBeVisible()
})

test('a key wins over a mouse that rests on a cell', async ({ page: tab }) => {
  await open(tab, first, {}, 'iso')
  const { x, y } = await middle(tab, 20)
  await tab.mouse.move(x, y)
  await expect(tab.locator('.label')).toHaveAttribute('data-label', '20')
  await tab.keyboard.press('Shift+ArrowDown')
  await expect(tab.locator('.label')).toHaveAttribute('data-label', String(first.route[0] + 8))
  await expect(tab.locator('.card .where')).toHaveText('Linha 2, coluna ' + ((first.route[0] % 8) + 1))
})

test('choosing a rule rings all of its cells', async ({ page: tab }) => {
  await open(tab, drawn('start wolf moss wolf exit'), {}, 'iso')
  await tab.locator('.rules li button').filter({ hasText: 'Lobo' }).first().click()
  await expect(tab.locator('.ring.spotted[data-on="1"], .ring.spotted[data-on="3"]')).toHaveCount(2)
})

test('a death shows its cell and cause, and the next attempt keeps the sign', async ({ page: tab }) => {
  await open(tab, first, {}, 'iso')
  const { steps, tile } = trap(first)
  await walk(tab, steps)
  await expect(tab.getByRole('heading', { name: 'Você morreu' })).toBeVisible()
  await expect(tab.locator(`.world .fatal[data-on="${tile}"]`)).toHaveCount(1)
  await expect(tab.locator(`.label[data-label="${tile}"]`)).toBeVisible()
  // Switching leaves the focus on the result's button.
  await tab.keyboard.press('v')
  await tab.keyboard.press('v')
  await expect(tab.getByRole('button', { name: 'Tentar de novo do Início' })).toBeFocused()
  await tab.keyboard.press('Enter')
  await expect(tab.getByText('Tentativa 2')).toBeVisible()
  await expect(tab.locator('.world .found-deadly')).toHaveCount(1)
})

for (const [width, height] of [[375, 812], [768, 1024], [1440, 900]] as const) {
  test(`the explorer stays in view down the longest floor at ${width} px`, async ({ page: tab }) => {
    await tab.setViewportSize({ width, height })
    await tab.emulateMedia({ reducedMotion: 'reduce' })
    const grid = longest
    await open(tab, grid, {}, 'iso')
    const lost: number[] = []
    for (let n = 1; n < grid.route.length - 1; n++) {
      await walk(tab, { ...grid, route: grid.route.slice(n - 1, n + 1) })
      const inside = await tab.evaluate(() => {
        const a = document.querySelector('.thing.hero .icon:last-child')!.getBoundingClientRect()
        const b = document.querySelector('.iso-view')!.getBoundingClientRect()
        return a.left >= b.left && a.right <= b.right && a.top >= b.top && a.bottom <= b.bottom
      })
      if (!inside) lost.push(n)
    }
    expect(lost).toEqual([])
    await expect(cell(tab, grid.route.at(-2)!)).toHaveAccessibleName(/você está aqui/)
    expect(await tab.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBe(0)
    const small = await tab.locator('button:not(.cell):visible').evaluateAll((els) => els.filter((b) => b.getBoundingClientRect().height < 44 || b.getBoundingClientRect().width < 42).map((b) => b.textContent))
    expect(small).toEqual([])
  })
}

test.describe('touch', () => {
  test.use({ hasTouch: true, viewport: { width: 375, height: 812 } })
  test('the first tap reads, the second steps', async ({ page: tab }) => {
    await open(tab, first, {}, 'iso')
    const to = first.route[1]
    const { x, y } = await middle(tab, to)
    await tab.touchscreen.tap(x, y)
    await expect(tab.locator('.label')).toHaveAttribute('data-label', String(to))
    await expect(cell(tab, to)).not.toHaveAccessibleName(/você está aqui/)
    const again = await middle(tab, to)
    await tab.touchscreen.tap(again.x, again.y)
    await expect(cell(tab, to)).toHaveAccessibleName(/você está aqui/)
  })
})

// ---- Scenes ----

for (const [name, text, tile] of SCENES) {
  test(`scene: ${name}`, async ({ page: tab }) => {
    const { heard, ready } = await listen(tab)
    await open(tab, drawn(text), {}, 'iso')
    await ready()
    await tab.keyboard.press('ArrowRight')
    await expect(tab.locator('.iso-view .actor')).not.toHaveCount(0)
    await expect(tab.locator('.actor')).toHaveCount(0, { timeout: 4000 })
    await expect(tab.locator('.away')).toHaveCount(0)
    await expect(cell(tab, tile)).toHaveAccessibleName(/você está aqui|descoberta como bloqueada/)
    await expect(tab.locator('.thing.hero .icon').last()).toBeVisible()
    const angled = await heard()
    expect(angled.filter((n) => !/^(step|dead|cleared)/.test(n))).not.toEqual([])
    // The flat view tells the same story with the same sounds.
    await tab.evaluate(() => { localStorage.clear(); localStorage.setItem('rulesanddungeons.view', 'flat') })
    await tab.reload()
    await tab.getByRole('button', { name: /^Continuar/ }).click()
    await ready()
    await tab.keyboard.press('ArrowRight')
    await expect(tab.locator('.desk .actor')).not.toHaveCount(0)
    await expect(tab.locator('.actor')).toHaveCount(0, { timeout: 4000 })
    expect(await heard()).toEqual(angled)
  })
}

test('switching during a scene ends it first and keeps its step', async ({ page: tab }) => {
  await open(tab, drawn('start planks lava exit'), {}, 'iso')
  await tab.keyboard.press('ArrowRight')
  await expect(tab.locator('.actor')).not.toHaveCount(0)
  await tab.keyboard.press('v')
  await expect(tab.getByRole('heading', { name: 'Você morreu' })).toBeVisible({ timeout: 300 })
  await expect(board(tab)).toBeHidden()
  await expect(tab.locator('.actor, .away')).toHaveCount(0)
})

test('less motion means no scenes in isometric either', async ({ page: tab }) => {
  await tab.emulateMedia({ reducedMotion: 'reduce' })
  await open(tab, drawn('start planks lava exit'), {}, 'iso')
  await tab.keyboard.press('ArrowRight')
  await expect(tab.getByRole('heading', { name: 'Você morreu' })).toBeVisible({ timeout: 300 })
})

test('what is nearer covers what is further away, also during a scene', async ({ page: tab }) => {
  await open(tab, drawn(`start moss moss moss
                         giant skeleton goblin giant
                         wolf wolf wolf exit`), {}, 'iso')
  const depth = (sel: string) => tab.locator(sel).evaluate((el) => Number(getComputedStyle(el).zIndex))
  expect(await depth('[data-thing="8"]')).toBeGreaterThan(await depth('[data-thing="4"]'))
  await tab.keyboard.press('ArrowRight')
  await expect(cell(tab, 1)).toHaveAccessibleName(/você está aqui/)
  const highest = tab.evaluate(() => new Promise<{ top: number; frames: number }>((done) => {
    let [top, frames] = [0, 0]
    const look = (): void => {
      const actors = [...document.querySelectorAll('.iso-view .actor')]
      if (actors.length) frames++
      for (const el of actors) { const z = Number(getComputedStyle(el).zIndex); if (z < 9000) top = Math.max(top, z) }
      if (frames && !actors.length) done({ top, frames })
      else requestAnimationFrame(look)
    }
    look()
  }))
  await tab.keyboard.press('ArrowDown')
  // The crushing Giants run behind the wolves of the row in front, all the way.
  const { top, frames } = await highest
  expect(frames).toBeGreaterThan(10)
  expect(top).toBeLessThan(await depth('[data-thing="10"]') + 10)
})

test('every kind of cell can be drawn', async ({ page: tab }) => {
  const cells = KINDS.filter((k) => k !== 'start')
  while (cells.length % 8 !== 7) cells.push('moss')
  await open(tab, { page: { w: 8, h: (cells.length + 1) / 8, cells: ['start', ...cells] }, route: [] }, {}, 'iso')
  await expect(tab.locator('[data-iso]')).toHaveCount(cells.length + 1)
})

// ---- Leaving, looking and pointing ----

const place = (tab: Tab) => tab.locator('.world').evaluate((el) => (el as HTMLElement).style.transform)
const lantern = (tab: Tab) => tab.locator('.lantern').evaluate((el) => (el as HTMLElement).style.left + (el as HTMLElement).style.top)

test('Menu and the way to a floor that is not drawn yet leave the board behind cleanly', async ({ page: tab }) => {
  await open(tab, first, { grids: [first, null, null] }, 'iso')
  await tab.getByRole('button', { name: 'Menu' }).click()
  await tab.waitForTimeout(100)
  await tab.getByRole('button', { name: /^Continuar/ }).click()
  await walk(tab, first)
  await tab.getByRole('button', { name: 'Avançar: A Fundição' }).click()
  await expect(tab.getByRole('heading', { name: 'A Fundição' })).toBeVisible()
  await tab.waitForTimeout(100)
})

for (const view of ['iso', 'flat'] as const) {
  test(`Enter works on the result's button while the mouse is over the page (${view})`, async ({ page: tab }) => {
    await open(tab, first, {}, view)
    const { steps, tile } = trap(first)
    await walk(tab, { ...steps, route: steps.route.slice(0, -1) })
    await expect(cell(tab, steps.route.at(-2)!)).toHaveAccessibleName(/você está aqui/)
    if (view === 'iso') await click(tab, tile)
    else await cell(tab, tile).click()
    await expect(tab.getByRole('button', { name: 'Tentar de novo do Início' })).toBeFocused()
    await tab.mouse.move(300, 300)
    await tab.mouse.move(360, 340)
    await expect(tab.getByRole('button', { name: 'Tentar de novo do Início' })).toBeFocused()
    await tab.keyboard.press('Enter')
    await expect(tab.getByText('Tentativa 2')).toBeVisible()
  })
}

test('pointing and clicking to read never move the view', async ({ page: tab }) => {
  await open(tab, longest, {}, 'iso')
  for (let n = 0; n < 6; n++) await tab.keyboard.press('Shift+ArrowDown')
  const away = await place(tab)
  await tab.mouse.move(500, 400)
  await tab.mouse.move(540, 420)
  expect(await place(tab)).toBe(away)
  await tab.mouse.click(540, 420)
  await tab.mouse.move(1200, 400)
  expect(await place(tab)).toBe(away)
})

test('the lantern stays with the explorer', async ({ page: tab }) => {
  await open(tab, first, {}, 'iso')
  const lit = await lantern(tab)
  await tab.keyboard.press('Shift+ArrowDown')
  await tab.keyboard.press('v')
  await tab.keyboard.press('v')
  expect(await lantern(tab)).toBe(lit)
})

test('going back to the explorer keeps the keyboard on the page', async ({ page: tab }) => {
  await open(tab, longest, {}, 'iso')
  await tab.mouse.move(500, 400)
  await tab.mouse.wheel(0, 200)
  await tab.getByRole('button', { name: 'Voltar ao explorador' }).click()
  await expect(tab.locator('.cell:focus')).toHaveCount(1)
})

test('only the main button steps', async ({ page: tab }) => {
  await open(tab, first, {}, 'iso')
  const { x, y } = await middle(tab, first.route[1])
  // Chromium turns a real middle click into scrolling, other browsers do not.
  await tab.evaluate(([clientX, clientY]) => {
    const root = document.querySelector<HTMLElement>('.iso-view')!
    root.setPointerCapture = () => { /* This mouse is not real. */ }
    for (const type of ['pointerdown', 'pointerup']) root.dispatchEvent(new PointerEvent(type, { pointerType: 'mouse', button: 1, clientX, clientY }))
  }, [x, y])
  await tab.waitForTimeout(300)
  await expect(cell(tab, first.route[0])).toHaveAccessibleName(/você está aqui/)
})

test('a second finger neither moves the view nor steps', async ({ page: tab }) => {
  await open(tab, longest, {}, 'iso')
  const at = await place(tab)
  await tab.evaluate(() => {
    const root = document.querySelector<HTMLElement>('.iso-view')!
    root.setPointerCapture = () => { /* These fingers are not real. */ }
    const touch = (type: string, pointerId: number, clientX: number) => root.dispatchEvent(new PointerEvent(type, { pointerId, pointerType: 'touch', clientX, clientY: 400, bubbles: true }))
    touch('pointerdown', 11, 600)
    touch('pointerdown', 12, 300)
    touch('pointermove', 11, 601)
    touch('pointerup', 12, 300)
    touch('pointercancel', 11, 601)
  })
  expect(await place(tab)).toBe(at)
  await expect(cell(tab, longest.route[0])).toHaveAccessibleName(/você está aqui/)
  await expect(tab.locator('.label')).toHaveCount(0)
})

for (const [name, target] of [['Zoom', '.zoom'], ['a rule', '.rules li button']] as const) {
  test(`${name} ends a scene first`, async ({ page: tab }) => {
    await open(tab, drawn('start planks lava exit'), {}, 'iso')
    await tab.locator('.cell:focus').press('ArrowRight')
    await expect(tab.locator('.actor')).not.toHaveCount(0)
    await tab.locator(target).first().click()
    await expect(tab.locator('.actor')).toHaveCount(0, { timeout: 200 })
  })
}

test('names leave the floor free while a cleared page replays a cell', async ({ page: tab }) => {
  const grid = drawn(`start moss exit
                      lava planks moss`, [0, 1, 2])
  await open(tab, grid, {}, 'iso')
  await walk(tab, grid)
  await expect(tab.getByRole('heading', { name: 'Andar concluído' })).toBeVisible()
  await click(tab, 4)
  await expect(board(tab)).toHaveClass(/playing/)
  await expect(board(tab)).not.toHaveClass(/playing/, { timeout: 4000 })
  // Switching works on a cleared floor too, and the result stays.
  await tab.keyboard.press('v')
  await expect(board(tab)).toBeHidden()
  await expect(cell(tab, 2)).toHaveAccessibleName(/você está aqui/)
})

test('typing a V in the page code does not switch the view', async ({ page: tab }) => {
  await tab.goto('/')
  if (!(await tab.locator('#seed').isVisible())) await tab.locator('summary').click()
  await tab.locator('#seed').pressSequentially('viva')
  await expect(tab.locator('#seed')).toHaveValue('viva')
  expect(await chosen(tab)).toBeNull()
})

test('V works when the browser blocks storage', async ({ page: tab }) => {
  await open(tab, first, {}, 'iso')
  await tab.evaluate(() => { Storage.prototype.setItem = () => { throw new Error('blocked') }; Storage.prototype.getItem = () => { throw new Error('blocked') } })
  await tab.keyboard.press('v')
  await expect(board(tab)).toBeHidden()
  await tab.keyboard.press('v')
  await expect(board(tab)).toBeVisible()
})

test('Enter never steps when moving the mouse replaced the focused button', async ({ page: tab }) => {
  await open(tab, drawn('start skeleton exit'), {}, 'iso')
  await tab.keyboard.press('Shift+ArrowRight')
  await tab.getByRole('button', { name: 'Marcar segura' }).focus()
  const { x, y } = await middle(tab, 2)
  await tab.mouse.move(x - 4, y)
  await tab.mouse.move(x, y)
  await tab.keyboard.press('Enter')
  await tab.waitForTimeout(100)
  await expect(tab.locator('.actor')).toHaveCount(0, { timeout: 1 })
  await expect(tab.getByRole('heading', { name: 'Você morreu' })).toHaveCount(0)
  await tab.keyboard.press('Shift+ArrowRight')
  await expect(tab.locator('.label')).toHaveAttribute('data-label', '1')
})

test('a press that is cut off does not block the next one', async ({ page: tab }) => {
  await open(tab, first, {}, 'iso')
  const to = first.route[1]
  const { x, y } = await middle(tab, to)
  await tab.evaluate(([clientX, clientY]) => {
    const root = document.querySelector<HTMLElement>('.iso-view')!
    root.setPointerCapture = () => { /* These fingers are not real. */ }
    const touch = (type: string, pointerId: number) => root.dispatchEvent(new PointerEvent(type, { pointerId, pointerType: 'touch', clientX, clientY }))
    touch('pointerdown', 11)
    touch('lostpointercapture', 11)
    touch('pointerdown', 12)
    touch('pointerup', 12)
  }, [x, y])
  await expect(tab.locator('.label')).toHaveAttribute('data-label', String(to))
})

test('the explorer is a little larger than in the flat grid, also in a scene, and nothing points at the next cells', async ({ page: tab }) => {
  const tall = (at: string) => tab.locator(at).last().evaluate((el) => (el as HTMLElement).offsetHeight)
  await open(tab, drawn('start planks lava exit'), {}, 'iso')
  const large = await tall('.thing.hero .icon')
  await expect(tab.locator('.iso-view kbd')).toHaveCount(0)
  await expect(tab.locator('.names > *')).toHaveCount(0)
  await tab.keyboard.press('v')
  const usual = await tall('.cell.here .icon')
  expect(large / usual).toBeGreaterThan(1.15)
  expect(large / usual).toBeLessThan(1.35)
  await tab.keyboard.press('v')
  await tab.keyboard.press('ArrowRight')
  await expect(tab.locator('.iso-view .actor .icon').first()).toBeAttached()
  const acting = await tab.locator('.iso-view .actor .icon').evaluateAll((els) => els.map((el) => (el as HTMLElement).offsetHeight))
  expect(acting).toContain(large)
})

test('the way walked is highlighted from Start on, and a new attempt clears it', async ({ page: tab }) => {
  await open(tab, first, {}, 'iso')
  const lit = tab.locator('path.walked')
  await expect(lit).toHaveCount(0)
  await walk(tab, { ...first, route: first.route.slice(0, 4) })
  await expect(cell(tab, first.route[3])).toHaveAccessibleName(/você está aqui/)
  // The explorer's own cell has its own highlight.
  expect((await lit.evaluateAll((els) => els.map((el) => Number(el.getAttribute('data-on'))))).sort((a, b) => a - b)).toEqual(first.route.slice(0, 3).sort((a, b) => a - b))
  expect(await lit.first().evaluate((el) => getComputedStyle(el).stroke)).not.toBe('none')
  await tab.getByRole('button', { name: 'Recomeçar' }).click()
  await expect(lit).toHaveCount(0)
})
