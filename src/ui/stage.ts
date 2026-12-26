import { xOf, yOf } from '../engine/grid'
import type { Page } from '../grid/page'
import type { Act, Beat } from '../grid/scene'
import { animateFrames, calm, icon, spriteOf } from '../render/frames'
import { h } from './dom'
import type { Point } from './iso'
import { way, type Place } from './place'
import { footstep, MAIN_SOUND, sounds, type SoundName } from './sound'

type Frames = Keyframe[] | PropertyIndexedKeyframes

const STEP_MS = 130
/** Thrown inside a scene that was skipped, to leave it at once. */
class Skipped extends Error {}

/** A sprite that can leave its cell. */
class Actor {
  readonly body: HTMLElement
  readonly el: HTMLElement
  /** `tile` is where it belongs. `floats` keeps it centred on its point in every view. */
  constructor(readonly home: Point, sprite: HTMLElement, readonly tile: number, readonly floats = false) {
    this.body = h('div', { class: 'body' }, sprite)
    this.el = h('div', { class: floats ? 'actor floats' : 'actor' }, this.body)
    this.el.style.left = `${home.x}px`
    this.el.style.top = `${home.y}px`
  }
  swap(sprite: string): void {
    this.body.replaceChildren(icon(sprite))
  }
}

/** Performs scenes on the layer of a place. The page itself only changes when a scene is over. */
export class Stage {
  private token = 0
  private done: (() => void) | null = null
  private running: Animation[] = []
  private hidden: HTMLElement[] = []
  private hero: Actor | null = null
  /** Creatures of the current scene, so that one can turn, fall or rise again across several beats. */
  private cast = new Map<number, Actor>()

  constructor(private readonly page: Page, private place: Place, private readonly isGone: (tile: number) => boolean) {}

  private get layer(): HTMLElement {
    return this.place.layer
  }
  /** Moves to another view. A scene that is still playing ends first. */
  moveTo(place: Place): void {
    this.skip()
    this.place = place
  }

  get busy(): boolean {
    return this.done !== null
  }

  /** Plays the beats and then calls `done`, exactly once, also when the scene is skipped. */
  play(beats: readonly Beat[], heroAt: number | null, done: () => void): void {
    this.skip()
    if (!beats.length || calm()) {
      this.tell(beats)
      done()
      return
    }
    this.done = done
    const token = ++this.token
    if (heroAt !== null) this.hero = this.add(new Actor(this.place.spot(heroAt), icon(this.place.hero.waiting), heroAt))
    void this.perform(beats, token)
  }

  /** Jumps to the end of the scene. */
  skip(): void {
    if (this.busy) sounds.hush()
    this.finish()
  }

  /** Drops the scene without finishing it, for when the screen goes away. */
  clear(): void {
    if (this.busy) sounds.hush()
    this.reset()
  }

  private finish(): void {
    const { done } = this
    this.reset()
    done?.()
  }
  private reset(): void {
    this.token++
    this.done = null
    for (const a of this.running) a.cancel()
    this.running = []
    this.layer.replaceChildren()
    for (const el of this.hidden) el.classList.remove('away')
    this.hidden = []
    this.cast.clear()
    this.hero = null
  }

  private async perform(beats: readonly Beat[], token: number): Promise<void> {
    try {
      for (const beat of beats) {
        await this[beat.act](beat)
        if (token !== this.token) return
      }
    } catch (e) {
      if (e instanceof Skipped) return
      // A scene is decoration. The game goes on without it.
      console.error(e)
    }
    // Sounds ring out when a scene ends by itself.
    if (token === this.token) this.finish()
  }

  // ---- Tools ----

  private sound(name: SoundName): void {
    sounds.play(name, { scene: true })
  }
  /** Without motion, the main sound of the step still says what happened. */
  private tell(beats: readonly Beat[]): void {
    const last = beats.findLast((b) => b.act !== 'walk') ?? beats.at(-1)
    if (last) sounds.play(last.act === 'walk' ? footstep(this.page.cells[last.at]) : MAIN_SOUND[last.act as Exclude<Act, 'walk'>])
  }

