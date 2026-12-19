// ステージデータ。ビルダー関数でタイルや敵を配置する (座標はタイル単位, 縦は 0〜13 行)
(() => {
  "use strict";

  const { T } = window.PopoArt;
  const ROWS = 14;

  const ROW_CHARS = {
    "?": T.QCOIN, P: T.QPOWER, S: T.QSTAR, B: T.BRICK, b: T.MULTI, X: T.HARD,
    o: T.COIN, "=": T.CLOUD, "^": T.SPIKE, "~": T.LAVA, U: T.USED,
  };

  function builder(width) {
    const tiles = new Uint8Array(width * ROWS);
    const entities = [];
    const deco = [];
    const b = {
      width,
      tiles,
      entities,
      deco,
      start: { x: 3, y: 10 },
      set(x, y, t) {
        if (x >= 0 && x < width && y >= 0 && y < ROWS) tiles[y * width + x] = t;
      },
      fill(x0, y0, x1, y1, t) {
        for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) b.set(x, y, t);
      },
      ground(x0, x1, top = 12) { b.fill(x0, top, x1, ROWS - 1, T.GROUND); },
      row(x, y, str) {
        [...str].forEach((ch, i) => { if (ROW_CHARS[ch] !== undefined) b.set(x + i, y, ROW_CHARS[ch]); });
      },
      coins(x, y, n) { for (let i = 0; i < n; i++) b.set(x + i, y, T.COIN); },
      clouds(x, y, n) { for (let i = 0; i < n; i++) b.set(x + i, y, T.CLOUD); },
      spikes(x, y, n) { for (let i = 0; i < n; i++) b.set(x + i, y, T.SPIKE); },
      lava(x0, x1) {
        b.fill(x0, 12, x1, ROWS - 1, T.LAVA);
      },
      pipe(x, top, bottom = 11) {
        b.set(x, top, T.PIPE_TL);
        b.set(x + 1, top, T.PIPE_TR);
        for (let y = top + 1; y <= bottom; y++) { b.set(x, y, T.PIPE_L); b.set(x + 1, y, T.PIPE_R); }
      },
      // 階段: dir=+1 で右上がり, -1 で右下がり
      stairs(x, n, dir, base = 11) {
        for (let i = 0; i < n; i++) {
          const h = dir > 0 ? i + 1 : n - i;
          b.fill(x + i, base - h + 1, x + i, base, T.HARD);
        }
      },
      enemy(type, x, y = 11) { entities.push({ kind: "enemy", type, x, y }); },
      // ニセブロック: レンガのふり。近づくと目をあけて逃げる。下からたたくと倒せる
      nise(x, y) { entities.push({ kind: "nise", x, y }); },
      // ポチッとスイッチ (mode: "time" = 6 秒、"dash" = うしろから消える橋) と、それで動く ブロック
      pochi(x, y, mode) { entities.push({ kind: "pochi", x, y, mode }); },
      pblock(x, y, type) { entities.push({ kind: "pblock", x, y, type }); },
      lift(x, y, w, axis, range, speed = 40) { entities.push({ kind: "lift", x, y, w, axis, range, speed }); },
      checkpoint(x, y = 10) { deco.push({ kind: "checkpoint", x, y }); },
      sign(x, y, dir) { deco.push({ kind: "sign", x, y, dir }); },
      // ボス部屋: x0 から画面 1 枚分 (24 マス)。右の壁はボスを倒すと開く
      bossArena(x0, boss) {
        b.arena = { x0, x1: x0 + 23, boss };
        b.fill(x0 + 23, 2, x0 + 23, 11, T.HARD);
      },
      goal(x) {
        b.goalX = x;
        b.set(x, 11, T.HARD);
      },
      // 文字の地図でまとめて置く (ポポランドII の試作と同じ文字)。
      //   # 地面  ? はてな(コイン)  B レンガ  X かたい  o コイン  = くも  ^ トゲ
      //   P ポポのスタート  C 中間フラッグ  G ゴール  g グミ  t トゲ(敵)  k カラ  p パタ  N ニセブロック
      map(lines) {
        const ENEMY = { g: "gumi", t: "toge", k: "kara", p: "pata" };
        lines.forEach((line, y) => {
          [...line].forEach((ch, x) => {
            if (ch === "#") b.set(x, y, T.GROUND);
            else if (ch === "P") b.start = { x, y: y - 1 };
            else if (ch === "C") b.checkpoint(x, y - 1);
            else if (ch === "G") b.goal(x);
            else if (ch === "N") b.nise(x, y);
            else if (ENEMY[ch]) b.enemy(ENEMY[ch], x, y);
            else if (ROW_CHARS[ch] !== undefined) b.set(x, y, ROW_CHARS[ch]);
          });
        });
      },
    };
    return b;
  }

  // ------------------------------------------------------------ 1-1 ポポの丘 (ポポランドII の配置)
  // ブロックと敵の並びは II の試作 stage-01「ポポのおか ふたたび」から。
  // コインの並びがジャンプの道しるべ。くもの足場とトゲで少しだけドキッとさせる。
  // 右はしの 8 列はゴールのあとのお城のための地面 (試作より長い)
  function level1(b) {
    b.map([
      "........................................................................................................................",
      "........................................................................................................................",
      "........................................................................................................................",
      "........................................................................................................................",
      "................................................................o.o.....................................................",
      "....................................................................................oo..................................",
      ".................................................ooo....................................................................",
      "..................................ooo...................................................................................",
      "........?..B?B?N.........oooo..................................B??B...........?....X...X................................",
      ".....ooo........................XXXXXX...........===..................ooo.........XX...XX..........ooo..................",
      "......................X..........................................................XXX...XXX..............................",
      "...P...............g..X...............t....C..............g..g.........^^...t...XXXX...XXXX.....g.......G...............",
      "##########################..####################.....################################..#################################",
      "##########################..####################.....################################..#################################",
    ]);
  }

  // ------------------------------------------------------------ 1 作目の 1-1 (いまは使っていない。もどすときは DEFS で build: level1Classic)
  function level1Classic(b) {
    b.start = { x: 3, y: 10 };
    b.ground(0, 69);
    b.row(16, 8, "?");
    b.row(20, 8, "B?BPB");
    b.row(22, 4, "?");
    b.enemy("gumi", 24);
    b.pipe(29, 10);
    b.coins(32, 7, 3);
    b.pipe(38, 9);
    b.enemy("gumi", 42);
    b.pipe(47, 8);
    b.enemy("gumi", 51);
    b.enemy("gumi", 53);
    b.pipe(57, 8);
    b.row(63, 8, "?");
    // 穴 70-71
    b.ground(72, 86);
    b.row(76, 8, "BPB");
    b.row(79, 4, "BBBBBBBB");
    b.enemy("gumi", 80, 3);
    b.enemy("gumi", 82, 3);
    // 穴 87-89
    b.ground(90, 152);
    b.row(91, 4, "BBB?");
    b.row(94, 8, "b");
    b.checkpoint(97);
    b.enemy("kara", 101);
    b.row(103, 8, "BS");
    b.row(108, 8, "?");
    b.row(111, 8, "?");
    b.row(111, 4, "P");
    b.row(114, 8, "?");
    b.enemy("gumi", 110);
    b.enemy("gumi", 112);
    b.row(120, 8, "B");
    b.row(123, 4, "BBB");
    b.enemy("gumi", 117);
    b.enemy("gumi", 119);
    b.row(128, 4, "B??B");
    b.row(129, 8, "BB");
    b.enemy("kara", 131);
    b.stairs(135, 4, 1);
    b.stairs(141, 4, -1);
    b.stairs(147, 4, 1);
    b.fill(151, 8, 152, 11, b.T_HARD);
    // 穴 153-154
    b.ground(155, 214);
    b.stairs(155, 4, -1);
    b.pipe(164, 10);
    b.row(169, 8, "BB?B");
    b.enemy("gumi", 173);
    b.enemy("gumi", 175);
    b.pipe(180, 10);
    b.stairs(183, 8, 1);
    b.fill(191, 4, 191, 11, b.T_HARD);
    b.goal(200);
  }

  // ------------------------------------------------------------ 1-2 クリスタル洞窟
  function level2(b) {
    b.start = { x: 2, y: 10 };
    b.fill(0, 0, b.width - 1, 1, b.T_GROUND);
    b.ground(0, 40);
    b.row(9, 8, "P??");
    b.enemy("gumi", 15);
    b.fill(18, 9, 19, 11, b.T_GROUND);
    b.enemy("kara", 24);
    b.fill(26, 2, 30, 7, b.T_GROUND);
    b.row(26, 8, "BBBBB");
    b.coins(26, 11, 5);
    b.spikes(35, 11, 3);
    // 穴 41-43
    b.ground(44, 80);
    b.row(46, 8, "b");
    b.enemy("pata", 50, 7);
    b.sign(51, 11, "down");
    // しゃがみトンネル
    b.fill(54, 2, 59, 10, b.T_GROUND);
    b.coins(54, 11, 6);
    b.enemy("pata", 62, 6);
    b.enemy("toge", 66);
    b.row(67, 8, "?B?");
    b.enemy("toge", 72);
    b.checkpoint(77);
    // 穴 81-88 を横移動リフトで渡る
    b.lift(81, 9, 3, "x", 5, 45);
    b.ground(89, 132);
    b.fill(92, 10, 93, 11, b.T_GROUND);
    b.fill(96, 8, 97, 11, b.T_GROUND);
    b.coins(96, 6, 2);
    b.fill(100, 7, 101, 11, b.T_GROUND);
    b.coins(100, 4, 2);
    b.enemy("pata", 106, 6);
    b.enemy("kara", 109);
    b.row(112, 8, "BSB");
    b.enemy("gumi", 115);
    b.enemy("gumi", 117);
    b.row(117, 7, "BB?B");
    b.enemy("gumi", 119, 6);
    // トゲの上はレンガの橋を渡る
    b.spikes(124, 11, 5);
    b.row(123, 8, "BBBBBBB");
    // 穴 133-135
    b.ground(136, 185);
    b.enemy("pata", 141, 5);
    b.enemy("pata", 147, 8);
    b.pipe(151, 9);
    b.enemy("toge", 156);
    b.stairs(160, 4, 1);
    b.fill(164, 8, 165, 11, b.T_HARD);
    b.goal(174);
  }

  // ------------------------------------------------------------ 1-3 くものうえ
  function level3(b) {
    b.start = { x: 3, y: 10 };
    b.ground(0, 14);
    b.clouds(16, 10, 4);
    b.clouds(22, 8, 4);
    b.coins(22, 6, 4);
    b.ground(28, 36);
    b.row(30, 8, "?P?");
    b.enemy("gumi", 34);
    b.lift(38, 10, 3, "y", 4, 35);
    b.clouds(43, 6, 5);
    b.enemy("kara", 46, 5);
    b.clouds(50, 9, 3);
    b.coins(50, 7, 3);
    b.clouds(55, 7, 3);
    b.enemy("pata", 58, 4);
    b.clouds(60, 9, 3);
    b.ground(65, 80);
    b.row(68, 8, "B?B?B");
    b.enemy("gumi", 72);
    b.enemy("gumi", 74);
    b.checkpoint(78);
    b.lift(82, 9, 3, "x", 6, 45);
    b.ground(93, 98);
    b.clouds(100, 9, 3);
    b.coins(100, 7, 3);
    b.lift(105, 10, 3, "y", 5, 35);
    b.clouds(110, 5, 6);
    b.coins(110, 3, 6);
    b.clouds(118, 9, 4);
    b.enemy("pata", 121, 6);
    b.ground(124, 150);
    b.row(128, 8, "BSB");
    b.enemy("toge", 133);
    b.enemy("kara", 139);
    b.stairs(142, 4, 1);
    b.fill(146, 8, 150, 11, b.T_HARD);
    // 穴 151-153
    b.ground(154, 178);
    b.enemy("gumi", 158);
    b.goal(166);
  }

  // ------------------------------------------------------------ 1-4 毒沼
  function levelSwamp(b) {
    b.start = { x: 3, y: 10 };
    b.ground(0, 22);
    b.row(10, 8, "?B?");
    b.enemy("gumi", 16);
    b.lava(23, 26); // 毒の沼
    b.ground(27, 40);
    b.ground(31, 33, 10);
    b.row(36, 8, "BPB");
    b.enemy("kara", 38);
    b.lava(41, 47);
    b.ground(44, 44, 10);
    b.ground(48, 70);
    b.enemy("toge", 53);
    b.pipe(56, 9);
    b.enemy("gumi", 61);
    b.enemy("gumi", 63);
    b.row(64, 8, "?b?");
    b.lava(71, 80);
    b.lift(72, 9, 3, "x", 5, 40);
    b.ground(81, 110);
    b.checkpoint(83);
    b.enemy("pata", 90, 6);
    b.row(92, 8, "BSB");
    b.spikes(97, 11, 2);
    b.enemy("kara", 101);
    b.enemy("toge", 106);
    b.lava(111, 124);
    b.ground(114, 115, 9);
    b.ground(119, 120, 8);
    b.coins(119, 6, 2);
    b.enemy("pata", 117, 5);
    b.ground(125, 153);
    b.row(128, 8, "?P?");
    b.enemy("gumi", 133);
    b.enemy("gumi", 135);
    b.enemy("gumi", 137);
    b.pipe(141, 10);
    b.enemy("toge", 146);
    b.stairs(150, 4, 1);
    b.lava(154, 159);
    b.ground(160, 191);
    b.stairs(162, 6, 1);
    b.fill(168, 6, 168, 11, b.T_HARD);
    b.goal(176);
  }

  // ------------------------------------------------------------ 1-5 溶岩城
  function level4(b) {
    b.start = { x: 2, y: 10 };
    b.fill(0, 0, b.width - 1, 1, b.T_HARD);
    b.ground(0, 16);
    b.lava(17, 19);
    b.ground(20, 30);
    b.row(22, 8, "?P?");
    b.enemy("toge", 27);
    b.ground(31, 33, 9);
    b.lava(34, 36);
    b.ground(37, 37);
    b.ground(38, 55);
    b.enemy("kara", 42);
    b.fill(45, 2, 52, 6, b.T_HARD);
    b.enemy("gumi", 47);
    b.enemy("gumi", 49);
    b.lava(56, 64);
    b.lift(56, 10, 3, "x", 5, 40);
    b.ground(65, 92);
    b.checkpoint(67);
    b.row(71, 8, "BBSBB");
    b.enemy("toge", 76);
    b.enemy("toge", 79);
    b.enemy("kara", 86);
    b.lava(93, 103);
    b.ground(95, 96, 9);
    b.ground(100, 101, 8);
    b.coins(100, 6, 2);
    b.ground(104, 142);
    b.enemy("pata", 112, 6);
    b.row(114, 8, "?b?");
    b.enemy("gumi", 116);
    b.enemy("gumi", 118);
    b.enemy("gumi", 120);
    b.spikes(126, 11, 3);
    b.enemy("kara", 133);
    b.enemy("toge", 138);
    b.lava(143, 152);
    b.lift(143, 9, 3, "x", 6, 45);
    b.ground(153, 215);
    b.stairs(157, 5, 1);
    b.fill(162, 7, 164, 11, b.T_HARD);
    // ボス部屋: キングメテオ
    b.bossArena(168, "kingMeteo");
    b.fill(172, 8, 174, 8, b.T_HARD);
    b.fill(185, 8, 187, 8, b.T_HARD);
    b.goal(198);
  }

  // ------------------------------------------------------------ ポチッと はしれ! (ポポランドII の試作 stage-02-pochi)
  // スイッチをふむと 6 秒だけ 橋が出て、かべが開く。のこり 3・2・1 の数字に追われて走りぬける。
  // 後半は「はしれスイッチ」: ふんだ所から うしろの橋が 消えていく。
  //   s = ポチッとスイッチ  d = はしれスイッチ  y = スイッチで出る ゆか  k = スイッチで消える かべ
  //   ブロックは「左にあって いちばん近い スイッチ」で動く
  function levelPochi(b) {
    const lines = [
      "................................................................................................................................................................................................",
      "................................................................................................................................................................................................",
      "................................................................................................................................................................................................",
      "....................................................kk.........................................................................................kk...............................................",
      "....................................................kk.........................................................................................kk...............................................",
      "....................................................kk.........................................................................................kk...............................................",
      "....................................................kk.........................................................................................kk...............................................",
      ".................ooo................................kk.........................................................................................kk...............................................",
      "......???........yyy................................kk.........................................................................................kk...............................................",
      "................y...................................kk..........................oooooooooooo...................................................kk...............................................",
      "...............y...................oooo.............kk...oooo.................................................o.o.o.o.o.o.o.o.o................kk..............o.o.o.o.o.o.o.o..................",
      "...P......s...y.............s.................s.....kk.............C..s.........................C.......d..........................C......s....kk.......d.........................G.............",
      "#################################yyyyyyyy###############yyyyyy################yyyyyyyyyyyyyyyy##############yyyyyyyyyyyyyyyyyyyy##################yyyyy######yyyyyyyyyyyyyyyyyy#################",
      "#################################........###############......################^^^^^^^^^^^^^^^^##############....................##################.....######..................#################",
    ];
    const rest = lines.map((line, y) => [...line].map((ch, x) => {
      if (ch === "s" || ch === "d") { b.pochi(x, y, ch === "s" ? "time" : "dash"); return "."; }
      if (ch === "y" || ch === "k") { b.pblock(x, y, ch === "y" ? "yuka" : "kabe"); return "."; }
      return ch;
    }).join(""));
    b.map(rest);
  }

  // ------------------------------------------------------------ ひみつの池 (かくしステージ)
  // ワールドマップの 池の橋の上で ↓ を押すと とびこめる。水の中なので、A で何回でも およげる。
  // コインがいっぱいの ごほうびステージ。まん中の 宝のへやには コインで ポポの顔
  function levelPond(b) {
    b.map([
      "..........................XXXXXXXXXXXXXXX.........................................................................................",
      ".................?........XXXXXXXXXXXXXXX.........................................................................................",
      "..........................XXXXXXXXXXXXXXX..............................p............ooooo.........................................",
      ".....................XX...XXXXXXXXXXXXXXX..........................................o.....o........................................",
      "..................o..XX...XXXXXXXXXXXXXXX.........p...............................o..ooo..o..................b....................",
      "..................oo.XX............................................oooooooooo.....o.o.o.o.o.......................................",
      "...............XX.o..XX.....................?B?B..................................o..ooo..o.......................................",
      ".........oo....XX.oo.XX....o.o.o.o.o.o.o...........................................o.....o........................................",
      "........o..o...XX.o..XX..........g.....................p............................ooooo..................XXXX...................",
      ".......o....o..XX.oo.XX...XXXXXXXXXXXXXXX.............................................?...................XXXXX...................",
      "...............XX....XX...XXXXXXXXXXXXXXX.......................................XXXXXXXXXXXXX............XXXXXX...................",
      "...P...........XX....XX...XXXXXXXXXXXXXXX.......g........C..........^^^^^^^^....XXXXXXXXXXXXX..g....g...XXXXXXX.......G...........",
      "##############################################################.....###############################################################",
      "##############################################################.....###############################################################",
    ]);
    b.row(45, 6, "P"); // はてなブロックの 1 つは パワーアップ
  }

  // ワールド 1 は ポポランドII の 新しいステージに 入れかえていくところ。
  // まだ 作っていない所は、1 作目の ステージを 仮に 置いている (くものうえ は いったん お休み)
  const DEFS = [
    { name: "1-1", title: "POPO HILLS", theme: "grass", width: 120, time: 400, music: "hill2", build: level1 },
    { name: "1-2", title: "POCHI RUN", theme: "grass", width: 192, time: 300, music: "grass", build: levelPochi },
    { name: "1-3", title: "CRYSTAL CAVE", theme: "cave", width: 188, time: 400, music: "cave", build: level2 },
    { name: "1-4", title: "POISON SWAMP", theme: "swamp", width: 192, time: 400, music: "swamp", build: levelSwamp },
    { name: "1-5", title: "LAVA CASTLE", theme: "castle", width: 216, time: 400, music: "castle", build: level4 },
    // UFO に乗ってシューティング (中身は js/shooter.js)。最後はメカキングメテオ
    { name: "1-6", title: "UFO ATTACK", theme: "space", kind: "shooter", width: 24, time: 0, music: "space", build: (b) => { b.start = { x: 11, y: 10 }; } },
    // ここから下は マップの点に ならない かくしステージ
    { name: "1-?", title: "SECRET POND", theme: "pond", width: 130, time: 300, music: "pond", swim: true, secret: true, build: levelPond },
  ];
  const MAIN = DEFS.filter((d) => !d.secret).length; // ふつうの ステージの数
  const SECRET_POND = DEFS.findIndex((d) => d.name === "1-?");

  function buildLevel(index) {
    const def = DEFS[index];
    const b = builder(def.width);
    b.T_GROUND = T.GROUND;
    b.T_HARD = T.HARD;
    def.build(b);
    return {
      index,
      name: def.name,
      title: def.title,
      kind: def.kind || "platform",
      theme: def.theme,
      music: def.music,
      time: def.time,
      cols: def.width,
      rows: ROWS,
      tiles: b.tiles,
      entities: b.entities,
      deco: b.deco,
      start: b.start,
      goalX: b.goalX,
      arena: b.arena || null,
      last: index === MAIN - 1,
      swim: !!def.swim,
      secret: !!def.secret,
    };
  }

  window.PopoLevels = {
    count: MAIN, build: buildLevel, ROWS, SECRET_POND,
    info: DEFS.filter((d) => !d.secret).map((d) => ({ name: d.name, title: d.title })),
    secretInfo: { name: DEFS[SECRET_POND].name, title: DEFS[SECRET_POND].title },
  };
})();
