# Dungeons and Rules

A deduction puzzle, played in Brazilian Portuguese. Each floor is one dense grid where every cell follows a written rule. Find the way from Start to
Exit. Nothing tells you which cells kill, until you step on one.

After the third floor the run goes on in infinite mode: maze after maze, each two rows longer than the last.

## Run it

```bash
npm install
npm run dev        # play at the address it prints
npm test           # rules, page generator, runs and saving
npm run test:e2e   # plays the game in a real browser
npm run build      # type check and production build in dist/
```

## Controls

| Input | Does |
|---|---|
| Arrow keys or WASD | Step |
| Shift + arrow | Look around without stepping |
| X, C or right click | Mark a cell deadly or safe |
| Mouse | Hover to read a cell, click a neighbour to step |
| Touch | Tap to read, tap again to step |
| V, or the view button | Switch between the isometric view and the flat grid |
| Drag or mouse wheel, isometric view | Look around |
| M, or the Sound button | Turn sound on or off |
| Any key or click during a scene | Skip to its end |

The game opens in isometric on computers and flat on phones, then remembers your choice. In isometric each arrow follows a
diagonal: up goes up-right, right down-right, down down-left and left up-left.

Scenes only ever show what a step has already triggered, so they never give an answer away. They are off when the
system asks for less motion.

## Layout

| Folder | Holds |
|---|---|
| `src/engine` | The rules from `dungensandrules.md`. Pure functions, no screens. |
| `src/grid` | What cells can hold (`content.ts`), settling a page, stepping, the generator, and what each step shows (`scene.ts`) |
| `src/run` | Attempts, marks, floors and saving |
| `src/ui`, `src/render` | The HTML screens, the stage that performs scenes, and the sprites |
| `src/ui/iso-board.ts` | The isometric view. It only draws: the flat grid stays on the page, unseen, and keeps focus, keys and labels. `place.ts` tells the stage where things are in each view. |
| `public` | The favicon, built with the rest of the art |
| `art`, `scripts` | Pixel art sources and the script that builds the atlas (needs a clone of `pxl`) |
| `audio/sounds.cx.js` | The sounds as code. `npm run sounds` rebuilds them (needs the `chirp` tool). |
| `.planning` | Epic, specs and plans. Spec 9 describes this version. |

If a change alters which page a seed gives, raise `GENERATOR_VERSION` in `src/grid/generate.ts`.
