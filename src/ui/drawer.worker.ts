import { generateGrid } from '../grid/generate'

self.onmessage = ({ data }: MessageEvent<{ seed: string; floor: number }>) => self.postMessage({ ...data, grid: generateGrid(data.seed, data.floor) })
