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
  mummy: { name: 'Mummy', text: 'Its tile is deadly, and so is empty floor on the four tiles beside it.' },
  witch: { name: 'Witch', text: 'Her tile is deadly. She curses the nearest item in her row and column, and taking it kills you.' },
  ogre: { name: 'Ogre', text: 'Its tile and the four beside it are deadly, even with something on them.' },
  troll: { name: 'Troll', text: 'Its tile is deadly. After each turn it raises one creature that was destroyed right beside it. Fire stops that.' },
  demon: { name: 'Demon', text: 'Its tile is deadly, and so is empty floor on the eight tiles around it.' },
  cyclops: { name: 'Cyclops', text: 'Its gaze kills along its whole row and column until a Wall. A Mirror turns the gaze clockwise.' },
  minotaur: { name: 'Minotaur', text: 'Its tile is deadly. It bars every empty tile it can see in its row and column.' },
  spider: { name: 'Spider', text: 'Its tile is deadly. Its web bars two tiles in each direction. Fire burns the web away.' },
  snake: { name: 'Snake', text: 'Its tile is deadly, and its poison kills on empty floor on the four tiles beside it.' },
  zombie: { name: 'Zombie', text: 'Its tile is deadly. Two or more side by side form a horde that also kills on empty floor beside it.' },
  orc: { name: 'Orc', text: 'Its tile is deadly. When Orcs and Dwarves touch, the smaller group is destroyed after your turn. A tie destroys both.' },
  dwarf: { name: 'Dwarf', text: 'Its tile is deadly. When Orcs and Dwarves touch, the smaller group is destroyed after your turn. A tie destroys both.' },
  vampire: { name: 'Vampire', text: 'Its tile is deadly. After each turn it turns Bandits, Thieves and Cultists beside it into Vampires.' },
  giant: { name: 'Giant', text: 'Its tile is deadly. Two Giants in line crush every creature between them after your turn, unless a Wall stands between.' },
  oracle: { name: 'Oracle', text: 'Safe. With four or more deadly creatures around it, no creature can hurt you on the eight tiles around it.' },
  reaper: { name: 'Reaper', text: 'Every tile within two of it is deadly, and Walls do not help.' },
  titan: { name: 'Titan', text: 'Stands on four tiles, all deadly. The three rows in front of it are deadly from wall to wall.' },
  chuck: { name: 'Chuck', text: 'Safe. While Chuck is here, no creature in the room can hurt you. Traps, terrain and cursed items still can.' },
  gargoyle: { name: 'Gargoyle', text: 'Its tile is deadly, and so is every creature it can see in its row and column.' },
  ooze: { name: 'Ooze', text: 'Its tile is deadly, and its slime kills on empty floor on the four tiles beside it.' },
  banshee: { name: 'Banshee', text: 'Its tile is deadly, and so is every creature on the eight tiles around it.' },
  golem: { name: 'Crystal Golem', text: 'Its tile is deadly. Neither it nor any creature it sees in its row and column can be silenced or calmed.' },
  thief: { name: 'Thief', text: 'Safe, but Gold and Gems right beside it are deadly to take.' },
  bandit: { name: 'Bandit', text: 'Its tile is deadly. A Vampire beside it turns it into another Vampire.' },
  cultist: { name: 'Cultist', text: 'Safe, until a Vampire beside it turns it into another Vampire.' },
}

export const FIXTURES: Partial<Record<FixtureKind, Entry>> = {
  torch: { name: 'Torch', text: 'Lights its row and column until a Wall.' },
  mirror: { name: 'Mirror', text: 'Turns a gaze back along its row and column.' },
  lever: { name: 'Lever', text: 'Switches everything it is linked to, all at once.' },
  bell: { name: 'Resonance Bell', text: 'Ring it once to silence every creature in its row and column until your next action ends. Walls stop the sound.' },
  prism: { name: 'Prism', text: 'Turns torchlight that hits it by a quarter turn.' },
  generator: { name: 'Generator', text: 'Sends power through water and electric floor that touch it, or touch each other. Electric floor kills while powered.' },
}

