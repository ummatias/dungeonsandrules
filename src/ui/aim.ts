import { DIRS, next } from '../engine/grid'
import { step, TARGETED } from '../engine/step'
import type { Action, ItemKind, World } from '../engine/types'

/** Items the player points at the board. Boots are worn, but jumping still needs a direction. */
export const isAimed = (item: ItemKind): boolean => TARGETED.has(item) || item === 'boots'

/** The action for a chosen tile, or null when the Rune still needs its second creature. */
export function aimedAction(world: World, item: ItemKind, tile: number, first: number | null): Action | null {
  if (item === 'boots') {
    const dir = DIRS.find((d) => {
      const over = next(world.core, world.player, d)
      return over >= 0 && next(world.core, over, d) === tile
    })
    return dir ? { type: 'jump', dir } : { type: 'use', item, target: tile }
  }
  if (item !== 'rune') return { type: 'use', item, target: tile }
  return first === null ? null : { type: 'use', item, target: first, target2: tile }
}

/** Every tile worth pointing at. */
export function aimTargets(world: World, item: ItemKind, first: number | null): number[] {
  const works = (a: Action | null): boolean => a !== null && step(world, a).ok
  const tiles = world.core.terrain.map((_, i) => i)
  if (item !== 'rune') return tiles.filter((t) => works(aimedAction(world, item, t, null)))
  const creatures = world.core.entities.filter((e) => e.type === 'creature').map((e) => e.at).sort((a, b) => a - b)
  const partners = (a: number): number[] => creatures.filter((b) => b !== a && works(aimedAction(world, item, b, a)))
  return first === null ? creatures.filter((c) => partners(c).length > 0) : partners(first)
}
