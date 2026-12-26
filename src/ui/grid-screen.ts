import { evaluate } from '../engine/evaluate'
import { next, orth, xOf, yOf } from '../engine/grid'
import type { Dir } from '../engine/types'
import { content, KINDS, type Kind } from '../grid/content'
import type { Page } from '../grid/page'
import { explain, whySafe, type Outcome, type Reason } from '../grid/play'
import { ruleTitle } from '../engine/rules'
import { replay, sceneOf } from '../grid/scene'
import { calm, icon } from '../render/frames'
import {
  floorName, gridOf, isInfinite, mark, reasonsFor, retry, settledOf, stepTo, treasure, worldOf, type FloorResult, type Mark, type RunState,
} from '../run/run'
import { cellStates } from './cell-state'
import { h, fill } from './dom'
import { IsoBoard } from './iso-board'
import { flatPlace, type Place } from './place'
import { art, face, pencil } from './sheet'
import { soundButton, sounds } from './sound'
import { Stage } from './stage'
import { recall, remember } from '../run/storage'
import { chooseView, firstView, isNarrow, type View } from './view-choice'

const KEYS: Readonly<Record<string, Dir>> = {
  ArrowUp: 'N', ArrowRight: 'E', ArrowDown: 'S', ArrowLeft: 'W', w: 'N', d: 'E', s: 'S', a: 'W',
}
/** How far down the visible page the explorer is kept. */
const VIEW_LINE = 0.4
const ZOOM_KEY = 'rulesanddungeons.zoom'

interface Options {
  readonly get: () => RunState
  readonly set: (run: RunState) => void
  readonly hint?: string
  readonly onNext: () => void
  readonly onNew: () => void
  readonly onTitle: () => void
}

/** One floor: the page, the rule of the cell being read, and the rules in use. */
export class GridScreen {
  readonly root: HTMLElement
  private readonly page: Page
  private readonly cells: HTMLButtonElement[]
  private readonly line: ReturnType<typeof pencil>
  private readonly stage: Stage
  private readonly desk: HTMLElement
  private readonly flat: Place
  /** Drawn the first time it is wanted. */
  private board: IsoBoard | null = null
  private view: View = 'flat'
  private readonly viewButton = h('button', { class: 'quiet view', onclick: () => this.switchView() })
  /** Cells whose scene has played, so a retry over known ground stays quick. */
  private readonly watched = new Set<number>()
  private readonly card = h('section', { class: 'card', 'aria-label': 'Célula selecionada' })
  private readonly status = h('p', { class: 'status', role: 'status' })
  private readonly stats = h('p', { class: 'stats' })
  /** The cell the keyboard is on. */
  private cursor: number
  /** The cell under the mouse, read without moving the cursor. */
  private peek = -1
  /** A bar the player just ran into. */
  private bump: { tile: number; reasons: readonly Reason[] } | null = null
  private spotted: Kind | null = null
  private pointer = 'mouse'
  private mouse = ''

