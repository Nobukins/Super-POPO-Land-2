// キングメテオの 巨大ワールド = ワールド 9 (湊の アイデア)。クレインを たおした あと、ポポ諸島の まん中の 海から せり上がる
// 火星みたいな 赤い 岩山 + くろい 鉄の 凶悪な 機械の きち (まん中に 黄緑の コア・歯の ある 門・とがった 塔)
// ムービー (js/movie.js)・ポポ諸島の マップ (js/beachmap.js)・ワールド 9の マップ (js/worldmaps2.js) で つかう
// PopoMeteoWorld.draw(ctx, x, base, hw, h, t, grow)  hw = はばの はんぶん、h = 高さ、grow = 0〜1 (せり上がり)
(() => {
  "use strict";
  const O = "#0c0810", PEAK = [[-0.8, 0.4, 0.17], [-0.48, 0.52, 0.18], [0, 0.62, 0.36], [0.46, 0.5, 0.18], [0.8, 0.43, 0.17]];
  const hash = (a, b) => { let h = (a * 374761393 + b * 668265263) | 0; h = (h ^ (h >>> 13)) * 1274126177; return ((h ^ (h >>> 16)) >>> 0) % 1000 / 1000; };
  const prof = (u) => { let v = 0.3 * Math.sqrt(Math.max(0, 1 - Math.abs(u) ** 2.2)); for (const [c, k, w] of PEAK) v = Math.max(v, k * (1 - Math.abs(u - c) / w * 0.55) * (Math.abs(u - c) < w ? 1 : 0)); return v; };
  function draw(ctx, x, base, hw, h, t, grow = 1) {
    if (grow <= 0) return;
    const R = (a, b, w, d, c) => { ctx.fillStyle = c; ctx.fillRect(Math.round(a), Math.round(b), Math.max(1, Math.round(w)), Math.max(1, Math.round(d))); };
    const s = hw > 60 ? 2 : 1, B = base + (1 - grow) * h, blink = (k) => Math.sin(t * 4 + k * 1.7) > -0.2;
    const disc = (cx, cy, r, c) => { for (let d = -Math.round(r); d <= r; d++) { const q = Math.sqrt(Math.max(0, r * r - d * d)); R(cx - q, cy + d, q * 2 + 1, 1, c); } };
    // とげ: (x, y) から (dx, dy) へ とがる 鉄の つの
    const horn = (hx, hy, dx, dy, w) => { const n = Math.ceil(Math.hypot(dx, dy)); for (const p of [0, 1]) for (let i = 0; i <= n; i++) { const k = i / n, q = w * (1 - k), X = hx + dx * k * (0.5 + k * 0.5), Y = hy + dy * k; if (!p) R(X - q / 2 - 1, Y - q / 2 - 1, q + 2, q + 2, O); else { R(X - q / 2, Y - q / 2, q, q, "#34303e"); R(X - q / 2, Y - q / 2, q * 0.4, q, "#7a7488"); } } };
    ctx.save(); ctx.beginPath(); ctx.rect(x - hw * 1.6, base - h * 1.6, hw * 3.2, h * 1.6); ctx.clip();
    // よこから つきでる 大きな つの
    for (const q of [-1, 1]) { horn(x + q * hw * 0.88, B - h * 0.12, q * hw * 0.3, -h * 0.34, hw * 0.1); horn(x + q * hw * 0.64, B - h * 0.3, q * hw * 0.16, -h * 0.36, hw * 0.07); horn(x + q * hw * 0.2, B - h * 0.54, q * hw * 0.14, -h * 0.26, hw * 0.06); }
    // 赤い 岩山 (火星の 色)
    for (let c = -hw; c < hw; c += s) { const top = Math.round(prof(c / hw) * h / s) * s; R(x + c - s, B - top - s, s * 3, top + s, O); }
    for (let c = -hw; c < hw; c += s) {
      const u = c / hw, top = Math.round(prof(u) * h / s) * s, sl = prof(u + 0.03) - prof(u - 0.03), C = sl > 0.004 ? ["#d8744a", "#a8482e", "#6a2a22"] : sl < -0.004 ? ["#8a3a2a", "#642620", "#3c1618"] : ["#b05636", "#803426", "#501e1c"];
      for (let y = 0; y < top; y += s) { const n = hash(Math.floor(c / s), Math.floor(y / s)), k = y / top; R(x + c, B - y - s, s, s, k > 0.86 ? C[0] : k < 0.24 || n > 0.9 ? C[2] : n < 0.08 ? C[0] : C[1]); }
    }
    // 岩に うちこまれた くろい 鉄の よろい (すそ)
    const pw = Math.max(5, hw / 9); for (let c = -hw * 0.92, k = 0; c < hw * 0.92 - 1; c += pw, k++) { const H2 = h * (0.1 + (k % 2) * 0.035), w = Math.min(pw, hw * 0.92 - c); R(x + c, B - H2 - 1, w, H2 + 1, O); R(x + c + 1, B - H2, w - 2, H2, "#2c2836"); R(x + c + 1, B - H2, w - 2, 1, "#6e687c"); if (blink(k)) R(x + c + w / 2 - s / 2, B - H2 * 0.6, s, s, "#c8ff1a"); }
    // 青い マグマの パイプ
    for (const [u, k, m] of [[-0.48, 0.44, 1], [0.46, 0.42, 2], [-0.8, 0.3, 3], [0.8, 0.32, 4]]) { const w = Math.max(1, hw * 0.022), X = x + u * hw; R(X - w - 1, B - k * h, w * 2 + 2, k * h, O); for (let y = 0; y < k * h; y += s) R(X - w, B - y - s, w * 2, s, (y / s + t * 10 + m * 3 | 0) % 6 < 2 ? "#dcf4ff" : (y / s + t * 10 + m * 3 | 0) % 6 < 4 ? "#5aa8ff" : "#2a5aff"); for (let y = h * 0.14; y < k * h; y += h * 0.1) R(X - w - s, B - y, w * 2 + s * 2, s * 1.5, "#5a5468"); }
    // とがった 鉄の 塔
    const tower = (u, k, w, hh, big) => {
      const X = x + u * hw, W = w * hw, Y = B - k * h, H2 = hh * h; for (const q of [-1, 1]) horn(X + q * W, Y - H2 * 0.35, q * W * 0.9, -H2 * 0.75, W * 0.6);
      R(X - W - 1, Y - H2, W * 2 + 2, H2 + s * 2, O); R(X - W, Y - H2 + 1, W * 2, H2, "#2a2634"); R(X - W, Y - H2 + 1, W * 0.45, H2, "#5c566a"); R(X + W * 0.6, Y - H2 + 1, W * 0.4, H2, "#18141e"); for (let q = 0.25; q < 1; q += 0.25) R(X - W, Y - H2 * q, W * 2, 1, O);
      if (big) { for (const g of [-1, 1]) for (let q = 0; q < W * 0.6; q++) R(X + g * (W * 0.16 + q), Y - H2 * 0.62 - q * 0.55, 1, Math.max(2, H2 * 0.16), blink(0) ? "#c8ff1a" : "#8ad800"); // つりあがった 黄緑の 目
        const cw = W * 1.35, ch = h * 0.06; R(X - cw - 1, Y - H2 - ch, cw * 2 + 2, ch + 1, O); R(X - cw, Y - H2 - ch + 1, cw * 2, ch - 1, "#ffd23a"); for (const q of [-1, 0, 1]) { R(X + q * (cw - s * 1.5) - s * 1.5, Y - H2 - ch * 2.2, s * 3, ch * 1.4, O); R(X + q * (cw - s * 1.5) - s * 0.5, Y - H2 - ch * 2.2 + s, s, ch * 1.4, "#ffd23a"); }
      } else { horn(X, Y - H2, 0, -h * 0.13, W * 1.3); R(X - W * 0.5, Y - H2 * 0.7, W, Math.max(1, H2 * 0.13), blink(u * 9) ? "#c8ff1a" : "#3a5a08"); }
    };
    tower(-0.48, 0.48, 0.07, 0.13); tower(0.46, 0.46, 0.07, 0.13); tower(0, 0.6, 0.13, 0.22, true);
    // まん中の コア: はぐるまが まわる 黄緑の 目
    const cy = B - h * 0.38, cr = Math.min(hw * 0.2, h * 0.17); for (const p of [0, 1]) for (let k = 0; k < 10; k++) { const a = t * 0.8 + k * Math.PI / 5; disc(x + Math.cos(a) * cr, cy + Math.sin(a) * cr, cr * 0.2 + (p ? 0 : 1), p ? "#5c566a" : O); }
    disc(x, cy, cr + 1, O); disc(x, cy, cr, "#3a3546"); disc(x, cy, cr * 0.76, O); const g = 0.5 + Math.sin(t * 3) * 0.12; disc(x, cy, cr * 0.68, "#3a6a08"); disc(x, cy, cr * g, "#a8f010"); disc(x, cy, cr * g * 0.6, "#f0ff7a"); R(x - cr * 0.09, cy - cr * 0.5, cr * 0.2 + 1, cr, "#0c1404");
    // 歯の ある 門
    if (hw > 24) { const gw = hw * 0.12, gh = h * 0.16; R(x - gw - s * 2, B - gh - s * 2, gw * 2 + s * 4, gh + s * 2, O); R(x - gw - s, B - gh - s, gw * 2 + s * 2, gh + s, "#5c566a"); R(x - gw, B - gh, gw * 2, gh, "#142204"); R(x - gw * 0.6, B - gh * 0.6, gw * 1.2, gh * 0.6, "#7ac808"); const n = 4, tw = gw * 2 / n; for (let k = 0; k < n; k++) for (let q = 0; q < tw / 2; q++) { R(x - gw + k * tw + q, B - gh, tw - q * 2, q * 1.6 + 1, "#c8c4d4"); R(x - gw + k * tw + q, B - q * 1.2 - 1, tw - q * 2, 1, "#c8c4d4"); } }
    // けむり
    for (const [u, k] of [[-0.8, 0.44], [0.8, 0.47]]) for (let q = 0; q < 4; q++) { const v = (t * 0.35 + q / 4 + (u > 0 ? 0.1 : 0)) % 1; ctx.globalAlpha = 0.6 * (1 - v); disc(x + u * hw + Math.sin(v * 5 + q) * hw * 0.03 + v * hw * 0.06, B - k * h - v * h * 0.24, hw * (0.02 + v * 0.05), v < 0.2 ? "#ff6a3a" : "#3a2a34"); ctx.globalAlpha = 1; }
    // まわりを とぶ いんせき
    if (grow > 0.85) for (let k = 0; k < 5; k++) { const a = t * 0.5 + k * 1.257, X = x + Math.cos(a) * hw * 1.2, Y = B - h * 0.55 + Math.sin(a) * h * 0.12 + Math.sin(t * 2 + k) * 2, r = s * (2 + k % 3); R(X - r - 1, Y - r + 1, r * 2 + 2, r * 2 - 2, O); R(X - r + 1, Y - r - 1, r * 2 - 2, r * 2 + 2, O); R(X - r, Y - r + 1, r * 2, r * 2 - 2, "#8a3a2a"); R(X - r + 1, Y - r, r, r, "#d8744a"); }
    ctx.restore();
  }
  window.PopoMeteoWorld = { draw };
})();
