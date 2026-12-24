import type { Core, Creature, CreatureKind, Entity, Fixture, FixtureKind, Inventory, ItemKind, Link, Terrain, World } from './types'

type Spec =
  | { terrain: Terrain }
  | { creature: CreatureKind; over?: Terrain; dir?: Creature['dir'] }
  | { fixture: FixtureKind; on?: boolean; links?: Link[]; turn?: Fixture['turn']; over?: Terrain }
  | { item: ItemKind; over?: Terrain }

const BASE: Record<string, Spec> = {
  '.': { terrain: 'floor' }, '#': { terrain: 'wall' }, '>': { terrain: 'exit' },
  L: { terrain: 'lava' }, '^': { terrain: 'spikes' }, ',': { terrain: 'rubble' },
  '=': { terrain: 'bridge' }, s: { terrain: 'shadow' }, D: { terrain: 'door' },
  K: { creature: 'skeleton' }, g: { creature: 'goblin' }, w: { creature: 'wolf' }, r: { creature: 'rat' },
  m: { creature: 'mage' }, W: { creature: 'wraith' }, M: { creature: 'medusa' }, '?': { creature: 'mimic' },
  t: { fixture: 'torch' }, '/': { fixture: 'mirror' }, l: { fixture: 'lever' },
  $: { item: 'gold' },
}

export interface ParseOptions {
  legend?: Record<string, Spec>
  inventory?: Inventory
  gas?: number[]
  plates?: Core['plates']
}

/** Builds a world from a text map, one character per tile. `@` is the player. */
export function parseRoom(map: string, options: ParseOptions = {}): World {
  const rows = map.trim().split('\n').map((r) => r.trim())
  const w = rows[0].length
  const legend = { ...BASE, ...options.legend }
  const terrain: Terrain[] = []
  const entities: Entity[] = []
  const counts: Record<string, number> = {}
  let player = 0
  rows.forEach((row, y) => {
    if (row.length !== w) throw new Error(`Row ${y} is ${row.length} wide, expected ${w}: "${row}"`)
    ;[...row].forEach((ch, x) => {
      const here = y * w + x
      if (ch === '@') {
        player = here
        terrain.push('floor')
        return
      }
      const spec = legend[ch]
      if (!spec) throw new Error(`Unknown map character "${ch}" at (${x}, ${y})`)
      if ('terrain' in spec) {
        terrain.push(spec.terrain)
        return
      }
      terrain.push(spec.over ?? 'floor')
      const kind = 'creature' in spec ? spec.creature : 'fixture' in spec ? spec.fixture : spec.item
      const id = `${kind}-${(counts[kind] = (counts[kind] ?? 0) + 1)}`
      if ('creature' in spec) entities.push({ type: 'creature', id, kind: spec.creature, at: here, dir: spec.dir })
      else if ('fixture' in spec) {
        entities.push({ type: 'fixture', id, kind: spec.fixture, at: here, on: spec.on ?? spec.fixture !== 'lever', links: spec.links, turn: spec.turn })
      } else entities.push({ type: 'pickup', id, kind: spec.item, at: here })
    })
  })
  return createWorld(
    { w, h: rows.length, terrain, entities, timers: [], gas: options.gas ?? [], cleared: [], corpses: [], plates: options.plates ?? {} },
    player, options.inventory,
  )
}

export function createWorld(core: Core, player: number, inventory: Inventory = {}): World {
  return { core, player, inventory, status: 'playing', antidote: false, shieldUsed: false }
}
