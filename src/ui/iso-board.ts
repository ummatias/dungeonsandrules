import { orth, xOf, yOf } from '../engine/grid'
import { content } from '../grid/content'
import { icon, sizeOf, spriteOf, tileOf } from '../render/frames'
import { worldOf, type RunState } from '../run/run'
import type { Page } from '../grid/page'
import type { CellState, Flag } from './cell-state'
import { h } from './dom'
import { floorPoint, gridPoint, arrows, bounds, HALF_H, HALF_W, RISE, tileAt, type Arrow, type Point } from './iso'
import { Camera } from './iso-camera'
import { listen } from './iso-pointer'
import { way, type Place } from './place'

const NS = 'http://www.w3.org/2000/svg'
/** How far below the middle of a tile feet stand, in art pixels. */
const FOOT = 5
/** From the middle of a tile's surface to the middle of its sprite, which also shows the tile's thickness. */
const THICK = 3.5
/** Of the explorer or the read cell, how much may be covered before what covers it turns see-through. */
const COVERED = 0.2
/** How far from the explorer towards the next cell its arrow key shows. */
const KEY_AT = 0.62
/** Where the name of a cell beside the explorer's back ends, seen from the middle of its tile: clear of the arrow key. */
const SIDE_NAME: Point = { x: 4, y: 3 }
const SIGNS: readonly (readonly [Flag, string])[] = [['mark-safe', '✓'], ['mark-deadly', '✕'], ['found-deadly', '☠'], ['found-barred', '⊘']]
const GLOWS: Readonly<Partial<Record<string, string>>> = { lava: 'lava', torch: 'torch', generator: 'generator' }

interface Options {
  readonly page: Page
  readonly run: () => RunState
  readonly press: (tile: number, pointer: string) => void
  readonly look: (tile: number) => void
  readonly cycle: (tile: number) => void
  /** The view went back to the explorer. */
  readonly home: () => void
}
export interface Aim {
  readonly read: number
  readonly spotted: string | null
}

const art = (n: number): string => `calc(${n}px * var(--k))`
function put<T extends HTMLElement>(el: T, { x, y }: Point): T {
  el.style.left = art(x)
  el.style.top = art(y)
  return el
}
const svg = (name: string, attributes: Record<string, string | number>): SVGElement => {
  const el = document.createElementNS(NS, name)
  for (const [key, value] of Object.entries(attributes)) el.setAttribute(key, String(value))
  return el
}

/** The page seen at an angle. It only draws: the flat grid stays on the page, unseen, and keeps focus, keys and labels. */
export class IsoBoard {
  readonly root: HTMLElement
  readonly place: Place
  private readonly page: Page
  private readonly world: HTMLElement
  private readonly tiles: HTMLElement[] = []
  /** What stands on each cell. Plain ground has nothing. */
  private readonly things: (HTMLElement | null)[] = []
  private readonly glows: (HTMLElement | null)[] = []
  private readonly hero: HTMLElement
  private readonly lantern = h('div', { class: 'glow lantern' })
  private readonly signs = h('div', { class: 'signs' })
  private readonly names = h('div', { class: 'names' })
  private readonly rows: HTMLElement[]
  private readonly columns: HTMLElement[]
  private readonly rowTag = h('span', { class: 'edge tag' })
  private readonly columnTag = h('span', { class: 'edge tag' })
  private readonly washes = svg('g', {})
  private readonly aims = svg('g', {})
  private readonly fronts = svg('g', {})
  private readonly back: HTMLElement
  private readonly camera: Camera
  private states: readonly CellState[] = []
  private heroAt = -1
  private facing = 'hero_front'
  private last: Aim | null = null
  private touch = false

