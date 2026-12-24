import { parseRoom } from '../engine/parse'
import type { Board } from '../render/board'
import { FLOOR_NAMES, type RunState } from '../run/run'
import { h } from './dom'

/** A real room, shown by the real renderer, as the title picture. */
const SCENE = parseRoom(`
  ..#..,..
  .K#.WX..
  ..#....>
  @.t.s...
  ,.#..s.$
  ..#ww..,
`, { legend: { X: { terrain: 'floor' } } })

export interface TitleOptions {
  readonly saved: RunState | null
  readonly message: string
  readonly onContinue: () => void
  readonly onNew: (seed: string) => void
}

export function titleScreen(board: Board, boardHost: HTMLElement, options: TitleOptions): HTMLElement {
  const seed = h('input', { id: 'seed', name: 'seed', autocomplete: 'off', spellcheck: 'false', maxlength: '24', placeholder: 'Random' })
  const start = (): void => options.onNew(seed.value.trim())
  const confirm = h('dialog', { 'aria-labelledby': 'confirm-title' },
    h('h2', { id: 'confirm-title' }, 'Leave your current run?'),
    h('p', {}, 'Starting again erases it for good.'),
    h('div', { class: 'actions' },
      h('button', { class: 'primary', onclick: () => { confirm.close(); start() } }, 'Start a new run'),
      h('button', { onclick: () => confirm.close() }, 'Keep it')))
  const { saved } = options
  board.load(SCENE, 0)
  board.mark({})
  return h('main', { class: 'title' },
    h('div', { class: 'scene', 'aria-hidden': 'true' }, boardHost),
    h('div', { class: 'intro' },
      h('h1', {}, 'Dungeons and Rules'),
      h('p', { class: 'lead' }, 'No swords, no luck. Everything in here kills by a rule, and you can read every rule before you move.'),
      options.message && h('p', { class: 'message', role: 'status' }, options.message),
      h('div', { class: 'actions' },
        saved && h('button', { class: 'primary', onclick: options.onContinue }, `Continue on floor ${saved.floor + 1}, ${FLOOR_NAMES[saved.floor]}`),
        h('button', { class: saved ? '' : 'primary', onclick: () => (saved ? confirm.showModal() : start()) }, 'New run')),
      h('details', {}, h('summary', {}, 'Play a certain seed'),
        h('label', { for: 'seed' }, 'The same seed always builds the same dungeon.'), seed),
      h('ul', { class: 'marks', 'aria-label': 'Board markings' },
        h('li', { class: 'state deadly' }, 'Hatched red: stepping here kills you'),
        h('li', { class: 'state protected' }, 'Dotted green: a danger is held back here'),
        h('li', { class: 'state blocked' }, 'Crossed grey: something bars the way'))),
    confirm)
}
