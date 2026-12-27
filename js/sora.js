// ワールド 5 そらじまの しくみ
//   もこもこ雲 (fuwa): のると ピョーン! と はずむ。ジャンプを おしっぱなしで もっと 高く
//   うすい雲 (toke): のると だんだん きえて、しばらくすると また 出てくる
// どちらも 動く ゆか (lift) の なかま。levels.js で b.fuwa(x, y, w) / b.toke(x, y, w)
(() => {
  "use strict";
  const MELT = 0.85, BACK = 2.4;
  function create(env) {
    const { ctx, W, A, Input, Snd, TILE, fn } = env;
    const mine = (lf) => lf.axis === "fuwa" || lf.axis === "toke";
    // ポポの うごきの あとに よぶ
    function update(dt) {
      const L = env.L, p = env.player;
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
    return { update, draw };
  }
  window.PopoSora = { create };
})();
