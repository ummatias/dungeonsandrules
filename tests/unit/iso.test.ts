import { describe, expect, test } from 'vitest'
import { boardBounds, pickZoom, tileAt, tileToScreen } from '../../src/render/iso'

const size = { w: 9, h: 7 }

describe('isometric mapping', () => {
  test('x runs to the lower right and y to the lower left', () => {
    expect(tileToScreen(0, 0)).toEqual({ x: 0, y: 0 })
    expect(tileToScreen(1, 0)).toEqual({ x: 16, y: 8 })
    expect(tileToScreen(0, 1)).toEqual({ x: -16, y: 8 })
  })
  test('the centre of every tile maps back to that tile', () => {
    for (let i = 0; i < size.w * size.h; i++) {
      const p = tileToScreen(i % size.w, Math.floor(i / size.w))
      for (const [dx, dy] of [[0, 7], [-12, 7], [12, 7], [0, 2], [0, 12]]) expect(tileAt(size, p.x + dx, p.y + dy)).toBe(i)
    }
  })
  test('points outside the room give no tile', () => {
    expect(tileAt(size, 0, -5)).toBe(-1)
    expect(tileAt(size, 500, 50)).toBe(-1)
  })
  test('zoom is a whole number, so pixels stay square', () => {
    expect(pickZoom({ w: 9, h: 8 }, 1200, 900)).toBe(4)
    expect(pickZoom({ w: 14, h: 9 }, 100, 100)).toBe(1)
    const b = boardBounds(size)
    expect(b.width).toBe((size.w + size.h) * 16)
  })
})
