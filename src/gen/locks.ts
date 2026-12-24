import { BALANCE } from '../engine/balance'
import type { Area, Draft } from './draft'
import type { Rng } from './rng'

/** Where a lock goes: a barrier column with one gap, the section before it and the section after it. */
export interface LockSite {
  readonly x: number
  readonly y: number
  readonly before: Area
  readonly after: Area
  readonly rng: Rng
}

export interface Lock {
  readonly id: string
  readonly title: string
  readonly tier: number
  readonly kind: 'item' | 'lever'
  /** Lowest floor index it appears on. */
  readonly floor?: number
  readonly build: (d: Draft, site: LockSite) => void
}

/** Fills the barrier column with walls, leaving the gap open. */
export function wallOff(d: Draft, { x, y }: LockSite, gapHeight = 1): void {
  for (let r = 0; r < d.h; r++) if (r < y || r >= y + gapHeight) d.set(x, r, 'wall')
  for (let r = y; r < y + gapHeight; r++) d.set(x, r, 'floor')
  d.reserve(x - 1, y)
  d.reserve(x + 1, y)
}

const key = (d: Draft, s: LockSite, item: Parameters<Draft['item']>[0]): void => d.item(item, ...d.spot(s.rng, s.before))

const scatter = (d: Draft, s: LockSite, area: Area, n: number, put: (x: number, y: number) => void): void => {
  for (let k = 0; k < n; k++) put(...d.spot(s.rng, area))
}

