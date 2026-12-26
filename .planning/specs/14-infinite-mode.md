# Spec: Infinite mode

**Created**: 2026-12-26
**Status**: built
**Epic**: rulesanddungeons

## Problem

The game ends after the third floor, so players who want more have to start over from the easy floors.

## Must have

- Leaving the third floor still shows "Você escapou" with all results. Its main button goes on into infinite mode; a second one starts a new run.
- Every infinite maze has two rows more than the one before: 30, 32, 34... Width and rules stay those of the third floor. Traps and tricks grow with the rows.
- The next maze is drawn while the current one is played.
- Mazes keep every promise of the floors: proven way out, no way out over cells that merely look safe.
- The run is saved in infinite mode too. A run that was already won can go on.
- Floors 1 to 3 and saved runs do not change.

## Out of scope

Records, daily mazes, wider mazes, new creatures.

## How

Searching a whole large page takes minutes. From the fourth floor on, sections of about 10 rows are solved one by one, put
under each other, and the whole page is mended until the engine proves it (`join` in `src/grid/generate.ts`).
Pages left behind are dropped from the save, so it does not grow with the run.

## Edge cases

- The next maze is not ready yet: the usual "Desenhando a página…" screen.
- Reloading while the next maze is being drawn: "Continuar" draws it again, and the same code gives the same maze.
- Very tall mazes: scrolling stays smooth.
