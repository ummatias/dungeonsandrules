// Renders art/atlas.px.js with pxl and copies the atlas into the game.
import { execFileSync } from 'node:child_process'
import { copyFileSync, existsSync, mkdirSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'

const candidates = ['pxl/bin/pxl.js', join(homedir(), '.claude/skills/pxl-pixel-art/bin/pxl.js')]
const pxl = candidates.find((p) => existsSync(p))
if (!pxl) {
  console.error(`pxl was not found. Looked in: ${candidates.join(', ')}`)
  process.exit(1)
}
execFileSync(process.execPath, [pxl, 'build', 'art/atlas.px.js', '--out', 'art/out', ...process.argv.slice(2)], { stdio: 'inherit' })
mkdirSync('src/assets', { recursive: true })
for (const file of ['atlas.png', 'atlas.json']) copyFileSync(join('art/out', file), join('src/assets', file))