  private get size(): Point {
    return this.place.size
  }
  private add<T extends Actor>(actor: T): T {
    const order = this.place.order(this.place.spot(actor.tile))
    if (order !== null) actor.el.style.zIndex = String(order + 1)
    if (this.place.shadows && !actor.floats) actor.el.prepend(icon('t_shade'))
    this.layer.append(actor.el)
    return actor
  }
  /** Lifts what a cell shows onto the stage. */
  private actor(tile: number): Actor {
    let actor = this.cast.get(tile)
    if (!actor) {
      const { el, sprite, at, lies } = this.place.figure(tile)
      actor = this.add(new Actor(at, icon(sprite), tile, lies))
      // Ground stays under everything that stands.
      if (lies) actor.el.style.zIndex = '0'
      if (this.hero) this.layer.append(this.hero.el)
      this.cast.set(tile, actor)
      el.classList.add('away')
      this.hidden.push(el)
    }
    return actor
  }
  private async run(el: HTMLElement, frames: Frames, duration: number, options: KeyframeAnimationOptions = {}): Promise<void> {
    const token = this.token
    const animation = el.animate(frames, { duration, fill: 'forwards', easing: 'ease-in-out', ...options })
    this.running.push(animation)
    await animation.finished.catch(() => undefined)
    if (token !== this.token) throw new Skipped()
  }
  private wait(ms: number): Promise<void> {
    // Nothing that changes how the layer is drawn: things in front of a scene must stay there.
    return this.run(this.layer, { outlineOffset: ['0px', '0px'] }, ms)
  }
  /** Moves an actor to a point. It stays there. */
  private async go(actor: Actor, to: Point, duration: number, easing = 'ease-in-out'): Promise<void> {
    const order = this.place.order(to)
    await Promise.all([
      this.run(actor.el, [{ transform: `translate(${to.x - actor.home.x}px, ${to.y - actor.home.y}px)` }], duration, { easing }),
      // It passes behind and in front of others on its way.
      order !== null && this.run(actor.el, [{ zIndex: order + 1 }], duration, { easing }),
    ])
  }
  /** Plays a sprite effect on what a cell holds. */
  private async effect(name: string, tile: number, duration: number, { times = 1, scale = 1, dx = 0, dy = 0, turn = 0 } = {}): Promise<void> {
    const at = this.place.heart(tile)
    const sprite = icon(name)
    const actor = this.add(new Actor({ x: at.x + dx, y: at.y + dy }, sprite, tile, true))
    this.above(actor, tile)
    actor.body.style.transformOrigin = 'center'
    actor.body.style.transform = `rotate(${turn}deg) scale(${scale})`
    const animation = animateFrames(sprite, name, { duration: duration / times, iterations: times })
    this.running.push(animation)
    await this.wait(duration)
    actor.el.remove()
  }
  /** Draws something in front of everything else on a cell. */
  private above(actor: Actor, tile: number): void {
    const order = this.place.order(this.place.spot(tile))
    if (order !== null) actor.el.style.zIndex = String(order + 3)
  }
  /** Something small that flies from cell to cell. */
  private missile(name: string, from: number): Actor {
    return this.add(new Actor(this.place.heart(from), icon(name), from, true))
  }
  /** A line of light or sight along several cells. */
  private async beam(tiles: readonly number[], look: string, duration: number): Promise<void> {
    const points = tiles.map((t) => this.place.heart(t))
    const parts = points.slice(1).map((to, i) => {
      const from = points[i]
      const el = h('div', { class: `beam ${look}` })
      Object.assign(el.style, { left: `${from.x}px`, top: `${from.y}px`, width: `${Math.hypot(to.x - from.x, to.y - from.y)}px`, rotate: `${Math.atan2(to.y - from.y, to.x - from.x)}rad` })
      return el
    })
    this.layer.prepend(...parts)
    const each = (duration * 0.4) / Math.max(1, parts.length)
    await Promise.all(parts.map((el, i) => this.run(el, { transform: ['scaleX(0)', 'scaleX(1)'] }, each, { delay: i * each, fill: 'both', easing: 'linear' })))
    await Promise.all(parts.map((el) => this.run(el, { opacity: [1, 0.55, 1, 0] }, duration * 0.6)))
  }
  /** A wave that spreads over the floor. */
  private async ring(tile: number, look: string, reach: number, duration: number): Promise<void> {
    const at = this.place.floor(tile)
    const el = h('div', { class: `ring ${look}` })
    Object.assign(el.style, { left: `${at.x - reach}px`, top: `${at.y - reach}px`, width: `${reach * 2}px`, height: `${reach * 2}px`, scale: `1 ${this.place.squash}` })
    this.layer.prepend(el)
    await this.run(el, { transform: ['scale(.1)', 'scale(1)'], opacity: [1, 0] }, duration, { easing: 'ease-out' })
  }
  private shake(el: HTMLElement, by = 4, duration = 220): Promise<void> {
    return this.run(el, { translate: ['0', `${by}px`, `${-by}px`, `${by / 2}px`, '0'] }, duration, { fill: 'none' })
  }
  /** A point beside a cell, on the side of the cell something comes from. */
  private beside(tile: number, from: number, share = 0.45): Point {
    const { x, y } = way(this.page, tile, from)
    const c = this.place.spot(tile)
    const by = this.place.step(x * share, y * share)
    return { x: c.x + by.x, y: c.y + by.y }
  }
  /** How long a run between two cells takes. `short` is the part of a cell it stops short. */
  private pace(a: number, b: number, short = 0): number {
    return Math.min(620, 170 + Math.max(0, this.distance(a, b) - short) * 75)
  }
  private distance(a: number, b: number): number {
    return Math.abs(xOf(this.page, a) - xOf(this.page, b)) + Math.abs(yOf(this.page, a) - yOf(this.page, b))
  }
  private home(actor: Actor, duration = 200): Promise<void> {
    return this.go(actor, actor.home, duration)
  }
  /** A creature or item is destroyed. */
  private async fell(tile: number, how: 'flat' | 'topple' = 'topple'): Promise<void> {
    const actor = this.actor(tile)
    this.sound(how === 'flat' ? 'squash' : 'thud')
    await this.run(actor.body, how === 'flat'
      ? { transform: ['scale(1)', 'scale(1.5, .12)', 'scale(1.5, .12)'], opacity: [1, 1, 0] }
      : { transform: ['rotate(0)', 'rotate(90deg)', 'rotate(90deg) translateX(6px)'], opacity: [1, 1, 0] }, 340)
  }
  /** The explorer goes down. */
  private async heroFalls(): Promise<void> {
    if (!this.hero) return
    await this.shake(this.hero.body, 5, 160)
    this.hero.swap(this.place.hero.fallen)
    this.sound('thud')
    await this.wait(260)
  }

