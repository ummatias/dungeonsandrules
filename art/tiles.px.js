include("palette.px.js")
// A 32x15 diamond. Row y spans half(y) pixels each side of the centre, so neighbours meet without gaps.
const half = (y) => (y < 8 ? 2 * y + 2 : 30 - 2 * y)
const inside = (x, y) => y >= 0 && y < 15 && x >= 16 - half(y) && x < 16 + half(y)
const DEPTH = 8
const rand = (seed) => () => ((seed = (seed * 1103515245 + 12345) >>> 0) / 4294967296)

const top = (c, col, oy = 0) => { for (let y = 0; y < 15; y++) if (half(y)) c.hline(16 - half(y), y + oy, half(y) * 2, col) }
// Front faces under a diamond: left face lit more than the right one.
const faces = (c, h, left, right, oy = 0) => {
  for (let x = 0; x < 32; x++) {
    let y = 14
    while (y >= 0 && !inside(x, y)) y--
    c.vline(x, y + 1 + oy, h, x < 16 ? left : right)
  }
}
const bevel = (c, light, dark, oy = 0) => {
  for (let y = 0; y < 8; y++) { c.hline(16 - half(y), y + oy, 2, light); c.hline(14 + half(y), y + oy, 2, light) }
  for (let y = 8; y < 14; y++) { c.hline(16 - half(y), y + oy, 2, dark); c.hline(14 + half(y), y + oy, 2, dark) }
}
const slab = (c, col, light, dark, l = "6", r = "5") => { faces(c, DEPTH, l, r); top(c, col); bevel(c, light, dark) }
const only = (c, fn) => { for (let y = 0; y < 15; y++) for (let x = 0; x < 32; x++) if (inside(x, y)) fn(x, y) }
const T = { w: 32, h: 23 }

// Floor themes: catacomb violet, foundry rust, drowned verdigris.
const THEMES = [{},
  { 5: "#2e2027", 6: "#4d383a", 7: "#755a55", 8: "#a98a78" },
  { 5: "#1b2a35", 6: "#2f454f", 7: "#4f6a70", 8: "#8aa5a3" }]
sprite("_floor_a", T, (c) => slab(c, "6", "7", "5"))
sprite("_floor_b", T, (c) => {
  slab(c, "6", "7", "5")
  c.line(10, 6, 15, 8, "5"); c.line(15, 8, 14, 11, "5"); c.px(16, 9, "7")
})
sprite("_floor_c", T, (c) => {                                  // four smaller flags
  slab(c, "6", "7", "5")
  c.line(8, 4, 23, 11, "5"); c.line(23, 3, 8, 11, "5"); c.line(9, 5, 14, 7, "7")
})
const WALL = 11
sprite("_wall", { w: 32, h: 15 + WALL + DEPTH }, (c) => {
  faces(c, WALL + DEPTH, "6", "5"); top(c, "7"); bevel(c, "8", "6")
  for (let row = 0; row < 3; row++) {                            // brick courses that follow each face
    const y0 = 8 + row * 6
    c.line(0, y0 + 4, 15, y0 + 12, "5"); c.line(16, y0 + 12, 31, y0 + 4, "k")
    for (const x of row % 2 ? [4, 11] : [8]) c.vline(x, y0 + 5 + (x >> 1), 5, "5")
    for (const x of row % 2 ? [20, 27] : [23]) c.vline(x, y0 + 5 + ((31 - x) >> 1), 5, "k")
  }
  c.hline(12, 5, 5, "8"); c.px(19, 8, "6"); c.px(20, 8, "6")
})
sprite("_door", { w: 32, h: 15 + WALL + DEPTH }, (c) => {
  faces(c, WALL + DEPTH, "U", "u"); top(c, "w"); bevel(c, "W", "U")
  for (const x of [4, 8, 12]) c.vline(x, 11 + (x >> 1), 14, "u")
  for (const x of [19, 23, 27]) c.vline(x, 11 + ((31 - x) >> 1), 14, "k")
  c.line(0, 15, 15, 22, "7"); c.line(0, 21, 15, 28, "7"); c.line(16, 22, 31, 15, "6"); c.line(16, 28, 31, 21, "6")
  c.circ(13, 24, 1, "z"); c.circ(18, 24, 1, "Y")
})
sprite("_door_open", T, (c) => {
  slab(c, "6", "7", "5")
  c.poly([2, 7, 5, 6, 5, 9, 2, 9], "w"); c.poly([26, 6, 30, 7, 30, 9, 26, 9], "U")
  only(c, (x, y) => { if ((x + y * 2) % 16 === 0) c.px(x, y, "w") })
})
THEMES.forEach((swap, i) => {
  for (const n of ["floor_a", "floor_b", "floor_c", "wall", "door_open"]) sprite(`t_${n}${i}`, { base: `_${n}`, swap })
  sprite(`t_door${i}`, { base: "_door" })
})

