// 約束ごと (データの形と大きさ)。全担当がこれに合わせて作る。変えられるのは統合係だけ。
// 説明は docs/contracts.md。ここはそれを機械が確かめられる形にしたもの。
// 持ち主: 統合係 (roles/director.md)
(() => {
  "use strict";

  const root = typeof window !== "undefined" ? window : globalThis;
  const P = root.Popo;

  const C = {
    TILE: 16,          // 1 マス = 16px
    ROWS: 14,          // ステージの高さは 14 行で固定
    VIEW_W: 384,       // 画面 = 24 マス × 14 マス
    VIEW_H: 224,
    MIN_COLS: 24,
    MAX_COLS: 600,
    PLAYER: { w: 14, h: 24 },
    // ポポの動き (元のポポランドの値をもとにしている)。変えると全ステージの手ざわりが変わるので統合係だけが触る。
    PHYS: {
      walk: 90, run: 150, accel: 520, runAccel: 640, airAccel: 420, friction: 520, skid: 1100,
      jump: 410, jumpRunBonus: 0.15, gravityHold: 1150, gravity: 2400, gravityFall: 2000, maxFall: 420,
      coyote: 0.08, buffer: 0.12, stompBounce: 260,
    },
    // マップの文字。小文字 (o 以外) は敵・アイテムで、意味はステージごとの actors で決める。
    LEGEND: {
      ".": "からっぽ",
      "#": "地面 (かたい)",
      "B": "レンガ (かたい)",
      "X": "かたいブロック",
      "?": "はてなブロック (下からたたくとコイン)",
      "U": "たたいたあとのブロック (かたい)",
      "o": "コイン",
      "=": "くも (上に乗れる・下からすり抜ける)",
      "^": "トゲ (さわるとアウト)",
      "P": "ポポのスタート位置 (1 つだけ)",
      "G": "ゴールの旗 (1 つだけ)",
      "C": "中間フラッグ",
    },
    SOLID: new Set(["#", "B", "X", "?", "U"]),
    ONE_WAY: new Set(["="]),
    HAZARD: new Set(["^"]),
  };

  const isActorChar = (ch) => ch >= "a" && ch <= "z" && ch !== "o";

  // ステージ定義 → 遊べる形 (マス目と、敵・スタート・ゴールの位置)
  function parseStage(def) {
    const rows = def.map.map((r) => [...r]);
    const w = rows[0].length;
    const out = {
      id: def.id, title: def.title || def.id, theme: def.theme || "grass", music: def.music || null,
      time: def.time || 300, w, h: C.ROWS, grid: rows, start: null, goalX: null, goalY: null,
      checkpoints: [], spawns: [],
    };
    for (let y = 0; y < rows.length; y++) {
      for (let x = 0; x < w; x++) {
        const ch = rows[y][x];
        if (ch === "P") { out.start = { x, y }; rows[y][x] = "."; }
        else if (ch === "G") { out.goalX = x; out.goalY = y; rows[y][x] = "."; }
        else if (ch === "C") { out.checkpoints.push({ x, y }); rows[y][x] = "."; }
        else if (isActorChar(ch)) {
          out.spawns.push({ type: (def.actors || {})[ch], x, y });
          rows[y][x] = ".";
        }
      }
    }
    return out;
  }

  // 約束を守っているかを確かめる。errors があるステージは遊べない。warnings は直したほうがよい点。
  function validateStage(def, opts = {}) {
    const errors = [];
    const warnings = [];
    const err = (m) => errors.push(m);
    if (!def || typeof def !== "object") return { errors: ["ステージの中身がありません"], warnings };
    if (!/^[a-z0-9][a-z0-9-]*$/.test(def.id || "")) err(`id "${def.id}" は小文字・数字・- だけにしてください`);
    if (opts.fileName && opts.fileName !== `${def.id}.js`) err(`ファイル名 ${opts.fileName} と id "${def.id}" が合っていません (${def.id}.js にする)`);
    if (!def.title) warnings.push("title (ステージの名前) がありません");
    if (!def.idea) warnings.push("idea (このステージの面白さを 1 行で) がありません");
    if (def.theme && opts.themes && !opts.themes.includes(def.theme)) warnings.push(`theme "${def.theme}" はまだ登録されていません (色はふつうになります)`);
    if (!Array.isArray(def.map)) {
      err("map がありません (14 行の文字列の配列)");
      return { errors, warnings };
    }
    if (def.map.length !== C.ROWS) err(`map は ${C.ROWS} 行にしてください (今は ${def.map.length} 行)`);
    const w = (def.map[0] || "").length;
    def.map.forEach((r, i) => {
      if (typeof r !== "string") err(`map の ${i + 1} 行目が文字列ではありません`);
      else if (r.length !== w) err(`map の ${i + 1} 行目の長さが ${r.length} です (1 行目は ${w})`);
    });
    if (w < C.MIN_COLS || w > C.MAX_COLS) err(`横幅は ${C.MIN_COLS}〜${C.MAX_COLS} マスにしてください (今は ${w})`);
    if (errors.length) return { errors, warnings };

    const counts = {};
    const actorMap = def.actors || {};
    def.map.forEach((r, y) => [...r].forEach((ch, x) => {
      counts[ch] = (counts[ch] || 0) + 1;
      if (isActorChar(ch)) {
        const type = actorMap[ch];
        if (!type) err(`(${x},${y}) の "${ch}" が actors にありません`);
        else if (opts.actorTypes && !opts.actorTypes.includes(type)) err(`(${x},${y}) の敵・アイテム "${type}" はまだ登録されていません`);
      } else if (!(ch in C.LEGEND)) {
        err(`(${x},${y}) の "${ch}" は使えない文字です`);
      }
    }));
    if (counts.P !== 1) err(`P (スタート) は 1 つにしてください (今は ${counts.P || 0})`);
    if (counts.G !== 1) err(`G (ゴール) は 1 つにしてください (今は ${counts.G || 0})`);
    for (const [letter, type] of Object.entries(actorMap)) {
      if (!isActorChar(letter)) err(`actors のキー "${letter}" は小文字 1 文字 (o 以外) にしてください`);
      if (typeof type !== "string") err(`actors の "${letter}" の値は敵・アイテムの id (文字列) にしてください`);
    }
    return { errors, warnings };
  }

  const api = { ...C, isActorChar, parseStage, validateStage };
  if (P) P.contracts = api;
  else root.PopoContracts = api;
})();
