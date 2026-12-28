// 5-6 かみなりの お城: おちてくる かみなり (traps) と ボス メタルポポ (湊の キャラ。ワールド 5 の さいごの ボス)
//   目の ねらいマークで ロックオン → かみなりを よぶ / 足の ドリルで ダッシュ・上から ドーン!
//   からだが 金ぞくなので ふんでも カキーン。でも 金ぞくは かみなりを ひきよせる!
//   たおすと、クレインぐんの かいしゅうき (5-5 の 大ゆそうきとは べつ) が 天じょうを やぶって 来て、クレーンで つりあげて つれて いく
//   じぶんの よんだ かみなりが メタルポポの 近くに おちると ビリビリ。その 間だけ ふめる。3 回で たおれる
// 使い方 (game.js から): const m = PopoMetal.create({ ctx, W, H, A, Snd, TILE, T, get L, get player, get game, fn })
//   m.init(lv) → L.metal  /  m.update(dt)  /  m.back() (はいけいの すぐ 前)  /  m.draw()  /  m.drawHud()
(() => {
  "use strict";
  const HP = 3, GRAV = 900, PULL = 76, WARN = 1; // PULL: かみなりを ひきよせる きょり
  const PLAN = [["dash", "lock"], ["dive", "lock", "dash", "lock"], ["dash", "dive", "lock"]];
  const FONT = '12px "DotGothic16", "Hiragino Kaku Gothic ProN", "Hiragino Sans", "Noto Sans JP", "Meiryo", "IPAGothic", sans-serif';

  function create(env) {
    const { ctx, W, H, A, Snd, TILE, T, fn } = env;
    const O = A.OUTLINE;
    const R = (x, y, w, h, c) => { ctx.fillStyle = c; ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); };
    const ell = (x, y, rx, ry, c) => { ctx.fillStyle = c; for (let d = -Math.floor(ry); d <= ry; d++) { const q = Math.round(rx * Math.sqrt(Math.max(0, 1 - (d / (ry + 0.5)) ** 2))); ctx.fillRect(Math.round(x) - q, Math.round(y) + d, q * 2 + 1, 1); } };
    const cx = (b) => b.x + b.w / 2, rnd = (n) => (Math.random() - 0.5) * n;
    const playing = () => env.game.mode === "play";

    function init(lv) {
      const d = lv.metal;
      return { d, x: 0, y: -90, w: 38, h: 48, vx: 0, vy: 0, hp: HP, state: "wait", t: 0, time: 0, face: -1, step: 0, minX: (d.x0 + 1) * TILE + 4, maxX: d.x1 * TILE - 42, floor: 192,
        waves: [], bolts: [], mark: null, note: 0, flash: 0, shots: 0 };
    }
    const AFTER = ["defeat", "call", "come", "hover", "hook", "grab", "lift", "done"]; // たおした あと
    const mood = (m) => HP - m.hp;
    const go = (m, s) => { m.state = s; m.t = 0; };
    const look = (m) => { m.face = Math.sign(cx(env.player) - cx(m)) || m.face; };
    function next(m) {
      const plan = PLAN[Math.min(2, mood(m))], s = plan[m.step++ % plan.length];
      look(m);
      if (s === "dash") { go(m, "rev"); Snd.play("ufo"); } else if (s === "dive") { go(m, "crouch"); } else { m.shots = 0; aim(m); }
    }
    function aim(m) { go(m, "lock"); m.mark = { x: cx(env.player), on: false }; Snd.play("select"); }
    const wall = (x, on) => { for (let y = 2; y <= 11; y++) fn.setTile(x, y, on ? T.HARD : T.EMPTY); };
    const spark = (x, y, n, c) => { for (let k = 0; k < n; k++) env.L.particles.push({ x, y, vx: rnd(220), vy: -40 - Math.random() * 150, g: 500, t: 0, life: 0.5, color: c || (k % 2 ? "#ffe14a" : "#ffffff"), size: 2 }); };

    // ---- ステージの かみなり: 雲が 光って、床の しるしが チカチカ → ドーン
    const phase = (m, q) => { const every = q.every || 3.2; return ((m.time + (q.off || 0)) % every + every) % every - (every - WARN - 0.35); }; // 0〜WARN: あいず、WARN〜: かみなり
    function updateTraps(m, dt) {
      const L = env.L, p = env.player;
      for (const q of m.d.traps || []) {
        const f = phase(m, q), x = q.x * TILE + 8, on = f >= WARN;
        if (on && !q.was && Math.abs(x - L.cam - W / 2) < W / 2) { Snd.play("explode"); m.flash = 0.12; spark(x, 190, 6); }
        q.was = on;
        if (on && playing() && fn.overlap(p, { x: x - 5, y: 40, w: 10, h: 152 })) fn.hurt(false);
      }
    }

    function strike(m) { // かみなり! メタルポポが 近いと 金ぞくの からだに すいよせられる
      const L = env.L, near = Math.abs(m.mark.x - cx(m)) < PULL;
      const x = near ? cx(m) : m.mark.x;
      m.bolts.push({ x: m.mark.x, x1: x, y1: near ? m.y + 2 : m.floor, t: 0, hit: near });
      m.mark = null; m.flash = 0.15; m.shots++; L.shake = 0.35; Snd.play("explode");
      spark(x, near ? m.y : m.floor, 14);
      if (near) { go(m, "zap"); m.note = 2.6; Snd.play("kingRoar"); }
    }

    function update(dt) {
      const L = env.L, m = L.metal, p = env.player, md = mood(m);
      m.time += dt; m.t += dt;
      if (L.shake > 0) L.shake -= dt;
      m.flash = Math.max(0, m.flash - dt); m.note = Math.max(0, m.note - dt);
      updateTraps(m, dt);
      const fall = () => { m.vy = Math.min(560, m.vy + GRAV * dt); m.y += m.vy * dt; if (m.y + m.h >= m.floor) { m.y = m.floor - m.h; m.vy = 0; return true; } return false; };
      const moveX = (v) => { const q = m.x + v * dt; m.x = Math.max(m.minX, Math.min(m.maxX, q)); return m.x !== q; };
      switch (m.state) {
        case "wait":
          if (p.onGround && p.x > m.minX + 26 && p.y + p.h >= m.floor - 3) {
            wall(m.d.x0, true); fn.puff(m.d.x0 * TILE + 8, 188, 6, "#c8c8e8");
            m.x = m.maxX - 50; m.y = -90; go(m, "drop");
            L.bossLock = m.d.x0 * TILE;
            Snd.stopMusic(); Snd.playMusic("metal");
          }
          return;
        case "drop":
          if (fall()) {
            Snd.play("kingLand"); L.shake = 0.5; fn.puff(cx(m), m.floor, 10, "#c8c8e8"); go(m, "roar");
            fn.bossTalk("metal", m, () => { go(m, "roar"); Snd.play("powerup"); });
          }
          break;
        case "roar": if (m.t > 0.7) next(m); break;
        // ---- ドリル ダッシュ
        case "rev":
          if (env.game.frame % 3 === 0) spark(cx(m) + m.face * 34, m.floor - 12, 1);
          if (m.t > 0.85 - 0.1 * md) { go(m, "dash"); Snd.play("kingJump"); }
          break;
        case "dash":
          if (env.game.frame % 3 === 0) fn.puff(cx(m) - m.face * 20, m.floor - 2, 1, "#c8c8e8");
          if (moveX(m.face * (185 + 22 * md))) { go(m, "rest"); L.shake = 0.3; Snd.play("bump"); spark(cx(m) + m.face * 30, m.floor - 20, 10); }
          break;
        // ---- 上から ドリル ドーン!
        case "crouch": if (m.t > 0.5) { go(m, "up"); m.vy = -620; Snd.play("kingJump"); fn.puff(cx(m), m.floor, 8, "#c8c8e8"); } break;
        case "up": m.y += m.vy * dt; if (m.y < -90) { m.y = -90; go(m, "above"); } break;
        case "above": { // かげが ポポを おいかける
          const long = 1.5 - 0.15 * md;
          if (m.t < long) moveX(Math.max(-1, Math.min(1, (cx(p) - cx(m)) / 10)) * 170);
          if (m.t > long + 0.45) { m.vy = 300; go(m, "dive"); Snd.play("ufo"); }
          break;
        }
        case "dive":
          if (fall()) {
            Snd.play("kingLand"); L.shake = 0.45; spark(cx(m), m.floor - 4, 12, "#b8a8e0"); go(m, "stuck");
            for (const dir of [-1, 1]) m.waves.push({ x: cx(m) - 6 + dir * 26, y: m.floor - 10, w: 12, h: 10, dir, v: 110 + 18 * md, t: 0 });
          }
          break;
        case "stuck": if (m.t > 1.1 - 0.15 * md) next(m); break;
        case "rest": if (m.t > 0.7 - 0.1 * md) next(m); break;
        // ---- ロックオン → かみなり
        case "lock": {
          const long = 1.9 - 0.2 * md;
          look(m);
          if (Math.abs(cx(p) - cx(m)) > 34) moveX(m.face * (36 + 8 * md)); // ポポに ちかづいてくる
          if (m.t < long) {
            m.mark.x += Math.max(-1, Math.min(1, (cx(p) - m.mark.x) / 6)) * 190 * dt;
            if (Math.floor(m.t * 5) !== Math.floor((m.t - dt) * 5)) Snd.play("select");
          } else if (!m.mark.on) { m.mark.on = true; Snd.play("appear"); }
          if (m.t > long + 0.75) { strike(m); if (m.state === "lock") go(m, "miss"); }
          break;
        }
        case "miss": if (m.t > 0.6) { if (m.shots < 2) aim(m); else next(m); } break;
        case "zap": // ビリビリ! いまなら ふめる
          if (env.game.frame % 5 === 0) spark(cx(m) + rnd(40), m.y + Math.random() * 40, 1);
          if (m.t > 3.3 - 0.25 * md) { m.note = 0; Snd.play("kingRoar"); next(m); }
          break;
        case "hit":
          if (m.t > 1.1) {
            if (m.hp > 0) { m.step = 0; next(m); } else {
              go(m, "defeat");
              fn.bossTalk("metalEnd", m, () => { m.t = 0; Snd.play("kingDown"); L.shake = 0.8; });
            }
          }
          break;
        case "defeat": // ドカンドカン… プシュー
          if (env.game.frame % 9 === 0) { fn.puff(cx(m) + rnd(50), m.y + Math.random() * 40, 5, env.game.frame % 2 ? "#ffb03a" : "#e8e8f8"); spark(cx(m) + rnd(40), m.y + 20, 3); }
          if (m.t > 1.6) {
            go(m, "call"); m.waves = []; m.mark = null; Snd.stopMusic();
            m.ship = { x: Math.max(m.minX + 63, Math.min(m.maxX - 25, cx(m))), y: -90, hook: 0, vy: 0 };
          }
          break;
        // ---- クレインぐんの かいしゅうき が むかえに 来る
        case "call": { // ゴゴゴゴ… 天じょうから すなが パラパラ
          const s = m.ship;
          L.shake = 0.12;
          if (env.game.frame % 5 === 0) L.particles.push({ x: s.x + rnd(130), y: 34, vx: rnd(20), vy: 20, g: 400, t: 0, life: 0.8, color: "#a8a4c8", size: 2 });
          if (Math.floor(m.t * 5) !== Math.floor((m.t - dt) * 5)) Snd.play("bump");
          if (m.t > 1.3) {
            const c = Math.floor(s.x / TILE);
            for (let x = Math.max(m.d.x0 + 1, c - 5); x <= Math.min(m.d.x1 - 1, c + 5); x++) for (let y = 0; y < 2; y++) {
              fn.setTile(x, y, T.EMPTY);
              L.particles.push({ x: x * TILE + 4, y: y * TILE + 8, vx: rnd(200), vy: -60 - Math.random() * 120, g: 900, t: 0, life: 1.3, color: y ? "#6a6490" : "#8a84b0", size: 6, outline: true });
            }
            L.shake = 0.6; Snd.play("explode"); go(m, "come");
          }
          break;
        }
        case "come": {
          const s = m.ship, u = Math.min(1, m.t / 1.4);
          s.y = -90 + 106 * (1 - (1 - u) ** 3);
          if (u >= 1) {
            go(m, "hover");
            fn.bossTalk("metalShip", { x: s.x - 1, w: 2, y: 104, h: 2 }, () => { go(m, "hook"); Snd.play("ufo"); });
          }
          break;
        }
        case "hover": break;
        case "hook": { // クレーンが ウィーン
          const s = m.ship, need = m.y - (s.y + 50);
          s.hook = Math.min(need, s.hook + 75 * dt);
          if (s.hook >= need) { go(m, "grab"); Snd.play("kingLand"); L.shake = 0.25; spark(cx(m), m.y, 10); }
          break;
        }
        case "grab": if (m.t > 0.6) { go(m, "lift"); Snd.play("ufo"); fn.puff(cx(m), m.floor, 8, "#c8c8e8"); } break;
        case "lift": {
          const s = m.ship;
          s.vy = Math.min(120, s.vy + 70 * dt); s.y -= s.vy * dt; m.y -= s.vy * dt;
          m.x += (s.x - cx(m)) * Math.min(1, dt * 1.5);
          if (m.y < -90) {
            go(m, "done"); wall(m.d.x1, false); fn.puff(m.d.x1 * TILE + 8, 150, 12, "#c8c8e8");
            L.bossLock = null; m.ship = null;
            const gx = Math.min(cx(m), m.maxX - 30);
            for (let k = 0; k < 12; k++) fn.addCoin(gx - 60 + k * 10, 130 - (k % 3) * 14);
            env.game.score += 10000; L.popups.push({ x: gx - 14, y: 120, text: "10000", t: 0 });
            Snd.stopMusic(); Snd.play("star"); setTimeout(() => { if (env.L === L && env.game.mode === "play") Snd.playMusic(L.music); }, 900);
          }
          break;
        }
        case "done": break;
      }
      for (const b of m.bolts) b.t += dt;
      const live = m.bolts.find((b) => !b.hit && b.t < 0.3);
      if (live && playing() && fn.overlap(p, { x: live.x - 6, y: 30, w: 12, h: 162 })) fn.hurt(false);
      m.bolts = m.bolts.filter((b) => b.t < 0.4);
      for (const w of m.waves) { w.t += dt; w.x += w.dir * w.v * dt; if (w.x < m.minX - 4 || w.x > m.maxX + 34) w.dead = true; else if (playing() && fn.overlap(p, w)) fn.hurt(false); }
      m.waves = m.waves.filter((w) => !w.dead);

      // ポポと ぶつかる
      if (!playing() || ["drop", "up", "above", "hit", ...AFTER].includes(m.state) || !fn.overlap(p, m)) return;
      const top = p.vy > 0 && p.y + p.h - m.y < 20;
      if (m.state === "zap") {
        if (!top) return;
        m.hp--; m.note = 0; go(m, "hit");
        p.vy = -380; p.onGround = false; p.jumping = false; p.vx = (Math.sign(cx(p) - cx(m)) || 1) * 110;
        L.shake = 0.4; Snd.play("stomp"); spark(cx(m), m.y, 16, "#c8d0e0"); fn.addScore(1000);
      } else if (top) { // 金ぞくの あたまで カキーン
        p.vy = -300; p.onGround = false; p.y = m.y - p.h; p.vx = (Math.sign(cx(p) - cx(m)) || 1) * 120;
        Snd.play("bump"); fn.sparkle(cx(m), m.y - 6, "#ffffff");
      } else fn.hurt(false);
    }

    // ---------------------------------------------------------------- 絵
    const tint = {};
    function art(col, flip) {
      const src = window.PopoChars.img("metalpopo", 0, flip);
      if (!col) return src;
      const key = col + flip;
      if (!tint[key]) {
        const c = document.createElement("canvas"); c.width = src.width; c.height = src.height;
        const q = c.getContext("2d"); q.drawImage(src, 0, 0); q.globalCompositeOperation = "source-atop"; q.fillStyle = col; q.fillRect(0, 0, c.width, c.height);
        tint[key] = c;
      }
      return tint[key];
    }
    function bolt(x0, y0, x1, y1, seed) { // ギザギザの かみなり
      for (const [w, c] of [[11, "#ffb03a"], [7, "#ffe14a"], [3, "#ffffff"]]) for (let y = y0; y < y1; y += 2) {
        const u = (y - y0) / (y1 - y0), q = Math.floor((y + seed) / 14), z = (((y + seed) % 14) / 14 - 0.5) * (q % 2 ? 10 : -10);
        R(x0 + (x1 - x0) * u * u + z - w / 2, y, w, 2, c);
      }
    }
    function cloud(x, y, lit) { for (const [g, c] of [[1, O], [0, lit ? "#fff0a0" : "#5a5488"]]) { ell(x - 11, y + 2, 9 + g, 6 + g, c); ell(x + 11, y + 2, 9 + g, 6 + g, c); ell(x, y - 2, 12 + g, 8 + g, c); } R(x - 16, y + 5, 32, 3, lit ? "#ffc84a" : "#403a68"); }
    function drill(x, y, len, w, side, t) { // side: 0 = 下むき、±1 = よこむき
      for (let k = -1; k <= len; k++) {
        const r = Math.max(0, w * (1 - k / len)) , on = Math.floor((k + t * 60) / 4) % 2, c = on ? "#ffd23a" : "#b8861a";
        if (side) { R(x + side * k, y - r - 1, 1, r * 2 + 2, O); if (k >= 0 && r > 0.5) { R(x + side * k, y - r, 1, r * 2, c); R(x + side * k, y - r, 1, 1, "#fff0a0"); } }
        else { R(x - r - 1, y + k, r * 2 + 2, 1, O); if (k >= 0 && r > 0.5) { R(x - r, y + k, r * 2, 1, c); R(x - r, y + k, 1, 1, "#fff0a0"); } }
      }
    }
    function scope(x, y, r, c, t) { // ねらいの マーク (メタルポポの 目と おなじ)
      for (const [g, col] of [[1, O], [0, c]]) for (let k = 0; k < 40; k++) { const a = k / 40 * Math.PI * 2; R(x + Math.cos(a) * r - 1 - g, y + Math.sin(a) * r - 1 - g, 2 + g * 2, 2 + g * 2, col); }
      for (let k = 0; k < 4; k++) { const a = t * 2 + k * Math.PI / 2; for (let q = r - 5; q < r + 4; q++) R(x + Math.cos(a) * q - 1, y + Math.sin(a) * q - 1, 2, 2, c); }
      R(x - 1, y - 1, 3, 3, c);
    }
    function back() { const m = env.L.metal; if (m && m.flash > 0) R(0, 0, W, H, `rgba(230,220,255,${(m.flash * 3).toFixed(2)})`); }

    function draw() {
      const L = env.L, m = L.metal, cam = L.cam;
      for (const q of m.d.traps || []) {
        const x = q.x * TILE + 8 - cam; if (x < -30 || x > W + 30) continue;
        const f = phase(m, q), warn = f > 0 && f < WARN, blink = warn && Math.floor(f * 12) % 2 === 0;
        if (warn) { R(x - 8, 189, 17, 3, blink ? "#ffe14a" : "#c83a4a"); if (blink) for (let y = 48; y < 188; y += 10) R(x - 1, y, 2, 5, "rgba(255,240,140,0.7)"); }
        else if (f < 0) R(x - 8, 190, 17, 2, "#7a5ac8");
        if (f >= WARN) bolt(x, 40, x, 192, Math.floor(m.time * 30) * 7);
        cloud(x + (warn ? Math.sin(m.time * 60) : 0), 40, blink || f >= WARN);
      }
      if (m.state === "wait") return;
      for (const w of m.waves) { const x = w.x - cam, h = 9 + Math.floor(w.t * 14) % 4; for (let k = 0; k < 3; k++) { R(x + k * 4 - 1, 191 - h + k % 2 * 3, 5, h, O); R(x + k * 4, 192 - h + k % 2 * 3, 3, h - k % 2 * 3, k % 2 ? "#ffffff" : "#ffe14a"); } }
      if (m.state === "above") { const s = 10 + Math.min(12, m.t * 9), x = cx(m) - cam; ell(x, 191, s, 2, "rgba(10,5,30,0.6)"); if (Math.floor(m.time * 8) % 2) { R(x - 2, 40, 5, 9, O); R(x - 1, 40, 3, 8, "#ff5a4a"); for (let k = 0; k < 5; k++) R(x - 4 + k, 48 + k, 9 - k * 2, 1, "#ff5a4a"); } }
      if (m.ship) drawCable(m, cam);
      if (m.y > -80) drawBody(m, cam);
      if (m.ship) { drawClaw(m, cam); drawShip(m.ship.x - cam, m.ship.y, m.time); }
      if (m.mark) {
        const x = m.mark.x - cam, y = 172, c = m.mark.on ? (Math.floor(m.time * 14) % 2 ? "#ff3a3a" : "#ffffff") : "#ff8a3a";
        if (m.mark.on) for (let q = 30; q < 150; q += 10) R(x - 1, q, 2, 5, "rgba(255,240,140,0.75)");
        cloud(x, 30, m.mark.on && Math.floor(m.time * 14) % 2);
        scope(x, y, m.mark.on ? 13 : 17, c, m.time);
        if (Math.abs(m.mark.x - cx(m)) < PULL) for (let k = 0; k < 3; k++) { const u = (m.time * 1.5 + k / 3) % 1; R(x + (cx(m) - cam - x) * u, 60 + (m.y - 60) * u, 2, 2, "#ffe14a"); } // 金ぞくに すいよせられそう
      }
      for (const b of m.bolts) if (b.t < 0.32) bolt(b.x - cam, 34, b.x1 - cam, b.y1, Math.floor(b.t * 30) * 9);
    }
    function drawBody(m, cam) {
      const L = env.L, zap = m.state === "zap", hit = m.state === "hit", off = AFTER.includes(m.state);
      let w = 72, h = 72, x = cx(m) - cam, bot = m.y + m.h + 9; // ドリルの 先は 床の 中
      if (m.state === "crouch" || m.state === "stuck") { h = 64; w = 78; }
      else if (hit) { h = 56 + Math.round(Math.sin(m.t * 30) * 3); w = 82; }
      else if (off) { h = ["grab", "lift"].includes(m.state) ? 72 : m.state === "defeat" ? 64 : 60; w = h === 72 ? 70 : 76; }
      else if (["lock", "roar"].includes(m.state)) h = 72 - Math.round(Math.abs(Math.sin(m.time * 7)) * 3);
      if (zap || m.state === "rev" || (m.state === "defeat" && !L.bossTalk)) x += Math.round(Math.sin(m.time * 70) * 2);
      const col = zap ? (Math.floor(m.time * 14) % 2 ? "rgba(255,240,120,0.65)" : "rgba(40,30,110,0.55)") : hit ? (Math.floor(m.t * 16) % 2 ? "rgba(255,90,80,0.55)" : null) : off ? "rgba(40,34,70,0.45)" : null;
      const flip = m.face < 0, X = Math.round(x - w / 2), Y = Math.round(bot - h);
      ctx.save(); ctx.imageSmoothingEnabled = false;
      ctx.beginPath(); ctx.rect(0, -100, W, 100 + m.floor); ctx.clip();
      if (m.state === "dive" || m.state === "stuck") drill(x, m.y + m.h - 12, 26, 13, 0, m.state === "dive" ? m.time : 0);
      ctx.drawImage(art(col, flip), X, Y, w, h);
      if (m.state === "rev" || m.state === "dash") drill(x + m.face * 20, m.y + m.h - 14, 28, 12, m.face, m.time);
      // 目: 絵の 目は (17.5, 13)。きげんで かわる
      const ex = X + (flip ? 36 - 17.5 : 17.5) / 36 * w, ey = Y + 15.5 / 36 * h;
      if (off || hit || zap) { ell(ex, ey, 10, 10, O); ell(ex, ey, 9, 9, off ? "#3a3650" : "#ffffff"); for (let k = -5; k <= 5; k++) { R(ex + k - 1, ey + k - 1, 2, 2, off ? "#8a86a8" : O); R(ex + k - 1, ey - k - 1, 2, 2, off ? "#8a86a8" : O); } }
      else if (m.state === "lock" && Math.floor(m.time * 8) % 2) R(ex - 3, ey - 3, 6, 6, "#ff3a3a");
      // しょっかくの 先が ピカピカ (かみなりを よぶ アンテナ)
      if (m.state === "lock" || zap) for (const ax of [11.5, 21.5]) if (Math.floor(m.time * 12 + ax) % 2) { const u = X + (flip ? 36 - ax : ax) / 36 * w; ell(u, Y + 3.5 / 36 * h, 5, 5, "rgba(255,240,120,0.85)"); }
      ctx.restore();
      if (zap && Math.floor(m.t * 4) % 2 === 0) { const y = Y - 16; R(x - 2, y - 8, 5, 9, O); R(x - 1, y - 7, 3, 8, "#ffe14a"); for (let k = 0; k < 5; k++) { R(x - 5 + k, y + k, 11 - k * 2, 2, O); R(x - 4 + k, y + k, Math.max(1, 9 - k * 2), 1, "#ffe14a"); } } // ↓ ふんで!
      if (off && m.state !== "defeat") { for (let k = 0; k < 3; k++) { const q = (m.time * 0.35 + k / 3) % 1; ctx.globalAlpha = 0.6 * (1 - q); ell(x + Math.sin(q * 6 + k) * 5, Y - q * 40, 3 + q * 5, 3 + q * 4, "#a8a4c0"); ctx.globalAlpha = 1; } }
    }
    // ---- かいしゅうき: プロペラ 2 つと 大きな クレーン (右むき、130 x 52)
    let hull = null;
    function shipImg() {
      if (hull) return hull;
      const c = document.createElement("canvas"); c.width = 132; c.height = 54; const g = c.getContext("2d");
      const r = (x, y, w, h, col) => { g.fillStyle = col; g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); };
      // プロペラの はしら
      for (const x of [22, 104]) { r(x, 4, 8, 16, O); r(x + 1, 5, 6, 15, "#5a6e78"); r(x + 1, 5, 2, 15, "#8aa0a8"); }
      // しっぽ
      for (let y = 0; y < 18; y++) { r(2 + y * 0.4, 8 + y, 14, 1, O); if (y) r(3 + y * 0.4, 8 + y, 12, 1, y < 6 ? "#ff8a2a" : "#3e525c"); }
      // どうたい
      const top = (x) => 16 + (x < 16 ? (16 - x) * 0.7 : x > 104 ? ((x - 104) / 24) ** 2 * 15 : 0), bot = (x) => 44 - (x < 24 ? (24 - x) * 0.6 : x > 112 ? ((x - 112) / 16) ** 2 * 8 : 0);
      for (let x = 4; x < 129; x++) { const a = Math.round(top(x)), b = Math.round(bot(x)); r(x, a - 1, 1, b - a + 2, O); if (x < 5 || x > 127) continue; r(x, a, 1, b - a, "#4a606a"); r(x, a, 1, 3, "#7c949c"); r(x, b - 6, 1, 6, "#324049"); }
      for (let x = 20; x < 96; x += 19) for (let y = 21; y < 37; y += 4) r(x, y, 1, 2, "#384a54");
      for (let x = 14; x < 112; x++) for (let y = 38; y < 42; y++) r(x, y, 1, 1, (x + y) % 10 < 5 ? "#ffc83a" : "#241c2c"); // しましま
      // まど (赤い バイザー)
      for (let y = 0; y < 9; y++) { r(103 + y * 0.3, 22 + y, 21 - y * 0.2, 1, O); if (y && y < 8) r(104 + y * 0.3, 22 + y, 18, 1, y < 3 ? "#ff9a8a" : "#e02a3a"); }
      r(108, 24, 5, 2, "#ffffff");
      // クレーンの レール
      r(8, 45, 116, 5, O); r(9, 46, 114, 2, "#ff8a2a"); r(9, 48, 114, 1, "#a84a1a");
      const t = document.createElement("canvas"); t.width = 34; t.height = 12; fn.krain(t.getContext("2d"), 1, 2);
      g.imageSmoothingEnabled = false; g.drawImage(t, 33, 19, 51, 18);
      return (hull = c);
    }
    function drawShip(x, y, t) {
      const X = Math.round(x - 66), Y = Math.round(y + Math.sin(t * 3) * 1);
      ctx.drawImage(shipImg(), X, Y);
      for (const dx of [26, 108]) { // くるくる プロペラ
        const q = Math.abs(Math.cos(t * 26 + dx)) * 30 + 4;
        ctx.globalAlpha = 0.35; R(X + dx - 34, Y + 1, 68, 3, "#dfe8f0"); ctx.globalAlpha = 1;
        R(X + dx - q - 1, Y, q * 2 + 2, 4, O); R(X + dx - q, Y + 1, q * 2, 2, "#c8d4dc"); R(X + dx - 3, Y - 2, 7, 8, O); R(X + dx - 2, Y - 1, 5, 6, "#ff8a2a");
      }
      if (Math.floor(t * 4) % 2) { ell(X + 6, Y + 34, 3, 3, O); ell(X + 6, Y + 34, 2, 2, "#ff3a3a"); }
    }
    const clawOn = (m) => ["grab", "lift"].includes(m.state);
    function drawCable(m, cam) {
      const s = m.ship; if (m.state === "call" || m.state === "come") return;
      const x = cx(m) - cam, y0 = s.y + 50, y1 = y0 + s.hook;
      for (let y = y0; y < y1; y += 1) { R(x - 2, y, 5, 1, O); R(x - 1, y, 3, 1, Math.floor((y - y1) / 3) % 2 ? "#c8d0d8" : "#7a8490"); }
    }
    function drawClaw(m, cam) { // つめの 3 本 ある クレーンの 手
      const s = m.ship; if (m.state === "call" || m.state === "come") return;
      const x = cx(m) - cam, y = s.y + 50 + s.hook, open = clawOn(m) ? 0 : 7;
      R(x - 9, s.y + 44, 19, 8, O); R(x - 8, s.y + 45, 17, 6, "#ffc83a"); // レールの 台車
      R(x - 8, y - 6, 17, 8, O); R(x - 7, y - 5, 15, 6, "#ff8a2a"); R(x - 7, y - 5, 15, 2, "#ffc08a");
      for (const d of [-1, 1]) for (const [g, c] of [[1, O], [0, "#c8d0d8"]]) for (let k = 0; k < 20; k++) {
        const out = k < 9 ? 8 + k * 1.4 : 20.6 - (k - 9) * 0.9;
        R(x + d * (out + open * k / 20) - 1 - g, y - 2 + k - g, 3 + g * 2, 1 + g * 2, c);
      }
    }
    function drawHud() {
      const m = env.L.metal;
      if (env.L.bossTalk || ["wait", "drop", ...AFTER].includes(m.state)) return;
      A.drawText(ctx, "METAL POPO", W / 2, 34, "#e8f0ff", { align: "center", shadow: O });
      for (let i = 0; i < HP; i++) { const x = W / 2 - 22 + i * 16; R(x - 1, 43, 12, 8, O); R(x, 44, 10, 6, i < m.hp ? "#ffd23a" : "#3a3650"); }
      const s = m.note > 0 ? "メタルポポが ビリビリ! いまだポ!" : m.hp === HP && m.state === "lock" ? "金ぞくは かみなりを ひきよせるポ!" : "";
      if (s) {
        ctx.font = FONT; ctx.textBaseline = "top"; ctx.textAlign = "center";
        const w = Math.ceil(ctx.measureText(s).width) + 16;
        R(W / 2 - w / 2 - 1, 56, w + 2, 20, O); R(W / 2 - w / 2, 57, w, 18, m.note > 0 ? "#7a3a10" : "#2a2458");
        ctx.fillStyle = "#ffe08a"; ctx.fillText(s, W / 2, 60); ctx.textAlign = "left";
      }
    }
    return { init, update, back, draw, drawHud, shipImg, drawShip };
  }
  window.PopoMetal = { create };
})();
