// 8-3 夕やけの 屋上 ダッシュと ポポタワー (湊の えらんだ 案 b + c)
//   屋上: 水タンクを 下から ドン! → 水の すべり台 / ものほし ロープで ボヨーン / 光る ドローンに 見つかると ゼロワンが くる (かんばんの うらに かくれる) / パラグミが ふってくる
//   ブリンプに のって ポポタワーへ → エレベーター (とまった 階で てきが 出る) → まどふき ゴンドラ → てっぺんの × の かんばんを 下から 3回 たたくと ネオンが ピンクに もどる
// levels.js で b.okujo = { blds, tanks, ropes, drones, signs, paras, blimp, tower } (マス)
(() => {
  "use strict";
  const TILE = 16, PINK = "#ff5ab0", CYAN = "#4ae8f8";
  const FOE = { bomb: [18, 23], zeroone: [22, 24], dokurobom: [22, 23], para: [20, 18] };
  function create(env) {
    const { ctx, W, H, A, Snd, Input, fn } = env, O = A.OUTLINE;
    const R = (x, y, w, h, c) => { ctx.fillStyle = c; ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); };
    const ell = (x, y, rx, ry, c) => { for (let d = -Math.floor(ry); d <= ry; d++) { const q = Math.round(rx * Math.sqrt(Math.max(0, 1 - (d / (ry + 0.5)) ** 2))); R(x - q, y + d, q * 2 + 1, 1, c); } };
    const rnd = (n) => (Math.random() - 0.5) * n, hash = (a, b) => { const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return v - Math.floor(v); };
    const hit = (p, x, y, w, h) => p.x < x + w && p.x + p.w > x && p.y < y + h && p.y + p.h > y;
    const spray = (x, y, n, cols, up = 140, wide = 190) => { for (let k = 0; k < n; k++) env.L.particles.push({ x: x + rnd(20), y: y + rnd(12), vx: rnd(wide), vy: -up * (0.3 + Math.random()), g: 420, t: 0, life: 0.7, color: cols[k % cols.length], size: 3 }); };
    const solid = (x, y) => fn.isSolid(fn.tileAt(Math.floor(x / TILE), Math.floor(y / TILE)));
    const say = (s, t = 2.6) => { env.L.okujo.says = { s, t }; };

    function init(lv) {
      const L = env.L, D = lv.okujo; L.okujo = null; if (!D) return; const cp = env.game.checkpoint || 0;
      const lift = (o) => { const lf = { x: 0, y: 0, w: 0, h: 8, x0: 0, y0: 0, axis: "okujo", range: 1, speed: 1, t: 0, dx: 0, dy: 0, art: null, k: "still", ...o }; L.lifts.push(lf); return lf; };
      const S = L.okujo = { D, t: 0, says: null, foes: [], see: 0, alarm: 0, spawn: 0, paraT: 1, slide: null, base: null, foot: 0, said: {}, neon: 0, won: false, shake: 0 };
      S.tanks = D.tanks.map((q) => ({ x: q.x * TILE, w: 48, y: q.roof * TILE - 100, by: q.roof * TILE - 62, roof: q.roof * TILE, burst: 0, a: [q.x * TILE + 58, q.roof * TILE], b: [q.to[0] * TILE, q.to[1] * TILE], open: cp > q.to[0] }));
      for (const q of S.tanks) lift({ x: q.x, y: q.y, w: q.w });
      S.ropes = D.ropes.map(([x, y, w]) => ({ x: x * TILE, y: y * TILE, w: w * TILE, sag: 0 }));
      S.drones = D.drones.map(([x, x0, x1, roof], k) => ({ x: x * TILE, x0: x0 * TILE, x1: x1 * TILE, roof: roof * TILE, y: roof * TILE - 118, t: k * 1.7, tx: x * TILE }));
      S.signs = D.signs.map(([x0, x1, roof, c]) => ({ x: x0 * TILE, w: (x1 - x0 + 1) * TILE, y: roof * TILE, c }));
      const B = D.blimp, T = D.tower; S.blimp = lift({ k: "blimp", x: (cp > B.x1 ? B.x1 : B.x0) * TILE, y: B.y * TILE, w: 82, go: false, v: 0, y0: B.y * TILE, end: B.x1 * TILE });
      S.ele = lift({ k: "ele", x: T.ele[0] * TILE, w: T.ele[1] * TILE, y: T.floors[0] * TILE, n: 0, wait: 0, st: "wait" });
      S.gon = lift({ k: "gon", x: T.gon[0] * TILE, w: T.gon[1] * TILE, y: T.gon[2] * TILE, x0: T.gon[0] * TILE, st: "wait", u: 0 }); if (cp >= T.roofCp) { S.gon.y = T.roof * TILE; S.gon.st = "end"; }
      S.x = { x: T.x[0] * TILE, y: T.x[1] * TILE, w: 64, h: 44, hp: 3, flash: 0, cd: 0 };
      for (const q of L.checkpoints) if (q.x === T.roofCp || q.x === T.topCp) q.on = true; if (cp === T.topCp) { S.ele.n = 3; S.ele.y = T.floors[3] * TILE; } // 屋上の はたは x だけで さわった ことに ならない ように、ここで あつかう
      S.roofed = cp === T.roofCp;
    }
    function move(lf, dt) { // updateLifts から
      const S = env.L.okujo, p = env.player, on = p.onLift === lf, T = S.D.tower; let nx = lf.x, ny = lf.y; lf.t += dt - (lf.k === "still" ? dt : 0);
      if (lf.k === "blimp") { if (on && !lf.go) { lf.go = true; Snd.play("ufo"); say("ブリンプを のっとったポ! ポポタワーへ GO!", 3); } lf.v += ((lf.go && lf.x < lf.end ? 66 : 0) - lf.v) * Math.min(1, dt * 2); nx = Math.min(lf.end, lf.x + lf.v * dt); ny = lf.y0 + (lf.go && lf.x < lf.end - 4 ? Math.sin(lf.t * 1.6) * 5 : 0); }
      else if (lf.k === "ele") {
        const down = lf.n > 0 && !on && p.onGround && p.y + p.h > T.floors[0] * TILE - 10 && p.x > (T.x0 - 14) * TILE; // 下に おちた: むかえに くる
        if (down) { lf.st = "wait"; ny = Math.min(T.floors[0] * TILE, lf.y + 150 * dt); if (ny >= T.floors[0] * TILE) lf.n = 0; }
        else if (lf.st === "wait") { lf.wait = on && !S.foes.some((f) => f.floor === lf.n) ? lf.wait + dt : 0; if (lf.wait > 0.6 && lf.n < T.floors.length - 1) { lf.st = "up"; lf.n++; Snd.play("ufo"); } }
        else { ny = Math.max(T.floors[lf.n] * TILE, lf.y - 62 * dt); if (ny <= T.floors[lf.n] * TILE) { lf.st = "wait"; lf.wait = 0; Snd.play("check"); if ((lf.n === 1 || lf.n === 2) && !S.said["f" + lf.n]) { S.said["f" + lf.n] = true; const y = T.floors[lf.n] * TILE; (lf.n === 1 ? ["bomb", "bomb"] : ["dokurobom", "zeroone"]).forEach((k, i) => S.foes.push(foe(k, (i ? T.in[1] - 1 : T.in[0]) * TILE, y, { walk: true, floor: lf.n, vx: i ? -30 : 30, wake: 0.5 + i * 0.8 }))); say("てきが 出てきたポ! やっつけると 上へ 行くポ!", 2.4); } } }
      } else if (lf.k === "gon") {
        if (lf.st === "wait" && on) { lf.st = "up"; Snd.play("ufo"); say("ゴンドラで てっぺんへ! 風に きをつけるポ!", 2.8); }
        if (lf.st === "up") { ny = Math.max(T.roof * TILE, lf.y - 27 * dt); nx = lf.x0 - (1 - Math.cos(lf.t * 1.5)) * 13 * Math.min(1, (lf.y - T.roof * TILE) / 40); if (ny <= T.roof * TILE) { lf.st = "end"; Snd.play("bump"); } }
        else nx = lf.x0; if (lf.st === "wait") lf.t = 0;
        if (lf.st !== "wait" && p.onGround && !on && p.y + p.h > (T.roof + 1) * TILE) { nx = lf.x0; ny = Math.min(T.gon[2] * TILE, lf.y + 130 * dt); if (ny >= T.gon[2] * TILE) lf.st = "wait"; }
      }
      lf.dx = nx - lf.x; lf.dy = ny - lf.y; lf.x = nx; lf.y = ny;
    }
    const foe = (k, x, foot, o = {}) => ({ k, w: FOE[k][0], h: FOE[k][1], x: x - FOE[k][0] / 2, y: foot - FOE[k][1], vx: 0, t: 0, wake: 0, floor: -1, dead: false, ...o });
    const pathY = (q, x) => { const u = Math.max(0, Math.min(1, (x - q.a[0]) / (q.b[0] - q.a[0]))); return q.a[1] + (q.b[1] - q.a[1]) * (u * u * (3 - 2 * u) * 0.55 + u * 0.45); };

    function update(dt) {
      const L = env.L, S = L.okujo, D = S.D, p = env.player, play = env.game.mode === "play"; S.t += dt; if (S.says && (S.says.t -= dt) <= 0) S.says = null; if (!play) return; let foot = p.y + p.h; const cx = p.x + p.w / 2, old = S.foot;
      if (p.onLift && p.onLift.axis === "okujo") S.base = p.onLift; else if (p.onGround || S.slide) S.base = null; else if (S.base && S.base.dx) { const dx = S.base.dx, ex = dx > 0 ? p.x + p.w + dx : p.x + dx; if (!solid(ex, p.y + 2) && !solid(ex, foot - 2)) p.x += dx; }
      if (S.base === S.gon && S.gon.st === "up" && foot > D.tower.roof * TILE + 1) p.x = Math.min(p.x, D.tower.x0 * TILE - p.w - 0.5); // かべと ゴンドラに はさまれない ように
      // ---- 水タンクと すべり台
      for (const q of S.tanks) {
        if (!q.open && p.vy < 0 && hit(p, q.x + 2, q.by - 10, q.w - 4, 12)) { q.open = true; q.burst = 1; p.vy = 40; p.jumping = false; Snd.play("brick"); Snd.play("splash"); L.shake = 0.3; spray(q.x + q.w, q.by, 40, ["#8ae0ff", "#ffffff", "#4ab0f0"], 220, 320); fn.addScore(500, q.x + 24, q.y); say("ザバーッ! 水の すべり台だポ!", 2.4); }
        q.burst = Math.max(0, q.burst - dt); if (!q.open || S.slide) continue;
        const y = pathY(q, cx); if (cx > q.a[0] && cx < q.b[0] - 20 && p.vy >= 0 && foot >= y - 3 && old <= y + 16) { S.slide = q; Snd.play("wind"); }
      }
      if (S.slide) {
        const q = S.slide, nx = cx + 235 * dt, y = pathY(q, nx); p.x = nx - p.w / 2; p.y = y - p.h; p.vx = 0; p.vy = 0; p.facing = 1; p.onGround = false; p.coyote = 0; if (env.game.frame % 2 === 0) spray(nx - 8, y, 1, ["#c8f4ff", "#ffffff", "#6ac8f8"], 90, 80);
        if (Input.pressed("jump")) { p.vy = -400; p.vx = 150; p.jumping = true; p.buffer = 0; S.slide = null; Snd.play("jump"); } else if (nx >= q.b[0]) { p.y = q.b[1] - p.h; p.vx = 150; S.slide = null; spray(nx, q.b[1], 12, ["#8ae0ff", "#ffffff"], 150); Snd.play("splash"); }
        foot = p.y + p.h;
      }
      // ---- ものほし ロープ
      for (const q of S.ropes) { q.sag = Math.max(0, q.sag - dt * 3); if (p.vy > 0 && foot >= q.y && old <= q.y + 4 && cx > q.x - 4 && cx < q.x + q.w + 4) { p.y = q.y - p.h; p.vy = -590; p.jumping = true; p.onGround = false; q.sag = 1; foot = q.y; Snd.play("kingHop"); } }
      S.foot = foot;
      // ---- ドローンの 光
      let lit = false; for (const d of S.drones) { d.t += dt; const u = Math.max(-1, Math.min(1, Math.sin(d.t * 0.75) * 1.25)); d.tx = (d.x0 + d.x1) / 2 + u * (d.x1 - d.x0) / 2; d.x += (d.tx - d.x) * Math.min(1, dt * 0.8); const k = (p.y + p.h / 2 - d.y) / (d.roof - d.y); d.lit = k > 0.1 && k < 1.1 && Math.abs(cx - (d.x + (d.tx - d.x) * k)) < 24 * k + 3; if (d.lit) lit = true; }
      S.hide = p.onGround && S.signs.some((q) => cx > q.x + 3 && cx < q.x + q.w - 3 && Math.abs(foot - q.y) < 4); if (lit && !S.hide) S.see += dt; else S.see = Math.max(0, S.see - dt * 2);
      if (S.see > 0.3 && S.alarm < 1) { S.alarm = 3.4; S.spawn = 0.5; Snd.play("siren"); say("クレイン軍「みつけたぞ! ゼロワン、いけ!」", 2.2); }
      if (S.alarm > 0) { S.alarm -= dt; S.spawn -= dt; if (S.spawn <= 0 && S.foes.filter((f) => f.fly).length < 2) { S.spawn = 2; S.foes.push(foe("zeroone", L.cam + W + 20, foot, { fly: true, vx: -105 })); } }
      // ---- パラグミ / ブリンプと ゴンドラの てき
      const z = D.paras.find(([a, b, y0, y1]) => cx > a * TILE && cx < b * TILE && foot > y0 * TILE && foot < y1 * TILE), ride = S.base === S.blimp && S.blimp.go && S.blimp.x < S.blimp.end - 60; S.paraT -= dt;
      if (z && S.paraT <= 0 && S.foes.filter((f) => f.k === "para").length < 3) { S.paraT = z[4] || 2.8; S.foes.push(foe("para", cx + (z[5] ? rnd(110) : 60 + Math.random() * 110), L.camY - 4, { chute: true })); }
      if (ride) { S.zt = (S.zt === undefined ? 2 : S.zt) - dt; if (S.zt <= 0) { S.zt = 3.3; S.foes.push(foe("zeroone", L.cam + W + 20, S.blimp.y - 2, { fly: true, vx: -100 })); } }
      for (const f of S.foes) {
        f.t += dt; if ((f.wake -= dt) > 0) continue; const bx = f.x + f.w / 2;
        if (f.fly) { f.x += f.vx * dt; f.y += Math.sin(f.t * 4) * 0.4; }
        else if (f.chute) { f.y += 34 * dt; f.x += Math.sin(f.t * 2) * 24 * dt; if (solid(bx, f.y + f.h) || fn.tileAt(Math.floor(bx / TILE), Math.floor((f.y + f.h) / TILE)) === fn.CLOUD) { f.chute = false; f.y = Math.floor((f.y + f.h) / TILE) * TILE - f.h; f.vx = cx < bx ? -26 : 26; } }
        else if (f.walk) { const lf = S.ele, a = D.tower.in[0] * TILE, b = (D.tower.in[1] + 1) * TILE; f.x += f.vx * dt; if (f.x < a) f.vx = Math.abs(f.vx); if (f.x + f.w > b) f.vx = -Math.abs(f.vx); if (lf.n === f.floor) f.y = lf.y - f.h; }
        else { f.x += f.vx * dt; const on = solid(bx, f.y + f.h + 2) || fn.tileAt(Math.floor(bx / TILE), Math.floor((f.y + f.h + 2) / TILE)) === fn.CLOUD; if (!on) f.y += 170 * dt; else if (solid(bx + Math.sign(f.vx) * (f.w / 2 + 2), f.y + f.h / 2)) f.vx *= -1; }
        if (Math.abs(f.x - p.x) > 420 || f.y > L.camY + H + 90) { f.dead = true; continue; }
        if (hit(p, f.x + 2, f.y + 2, f.w - 4, f.h - 3) && !S.slide) { if (p.vy > 20 && foot < f.y + f.h * 0.65) { f.dead = true; fn.stompBounce(); Snd.play("stomp"); fn.addScore(200, bx, f.y - 6); spray(bx, f.y + 8, 9, ["#ffd23a", "#ff7a2a", "#ffffff"]); } else fn.hurt(false); }
      }
      S.foes = S.foes.filter((f) => !f.dead);
      // ---- × の かんばん
      if (env.game.checkpoint < D.tower.topCp && S.ele.n === 3 && p.onGround && Math.abs(foot - D.tower.floors[3] * TILE) < 3 && cx < (D.tower.in[0] + 5) * TILE) { env.game.checkpoint = D.tower.topCp; Snd.play("check"); L.popups.push({ x: cx - 16, y: p.y - 12, text: "CHECK!", t: 0 }); }
      if (!S.roofed && p.onGround && foot <= D.tower.roof * TILE + 2 && cx > D.tower.x0 * TILE) { S.roofed = true; env.game.checkpoint = D.tower.roofCp; Snd.play("check"); L.popups.push({ x: cx - 16, y: p.y - 12, text: "CHECK!", t: 0 }); }
      const X = S.x; X.flash = Math.max(0, X.flash - dt); X.cd -= dt; if (S.won) S.neon += dt;
      if (!S.won && foot <= D.tower.roof * TILE + 2 && cx > X.x - 60 && !S.said.top) { S.said.top = true; say("× の かんばんを 下から 3回 たたくポ!", 4); }
      if (!S.won && X.cd <= 0 && p.vy < 0 && hit(p, X.x, X.y + X.h - 10, X.w, 11)) {
        X.hp--; X.flash = 0.3; X.cd = 0.3; p.vy = 60; p.jumping = false; L.shake = 0.25; Snd.play("kingStomp"); Snd.play("brick"); spray(cx, X.y + X.h, 14, ["#ffffff", "#e83a3a", "#8a8ca0"], 160);
        if (X.hp <= 0) { S.won = true; S.foes = []; Snd.play("explode"); Snd.play("powerup"); L.shake = 0.6; spray(X.x + 32, X.y + 22, 50, [PINK, "#ffffff", "#ffe14a", CYAN], 280, 420); fn.addScore(5000, X.x + 32, X.y - 10); say("ポポタワーが ピンクに もどったポ〜!!", 5); for (const [x, y] of D.tower.gate) L.tiles[y * L.cols + x] = 0; } else say(X.hp === 2 ? "あと 2回だポ!" : "あと 1回! クレイン「や、やめろ〜!」", 2);
      }
    }

    // ---------------------------------------------------------------- え
    function building(b, cam, cy) { // 屋上の ビル: れんがの かべに まど、ふちの ネオン
      const [x0, x1, top, col, neon] = b, X = x0 * TILE - cam, w = (x1 - x0 + 1) * TILE, y = top * TILE, y1 = env.L.rows * TILE; if (X > W + 10 || X + w < -10) return; const a = Math.max(y + 7, cy - 20), e = Math.min(y1, cy + H + 20);
      R(X, a, w, e - a, col); R(X, a, 2, e - a, O); R(X + w - 2, a, 2, e - a, O); R(X + 2, a, 1, e - a, neon); R(X + w - 3, a, 1, e - a, neon);
      for (let r = Math.floor((a - y) / 24); y + r * 24 < e; r++) { const wy = y + 18 + r * 24; for (let k = 0, q = X + 11; q < X + w - 20; q += 21, k++) { const h = hash(x0 + k, top + r); R(q - 1, wy - 1, 14, 16, O); R(q, wy, 12, 14, h < 0.42 ? "#ffd86a" : h > 0.94 ? neon : "#2a2048"); if (h < 0.42) { R(q, wy, 12, 3, "#fff0b0"); if (h < 0.05) { ell(q + 6, wy + 10, 3, 4, "#7a5a8a"); } } R(q + 6, wy, 1, 14, O); R(q - 2, wy + 15, 16, 2, "#b8a8c8"); } R(X + 3, wy + 19, w - 6, 1, "rgba(0,0,0,0.25)"); }
      R(X - 2, y, w + 4, 5, O); R(X - 1, y + 1, w + 2, 3, "#d8ccdc"); R(X - 1, y + 4, w + 2, 2, neon); R(X, y + 6, w, 2, O);
    }
    function tank(q, cam) {
      const x = q.x - cam, y = q.y; if (x < -80 || x > W + 40) return; for (const k of [4, 40]) { R(x + k, q.by, 4, q.roof - q.by, O); R(x + k + 1, q.by, 2, q.roof - q.by, "#7a5a48"); } for (let k = 0; k < 36; k++) R(x + 6 + k, q.by + 8 + k * 0.9, 1, 2, "#7a5a48");
      R(x, y + 6, 48, 32, O); R(x + 1, y + 7, 46, 30, "#9a6444"); for (let k = 3; k < 46; k += 6) R(x + k, y + 7, 1, 30, "#6a4030"); R(x + 1, y + 13, 46, 2, "#c8ccd8"); R(x + 1, y + 28, 46, 2, "#c8ccd8"); R(x + 1, y + 7, 4, 30, "#c08a60"); R(x - 2, y, 52, 7, O); R(x - 1, y + 1, 50, 5, "#6a4858"); R(x - 1, y + 1, 50, 1, "#a87a88");
      if (!q.open) { const b = Math.abs(Math.sin(env.L.okujo.t * 4)) * 4; for (let d = 0; d < 6; d++) R(x + 24 - d, q.by + 8 + d + b, d * 2 + 1, 1, "#ffe14a"); R(x + 22, q.by + 14 + b, 5, 6, "#ffe14a"); ell(x + 24, y + 21, 5, 5, "#4ab0f0"); R(x + 23, y + 13, 3, 5, "#4ab0f0"); R(x + 22, y + 19, 2, 2, "#ffffff"); }
      else { R(x + 38, q.by - 12, 14, 9, O); ell(x + 44, q.by - 8, 5, 4, "#2a1a30"); }
    }
    function water(q, cam, t) { // すべり台 (水が ないときは からの とい)
      for (let X = Math.max(-2, Math.floor(q.a[0] - cam)); X < Math.min(W + 2, q.b[0] - cam); X++) { const x = X + cam, y = Math.round(pathY(q, x)); R(X, y + 3, 1, 5, O); R(X, y + 4, 1, 3, "#7a7e94"); if (Math.floor(x) % 40 === 0) R(X, y + 8, 2, 7, "#5a5e74"); if (q.open) { const w = Math.sin(x * 0.12 - t * 16); R(X, y - 3 + (w > 0.5 ? -1 : 0), 1, 8, "#4ab8f4"); R(X, y - 3 + (w > 0.5 ? -1 : 0), 1, 2, "#c8f4ff"); if ((Math.floor(x - t * 235) % 23 + 23) % 23 < 6) R(X, y + 1, 1, 1, "#ffffff"); } }
      if (q.open) { const x = q.a[0] - cam, y0 = q.by - 8; for (let k = 0; k < 9; k++) { const u = k / 8; ell(x - 12 + u * 14, y0 + (q.roof - y0) * u * u, 5 + u * 2, 6, k % 2 ? "#6ac8f8" : "#4ab8f4"); } for (let k = 0; k < 5; k++) ell(x + 2 + Math.sin(t * 20 + k * 2) * 7, q.roof - 3 - Math.abs(Math.sin(t * 13 + k)) * 6, 2, 2, "#ffffff"); const ex = q.b[0] - cam; for (let k = 0; k < 4; k++) ell(ex + 2 + k * 5, q.b[1] - 2 - Math.abs(Math.sin(t * 11 + k)) * 5, 3, 3, "#c8f4ff"); }
    }
    function rope(q, cam, t) {
      const x = q.x - cam; if (x < -90 || x > W + 20) return; const yAt = (u) => q.y + Math.sin(u * Math.PI) * (2 + Math.sin(q.sag * 9) * q.sag * 9); for (const k of [-5, q.w + 2]) { R(x + k, q.y - 8, 4, 60, O); R(x + k + 1, q.y - 7, 2, 58, "#c8a070"); } for (let k = 0; k < q.w; k++) R(x + k, yAt(k / q.w), 1, 2, k % 4 < 2 ? "#ffffff" : "#ffb0d8");
      const C = ["#ff69b4", "#4ae8f8", "#ffe14a", "#8ae06a"]; for (let k = 0; k < Math.floor(q.w / 17); k++) { const a = x + 4 + k * 17, y = yAt((4 + k * 17) / q.w) + 2, s = Math.round(Math.sin(t * 3 + k) * 1.5); R(a, y, 12, 14, O); R(a + 1, y, 10, 13, C[(k + Math.round(q.x / 16)) % 4]); R(a + 1 + s, y + 12, 10, 2, C[(k + Math.round(q.x / 16)) % 4]); if (k % 2) { R(a - 2, y, 3, 6, C[(k + Math.round(q.x / 16)) % 4]); R(a + 11, y, 3, 6, C[(k + Math.round(q.x / 16)) % 4]); } else { ell(a + 5, y + 6, 2, 2, "#ffffff"); } }
    }
    function drone(d, cam, S) {
      const x = d.x - cam, y = d.y; if (x < -140 || x > W + 140) return; const bad = d.lit && !S.hide, tx = d.tx - cam; ctx.save(); const g = ctx.createLinearGradient(0, y, 0, d.roof); g.addColorStop(0, bad ? "rgba(255,90,70,0.75)" : "rgba(255,246,170,0.7)"); g.addColorStop(1, bad ? "rgba(255,90,70,0.25)" : "rgba(255,246,170,0.18)"); ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(x - 4, y + 8); ctx.lineTo(tx - 26, d.roof); ctx.lineTo(tx + 26, d.roof); ctx.lineTo(x + 4, y + 8); ctx.fill(); ctx.restore(); ell(tx, d.roof - 1, 26, 2, bad ? "#ff8a70" : "#fff6c0");
      const f = env.game.frame % 4 < 2; for (const k of [-15, 15]) { R(x + k - 1, y - 7, 3, 6, O); R(x + k - (f ? 9 : 5), y - 8, f ? 19 : 11, 2, "#e0e4f0"); } R(x - 16, y - 2, 33, 4, O); ell(x, y + 1, 10, 7, O); ell(x, y + 1, 9, 6, "#5a6a4a"); R(x - 9, y + 3, 19, 2, "#ffc82a"); ell(x, y + 6, 4, 3, O); ell(x, y + 6, 3, 2, bad ? "#ff4a3a" : "#fff6b0"); if (bad) A.drawText(ctx, "!", x, y - 24, "#ff4a3a", { align: "center", outline: O });
    }
    function drawFoe(f, cam) {
      const x = f.x + f.w / 2 - cam, y = f.y + f.h; if (x < -40 || x > W + 40) return; if (f.k === "para") return fn.para(x, y, f.chute, Math.sin(f.t * 2), Math.floor(f.t * 5) % 2);
      const im = window.PopoChars.img(f.k, Math.floor(f.t * 6) % 2); ctx.save(); ctx.translate(Math.round(x), Math.round(y)); if (f.vx > 0) ctx.scale(-1, 1); if (f.wake > 0) ctx.globalAlpha = 0.5; ctx.drawImage(im, -Math.round(im.width / 2), -im.height); ctx.restore(); if (f.fly) { const k = f.t * 20 % 6; R(x + 15 + k, y - 13, 6, 1, "#ffffff"); R(x + 17 + k, y - 8, 8, 1, "#ffffff"); }
    }
    function tower(S, cam, t) {
      const T = S.D.tower, x0 = T.x0 * TILE - cam, x1 = (T.x1 + 1) * TILE - cam, y0 = T.roof * TILE; if (x1 < -10 || x0 > W + 10) return; const L = env.L, cy = L.camY, on = S.won, a = Math.max(y0 + 6, cy - 16), e = Math.min(L.rows * TILE, cy + H + 16), wall = on ? "#ff69b4" : "#8a5a78", hi = on ? "#ffb0dc" : "#a87890", lo = on ? "#d84a96" : "#6a4460";
      const iy0 = T.top * TILE, iy1 = T.floors[0] * TILE, ix0 = T.in[0] * TILE - cam, ix1 = (T.in[1] + 1) * TILE - cam;
      // かべ (中の へやは ぬかない → うしろに 絵を かく)
      const block = (x, y, w, h) => { const ya = Math.max(y, a), yb = Math.min(y + h, e); if (yb > ya) R(x, ya, w, yb - ya, wall); };
      block(x0, y0, x1 - x0, iy0 - y0); block(x0, iy1, x1 - x0, e - iy1); block(ix1, iy0, x1 - ix1, iy1 - iy0); for (const [q, b] of T.left) block(x0, q * TILE, ix0 - x0, (b - q) * TILE);
      if (e > iy0 && a < iy1) { // へやの 中
        const ya = Math.max(iy0, a), yb = Math.min(iy1, e); R(ix0, ya, ix1 - ix0, yb - ya, "#3a2450"); for (let y = Math.floor(ya / 16) * 16; y < yb; y += 16) for (let k = 0; k < 19; k++) if (y >= iy0 && (k + y / 16) % 2) R(ix0 + k * 16, y, 16, 16, "#40285a"); const ex = S.ele.x - cam, ew = S.ele.w; R(ex - 2, ya, ew + 4, yb - ya, "#241638"); for (const k of [6, ew - 9]) { R(ex + k, ya, 3, S.ele.y - ya, "#6a6c84"); for (let y = ya + ((t * 0) % 8); y < S.ele.y; y += 8) R(ex + k, y, 3, 1, "#a8acc0"); } for (const k of [-4, ew + 1]) R(ex + k, ya, 3, yb - ya, "#ff8ac8");
        for (let n = 0; n < T.floors.length; n++) { const y = T.floors[n] * TILE; A.drawText(ctx, n === 0 ? "1F" : n === T.floors.length - 1 ? "TOP" : n * 10 + "F", ex + ew / 2, y - 62, "#ffe14a", { align: "center", outline: O }); for (const q of [T.in[0] + 1, T.in[1] - 2]) { const X = q * TILE - cam; R(X, y - 34, 28, 34, O); R(X + 1, y - 33, 26, 33, "#8a5a78"); R(X + 13, y - 33, 2, 33, O); R(X + 4, y - 40, 20, 5, O); R(X + 5, y - 39, 18, 3, S.ele.n === n ? "#6aff8a" : "#4a3a5a"); } }
      }
      for (let r = 0; ; r++) { const y = y0 + 22 + r * 26; if (y > e) break; if (y < a - 20) continue; for (let q = ix1 + 14; q < x1 - 18; q += 24) { const h = hash(Math.round(q + cam), r); R(q - 1, y - 1, 16, 17, O); R(q, y, 14, 15, on || h < 0.45 ? "#ffe9a0" : "#3a2450"); R(q + 7, y, 1, 15, O); } if (y < iy0 - 20 || y > iy1 + 10) for (let q = x0 + 12; q < ix1; q += 24) { R(q - 1, y - 1, 16, 17, O); R(q, y, 14, 15, on || hash(Math.round(q + cam), r) < 0.45 ? "#ffe9a0" : "#3a2450"); R(q + 7, y, 1, 15, O); } }
      for (const [x, w, c] of [[x0, 2, O], [x1 - 2, 2, O], [x0 + 2, 2, hi], [x1 - 5, 3, lo]]) for (const [q, b] of x < x0 + 5 ? [[T.roof, T.top], ...T.left, [T.floors[0], L.rows]] : [[T.roof, L.rows]]) { const ya = Math.max(q * TILE, a), yb = Math.min(b * TILE, e); if (yb > ya) R(x, ya, w, yb - ya, c); }
      for (const [fx0, fx1, r] of T.ledges) { const X = fx0 * TILE - cam, w = (fx1 - fx0 + 1) * TILE; R(X, r * TILE, w, 16, O); R(X, r * TILE + 1, w, 5, "#ffd0e8"); R(X, r * TILE + 6, w, 9, "#b86a98"); }
      R(ix0, iy1, ix1 - ix0, 5, "#ffd0e8"); R(x0 - 3, y0, x1 - x0 + 6, 7, O); R(x0 - 2, y0 + 1, x1 - x0 + 4, 3, "#ffe0f0"); R(x0 - 2, y0 + 4, x1 - x0 + 4, 2, on && Math.floor(t * 8) % 2 ? "#ffffff" : PINK);
      const E = S.ele, X = E.x - cam; R(X, E.y, E.w, 9, O); R(X + 1, E.y + 1, E.w - 2, 3, "#ffe14a"); R(X + 1, E.y + 4, E.w - 2, 4, "#c89a2a"); for (let k = 0; k < E.w - 4; k += 10) R(X + 3 + k, E.y + 4, 5, 4, "#2a2038");
      // のれる ゴンドラ
      const G = S.gon, gx = G.x - cam; for (const k of [5, G.w - 7]) { const top = y0 - 34; for (let q = 0; q < 24; q++) { const u = q / 24, yy = top + (G.y - 26 - top) * u, xx = G.x0 - cam + k + (gx - (G.x0 - cam)) * u; R(xx, yy, 1, (G.y - 26 - top) / 24 + 1, "#e0e4f0"); } R(gx + k - 1, G.y - 26, 3, 26, O); } R(G.x0 - cam - 2, y0 - 38, x0 - (G.x0 - cam) + 26, 5, O); R(G.x0 - cam - 1, y0 - 37, x0 - (G.x0 - cam) + 24, 3, "#8a8ca0"); R(gx, G.y - 14, G.w, 2, "#c8ccd8"); R(gx, G.y, G.w, 10, O); R(gx + 1, G.y + 1, G.w - 2, 3, "#8af4ff"); R(gx + 1, G.y + 4, G.w - 2, 5, "#3a8ab8"); R(gx + G.w - 22, G.y - 9, 9, 9, O); R(gx + G.w - 21, G.y - 8, 7, 7, "#ffc82a"); R(gx + G.w - 20, G.y - 8, 5, 2, "#ffffff");
      cross(S, cam, t); for (const [x, y] of S.won ? [] : T.gate) { const q = x * TILE - cam, v = y * TILE; R(q, v, 16, 16, O); R(q + 1, v + 1, 14, 14, "#5a5c74"); for (let k = 0; k < 14; k += 4) R(q + 1, v + 2 + k, 14, 1, "#8a8ca4"); R(q + 6, v + 5, 4, 6, "#ffc82a"); }
    }
    function cross(S, cam, t) { // てっぺんの かんばん: × → ポポの かお
      const X = S.x, y0 = S.D.tower.roof * TILE, sh = X.flash > 0 ? Math.sin(X.flash * 70) * 3 : 0, x = X.x - cam + sh; for (const k of [-8, X.w + 4]) { R(x + k, X.y - 6, 5, y0 - X.y + 6, O); R(x + k + 1, X.y - 5, 3, y0 - X.y + 5, "#8a8ca4"); } R(x - 8, X.y - 8, X.w + 17, 5, O); R(x - 7, X.y - 7, X.w + 15, 3, "#8a8ca4");
      const cx = x + 32, cy = X.y + 21; if (!S.won) { R(x, X.y - 2, X.w, X.h + 2, O); R(x + 1, X.y - 1, X.w - 2, X.h, X.flash > 0 ? "#ffffff" : "#f0f0f4"); for (let k = -15; k <= 15; k++) for (const d of [-1, 1]) R(cx + k - 3, cy + k * d - 2, 7, 5, "#e8303a"); if (X.hp < 3) for (let k = 0; k < 26; k++) R(x + 8 + k * 0.7 + (k % 5), X.y + X.h - k, 1, 2, O); if (X.hp < 2) for (let k = 0; k < 30; k++) R(x + 58 - k * 0.8 - (k % 6), X.y + X.h - k, 1, 2, O); if (Math.floor(t * 3) % 2) for (let d = 0; d < 6; d++) R(cx - d, X.y + X.h + 6 + d, d * 2 + 1, 1, "#ffe14a"); }
      else { const p = 0.3 + Math.sin(t * 6) * 0.12; ctx.globalAlpha = p; ell(cx, cy, 44, 36, PINK); ctx.globalAlpha = 1; ell(cx, cy + 2, 26, 22, O); ell(cx, cy + 2, 25, 21, PINK); ell(cx, cy, 13, 13, O); ell(cx, cy, 12, 12, "#ffffff"); R(cx - 2, cy - 6, 6, 12, O); for (const k of [-13, 13]) { R(cx + k - 2, cy - 31, 5, 13, O); R(cx + k - 1, cy - 30, 3, 13, "#b46af0"); ell(cx + k, cy - 33, 4, 4, O); ell(cx + k, cy - 33, 3, 3, Math.floor(t * 5 + k) % 2 ? "#ffffff" : "#d8a8ff"); } }
    }
    function draw() {
      const L = env.L, S = L.okujo, D = S.D, cam = Math.round(L.cam), t = S.t, cy = L.camY; for (const b of D.blds) building(b, cam, cy);
      for (const [x, y, w, dir] of D.stairs) { const X = x * TILE - cam, Y = y * TILE, n = w * TILE; if (X < -80 || X > W + 20) continue; R(X, Y, n, 7, O); R(X + 1, Y + 1, n - 2, 2, "#ffb08a"); R(X + 1, Y + 3, n - 2, 3, "#8a4a4a"); for (let k = 2; k < n; k += 7) R(X + k, Y - 11, 1, 11, "#c87a6a"); R(X, Y - 12, n, 2, "#c87a6a"); for (let k = 0; k < 40; k++) R(dir > 0 ? X + 4 + k : X + n - 6 - k, Y + 47 - k, 5, 2, k % 5 < 3 ? "#8a4a4a" : O); }
      for (const q of S.tanks) { water(q, cam, t); tank(q, cam); } for (const q of S.ropes) rope(q, cam, t); tower(S, cam, t);
      const b = S.blimp; if (b.x - cam > -140 && b.x - cam < W + 40) ctx.drawImage(fn.blimp(1, 0, Math.floor(t * 8) % 2), Math.round(b.x - 15 - cam), Math.round(b.y - 2));
      for (const f of S.foes) drawFoe(f, cam);
    }
    function front() { // かんばんは ポポの 前。光も 前
      const S = env.L.okujo, cam = Math.round(env.L.cam); for (const q of S.signs) { const x = q.x - cam; if (x + q.w < -10 || x > W + 10) continue; for (const k of [5, q.w - 8]) R(x + k, q.y - 10, 3, 10, O); R(x, q.y - 40, q.w, 32, O); R(x + 1, q.y - 39, q.w - 2, 30, q.c); R(x + 1, q.y - 39, q.w - 2, 2, "#ffffff"); A.drawText(ctx, q.c === PINK ? "POPO" : "PIZZA", x + q.w / 2, q.y - 27, "#ffffff", { align: "center", outline: O }); }
      for (const d of S.drones) drone(d, cam, S); if (S.hide && S.drones.some((d) => Math.abs(d.x - env.player.x) < 260)) A.drawText(ctx, "SAFE", env.player.x + 9 - cam, env.player.y - 24, "#8affa0", { align: "center", outline: O });
    }
    function hud() {
      const S = env.L.okujo; if (S.says) { ctx.globalAlpha = 0.72; R(0, H - 27, W, 22, "#1a1030"); ctx.globalAlpha = 1; } if (S.says) fn.say(S.says.s, W / 2, H - 22); if (S.alarm > 0 && Math.floor(S.t * 6) % 2) A.drawText(ctx, "ALERT!", W / 2, 34, "#ff5a4a", { align: "center", outline: O });
      if (S.neon > 0 && S.neon < 1.2) { ctx.globalAlpha = 0.5 * (1 - S.neon / 1.2); R(0, 0, W, H, "#ffb0dc"); ctx.globalAlpha = 1; }
    }
    return { building, init, move, update, draw, front, hud, tank, drone };
  }
  window.PopoOkujo = { create };
})();
