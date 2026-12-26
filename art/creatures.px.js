include("palette.px.js")
// Each creature is half a grid, mirrored, then shaded on the right so the light comes from the upper left.
// `extra` draws what is not symmetric: weapons, tails, props. It uses the finished sprite's coordinates.
const beast = (name, half, { extra = [], w = 0, h = 0, dx = 0, dy = 0, cut = 0.62 } = {}) => {
  const rows = half.trim().split("\n").map((r) => r.trim())
  const bw = rows[0].length * 2, bh = rows.length
  sprite("_" + name, { mx: true }, half)
  sprite("_s_" + name, { w: bw, h: bh }, stamp("_" + name, 0, 0), shade((x, y) => x > bw * cut + Math.sin(y * 0.7) * 0.8))
  sprite("c_" + name, { w: w || bw, h: h || bh, outline: "k" }, stamp("_s_" + name, dx, dy), ...extra)
}

beast("skeleton", `
  ....3344
  ..334444
  ..344444
  ..34kk44
  ..3kqk43
  ..33kk4k
  ...33444
  ....3k3k
  .....333
  ..33..33
  .3333444
  .3.32k33
  .3..3444
  .3..2k33
  .3...344
  .3....33
  .4...333
  .4..3322
  ....33..
  ....3...
  ....3...
  ....3...
  ...44...`, { w: 22, dx: 1, extra: [line(18, 4, 18, 17, "8"), line(19, 4, 19, 16, "9"), hline(17, 17, 4, "Y"), vline(18, 18, 2, "U")] })
beast("goblin", `
  .....HHH
  ....HHHH
  HH.HHHHH
  hHHHkxHH
  .hhHxkHh
  ...HHHHH
  ...hHkkk
  ....hhhh
  ...wWWWW
  ..hwWWWW
  .hhwWWWW
  .H.yYYYz
  ...wwWWW
  ...hh.hh
  ...hh...
  ..UUU...`)
sprite("c_wolf", { w: 27, h: 19, outline: "k" }, `
  ..........................
  ...8...8..................
  ...88.88..................
  ..8889988.................
  ..8k99k888.......88....77.
  .98899988888888888888..77.
  9999998888888888888888877.
  k99998888888888888888877..
  .9xx9988888887777788887...
  ..99.98888888777777777....
  .....99888887777777777....
  .....99988777777777777....
  .....999.77....7777.77....
  .....88..77.....77..77....
  .....88...7.....77...7....
  .....88...7.....77...7....
  ....998..87....887..87....`)
sprite("c_rat", { w: 19, h: 11, outline: "k" }, `
  ...ww.............
  ..wSSw.wwwww......
  .wwwwwwWWWWwww....
  wkwwwWWWWWWwwwU...
  SwwwwWWWWWwwwwUU.S
  .wwwwwwwwwwwwUUU.S
  ...wwwwwwUUUUUUSS.
  ...S.S....S..S....`)
beast("mage", `
  .......B
  ......BB
  .....BBc
  ....BBcc
  ....BBcz
  ...BBccc
  bBBBBBBB
  ...tttkt
  ...tSttt
  ...99999
  ..B99999
  .BBB9999
  .BBcB999
  BBBccB99
  tB.BccB9
  ...BccBB
  ...zzzzz
  ..BBccBB
  ..BBccBB
  ..BBcccB
  .BBBcccB
  .bbbbbbb`, { w: 22, extra: [vline(18, 5, 17, "w"), vline(19, 5, 17, "U"), circ(18, 3, 2, "M"), px(17, 2, "x")] })
beast("wraith", `
  .....nnnn
  ...nnNNNN
  ..nNNmmNN
  ..nNkkkkk
  .nNNkMMkk
  .nNkkMxkk
  .nNkkkkkk
  .nNNkkkkk
  nnNNNkkkk
  nNNmNNkkk
  nNmmNNNNk
  NNmNNNNNN
  M.mNNNmNN
  M..NNmmNN
  .M.NNmNNN
  ...NNNNmN
  ...nNNNmN
  ....NnNNm
  ....n.NNn
  ......nN.
  ......n..`)
