// The explorer's face under the hood, drawn for 16 px and enlarged in whole blocks so that it stays sharp.
include("palette.px.js")
// The left half. The right half mirrors it.
const FACE = `
.....mmm
...mmmMM
..NmmMMM
.NNmmMmm
.NmmNkkk
NNmNkkkk
NNmkkttt
NNmkttkt
NNmkttkt
NNmktttt
NNmkkStt
.NNmkkSS
.NNNmkkk
..NNNmmz
.NNmmMmz
NNmmMmmm`.trim().split("\n").map((half) => half + [...half].reverse().join(""))
const face = (c, size, left, top) => FACE.forEach((row, y) => [...row].forEach((key, x) => { if (key !== ".") c.rect(left + x * size, top + y * size, size, size, key) }))
sprite("favicon", { w: 96, h: 96 }, (c) => face(c, 6, 0, 0))
// Phones cut the corners off, so this one has a background and some room.
sprite("favicon_tile", { w: 180, h: 180 }, (c) => { c.rect(0, 0, 180, 180, "k"); face(c, 9, 18, 18) })
