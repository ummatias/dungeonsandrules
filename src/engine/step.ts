import { fixtureNoun } from './catalog'
import { evaluate } from './evaluate'
import { next, orth } from './grid'
import { drawBow, useItem } from './items'
import { nextGas } from './terrain-rules'
import { obstacle, remember, toggle, Turn } from './turn'
import { creaturePhase } from './turn-changes'
import type { Action, Cause, Core, Dir, Fixture, StepResult, Terrain, Timer, World } from './types'
import { BALANCE } from './balance'
import { exposure } from './wards'

export { TARGETED, TREASURE, WORN } from './items'
export { obstacle } from './turn'

const refuse = (reason: string): StepResult => ({ ok: false, reason })

/** Plays one action. The same world and action always give the same result, so this also serves as the preview. */
export function step(world: World, action: Action): StepResult {
  if (world.status !== 'playing') return refuse('Esta tentativa acabou.')
  const turn = new Turn(world)
  const problem = apply(turn, action)
  if (problem) return refuse(problem)

  // Danger is checked on arrival, before pickup, so taking an item cannot cancel its own hazard.
  let causes: readonly Cause[] = []
  let blocked: Cause | null = null
  const judge = (): void => {
    const { deadly, warded } = exposure(turn, turn.player, blocked)
    causes = deadly
    const stopped = warded.find((w) => w.item === 'shield' && w.cause !== blocked)
    if (stopped && !blocked) {
      blocked = stopped.cause
      turn.shieldUsed = true
      turn.events.push({ type: 'shield' })
    }
  }
  if (turn.player !== world.player) judge()
  if (!causes.length) {
    collect(turn)
    endOfTurn(turn, world.core)
    judge()
  }

  const base = {
    core: turn.core, player: turn.player, inventory: turn.inventory, antidote: turn.antidote, shieldUsed: turn.shieldUsed,
  }
  if (causes.length) {
    turn.events.push({ type: 'death' })
    return { ok: true, events: turn.events, world: { ...base, status: 'dead', death: { tile: turn.player, action, causes } } }
  }
  const won = turn.core.terrain[turn.player] === 'exit'
  if (won) turn.events.push({ type: 'win' })
  return { ok: true, events: turn.events, world: { ...base, status: won ? 'won' : 'playing' } }
}

function apply(turn: Turn, action: Action): string | null {
  switch (action.type) {
    case 'wait':
      return null
    case 'move': {
      const to = next(turn.core, turn.player, action.dir)
      const problem = obstacle(turn.core, to)
      if (problem) return problem
      turn.events.push({ type: 'move', from: turn.player, to })
      turn.arrive(to)
      return null
    }
    case 'jump':
      return jump(turn, action.dir)
    case 'interact':
      return interact(turn, action.target)
    case 'use':
      return useItem(turn, action)
  }
}

/** R47. Over exactly one deadly tile, onto a safe one. */
function jump(turn: Turn, dir: Dir): string | null {
  if (!turn.inventory.boots) return 'Você precisa das Botas da Ponte para pular.'
  const over = next(turn.core, turn.player, dir)
  if (over < 0) return 'Não há onde cair.'
  if (obstacle(turn.core, over)) return 'Não dá para pular por cima disso.'
  if (!evaluate(turn.core).tiles[over].deadly.length) return 'As Botas só pulam por cima de uma célula mortal.'
  const to = next(turn.core, over, dir)
  if (obstacle(turn.core, to) || exposure({ ...worn(turn), shieldUsed: true }, to).deadly.length) return 'Não há célula segura onde cair.'
  turn.events.push({ type: 'jump', from: turn.player, to })
  turn.arrive(to)
  return null
}

const worn = ({ core, inventory, antidote }: Turn): { core: Core; inventory: World['inventory']; antidote: boolean } => ({ core, inventory, antidote })

function interact(turn: Turn, target: number): string | null {
  const fixture = turn.core.entities.find((e): e is Fixture => e.type === 'fixture' && e.at === target)
  if (!fixture || (fixture.kind !== 'lever' && fixture.kind !== 'bell')) {
    return fixture ? `Não dá para usar ${fixtureNoun(fixture.kind).the} com as mãos.` : 'Não há nada para usar ali.'
  }
  if (!orth(turn.core, turn.player).includes(target)) return 'Primeiro fique ao lado.'
  if (fixture.kind === 'bell' && !fixture.on) return 'O Sino já tocou.'
  remember(turn, `interact/${target}`, () => {
    turn.events.push({ type: 'activate', at: target })
    turn.patch({ entities: turn.core.entities.map((e) => (e === fixture ? { ...fixture, on: !fixture.on } : e)) })
    if (fixture.kind === 'bell') turn.addTimers('bell', [target], BALANCE.bellTurns)
    else toggle(turn, fixture.links ?? [])
  })
  return null
}

function collect(turn: Turn): void {
  const found = turn.core.entities.filter((e) => e.type === 'pickup' && e.at === turn.player)
  if (!found.length) return
  remember(turn, `collect/${turn.player}`, () => {
    turn.patch({ entities: turn.core.entities.filter((e) => !found.includes(e)) })
    if (found.some((e) => e.kind === 'bow')) drawBow(turn)
  })
  for (const e of found) {
    if (e.type !== 'pickup') continue
    // The Bow looses its arrows at once and is spent.
    if (e.kind !== 'bow') turn.give(e.kind, 1)
    turn.events.push({ type: 'collect', kind: e.kind, at: e.at })
  }
}

/** World changes after the player acts: creatures, then gas, then timers. Timers started by this very action do not tick yet. */
function endOfTurn(turn: Turn, before: Core): void {
  turn.adopt(creaturePhase(turn.core, turn.player))
  const { timers } = turn.core
  const held = timers.some((t) => t.kind === 'stasis')
  if (!held) {
    const gas = nextGas(turn.core)
    if (gas !== turn.core.gas) remember(turn, 'gas', () => turn.patch({ gas }))
  }
  if (!timers.length) return
  const started = timers.filter((t) => !before.timers.includes(t))
  remember(turn, `end/${started.map((t) => `${t.kind}${t.at}`).join()}`, () => tickTimers(turn, started, held))
}

/** While an Hourglass holds time, only the Hourglass itself runs down. */
function tickTimers(turn: Turn, started: readonly Timer[], held: boolean): void {
  const timers: Timer[] = []
  const ash = new Map<number, Terrain>()
  for (const t of turn.core.timers) {
    if (started.includes(t) || (held && t.kind !== 'stasis')) timers.push(t)
    else if (t.left > 0) timers.push({ ...t, left: t.left - 1 })
    else {
      if (t.kind === 'burning') ash.set(t.at, 'ash')
      turn.events.push({ type: 'expire', kind: t.kind, at: t.at })
    }
  }
  turn.patch({ timers })
  if (ash.size) turn.setTerrain(ash)
}
