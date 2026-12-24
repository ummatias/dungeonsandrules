# Spec 7: Remaining items, terrain and mechanisms

**Epic**: rulesanddungeons, feature 7. **Status**: approved with the epic.

## In scope
Acid, Antidote, Reaper Seal, Cleansing Vial, Fire Bomb, Smoke Bomb, Displacement Scroll, Emergency Flare, Mirror Shield,
Mask, Boots, Insulated Gloves, Hourglass, Rune of Exchange, Bow; Bell, Prism, Generator, Pressure Plate; swamp, pit, moss,
dry moss, planks, deep water, electric and reflective floor, gas. Rules R31, R33, R35-R37, R39, R41, R42, R47-R56, R61, R68-R70.

## Out of scope
Anchor Charm (R40): nothing in the plan moves the player against their will, so it would do nothing.

## Decisions where the plan is silent
- Shield, Mask and Boots last the whole run. Gloves and Antidote last one room. The Shield recharges in every room.
- The Shield stops sight-line dangers: the Cyclops' gaze and the Witch's curse. Titan bands ignore Walls, so they do not count.
- A Mask chain is two or more creatures of one kind side by side.
- Boots refuse unsafe landings instead of letting the player die.
- Hourglass: neither its own turn nor the next one advances timers or gas.
- Rune: any two ordinary creatures of different kinds, anywhere in the room. Golem-shielded and great creatures refuse.
- Vial on a corrupted tile calms every Demon whose corruption touches that connected area.
- Smoke stops creatures' sight, not light and not webs.
- A lever linked to a Prism flips which way it turns light. A Bell rings once.
- Swamp has no rule number in the plan, so it gets R78.

## Frontend changes
Tiles the player is warded against show as protected, with the reason. Boots and Rune get their own aiming (landing tile;
two picks). Levers, plates and their targets are connected with lines on the board before use.
