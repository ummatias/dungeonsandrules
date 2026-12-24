export type Dir = 'N' | 'E' | 'S' | 'W'
export type Turn = 'cw' | 'ccw'

export type CreatureKind =
  | 'skeleton' | 'goblin' | 'wolf' | 'rat' | 'mage' | 'wraith' | 'medusa' | 'mimic'
  | 'mummy' | 'witch' | 'ogre' | 'troll' | 'demon' | 'cyclops' | 'minotaur' | 'spider'
  | 'snake' | 'zombie' | 'orc' | 'dwarf' | 'vampire' | 'giant' | 'oracle' | 'reaper'
  | 'titan' | 'chuck' | 'gargoyle' | 'wisp' | 'ooze' | 'banshee' | 'golem'
  | 'thief' | 'bandit' | 'cultist'

export type FixtureKind = 'torch' | 'mirror' | 'lever' | 'bell' | 'prism' | 'generator'

export type ItemKind =
  | 'gold' | 'gem' | 'scroll' | 'torch' | 'mirror' | 'molotov' | 'frost'
  | 'acid' | 'antidote' | 'seal' | 'vial' | 'firebomb' | 'smoke' | 'displacement' | 'flare'
  | 'shield' | 'mask' | 'boots' | 'charm' | 'gloves' | 'hourglass' | 'rune' | 'bow'

export type Terrain =
  | 'floor' | 'wall' | 'lava' | 'spikes' | 'spikes_off' | 'rubble' | 'bridge' | 'shadow'
  | 'door' | 'door_open' | 'exit'
  | 'swamp' | 'pit' | 'moss' | 'drymoss' | 'planks' | 'burning' | 'ash'
  | 'water' | 'electric' | 'reflect_cw' | 'reflect_ccw' | 'plate'

export type RuleId = `R${string}`

export type HazardCategory =
  | 'occupancy' | 'amplify' | 'aura' | 'line' | 'poison' | 'curse'
  | 'terrain' | 'electric' | 'gas' | 'item'

/** What a lever or plate changes: a terrain swap, an entity switch, or venting gas. */
export type Link =
  | { readonly type: 'terrain'; readonly at: number; readonly a: Terrain; readonly b: Terrain }
  | { readonly type: 'entity'; readonly id: string }
  | { readonly type: 'vent' }

interface EntityBase {
  readonly id: string
  readonly at: number
}
export interface Creature extends EntityBase {
  readonly type: 'creature'
  readonly kind: CreatureKind
  /** 'full' suppresses every effect; 'aura' leaves the occupied tile deadly. */
  readonly neutral?: 'full' | 'aura'
  /** Fire touched this Troll, so it no longer regenerates others. */
  readonly burned?: boolean
  /** Titan: which side its band covers, and whether the band is switched on. */
  readonly dir?: Dir
  readonly on?: boolean
}
export interface Fixture extends EntityBase {
  readonly type: 'fixture'
  readonly kind: FixtureKind
  readonly on: boolean
  readonly links?: readonly Link[]
  readonly turn?: Turn
}
export interface Pickup extends EntityBase {
  readonly type: 'pickup'
  readonly kind: ItemKind
}
export type Entity = Creature | Fixture | Pickup

export type TimerKind = 'frozen' | 'burning' | 'smoke' | 'flare' | 'bell' | 'stasis'
export interface Timer {
  readonly kind: TimerKind
  readonly at: number
  readonly left: number
}

export interface Corpse {
  readonly kind: CreatureKind
  readonly at: number
}

/** Everything the rules read apart from the player. Treated as immutable. */
export interface Core {
  readonly w: number
  readonly h: number
  readonly terrain: readonly Terrain[]
  readonly entities: readonly Entity[]
  readonly timers: readonly Timer[]
  readonly gas: readonly number[]
  /** Tiles where fire has cleared webs for good. */
  readonly cleared: readonly number[]
  readonly corpses: readonly Corpse[]
  /** Plate wiring, by tile. */
  readonly plates: Readonly<Record<number, readonly Link[]>>
}

export type Inventory = Readonly<Partial<Record<ItemKind, number>>>

export interface Death {
  readonly tile: number
  readonly action: Action
  readonly causes: readonly Cause[]
}

export interface World {
  readonly core: Core
  readonly player: number
  readonly inventory: Inventory
  readonly status: 'playing' | 'dead' | 'won'
  readonly antidote: boolean
  readonly shieldUsed: boolean
  readonly death?: Death
}

export type Action =
  | { readonly type: 'move'; readonly dir: Dir }
  | { readonly type: 'jump'; readonly dir: Dir }
  | { readonly type: 'wait' }
  | { readonly type: 'interact'; readonly target: number }
  | { readonly type: 'use'; readonly item: ItemKind; readonly target?: number; readonly target2?: number }

export interface Cause {
  readonly rule: RuleId
  readonly category: HazardCategory
  readonly sources: readonly string[]
  /** Tiles the effect comes from, for drawing source-to-effect lines. */
  readonly from: readonly number[]
  readonly text: string
}
export interface Countered {
  readonly cause: Cause
  readonly rule: RuleId
  readonly text: string
  readonly from: readonly number[]
}
export interface TileInfo {
  readonly deadly: Cause[]
  readonly blocked: Cause[]
  readonly countered: Countered[]
  readonly lit: boolean
}
export interface CreatureInfo {
  readonly active: boolean
  readonly petrified: boolean
  readonly neutralized: boolean
  /** The kinds whose tile rules this creature follows. Differs from its own kind only for a Mimic. */
  readonly actsAs: readonly CreatureKind[]
  readonly notes: readonly { readonly rule: RuleId; readonly text: string; readonly from: readonly number[] }[]
}
export interface Beam {
  readonly kind: 'light' | 'gaze' | 'web' | 'lane'
  readonly source: string
  readonly path: readonly number[]
}
export interface Evaluation {
  readonly tiles: readonly TileInfo[]
  readonly creatures: ReadonlyMap<string, CreatureInfo>
  readonly beams: readonly Beam[]
}

export type GameEvent =
  | { readonly type: 'move' | 'jump' | 'teleport'; readonly from: number; readonly to: number }
  | { readonly type: 'collect'; readonly kind: ItemKind; readonly at: number }
  | { readonly type: 'throw'; readonly kind: ItemKind; readonly at: number; readonly area: readonly number[] }
  | { readonly type: 'place'; readonly kind: ItemKind; readonly at: number }
  | { readonly type: 'use'; readonly kind: ItemKind }
  | { readonly type: 'activate'; readonly at: number }
  | { readonly type: 'destroy'; readonly id: string; readonly kind: string; readonly at: number; readonly rule: RuleId }
  | { readonly type: 'transform'; readonly id: string; readonly to: CreatureKind; readonly at: number; readonly rule: RuleId }
  | { readonly type: 'revive'; readonly id: string; readonly kind: CreatureKind; readonly at: number; readonly rule: RuleId }
  | { readonly type: 'swap'; readonly a: number; readonly b: number }
  | { readonly type: 'expire'; readonly kind: TimerKind; readonly at: number }
  | { readonly type: 'shield' }
  | { readonly type: 'death' }
  | { readonly type: 'win' }

export type StepResult =
  | { readonly ok: true; readonly world: World; readonly events: readonly GameEvent[] }
  | { readonly ok: false; readonly reason: string }
