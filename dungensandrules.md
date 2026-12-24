# Dungeons and Rules

## Game Design Document --- Creatures, Items, Terrain & Environmental Interactions

**Project:** Isometric environmental roguelike\
**Target:** Browser-first, Phaser + TypeScript\
**Art direction:** Pixel art\
**Dungeon structure:** Branching room graph; 16--22 rooms per floor\
**Map visibility:** Entire floor map visible from the beginning\
**Progression:** One-way; completed rooms cannot be revisited\
**Difficulty:** Dynamic between generated encounters, never secretly
during an encounter\
**Failure:** Player death ends the run\
**Knowledge model:** All active lethal rules and dangerous tiles are
visible and explainable

> **Design principle:** The dungeon is dangerous, but never arbitrary.
> The player is an explorer solving dangerous ecosystems, not a warrior
> clearing rooms. Every creature should change how the player thinks
> about a room; every item should create a new possibility.

------------------------------------------------------------------------

# 1. Game and simulation principles

## 1.1 Core loop

1.  Inspect the room and its visible entities.
2.  Read active rules and preview dangerous, blocked, safe, and unknown
    tiles.
3.  Plan a route and identify useful interactions.
4.  Take one action: move, interact, use an item, or wait.
5.  Resolve all environmental effects deterministically.
6.  Reach the exit, collect the room reward, and choose a forward branch
    on the dungeon map.

There is no conventional attack action and no enemy chase or patrol
behavior. Creatures are static environmental rule sources. Their effects
can still change when the player moves, activates mechanisms, moves
objects, or uses items.

## 1.2 Non-negotiable rules

-   No hidden lethal effects. Every currently active lethal tile must be
    previewable and have an explanation.
-   No arbitrary deaths. The death report identifies the exact cause and
    contributing rule chain.
-   No impossible rooms. Every generated encounter must have at least
    one validated solution.
-   No mid-encounter difficulty scaling. Once a room is generated and
    entered, its geometry, entities, rules, and rewards remain fixed.
-   No rule-order surprises. Effects are combined by explicit semantics,
    never by "last rule wins."
-   The same world state and action always produce the same result.
-   The logical grid and simulation are independent of Phaser and
    isometric screen coordinates.

## 1.3 Grid and movement

-   Rooms use integer grid coordinates `(x, y)`.
-   Movement is orthogonal only: north, south, east, west.
-   One movement action advances exactly one logical tile.
-   Diagonal adjacency is used by some creature and item rules, but
    never for player movement.
-   Walls and explicitly blocked tiles cannot be entered.
-   Deadly tiles are physically traversable in the simulation model but
    cause immediate death upon entry. The interface must warn the player
    before commitment.
-   A creature occupying a tile normally blocks player occupancy unless
    a creature-specific rule says otherwise.
-   Reaching the exit completes the room.
-   The isometric renderer maps logical coordinates to screen
    coordinates; pathfinding and rules never use screen coordinates.

## 1.4 Tile-state semantics

Tile state is derived from the current world state. It is not
permanently stored as an authoritative property.

  -----------------------------------------------------------------------
  State                               Meaning
  ----------------------------------- -----------------------------------
  Safe                                No currently active lethal effect
                                      applies.

  Deadly                              One or more active lethal effects
                                      apply.

  Blocked                             The player cannot enter the tile.

  Unknown                             Used only before the relevant room
                                      information has been revealed; not
                                      used for active lethal rules in the
                                      selected fully visible rules model.

  Protected                           A specific protection applies to a
                                      named hazard category; it does not
                                      mean universally safe.

  Neutralized                         A creature or mechanism remains
                                      present but its specified harmful
                                      effect is suppressed.
  -----------------------------------------------------------------------

**Combination semantics**

1.  Blocked terrain remains blocked unless an explicit rule changes its
    blocking state.
2.  Lethal effects combine: if any unneutralized lethal effect applies,
    the tile is deadly.
3.  A protection only counters the hazard category it explicitly names.
4.  Neutralizing a creature suppresses its specified effects; it does
    not automatically destroy the creature or remove its occupancy.
5.  Destroying an entity removes it and its effects.
6.  Transforming an entity removes its old type and creates the new
    type, which immediately participates in applicable rules.
7.  Rules are evaluated from one consistent world snapshot, then effects
    are resolved in a deterministic phase order.
8.  Contradictory or unsupported effects are rejected by
    development-time validation.

## 1.5 Turn resolution pipeline

1.  Receive player action.
2.  Validate action and target.
3.  Apply direct action changes (movement, item use, mechanism
    activation).
4.  Apply transformations and destruction caused directly by that
    action.
5.  Evaluate all environmental rules from the resulting world state.
6.  Combine and resolve effects.
7.  Derive tile states and danger previews.
8.  If the player occupies a deadly tile, end the run.
9.  If the player reaches the exit, complete the room.
10. Update presentation and map progression.

Hover previews and tile inspection must be pure calculations: they
cannot mutate the world.

------------------------------------------------------------------------

# 2. Creatures

The catalogue below contains **30 creatures**. Difficulty is a suggested
encounter-design rating, not a combat statistic. Creatures do not have
hit points unless a future design explicitly introduces a non-combat
durability puzzle.

## Creature interaction vocabulary

-   **Deadly:** entering the creature's tile kills the player.
-   **Aura:** affects a defined neighborhood.
-   **Line effect:** travels along a row or column and may be stopped by
    walls.
-   **Neutralized:** harmful rules are suppressed, but the entity
    remains.
-   **Protected:** resists a specific named effect.
-   **Static:** does not move or take an ordinary enemy turn.

## 2.1 Core creatures

### 1. Skeleton

-   **Role:** Basic deadly obstacle.
-   **Rule:** Its occupied tile is deadly.
-   **Interactions:** Can be destroyed by effects that explicitly
    destroy ordinary undead or creatures. Counts as a creature for
    number tiles unless neutralized or removed.
-   **Difficulty:** Low.
-   **Design note:** A baseline threat used to teach inspection and
    route planning.

### 2. Mummy

-   **Role:** Undead with a short-range curse.
-   **Rule:** Its tile is deadly. Empty floor orthogonally adjacent to
    it becomes cursed and deadly.
-   **Interactions:** A Wall blocks the curse only when it lies between
    the Mummy and the affected tile; adjacent terrain that is already
    deadly remains deadly. Fire-based items may destroy it if their
    description includes mummies.
-   **Difficulty:** Moderate.
-   **Telegraph:** Show the four affected neighboring tiles.

### 3. Witch

-   **Role:** Long-range curse source.
-   **Rule:** Its tile is deadly. It curses the nearest visible item in
    the same row or column; the cursed item's tile becomes deadly.
-   **Interactions:** Walls block the line. If multiple eligible items
    are equally near, all tied items are cursed.