  constructor(private readonly options: Options) {
    const { page } = options
    this.page = page
    const { w, h: rows } = page
    const order = page.cells.map((_, i) => i).sort((a, b) => this.depth(a) - this.depth(b) || a - b)
    const ground = h('div', { class: 'ground' })
    const stand = h('div', { class: 'stand' })
    const light = h('div', { class: 'light-map' }, this.lantern)
    for (const i of order) {
      const kind = page.cells[i]
      const mid = floorPoint(page, i)
      const tile = put(h('div', { class: 'tile', 'data-iso': i }, icon(tileOf(kind))), { x: mid.x - HALF_W, y: mid.y - HALF_H })
      this.tiles[i] = tile
      ground.append(tile)
      const thing = this.thing(i)
      this.things[i] = thing
      if (thing) stand.append(thing)
      const glow = GLOWS[kind]
      this.glows[i] = glow ? put(h('div', { class: `glow ${glow}` }), mid) : null
      if (this.glows[i]) light.append(this.glows[i])
    }
    this.hero = h('div', { class: 'thing hero' })
    const layer = h('div', { class: 'stage' })
    stand.append(this.hero, layer)
    this.rows = Array.from({ length: rows }, (_, y) => put(h('span', { class: 'edge' }, String(y + 1)), gridPoint(-0.8, y)))
    this.columns = Array.from({ length: w }, (_, x) => put(h('span', { class: 'edge' }, String(x + 1)), gridPoint(x, -0.8)))

    const { left, right, top, bottom } = bounds(page)
    const box = `left:${art(left)};top:${art(top)};width:${art(right - left)};height:${art(bottom - top)}`
    const drawing = (...groups: SVGElement[]): SVGElement => {
      const el = svg('svg', { viewBox: `${left} ${top} ${right - left} ${bottom - top}`, style: box })
      el.append(...groups)
      return el
    }
    light.setAttribute('style', box)
    light.style.setProperty('--left', String(-left))
    light.style.setProperty('--top', String(-top))
    this.world = h('div', { class: 'world' }, h('div', { class: 'void', style: box }), ground, drawing(patterns(), this.washes, this.aims), stand, light,
      drawing(this.fronts), h('div', { class: 'edges' }, ...this.rows, ...this.columns), this.signs, h('div', { class: 'edges' }, this.rowTag, this.columnTag), this.names)
    this.back = h('button', { class: 'back-to', hidden: true, onclick: () => { this.follow(worldOf(options.run()).player); options.home() } }, 'Voltar ao explorador')
    this.root = h('div', { class: 'iso-view' }, h('div', { class: 'window', 'aria-hidden': 'true' }, this.world), this.back)
    this.camera = new Camera(page, this.root, this.world, () => {
      this.back.toggleAttribute('hidden', !this.camera.free)
      this.slide()
    })
    listen(this.root, {
      tileAt: ({ x, y }) => {
        const { left, top } = this.world.getBoundingClientRect()
        return tileAt(page, { x: (x - left) / this.camera.k, y: (y - top) / this.camera.k })
      },
      using: (pointer) => { this.touch = pointer !== 'mouse' },
      look: options.look, press: options.press, cycle: options.cycle, drag: (by) => this.camera.look(by),
    })
    this.place = this.scenery(layer)
    // Leaving the screen also changes the size, when the run may already be gone.
    new ResizeObserver((_, watcher) => (this.root.isConnected ? this.rescale() : watcher.disconnect())).observe(this.root)
  }

  // ---- What the page shows ----

  /** Draws the state of every cell. `states` is what the flat grid shows too. */
  sync(states: readonly CellState[]): void {
    this.states = states
    const run = this.options.run()
    const { player } = worldOf(run)
    // A jump back to Start says nothing about where the explorer looks.
    if (this.heroAt !== player) this.facing = orth(this.page, player).includes(this.heroAt) ? this.place.facing(this.heroAt, player) : 'hero_front'
    this.heroAt = player
    this.hero.replaceChildren(icon('t_shade'), icon(run.phase === 'dead' ? 'hero_fallen' : this.facing))
    put(this.hero, this.feet(player)).style.zIndex = String(this.layerOf(player) + 1)
    this.hero.classList.remove('off')
    put(this.lantern, floorPoint(this.page, player))

    const washes: SVGElement[] = []
    states.forEach(({ flags }, i) => {
      const thing = this.things[i]
      thing?.classList.toggle('gone', flags.gone)
      thing?.classList.toggle('off', flags.here)
      this.glows[i]?.classList.toggle('off', flags.gone)
      if (this.isWall(i)) return
      const wash = (['fatal', 'source', 'here', 'walked'] as const).find((f) => flags[f])
      if (wash) washes.push(this.diamond(i, wash))
      if (flags.lethal || flags['found-deadly']) washes.push(this.diamond(i, 'hatch-deadly', 2))
      else if (flags.bars || flags['found-barred']) washes.push(this.diamond(i, 'hatch-barred', 2))
    })
    const start = this.page.cells.indexOf('start')
    if (run.earlier.length) washes.push(this.line([start, ...run.earlier], 'earlier'))
    washes.push(this.line([start, ...run.walked], 'walked-line'))
    this.washes.replaceChildren(...washes)
  }