beast("medusa", `
  ...hh..h.
  .hh..hh.h
  hH.hh.Hhh
  .h.hHhhHh
  hHhHhhhhh
  h.hhGtttt
  Hhh.ttttt
  .h.htzktt
  hh.httttt
  ..h.ttSRR
  ......ttt
  .....tttt
  ...tt9988
  ..tt99998
  .tt.99999
  .t...9999
  .t...zzzz
  .tt.99999
  ...999989
  ...999989
  ..9999899
  ..9998999`)
beast("mimic", `
  ..uuuuuuu
  .uUUUUUUU
  uUwwwwwww
  uUwwwwwww
  YYYYYYYYY
  uU9.9.9.9
  ukkkkkkkk
  ukqkkkkkk
  ukkkkkRRR
  uU.9.9RQQ
  YYYYYYRQQ
  uUwwwwRQQ
  uUwwwwwRR
  uUUUUUUUU
  .yy....uu`, { extra: [circ(5, 7, 1, "Z"), px(5, 7, "k"), circ(12, 7, 1, "Z"), px(12, 7, "k")] })
beast("mummy", `
  ....3444
  ...34444
  ...33344
  ...44433
  ...3kz4k
  ...44444
  ...23334
  ....3333
  ..234444
  .3344333
  33.24444
  43.33334
  33.44433
  33.23344
  44.34444
  33.33222
  ...44433
  ...344..
  ...233..
  ...344..
  ...233..
  ..3444..`, { w: 20, dx: 2, extra: [line(2, 12, 0, 18, "3"), px(1, 19, "2"), line(17, 15, 18, 20, "2")] })
beast("witch", `
  .......p
  ......pP
  .....pPP
  .....pPP
  ....pPPP
  ....zzzz
  .pPPPPPP
  pppppppp
  ..Y.hhhh
  .YY.hkhh
  .Y.Yhhhh
  .Y..hhkk
  ....pPPP
  ..ppPPPP
  .pPPPPPv
  hpP.PPPv
  h...PPvv
  ...pPPvv
  ...pPPvv
  ..ppPPPv
  ..pppPPP`, { w: 23, h: 21, extra: [px(6, 0, "p"), line(19, 6, 19, 20, "w"), line(20, 6, 20, 20, "U"), poly([17, 0, 22, 0, 21, 7, 18, 7], "Y"), vline(18, 1, 5, "z")] })
beast("ogre", `
  ......SSSS
  .....SSSSt
  .....SSkxS
  ....SSSSSS
  ....SS4kkk
  ...sSSSSSS
  ..SSSSSSSS
  .SSttSSSSS
  SSttSSStSS
  SStSSStttt
  SSSsSStttt
  SS.sSttttt
  SS.sSttttt
  tS.sSSttSS
  tt.UUUUUUU
  ...UwwwwUU
  ...UUwwwUU
  ...SSS.UUU
  ...SSS....
  ...sSS....
  ..tttS....`, { w: 27, h: 23, dy: 1, extra: [line(21, 14, 24, 3, "w", 4), line(23, 3, 22, 8, "W", 1), px(25, 1, "9"), px(26, 5, "9"), px(21, 4, "9")] })
beast("troll", `
  ...h......
  ..hh..GGGG
  ...hGGGhhh
  ....GGhhhh
  ...GGhkZhh
  ...GGhhhhH
  ...GG4hhhh
  ..GGGhhkkk
  .GGhhGhhhh
  GGhhhhGGGh
  GhhhhhhhGG
  GhhGhhhhhh
  Ghh.Ghhhhh
  Ghh.Ghhhhh
  Ghh.GGhhhG
  GhhH.UUUUU
  .hHH.UwwUU
  .GhH.GhhG.
  ..GG.Ghh..
  .....Ghh..
  ....hhHH..`)
