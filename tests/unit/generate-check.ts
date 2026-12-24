import { expect } from 'vitest'
import { evaluate } from '../../src/engine/evaluate'
import { orth } from '../../src/engine/grid'
import { content } from '../../src/grid/content'
import { FLOORS, generateGrid, proves, WIDTH } from '../../src/grid/generate'
import { settle } from '../../src/grid/page'

/** Everything a page promises, checked on freshly drawn pages. */
export function checkPages(floor: number, seeds: readonly number[]): void {
  for (const seed of seeds) {
    const { page, route } = generateGrid(`check-${seed}`, floor)
    const at = `seed check-${seed}, floor ${floor + 1}`
    expect(page.cells.length, at).toBe(WIDTH * FLOORS[floor].h)
    expect(page.cells.filter((k) => k === 'start' || k === 'exit').length, at).toBe(2)
    expect(page.cells.every((k) => content(k).floor <= floor), at).toBe(true)
    expect(proves(page, route), at).toBe(true)

    // Walking only over cells that look safe must never lead out.
    const { tiles } = evaluate(settle(page).world.core)
    const seen = new Set([route[0]])
    for (const i of seen) for (const n of orth(page, i)) if (content(page.cells[n]).looks === 'safe' && !tiles[n].deadly.length && !tiles[n].blocked.length) seen.add(n)
    expect(seen.has(page.cells.indexOf('exit')), at).toBe(false)
    // And there must be believable traps.
    expect(page.cells.filter((k, i) => content(k).looks === 'safe' && tiles[i].deadly.length).length, at).toBeGreaterThan(5)
  }
}
