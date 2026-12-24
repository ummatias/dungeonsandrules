import { BALANCE } from './balance'
import { creatureNoun, itemName } from './catalog'
import { footprint, type Role, type Room } from './evaluate'
import { around, at, components, DIRS, orth, square, xOf, yOf } from './grid'
import { floorTurn, trace } from './rays'
import type { CreatureKind, Dir, HazardCategory, Pickup, RuleId } from './types'

type CreatureRule = (room: Room, role: Role) => void

const deadlyTile: CreatureRule = (room, role) => {
  room.lethal(role, role.creature.at, 'R01', 'occupancy', `${creatureNoun(role.kind).The} mata quem pisar ${creatureNoun(role.kind).feminine ? 'nela' : 'nele'}.`)
}

/** Deadly itself, and on empty floor on the four tiles beside it. */
function besideIt(rule: RuleId, category: HazardCategory, text: string): CreatureRule {
  return (room, role) => {
    deadlyTile(room, role)
    for (const i of room.emptyBeside(role.creature.at)) room.lethal(role, i, rule, category, text)
  }
}

/** A line of sight that Mirrors turn clockwise and reflective floor turns its own way. */
function gaze(room: Room, from: number, dir: Dir): number[] {
  const mirrors = new Set(room.fixtures.filter((f) => f.kind === 'mirror').map((f) => f.at))
  return trace(from, dir, (i) => (mirrors.has(i) ? 'cw' : floorTurn(room, i)), (at, d) => room.sight(at, d))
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
  mummy: besideIt('R71', 'aura', 'A maldição da Múmia mata nas células ao lado dela que não têm criatura.'),
  ooze: besideIt('R18', 'aura', 'A Gosma cobre de muco mortal as células ao lado dela que não têm criatura.'),
  snake: besideIt('R25', 'poison', 'O veneno da Cobra mata nas células ao lado dela que não têm criatura.'),
  ogre: (room, role) => {
    deadlyTile(room, role)
    for (const i of orth(room.core, role.creature.at)) room.lethal(role, i, 'R73', 'aura', 'O Ogro alcança todas as 4 células ao lado dele.')
  },
  demon: (room, role) => {
    deadlyTile(room, role)
    for (const i of around(room.core, role.creature.at)) {
      if (room.isEmptyFloor(i)) room.lethal(role, i, 'R74', 'aura', 'O Demônio corrompe as 8 células ao redor dele, quando não têm criatura.')
    }
  },
  reaper: (room, role) => {
    deadlyTile(room, role)
    for (const i of square(room.core, role.creature.at, BALANCE.reaperRadius)) {
      if (i !== role.creature.at) room.lethal(role, i, 'R13', 'aura', `O Ceifador mata em toda célula a até ${BALANCE.reaperRadius} de distância dele.`)
    }
  },
  titan: (room, role) => {
    const body = footprint(room.core, role.creature)
    for (const i of body) room.lethal(role, i, 'R14', 'occupancy', 'O Titã ocupa esta célula.')
    if (role.source.on === false) return
    for (const i of titanBand(room, body, role.source.dir ?? 'S')) {
      room.lethal(role, i, 'R14', 'aura', `O Titã domina as ${BALANCE.titanBandDepth} linhas à frente dele, de parede a parede.`)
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
      if (distance === nearest) room.lethal(role, tile, 'R72', 'curse', 'A Bruxa amaldiçoa o item mais próximo na linha e na coluna dela.')
    }
  },
  cyclops: (room, role) => {
    deadlyTile(room, role)
    for (const dir of DIRS) {
      const path = gaze(room, role.creature.at, dir)
      for (const i of path) room.lethal(role, i, 'R75', 'line', 'O olhar do Ciclope mata ao longo da linha e da coluna dele, até uma Parede.')
      if (path.length) room.beams.push({ kind: 'gaze', source: role.creature.id, path: [role.creature.at, ...path] })
    }
  },
  minotaur: (room, role) => {
    deadlyTile(room, role)
    for (const dir of DIRS) {
      for (const i of room.sight(role.creature.at, dir)) {
        if (room.isEmptyFloor(i)) room.block(i, 'R76', 'line', [role.creature.at], 'O Minotauro domina este corredor. Ninguém entra enquanto ele puder ver a célula.', [role.creature.id])
      }
    }
  },
  spider: (room, role) => {
    deadlyTile(room, role)
    for (const dir of DIRS) {
      for (const i of room.line(role.creature.at, dir).slice(0, BALANCE.webLength)) {
        if (room.core.cleared.includes(i)) break
        if (room.isEmptyFloor(i)) room.block(i, 'R24', 'line', [role.creature.at], 'A teia da Aranha bloqueia o caminho.', [role.creature.id])
      }
    }
  },
  thief: (room, role) => {
    for (const e of room.core.entities) {
      if (e.type !== 'pickup' || (e.kind !== 'gold' && e.kind !== 'gem') || !orth(room.core, role.creature.at).includes(e.at)) continue
      room.lethal(role, e.at, e.kind === 'gold' ? 'R26' : 'R27', 'item', `Há um Ladrão ao lado. Ele mata quem pegar: ${itemName(e.kind)}.`)
    }
  },
  gargoyle: (room, role) => {
    deadlyTile(room, role)
    for (const dir of DIRS) {
      for (const i of room.sight(role.creature.at, dir)) {
        const other = room.occupant.get(i)
        if (other && !room.petrified.has(other.id)) room.lethal(role, i, 'R16', 'amplify', `A Gárgula vê ${creatureNoun(other.kind).the}, e isso torna a célula mortal.`)
      }
    }
  },
  banshee: (room, role) => {
    deadlyTile(room, role)
    for (const i of around(room.core, role.creature.at)) {
      const other = room.occupant.get(i)
      if (other && !room.petrified.has(other.id)) room.lethal(role, i, 'R19', 'amplify', `O grito da Banshee torna mortal ${creatureNoun(other.kind).the} perto dela.`)
    }
  },
  wraith: (room, role) => {
    deadlyTile(room, role)
    for (const i of around(room.core, role.creature.at)) {
      if (room.isEmptyFloor(i)) room.lethal(role, i, 'R07', 'aura', 'A aura do Espectro mata nas 8 células ao redor dele.')
    }
  },
  mage: (room, role) => {
    const { at } = role.creature
    const near = around(room.core, at)
    for (const scroll of room.core.entities) {
      if (scroll.type !== 'pickup' || scroll.kind !== 'scroll' || !near.includes(scroll.at)) continue
      const text = 'Um Papiro junto de um Mago amaldiçoa os dois.'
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
      room.lethal(rat, rat.creature.at, 'R02', 'occupancy', `Há ${rats.length} Ratos na página. A partir de ${BALANCE.ratThreshold}, todos os Ratos são mortais.`, all)
    }
  }
  const wolves = room.roles.filter((r) => r.kind === 'wolf')
  for (const group of components(room.core, wolves.map((r) => r.creature.at))) {
    if (group.length < BALANCE.packSize) continue
    const pack = wolves.filter((r) => group.includes(r.creature.at))
    for (const wolf of pack) {
      room.lethal(wolf, wolf.creature.at, 'R03', 'occupancy', `${pack.length} Lobos estão lado a lado e formam uma alcateia.`, pack.map((r) => r.creature))
    }
  }
  const zombies = room.roles.filter((r) => r.kind === 'zombie')
  for (const group of components(room.core, zombies.map((r) => r.creature.at))) {
    if (group.length < BALANCE.hordeSize) continue
    for (const zombie of zombies.filter((r) => group.includes(r.creature.at))) {
      for (const i of room.emptyBeside(zombie.creature.at)) {
        room.lethal(zombie, i, 'R77', 'aura', `${group.length} Zumbis lado a lado formam uma horda, que também mata nas células ao lado dela que não têm criatura.`)
      }
    }
  }
}
