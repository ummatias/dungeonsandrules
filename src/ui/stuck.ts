import type { World } from '../engine/types'

/**
 * Asks the solver, off the main thread, whether a room can still be won.
 * It reports only proven dead ends. When the search gives up early, it stays silent.
 */
export class StuckWatch {
  private readonly worker = new Worker(new URL('./stuck.worker.ts', import.meta.url), { type: 'module' })
  private latest = 0

  constructor(private readonly onStuck: () => void) {
    this.worker.onmessage = ({ data }: MessageEvent<{ id: number; status: string }>) => {
      if (data.id === this.latest && data.status === 'unsolvable') this.onStuck()
    }
  }

  check(world: World): void {
    this.worker.postMessage({ id: ++this.latest, world })
  }

  /** Forgets any answer still on its way. */
  cancel(): void {
    this.latest++
  }

  destroy(): void {
    this.worker.terminate()
  }
}