  constructor(private readonly options: Options) {
    this.page = gridOf(this.run).page
    this.cursor = worldOf(this.run).player
    this.line = pencil(this.page)
    this.cells = this.page.cells.map((kind, i) => h('button', {
      class: `cell k-${kind}`, role: 'gridcell', tabindex: -1, 'data-tile': i,
      onpointerdown: (e: PointerEvent) => { this.pointer = e.pointerType },
      onpointermove: (e: PointerEvent) => this.hover(e, i),
      onclick: () => this.press(i),
      oncontextmenu: (e: Event) => { e.preventDefault(); if (this.pointer === 'mouse') this.cycle(i) },
    }))
    const rows = Array.from({ length: this.page.h }, (_, y) => h('div', { role: 'row', class: 'row' },
      h('span', { class: 'number', role: 'rowheader' }, String(y + 1)), ...this.cells.slice(y * this.page.w, (y + 1) * this.page.w)))
    const layer = h('div', { class: 'stage', 'aria-hidden': 'true' })
    const sheet = h('div', {
      class: 'cells numbered', role: 'grid', 'aria-label': floorName(this.run.floor), style: `--cols:${this.page.w}`,
      onpointerleave: () => this.look(-1), onkeydown: (e: KeyboardEvent) => this.key(e),
    }, ...rows, this.line.el, layer)
    this.flat = flatPlace(this.page, this.cells, layer, sheet)
    this.stage = new Stage(this.page, this.flat, (tile) => this.cells[tile].classList.contains('gone'))
    this.desk = h('div', { class: 'desk' }, sheet)
    this.root = h('main', { class: 'floor' },
      h('header', { class: 'bar' },
        h('div', {}, h('p', { class: 'place' }, isInfinite(this.run.floor) ? `Modo infinito · ${this.page.h} linhas` : `Andar ${this.run.floor + 1} de 3`), h('h1', {}, floorName(this.run.floor))),
        this.stats,
        h('div', { class: 'tools' },
          this.viewButton,
          h('button', { class: 'quiet zoom', onclick: () => this.zoom() }, 'Zoom'),
          soundButton(),
          h('button', { class: 'quiet', onclick: () => this.again() }, 'Recomeçar'),
          h('button', { class: 'quiet', onclick: () => { this.stage.clear(); sounds.play('page'); options.onTitle() } }, 'Menu'))),
      this.desk,
      h('aside', { class: 'side' }, this.status, this.card, this.rules()))
    if (recall(localStorage, ZOOM_KEY) === 'small') this.root.classList.add('small')
    this.status.textContent = options.hint ?? ''
    // Keys work from the top bar and the side panel too, and always win over a mouse resting on a cell.
    this.root.addEventListener('keydown', (e) => {
      if (e.key === 'Shift' || e.key === 'Control' || e.key === 'Alt' || e.key === 'Meta') return
      // In the side panel the key is meant for a button of the cell under the mouse, which must stay.
      const aside = e.target instanceof Element && e.target.closest('.side') !== null
      if (this.view === 'iso' && !aside) this.look(-1)
    }, { capture: true })
    this.root.addEventListener('keydown', (e) => {
      if (e.key.toLowerCase() !== 'v' || e.ctrlKey || e.metaKey || e.altKey || e.repeat) return
      e.preventDefault()
      this.switchView()
    })
    this.show(firstView(localStorage, isNarrow()))
    this.render()
  }

  // ---- The two views ----

  private show(view: View): void {
    const iso = view === 'iso'
    this.view = view
    if (iso && !this.board) {
      this.board = new IsoBoard({
        page: this.page, run: () => this.run, look: (tile) => this.look(tile), cycle: (tile) => this.cycle(tile),
        press: (tile, pointer) => { this.pointer = pointer; this.press(tile) },
        home: () => this.cells[this.cursor].focus({ preventScroll: true }),
      })
      this.desk.after(this.board.root)
    }
    this.root.classList.toggle('iso', iso)
    this.stage.moveTo(iso && this.board ? this.board.place : this.flat)
    fill(this.viewButton, h('span', { class: 'long' }, iso ? 'Grade plana (V)' : 'Vista isométrica (V)'), h('span', { class: 'short' }, iso ? 'Plana' : 'Isométrica'))
  }
  private switchView(): void {
    // The scene ends first, and with it the step it belongs to.
    this.stage.skip()
    const view = this.view === 'iso' ? 'flat' : 'iso'
    chooseView(localStorage, view)
    sounds.play('page')
    this.peek = -1
    const focused = document.activeElement
    const aside = this.root.querySelector('.side')?.contains(focused) ?? false
    this.show(view)
    this.render()
    this.focus()
    // Focus in the side panel stays there, such as on the result's button. Drawing the card replaced its buttons.
    if (!aside || !(focused instanceof HTMLElement)) return
    const same = focused.isConnected ? focused : [...this.card.querySelectorAll('button')].find((b) => b.textContent === focused.textContent)
    same?.focus()
  }

  /** Call once the screen is on the page. */
  focus(): void {
    this.cells[this.cursor].focus({ preventScroll: true })
    this.follow(this.cursor, 'instant')
  }

  /** Keeps a cell in view, with more of the page ahead of it than behind. */
  private follow(tile: number, behavior: ScrollBehavior = 'smooth'): void {
    if (this.view === 'iso') {
      this.board?.follow(tile, behavior === 'instant')
      return
    }
    const cell = this.cells[tile].getBoundingClientRect()
    const desk = this.desk.getBoundingClientRect()
    this.desk.scrollBy({ top: cell.top + cell.height / 2 - (desk.top + desk.height * VIEW_LINE), behavior: calm() ? 'instant' : behavior })
  }

  private get run(): RunState {
    return this.options.get()
  }

