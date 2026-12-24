import type { Core, Dir } from './types'

type Size = Pick<Core, 'w' | 'h'>

export const DIRS: readonly Dir[] = ['N', 'E', 'S', 'W']
export const OPPOSITE: Readonly<Record<Dir, Dir>> = { N: 'S', S: 'N', E: 'W', W: 'E' }
const DELTA: Readonly<Record<Dir, readonly [number, number]>> = { N: [0, -1], E: [1, 0], S: [0, 1], W: [-1, 0] }

export const xOf = (s: Size, i: number): number => i % s.w
export const yOf = (s: Size, i: number): number => Math.floor(i / s.w)
export const at = (s: Size, x: number, y: number): number =>
  x < 0 || y < 0 || x >= s.w || y >= s.h ? -1 : y * s.w + x

/** The neighbouring tile, or -1 past the room edge. */
export function next(s: Size, i: number, dir: Dir): number {
  const [dx, dy] = DELTA[dir]
  return at(s, xOf(s, i) + dx, yOf(s, i) + dy)
}

/** Orthogonal neighbours in north, east, south, west order. */
export function orth(s: Size, i: number): number[] {
  return DIRS.map((d) => next(s, i, d)).filter((n) => n >= 0)
}

/** Every tile within Chebyshev distance `r`, centre included. */
export function square(s: Size, i: number, r: number): number[] {
  const out: number[] = []
  const cx = xOf(s, i)
  const cy = yOf(s, i)
  for (let y = cy - r; y <= cy + r; y++) {
    for (let x = cx - r; x <= cx + r; x++) {
      const n = at(s, x, y)
      if (n >= 0) out.push(n)
    }
  }
  return out
}

export const around = (s: Size, i: number): number[] => square(s, i, 1).filter((n) => n !== i)

export const chebyshev = (s: Size, a: number, b: number): number =>
  Math.max(Math.abs(xOf(s, a) - xOf(s, b)), Math.abs(yOf(s, a) - yOf(s, b)))

export function turned(dir: Dir, turn: 'cw' | 'ccw'): Dir {
  return DIRS[(DIRS.indexOf(dir) + (turn === 'cw' ? 1 : 3)) % 4]
}

/** Groups of orthogonally connected tiles, in a stable order. */
export function components(s: Size, tiles: Iterable<number>): number[][] {
  const left = new Set(tiles)
  const groups: number[][] = []
  for (const start of [...left].sort((a, b) => a - b)) {
    if (!left.delete(start)) continue
    const group = [start]
    for (let k = 0; k < group.length; k++) {
      for (const n of orth(s, group[k])) if (left.delete(n)) group.push(n)
    }
    groups.push(group)
  }
  return groups
}
