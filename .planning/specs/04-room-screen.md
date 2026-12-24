# Spec 4: Tactical room screen

**Epic**: rulesanddungeons, feature 4. **Status**: approved with the epic.

## Player story
I see the whole room, understand why any tile would kill me, try ideas without risk, then commit.

## Behaviour
- Every deadly tile is hatched all the time. Blocked, protected and lit tiles have their own patterns.
- Hover, tap or the keyboard cursor opens a **rule card**: what is here, whether it is safe, why, and what cancels it.
  Dotted lines run from each source to the tile. Focusing a creature shows every tile it affects.
- **A deadly step needs two presses.** The first explains the death; the second commits. Moving elsewhere cancels.
- Choosing an item shows where it can go. Focusing a target previews the room as it would be afterwards.
- A far tile offers "Walk here" when a safe path exists.
- If the room can no longer be won, a notice says so and offers a restart without the reward.
- Keyboard: arrows or WASD move, Space waits, E uses what is beside you, 1-9 choose items, Q inspects, R restarts, Esc cancels.

## Layout
Desktop: board on the left, rule card and room legend on the right, satchel under the board.
Phone: board, rule card, then satchel and a diamond pad matching the isometric directions, within thumb reach.

## Accessibility
Rule card is a live region. Targets are at least 44 px. Focus is visible. Reduced motion removes movement.
