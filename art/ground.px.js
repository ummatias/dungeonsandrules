// Ground seen from straight above, 32x24, for the flat grid.
const F = { w: 32, h: 24 }
const flat = (col) => (c) => c.rect(0, 0, 32, 24, col)
sprite("g_start", F, flat("6"), (c) => {
  c.box(0, 0, 32, 24, "5"); c.poly([13, 4, 19, 4, 19, 12, 23, 12, 16, 19, 9, 12, 13, 12], "m"); c.hline(13, 4, 7, "M")
})
sprite("g_exit", F, flat("y"), (c) => {
  for (let i = 0; i < 5; i++) { c.rect(4 + i * 2, 3 + i * 4, 24 - i * 4, 3, ["Z", "z", "Y", "y", "u"][i]); c.hline(4 + i * 2, 6 + i * 4, 24 - i * 4, "u") }
  c.box(0, 0, 32, 24, "Y")
})
sprite("g_wall", F, flat("5"), (c) => {
  for (let row = 0; row < 4; row++) for (let x = row % 2 ? -8 : 0; x < 32; x += 16) { c.rect(x, row * 6, 15, 5, "6"); c.hline(x, row * 6, 15, "7") }
})
sprite("g_rubble", F, flat("5"), (c) => {
  for (const [x, y, w, h] of [[3, 13, 9, 7], [12, 9, 8, 6], [21, 13, 8, 6], [8, 4, 6, 4], [20, 4, 7, 4], [14, 17, 6, 4]]) {
    c.rect(x, y, w, h, "7"); c.hline(x + 1, y, w - 2, "8"); c.hline(x + 1, y + h - 1, w - 1, "6"); c.hline(x + 1, y + h, w, "k")
  }
})
sprite("g_moss", F, flat("6"), (c) => {
  c.line(0, 12, 32, 12, "5"); c.line(15, 0, 15, 12, "5"); c.line(8, 12, 8, 24, "5")
  for (const [x, y, w, h] of [[2, 3, 10, 6], [16, 9, 13, 8], [3, 16, 9, 5], [22, 2, 7, 4]]) {
    c.ellipse(x + w / 2, y + h / 2, w / 2, h / 2, "G"); c.hline(x + 3, y + 1, w - 6, "h"); c.px(x + 3, y + 3, "h"); c.px(x + w - 4, y + h - 3, "h")
  }
})
sprite("g_planks", F, flat("w"), (c) => {
  for (let y = 0; y < 24; y += 6) { c.hline(0, y, 32, "W"); c.hline(0, y + 5, 32, "U") }
  for (const [x, y] of [[20, 0], [9, 6], [25, 12], [14, 18]]) { c.vline(x, y, 6, "U"); c.px(x - 2, y + 2, "u"); c.px(x + 2, y + 2, "u") }
})
sprite("_tooth", "...9...\n...9...\n..998..\n..987..\n.9987..\n.9877..\n99877k.\nkkkkkk.")
sprite("g_spikes", F, flat("5"), (c) => { for (const [x, y] of [[3, 2], [13, 2], [23, 2], [8, 13], [18, 13]]) c.stamp("_tooth", x, y) })
sprite("g_pit", F, flat("6"), (c) => {
  c.rect(3, 3, 26, 18, "5"); c.rect(5, 6, 22, 15, "k"); c.hline(3, 3, 26, "7"); c.hline(5, 6, 22, "u")
  c.vline(10, 0, 3, "5"); c.vline(22, 21, 3, "5")
})
sprite("g_swamp", F, flat("g"), (c) => {
  for (const [x, y, w] of [[3, 5, 8], [18, 3, 9], [10, 11, 10], [2, 17, 7], [21, 17, 8]]) { c.hline(x, y, w, "G"); c.hline(x + 2, y + 1, w - 2, "k") }
  c.circ(24, 10, 2, "G"); c.px(23, 9, "H"); c.circ(7, 11, 1, "h"); c.vline(14, 14, 6, "h"); c.vline(16, 16, 4, "h")
})
anim("g_lava", { ...F, frames: 4, fps: 3 }, flat("R"), (c) => {
  const f = c.frame
  for (const [x, y, w, n] of [[2, 4, 9, 0], [15, 2, 12, 1], [6, 10, 14, 2], [22, 12, 8, 3], [3, 17, 8, 1], [15, 19, 13, 0]]) {
    const on = (f + n) % 4
    c.rect(x, y, w, 2, on < 2 ? "q" : "r"); if (on === 0) c.hline(x + 2, y, w - 4, "z"); if (on === 1) c.hline(x + 2, y, w - 5, "Q")
  }
})
sprite("g_shadow", F, flat("k"), (c) => {
  c.ellipse(16, 12, 12, 8, "p"); c.ellipse(16, 13, 9, 6, "k")
  for (const x of [11, 19]) { c.rect(x, 11, 3, 2, "V") }
})
sprite("g_water", F, flat("B"), (c) => {
  for (const [x, y, w] of [[2, 4, 7], [14, 3, 9], [24, 8, 6], [5, 11, 9], [17, 14, 8], [2, 18, 6], [13, 20, 10]]) { c.hline(x, y, w, "c"); c.hline(x + 2, y - 1, w - 4, "C"); c.hline(x + 1, y + 2, w, "b") }
})
sprite("g_electric", F, flat("6"), (c) => {
  c.box(1, 1, 30, 22, "7"); for (const [x, y] of [[4, 4], [27, 4], [4, 19], [27, 19]]) c.px(x, y, "9")
  c.poly([18, 3, 10, 13, 15, 13, 13, 21, 22, 10, 17, 10], "z"); c.line(17, 4, 11, 12, "Z")
})