  /** Points out the cell being read, its row and column, the chosen rule and the causes of a death. */
  aim(aim: Aim): void {
    this.last = aim
    const { read, spotted } = aim
    const { page, states } = this
    const run = this.options.run()
    const { player } = worldOf(run)
    const playing = run.phase === 'playing'
    const flat: SVGElement[] = []
    const front: SVGElement[] = []
    if (playing) {
      page.cells.forEach((_, i) => {
        if (i !== read && !this.isWall(i) && (xOf(page, i) === xOf(page, read) || yOf(page, i) === yOf(page, read))) flat.push(this.diamond(i, 'lane', 1.5))
      })
    }
    const ring = (i: number, look: string): void => {
      if (this.isWall(i)) front.push(this.diamond(i, 'ring-back', 1, RISE), this.diamond(i, look, 1, RISE))
      else {
        flat.push(this.diamond(i, 'ring-back', 1), this.diamond(i, look, 1))
        front.push(this.edges(i, 'ring-back'), this.edges(i, look))
      }
    }
    page.cells.forEach((kind, i) => {
      if (kind === spotted) ring(i, 'ring spotted')
      if (states[i]?.flags.source) ring(i, 'ring cause')
    })
    const near = arrows(page, player, (i) => this.isWall(i))
    if (run.phase !== 'dead') ring(player, 'ring brass')
    if (read !== player) ring(read, playing && near.some((a) => a.tile === read) ? 'ring brass' : 'ring pale')
    this.aims.replaceChildren(...flat)
    this.fronts.replaceChildren(...front)
    this.things.forEach((thing, i) => thing?.classList.toggle('sheer', this.covers(i, player) || this.covers(i, read)))
    this.write(read, player, playing ? near : [])
    this.slide()
  }

  /** The explorer is on the stage now, with its lantern. The cell it leaves shows its own content again, unless that was taken. */
  lift(tile: number, to: number): void {
    put(this.lantern, floorPoint(this.page, to))
    this.hero.classList.add('off')
    if (!('item' in content(this.page.cells[tile]).holds)) this.things[tile]?.classList.remove('off')
  }
  /** Brings a cell into view. Only steps and keys do this, never the mouse. */
  follow(tile: number, instant = false): void {
    this.camera.follow(tile, instant)
  }
  /** Scenes hide the names, which would cover them. */
  set playing(on: boolean) {
    this.root.classList.toggle('playing', on)
  }
  /** After Zoom changed the scale. */
  rescale(): void {
    this.camera.measure()
    if (this.last) this.aim(this.last)
    this.camera.move(true)
  }

  // ---- Names, numbers and signs ----

  private write(read: number, player: number, keys: readonly Arrow[]): void {
    const { page } = this
    const { phase } = this.options.run()
    const playing = phase === 'playing'
    // The explorer covers its own cell. After a death the fatal cell needs its name.
    const named = [...new Set(phase === 'dead' ? [player, read] : read === player ? [] : [read])]
    const from = floorPoint(page, player)
    const caps = this.touch || matchMedia('(hover: none)').matches ? [] : keys
    this.names.replaceChildren(
      ...caps.map(({ tile, key }) => {
        const to = floorPoint(page, tile)
        return put(h('kbd', { 'data-key': tile }, key), { x: from.x + (to.x - from.x) * KEY_AT, y: from.y + (to.y - from.y) * KEY_AT })
      }),
      ...named.map((i) => this.label(i, player)))
    this.signs.replaceChildren(...this.states.flatMap(({ flags }, i) => {
      const sign = named.includes(i) ? null : signOf(flags)
      if (!sign) return []
      const { x, y } = floorPoint(page, i)
      // The name of the cell above and to the right would cover the usual side.
      const covered = named.some((n) => i === n + page.w)
      return [put(sign, covered ? { x, y: y + 4 } : { x: x + HALF_W / 2, y: y - 1 })]
    }))
    this.rows.forEach((el, y) => el.classList.toggle('off', playing && y === yOf(page, read)))
    this.columns.forEach((el, x) => el.classList.toggle('off', playing && x === xOf(page, read)))
    for (const tag of [this.rowTag, this.columnTag]) tag.classList.toggle('off', !playing)
    this.rowTag.textContent = `Linha ${yOf(page, read) + 1}`
    this.columnTag.textContent = `Coluna ${xOf(page, read) + 1}`
  }

