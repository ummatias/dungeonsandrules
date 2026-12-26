import { FLOORS } from '../grid/generate'
import { floorName, newRun, nextFloor, withGrid, type RunState } from '../run/run'
import { loadRun, saveRun } from '../run/storage'
import { h } from './dom'
import { Drawer } from './drawer'
import { GridScreen } from './grid-screen'
import { titleScreen } from './title-screen'

const MESSAGES = {
  outdated: 'Sua partida salva foi feita em uma versão antiga do jogo e não pode ser continuada.',
  unreadable: 'Não foi possível ler sua partida salva, então ela não pode ser continuada.',
} as const
const FIRST_HINT = 'Leia as células em volta do Início e dê um passo. Passe o mouse ou toque em uma célula para ler. Na vista isométrica, arraste para olhar em volta.'

/** Moves between screens, saves after every change, and has the next page drawn ahead of time. */
export class App {
  private run: RunState | null = null
  private saveFailed = false
  private readonly drawer = new Drawer()

  constructor(private readonly root: HTMLElement) {}

  title(): void {
    this.run = null
    const loaded = loadRun(localStorage)
    const saved = loaded.status === 'found' ? loaded.run : null
    const message = loaded.status === 'outdated' || loaded.status === 'unreadable' ? MESSAGES[loaded.status] : ''
    this.show(titleScreen({
      saved, message,
      onContinue: () => { this.run = saved; void this.floor() },
      onNew: (seed) => this.start(seed),
    }))
  }

  private start(seed = ''): void {
    this.drawer.cancel()
    this.update(newRun(seed || Math.random().toString(36).slice(2, 8)))
    void this.floor()
  }

  private update(run: RunState): void {
    this.run = run
    this.saveFailed = !saveRun(localStorage, run)
  }

  private show(root: HTMLElement): void {
    this.root.replaceChildren(root)
    window.scrollTo(0, 0)
  }

  /** Fetches a page and stores it with the run it belongs to. */
  private async draw(run: RunState, floor: number): Promise<void> {
    const grid = await this.drawer.draw(run.seed, floor)
    if (this.run?.seed === run.seed) this.update(withGrid(this.run, floor, grid))
  }

  private async floor(): Promise<void> {
    const run = this.run!
    if (!run.grids[run.floor]) {
      this.show(h('main', { class: 'waiting' }, h('h1', {}, floorName(run.floor)), h('p', { role: 'status' }, 'Desenhando a página…')))
      try {
        await this.draw(run, run.floor)
      } catch {
        this.drawer.cancel()
        this.show(h('main', { class: 'waiting' }, h('h1', {}, floorName(run.floor)), h('p', { role: 'alert' }, 'Não foi possível desenhar a página.'),
          h('button', { class: 'primary', onclick: () => void this.floor() }, 'Tentar de novo')))
        return
      }
      if (this.run?.seed !== run.seed) return
    }
    const first = run.floor === 0 && run.attempts === 1 && !run.walked.length
    const screen = new GridScreen({
      get: () => this.run!, set: (r) => this.update(r),
      hint: this.saveFailed ? 'Seu navegador está bloqueando o armazenamento, então esta partida será perdida se você fechar a aba.' : first ? FIRST_HINT : undefined,
      onNext: () => { this.update(nextFloor(this.run!)); void this.floor() },
      onNew: () => this.start(),
      onTitle: () => this.title(),
    })
    this.show(screen.root)
    screen.focus()
    // The first floors are all drawn ahead. In infinite mode it is always the next maze.
    for (let f = run.floor + 1; f < Math.max(FLOORS.length, run.floor + 2); f++) if (!this.run!.grids[f]) this.draw(this.run!, f).catch(() => { /* Asked for again when the player arrives. */ })
  }
}