-   **Difficulty:** Moderate.
-   **Telegraph:** Draw the line and mark each selected item.

### 4. Ogre

-   **Role:** Large-area brute.
-   **Rule:** Its tile and the four orthogonally adjacent tiles are
    deadly.
-   **Interactions:** Walls do not stop the adjacent aura; only occupied
    grid adjacency matters. A specific stun or neutralization effect can
    suppress the aura.
-   **Difficulty:** Moderate.

### 5. Troll

-   **Role:** Regenerating hazard.
-   **Rule:** Its tile is deadly. If not destroyed, it restores one
    adjacent destroyed ordinary creature at the end of an action,
    choosing the nearest eligible cell; ties resolve by north, east,
    south, west order.
-   **Interactions:** Fire permanently prevents its regeneration while
    the Troll remains in the room. Regeneration cannot create an entity
    on a blocked or occupied tile.
-   **Difficulty:** High.
-   **Telegraph:** Mark the potential regeneration cell before the
    player commits to an action that enables it.

### 6. Demon

-   **Role:** Corrupting aura.
-   **Rule:** Its tile is deadly. Empty floor in its 8-neighborhood
    becomes corrupted and deadly.
-   **Interactions:** A named holy or cleansing effect can neutralize
    the aura. Walls do not block this local aura.
-   **Difficulty:** High.

### 7. Cyclops

-   **Role:** Directional line threat.
-   **Rule:** Its tile is deadly. The nearest tile in each of its four
    orthogonal directions is marked by a crushing gaze; the gaze
    continues through empty floor until the first Wall or room boundary.
-   **Interactions:** A Mirror redirects one gaze line by 90 degrees. A
    Wall blocks the line.
-   **Difficulty:** High.
-   **Telegraph:** Show all four lines and any reflected path.

### 8. Minotaur

-   **Role:** Corridor control.
-   **Rule:** Its tile is deadly. Every empty tile in the same row and
    column is blocked while there is an unobstructed line between it and
    the Minotaur.
-   **Interactions:** Walls stop the blocking lines. Destroying or
    neutralizing the Minotaur clears them.
-   **Difficulty:** High.
-   **Design note:** This is a movement-control creature, not a lethal
    line attack.

### 9. Spider

-   **Role:** Web hazard.
-   **Rule:** Its tile is deadly. It webs up to two empty tiles in each
    orthogonal direction, stopping at Walls. Webbed tiles are blocked.
-   **Interactions:** Fire destroys webs but does not automatically
    destroy the Spider. A web can be cleared by a specific cutting item.
-   **Difficulty:** Moderate.

### 10. Snake

-   **Role:** Adjacent poison threat.
-   **Rule:** Its tile is deadly. Empty orthogonally adjacent tiles are
    poisoned and deadly.
-   **Interactions:** A Wall does not stop adjacency. Antidote protects
    the player from Snake poison only; it does not protect from other
    lethal hazards.
-   **Difficulty:** Low--moderate.

### 11. Zombie

-   **Role:** Cluster hazard.
-   **Rule:** Its tile is deadly. Two or more orthogonally connected
    Zombies form a horde; every tile occupied by a horde member and
    every empty tile orthogonally adjacent to any horde member becomes
    deadly.
-   **Interactions:** Molotov destroys a targeted Zombie and all
    entities in its 8-neighborhood, but leaves terrain unchanged. Fire
    effects are resolved simultaneously.
-   **Difficulty:** Moderate--high.

### 12. Medusa

-   **Role:** Line-of-sight petrification.
-   **Rule:** Its tile is deadly. Every creature in its row and column
    becomes petrified until the first Wall in each direction. Petrified
    creatures become blocked and cannot emit their normal effects.
-   **Interactions:** A Mirror in the same unobstructed row or column
    reflects the gaze and petrifies the Medusa instead. The Medusa's
    tile then becomes safe, and its gaze ends.
-   **Difficulty:** High.
-   **Telegraph:** Show all gaze rays and petrified targets.

### 13. Wraith

-   **Role:** Phase-like danger.
-   **Rule:** Its tile is deadly. Empty tiles in its 8-neighborhood are
    deadly unless illuminated by Torch light.
-   **Interactions:** Mage protection neutralizes Wraith effects
    according to the Mage rule. Torch light counters only the Wraith's
    aura, not the Wraith's occupied tile.
-   **Difficulty:** Moderate.

### 14. Rat

-   **Role:** Threshold-based swarm.
-   **Rule:** Individual Rat tiles are safe while the total number of
    active Rats in the room is below 10. At 10 or more, every Rat tile
    becomes deadly.
-   **Interactions:** Destroying or transforming Rats updates the
    room-wide count immediately. Rats separated by walls still count
    toward the same room total.
-   **Difficulty:** Variable.
-   **Design note:** The danger comes from population, not adjacency.

### 15. Wolf

-   **Role:** Pack formation.
-   **Rule:** A lone Wolf's tile is safe. Two or more orthogonally
    connected Wolves form a pack; every Wolf tile in that connected pack
    becomes deadly.
-   **Interactions:** A Wolf can be separated from its pack by
    destroying, transforming, or neutralizing a connecting Wolf. A
    neutralized Wolf does not connect packs.
-   **Difficulty:** Variable.
-   **Design note:** Wolves remain static. The player manipulates the
    pack's structure rather than luring it.

### 16. Mimic

-   **Role:** Dynamic identity copier.
-   **Rule:** A Mimic copies the effects of the nearest non-Mimic
    creature in its row or column, provided no Wall lies between them.
    If there are tied nearest creatures, it copies all their applicable
    effects.
-   **Interactions:** Mimic chains resolve to the first eligible
    non-Mimic creature. If no eligible creature exists, the Mimic is
    harmless but still occupies its tile. Mimics do not copy terrain or
    items.
-   **Difficulty:** High.
-   **Telegraph:** Display the copied creature and its source line.

### 17. Mage

-   **Role:** Protective support creature.
-   **Rule:** Mage tile is safe unless a Scroll is in any of its 8
    neighboring cells, in which case the Mage tile becomes deadly.
-   **Interactions:** While an active Mage is present in the room, all
    Wraith aura effects are neutralized room-wide. The Wraith's occupied
    tile remains deadly. A neutralized Mage grants no protection.
-   **Difficulty:** Moderate.
-   **Design note:** The Mage is not automatically an enemy; it changes
    the value of other creatures and nearby items.

### 18. Orc

-   **Role:** Faction member.
-   **Rule:** Orc tile is deadly. Orcs and Dwarves form orthogonally
    connected faction groups. If an Orc group touches a Dwarf group,
    both groups resolve a conflict.
-   **Interactions:** The larger group survives and the smaller group is
    destroyed. Equal group sizes cause both groups to be destroyed.
    Walls and other entities interrupt adjacency.
