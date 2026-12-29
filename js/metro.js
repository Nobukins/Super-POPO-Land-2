// 8-2 まっくら 地下鉄を 走れ! (湊の えらんだ 案 b)
//   本物の 電車が ポポを のせて 走る (リフトの なかま)。やねの 上で 低い 信号は しゃがむ、はしらは ジャンプ。ぶつかると うしろへ はねる
//   のりつぎ: 右へ 行く 電車と 左へ 行く 電車が どんどん 来る / 停電: 光るのは ポポの 目と スパークと 非常灯。ブレーカーに さわると しばらく つく
//   さいごは うしろから あばれ電車。かべの ターゲットマークに ドカーン! / つかまっている 街の ポポ 5人を たすける
// levels.js で b.metro = { train, lines, dark, breakers, sparks, cages, run, exit } (マス)
(() => {
  "use strict";
  const TILE = 16, RAIL = 213, CLEAR = 141;
  const PALS = [{ 0: "#7ac8ff", 2: "#3a78c8" }, { 0: "#ffd24a", 2: "#c8882a" }, { 0: "#8ae06a", 2: "#3a9a4a" }, { 0: "#ffa05a", 2: "#c85a2a" }, { 0: "#c89aff", 2: "#7a4ac8" }];
  const WORDS = ["たすかったポ!", "ありがとうポ!", "こわかったポ〜", "まっくらだったポ!", "おうちに 帰れるポ!"];
  function create(env) {
    const { ctx, W, H, A, Snd, fn } = env, O = A.OUTLINE;
    const R = (x, y, w, h, c) => { ctx.fillStyle = c; ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); };
    const ell = (x, y, rx, ry, c) => { for (let d = -Math.floor(ry); d <= ry; d++) { const q = Math.round(rx * Math.sqrt(Math.max(0, 1 - (d / (ry + 0.5)) ** 2))); R(x - q, y + d, q * 2 + 1, 1, c); } };
    const rnd = (n) => (Math.random() - 0.5) * n, hit = (p, x, y, w, h) => p.x < x + w && p.x + p.w > x && p.y < y + h && p.y + p.h > y;
    const spray = (x, y, n, cols, up = 140) => { for (let k = 0; k < n; k++) env.L.particles.push({ x: x + rnd(16), y: y + rnd(10), vx: rnd(190), vy: -up * (0.3 + Math.random()), g: 420, t: 0, life: 0.6, color: cols[k % cols.length], size: 3 }); };
    const wall = (x, y) => fn.isSolid(fn.tileAt(Math.floor(x / TILE), Math.floor(y / TILE)));
    let freed = new Set();

    function init(lv) {
      const L = env.L, D = lv.metro; L.metro = null; if (!D) return; if (!env.game.checkpoint) freed = new Set();
      const cp = env.game.checkpoint || 0, S = L.metro = { D, t: 0, base: null, bonk: 0, says: null, lit: 0, k: 0, said: {}, boom: null, run: null, trains: [], shake: 0 };
      const lift = (o) => { const lf = { x: 0, y: 0, w: 0, h: 8, x0: 0, y0: 0, axis: "metro", range: 1, speed: 1, t: 0, dx: 0, dy: 0, art: null, ...o }; L.lifts.push(lf); return lf; };
      const T = D.train, past = cp > T.x + T.w; S.train = { x: (past ? T.to : T.x) * TILE, w: T.w * TILE, y: T.y * TILE, v: 0, st: past ? "end" : "wait", wait: 0, col: "#ff5ab0", lo: -1e9, hi: 1e9 }; S.train.lf = lift({ x: S.train.x, y: S.train.y, w: S.train.w, m: S.train }); S.trains.push(S.train);
      S.obs = T.obs.map(([k, x]) => ({ k, x: x * TILE + 8, hit: 0 }));
      for (const q of D.lines) { const span = (q.w + q.gap) * TILE, n = Math.ceil(((q.x1 - q.x0 + q.w) * TILE) / span) + 1; for (let k = 0; k < n; k++) { const m = { x: (q.x0 - q.w) * TILE + k * span, w: q.w * TILE, y: q.y, v: q.v, st: "loop", loop: n * span, lo: q.x0 * TILE, hi: q.x1 * TILE, col: q.col }; m.lf = lift({ y: q.y, m }); S.trains.push(m); place(m, 0); } }
      S.cages = D.cages.map(([x, y], k) => ({ x: x * TILE + 8, y: y * TILE, k, free: freed.has(k), t: 0 }));
      S.breakers = D.breakers.map(([x, y]) => ({ x: x * TILE + 8, y: y * TILE, on: 0 }));
      S.sparks = D.sparks.map(([x0, x1, y, col], k) => ({ x0: x0 * TILE + 8, x1: x1 * TILE + 8, x: x1 * TILE, fy: y * TILE - 9, y: y * TILE - 9, dir: -1, t: k * 0.8, st: "run", col, vy: 0 }));
    }
    function place(m, dx) { const a = Math.max(m.x, m.lo), b = Math.min(m.x + m.w, m.hi), lf = m.lf; lf.dx = dx; lf.dy = 0; lf.x = b > a ? a : -9999; lf.w = Math.max(0, b - a); lf.y = m.y; }
    function move(lf, dt) { // updateLifts から
      const m = lf.m, S = env.L.metro, p = env.player; let dx = 0;
      if (m.st === "wait") { const on = p.onLift === lf && p.x > m.x + 50; m.wait = on ? m.wait + dt : 0; if (m.wait > 0.35) { m.st = "go"; Snd.play("ufo"); say("しゅっぱつ しんこう! 低い 信号は しゃがむポ!", 3); } }
      else if (m.st === "go") { const left = S.D.train.to * TILE - m.x; m.v = Math.min(m.v + 90 * dt, 128, 26 + left * 1.6); dx = Math.min(left, m.v * dt); m.x += dx; if (left < 0.6) { m.x += left; m.st = "end"; m.v = 0; Snd.play("bump"); } }
      else if (m.st === "loop") { dx = m.v * dt; m.x += dx; if (m.v > 0 && m.x > m.hi) m.x -= m.loop; else if (m.v < 0 && m.x + m.w < m.lo) m.x += m.loop; }
      place(m, dx);
    }
    const say = (s, t = 2.6) => { env.L.metro.says = { s, t }; };

    function update(dt) {
      const L = env.L, S = L.metro, D = S.D, p = env.player, cx = p.x + p.w / 2, play = env.game.mode === "play"; S.t += dt; if (S.says && (S.says.t -= dt) <= 0) S.says = null;
      // 電車から ジャンプしても 電車の いきおいが のこる
      if (p.onLift && p.onLift.axis === "metro") S.base = p.onLift; else if (p.onGround) S.base = null;
      else if (S.base && S.base.dx) { const dx = S.base.dx, ex = dx > 0 ? p.x + p.w + dx : p.x + dx; if (!wall(ex, p.y + 2) && !wall(ex, p.y + p.h - 2) && !wall(ex, p.y + p.h / 2)) p.x += dx; }
      S.bonk = Math.max(0, S.bonk - dt);
      for (const o of S.obs) { o.hit = Math.max(0, o.hit - dt); const y = o.k === "low" ? 0 : S.train.y - 22, h = o.k === "low" ? CLEAR : 22; if (S.train.st === "go" && S.bonk <= 0 && hit(p, o.x - 5, y, 10, h)) { S.bonk = 0.55; o.hit = 0.4; p.vx = -190; if (o.k !== "low") p.vy = -150; Snd.play("bump"); L.shake = 0.15; spray(cx, p.y + 6, 7, ["#ffe14a", "#ffffff"]); L.popups.push({ x: cx - 8, y: p.y - 10, text: "GON!", t: 0 }); } }
      if (S.bonk > 0.2 && S.train.st === "go") p.vx = Math.min(p.vx, -120);
      // 街の ポポ
      for (const c of S.cages) { if (c.free) { c.t += dt; continue; } if (hit(p, c.x - 13, c.y - 32, 26, 32)) { c.free = true; freed.add(c.k); c.says = WORDS[c.k]; Snd.play("powerup"); fn.addScore(1000, c.x, c.y - 40); spray(c.x, c.y - 16, 14, ["#c8ccd8", "#ffe14a", "#8a8ca0"]); if (freed.size === S.cages.length) { env.game.lives++; Snd.play("oneup"); say("5人 ぜんぶ たすけたポ! 1UP!", 3); } } }
      // 停電
      const inDark = cx > D.dark[0] * TILE && cx < D.dark[1] * TILE; if (inDark && !S.said.dark) { S.said.dark = true; Snd.play("kingDown"); say("クレイン「でんきを けせ〜! まっくらだ〜!」", 3.2); }
      S.lit = Math.max(0, S.lit - dt); const goal = inDark && S.lit <= 0 ? 1 : 0; S.k += Math.max(-dt * 4, Math.min(dt * 2.2, goal - S.k)); if (S.lit > 0 && S.lit < 1.2 && Math.floor(S.lit * 9) % 2) S.k = Math.max(S.k, 0.55);
      for (const b of S.breakers) { b.on = Math.max(0, b.on - dt); if (b.on <= 0 && Math.abs(cx - b.x) < 13 && p.y + p.h > b.y - 40 && p.y < b.y) { b.on = 7; S.lit = 7; Snd.play("check"); spray(b.x, b.y - 26, 8, ["#ffe14a", "#8af4ff"]); say("ブレーカー オン! しばらく 明るいポ!", 2); } }
      for (const s of S.sparks) spark(s, dt, p, L);
      // あばれ電車
      const Q = D.run; if (!S.run && !S.boom && cx > Q.x0 * TILE) { S.run = { x: cx - 300, slow: 0, t: 0 }; Snd.play("siren"); say("クレイン「あばれ電車、しゅっぱ〜つ!」 Bで 走るポ!", 3.4); }
      if (S.run && play) {
        const r = S.run; r.t += dt; r.slow = Math.max(0, r.slow - dt); const back = cx - r.x, v = r.slow > 0 ? 20 : back > 250 ? 190 : 116; r.x += v * dt; if (Math.floor(r.t * 3) !== Math.floor((r.t - dt) * 3)) L.shake = Math.max(L.shake, 0.08);
        const tx = Math.floor((r.x + 4) / TILE); for (let y = 8; y < 12; y++) { const t = fn.tileAt(tx, y); if (t === fn.HARD) { L.tiles[y * L.cols + tx] = 0; Snd.play("brick"); spray(tx * TILE + 8, y * TILE + 8, 6, ["#8a86a8", "#5a5678", "#ffffff"], 200); } }
        if (r.slow <= 0 && hit(p, r.x - 60, 130, 62, 70)) { fn.hurt(false); r.slow = 1.5; }
        if (r.x >= Q.x1 * TILE - 2) { S.boom = { x: Q.x1 * TILE, t: 0 }; S.run = null; Snd.play("explode"); L.shake = 0.6; spray(S.boom.x, 150, 34, ["#ff7a2a", "#ffd23a", "#ffffff", "#5a5a6a"], 260); fn.addScore(3000, S.boom.x, 120); say("クレイン「ぐぬぬ… とめるのを わすれた〜!」", 3.2); }
      }
      if (S.boom) S.boom.t += dt;
    }
    function spark(s, dt, p, L) { // 線路の 電気から とびだす スパーク
      if (Math.abs(s.x - p.x) > 420) return; s.t += dt;
      if (s.st === "run") { s.x += s.dir * 46 * dt; if (s.x < s.x0) s.dir = 1; if (s.x > s.x1) s.dir = -1; s.y = s.fy; if (s.t > 2.6) { s.st = "charge"; s.t = 0; } }
      else if (s.st === "charge") { if (s.t > 0.6) { s.st = "jump"; s.vy = -300; s.t = 0; Snd.play("tick"); } } else { s.vy += 640 * dt; s.y += s.vy * dt; if (s.y >= s.fy) { s.y = s.fy; s.st = "run"; s.t = 0; } }
      if (hit(p, s.x - 7, s.y - 7, 14, 14)) fn.hurt(false);
    }

    // ---------------------------------------------------------------- え
    function trainArt(x, y, w, col, dir = 1, mad = false, lamp = true) { // ぎんいろの 地下鉄。y = やね
      const h = RAIL - 7 - y; for (let q = x + 12; q < x + w - 14; q += 46) for (const d of [0, 14]) { ell(q + d + 4, RAIL - 5, 5, 5, O); ell(q + d + 4, RAIL - 5, 3, 3, "#8a8ca0"); }
      R(x, y, w, h, O); R(x + 1, y + 1, w - 2, h - 2, mad ? "#8a3a4a" : "#c4c8d8"); R(x + 1, y + 1, w - 2, 3, mad ? "#c85a62" : "#eef2fa"); R(x + 1, y + 4, w - 2, 1, mad ? "#5a2434" : "#8a8ea6"); R(x + 1, y + h - 12, w - 2, 5, col); R(x + 1, y + h - 6, w - 2, 5, mad ? "#4a2030" : "#8a8ea6");
      for (let q = x + 10, k = 0; q < x + w - 24; q += 23, k++) { if (k % 4 === 2) { R(q, y + 9, 17, h - 10, O); R(q + 1, y + 10, 7, h - 12, "#a4a8bc"); R(q + 9, y + 10, 7, h - 12, "#a4a8bc"); R(q + 2, y + 12, 5, 10, "#ffe9a0"); R(q + 10, y + 12, 5, 10, "#ffe9a0"); } else { R(q, y + 9, 17, 14, O); R(q + 1, y + 10, 15, 12, mad ? "#3a1a2a" : "#ffe9a0"); if (!mad) R(q + 1, y + 10, 15, 2, "#fff8d8"); if (mad) R(q + 3, y + 12, 3, 5, "#ff3a3a"); } }
      const fx = dir > 0 ? x + w - 6 : x + 2; R(fx, y + h - 20, 4, 6, O); R(fx + 1, y + h - 19, 3, 4, lamp ? "#fffac0" : "#6a6a7a");
    }
    function madTrain(x) { // あばれ電車 (先頭が x)。クレインぐんの 赤い 電車、おこった 顔
      const y = 134, f = Math.floor(env.game.frame / 4) % 2; ctx.save(); ctx.translate(0, -21); for (let k = 2; k >= 0; k--) trainArt(x - 165 - k * 106, y + 13, 104, "#ffc82a", 1, true, false); ctx.restore(); ctx.save(); ctx.translate(0, -4);
      R(x - 62, y - 4, 62, 68, O); R(x - 61, y - 3, 58, 66, "#c8303a"); R(x - 61, y - 3, 58, 4, "#ff7a6a"); R(x - 6, y + 2, 7, 56, O); R(x - 6, y + 3, 5, 54, "#8a1a2a"); R(x - 52, y + 8, 40, 20, O); R(x - 50, y + 10, 36, 16, "#2a1420");
      for (const q of [-44, -27]) { R(x + q, y + 13, 9, 10, "#ffe14a"); R(x + q + 5, y + 16, 3, 5, O); for (let k = 0; k < 9; k++) R(x + q + (q < -30 ? k : k), y + 11 + (q < -30 ? k >> 1 : (8 - k) >> 1), 1, 3, "#2a1420"); }
      R(x - 50, y + 33, 42, 14, O); for (let k = 0; k < 7; k++) { R(x - 48 + k * 6, y + 34 + f, 4, 5, "#ffffff"); R(x - 46 + k * 6, y + 41 - f, 4, 5, "#ffffff"); } R(x - 61, y + 52, 58, 5, "#ffc82a"); for (let k = 0; k < 58; k += 8) R(x - 61 + k, y + 52, 4, 5, "#2a1420");
      for (const q of [-50, -34, -18]) { ell(x + q, 203 - 13, 6, 6, O); ell(x + q, 190, 3, 3, "#c8ccd8"); } R(x - 3, y + 28, 7, 9, O); R(x - 2, y + 29, 5, 7, "#fffac0"); ctx.restore();
    }
    function signal(o, X, roof) {
      const s = o.hit > 0 ? Math.sin(o.hit * 60) * 3 : 0; if (o.k === "low") { R(X - 2, 0, 5, CLEAR - 26, O); R(X - 1, 0, 3, CLEAR - 26, "#6a6c84"); R(X - 8 + s, CLEAR - 32, 17, 32, O); R(X - 7 + s, CLEAR - 31, 15, 30, "#3a3a52"); ell(X + s, CLEAR - 23, 4, 4, Math.floor(env.game.frame / 12) % 2 ? "#ff4a3a" : "#7a1a1a"); ell(X + s, CLEAR - 10, 4, 4, "#ffc82a"); for (let q = 0; q < 15; q++) R(X - 7 + s + q, CLEAR - 3, 1, 2, q % 6 < 3 ? "#ffe14a" : O); }
      else { R(X - 5 + s, roof - 22, 11, H, O); R(X - 4 + s, roof - 21, 9, H, "#6a6c84"); for (let q = 0; q < 21; q++) for (let a = 0; a < 9; a++) if ((q + a) % 10 < 5) R(X - 4 + s + a, roof - 21 + q, 1, 1, "#ff8a2a"); R(X - 4 + s, roof - 21, 9, 1, "#ffffff"); }
    }
    function popo(x, y, k, name = "idle") { ctx.drawImage(A.popoFrame(name, "metro" + k + name, PALS[k % 5]), Math.round(x - 16), Math.round(y - 32), 32, 32); }
    function talk(s, x, y) { ctx.font = fn.font; const w = Math.ceil(ctx.measureText(s).width) + 10, X = Math.max(2, Math.min(W - w - 2, Math.round(x - w / 2))); R(X, y - 17, w, 17, O); R(X + 1, y - 16, w - 2, 15, "#ffffff"); ctx.fillStyle = "#2a2038"; ctx.textAlign = "left"; ctx.textBaseline = "top"; ctx.fillText(s, X + 5, y - 14); }

    function draw() {
      const L = env.L, S = L.metro, D = S.D, cam = Math.round(L.cam), t = S.t, on = (x, m = 60) => x - cam > -m && x - cam < W + m;
      // 線路
      for (const [a, b] of D.rails) { const x0 = Math.max(0, a * TILE - cam), x1 = Math.min(W, b * TILE - cam); if (x1 <= x0) continue; R(x0, RAIL + 2, x1 - x0, 9, "#1a1626"); for (let x = Math.floor((x0 + cam) / 12) * 12; x < x1 + cam; x += 12) if (x >= a * TILE) R(x - cam, RAIL + 3, 7, 4, "#5a4038"); R(x0, RAIL, x1 - x0, 1, "#eef2fa"); R(x0, RAIL + 1, x1 - x0, 2, "#7a7e94"); for (let k = 0; k < 6; k++) { const x = (k * 97 + Math.floor(t * 7) * 53) % W; if (x > x0 && x < x1) R(x, RAIL - 2 - k % 3, 2, 2, "#ffe14a"); } }
      for (const q of D.lines) for (const [x, d] of [[q.x0 * TILE - cam, 1], [q.x1 * TILE - cam, -1]]) if (x > -40 && x < W + 40) { const X = d > 0 ? x : x - 12; R(X, q.y - 44, 12, 104, "#0e0a18"); R(d > 0 ? x : x - 3, q.y - 46, 3, 106, "#8a86a8"); R(d > 0 ? x : x - 14, q.y - 48, 14, 4, "#8a86a8"); }
      for (const m of S.trains) { if (m.x + m.w < cam - 10 || m.x > cam + W + 10) continue; ctx.save(); if (m.st === "loop") { ctx.beginPath(); ctx.rect(m.lo - cam, 0, m.hi - m.lo, H); ctx.clip(); } if (m.y < 130) hung(m.x - cam, m.y, m.w, m.col, m.v); else trainArt(Math.round(m.x - cam), m.y, m.w, m.col, m.v < 0 ? -1 : 1); ctx.restore(); }
      for (const o of S.obs) if (on(o.x)) signal(o, Math.round(o.x - cam), S.train.y);
      for (const b of S.breakers) if (on(b.x)) { const X = b.x - cam, y = b.y - 38; R(X - 9, y, 18, 24, O); R(X - 8, y + 1, 16, 22, b.on > 0 ? "#5ac86a" : "#c8a02a"); R(X - 5, y + 4, 10, 15, "#2a2038"); R(X - 1, y + 5, 3, 13, "#8a8ca0"); R(X - 4, b.on > 0 ? y + 5 : y + 13, 9, 4, "#ff4a3a"); for (let q = 0; q < 6; q++) R(X - 3 + (q < 3 ? 3 - q : 5 - q) + 1, y - 9 + q, 3, 1, "#ffe14a"); }
      for (const c of S.cages) if (on(c.x)) { const X = Math.round(c.x - cam), y = c.y; if (c.free) { const h = Math.abs(Math.sin(c.t * 6)) * 7; popo(X, y - h, c.k, h > 2 ? "jump" : "idle"); if (c.says && c.t < 2.6) talk(c.says, X, y - 40); } else { popo(X, y, c.k); for (let q = -14; q <= 14; q += 7) { R(X + q - 1, y - 38, 3, 38, O); R(X + q, y - 37, 1, 36, "#c8ccd8"); } R(X - 16, y - 41, 33, 5, O); R(X - 15, y - 40, 31, 3, "#ffc82a"); R(X - 16, y - 3, 33, 3, O); if (Math.floor(t * 2) % 3 === 0) { A.drawText(ctx, "HELP", X, y - 50, "#ffffff", { align: "center", outline: O }); } } }
      for (const s of S.sparks) if (on(s.x) && fn.spark) fn.spark(s.x - cam, s.y, t, s.col, s.st);
      // ターゲットマークの かべ と あばれ電車
      const wx = D.run.x1 * TILE - cam; if (wx > -60 && wx < W + 80 && !S.boom) { for (let y = -13; y <= 13; y++) for (let x = -13; x <= 13; x++) { const d = x * x + y * y; if (d < 176) R(wx + 16 + x, 156 + y, 1, 1, d > 140 ? "#ffffff" : (x < 0) === (y < 0) ? "#ffd21a" : "#16121e"); } }
      if (S.run) madTrain(Math.round(S.run.x - cam)); if (S.boom && S.boom.t < 60) { const X = Math.round(S.boom.x - cam); if (X > -40 && X < W + 330) { ctx.save(); ctx.translate(X, 0); ctx.rotate(0.02); madTrain(-6); ctx.restore(); for (let k = 0; k < 5; k++) { const u = (t * 0.6 + k * 0.2) % 1; ctx.globalAlpha = 0.5 * (1 - u); ell(X - 20 - k * 9, 126 - u * 50, 5 + u * 10, 5 + u * 10, "#6a6478"); ctx.globalAlpha = 1; } if (S.boom.t < 0.5) { const u = S.boom.t / 0.5; ell(X, 150, 20 + u * 44, 20 + u * 44, "#ff7a2a"); ell(X, 150, 14 + u * 26, 14 + u * 26, "#ffd23a"); ell(X, 150, 14 * (1 - u) + 4, 14 * (1 - u) + 4, "#ffffff"); } } }
      // ゴールで たすけた ポポたちが まっている
      let n = 0; for (const c of S.cages) if (freed.has(c.k)) { const x = (D.exit + n++ * 2) * TILE - cam; if (x > -20 && x < W + 20) popo(x, 192 - Math.abs(Math.sin(t * 5 + c.k)) * 8, c.k, "jump"); }
    }
    function hung(x, y, w, col, v) { // 上の 線の 小さな モノレール
      x = Math.round(x); R(0, y + 26, W, 4, O); R(0, y + 27, W, 2, "#6a6c84"); R(x, y, w, 26, O); R(x + 1, y + 1, w - 2, 24, "#d8dcea"); R(x + 1, y + 1, w - 2, 3, "#ffffff"); R(x + 1, y + 17, w - 2, 4, col); R(x + 1, y + 21, w - 2, 4, "#8a8ea6"); for (let q = 7; q < w - 14; q += 17) { R(x + q, y + 6, 13, 10, O); R(x + q + 1, y + 7, 11, 8, "#ffe9a0"); R(x + q + 1, y + 7, 11, 2, "#fff8d8"); } R(v > 0 ? x + w - 4 : x + 1, y + 17, 3, 4, "#fffac0");
    }

    // ---- 停電: まっくらに して 光の 穴を あける
    const dc = document.createElement("canvas"); dc.width = W; dc.height = H; const dg = dc.getContext("2d");
    function hole(x, y, r, a = 1) { const g = dg.createRadialGradient(x, y, r * 0.3, x, y, r); g.addColorStop(0, `rgba(0,0,0,${a})`); g.addColorStop(1, "rgba(0,0,0,0)"); dg.fillStyle = g; dg.fillRect(x - r, y - r, r * 2, r * 2); }
    function dark() {
      const L = env.L, S = L.metro, p = env.player; if (S.k <= 0.01) return; const cam = L.cam, X = p.x + p.w / 2 - cam, Y = p.y + 8;
      dg.globalCompositeOperation = "source-over"; dg.clearRect(0, 0, W, H); dg.fillStyle = `rgba(5,3,14,${0.92 * S.k})`; dg.fillRect(0, 0, W, H); dg.globalCompositeOperation = "destination-out";
      hole(X, Y + 6, 50); const d = p.facing || 1, g = dg.createRadialGradient(X, Y, 10, X, Y, 145); g.addColorStop(0, "rgba(0,0,0,0.95)"); g.addColorStop(0.6, "rgba(0,0,0,0.65)"); g.addColorStop(1, "rgba(0,0,0,0)"); dg.fillStyle = g; dg.beginPath(); dg.moveTo(X, Y - 3); dg.lineTo(X + d * 155, Y - 52); dg.lineTo(X + d * 155, Y + 62); dg.lineTo(X, Y + 5); dg.fill();
      for (const s of S.sparks) hole(s.x - cam, s.y, 40); for (const b of S.breakers) hole(b.x - cam, b.y - 28, 30); for (const c of S.cages) hole(c.x - cam, c.y - 18, 34, 0.8); for (const q of L.checkpoints) hole(q.x * TILE + 8 - cam, q.y * TILE, 34, 0.8);
      dg.globalCompositeOperation = "source-over"; ctx.drawImage(dc, 0, 0);
      const cg = ctx.createRadialGradient(X, Y, 8, X, Y, 135); cg.addColorStop(0, "rgba(255,246,176,0.28)"); cg.addColorStop(1, "rgba(255,246,176,0)"); ctx.globalAlpha = S.k; ctx.fillStyle = cg; ctx.beginPath(); ctx.moveTo(X, Y - 3); ctx.lineTo(X + d * 140, Y - 48); ctx.lineTo(X + d * 140, Y + 58); ctx.lineTo(X, Y + 5); ctx.fill(); ctx.globalAlpha = 1;
      for (const e of L.enemies) if (e.alive && e.state !== "dead") { const x = e.x + e.w / 2 - cam; if (x > -10 && x < W + 10 && Math.abs(x - X) > 40) { R(x - 5, e.y + 5, 3, 3, "#ffe14a"); R(x + 2, e.y + 5, 3, 3, "#ffe14a"); } } // くらやみで 光る 目
    }
    function hud() {
      const S = env.L.metro; if (S.says) fn.say(S.says.s, W / 2, 50);
      for (let k = 0; k < S.cages.length; k++) { const x = 16 + k * 15, y = 37, on = freed.has(k); ell(x, y, 6, 6, O); ell(x, y, 5, 5, on ? PALS[k][0] : "#4a4660"); ell(x, y, 2, 2, on ? "#ffffff" : "#6a6680"); if (on) R(x, y - 1, 1, 3, O); }
      if (S.run) { const d = env.player.x - S.run.x; if (d > 150 && Math.floor(S.t * 6) % 2) { A.drawText(ctx, "!", 12, 150, "#ff4a3a", { outline: O, scale: 2 }); } }
    }
    return { init, move, update, draw, dark, hud, trainArt, madTrain, popo };
  }
  window.PopoMetro = { create };
})();
