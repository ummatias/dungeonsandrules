import { creatureName, CREATURES, FIXTURES, ITEMS, TERRAIN } from '../engine/catalog'
import { evaluate } from '../engine/evaluate'
import { DIRS, next } from '../engine/grid'
import { step } from '../engine/step'
import { forecast } from '../engine/turn-changes'
import type { Action, Cause, Countered, Dir, Entity, GameEvent, World } from '../engine/types'

export type TileState = 'safe' | 'deadly' | 'blocked' | 'protected'

export interface TileCard {
  readonly tile: number
  readonly state: TileState
  readonly name: string
  readonly text: string
  /** What else shares the tile: the ground under a creature, an item, light. */
  readonly notes: readonly string[]
  readonly causes: readonly Cause[]
  readonly countered: readonly Countered[]
  readonly sources: readonly number[]
  /** What the end of the next turn will do here, if nothing changes first. */
  readonly omens: readonly string[]
  readonly entity: Entity | null
}

export function describeTile(world: World, tile: number): TileCard {
  const { core } = world
  const evaluation = evaluate(core)
  const info = evaluation.tiles[tile]
  const terrain = core.terrain[tile]
  const ground = TERRAIN[terrain] ?? { name: terrain, text: '' }
  const here = core.entities.filter((e) => e.at === tile)
  const entity = here.find((e) => e.type === 'creature') ?? here.find((e) => e.type === 'fixture') ?? here[0] ?? null
  const entry = entity && (entity.type === 'creature' ? CREATURES[entity.kind] : entity.type === 'fixture' ? FIXTURES[entity.kind] : ITEMS[entity.kind])
  const frozen = terrain === 'lava' ? core.timers.find((t) => t.kind === 'frozen' && t.at === tile) : undefined

  const notes: string[] = []
  if (entity?.type === 'creature') notes.push(...evaluation.creatures.get(entity.id)!.notes.map((n) => n.text))
  if (frozen) notes.push(frozen.left > 0 ? `Frozen solid for ${frozen.left} more ${frozen.left === 1 ? 'action' : 'actions'}.` : 'Frozen, but it thaws with your next action.')
  if (entry && terrain !== 'floor') notes.push(`On ${ground.name}. ${ground.text}`)
  if (info.lit) notes.push('Lit by torchlight.')

  const blocked = info.blocked.length > 0
  const state: TileState = blocked ? 'blocked' : info.deadly.length ? 'deadly' : info.countered.length ? 'protected' : 'safe'
  const causes = blocked ? info.blocked : info.deadly
  return {
    tile, state, notes, causes, entity,
    name: frozen && !entry ? 'Frozen Lava' : entry?.name ?? ground.name,
    text: frozen && !entry ? 'Safe while it lasts, unless active Lava is beside it.' : entry?.text ?? ground.text,
    countered: info.countered,
    omens: forecast(world).flatMap((e) => ('at' in e && e.at === tile ? [`After your next turn: ${omen(e)}`] : [])),
    sources: [...new Set([...causes.flatMap((c) => c.from), ...info.countered.flatMap((c) => c.from)])].filter((s) => s !== tile),
  }
}

function omen(e: GameEvent): string {
  switch (e.type) {
    case 'transform': return `becomes a ${creatureName(e.to)}.`
    case 'revive': return `the ${creatureName(e.kind)} that fell here rises again.`
    case 'destroy': return e.rule === 'R09' ? 'destroyed in the fight between Orcs and Dwarves.' : 'crushed between two Giants.'
    default: return 'something changes here.'
  }
}

/** Every tile that is deadly or blocked because of one entity, alone or in a group. */
export function affectedBy(world: World, id: string): number[] {
  return evaluate(world.core).tiles.flatMap((t, i) => ([...t.deadly, ...t.blocked].some((c) => c.sources.includes(id)) ? [i] : []))
}

export type Forecast =
  | { readonly kind: 'fine'; readonly world: World }
  | { readonly kind: 'deadly'; readonly world: World; readonly causes: readonly Cause[] }
  | { readonly kind: 'refused'; readonly reason: string }

/** What an action would do. Uses the same function as the real turn, so the two can never disagree. */
export function foresee(world: World, action: Action): Forecast {
  const r = step(world, action)
  if (!r.ok) return { kind: 'refused', reason: r.reason }
  if (r.world.status === 'dead') return { kind: 'deadly', world: r.world, causes: r.world.death?.causes ?? [] }
  return { kind: 'fine', world: r.world }
}

/** The shortest walk that is safe at every step, judged by playing it out. */
export function walkPath(world: World, target: number): Dir[] | null {
  const queue: { world: World; path: Dir[] }[] = [{ world, path: [] }]
  const seen = new Set([world.player])
  for (const node of queue) {
    for (const dir of DIRS) {
      const to = next(world.core, node.world.player, dir)
      if (to < 0 || seen.has(to)) continue
      const f = foresee(node.world, { type: 'move', dir })
      if (f.kind !== 'fine') continue
      seen.add(to)
      const path = [...node.path, dir]
      if (to === target) return path
      if (f.world.status === 'playing') queue.push({ world: f.world, path })
    }
  }
  return null
}