-   **Difficulty:** Variable.

### 19. Dwarf

-   **Role:** Faction member and Orc counter.
-   **Rule:** Dwarf tile is deadly. Dwarves participate in the same
    group-conflict rule as Orcs.
-   **Interactions:** Same resolution as Orcs. Surviving Dwarves remain
    deadly on their occupied tiles.
-   **Difficulty:** Variable.

### 20. Vampire

-   **Role:** Infection system.
-   **Rule:** Vampire tile is deadly. At the end of each player action,
    each Vampire converts orthogonally adjacent Bandits, Thieves, and
    Cultists into Vampires.
-   **Interactions:** Conversion is simultaneous. Newly converted
    Vampires begin spreading on the next action, not during the same
    propagation pass. Walls and non-susceptible entities stop infection.
-   **Difficulty:** High.
-   **Design note:** Infection is deterministic and must be previewed
    before an action that allows it to spread.

### 21. Giant

-   **Role:** Line-based crushing.
-   **Rule:** Giant tile is deadly. If two Giants share a row or column
    with no Wall between them, every creature strictly between them is
    destroyed.
-   **Interactions:** Terrain and items are unaffected. Giants remain
    deadly. A destroyed creature no longer contributes to creature
    counts or creature-based rules.
-   **Difficulty:** High.

### 22. Oracle

-   **Role:** Defensive anomaly.
-   **Rule:** Oracle tile is safe and the Oracle is immune to creature
    effects.
-   **Interactions:** If at least four of its eight neighboring cells
    contain active deadly creatures, the Oracle neutralizes
    creature-generated lethal effects in its 8-neighborhood. It does not
    neutralize terrain hazards, item hazards, or Wall blocking.
-   **Difficulty:** High.
-   **Design note:** A dangerous room can become safer around the Oracle
    when enough threats surround it.

### 23. Reaper

-   **Role:** Wide-area death aura.
-   **Rule:** Reaper tile is deadly. All tiles within Chebyshev distance
    2 (a 5×5 square centered on the Reaper) are deadly, excluding Walls
    which remain blocked.
-   **Interactions:** Oracle is immune to the Reaper's effects and can
    neutralize creature-generated danger in its own neighborhood under
    its normal rule. A specific Reaper Seal can neutralize the aura.
-   **Difficulty:** Extreme.
-   **Telegraph:** Show the complete square danger area.

### 24. Titan

-   **Role:** Large-scale lane control.
-   **Rule:** Titan occupies a 2×2 footprint. Its footprint is deadly
    and blocks light. It projects a marked horizontal band three tiles
    deep from the footprint across the room.
-   **Interactions:** Walls do not stop the Titan's projected band. The
    Titan also blocks Torch light and line-of-sight beams. Mechanisms
    can deactivate the band.
-   **Difficulty:** Extreme.
-   **Design note:** The footprint and projection must be visibly
    distinct.

### 25. Chuck

-   **Role:** Global neutralizer.
-   **Rule:** Chuck's occupied tile is safe. While Chuck is active, all
    creature-generated lethal effects in the room are neutralized.
    Terrain hazards and item hazards remain active.
-   **Interactions:** Chuck does not remove creatures, alter creature
    counts, or suppress terrain rules. If Chuck is neutralized or
    destroyed, creature effects resume immediately.
-   **Difficulty:** Special.
-   **Design note:** Chuck can make a creature-dense room traversable
    while leaving terrain puzzles intact.

### 26. Gargoyle

-   **Role:** Long-range creature amplifier.
-   **Rule:** Gargoyle tile is deadly. Other creatures in its
    unobstructed row and column become deadly, even if normally
    harmless.
-   **Interactions:** Walls block its lines. It does not affect terrain
    or items. Neutralizing the Gargoyle removes the amplification.
-   **Difficulty:** High.

### 27. Wisp

-   **Role:** Shadow activator.
-   **Rule:** Wisp tile is deadly. Every Shadow terrain tile in the room
    becomes deadly while the Wisp is active.
-   **Interactions:** Torch illumination neutralizes Shadow danger only
    within illuminated cells. Walls block Torch light. The Wisp's own
    tile remains deadly even when illuminated.
-   **Difficulty:** Moderate--high.

### 28. Ooze

-   **Role:** Expanding floor hazard.
-   **Rule:** Ooze tile is deadly. Empty floor orthogonally adjacent to
    an Ooze becomes slimed and deadly.
-   **Interactions:** Multiple Oozes combine their affected areas. Walls
    and blocked terrain stop spread. Acid Flask destroys an Ooze;
    destroying it removes its generated slime immediately.
-   **Difficulty:** Moderate.

### 29. Banshee

-   **Role:** Creature aura amplifier.
-   **Rule:** Banshee tile is deadly. All creatures in its
    8-neighborhood become deadly regardless of their normal
    creature-tile safety rules.
-   **Interactions:** It does not make empty floor deadly. Neutralizing
    the Banshee removes the amplification. Protection from another
    creature's effect does not automatically protect against the
    Banshee.
-   **Difficulty:** High.

### 30. Crystal Golem

-   **Role:** Anti-neutralization guardian.
-   **Rule:** Crystal Golem tile is deadly. Creatures aligned with it in
    the same unobstructed row or column are protected from
    neutralization effects.
-   **Interactions:** Walls block its protection lines. It does not
    protect creatures from destruction, transformation, or terrain
    hazards unless an effect explicitly says otherwise.
-   **Difficulty:** High.

------------------------------------------------------------------------

# 3. Items

The catalogue contains **24 items**, divided into consumables,
equipment, and special objects.

An item description must always specify: - Whether it is collected,
activated, equipped, or placed. - Its range and targeting rules. -
Whether it is consumed. - Which entity categories it affects. - Whether
it changes the world immediately or at the end of an action.

## 3.1 Consumables

### 1. Molotov

-   **Use:** Target a tile within the item's range.
-   **Effect:** Destroys a Zombie on the target tile and all entities in
    its 8-neighborhood.
-   **Terrain:** Unchanged.
-   **Consumption:** One use.
-   **Special:** All affected entities are removed simultaneously.

### 2. Acid Flask

-   **Use:** Target one creature or destructible mechanism in range.
-   **Effect:** Destroys the target.
-   **Limitations:** Cannot destroy Walls, permanent terrain, or
    indestructible entities.
-   **Consumption:** One use.

### 3. Frost Bomb

-   **Use:** Target a tile.
-   **Effect:** Freezes Lava in a 3×3 area for a defined number of
    player actions. Frozen Lava becomes safe and stops emitting its
    adjacent lethal effect.
-   **Expiration:** Lava returns to its original state and rules after
    the duration.
-   **Consumption:** One use.
-   **Telegraph:** Show the duration and all affected cells.

