# Rules & Dungeons

A deterministic, turn-based dungeon crawler. Nothing is random once you enter a room: every deadly tile can be read
before you step on it, and every room is proven winnable before you see it.

## Run it

```bash
npm install
npm run dev        # play at the address it prints
npm test           # rules, solver, generator and full runs
npm run test:e2e   # plays the game in a real browser
npm run build      # type check and production build in dist/
```

## Controls

Arrow keys or WASD move, or use the on-screen pad. Point at any tile to read its rules. Number keys choose a tool from
the satchel. Everything works by keyboard.

## Layout

| Folder | Holds |
|---|---|
| `src/engine` | Rules and turns. Pure functions, no graphics. The preview and the real turn use the same `step`. |
| `src/gen` | Rooms, floors and curated encounters, each proven by the solver |
| `src/run` | A run: path, rewards, saving |
| `src/render`, `src/ui` | The Phaser board and the HTML panels |
| `scripts`, `art` | Pixel art sources and the script that builds the atlas (needs a clone of `pxl`) |
| `.planning` | Epic, specs and plans |

If a change alters which rooms a seed gives, raise `GENERATOR_VERSION` in `src/gen/room.ts`.
