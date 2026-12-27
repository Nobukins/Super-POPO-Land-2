// 5-4 そらの だいくうせん の キャラ (湊の アイデア)
//   ロケットン: 画面の 右から まっすぐ とんでくる。上から ふめる (絵は js/chars2.js)
//   ドッグファイター: いぬの かおの 戦闘機。ワン! と ないてから 弾を うち、Uターンして もどってくる。上から ふめる
//   ブリンプ: のんびり ひこうせん。せなかに のれる。下に いると ばくだんを おとす。mode: "bomb" うろうろ / "ferry" いったりきたり / "ride" のると 出発
//   ロケッター: ロケットンを よこに ながーく のばした なかま。前から とんでくる。せなかに のれる (はなさきに ぶつかると コツンと おしかえされる)
// levels.js で b.dog = { rockets: [{ x0, x1, every, ys }], planes: [{ at, y, passes }], blimps: [{ x, y, mode, range }], longs: { x0, x1, up, y, n } }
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
        t: 0, dusk: !!D.dusk, zones: D.rockets.map((z) => ({ ...z, cd: 0.5, n: 0 })), rockets: [], shots: [], bombs: [], blasts: [],
        planes: D.planes.map((q) => ({ ...q, state: "wait", t: 0, n: 0 })),
        blimps: D.blimps.map((q) => {
          const lf = { x: q.x * TILE, y: q.y * TILE, x0: q.x * TILE, y0: q.y * TILE, w: 64, h: 8, axis: "blimp", range: (q.range || 0) * TILE, speed: 1, t: 0, dx: 0, dy: 0, art: null, mode: q.mode, sink: 0, cd: 1.2, go: false, v: 0, dir: 1, wow: 0 };
          L.lifts.push(lf); return lf;
        }),
      };
      initLongs(D.longs);
    }
    // ロケッター: x1 から x0 へ、おなじ 間かくで つぎつぎ とんでくる。up より 左では 空へ のぼって いく
    const LONG = { w: 98, speed: 44 };
    function initLongs(q) {
      const L = env.L; L.dog.longs = [];
      if (!q) return;
      const range = (q.x1 - q.x0) * TILE;
      for (let i = 0; i < q.n; i++) {
        const lf = { q, range, off: i * range / q.n, x: 0, y: 0, x0: 0, y0: q.y * TILE + (i % 2 ? 4 : -4), w: LONG.w, h: 8, axis: "rocketter", speed: 1, t: 0, dx: 0, dy: 0, art: null, wow: 0 };
        moveLong(lf, 0); L.lifts.push(lf); L.dog.longs.push(lf);
      }
    }
    function moveLong(lf, dt) {
      const p = env.player, nx = lf.q.x1 * TILE - (lf.t * LONG.speed + lf.off) % lf.range, up = Math.max(0, lf.q.up * TILE - nx);
      lf.wow = Math.max(0, lf.wow - dt);
      const on = p && p.onLift === lf, ny = Math.round(lf.y0 + Math.sin(lf.t * 2 + lf.off) * 2 - up * up / 90 + (on ? 2 : 0));
      lf.dx = nx - lf.x; lf.dy = ny - lf.y; lf.x = nx; lf.y = ny;
      if (Math.abs(lf.dx) > 40) { lf.dx = lf.dy = 0; if (on) p.onLift = null; } // さいしょに もどった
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
      // ロケッターの はなさき (上に いる 時は へいき)
      for (const lf of D.longs) {
        const nose = { x: lf.x - 4, y: lf.y + 5, w: 10, h: 9 };
        if (!play || p.onLift === lf || p.y + p.h < lf.y + 7 || !fn.overlap(p, nose)) continue;
        if (!lf.wow) Snd.play("bump");
        lf.wow = 0.3; p.vx = -110; if (p.vy < 0) p.vy *= 0.5; // コツン! と おしかえす (いたくは ない)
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
        if (lf.cd <= 0) { lf.cd = 1.7; lf.wow = 0.4; D.bombs.push({ x: lf.x + (lf.dir > 0 ? 37 : 17), y: lf.y + 52, w: 10, h: 10, vy: 0, t: 0 }); Snd.play("tane"); }
      }
      for (const b of D.bombs) {
        b.t += dt; b.vy = Math.min(190, b.vy + 190 * dt); b.y += b.vy * dt;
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
    // ブリンプ: 湊の スケッチ (はなの まるい キャップ・2 本の おび・Krain の 文字・はね 2 まい・まどに かおの ある ゴンドラ) と、さいしょの ドット絵 (赤と クリーム色・黄色い デッキ・プロペラ・びっくり顔) の まんなか
    const GLYPH = {
      K: ["##..##", "##.##.", "####..", "###...", "####..", "##.##.", "##..##", "##..##"],
      r: ["......", "......", "##.##", "#####", "###..", "##...", "##...", "##..."],
      a: ["......", "......", ".####.", "....##", ".#####", "##..##", "##..##", ".#####"],
      i: ["##", "##", "..", "##", "##", "##", "##", "##"],
      n: ["......", "......", "#####.", "######", "##..##", "##..##", "##..##", "##..##"],
    };
    function krain(g, x, y) {
      for (const pass of [0, 1]) { let cx = x; for (const ch of "Krain") { const G = GLYPH[ch]; G.forEach((r, j) => [...r].forEach((c, k) => { if (c === "#") { if (pass) R(g, cx + k, y + j, 1, 1, j < 4 ? "#fff6a0" : "#ffd23a"); else R(g, cx + k - 1, y + j - 1, 3, 3, O); } })); cx += Math.max(...G.map((r) => r.replace(/\.+$/, "").length)) + 1; } }
    }
    function blimpImg(dir, wow, frame) { // 左むきで かく (文字だけ うらがえさない)
      const k = "b" + dir + wow + frame;
      if (cache[k]) return cache[k];
      const c = document.createElement("canvas"); c.width = 112; c.height = 62; const g = c.getContext("2d");
      g.save(); if (dir > 0) { g.translate(112, 0); g.scale(-1, 1); }
      const poly = (pts, col) => { // かくかくの ぬりつぶし
        const ys = pts.map((q) => q[1]);
        for (let y = Math.min(...ys); y <= Math.max(...ys); y++) { const xs = []; pts.forEach((q, i) => { const n = pts[(i + 1) % pts.length]; if ((q[1] <= y + 0.5) !== (n[1] <= y + 0.5)) xs.push(q[0] + (y + 0.5 - q[1]) * (n[0] - q[0]) / (n[1] - q[1])); }); xs.sort((m, n) => m - n); for (let i = 0; i + 1 < xs.length; i += 2) R(g, xs[i], y, Math.max(1, Math.round(xs[i + 1]) - Math.round(xs[i])), 1, col); }
      };
      // はね 2 まい と プロペラ
      poly([[82, 14], [101, 3], [108, 6], [106, 21], [96, 24]], O); poly([[84, 15], [101, 5], [106, 7], [104, 20], [95, 22]], "#ffb03a");
      poly([[78, 38], [96, 28], [105, 40], [101, 47], [86, 46]], O); poly([[80, 38], [96, 30], [103, 40], [100, 45], [87, 44]], "#ffb03a");
      R(g, 98, 24, 8, 3, O); R(g, 106, frame ? 17 : 22, 3, frame ? 17 : 7, "#d8dce8");
      // からだ
      const cx = 51, cy = 24, rx = 48, ry = 21;
      const half = (y, gx, gy) => { const q = 1 - ((y - cy) / (gy + 0.5)) ** 2; return q < 0 ? -1 : gx * Math.sqrt(q); };
      for (let y = cy - ry; y <= cy + ry; y++) { const q = Math.round(half(y, rx, ry)); if (q >= 0) R(g, cx - q, y, q * 2 + 1, 1, O); }
      for (let y = cy - ry + 1; y < cy + ry; y++) {
        const q = Math.round(half(y, rx - 1, ry - 1)); if (q < 0) continue;
        const d = (y - cy) / ry, bulge = Math.round((1 - d * d) * 5), sh = y > cy + 9, hi = y < cy - 13;
        for (let x = cx - q; x <= cx + q; x++) {
          const cap = x < 23 + Math.round((1 - ((y - cy + 5) / 20) ** 2) * 5), b1 = x - bulge >= 36 && x - bulge < 41, b2 = x - bulge >= 79 && x - bulge < 83;
          const edge = !cap && x - 1 < 23 + Math.round((1 - ((y - cy + 5) / 20) ** 2) * 5);
          R(g, x, y, 1, 1, edge ? "#a83040" : cap || b1 || b2 ? (sh ? "#e0c8a8" : "#fff0d8") : sh ? "#d84a58" : hi ? "#ff9a8a" : "#ff7a6a");
        }
      }
      R(g, 13, 14, 5, 2, "#ffffff"); R(g, 11, 17, 2, 4, "#ffffff");
      // デッキ (うしろは 台で ささえる。スケッチの 上の いた)
      poly([[62, 4], [88, 4], [88, 12], [80, 10]], O); poly([[64, 5], [87, 5], [87, 10], [80, 9]], "#c8904a");
      for (const x of [27, 34]) R(g, x, 4, 2, x < 30 ? 6 : 4, O);
      R(g, 23, 1, 66, 4, O); R(g, 24, 2, 64, 2, "#ffe14a");
      // ゴンドラ: まえは まどの かお、ドア、まど、ななめの うしろ
      poly([[21, 43], [70, 43], [60, 60], [31, 60], [26, 56], [25, 48]], O); poly([[22, 43], [67, 43], [59, 59], [32, 59], [27, 55], [26, 48]], "#a8683a");
      poly([[27, 55], [61, 55], [59, 59], [32, 59]], "#7a4424");
      ell(g, 28, 48, 10, 7, O); ell(g, 28, 48, 9, 6, "#c8f4ff"); R(g, 21, 45, 2, 3, "#ffffff"); // かおの まど
      if (wow) { for (const x of [21, 29]) { R(g, x, 43, 6, 8, O); R(g, x + 1, 44, 4, 6, "#ffffff"); R(g, x + 2, 46, 2, 2, O); } R(g, 26, 52, 4, 3, O); R(g, 27, 53, 2, 1, "#ff5a6a"); }
      else { for (const x of [23, 31]) R(g, x, 44, 2, 7, O); R(g, 26, 52, 4, 1, O); R(g, 20, 51, 2, 1, "#ff9ab0"); R(g, 34, 51, 2, 1, "#ff9ab0"); }
      R(g, 41, 45, 8, 14, O); R(g, 42, 46, 6, 12, "#ffb03a"); R(g, 43, 47, 4, 4, O); R(g, 44, 48, 2, 2, "#a8f0ff"); // ドア
      R(g, 51, 45, 10, 8, O); R(g, 52, 46, 8, 6, "#a8f0ff"); R(g, 53, 47, 2, 2, "#ffffff"); // まど
      g.restore();
      krain(g, dir > 0 ? 34 : 50, 18);
      return (cache[k] = c);
    }
    // ロケットンの 絵を 切って、しましまの ところを くりかえして のばす
    function longImg(frame) {
      const k = "long" + frame;
      if (cache[k]) return cache[k];
      const src = window.PopoChars.img("rocketon", frame), c = document.createElement("canvas"), add = 78;
      c.width = src.width + add; c.height = src.height; const g = c.getContext("2d");
      g.drawImage(src, 0, 0, 18, src.height, 0, 0, 18, src.height);
      for (let x = 0; x < add; x += 6) g.drawImage(src, 18, 0, 6, src.height, 18 + x, 0, 6, src.height);
      g.drawImage(src, 18, 0, src.width - 18, src.height, 18 + add, 0, src.width - 18, src.height);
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
      for (const lf of D.blimps) { const x = Math.round(lf.x - 24 - cam); if (x > -120 && x < W + 10) ctx.drawImage(blimpImg(lf.dir, lf.wow > 0 ? 1 : 0, f2), x, lf.y - 2); }
      for (const lf of D.longs) { const x = Math.round(lf.x - 4 - cam); if (x > -140 && x < W + 10) ctx.drawImage(longImg(f2), x, lf.y - 3); }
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
      if (!env.L.dog.dusk) return;
      const g = ctx.createLinearGradient(0, 0, 0, H);
      g.addColorStop(0, "rgba(70,40,130,0.62)"); g.addColorStop(0.55, "rgba(255,110,90,0.55)"); g.addColorStop(1, "rgba(255,200,90,0.55)");
      ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
      const t = env.L.dog.t, base = W + 60 - (t * 22 + env.L.cam * 0.15) % (W + 160);
      for (const [dx, dy] of [[0, 0], [16, -8], [16, 8], [32, -16], [32, 16]]) { const x = base + dx, y = 58 + dy; R(ctx, x, y, 8, 2, "#5a3068"); R(ctx, x + 3, y - 2, 3, 6, "#5a3068"); R(ctx, x + 9, y, 10, 1, "rgba(255,240,220,0.5)"); }
    }
    return { moveLong, longImg, krain, blimpImg, init, moveBlimp, update, draw, back };
  }
  window.PopoDogfight = { create };
})();
