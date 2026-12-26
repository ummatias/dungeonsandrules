# Spec: Isometric view

**Created**: 2026-12-24
**Status**: draft
**Author**: Mateus Matias
**Epic**: rulesanddungeons

---

## Problem

The flat grid is clear to reason about, but it looks like a table. It gives little sense of being inside a dungeon.
An earlier version of the game was isometric and was rejected because it did not make sense to play: small rooms instead
of one dense grid, and an angle that got in the way of the rules. The atmosphere has to come back without losing the
clarity that replaced it.

## Goal

A player can explore every floor in an isometric view with depth and atmosphere, and flip to the flat grid with one key
whenever a row or column needs working out. It succeeds when:

- all three floors can be won in either view, and when switching between them in the middle of a floor;
- switching never changes the run: position, marks, attempts and treasure stay as they were;
- every scene of the flat view also plays in the isometric one;
- the isometric view reveals nothing about danger that the flat view does not.

## User Stories

- As a player, I want to explore the dungeon in an isometric view, so that it feels like a place and not a table, and
  flip to the flat grid when I need to work out a row.
- As a player on a phone, I want to start in the flat grid, so that I can read the cells on a small screen, and still be
  able to try the other view.
- As a returning player, I want the game to open in the view I chose last.

## Requirements

### Must have

**The view**
- Shows the same page as the flat grid: 8 cells wide, 14, 20 or 28 rows, every cell filled.
- Floor tiles are 2:1 diamonds with visible thickness. Walls stand up but stay low. Pits, Lava, Water and Swamp are sunken.
- Creatures and items stand on their tile with a soft shadow. They keep their current front-on art.
- Things nearer the viewer are drawn over things further away, also while they move.
- Light and warmth come from what is really there: Lava, Torches, Generators and the explorer's lantern. The lantern
  lights the same distance on every cell, whatever the cell holds.

**Choosing a view**
- A button in the floor's top bar and the V key switch views. Labels: "Vista isométrica" and "Grade plana".
- First visit: isometric on computers, flat on phones. A phone is any screen that gets the game's existing narrow
  layout (up to 760 px wide, or up to 1000 px in portrait).
- After that the player's own choice wins, on every screen size, and is remembered in the browser.
- Resizing or turning the device never switches the view by itself.

