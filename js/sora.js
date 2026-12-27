// ワールド 5 そらじまの しくみ
//   もこもこ雲 (fuwa): のると ピョーン! と はずむ。ジャンプを おしっぱなしで もっと 高く
//   うすい雲 (toke): のると だんだん きえて、しばらくすると また 出てくる
//   風 (wind): up = 上へ はこぶ、right = おいかぜ (とおくまで とべる)、left = むかいかぜ (ふく ときと やむ ときが ある)
//     levels.js で b.wind(x0, y0, x1, y1, "up" | "right" | "left")。むかいかぜは 右はしの かぜふき雲が ふいている
// 雲は 動く ゆか (lift) の なかま。levels.js で b.fuwa(x, y, w) / b.toke(x, y, w)
(() => {
  "use strict";
  const MELT = 0.85, BACK = 2.4;
  function create(env) {
    const { ctx, W, A, Input, Snd, TILE, fn } = env;
    const mine = (lf) => lf.axis === "fuwa" || lf.axis === "toke";
    // 風: GUST = ふく 時間・やむ 時間 (むかいかぜ だけ)
    const BLOW = 2.2, CALM = 1.8;
    let time = 0;
    const phase = () => time % (BLOW + CALM);
    const blowing = (z) => z.dir !== "left" || phase() < BLOW;
    function updateWind(dt) {
      const L = env.L, p = env.player;
      time += dt;
      L.gust = { on: phase() < BLOW, left: phase() < BLOW ? BLOW - phase() : BLOW + CALM - phase() }; // むかいかぜの ようす
      if (env.game.mode !== "play") return;
      const cx = p.x + p.w / 2, cy = p.y + p.h / 2;
      for (const z of L.winds) {
        if (cx < z.x0 || cx > z.x1 || cy < z.y0 || cy > z.y1 || !blowing(z)) continue;
        if (z.dir === "up") {
          p.onLift = null; p.onGround = false; p.jumping = false;
          p.vy += (-290 - p.vy) * Math.min(1, 16 * dt); // 重さと つりあって、ゆっくり のぼる
        } else {
          const v = z.dir === "right" ? (p.onGround ? 30 : 125) : (p.onGround ? -42 : -62);
          const nx = p.x + v * dt;
          if (!fn.overlapsSolid(nx, p.y, p.w, p.h)) p.x = nx;
        }
      }
    }
    // ポポの うごきの あとに よぶ
    function update(dt) {
      const L = env.L, p = env.player;
      if (L.winds.length) updateWind(dt);
      for (const lf of L.lifts) {
        if (!mine(lf)) continue;
        if (lf.home === undefined) Object.assign(lf, { home: lf.y0, st: 0, squish: 0, state: "idle" });
        lf.st += dt;
        lf.squish = Math.max(0, lf.squish - dt);
        const on = p.onLift === lf && env.game.mode === "play";
        if (lf.axis === "fuwa") {
          if (!on) continue;
          const hold = Input.held("jump");
          p.vy = hold ? -505 : -400; p.jumping = hold; p.onGround = false; p.onLift = null;
          lf.squish = 0.3;
          Snd.play("jelly"); fn.puff(p.x + p.w / 2, lf.y + 2, 5, "#ffffff");
        } else if (lf.state === "idle") {
          if (on) { lf.state = "melt"; lf.st = 0; lf.squish = 0.2; Snd.play("bump"); }
        } else if (lf.state === "melt") {
          if (lf.st > MELT) {
            lf.state = "gone"; lf.st = 0; lf.y0 = 9999;
            if (p.onLift === lf) { p.onLift = null; p.onGround = false; }
            for (let k = 0; k < 4; k++) fn.puff(lf.x + (k + 0.5) * lf.w / 4, lf.home + 4, 2, "#ffffff");
          }
        } else if (lf.st > BACK) { lf.state = "idle"; lf.st = 0; lf.y0 = lf.home; }
      }
    }
    function puffs(x, y, w, h, top, shade) { // もこもこ
      const n = Math.max(2, Math.round(w / 12)), r = h / 2;
      const ball = (g, c) => { for (let i = 0; i <= n; i++) { const cx = x + r + (w - r * 2) * i / n, rr = r + (i % 2 ? 2 : 0) + g; ctx.fillStyle = c; for (let d = -Math.ceil(rr); d <= rr; d++) { const q = Math.round(Math.sqrt(Math.max(0, rr * rr - d * d))); ctx.fillRect(Math.round(cx - q), Math.round(y + r + d), q * 2, 1); } } };
      ball(1, "#5a7ab8"); ball(0, shade);
      ctx.save(); ctx.beginPath(); ctx.rect(x - 4, y - 6, w + 8, 6 + h * 0.62); ctx.clip(); ball(-0.5, top); ctx.restore();
    }
    function drawWind() {
      const L = env.L, t = time;
      for (const z of L.winds) {
        const x0 = Math.round(z.x0 - L.cam), w = z.x1 - z.x0, h = z.y1 - z.y0;
        if (x0 > W + 40 || x0 + w < -40) continue;
        const on = blowing(z);
        if (z.dir === "up") { // くるくる のぼる 風の はしら
          ctx.fillStyle = "rgba(255,255,255,0.16)"; ctx.fillRect(x0, z.y0, w, h);
          for (let k = 0; k < h / 18; k++) {
            const y = z.y1 - (t * 90 + k * 18) % h, a = t * 5 + k * 1.7, s = Math.sin(a) * w * 0.32;
            ctx.fillStyle = "rgba(255,255,255,0.85)"; ctx.fillRect(Math.round(x0 + w / 2 + s - 7), Math.round(y), 14, 1); ctx.fillRect(Math.round(x0 + w / 2 + s - 9), Math.round(y) - 1, 3, 1); ctx.fillRect(Math.round(x0 + w / 2 + s + 6), Math.round(y) - 1, 3, 1);
            ctx.fillStyle = k % 2 ? "#6ad860" : "#ff9ac8"; ctx.fillRect(Math.round(x0 + w / 2 - s), Math.round(y + 8), 3, 2); // はっぱと 花びら
          }
          continue;
        }
        const d = z.dir === "right" ? 1 : -1;
        if (on) for (let k = 0; k < w / 15; k++) { // すじと はっぱ
          const sp = 150 + (k * 37) % 90, q = (t * sp + k * 71) % w, x = d > 0 ? x0 + q : x0 + w - q, y = z.y0 + ((k * 53) % h), wv = Math.sin(t * 4 + k) * 3;
          if (x < -30 || x > W + 30) continue;
          if (k % 3 === 0) { ctx.fillStyle = k % 2 ? "#4ac85a" : "#ff9ac8"; ctx.fillRect(Math.round(x), Math.round(y + wv * 2), 3, 2); ctx.fillRect(Math.round(x) + 1, Math.round(y + wv * 2) - 1, 3, 1); } else { ctx.fillStyle = "rgba(255,255,255,0.8)"; ctx.fillRect(Math.round(x), Math.round(y + wv), 18, 1); ctx.fillRect(Math.round(x + d * 6), Math.round(y + wv) + 1, 10, 1); }
        }
        if (d < 0) blower(Math.min(x0 + w + 6, W - 56), z.y0 + 30, on, t); // がめんの 右はしから ふいてくる
      }
      for (const v of L.vanes) vane(v.x - L.cam, v.y, t);
    }
    // かぜふき雲: ふく まえに ほっぺが ふくらむ (あいず)
    function blower(x, y, on, t) {
      const ph = phase(), pre = !on && ph > BLOW + CALM - 0.7, s = on ? Math.round(Math.sin(t * 30)) : 0, g = pre ? 5 : 0;
      puffs(x - 4 + s, y - g, 58, 36 + g, "#ffffff", "#c0d8f4");
      const O = A.OUTLINE; ctx.fillStyle = O;
      if (on) { ctx.fillRect(x + 12 + s, y + 11, 6, 2); ctx.fillRect(x + 28 + s, y + 11, 6, 2); } else if (pre) { ctx.fillRect(x + 13, y + 7, 4, 6); ctx.fillRect(x + 29, y + 7, 4, 6); } else { ctx.fillRect(x + 12, y + 13, 6, 1); ctx.fillRect(x + 28, y + 13, 6, 1); }
      ctx.fillStyle = "#ff9ac0"; ctx.fillRect(x + 7 - g / 2, y + 18, 7 + g, 4 + g / 2); ctx.fillRect(x + 32, y + 18, 7 + g, 4 + g / 2);
      ctx.fillStyle = O;
      if (on) { ctx.fillRect(x - 5 + s, y + 17, 15, 12); ctx.fillStyle = "#5a7ab8"; ctx.fillRect(x - 6 + s, y + 19, 12, 8); } else ctx.fillRect(x + 20, y + 21, pre ? 3 : 6, pre ? 3 : 1);
    }
    // かざぐるま: 近くの 風の むきと つよさを おしえてくれる
    function vane(x, y, t) {
      if (x < -20 || x > W + 20) return;
      const z = env.L.winds.reduce((a, b) => { const f = (q) => Math.abs((q.x0 + q.x1) / 2 - (x + env.L.cam)) - (q.x1 - q.x0) / 2; return !a || f(b) < f(a) ? b : a; }, null);
      const a = t * (z && blowing(z) ? 12 : 0.8) * (z && z.dir === "left" ? -1 : 1);
      ctx.fillStyle = A.OUTLINE; ctx.fillRect(Math.round(x) - 1, y - 24, 3, 24); ctx.fillStyle = "#c88a4a"; ctx.fillRect(Math.round(x), y - 24, 1, 24);
      ["#ff5a7a", "#ffd23a", "#5ac8ff", "#6ad860"].forEach((c, k) => { const b = a + k * Math.PI / 2; for (let q = 1; q < 9; q++) { const r = q < 6 ? q * 0.5 : 9 - q; ctx.fillStyle = c; ctx.fillRect(Math.round(x + Math.cos(b) * q - Math.sin(b) * r * 0.6 - 1), Math.round(y - 25 + Math.sin(b) * q + Math.cos(b) * r * 0.6 - 1), 3, 3); } });
      ctx.fillStyle = "#ffffff"; ctx.fillRect(Math.round(x) - 1, y - 26, 3, 3);
    }
    function draw() {
      const L = env.L;
      for (const lf of L.lifts) {
        if (!mine(lf) || lf.home === undefined) continue;
        const x = Math.round(lf.x - L.cam), y = lf.home;
        if (x < -80 || x > W + 20) continue;
        if (lf.axis === "fuwa") { // にっこり もこもこ雲
          const s = lf.squish > 0 ? Math.round(Math.sin(lf.squish / 0.3 * Math.PI) * 5) : Math.round(Math.sin(env.game.frame * 0.08 + lf.x0) * 0.8);
          puffs(x, y + Math.max(0, s), lf.w, 15 - Math.max(0, s), "#fff0f8", "#ffb8dc");
          const cx = x + lf.w / 2, ey = y + 5 + Math.max(0, s);
          ctx.fillStyle = A.OUTLINE;
          if (lf.squish > 0) { ctx.fillRect(cx - 7, ey + 1, 4, 1); ctx.fillRect(cx + 3, ey + 1, 4, 1); } else { ctx.fillRect(cx - 6, ey, 2, 3); ctx.fillRect(cx + 4, ey, 2, 3); }
          ctx.fillRect(cx - 2, ey + 3, 4, 1); ctx.fillStyle = "#ff7ab0"; ctx.fillRect(cx - 10, ey + 3, 3, 1); ctx.fillRect(cx + 7, ey + 3, 3, 1);
        } else {
          if (lf.state === "gone") { if (lf.st > BACK - 0.6 && Math.floor(lf.st * 14) % 2) { ctx.globalAlpha = 0.35; puffs(x, y, lf.w, 9, "#ffffff", "#b8e0ff"); ctx.globalAlpha = 1; } continue; }
          const k = lf.state === "melt" ? lf.st / MELT : 0;
          ctx.globalAlpha = 0.88 - k * 0.55;
          puffs(x + (k ? Math.round(Math.sin(lf.st * 50)) : 0), y, lf.w, 9, "#f0fbff", "#a8d8fa");
          ctx.globalAlpha = 1;
          ctx.fillStyle = "#6a9ad0"; for (let q = 0; q < lf.w; q += 9) ctx.fillRect(x + q + 2, y + 13 + (env.game.frame / 9 + q) % 5, 1, 2); // さらさら
        }
      }
    }
    return { update, draw, drawWind };
  }
  window.PopoSora = { create };
})();
