// 8-1 ネオン ハイウェイ! ぐるぐる カーチェイス (湊の えらんだ 案 a)
//   車は じぶんで すすむ。B: ダッシュ (ゲージを つかう)、A: ジャンプ、←: ブレーキ
//   ループは スピードが たりないと のぼりきれずに もどってくる。光る パネルで ダッシュ。ダッシュ中は さくを こわせる
//   クレインの コントロールカー (湊の アイデア): だれも のっていない。クラッシュテストの マークと アンテナ。うしろから 来て、ふれると ばくはつ!
//   「!」の あと つっこんでくる。ジャンプで よけるか、上から ふむと こわれて うしろで ばくはつ。車の 元気は ハート 3つ
// levels.js で b.race = { park, x0, path, chase, end } (マス)。path は 道の 命令 (track を 見てね)
(() => {
  "use strict";
  const TILE = 16, BASE = 192, STEP = 2, G = 900, NEED = 216, LG = 265;
  // 命令: ["flat", n] / ["to", y, n] / ["ramp", 高さ, n] / ["gap", n] / ["loop", 半径] / ["taxi" "bar" "bomb" "pad" "cop" "cp" "coins" "heart", ずらす マス, 数]
  function track(x0, path) {
    const ys = [], loops = [], things = []; let y = BASE; const now = () => x0 * TILE + ys.length * STEP, put = (n, f) => { const c = Math.round(n * TILE / STEP); for (let i = 1; i <= c; i++) ys.push(f(i / c)); };
    for (const [k, a = 0, c = 0] of path) {
      if (k === "flat") put(a, () => y);
      else if (k === "to") { const y0 = y; put(c, (u) => y0 + (a - y0) * u * u * (3 - 2 * u)); y = a; }
      else if (k === "ramp") { const y0 = y; put(c, (u) => y0 - a * u * u); }
      else if (k === "gap") { if (ys.length && ys[ys.length - 1] === y && y === BASE) things.push({ k: "sign", x: now() - 62 }); put(a, () => null); y = BASE; }
      else if (k === "loop") { loops.push({ x: now(), y, r: a, dx: 26 }); put(26 / TILE, () => y); }
      else things.push({ k, x: now() + a * TILE, n: c });
    }
    return { x0: x0 * TILE, ys, loops, things, end: now() };
  }
  const at = (tr, x) => { const i = Math.floor((x - tr.x0) / STEP); return i < 0 ? BASE : i >= tr.ys.length ? BASE : tr.ys[i]; };

  function create(env) {
    const { ctx, W, H, A, Input, Snd, fn } = env, O = A.OUTLINE, PINK = "#ff5ab0", CYAN = "#4ae8f8";
    const R = (x, y, w, h, c) => { ctx.fillStyle = c; ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); };
    const ell = (x, y, rx, ry, c) => { for (let d = -Math.floor(ry); d <= ry; d++) { const q = Math.round(rx * Math.sqrt(Math.max(0, 1 - (d / (ry + 0.5)) ** 2))); R(x - q, y + d, q * 2 + 1, 1, c); } };
    const rnd = (n) => (Math.random() - 0.5) * n, road = (x) => at(env.L.race.tr, x);
    const slope = (x) => { const a = road(x - 5), b = road(x + 5), c = road(x); return a === null || b === null ? (c !== null && a !== null ? (c - a) / 5 : 0) : (b - a) / 10; };
    const spray = (x, y, n, cols, up = 110) => { for (let k = 0; k < n; k++) env.L.particles.push({ x: x + rnd(18), y: y + rnd(8), vx: rnd(150), vy: -up * (0.3 + Math.random()), g: 420, t: 0, life: 0.6, color: cols[k % cols.length], size: 3 }); };
    const say = (s, x, y, t = 2.2) => { env.L.race.says = { s, x, y, t }; };

    function init(lv) {
      const L = env.L, D = lv.race; L.race = null; if (!D) return;
      const tr = track(D.x0, D.path), S = L.race = { t: 0, D, tr, car: null, parked: { x: D.park * TILE, y: BASE }, cops: [], booms: [], says: null, chase: null, done: false };
      S.obs = tr.things.filter((q) => ["taxi", "bar", "bomb"].includes(q.k)).map((q) => ({ k: q.k, x: q.x, v: q.k === "taxi" ? 62 : 0, on: false, dead: false, pop: 0 }));
      S.pads = tr.things.filter((q) => q.k === "pad").map((q) => q.x); S.calls = tr.things.filter((q) => q.k === "cop").map((q) => ({ x: q.x, n: q.n || 1, done: false })); S.hearts = tr.things.filter((q) => q.k === "heart").map((q) => ({ x: q.x, y: BASE - 34 }));
      const cp = env.game.checkpoint; if (cp) { board(cp * TILE + 10, true); for (const c of S.calls) if (c.x < cp * TILE) c.done = true; for (const o of S.obs) if (o.x < cp * TILE + 90) o.dead = true; if (cp > D.chase) S.chase = null; }
    }
    function board(x, quick) {
      const S = env.L.race, p = env.player; S.car = { x, y: BASE, v: quick ? 100 : 0, vy: 0, air: false, ang: 0, loop: null, hp: 3, inv: quick ? 1.5 : 0, gas: 100, pad: 0, dash: false, spin: 0, sq: 0, t: 0, py: BASE };
      S.parked = null; p.hidden = true; p.star = 0; p.vx = p.vy = 0; if (p.crouch) { p.h = 26; p.crouch = false; } place(p, S.car); env.L.cam = Math.max(0, x - 120);
    }
    const place = (p, c) => { p.x = c.x - 9; p.y = c.y - 34; p.vx = c.v; p.vy = c.vy; p.onGround = !c.air; p.facing = 1; p.hidden = true; };
    function ouch(S, slow = 0.4) {
      const c = S.car; if (c.inv > 0 || env.game.mode !== "play") return; c.hp--; c.inv = 1.6; c.spin = 0.5; c.v *= slow; Snd.play("hurt"); env.L.shake = 0.2; spray(c.x, c.y - 10, 10, ["#ffd23a", "#ff7a2a", "#ffffff"]);
      if (c.hp <= 0) wreck(S);
    }
    function wreck(S, pit) { const p = env.player; p.hidden = false; p.shield = false; p.invuln = 0; if (!pit) Snd.play("explode"); S.car.gone = true; if (pit) fn.die(true); else fn.hurt(false); }

    // updatePlayer の かわり (true = 車に のっている)
    function ride(dt) {
      const L = env.L, S = L.race, p = env.player; if (!S) return false;
      if (!S.car) { if (!S.done && S.parked && p.x + 9 > S.parked.x - 16 && (p.onGround || p.x + 9 > S.parked.x + 30)) { board(S.parked.x); Snd.play("powerup"); Snd.playMusic(L.music); say("クレイン「この まちは ワタシの ものだ!」", 0, 0, 3.2); } else return false; }
      const c = S.car; if (c.gone) return false; c.t += dt; c.inv = Math.max(0, c.inv - dt); c.pad = Math.max(0, c.pad - dt); c.spin = Math.max(0, c.spin - dt); c.sq = Math.max(0, c.sq - dt); c.py = c.y;
      if (S.done) { // ゴールの 手まえで 車を とめて おりる
        c.v = Math.max(0, c.v - 260 * dt); c.x += c.v * dt; c.y = road(c.x) || BASE; c.ang = 0; place(p, c);
        if (c.v <= 0) { S.parked = { x: c.x, y: BASE }; S.car = null; p.hidden = false; p.y = BASE - 40; p.x = c.x + 2; p.vy = -230; p.vx = 70; p.onGround = false; Snd.play("jump"); } return true;
      }
      const want = Input.held("run") && c.gas > 0 && !c.dry; if (c.gas <= 0) c.dry = true; if (c.dry && (!Input.held("run") || c.gas > 30)) c.dry = false;
      if (want && !c.dash) { Snd.play("wind"); } c.dash = want || c.pad > 0; c.gas = want && c.pad <= 0 ? Math.max(0, c.gas - 40 * dt) : Math.min(100, c.gas + (c.pad > 0 ? 50 : 24) * dt);
      c.back = Math.max(0, (c.back || 0) - dt); const goal = c.back > 0 ? -140 : c.dash ? 285 : Input.held("left") ? 70 : Input.held("right") ? 165 : 145;
      if (c.loop) { // ぐるん! ループの 中
        const l = c.loop; if (c.dash && c.v > 0) c.v = Math.min(290, c.v + 90 * dt); c.v -= Math.sin(l.a) * LG * dt; l.a += c.v / l.r * dt;
        c.x = l.x + Math.sin(l.a) * l.r + l.dx * l.a / (Math.PI * 2); c.y = l.y - l.r + Math.cos(l.a) * l.r; c.ang = -l.a;
        if (l.a >= Math.PI * 2) { c.loop = null; c.x = l.x + l.dx + 1; c.y = l.y; c.ang = 0; l.done = true; fn.addScore(500, c.x, c.y - 30); Snd.play("coin"); c.v = Math.max(c.v, 170); }
        else if (l.a <= 0) { c.loop = null; c.x = l.x - 2; c.y = l.y; c.ang = 0; c.v = -210; c.back = 0.75; c.gas = 100; c.dry = false; Snd.play("bump"); // うしろへ 下がって、助走を つけなおす
          say("スピードが たりないポ! B で ダッシュ!", 0, 0, 2.2); }
      } else if (!c.air) {
        const a = slope(c.x); c.v += (goal - c.v) * Math.min(1, dt * (c.dash ? 4.2 : c.v < 0 ? 2.2 : 1.7)); c.v += a * 90 * dt; const x0 = c.x, k = Math.cos(Math.atan(a)); c.x += c.v * k * dt; if (c.x < S.D.x0 * TILE - 60) { c.x = S.D.x0 * TILE - 60; c.v = 0; }
        const l = S.tr.loops.find((q) => !q.done && x0 < q.x && c.x >= q.x), y = road(c.x);
        if (l) { c.loop = l; l.a = 0.01; c.x = l.x; c.y = l.y; }
        else if (Input.pressed("jump")) { c.air = true; c.vy = Math.min(0, c.v * k * a) - 330; c.v *= k; Snd.play("jump"); c.jump = true; }
        else if (y === null) { const q = slope(x0); c.air = true; c.vy = Math.min(0, c.v * k * q) - (q < -0.3 ? 150 : 0); if (q < -0.3) { c.v = Math.max(c.v, 235); Snd.play("wind"); spray(x0, c.y, 8, [CYAN, PINK, "#ffe14a"]); } else { c.v *= k; c.coy = 0.13; } } // ジャンプ台は ビューンと とぶ
        else { c.y = y; c.ang = Math.atan(a); }
        if (c.dash && env.game.frame % 3 === 0) spray(c.x - 18, c.y - 4, 1, [CYAN, PINK, "#ffffff"], 50);
      } else {
        if (c.coy > 0) { c.coy -= dt; if (Input.pressed("jump")) { c.coy = 0; c.vy = -330; c.jump = true; Snd.play("jump"); } }
        c.vy += (c.jump && c.vy < 0 && !Input.held("jump") ? G * 1.8 : G) * dt; if (c.dash) c.v += (285 - c.v) * Math.min(1, dt * 2); const y0 = c.y; c.x += c.v * dt; c.y += c.vy * dt; c.ang += (Math.atan2(c.vy, Math.max(120, c.v)) * 0.6 - c.ang) * Math.min(1, dt * 8);
        const y = road(c.x); if (y !== null && c.vy >= 0 && c.y >= y && y0 <= y + 14) { c.y = y; c.air = false; c.jump = false; c.vy = 0; c.sq = 0.15; Snd.play("kingHop"); spray(c.x, c.y, 4, ["#c8f8ff", PINK], 60); }
        const l = S.tr.loops.find((q) => !q.done && c.x >= q.x && c.x < q.x + 30 && c.y > q.y - q.r * 2); if (l && c.x - c.v * dt < l.x) { c.air = false; c.jump = false; c.loop = l; l.a = 0.05; c.vy = 0; } // とびながら ループへ
        if (c.y > H + 30) { wreck(S, true); return true; }
      }
      place(p, c); fn.collectCoins({ x: c.x - 16, y: c.y - 34, w: 34, h: 34 });
      for (const x of S.pads) if (Math.abs(c.x - x) < 14 && !c.air && !c.loop && c.pad < 1.1) { if (c.pad <= 0.6) Snd.play("ufo"); c.pad = 1.35; c.v = Math.max(c.v, 262); }
      for (const h of S.hearts) if (!h.got && Math.abs(h.x - c.x) < 20 && Math.abs(h.y - c.y + 14) < 26) { h.got = true; c.hp = Math.min(3, c.hp + 1); Snd.play("powerup"); }
      for (const q of L.checkpoints) if (!q.on && c.x > q.x * TILE + 8) { q.on = true; env.game.checkpoint = q.x; Snd.play("check"); L.popups.push({ x: q.x * TILE, y: q.y * TILE - 8, text: "CHECK!", t: 0 }); }
      if (c.x > S.D.end * TILE) { S.done = true; c.air = false; c.y = BASE; S.cops = []; }
      return true;
    }
    // 車どうし・さく・ボム
    function stomp(S, y, score) { const c = S.car; c.vy = Input.held("jump") ? -330 : -250; c.air = true; c.jump = false; c.y = y - 1; Snd.play("stomp"); fn.addScore(score, c.x, y - 20); }
    const falling = (c, y) => c.air && c.vy > 0 && c.py <= y + 9;
    function update(dt) {
      const L = env.L, S = L.race, c = S.car; S.t += dt; if (L.shake > 0) L.shake -= dt; if (S.says && (S.says.t -= dt) <= 0) S.says = null; for (const q of S.booms) q.t += dt; S.booms = S.booms.filter((q) => q.t < 0.6); if (!c || c.gone || S.done || env.game.mode !== "play") return;
      for (const o of S.obs) {
        if (o.dead) continue; if (!o.on) { if (o.x < c.x + 300) o.on = true; else continue; } if (o.x < c.x - 220) { o.dead = true; continue; }
        o.x += o.v * dt; o.pop = Math.max(0, o.pop - dt); const y = road(o.x); if (y === null) { o.vy = (o.vy || 0) + G * dt; o.y += o.vy * dt; if (o.y > H + 30) o.dead = true; } else o.y = y;
        if (c.loop) continue; const w = o.k === "taxi" ? 32 : 18, h = o.k === "taxi" ? 17 : 15; if (Math.abs(o.x - c.x) > w / 2 + 14 || c.y < o.y - h || c.y > o.y + 12) continue;
        if (o.k === "taxi") { if (falling(c, o.y - h)) { stomp(S, o.y - h, 200); o.pop = 0.25; } else if (o.x > c.x && c.v > o.v) { c.v = o.v - 50; o.v = 110; c.x = o.x - 31; Snd.play("bump"); spray(c.x + 16, c.y - 8, 4, ["#ffd23a", "#ffffff"]); } }
        else if (o.k === "bar") { o.dead = true; Snd.play("brick"); spray(o.x, o.y - 8, 12, ["#ffc82a", "#2a2038", "#ffffff"]); if (c.dash || c.v > 220) { fn.addScore(300, o.x, o.y - 20); L.shake = 0.12; } else ouch(S); }
        else if (falling(c, o.y - h)) { o.dead = true; stomp(S, o.y - h, 200); spray(o.x, o.y - 8, 8, ["#3a3a5a", "#ffd23a"]); }
        else { o.dead = true; Snd.play("explode"); spray(o.x, o.y - 8, 14, ["#ff7a2a", "#ffd23a", "#4a4a5a"], 160); ouch(S); }
      }
      for (const q of S.calls) if (!q.done && c.x > q.x) { q.done = true; for (let k = 0; k < q.n; k++) S.cops.push({ x: c.x - 190 - k * 70, y: BASE, v: c.v, st: "chase", t: -k * 1.7, id: k }); Snd.play("siren"); say(S.told ? "クレイン「こんどは 2だいだ!」" : "クレイン「いけ! コントロールカー!」", 0, 0, 2.6); S.told = true; }
      for (const o of S.cops) cop(S, o, dt); S.cops = S.cops.filter((o) => !o.dead);
      if (!S.chase && c.x > S.D.chase * TILE) { S.chase = { n: 3, x: c.x - 260, y: BASE, t: 0, vy: 0 }; S.cops = []; Snd.play("siren"); say("クレイン「コントロールカー、ぜんぶ いけ〜!」", 0, 0, 2.6); }
      if (S.chase) chase(S, dt);
    }
    function boom(S, x, y, hit) { // ドッカーン! hit: ポポの 車に ふれた
      const c = S.car; S.booms.push({ x, y: y - 10, t: 0 }); Snd.play("explode"); env.L.shake = hit ? 0.35 : 0.15; spray(x, y - 10, 22, ["#ff7a2a", "#ffd23a", "#ffffff", "#4a4a58"], 210);
      if (hit && c.inv <= 0) { ouch(S, 0.8); if (!c.gone && !c.loop) { c.air = true; c.jump = false; c.vy = -210; c.y -= 2; } }
    }
    function cop(S, o, dt) {
      const c = S.car; o.t += dt; if (o.st === "broken") { o.v *= 1 - dt * 2; o.x += o.v * dt; const y = road(o.x); if (y !== null) o.y = y; o.ang = Math.sin(o.t * 40) * 0.15; if (o.t > 0.55) { o.dead = true; boom(S, o.x, o.y); } return; } // ふまれて こわれた
      const back = c.x - o.x, wait = S.cops.some((q) => q.id < o.id && ["chase", "warn", "ram"].includes(q.st)); // 2だい目は うしろで まつ
      if (o.st === "chase") { o.v = c.v + Math.max(-60, Math.min(120, (back - (wait ? 130 : 78)) * 2)); if (!wait && o.t > 1.6 && back < 96 && !c.loop && !S.tr.loops.some((l) => !l.done && l.x > c.x - 30 && l.x - c.x < 260)) { o.st = "warn"; o.t = 0; Snd.play("tick"); } }
      else if (o.st === "warn") { o.v = c.v; o.x += ((c.x - 78) - o.x) * Math.min(1, dt * 6); if (o.t > 0.75) { o.st = "ram"; o.t = 0; o.v = Math.max(150, c.v) + 120; Snd.play("ufo"); } }
      else if (o.st === "ram") { if (o.t > 0.9) { o.st = "front"; o.t = 0; } } else { o.v += (105 - o.v) * Math.min(1, dt * 1.5); if (back > 230) o.dead = true; }
      o.x += o.v * dt; const y = road(o.x); if (o.st === "fall" || y === null) { if (o.st !== "chase" && o.st !== "warn") { o.vy = (o.vy || -40) + G * dt; o.y += o.vy * dt; if (o.y > H + 40) o.dead = true; } else o.y = BASE; } else { o.y = y; o.vy = 0; }
      if (o.dead || c.loop || Math.abs(o.x - c.x) > 29 || c.y < o.y - 17 || c.y > o.y + 14) return;
      if (falling(c, o.y - 17)) { o.st = "broken"; o.t = 0; o.v = Math.min(o.v, c.v) * 0.6; stomp(S, o.y - 17, 800); c.gas = Math.min(100, c.gas + 40); }
      else { o.dead = true; boom(S, o.x, o.y, true); } // ふれたら ばくはつ
    }
    // さいごの おいかけっこ: 3だいの コントロールカーが うしろから せまってくる
    function chase(S, dt) {
      const C = S.chase, c = S.car, y = road(C.x); C.t += dt; if (C.out) { C.vy += G * dt; C.y += C.vy * dt; C.x += 90 * dt; return; }
      const back = c.x - C.x; C.v = Math.max(back > 230 ? 330 : 0, C.t < 1.2 ? 230 : 176); if (c.loop) C.v = Math.min(C.v, 70); if (back > 110 || !c.loop) C.x += C.v * dt; if (y !== null) C.y = y; else if (C.x > (S.D.end - 34) * TILE) { C.out = true; C.vy = -120; say("クレイン「なにっ!? みちが ない〜!?」", 0, 0, 2.4); Snd.play("kingDown"); fn.addScore(3000, c.x, c.y - 40); }
      if (back < 30 && !c.loop && !c.air) { boom(S, C.x, C.y, true); if (c.gone) return; C.n--; C.x -= 48; c.v = 270; c.pad = 0.8; if (C.n < 1) { C.n = 3; C.x = c.x - 270; } }
    }
    const camX = () => { const c = env.L.race.car, l = c.loop, x = l ? l.x + 13 + (c.x - l.x) * 0.25 : c.x; return x - 128 + Math.max(-10, Math.min(34, (c.v - 145) * 0.22)); };

    // ---------------------------------------------------------------- え
    let art = {};
    function target(r, x, y, q) { // クラッシュテストの マーク: きいろと くろの 4つわり
      for (let b = -q - 1; b <= q + 1; b++) for (let a = -q - 1; a <= q + 1; a++) { const d = a * a + b * b; if (d <= (q + 0.4) ** 2) r(x + a, y + b, 1, 1, (a < 0) === (b < 0) ? "#ffd21a" : "#16121e"); else if (d <= (q + 1.4) ** 2) r(x + a, y + b, 1, 1, "#ffffff"); }
    }
    function ctrlArt() { // クレインの コントロールカー: まどが なくて、赤い カメラの 目と アンテナ
      const c = document.createElement("canvas"); c.width = 44; c.height = 22; const g = c.getContext("2d"), r = (x, y, w, h, q) => { g.fillStyle = q; g.fillRect(x, y, w, h); };
      r(9, 2, 22, 8, O); r(10, 3, 20, 7, "#5a5c74"); r(10, 3, 20, 1, "#9a9cb8"); r(24, 4, 9, 5, O); r(25, 5, 7, 3, "#5a0a14"); r(28, 5, 3, 3, "#ff3a3a"); r(29, 5, 1, 1, "#ffd0d0");
      r(2, 8, 40, 10, O); r(3, 9, 38, 8, "#e4e6f0"); r(3, 9, 38, 1, "#ffffff"); r(3, 15, 38, 2, "#9a9cb4"); r(3, 13, 38, 1, "#ff5a3a"); r(39, 9, 4, 8, O); for (let q = 0; q < 6; q++) r(40, 10 + q, 2, 1, q % 4 < 2 ? "#ffd21a" : "#16121e"); r(0, 11, 4, 4, O); r(1, 12, 2, 2, "#8a8ca0");
      for (const x of [10, 33]) { for (let d = -5; d <= 5; d++) { const q = Math.round(Math.sqrt(27 - d * d)); r(x - q, 16 + d, q * 2 + 1, 1, O); } r(x - 2, 14, 5, 5, "#c8ccd8"); r(x - 1, 15, 3, 3, "#7a7e90"); }
      for (let b = -7; b <= 7; b++) { const q = Math.round(Math.sqrt(56 - b * b)); r(21 - q, 10 + b, q * 2 + 1, 1, O); } target(r, 21, 10, 5); return c;
    }
    function carArt(kind) { // 0 ポポの 車 / 1 コントロールカー / 2 タクシー (44 x 20、タイヤの 下が 19)
      if (kind === 1) return art[1] || (art[1] = ctrlArt());
      if (art[kind]) return art[kind]; const c = document.createElement("canvas"); c.width = 44; c.height = 22; const g = c.getContext("2d"), r = (x, y, w, h, q) => { g.fillStyle = q; g.fillRect(x, y, w, h); };
      const P = [["#ff69b4", "#ffc0dc", "#c83a86"], ["#4a4a68", "#8a8ab0", "#2e2e48"], ["#ffc82a", "#fff0a0", "#c88a1a"]][kind];
      if (kind) { r(10, 1, 22, 9, O); r(11, 2, 20, 8, "#8ad8f0"); r(11, 2, 20, 1, "#d8f8ff"); r(20, 2, 2, 8, O); }
      r(2, 8, 40, 10, O); r(3, 9, 38, 8, P[0]); r(3, 9, 38, 2, P[1]); r(3, 15, 38, 2, P[2]); r(38, 11, 3, 3, "#fffac8"); r(3, 11, 2, 3, "#ff3a3a");
      if (!kind) { r(0, 3, 10, 5, O); r(1, 4, 8, 3, CYAN); r(4, 7, 3, 2, O); r(29, 3, 3, 6, O); r(30, 4, 1, 5, "#d8f8ff"); r(9, 12, 22, 1, "#ffffff"); r(33, 5, 7, 6, O); r(34, 6, 5, 4, "#ffffff"); r(37, 7, 2, 3, O); }
      if (kind === 1) { r(17, 0, 8, 2, "#ffc82a"); r(14, 11, 16, 3, "#ffc82a"); for (let q = 0; q < 16; q += 4) r(14 + q, 11, 2, 3, "#2a2038"); } if (kind === 2) { r(16, 0, 10, 2, "#ffffff"); for (let q = 0; q < 26; q += 4) { r(8 + q, 12, 2, 1, O); r(10 + q, 13, 2, 1, O); } }
      for (const x of [10, 33]) { for (let d = -5; d <= 5; d++) { const q = Math.round(Math.sqrt(27 - d * d)); r(x - q, 16 + d, q * 2 + 1, 1, O); } r(x - 2, 14, 5, 5, kind ? "#c8ccd8" : CYAN); r(x - 1, 15, 3, 3, kind ? "#7a7e90" : "#e8ffff"); } return (art[kind] = c);
    }
    function car(x, y, ang, kind, o = {}) {
      ctx.save(); ctx.imageSmoothingEnabled = false; ctx.translate(Math.round(x), Math.round(y)); ctx.rotate(ang); if (o.sq > 0) ctx.scale(1.06, 0.9);
      if (o.dash) { const k = env.game.frame % 4; ctx.fillStyle = CYAN; ctx.fillRect(-32 - k * 2, -9, 11 + k * 2, 4); ctx.fillStyle = "#ffffff"; ctx.fillRect(-26 - k, -8, 5 + k, 2); }
      if (!kind && !o.empty) ctx.drawImage(A.popoFrame("idle"), -17, -37, 32, 32);
      ctx.drawImage(carArt(kind), -22, -21);
      if (kind === 1) { // アンテナ (ゆれる) と でんぱ
        const f = env.game.frame, w = Math.round(Math.sin(f * 0.25) * 1.4), on = Math.floor(f / (o.hot ? 3 : 10)) % 2; if (!o.broken) { ctx.fillStyle = O; ctx.fillRect(-10, -32, 3, 14); ctx.fillStyle = "#d8dce8"; ctx.fillRect(-9, -31, 1, 13); ctx.fillStyle = O; ctx.fillRect(-11 + w, -36, 5, 5); ctx.fillStyle = on ? "#ff3a3a" : "#8a1a24"; ctx.fillRect(-10 + w, -35, 3, 3);
          ctx.strokeStyle = on ? "#ff8a7a" : "#ffe14a"; ctx.lineWidth = 1; for (const q of [6, 10]) { ctx.beginPath(); ctx.arc(-8 + w, -33, q, -0.6, 0.6); ctx.stroke(); ctx.beginPath(); ctx.arc(-8 + w, -33, q, Math.PI - 0.6, Math.PI + 0.6); ctx.stroke(); } }
        else { ctx.fillStyle = "#ffe14a"; for (let k = 0; k < 4; k++) ctx.fillRect(-12 + Math.random() * 10, -28 + Math.random() * 10, 2, 2); ctx.fillStyle = "#d8dce8"; ctx.fillRect(-9, -22, 5, 1); }
        if (o.hot && on) { ctx.globalAlpha = 0.5; ctx.fillStyle = "#ff3a3a"; ctx.fillRect(-19, -12, 9, 3); ctx.fillRect(9, -12, 8, 3); ctx.globalAlpha = 1; }
      } ctx.restore();
    }
    const TAU = Math.PI * 2;
    function drawRoad(S, cam) {
      const x0 = Math.max(S.tr.x0, Math.floor(cam / STEP) * STEP - 4), x1 = Math.min(S.tr.end, cam + W + 8);
      for (let x = Math.ceil((x0 - 60) / 144) * 144; x < x1 + 20; x += 144) { const y = road(x); if (y === null || x < S.tr.x0) continue; R(x - cam - 5, y + 6, 11, H, O); R(x - cam - 4, y + 6, 9, H, "#54428a"); R(x - cam - 4, y + 6, 2, H, "#8a72c0"); for (let q = y + 16; q < H; q += 14) R(x - cam - 2, q, 5, 2, (q >> 1) % 2 ? PINK : CYAN); }
      for (const [d, h, c] of [[-1, 11, O], [0, 1, "#d8ffff"], [1, 1, CYAN], [2, 5, "#46328a"], [7, 2, PINK]]) for (let x = x0; x < x1; x += STEP) { const y = road(x); if (y !== null) R(x - cam, y + d, STEP, h, c); }
      for (let x = Math.ceil(x0 / 32) * 32; x < x1; x += 32) { const y = road(x), z = road(x + 12); if (y !== null && z !== null) R(x - cam, (y + z) / 2 + 4, 12, 1, "#ffe14a"); } // 道の せん
      for (const l of S.tr.loops) { if (l.x - cam < -120 || l.x - cam > W + 120) continue; for (const [w, off, c] of [[6, 4, O], [4, 4, "#46328a"], [1.5, 7, PINK], [1, 0, "#c8ffff"], [1, 1, CYAN]]) for (let k = 0; k <= 200; k++) { const a = k / 200 * TAU, q = l.r + off; R(l.x + Math.sin(a) * q + l.dx * k / 200 - cam - w, l.y - l.r + Math.cos(a) * q - w, w * 2, w * 2, c); } for (let k = 0; k < 14; k++) { const a = (k / 14 + S.t * 0.35) % 1 * TAU; R(l.x + Math.sin(a) * (l.r + 4) + l.dx * a / TAU - cam - 1, l.y - l.r + Math.cos(a) * (l.r + 4) - 1, 3, 3, "#ffe14a"); } }
      for (const x of S.pads) { const X = x - cam; if (X < -40 || X > W + 40) continue; const y = road(x); R(X - 17, y - 2, 34, 5, O); R(X - 16, y - 1, 32, 3, "#ff9a2a"); for (let k = 0; k < 3; k++) { const q = X - 14 + ((k * 11 + S.t * 50) % 30); for (let d = 0; d < 3; d++) R(q + d, y - 1 + d, 3, 1, "#fff6b0"); } for (let k = 0; k < 2; k++) { const q = X - 6 + k * 12; for (let d = -4; d <= 4; d++) R(q - Math.abs(d) + Math.sin(S.t * 8) * 2, y - 16 + d, 4, 1, "#ffe14a"); } }
    }
    function heart(x, y, on) { for (const [g, c] of [[1, O], [0, on ? "#ff4a6a" : "#5a4a5a"]]) { ell(x - 3, y - 2, 3 + g, 3 + g, c); ell(x + 3, y - 2, 3 + g, 3 + g, c); for (let k = 0; k < 7 + g; k++) R(x - 6 - g + k, y - 1 + k, 13 + g * 2 - k * 2, 1, c); } if (on) R(x - 5, y - 4, 2, 2, "#ffd0d8"); }
    function barrier(x, y) { for (const d of [-7, 5]) { R(x + d, y - 13, 4, 14, O); R(x + d + 1, y - 12, 2, 12, "#c8c8d8"); } R(x - 11, y - 14, 22, 8, O); for (let q = 0; q < 20; q++) for (let r = 0; r < 6; r++) R(x - 10 + q, y - 13 + r, 1, 1, (q + r) % 8 < 4 ? "#ffc82a" : "#2a2038"); }
    function draw() {
      const L = env.L, S = L.race, cam = L.cam, c = S.car, t = S.t; drawRoad(S, cam);
      for (const q of S.tr.things) if (q.k === "sign" && q.x > cam - 40 && q.x < cam + W + 40) { const X = q.x - cam; R(X - 2, BASE - 30, 4, 30, O); R(X - 1, BASE - 30, 2, 30, "#c8c8d8"); R(X - 17, BASE - 46, 34, 18, O); R(X - 16, BASE - 45, 32, 16, Math.floor(t * 4) % 2 ? "#ffe14a" : "#ffb02a"); A.drawText(ctx, "JUMP", X, BASE - 41, "#2a1a40", { align: "center" }); }
      for (const h of S.hearts) if (!h.got) heart(h.x - cam, h.y + Math.sin(t * 4) * 3, true);
      for (const o of S.obs) { if (o.dead || !o.on) { if (o.dead || o.x - cam > W + 40) continue; } const X = o.x - cam, y = o.y || road(o.x) || BASE; if (o.k === "taxi") car(X, y, Math.atan(slope(o.x)), 2, { sq: o.pop }); else if (o.k === "bar") barrier(X, y); else { const im = window.PopoChars.img("dokurobom", Math.floor(t * 4) % 2); ctx.drawImage(im, Math.round(X - im.width / 2), Math.round(y - im.height)); } }
      for (const o of S.cops) { const X = o.x - cam; car(X, o.y, (o.vy ? 0.4 : Math.atan(slope(o.x))) + (o.ang || 0), 1, { dash: o.st === "ram", hot: o.st === "ram" || o.st === "warn", broken: o.st === "broken" }); if (o.st === "warn" && Math.floor(o.t * 10) % 2 === 0) A.drawText(ctx, "!", Math.max(8, X), o.y - 42, "#ff5a4a", { align: "center", outline: O }); }
      if (S.chase) for (let k = 0; k < S.chase.n; k++) { const q = S.chase, x = q.x - k * 48, y = q.out ? q.y + k * 12 : road(x); if (y !== null && y < H + 40) car(x - cam, y, q.out ? 0.5 + q.t : 0, 1, { hot: c && c.x - q.x < 90 }); }
      for (const q of S.booms) { const X = q.x - cam, u = q.t / 0.6, r = 12 + u * 26; if (u < 0.75) { for (let k = 0; k < 8; k++) { const a = k * 0.785 + 0.3; ell(X + Math.cos(a) * r * 0.7, q.y + Math.sin(a) * r * 0.7, 9 * (1 - u) + 3, 9 * (1 - u) + 3, u < 0.3 ? "#ff7a2a" : u < 0.45 ? "#8a4a4a" : "#5a4a62"); } if (u < 0.45) ell(X, q.y, r * 0.7 * (1 - u * 0.5), r * 0.7 * (1 - u * 0.5), "#ffd23a"); if (u < 0.45) ell(X, q.y, r * 0.4 * (1 - u), r * 0.4 * (1 - u), "#ffffff"); } else for (let k = 0; k < 6; k++) { const a = k * 1.05; ell(X + Math.cos(a) * r * 0.8, q.y - 6 + Math.sin(a) * r * 0.7, 4, 4, "#5a4a62"); } }
      if (S.parked) car(S.parked.x - cam, S.parked.y, 0, 0, { empty: true });
      if (S.parked && !S.done && !c) { const q = S.parked.x - cam, b = Math.sin(t * 5) * 2; for (let d = 0; d < 5; d++) R(q - 5 + d, BASE - 42 + d + b, 11 - d * 2, 1, "#ffe14a"); }
      if (c && !c.gone && !(c.inv > 0 && Math.floor(c.inv * 14) % 2)) { if (c.dash || c.loop) for (let k = 1; k < 4; k++) { ctx.globalAlpha = 0.16; R(c.x - cam - 16 - k * 9 * Math.cos(c.ang), c.y - 13 - k * 9 * Math.sin(c.ang), 18, 7, k % 2 ? CYAN : PINK); ctx.globalAlpha = 1; } car(c.x - cam, c.y, c.ang + (c.spin > 0 ? c.spin * 2 * TAU : 0), 0, { dash: c.dash, sq: c.sq }); }
    }
    function hud() {
      const S = env.L.race, c = S.car; if (S.says) fn.say(S.says.s, W / 2, 52);
      if (!c || S.done) return; for (let k = 0; k < 3; k++) heart(20 + k * 17, 38, k < c.hp);
      A.drawText(ctx, "DASH", 128, 34, c.dry ? "#ff6a5a" : "#ffffff", { outline: O }); R(154, 33, 92, 9, O); R(155, 34, 90, 7, "#2a2048"); R(155, 34, 90 * c.gas / 100, 7, c.dry ? "#ff5a4a" : c.dash ? "#ffe14a" : CYAN); R(155, 34, 90 * c.gas / 100, 2, "#ffffff");
      const l = S.tr.loops.find((q) => !q.done && q.x > c.x && q.x - c.x < 210); if (l && !c.loop && c.v < NEED && !c.dash && Math.floor(S.t * 6) % 2) fn.say("B で ダッシュ!", W / 2, 66);
      if (c.t < 5.5 && c.t > 0.4 && !l) fn.say("A: ジャンプ  B: ダッシュ!", W / 2, 68);
    }
    return { init, ride, update, draw, hud, camX, car, carArt, barrier };
  }
  window.PopoRace = { create, track };
})();