### 4. Antidote

-   **Use:** Activate before entering a room or while in a safe state.
-   **Effect:** Protects against Snake poison for the current room.
-   **Limitations:** Does not protect against other deadly effects.
-   **Consumption:** One use.

### 5. Reaper Seal

-   **Use:** Target a Reaper.
-   **Effect:** Neutralizes that Reaper's aura for the current room.
-   **Limitations:** Does not make the Reaper's occupied tile safe.
-   **Consumption:** One use.

### 6. Cleansing Vial

-   **Use:** Target a Demon or corrupted tile.
-   **Effect:** Neutralizes the Demon aura or clears one connected
    corrupted area, depending on target.
-   **Limitations:** Does not remove unrelated lethal effects.
-   **Consumption:** One use.

### 7. Fire Bomb

-   **Use:** Target a tile.
-   **Effect:** Destroys Spider webs in a 3×3 area and ignites flammable
    terrain in the affected area.
-   **Limitations:** Does not automatically destroy creatures unless
    their rules explicitly say fire destroys them.
-   **Consumption:** One use.

### 8. Smoke Bomb

-   **Use:** Target the player's tile or an adjacent tile.
-   **Effect:** Blocks creature line-of-sight effects through a 3×3 area
    for the current action and the next action.
-   **Limitations:** Does not block adjacency auras, terrain hazards, or
    effects explicitly unaffected by smoke.
-   **Consumption:** One use.

### 9. Displacement Scroll

-   **Use:** Select a safe, unoccupied tile within a fixed range.
-   **Effect:** Teleports the player to that tile.
-   **Limitations:** Cannot target Walls, blocked cells, creatures, or
    deadly cells.
-   **Consumption:** One use.

### 10. Emergency Flare

-   **Use:** Activate in the current room.
-   **Effect:** Illuminates the player's row and column to room
    boundaries, stopping at Walls, for a short duration.
-   **Interactions:** Reveals and neutralizes Shadow hazards in
    illuminated cells.
-   **Consumption:** One use.

## 3.2 Equipment

### 11. Mirror Shield

-   **Type:** Equipment.
-   **Effect:** Protects the player from one line-of-sight creature
    effect per room.
-   **Limitations:** Does not protect against proximity auras, direct
    creature occupancy, terrain hazards, or global effects.
-   **Charge:** One block per room.
-   **Feedback:** Clearly indicate when the charge is consumed.

### 12. Mask

-   **Type:** Equipment.
-   **Effect:** Allows the player to cross a connected chain of
    identical deadly creatures as though their occupied tiles were
    traversable.
-   **Exit condition:** The player must step off the chain onto an
    adjacent safe tile.
-   **Limitations:** Does not protect against terrain hazards or
    unrelated creature effects.
-   **Design note:** The chain must be orthogonally connected.

### 13. Torch

-   **Type:** Equipment or placeable object, depending on encounter
    definition.
-   **Effect:** Emits light along its row and column until a Wall or
    room boundary.
-   **Interactions:** Makes Shadow terrain safe and counters Wraith aura
    effects in illuminated cells.
-   **Limitations:** Does not make creature-occupied tiles safe and does
    not counter unrelated hazards.

### 14. Boots of the Bridge

-   **Type:** Equipment.
-   **Effect:** Allows the player to jump over exactly one adjacent
    deadly tile in an orthogonal direction and land on the next safe
    tile.
-   **Limitations:** Cannot jump over Walls, multiple tiles, or blocked
    cells. The landing tile must be safe.
-   **Design note:** This is a movement capability, not general hazard
    immunity.

### 15. Anchor Charm

-   **Type:** Equipment.
-   **Effect:** Prevents teleportation, displacement, and forced
    movement affecting the player.
-   **Limitations:** Does not prevent ordinary player movement or room
    transitions.
-   **Scope:** Current room unless explicitly upgraded.

### 16. Insulated Gloves

-   **Type:** Equipment.
-   **Effect:** Protect the player from Electric Floor hazards.
-   **Limitations:** Do not protect against Lava, poison, creature
    effects, or other hazards.
-   **Scope:** Current room.

## 3.3 Special objects and mechanisms

### 17. Gold

-   **Type:** Collectible.
-   **Effect:** Adds currency to the run.
-   **Rule:** Gold tile is safe unless a Thief is orthogonally adjacent,
    in which case the Gold tile becomes deadly.
-   **Interactions:** Thief removal or displacement can restore safety.

### 18. Gem

-   **Type:** Collectible.
-   **Effect:** Valuable currency or score.
-   **Rule:** Same adjacency danger rule as Gold when a Thief is
    orthogonally adjacent.
-   **Design note:** Gem and Gold are separate reward values but share
    the same hazard interaction.

### 19. Scroll

-   **Type:** Collectible.
-   **Rule:** Safe by default. A Scroll within the 8-neighborhood of a
    Mage makes both the Scroll tile and Mage tile deadly.
-   **Interactions:** Moving or collecting the Scroll can deactivate the
    condition after the action resolves.

### 20. Lever

-   **Type:** Mechanism.
-   **Effect:** Activates linked doors, bridges, lights, or traps.
-   **Rule:** Lever activation is a player interaction and advances one
    action.
-   **Design note:** Every lever must visibly identify its linked
    mechanism before activation.

### 21. Resonance Bell

-   **Type:** Special object.
-   **Effect:** When activated, neutralizes creature effects in its row
    and column until the end of the next player action.
-   **Limitations:** Walls block its resonance. Does not neutralize
    terrain or item hazards.
-   **Consumption:** Reusable if the room specifies it; otherwise one
    activation.

### 22. Prism

-   **Type:** Special object.
-   **Effect:** Redirects an incoming Torch light ray by 90 degrees.
-   **Interactions:** Light continues until it reaches a Wall, room
    boundary, or another optical object.
-   **Design note:** Direction and resulting illuminated cells must be
    previewed.

### 23. Hourglass

-   **Type:** Special object.
-   **Effect:** Freezes environmental timers and duration-based effects
    for one player action.
-   **Limitations:** Does not make deadly tiles safe, undo an already
    resolved effect, or prevent direct player action consequences.
-   **Design note:** It pauses timed state changes, not the rule engine
    itself.

### 24. Rune of Exchange

-   **Type:** Special object.
-   **Effect:** Swaps the positions of two creatures of the same
    category.
-   **Limitations:** Cannot target a Wall, player, boss, protected
    creature, or entity occupying an incompatible footprint.
-   **Interactions:** All rules are recalculated after the swap.

------------------------------------------------------------------------

# 4. Terrain types

The catalogue contains **16 terrain types**. Terrain may be safe,
deadly, blocked, opaque, conductive, flammable, or interactive. These
are independent properties, not mutually exclusive categories.

### 1. Floor

