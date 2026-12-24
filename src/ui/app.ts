import type { Board } from '../render/board'
import { choose, enterRoom, FLOOR_NAMES, newRun, recordAction, restartRoom, roomOf, type RunState } from '../run/run'
import { clearRun, loadRun, saveRun } from '../run/storage'
import { MapScreen } from './map-screen'
import { deathReport, rewardReport, victoryReport } from './report'
import { RoomScreen } from './room-screen'
import { Scout } from './scout'
import { titleScreen } from './title-screen'

const MESSAGES = {
  outdated: 'Your saved run was made with an older version of the dungeon and cannot be continued.',
  unreadable: 'Your saved run could not be read, so it cannot be continued.',
} as const
const FIRST_HINT = 'Move with the arrow keys or the pad. Point at any tile to read its rules.'

/** Moves between screens and saves after every change. */
export class App {
  private run: RunState | null = null
  private screen: { destroy(): void } | null = null
  private saveFailed = false
  private readonly scout = new Scout()

  constructor(private readonly root: HTMLElement, private readonly board: Board, private readonly boardHost: HTMLElement) {}

  title(): void {
    this.leave()
    const loaded = loadRun(localStorage)
    const saved = loaded.status === 'found' && loaded.run.phase !== 'dead' && loaded.run.phase !== 'won' ? loaded.run : null
    const message = loaded.status === 'outdated' || loaded.status === 'unreadable' ? MESSAGES[loaded.status] : ''
    this.root.replaceChildren(titleScreen(this.board, this.boardHost, {
      saved, message,
      onContinue: () => { this.run = saved; this.resume() },
      onNew: (seed) => this.start(seed),
    }))
  }

  private start(seed = ''): void {
    clearRun(localStorage)
    this.update(newRun(seed || Math.random().toString(36).slice(2, 8)))
    this.resume()
  }

  private update(run: RunState): void {
    this.run = run
    if (!saveRun(localStorage, run)) this.saveFailed = true
  }

  private leave(): void {
    this.screen?.destroy()
    this.screen = null
  }

  private show(root: HTMLElement): void {
    this.root.replaceChildren(root)
    window.scrollTo(0, 0)
  }

  private resume(): void {
    if (this.run?.phase === 'map') this.map()
    else this.room()
  }

  private map(): void {
    this.leave()
    this.scout.prepare(this.run!)
    const screen = new MapScreen(this.run!, (id) => { this.update(enterRoom(this.run!, id)); this.room() }, () => this.title())
    this.screen = screen
    this.show(screen.root)
  }

  private room(): void {
    this.leave()
    const run = this.run!
    const hint = this.saveFailed ? 'Your browser is blocking storage, so this run will be lost if you close the page.'
      : run.stats.rooms === 0 && run.stats.actions === 0 ? FIRST_HINT : undefined
    const screen = new RoomScreen(this.board, this.boardHost, {
      world: run.room!.world, title: roomOf(run).title, place: `Floor ${run.floor + 1}, ${FLOOR_NAMES[run.floor]}`,
      theme: run.floor, restarted: run.room!.restarted && run.room!.actions === 0, hint,
      onAction: (_, world) => this.update(recordAction(this.run!, world)),
      onEnd: () => this.report(screen),
      onRestart: () => { this.update(restartRoom(this.run!)); this.room() },
      onLeave: () => this.title(),
    })
    this.screen = screen
    this.show(screen.root)
    if (run.phase !== 'room') this.report(screen)
  }

  private report(screen: RoomScreen): void {
    const run = this.run!
    const again = (): void => this.start()
    const title = (): void => this.title()
    if (run.phase === 'dead') screen.showReport(deathReport(run, again, title))
    else if (run.phase === 'won') screen.showReport(victoryReport(run, again, title))
    else screen.showReport(rewardReport(run, (item) => { this.update(choose(this.run!, item)); this.map() }))
  }
}
