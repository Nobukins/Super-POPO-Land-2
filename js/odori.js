// 8-4 のっとられた 大通りを とりかえせ! (湊の えらんだ 案 c)
//   車の 屋根に のって すすむ。信号が 赤だと 車が 止まる (歩いて わたれる)。青で 走っている 車の 前に いると いたい
//   マンホールの ゆげで 高く とぶ / クレインの コントロールカーの 屋根は のると ばくはつする
//   つかまった ポポを たすけると、その あたりの 店の ネオンが つく (5人で 1UP)
//   ボス タンカー: 信号の ボタンを 下から たたく → 青に なって ポポの バスが つっこむ (3回)
// levels.js で b.odori = { roads: [{ x0, x1, v, cars }], steams, cages, cuts, shops, blds, boss: { x0, btn, gate } } (マス)
(() => {
  "use strict";
  const TILE = 16, FL = 192, UP = 144, CAR = { taxi: [44, 24], bus: [104, 48], truck: [70, 38], ctrl: [44, 24] }, BW = 108, BH = 76;
  const WORDS = ["ネオンが ついたポ!", "たすかったポ!", "ありがとうポ!", "お店を あけるポ!", "大通りは みんなの ものポ!"], NEON = ["#ff5ab0", "#4ae8f8", "#ffe14a", "#8aff7a", "#b08aff", "#ff8a3a"];
  const GREEN = 5, YELLOW = 1.1, RED = 4.2, CYCLE = GREEN + YELLOW + RED;
  function create(env) {
    const { ctx, W, H, A, Snd, fn } = env, O = A.OUTLINE;
    const R = (x, y, w, h, c) => { ctx.fillStyle = c; ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); };
    const ell = (x, y, rx, ry, c) => { for (let d = -Math.floor(ry); d <= ry; d++) { const q = Math.round(rx * Math.sqrt(Math.max(0, 1 - (d / (ry + 0.5)) ** 2))); R(x - q, y + d, q * 2 + 1, 1, c); } };
    const rnd = (n) => (Math.random() - 0.5) * n, hash = (a, b) => { const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return v - Math.floor(v); };
    const hit = (p, x, y, w, h) => p.x < x + w && p.x + p.w > x && p.y < y + h && p.y + p.h > y;
    const spray = (x, y, n, cols, up = 140, wide = 190) => { for (let k = 0; k < n; k++) env.L.particles.push({ x: x + rnd(20), y: y + rnd(12), vx: rnd(wide), vy: -up * (0.3 + Math.random()), g: 420, t: 0, life: 0.7, color: cols[k % cols.length], size: 3 }); };
    const solid = (x, y) => fn.isSolid(fn.tileAt(Math.floor(x / TILE), Math.floor(y / TILE)));
    const say = (s, t = 2.6) => { env.L.odori.says = { s, t }; };
    let freed = new Set();

    function init(lv) {
      const L = env.L, D = lv.odori; L.odori = null; if (!D) return; if (!env.game.checkpoint) freed = new Set();
      const S = L.odori = { D, t: 0, st: "green", sig: 0, go: 1, says: null, base: null, cars: [], boss: null, flash: new Array(5).fill(0) };
      D.roads.forEach((r, i) => { let x = 0; const list = r.cars.map(([k, gap]) => { const c = { road: i, k, u: x, w: CAR[k][0], h: CAR[k][1], fuse: 0, gone: 0 }; x += c.w + gap; return c; }), len = Math.max(x, (r.x1 - r.x0) * TILE + 110);
        for (const c of list) { c.len = len; c.lf = { x: 0, y: -999, w: 0, h: 8, axis: "odori", range: 1, speed: 1, t: 0, dx: 0, dy: 0, art: null, c }; L.lifts.push(c.lf); S.cars.push(c); place(c, r, 0); } });
      S.steams = D.steams.map(([x, h, off]) => ({ x: x * TILE + 8, h, off, on: false, warn: false }));
      S.cages = D.cages.map(([x, y], k) => ({ x: x * TILE + 8, y: y * TILE, k, free: freed.has(k), t: 0 }));
    }
    function place(c, r, dx) { // 見えている ところだけ のれる
      c.x = r.x0 * TILE - c.w + c.u; const a = Math.max(c.x, r.x0 * TILE), b = Math.min(c.x + c.w, r.x1 * TILE), lf = c.lf; if (b - a < 6 || c.gone > 0) { lf.y = -999; lf.x = a; lf.w = 0; lf.dx = 0; } else { lf.x = a; lf.w = b - a; lf.y = FL - c.h; lf.dx = dx; } lf.dy = 0;
    }
    function move(lf, dt) {
      const S = env.L.odori, c = lf.c, r = S.D.roads[c.road], dx = r.v * S.go * dt; c.u += dx; c.v = r.v * S.go; if (c.gone > 0) c.gone -= dt; if (c.u > c.len) { c.u -= c.len; c.gone = 0; c.fuse = 0; } if (c.boom && c.u < 4) c.boom = false; place(c, r, dx); if (c.boom) { lf.y = -999; lf.w = 0; lf.dx = 0; }
    }

    function update(dt) {
      const L = env.L, S = L.odori, p = env.player, play = env.game.mode === "play"; S.t += dt; if (S.says && (S.says.t -= dt) <= 0) S.says = null; for (let k = 0; k < 5; k++) S.flash[k] = Math.max(0, S.flash[k] - dt); if (!play) return;
      const cx = p.x + p.w / 2; let foot = p.y + p.h;
      // ---- 信号
      S.sig = (S.sig + dt) % CYCLE; const old = S.st; S.st = S.sig < GREEN ? "green" : S.sig < GREEN + YELLOW ? "yellow" : "red"; const near = S.D.roads.some((r) => cx > (r.x0 - 6) * TILE && cx < r.x1 * TILE); if (old !== S.st && near) Snd.play(S.st === "green" ? "check" : "tick"); S.go += ((S.st === "red" ? 0 : S.st === "yellow" ? 0.5 : 1) - S.go) * Math.min(1, dt * 5); if (S.st === "red" && S.go < 0.03) S.go = 0;
      // ---- 車
      if (p.onLift && p.onLift.axis === "odori") S.base = p.onLift; else if (p.onGround) S.base = null; else if (S.base && S.base.dx) { const dx = S.base.dx; if (!solid(p.x + p.w + dx, p.y + 2) && !solid(p.x + p.w + dx, foot - 2)) p.x += dx; }
      for (const r of S.D.roads) { const e = r.x1 * TILE; if (foot > UP + 1 && p.x + p.w > e && p.x + p.w < e + 14 && cx < e) { p.x = e - p.w - 0.1; if (p.vx > 0) p.vx = 0; } } // かべに めりこまない
      for (const c of S.cars) {
        const lf = c.lf, y = FL - c.h; if (lf.w <= 0) continue; const on = p.onLift === lf;
        if (c.k === "ctrl") { if (on || c.fuse > 0) { const f = c.fuse; c.fuse += dt; if (Math.floor(f * 6) !== Math.floor(c.fuse * 6)) Snd.play("tick"); if (c.fuse > 1.6) { c.boom = true; c.fuse = 0; lf.y = -999; lf.w = 0; Snd.play("explode"); L.shake = 0.4; spray(c.x + 22, y + 8, 34, ["#ff7a2a", "#ffe14a", "#ffffff", "#4a4a68"], 240, 300); if (hit(p, c.x - 12, y - 34, c.w + 24, c.h + 34)) fn.hurt(false); if (p.onLift === lf) p.onLift = null; continue; } } }
        if (c.v > 28 && !on && foot > y + 9 && hit(p, lf.x + 3, y + 4, lf.w - 6, c.h - 4) && cx < S.D.roads[c.road].x1 * TILE - 26) { if (cx < c.x + 16) { const nx = c.x + 3 - p.w; if (!solid(nx, foot - 4)) p.x = Math.min(p.x, nx); p.vx = Math.min(p.vx, c.v); } // うしろから ぶつかっても いたくない
          else if (!(p.invuln > 0) && !(p.star > 0)) { Snd.play("honk"); fn.hurt(false); } }
      }
      // ---- マンホールの ゆげ
      for (const q of S.steams) { const u = (S.t + q.off) % 3.4, was = q.on; q.on = u < 2 && !S.cars.some((c) => c.lf.w > 0 && c.x < q.x + 8 && c.x + c.w > q.x - 8); // 車が ふさぐと 止まる
        q.warn = u > 2.7; if (q.on && !was && Math.abs(q.x - cx) < 220) Snd.play("wind"); if (q.on && Math.abs(cx - q.x) < 14 && foot > FL - q.h && foot <= FL + 2) { p.vy = foot < FL - q.h + 24 ? -400 : -310; p.onGround = false; p.onLift = null; S.base = null; p.jumping = false; p.coyote = 0; } }
      // ---- つかまった ポポ
      for (const c of S.cages) { if (c.free) { c.t += dt; continue; } if (hit(p, c.x - 14, c.y - 34, 28, 34)) { c.free = true; freed.add(c.k); S.flash[c.k] = 1.4; c.says = WORDS[c.k]; Snd.play("powerup"); fn.addScore(1000, c.x, c.y - 40); spray(c.x, c.y - 16, 18, NEON, 200, 260); if (freed.size === 5) { env.game.lives++; Snd.play("oneup"); say("5人 ぜんぶ たすけたポ! 1UP!", 3); } else say("この あたりの ネオンが もどったポ!", 2.4); } }
      if (S.D.boss) boss(S, dt, p);
    }

    // ---------------------------------------------------------------- ボス タンカー
    function boss(S, dt, p) {
      const L = env.L, d = S.D.boss, x0 = d.x0 * TILE, home = d.gate * TILE - BW - 2; let B = S.boss; const cx = p.x + p.w / 2, foot = p.y + p.h;
      if (!B) { if (p.x < x0 + 50 || !p.onGround) return; B = S.boss = { x: home + 160, y: FL - BH + 2, hp: 3, st: "enter", t: 0, kick: 0, roll: 0, shells: [], cd: 1.2, i: 0, light: 0, bus: null, bx: x0 + d.btn, by: 106 }; L.bossLock = x0; Snd.stopMusic(); Snd.playMusic("boss"); }
      const go = (st) => { B.st = st; B.t = 0; }; if (B.st === "done") return; B.t += dt; B.kick = Math.max(0, B.kick - dt * 5); const at = { x: B.x, w: 60, y: B.y, h: 10 };
      if (B.st !== "open") { if (p.x < x0 + 2) p.x = x0 + 2; if (p.x + p.w > d.gate * TILE - 1) p.x = d.gate * TILE - p.w - 1; }
      if (B.st === "enter") { B.x = Math.max(home, B.x - 90 * dt); B.roll -= 90 * dt; L.shake = 0.05; if (B.x <= home) { go("talk"); Snd.play("kingLand"); fn.bossTalk("odoriTank", at, () => { go("fire"); B.cd = 1; Snd.play("powerup"); say("信号の ボタンを 下から たたくポ!", 4); }); } }
      else if (B.st === "fire") {
        B.cd -= dt; B.light -= dt; if (B.cd < 0.45) B.next = "r"; if (B.cd <= 0) { B.next = null; const n = B.i++, k = B.hp === 3 ? 0 : B.hp === 2 ? n % 2 : n % 3; if (k === 2) B.shells.push({ k: "b", x: B.x + 40, y: B.y - 8, vx: -110 - Math.random() * 70, vy: -250, g: 420 }); else B.shells.push({ k: "r", x: B.x - 12, y: k ? 118 : 172, vx: -(B.hp === 3 ? 135 : 150), vy: 0, g: 0 }); B.cd = B.hp === 3 ? 2.3 : B.hp === 2 ? 1.9 : 1.7; B.kick = 1; Snd.play("shoot"); spray(B.x, B.y + 30, 5, ["#ffffff", "#c8ccd8"], 60, 90); }
        if (B.light <= 0 && !B.bus && p.vy < 0 && hit(p, B.bx, B.by + 14, 40, 14)) { p.vy = 60; p.jumping = false; B.light = 6; B.bus = { x: x0 - 130, v: 60, st: "go" }; B.press = 1; Snd.play("check"); Snd.play("honk"); spray(B.bx + 20, B.by + 24, 10, ["#6aff8a", "#ffffff"]); say("青に なった! ポポの バス、GO〜!!", 2.4); }
      } else if (B.st === "hit") { if (B.t > 1.2) { if (B.hp > 0) { go("fire"); B.cd = 0.9; B.light = 2.2; } else { go("talk2"); B.shells = []; fn.bossTalk("odoriTankEnd", at, () => { go("open"); Snd.play("pipe"); }); } } }
      else if (B.st === "open") { B.x += 130 * dt; B.roll += 130 * dt; if (B.t > 0.3) for (let y = 4; y < 12; y++) L.tiles[y * L.cols + d.gate] = 0; if (B.x > (d.gate + 24) * TILE) { go("done"); L.bossLock = null; } if (B.t > 0.8) { L.bossLock = null; } if (!B.paid) { B.paid = true; Snd.stopMusic(); Snd.playMusic("odori"); Snd.play("oneup"); fn.addScore(5000, B.x + 50, B.y); S.flash.fill(1.4); say("大通りを とりかえしたポ〜!!", 4); } }
      B.press = Math.max(0, (B.press || 0) - dt * 3); if (B.st !== "open" && hit(p, B.x + 10, B.y + 16, BW, BH)) fn.hurt(false);
      const u = B.bus; if (u) { if (u.st === "go") { u.v = Math.min(330, u.v + 420 * dt); u.x += u.v * dt; if (u.x + 104 > B.x + 12) { u.st = "back"; u.v = -90; B.hp--; go("hit"); B.next = null; B.shells = []; L.shake = 0.6; Snd.play("explode"); Snd.play("kingStomp"); spray(B.x + 14, B.y + 40, 40, ["#ff7a2a", "#ffe14a", "#ffffff"], 260, 360); say(["やったポ!", "もう 1回だポ!", "あと 2回だポ!"][B.hp], 2); } } else { u.v -= 160 * dt; u.x += u.v * dt; if (u.x < x0 - 140) B.bus = null; } }
      for (const s of B.shells) { s.vy += s.g * dt; s.x += s.vx * dt; s.y += s.vy * dt; if (s.g && s.y > FL - 14) { s.dead = true; Snd.play("explode"); spray(s.x + 8, FL - 6, 14, ["#ff7a2a", "#ffe14a", "#ffffff"]); if (Math.abs(s.x + 8 - cx) < 24 && foot > FL - 20) fn.hurt(false); } else if (s.x < x0 - 20) s.dead = true; else if (hit(p, s.x + 2, s.y + 2, 11, 11)) { s.dead = true; fn.hurt(false); } } B.shells = B.shells.filter((s) => !s.dead);
    }

    // ---------------------------------------------------------------- え
    const lit = (S, x) => { const k = Math.max(0, S.D.cuts.filter((q) => x >= q).length - 1), won = S.boss && (S.boss.st === "open" || S.boss.st === "done"); return { on: freed.has(k) || won, f: S.flash[k] }; };
    function shop(S, s, cam, t) { // 大通りの 店 (たすけると ネオンが つく)
      const [tx, w0, h, name, n] = s, x = tx * TILE - cam, w = w0 * TILE; if (x > W + 10 || x + w < -10) return; const { on, f } = lit(S, tx), c = NEON[n], y = FL - h, wall = on ? ["#6a3a6e", "#3e4a86", "#7a4a4a", "#3a6a6a", "#54428a", "#7a4a34"][n] : "#352c44", dark = f > 0 && Math.floor(f * 14) % 2;
      R(x, y, w, h, O); R(x + 1, y + 1, w - 2, h, wall); R(x - 2, y, w + 4, 4, O); R(x - 1, y + 1, w + 2, 2, on ? c : "#5a5068");
      for (let yy = y + 11, r = 0; yy < FL - 62; yy += 18, r++) for (let q = x + 9, k = 0; q < x + w - 14; q += 18, k++) { R(q - 1, yy - 1, 12, 13, O); R(q, yy, 10, 11, on && hash(tx + k, r) < 0.7 ? "#ffe08a" : "#221a34"); R(q + 5, yy, 1, 11, O); }
      const sy = FL - 58; R(x + 4, sy, w - 8, 17, O); R(x + 5, sy + 1, w - 10, 15, "#1a1230"); if (on && !dark) { ctx.globalAlpha = 0.25 + Math.sin(t * 5 + tx) * 0.06; R(x + 1, sy - 3, w - 2, 23, c); ctx.globalAlpha = 1; for (const q of [sy + 1, sy + 14]) R(x + 5, q, w - 10, 2, c); } A.drawText(ctx, name, x + w / 2, sy + 5, on && !dark ? "#ffffff" : "#5a5068", { align: "center", outline: O });
      for (let q = 0; q < w - 4; q += 8) { R(x + 2 + q, FL - 38, 8, 8, O); R(x + 2 + q, FL - 38, 8, 6, (q >> 3) % 2 ? (on ? "#ffffff" : "#6a6478") : on ? c : "#4a4258"); }
      R(x + 6, FL - 29, w - 34, 22, O); R(x + 7, FL - 28, w - 36, 20, on ? "#ffe9a0" : "#221a34"); if (on) { R(x + 7, FL - 28, w - 36, 5, "#fff6d0"); for (let q = x + 14; q < x + w - 36; q += 14) { ell(q, FL - 13, 4, 4, c); R(q - 1, FL - 14, 2, 2, "#ffffff"); } } R(x + w - 23, FL - 30, 17, 30, O); R(x + w - 22, FL - 29, 15, 29, on ? "#a86a3a" : "#3a3048"); R(x + w - 19, FL - 26, 9, 12, on ? "#ffe9a0" : "#221a34"); if (!on) for (let k = 0; k < 18; k++) { R(x + w - 23 + k, FL - 26 + k, 2, 2, "#8a3a48"); R(x + w - 6 - k, FL - 26 + k, 2, 2, "#8a3a48"); }
    }
    function lamp(x, y, S) { // 信号
      R(x - 2, y, 4, FL - y, O); R(x - 1, y, 2, FL - y, "#8a8ca4"); R(x - 8, y - 38, 16, 40, O); R(x - 7, y - 37, 14, 38, "#3a3c54"); const C = [["red", "#ff4a4a"], ["yellow", "#ffd23a"], ["green", "#5aff8a"]]; C.forEach(([k, c], i) => { const on = S === k, yy = y - 30 + i * 12; if (on) { ctx.globalAlpha = 0.35; ell(x, yy, 10, 10, c); ctx.globalAlpha = 1; } ell(x, yy, 4, 4, on ? c : "#1e1a30"); if (on) R(x - 2, yy - 2, 2, 2, "#ffffff"); });
    }
    function back() {
      const S = env.L.odori, cam = Math.round(env.L.cam), t = S.t, won = S.boss && S.boss.paid; ctx.globalAlpha = won ? 0 : 0.5 * (1 - freed.size / 6); R(0, 0, W, H, "#140c28"); ctx.globalAlpha = 1; for (const s of S.D.shops) shop(S, s, cam, t);
    }
    const wheel = (x, y, r, t) => { ell(x, y, r, r, O); ell(x, y, r - 3, r - 3, "#c8ccd8"); const k = Math.floor(t * 12) % 2; R(x - (k ? 2 : 0), y - (k ? 0 : 2), k ? 5 : 1, k ? 1 : 5, "#5a5c74"); };
    function vehicle(k, x, t, o = {}) { // 右むき
      x = Math.round(x); const b = o.go ? Math.floor(t * 9) % 2 : 0;
      if (k === "taxi" || k === "ctrl") { fn.car(x + 22, FL - 1 - b, 0, k === "taxi" ? 2 : 1, { hot: o.fuse > 0 }); R(x + 10, FL - 25 - b, 24, 3, O); R(x + 11, FL - 24 - b, 22, 1, k === "taxi" ? "#fff0a0" : "#e8e8f0"); return; }
      const h = CAR[k][1], y = FL - h - b; if (k === "bus") { R(x, y, 104, 42, O); R(x + 1, y + 1, 102, 40, "#ff69b4"); R(x + 1, y + 1, 102, 4, "#ffc0dc"); R(x + 1, y + 27, 102, 4, "#ffffff"); R(x + 1, y + 36, 102, 5, "#c83a86"); for (let q = 0; q < 5; q++) { R(x + 6 + q * 16, y + 8, 14, 15, O); R(x + 7 + q * 16, y + 9, 12, 13, "#8ad8f0"); R(x + 7 + q * 16, y + 9, 12, 2, "#d8f8ff"); if (o.pax || hash(q, 3) > 0.5) { const m = NEON[(q + 1) % 6]; ell(x + 13 + q * 16, y + 18, 4, 4, m); R(x + 12 + q * 16, y + 9, 1, 4, m); ell(x + 14 + q * 16, y + 17, 2, 2, "#ffffff"); R(x + 14 + q * 16, y + 17, 1, 2, O); } } R(x + 87, y + 8, 16, 18, O); R(x + 88, y + 9, 15, 16, "#8ad8f0"); if (o.pax) { ell(x + 95, y + 19, 5, 5, "#ff69b4"); R(x + 93, y + 10, 1, 5, "#ffd23a"); ell(x + 97, y + 18, 2, 2, "#ffffff"); R(x + 98, y + 17, 1, 2, O); } R(x + 99, y + 31, 4, 4, "#fffac8"); R(x + 1, y + 31, 2, 4, "#ff3a3a"); A.drawText(ctx, "POPO BUS", x + 44, y + 29, "#ffffff", { align: "center", outline: O }); wheel(x + 22, FL - 7, 7, o.go ? t : 0); wheel(x + 82, FL - 7, 7, o.go ? t : 0); }
      else { R(x, y, 50, 33, O); R(x + 1, y + 1, 48, 31, "#e8ecf4"); R(x + 1, y + 1, 48, 3, "#ffffff"); R(x + 1, y + 27, 48, 5, "#4ab0d8"); ell(x + 25, y + 15, 8, 8, "#ff9a3a"); ell(x + 25, y + 15, 3, 3, "#e8ecf4"); R(x + 49, y + 9, 21, 25, O); R(x + 50, y + 10, 19, 23, "#4ab0d8"); R(x + 56, y + 13, 12, 9, O); R(x + 57, y + 14, 11, 7, "#d8f8ff"); R(x + 66, y + 26, 3, 3, "#fffac8"); R(x + 49, y, 21, 9, O); R(x + 50, y + 1, 19, 8, "#8a92a8"); wheel(x + 14, FL - 6, 6, o.go ? t : 0); wheel(x + 57, FL - 6, 6, o.go ? t : 0); }
    }
    function draw() {
      const L = env.L, S = L.odori, D = S.D, cam = Math.round(L.cam), t = S.t; for (const b of D.blds) fn.building(b, cam, 0);
      for (const r of D.roads) { const X = r.x0 * TILE - cam, X1 = r.x1 * TILE - cam; if (X > W + 40 || X1 < -40) continue; // 道と トンネル
        R(X, FL, X1 - X, H - FL, "#2e2a44"); R(X, FL, X1 - X, 2, "#6a6488"); for (let q = X; q < X1 - 10; q += 40) R(q + 10, FL + 13, 20, 3, "#ffe14a"); for (const [e, d] of [[X, -1], [X1, 1]]) { const a = d < 0 ? e - 30 : e; R(a, UP + 2, 30, FL - UP - 2, O); R(a + (d < 0 ? 3 : 0), UP + 5, 27, FL - UP - 5, "#120c20"); R(d < 0 ? e - 32 : e + 28, UP, 4, FL - UP, "#8a8ca4"); }
        const post = (r.x1 - r.x0) * TILE / 3; for (let q = 1; q < 3; q++) lamp(X + post * q, 118, S.st); }
      for (const [k, q] of S.steams.entries()) { const x = q.x - cam; if (x < -30 || x > W + 30) continue; const y = FL - (q.warn ? Math.floor(t * 20) % 2 * 2 : 0); if (q.on) { R(x - 12, FL - 6, 10, 3, O); for (let u = 0; u < 13; u++) { const v = (u / 13 + t * 1.6) % 1; ctx.globalAlpha = 0.7 * (1 - v * 0.75); ell(x + Math.sin(v * 9 + u + t * 3) * (3 + v * 5), FL - v * (q.h + 14), 5 + v * 6, 5 + v * 4, u % 3 ? "#f0f4ff" : "#c8d0e8"); } ctx.globalAlpha = 1; } R(x - 12, y, 25, 4, O); R(x - 11, y, 23, 2, q.on ? "#ff8a4a" : "#8a8ca4"); if (q.warn) for (const d of [-9, 0, 9]) ell(x + d, y - 4, 2, 2, "#ffffff"); for (let u = 0; u < 3; u++) if (!q.on && Math.floor(t * 3 + k) % 3 === u) R(x - 1 - u, FL - 30 - u * 2, 3 + u * 2, 1, "#ffffff"); }
      for (const c of S.cars) { if (c.boom || c.x - cam > W + 10 || c.x + c.w - cam < -10) continue; const r = D.roads[c.road]; ctx.save(); ctx.beginPath(); ctx.rect(r.x0 * TILE - cam, 0, (r.x1 - r.x0) * TILE, H); ctx.clip(); vehicle(c.k, c.x - cam + (c.fuse > 0 ? rnd(3) : 0), t, { go: S.go > 0.2, fuse: c.fuse }); ctx.restore(); if (c.fuse > 0) A.drawText(ctx, "!", c.x + 22 - cam, FL - 78, Math.floor(t * 10) % 2 ? "#ff4a3a" : "#ffffff", { align: "center", outline: O }); }
      for (const c of S.cages) { const X = Math.round(c.x - cam), y = c.y; if (X < -50 || X > W + 50) continue; if (y < FL - 20 && !solid(c.x, y + 3)) { R(X - 19, y, 38, 6, O); R(X - 18, y + 1, 36, 2, "#d8ccdc"); R(X - 18, y + 3, 36, 2, NEON[c.k]); if (!c.free) R(X, 0, 1, y - 40, "#8a8ca4"); } if (c.free) { const h = Math.abs(Math.sin(c.t * 6)) * 7; fn.popo(X, y - h, c.k, h > 2 ? "jump" : "idle"); if (c.says && c.t < 2.4) fn.bubble([c.says], X + (y < 110 ? 60 : 0), Math.max(84, y - 40)); } else { fn.popo(X, y, c.k); for (let q = -14; q <= 14; q += 7) { R(X + q - 1, y - 38, 3, 38, O); R(X + q, y - 37, 1, 36, "#c8ccd8"); } R(X - 16, y - 41, 33, 5, O); R(X - 15, y - 40, 31, 3, "#ffc82a"); R(X - 16, y - 3, 33, 3, O); if (Math.floor(t * 2) % 3 === 0) A.drawText(ctx, "HELP!", X, y - 52, "#ffffff", { align: "center", outline: O }); } }
      const d = D.boss, gx = d.gate * TILE - cam; if (gx > -20 && gx < W + 20 && fn.isSolid(fn.tileAt(d.gate, 8))) for (let y = 64; y < FL; y += 16) { R(gx, y, 16, 16, O); for (let q = 0; q < 14; q++) for (let v = 0; v < 14; v += 2) R(gx + 1 + q, y + 1 + v, 1, 2, (q + v + y) % 16 < 8 ? "#ffc82a" : "#2a2038"); }
      const B = S.boss; if (B) { if (B.st !== "open" && B.st !== "done") { const x = B.bx - cam, y = B.by - (B.press || 0) * 6, st = B.light > 0 ? "green" : "red"; R(x + 18, 0, 4, y, O); R(x, y, 40, 28, O); R(x + 1, y + 1, 38, 26, "#3a3c54"); ell(x + 11, y + 11, 7, 7, st === "red" ? "#ff4a4a" : "#1e1a30"); ell(x + 29, y + 11, 7, 7, st === "green" ? "#5aff8a" : "#1e1a30"); R(x + 4, y + 21, 32, 5, st === "red" && B.st === "fire" && !B.bus ? (Math.floor(t * 6) % 2 ? "#ffe14a" : "#ff9a3a") : "#5a5c74"); if (st === "red" && B.st === "fire" && !B.bus) { const q = Math.abs(Math.sin(t * 5)) * 4; for (let k = 0; k < 6; k++) R(x + 20 - k, y + 32 + k + q, k * 2 + 1, 1, "#ffe14a"); } } if (B.st !== "done") fn.tank(S, B, cam); if (B.bus) { vehicle("bus", B.bus.x - cam, t, { go: true, pax: true }); if (B.bus.st === "go") for (let k = 0; k < 4; k++) R(B.bus.x - cam - 14 - k * 6, 150 + k * 9, 12, 1, "#ffffff"); } }
      let n = 0; for (const c of S.cages) if (freed.has(c.k) && B && (B.paid)) { const x = (d.gate + 3 + n++ * 1.6) * TILE - cam; if (x > -20 && x < W + 20) fn.popo(x, FL - Math.abs(Math.sin(t * 5 + c.k)) * 8, c.k, "jump"); }
    }
    function hud() {
      const S = env.L.odori; for (let k = 0; k < 5; k++) { const x = 16 + k * 15, y = 37, on = freed.has(k); ell(x, y, 6, 6, O); ell(x, y, 5, 5, on ? NEON[k] : "#4a4660"); ell(x, y, 2, 2, on ? "#ffffff" : "#6a6680"); if (on) R(x, y - 1, 1, 3, O); }
      const B = S.boss; if (B && !env.L.bossTalk && ["fire", "hit"].includes(B.st)) { A.drawText(ctx, "TANKER", W / 2, 34, "#ffe14a", { align: "center", shadow: O }); for (let i = 0; i < 3; i++) { const x = W / 2 - 22 + i * 16; R(x - 1, 43, 12, 8, O); R(x, 44, 10, 6, i < B.hp ? "#ff5a4a" : "#3a3650"); } }
      if (S.says && !env.L.bossTalk) { ctx.globalAlpha = 0.72; R(0, H - 27, W, 22, "#1a1030"); ctx.globalAlpha = 1; fn.say(S.says.s, W / 2, H - 22); }
    }
    return { init, move, update, back, draw, hud, vehicle };
  }
  window.PopoOdori = { create };
})();
