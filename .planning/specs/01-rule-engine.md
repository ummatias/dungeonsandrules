# Spec 1: Rule engine

**Epic**: rulesanddungeons, feature 1. **Status**: approved with the epic.

## Outcome
Given a world and an action, return the next world, what happened, and why each tile is safe, deadly or blocked.
No Phaser, DOM, clock or random source.

## Rules in scope
R01-R08, R17, R21, R22, R28-R30, R34, R38, R43-R46, R55, plus Goblin (harmless), Rubble, Bridge, Gold, Exit.

## Decisions where the plan is silent
- A creature tile that is not deadly can be entered. Petrified creatures block. A Medusa petrified by a Mirror can be entered (R22).
- The room edge stops rays exactly as a Wall does.
- A tile is checked for danger **on entry, before pickup**, and again after the turn. Otherwise collecting a cursed Scroll would cancel its own danger.
- A Mimic *acts as* its source for tile effects, including counts and packs. It does not copy end-of-turn changes, Medusa's gaze or Golem protection.
- Order: flags and Golem, petrify, Mimic identity, creature effects, amplifiers, Chuck and Mage, Oracle, terrain and items.
- Torch and Mirror are placed on an adjacent empty floor, do not block movement and stay there.
- Thrown items reach 3 tiles (Chebyshev) and pass over walls. A Molotov hits its target tile and the 8 around it,
  removing creatures, pickups, torches and mirrors. Levers and doors survive, as does the thrower.
- Frozen lava lasts 3 actions after the throw.

## Acceptance
- Evaluation never mutates the world; the same input gives the same output.
- Each deadly or blocked tile carries a rule ID, source entity IDs, source tiles and a sentence.
- A danger that something cancels is kept, with what cancelled it.
- A refused action returns a reason and changes nothing.
- Death records the tile, the action and every cause.
