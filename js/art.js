// ドット絵アセット: タイル・敵・アイテム・背景・フォントをすべてコードで 8bit 風に生成する
(() => {
  "use strict";

  const TILE = 16;
  const OUTLINE = "#18141c";

  // タイル番号
  const T = {
    EMPTY: 0, GROUND: 1, BRICK: 2, QCOIN: 3, QPOWER: 4, QSTAR: 5, USED: 6, HARD: 7,
    PIPE_TL: 8, PIPE_TR: 9, PIPE_L: 10, PIPE_R: 11, CLOUD: 12, SPIKE: 13, LAVA: 14,
    MULTI: 15, COIN: 16, NISE: 17,
    // ポチッとスイッチで 出たり消えたりする ブロック (ゆか = 橋、かべ)
    YUKA: 18, YUKA_OFF: 19, KABE: 20, KABE_OFF: 21,
    // つるつる すべる 氷の ブロック (ワールド 3)
    ICE: 22,
    // ななめの さか (3-5 の 雪山)。U = 右へ のぼる、D = 右へ くだる。かたい ブロックでは なく、上に のれる
    SLOPE_U: 23, SLOPE_D: 24,
    // きゅうな さか (たて 2 マスで よこ 1 マス)。L = 下の マス、H = 上の マス
    SLOPE_U2L: 25, SLOPE_U2H: 26, SLOPE_D2H: 27, SLOPE_D2L: 28,
    QSAND: 29, // ながれる すな (しずむ。ジャンプで ぬけだす)
  };
  const SOLID = new Set([T.GROUND, T.BRICK, T.QCOIN, T.QPOWER, T.QSTAR, T.USED, T.HARD,
    T.PIPE_TL, T.PIPE_TR, T.PIPE_L, T.PIPE_R, T.MULTI, T.NISE, T.YUKA, T.KABE, T.ICE]);

  // ---------------------------------------------------------------- helpers
  function canvasOf(w, h) {
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    return c;
  }

  function paint(w, h, fn) {
    const c = canvasOf(w, h);
    const g = c.getContext("2d");
    const p = (x, y, col) => { g.fillStyle = col; g.fillRect(x, y, 1, 1); };
    const r = (x, y, rw, rh, col) => { g.fillStyle = col; g.fillRect(x, y, rw, rh); };
    fn(g, p, r);
    return c;
  }

  // 文字列のドット絵 → canvas (行の長さが足りなくても '.' 扱いで安全に描く)
  function fromRows(rows, palette, w = 16, h = 16) {
    return paint(w, h, (g, p) => {
      for (let y = 0; y < Math.min(h, rows.length); y++) {
        for (let x = 0; x < w; x++) {
          const col = palette[rows[y][x]];
          if (col) p(x, y, col);
        }
      }
    });
  }

  function flipped(c) {
    const f = canvasOf(c.width, c.height);
    const g = f.getContext("2d");
    g.translate(c.width, 0);
    g.scale(-1, 1);
    g.drawImage(c, 0, 0);
    return f;
  }

  const hash = (x, y) => (((x * 73856093) ^ (y * 19349663)) >>> 0) % 997;

  // ---------------------------------------------------------------- themes
  const THEMES = {
    grass: {
      bands: ["#5cb8ff", "#72c4ff", "#8ad0ff", "#a4dcff", "#bfe8ff"],
      ground: "#c8743a", groundDark: "#8a4a22", groundLight: "#e8a060",
      top: "#5ad04a", topDark: "#2f9a2f", topLight: "#a6f07a",
      brick: "#d0603a", brickDark: "#5a2a14", brickLight: "#f4a070",
      hard: "#c09a70", hardDark: "#6a5038", hardLight: "#ecd2a8",
      pipe: "#3cc04a", pipeDark: "#1a6a28", pipeLight: "#a6f0a0",
      lift: "#f0a040", liftDark: "#8a4a10",
    },
    cave: {
      bands: ["#0c0818", "#120c22", "#18102c", "#1e1436", "#241a40"],
      ground: "#5a5a8a", groundDark: "#363660", groundLight: "#8a8ab8",
      top: "#9a7ae0", topDark: "#5a40a0", topLight: "#d8c0ff",
      brick: "#4a6ab0", brickDark: "#1a2a50", brickLight: "#8aaae8",
      hard: "#6a6a7a", hardDark: "#34343e", hardLight: "#a8a8b8",
      pipe: "#3ab0b0", pipeDark: "#146060", pipeLight: "#a0f0f0",
      lift: "#d0b060", liftDark: "#6a5020",
    },
    sky: {
      bands: ["#78c8ff", "#90d4ff", "#a8deff", "#c0e8ff", "#d8f2ff"],
      ground: "#f0d8a8", groundDark: "#c0a070", groundLight: "#fff0d0",
      top: "#7ae0a0", topDark: "#3aa86a", topLight: "#c8ffd8",
      brick: "#e88aa8", brickDark: "#8a3a58", brickLight: "#ffc8da",
      hard: "#c8c8e0", hardDark: "#7a7a9a", hardLight: "#f4f4ff",
      pipe: "#5ac8f0", pipeDark: "#1a6a9a", pipeLight: "#c0f0ff",
      lift: "#ffffff", liftDark: "#8aa8d0",
    },
    // そらじま (5-1〜): マップと 同じ、うかぶ 島の 岩と 草
    sora: {
      bands: ["#4a9cf0", "#68b0f6", "#88c4fa", "#a8d8fc", "#c8ecff"],
      ground: "#b8825a", groundDark: "#7a4e38", groundLight: "#dca880",
      top: "#6ad860", topDark: "#2e8a4a", topLight: "#c0f8a0",
      brick: "#e88aa8", brickDark: "#8a3a58", brickLight: "#ffc8da",
      hard: "#c8c8e8", hardDark: "#7272a4", hardLight: "#f4f4ff",
      pipe: "#5ac8f0", pipeDark: "#1a6a9a", pipeLight: "#c0f0ff",
      lift: "#ffe06a", liftDark: "#c88a20",
    },
    // ポポジャングル (6-1〜): ふかい みどりの 森。あなは 川
    jungle: {
      bands: ["#8adcc0", "#a0e4c0", "#b8ecc4", "#ccf2cc", "#dcf6d4"],
      ground: "#a06a3e", groundDark: "#643c26", groundLight: "#cc9658",
      top: "#4ec04a", topDark: "#1e6e36", topLight: "#a8ee72",
      brick: "#d08a4e", brickDark: "#6a3a1e", brickLight: "#f4bc80",
      hard: "#a4a88c", hardDark: "#5a604c", hardLight: "#d4d8b4",
      pipe: "#f0a040", pipeDark: "#8a4a1a", pipeLight: "#ffdc90",
      lift: "#c88a4a", liftDark: "#6a3f1f",
      liquid: { base: "#1a80a0", spot: "#3aa8c8", fill: "#2a98b8", crest: "#e0fff8" },
    },
    // クレインぐんの きち (6-5): 夜の ジャングル
    kichi: {
      bands: ["#0c1230", "#121c3e", "#18284a", "#1e3452", "#244058"],
      ground: "#6a6478", groundDark: "#3a3648", groundLight: "#928ca4",
      top: "#3a9a5a", topDark: "#1a5a3a", topLight: "#7ad88a",
      brick: "#a87848", brickDark: "#4a2e18", brickLight: "#d8ac78",
      hard: "#8a92a8", hardDark: "#444a60", hardLight: "#c4ccde",
      pipe: "#6a8a4a", pipeDark: "#33462a", pipeLight: "#a8c880",
      lift: "#8a92a8", liftDark: "#444a60",
    },
    // ジャングルの いせき (6-3): コケの はえた 石の 中
    iseki: {
      bands: ["#2c3a36", "#32423c", "#384a42", "#3e5248", "#445a4e"],
      ground: "#8a9078", groundDark: "#4c5444", groundLight: "#b8be9c",
      top: "#6ab84e", topDark: "#2e6a38", topLight: "#b0e87a",
      brick: "#c89a5a", brickDark: "#5e3e20", brickLight: "#f0cc8a",
      hard: "#a8ac94", hardDark: "#5a604c", hardLight: "#dce0c0",
      pipe: "#f0a040", pipeDark: "#8a4a1a", pipeLight: "#ffdc90",
      lift: "#c88a4a", liftDark: "#6a3f1f",
    },
    // 間けつせんの 谷 (7-2): むらさきの 夕やけと、白っぽい 岩
    onsen: {
      bands: ["#4a3a78", "#74509a", "#a86aa0", "#dc8a98", "#f8b898"],
      ground: "#c8a890", groundDark: "#86685e", groundLight: "#ecd8c0",
      top: "#5cc0b4", topDark: "#2a7a80", topLight: "#c0f4e0",
      brick: "#d87a5a", brickDark: "#7a3428", brickLight: "#ffb898",
      hard: "#b0a8b8", hardDark: "#625a70", hardLight: "#e4dcec",
      pipe: "#5ac8f0", pipeDark: "#1a6a9a", pipeLight: "#c0f0ff",
      lift: "#c0c0c8", liftDark: "#5a5a68",
    },
    // ポポかざん (7-1〜): 夕やけより 赤い 空と、くろい 岩。あなは ようがん
    kouzan: { // 7-3: 火山の 中の こうざん
      bands: ["#2a1622", "#3a1c28", "#4c222c", "#622a2e", "#7c3430"],
      ground: "#6a4e58", groundDark: "#38262e", groundLight: "#94747e",
      top: "#a8683e", topDark: "#5a3220", topLight: "#d89a64",
      brick: "#b85a4a", brickDark: "#5a2028", brickLight: "#f09a78",
      hard: "#8a8294", hardDark: "#48404e", hardLight: "#c0b8c8",
      pipe: "#f0a040", pipeDark: "#8a4a1a", pipeLight: "#ffdc90",
      lift: "#c0c0c8", liftDark: "#5a5a68",
    },
    subway: { // 8-2: 地下鉄の トンネルと 駅
      bands: ["#1a1830", "#201e3a", "#262444", "#201e3a", "#1a1830"],
      ground: "#5a5878", groundDark: "#34324e", groundLight: "#86849e",
      top: "#d8dcea", topDark: "#c8a02a", topLight: "#ffffff",
      brick: "#3a8a9a", brickDark: "#1e4e5e", brickLight: "#8ad8e0",
      hard: "#8a86a8", hardDark: "#46445e", hardLight: "#c8c4e0",
      pipe: "#f0a040", pipeDark: "#8a4a1a", pipeLight: "#ffdc90",
      lift: "#c0c0c8", liftDark: "#5a5a68",
    },
    mars: { // 9-1: 火星みたいな 赤い 大地 (ようがんは 青い)
      bands: ["#12070f", "#241016", "#3a151a", "#54201e", "#702c22"],
      ground: "#a04a30", groundDark: "#5a2420", groundLight: "#cc7248",
      top: "#d8784a", topDark: "#7a3022", topLight: "#ffb07a",
      brick: "#7a3a4a", brickDark: "#3a1826", brickLight: "#b86a7a",
      hard: "#4a4456", hardDark: "#1e1a26", hardLight: "#8a849a",
      pipe: "#8ad808", pipeDark: "#3a5a08", pipeLight: "#e0ff8a",
      lift: "#8a849a", liftDark: "#3a3546",
      liquid: { base: "#1a3ad8", spot: "#4a8aff", fill: "#5aa8ff", crest: "#dcf4ff" },
    },
    kojo: { // 8-5: クラッシュテスト こうじょう
      bands: ["#26304a", "#2a3650", "#2e3c58", "#324260", "#364868"],
      ground: "#5a6484", groundDark: "#323a56", groundLight: "#8a94b4",
      top: "#a8b4d0", topDark: "#e07a2a", topLight: "#e8eef8",
      brick: "#c8642a", brickDark: "#6a2e1a", brickLight: "#ffa86a",
      hard: "#8a94b0", hardDark: "#465070", hardLight: "#d0d8ec",
      pipe: "#f0a040", pipeDark: "#8a4a1a", pipeLight: "#ffdc90",
      lift: "#c0c0c8", liftDark: "#5a5a68",
    },
    city: { // 8-1: 夕やけと ネオンの ポポシティ
      bands: ["#2e1a56", "#5a2868", "#a03a70", "#de5c54", "#ffa05a"],
      ground: "#4a3a78", groundDark: "#2a2050", groundLight: "#7a66b0",
      top: "#4ae8f8", topDark: "#ff5ab0", topLight: "#d8ffff",
      brick: "#a04a3a", brickDark: "#5a2428", brickLight: "#e08a6a",
      hard: "#7a6aa8", hardDark: "#3e3268", hardLight: "#bcaee4",
      pipe: "#f0a040", pipeDark: "#8a4a1a", pipeLight: "#ffdc90",
      lift: "#c0c0c8", liftDark: "#5a5a68",
    },
    sakasa: { // 7-5: むらさきの 水しょうの どうくつ
      bands: ["#241a48", "#2c2054", "#34265e", "#2c2054", "#241a48"],
      ground: "#5e5088", groundDark: "#322a58", groundLight: "#8a7ab8",
      top: "#4ac0b0", topDark: "#1e6a78", topLight: "#a8f4dc",
      brick: "#b86a9a", brickDark: "#5a2850", brickLight: "#f0a8d0",
      hard: "#7a76a8", hardDark: "#3e3a68", hardLight: "#bcb8e4",
      pipe: "#f0a040", pipeDark: "#8a4a1a", pipeLight: "#ffdc90",
      lift: "#c0c0c8", liftDark: "#5a5a68",
    },
    yogan: { // 7-4: ほしぞらの 夜と、赤く ひかる ようがんの 海
      bands: ["#0e0c2a", "#1a1238", "#301846", "#541e48", "#8a2c3e"],
      ground: "#5a4a66", groundDark: "#2e2440", groundLight: "#84709a",
      top: "#8a6a9a", topDark: "#463458", topLight: "#c0a0d0",
      brick: "#b85a4a", brickDark: "#5a2028", brickLight: "#f09a78",
      hard: "#6e6480", hardDark: "#383048", hardLight: "#a89cb8",
      pipe: "#f0a040", pipeDark: "#8a4a1a", pipeLight: "#ffdc90",
      lift: "#c0c0c8", liftDark: "#5a5a68",
    },
    volcano: {
      bands: ["#4a1c3e", "#6e2844", "#96384a", "#c0504a", "#e87a4e"],
      ground: "#7a5a62", groundDark: "#46303e", groundLight: "#a08088",
      top: "#d8604a", topDark: "#8a2a34", topLight: "#ffb07a",
      brick: "#b85a4a", brickDark: "#5a2028", brickLight: "#f09a78",
      hard: "#8a8294", hardDark: "#48404e", hardLight: "#c0b8c8",
      pipe: "#f0a040", pipeDark: "#8a4a1a", pipeLight: "#ffdc90",
      lift: "#c0c0c8", liftDark: "#5a5a68",
    },
    castle: {
      bands: ["#100408", "#1a060c", "#240a10", "#2e0e14", "#3a1218"],
      ground: "#7a7a8a", groundDark: "#3e3e4a", groundLight: "#a8a8b8",
      top: "#9a9aaa", topDark: "#4a4a5a", topLight: "#d0d0e0",
      brick: "#8a3a3a", brickDark: "#3a1010", brickLight: "#c86a5a",
      hard: "#5a5a6a", hardDark: "#2a2a34", hardLight: "#9a9aaa",
      pipe: "#7a5ac0", pipeDark: "#3a2070", pipeLight: "#c8b0ff",
      lift: "#c0c0c8", liftDark: "#5a5a68",
    },
    swamp: {
      bands: ["#2a2440", "#31304a", "#363e4c", "#3a4a4a", "#3e5446"],
      ground: "#5a4a3a", groundDark: "#3a2e24", groundLight: "#7a6a50",
      top: "#4a7a3a", topDark: "#2a4a22", topLight: "#8ab05a",
      brick: "#5a6a4a", brickDark: "#26301e", brickLight: "#8a9a6a",
      hard: "#6a6458", hardDark: "#36322a", hardLight: "#a09a88",
      pipe: "#7a5aa0", pipeDark: "#3a2a5a", pipeLight: "#c8a8f0",
      lift: "#8a6a4a", liftDark: "#4a3420",
      // 毒の沼 (溶岩タイルの色違い)
      liquid: { base: "#3a8a2a", spot: "#b070e0", fill: "#6ad040", crest: "#d0ff8a" },
    },
    // ポポビーチ (ワールド 2): ゆうやけの 空、白い すな浜、あなは 海 (溶岩タイルの 色ちがい)
    senkan: { // 2-4: くもり空の 海と 鉄の せんかん
      bands: ["#4a4a6e", "#66608a", "#8a7a9e", "#b898a8", "#e0b8a8"],
      ground: "#7a8498", groundDark: "#4a5268", groundLight: "#a8b2c4",
      top: "#c8945a", topDark: "#7a4e2c", topLight: "#ecc08a",
      brick: "#b85a4a", brickDark: "#5a2420", brickLight: "#e89a80",
      hard: "#8a94a8", hardDark: "#4a5268", hardLight: "#c8d0de",
      pipe: "#5a8a6a", pipeDark: "#2a4a38", pipeLight: "#a8d0b0",
      lift: "#c0c8d8", liftDark: "#5a6274",
      liquid: { base: "#1e4a78", spot: "#3a70a4", fill: "#2c5c8c", crest: "#c8ecff" },
    },
    surf: { // 2-3: まっさおな 夏の 海
      bands: ["#3aa0f0", "#5ab4f6", "#80c8fa", "#a8dcfc", "#d0f0ff"],
      ground: "#f0cf8a", groundDark: "#c8a060", groundLight: "#fff0c4",
      top: "#fff0c4", topDark: "#d8b070", topLight: "#ffffff",
      brick: "#ff8a7a", brickDark: "#a04a48", brickLight: "#ffc0b0",
      hard: "#e0b8a0", hardDark: "#8a6a5a", hardLight: "#fff0e0",
      pipe: "#5ac8c0", pipeDark: "#1a6a6a", pipeLight: "#b0f0e8",
      lift: "#ffffff", liftDark: "#c08a70",
      liquid: { base: "#2a6ac0", spot: "#4a8ad8", fill: "#3a8ad8", crest: "#ffffff" },
    },
    beach: {
      bands: ["#ff8a7a", "#ff9e88", "#ffb498", "#ffc8aa", "#ffdcbc"],
      ground: "#f0cf8a", groundDark: "#c8a060", groundLight: "#fff0c4",
      top: "#fff0c4", topDark: "#d8b070", topLight: "#ffffff",
      brick: "#ff8a7a", brickDark: "#a04a48", brickLight: "#ffc0b0",
      hard: "#e0b8a0", hardDark: "#8a6a5a", hardLight: "#fff0e0",
      pipe: "#5ac8c0", pipeDark: "#1a6a6a", pipeLight: "#b0f0e8",
      lift: "#ffffff", liftDark: "#c08a70",
      liquid: { base: "#2a6ac0", spot: "#4a8ad8", fill: "#3a8ad8", crest: "#ffffff" },
    },
    // ポポゆきやま (ワールド 3): 雪ぐもりの 空、雪の つもった 地面
    snow: {
      bands: ["#9ab8e0", "#a8c4e8", "#b8d0ee", "#c8dcf4", "#d8e8fa"],
      ground: "#7a8ab8", groundDark: "#4a5a88", groundLight: "#a8b8e0",
      top: "#ffffff", topDark: "#b8d0e8", topLight: "#ffffff",
      brick: "#6a9ad8", brickDark: "#2a4a88", brickLight: "#b8d8ff",
      hard: "#a8b8d0", hardDark: "#5a6a88", hardLight: "#e8f0ff",
      pipe: "#5ac8c0", pipeDark: "#1a6a6a", pipeLight: "#b0f0e8",
      lift: "#ffffff", liftDark: "#8aa8d0",
    },
    // ポポさばく (ワールド 4): さらさらの 砂と、砂岩の ブロック
    desert: {
      bands: ["#5ab0f0", "#78c0f0", "#98d0f0", "#bce0ec", "#f0e8c8"],
      ground: "#e8b868", groundDark: "#c08a40", groundLight: "#fad898", plain: true,
      top: "#f8d890", topDark: "#d8a050", topLight: "#fff0c0",
      brick: "#d0905a", brickDark: "#8a5428", brickLight: "#f0c890",
      hard: "#c8a070", hardDark: "#7a5a30", hardLight: "#f0d8a8",
      pipe: "#5ac86a", pipeDark: "#1a6a2a", pipeLight: "#b0f0a8",
      lift: "#f0d8a8", liftDark: "#a87a40",
    },
    // せんやの さばく (4-4): こい 青むらさきの 夜空
    arabian: {
      bands: ["#120c3a", "#1e1452", "#34206e", "#5a3084", "#8a4a90"],
      ground: "#a878a0", groundDark: "#6a4478", groundLight: "#c89ab8", plain: true,
      top: "#d8a8c0", topDark: "#8a5a88", topLight: "#f8d8e0",
      brick: "#c06a6a", brickDark: "#6a2c48", brickLight: "#f0a890",
      hard: "#e0c0b0", hardDark: "#8a6078", hardLight: "#fff0e0",
      pipe: "#3ac8b8", pipeDark: "#12605e", pipeLight: "#a8f8e8",
      lift: "#f0d8a8", liftDark: "#a87a40",
    },
    // 雪山 (3-5 やまのぼり スキー): 山の 中まで まっしろな 雪
    yama: {
      bands: ["#9ab8e0", "#a8c4e8", "#b8d0ee", "#c8dcf4", "#d8e8fa"],
      ground: "#e4eefa", groundDark: "#c0d2ea", groundLight: "#ffffff", plain: true,
      top: "#ffffff", topDark: "#c8dcf0", topLight: "#ffffff",
      brick: "#6a9ad8", brickDark: "#2a4a88", brickLight: "#b8d8ff",
      hard: "#a8b8d0", hardDark: "#5a6a88", hardLight: "#e8f0ff",
      pipe: "#5ac8c0", pipeDark: "#1a6a6a", pipeLight: "#b0f0e8",
      lift: "#ffffff", liftDark: "#8aa8d0",
    },
    // こおりの どうくつ (3-6): 青い こおりの かべ、水色に ひかる こおり
    icecave: {
      bands: ["#08142e", "#0c1c3c", "#10244a", "#142c58", "#183466"],
      ground: "#3a6aa8", groundDark: "#1c3a70", groundLight: "#7ab0e8",
      top: "#bfeaff", topDark: "#6ab0e0", topLight: "#ffffff",
      brick: "#5aa8e0", brickDark: "#1a4a88", brickLight: "#c8f0ff",
      hard: "#8ab8e0", hardDark: "#3a6898", hardLight: "#e0f6ff",
      pipe: "#5ac8c0", pipeDark: "#1a6a6a", pipeLight: "#b0f0e8",
      lift: "#d8f4ff", liftDark: "#5a8ac0",
    },
    // ピラミッドの 中 (4-6): 金いろの 石の かべ
    pyramid: {
      bands: ["#3a2418", "#46301e", "#523a24", "#5e442a", "#6a4e30"],
      ground: "#c89a50", groundDark: "#8a6028", groundLight: "#ecc880",
      top: "#f0d088", topDark: "#b08038", topLight: "#fff0c0",
      brick: "#b87a40", brickDark: "#6a3c18", brickLight: "#e8b070",
      hard: "#d8b060", hardDark: "#8a6428", hardLight: "#fae8a8",
      pipe: "#4ab8f0", pipeDark: "#1a5a9a", pipeLight: "#c8f4ff",
      lift: "#5ac8c0", liftDark: "#1a6a6a",
    },
    // かみなりの お城 (5-6): むらさきの 石と 金ぞく
    raijo: {
      bands: ["#16122e", "#1c1838", "#221e42", "#28244c", "#2e2a56"],
      ground: "#5a5a88", groundDark: "#2e2c52", groundLight: "#8484b4",
      top: "#a8a8d0", topDark: "#5a5a88", topLight: "#e0e0ff",
      brick: "#6a5aa0", brickDark: "#2e2454", brickLight: "#a090d8",
      hard: "#a0a8c0", hardDark: "#4a4e68", hardLight: "#e8ecfa",
      pipe: "#ffc83a", pipeDark: "#9a6a10", pipeLight: "#fff0a0",
      lift: "#ffe14a", liftDark: "#a87a10",
    },
    // オバケやしき (3-3): むらさきの かべ紙、木の ゆかに 赤い じゅうたん
    obake: {
      bands: ["#120a22", "#170d2c", "#1c1034", "#21133c", "#261644"],
      ground: "#6a4a3a", groundDark: "#3a261e", groundLight: "#8a6a50",
      top: "#a8344a", topDark: "#6a1a2e", topLight: "#e06a7a",
      brick: "#5a3a7a", brickDark: "#241438", brickLight: "#8a6ab0",
      hard: "#4a3a5a", hardDark: "#221a2e", hardLight: "#7a6a90",
      pipe: "#5a8a7a", pipeDark: "#24423a", pipeLight: "#9ac8b8",
      lift: "#8a6a4a", liftDark: "#3a2a1a",
    },
    // ひみつの池 (水の中)
    pond: {
      bands: ["#3aa0d8", "#3090c8", "#2a80b8", "#2470a8", "#1e6098"],
      ground: "#d8c088", groundDark: "#9a8050", groundLight: "#f0dca8",
      top: "#5ab89a", topDark: "#2a7a6a", topLight: "#9ae8c8",
      brick: "#4a8ab0", brickDark: "#1a4060", brickLight: "#8ac8e8",
      hard: "#6a8a9a", hardDark: "#34505e", hardLight: "#a8c8d8",
      pipe: "#5ac8a0", pipeDark: "#1a6a50", pipeLight: "#b0f0d8",
      lift: "#d0b080", liftDark: "#6a5030",
    },
    space: {
      bands: ["#05030f", "#080520", "#0c072a", "#120a36", "#180e40"],
      ground: "#5a5a8a", groundDark: "#363660", groundLight: "#8a8ab8",
      top: "#9a7ae0", topDark: "#5a40a0", topLight: "#d8c0ff",
      brick: "#5a4a9a", brickDark: "#1a1440", brickLight: "#9a8ad8",
      hard: "#6a6a7a", hardDark: "#34343e", hardLight: "#a8a8b8",
      pipe: "#3ab0b0", pipeDark: "#146060", pipeLight: "#a0f0f0",
      lift: "#c0c0c8", liftDark: "#5a5a68",
    },
  };

  // ---------------------------------------------------------------- tiles
  function groundTile(th, top) {
    return paint(TILE, TILE, (g, p, r) => {
      r(0, 0, 16, 16, th.ground);
      for (let y = 0; y < 16; y++) {
        for (let x = 0; x < 16; x++) {
          const h = hash(x, y);
          if (h % 17 === 0) p(x, y, th.groundDark);
          else if (h % 29 === 0) p(x, y, th.groundLight);
        }
      }
      // 石のつなぎ目 (雪山は つなぎ目なしの ふかふかの 雪)
      if (th.plain) {
        if (hash(3, 5) % 2 === 0) { p(4, 11, th.groundDark); p(11, 4, th.groundDark); }
      } else {
      r(0, 15, 16, 1, th.groundDark);
      r(7, 8, 1, 7, th.groundDark);
      r(0, 7, 16, 1, th.groundDark);
      r(15, 0, 1, 7, th.groundDark);
      r(1, 8, 5, 1, th.groundLight);
      r(8, 8, 6, 1, th.groundLight);
      }
      if (top) {
        r(0, 0, 16, 5, th.top);
        r(0, 0, 16, 1, th.topLight);
        for (let x = 0; x < 16; x++) {
          const d = 5 + ((x * 5) % 3 === 0 ? 1 : 0) + (x % 7 === 3 ? 1 : 0);
          r(x, 5, 1, d - 5, th.top);
          p(x, d, th.topDark);
        }
        p(3, 2, th.topLight); p(10, 1, th.topLight); p(13, 3, th.topDark); p(6, 3, th.topDark);
      }
    });
  }

  function brickTile(th, shine) {
    return paint(TILE, TILE, (g, p, r) => {
      r(0, 0, 16, 16, th.brick);
      for (let row = 0; row < 4; row++) {
        const y = row * 4;
        r(0, y + 3, 16, 1, th.brickDark);
        const off = row % 2 === 0 ? 7 : 15;
        r(off, y, 1, 3, th.brickDark);
        r(row % 2 === 0 ? 0 : 8, y, row % 2 === 0 ? 7 : 7, 1, th.brickLight);
      }
      if (shine) { p(2, 1, "#fff"); p(3, 1, "#fff"); p(2, 2, "#fff"); }
    });
  }

  const QMARK = [
    ".1111.",
    "11..11",
    "....11",
    "...11.",
    "..11..",
    "..11..",
    "......",
    "..11..",
  ];

  function qTile(fill) {
    return paint(TILE, TILE, (g, p, r) => {
      r(0, 0, 16, 16, OUTLINE);
      r(1, 1, 14, 14, fill);
      r(1, 1, 14, 1, "#fff2b0");
      r(1, 1, 1, 14, "#fff2b0");
      r(2, 14, 13, 1, "#b8700a");
      r(14, 2, 1, 13, "#b8700a");
      [[2, 2], [13, 2], [2, 13], [13, 13]].forEach(([x, y]) => p(x, y, "#8a4a00"));
      QMARK.forEach((row, y) => {
        for (let x = 0; x < row.length; x++) {
          if (row[x] === "1") { p(5 + x + 1, 4 + y + 1, "#b8700a"); p(5 + x, 4 + y, "#fff8e0"); }
        }
      });
    });
  }

  function usedTile() {
    return paint(TILE, TILE, (g, p, r) => {
      r(0, 0, 16, 16, OUTLINE);
      r(1, 1, 14, 14, "#a0703a");
      r(1, 1, 14, 1, "#c8945a");
      r(2, 14, 13, 1, "#6a4420");
      [[2, 2], [13, 2], [2, 13], [13, 13]].forEach(([x, y]) => p(x, y, "#4a2a10"));
    });
  }

  function hardTile(th) {
    return paint(TILE, TILE, (g, p, r) => {
      r(0, 0, 16, 16, th.hardDark);
      r(0, 0, 15, 15, th.hardLight);
      r(1, 1, 14, 14, th.hard);
      r(3, 3, 10, 10, th.hardLight);
      r(4, 4, 9, 9, th.hardDark);
      r(4, 4, 8, 8, th.hard);
    });
  }

  // 氷の ブロック: 水色で すきとおった 感じ。ななめの 光の すじ
  function iceTile() {
    return paint(TILE, TILE, (g, p, r) => {
      r(0, 0, 16, 16, "#3a6aa8");
      r(0, 0, 15, 15, "#e8f8ff");
      r(1, 1, 14, 14, "#9ad8f8");
      r(1, 1, 14, 3, "#c8ecff");
      for (let k = 0; k < 6; k++) { p(4 + k, 10 - k, "#ffffff"); p(9 + k, 13 - k, "#e0f6ff"); }
      p(3, 3, "#ffffff"); p(4, 3, "#ffffff");
    });
  }

  function pipeTile(th, kind) {
    return paint(TILE, TILE, (g, p, r) => {
      const lip = kind === "TL" || kind === "TR";
      const left = kind === "TL" || kind === "L";
      const x0 = lip ? 0 : left ? 2 : 0;
      const x1 = lip ? 16 : left ? 16 : 14;
      r(x0, 0, x1 - x0, 16, th.pipe);
      if (left) {
        r(x0, 0, 1, 16, OUTLINE);
        r(x0 + 2, 0, 2, 16, th.pipeLight);
        r(x0 + 5, 0, 1, 16, th.pipeLight);
      } else {
        r(x1 - 1, 0, 1, 16, OUTLINE);
        r(x1 - 5, 0, 4, 16, th.pipeDark);
        r(0, 0, 2, 16, th.pipe);
      }
      if (lip) {
        r(0, 0, 16, 1, OUTLINE);
        r(0, 15, 16, 1, OUTLINE);
      }
    });
  }

  // 乗れる雲 (背景の雲と見分けやすいように濃い縁取り付き)
  function cloudTile() {
    return paint(TILE, TILE, (g, p, r) => {
      r(0, 0, 16, 10, "#3a5a9a");
      r(0, 1, 16, 8, "#ffffff");
      r(0, 6, 16, 3, "#c8dcff");
      r(0, 8, 16, 1, "#8aaee8");
      p(3, 2, "#eaf4ff"); p(4, 2, "#eaf4ff"); p(11, 3, "#eaf4ff");
      g.clearRect(5, 9, 6, 1);
      p(5, 9, "#3a5a9a"); p(10, 9, "#3a5a9a");
    });
  }

  function spikeTile() {
    return paint(TILE, TILE, (g, p, r) => {
      for (let s = 0; s < 2; s++) {
        const bx = s * 8;
        for (let y = 0; y < 8; y++) {
          const half = Math.floor((y + 1) / 2);
          r(bx + 4 - half, 8 + y, half * 2, 1, y === 7 ? "#5a5a6a" : "#c8c8d8");
          p(bx + 4 - half, 8 + y, OUTLINE);
          p(bx + 3 + half, 8 + y, OUTLINE);
        }
        p(bx + 3, 8, "#ffffff");
      }
      r(0, 15, 16, 1, OUTLINE);
    });
  }

  const LAVA_COLORS = { base: "#d02a10", spot: "#ff7a20", fill: "#ff9a30", crest: "#ffe070" };
  function lavaTile(frame, top, col = LAVA_COLORS) {
    return paint(TILE, TILE, (g, p, r) => {
      r(0, 0, 16, 16, col.base);
      for (let y = 0; y < 16; y++) {
        for (let x = 0; x < 16; x++) {
          if ((hash(x + frame * 5, y) % 11) === 0) p(x, y, col.spot);
        }
      }
      if (top) {
        r(0, 0, 16, 4, "rgba(0,0,0,0)");
        g.clearRect(0, 0, 16, 4);
        for (let x = 0; x < 16; x++) {
          const wave = Math.round(1.5 + 1.5 * Math.sin((x + frame * 4) * Math.PI / 4));
          r(x, wave, 1, 4 - wave, col.fill);
          p(x, wave, col.crest);
        }
      }
    });
  }

  function coinTile(frame) {
    const rx = [5, 3, 1, 3][frame];
    return paint(TILE, TILE, (g, p) => {
      for (let y = 0; y < 16; y++) {
        for (let x = 0; x < 16; x++) {
          const dx = (x + 0.5 - 8) / (rx + 0.6);
          const dy = (y + 0.5 - 8) / 7;
          const d = dx * dx + dy * dy;
          if (d <= 1) {
            const edge = ((x + 0.5 - 8) / (rx - 0.4)) ** 2 + ((y + 0.5 - 8) / 6) ** 2 > 1;
            p(x, y, edge ? "#8a5a00" : "#ffd23a");
          }
        }
      }
      if (rx >= 3) {
        p(8 - rx + 2, 5, "#fff6c0"); p(8 - rx + 2, 6, "#fff6c0");
        for (let y = 5; y <= 10; y++) p(8, y, "#d8a010");
      }
    });
  }

  function liftCanvas(th, w) {
    return paint(w, 8, (g, p, r) => {
      r(0, 0, w, 8, OUTLINE);
      r(1, 1, w - 2, 6, th.lift);
      r(1, 1, w - 2, 1, "#ffffff");
      r(1, 6, w - 2, 1, th.liftDark);
      for (let x = 4; x < w - 2; x += 8) p(x, 3, th.liftDark);
    });
  }

  // いかだ (2-2): 丸太を なわで しばったもの
  function raftCanvas(w) {
    return paint(w, 8, (g, p, r) => {
      r(0, 0, w, 8, OUTLINE);
      for (let x = 1; x < w - 1; x += 6) {
        const ww = Math.min(5, w - 1 - x);
        r(x, 1, ww, 6, "#b8763a"); r(x, 1, ww, 1, "#e8a860"); r(x, 6, ww, 1, "#7a4418");
        p(x + 2, 3, "#7a4418");
      }
      for (const x of [3, w - 5]) { r(x, 0, 2, 8, "#e8d8a0"); r(x, 0, 2, 1, "#fff6c0"); } // なわ
    });
  }

  // さかの タイル: 地面の もようを ななめに きって、上に 雪を のせる
  function slopeTile(th, up) {
    const base = groundTile(th, false);
    return paint(TILE, TILE, (g, p, r) => {
      for (let x = 0; x < 16; x++) {
        const sx = up ? x : 15 - x;
        const top = 15 - sx;
        g.drawImage(base, x, top, 1, 16 - top, x, top, 1, 16 - top);
        r(x, top, 1, 4, th.top);
        p(x, top, th.topLight);
        if (top + 4 < 16) p(x, top + 4, th.topDark);
      }
    });
  }

  // きゅうな さかの タイル。half = 0 なら 下の マス、1 なら 上の マス
  function steepTile(th, up, half) {
    const base = groundTile(th, false);
    return paint(TILE, TILE, (g, p, r) => {
      for (let x = 0; x < 16; x++) {
        const sx = up ? x : 15 - x;
        const top = (half ? 32 : 16) - 1 - 2 * sx; // 2 マス分の 線
        const tt = Math.max(0, top);
        if (top >= 16) continue;
        g.drawImage(base, x, tt, 1, 16 - tt, x, tt, 1, 16 - tt);
        if (top >= -4) {
          for (let k = 0; k < 5; k++) if (top + k >= 0 && top + k < 16) p(x, top + k, k === 0 ? th.topLight : k === 4 ? th.topDark : th.top);
        }
      }
    });
  }

  function buildTileset(themeName) {
    const th = THEMES[themeName];
    return {
      theme: th,
      slopeU: slopeTile(th, true),
      slopeD: slopeTile(th, false),
      steep: { U2L: steepTile(th, true, 0), U2H: steepTile(th, true, 1), D2L: steepTile(th, false, 0), D2H: steepTile(th, false, 1) },
      groundTop: groundTile(th, true),
      ground: groundTile(th, false),
      brick: brickTile(th, false),
      q: [qTile("#ffc53a"), qTile("#ffd870"), qTile("#f0b020")],
      used: usedTile(),
      hard: hardTile(th),
      pipe: { TL: pipeTile(th, "TL"), TR: pipeTile(th, "TR"), L: pipeTile(th, "L"), R: pipeTile(th, "R") },
      cloud: cloudTile(),
      spike: spikeTile(),
      lava: [0, 1, 2, 3].map((f) => lavaTile(f, false, th.liquid)),
      lavaTop: [0, 1, 2, 3].map((f) => lavaTile(f, true, th.liquid)),
      coin: [0, 1, 2, 1].map(coinTile),
      lift: (w) => liftCanvas(th, w),
      raft: (w) => raftCanvas(w),
      ice: iceTile(),
    };
  }

  // ---------------------------------------------------------------- backgrounds
  // ポポランドII の丘: 1 作目の丸い丘の、てっぺんを少しとがらせた形。すそは丸いまま
  function hillsLayer(th) {
    return paint(512, 120, (g, p, r) => {
      const hills = [[90, 120, 70, "#3fae50"], [260, 120, 50, "#4cbc5c"], [420, 120, 80, "#3fae50"]];
      // 丸い丘 (1 作目と同じ) の上に、てっぺんだけ少し持ち上げた「とんがり」をのせる
      const TIP_W = 0.38; // とんがりの幅 (丘の半分の幅に対する割合)
      const TIP_H = 0.16; // とんがりの高さ (丘の半径に対する割合)
      for (const [cx, cy, rad, col] of hills) {
        const top = (x) => {
          const u = Math.abs(x) / rad;
          if (u >= 1) return Infinity;
          const round = (rad / 1.3) * Math.sqrt(1 - u * u);
          const tip = u < TIP_W ? rad * TIP_H * Math.pow(1 - u / TIP_W, 1.6) : 0;
          return cy - round - tip;
        };
        const inside = (x, y) => y >= top(x) && y < 120;
        for (let x = -rad; x <= rad; x++) {
          const xx = (cx + x + 512) % 512;
          for (let y = Math.max(0, Math.floor(top(x))); y < 120; y++) {
            if (!inside(x, y)) continue;
            const edge = !inside(x - 2, y) || !inside(x + 2, y) || !inside(x, y - 2);
            p(xx, y, edge ? "#1f6a2c" : col);
          }
        }
        // 模様
        for (let k = 0; k < 4; k++) {
          const x = -20 + k * 13;
          const yy = Math.round(cy - (cy - top(x)) * 0.55 + (k % 2) * 8);
          if (inside(x, yy) && inside(x, yy - 4)) r((cx + x + 512) % 512, yy, 3, 6, "#2a8a3a");
        }
      }
    });
  }

  function cloudsLayer(color, shade, count, seed, h = 80) {
    return paint(512, h, (g, p, r) => {
      for (let i = 0; i < count; i++) {
        const cx = (hash(i, seed) * 7) % 512;
        const cy = 14 + (hash(seed, i) % (h - 34));
        const puffs = [[0, 6, 10], [12, 0, 12], [26, 4, 10], [36, 8, 7]];
        for (const [ox, oy, rad] of puffs) {
          for (let y = -rad; y <= rad; y++) {
            for (let x = -rad; x <= rad; x++) {
              if (x * x + y * y <= rad * rad) {
                const px = (cx + ox + x + 512) % 512;
                const py = cy + oy + y;
                if (py >= 0 && py < h) p(px, py, y > rad * 0.45 ? shade : color);
              }
            }
          }
        }
      }
    });
  }

  function caveLayer() {
    return paint(512, 224, (g, p, r) => {
      for (let x = 0; x < 512; x += 16) {
        const len = 10 + (hash(x, 3) % 50);
        for (let y = 0; y < len; y++) {
          const w = Math.max(1, Math.round(8 * (1 - y / len)));
          r(x + 8 - w, y, w * 2, 1, "#241c3c");
        }
        const hgt = 8 + (hash(x, 9) % 40);
        for (let y = 0; y < hgt; y++) {
          const w = Math.max(1, Math.round(9 * (y / hgt)));
          r(x + 8 - w, 224 - hgt + y, w * 2, 1, "#20182e");
        }
      }
      for (let i = 0; i < 40; i++) {
        const x = (hash(i, 77) * 13) % 512;
        const y = 40 + (hash(77, i) % 140);
        const col = i % 3 === 0 ? "#ff8ad0" : i % 3 === 1 ? "#8ae0ff" : "#c8a0ff";
        p(x, y, col); p(x + 1, y, col); p(x, y + 1, col);
        if (i % 4 === 0) { p(x, y - 1, col); p(x - 1, y, col); }
      }
    });
  }

  function castleLayer() {
    return paint(512, 224, (g, p, r) => {
      for (let y = 0; y < 224; y += 8) {
        for (let x = (y / 8) % 2 ? 0 : 8; x < 512; x += 16) {
          r(x, y, 15, 7, "#2a0e14");
        }
      }
      for (let i = 0; i < 6; i++) {
        const x = 30 + i * 85;
        r(x, 60, 18, 30, "#120408");
        r(x + 2, 62, 14, 26, "#ff7a30");
        r(x + 4, 64, 4, 10, "#ffd070");
        r(x + 8, 62, 2, 26, "#120408");
        r(x + 2, 74, 14, 2, "#120408");
      }
    });
  }

  // 毒沼: 枯れ木のシルエットとホタル
  function swampLayer() {
    return paint(512, 224, (g, p, r) => {
      for (let i = 0; i < 7; i++) {
        const x = 20 + i * 74 + (hash(i, 5) % 20);
        const top = 70 + (hash(i, 8) % 50);
        const col = i % 2 ? "#1c2418" : "#222c1e";
        r(x, top, 6, 224 - top, col);
        // 枝
        for (let k = 0; k < 3; k++) {
          const by = top + 10 + k * 18;
          const dir = (k + i) % 2 ? 1 : -1;
          for (let j = 0; j < 14; j++) r(dir > 0 ? x + 6 + j : x - j - 1, by - Math.floor(j / 2), 1, 2, col);
        }
        // 垂れ下がるコケ
        for (let j = 0; j < 4; j++) r(x - 4 + j * 4, top + 4, 1, 8 + (hash(i, j) % 10), "#3a5a2a");
      }
      for (let i = 0; i < 30; i++) {
        const x = (hash(i, 31) * 11) % 512;
        const y = 60 + (hash(31, i) % 120);
        p(x, y, "#d0ff6a");
        if (i % 3 === 0) { p(x + 1, y, "#8ac040"); p(x, y + 1, "#8ac040"); }
      }
    });
  }

  // 溶岩城: 奥を流れ落ちる溶岩の滝
  function valleyLayer(k) { // 間けつせんの 谷: だんだんの 白い 岩と ゆげ
    return paint(512, 224, (g, p, r) => {
      const C = k ? ["#5a4478", "#8a6a9a", "#4a3868"] : ["#8a5a88", "#c08a9c", "#7a4e7c"];
      for (let x = 0; x < 512; x++) {
        const a = x / 512 * Math.PI * 2, raw = k ? 40 + Math.sin(a * 2) * 18 + Math.sin(a * 5 + 1) * 13 : 80 + Math.sin(a * 3 + 2) * 20 + Math.sin(a * 7) * 11, h = Math.round(raw / 9) * 9, y = 224 - h;
        r(x, y, 1, h, C[0]); r(x, y, 1, 3, C[1]); for (let q = y + 9; q < 224; q += 9) r(x, q, 1, 2, hash(x >> 3, q) > 0.45 ? C[1] : C[2]);
      }
      for (let i = 0; i < (k ? 4 : 5); i++) { // とおくの ゆげ
        const x = 40 + i * 104 + k * 38, b = 224 - (k ? 46 : 84); for (const lit of [0, 1]) for (let q = 0; q < 7; q++) { const rr = 3 + q * 1.5 - lit * 2, cx = x + Math.sin(q * 1.7 + i) * (2 + q) - lit, cy = b - q * 8 - lit * 2; for (let d = -Math.floor(rr); d <= rr; d++) { const w = Math.round(Math.sqrt(rr * rr - d * d)); r(Math.round(cx - w), Math.round(cy + d), w * 2 + 1, 1, lit ? (k ? "#b8a0c8" : "#f0ccc8") : (k ? "#9880b0" : "#dcacb8")); } }
      }
    });
  }

  function volcanoLayer(k) { // かざんの とおくの 岩山 (0: とおい / 1: ちかい)
    return paint(512, 224, (g, p, r) => {
      for (let x = 0; x < 512; x++) {
        const a = x / 512 * Math.PI * 2, tooth = (n, h) => { const u = (x * n / 512) % 1; return (1 - Math.abs(u * 2 - 1)) * h; };
        const h = k ? 26 + tooth(5, 34) + tooth(13, 12) + Math.sin(a * 3) * 7 : 56 + tooth(4, 34) + tooth(9, 16) + Math.sin(a * 2 + 1) * 9, y = Math.round(224 - h);
        r(x, y, 1, 224 - y, k ? "#4a2438" : "#7a3448"); r(x, y, 1, 2, k ? "#7a3c4c" : "#b05a58");
        for (let q = y + 6; q < 224; q += 7) if (hash(x >> 2, q) > 0.8) r(x, q, 1, 2, k ? "#3a1a30" : "#66283e");
      }
      if (k) for (let i = 0; i < 9; i++) { const x = 20 + i * 57; for (let q = 0; q < 24; q++) r(x + Math.round(Math.sin(q * 0.6 + i) * 3), 200 + q, 2, 1, q % 5 < 2 ? "#ffb03a" : "#d8401a"); }
    });
  }

  function subwayLayer(k) { // 地下鉄 (0: タイルの かべ・ポスター・まど / 1: 鉄の はしらと 天じょうの ライト)
    return paint(512, 224, (g, p, r) => {
      if (k === 0) {
        r(0, 0, 512, 224, "#2a2a4a"); for (let y = 24, j = 0; y < 184; y += 8, j++) for (let x = -(j % 2) * 8; x < 512; x += 16) { const q = hash(x + 40, y); r(x + 1, y + 1, 14, 6, q > 0.75 ? "#3c4268" : q > 0.4 ? "#363a5e" : "#313556"); r(x + 1, y + 1, 14, 1, "#474d76"); }
        r(0, 60, 512, 10, "#1a1830"); r(0, 61, 512, 8, "#b84a8a"); r(0, 61, 512, 1, "#ff8ac8"); r(0, 184, 512, 40, "#17162a"); r(0, 184, 512, 2, "#4a4a72");
        const post = (x, c, f) => { r(x, 88, 52, 70, "#14122a"); r(x + 2, 90, 48, 66, c); f(x + 2, 90); };
        post(40, "#ffb8d8", (x, y) => { for (let d = -15; d <= 15; d++) { const w = Math.round(Math.sqrt(225 - d * d)); r(x + 24 - w, y + 34 + d, w * 2, 1, "#ff69b4"); } r(x + 17, y + 26, 14, 14, "#ffffff"); r(x + 23, y + 29, 4, 8, "#16121e"); r(x + 15, y + 12, 2, 10, "#7a3ab8"); r(x + 31, y + 12, 2, 10, "#7a3ab8"); r(x + 6, y + 54, 36, 4, "#ffffff"); r(x + 38, y + 4, 3, 44, "#d82a2a"); });
        post(212, "#c8302a", (x, y) => { r(x + 14, y + 14, 22, 4, "#ffc82a"); r(x + 34, y + 14, 3, 26, "#ffc82a"); r(x + 12, y + 18, 3, 12, "#ffc82a"); r(x + 9, y + 30, 9, 8, "#16121e"); r(x + 6, y + 50, 36, 4, "#ffc82a"); });
        post(384, "#8ad8f0", (x, y) => { r(x, y + 40, 48, 26, "#f4d890"); r(x, y + 34, 48, 6, "#3a9ac8"); for (let d = -7; d <= 7; d++) { const w = Math.round(Math.sqrt(49 - d * d)); r(x + 36 - w, y + 12 + d, w * 2, 1, "#ffe14a"); } r(x + 12, y + 22, 3, 26, "#8a5a34"); r(x + 4, y + 18, 20, 5, "#4aa84a"); });
        for (const x of [40, 212, 384]) r(x + 2, 90, 48, 66, "rgba(26,24,54,0.5)"); // ポスターは くらめに
        for (const x of [128, 300, 470]) { r(x, 84, 26, 40, "#14122a"); r(x + 2, 86, 22, 36, "#0c0a18"); for (let y = 90; y < 120; y += 6) r(x + 3, y, 20, 2, "#3a3a5a"); }
      } else for (const x of [30, 158, 286, 414]) {
        r(x, 0, 14, 224, "#0e0c1c"); r(x + 1, 0, 12, 224, "#4a4a6e"); r(x + 1, 0, 3, 224, "#6e6e96"); r(x + 10, 0, 3, 224, "#32324e"); for (let y = 10; y < 220; y += 18) { r(x + 5, y, 2, 2, "#8a8ab0"); } r(x - 5, 26, 24, 6, "#0e0c1c"); r(x - 4, 27, 22, 4, "#5a5a80");
        r(x + 48, 0, 40, 5, "#0e0c1c"); r(x + 50, 4, 36, 4, "#fffbd8"); r(x + 46, 8, 44, 2, "rgba(255,250,200,0.35)"); for (let d = 0; d < 46; d += 2) r(x + 48 - (d >> 1), 10 + d, 40 + d, 2, "rgba(255,250,200," + (0.09 * (1 - d / 46)).toFixed(3) + ")");
      }
    });
  }

  function cityLayer(k) { // ポポシティ (0: あやしい 雲と 夕日 / 1: とおくの 街と つり橋 / 2: ネオンの ビル)
    const h1 = (a, b) => { const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return v - Math.floor(v); };
    return paint(512, 224, (g, p, r) => {
      const disc = (x, y, rx, ry, c) => { for (let d = -ry; d <= ry; d++) { const w = Math.round(rx * Math.sqrt(1 - (d / (ry + 0.5)) ** 2)); r(Math.round(x - w), Math.round(y + d), w * 2, 1, c); } };
      if (k === 0) {
        disc(330, 128, 34, 34, "#ffb05a"); disc(330, 128, 30, 30, "#ffe08a"); for (let i = 0; i < 6; i++) r(292, 128 + i * 6, 76, 1 + (i >> 1), "#f4824a");
        for (const [y0, c, hi, n, w] of [[20, "#36204e", "#8a3478", 6, 58], [54, "#5c2a5c", "#d84e78", 6, 46], [88, "#94405a", "#ff9a58", 6, 34]]) for (let i = 0; i < n; i++) { const x = 60 + i * 78 + h1(i, y0) * 14 - 20, y = y0 + h1(y0, i) * 14; if (x - w < 0 || x + w > 511) continue; disc(x, y, w, 6, c); disc(x - w * 0.35, y - 5, w * 0.45, 6, c); disc(x + w * 0.3, y - 3, w * 0.4, 5, c); r(Math.round(x - w * 0.7), Math.round(y + 6), Math.round(w * 1.4), 1, hi); }
      } else if (k === 1) {
        const B = "#6a3058"; for (const x of [150, 250]) { r(x, 82, 4, 142, B); r(x + 12, 82, 4, 142, B); for (let y = 86; y < 150; y += 14) r(x, y, 16, 3, B); r(x - 2, 79, 20, 4, B); } for (let x = 50; x < 366; x++) { const y = x < 158 ? 82 + (158 - x) / 108 * 66 : x < 258 ? 134 - ((x - 208) / 50) ** 2 * 52 : 82 + (x - 258) / 108 * 66; r(x, Math.round(y), 1, 2, B); if (x % 7 === 0) r(x, Math.round(y), 1, Math.max(0, 148 - Math.round(y)), "#7e3e60"); } r(40, 146, 336, 4, B);
        for (let i = 0; i < 32; i++) { const x = i * 16, w = 17, h = 50 + Math.floor(h1(i, 3) * 44), c = i % 2 ? "#74346a" : "#662e62"; r(x, 224 - h, Math.min(w, 512 - x), h, c); if (i % 4 === 1) { r(x + 4, 218 - h, 8, 6, c); r(x + 7, 206 - h, 2, 12, c); } for (let y = 230 - h; y < 222; y += 6) for (let q = 3; q < 14; q += 4) if (h1(x + q, y) < 0.3) r(x + q, y, 2, 2, "#ffc07a"); }
      } else for (let i = 0; i < 11; i++) {
        const x = 4 + i * 46, w = 34 + Math.floor(h1(i, 7) * 8), h = 58 + Math.floor(h1(i, 9) * 70), y = 224 - h, n = ["#ff5ab0", "#4ae8f8", "#ffe14a", "#b08aff"][i % 4], c = ["#3a2458", "#4a2a50", "#2e2a5e"][i % 3]; r(x - 1, y - 1, w + 2, h + 1, "#1a1030"); r(x, y, w, h, c); r(x, y, w, 1, n); r(x, y, 1, h, n); r(x + w - 1, y, 1, h, n);
        for (let v = y + 7; v < 220; v += 8) for (let q = x + 4; q < x + w - 5; q += 7) r(q, v, 4, 5, h1(q, v) < 0.34 ? "#ffd86a" : h1(v, q) < 0.1 ? n : "#241a40");
        if (i % 3 === 0) { for (const q of [6, 12, 18]) r(x + q, y - 7, 1, 7, "#1a1030"); r(x + 4, y - 18, 17, 12, "#1a1030"); r(x + 5, y - 17, 15, 10, "#6a4048"); for (let q = 0; q < 6; q++) r(x + 4 + q, y - 19 - q, 17 - q * 2, 1, "#1a1030"); } // 水タンク
        else if (i % 3 === 1) for (const q of [0.3, 0.7]) { r(Math.round(x + w * q), y - 12, 1, 12, "#d8a8f0"); r(Math.round(x + w * q) - 1, y - 15, 3, 3, "#ff5ab0"); } // しょっかく
        else { const s = Math.round(x + w / 2); for (let q = 0; q < 8; q++) r(s - 8 + q, y - q * 2 - 2, 16 - q * 2, 2, c); r(s, y - 28, 1, 14, "#1a1030"); r(s, y - 29, 1, 2, "#ff5a4a"); }
        if (i % 4 === 2) { r(x + 8, y + 14, 14, 30, "#1a1030"); r(x + 9, y + 15, 12, 28, "#c8302a"); r(x + 12, y + 19, 7, 2, "#ffc82a"); r(x + 18, y + 19, 1, 11, "#ffc82a"); r(x + 11, y + 21, 1, 5, "#ffc82a"); } // クレイン軍の はた
      }
    });
  }

  function sakasaLayer(k) { // さかさま どうくつ: 上と 下が かがみの ように 同じ 形 (0: とおい 岩と うかぶ 島 / 1: ちかい 水しょう)
    const h1 = (a, b) => { const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return v - Math.floor(v); };
    return paint(512, 224, (g, p, r) => {
      const both = (x, y, w, h, c) => { r(x, y, w, h, c); r(x, 224 - y - h, w, h, c); };
      for (let x = 0; x < 512; x++) { const a = x / 512 * Math.PI * 2, u = (x * (k ? 9 : 6) / 512) % 1, h = Math.round((k ? 34 : 50) + (1 - Math.abs(u * 2 - 1)) ** 2 * (k ? 24 : 36) + Math.sin(a * 5) * 5); both(x, 224 - h, 1, h, k ? "#1c1440" : "#3e2e70"); both(x, 224 - h, 1, 2, k ? "#3c2c70" : "#5a469a"); }
      if (!k) for (const [cx, cy, w] of [[70, 104, 30], [230, 120, 40], [400, 100, 34]]) for (let d = -w; d <= w; d++) { const h = Math.round((1 - Math.abs(d) / w) * 13 + h1(d >> 2, cx) * 3); r(cx + d, cy - h, 1, h * 2, "#4a3a86"); r(cx + d, cy - h, 1, 2, "#7a66c0"); r(cx + d, cy + h - 2, 1, 2, "#7a66c0"); }
      if (k) for (let i = 0; i < 13; i++) { const x = 18 + i * 39, c = ["#6ae0ff", "#ff8ae0", "#b49aff"][i % 3], n = 12 + Math.floor(h1(i, 4) * 12); for (let d = 0; d < n; d++) { const w = Math.min(4, 1 + (n - d) * 0.4); both(Math.round(x - w / 2), 224 - 40 - d, Math.round(w), 1, d % 5 === 4 ? "#ffffff" : c); } }
      if (!k) for (let i = 0; i < 40; i++) r(Math.floor(h1(i, 1) * 512), 80 + Math.floor(h1(i, 2) * 64), 1, 1, i % 2 ? "#b49aff" : "#6ae0ff");
    });
  }

  function yoganLayer(k) { // よるの ようがん海 (0: ほしと 月 / 1: とおくの 火山 / 2: ようがんの 海の ひかり)
    const h1 = (a, b) => { const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return v - Math.floor(v); };
    return paint(512, 224, (g, p, r) => {
      if (k === 0) {
        for (let i = 0; i < 90; i++) { const x = Math.floor(h1(i, 1) * 512), y = Math.floor(h1(i, 2) * 118); r(x, y, 1, 1, i % 3 ? "#8a86c0" : "#ffffff"); if (i % 14 === 0) { r(x - 1, y, 3, 1, "#d8d4ff"); r(x, y - 1, 1, 3, "#d8d4ff"); } }
        for (let d = -17; d <= 17; d++) { const w = Math.round(Math.sqrt(17 * 17 - d * d)); r(330 - w, 72 + d, w * 2 + 1, 1, "#ffe8b8"); if (d < 14) r(330 - w, 72 + d, Math.max(2, Math.round(w * 0.4)), 1, "#fff8e0"); }
        for (const [a, b, q] of [[336, 66, 4], [326, 80, 3], [339, 79, 2]]) for (let d = -q; d <= q; d++) { const w = Math.round(Math.sqrt(q * q - d * d)); r(a - w, b + d, w * 2 + 1, 1, "#ecc890"); }
      } else if (k === 1) {
        for (const [cx, top, w] of [[90, 92, 86], [250, 122, 60], [400, 104, 78]]) for (let y = top; y < 190; y++) { const u = (y - top) / (190 - top), q = 9 + w * Math.pow(u, 1.35) + h1(y >> 2, cx) * 3; r(Math.round(cx - q), y, Math.round(q * 2), 1, "#1a0c28"); r(Math.round(cx - q), y, 3, 1, "#5a2850"); const s = Math.round(Math.sin(y * 0.16 + cx) * 4); if (u < 0.8) { r(cx + s - 2, y, 5, 1, "#8a2420"); r(cx + s - 1, y, 3, 1, y % 7 < 3 ? "#ffb03a" : "#ff6a24"); } if (y < top + 3) r(cx - 7, y, 15, 1, "#ffb03a"); }
        for (const [cx, top] of [[90, 92], [400, 104]]) for (let q = 0; q < 6; q++) { const R0 = 7 + q * 2, X = cx + q * 7, Y = top - 7 - q * 8; for (let d = -R0; d <= R0; d++) { const w = Math.round(Math.sqrt(R0 * R0 - d * d)); r(X - w, Math.round(Y + d * 0.7), w * 2, 1, q < 2 ? "#5a2440" : "#3a1c40"); } }
      } else for (let y = 176; y < 224; y++) { const u = (y - 176) / 48; r(0, y, 512, 1, u < 0.1 ? "#ff8a3a" : u < 0.3 ? "#d8481c" : "#a82c18"); for (let i = 0; i < 9; i++) { const x = Math.floor(h1(i, y) * 512); r(x, y, 6 + Math.floor(h1(y, i) * 16), 1, h1(i, y + 3) > 0.5 ? "#ffb03a" : "#7a1e18"); } }
    });
  }

  function kouzanLayer(k) { // こうざんの 中 (0: とおい 石の はしらと ようがん / 1: ちかい 岩と ほうせき)
    return paint(512, 224, (g, p, r) => {
      if (!k) for (let i = 0; i < 7; i++) { const x = 20 + i * 73 + (hash(i, 5) % 20), w = 14 + (hash(i, 6) % 14); for (let y = 0; y < 224; y++) { const q = w * (0.55 + 0.75 * Math.pow(Math.abs(y - 112) / 112, 2)); r(Math.round(x - q), y, Math.round(q * 2), 1, "#34182a"); r(Math.round(x - q), y, 3, 1, "#4e2434"); } }
      if (!k) for (let i = 0; i < 3; i++) { const x = 60 + i * 172; for (let y = 0; y < 224; y++) { const wob = Math.round(Math.sin(y / 11 + i) * 2); r(x + wob - 2, y, 13, 1, "#6a1e18"); r(x + wob, y, 9, 1, y % 9 < 3 ? "#ff9a30" : "#d8481a"); if (y % 9 === 1) r(x + wob + 3, y, 3, 1, "#ffe070"); } }
      if (k) for (let x = 0; x < 512; x++) { const a = x / 512 * Math.PI * 2, h = Math.round(34 + Math.sin(a * 3) * 12 + Math.sin(a * 11) * 5 + Math.sin(a * 23) * 3); r(x, 224 - h, 1, h, "#25121e"); r(x, 224 - h, 1, 2, "#5a2c34"); }
      if (k) for (let i = 0; i < 15; i++) { const x = 12 + i * 34 + (hash(i, 8) % 12), y = 224 - 24 - (hash(8, i) % 14), c = ["#5ae0ff", "#ff7ad0", "#c08aff"][i % 3]; for (let d = 0; d < 12; d++) { const w = Math.min(d, 3); r(x - w, y - 8 + d, w * 2 + 1, 1, c); } r(x, y - 5, 1, 7, "#ffffff"); }
    });
  }

  function lavaFallLayer() {
    return paint(512, 224, (g, p, r) => {
      for (let i = 0; i < 4; i++) {
        const x = 50 + i * 128;
        for (let y = 0; y < 224; y++) {
          const wob = Math.round(Math.sin(y / 9 + i) * 1.5);
          r(x + wob - 1, y, 12, 1, "#5a1206");
          r(x + wob, y, 10, 1, y % 7 < 2 ? "#ff9a30" : "#d8401a");
          if (hash(i, y) % 9 === 0) p(x + wob + 3, y, "#ffe070");
        }
      }
    });
  }

  // そらじまの うしろ: 大きな にじ
  function rainbowLayer() {
    return paint(768, 224, (g, p, r) => {
      g.globalAlpha = 0.42;
      ["#ff8a9a", "#ffc08a", "#fff0a0", "#a0f0b0", "#a0d0ff", "#d0b8ff"].forEach((c, k) => { for (let a = 0; a < 1; a += 0.0012) r(Math.round(330 - Math.cos(Math.PI * a) * (230 - k * 6)), Math.round(262 - Math.sin(Math.PI * a) * (214 - k * 6)), 3, 6, c); });
      g.globalAlpha = 1;
    });
  }
  // とおくに うかぶ 島 (木と たき つき。あわい 色)
  function soraIslesLayer() {
    return paint(640, 200, (g, p, r) => {
      g.globalAlpha = 0.5; // 足ばと まちがえない ように うすく
      for (const [cx, cy, w] of [[80, 92, 38], [250, 60, 24], [400, 112, 46], [560, 74, 30]]) {
        for (let y = 0; y < w * 0.8; y++) { const hw = Math.round(w * Math.pow(1 - y / (w * 0.8), 0.7)); r(cx - hw, cy + y, hw * 2, 1, "#b8b4d0"); r(cx - hw, cy + y, hw, 1, "#ccc4dc"); }
        r(cx - w, cy - 3, w * 2, 5, "#84ccA8"); r(cx - w + 3, cy - 5, w * 2 - 6, 3, "#9ce0b4");
        for (const d of [-0.5, 0.35]) { const x = Math.round(cx + d * w); r(x - 1, cy - 10, 2, 6, "#a89ab8"); for (let y = -5; y < 5; y++) { const q = Math.round(Math.sqrt(25 - y * y) * 1.2); r(x - q, cy - 14 + y, q * 2, 1, y < -1 ? "#9ce0b4" : "#7cc4a4"); } }
        if (w > 35) r(cx + w - 14, cy - 2, 5, 56, "#d8f4ff");
      }
    });
  }
  // いせきの 中: 石の かべ、コケの はしら、むかしの 人が かいた 絵 (ポポ・ズドン・お日さま・はっぱ)
  function isekiLayer() {
    return paint(384, 224, (g, p, r) => {
      for (let y = 0; y < 10; y++) for (let x = -1; x < 9; x++) {
        const bx = x * 48 + (y % 2) * 24, by = y * 23, c = hash(x + 21, y);
        r(bx, by, 47, 22, c > 0.75 ? "#4a5c50" : "#425248"); r(bx, by, 47, 1, "#55685a"); r(bx, by + 22, 48, 1, "#2c3a34"); r(bx + 47, by, 1, 23, "#2c3a34");
        if (c < 0.22) for (let k = 0; k < 14; k++) r(bx + 4 + k * 2, by, 2, 2 + (k * 5) % 7, "#4a7a4a");
      }
      for (const x of [20, 212]) {
        r(x, 0, 28, 224, "#26322c"); r(x + 2, 0, 24, 224, "#66786a"); r(x + 4, 0, 5, 224, "#82948a"); r(x + 21, 0, 5, 224, "#50625a");
        for (let y = 18; y < 220; y += 40) { r(x - 2, y, 32, 8, "#26322c"); r(x - 1, y + 1, 30, 6, "#7a8c7c"); r(x - 1, y + 1, 30, 2, "#96a896"); }
        for (let y = 0; y < 224; y++) if (y % 90 < 60) r(Math.round(x + 14 + Math.sin(y / 11) * 10), y, 3, 1, y % 9 < 3 ? "#7ac85a" : "#3e8a48");
      }
      const C = "#b89a5a", D = "#36463e";
      const pic = [
        (x, y) => { r(x + 5, y, 2, 6, C); r(x + 17, y, 2, 6, C); r(x + 3, y + 6, 18, 16, C); r(x + 8, y + 9, 8, 8, D); r(x + 11, y + 11, 3, 4, C); for (let q = 0; q < 4; q++) r(x + 3 + q * 5, y + 22, 3, 5, C); }, // ポポ
        (x, y) => { r(x, y + 2, 24, 24, C); r(x + 3, y + 5, 18, 18, D); r(x + 8, y + 10, 8, 8, C); r(x + 11, y + 13, 2, 2, D); for (let q = 0; q < 4; q++) { r(x + 2 + q * 6, y, 2, 2, C); r(x + 2 + q * 6, y + 26, 2, 2, C); } }, // ズドンブロック
        (x, y) => { r(x + 8, y + 9, 9, 9, C); for (const [a, b] of [[11, 1], [11, 21], [1, 12], [21, 12], [4, 4], [18, 4], [4, 19], [18, 19]]) r(x + a, y + b, 3, 3, C); }, // お日さま
        (x, y) => { r(x + 11, y + 6, 2, 21, C); for (let q = 0; q < 4; q++) { r(x + 3 + q, y + 8 + q * 4, 8 - q, 2, C); r(x + 13, y + 6 + q * 4, 8 - q, 2, C); } }, // はっぱ
      ];
      for (const [x0, s] of [[62, 0], [254, 2]]) { r(x0 - 4, 76, 128, 48, "#26322c"); r(x0 - 2, 78, 124, 44, D); r(x0 - 2, 78, 124, 1, "#5a6e60"); for (let k = 0; k < 4; k++) pic[(k + s) % 4](x0 + 4 + k * 30, 87); }
    });
  }
  // ジャングル: 0 = とおい 森と いせき、1 = まん中の 木、2 = 手前の 大きな みき と シダ
  function jungleLayer(k) {
    return paint(512, 224, (g, p, r) => {
      const blob = (x, y, rx, ry, c) => { for (let d = -Math.floor(ry); d <= ry; d++) { const q = Math.round(rx * Math.sqrt(Math.max(0, 1 - (d / (ry + 0.5)) ** 2))); for (const o of [-512, 0, 512]) r(Math.round(x) - q + o, Math.round(y) + d, q * 2 + 1, 1, c); } };
      if (k === 0) {
        for (let i = 0; i < 18; i++) blob(i * 29, 118 + (i * 31) % 20, 24, 17, "#94d4a8");
        r(0, 126, 512, 98, "#94d4a8");
        for (let q = 0; q < 6; q++) { r(300 - 44 + q * 7, 126 - q * 11, 88 - q * 14, 12, "#a8c8a4"); r(300 - 44 + q * 7, 126 - q * 11, 88 - q * 14, 2, "#c4dcb4"); } // いせき
        r(293, 58, 14, 13, "#a8c8a4"); r(297, 62, 6, 9, "#7cb498");
        r(110, 84, 16, 80, "#d4f8f4"); for (let y = 86; y < 160; y += 7) r(112 + (y * 5) % 11, y, 1, 5, "#ffffff"); // たき
        for (let i = 0; i < 18; i++) blob(i * 29 + 12, 152 + (i * 17) % 14, 25, 15, "#80c89a");
        r(0, 158, 512, 66, "#80c89a");
      } else if (k === 1) {
        for (const [x, w] of [[50, 9], [160, 12], [262, 8], [350, 11], [450, 10]]) { r(x, 20, w, 204, "#5a9a78"); r(x, 20, 2, 204, "#74b08a"); for (const [dx, dy, a] of [[-16, 26, 28], [18, 22, 30], [2, 12, 32]]) blob(x + dx, dy, a, 13, "#4e9e70"); blob(x - 8, 14, 20, 6, "#6ab884"); }
        for (let i = 0; i < 22; i++) blob(i * 24, 186 + (i * 19) % 13, 20, 14, "#56a676");
        r(0, 192, 512, 32, "#56a676");
      } else {
        for (const [x, w] of [[96, 22], [318, 26]]) {
          for (let y = 0; y < 224; y++) { const e = y > 170 ? Math.round((y - 170) ** 2 / 110) : 0; r(x - e, y, w + e * 2, 1, "#3a6e54"); r(x - e, y, 4, 1, "#508a66"); if (y % 13 < 2) r(x + 7 + y % 5, y, 6, 1, "#2c5a46"); }
          for (const [dx, dy, a] of [[-26, 14, 36], [30, 10, 38], [4, 4, 44]]) blob(x + w / 2 + dx, dy, a, 13, "#2f7a4e");
          for (const dx of [-34, 40]) for (let y = 16; y < 60 + dx % 7 * 4; y++) r(Math.round(x + dx + Math.sin(y / 9) * 2), y, 2, 1, y % 8 < 2 ? "#5cae62" : "#2f7a4e");
        }
        for (let i = 0; i < 16; i++) { const x = i * 32 + (i * 13) % 9; for (let a = -3; a <= 3; a++) for (let q = 0; q < 24; q++) { const xx = (x + a * q * 0.34 + 512) % 512, y = 218 - q * (1.15 - Math.abs(a) * 0.17) + q * q * Math.abs(a) * 0.011; r(Math.round(xx), Math.round(y), 2, 2, a % 2 ? "#357f50" : "#43945a"); } } // シダ
      }
    });
  }
  // 夜の ジャングル: 6-1 の 森を 夜の 色に そめて、月と 星
  function nightJungleLayer(k) {
    const src = jungleLayer(k);
    return paint(512, 224, (g, p, r) => {
      if (k === 0) { for (let i = 0; i < 70; i++) r((i * 97) % 512, (i * 53) % 110, i % 9 ? 1 : 2, i % 9 ? 1 : 2, i % 3 ? "#8a9ac8" : "#e8f0ff"); }
      const c = document.createElement("canvas"); c.width = 512; c.height = 224; const q = c.getContext("2d");
      q.drawImage(src, 0, 0); q.globalCompositeOperation = "source-atop"; q.fillStyle = ["rgba(22,38,84,0.80)", "rgba(16,30,66,0.78)", "rgba(10,20,46,0.72)"][k]; q.fillRect(0, 0, 512, 224);
      g.drawImage(c, 0, 0);
      if (k === 0) for (let d = -17; d <= 17; d++) { const w = Math.round(Math.sqrt(17 * 17 - d * d)); r(210 - w, 50 + d, w * 2 + 1, 1, "#fff4c8"); if (Math.abs(d + 5) < 4) r(203, 50 + d, 6, 1, "#e8d8a0"); if (Math.abs(d - 7) < 3) r(214, 50 + d, 5, 1, "#e8d8a0"); }
    });
  }
  function islandsLayer() {
    return paint(512, 120, (g, p, r) => {
      const isl = [[60, 70, 40], [230, 50, 28], [380, 80, 50]];
      for (const [cx, cy, w] of isl) {
        r(cx - w, cy, w * 2, 4, "#8ad0a0");
        for (let y = 4; y < 22; y++) {
          const hw = Math.round(w * (1 - y / 22));
          r(cx - hw, cy + y, hw * 2, 1, "#b8c8e8");
        }
      }
    });
  }

  // 池の中: 上から さしこむ 光と、ゆれる 水草のかげ
  function pondLayer() {
    return paint(384, 224, (g, p, r) => {
      // 光の すじ
      g.fillStyle = "rgba(255,255,255,0.07)";
      for (const [x, w] of [[40, 18], [130, 10], [220, 24], [320, 12]]) {
        g.beginPath(); g.moveTo(x, 0); g.lineTo(x + w, 0); g.lineTo(x + w + 50, 224); g.lineTo(x + 30, 224); g.fill();
      }
      // 水面の ゆらゆら
      for (let x = 0; x < 384; x += 2) {
        const y = 3 + Math.round(Math.sin(x * 0.12) * 1.5);
        r(x, 0, 2, y, "#8ad8ff");
        r(x, y, 2, 1, "#c8f0ff");
      }
      // 水草 (遠くの かげ)
      for (const [x, h] of [[20, 70], [34, 50], [96, 90], [110, 60], [190, 76], [262, 96], [276, 66], [350, 80]]) {
        for (let y = 0; y < h; y++) {
          const sx = x + Math.round(Math.sin(y * 0.15 + x) * 3);
          r(sx, 224 - 32 - y, 4, 1, y % 9 < 5 ? "#1e6a8a" : "#1a5e7c");
        }
      }
    });
  }

  // ゆうやけの 海: 水平線の むこうに しずむ 太陽、海に うつる 光の 道、とおくの 島
  function seaLayer() {
    return paint(384, 224, (g, p, r) => {
      const hz = 120; // 水平線
      // 太陽
      g.fillStyle = "#ffe8a0"; g.beginPath(); g.arc(250, hz - 6, 26, 0, Math.PI * 2); g.fill();
      g.fillStyle = "#fff6d0"; g.beginPath(); g.arc(250, hz - 6, 20, 0, Math.PI * 2); g.fill();
      // とおくの 島と ヤシの木
      g.fillStyle = "#c06a7a";
      g.beginPath(); g.ellipse(70, hz, 46, 12, 0, Math.PI, 0); g.fill();
      g.beginPath(); g.ellipse(340, hz, 30, 7, 0, Math.PI, 0); g.fill();
      r(84, hz - 26, 2, 16, "#a85a6a");
      for (const [dx, dy] of [[-8, 0], [-4, -2], [0, -3], [4, -2], [8, 0]]) r(85 + dx - 2, hz - 27 + dy, 5, 2, "#a85a6a");
      // 海
      for (let y = hz; y < 224; y++) {
        const k = (y - hz) / (224 - hz);
        const c = k < 0.25 ? "#e87a8a" : k < 0.5 ? "#c06a9a" : k < 0.75 ? "#8a5aa8" : "#5a4a9a";
        r(0, y, 384, 1, c);
      }
      // 光の 道 (太陽の 下)
      for (let y = hz + 2; y < 224; y += 3) {
        const w = 10 + (y - hz) * 0.5;
        for (let x = -w; x < w; x += 6) if (hash(x | 0, y) % 3) r(Math.round(250 + x), y, 4, 1, y < hz + 40 ? "#fff6c0" : "#ffd0a0");
      }
      // 波の しろい すじ
      for (let i = 0; i < 40; i++) r(hash(i, 7) % 384, hz + 4 + (hash(7, i) % 100), 6, 1, "rgba(255,255,255,0.35)");
    });
  }

  function stormSeaLayer() { // くもり空: 雲の すきまの 夕日と、とおくの 船
    return paint(384, 224, (g, p, r) => {
      const hz = 132, e = (x, y, rx, ry, c) => { g.fillStyle = c; g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); g.fill(); };
      e(250, 118, 20, 20, "#ffd8a0"); e(250, 118, 15, 15, "#fff0c8");
      for (const [y, c, n] of [[30, "#3a3a5a", 9], [52, "#4e4a70", 8], [86, "#7a6a90", 6]]) for (let i = 0; i < n; i++) { const x = (i * 384) / n + (y % 17); for (const q of [-384, 0, 384]) { e(x + q, y, 34, 11, c); e(x + 14 + q, y - 7, 18, 10, c); } }
      for (let y = hz; y < 224; y++) { const k = (y - hz) / 92; r(0, y, 384, 1, k < 0.1 ? "#a08a9a" : k < 0.3 ? "#6a7a9c" : k < 0.6 ? "#4a6a94" : "#34587f"); }
      for (let y = hz + 2; y < 224; y += 3) { const w = 8 + (y - hz) * 0.35; for (let x = -w; x < w; x += 6) if (hash(x | 0, y) % 3) r(Math.round(250 + x), y, 4, 1, "#ffd8a8"); }
      for (let i = 0; i < 50; i++) r(hash(i, 7) % 384, hz + 4 + (hash(7, i) % 86), 6, 1, "rgba(255,255,255,0.25)");
      for (const [x, s] of [[60, 1], [330, 0.7]]) { const c = "#4a4668"; for (let k = 0; k < 6; k++) r(Math.round(x - (30 - k) * s), hz - 6 + k, Math.round((60 - k * 2) * s), 1, c); r(Math.round(x - 10 * s), hz - 14, Math.round(20 * s), 8, c); r(Math.round(x - 3 * s), hz - 22, Math.round(5 * s), 9, c); r(Math.round(x + 14 * s), hz - 10, Math.round(14 * s), 2, c); }
    });
  }
  function summerSeaLayer() { // 夏の 海: 入道雲と みどりの 島
    return paint(384, 224, (g, p, r) => {
      const hz = 128, e = (x, y, rx, ry, c) => { g.fillStyle = c; g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); g.fill(); };
      e(60, 40, 17, 17, "#fff2a0"); e(60, 40, 13, 13, "#fffbe0");
      for (const [k, c] of [[3, "#c8e4f8"], [0, "#ffffff"]]) for (const [x, y, q] of [[230, 116, 24], [256, 104, 26], [284, 92, 28], [306, 76, 22], [326, 96, 24], [350, 112, 22], [200, 122, 14]]) e(x + k, y + k, q, q * 0.8, c);
      r(0, hz - 1, 384, 97, "#4ab4ec"); 
      for (const [x, w, h] of [[112, 44, 24], [360, 34, 15]]) { g.fillStyle = "#4aa87a"; g.beginPath(); g.ellipse(x, hz, w, h, 0, Math.PI, 0); g.fill(); g.fillStyle = "#6ac890"; g.beginPath(); g.ellipse(x - 8, hz, w * 0.6, h * 0.75, 0, Math.PI, 0); g.fill(); r(x - w, hz - 2, w * 2, 2, "#ffeab0"); }
      for (let y = hz; y < 224; y++) { const k = (y - hz) / 96; r(0, y, 384, 1, k < 0.12 ? "#6ad0f4" : k < 0.35 ? "#4abaf0" : k < 0.65 ? "#38a4e8" : "#2c90dc"); }
      for (let i = 0; i < 70; i++) r(hash(i, 7) % 384, hz + 3 + (hash(7, i) % 90), 4 + (i % 3) * 3, 1, "rgba(255,255,255,0.5)");
    });
  }

  // 雪山: とがった 山に 白い 雪の ぼうし、ふもとに もみの木の かげ
  function snowPeaksLayer() {
    return paint(512, 152, (g, p, r) => {
      const peaks = [[60, 40, 70, "#7a92c0"], [170, 20, 90, "#6a84b4"], [300, 50, 70, "#7a92c0"], [420, 26, 86, "#6a84b4"]];
      for (const [cx, top, half, col] of peaks) {
        for (let y = top; y < 152; y++) {
          const w = ((y - top) / (152 - top)) * half * 1.6;
          for (let x = -w; x <= w; x++) {
            const xx = Math.round(cx + x + 512) % 512;
            const snowy = y < top + 30 + Math.sin(x * 0.4) * 4;
            p(xx, y, snowy ? (x < 0 ? "#ffffff" : "#dce8f8") : x < 0 ? col : "#5a72a0");
          }
        }
      }
      for (let i = 0; i < 40; i++) { // もみの木の かげ
        const x = (i * 53) % 512, h = 14 + (i * 7) % 12;
        for (let k = 0; k < h; k++) r((x - Math.floor(k / 2) + 512) % 512, 152 - k, k + 1, 1, "#4a6090");
      }
    });
  }

  // さばくの おく: 大きな お日さまと とおくの ピラミッド、なみの ような 砂丘
  function desertFarLayer(noSun) {
    return paint(512, 160, (g, p, r) => {
      // お日さま (4-3 は お日さまが てきに なるので、はいけいには かかない)
      if (!noSun) for (const [rad, a] of [[34, 0.12], [26, 0.2], [20, 0.35]]) { g.fillStyle = `rgba(255,240,170,${a})`; g.beginPath(); g.arc(400, 40, rad, 0, Math.PI * 2); g.fill(); }
      if (!noSun) { g.fillStyle = "#fff6c8"; g.beginPath(); g.arc(400, 40, 15, 0, Math.PI * 2); g.fill(); }
      // ピラミッド (ひだりが ひなた、みぎが かげ)
      for (const [cx, base, hgt] of [[120, 150, 70], [190, 150, 44], [330, 150, 56]]) {
        for (let y = 0; y < hgt; y++) {
          const w = Math.round(y * 1.05);
          r(cx - w, base - hgt + y, w, 1, "#e8c078");
          r(cx, base - hgt + y, w + 1, 1, "#b88a48");
          if (y % 6 === 5) { r(cx - w, base - hgt + y, w, 1, "#d0a860"); r(cx, base - hgt + y, w + 1, 1, "#a07838"); }
        }
      }
      // とおくの 砂丘
      for (let x = 0; x < 512; x++) {
        const y = Math.round(132 + Math.sin(x * 0.0123) * 8 + Math.sin(x * 0.037 + 1) * 4);
        r(x, y, 1, 160 - y, "#e8c888");
        p(x, y, "#f8e0a8");
      }
    });
  }
  function desertNearLayer() {
    return paint(512, 120, (g, p, r) => {
      for (let x = 0; x < 512; x++) {
        const y = Math.round(60 + Math.sin(x * 0.0245 + 2) * 14 + Math.sin(x * 0.061) * 5);
        const shade = Math.cos(x * 0.0245 + 2) * 14 + Math.cos(x * 0.061) * 5 * 2.5 < 0;
        r(x, y, 1, 120 - y, shade ? "#d8a860" : "#f0c878");
        p(x, y, "#fff0c0");
      }
      // サボテンの かげ
      for (const [cx, h] of [[40, 26], [170, 18], [300, 30], [430, 22]]) {
        const by = Math.round(60 + Math.sin(cx * 0.0245 + 2) * 14 + Math.sin(cx * 0.061) * 5) + 2;
        r(cx - 2, by - h, 5, h, "#6a8a4a");
        r(cx - 8, by - h + 8, 3, 8, "#6a8a4a"); r(cx - 8, by - h + 14, 8, 3, "#6a8a4a");
        r(cx + 6, by - h + 4, 3, 8, "#6a8a4a"); r(cx + 2, by - h + 10, 7, 3, "#6a8a4a");
        r(cx - 1, by - h, 1, h, "#8aaa5a");
      }
    });
  }

  // こおりの どうくつの おく: 大きな こおりの けっしょうと、天じょうから たれる つらら
  function iceCaveLayer(near) {
    return paint(512, 224, (g, p, r) => {
      const n = near ? 9 : 14;
      for (let i = 0; i < n; i++) {
        const cx = (hash(i, near ? 31 : 17) * 7) % 512, h = (near ? 40 : 60) + (hash(near ? 5 : 3, i) % (near ? 50 : 80));
        const w = 8 + (hash(i, 9) % (near ? 10 : 16));
        const lean = ((hash(i, 2) % 9) - 4) / 10;
        const base = 224, col = near ? ["#2a5a9a", "#3a78b8", "#7ac0f0"] : ["#14305e", "#1c4074", "#3a6aa8"];
        for (let y = 0; y < h; y++) {
          const k = y < h * 0.25 ? y / (h * 0.25) : 1;
          const half = Math.max(1, Math.round(w * k));
          const x0 = Math.round(cx + lean * (h - y) - half);
          for (let x = 0; x < half * 2; x++) p((x0 + x + 512) % 512, base - h + y, x < half * 0.6 ? col[1] : x < half * 1.4 ? col[0] : col[0]);
          p((x0 + 1 + 512) % 512, base - h + y, col[2]);
        }
      }
      // 天じょうの つらら
      for (let x = 0; x < 512; x += near ? 11 : 7) {
        const len = (near ? 10 : 6) + (hash(x, near ? 8 : 4) % (near ? 34 : 22));
        for (let y = 0; y < len; y++) {
          const w = Math.max(0, Math.round((near ? 4 : 3) * (1 - y / len)));
          r(x - w, y, w * 2 + 1, 1, near ? "#4a88c8" : "#1e3c6c");
          if (near && w > 0) p(x - w, y, "#a8e0ff");
        }
      }
      // きらきら
      for (let i = 0; i < (near ? 24 : 50); i++) {
        const x = (hash(i, near ? 71 : 77) * 13) % 512, y = 30 + (hash(near ? 71 : 77, i) % 170);
        const c = i % 3 ? "#bfeaff" : "#ffffff";
        p(x, y, c);
        if (i % 4 === 0) { p(x - 1, y, c); p(x + 1, y, c); p(x, y - 1, c); p(x, y + 1, c); }
      }
    });
  }

  // オバケやしきの おく: しまもようの かべ紙、月と 雪が 見える まど、がくぶち、しょく台
  function obakeLayer() {
    return paint(512, 224, (g, p, r) => {
      r(0, 0, 512, 224, "#1c1034");
      for (let x = 0; x < 512; x += 16) { r(x, 0, 8, 224, "#21143e"); r(x + 3, 0, 1, 224, "#2a1a4a"); }
      for (let x = 0; x < 512; x += 16) for (let y = 8; y < 224; y += 24) { r(x + 10, y, 3, 3, "#33215a"); r(x + 11, y - 1, 1, 5, "#33215a"); r(x + 9, y + 1, 5, 1, "#33215a"); }
      r(0, 150, 512, 4, "#3a2418"); r(0, 154, 512, 70, "#2a1a14");
      for (let x = 0; x < 512; x += 24) r(x, 154, 1, 70, "#1a100c");
      // まど (月と 雪)
      for (const wx of [40, 296]) {
        r(wx - 2, 28, 68, 96, "#0a0614"); r(wx, 30, 64, 92, "#1a2a5a");
        for (let i = 0; i < 30; i++) r(wx + 2 + (hash(i, wx) % 60), 32 + (hash(wx, i) % 86), 1, 1, "#ffffff");
        g.fillStyle = "#fff8d8"; g.beginPath(); g.arc(wx + 44, 54, 10, 0, Math.PI * 2); g.fill();
        g.fillStyle = "#1a2a5a"; g.beginPath(); g.arc(wx + 49, 51, 9, 0, Math.PI * 2); g.fill();
        g.fillStyle = "#4a5a8a"; g.beginPath(); g.moveTo(wx, 122); g.lineTo(wx + 22, 92); g.lineTo(wx + 40, 108); g.lineTo(wx + 52, 96); g.lineTo(wx + 64, 110); g.lineTo(wx + 64, 122); g.fill();
        r(wx + 31, 30, 2, 92, "#3a2418"); r(wx, 74, 64, 2, "#3a2418");
        g.fillStyle = "#3a2418"; g.beginPath(); g.moveTo(wx - 4, 30); g.quadraticCurveTo(wx + 32, 6, wx + 68, 30); g.lineTo(wx + 68, 34); g.quadraticCurveTo(wx + 32, 12, wx - 4, 34); g.fill();
        r(wx - 6, 122, 76, 5, "#4a3020");
        // ぼろぼろの カーテン
        for (const [cx, d] of [[wx - 2, 1], [wx + 66, -1]]) for (let k = 0; k < 14; k++) r(cx - (d < 0 ? 13 - k : 0) + (d < 0 ? 0 : 0), 30 + k * 4, 14 - k, 4, k % 2 ? "#5a1a2a" : "#6a2234");
      }
      // がくぶち (目が ぎょろり)
      for (const [fx, fy] of [[176, 46], [430, 60]]) {
        r(fx - 3, fy - 3, 42, 50, "#c89a3a"); r(fx - 1, fy - 1, 38, 46, "#7a5418"); r(fx, fy, 36, 44, "#2a3a2a");
        g.fillStyle = "#4a6a4a"; g.beginPath(); g.ellipse(fx + 18, fy + 26, 11, 13, 0, 0, Math.PI * 2); g.fill();
        r(fx + 11, fy + 22, 5, 4, "#ffffff"); r(fx + 20, fy + 22, 5, 4, "#ffffff"); r(fx + 13, fy + 23, 2, 2, "#d03a3a"); r(fx + 22, fy + 23, 2, 2, "#d03a3a");
        r(fx + 13, fy + 32, 10, 2, "#1a2a1a");
      }
      // くもの す
      g.strokeStyle = "rgba(200,190,230,0.35)"; g.lineWidth = 1;
      for (const [sx, sy] of [[0, 0], [250, 0]]) {
        for (let k = 1; k <= 4; k++) { g.beginPath(); g.arc(sx, sy, k * 9, 0, Math.PI / 2); g.stroke(); }
        for (let a = 0; a <= 4; a++) { g.beginPath(); g.moveTo(sx, sy); g.lineTo(sx + Math.cos(a * Math.PI / 8) * 40, sy + Math.sin(a * Math.PI / 8) * 40); g.stroke(); }
      }
    });
  }

  // ピラミッドの かべ: 石の だんと、ポポたちの かべ絵
  function pyramidLayer() {
    return paint(384, 224, (g, p, r) => {
      for (let y = 0; y < 14; y++) for (let x = -1; x < 12; x++) {
        const bx = x * 32 + (y % 2) * 16, by = y * 16, c = hash(x + 40, y) % 5;
        r(bx, by, 31, 15, c ? "#5a4028" : "#644a2e"); r(bx, by, 31, 1, "#6e5434"); r(bx, by + 15, 32, 1, "#3e2a18"); r(bx + 31, by, 1, 16, "#3e2a18");
      }
      for (const x of [24, 216]) { // はしら
        r(x, 60, 22, 164, "#2e1e12"); r(x + 2, 60, 18, 164, "#7a5c36"); r(x + 4, 60, 4, 164, "#94744a");
        for (let y = 76; y < 220; y += 28) { r(x, y, 22, 7, "#2e1e12"); r(x + 1, y + 1, 20, 5, (y / 28 | 0) % 2 ? "#3a8a8a" : "#a84a3a"); }
      }
      const C = "#a8844a", glyph = (x, y, k) => {
        if (k === 0) { r(x + 2, y, 1, 4, C); r(x + 9, y, 1, 4, C); r(x + 1, y + 4, 10, 8, C); r(x + 4, y + 6, 4, 3, "#4a3420"); for (let q = 0; q < 4; q++) r(x + 1 + q * 3, y + 12, 1, 3, C); } // ポポ
        else if (k === 1) for (let q = 0; q < 8; q++) r(x + 6 - q, y + 3 + q, q * 2 + 1, 1, C); // ピラミッド
        else if (k === 2) for (let q = 0; q < 3; q++) for (let w = 0; w < 13; w++) r(x + w, y + 4 + q * 4 + (w % 4 < 2 ? 0 : 1), 1, 1, "#5a9ab8"); // 水
        else { r(x + 4, y + 4, 5, 5, C); r(x + 6, y, 1, 3, C); r(x + 6, y + 10, 1, 3, C); r(x, y + 6, 3, 1, C); r(x + 10, y + 6, 3, 1, C); } // お日さま
      };
      for (const x0 of [66, 258]) {
        r(x0 - 4, 72, 124, 48, "#3e2a18"); r(x0 - 2, 74, 120, 44, "#4a3420");
        for (let k = 0; k < 12; k++) glyph(x0 + 4 + (k % 6) * 19, 78 + (k / 6 | 0) * 20, hash(k, x0) % 4);
      }
    });
  }

  // かみなりの お城の かべ: 大きな まどの むこうに あらしの 空
  function raijoLayer() {
    return paint(384, 224, (g, p, r) => {
      for (let y = 0; y < 14; y++) for (let x = -1; x < 12; x++) { const bx = x * 32 + (y % 2) * 16, by = y * 16; r(bx, by, 31, 15, hash(x + 9, y) % 4 ? "#2a2650" : "#312c5a"); r(bx, by, 31, 1, "#3a3568"); r(bx, by + 15, 32, 1, "#1a1636"); }
      for (const x0 of [40, 168, 296]) { // まど
        const w = 56;
        const arch = (y) => (y < 28 ? Math.round(28 - Math.sqrt(784 - (28 - y) ** 2)) : 0);
        for (let y = 0; y < 100; y++) r(x0 + arch(y) - 4, 55 + y, w - arch(y) * 2 + 8, 4, "#14102a");
        for (let y = 0; y < 100; y++) { const q = arch(y); r(x0 + q, 58 + y, w - q * 2, 1, y < 34 ? "#4a4684" : y < 66 ? "#5c589c" : "#7470b0"); }
        for (const [cx, cy, rr] of [[12, 34, 11], [28, 28, 14], [44, 36, 11], [20, 74, 9], [38, 78, 10]]) for (let d = -rr * 0.6; d <= rr * 0.6; d++) { const q = Math.round(rr * Math.sqrt(1 - (d / (rr * 0.65)) ** 2)); const a = Math.max(x0 + 1, x0 + cx - q), b = Math.min(x0 + w - 1, x0 + cx + q); r(a, 58 + cy + Math.round(d), b - a, 1, d > 2 ? "#343064" : "#3e3a74"); }
        if (x0 !== 168) [[0, 0], [-3, 5], [-6, 10], [0, 12], [-3, 17], [-6, 22], [-9, 27]].forEach(([a, b]) => r(x0 + 34 + a, 100 + b, 4, 6, "#ffe88a"));
        r(x0 + w / 2 - 2, 58, 4, 100, "#14102a"); r(x0, 106, w, 4, "#14102a"); r(x0 - 6, 156, w + 12, 7, "#14102a"); r(x0 - 5, 157, w + 10, 4, "#6a669c");
      }
      for (const x of [118, 246, 374]) for (const q of [x, x - 384]) { // 金ぞくの はしらと いなずま マーク
        r(q - 12, 30, 24, 194, "#14102a"); r(q - 10, 30, 20, 194, "#4a4878"); r(q - 8, 30, 4, 194, "#6a68a0");
        r(q - 14, 92, 28, 26, "#14102a"); r(q - 12, 94, 24, 22, "#5e5c90"); r(q, 96, 5, 7, "#ffd23a"); r(q - 5, 102, 11, 4, "#ffd23a"); r(q - 5, 106, 5, 7, "#ffd23a");
      }
    });
  }

  // せんやの さばく: ほし、三日月、たまねぎ やねの まちの かげ (まどの あかり)
  function arabianSkyLayer() {
    return paint(512, 224, (g, p, r) => {
      for (let i = 0; i < 90; i++) { const x = (i * 97) % 512, y = (i * 53) % 118; p(x, y, i % 5 === 0 ? "#ffe89a" : "#ffffff"); if (i % 17 === 0) { p(x - 1, y, "#b8a8e8"); p(x + 1, y, "#b8a8e8"); p(x, y - 1, "#b8a8e8"); p(x, y + 1, "#b8a8e8"); } }
      for (const [rad, a] of [[40, 0.08], [30, 0.12]]) { g.fillStyle = `rgba(255,240,180,${a})`; g.beginPath(); g.arc(300, 48, rad, 0, Math.PI * 2); g.fill(); }
      for (let y = -20; y <= 20; y++) for (let x = -20; x <= 20; x++) if (x * x + y * y <= 380 && (x - 9) ** 2 + (y + 4) ** 2 > 270) p(300 + x, 48 + y, x < -10 ? "#fffbe0" : "#ffe89a");
    });
  }
  function arabianTownLayer(far) {
    return paint(512, 120, (g, p, r) => {
      const C = far ? "#3e2468" : "#28164e", L1 = far ? "#4e3080" : "#382064";
      const dome = (cx, by, rr) => {
        for (let k = 0; k < rr * 2; k++) {
          const u = k / (rr * 2), w = Math.round(rr * (u < 0.55 ? Math.sin((u / 0.55) * 1.3 + 0.5) : Math.pow(1 - (u - 0.55) / 0.45, 1.25)));
          r(cx - w, by - k, w * 2, 1, C); r(cx - w, by - k, Math.max(1, Math.round(w * 0.3)), 1, L1);
        }
        r(cx, by - rr * 2 - 5, 1, 6, C);
      };
      for (let i = 0; i < 16; i++) {
        const x = i * 32, h = 24 + ((i * 37) % 34) + (far ? 14 : 0), w = 18 + ((i * 13) % 15);
        r(x, 120 - h, w, h, C); r(x, 120 - h, 2, h, L1);
        if (i % 3 !== 1) dome(x + Math.floor(w / 2), 120 - h, Math.floor(w * 0.4)); else for (let k = 0; k < w; k += 5) r(x + k, 116 - h, 3, 4, C);
        for (let k = 0; k < 3; k++) if ((i * 7 + k * 5) % 4) { const wx = x + 5 + (k * 7) % (w - 7), wy = 126 - h + k * 9; r(wx, wy, 3, 4, (i + k) % 3 ? "#ffc85a" : "#ff9a5a"); p(wx + 1, wy - 1, "#ffc85a"); }
      }
      r(0, 112, 512, 8, C);
    });
  }

  THEMES.desertsun = THEMES.desert; // 4-3: はいけいに お日さまが いない さばく
  function buildBackground(themeName) {
    const th = THEMES[themeName];
    const layers = [];
    if (themeName === "grass") {
      layers.push({ c: cloudsLayer("#ffffff", "#d8ecff", 6, 1), par: 0.15, y: 8 });
      layers.push({ c: hillsLayer(th), par: 0.35, y: 104 });
    } else if (themeName === "cave") {
      layers.push({ c: caveLayer(), par: 0.3, y: 0 });
    } else if (themeName === "sky") {
      layers.push({ c: islandsLayer(), par: 0.1, y: 60 });
      layers.push({ c: cloudsLayer("#ffffff", "#e0f0ff", 7, 5, 100), par: 0.25, y: 100 });
      layers.push({ c: cloudsLayer("#f4faff", "#d0e6ff", 4, 9), par: 0.45, y: 10 });
    } else if (themeName === "sora") {
      layers.push({ c: rainbowLayer(), par: 0.04, y: 0 });
      layers.push({ c: soraIslesLayer(), par: 0.12, y: 20 });
      layers.push({ c: cloudsLayer("#ffffff", "#dcecff", 6, 5, 100), par: 0.22, y: 20 });
      layers.push({ c: cloudsLayer("#ffffff", "#c8e2fc", 13, 9, 74), par: 0.4, y: 156 });
    } else if (themeName === "iseki") {
      layers.push({ c: isekiLayer(), par: 0.5, y: 0 });
    } else if (themeName === "jungle") {
      layers.push({ c: jungleLayer(0), par: 0.08, y: 0 });
      layers.push({ c: jungleLayer(1), par: 0.2, y: 0 });
      layers.push({ c: jungleLayer(2), par: 0.36, y: 0 });
    } else if (themeName === "kichi") {
      [0.08, 0.2, 0.36].forEach((par, k) => layers.push({ c: nightJungleLayer(k), par, y: 0 }));
    } else if (themeName === "onsen") {
      layers.push({ c: cloudsLayer("#f0a8a8", "#c87890", 5, 7, 60), par: 0.05, y: 0 });
      layers.push({ c: valleyLayer(0), par: 0.12, y: 0 });
      layers.push({ c: valleyLayer(1), par: 0.26, y: 0 });
    } else if (themeName === "kouzan") {
      layers.push({ c: kouzanLayer(0), par: 0.14, y: 0 });
      layers.push({ c: kouzanLayer(1), par: 0.34, y: 0 });
    } else if (themeName === "subway") {
      layers.push({ c: subwayLayer(0), par: 0.35, y: 0 });
      layers.push({ c: subwayLayer(1), par: 0.62, y: 0 });
    } else if (themeName === "city") {
      layers.push({ c: cityLayer(0), par: 0.05, y: 0 });
      layers.push({ c: cityLayer(1), par: 0.14, y: 0 });
      layers.push({ c: cityLayer(2), par: 0.32, y: 0 });
    } else if (themeName === "sakasa") {
      layers.push({ c: sakasaLayer(0), par: 0.12, y: 0 });
      layers.push({ c: sakasaLayer(1), par: 0.3, y: 0 });
    } else if (themeName === "yogan") {
      layers.push({ c: yoganLayer(0), par: 0.03, y: 0 });
      layers.push({ c: yoganLayer(1), par: 0.1, y: 0 });
      layers.push({ c: yoganLayer(2), par: 0.3, y: 0 });
    } else if (themeName === "volcano") {
      layers.push({ c: volcanoLayer(0), par: 0.12, y: 0 });
      layers.push({ c: volcanoLayer(1), par: 0.26, y: 0 });
    } else if (themeName === "castle") {
      layers.push({ c: castleLayer(), par: 0.4, y: 0 });
      layers.push({ c: lavaFallLayer(), par: 0.25, y: 0 });
    } else if (themeName === "snow" || themeName === "yama") {
      layers.push({ c: snowPeaksLayer(), par: 0.12, y: 40 });
      layers.push({ c: cloudsLayer("#ffffff", "#d8e4f4", 4, 21, 60), par: 0.2, y: 4 });
    } else if (themeName === "arabian") {
      layers.push({ c: arabianSkyLayer(), par: 0.04, y: 0 });
      layers.push({ c: arabianTownLayer(true), par: 0.14, y: 84 });
      layers.push({ c: arabianTownLayer(false), par: 0.28, y: 108 });
    } else if (themeName === "desert" || themeName === "desertsun") {
      layers.push({ c: desertFarLayer(themeName === "desertsun"), par: 0.08, y: 0 });
      layers.push({ c: desertNearLayer(), par: 0.25, y: 104 });
    } else if (themeName === "beach") {
      layers.push({ c: seaLayer(), par: 0.05, y: 0 });
      layers.push({ c: cloudsLayer("#ffe0e8", "#ffb0c0", 4, 11, 60), par: 0.12, y: 6 });
    } else if (themeName === "senkan") {
      layers.push({ c: stormSeaLayer(), par: 0.05, y: 0 });
    } else if (themeName === "surf") {
      layers.push({ c: summerSeaLayer(), par: 0.06, y: 0 });
    } else if (themeName === "pond") {
      layers.push({ c: pondLayer(), par: 0.3, y: 0 });
    } else if (themeName === "pyramid") {
      layers.push({ c: pyramidLayer(), par: 0.5, y: 0 });
    } else if (themeName === "raijo") {
      layers.push({ c: raijoLayer(), par: 0.4, y: 0 });
    } else if (themeName === "icecave") {
      layers.push({ c: iceCaveLayer(false), par: 0.2, y: 0 });
      layers.push({ c: iceCaveLayer(true), par: 0.45, y: 0 });
    } else if (themeName === "obake") {
      layers.push({ c: obakeLayer(), par: 0.4, y: 0 });
    } else if (themeName === "swamp") {
      layers.push({ c: cloudsLayer("#4a5a58", "#3e4c4a", 5, 3, 70), par: 0.1, y: 6 });
      layers.push({ c: swampLayer(), par: 0.35, y: 0 });
    }
    return { bands: th.bands, layers };
  }

  // ---------------------------------------------------------------- enemies & items
  const ENEMY_ROWS = {
    gumiA: [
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
    gumiB: [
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
    gumiFlat: [
      "................",
      "................",
      "................",
      "................",
      "................",
      "................",
      "................",
      "................",
      "................",
      "................",
      "................",
      "....11111111....",
      "..112222222211..",
      ".12244222244221.",
      ".12222222222221.",
      "..111111111111..",
    ],
    karaA: [
      "................",
      "................",
      "................",
      "........11111...",
      ".......1222221..",
      "......122333221.",
      "..11..123222321.",
      ".1441.123232321.",
      ".1561.123222321.",
      ".1441.122333221.",
      ".14411122222221.",
      ".14444411111111.",
      "..1444444444441.",
      "..1111111111111.",
      "...11..11..11...",
      "................",
    ],
    karaB: [
      "................",
      "................",
      "................",
      "........11111...",
      ".......1222221..",
      "......122333221.",
      "..11..123222321.",
      ".1441.123232321.",
      ".1561.123222321.",
      ".1441.122333221.",
      ".14411122222221.",
      ".14444411111111.",
      "..1444444444441.",
      "..1111111111111.",
      "..11..11..11....",
      "................",
    ],
    shell: [
      "................",
      "................",
      "................",
      "....1111111.....",
      "...122222221....",
      "..12223332221...",
      "..12232223221...",
      "..12232323221...",
      "..12232223221...",
      "..12223332221...",
      "..12222222221...",
      "...122222221....",
      "..11111111111...",
      "................",
      "................",
      "................",
    ],
    togeA: [
      "................",
      "....3..3..3.....",
      "...313313313....",
      "..31222222221...",
      ".3122222222221..",
      "31224422222221..",
      ".1224522222221.3",
      ".12222222222213.",
      "312222222222221.",
      ".1222222222221.3",
      "..122222222221..",
      "...1111111111...",
      "...16611..1661..",
      "...1111...1111..",
      "................",
      "................",
    ],
    togeB: [
      "................",
      "....3..3..3.....",
      "...313313313....",
      "..31222222221...",
      ".3122222222221..",
      "31224422222221..",
      ".1224522222221.3",
      ".12222222222213.",
      "312222222222221.",
      ".1222222222221.3",
      "..122222222221..",
      "...1111111111...",
      "..16611..16611..",
      "..1111....1111..",
      "................",
      "................",
    ],
    pataA: [
      "................",
      "11............11",
      "131..........131",
      "1331..1111..1331",
      ".13311222211331.",
      ".13332222223331.",
      "..133244224331..",
      "..113245224311..",
      "....12222221....",
      "....12211221....",
      ".....122221.....",
      "......1111......",
      "................",
      "................",
      "................",
      "................",
    ],
    pataB: [
      "................",
      "................",
      "................",
      "......1111......",
      ".....122221.....",
      "....12222221....",
      "...1244224421...",
      "..112452245211..",
      ".13312222221331.",
      "1333112112113331",
      "1331..1221..1331",
      "131....11....131",
      "11............11",
      "................",
      "................",
      "................",
    ],
  };

  const ENEMY_PAL = {
    gumi: { 1: OUTLINE, 2: "#2fc0a8", 3: "#a8fff0", 4: "#ffffff", 5: OUTLINE },
    kara: { 1: OUTLINE, 2: "#f0902a", 3: "#a85010", 4: "#ffe08a", 5: "#ffffff", 6: OUTLINE },
    toge: { 1: OUTLINE, 2: "#e8403a", 3: "#f4f4f4", 4: "#ffffff", 5: OUTLINE, 6: "#ffb040" },
    pata: { 1: OUTLINE, 2: "#5a3a8a", 3: "#8a6ac8", 4: "#ffe040", 5: OUTLINE },
  };

  // ステージのテーマごとの敵のアレンジ (色替え + ちょっとした飾り)
  //  swamp (毒沼): ドクグミ / コケカラ / ドクトゲ / カパタ
  //  lava  (溶岩城): マグマグミ / ヨウガンカラ / ホノオトゲ / ヒパタ
  const setPx = (rows, x, y, ch, onlyOn) => {
    if (y < 0 || y >= rows.length) return;
    const row = rows[y];
    if (onlyOn !== undefined && !onlyOn.includes(row[x])) return;
    rows[y] = row.slice(0, x) + ch + row.slice(x + 1);
  };
  const topRow = (rows) => rows.findIndex((r) => r.includes("1"));
  const ENEMY_VARIANTS = {
    // オバケやしき: すけた ような うすい むらさき
    obake: {
      pal: {
        gumi: { 2: "#b8a8e8", 3: "#ece4ff" },
        kara: { 2: "#8a7ab8", 3: "#3a2a5a", 4: "#e8e0ff" },
        toge: { 2: "#7a5ab8", 3: "#e8dcff", 6: "#d0c0ff" },
        pata: { 2: "#5a4a7a", 3: "#c8b8f0", 4: "#ff6a8a" },
      },
      deco(kind, rows) { return rows; },
    },
    // ポポビーチ: カモメパタ (白い からだ、はいいろの つばさ、オレンジの くちばし)
    beach: {
      pal: { pata: { 2: "#f8f8fc", 3: "#9ab8d8", 4: "#ffe040", 7: "#ff9a20", 8: "#4a5a78" } },
      deco(kind, rows) {
        if (kind === "pata") {
          let ey = -1;
          rows.forEach((r, y) => { if (r.includes("4")) ey = y; });
          if (ey >= 0) { setPx(rows, 7, ey + 1, "7", "2"); setPx(rows, 8, ey + 1, "7", "2"); setPx(rows, 7, ey + 2, "7", "2"); }
          // つばさの さきは こい はいいろ
          rows.forEach((r, y) => { for (const x of [1, 14]) setPx(rows, x, y, "8", "3"); });
        }
        return rows;
      },
    },
    // ゆきやま: 水色の ユキグミ (白い 毛糸の ぼうし) / コオリトゲ
    snow: {
      pal: {
        gumi: { 2: "#6ac0f0", 3: "#d8f4ff", 7: "#ffffff", 8: "#ff5a6a" },
        kara: { 2: "#5a9ad8", 3: "#2a4a88", 4: "#e8f4ff" },
        toge: { 2: "#4a8ad8", 3: "#e8f8ff", 6: "#c8ecff" },
        pata: { 2: "#8a9ac8", 3: "#d8e4ff", 4: "#ffffff" },
      },
      deco(kind, rows) {
        if (kind === "gumi") {
          const t = topRow(rows);
          for (const x of [5, 6, 7, 8, 9, 10]) setPx(rows, x, t - 1, "7");
          for (const x of [6, 7, 8, 9]) setPx(rows, x, t - 2, "7");
          setPx(rows, 7, t - 3, "8"); setPx(rows, 8, t - 3, "8");
        }
        return rows;
      },
    },
    swamp: {
      pal: {
        gumi: { 2: "#9a4ad0", 3: "#d8a8ff", 7: "#8aff4a" },
        kara: { 2: "#5a8a3a", 3: "#2e5a1e", 4: "#d8c8a8", 7: "#e84a8a", 8: "#fff0f6" },
        toge: { 2: "#6a2a9a", 3: "#9aff4a", 6: "#8aff4a" },
        pata: { 2: "#2e5a3a", 3: "#7ac86a", 4: "#ff4a4a" },
      },
      deco(kind, rows) {
        if (kind === "gumi") {
          // 毒の斑点
          for (const [x, y] of [[4, 9], [11, 10], [9, 12], [5, 12], [10, 5]]) setPx(rows, x, y, "7", "2");
        } else if (kind === "kara") {
          // 殻の上に毒キノコ
          const t = topRow(rows);
          setPx(rows, 10, t - 3, "1");
          for (const x of [9, 11]) setPx(rows, x, t - 2, "1");
          setPx(rows, 10, t - 2, "7");
          for (const x of [8, 12]) setPx(rows, x, t - 1, "1");
          for (const x of [9, 10, 11]) setPx(rows, x, t - 1, x === 10 ? "8" : "7");
        }
        return rows;
      },
    },
    lava: {
      pal: {
        gumi: { 2: "#e8501a", 3: "#ffd040", 7: "#ff9a20", 8: "#ffe880" },
        kara: { 2: "#3a3040", 3: "#ff6a20", 4: "#ffb070" },
        toge: { 2: "#ff6a1a", 3: "#ffe050", 6: "#8a2a10" },
        pata: { 2: "#a0201a", 3: "#ff8a2a", 4: "#ffe040" },
      },
      deco(kind, rows) {
        if (kind === "gumi") {
          // 頭の上でメラメラ燃える炎
          const t = topRow(rows);
          for (const x of [6, 7, 8, 9]) setPx(rows, x, t - 1, x === 7 || x === 8 ? "8" : "7");
          for (const x of [7, 9]) setPx(rows, x, t - 2, "7");
          setPx(rows, 8, t - 3, "7");
        }
        return rows;
      },
    },
  };

  function buildEnemies(variant) {
    const v = ENEMY_VARIANTS[variant];
    const make = (kind, rowsName) => {
      let rows = ENEMY_ROWS[rowsName].slice();
      const pal = { ...ENEMY_PAL[kind], ...(v ? v.pal[kind] : {}) };
      if (v && !/Flat|shell/.test(rowsName)) rows = v.deco(kind, rows);
      const c = fromRows(rows, pal);
      return { l: c, r: flipped(c) };
    };
    return {
      gumi: [make("gumi", "gumiA"), make("gumi", "gumiB")],
      gumiFlat: make("gumi", "gumiFlat"),
      kara: [make("kara", "karaA"), make("kara", "karaB")],
      shell: make("kara", "shell"),
      toge: [make("toge", "togeA"), make("toge", "togeB")],
      pata: [make("pata", "pataA"), make("pata", "pataB")],
    };
  }

  // ---------------------------------------------------------------- 宇宙版の敵
  // 1-4 専用の「宇宙バージョン」。通常ステージの敵を宇宙仕様にアレンジ。
  //  gumi → グミ・アストロ (ガラスのヘルメットをかぶった宇宙ゼリー)
  //  kara → カラ・ソーサー (殻が小さな UFO になったカタツムリ)
  //  toge → トゲ・メテオ  (炎の尾を引くトゲトゲ隕石)
  //  pata → パタ・ジェット (ジェット噴射で飛ぶメカコウモリ)
  const SPACE_ROWS = {
    gumiA: [
      "....gggggggg....",
      "...g7666666g....",
      "..g7666666666g..",
      ".g766622226666g.",
      ".g666233322266g.",
      ".g666322222226g.",
      ".g662452245226g.",
      ".g662452245226g.",
      ".g662222222226g.",
      ".g662221122226g.",
      "..g6222222226g..",
      "..199999999991..",
      "..189898989891..",
      "...1111111111...",
      "...121.121.121..",
      "....1...1...1...",
    ],
    pataA: [
      ".......88.......",
      ".......11.......",
      "1....113311....1",
      "21..13333331..12",
      "3211333333331123",
      "3221144444411223",
      "3222145445412223",
      "1322133333312231",
      ".13212222221231.",
      "..11.122221.11..",
      ".....122221.....",
      "......1661......",
      "......6776......",
      ".......77.......",
      ".......66.......",
      "................",
    ],
    pataB: [
      ".......88.......",
      ".......11.......",
      ".....113311.....",
      "....13333331....",
      "...1333333331...",
      "...1144444411...",
      ".12214544541221.",
      "1322133333312231",
      "3222122222212223",
      "3221.122221.1223",
      "321..122221..123",
      "31....1661....13",
      "1.....6776.....1",
      "......6..6......",
      "................",
      "................",
    ],
    karaA: [
      "................",
      "................",
      ".........1111...",
      "11.11...145441..",
      "151151.14544441.",
      ".1..1..14444441.",
      ".1..111111111111",
      "1881122222222221",
      "1888126272627261",
      "1888133333333331",
      "188881111111111.",
      "188888888888881.",
      ".1111111111111..",
      "......6..6..6...",
      "................",
      "................",
    ],
    togeA: [
      "................",
      "....8...8.......",
      "...81111111..6..",
      "...122233221.76.",
      ".812333322221776",
      ".122552255221776",
      "8122152215221766",
      ".122222222221766",
      ".124111142221766",
      "8122242222421.6.",
      "..1222244221....",
      "..8122222221....",
      "....1111111.....",
      "....8...8.......",
      "................",
      "................",
    ],
  };
  // 2 コマ目を 1 コマ目から作る (光の点滅・炎のゆらぎ)
  const swapChars = (rows, a, b) => rows.map((r) => r.replace(/./g, (c) => (c === a ? b : c === b ? a : c)));
  SPACE_ROWS.gumiB = SPACE_ROWS.gumiA.slice(0, 12).concat([
    "..198989898981..",
    "...1111111111...",
    "..121.121.121...",
    "...1...1...1....",
  ]);
  SPACE_ROWS.karaB = swapChars(SPACE_ROWS.karaA, "6", "7").map((r, i) =>
    i === 12 ? ".11111111111111." : i === 13 ? "....6..6..6....." : r);
  SPACE_ROWS.togeB = swapChars(SPACE_ROWS.togeA, "6", "7").map((r, i) => {
    // 側面のトゲを少しずらしてゴロゴロ転がっている感じに
    if (i === 6 || i === 9) return "." + r.slice(1);
    if (i === 5) return "8" + r.slice(1);
    if (i === 10) return ".8" + r.slice(2);
    return r;
  });
  const SPACE_PAL = {
    gumi: { 1: OUTLINE, 2: "#7ae05a", 3: "#d0ffa0", 4: "#ffffff", 5: OUTLINE, 6: "rgba(150,220,255,0.28)",
      7: "#f0fcff", 8: "#ff4ad0", 9: "#8890b0", g: "#8ad8ff" },
    kara: { 1: OUTLINE, 2: "#c8d0e8", 3: "#6a7090", 4: "#7af0ff", 5: "#ffffff", 6: "#ffe040", 7: "#ff4a6a", 8: "#ffc890" },
    toge: { 1: OUTLINE, 2: "#8a4a3a", 3: "#c87a4a", 4: "#5a2a22", 5: "#ffffff", 6: "#ff8a2a", 7: "#ffe85a", 8: "#f4f4f4" },
    pata: { 1: OUTLINE, 2: "#4a5678", 3: "#a8b8d8", 4: "#ff3a4a", 5: "#ffd0d0", 6: "#ff9a2a", 7: "#ffe85a", 8: "#5aff9a" },
  };

  function buildSpaceEnemies(over = {}) {
    const make = (rows, pal) => {
      const c = fromRows(rows, pal);
      return { l: c, r: flipped(c) };
    };
    const out = {};
    for (const k of ["gumi", "kara", "toge", "pata"]) {
      const pal = { ...SPACE_PAL[k], ...(over[k] || {}) };
      out[k] = [make(SPACE_ROWS[k + "A"], pal), make(SPACE_ROWS[k + "B"], pal)];
    }
    return out;
  }

  // 土星の輪つきのボス絵。frames = 本体 2 コマ, size = 本体の表示サイズ
  //  キングメテオ: size 64 → 88x72 / メカキングメテオ: size 96
  function ringedBoss(frames, size, ringCol = "#ffd23a", ringLit = "#fff6c0") {
    const pad = Math.round(size / 4);
    const w = size + pad * 2 - 8;
    const h = size + 8;
    const cx = w / 2 - 1, cy = Math.round(size * 0.65), rx = w / 2 - 3, ry = Math.round(size / 7);
    const bx = Math.round(cx - size * 0.41); // 隕石の芯が輪の中心に来る位置
    return frames.map((img, f) => Object.assign(paint(w, h, (g, p, r) => {
      g.imageSmoothingEnabled = false;
      const ring = (front) => {
        for (const pass of [0, 1]) {
          for (let a = 0; a < Math.PI * 2; a += 0.015) {
            const s = Math.sin(a);
            if (front ? s < 0 : s >= 0) continue;
            const x = Math.round(cx + Math.cos(a) * rx);
            const y = Math.round(cy - s * ry);
            if (pass === 0) r(x - 1, y - 1, 4, 4, OUTLINE);
            else r(x, y, 2, 2, Math.floor((a * 180) / Math.PI / 12 + f) % 4 === 0 ? ringLit : ringCol);
          }
        }
      };
      ring(false);
      g.drawImage(img.l || img, bx, 4, size, size);
      ring(true);
    }), { ox: bx, oy: 4 }));
  }

  // グミキング (1-5 のボス): グミを 2 倍にして かんむりを のせる。ふまれるたびに 色が かわる
  //  mood 0 みどり → 1 オレンジ → 2 あか。ポーズ: walk1 walk2 crouch tired roar hurt。絵は 16x16 (2 倍で かく)・左向き
  function gumiKingFrames() {
    const MOOD = [["#3ac86a", "#c0ffc8"], ["#f09a2a", "#ffe0a0"], ["#e8403a", "#ffb8a8"]];
    const set = (rows, x, y, ch) => { if (rows[y] && rows[y][x] !== undefined) rows[y] = rows[y].slice(0, x) + ch + rows[y].slice(x + 1); };
    const A0 = ENEMY_ROWS.gumiA, B0 = ENEMY_ROWS.gumiB;
    const poses = {
      walk1: () => A0.slice(),
      walk2: () => B0.slice(),
      // しゃがむ (力を ためる): 体の 行を ぬいて ひくく
      crouch: () => {
        const body = A0.filter((_, i) => i !== 4 && i !== 8 && i !== 11);
        return [".".repeat(16), ".".repeat(16), ".".repeat(16)].concat(body);
      },
      // ぜえぜえ: 目を とじて あせ
      tired: () => {
        const r = A0.map((row) => row.replace(/[45]/g, "2"));
        for (const x of [4, 5, 6, 9, 10, 11]) set(r, x, 8, "1");
        set(r, 14, 3, "s"); set(r, 14, 4, "s"); set(r, 13, 4, "s");
        return r;
      },
      // ほえる: まゆげと 大きな 口
      roar: () => {
        const r = A0.slice();
        set(r, 4, 4, "1"); set(r, 5, 5, "1"); set(r, 6, 5, "1");
        set(r, 11, 4, "1"); set(r, 10, 5, "1"); set(r, 9, 5, "1");
        for (let x = 5; x <= 10; x++) { set(r, x, 10, "1"); set(r, x, 13, "1"); }
        for (let x = 6; x <= 9; x++) { set(r, x, 11, "R"); set(r, x, 12, x === 6 || x === 9 ? "R" : "r"); }
        set(r, 5, 11, "1"); set(r, 5, 12, "1"); set(r, 10, 11, "1"); set(r, 10, 12, "1");
        return r;
      },
    };
    const out = [0, 1, 2].map((m) => {
      const pal = { 1: OUTLINE, 2: MOOD[m][0], 3: MOOD[m][1], 4: "#ffffff", 5: OUTLINE, R: "#a01830", r: "#ff7a9a", s: "#8ad8ff" };
      const f = {};
      for (const k of Object.keys(poses)) { const c = fromRows(poses[k](), pal); f[k] = { l: c, r: flipped(c) }; }
      return f;
    });
    // ふまれた 時: まっ白
    const white = { 1: OUTLINE, 2: "#ffffff", 3: "#ffffff", 4: "#ffffff", 5: OUTLINE };
    const h = fromRows(A0, white);
    for (const f of out) f.hurt = { l: h, r: flipped(h) };
    out.MOOD = MOOD;
    return out;
  }

  // ぷるクラゲ (26x20): やわらかい時は 水色、トゲの時は 赤。warn は 点めつ用、squish は ふまれた時
  function kurageFrames() {
    const W = 26, H = 20;
    function jelly({ body = "2", light = "3", spikes = false, sway = 0, squash = 0, angry = false }) {
      const g = Array.from({ length: H }, () => Array(W).fill("."));
      const set = (x, y, c) => { if (x >= 0 && x < W && y >= 0 && y < H) g[y][x] = c; };
      const cx = 12.5, rx = 10.5;
      const top = 4 + Math.round(squash * 3), base = 13;
      const ry = base - top;
      for (let y = top; y <= base; y++) {
        for (let x = 0; x < W; x++) {
          const dx = (x - cx) / rx, dy = (y - base) / ry;
          const d = Math.hypot(dx, Math.min(0, dy));
          if (d <= 1) set(x, y, d > 1 - 1.3 / Math.min(rx, ry) || y === base ? "1" : body);
        }
      }
      for (const [x, y] of [[7, top + 2], [8, top + 2], [6, top + 3], [7, top + 3], [9, top + 1]]) if (g[y] && g[y][x] === body) set(x, y, light);
      const ey = base - 4;
      for (const ex of [9, 16]) {
        set(ex, ey, "4"); set(ex + 1, ey, angry ? "1" : "4");
        set(ex, ey + 1, angry ? "4" : "5"); set(ex + 1, ey + 1, "5");
      }
      if (angry) { set(12, ey + 3, "1"); set(13, ey + 3, "1"); set(11, ey + 2, "1"); set(14, ey + 2, "1"); }
      else { set(12, ey + 2, "6"); set(13, ey + 2, "6"); }
      const legs = [5, 9, 12, 16, 20];
      for (let i = 0; i < legs.length; i++) {
        for (let k = 0; k < 5 - Math.round(squash * 2); k++) {
          const wob = ((k + i + sway) % 4 === 1) ? 1 : ((k + i + sway) % 4 === 3) ? -1 : 0;
          set(legs[i] + wob, base + 1 + k, k === 4 ? "6" : "1");
        }
      }
      if (spikes) {
        for (const deg of [-90, -55, -125, -20, -160, 0, 180]) {
          const rr = (deg * Math.PI) / 180;
          for (let k = 1; k <= 3; k++) {
            const x = Math.round(cx + Math.cos(rr) * (rx + k));
            const y = Math.round(base + Math.sin(rr) * (ry + k)) - (deg === 0 || deg === 180 ? 2 : 0);
            set(x, y, k === 3 ? "9" : "1");
            if (deg === -90) set(x + 1, y, k === 3 ? "9" : "1");
          }
        }
      }
      return g.map((row) => row.join(""));
    }
    const pal = { 1: "#18141c", 2: "#7fd8ff", 3: "#e8fbff", 4: "#ffffff", 5: "#18141c", 6: "#ff7aa8", 7: "#ffd0d8", 8: "#ff5a6a", 9: "#ffffff" };
    const mk = (o) => fromRows(jelly(o), pal, W, H);
    return {
      soft1: mk({ sway: 0 }), soft2: mk({ sway: 1 }), squish: mk({ squash: 1 }),
      warn: mk({ body: "8", light: "7" }),
      spike1: mk({ body: "8", light: "7", spikes: true, sway: 0, angry: true }),
      spike2: mk({ body: "8", light: "7", spikes: true, sway: 1, angry: true }),
    };
  }

  function crown(s = 1) {
    return paint(28 * s, 14 * s, (g, p, R) => {
      const r = (x, y, w, h, c) => R(x * s, y * s, w * s, h * s, c);
      r(2, 6, 24, 8, OUTLINE);
      r(3, 7, 22, 6, "#ffd23a");
      for (const x of [2, 12, 22]) {
        r(x, 0, 4, 7, OUTLINE);
        r(x + 1, 1, 2, 6, "#ffd23a");
      }
      r(6, 9, 3, 2, "#ff4a6a"); r(13, 9, 3, 2, "#6af0ff"); r(20, 9, 3, 2, "#9aff6a");
      r(3, 7, 22, 1, "#fff2b0");
    });
  }

  // キングメテオの色違い
  const METEOR_PAL = {
    // 地面に落ちて冷えた状態 (このときだけ踏める)
    cool: { toge: { 2: "#5a5a66", 3: "#8a8a96", 4: "#34343e", 6: null, 7: null, 8: "#c8c8d0" } },
  };
  // メカキングメテオ (1-6 のボス): 半分が岩、半分が機械のサイボーグ隕石。32x32 / 左向き
  //  左半分 = 岩 (怒った目) / 右半分 = 金属装甲 (赤いサイボーグアイ・リベット・アンテナ)
  //  後ろは青いジェット噴射、トゲは鋼のボルト
  function mechaMeteorFrames() {
    const cx = 14, cy = 16, R = 11;
    return [0, 1].map((f) => {
      const c = paint(32, 32, (g, p, r) => {
        const inside = (x, y, rr = R) => Math.hypot(x + 0.5 - cx, y + 0.5 - cy) <= rr;
        const seam = (y) => 15 + ((y >> 1) % 2); // 岩と金属のつなぎ目 (ギザギザ)
        // トゲ: 岩側は白い岩トゲ、金属側は鋼のボルト
        const spikes = [[-90, 0], [-135, 0], [-180, 0], [135, 0], [90, 0], [-45, 1], [45, 1], [0, 1]];
        for (const [deg, metal] of spikes) {
          const a = (deg * Math.PI) / 180;
          for (let k = 0; k < 4; k++) {
            const x = Math.round(cx + Math.cos(a) * (R + k) - 0.5);
            const y = Math.round(cy + Math.sin(a) * (R + k) - 0.5);
            const w = k < 2 ? 2 : 1;
            r(x - 1, y - 1, w + 2, w + 2, OUTLINE);
          }
          for (let k = 0; k < 4; k++) {
            const x = Math.round(cx + Math.cos(a) * (R + k) - 0.5);
            const y = Math.round(cy + Math.sin(a) * (R + k) - 0.5);
            r(x, y, k < 2 ? 2 : 1, k < 2 ? 2 : 1, metal ? (k === 3 ? "#ffffff" : "#b8c4d8") : "#f4f0e8");
          }
        }
        // 本体
        for (let y = 0; y < 32; y++) {
          for (let x = 0; x < 32; x++) {
            if (!inside(x, y, R + 1)) continue;
            if (!inside(x, y)) { p(x, y, OUTLINE); continue; }
            const metal = x >= seam(y);
            if (metal) {
              const hl = y < cy - 4 && x < cx + 6;
              p(x, y, hl ? "#c8d2e6" : "#8a94b0");
              if ((x - 15) % 6 === 0 || (y - 5) % 7 === 0) p(x, y, "#5a647e"); // 装甲の継ぎ目
            } else {
              const h = (x * 7 + y * 13) % 11;
              p(x, y, y < cy - 5 && x > 6 ? "#a86a4a" : h === 0 ? "#5a2e22" : "#7a4632");
            }
          }
        }
        // 継ぎ目のステッチ
        for (let y = cy - R + 1; y < cy + R; y++) if (inside(seam(y), y)) p(seam(y), y, OUTLINE);
        for (let y = cy - R + 2; y < cy + R - 1; y += 3) if (inside(seam(y) - 1, y)) p(seam(y) - 1, y, "#c8c8d0");
        // ジェット噴射 (右側の 2 本のノズル)
        for (const ny of [10, 19]) {
          const len = f ? 7 : 5;
          r(25, ny - 1, len + 2, 5, OUTLINE);
          r(26, ny, len, 3, "#4ab0ff");
          r(26, ny + 1, len - 2, 1, "#e0f8ff");
          r(22, ny - 1, 5, 5, OUTLINE);
          r(23, ny, 3, 3, "#6a7490");
          r(23, ny, 3, 1, "#a8b4cc");
        }
        // クレーター
        for (const [x, y] of [[6, 20], [9, 8], [5, 13]]) { r(x, y, 2, 2, "#4a2418"); p(x, y, "#2e1410"); }
        // リベット
        for (const [x, y] of [[18, 7], [23, 9], [24, 23], [18, 26], [22, 16]]) { p(x, y, "#e8eef8"); p(x + 1, y + 1, "#3a4258"); }
        // 怒った岩の目 (左)
        r(7, 11, 6, 6, OUTLINE);
        r(8, 12, 4, 4, "#ffffff");
        r(8, 13, 2, 2, OUTLINE);
        r(6, 10, 7, 1, OUTLINE); r(10, 9, 3, 1, OUTLINE); // 眉
        // サイボーグアイ (右)
        r(16, 9, 8, 8, OUTLINE);
        r(17, 10, 6, 6, "#30384a");
        r(18, 11, 4, 4, f ? "#ff5a6a" : "#ff2a3a");
        r(19, 12, 2, 2, f ? "#ffffff" : "#ffd0d4");
        r(16, 13, 8, 1, "rgba(255,60,80,0.55)"); // スキャンライン
        // アンテナ
        r(20, 0, 3, 6, OUTLINE);
        r(21, 1, 1, 5, "#a8b4cc");
        r(20, 0, 3, 2, f ? "#5aff9a" : "#ff4a6a");
      });
      return { l: c, r: flipped(c) };
    });
  }

  function meteorFrames(kind) {
    return buildSpaceEnemies(METEOR_PAL[kind] || {}).toge;
  }

  function berrySprite() {
    return paint(16, 16, (g, p, r) => {
      for (let y = 0; y < 16; y++) {
        for (let x = 0; x < 16; x++) {
          const d = Math.hypot(x + 0.5 - 8, y + 0.5 - 9.5);
          if (d <= 6.2) p(x, y, d > 5.2 ? OUTLINE : "#a050e0");
        }
      }
      r(5, 6, 2, 2, "#e0b0ff"); p(5, 8, "#e0b0ff");
      r(9, 10, 3, 2, "#6a2aa0");
      // 葉っぱ
      r(7, 1, 2, 3, OUTLINE);
      r(9, 1, 4, 2, "#3ac04a"); r(9, 0, 3, 1, OUTLINE); r(13, 1, 1, 2, OUTLINE); r(9, 3, 4, 1, OUTLINE);
      // 顔
      p(6, 10, OUTLINE); p(10, 10, OUTLINE);
    });
  }

  function starSprite(fill, edge) {
    const pts = [];
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + i * Math.PI / 5;
      const rad = i % 2 === 0 ? 7.6 : 3.4;
      pts.push([8 + Math.cos(a) * rad, 8.6 + Math.sin(a) * rad]);
    }
    const inside = (x, y) => {
      let c = false;
      for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
        const [xi, yi] = pts[i];
        const [xj, yj] = pts[j];
        if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c;
      }
      return c;
    };
    return paint(16, 16, (g, p) => {
      for (let y = 0; y < 16; y++) {
        for (let x = 0; x < 16; x++) {
          if (!inside(x + 0.5, y + 0.5)) continue;
          const border = !inside(x - 0.5, y + 0.5) || !inside(x + 1.5, y + 0.5) || !inside(x + 0.5, y - 0.5) || !inside(x + 0.5, y + 1.5);
          p(x, y, border ? edge : fill);
        }
      }
      p(6, 7, OUTLINE); p(6, 8, OUTLINE); p(9, 7, OUTLINE); p(9, 8, OUTLINE);
    });
  }

  // ---------------------------------------------------------------- decorations
  function castleCanvas(th) {
    const b = brickTile(th, false);
    return paint(96, 96, (g, p, r) => {
      // 下段
      for (let y = 48; y < 96; y += 16) for (let x = 0; x < 96; x += 16) g.drawImage(b, x, y);
      // 上段
      for (let y = 16; y < 48; y += 16) for (let x = 16; x < 80; x += 16) g.drawImage(b, x, y);
      // 城壁のギザギザ
      for (let x = 0; x < 96; x += 16) { g.drawImage(b, x, 40, 16, 8); g.clearRect(x + 5, 40, 6, 4); }
      for (let x = 16; x < 80; x += 16) { g.drawImage(b, x, 8, 16, 8); g.clearRect(x + 5, 8, 6, 4); }
      g.clearRect(0, 44, 96, 4);
      for (let x = 0; x < 96; x += 16) g.drawImage(b, x, 44, 16, 4);
      // 窓と扉
      r(28, 22, 8, 12, OUTLINE); r(60, 22, 8, 12, OUTLINE);
      r(38, 64, 20, 32, OUTLINE);
      r(40, 62, 16, 2, OUTLINE);
      r(42, 60, 12, 2, OUTLINE);
      // 旗
      r(47, 0, 2, 10, OUTLINE);
      r(49, 1, 8, 5, "#ff69b4");
    });
  }

  function checkpointCanvas(on) {
    return paint(16, 32, (g, p, r) => {
      r(7, 2, 2, 30, "#d8d8e0");
      r(9, 2, 1, 30, "#8a8a9a");
      r(6, 0, 4, 3, "#ffd23a");
      const col = on ? "#ff69b4" : "#9a9aa8";
      r(9, 4, 7, 7, col);
      r(9, 4, 7, 1, OUTLINE); r(9, 10, 7, 1, OUTLINE); r(15, 4, 1, 7, OUTLINE);
      if (on) { p(12, 7, "#fff"); p(12, 6, OUTLINE); }
      r(4, 30, 8, 2, OUTLINE);
    });
  }

  function signCanvas(kind) {
    return paint(16, 16, (g, p, r) => {
      r(7, 9, 2, 7, "#8a5a2a");
      r(1, 1, 14, 10, OUTLINE);
      r(2, 2, 12, 8, "#f0d8a0");
      const arrow = kind === "down"
        ? ["..11..", "..11..", "..11..", "111111", ".1111.", "..11.."]
        : ["..1...", "..11..", "111111", "111111", "..11..", "..1..."];
      arrow.forEach((row, y) => {
        for (let x = 0; x < 6; x++) if (row[x] === "1") p(5 + x, 3 + y, "#c8303a");
      });
    });
  }

  // ---------------------------------------------------------------- font (5x7)
  const GLYPHS = {
    A: "01110100011000111111100011000110001", B: "11110100011000111110100011000111110",
    C: "01110100011000010000100001000101110", D: "11110100011000110001100011000111110",
    E: "11111100001000011110100001000011111", F: "11111100001000011110100001000010000",
    G: "01110100011000010111100011000101111", H: "10001100011000111111100011000110001",
    I: "01110001000010000100001000010001110", J: "00111000100001000010000101001001100",
    K: "10001100101010011000101001001010001", L: "10000100001000010000100001000011111",
    M: "10001110111010110101100011000110001", N: "10001100011100110101100111000110001",
    O: "01110100011000110001100011000101110", P: "11110100011000111110100001000010000",
    Q: "01110100011000110001101011001001101", R: "11110100011000111110101001001010001",
    S: "01111100001000001110000010000111110", T: "11111001000010000100001000010000100",
    U: "10001100011000110001100011000101110", V: "10001100011000110001100010101000100",
    W: "10001100011000110101101011010101010", X: "10001100010101000100010101000110001",
    Y: "10001100010101000100001000010000100", Z: "11111000010001000100010001000011111",
    0: "01110100011001110101110011000101110", 1: "00100011000010000100001000010001110",
    2: "01110100010000100010001000100011111", 3: "11111000100010000010000011000101110",
    4: "00010001100101010010111110001000010", 5: "11111100001111000001000011000101110",
    6: "00110010001000011110100011000101110", 7: "11111000010001000100010000100001000",
    8: "01110100011000101110100011000101110", 9: "01110100011000101111000010001001100",
    "-": "00000000000000011111000000000000000", "*": "00000000001000101010001000101010001",
    "!": "00100001000010000100001000000000100", ".": "00000000000000000000000000110001100",
    ":": "00000011000110000000011000110000000", "?": "01110100010000100010001000000000100",
    "/": "00001000010001000100010001000010000", "'": "00100001000100000000000000000000000",
    ",": "00000000000000000000011000010001000", "<": "00000010101111111111011100010000000",
    ">": "01000011000111001111011100110001000", "@": "01110110111101111011110111101101110",
    "+": "00000001000010011111001000010000000", "(": "00010001000100001000010000010000010",
    ")": "01000001000001000010000100010001000", "#": "00000000000000000000000000000000000",
  };

  const fontCache = new Map();
  function glyphCanvas(ch, color) {
    const key = ch + color;
    if (fontCache.has(key)) return fontCache.get(key);
    const bits = GLYPHS[ch];
    const c = paint(5, 7, (g, p) => {
      if (!bits) return;
      for (let i = 0; i < 35; i++) if (bits[i] === "1") p(i % 5, Math.floor(i / 5), color);
    });
    fontCache.set(key, c);
    return c;
  }

  // text を描画。scale 倍、shadow 色を指定すると 1px 影付き
  function drawText(ctx, text, x, y, color = "#fff", opts = {}) {
    const scale = opts.scale || 1;
    const str = String(text).replace(/×/g, "*").toUpperCase();
    const width = str.length * 6 * scale - scale;
    let sx = x;
    if (opts.align === "center") sx = Math.round(x - width / 2);
    else if (opts.align === "right") sx = x - width;
    const drawRun = (col, ox, oy) => {
      for (let i = 0; i < str.length; i++) {
        const ch = str[i];
        if (ch === " ") continue;
        ctx.drawImage(glyphCanvas(ch, col), sx + i * 6 * scale + ox, y + oy, 5 * scale, 7 * scale);
      }
    };
    if (opts.outline) {
      for (const [ox, oy] of [[-1, 0], [1, 0], [0, -1], [0, 1], [1, 1], [-1, 1], [1, -1], [-1, -1]]) drawRun(opts.outline, ox * scale, oy * scale);
    } else if (opts.shadow) {
      drawRun(opts.shadow, scale, scale);
    }
    drawRun(color, 0, 0);
    return width;
  }


  // ---------------------------------------------------------------- ポポの そうび (ポポむらの ポポたち)
  // ox, oy = 32x32 の ポポの 絵の 左上。kind:
  //   "lincoln" = リンカーンひげ (口ひげ なしで、あごの まわりを ぐるっと かこむ ひげ)
  //   "guard"   = 中世の 兵隊 (はねかざりの かぶと・やり・まるい たて)
  function popoGear(ctx, kind, ox, oy) {
    const P = (x, y, w, h, c) => { ctx.fillStyle = c; ctx.fillRect(ox + x, oy + y, w, h); };
    if (kind === "lincoln") {
      // 白い 口ひげと、口の 両はしから 下へ のびる ひげ (あごひげは なし)
      const W1 = "#ffffff", S1 = "#c4c8d4";
      P(12, 21, 2, 5, W1); P(19, 21, 2, 5, W1);   // 口の よこの たての 線
      P(12, 19, 9, 1, W1); P(12, 20, 1, 1, W1); P(20, 20, 1, 1, W1); // 口の 上の ひげ (口ひげ)
      P(13, 21, 1, 5, S1); P(19, 21, 1, 5, S1);
      return;
    }
    if (kind === "captain") {
      // せんちょうの ぼうし: 白い ぼうしに 金の いかりの マーク、黒い つば (しょっかくの あいだに のる)
      const O = OUTLINE;
      P(12, -2, 9, 1, O); P(11, -1, 11, 6, O);
      P(12, -1, 9, 4, "#ffffff"); P(12, -1, 9, 1, "#e4eaf6");
      P(12, 2, 9, 1, "#2a3a6a");
      P(15, 0, 3, 1, "#ffd23a"); P(16, 0, 1, 2, "#ffd23a");
      P(9, 4, 15, 2, O); P(10, 4, 13, 1, "#2a2a3a");
      return;
    }
    if (kind === "sailor") {
      // せんいんの ぼうし: 白い まるい ぼうしに 青い ライン
      const O = OUTLINE;
      P(12, 0, 9, 1, O); P(11, 1, 11, 5, O);
      P(12, 1, 9, 3, "#ffffff"); P(12, 4, 9, 1, "#3a6ad8");
      P(13, 1, 2, 1, "#e4eaf6");
      return;
    }
    if (kind === "bandana") {
      // 赤い バンダナ (白い 水玉、右に むすびめ)
      const O = OUTLINE;
      P(10, 5, 13, 4, O); P(11, 6, 11, 2, "#e83a4a");
      P(13, 6, 1, 1, "#ffffff"); P(17, 7, 1, 1, "#ffffff"); P(20, 6, 1, 1, "#ffffff");
      P(22, 6, 4, 3, O); P(23, 7, 2, 1, "#e83a4a"); P(25, 8, 2, 3, O); P(25, 9, 1, 1, "#e83a4a");
      return;
    }
    if (kind === "guard") {
      const O = OUTLINE, ST = "#a8b0c4", SL = "#e4eaf6", SD = "#6a7088";
      // やり (うしろ)
      P(27, -10, 3, 40, O); P(28, -9, 1, 38, "#8a5a2a");
      P(28, -19, 1, 1, O); P(27, -18, 3, 2, O); P(26, -16, 5, 6, O);
      P(28, -18, 1, 2, SL); P(27, -16, 3, 3, SL); P(28, -13, 1, 2, SL); P(29, -16, 1, 3, ST);
      P(29, -8, 7, 5, O); P(30, -7, 5, 3, "#e83a4a"); P(30, -7, 5, 1, "#ff7a8a"); // 小さな はた
      // かぶと: まるい てっぺんと つば、まん中に はなあて
      P(10, -1, 13, 2, O); P(8, 1, 17, 2, O); P(7, 3, 19, 3, O); P(5, 6, 23, 3, O);
      P(11, 0, 11, 1, SL); P(9, 1, 15, 2, ST); P(8, 3, 17, 3, ST); P(6, 7, 21, 1, ST);
      P(10, 1, 4, 1, SL); P(9, 2, 2, 3, SL);
      P(8, 5, 17, 1, SD); P(6, 6, 21, 1, SD);
      P(15, 6, 3, 4, O); P(16, 6, 1, 3, SD);  // はなあて
      // はねかざり (赤)
      P(14, -6, 6, 6, O); P(15, -5, 4, 5, "#e83a4a"); P(16, -5, 2, 2, "#ff7a8a"); P(18, -8, 3, 4, O); P(19, -7, 1, 2, "#e83a4a");
      // まるい たて (ポポベリーの もよう)
      P(1, 17, 10, 12, O); P(0, 19, 12, 8, O);
      P(2, 18, 8, 10, "#3a6ad8"); P(1, 20, 10, 6, "#3a6ad8");
      P(2, 18, 8, 1, "#7aa0f0"); P(1, 20, 1, 6, "#7aa0f0");
      P(4, 21, 4, 4, "#ffd23a"); P(5, 20, 2, 6, "#ffd23a"); P(3, 22, 6, 2, "#ffd23a");
      P(5, 22, 2, 2, "#e83a4a");
      // ベルト
      P(10, 23, 14, 2, "#6a3a18"); P(16, 23, 2, 2, "#ffd23a");
    }
  }


  // ---------------------------------------------------------------- うちゅうじん (ポポみなと)
  // ポポと おなじ 足と しょっかくの 形で、目の 数 (1〜4)・しょっかくの 数 (1〜4)・色が ちがう うちゅうじん。
  // ポポの ドット絵 (sprites.js) の からだと 足を つかい、目と 口を けして かきなおす。
  // 32x32 の 3 コマ: [0] たちどまり、[1][2] あるき。それぞれ { r: 右むき, l: 左むき }
  function alienFrames(o) {
    const { eyes = 2, ant = 2, col = "#7ae0a0", dark = "#3a9a68", light = "#c8ffe0", tip = "#ffd23a", square = false } = o;
    const SRC = window.POPO_SPRITES;
    // しょっかく: [あたまの つけね x, たまの x]
    const ANT = { 1: [[16, 16]], 2: [[11, 11], [21, 21]], 3: [[11, 10], [16, 16], [21, 22]], 4: [[11, 7], [14, 12], [18, 20], [21, 25]] }[ant];
    // 目: [まん中 x, まん中 y, はんけい] (まるい 目)
    const EYES = {
      1: [[16, 15, 4.6]],
      2: [[11, 15, 2.8], [21, 15, 2.8]],
      3: [[10, 17, 2.6], [16, 12, 2.6], [22, 17, 2.6]],
      4: [[11, 12.5, 2.5], [21, 12.5, 2.5], [12, 19, 2.1], [20, 19, 2.1]],
    }[eyes];
    // 四角い 目 (square: true のとき): [左上 x, 左上 y, はば, たかさ]
    const SQ = {
      1: [[12, 11, 8, 8]],
      2: [[10, 12, 5, 6], [18, 12, 5, 6]],
      3: [[8, 14, 5, 5], [14, 10, 5, 5], [20, 14, 5, 5]],
      4: [[9, 11, 5, 5], [18, 11, 5, 5], [10, 17, 4, 4], [18, 17, 4, 4]],
    }[eyes];
    const mouthY = { 1: 22, 2: 21, 3: 21, 4: 23 }[eyes];
    return ["idle", "walk_right1", "walk_right2"].map((name) => {
      const g = Array.from({ length: 32 }, () => Array(32).fill("."));
      const src = SRC.frames[name];
      // からだと 足 (ポポの 7 行目から下を 2 マス 下げて うつす)。目と 口は けす
      for (let y = 7; y < 30; y++) for (let x = 0; x < 32; x++) {
        let v = src[y][x];
        if (v === ".") continue;
        if (y >= 8 && y <= 18 && x >= 11 && x <= 21 && (v === "1" || v === "3")) v = "0";
        if (y >= 19 && y <= 23 && x >= 13 && x <= 19 && (v === "1" || v === "5")) v = "0";
        if (v === "3" || v === "5" || v === "4") v = "0";
        g[y + 2][x] = v;
      }
      for (let x = 11; x <= 21; x++) g[8][x] = "1"; // あたまの てっぺん
      // しょっかく: ポポと おなじ 「まるい たま + ほそい くき」
      const put = (x, y, v) => { if (x >= 0 && x < 32 && y >= 0 && y < 32 && (v !== "1" || g[y][x] === ".")) g[y][x] = v; };
      for (const [base, bx] of ANT) {
        for (let y = 4; y <= 7; y++) {
          const x = Math.round(bx + ((base - bx) * (y - 3)) / 5);
          put(x, y, "4"); put(x - 1, y, "1"); put(x + 1, y, "1");
        }
        g[8][base] = "4";
        put(bx - 1, 0, "1"); put(bx, 0, "1"); put(bx + 1, 0, "1");
        for (let y = 1; y <= 3; y++) { put(bx - 2, y, "1"); put(bx + 2, y, "1"); for (let x = bx - 1; x <= bx + 1; x++) g[y][x] = "4"; }
      }
      const pal = { 0: col, 1: OUTLINE, 2: dark, 4: tip };
      const c = document.createElement("canvas"); c.width = 32; c.height = 32;
      const ctx = c.getContext("2d");
      for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) {
        const v = g[y][x]; if (v === ".") continue;
        ctx.fillStyle = pal[v] || col; ctx.fillRect(x, y, 1, 1);
      }
      const P = (x, y, w, h, cc) => { ctx.fillStyle = cc; ctx.fillRect(x, y, w, h); };
      P(10, 11, 2, 1, light); P(9, 12, 1, 2, light); // ひかり
      for (const [bx] of ANT.map((a) => [a[1]])) P(bx - 1, 1, 1, 1, "#ffffff");
      // 目
      if (square) for (const [ex, ey, w, h] of SQ) {
        P(ex, ey - 1, w, h + 2, OUTLINE); P(ex - 1, ey, w + 2, h, OUTLINE);
        P(ex, ey, w, h, "#ffffff");
        const pw = 2, ph = Math.min(3, h - 1);
        const px = ex + Math.floor((w - pw) / 2), py = ey + h - ph - (h > 4 ? 1 : 0);
        P(px, py, pw, ph, OUTLINE);
        P(px, py, 1, 1, "#ffffff");
      }
      for (const [ex, ey, er] of square ? [] : EYES) {
        // ふちどり → 白目 の じゅんに まるく ぬる
        for (let y = Math.floor(ey - er - 2); y <= ey + er + 2; y++) for (let x = Math.floor(ex - er - 2); x <= ex + er + 2; x++) {
          const d = Math.hypot(x + 0.5 - ex, y + 0.5 - ey);
          if (d <= er) P(x, y, 1, 1, "#ffffff");
          else if (d <= er + 1.1) P(x, y, 1, 1, OUTLINE);
        }
        // 黒目: ポポと おなじ たて長の 小さい 四角 (まん中より 少し 下)
        if (er >= 4) P(Math.round(ex) - 1, Math.round(ey) - 1, 2, 3, OUTLINE);
        else P(Math.round(ex) - 1, Math.round(ey), 2, er >= 3 ? 2 : 1, OUTLINE);
      }
      // 口 (にっこり)
      P(14, mouthY, 1, 1, OUTLINE); P(15, mouthY + 1, 2, 1, OUTLINE); P(17, mouthY, 1, 1, OUTLINE);
      if (eyes <= 2) { P(7, mouthY - 1, 2, 1, "#ff8ac0"); P(23, mouthY - 1, 2, 1, "#ff8ac0"); }
      return { r: c, l: flipped(c) };
    });
  }

  // ---------------------------------------------------------------- 海の なかま (ひみつの うみの そこ から 登場)
  // ピカイカ: ピンクと 青の 2色に ひかる イカ。ゴーグルン: ゴーグルを つけた まるい さかな
  const IKA_ROWS = [
    [
      ".......111........",
      "......12221.......",
      ".....1232221......",
      "....122332221.....",
      "..1.122322221..1..",
      ".1212232222221121.",
      "122222322222221221",
      "122222222222221221",
      ".1122222222222111.",
      "..1222222222221...",
      "..1224442244421...",
      "..1224142241421...",
      "..1224142241421...",
      "...12222222221....",
      "...11222222211....",
      "..1221221221221...",
      "..1221221221221...",
      "..1221221221221...",
      "..1221221221221...",
      "..1221221221221...",
      "..1221221221221...",
      ".1211.12211.121...",
      ".121..1221..121...",
      "..1....11....1....",
    ],
    [
      ".......111........",
      "......12221.......",
      ".....1232221......",
      "....122332221.....",
      "..1.122322221..1..",
      ".1212232222221121.",
      "122222322222221221",
      "122222222222221221",
      ".1122222222222111.",
      "..1222222222221...",
      "..1224442244421...",
      "..1224142241421...",
      "..1224142241421...",
      "...12222222221....",
      "...11222222211....",
      "..1221221221221...",
      "..1221221221221...",
      "..1221221221221...",
      "..1221221221221...",
      "..1221221221221...",
      "..1221221221221...",
      "...12211.12211....",
      "...1221..1221.....",
      "....11....11......",
    ],
  ];
  const GOGGLE_ROWS = [
    [
      ".........1511.........",
      ".......1155551........",
      ".....1122222211.......",
      "....122222222221...11.",
      "...12222222222221.1551",
      "...166666666666611551.",
      "..129992299922222551..",
      "..19877998779222251...",
      "..197179971792222551..",
      "..19717997179222251...",
      "..129992299922222551..",
      "..1333333333553331551.",
      "...13333333335531.1551",
      "....1133333333331..11.",
      "....133333333331......",
      ".....1133333311.......",
      ".......111111.........",
      "......................",
    ],
    [
      ".........1511.........",
      ".......1155551........",
      ".....1122222211....11.",
      "....122222222221..1551",
      "...122222222222211511.",
      "...166666666666616151.",
      "..129992299922222151..",
      "..19877998779222251...",
      "..197179971792222551..",
      "..19717997179222251...",
      "..129992299922222551..",
      "..133333333355333151..",
      "...13333333335531.151.",
      "....1133333333331.1551",
      "....133333333331...11.",
      ".....1133333311.......",
      ".......111111.........",
      "......................",
    ],
  ];
  function seaFrames() {
    const ika = (pal) => IKA_ROWS.map((r) => fromRows(r, pal));
    const g = GOGGLE_ROWS.map((r) => { const c = fromRows(r, { 1: OUTLINE, 2: "#ff8a3a", 3: "#ffd08a", 5: "#e85a2a", 6: "#2a3a7a", 7: "#9ae8ff", 8: "#ffffff", 9: "#e0e6f0" }); return { l: c, r: flipped(c) }; });
    return {
      ikaPink: ika({ 1: OUTLINE, 2: "#ff6ac8", 3: "#ffc0ec", 4: "#ffffff" }),
      ikaBlue: ika({ 1: OUTLINE, 2: "#4ab8ff", 3: "#b8ecff", 4: "#ffffff" }),
      goggle: g,
    };
  }

  // ---------------------------------------------------------------- POPO
  const POPO = window.POPO_SPRITES;
  const popoCache = new Map();
  // variant: パレットの差し替え { index: color }
  function popoFrame(name, variantKey = "normal", override = null, flip = false) {
    const key = `${name}|${variantKey}|${flip}`;
    if (popoCache.has(key)) return popoCache.get(key);
    const rows = POPO.frames[name];
    const pal = {};
    POPO.palette.forEach((col, i) => { pal[String(i)] = col; });
    if (override) Object.entries(override).forEach(([i, col]) => { pal[String(i)] = col; });
    let c = fromRows(rows, pal, POPO.size, POPO.size);
    if (flip) c = flipped(c);
    popoCache.set(key, c);
    return c;
  }

  window.PopoArt = {
    TILE, T, SOLID, OUTLINE, THEMES,
    buildTileset, buildBackground, buildEnemies,
    berry: () => berrySprite(),
    stars: () => [starSprite("#ffe14a", "#c88a00"), starSprite("#fff6b0", "#e0a020")],
    castle: (theme) => castleCanvas(THEMES[theme]),
    checkpoint: (on) => checkpointCanvas(on),
    sign: (kind) => signCanvas(kind),
    drawText, popoFrame, popoGear, paint, flipped, fromRows,
    buildSpaceEnemies, meteorFrames, mechaMeteorFrames, ringedBoss, crown, gumiKingFrames, kurageFrames, seaFrames, alienFrames,
  };
})();
