import { parseRoom, type ParseOptions } from '../engine/parse'
import { Draft } from './draft'
import type { Archetype } from './room'

export interface Encounter {
  readonly id: string
  readonly title: string
  readonly archetypes: readonly Archetype[]
  /** Floors it appears on. */
  readonly floors: readonly number[]
  /** False when a tool in the room is a temptation rather than a key. */
  readonly keysMatter: boolean
  readonly map: string
  readonly legend: NonNullable<ParseOptions['legend']>
}

export const ENCOUNTERS: readonly Encounter[] = [
  {
    // A. The Prism wastes the light until the lever turns it. The Gargoyle makes the short way past the Goblin deadly.
    id: 'wrong-light', title: 'Wrong Light', archetypes: ['puzzle', 'elite'], floors: [2], keysMatter: true,
    map: `
      T#..s....W
      ....s#....
      .l..s#g..G
      P...s.....
      ....s#....
      @...s#...>
      ....s#....`,
    legend: {
      T: { fixture: 'torch' }, P: { fixture: 'prism', turn: 'cw' }, W: { creature: 'wisp' }, G: { creature: 'gargoyle' },
      l: { fixture: 'lever', links: [{ type: 'entity', id: 'prism-1' }] },
    },
  },
  {
    // B. Ten Rats are one too many. The single Acid Flask must go to a Rat, not to the Ooze.
    id: 'plague', title: 'Plague', archetypes: ['puzzle', 'challenge'], floors: [0, 1], keysMatter: true,
    map: `
      .r..#r...
      ....#.O..
      .a..r.r..
      @...#...r
      ..r.#.r..
      r...#r..>
      ...r#....`,
    legend: { O: { creature: 'ooze' }, a: { item: 'acid' } },
  },
  {
    // C. Freeze the river, then use the Lever on the far bank before it thaws behind you.
    id: 'frozen-passage', title: 'Frozen Passage', archetypes: ['challenge', 'elite'], floors: [1, 2], keysMatter: true,
    map: `
      ....L...#...
      .f..L.l.#...
      ....L...D..>
      @...L...#...
      ....L.K.#.K.
      ..X.L.K.#...
      ....L...#...`,
    legend: {
      f: { item: 'frost' }, X: { creature: 'golem' },
      l: { fixture: 'lever', links: [{ type: 'terrain', at: 32, a: 'door', b: 'door_open' }] },
    },
  },
  {
    // D. Four deadly voices around the Oracle make the way safe. Destroying them brings the danger back.
    id: 'silent-choir', title: 'The Silent Choir', archetypes: ['challenge', 'elite'], floors: [2], keysMatter: false,
    map: `
      ....#.#...
      .f..#K#...
      ....#KB...
      @...KaK..>
      ....#^#...
      ....#.#...`,
    legend: { a: { creature: 'oracle' }, B: { creature: 'banshee' }, f: { item: 'molotov' } },
  },
  {
    // E. Medusa holds the Mimic in stone, and stone bars the way. Without her, the Mimic has nothing to copy.
    id: 'false-face', title: 'The False Face', archetypes: ['puzzle', 'elite'], floors: [1, 2], keysMatter: true,
    map: `
      ?..K#.....
      ....#.....
      .v..#.....
      ....?...M.
      @...#.....
      ....#.#..>
      ?...#.....`,
    legend: { v: { item: 'mirror' } },
  },
  {
    // Guardian 1. Wolves in the first gap, a stone Goblin in the second. Medusa holds them all.
    id: 'stone-queen', title: 'The Stone Queen', archetypes: ['boss'], floors: [0], keysMatter: true,
    map: `
      ....#...#...
      .f..#...#.K.
      ....#.r.#...
      ....ww..g.M.
      @...#...#...
      ..v.#.r.#...
      ....#...#.K>
      ....#...#...`,
    legend: { f: { item: 'molotov' }, v: { item: 'mirror' } },
  },
  {
    // Guardian 2. The Giants crush the Skeleton once the door opens, but the Troll raises it again until fire stops that.
    id: 'forge-press', title: 'The Forge Press', archetypes: ['boss'], floors: [1], keysMatter: true,
    map: `
      .....#...Q...
      .b...#...~...
      .....#.p.~...
      ..G.KD.G.~.d.
      ....T#...~...
      @....#...e..>
      ..l..#...~.d.
      .....#...~...`,
    legend: {
      G: { creature: 'giant' }, T: { creature: 'troll' }, d: { creature: 'dwarf' }, Q: { fixture: 'generator' }, b: { item: 'firebomb' },
      '~': { terrain: 'water' }, e: { terrain: 'electric' },
      l: { fixture: 'lever', links: [{ type: 'terrain', at: 44, a: 'door', b: 'door_open' }] },
      p: { fixture: 'lever', links: [{ type: 'entity', id: 'generator-1' }] },
    },
  },
  {
    // Guardian 3. The Titan bars the hall. Its lever lies in the Reaper's reach, and a last Skeleton must trade places.
    id: 'last-watch', title: 'The Last Watch', archetypes: ['boss'], floors: [2], keysMatter: true,
    map: `
      l........#...
      .........#...
      .R.......#.g.
      ....I....K...
      .........#...
      ..s......#...
      ....n....#..>
      @........#...`,
    legend: {
      R: { creature: 'reaper' }, I: { creature: 'titan', dir: 'E' }, s: { item: 'seal' }, n: { item: 'rune' },
      l: { fixture: 'lever', links: [{ type: 'entity', id: 'titan-1' }] },
    },
  },
]

/** The encounter as a draft, ready for treasure, extra hazards and turning. */
export function draftOf(e: Encounter): Draft {
  const { core, player } = parseRoom(e.map, { legend: e.legend })
  const d = new Draft(core.w, core.h)
  core.terrain.forEach((t, i) => { d.terrain[i] = t })
  d.entities.push(...core.entities)
  d.player = player
  core.terrain.forEach((t, i) => { if (t !== 'floor') d.reserved.add(i) })
  return d
}