anim("t_lava", { ...T, frames: 4, fps: 4 }, (c) => {
  faces(c, DEPTH, "r", "k"); top(c, "R")
  const r = rand(9)
  for (let i = 0; i < 7; i++) {
    const x = 5 + Math.floor(r() * 20), y = 3 + Math.floor(r() * 9), on = (i + c.frame) % 4
    if (inside(x, y) && inside(x + 5, y)) { c.hline(x, y, 5, on < 2 ? "q" : "R"); if (on === 0) c.hline(x + 1, y, 3, "z"); if (on === 1) c.hline(x + 1, y, 2, "Q") }
  }
  for (let y = 0; y < 14; y++) { c.px(16 - half(y), y, "k"); c.px(15 + half(y), y, "k") }
  c.hline(10, 5, 3, "k"); c.hline(20, 10, 3, "k")
})
sprite("t_frozen", T, (c) => {
  faces(c, DEPTH, "B", "b"); top(c, "c"); bevel(c, "C", "B")
  c.line(8, 7, 15, 4, "C"); c.line(15, 4, 18, 9, "C"); c.line(18, 9, 24, 8, "x"); c.line(18, 9, 14, 12, "C")
})
const dark = (c) => slab(c, "5", "6", "k")
sprite("_spike", "..9..\n..8..\n.98..\n.987.\n.876.\n98765")
sprite("t_spikes", { w: 32, h: 27 }, (c) => {
  c.stamp("_spikebase", 0, 4)
  for (const [x, y] of [[13, 1], [6, 5], [20, 5], [13, 8]]) c.stamp("_spike", x, y)
})
sprite("_spikebase", T, dark, (c) => { for (const [x, y] of [[13, 3], [6, 7], [20, 7], [13, 10]]) c.rect(x, y, 5, 2, "k") })
sprite("t_spikes_off", T, dark, (c) => { for (const [x, y] of [[13, 3], [6, 7], [20, 7], [13, 10]]) { c.rect(x, y, 5, 2, "k"); c.hline(x + 1, y + 1, 3, "7") } })
sprite("t_rubble", T, (c) => {
  slab(c, "6", "7", "5")
  for (const [x, y, w] of [[9, 5, 4], [18, 3, 3], [15, 8, 6], [23, 7, 3], [11, 10, 4]]) { c.rect(x, y, w, 2, "7"); c.hline(x, y, w - 1, "8"); c.hline(x, y + 2, w, "k") }
})
const boards = (c, a, b, d) => {
  faces(c, DEPTH, b, "u"); top(c, a)
  only(c, (x, y) => { const v = (x + y * 2) % 8; if (v < 1) c.px(x, y, d); else if (v < 2) c.px(x, y, b) })
}
sprite("t_planks", T, (c) => { boards(c, "w", "U", "u"); c.px(9, 7, "Y"); c.px(22, 8, "Y") })
sprite("t_bridge", { w: 32, h: 27 },
  layer("deck", { y: 4 }, (c) => { boards(c, "W", "w", "U") }),
  layer("rails", (c) => {
    c.line(1, 11, 16, 3, "U", 1); c.line(16, 18, 31, 10, "U", 1)
    for (const [x, y] of [[1, 8], [15, 1], [16, 15], [30, 8]]) c.rect(x - 0, y, 1, 5, "u")
    c.line(1, 9, 15, 2, "W"); c.line(16, 16, 30, 9, "W")
  }))
