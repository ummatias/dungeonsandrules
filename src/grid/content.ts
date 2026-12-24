import type { CreatureKind, FixtureKind, ItemKind, Terrain } from '../engine/types'

type Holds =
  | { readonly creature: CreatureKind }
  | { readonly item: ItemKind }
  | { readonly fixture: FixtureKind }
  | { readonly terrain: Terrain }

export interface Content {
  /** Short enough for a cell on a phone. */
  readonly name: string
  readonly rule: string
  readonly holds: Holds
  /** What a newcomer would guess from the name alone. The generator plays against this guess. */
  readonly looks: 'safe' | 'deadly' | 'wall'
  /** The first floor (0 to 2) it appears on. */
  readonly floor: number
  /** How often the generator reaches for it. */
  readonly weight: number
  /** The most one grid should hold, per 100 cells. */
  readonly most: number
}

const creature = (kind: CreatureKind, name: string, looks: Content['looks'], floor: number, weight: number, most: number, rule: string): Content =>
  ({ name, rule, holds: { creature: kind }, looks, floor, weight, most })
const item = (kind: ItemKind, name: string, floor: number, weight: number, most: number, rule: string): Content =>
  ({ name, rule, holds: { item: kind }, looks: 'safe', floor, weight, most })
const ground = (kind: Terrain, name: string, looks: Content['looks'], floor: number, weight: number, most: number, rule: string): Content =>
  ({ name, rule, holds: { terrain: kind }, looks, floor, weight, most })

