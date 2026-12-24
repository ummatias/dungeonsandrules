import { CREATURES, FIXTURES, ITEMS, TERRAIN } from '../engine/catalog'
import { DIRS, next, orth } from '../engine/grid'
import { ruleTitle } from '../engine/rules'
import { step, TREASURE } from '../engine/step'
import type { Action, Dir, ItemKind, World } from '../engine/types'
import type { Board } from '../render/board'
import { icon, spriteOf } from '../render/frames'
import { haul } from '../run/run'
import { aimedAction, aimTargets, isAimed } from './aim'
import { fill, h } from './dom'
import { affectedBy, describeTile, foresee, walkPath, type TileCard } from './inspect'
import { StuckWatch } from './stuck'

const KEYS: Readonly<Record<string, Dir>> = {
  ArrowUp: 'N', ArrowRight: 'E', ArrowDown: 'S', ArrowLeft: 'W', w: 'N', d: 'E', s: 'S', a: 'W',
}
const PAD: readonly { dir: Dir; label: string; arrow: string }[] = [
  { dir: 'W', label: 'Move up-left', arrow: '↖' }, { dir: 'N', label: 'Move up-right', arrow: '↗' },
  { dir: 'S', label: 'Move down-left', arrow: '↙' }, { dir: 'E', label: 'Move down-right', arrow: '↘' },
]
const STATE_LABEL = { safe: 'Safe', deadly: 'Deadly', blocked: 'Blocked', protected: 'Protected' } as const

export interface RoomOptions {
  readonly world: World
  readonly title: string
  readonly place: string
  readonly theme: number
  readonly restarted: boolean
  readonly hint?: string
  readonly onAction: (action: Action, world: World) => void
  readonly onEnd: (world: World) => void
  readonly onRestart: () => void
  readonly onLeave: () => void
}

type Mode = { readonly type: 'move' } | { readonly type: 'inspect' } | { readonly type: 'aim'; readonly item: ItemKind; readonly first: number | null }

/** One room: shows the board, explains tiles, and turns input into actions. */
export class RoomScreen {
  readonly root: HTMLElement
  private world: World
  private mode: Mode = { type: 'move' }
  private cursor: number
  /** A deadly action already explained once. Repeating it commits. */
  private armed: string | null = null
  private busy = false
  private queued: Action | null = null
  private stuck = false
  private readonly watch = new StuckWatch(() => this.showStuck())
  private readonly card = h('section', { class: 'card', 'aria-live': 'polite', 'aria-label': 'Rule card' })
  private readonly legend = h('section', { class: 'legend', 'aria-label': 'In this room' })
  private readonly satchel = h('div', { class: 'satchel', role: 'group', 'aria-label': 'Satchel' })
  private readonly side = h('aside', { class: 'side' }, this.card, this.legend)
  private readonly notice = h('div', { class: 'notice', role: 'status' })
  private readonly purse = h('span', { class: 'haul', role: 'img' })
  private readonly stage: HTMLElement
  private readonly onKey = (e: KeyboardEvent): void => this.key(e)

  constructor(private readonly board: Board, boardHost: HTMLElement, private readonly options: RoomOptions) {
    this.world = options.world
    this.cursor = this.world.player
    this.stage = h('div', {
      class: 'stage', tabindex: '0', role: 'group',
      'aria-label': 'Room board. Arrow keys move. Press Q to inspect tiles.',
      onpointermove: (e: PointerEvent) => { if (e.pointerType === 'mouse') this.hover(e) },
      onpointerleave: () => { if (!this.busy && this.world.status === 'playing') this.focus(this.mode.type === 'move' ? this.world.player : this.cursor) },
      onclick: (e: PointerEvent) => this.tap(e),
    }, boardHost)
    this.root = h('main', { class: 'room' },
      h('header', { class: 'bar' },
        h('div', {}, h('p', { class: 'place' }, options.place), h('h1', {}, options.title)),
        this.purse,
        h('div', { class: 'tools' },
          h('button', { class: 'quiet', onclick: () => options.onRestart() }, 'Restart room'),
          h('button', { class: 'quiet', onclick: () => options.onLeave() }, 'Menu'))),
      h('div', { class: 'play' }, this.stage, this.notice),
      this.side,
      h('footer', { class: 'controls' }, this.satchel,
        h('div', { class: 'pad', role: 'group', 'aria-label': 'Movement' },
          ...PAD.map(({ dir, label, arrow }) => h('button', { class: `pad-${dir}`, 'aria-label': label, onclick: () => this.steer(dir) }, arrow)))))
    window.addEventListener('keydown', this.onKey)
    board.load(this.world, options.theme)
    this.refresh()
    if (options.restarted) this.say('The room is exactly as you first found it. It gives no reward this time.')
    else if (options.hint) this.say(options.hint)
    // Carried tools can never make a proven room unwinnable, so the first check waits for the first action.
  }

