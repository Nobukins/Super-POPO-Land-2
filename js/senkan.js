// 2-4 クレイン軍の せんかん
//   小さい 船を わたる → 空から たま (赤い しるしの 所に おちる) → ポポたいほうに 入って せんかんへ ドカーン!
//   かんぱん: ゼロワン・ボム・小ほうだい (上から ふめる)。はずむ たまは とびこえる
//   ボス ドッカーンたいしょう (顔の ある 大ほうだい): うちすぎて アチチに なると ふたが ひらく。ポポたいほうで とびこめ! 3回
// levels.js で b.senkan = { cannons: [{ x, y, tx, ty, T }], zones: [[x0, x1, びょう]], foes: [[しゅるい, x, y, はば]], boss: { x0, y }, wires, sparks } (マス。y = 床の だん)
(() => {
  "use strict";
  function create(env) {
    const { ctx, W, H, A, Input, Snd, TILE, T, fn } = env, O = A.OUTLINE, G = 700;
    const R = (x, y, w, h, c) => { ctx.fillStyle = c; ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); };
    const ell = (x, y, rx, ry, c) => { for (let d = -Math.floor(ry); d <= ry; d++) { const q = Math.round(rx * Math.sqrt(Math.max(0, 1 - (d / (ry + 0.5)) ** 2))); R(x - q, y + d, q * 2 + 1, 1, c); } };
    const rnd = (n) => (Math.random() - 0.5) * n, hit = (p, x, y, w, h) => p.x < x + w && p.x + p.w > x && p.y < y + h && p.y + p.h > y;

    function init(lv) {
      const D = lv.senkan, L = env.L; L.senkan = null; if (!D) return;
      L.senkan = { t: 0, D, fly: null, inn: null, fires: [], embers: [],
        sparks: (D.sparks || []).map(([w, col, v, u]) => ({ w: D.wires[w], col, v, u, dir: -1, t: w * 0.7, st: "run", t2: 0, high: D.wires[w][3] > 90 })), shells: [], balls: [], booms: [], next: 1.5,
        cannons: D.cannons.map((c) => ({ cx: c.x * TILE + 8, fy: c.y * TILE, tx: c.tx * TILE + 8, ty: c.ty * TILE, T: c.T, ang: -1.1, cool: 0, boss: !!c.boss, kick: 0 })),
        foes: D.foes.map(([type, x, y, w]) => ({ type, x: x * TILE + 8, fy: y * TILE, x0: x * TILE - 6, x1: (x + (w || 0)) * TILE + 22, dir: -1, t: x * 0.37, st: "ok", y: y * TILE, vy: 0, cool: 1 + (x % 3) * 0.4 })),
        boss: { st: "wait", t: 0, hp: 3, x: (D.boss.x0 + 19) * TILE, fy: D.boss.y * TILE, lid: 0, heat: 0, aim: 0, left: 0, shot: 0, kind: 0, sink: 0, blink: 0 } };
    }
    const smoke = (x, y, n, c = "#d8dce8") => { for (let k = 0; k < n; k++) env.L.particles.push({ x: x + rnd(14), y: y + rnd(10), vx: rnd(110), vy: -20 - Math.random() * 90, g: 60, t: 0, life: 0.7, color: k % 3 ? c : "#ffffff", size: 3 }); };
    function boom(x, y, big) {
      const S = env.L.senkan; S.booms.push({ x, y, t: 0, r: big ? 30 : 20 }); Snd.play("explode"); if (Math.abs(x - env.player.x) < 300) env.L.shake = Math.max(env.L.shake || 0, big ? 0.35 : 0.16);
      for (let k = 0; k < 8; k++) env.L.particles.push({ x, y: y - 4, vx: rnd(200), vy: -60 - Math.random() * 130, g: 480, t: 0, life: 0.6, color: ["#ffd23a", "#ff7a2a", "#5a5a6a"][k % 3], size: 3 });
    }
    function floorAt(x) { const c = Math.floor(x / TILE); for (let r = 2; r < env.L.rows; r++) { const t = fn.tileAt(c, r); if (t === T.LAVA) return { y: r * TILE + 4, sea: true }; if (fn.isSolid(t) && t !== T.BRICK && t < 90) { if (fn.tileAt(c, r - 1) === T.EMPTY || fn.tileAt(c, r - 1) === T.COIN) return { y: r * TILE, sea: false }; } } return { y: 200, sea: true }; }
    function drop(x) { const S = env.L.senkan; if (!floorAt(x).sea) { if (floorAt(x - 52).sea) x += 52; else if (floorAt(x + 30).sea) x -= 30; } const f = floorAt(x); /* 船の はしには おとさない (とびうつる 所) */ S.shells.push({ x, fy: f.y, sea: f.sea, y: -30, t: 0 }); Snd.play("tick"); }

    // ---------------------------------------------------------------- ポポたいほう (true = たいほうの 中 / とんでいる)
    const muzzle = (c) => [c.cx + Math.cos(c.ang) * 26, c.fy - 13 + Math.sin(c.ang) * 26];
    const aimOf = (c) => { const vx = (c.tx - c.cx) / c.T, vy = (c.ty - c.fy + 13) / c.T - G * c.T / 2; return Math.max(-1.25, Math.min(-0.45, Math.atan2(vy, vx))); };
    function ride(dt) {
      const L = env.L, S = L.senkan, p = env.player;
      if (S.fly) {
        const f = S.fly; f.t += dt; f.vy += G * dt; p.x += f.vx * dt; p.y += f.vy * dt; p.vx = f.vx; p.vy = f.vy; p.facing = 1; p.onGround = false; p.invuln = 0;
        fn.collectCoins(p); if (env.game.frame % 2 === 0) L.particles.push({ x: p.x + 9, y: p.y + 14, vx: rnd(20), vy: rnd(20), g: 0, t: 0, life: 0.4, color: env.game.frame % 4 ? "#ffffff" : "#ffd23a", size: 3 });
        if (f.t >= f.T) {
          S.fly = null;
          if (f.boss) { bossHit(S, p); return true; }
          p.y = f.c.ty - p.h; p.vy = 0; p.vx = 60; p.onGround = true; p.landT = 0.1; Snd.play("kingLand"); L.shake = 0.15; smoke(p.x + 9, f.c.ty, 8);
        }
        return true;
      }
      if (S.inn) {
        const c = S.inn; c.in += dt; p.hidden = true; p.vx = p.vy = 0; p.x = c.cx - p.w / 2; p.y = c.fy - p.h; p.onGround = true;
        const k = Math.min(1, c.in / 0.45); c.ang = -1.1 + (aimOf(c) + 1.1) * k;
        if ((c.in > 0.45 && Input.pressed("jump")) || c.in > 3) {
          const [mx, my] = muzzle(c), T0 = c.T; S.inn = null; p.hidden = false; c.cool = 1.2; c.kick = 0.25;
          p.x = mx - p.w / 2; p.y = my - p.h / 2; const ty = c.ty - p.h / 2;
          S.fly = { c, t: 0, T: T0, boss: c.boss, vx: (c.tx - mx) / T0, vy: (ty - my) / T0 - G * T0 / 2 }; p.jumping = false;
          Snd.play("dokkan"); L.shake = 0.3; smoke(mx, my, 14); for (let q = 0; q < 8; q++) fn.sparkle(mx + rnd(20), my + rnd(20), "#ffd23a");
        }
        return true;
      }
      for (const c of S.cannons) if (c.cool <= 0 && !(c.boss && ["wait", "wake", "end", "done"].includes(S.boss.st)) && Math.abs(p.x + p.w / 2 - c.cx) < 11 && p.y + p.h > c.fy - 22 && p.y + p.h <= c.fy + 2 && !p.crouch) {
        S.inn = c; c.in = 0; p.onLift = null; Snd.play("pipe"); return true;
      }
      return false;
    }

    // ---------------------------------------------------------------- うごき
    function update(dt) {
      const L = env.L, S = L.senkan, p = env.player, play = env.game.mode === "play", safe = !!(S.inn || S.fly);
      S.t += dt; if (L.shake > 0) L.shake -= dt;
      for (const c of S.cannons) { c.cool = Math.max(0, c.cool - dt); c.kick = Math.max(0, c.kick - dt); }
      const px = p.x / TILE, z = S.D.zones.find((q) => px >= q[0] && px <= q[1]);
      if (z && !safe) { S.next -= dt; if (S.next <= 0) { S.next = z[2]; drop(Math.max(20, p.x + 9 + p.vx * 0.75 + rnd(30))); } }
      for (const s of S.shells) { // 空からの たま
        s.t += dt; if (s.t > 1.3) { s.y += 520 * dt; if (s.y >= s.fy - 8) { s.dead = true; if (s.sea) { Snd.play("splash"); for (let k = 0; k < 12; k++) L.particles.push({ x: s.x + rnd(16), y: s.fy, vx: rnd(90), vy: -120 - Math.random() * 160, g: 520, t: 0, life: 0.8, color: k % 2 ? "#ffffff" : "#8ac8e8", size: 2 }); } else { boom(s.x, s.fy - 4); if (play && !safe && Math.abs(p.x + 9 - s.x) < 23 && Math.abs(p.y + p.h - s.fy) < 26) fn.hurt(false); } } else if (play && !safe && hit(p, s.x - 7, s.y - 8, 14, 16)) { s.dead = true; boom(s.x, s.y); fn.hurt(false); } }
      }
      S.shells = S.shells.filter((s) => !s.dead);
      for (const b of S.balls) { // はずむ たま
        b.t += dt; b.vy += 620 * dt; b.x += b.vx * dt; b.y += b.vy * dt; if (b.y > b.fy - 7) { b.y = b.fy - 7; b.vy = -(b.hop || 95); if (Math.abs(b.x - p.x) < 200) Snd.play("bump"); }
        if (b.x < b.end || fn.isSolid(fn.tileAt(Math.floor((b.x - 7) / TILE), Math.floor(b.y / TILE)))) { b.dead = true; boom(b.x, b.y); }
        else if (play && !safe && hit(p, b.x - 6, b.y - 6, 12, 12)) { b.dead = true; if (p.star > 0 || (p.vy > 40 && p.y + p.h < b.y + 5)) { Snd.play("stomp"); fn.addScore(200, b.x, b.y - 10); smoke(b.x, b.y, 6, "#8a90a4"); if (!(p.star > 0)) fn.stompBounce(); } else { boom(b.x, b.y); fn.hurt(false); } }
      }
      S.balls = S.balls.filter((b) => !b.dead);
      for (const b of S.booms) b.t += dt; S.booms = S.booms.filter((b) => b.t < 0.4);
      for (const f of S.foes) moveFoe(S, f, p, dt, play && !safe);
      moveSparks(S, p, dt, play && !safe);
      moveFires(S, p, dt, play && !safe);
      moveBoss(S, S.boss, p, dt, play);
    }
    // ---------------------------------------------------------------- ハナビー (湊の スケッチ): ちかづくと どうかせんに 火が ついて、空へ とんで ドーン!
    const FIRE = ["#ff5a8a", "#ffd23a", "#5ae0ff", "#8aff7a", "#ffffff"];
    function flower(S, x, y, r = 52) { S.fires.push({ x, y, r, t: 0, c: S.fires.length % 4 }); Snd.play("explode"); }
    function launch(f) { f.st = "fly"; f.t2 = 0; f.vy = -60; Snd.play("tane"); smoke(f.x, f.fy, 10); }
    function moveHanabi(S, f, p, dt, play) {
      const d = p.x + 9 - f.x, touch = (h) => play && hit(p, f.x - 9, f.y - h, 18, h);
      if (f.st === "gone") return;
      if (f.st === "fly") {
        f.t2 += dt; f.vy -= 420 * dt; f.y += f.vy * dt; if (Math.random() < 0.7) env.L.particles.push({ x: f.x + rnd(8), y: f.y, vx: rnd(30), vy: 60, g: 0, t: 0, life: 0.4, color: FIRE[Math.floor(Math.random() * 3)], size: 3 });
        if (f.y < 74 || f.t2 > 1.4) { f.st = "gone"; flower(S, f.x, Math.max(44, f.y - 14)); if (!f.kind) for (const k of [-1, 0, 1]) S.embers.push({ x: f.x + k * 20, y: 74, vx: k * 34, t: 0 }); }
        else if (f.t2 > 0.12 && !f.kind && touch(26)) fn.hurt(false);
        return;
      }
      if (play && touch(28) && (p.star > 0 || (p.vy > 40 && p.y + p.h < f.y - 12))) { f.kind = 1; Snd.play("stomp"); fn.addScore(300, f.x, f.fy - 40); if (!(p.star > 0)) fn.stompBounce(); launch(f); return; } // ふんでも とんでいく (火の こは 出ない)
      if (f.st === "lit") { f.t2 += dt; if (f.t2 > 1.1) launch(f); }
      else { f.x += f.dir * 26 * dt; if (f.x < f.x0 + 8) f.dir = 1; if (f.x > f.x1 - 8) f.dir = -1; if (play && Math.abs(d) < 84 && Math.abs(p.y + p.h - f.fy) < 70) { f.st = "lit"; f.t2 = 0; f.dir = d > 0 ? 1 : -1; Snd.play("tick"); } }
      if (touch(24)) fn.hurt(false);
    }
    // ---------------------------------------------------------------- スパーク (湊の キャラ): 電線の 上を はしる 電気。黄色は 行ったり きたり、緑は 止まって かみなりを おとす
    const wireAt = (w, u) => [(w[0] + (w[1] - w[0]) * u) * TILE + 8, w[2] * TILE - w[3] + 4 * w[4] * u * (1 - u)];
    function moveSparks(S, p, dt, play) {
      for (const s of S.sparks) {
        const [x, y] = wireAt(s.w, s.u), near = Math.abs(p.x + 9 - x) < 230, fy = s.w[2] * TILE; s.t += dt; s.t2 += dt; s.x = x; s.y = y;
        if (s.st === "run") {
          s.u += s.dir * s.v * dt / ((s.w[1] - s.w[0]) * TILE); if (s.u < 0.02) { s.u = 0.02; s.dir = 1; } if (s.u > 0.98) { s.u = 0.98; s.dir = -1; }
          if (Math.random() < 0.12) env.L.particles.push({ x: x + rnd(14), y: y + rnd(14), vx: rnd(60), vy: rnd(60), g: 0, t: 0, life: 0.25, color: s.col === "green" ? "#a8ff7a" : "#ffe85a", size: 2 });
          if (s.col === "green" && !s.high && near && s.t2 > 1.7) { s.st = "charge"; s.t2 = 0; Snd.play("tick"); }
        } else if (s.st === "charge") { if (s.t2 > 0.9) { s.st = "zap"; s.t2 = 0; if (near) Snd.play("crack"); } } else if (s.t2 > 0.4) { s.st = "run"; s.t2 = 0; }
        if (!play || s.high || p.star > 0) continue;
        if (hit(p, x - 7, y - 7, 14, 14) || (s.st === "zap" && hit(p, x - 7, y, 14, fy - y))) { if (!(p.invuln > 0)) { for (let k = 0; k < 6; k++) fn.sparkle(p.x + 9 + rnd(24), p.y + 13 + rnd(24), "#ffe85a"); } fn.hurt(false); }
      }
    }
    const SPK = {};
    function sparkImg(col, f) { // トゲトゲの 電気の かたち
      const key = col + f; if (SPK[key]) return SPK[key];
      const N = 31, M = 15, cv = document.createElement("canvas"), g = cv.getContext("2d"), P = col === "green" ? ["#5ae04a", "#c8ffa0", "#2a9a3a"] : ["#ffd92a", "#fff8b0", "#e89a1a"], pts = []; cv.width = cv.height = N;
      const far = [15, 11.5, 14.5, 12, 14, 15, 11.5, 14.5, 12, 14.5];
      for (let k = 0; k < 20; k++) { const a = k / 20 * 6.283 - 1.571 + (f ? 0.16 : 0), r = k % 2 ? 7.4 : far[(k / 2 + f * 3) % 10]; pts.push([M + Math.cos(a) * r, M + Math.sin(a) * r]); }
      const inn = (x, y) => { let c = false; for (let i = 0, j = 19; i < 20; j = i++) { const [xi, yi] = pts[i], [xj, yj] = pts[j]; if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) c = !c; } return c; };
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const me = inn(x, y); if (!me && !(inn(x - 1, y) || inn(x + 1, y) || inn(x, y - 1) || inn(x, y + 1))) continue; g.fillStyle = !me ? O : Math.hypot(x - M, y - M) < 7 && y < M - 2 ? P[1] : x + y > N + 5 ? P[2] : P[0]; g.fillRect(x, y, 1, 1); }
      g.fillStyle = O; g.fillRect(M - 4, M - 3, 2, 7); g.fillRect(M + 2, M - 3, 2, 7); // 目は ハナビーと 同じ
      return (SPK[key] = cv);
    }
    function drawSpark(x, y, t, col, st = "run") {
      const sh = st === "charge" ? Math.round(Math.sin(t * 60) * 1.5) : 0, c = col === "green" ? "#a8ff7a" : "#ffe85a";
      ctx.globalAlpha = 0.22 + Math.sin(t * 18) * 0.08; ell(x, y, 19, 19, c); ctx.globalAlpha = 1; ctx.drawImage(sparkImg(col, Math.floor(t * 9) % 2), Math.round(x - 15 + sh), Math.round(y - 15));
    }
    function drawWires(S, cam) { // でんちゅうと 電線
      const t = S.t; for (const w of S.D.wires || []) {
        const X0 = w[0] * TILE - cam, X1 = w[1] * TILE + 16 - cam; if (X1 < -20 || X0 > W + 20) continue; const fy = w[2] * TILE;
        if (w[3] < 90) for (const c of [w[0], w[1]]) { const x = c * TILE + 8 - cam, y = fy - w[3]; R(x - 3, y - 6, 6, fy - y + 6, O); R(x - 2, y - 5, 4, fy - y + 5, "#8a5a34"); R(x - 2, y - 5, 1, fy - y + 5, "#c8945a"); R(x - 10, y - 4, 20, 4, O); R(x - 9, y - 3, 18, 2, "#8a5a34"); for (const k of [-8, 5]) { R(x + k, y - 8, 4, 5, O); R(x + k + 1, y - 7, 2, 3, "#e8f0ff"); } }
        const n = (w[1] - w[0]) * TILE; let py = null; for (let k = 0; k <= n; k++) { const y = Math.round(wireAt(w, k / n)[1]); R(w[0] * TILE + 8 + k - cam, Math.min(y, py ?? y) - 1, 1, 2 + Math.abs(y - (py ?? y)), O); py = y; }
      }
      for (const s of S.sparks) { const n = (s.w[1] - s.w[0]) * TILE, c = s.col === "green" ? "#a8ff7a" : "#ffe85a"; for (let k = -34; k <= 34; k++) { const u = s.u + k / n; if (u > 0 && u < 1 && (k + Math.floor(t * 40)) % 5) { const [x, y] = wireAt(s.w, u); R(x - cam, y - 1, 1, 1, c); } } }
    }
    function drawSparks(S, cam) {
      for (const s of S.sparks) {
        const [wx, y] = wireAt(s.w, s.u), x = wx - cam, fy = s.w[2] * TILE, c = s.col === "green" ? "#a8ff7a" : "#ffe85a"; if (x < -30 || x > W + 30) continue;
        if (s.st === "charge") { const k = Math.floor(s.t * 10) % 2; for (let q = y + 16; q < fy; q += 6) if (((q / 6) | 0) % 2 === k) R(x - 1, q, 2, 4, c); R(x - 9, fy - 2, 18, 2, k ? "#ff5a5a" : c); A.drawText(ctx, "!", x, y - 28, "#ff5a5a", { align: "center", outline: O }); }
        if (s.st === "zap") { let px = x; const pts = []; for (let q = y; q < fy; q += 7) { const nx = x + (((q * 7 + Math.floor(s.t * 24) * 13) | 0) % 13) - 6; pts.push([px, q, nx]); px = nx; } for (const [w, cc] of [[8, O], [6, c], [2, "#ffffff"]]) for (const [a, q, b] of pts) for (let d = 0; d < 7 && q + d < fy; d++) R(a + (b - a) * d / 7 - w / 2, q + d, w, 1, cc); ell(x, fy - 2, 11, 3, c); ell(x, fy - 2, 6, 2, "#ffffff"); }
        drawSpark(x, y, s.t, s.col, s.st);
      }
    }
    function moveFires(S, p, dt, play) {
      for (const q of S.fires) q.t += dt; S.fires = S.fires.filter((q) => q.t < 1.5);
      for (const e of S.embers) { e.t += dt; e.y += 58 * dt; e.x += e.vx * Math.max(0, 1 - e.t) * dt; const f = floorAt(e.x); if (e.y > f.y - 3) e.dead = true; else if (play && hit(p, e.x - 3, e.y - 3, 6, 6)) { e.dead = true; fn.hurt(false); } }
      S.embers = S.embers.filter((e) => !e.dead);
      if (S.boss.st === "done") { S.party = (S.party || 0) - dt; if (S.party <= 0 && (S.nParty = (S.nParty || 0) + 1) <= 14) { S.party = 0.6; flower(S, env.L.cam + 40 + Math.random() * (W - 80), 40 + Math.random() * 50, 34 + Math.random() * 24); } } // おいわいの 花火
    }
    function drawFires(S, cam) {
      for (const q of S.fires) { const u = Math.min(1, q.t / 0.55), r = q.r * (1 - (1 - u) ** 3), fall = q.t * q.t * 9; ctx.globalAlpha = q.t > 0.8 ? Math.max(0, 1 - (q.t - 0.8) / 0.7) : 1; for (let a = 0; a < 16; a++) for (const [k, s] of [[1, 3], [0.78, 2], [0.5, 2], [0.28, 1]]) { const g = a / 16 * 6.283 + (k < 0.6 ? 0.2 : 0); R(q.x - cam + Math.cos(g) * r * k - 1, q.y + Math.sin(g) * r * k + fall, s, s, FIRE[(q.c + (k === 1 ? 0 : k > 0.6 ? 1 : 4) + (a % 2) * 2) % 5]); } ctx.globalAlpha = 1; }
      for (const e of S.embers) { const x = e.x - cam; R(x, e.y - 11, 1, 8, "#ffd23a"); ell(x, e.y, 4, 4, O); ell(x, e.y, 3, 3, Math.floor(e.t * 10) % 2 ? "#ffd23a" : "#ff7a2a"); R(x - 1, e.y - 1, 2, 2, "#ffffff"); }
    }
    function drawHanabi(x, y, t, st) { // y = 足の うら。つつの からだ 20x24・ギザギザの おび・たて長の 目・大きな 足
      x = Math.round(x); y = Math.round(y); const walk = st === "ok" ? Math.floor(t * 6) % 2 : 0, lit = st === "lit", sh = lit ? Math.round(Math.sin(t * 50)) : 0, B = y - 5, top = B - 24; x += sh;
      for (const s of [-7, 7]) { const up = st === "fly" ? -1 : (s < 0) === !!walk ? 2 : 0; ell(x + s, y - 4 - up, 7, 4, O); ell(x + s, y - 4 - up, 6, 3, "#ffb03a"); R(x + s - 3, y - 6 - up, 4, 1, "#ffe08a"); }
      const half = (r) => r === 0 ? 5 : r === 1 ? 7 : r === 2 ? 8 : r === 23 ? 8 : 9;
      for (let r = 0; r < 24; r++) { const h = half(r); R(x - h - 1, top + r, h * 2 + 2, 1, O); } R(x - 6, top - 1, 12, 1, O); R(x - 8, top + 24, 16, 1, O);
      for (let r = 0; r < 24; r++) { const h = half(r); for (let q = -h; q < h; q++) {
        const zig = 7 + [0, 1, 2, 1][(q + 40) % 4], wav = 18 + [0, 0, 1, 1, 0, -1][(q + 42) % 6], bow = Math.round((q * q) / 40);
        let c = r < 4 - bow + 1 ? "#3a7af0" : r < zig ? "#e8384a" : r < wav ? "#ffffff" : r < 21 + (bow ? 0 : 1) ? "#e8384a" : "#3a7af0"; // 上から 青・赤・白・赤・青 (湊)
        if (r === zig || r === wav) c = O; if (q >= h - 3 && c !== O) c = { "#e8384a": "#a81e3a", "#3a7af0": "#2450a8", "#ffffff": "#c8d0e0" }[c]; else if (q === -h + 1 && r > 2 && c !== O) c = { "#e8384a": "#ff8a94", "#3a7af0": "#9ac4ff", "#ffffff": "#ffffff" }[c];
        R(x + q, top + r, 1, 1, c); } }
      for (const s of [-4, 2]) R(x + s, top + 10, 2, 7, O); // 目は 横 2 マスの たて長
      R(x - 4, top - 4, 8, 4, O); R(x - 3, top - 3, 6, 3, "#8a90a4"); R(x - 3, top - 3, 2, 3, "#c8d0de"); // キャップ と どうかせん
      const left = lit || st === "fly" ? 3 : 6; for (let k = 0; k < left; k++) { const fx = Math.round(k * k * 0.16); R(x - 1 + fx, top - 5 - k, 3, 2, O); } for (let k = 0; k < left; k++) R(x + Math.round(k * k * 0.16), top - 5 - k, 1, 1, "#f0e0c0");
      if (lit || st === "fly") { const k = Math.floor(t * 16) % 2; ell(x + 1, top - 10, 3 + k, 3 + k, "#ff7a2a"); ell(x + 1, top - 10, 2, 2, "#ffe86a"); R(x - 4 + k * 8, top - 14, 1, 1, "#ffffff"); R(x + 5 - k * 6, top - 7, 1, 1, "#ffd23a"); }
      if (lit) A.drawText(ctx, "!", x, top - 26, "#ff5a5a", { align: "center", outline: O });
    }
    function moveFoe(S, f, p, dt, play) {
      if (f.type === "hanabi") { f.t += dt; if (f.st !== "ok" || Math.abs(p.x - f.x) < 420) moveHanabi(S, f, p, dt, play); return; }
      f.t += dt; if (f.st === "ko") { f.vy += 760 * dt; f.y += f.vy * dt; f.x += f.kx * dt; return; }
      const d = p.x + 9 - f.x; if (Math.abs(d) > 420) return;
      if (f.type === "gun") {
        f.pop = Math.max(0, (f.pop || 0) - dt); if (f.st === "broke") { if (Math.random() < 0.06) smoke(f.x, f.fy - 14, 1, "#6a6a7a"); return; }
        if (d < -44 && d > -200 && Math.abs(p.y + p.h - f.fy) < 90) { f.cool -= dt; if (f.cool <= 0) { f.cool = 2.3; f.pop = 0.25; Snd.play("tane"); smoke(f.x - 24, f.fy - 12, 4); S.balls.push({ x: f.x - 24, y: f.fy - 12, vx: -112, vy: -60, fy: f.fy, t: 0, end: f.x - 185 }); } }
        if (play && hit(p, f.x - 13, f.fy - 20, 26, 20) && (p.star > 0 || (p.vy > 40 && p.y + p.h < f.fy - 6))) { f.st = "broke"; Snd.play("stomp"); Snd.play("crack"); fn.addScore(400, f.x, f.fy - 26); smoke(f.x, f.fy - 14, 10, "#6a6a7a"); if (!(p.star > 0)) fn.stompBounce(); }
        return;
      }
      f.x += f.dir * (f.type === "bomb" ? 34 : 42) * dt; if (f.x < f.x0 + 8) f.dir = 1; if (f.x > f.x1 - 8) f.dir = -1;
      if (!play || !hit(p, f.x - 8, f.fy - 20, 16, 20)) return;
      if (p.star > 0 || (p.vy > 40 && p.y + p.h < f.fy - 6)) { f.st = "ko"; f.vy = -190; f.kx = p.vx > 0 ? 50 : -50; Snd.play("stomp"); fn.addScore(200, f.x, f.fy - 26); if (!(p.star > 0)) fn.stompBounce(); } else fn.hurt(false);
    }
    const TOP = 66; // ドッカーンの たかさ
    function bossHit(S, p) { // ポポたいほうから とんできた
      const B = S.boss; p.vx = -190; p.vy = -290; p.onGround = false; p.y -= 6; p.invuln = 1.2;
      if (B.st === "hot" && B.lid > 0.5) {
        B.hp--; B.st = "hit"; B.t = 0; env.L.shake = 0.5; Snd.play("kingStomp"); Snd.play("dokkan"); fn.addScore(1000, B.x, B.fy - TOP - 10); boom(B.x, B.fy - TOP, true); smoke(B.x, B.fy - TOP, 16, "#5a5a6a");
      } else { Snd.play("bump"); env.L.popups.push({ x: B.x - 14, y: B.fy - TOP - 14, text: "KAAAN!", t: 0 }); for (let k = 0; k < 5; k++) fn.sparkle(B.x + rnd(30), B.fy - TOP, "#ffffff"); }
    }
    function moveBoss(S, B, p, dt, play) {
      const L = env.L, x0 = S.D.boss.x0 * TILE, mad = 3 - B.hp, go = (s) => { B.st = s; B.t = 0; };
      B.t += dt; B.blink = (B.blink + dt) % 3.1; B.kick = Math.max(0, (B.kick || 0) - dt);
      const on = !["wait", "done"].includes(B.st);
      if (on && !S.fly && !S.inn) p.x = Math.max(x0 + 2, Math.min(p.x, B.x - 42 - p.w));
      B.lid += ((B.st === "hot" ? 1 : 0) - B.lid) * Math.min(1, dt * 9); B.heat += ((B.st === "hot" ? 1 : B.st === "fire" ? 0.5 : 0) - B.heat) * Math.min(1, dt * 3);
      B.aim += ((B.st === "hot" || B.st === "end" ? 0.3 : B.st === "fire" && B.kind === 0 ? -0.75 : 0) - B.aim) * Math.min(1, dt * 6);
      if (B.st === "wait") { if (play && p.onGround && p.x > x0 + 96 && p.y < B.fy) { L.bossLock = x0; S.balls = []; S.shells = []; Snd.stopMusic(); Snd.play("kingRoar"); L.shake = 0.5; go("wake"); } }
      else if (B.st === "wake") { if (B.t > 0.9) { go("ready"); fn.bossTalk("senkan", { x: B.x - 140, w: 60, y: B.fy - TOP, h: 10 }, () => { Snd.playMusic("boss"); }); } }
      else if (B.st === "ready") { if (B.t > 0.9 - mad * 0.12) { go("fire"); B.shot = 0; B.left = B.kind === 0 ? 2 + mad : 2 + (mad > 1 ? 1 : 0); B.wait = 0.45; } }
      else if (B.st === "fire") {
        B.wait -= dt;
        if (B.left > 0 && B.wait <= 0) {
          B.left--; B.kick = 0.18; Snd.play("dokkan"); smoke(B.x - 74, B.fy - (B.kind ? 26 : 62), 7);
          if (B.kind === 0) { B.wait = 0.95 - mad * 0.08; drop(Math.max(x0 + 14, Math.min(B.x - 60, p.x + 9 + p.vx * 0.35))); }
          else { B.wait = 1.35 - mad * 0.1; S.balls.push({ x: B.x - 72, y: B.fy - 26, vx: -104 - mad * 12, vy: -40, fy: B.fy, t: 0, end: x0 + 10, hop: 100 }); }
        }
        if (B.left <= 0 && B.wait < -0.5) { B.turns = (B.turns || 0) + 1; B.kind = 1 - B.kind; if (B.turns % 2 === 0 || B.hp === 3) { go("hot"); Snd.play("wind"); } else go("ready"); }
      } else if (B.st === "hot") { if (Math.random() < 0.35) L.particles.push({ x: B.x + rnd(24), y: B.fy - TOP - 4, vx: rnd(30), vy: -70 - Math.random() * 50, g: 0, t: 0, life: 0.8, color: Math.random() < 0.5 ? "#ffffff" : "#ffd0c0", size: 3 }); if (B.t > 6.5 - mad * 0.6 && !S.fly && !S.inn) go("ready"); }
      else if (B.st === "hit") { if (B.t > 1.3) { if (B.hp > 0) { go("ready"); Snd.play("kingRoar"); } else { go("end"); S.balls = []; S.shells = []; Snd.stopMusic(); fn.bossTalk("senkanEnd", { x: B.x - 140, w: 60, y: B.fy - TOP, h: 10 }, () => {}); } } }
      else if (B.st === "end") { // ボカンボカン → しずむ
        B.nb = (B.nb || 0) - dt; if (B.nb <= 0 && B.t < 2) { B.nb = 0.22; boom(B.x + rnd(80), B.fy - Math.random() * 60, true); }
        B.sink = Math.max(0, (B.t - 0.6) * 46); if (B.sink > 90) { go("done"); L.bossLock = null; Snd.playMusic(L.music); Snd.play("oneup"); fn.addScore(5000, B.x, B.fy - 40); }
      }
    }

    // ---------------------------------------------------------------- 絵
    function flag(x, y, t, white) { R(x - 1, y - 30, 3, 31, O); R(x, y - 30, 1, 30, "#c8ccd8"); for (let k = 0; k < 20; k++) { const d = Math.sin(t * 5 - k * 0.4) * 2 * (k / 20); R(x + 2 + k, y - 30 + d, 1, 13, k === 19 ? O : white ? "#ffffff" : "#c82a3a"); R(x + 2 + k, y - 31 + d, 1, 1, O); R(x + 2 + k, y - 17 + d, 1, 1, O); } if (!white) { ell(x + 11, y - 24, 4, 3, "#ffffff"); R(x + 9, y - 25, 2, 2, O); R(x + 12, y - 25, 2, 2, O); R(x + 9, y - 21, 5, 2, "#ffffff"); } }
    function drawFar() { // せんかんの たてもの (タイルの うしろ)
      const L = env.L, S = L.senkan, cam = L.cam, t = S.t, D = S.D, see = (x, w) => x - cam < W + w && x - cam > -w;
      for (const [x, y, big] of D.funnels) { // えんとつ
        const X = x * TILE - cam, Y = y * TILE; if (!see(x * TILE, 90)) continue; const w = big ? 40 : 18, h = big ? 104 : 34;
        for (let k = 0; k < 6; k++) { const u = (t * 0.28 + k / 6) % 1; ctx.globalAlpha = 0.55 * (1 - u); ell(X + w / 2 - u * 46 + Math.sin(k * 3 + t) * 4, Y - h - 4 - u * (big ? 60 : 30), (big ? 8 : 4) + u * 14, (big ? 6 : 3) + u * 10, k % 2 ? "#5a5468" : "#7a7488"); } ctx.globalAlpha = 1;
        R(X - 2, Y - h - 2, w + 4, h + 2, O); R(X, Y - h, w, h, "#7a8498"); R(X, Y - h, w * 0.25, h, "#a8b2c4"); R(X + w * 0.75, Y - h, w * 0.25, h, "#565e74"); R(X - 3, Y - h - 4, w + 6, 8, O); R(X - 2, Y - h - 3, w + 4, 6, "#3a3e50"); R(X, Y - h + 14, w, big ? 12 : 5, "#c82a3a");
        if (big) fn.krain(ctx, X + w / 2 - 14, Y - h + 46);
      }
      for (const [x, y] of D.cabins) { const X = x * TILE - cam, Y = y * TILE; if (!see(x * TILE, 80)) continue; R(X - 1, Y - 27, 50, 28, O); R(X, Y - 26, 48, 26, "#98a2b6"); R(X, Y - 26, 48, 4, "#c8d0de"); for (const k of [6, 20, 34]) { R(X + k - 1, Y - 18, 10, 9, O); R(X + k, Y - 17, 8, 7, "#ffe08a"); R(X + k, Y - 17, 8, 2, "#fff6d0"); } }
      for (const [x, y] of D.flags) if (see(x * TILE, 40)) flag(x * TILE - cam, y * TILE, t, S.boss.st === "done" || S.boss.st === "end");
      drawWires(S, cam);
      if (D.radar && see(D.radar[0] * TILE, 60)) { const X = D.radar[0] * TILE - cam, Y = D.radar[1] * TILE, w = Math.abs(Math.cos(t * 2)) * 18 + 3; R(X - 2, Y - 26, 5, 26, O); R(X - 1, Y - 26, 3, 26, "#98a2b6"); R(X - w - 1, Y - 36, w * 2 + 2, 11, O); R(X - w, Y - 35, w * 2, 9, "#c8d0de"); R(X - w, Y - 31, w * 2, 1, "#565e74"); }
    }
    function drawCannon(c, x) { // ポポたいほう
      const S = env.L.senkan, y = c.fy, k = c.kick > 0 ? -5 : 0, inn = S.inn === c;
      ctx.save(); ctx.translate(Math.round(x), y - 13); ctx.rotate(c.ang); ctx.translate(k, 0);
      if (inn) { ctx.save(); ctx.translate(24, 0); ctx.rotate(Math.PI / 2); ctx.imageSmoothingEnabled = false; ctx.drawImage(fn.sprite("idle"), -16, -13, 32, 32); ctx.restore(); }
      R(-13, -12, 38, 24, O); R(-12, -11, 36, 22, "#ff69b4"); R(-12, -11, 36, 5, "#ffb0d8"); R(-12, 6, 36, 5, "#c83a80"); R(22, -14, 7, 28, O); R(23, -13, 5, 26, "#ffd23a"); R(23, -13, 5, 5, "#fff0a0"); ell(-13, 0, 5, 9, O); ell(-13, 0, 4, 8, "#ff69b4"); ell(5, 0, 6, 6, "#ffffff"); ell(6, 0, 3, 3, O); ctx.restore();
      ell(x, y - 6, 8, 7, O); ell(x, y - 6, 7, 6, "#8a5a34"); ell(x, y - 6, 3, 2, "#ffd23a");
      const near = !inn && Math.abs(env.player.x + 9 - c.cx) < 120, up = Math.sin(S.t * 6) * 2;
      if (inn && c.in > 0.45) { if (Math.floor(S.t * 5) % 2 === 0) A.drawText(ctx, "A!", x - 8, y - 66, "#ffd23a", { align: "center", outline: O }); for (let q = 1; q < 9; q++) { const [mx, my] = muzzle(c), T0 = c.T * q / 9, vx = (c.tx - mx) / c.T, vy = (c.ty - 13 - my) / c.T - G * c.T / 2; R(mx + vx * T0 - env.L.cam - 1, my + vy * T0 + G * T0 * T0 / 2 - 1, 3, 3, (q + Math.floor(S.t * 8)) % 3 ? "#ffffff" : "#ffd23a"); } }
      else if (near && c.cool <= 0 && !S.fly && (!c.boss || S.boss.st === "hot")) { const Y = y - 58 + up; for (let q = 0; q < 6; q++) { R(x - 6 + q - 1, Y + q, 13 - q * 2 + 2, 2, O); R(x - 6 + q, Y + q, 13 - q * 2, 1, "#ffd23a"); } }
    }
    function drawFoe(f, x) {
      if (x < -40 || x > W + 40 || (f.st === "ko" && f.y > H + 40)) return;
      if (f.type === "hanabi") { if (f.st !== "gone") drawHanabi(x, f.y, f.t, f.st); return; }
      if (f.type === "gun") { // 小ほうだい
        const y = f.fy, b = f.st === "broke", k = f.pop > 0 ? 4 : 0;
        ctx.save(); ctx.translate(Math.round(x), y - 11); ctx.rotate(b ? -0.45 : 0); R(-28 + k, -4, 22, 8, O); R(-27 + k, -3, 20, 6, "#6a7488"); R(-27 + k, -3, 20, 2, "#a8b2c4"); R(-30 + k, -5, 5, 10, O); R(-29 + k, -4, 3, 8, "#3a3e50"); ctx.restore();
        for (let d = 0; d < 20; d++) { const w = d < 8 ? 6 + d : 13; R(x - w - 1, y - 20 + d, w * 2 + 2, 1, O); R(x - w, y - 20 + d, w * 2, 1, d < 1 ? O : d < 5 ? "#a8b2c4" : d < 14 ? "#7a8498" : "#565e74"); }
        if (b) { for (const s of [-6, 4]) for (let q = 0; q < 4; q++) { R(x + s + q, y - 13 + q, 1, 1, "#ffffff"); R(x + s + 3 - q, y - 13 + q, 1, 1, "#ffffff"); } } else { for (const s of [-8, 0]) { R(x + s, y - 14, 6, 6, "#ffffff"); R(x + s + 1, y - 12, 2, 3, O); R(x + s, y - 15, 6, 2, O); } }
        return;
      }
      const im = window.PopoChars.img(f.type, Math.floor(f.t * 6) % 2, f.dir > 0); if (!im) return;
      if (f.st === "ko") { ctx.save(); ctx.translate(Math.round(x), Math.round(f.y)); ctx.scale(1, -1); ctx.drawImage(im, -im.width / 2, 0); ctx.restore(); } else ctx.drawImage(im, Math.round(x - im.width / 2), f.fy - im.height + 1);
    }
    function drawBoss(S, B, cam) { // ドッカーンたいしょう
      const x = Math.round(B.x - cam), t = S.t; if (x < -90 || x > W + 100 || B.st === "done") return;
      const sh = B.st === "hit" || B.st === "end" ? Math.sin(t * 60) * 2 : B.st === "wake" ? Math.sin(t * 50) : 0, y = B.fy + Math.round(B.sink), hot = B.heat > 0.7;
      ctx.save(); ctx.beginPath(); ctx.rect(0, -60, W, 60 + B.fy); ctx.clip(); ctx.translate(Math.round(sh), 0);
      const c0 = hot ? "#d86a5a" : "#7a8498", c1 = hot ? "#ff9a80" : "#a8b2c4", c2 = hot ? "#a83a3a" : "#565e74";
      for (const d of [-9, 9]) { ctx.save(); ctx.translate(x - 22, y - 36 + d * 0.8); ctx.rotate(-B.aim); const k = B.kick > 0 ? 9 : 0; R(-54 + k, -7, 60, 14, O); R(-53 + k, -6, 58, 12, d < 0 ? c2 : c0); R(-53 + k, -6, 58, 3, c1); R(-60 + k, -9, 10, 18, O); R(-59 + k, -8, 8, 16, hot ? "#ffb060" : "#3a3e50"); ctx.restore(); }
      for (let d = 0; d < TOP; d++) { const w = d < 22 ? 16 + Math.sqrt(d / 22) * 24 : 40 + (d > 50 ? 4 : 0); R(x - w - 2, y - TOP + d, w * 2 + 4, 1, O); if (!d) continue; R(x - w, y - TOP + d, w * 2, 1, c0); R(x - w, y - TOP + d, w * 0.35, 1, c1); R(x + w * 0.6, y - TOP + d, w * 0.4, 1, c2); }
      R(x - 44, y - 13, 88, 2, O); for (let k = 0; k < 8; k++) { R(x - 40 + k * 11, y - 8, 3, 3, O); R(x - 40 + k * 11, y - 8, 2, 2, "#ffd23a"); }
      // ふた と ぼうし
      const L0 = B.lid; ctx.save(); ctx.translate(x + 15, y - TOP + 1); ctx.rotate(L0 * 1.9); R(-31, -8, 32, 9, O); R(-30, -7, 30, 7, "#2a3a6a"); R(-30, -7, 30, 2, "#5a6aa8"); R(-37, -3, 9, 4, O); R(-20, -13, 11, 6, O); R(-19, -12, 9, 5, "#ffd23a"); ctx.restore();
      if (L0 > 0.3) { R(x - 14, y - TOP - 1, 28, 5, O); R(x - 12, y - TOP, 24, 3, Math.floor(t * 10) % 2 ? "#ffd23a" : "#ff7a2a"); if (Math.floor(t * 4) % 2) for (let k = 0; k < 7; k++) { R(x - 7 + k - 1, y - TOP - 26 + k, 15 - k * 2 + 2, 2, O); R(x - 7 + k, y - TOP - 26 + k, 15 - k * 2, 1, "#ffe86a"); } }
      const ey = y - 34, dizzy = B.st === "hot" || B.st === "hit" || B.st === "end";
      for (const s of [-13, 11]) { ell(x + s, ey, 10, 11, O); ell(x + s, ey, 9, 10, "#ffffff"); if (dizzy) for (let a = 0; a < 16; a++) { const u = a * 0.75 + t * 8; R(x + s + Math.cos(u) * a * 0.45, ey + Math.sin(u) * a * 0.45, 2, 2, O); } else { ell(x + s - 4, ey + 2, 4, 5, O); R(x + s - 5, ey, 2, 2, "#ffffff"); for (let q = 0; q < 14; q++) R(x + s - 8 + q, ey - 12 + (s < 0 ? q * 0.5 : 7 - q * 0.5), 2, 4, O); } }
      for (let q = 0; q < 26; q++) { const h = 3 + Math.sin(q / 25 * Math.PI) * 3; R(x - 14 + q, y - 21 + Math.abs(q - 13) * 0.25, 1, h, O); } // ひげ
      ctx.restore();
      if (!["wait", "wake", "end"].includes(B.st)) for (let k = 0; k < 3; k++) { ell(W - 74 + k * 13, 40, 5, 5, O); ell(W - 74 + k * 13, 40, 4, 4, k < B.hp ? "#ff4a5a" : "#4a4a5a"); }
    }
    function draw() {
      const L = env.L, S = L.senkan, cam = L.cam;
      for (const [x0, x1, y] of S.D.hulls) for (let x = x0; x <= x1; x += 4) { const X = x * TILE + 8 - cam; if (X < -20 || X > W + 20) continue; ell(X, y * TILE, 6, 6, O); ell(X, y * TILE, 5, 5, "#ffd23a"); ell(X, y * TILE, 3, 3, "#3a5a88"); R(X - 2, y * TILE - 2, 2, 2, "#c8ecff"); } // まるい まど
      drawBoss(S, S.boss, cam); drawSparks(S, cam);
      for (const f of S.foes) drawFoe(f, f.x - cam);
      for (const c of S.cannons) if (c.cx - cam > -60 && c.cx - cam < W + 60) drawCannon(c, c.cx - cam);
      for (const b of S.balls) { const x = b.x - cam; ell(x, b.y, 7, 7, O); ell(x, b.y, 6, 6, "#3a3e50"); ell(x - 2, b.y - 3, 2, 1, "#c8d0de"); R(x - 4, b.y, 3, 3, "#ffffff"); R(x + 1, b.y, 3, 3, "#ffffff"); }
    }
    function front() {
      const L = env.L, S = L.senkan, cam = Math.floor(L.cam), t = S.t;
      drawFires(S, cam);
      for (const s of S.shells) { // しるし と おちてくる たま
        const x = s.x - cam, k = Math.floor(s.t * 9) % 2; if (s.t < 1.3 || s.y < s.fy - 20) { const r = 20 - Math.min(1, s.t / 1.3) * 6; for (let a = 0; a < 28; a++) if ((a >> 1) % 2 === k) R(x + Math.cos(a / 28 * 6.283) * r - 1, s.fy - 3 + Math.sin(a / 28 * 6.283) * r * 0.32, 3, 2, "#ff3a3a"); R(x - 1, s.fy - 8, 2, 9, "#ff3a3a"); R(x - 5, s.fy - 4, 10, 2, "#ff3a3a"); if (k) A.drawText(ctx, "!", x, s.fy - 24, "#ff5a5a", { align: "center", outline: O }); }
        if (s.t > 1.3) { for (let d = 0; d < 20; d++) { const w = d > 13 ? Math.max(1, (20 - d)) : 6; R(x - w - 1, s.y - 12 + d, w * 2 + 2, 1, O); R(x - w, s.y - 12 + d, w * 2, 1, d < 4 ? "#ffd23a" : "#5a6274"); } R(x - 4, s.y - 40, 2, 26, "rgba(255,255,255,0.6)"); R(x + 3, s.y - 34, 2, 20, "rgba(255,255,255,0.6)"); }
      }
      for (const b of S.booms) { const u = b.t / 0.4, x = b.x - cam; ctx.globalAlpha = 1 - u * u; ell(x, b.y, b.r * (0.5 + u * 0.5), b.r * (0.5 + u * 0.5), "#ff7a2a"); ell(x, b.y, b.r * (0.4 + u * 0.3), b.r * (0.4 + u * 0.3), "#ffe08a"); ell(x, b.y, b.r * 0.3 * (1 - u), b.r * 0.3 * (1 - u), "#ffffff"); ctx.globalAlpha = 1; }
      for (let x = 0; x < W; x += 2) { const wx = x + cam; if (wx >= S.D.sea * TILE) break; const y = 211 + Math.round(Math.sin(wx * 0.07 + t * 2.4) * 2 + Math.sin(wx * 0.19 - t * 3)); R(x, y, 2, H - y, "#2c5c8c"); R(x, y, 2, 2, "#c8ecff"); R(x, y + 5, 2, 1, "#4a80b0"); } // 手前の 波
    }
    return { init, ride, update, draw, drawFar, front, drawBoss, drawFoe, drawCannon, drawHanabi, drawSpark };
  }
  window.PopoSenkan = { create };
})();
