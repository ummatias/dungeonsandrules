import type { Room } from './evaluate'
import { turned } from './grid'
import type { Dir, Turn } from './types'

/**
 * Follows a ray that some tiles turn by 90 degrees (R36, R52, R68). Each turning tile acts once per direction, so a
 * loop ends as soon as the ray would repeat itself.
 */
export function trace(from: number, start: Dir, turnAt: (tile: number) => Turn | undefined, line: (from: number, dir: Dir) => number[]): number[] {
  const path: number[] = []
  const seen = new Set<string>()
  let at = from
  let dir = start
  while (!seen.has(`${at}${dir}`)) {
    seen.add(`${at}${dir}`)
    const ahead = line(at, dir)
    const bend = ahead.findIndex((t) => turnAt(t) !== undefined)
    if (bend < 0) return [...path, ...ahead]
    path.push(...ahead.slice(0, bend + 1))
    at = ahead[bend]
    dir = turned(dir, turnAt(at)!)
  }
  return path
}

/** Reflective floor turns light and gazes alike. */
export function floorTurn(room: Room, tile: number): Turn | undefined {
  const t = room.core.terrain[tile]
  return t === 'reflect_cw' ? 'cw' : t === 'reflect_ccw' ? 'ccw' : undefined
}
