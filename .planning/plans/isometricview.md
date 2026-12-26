# Plan: Isometric view

**Spec**: .planning/specs/isometricview.md
**Design**: .planning/design/screens/isometricview.md (Design Gate: in review)
**Epic**: rulesanddungeons (feature 13)
**Created**: 2026-12-24
**Status**: draft
**Stack**: TypeScript, Vite, plain DOM and CSS. No server, so no database or API work.
**Branch**: `feature/isometricview`

---

> **Changed while building (2026-12-24):** names show only on the read cell, not on the 8 neighbours, at the player's request.
> The camera and pointer handling live in `iso-camera.ts` and `iso-pointer.ts`.

## Architecture

```
RunState ──> cellStates() ──┬──> flat grid   (GridScreen: buttons, focus, labels)
             (pure)         └──> IsoBoard    (drawn from the same states)
                                     │
Beat[] ──> Stage ──> Place ──────────┤   "where is cell 12, what is in front of what"
                       ├─ flat place
                       └─ iso place ──> iso.ts (pure geometry)
```

**1. The flat grid never leaves the page.** In the isometric view it is only invisible. It keeps focus, keys and screen
reader labels, so both views share one set of controls. The prototype proved this works.

**2. Page elements, not a canvas.** The prototype draws on a canvas, but it has no scenes. `Stage` plays over 30 scenes by
animating elements. A canvas would need a second version of each. With elements, one version serves both views.

**3. `Stage` asks a `Place` for positions.** Today it measures cells itself. A `Place` answers:

| Member | Flat | Isometric |
|---|---|---|
| `spot(tile)` | Middle of the cell's art | Middle of the diamond |
| `beside(tile, from, share)` | Along the row or column | Along the tilted row or column |
| `depth(point)` | Last one on top, as now | Drawing order from the row and column |
| `lift(tile)` | Hides the cell's art | Hides the standing sprite |
| `flatten` | Circles stay round | Circles lie on the floor |
| `ground(tile)` | The cell, for shaking | The tile |

`beside` and `pace` take cells instead of points, because "same row" can't be read from tilted pixels.

**4. Drawing order while moving.** Standing things and actors share one layer, with `z-index` from their depth. A moving
actor animates `z-index` together with its position, so it passes behind and in front correctly.

**5. Layers, bottom to top:** ground, washes and lanes, walked line, standing things and actors, light, signs and names.
Marks and names sit above the light, so they never fade.

### Components

| Component | Type | Purpose |
|---|---|---|
| `iso.ts` | Pure functions | Cell to point, point to cell, depth, board size, view limits |
| `cell-state.ts` | Pure function | What each cell shows, from the run. Taken out of `GridScreen.render` |
| `view-choice.ts` | Small store | Saved view, default by screen, works with storage blocked |
| `place.ts` | Interface + flat version | Lets `Stage` work in either view |
| `IsoBoard` | DOM view | Draws the page, follows the explorer, turns pointers into cells |
| `iso.px.js` | Pixel art | Floor and wall tiles, from the prototype |

### New files

| File | Location | Purpose |
|---|---|---|
| `iso.ts`, `cell-state.ts`, `view-choice.ts`, `place.ts`, `iso-board.ts` | `src/ui/` | As above |
| `iso.css` | `src/ui/` | Isometric styles, existing tokens only |
| `iso.px.js` | `art/` | Tiles, added to the game's one atlas |
| `iso.test.ts`, `cell-state.test.ts`, `view-choice.test.ts` | `tests/unit/` | Unit tests |
| `helpers.ts`, `isometric.spec.ts` | `tests/e2e/` | Shared helpers, browser tests of the view |

### Files to change

| File | What changes | Why |
|---|---|---|
| `src/ui/grid-screen.ts` | View button, V, uses `cellStates`, feeds both views, keeps focus, controls text | Switching |
| `src/ui/stage.ts` | Positions, order and hiding go through `Place` | Scenes in both views |
| `src/ui/sheet.ts` | Pencil line can take projected points | Walked line on tilted rows |
| `art/atlas.px.js`, `src/assets/atlas.*` | Adds `t_*` tiles | Art |
| `tests/unit/atlas.test.ts` | Every ground has an isometric tile | Coverage |
| `tests/e2e/game.spec.ts` | Uses shared helpers, runs scenes in both views | Coverage |
| `README.md`, `.planning/epics/rulesanddungeons.md` | V key, art, status | Docs |