  // ---- Before the first step ----

  private async crush({ at, from, also = [at] }: Beat): Promise<void> {
    const giants = from.map((t) => this.actor(t))
    for (const t of also) this.actor(t)
    for (const g of giants) this.layer.append(g.el)
    await Promise.all(giants.map((g) => this.run(g.body, { transform: ['none', 'translateY(-8px)', 'none'] }, 190)))
    this.sound('stomp')
    const time = Math.max(...from.map((t) => this.pace(t, at)))
    await Promise.all([
      ...giants.map((g, i) => this.go(g, this.beside(at, from[i], 0.2), time, 'cubic-bezier(.6,0,.9,.6)')),
      ...giants.map((g) => this.run(g.body, { rotate: ['0deg', '-7deg', '7deg', '0deg'] }, time / 2, { iterations: 2, fill: 'none' })),
      ...also.map(async (t) => {
        // Each creature goes down as the nearer Giant reaches it.
        const reach = Math.min(...from.map((g) => this.distance(g, t) / Math.max(1, this.distance(g, at))))
        await this.wait(Math.max(1, time * Math.min(0.92, reach ** 0.6)))
        await this.fell(t, 'flat')
      }),
      ...[0.36, 0.7].map((share) => this.wait(time * share).then(() => this.sound('stomp'))),
    ])
    this.sound('crush')
    await Promise.all([
      this.shake(this.place.shaken, 5, 260),
      this.effect('fx_dust', at, 320, { scale: 1.6, dy: this.size.y * 0.1 }),
    ])
    await Promise.all(giants.map((g) => this.home(g, time * 0.7)))
  }
  private async fight({ at, from }: Beat): Promise<void> {
    const winner = this.actor(from[0])
    const loser = this.actor(at)
    this.layer.append(winner.el)
    await this.go(winner, this.beside(at, winner.tile), this.pace(winner.tile, at, 0.45))
    for (const turn of [0, 90]) {
      this.sound('slash')
      await Promise.all([this.effect('fx_slash', at, 190, { turn }), this.shake(loser.body, 4, 190), this.run(winner.body, { rotate: ['0deg', '16deg', '0deg'] }, 190)])
    }
    await this.fell(at)
    await this.home(winner)
  }
  private async bite({ at, from }: Beat): Promise<void> {
    const victim = this.actor(at)
    const biter = from.length ? this.actor(from[0]) : null
    if (biter) {
      this.layer.append(biter.el)
      await this.go(biter, this.beside(at, biter.tile, 0.3), 240, 'ease-in')
    }
    this.sound('bite')
    await Promise.all([this.effect('fx_hex', at, 320, { scale: 1.3 }), this.run(victim.body, { transform: ['scale(1)', 'scale(.7, 1.15)', 'scale(0, 1.3)'] }, 260)])
    victim.swap('c_vampire')
    await Promise.all([this.run(victim.body, { transform: ['scale(0, 1.3)', 'scale(1)'] }, 220), biter && this.home(biter)])
  }
  private async rise({ at, from }: Beat): Promise<void> {
    const risen = this.actor(at)
    this.sound('rise')
    if (from.length) await Promise.all([this.ring(from[0], 'green', this.size.x * 0.9, 380), this.shake(this.actor(from[0]).body, 2, 380)])
    await Promise.all([this.effect('fx_poison', at, 320), this.run(risen.body, { transform: ['translateY(14px) scale(1, .1)', 'none'], opacity: [0, 1] }, 340)])
  }
  private async vanish({ at }: Beat): Promise<void> {
    this.sound('vanish')
    await Promise.all([this.effect('fx_dust', at, 320), this.fell(at)])
  }

