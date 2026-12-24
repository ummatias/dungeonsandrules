// Every sound of the game. Dry and short, like things that happen in a stone room, with chip tones for
// what the player gains or loses. Tonal sounds share D minor so that they sit together.

const thump = (from, to, dur = 0.1, vol = 0.8) => tone({ wave: "sine", freq: from, to, slide: dur, dur, env: [0.001, dur, 0, 0.05], vol })
const crack = (cutoff, dur = 0.03, vol = 0.5, q = 0.8) => noise({ dur, env: [0.001, dur * 1.4, 0, 0.03], filter: { type: "bp", cutoff, q }, vol })
const wash = (color, dur, from, to, vol, env = [0.004, dur * 0.6, 0.3, 0.12], type = "lp") => noise({ color, dur, env, filter: { type, from, to }, vol })
const blip = (freq, dur = 0.05, vol = 0.3, wave = "square") => tone({ wave, freq, dur, duty: 0.25, env: [0.001, dur, 0.3, 0.05], vol })
const grit = crush({ bits: 9, rate: 18000 })
const room = reverb({ size: 0.35, damp: 0.6, mix: 0.16 })

// ---- Steps ----
for (const [i, k] of [1, 0.88, 1.1].entries()) sfx(`step_${i}`, { vol: 0.42 }, crack(1500 * k, 0.018, 0.6), thump(150 * k, 80, 0.045, 0.6), at(0.03, crack(3000 * k, 0.012, 0.14)))
for (const [i, k] of [1, 0.86].entries()) sfx(`step_wood_${i}`, { vol: 0.5 }, crack(700 * k, 0.03, 0.6, 2.5), tone({ wave: "triangle", freq: 210 * k, to: 150 * k, dur: 0.05, env: [0.001, 0.05, 0, 0.03], vol: 0.6 }))
for (const [i, k] of [1, 0.85].entries()) sfx(`step_moss_${i}`, { vol: 0.5 }, noise({ color: "pink", dur: 0.06, env: [0.006, 0.06, 0, 0.04], filter: { type: "lp", cutoff: 1100 * k } }), thump(95 * k, 60, 0.05, 0.35))

// ---- Paper and buttons ----
sfx("click", { vol: 0.4 }, blip("D5", 0.022, 0.5, "triangle"), crack(3200, 0.008, 0.25))
sfx("page", { vol: 1 }, wash("pink", 0.16, 1400, 5200, 0.7, [0.02, 0.1, 0.35, 0.09], "bp"), at(0.17, crack(1800, 0.02, 0.4)))
sfx("mark_deadly", { vol: 0.8 }, wash("white", 0.05, 2600, 1500, 0.4, [0.004, 0.05, 0.3, 0.02], "bp"), at(0.085, wash("white", 0.06, 2300, 1200, 0.5, [0.004, 0.05, 0.3, 0.03], "bp")), thump(150, 110, 0.05, 0.25))
sfx("mark_safe", { vol: 0.85 }, wash("white", 0.09, 1900, 4200, 0.4, [0.004, 0.08, 0.3, 0.03], "bp"), at(0.05, blip("A5", 0.03, 0.18, "triangle")))
sfx("mark_off", { vol: 1 }, ...[0, 0.05, 0.1].map((t) => at(t, noise({ color: "pink", dur: 0.03, env: [0.005, 0.03, 0.2, 0.02], filter: { type: "bp", cutoff: 1100 }, vol: 1 }))))
sfx("no", { vol: 0.32 }, blip("D3", 0.05, 0.6), at(0.08, blip("C#3", 0.08, 0.6)))

// ---- How it ends ----
sfx("dead", { vol: 0.42, fx: [room] }, ...["A4", "F4", "D4"].map((n, i) => at(i * 0.11, tone({ wave: "square", duty: 0.25, freq: n, dur: 0.1, env: [0.002, 0.08, 0.4, 0.06], vol: 0.45 }))),
  at(0.33, tone({ wave: "triangle", freq: "D3", to: "C#3", slide: 0.4, dur: 0.34, env: [0.003, 0.2, 0.5, 0.25], vol: 0.8 })))
