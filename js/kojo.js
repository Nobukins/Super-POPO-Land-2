// 8-5 クラッシュテスト こうじょう (湊の えらんだ 案 a)
//   ベルトコンベア / プレス機 (ランプが 赤く なったら おちてくる)
//   テストコース: シグナルの あと コントロールカーが かべへ つっこんで ドカン! (上の 足場へ にげる)
//   ハンガー: つりさげられた 車の ボディに のって あなを こえる
//   リモコン: とると コントロールカーを じぶんで うんてん。まとの かべに ぶつけると シャッターが あく
//   ボス ビッグクラッシャー: つっこんで きたら 足場へ。かべに ぶつかって 目を まわしたら 屋根の 赤い ボタンを ふむ (3回)
// levels.js で b.kojo = { belts: [[x0, x1, 速さ]], presses: [[x, 周期の ずれ]], lanes: [{ x0, x1, wall }], hang: { x0, x1, y }, remotes: [{ at, x0, elec, wall }], boss: { x0, gate } } (マス)
(() => {
  "use strict";
  const TILE = 16, FL = 192, PW = 44, UPY = 62, CYC = 4.2, BW = 100, BH = 46;
  function create(env) {
    const { ctx, W, H, A, Input, Snd, fn } = env, O = A.OUTLINE;
    const R = (x, y, w, h, c) => { ctx.fillStyle = c; ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); };
    const ell = (x, y, rx, ry, c) => { for (let d = -Math.floor(ry); d <= ry; d++) { const q = Math.round(rx * Math.sqrt(Math.max(0, 1 - (d / (ry + 0.5)) ** 2))); R(x - q, y + d, q * 2 + 1, 1, c); } };
    const rnd = (n) => (Math.random() - 0.5) * n, hit = (p, x, y, w, h) => p.x < x + w && p.x + p.w > x && p.y < y + h && p.y + p.h > y;
    const solid = (x, y) => fn.isSolid(fn.tileAt(Math.floor(x / TILE), Math.floor(y / TILE)));
    const spray = (x, y, n, cols, up = 150, wide = 220) => { for (let k = 0; k < n; k++) env.L.particles.push({ x: x + rnd(20), y: y + rnd(12), vx: rnd(wide), vy: -up * (0.3 + Math.random()), g: 420, t: 0, life: 0.8, color: cols[k % cols.length], size: 3 }); };
    const FIRE = ["#ff7a2a", "#ffe14a", "#ffffff", "#4a4a68"], say = (s, t = 3) => { env.L.kojo.says = { s, t }; }, near = (x, d = 230) => Math.abs(x - env.L.cam - W / 2) < d;
    const boom = (x, y) => { env.L.kojo.booms.push({ x, y, t: 0 }); if (near(x)) { Snd.play("explode"); env.L.shake = 0.35; } spray(x, y, 26, FIRE); };
    const clearCol = (x, y0 = 0) => { const L = env.L; for (let y = y0; y < 12; y++) L.tiles[y * L.cols + x] = 0; };

    function init(lv) {
      const L = env.L, D = lv.kojo; L.kojo = null; if (!D) return; const cp = env.game.checkpoint || 0;
      const S = L.kojo = { D, t: 0, says: null, booms: [], drive: null, boss: null, bolts: [], base: null };
      S.presses = D.presses.map(([x, off]) => ({ x: x * TILE, off, y: UPY, st: "up" }));
      S.lanes = D.lanes.map((q) => ({ ...q, t: 0, car: null }));
      S.hooks = []; if (D.hang) { const h = D.hang, len = (h.x1 - h.x0) * TILE, n = Math.round(len / 84); for (let k = 0; k < n; k++) { const lf = { x: 0, y: h.y, w: 48, h: 8, x0: 0, y0: h.y, axis: "kojo", range: 1, speed: 1, t: 0, dx: 0, dy: 0, art: null, u: k * len / n, len, k }; L.lifts.push(lf); S.hooks.push(lf); move(lf, 0); } }
      S.remotes = D.remotes.map((r) => { const done = cp > r.wall; if (done) { clearCol(r.x0 - 1); clearCol(r.wall); } return { ...r, done }; });
    }
    function move(lf, dt) { const h = env.L.kojo.D.hang; lf.u += 34 * dt; let wrap = false; if (lf.u > lf.len) { lf.u -= lf.len; wrap = true; if (env.player && env.player.onLift === lf) env.player.onLift = null; } const x = h.x0 * TILE - 24 + lf.u, y = h.y + Math.sin(env.L.kojo.t * 2 + lf.k * 2) * 2; lf.dx = wrap ? 0 : x - lf.x; lf.dy = wrap ? 0 : y - lf.y; lf.x = x; lf.y = y; }

    // ---------------------------------------------------------------- リモコン (updatePlayer の かわり。true = うんてん中)
    function ride(dt) {
      const L = env.L, S = L.kojo, p = env.player; if (!S) return false; const q = S.drive;
      if (!q) { const r = S.remotes.find((v) => !v.done && p.onGround && Math.abs(p.x + 9 - (v.at * TILE + 8)) < 9); if (!r || S.lock > 0) return false; S.drive = { r, st: "in", t: 0, c: null, hold: 0 }; p.vx = 0; p.x = r.at * TILE - 1; Snd.play("powerup"); say("リモコンを とったポ!  ← → で うんてん、A で ジャンプ!", 4); return true; }
      q.t += dt; p.vx = 0; p.vy = 0; p.facing = 1; const spawn = () => { q.c = { x: (q.r.x0 + 1.6) * TILE, y: FL, vx: 0, vy: 0, g: true, dir: 1, t: 0 }; q.st = "go"; q.t = 0; };
      if (q.st === "in") { if (q.t > 0.8) spawn(); return true; } if (q.st === "lost") { if (q.t > 1) spawn(); return true; }
      if (q.st === "win") { if (q.t > 1.5) { S.drive = null; q.r.done = true; clearCol(q.r.x0 - 1); Snd.play("pipe"); L.shake = 0.3; say("シャッターが あいたポ!", 2.6); } return true; }
      if (Input.pressed("down")) { q.hold = 0; S.drive = null; S.lock = 1.2; p.x -= 14; return true; } // ↓ で やめる
      const c = q.c, h = (Input.held("right") ? 1 : 0) - (Input.held("left") ? 1 : 0), top = Input.held("run") ? 185 : 140; c.t += dt; if (h) c.dir = h; c.vx += (h * top - c.vx) * Math.min(1, dt * (h ? 3.2 : 5)); if (c.g && Input.pressed("jump")) { c.vy = -330; c.g = false; Snd.play("jump"); } if (!Input.held("jump") && c.vy < -140) c.vy = -140;
      const nx = c.x + c.vx * dt, f = nx + Math.sign(c.vx) * 21; let wall = false; for (const y of [c.y - 3, c.y - 17]) if (solid(f, y)) wall = true;
      if (wall) { if (Math.floor(f / TILE) === q.r.wall) { q.st = "win"; q.t = 0; boom(q.r.wall * TILE, c.y - 14); boom(q.r.wall * TILE + 6, c.y - 44); Snd.play("dokkan"); L.shake = 0.7; clearCol(q.r.wall); fn.addScore(1000, c.x, c.y - 50); say("だいせいこう! テスト クリアだポ!", 2); return true; } c.vx *= -0.35; if (Math.abs(c.vx) > 20) Snd.play("bump"); } else c.x = nx;
      c.vy = Math.min(420, c.vy + 1000 * dt); const ny = c.y + c.vy * dt, ft = [-16, 0, 16].some((d) => solid(c.x + d, ny)); if (c.vy >= 0 && ft && ny < H) { c.y = Math.floor(ny / TILE) * TILE; c.vy = 0; c.g = true; } else { c.y = ny; c.g = false; }
      const lose = (s) => { boom(c.x, Math.min(c.y, H - 8) - 12); q.st = "lost"; q.t = 0; say(s, 1.6); };
      if (c.y > H + 10) lose("おちちゃった! つぎの 車を よぶポ!"); for (const v of S.presses) if (v.y > c.y - 22 && c.x + 19 > v.x && c.x - 19 < v.x + PW) { lose("ぺっちゃんこ! つぎの 車を よぶポ!"); break; }
      for (const e of L.enemies) if (e.alive && Math.abs(e.x + 7 - c.x) < 26 && Math.abs(e.y + 7 - c.y + 10) < 20) { e.alive = false; Snd.play("kick"); spray(e.x + 7, e.y, 12, ["#2fc0a8", "#a8fff0", "#ffffff"]); fn.addScore(300, e.x, e.y - 10); }
      fn.collectCoins({ x: c.x - 20, y: c.y - 24, w: 40, h: 24 }); return true;
    }
    const camX = () => { const q = env.L.kojo.drive; return (q.st === "in" ? q.r.at * TILE : q.c.x) - 130; };

    // ---------------------------------------------------------------- うごき
    function update(dt) {
      const L = env.L, S = L.kojo, D = S.D, p = env.player; S.t += dt; S.lock = Math.max(0, (S.lock || 0) - dt); if (S.says && (S.says.t -= dt) <= 0) S.says = null; for (const b of S.booms) b.t += dt; S.booms = S.booms.filter((b) => b.t < 0.4);
      // ---- プレス機
      for (const v of S.presses) {
        const u = (S.t + v.off) % CYC, old = v.st; let y = UPY, st = "up"; if (u > CYC - 0.9) st = "warn"; if (u < 0.12) { st = "slam"; y = UPY + (FL - UPY) * u / 0.12; } else if (u < 0.8) { st = "down"; y = FL; } else if (u < 1.8) { st = "rise"; y = FL - (FL - UPY) * (u - 0.8); } v.y = y; v.st = st;
        if (st !== old && near(v.x + 22)) { if (st === "warn") Snd.play("tick"); if (st === "slam") Snd.play("kingStomp"); if (st === "slam") { L.shake = 0.15; spray(v.x + 22, FL - 2, 8, ["#c8ccd8", "#8a8ca0"], 60, 260); } }
        if (env.game.mode !== "play" || !hit(p, v.x + 2, -200, PW - 4, y + 200)) continue; const cx = p.x + 9, push = () => { const l = cx < v.x + PW / 2, nx = l ? v.x + 2 - p.w : v.x + PW - 2; if (!solid(nx + (l ? 0 : p.w), p.y + 10)) p.x = nx; };
        if ((st === "slam" || (st === "down" && u < 0.2)) && cx > v.x + 1 && cx < v.x + PW - 1) { fn.hurt(false); if (env.game.mode === "play") push(); } else push();
      }
      if (env.game.mode !== "play") return; const cx = p.x + 9, foot = p.y + p.h, driving = !!S.drive;
      // ---- ベルトコンベア
      if (p.onGround && !driving && Math.abs(foot - FL) < 2) { const b = D.belts.find(([a, z]) => cx > a * TILE && cx < (z + 1) * TILE); if (b) { const nx = p.x + b[2] * dt; if (!solid(b[2] > 0 ? nx + p.w : nx, foot - 4) && !solid(b[2] > 0 ? nx + p.w : nx, p.y + 3)) p.x = nx; } }
      // ---- ハンガーの 車。上で ジャンプしても おいていかれない
      if (p.onLift && p.onLift.axis === "kojo") S.base = p.onLift; else if (p.onGround) S.base = null; else if (S.base && Math.abs(S.base.dx) < 9 && !solid(p.x + p.w + S.base.dx, p.y + 4) && !solid(p.x + p.w + S.base.dx, foot - 3)) p.x += S.base.dx;
      // ---- テストコース
      for (const q of S.lanes) {
        if (cx < (q.x0 - 9) * TILE || cx > (q.wall + 4) * TILE) { q.t = 0; q.car = null; q.n = 0; continue; } const o = q.t; q.t += dt; if (!q.car) { for (const k of [0.5, 1.2, 1.9]) if (o < k && q.t >= k) Snd.play("tick"); if (q.t > 2.6 && Math.abs(cx - q.x0 * TILE + 20) < 60 && foot > FL - 30) q.t = 2.6; else if (q.t > 2.6) { q.car = { x: q.x0 * TILE - 20, v: 60, t: 0 }; Snd.play("honk"); } continue; }
        const c = q.car; c.t += dt; c.v = Math.min(215, c.v + 190 * dt); c.x += c.v * dt; if (c.x + 22 >= q.wall * TILE) { boom(q.wall * TILE - 14, FL - 14); q.car = null; q.t = -0.6; if (Math.abs(cx - q.wall * TILE + 14) < 34 && foot > FL - 24) fn.hurt(false); } else if (hit(p, c.x - 18, FL - 19, 36, 18)) { boom(c.x, FL - 14); q.car = null; q.t = -0.6; fn.hurt(false); }
      }
      // ---- でんき ゆか
      for (const r of S.remotes) if (!r.done && !(S.drive && S.drive.st === "win")) for (const [a, z] of r.elec) if (!driving && cx > a * TILE && cx < (z + 1) * TILE && foot > FL - 6) fn.hurt(true);
      if (D.boss) boss(S, dt, p);
      for (const b of S.bolts) { b.t += dt; if (b.t < 1.1) continue; b.vy += 500 * dt; b.y += b.vy * dt; if (b.y > FL - 6 || solid(b.x, b.y + 7)) { b.dead = true; spray(b.x, b.y + 2, 5, ["#c8ccd8", "#ffe14a"], 90, 120); if (near(b.x)) Snd.play("bump"); } else if (hit(p, b.x - 6, b.y - 6, 12, 12)) { b.dead = true; fn.hurt(false); } } S.bolts = S.bolts.filter((b) => !b.dead);
    }

    // ---------------------------------------------------------------- ボス ビッグクラッシャー
    function boss(S, dt, p) {
      const L = env.L, d = S.D.boss, x0 = d.x0 * TILE, x1 = d.gate * TILE, lo = x0 + 2, hi = x1 - BW - 2; let B = S.boss; const cx = p.x + 9, foot = p.y + p.h;
      if (!B) { if (p.x < x0 + 40 || !p.onGround) return; B = S.boss = { x: hi, y: -70, vy: 0, dir: -1, hp: 3, st: "drop", t: 0, roll: 0, dash: 0, n: 0 }; L.bossLock = x0; Snd.stopMusic(); Snd.playMusic("boss"); }
      const go = (st) => { B.st = st; B.t = 0; }; if (B.st === "gone") return; B.t += dt; if (p.x < x0 + 2) p.x = x0 + 2; if (B.st !== "open" && p.x + p.w > x1 - 1) p.x = x1 - p.w - 1;
      const at = { x: B.x + 20, w: 60, y: B.y, h: BH };
      if (B.st === "drop") { B.vy += 700 * dt; B.y += B.vy * dt; if (B.y >= FL - BH) { B.y = FL - BH; go("talk"); Snd.play("kingLand"); L.shake = 0.6; spray(B.x + 50, FL - 4, 24, ["#c8ccd8", "#ffffff"], 120, 320); fn.bossTalk("kojoBig", at, () => { go("rev"); Snd.play("powerup"); say("つっこんで くるポ! 上の 足場へ にげろ!", 4); }); } }
      else if (B.st === "rev") { if (Math.floor(B.t * 9) !== Math.floor((B.t - dt) * 9)) { Snd.play("tick"); spray(B.x + (B.dir > 0 ? 6 : BW - 6), FL - 4, 3, ["#c8ccd8", "#8a8ca0"], 60, 80); } if (B.t > (B.n ? 0.55 : [0, 0.9, 1.05, 1.3][B.hp])) { go("dash"); B.v = 60; Snd.play("honk"); } }
      else if (B.st === "dash") { B.v = Math.min([0, 330, 300, 255][B.hp], B.v + 420 * dt); B.x += B.dir * B.v * dt; B.roll += B.dir * B.v * dt; const end = B.dir < 0 ? B.x <= lo : B.x >= hi;
        if (end) { B.x = B.dir < 0 ? lo : hi; L.shake = 0.6; Snd.play("dokkan"); spray(B.dir < 0 ? lo : hi + BW, FL - 24, 26, FIRE); if (B.hp < 3) for (let k = 0; k < 4 - B.hp; k++) S.bolts.push({ x: x0 + 100 + ((k * 71 + Math.random() * 50) % (x1 - x0 - 190)), y: 34, vy: 0, t: -k * 0.35 }); if (B.hp === 1 && !B.n) { B.n = 1; B.dir *= -1; go("rev"); } else { B.n = 0; go("dizzy"); if (!B.told) { B.told = true; say("いまだ! 屋根の 赤い ボタンを ふむポ!", 3.4); } } } }
      else if (B.st === "dizzy") { if (B.t > 4.6) { B.dir *= -1; go("rev"); } }
      else if (B.st === "hit") { if (B.t > 1) { if (B.hp > 0) { B.dir = B.x > (lo + hi) / 2 ? -1 : 1; go("rev"); } else { go("talk2"); fn.bossTalk("kojoBigEnd", at, () => go("end")); } } }
      else if (B.st === "end") { if (Math.floor(B.t * 6) !== Math.floor((B.t - dt) * 6)) boom(B.x + Math.random() * BW, B.y + Math.random() * 40); if (B.t > 1.6) { go("open"); for (let k = 0; k < 5; k++) boom(B.x + k * 24, B.y + 20 + (k % 2) * 16); Snd.play("dokkan"); L.shake = 0.8; clearCol(d.gate); L.bossLock = null; Snd.stopMusic(); Snd.playMusic("kojo"); Snd.play("clear"); fn.addScore(5000, B.x + 50, B.y); say("こうじょうを 止めたポ!!", 3); } }
      if (B.st === "open") return;
      if (hit(p, B.x + 4, B.y + 3, BW - 8, BH - 3) && B.st !== "drop") { const top = p.vy > 20 && foot - B.y < 20;
        if (top && B.st === "dizzy") { p.y = B.y - p.h; p.vy = -340; p.jumping = true; B.hp--; Snd.play("kingStomp"); L.shake = 0.4; spray(B.x + 50, B.y, 24, FIRE); fn.addScore(1000, cx, B.y - 20); go("hit"); }
        else if (top) { p.y = B.y - p.h; p.vy = -330; p.jumping = true; if (B.st !== "hit") Snd.play("bump"); if (B.st === "dash" || B.st === "rev") say("まだ カチカチだポ!", 1.2); }
        else if (B.st === "dash") fn.hurt(false); else { const l = cx < B.x + BW / 2, nx = l ? B.x + 4 - p.w : B.x + BW - 4; if (nx > x0 && nx + p.w < x1) p.x = nx; else { p.y = B.y - p.h; p.vy = -200; } } }
    }

    // ---------------------------------------------------------------- え
    const markC = {}, target = (x, y, r) => { let c = markC[r]; if (!c) { c = markC[r] = document.createElement("canvas"); c.width = c.height = r * 2 + 1; const g = c.getContext("2d"); for (let d = -r; d <= r; d++) for (let e = -r; e <= r; e++) { const k = e * e + d * d; if (k > (r + 0.4) ** 2) continue; g.fillStyle = k > (r - 1.2) ** 2 ? "#16121e" : (e < 0) === (d < 0) ? "#ffd21a" : "#16121e"; g.fillRect(e + r, d + r, 1, 1); } } ctx.drawImage(c, Math.round(x - r), Math.round(y - r)); };
    const stripes = (x, y, w, h, off = 0) => { x = Math.round(x); R(x, y, w, h, "#ffc82a"); for (let r = 0; r < h; r++) for (let q = -((r + off) % 12); q < w; q += 12) { const a = Math.max(0, q), b = Math.min(w, q + 6); if (b > a) R(x + a, y + h - 1 - r, b - a, 1, "#241c30"); } };
    function gear(x, y, r, a, c, d) { for (let k = 0; k < 10; k++) { const q = a + k * Math.PI / 5; ell(x + Math.cos(q) * r, y + Math.sin(q) * r, 5, 5, c); } ell(x, y, r, r, c); ell(x, y, r * 0.62, r * 0.62, d); for (let k = 0; k < 4; k++) for (let q = 0; q < r * 0.7; q += 2) R(x + Math.cos(a + k * Math.PI / 2) * q - 2, y + Math.sin(a + k * Math.PI / 2) * q - 2, 5, 5, c); ell(x, y, 5, 5, d); }
    function back() { // こうじょうの 中 (画面の 座標)
      const S = env.L.kojo, cam = Math.round(env.L.cam), t = S.t; for (let y = 0; y < H; y += 16) R(0, y, W, 16, ["#26304a", "#2a3650", "#2e3c58", "#324260", "#364868"][Math.min(4, y >> 5)]);
      const p1 = cam * 0.2; for (let k = Math.floor(p1 / 190) - 1; k < (p1 + W) / 190 + 1; k++) { const x = k * 190 - p1; R(x + 14, 26, 96, 54, "#1a2238"); for (let q = 0; q < 4; q++) { R(x + 18 + q * 23, 30, 20, 46, "#ff9a5a"); R(x + 18 + q * 23, 30, 20, 20, "#ffc07a"); R(x + 18 + q * 23, 52, 20, 2, "#1a2238"); } gear(x + 150, 92, 28, t * 0.5 * (k % 2 ? 1 : -1), "#3e5070", "#2e3c58"); gear(x + 108, 118, 16, -t * 0.9 * (k % 2 ? 1 : -1), "#465a7c", "#2e3c58"); }
      const p2 = cam * 0.45; for (let k = Math.floor(p2 / 150) - 1; k < (p2 + W) / 150 + 1; k++) { const x = k * 150 - p2; R(x, 0, 12, H, "#1e2840"); R(x + 2, 0, 3, H, "#4a5e82"); R(x - 4, 150, 20, 6, "#1e2840"); const a = Math.sin(t * 1.6 + k) * 14, hx = x + 70 + a, hy = 128 + Math.cos(t * 1.6 + k) * 5; // ロボットの うで
        R(x + 56, 158, 28, 34, "#1e2840"); R(x + 58, 160, 24, 3, "#5a7098"); for (let q = 0; q <= 10; q++) { R(x + 66 + (a * 0.4) * q / 10, 158 - q * 3.6, 8, 5, "#e07a2a"); R(x + 66 + a * 0.4 + (hx + 22 - x - 66 - a * 0.4) * q / 10, 122 + (hy - 122) * q / 10, 6, 5, "#c8641a"); } R(hx + 20, hy, 9, 10, "#1e2840"); if (Math.sin(t * 7 + k * 2) > 0.3) for (let q = 0; q < 5; q++) R(hx + 24 + rnd(16), hy + 12 + rnd(12), 2, 2, q % 2 ? "#ffe14a" : "#ffffff"); }
      R(0, 14, W, 5, "#1a2238"); R(0, 14, W, 1, "#5a7098"); for (let k = 0; k < 5; k++) { const x = ((k * 104 + t * 16 - cam * 0.6) % 520 + 520) % 520 - 60; R(x + 20, 18, 2, 14, "#1a2238"); R(x, 32, 44, 9, "#54698e"); R(x + 9, 26, 24, 7, "#54698e"); R(x + 12, 28, 8, 5, "#26304a"); R(x + 22, 28, 8, 5, "#26304a"); ell(x + 10, 41, 4, 4, "#26304a"); ell(x + 34, 41, 4, 4, "#26304a"); } // 天井を ながれる 作りかけの 車
    }
    function pressDraw(v, cam) { const x = Math.round(v.x - cam), y = Math.round(v.y), hot = v.st === "warn" || v.st === "slam", sh = v.st === "warn" ? Math.round(rnd(3)) : 0; if (x < -60 || x > W + 10) return; ctx.globalAlpha = 0.3; R(x + 2, FL - 3, PW - 4, 3, hot ? "#ff3a3a" : "#000000"); ctx.globalAlpha = 1;
      R(x + 14, 0, 16, y - 24, O); R(x + 16, 0, 12, y - 24, "#9aa4bc"); R(x + 17, 0, 3, y - 24, "#e4e8f4"); for (let q = (y % 12) - 12; q < y - 26; q += 12) if (q > 0) R(x + 16, q, 12, 2, "#5a6480"); R(x - 3 + sh, y - 30, PW + 6, 30, O); R(x - 2 + sh, y - 29, PW + 4, 18, "#c83a3a"); R(x - 2 + sh, y - 29, PW + 4, 3, "#ff8a7a"); R(x - 2 + sh, y - 14, PW + 4, 3, "#8a1e2a"); stripes(x - 2 + sh, y - 10, PW + 4, 9); ell(x + 22 + sh, y - 20, 5, 5, O); ell(x + 22 + sh, y - 20, 4, 4, hot && Math.floor(env.L.kojo.t * 14) % 2 ? "#ffe14a" : hot ? "#ff3a3a" : "#5aff8a"); R(x - 6, 0, PW + 12, 12, O); R(x - 5, 0, PW + 10, 10, "#4a5474"); R(x - 5, 7, PW + 10, 2, "#7a86a8"); }
    function bigCar(x, y, o = {}) { // ビッグクラッシャー (右むき)。x, y = 左上
      ctx.save(); ctx.translate(Math.round(x), Math.round(y)); if (o.dir < 0) { ctx.translate(BW, 0); ctx.scale(-1, 1); } const t = o.t || 0, dz = o.st === "dizzy", mad = o.st === "dash" || o.st === "rev", dmg = 3 - (o.hp === undefined ? 3 : o.hp);
      for (const [a, k] of [[16, 0], [26, 1]]) { const w = dz ? 6 : Math.round(Math.sin(t * 9 + k) * 2), on = Math.floor(t * (mad ? 14 : 3) + k) % 2; if (k < dmg) { R(a, -3, 3, 8, O); R(a + 1, -2, 1, 6, "#d8dce8"); continue; } for (let q = 0; q < 20; q++) R(a + w * q / 20 - 1, 4 - q, 3, 1, O); for (let q = 0; q < 20; q++) R(a + w * q / 20, 4 - q, 1, 1, "#d8dce8"); ell(a + w, -17, 3, 3, O); ell(a + w, -17, 2, 2, on ? "#ff3a3a" : "#8a1a24"); }
      R(12, 0, 66, 22, O); R(13, 1, 64, 21, "#5a5c74"); R(13, 1, 64, 2, "#9a9cb8"); R(18, 5, 30, 12, O); for (let k = 0; k < 4; k++) R(20 + k * 7, 7, 5, 8, "#3a3c54"); // はしら
      if (dz) { R(36, -7 - Math.floor(t * 6) % 2, 24, 8, O); R(37, -6 - Math.floor(t * 6) % 2, 22, 6, Math.floor(t * 8) % 2 ? "#ff3a3a" : "#ff8a7a"); R(39, -6 - Math.floor(t * 6) % 2, 16, 1, "#ffd0c8"); } else { R(38, -2, 20, 3, O); R(39, -1, 18, 2, "#8a1a24"); }
      R(0, 18, 100, 22, O); R(1, 19, 98, 20, "#e4e6f0"); R(1, 19, 98, 2, "#ffffff"); R(1, 34, 98, 5, "#9a9cb4"); R(1, 29, 98, 3, "#ff5a3a"); R(92, 17, 8, 24, O); stripes(93, 18, 6, 22); R(0, 23, 5, 10, O); R(1, 24, 3, 8, "#8a8ca0"); if (mad && Math.floor(t * 12) % 2) { R(-9, 25, 9, 6, "#ffe14a"); R(-15, 26, 7, 4, "#ff7a2a"); }
      ell(66, 11, 11, 9, O); ell(66, 11, 10, 8, "#2a0a14"); if (dz) for (let k = 0; k < 14; k++) { const a = k * 0.7 + t * 6; R(66 + Math.cos(a) * k * 0.5, 11 + Math.sin(a) * k * 0.5, 2, 2, "#ff8a8a"); } else { const k = o.st === "rev" ? rnd(3) : 0; ell(68 + k, 11, 6, 6, "#c81a2a"); ell(69 + k, 11, 3, 3, "#ff5a4a"); R(70 + k, 8, 2, 2, "#ffffff"); } if (!dz) { for (let q = 0; q < 14; q++) R(57 + q, 0 + q * 0.4, 1, 3, O); } // 赤い カメラの 目
      target(47, 28, 10); ctx.save(); if (o.dir < 0) { ctx.translate(40, 0); ctx.scale(-1, 1); } A.drawText(ctx, "KRAIN", 20, 22, "#4a4c64", { align: "center" }); ctx.restore(); for (let k = 0; k < dmg; k++) { const a = 62 + k * 15; for (let q = 0; q < 7; q++) R(a + (q % 3), 21 + q, 2, 1, O); R(a + 3, 24, 5, 1, O); }
      for (const a of [20, 78]) { ell(a, 38, 9, 8, O); ell(a, 38, 5, 5, "#c8ccd8"); const q = (o.roll || 0) * 0.12; R(a + Math.cos(q) * 3 - 1, 38 + Math.sin(q) * 3 - 1, 3, 3, "#4a4c64"); R(a - Math.cos(q) * 3 - 1, 38 - Math.sin(q) * 3 - 1, 3, 3, "#4a4c64"); } ctx.restore();
      if (dz) for (let k = 0; k < 4; k++) { const a = t * 4 + k * Math.PI / 2; A.drawText(ctx, "*", x + 50 + Math.cos(a) * 34, y - 20 + Math.sin(a) * 5, "#ffe14a", { align: "center", outline: O }); }
    }
    function remoteArt(x, y, t) { R(x - 7, y - 9, 14, 11, O); R(x - 6, y - 8, 12, 9, "#ff69b4"); R(x - 6, y - 8, 12, 2, "#ffc0dc"); R(x - 5, y - 4, 5, 1, O); R(x - 3, y - 6, 1, 5, O); ell(x + 3, y - 4, 1, 1, "#ffe14a"); R(x + 4, y - 18, 1, 9, "#d8dce8"); R(x + 3, y - 20, 3, 3, Math.floor(t * 6) % 2 ? "#ff3a3a" : "#8a1a24"); }

    function draw() {
      const L = env.L, S = L.kojo, D = S.D, cam = Math.round(L.cam), t = S.t, on = (a, b) => b - cam > -20 && a - cam < W + 20;
      for (const [a, z, v] of D.belts) { const x0 = a * TILE, x1 = (z + 1) * TILE; if (!on(x0, x1)) continue; const X = x0 - cam, w = x1 - x0; R(X, FL - 1, w, 15, O); R(X + 1, FL, w - 2, 4, "#3a3c54"); R(X + 1, FL + 9, w - 2, 4, "#3a3c54"); for (let q = 0; q < w; q += 14) { const k = ((q + t * v) % w + w) % w; if (k < w - 8) for (let d = 0; d < 3; d++) R(X + k + (v > 0 ? d : 3 - d) * 1 + 2, FL + d, 4, 1, "#ffc82a"); } for (let q = 8; q < w; q += 16) { ell(X + q, FL + 6, 4, 4, "#8a8ca4"); const k = t * v * 0.2; R(X + q + Math.cos(k) * 2, FL + 6 + Math.sin(k) * 2, 2, 2, O); } }
      for (const q of S.lanes) { const X = q.wall * TILE - cam, x = q.x0 * TILE - cam; if (on(q.x0 * TILE - 60, q.wall * TILE + 40)) { stripes(X - 6, FL - 62, 6, 62); R(X - 7, FL - 63, 1, 63, O); for (let k = 0; k < 3; k++) target(X + 16, FL - 52 + k * 20, 9); for (let k = q.x0 * TILE; k < q.wall * TILE - 20; k += 36) R(k - cam, FL + 1, 18, 2, "#ffe14a");
          R(x - 44, FL - 42, 42, 42, O); R(x - 43, FL - 41, 40, 9, "#ffc82a"); A.drawText(ctx, "TEST", x - 23, FL - 40, O, { align: "center" }); R(x - 39, FL - 30, 34, 30, "#14121e"); R(x - 4, FL - 84, 14, 38, O); [0.5, 1.2, 1.9].forEach((k, i) => ell(x + 3, FL - 77 + i * 12, 4, 4, q.car ? "#5aff8a" : q.t > k ? "#ff3a3a" : "#3a3450")); if (q.car) { fn.car(q.car.x - cam, FL - 1, 0, 1, { hot: true }); } else if (q.t > 0.4) { ctx.save(); ctx.beginPath(); ctx.rect(x - 39, FL - 30, 34, 30); ctx.clip(); fn.car(x - 26, FL - 1, 0, 1, { hot: q.t > 1.2 }); ctx.restore(); } } }
      for (const lf of S.hooks) { const x = lf.x - cam, y = Math.round(lf.y); if (x < -60 || x > W + 10) continue; const h = D.hang; if (lf.x < h.x0 * TILE - 40 || lf.x > h.x1 * TILE) continue; for (const k of [10, 38]) { R(x + k - 1, 14, 3, y - 12, O); R(x + k, 14, 1, y - 12, "#c8ccd8"); } const c = [["#ff69b4", "#ffc0dc"], ["#4ab8e8", "#b8ecff"], ["#ffc82a", "#fff0a0"], ["#6ad87a", "#c8ffd0"]][lf.k % 4]; R(x - 1, y - 1, 50, 9, O); R(x, y, 48, 7, c[0]); R(x, y, 48, 2, c[1]); R(x + 3, y + 8, 42, 9, O); R(x + 4, y + 8, 40, 8, c[0]); ell(x + 11, y + 16, 5, 4, O); ell(x + 37, y + 16, 5, 4, O); R(x + 20, y + 10, 9, 3, "#ffffff"); }
      for (const r of S.remotes) {
        const x = (r.x0 - 1) * TILE - cam, off = r.done || (S.drive && S.drive.r === r && S.drive.st === "win"); if (!r.done && x > -20 && x < W + 10) { R(x, 0, 16, FL, O); for (let y = 2; y < FL; y += 8) { R(x + 1, y, 14, 6, "#8a94b0"); R(x + 1, y, 14, 1, "#d0d8ec"); } stripes(x + 1, FL - 9, 14, 8); }
        for (const [a, z] of r.elec) { const X = a * TILE - cam, w = (z - a + 1) * TILE; if (X > W || X + w < 0) continue; R(X, FL - 2, w, 6, O); R(X, FL - 1, w, 4, off ? "#4a4c64" : "#ffe14a"); for (let q = 0; q < w; q += 8) R(X + q, FL - 1, 4, 4, off ? "#2a2c40" : "#241c30"); if (!off) for (let q = 0; q < w - 6; q += 6) { const k = Math.floor(t * 16 + q) % 5; R(X + q + k, FL - 6 - (q * 7 + Math.floor(t * 12) * 5) % 13, 2, 5, k % 2 ? "#8ae8ff" : "#ffffff"); } }
        const w = r.wall * TILE - cam; if (!off && w > -20 && w < W + 20) { for (let y = 0; y < FL; y += 16) { R(w, y, 16, 16, O); R(w + 1, y + 1, 14, 14, "#a8785a"); R(w + 1, y + 1, 14, 2, "#d8a888"); for (let q = 0; q < 9; q++) R(w + 4 + (q * 5) % 7, y + 3 + q, 2, 1, "#5a3428"); } target(w + 8, FL - 18, 13); A.drawText(ctx, "HIT!", w + 8, FL - 46 + Math.sin(t * 5) * 2, "#ffe14a", { align: "center", outline: O }); }
        const cx = r.at * TILE + 8 - cam, held = S.drive && S.drive.r === r; if (cx > -30 && cx < W + 30) { R(cx - 13, FL - 14, 26, 14, O); R(cx - 12, FL - 13, 24, 13, "#5a6484"); R(cx - 12, FL - 13, 24, 2, "#a8b4d0"); stripes(cx - 12, FL - 5, 24, 4); if (!held && !r.done) { const y = FL - 24 + Math.sin(t * 4) * 2; ctx.globalAlpha = 0.3; ell(cx, y - 4, 15, 15, "#ffe14a"); ctx.globalAlpha = 1; remoteArt(cx, y, t); A.drawText(ctx, "GET!", cx, y - 34, "#ffe14a", { align: "center", outline: O }); } } }
      const q = S.drive; if (q) { remoteArt(env.player.x + 22 - cam, env.player.y + 22, t); if (q.c && q.st === "go") { fn.car(q.c.x - cam, q.c.y - 1, q.c.g ? 0 : q.c.vy * 0.0008 * q.c.dir, 1, {}); ctx.globalAlpha = 0.9; R(q.c.x - cam - 3, q.c.y - 52 + Math.sin(t * 6) * 2, 7, 3, "#ff69b4"); R(q.c.x - cam - 1, q.c.y - 49 + Math.sin(t * 6) * 2, 3, 3, "#ff69b4"); ctx.globalAlpha = 1; } }
      for (const v of S.presses) pressDraw(v, cam);
      const B = S.boss; if (D.boss) { const x = D.boss.gate * TILE - cam; if (!(B && (B.st === "open" || B.st === "gone")) && x > -20 && x < W + 10) { R(x, 0, 16, FL, O); for (let y = 0; y < FL; y += 12) { R(x + 1, y + 1, 14, 10, "#8a94b0"); R(x + 1, y + 1, 14, 2, "#d0d8ec"); } } if (B && B.st !== "open" && B.st !== "gone") bigCar(B.x - cam + (B.st === "rev" || B.st === "end" ? rnd(3) : 0), B.y, { dir: B.dir, st: B.st === "talk2" || B.st === "end" ? "dizzy" : B.st, t, hp: B.hp, roll: B.roll }); }
      for (const b of S.bolts) { if (b.t < 0) continue; const x = b.x - cam; if (b.t < 1.1) { let e = 40; while (e < FL && !solid(b.x, e)) e += 8; if (Math.floor(b.t * 10) % 2) for (let q = 44; q < e; q += 9) R(x - 1, q, 2, 4, "#ff5a5a"); ell(x, e - 1, 9 - b.t * 3, 2, "#ff3a3a"); } const y = b.y + (b.t < 1.1 ? rnd(2) : 0); R(x - 6, y - 6, 12, 6, O); R(x - 5, y - 5, 10, 4, "#c8ccd8"); R(x - 3, y, 6, 8, O); R(x - 2, y, 4, 7, "#8a8ca4"); }
      for (const b of S.booms) { const r = 8 + b.t * 80; ctx.globalAlpha = 1 - b.t / 0.4; ell(b.x - cam, b.y, r, r, "#ff8a2a"); ell(b.x - cam, b.y, r * 0.65, r * 0.65, "#ffe14a"); ell(b.x - cam, b.y, r * 0.3, r * 0.3, "#ffffff"); ctx.globalAlpha = 1; }
    }
    function hud() {
      const S = env.L.kojo, B = S.boss; if (B && B.hp > 0 && B.st !== "talk" && B.st !== "drop") for (let k = 0; k < 3; k++) { const x = W / 2 - 24 + k * 24; if (k < B.hp) target(x, 42, 8); else { ell(x, 42, 8, 8, "#3a3450"); } }
      if (S.drive && S.drive.st === "go") A.drawText(ctx, "REMOTE", W / 2, 34, Math.floor(S.t * 4) % 2 ? "#ff69b4" : "#ffe14a", { align: "center", outline: O });
      if (S.says) { ctx.globalAlpha = 0.72; R(0, H - 27, W, 22, "#1a1030"); ctx.globalAlpha = 1; fn.say(S.says.s, W / 2, H - 22); }
    }
    return { init, move, ride, camX, update, back, draw, hud, bigCar, pressDraw };
  }
  window.PopoKojo = { create };
})();
