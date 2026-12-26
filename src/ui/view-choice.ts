import { recall, remember, type Store } from '../run/storage'

export type View = 'iso' | 'flat'

const KEY = 'rulesanddungeons.view'
/** The screens that get the narrow layout in styles.css. */
const NARROW = '(max-width: 760px), (max-width: 1000px) and (orientation: portrait)'

export const isNarrow = (): boolean => matchMedia(NARROW).matches

/** The player's last choice, or what suits the screen. */
export function firstView(store: Pick<Store, 'getItem'>, narrow: boolean): View {
  const chosen = recall(store, KEY)
  return chosen === 'iso' || chosen === 'flat' ? chosen : narrow ? 'flat' : 'iso'
}
export const chooseView = (store: Pick<Store, 'setItem'>, view: View): void => remember(store, KEY, view)
