// 7-5 ひっくりかえる! さかさま どうくつ (湊の えらんだ 案)
//   じゅうりょくスイッチを ふむと、じゅうりょくが さかさまに なって 天じょうを 歩ける。敵も いっしょに ひっくりかえって おちる
//   しくみ: タイル・ポポ・敵の 場所を 上下 さかさまに して、絵も 上下 さかさまに かく (だから ジャンプも 当たりも いつもと 同じ)
//   バッサー: じゅうりょくと はんたいの がわに ぶらさがる コウモリ。ちかづくと とびかかってくる。ふめる
//   さいごは じゅうりょくが かってに ひっくりかえる「あばれ じゅうりょく」
// levels.js で b.sakasa = { pads: [[x, "up" / "down", 面の マス]], spikes: [[x0, x1, "floor" / "ceil"]], bats: [x], wild: { x0, x1, per }, folk: [x] } (マス。スイッチは 2 マス)
(() => {
  "use strict";
  const FL = 192, CE = 32, TURN = 0.32;
  function create(env) {
    const { ctx, W, H, A, Snd, TILE, T, fn } = env, O = A.OUTLINE;
    const R = (x, y, w, h, c) => { ctx.fillStyle = c; ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); };
    const ell = (x, y, rx, ry, c) => { for (let d = -Math.floor(ry); d <= ry; d++) { const q = Math.round(rx * Math.sqrt(Math.max(0, 1 - (d / (ry + 0.5)) ** 2))); R(x - q, y + d, q * 2 + 1, 1, c); } };
    const UP = ["#6ae0ff", "#1a7ac0", "#d8f8ff"], DOWN = ["#ffb03a", "#c0561a", "#fff0b0"];

    function init(lv) {
      const D = lv.sakasa; env.L.sakasa = null; if (!D) return;
      env.L.sakasa = { t: 0, D, flip: false, turn: 0, cool: 0, wild: false, wt: 0, msg: 0,
        pads: D.pads.map(([x, dir, row]) => ({ x: x * TILE, dir, y: row !== undefined ? row * TILE : dir === "up" ? FL : CE, press: 0 })),
        bats: D.bats.map((x, i) => ({ x: x * TILE, y: CE, st: "hang", t: i * 0.4, dir: -1 })) };
    }
    // ---------------------------------------------------------------- ひっくりかえす
    function flip() {
      const L = env.L, S = L.sakasa, p = env.player, my = (y, h) => H - y - h;
      S.flip = !S.flip; S.turn = TURN; S.cool = 0.25;
      for (let r = 0; r < L.rows / 2; r++) { const a = r * L.cols, b = (L.rows - 1 - r) * L.cols, up = L.tiles.slice(a, a + L.cols); L.tiles.copyWithin(a, b, b + L.cols); L.tiles.set(up, b); }
      L.bumps.clear();
      p.y = my(p.y, p.h); p.vy = Math.max(-40, -p.vy * 0.3); p.onGround = false; p.onLift = null; p.coyote = 0; p.jumping = false;
      for (const e of L.enemies) { e.y = my(e.y, e.h); if (e.baseY !== undefined) e.baseY = my(e.baseY, e.h); e.vy = 0; e.onGround = false; }
      for (const i of L.items) { i.y = my(i.y, i.h || 16); i.vy = 0; }
      for (const q of L.particles) { q.y = H - q.y; q.vy = -q.vy; } for (const q of L.popups) q.y = H - q.y - 8;
      for (const b of S.bats) if (b.st !== "ko") { b.st = "move"; b.t = 0; b.y0 = b.y; }
      Snd.play("hanten"); L.shake = 0.12;
    }
    const real = (S, y, h = 0) => (S.flip ? H - y - h : y);
    function update(dt) {
      const L = env.L, S = L.sakasa, p = env.player, cx = p.x + p.w / 2, by = p.y + p.h; S.t += dt;
      if (L.shake > 0) L.shake -= dt; S.turn = Math.max(0, S.turn - dt); S.cool = Math.max(0, S.cool - dt); S.msg = Math.max(0, S.msg - dt);
      for (const q of S.pads) { // スイッチ
        q.press = Math.max(0, q.press - dt * 3); if (S.cool > 0 || (q.dir === "down") !== S.flip || !p.onGround) continue;
        if (Math.abs(real(S, by) - q.y) < 3 && cx > q.x - 3 && cx < q.x + 35) { q.press = 1; for (let k = 0; k < 10; k++) fn.sparkle(q.x + Math.random() * 32, by - Math.random() * 20, (q.dir === "up" ? UP : DOWN)[k % 3]); flip(); return; }
      }
      if (S.D.until && S.flip && S.turn <= 0 && p.x > S.D.until * TILE) flip(); // 7-6: スイッチを とびこえても もとに もどる
      const Z = S.D.wild; // あばれ じゅうりょく
      if (Z) {
        const inn = cx > Z.x0 * TILE && cx < Z.x1 * TILE;
        if (inn && !S.wild) { S.wild = true; S.wt = 0; S.msg = 2.4; Snd.play("gogogo"); L.shake = 0.5; }
        if (!inn && S.wild) { S.wild = false; if (S.flip) { flip(); return; } }
        if (S.wild) { const was = S.wt; S.wt += dt; for (const k of [0.9, 0.6, 0.3]) if (was < Z.per - k && S.wt >= Z.per - k) Snd.play("pochiTick"); if (S.wt >= Z.per) { S.wt = 0; flip(); return; } }
      }
      const ry = real(S, p.y, p.h); // トゲ (ほんとうの 高さで くらべる)
      for (const [x0, x1, side] of S.D.spikes) if (p.x + p.w - 4 > x0 * TILE && p.x + 4 < (x1 + 1) * TILE && (side === "floor" ? ry + p.h > FL - 9 : ry < CE + 9)) fn.hurt(true);
      for (const b of S.bats) moveBat(S, b, dt, p, cx, by);
    }
    // ---------------------------------------------------------------- バッサー
    function moveBat(S, b, dt, p, cx, by) {
      b.t += dt; const home = S.flip ? FL : CE, g = S.flip ? -1 : 1, d = cx - b.x;
      if (b.st === "ko") { b.vy += 700 * dt * g; b.y += b.vy * dt; return; }
      if (b.st === "move") { const u = Math.min(1, b.t / 0.6); b.y = b.y0 + (home - b.y0) * u * u * (3 - 2 * u); if (u >= 1) { b.st = "hang"; b.t = 0; } }
      else if (b.st === "hang") { b.y = home; if (b.t > 0.9 && Math.abs(d) < 84 && Math.abs(d) > 10) { b.st = "ready"; b.t = 0; b.dir = Math.sign(d); Snd.play("pop"); } }
      else if (b.st === "ready") { if (b.t > 0.55) { b.st = "dive"; b.t = 0; b.x0 = b.x; } }
      else if (b.st === "dive") { const u = b.t / 1.7; b.x = b.x0 + b.dir * 130 * Math.min(1, u); b.y = home + g * Math.sin(Math.min(1, u) * Math.PI) * 136; if (u >= 1) { b.st = "hang"; b.t = -0.6; } }
      if (env.game.mode !== "play") return;
      const y = real(S, b.y + g * 7);
      if (Math.abs(d) < 15 && p.y < y + 6 && by > y - 7) {
        if (p.star > 0 || (p.vy > 0 && by - p.vy * dt < y + 3)) { b.st = "ko"; b.vy = -140 * g; Snd.play("stomp"); fn.addScore(300, b.x, y - 14); if (p.star <= 0) fn.stompBounce(); }
        else fn.hurt(false);
      }
    }
    function bat(x, y, up, st, t) { // up = 1: 上に ぶらさがる / -1: 下に (足が くっつく がわ)
      ctx.save(); ctx.translate(Math.round(x), Math.round(y)); ctx.scale(1, up);
      const fly = st === "dive" || st === "move" || st === "ko", w = fly ? Math.sin(t * 22) * 7 : 0, B = "#7a5ad8", D = "#4a2e9a", LT = "#b49aff";
      if (fly) for (const s of [-1, 1]) for (let k = 0; k < 17; k++) { const h = 9 - k * 0.35 + (k % 5 === 4 ? -3 : 0), Y = 4 + w * (k / 17) * s * s - Math.sin(k / 17 * 3.1) * 3; R(s * (6 + k), Y - 1, 1, h + 2, O); R(s * (6 + k), Y, 1, h, k % 5 === 0 ? D : B); }
      R(-4, 0, 3, 3, O); R(2, 0, 3, 3, O);
      ell(0, 9, 8, 8, O); ell(0, 9, 7, 7, B); if (!fly) { for (const s of [-1, 1]) for (let k = 0; k < 7; k++) { R(s * (4 + k * 0.7) - 1, 4 + k * 1.6, 3, 5, O); R(s * (4 + k * 0.7), 4 + k * 1.6, 2, 4, D); } ell(0, 9, 5, 6, B); }
      for (const s of [-6, 3]) { for (let k = 0; k < 5; k++) R(s + (k >> 1), 15 + k, 5 - k, 1, O); R(s + 1, 15, 2, 2, LT); } // 耳 (さかさまだから 下)
      const wide = st !== "hang"; for (const s of [-4, 2]) { if (wide) { R(s - 1, 8, 4, 6, O); R(s, 9, 2, 4, st === "ready" ? "#ff5a5a" : "#ffe14a"); } else R(s - 1, 11, 4, 1, O); }
      R(-3, 5, 2, 2, "#ffffff"); R(2, 5, 2, 2, "#ffffff"); // きば
      ctx.restore();
    }
    // ---------------------------------------------------------------- 絵 (free = さかさまに しないで かく)
    function free(f) { const S = env.L.sakasa; if (!S || !S.flip) { f(); return; } ctx.save(); ctx.translate(0, H); ctx.scale(1, -1); f(); ctx.restore(); }
    function begin() { if (env.L.sakasa.flip) { ctx.translate(0, H); ctx.scale(1, -1); } }
    function draw() {
      const L = env.L, S = L.sakasa, cam = Math.floor(L.cam), t = S.t, ts = fn.tiles(), an = Math.floor(env.game.frame / 10) % 4;
      const at = (x, y) => (y < 0 || y >= L.rows ? T.GROUND : L.tiles[y * L.cols + x]);
      for (let x = Math.floor(cam / TILE); x <= Math.min(L.cols - 1, (cam + W) / TILE); x++) for (let y = 0; y < L.rows; y++) if (at(x, y) === T.GROUND && y < L.rows - 1 && at(x, y + 1) !== T.GROUND && at(x, y + 1) !== T.LAVA) { ctx.save(); ctx.translate(x * TILE - cam, (y + 1) * TILE); ctx.scale(1, -1); ctx.drawImage(ts.groundTop, 0, 0, 16, 7, 0, 0, 16, 7); ctx.restore(); } // うらがわの ふち
      free(() => {
        if (S.flip) for (let x = Math.floor(cam / TILE); x <= Math.min(L.cols - 1, (cam + W) / TILE); x++) if (at(x, 1) === T.LAVA) { ctx.drawImage(ts.lavaTop[an], x * TILE - cam, FL); }
        for (const [x0, x1, side] of S.D.spikes) for (let x = x0; x <= x1; x++) for (let k = 0; k < 2; k++) { const X = x * TILE - cam + k * 8; if (X < -16 || X > W) continue; const h = k ? 10 : 13; for (let d = 0; d < h; d++) { const w = Math.max(1, (h - d) * 0.62), Y = side === "floor" ? FL - d - 1 : CE + d; R(X + 4 - w / 2 - 1, Y, w + 2, 1, O); R(X + 4 - w / 2, Y, w, 1, "#c8a8f0"); R(X + 4, Y, w / 2, 1, "#8a5ac8"); } }
        for (const q of S.pads) { const x = q.x - cam; if (x < -40 || x > W + 10) continue; const [c, dk, lt] = q.dir === "up" ? UP : DOWN, s = q.dir === "up" ? -1 : 1, lit = (q.dir === "down") === S.flip, y = (d, h) => (s < 0 ? q.y - d - h : q.y + d);
          const h = q.press > 0 ? 2 : 4; R(x - 1, y(0, h + 2), 34, h + 2, O); R(x, y(0, h + 1), 32, h + 1, dk); R(x + 1, y(h - 1, 2), 30, 2, lit ? c : dk);
          ctx.globalAlpha = lit ? 0.2 + Math.sin(t * 5) * 0.06 : 0.06; for (let k = 0; k < 5; k++) R(x + 2, y(6 + k * 9, 9), 28, 9, c); ctx.globalAlpha = 1;
          if (lit) for (let k = 0; k < 2; k++) { const u = (t * 0.9 + k * 0.5) % 1, Y = 8 + u * 34; ctx.globalAlpha = Math.min(1, (1 - u) * 2); for (let d = 0; d < 7; d++) { R(x + 16 - (7 - d) - 1, y(Y + d, 1), (7 - d) * 2 + 2, 1, O); R(x + 16 - (6 - d), y(Y + d, 1), Math.max(0, (6 - d) * 2), 1, k ? lt : c); } ctx.globalAlpha = 1; } }
        for (const X of S.D.folk || []) { const x = X * TILE - cam; if (x < -30 || x > W + 30) continue; ctx.save(); ctx.translate(Math.round(x), CE + 30 - (Math.floor(t * 2) % 2)); ctx.scale(1, -1); ctx.drawImage(A.popoFrame("idle", "sakasa", { 0: "#b49aff", 2: "#6a4ac8" }), -16, 0, 32, 32); ctx.restore(); }
        for (const b of S.bats) if (b.x - cam > -40 && b.x - cam < W + 40) bat(b.x - cam + (b.st === "ready" ? Math.sin(b.t * 50) * 1.5 : 0), b.y, (S.flip ? -1 : 1) * (b.st === "ko" ? -1 : 1), b.st, b.t);
        if (S.wild) { const Z = S.D.wild, left = Z.per - S.wt; if (left < 0.95 && Math.floor(left * 10) % 2 === 0) { const c = S.flip ? DOWN : UP, s = S.flip ? 1 : -1; for (let k = 0; k < 5; k++) for (let d = 0; d < 12; d++) { const Y = 112 + s * (d - 6), w = 12 - d; R(40 + k * 76 - w - 1, Y, w * 2 + 2, 1, O); R(40 + k * 76 - w + 1, Y, Math.max(0, w * 2 - 2), 1, c[0]); } } }
      });
    }
    function front() {
      const L = env.L, S = L.sakasa, cx = env.player.x + env.player.w / 2;
      free(() => { for (const X of S.D.folk || []) if (Math.abs(cx - X * TILE) < 74) fn.bubble(["さかさまポポ", S.flip ? "やっと おなじ むきに なったポ!" : "え? さかさまなのは きみだポ!"], X * TILE - L.cam, 84); });
    }
    function hud() {
      if (env.L.sakasa.D.until && env.player.x > env.L.sakasa.D.until * TILE) return; // 7-6: スイッチの 所だけ
      const S = env.L.sakasa, c = S.flip ? DOWN : UP, x = 278, y = 17; // いまの じゅうりょくの むき
      R(x - 9, y - 9, 19, 19, O); R(x - 8, y - 8, 17, 17, "#2a2048"); for (let d = 0; d < 7; d++) { const w = 7 - d, Y = S.flip ? y - 1 - d : y + 1 + d; R(x - w + 1, Y, w * 2 - 1, 1, S.flip ? c[0] : c[0]); } R(x - 2, S.flip ? y : y - 6, 5, 7, c[0]);
      if (S.wild) { const u = 1 - S.wt / S.D.wild.per; R(132, 28, 120, 7, O); R(133, 29, 118, 5, "#2a2048"); R(133, 29, 118 * u, 5, u < 0.34 ? "#ff6a5a" : "#c8a8ff"); }
      if (S.msg > 0) fn.big("じゅうりょくが あばれだした!", "#e0c8ff", 58);
    }
    const spin = () => { const S = env.L.sakasa; return S.turn > 0 ? (S.turn / TURN) * Math.PI * (env.player.facing || 1) : 0; };
    return { init, update, flip, free, begin, draw, front, hud, spin, bat };
  }
  window.PopoSakasa = { create };
})();
