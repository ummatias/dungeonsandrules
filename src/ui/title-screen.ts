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
  const seed = h('input', { id: 'seed', autocomplete: 'off', spellcheck: 'false', maxlength: 24, placeholder: 'Deixe vazio para uma página aleatória' })
  const begin = (): void => {
    if (!saved || confirm('Isso substitui sua partida salva. Começar uma nova?')) {
      sounds.play('page')
      onNew(seed.value.trim())
    }
  }
  const line = pencil(SAMPLE)
  line.draw([], SAMPLE_ROUTE)
  return h('main', { class: 'title' },
    h('div', { class: 'intro' },
      h('h1', {}, 'Dungeons and Rules'),
      h('p', { class: 'lead' }, 'Encontre o caminho do Início até a Saída. Cada célula segue uma regra escrita, e nada avisa quais matam. Descubra antes de pisar.'),
      message && h('p', { class: 'message' }, message),
      h('div', { class: 'actions' },
        saved && h('button', { class: 'primary', onclick: () => { sounds.play('page'); onContinue() } }, `Continuar: ${FLOOR_NAMES[saved.floor]}`),
        h('button', { class: saved ? '' : 'primary', onclick: begin }, 'Nova partida'),
        soundButton()),
      h('details', {}, h('summary', {}, 'Jogar de novo uma página específica'),
        h('label', { for: 'seed' }, 'Código da página'), seed)),
    h('figure', { class: 'sample' },
      h('div', { class: 'cells', role: 'img', 'aria-label': 'Uma pequena página resolvida. A linha vai do Início até a Saída.', style: `--cols:${SAMPLE.w}` },
        ...SAMPLE.cells.map((k) => h('div', { class: `cell k-${k}` }, ...face(k))), line.el),
      h('figcaption', {},
        h('p', {}, h('strong', {}, 'O Anão é seguro. '), 'Ele lutou com os dois Orcs ao lado e perdeu.'),
        h('p', {}, h('strong', {}, 'O Ouro é mortal. '), 'Há um Ladrão ao lado dele.'))))
}
