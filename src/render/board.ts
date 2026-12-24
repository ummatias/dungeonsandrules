import Phaser from 'phaser'
import { evaluate } from '../engine/evaluate'
import { nextGas } from '../engine/terrain-rules'
import { exposure } from '../engine/wards'
import { forecast } from '../engine/turn-changes'
import { xOf, yOf } from '../engine/grid'
import type { GameEvent, World } from '../engine/types'
import { ATLAS_DATA, ATLAS_IMAGE, framesOf, spriteOf } from './frames'
import { boardBounds, pickZoom, tileAt, tileToScreen } from './iso'

const DEPTH = { ground: 0, overlay: 1, mark: 2, low: 4, actor: 5 } as const
const FX_DEPTH = 9000
const SLAB = 23
const STONE = 0x8d8b9c

export interface Marks {
  readonly focus?: number | null
  readonly sources?: readonly number[]
  readonly area?: readonly number[]
  readonly targets?: readonly number[]
}

interface Actor {
  readonly image: Phaser.GameObjects.Image
  readonly shadow: Phaser.GameObjects.Image | null
  tile: number
}

/** Draws rooms with Phaser. It only reads worlds; every rule lives in the engine. */
export class Board {
  private readonly game: Phaser.Game
  private scene!: Phaser.Scene
  private world: World | null = null
  private theme = 0
  private zoom = 1
  private ground: Phaser.GameObjects.Image[] = []
  private overlays: Phaser.GameObjects.Image[] = []
  private marks: Phaser.GameObjects.GameObject[] = []
  private readonly actors = new Map<string, Actor>()
  private hero: Actor | null = null
  private animated: { image: Phaser.GameObjects.Image; frames: string[] }[] = []
  private tick = 0
  private readonly calm = matchMedia('(prefers-reduced-motion: reduce)')
  private readonly observer: ResizeObserver
  readonly ready: Promise<void>

  constructor(private readonly host: HTMLElement) {
    let started: () => void
    this.ready = new Promise((resolve) => { started = resolve })
    const board = this
    this.game = new Phaser.Game({
      type: Phaser.AUTO, parent: host, transparent: true, pixelArt: true, banner: false,
      width: 1, height: 1, audio: { noAudio: true }, input: { mouse: false, touch: false, keyboard: false },
      scale: { mode: Phaser.Scale.NONE },
      scene: {
        preload(this: Phaser.Scene) { this.load.atlas('atlas', ATLAS_IMAGE, ATLAS_DATA) },
        create(this: Phaser.Scene) {
          board.scene = this
          this.cameras.main.setOrigin(0, 0)
          this.time.addEvent({ delay: 170, loop: true, callback: () => board.animate() })
          board.resize()
          started()
        },
      },
    })
    this.observer = new ResizeObserver(() => { if (this.scene) this.resize() })
    this.observer.observe(host)
  }

  destroy(): void {
    this.observer.disconnect()
    this.game.destroy(true)
  }

  /** Shows a room from scratch. */
  load(world: World, theme: number): void {
    this.theme = theme
    this.world = world
    for (const a of this.actors.values()) this.drop(a)
    this.actors.clear()
    if (this.hero) this.drop(this.hero)
    this.hero = this.makeActor('hero_front', world.player, DEPTH.actor)
    this.resize()
    this.sync(world)
  }

  /** Makes the board match a world at once. With `preview`, tile states show what an action would lead to. */
  sync(world: World, preview: World | null = null): void {
    this.world = world
    this.drawGround(world)
    this.drawOverlays(preview ?? world)
    const { creatures } = evaluate(world.core)
    const alive = new Set(world.core.entities.map((e) => e.id))
    for (const [id, actor] of this.actors) {
      if (alive.has(id)) continue
      this.drop(actor)
      this.actors.delete(id)
    }
    const kept = preview && new Set(preview.core.entities.map((e) => `${e.id}/${e.kind}/${e.at}`))
    for (const e of world.core.entities) {
      const actor = this.actors.get(e.id) ?? this.makeActor(spriteOf(e), e.at, DEPTH.actor)
      this.actors.set(e.id, actor)
      this.dress(actor.image, spriteOf(e))
      this.put(actor, e.at, e.type === 'creature' && e.kind === 'titan')
      const status = creatures.get(e.id)
      actor.image.clearTint().setAlpha(kept && !kept.has(`${e.id}/${e.kind}/${e.at}`) ? 0.3 : 1)
      if (e.type === 'fixture' && e.kind === 'bell' && !e.on) actor.image.setTint(STONE)
      if (status?.petrified) actor.image.setTint(STONE)
      else if (status?.neutralized) actor.image.setTint(0x9fd8c8)
    }
    if (this.hero) {
      this.dress(this.hero.image, world.status === 'dead' ? 'hero_fallen' : this.hero.image.frame.name)
      this.put(this.hero, world.player)
    }
  }

