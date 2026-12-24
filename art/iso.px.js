include("palette.px.js")
// Ground for the isometric view. Tiles are 48x24, wide enough that a 25 px creature hardly covers the one behind it.
{
const W = 48, ROWS = 23, D = 7, RISE = 11
const half = (y) => (y < 12 ? 2 * y + 2 : 46 - 2 * y)
const inside = (x, y) => y >= 0 && y < ROWS && x >= 24 - half(y) && x < 24 + half(y)
const each = (fn) => { for (let y = 0; y < ROWS; y++) for (let x = 0; x < W; x++) if (inside(x, y)) fn(x, y) }
const top = (c, col, o = 0) => { for (let y = 0; y < ROWS; y++) c.hline(24 - half(y), y + o, half(y) * 2, col) }
const faces = (c, h, l, r, o = 0) => { for (let x = 0; x < W; x++) { let y = ROWS - 1; while (y >= 0 && !inside(x, y)) y--; c.vline(x, y + 1 + o, h, x < 24 ? l : r) } }
const bevel = (c, light, dark, o = 0) => { for (let y = 0; y < ROWS; y++) { const k = y < 12 ? light : dark; c.hline(24 - half(y), y + o, 2, k); c.hline(22 + half(y), y + o, 2, k) } }
const slab = (c, col = "6", light = "7", dark = "5", l = "5", r = "k") => { faces(c, D, l, r); top(c, col); bevel(c, light, dark) }
const TEETH = [[21, 5], [12, 10], [30, 10], [21, 15]]
const T = { w: W, h: ROWS + D }
const rand = (s) => () => ((s = (s * 1103515245 + 12345) >>> 0) / 4294967296)
// Ground that lies lower than the floor: the two back walls of the hole show.
const sunk = (c, deep, col, l = "5", r = "6") => {
  faces(c, D, "5", "k"); top(c, "6"); bevel(c, "7", "5")
  each((x, y) => { if (inside(x - 3, y) && inside(x + 3, y) && y > 0 && y < ROWS - 1) c.px(x, y, inside(x, y - deep - 1) && inside(x - 3, y - deep) && inside(x + 3, y - deep) ? col : x < 24 ? l : r) })
}
const low = (deep) => (x, y) => inside(x - 3, y - deep) && inside(x + 3, y - deep) && inside(x - 3, y) && inside(x + 3, y) && inside(x, y - deep - 1) && y < ROWS - 1

sprite("t_floor", T, (c) => slab(c))
sprite("t_start", T, (c) => { slab(c, "6", "m", "N"); c.poly([20, 7, 28, 7, 28, 11, 33, 11, 24, 18, 15, 11, 20, 11], "m"); c.hline(20, 7, 8, "M") })
sprite("t_exit", T, (c) => {
  slab(c, "y", "z", "Y", "y", "u")
  for (let i = 0; i < 5; i++) { c.poly([12 + i * 2, 10 + i, 24, 4 + i * 2, 36 - i * 2, 10 + i, 24, 17], ["Z", "z", "Y", "y", "u"][i]) }
})
sprite("t_wall", { w: W, h: ROWS + RISE + D }, (c) => {
  faces(c, RISE + D, "6", "5"); top(c, "7"); bevel(c, "8", "6")
  for (let r = 0; r < 3; r++) {
    const y = 12 + r * 6
    c.line(0, y + 5, 23, y + 16, "5"); c.line(24, y + 16, 47, y + 5, "k")
    for (const x of r % 2 ? [6, 18] : [12]) c.vline(x, y + (x >> 1), 5, "5")
    for (const x of r % 2 ? [30, 42] : [36]) c.vline(x, y + ((47 - x) >> 1), 5, "k")
  }
  c.line(17, 9, 25, 13, "6"); c.hline(20, 7, 6, "8")
})
sprite("t_rubble", T, (c) => {
  slab(c)
  for (const [x, y, w, h] of [[13, 9, 7, 4], [25, 5, 6, 3], [22, 12, 8, 4], [33, 10, 5, 3], [17, 15, 6, 3]]) { c.rect(x, y, w, h, "7"); c.hline(x + 1, y, w - 2, "8"); c.hline(x, y + h - 1, w, "5"); c.hline(x + 1, y + h, w - 1, "k") }
})
sprite("t_moss", T, (c) => {
  slab(c)
  const r = rand(4)
  for (const [x, y, w] of [[14, 9, 11], [27, 6, 9], [21, 14, 12], [32, 11, 8]]) c.ellipse(x + w / 2, y + 1, w / 2, 2, "G")
  for (let i = 0; i < 34; i++) { const x = 5 + Math.floor(r() * 38), y = 2 + Math.floor(r() * 18); if (inside(x - 2, y) && inside(x + 2, y)) c.px(x, y, i % 3 ? "h" : "H") }
})
sprite("t_planks", T, (c) => {
  faces(c, D, "U", "u"); top(c, "w")
  each((x, y) => { const v = (x + y * 2 + 2) % 12; if (v < 2) c.px(x, y, "U"); else if (v < 4) c.px(x, y, "W") })
  for (const [x, y] of [[14, 11], [22, 7], [28, 15], [36, 11]]) c.px(x, y, "u")
})
sprite("_spike", "..9..\n..9..\n..8..\n.98..\n.987.\n.987.\n98876\n98776")
sprite("t_spikes", T, (c) => { slab(c, "5", "6", "k"); for (const [x, y] of TEETH) c.ellipse(x + 2, y + 1, 4, 1, "k") })
// The spikes stand on their own, so they can shoot up and hide what is behind them.
sprite("t_teeth", { w: W, h: ROWS + 5 }, (c) => { for (const [x, y] of TEETH) c.stamp("_spike", x, y - 2) })
sprite("t_pit", T, (c) => { sunk(c, 9, "k", "5", "6"); each((x, y) => { if (low(6)(x, y) && !low(9)(x, y)) c.px(x, y, "u") }) })
const liquid = (name, col, l, r, deep, frames, fps, draw) => anim(name, { ...T, frames, fps }, (c) => { sunk(c, deep, col, l, r); draw(c, low(deep), c.frame) })
liquid("t_lava", "R", "r", "q", 3, 4, 3, (c, ok, f) => {
  for (const [x, y, w, n] of [[15, 9, 9, 0], [26, 7, 7, 1], [20, 12, 12, 2], [12, 13, 7, 3], [30, 13, 7, 1], [21, 17, 8, 0]]) {
    const on = (f + n) % 4
    for (let i = 0; i < w; i++) for (const j of [0, 1]) if (ok(x + i, y + j)) c.px(x + i, y + j, on === 0 && !j && i > 1 && i < w - 2 ? "z" : on === 1 && !j ? "Q" : on < 2 ? "q" : "r")
  }
})
liquid("t_water", "B", "5", "6", 3, 4, 3, (c, ok, f) => {
  for (const [x, y, w, n] of [[16, 9, 8, 0], [27, 8, 7, 1], [21, 12, 11, 2], [13, 13, 6, 3], [31, 14, 6, 1], [21, 17, 7, 3]]) { const o = (f + n) % 4; for (let i = 0; i < w - (o === 3 ? 3 : 0); i++) if (ok(x + i, y)) c.px(x + i, y, o === 2 ? "C" : "c") }
})
sprite("t_swamp", T, (c) => {
  sunk(c, 2, "g", "5", "6"); const ok = low(2)
  for (const [x, y, w] of [[14, 9, 9], [27, 8, 8], [18, 13, 13], [30, 14, 7]]) for (let i = 0; i < w; i++) if (ok(x + i, y)) { c.px(x + i, y, "G"); if (ok(x + i, y + 1)) c.px(x + i, y + 1, "k") }
  c.circ(33, 11, 2, "G"); c.px(32, 10, "H"); c.circ(16, 12, 1, "h"); c.vline(22, 6, 5, "h"); c.vline(24, 5, 6, "h"); c.vline(26, 13, 4, "h")
})
sprite("t_shadow", T, (c) => {
  slab(c, "5", "6", "k")
  each((x, y) => { const d = Math.abs(x - 23.5) / 2 + Math.abs(y - 11); if (d < 8 || (d < 10 && (x + y) % 2)) c.px(x, y, d < 5 ? "k" : "p") })
  c.rect(18, 10, 4, 2, "V"); c.rect(26, 10, 4, 2, "V")
})
sprite("t_electric", T, (c) => {
  slab(c, "6", "8", "7"); for (const [x, y] of [[24, 3], [24, 19], [7, 11], [40, 11]]) c.rect(x - 1, y, 2, 1, "9")
  c.poly([27, 3, 17, 12, 23, 12, 19, 20, 32, 9, 26, 9], "z"); c.line(26, 4, 18, 11, "Z")
})
sprite("t_shade", { w: 26, h: 9 }, ellipse(12, 4, 12, 4, "#15101c90"))
}
