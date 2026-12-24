import type { CreatureKind, FixtureKind, ItemKind, Terrain } from './types'

export interface Entry {
  readonly name: string
  readonly text: string
}

export const CREATURES: Partial<Record<CreatureKind, Entry>> = {
  skeleton: { name: 'Skeleton', text: 'Its tile is deadly.' },
  goblin: { name: 'Goblin', text: 'Harmless. You can step over it, but it still counts as a creature.' },
  wolf: { name: 'Wolf', text: 'Safe alone. Two or more Wolves side by side form a pack, and the whole pack is deadly.' },
  rat: { name: 'Rat', text: 'Safe while the room holds fewer than 10 Rats. From 10 on, every Rat is deadly.' },
  mage: { name: 'Mage', text: 'Safe, and silences every Wraith aura in the room. A Scroll within one tile makes the Mage and the Scroll deadly.' },
  wraith: { name: 'Wraith', text: 'Its tile and the eight around it are deadly. Torchlight clears the aura from lit tiles, and a Mage clears it everywhere.' },
  medusa: { name: 'Medusa', text: 'Her tile is deadly. She turns creatures in her row and column to stone. A Mirror in line turns her to stone instead.' },
  mimic: { name: 'Mimic', text: 'Acts as the nearest creature in its row or column. Harmless if it sees none.' },
  wisp: { name: 'Wisp', text: 'Its tile is deadly, and so is every unlit Shadow in the room.' },
}

export const FIXTURES: Partial<Record<FixtureKind, Entry>> = {
  torch: { name: 'Torch', text: 'Lights its row and column until a Wall.' },
  mirror: { name: 'Mirror', text: 'Turns a gaze back along its row and column.' },
  lever: { name: 'Lever', text: 'Switches everything it is linked to, all at once.' },
}

export const ITEMS: Partial<Record<ItemKind, Entry>> = {
  gold: { name: 'Gold', text: 'Adds to your haul.' },
  gem: { name: 'Gem', text: 'Adds to your haul. Worth more than Gold.' },
  scroll: { name: 'Scroll', text: 'Worth taking, but cursed while a Mage is within one tile.' },
  torch: { name: 'Torch', text: 'Place it on a floor tile next to you. It lights its row and column until a Wall.' },
  mirror: { name: 'Mirror', text: 'Place it on a floor tile next to you. It turns a gaze back along its row and column.' },
  molotov: { name: 'Molotov', text: 'Throw up to 3 tiles. Destroys creatures and loose items on the target and the 8 tiles around it.' },
  frost: { name: 'Frost Bomb', text: 'Throw up to 3 tiles. Freezes Lava on the target and the 8 tiles around it for 3 more actions.' },
}

export const TERRAIN: Partial<Record<Terrain, Entry>> = {
  floor: { name: 'Floor', text: 'Safe ground.' },
  wall: { name: 'Wall', text: 'Blocks movement, light and lines of sight.' },
  lava: { name: 'Lava', text: 'Deadly, and so are the four tiles beside it.' },
  spikes: { name: 'Spikes', text: 'Deadly while raised.' },
  spikes_off: { name: 'Lowered Spikes', text: 'Safe until they rise again.' },
  rubble: { name: 'Rubble', text: 'Safe ground.' },
  bridge: { name: 'Bridge', text: 'Safe to cross.' },
  shadow: { name: 'Shadow', text: 'Safe, unless a Wisp is in the room and the tile is unlit.' },
  door: { name: 'Closed Door', text: 'Blocks movement, light and lines of sight.' },
  door_open: { name: 'Open Door', text: 'Safe to pass.' },
  exit: { name: 'Exit', text: 'Reach it to clear the room.' },
}

export const creatureName = (k: CreatureKind): string => CREATURES[k]?.name ?? k
export const fixtureName = (k: FixtureKind): string => FIXTURES[k]?.name ?? k
export const itemName = (k: ItemKind): string => ITEMS[k]?.name ?? k
export const terrainName = (t: Terrain): string => TERRAIN[t]?.name ?? t