sfx("cleared", { vol: 0.4, fx: [room] }, ...["D4", "A4", "D5", "F#5"].map((n, i) => at(i * 0.09, tone({ wave: "square", duty: 0.25, freq: n, dur: i === 3 ? 0.4 : 0.09, env: [0.002, 0.08, 0.5, i === 3 ? 0.35 : 0.05], vol: 0.4, vibrato: { rate: 6, depth: 0.15, delay: 0.12 } }))),
  at(0.27, tone({ wave: "triangle", freq: "D3", dur: 0.4, env: [0.003, 0.15, 0.6, 0.35], vol: 0.6 })))
{
  const lead = [["D4", 0], ["F#4", 0.12], ["A4", 0.24], ["D5", 0.36], ["B4", 0.6], ["D5", 0.72], ["E5", 0.84], ["F#5", 1.0]]
  sfx("won", { vol: 0.38, fx: [room] },
    ...lead.map(([n, t], i) => at(t, tone({ wave: "square", duty: 0.25, freq: n, dur: i === 7 ? 0.8 : i === 3 ? 0.2 : 0.1, env: [0.002, 0.1, 0.55, i === 7 ? 0.5 : 0.06], vol: 0.4, vibrato: { rate: 6, depth: 0.18, delay: 0.15 } }))),
    ...[["D3", 0, 0.5], ["G3", 0.6, 0.36], ["D3", 1.0, 0.8]].map(([n, t, d]) => at(t, tone({ wave: "triangle", freq: n, dur: d, env: [0.003, 0.1, 0.7, 0.3], vol: 0.55 }))),
    at(1.0, tone({ wave: "square", duty: 0.5, freq: "A4", dur: 0.8, env: [0.01, 0.1, 0.5, 0.5], vol: 0.2 })))
}

// ---- Bodies ----
sfx("thud", { vol: 0.65 }, thump(130, 50, 0.13), noise({ color: "brown", dur: 0.08, env: [0.001, 0.09, 0, 0.06], filter: { type: "lp", cutoff: 900 }, vol: 0.8 }), at(0.09, crack(1100, 0.03, 0.25)))
sfx("slash", { vol: 0.85 }, wash("white", 0.09, 5200, 1500, 0.6, [0.012, 0.07, 0.2, 0.04], "bp"), at(0.035, tone({ wave: "fm", fm: { ratio: 3.7, index: 3, decay: 0.08 }, freq: 1250, dur: 0.05, env: [0.001, 0.09, 0, 0.09], vol: 0.22 })))
sfx("stomp", { vol: 0.7, fx: [grit] }, thump(92, 38, 0.15, 1), noise({ color: "brown", dur: 0.09, env: [0.001, 0.1, 0, 0.07], filter: { type: "lp", cutoff: 500 }, vol: 0.9 }))
sfx("squash", { vol: 0.5 }, tone({ wave: "triangle", freq: 420, to: 90, slide: 0.09, dur: 0.09, env: [0.001, 0.1, 0, 0.03], vol: 0.6 }), wash("pink", 0.08, 1900, 300, 0.8))
sfx("crush", { vol: 0.72, fx: [grit, drive({ amount: 1.5 }), room] }, thump(120, 30, 0.34, 1), wash("brown", 0.3, 3500, 180, 1, [0.001, 0.2, 0.35, 0.35]), crack(1700, 0.05, 0.6), ...[0.16, 0.25, 0.37].map((t, i) => at(t, crack(1500 - i * 350, 0.02, 0.3, 2))))
sfx("growl", { vol: 0.5, fx: [drive({ amount: 1.8 })] }, tone({ wave: "saw", freq: 105, to: 70, slide: 0.2, dur: 0.19, env: [0.012, 0.12, 0.6, 0.06], tremolo: { rate: 38, depth: 0.7 }, filter: { type: "lp", from: 1300, to: 420 }, vol: 0.55 }), wash("pink", 0.17, 900, 400, 0.3))
sfx("swarm", { vol: 0.95 }, ...[0, 0.05, 0.09, 0.15, 0.2, 0.25, 0.31].map((t, i) => at(t, crack(1300 + (i * 577) % 1100, 0.016, 0.5, 1.6))), ...[0.03, 0.17, 0.29].map((t, i) => at(t, tone({ wave: "saw", freq: 190 + i * 35, to: 120, dur: 0.07, env: [0.004, 0.06, 0.4, 0.03], tremolo: { rate: 45, depth: 0.7 }, filter: { type: "lp", cutoff: 1500 }, vol: 0.32 }))))
sfx("vanish", { vol: 0.6 }, wash("pink", 0.16, 2600, 400, 0.8, [0.004, 0.13, 0.2, 0.1]), tone({ wave: "sine", freq: 520, to: 170, dur: 0.12, env: [0.002, 0.1, 0.1, 0.05], vol: 0.3 }))
sfx("rebuff", { vol: 0.55 }, tone({ wave: "triangle", freq: 170, to: 250, slide: 0.07, dur: 0.07, env: [0.001, 0.06, 0.2, 0.04], vol: 0.7 }), crack(800, 0.03, 0.4))