sprite("t_shadow", T, (c) => {
  slab(c, "5", "6", "k")
  only(c, (x, y) => { const d = Math.abs(x - 15.5) / 2 + Math.abs(y - 7); if (d < 5 || (d < 7 && (x + y) % 2)) c.px(x, y, "k") })
  c.hline(12, 6, 2, "p"); c.hline(18, 6, 2, "p"); c.hline(14, 9, 4, "p")
})
sprite("t_exit", { w: 32, h: 23 }, (c) => {
  slab(c, "y", "Y", "u", "y", "u")
  for (let i = 0; i < 4; i++) {                                  // stairs going down into light
    const y = 3 + i * 2
    c.hline(10 + i, y, 12 - i * 2 + 2, ["Z", "z", "Y", "y"][3 - i]); c.hline(10 + i, y + 1, 12 - i * 2 + 2, "u")
  }
  c.line(8, 7, 15, 11, "Z"); c.line(23, 7, 16, 11, "Z")
})
sprite("t_swamp", T, (c) => {
  faces(c, DEPTH, "g", "k"); top(c, "g")
  c.ellipse(12, 6, 5, 2, "G"); c.ellipse(20, 10, 4, 1, "G"); c.ring(19, 5, 1, "h"); c.ring(11, 9, 1, "h"); c.px(15, 11, "H")
  c.vline(24, 5, 3, "h"); c.vline(6, 6, 2, "h")
})
sprite("t_pit", T, (c) => {
  slab(c, "k", "6", "5");   for (let y = 2; y < 8; y++) { c.vline(16 - half(y) + 3, y, 3, "5"); c.vline(12 + half(y), y, 3, "5") }
})
const tufts = (c, a, b, seed) => { const r = rand(seed); for (let i = 0; i < 26; i++) { const x = Math.floor(r() * 30), y = Math.floor(r() * 14); if (inside(x, y) && inside(x + 1, y + 1)) { c.px(x, y, a); c.px(x + 1, y, a); c.px(x, y + 1, b) } } }
sprite("t_moss", T, (c) => { slab(c, "6", "7", "5"); tufts(c, "h", "G", 4) })
sprite("t_drymoss", T, (c) => { slab(c, "6", "7", "5"); tufts(c, "z", "y", 6); tufts(c, "Y", "y", 11) })
anim("t_burning", { w: 32, h: 31, frames: 3, fps: 6 },
  layer("base", { y: 8 }, (c) => boards(c, "U", "u", "k")),
  (c) => {
    for (const [i, x, y] of [[0, 7, 15], [1, 14, 12], [2, 20, 16], [1, 14, 20], [0, 24, 14]]) {
      const h = 6 + ((i + c.frame) % 3) * 2
      c.poly([x - 1, y, x + 2, y - h, x + 5, y], "q"); c.poly([x, y, x + 2, y - h + 3, x + 4, y], "z"); c.px(x + 1, y - 1, "Z"); c.px(x + 2, y - 1, "Z")
    }
  })
sprite("t_ash", T, (c) => { slab(c, "5", "6", "k"); tufts(c, "7", "k", 8); c.line(10, 6, 14, 8, "u"); c.line(18, 9, 22, 7, "u") })
anim("t_water", { ...T, frames: 4, fps: 3 }, (c) => {
  faces(c, DEPTH, "b", "k"); top(c, "B")
  for (const [x, y, n] of [[8, 5, 0], [17, 3, 1], [20, 9, 2], [11, 10, 3], [15, 7, 1]]) { const o = (n + c.frame) % 4; c.hline(x - (o === 1 ? 1 : 0), y, o === 3 ? 2 : 5, o === 2 ? "C" : "c") }
})
sprite("t_electric", T, (c) => {
  slab(c, "6", "8", "5")
  only(c, (x, y) => { const a = (x + y * 2) % 8, b = (x - y * 2 + 64) % 8; if (a === 0 || b === 0) c.px(x, y, "5") })
  c.poly([17, 2, 12, 8, 16, 8, 14, 13, 21, 6, 17, 6], "z"); c.line(17, 2, 13, 7, "Z")
})
const reflective = (c) => { slab(c, "8", "9", "7", "7", "6"); c.line(7, 7, 14, 4, "x"); c.line(9, 8, 17, 4, "9") }
sprite("_arrow", "...z..\n...zz.\nzzzzzz\nz..zz.\nz..z..\nz.....")
sprite("t_reflect_cw", T, reflective, stamp("_arrow", 13, 5))
sprite("t_reflect_ccw", T, reflective, stamp("_arrow", 13, 5, { flip: "x" }))
sprite("t_plate", T, (c) => {
  slab(c, "6", "7", "5")
  for (let y = 0; y < 15; y++) for (let x = 0; x < 32; x++) { const d = Math.abs(x - 15.5) / 2 + Math.abs(y - 7); if (d < 5) c.px(x, y, d > 4 ? "k" : y < 7 ? "Y" : "y") }
  c.hline(14, 6, 4, "z"); c.hline(14, 7, 4, "u")
})

