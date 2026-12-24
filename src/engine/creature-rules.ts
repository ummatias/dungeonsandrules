import { BALANCE } from './balance'
import { creatureName, itemName } from './catalog'
import { footprint, type Role, type Room } from './evaluate'
import { around, at, components, DIRS, orth, square, turned, xOf, yOf } from './grid'
import type { CreatureKind, Dir, HazardCategory, Pickup, RuleId } from './types'

type CreatureRule = (room: Room, role: Role) => void

const deadlyTile: CreatureRule = (room, role) => {
  room.lethal(role, role.creature.at, 'R01', 'occupancy', `The ${creatureName(role.kind)} kills anyone who steps on it.`)
}

/** Deadly itself, and on empty floor on the four tiles beside it. */
function besideIt(rule: RuleId, category: HazardCategory, text: string): CreatureRule {
  return (room, role) => {
    deadlyTile(room, role)
    for (const i of room.emptyBeside(role.creature.at)) room.lethal(role, i, rule, category, text)
  }
}

/** A line of sight that every Mirror turns clockwise. It ends when it would repeat itself. */
function gaze(room: Room, from: number, start: Dir): number[] {
  const mirrors = new Set(room.fixtures.filter((f) => f.kind === 'mirror').map((f) => f.at))
  if (!mirrors.size) return room.sight(from, start)
  const path: number[] = []
  const seen = new Set<string>()
  let dir = start
  for (let i = from; !seen.has(`${i}${dir}`);) {
    seen.add(`${i}${dir}`)
    const ahead = room.sight(i, dir)
    const mirror = ahead.findIndex((t) => mirrors.has(t))
    if (mirror < 0) return [...path, ...ahead]
    path.push(...ahead.slice(0, mirror + 1))
    i = ahead[mirror]
    dir = turned(dir, 'cw')
  }
  return path
}

/** Whole rows (or columns) in front of the Titan. Walls do not stop it. */
function titanBand(room: Room, body: readonly number[], dir: Dir): number[] {
  const { core } = room
  const vertical = dir === 'N' || dir === 'S'
  const ahead = dir === 'S' || dir === 'E' ? 1 : -1
  const lines = body.map((i) => (vertical ? yOf(core, i) : xOf(core, i)))
  const front = ahead > 0 ? Math.max(...lines) : Math.min(...lines)
  const band: number[] = []
  for (let k = 1; k <= BALANCE.titanBandDepth; k++) {
    const line = front + ahead * k
    for (let n = 0; n < (vertical ? core.w : core.h); n++) {
      const i = vertical ? at(core, n, line) : at(core, line, n)
      if (i >= 0) band.push(i)
    }
  }
  return band
}

