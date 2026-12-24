import { readFileSync } from 'node:fs'
import { expect, test } from 'vitest'
import { CREATURES, FIXTURES, ITEMS, TERRAIN } from '../../src/engine/catalog'
import { ARCHETYPES } from '../../src/gen/room'

const atlas = JSON.parse(readFileSync('src/assets/atlas.json', 'utf8')) as { frames: Record<string, unknown> }
const has = (name: string): boolean => name in atlas.frames || `${name}_0` in atlas.frames

test.each([
  ['c_', Object.keys(CREATURES)], ['f_', Object.keys(FIXTURES)], ['i_', Object.keys(ITEMS)],
  ['t_', Object.keys(TERRAIN).filter((t) => !['floor', 'wall', 'door', 'door_open'].includes(t))],
  ['m_', [...ARCHETYPES]],
  ['', ['hero_front', 'hero_back', 'o_deadly', 'o_omen', 'o_omen_up', 'o_deadly_edge', 'o_blocked', 'o_safe', 'o_lit', 'o_hover', 'o_target', 't_frozen', 'f_lever_on']],
  ['', [0, 1, 2].flatMap((b) => [`t_floor_a${b}`, `t_floor_b${b}`, `t_floor_c${b}`, `t_wall${b}`, `t_door${b}`, `t_door_open${b}`])],
])('the atlas has every %s frame', (prefix, names) => {
  expect(names.filter((n) => !has(prefix + n))).toEqual([])
})
