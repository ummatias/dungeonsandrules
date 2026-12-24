import type { RuleId } from './types'

/** Short rule names, numbered as in section 5 of the design document. */
const TITLES: Readonly<Record<string, string>> = {
  R01: 'Deadly creature', R02: 'Rat swarm', R03: 'Wolf pack', R04: 'Split pack', R05: 'Mimicry', R06: 'Mimic chain',
  R07: 'Wraith aura and Mage', R08: 'Mage and Scroll', R09: 'Orcs against Dwarves', R10: 'Vampire infection', R11: 'Crushed between Giants',
  R12: 'Oracle', R13: 'Reaper aura', R14: 'Titan band', R15: 'Chuck', R16: 'Gargoyle', R17: 'Wisp and Shadow', R18: 'Ooze slime',
  R19: 'Banshee', R20: 'Crystal Golem', R21: "Medusa's gaze", R22: 'Mirror and Medusa', R23: 'Troll regeneration', R24: 'Spider web', R25: 'Snake poison',
  R26: 'Gold and Thief', R27: 'Gem and Thief', R28: 'Torchlight', R29: 'Torch and Shadow', R30: 'Torch and Wraith', R31: 'Bow', R33: 'Mask',
  R34: 'Molotov', R35: 'Resonance Bell', R36: 'Prism', R37: 'Hourglass', R38: 'Frost Bomb', R39: 'Mirror Shield', R40: 'Anchor Charm',
  R41: 'Acid Flask', R42: 'Rune of Exchange', R43: 'Mechanism', R44: 'Scroll and Mage', R45: 'Lava', R46: 'Walls', R47: 'Bridge and Boots',
  R48: 'Deep Water', R49: 'Electric Floor', R50: 'Conduction', R51: 'Pressure Plate', R52: 'Reflective Floor', R53: 'Poison Gas',
  R54: 'Fire', R55: 'Spikes', R56: 'Pit and Bridge',
  // Creatures whose rules the catalogue describes without giving them a number.
  R71: 'Mummy curse', R72: "Witch's curse", R73: 'Ogre reach', R74: 'Demon corruption', R75: 'Cyclops gaze', R76: 'Minotaur lanes', R77: 'Zombie horde',
  R78: 'Swamp',
}

export const ruleTitle = (id: RuleId): string => TITLES[id] ?? id
