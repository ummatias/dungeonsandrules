# Design tokens

Read from `src/styles.css` and `art/palette.px.js`, which stay the source of truth. Only the light colors are new.

## Colors

| Role | Token | Value | Usage |
|---|---|---|---|
| Background | `--ink` | `#0e0b14` | Page, space around the board, label background |
| Panel | `--slate` | `#1a1626` | Side panel, flat cells |
| Raised | `--slate-2` | `#262038` | Buttons, selected rule |
| Line | `--line` | `#433b5c` | Borders, blocked cells |
| Text | `--bone` | `#f6ecd0` | Text, lanes, read cell |
| Quiet text | `--bone-dim` | `#bfb299` | Secondary text, earlier walk |
| Accent | `--brass` | `#f3c34a` | Main button, walked line, explorer's tile, key caps |
| Found danger | `--danger` / `--danger-deep` | `#ff8a73` / `#5e1a2c` | Only for danger already found or marked by the player |
| Safe | `--ward` / `--ward-deep` | `#97e2ca` / `#173f42` | Safe marks and answers |

### From the art palette, used by the isometric board

| Role | Value | Usage |
|---|---|---|
| Fatal and cause wash | `#a32c38` | Tile under a death and its causes |
| Deadly hatch | `#e2503f` | Stripes on found or revealed deadly cells |
| Blocked hatch | `#a2a5b6` | Bars on blocked cells |

### Light, new with the isometric view (multiplied over the board)

| Role | Value |
|---|---|
| Around the board (ink, dimmed) | `#0b0811` |
| Even dimming | `#c6bedd` |
| Explorer's lantern | `#6a5030` |
| Lava | `#7a3420` |
| Torch | `#7a5a20` |
| Generator | `#20506a` |

## Typography

- Text: Alegreya Sans 400/500/700, 17 px
- Working headings and cell names: Jersey 20 (names 18 px)
- Title and results only: Jacquard 24

## Spacing, shape, depth

- Spacing: 8, 12, 16, 20, 24 px
- Shape: 4 px stepped corners (`--cut`), no rounded corners
- Controls: at least 44 px high
- Depth comes from pixel art and light. There are no CSS shadows.
