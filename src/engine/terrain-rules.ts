import { blocksMovement, footprint, isSolidFixture, litBy, type Room } from './evaluate'
import { orth } from './grid'
import type { Core } from './types'

/** Hazards from the ground itself. No creature effect can cancel these. */
export function terrainRules(room: Room): void {
  const { core } = room
  const frozen = new Set(core.timers.filter((t) => t.kind === 'frozen').map((t) => t.at))
  const wisp = room.roles.find((r) => r.kind === 'wisp')

  for (const i of core.gas) room.hazard(i, 'R53', 'gas', [i], 'Poison Gas fills this tile.')
  spreadPower(room)

  core.terrain.forEach((t, i) => {
    if (t === 'lava' && !frozen.has(i)) {
      room.hazard(i, 'R45', 'terrain', [i], 'Lava kills on contact.')
      for (const n of orth(core, i)) {
        const activeLava = core.terrain[n] === 'lava' && !frozen.has(n)
        if (core.terrain[n] !== 'wall' && !activeLava) room.hazard(n, 'R45', 'terrain', [i], 'The heat of the Lava kills on the four tiles beside it.')
      }
    }
    if (t === 'pit') room.hazard(i, 'R56', 'terrain', [i], 'You would fall into the Pit.')
    if (t === 'swamp') room.hazard(i, 'R78', 'terrain', [i], 'The Swamp swallows anyone who steps in.')
    if (t === 'burning') room.hazard(i, 'R54', 'terrain', [i], 'The floor here is on fire.')
    if (t === 'spikes') room.hazard(i, 'R55', 'terrain', [i], 'The Spikes are raised.')
    if (t === 'shadow' && wisp) {
      const cause = { rule: 'R17' as const, category: 'terrain' as const, sources: [wisp.creature.id], from: [wisp.creature.at], text: 'The Wisp makes every unlit Shadow deadly.' }
      if (room.lit[i]) room.tile(i).countered.push({ cause, rule: 'R29', text: 'Torchlight makes this Shadow safe.', from: litBy(room, i) })
      else room.tile(i).deadly.push(cause)
    }
  })
}

/** R48 to R50. Power runs from each working Generator through touching water and electric floor. */
function spreadPower(room: Room): void {
  const { core } = room
  const reached = new Set<number>()
  for (const generator of room.fixtures) {
    if (generator.kind !== 'generator' || !generator.on) continue
    const network = [generator.at]
    for (let k = 0; k < network.length; k++) {
      for (const n of orth(core, network[k])) {
        if (reached.has(n) || (core.terrain[n] !== 'electric' && core.terrain[n] !== 'water')) continue
        reached.add(n)
        network.push(n)
        if (core.terrain[n] === 'electric') room.hazard(n, 'R49', 'electric', [generator.at], 'The Generator powers this floor.', [generator.id])
      }
    }
  }
}

const spreads = new WeakMap<Core, readonly number[]>()

/** R53. Where gas will be after the next turn: one tile further over passable ground without a creature. */
export function nextGas(core: Core): readonly number[] {
  if (!core.gas.length) return core.gas
  let result = spreads.get(core)
  if (!result) {
    const stops = new Set(core.entities.flatMap((e) => (e.type === 'creature' || (e.type === 'fixture' && isSolidFixture(e)) ? footprint(core, e) : [])))
    const gas = new Set(core.gas)
    for (const i of core.gas) for (const n of orth(core, i)) if (!stops.has(n) && !blocksMovement(core.terrain[n])) gas.add(n)
    spreads.set(core, (result = gas.size === core.gas.length ? core.gas : [...gas]))
  }
  return result
}
