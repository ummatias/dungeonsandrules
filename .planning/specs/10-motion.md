# Spec 10: Motion

**Epic**: rulesanddungeons, asked for by the user on 2026-12-24. **Status**: approved by the request.

- The grid scrolls smoothly so the explorer stays in view with more page ahead than behind.
- Every rule that acts on a step is shown: who does it, to whom, and how it ends.
- **A scene only plays for a step already taken.** Showing the Giants or the Orcs earlier would give the answer away.
- Scenes play once per cell: a retry over known ground only shows walking.
- Any key or click skips to the end, so motion never slows a player down. "Reduce motion" turns scenes off.
- What a step has revealed stays visible: taken items and fallen creatures fade on cells the player walked or blew up.

`src/grid/scene.ts` turns a step into a list of beats (pure, tested). `src/ui/stage.ts` performs them.
