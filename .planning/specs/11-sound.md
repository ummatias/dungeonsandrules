# Spec 11: Sound

**Epic**: rulesanddungeons, asked for by the user on 2026-12-24 ("add sounds"). **Status**: approved by the request.

- Every scene has its own sounds, placed on the moment things happen: the slam when the Giants meet, not when they start.
- Footsteps differ on stone, wood and moss, and never repeat the same recording twice in a row.
- Marks, buttons, a refused step, death, a cleared floor and a won run each have a sound.
- **Sound follows the scenes' rule: nothing is heard about a cell before the player steps on it.** Hovering is silent.
- Skipping a scene also ends its sounds. The result (death, floor cleared) is still heard.
- "Reduce motion" turns scenes off, not sound: the main sound of the step still plays.
- "Sound on/off" is on the title and floor screens, and M toggles it on a floor. The choice is remembered.
- The game stays fully playable when audio is missing, blocked or slow. Late sounds are dropped, not played late.
- No music: it was not asked for, and this is a game of long thinking.

`audio/sounds.cx.js` holds the sounds as code (`chirp`). `npm run sounds` builds one file, `src/assets/sounds.wav`, and
its index. `src/ui/sound.ts` plays them. `src/ui/stage.ts` says when. WAV, because every browser decodes it without
shifting the start of each sound.
