// キングメテオの 巨大ワールド (湊の アイデア)。クレインを たおした あと、ポポ諸島の まん中の 海から せり上がる
// ムービー (js/movie.js) と ポポ諸島の マップ (js/beachmap.js) で つかう
// PopoMeteoWorld.draw(ctx, x, base, hw, h, t, grow)  hw = はばの はんぶん、h = 高さ、grow = 0〜1 (せり上がり)
(() => {
  "use strict";
  const O = "#140c18", PEAK = [[-0.78, 0.36, 0.17], [-0.46, 0.54, 0.17], [0, 0.66, 0.34], [0.44, 0.5, 0.17], [0.78, 0.4, 0.17]];
  const hash = (a, b) => { let h = (a * 374761393 + b * 668265263) | 0; h = (h ^ (h >>> 13)) * 1274126177; return ((h ^ (h >>> 16)) >>> 0) % 1000 / 1000; };
  const prof = (u) => { let v = 0.3 * Math.sqrt(Math.max(0, 1 - Math.abs(u) ** 2.2)); for (const [c, k, w] of PEAK) v = Math.max(v, k * (1 - Math.abs(u - c) / w * 0.55) * (Math.abs(u - c) < w ? 1 : 0)); return v; };
  function draw(ctx, x, base, hw, h, t, grow = 1) {
    if (grow <= 0) return;
    const R = (a, b, w, d, c) => { ctx.fillStyle = c; ctx.fillRect(Math.round(a), Math.round(b), Math.max(1, Math.round(w)), Math.max(1, Math.round(d))); };
    const s = hw > 60 ? 3 : hw > 40 ? 2 : 1, B = base + (1 - grow) * h; ctx.save(); ctx.beginPath(); ctx.rect(x - hw * 1.6, base - h * 1.6, hw * 3.2, h * 1.6); ctx.clip();
    const flame = (fx, fy, z) => { for (let q = 0; q < 6; q++) { const w = (6 - q) * z * 0.36, k = Math.sin(t * 9 + q + fx) * z * 0.3; R(fx - w + k, fy - (q + 1) * z, w * 2, z + 1, q < 2 ? "#dcf4ff" : q < 4 ? "#6ab8ff" : "#2a6aff"); } };
    // 岩山 (いんせきの 色)
    for (let c = -hw; c < hw; c += s) {
      const u = c / hw, top = Math.round(prof(u) * h / s) * s, sl = prof(u + 0.03) - prof(u - 0.03); R(x + c - s, B - top - s, s * 3, top + s, O);
    }
    for (let c = -hw; c < hw; c += s) {
      const u = c / hw, top = Math.round(prof(u) * h / s) * s, sl = prof(u + 0.03) - prof(u - 0.03), C = sl > 0.004 ? ["#9a6048", "#74463a", "#4e2e30"] : sl < -0.004 ? ["#6a3e38", "#4e2c30", "#341e28"] : ["#7e4c3e", "#5e3834", "#42262c"];
      for (let y = 0; y < top; y += s) { const n = hash(Math.floor(c / s), Math.floor(y / s)), k = y / top; R(x + c, B - y - s, s, s, k > 0.86 ? C[0] : k < 0.24 || n > 0.9 ? C[2] : n < 0.08 ? C[0] : C[1]); }
    }
    // クレーター
    for (const [u, k, r] of [[-0.62, 0.14, 0.09], [-0.3, 0.2, 0.07], [0.27, 0.15, 0.1], [0.62, 0.18, 0.07], [-0.12, 0.4, 0.05]]) for (let d = -4; d <= 4; d++) { const q = r * hw * Math.sqrt(1 - (d / 4.6) ** 2), H2 = r * hw * 0.16; R(x + u * hw - q, B - k * h + d * H2, q * 2, H2 + 1, d < -1 ? "#241420" : d > 2 ? "#9a6048" : "#38202a"); }
    // 青い マグマの 川
    for (const [u, k, m] of [[-0.46, 0.5, 1], [0.12, 0.56, 2], [0.78, 0.36, 3]]) for (let y = k * h; y > 0; y -= s) { const w = s * (1.2 + (1 - y / (k * h)) * 1.6), fx = x + u * hw + Math.sin(y / h * 14 + m) * hw * 0.05; R(fx - w, B - y, w * 2, s, "#2a6aff"); R(fx - w / 2, B - y, w, s, (y / s + t * 9 | 0) % 5 < 2 ? "#dcf4ff" : "#6ab8ff"); }
    // お城: まん中の 塔 + 左右の 塔
    const tower = (u, k, w, hh, big) => { const X = x + u * hw, W = w * hw, Y = B - k * h, H2 = hh * h; R(X - W - s, Y - H2, W * 2 + s * 2, H2 + s * 2, O); R(X - W, Y - H2 + s, W * 2, H2, "#3c3460"); R(X - W, Y - H2 + s, W * 0.5, H2, "#5c5490"); R(X + W * 0.6, Y - H2 + s, W * 0.4, H2, "#28224a");
      const cw = W * 1.35, ch = big ? h * 0.06 : h * 0.035; R(X - cw - s, Y - H2 - ch, cw * 2 + s * 2, ch + s, O); R(X - cw, Y - H2 - ch + s, cw * 2, ch - s, "#ffd23a"); for (const q of [-1, 0, 1]) { R(X + q * (cw - s * 1.5) - s * 1.5, Y - H2 - ch * 2.2, s * 3, ch * 1.4, O); R(X + q * (cw - s * 1.5) - s * 0.5, Y - H2 - ch * 2.2 + s, s, ch * 1.4, "#ffd23a"); }
      for (let q = 0; q < (big ? 3 : 2); q++) for (const g of big ? [-0.45, 0.45] : [0]) R(X + g * W - s, Y - H2 * (0.8 - q * 0.26), s * 2, s * 2.4, Math.sin(t * 3 + q + u * 9) > -0.6 ? "#8ad8ff" : "#2a6aff"); };
    tower(-0.46, 0.5, 0.07, 0.13); tower(0.44, 0.47, 0.07, 0.13); tower(0, 0.62, 0.13, 0.2, true);
    if (hw > 30) { R(x - hw * 0.07 - s, B - h * 0.14, hw * 0.14 + s * 2, h * 0.14, O); R(x - hw * 0.07, B - h * 0.13, hw * 0.14, h * 0.13, "#0a0610"); } // 入り口
    flame(x - hw * 0.78, B - h * 0.35, h * 0.022); flame(x + hw * 0.78, B - h * 0.39, h * 0.022);
    // まわりを とぶ いんせき
    if (grow > 0.85) for (let k = 0; k < 5; k++) { const a = t * 0.5 + k * 1.257, X = x + Math.cos(a) * hw * 1.2, Y = B - h * 0.55 + Math.sin(a) * h * 0.12 + Math.sin(t * 2 + k) * 2, r = s * (2 + k % 3); R(X - r - 1, Y - r + 1, r * 2 + 2, r * 2 - 2, O); R(X - r + 1, Y - r - 1, r * 2 - 2, r * 2 + 2, O); R(X - r, Y - r + 1, r * 2, r * 2 - 2, "#74463a"); R(X - r + 1, Y - r, r, r, "#b07050"); }
    ctx.restore();
  }
  window.PopoMeteoWorld = { draw };
})();