  /** Replaces the side panel with a report. The board stays visible, so the player can see what happened. */
  showReport(report: HTMLElement): void {
    this.root.classList.add('ended')
    this.say('')
    fill(this.side, report)
    const causes = this.world.death?.causes
    if (causes) this.board.mark({ focus: this.world.player, sources: [...new Set(causes.flatMap((c) => c.from))].filter((t) => t !== this.world.player) })
    report.querySelector<HTMLElement>('button')?.focus()
  }

  destroy(): void {
    window.removeEventListener('keydown', this.onKey)
    this.watch.destroy()
  }

  private key(e: KeyboardEvent): void {
    if (this.world.status !== 'playing' || e.ctrlKey || e.metaKey || e.altKey || document.querySelector('dialog[open]')) return
    const onButton = e.target instanceof HTMLElement && e.target.closest('button, a, input') !== null
    const name = e.key.length === 1 ? e.key.toLowerCase() : e.key
    const dir = KEYS[name]
    const tools = this.tools()
    if (dir) this.steer(dir)
    else if (name === 'Enter' && !onButton && this.mode.type !== 'move') this.confirm(this.cursor)
    else if (name === ' ' && !onButton) this.act({ type: 'wait' })
    else if (name === 'e') this.interactNearby()
    else if (name === 'q') this.setMode(this.mode.type === 'inspect' ? { type: 'move' } : { type: 'inspect' })
    else if (name === 'r') this.options.onRestart()
    else if (name === 'Escape') this.setMode({ type: 'move' })
    else if (/^[1-9]$/.test(name) && tools[Number(name) - 1]) this.choose(tools[Number(name) - 1])
    else return
    e.preventDefault()
  }

  /** Arrow input: moves the explorer, or the cursor while inspecting or aiming. */
  private steer(dir: Dir): void {
    if (this.mode.type === 'move') {
      this.act({ type: 'move', dir })
      return
    }
    const to = next(this.world.core, this.cursor, dir)
    if (to >= 0) this.focus(to)
  }

  private hover(e: PointerEvent): void {
    if (this.world.status !== 'playing') return
    const tile = this.board.tileFromPointer(e.clientX, e.clientY)
    if (tile >= 0 && tile !== this.cursor && !this.busy) this.focus(tile)
  }

  private tap(e: PointerEvent): void {
    const tile = this.board.tileFromPointer(e.clientX, e.clientY)
    if (tile < 0 || this.busy || this.world.status !== 'playing') return
    if (this.mode.type === 'aim') {
      // A finger has no hover, so its first tap previews and its second confirms.
      if (e.pointerType !== 'mouse' && tile !== this.cursor) this.focus(tile)
      else this.confirm(tile)
      return
    }
    const dir = DIRS.find((d) => next(this.world.core, this.world.player, d) === tile)
    const fixture = this.world.core.entities.some((f) => f.type === 'fixture' && f.at === tile)
    if (this.mode.type === 'move' && dir && fixture && describeTile(this.world, tile).state === 'blocked') this.act({ type: 'interact', target: tile })
    else if (this.mode.type === 'move' && dir) this.act({ type: 'move', dir })
    else this.focus(tile)
  }

  private confirm(tile: number): void {
    if (this.mode.type !== 'aim') return
    const { item, first } = this.mode
    const action = aimedAction(this.world, item, tile, first)
    if (action) {
      this.act(action)
      return
    }
    if (!aimTargets(this.world, item, null).includes(tile)) {
      this.say('Choose one of the marked creatures first.')
      return
    }
    this.mode = { type: 'aim', item, first: tile }
    this.say('Now choose the creature to swap it with.')
    this.focus(tile)
  }

  private interactNearby(): void {
    const beside = orth(this.world.core, this.world.player)
    const target = this.world.core.entities.find((f) => f.type === 'fixture' && beside.includes(f.at) && describeTile(this.world, f.at).state === 'blocked')
    if (target) this.act({ type: 'interact', target: target.at })
    else this.say('There is nothing to use beside you.')
  }

