// 5-5 クレインぐんの 大ゆそうき (湊の アイデア)
//   あやしい くもり空を とぶ 大きな 輸送機から、クレインぐんが たくさん おちてくる。前からは ロケットン (js/dogfight.js)
//   ボム (b): おりると すこし 歩いて、ピカピカ → ドカン! ばくはつは なかまも まきこむ
//   ゼロワン (z): パラシュートで ふわふわ おりて、ポポの ほうへ 歩く
//   パラグミ (p): 赤白の パラシュートで ゆらゆら おりてくる。パラシュートを ふむと やぶけて 落ちる。おりたら ふつうの グミ
//   ドクロボム (d): ドスンと おちて、ぴょんぴょん はねて くる。2 回 ふむ
// levels.js で b.yusou = { waves: [{ at, to, every, max, drops: "bzdp", say: ["…"] }] }
(() => {
  "use strict";
  function create(env) {
    const { ctx, W, H, A, Snd, TILE, fn } = env;
    const O = A.OUTLINE, PW = 236, PY = 26; // 輸送機の よこはば・高さ
    const HATCH = [66, 112, 158];
    const KIND = { b: { img: "bomb", w: 18, h: 24, hp: 1, score: 200 }, z: { img: "zeroone", w: 22, h: 25, hp: 1, score: 200 }, d: { img: "dokurobom", w: 22, h: 23, hp: 2, score: 500 }, p: { img: "paragumi", w: 20, h: 18, hp: 1, score: 100 } };
    const R = (g, x, y, w, h, c) => { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), w, h); };
    const ell = (g, x, y, rx, ry, c) => { g.fillStyle = c; for (let d = -Math.floor(ry); d <= ry; d++) { const q = Math.round(rx * Math.sqrt(Math.max(0, 1 - (d / (ry + 0.5)) ** 2))); g.fillRect(Math.round(x) - q, Math.round(y) + d, q * 2 + 1, 1); } };

    function init(lv) {
      env.L.yusou = lv.yusou ? { t: 0, waves: lv.yusou.waves.map((w) => ({ ...w, state: "wait", n: 0, cd: 0 })), cur: null, sx: -PW - 20, y: PY, open: 0, men: [], chutes: [], blasts: [], say: null } : null;
    }
    const floorAt = (x, y) => { const t = fn.tileAt(Math.floor(x / TILE), Math.floor(y / TILE)); return fn.isSolid(t) || t === A.T.CLOUD; };
    const solidAt = (x, y) => fn.isSolid(fn.tileAt(Math.floor(x / TILE), Math.floor(y / TILE)));
    function boom(D, m) { m.dead = true; D.blasts.push({ x: m.x + m.w / 2, y: m.y + m.h - 8, t: 0 }); Snd.play("explode"); }
    function poof(m) { m.dead = true; fn.addScore(KIND[m.k].score, m.x, m.y - 8); fn.puff(m.x + m.w / 2, m.y + m.h / 2, 7, "#ffffff"); fn.puff(m.x + m.w / 2, m.y + m.h / 2, 4, "#ffd23a"); Snd.play("kick"); }

    function loseChute(D, m, torn) { m.chute = false; D.chutes.push({ x: m.x + m.w / 2, y: m.y - 22, t: 0, torn, dir: m.sway < 0 ? -1 : 1 }); }
    function update(dt) {
      const L = env.L, D = L.yusou, p = env.player, cam = L.cam, px = p.x + p.w / 2, play = env.game.mode === "play";
      D.t += dt;
      if (L.shake > 0) L.shake -= dt;
      if (!D.cur && play) for (const w of D.waves) {
        if (w.state !== "wait" || px < w.at * TILE) continue;
        if (px > w.to * TILE) { w.state = "done"; continue; } // はたから やりなおした 時、前の 分は こない
        w.state = "on"; w.cd = 1.7; D.cur = w; D.sx = -PW - 20; D.say = w.say ? { lines: w.say, t: 0 } : null; Snd.play("kingRoar"); break;
      }
      const w = D.cur;
      if (w) {
        const over = px > w.to * TILE || !play;
        D.open += ((over ? 0 : 1) - D.open) * Math.min(1, dt * 3);
        if (over) { D.sx += 150 * dt; if (D.sx > W + 30) { w.state = "done"; D.cur = null; } }
        else D.sx += ((W - PW) / 2 + 34 + Math.sin(D.t * 0.7) * 44 - D.sx) * Math.min(1, dt * 2.2);
        w.cd -= dt;
        if (!over && w.cd <= 0) {
          if (D.men.length >= w.max) w.cd = 0.2;
          else {
            w.cd = w.every;
            const k = w.drops[w.n % w.drops.length], q = KIND[k], hs = HATCH.map((_, i) => cam + D.sx + HATCH[(w.n * 2 + 1 + i) % 3]), x = hs.find((h) => Math.abs(h - px - p.vx * ("zp".includes(k) ? 1.4 : 0.5)) > 44 && Math.abs(h - px) > 30) || hs[0]; w.n++; // ポポの ま上や、走っていく 先には おとさない
            D.men.push({ k, x: x - q.w / 2, y: D.y + 50, w: q.w, h: q.h, hp: q.hp, vx: 0, vy: 20, t: 0, air: true, st: "drop", inv: 0, dir: -1, sway: 0, x0: x - q.w / 2, chute: k === "p", away: x > px ? 1 : -1 });
            Snd.play("tane");
          }
        }
        if (D.say) { D.say.t += dt; if (D.say.t > 3.2) D.say = null; }
      }
      for (const m of D.men) {
        m.t += dt; m.inv = Math.max(0, m.inv - dt);
        const to = px < m.x + m.w / 2 ? -1 : 1;
        // おちる
        const chute = m.st === "drop" && (m.k === "z" || m.chute);
        if (m.chute) { m.sway = Math.sin(m.t * 2.4); m.x = m.x0 + (1 - Math.cos(m.t * 2.4)) * 14 * m.away; } // ゆらゆら
        m.vy = Math.min(m.chute ? 50 : chute ? 62 : m.k === "d" ? 330 : 210, m.vy + (chute ? 200 : 700) * dt);
        const by = m.y + m.h, ny = by + m.vy * dt; m.air = true;
        if (m.vy >= 0 && (floorAt(m.x + 4, ny) || floorAt(m.x + m.w - 4, ny)) && by <= Math.floor(ny / TILE) * TILE + 1) {
          m.y = Math.floor(ny / TILE) * TILE - m.h; m.vy = 0; m.air = false;
          if (m.chute) loseChute(D, m, false);
          if (m.st === "drop") { m.st = "walk"; m.t = 0; m.dir = to; m.vx = 0; fn.puff(m.x + m.w / 2, m.y + m.h, 3, "#ffffff"); if (m.k === "d") { L.shake = 0.15; Snd.play("kingLand"); } }
        } else m.y = ny - m.h;
        // 歩く
        if (m.st === "walk" && m.t > 0.35) {
          if (m.k === "z") m.vx = m.dir * 30;
          else if (m.k === "p") m.vx = m.dir * 32;
          else if (m.k === "b") { m.vx = m.dir * 24; if (m.t > 2) { m.st = "fuse"; m.t = 0; } }
          else if (!m.air) { m.vx = 0; if (m.t > 1) { m.t = 0.35; m.dir = to; m.vy = -250; m.vx = to * 62; } }
        } else if (m.st === "fuse") { m.vx = 0; if (m.t > 1.1) { boom(D, m); continue; } }
        const nx = m.x + m.vx * dt, side = m.vx > 0 ? nx + m.w : nx;
        if (m.vx && solidAt(side, m.y + m.h - 6)) { m.dir = -m.dir; m.vx = -m.vx; } else m.x = nx;
        if (m.x < cam - 70 || m.x > cam + W + 90 || m.y > H + 20) { m.dead = true; continue; }
        if (play && m.chute && p.vy > 0 && fn.overlap(p, { x: m.x - 4, y: m.y - 22, w: m.w + 8, h: 12 }) && p.y + p.h - (m.y - 22) < 17) { // パラシュートを ふむ → ビリッ!
          fn.stompBounce(); Snd.play("stomp"); loseChute(D, m, true); m.inv = 0.3; fn.addScore(100, m.x, m.y - 26); continue;
        }
        if (!play || !fn.overlap(p, { x: m.x + 3, y: m.y + 3, w: m.w - 6, h: m.h - 3 })) continue; // あたりは すこし 小さめ
        if (p.star > 0) poof(m);
        else if (p.vy > 0 && p.y + p.h - m.y < 17) {
          fn.stompBounce(); Snd.play("stomp");
          if (--m.hp <= 0) poof(m); else { m.inv = 0.5; m.t = 0; m.vx = 0; if (m.vy < 0) m.vy = 0; }
        } else if (m.inv <= 0) fn.hurt();
      }
      for (const c of D.chutes) { c.t += dt; c.x += c.dir * 30 * dt; c.y += (c.torn ? 50 : -34) * dt; }
      D.chutes = D.chutes.filter((c) => c.t < 1.5);
      for (const b of D.blasts) {
        b.t += dt;
        if (b.t > 0.2) continue;
        const box = { x: b.x - 17, y: b.y - 16, w: 34, h: 28 };
        if (play && fn.overlap(p, box)) fn.hurt();
        for (const m of D.men) if (!m.dead && b.t > 0.08 && fn.overlap(m, box)) { if (m.k === "b") boom(D, m); else poof(m); }
      }
      D.men = D.men.filter((m) => !m.dead); D.blasts = D.blasts.filter((b) => b.t < 0.42);
    }

    // ---------------------------------------------------------------- 絵
    let body = null;
    function planeImg() { // 右むきの 大ゆそうき
      if (body) return body;
      const c = document.createElement("canvas"); c.width = PW; c.height = 74; const g = c.getContext("2d");
      // しっぽ
      for (let y = 0; y < 34; y++) { const x = 6 + y * 0.55, w = 30 + y * 0.5; R(g, x, y, w, 1, O); if (y > 0) R(g, x + 1, y, w - 2, 1, y < 8 ? "#c83a4a" : "#5a5474"); }
      R(g, 0, 9, 46, 5, O); R(g, 1, 10, 44, 3, "#7a7498");
      // どうたい
      const top = (x) => 20 + (x < 40 ? (40 - x) * 0.12 : x > 190 ? ((x - 190) / 44) ** 2 * 20 : 0), bot = (x) => 58 - (x < 60 ? (60 - x) * 0.42 : x > 200 ? ((x - 200) / 34) ** 2 * 13 : 0);
      for (let x = 10; x < 234; x++) { const a = Math.round(top(x)), b = Math.round(bot(x)); R(g, x, a - 1, 1, b - a + 2, O); if (x < 11 || x > 232) continue; R(g, x, a, 1, b - a, "#5a5474"); R(g, x, a, 1, 4, "#8a84a8"); R(g, x, b - 9, 1, 9, "#3c3854"); }
      for (let x = 30; x < 200; x += 22) for (let y = 26; y < 50; y += 5) R(g, x, y, 1, 2, "#46425e"); // つぎめ
      R(g, 20, 47, 206, 2, "#c83a4a");
      for (let k = 0; k < 6; k++) { R(g, 126 + k * 10, 30, 6, 6, O); R(g, 127 + k * 10, 31, 4, 4, "#ffd86a"); }
      // こわい 目の そうじゅうせき
      for (const x of [196, 212]) { R(g, x, 27, 13, 11, O); R(g, x + 1, 28, 11, 9, "#ffe14a"); R(g, x + 6, 31, 4, 6, "#c8202a"); for (let k = 0; k < 12; k++) R(g, x + k, x < 200 ? 26 + k * 0.45 : 31 - k * 0.45, 1, 3, O); }
      for (let k = 0; k < 7; k++) { R(g, 200 + k * 4, 43, 4, 2, O); R(g, 201 + k * 4, 45, 2, 2, "#ffffff"); } // きば
      // もじ
      const t = document.createElement("canvas"); t.width = 34; t.height = 12; fn.krain(t.getContext("2d"), 1, 2);
      g.imageSmoothingEnabled = false; g.drawImage(t, 48, 23, 68, 24);
      return (body = c);
    }
    function drawPlane(D) {
      const x = Math.round(D.sx), y = Math.round(D.y + Math.sin(D.t * 1.5) * 2), f = env.game.frame;
      if (x < -PW || x > W + 10) return;
      ctx.drawImage(planeImg(), x, y);
      for (const h of HATCH) { const o = Math.round(D.open * 9); R(ctx, x + h - 15, y + 55, 30, 5, O); if (o > 1) { R(ctx, x + h - 13, y + 55, 26, 3, Math.floor(f / 10) % 2 ? "#ff5a3a" : "#8a1a2a"); R(ctx, x + h - 16, y + 58, 3, o, "#7a7498"); R(ctx, x + h + 13, y + 58, 3, o, "#7a7498"); } }
      // つばさと エンジン
      for (let k = 0; k < 9; k++) { R(ctx, x + 74 + k * 3, y + 50 - k, 86 - k * 5, 1, O); if (k < 8) R(ctx, x + 76 + k * 3, y + 50 - k, 82 - k * 5, 1, "#9a94b8"); }
      for (const e of [92, 134]) { ell(ctx, x + e, y + 50, 13, 6, O); ell(ctx, x + e, y + 50, 12, 5, "#6a6488"); R(ctx, x + e + 12, y + 47, 4, 6, O); const q = [13, 8, 3, 9][Math.floor(f / 2) % 4]; ctx.globalAlpha = 0.8; R(ctx, x + e + 15, y + 50 - q, 2, q * 2, "#e0e4f0"); ctx.globalAlpha = 1; }
    }
    // パラグミの 絵: 上 (0〜12) が パラシュート、下 (19〜) が グミ
    function drawChute(x, y, a, torn) {
      const im = window.PopoChars.img("paragumi", 0);
      ctx.save(); ctx.translate(Math.round(x), Math.round(y)); ctx.rotate(a); ctx.imageSmoothingEnabled = false;
      if (torn) { ctx.drawImage(im, 0, 0, 14, 12, -18, 0, 14, 12); ctx.drawImage(im, 15, 0, 14, 12, 4, 0, 14, 12); } else ctx.drawImage(im, 0, 0, 29, 12, -15, 0, 29, 12);
      ctx.restore();
    }
    // chute: true = ひらいている、1 より 小さい 数 = しぼんで バタバタ、false = なし
    function drawParagumi(x, foot, chute, a, step) {
      const im = window.PopoChars.img("paragumi", 0), X = Math.round(x), Y = Math.round(foot);
      if (chute) {
        ctx.save(); ctx.translate(X, Y - 40); ctx.rotate(a * 0.16); ctx.imageSmoothingEnabled = false; const w = chute === true ? 1 : chute, q = Math.round(29 * w);
        if (w === 1) ctx.drawImage(im, -15, 0); else { ctx.drawImage(im, 0, 0, 29, 12, -Math.round(q / 2), -2, q, 14); ctx.drawImage(im, 0, 19, 29, 21, -15, 19, 29, 21); }
        for (let d = 0; d < 9; d++) { R(ctx, (-12 + d) * w, 12 + d, 1, 1, O); R(ctx, (11 - d) * w, 12 + d, 1, 1, O); }
        ctx.restore();
      } else { const q = step ? 2 : 0; ctx.drawImage(im, 0, 19, 29, 21, X - 15 - q / 2, Y - 21 + q, 29 + q, 21 - q); }
    }
    function draw() {
      const D = env.L.yusou, cam = env.L.cam, f = env.game.frame;
      for (const c of D.chutes) if (c.t < 1 || f % 4 < 2) drawChute(c.x - cam, c.y, c.dir * c.t * 0.5, c.torn);
      for (const m of D.men) {
        const x = Math.round(m.x + m.w / 2 - cam);
        if (m.st === "drop") { // おちる ところの かげ
          for (let y = Math.floor((m.y + m.h) / TILE); y < 14; y++) if (floorAt(m.x + m.w / 2, y * TILE + 2)) { if (f % 8 < 5) { R(ctx, x - 11, y * TILE - 1, 22, 2, "#ff5a3a"); } break; }
          if (m.k === "z") { // パラシュート
            const yy = Math.round(m.y - 24), qs = [...Array(13).keys()].map((d) => Math.round(19 * Math.sqrt(1 - ((12 - d) / 13) ** 2))); qs.forEach((q, d) => R(ctx, x - q - 1, yy + d - 1, q * 2 + 3, 3, O)); for (let d = 0; d < 13; d++) { const q = qs[d]; R(ctx, x - q, yy + d, q * 2 + 1, 1, "#f0f0f8"); R(ctx, x - Math.round(q / 2.6), yy + d, Math.round(q / 1.3), 1, "#c83a4a"); }
            for (let d = 0; d < 11; d++) { R(ctx, x - 17 + d, yy + 13 + d, 1, 1, O); R(ctx, x + 17 - d, yy + 13 + d, 1, 1, O); }
          }
        }
        if (m.k === "p") { if (m.inv <= 0 || f % 4 < 2) drawParagumi(x, m.y + m.h, m.chute, m.sway, !m.air && Math.floor(m.t * 6) % 2); continue; }
        const im = window.PopoChars.img(KIND[m.k].img, m.vx && !m.air ? Math.floor(m.t * 7) % 2 : 0, m.dir > 0 && m.st !== "drop");
        const y = Math.round(m.y + m.h - im.height);
        if (m.inv > 0 && f % 4 < 2) continue;
        ctx.drawImage(im, x - Math.round(im.width / 2), y);
        if (m.st === "fuse" && Math.floor(m.t * 12) % 2) { ctx.globalAlpha = 0.55; ell(ctx, x, m.y + 12, 12, 11, "#ff3a2a"); ctx.globalAlpha = 1; }
      }
      drawPlane(D);
      for (const b of D.blasts) { const r = 8 + b.t * 40, x = b.x - cam; if (b.t > 0.3 && f % 4 < 2) continue; ell(ctx, x, b.y, r, r, "#ff8a2a"); ell(ctx, x, b.y, r * 0.7, r * 0.7, "#ffe14a"); ell(ctx, x, b.y, r * 0.35, r * 0.35, "#ffffff"); }
      if (D.say && D.say.t > 0.9) fn.sayBubble(D.say.lines, Math.min(W - 80, D.sx + 190), 98);
    }
    // あやしい くもり空
    function back(cam = env.L.cam, t = env.L.yusou.t) { // ムービーでも つかう
      const g = ctx.createLinearGradient(0, 0, 0, H);
      g.addColorStop(0, "#2a2440"); g.addColorStop(0.5, "#5a5270"); g.addColorStop(1, "#8a8a80");
      ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
      const glow = Math.max(0, Math.sin(t * 0.9) * Math.sin(t * 2.3) - 0.45); // 雲の むこうが ぼんやり 光る
      ell(ctx, 250 - cam * 0.03, 60, 70, 34, `rgba(210,220,140,${(0.1 + glow * 0.5).toFixed(3)})`);
      for (const [n, sp, y0, r, c, c2] of [[8, 0.12, 40, 34, "#4a4462", "#575070"], [8, 0.25, 104, 30, "#5e5870", "#6c667e"], [8, 0.4, 196, 34, "#74707e", "#84808a"], [9, 0.2, -6, 32, "#1e1a30", "#2c2642"]]) {
        const gap = 62, len = gap * n;
        for (let i = 0; i < n; i++) { const x = ((i * gap - cam * sp - t * 6 * (1 + sp)) % len + len) % len - 50, y = y0 + (i * 37 % 17) - 8; ell(ctx, x, y, r * 1.5, r * 0.6, c); ell(ctx, x - 8, y - 7, r, r * 0.4, c2); }
      }
    }
    return { drawParagumi, init, update, draw, back, planeImg, drawPlane, drawParagumi };
  }
  window.PopoYusou = { create };
})();