beast("demon", `
  .z.......
  zz.......
  zY.......
  zYY..RRRR
  .YYRRRRRR
  ..RRqRRRR
  ..RRzkRRR
  ..RRRRRRq
  ...RRkZkZ
  r...RRRRR
  rr.RRRRRR
  rRrRqqRRq
  rRRRqqRqq
  rrRRRRRRR
  rrrRRRRqq
  rr.RRRRRR
  r..rRRRRR
  ...rRRrr.
  ...rRR...
  ...kRR...
  ..kkk....`, { w: 23, dx: 0, extra: [line(17, 17, 21, 15, "R"), line(21, 15, 21, 10, "R"), poly([19, 11, 24, 11, 21, 7], "q")] })
beast("cyclops", `
  ......SSSS
  .....SSttt
  ....SSt999
  ....St9xxc
  ....St9xck
  ....St99cc
  ....SStt99
  ....SStttt
  .....Stkkk
  ..SSSStttt
  .SSttSSSSS
  SSttSSSStt
  SttSSSSStt
  Stt.SSSSSS
  StS.sSSStS
  SS..UwwwUU
  tt..UwWWWw
  ....UUwwUU
  ....SSS...
  ....SSS...
  ...ttSS...`)
beast("minotaur", `
  44........
  344.......
  .344.UUUUU
  ..33UUwwww
  ..UUUwwwww
  .UU.Uwkqww
  ....Uwwwww
  ....UwwWWW
  .....wWkWW
  .....wWWzz
  ..UUUUwWWW
  .UwwwUUUUU
  UwwUwwwwUw
  UwwUwwwwwU
  Uww.Uwwwww
  Uww.UwwwwU
  ww..RRRRRR
  WW..RRRRRR
  ....UUURRR
  ....UwU...
  ....UwU...
  ....kkk...`, { w: 27, extra: [line(22, 4, 22, 21, "U"), line(23, 4, 23, 21, "u"), poly([22, 3, 27, 1, 27, 11, 22, 9], "8"), vline(26, 2, 8, "9")] })
sprite("c_spider", { w: 25, h: 18, outline: "k" }, (c) => {
  for (const [x, y, x2, y2] of [[8, 2, 2, 15], [7, 4, 0, 11], [16, 2, 22, 15], [17, 4, 24, 11]]) { c.line(12, 9, x, y, "p"); c.line(x, y, x2, y2, "P") }
  c.ellipse(12, 6, 6, 5, "P"); c.ellipse(11, 5, 4, 3, "v"); c.poly([12, 2, 14, 5, 12, 8, 10, 5], "q")
  c.ellipse(12, 13, 4, 3, "P"); for (const x of [9, 11, 13, 15]) c.px(x, 13, "Z"); c.px(11, 12, "x"); c.px(13, 12, "x")
  c.vline(10, 16, 2, "4"); c.vline(14, 16, 2, "4")
})
sprite("c_snake", { w: 22, h: 20, outline: "k" }, (c) => {
  c.ellipse(11, 16, 9, 3, "G"); c.ellipse(11, 15, 8, 2, "h"); c.ellipse(11, 13, 6, 2, "G"); c.ellipse(11, 12, 5, 2, "h")
  c.line(12, 12, 14, 7, "G", 4); c.line(11, 11, 13, 7, "h", 3); c.line(13, 6, 9, 4, "h", 5); c.hline(6, 3, 6, "H"); c.hline(7, 2, 5, "H")
  c.px(8, 4, "k"); c.px(8, 3, "Z"); c.px(5, 5, "h"); c.hline(3, 6, 2, "q"); c.px(2, 7, "q"); c.px(2, 5, "q")
  for (const x of [5, 9, 13, 17]) c.px(x, 16, "H"); for (const x of [8, 12, 15]) c.px(x, 13, "H")
})
beast("zombie", `
  ....uuuu
  ...uUUuU
  ...hHHHH
  ...hxkHH
  ...hHHHh
  ...ghHkk
  ....hHR4
  .....hhh
  ..BBBBBB
  .BBBcBBB
  .BBBBBBR
  .bB.BBBB
  .hh.BBBB
  ....bBhB
  ....bBBB
  ....UUUU
  ....UU..
  ....Uh..
  ....hh..
  ...ggg..`, { w: 23, extra: [line(13, 9, 20, 9, "B", 2), rect(18, 9, 4, 2, "h"), px(21, 11, "h"), line(2, 10, 0, 14, "h")] })