**Reading the page**
- Only the cell being read shows its name (changed 2026-12-24 at the player's request: names on the 8 cells around the explorer were too much). The side panel explains the cell being read, as now.
- The row and column of the cell being read light up as two crossing lanes.
- The player's marks, found dangers, the walked line, faded "now empty" cells and the answers on a cleared floor all
  show in the isometric view, with the same symbols as in the flat one.
- Whatever covers the explorer or the cell being read turns see-through.

**Moving**
- Each arrow or WASD key always moves along the same diagonal: up goes up-right, right goes down-right, down goes
  down-left, left goes up-left. These are the same cells the keys reach in the flat view.
- Nothing on the floor points out possible moves. The side panel explains which way each arrow key goes. (Changed after
  building, at the player's request: there were small arrows around the explorer.)
- The explorer is drawn a quarter larger than in the flat grid.
- A click or tap counts for the floor tile under the pointer, not for a tall creature drawn over it. The tile lights up
  before the step. Touch still reads on the first tap and steps on the second.
- The view follows the explorer in both directions, with more page ahead than behind.

**Scenes and sound**
- All scenes play in both views, with the same order, timing and sounds. Beams and webs run along the tilted rows and
  columns, shockwaves lie flat on the floor, and falling and sinking go into the tile.
- Any input still skips a scene, except looking around by dragging or with the wheel. Reduced motion still turns scenes off and makes the view jump instead of glide.

**Accessibility**
- Both views offer the same keyboard control, focus and screen reader labels. Colour is never the only sign of anything.

### Nice to have

- A short glide between the two views, skipped with reduced motion.
- Dust in the light of Torches and a faint glow over Lava.
- The sample on the title screen shown in the player's chosen view.

### Out of scope

- Changes to the rules, page generator, seeds, saved runs or sounds
- Rotating the camera, or free zoom
- Redrawing creatures from new angles
- Real 3D or voxel graphics
- A different look for each floor

## Data Model

No database. One new entry in the browser's storage, beside the ones for sound and zoom:

| Key | Values | When missing or unreadable |
|---|---|---|
| `rulesanddungeons.view` | `iso`, `flat` | The default for the screen size |

Saved runs keep their format, so runs in progress carry over.

## API Changes

None. The game has no server.

## UI Changes

| Screen | Change |
|---|---|
| Floor | Second view of the page, view button, V key |
| Floor, controls text | Mentions V and explains the diagonals |
| Title | None, unless the nice-to-have sample is built |

All new text is in Brazilian Portuguese. The palette stays the game's own, and vermilion stays reserved for danger that
has already been found.

**Size**
- Computers: tiles at least 64 x 32 px. The 28-row floor is then about 1150 px wide, so the view scrolls both ways.
- Touch: tiles at least 88 x 44 px, which keeps the 44 px touch target. About 4 tiles fit across a 375 px screen.

**What exists already**
- The rules, stepping, runs, sounds and the list of what each scene shows (`scene.ts`) do not know about the view.
- `src/ui/grid-screen.ts` and `src/ui/stage.ts` assume a straight grid and need the real work.
- Isometric floor tiles from the first version are in the git history (commit `44e3295`, `art/tiles.px.js`) as a starting point.

## Edge Cases

1. **A creature or Wall hides a cell.** Walls stay low, and what covers the explorer or the read cell turns see-through.
2. **A click lands on a tall creature that overlaps another cell.** The floor tile under the pointer counts.
3. **The view is switched during a scene.** The scene jumps to its end, its result is applied once, then the view changes.
4. **The view is switched after a death or on a cleared floor.** The result card, answers and focus stay.
5. **The explorer stands in a corner or on the last row.** The view stops at the page's edge, and the explorer stays visible.
6. **Something would give a danger away.** Two cells of one kind look the same, in height, light and shadow, until one
   has been stepped on. The see-through effect depends only on position and on Walls.
7. **Storage is blocked.** Switching works, and the choice lasts until the tab closes.
8. **A Giant crush or wolf pack moves many creatures at once.** They still pass in front of and behind each other correctly.
9. **The V key is pressed in the text field on the title screen.** It types a letter.

## Testing Criteria

**Happy path**
- Win all three floors by keyboard in the isometric view.
- Win one floor while switching views every few steps. Position, marks and counters match a run without switching.
- Computers open in isometric and phones in flat. After choosing the other view and reloading, the choice holds.
- Every scene covered by the browser tests plays to its end in both views, with the same sounds in the same order.

**Edge cases**
- The point at the centre of every tile, on every row, selects that tile, including tiles behind tall creatures and Walls.
- Each arrow key reaches the same cell in both views.
- Before the first step, cells of one kind are identical in the isometric view (the flat view has this test already).
- Switching in the middle of a death scene shows one result and counts one attempt.
- Only the read cell shows its name, and the fatal cell after a death.
- The explorer stays in view through a full 28-row floor at 375, 768 and 1440 px wide.
- With reduced motion, no scene plays and nothing glides.
- With storage blocked, both views work.
- A turning creature and the explorer keep the right drawing order while moving.

**By eye**
- Screenshots of all three floors at the three widths, and the crush, burn, gaze and fall scenes frame by frame.
- A person plays one floor in each view. Tests cannot judge atmosphere or whether the angle makes sense this time.

## Dependencies

- Features 9 (dense grid), 10 (scenes), 11 (sound) and 12 (Portuguese), all done.
- `pxl` to build the new floor and wall tiles. Playing does not need it.
- No new packages.