-   **Properties:** Passable, safe.
-   **Rule:** Default traversable room tile.
-   **Interactions:** Can become deadly or blocked through other rules.

### 2. Wall

-   **Properties:** Blocked, opaque, non-passable.
-   **Rule:** Blocks player movement, Torch light, line-of-sight, and
    line-based creature effects where specified.
-   **Interactions:** Cannot be destroyed unless a specific mechanism
    explicitly allows it.

### 3. Lava

-   **Properties:** Passable but deadly.
-   **Rule:** Lava tile is deadly. Its four orthogonally adjacent cells
    are also deadly.
-   **Interactions:** Frost Bomb temporarily freezes Lava and suppresses
    its adjacent effect. Multiple Lava sources combine.

### 4. Spikes

-   **Properties:** Deadly.
-   **Rule:** Occupied tile is deadly.
-   **Interactions:** A pressure mechanism may retract them if
    explicitly linked.

### 5. Swamp

-   **Properties:** Deadly.
-   **Rule:** Occupied tile is deadly.
-   **Interactions:** Bridge can cover it; ordinary light does not make
    it safe.

### 6. Pit

-   **Properties:** Deadly.
-   **Rule:** Occupied tile is deadly.
-   **Interactions:** Bridge or a specifically defined platform can
    cover it.

### 7. Rubble

-   **Properties:** Passable, safe.
-   **Rule:** No inherent hazard.
-   **Interactions:** Can block light only if a room variant explicitly
    marks it opaque; default rubble does not.

### 8. Moss

-   **Properties:** Passable, safe.
-   **Rule:** No inherent hazard.
-   **Interactions:** May be flammable if marked as Dry Moss; ordinary
    Moss is not flammable.

### 9. Planks

-   **Properties:** Passable, safe, flammable.
-   **Rule:** Safe to cross.
-   **Interactions:** Fire can ignite Planks, replacing them with
    Burning Planks for a defined duration; Burning Planks are deadly.

### 10. Bridge

-   **Properties:** Passable, safe.
-   **Rule:** Covers a single hazard tile or spans a defined gap.
-   **Interactions:** Can be activated, moved, or destroyed only if the
    room defines such behavior.

### 11. Shadow

-   **Properties:** Passable; conditionally deadly.
-   **Rule:** Safe by default. Deadly while a Wisp is active in the
    room.
-   **Interactions:** Torch light neutralizes Shadow danger in
    illuminated cells.

### 12. Deep Water

-   **Properties:** Blocked to ordinary movement, conductive.
-   **Rule:** Player cannot enter without a bridge or a specifically
    defined movement ability.
-   **Interactions:** Conducts electricity between orthogonally
    connected water cells when connected to an active Electric Floor or
    Generator.

### 13. Electric Floor

-   **Properties:** Passable, conditionally deadly, conductive.
-   **Rule:** Safe while unpowered. Deadly when connected to an active
    Generator through conductive terrain.
-   **Interactions:** Insulated Gloves protect the player from this
    hazard category only.

### 14. Reflective Floor

-   **Properties:** Passable, safe, reflective.
-   **Rule:** Redirects light or beam effects by 90 degrees according to
    its fixed orientation.
-   **Interactions:** Does not redirect creature auras or adjacency
    effects.

### 15. Pressure Plate

-   **Properties:** Passable, interactive.
-   **Rule:** Entering the tile activates its linked mechanism.
-   **Interactions:** Can open doors, retract Spikes, power Electric
    Floor, or trigger traps. The linked effects must be previewed.

### 16. Poison Gas

-   **Properties:** Conditionally deadly.
-   **Rule:** Gas occupies a connected region of empty passable floor.
    It spreads one tile per player action from each active gas source.
-   **Interactions:** Walls and blocked terrain stop spread. Ventilation
    mechanisms clear or redirect gas. Gas does not spread through
    occupied creature tiles unless a room rule explicitly allows it.

------------------------------------------------------------------------

# 5. Rules and interactions

This section defines **60 rules and interactions**. Each rule is
intended to be implemented as a modular, deterministic rule evaluator.

## 5.1 Creature rules

### R01 --- Basic creature occupancy

A creature marked deadly makes its occupied tile deadly. Creature
occupancy and creature effects are separate: destroying a creature
removes both; neutralizing it suppresses only the effects specified by
its neutralization definition.

### R02 --- Rat population threshold

Count all active Rats in the room. At 10 or more, every Rat tile is
deadly. At fewer than 10, Rat tiles are safe unless another rule affects
them.

### R03 --- Wolf pack formation

Build orthogonally connected components of active Wolves. Components of
size one are harmless. Components of size two or more make all member
tiles deadly.

### R04 --- Wolf pack splitting

If a Wolf is destroyed, transformed, or neutralized, recalculate
connected components. A formerly connected pack may split into harmless
lone Wolves.

### R05 --- Mimic identity copying

A Mimic copies effects from the nearest eligible non-Mimic creature in
its row or column with no Wall between. Resolve ties by applying all
tied effects. No eligible source means no copied effect.

### R06 --- Mimic chain resolution

Mimics never copy another Mimic. Resolve each Mimic directly against
eligible non-Mimic sources, avoiding recursive loops.

### R07 --- Mage and Wraith protection

An active Mage suppresses Wraith aura effects room-wide. Wraith occupied
tiles remain deadly. If the Mage is neutralized or removed, Wraith auras
resume.

### R08 --- Mage and Scroll curse

A Scroll in any of the eight neighboring cells makes the Mage tile and
Scroll tile deadly. Collecting or moving the Scroll triggers immediate
recalculation.

### R09 --- Orc and Dwarf faction conflict

Find orthogonally connected Orc and Dwarf groups. When groups touch,
compare group sizes. Larger group survives; smaller group is destroyed;
ties destroy both groups.

### R10 --- Vampire infection

At the end of an action, each Vampire converts orthogonally adjacent
Bandits, Thieves, and Cultists. Conversion is simultaneous. Newly
converted Vampires spread on the following action.

### R11 --- Giant crushing line

Two Giants aligned in the same row or column with no Wall between
destroy all creatures strictly between them. Terrain and items remain
unchanged.

### R12 --- Oracle defensive threshold

If four or more cells in the Oracle's 8-neighborhood contain active
deadly creatures, the Oracle neutralizes creature-generated lethal
effects in its 8-neighborhood. It does not neutralize terrain or item
hazards.

### R13 --- Reaper square aura

A Reaper makes all cells within Chebyshev distance two deadly. Walls
remain blocked. Oracle immunity and Reaper Seal interactions apply as
specified.

### R14 --- Titan projection

A Titan's 2×2 footprint is deadly and blocks light. Its projected
three-tile-deep horizontal band is deadly. The band is visibly marked
and remains active until its linked mechanism deactivates it.