/** Everything a cell can hold. The rule texts say what the engine does, in the words of a flat page. */
export const CONTENT = {
  start: ground('floor', 'Start', 'safe', 0, 0, 1, 'Where you begin.'),
  exit: ground('exit', 'Exit', 'safe', 0, 0, 1, 'Reach it to clear the floor.'),
  wall: ground('wall', 'Wall', 'wall', 0, 5, 9, 'You cannot enter it. It stops light, gazes and webs.'),

  rubble: ground('rubble', 'Rubble', 'safe', 0, 5, 7, 'Safe ground.'),
  moss: ground('moss', 'Moss', 'safe', 0, 5, 7, 'Safe ground.'),
  planks: ground('planks', 'Planks', 'safe', 0, 5, 7, 'Safe ground.'),
  spikes: ground('spikes', 'Spikes', 'deadly', 0, 3, 5, 'Deadly.'),
  pit: ground('pit', 'Pit', 'deadly', 0, 3, 5, 'Deadly.'),
  swamp: ground('swamp', 'Swamp', 'deadly', 1, 3, 4, 'Deadly.'),
  lava: ground('lava', 'Lava', 'deadly', 0, 2, 3, 'Deadly, and so are the 4 cells beside it, whatever they hold.'),
  shadow: ground('shadow', 'Shadow', 'safe', 1, 3, 5, 'Safe, unless a Wisp is on the page. Then every Shadow without torchlight is deadly.'),
  water: ground('water', 'Water', 'wall', 2, 1.5, 4, 'You cannot enter it, but power runs through it.'),
  electric: ground('electric', 'Electric', 'deadly', 2, 1.5, 3, 'Deadly while power reaches it from a Generator, through Water or other Electric cells that touch. Otherwise safe.'),

  goblin: creature('goblin', 'Goblin', 'safe', 0, 5, 7, 'Safe. It still counts as a creature.'),
  skeleton: creature('skeleton', 'Skeleton', 'deadly', 0, 4, 6, 'Deadly.'),
  rat: creature('rat', 'Rat', 'safe', 0, 4, 10, 'Safe while the page holds fewer than 10 Rats. From 10 on, every Rat is deadly.'),
  wolf: creature('wolf', 'Wolf', 'safe', 0, 5, 8, 'Safe alone. Wolves that share a side form a pack, and the whole pack is deadly.'),
  thief: creature('thief', 'Thief', 'safe', 0, 4, 5, 'Safe. Gold and Gems that share a side with a Thief are deadly.'),
  bandit: creature('bandit', 'Bandit', 'deadly', 1, 2, 3, 'Deadly.'),
  cultist: creature('cultist', 'Cultist', 'safe', 1, 4, 5, 'Safe, until a Vampire bites.'),
  zombie: creature('zombie', 'Zombie', 'deadly', 0, 3, 5, 'Deadly. Zombies that share a side form a horde, which also kills on every cell beside it that holds no creature.'),
  mummy: creature('mummy', 'Mummy', 'deadly', 0, 2, 3, 'Deadly, and so are the 4 cells beside it, unless they hold a creature.'),
  snake: creature('snake', 'Snake', 'deadly', 0, 2, 3, 'Deadly. Its poison kills on the 4 cells beside it, unless they hold a creature.'),
  orc: creature('orc', 'Orc', 'deadly', 0, 4, 7, 'Deadly. Where an Orc and a Dwarf share a side, their whole groups fight. The smaller group is destroyed, and its cells become safe. In a tie, both are.'),
  dwarf: creature('dwarf', 'Dwarf', 'deadly', 0, 4, 7, 'Deadly. Fights Orcs that share a side: see Orc.'),
  mage: creature('mage', 'Mage', 'safe', 1, 1, 0.6, 'Safe, and silences the aura of every Wraith on the page. A Scroll on one of the 8 cells around a Mage makes both of them deadly.'),
  wraith: creature('wraith', 'Wraith', 'deadly', 1, 2, 3, 'Deadly. Its aura kills on the 8 cells around it, unless they hold a creature. Torchlight clears the aura, cell by cell.'),
  giant: creature('giant', 'Giant', 'deadly', 1, 2, 3, 'Deadly. Two Giants in one row or column crush every creature between them, and those cells become safe. A Wall between them prevents it.'),
  vampire: creature('vampire', 'Vampire', 'deadly', 1, 2, 3, 'Deadly. Bandits, Thieves and Cultists that share a side with it become Vampires, one after another.'),
  spider: creature('spider', 'Spider', 'deadly', 1, 1.5, 2, 'Deadly. Its web bars the next 2 cells in all 4 directions, unless they hold a creature. A Wall stops the web.'),
  wisp: creature('wisp', 'Wisp', 'deadly', 1, 1.5, 1.5, 'Deadly, and so is every Shadow on the page without torchlight.'),
  ogre: creature('ogre', 'Ogre', 'deadly', 2, 1.5, 1.5, 'Deadly, and so are the 4 cells beside it, even if they hold a creature.'),
  demon: creature('demon', 'Demon', 'deadly', 2, 1.5, 1.5, 'Deadly, and so are the 8 cells around it, unless they hold a creature.'),
  reaper: creature('reaper', 'Reaper', 'deadly', 2, 1, 1, 'Deadly, and so is every cell within 2 of it, diagonals included. Walls do not help.'),
  oracle: creature('oracle', 'Oracle', 'safe', 2, 1, 1, 'Safe. With 4 or more deadly creatures on the 8 cells around it, no creature can hurt you on those cells.'),
  cyclops: creature('cyclops', 'Cyclops', 'deadly', 2, 1, 1, 'Deadly. Its gaze kills along its row and column until a Wall. A Mirror turns the gaze clockwise.'),
  medusa: creature('medusa', 'Medusa', 'deadly', 2, 1, 1, 'Deadly. Creatures in her row and column turn to stone, up to a Wall: they do nothing and bar the way. If a Mirror is in line with her, only she turns to stone, and her cell is safe.'),
  minotaur: creature('minotaur', 'Minotaur', 'deadly', 2, 1, 1, 'Deadly. It bars every cell in its row and column up to a Wall, unless the cell holds a creature.'),
  gargoyle: creature('gargoyle', 'Gargoyle', 'deadly', 2, 1, 1, 'Deadly, and so is every creature in its row and column up to a Wall.'),
  banshee: creature('banshee', 'Banshee', 'deadly', 2, 1.5, 1.5, 'Deadly, and so is every creature on the 8 cells around it.'),
  witch: creature('witch', 'Witch', 'deadly', 2, 1, 1.5, 'Deadly. She curses the nearest item in her row and column, up to a Wall. Stepping on it is deadly.'),
  mimic: creature('mimic', 'Mimic', 'deadly', 2, 1.5, 2, 'Acts as the nearest creature in its row or column, up to a Wall, powers included. Several equally near: all of them. Safe if it sees none.'),
  troll: creature('troll', 'Troll', 'deadly', 2, 1, 1, 'Deadly. A creature destroyed on one of the 4 cells beside it rises again.'),
  golem: creature('golem', 'Golem', 'deadly', 2, 0.7, 1, 'Deadly. Neither it nor any creature in its row and column, up to a Wall, can be silenced or calmed.'),

  gold: item('gold', 'Gold', 0, 4, 5, 'Safe, and worth 1. Not beside a Thief.'),
  gem: item('gem', 'Gem', 0, 2, 3, 'Safe, and worth 5. Not beside a Thief.'),
  scroll: item('scroll', 'Scroll', 1, 2.5, 3, 'Safe, and worth 2. Not on the 8 cells around a Mage.'),
  bow: item('bow', 'Bow', 1, 1, 1, 'Step on it and it silences every deadly creature exactly 5 cells away in your row and column. Its cell becomes safe. Walls do not matter.'),
  molotov: item('molotov', 'Molotov', 2, 1, 1, 'Step on it and it destroys every creature and item on the 8 cells around you. The ground stays as it is.'),
  antidote: item('antidote', 'Antidote', 2, 0.7, 1, "Step on it and Snakes' poison cannot hurt you on this page. The Snakes still can."),
  shield: item('shield', 'Shield', 2, 0.6, 1, "Step on it and it stops the next Cyclops' gaze or Witch's curse, once."),
  mask: item('mask', 'Mask', 2, 0.6, 1, 'Step on it and you can cross deadly creatures of one kind that share a side with each other.'),
  torch: { name: 'Torch', rule: 'Safe. It lights its row and column up to a Wall. You need not step on it.', holds: { fixture: 'torch' }, looks: 'safe', floor: 1, weight: 1.5, most: 2 },
  mirror: { name: 'Mirror', rule: 'Safe. It turns gazes: see Cyclops and Medusa.', holds: { fixture: 'mirror' }, looks: 'safe', floor: 2, weight: 1, most: 1 },
  generator: { name: 'Generator', rule: 'You cannot enter it. It powers Water and Electric cells that touch it.', holds: { fixture: 'generator' }, looks: 'wall', floor: 2, weight: 0.8, most: 1 },
} satisfies Record<string, Content>

export type Kind = keyof typeof CONTENT
export const KINDS = Object.keys(CONTENT) as Kind[]
export const content = (kind: Kind): Content => CONTENT[kind]
