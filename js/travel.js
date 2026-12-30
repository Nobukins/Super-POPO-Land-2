// せかいの ちず (湊の スケッチどおりの ならび)
//   ゆきやま → さばく → くも
//      ↑      ポポ諸島 ↙ ↘
//   はらっぱ ↗ ↓  マグマ  ジャングル   (ジャングルの あとは ポポ諸島に もどって 2-5・2-6 → ふねで マグマ)
//   ワールドの あいだを うつる とき、ポポが この 上を すすむ (go)。マップで B を おすと、行った ことの ある ワールドを えらべる (openFree)
//   update は えらんだ ワールドの 番号 / "done" / "back" / null を かえす
(() => {
  "use strict";
  const FONT = '12px "DotGothic16", "Hiragino Kaku Gothic ProN", "Hiragino Sans", "Noto Sans JP", "Meiryo", "IPAGothic", sans-serif';
  const AT = { 1: [66, 172], 2: [196, 118], 3: [58, 82], 4: [182, 50], 5: [316, 66], 6: [320, 172], 7: [194, 182] };
  const NAME = { 1: "ポポの はらっぱ", 2: "ポポ諸島", 3: "ポポゆきやま", 4: "ポポさばく", 5: "ポポそらじま", 6: "ポポジャングル", 7: "ポポかざん" };
  // [a, b, まん中の 点, のりもの]。1 → 3 は はらっぱから 上へ いく 道
  const ROADS = [[1, 2, [120, 142], "boat"], [2, 3, [104, 122], "walk"], [1, 3, [40, 128], "walk"], [3, 4, [120, 52], "walk"], [4, 5, [250, 30], "fly"], [5, 2, [262, 74], "rain"], [2, 6, [258, 156], "boat"], [2, 7, [170, 156], "boat"]];
  function create(env) {
    const { ctx, W, H, A, Input, Snd, isOpen } = env, O = "#1a1030";
    const R = (x, y, w, h, c) => { ctx.fillStyle = c; ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); };
    const ell = (x, y, rx, ry, c) => { for (let d = -Math.floor(ry); d <= ry; d++) { const q = Math.round(rx * Math.sqrt(Math.max(0, 1 - (d / (ry + 0.5)) ** 2))); R(x - q, y + d, q * 2 + 1, 1, c); } };
    const st = { t: 0, at: 1, leg: null, free: false, out: 0, pick: 0 };
    const road = (a, b) => ROADS.find((r) => (r[0] === a && r[1] === b) || (r[0] === b && r[1] === a));
    const pt = (r, u) => { const a = AT[r[0]], b = AT[r[1]], m = r[2], v = 1 - u; return [v * v * a[0] + 2 * v * u * m[0] + u * u * b[0], v * v * a[1] + 2 * v * u * m[1] + u * u * b[1]]; };
    const face = (r, u) => (r[0] === st.leg.from ? pt(r, u) : pt(r, 1 - u));
    function start(from, to, sp) { st.leg = { from, to, t: 0, sp, r: road(from, to) }; const k = st.leg.r[3]; Snd.play(k === "boat" ? "ufo" : k === "fly" ? "splash" : "select"); }
    function go(from, to) { Object.assign(st, { t: 0, at: from, free: false, out: 0, pick: 0, leg: null }); start(from, to, 1.9); Snd.stopMusic(); }
    function openFree(at) { Object.assign(st, { t: 0, at, free: true, out: 0, pick: 0, leg: null }); Snd.play("select"); }
    const can = (w) => w >= 1 && w <= 7 && isOpen(w);
    function update(dt, tap) {
      st.t += dt;
      if (st.leg) {
        st.leg.t += dt / st.leg.sp;
        if (!st.free && st.t > 0.3 && (Input.pressed("jump") || Input.pressed("start") || tap)) st.leg.t = Math.max(st.leg.t, 1);
        if (st.leg.t < 1) return null;
        st.at = st.leg.to; st.leg = null; Snd.play("select"); if (!st.free) st.out = 0.001; return null;
      }
      if (st.out) { st.out += dt; return st.out > 0.45 ? (st.free ? st.pick : "done") : null; }
      const step = (to) => { if (can(to)) start(st.at, to, 0.75); else Snd.play("bump"); };
      if (Input.pressed("right")) { step(st.at === 5 || st.at === 7 ? 2 : st.at === 2 && can(6) ? 6 : st.at === 6 ? 0 : st.at + 1); }
      else if (Input.pressed("left")) { step(st.at === 6 || st.at === 7 ? 2 : st.at === 2 ? 1 : st.at === 3 ? 1 : st.at - 1); }
      else if (Input.pressed("up")) { step({ 1: 3, 2: can(5) ? 5 : 3, 3: 4, 4: 5, 6: 2, 7: 2 }[st.at] || 0); }
      else if (Input.pressed("down")) { step({ 2: can(7) ? 7 : can(6) ? 6 : 1, 3: 1, 4: 3, 5: 2 }[st.at] || 0); }
      else if (st.t > 0.3 && Input.pressed("run")) return "back";
      else if (st.t > 0.3 && (Input.pressed("jump") || Input.pressed("start") || tap)) { st.pick = st.at; st.out = 0.001; Snd.play("appear"); }
      return null;
    }
    // ---- 絵
    function land(x, y, rx, ry, c, lo, hi) { ell(x, y + 5, rx + 2, ry + 2, O); ell(x, y + 4, rx + 1, ry + 1, lo); ell(x, y, rx + 1, ry + 1, O); ell(x, y, rx, ry, c); ell(x - rx * 0.15, y - ry * 0.25, rx * 0.7, ry * 0.5, hi); }
    function tri(x, y, w, h, l, d) { for (let k = 0; k <= h; k++) { const q = w * k / h; R(x - q - 1, y - h + k, q * 2 + 3, 1, O); R(x - q, y - h + k, q + 1, 1, l); R(x, y - h + k, q + 1, 1, d); } }
    function tree(x, y, c, h) { R(x - 1, y - 5, 3, 6, "#6a4028"); ell(x, y - 9, 7, 6, O); ell(x, y - 9, 6, 5, c); ell(x - 2, y - 11, 3, 2, h); }
    function cloud(x, y, s, c = "#ffffff", d = "#c4dcf4") { for (const k of [0, 1]) for (const [a, b, r] of [[-1.5, 0.1, 0.9], [-0.5, -0.4, 1.2], [0.6, -0.3, 1.1], [1.5, 0.1, 0.8]]) ell(x + a * s, y + b * s + (k ? 0 : 3), r * s, r * s * 0.72, k ? c : d); }
    const DRAW = {
      1(x, y, t) { land(x, y, 54, 24, "#6ac84a", "#8a5a34", "#8ae06a"); for (const [a, b, c] of [[-34, -4, "#7ac8ff"], [-22, 4, "#ffd06a"], [-36, 10, "#ff9ac0"]]) { R(x + a - 6, y + b - 7, 13, 9, O); R(x + a - 5, y + b - 6, 11, 7, "#fff4e0"); R(x + a - 1, y + b - 3, 3, 4, "#8a5428"); ell(x + a, y + b - 8, 7, 4, O); ell(x + a, y + b - 8, 6, 3, c); }
        tree(x - 6, y - 8, "#3a9a44", "#6ac85a"); tree(x + 8, y + 15, "#3a9a44", "#6ac85a"); for (let k = 0; k < 4; k++) R(x + 38 + k * 6, y - 20 - k * 2, 5, 4, k % 2 ? "#c88a4a" : "#a86a38"); label("みなと", x + 40, y - 34, "#ffe08a"); },
      2(x, y, t) { ell(x, y, 72, 33, "#4ab0e8"); ell(x, y, 66, 29, "#5ac8e8"); for (const [a, b, r] of [[-44, 4, 15], [-12, -14, 12], [6, 10, 17], [40, -10, 14], [46, 12, 13]]) { ell(x + a, y + b + 2, r + 2, r * 0.45 + 2, "#c8f4f8"); ell(x + a, y + b + 1, r, r * 0.45, "#c89a5a"); ell(x + a, y + b, r, r * 0.45, "#f8e0a0"); }
        for (const [a, b] of [[-48, 2], [-10, -15], [46, -12], [10, 8]]) { for (let k = 0; k < 9; k++) R(x + a + Math.sin(k / 5) * 2, y + b - k, 2, 1, "#8a5a34"); for (const s of [-1, 1]) for (let k = 0; k < 6; k++) R(x + a + 2 + s * k, y + b - 10 + k * k * 0.14, 2, 2, "#3aa84a"); }
        for (let k = 0; k < 6; k++) R(x - 58 + ((k * 23 + t * 5) % 116), y - 18 + k * 7, 6, 1, "#c8f4f8"); },
      3(x, y) { land(x, y, 48, 19, "#eef4ff", "#7a90b8", "#ffffff"); tri(x - 14, y + 2, 20, 34, "#8aa0d8", "#5a70a8"); tri(x + 14, y + 6, 17, 26, "#8aa0d8", "#5a70a8"); for (const [a, b] of [[-14, -32], [14, -20]]) for (let k = 0; k < 9; k++) R(x + a - k * 0.6, y + b + k, k * 1.2 + 1, 1, "#ffffff"); tree(x + 34, y + 6, "#4a8a88", "#e8f8ff"); tree(x - 34, y + 9, "#4a8a88", "#e8f8ff"); },
      4(x, y) { land(x, y, 46, 16, "#f0c868", "#a8763a", "#ffe09a"); tri(x + 8, y + 4, 21, 24, "#ffdc8a", "#c8963a"); tri(x - 17, y + 7, 11, 12, "#ffdc8a", "#c8963a"); for (const a of [-34, 36]) { R(x + a - 1, y - 7, 4, 13, O); R(x + a, y - 6, 2, 11, "#3a9a4a"); R(x + a - 4, y - 3, 4, 2, "#3a9a4a"); R(x + a - 4, y - 6, 2, 4, "#3a9a4a"); } },
      5(x, y, t) { const b = Math.sin(t * 1.6) * 2; cloud(x, y + 6 + b, 22); land(x - 4, y - 5 + b, 26, 8, "#7ae06a", "#a8744a", "#a8f090"); R(x + 4, y - 25 + b, 13, 19, O); R(x + 5, y - 24 + b, 11, 18, "#8a8ad0"); R(x + 8, y - 13 + b, 5, 7, O); cloud(x + 10, y - 27 + b, 6, "#7a7aa8", "#50507a"); tree(x - 18, y - 6 + b, "#3aa84a", "#7ad86a"); },
      6(x, y) { land(x, y, 50, 20, "#3a9a44", "#5a4028", "#4ab054"); for (let k = 0; k < 40; k++) R(x - 20 + Math.sin(k / 6) * 4 + k * 0.3, y - 18 + k, 6, 1, "#4ab8d8"); for (const [a, b] of [[-38, 0], [-28, 10], [-30, -8], [6, -10], [20, -4], [34, 2], [12, 8], [28, 12]]) tree(x + a, y + b, "#1e7a3a", "#4ab054"); ell(x + 2, y + 15, 5, 5, "#ff5a8a"); ell(x + 2, y + 15, 2, 2, "#ffd84a"); },
      7(x, y, t) { land(x, y, 40, 15, "#6a4a54", "#3a2430", "#80606a"); tri(x + 4, y + 5, 25, 32, "#8a5a5e", "#5e3a48"); R(x - 1, y - 29, 11, 4, "#ffd040"); for (let k = 0; k < 24; k++) R(x + 2 + Math.sin(k / 4) * 2, y - 26 + k, 4, 1, k % 6 < 2 ? "#ffd040" : "#ff6a20"); for (let k = 0; k < 4; k++) { const u = (t * 0.5 + k / 4) % 1; ctx.globalAlpha = 1 - u; ell(x + 4 + u * 12, y - 32 - u * 16, 3 + u * 5, 3 + u * 4, "#8a7078"); ctx.globalAlpha = 1; } },
    };
    function label(s, x, y, c = "#ffffff") { ctx.font = FONT; ctx.textBaseline = "top"; ctx.textAlign = "center"; ctx.fillStyle = O; for (const [a, b] of [[-1, 0], [1, 0], [0, -1], [0, 1], [1, 1], [-1, -1]]) ctx.fillText(s, Math.round(x) + a, Math.round(y) + b); ctx.fillStyle = c; ctx.fillText(s, Math.round(x), Math.round(y)); ctx.textAlign = "left"; }
    const RB = ["#ff6a7a", "#ffb05a", "#fff07a", "#7ae08a", "#6ab8ff", "#b08af0"];
    function drawRoad(r, t) {
      const on = isOpen(r[0]) && isOpen(r[1]), now = st.leg && st.leg.r === r;
      if (r[3] === "rain") { if (on || now) RB.forEach((c, k) => { for (let u = 0.12; u < 0.86; u += 0.01) { const p = pt(r, u); R(p[0], p[1] - 6 + k * 2, 3, 2, c); } }); }
      else for (let u = 0.2; u < 0.82; u += 0.05) { const p = pt(r, u), lit = now && Math.floor(t * 12 - (r[0] === st.leg.from ? u : 1 - u) * 18) % 4 === 0; if (!on && !now) { R(p[0], p[1], 2, 2, "rgba(255,255,255,0.35)"); continue; } R(p[0] - 2, p[1] - 1, 6, 5, O); R(p[0] - 1, p[1], 4, 3, lit ? "#ffffff" : r[3] === "boat" ? "#a8f0ff" : "#ffe08a"); }
      if (!on && !now) return;
      const from = r[0], a = pt(r, 0.76), b = pt(r, 0.8), ang = Math.atan2(b[1] - a[1], b[0] - a[0]); // やじるし (お話の じゅん)
      if (from) { ctx.fillStyle = O; for (const [g, c] of [[2, O], [0, "#ffffff"]]) { ctx.fillStyle = c; for (let k = 0; k < 7 + g; k++) for (let q = -k; q <= k; q++) { const X = b[0] + Math.cos(ang) * (4 + g - k) - Math.sin(ang) * q * 0.75, Y = b[1] + Math.sin(ang) * (4 + g - k) + Math.cos(ang) * q * 0.75; ctx.fillRect(Math.round(X), Math.round(Y), 1, 1); } } }
    }
    function draw() {
      const t = st.t;
      R(0, 0, W, H, "#2a78c8"); for (let k = 0; k < 60; k++) R((k * 67 + Math.floor(t * 4) * (k % 3 ? 1 : 0)) % W, 22 + (k * 41) % (H - 44), 7, 1, k % 2 ? "#4a98e0" : "#3a88d4");
      for (const w of [4, 3, 5, 2, 1, 6, 7]) {
        const [x, y] = AT[w], seen = isOpen(w) || (st.leg && st.leg.to === w);
        if (seen) DRAW[w](x, y, t); else { cloud(x, y, 15, "#8aa0c8", "#6a80a8"); label("?", x, y - 8); }
      }
      for (const r of ROADS) drawRoad(r, t);
      for (const w of [1, 2, 3, 4, 5, 6, 7]) if (isOpen(w) || (st.leg && st.leg.to === w)) label(NAME[w], AT[w][0], AT[w][1] + (w === 2 ? 14 : w === 5 ? 20 : 8), w === st.at && !st.leg ? "#ffe08a" : "#ffffff");
      // ポポ
      let [px, py] = AT[st.at], frame = "idle", hop = Math.abs(Math.sin(t * 4)) * 3; const s2 = Math.floor(t * 8) % 2 ? 1 : 2;
      if (st.leg) {
        const u = Math.min(1, st.leg.t), e = u * u * (3 - 2 * u); [px, py] = face(st.leg.r, e); hop = 0; const k = st.leg.r[3], left = AT[st.leg.to][0] < AT[st.leg.from][0];
        frame = k === "fly" || k === "rain" ? "jump" : k === "boat" ? "idle" : "walk_" + (left ? "left" : "right") + s2;
        if (k === "fly") { const up = Math.sin(e * Math.PI) * 6; py -= up; for (let q = 0; q < 8; q++) R(px - 5 + (q * 5) % 11, py + 2 + ((t * 60 + q * 7) % 22), 3, 5, q % 2 ? "#c8f4ff" : "#4ab8f0"); }
        if (k === "boat") { const b = Math.sin(t * 7); R(px - 14, py - 4 + b, 29, 4, O); R(px - 13, py - 3 + b, 27, 2, "#ffffff"); for (let q = 0; q < 6; q++) R(px - 12 + q, py - 1 + b + q, 25 - q * 2, 1, q > 4 ? O : "#ff5a8a"); for (let q = 0; q < 4; q++) R(px + (left ? 14 : -20) + q * 2, py + 3 + (q % 2) * 2, 4, 1, "#ffffff"); py -= 3 - b; }
      }
      ctx.drawImage(A.popoFrame(frame, "normal", null), Math.round(px - 16), Math.round(py - 29 - hop), 32, 32);
      R(0, 0, W, 18, "rgba(26,16,48,0.85)"); ctx.font = FONT; ctx.textBaseline = "top"; ctx.fillStyle = "#ffd23a"; ctx.fillText("せかいの ちず", 8, 3);
      R(0, H - 18, W, 18, "rgba(26,16,48,0.85)"); ctx.fillStyle = "#ffffff";
      if (st.leg && !st.free) ctx.fillText(NAME[st.leg.from] + "  →  " + NAME[st.leg.to], 8, H - 15);
      else { ctx.fillText(NAME[st.leg ? st.leg.to : st.at], 8, H - 15); if (st.free) { ctx.textAlign = "right"; ctx.fillStyle = "#ffd0e8"; ctx.fillText("← → ↑ ↓: えらぶ  A: 行く  B: もどる", W - 6, H - 15); ctx.textAlign = "left"; } }
      const f = st.out ? st.out / 0.4 : st.t < 0.3 && !st.free ? 1 - st.t / 0.3 : 0; if (f > 0) R(0, 0, W, H, `rgba(255,255,255,${Math.min(1, f).toFixed(2)})`);
    }
    function hint() { // ワールドの マップの 右上
      if (!isOpen(2)) return; ctx.font = FONT; ctx.textBaseline = "top"; ctx.textAlign = "right"; ctx.fillStyle = "#a8f0ff"; ctx.fillText("B: せかいの ちず", W - 6, 3); ctx.textAlign = "left";
    }
    return { go, openFree, update, draw, hint, get at() { return st.at; } };
  }
  window.PopoTravel = { create };
})();
