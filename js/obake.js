// 6-6 おきちゃった! おばけフラワー
//   大きな くきを はっぱで のぼる (いびきの たびに タネが おちてくる) → てっぺんで ねている 花に マジロボが まほうを かけて あばれさせる
//   たたかい: タネを はく → 地面から ツルが バシーン! → 口を あけて すいこむ。口が あいている 時に タネを けって 食べさせる。3 回で まほうが とけて、やさしい 花に もどる
// levels.js で b.obake = { stem: x, leaves: [[x, y, w]], cols: [x], top: y, bottom: y, boss: { x0, gx } }
(() => {
  "use strict";
  const FL = 192, G = 620;
  const PINK = [["#ff4a6a", "#b81a44", "#ff9ab0"], ["#ff8a3a", "#c04a1a", "#ffc48a"]]; // ふだんの 花びら
  const MAGIC = [["#d81a5a", "#7a0a34", "#ff5a8a"], ["#8a3ad8", "#4a1a80", "#c08aff"]]; // まほうで あばれている とき
  let seen = false; // まほうの 場面は 1 回だけ (やりなおしでは とばす)
  const FONT = '12px "DotGothic16", "Hiragino Kaku Gothic ProN", "Hiragino Sans", "Noto Sans JP", "Meiryo", "IPAGothic", sans-serif';
  function create(env) {
    const { ctx, W, H, A, Snd, TILE, fn } = env;
    const O = A.OUTLINE;
    const R = (x, y, w, h, c) => { ctx.fillStyle = c; ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); };
    const ell = (x, y, rx, ry, c) => { ctx.fillStyle = c; for (let d = -Math.floor(ry); d <= ry; d++) { const q = Math.round(rx * Math.sqrt(Math.max(0, 1 - (d / (ry + 0.5)) ** 2))); ctx.fillRect(Math.round(x) - q, Math.round(y) + d, q * 2 + 1, 1); } };
    const rnd = (n) => (Math.random() - 0.5) * n;

    function init(lv) {
      const d = lv.obake; env.L.obake = null;
      if (!d) return;
      const S = env.L.obake = { d, t: 0, rain: [], next: 1.5, n: 0, boss: null };
      S.leaves = d.leaves.map(([x, y, w], i) => { const lf = { x: x * TILE, y: y * TILE, x0: x * TILE, y0: y * TILE, w: w * TILE, h: 8, axis: "oba", range: 1, speed: 1, t: 0, dx: 0, dy: 0, art: null }; env.L.lifts.push(lf); return { lf, y: y * TILE, sink: 0, i }; });
      const b = d.boss;
      S.boss = { gx: b.gx * TILE, x: b.gx * TILE - 26, y: 112, hp: 3, st: "sleep", t: 0, seeds: [], whips: [], left: 0, mouth: 0, petals: 12, bloom: 0, blink: 0, wiz: null, magic: false };
      if (seen && env.game.checkpoint) S.boss.magic = true; else seen = false;
    }

    function update(dt) {
      const L = env.L, S = L.obake, p = env.player, play = env.game.mode === "play";
      S.t += dt;
      if (L.shake > 0) L.shake -= dt;
      for (const f of S.leaves) { // のると すこし しずむ
        const on = p.onLift === f.lf; f.sink += ((on ? 3 : 0) - f.sink) * Math.min(1, dt * 6);
        f.lf.y0 = f.y + f.sink + Math.sin(S.t * 1.3 + f.i) * 2;
      }
      // ---- のぼる ところ: まん中に タネが おちてくる
      const x = p.x / TILE, inClimb = x > S.d.cols[0] - 14 && x < S.d.cols[S.d.cols.length - 1] + 7.5 && p.y > S.d.top * TILE;
      if (inClimb && play) { S.next -= dt; if (S.next <= 0) { S.next = 3.6; const c = S.d.cols[(S.n++ * 2) % S.d.cols.length]; S.rain.push({ x: c * TILE + 8, y: L.camY - 14, t: 0 }); Snd.play("tick"); } }
      for (const r of S.rain) {
        r.t += dt; if (r.t < 0.7) { r.y = L.camY - 14; continue; }
        r.y += 125 * dt;
        if (r.y > S.d.bottom * TILE - 7 || S.leaves.some((f) => r.x > f.lf.x && r.x < f.lf.x + f.lf.w && Math.abs(r.y - f.lf.y) < 6)) { r.dead = true; fn.puff(r.x, r.y, 5, "#c8a05a"); continue; }
        if (play && fn.overlap(p, { x: r.x - 4, y: r.y - 5, w: 8, h: 10 })) {
          r.dead = true; fn.puff(r.x, r.y, 6, "#c8a05a");
          if (p.vy > 0 && p.y + p.h - r.y < 6) { fn.stompBounce(); Snd.play("stomp"); fn.addScore(100, r.x, r.y - 8); }
          else { // ポコッ: やられないけど、すぐ 下の はっぱへ おちる
            Snd.play("kingHop"); Snd.play("bump"); L.shake = 0.12; p.jumping = false;
            if (!p.onGround) { p.vy = Math.max(p.vy, 60); p.vx = p.x + 9 < r.x ? -110 : 110; }
            for (let k = 0; k < 5; k++) L.particles.push({ x: p.x + 9, y: p.y, vx: Math.cos(k * 1.26) * 70, vy: Math.sin(k * 1.26) * 50 - 30, g: 0, t: 0, life: 0.45, color: "#ffe14a", size: 4 });
          }
        }
      }
      S.rain = S.rain.filter((r) => !r.dead);
      moveBoss(S, S.boss, dt, p, play);
    }

    // ---------------------------------------------------------------- ボス
    const mouthAt = (B) => [B.x - 6, B.y + 14];
    function moveBoss(S, B, dt, p, play) {
      const L = env.L, x0 = S.d.boss.x0 * TILE;
      B.t += dt; B.blink = (B.blink + dt) % 3.4;
      const go = (s) => { B.st = s; B.t = 0; };
      const mad = 3 - B.hp, fight = !["sleep", "back", "calm", "done"].includes(B.st), low = (B.st === "sleep" && !B.magic) || B.st === "cast" || B.st === "done";
      // あたまの ゆれ
      const open = B.st === "open", tx = B.gx - (open ? 44 : low ? 14 : 26) + Math.sin(S.t * 1.6) * (fight ? 9 : 2), ty = (low ? 128 : open ? 126 : 104) + Math.sin(S.t * 2.3) * (fight ? 5 : 2);
      B.x += (tx - B.x) * Math.min(1, dt * 3); B.y += (ty - B.y) * Math.min(1, dt * 3);
      B.mouth += ((open ? 1 : B.st === "spit" && B.t % 0.75 < 0.25 ? 0.55 : 0) - B.mouth) * Math.min(1, dt * 12);
      if (fight) { p.x = Math.max(x0 + 2, Math.min(p.x, B.gx - 34 - p.w)); }
      if (B.st === "sleep") {
        if (play && p.onGround && p.x > x0 + 70 && p.y < FL) { L.bossLock = x0; S.rain = []; Snd.stopMusic(); if (B.magic) { go("wake"); Snd.play("kingRoar"); } else { go("cast"); Snd.play("ufo"); B.wiz = { x: -40, y: 20, say: false }; } }
        return;
      }
      if (B.wiz) { // マジロボ (スクリーン ざひょう)
        const w = B.wiz, u = Math.min(1, B.t / 1.3), fx = B.x - L.cam;
        if (w.away) { w.away += dt; w.x -= 60 * w.away * 3 * dt; w.y -= 130 * w.away * dt; if (w.y < -50) B.wiz = null; }
        else { w.x = -40 + (fx - 84 + 40) * (1 - (1 - u) * (1 - u)); w.y = 24 + 88 * u + Math.sin(S.t * 5) * 2; }
        w.wave = B.st === "cast" && w.said && B.t > 1.5;
        if (w.wave && Math.random() < 0.7) { const q = Math.random(); L.particles.push({ x: L.cam + w.x + 28 + (fx - w.x - 28) * q, y: w.y - 14 + (B.y - w.y + 14) * q, vx: rnd(20), vy: rnd(20), g: 0, t: 0, life: 0.5, color: ["#ff6ad8", "#b06aff", "#ffe14a"][Math.floor(Math.random() * 3)], size: 3 }); }
      }
      if (B.st === "cast") {
        const w = B.wiz;
        if (!w.said && B.t > 1.4) { w.said = true; fn.bossTalk("obakeWiz", { x: L.cam + w.x - 10, w: 20, y: w.y - 24, h: 10 }, () => { Snd.play("appear"); }); }
        if (B.t > 2.7) { B.magic = seen = true; w.away = 0.01; w.flip = true; go("wake"); Snd.play("crack"); for (let k = 0; k < 24; k++) fn.puff(B.x + rnd(80), B.y + rnd(70), 1, k % 2 ? "#b06aff" : "#ff6ad8"); B.fresh = true; }
        return;
      }
      if (B.st === "wake") { if (B.t > 1 && !B.up) { B.up = true; Snd.play("kingRoar"); L.shake = 0.5; } if (B.t > 1.7 && !B.fresh) { go("spit"); B.left = 2; Snd.playMusic("boss"); } else if (B.t > 1.7) { go("talk"); fn.bossTalk("obake", { x: B.x - 30, w: 60, y: B.y - 20, h: 10 }, () => { go("spit"); B.left = 2; Snd.playMusic("boss"); }); } }
      else if (B.st === "spit") {
        const n = Math.floor(B.t / 0.75);
        if (B.left > 0 && n > (B.shot || 0)) {
          B.shot = n; B.left--; const [mx, my] = mouthAt(B), T0 = 0.95, to = Math.max(x0 + 14, Math.min(B.gx - 80, p.x + 9 + (B.left ? 0 : (p.x > x0 + 130 ? -96 : 96))));
          B.seeds.push({ to, x: mx, y: my, vx: (to - mx) / T0, vy: (FL - 8 - my) / T0 - G * T0 / 2, st: "air", t: 0, a: 0 }); Snd.play("tane"); fn.puff(mx - 6, my, 4, "#ffe08a");
        }
        if (B.left <= 0 && B.t - (B.shot || 0) * 0.75 > 1.1) { B.shot = 0; B.left = 1 + mad; B.wait = 0.2; go("whip"); }
      } else if (B.st === "whip") { // 地面から ツル
        B.wait -= dt;
        if (B.left > 0 && B.wait <= 0) { B.left--; B.wait = 1.15 - mad * 0.12; const c = Math.max(x0 + 14, Math.min(B.gx - 50, p.x + 9)); B.whips.push({ x: c, t: 0 }); if (mad > 1) B.whips.push({ x: c < x0 + 160 ? c + 78 : c - 78, t: 0 }); Snd.play("tick"); }
        if (B.left <= 0 && !B.whips.length) { if (B.seeds.some((s) => s.st === "lie")) { go("open"); Snd.play("wind"); } else { go("spit"); B.left = 2; } }
      } else if (B.st === "open") { // すいこむ
        if (play && B.t > 0.3) {
          const nx = p.x + (26 + mad * 7) * dt; if (!fn.overlapsSolid(nx, p.y, p.w, p.h - 2)) p.x = Math.min(nx, B.gx - 34 - p.w);
          if (Math.random() < 0.5) L.particles.push({ x: x0 + Math.random() * 240, y: 90 + Math.random() * 95, vx: 190, vy: rnd(30), g: 0, t: 0, life: 0.5, color: Math.random() < 0.5 ? "#e8ffe0" : "#a8e8a0", size: 2 });
          if (p.x + p.w > B.x - 28 && p.y + p.h > B.y - 14) { fn.hurt(false); p.vx = -240; p.vy = -220; p.onGround = false; Snd.play("kingStomp"); go("spit"); B.left = 2; } // ガブッ!
        }
        if (B.t > 3.8 - mad * 0.4) { go("spit"); B.left = 2; }
      } else if (B.st === "hit") {
        if (B.t > 1.5) { if (B.hp > 0) { go("spit"); B.left = 2; Snd.play("kingRoar"); } else { B.magic = false; go("back"); Snd.play("star"); for (let k = 0; k < 26; k++) L.particles.push({ x: B.x + rnd(60), y: B.y + rnd(50), vx: rnd(50), vy: -50 - Math.random() * 60, g: 0, t: 0, life: 1.3, color: k % 2 ? "#8a3ad8" : "#5a2a90", size: 5 }); } } // まほうが けむりに なって 出ていく
      } else if (B.st === "back") { // 花びらが もどって、やさしい 花に
        B.bloom = Math.min(1, B.bloom + dt / 1.6); B.petals = Math.floor(B.bloom * 12);
        if (B.t > 2) { go("calm"); fn.bossTalk("obakeEnd", { x: B.x - 30, w: 60, y: B.y - 20, h: 10 }, () => {}); }
      } else if (B.st === "calm") {
        if (B.t > 0.2) { go("done"); L.bossLock = null; Snd.playMusic(L.music); Snd.play("oneup"); fn.addScore(5000, B.x, B.y - 30); }
      }
      // ---- タネ
      for (const s of B.seeds) {
        s.t += dt; s.kick = Math.max(0, (s.kick || 0) - dt);
        if (s.st === "air" || s.st === "fly") {
          s.vy += G * dt; s.x += s.vx * dt; s.y += s.vy * dt; s.a += s.vx * dt / 9;
          if (s.st === "fly") {
            const [mx, my] = mouthAt(B);
            if (Math.hypot(s.x - mx, s.y - my) < 24) {
              if (B.st === "open") { s.dead = true; eat(S, B); break; }
              s.st = "air"; s.vx = -150; s.vy = -160; s.soft = true; Snd.play("bump"); fn.puff(s.x, s.y, 5, "#ffffff"); // 口が しまっている: ポコッ
            }
          }
          if (s.y > FL - 9 && s.vy > 0) { s.y = FL - 9; if (s.vy > 170) { s.vy *= -0.35; s.vx *= 0.35; Snd.play("bump"); } else { s.st = "lie"; s.t = 0; s.vy = s.vx = 0; } }
          s.x = Math.max(x0 + 10, Math.min(s.x, B.gx + 10));
        } else if (s.st === "roll") { s.x += s.vx * dt; s.a += s.vx * dt / 9; s.vx -= Math.sign(s.vx) * 160 * dt; if (Math.abs(s.vx) < 12 || s.x < x0 + 12) { s.x = Math.max(s.x, x0 + 12); s.st = "lie"; s.t = 0; s.vx = 0; } }
        if (s.st === "lie" && s.t > 11) { s.dead = true; fn.puff(s.x, s.y, 5, "#6ad860"); }
        if (!play || !fight || s.kick > 0 || !fn.overlap(p, s.st === "air" && !s.soft ? { x: s.x - 6, y: s.y - 6, w: 12, h: 12 } : { x: s.x - 8, y: s.y - 8, w: 16, h: 16 })) continue;
        if (s.st === "lie" || s.st === "roll" || s.soft || (p.vy > 0 && p.y + p.h - s.y < 5)) {
          const right = p.x + 9 <= s.x + 5; s.kick = 0.35; Snd.play("kick");
          if (p.vy > 60) { fn.stompBounce(); }
          if (right) { const [mx, my] = mouthAt(B), T0 = Math.max(0.45, Math.min(0.8, (mx - s.x) / 260)); s.st = "fly"; s.soft = false; s.vx = (mx - s.x) / T0; s.vy = (my - s.y) / T0 - G * T0 / 2; }
          else { s.st = "roll"; s.vx = -170; s.y = FL - 9; }
        } else if (s.st === "air") { fn.hurt(false); s.dead = true; fn.puff(s.x, s.y, 6, "#c8a05a"); }
      }
      B.seeds = B.seeds.filter((s) => !s.dead);
      for (const w of B.whips) {
        const was = w.t; w.t += dt;
        if (was < 0.75 && w.t >= 0.75) { Snd.play("kingLand"); L.shake = 0.18; for (let k = 0; k < 8; k++) L.particles.push({ x: w.x, y: FL - 2, vx: rnd(160), vy: -60 - Math.random() * 120, g: 500, t: 0, life: 0.5, color: k % 2 ? "#8a5a34" : "#4ec04a", size: 3 }); }
        if (play && fight && w.t > 0.78 && w.t < 1.3 && fn.overlap(p, { x: w.x - 8, y: FL - 58, w: 16, h: 58 })) fn.hurt(false);
      }
      B.whips = B.whips.filter((w) => w.t < 1.5);
    }
    function eat(S, B) {
      const L = env.L; B.hp--; B.st = "hit"; B.t = 0; B.petals = B.hp * 4; B.whips = []; L.shake = 0.4; Snd.play("kingStomp"); Snd.play("pop"); fn.addScore(1000, B.x, B.y - 30);
      B.seeds.forEach((s) => { if (!s.dead) { s.dead = true; fn.puff(s.x, s.y, 5, "#c8a05a"); } });
      for (let k = 0; k < 26; k++) L.particles.push({ x: B.x + rnd(70), y: B.y + rnd(60), vx: rnd(200), vy: -40 - Math.random() * 120, g: 160, t: 0, life: 1.4, color: MAGIC[k % 2][k % 3], size: 4 });
    }

    // ---------------------------------------------------------------- 絵
    function stemLine(pts, w, c) { ctx.strokeStyle = c; ctx.lineWidth = w; ctx.lineCap = "round"; ctx.beginPath(); pts(); ctx.stroke(); }
    function drawFar() { // のぼる ところの 大きな くき と いびき
      const L = env.L, S = L.obake, cx = S.d.stem * TILE + 8 - L.cam, y0 = S.d.bottom * TILE + 4, y1 = S.d.top * TILE - 26;
      if (cx > -120 && cx < W + 120) {
        for (let y = Math.max(y1, L.camY - 4); y < Math.min(y0, L.camY + H + 4); y += 2) { const q = Math.sin(y / 46) * 7, w = 15 + Math.max(0, (y - y0 + 60) / 5); R(cx + q - w - 2, y, w * 2 + 4, 2, "#123a22"); R(cx + q - w, y, w * 2, 2, "#2e8a42"); R(cx + q - w, y, 5, 2, "#5ac058"); R(cx + q + w - 8, y, 8, 2, "#1e6a36"); if (Math.floor(y / 2) % 13 === 0) { const s = Math.floor(y / 26) % 2 ? 1 : -1; for (let k = 0; k < 7; k++) R(cx + q + s * (w + k), y - 3 + k / 2, 1, 7 - k, "#e8f0c0"); } }
        // くきの 先は 右の がけへ のびる
        const y = y1; stemLine(() => { ctx.moveTo(cx + Math.sin(y / 46) * 7, y); ctx.quadraticCurveTo(cx + 8, y - 34, cx + 90, y - 6); ctx.lineTo(cx + 150, y + 40); }, 30, "#123a22"); stemLine(() => { ctx.moveTo(cx + Math.sin(y / 46) * 7, y + 6); ctx.quadraticCurveTo(cx + 8, y - 34, cx + 90, y - 6); ctx.lineTo(cx + 150, y + 40); }, 25, "#2e8a42");
      }
      if (S.boss.st === "sleep" && !S.boss.magic && L.camY > 4) for (let k = 0; k < 2; k++) { const u = (S.t * 0.35 + k / 2) % 1; ctx.globalAlpha = 1 - u; A.drawText(ctx, "ZZZ", Math.round(W * 0.62 + u * 40), Math.round(L.camY + 70 - u * 40), "#ffb0c8", { scale: 2, outline: O }); ctx.globalAlpha = 1; }
    }
    function draw() {
      const L = env.L, S = L.obake, cam = L.cam, stem = S.d.stem * TILE + 8 - cam;
      for (const f of S.leaves) { // 大きな はっぱ
        const x = Math.round(f.lf.x - cam), y = Math.round(f.lf.y), w = f.lf.w; if (x < -100 || x > W + 20) continue;
        const right = x + w / 2 > stem, sx = right ? x : x + w; for (let k = 0; k <= 12; k++) { const u = k / 12, X = stem + (sx - stem) * u; R(X - 2, y + 9 - u * 5, 6, 5, "#123a22"); R(X - 1, y + 10 - u * 5, 5, 3, "#3a9a4a"); }
        ell(x + w / 2, y + 6, w / 2 + 3, 7, O); ell(x + w / 2, y + 6, w / 2 + 2, 6, "#2e9a4a"); ell(x + w / 2, y + 4, w / 2, 4, "#5ac858"); R(x + 4, y + 4, w - 8, 1, "#b8f498"); for (let k = 9; k < w - 6; k += 9) { R(x + k, y + 2, 1, 2, "#b8f498"); R(x + k + 1, y + 5, 1, 3, "#2e9a4a"); }
      }
      for (const r of S.rain) { const x = r.x - cam; if (r.t < 0.7) { if (Math.floor(r.t * 10) % 2 === 0) { R(x - 6, L.camY + 34, 13, 16, O); R(x - 5, L.camY + 35, 11, 14, "#ffd23a"); R(x - 1, L.camY + 37, 3, 6, O); R(x - 1, L.camY + 45, 3, 2, O); } } else seed(x, r.y, S.t * 4); }
      drawBoss(S, S.boss, cam);
    }
    function seed(x, y, a, glow) {
      if (glow) { ctx.globalAlpha = 0.5; ell(x, y, 12, 12, "#fff6a0"); ctx.globalAlpha = 1; }
      ell(x, y, 9, 8, O); ell(x, y, 8, 7, "#a86a34"); ell(x - 2, y - 3, 4, 2, "#d8a060");
      for (let k = 0; k < 3; k++) { const q = a + k * 2.1; R(x + Math.cos(q) * 5 - 1, y + Math.sin(q) * 4 - 1, 2, 2, "#5a3418"); }
      R(x - 1, y - 11, 2, 4, "#4ec04a"); R(x + 1, y - 12, 4, 2, "#8ae06a");
    }
    // かお つきの 花。r = 花びらの かず (0〜12)
    function flower(x, y, o) {
      const { t, petals = 12, mouth = 0, mood = "mad", s = 1, look = 0, magic = mood === "mad" } = o, PAL = magic ? MAGIC : PINK;
      for (let pass = 0; pass < 2; pass++) for (let k = pass; k < 12; k += 2) { // 花びら (うしろ → まえ)
        if (k * 5 % 12 >= petals) continue;
        const a = k * Math.PI / 6 + Math.sin(t * 1.4) * 0.12, d = (pass ? 29 : 32) * s, px = x + Math.cos(a) * d, py = y + Math.sin(a) * d * 0.95, c = PAL[pass ? 0 : 1];
        ell(px, py, 15 * s, 14 * s, O); ell(px, py, 14 * s, 13 * s, c[0]); ell(px - 3 * s, py - 4 * s, 7 * s, 5 * s, c[2]); ell(px + Math.cos(a) * 5 * s, py + Math.sin(a) * 5 * s, 3 * s, 3 * s, c[1]);
      }
      ell(x, y, 27 * s, 25 * s, O); ell(x, y, 26 * s, 24 * s, "#c88a1a"); ell(x - 1, y - 2 * s, 25 * s, 21 * s, "#ffd23a"); ell(x - 9 * s, y - 14 * s, 8 * s, 3 * s, "#fff0a0");
      for (const e of [-1, 1]) {
        const ex = x + e * 11 * s - 2 * s, ey = y - 6 * s;
        if (mood === "sleep") { for (let q = -5; q <= 5; q++) R(ex + q * s, ey + (25 - q * q) / 9 * s, Math.max(1, s * 1.2), 2, O); }
        else if (mood === "dizzy") { for (let q = -4; q <= 4; q++) { R(ex + q, ey + q, 2, 2, O); R(ex - q, ey + q, 2, 2, O); } }
        else if (mood === "calm") { ell(ex, ey, 6 * s, 7 * s, O); ell(ex, ey, 5 * s, 6 * s, "#ffffff"); ell(ex - s, ey + s, 3 * s, 4 * s, O); R(ex - 2 * s, ey - 2 * s, 2 * s, 2 * s, "#ffffff"); ell(ex + e * 5 * s, ey + 11 * s, 4 * s, 2 * s, "#ff9a9a"); }
        else { ell(ex, ey, 7 * s, 7 * s, O); ell(ex, ey, 6 * s, 6 * s, "#ffffff"); ell(ex - 2 * s + look * 2, ey + 1 * s, 2.4 * s, 3 * s, "#c81a3a"); for (let q = 0; q < 14 * s; q++) R(ex - 7 * s + q, ey - (e < 0 ? 9 : 2) * s + e * -0.5 * q, 1, 4 * s, O); }
      }
      if (mouth > 0.08) { const h = 13 * mouth * s, w = (9 + 6 * mouth) * s, X = x - 3 * s, Y = y + 10 * s; ell(X, Y, w + 1, h + 1, O); ell(X, Y, w, h, "#7a1028"); ell(X, Y + h * 0.45, w * 0.6, h * 0.4, "#ff7a8a"); for (let q = -2; q <= 2; q++) for (let k = 0; k < 5 * s; k++) R(X + q * w * 0.36 - 2.5 * s + k / 2, Y - h * Math.sqrt(1 - (q * 0.36) ** 2) + k, 5 * s - k, 1, "#ffffff"); }
      else if (mood === "sleep") { ell(x - 2, y + 9 * s, 4 * s, 2 * s + Math.sin(t * 2) * 1.2, O); ell(x - 2, y + 9 * s, 3 * s, 1 * s, "#a83a4a"); }
      else if (mood === "calm") { for (let q = -7; q <= 7; q++) R(x - 2 * s + q * s, y + (13 - q * q / 9) * s, Math.max(1, s * 1.2), 2, O); }
      else { for (let q = 0; q < 26 * s; q++) R(x - 14 * s + q, y + 10 * s + (Math.floor(q / (3 * s)) % 2 ? 2 : 0), 1, 3, O); }
    }
    function drawBoss(S, B, cam) {
      const x = Math.round(B.x - cam + (B.st === "hit" && B.t < 0.8 ? Math.sin(B.t * 50) * 3 : 0)), y = Math.round(B.y), gx = B.gx - cam;
      for (const w of B.whips) {
        const X = Math.round(w.x - cam);
        if (w.t < 0.75) { const q = Math.floor(w.t * 12) % 2; ell(X, FL + 1, 12 + q * 2, 3, "#6a3a1e"); if (q) { R(X - 5, FL - 30, 11, 18, O); R(X - 4, FL - 29, 9, 16, "#ff5a4a"); R(X - 1, FL - 26, 3, 7, "#ffffff"); R(X - 1, FL - 17, 3, 3, "#ffffff"); } }
        else { const u = Math.min(1, (w.t - 0.75) / 0.08) * (w.t > 1.3 ? 1 - (w.t - 1.3) / 0.2 : 1), h = 60 * u; for (let k = 0; k < h; k++) { const q = Math.sin(k / 9 + S.t * 14) * 3 * k / 60, r = 7 - k / 60 * 5; R(X + q - r - 1, FL - k, r * 2 + 2, 1, O); R(X + q - r, FL - k, r * 2, 1, "#3a9a4a"); R(X + q - r, FL - k, 2, 1, "#8ae06a"); if (k % 12 === 6) { R(X + q - r - 4, FL - k, 4, 2, "#ffffff"); R(X + q + r, FL - k - 4, 4, 2, "#ffffff"); } } }
      }
      if (gx < W + 130 && gx > -80) {
        const back = () => { ctx.moveTo(gx, FL + 4); ctx.bezierCurveTo(gx + 34, FL - 40, gx + 26, y + 34, x + 6, y + 6); };
        stemLine(back, 16, O); stemLine(back, 13, "#2e8a42"); ctx.save(); ctx.translate(-3, 0); stemLine(back, 3, "#6ad060"); ctx.restore();
        for (const [s, d] of [[-1, 6], [1, 26]]) { const w = Math.sin(S.t * 3 + d) * 4, X = gx + (s < 0 ? -20 : 34), Y = FL - 16 - d * 0.6 + w; ell(X, Y, 22, 8, O); ell(X, Y, 21, 7, "#2e9a4a"); ell(X - 2, Y - 2, 16, 3, "#6ad060"); }
        const sleep = (B.st === "sleep" && !B.magic) || B.st === "cast" || B.st === "done", mood = sleep ? "sleep" : B.st === "hit" ? "dizzy" : B.st === "back" || B.st === "calm" ? "calm" : "mad";
        if (B.magic) for (let k = 0; k < 10; k++) { const u = (S.t * 0.6 + k * 0.1) % 1, a = k * 2.4; ctx.globalAlpha = 0.6 * (1 - u); R(x + Math.cos(a) * 50 - 2, y + Math.sin(a) * 34 + 10 - u * 40, 5, 5, k % 2 ? "#b06aff" : "#6a2ab8"); ctx.globalAlpha = 1; }
        if (B.st === "open") { ctx.globalAlpha = 0.35; for (let k = 0; k < 3; k++) { const u = 1 - (S.t * 1.6 + k / 3) % 1, [mx, my] = [x - 6, y + 14]; ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(mx - u * 60, my + u * 10, 6 + u * 10, 14 + u * 34, 0, 0, Math.PI * 2); ctx.stroke(); } ctx.globalAlpha = 1; }
        flower(x, y, { t: S.t, petals: B.petals, mouth: B.mouth, mood, magic: B.magic, look: env.player.x + 9 < B.x ? 0 : 2 });
        if (sleep) for (let k = 0; k < 2; k++) { const u = (S.t * 0.4 + k / 2) % 1; ctx.globalAlpha = 1 - u; A.drawText(ctx, "Z", Math.round(x + 26 + u * 22), Math.round(y - 36 - u * 26), "#ffffff", { scale: k + 1, outline: O }); ctx.globalAlpha = 1; }
        if (B.st === "wake" && B.t < 1 && B.fresh) { R(x - 3, y - 66, 7, 18, O); R(x - 2, y - 65, 5, 10, "#ffe14a"); R(x - 2, y - 53, 5, 4, "#ffe14a"); }
      }
      if (B.wiz) { const w = B.wiz; ctx.save(); ctx.translate(0, env.L.camY); fn.drawMajirobo(Math.round(w.x), Math.round(w.y), !!w.flip, w.wave); ctx.restore(); }
      for (const s of B.seeds) if (s.st === "air" && s.t < 0.95 && !s.soft) { const X = s.to - cam, q = 4 + s.t * 9; ell(X, FL + 1, q + 1, 3, O); ell(X, FL + 1, q, 2, Math.floor(s.t * 10) % 2 ? "#ff5a4a" : "#ffd23a"); } // おちる 所の かげ
      for (const s of B.seeds) seed(Math.round(s.x - cam), Math.round(s.y), s.a, s.st === "lie" && B.st === "open" && Math.floor(S.t * 6) % 2);
    }
    function drawHud() {
      const L = env.L, B = L.obake.boss;
      if (L.bossTalk || !["spit", "whip", "open", "hit"].includes(B.st)) return;
      A.drawText(ctx, "OBAKE FLOWER", W / 2, 34, "#ffe14a", { align: "center", shadow: O });
      for (let i = 0; i < 3; i++) { const x = W / 2 - 22 + i * 16; R(x - 1, 43, 12, 8, O); R(x, 44, 10, 6, i < B.hp ? "#ff5a4a" : "#3a3650"); }
      const s = B.st === "open" ? "いまだ! 口に タネを けるポ!" : B.st === "whip" && B.hp === 3 ? "ツルが くるポ! うごくポ!" : "";
      if (s) { ctx.font = FONT; ctx.textBaseline = "top"; ctx.textAlign = "center"; const w = Math.ceil(ctx.measureText(s).width) + 16; R(W / 2 - w / 2 - 1, 200, w + 2, 20, O); R(W / 2 - w / 2, 201, w, 18, "#2a2458"); ctx.fillStyle = "#ffe08a"; ctx.fillText(s, W / 2, 204); ctx.textAlign = "left"; }
    }
    return { init, update, drawFar, draw, drawHud, flower };
  }
  window.PopoObake = { create };
})();
