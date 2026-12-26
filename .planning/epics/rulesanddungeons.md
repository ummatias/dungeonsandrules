# Epic: rulesanddungeons

**Created**: 2026-12-23
**Status**: done (2026-12-23), on local branch `feature/rulesanddungeons`
**Owner**: team
**Source**: `dungensandrules.md` (section numbers below refer to it)

---

## Why

Build a browser roguelike where the player survives by reading rules, not by fighting. Every room is a
deterministic, fully visible puzzle: creatures are static rule sources, and one wrong step ends the run.
The prototype has to show that a few well-tested rules interact in interesting ways. The full catalogue
then builds on it.

---

## Success Criteria

- [x] A full floor is playable from entrance to boss in the browser: 16-22 rooms, forward branches only, whole map visible.
- [x] Every generated room is proven winnable by a solver. An automated test checks this over at least 500 seeds.
- [x] The same seed, generator version and recorded difficulty always give the same room, and the same actions always give the same result.
- [x] Every deadly tile can be inspected before moving and names its rule and source. Every death report shows the same chain.
- [x] No danger is shown by color alone. The game is fully playable by keyboard and usable at 375, 768 and 1440 px wide.
- [x] Every implemented rule (R01-R70, except R32, reserved by the plan, and R40, which has nothing to protect against) has at least one test named after its ID.

---

## Features

### Milestone A: playable prototype (the §10.3 subset)

| # | Feature | Status | Spec | Plan | Depends On | Effort |
|---|---------|--------|------|------|------------|--------|
| 1 | Rule engine | done | [spec](../specs/01-rule-engine.md) | [plan](../plans/01-rule-engine.md) | — | L |
| 2 | Solver, room generator and floor graph | done | [spec](../specs/02-solver-and-generation.md) | [plan](../plans/02-solver-and-generation.md) | #1 | L |
| 3 | Isometric pixel art set | done | [spec](../specs/03-pixel-art.md) | [plan](../plans/03-pixel-art.md) | — | L |
| 4 | Tactical room screen | done | [spec](../specs/04-room-screen.md) | [plan](../plans/04-room-screen.md) | #1, #3 | L |
| 5 | Run loop: map, rewards, death, saving | done | [spec](../specs/05-run-loop.md) | [plan](../plans/05-run-loop.md) | #2, #4 | M |

### Milestone B: full catalogue

| # | Feature | Status | Spec | Plan | Depends On | Effort |
|---|---------|--------|------|------|------------|--------|
| 6 | Remaining creatures | done | [spec](../specs/06-creatures.md) | [plan](../plans/06-creatures.md) | #5 | L |
| 7 | Remaining items, terrain and mechanisms | done | [spec](../specs/07-items-terrain.md) | [plan](../plans/07-items-terrain.md) | #5 | L |
| 8 | Encounters, bosses and balance | done | [spec](../specs/08-encounters.md) | [plan](../plans/08-encounters.md) | #6, #7 | M |
| 9 | Dense grid redesign (replaces the rooms, map and screens of 2, 4, 5 and 8) | done | [spec](../specs/09-dense-grid.md) | [plan](../plans/09-dense-grid.md) | #1, #6, #7 | L |
| 10 | Auto-scroll and animated scenes | done | [spec](../specs/10-motion.md) | in the spec | #9 | M |
| 11 | Sound effects | done | [spec](../specs/11-sound.md) | in the spec | #10 | M |
| 12 | Portuguese and favicon | done | [spec](../specs/12-portuguese-and-favicon.md) | in the spec | #11 | S |
| 13 | Isometric view, switchable | done | [spec](../specs/isometricview.md) | [plan](../plans/isometricview.md) | #9, #10, #11, #12 | L |
| 14 | Infinite mode after the third floor | done | [spec](../specs/14-infinite-mode.md) | in the spec | #13 | M |

---

## Feature Briefs

### Feature 1: Rule engine
Pure TypeScript with no Phaser import. An action goes in; a new world, the tile states and their explanations come
out. Previews and committed turns use the same function. Covers Skeleton, Goblin, Wolf, Rat, Mage, Wraith, Medusa
and Mimic, plus the prototype items and terrain.

