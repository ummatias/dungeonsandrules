import { GENERATOR_VERSION } from '../gen/room'
import type { RunState } from './run'

export type Store = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>
export type Loaded = { readonly status: 'found'; readonly run: RunState } | { readonly status: 'none' | 'unreadable' | 'outdated' }

const KEY = 'rulesanddungeons.run'

/** Returns false when the browser refuses to store data. */
export function saveRun(store: Store, run: RunState): boolean {
  try {
    store.setItem(KEY, JSON.stringify(run))
    return true
  } catch {
    return false
  }
}

export function clearRun(store: Store): void {
  try {
    store.removeItem(KEY)
  } catch {
    // Nothing was stored in the first place.
  }
}

export function loadRun(store: Store): Loaded {
  let text: string | null
  try {
    text = store.getItem(KEY)
  } catch {
    return { status: 'none' }
  }
  if (text === null) return { status: 'none' }
  try {
    const run = JSON.parse(text) as Partial<RunState>
    if (run.version !== GENERATOR_VERSION) return { status: 'outdated' }
    const whole = typeof run.seed === 'string' && typeof run.floor === 'number' && Array.isArray(run.cleared) && run.stats && run.inventory && run.phase
    return whole ? { status: 'found', run: run as RunState } : { status: 'unreadable' }
  } catch {
    return { status: 'unreadable' }
  }
}
