import '@fontsource/alegreya-sans/latin-400.css'
import '@fontsource/alegreya-sans/latin-500.css'
import '@fontsource/alegreya-sans/latin-700.css'
import '@fontsource/jacquard-24/latin-400.css'
import './styles.css'
import { ARCHETYPES, generateRoom, type Archetype } from './gen/room'
import { Board } from './render/board'
import { h } from './ui/dom'
import { RoomScreen } from './ui/room-screen'

const query = new URLSearchParams(location.search)
const archetype = ARCHETYPES.find((a) => a === query.get('room')) ?? ('puzzle' satisfies Archetype)
const room = generateRoom({ seed: query.get('seed') ?? 'first', archetype, tier: Number(query.get('tier') ?? 2), floor: Number(query.get('floor') ?? 0) })
const host = h('div', { class: 'board-host' })
const app = document.querySelector<HTMLElement>('#app')!
app.append(host)
const board = new Board(host)
await board.ready
const open = (restarted: boolean): void => {
  screen?.destroy()
  screen = new RoomScreen(board, host, {
    world: room.world, title: room.title, place: 'Test room', theme: Number(query.get('floor') ?? 0), restarted,
    onAction: () => {}, onEnd: () => open(true), onRestart: () => open(true), onLeave: () => {},
  })
  app.replaceChildren(screen.root)
}
let screen: RoomScreen | null = null
open(false)
