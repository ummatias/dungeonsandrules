# Spec 2: Solver, room generator and floor graph

**Epic**: rulesanddungeons, feature 2. **Status**: approved with the epic.

## Outcome
From a seed, build a floor of 16-22 rooms, and for each room a layout proven winnable from its entrance.

## Decisions
- **The proof never relies on carried items.** Every room is solved with an empty inventory. Carried tools only add options.
- **Locks and keys.** A room is split by barriers. Each barrier has a gap guarded by a lock (a rule problem) and an
  item or lever on the near side that answers it. Hazards are scattered around that skeleton.
- **The key must matter.** In locked rooms, removing any single key must make the room unwinnable. Otherwise it is rejected.
- A room whose search exceeds the state limit is rejected.
- Rooms are at most 14x9, so they fit a phone. Challenge, elite and boss rooms use the extra width.
- Room = f(seed, archetype, tier, floor, generator version). The run stores the tier it used.
- Floor: layered graph, edges only to the next layer and never crossing, narrowing at least once before the boss.

## Acceptance
- 500 seeds, every archetype: winnable, safe entrance, replayed solution ends in victory, same seed gives the same room.
- 500 floors: 16-22 rooms, one entrance, one boss, acyclic, all reachable, all reach the boss.
- Fewer than 1% of rooms need the simple fallback layout.