// Overlays. Each state has its own pattern, so none depends on color.
const O = { w: 32, h: 15 }
const rim = (c, col) => { for (let y = 0; y < 14; y++) { c.hline(16 - half(y), y, 2, col); c.hline(14 + half(y), y, 2, col) } }
sprite("o_deadly", O, (c) => { only(c, (x, y) => { if ((x + y) % 5 < 2) c.px(x, y, "#e2503fb0"); else c.px(x, y, "#5e1a2c70") }); rim(c, "q") })
sprite("o_deadly_edge", O, (c) => { only(c, (x, y) => { if ((x + y) % 10 < 1) c.px(x, y, "#f79a6bc0") }); rim(c, "q") })
sprite("o_blocked", O, (c) => { only(c, (x, y) => { const a = (x + 2 * y) % 10, b = (x - 2 * y + 60) % 10; if (a < 1 || b < 1) c.px(x, y, "#a2a5b6c0") }); rim(c, "8") })
sprite("o_safe", O, (c) => { only(c, (x, y) => { if (x % 6 === 0 && y % 3 === 1) c.px(x, y, "#a5ead0e0"); else c.px(x, y, "#1f6d7040") }); rim(c, "m") })
sprite("o_lit", O, (c) => { only(c, (x, y) => c.px(x, y, (x + y * 2) % 4 ? "#f3c34a2c" : "#fff0a850")) })
sprite("o_hover", O, (c) => rim(c, "x"))
sprite("o_target", O, (c) => { rim(c, "z"); for (const [x, y] of [[14, 6], [16, 8]]) c.rect(x, y, 2, 1, "Z") })
// Brass corner brackets with a rising chevron: something changes here after the next turn.
sprite("o_omen", O, (c) => {
  for (const [x, y, w] of [[13, 1, 6], [13, 13, 6], [3, 6, 3], [26, 6, 3], [3, 8, 3], [26, 8, 3]]) c.rect(x, y, w, 1, "Z")
  for (const y of [10, 12]) { c.line(12, y, 15, y - 2, "z"); c.line(16, y - 2, 19, y, "z") }
})
// Floats over a creature's head, where the tile mark would be hidden: two stacked chevrons with a dark edge.
sprite("o_omen_up", { w: 13, h: 11 }, (c) => {
  for (const y of [0, 5]) {
    for (let k = 0; k <= 5; k++) for (const x of [6 - k, 6 + k]) c.rect(x, y + (k >> 1), 1, 4, "#0e0b14")
    for (let k = 0; k <= 4; k++) for (const x of [6 - k, 6 + k]) { c.px(x, y + 1 + (k >> 1), "Z"); c.px(x, y + 2 + (k >> 1), "z") }
  }
})
sprite("o_reach", O, (c) => { only(c, (x, y) => { if ((x + y) % 4 === 0 && y % 2) c.px(x, y, "#fff8ea70") }) })
sprite("o_web", { w: 32, h: 15 }, (c) => {
  for (const [x, y] of [[1, 7], [30, 7], [15, 0], [15, 14], [8, 3], [23, 3], [8, 11], [23, 11]]) c.line(15, 7, x, y, "9")
  for (const s of [3, 6]) { c.line(15 - s * 2, 7, 15, 7 - s, "8"); c.line(15, 7 - s, 15 + s * 2, 7, "8"); c.line(15 + s * 2, 7, 15, 7 + s, "8"); c.line(15, 7 + s, 15 - s * 2, 7, "8") }
})
anim("o_gas", { w: 32, h: 24, frames: 4, fps: 3 }, (c) => {
  for (const [x, y, r, n] of [[9, 12, 5, 0], [21, 13, 5, 2], [15, 8, 5, 1], [16, 16, 4, 3]]) {
    const o = Math.round(Math.sin(((c.frame + n) / 4) * Math.PI * 2))
    c.circ(x, y + o, r, "#6aa35a90"); c.circ(x - 1, y - 1 + o, r - 2, "#b7d46fa0")
  }
})
sprite("o_smoke", { w: 32, h: 26 }, (c) => { for (const [x, y, r] of [[9, 15, 6], [22, 15, 6], [15, 9, 7], [16, 18, 5]]) { c.circ(x, y, r, "#6b6a84d0"); c.circ(x - 1, y - 2, r - 3, "#a2a5b6d0") } })
sprite("o_shade", { w: 22, h: 9 }, ellipse(10, 4, 10, 4, "#15101c80"))