  private choose(item: ItemKind): void {
    if (this.mode.type === 'aim' && this.mode.item === item) this.setMode({ type: 'move' })
    else if (isAimed(item)) this.setMode({ type: 'aim', item, first: null })
    else this.act({ type: 'use', item })
  }

  private setMode(mode: Mode): void {
    this.mode = mode
    this.armed = null
    this.say('')
    this.cursor = this.world.player
    if (mode.type === 'aim') {
      const targets = aimTargets(this.world, mode.item, mode.first)
      if (!targets.length) {
        this.mode = { type: 'move' }
        this.say(`There is nowhere to use the ${ITEMS[mode.item]!.name} from here.`)
      }
    }
    this.renderSatchel()
    this.focus(this.cursor)
    this.stage.focus({ preventScroll: true })
  }

  /** Commits an action. A deadly one is explained first and needs repeating. */
  private act(action: Action): void {
    if (this.world.status !== 'playing') return
    if (this.busy) {
      this.queued = action
      return
    }
    const forecast = foresee(this.world, action)
    if (forecast.kind === 'refused') {
      this.armed = null
      this.say(forecast.reason)
      if (action.type === 'move') this.focus(Math.max(0, next(this.world.core, this.world.player, action.dir)) || this.world.player)
      return
    }
    const id = JSON.stringify(action)
    if (forecast.kind === 'deadly' && this.armed !== id) {
      this.focus(forecast.world.player)
      this.armed = id
      this.say(`${forecast.causes[0].text} Do it again to go ahead and die.`, 'danger')
      return
    }
    void this.commit(action)
  }

  private async commit(action: Action): Promise<void> {
    const result = step(this.world, action)
    if (!result.ok) return
    this.busy = true
    this.armed = null
    this.watch.cancel()
    this.mode = { type: 'move' }
    this.say('')
    this.board.mark({})
    this.world = result.world
    this.root.dataset.busy = 'true'
    this.options.onAction(action, result.world)
    await this.board.play(result.events, result.world)
    this.busy = false
    this.refresh()
    if (this.world.status !== 'playing') {
      this.options.onEnd(this.world)
      return
    }
    this.watch.check(this.world)
    const queued = this.queued
    this.queued = null
    if (queued) this.act(queued)
  }

  private async walkTo(path: readonly Dir[]): Promise<void> {
    for (const dir of path) {
      if (this.world.status !== 'playing' || foresee(this.world, { type: 'move', dir }).kind !== 'fine') return
      await this.commit({ type: 'move', dir })
    }
  }

  private refresh(): void {
    Object.assign(this.root.dataset, { player: this.world.player, status: this.world.status, busy: 'false' })
    this.cursor = this.world.player
    this.renderSatchel()
    this.renderLegend()
    this.focus(this.cursor)
  }

  private focus(tile: number): void {
    this.cursor = tile
    this.armed = null
    const card = describeTile(this.world, tile)
    let preview: World | null = null
    let targets: number[] = []
    if (this.mode.type === 'aim') {
      const { item, first } = this.mode
      targets = aimTargets(this.world, item, first)
      const action = aimedAction(this.world, item, tile, first)
      const f = action && foresee(this.world, action)
      if (f && f.kind !== 'refused') preview = f.world
    }
    this.board.sync(this.world, preview)
    const area = card.entity?.type === 'creature' && !preview ? affectedBy(this.world, card.entity.id).filter((t) => t !== tile) : []
    this.board.mark({ focus: tile, sources: preview ? [] : [...card.sources, ...card.links], area, targets })
    this.renderCard(card, preview !== null)
  }

  private renderCard(card: TileCard, previewing: boolean): void {
    const aiming = this.mode.type === 'aim' ? ITEMS[this.mode.item]! : null
    const here = card.tile === this.world.player
    fill(this.card,
      aiming && h('p', { class: 'aim' }, previewing ? `Preview: ${aiming.name}. The board shows the result.` : `Choose a marked tile for the ${aiming.name}.`),
      h('div', { class: `state ${card.state}` }, STATE_LABEL[card.state]),
      h('div', { class: 'subject' },
        card.entity && icon(spriteOf(card.entity), 2),
        h('div', {}, h('h2', {}, here && !card.entity ? 'You are here' : card.name), h('p', {}, here && !card.entity ? `${card.name}. ${card.text}` : card.text))),
      ...card.omens.map((o) => h('p', { class: 'cause omen' }, o)),
      ...card.causes.filter((c) => c.rule !== 'R46').map((c) => h('p', { class: `cause ${card.state}` }, h('strong', {}, ruleTitle(c.rule)), c.text)),
      ...card.countered.map((c) => h('p', { class: 'cause protected' }, h('strong', {}, ruleTitle(c.rule)), `${c.cause.text} ${c.text}`)),
      ...card.wards.map((w) => h('p', { class: 'cause protected' }, h('strong', {}, ITEMS[w.item]!.name), `${w.cause.text} ${w.text}`)),
      ...card.notes.map((n) => h('p', { class: 'note' }, n)),
      this.mode.type !== 'aim' && this.walkButton(card))
  }