  /** Scrolling moves cells under a resting mouse. Only a mouse that really moved counts as pointing. */
  private hover(e: PointerEvent, tile: number): void {
    const at = `${e.clientX},${e.clientY}`
    if (e.pointerType !== 'mouse' || at === this.mouse) return
    const first = this.mouse === ''
    this.mouse = at
    if (!first || e.movementX || e.movementY) this.look(tile)
  }

  private look(tile: number): void {
    if (tile === this.peek) return
    this.peek = tile
    if (this.stage.busy) return
    this.renderAim()
    // The death card is the same for every cell. Drawing it again would take the focus from its button.
    if (this.run.phase === 'dead') return
    const focused = this.card.contains(document.activeElement)
    this.renderCard()
    if (!focused) return
    // Its button is gone. The explorer's own cell takes the focus, because there Enter does nothing.
    this.cursor = worldOf(this.run).player
    this.render()
    this.cells[this.cursor].focus({ preventScroll: true })
  }

  /** A mouse has already shown the rule by hovering, so one click steps. Touch reads first and steps on the second tap. */
  private press(tile: number): void {
    if (this.skipScene()) return
    const read = this.pointer === 'mouse' || this.cursor === tile
    if (read && this.run.phase === 'playing' && orth(this.page, worldOf(this.run).player).includes(tile)) this.step(tile)
    else this.select(tile, false)
  }

  /** Any input jumps to the end of a scene. True when that is all it should do, because the scene ended the attempt. */
  private skipScene(): boolean {
    if (!this.stage.busy) return false
    this.stage.skip()
    return this.run.phase !== 'playing'
  }

  /** Shows on a cleared page what happened on a cell. */
  private replay(tile: number): void {
    const { world, past } = settledOf(this.run)
    this.stage.skip()
    this.playing(true)
    this.stage.play(replay(this.page, past, world, tile), null, () => { this.playing(false); this.renderCard(); this.renderAim() })
  }

  /** Moves the cursor. The isometric view only goes along with keys, because a pressed cell is in view already. */
  private select(tile: number, along = true): void {
    this.cursor = tile
    this.bump = null
    this.render()
    this.cells[tile].focus({ preventScroll: true })
    if (this.view === 'iso') {
      if (along) this.follow(tile)
    } else this.cells[tile].scrollIntoView({ block: 'nearest', behavior: calm() ? 'instant' : 'smooth' })
    if (this.run.phase === 'cleared' || this.run.phase === 'won') this.replay(tile)
  }

  private key(e: KeyboardEvent): void {
    if (e.ctrlKey || e.metaKey || e.altKey || e.key === 'Shift' || e.key === 'Tab' || e.key.toLowerCase() === 'v') return
    if (e.key.toLowerCase() === 'm') {
      if (!e.repeat) sounds.toggle()
      return
    }
    if (this.skipScene()) {
      e.preventDefault()
      return
    }
    const name = e.key.length === 1 ? e.key.toLowerCase() : e.key
    const dir = KEYS[name]
    this.peek = -1
    if (dir && (e.shiftKey || this.run.phase !== 'playing')) {
      const to = next(this.page, this.cursor, dir)
      if (to >= 0) this.select(to)
    } else if (dir) {
      const to = next(this.page, worldOf(this.run).player, dir)
      // Holding a key only runs along cells already walked, never into the unknown.
      const known = this.run.walked.includes(to) || this.run.earlier.includes(to)
      if (to >= 0 && (!e.repeat || known)) this.step(to)
    } else if (name === 'Enter' || name === ' ') {
      if (!e.repeat) this.step(this.cursor)
    } else if (name === 'x') this.mark(this.cursor, 'deadly')
    else if (name === 'c') this.mark(this.cursor, 'safe')
    else return
    e.preventDefault()
  }

  private step(tile: number): void {
    if (this.run.phase !== 'playing') return
    if (tile === worldOf(this.run).player) return
    if (this.run.marks[tile] === 'deadly' && orth(this.page, worldOf(this.run).player).includes(tile)) {
      this.select(tile)
      this.status.textContent = 'Você marcou esta célula como mortal. Tire a marca se quiser pisar nela.'
      sounds.play('no')
      return
    }
    const before = worldOf(this.run)
    const { run, outcome } = stepTo(this.run, tile)
    this.options.set(run)
    this.bump = null
    this.status.textContent = ''
    if (outcome.type === 'refused') {
      this.status.textContent = outcome.reason
      sounds.play('no')
      return
    }
    const all = sceneOf(this.page, settledOf(run).past, before, tile, outcome)
    const beats = this.watched.has(tile) && outcome.type === 'moved' && run.phase === 'playing' ? all.filter((b) => b.act === 'walk') : all
    this.watched.add(tile)
    // The explorer is on the stage now, so the cell left behind shows its own content again.
    this.unhero(before.player)
    this.follow(outcome.type === 'barred' ? before.player : tile)
    this.board?.lift(before.player, outcome.type === 'barred' ? before.player : tile)
    this.playing(true)
    this.stage.play(beats, before.player, () => this.arrive(tile, outcome))
  }

