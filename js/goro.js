// 5-3 ポポUFO くもの たび の 敵
//   ゴロゴロ雲 (g): ピカピカ 光ったら、下へ かみなりを おとす
//   ボス ゴロゴロ大王 (G): 画面が 止まって たいけつ。でんきの 玉と、3 本の かみなり。UFO の 星の弾で たおす。たおすと 白い 雲に もどる
// game.js の ポポUFO (updateRide) から よぶ: const goro = PopoGoro.create({...}); goro.foe(f, dt) / goro.update(dt, me) / goro.drawFoe(f, x, y) / goro.draw()
(() => {
  "use strict";
  function create(env) {
    const { ctx, W, H, A, Snd, TILE, fn } = env;
    const O = A.OUTLINE;
    const R = (x, y, w, h, c) => { ctx.fillStyle = c; ctx.fillRect(Math.round(x), Math.round(y), w, h); };
    const ell = (x, y, rx, ry, c) => { ctx.fillStyle = c; for (let d = -Math.floor(ry); d <= ry; d++) { const q = Math.round(rx * Math.sqrt(Math.max(0, 1 - (d / (ry + 0.5)) ** 2))); ctx.fillRect(Math.round(x) - q, Math.round(y) + d, q * 2 + 1, 1); } };
    const bolts = () => (env.L.ride.bolts = env.L.ride.bolts || []);
    const bolt = (x, y0, warn, own) => bolts().push({ x, y0, y1: H, warn, t: 0, dur: 0.38, own });
    const mad = (f) => f.hp < f.max * 0.45;

    function foe(f, dt) {
      const L = env.L, ride = L.ride, p = env.player;
      if (f.type === "g") {
        f.x -= 6 * dt; f.y = f.y0 + Math.sin(f.t * 2) * 3;
        f.cd = (f.cd === undefined ? 0.7 : f.cd) - dt;
        if (f.cd <= 0 && f.x < L.cam + W - 20) { f.cd = 2.5; bolt(0, 0, 0.75, f); }
        return;
      }
      // ---- ゴロゴロ大王
      const home = ride.lockX + W - 92;
      if (!f.st) { f.st = "come"; f.s = 0; f.max = f.hp; f.x = ride.lockX + W + 10; f.y = 102; f.n = 0; f.safe = true; Snd.stopMusic(); }
      f.s += dt;
      const go = (s) => { f.st = s; f.s = 0; f.n = 0; };
      if (f.st === "come") {
        f.x += (home - f.x) * Math.min(1, dt * 3);
        if (f.x - home < 2) { f.x = home; fn.shake(0.4); Snd.play("explode"); go("ready"); fn.bossTalk("goro", f, () => { f.safe = false; ride.bossOn = true; Snd.playMusic("boss"); go("hover"); }); }
      } else if (f.st === "hover") { // ふわふわ + でんきの 玉
        f.y += (72 + Math.sin(f.s * 1.7) * 46 - f.y) * Math.min(1, dt * 4);
        const gap = mad(f) ? 0.95 : 1.35;
        if (f.s > 0.7 + f.n * gap) {
          f.n++; Snd.play("tane");
          const sx = f.x - 2, sy = f.y + 24, a = Math.atan2(p.y + 14 - sy, p.x + 9 - sx);
          for (const d of f.n % 2 ? [-0.36, 0, 0.36] : [-0.18, 0.18]) ride.tanes.push({ x: sx, y: sy, w: 8, h: 8, vx: Math.cos(a + d) * 105, vy: Math.sin(a + d) * 105, t: 0, elec: true });
        }
        if (f.n >= 4 && f.s > 0.7 + 4 * gap) go("rise");
      } else if (f.st === "rise") { // 上に のぼって かみなり 3 本 (1 本は ポポの ところ)
        f.y += (24 - f.y) * Math.min(1, dt * 3);
        const gap = mad(f) ? 1.35 : 1.7;
        if (f.s > 0.9 + f.n * gap && f.n < 3) {
          f.n++; const px = p.x + 9 - L.cam;
          for (const d of [0, -88, 88]) { const x = px + d; if (x > 6 && x < W - 100) bolt(L.cam + x, 18, mad(f) ? 0.9 : 1.05, null); }
          Snd.play("select");
        }
        if (f.n >= 3 && f.s > 0.9 + 3 * gap) go("hover");
      }
    }
    function kill(f) { // たおした: 白い 雲に もどって、ふわふわ とんでいく
      const ride = env.L.ride;
      if (f.type !== "G") return;
      ride.bossOn = false; ride.tanes = []; ride.bolts = [];
      ride.happy = { x: f.x, y: f.y, t: 0 };
      fn.shake(0.5); Snd.stopMusic(); Snd.play("kingDown");
      for (let k = 0; k < 10; k++) { fn.addCoin(f.x - 30 + k * 10, f.y + 10); fn.puff(f.x + 8 + k * 6, f.y + 10 + (k % 3) * 12, 4, k % 2 ? "#ffffff" : "#ffd23a"); }
      const music = env.L.music, lv = env.L;
      setTimeout(() => { if (env.L === lv && env.game.mode === "play") Snd.playMusic(music); }, 1500);
    }
    function update(dt, me) {
      const L = env.L, ride = L.ride;
      if (L.shake > 0) L.shake -= dt;
      if (ride.happy) { const h = ride.happy; h.t += dt; h.y -= 16 * dt; h.x += 60 * dt; }
      for (const b of bolts()) {
        const was = b.t; b.t += dt;
        if (b.own) { if (!b.own.alive) { b.dead = true; continue; } b.x = b.own.x + 15; b.y0 = b.own.y + 18; }
        if (was <= b.warn && b.t > b.warn) { Snd.play("explode"); }
        let y = Math.ceil(b.y0 / TILE); while (y < 14 && !fn.isSolid(fn.tileAt(Math.floor(b.x / TILE), y))) y++;
        b.y1 = y * TILE;
        if (b.t > b.warn + b.dur) b.dead = true;
        else if (b.t > b.warn && env.game.mode === "play" && fn.overlap(me, { x: b.x - 4, y: b.y0, w: 8, h: b.y1 - b.y0 })) fn.hurt();
      }
      ride.bolts = bolts().filter((b) => !b.dead);
    }

    // ---------------------------------------------------------------- 絵
    function cloud(x, y, w, h, top, shade, line) { // もこもこ (よこ w たて h)
      const pts = [[0.18, 0.62, 0.3], [0.4, 0.36, 0.4], [0.66, 0.42, 0.38], [0.85, 0.66, 0.28], [0.5, 0.7, 0.36]];
      for (const [a, b, r] of pts) ell(x + a * w, y + b * h, r * h * 1.05 + 1, r * h + 1, line);
      for (const [a, b, r] of pts) ell(x + a * w, y + b * h, r * h * 1.05, r * h, shade);
      for (const [a, b, r] of pts) ell(x + a * w - 1, y + b * h - r * h * 0.22, r * h * 0.9, r * h * 0.7, top);
    }
    function drawFoe(f, x, y) {
      const t = env.game.frame / 60, hit = f.hitT > 0 && env.game.frame % 8 < 2; // うたれて ちかっ
      if (f.type === "g") {
        const mine = bolts().find((b) => b.own === f), fl = mine && mine.t < mine.warn && Math.floor(mine.t * 16) % 2;
        cloud(x - 2, y - 2, 34, 24, hit ? "#ffffff" : fl ? "#fff6a0" : "#8a88b0", hit ? "#ffffff" : fl ? "#ffd23a" : "#5c5a86", O);
        R(x + 8, y + 9, 4, 2, "#ffffff"); R(x + 18, y + 9, 4, 2, "#ffffff"); R(x + 9, y + 9, 2, 3, O); R(x + 19, y + 9, 2, 3, O);
        R(x + 7, y + 6, 3, 1, O); R(x + 10, y + 7, 2, 1, O); R(x + 20, y + 6, 3, 1, O); R(x + 18, y + 7, 2, 1, O);
        if (mine) R(x + 12, y + 14, 6, 4, O); else R(x + 12, y + 15, 6, 1, O);
        return;
      }
      const sh = mad(f) ? Math.round(Math.sin(t * 50)) : 0, talk = env.L.bossTalk, X = x + sh, open = f.st === "rise" || (f.st === "hover" && f.s % 1.3 < 0.4) || (talk && Math.floor(t * 8) % 2);
      // たいこ (せなかで まわる)
      for (let k = 0; k < 7; k++) { const a = Math.PI + (k / 6) * Math.PI, dx = X + 38 + Math.cos(a) * 42, dy = y + 20 + Math.sin(a) * 30; ell(dx, dy, 6, 6, O); ell(dx, dy, 5, 5, "#e84a4a"); ell(dx, dy, 3, 3, Math.floor(t * 6 + k) % 7 === 0 ? "#fff6a0" : "#fff0d8"); }
      cloud(X - 6, y - 8, 88, 58, hit ? "#ffffff" : mad(f) ? "#8a4a78" : "#6c6a9c", hit ? "#ffe8f0" : mad(f) ? "#5a2a56" : "#45436e", O);
      for (const dx of [20, 50]) { for (let k = 0; k < 9; k++) { const w = 1 + k * 0.6; R(X + dx - w - 1, y - 14 + k, w * 2 + 3, 1, O); R(X + dx - w, y - 14 + k, w * 2 + 1, 1, "#ffd23a"); } } // つの
      for (const [dx, s] of [[18, 1], [44, -1]]) { R(X + dx, y + 12, 12, 9, O); R(X + dx + 1, y + 13, 10, 7, "#ffffff"); R(X + dx + 2, y + 15, 4, 5, mad(f) ? "#ff3a3a" : O); for (let k = 0; k < 8; k++) R(X + dx + (s > 0 ? k * 1.7 : 12 - k * 1.7) - 1, y + 7 + k * 0.7, 4, 3, "#ffd23a"); }
      R(X + 26, y + 27, 22, open ? 13 : 5, O); if (open) { R(X + 28, y + 29, 18, 9, "#a82a4a"); R(X + 29, y + 29, 3, 4, "#ffffff"); R(X + 42, y + 29, 3, 4, "#ffffff"); } else { R(X + 28, y + 28, 3, 3, "#ffffff"); R(X + 43, y + 28, 3, 3, "#ffffff"); }
      if (Math.floor(t * 5) % 3 === 0) { R(X - 8, y + 34, 5, 2, "#ffe14a"); R(X - 5, y + 36, 2, 5, "#ffe14a"); R(X + 76, y + 6, 5, 2, "#ffe14a"); R(X + 76, y + 8, 2, 5, "#ffe14a"); }
    }
    function drawElec(x, y, t) { ell(x + 4, y + 4, 6, 6, O); ell(x + 4, y + 4, 5, 5, "#ffd23a"); ell(x + 4, y + 4, 2, 2, "#ffffff"); const f = Math.floor(t * 16) % 2; R(x + (f ? -3 : 9), y + 1, 2, 3, "#fff6a0"); R(x + (f ? 9 : -3), y + 5, 2, 3, "#fff6a0"); }
    function draw() {
      const L = env.L, ride = L.ride;
      if (ride.happy && ride.happy.y > -80) {
        const h = ride.happy, x = h.x - L.cam, y = h.y;
        cloud(x - 6, y - 8, 88, 58, "#ffffff", "#d4e8fc", "#7a9ac8");
        R(x + 20, y + 14, 8, 2, O); R(x + 46, y + 14, 8, 2, O); R(x + 19, y + 16, 2, 2, O); R(x + 28, y + 16, 2, 2, O); R(x + 45, y + 16, 2, 2, O); R(x + 54, y + 16, 2, 2, O); R(x + 30, y + 26, 14, 2, O); R(x + 28, y + 24, 2, 2, O); R(x + 44, y + 24, 2, 2, O); R(x + 12, y + 21, 7, 3, "#ffa8c8"); R(x + 55, y + 21, 7, 3, "#ffa8c8");
      }
      for (const b of ride.bolts || []) {
        const x = b.x - L.cam;
        if (b.t < b.warn) { if (Math.floor(b.t * 14) % 2) for (let y = b.y0; y < b.y1; y += 10) R(x - 1, y, 2, 5, "#fff08a"); R(x - 5, b.y1 - 3, 11, 2, "#ff5a3a"); continue; } // おちる ところの あいず
        for (const [w, c] of [[11, "#ffb03a"], [7, "#ffe14a"], [3, "#ffffff"]]) for (let y = b.y0; y < b.y1; y += 2) { const q = Math.floor(y / 14), z = ((y % 14) / 14 - 0.5) * (q % 2 ? 9 : -9); R(x + z - w / 2, y, w, 2, c); }
      }
    }
    // あらしの 空: 先へ すすむほど くらく なって、ときどき ピカッ! 大王を たおすと 晴れる
    function back() {
      const L = env.L, ride = L.ride; if (!ride || !ride.storm) return;
      let k = Math.max(0, Math.min(1, (L.cam + W - ride.storm) / 700));
      if (ride.happy) k *= Math.max(0, 1 - ride.happy.t / 2.5);
      if (L.cam > ride.landX) k = 0;
      if (k <= 0) return;
      R(0, 0, W, H, `rgba(26,18,66,${(0.7 * k).toFixed(3)})`);
      const t = env.game.frame / 60;
      for (let i = 0; i < 9; i++) { const x = ((i * 67 - L.cam * 0.3 - t * 8) % 560 + 560) % 560 - 80; ctx.globalAlpha = k; cloud(x, -14 + (i % 3) * 5, 70, 34, "#4a4678", "#322e58", "#322e58"); ctx.globalAlpha = 1; }
      for (let i = 0; i < 46 * k; i++) { const y = (i * 53 + t * 330) % (H + 20), x = ((i * 97 - t * 90 - L.cam * 0.5) % W + W) % W; R(x, y, 1, 6, "rgba(170,200,255,0.55)"); } // あめ
      if (bolts().some((b) => b.t > b.warn && b.t < b.warn + 0.1)) R(0, 0, W, H, "rgba(255,255,220,0.35)");
    }
    function drawHud() {
      const f = env.L.ride.foes.find((q) => q.type === "G");
      if (!f || !f.alive || !env.L.ride.bossOn) return;
      A.drawText(ctx, "KING GOROGORO", W / 2, 32, "#ffe14a", { align: "center", shadow: O });
      R(W / 2 - 41, 41, 82, 7, O); R(W / 2 - 40, 42, Math.max(0, Math.round(80 * f.hp / f.max)), 5, mad(f) ? "#ff5a3a" : "#ffd23a");
    }
    return { foe, kill, update, drawFoe, drawElec, draw, drawHud, back };
  }
  window.PopoGoro = { create };
})();
