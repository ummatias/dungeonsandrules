# Plan 9: The dense grid

1. `src/grid/content.ts` everything a cell can hold: name, art, rule text, first impression, floor.
2. `src/grid/page.ts` page to settled world. `src/grid/play.ts` one step, with on-step items and explanations.
3. `src/grid/generate.ts` route first, then a seeded search that fills the page, proves the route and rewards tricks and traps.
4. `src/run` attempts, marks, floors, saving. 5. Flat ground art. 6. `src/ui` HTML grid (accessible, sharp text), no Phaser.
7. Remove the old rooms, map and angled board. 8. Unit tests, browser tests, screenshots at three widths.