  /** The name of a cell, with its mark inside so that neither covers the other. */
  private label(tile: number, player: number): HTMLElement {
    const { x, y } = floorPoint(this.page, tile)
    const dx = xOf(this.page, tile) - xOf(this.page, player)
    const dy = yOf(this.page, tile) - yOf(this.page, player)
    // The two cells beside the explorer's back lean outward, clear of it. The one straight behind lies over the legs of what stands there.
    const side = dx === -1 && dy === 0 ? 'left' : dx === 0 && dy === -1 ? 'right' : dx === -1 && dy === -1 ? 'behind' : 'below'
    const at = side === 'left' ? { x: x + SIDE_NAME.x, y: y + SIDE_NAME.y } : side === 'right' ? { x: x - SIDE_NAME.x, y: y + SIDE_NAME.y } : { x, y: y + (side === 'behind' ? -1 : 8) }
    return put(h('div', { class: `label ${side}`, 'data-label': tile }, h('span', {}, content(this.page.cells[tile]).name), signOf(this.states[tile].flags)), at)
  }

  /** The numbers of the read row and column slide along their lane until they are in view. */
  private slide(): void {
    if (!this.last) return
    const { page } = this
    const { k, at, size } = this.camera
    const [col, row] = [xOf(page, this.last.read), yOf(page, this.last.read)]
    const seen = (p: Point): boolean => Math.abs(p.x - at.x) * k < size.x / 2 - 48 && Math.abs(p.y - at.y) * k < size.y / 2 - 16
    const settle = (tag: HTMLElement, along: (n: number) => Point, to: number): void => {
      // In the overview the read cell's name is as large as three tiles, so the tag keeps further away.
      let n = k === 1 ? -1.8 : -1
      while (n < to - 1 && !seen(along(n))) n += 0.25
      tag.classList.toggle('slid', n > -0.5)
      tag.classList.toggle('lost', !seen(along(n)))
      put(tag, along(n))
    }
    settle(this.rowTag, (n) => gridPoint(n, row), col)
    settle(this.columnTag, (n) => gridPoint(col, n), row)
  }

  /** A key was pressed, so the arrows matter again. */
  keyed(): void {
    this.touch = false
  }

  // ---- Shapes and places ----

