// 7-6 トゲキングの しろと ドラゴンの 空の たいけつ (湊の えらんだ 案 a + b)
//   前半: お城の 中で トゲキング。トゲだらけで ふめない。ころがって かべに ささった ときに「!」ブロックを たたいて、岩を ゴツン! 3回
//   後半: おりの 子どもドラゴンを たすけて、せなかに のって とぶ。A で はばたく、B で 火の玉。ドラゴンの 元気は ハート 3つ
//   さいごの ボス: トゲトゲ ひこうせん (トゲ うち・ロケットン・したから たいあたり)
// levels.js で b.toge = { arena, cage, sky, foes: [[しゅるい, x, y]], hearts: [[x, y]], cp, land } (マス)
(() => {
  "use strict";
  const FL = 192, HP = 3, SHIP = 40, SCROLL = 66;
  function create(env) {
    const { ctx, W, H, A, Input, Snd, TILE, fn } = env, O = A.OUTLINE;
    const R = (x, y, w, h, c) => { ctx.fillStyle = c; ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); };
    const ell = (x, y, rx, ry, c) => { for (let d = -Math.floor(ry); d <= ry; d++) { const q = Math.round(rx * Math.sqrt(Math.max(0, 1 - (d / (ry + 0.5)) ** 2))); R(x - q, y + d, q * 2 + 1, 1, c); } };
    const hash = (a, b = 1) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };
    const rnd = (n) => (Math.random() - 0.5) * n, over = (a, x, y, w, h) => a.x < x + w && a.x + a.w > x && a.y < y + h && a.y + a.h > y;
    const line = (x0, y0, x1, y1, w, c) => { const n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0))); for (let i = 0; i <= n; i++) R(x0 + (x1 - x0) * i / n - w / 2, y0 + (y1 - y0) * i / n - w / 2, w, w, c); };
    const img = (name, f = 0) => window.PopoChars.img(name, f);

    function init(lv) {
      const L = env.L, D = lv.toge; L.toge = null; if (!D) return;
      const cp = env.game.checkpoint || 0, x0 = D.arena * TILE, past = cp > D.arena;
      const S = L.toge = { t: 0, D, x0, x1: x0 + W, pvy: 0, fly: null, spikes: [], fires: [], foes: [], booms: [], ship: null, landed: null, gate: past ? 0 : 1, gateL: 0,
        king: { st: past ? "gone" : "wait", t: 0, x: x0 + 250, y: FL, dir: -1, hp: HP, a: 0, flash: 0, bounce: 0 },
        rocks: [-1, 1].map((s) => ({ s, x: s < 0 ? x0 + 44 : x0 + W - 44, y: 62, vy: 0, st: "hang", t: 0, bx: (D.arena + (s < 0 ? 7 : 16)) * TILE, hit: 0 })),
        cage: { x: D.cage * TILE, open: false, t: 0 }, hearts: D.hearts.map(([x, y]) => ({ x: x * TILE, y: y * TILE })) };
      if (cp >= D.cp) { S.cage.open = true; startFly(S, D.cp * TILE - 40, 90); S.fly.sx = L.cam = D.cp * TILE - 130; S.fly.lift = 0; }
    }
    const smoke = (x, y, n, c = "#d8d0d8") => { for (let k = 0; k < n; k++) env.L.particles.push({ x: x + rnd(18), y: y + rnd(12), vx: rnd(120), vy: -20 - Math.random() * 90, g: 60, t: 0, life: 0.7, color: k % 3 ? c : "#ffffff", size: 3 }); };
    function boom(x, y, r = 18) { env.L.toge.booms.push({ x, y, r, t: 0 }); Snd.play("explode"); for (let k = 0; k < 8; k++) env.L.particles.push({ x, y, vx: rnd(200), vy: rnd(200), g: 200, t: 0, life: 0.6, color: ["#ffd23a", "#ff7a2a", "#6a4a5a"][k % 3], size: 3 }); }
    const go = (o, st) => { o.st = st; o.t = 0; };
    const spike = (x, y, vx, vy, g) => env.L.toge.spikes.push({ x, y, vx, vy, g, t: 0 });

    // ---------------------------------------------------------------- お城の トゲキング
    function kingUpdate(S, dt) {
      const L = env.L, p = env.player, K = S.king, lo = S.x0 + 40, hi = S.x1 - 40, cx = p.x + p.w / 2;
      K.t += dt; K.flash = Math.max(0, K.flash - dt);
      if (K.st === "wait") {
        if (cx > S.x0 + 64 && p.onGround) { L.bossLock = S.x0; S.gateL = 0.01; Snd.stopMusic(); Snd.play("kingLand"); L.shake = 0.4; go(K, "wake"); }
        return;
      }
      if (K.st === "gone") return;
      if (S.gateL > 0 && K.st !== "flee") S.gateL = Math.min(1, S.gateL + dt * 4);
      if (S.gate > 0) p.x = Math.max(S.x0 + 17, Math.min(S.x1 - 17 - p.w, p.x));
      const face = () => { K.dir = cx < K.x ? -1 : 1; };
      if (K.st === "wake") { if (K.t > 0.9) { go(K, "ready"); fn.bossTalk("toge", { x: K.x - 10, w: 20, y: FL - 54, h: 50 }, () => { Snd.play("kingRoar"); Snd.playMusic("boss"); }); } }
      else if (K.st === "ready") { if (K.t > 0.6) go(K, "walk"); }
      else if (K.st === "walk") {
        face(); K.x = Math.max(lo, Math.min(hi, K.x + K.dir * 26 * dt));
        if (K.t > 1.3) { go(K, K.hp < HP ? "throw" : "curl"); K.shot = false; }
      } else if (K.st === "throw") { // おこると トゲを とばす
        if (K.t > 0.6 && !K.shot) { K.shot = true; Snd.play("tane"); for (let k = -2; k <= 2; k++) spike(K.x, FL - 46, k * 52 + K.dir * 14, -230 + Math.abs(k) * 12, 420); }
        if (K.t > 1.7) go(K, "curl");
      } else if (K.st === "curl") { if (K.t < 0.5) face(); if (K.t > 0.95) { go(K, "roll"); K.bounce = K.hp === 1 ? 1 : 0; Snd.play("gogogo"); } }
      else if (K.st === "roll") {
        const v = Math.min(176, 60 + K.t * 280); K.x += K.dir * v * dt; K.a += K.dir * v * dt / 18;
        if (env.game.frame % 5 === 0) smoke(K.x - K.dir * 16, FL - 3, 1, "#a89098");
        if (K.x < lo || K.x > hi) {
          K.x = Math.max(lo, Math.min(hi, K.x)); L.shake = 0.35;
          if (K.bounce > 0) { K.bounce--; K.dir *= -1; K.t = 0.2; Snd.play("bump"); } else { go(K, "stuck"); Snd.play("kachin"); Snd.play("kingLand"); smoke(K.x + K.dir * 20, FL - 20, 6); }
        }
      } else if (K.st === "stuck") { if (K.t > (K.hp === HP ? 4.4 : 3.8)) { go(K, "ready"); K.dir *= -1; Snd.play("pop"); } }
      else if (K.st === "hit") {
        if (K.t > 1.2) {
          if (K.hp > 0) { K.dir *= -1; go(K, "ready"); Snd.play("kingRoar"); L.shake = 0.3; }
          else { go(K, "flee"); S.spikes = []; Snd.stopMusic(); fn.bossTalk("togeEnd", { x: K.x - 10, w: 20, y: FL - 54, h: 50 }, () => { K.t = 0; K.up = true; Snd.play("kingJump"); smoke(K.x, FL - 4, 10); }); }
        }
      } else if (K.st === "flee" && K.up) { // 天じょうを つきやぶって、やねの ひこうせんへ
        K.y -= 330 * dt; if (K.y < 90 && !K.broke) { K.broke = true; L.shake = 0.5; Snd.play("iwa"); smoke(K.x, 34, 16, "#8a7a84"); }
        if (K.t > 1.2) { S.gate = Math.max(0, S.gate - dt * 1.6); S.gateL = Math.max(0, S.gateL - dt * 1.6); }
        if (S.gate <= 0) { go(K, "gone"); L.bossLock = null; Snd.playMusic(L.music); Snd.play("oneup"); fn.addScore(5000, p.x, p.y - 20); }
      }
      // さわると いたい (かべに ささっている 間は だいじょうぶ)
      if (["ready", "walk", "throw", "curl", "roll"].includes(K.st) && !(K.st === "ready" && K.t < 0.5)) { const r = K.st === "roll" ? 11 : 16, h = K.st === "roll" || K.st === "curl" ? 24 : 36; if (over(p, K.x - r, FL - h, r * 2, h)) fn.hurt(false); }
      else if (K.st === "stuck" && p.vy > 0 && over(p, K.x - 16, FL - 40, 32, 10)) { p.y = FL - 40 - p.h; fn.stompBounce(); Snd.play("kachin"); }
    }
    function rocksUpdate(S, dt) {
      const p = env.player, K = S.king, L = env.L;
      for (const r of S.rocks) {
        r.t += dt; r.hit = Math.max(0, r.hit - dt);
        if (S.pvy < -20 && p.vy >= S.pvy && p.y < 7 * TILE + 5 && p.y > 7 * TILE - 6 && p.x + p.w > r.bx + 1 && p.x < r.bx + 15 && r.hit <= 0) {
          r.hit = 0.3; Snd.play("bump"); if (r.st === "hang" && !["wait", "gone", "flee"].includes(K.st)) { r.st = "fall"; r.vy = 0; Snd.play("crack"); }
        }
        if (r.st === "fall") {
          r.vy += 900 * dt; r.y += r.vy * dt; const on = ["stuck"].includes(K.st) && Math.abs(K.x - r.x) < 24;
          if (on && r.y > FL - 56) { K.hp--; K.flash = 1; go(K, "hit"); Snd.play("kingStomp"); fn.addScore(1000, K.x, FL - 60); }
          if (r.st === "fall" && r.y > (on ? FL - 56 : FL - 14)) { r.st = "gone"; r.t = 0; L.shake = 0.4; Snd.play("iwa"); smoke(r.x, r.y, 14, "#8a7a84"); }
        } else if (r.st === "gone" && r.t > 2.4) { r.st = "hang"; r.t = 0; r.y = 62; }
      }
      S.pvy = p.vy;
    }

    // ---------------------------------------------------------------- ドラゴンに のって とぶ
    function startFly(S, x, y) {
      const L = env.L, p = env.player; S.fly = { sx: L.cam, hp: 3, inv: 1, cool: 0, wing: 0, flap: 0, lift: 0.9, t: 0, mouth: 0, end: 0, bang: 0 };
      if (p.crouch) { p.y += p.h - 26; p.h = 26; p.crouch = false; }
      p.x = x; p.y = y; p.vx = p.vy = 0; p.facing = 1; p.onLift = null; p.onGround = false; p.star = 0; L.bossLock = null; Snd.playMusic("dragon");
      S.foes = S.D.foes.filter(([, q]) => q * TILE > S.fly.sx + W).map(([type, q, y0]) => ({ type, x: q * TILE, y: y0 * TILE, y0: y0 * TILE, t: q, hp: type === "hover" ? 2 : 1, on: false }));
    }
    const box = (p) => ({ x: p.x - 8, y: p.y + 7, w: 38, h: 32 });
    function ouch(S) {
      const F = S.fly, p = env.player; if (F.inv > 0 || env.game.mode !== "play") return;
      F.hp--; F.inv = 1.6; Snd.play("hurt"); env.L.shake = 0.2; for (let k = 0; k < 8; k++) fn.sparkle(p.x + rnd(40), p.y + 20 + rnd(30), "#ff6a8a");
      if (F.hp <= 0) { p.shield = false; p.invuln = 0; fn.hurt(false); }
    }
    // updatePlayer の かわり (true = のっている)
    function ride(dt) {
      const L = env.L, S = L.toge, F = S.fly, p = env.player; if (!F) return false;
      F.t += dt; F.wing += dt * (F.flap > 0 ? 20 : 7); F.flap = Math.max(0, F.flap - dt); F.inv = Math.max(0, F.inv - dt); F.cool -= dt; F.mouth = Math.max(0, F.mouth - dt); p.animT = 0; p.onGround = false; p.facing = 1;
      if (L.bossTalk) { p.vx = p.vy = 0; return true; }
      if (F.end) { // つきました: 地面へ おりる
        const tx = S.D.land * TILE, ty = FL - 47; p.x += Math.max(-150, Math.min(150, (tx - p.x) * 3)) * dt; p.y += Math.max(-120, Math.min(120, (ty - p.y) * 3)) * dt;
        F.sx = Math.min(F.sx + 130 * dt, S.D.land * TILE - 150);
        if (Math.abs(tx - p.x) < 5 && Math.abs(ty - p.y) < 4) { S.landed = { x: p.x + 9, y: FL - 17, t: 0 }; S.fly = null; p.vy = -230; p.vx = 70; Snd.play("jump"); Snd.playMusic(L.music); }
        return true;
      }
      if (F.lift > 0) { F.lift -= dt; p.vy = -95; F.flap = 0.1; }
      else {
        const up = Input.pressed("jump") || Input.pressed("up") || ((Input.held("jump") || Input.held("up")) && F.flap <= 0 && F.t - (F.last || 0) > 0.3);
        if (up) { p.vy = -150; F.flap = 0.22; F.last = F.t; Snd.play("kingHop"); }
        p.vy = Math.min(Input.held("down") ? 190 : 105, p.vy + 370 * dt);
      }
      const ship = S.ship, stop = ship && ship.st !== "gone", goal = S.D.cp * TILE - 60;
      const sc = stop && F.sx >= goal ? 0 : ship && ship.st === "gone" ? 130 : SCROLL; F.sx += sc * dt; if (stop) F.sx = Math.min(F.sx, goal);
      const ix = (Input.held("right") ? 1 : 0) - (Input.held("left") ? 1 : 0); p.vx += (ix * 115 - p.vx) * Math.min(1, dt * 10);
      p.x = Math.max(F.sx + 22, Math.min(F.sx + W - 130, p.x + (p.vx + sc) * dt)); p.y += p.vy * dt;
      if (p.y < 26) { p.y = 26; p.vy = Math.max(0, p.vy); } if (p.y > 158) { p.y = 158; p.vy = 0; }
      fn.collectCoins(box(p));
      if (Input.held("run") && F.cool <= 0) { F.cool = 0.3; F.mouth = 0.16; Snd.play("shoot"); S.fires.push({ x: p.x + 42, y: p.y + 21, t: 0 }); }
      const cp = L.checkpoints.find((c) => c.x === S.D.cp); if (cp && !cp.on && p.x > cp.x * TILE) { cp.on = true; env.game.checkpoint = cp.x; Snd.play("check"); L.popups.push({ x: p.x, y: p.y - 12, text: "CHECK!", t: 0 }); }
      if (!S.ship && F.sx > goal - 40) S.ship = { st: "in", t: 0, x: F.sx + W + 90, y: 154, hp: SHIP, n: 0, flash: 0, cool: 0 };
      if (S.ship && S.ship.st === "gone" && F.sx > (S.D.land - 14) * TILE) F.end = 1;
      return true;
    }
    function skyUpdate(S, dt) {
      const F = S.fly, p = env.player, b = box(p), L = env.L;
      for (const f of S.fires) { f.t += dt; f.x += 270 * dt; if (f.x > F.sx + W + 10) f.dead = true; }
      for (const f of S.foes) {
        if (!f.on) { if (f.x < F.sx + W + 24) f.on = true; else continue; }
        f.t += dt; if (f.type === "rocket") f.x -= (f.v || 60) * dt; else if (f.type === "hover") { f.x -= 12 * dt; f.y = f.y0 + Math.sin(f.t * 2.4) * 26; } else { f.x -= 8 * dt; f.y += 15 * dt; }
        const [w, h] = f.type === "rocket" ? [30, 16] : f.type === "hover" ? [24, 22] : [22, 28];
        for (const q of S.fires) if (!q.dead && Math.abs(q.x - f.x) < w / 2 + 6 && Math.abs(q.y - f.y) < h / 2 + 6) { q.dead = true; f.hp--; f.flash = 0.12; if (f.hp <= 0) { f.dead = true; boom(f.x, f.y, 14); fn.addScore(200, f.x, f.y - 10); } else Snd.play("bump"); }
        if (f.flash > 0) f.flash -= dt;
        if (!f.dead && over(b, f.x - w / 2 + 3, f.y - h / 2 + 3, w - 6, h - 6)) { f.dead = true; boom(f.x, f.y, 14); ouch(S); }
        if (f.x < F.sx - 30 || f.y > H + 30) f.dead = true;
      }
      for (const h of S.hearts) if (!h.got && over(b, h.x - 8, h.y - 8, 16, 16)) { h.got = true; F.hp = Math.min(3, F.hp + 1); Snd.play("powerup"); for (let k = 0; k < 8; k++) fn.sparkle(h.x + rnd(24), h.y + rnd(24), "#ff8ab0"); }
      if (S.ship) shipUpdate(S, dt, b);
      S.fires = S.fires.filter((q) => !q.dead); S.foes = S.foes.filter((q) => !q.dead); L.shake = Math.max(0, L.shake || 0);
    }
    function shipUpdate(S, dt, b) {
      const B = S.ship, F = S.fly, p = env.player, L = env.L; B.t += dt; B.flash = Math.max(0, B.flash - dt); const home = F.sx + W - 88;
      const talkAt = () => ({ x: B.x - 20, w: 20, y: B.y - 70, h: 50 });
      if (B.st === "in") { B.x += (home - B.x) * Math.min(1, dt * 2.4); if (B.x < home + 4 && F.sx >= S.D.cp * TILE - 61) { go(B, "fight"); S.foes = []; S.spikes = []; fn.bossTalk("togeShip", talkAt(), () => { Snd.playMusic("boss"); Snd.play("kingRoar"); }); } return; }
      if (B.st === "gone") return;
      if (B.st === "end") {
        if (!B.go) return; B.y += 34 * dt * Math.min(2, B.t); B.x += 20 * dt; if (env.game.frame % 9 === 0) boom(B.x + rnd(110), B.y + rnd(44), 16);
        B.kx += 210 * dt; B.ky -= 190 * dt; if (B.t > 2.3) { go(B, "gone"); Snd.playMusic("dragon"); Snd.play("oneup"); fn.addScore(8000, p.x, p.y - 20); } return;
      }
      if (B.st === "fight") {
        B.x += (home - B.x) * Math.min(1, dt * 3); B.y += (124 + Math.sin(B.t * 1.3) * 20 - B.y) * Math.min(1, dt * 3);
        if (B.t > (B.hp < SHIP / 2 ? 1.5 : 2)) {
          const k = B.n++ % 4;
          if (k === 3) { go(B, "low"); Snd.play("siren"); }
          else if (k === 1) { for (const [i, y] of [[0, 50], [1, 105], [2, 160]]) S.foes.push({ type: "rocket", x: F.sx + W + 24 + i * 58, y, y0: y, t: 0, hp: 1, on: true, v: 125 }); Snd.play("laser"); B.t = 0.1; }
          else { const dx = p.x + 9 - (B.x - 30), dy = p.y + 22 - (B.y - 50), a = Math.atan2(dy, dx); for (const s of B.hp < SHIP / 2 ? [-0.5, -0.17, 0.17, 0.5] : [-0.34, 0, 0.34]) spike(B.x - 30, B.y - 50, Math.cos(a + s) * 118, Math.sin(a + s) * 118, 0); Snd.play("tane"); B.t = 0.1; }
        }
      } else if (B.st === "low") { B.y += (176 - B.y) * Math.min(1, dt * 4); B.x = home + Math.sin(B.t * 60) * 1.5; if (B.t > 1.25) { go(B, "ram"); Snd.play("dokkan"); } }
      else if (B.st === "ram") { B.x -= 250 * dt; if (B.x < F.sx + 66) { go(B, "back"); L.shake = 0.2; } }
      else if (B.st === "back") { B.x += 150 * dt; if (B.x >= home) go(B, "fight"); }
      for (const q of S.fires) if (!q.dead) {
        const king = Math.abs(q.x - B.x) < 20 && q.y > B.y - 72 && q.y < B.y - 24, hull = ((q.x - B.x) / 64) ** 2 + ((q.y - B.y) / 27) ** 2 < 1; if (!king && !hull) continue;
        q.dead = true; B.hp -= king ? 2 : 1; B.flash = 0.1; Snd.play("bump"); smoke(q.x, q.y, 3, "#ffb03a");
        if (B.hp < SHIP / 2 && !B.gift) { B.gift = true; S.hearts.push({ x: F.sx + 110, y: 70 }); }
        if (B.hp <= 0 && B.st !== "end") { go(B, "end"); S.spikes = []; S.foes = []; Snd.stopMusic(); fn.bossTalk("togeShipEnd", talkAt(), () => { B.go = true; B.t = 0; B.kx = B.x; B.ky = B.y - 24; Snd.play("kingDown"); L.shake = 0.8; }); return; }
      }
      if (over(b, B.x - 54, B.y - 17, 108, 34) || over(b, B.x - 14, B.y - 62, 28, 40)) ouch(S);
    }
    function update(dt) {
      const L = env.L, S = L.toge, p = env.player; S.t += dt; if (L.shake > 0) L.shake -= dt;
      if (env.game.mode !== "play") return;
      if (!S.fly && !S.landed) { kingUpdate(S, dt); rocksUpdate(S, dt); }
      const c = S.cage; c.t += dt;
      if (!c.open && !S.fly && p.x + p.w > c.x - 26 && p.onGround) { // おりを こわす
        c.open = true; c.t = 0; p.vx = 0; Snd.play("shatter"); Snd.play("brick"); L.shake = 0.3; smoke(c.x, FL - 20, 14, "#a8b0c8");
        fn.bossTalk("dragon", { x: c.x - 10, w: 20, y: FL - 40, h: 40 }, () => { startFly(S, c.x - 9, FL - 47); });
      }
      if (S.fly) skyUpdate(S, dt);
      for (const s of S.spikes) { s.t += dt; s.vy += s.g * dt; s.x += s.vx * dt; s.y += s.vy * dt; if (s.t > 5 || (s.g && s.y > FL - 4)) s.dead = true; else if (S.fly ? over(box(p), s.x - 4, s.y - 4, 8, 8) : over(p, s.x - 4, s.y - 4, 8, 8)) { s.dead = true; if (S.fly) ouch(S); else fn.hurt(false); } }
      S.spikes = S.spikes.filter((s) => !s.dead); for (const q of S.booms) q.t += dt; S.booms = S.booms.filter((q) => q.t < 0.4); if (S.landed) S.landed.t += dt;
    }

    // ---------------------------------------------------------------- え
    let red = null;
    function kingImg(angry) {
      if (!angry) return img("togeking"); if (red) return red;
      const s = img("togeking"); red = document.createElement("canvas"); red.width = s.width; red.height = s.height; const g = red.getContext("2d"); g.drawImage(s, 0, 0); const d = g.getImageData(0, 0, s.width, s.height), q = d.data;
      for (let i = 0; i < q.length; i += 4) if (q[i + 2] > q[i] + 60 && q[i + 2] > 150 && q[i + 1] < 170) { const r = q[i]; q[i] = q[i + 2]; q[i + 2] = r; q[i + 1] *= 0.55; } g.putImageData(d, 0, 0); return red;
    }
    function king(x, y, dir, angry, sx = 1, sy = 1) { ctx.save(); ctx.translate(Math.round(x), Math.round(y)); ctx.scale(-dir * sx, sy); ctx.drawImage(kingImg(angry), -24, -50); ctx.restore(); } // 絵は 左むき。足の うらが 50 だん目
    function ball(x, y, a, angry) { // まるまった トゲキング
      for (let k = 0; k < 10; k++) { const q = a + k * Math.PI / 5; for (const [w, c, l] of [[7, O, 23], [4, "#f4f4f4", 21]]) line(x + Math.cos(q) * 14, y + Math.sin(q) * 14, x + Math.cos(q) * l, y + Math.sin(q) * l, w * 0.6, c); }
      ell(x, y, 17, 17, O); ell(x, y, 15, 15, angry ? "#e03a34" : "#3a68d8"); ell(x - 3, y - 4, 9, 7, angry ? "#f06a58" : "#5a88f0");
      const ex = x + Math.cos(a) * 8, ey = y + Math.sin(a) * 8; R(ex - 4, ey - 4, 8, 8, O); R(ex - 3, ey - 3, 6, 6, "#ffffff"); R(ex - 1, ey - 1, 3, 3, O); const c = a + 2.4; line(x + Math.cos(c) * 5 - 4, y + Math.sin(c) * 5, x + Math.cos(c) * 5 + 4, y + Math.sin(c) * 5, 5, "#ffd23a");
    }
    // 子どもドラゴン (かりの 絵。x, y = おなかの まん中、むきは 右)
    function dragon(x, y, wing, o = {}) {
      x = Math.round(x); y = Math.round(y); const w = Math.sin(wing) * 13, C = "#ff8a3a", D = "#d85a24", Y = "#ffe6a0", t = env.game.frame;
      const wingAt = (dx, back) => { const top = -16 - w, col = back ? "#a83c50" : "#e8506a"; for (const [g, c] of [[1, O], [0, col]]) for (let k = 0; k <= 20; k++) { const u = k / 20, yy = -5 + (top + 5) * u, len = Math.round(9 * Math.sin(Math.PI * (0.25 + u * 0.72)) + 3); R(x + dx - 8 * u - len / 2 - g, y + yy - g, len + g * 2, 2 + g * 2, c); } if (!back) for (const q of [-3, 2]) line(x + dx + q, y - 5, x + dx - 8 + q, y + top + 2, 1, "#ff94a4"); };
      wingAt(3, true);
      const parts = (g) => { const c = (q) => g ? O : q; // しっぽ → 体 → 首 → 頭
        for (let k = 0; k < 9; k++) ell(x - 13 - k * 2, y + 3 - Math.sin(k * 0.42 + t * 0.06) * 3 - k * 0.5, 5 - k * 0.42 + g, 4.4 - k * 0.38 + g, c(D));
        ell(x, y + 1, 16 + g, 10 + g, c(C)); for (const f of [-8, 7]) ell(x + f, y + 11, 4 + g, 3 + g, c(D)); ell(x + 14, y - 5, 7 + g, 8 + g, c(C)); ell(x + 20, y - 12, 10 + g, 9 + g, c(C)); ell(x + 28, y - 8, 6 + g, 5 + g, c(C)); };
      parts(1); const ty = y - 1.5 + 3 - Math.sin(8 * 0.42 + t * 0.06) * 3 - 4; for (let k = 0; k < 5; k++) R(x - 34 - k, ty - 3 + k * 0.6, 3, 7 - k * 1.2, k ? "#ffd23a" : O);
      for (const [hx, l] of [[15, 8], [21, 7]]) for (let k = 0; k < l; k++) { R(x + hx - k * 0.7 - 2, y - 20 - k, 5 - k * 0.4, 1, O); R(x + hx - k * 0.7 - 1, y - 20 - k, 3 - k * 0.3, 1, "#fff0b8"); }
      parts(0); ell(x + 2, y + 5, 11, 5, Y); for (const q of [-4, 1, 6]) R(x + q, y + 2, 1, 7, "#e8b860");
      for (let k = 0; k < 4; k++) R(x - 14 - k * 5, y - 7 + k * 1.6, 3, 3, "#e8506a"); ell(x + 22, y - 12, 4, 5, "#ffffff"); R(x + 22, y - 14, 3, 5, O); R(x + 23, y - 14, 1, 2, "#ffffff"); R(x + 31, y - 10, 1, 2, O); ell(x + 15, y - 7, 2, 1, "#ff6a7a");
      if (o.mouth) { ell(x + 30, y - 4, 4, 3, O); ell(x + 30, y - 4, 3, 2, "#c02a3a"); } else { R(x + 25, y - 5, 7, 1, O); R(x + 24, y - 6, 1, 1, O); R(x + 29, y - 4, 1, 2, "#ffffff"); }
      if (!o.noWing) wingAt(-2, false); else return () => wingAt(-2, false);
      return null;
    }
    function ship(B, cam) {
      const x = B.x - cam, y = B.y + Math.sin(env.L.toge.t * 3) * 1.5, hurt = B.flash > 0, low = B.hp < SHIP / 2, k0 = "#5a4a78", k1 = "#78649c", k2 = "#3c3056";
      if (B.go) { ctx.save(); ctx.translate(B.kx - cam, B.ky); ctx.rotate(B.t * 9); const z = Math.max(0.12, 1 - B.t * 0.45); ctx.scale(z, z); ctx.drawImage(kingImg(true), -24, -28); ctx.restore(); if (B.t > 1.9) for (const [a, b] of [[8, 1], [1, 8]]) R(B.kx - cam - a, B.ky - b, a * 2 + 1, b * 2 + 1, "#fff6c0"); }
      else { const shoot = env.L.bossTalk && Math.floor(env.game.frame / 6) % 2; king(x, y - 21 - (shoot ? 2 : 0), -1, low || B.st === "low" || B.st === "ram"); }
      for (let k = 0; k < 22; k++) { const a = k * Math.PI / 11 + 0.14, c = Math.cos(a), s = Math.sin(a); if (s < -0.75 && Math.abs(c) < 0.6) continue; line(x + c * 60, y + s * 24, x + c * 74, y + s * 34, 5, O); line(x + c * 60, y + s * 24, x + c * 72, y + s * 32, 3, "#f0ecf4"); }
      for (const s of [-1, 1]) for (let k = 0; k < 14; k++) { R(x + 50 + k, y + s * (8 + k) - 6, 3, 12, O); if (k < 12) R(x + 51 + k, y + s * (8 + k) - 4, 3, 8, "#c83a4a"); }
      ell(x, y, 65, 26, O); ell(x, y, 63, 24, hurt ? "#ffffff" : k0); if (!hurt) { ell(x - 4, y - 8, 50, 11, k1); ell(x, y + 14, 48, 8, k2); }
      const E = "#ffe06a", j = Math.floor(env.game.frame / 40) % 5 === 0 ? 1 : 0; for (const q of [-46, -28]) { ell(x + q, y - 1, 6, j ? 1 : 6, O); if (!j) { ell(x + q, y, 5, 4, E); R(x + q - 3, y - 1, 3, 4, O); } } for (let k = 0; k < 7; k++) { R(x - 52 + k * 1.6, y - 11 + k, 4, 2, O); R(x - 24 - k * 1.6, y - 11 + k, 4, 2, O); }
      for (let k = 0; k < 6; k++) { R(x - 52 + k * 6, y + 9, 6, 5, O); R(x - 51 + k * 6, y + 9, 4, 3, "#ffffff"); }
      ell(x + 14, y, 11, 11, O); ell(x + 14, y, 9, 9, "#ffd23a"); for (let k = 0; k < 3; k++) { const a = k * 2.1 - 1.57; line(x + 14, y, x + 14 + Math.cos(a) * 8, y + Math.sin(a) * 8, 3, "#c83a4a"); }
      R(x - 20, y + 25, 44, 12, O); R(x - 18, y + 26, 40, 9, "#8a6a4a"); for (const q of [-14, -2, 10]) R(x + q, y + 28, 7, 4, "#8ae4ff"); const pr = Math.floor(env.game.frame / 2) % 3 * 5; R(x + 66, y - 1, 6, 3, O); R(x + 72, y - 12 + pr / 2, 3, 24 - pr, "#c8d0de");
      if (low && env.game.frame % 6 === 0) env.L.particles.push({ x: B.x + 20 + rnd(40), y: y - 14, vx: 30, vy: -40, g: -20, t: 0, life: 0.8, color: "#5a5060", size: 4 });
    }
    function gateAt(x, k) { if (k <= 0) return; const b = 32 + (FL - 32) * k; for (let q = 0; q < 3; q++) { R(x + q * 6 - 1, 32, 5, b - 32, O); R(x + q * 6, 32, 3, b - 33, "#a8a0b8"); R(x + q * 6, 32, 1, b - 33, "#d8d4e4"); } for (let y = b - 20; y > 32; y -= 30) { R(x - 2, y, 20, 5, O); R(x - 1, y + 1, 18, 3, "#7a7090"); } }
    function rockAt(x, y) { for (const [g, c] of [[1, O], [0, "#8a7884"]]) { ell(x, y, 19 + g, 13 + g, c); ell(x - 6, y - 5, 11 + g, 10 + g, c); ell(x + 8, y + 2, 11 + g, 12 + g, c); } ell(x - 5, y - 7, 9, 5, "#b0a0aa"); R(x + 3, y + 2, 7, 2, "#5e4e5c"); R(x - 9, y + 5, 5, 2, "#5e4e5c"); }

    const skyX = () => env.L.toge.D.sky * TILE - env.L.cam;
    function back() { // お城の 外は 夕やけの 空
      const S = env.L.toge, x0 = Math.max(0, skyX()); if (x0 >= W) return; const cam = env.L.cam, t = S.t;
      ctx.save(); ctx.beginPath(); ctx.rect(x0, 0, W - x0, H); ctx.clip();
      const c = ["#2c1c4e", "#43265e", "#64306a", "#8c3c6c", "#b84e62", "#dc6a54", "#f08c50", "#f8b060"]; for (let k = 0; k < 8; k++) R(0, k * 26, W, 26, c[k]); for (let k = 1; k < 8; k++) for (let x = 0; x < W; x += 4) R(x + (k % 2) * 2, k * 26 - 2, 2, 2, c[k]);
      for (let k = 0; k < 30; k++) R((hash(k) * W * 1.2 - cam * 0.02 + 900) % W, hash(k, 4) * 80, 1, 1, Math.sin(t * 2 + k) > 0 ? "#fff0d0" : "#c89ab8"); ell(300 - (cam - 2200) * 0.02, 150, 24, 24, "#ffd884"); ell(300 - (cam - 2200) * 0.02, 150, 20, 20, "#fff0b8");
      const vx = 110 - (cam - S.D.sky * TILE) * 0.12; for (let k = 0; k < 100; k++) R(vx - 18 - k * 1.05, 112 + k, 36 + k * 2.1, 1, k < 5 ? "#ff8a3a" : "#4a2038"); for (let k = 0; k < 60; k++) R(vx - 3 + Math.sin(k * 0.3) * 4, 114 + k, 5, 1, "#ff7a30"); for (let k = 0; k < 5; k++) { const u = (t * 0.12 + k / 5) % 1; ell(vx + Math.sin(k * 3 + u * 3) * 14 + u * 20, 108 - u * 90, 7 + u * 12, 5 + u * 8, "#5a2a4a"); }
      const land = S.D.land * TILE, cx = 250 - (cam - land + 150) * 0.25; if (cx < W + 120) for (let k = 0; k < 13; k++) { const h = 34 + hash(k, 8) * 66, X = cx - 90 + k * 17; R(X, 196 - h, 14, h, "#3a2450"); for (let q = 0; q < h / 8 - 1; q++) for (const z of [3, 8]) if (hash(k * 9 + q, z) > 0.4) R(X + z, 200 - h + q * 8, 3, 3, hash(q, k) > 0.5 ? "#6af0ff" : "#ff8ad0"); }
      for (const [par, y, col, hi, n] of [[0.25, 178, "#b0506a", "#d87a74", 9], [0.6, 204, "#e88a6a", "#ffc08a", 8]]) for (let k = 0; k < n; k++) { const X = ((k * 71 - cam * par - t * 6 * par) % (n * 71) + n * 71) % (n * 71) - 60; ell(X, y + hash(k, par) * 8, 42, 14, col); ell(X - 12, y - 7 + hash(k, par) * 8, 20, 11, col); ell(X - 13, y - 11 + hash(k, par) * 8, 14, 5, hi); }
      ctx.restore(); if (x0 > 0) R(x0, 0, 6, H, "#1a0a12");
    }
    function draw() {
      const L = env.L, S = L.toge, cam = L.cam, K = S.king, p = env.player, t = S.t;
      if (S.x0 - cam < W + 40 && S.x1 - cam > -40) {
        gateAt(S.x0 - cam, S.gateL); gateAt(S.x1 - cam - 16, S.gate);
        for (const r of S.rocks) {
          const x = r.x - cam, bx = r.bx - cam, by = 6 * TILE - (r.hit > 0.15 ? 4 : 0), ok = r.st === "hang", hot = ok && K.st === "stuck" && Math.abs(K.x - r.x) < 24 && Math.floor(t * 8) % 2;
          for (let y = 32; y < (ok ? 50 : 40); y += 5) { R(x - 2, y, 5, 5, O); R(x - 1, y + 1, 3, 3, "#c8c0d0"); } if (r.st !== "gone") rockAt(x, r.y - (ok && r.t < 0.4 ? (0.4 - r.t) * 60 : 0));
          R(bx, by, 16, 16, O); R(bx + 1, by + 1, 14, 14, !ok ? "#8a7a84" : hot ? "#ffffff" : "#ff6a4a"); R(bx + 1, by + 1, 14, 2, "#ffd0b0"); R(bx + 7, by + 4, 3, 5, hot ? "#ff3a2a" : "#ffffff"); R(bx + 7, by + 11, 3, 2, hot ? "#ff3a2a" : "#ffffff");
          if (hot) for (let k = 0; k < 4; k++) R(bx + 4 + k, by + 24 - k + Math.sin(t * 8) * 2, 8 - k * 2, 1, "#ffe06a");
        }
        if (K.st !== "gone") {
          const x = K.x - cam, angry = K.hp < HP - 1 || (K.st === "throw"), curl = K.st === "curl" || K.st === "roll" || K.st === "stuck", talk = L.bossTalk && Math.floor(env.game.frame / 6) % 2;
          if (K.st === "hit") king(x, FL, K.dir, angry, 1.15, K.t < 0.4 ? 0.55 : 0.75 + Math.sin(K.t * 30) * 0.05);
          else if (K.st === "flee" && K.up) king(x, K.y, K.dir, true);
          else if (curl) { ball(x + (K.st === "roll" ? 0 : Math.sin(t * 60) * 1.5) + (K.st === "stuck" ? K.dir * 3 : 0), FL - 19, K.a, angry); if (K.st === "curl") A.drawText(ctx, "!", x, FL - 58, "#ff5a4a", { align: "center", outline: O }); }
          else king(x, FL - (K.st === "walk" ? Math.abs(Math.sin(K.t * 9)) * 3 : 0) - (talk ? 2 : 0), K.dir, angry);
          if (K.st === "hit" || (K.st === "stuck" && K.t > 0.3)) for (let k = 0; k < 3; k++) { const a = t * 5 + k * 2.1, X = x + Math.cos(a) * 17, Y = FL - 46 + Math.sin(a) * 4; R(X - 2, Y, 5, 1, "#ffe06a"); R(X, Y - 2, 1, 5, "#ffe06a"); }
        }
      }
      const c = S.cage, x = c.x - cam;
      if (!S.fly && !S.landed && x > -60 && x < W + 60) { dragon(x, FL - 15, c.open ? t * 9 : 0.4 + Math.sin(t * 2) * 0.2); if (!c.open) { for (let k = -4; k <= 4; k++) { R(x + k * 10 - 2, FL - 58, 4, 58, O); R(x + k * 10 - 1, FL - 57, 2, 56, "#b8b0c8"); } for (const y of [FL - 62, FL - 5]) { R(x - 44, y, 89, 6, O); R(x - 43, y + 1, 87, 3, "#8a80a0"); } fn.say("たすけて〜!", x, FL - 82); } }
      if (S.landed) { dragon(S.landed.x - cam, S.landed.y, 0.3 + Math.sin(t * 3) * 0.4); if (Math.abs(p.x - S.landed.x) < 110) fn.bubble(["ドラゴンの 子", "ポポシティは あっちドラ!", "また いっしょに とぼうドラ!"], S.landed.x - cam, 126); }
      for (const h of S.hearts) if (!h.got) heart(h.x - cam, h.y + Math.sin(t * 4) * 3, 1.0);
      for (const f of S.foes) if (f.on) {
        const X = Math.round(f.x - cam), im = f.type === "rocket" ? img("rocketon", Math.floor(t * 8) % 2) : f.type === "hover" ? img("hovertoge", Math.floor(t * 8) % 2) : img("paragumi", 0); if (f.type === "rocket") { const k = Math.floor(t * 14) % 3; ell(X + im.width / 2 - 2, f.y, 5 + k, 3, "#ff7a2a"); ell(X + im.width / 2 - 3, f.y, 3, 1, "#ffe06a"); }
        ctx.drawImage(im, X - (im.width >> 1), Math.round(f.y - im.height / 2));
      }
      if (S.ship && S.ship.st !== "gone") ship(S.ship, cam);
      for (const s of S.spikes) { const a = Math.atan2(s.vy, s.vx), X = s.x - cam; line(X - Math.cos(a) * 6, s.y - Math.sin(a) * 6, X + Math.cos(a) * 6, s.y + Math.sin(a) * 6, 5, O); line(X - Math.cos(a) * 5, s.y - Math.sin(a) * 5, X + Math.cos(a) * 5, s.y + Math.sin(a) * 5, 2, "#ffffff"); }
      if (S.fly) { const F = S.fly; if (!(F.inv > 0 && F.hp < 3 && Math.floor(F.inv * 14) % 2)) S.frontWing = dragon(p.x + 9 - cam, p.y + 32, F.wing, { mouth: F.mouth > 0, noWing: true }); }
      for (const f of S.fires) { const X = f.x - cam; ell(X - 6, f.y, 6, 3, "#e8481c"); ell(X, f.y, 6, 5, "#ff7a2a"); ell(X + 1, f.y, 4, 3, "#ffd23a"); ell(X + 2, f.y, 2, 1, "#ffffff"); }
    }
    function heart(x, y, on) { for (const [g, c] of [[1, O], [0, on ? "#ff4a6a" : "#5a4a5a"]]) { ell(x - 3, y - 2, 3 + g, 3 + g, c); ell(x + 3, y - 2, 3 + g, 3 + g, c); for (let k = 0; k < 7 + g; k++) R(x - 6 - g + k, y - 1 + k, 13 + g * 2 - k * 2, 1, c); } if (on) R(x - 5, y - 4, 2, 2, "#ffd0d8"); }
    function front() {
      const S = env.L.toge, cam = env.L.cam; if (S.fly && S.frontWing) { S.frontWing(); S.frontWing = null; }
      for (const b of S.booms) { const u = b.t / 0.4; ell(b.x - cam, b.y, b.r * (0.5 + u * 0.6), b.r * (0.5 + u * 0.6), u < 0.3 ? "#ffffff" : u < 0.6 ? "#ffd23a" : "#ff7a2a"); if (u > 0.4) ell(b.x - cam, b.y, b.r * u * 0.8, b.r * u * 0.8, "#6a3a4a"); }
    }
    function hud() {
      const S = env.L.toge, F = S.fly; if (!F) return; const B = S.ship;
      for (let k = 0; k < 3; k++) heart(20 + k * 17, 38, k < F.hp);
      if (F.t < 6 && F.t > 0.8 && !env.L.bossTalk && !B) { fn.say("A: はばたく  B: 火の玉!", W / 2, 204); }
      if (B && !env.L.bossTalk && ["fight", "low", "ram", "back"].includes(B.st)) { A.drawText(ctx, "SPIKE KING", 122, 211, "#ffffff", { align: "right", outline: O }); R(130, 210, 126, 9, O); R(131, 211, 124, 7, "#3a2440"); R(131, 211, 124 * Math.max(0, B.hp) / SHIP, 7, B.hp < SHIP / 2 ? "#ff5a4a" : "#ffb03a"); if (B.st === "low" && Math.floor(B.t * 8) % 3) fn.say("たいあたりだ! 上へ にげろ!", 150, 188); }
    }
    // ポーズから もどった ときの 曲
    const song = () => { const S = env.L.toge, B = S.ship; return S.fly ? (B && ["fight", "low", "ram", "back"].includes(B.st) ? "boss" : "dragon") : ["wait", "gone"].includes(S.king.st) ? null : "boss"; };
    return { init, ride, update, back, draw, front, hud, song, dragon, ship, king, ball, heart };
  }
  window.PopoToge = { create };
})();