// ---- Creatures ----
sfx("bite", { vol: 0.75, fx: [room] }, crack(2600, 0.02, 0.8), at(0.055, crack(1700, 0.025, 0.8)), at(0.1, tone({ wave: "saw", freq: "D4", to: "D3", slide: 0.3, dur: 0.28, env: [0.02, 0.15, 0.5, 0.15], vibrato: { rate: 9, depth: 0.7 }, filter: { type: "lp", from: 2200, to: 500 }, vol: 0.35 })))
sfx("rise", { vol: 0.62, fx: [room] }, tone({ wave: "saw", freq: 70, to: 165, slide: 0.36, dur: 0.36, env: [0.03, 0.1, 0.8, 0.1], tremolo: { rate: 22, depth: 0.6 }, filter: { type: "lp", from: 400, to: 1500 }, vol: 0.5 }), wash("brown", 0.34, 300, 1500, 0.6, [0.02, 0.2, 0.6, 0.1]))
sfx("stone", { vol: 0.6 }, ...[0, 0.05, 0.09, 0.14, 0.2, 0.26].map((t, i) => at(t, crack(2300 - i * 270, 0.022, 0.4 + i * 0.06, 2.2))), at(0.03, wash("brown", 0.24, 500, 1400, 0.7, [0.02, 0.1, 0.7, 0.08])), at(0.29, thump(120, 65, 0.09, 0.7)))
sfx("web", { vol: 0.62 }, wash("white", 0.1, 1800, 6500, 0.4, [0.006, 0.08, 0.3, 0.04], "bp"), at(0.09, tone({ wave: "triangle", freq: 640, to: 240, slide: 0.16, dur: 0.16, env: [0.002, 0.12, 0.3, 0.1], vibrato: { rate: 26, depth: 1.3 }, vol: 0.5 })))
sfx("charge", { vol: 0.62, fx: [grit] }, ...[0, 0.075, 0.18, 0.255, 0.345, 0.42].map((t, i) => at(t, thump(115, 52, 0.06, 0.5 + i * 0.07), crack(600, 0.022, 0.35))))
sfx("wail", { vol: 0.42, fx: [room, chorus({ mix: 0.4 })] }, tone({ wave: "sine", freq: "D5", to: "A5", slide: 0.2, curve: "lin", dur: 0.52, env: [0.03, 0.1, 0.8, 0.2], vibrato: { rate: 7, depth: 0.9 }, vol: 0.5 }), tone({ wave: "saw", freq: "D#5", to: "A#5", slide: 0.24, curve: "lin", dur: 0.48, env: [0.05, 0.1, 0.6, 0.2], vibrato: { rate: 6, depth: 0.8 }, filter: { type: "bp", cutoff: 1500, q: 1.5 }, vol: 0.3 }))
sfx("hiss", { vol: 0.65 }, noise({ dur: 0.3, env: [0.02, 0.15, 0.5, 0.12], filter: { type: "bp", from: 6500, to: 3800, q: 1 }, tremolo: { rate: 30, depth: 0.35 }, vol: 0.7 }))

