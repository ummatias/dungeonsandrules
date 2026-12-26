import type { Grid } from '../grid/generate'

/** Draws pages in the background, so later floors are ready before the player gets there. */
export class Drawer {
  private worker: Worker | null = null
  private readonly pending = new Map<string, Promise<Grid>>()

  draw(seed: string, floor: number): Promise<Grid> {
    const key = `${floor}/${seed}`
    let job = this.pending.get(key)
    if (!job) {
      job = this.ask(seed, floor)
      this.pending.set(key, job)
      job.catch(() => this.pending.delete(key))
    }
    return job
  }

  /** Forgets unfinished pages, for when a new run starts. */
  cancel(): void {
    this.worker?.terminate()
    this.worker = null
    this.pending.clear()
  }

  private ask(seed: string, floor: number): Promise<Grid> {
    const worker = (this.worker ??= new Worker(new URL('./drawer.worker.ts', import.meta.url), { type: 'module' }))
    return new Promise((resolve, reject) => {
      const done = ({ data }: MessageEvent<{ seed: string; floor: number; grid: Grid }>): void => {
        if (data.seed !== seed || data.floor !== floor) return
        worker.removeEventListener('message', done)
        worker.removeEventListener('error', failed)
        resolve(data.grid)
      }
      const failed = (): void => {
        worker.removeEventListener('message', done)
        reject(new Error('The page could not be drawn.'))
      }
      worker.addEventListener('message', done)
      worker.addEventListener('error', failed, { once: true })
      worker.postMessage({ seed, floor })
    })
  }
}