/** What each creature does on its own. Groups and room-wide counts are in `groupRules`. */
export const CREATURE_RULES: Partial<Record<CreatureKind, CreatureRule>> = {
  skeleton: deadlyTile,
  medusa: deadlyTile,
  wisp: deadlyTile,
  troll: deadlyTile,
  zombie: deadlyTile,
  orc: deadlyTile,
  dwarf: deadlyTile,
  vampire: deadlyTile,
  giant: deadlyTile,
  bandit: deadlyTile,
  golem: deadlyTile,
  mummy: besideIt('R71', 'aura', "The Mummy's curse kills on empty floor beside it."),
  ooze: besideIt('R18', 'aura', 'The Ooze covers empty floor beside it with deadly slime.'),
  snake: besideIt('R25', 'poison', "The Snake's poison kills on empty floor beside it."),
  ogre: (room, role) => {
    deadlyTile(room, role)
    for (const i of orth(room.core, role.creature.at)) room.lethal(role, i, 'R73', 'aura', 'The Ogre reaches all four tiles beside it.')
  },
  demon: (room, role) => {
    deadlyTile(room, role)
    for (const i of around(room.core, role.creature.at)) {
      if (room.isEmptyFloor(i)) room.lethal(role, i, 'R74', 'aura', 'The Demon corrupts empty floor on the eight tiles around it.')
    }
  },
  reaper: (room, role) => {
    deadlyTile(room, role)
    for (const i of square(room.core, role.creature.at, BALANCE.reaperRadius)) {
      if (i !== role.creature.at) room.lethal(role, i, 'R13', 'aura', `The Reaper kills on every tile within ${BALANCE.reaperRadius} of it.`)
    }
  },
  titan: (room, role) => {
    const body = footprint(room.core, role.creature)
    for (const i of body) room.lethal(role, i, 'R14', 'occupancy', 'The Titan stands here.')
    if (role.source.on === false) return
    for (const i of titanBand(room, body, role.source.dir ?? 'S')) {
      room.lethal(role, i, 'R14', 'line', `The Titan rules the ${BALANCE.titanBandDepth} rows in front of it, from wall to wall.`)
    }
  },
  witch: (room, role) => {
    deadlyTile(room, role)
    const pickups = room.core.entities.filter((e): e is Pickup => e.type === 'pickup')
    if (!pickups.length) return
    const seen = DIRS.flatMap((dir) => {
      const path = room.sight(role.creature.at, dir)
      const distance = path.findIndex((i) => pickups.some((p) => p.at === i))
      return distance < 0 ? [] : [{ distance, tile: path[distance] }]
    })
    const nearest = Math.min(...seen.map((s) => s.distance))
    for (const { distance, tile } of seen) {
      if (distance === nearest) room.lethal(role, tile, 'R72', 'curse', 'The Witch curses the nearest item in her row and column.')
    }
  },
  cyclops: (room, role) => {
    deadlyTile(room, role)
    for (const dir of DIRS) {
      const path = gaze(room, role.creature.at, dir)
      for (const i of path) room.lethal(role, i, 'R75', 'line', "The Cyclops' gaze kills along its row and column until a Wall.")
      if (path.length) room.beams.push({ kind: 'gaze', source: role.creature.id, path: [role.creature.at, ...path] })
    }
  },
  minotaur: (room, role) => {
    deadlyTile(room, role)
    for (const dir of DIRS) {
      for (const i of room.sight(role.creature.at, dir)) {
        if (room.isEmptyFloor(i)) room.block(i, 'R76', 'line', [role.creature.at], 'The Minotaur holds this lane. No one may enter while it can see the tile.', [role.creature.id])
      }
    }
  },
  spider: (room, role) => {
    deadlyTile(room, role)
    for (const dir of DIRS) {
      for (const i of room.sight(role.creature.at, dir).slice(0, BALANCE.webLength)) {
        if (room.core.cleared.includes(i)) break
        if (room.isEmptyFloor(i)) room.block(i, 'R24', 'line', [role.creature.at], "The Spider's web bars the way.", [role.creature.id])
      }
    }
  },
  thief: (room, role) => {
    for (const e of room.core.entities) {
      if (e.type !== 'pickup' || (e.kind !== 'gold' && e.kind !== 'gem') || !orth(room.core, role.creature.at).includes(e.at)) continue
      room.lethal(role, e.at, e.kind === 'gold' ? 'R26' : 'R27', 'item', `The Thief beside this ${itemName(e.kind)} kills anyone who takes it.`)
    }
  },
  gargoyle: (room, role) => {
    deadlyTile(room, role)
    for (const dir of DIRS) {
      for (const i of room.sight(role.creature.at, dir)) {
        const other = room.occupant.get(i)
        if (other && !room.petrified.has(other.id)) room.lethal(role, i, 'R16', 'amplify', `The Gargoyle sees the ${creatureName(other.kind)}, which makes its tile deadly.`)
      }
    }
  },
  banshee: (room, role) => {
    deadlyTile(room, role)
    for (const i of around(room.core, role.creature.at)) {
      const other = room.occupant.get(i)
      if (other && !room.petrified.has(other.id)) room.lethal(role, i, 'R19', 'amplify', `The Banshee's wail makes the ${creatureName(other.kind)} beside it deadly.`)
    }
  },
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
  const zombies = room.roles.filter((r) => r.kind === 'zombie')
  for (const group of components(room.core, zombies.map((r) => r.creature.at))) {
    if (group.length < BALANCE.hordeSize) continue
    for (const zombie of zombies.filter((r) => group.includes(r.creature.at))) {
      for (const i of room.emptyBeside(zombie.creature.at)) {
        room.lethal(zombie, i, 'R77', 'aura', `${group.length} Zombies side by side form a horde that also kills on empty floor beside it.`)
      }
    }
  }
}