export const ITEMS: Partial<Record<ItemKind, Entry>> = {
  gold: { name: 'Gold', text: 'Adds to your haul.' },
  gem: { name: 'Gem', text: 'Adds to your haul. Worth more than Gold.' },
  scroll: { name: 'Scroll', text: 'Worth taking, but cursed while a Mage is within one tile.' },
  torch: { name: 'Torch', text: 'Place it on a floor tile next to you. It lights its row and column until a Wall.' },
  mirror: { name: 'Mirror', text: 'Place it on a floor tile next to you. It turns a gaze back along its row and column.' },
  molotov: { name: 'Molotov', text: 'Throw up to 3 tiles. Destroys creatures and loose items on the target and the 8 tiles around it.' },
  frost: { name: 'Frost Bomb', text: 'Throw up to 3 tiles. Freezes Lava on the target and the 8 tiles around it for 3 more actions.' },
  acid: { name: 'Acid Flask', text: 'Throw up to 3 tiles. Destroys one creature or mechanism, and nothing around it.' },
  antidote: { name: 'Antidote', text: "Drink it to walk through a Snake's poison in this room." },
  seal: { name: 'Reaper Seal', text: 'Use on a Reaper within 3 tiles. Only its own tile stays deadly.' },
  vial: { name: 'Cleansing Vial', text: 'Use on a Demon or a tile it corrupts, within 3 tiles. The corruption is gone, but the Demon still kills.' },
  firebomb: { name: 'Fire Bomb', text: "Throw up to 3 tiles. Burns webs, planks and dry moss in a 3x3 area, and ends a Troll's healing. Creatures survive." },
  smoke: { name: 'Smoke Bomb', text: "Drop it on or next to you. Creatures cannot see through a 3x3 cloud until your next action ends." },
  displacement: { name: 'Displacement Scroll', text: 'Jump at once to a safe, empty tile within 3 tiles, even through Walls.' },
  flare: { name: 'Emergency Flare', text: 'Lights your row and column until a Wall, for 3 more actions.' },
  shield: { name: 'Mirror Shield', text: "Stops one Cyclops' gaze or Witch's curse in every room. Lasts the whole run." },
  mask: { name: 'Mask', text: 'Walk over two or more identical deadly creatures that stand side by side. Lasts the whole run.' },
  boots: { name: 'Boots of the Bridge', text: 'Jump over exactly one deadly tile onto a safe one. Last the whole run.' },
  gloves: { name: 'Insulated Gloves', text: 'Electric floor cannot hurt you. They wear out when you leave the room.' },
  hourglass: { name: 'Hourglass', text: 'Holds gas, fire, ice and other timers still for this turn and the next.' },
  rune: { name: 'Rune of Exchange', text: 'Swaps two different creatures anywhere in the room. Great creatures resist it.' },
  bow: { name: 'Bow', text: 'Taking it silences every deadly creature exactly 5 tiles away in your row and column, even behind Walls.' },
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
  swamp: { name: 'Swamp', text: 'Deadly.' },
  pit: { name: 'Pit', text: 'Deadly, unless a Bridge covers it.' },
  moss: { name: 'Moss', text: 'Safe ground. Too damp to burn.' },
  drymoss: { name: 'Dry Moss', text: 'Safe, but fire catches on it.' },
  planks: { name: 'Planks', text: 'Safe, but fire catches on them.' },
  burning: { name: 'Fire', text: 'Deadly until it burns out.' },
  ash: { name: 'Ash', text: 'Safe ground.' },
  water: { name: 'Deep Water', text: 'You cannot cross it. It carries electricity.' },
  electric: { name: 'Electric Floor', text: 'Deadly while a working Generator is connected through water or other electric floor.' },
  reflect_cw: { name: 'Reflective Floor', text: 'Safe. Turns light and gazes a quarter turn clockwise.' },
  reflect_ccw: { name: 'Reflective Floor', text: 'Safe. Turns light and gazes a quarter turn counterclockwise.' },
  plate: { name: 'Pressure Plate', text: 'Stepping on it switches everything it is linked to.' },
}

export const creatureName = (k: CreatureKind): string => CREATURES[k]?.name ?? k
export const fixtureName = (k: FixtureKind): string => FIXTURES[k]?.name ?? k
export const itemName = (k: ItemKind): string => ITEMS[k]?.name ?? k
export const terrainName = (t: Terrain): string => TERRAIN[t]?.name ?? t
