import { expect, test } from 'vitest'
import { evaluate } from '../../src/engine/evaluate'
import { step } from '../../src/engine/step'
import type { World } from '../../src/engine/types'
import { generateRoom, type Archetype, type GeneratedRoom } from '../../src/gen/room'

const SEEDS = 500

function check(room: GeneratedRoom): void {
  const { world } = room
  expect(evaluate(world.core).tiles[world.player].deadly).toEqual([])
  expect(world.inventory).toEqual({})
  let cur: World = world
  for (const action of room.solution) {
    const r = step(cur, action)
    if (!r.ok) throw new Error(r.reason)
    cur = r.world
  }
  expect(cur.status).toBe('won')
  expect(world.core.w + world.core.h).toBeLessThanOrEqual(23)
}

/** Checks part `part` of `parts` of the 500 seeds. Slow archetypes are split over files so they run in parallel. */
export function everySeedIsWinnable(archetypes: readonly Archetype[], part = 1, parts = 1): void {
  const seeds = Array.from({ length: SEEDS }, (_, i) => i).filter((i) => i % parts === part - 1)
  test.each(archetypes)(`%s: ${seeds.length} of ${SEEDS} seeds are winnable from a safe entrance`, (archetype) => {
    let fallbacks = 0
    for (const i of seeds) {
      const room = generateRoom({ seed: `s${i}`, archetype, tier: 1 + (i % 6), floor: i % 3 })
      check(room)
      if (room.fallback) fallbacks++
    }
    expect(fallbacks / seeds.length).toBeLessThan(0.01)
  })
}