  // ---- Dangers held off ----

  private async light({ at, from }: Beat): Promise<void> {
    this.sound('light')
    await Promise.all(from.slice(0, 2).map((t) => this.beam([t, at], 'light', 520)))
  }
  private async hush({ at, from }: Beat): Promise<void> {
    this.sound('hush')
    await Promise.all([this.ring(from[0], 'blue', this.size.x, 420), this.beam([from[0], at], 'blue', 520)])
  }
  private async calm({ at, from }: Beat): Promise<void> {
    this.sound('calm')
    await Promise.all([this.ring(from[0], 'violet', this.size.x * 1.7, 620), this.effect('fx_spark', at, 480, { times: 2 })])
  }
  private async reflect({ at, from }: Beat): Promise<void> {
    const medusa = this.actor(at)
    if (from.length) {
      this.sound('gaze')
      await this.beam([at, from[0], at], 'green', 680)
    }
    await this.petrify(medusa)
  }
  private async silence({ at }: Beat): Promise<void> {
    await this.petrify(this.actor(at))
  }
  private petrify(actor: Actor): Promise<void> {
    this.sound('stone')
    return this.run(actor.body, { filter: ['grayscale(0) brightness(1)', 'grayscale(1) brightness(1.7)', 'grayscale(1) brightness(.9)'] }, 380)
  }