// ---- Magic, for and against ----
sfx("light", { vol: 0.55, fx: [room] }, ...["D5", "A5", "D6"].map((n, i) => at(i * 0.05, tone({ wave: "triangle", freq: n, dur: 0.14, env: [0.004, 0.1, 0.4, 0.2], vol: 0.35 }))), wash("pink", 0.2, 900, 3200, 0.25, [0.02, 0.15, 0.3, 0.1]))
sfx("hush", { vol: 0.52, fx: [room] }, tone({ wave: "sine", freq: "A5", to: "D5", slide: 0.3, dur: 0.32, env: [0.01, 0.15, 0.5, 0.25], vol: 0.5 }), wash("white", 0.3, 5000, 700, 0.18, [0.02, 0.2, 0.4, 0.1]))
sfx("calm", { vol: 0.4, fx: [room] }, ...["D4", "F4", "A4", "E5"].map((n, i) => at(i * 0.06, tone({ wave: "fm", fm: { ratio: 3.5, index: 1.6, decay: 0.3 }, freq: n, dur: 0.2, env: [0.003, 0.3, 0.2, 0.35], vol: 0.3 }))))
sfx("guard", { vol: 0.42, fx: [room] }, tone({ wave: "fm", fm: { ratio: 2.76, index: 3, decay: 0.2 }, freq: "D5", dur: 0.12, env: [0.001, 0.3, 0.1, 0.3], vol: 0.5 }), crack(3800, 0.015, 0.4))
sfx("gaze", { vol: 0.62, fx: [grit] }, tone({ wave: "saw", freq: 160, to: 620, slide: 0.2, dur: 0.2, env: [0.01, 0.1, 0.8, 0.02], filter: { type: "lp", cutoff: 2600 }, vol: 0.35 }), at(0.2, tone({ wave: "square", duty: 0.4, freq: 620, to: 540, dur: 0.24, env: [0.002, 0.1, 0.6, 0.1], tremolo: { rate: 42, depth: 0.6 }, vol: 0.32 })))
sfx("curse", { vol: 0.65, fx: [room] }, ...["D3", "G#3", "C#4"].map((n, i) => at(i * 0.07, tone({ wave: "saw", freq: n, dur: 0.3, env: [0.02, 0.15, 0.5, 0.2], vibrato: { rate: 5, depth: 0.4 }, filter: { type: "lp", from: 1900, to: 500 }, vol: 0.28 }))), wash("brown", 0.35, 900, 200, 0.4))
sfx("aura", { vol: 0.52, fx: [room] }, tone({ wave: "sine", freq: 73, to: 98, slide: 0.45, dur: 0.48, env: [0.03, 0.2, 0.8, 0.2], vol: 0.8 }), tone({ wave: "saw", freq: 147, to: 155, dur: 0.46, env: [0.05, 0.2, 0.6, 0.2], tremolo: { rate: 13, depth: 0.8 }, filter: { type: "lp", cutoff: 800 }, vol: 0.35 }))
sfx("dark", { vol: 0.55, fx: [room] }, tone({ wave: "sine", freq: 330, to: 55, slide: 0.55, dur: 0.58, env: [0.02, 0.2, 0.7, 0.2], vol: 0.6 }), wash("pink", 0.55, 2400, 120, 0.5, [0.03, 0.3, 0.5, 0.15]))

