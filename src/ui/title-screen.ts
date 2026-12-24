import { FLOOR_NAMES, type RunState } from '../run/run'
import { h } from './dom'
import { SAMPLE, SAMPLE_ROUTE } from './sample'
import { face, pencil } from './sheet'
import { soundButton, sounds } from './sound'

interface Options {
  readonly saved: RunState | null
  readonly message: string
  readonly onContinue: () => void
  readonly onNew: (seed: string) => void
}

export function titleScreen({ saved, message, onContinue, onNew }: Options): HTMLElement {
  const seed = h('input', { id: 'seed', autocomplete: 'off', spellcheck: 'false', maxlength: 24, placeholder: 'Leave empty for a random page' })
  const begin = (): void => {
    if (!saved || confirm('This replaces your saved run. Start a new one?')) {
      sounds.play('page')
      onNew(seed.value.trim())
    }
  }
  const line = pencil(SAMPLE)
  line.draw([], SAMPLE_ROUTE)
  return h('main', { class: 'title' },
    h('div', { class: 'intro' },
      h('h1', {}, 'Dungeons and Rules'),
      h('p', { class: 'lead' }, 'Find the way from Start to Exit. Every cell follows a written rule, and nothing tells you which ones kill. Work it out before you step.'),
      message && h('p', { class: 'message' }, message),
      h('div', { class: 'actions' },
        saved && h('button', { class: 'primary', onclick: () => { sounds.play('page'); onContinue() } }, `Continue: ${FLOOR_NAMES[saved.floor]}`),
        h('button', { class: saved ? '' : 'primary', onclick: begin }, 'New run'),
        soundButton()),
      h('details', {}, h('summary', {}, 'Play a certain page again'),
        h('label', { for: 'seed' }, 'Seed'), seed)),
    h('figure', { class: 'sample' },
      h('div', { class: 'cells', role: 'img', 'aria-label': 'A small solved page. The line leads from Start to Exit.', style: `--cols:${SAMPLE.w}` },
        ...SAMPLE.cells.map((k) => h('div', { class: `cell k-${k}` }, ...face(k))), line.el),
      h('figcaption', {},
        h('p', {}, h('strong', {}, 'The Dwarf is safe. '), 'It fought the two Orcs beside it and lost.'),
        h('p', {}, h('strong', {}, 'The Gold is deadly. '), 'A Thief stands next to it.'))))
}