beast("orc", `
  .....GGGG
  ....GGhhh
  .GG.Ghhhh
  ..GGhkqhh
  ....hhhhh
  ....h4hhh
  ....h4kkk
  ..66.hhhh
  .688666GG
  6888667777
  688667777
  .hh.67777
  .hh.67788
  .hh.uuYYz
  .GG.66677
  ....66.77
  ....hh...
  ....hh...
  ...uuu...`.replace("6888667777", "688866777"), { w: 25, extra: [line(20, 3, 20, 18, "w"), line(21, 3, 21, 18, "U"), poly([15, 2, 20, 4, 20, 9, 15, 11], "8"), poly([25, 2, 22, 4, 22, 9, 25, 11], "7"), vline(16, 4, 5, "9")] })
beast("dwarf", `
  .....777
  ...77888
  ..788899
  ..7YYYYY
  .4.tkttt
  44.ttttt
  4.qqqtSS
  ..qQqqqq
  .RqQQqRR
  77RqQQqq
  777RqQQq
  tt.RqqQQ
  tt.BRqqQ
  ...BBRqq
  ...yYYzz
  ...UUU.U
  ..uuuu..`.replace(/q/g, "Y").replace(/Q/g, "z").replace(/R/g, "y"), { w: 24, extra: [line(19, 4, 19, 16, "w"), line(20, 4, 20, 16, "U"), rect(16, 1, 8, 5, "8"), hline(16, 1, 8, "9"), hline(16, 5, 8, "6")] })
beast("vampire", `
  .....kkkk
  ....k555k
  ....55999
  ....59999
  R...9xq99
  RR..99999
  RR..9999k
  rRR..94R4
  rRRR..999
  rrRRRR.xx
  .rrRR5xxx
  .rrR55xqx
  .rrR555xx
  .rrR55555
  .rrR55555
  .rrrR5555
  .rrrR55.5
  ..rrR55..
  ..rrR55..
  ..rrr55..
  ...rkkk..`)
beast("giant", `
  ......7777
  .....77888
  ....778888
  ....78Zk88
  ....788888
  ....778777
  ...G778887
  ..77G77777
  .7888GG777
  7888887788
  7888787888
  788.788888
  788.778888
  788.778888
  788.777888
  888.G77777
  888.GG7777
  888.777777
  .8..788877
  ....7888..
  ....7888..
  ....7788..
  ....7788..
  ...78888..
  ...77777..`, { cut: 0.58 })
beast("oracle", `
  ....VVVVV
  ...VVxxxx
  ...VxxVVV
  ..VVxVttt
  ..VxxVttt
  ..VxxVZZZ
  ..VVxVttt
  ...VxVttS
  ...VVxVtt
  ..VVxxxVV
  .VVxxVxxx
  .VxxVVVxx
  .VxxVVttC
  .VVxVtCCC
  ..VVVttCC
  ...VxxVtt
  ...VxxxVV
  ..VVxxxVx
  ..VxxxxVx
  .VVxxxxVx
  .VVVVVVVV`, { extra: [circ(8, 13, 2, "C"), px(8, 12, "x"), px(9, 14, "c")] })
