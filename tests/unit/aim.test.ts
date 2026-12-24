import { expect, test } from 'vitest'
import { aimedAction, aimTargets } from '../../src/ui/aim'
import { room } from './helpers'
import { GEAR } from './legend'

test('Boots aim at landing tiles and become a jump', () => {
  const w = room('...\n.P.\n.@.', { legend: GEAR, inventory: { boots: 1 } })
  expect(aimTargets(w, 'boots', null)).toEqual([1])
  expect(aimedAction(w, 'boots', 1, null)).toEqual({ type: 'jump', dir: 'N' })
})

test('the Rune takes two picks', () => {
  const w = room('KKg@', { inventory: { rune: 1 } })
  expect(aimTargets(w, 'rune', null)).toEqual([0, 1, 2])
  expect(aimTargets(w, 'rune', 0)).toEqual([2])
  expect(aimedAction(w, 'rune', 0, null)).toBeNull()
  expect(aimedAction(w, 'rune', 2, 0)).toEqual({ type: 'use', item: 'rune', target: 0, target2: 2 })
})