### R15 --- Chuck creature neutralization

While Chuck is active, all creature-generated lethal effects in the room
are neutralized. Terrain and item hazards remain. Creature counts and
occupancy are unchanged.

### R16 --- Gargoyle alignment

A Gargoyle makes other creatures in its unobstructed row and column
deadly. Walls stop its effect. It does not affect terrain or items.

### R17 --- Wisp and Shadow

An active Wisp makes every Shadow tile deadly. Torch illumination
neutralizes Shadow danger only in illuminated cells.

### R18 --- Ooze spread

An Ooze makes empty orthogonally adjacent floor deadly. Multiple Oozes
combine their affected cells. Walls and blocked terrain stop spread.

### R19 --- Banshee amplification

A Banshee makes creatures in its 8-neighborhood deadly. It does not
affect empty floor or terrain.

### R20 --- Crystal Golem protection

Creatures aligned with a Crystal Golem in an unobstructed row or column
cannot be neutralized. This does not prevent destruction or
transformation.

### R21 --- Medusa petrification

A Medusa petrifies creatures in its row and column until the first Wall
in each direction. Petrified creatures become blocked and do not emit
their normal rules.

### R22 --- Mirror reflection against Medusa

A Mirror in the same unobstructed row or column reflects the Medusa's
gaze, petrifying the Medusa instead. The Medusa tile becomes safe and
its gaze ends.

### R23 --- Troll regeneration

At the end of an action, a living Troll restores one eligible destroyed
ordinary creature in the nearest eligible cell. Fire disables this
regeneration. The selection and tie-breaking order are deterministic.

### R24 --- Spider web

A Spider creates blocked web tiles up to two cells in each orthogonal
direction, stopping at Walls. Fire or a cutting item removes web tiles.

### R25 --- Snake poison

A Snake makes orthogonally adjacent empty cells deadly. Antidote
protects the player from Snake poison only.

## 5.2 Item rules

### R26 --- Gold and Thief

Gold is safe unless a Thief occupies an orthogonally adjacent cell. Then
the Gold tile becomes deadly.

### R27 --- Gem and Thief

Gems follow the same adjacency rule as Gold.

### R28 --- Torch illumination

Torch light travels along its row and column until a Wall or room
boundary. It passes through ordinary creatures and objects unless an
entity explicitly blocks light.

### R29 --- Torch and Shadow

Illuminated Shadow tiles are safe, even when a Wisp is active. The
Wisp's own occupied tile remains deadly.

### R30 --- Torch and Wraith

Torch illumination suppresses Wraith aura effects in illuminated cells.
It does not make the Wraith's occupied tile safe.

### R31 --- Bow

Collecting a Bow neutralizes active deadly creatures exactly five cells
away in the four orthogonal directions. Walls do not block the range
check unless the Bow variant explicitly says so. Neutralized creatures
remain and no longer count toward creature-count rules.

### R32 --- Sword

While the player is on the Sword's page or either adjacent page in a
multi-page dungeon representation, Dragons on the player's path are
destroyed. The Sword's effect ends outside that zone. This is a
legacy-compatible rule reserved for a future Dragon creature.

### R33 --- Mask traversal

The Mask allows the player to traverse a connected orthogonal chain of
identical deadly creatures. The player must leave the chain onto a safe
adjacent tile. It does not protect against unrelated hazards.

### R34 --- Molotov destruction

Molotov destroys the targeted Zombie and all entities in its
8-neighborhood. Terrain remains unchanged. Destruction resolves
simultaneously.

### R35 --- Resonance Bell

Activation neutralizes creature effects in the Bell's row and column
until the end of the next player action. Walls block resonance. Terrain
and item hazards are unaffected.

### R36 --- Prism light redirection

A Prism redirects incoming Torch light by 90 degrees according to its
orientation. The resulting light path is recalculated deterministically.

### R37 --- Hourglass timer pause

Hourglass pauses duration-based environmental timers for one player
action. It does not make deadly tiles safe or undo an already resolved
effect.

### R38 --- Frost Bomb and Lava

Frost Bomb freezes Lava in a 3×3 area for its duration. Frozen Lava
becomes safe and stops emitting its adjacent lethal effect. On
expiration, Lava and its effects return.

### R39 --- Mirror Shield

Mirror Shield blocks one line-of-sight effect per room. It does not
block adjacency, terrain, occupancy, or global room effects.

### R40 --- Anchor Charm

Anchor Charm prevents forced teleportation or displacement of the
player. It does not prevent normal movement or room transitions.

### R41 --- Acid Flask

Acid Flask destroys one eligible creature or destructible mechanism. It
cannot destroy Walls or permanent terrain. All rules are recalculated
after destruction.

### R42 --- Rune of Exchange

Rune of Exchange swaps two eligible creatures of the same category. The
swap is atomic; all rules are recalculated after both positions change.

### R43 --- Lever activation

Activating a Lever changes all linked mechanism states simultaneously.
The player can inspect the linked targets before activation.

### R44 --- Scroll and Mage

A Scroll in a Mage's 8-neighborhood activates the Mage/Scroll curse.
Removing the Scroll ends the condition after the action resolves.

## 5.3 Terrain rules

### R45 --- Lava adjacency

Lava makes its own tile and four orthogonally adjacent cells deadly.
Multiple Lava sources combine.

### R46 --- Wall opacity

Walls block player movement, Torch light, and line-of-sight effects.
Each creature rule must explicitly state whether Walls block its effect.

### R47 --- Bridge traversal

Bridge tiles are safe and passable. Bridge Boots allow a jump over
exactly one adjacent deadly tile and landing on a safe tile.

### R48 --- Deep Water conductivity

Deep Water is blocked to ordinary movement and conducts electricity
between orthogonally connected Water cells.

### R49 --- Electric Floor activation

Electric Floor is deadly when connected to an active Generator through a
conductive network. Insulated Gloves protect only against Electric Floor
damage.

### R50 --- Conductive network

Electricity propagates through orthogonally connected conductive
terrain. Walls and non-conductive terrain interrupt the network.

### R51 --- Pressure Plate activation

Entering a Pressure Plate activates its linked mechanisms. The
activation is part of the movement action and is resolved before the
final tile safety check.

### R52 --- Reflective Floor

Reflective Floor redirects light or beam effects by 90 degrees according
to its fixed orientation. It does not redirect creature auras or
adjacency effects.

### R53 --- Poison Gas spread

Poison Gas spreads one tile per player action through connected empty
passable floor. Walls and blocked terrain stop it. Ventilation can clear
or redirect the gas.

### R54 --- Flammable terrain

Fire ignites terrain explicitly marked Flammable. Ignited Planks become
Burning Planks and deadly for a defined duration, then become Ash (safe,
passable).

### R55 --- Spike mechanism

