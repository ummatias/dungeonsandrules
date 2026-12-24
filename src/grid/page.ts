import { createWorld } from '../engine/parse'
import { creaturePhase } from '../engine/turn-changes'
import type { Core, Entity, GameEvent, Terrain, World } from '../engine/types'
import { content, type Kind } from './content'

/** A printed page: what each cell shows. It never changes while the player walks it. */
export interface Page {
  readonly w: number
  readonly h: number
  readonly cells: readonly Kind[]
}

const SETTLE_ROUNDS = 12

/** What happened on a cell before the player's first step. */
export type Past = Extract<GameEvent, { type: 'destroy' | 'transform' | 'revive' }>

export interface Settled {
  readonly world: World
  readonly past: readonly Past[]
  /** False when the creatures would keep changing each other for ever. Such pages are never used. */
  readonly stable: boolean
}

export function toCore({ w, h, cells }: Page): Core {
  const terrain: Terrain[] = []
  const entities: Entity[] = []
  cells.forEach((kind, at) => {
    const { holds } = content(kind)
    const id = `${kind}-${at}`
    terrain.push('terrain' in holds ? holds.terrain : 'floor')
    if ('creature' in holds) entities.push({ type: 'creature', id, kind: holds.creature, at })
    else if ('item' in holds) entities.push({ type: 'pickup', id, kind: holds.item, at })
    else if ('fixture' in holds) entities.push({ type: 'fixture', id, kind: holds.fixture, at, on: true })
  })
  return { w, h, terrain, entities, timers: [], gas: [], cleared: [], corpses: [], plates: {} }
}

/** Lets bites, fights and crushing run until nothing changes. The player only ever meets the result. */
export function settle(page: Page): Settled {
  let core = toCore(page)
  const past: Past[] = []
  const start = page.cells.indexOf('start')
  for (let n = 0; n < SETTLE_ROUNDS; n++) {
    const change = creaturePhase(core, -1)
    if (change.core === core) return { world: createWorld(core, start), past, stable: true }
    core = change.core
    past.push(...(change.events as Past[]))
  }
  return { world: createWorld(core, start), past, stable: false }
}