  // ---- The step ----

  private async walk({ at }: Beat): Promise<void> {
    const { hero } = this
    if (!hero) return
    this.layer.append(hero.el)
    hero.swap(this.place.facing(hero.tile, at))
    sounds.play(footstep(this.page.cells[at]))
    await Promise.all([this.go(hero, this.place.spot(at), STEP_MS, 'linear'), this.run(hero.body, { transform: ['none', 'translateY(-6px)', 'none'] }, STEP_MS)])
  }
  private async hop({ at }: Beat): Promise<void> {
    this.sound('vanish')
    await this.run(this.actor(at).body, { transform: ['none', 'translateY(-10px) scale(.9)', 'scale(0)'] }, 170)
  }
  private async leave(): Promise<void> {
    this.sound('leave')
    if (this.hero) await this.run(this.hero.body, { transform: ['none', 'translateY(8px) scale(.6)', 'translateY(16px) scale(0)'] }, 420)
  }
  private async take({ at }: Beat): Promise<void> {
    const got = this.actor(at)
    this.sound(/^(gold|gem)/.test(this.page.cells[at]) ? 'coin' : 'take')
    this.layer.append(got.el)
    await Promise.all([this.effect('fx_spark', at, 300, { dy: -this.size.y * 0.3 }), this.run(got.body, { transform: ['none', `translateY(${-this.size.y * 0.55}px)`, `translateY(${-this.size.y * 0.7}px) scale(.5)`], opacity: [1, 1, 0] }, 340)])
  }
  private async shoot({ at, from }: Beat): Promise<void> {
    const bow = this.actor(at)
    this.layer.append(bow.el)
    await this.run(bow.body, { transform: ['none', 'translateY(-14px) scale(1.25)'] }, 180)
    this.sound('shoot')
    await Promise.all(from.map(async (t) => {
      const target = this.actor(t)
      const arrow = this.missile('fx_arrow', at)
      const goal = this.place.heart(t)
      arrow.body.style.rotate = `${Math.atan2(goal.y - arrow.home.y, goal.x - arrow.home.x)}rad`
      await this.go(arrow, goal, 330, 'linear')
      arrow.el.remove()
      await Promise.all([this.shake(target.body), this.petrify(target)])
    }))
    await this.run(bow.body, { opacity: [1, 0] }, 120)
  }
  private async blast({ at, also = [] }: Beat): Promise<void> {
    const bottle = this.actor(at)
    this.layer.append(bottle.el)
    this.sound('throw')
    await this.run(bottle.body, { transform: ['none', 'translateY(-26px) rotate(200deg)', 'rotate(360deg)'], opacity: [1, 1, 0] }, 320)
    const hit = also.filter((t) => t !== at && !/^[gf]_/.test(spriteOf(this.page.cells[t])) && !this.isGone(t))
    this.sound('blast')
    await Promise.all([
      this.shake(this.place.shaken, 5, 260),
      this.effect('fx_blast', at, 420, { scale: 2.4 }),
      ...also.map((t) => this.effect('fx_flame', t, 560, { times: 2, scale: 1.2 })),
      ...hit.map((t) => this.fell(t)),
    ])
  }
  private async guard({ at }: Beat): Promise<void> {
    this.sound('guard')
    await this.ring(at, 'blue', this.size.x * 0.6, 380)
  }

  // ---- Bars ----

