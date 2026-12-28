// ワールド 6 ポポジャングルの しくみ
//   ツタ (vine): 空中で さわると つかまる。ブランコみたいに ゆれて、A で ビューン! と とぶ。↑↓ で のぼりおり。↓ + A で そっと おりる
//     levels.js で b.vine(x, len)。x = えだの ばしょ、len = ながさ (マス)。b.vine(x, len, true) = ゆれない のぼる ツタ
//   はっぱ (leaf): 川に うかぶ 大きな はっぱ。のると ゆっくり しずむ。b.leaf(x, y, w)
//   ジェットカラ (湊の キャラ): ポポを 見つけると ブルブル… → ジェットで つっこんでくる。
//     ふむと カラが ポポの むいている 方へ ジェットで とんでいき、てきも レンガも どかーん!
(() => {
  "use strict";
  function create(env) {
    const { ctx, W, H, A, Input, Snd, TILE, T, fn } = env;
    const O = A.OUTLINE, TOP = 20, SWING = 0.95, REST = 0.09, RATE = 2.1;
    const R = (x, y, w, h, c) => { ctx.fillStyle = c; ctx.fillRect(Math.round(x), Math.round(y), w, h); };
    const ell = (x, y, rx, ry, c) => { ctx.fillStyle = c; for (let d = -Math.floor(ry); d <= ry; d++) { const q = Math.round(rx * Math.sqrt(Math.max(0, 1 - (d / (ry + 0.5)) ** 2))); ctx.fillRect(Math.round(x) - q, Math.round(y) + d, q * 2 + 1, 1); } };
    const angle = (v) => v.amp * Math.sin(v.ph);
    const at = (v, s) => [v.x + Math.sin(angle(v)) * s, TOP + Math.cos(angle(v)) * s]; // えだから s の ところ

    function init(lv) {
      env.L.faces = lv.faces || [];
      env.L.vines = (lv.vines || []).map((v, i) => ({ x: v.x * TILE + 8, len: v.len * TILE, still: v.still, amp: v.still ? 0 : REST, ph: i * 1.3, cd: 0, shake: 0 }));
    }

    // ---------------------------------------------------------------- ツタに つかまる (updatePlayer の はじめに よぶ)。true = つかまっている
    function hang(dt) {
      const L = env.L, p = env.player;
      for (const v of L.vines) {
        const on = p.vine === v;
        v.cd = Math.max(0, v.cd - dt); v.shake = Math.max(0, v.shake - dt);
        v.amp += ((v.still ? 0 : on ? SWING : REST) - v.amp) * Math.min(1, dt * (on ? 2.6 : 0.7));
        v.ph += RATE * dt;
      }
      if (!p.vine) {
        if (p.onGround || p.crouch || Input.held("down")) return false;
        for (const v of L.vines) {
          if (v.cd > 0 || Math.abs(v.x - p.x) > 200) continue;
          const a = angle(v), hx = p.x + p.w / 2 - v.x, hy = p.y + 1 - TOP;
          const s = hx * Math.sin(a) + hy * Math.cos(a), off = hx * Math.cos(a) - hy * Math.sin(a);
          if (s < 24 || s > v.len + 16 || Math.abs(off) > 19) continue;
          p.vine = v; p.vineS = Math.min(s, v.len - 2); p.jumping = false; p.onLift = null; p.buffer = 0; p.combo = 0;
          // いきおいの ある 方へ ゆれはじめる
          if (!v.still && Math.sign(Math.cos(v.ph)) !== (Math.sign(p.vx) || 1)) v.ph = Math.PI - v.ph;
          v.shake = 0.3; Snd.play("wallkick");
          for (let k = 0; k < 4; k++) fn.puff(p.x + p.w / 2, p.y + 4, 1, k % 2 ? "#6ad860" : "#2e8a4a");
          break;
        }
        if (!p.vine) return false;
      }
      const v = p.vine, up = Input.held("up"), down = Input.held("down");
      const dir = (Input.held("right") ? 1 : 0) - (Input.held("left") ? 1 : 0);
      if (dir) p.facing = dir;
      if (up) p.vineS -= 62 * dt; else if (down) p.vineS += 80 * dt; else if (!v.still) p.vineS += 45 * dt; // ゆれる ツタは じわじわ 下へ (よく とべる)
      p.vineS = Math.max(22, Math.min(v.len - 2, p.vineS));
      const [x, y] = at(v, p.vineS), nx = x - p.w / 2, ny = y - 1;
      const spin = v.amp * Math.cos(v.ph) * RATE * p.vineS; // いまの はやさ
      p.onGround = false; p.coyote = 0; p.animT += dt;
      const drop = () => { p.vine = null; v.cd = 0.5; };
      if (fn.overlapsSolid(nx, ny, p.w, p.h)) {
        if (v.still && up) p.vineS += 62 * dt; else { drop(); p.vx = 0; p.vy = 0; return false; }
      } else { p.x = nx; p.y = ny; }
      p.vx = spin * Math.cos(angle(v)); p.vy = 0;
      if (Input.pressed("jump")) {
        drop();
        if (down) { p.vx *= 0.3; p.vy = 0; } else {
          p.vx = p.vx * 1.05 + dir * 40;
          if (dir && p.vx * dir < 125) p.vx = dir * 125;
          p.vx = Math.max(-235, Math.min(235, p.vx));
          p.vy = -400; p.jumping = true; p.facing = Math.sign(p.vx) || p.facing;
          Snd.play(Math.abs(p.vx) > 170 ? "wind" : "jump");
          for (let k = 0; k < 6; k++) fn.puff(p.x + p.w / 2, p.y + 8, 1, k % 2 ? "#c0f8a0" : "#4ab04a");
        }
        return false;
      }
      if (p.x < L.cam) p.x = L.cam;
      fn.collectCoins(p);
      if (p.invuln > 0) p.invuln -= dt;
      if (p.star > 0) { p.star -= dt; if (p.star <= 0) Snd.playMusic(L.music); }
      return true;
    }

    // ---------------------------------------------------------------- はっぱ
    function update(dt) {
      const L = env.L, p = env.player;
      for (const lf of L.lifts) {
        if (lf.axis !== "leaf") continue;
        if (lf.home === undefined) { lf.home = lf.y0; lf.sink = 0; }
        const on = p.onLift === lf;
        if (on && !lf.was) { Snd.play("bump"); for (let k = 0; k < 4; k++) fn.puff(lf.x + (k + 0.5) * lf.w / 4, lf.y + 7, 1, "#c8f4f0"); }
        lf.was = on;
        lf.sink = Math.max(0, Math.min(26, lf.sink + (on ? 15 : -22) * dt));
        lf.y0 = lf.home + lf.sink;
      }
    }

    // ---------------------------------------------------------------- ジェットカラ
    const RUN = 175, SHELL = 270;
    function moveFoe(e, dt) {
      const L = env.L, p = env.player;
      if (e.type === "jetshell") {
        e.x += e.vx * dt;
        if (fn.frame() % 2 === 0) L.particles.push({ x: e.x + (e.vx > 0 ? -4 : e.w + 4), y: e.y + 5 + Math.random() * 6, vx: -e.vx * 0.2, vy: (Math.random() - 0.5) * 40, g: 0, t: 0, life: 0.35, color: Math.random() < 0.5 ? "#ffd23a" : "#ff8a2a", size: 3 });
        const cx = Math.floor((e.vx > 0 ? e.x + e.w : e.x) / TILE);
        let hit = false;
        for (let cy = Math.floor(e.y / TILE) - 1; cy <= Math.floor((e.y + e.h - 2) / TILE); cy++) {
          const t = fn.tileAt(cx, cy);
          if (t === T.BRICK) { fn.setTile(cx, cy, T.EMPTY); fn.debris(cx, cy); Snd.play("brick"); L.shake = 0.15; }
          else if (cy * TILE > e.y - 8 && fn.isSolid(t)) hit = true;
        }
        if (hit) { e.alive = false; Snd.play("explode"); L.shake = 0.25; for (let k = 0; k < 12; k++) fn.puff(e.x + e.w / 2, e.y + 8, 1, ["#ffd23a", "#ff8a2a", "#ffffff"][k % 3]); }
        return;
      }
      e.st = (e.st || 0) + dt;
      if (e.mode === "rev") {
        if (fn.frame() % 5 === 0) fn.puff(e.x + (e.dir > 0 ? -4 : e.w + 4), e.y + 12, 1, "#c8c8d8");
        if (e.st > 0.8) { e.mode = "dash"; e.st = 0; Snd.play("laser"); }
      } else if (e.mode === "dash") {
        const nx = e.x + e.dir * RUN * Math.min(1, 0.4 + e.st * 2) * dt;
        if (fn.overlapsSolid(nx, e.y, e.w, e.h - 2)) { // かべに ゴツン
          e.mode = "dizzy"; e.st = 0; Snd.play("bump"); fn.puff(e.x + (e.dir > 0 ? e.w : 0), e.y + 10, 6, "#ffffff");
        } else e.x = nx;
        if (fn.frame() % 3 === 0) L.particles.push({ x: e.x + (e.dir > 0 ? -6 : e.w + 6), y: e.y + 6 + Math.random() * 6, vx: -e.dir * 50, vy: (Math.random() - 0.5) * 20, g: 0, t: 0, life: 0.3, color: Math.random() < 0.5 ? "#ffd23a" : "#ff8a2a", size: 2 });
        if (e.x < L.cam - 90 || e.x > L.cam + W + 160) e.alive = false;
      } else if (e.mode === "dizzy") {
        if (e.st > 1.4) { e.mode = "stroll"; e.st = 0; }
      } else { // てくてく
        const nx = e.x + e.dir * 16 * dt, ahead = e.dir > 0 ? nx + e.w : nx;
        const below = fn.tileAt(Math.floor(ahead / TILE), Math.floor((e.y + e.h + 3) / TILE));
        if (fn.overlapsSolid(nx, e.y, e.w, e.h - 2) || !fn.isSolid(below) || Math.abs(nx - e.x0) > 26) e.dir = -e.dir; else e.x = nx;
        const d = p.x + p.w / 2 - (e.x + e.w / 2);
        if (e.st > 0.4 && Math.abs(d) < 165 && Math.abs(p.y + p.h - e.y - e.h) < 44 && env.game.mode === "play") { e.mode = "rev"; e.st = 0; e.dir = Math.sign(d) || -1; Snd.play("tick"); }
      }
      e.vx = e.dir; // 絵の むき
    }
    function stomped(e) {
      const p = env.player, dir = Input.held("left") && !Input.held("right") ? -1 : Input.held("right") ? 1 : p.facing;
      for (let k = 0; k < 6; k++) fn.puff(e.x + e.w / 2, e.y + e.h - 4, 1, "#ffe08a");
      Object.assign(e, { type: "jetshell", state: "shell", vx: SHELL * dir, dir, combo: 0, kickGrace: 0.5, x: e.x + e.w / 2 - 13, w: 26, y: e.y + e.h - 17, h: 16, t: 0 });
      Snd.play("laser");
    }
    function drawFoe(e, cam) {
      const im = window.PopoChars.img("jetkara", 0, e.vx > 0), r = e.vx > 0;
      let x = Math.round(e.x + e.w / 2 - 22 - cam), y = Math.round(e.y + e.h - 31);
      if (x < -60 || x > W + 10) return;
      if (e.type === "jetshell") {
        const f = Math.floor(e.t * 20) % 2;
        ctx.save();
        if (e.state === "dead") { ctx.translate(0, e.y * 2 + e.h); ctx.scale(1, -1); }
        ctx.drawImage(im, r ? 0 : 11, 8, 33, 17, Math.round(e.x + e.w / 2 - 16 - cam), Math.round(e.y) + f, 33, 17);
        ctx.restore();
        return;
      }
      if (e.state === "dead") { ctx.save(); ctx.translate(x, y + 32); ctx.scale(1, -1); ctx.drawImage(im, 0, 0); ctx.restore(); return; }
      if (e.mode === "rev") x += Math.round(Math.sin(e.st * 70) * 1.5); else if (e.mode !== "dash") y -= Math.floor(e.t * 4) % 2;
      if (!e.mode || e.mode === "stroll" || e.mode === "dizzy") { // ふだんは ほのおが でていない
        const cut = 9; ctx.drawImage(im, r ? cut : 0, 0, 44 - cut, 34, x + (r ? cut : 0), y, 44 - cut, 34);
      } else {
        ctx.drawImage(im, x, y);
        const q = Math.floor(e.t * 24) % 3; R(r ? x - 3 - q * 2 : x + 43, y + 15, 4 + q * 2, 3, "#ffd23a");
      }
      if (e.mode === "rev" && Math.floor(e.st * 10) % 2 === 0) A.drawText(ctx, "!", x + 22, y - 8, "#ff5a5a", { align: "center", outline: O });
      if (e.mode === "dizzy") for (let k = 0; k < 3; k++) { const a = e.st * 6 + k * 2.1; R(x + 21 + Math.cos(a) * 12, y + 3 + Math.sin(a) * 3, 3, 3, "#ffd23a"); }
    }

    // ---------------------------------------------------------------- 絵
    function drawBack() { // 上の えだと ツタ・はっぱ
      const L = env.L, cam = Math.round(L.cam), t = fn.frame() / 60;
      for (const f of L.faces) { // いせきの 石の かお (5 x 5 マス)。ときどき 目が ひかる
        const x = Math.round(f.x * TILE - cam), y = f.y * TILE;
        if (x < -90 || x > W + 10) continue;
        R(x, y, 80, 80, "#5a604c"); R(x + 2, y + 2, 76, 76, "#b8bc9c"); R(x + 2, y + 2, 76, 3, "#dce0c0"); R(x + 73, y + 5, 5, 73, "#8e9478");
        for (const d of [0, 1]) { const ex = x + 12 + d * 34; R(ex, y + 16, 22, 5, "#5a604c"); R(ex + 2, y + 23, 18, 14, "#33402e"); const g = Math.sin(t * 1.6 + f.x) > 0.5; R(ex + 7, y + 27, 8, 7, g ? "#ffb03a" : "#4e5c44"); if (g) R(ex + 9, y + 28, 3, 3, "#fff2a0"); }
        R(x + 34, y + 30, 12, 18, "#8e9478"); R(x + 34, y + 30, 4, 18, "#dce0c0"); R(x + 31, y + 46, 18, 5, "#5a604c");
        R(x + 16, y + 56, 48, 13, "#33402e"); for (let k = 0; k < 5; k++) R(x + 19 + k * 9, y + 57, 6, 5, "#dce0c0"); // 歯
        for (const [a, h] of [[4, 22], [9, 12], [64, 9], [70, 26]]) { R(x + a, y, 3, h, "#2e8a42"); R(x + a, y, 1, h, "#62c256"); R(x + a - 1, y + h, 5, 3, "#4ec04a"); } // コケと ツル
      }
      for (const lf of L.lifts) {
        if (lf.axis !== "leaf") continue;
        const x = Math.round(lf.x - cam), y = Math.round(lf.y), w = lf.w;
        if (x < -80 || x > W + 10) continue;
        R(x + w / 2 - 1, y + 5, 3, Math.max(0, 12 * TILE + 6 - y), "#2a7a3e"); // くき
        ell(x + w / 2, y + 4, w / 2 + 1, 5, O); ell(x + w / 2, y + 4, w / 2, 4, "#2e9a4a"); ell(x + w / 2, y + 3, w / 2 - 2, 3, "#5ac858");
        R(x + 5, y + 3, w - 10, 1, "#a8f08a"); for (let k = 8; k < w - 6; k += 8) { R(x + k, y + 1, 1, 2, "#a8f08a"); R(x + k + 1, y + 4, 1, 2, "#2e9a4a"); }
        R(x + w - 9, y - 2, 4, 4, "#ff8ac8"); R(x + w - 8, y - 1, 2, 2, "#ffe06a"); // 小さな 花
        if (y > 11 * TILE) for (let k = 0; k < 3; k++) ell(x + w / 2, 12 * TILE + 7, w / 2 + 4 + Math.sin(t * 5 + k) * 3, 1, "rgba(255,255,255,0.35)");
      }
      for (const v of L.vines) {
        const vx = v.x - cam;
        if (vx < -140 || vx > W + 140) continue;
        const p = env.player, held = p.vine === v, n = Math.floor(v.len / 3), wob = v.shake > 0 ? Math.sin(v.shake * 50) * 2 : 0;
        const pt = (s) => { const [x, y] = at(v, s), q = s / v.len, lag = Math.cos(v.ph) * v.amp * (held ? 2 : 7) * Math.sin(q * Math.PI); return [x - cam - lag + wob * Math.sin(q * 6), y]; };
        for (const [g, c] of [[1, O], [0, "#3a9a3e"]]) for (let k = 0; k <= n; k++) { const [x, y] = pt(v.len * k / n); R(x - 1 - g, y - g, 3 + g * 2, 4 + g * 2, c); }
        for (let k = 0; k <= n; k++) { const [x, y] = pt(v.len * k / n); if (k % 3 === 0) R(x - 1, y, 1, 3, "#8ae06a"); if (k % 7 === 3) { const d = k % 2 ? 1 : -1; R(x + (d > 0 ? 2 : -6), y - 1, 5, 4, O); R(x + (d > 0 ? 2 : -5), y, 4, 2, "#6ad860"); } }
        const [ex, ey] = pt(v.len); ell(ex, ey + 3, 5, 4, O); ell(ex, ey + 3, 4, 3, v.still ? "#ffd23a" : "#ff6a9a"); R(ex - 2, ey + 1, 2, 1, "#ffffff"); // 先っぽの 花
        // えだ: 上から ぶら下がる ねっこ
        R(vx - 26, 19, 53, 6, O); R(vx - 25, 19, 51, 5, "#8a5a34"); R(vx - 25, 19, 51, 1, "#c08a54");
        for (const [dx, dy, r] of [[-24, 20, 9], [-10, 17, 11], [8, 17, 11], [24, 20, 9]]) { ell(vx + dx, dy, r, r * 0.6, "#174a2c"); ell(vx + dx, dy - 1, r - 1, r * 0.6 - 1, "#2e8a42"); ell(vx + dx - 2, dy - 3, r * 0.5, 1.5, "#62c256"); }
      }
    }
    function drawFront() { // ツタを にぎる 手、上の はっぱの かげ
      const L = env.L, p = env.player;
      if (p.vine && !p.hidden) { const [x, y] = at(p.vine, p.vineS); for (const d of [-2, 3]) { R(x - L.cam - 4, y + d - 3, 9, 4, O); R(x - L.cam - 3, y + d - 2, 7, 2, "#ff9ad0"); } }
      const cam = (L.cam + (L.train ? L.train.dist : 0)) * 1.15, t = fn.frame() / 60;
      for (let k = Math.floor(cam / 34) - 1; k < (cam + W) / 34 + 1; k++) { const x = k * 34 - cam; if (L.kichi && L.kichi.d.base.some(([a, b]) => x > a * TILE - L.cam - 12 && x < (b + 1) * TILE - L.cam - 8)) continue; const h = ((k * 37) % 11 + 11) % 11, s = Math.sin(t + k); ell(x + 10, 11, 22, 6 + h * 0.35, "#0e3a24"); ell(x + 8 + s, 8, 18, 5 + h * 0.3, "#17512f"); }
    }
    return { init, hang, update, moveFoe, stomped, drawFoe, drawBack, drawFront };
  }
  window.PopoJungle = { create };
})();
