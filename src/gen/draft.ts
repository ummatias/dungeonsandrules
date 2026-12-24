import { createWorld } from '../engine/parse'
import type { Core, Creature, CreatureKind, Dir, Entity, Fixture, FixtureKind, ItemKind, Link, Terrain, World } from '../engine/types'
import type { Rng } from './rng'

/** Thrown when a lock or hazard does not fit. The generator then retries with the next attempt. */
export class DoesNotFit extends Error {}

export interface Area {
  readonly x0: number
  readonly x1: number
}

/** A room under construction, always laid out from left (entrance) to right (exit). */
export class Draft {
  readonly terrain: Terrain[]
  readonly entities: Entity[] = []
  readonly plates: Record<number, Link[]> = {}
  readonly gas: number[] = []
  /** Tiles that later decoration must leave alone. */
  readonly reserved = new Set<number>()
  player = 0
  private readonly counts: Record<string, number> = {}

  constructor(readonly w: number, readonly h: number) {
    this.terrain = Array<Terrain>(w * h).fill('floor')
  }

  i(x: number, y: number): number {
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) throw new DoesNotFit(`(${x}, ${y})`)
    return y * this.w + x
  }

  set(x: number, y: number, t: Terrain): number {
    const i = this.i(x, y)
    this.terrain[i] = t
    this.reserved.add(i)
    return i
  }

  isFree(x: number, y: number): boolean {
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return false
    const i = this.i(x, y)
    return this.terrain[i] === 'floor' && !this.reserved.has(i) && i !== this.player && !this.entities.some((e) => e.at === i)
  }

  reserve(x: number, y: number): void {
    if (x >= 0 && y >= 0 && x < this.w && y < this.h) this.reserved.add(this.i(x, y))
  }

  private id(kind: string): string {
    return `${kind}-${(this.counts[kind] = (this.counts[kind] ?? 0) + 1)}`
  }

  private claim(x: number, y: number): number {
    const i = this.i(x, y)
    // Something solid already fills this tile.
    if (['wall', 'water', 'pit', 'swamp'].includes(this.terrain[i])) throw new DoesNotFit(`filled (${x}, ${y})`)
    if (this.entities.some((e) => e.at === i) || i === this.player) throw new DoesNotFit(`occupied (${x}, ${y})`)
    this.reserved.add(i)
    return i
  }

  creature(kind: CreatureKind, x: number, y: number, more: Partial<Creature> = {}): Creature {
    if (kind === 'titan') for (const [dx, dy] of [[1, 0], [0, 1], [1, 1]]) {
      if (!this.isFree(x + dx, y + dy)) throw new DoesNotFit('no room for a Titan')
      this.reserve(x + dx, y + dy)
    }
    const c: Creature = { ...more, type: 'creature', id: this.id(kind), kind, at: this.claim(x, y) }
    this.entities.push(c)
    return c
  }

  fixture(kind: FixtureKind, x: number, y: number, more: Partial<Fixture> = {}): Fixture {
    const f: Fixture = { on: kind !== 'lever', ...more, type: 'fixture', id: this.id(kind), kind, at: this.claim(x, y) }
    this.entities.push(f)
    return f
  }

  item(kind: ItemKind, x: number, y: number): void {
    this.entities.push({ type: 'pickup', id: this.id(`item-${kind}`), kind, at: this.claim(x, y) })
  }

  /** A random free tile in an area. */
  spot(rng: Rng, area: Area, ok: (x: number, y: number) => boolean = () => true): [number, number] {
    const spots: [number, number][] = []
    for (let y = 0; y < this.h; y++) {
      for (let x = area.x0; x <= area.x1; x++) if (this.isFree(x, y) && ok(x, y)) spots.push([x, y])
    }
    if (!spots.length) throw new DoesNotFit('no free tile')
    return rng.pick(spots)
  }

  /** The finished world, optionally flipped and turned so rooms do not all read left to right. */
  toWorld(flipY: boolean, transpose: boolean): World {
    const { w, h } = this
    const W = transpose ? h : w
    const H = transpose ? w : h
    const move = (i: number): number => {
      const x = i % w
      const y = flipY ? h - 1 - Math.floor(i / w) : Math.floor(i / w)
      return transpose ? x * W + y : y * W + x
    }
    const face = (d: Dir): Dir => {
      const f = flipY && (d === 'N' || d === 'S') ? (d === 'N' ? 'S' : 'N') : d
      return transpose ? ({ N: 'W', W: 'N', S: 'E', E: 'S' } as const)[f] : f
    }
    /** Each mirroring swaps clockwise and counterclockwise. */
    const mirrored = flipY !== transpose
    const spin = (t: 'cw' | 'ccw'): 'cw' | 'ccw' => (mirrored ? (t === 'cw' ? 'ccw' : 'cw') : t)
    const ground = (t: Terrain): Terrain => (!mirrored ? t : t === 'reflect_cw' ? 'reflect_ccw' : t === 'reflect_ccw' ? 'reflect_cw' : t)
    const link = (l: Link): Link => (l.type === 'terrain' ? { ...l, at: move(l.at), a: ground(l.a), b: ground(l.b) } : l)

    const terrain = Array<Terrain>(w * h)
    this.terrain.forEach((t, i) => { terrain[move(i)] = ground(t) })
    const entities = this.entities.map((e): Entity => {
      // A Titan is anchored at its north-west tile, which a flip can turn into another corner.
      if (e.type === 'creature') return { ...e, at: e.kind === 'titan' && flipY ? move(e.at + w) : move(e.at), ...(e.dir && { dir: face(e.dir) }) }
      if (e.type === 'fixture') return { ...e, at: move(e.at), ...(e.links && { links: e.links.map(link) }), ...(e.turn && { turn: spin(e.turn) }) }
      return { ...e, at: move(e.at) }
    })
    const core: Core = {
      w: W, h: H, terrain, entities, timers: [], gas: this.gas.map(move), cleared: [], corpses: [],
      plates: Object.fromEntries(Object.entries(this.plates).map(([i, l]) => [move(Number(i)), l.map(link)])),
    }
    return createWorld(core, move(this.player))
  }
}
