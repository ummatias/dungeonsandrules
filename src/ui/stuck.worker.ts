import { solve } from '../engine/solver'
import type { World } from '../engine/types'

self.onmessage = ({ data }: MessageEvent<{ id: number; world: World }>) => {
  self.postMessage({ id: data.id, status: solve(data.world, { maxStates: 25_000 }).status })
}
