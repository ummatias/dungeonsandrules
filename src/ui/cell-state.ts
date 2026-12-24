import { evaluate } from '../engine/evaluate'
import { xOf, yOf } from '../engine/grid'
import { content } from '../grid/content'
import { goneCells } from '../grid/scene'
import { gridOf, settledOf, worldOf, type Mark, type RunState } from '../run/run'

const MARKED: Readonly<Record<Mark, string>> = { safe: 'marcada como segura', deadly: 'marcada como mortal' }
const FOUND = { deadly: 'descoberta como mortal', barred: 'descoberta como bloqueada' } as const

export type Flag = 'here' | 'gone' | 'walked' | 'fatal' | 'source' | 'mark-safe' | 'mark-deadly' | 'found-deadly' | 'found-barred' | 'lethal' | 'bars'
export interface CellState {
  /** Also the class names in the flat grid. */
  readonly flags: Readonly<Record<Flag, boolean>>
  /** For screen readers. */
  readonly label: string
}

/** What each cell shows. Both views draw from this, so neither can tell more than the other. */
export function cellStates(run: RunState, causes: ReadonlySet<number> = new Set()): CellState[] {
  const { page } = gridOf(run)
  const { world: start, past } = settledOf(run)
  const world = worldOf(run)
  // Answers, only after the floor is cleared.
  const tiles = run.phase === 'cleared' || run.phase === 'won' ? evaluate(start.core).tiles : null
  const walked = new Set(run.walked)
  const gone = goneCells(page, past, world, run.walked)
  return page.cells.map((kind, i) => {
    const here = i === world.player
    const flags = {
      here, gone: gone.has(i) && !here, walked: walked.has(i), fatal: here && run.phase === 'dead', source: causes.has(i) && !here,
      'mark-safe': run.marks[i] === 'safe', 'mark-deadly': run.marks[i] === 'deadly',
      'found-deadly': run.found[i] === 'deadly', 'found-barred': run.found[i] === 'barred',
      lethal: Boolean(tiles?.[i].deadly.length) && !walked.has(i), bars: Boolean(tiles?.[i].blocked.length) && content(kind).looks !== 'wall',
    }
    const notes = [
      here && 'você está aqui', run.marks[i] && MARKED[run.marks[i]], run.found[i] && FOUND[run.found[i]], walked.has(i) && !here && 'percorrida', flags.gone && 'agora vazia',
    ].filter(Boolean)
    return { flags, label: [`${content(kind).name}, linha ${yOf(page, i) + 1}, coluna ${xOf(page, i) + 1}`, ...notes].join(', ') }
  })
}
