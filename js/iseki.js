// 6-3 ズドン! ジャングルの いせき
//   ズドンブロック (湊の キャラ): ふだんは 目が 青い。ポポが 下に 来ると 目が 赤く なって ブルブル → ズドーン! と おちてくる
//     おちたあとは 上に のれる。ゆっくり もどるので、エレベーターに なる。レンガの 床は こわす。下に いる てきも つぶす
//     levels.js で b.zudon(x, y, { auto: まわりの 時間 (びょう), off: ずらす 時間, big: 大きい })
//   b.iseki = { open: [{ x0, x1, y1 }] (そとが 見える 所), torches: [{ x, y }] }
(() => {
  "use strict";
  const WARN = 0.5, SIT = 1.0, RISE = 52;
  function create(env) {
    const { ctx, W, H, A, Snd, TILE, T, fn } = env;
    const O = A.OUTLINE;
    const R = (x, y, w, h, c) => { ctx.fillStyle = c; ctx.fillRect(Math.round(x), Math.round(y), w, h); };
    let outside = null;
    function init(lv) {
      const L = env.L;
      L.iseki = lv.iseki || null;
      L.zudons = (lv.zudons || []).map((z) => {
        const w = z.big ? 64 : 32;
        const lf = { x: z.x * TILE, y: z.y * TILE, x0: z.x * TILE, y0: z.y * TILE, w, h: 8, axis: "zudon", range: 1, speed: 1, t: 0, dx: 0, dy: 0, art: null };
        L.lifts.push(lf);
        return { lf, s: w, big: !!z.big, home: z.y * TILE, auto: z.auto || 0, state: "wait", t: 0, vy: 0, clock: z.off || 0, hot: 0 };
      });
    }
    // ブロックの 下の 床 (こわせる レンガは とおりぬける)
    function floorOf(z, through) {
      const c0 = Math.floor((z.lf.x0 + 1) / TILE), c1 = Math.floor((z.lf.x0 + z.s - 1) / TILE);
      for (let r = Math.floor((z.lf.y0 + z.s + 1) / TILE); r < env.L.rows; r++) for (let c = c0; c <= c1; c++) { const t = fn.tileAt(c, r); if (fn.isSolid(t) && !(through && t === T.BRICK)) return r * TILE; }
      return env.L.rows * TILE + 80;
    }
    function update(dt) {
      const L = env.L, p = env.player;
      for (const z of L.zudons) {
        const lf = z.lf, on = p.onLift === lf, x = lf.x0;
        if (x > L.cam + W + 200 || x + z.s < L.cam - 300) { if (z.state === "wait") { z.clock += dt; continue; } }
        z.t += dt; z.clock += dt;
        const go = (s) => { z.state = s; z.t = 0; };
        const near = x < L.cam + W + 30 && x + z.s > L.cam - 30; // 音は 見えている ときだけ
        if (z.state === "wait") {
          const below = !on && p.y > lf.y0 + z.s - 6 && p.y + p.h <= floorOf(z, true) + 4 && Math.abs(p.x + p.w / 2 - x - z.s / 2) < z.s / 2 + (z.big ? 48 : 24);
          if (z.auto ? z.clock >= z.auto : below && z.t > 0.25) { if (z.auto) z.clock = 0; go("warn"); if (near) Snd.play("tick"); }
        } else if (z.state === "warn") {
          if (z.t > WARN) { go("drop"); z.vy = 60; }
        } else if (z.state === "drop") {
          z.vy = Math.min(540, z.vy + 1500 * dt);
          let ny = lf.y0 + z.vy * dt;
          const fl = floorOf(z, false);
          if (ny + z.s >= fl) {
            const r = fl / TILE, c0 = Math.floor((x + 1) / TILE), c1 = Math.floor((x + z.s - 1) / TILE), cs = [];
            for (let c = c0; c <= c1; c++) cs.push(fn.tileAt(c, r));
            const hard = cs.some((t) => fn.isSolid(t) && t !== T.BRICK);
            cs.forEach((t, i) => { if (t === T.BRICK && !hard) { fn.setTile(c0 + i, r, T.EMPTY); fn.debris(c0 + i, r); Snd.play("brick"); } });
            if (hard) {
              ny = fl - z.s; z.vy = 0; go("sit");
              if (near) { Snd.play(z.big ? "explode" : "kingLand"); L.shake = z.big ? 0.4 : 0.18; }
              for (let k = 0; k < 8; k++) L.particles.push({ x: x + (k % 2 ? z.s : 0), y: fl - 3, vx: (k % 2 ? 1 : -1) * (30 + Math.random() * 80), vy: -30 - Math.random() * 70, g: 260, t: 0, life: 0.5, color: k % 3 ? "#d4d8b4" : "#a4a88c", size: 3 });
            }
          }
          lf.y0 = ny;
        } else if (z.state === "sit") {
          if (z.t > (on ? 0.35 : z.big ? 1.7 : SIT)) go("rise");
        } else if (z.state === "rise") {
          let ny = Math.max(z.home, lf.y0 - RISE * dt);
          if (on && fn.overlapsSolid(p.x, ny - p.h - 0.5, p.w, p.h)) ny = lf.y0; // 天じょうと はさまない
          lf.y0 = ny;
          if (ny <= z.home) go("wait");
        }
        z.hot += ((z.state === "warn" || z.state === "drop" ? 1 : 0) - z.hot) * Math.min(1, dt * 14);
        touch(z, p, on);
        if (z.state === "drop") for (const e of L.enemies) if (e.alive && e.active && e.state !== "dead" && e.state !== "flat" && e.x < x + z.s && e.x + e.w > x && e.y + e.h > lf.y0 && e.y < lf.y0 + z.s + 4) fn.killEnemy(e, e.x + e.w / 2 < x + z.s / 2 ? -1 : 1, true);
      }
    }
    // よこと 下の あたり (上は ゆかの なかまとして のれる)
    function touch(z, p, on) {
      const x = z.lf.x0, y = z.lf.y0, s = z.s;
      if (on || env.game.mode !== "play") return;
      if (p.x >= x + s || p.x + p.w <= x || p.y >= y + s || p.y + p.h <= y + 7) return;
      const fromTop = p.y + p.h - y, fromLeft = p.x + p.w - x, fromRight = x + s - p.x;
      if (fromTop < 14 && p.vy >= 0 && z.state !== "drop") { p.y = y - p.h; p.vy = 0; p.onGround = true; p.onLift = z.lf; return; }
      if (z.state === "drop" && p.y > y + s * 0.35 && Math.min(fromLeft, fromRight) > 5) { fn.hurt(false); if (env.game.mode !== "play") return; }
      else if (p.vy < 0 && p.y > y + s - 14 && Math.min(fromLeft, fromRight) > 4) { p.y = y + s; p.vy = 20; p.jumping = false; Snd.play("bump"); return; } // 下から ゴツン
      const left = fromLeft < fromRight, nx = left ? x - p.w : x + s;
      if (!fn.overlapsSolid(nx, p.y, p.w, p.h)) { p.x = nx; if (left ? p.vx > 0 : p.vx < 0) p.vx = 0; }
      else { const o = left ? x + s : x - p.w; if (!fn.overlapsSolid(o, p.y, p.w, p.h)) p.x = o; }
    }

    // ---------------------------------------------------------------- 絵
    function drawFar() { // そとの ジャングル・たいまつ (タイルの うしろ)
      const L = env.L; if (!L.iseki) return;
      const t = env.game.frame / 60, camY = Math.round(L.camY);
      for (const o of L.iseki.open) {
        const x0 = Math.round(o.x0 * TILE - L.cam), x1 = Math.round(o.x1 * TILE - L.cam);
        if (x1 < 0 || x0 > W || o.y1 * TILE < camY) continue;
        outside = outside || A.buildBackground("jungle");
        ctx.save(); ctx.beginPath(); ctx.rect(x0, camY - 4, x1 - x0, Math.min(H + 8, o.y1 * TILE - camY + 4)); ctx.clip();
        outside.bands.forEach((c, i) => R(0, camY + i * 45, W, 46, c));
        outside.layers.slice(0, o.sky ? 1 : 3).forEach((l) => { const off = Math.floor(L.cam * l.par) % l.c.width; for (let x = -off; x < W; x += l.c.width) ctx.drawImage(l.c, x, camY + (o.sky ? 26 : 0)); });
        ctx.restore();
        for (const [e, d] of [[x0, o.x0 > 0], [x1, true]]) if (d && !o.sky) { R(e - 8, camY - 4, 16, H + 8, O); R(e - 7, camY - 4, 14, H + 8, "#8a9078"); R(e - 7, camY - 4, 3, H + 8, "#c0c6a4"); for (let y = -(camY % 28); y < H; y += 28) R(e - 8, camY + y, 16, 3, "#4c5444"); }
      }
      for (const q of L.iseki.torches) { // たいまつ
        const x = Math.round(q.x * TILE + 8 - L.cam), y = q.y * TILE;
        if (x < -50 || x > W + 50) continue;
        const f = Math.sin(t * 11 + q.x) * 1.5;
        for (const [r, a] of [[42, 0.09], [28, 0.12], [15, 0.18]]) { ctx.globalAlpha = a; ctx.fillStyle = "#ffc85a"; ctx.beginPath(); ctx.arc(x, y - 4, r + f, 0, 7); ctx.fill(); } ctx.globalAlpha = 1;
        R(x - 3, y, 7, 13, O); R(x - 2, y + 1, 5, 11, "#8a5a34"); R(x - 5, y - 2, 11, 5, O); R(x - 4, y - 1, 9, 3, "#c8a04a");
        R(x - 4, y - 8 - f, 9, 7 + f, "#ff7a2a"); R(x - 2, y - 12 - f, 5, 9 + f, "#ffb03a"); R(x - 1, y - 7 - f, 3, 5 + f, "#fff2a0");
      }
    }
    function draw() {
      const L = env.L;
      for (const z of L.zudons) {
        const lf = z.lf, k = z.s / 32; let x = Math.round(lf.x - L.cam), y = Math.round(lf.y);
        if (x < -80 || x > W + 10) continue;
        if (z.state !== "drop" && z.state !== "sit") { // 下に うすい かげ: ここに おちるよ
          const fl = floorOf(z, true); if (fl < L.rows * TILE) { ctx.globalAlpha = z.state === "warn" ? 0.45 : 0.22; R(x + 3, fl, z.s - 6, 3, z.state === "warn" ? "#ff3a3a" : "#10141a"); ctx.globalAlpha = 1; }
        }
        if (z.state === "warn") x += Math.round(Math.sin(z.t * 70) * 1.5 * k);
        if (z.state === "drop") for (let q = 0; q < 4; q++) R(x + 3 * k + q * 8 * k, y - 26 - (q % 2) * 10, 2, 20, "rgba(255,255,255,0.55)");
        const sq = z.state === "sit" && z.t < 0.12 ? 3 * k : 0;
        ctx.drawImage(window.PopoChars.img("zudon", z.hot > 0.5 ? 1 : 0), x - sq, y + sq, z.s + sq * 2, z.s - sq);
        if (z.state === "warn" && Math.floor(z.t * 12) % 2 === 0) A.drawText(ctx, "!", x + z.s / 2, y + z.s + 5, "#ff5a5a", { align: "center", outline: O });
      }
    }
    return { init, update, draw, drawFar };
  }
  window.PopoIseki = { create };
})();
