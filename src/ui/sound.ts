import soundFile from '../assets/sounds.wav'
import bank from '../assets/sounds.json'
import type { Kind } from '../grid/content'
import type { Act } from '../grid/scene'
import { h } from './dom'

type Variant<K extends string> = K extends `${infer Name}_${0 | 1 | 2}` ? Name : K
export type SoundName = Variant<keyof typeof bank.sprite>

/** The one sound that says most about a scene, for players who have scenes turned off. */
export const MAIN_SOUND: Readonly<Record<Exclude<Act, 'walk'>, SoundName>> = {
  crush: 'crush', fight: 'slash', bite: 'bite', rise: 'rise', vanish: 'vanish',
  light: 'light', hush: 'hush', calm: 'calm', reflect: 'stone', silence: 'stone',
  hop: 'vanish', leave: 'leave', take: 'take', shoot: 'shoot', blast: 'blast', guard: 'guard',
  web: 'web', charge: 'charge', stone: 'stone',
  strike: 'growl', swarm: 'swarm', burn: 'burn', fall: 'fall', impale: 'impale', sink: 'sink', shock: 'shock', gaze: 'gaze', curse: 'curse',
  poison: 'hiss', aura: 'aura', wail: 'wail', dark: 'dark',
}

export const footstep = (kind: Kind): SoundName => (kind === 'planks' ? 'step_wood' : kind === 'moss' ? 'step_moss' : 'step')

const KEY = 'rulesanddungeons.sound'
const VOLUME = 0.8
/** The same sound asked for again within this time is one sound. */
const SAME_MS = 45
/** A sound that could not start within this time would only confuse. */
const LATE_MS = 250
const FADE_S = 0.04

const sprite = bank.sprite as unknown as Record<string, [start: number, length: number]>

interface Options {
  readonly storage: Pick<Storage, 'getItem' | 'setItem'>
  readonly bytes: () => Promise<ArrayBuffer>
  readonly context: () => AudioContext
  readonly now?: () => number
}
interface Playing { readonly source: AudioBufferSourceNode; readonly gain: GainNode; readonly scene: boolean }

/** Plays parts of one sound file. The game never depends on it: whatever fails here only leaves it silent. */
export class Sounds {
  private enabled = true
  private context: AudioContext | null = null
  private buffer: AudioBuffer | null = null
  private file: Promise<ArrayBuffer> | null = null
  /** Keeps a pile of sounds, such as a crush, from distorting. */
  private limiter: DynamicsCompressorNode | null = null
  private waiting: (() => void)[] = []
  private readonly playing = new Set<Playing>()
  private readonly last = new Map<string, { at: number; variant: number }>()
  private readonly watchers = new Set<() => void>()
  private readonly now: () => number

  constructor(private readonly options: Options) {
    this.now = options.now ?? (() => performance.now())
    try {
      this.enabled = options.storage.getItem(KEY) !== 'off'
    } catch {
      // Storage is blocked, so sound starts on.
    }
  }

  get on(): boolean {
    return this.enabled
  }

  /** Fetches the file early, so that the very first press can be heard. */
  load(): Promise<ArrayBuffer> {
    if (!this.file) {
      this.file = this.options.bytes()
      // Reported by unlock, which is when it starts to matter.
      this.file.catch(() => undefined)
    }
    return this.file
  }

  /** Call on the player's first input, before which browsers allow no audio. */
  unlock(): void {
    if (this.context) return
    try {
      this.context = this.options.context()
    } catch {
      return
    }
    const { context } = this
    this.limiter = context.createDynamicsCompressor()
    this.limiter.threshold.value = -6
    this.limiter.knee.value = 3
    this.limiter.ratio.value = 20
    this.limiter.attack.value = 0.002
    this.limiter.release.value = 0.12
    this.limiter.connect(context.destination)
    void this.load().then((bytes) => context.decodeAudioData(bytes)).then((buffer) => {
      this.buffer = buffer
      for (const start of this.waiting.splice(0)) start()
    }).catch((e: unknown) => {
      this.waiting = []
      console.warn('The game has no sound.', e)
    })
  }

  /** Plays a sound now. Sounds of a scene end when the scene is skipped. */
  play(name: SoundName, { scene = false } = {}): void {
    const { context } = this
    if (!this.enabled || !context) return
    const asked = this.now()
    const last = this.last.get(name)
    if (last && asked - last.at < SAME_MS) return
    const variants = name in sprite ? [name] : [0, 1, 2].map((i) => `${name}_${i}`).filter((n) => n in sprite)
    if (!variants.length) return
    // Any variant but the one heard last.
    const variant = last && variants.length > 1 ? (last.variant + 1 + Math.floor(Math.random() * (variants.length - 1))) % variants.length : 0
    this.last.set(name, { at: asked, variant })
    if (context.state !== 'running') context.resume().catch(() => undefined)
    const start = (): void => {
      if (this.enabled && this.now() - asked <= LATE_MS) this.start(context, sprite[variants[variant]], scene)
    }
    if (this.buffer) start()
    else this.waiting.push(start)
  }

  /** Ends the sounds of the current scene. */
  hush(): void {
    this.stop((p) => p.scene)
  }

  toggle(): void {
    this.enabled = !this.enabled
    if (!this.enabled) this.stop(() => true)
    try {
      this.options.storage.setItem(KEY, this.enabled ? 'on' : 'off')
    } catch {
      // The choice then lasts until the page closes.
    }
    for (const tell of this.watchers) tell()
    this.play('click')
  }

  /** Calls back on every change of the setting, for as long as the callback returns true. */
  watch(tell: () => boolean): void {
    const watcher = (): void => { if (!tell()) this.watchers.delete(watcher) }
    this.watchers.add(watcher)
  }

  private start(context: AudioContext, [from, length]: [number, number], scene: boolean): void {
    const source = context.createBufferSource()
    const gain = context.createGain()
    source.buffer = this.buffer
    gain.gain.value = VOLUME
    source.connect(gain)
    gain.connect(this.limiter ?? context.destination)
    const entry: Playing = { source, gain, scene }
    this.playing.add(entry)
    source.onended = () => this.playing.delete(entry)
    source.start(context.currentTime, from / 1000, length / 1000)
  }

  private stop(which: (p: Playing) => boolean): void {
    if (!this.context) return
    const at = this.context.currentTime
    for (const p of [...this.playing].filter(which)) {
      p.gain.gain.setValueAtTime(VOLUME, at)
      p.gain.gain.linearRampToValueAtTime(0, at + FADE_S)
      p.source.stop(at + FADE_S)
      this.playing.delete(p)
    }
  }
}

export const sounds = new Sounds({
  storage: { getItem: (k) => localStorage.getItem(k), setItem: (k, v) => localStorage.setItem(k, v) },
  bytes: async () => {
    const answer = await fetch(soundFile)
    if (!answer.ok) throw new Error(`The sound file answered ${answer.status}`)
    return answer.arrayBuffer()
  },
  context: () => new AudioContext(),
})

/** A button that shows and changes whether sound is on. */
export function soundButton(): HTMLElement {
  const button = h('button', { class: 'quiet', onclick: () => sounds.toggle() })
  const show = (): void => { button.textContent = sounds.on ? 'Som ligado' : 'Som desligado' }
  show()
  let shown = false
  sounds.watch(() => {
    show()
    shown ||= button.isConnected
    return button.isConnected || !shown
  })
  return button
}
