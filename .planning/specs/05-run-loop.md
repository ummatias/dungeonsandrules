# Spec 5: Run loop

**Epic**: rulesanddungeons, feature 5. **Status**: approved with the epic.

## Behaviour
- A run has three floors. Each ends in a boss room; clearing the third boss wins the run. Death ends the run.
- The whole floor map is visible: connections, room type, risk, reward, cleared rooms, current position, choices, boss.
- Clearing a room gives its reward. A restarted room gives none, and restarting restores the room, satchel and haul from entry.
- Difficulty changes only between rooms: two clean clears in a row raise it one step, a restart lowers it one step.
  It stays within one step of the floor's own curve. The tier used is stored when a room is entered.
- The run is saved after every action, including inside a room, so reloading cannot undo a mistake.
- A save from another generator version is not opened, because its rooms could differ. The player is told.
- The death report stays beside the board and shows the tile, the sources, every rule involved and the run's numbers.

## Acceptance
Unit tests for run state and saving. Browser tests play a room to victory, die, reload, restart, and check a phone layout.
