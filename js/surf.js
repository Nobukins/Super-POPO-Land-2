// 2-3 サーフィンで GO! (湊の アイデア)
//   海に 入ると サーフボードに のって 自動で すすむ。→ はやく / ← ゆっくり / A ジャンプ (波の 上り坂で とぶと 高い)
//   空中で A: くるりん! → きれいに おりると スピードアップと とくてん。わっかを ぜんぶ くぐると 1UP
//   岩・トゲブイは よける。うきわグミ・パタ・サーファーカラは ふめる
//   さいごは うしろから おおなみ ザブーンが おいかけてくる
// levels.js で b.surf = { legs: [{ x0, x1, amp, len, chase }], items: [[しゅるい, x, y]] } (マス。y は わっか・パタだけ)
(() => {
  "use strict";
  function create(env) {
    const { ctx, W, H, A, Input, Snd, TILE, fn } = env, O = A.OUTLINE, SHORE = 12 * TILE;
    const R = (x, y, w, h, c) => { ctx.fillStyle = c; ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); };
    const ell = (x, y, rx, ry, c) => { for (let d = -Math.floor(ry); d <= ry; d++) { const q = Math.round(rx * Math.sqrt(Math.max(0, 1 - (d / (ry + 0.5)) ** 2))); R(x - q, y + d, q * 2 + 1, 1, c); } };
    const KIDS = { gumi: [16, 18], kara: [18, 24], pata: [16, 14] };

    function init(lv) {
      const D = lv.surf, L = env.L, g = env.game; L.surf = null; if (!D) return;
      if (g.checkpoint === null || !g.surfGot) g.surfGot = {};
      L.surf = { t: 0, on: false, legs: D.legs.map((l) => ({ ...l, a: l.x0 * TILE, b: l.x1 * TILE })), leg: null, vy: 0, ang: 0, spin: -1, spun: 0, boost: 0, slow: 0, combo: 0, buf: 0, coy: 0, big: null, crash: null, say: 0, msg: null,
        items: D.items.map(([type, x, y], i) => ({ type, id: i, x: x * TILE, y: (y || 0) * TILE, y0: (y || 0) * TILE, t: i * 0.7, st: "ok", vx: 0, vy: 0, got: type === "ring" && !!g.surfGot[i] })) };
      L.surf.rings = L.surf.items.filter((q) => q.type === "ring").length;
    }
    const legAt = (S, x) => S.legs.find((l) => x >= l.a && x < l.b);
    function sea(S, l, x) { // 水面の 高さ
      const e = Math.max(0, Math.min(1, (x - l.a) / 130, (l.b - x) / 130)), k = e * e * (3 - 2 * e);
      return SHORE - k * (14 + l.amp * Math.sin((x / l.len) * Math.PI * 2 - S.t * 1.1) + Math.sin(x * 0.07 + S.t * 3));
    }
    const pop = (x, y, text) => env.L.popups.push({ x, y, text, t: 0 });
    function spray(x, y, n, up, back = 0) { for (let k = 0; k < n; k++) env.L.particles.push({ x: x + (Math.random() - 0.5) * 14, y, vx: -back + (Math.random() - 0.5) * 90, vy: -up * (0.4 + Math.random() * 0.7), g: 520, t: 0, life: 0.6, color: k % 3 ? "#ffffff" : "#a8ecff", size: 2 }); }

    // ---------------------------------------------------------------- のる・おりる (true = サーフィン中)
    function ride(dt) {
      const L = env.L, S = L.surf, p = env.player, c = p.x + p.w / 2;
      if (!S.on) {
        const l = legAt(S, c - 4); if (!l || p.y + p.h < 60) return false;
        S.on = true; S.leg = l; S.air = p.y + p.h < SHORE - 6; S.vy = S.air ? p.vy : 0; S.spin = -1; S.spun = 0; S.combo = 0; S.boost = 0; S.slow = 0; S.ang = 0; S.px = Math.max(60, p.vx);
        if (p.crouch) { p.y -= 11; p.h += 11; p.crouch = false; }
        p.onLift = null; p.kickLock = 0; Snd.play("splash"); spray(c, SHORE, 12, 200);
        if (l.chase) { S.big = { x: p.x - 330, t: 0, v: 150 }; S.say = 3.2; Snd.play("kingRoar"); L.shake = 0.5; }
      }
      const l = S.leg, right = Input.held("right"), left = Input.held("left"), late = l.chase && c > l.a + (l.b - l.a) * 0.55;
      let want = l.chase ? (right ? 196 : left ? 110 : 152) : right ? 210 : left ? 112 : 160;
      S.boost = Math.max(0, S.boost - dt); S.slow = Math.max(0, S.slow - dt);
      if (S.boost > 0) want = 245;
      if (S.slow > 0) want = 90;
      const y0 = sea(S, l, c), sl = (sea(S, l, c + 6) - sea(S, l, c - 6)) / 12;
      if (!S.air) want += sl * 110; // 下り坂は はやい
      S.px += (want - S.px) * Math.min(1, dt * 3.2);
      p.x += S.px * dt; p.vx = S.px; p.facing = 1;
      const c1 = p.x + p.w / 2;
      if (c1 >= l.b) { // 岸に ついた
        S.on = false; S.leg = null; p.vx = 110; if (p.y + p.h > SHORE) p.y = SHORE - p.h;
        if (S.air) { p.vy = S.vy; p.onGround = false; } else { p.y = SHORE - p.h; p.vy = -170; p.onGround = false; }
        p.jumping = false; Snd.play("jump"); spray(c1, SHORE, 10, 160);
        S.board = { x: l.b + 26, y: SHORE };
        if (S.big) { S.crash = { x: Math.max(S.big.x, l.b - 70), t: 0 }; S.big = null; L.shake = 0.7; Snd.play("explode"); for (let k = 0; k < 6; k++) spray(l.b - 90 + k * 16, SHORE - 20, 8, 340); }
        return true;
      }
      const y1 = sea(S, l, c1), rise = (y1 - y0) / Math.max(dt, 0.001); // 水面の 上下の はやさ
      S.buf = Input.pressed("jump") ? 0.13 : S.buf - dt;
      S.coy = S.air ? S.coy - dt : 0.08;
      if (S.buf > 0 && S.coy > 0) {
        S.air = true; S.vy = -415 + Math.max(-110, Math.min(0, rise * 0.9)); S.buf = 0; S.coy = 0; S.spin = -1; S.spun = 0; S.hold = true;
        p.y = y0 - 3 - p.h; Snd.play("jump"); spray(c1, y1, 7, 150, 40);
      } else if (S.air && Input.pressed("jump") && S.spin < 0) { S.spin = 0; Snd.play("swim"); } // くるりん
      if (S.air) {
        if (!Input.held("jump")) S.hold = false;
        const g = Input.held("down") ? 2100 : S.vy < 0 && !S.hold ? 1750 : 1080;
        S.vy = Math.min(380, S.vy + g * dt); p.y += S.vy * dt; if (p.y < 6) { p.y = 6; S.vy = Math.max(0, S.vy); }
        if (S.spin >= 0) { S.spin += dt / 0.42; if (S.spin >= 1) { S.spin = -1; S.spun++; for (let k = 0; k < 4; k++) fn.sparkle(c1 + (Math.random() - 0.5) * 20, p.y + 10, "#ffe86a"); } }
        if (S.vy > 0 && p.y + p.h >= y1 - 3) land(S, p, c1, y1);
      }
      if (!S.air) { p.y = y1 - 3 - p.h; S.vy = 0; if (env.game.frame % 2 === 0) env.L.particles.push({ x: p.x - 8, y: y1 - 1, vx: -50 - Math.random() * 50, vy: -50 - Math.random() * 70, g: 420, t: 0, life: 0.45, color: env.game.frame % 4 ? "#ffffff" : "#a8ecff", size: 2 }); }
      p.onGround = !S.air; p.vy = S.vy;
      const aim = S.air ? Math.max(-0.5, Math.min(0.45, S.vy * 0.0014)) : Math.atan(sl) * 0.9;
      S.ang += (aim - S.ang) * Math.min(1, dt * 12);
      p.animT += dt; if (p.invuln > 0) p.invuln -= dt; if (p.star > 0) { p.star -= dt; if (p.star <= 0) { p.star = 0; Snd.playMusic(L.music); } }
      fn.collectCoins(p);
      hitItems(S, p, dt);
      if (S.big && env.game.mode === "play") moveBig(S, p, dt, late);
      return true;
    }
    function land(S, p, x, y) {
      S.air = false; Snd.play("splash"); spray(x, y, 9, 170, 30);
      if (S.spun > 0) {
        S.combo = Math.min(6, S.combo + S.spun); const n = S.combo; S.boost = 0.9; S.spun = 0;
        fn.addScore(200 * n, x, p.y - 4); pop(x - 14, p.y - 18, ["NICE!", "COOL!", "GREAT!", "SUPER!", "SUPER!", "POPO!!"][n - 1]); Snd.play("powerup");
      } else S.combo = 0;
      S.spin = -1;
    }
    const hit = (p, x, y, w, h) => p.x + 2 < x + w && p.x + p.w - 2 > x && p.y + 3 < y + h && p.y + p.h > y;
    function hitItems(S, p, dt) { // 岩は ゴツン (おそく なるだけ)。トゲブイと 敵は いたい
      const L = env.L;
      for (const q of S.items) {
        if (q.st !== "ok" || Math.abs(q.x - p.x) > 60) continue;
        if (q.type === "ring") {
          if (!q.got && Math.abs(p.x + p.w / 2 - q.x) < 13 && Math.abs(p.y + p.h / 2 - q.y) < 27) {
            q.got = true; q.pop = 0.4; env.game.surfGot[q.id] = 1; const n = S.items.filter((r) => r.type === "ring" && r.got).length;
            Snd.play("coin"); fn.addScore(500, q.x, q.y - 24); for (let k = 0; k < 8; k++) fn.sparkle(q.x + Math.cos(k * 0.8) * 18, q.y + Math.sin(k * 0.8) * 20, "#ffe86a");
            if (n === S.rings) { S.msg = { t: 2.6 }; fn.oneUp(q.x, q.y - 30); }
          }
        } else if (q.type === "rock") { if (hit(p, q.x - 11, SHORE - 34, 22, 60) && !q.hitT) { q.hitT = 1; S.slow = 0.7; S.px = 60; S.air = true; S.vy = -270; S.spin = -1; S.combo = 0; L.shake = 0.2; Snd.play("bump"); pop(p.x - 4, p.y - 14, "GOTSUN!"); spray(q.x, SHORE - 30, 8, 160); } }
        else if (q.type === "bui") { if (hit(p, q.x - 7, q.y - 20, 14, 22)) bump(S, p); }
        else {
          const [w, h] = KIDS[q.type], top = q.type === "pata" ? q.y - 7 : q.y - h;
          if (!hit(p, q.x - w / 2, top, w, h)) continue;
          if (p.star > 0 || (S.air && S.vy > 0 && p.y + p.h < top + 13)) {
            q.st = "ko"; q.vy = -170; q.vx = 60; S.combo = Math.min(6, S.combo + 1); fn.addScore(200 * S.combo, q.x, top - 6); Snd.play("stomp"); for (let k = 0; k < 6; k++) fn.puff(q.x, top + 6, 1, "#ffd23a");
            if (p.star <= 0) { S.vy = Input.held("jump") ? -400 : -280; S.hold = Input.held("jump"); S.spin = -1; }
          } else fn.hurt(false);
        }
        if (env.game.mode !== "play") return;
      }
    }
    function bump(S, p) { if (p.star > 0 || p.invuln > 0) return; S.slow = 0.5; fn.hurt(false); if (env.game.mode === "play") { S.air = true; S.vy = -260; S.spin = -1; } }
    function moveBig(S, p, dt, late) {
      const b = S.big; b.t += dt; b.late = late;
      b.v += ((b.t < 1.6 ? 215 : late ? 166 : 142) - b.v) * Math.min(1, dt * 2);
      b.x = Math.max(b.x + b.v * dt, p.x - (b.t < 1.6 ? 330 : 128));
      if (b.t > 1.6 && b.x > p.x - 80 && !b.near) { b.near = 1.4; Snd.play("wind"); }
      if (b.near) b.near = Math.max(0, b.near - dt);
      if (b.x > p.x - 6) { // ザブーン!
        const had = p.shield; if (p.invuln <= 0) { p.star = 0; fn.hurt(false); Snd.play("splash"); spray(p.x, p.y, 20, 260); }
        if (had || env.game.mode === "play") { b.x = p.x - 128; S.boost = 1; S.air = true; S.vy = -300; }
      }
    }
    function update(dt) {
      const S = env.L.surf, p = env.player; S.t += dt; S.say = Math.max(0, S.say - dt); if (S.msg && (S.msg.t -= dt) <= 0) S.msg = null;
      if (S.crash && (S.crash.t += dt) > 1.2) S.crash = null;
      for (const q of S.items) {
        q.t += dt; if (q.pop > 0) q.pop -= dt;
        if (q.st === "ko") { q.vy += 700 * dt; q.y += q.vy * dt; q.x += q.vx * dt; if (q.y > H + 40) q.st = "gone"; continue; }
        const near = q.x < p.x + 330 && q.x > p.x - 260;
        if (q.type === "pata") { if (near && S.on) q.x -= 38 * dt; q.y = q.y0 + Math.sin(q.t * 3) * 10; }
        else if (q.type === "kara" && near && S.on) { q.x += 30 * dt; }
        if (q.type === "bui" || q.type === "gumi" || q.type === "kara") { const l = legAt(S, q.x); if (l) { q.y = sea(S, l, q.x); q.ang = Math.atan((sea(S, l, q.x + 6) - sea(S, l, q.x - 6)) / 12); } else if (q.type === "kara") q.st = "gone"; }
      }
    }
    const camX = () => { const S = env.L.surf, p = env.player; return p.x + p.w / 2 - (S.big ? 204 : 120); };

    // ---------------------------------------------------------------- 絵
    function board(x, y, ang, c1, c2) { // サーフボード (よこ 38 ドット)
      ctx.save(); ctx.translate(Math.round(x), Math.round(y)); ctx.rotate(ang);
      for (let k = -19; k <= 19; k++) { const u = Math.abs(k) / 19, up = k > 8 ? (k - 8) * (k - 8) * 0.045 : 0, h = u > 0.93 ? 2 : u > 0.8 ? 3 : 4; R(k, -h / 2 - up - 1, 1, h + 2, O); }
      for (let k = -18; k <= 18; k++) { const u = Math.abs(k) / 19, up = k > 8 ? (k - 8) * (k - 8) * 0.045 : 0, h = u > 0.93 ? 1 : u > 0.8 ? 2 : 4; R(k, -h / 2 - up, 1, h, Math.abs(k + 4) < 3 || Math.abs(k - 8) < 2 ? c2 : c1); R(k, -h / 2 - up, 1, 1, "#ffffff"); }
      R(-15, 3, 4, 4, O); ctx.restore();
    }
    function shades(y) { // サーフポポの サングラス (1つ目だから レンズも 1つ)。y = 目の まん中
      R(-10, y - 4, 21, 3, O); // つる
      [8, 8, 8, 8, 8, 7, 7, 6, 5, 3].forEach((w, k) => R(-w, y - 5 + k, w * 2 + 1, 1, O));
      [7, 7, 7, 7, 6, 6, 5, 4].forEach((w, k) => R(-w, y - 4 + k, w * 2 + 1, 1, k < 3 ? "#2a2a4a" : k < 5 ? "#4a3a7a" : "#8a4a9a"));
      for (let k = 0; k < 5; k++) { R(-2 - k, y - 3 + k, 2, 1, "#ffffff"); R(2 - k, y - 3 + k, 1, 1, "#b8c8ff"); } // キラッ
    }
    function drawPopo() { // サーフィン中の ポポ (くるりんで ボードごと まわる)
      const S = env.L.surf, p = env.player; if (p.hidden) return;
      if (p.invuln > 0 && Math.floor(env.game.frame / 3) % 2 === 0) return;
      const x = Math.round(p.x + p.w / 2 - env.L.cam), y = Math.round(p.y + p.h), spin = S.spin >= 0 ? S.spin * Math.PI * 2 : 0;
      ctx.save(); ctx.imageSmoothingEnabled = false; ctx.translate(x, y - 12); ctx.rotate(S.ang - spin);
      board(0, 13, 0, "#ffd23a", "#ff5a8a");
      const pose = S.air ? "jump" : S.boost > 0 ? "crouch" : "idle";
      ctx.drawImage(fn.sprite(pose), -16, -18, 32, 32);
      shades({ idle: -5, jump: -7, crouch: 0 }[pose]);
      if (p.shield) { ctx.globalAlpha = 0.3; ctx.fillStyle = "#ffe878"; ctx.beginPath(); ctx.arc(0, 0, 17, 0, 7); ctx.fill(); }
      ctx.restore();
      if (S.boost > 0) for (let k = 0; k < 5; k++) R(x - 34 - ((S.t * 160 + k * 13) % 30), y - 26 + k * 6, 14, 1, "#ffffff");
    }
    function ring(q, back) { // わっか (おくの はんぶん / 手前の はんぶん)
      if (q.got && !(q.pop > 0)) return; const s = q.pop > 0 ? 1 + (0.4 - q.pop) * 2 : 1, x = q.x - env.L.cam, rx = 9 * s, ry = 23 * s;
      if (x < -30 || x > W + 30) return; ctx.globalAlpha = q.pop > 0 ? q.pop / 0.4 : 1;
      for (let a = 0; a < 60; a++) { const u = (a / 60) * Math.PI * 2, cx = Math.cos(u); if (back ? cx > 0 : cx <= 0) continue; const X = x + cx * rx, Y = q.y + Math.sin(u) * ry; R(X - 3, Y - 3, 6, 6, O); }
      for (let a = 0; a < 60; a++) { const u = (a / 60) * Math.PI * 2, cx = Math.cos(u); if (back ? cx > 0 : cx <= 0) continue; const X = x + cx * rx, Y = q.y + Math.sin(u) * ry; R(X - 2, Y - 2, 4, 4, (a + Math.floor(q.t * 12)) % 12 < 3 ? "#ffffff" : back ? "#e09a20" : "#ffd23a"); }
      ctx.globalAlpha = 1;
    }
    function rock(x) {
      for (const [a, w, h, c, d] of [[-7, 13, 26, "#7a8098", "#565c74"], [6, 12, 38, "#8a92ac", "#626a84"]]) for (let k = 0; k < h + 26; k++) { const q = Math.min(w, 3 + k * 0.42), y = SHORE + 4 - h + k; R(x + a - q / 2 - 1, y - (k ? 0 : 1), q + 2, 2, O); R(x + a - q / 2, y, q / 2 + 1, 1, c); R(x + a, y, q / 2, 1, d); }
      R(x + 3, SHORE - 30, 3, 2, "#c8d0e4"); R(x - 9, SHORE - 18, 3, 2, "#c8d0e4");
    }
    function bui(q, x) { // トゲブイ
      ctx.save(); ctx.translate(Math.round(x), Math.round(q.y - 8)); ctx.rotate((q.ang || 0) + Math.sin(q.t * 3) * 0.12);
      for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4; for (let r = 6; r < 13; r++) { const w = Math.max(1, (13 - r) * 0.6); R(Math.cos(a) * r - w / 2 - 1, Math.sin(a) * r - w / 2 - 1, w + 2, w + 2, O); } }
      for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4; for (let r = 6; r < 12; r++) { const w = Math.max(1, (12 - r) * 0.5); R(Math.cos(a) * r - w / 2, Math.sin(a) * r - w / 2, w, w, "#e8ecf8"); } }
      ell(0, 0, 8, 8, O); ell(0, 0, 7, 7, "#e84a5a"); R(-7, -1, 15, 3, "#ffffff"); ell(-3, -4, 2, 1, "#ffb0b8"); ctx.restore();
    }
    function foe(q, x) {
      const k = Math.floor(q.t * 6) % 2, im = fn.art()[q.type === "gumi" ? "gumi" : q.type][q.type === "pata" ? k : 0].l;
      if (q.st === "ko") { ctx.save(); ctx.translate(Math.round(x), Math.round(q.y)); ctx.scale(1, -1); ctx.drawImage(im, -im.width / 2, -im.height / 2); ctx.restore(); return; }
      if (q.type === "pata") ctx.drawImage(im, Math.round(x - im.width / 2), Math.round(q.y - 8));
      else if (q.type === "gumi") { ctx.drawImage(im, Math.round(x - im.width / 2), Math.round(q.y - 19)); for (let a = -11; a <= 11; a++) { const h = Math.abs(a) > 9 ? 3 : 5; R(x + a, q.y - 5 - (h === 5 ? 1 : 0), 1, h + 2, O); R(x + a, q.y - 4 - (h === 5 ? 1 : 0), 1, h, ((a + 24) >> 2) % 2 ? "#ffffff" : "#ff5a6a"); } }
      else { board(x, q.y - 3, q.ang || 0, "#7ae0c8", "#ffffff"); ctx.drawImage(im, Math.round(x - im.width / 2), Math.round(q.y - 5 - im.height)); R(x - 7, q.y - im.height + 1, 14, 3, O); R(x - 6, q.y - im.height + 1, 5, 2, "#3a3a5a"); R(x + 1, q.y - im.height + 1, 5, 2, "#3a3a5a"); } // サングラス
    }
    function bigWave(nose, base, t, k, late, M = { sea: ["#3aa8e8", "#2a88d8", "#1e6cc0"], line: "#6acaf8", foam: "#a8dcf8", tip: "#ffffff" }) { // おおなみ ザブーン (k = 高さ 0〜1)
      const h = Math.round(132 * k), top = base - h;
      const edge = (d) => { const u = d / h; return u < 0.16 ? 20 - (u / 0.16 - 0.5) ** 2 * 30 : -14 - Math.sin((u - 0.16) / 0.84 * Math.PI) * 24 + u * u * 34; };
      for (let d = 0; d < h + 24; d++) {
        const e = nose + edge(Math.min(d, h)) + Math.sin(t * 7 + d * 0.13) * 1.5, y = top + d; if (e < -4) continue;
        const back = nose - 170 + (d < 26 ? (26 - d) ** 2 * 0.16 : 0); if (d < 26 && back > e) continue; const L0 = Math.max(-4, d < 26 ? back : -4);
        R(L0, y, e - L0 + 2, 1, O); R(L0, y, e - L0, 1, M.sea[d < h * 0.25 ? 0 : d < h * 0.6 ? 1 : 2]);
        for (let s = 0; s < 4; s++) { const sx = e - 12 - s * 26 - ((d * 0.5 + t * 60) % 26) * 0.4; if (sx > L0 && (d + s * 9) % 23 < 15) R(sx, y, 4, 1, M.line); }
      }
      for (let q = 0; q < 17; q++) { const x = nose + 22 - q * 11, y = top + 4 + Math.max(0, q - 7) ** 2 * 0.35 + Math.sin(t * 8 + q * 1.3) * 2; ell(x, y + 2, 9, 6, M.foam); ell(x, y, 8, 6, M.tip); }
      for (let q = 0; q < 5; q++) ell(nose + 24 - q * 3, top + 8 + q * 5 + Math.sin(t * 9 + q) * 2, 6 - q * 0.7, 5 - q * 0.6, M.tip);
      for (let q = 0; q < 6; q++) ell(nose + 22 - q * 12, base + 2 + Math.sin(t * 10 + q * 2) * 2, 9, 5, M.tip);
      const fx = nose - 63, fy = top + 56 + Math.sin(t * 3) * 2; // かお
      for (const s of [0, 21]) { ell(fx + s, fy, 9, 11, O); ell(fx + s, fy, 8, 10, "#ffffff"); ell(fx + s + 3, fy + 2, 4, 5, O); R(fx + s + 2, fy - 1, 2, 2, "#ffffff"); for (let q = 0; q < 13; q++) R(fx + s - 7 + q, fy - 12 + (s ? 8 - q * 0.6 : q * 0.6), 2, 4, O); }
    }
    function draw() { // ポポの うしろ
      const L = env.L, S = L.surf, cam = Math.floor(L.cam), t = S.t;
      const see = (q) => q.x - cam > -40 && q.x - cam < W + 40;
      for (const l of S.legs) if (!(S.on && S.leg === l)) { const x = l.a - 17 - cam; if (x > -30 && x < W + 30 && env.player.x < l.a) { board(x, SHORE - 4, 0, "#ffd23a", "#ff5a8a"); } }
      if (S.board) { const x = S.board.x - cam; if (x > -30 && x < W + 30) board(x, SHORE - 4, 0, "#ffd23a", "#ff5a8a"); }
      if (S.big) { const l = S.leg; if (l) bigWave(S.big.x - cam, sea(S, l, Math.max(l.a, S.big.x)) + 4, t, Math.min(1, S.big.t / 1.2), S.big.late); }
      if (S.crash) bigWave(S.crash.x - cam, SHORE + 4, t, Math.max(0.05, 1 - S.crash.t * 1.1), true);
      for (const q of S.items) if (q.type === "rock" && see(q)) rock(q.x - cam);
      for (const q of S.items) if (q.type === "ring") ring(q, true);
      for (const l of S.legs) {
        const a = Math.max(0, l.a - cam), b = Math.min(W, l.b - cam); if (a >= b) continue;
        for (let x = a; x < b; x += 2) {
          const wx = x + cam, y = Math.round(sea(S, l, wx)), w = Math.min(2, b - x), up = sea(S, l, wx + 4) < y - 0.6;
          R(x, y, w, H - y, "#2f8ee0"); R(x, y + 26, w, H, "#2474c8"); R(x, y + 5, w, 4, "#54b4f4"); R(x, y, w, 3, "#ffffff"); R(x, y + 3, w, 2, "#b8ecff");
          if (up && (wx >> 1) % 7 === 0) R(x, y + 8, w, 10, "#8ad4fa"); // 波の すじ
          if ((wx >> 2) % 13 === Math.floor(t * 5) % 13) R(x, y + 17, 2, 1, "#a8e0ff");
        }
      }
      for (const q of S.items) if (see(q) && q.st !== "gone") { if (q.type === "bui") bui(q, q.x - cam); else if (KIDS[q.type]) foe(q, q.x - cam); }
      for (const q of S.items) if (q.type === "rock" && see(q)) { const l = legAt(S, q.x); if (l) for (let k = -2; k < 3; k++) ell(q.x - cam + k * 7, sea(S, l, q.x + k * 7) + Math.sin(t * 6 + k) * 1.5, 5, 3, "#ffffff"); }
    }
    function front() { // ポポの 手前
      const L = env.L, S = L.surf;
      for (const q of S.items) if (q.type === "ring") ring(q, false);
      if (S.on && !S.air) { const x = env.player.x + env.player.w / 2 - L.cam; for (let k = 0; k < 4; k++) ell(x - 18 - k * 5, sea(S, S.leg, x + L.cam - 18 - k * 5) - 1 + Math.sin(S.t * 20 + k) * 1.5, 4 - k * 0.6, 3 - k * 0.5, "#ffffff"); }
      if (S.big && S.say > 0 && S.big.t > 0.7) fn.sayBubble(["おおなみ ザブーン", "ザブーン! のみこんじゃうぞ〜!"], Math.max(70, S.big.x - L.cam), 52);
    }
    function hud() {
      const S = env.L.surf, n = S.items.filter((q) => q.type === "ring" && q.got).length;
      for (let a = 0; a < 24; a++) R(W - 47 + Math.cos(a / 24 * 6.3) * 3, 38 + Math.sin(a / 24 * 6.3) * 5, 2, 2, "#ffd23a");
      A.drawText(ctx, n + "/" + S.rings, W - 12, 35, "#ffffff", { align: "right", outline: O });
      if (S.msg) fn.big("わっか ぜんぶ! 1UP!", "#ffe86a", 60);
      else if (S.big && S.big.late && S.say <= 0 && Math.floor(S.t * 4) % 2) fn.big("→ で にげろ!", "#ff6a6a", 60);
    }
    return { init, ride, update, draw, drawPopo, front, hud, camX, foe, bigWave, bui, board };
  }
  window.PopoSurf = { create };
})();