// ---- Ground ----
sfx("ember", { vol: 0.75 }, wash("pink", 0.2, 700, 2600, 0.8, [0.02, 0.12, 0.6, 0.07]), at(0.06, crack(2500, 0.012, 0.4)), at(0.14, crack(3200, 0.01, 0.35)))
sfx("burn", { vol: 0.75 }, wash("pink", 0.62, 2800, 700, 0.7, [0.02, 0.3, 0.55, 0.22]), wash("brown", 0.6, 700, 250, 0.6, [0.02, 0.3, 0.6, 0.2]), ...[0.05, 0.13, 0.17, 0.28, 0.36, 0.47, 0.52, 0.63].map((t, i) => at(t, crack(1900 + (i * 733) % 2100, 0.012, 0.55, 1.8))))
sfx("fall", { vol: 0.45 }, tone({ wave: "square", duty: 0.25, freq: 680, to: 95, slide: 0.52, dur: 0.52, env: [0.004, 0.2, 0.55, 0.05], vol: 0.35 }), at(0.57, thump(90, 40, 0.13, 0.9), noise({ color: "brown", dur: 0.08, env: [0.001, 0.09, 0, 0.08], filter: { type: "lp", cutoff: 500 }, vol: 0.7 })))
sfx("impale", { vol: 0.6 }, tone({ wave: "fm", fm: { ratio: 4.3, index: 4, decay: 0.09 }, freq: 820, to: 1300, slide: 0.06, dur: 0.07, env: [0.001, 0.12, 0.1, 0.12], vol: 0.4 }), wash("white", 0.06, 2000, 6000, 0.45, [0.003, 0.05, 0.2, 0.03], "bp"), at(0.09, crack(900, 0.04, 0.7)))
sfx("sink", { vol: 0.6 }, ...[0, 0.13, 0.25, 0.4, 0.55].map((t, i) => at(t, tone({ wave: "sine", freq: 170 + (i % 3) * 45, to: 390 + (i % 2) * 90, slide: 0.07, dur: 0.07, env: [0.005, 0.05, 0.3, 0.03], vol: 0.55 - i * 0.05 }))), wash("brown", 0.6, 700, 250, 0.7, [0.03, 0.3, 0.5, 0.15]))
sfx("shock", { vol: 0.55, fx: [crush({ bits: 7, rate: 14000 })] }, tone({ wave: "saw", freq: 118, dur: 0.44, env: [0.002, 0.1, 0.75, 0.05], tremolo: { rate: 27, depth: 0.85 }, vol: 0.45 }), noise({ freq: 5200, dur: 0.42, env: [0.001, 0.1, 0.5, 0.05], tremolo: { rate: 19, depth: 0.9 }, filter: { type: "hp", cutoff: 1800 }, vol: 0.35 }))

// ---- Items and stairs ----
sfx("take", { vol: 0.4 }, blip("D5", 0.05, 0.45), at(0.055, blip("A5", 0.12, 0.45)))
sfx("coin", { vol: 0.4 }, blip("B5", 0.05, 0.45), at(0.055, tone({ wave: "square", duty: 0.25, freq: "E6", dur: 0.16, env: [0.001, 0.06, 0.45, 0.16], vol: 0.42 })))
sfx("shoot", { vol: 0.55 }, tone({ wave: "triangle", freq: 330, to: 170, slide: 0.06, dur: 0.07, env: [0.001, 0.07, 0.2, 0.06], vibrato: { rate: 40, depth: 1 }, vol: 0.7 }), at(0.02, wash("white", 0.2, 4200, 1800, 0.35, [0.01, 0.15, 0.2, 0.06], "bp")))
sfx("throw", { vol: 1 }, ...[0, 0.11, 0.22].map((t, i) => at(t, wash("pink", 0.07, 900 + i * 300, 1700 + i * 300, 0.8, [0.02, 0.05, 0.2, 0.03], "bp"))))
sfx("blast", { vol: 0.72, fx: [grit, drive({ amount: 1.6 }), room] }, ...[3900, 5200, 4500].map((c, i) => at(i * 0.02, crack(c, 0.02, 0.5, 3))), wash("brown", 0.45, 4200, 170, 1, [0.002, 0.22, 0.45, 0.45]), thump(115, 34, 0.35, 0.9))
sfx("leave", { vol: 0.5, fx: [room] }, ...[0, 0.12, 0.24, 0.36].map((t, i) => at(t, crack(1400 - i * 170, 0.02, 0.6 - i * 0.1), thump(150 - i * 14, 75, 0.05, 0.55 - i * 0.1))))

bank("sounds", ["*"], { gap: 0.05 })
