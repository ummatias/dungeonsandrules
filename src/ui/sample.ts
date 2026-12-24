import type { Page } from '../grid/page'

/** The small page on the title screen. Its route is tested like any other. */
export const SAMPLE: Page = {
  w: 5, h: 5,
  cells: [
    'start', 'goblin', 'moss', 'wall', 'wolf',
    'pit', 'wall', 'dwarf', 'orc', 'orc',
    'gold', 'thief', 'rubble', 'spikes', 'skeleton',
    'zombie', 'wall', 'planks', 'moss', 'wall',
    'pit', 'skeleton', 'wall', 'planks', 'exit',
  ],
}
export const SAMPLE_ROUTE: readonly number[] = [0, 1, 2, 7, 12, 17, 18, 23, 24]
