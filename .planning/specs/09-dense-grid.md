# Spec 9: The dense grid

**Epic**: rulesanddungeons, redesign after the first playtest. **Status**: approved through the user's four answers (2026-12-24).
Replaces the screens and generation of features 2, 4, 5 and 8. The rule engine of features 1, 6 and 7 stays.

## Why
The first version showed every deadly tile in small, mostly empty rooms. That gave the answer away. The puzzle is to
work out which cells are safe.

## What
- A flat grid, 8 cells wide, seen from straight above. **Every cell holds something**, shown as art plus name.
- One grid per floor: 8x14, 8x20 and 8x28. Each floor adds creatures and rules.
- Walk one cell at a time from Start to Exit. **The game never hints that a cell is dangerous before you step on it.**
- A deadly cell ends the attempt. The report names the rule and shows its sources on the grid. You start the same grid again.
- Players can mark cells safe or deadly. Marks survive a failed attempt.
- Items work when stepped on (Bow, Molotov, Antidote) or from then on (Mirror Shield, Mask). There is no satchel.
- The plan's rules apply (dungensandrules.md). Section 1.2 "every lethal tile is previewable" gives way: all rules are
  visible, but their results are for the player to work out.
- Bites, fights and crushing are settled before the first step. The page keeps showing what stood there at first.
- A barred cell (web, Minotaur's lane, stone creature) stops you. It counts as a wrong step, so probing has a price.

## Not in the grids
Rules that need a hand-aimed tool or a switch: levers, plates, doors, bells, prisms, gas, and thrown tools other than the
Molotov. The Titan (four tiles) and Chuck (cancels everything) do not fit. The engine still supports and tests them.

## Done when
- Every generated grid has a route proven by playing it through the engine.
- No grid can be won by using only cells that look safe at first sight: at least one interaction is always needed.
- Nothing in the page (class, label, tooltip) reveals a danger before the player finds it.
- Playable by keyboard, mouse and touch at 375, 768 and 1440 px.