beast("reaper", `
  ......5555
  ....555666
  ...5566666
  ...5666kkk
  ..5566k444
  ..556kk4kk
  ..556kk4qk
  ..5566kk44
  ..55666k4k
  .555666kkk
  .556666666
  5566666666
  5566566666
  5566556666
  44.5566666
  4..5566666
  ...5566656
  ...5566656
  ..55666656
  ..55666556
  ..5.665.56
  ....5...5.`, { w: 28, h: 26, dx: 4, dy: 3, extra: [line(3, 1, 5, 25, "w", 1), line(4, 1, 6, 25, "U"), poly([3, 0, 14, 0, 19, 4, 20, 8, 14, 4, 4, 4], "8"), line(5, 0, 14, 0, "9"), line(15, 1, 19, 5, "9")] })
beast("titan", `
  ..........YYYYYY
  .........YYzzzzz
  ........YYzzzzzz
  ........Yyzzkkkk
  ........Yyzkkqqk
  ........YyzzkkkY
  ........YYyzzzYY
  .........YyzzzYz
  ...yYYYY..YYYyyy
  .yYYzzzYYy.yyyyy
  yYYzzZzzYYy77777
  yYzzZzzzzYy78888
  yYzzzzzzYYy78899
  yYYzzzzYYyy78899
  .yYYYYYYy.y78888
  .yyYYYyy..yy7777
  ..788887..yYyyyy
  ..788887..yYYYYY
  ..778877..yYYzzz
  ..yYYYYy..yyYYYY
  .yYYzzYYy.77yyyy
  .yYzzzzYy.777777
  .yYzzzzYy.yYYYyy
  .yYYzzYYy.yYzzYy
  ..yYYYYy..yYzzYy
  ..788878..yYzzYy
  ..77.777..yYzzYy
  ..........yyYYyy
  ..........77887.
  ..........77887.
  .........yYYYYYy
  ........yYYzzzYy
  ........yyyyyyyy`, { cut: 0.6 })
sprite("c_chuck", { w: 22, h: 25, outline: "k" }, stamp("_chuck", 1, 0), shade((x) => x > 14), rect(16, 12, 4, 2, "t"))
sprite("_chuck", { mx: true }, `
  ..UUUUUUUU
  .UUwwwwwww
  uUUUUUUUUU
  ...uUUUUUU
  ...uttkktt
  ...utktktt
  ...uttttts
  ...UwUUUUU
  ...UUwttss
  ....UwUUUU
  .....UUUww
  ..BBBBBxxx
  .BBcBBBBxx
  .BccBBBBBx
  tBc.BBBBBx
  tt..BBBBBx
  t...BBBBBB
  ....YYYYzz
  ....bbbbbb
  ....bBB...
  ....bBB...
  ....bBB...
  ....bBB...
  ...UUUw...`)
beast("gargoyle", `
  6.....7..
  66....77.
  676...777
  6776.7788
  677667kZ8
  667768888
  .67768878
  .6677788k
  ..6677889
  ..6677788
  .66788777
  .67888878
  .78877878
  .78867777
  778867777
  878877877
  888788888
  666666666
  677777777
  666666666`)
sprite("c_wisp", { w: 18, h: 22 }, (c) => {
  c.circ(8, 11, 8, "#4f93cf40"); c.circ(8, 11, 6, "#4f93cf80"); c.poly([8, 0, 13, 9, 13, 14, 9, 17, 5, 15, 3, 10], "c")
  c.poly([8, 4, 11, 10, 11, 14, 8, 16, 5, 13, 6, 9], "C"); c.circ(8, 12, 2, "x"); c.px(7, 11, "b"); c.px(9, 11, "b")
  c.px(2, 4, "C"); c.px(14, 3, "c"); c.px(4, 19, "c"); c.px(13, 19, "C"); c.px(8, 21, "c")
})
sprite("c_ooze", { w: 25, h: 17, outline: "k" }, (c) => {
  c.ellipse(12, 12, 11, 4, "G"); c.ellipse(11, 8, 8, 7, "h"); c.ellipse(10, 6, 6, 4, "H"); c.hline(6, 3, 3, "x"); c.px(5, 4, "x")
  c.rect(8, 8, 2, 3, "k"); c.rect(14, 8, 2, 3, "k"); c.px(8, 8, "x"); c.px(14, 8, "x")
  c.px(17, 11, "H"); c.px(4, 13, "H"); c.px(19, 13, "h"); c.hline(10, 13, 4, "k"); c.rect(12, 4, 2, 2, "3"); c.px(15, 5, "3")
})
beast("banshee", `
  ...9999xx
  ..99xxxxx
  .99xx999x
  .9xx99999
  99x9kk999
  9xx9kk999
  9xx99999k
  9xxx999kk
  9.xx999kk
  9.xxx99kk
  ..xxC9999
  9.xCCC99C
  .CxCCcCCC
  CCxcCCcCC
  99.CcCCcC
  ...CcCCcC
  ...CCcCCc
  ....CcCcC
  ....C.Cc.
  ......c.C`)
