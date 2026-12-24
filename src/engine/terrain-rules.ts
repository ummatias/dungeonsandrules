import { litBy, type Room } from './evaluate'
import { orth } from './grid'

/** Hazards from the ground itself. No creature effect can cancel these. */
export function terrainRules(room: Room): void {
  const { core } = room
  const frozen = new Set(core.timers.filter((t) => t.kind === 'frozen').map((t) => t.at))
  const wisp = room.roles.find((r) => r.kind === 'wisp')

  core.terrain.forEach((t, i) => {
    if (t === 'lava' && !frozen.has(i)) {
      room.hazard(i, 'R45', 'terrain', [i], 'Lava kills on contact.')
      for (const n of orth(core, i)) {
        const activeLava = core.terrain[n] === 'lava' && !frozen.has(n)
        if (core.terrain[n] !== 'wall' && !activeLava) room.hazard(n, 'R45', 'terrain', [i], 'The heat of the Lava kills on the four tiles beside it.')
      }
    }
    if (t === 'spikes') room.hazard(i, 'R55', 'terrain', [i], 'The Spikes are raised.')
    if (t === 'shadow' && wisp) {
      const cause = { rule: 'R17' as const, category: 'terrain' as const, sources: [wisp.creature.id], from: [wisp.creature.at], text: 'The Wisp makes every unlit Shadow deadly.' }
      if (room.tiles[i].lit) room.tiles[i].countered.push({ cause, rule: 'R29', text: 'Torchlight makes this Shadow safe.', from: litBy(room, i) })
      else room.tiles[i].deadly.push(cause)
    }
  })
}
