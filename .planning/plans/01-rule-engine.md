# Plan 1: Rule engine

`World = { core, player, inventory, status... }`. `core` holds everything the rules read except the player, and is
never mutated. Walking keeps the same `core` object, so its evaluation is cached. That makes the solver cheap.

| File | Holds |
|---|---|
| `src/engine/types.ts` | World, Entity, Action, Cause, Evaluation |
| `src/engine/grid.ts` | Index math, neighbours, rays |
| `src/engine/balance.ts` | Every tunable number |
| `src/engine/catalog.ts` | Names and descriptions of creatures, items, fixtures, terrain |
| `src/engine/rules.ts` | Rule titles by ID |
| `src/engine/evaluate.ts` | Pure evaluation: world core to tile states and causes |
| `src/engine/step.ts` | Actions, end-of-turn changes, death and victory |
| `src/engine/parse.ts` | Text maps to worlds, for tests and hand-made rooms |

Tests first: `tests/unit/rules-prototype.test.ts` (one block per rule ID) and `tests/unit/step.test.ts`.
