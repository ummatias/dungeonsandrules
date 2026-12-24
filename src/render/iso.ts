export interface Size { readonly w: number; readonly h: number }

export const HALF_W = 16
export const HALF_H = 8
/** Room above the back corner for tall creatures, and below the front corner for the slab. */
const HEADROOM = 26
const FOOTROOM = 10
const MAX_ZOOM = 6

/** The top corner of a tile's diamond, in art pixels. */
export function tileToScreen(x: number, y: number): { x: number; y: number } {
  return { x: (x - y) * HALF_W, y: (x + y) * HALF_H }
}

/** The tile under a point in art pixels, or -1. */
export function tileAt(size: Size, sx: number, sy: number): number {
  const x = Math.floor((sx / HALF_W + sy / HALF_H) / 2)
  const y = Math.floor((sy / HALF_H - sx / HALF_W) / 2)
  return x < 0 || y < 0 || x >= size.w || y >= size.h ? -1 : y * size.w + x
}

/** The room's extent in art pixels, relative to tile (0, 0). */
export function boardBounds(size: Size): { left: number; top: number; width: number; height: number } {
  return {
    left: -size.h * HALF_W,
    top: -HEADROOM,
    width: (size.w + size.h) * HALF_W,
    height: (size.w + size.h) * HALF_H + HEADROOM + FOOTROOM,
  }
}

/** The largest whole-number zoom that fits, so pixels stay square. Sizes are in device pixels. */
export function pickZoom(size: Size, width: number, height: number): number {
  const b = boardBounds(size)
  return Math.max(1, Math.min(MAX_ZOOM, Math.floor(Math.min(width / b.width, height / b.height))))
}
