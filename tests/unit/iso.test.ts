import { expect, test } from 'vitest'
import { orth } from '../../src/engine/grid'
import { arrows, floorPoint, limit, tileAt } from '../../src/ui/iso'

const pages = [14, 20, 28].map((h) => ({ w: 8, h }))

test('the middle and the edges of every tile belong to that tile', () => {
  for (const page of pages) for (let i = 0; i < page.w * page.h; i++) {
    const { x, y } = floorPoint(page, i)
    for (const [dx, dy] of [[0, 0], [22, 0], [-22, 0], [0, 11], [0, -11]]) expect(tileAt(page, { x: x + dx, y: y + dy })).toBe(i)
  }
})

test('points beside the page belong to no tile', () => {
  const page = pages[0]
  const top = floorPoint(page, 0)
  const last = floorPoint(page, page.w * page.h - 1)
  expect(tileAt(page, { x: top.x, y: top.y - 14 })).toBe(-1)
  expect(tileAt(page, { x: last.x, y: last.y + 14 })).toBe(-1)
  expect(tileAt(page, { x: top.x + 500, y: top.y })).toBe(-1)
})

test('right and down come nearer to the viewer, left and up go further away', () => {
  const page = pages[0]
  const at = floorPoint(page, 27)
  const [up, right, down, left] = orth(page, 27).map((i) => floorPoint(page, i))
  expect([up.x > at.x && up.y < at.y, right.x > at.x && right.y > at.y, down.x < at.x && down.y > at.y, left.x < at.x && left.y < at.y]).toEqual([true, true, true, true])
})

test('the view stops at the edge of the page, and centres a page smaller than itself', () => {
  const page = pages[2]
  const view = { x: 500, y: 300 }
  const first = limit(page, view, { x: -9999, y: -9999 })
  expect(limit(page, view, first)).toEqual(first)
  expect(first.x).toBeGreaterThan(-page.h * 24)
  const all = { x: 5000, y: 5000 }
  expect(limit(page, all, { x: -9999, y: 0 })).toEqual(limit(page, all, { x: 9999, y: 40 }))
  for (const i of [0, 7, 216, 223]) {
    const at = floorPoint(page, i)
    const camera = limit(page, view, at)
    expect(Math.abs(at.x - camera.x)).toBeLessThan(view.x / 2)
    expect(Math.abs(at.y - camera.y)).toBeLessThan(view.y / 2)
  }
})

test('arrow keys show on the cells one step away, and Walls get none', () => {
  const page = pages[0]
  expect(arrows(page, 27, (i) => i === 26)).toEqual([{ tile: 19, key: '↑' }, { tile: 28, key: '→' }, { tile: 35, key: '↓' }])
  expect(arrows(page, 0, () => false)).toEqual([{ tile: 1, key: '→' }, { tile: 8, key: '↓' }])
})
