import { expect } from 'vitest'
import { step } from '../../src/engine/step'
import { choices, choose, enterRoom, newRun, recordAction, roomOf, type RunState } from '../../src/run/run'

/** Plays a whole run with each room's proven solution, taking a different path and reward each time. */
export function play(seed: string, pick: number): RunState {
  let run = newRun(seed)
  for (let guard = 0; run.phase !== 'won' && guard < 60; guard++) {
    const open = choices(run)
    run = enterRoom(run, open[pick % open.length])
    for (const action of roomOf(run).solution) {
      const r = step(run.room!.world, action)
      if (!r.ok) throw new Error(`${roomOf(run).title}: ${r.reason}`)
      run = recordAction(run, r.world)
    }
    expect(['reward', 'won']).toContain(run.phase)
    if (run.phase === 'reward') run = choose(run, run.offer.length ? run.offer[pick % run.offer.length] : null)
    run = JSON.parse(JSON.stringify(run)) as RunState // As if the page were closed and opened again.
  }
  return run
}