export const LOCKS: readonly Lock[] = [
  {
    id: 'skeleton-gate', title: 'Bone Gate', tier: 1, kind: 'item',
    build: (d, s) => {
      wallOff(d, s)
      d.creature('skeleton', s.x, s.y)
      key(d, s, 'molotov')
    },
  },
  {
    id: 'lever-door', title: 'Shut Door', tier: 1, kind: 'lever',
    build: (d, s) => {
      wallOff(d, s)
      const door = d.set(s.x, s.y, 'door')
      d.fixture('lever', ...d.spot(s.rng, s.before), { links: [{ type: 'terrain', at: door, a: 'door', b: 'door_open' }] })
    },
  },
  {
    id: 'lever-spikes', title: 'Spiked Pass', tier: 1, kind: 'lever',
    build: (d, s) => {
      wallOff(d, s)
      const spikes = d.set(s.x, s.y, 'spikes')
      d.fixture('lever', ...d.spot(s.rng, s.before), { links: [{ type: 'terrain', at: spikes, a: 'spikes', b: 'spikes_off' }] })
    },
  },
  {
    id: 'wolf-gate', title: 'The Pack', tier: 1, kind: 'item',
    build: (d, s) => {
      wallOff(d, s)
      d.creature('wolf', s.x, s.y)
      d.creature('wolf', s.x + 1, s.y)
      key(d, s, 'molotov')
    },
  },
  {
    id: 'lava-river', title: 'Frozen Passage', tier: 2, kind: 'item',
    build: (d, s) => {
      for (let r = 0; r < d.h; r++) {
        d.set(s.x, r, 'lava')
        d.reserve(s.x - 1, r)
        d.reserve(s.x + 1, r)
      }
      key(d, s, 'frost')
    },
  },
  {
    id: 'rat-gate', title: 'Ten Rats', tier: 2, kind: 'item',
    build: (d, s) => {
      wallOff(d, s)
      d.creature('rat', s.x, s.y)
      const early = s.rng.int(3, 5)
      scatter(d, s, s.before, early, (x, y) => d.creature('rat', x, y))
      scatter(d, s, s.after, BALANCE.ratThreshold - 1 - early, (x, y) => d.creature('rat', x, y))
      key(d, s, 'molotov')
    },
  },
  {
    id: 'wraith-gate', title: 'Light the Way', tier: 2, kind: 'item',
    build: (d, s) => {
      wallOff(d, s)
      d.creature('wraith', s.x + 1, s.y + (s.y >= d.h / 2 ? -1 : 1))
      d.reserve(s.x + 2, s.y)
      key(d, s, 'torch')
    },
  },
  {
    id: 'medusa-gate', title: 'Stone Stare', tier: 2, kind: 'item',
    build: (d, s) => {
      wallOff(d, s)
      d.creature('medusa', s.x, s.y)
      key(d, s, 'mirror')
    },
  },
  {
    id: 'mimic-gate', title: 'The False Face', tier: 3, kind: 'item',
    build: (d, s) => {
      wallOff(d, s)
      d.creature('mimic', s.x, s.y)
      d.creature('skeleton', s.before.x0 + s.rng.int(0, 1), s.y)
      key(d, s, 'molotov')
    },
  },
  {
    id: 'web-gate', title: 'Sealed in Silk', tier: 1, kind: 'item',
    build: (d, s) => {
      wallOff(d, s)
      d.creature('spider', s.x + s.rng.int(1, 2), s.y)
      key(d, s, 'molotov')
    },
  },
  {
    id: 'horde-gate', title: 'The Horde', tier: 2, kind: 'item',
    build: (d, s) => {
      wallOff(d, s)
      d.creature('zombie', s.x + 1, s.y)
      d.creature('zombie', s.x + 1, s.y + (s.y >= d.h / 2 ? -1 : 1))
      key(d, s, 'molotov')
    },
  },
  {
    // The Troll undoes a careless throw: both must burn at once.
    id: 'troll-gate', title: 'Unquiet Bones', tier: 3, floor: 1, kind: 'item',
    build: (d, s) => {
      wallOff(d, s)
      d.creature('skeleton', s.x, s.y)
      d.creature('troll', s.x + 1, s.y)
      d.reserve(s.x + 1, s.y - 1)
      d.reserve(s.x + 1, s.y + 1)
      key(d, s, 'molotov')
    },
  },
  {
    // Opening the door lets the Giants see each other, and they crush what stands between them.
    id: 'giant-press', title: 'Between Giants', tier: 3, floor: 1, kind: 'lever',
    build: (d, s) => {
      wallOff(d, s)
      const door = d.set(s.x, s.y, 'door')
      d.creature('skeleton', s.x - 1, s.y)
      d.creature('giant', s.x - 2, s.y)
      d.creature('giant', s.x + 2, s.y)
      d.reserve(s.x - 1, s.y - 1)
      d.reserve(s.x - 1, s.y + 1)
      d.reserve(s.x + 1, s.y - 1)
      d.reserve(s.x + 1, s.y + 1)
      d.fixture('lever', ...d.spot(s.rng, s.before), { links: [{ type: 'terrain', at: door, a: 'door', b: 'door_open' }] })
    },
  },
  {
    id: 'bull-lane', title: 'Bull Run', tier: 3, floor: 1, kind: 'item',
    build: (d, s) => {
      wallOff(d, s)
      d.creature('minotaur', s.x + 2, s.y)
      key(d, s, 'molotov')
    },
  },
  {
    id: 'stone-watch', title: 'Under Stone Eyes', tier: 3, floor: 1, kind: 'item',
    build: (d, s) => {
      wallOff(d, s)
      d.creature('goblin', s.x, s.y)
      d.creature('gargoyle', s.after.x0 + s.rng.int(1, 2), s.y)
      key(d, s, 'molotov')
    },
  },
  {
    id: 'reaper-gate', title: 'Deathly Quiet', tier: 4, floor: 2, kind: 'item',
    build: (d, s) => {
      wallOff(d, s)
      d.creature('reaper', s.x + 2, s.y)
      key(d, s, 'molotov')
    },
  },
  {
    id: 'titan-march', title: "The Titan's March", tier: 4, floor: 2, kind: 'lever',
    build: (d, s) => {
      wallOff(d, s, 1)
      const titan = d.creature('titan', s.x - 3, s.y >= d.h / 2 ? s.y - 1 : s.y, { dir: 'E', on: true })
      d.fixture('lever', ...d.spot(s.rng, s.before, (x) => x <= s.x - 2), { links: [{ type: 'entity', id: titan.id }] })
    },
  },
  {
    // Chuck keeps the Reaper quiet. Destroying Chuck along with the Minotaur is the mistake to avoid.
    id: 'chuck-truce', title: 'Leave Chuck Be', tier: 5, floor: 2, kind: 'item',
    build: (d, s) => {
      wallOff(d, s)
      const up = s.y >= d.h / 2 ? -1 : 1
      d.creature('minotaur', s.x + 2, s.y)
      d.creature('chuck', s.x + 1, s.y + up)
      d.creature('reaper', s.x + 2, s.y + 2 * up)
      key(d, s, 'molotov')
    },
  },
  {
    id: 'mage-ward', title: 'Spare the Mage', tier: 4, kind: 'item',
    build: (d, s) => {
      wallOff(d, s)
      const up = s.y >= d.h / 2 ? -1 : 1
      d.creature('skeleton', s.x, s.y)
      d.creature('wraith', s.x + 2, s.y + up)
      d.creature('mage', s.x - 1, s.y + up)
      key(d, s, 'molotov')
    },
  },
]