  private isWall(i: number): boolean {
    return content(this.page.cells[i]).looks === 'wall'
  }
  private depth(i: number): number {
    return xOf(this.page, i) + yOf(this.page, i)
  }
  /** Drawing order of what stands on a cell. The gaps leave room for the explorer and effects. */
  private layerOf(i: number): number {
    return (this.depth(i) + 1) * 10
  }
  private feet(i: number): Point {
    const { x, y } = floorPoint(this.page, i)
    return { x, y: y + FOOT }
  }
  private thing(i: number): HTMLElement | null {
    const kind = this.page.cells[i]
    const { x, y } = floorPoint(this.page, i)
    if (this.isWall(i)) {
      const el = put(h('div', { class: 'thing wall', 'data-thing': i }, icon('t_wall')), { x, y: y - HALF_H - RISE + sizeOf('t_wall').h })
      el.style.zIndex = String(this.layerOf(i))
      return el
    }
    // The spikes lie within their tile, under everything that stands.
    if (kind === 'spikes') return put(h('div', { class: 'thing teeth', 'data-thing': i }, icon('t_teeth')), { x, y: y - HALF_H + sizeOf('t_teeth').h })
    if ('terrain' in content(kind).holds) return null
    const el = put(h('div', { class: 'thing', 'data-thing': i }, icon('t_shade'), icon(spriteOf(kind))), this.feet(i))
    el.style.zIndex = String(this.layerOf(i))
    return el
  }
  /** Only what stands right in front can cover a cell. */
  private covers(i: number, target: number): boolean {
    if (i === target) return false
    const { page } = this
    const dx = xOf(page, i) - xOf(page, target)
    const dy = yOf(page, i) - yOf(page, target)
    if (dx < 0 || dy < 0 || dx > 1 || dy > 1) return false
    if (this.isWall(i)) return true
    if ('terrain' in content(page.cells[i]).holds) return false
    const [a, b] = [this.outline(i), this.outline(target)]
    const over = Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left)) * Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top))
    return over > COVERED * (b.right - b.left) * (b.bottom - b.top)
  }
  /** The box of what stands on a cell, or of its floor. */
  private outline(i: number): { left: number; right: number; top: number; bottom: number } {
    const { x, y } = floorPoint(this.page, i)
    const here = i === this.heroAt
    if (!here && 'terrain' in content(this.page.cells[i]).holds) return { left: x - 14, right: x + 14, top: y - 7, bottom: y + 7 }
    const { w, h: tall } = sizeOf(here ? 'hero_front' : spriteOf(this.page.cells[i]))
    return { left: x - w / 2, right: x + w / 2, top: y + FOOT - tall, bottom: y + FOOT }
  }
  private diamond(i: number, look: string, inset = 0, lift = 0): SVGElement {
    const { x, y } = floorPoint(this.page, i)
    const [a, b] = [HALF_W - inset, HALF_H - inset / 2]
    return svg('path', { class: look, 'data-on': i, d: `M${x} ${y - lift - b}l${a} ${b}l${-a} ${b}l${-a} ${-b}z` })
  }
  /** The two front edges of a tile, which may cross what stands on it without crossing it out. */
  private edges(i: number, look: string): SVGElement {
    const { x, y } = floorPoint(this.page, i)
    return svg('path', { class: look, d: `M${x + HALF_W - 1} ${y}l${1 - HALF_W} ${HALF_H - 0.5}l${1 - HALF_W} ${0.5 - HALF_H}` })
  }
  private line(tiles: readonly number[], look: string): SVGElement {
    return svg('polyline', { class: look, points: tiles.map((i) => { const { x, y } = floorPoint(this.page, i); return `${x},${y}` }).join(' ') })
  }

  /** Where scenes happen in this view. */
  private scenery(layer: HTMLElement): Place {
    const { page, world, tiles, things } = this
    const scale = ({ x, y }: Point): Point => ({ x: x * this.camera.k, y: y * this.camera.k })
    const floor = (tile: number): Point => { const { x, y } = floorPoint(page, tile); return scale({ x, y: y + THICK }) }
    return {
      layer, shaken: world, squash: 0.5, shade: 't_shadow', shadows: true,
      // A circle on the floor of this reach goes through the middle of the next cells.
      get size() { return scale({ x: 34, y: 36 }) },
      spot: (tile) => scale(this.feet(tile)),
      heart: (tile) => { const { x, y } = this.feet(tile); return scale({ x, y: y - 10 }) },
      floor,
      step: (dx, dy) => scale({ x: (dx - dy) * HALF_W, y: (dx + dy) * HALF_H }),
      order: ({ y }) => Math.round(((y / this.camera.k - FOOT) / HALF_H) * 10),
      figure: (tile) => {
        const kind = page.cells[tile]
        const el = things[tile]
        if (kind === 'spikes' && el) {
          const { x, y } = floorPoint(page, tile)
          return { el, sprite: 't_teeth', at: scale({ x, y: y - HALF_H + sizeOf('t_teeth').h / 2 }), lies: true }
        }
        return el ? { el, sprite: spriteOf(kind), at: scale(this.feet(tile)), lies: false } : { el: tiles[tile], sprite: tileOf(kind), at: floor(tile), lies: true }
      },
      ground: (tile) => tiles[tile],
      facing: (from, to) => { const { x, y } = way(page, from, to); return x < 0 || y < 0 ? 'hero_back' : 'hero_front' },
    }
  }
}

function signOf(flags: CellState['flags']): HTMLElement | null {
  const sign = SIGNS.find(([flag]) => flags[flag])
  return sign ? h('i', { class: `sign ${sign[0]}` }, sign[1]) : null
}

function patterns(): SVGElement {
  const defs = svg('defs', {})
  for (const [id, turn] of [['deadly', 45], ['barred', 0]] as const) {
    const pattern = svg('pattern', { id: `iso-${id}`, width: 6, height: 6, patternUnits: 'userSpaceOnUse', patternTransform: `rotate(${turn})` })
    pattern.append(svg('rect', { class: `stripe-${id}`, width: 2, height: 6 }))
    defs.append(pattern)
  }
  return defs
}
