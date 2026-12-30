// 2-6 ふしぎな しま (湊の えらんだ 案 b)
//   海の 水が ひくく なったり 高く なったり する。ひくい ときは 海の そこを 歩ける。高い ときは およいで 上へ
//   せまい すきまは 水が 高いと ながれが つよくて とおれない / 右の 池は あつい 水 (いかだに のる)
//   さいごは あつい 水が どんどん 上がってくる。山の てっぺんまで にげて、マグマ行きの ふねに のる
// levels.js で b.fushi = { low, high, hot, gaps, rafts, climb: { x, top } } (マス)
(() => {
  "use strict";
  const TILE = 16, LOW = 6.5, RISE = 3, HIGH = 6.5, FALL = 3, CYC = LOW + RISE + HIGH + FALL;
  function create(env) {
    const { ctx, W, H, A, Input, Snd, fn } = env, O = A.OUTLINE;
    const R = (x, y, w, h, c) => { ctx.fillStyle = c; ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); };
    const rnd = (n) => (Math.random() - 0.5) * n;
    const spray = (x, y, n, cols, up = 140) => { for (let k = 0; k < n; k++) env.L.particles.push({ x: x + rnd(18), y, vx: rnd(150), vy: -up * (0.3 + Math.random()), g: 420, t: 0, life: 0.7, color: cols[k % cols.length], size: 3 }); };
    const say = (s, t = 3) => { env.L.fushi.says = { s, t }; };
    const COOL = ["#ffffff", "#8ad8ff"], HOT = ["#ffffff", "#ff9a5a", "#ffd23a"];

    function init(lv) {
      const L = env.L, D = lv.fushi; L.fushi = null; if (!D) return; const cp = env.game.checkpoint || 0;
      const S = L.fushi = { D, t: 0, c: LOW - 2.5, y: D.low * TILE, says: null, wet: false, chase: null, rafts: [], ph: "low" };
      S.rafts = D.rafts.map(([x, w, top]) => { const lf = { x: x * TILE, y: 0, w: w * TILE, h: 8, x0: 0, y0: 0, axis: "fushi", range: 1, speed: 1, t: 0, dx: 0, dy: 0, art: null, top: top * TILE }; L.lifts.push(lf); lf.y = Math.min(S.D.floor * TILE - 7, S.y - 5); return lf; });
      S.eels = D.eels.map(([x, y], k) => env.umi.eel((x + 1) * TILE, y * TILE, k)); // ウツボ
      S.unis = D.unis.map(([x, y]) => env.umi.uni(x * TILE + 8, y * TILE)); // ウニボン
      if (cp >= D.climb.x - 6) S.y = D.low * TILE;
    }
    function fishY(f) { const S = env.L.fushi, g = S.D.floor * TILE - 16, y = Math.max(f.y, S.y + 6); return y < g ? y : g - Math.abs(Math.sin(f.t * 9)) * 5; }
    const hotAt = (x) => x > env.L.fushi.D.hot * TILE;
    function move(lf) { const S = env.L.fushi, y = Math.max(lf.top, Math.min(S.D.floor * TILE - 7, S.y - 5)); lf.dx = 0; lf.dy = y - lf.y; lf.y = y; }
    function before(dt) { // updateLifts の まえに 水の 高さを うごかす
      const L = env.L, S = L.fushi, D = S.D, p = env.player; S.t += dt; if (S.says && (S.says.t -= dt) <= 0) S.says = null; if (env.game.mode !== "play") return;
      if (!S.chase) {
        S.c = (S.c + dt) % CYC; const c = S.c, k = c < LOW ? 0 : c < LOW + RISE ? (c - LOW) / RISE : c < LOW + RISE + HIGH ? 1 : 1 - (c - LOW - RISE - HIGH) / FALL, e = k * k * (3 - 2 * k), ph = c < LOW ? "low" : c < LOW + RISE ? "rise" : c < LOW + RISE + HIGH ? "high" : "fall"; if (ph !== S.ph) { S.ph = ph; if (ph === "rise") { Snd.play("tide"); say(hotAt(p.x) ? "あつい 水が 上がってくるポ!" : "水が ふえてきたポ! およげるポ!", 2); } else if (ph === "fall") say("水が へっていくポ!", 1.6); }
        S.y = (D.low + (D.high - D.low) * e) * TILE; if (p.x > D.climb.x * TILE && p.onGround) { S.chase = { t: 0 }; S.y = Math.max(S.y, (D.climb.y0 + 3) * TILE); Snd.play("gogogo"); L.shake = 0.8; say("たいへん! あつい 水が どんどん 上がる! にげろ〜!!", 4); }
      } else { const q = S.chase; q.t += dt; if (q.t > 1.6 && S.y > (D.climb.top + 1.3) * TILE) { S.y -= 32 * dt; S.y = Math.min(S.y, Math.max(p.y + 190, (D.climb.top + 1.3) * TILE)); } if (Math.floor(q.t / 3) !== Math.floor((q.t - dt) / 3)) { Snd.play("gogogo"); L.shake = 0.25; } }
      // ---- およぐ / あつい!
      const mid = p.y + p.h * 0.45, hot = S.chase || hotAt(p.x + 9), inW = mid > S.y; if (inW !== S.wet) { S.wet = inW; if (Math.abs(p.vy) > 60) { Snd.play("splash"); spray(p.x + 9, S.y, 9, hot ? HOT : COOL); } }
      if (hot && p.y + p.h > S.y + 7 && !p.onLift) { if (!(p.invuln > 0) && !(p.star > 0)) { Snd.play("achichi"); fn.hurt(false); } if (env.game.mode === "play") { p.vy = -400; p.jumping = false; p.onGround = false; } }
      L.swim = inW && !hot; if (S.leap && (p.vy >= 0 || p.onGround)) S.leap = false;
      if (!hot && mid < S.y + 9 && p.y + p.h > S.y + 3 && p.vy > -180 && !S.leap && Input.pressed("jump") && !Input.held("down")) { L.swim = false; S.leap = true; p.vy = -400; p.jumping = true; p.buffer = 0; p.onGround = false; Snd.play("jump"); } // 水面から ジャンプ
      for (const e of S.eels) { const q = env.umi.eelUpdate(e, dt, S.y < e.y - 6); if (q && p.x + p.w - 2 > q.x && p.x + 2 < q.x + q.w && p.y + p.h > q.y && p.y + 4 < q.y + q.h && !(p.invuln > 0) && !(p.star > 0)) fn.hurt(false); }
      for (const u of S.unis) { const hs = env.umi.uniUpdate(u, dt, p.x + 9, p.y + 13); if (!u.dead && u.st === "bald" && p.vy > 40 && Math.abs(p.x + 9 - u.x) < 16 && Math.abs(p.y + p.h - (u.y - 15)) < 9) { u.dead = true; p.vy = -300; Snd.play("stomp"); spray(u.x, u.y - 9, 12, ["#d8a8e8", "#ffffff"]); fn.addScore(300, u.x, u.y - 22); continue; } if (!(p.invuln > 0) && !(p.star > 0)) for (const [x, y, r] of hs) if (x > p.x - r + 2 && x < p.x + p.w + r - 2 && y > p.y - r + 4 && y < p.y + p.h + r - 2) { fn.hurt(false); break; } }
      for (const [x0, x1, y0] of D.gaps) if (L.swim && p.x + p.w > x0 * TILE && p.x < x1 * TILE && p.y + p.h > y0 * TILE) { const nx = p.x - 175 * dt; if (!fn.isSolid(fn.tileAt(Math.floor(nx / TILE), Math.floor((p.y + 4) / TILE))) && !fn.isSolid(fn.tileAt(Math.floor(nx / TILE), Math.floor((p.y + p.h - 2) / TILE)))) p.x = nx; if (!S.told) { S.told = true; say("ながれが つよい! 水が ひくい ときに とおるポ!", 3); } }
    }

    // ---------------------------------------------------------------- え
    function raft(x, y, w, hot) { R(x, y - 1, w, 10, O); for (let q = 1; q < w - 2; q += 8) { R(x + q, y, 7, 7, "#b8763a"); R(x + q, y, 7, 2, "#e0a868"); } R(x + 5, y, 2, 8, "#f0e0b0"); R(x + w - 8, y, 2, 8, "#f0e0b0"); }
    let ship = null;
    function shipArt() { // ゴールの マグマ行きの ふね (おしろの かわり)
      if (ship) return ship; ship = document.createElement("canvas"); ship.width = 128; ship.height = 112; const g = ship.getContext("2d"), r = (x, y, w, h, c) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
      r(61, 4, 5, 72, O); r(62, 5, 3, 70, "#a8703a"); for (let k = 0; k < 46; k++) { const w = Math.round(16 + Math.sin(k / 45 * Math.PI) * 26); r(63 - Math.round(w * 0.35), 14 + k, w + 2, 1, O); r(64 - Math.round(w * 0.35), 14 + k, w, 1, k % 12 < 6 ? "#ff69b4" : "#ffffff"); } for (let d = -9; d <= 9; d++) { const q = Math.round(Math.sqrt(90 - d * d)); r(76 - q, 38 + d, q * 2, 1, "#ffffff"); } r(76, 34, 4, 8, O); r(66, 2, 16, 9, O); r(66, 3, 15, 7, "#ff7a2a"); r(70, 5, 3, 3, "#ffe06a");
      for (let k = 0; k < 30; k++) { const a = Math.round(k * 0.55), w = 118 - a * 2; r(4 + a, 78 + k, w, 1, O); r(6 + a, 78 + k, w - 4, 1, k < 5 ? "#e0a868" : k % 8 === 0 ? "#7a4a24" : "#a8683a"); } r(0, 74, 126, 6, O); r(1, 75, 124, 3, "#ffd23a"); for (let k = 0; k < 3; k++) { r(38 + k * 26, 87, 9, 9, O); r(39 + k * 26, 88, 7, 7, "#8ae0ff"); } r(40, 56, 24, 20, O); r(41, 57, 22, 18, "#c88a4a"); r(41, 57, 22, 3, "#ffd23a"); r(47, 63, 9, 13, O); r(48, 64, 7, 12, "#5a3418"); r(18, 104, 90, 8, O); r(0, 106, 128, 6, "#c8966a"); r(0, 106, 128, 2, "#f0c890"); return ship;
    }
    function draw() { const L = env.L, S = L.fushi, cam = Math.round(L.cam); for (const e of S.eels) env.umi.eelDraw(e, cam); for (const u of S.unis) env.umi.uniDraw(u, cam); for (const lf of S.rafts) if (lf.x - cam < W + 60 && lf.x + lf.w - cam > -20) raft(lf.x - cam, lf.y, lf.w); }
    function front() {
      const L = env.L, S = L.fushi, D = S.D, cam = Math.round(L.cam), cy = L.camY, t = S.t, y = S.y; if (y > cy + H + 6) return;
      for (let x = 0; x < W; x += 2) { const wx = x + cam, hot = S.chase || hotAt(wx), q = Math.round(y + Math.sin(wx * 0.09 + t * 3) * 1.6), top = Math.max(q, cy); ctx.fillStyle = hot ? "rgba(240,90,40,0.5)" : "rgba(50,140,220,0.4)"; ctx.fillRect(x, top, 2, cy + H - top); if (q > cy - 4) { R(x, q - 1, 2, 2, hot ? "#ffe0a0" : "#e8fbff"); R(x, q + 1, 2, 2, hot ? "#ff9a5a" : "#8ad8f4"); } }
      for (let k = 0; k < 22; k++) { const x = ((k * 83 - cam) % W + W) % W, hot = S.chase || hotAt(x + cam), v = (t * (hot ? 46 : 18) + k * 53) % 120, yy = y + 118 - v; if (yy > cy + H) continue; ctx.globalAlpha = 0.7; R(x + Math.sin(t * 3 + k) * 3, yy, hot ? 4 : 2, hot ? 4 : 2, hot ? "#ffd8a0" : "#d8f4ff"); if (hot) { const u = (t * 0.7 + k * 0.37) % 1; ctx.globalAlpha = 0.35 * (1 - u); R(x, y - 6 - u * 34, 5 + u * 5, 4 + u * 4, "#ffffff"); } ctx.globalAlpha = 1; }
      for (const [x0, x1, y0] of D.gaps) if (y < y0 * TILE) for (let k = 0; k < 12; k++) { const w = (x1 - x0 + 4) * TILE, x = x1 * TILE + 24 - (t * 210 + k * 41) % w - cam, yy = y0 * TILE + 4 + (k * 11) % ((D.floor - y0) * TILE - 8); R(x, yy, 14, 1, "#ffffff"); R(x - 3, yy, 2, 1, "#ffffff"); }
    }
    function hud() {
      const S = env.L.fushi, D = S.D; if (!S.chase) { const x = W - 58, y = 32, h = 30, k = (D.low * TILE - S.y) / ((D.low - D.high) * TILE), hot = hotAt(env.player.x); R(x - 1, y - 1, 10, h + 2, O); R(x, y, 8, h, "#e8d8a0"); const q = Math.round(3 + k * (h - 3)); R(x, y + h - q, 8, q, hot ? "#f0602a" : "#3a8ad8"); const up = S.ph === "rise" || (S.ph === "low" && S.c > LOW - 1.5), dn = S.ph === "fall" || (S.ph === "high" && S.c > LOW + RISE + HIGH - 1.5); if ((up || dn) && Math.floor(S.t * 5) % 2) for (let d = 0; d < 5; d++) R(x + 17 - (up ? d : 4 - d), y + 12 + d, (up ? d : 4 - d) * 2 + 1, 1, up ? "#ff8a5a" : "#6af06a"); }
      if (S.says) { ctx.globalAlpha = 0.72; R(0, H - 27, W, 22, "#0e1a3a"); ctx.globalAlpha = 1; fn.say(S.says.s, W / 2, H - 22); }
    }
    return { init, move, before, fishY, draw, front, hud, shipArt };
  }
  window.PopoFushigi = { create };
})();
