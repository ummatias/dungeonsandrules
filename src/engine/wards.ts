import { evaluate } from './evaluate'
import { components } from './grid'
import type { Cause, Core, ItemKind, World } from './types'

export interface Ward {
  readonly cause: Cause
  readonly item: ItemKind
  readonly text: string
}
export interface Exposure {
  readonly deadly: readonly Cause[]
  /** Dangers the player's own gear holds off. */
  readonly warded: readonly Ward[]
}
type Bearer = Pick<World, 'core' | 'inventory' | 'antidote' | 'shieldUsed'>

const same = (a: Cause, b: Cause): boolean => a.rule === b.rule && a.sources.join() === b.sources.join()

/**
 * What would kill the player on a tile, after everything the player carries. `blocked` is a danger the Shield already
 * stopped during this very action, so it does not strike twice.
 */
export function exposure(bearer: Bearer, tile: number, blocked: Cause | null = null): Exposure {
  const { core, inventory } = bearer
  const all = evaluate(core).tiles[tile].deadly
  if (!all.length) return { deadly: all, warded: [] }
  const deadly: Cause[] = []
  const warded: Ward[] = []
  let shield = Boolean(inventory.shield) && !bearer.shieldUsed
  for (const cause of all) {
    if (cause.category === 'poison' && bearer.antidote) warded.push({ cause, item: 'antidote', text: 'The Antidote protects you in this room.' })
    else if (cause.category === 'electric' && inventory.gloves) warded.push({ cause, item: 'gloves', text: 'Your Insulated Gloves protect you.' })
    else if (cause.category === 'occupancy' && inventory.mask && inChain(core, tile)) warded.push({ cause, item: 'mask', text: 'Your Mask lets you pass along this chain of identical creatures.' })
    else if (blocked && same(cause, blocked)) warded.push({ cause, item: 'shield', text: 'Your Mirror Shield has just stopped this.' })
    else if (shield && (cause.category === 'line' || cause.rule === 'R72')) {
      shield = false
      warded.push({ cause, item: 'shield', text: 'Your Mirror Shield will stop this once in this room.' })
    } else deadly.push(cause)
  }
  return { deadly, warded }
}

/** R33. True when the creature here touches another of its kind. */
function inChain(core: Core, tile: number): boolean {
  const kind = core.entities.find((e) => e.type === 'creature' && e.at === tile)?.kind
  const alike = core.entities.filter((e) => e.type === 'creature' && e.kind === kind).map((e) => e.at)
  return components(core, alike).some((group) => group.length > 1 && group.includes(tile))
}
