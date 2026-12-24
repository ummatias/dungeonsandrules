import type { GeneratedRoom, RoomRequest } from '../gen/room'
import { keepRoom, upcoming, type RunState } from '../run/run'

/** Builds the next rooms in the background while the player reads the map. Without it, entering builds them on the spot. */
export class Scout {
  private readonly worker = new Worker(new URL('./scout.worker.ts', import.meta.url), { type: 'module' })
  private readonly asked = new Set<string>()

  constructor() {
    this.worker.onmessage = (e: MessageEvent<{ request: RoomRequest; room: GeneratedRoom }>) => keepRoom(e.data.request, e.data.room)
  }

  prepare(run: RunState): void {
    for (const request of upcoming(run)) {
      const key = JSON.stringify(request)
      if (this.asked.has(key)) continue
      this.asked.add(key)
      this.worker.postMessage(request)
    }
  }
}
