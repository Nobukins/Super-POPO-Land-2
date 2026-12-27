// 5-4 そらの だいくうせん の キャラ (湊の アイデア)
//   ロケットン: 画面の 右から まっすぐ とんでくる。上から ふめる (絵は js/chars2.js)
//   ドッグファイター: いぬの かおの 戦闘機。ワン! と ないてから 弾を うち、Uターンして もどってくる。上から ふめる
//   ブリンプ: のんびり ひこうせん。せなかに のれる。下に いると ばくだんを おとす。mode: "bomb" うろうろ / "ferry" いったりきたり / "ride" のると 出発
// levels.js で b.dog = { rockets: [{ x0, x1, every, ys }], planes: [{ at, y, passes }], blimps: [{ x, y, mode, range }] }
(() => {
  "use strict";
  function create(env) {
    const { ctx, W, H, A, Snd, TILE, fn } = env;
    const O = A.OUTLINE, WARN = 0.85, ROCKET = 125, PLANE = 120;
    const R = (g, x, y, w, h, c) => { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), w, h); };
    const ell = (g, x, y, rx, ry, c) => { g.fillStyle = c; for (let d = -Math.floor(ry); d <= ry; d++) { const q = Math.round(rx * Math.sqrt(Math.max(0, 1 - (d / (ry + 0.5)) ** 2))); g.fillRect(Math.round(x) - q, Math.round(y) + d, q * 2 + 1, 1); } };

    // ---------------------------------------------------------------- はじまり
    function init(lv) {
      const D = lv.dog, L = env.L;
      if (!D) { L.dog = null; return; }
      L.dog = {
        t: 0, zones: D.rockets.map((z) => ({ ...z, cd: 0.5, n: 0 })), rockets: [], shots: [], bombs: [], blasts: [],
        planes: D.planes.map((q) => ({ ...q, state: "wait", t: 0, n: 0 })),
        blimps: D.blimps.map((q) => {
          const lf = { x: q.x * TILE, y: q.y * TILE, x0: q.x * TILE, y0: q.y * TILE, w: 64, h: 8, axis: "blimp", range: (q.range || 0) * TILE, speed: 1, t: 0, dx: 0, dy: 0, art: null, mode: q.mode, sink: 0, cd: 1.2, go: false, v: 0, dir: 1, wow: 0 };
          L.lifts.push(lf); return lf;
        }),
      };
    }
    // ブリンプの うごき (updateLifts から)
    function moveBlimp(lf, dt) {
      const L = env.L, p = env.player, on = p.onLift === lf;
      let nx = lf.x;
      lf.wow = Math.max(0, lf.wow - dt);
      if (lf.mode === "ride") {
        if (on && !lf.go) { lf.go = true; lf.wow = 1; Snd.play("ufo"); }
        const end = lf.x0 + lf.range;
        lf.v += ((lf.go && lf.x < end ? 64 : 0) - lf.v) * Math.min(1, dt * 2.5);
        nx = Math.min(end, lf.x + lf.v * dt);
        // おいていかれた 時は もとの ばしょに もどって くる
        if (lf.go && !on && p.onGround && p.x < lf.x - W * 0.7) { nx = lf.x0; lf.go = false; lf.v = 0; }
      } else {
        const k = 0.5 - Math.cos(lf.t * (lf.mode === "ferry" ? 1.05 : 0.6)) / 2;
        nx = lf.x0 + k * lf.range;
      }
      lf.sink += ((on ? 4 : 0) - lf.sink) * Math.min(1, dt * 8);
      const ny = Math.round(lf.y0 + lf.sink + Math.sin(lf.t * 1.6) * 2);
      lf.dx = nx - lf.x; lf.dy = ny - lf.y; lf.x = nx; lf.y = ny;
      if (Math.abs(lf.dx) > 0.05) lf.dir = lf.dx > 0 ? 1 : -1;
      // せなかの 上で ジャンプしても おいていかれない
      if (!on && lf.mode === "ride" && lf.go && !p.onGround && env.game.mode === "play" && p.x + p.w > lf.x - 10 && p.x < lf.x + lf.w + 10 && p.y + p.h <= lf.y + 2 && !fn.overlapsSolid(p.x + lf.dx, p.y, p.w, p.h)) p.x += lf.dx;
    }

    // ---------------------------------------------------------------- うごき (ポポの あとに よぶ)
    const stomped = (p, o) => p.vy > 0 && p.y + p.h - o.y < 13;
    function boom(x, y, hurts) {
      env.L.dog.blasts.push({ x, y, t: 0, hurts }); Snd.play("explode"); fn.puff(x, y, 6, "#ffd23a"); fn.puff(x, y, 5, "#ff8a2a");
    }
    function update(dt) {
      const L = env.L, D = L.dog, p = env.player, play = env.game.mode === "play", cam = L.cam, px = p.x + p.w / 2;
      D.t += dt;
      const solid = (x, y) => fn.isSolid(fn.tileAt(Math.floor(x / TILE), Math.floor(y / TILE)));
      const touch = (o, hit) => { // ふむ / スター / ぶつかる
        if (!play || !fn.overlap(p, o)) return;
        if (p.star > 0) hit(); else if (stomped(p, o)) { hit(); fn.stompBounce(); Snd.play("stomp"); } else fn.hurt();
      };
      // ロケットン
      if (play) for (const z of D.zones) {
        if (px < z.x0 * TILE || px > z.x1 * TILE) continue;
        z.cd -= dt;
        if (z.cd <= 0) { z.cd = z.every; D.rockets.push({ warn: WARN, x: 0, y: z.ys[z.n++ % z.ys.length] * TILE + 2, w: 34, h: 14, t: 0 }); Snd.play("select"); }
      }
      for (const r of D.rockets) {
        r.t += dt;
        if (r.warn > 0) { r.warn -= dt; r.x = cam + W + 6; continue; }
        r.x -= ROCKET * dt;
        if (r.x < cam - 60) { r.dead = true; continue; }
        if (solid(r.x + 2, r.y + 7)) { r.dead = true; boom(r.x + 6, r.y + 7, false); continue; }
        touch(r, () => { r.dead = true; fn.addScore(300, r.x, r.y - 8); boom(r.x + 17, r.y + 7, false); });
      }
      // ドッグファイター
      for (const f of D.planes) {
        f.t += dt;
        const go = (s) => { f.state = s; f.t = 0; };
        if (f.state === "wait") { if (px > (f.at + 6) * TILE) go("gone"); /* はたから やりなおした 時、前の 分は もう こない */ else if (play && px > f.at * TILE) { f.dir = -1; f.w = 34; f.h = 16; f.yy = f.y * TILE; go("warn"); Snd.play("select"); } }
        else if (f.state === "warn") {
          f.x = f.dir < 0 ? cam + W + 10 : cam - 50; f.y = f.yy;
          if (f.t > WARN) { f.shot = 0; go("fly"); Snd.play("ufo"); }
        } else if (f.state === "fly") {
          f.x += f.dir * PLANE * dt; f.y = f.yy + Math.sin(f.t * 3) * 6;
          // 画面に 入ったら ワン! → 3 れんぱつ
          if (f.shot === 0 && f.t > 0.35) { f.shot = 1; f.st = f.t; Snd.play("wan"); }
          if (f.shot > 0 && f.shot < 4 && f.t - f.st > 0.3 + f.shot * 0.13) { f.shot++; D.shots.push({ x: f.dir < 0 ? f.x - 8 : f.x + f.w, y: f.y + 10, w: 8, h: 4, vx: f.dir * 190 }); Snd.play("shot"); }
          touch(f, () => { fn.addScore(800, f.x, f.y - 8); f.vy = -120; go("fall"); });
          if (f.state === "fly" && (f.dir < 0 ? f.x < cam - 60 : f.x > cam + W + 30)) { f.n++; f.dir = -f.dir; if (f.n >= f.passes) go("gone"); else { f.yy = f.y0 = Math.max(56, Math.min(156, p.y + (f.n % 2 ? -26 : 2))); go("rest"); } }
        } else if (f.state === "rest") { if (f.t > 0.9) { go("warn"); Snd.play("select"); } }
        else if (f.state === "fall") {
          f.vy += 420 * dt; f.y += f.vy * dt; f.x += f.dir * 70 * dt;
          if (Math.floor(f.t * 20) !== Math.floor((f.t - dt) * 20)) fn.puff(f.x + 17, f.y + 4, 1, "#6a6a7a");
          if (f.y > H + 20) go("gone"); else if (solid(f.x + 17, f.y + 14)) { boom(f.x + 17, f.y + 8, false); for (let k = 0; k < 3; k++) fn.addCoin(f.x + k * 10, f.y - 8); go("gone"); }
        }
      }
      for (const s of D.shots) {
        s.x += s.vx * dt;
        if (s.x < cam - 20 || s.x > cam + W + 20 || solid(s.x + 4, s.y + 2)) { s.dead = true; continue; }
        if (play && fn.overlap(p, s)) { s.dead = true; fn.hurt(); }
      }
      // ブリンプの ばくだん: ポポが 下に いる 時だけ
      for (const lf of D.blimps) {
        if (lf.mode !== "bomb") continue;
        const under = play && Math.abs(px - lf.x - 32) < 80 && p.y > lf.y + 24;
        lf.cd = under ? lf.cd - dt : Math.max(lf.cd, 0.5);
        if (lf.cd <= 0) { lf.cd = 1.7; lf.wow = 0.4; D.bombs.push({ x: lf.x + 27, y: lf.y + 42, w: 10, h: 10, vy: 20, t: 0 }); Snd.play("tane"); }
      }
      for (const b of D.bombs) {
        b.t += dt; b.vy = Math.min(190, b.vy + 260 * dt); b.y += b.vy * dt;
        if (b.y > H + 20) { b.dead = true; continue; }
        if (solid(b.x + 5, b.y + 10) || (play && fn.overlap(p, b))) { b.dead = true; boom(b.x + 5, b.y + 4, true); }
      }
      for (const b of D.blasts) { b.t += dt; if (b.hurts && play && b.t < 0.18 && fn.overlap(p, { x: b.x - 15, y: b.y - 14, w: 30, h: 26 })) fn.hurt(); }
      for (const k of ["rockets", "shots", "bombs"]) D[k] = D[k].filter((o) => !o.dead);
      D.blasts = D.blasts.filter((b) => b.t < 0.4);
    }

    // ---------------------------------------------------------------- 絵
    const cache = {};
    function planeImg(frame, dir) { // 左むきで かいて、右むきは うらがえし
      const k = frame + "|" + dir;
      if (cache[k]) return cache[k];
      const c = document.createElement("canvas"); c.width = 52; c.height = 30; const g = c.getContext("2d");
      if (dir > 0) { g.translate(52, 0); g.scale(-1, 1); }
      const fire = 5 + frame * 4;
      R(g, 45, 13, fire > 7 ? 7 : fire, 6, "#ff8a2a"); R(g, 45, 15, fire > 7 ? 5 : 3, 2, "#fff6a0");
      for (let q = 0; q < 11; q++) { R(g, 33 + q * 0.6, 12 - q, 11 - q * 0.45, 1, O); R(g, 34 + q * 0.6, 12 - q, 9 - q * 0.45, 1, q > 7 ? "#ff5a4a" : "#6a86b8"); } // しっぽの はね
      ell(g, 27, 16, 20, 7, O); ell(g, 27, 16, 19, 6, "#8aa8d8"); ell(g, 27, 13, 16, 2, "#c8dcf8"); R(g, 14, 20, 28, 2, "#5a78a8");
      R(g, 42, 11, 4, 10, O); R(g, 43, 12, 2, 8, "#5a5a6e");
      ell(g, 26, 8, 6, 4, O); ell(g, 26, 8, 5, 3, "#a8f0ff"); R(g, 23, 6, 3, 1, "#ffffff"); // まど
      for (let q = 0; q < 8; q++) { R(g, 21 + q * 1.6, 18 + q, 15 - q, 1, O); R(g, 22 + q * 1.6, 18 + q, 13 - q, 1, q > 5 ? "#ff5a4a" : "#a8c0e8"); } // つばさ
      // いぬの かお
      ell(g, 11, 15, 8, 7, O); ell(g, 11, 15, 7, 6, "#f0c080"); ell(g, 5, 18, 5, 4, O); ell(g, 5, 18, 4, 3, "#fff0d8");
      R(g, 0, 15, 4, 3, O); R(g, 1, 15, 1, 1, "#ffffff"); // はな
      R(g, 7, 10, 5, 6, "#ffffff"); R(g, 7, 11, 2, 5, O); R(g, 6, 8, 3, 2, O); R(g, 9, 9, 3, 1, O); // おこった 目
      R(g, 3, 20, 6, 1, O); R(g, 5, 21, 2, 2, "#ff6a8a");
      ell(g, 16, 13 + frame, 3, 6, O); ell(g, 16, 13 + frame, 2, 5, "#a8683a"); // みみ
      return (cache[k] = c);
    }
    function blimpImg(dir, wow, frame) {
      const k = "b" + dir + wow + frame;
      if (cache[k]) return cache[k];
      const c = document.createElement("canvas"); c.width = 100; c.height = 52; const g = c.getContext("2d");
      const flip = dir < 0; // しっぽは うしろ
      g.save(); if (flip) { g.translate(100, 0); g.scale(-1, 1); }
      for (const s of [-1, 1]) for (let q = 0; q < 12; q++) { R(g, 4 + q * 0.4, 19 + s * (4 + q), 15 - q * 0.6, 1, O); if (q < 11) R(g, 5 + q * 0.4, 19 + s * (4 + q), 13 - q * 0.6, 1, "#ffb03a"); }
      R(g, 1, frame ? 10 : 15, 3, frame ? 18 : 8, "#d8dce8"); R(g, 3, 17, 5, 4, O); // プロペラ
      g.restore();
      R(g, 36, 36, 28, 11, O); R(g, 37, 36, 26, 10, "#a8683a"); R(g, 37, 44, 26, 2, "#7a4424"); for (const x of [40, 48, 56]) R(g, x, 38, 5, 4, "#a8f0ff"); // ゴンドラ
      ell(g, 50, 20, 44, 18, O); ell(g, 50, 20, 43, 17, "#ff7a6a");
      g.save(); g.globalCompositeOperation = "source-atop";
      g.beginPath(); g.rect(0, 28, 100, 10); g.clip(); ell(g, 50, 20, 43, 17, "#d84a58"); g.restore();
      for (const x of [24, 76]) for (let y = -17; y <= 17; y++) { const q = 43 * Math.sqrt(1 - (y / 17.5) ** 2); if (Math.abs(x - 50) + 4 < q) R(g, x - 3 + Math.sign(x - 50) * (1 - (y / 17) ** 2) * 3, 20 + y, 7, 1, y > 7 ? "#e0c8a8" : "#fff0d8"); }
      R(g, 34, 6, 20, 2, "#ffc0b0"); R(g, 18, 2, 64, 3, O); R(g, 19, 2, 62, 2, "#ffe14a"); // せなかの デッキ
      const e = flip ? -5 : 5;
      for (const x of [40, 55]) { R(g, x + e - 1, 10, 9, 14, O); R(g, x + e, 11, 7, 12, "#ffffff"); if (wow) R(g, x + e + 2, 15, 3, 4, O); else { R(g, x + e + (flip ? 1 : 3), 15, 3, 7, O); R(g, x + e, 11, 7, 3, "#d84a58"); } } // ねむそうな 目
      if (wow) { ell(g, 52 + e, 28, 3, 3, O); ell(g, 52 + e, 28, 2, 2, "#a82a4a"); } else { R(g, 47 + e, 28, 9, 1, O); R(g, 46 + e, 27, 1, 1, O); R(g, 56 + e, 27, 1, 1, O); }
      R(g, 34 + e, 24, 4, 3, "#ffb0a0"); R(g, 64 + e, 24, 4, 3, "#ffb0a0");
      return (cache[k] = c);
    }
    function mark(right, y) { // 「くるぞ!」の しるし
      if (Math.floor(env.game.frame / 5) % 2) return;
      const x = right ? W - 17 : 3;
      R(ctx, x, y - 1, 14, 16, O); R(ctx, x + 1, y, 12, 14, "#ff3a3a"); R(ctx, x + 5, y + 2, 3, 6, "#ffffff"); R(ctx, x + 5, y + 10, 3, 2, "#ffffff");
    }
    const WAN = ["#####.#...#..#", "#...#..#..#..#", "#...#.....#..#", "....#.....#..#", "...#.....#....", ".##...###....#"]; // ワン!
    function wan(x, y) {
      x = Math.max(2, Math.min(W - 24, Math.round(x - 10))); y = Math.round(y);
      R(ctx, x, y - 8, 21, 12, O); R(ctx, x + 1, y - 7, 19, 10, "#ffffff"); R(ctx, x + 8, y + 4, 4, 2, O); R(ctx, x + 9, y + 3, 2, 2, "#ffffff");
      WAN.forEach((r, q) => [...r].forEach((c, k) => { if (c === "#") R(ctx, x + 3 + k, y - 5 + q, 1, 1, "#d8342a"); }));
    }
    function draw() {
      const L = env.L, D = L.dog, cam = L.cam, f2 = Math.floor(env.game.frame / 5) % 2;
      for (const lf of D.blimps) { const x = Math.round(lf.x - 18 - cam); if (x > -110 && x < W + 10) ctx.drawImage(blimpImg(lf.dir, lf.wow > 0 ? 1 : 0, f2), x, lf.y - 2); }
      for (const b of D.bombs) { const x = b.x - cam; ell(ctx, x + 5, b.y + 5, 6, 6, O); ell(ctx, x + 5, b.y + 5, 5, 5, "#4a4a62"); R(ctx, x + 2, b.y + 2, 2, 2, "#ffffff"); R(ctx, x + 4, b.y - 4, 2, 3, "#a8683a"); R(ctx, x + 4, b.y - 6, 3, 3, f2 ? "#ffe14a" : "#ff5a3a"); }
      for (const r of D.rockets) {
        if (r.warn > 0) { mark(true, r.y); continue; }
        const im = window.PopoChars.img("rocketon", f2); ctx.drawImage(im, Math.round(r.x - 2 - cam), Math.round(r.y - 3));
      }
      for (const f of D.planes) {
        if (f.state === "fly" && f.shot > 0 && f.t - f.st < 0.75) wan(f.x + (f.dir < 0 ? 4 : 26) - cam, f.y - 12);
        if (f.state === "warn") mark(f.dir < 0, f.yy);
        else if (f.state === "fly") ctx.drawImage(planeImg(f2, f.dir), Math.round(f.x - 7 - cam), Math.round(f.y - 6));
        else if (f.state === "fall") { ctx.save(); ctx.translate(Math.round(f.x + 17 - cam), Math.round(f.y + 8)); ctx.rotate(Math.round(f.t * 10) * Math.PI / 4 * f.dir); ctx.drawImage(planeImg(f2, f.dir), -26, -15); ctx.restore(); }
      }
      for (const s of D.shots) { R(ctx, s.x - cam - 1, s.y - 1, 10, 6, O); R(ctx, s.x - cam, s.y, 8, 4, "#ffd23a"); R(ctx, s.x - cam + 2, s.y + 1, 4, 2, "#ffffff"); }
      for (const b of D.blasts) { const r = 6 + b.t * 34, x = b.x - cam; if (b.t > 0.28 && f2) continue; ell(ctx, x, b.y, r, r, "#ff8a2a"); ell(ctx, x, b.y, r * 0.7, r * 0.7, "#ffe14a"); ell(ctx, x, b.y, r * 0.35, r * 0.35, "#ffffff"); }
    }
    // ゆうやけの 空と、とおくの へんたい
    function back() {
      const g = ctx.createLinearGradient(0, 0, 0, H);
      g.addColorStop(0, "rgba(70,40,130,0.62)"); g.addColorStop(0.55, "rgba(255,110,90,0.55)"); g.addColorStop(1, "rgba(255,200,90,0.55)");
      ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
      const t = env.L.dog.t, base = W + 60 - (t * 22 + env.L.cam * 0.15) % (W + 160);
      for (const [dx, dy] of [[0, 0], [16, -8], [16, 8], [32, -16], [32, 16]]) { const x = base + dx, y = 58 + dy; R(ctx, x, y, 8, 2, "#5a3068"); R(ctx, x + 3, y - 2, 3, 6, "#5a3068"); R(ctx, x + 9, y, 10, 1, "rgba(255,240,220,0.5)"); }
    }
    return { init, moveBlimp, update, draw, back };
  }
  window.PopoDogfight = { create };
})();
