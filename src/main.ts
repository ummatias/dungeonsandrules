import '@fontsource/alegreya-sans/latin-400.css'
import '@fontsource/alegreya-sans/latin-500.css'
import '@fontsource/alegreya-sans/latin-700.css'
import '@fontsource/jacquard-24/latin-400.css'
import '@fontsource/jersey-20/latin-400.css'
import './styles.css'
import './ui/iso.css'
import { App } from './ui/app'
import { sounds } from './ui/sound'

new App(document.querySelector<HTMLElement>('#app')!).title()

void sounds.load()
// Browsers only allow audio after the player has pressed something.
for (const type of ['pointerdown', 'keydown'] as const) addEventListener(type, () => sounds.unlock(), { capture: true, once: true })