  private playing(on: boolean): void {
    if (this.board) this.board.playing = on
  }

  private unhero(tile: number): void {
    const el = this.cells[tile]
    el.dataset.look = 'face'
    el.replaceChildren(...face(this.page.cells[tile]))
  }

  /** Shows the result of a step, once its scene is over. */
  private arrive(tile: number, outcome: Exclude<Outcome, { type: 'refused' }>): void {
    const { run } = this
    this.playing(false)
    if (run.phase === 'dead') sounds.play('dead')
    else if (run.phase === 'won') sounds.play('won')
    else if (run.phase === 'cleared') sounds.play('cleared')
    if (outcome.type === 'barred') {
      this.bump = { tile, reasons: reasonsFor(run, tile, outcome) }
      this.status.textContent = `Caminho bloqueado: ${content(this.page.cells[tile]).name}.`
      this.cursor = tile
    } else {
      this.cursor = worldOf(run).player
      if (run.phase === 'playing' && outcome.events.some((e) => e.type === 'collect')) this.status.textContent = `Pronto: ${content(this.page.cells[tile]).name}.`
    }
    this.render()
    const ended = this.card.querySelector<HTMLElement>('.primary')
    const focus = run.phase === 'playing' ? this.cells[worldOf(run).player] : ended ?? this.cells[this.cursor]
    focus.focus({ preventScroll: true })
  }

  private again(): void {
    this.stage.skip()
    if (this.run.phase === 'cleared' || this.run.phase === 'won' || !this.run.walked.length) return
    this.options.set(retry(this.run))
    sounds.play('page')
    this.bump = null
    this.status.textContent = ''
    this.cursor = worldOf(this.run).player
    this.render()
    this.focus()
  }

  private mark(tile: number, as: Mark): void {
    this.stage.skip()
    if (this.run.phase !== 'playing' || content(this.page.cells[tile]).looks === 'wall') return
    this.options.set(mark(this.run, tile, as))
    const now = this.run.marks[tile]
    if (now === 'deadly') sounds.play('mark_deadly')
    else if (now === 'safe') sounds.play('mark_safe')
    else sounds.play('mark_off')
    this.render()
  }

  private cycle(tile: number): void {
    const now = this.run.marks[tile]
    this.mark(tile, now === 'deadly' ? 'safe' : now === 'safe' ? 'safe' : 'deadly')
  }

  private zoom(): void {
    this.stage.skip()
    sounds.play('click')
    const small = this.root.classList.toggle('small')
    remember(localStorage, ZOOM_KEY, small ? 'small' : 'large')
    if (this.view === 'iso') this.board?.rescale()
    else this.cells[this.cursor].scrollIntoView({ block: 'center' })
  }

  private render(): void {
    const { run, page } = this
    const world = worldOf(run)
    const over = run.phase === 'cleared' || run.phase === 'won'
    const states = cellStates(run, new Set(this.reasons().flatMap((r) => r.from)))
    this.cells.forEach((el, i) => {
      const kind = page.cells[i]
      const { flags, label } = states[i]
      const { here } = flags
      for (const [name, on] of Object.entries(flags)) el.classList.toggle(name, on)
      el.tabIndex = i === this.cursor ? 0 : -1
      el.setAttribute('aria-label', label)
      const look = here ? (run.phase === 'dead' ? 'fallen' : 'hero') : 'face'
      if (el.dataset.look !== look) {
        el.dataset.look = look
        const parts = face(kind)
        if (here) parts[0].replaceChildren(icon(run.phase === 'dead' ? 'hero_fallen' : 'hero_front'))
        el.replaceChildren(...parts)
      }
    })
    if (this.view === 'iso') this.board?.sync(states)
    this.line.draw(run.earlier.length ? [page.cells.indexOf('start'), ...run.earlier] : [], [page.cells.indexOf('start'), ...run.walked])
    this.root.classList.toggle('over', over)
    fill(this.stats, h('span', {}, `Tentativa ${run.attempts}`), run.bumps > 0 && h('span', {}, `Bloqueios ${run.bumps}`),
      h('span', { class: 'purse' }, icon('i_gold'), h('span', { 'aria-label': 'Tesouro' }, String(treasure(world)))))
    this.renderCard()
    this.renderAim()
  }

