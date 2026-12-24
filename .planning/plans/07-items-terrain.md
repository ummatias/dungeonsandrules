# Plan 7: Remaining items, terrain and mechanisms

1. `turn.ts` (draft of a turn, memoized changes, switches), `items.ts` (one entry per item), `wards.ts` (what protects the
   player), `rays.ts` (light and gaze through Mirrors, Prisms and reflective floor), gas and power in `terrain-rules.ts`.
2. Solver actions for each item. 3. Locks and hazards. 4. Screen changes. 5. Rewards per floor.
Tests: `items.test.ts`, `mechanisms.test.ts` by rule ID, then the 500-seed room tests and browser tests.