A linked Lever or Pressure Plate can retract Spikes. Retracted Spikes
become safe passable floor until reactivated.

### R56 --- Pit and Bridge

A Bridge covering a Pit makes the tile safe and passable. Removing the
Bridge restores the Pit hazard immediately.

## 5.4 Cross-entity combinations

### R57 --- Wolf pack plus Gargoyle

A Gargoyle makes aligned Wolves deadly even if they are lone Wolves.
Removing or neutralizing the Gargoyle restores the normal Wolf pack
rule.

### R58 --- Wisp plus Torch plus Wall

A Wisp makes all Shadows deadly. Torch light neutralizes only Shadows
reached by its row/column rays. Walls stop those rays, leaving Shadows
beyond them deadly.

### R59 --- Ooze plus Lava

Both hazards apply independently. A tile affected by both remains deadly
if either source remains active. Freezing Lava does not neutralize Ooze.

### R60 --- Banshee plus Oracle

Oracle can neutralize creature-generated danger in its neighborhood when
its threshold is met. Banshee's amplification is a creature effect and
is therefore suppressed within that Oracle protection area. Terrain
hazards remain active.

### R61 --- Crystal Golem plus Resonance Bell

Crystal Golem protection prevents the Bell from neutralizing creatures
protected by its alignment. The Bell still neutralizes other eligible
creature effects in its lines.

### R62 --- Medusa plus Mirror plus Wall

A Wall blocks Medusa gaze and also blocks the Mirror's line
relationship. A Mirror only reflects Medusa when the required
unobstructed row/column alignment exists.

### R63 --- Mage plus Wraith plus Scroll

Mage suppresses Wraith auras room-wide. A nearby Scroll makes the Mage
and Scroll tiles deadly, but does not remove the Mage's protection
unless the Mage is separately neutralized or destroyed.

### R64 --- Vampire plus Orc/Dwarf groups

Vampire conversion occurs before faction group resolution in the
end-of-action environmental phase. Converted creatures are no longer
Orcs, Dwarves, Bandits, Thieves, or Cultists and therefore no longer
participate in their former faction rules.

### R65 --- Giant plus Mimic

Giant crushing destroys creatures strictly between aligned Giants.
Mimics destroyed by this rule are removed before Mimic identity copying
is evaluated for the resulting world state.

### R66 --- Chuck plus terrain hazards

Chuck suppresses creature-generated lethal effects only. Lava, Spikes,
Poison Gas, Electric Floor, and item-generated hazards remain active.

### R67 --- Troll plus Molotov

Molotov destruction resolves immediately. If the Troll survives, its
regeneration may restore one eligible ordinary creature at the end of
the action unless fire has disabled regeneration.

### R68 --- Prism plus Reflective Floor

Light follows the first optical interaction encountered. A Prism and
Reflective Floor each redirect the ray once per encounter; repeated
loops terminate when a ray revisits the same `(tile, direction)` state.

### R69 --- Pressure Plate plus Electric Floor

A Pressure Plate can activate a Generator. The conductive network is
recalculated immediately, and connected Electric Floor tiles become
deadly before the player action completes.

### R70 --- Frost Bomb plus Lava plus Electric Floor

Frost Bomb suppresses Lava and its adjacent effect only. It does not
automatically disable electricity. If frozen terrain remains conductive
according to its material properties, Electric Floor can remain deadly.

------------------------------------------------------------------------

# 6. Rule resolution and implementation contract

## 6.1 Rule evaluator model

Rules should be data-driven and modular. Avoid embedding creature
interactions directly inside Phaser sprites or individual entity
classes.

Conceptual interface:

``` ts
interface Position {
  x: number;
  y: number;
}

interface RuleEffect {
  sourceId: string;
  target: Position;
  type:
    | "deadly"
    | "blocked"
    | "safe"
    | "neutralized"
    | "protected"
    | "illuminated"
    | "destroy"
    | "transform"
    | "activate";
  reason: string;
  category?: string;
  priority?: number;
}

interface Rule {
  id: string;
  evaluate(world: WorldState): RuleEffect[];
}
```

The rule engine should: - Read a consistent world snapshot. - Produce
effects without mutating the world during evaluation. - Resolve effects
centrally. - Preserve source IDs and human-readable explanations. -
Support previews using the same evaluation logic as committed turns. -
Detect conflicting or unsupported effects during development.

## 6.2 Deterministic phase ordering

Recommended resolution order:

1.  Validate player action.
2.  Apply direct player movement or interaction.
3.  Apply direct item effects.
4.  Apply immediate destruction and transformations.
5.  Resolve mechanism activation.
6.  Resolve creature transformations and infection.
7.  Resolve group and spatial creature rules.
8.  Resolve terrain propagation and environmental timers.
9.  Combine protections, neutralizations, and lethal effects.
10. Derive tile states.
11. Resolve player death or room completion.

If a rule needs to run in a different phase, that dependency must be
explicitly declared and tested. Never rely on incidental iteration
order.

## 6.3 Effect precedence

-   **Blocked:** remains blocked unless an explicit effect changes
    passability.
-   **Deadly:** any uncountered lethal effect makes the tile deadly.
-   **Safe:** does not override a lethal effect unless the rule
    explicitly neutralizes that effect.
-   **Neutralized:** suppresses only the named source or category.
-   **Protected:** protects only against the named hazard category.
-   **Destroyed:** removes the entity and all effects sourced by it.
-   **Transformed:** replaces the entity and recalculates rules using
    its new type.

## 6.4 Player death

Death occurs immediately after an action if the player's final tile is
deadly and no matching protection applies.

The death record should include: - Floor and room IDs. - Player
position. - Action that caused the death. - Lethal tile state. - All
contributing rule IDs. - Source entity IDs. - Human-readable causal
explanation.

Example:

> The player entered tile `(4, 6)`. It was deadly because Wolf Pack Rule
> R03 connected two Wolves orthogonally. No matching protection was
> active.

------------------------------------------------------------------------

# 7. Encounter design and balance

## 7.1 Room archetypes

  Archetype     Purpose                     Typical content
  ------------- --------------------------- -----------------------------------
  Traversal     Find a safe route           Terrain hazards, simple creatures
  Interaction   Operate mechanisms          Levers, doors, pressure plates
  Puzzle        Combine rules               Creatures, mirrors, light
  Treasure      Protect a reward            Traps, optional hazards
  Challenge     Test learned mechanics      Multiple creature systems
  Rest          Offer recovery              Few or no hazards
  Elite         Test complex interactions   Multiple interacting rules
  Boss          Test a biome's systems      Large environmental mechanism

## 7.2 Difficulty budget

Use a difficulty budget to select encounter templates, not to randomly
add danger.

A room's budget may be spent on: - Creature rule complexity. - Number of
interacting rule sources. - Terrain constraints. - Mechanism
dependencies. - Required solution length. - Number of safe route
alternatives.

