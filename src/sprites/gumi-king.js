// グミキング (1 面のボス) と、そのしぶき・ビリビリの柵・ごほうびコインの絵。
// 本体は元のポポランドのグミの絵 (src/sprites/gumi.js と同じ形) を 2 倍にして、かんむりを乗せたもの。
// 怒るほど色が変わる: _0 みどり → _1 オレンジ → _2 あか。絵は左向き (右へ動くときは自動で反転)。
// 持ち主: 見た目係 (roles/artist.md)
(() => {
  "use strict";

  // 元のグミ (16x16)。2 = 体、3 = つや、4 = 白目、5 = 黒目、1 = ふち
  const GUMI = {
    walk1: [
      "................",
      "................",
      "......1111......",
      "....11222211....",
      "...1233222221...",
      "..123222222221..",
      "..122442244221..",
      ".12224522452221.",
      ".12224522452221.",
      ".12222222222221.",
      ".12222111122221.",
      ".12222222222221.",
      "..122222222221..",
      "..112222222211..",
      "...11......11...",
      "................",
    ],
    walk2: [
      "................",
      "................",
      "................",
      "......1111......",
      "....11222211....",
      "...1233222221...",
      "..123222222221..",
      ".12224422442221.",
      ".12224522452221.",
      ".12222222222221.",
      ".12222111122221.",
      ".12222222222221.",
      "..122222222221..",
      "..121111111121..",
      ".11..........11.",
      "................",
    ],
  };

  const CROWN = [
    ".1...11...1.",
    "1y1.1yy1.1y1",
    "1yy1yyyy1yy1",
    "1yyyyyyyyyy1",
    "1yryyybyyry1",
    "1YYYYYYYYYY1",
    "111111111111",
  ];

  const W = 32;
  const H = 32;
  const blank = () => Array.from({ length: H }, () => Array(W).fill("."));
  const toRows = (g) => g.map((r) => r.join(""));

  // 16x16 を 2 倍にして、下に 2 行ずらす (足が絵の下のふちに来るように)
  function big(rows16) {
    const g = blank();
    rows16.forEach((r, y) => [...r].forEach((ch, x) => {
      for (let dy = 0; dy < 2; dy++) for (let dx = 0; dx < 2; dx++) {
        const yy = y * 2 + dy + 2;
        if (yy < H) g[yy][x * 2 + dx] = ch;
      }
    }));
    return g;
  }
  function topOf(g) {
    for (let y = 0; y < H; y++) if (g[y].some((c) => c !== ".")) return y;
    return 0;
  }
  function crown(g) {
    const top = Math.max(0, topOf(g) - 6);
    CROWN.forEach((r, y) => [...r].forEach((ch, x) => { if (ch !== ".") g[top + y][10 + x] = ch; }));
    return g;
  }
  // 縦につぶす (力をためる姿): 体の行を 4 行に 1 行ぬいて、足もとにそろえる
  function squash(g) {
    const top = topOf(g);
    const body = g.slice(top).filter((_, i) => i % 4 !== 1);
    const out = blank();
    body.forEach((r, i) => { out[H - body.length + i] = r.slice(); });
    return out;
  }
  const put = (g, pts, ch) => pts.forEach(([x, y]) => { if (g[y] && g[y][x] !== undefined) g[y][x] = ch; });
  // 目を閉じる (つかれた姿): 白目と黒目を体の色にして、まん中に横線
  function closeEyes(g) {
    const ey = eyeRow(g);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (g[y][x] === "4" || g[y][x] === "5") g[y][x] = "2";
    if (ey >= 0) for (const x of EYE_COLS) g[ey + 3][x] = "1";
    return g;
  }
  function eyeRow(g) {
    return g.findIndex((r) => r.includes("4"));
  }
  // 怒りまゆげ (目の少し上に、内側が下がった線)
  function brows(g) {
    const ey = eyeRow(g);
    if (ey < 2) return g;
    const xs = [];
    g[ey].forEach((c, x) => { if (c === "4") xs.push(x); });
    const l = Math.min(...xs);
    const r = Math.max(...xs);
    put(g, [[l - 1, ey - 3], [l, ey - 3], [l + 1, ey - 2], [l + 2, ey - 2], [l + 3, ey - 1]], "1");
    put(g, [[r + 1, ey - 3], [r, ey - 3], [r - 1, ey - 2], [r - 2, ey - 2], [r - 3, ey - 1]], "1");
    return g;
  }
  // 口 = 体の中で、ふち (1) が 8 つならぶ所
  function mouthAt(g) {
    for (let y = topOf(g) + 8; y < H - 4; y++) {
      const i = g[y].join("").indexOf("2111111112");
      if (i >= 0) return { y, l: i + 1, r: i + 8 };
    }
    return null;
  }
  function openMouth(g) {
    const m = mouthAt(g);
    if (!m) return g;
    for (let y = m.y; y <= m.y + 4; y++) for (let x = m.l - 1; x <= m.r + 1; x++) g[y][x] = "1";
    for (let y = m.y + 1; y <= m.y + 3; y++) for (let x = m.l + 1; x <= m.r - 1; x++) g[y][x] = y === m.y + 3 ? "r" : "R";
    return g;
  }
  function sweat(g) {
    const ey = eyeRow(g) < 0 ? topOf(g) + 10 : eyeRow(g);
    put(g, [[28, ey - 4], [27, ey - 3], [28, ey - 3], [29, ey - 3], [27, ey - 2], [28, ey - 2], [29, ey - 2], [28, ey - 1]], "s");
    return g;
  }
  // 2 倍にした絵の目の列 (walk1/walk2 共通)
  const EYE_COLS = [10, 11, 12, 13, 18, 19, 20, 21];

  const MOODS = [["2", "3"], ["6", "7"], ["8", "9"]];
  function recolor(g, mood) {
    const [b, h] = MOODS[mood];
    return g.map((r) => r.map((c) => (c === "2" ? b : c === "3" ? h : c)));
  }
  function white(g) {
    return g.map((r) => r.map((c) => (c === "." || c === "1" || c === "y" || c === "Y" ? c : c === "r" || c === "b" || c === "R" || c === "5" ? c : "w")));
  }
  const copy = (g) => g.map((r) => r.slice());

  const base = {
    walk1: () => crown(big(GUMI.walk1)),
    walk2: () => crown(big(GUMI.walk2)),
    jump: () => crown(big(GUMI.walk1)),
    crouch: () => squash(crown(big(GUMI.walk2))),
    roar: () => openMouth(crown(big(GUMI.walk1))),
    tired1: () => sweat(closeEyes(crown(big(GUMI.walk2)))),
    tired2: () => closeEyes(crown(big(GUMI.walk1))),
  };

  const frames = {};
  for (const [name, make] of Object.entries(base)) {
    for (let mood = 0; mood < 3; mood++) {
      let g = make();
      if (mood > 0 && name !== "tired1" && name !== "tired2") g = brows(g);
      frames[`${name}_${mood}`] = toRows(recolor(g, mood));
    }
  }
  frames.hurt = toRows(white(brows(crown(big(GUMI.walk1)))));
  // やられた: 目が × になって、さかさまになる
  {
    const g = openMouth(crown(big(GUMI.walk1)));
    const ey = eyeRow(g);
    for (let y = ey; y <= ey + 5; y++) for (const x of EYE_COLS) g[y][x] = "2";
    const X = [[0, 0], [3, 0], [1, 1], [2, 1], [1, 2], [2, 2], [0, 3], [3, 3]];
    for (const ox of [10, 18]) put(g, X.map(([x, y]) => [ox + x, ey + 1 + y]), "1");
    frames.dead = toRows(recolor(g, 2).slice().reverse());
  }

  window.Popo.registerSprite("gumi-king", {
    size: [W, H],
    palette: {
      "1": "#18141c", "2": "#2fc0a8", "3": "#a8fff0", "4": "#ffffff", "5": "#18141c",
      "6": "#f09a30", "7": "#ffe0a0", "8": "#e8403a", "9": "#ffb0a0",
      y: "#ffd23a", Y: "#c08a10", r: "#e8403a", R: "#7a1020", b: "#5cb8ff", w: "#ffffff", s: "#8ad0ff",
    },
    frames,
  });

  // しぶき: グミキングが着地すると、地面をすべってくるグミのかけら
  window.Popo.registerSprite("gumi-king-wave", {
    size: [16, 16],
    palette: { "1": "#18141c", "2": "#2fc0a8", "3": "#a8fff0", "4": "#ffffff" },
    frames: {
      a: [
        "................",
        "................",
        "................",
        "................",
        "................",
        "................",
        "................",
        "......11........",
        "....11331.......",
        "...1233221......",
        "..12322222111...",
        ".1222222222221..",
        "1222222222222221",
        "1222222222222221",
        ".11111111111111.",
        "................",
      ],
      b: [
        "................",
        "................",
        "................",
        "................",
        "................",
        "................",
        "................",
        "................",
        ".....111........",
        "...11331111.....",
        "..123322222111..",
        ".12222222222221.",
        "1222222222222221",
        "1222222222222221",
        ".11111111111111.",
        "................",
      ],
    },
  });

  // ビリビリの柵: グミキングがいる間、出口をふさいでいる (鉄の棒 2 本のあいだに電気がはしる)
  const ZIG = ["...y..", "....y.", ".....y", "....y.", "...y..", "..y...", ".y....", "..y..."];
  const bars = (shift) => Array.from({ length: 32 }, (_, y) => {
    if (y < 2 || y > 29) return "..111111111111..";
    const z = ZIG[(y + shift) % ZIG.length];
    const glow = (y + shift) % 4 === 0;
    const mid = [...z].map((c) => (c === "y" ? (glow ? "W" : "y") : glow ? "Y" : "k")).join("");
    return `..1gG${mid}Gg1..`;
  });
  window.Popo.registerSprite("gumi-king-gate", {
    size: [16, 32],
    palette: { "1": "#18141c", k: "#2a1a48", g: "#8a8aa0", G: "#d8d8e8", y: "#ffe94a", Y: "#fff6a0", W: "#ffffff" },
    frames: { on1: bars(0), on2: bars(3) },
  });

  // ごほうびコイン: たおすと飛び出す
  window.Popo.registerSprite("gumi-king-coin", {
    size: [16, 16],
    palette: { "1": "#c08a10", "2": "#ffd23a", "3": "#fff4b0" },
    frames: {
      c1: [
        "................",
        "................",
        ".....111111.....",
        "....11222211....",
        "....12232221....",
        "....12232221....",
        "....12232221....",
        "....12232221....",
        "....12222221....",
        "....12222221....",
        "....12222221....",
        "....12222221....",
        "....11222211....",
        ".....111111.....",
        "................",
        "................",
      ],
      c2: [
        "................",
        "................",
        "......1111......",
        "......1221......",
        "......1231......",
        "......1231......",
        "......1231......",
        "......1221......",
        "......1221......",
        "......1221......",
        "......1221......",
        "......1221......",
        "......1221......",
        "......1111......",
        "................",
        "................",
      ],
      c3: [
        "................",
        "................",
        ".......11.......",
        ".......11.......",
        ".......11.......",
        ".......11.......",
        ".......11.......",
        ".......11.......",
        ".......11.......",
        ".......11.......",
        ".......11.......",
        ".......11.......",
        ".......11.......",
        ".......11.......",
        "................",
        "................",
      ],
      blank: Array.from({ length: 16 }, () => "................"),
    },
  });
})();
