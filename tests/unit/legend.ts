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
