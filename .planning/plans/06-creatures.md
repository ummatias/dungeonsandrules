# Plan 6: Remaining creatures

`creature-rules.ts` gains one entry per creature; `suppress.ts` holds Golem, Chuck, Mage, light and Oracle;
`turn-changes.ts` holds the end-of-turn changes and also feeds the forecast marks. New locks and hazards in `src/gen/`.
Tests: `rules-creatures.test.ts` by rule ID, `turn-changes.test.ts`, and the 500-seed room tests.