  /** The explorer starts towards a cell and is thrown back. */
  private async rebuff(at: number): Promise<void> {
    const { hero } = this
    if (!hero) return
    await this.go(hero, this.beside(at, hero.tile), 110, 'ease-out')
    this.sound('rebuff')
    await this.home(hero, 130)
  }
  private async web({ at, from }: Beat): Promise<void> {
    this.sound('web')
    await this.beam([from[0], at], 'web', 260)
    const web = this.missile('fx_web', at)
    this.above(web, at)
    await this.run(web.body, { transform: ['scale(.2)', 'scale(1.15)', 'scale(1)'] }, 170)
    await Promise.all([this.rebuff(at), this.shake(web.body, 3, 240)])
    await this.wait(160)
  }
  private async charge({ at, from }: Beat): Promise<void> {
    const beast = this.actor(from[0])
    this.sound('charge')
    this.layer.append(beast.el)
    const time = this.pace(beast.tile, at)
    await Promise.all([this.go(beast, this.place.spot(at), time, 'ease-in'), this.run(beast.body, { rotate: ['0deg', '-8deg', '8deg', '0deg'] }, time / 2, { iterations: 2 })])
    await Promise.all([this.effect('fx_dust', at, 260, { scale: 1.4 }), this.rebuff(at)])
    await this.home(beast, time * 0.7)
  }
  private async stone({ at, from }: Beat): Promise<void> {
    if (from.length && from[0] !== at) {
      this.sound('gaze')
      await this.beam([from[0], at], 'green', 420)
    }
    await this.petrify(this.actor(at))
    await this.rebuff(at)
  }

  // ---- Deaths ----