Every encounter must remain solvable and must have a clear visual
explanation.

## 7.3 Encounter examples

### Encounter A --- Wrong Light

-   Entities: Gargoyle, Torch, Shadow, Wall, Prism.
-   Puzzle: Redirect light to neutralize dangerous Shadows while
    respecting the Gargoyle's aligned creature effect.
-   Teaches: line blocking, light propagation, optical redirection.

### Encounter B --- Plague

-   Entities: Rats near threshold, Broodmother (future creature
    variant), Ooze, Acid Flask.
-   Puzzle: Reduce the Rat population or control the Ooze before the
    room becomes unsafe.
-   Teaches: population thresholds, transformations, area hazards.

### Encounter C --- Frozen Passage

-   Entities: Lava, Crystal Golem, Frost Bomb, Lever.
-   Puzzle: Freeze the correct Lava region, then activate a mechanism
    while accounting for the Golem's protection.
-   Teaches: temporary terrain state, protection, mechanism timing.

### Encounter D --- The Silent Choir

-   Entities: Banshee, Oracle, Skeletons, Spikes.
-   Puzzle: Use creature density to activate Oracle protection, but
    still navigate the independent Spike hazard.
-   Teaches: creature-effect neutralization versus terrain hazards.

### Encounter E --- The False Face

-   Entities: Mimics, Medusa, Mirror, Wall.
-   Puzzle: Identify the Mimic's copied source, then manipulate
    line-of-sight to petrify the correct threat.
-   Teaches: dynamic identity copying and line effects.

------------------------------------------------------------------------

# 8. Procedural generation and validation

## 8.1 Dungeon graph generation

Each floor contains 16--22 rooms and is represented as a directed
acyclic graph.

Required properties: - One entrance. - One mandatory boss. - Multiple
branches. - Periodic convergence. - No backward connections. - No
cycles. - Every room reachable from the entrance. - Every room has a
path to the boss. - Optional rooms do not block mandatory progression.

## 8.2 Room generation pipeline

1.  Select biome and floor difficulty.
2.  Select room archetype and risk category.
3.  Choose a curated encounter template.
4.  Generate geometry and entrance/exit.
5.  Place terrain.
6.  Place creatures and objects.
7.  Resolve all rules.
8.  Simulate candidate solutions or run a state-space validator.
9.  Reject or repair invalid rooms.
10. Save the room seed and generated configuration.

Use a hybrid generation strategy: procedural geometry plus curated
encounter templates and rule-based validation. Pure random placement is
not sufficient for a deterministic puzzle game.

## 8.3 Solvability validation

A room is valid only if: - Entrance is safe. - Exit exists. - At least
one valid sequence of actions reaches the exit. - Required mechanisms
are reachable and usable. - No mandatory item is inaccessible. - No
unavoidable lethal transition exists. - Rule evaluation has no
unresolved contradiction. - The player cannot be forced to wait through
an unavoidable hazard. - The solution does not depend on hidden
information.

The long-term validator should search states of the form:

`S = (player position, world state, inventory, temporary effects)`

Each valid player action creates a successor state. A room is solvable
if at least one reachable state completes the room.

## 8.4 Seed and replayability

-   Every floor has a seed.
-   Every room has a deterministic encounter seed.
-   The same seed and generator version should reproduce the same
    layout.
-   Save the generator version with the run so future balance changes do
    not silently alter existing runs.
-   Never regenerate an entered room from a new random seed.

------------------------------------------------------------------------

# 9. User interface requirements

## Dungeon map

Show: - All room nodes and connections. - Current room. - Completed
rooms. - Available next rooms. - Room category. - Risk estimate. -
Reward category. - Boss location.

## Tactical room

Show: - Isometric grid and entities. - Safe, deadly, blocked, and
protected tile states. - Rule explanations on inspection. -
Source-to-effect visualization for line, aura, spread, and propagation
rules. - Available actions and inventory. - Exit location and status.

## Death screen

Show: - Cause of death. - Exact tile and action. - Contributing rules
and sources. - Run statistics. - Floor and room reached.

Never communicate a lethal rule only through color. Use icons, outlines,
patterns, and text descriptions for accessibility.

------------------------------------------------------------------------

# 10. Scope, open items, and future content

## 10.1 Explicitly reserved for future expansion

These concepts are mentioned in the catalogue but are not yet fully
implemented: - Dragon and the Sword's page-based effect. - Broodmother
and Beetle transformation. - Generator entity and more elaborate
electrical machinery. - Full multi-page dungeon representation. -
Persistent equipment progression between runs. - More advanced fire,
water, and material simulation.

They should be added only after the core rule engine and initial
encounters are stable.

## 10.2 Items and mechanics that need balancing tests

-   Rat threshold of 10.
-   Wolf pack size and connected-component behavior.
-   Reaper 5×5 aura.
-   Titan footprint and projection.
-   Chuck's room-wide creature neutralization.
-   Troll regeneration frequency.
-   Vampire infection speed.
-   Hourglass duration.
-   Frost Bomb duration.
-   Mirror Shield charge and protection scope.

## 10.3 Prototype recommendation

The first playable prototype should use a smaller subset:

**Creatures:** Skeleton, Goblin (safe weakling), Wolf, Rat, Mage,
Wraith, Medusa, Mimic.

**Items:** Torch, Mirror, Lever, Gold, Molotov, Frost Bomb.

**Terrain:** Floor, Wall, Lava, Spikes, Rubble, Bridge, Shadow.

**Rules:** Basic occupancy, Wolf packs, Rat threshold, Mage/Wraith
protection, Medusa gaze, Mirror reflection, Torch illumination, Lava
adjacency, Molotov destruction, lever activation.

Implement the remaining catalogue incrementally. A large catalogue is
useful as a design target, but a small set of well-tested interacting
rules is more valuable than dozens of shallow mechanics.

------------------------------------------------------------------------

# 11. Design status

  System                                  Status
  --------------------------------------- ----------------------
  Browser-first Phaser + TypeScript       Decided
  Pixel art                               Decided
  Fully visible active rules              Decided
  Branching dungeon graph                 Decided
  16--22 rooms per floor                  Decided
  One-way progression                     Decided
  Entire floor map visible                Decided
  Dynamic difficulty between encounters   Decided
  Death ends the run                      Decided
  Creature catalogue                      Proposed design
  Item catalogue                          Proposed design
  Terrain catalogue                       Proposed design
  Rule catalogue                          Proposed design
  Exact balance values                    Requires playtesting
  Prototype subset                        Recommended

**This document is a living design specification.** The catalogue
defines proposed game mechanics, not a claim that all content is already
implemented or finally balanced. When a rule changes, update its
creature/item/terrain entry and every cross-reference that depends on
it.
