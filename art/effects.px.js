// Short effects that play over the flat grid.
const none = () => {}
anim("fx_flame", { w: 16, h: 20, frames: 4, fps: 10 }, none, (c) => {
  const s = [0, 1, 0, -1][c.frame], t = [0, 2, 3, 1][c.frame]
  c.poly([2, 19, 1, 13, 4 + s, 5 + t, 6, 10, 8 + s, t, 11, 9, 13 - s, 5, 15, 13, 13, 19], "q")
  c.poly([4, 19, 4, 14, 8 + s, 5 + t, 12, 14, 12, 19], "z"); c.poly([6, 19, 8, 12 + t, 10, 19], "Z")
})
anim("fx_slash", { w: 24, h: 24, frames: 3, fps: 14 }, none, (c) => {
  const f = c.frame
  if (f === 0) { c.line(17, 2, 21, 7, "x"); c.line(16, 3, 20, 8, "9") }
  if (f === 1) { c.poly([19, 2, 22, 5, 5, 21, 2, 21, 12, 8], "x"); c.line(18, 6, 5, 20, "Q") }
  if (f === 2) { c.line(12, 12, 2, 21, "9"); c.line(9, 16, 2, 22, "Q"); c.px(16, 8, "9"); c.px(19, 5, "9") }
})
const puff = (name, dark, mid, light) => anim(name, { w: 20, h: 16, frames: 4, fps: 10 }, none, (c) => {
  const f = c.frame, r = [3, 4, 3, 1][f], d = [2, 4, 6, 8][f]
  for (const [x, y] of [[10 - d, 11], [10 + d, 11], [10, 9 - f]]) { c.circ(x, y, r, dark); if (r > 1) c.circ(x, y - 1, r - 1, mid); if (r > 2) c.circ(x - 1, y - 2, 1, light) }
})
puff("fx_dust", "7", "8", "9")
puff("fx_poison", "G", "h", "H")
puff("fx_hex", "P", "v", "V")
anim("fx_bolt", { w: 20, h: 24, frames: 3, fps: 16 }, none, (c) => {
  const s = [0, 3, -2][c.frame]
  c.poly([11 + s, 0, 14 + s, 0, 10 + s, 9, 14, 9, 7 - s, 23, 9, 13, 5, 13], "z"); c.line(12 + s, 1, 8, 11, "x"); c.line(12, 10, 8 - s, 21, "Z")
})
anim("fx_blast", { w: 32, h: 32, frames: 4, fps: 12 }, none, (c) => {
  const f = c.frame
  if (f < 3) { c.circ(16, 16, [6, 11, 14][f], "q"); c.circ(16, 16, [4, 8, 10][f], "z") }
  if (f < 2) c.circ(16, 16, [3, 5][f], "x")
  if (f === 2) c.circ(16, 16, 6, "Q")
  if (f === 3) for (const [x, y, r] of [[7, 9, 3], [24, 8, 3], [8, 24, 3], [25, 23, 4], [16, 15, 4]]) { c.circ(x, y, r, "6"); c.circ(x, y - 1, r - 1, "7") }
})
anim("fx_spark", { w: 16, h: 16, frames: 3, fps: 10 }, none, (c) => {
  const r = [2, 5, 7][c.frame]
  for (const [x, y] of [[0, -1], [1, 0], [0, 1], [-1, 0]]) { c.line(8 + x * (r - 2), 8 + y * (r - 2), 8 + x * r, 8 + y * r, "Z") }
  if (c.frame < 2) c.rect(7, 7, 3, 3, "x")
})
sprite("fx_web", { w: 32, h: 24 }, none, (c) => {
  for (const [x, y] of [[0, 0], [15, 0], [31, 0], [31, 12], [31, 23], [15, 23], [0, 23], [0, 12]]) c.line(15, 12, x, y, "8")
  for (const p of [[15, 6, 22, 8, 24, 12, 22, 17, 15, 18, 8, 17, 6, 12, 8, 8], [15, 1, 28, 3, 30, 12, 28, 21, 15, 22, 2, 21, 1, 12, 2, 3]]) {
    for (let i = 0; i < p.length; i += 2) c.line(p[i], p[i + 1], p[(i + 2) % p.length], p[(i + 3) % p.length], "9")
  }
})
sprite("fx_arrow", { w: 18, h: 7 }, none, (c) => { c.hline(2, 3, 12, "W"); c.poly([13, 0, 17, 3, 13, 6], "9"); c.line(0, 1, 3, 3, "4"); c.line(0, 5, 3, 3, "4") })
sprite("fx_skull", { w: 16, h: 16 }, none, (c) => {
  c.circ(8, 7, 6, "V"); c.rect(5, 11, 7, 4, "V"); c.rect(4, 6, 3, 3, "k"); c.rect(9, 6, 3, 3, "k"); c.px(8, 10, "P"); c.vline(7, 12, 3, "P"); c.vline(9, 12, 3, "P")
})