  private walkButton(card: TileCard): HTMLElement | null {
    const near = orth(this.world.core, this.world.player).includes(card.tile)
    if (card.tile === this.world.player || card.state === 'blocked' || card.state === 'deadly' || this.busy) return null
    const path = walkPath(this.world, card.tile)
    if (!path) return h('p', { class: 'note' }, 'No safe walk leads here right now.')
    if (near) return null
    return h('button', { class: 'walk', onclick: () => void this.walkTo(path) }, `Walk here (${path.length} steps)`)
  }

  private tools(): ItemKind[] {
    return (Object.keys(this.world.inventory) as ItemKind[]).filter((k) => this.world.inventory[k] && !TREASURE.has(k))
  }

  private renderSatchel(): void {
    const { inventory } = this.world
    fill(this.purse, icon('i_gold', 1), String(haul(inventory)))
    this.purse.setAttribute('aria-label', `Haul: ${haul(inventory)}`)
    const tools = this.tools()
    fill(this.satchel, ...(tools.length ? tools.map((item, n) => h('button', {
      class: 'item', 'aria-pressed': this.mode.type === 'aim' && this.mode.item === item ? 'true' : 'false',
      'aria-label': `${ITEMS[item]!.name}${inventory[item]! > 1 ? `, ${inventory[item]} left` : ''}`,
      title: ITEMS[item]!.text, onclick: () => this.choose(item),
    }, icon(`i_${item}`, 2), h('span', {}, ITEMS[item]!.name), h('small', {}, inventory[item]! > 1 ? `×${inventory[item]}` : '', n < 9 && h('kbd', {}, String(n + 1)))))
      : [h('p', { class: 'empty' }, 'Your satchel is empty. Walk over a tool to pick it up.')]))
  }

  /** Everything in the room that has a rule, so the whole puzzle can be read before moving. */
  private renderLegend(): void {
    const { core } = this.world
    const seen = new Map<string, { name: string; text: string; sprite: string; tiles: number[] }>()
    const add = (key: string, entry: { name: string; text: string } | undefined, sprite: string, tile: number): void => {
      if (!entry) return
      const row = seen.get(key) ?? { ...entry, sprite, tiles: [] }
      row.tiles.push(tile)
      seen.set(key, row)
    }
    for (const e of core.entities) {
      if (e.type === 'creature') add(e.kind, CREATURES[e.kind], spriteOf(e), e.at)
      else if (e.type === 'fixture') add(`f-${e.kind}`, FIXTURES[e.kind], spriteOf(e), e.at)
      else if (!TREASURE.has(e.kind) || e.kind === 'scroll') add(`i-${e.kind}`, ITEMS[e.kind], spriteOf(e), e.at)
    }
    core.terrain.forEach((t, i) => {
      if (['floor', 'wall', 'rubble', 'moss', 'ash', 'exit', 'door_open'].includes(t)) return
      add(`t-${t}`, TERRAIN[t], t === 'door' ? `t_door${this.options.theme}` : `t_${t}`, i)
    })
    fill(this.legend, h('h2', {}, 'In this room'), h('ul', {}, ...[...seen.values()].map((row) => {
      let n = 0
      return h('li', {}, h('button', { onclick: () => this.focus(row.tiles[n++ % row.tiles.length]) },
        icon(row.sprite, 1), h('span', {}, h('strong', {}, row.name, row.tiles.length > 1 && h('em', {}, ` ×${row.tiles.length}`)), row.text)))
    })))
  }

  private say(text: string, tone = ''): void {
    if (this.stuck && !text) return
    this.stuck = false
    this.notice.className = `notice ${tone}`
    fill(this.notice, text)
  }

  private showStuck(): void {
    this.stuck = true
    this.notice.className = 'notice stuck'
    fill(this.notice, h('p', {}, 'This room can no longer be won from here. You can restart it as you found it, without its reward.'),
      h('button', { onclick: () => this.options.onRestart() }, 'Restart room'))
  }
}