  mark({ focus = null, sources = [], area = [], targets = [] }: Marks): void {
    for (const m of this.marks) m.destroy()
    this.marks = []
    if (!this.world) return
    const add = (name: string, tile: number, alpha = 1): void => {
      this.marks.push(this.tileImage(name, tile, DEPTH.mark, 15).setAlpha(alpha))
    }
    for (const t of targets) add('o_reach', t)
    for (const t of area) add('o_hover', t, 0.55)
    for (const s of sources) add('o_target', s)
    if (focus !== null) {
      add('o_hover', focus)
      for (const s of sources) this.marks.push(this.dottedLine(s, focus))
    }
  }

  /** Plays what happened, then settles on the resulting world. */
  async play(events: readonly GameEvent[], after: World): Promise<void> {
    const before = this.world
    if (!before) return
    for (const e of events) {
      switch (e.type) {
        case 'move':
        case 'jump':
          await this.walk(e.from, e.to, e.type === 'jump')
          break
        case 'teleport':
          await this.burst([e.from, e.to], 0xd6a0dc)
          if (this.hero) this.put(this.hero, e.to)
          break
        case 'throw':
          await this.lob(after.player, e.at, `i_${e.kind}`)
          await this.burst(e.area, e.kind === 'frost' ? 0xa9dcf0 : e.kind === 'smoke' ? 0xa2a5b6 : e.kind === 'acid' || e.kind === 'vial' ? 0xb7d46f : 0xf79a6b)
          break
        case 'collect':
          await this.rise(`i_${e.kind}`, e.at)
          break
        case 'activate':
          await this.burst([e.at], 0xf3c34a)
          break
        case 'destroy': {
          const actor = this.actors.get(e.id)
          if (actor) void this.fade(actor)
          break
        }
        case 'transform':
          await this.burst([e.at], 0xe2503f)
          break
        case 'revive':
          await this.burst([e.at], 0xb7d46f)
          break
        case 'swap':
          await this.burst([e.a, e.b], 0xd6a0dc)
          break
        case 'use':
          await this.burst([after.player], 0xf3c34a)
          break
        case 'shield':
          await this.burst([after.player], 0xa9dcf0)
          break
        case 'death':
          await this.fall(after)
          break
        default:
      }
    }
    this.sync(after)
  }

  /** The tile under a pointer, or -1. */
  tileFromPointer(clientX: number, clientY: number): number {
    if (!this.world) return -1
    const box = this.game.canvas.getBoundingClientRect()
    const camera = this.scene.cameras.main
    const ratio = this.game.canvas.width / box.width
    return tileAt(this.world.core,
      ((clientX - box.left) * ratio) / this.zoom + camera.scrollX,
      ((clientY - box.top) * ratio) / this.zoom + camera.scrollY)
  }

  private resize(): void {
    const ratio = window.devicePixelRatio || 1
    const width = Math.max(1, Math.round(this.host.clientWidth * ratio))
    const height = Math.max(1, Math.round(this.host.clientHeight * ratio))
    this.scene.scale.setZoom(1 / ratio)
    this.scene.scale.resize(width, height)
    // At zoom 1 Phaser leaves the canvas's old CSS size in place.
    Object.assign(this.game.canvas.style, { width: `${width / ratio}px`, height: `${height / ratio}px` })
    if (!this.world) return
    const size = this.world.core
    const bounds = boardBounds(size)
    this.zoom = pickZoom(size, width, height)
    this.scene.cameras.main.setSize(width, height).setZoom(this.zoom).setScroll(
      Math.round(bounds.left - (width / this.zoom - bounds.width) / 2),
      Math.round(bounds.top - (height / this.zoom - bounds.height) / 2),
    )
  }

  private origin(tile: number): { x: number; y: number; row: number } {
    const size = this.world!.core
    const x = xOf(size, tile)
    const y = yOf(size, tile)
    return { ...tileToScreen(x, y), row: x + y }
  }

  /** An image whose bottom edge sits `base` pixels under the tile's top corner. */
  private tileImage(name: string, tile: number, layer: number, base = SLAB): Phaser.GameObjects.Image {
    const { x, y, row } = this.origin(tile)
    const frames = framesOf(name)
    const image = this.scene.add.image(x, y + base, 'atlas', frames[0]).setOrigin(0.5, 1).setDepth(row * 10 + layer)
    if (frames.length > 1) this.animated.push({ image, frames })
    return image
  }

