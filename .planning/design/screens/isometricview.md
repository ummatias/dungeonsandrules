# Isometric view: floor screen

**Date**: 2026-12-24
**Status**: approved
**Designer**: Claude (main agent)
**Critic**: design-critic agent
**Verdict**: PASSED in round 3, on the built board
**AI Assets**: none. The tiles are pixel art drawn in code (`art/iso.px.js`).
**Spec**: `.planning/specs/isometricview.md`
**Built in**: `src/ui/iso-board.ts`, `src/ui/iso.css`

A throwaway prototype came first and was removed once the real board existed.

## Screens

| # | Screen | States | Priority |
|---|---|---|---|
| 1 | Floor, isometric | playing, reading a cell, marked, blocked, dead, cleared, looking around, drawing the page, page failed | must-have |
| 2 | Floor, flat | unchanged, plus the view button | must-have |

## Floor, isometric

```
+--------------------------------------------------------------+
| Andar 1 de 3     Tentativa 1  $0  [Grade plana (V)] Zoom ... |
| As Catacumbas                                                |
+-------------------------------------------+------------------+
|                    /\                     | status           |
|                 /\/  \/\                  | card: the cell   |
|              /\/ read \/\  <- lanes       | being read       |
|           /\/\ explorer /\/               |                  |
|        /\/               /                | rules in use     |
|     exit    on 4 sides                    |                  |
|          [Voltar ao explorador]           |                  |
+-------------------------------------------+------------------+
```

- **Page:** the same 8-wide page. Rows run to the lower left, columns to the lower right. The way out is always down and left.
- **Tiles:** 48 x 24 art pixels, drawn at 2x (96 x 48 px). Wide tiles keep a 25 px creature off the one behind it.
- **Height:** Walls rise 11 px. Pits sink 9, Lava and Water 3, Swamp 2. Height only says what a cell is, which its name says too.
- **Read cell:** a pale outline and pale label, brass when it can be stepped on, with its row and column lit as two crossing lanes.
- **Rows and columns:** numbers run along both back edges, as in the flat grid. The read cell's own are framed, "Linha 9" and
  "Coluna 2", and slide along their lane to stay on screen when the edge is not.
- **Way walked:** a warm wash with a thin brass edge on every cell from Start on, under the line through them.
- **Rings** (read cell, highlighted rule, causes) lie under what stands on the tile. Only their front edges go above it.
- **Explorer:** its own sprites, a quarter larger than in the flat grid, on a brass outline. No arrows point at the next
  cells: they were removed at the player's request, like the names of the neighbours. A Wall in front, or a creature hiding a fifth of the target, turns see-through.
- **Names:** only the read cell, and the fatal cell after a death. Names on the 8 neighbours were tried and removed: too much.
  A mark on a named cell sits inside its label. A label behind the explorer keeps clear of it.
- **Light:** the page is dimmed evenly, the lantern warms the cells around the explorer, and Lava, Torches and Generators
  glow on their own cell. A Torch lights its row and column by rule, so its glow stays small and never suggests a circle.
- **Marks and signs** are drawn above the light, so they never fade: tick, cross, skull, bar.

### States

| State | What the player sees | Trigger |
|---|---|---|
| Playing | Lanes, name of the read cell, lantern | Floor opens |
| Reading | Lanes and pale label follow the cell, panel shows its rule | Mouse over, Shift + arrow, first tap |
| Rule chosen in the panel | A pale ring on every cell of that kind | Click a rule |
| Keyboard focus | Brass frame round the board, ring on the focused tile | Any key |
| Looking around | The view leaves the explorer, with a "Voltar ao explorador" button | Drag or wheel |
| Blocked | Bars and a sign on the tile, a coral ring on what blocks it, reason in the panel | Step onto a blocked cell |
| Dead | Explorer lies on a red tile, causes tinted, skull sign, fatal cell named, retry button focused | Deadly step |
| Cleared | Red stripes on deadly cells, bars on blocked ones, walked line | Step onto the way out |
| Drawing the page | "Desenhando a página…" | Floor not drawn yet |
| Page failed | Message and "Tentar de novo" | Drawing fails |

There is no empty state: every cell is always filled.

### Responsive

| Width | Layout |
|---|---|
| 375 px | Opens in flat. Isometric: about 4 tiles across, tap reads, second tap or "Pisar aqui" steps, drag looks around. Short view label. |
| 768 px | Panel below the board, short view label |
| 1440 px | Board left, 380 px panel right. Zoom shows the whole 28-row floor at 48 x 24 px tiles, with only the read cell named. |

## Motion plan

| Element | Motion | Trigger | Duration | Easing |
|---|---|---|---|---|
| Explorer | Walks to the next tile with a small hop | Step | 150 ms | linear, sine hop |
| View | Glides after the explorer or read cell | Step, read | about 300 ms | eases out |
| Lava, Water, Torches, Generators | 2 to 4 frames | Always | 280 ms a frame | stepped |
| Scenes | As in the flat view | Step | as now | as now |

Reduced motion: the explorer and view jump, frames stand still, scenes are off.

## Accessibility

- [x] The flat grid stays in place unseen, so focus, keys and screen reader labels are identical in both views
- [x] Switching keeps focus on the cell, or on the result's button after a death or win
- [x] Names 18 px, bone on ink (about 16:1)
- [x] Every state has a sign or pattern, not only a colour
- [x] Touch tiles 96 x 48 px
- [x] Nothing drawn depends on whether a cell kills, until it has been stepped on

## Text

- First hint: "Leia as células em volta do Início e dê um passo. Passe o mouse ou toque em uma célula para ler. Na vista
  isométrica, arraste para olhar em volta."
- Controls, added: "V troca entre a vista isométrica e a grade plana. Na vista isométrica, cada seta segue uma diagonal:
  ↑ sobe à direita, → desce à direita, ↓ desce à esquerda e ← sobe à esquerda."

## Decided while prototyping

- The latest input wins: any key makes the board follow the keyboard, even with the mouse resting on a cell.

- Zoom goes below the spec's 64 px tile width, on purpose: it is an overview the player asks for. Hidden on phones.
- All plain floor under creatures is one tile. Cracked variants made two cells of one kind look different.
