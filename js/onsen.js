// 7-2 あちち! 間けつせんの 谷
//   間けつせん: ブクブク → ブシャー! 水の 中に いると 上へ はこばれる。てっぺんには のれる (lift の なかま)
//   あちち地面: ずっと 立っていると「あちちっ!」と 高く はねる (ダメージは ない)
//   おんせん: ポポと グミが あったまっている。いっしょに ↓ で つかると いいことが ある (グミを ふむと おこる)
//   ホネウオ (湊の アイデア): ようがんを およぐ ほねの 魚。ときどき ザバーッと とびだす。ふむと しばらく バラバラに なる
//   levels.js: b.onsen = { geysers: [{ x, row, h, w, off, q, hold, big }], hot: [[x0, x1, row]], baths: [{ x0, x1, row, folk: [[x, "popo" / "gumi", 色]] }], fish: [{ x0, x1, row, off, still }] }
(() => {
  "use strict";
  const RISE = 340, FALL = 0.55, HEAT = 0.6;
  let gifted = {}; // もらった おまけ (やりなおしでは 2 回 もらえない)
  function create(env) {
    const { ctx, W, H, A, Input, Snd, TILE, fn } = env;
    const O = A.OUTLINE, FONT = '12px "DotGothic16", "Hiragino Kaku Gothic ProN", "Hiragino Sans", "Noto Sans JP", "Meiryo", "IPAGothic", sans-serif';
    const R = (x, y, w, h, c) => { ctx.fillStyle = c; ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); };
    const ell = (x, y, rx, ry, c) => { for (let d = -Math.floor(ry); d <= ry; d++) { const q = Math.round(rx * Math.sqrt(Math.max(0, 1 - (d / (ry + 0.5)) ** 2))); R(x - q, y + d, q * 2 + 1, 1, c); } };
    const PALS = { blue: { 0: "#7ac8ff", 2: "#3a7ac8" }, yellow: { 0: "#ffe06a", 2: "#d09a20" } };
    function init(lv) {
      const L = env.L; L.onsen = null; if (!lv.onsen) return;
      if (!env.game.checkpoint) gifted = {};
      const d = lv.onsen, S = L.onsen = { t: 0, d, heat: 0, says: [], bits: [], drops: [] };
      S.geysers = d.geysers.map((g) => {
        const w = (g.w || 2) * TILE, lf = { x: g.x * TILE + 2, y: 99999, x0: g.x * TILE + 2, y0: 99999, w: w - 4, h: 8, axis: "yu", range: 0, speed: 1, t: 0, dx: 0, dy: 0, art: null };
        L.lifts.push(lf);
        return { ...g, px: g.x * TILE, w, base: g.row * TILE, max: g.h * TILE, q: g.q === undefined ? 1.3 : g.q, bub: g.big ? 1.6 : 0.9, hold: g.hold || 1.9, off: g.off || 0, lf, now: 0, ph: "quiet" };
      });
      S.baths = (d.baths || []).map((b, i) => ({ ...b, id: i, soak: 0, mad: 0, wave: 0 }));
      S.fish = (d.fish || []).map((f) => ({ ...f, x: (f.x0 + f.x1) / 2 * TILE, dir: 1, st: "swim", t: f.off || 0, y: 0, vy: 0, a: 0 }));
    }
    const say = (s, x, y, c = "#c04a1a") => { const S = env.L.onsen; S.says = S.says.filter((q) => Math.abs(q.x - x) > 50); S.says.push({ s, x, y, c, t: 0 }); };
    const seen = (x, m = 30) => x > env.L.cam - m && x < env.L.cam + W + m;
    const spray = (x, y, n, col, up = 120) => { const S = env.L.onsen; for (let i = 0; i < n; i++) S.bits.push({ x: x + (Math.random() - 0.5) * 20, y, vx: (Math.random() - 0.5) * 110, vy: -up * (0.4 + Math.random() * 0.6), t: 0, life: 0.6, c: col[i % col.length] }); };
    function phase(g, t) {
      const rise = g.max / RISE, cyc = g.q + g.bub + rise + g.hold + FALL; let u = (((t + g.off) % cyc) + cyc) % cyc;
      if (u < g.q) return ["quiet", 0]; u -= g.q; if (u < g.bub) return ["bubble", 0, u / g.bub]; u -= g.bub;
      if (u < rise) return ["rise", u * RISE]; u -= rise; if (u < g.hold) return ["hold", g.max + Math.sin(u * 9) * 2]; u -= g.hold;
      return ["fall", g.max * (1 - (u / FALL) ** 1.6)];
    }
    function update(dt) {
      const L = env.L, S = L.onsen, p = env.player, mx = p.x + p.w / 2, by = p.y + p.h;
      S.t += dt; if (L.shake > 0) L.shake -= dt;
      for (const g of S.geysers) {
        const [ph, h, k] = phase(g, S.t), top = g.base - h, near = seen(g.px + g.w / 2);
        if (ph !== g.ph) { if (near && ph === "bubble") Snd.play("bukubuku"); if (near && ph === "rise") { Snd.play("yu"); if (g.big) L.shake = 0.4; } g.ph = ph; }
        g.now = h; g.k = k || 0; if (g.big && ph === "bubble" && near && g.k > 0.3) L.shake = 0.05;
        const on = h > 10; g.lf.y0 = on ? top : 99999;
        if (!on && p.onLift === g.lf) { p.onLift = null; }
        if (!on) continue;
        if (ph !== "fall" && p.onLift !== g.lf && mx > g.px + 1 && mx < g.px + g.w - 1 && by > top + 3 && p.y < g.base) { // お湯に のって 上へ
          p.vy = -Math.min(410, Math.max(120, (by - top) * 9)); p.jumping = false; p.onGround = false; p.onLift = null;
        }
        for (const e of L.enemies) if (e.alive && e.active && e.state !== "dead" && e.x + e.w > g.px + 4 && e.x < g.px + g.w - 4 && e.y + e.h > top && e.y < g.base) fn.killEnemy(e, 1, true);
      }
      // あちち地面
      const hot = S.d.hot.find((q) => mx > q[0] * TILE && mx < (q[1] + 1) * TILE && Math.abs(by - q[2] * TILE) < 3);
      if (hot && p.onGround && !p.onLift) {
        S.heat += dt;
        if (S.heat > HEAT) { S.heat = 0; const hold = Input.held("jump"); p.vy = -540; p.jumping = hold; p.onGround = false; Snd.play("achichi"); say("あちちっ!", mx, p.y - 8); spray(mx, by, 7, ["#ffffff", "#ffd8c0"], 70); }
      } else S.heat = Math.max(0, S.heat - dt * (p.onGround ? 3 : 0.4));
      // おんせん
      for (const b of S.baths) {
        b.wave = Math.max(0, b.wave - dt); b.mad = Math.max(0, b.mad - dt);
        const y = b.row * TILE, inn = mx > b.x0 * TILE && mx < (b.x1 + 1) * TILE && by > y + 5;
        if (inn && !b.inn) { spray(mx, y + 4, 9, ["#ffffff", "#8ae8f0"], 110); Snd.play("splash"); b.wave = 0.5; }
        b.inn = inn;
        for (const f of b.folk) if (f[1] === "gumi" && p.vy > 60 && Math.abs(f[0] * TILE + 8 - mx) < 15 && by > y - 9 && by < y + 8) { p.vy = -330; p.jumping = Input.held("jump"); p.onGround = false; b.mad = 2.5; b.soak = 0; Snd.play("stomp"); say("ふまないで! ぷんぷん!", f[0] * TILE + 8, y - 26); }
        if (inn && p.crouch && b.mad <= 0) {
          const was = b.soak; b.soak += dt;
          if (was < 0.35 && b.soak >= 0.35) { say("ごくらく ごくらく〜", mx, y - 24, "#1a7a9a"); Snd.play("awa"); }
          if (was < 1.7 && b.soak >= 1.7 && !gifted[b.id]) { gifted[b.id] = true; const f = b.folk.find((q) => q[1] === "gumi"); if (f) say("なかまだグミ! あげる!", f[0] * TILE + 8, y - 26, "#1a7a3a"); fn.oneUp(mx, y - 30); }
        } else b.soak = 0;
      }
      for (const f of S.fish) moveFish(f, dt, p, mx, by);
      for (const q of S.bits) { q.t += dt; q.vy += 420 * dt; q.x += q.vx * dt; q.y += q.vy * dt; } S.bits = S.bits.filter((q) => q.t < q.life);
      for (const q of S.says) q.t += dt; S.says = S.says.filter((q) => q.t < 1.3);
    }
    // ---- ホネウオ
    function moveFish(f, dt, p, mx, by) {
      const sur = f.row * TILE + 9, x0 = f.x0 * TILE + 21, x1 = f.x1 * TILE - 5; f.t += dt;
      const L = env.L, wall = () => { if (f.x < x0) { f.x = x0; f.dir = 1; } if (f.x > x1) { f.x = x1; f.dir = -1; } };
      if (f.st === "swim") { f.x += f.dir * 42 * dt; f.y = sur + Math.sin(f.t * 5) * 1.5; f.a = 0; wall(); if (!f.still && f.t > 2.8 && seen(f.x, 60)) { f.st = "ready"; f.t = 0; } }
      else if (f.st === "ready") { f.y = sur + Math.min(9, f.t * 22); if (f.t > 0.95) { f.st = "jump"; f.vy = -(f.up || 330); f.t = 0; spray(f.x, sur, 9, ["#ffd040", "#ff7a20"], 130); if (seen(f.x)) Snd.play("splash"); } }
      else if (f.st === "jump") {
        f.vy += 620 * dt; f.y += f.vy * dt; f.x += f.dir * 46 * dt; const d = f.dir; wall(); if (f.dir !== d) f.dir = d; f.a = Math.atan2(f.vy, 190);
        if (f.y > sur && f.vy > 0) { f.st = "swim"; f.t = 0; f.y = sur; spray(f.x, sur, 7, ["#ffd040", "#ff7a20"], 100); wall(); }
      } else { f.vy += 620 * dt; f.y += f.vy * dt; if (f.t > 4.5) { f.st = "swim"; f.t = 0; f.y = sur; } return; }
      if (env.game.mode !== "play" || (f.st !== "jump" && by < sur - 4)) return;
      if (Math.abs(f.x - mx) < 15 && p.y < f.y + 6 && by > f.y - 6) {
        if (p.star > 0 || p.ice > 0 || (p.vy > 0 && by - p.vy * dt < f.y + 3)) { f.st = "bones"; f.t = 0; f.vy = -150; Snd.play("hone"); fn.addScore(200, f.x, f.y - 12); if (p.star <= 0) fn.stompBounce(); }
        else fn.hurt();
      }
    }
    function drawFish(f) {
      const x = f.x - env.L.cam; if (x < -40 || x > W + 40) return;
      const sur = f.row * TILE + 9, B = "#fff4dc", S = "#d8b89a";
      if (f.st === "bones") { // バラバラ
        for (let k = 0; k < 5; k++) { const X = x + (k - 2) * (6 + f.t * 26), Y = f.y + Math.abs(k - 2) * 3; if (Y > sur + 8) continue; if (k === 4) { R(X - 5, Y - 5, 11, 10, O); R(X - 4, Y - 4, 9, 8, B); R(X - 1, Y - 2, 3, 3, O); } else { R(X - 2, Y - 5, 5, 10, O); R(X - 1, Y - 4, 3, 8, B); } } return;
      }
      ctx.save(); ctx.translate(Math.round(x), Math.round(f.y)); ctx.scale(f.dir, 1); if (f.a) ctx.rotate(f.a);
      const w = Math.sin(f.t * 12), q = (a, b, c, d, e) => { ctx.fillStyle = e; ctx.fillRect(a, b, c, d); };
      for (const g of [1, 0]) { // ふち → なかみ
        const c = g ? O : B, z = (a, b, u, v, e = c) => q(a - g, b - g, u + g * 2, v + g * 2, e);
        z(-12, -1, 17, 2); // せぼね
        [[-9, 3], [-5, 5], [-1, 6]].forEach(([a, h]) => { z(a, -h, 2, h * 2); });
        const t = Math.round(w * 1.5); z(-16, -6 + t, 3, 4); z(-14, -3 + t, 3, 3); z(-16, 3 + t, 3, 4); z(-14, 1 + t, 3, 3); // しっぽ
        z(4, -6, 8, 12); z(11, -5, 3, 5); z(11, 2 + (w > 0 ? 1 : 0), 3, 3); // あたま
      }
      q(4, 4, 8, 2, S); q(7, -3, 4, 4, O); q(8, -2, 2, 2, "#ff5a2a"); q(12, 0, 1, 2, O); q(9, 3, 1, 2, O); q(-12, 0, 15, 1, S);
      ctx.restore();
      if (f.st === "swim" || f.st === "ready") { for (let k = -3; k < 3; k++) R(x + k * 6 + Math.sin(f.t * 6 + k) * 2, f.y + 4 + (k & 1), 6, 2, k & 1 ? "#ffb03a" : "#ff7a20"); if (f.st === "ready") for (let k = 0; k < 4; k++) ell(x - 9 + k * 6, sur - 6 - (f.t * 40 + k * 7) % 12, 2, 2, "#ffd040"); }
    }
    // ---- 絵
    function draw() { // キャラの うしろ
      const L = env.L, S = L.onsen, t = S.t, X = (x) => Math.round(x - L.cam);
      for (const [x0, x1, row] of S.d.hot) for (let c = x0; c <= x1; c++) { // あちち地面
        const x = X(c * TILE), y = row * TILE; if (x < -16 || x > W) continue;
        const g = 0.5 + Math.sin(t * 5 + c) * 0.3; R(x, y, 16, 5, "#ff5a2a"); ctx.globalAlpha = g; R(x, y, 16, 3, "#ffe070"); ctx.globalAlpha = 1; for (let k = 0; k < 2; k++) R(x + 2 + k * 8 + (c % 3), y + 5, 2, 3 + ((c + k) % 3) * 2, "#ff7a3a");
        const u = (t * 0.8 + c * 0.37) % 1; ctx.globalAlpha = 0.45 * (1 - u); for (let k = 0; k < 3; k++) R(x + 6 + Math.sin(u * 7 + k + c) * 3, y - 4 - u * 16 - k * 3, 2, 3, "#ffd8c0"); ctx.globalAlpha = 1;
      }
      for (const b of S.baths) { // おんせんの 人たち
        const y = b.row * TILE; if (X((b.x1 + 1) * TILE) < -20 || X(b.x0 * TILE) > W + 20) continue;
        for (const f of b.folk) {
          const x = X(f[0] * TILE + 8), bob = Math.round(Math.sin(t * 2 + f[0]) * 1);
          if (f[1] === "gumi") { const im = fn.gumi(); ctx.drawImage(im, x - 10, y - 8 + bob, 20, 20); if (b.mad > 0) { R(x + 9, y - 14, 5, 2, "#ff3a2a"); R(x + 11, y - 16, 2, 6, "#ff3a2a"); } towel(x, y - 9 + bob); }
          else { ctx.drawImage(A.popoFrame("idle", "yu" + f[2], PALS[f[2]], f[3]), x - 16, y - 18 + bob, 32, 32); towel(x, y - 18 + bob); }
        }
      }
    }
    function towel(x, y) { R(x - 7, y - 1, 14, 6, O); R(x - 6, y, 12, 4, "#ffffff"); R(x - 6, y + 2, 12, 1, "#ff8ab0"); }
    function column(g) {
      const L = env.L, S = L.onsen, t = S.t, x = Math.round(g.px - L.cam), w = g.w, b = g.base; if (x < -80 || x > W + 60) return;
      // ふき出し口
      ell(x + w / 2, b, w / 2 + 3, 4, O); ell(x + w / 2, b - 1, w / 2 + 2, 3, "#e8dcd0"); ell(x + w / 2, b, w / 2 - 3, 2, "#2a8aa8");
      if (g.ph === "bubble") for (let k = 0; k < (g.big ? 10 : 5); k++) { const u = (t * 2.4 + k * 0.23) % 1, r = 1 + g.k * 3; ell(x + 5 + (k * 13) % (w - 9), b - 2 - u * (6 + g.k * 14), r, r, "#ffffff"); ell(x + 5 + (k * 13) % (w - 9), b - 2 - u * (6 + g.k * 14), r - 1, r - 1, "#8ae8f0"); }
      if (g.now <= 2) return;
      const top = b - g.now;
      ctx.globalAlpha = 0.86;
      for (let y = Math.max(top, L.camY - 4); y < Math.min(b, L.camY + H + 4); y += 2) { const s = Math.sin(y * 0.16 + t * 20) * 1.6, m = 2 - Math.min(1, (y - top) / 40) * 2; R(x + 2 - m + s, y, w - 4 + m * 2, 2, "#4ac0d8"); R(x + 5 + s, y, w - 13, 2, "#8ae8f0"); }
      for (let k = 0; k < g.now / 9 * (w / 32); k++) { const y = b - ((k * 37 + t * 420) % g.now); R(x + 5 + (k * 11) % (w - 10), y, 2, 8, "#ffffff"); }
      ctx.globalAlpha = 1;
      for (let k = 0; k <= w / 8; k++) { const r = 5 + Math.sin(t * 14 + k * 2) * 1.5; ell(x + k * 8, top + 3 + (k % 2) * 2, r + 1, r, "#6ad0e0"); } for (let k = 0; k <= w / 8; k++) ell(x + k * 8, top + 2 + (k % 2) * 2, 5, 4, "#ffffff");
      for (let k = 0; k < 6; k++) { const u = (t * 1.6 + k / 6) % 1, d = k % 2 ? 1 : -1; R(x + w / 2 + d * (w / 2 + u * 20), top - 6 * Math.sin(u * 3.1) + u * u * 34, 3, 3, k % 3 ? "#b8f4f8" : "#ffffff"); }
      for (let k = 0; k < 4; k++) { const u = (t * 0.7 + k / 4) % 1; ctx.globalAlpha = 0.35 * (1 - u); ell(x + w / 2 + Math.sin(k * 2 + t) * w / 3, top - 6 - u * 26, 6 + u * 8, 5 + u * 6, "#ffffff"); ctx.globalAlpha = 1; }
    }
    function front() { // キャラの 手前
      const L = env.L, S = L.onsen, t = S.t, p = env.player;
      for (const g of S.geysers) column(g);
      for (const f of S.fish) drawFish(f);
      for (const b of S.baths) {
        const x0 = Math.round(b.x0 * TILE - L.cam), w = (b.x1 - b.x0 + 1) * TILE, y = b.row * TILE; if (x0 + w < -20 || x0 > W + 20) continue;
        if (b.inn && p.crouch && b.soak > 0) towel(Math.round(p.x + p.w / 2 - L.cam), Math.round(p.y - 5));
        ctx.globalAlpha = 0.62; R(x0, y + 4, w, 12, "#5accd8"); ctx.globalAlpha = 1; for (let k = 0; k < w / 8; k++) R(x0 + k * 8, y + 3 + Math.sin(t * 3 + k * 0.9) * (b.wave > 0 ? 3 : 1), 8, 2, k % 2 ? "#ffffff" : "#c8f8f8");
        for (const x of [x0 - 5, x0 + w - 6]) { ell(x + 5, y + 2, 8, 5, O); ell(x + 5, y + 2, 7, 4, "#b8a8a8"); ell(x + 3, y, 3, 1, "#e8dcd8"); }
        for (let k = 0; k < 7; k++) { const u = (t * 0.3 + k / 7) % 1; ctx.globalAlpha = 0.4 * (1 - u); ell(x0 + 8 + ((k * 29) % (w - 12)) + Math.sin(t + k) * 4, y - 2 - u * 34, 4 + u * 5, 3 + u * 4, "#ffffff"); ctx.globalAlpha = 1; }
      }
      for (const q of S.bits) { ctx.globalAlpha = 1 - q.t / q.life * 0.7; R(q.x - L.cam, q.y, 3, 3, q.c); } ctx.globalAlpha = 1;
      for (const s of S.says) { ctx.font = FONT; ctx.textBaseline = "top"; ctx.textAlign = "center"; const w = Math.ceil(ctx.measureText(s.s).width) + 10, x = Math.max(4 + w / 2, Math.min(W - 4 - w / 2, s.x - L.cam)), y = Math.max(L.camY + 34, s.y - 16 - Math.min(6, s.t * 30)); R(x - w / 2 - 1, y - 1, w + 2, 17, O); R(x - w / 2, y, w, 15, "#fff6d8"); ctx.fillStyle = s.c; ctx.fillText(s.s, Math.round(x), Math.round(y + 1)); }
    }
    return { init, update, draw, front, drawFish, towel };
  }
  window.PopoOnsen = { create };
})();
