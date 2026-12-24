import type { ParseOptions } from '../../src/engine/parse'

/** Map letters for the full catalogue. */
export const FULL: NonNullable<ParseOptions['legend']> = {
  U: { creature: 'mummy' }, H: { creature: 'witch' }, O: { creature: 'ogre' }, T: { creature: 'troll' }, d: { creature: 'demon' },
  C: { creature: 'cyclops' }, N: { creature: 'minotaur' }, S: { creature: 'spider' }, n: { creature: 'snake' }, Z: { creature: 'zombie' },
  o: { creature: 'orc' }, f: { creature: 'dwarf' }, V: { creature: 'vampire' }, G: { creature: 'giant' }, a: { creature: 'oracle' },
  R: { creature: 'reaper' }, I: { creature: 'titan', dir: 'S' }, c: { creature: 'chuck' }, y: { creature: 'gargoyle' }, i: { creature: 'wisp' },
  z: { creature: 'ooze' }, B: { creature: 'banshee' }, X: { creature: 'golem' }, h: { creature: 'thief' }, b: { creature: 'bandit' },
  u: { creature: 'cultist' }, e: { item: 'gem' }, p: { item: 'scroll' },
}

/** Letters for mechanisms and the rarer terrain. Kept apart because the alphabet runs out. */
export const GEAR: NonNullable<ParseOptions['legend']> = {
  P: { terrain: 'pit' }, S: { terrain: 'swamp' }, p: { terrain: 'planks' }, d: { terrain: 'drymoss' }, o: { terrain: 'moss' },
  '~': { terrain: 'water' }, e: { terrain: 'electric' }, x: { terrain: 'plate' }, '>': { terrain: 'exit' },
  ')': { terrain: 'reflect_cw' }, '(': { terrain: 'reflect_ccw' },
  G: { fixture: 'generator' }, b: { fixture: 'bell' }, c: { fixture: 'prism', turn: 'cw' }, a: { fixture: 'prism', turn: 'ccw' },
  C: { creature: 'cyclops' }, T: { creature: 'troll' }, i: { creature: 'wisp' }, n: { creature: 'snake' }, R: { creature: 'reaper' },
  E: { creature: 'demon' }, H: { creature: 'witch' }, X: { creature: 'golem' }, z: { creature: 'spider' }, u: { creature: 'ooze' },
  B: { item: 'bow' },
}
