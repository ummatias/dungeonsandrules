import { FLOORS, GENERATOR_VERSION } from '../grid/generate'
import { worldOf, type RunState } from './run'

export type Store = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>
export type Loaded = { readonly status: 'found'; readonly run: RunState } | { readonly status: 'none' | 'unreadable' | 'outdated' }

const KEY = 'rulesanddungeons.grid'

/** Returns false when the browser refuses to store data. */
export function saveRun(store: Store, run: RunState): boolean {
  try {
    store.setItem(KEY, JSON.stringify(run))
    return true
  } catch {
    return false
  }
}

export function loadRun(store: Store): Loaded {
  try {
    const text = store.getItem(KEY)
    if (text === null) return { status: 'none' }
    const run = JSON.parse(text) as RunState
    if (run.version !== GENERATOR_VERSION) return { status: 'outdated' }
    const whole = typeof run.seed === 'string' && run.floor >= 0 && run.floor < FLOORS.length && run.grids.length === FLOORS.length
      && Array.isArray(run.walked) && Array.isArray(run.earlier) && Array.isArray(run.results) && run.marks && run.found && run.phase
    if (!whole) return { status: 'unreadable' }
    if (run.grids[run.floor]) worldOf(run) // Throws when the steps do not fit the page.
    return { status: 'found', run }
  } catch {
    return { status: 'unreadable' }
  }
}

/** Reads a setting. Browsers can refuse storage altogether. */
export function recall(store: Pick<Store, 'getItem'>, key: string): string | null {
  try {
    return store.getItem(key)
  } catch {
    return null
  }
}
export function remember(store: Pick<Store, 'setItem'>, key: string, value: string): void {
  try {
    store.setItem(key, value)
  } catch {
    // The choice then lasts until the page closes.
  }
}
