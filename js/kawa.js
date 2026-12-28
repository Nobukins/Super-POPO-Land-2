// 6-2 ワニカーの 川くだり
//   丸太 (log): のると 川を ながれていく。ジャンプしても 丸太から おいていかれない
//   はらぺこワニカー (むらさき。湊の ワニカーの やせいの なかま): 水が ブクブク + 「!」 → ザバーン! と とび出す。上から ふめる
//   おおワニカー: さいごの 川で うしろから おいかけてくる。目が 光ったら 丸太の 前 (右) へ にげる
//   大きな 滝を まっさかさま → いつもの ワニカー (なかま) が せなかで うけとめてくれる
// levels.js で b.kawa = { logs: [{ x0, x1, speed, wani: [{ at, slot }], chase, fall }], falls: { x, y1 }, beams: [{ x, y }] } (マス。slot は 0〜1 = 丸太の どこ)
(() => {
  "use strict";
  function create(env) {
    const { ctx, W, H, A, Snd, TILE, fn } = env;
    const O = A.OUTLINE, LW = 104, WATER = 12 * TILE;
    const R = (x, y, w, h, c, g = ctx) => { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), w, h); };
    const ell = (x, y, rx, ry, c) => { ctx.fillStyle = c; for (let d = -Math.floor(ry); d <= ry; d++) { const q = Math.round(rx * Math.sqrt(Math.max(0, 1 - (d / (ry + 0.5)) ** 2))); ctx.fillRect(Math.round(x) - q, Math.round(y) + d, q * 2 + 1, 1); } };

    function init(lv) {
      const K = lv.kawa, L = env.L;
      L.kawa = null;
      if (!K) return;
      L.kawa = { t: 0, falls: K.falls, beams: K.beams || [], wanis: [], big: null, say: 0, bang: 0, logs: K.logs.map((q) => {
        const lf = { x: q.x0 * TILE, y: WATER, x0: q.x0 * TILE, y0: WATER, w: LW, h: 8, axis: "log", range: 1, speed: 1, t: 0, dx: 0, dy: 0, art: null, end: q.x1 * TILE - LW, v: 0, max: q.speed, plan: (q.wani || []).map((w) => ({ ...w })), chase: !!q.chase, fall: !!q.fall, state: "wait", vy: 0, skin: "log" };
        L.lifts.push(lf); return lf;
      }) };
    }
    function splash(x, y, n, up) {
      for (let k = 0; k < n; k++) env.L.particles.push({ x: x + (Math.random() - 0.5) * 34, y, vx: (Math.random() - 0.5) * 130, vy: -up * (0.4 + Math.random() * 0.7), g: 520, t: 0, life: 0.8, color: ["#ffffff", "#a8ecf4", "#5ac8e0"][k % 3], size: 2 + (k % 2) });
    }

    // ---------------------------------------------------------------- うごき
    function update(dt) {
      const L = env.L, S = L.kawa, p = env.player;
      if (!S) return;
      S.t += dt; S.say = Math.max(0, S.say - dt); S.bang = Math.max(0, S.bang - dt);
      for (const lf of S.logs) moveLog(S, lf, p, dt);
      for (const w of S.wanis) moveWani(w, p, dt);
      S.wanis = S.wanis.filter((w) => !w.gone);
      if (S.big) moveBig(S.big, p, dt);
    }
    function moveLog(S, lf, p, dt) {
      const L = env.L, on = p.onLift === lf;
      if (on) p.raft = lf; else if (p.raft === lf && p.onGround) p.raft = null;
      const with_ = p.raft === lf; // のっているか、のっていて ジャンプちゅう
      if (lf.state === "wait" && on) { lf.state = "go"; Snd.play("splash"); splash(lf.x + 8, WATER + 4, 8, 90); }
      if (lf.state === "go") {
        const ahead = p.x + 9 > lf.x + lf.w / 2 && p.x < lf.x + lf.w + 90; // えだの 上などに いる ときは ポポの 下まで 来て まつ
        const want = with_ ? lf.max : ahead ? 105 : 0;
        lf.v += (want - lf.v) * Math.min(1, dt * 2.5);
        const end = lf.fall ? S.falls.x * TILE + 12 : lf.end;
        const step = Math.min(lf.v * dt, end - lf.x0);
        lf.x0 += step;
        lf.y0 = with_ ? WATER - 2 + Math.round(Math.sin(S.t * 4) * 0.9) : WATER;
        if (with_ && !p.onGround && !fn.overlapsSolid(p.x + step, p.y, p.w, p.h)) p.x += step;
        for (const w of lf.plan) if (!w.done && lf.x0 + lf.w >= w.at * TILE) { w.done = true; S.wanis.push({ log: lf, off: w.slot * lf.w, t: 0, state: "bub", y: WATER + 50, vy: 0 }); Snd.play("awa"); }
        if (lf.chase && !S.big && lf.x0 > lf.home0 + 60) { S.big = { log: lf, state: "come", t: 0, nose: lf.x0 - 150, open: 0 }; Snd.play("kingRoar"); L.shake = 0.5; }
        if (lf.x0 >= end - 0.5) {
          if (lf.fall) { if (with_) { lf.state = "fall"; lf.vy = 20; Snd.play("wind"); if (S.big) { S.big.state = "stop"; S.big.t = 0; } } } else { lf.state = "end"; lf.y0 = WATER; Snd.play("bump"); }
        }
      } else if (lf.state === "fall") { // 滝を まっさかさま!
        lf.vy = Math.min(285, lf.vy + 420 * dt);
        lf.y0 += lf.vy * dt;
        lf.x0 += (S.falls.x * TILE + 30 - lf.x0) * Math.min(1, dt * 2);
        if (Math.random() < 0.7) L.particles.push({ x: lf.x + Math.random() * lf.w, y: lf.y + 10, vx: (Math.random() - 0.5) * 60, vy: 60, g: 0, t: 0, life: 0.5, color: "#e8fcff", size: 2 });
        const bottom = S.falls.y1 * TILE - 20;
        if (lf.y0 >= bottom) { // ザッバーン! 丸太は ばらばら、ワニカーが うけとめる
          const c = Math.max(S.falls.x * TILE + 40, Math.min(S.falls.x * TILE + 110, p.x + 9));
          Object.assign(lf, { skin: "wani", state: "carry", w: 56, x0: c - 28, x: c - 28, y0: bottom, y: bottom, v: 0, t2: 0 });
          if (!p.onGround || p.onLift === lf) { p.x = c - 9; p.y = bottom - p.h; p.vy = 0; p.vx = 0; p.onLift = lf; p.onGround = true; p.raft = lf; }
          S.say = 3; S.bang = 0.9; L.shake = 0.6; Snd.play("explode"); Snd.play("splash");
          for (let k = 0; k < 5; k++) splash(c - 60 + k * 30, S.falls.y1 * TILE, 12, 330);
          for (let k = 0; k < 10; k++) L.particles.push({ x: c, y: bottom, vx: (Math.random() - 0.5) * 260, vy: -150 - Math.random() * 200, g: 600, t: 0, life: 1, color: k % 2 ? "#a8683a" : "#e8b878", size: 4 });
        }
      } else if (lf.state === "carry") {
        lf.t2 += dt;
        if (lf.t2 > 1) {
          lf.v += ((with_ ? 85 : 0) - lf.v) * Math.min(1, dt * 2.5);
          const step = Math.min(lf.v * dt, lf.end + LW - lf.w - lf.x0);
          lf.x0 += step;
          if (with_ && !p.onGround && !fn.overlapsSolid(p.x + step, p.y, p.w, p.h)) p.x += step;
        }
      }
      if (lf.home0 === undefined) lf.home0 = lf.x0;
    }
    const hit = (p, x, y, w, h) => p.x < x + w && p.x + p.w > x && p.y < y + h && p.y + p.h > y;
    function moveWani(w, p, dt) { // 丸太と いっしょに すすみながら とび出す
      w.t += dt;
      w.x = w.log.x + w.off;
      if (w.state === "bub") {
        if (w.log.state !== "go") { w.gone = true; return; }
        if (w.t > 1.15) { w.state = "up"; w.t = 0; w.vy = -430; w.y = WATER + 24; Snd.play("splash"); splash(w.x, WATER + 2, 16, 220); }
      } else if (w.state === "up") {
        w.vy += 720 * dt; w.y += w.vy * dt; // y = 鼻の 先
        if (w.vy > 0 && !w.snap) { w.snap = true; Snd.play("bump"); } // パクッ
        if (w.y > WATER + 24 && w.vy > 0) { w.gone = true; Snd.play("splash"); splash(w.x, WATER + 2, 10, 140); return; }
        if (env.game.mode !== "play" || !hit(p, w.x - 9, w.y + 4, 18, Math.max(0, Math.min(40, WATER - w.y)))) return;
        if (p.star > 0 || (p.vy > 40 && p.y + p.h < w.y + 16)) {
          w.state = "ko"; w.t = 0; w.vy = -120; fn.addScore(1000, w.x, w.y - 8); Snd.play("stomp");
          for (let k = 0; k < 6; k++) fn.puff(w.x, w.y + 6, 1, "#ffd23a");
          if (p.star <= 0) fn.stompBounce();
        } else fn.hurt(false);
      } else { w.vy += 800 * dt; w.y += w.vy * dt; if (w.y > WATER + 40) { w.gone = true; splash(w.x, WATER + 2, 10, 140); } }
    }
    function moveBig(b, p, dt) { // nose = 鼻の 先の x
      const lf = b.log, L = env.L, rest = lf.x - 12, was = b.state;
      b.t += dt;
      const go = (s) => { b.state = s; b.t = 0; };
      if (b.state === "stop") { b.nose += (env.L.kawa.falls.x * TILE - 14 - b.nose) * Math.min(1, dt * 5); b.open = Math.max(0, b.open - dt * 3); return; }
      if (lf.state !== "go") return;
      if (b.state === "come") { b.nose += (rest - b.nose) * Math.min(1, dt * 2.2); if (b.t > 2) go("swim"); }
      else if (b.state === "swim") { b.nose = rest + Math.sin(b.t * 3) * 3; b.open = Math.max(0, b.open - dt * 4); if (b.t > 1.7) { go("warn"); Snd.play("tick"); } }
      else if (b.state === "warn") { b.nose = rest - Math.min(16, b.t * 30) + Math.sin(b.t * 60); b.open = Math.min(1, b.t * 2); if (b.t > 1.0) { go("bite"); Snd.play("kingJump"); } }
      else if (b.state === "bite") { b.nose = rest - 16 + Math.min(1, b.t / 0.16) * 62; if (b.t > 0.2) { b.open = 0; if (!b.snap) { b.snap = true; Snd.play("kingLand"); L.shake = 0.2; } } if (b.t > 0.5) { go("back"); b.snap = false; } }
      else if (b.state === "back") { b.nose = rest + 46 * Math.max(0, 1 - b.t / 0.4); if (b.t > 0.4) go("swim"); }
      if (was !== "come" && env.game.mode === "play" && p.raft === lf && hit(p, b.nose - 110, WATER - 62, 104, 70)) fn.hurt(false);
    }

    // ---------------------------------------------------------------- 絵
    const cache = new Map();
    function waniImg(wild, open) { // 左むき。open = 口の あき (ドット)
      const key = wild + "|" + open;
      if (cache.has(key)) return cache.get(key);
      const src = window.PopoChars.img("wanicar", 0, false), c = document.createElement("canvas");
      c.width = 42; c.height = 27 + 9;
      const g = c.getContext("2d");
      g.drawImage(src, 0, 9);
      if (open > 0) { // 上あごを もちあげる
        g.clearRect(0, 0, 19, 9 + 12);
        R(1, 9 + 12 - open, 17, open + 1, O, g); R(2, 9 + 12 - open, 16, open + 1, "#c82a4a", g); R(7, 9 + 11, 10, 2, "#ff7a9a", g);
        g.drawImage(src, 0, 0, 19, 13, 0, 9 - open, 19, 13);
        for (let k = 0; k < 4; k++) R(3 + k * 4, 9 + 13 - open, 2, 2, "#ffffff", g);
        for (let k = 0; k < 4; k++) R(2 + k * 4, 9 + 11, 2, 2, "#ffffff", g);
      }
      if (wild) { // みどり → むらさき
        const d = g.getImageData(0, 0, c.width, c.height), a = d.data;
        for (let i = 0; i < a.length; i += 4) if (a[i + 3] && a[i + 1] > a[i] + 20 && a[i + 1] > a[i + 2] + 20) { const v = a[i + 1]; a[i] = v * 0.72; a[i + 1] = v * 0.42; a[i + 2] = Math.min(255, v * 1.12); }
        g.putImageData(d, 0, 0);
      }
      cache.set(key, c); return c;
    }
    function drawWaniUp(x, y, open, flip) { // 鼻を 上に むけて とび出す
      ctx.save();
      ctx.beginPath(); ctx.rect(0, -500, W, 500 + WATER + 8); ctx.clip();
      ctx.translate(Math.round(x), Math.round(y)); if (flip) ctx.scale(1, -1);
      ctx.rotate(Math.PI / 2); ctx.drawImage(waniImg(true, open), 0, -20);
      ctx.restore();
    }
    function drawFar() { // 滝 (タイルの うしろ)
      const S = env.L.kawa; if (!S || !S.falls) return;
      const x = Math.round(S.falls.x * TILE - env.L.cam), t = S.t, y1 = S.falls.y1 * TILE;
      if (x > W + 20 || x < -200) return;
      const w = 156;
      R(x, WATER + 6, w, y1 - WATER, "#2a98b8"); R(x + 4, WATER + 3, w - 8, y1 - WATER, "#5ac8e0");
      for (let k = 0; k < 120; k++) { const h = 12 + (k * 7) % 26, y = WATER + 4 + (t * (240 + (k % 5) * 24) + k * 53) % (y1 - WATER - h); R(x + 5 + (k * 37) % (w - 12), y, k % 4 ? 2 : 4, h, k % 3 ? "#a8ecf4" : "#e8fcff"); }
      R(x - 2, WATER + 1, w + 2, 4, "#e8fcff"); 
      ctx.globalAlpha = 0.5; ["#ff6a7a", "#ffb05a", "#fff07a", "#7ae08a", "#6ab8ff", "#b08af0"].forEach((c, k) => { for (let a = 0; a < 1; a += 0.004) R(x + 190 - Math.cos(a * Math.PI) * (110 - k * 4), y1 + 10 - Math.sin(a * Math.PI) * (110 - k * 4), 4, 4, c); }); ctx.globalAlpha = 1;
    }
    function mist(x, y, t) { for (let k = 0; k < 12; k++) { ctx.globalAlpha = 0.75; ell(x + k * 14, y + Math.sin(t * 5 + k * 1.7) * 3, 11 + (k % 3) * 2, 6, k % 2 ? "#ffffff" : "#d8f8ff"); } ctx.globalAlpha = 1; }
    function bubbles(x, t, n) { for (let k = 0; k < n; k++) { const q = (t * 1.8 + k * 0.29) % 1, r = 1 + q * 3; ell(x + Math.sin(k * 5.1) * 12, WATER + 8 - q * 8, r + 1, r, "#2a98b8"); ell(x + Math.sin(k * 5.1) * 12, WATER + 8 - q * 8, r, r - 0.5, "#e8fcff"); } }
    function draw() { // 丸太と おおワニカー (ポポの うしろ)
      const L = env.L, S = L.kawa; if (!S) return;
      const t = S.t;
      for (const q of S.beams) { // ひくい えだを つるす ツル
        const x = q.x * TILE - L.cam; if (x < -40 || x > W + 10) continue;
        for (const d of [5, 24]) for (let y = 16; y < q.y * TILE; y += 3) { R(x + d + Math.sin(y / 14) * 1.5 - 1, y, 4, 3, O); R(x + d + Math.sin(y / 14) * 1.5, y, 2, 3, y % 4 ? "#3a9a3e" : "#8ae06a"); }
      }
      if (S.big) drawBig(S.big, t);
      for (const lf of S.logs) {
        const x = Math.round(lf.x - L.cam), y = Math.round(lf.y);
        if (x < -120 || x > W + 20) continue;
        if (lf.skin === "wani") { // なかまの ワニカー
          const im = waniImg(false, S.say > 0 && Math.floor(t * 6) % 2 ? 3 : 0);
          ctx.save(); ctx.translate(x + 28, y - 27); ctx.scale(-1.5, 1.5); ctx.drawImage(im, -21, 0); ctx.restore();
          for (let k = 0; k < 6; k++) ell(x - 4 + k * 13, y + 21 + Math.sin(t * 6 + k), 8, 2, "#c8f4fa");
          continue;
        }
        R(x, y - 1, lf.w, 15, O); R(x + 1, y, lf.w - 2, 13, "#a8683a"); R(x + 1, y, lf.w - 2, 3, "#d89a5a"); R(x + 1, y + 10, lf.w - 2, 3, "#7a4426");
        for (let k = 0; k < 6; k++) R(x + 14 + k * 14, y + 4 + (k % 2) * 3, 8, 1, "#7a4426");
        ell(x + lf.w - 3, y + 6, 4, 7, O); ell(x + lf.w - 3, y + 6, 3, 6, "#f0cc90"); ell(x + lf.w - 3, y + 6, 1, 3, "#b87a44");
        R(x + 18, y - 5, 6, 5, O); R(x + 19, y - 4, 4, 4, "#5ac858"); // はっぱ
        if (lf.state !== "fall") for (let k = 0; k < 8; k++) ell(x + 5 + k * 13.5, y + 12 + Math.sin(t * 6 + k), 8, 2, k % 2 ? "#5ac8e0" : "#c8f4fa");
      }
    }
    function drawBig(b, t) {
      const im = waniImg(true, Math.round(b.open * 8)), s = 3, x = Math.round(b.nose - env.L.cam), y = WATER - 60 + Math.round(Math.sin(t * 3) * 2);
      if (x < -20) return;
      const warn = b.state === "warn" && Math.floor(b.t * 12) % 2;
      ctx.save(); ctx.beginPath(); ctx.rect(0, -100, W, 100 + WATER + 5); ctx.clip();
      ctx.translate(x, y - 27 + 10); ctx.scale(-s, s); ctx.drawImage(im, 0, 0); ctx.restore();
      const ey = y - 17 + 27 - Math.round(b.open * 8) * 3 + 2; // おこった まゆ毛
      for (let k = 0; k < 9; k++) R(x - 52 + k * 3, ey + k * 0.9 + 1, 4, 4, O);
      if (warn) { ell(x - 37, ey + 9, 6, 6, "#ff3a3a"); ell(x - 38, ey + 8, 2, 2, "#ffffff"); }
      if (b.state === "warn") A.drawText(ctx, "!!", x - 20, y - 34, "#ff5a5a", { align: "center", outline: O });
      for (let k = 0; k < 9; k++) ell(x - 116 + k * 14, WATER + 5 + Math.sin(t * 7 + k) * 2, 9, 3, "#e8fcff");
      if (b.state === "stop" && b.t < 4) fn.sayBubble(["おおワニカー", "た、滝だワニー!!"], x - 50, y - 26);
    }
    function drawFront() { // とび出す ワニカーと 水しぶき (ポポの 手前)
      const L = env.L, S = L.kawa; if (!S) return;
      const t = S.t;
      for (const w of S.wanis) {
        const x = w.log.x + w.off - L.cam;
        if (w.state === "bub") { bubbles(x, t, 7); if (Math.floor(w.t * 9) % 2 === 0) A.drawText(ctx, "!", x, WATER - 52, "#ff5a5a", { align: "center", outline: O }); }
        else if (w.state === "up") drawWaniUp(x, w.y, w.vy < 0 ? 5 + (Math.floor(t * 14) % 2) * 2 : 0, false);
        else drawWaniUp(x, w.y + 40, 0, true);
      }
      if (S.falls) {
        const x = S.falls.x * TILE - L.cam;
        if (x < W + 20 && x > -220) { mist(x - 4, S.falls.y1 * TILE + 4, t); if (S.bang > 0) for (let k = 0; k < 9; k++) { const h = Math.sin(S.bang / 0.9 * Math.PI) * (60 + (k * 31) % 50); R(x + k * 18, S.falls.y1 * TILE - h, 12, h + 6, k % 2 ? "#ffffff" : "#a8ecf4"); } }
        const c = S.logs.find((q) => q.skin === "wani");
        if (c && S.say > 0 && S.say < 2.3) fn.sayBubble(["ワニカー", "ポポ、たすけに 来たワニ!"], c.x + 28 - L.cam, c.y - 44);
      }
    }
    return { init, update, draw, drawFar, drawFront, waniImg };
  }
  window.PopoKawa = { create };
})();
