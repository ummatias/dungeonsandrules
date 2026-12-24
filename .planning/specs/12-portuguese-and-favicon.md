# Spec 12: Portuguese and favicon

**Epic**: rulesanddungeons, asked for by the user on 2026-12-24 ("Coloque em português, menos o título. Adicione um favicon"). **Status**: approved by the request.

- Everything the player reads or a screen reader says is in Brazilian Portuguese. Only the title "Dungeons and Rules" stays in English.
- Sentences built from names use the right article and gender: "o Lobo", "a Medusa".
- One word per idea: célula, página, andar, mortal, segura, bloqueada. "As 4 células ao lado" never includes diagonals, "as 8 ao redor" does.
- Names still fit a cell on a 375 px phone, checked in the browser with every name on the page.
- Code, comments and documents stay in English. No language switch: only one language was asked for.
- Seeds and saved runs are unaffected.
- The favicon is the explorer's hooded face, in the game's palette, readable at 16 px. `npm run art` builds it.
- The sound file is fetched when the page opens, so the first press is heard too.