### Feature 2: Solver, room generator and floor graph
Breadth-first search over player position, world, inventory and timers (§8.3). Curated templates with procedural
geometry; rooms that fail validation are rejected. The floor is a directed acyclic graph with one entrance and one boss.

### Feature 3: Isometric pixel art set
Sprites and tiles written as code with `pxl`, one shared palette and one light direction. Creatures must be
recognizable by silhouette alone. Includes hazard patterns and icons, so danger is readable without color.

### Feature 4: Tactical room screen
Phaser draws the board. HTML draws the panels, so text stays sharp and works with screen readers. Hover, tap or
keyboard focus explains a tile and draws lines from each source to its effect. Includes inventory and item targeting.

### Feature 5: Run loop
Title, floor map with room type, risk and reward, room rewards, death report, victory and a local save.
Difficulty changes only between rooms (§1.2). This completes the playable prototype.

### Feature 6: Remaining creatures
The other 23 catalogue creatures, plus Thief, Bandit and Cultist, which other rules need. Built in groups: auras,
lines, end-of-turn changes (Vampire, Orc/Dwarf, Troll), then suppressors (Chuck, Oracle, Golem, Banshee, Gargoyle).

### Feature 7: Remaining items, terrain and mechanisms
Equipment, optics, electricity, gas, fire, timers and pressure plates. Includes a minimal Generator, because
R49 and R69 cannot work without one.

### Feature 8: Encounters, bosses and balance
Encounters A-E from §7.3 (B without the reserved Broodmother), boss rooms, and solver-based checks on solution
length and unused items for the values listed in §10.2.

---

## Problems found in the plan, and the proposed answer

| # | Problem | Proposed answer |
|---|---------|-----------------|
| 1 | **Stuck players are not covered.** A room is winnable on entry, but a wasted item can make it unwinnable without killing the player. | Detect it, say so, and offer to restart the room exactly as it was entered, without its reward. Death still ends the run. |
| 2 | §1.3 says creatures block their tile, but Rat, Wolf, Mage, Oracle and Chuck tiles are called "safe". | A safe creature tile can be entered. Petrified creatures block. |
| 3 | Same seed gives the same room (§8.4), but difficulty adapts to the player (§1.2). | Record the chosen difficulty in the save. A room depends on seed, room ID, difficulty and generator version. |
| 4 | Suppression rules can be circular: Oracle, Chuck, Banshee, Golem, Medusa and Mage affect each other. | One fixed order: petrify, neutralize (checking Golem), amplify, Oracle threshold, then lethal effects. Tested in combinations. |
| 5 | Mirror, Goblin, Thief, Bandit, Cultist, Generator and Bow are used but have no catalogue entry. | Define each in the spec that first needs it. Mirror is an item you carry and place. |
| 6 | §5 says 60 rules but lists 70. R44 repeats R08. | Keep all IDs. R44 shares R08's implementation. |
| 7 | Troll revives an "adjacent" creature in §2.1 but the "nearest eligible cell" in R23. | Adjacent only, in the stated north, east, south, west order. |
| 8 | Room size, Frost Bomb duration, item ranges and Titan band direction have no values. | Start with rooms up to 9x9, 3 actions and range 3, kept in one balance file. Titan direction is set in its spec. |

---

## Risks

- **Rule interactions multiply.** Mitigation: fixed phase order, combination tests, and no creature merged without its tests.
- **Solver cost grows with inventory and timers.** Mitigation: a state limit per room; a room that exceeds it is rejected, never shipped unproven.
- **A busy board becomes unreadable.** Mitigation: explain on focus rather than all at once, and review real screenshots at three widths.
- **Milestone B adds breadth before playtesting.** Mitigation: Milestone A is a complete game, so it is a natural place to stop and play.

---

## Notes

- **Stack**: Phaser 4, TypeScript, Vite, Vitest, Playwright. Browser only; the repo's Kotlin, database and Terraform rules do not apply.
- **Art**: isometric pixel art with `pxl`. The plan fixes pixel art, so voxel (`kiln`) is out. `codixel` needs a reference image from you.
- **Left out, as the plan reserves them (§10.1)**: Dragon and Sword (R32), Broodmother and Beetle, multi-page dungeons, progression between runs.
- **Audio** is not in the plan. Sound effects were added later at the user's request (feature 11). There is no music.
- The folder is not a git repository, so there will be no branches, commits or PR unless one is created.
