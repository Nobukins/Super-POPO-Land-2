// 6-4 DJの ジャングル トレイン (DJ は 湊の 機関車キャラ)
//   走る 電車の やねの 上。電車は 止まっていて、けしきの ほうを うごかしている (S.dist)
//   ぜんぶ 曲の ビートに あわせて うごく: スピーカーは 2 拍ごとに ドン! と はねる / 音ぷの 足ばは 4 拍ごとに 入れかわる / てきも ぴょこぴょこ
//   木の えだ・トンネルの はり: 右から とんでくる。しゃがんで よける / 橋: 後ろの 車両から おちていく
//   さいごは DJ と リズム たいけつ。青い 音ぷは ジャンプ、赤い 音ぷは しゃがむ。つかれた ところを 3 回 ふむ → なかまに なって 駅まで のせてくれる
// levels.js で b.train = { cars: [{ x0, x1, top, kind, falls }], notes: [{ x, y, w, c }], speakers: [{ x, y }], gates: [{ x0, x1 }], tunnel: [x0, x1], bridge: [x0, x1], dj: { x0, x1 }, end }
(() => {
  "use strict";
  const BPM = 150, SPEED = 300, RAIL = 208;
  const SONG = ["L...H...L...", "L...L...H...L...", "H...L...H...L...L..."]; // L: ジャンプ、H: しゃがむ (1 もじ = 1 拍)
  const FONT = '12px "DotGothic16", "Hiragino Kaku Gothic ProN", "Hiragino Sans", "Noto Sans JP", "Meiryo", "IPAGothic", sans-serif';
  const TIRED = 3.4, DW = 112, DH = 92;
  function create(env) {
    const { ctx, W, H, A, Snd, TILE, T, fn } = env;
    const O = A.OUTLINE;
    const R = (x, y, w, h, c) => { ctx.fillStyle = c; ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); };
    const ell = (x, y, rx, ry, c) => { ctx.fillStyle = c; for (let d = -Math.floor(ry); d <= ry; d++) { const q = Math.round(rx * Math.sqrt(Math.max(0, 1 - (d / (ry + 0.5)) ** 2))); ctx.fillRect(Math.round(x) - q, Math.round(y) + d, q * 2 + 1, 1); } };
    const rnd = (n) => (Math.random() - 0.5) * n;
    const hash = (a, b) => { let h = (a * 374761393 + b * 668265263) | 0; h = (h ^ (h >>> 13)) * 1274126177; return ((h ^ (h >>> 16)) >>> 0) % 1000 / 1000; };

    function init(lv) {
      const d = lv.train; env.L.train = null;
      if (!d) return;
      const S = env.L.train = { d, t: 0, beat: 0, spd: 0, dist: 0, going: false, gone: 0, arms: [], line: null, dark: 0, horn: 0, say: null, boss: null,
        cars: d.cars.map((c) => ({ ...c, state: "ok", y: 0, vy: 0, a: 0 })),
        notes: d.notes.map((n) => { const lf = { x: n.x * TILE, y: n.y * TILE, x0: n.x * TILE, y0: n.y * TILE, w: n.w * TILE, h: 8, axis: "note", range: 1, speed: 1, t: 0, dx: 0, dy: 0, art: null }; env.L.lifts.push(lf); return { lf, c: n.c, y: n.y * TILE }; }) };
      S.first = d.cars[0].x0 * TILE;
    }
    const on = (S, c) => { const q = ((S.beat - c * 4) % 8 + 8) % 8; return q < 5; }; // 5 拍 出て 3 拍 きえる (1 拍ぶん かさなる)
    const left = (S, c) => 5 - ((S.beat - c * 4) % 8 + 8) % 8;

    function depart(S, now) {
      S.going = true;
      for (let x = 0; x < S.d.cars[0].x0; x++) for (let y = 12; y < 14; y++) fn.setTile(x, y, T.EMPTY);
      if (now) { S.spd = SPEED; S.gone = 9999; } else { S.horn = 1.6; Snd.play("powerup"); env.L.shake = 0.3; }
    }
    function update(dt) {
      const L = env.L, S = L.train, p = env.player;
      S.t += dt; S.horn = Math.max(0, S.horn - dt);
      if (S.say) { S.say.t -= dt; if (S.say.t <= 0) S.say = null; }
      if (!S.going && env.game.mode === "play") {
        if (p.x > S.first + 200) depart(S, true); // とちゅうから はじめた とき
        else if (p.onGround && p.x > S.first + 4) depart(S, false);
      }
      const B = S.boss, stop = B && (B.state === "ride" || B.state === "end");
      S.spd += ((S.going && !stop ? SPEED : 0) - S.spd) * Math.min(1, dt * (stop ? 2 : 0.9));
      S.dist += S.spd * dt; if (S.going) S.gone += S.spd * dt;
      // ---- ビート (曲が なっていれば 曲に あわせる)
      const was = Math.floor(S.beat); S.beat += dt * BPM / 60;
      const m = Snd.beat && Snd.beat("dj");
      if (m !== null && m !== undefined) { let e = (m - S.beat) % 8; if (e > 4) e -= 8; if (e < -4) e += 8; S.beat += Math.max(-0.02, Math.min(0.02, e)); }
      if (Math.floor(S.beat) > was) onBeat(S, Math.floor(S.beat));
      for (const n of S.notes) { const y = on(S, n.c) ? n.y : 9000; if (n.lf.y0 !== y) { if (p.onLift === n.lf) p.onLift = null; n.lf.y0 = y; } }
      moveFoes(S); moveArms(S, dt); moveCars(S, dt);
      if (S.d.dj) moveBoss(S, dt);
      const tn = S.d.tunnel, inT = tn && p.x > tn[0] * TILE && p.x < tn[1] * TILE;
      S.dark += ((inT ? 1 : 0) - S.dark) * Math.min(1, dt * 4);
    }
    function onBeat(S, n) {
      const L = env.L, p = env.player;
      if (n % 2 === 0) {
        for (const s of S.d.speakers) { // ドン! 上に いると 高く はねる
          const x = s.x * TILE, y = s.y * TILE;
          if (Math.abs(x - L.cam - W / 2) > W) continue;
          if (env.game.mode === "play" && p.onGround && p.x + p.w > x + 2 && p.x < x + 30 && Math.abs(p.y + p.h - y) < 3) { p.vy = -770; p.onGround = false; p.jumping = false; Snd.play("ufo"); fn.puff(x + 16, y, 6, "#ffffff"); }
        }
        for (const e of L.enemies) if (e.alive && e.active && e.onGround && e.state === "walk") { e.vy = -130; e.onGround = false; }
      }
      if (n % 8 === 0 && S.going) for (const g of S.d.gates) if (p.x > g.x0 * TILE && p.x < g.x1 * TILE) { S.arms.push({ x: L.cam + W + 30 + SPEED * 0.8, y: g.top * TILE, t: 0 }); Snd.play("tick"); break; }
      const B = S.boss;
      if (B && B.state === "sing") {
        const s = SONG[3 - B.hp], c = s[B.i++];
        if (c === undefined) { B.state = "wait"; B.t = 0; }
        else if (c !== ".") { B.waves.push({ x: B.x - 6, high: c === "H", t: 0 }); B.mouth = 0.25; Snd.play(c === "H" ? "ufo" : "bump"); }
      }
    }
    function moveFoes(S) { // 車両の はしで ひきかえす
      for (const e of env.L.enemies) {
        if (!e.alive || e.type === "pata" || e.state !== "walk") continue;
        if (!e.car) { const c = S.cars.find((c) => e.x + 7 >= c.x0 * TILE && e.x < (c.x1 + 1) * TILE); if (!c) continue; e.car = c; }
        if (e.x < e.car.x0 * TILE + 3) e.vx = Math.abs(e.vx); else if (e.x + e.w > (e.car.x1 + 1) * TILE - 3) e.vx = -Math.abs(e.vx);
      }
    }
    function moveArms(S, dt) { // とんでくる えだ
      const p = env.player;
      for (const a of S.arms) {
        a.t += dt; a.x -= SPEED * dt;
        if (!a.hit && env.game.mode === "play" && p.x < a.x + 12 && p.x + p.w > a.x + 2 && p.y < a.y - 19 && p.y + p.h > a.y - 90) { a.hit = true; fn.hurt(false); }
        if (!a.pass && a.x < p.x) { a.pass = true; Snd.play("wind"); }
      }
      S.arms = S.arms.filter((a) => a.x > env.L.cam - 60);
    }
    function moveCars(S, dt) { // 橋: 後ろから くずれる
      const p = env.player, L = env.L, list = S.cars.filter((c) => c.falls);
      if (!list.length) return;
      if (S.line === null && p.x > list[0].x0 * TILE + 8 && p.x < S.d.bridge[1] * TILE) { S.line = list[0].x0 * TILE - 170; Snd.play("explode"); L.shake = 0.5; }
      if (S.line !== null) S.line += 80 * dt;
      for (const c of list) {
        const x1 = (c.x1 + 1) * TILE;
        if (c.state === "ok" && S.line !== null && S.line > x1 - 90) { c.state = "shake"; Snd.play("tick"); }
        if (c.state === "shake" && S.line > x1) {
          c.state = "fall"; L.shake = 0.35; Snd.play("explode");
          for (let x = c.x0; x <= c.x1; x++) for (let y = c.top; y < 12; y++) fn.setTile(x, y, T.EMPTY);
          for (let k = 0; k < 14; k++) L.particles.push({ x: c.x0 * TILE + Math.random() * (x1 - c.x0 * TILE), y: RAIL, vx: rnd(160), vy: -60 - Math.random() * 140, g: 600, t: 0, life: 0.9, color: k % 2 ? "#8a5a34" : "#c89a5a", size: 4 });
        }
        if (c.state === "fall") { c.vy += 500 * dt; c.y += c.vy * dt; c.a -= dt * 0.35; }
      }
    }
    // ---------------------------------------------------------------- DJ
    function moveBoss(S, dt) {
      const L = env.L, p = env.player, d = S.d.dj, x0 = d.x0 * TILE;
      let B = S.boss;
      if (!B) B = S.boss = { x: (d.x1 + 1) * TILE, y: RAIL + 2 - DH, w: DW, h: DH, hp: 3, state: "drive", t: 0, waves: [], i: 0, mouth: 0, lf: null, v: 0 };
      B.t += dt; B.mouth = Math.max(0, B.mouth - dt);
      if (L.shake > 0 && B.state !== "drive") L.shake -= dt;
      const go = (s) => { B.state = s; B.t = 0; };
      const locked = !["drive", "ride", "end"].includes(B.state);
      if (locked) p.x = Math.max(x0 + 2, Math.min(p.x, B.x + 96)); // 前にも 後ろにも おちない
      if (B.state === "drive") {
        if (env.game.mode === "play" && p.onGround && p.x > x0 + 60) {
          L.bossLock = x0; go("turn"); Snd.play("kingLand"); L.shake = 0.4; S.arms = [];
        }
        return;
      }
      if (B.state === "turn") { if (B.t > 0.8) { go("talk"); fn.bossTalk("dj", { x: B.x + 44, w: 60, y: B.y, h: 10 }, () => { go("ready"); Snd.play("powerup"); }); } }
      else if (B.state === "ready") { if (B.t > 0.5) { B.i = 0; go("sing"); } }
      else if (B.state === "wait") { if (!B.waves.length) { go("tired"); Snd.play("wind"); } }
      else if (B.state === "tired") { if (B.t > TIRED) { B.i = 0; go("sing"); } }
      else if (B.state === "hit") {
        if (B.t > 1) {
          if (B.hp > 0) { B.i = 0; go("ready"); }
          else { go("talk2"); fn.bossTalk("djEnd", { x: B.x + 44, w: 60, y: B.y, h: 10 }, () => startRide(S, B)); }
        }
      } else if (B.state === "ride") rideDJ(S, B, dt);
      for (const w of B.waves) {
        w.t += dt; w.x -= 185 * dt;
        const y = 176, hit = w.high ? p.y < y - 19 : p.y + p.h > y - 13;
        if (!w.hit && env.game.mode === "play" && hit && p.x < w.x + 9 && p.x + p.w > w.x - 7) { w.hit = true; fn.hurt(false); }
      }
      B.waves = B.waves.filter((w) => w.x > x0 - 20);
      // ぶつかる: つかれている ときだけ ふめる
      if (!locked || env.game.mode !== "play") return;
      const top = B.y + (B.state === "tired" ? 16 : 9);
      if (p.x + p.w <= B.x + 8 || p.x >= B.x + B.w || p.y + p.h <= top) return;
      if (p.vy > 0 && p.y + p.h - top < 22) {
        p.y = top - p.h; p.onGround = false; p.jumping = false; p.vy = -330; p.vx = -150;
        if (B.state === "tired") { B.hp--; go("hit"); L.shake = 0.4; Snd.play("stomp"); fn.addScore(1000, B.x + 40, B.y); for (let k = 0; k < 12; k++) L.particles.push({ x: B.x + 40, y: top, vx: rnd(240), vy: -60 - Math.random() * 160, g: 500, t: 0, life: 0.6, color: k % 2 ? "#ffd23a" : "#ffffff", size: 3 }); }
        else { Snd.play("bump"); for (let k = 0; k < 4; k++) fn.puff(B.x + 26, B.y, 1, "#ffffff"); }
      } else { p.x = B.x + 8 - p.w; if (p.vx > 0) p.vx = 0; }
    }
    function startRide(S, B) {
      const L = env.L;
      B.state = "ride"; B.t = 0; L.bossLock = null; B.on = false;
      B.lf = { x: B.x + 6, y: B.y + 18, x0: B.x + 6, y0: B.y + 18, w: 92, h: 8, axis: "dj", range: 1, speed: 1, t: 0, dx: 0, dy: 0, art: null };
      L.lifts.push(B.lf); Snd.play("star"); fn.addScore(5000, B.x + 40, B.y - 10);
      S.say = { t: 3.2, lines: ["DJ", "せなかに のりな!"] };
    }
    function rideDJ(S, B, dt) {
      const p = env.player, lf = B.lf, end = S.d.end * TILE - B.w + 8;
      if (!B.on && p.onLift === lf) { B.on = true; Snd.play("powerup"); S.say = { t: 2.4, lines: ["DJ", "しゅっぱつ シンコー!"] }; }
      if (!B.on) { if (p.y > 180) { p.x = B.x + 44; p.y = B.y - 24; p.vx = 0; p.vy = 0; Snd.play("appear"); } return; } // おちても DJが 背中で うけとめる
      B.v = Math.min(190, B.v + 90 * dt);
      const step = Math.min(B.v * dt, end - B.x);
      B.x += step;
      const g = S.d.gap, c = B.x + 50; // こわれた 線路は ジャンプ!
      const u = (c - g[0] * TILE) / ((g[1] - g[0]) * TILE), air = u > 0 && u < 1;
      if (air && !B.air) { Snd.play("kingJump"); S.say = { t: 1.6, lines: ["DJ", "ヒャッホー!!"] }; } if (!air && B.air) { Snd.play("kingLand"); env.L.shake = 0.3; fn.puff(c, RAIL, 8, "#ffffff"); }
      B.air = air;
      if (!air && env.L.shake > 0) env.L.shake -= dt;
      B.y = RAIL + 2 - DH - (air ? Math.sin(u * Math.PI) * 46 : 0);
      if (p.onLift !== lf && env.game.mode === "play") p.x += step;
      p.x = Math.max(B.x + 8, Math.min(p.x, B.x + 78));
      if (p.y + p.h > B.y + 30) { p.y = B.y + 18 - p.h; p.vy = 0; }
      lf.x0 = B.x + 6; lf.y0 = B.y + 18;
      if (B.x >= end - 0.5) { B.state = "end"; B.t = 0; Snd.play("oneup"); S.say = { t: 5, lines: ["DJ", "駅に ついたゼ!", "また のせてやるゼ、ポポ!"] }; }
    }

    // ---------------------------------------------------------------- 絵
    function wheel(x, y, r, a) { ell(x, y, r, r, O); ell(x, y, r - 1, r - 1, "#4a4652"); ell(x, y, r - 3, r - 3, "#8a8698"); for (let k = 0; k < 2; k++) { const q = a + k * Math.PI / 2; for (let j = -r + 3; j <= r - 3; j++) R(x + Math.cos(q) * j, y + Math.sin(q) * j, 1, 1, "#d8d4e0"); } }
    function drawFar() { // 線路と、うしろへ とんでいく 木 (タイルの うしろ)
      const L = env.L, S = L.train, cam = L.cam, off = cam + S.dist;
      if (S.dark > 0.02) { // トンネルの かべ
        ctx.globalAlpha = S.dark; R(0, 0, W, H, "#241c26");
        for (let y = 0; y < 13; y++) { const o = (off * 0.9 + (y % 2) * 20) % 40; for (let x = -40; x < W + 40; x += 40) { R(x - o, y * 17, 38, 15, y % 3 ? "#30262e" : "#382c34"); } }
        for (let x = -((off * 0.9) % 180); x < W + 20; x += 180) { ctx.globalAlpha = S.dark * 0.25; ell(x, 60, 26, 26, "#ffc85a"); ctx.globalAlpha = S.dark; R(x - 5, 54, 11, 9, O); R(x - 4, 55, 9, 7, "#ffe08a"); }
        ctx.globalAlpha = 1;
      }
      if (S.dark < 0.5) for (let k = Math.floor(off / 150) - 1; k < (off + W) / 150 + 1; k++) { // 手前の ヤシの 木
        const x = k * 150 + hash(k, 3) * 70 - off, h = 90 + hash(k, 4) * 40;
        for (let j = 0; j < h; j += 4) R(x + Math.sin(j / 30) * 5, RAIL - j, 6, 4, j % 8 ? "#5a4028" : "#3e2c1c");
        const tx = x + Math.sin(h / 30) * 5 + 3, ty = RAIL - h; for (let q = 0; q < 6; q++) { const a = q * Math.PI / 5 + Math.PI; for (let j = 0; j < 22; j++) R(tx + Math.cos(a) * j, ty + Math.sin(a) * j * 0.6 + j * j * 0.03, 4, 3, q % 2 ? "#1e6a3a" : "#2e8a42"); }
      }
      const br = S.d.bridge, b0 = br[0] * TILE - cam, b1 = br[1] * TILE - cam, g = S.d.gap;
      const cut = (x) => { const q = x + cam; return (q > g[0] * TILE && q < g[1] * TILE) || (S.line !== null && q > br[0] * TILE && q < Math.min(S.line, br[1] * TILE)); };
      for (let x = -((off) % 12) - 12; x < W + 12; x += 12) {
        const bridge = x > b0 && x < b1;
        if (cut(x)) continue;
        if (bridge) { R(x, RAIL + 5, 13, 3, "#7a3a2a"); if (Math.round((x + off) / 12) % 4 === 0) { R(x, RAIL + 5, 4, 12, O); R(x + 1, RAIL + 5, 2, 12, "#c85a3a"); } } else { R(x, RAIL + 3, 13, 14, "#5a4a34"); R(x + hash(Math.round((x + off) / 12), 1) * 8, RAIL + 9, 3, 2, "#8a7a58"); }
        R(x + 2, RAIL + 2, 7, 4, O); R(x + 3, RAIL + 3, 5, 2, "#a8683a"); R(x, RAIL, 13, 3, O); R(x, RAIL, 13, 2, "#c8ccd8");
      }
      if (S.gone < W + 300) station(-S.gone - cam, 0, "ジャングルえき"); // 出発の 駅
      station(S.d.end * TILE - cam, 1, "DJえき");
    }
    function station(x, k, name) {
      if (x > W + 20 || x < -400) return;
      const w = k ? 400 : S0();
      if (!k && env.L.train.going) { R(x, 192, w, 32, O); R(x, 193, w, 31, "#8a5a34"); R(x, 193, w, 4, "#e8c890"); } // うしろへ さっていく ホーム
      const s = x + (k ? 14 : 116), v = k ? 62 : 92; R(s, 150, 3, 42, O); R(s + v - 14, 150, 3, 42, O); R(s - 6, 134, v, 22, O); R(s - 5, 135, v - 2, 20, "#ffffff"); R(s - 5, 151, v - 2, 4, "#e83a3a");
      ctx.font = FONT; ctx.textBaseline = "top"; ctx.textAlign = "center"; ctx.fillStyle = "#2a2030"; ctx.fillText(name, s - 6 + v / 2, 137); ctx.textAlign = "left";
    }
    const S0 = () => env.L.train.first;
    function car(c, cam, S) {
      const x = c.x0 * TILE - cam, w = (c.x1 - c.x0 + 1) * TILE, y = c.top * TILE;
      if (x > W + 20 || x + w < -20 || c.y > 200) return;
      ctx.save();
      if (c.state === "shake") ctx.translate(Math.sin(S.t * 60) * 1.5, 0);
      if (c.state === "fall") { ctx.translate(x, 192 + c.y); ctx.rotate(c.a); ctx.translate(-x, -192); }
      const h = 197 - y, P = { pass: ["#e8c890", "#b88a50", "#d83a3a"], box: ["#a8683a", "#7a4424", "#c88a4a"], cont: ["#3a8ab8", "#24608a", "#7ac8e8"], tank: ["#a8b0c0", "#707890", "#e0e8f0"], flat: ["#5a5668", "#3a3646", "#c89a5a"], green: ["#4a9a5a", "#2a6a3e", "#8ad87a"] }[c.kind];
      R(x, y, w, h, O); R(x + 1, y + 1, w - 2, h - 2, P[0]); R(x + 1, y + h - 7, w - 2, 6, P[1]);
      if (c.kind === "pass") for (let q = 10; q < w - 18; q += 26) { R(x + q, y + 10, 17, 14, O); R(x + q + 1, y + 11, 15, 12, S.dark > 0.5 ? "#ffe08a" : "#a8e4f0"); R(x + q + 2, y + 12, 4, 3, "#ffffff"); }
      else if (c.kind === "box") { for (let q = 8; q < w; q += 12) R(x + q, y + 6, 1, h - 12, P[1]); const m = x + w / 2; R(m - 17, y + 7, 34, h - 13, O); R(m - 16, y + 8, 32, h - 15, "#c88a4a"); for (let q = 0; q < h - 15; q++) R(m - 16 + q * 32 / (h - 15), y + 8 + q, 4, 1, P[1]); }
      else if (c.kind === "cont" || c.kind === "green") for (let q = 5; q < w - 4; q += 8) { R(x + q, y + 7, 4, h - 15, P[1]); R(x + q, y + 7, 1, h - 15, P[2]); }
      else if (c.kind === "tank") { R(x + 1, y + 8, w - 2, 4, P[2]); for (let q = 20; q < w; q += 40) R(x + q, y + 5, 3, h - 11, P[1]); }
      R(x - 2, y, w + 4, 6, O); R(x - 1, y + 1, w + 2, 4, P[2]); R(x - 1, y + 1, w + 2, 1, "#ffffff"); // やね
      const a = S.dist / 8; for (const q of [16, 34, w - 34, w - 16]) if (q > 8 && q < w - 8) wheel(x + q, RAIL - 7, 7, a);
      if (c.state !== "fall" && !c.last) { R(x + w - 1, 194, 34, 5, O); R(x + w, 195, 34, 3, "#8a8698"); } // れんけつき
      ctx.restore();
    }
    function speaker(s, cam, S) {
      const q = S.beat % 2, push = q < 0.35 ? 1 - q / 0.35 : 0, warn = q > 1.4, x = s.x * TILE - cam, y = s.y * TILE - push * 7;
      if (x < -50 || x > W + 20) return;
      R(x - 1, y - 1, 34, 197 - y, O); R(x, y, 32, 16, "#3a3450"); R(x, y, 32, 2, warn ? "#ffffff" : "#ffd23a"); ell(x + 16, y + 9, 12, 5, O); ell(x + 16, y + 9, 11, 4, "#ff5ab0"); ell(x + 16, y + 9, 5 + push * 3, 2, "#ffffff");
      R(x, y + 17, 32, 180 - y, "#2a2440"); for (const d of [8, 24]) { ell(x + d, 184, 6, 6, O); ell(x + d, 184, 5 + push, 5 + push, "#5a5478"); ell(x + d, 184, 2, 2, "#ffd23a"); }
      if (push > 0) for (let k = 1; k < 4; k++) { ctx.globalAlpha = push; R(x + 16 - k * 6, y - 6 - k * 8 * (1.4 - push), k * 12, 2, "#ffe14a"); ctx.globalAlpha = 1; }
    }
    function noteIcon(x, y, c, s = 1) { for (const [g, col] of [[1, O], [0, c]]) { ell(x - 2 * s, y + 4 * s, 3 * s + g, 2 * s + g, col); R(x + s - g, y - 6 * s - g, 2 * s + g * 2 - 1, 10 * s + g * 2, col); R(x + s - g, y - 6 * s - g, 6 * s + g * 2, 2 * s + g * 2, col); } }
    function draw() {
      const L = env.L, S = L.train, cam = L.cam;
      for (const c of S.cars) car(c, cam, S);
      for (const s of S.d.speakers) speaker(s, cam, S);
      for (const n of S.notes) { // 音ぷの 足ば
        const x = Math.round(n.lf.x0 - cam), y = n.y, w = n.lf.w; if (x < -80 || x > W + 10) continue;
        const act = on(S, n.c), l = left(S, n.c), col = n.c ? ["#4ae0f0", "#1a8aa8", "#c8f8ff"] : ["#ff6ab4", "#b82a78", "#ffc8e4"];
        if (act && !(l < 1.2 && Math.floor(l * 8) % 2)) { R(x - 1, y - 1, w + 2, 14, O); R(x, y, w, 12, col[0]); R(x, y, w, 2, col[2]); R(x, y + 10, w, 2, col[1]); for (let k = 12; k < w; k += 20) noteIcon(x + k - 2, y + 5, "#ffffff", 0.7); }
        else { ctx.globalAlpha = 0.5; for (let k = 0; k < w; k += 8) { R(x + k, y, 4, 1, col[0]); R(x + k, y + 11, 4, 1, col[0]); } for (let k = 0; k < 12; k += 6) { R(x, y + k, 1, 3, col[0]); R(x + w - 1, y + k, 1, 3, col[0]); } ctx.globalAlpha = 1; }
      }
      if (S.boss) drawDJ(S, S.boss, cam);
      else if (S.d.dj) drawDJ(S, { x: (S.d.dj.x1 + 1) * TILE, y: RAIL + 2 - DH, state: "drive", t: 0, waves: [], hp: 3, mouth: 0 }, cam);
    }
    function drawDJ(S, B, cam) {
      const beat = S.beat % 1, bob = Math.round((1 - beat) * 3), tired = B.state === "tired" || B.state === "talk2", hit = B.state === "hit";
      const x = B.x - cam + (hit ? Math.sin(B.t * 50) * 3 : 0), y = B.y;
      for (const w of B.waves) {
        const X = w.x - cam, q = Math.floor(w.t * 14) % 2;
        if (w.high) { for (let k = 0; k < 4; k++) { ell(X + q, 176 - 30 - k * 17, 8, 7, O); ell(X + q, 176 - 30 - k * 17, 7, 6, "#ff4a4a"); noteIcon(X - 1 + q, 176 - 31 - k * 17, "#ffffff", 0.8); } }
        else { ell(X, 176 - 7, 9, 7, O); ell(X, 176 - 7, 8, 6, "#3a9aff"); noteIcon(X - 1, 176 - 8, "#ffffff", 0.8); R(X + 9, 174 - q, 10, 2, "#a8dcff"); }
      }
      if (x > W + 10 || x < -DW - 20) return;
      const sy = tired ? 80 : hit ? 78 : DH - bob;
      const fr = 7 - Math.floor((S.dist + B.x) / 10.5) % 8; // すすんだ ぶんだけ 車りんが まわる
      ctx.save(); ctx.imageSmoothingEnabled = false; ctx.drawImage(window.PopoChars.img("dj", fr, true), Math.round(x), Math.round(y + DH - sy), DW, sy); ctx.restore();
      { // 体は ずっと 前を 向いた まま、黒目だけ ポポの ほうを 見る (1 ドット = 2)
        const p = env.player, X0 = Math.round(x), Y0 = Math.round(y + DH - sy), q = sy / 46;
        const a = Math.atan2(p.y + p.h / 2 - (y + 36), p.x + p.w / 2 - (B.x + DW - 18));
        const ex = 8 - Math.round(Math.cos(a) * 2), ey = Math.max(ex < 8 ? 17 : 15, Math.min(18, 17 + Math.round(Math.sin(a) * 2)));
        const dot = (dx, dy, w, h, c) => R(X0 + (56 - dx - w) * 2, Y0 + dy * q, w * 2, h * q, c);
        dot(6, 18, 3, 3, "#ffffff"); dot(ex, ey, 3, 3, "#ff3a3a"); dot(ex, ey, 1, 1, "#ffb0a0");
      }
      const sx = x + DW - 36; // えんとつ
      if (!tired) for (let k = 0; k < 4; k++) { const u = (S.t * 0.9 + k / 4) % 1; ctx.globalAlpha = 0.7 * (1 - u); ell(sx - u * (S.spd > 50 ? 70 : 10), y - 4 - u * 26, 5 + u * 8, 4 + u * 7, k % 2 ? "#ffffff" : "#d0d0dc"); ctx.globalAlpha = 1; }
      if (tired) { for (let k = 0; k < 3; k++) { const a = S.t * 4 + k * 2.1; R(x + 72 + Math.cos(a) * 26, y + 2 + Math.sin(a) * 6, 4, 4, "#ffe14a"); } if (B.state === "tired" && Math.floor(S.t * 4) % 2) { const X = x + 46, Y = y - 18; R(X - 3, Y - 8, 7, 9, O); R(X - 2, Y - 7, 5, 8, "#ffe14a"); for (let k = 0; k < 6; k++) { R(X - 7 + k, Y + k, 15 - k * 2, 2, O); R(X - 6 + k, Y + k, Math.max(1, 13 - k * 2), 1, "#ffe14a"); } } }
      if (["ride", "end"].includes(B.state)) for (let k = 0; k < 3; k++) { const u = (S.t * 0.7 + k / 3) % 1; ctx.globalAlpha = 1 - u; noteIcon(x + 20 + k * 30 + Math.sin(u * 6) * 5, y - u * 30, ["#ff6ab4", "#4ae0f0", "#ffe14a"][k]); ctx.globalAlpha = 1; }
    }
    function drawFront() {
      const L = env.L, S = L.train, cam = L.cam;
      for (const a of S.arms) { // とんでくる えだ (トンネルでは てつの はり)
        const x = a.x - cam, y = a.y - 19;
        if (x > W - 4) { if (Math.floor(a.t * 8) % 2 === 0) { R(W - 30, y - 34, 24, 27, O); R(W - 29, y - 33, 22, 25, "#ffd23a"); R(W - 20, y - 30, 4, 10, O); for (let k = 0; k < 5; k++) R(W - 23 + k, y - 20 + k, 10 - k * 2, 1, O); } continue; }
        if (S.dark > 0.5) { R(x - 1, 0, 16, y, O); R(x, 0, 14, y - 1, "#6a6478"); R(x, 0, 3, y - 1, "#9a94a8"); for (let q = 0; q < 14; q++) R(x + q, y - 11, 1, 8, Math.floor((q + 2) / 4) % 2 ? "#ffc83a" : "#2a2038"); }
        else { R(x + 3, 0, 9, y - 8, O); R(x + 4, 0, 7, y - 9, "#7a5030"); ell(x + 7, y - 13, 17, 12, O); ell(x + 7, y - 13, 16, 11, "#2e8a42"); ell(x + 3, y - 17, 8, 5, "#5ac85a"); ell(x + 12, y - 9, 6, 4, "#1e6a3a"); }
      }
      if (S.dark > 0.02) { const h = Math.round(26 * S.dark), o = (cam + S.dist) % 24; R(0, 0, W, h, "#18121a"); for (let x = -o; x < W; x += 24) R(x, h - 5, 12, 5, "#3a2e38"); }
      if (S.horn > 0) { ctx.globalAlpha = Math.min(1, S.horn * 2); A.drawText(ctx, "POPPO-!!", W / 2, 60, "#ffe14a", { align: "center", scale: 2, outline: O }); ctx.globalAlpha = 1; }
      if (S.say && S.boss) fn.sayBubble(S.say.lines, S.boss.x + 60 - cam, S.boss.y - 26);
    }
    function drawHud() {
      const S = env.L.train, B = S.boss;
      if (!B || env.L.bossTalk || !["ready", "sing", "wait", "tired", "hit"].includes(B.state)) return;
      A.drawText(ctx, "DJ", W / 2, 34, "#ffe14a", { align: "center", shadow: O });
      for (let i = 0; i < 3; i++) { const x = W / 2 - 22 + i * 16; R(x - 1, 43, 12, 8, O); R(x, 44, 10, 6, i < B.hp ? "#ff5a4a" : "#3a3650"); }
      const s = B.state === "tired" ? "DJが つかれた! いまだポ!" : B.hp === 3 && B.state === "sing" ? "青は ジャンプ! 赤は しゃがむ!" : "";
      if (s) { ctx.font = FONT; ctx.textBaseline = "top"; ctx.textAlign = "center"; const w = Math.ceil(ctx.measureText(s).width) + 16; R(W / 2 - w / 2 - 1, 56, w + 2, 20, O); R(W / 2 - w / 2, 57, w, 18, "#2a2458"); ctx.fillStyle = "#ffe08a"; ctx.fillText(s, W / 2, 60); ctx.textAlign = "left"; }
    }
    return { init, update, drawFar, draw, drawFront, drawHud };
  }
  window.PopoTrain = { create };
})();
