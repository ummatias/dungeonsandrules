import { next, xOf, yOf } from '../engine/grid'

export interface Point { readonly x: number; readonly y: number }
interface Size { readonly w: number; readonly h: number }

/** Half a floor tile, in art pixels. */
export const HALF_W = 24
export const HALF_H = 12
/** How far Walls stand above the floor. */
export const RISE = 11
/** Room for the numbers beside the page, for tall creatures behind it and for its thickness in front. */
const MARGIN = { side: 46, top: 40, bottom: 30 }

/** The point under grid position (x, y), which may lie between cells or beside the page. */
export const gridPoint = (x: number, y: number): Point => ({ x: (x - y) * HALF_W, y: (x + y) * HALF_H + HALF_H })
/** The middle of a tile. */
export const floorPoint = (page: Size, tile: number): Point => gridPoint(xOf(page, tile), yOf(page, tile))

/** The floor tile at a point, or -1. What stands on the tiles does not matter. */
export function tileAt(page: Size, { x, y }: Point): number {
  const col = Math.floor((x / HALF_W + y / HALF_H) / 2)
  const row = Math.floor((y / HALF_H - x / HALF_W) / 2)
  return col < 0 || row < 0 || col >= page.w || row >= page.h ? -1 : row * page.w + col
}

export function bounds({ w, h }: Size): { left: number; right: number; top: number; bottom: number } {
  return { left: -h * HALF_W - MARGIN.side, right: w * HALF_W + MARGIN.side, top: -MARGIN.top, bottom: (w + h) * HALF_H + MARGIN.bottom }
}

/** Keeps the middle of the view where it shows no more emptiness than needed. */
export function limit(page: Size, view: Point, want: Point): Point {
  const { left, right, top, bottom } = bounds(page)
  const clamp = (v: number, from: number, to: number, room: number): number =>
    (to - from <= room ? (from + to) / 2 : Math.min(to - room / 2, Math.max(from + room / 2, v)))
  return { x: clamp(want.x, left, right, view.x), y: clamp(want.y, top, bottom, view.y) }
}

export interface Arrow {
  readonly tile: number
  /** The arrow key that steps there. */
  readonly key: string
}
const KEYS = ['↑', '→', '↓', '←'] as const

/** Which key leads to which cell. It depends on places and Walls only, so it gives nothing away. */
export function arrows(page: Size, player: number, isWall: (tile: number) => boolean): Arrow[] {
  return (['N', 'E', 'S', 'W'] as const).flatMap((dir, i) => {
    const tile = next(page, player, dir)
    return tile < 0 || isWall(tile) ? [] : [{ tile, key: KEYS[i] }]
  })
}
