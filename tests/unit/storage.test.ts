import { beforeEach, expect, test } from 'vitest'
import { enterRoom, newRun } from '../../src/run/run'
import { GENERATOR_VERSION } from '../../src/gen/room'
import { clearRun, loadRun, saveRun, type Store } from '../../src/run/storage'

let store: Store & { data: Map<string, string> }
beforeEach(() => {
  const data = new Map<string, string>()
  store = { data, getItem: (k) => data.get(k) ?? null, setItem: (k, v) => void data.set(k, v), removeItem: (k) => void data.delete(k) }
})

test('a run in the middle of a room survives saving and loading', () => {
  const run = enterRoom(newRun('abc'), 0)
  saveRun(store, run)
  expect(loadRun(store)).toEqual({ status: 'found', run: JSON.parse(JSON.stringify(run)) })
})
test('nothing saved, or a cleared save, loads as none', () => {
  expect(loadRun(store)).toEqual({ status: 'none' })
  saveRun(store, newRun('abc'))
  clearRun(store)
  expect(loadRun(store)).toEqual({ status: 'none' })
})
test('a damaged save is reported as unreadable instead of crashing', () => {
  saveRun(store, newRun('abc'))
  const [key] = store.data.keys()
  store.data.set(key, '{"half":')
  expect(loadRun(store)).toEqual({ status: 'unreadable' })
  store.data.set(key, JSON.stringify({ version: GENERATOR_VERSION }))
  expect(loadRun(store)).toEqual({ status: 'unreadable' })
})
test('a save from another generator version is reported as outdated', () => {
  saveRun(store, { ...newRun('abc'), version: -1 })
  expect(loadRun(store)).toEqual({ status: 'outdated' })
})
test('a browser that refuses storage does not break the game', () => {
  const broken: Store = { getItem: () => { throw new Error('denied') }, setItem: () => { throw new Error('denied') }, removeItem: () => { throw new Error('denied') } }
  expect(saveRun(broken, newRun('abc'))).toBe(false)
  expect(loadRun(broken)).toEqual({ status: 'none' })
})
