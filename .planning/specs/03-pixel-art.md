# Spec 3: Isometric pixel art set

**Epic**: rulesanddungeons, feature 3. **Status**: approved with the epic.

## Direction
A cold, violet-grey dungeon seen by one warm lantern. Bone, brass and verdigris carry the interface; vermilion means
death and nothing else. Creatures are chunky, dark-outlined and lit from the upper left, like carved game pieces.

## Rules
- 32x15 diamond tiles, 8 px deep, on one shared palette. Creatures stand 18-34 px tall and are drawn front-on.
- Every creature is recognizable from its silhouette. No two share an outline.
- Danger marks are patterns (diagonal hatching, skull) as well as colors. Blocked, protected and lit tiles each have their own pattern.
- Three floor themes come from palette swaps of the same tiles.
- Sources are `.px.js` files. The built atlas is committed, so the game builds without `pxl`.

## Acceptance
- A test proves that every creature, item, fixture, terrain and room type has a frame in the atlas.
- `pxl lint` is reviewed, and the contact sheet is checked by eye.