beast("golem", `
  .....CC...
  ....CxCC..
  ....CCccCC
  ...cccCCCC
  ...ccBxkCC
  ....cBCCCC
  C...ccccCC
  CC.cccccBB
  xCcCCCcBBc
  xCCCxCCcCC
  cCCCCCccCx
  ccCCcccCCx
  .ccc.cccCC
  .CCc.BcccC
  CCCc.BBccc
  CCcc..Bccc
  .cc..ccCCB
  ....cCCc..
  ....cCcc..
  ....cccB..
  ...cCCcB..`, { cut: 0.58 })
beast("thief", `
  ....5555
  ...55666
  ..556666
  ..566ttt
  ..56txkt
  ..56tttt
  ..565555
  ...56555
  ..665566
  .6665666
  .66.6666
  .66.6666
  .tt.wwwz
  ....6666
  ....66..
  ....55..
  ....55..
  ...uuu..`, { w: 21, extra: [circ(16, 12, 4, "Y"), circ(15, 11, 2, "z"), hline(14, 8, 5, "y"), px(17, 14, "Z")] })
beast("bandit", `
  ....RRRR
  ...RRQQQ
  ...RRRRR
  ...ttttt
  ..Rtxktt
  .R.ttttt
  ...tRRRR
  ....RRRR
  ..wwWWWW
  .wwWWwWW
  .ww.wWWw
  .tt.wwWW
  .tt.yYYz
  ....UUUU
  ....UU..
  ....UU..
  ....uu..
  ...uuu..`, { w: 23, extra: [line(15, 13, 21, 6, "9", 1), line(15, 14, 21, 7, "7", 1), line(14, 11, 17, 15, "Y")] })
beast("cultist", `
  .......P
  ......PP
  .....PPv
  ....PPvv
  ...pPvvv
  ...pPkkk
  ...pPkqk
  ...pPkkk
  ...pPPkk
  ..ppPPPP
  .pPPvPPz
  .pPvPPzZ
  pPvv.PPz
  pPv.ttPP
  .pPPPtPP
  ...pPPPP
  ...pPPvP
  ..ppPPvP
  ..pPPvvP
  ..pppppp`)

// The explorer: hood and cloak in verdigris, brass lantern in hand.
sprite("_hero_front", { mx: true }, `
  .....mmm
  ....mmMM
  ...NmmMM
  ...Nmttt
  ..NNttkt
  ..NNtttt
  ..NNtttt
  ...NNStt
  ...NmmzN
  ..NmmMmm
  .NNmmMmm
  .Nmm.Nmm
  .Nmt.www
  .Nmt.WWz
  ..NN.www
  ...N.UU.
  ...N.UU.
  .....UU.
  ....uuu.`)
sprite("_hero_back", { mx: true }, `
  .....mmm
  ....mmMM
  ...NmmMM
  ...NmmMM
  ..NNmmmm
  ..NNmmmm
  ..NNNmmm
  ...NNNmm
  ...Nmmmm
  ..NmmMmm
  .NNmmMmN
  .NmmMmmN
  .NmmMmmN
  .NmmmmmN
  .NNmmmNN
  ..NNNNNN
  ...N.UU.
  .....UU.
  ....uuu.`)
