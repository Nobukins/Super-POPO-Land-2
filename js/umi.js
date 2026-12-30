// 海の なかま (湊の アイデア)
//   タコツボ グミ: 水の中の グミは タコツボの メットを かぶっている。1回目で ツボが われて、2回目で たおせる
//   ウツボ: 水の中の 天井の ドカンから ニュッと のびてくる (あわが 出たら 合図)
//   ウニボン: 近づくと 赤く ふくらんで「ボン!」と トゲを とばす。そのあと しばらく つるつる (この ときは こわくない)
//   プロペットン: ロケットンの なかま。うしろの プロペラで すすむ
// つかう ところ: js/game.js (グミの メット)・js/sensui.js (2-5)・js/fushigi.js (2-6)
(() => {
  "use strict";
  const TILE = 16, LEN = 50;
  function create(env) {
    const { ctx, A, Snd, fn } = env, O = A.OUTLINE;
    const R = (x, y, w, h, c) => { ctx.fillStyle = c; ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); };
    const ell = (x, y, rx, ry, c) => { for (let d = -Math.floor(ry); d <= ry; d++) { const q = Math.round(rx * Math.sqrt(Math.max(0, 1 - (d / (ry + 0.5)) ** 2))); R(x - q, y + d, q * 2 + 1, 1, c); } };

    // ---- タコツボ メット。x, y = グミの 絵 (16x16) の 左上
    function pot(x, y) { // さかさまの つぼ: 上が そこ、ほそい くび、下が ひろい 口
      const C = ["#c8683a", "#f0a06a", "#8a3e22"], w = [6, 8, 10, 12, 12, 12, 12, 10, 8, 8]; y -= 9;
      w.forEach((n, k) => { const a = x + 8 - n / 2; R(a - 1, y + k, n + 2, 1, O); if (!k) return; R(a, y + k, n, 1, C[0]); if (k < 9) R(a + 1, y + k, 2, 1, C[1]); R(a + n - 2, y + k, 2, 1, C[2]); });
      ell(x + 8, y + 5, 2, 2, O); ell(x + 8, y + 5, 1, 1, "#5a2414"); // たこつぼの あな
      R(x + 3, y + 8, 10, 2, O); R(x + 4, y + 8, 8, 1, "#f4e4b8"); R(x + 6, y + 8, 1, 1, "#a8906a"); R(x + 9, y + 8, 1, 1, "#a8906a"); // なわ
      R(x + 1, y + 10, 14, 4, O); R(x + 2, y + 10, 12, 3, C[0]); R(x + 3, y + 10, 4, 1, C[1]); R(x + 11, y + 10, 3, 3, C[2]);
    }
    function potBreak(x, y) {
      Snd.play("brick"); const c = ["#c8683a", "#f0a06a", "#8a3e22", "#f4e4b8"];
      for (let k = 0; k < 14; k++) env.L.particles.push({ x: x + (Math.random() - 0.5) * 14, y: y + (Math.random() - 0.5) * 8, vx: (Math.random() - 0.5) * 170, vy: -60 - Math.random() * 120, g: 380, t: 0, life: 0.8, color: c[k % 4], size: 3 });
    }

    // ---- ウツボ。cx = ドカンの まん中、y = ドカンの 口 (下むき)
    const eel = (cx, y, k) => ({ cx, y, st: "in", t: -(k % 3) * 0.5, out: 0, a: k });
    function eelUpdate(e, dt, awake) { // さわると いたい はんいを かえす (出ていない ときは null)
      e.t += dt; e.a += dt; const go = (s) => { e.st = s; e.t = 0; };
      if (e.st === "in") { e.out = 0; if (e.t > 1.5 && awake) go("peek"); }
      else if (e.st === "peek") { e.out = 9; if (Math.floor(e.t * 8) !== Math.floor((e.t - dt) * 8)) env.L.particles.push({ x: e.cx + (Math.random() - 0.5) * 12, y: e.y + 8, vx: (Math.random() - 0.5) * 14, vy: 6, g: -60, t: 0, life: 0.7, color: "#d8f4ff", size: 3 }); if (e.t > 0.8) { go("bite"); if (Math.abs(e.cx - env.player.x - 9) < 170) Snd.play("swim"); } }
      else if (e.st === "bite") { e.out = 9 + (LEN - 9) * Math.min(1, e.t / 0.2); if (e.t > 1) go("back"); }
      else if (e.st === "back") { e.out = LEN * Math.max(0, 1 - e.t / 0.6); if (e.t > 0.6) go("in"); }
      else if (e.st === "ouch") { e.out = Math.max(0, e.out - 260 * dt); if (e.t > 4) go("in"); }
      return e.st === "ouch" || e.out < 6 ? null : { x: e.cx - 7, y: e.y - 2, w: 14, h: e.out };
    }
    function eelOuch(e) { e.st = "ouch"; e.t = 0; Snd.play("stomp"); }
    function eelDraw(e, cam) {
      const x = e.cx - cam, y = e.y; if (x < -40 || x > env.W + 40) return;
      if (e.out > 1) {
        ctx.save(); ctx.beginPath(); ctx.rect(Math.round(x) - 30, Math.round(y) - 3, 60, LEN + 40); ctx.clip();
        const hy = y + e.out - 10, wob = (yy) => Math.sin(yy * 0.13 + e.a * 5) * 3 * Math.min(1, Math.max(0, (yy - y) / 18)), n = Math.ceil(hy - y) + 5;
        for (let k = -4; k < n; k++) { const yy = y + k, q = x + wob(yy); R(q - 7, yy, 15, 1, O); R(q + 6, yy, 3, 1, k % 5 < 3 ? "#5a8a3a" : O); R(q - 6, yy, 12, 1, "#d8a830"); R(q - 6, yy, 3, 1, "#fff0b0"); if ((k + 40) % 9 < 4) R(q - 1 + ((k + 40) % 18 < 9 ? 0 : 3), yy, 3, 1, "#7a4a1a"); }
        // あたま: 右むきに かいて、下へ むける (口を パクッと ひらく)
        const q = x + wob(hy), op = e.st === "bite" ? 4 + Math.round(Math.abs(Math.sin(e.a * 9)) * 3) : 1; ctx.save(); ctx.translate(Math.round(q), Math.round(hy)); ctx.rotate(Math.PI / 2);
        const jaw = (s, col, len) => { for (let k = 0; k < len; k++) { const o = Math.round(op * k / len), h = k < len - 3 ? 6 : 6 - (k - len + 3) * 1.6; const a = s < 0 ? -o - h : o; R(k, a - 1, 1, h + 2, O); R(k, a, 1, h, col); } };
        for (let k = 0; k < 11; k++) { const o = Math.round(op * k / 13); R(k, -o, 1, o * 2 + 1, "#b82a4a"); }
        jaw(1, "#fff0b0", 12); jaw(-1, "#d8a830", 15); R(15, -op - 5, 1, 5, O); R(12, Math.round(op * 0.9), 1, 5, O);
        ell(-3, 0, 8, 8, O); ell(-3, 0, 7, 7, "#d8a830"); R(-9, 3, 10, 4, "#fff0b0"); R(-7, -5, 3, 2, "#7a4a1a"); R(-3, 1, 2, 2, "#7a4a1a"); R(12, -op - 4, 1, 1, O);
        for (const k of [5, 9, 12]) { const o = Math.round(op * k / 15); if (op > 2) { R(k, -o, 1, 3, "#ffffff"); if (k < 11) R(k + 1, o - 2, 1, 3, "#ffffff"); } }
        ell(2, -4, 4, 4, O); ell(2, -4, 3, 3, "#ffffff"); if (e.st === "ouch") R(-1, -4, 7, 1, O); else R(3, -5, 2, 4, O); R(-2, -9, 8, 2, O);
        ctx.restore();
        ctx.restore();
      }
      pipe(x, y);
    }
    function pipe(x, y) { // 天井から さがる ドカンの 口 (下むき)。タイルの 上に かく
      x = Math.round(x); R(x - 16, y - 32, 32, 20, O); for (const [a, w, c] of [[-14, 28, "#2f9a4a"], [-12, 5, "#a8f08a"], [-5, 3, "#5ac85a"], [8, 6, "#1a6a3a"]]) R(x + a, y - 32, w, 20, c); R(x - 18, y - 13, 36, 13, O); for (const [a, w, c] of [[-16, 32, "#2f9a4a"], [-14, 6, "#a8f08a"], [-6, 3, "#5ac85a"], [9, 7, "#1a6a3a"]]) R(x + a, y - 11, w, 9, c);
      R(x + 3, y - 26, 4, 3, "#e8f0d8"); R(x - 2, y - 19, 3, 2, "#e8f0d8"); // フジツボ
    }

    // ---- ウニボン。x = まん中、y = ゆか
    const uni = (x, y) => ({ x, y, st: "idle", t: 0, a: x, sp: [], dead: false });
    function uniUpdate(u, dt, px, py) { // さわると いたい まる [x, y, r] を かえす
      u.a += dt; u.t += dt; const go = (s) => { u.st = s; u.t = 0; }, cy = u.y - 9;
      for (const s of u.sp) { s.t += dt; s.x += s.vx * dt; s.y += s.vy * dt; if (s.t > 0.55 || fn.solid(s.x, s.y)) s.dead = true; } u.sp = u.sp.filter((s) => !s.dead);
      if (!u.dead) {
        if (u.st === "idle" && Math.hypot(px - u.x, py - cy) < 78) { go("warn"); Snd.play("select"); }
        else if (u.st === "warn") { if (Math.floor(u.t * 5) !== Math.floor((u.t - dt) * 5)) Snd.play("select"); if (u.t > 0.95) { go("bald"); Snd.play("explode"); for (let k = 0; k < 7; k++) { const a = -Math.PI * k / 6; u.sp.push({ x: u.x + Math.cos(a) * 10, y: cy + Math.sin(a) * 10, vx: Math.cos(a) * 125, vy: Math.sin(a) * 125, a, t: 0 }); } for (let k = 0; k < 8; k++) env.L.particles.push({ x: u.x, y: cy, vx: (Math.random() - 0.5) * 120, vy: -Math.random() * 90, g: -30, t: 0, life: 0.6, color: k % 2 ? "#ffffff" : "#c08aff", size: 3 }); env.L.popups.push({ x: u.x - 14, y: cy - 22, text: "BON!", t: 0 }); } }
        else if (u.st === "bald" && u.t > 3.6) go("idle");
      }
      const h = u.sp.map((s) => [s.x, s.y, 3]); if (!u.dead && u.st !== "bald") h.push([u.x, cy, 11]); return h;
    }
    function uniDraw(u, cam) {
      const x = u.x - cam; if (x < -120 || x > env.W + 120) return;
      for (const s of u.sp) for (let k = -5; k < 6; k++) { const q = k > 2 ? 1 : 2; R(s.x - cam + Math.cos(s.a) * k - 1, s.y + Math.sin(s.a) * k - 1, q + 1, q + 1, k > 1 ? "#ffd8ff" : "#5a2a8a"); }
      if (u.dead) return; const w = u.st === "warn", bald = u.st === "bald", hot = w && Math.floor(u.t * 12) % 2, grow = bald ? Math.max(0, (u.t - 2.8) / 0.8) : 1, r = w ? 8 + u.t * 3 : 8, X = x + (w ? Math.sin(u.t * 60) : 0), Y = u.y - 9 - (w ? u.t * 2 : 0);
      if (grow > 0) for (let k = 0; k < 14; k++) { const a = k / 14 * Math.PI * 2 + Math.sin(u.a * 2 + k) * 0.08, l = r + (k % 2 ? 6 : 8) * grow; for (let q = r - 1; q < l; q++) { const m = q > l - 3; R(X + Math.cos(a) * q - (m ? 0 : 1), Y + Math.sin(a) * q - (m ? 0 : 1), m ? 1 : 3, m ? 1 : 3, m ? "#c8a0ff" : hot ? "#c82a4a" : "#3a1a5a"); } }
      ell(X, Y, r + 1, r + 1, O); ell(X, Y, r, r, bald ? "#d8a8e8" : hot ? "#ff5a5a" : "#6a3aa8"); ell(X - 3, Y - 4, 3, 2, bald ? "#f8e0ff" : hot ? "#ffb0a0" : "#a070e0");
      if (bald) { for (const s of [-1, 1]) { for (let k = 0; k < 3; k++) { R(X + s * (4 - k), Y - 2 + k, 1, 1, O); R(X + s * (4 - k), Y + 2 - k, 1, 1, O); } R(X + s * 5 - 1, Y + 3, 3, 1, "#ff7aa8"); } R(X - 1, Y + 4, 3, 1, O); }
      else { for (const s of [-1, 1]) { R(X + s * 3 - 1, Y - 3, 3, 5, "#ffffff"); R(X + s * 3 - (s > 0 ? 1 : 0), Y - 2, 2, 4, O); } if (w) ell(X, Y + 5, 2, 1, O); else R(X - 2, Y + 4, 5, 1, O); }
    }

    // ---- ピカイカ (ピンク ⇄ 青 に ひかる)。x, y = まん中
    let sea = null;
    function ika(x, y, t, a = 1) {
      sea = sea || A.seaFrames(); const k = (Math.sin(t * 2.2) + 1) / 2, f = Math.floor(t * 4) % 2; for (const [r, q] of [[24, 0.12], [16, 0.2]]) { ctx.globalAlpha = q * a; ell(x, y, r + Math.sin(t * 4) * 2, r + Math.sin(t * 4) * 2, k < 0.5 ? "#ff8ad8" : "#7ad0ff"); }
      ctx.globalAlpha = a; ctx.drawImage(sea.ikaPink[f], Math.round(x - 9), Math.round(y - 13)); ctx.globalAlpha = k * a; ctx.drawImage(sea.ikaBlue[f], Math.round(x - 9), Math.round(y - 13)); ctx.globalAlpha = 1;
    }

    // ---- プロペットン (左むき)。ロケットンの 絵の ほのおを とって、青く ぬりかえて プロペラを つける
    let body = null;
    function bodyImg() {
      if (body) return body; const src = window.PopoChars.img("rocketon", 0), c = document.createElement("canvas"); c.width = 36; c.height = src.height; const g = c.getContext("2d"); g.drawImage(src, 0, 0); const d = g.getImageData(0, 0, c.width, c.height), hex = (h) => [1, 3, 5].map((k) => parseInt(h.slice(k, k + 2), 16));
      const map = [["#e83a3a", "#2a7ae0"], ["#a82a3a", "#f0a020"], ["#ff8a2a", "#6a6a7a"], ["#f8d838", "#ffe04a"], ["#ffffff", "#ffffff"]].map(([a, b]) => [hex(a), hex(b)]);
      for (let k = 0; k < d.data.length; k += 4) for (const [a, b] of map) if (d.data[k] === a[0] && d.data[k + 1] === a[1] && d.data[k + 2] === a[2]) { d.data[k] = b[0]; d.data[k + 1] = b[1]; d.data[k + 2] = b[2]; break; }
      g.putImageData(d, 0, 0); return (body = c);
    }
    function prop(x, y, t) { // x, y = まん中
      const im = bodyImg(); x = Math.round(x); y = Math.round(y); const px = x + 17, h = Math.abs(Math.cos(t * 17)) * 9 + 2; ctx.drawImage(im, x - 20, y - Math.floor(im.height / 2));
      R(px - 4, y - 3, 7, 7, O); R(px - 3, y - 2, 6, 5, "#9a9aaa"); R(px - 3, y - 2, 6, 2, "#d8d8e4"); // じく
      R(px + 2, y - h - 1, 5, h * 2 + 3, O); R(px + 3, y - h, 3, h * 2 + 1, "#e8a030"); R(px + 3, y - h, 1, h * 2 + 1, "#ffe08a"); ell(px + 5, y, 2, 2, O); R(px + 4, y - 1, 3, 3, "#ffe04a"); // くるくる
      ctx.globalAlpha = 0.45; R(px + 4, y - 11, 1, 23, "#ffffff"); ctx.globalAlpha = 1;
    }
    return { pot, potBreak, eel, eelUpdate, eelOuch, eelDraw, prop, uni, uniUpdate, uniDraw, ika };
  }
  window.PopoUmi = { create };
})();