  private reasons(): readonly Reason[] {
    if (this.run.phase === 'dead') return reasonsFor(this.run, worldOf(this.run).player)
    return this.bump?.reasons ?? []
  }

  /** Tints the row and column of the cell being read, which is what most rules look along. */
  private renderAim(): void {
    const at = this.peek >= 0 ? this.peek : this.cursor
    this.cells.forEach((el, i) => {
      el.classList.toggle('inline', this.run.phase === 'playing' && i !== at && (xOf(this.page, i) === xOf(this.page, at) || yOf(this.page, i) === yOf(this.page, at)))
      el.classList.toggle('spot', this.spotted !== null && this.page.cells[i] === this.spotted)
    })
    if (this.view === 'iso') this.board?.aim({ read: at, spotted: this.spotted })
  }

  private renderCard(): void {
    const { run } = this
    if (run.phase === 'dead') return this.deathCard()
    const over = run.phase === 'cleared' || run.phase === 'won'
    if (over && (this.peek < 0 || this.peek === worldOf(run).player) && this.cursor === worldOf(run).player) return this.clearedCard()

    const tile = this.peek >= 0 ? this.peek : this.cursor
    const kind = this.page.cells[tile]
    const near = orth(this.page, worldOf(run).player).includes(tile)
    const wall = content(kind).looks === 'wall'
    const reasons = this.bump?.tile === tile ? this.bump.reasons : over ? this.answer(tile) : []
    fill(this.card,
      h('div', { class: 'subject' }, art(kind), h('div', {},
        h('h2', {}, content(kind).name), h('p', { class: 'where' }, `Linha ${yOf(this.page, tile) + 1}, coluna ${xOf(this.page, tile) + 1}`))),
      h('p', {}, content(kind).rule),
      ...reasons.map(reasonBox),
      over && !reasons.length && !wall && this.safeBox(tile),
      !over && run.found[tile] && !reasons.length && h('p', { class: 'found' }, run.found[tile] === 'deadly' ? 'Esta célula já matou você.' : 'Você já encontrou esta célula bloqueada.'),
      !over && !wall && tile !== worldOf(run).player && h('div', { class: 'actions' },
        near && h('button', { class: 'primary', onclick: () => this.step(tile) }, 'Pisar aqui'),
        h('button', { 'aria-pressed': String(run.marks[tile] === 'safe'), onclick: () => this.mark(tile, 'safe') }, 'Marcar segura'),
        h('button', { 'aria-pressed': String(run.marks[tile] === 'deadly'), onclick: () => this.mark(tile, 'deadly') }, 'Marcar mortal')),
      over && h('div', { class: 'actions' }, h('button', { onclick: () => this.select(worldOf(run).player) }, 'Voltar ao resultado')))
  }

  /** Why a cell was deadly or barred, for studying a cleared page. */
  private answer(tile: number): Reason[] {
    const { world, past } = settledOf(this.run)
    if (content(this.page.cells[tile]).looks === 'wall' || this.run.walked.includes(tile)) return []
    const { deadly, blocked } = evaluate(world.core).tiles[tile]
    return explain(this.page, past, blocked.length ? blocked : deadly, deadly.length || blocked.length ? tile : -1)
  }

  private safeBox(tile: number): HTMLElement {
    const { world, past } = settledOf(this.run)
    const { deadly } = evaluate(world.core).tiles[tile]
    const why = deadly.length ? ['Ela era mortal no começo. Um item em que você pisou mudou isso.'] : whySafe(this.page, past, world, tile).map((r) => r.text)
    return h('div', { class: 'reason fine' }, h('strong', {}, 'Esta célula era segura'), ...why.map((t) => h('p', {}, t)))
  }

  private deathCard(): void {
    const kind = this.page.cells[worldOf(this.run).player]
    fill(this.card,
      h('h2', { class: 'big' }, 'Você morreu'),
      h('p', {}, `Célula fatal: ${content(kind).name}. Passos dados: ${this.run.walked.length}.`),
      ...this.reasons().map(reasonBox),
      h('div', { class: 'actions' }, h('button', { class: 'primary', onclick: () => this.again() }, 'Tentar de novo do Início')),
      h('p', { class: 'where' }, 'A página continua a mesma, e suas marcas também.'))
  }

