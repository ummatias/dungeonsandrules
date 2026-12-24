import { BALANCE } from './balance'
import { creatureName } from './catalog'
import type { Role, Room } from './evaluate'
import { around, components } from './grid'
import type { CreatureKind } from './types'

type CreatureRule = (room: Room, role: Role) => void

const deadlyTile: CreatureRule = (room, role) => {
  room.lethal(role, role.creature.at, 'R01', 'occupancy', `The ${creatureName(role.kind)} kills anyone who steps on it.`)
}

/** What each creature does on its own. Groups and room-wide counts are in `groupRules`. */
export const CREATURE_RULES: Partial<Record<CreatureKind, CreatureRule>> = {
  skeleton: deadlyTile,
  medusa: deadlyTile,
  wisp: deadlyTile,
  wraith: (room, role) => {
    deadlyTile(room, role)
    for (const i of around(room.core, role.creature.at)) {
      if (room.isEmptyFloor(i)) room.lethal(role, i, 'R07', 'aura', "The Wraith's aura kills on the eight tiles around it.")
    }
  },
  mage: (room, role) => {
    const { at } = role.creature
    const near = around(room.core, at)
    for (const scroll of room.core.entities) {
      if (scroll.type !== 'pickup' || scroll.kind !== 'scroll' || !near.includes(scroll.at)) continue
      const text = 'A Scroll within one tile of a Mage curses them both.'
      room.lethal(role, at, 'R08', 'curse', text)
      room.lethal(role, scroll.at, 'R08', 'curse', text)
    }
  },
}

/** Rules that need every creature of a kind at once. */
export function groupRules(room: Room): void {
  const rats = room.roles.filter((r) => r.kind === 'rat')
  if (rats.length >= BALANCE.ratThreshold) {
    const all = rats.map((r) => r.creature)
    for (const rat of rats) {
      room.lethal(rat, rat.creature.at, 'R02', 'occupancy', `${rats.length} Rats are in the room. From ${BALANCE.ratThreshold} on, every Rat is deadly.`, all)
    }
  }
  const wolves = room.roles.filter((r) => r.kind === 'wolf')
  for (const group of components(room.core, wolves.map((r) => r.creature.at))) {
    if (group.length < BALANCE.packSize) continue
    const pack = wolves.filter((r) => group.includes(r.creature.at))
    for (const wolf of pack) {
      room.lethal(wolf, wolf.creature.at, 'R03', 'occupancy', `${pack.length} Wolves stand side by side and form a pack.`, pack.map((r) => r.creature))
    }
  }
}