const lantern = [vline(17, 10, 2, "Y"), rect(16, 12, 4, 5, "Y"), rect(17, 13, 2, 3, "Z"), hline(16, 12, 4, "y"), hline(16, 17, 4, "y")]
sprite("hero_front", { w: 21, h: 19, outline: "k" }, stamp("_hero_front", 1, 0), shade((x) => x > 11), rect(14, 11, 3, 2, "t"), ...lantern)
sprite("hero_back", { w: 21, h: 19, outline: "k" }, stamp("_hero_back", 1, 0), shade((x) => x > 11), ...lantern)
sprite("hero_fallen", { w: 24, h: 11, outline: "k" }, (c) => {
  c.ellipse(9, 6, 8, 3, "N"); c.ellipse(8, 5, 6, 2, "m"); c.circ(16, 5, 3, "N"); c.circ(16, 5, 2, "t"); c.rect(1, 7, 4, 2, "U")
  c.rect(20, 6, 3, 4, "y"); c.px(21, 7, "Y")
})

// The isometric floor has more room, so the explorer is drawn a quarter larger there.
sprite("_hero_tall_front", { mx: true }, `
  ......mmmm
  .....mmMMM
  ....NmmMMM
  ...NNmmMMM
  ...NNmtttt
  ...NNttttt
  ..NNNttktt
  ..NNNttktt
  ..NNNttttt
  ...NNNSStt
  ....NNmmzN
  ...NmmMMmm
  ..NmmMMmmm
  .NNmmMMmmm
  .NmmNMMmmm
  .NmmN.mmmm
  .NmmN.wwww
  .NttN.WWWz
  ..tt..wwww
  ..NNN.wwww
  ...NN.UUU.
  ....N.UUU.
  ......UUU.
  .....uuuu.`)
sprite("_hero_tall_back", { mx: true }, `
  ......mmmm
  .....mmMMM
  ....NmmMMM
  ...NNmmMMM
  ...NNmmMMM
  ...NNmmmmm
  ..NNNmmmmm
  ..NNNmmmmm
  ..NNNNmmmm
  ...NNNNmmm
  ....NNNNmm
  ...NmmMMmm
  ..NmmMMmmm
  .NNmmMMmmN
  .NmmMMmmmN
  .NmmMMmmmN
  .NmmMMmmmN
  .NmmMmmmmN
  .NmmmmmmNN
  .NNNmmmNNN
  ..NNNNNNNN
  ....N.UUU.
  ......UUU.
  .....uuuu.`)
const tallLantern = [vline(22, 12, 3, "Y"), rect(20, 15, 5, 6, "Y"), rect(21, 16, 3, 4, "Z"), hline(20, 15, 5, "y"), hline(20, 20, 5, "y")]
sprite("hero_tall_front", { w: 26, h: 24, outline: "k" }, stamp("_hero_tall_front", 1, 0), shade((x) => x > 14), rect(18, 13, 4, 2, "t"), ...tallLantern)
sprite("hero_tall_back", { w: 26, h: 24, outline: "k" }, stamp("_hero_tall_back", 1, 0), shade((x) => x > 14), ...tallLantern)
sprite("hero_tall_fallen", { w: 30, h: 13, outline: "k" }, (c) => {
  c.ellipse(11, 7, 10, 4, "N"); c.ellipse(10, 6, 8, 3, "m"); c.circ(20, 6, 4, "N"); c.circ(20, 6, 3, "t"); c.rect(1, 9, 5, 2, "U")
  c.rect(25, 7, 4, 5, "y"); c.rect(26, 8, 2, 2, "Y")
})
sprite("bones", { w: 14, h: 8, outline: "k" }, circ(4, 3, 2, "3"), px(3, 3, "k"), px(5, 3, "k"), line(7, 6, 12, 3, "4"), line(8, 3, 12, 6, "2"))