  private clearedCard(): void {
    const { run } = this
    const won = run.phase === 'won'
    const go = (text: string): HTMLElement => h('button', { class: 'primary', onclick: () => { sounds.play('page'); this.options.onNext() } }, text)
    fill(this.card,
      h('h2', { class: 'big' }, won ? 'Você escapou' : isInfinite(run.floor) ? 'Labirinto concluído' : 'Andar concluído'),
      results(won ? run.results : run.results.slice(-1)),
      won && h('p', {}, 'Mas a masmorra continua. No modo infinito, cada labirinto tem duas linhas a mais que o anterior.'),
      h('p', {}, 'A página agora mostra as respostas. Aponte para qualquer célula para ver por que era segura ou mortal.'),
      h('p', { class: 'where' }, `Código da página: ${run.seed}`),
      h('div', { class: 'actions' }, go(won ? 'Seguir no modo infinito' : `Avançar: ${floorName(run.floor + 1)}`),
        won && h('button', { onclick: () => { sounds.play('page'); this.options.onNew() } }, 'Começar nova partida')))
  }

  /** The rules of everything on this page. Choosing one points out its cells. */
  private rules(): HTMLElement {
    const count = new Map<Kind, number>()
    for (const k of this.page.cells) count.set(k, (count.get(k) ?? 0) + 1)
    const groups: [string, (k: Kind) => boolean][] = [
      ['Criaturas', (k) => 'creature' in content(k).holds],
      ['Itens', (k) => 'item' in content(k).holds || 'fixture' in content(k).holds],
      ['Chão', (k) => 'terrain' in content(k).holds],
    ]
    const buttons: [Kind, HTMLButtonElement][] = []
    const row = (k: Kind): HTMLElement => {
      const button = h('button', { 'aria-pressed': 'false', onclick: () => {
        this.stage.skip()
        sounds.play('click')
        this.spotted = this.spotted === k ? null : k
        for (const [kind, el] of buttons) el.setAttribute('aria-pressed', String(kind === this.spotted))
        this.renderAim()
      } }, art(k), h('span', {}, h('strong', {}, content(k).name, h('em', {}, ` ×${count.get(k)}`)), content(k).rule))
      buttons.push([k, button])
      return h('li', {}, button)
    }
    const early = ['orc', 'vampire', 'giant'].some((k) => count.has(k as Kind))
    return h('section', { class: 'rules' },
      h('h2', {}, 'As regras daqui'),
      early && h('p', { class: 'early' }, 'Lutas, mordidas e esmagamentos acontecem antes do seu primeiro passo. A página ainda mostra quem estava lá.'),
      ...groups.flatMap(([title, of]) => {
        const kinds = KINDS.filter((k) => count.has(k) && of(k) && k !== 'start' && k !== 'exit')
        return kinds.length ? [h('h3', {}, title), h('ul', {}, ...kinds.map(row))] : []
      }),
      h('h3', {}, 'Controles'),
      h('p', { class: 'keys' }, 'As setas ou WASD dão um passo. Shift com uma seta olha em volta sem pisar. X marca uma célula como mortal e C como segura; o botão direito do mouse alterna as marcas. M liga ou desliga o som. V troca entre a vista isométrica e a grade plana. Na vista isométrica, cada seta segue uma diagonal: ↑ sobe à direita, → desce à direita, ↓ desce à esquerda e ← sobe à esquerda.'))
  }
}

const reasonBox = (r: Reason): HTMLElement => h('p', { class: 'reason' }, h('strong', {}, ruleTitle(r.rule)), r.text)

function results(list: readonly FloorResult[]): HTMLElement {
  const head = ['Tentativas', 'Bloqueios', 'Passos', 'Tesouro']
  return h('table', {},
    h('thead', {}, h('tr', {}, list.length > 1 && h('th', { scope: 'col' }, 'Andar'), ...head.map((t) => h('th', { scope: 'col' }, t)))),
    h('tbody', {}, ...list.map((r, i) => h('tr', {}, list.length > 1 && h('th', { scope: 'row' }, String(i + 1)),
      ...[r.attempts, r.bumps, r.steps, r.treasure].map((n) => h('td', {}, String(n)))))))
}

