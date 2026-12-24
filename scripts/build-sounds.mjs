// Renders audio/sounds.cx.js with chirp and packs it into the game as one mono file at half the sample rate.
import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'

const candidates = ['chirp/bin/chirp.js', join(homedir(), '.claude/skills/chirp-game-audio/bin/chirp.js')]
const chirp = candidates.find((p) => existsSync(p))
if (!chirp) {
  console.error(`chirp was not found. Looked in: ${candidates.join(', ')}`)
  process.exit(1)
}
execFileSync(process.execPath, [chirp, 'build', 'audio/sounds.cx.js', '--out', 'audio/out', '--mono', ...process.argv.slice(2)], { stdio: 'inherit' })

const wav = readFileSync('audio/out/sounds.wav')
let data = 12
while (wav.toString('latin1', data, data + 4) !== 'data') data += 8 + wav.readUInt32LE(data + 4)
const channels = wav.readUInt16LE(22)
const rate = wav.readUInt32LE(24)
const count = wav.readUInt32LE(data + 4) / 2 / channels
const input = Float32Array.from({ length: count }, (_, i) => {
  let sum = 0
  for (let c = 0; c < channels; c++) sum += wav.readInt16LE(data + 8 + (i * channels + c) * 2)
  return sum / channels
})
// Removes what half the rate cannot carry, so it does not fold back as noise.
const REACH = 24
const taps = Array.from({ length: REACH * 2 + 1 }, (_, i) => {
  const x = i - REACH
  return (x === 0 ? 0.46 : Math.sin(Math.PI * 0.46 * x) / (Math.PI * x)) * (0.54 + 0.46 * Math.cos((Math.PI * x) / REACH))
})
const length = Math.floor(count / 2)
const out = Buffer.alloc(44 + length * 2)
for (let i = 0; i < length; i++) {
  let sum = 0
  for (let t = 0; t < taps.length; t++) sum += taps[t] * (input[i * 2 + t - REACH] ?? 0)
  out.writeInt16LE(Math.max(-32768, Math.min(32767, Math.round(sum))), 44 + i * 2)
}
out.write('RIFF', 0)
out.writeUInt32LE(36 + length * 2, 4)
out.write('WAVEfmt ', 8)
out.writeUInt32LE(16, 16)
out.writeUInt16LE(1, 20)
out.writeUInt16LE(1, 22)
out.writeUInt32LE(rate / 2, 24)
out.writeUInt32LE(rate, 28)
out.writeUInt16LE(2, 32)
out.writeUInt16LE(16, 34)
out.write('data', 36)
out.writeUInt32LE(length * 2, 40)
mkdirSync('src/assets', { recursive: true })
writeFileSync('src/assets/sounds.wav', out)
const { sprite } = JSON.parse(readFileSync('audio/out/sounds.json', 'utf8'))
writeFileSync('src/assets/sounds.json', `${JSON.stringify({ sprite }, null, 1)}\n`)
console.log(`src/assets/sounds.wav: ${Object.keys(sprite).length} sounds, ${Math.round(out.length / 1024)} KB`)
