# Plan 2: Solver, room generator and floor graph

| File | Holds |
|---|---|
| `src/engine/solver.ts` | Breadth-first search, useful-action listing |
| `src/gen/rng.ts` | Seeded random source |
| `src/gen/draft.ts` | Mutable room under construction, mirrored and transposed variants |
| `src/gen/locks.ts` | Catalogue of locks with their keys |
| `src/gen/room.ts` | Archetypes, scatter, validation, retry |
| `src/gen/floor.ts` | Floor graph, room types, risk, rewards, tier |

Tests first: `solver.test.ts`, `room-gen.test.ts` (500 seeds), `floor.test.ts` (500 seeds).
