import { expect, test } from 'vitest'
import { chooseView, firstView } from '../../src/ui/view-choice'

function store(start: Record<string, string> = {}) {
  const data = { ...start }
  return { getItem: (k: string) => data[k] ?? null, setItem: (k: string, v: string) => { data[k] = v }, removeItem: (k: string) => { delete data[k] } }
}
const blocked = { getItem: () => { throw new Error('blocked') }, setItem: () => { throw new Error('blocked') }, removeItem: () => { throw new Error('blocked') } }

test('computers start in isometric and phones in flat', () => {
  expect(firstView(store(), false)).toBe('iso')
  expect(firstView(store(), true)).toBe('flat')
})
test("the player's own choice wins on every screen", () => {
  const s = store()
  chooseView(s, 'flat')
  expect([firstView(s, false), firstView(s, true)]).toEqual(['flat', 'flat'])
  chooseView(s, 'iso')
  expect([firstView(s, false), firstView(s, true)]).toEqual(['iso', 'iso'])
})
test('an unreadable choice or blocked storage falls back to the default', () => {
  expect(firstView(store({ 'rulesanddungeons.view': 'sideways' }), true)).toBe('flat')
  expect(firstView(blocked, false)).toBe('iso')
  expect(() => chooseView(blocked, 'flat')).not.toThrow()
})