Not touched: `src/engine`, `src/grid`, `src/run`, `src/ui/sound.ts`, saved runs.

---

## Tasks

Each task is one commit, written test first, with type check and unit tests green.

### Phase 1: Foundations, nothing visible changes

| # | Task | Files | Tests |
|---|---|---|---|
| 1 | Geometry: `mid`, `tileAt`, `depth`, `bounds`, `limit` | `iso.ts`, `iso.test.ts` | Every centre returns its own cell on 14, 20 and 28 rows; points outside return none; order is right for each neighbour |
| 2 | Take `cellStates` out of `GridScreen.render` | `cell-state.ts`, `cell-state.test.ts`, `grid-screen.ts` | Marks, found, walked, gone, fatal, answers only once cleared |
| 3 | View choice | `view-choice.ts`, `view-choice.test.ts` | Defaults, saved choice wins, unreadable value, storage blocked |
| 4 | Tiles into the atlas | `art/iso.px.js`, `art/atlas.px.js`, `atlas.test.ts` | A tile for every ground kind |
| 5 | `Stage` through `Place`, flat version only | `place.ts`, `stage.ts`, `grid-screen.ts` | All 48 browser tests pass unchanged |

### Phase 2: The isometric board (needs phase 1)

| # | Task | Files | Tests |
|---|---|---|---|
| 6 | Browser test helpers shared | `helpers.ts`, `game.spec.ts` | Same tests, same results |
| 7 | Board: ground, walls, standing things, shadows, order | `iso-board.ts`, `iso.css`, `isometric.spec.ts` | Cells of one kind are identical before the first step |
| 8 | **Speed check** on 28 rows, before building further | measurement only | See Risks |
| 9 | Button, V key, saved choice, focus kept | `grid-screen.ts`, `iso.css`, `isometric.spec.ts` | Defaults per device, reload, switch after death and Enter still retries, V in the title's text field types a letter |
| 10 | Follow the explorer, drag and wheel, "Voltar ao explorador" | `iso-board.ts`, `iso.css`, `isometric.spec.ts` | Explorer in view through 28 rows at 375, 768 and 1440 px |
| 11 | Pointer: hover, click, right click, two-tap touch | `iso-board.ts`, `grid-screen.ts`, `isometric.spec.ts` | Real clicks on centres, also behind Walls and tall creatures; a key wins over a resting mouse |
| 12 | Row and column numbers, lanes, read cell, names with their arrow key | `iso-board.ts`, `iso.css`, `isometric.spec.ts` | Names on exactly the 8 neighbours and the read cell; Walls get no key, deadly cells do; the read row and column numbers stay on screen on 28 rows |
| 13 | Marks, found signs, walked line, empty cells, answers, rule highlight | `iso-board.ts`, `sheet.ts`, `isometric.spec.ts` | Each state shows in both views |
| 14 | Light, and see-through Walls and creatures | `iso-board.ts`, `iso.css`, `isometric.spec.ts` | Light and see-through are the same for safe and deadly cells |

### Phase 3: Scenes (needs phase 2)

| # | Task | Files | Tests |
|---|---|---|---|
| 15 | Isometric `Place`, walking, drawing order while moving | `place.ts`, `stage.ts`, `isometric.spec.ts` | Explorer and a passing creature keep their order mid-move |
| 16 | Running scenes: crush, fight, bite, rise, strike, swarm, charge | `stage.ts`, `game.spec.ts` | Scene tests in both views |
| 17 | Lines and circles: gaze, light, web, curse, hush, aura, wail, guard | `stage.ts`, `iso.css`, `game.spec.ts` | Scene tests in both views |
| 18 | Into the tile: fall, sink, impale, burn, leave, dark, blast, shock | `stage.ts`, `iso.css`, `game.spec.ts` | Scene tests in both views |
| 19 | Switching during a scene, reduced motion | `grid-screen.ts`, `iso-board.ts`, `isometric.spec.ts` | One result and one attempt; nothing glides |

