// 4-6 ピラミッドの ボス ギラミッド (ワールド 4 の さいごの ボス) の しくみ
//   大ジャンプで ドシーン! (砂の なみが 走る) / 砂に もぐって 足もとから ドーン! / 水と 砂を すいこむ
//   頭が とがっているので ふだんは ふめない。すいこんだ あと おなかが 水で パンパンに なった ときだけ ふめる。3 回で たおれる
// 使い方 (game.js から): const g = PopoGira.create({ ctx, W, H, A, Input, Snd, TILE, T, get L, get player, get game, fn })
//   g.init(lv) → L.gira  /  g.update(dt)  /  g.drawBack() (タイルの うしろ)  /  g.draw()  /  g.drawHud()
(() => {
  "use strict";
  const HP = 3, GRAV = 900;
  const PLAN = [["hop", "hop", "suck"], ["hop", "dig", "suck"], ["dig", "hop", "hop", "suck"]];
  const FONT = '12px "DotGothic16", "Hiragino Kaku Gothic ProN", "Hiragino Sans", "Noto Sans JP", "Meiryo", "IPAGothic", sans-serif';

  function create(env) {
    const { ctx, W, H, A, Snd, TILE, T, fn } = env;
    const O = A.OUTLINE;
    const R = (x, y, w, h, c) => { ctx.fillStyle = c; ctx.fillRect(Math.round(x), Math.round(y), w, h); };
    const ell = (x, y, rx, ry, c) => { ctx.fillStyle = c; ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); ctx.fill(); };
    const cx = (b) => b.x + b.w / 2;
    const rnd = (n) => (Math.random() - 0.5) * n;

    function init(lv) {
      const d = lv.gira;
      return {
        d, x: 0, y: -90, w: 60, h: 54, vy: 0, hp: HP, state: "wait", t: 0, time: 0, face: -1, step: 0, sink: 0,
        minX: (d.x0 + 1) * TILE + 4, maxX: d.x1 * TILE - 64, floor: 192, waves: [], balls: [], water: 0, dir: 1, note: 0, beam: 0,
      };
    }
    const mood = (g) => HP - g.hp;
    const go = (g, s) => { g.state = s; g.t = 0; };
    function next(g) { // つぎの こうげき
      const plan = PLAN[Math.min(2, mood(g))];
      const s = plan[g.step % plan.length];
      g.step++;
      g.face = Math.sign(cx(env.player) - cx(g)) || g.face;
      go(g, s === "hop" ? "crouch" : s === "dig" ? "sink" : "suck");
      if (s === "suck") Snd.play("ufo");
      if (s === "dig") Snd.play("kingRoar");
    }
    const wall = (x, on) => { for (let y = 2; y <= 11; y++) fn.setTile(x, y, on ? T.HARD : T.EMPTY); };
    const drop = (x, y, vx, vy, size = 2) => env.L.particles.push({ x, y, vx, vy, g: 600, t: 0, life: 0.8, color: Math.random() < 0.5 ? "#5ac8ff" : "#c8f4ff", size });

    function update(dt) {
      const L = env.L, g = L.gira, p = env.player;
      g.time += dt; g.t += dt;
      if (L.shake > 0) L.shake -= dt;
      if (g.note > 0) g.note -= dt;
      const playing = () => env.game.mode === "play";
      const land = (waves) => {
        Snd.play("kingLand"); L.shake = 0.3; fn.puff(cx(g), g.floor, 10, "#e8c890");
        if (waves) for (const dir of [-1, 1]) g.waves.push({ x: cx(g) - 7 + dir * 30, y: g.floor - 11, w: 14, h: 11, dir, v: 105 + 20 * mood(g), t: 0 });
      };
      const fall = () => { g.vy = Math.min(560, g.vy + GRAV * dt); g.y += g.vy * dt; if (g.y + g.h >= g.floor) { g.y = g.floor - g.h; g.vy = 0; return true; } return false; };
      const moveX = (v) => { g.x = Math.max(g.minX, Math.min(g.maxX, g.x + v * dt)); };
      switch (g.state) {
        case "wait":
          if (p.onGround && p.x > g.minX + 26 && p.y + p.h >= g.floor - 3) {
            wall(g.d.x0, true); fn.puff(g.d.x0 * TILE + 8, 188, 6, "#e8c890");
            g.x = g.maxX - 50; g.y = -90; g.vy = 0; go(g, "drop");
            L.bossLock = g.d.x0 * TILE;
            Snd.stopMusic(); Snd.playMusic("gira");
          }
          return;
        case "drop":
          if (fall()) { land(false); L.shake = 0.5; go(g, "roar"); fn.bossTalk("gira", g, () => { go(g, "roar"); Snd.play("kingRoar"); }); }
          break;
        case "roar": if (g.t > 0.9) next(g); break;
        case "crouch":
          if (g.t > 0.55 - 0.08 * mood(g)) {
            const lim = 125 + 20 * mood(g);
            g.vx = Math.max(-lim, Math.min(lim, (cx(p) - cx(g)) / 0.93));
            g.vy = -420; go(g, "air"); Snd.play("kingJump");
          }
          break;
        case "air": moveX(g.vx); if (fall()) { land(true); go(g, "rest"); } break;
        case "rest": if (g.t > 0.75 - 0.12 * mood(g)) next(g); break;
        case "sink":
          g.sink = Math.min(1, g.t / 0.6);
          if (env.game.frame % 3 === 0) fn.puff(cx(g) + rnd(60), g.floor, 1, "#e8c890");
          if (g.sink >= 1) go(g, "under");
          break;
        case "under": { // 砂けむりが 足もとへ ちかづいてくる
          const long = 1.5 - 0.15 * mood(g);
          if (g.t < long) moveX(Math.max(-1, Math.min(1, (cx(p) - cx(g)) / 12)) * (92 + 12 * mood(g)));
          if (env.game.frame % (g.t < long ? 5 : 2) === 0) fn.puff(cx(g) + rnd(g.t < long ? 24 : 50), g.floor, 1, "#e8c890");
          if (g.t >= long && !g.rumble) { g.rumble = true; Snd.play("bump"); L.shake = 0.4; }
          if (g.t > long + 0.5) { g.rumble = false; g.vy = -330; go(g, "rise"); land(false); }
          break;
        }
        case "rise": g.sink = Math.max(0, 1 - g.t / 0.14); if (fall()) { land(mood(g) >= 2); g.sink = 0; go(g, "rest"); } break;
        case "suck": {
          const dur = 3;
          g.face = Math.sign(cx(p) - cx(g)) || g.face;
          if (g.t > 0.6 && g.t < dur) {
            const dir = Math.sign(cx(g) - cx(p)), nx = p.x + dir * (46 + 6 * mood(g)) * dt;
            if (playing() && !fn.overlapsSolid(nx, p.y, p.w, p.h)) p.x = nx;
            const side = -dir;
            if (env.game.frame % 2 === 0) { // すいこまれる 水と 砂
              const x = cx(g) + side * (80 + Math.random() * 130), y = 70 + Math.random() * 115;
              L.particles.push({ x, y, vx: (cx(g) + side * 14 - x) / 0.6, vy: (g.y + 40 - y) / 0.6, g: 0, t: 0, life: 0.55, color: ["#5ac8ff", "#c8f4ff", "#f0d8a0"][env.game.frame % 3], size: 2 });
            }
            const n = g.thrown || 0;
            if (n < mood(g) && g.t > 1 + n * 0.9) { // うしろから 砂の かたまりが とんでくる
              g.thrown = n + 1;
              g.balls.push({ x: side > 0 ? g.d.x1 * TILE - 18 : (g.d.x0 + 1) * TILE + 4, y: g.floor - 15, w: 12, h: 12, vx: -side * 130, vy: 0, g: 0, t: 0, sand: true });
            }
          }
          if (g.t >= dur) { g.thrown = 0; g.h = 44; g.y = g.floor - 44; go(g, "full"); Snd.play("appear"); g.note = 2.6; }
          break;
        }
        case "full":
          if (env.game.frame % 9 === 0) drop(cx(g) + rnd(50), g.y + 4, rnd(60), -90);
          if (g.t > 3.4 - 0.3 * mood(g)) { // ふめなかったら 水を ふき出す
            g.h = 54; g.y = g.floor - 54; go(g, "spit"); Snd.play("splash");
            const n = 3 + mood(g);
            for (let k = 0; k < n; k++) g.balls.push({ x: cx(g) - 5, y: g.y - 8, w: 10, h: 10, vx: (k - (n - 1) / 2) * 62 + 14 * g.face, vy: -330, g: 620, t: 0 });
          }
          break;
        case "spit": if (g.t > 1.6) next(g); break;
        case "burst": // ふまれて 水が プシュー!
          for (let k = 0; k < 3; k++) drop(cx(g) + rnd(12), g.y - 4, rnd(150), -200 - Math.random() * 190, 3);
          if (g.t > 1.3) {
            if (g.hp <= 0) { go(g, "defeat"); fn.bossTalk("giraEnd", g, () => { Snd.play("kingDown"); Snd.play("splash"); L.shake = 1; g.vy = -40; }); } else { g.h = 54; g.y = g.floor - 54; g.step = 0; Snd.play("kingRoar"); next(g); }
          }
          break;
        case "defeat": // 水ばしらに のって とんでいく
          g.vy -= 420 * dt; g.y += g.vy * dt; g.beam = g.floor - g.y - g.h; L.shake = 0.1;
          for (let k = 0; k < 3; k++) drop(cx(g) + rnd(50), g.y + g.h, rnd(200), -60 - Math.random() * 120, 3);
          if (g.y < -110) {
            go(g, "done");
            wall(g.d.x1, false); fn.puff(g.d.x1 * TILE + 8, 150, 12, "#e8c890");
            L.bossLock = null; g.waves = []; g.balls = [];
            for (let k = 0; k < 12; k++) fn.addCoin(cx(g) - 60 + k * 10, 150 - (k % 3) * 14);
            env.game.score += 10000; L.popups.push({ x: cx(g) - 14, y: 120, text: "10000", t: 0 });
            Snd.stopMusic(); Snd.play("star"); setTimeout(() => { if (env.game.mode === "play") Snd.playMusic(L.music); }, 900);
          }
          break;
        case "done": g.beam = Math.max(0, 200 - g.t * 60); if (g.t < 3) drop(cx(g) + rnd(60), 40, rnd(120), 0, 3); break;
      }
      const aim = g.state === "done" ? 9 : mood(g) * 2;
      g.water += (aim - g.water) * Math.min(1, dt * 2);

      for (const w of g.waves) { w.t += dt; w.x += w.dir * w.v * dt; if (w.x < g.minX - 6 || w.x > g.maxX + 56) w.dead = true; else if (playing() && fn.overlap(p, w)) fn.hurt(false); }
      for (const b of g.balls) {
        b.t += dt; b.vy += b.g * dt; b.x += b.vx * dt; b.y += b.vy * dt;
        const gone = b.sand ? Math.abs(b.x + 6 - cx(g)) < 24 : b.y + b.h > g.floor;
        if (gone) { b.dead = true; if (!b.sand) { for (let k = 0; k < 5; k++) drop(b.x + 5, g.floor - 3, rnd(90), -80); } } else if (playing() && b.t > 0.2 && fn.overlap(p, b)) { b.dead = true; fn.hurt(false); }
      }
      g.waves = g.waves.filter((w) => !w.dead); g.balls = g.balls.filter((b) => !b.dead);

      // ポポと ぶつかる
      if (!playing() || g.sink > 0.4 || ["burst", "defeat", "done", "drop"].includes(g.state) || !fn.overlap(p, g)) return;
      const top = p.vy > 0 && p.y + p.h - g.y < 18;
      if (g.state === "full") {
        if (!top) return;
        g.hp--; go(g, "burst"); g.note = 0;
        p.vy = -380; p.onGround = false; p.jumping = false; p.vx = (Math.sign(cx(p) - cx(g)) || 1) * 110;
        L.shake = 0.4; Snd.play("stomp"); Snd.play("splash"); fn.addScore(1000);
      } else if (top) { // とがった 頭で カキーン
        p.vy = -300; p.onGround = false; p.y = g.y - p.h; p.vx = (Math.sign(cx(p) - cx(g)) || 1) * 120;
        Snd.play("bump"); fn.sparkle(cx(g), g.y - 6, "#ffffff");
      } else fn.hurt(false);
    }

    // ---------------------------------------------------------------- 絵
    const tint = {};
    function art(col, flip) { // 水で いっぱいの ときは 青く
      const src = window.PopoChars.img("giramid", 0, flip);
      if (!col) return src;
      const key = col + flip;
      if (!tint[key]) {
        const c = document.createElement("canvas"); c.width = src.width; c.height = src.height;
        const q = c.getContext("2d"); q.drawImage(src, 0, 0); q.globalCompositeOperation = "source-atop"; q.fillStyle = col; q.fillRect(0, 0, c.width, c.height);
        tint[key] = c;
      }
      return tint[key];
    }
    // むこうの かべを はしる 水の パイプ (ギラミッドの ほうへ ながれている) と たいまつ
    function drawBack() {
      const L = env.L, g = L.gira, cam = L.cam, back = g.state === "done";
      const end = back ? W : Math.min(W, g.d.x1 * TILE - cam);
      R(0, 36, end, 14, O); R(0, 38, end, 10, "#3a7ab0"); R(0, 39, end, 2, "#8ad0f0");
      for (let k = -1; k < 14; k++) {
        const x = ((k * 32 + (back ? -1 : 1) * g.time * 70 - cam) % 416 + 416) % 416 - 20;
        if (x < end - 12) { R(x, 41, 12, 3, "#c8f4ff"); R(x + 3, 44, 6, 2, "#7ac8f0"); }
      }
      for (let k = Math.floor(cam / 96); k < cam / 96 + 5; k++) {
        const x = k * 96 + 40 - cam;
        if (x < end) { R(x - 3, 33, 6, 20, O); R(x - 2, 34, 4, 18, "#c8a050"); }
        const y = 104, f = Math.floor(g.time * 9 + k) % 3;
        ctx.globalAlpha = 0.14; ell(x + 48, y - 4, 26 + f, 26 + f, "#ffb84a"); ctx.globalAlpha = 1;
        R(x + 45, y + 2, 6, 14, O); R(x + 46, y + 3, 4, 12, "#8a5428"); R(x + 43, y, 10, 4, O); R(x + 44, y + 1, 8, 2, "#ffc82a");
        ell(x + 48, y - 5, 4, 6 + f, "#ff7a2a"); ell(x + 48, y - 3, 2, 3 + f, "#ffe85a");
      }
      if (g.water > 0.5) { const w0 = (g.d.x0 + 1) * TILE - cam, w1 = g.d.x1 * TILE - cam; ctx.globalAlpha = 0.6; R(w0, 192 - g.water, w1 - w0, Math.ceil(g.water), "#4ab8f0"); ctx.globalAlpha = 1; }
    }
    function draw() {
      const L = env.L, g = L.gira, cam = L.cam;
      for (const w of g.waves) { // 砂の なみ
        const x = Math.round(w.x - cam), h = 9 + Math.floor(w.t * 12) % 3;
        for (let k = 0; k < 14; k++) { const hh = Math.round(Math.sin(((w.dir > 0 ? k + 3 : 17 - k) / 20) * Math.PI) * h); R(x + k, w.y + w.h - hh - 1, 1, hh + 1, O); R(x + k, w.y + w.h - hh, 1, hh, k % 4 ? "#f0c878" : "#fff0c0"); }
      }
      for (const b of g.balls) {
        const x = b.x + b.w / 2 - cam, y = b.y + b.h / 2;
        ell(x, y, 7, 7, O); ell(x, y, 6, 6, b.sand ? "#d8a858" : "#4ab8f0"); R(x - 3, y - 4, 3, 2, b.sand ? "#fae0a0" : "#e8faff");
      }
      if (g.beam > 0) { // 水ばしら
        const x = cx(g) - cam, w = g.state === "done" ? 22 * Math.min(1, g.beam / 120) : 22, y = 192 - Math.min(192, g.state === "done" ? 192 : g.beam);
        R(x - w - 1, y, w * 2 + 2, 192 - y, "#1a5a9a"); R(x - w, y, w * 2, 192 - y, "#4ab8f0"); for (let k = 0; k < 4; k++) R(x - w + 3 + k * w * 0.5, y + (g.time * -200 + k * 40) % 24 + 24, 3, Math.max(0, 150 - y), "#c8f4ff");
      }
      if (g.state === "wait" || g.state === "done" || g.y < -100) return;
      const full = g.state === "full", low = full || g.state === "burst" || g.state === "defeat";
      let w = 84, h = 72, x = cx(g) - cam, bot = g.y + g.h;
      if (g.state === "crouch") { h = 72 - Math.round(Math.min(1, g.t / 0.3) * 14); w = 92; }
      else if (g.state === "air") { h = 78; w = 80; }
      else if (low) { const k = Math.sin(g.t * (full ? 9 : 24)); w = 96 + Math.round(k * 4); h = 58 - Math.round(k * 3); }
      else if (g.state === "suck") { w = 84 + Math.round(Math.min(1, g.t / 3) * 10); h = 72 - Math.round(Math.sin(g.t * 20)); }
      if (["roar", "sink"].includes(g.state) && !L.bossTalk) x += Math.round(Math.sin(g.t * 60) * 1.5);
      const im = art(low ? "rgba(60,170,255,0.45)" : null, g.face > 0);
      ctx.save(); ctx.imageSmoothingEnabled = false;
      if (g.sink > 0) { ctx.beginPath(); ctx.rect(0, 0, W, g.floor); ctx.clip(); bot += g.sink * 76; }
      const X = Math.round(x - w / 2), Y = Math.round(bot - h + 1);
      ctx.drawImage(im, X, Y, w, h);
      if (!full) { // おこった まゆ
        const ey = Y + h * 0.25; for (let k = 0; k < 9; k++) { R(x - 20 + k * 2, ey - 2 + k * 0.7, 3, 3, O); R(x + 18 - k * 2, ey - 2 + k * 0.7, 3, 3, O); }
      }
      // 口: すいこむ ときは 大きく、パンパンの ときは むぐっ
      if (g.state === "suck") { const m = Math.min(1, g.t / 0.5); ell(x, Y + h * 0.66, 15 * m + 1, 11 * m + 1, O); ell(x, Y + h * 0.66, 14 * m, 10 * m, "#5a2030"); ell(x, Y + h * 0.68, 8 * m, 5 * m, "#1a0a14"); }
      else if (full) { R(x - 5, Y + h * 0.64, 10, 3, O); R(x - 26, Y + h * 0.6, 7, 4, "#ff9ab8"); R(x + 19, Y + h * 0.6, 7, 4, "#ff9ab8"); }
      else if (L.bossTalk) { const m = Math.abs(Math.sin(env.game.frame * 0.25)); R(x - 9, Y + h * 0.6, 18, 3 + Math.round(m * 7), O); R(x - 8, Y + h * 0.6 + 1, 16, 1 + Math.round(m * 7), "#7a2030"); }
      else { R(x - 9, Y + h * 0.64, 18, 3, O); R(x - 11, Y + h * 0.64 + 2, 3, 3, O); R(x + 8, Y + h * 0.64 + 2, 3, 3, O); }
      ctx.restore();
      if (full && Math.floor(g.t * 4) % 2 === 0) { R(x - 2, Y - 22, 5, 9, O); R(x - 1, Y - 21, 3, 8, "#ffe14a"); for (let k = 0; k < 5; k++) { R(x - 5 + k, Y - 14 + k, 11 - k * 2, 2, O); R(x - 4 + k, Y - 14 + k, Math.max(1, 9 - k * 2), 1, "#ffe14a"); } } // ↓ ふんで!
    }
    function drawHud() {
      const g = env.L.gira;
      if (env.L.bossTalk || ["wait", "drop", "done", "defeat"].includes(g.state)) return;
      A.drawText(ctx, "GIRAMID", W / 2, 54, "#ffd86a", { align: "center", shadow: O });
      for (let i = 0; i < HP; i++) { const x = W / 2 - 22 + i * 16; R(x - 1, 63, 12, 8, O); R(x, 64, 10, 6, i < g.hp ? "#4ab8f0" : "#3a2a1a"); }
      if (g.note > 0) {
        const s = "おなかが 水で パンパン! いまだポ!";
        ctx.font = FONT; ctx.textBaseline = "top"; ctx.textAlign = "center";
        const w = Math.ceil(ctx.measureText(s).width) + 16;
        R(W / 2 - w / 2 - 1, 76, w + 2, 20, O); R(W / 2 - w / 2, 77, w, 18, "#1a3a6a");
        ctx.fillStyle = "#ffe08a"; ctx.fillText(s, W / 2, 80); ctx.textAlign = "left";
      }
    }
    return { init, update, drawBack, draw, drawHud };
  }
  window.PopoGira = { create };
})();