  private drawGround({ core }: World): void {
    for (const g of this.ground) g.destroy()
    this.animated = this.animated.filter((a) => a.image.active)
    const timers = new Set(core.timers.map((t) => `${t.kind}@${t.at}`))
    this.ground = core.terrain.map((t, i) => {
      const tall = t === 'wall' || t === 'door'
      const themed = tall || t === 'door_open' ? `t_${t}${this.theme}`
        : t === 'floor' ? `t_floor_${'aaabac'[(i * 7 + core.w * 3) % 6]}${this.theme}`
          : t === 'lava' && timers.has(`frozen@${i}`) ? 't_frozen' : `t_${t}`
      return this.tileImage(themed, i, tall ? DEPTH.actor : DEPTH.ground)
    })
    for (const c of core.corpses) this.ground.push(this.tileImage('bones', c.at, DEPTH.overlay, 12))
  }

  private drawOverlays(world: World): void {
    const { core } = world
    for (const o of this.overlays) o.destroy()
    this.overlays = []
    const { tiles } = evaluate(core)
    const add = (name: string, i: number, layer: number = DEPTH.overlay, base = 15): void => {
      this.overlays.push(this.tileImage(name, i, layer, base))
    }
    tiles.forEach((t, i) => {
      if (core.terrain[i] === 'wall' || core.terrain[i] === 'door') return
      if (t.lit) add('o_lit', i)
      if (t.blocked.some((c) => c.rule === 'R24')) add('o_web', i)
      else if (t.blocked.some((c) => c.category !== 'terrain')) add('o_blocked', i)
      // Ground that is itself the hazard keeps its own look, so a source differs from the tiles it threatens.
      if (t.deadly.length && !exposure(world, i).deadly.length) add('o_safe', i)
      else if (t.deadly.length) add(t.deadly.some((c) => c.category === 'terrain' && c.from[0] === i) ? 'o_deadly_edge' : 'o_deadly', i)
      else if (t.countered.length) add('o_safe', i)
    })
    if (world.status === 'playing') for (const i of nextGas(core)) if (!core.gas.includes(i)) add('o_omen', i, DEPTH.mark)
    if (world.status === 'playing') for (const e of forecast(world)) {
      if (!('at' in e)) continue
      add('o_omen', e.at, DEPTH.mark)
      add('o_omen_up', e.at, DEPTH.actor + 1, -11)
    }
    for (const i of core.gas) add('o_gas', i, DEPTH.low, 17)
    for (const t of core.timers) if (t.kind === 'smoke') add('o_smoke', t.at, DEPTH.actor, 14)
  }

  private makeActor(name: string, tile: number, layer: number): Actor {
    const raised = name.startsWith('c_') || name.startsWith('hero') || name.startsWith('i_')
    const actor: Actor = {
      image: this.tileImage(name, tile, layer, 12),
      shadow: raised ? this.tileImage('o_shade', tile, DEPTH.mark, 13) : null,
      tile,
    }
    if (name.startsWith('i_')) actor.shadow?.setScale(0.6)
    return actor
  }

  private put(actor: Actor, tile: number, large = false): void {
    actor.tile = tile
    const { x, y, row } = this.origin(tile)
    const lift = actor.image.frame.name.startsWith('i_') ? 11 : 12
    actor.image.setPosition(x, y + lift + (large ? 12 : 0)).setDepth((row + (large ? 2 : 0)) * 10 + DEPTH.actor)
    actor.shadow?.setPosition(x, y + 13 + (large ? 12 : 0)).setDepth(row * 10 + DEPTH.mark).setScale(large ? 2 : actor.shadow.scaleX)
  }

  private dress(image: Phaser.GameObjects.Image, name: string): void {
    const frames = framesOf(name)
    if (frames.length === 1) {
      if (image.frame.name !== name) image.setFrame(name)
      this.animated = this.animated.filter((a) => a.image !== image)
    } else if (!this.animated.some((a) => a.image === image && a.frames[0] === frames[0])) {
      this.animated = this.animated.filter((a) => a.image !== image)
      this.animated.push({ image, frames })
    }
  }

  private drop(actor: Actor): void {
    actor.image.destroy()
    actor.shadow?.destroy()
  }

  /** Flickers fire and water, and lets creatures breathe by one pixel. */
  private animate(): void {
    if (this.calm.matches) return
    this.tick++
    for (const a of this.animated) if (a.image.active) a.image.setFrame(a.frames[this.tick % a.frames.length])
    if (!this.world) return
    const { creatures } = evaluate(this.world.core)
    for (const [id, actor] of this.actors) {
      if (!creatures.has(id) || !creatures.get(id)!.active) continue
      actor.image.setOrigin(0.5, 1 + ((this.tick + actor.tile * 3) % 10 < 5 ? 0 : 1 / actor.image.height))
    }
  }

