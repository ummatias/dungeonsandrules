import '@fontsource/alegreya-sans/latin-400.css'
import '@fontsource/alegreya-sans/latin-500.css'
import '@fontsource/alegreya-sans/latin-700.css'
import '@fontsource/jacquard-24/latin-400.css'
import '@fontsource/jersey-20/latin-400.css'
import './styles.css'
import { Board } from './render/board'
import { App } from './ui/app'
import { h } from './ui/dom'

const root = document.querySelector<HTMLElement>('#app')!
const host = h('div', { class: 'board-host' })
root.append(host)
const board = new Board(host)
await board.ready
new App(root, board, host).title()
