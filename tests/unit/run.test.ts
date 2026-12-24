import { keepRoom, upcoming } from '../../src/run/run'
import { generateRoom } from '../../src/gen/room'
import { describe, expect, test } from 'vitest'
import { step } from '../../src/engine/step'
import type { World } from '../../src/engine/types'
import { choices, choose, enterRoom, FLOORS, floorOf, haul, newRun, recordAction, restartRoom, roomOf, type RunState } from '../../src/run/run'

const play = (run: RunState): RunState => {
  let world = run.room!.world
  let cur = run
  for (const action of roomOf(run).solution) {
    const r = step(world, action)
    if (!r.ok) throw new Error(r.reason)
    world = r.world
    cur = recordAction(cur, world)
  }
  return cur
}
const clearNext = (run: RunState): RunState => {
  let cur = play(enterRoom(run, choices(run)[0]))
  if (cur.phase === 'reward') cur = choose(cur, cur.offer[0] ?? null)
  return cur
}

describe('run', () => {
  test('starts at the entrance with nothing carried', () => {
    const run = newRun('abc')
    expect(run).toMatchObject({ phase: 'map', floor: 0, inventory: {}, cleared: [] })
    expect(choices(run)).toEqual([0])
  })
  test('only rooms connected to the last one can be entered', () => {
    const run = clearNext(newRun('abc'))
    expect(choices(run)).toEqual(floorOf(run).rooms[0].next)
    expect(() => enterRoom(run, 0)).toThrow()
  })
  test('clearing a room leads to its reward, then back to the map', () => {
    const cleared = play(enterRoom(newRun('abc'), 0))
    expect(cleared.phase).toBe('reward')
    const after = choose(cleared, cleared.offer[0] ?? null)
    expect(after.phase).toBe('map')
    expect(after.cleared).toEqual([0])
  })
  test('refuses a reward that was not offered', () => {
    const cleared = play(enterRoom(newRun('abc'), 0))
    expect(() => choose(cleared, 'mask')).toThrow()
  })
  test('unused tools are carried into the next room', () => {
    const run = { ...clearNext(newRun('abc')), inventory: { molotov: 2 } }
    expect(enterRoom(run, choices(run)[0]).room!.world.inventory).toMatchObject({ molotov: 2 })
  })
  test('death ends the run and keeps the cause', () => {
    const run = enterRoom(newRun('abc'), 0)
    const dead: World = { ...run.room!.world, status: 'dead', death: { tile: 3, action: { type: 'wait' }, causes: [] } }
    const over = recordAction(run, dead)
    expect(over.phase).toBe('dead')
    expect(choices(over)).toEqual([])
  })
  test('a restart restores the entry state and forfeits the reward', () => {
    const run = enterRoom({ ...newRun('abc'), inventory: { frost: 1 } }, 0)
    const spent = recordAction(run, { ...run.room!.world, inventory: { gold: 9 } })
    const again = restartRoom(spent)
    expect(again.room!.world).toEqual(run.room!.world)
    const cleared = play(again)
    expect(cleared.offer).toEqual([])
    expect(cleared.phase).toBe('reward')
  })
})

describe('difficulty between rooms', () => {
  test('two clean clears raise it, a restart lowers it', () => {
    let run = clearNext(newRun('abc'))
    expect(run.adjust).toBe(0)
    run = clearNext(run)
    expect(run.adjust).toBe(1)
    const entered = enterRoom(run, choices(run)[0])
    run = play(restartRoom(entered))
    expect(run.adjust).toBe(0)
  })
  test('never changes the room being played', () => {
    const run = enterRoom(newRun('abc'), 0)
    expect(restartRoom(run).room!.tier).toBe(run.room!.tier)
  })
})

test('a whole run can be won, floor by floor, using only what each room offers', () => {
  let run = newRun('full-run')
  const floors = new Set<number>()
  for (let guard = 0; run.phase !== 'won' && guard < 60; guard++) {
    floors.add(run.floor)
    run = clearNext(run)
  }
  expect(run.phase).toBe('won')
  expect(floors.size).toBe(FLOORS)
  expect(haul(run.inventory)).toBeGreaterThan(0)
})

test('a room built ahead of time is the one that gets entered', () => {
  const run = newRun('ahead')
  const [request] = upcoming(run)
  const built = generateRoom(request)
  keepRoom(request, built)
  expect(upcoming(run)).toEqual([])
  expect(roomOf(enterRoom(run, 0))).toBe(built)
})
