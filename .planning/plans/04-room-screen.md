# Plan 4: Tactical room screen

| File | Holds |
|---|---|
| `src/engine/rules.ts` | Rule titles |
| `src/render/iso.ts` | Grid to screen and back, zoom choice (pure) |
| `src/render/board.ts` | Phaser board: tiles, overlays, entities, animation |
| `src/ui/inspect.ts` | Tile and move reports, safe walking path (pure) |
| `src/ui/room-screen.ts` | Panels, input and turn flow |
| `src/ui/stuck.ts`, `stuck.worker.ts` | Solver in a worker, so the page never freezes |
| `src/styles.css` | Visual system |

Tests: `iso.test.ts`, `inspect.test.ts`, then Playwright in feature 5 when a full run exists.