  private tween(targets: object, props: object, duration: number, ease = 'Sine.easeInOut'): Promise<void> {
    if (this.calm.matches || document.hidden) {
      Object.assign(targets, Object.fromEntries(Object.entries(props).filter(([, v]) => typeof v === 'number')))
      return Promise.resolve()
    }
    return new Promise((resolve) => {
      this.scene.tweens.add({ targets, ...props, duration, ease, onComplete: () => resolve() })
      setTimeout(resolve, duration + 250)
    })
  }

  private async walk(from: number, to: number, high: boolean): Promise<void> {
    if (!this.hero) return
    const a = this.origin(from)
    const b = this.origin(to)
    const { image, shadow } = this.hero
    // North and west lead away from the viewer. The lantern hand swaps sides with the direction.
    this.dress(image, b.y < a.y ? 'hero_back' : 'hero_front')
    image.setFlipX(b.x < a.x).setDepth(Math.max(a.row, b.row) * 10 + DEPTH.actor)
    const time = high ? 260 : 130
    if (shadow) void this.tween(shadow, { x: b.x, y: b.y + 13 }, time)
    const hop = { t: 0 }
    const lift = high ? 18 : 5
    await this.tween(hop, {
      t: 1,
      onUpdate: () => image.setPosition(Math.round(a.x + (b.x - a.x) * hop.t), Math.round(a.y + 12 + (b.y - a.y) * hop.t - Math.sin(hop.t * Math.PI) * lift)),
    }, time)
    this.put(this.hero, to)
  }

  private async lob(from: number, to: number, name: string): Promise<void> {
    const a = this.origin(from)
    const b = this.origin(to)
    const image = this.scene.add.image(a.x, a.y, 'atlas', name).setDepth(FX_DEPTH)
    const arc = { t: 0 }
    await this.tween(arc, {
      t: 1,
      onUpdate: () => image.setPosition(a.x + (b.x - a.x) * arc.t, a.y - 6 + (b.y - a.y) * arc.t - Math.sin(arc.t * Math.PI) * 26).setAngle(arc.t * 360),
    }, 300, 'Linear')
    image.destroy()
  }

  /** Square sparks rising from tiles. */
  private async burst(tiles: readonly number[], color: number): Promise<void> {
    if (this.calm.matches) return
    await Promise.all(tiles.flatMap((tile, n) => {
      const { x, y } = this.origin(tile)
      return [0, 1, 2, 3, 4].map((k) => {
        const spark = this.scene.add.rectangle(x + ((k * 7 + n * 3) % 21) - 10, y + 7 + ((k * 5) % 7) - 3, 2 + (k % 2), 2 + (k % 2), color).setDepth(FX_DEPTH)
        return this.tween(spark, { y: spark.y - 10 - ((k * 11 + n * 5) % 14), alpha: 0 }, 260 + k * 25, 'Quad.easeOut').then(() => spark.destroy())
      })
    }))
  }

  private async rise(name: string, tile: number): Promise<void> {
    const { x, y } = this.origin(tile)
    for (const [id, a] of this.actors) if (a.tile === tile && a.image.frame.name === name) { this.drop(a); this.actors.delete(id) }
    const image = this.scene.add.image(x, y - 8, 'atlas', name).setDepth(FX_DEPTH)
    void this.tween(image, { y: y - 34, alpha: 0 }, 420, 'Quad.easeOut').then(() => image.destroy())
  }

  private async fade(actor: Actor): Promise<void> {
    actor.image.setTint(0xf79a6b)
    await this.tween(actor.image, { alpha: 0, y: actor.image.y + 3 }, 220)
  }

  private async fall(after: World): Promise<void> {
    if (!this.hero) return
    this.put(this.hero, after.player)
    this.hero.image.setTint(0xe2503f)
    if (!this.calm.matches) this.scene.cameras.main.shake(160, 0.004)
    await this.tween(this.hero.image, { y: this.hero.image.y - 5 }, 120)
    this.hero.image.clearTint()
    this.dress(this.hero.image, 'hero_fallen')
    this.put(this.hero, after.player)
    await this.burst([after.player], 0xe2503f)
  }

  /** Square dots from a source to the tile it affects. */
  private dottedLine(from: number, to: number): Phaser.GameObjects.Graphics {
    const a = this.origin(from)
    const b = this.origin(to)
    const g = this.scene.add.graphics().setDepth(FX_DEPTH - 1).fillStyle(0xf3c34a, 1)
    const steps = Math.max(1, Math.round(Math.hypot(b.x - a.x, b.y - a.y) / 5))
    for (let k = 1; k < steps; k++) g.fillRect(Math.round(a.x + ((b.x - a.x) * k) / steps) - 1, Math.round(a.y + 7 + ((b.y - a.y) * k) / steps) - 1, 2, 2)
    return g
  }
}
