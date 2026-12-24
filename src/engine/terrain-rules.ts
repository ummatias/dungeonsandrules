import { blocksMovement, footprint, isSolidFixture, litBy, type Room } from './evaluate'
import { orth } from './grid'
import type { Core } from './types'

/** Hazards from the ground itself. No creature effect can cancel these. */
export function terrainRules(room: Room): void {
  const { core } = room
  const frozen = new Set(core.timers.filter((t) => t.kind === 'frozen').map((t) => t.at))
  const wisp = room.roles.find((r) => r.kind === 'wisp')

  for (const i of core.gas) room.hazard(i, 'R53', 'gas', [i], 'Gás venenoso enche esta célula.')
  spreadPower(room)

  core.terrain.forEach((t, i) => {
    if (t === 'lava' && !frozen.has(i)) {
      room.hazard(i, 'R45', 'terrain', [i], 'A Lava mata ao contato.')
      for (const n of orth(core, i)) {
        const activeLava = core.terrain[n] === 'lava' && !frozen.has(n)
        if (core.terrain[n] !== 'wall' && !activeLava) room.hazard(n, 'R45', 'terrain', [i], 'O calor da Lava mata nas 4 células ao lado dela.')
      }
    }
    if (t === 'pit') room.hazard(i, 'R56', 'terrain', [i], 'Aqui se cai no Fosso.')
    if (t === 'swamp') room.hazard(i, 'R78', 'terrain', [i], 'O Pântano engole quem pisa nele.')
    if (t === 'burning') room.hazard(i, 'R54', 'terrain', [i], 'O chão aqui está em chamas.')
    if (t === 'spikes') room.hazard(i, 'R55', 'terrain', [i], 'Os Espinhos estão erguidos.')
    if (t === 'shadow' && wisp) {
      const cause = { rule: 'R17' as const, category: 'terrain' as const, sources: [wisp.creature.id], from: [wisp.creature.at], text: 'O Fátuo torna mortal toda Sombra sem luz.' }
      if (room.lit[i]) room.tile(i).countered.push({ cause, rule: 'R29', text: 'A luz da Tocha torna esta Sombra segura.', from: litBy(room, i) })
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
        if (core.terrain[n] === 'electric') room.hazard(n, 'R49', 'electric', [generator.at], 'O Gerador dá energia a este piso.', [generator.id])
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