  private async strike({ at, from }: Beat): Promise<void> {
    const source = from[0] ?? at
    const killer = this.actor(source)
    this.layer.append(killer.el)
    this.sound('growl')
    if (source === at) await this.run(killer.body, { transform: ['none', 'translateY(-12px) scale(1.35)', 'translateY(-4px) scale(1.2)'] }, 210)
    else await this.go(killer, this.beside(at, killer.tile, 0.35), 200, 'ease-in')
    this.sound('slash')
    await Promise.all([this.effect('fx_slash', at, 200), this.shake(this.place.ground(at), 3)])
    await this.heroFalls()
    await Promise.all([this.home(killer), this.run(killer.body, { opacity: [1, source === at ? 0 : 1] }, 200)])
  }
  private async swarm({ at, from }: Beat): Promise<void> {
    // The nearest dozen are enough to fill a cell.
    const pack = [...from].sort((a, b) => this.distance(a, at) - this.distance(b, at)).slice(0, 12).map((t) => this.actor(t))
    this.sound('swarm')
    await Promise.all(pack.map((m, i) => this.go(m, this.beside(at, m.tile, 0.28 + (i % 3) * 0.08), this.pace(m.tile, at), 'ease-in')))
    this.sound('slash')
    await Promise.all([this.effect('fx_slash', at, 180), this.effect('fx_slash', at, 180, { turn: 90 }), this.shake(this.place.ground(at), 3)])
    await this.heroFalls()
    await Promise.all(pack.map((m) => this.home(m, 260)))
  }
  private async burn({ at, from }: Beat): Promise<void> {
    await Promise.all(from.filter((t) => t !== at).map(async (t) => {
      this.sound('ember')
      const ember = this.missile('fx_flame', t)
      await Promise.all([this.go(ember, this.place.heart(at), 260, 'ease-in'), this.run(ember.body, { transform: ['scale(.5)', 'translateY(-18px) scale(.9)', 'scale(1)'] }, 260)])
      ember.el.remove()
    }))
    const ground = this.actor(at)
    this.sound('burn')
    const { x } = this.size
    await Promise.all([
      this.run(ground.body, { filter: ['brightness(1)', 'brightness(1.5) sepia(1)', 'brightness(.25)'] }, 760),
      ...[-0.24, 0, 0.24].map((d, i) => this.effect('fx_flame', at, 760, { times: 3, scale: i === 1 ? 1.4 : 1, dx: d * x })),
      this.wait(300).then(() => this.heroFalls()),
    ])
    await this.effect('fx_dust', at, 240)
  }
  private async fall({ at }: Beat): Promise<void> {
    this.sound('fall')
    if (this.hero) await this.run(this.hero.body, { transform: ['none', 'translateY(-8px)', 'translateY(4px) scale(.55) rotate(120deg)', 'translateY(8px) scale(0) rotate(300deg)'] }, 560, { easing: 'ease-in' })
    await this.effect('fx_dust', at, 220, { scale: 0.7 })
  }
  private async impale({ at }: Beat): Promise<void> {
    const spikes = this.actor(at)
    this.sound('impale')
    await this.run(spikes.body, { transform: ['scale(1, .3)', 'scale(1, 1.35)', 'none'] }, 180, { easing: 'ease-out' })
    if (this.hero) await this.run(this.hero.body, { transform: ['none', 'translateY(-18px)', 'none'] }, 220)
    await this.heroFalls()
  }
  private async sink({ at }: Beat): Promise<void> {
    this.sound('sink')
    await Promise.all([
      this.hero && this.run(this.hero.body, { clipPath: ['inset(-20% 0 0 0)', 'inset(-20% 0 100% 0)'], transform: ['none', 'translateY(24px)'] }, 780, { easing: 'ease-in' }),
      this.effect('fx_poison', at, 780, { times: 2, dy: this.size.y * 0.12 }),
    ])
  }
  private async shock({ at, from }: Beat): Promise<void> {
    await Promise.all(from.slice(0, 2).map((t) => this.effect('fx_bolt', t, 200)))
    this.sound('shock')
    await Promise.all([this.effect('fx_bolt', at, 480, { times: 3, scale: 1.2 }), this.hero && this.run(this.hero.body, { filter: ['invert(0)', 'invert(1)', 'invert(0)', 'invert(1)', 'invert(0)'] }, 480, { easing: 'steps(5)' })])
    await this.heroFalls()
  }
  private async gaze({ at, from, path }: Beat): Promise<void> {
    this.sound('gaze')
    await this.beam(path ?? [from[0], at], 'red', 560)
    await this.heroFalls()
  }
  private async curse({ at, from }: Beat): Promise<void> {
    this.sound('curse')
    await Promise.all(from.filter((t) => t !== at).slice(0, 3).map((t) => this.beam([t, at], 'violet', 380)))
    const skull = this.missile('fx_skull', at)
    this.above(skull, at)
    await this.run(skull.body, { transform: [`translateY(${-this.size.y * 0.6}px) scale(.6)`, 'translateY(-8px) scale(1.5)', 'scale(1.8)'], opacity: [0, 1, 0] }, 520)
    await this.heroFalls()
  }
  private async poison({ at, from }: Beat): Promise<void> {
    this.sound('hiss')
    await Promise.all(from.slice(0, 2).map(async (t) => {
      const snake = this.actor(t)
      await this.go(snake, this.beside(at, snake.tile, 0.6), 150)
      await this.home(snake, 150)
    }))
    await this.effect('fx_poison', at, 520, { times: 2, scale: 1.4 })
    await this.heroFalls()
  }
  private async aura({ at, from }: Beat): Promise<void> {
    this.sound('aura')
    await Promise.all(from.slice(0, 2).map((t) => Promise.all([this.shake(this.actor(t).body, 3, 420), this.ring(t, 'violet', this.size.x * (this.distance(t, at) > 2 ? 2.6 : 1.6), 520)])))
    await this.effect('fx_hex', at, 320, { scale: 1.3 })
    await this.heroFalls()
  }
  private async wail({ from }: Beat): Promise<void> {
    this.sound('wail')
    await Promise.all([0, 130, 260].map(async (ms) => {
      await this.wait(ms + 1)
      await this.ring(from[0], 'bone', this.size.x * 1.6, 420)
    }))
    await this.heroFalls()
  }
  private async dark({ at, from }: Beat): Promise<void> {
    this.sound('dark')
    await this.beam([from[0], at], 'blue', 380)
    const shade = this.add(new Actor(this.place.floor(at), icon(this.place.shade), at, true))
    await this.run(shade.body, { transform: ['scale(.3)', 'scale(1.15)'], opacity: [0, 1] }, 420)
    if (this.hero) this.hero.swap(this.place.hero.fallen)
    await this.run(shade.body, { opacity: [1, 0] }, 260)
  }
}
