import { readFileSync } from 'node:fs'
import { beforeEach, describe, expect, test } from 'vitest'
import bank from '../../src/assets/sounds.json'
import { MAIN_SOUND, Sounds } from '../../src/ui/sound'

const sprite = bank.sprite as unknown as Record<string, [number, number]>
const wav = readFileSync('src/assets/sounds.wav')
const rate = wav.readUInt32LE(24)
const samples = new Int16Array(wav.buffer.slice(wav.byteOffset + 44, wav.byteOffset + wav.length))
const slice = ([start, length]: [number, number]) => samples.subarray(Math.round(start / 1000 * rate), Math.round((start + length) / 1000 * rate))
const peak = (part: Int16Array) => part.reduce((most, s) => Math.max(most, Math.abs(s)), 0) / 32768
const known = (name: string) => name in sprite || `${name}_0` in sprite

describe('the sound file', () => {
  test('holds a sound for every kind of scene, and every sound the game asks for', () => {
    const asked = ['src/ui/stage.ts', 'src/ui/grid-screen.ts', 'src/ui/app.ts']
      .flatMap((f) => [...readFileSync(f, 'utf8').matchAll(/(?:sound|sounds\.play)\('(\w+)'/g)].map((m) => m[1]))
    expect(asked.length).toBeGreaterThan(25)
    expect([...asked, ...Object.values(MAIN_SOUND)].filter((n) => !known(n))).toEqual([])
  })
  test('has no silent, distorted or cut-off sound', () => {
    for (const [name, place] of Object.entries(sprite)) {
      const part = slice(place)
      expect(part.length, name).toBeGreaterThan(rate * 0.02)
      expect(peak(part), name).toBeGreaterThan(0.05)
      expect(peak(part), name).toBeLessThan(0.98)
      expect(peak(part.subarray(-Math.round(rate * 0.004))), `${name} ends quietly`).toBeLessThan(0.03)
    }
  })
  test('starts each sound at once, so it stays in step with the picture', () => {
    for (const [name, place] of Object.entries(sprite)) {
      const part = slice(place)
      const loud = part.findIndex((s) => Math.abs(s) / 32768 > peak(part) * 0.1)
      expect(loud / rate, name).toBeLessThan(0.06)
    }
  })
})

/** Stands in for the browser's audio, which Node does not have. */
class FakeContext {
  static made: FakeContext[] = []
  currentTime = 1
  state = 'running'
  destination = {}
  started: { offset: number; when: number; stopped: boolean }[] = []
  constructor() { FakeContext.made.push(this) }
  resume = async () => undefined
  decodeAudioData = async () => ({})
  createGain = () => ({ gain: { value: 1, setValueAtTime() {}, linearRampToValueAtTime() {} }, connect: (to: unknown) => to })
  createDynamicsCompressor = () => ({ threshold: { value: 0 }, knee: { value: 0 }, ratio: { value: 0 }, attack: { value: 0 }, release: { value: 0 }, connect: (to: unknown) => to })
  createBufferSource = () => {
    const entry = { offset: 0, when: 0, stopped: false }
    return {
      buffer: null, playbackRate: { value: 1 }, onended: null, connect: (to: unknown) => to,
      start: (when: number, offset: number) => { Object.assign(entry, { when, offset }); this.started.push(entry) },
      stop: () => { entry.stopped = true },
    }
  }
}

describe('the player', () => {
  const store = new Map<string, string>()
  const storage = { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v) }
  let clock = 0
  const make = async (bytes: () => Promise<ArrayBuffer> = async () => new ArrayBuffer(1)) => {
    const sounds = new Sounds({ storage, bytes, context: () => new FakeContext() as unknown as AudioContext, now: () => clock })
    sounds.unlock()
    await new Promise((r) => setTimeout(r))
    return { sounds, heard: () => FakeContext.made.at(-1)?.started ?? [] }
  }
  beforeEach(() => { store.clear(); FakeContext.made = []; clock = 0 })

  test('plays the part of the file that holds the sound', async () => {
    const { sounds, heard } = await make()
    sounds.play('crush')
    expect(heard().map((s) => s.offset)).toEqual([sprite.crush[0] / 1000])
  })
  test('does not repeat the same footstep twice in a row', async () => {
    const { sounds, heard } = await make()
    for (let i = 0; i < 20; i++) { clock += 200; sounds.play('step') }
    const offsets = heard().map((s) => s.offset)
    expect(offsets).toHaveLength(20)
    expect(offsets.every((o, i) => i === 0 || o !== offsets[i - 1])).toBe(true)
  })
  test('plays a sound once when many things ask for it at the same moment', async () => {
    const { sounds, heard } = await make()
    for (let i = 0; i < 9; i++) sounds.play('squash')
    expect(heard()).toHaveLength(1)
  })
  test('ends the sounds of a skipped scene and leaves others alone', async () => {
    const { sounds, heard } = await make()
    sounds.play('crush', { scene: true })
    sounds.play('dead')
    sounds.hush()
    expect(heard().map((s) => s.stopped)).toEqual([true, false])
  })
  test('stays silent when turned off, and remembers it', async () => {
    const { sounds, heard } = await make()
    sounds.play('dead')
    sounds.toggle()
    expect(heard()[0].stopped).toBe(true)
    sounds.play('click')
    expect(heard()).toHaveLength(1)
    expect((await make()).sounds.on).toBe(false)
  })
  test('drops a sound that would come too late', async () => {
    let arrive = (_: ArrayBuffer): void => undefined
    const { sounds, heard } = await make(() => new Promise((r) => { arrive = r }))
    sounds.play('page')
    clock = 100
    arrive(new ArrayBuffer(1))
    await new Promise((r) => setTimeout(r))
    expect(heard()).toHaveLength(1)

    const slow = await make(() => new Promise((r) => { arrive = r }))
    slow.sounds.play('page')
    clock = 2000
    arrive(new ArrayBuffer(1))
    await new Promise((r) => setTimeout(r))
    expect(slow.heard()).toHaveLength(0)
  })
  test('fetches the file before the first input, once', async () => {
    let asked = 0
    const sounds = new Sounds({ storage, bytes: async () => { asked++; return new ArrayBuffer(1) }, context: () => new FakeContext() as unknown as AudioContext })
    sounds.load()
    expect(asked).toBe(1)
    sounds.unlock()
    await new Promise((r) => setTimeout(r))
    expect(asked).toBe(1)
  })
  test('a missing file or a browser without audio does no harm', async () => {
    const { sounds } = await make(() => Promise.reject(new Error('gone')))
    expect(() => sounds.play('click')).not.toThrow()
    const mute = new Sounds({ storage, bytes: async () => new ArrayBuffer(1), context: () => { throw new Error('no audio') } })
    expect(() => { mute.unlock(); mute.play('click') }).not.toThrow()
  })
})