### Phase 4: Finish (needs phase 3)

| # | Task | Files | Tests |
|---|---|---|---|
| 20 | Win three floors in isometric, and one while switching | `isometric.spec.ts` | Same run as without switching |
| 21 | Look at three floors at three widths, and crush, burn, gaze and fall frame by frame. Fix what is wrong | `iso-board.ts`, `iso.css`, `stage.ts` | By eye |
| 22 | README, epic, remove the prototype's code. The design document stays | docs | Full suites and build |

The nice-to-haves (glide between views, dust, title sample) are left out. They can follow if you like the view.

### Parallel and sequential

| Parallel group | Tasks | Why |
|---|---|---|
| A | 1, 3, 4 | Separate files |

| Sequential | Depends on | Why |
|---|---|---|
| 5 | 2 | Both change `grid-screen.ts` |
| 7 | 1, 2, 4, 6 | Draws with all of them |
| 8 | 7 | Decides whether 9 to 19 go ahead as planned |
| 9 to 14 | 8 | Share `iso-board.ts`, so one after another |
| 15 | 5, 14 | Needs `Place` and the finished layers |
| 16, 17, 18 | 15 | Share `stage.ts`, so one after another |
| 20 to 22 | 19 | Check the whole |

---

## Testing plan

| Spec requirement or edge case | Test | Task |
|---|---|---|
| Win in isometric; switching changes nothing | Browser | 20 |
| Default per device, choice remembered | Unit, browser | 3, 9 |
| Edge 1: Wall or creature hides a cell | Browser | 14 |
| Edge 2: click on a tall creature | Unit, browser | 1, 11 |
| Edge 3: switch during a scene | Browser | 19 |
| Edge 4: switch after death or on a cleared floor | Browser | 9 |
| Edge 5: corners and last row | Unit, browser | 1, 10 |
| Edge 6: nothing gives a danger away | Browser | 7, 12, 14 |
| Edge 7: storage blocked | Unit, browser | 3, 9 |
| Edge 8: many creatures move at once | Browser | 15, 16 |
| Edge 9: V in a text field | Browser | 9 |
| All scenes in both views, same sounds in the same order | Browser, each scene twice | 16 to 18 |
| Reduced motion | Browser | 19 |
| Atmosphere, and whether the angle makes sense | A person | after 21 |

Data layer and API tests don't apply. Browser tests run in 3 parallel workers. The scene tests double, so they stay
in their own group and can run beside the unit tests.

---

## Risks

1. **Speed.** 224 cells become about 450 elements with a light layer over them. Task 8 measures a walk on 28 rows, with
   the processor slowed 4 times to stand in for a phone. Target: 95% of frames within 33 ms. If it misses, the ground and
   light move to one canvas underneath. Creatures and scenes stay elements, so phase 3 doesn't change.
2. **Refactoring `Stage`** (task 5) could break the scenes you like. It is a separate commit with no visible change, and
   the current browser tests must pass untouched.
3. **The angle may still not make sense to play.** The prototype is there to answer that. The flat grid stays either way.

## Open points

- Design critic's verdict: pending. Changes it asks for go into tasks 7 to 14.
- Zoom in isometric shows an overview with 48 x 24 px tiles, below the spec's 64 px minimum. The plan keeps it, on
  computers only, as something the player asks for.

---

## Gate 2

- [x] Follows the existing structure: pure logic apart from the screen, no change to engine, grid or run
- [x] Each part only uses the one below it: screen, then stage and board, then place, then geometry
- [x] New files and files to change are listed with their location
- [x] Each task is one commit with at most 3 source or test files (generated art aside)
- [x] Dependencies, parallel and sequential tasks are marked
- [x] Logic and UI tests are planned; data and API tests don't apply
- [x] All 9 edge cases have a test
