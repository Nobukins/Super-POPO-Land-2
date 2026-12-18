// ぷるクラゲの絵 (26x20)。やわらかい時は水色、トゲを出す時は赤。点めつ用の warn、ふまれた時の squish。
// かさ (丸い頭) は計算で描く。
// 持ち主: 見た目係 (roles/artist.md)  ※ 新作案 4 の試作で敵・アイテム係が仮に描いた。12 体の絵ができたら差しかえてよい
(() => {
  const W = 26, H = 20;
  // body: かさの色 / spikes: トゲを出すか / sway: 足のゆれ (0/1) / squash: つぶれ (0〜1) / angry: 怒り顔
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
        if (d <= 1) {
          const edge = d > 1 - 1.3 / Math.min(rx, ry) || y === base;
          set(x, y, edge ? "1" : body);
        }
      }
    }
    // てかり
    for (const [x, y] of [[7, top + 2], [8, top + 2], [6, top + 3], [7, top + 3], [9, top + 1]]) if (g[y] && g[y][x] === body) set(x, y, light);
    // 目と口
    const ey = base - 4;
    for (const ex of [9, 16]) {
      set(ex, ey, "4"); set(ex + 1, ey, angry ? "1" : "4");
      set(ex, ey + 1, angry ? "4" : "5"); set(ex + 1, ey + 1, "5");
    }
    if (angry) { set(12, ey + 3, "1"); set(13, ey + 3, "1"); set(11, ey + 2, "1"); set(14, ey + 2, "1"); }
    else { set(12, ey + 2, "6"); set(13, ey + 2, "6"); }
    // 足 (ゆれる)
    const legs = [5, 9, 12, 16, 20];
    for (let i = 0; i < legs.length; i++) {
      for (let k = 0; k < 5 - Math.round(squash * 2); k++) {
        const wob = ((k + i + sway) % 4 === 1) ? 1 : ((k + i + sway) % 4 === 3) ? -1 : 0;
        set(legs[i] + wob, base + 1 + k, k === 4 ? "6" : "1");
      }
    }
    // トゲ (かさのふちから外へ 3 ドット。根もとは黒、先は白)
    if (spikes) {
      for (const deg of [-90, -55, -125, -20, -160, 0, 180]) {
        const r = (deg * Math.PI) / 180;
        for (let k = 0; k <= 3; k++) {
          const x = Math.round(cx + Math.cos(r) * (rx + k));
          const y = Math.round(base + Math.sin(r) * (ry + k)) - (deg === 0 || deg === 180 ? 2 : 0);
          if (k > 0) set(x, y, k === 3 ? "9" : "1");
          if (k > 0 && deg === -90) set(x + 1, y, k === 3 ? "9" : "1");
        }
      }
    }
    return g.map((r) => r.join(""));
  }
  window.Popo.registerSprite("kurage", {
    size: [W, H],
    palette: {
      "1": "#18141c", "2": "#7fd8ff", "3": "#e8fbff", "4": "#ffffff", "5": "#18141c",
      "6": "#ff7aa8", "7": "#ffd0d8", "8": "#ff5a6a", "9": "#ffffff",
    },
    frames: {
      soft1: jelly({ sway: 0 }),
      soft2: jelly({ sway: 1 }),
      squish: jelly({ squash: 1 }),
      warn: jelly({ body: "8", light: "7", sway: 0 }),
      spike1: jelly({ body: "8", light: "7", spikes: true, sway: 0, angry: true }),
      spike2: jelly({ body: "8", light: "7", spikes: true, sway: 1, angry: true }),
    },
  });
})();
