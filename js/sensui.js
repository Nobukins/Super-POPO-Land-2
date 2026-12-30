// 2-5 せんすいかんで 海の 火山へ (湊の えらんだ 案 a)
//   ポポ せんすいかん: 十字キーで うごく、A で あわミサイル、B で はやく。ハートは 3つ
//   あつい あわの はしらは 上へ はこんでくれる / クレイン軍の きらい / くずれる 岩 / くらい 海の アンコウ
//   海の 火山が ふんか! → マグマから にげて 上へ → ドカーン! と ふきあげられて ふしぎな しま (2-6) へ
// levels.js で b.sensui = { dock, mines, rocks, vents, fish, hearts, chamber, shaft, land } (マス)
(() => {
  "use strict";
  const TILE = 16, WY = 206, HW = 17, HH = 11;
  function create(env) {
    const { ctx, W, H, A, Input, Snd, fn } = env, O = A.OUTLINE;
    const R = (x, y, w, h, c) => { ctx.fillStyle = c; ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); };
    const ell = (x, y, rx, ry, c) => { for (let d = -Math.floor(ry); d <= ry; d++) { const q = Math.round(rx * Math.sqrt(Math.max(0, 1 - (d / (ry + 0.5)) ** 2))); R(x - q, y + d, q * 2 + 1, 1, c); } };
    const rnd = (n) => (Math.random() - 0.5) * n, hash = (a, b) => { const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return v - Math.floor(v); };
    const mix = (a, b, k) => "rgb(" + a.map((v, i) => Math.round(v + (b[i] - v) * Math.max(0, Math.min(1, k)))).join() + ")";
    const spray = (x, y, n, cols, sp = 160, g = 60) => { for (let k = 0; k < n; k++) { const a = Math.random() * 6.3, v = sp * (0.3 + Math.random() * 0.7); env.L.particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, g, t: 0, life: 0.7, color: cols[k % cols.length], size: 3 }); } };
    const solid = (x, y) => y > 0 && fn.isSolid(fn.tileAt(Math.floor(x / TILE), Math.floor(y / TILE)));
    const say = (s, t = 2.8) => { env.L.sensui.says = { s, t }; };
    let darkC = null;

    function init(lv) {
      const L = env.L, D = lv.sensui; L.sensui = null; if (!D) return; const cp = env.game.checkpoint;
      const M = env.umi, S = L.sensui = { D, t: 0, says: null, sub: null, shots: [], boom: [], magma: null, launch: null, landed: false, park: { x: D.dock * TILE, y: WY + 2 }, fall: [], ft: 0 };
      S.mines = D.mines.map(([x, y], k) => ({ x: x * TILE + 8, y: y * TILE + 8, y0: y * TILE + 8, k, dead: false }));
      S.fish = D.fish.map(([x, y, r], k) => ({ x: x * TILE, x0: x * TILE, y: y * TILE, r: r * TILE, k, dir: -1, dead: false, t: k }));
      S.eels = D.eels.map(([x, y], k) => M.eel((x + 1) * TILE, y * TILE, k)); // ウツボ (天井の ドカン)
      S.gumis = D.gumis.map(([x, y], k) => ({ x: x * TILE + 8, y: y * TILE, dir: k % 2 ? 1 : -1, pot: true, dead: false, t: k, ow: 0 })); // タコツボ グミ
      S.unis = D.unis.map(([x, y]) => M.uni(x * TILE + 8, y * TILE)); // ウニボン
      S.ikas = D.ikas.map(([x, y], k) => ({ x: x * TILE, y: y * TILE, hx: x * TILE, hy: y * TILE, vx: 0, push: k, t: k * 1.3, dead: false })); // ピカイカ
      S.props = []; S.pcd = 1.2; // プロペットン
      S.hearts = D.hearts.map(([x, y]) => ({ x: x * TILE + 8, y: y * TILE + 8, got: false }));
      if (cp && cp < D.land[0]) { const c = L.checkpoints.find((q) => q.x === cp); board(cp * TILE + 8, c.y * TILE + 14); } else if (cp) S.landed = true;
    }
    function board(x, y) { env.L.sensui.sub = { x, y, vx: 0, vy: 0, hp: 3, inv: 1, dir: 1, cd: 0, tilt: 0, t: 0 }; }
    function place(p, c) { p.x = c.x - p.w / 2; p.y = c.y - p.h / 2; p.vx = 0; p.vy = 0; p.hidden = true; p.onGround = false; p.onLift = null; }
    function hurt(c, x, y) { const S = env.L.sensui; if (c.inv > 0) return; c.hp--; c.inv = 1.6; Snd.play("hurt"); env.L.shake = 0.3; const d = Math.hypot(c.x - x, c.y - y) || 1; c.vx = (c.x - x) / d * 170; c.vy = (c.y - y) / d * 170; spray(c.x, c.y, 14, ["#ffd23a", "#ffffff", "#8ae0ff"]); if (c.hp <= 0) { S.sub = null; env.player.hidden = false; fn.die(true); } }
    const blocked = (x, y) => [[-HW, -HH], [HW, -HH], [-HW, HH], [HW, HH], [0, -HH], [0, HH], [-HW, 0], [HW, 0]].some(([a, b]) => solid(x + a, y + b));

    function ride(dt) { // updatePlayer の かわり。true = のっている
      const L = env.L, S = L.sensui, p = env.player, D = S.D; if (!S) return false;
      if (S.launch) return launch(dt, S, p);
      if (!S.sub) { if (S.landed || p.x + 9 < (D.dock - 1.6) * TILE) return false; board(S.park.x, S.park.y); Snd.play("powerup"); say("十字キーで うごく  A: あわミサイル!", 4); spray(S.park.x, WY, 14, ["#ffffff", "#8ae0ff"]); }
      const c = S.sub; c.t += dt; c.inv = Math.max(0, c.inv - dt); c.cd -= dt; const hx = (Input.held("right") ? 1 : 0) - (Input.held("left") ? 1 : 0), hy = (Input.held("down") ? 1 : 0) - (Input.held("up") ? 1 : 0), sp = Input.held("run") ? 150 : 108, n = hx && hy ? 0.75 : 1;
      if (hx) c.dir = hx; c.vx += (hx * sp * n - c.vx) * Math.min(1, dt * 4.5); c.vy += (hy * sp * n - c.vy) * Math.min(1, dt * 4.5); c.tilt += (c.vy / 420 * c.dir - c.tilt) * Math.min(1, dt * 6);
      c.lift = false; for (const v of D.vents) { const x = v[0] * TILE + 8, y1 = v[1] * TILE, y0 = y1 - v[2] * TILE; if (Math.abs(c.x - x) < 20 && c.y < y1 && c.y > y0) { c.vy += (-215 - c.vy) * Math.min(1, dt * 7); c.lift = true; if (env.game.frame % 20 === 0) Snd.play("swim"); } }
      const mx = c.vx * dt, my = c.vy * dt; if (!blocked(c.x + mx, c.y)) c.x += mx; else { let ok = false; for (const q of [-2, 2]) if (!ok && !hy && !blocked(c.x + mx, c.y + q)) { c.y += q; ok = true; } if (!ok) c.vx *= -0.3; }
      if (!blocked(c.x, c.y + my)) c.y += my; else { let ok = false; for (const q of [-2, 2]) if (!ok && !hx && !blocked(c.x + q, c.y + my)) { c.x += q; ok = true; } if (!ok) c.vy *= -0.3; }
      if (c.y < WY + 2) { c.y = WY + 2; if (c.vy < 0) c.vy = 0; } if (c.x < (D.dock - 0.4) * TILE) { c.x = (D.dock - 0.4) * TILE; c.vx = 0; }
      if (Input.pressed("jump") && c.cd <= 0) { c.cd = 0.3; S.shots.push({ x: c.x + c.dir * 20, y: c.y + 3, vx: c.dir * 230, t: 0 }); Snd.play("awa"); }
      if (env.game.frame % 9 === 0) L.particles.push({ x: c.x - c.dir * 20, y: c.y + 2, vx: -c.dir * 20 + rnd(16), vy: -26, g: -40, t: 0, life: 0.8, color: "#c8f0ff", size: 2 });
      place(p, c); fn.collectCoins({ x: c.x - 18, y: c.y - 14, w: 36, h: 28 });
      for (const h of S.hearts) if (!h.got && Math.hypot(h.x - c.x, h.y - c.y) < 26) { h.got = true; c.hp = Math.min(3, c.hp + 1); Snd.play("powerup"); spray(h.x, h.y, 10, ["#ff5a7a", "#ffffff"]); }
      for (const q of L.checkpoints) if (q.x < D.land[0] && Math.abs(q.x * TILE + 8 - c.x) < 34 && Math.abs(q.y * TILE + 16 - c.y) < 74 && !q.on) { q.on = true; env.game.checkpoint = q.x; Snd.play("check"); c.hp = 3; L.popups.push({ x: q.x * TILE, y: q.y * TILE - 8, text: "CHECK!", t: 0 }); }
      return !!S.sub;
    }
    function launch(dt, S, p) { // ドカーン! → ふしぎな しま
      const u = S.launch, L = env.L, x1 = S.D.land[0] * TILE; u.t += dt; const k = Math.min(1, u.t / u.d); u.x = u.x0 + (x1 - u.x0) * k; u.y = u.y0 + (S.D.land[1] * TILE - 14 - u.y0) * k - Math.sin(k * Math.PI) * 190; if (u.t < 1.6) { L.shake = 0.15; spray(u.x0 + rnd(30), WY, 3, ["#ff7a2a", "#ffffff", "#8ae0ff", "#ffd23a"], 260, 500); }
      place(p, u); fn.collectCoins({ x: u.x - 20, y: u.y - 20, w: 40, h: 40 });
      if (k >= 1) { S.launch = null; S.landed = true; S.wreck = { x: x1, y: S.D.land[1] * TILE }; p.hidden = false; p.x = x1 - 9; p.y = S.D.land[1] * TILE - 60; p.vy = -230; p.vx = 60; Snd.play("kingLand"); L.shake = 0.4; spray(x1, p.y + 40, 24, ["#f2cc84", "#ffffff"], 180, 400); say("ここは どこだポ…? ふしぎな しまだポ!", 4); env.game.checkpoint = null; const q = L.checkpoints.find((v) => v.x >= S.D.land[0]); if (q) { q.on = true; env.game.checkpoint = q.x; } }
      return true;
    }

    function update(dt) {
      const L = env.L, S = L.sensui, D = S.D, c = S.sub, M = env.umi; S.t += dt; if (S.says && (S.says.t -= dt) <= 0) S.says = null; for (const b of S.boom) b.t += dt; S.boom = S.boom.filter((b) => b.t < 0.45); if (env.game.mode !== "play") return;
      const bang = (x, y) => { S.boom.push({ x, y, t: 0 }); Snd.play("explode"); L.shake = 0.25; spray(x, y, 16, ["#ffffff", "#ffd23a", "#8ae0ff"]); for (const m of S.mines) if (!m.dead && Math.hypot(m.x - x, m.y - y) < 46) { m.dead = true; bang(m.x, m.y); } };
      for (const m of S.mines) { m.y = m.y0 + Math.sin(S.t * 1.6 + m.k) * 6; if (!m.dead && c && Math.hypot(m.x - c.x, (m.y - c.y) * 1.25) < 25) { m.dead = true; bang(m.x, m.y); hurt(c, m.x, m.y); if (!S.sub) return; } }
      for (const f of S.fish) { if (f.dead) continue; f.t += dt; f.x = f.x0 + Math.sin(f.t * 0.8) * f.r; f.dir = Math.cos(f.t * 0.8) > 0 ? 1 : -1; f.yy = f.y + Math.sin(f.t * 2.3) * 5; if (c && Math.hypot(f.x - c.x, (f.yy - c.y) * 1.2) < 29) { hurt(c, f.x, f.yy); if (!S.sub) return; } }
      // ---- ウツボ・タコツボ グミ・プロペットン
      for (const e of S.eels) { const q = M.eelUpdate(e, dt, true); if (q && c && c.x + 15 > q.x && c.x - 15 < q.x + q.w && c.y + 9 > q.y && c.y - 9 < q.y + q.h) { hurt(c, e.cx, q.y + q.h - 8); if (!S.sub) return; } }
      for (const g of S.gumis) { if (g.dead) continue; g.t += dt; g.ow = Math.max(0, g.ow - dt); const nx = g.x + g.dir * 20 * dt, f = nx + g.dir * 8; if (solid(f, g.y - 6) || !solid(f, g.y + 4)) g.dir *= -1; else g.x = nx; if (c && Math.abs(g.x - c.x) < 23 && Math.abs(g.y - 9 - c.y) < 18) { hurt(c, g.x, g.y + 4); if (!S.sub) return; } }
      for (const u of S.unis) { const hs = M.uniUpdate(u, dt, c ? c.x : -999, c ? c.y : -999); if (c) for (const [x, y, r] of hs) if (Math.hypot((x - c.x) * 0.72, y - c.y) < r + 9) { hurt(c, x, y + 1); if (!S.sub) return; break; } }
      for (const f of S.ikas) { if (f.dead) continue; f.t += dt; f.push -= dt; if (c && f.push <= -2.6 && Math.abs(c.x - f.x) < 130) { f.push = 0.6; f.vx = Math.sign(c.x - f.x) * 55; } f.vx *= Math.pow(0.35, dt); f.x += f.vx * dt + (f.hx - f.x) * Math.min(1, dt * 0.25); f.y = f.hy + Math.sin(f.t * 1.6) * 20; if (c && Math.abs(f.x - c.x) < 22 && Math.abs(f.y - c.y) < 17) { hurt(c, f.x, f.y); if (!S.sub) return; } }
      for (const s of S.shots) { const u = S.unis.find((q) => !q.dead && Math.hypot(q.x - s.x, q.y - 9 - s.y) < 17), f = S.ikas.find((q) => !q.dead && Math.abs(q.x - s.x) < 13 && Math.abs(q.y - s.y) < 14); if (u) { u.dead = s.dead = true; Snd.play("stomp"); spray(u.x, u.y - 9, 16, ["#6a3aa8", "#c8a0ff", "#ffffff"]); fn.addScore(300, u.x, u.y - 22); } else if (f) { f.dead = s.dead = true; Snd.play("stomp"); spray(f.x, f.y, 14, ["#ff8ad8", "#7ad0ff", "#ffffff"]); fn.addScore(200, f.x, f.y - 14); } }
      const zone = c && !S.magma && D.props.find(([a, b]) => c.x > a * TILE && c.x < b * TILE);
      if (zone && (S.pcd -= dt) <= 0) { const x = L.cam + W + 26, free = (y) => [-14, 0, 14].every((q) => !solid(x, y + q) && !solid(x - 30, y + q)) && y > WY + 26; let y = null; for (let q = 0; q < 90 && y === null; q += 8) for (const v of [c.y + q, c.y - q]) if (y === null && free(v)) y = v; if (y === null) S.pcd = 0.4; else { S.pcd = zone[2]; S.props.push({ x, y, t: 0, warn: 0.9 }); Snd.play("select"); } }
      for (const r of S.props) { r.t += dt; if (r.warn > 0) { r.warn -= dt; r.x = L.cam + W + 26; continue; } r.x -= 92 * dt; if (c && r.x > c.x + 30) r.y += Math.max(-20, Math.min(20, c.y - r.y)) * dt; if (Math.floor(r.t * 14) !== Math.floor((r.t - dt) * 14)) L.particles.push({ x: r.x + 24, y: r.y + rnd(8), vx: 20, vy: rnd(10), g: -50, t: 0, life: 0.6, color: "#d8f4ff", size: 2 }); if (r.x < L.cam - 50) r.dead = true; else if (solid(r.x - 18, r.y)) { r.dead = true; bang(r.x - 10, r.y); } else if (c && Math.abs(r.x - c.x) < 34 && Math.abs(r.y - c.y) < 16) { r.dead = true; bang(r.x, r.y); hurt(c, r.x, r.y); if (!S.sub) return; } }
      for (const s of S.shots) { const r = S.props.find((q) => !q.dead && !(q.warn > 0) && Math.abs(q.x - s.x) < 22 && Math.abs(q.y - s.y) < 12), g = S.gumis.find((q) => !q.dead && Math.abs(q.x - s.x) < 13 && s.y > q.y - 24 && s.y < q.y + 2), e = S.eels.find((q) => q.st !== "ouch" && q.out > 6 && Math.abs(q.cx - s.x) < 12 && s.y > q.y - 4 && s.y < q.y + q.out + 6);
        if (r) { r.dead = s.dead = true; bang(r.x, r.y); fn.addScore(300, r.x, r.y - 8); } else if (e) { s.dead = true; M.eelOuch(e); fn.addScore(200, e.cx, e.y + 20); } else if (g) { s.dead = true; if (g.pot) { g.pot = false; g.ow = 0.4; M.potBreak(g.x, g.y - 14); fn.addScore(100, g.x, g.y - 20); } else { g.dead = true; Snd.play("stomp"); spray(g.x, g.y - 8, 12, ["#2fc0a8", "#a8fff0", "#ffffff"]); fn.addScore(200, g.x, g.y - 20); } } }
      S.shots = S.shots.filter((s) => !s.dead); S.props = S.props.filter((r) => !r.dead);
      for (const s of S.shots) { s.t += dt; s.x += s.vx * dt; const m = S.mines.find((q) => !q.dead && Math.hypot(q.x - s.x, q.y - s.y) < 17), f = S.fish.find((q) => !q.dead && Math.hypot(q.x - s.x, q.yy - s.y) < 21), r = D.rocks.find((q) => !q.gone && s.x > q[0] * TILE - 4 && s.x < (q[2] + 1) * TILE + 4 && s.y > q[1] * TILE - 4 && s.y < (q[3] + 1) * TILE + 4);
        if (m) { m.dead = true; bang(m.x, m.y); s.dead = true; fn.addScore(200, m.x, m.y); } else if (f) { f.dead = true; s.dead = true; Snd.play("stomp"); spray(f.x, f.yy, 16, ["#b06ae0", "#ffe14a", "#ffffff"]); fn.addScore(500, f.x, f.yy); }
        else if (r) { s.dead = true; for (let y = r[1]; y <= r[3]; y++) for (let x = r[0]; x <= r[2]; x++) { L.tiles[y * L.cols + x] = 0; spray(x * TILE + 8, y * TILE + 8, 4, ["#a8988a", "#6a5a58", "#e0d0c0"], 120, 200); } r.gone = true; Snd.play("brick"); L.shake = 0.2; } else if (solid(s.x, s.y) || s.t > 1.1) { s.dead = true; spray(s.x, s.y, 4, ["#ffffff", "#8ae0ff"], 60); } }
      S.shots = S.shots.filter((s) => !s.dead);
      // ---- 海の 火山
      if (!S.magma && c && c.x > D.chamber[0] * TILE && c.y > D.chamber[1] * TILE) { S.magma = { y: D.chamber[2] * TILE, t: 0 }; Snd.play("gogogo"); L.shake = 0.8; say("ゴゴゴゴ… ふんかするポ! 上へ にげろ〜!!", 4); }
      const g = S.magma; if (g && c) { g.t += dt; if (g.t > 1.8) { g.y -= 54 * dt; g.y = Math.min(g.y, c.y + 190); } if (Math.floor(g.t * 2) !== Math.floor((g.t - dt) * 2)) L.shake = 0.18; if (Math.floor(g.t / 2.6) !== Math.floor((g.t - dt) / 2.6)) Snd.play("gogogo"); if (c.y + 8 > g.y) { hurt(c, c.x, c.y + 20); c.vy = -260; if (!S.sub) return; }
        S.ft -= dt; if (g.t > 2 && S.ft <= 0) { S.ft = 1.25; const x = c.x + rnd(150), y = L.camY - 10; S.fall.push({ x, y, r: 6 + Math.random() * 4, t: 0 }); }
        if (c.y < D.shaft * TILE && c.x > D.chamber[0] * TILE) { S.launch = { t: 0, d: 2.7, x0: c.x, y0: c.y, x: c.x, y: c.y }; S.sub = null; S.fall = []; Snd.play("dokkan"); Snd.play("explode"); L.shake = 1; say("ドッカ〜〜ン!! ひゃっほ〜!!", 2.6); } }
      for (const f of S.fall) { f.t += dt; f.y += 78 * dt; if (S.sub && Math.hypot(f.x - c.x, f.y - c.y) < f.r + 13) { f.dead = true; hurt(c, f.x, f.y); if (!S.sub) return; } for (const s of S.shots) if (Math.hypot(f.x - s.x, f.y - s.y) < 16) { f.dead = true; s.t = 9; } if (f.dead) spray(f.x, f.y, 8, ["#8a7a78", "#ff7a2a"]); if (f.y > L.camY + H + 30) f.dead = true; } S.fall = S.fall.filter((f) => !f.dead);
    }

    // ---------------------------------------------------------------- え
    const depth = (y) => Math.max(0, Math.min(1, (y - 300) / 420));
    function back() { // 海の 中の けしき (画面の 座標)
      const L = env.L, S = L.sensui, cam = Math.round(L.cam), cy = Math.round(L.camY), t = S.t, s = WY - cy; if (s > H) return; const hot = S.magma ? Math.min(1, S.magma.t / 3) * 0.6 : 0;
      for (let y = Math.max(0, s); y < H; y += 8) { const k = depth(y + cy), c = [Math.round(58 - 44 * k), Math.round(160 - 128 * k), Math.round(226 - 138 * k)]; R(0, y, W, 8, mix(c, [150, 40, 40], hot * (0.35 + (y / H) * 0.65))); }
      if (cy < 330) { ctx.globalAlpha = 0.14 * (1 - cy / 330); for (let k = 0; k < 6; k++) { const x = ((k * 83 - cam * 0.2) % 480 + 480) % 480 - 40; for (let q = Math.max(0, s); q < H; q += 4) R(x + (q - s) * 0.35, q, 16 + (q - s) * 0.12, 4, "#ffffff"); } ctx.globalAlpha = 1; }
      for (const [par, h, col] of [[0.25, 70, [30, 100, 160]], [0.45, 46, [22, 74, 128]]]) for (let x = 0; x < W; x += 6) { const wx = Math.floor((x + cam * par) / 6), q = h * (0.5 + 0.3 * Math.sin(wx * 0.13) + 0.25 * Math.sin(wx * 0.31 + par * 9)); const y = H - q - (par * 40) + (cy > 420 ? 0 : (420 - cy) * 0.25); if (y < H) R(x, Math.max(s, y), 6, H, mix(col, [14, 20, 60], depth(cy + 100))); }
      for (let k = 0; k < 12; k++) { const y = H - ((t * (14 + k % 4 * 6) + k * 71) % (H + 30)), x = ((k * 97 - cam * 0.6) % W + W) % W + Math.sin(t * 2 + k) * 3; if (y > s + 4) { ell(x, y, 1 + k % 3, 1 + k % 3, "rgba(200,240,255,0.5)"); } }
    }
    function rock(cam, cy) { // 海の 中の 岩 (GROUND の 上から かく)
      const L = env.L, c0 = Math.floor(cam / TILE), r0 = Math.max(13, Math.floor(cy / TILE)); for (let r = r0; r <= r0 + 15 && r < L.rows; r++) for (let c = c0; c <= c0 + 25; c++) { if (fn.tileAt(c, r) !== fn.GROUND) continue; const x = c * TILE - cam, y = r * TILE, k = depth(y), h = hash(c, r), a = mix([176, 150, 112], [66, 50, 78], k * 1.2), hi = mix([232, 208, 150], [110, 88, 124], k * 1.2), lo = mix([128, 102, 84], [38, 28, 54], k * 1.2); R(x, y, 16, 16, a); R(x + h * 9, y + 3 + h * 5, 5, 2, lo); R(x + 9 - h * 7, y + 11, 6, 2, lo); if (h > 0.6) R(x + 3, y + 7, 3, 2, hi);
        const up = !fn.isSolid(fn.tileAt(c, r - 1)), dn = !fn.isSolid(fn.tileAt(c, r + 1)), lf = !fn.isSolid(fn.tileAt(c - 1, r)), rt = !fn.isSolid(fn.tileAt(c + 1, r)); if (up) { R(x, y, 16, 2, O); R(x, y + 2, 16, 3, hi); if (h > 0.72) { const q = Math.round(Math.sin(env.L.sensui.t * 1.6 + c) * 2), col = k < 0.45 ? ["#3aa86a", "#ff7a9a", "#ffb03a"][c % 3] : "#5a7ab8"; for (let d = 0; d < 11; d += 2) R(x + 6 + q * d / 10, y - d, 3, 2, col); } } if (dn) { R(x, y + 14, 16, 2, O); R(x, y + 12, 16, 2, lo); if (h > 0.55) for (let d = 0; d < 8; d++) R(x + 4 + d / 2, y + 16 + d, 8 - d, 1, d > 5 ? O : lo); } if (lf) { R(x, y, 2, 16, O); R(x + 2, y + 2, 2, 12, hi); } if (rt) R(x + 14, y, 2, 16, O); }
    }
    function submarine(x, y, dir, t, o = {}) { // ポポ せんすいかん (右むき)
      ctx.save(); ctx.translate(Math.round(x), Math.round(y)); if (dir < 0) ctx.scale(-1, 1); if (o.a) ctx.rotate(o.a); const f = Math.floor(t * 14) % 2; R(-25, -3 - (f ? 5 : 2), 3, f ? 13 : 7, "#e0e4f0"); R(-23, -1, 5, 5, O); ell(0, 1, 20, 12, O); ell(0, 1, 19, 11, "#ff69b4"); ell(-2, -4, 14, 4, "#ffa8d4"); for (let q = -15; q <= 15; q++) R(q, 6 + (Math.abs(q) > 12 ? -1 : 0), 1, 3, "#c83a86"); R(-7, -17, 13, 7, O); R(-6, -16, 11, 6, "#ff8ac4"); R(-1, -24, 3, 8, O); R(0, -24, 8, 4, O); R(0, -23, 7, 2, "#ffd23a"); R(-21, -8, 7, 5, O); R(-20, -7, 5, 3, "#ffd23a"); ell(6, 1, 9, 9, O); ell(6, 1, 8, 8, "#ffd23a"); ell(6, 1, 7, 7, "#bfeeff"); ell(7, 3, 5, 5, "#ff69b4"); ell(8, 2, 3, 3, "#ffffff"); R(9, 1, 2, 3, O); R(4, -4, 1, 3, "#8a4ad8"); R(9, -4, 1, 3, "#8a4ad8"); R(2, -4, 3, 2, "#ffffff"); ell(19, 2, 2, 2, "#fffbd0"); ctx.restore();
    }
    function mine(x, y, t) { R(x - 1, y + 9, 1, 30, "rgba(20,20,40,0.6)"); for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4; R(x + Math.cos(a) * 11 - 2, y + Math.sin(a) * 11 - 2, 5, 5, O); R(x + Math.cos(a) * 11 - 1, y + Math.sin(a) * 11 - 1, 3, 3, "#c8ccd8"); } ell(x, y, 10, 10, O); ell(x, y, 9, 9, "#4a5068"); ell(x - 3, y - 4, 3, 2, "#8a92a8"); R(x - 4, y - 1, 9, 6, "#ffc82a"); A.drawText(ctx, "K", x + 1, y - 1, O, { align: "center" }); ell(x, y - 8, 2, 2, Math.floor(t * 3) % 2 ? "#ff3a3a" : "#7a1a1a"); }
    function angler(x, y, dir, t) { // アンコウ
      ctx.save(); ctx.translate(Math.round(x), Math.round(y)); if (dir < 0) ctx.scale(-1, 1); const q = Math.sin(t * 9) * 3; for (let d = 0; d < 9; d++) R(-15 - d, -d * 0.8 + q * d / 9, 2, d * 1.6 + 2, d > 7 ? O : "#8a4ac0"); ell(0, 0, 16, 13, O); ell(0, 0, 15, 12, "#7a3ab0"); ell(-2, 5, 11, 5, "#a86ad8"); R(3, 2, 13, 8, O); R(4, 4, 11, 5, "#3a1030"); for (let k = 0; k < 4; k++) { R(4 + k * 3, 3, 2, 3, "#ffffff"); R(5 + k * 3, 7, 2, 3, "#ffffff"); } ell(6, -5, 4, 4, "#ffffff"); R(7, -6, 2, 4, O); R(2, -10, 8, 2, O); for (let k = 0; k < 9; k++) R(2 + k * 1.7, -13 - Math.sin(k / 8 * 3) * 6, 2, 2, O); ell(18, -11, 5, 5, "rgba(255,240,120,0.4)"); ell(18, -11, 3, 3, "#fff6a0"); ctx.restore();
    }
    function draw() {
      const L = env.L, S = L.sensui, D = S.D, cam = Math.round(L.cam), cy = L.camY, t = S.t, on = (x, m = 40) => x - cam > -m && x - cam < W + m; rock(cam, cy);
      for (const q of D.rocks) if (!q.gone) for (let y = q[1]; y <= q[3]; y++) for (let x = q[0]; x <= q[2]; x++) { const X = x * TILE - cam, Y = y * TILE; if (X < -16 || X > W) continue; R(X, Y, 16, 16, O); R(X + 1, Y + 1, 14, 14, "#a8988a"); R(X + 1, Y + 1, 14, 2, "#d8c8b4"); R(X + 1, Y + 13, 14, 2, "#7a6a62"); for (let d = 0; d < 10; d++) R(X + 4 + (d * 5 + x) % 7, Y + 3 + d, 1, 2, "#4a3a3a"); }
      for (const v of D.vents) { const x = v[0] * TILE + 8 - cam, y1 = v[1] * TILE, h = v[2] * TILE; if (x < -40 || x > W + 40) continue; for (let d = 0; d < 9; d++) R(x - 8 - d, y1 - 9 + d, 17 + d * 2, 1, d ? "#5a3a48" : O); R(x - 6, y1 - 9, 13, 3, "#ff7a2a"); for (let k = 0; k < h / 9; k++) { const u = (k * 9 + t * 130) % h, r = 3 + (k * 7) % 5, q = Math.sin(u * 0.07 + k) * 11; ctx.globalAlpha = 0.75 * (1 - u / h * 0.5); ell(x + q, y1 - 8 - u, r + 1, r + 1, "#ffffff"); ell(x + q, y1 - 8 - u, r, r, u < 50 ? "#ffc8a0" : "#a8e4ff"); R(x + q - r / 2, y1 - 9 - u - r / 2, 2, 2, "#ffffff"); ctx.globalAlpha = 1; } }
      for (const m of S.mines) if (!m.dead && on(m.x)) mine(m.x - cam, m.y, t); for (const f of S.fish) if (!f.dead && on(f.x)) angler(f.x - cam, f.yy || f.y, f.dir, f.t);
      for (const e of S.eels) env.umi.eelDraw(e, cam);
      for (const u of S.unis) env.umi.uniDraw(u, cam); for (const f of S.ikas) if (!f.dead && on(f.x)) env.umi.ika(f.x - cam, f.y, f.t);
      for (const g of S.gumis) if (!g.dead && on(g.x)) { const x = Math.round(g.x - 8 - cam), y = Math.round(g.y - 16 - (g.ow > 0 ? 3 : 0)), fr = Math.floor(g.t * 5) % 2; ctx.drawImage(fn.gumi()[fr][g.dir > 0 ? "r" : "l"], x, y); if (g.pot) env.umi.pot(x, y + fr); }
      for (const r of S.props) { if (r.warn > 0) { if (Math.floor(r.warn * 10) % 2) { R(W - 17, r.y - 8, 13, 15, O); R(W - 16, r.y - 7, 11, 13, "#ffd23a"); R(W - 12, r.y - 5, 3, 6, "#e83a3a"); R(W - 12, r.y + 2, 3, 2, "#e83a3a"); } } else env.umi.prop(r.x - cam, r.y, r.t); }
      for (const h of S.hearts) if (!h.got && on(h.x)) { const x = h.x - cam, y = h.y + Math.sin(t * 3) * 2; ell(x, y, 11, 11, "rgba(255,255,255,0.35)"); heart(x, y, true); }
      for (const f of S.fall) { ell(f.x - cam, f.y, f.r + 1, f.r + 1, O); ell(f.x - cam, f.y, f.r, f.r, "#7a5a58"); ell(f.x - cam - 2, f.y - 2, f.r / 2, f.r / 2, "#a87a70"); R(f.x - cam, f.y + 2, 3, 2, "#ff7a2a"); }
      for (const s of S.shots) { ell(s.x - cam, s.y, 5, 5, "#ffffff"); ell(s.x - cam, s.y, 4, 4, "#6ad8ff"); R(s.x - cam - 2, s.y - 2, 2, 2, "#ffffff"); }
      const g = S.magma; if (g && !S.landed) { const y = Math.round(g.y), x0 = D.chamber[0] * TILE - cam - 60; for (let x = Math.max(0, x0); x < W; x += 2) { const c = Math.floor((x + cam) / TILE); let q = y + Math.sin((x + cam) * 0.08 + t * 4) * 3; q = Math.max(q, cy - 4); for (let r = Math.floor(q / TILE); r * TILE < cy + H + 4; r++) { if (r > 12 && fn.isSolid(fn.tileAt(c, r))) continue; const a = Math.max(q, r * TILE), b = (r + 1) * TILE; if (b > a) R(x, a, 2, b - a, (hash(c, r) + t * 0.6) % 1 > 0.7 ? "#ff8a2a" : "#f0501a"); } if (!solid(x + cam, q + 2)) { R(x, q, 2, 3, "#ffe06a"); } } }
      const u = S.launch; if (u) { const x = u.x0 - cam, k = Math.min(1, u.t / 0.35) * (u.t > 1.7 ? Math.max(0, 1 - (u.t - 1.7) / 0.7) : 1), top = WY - 230 * k; for (let y = top; y < WY + 80; y += 4) { const w = 26 + Math.sin(y * 0.12 + t * 22) * 5 + (y - top < 20 ? 8 : 0); R(x - w, y, w * 2, 4, "#c84018"); R(x - w * 0.75, y, w * 1.5, 4, "#ff8a2a"); R(x - w * 0.4, y, w * 0.8, 4, "#ffe06a"); } for (let q = 0; q < 14; q++) ell(x + Math.sin(q * 2.1 + t * 9) * 42, WY - (q * 37 + t * 200) % 200 * k, 5, 5, q % 2 ? "#ffffff" : "#8ae0ff"); submarine(u.x - cam, u.y, 1, t, { a: (u.t / u.d) * Math.PI * 4 - 0.6 }); }
      if (!S.sub && !S.landed && !u && !env.player.hidden) { const b = Math.sin(t * 2) * 2; submarine(S.park.x - cam, S.park.y - 4 + b, 1, 0); A.drawText(ctx, "GO!", S.park.x - cam, S.park.y - 48 + b, "#ffe14a", { align: "center", outline: O }); }
      const c = S.sub; if (c && !(c.inv > 0 && Math.floor(c.inv * 14) % 2)) submarine(c.x - cam, c.y, c.dir, c.t, { a: c.tilt }); if (S.wreck) { submarine(S.wreck.x - cam - 8, S.wreck.y - 8, 1, 0, { a: 0.35 }); for (let k = 0; k < 3; k++) { const v = (t * 0.6 + k / 3) % 1; ctx.globalAlpha = 0.6 * (1 - v); ell(S.wreck.x - cam - 12 + k * 4, S.wreck.y - 22 - v * 26, 3 + v * 5, 3 + v * 4, "#a8a8b8"); ctx.globalAlpha = 1; } }
      for (const b of S.boom) { const r = 8 + b.t * 60; ctx.globalAlpha = 1 - b.t / 0.45; ell(b.x - cam, b.y, r, r, "#ffd23a"); ell(b.x - cam, b.y, r * 0.6, r * 0.6, "#ffffff"); ctx.globalAlpha = 1; }
    }
    function heart(x, y, on) { for (const [g, c] of [[1, O], [0, on ? "#ff4a6a" : "#5a4a5a"]]) { ell(x - 3, y - 2, 3 + g, 3 + g, c); ell(x + 3, y - 2, 3 + g, 3 + g, c); for (let k = 0; k < 7 + g; k++) R(x - 6 - g + k, y - 1 + k, 13 + g * 2 - k * 2, 1, c); } if (on) R(x - 5, y - 4, 2, 2, "#ffd0d8"); }
    function front() { // 水の いろと、ふかい 海の くらさ
      const L = env.L, S = L.sensui, cam = Math.round(L.cam), cy = Math.round(L.camY), t = S.t; for (let x = 0; x < W; x += 2) { const c = Math.floor((x + cam) / TILE); if (WY > cy - 6 && WY < cy + H && !solid(x + cam, WY + 4)) { const q = Math.sin((x + cam) * 0.08 + t * 2.6) * 1.6; R(x, WY + q - 2, 2, 3, "#e8fbff"); R(x, WY + q + 1, 2, 2, "#8ad8f4"); } }
      const k = depth(cy + 90) * (S.magma ? Math.max(0.35, 1 - S.magma.t / 2.5) : 1) * 0.8; if (k < 0.04 || S.launch || S.landed) return; if (!darkC) { darkC = document.createElement("canvas"); darkC.width = W; darkC.height = H; } const g = darkC.getContext("2d"); g.globalCompositeOperation = "source-over"; g.clearRect(0, 0, W, H); g.fillStyle = `rgba(6,6,30,${k})`; g.fillRect(0, 0, W, H); g.globalCompositeOperation = "destination-out";
      const hole = (x, y, r, a = 1) => { if (x < -r || x > W + r || y < -r || y > H + r) return; const q = g.createRadialGradient(x, y, r * 0.15, x, y, r); q.addColorStop(0, `rgba(0,0,0,${a})`); q.addColorStop(1, "rgba(0,0,0,0)"); g.fillStyle = q; g.fillRect(x - r, y - r, r * 2, r * 2); };
      const c = S.sub; if (c) { const x = c.x - cam, y = c.y - cy; hole(x, y, 62); const q = g.createRadialGradient(x, y, 10, x, y, 190); q.addColorStop(0, "rgba(0,0,0,0.95)"); q.addColorStop(1, "rgba(0,0,0,0)"); g.fillStyle = q; g.beginPath(); g.moveTo(x, y); g.lineTo(x + c.dir * 190, y - 78); g.lineTo(x + c.dir * 190, y + 78); g.fill(); }
      for (const f of S.fish) if (!f.dead) hole(f.x + f.dir * 18 - cam, (f.yy || f.y) - 11 - cy, 34, 0.9); for (const e of S.eels) if (e.st !== "in") hole(e.cx - cam, e.y + e.out / 2 - cy, 42, 0.9); for (const u of S.unis) { if (!u.dead) hole(u.x - cam, u.y - 9 - cy, u.st === "warn" ? 50 : 30, 0.85); for (const s of u.sp) hole(s.x - cam, s.y - cy, 18, 0.9); } for (const f of S.ikas) if (!f.dead) hole(f.x - cam, f.y - cy, 84 + Math.sin(f.t * 4) * 5, 1); for (const g of S.gumis) if (!g.dead) hole(g.x - cam, g.y - 10 - cy, 26, 0.75); for (const r of S.props) hole((r.warn > 0 ? W - 10 : r.x - 14 - cam), r.y - cy, r.warn > 0 ? 24 : 44, 0.95); for (const v of S.D.vents) hole(v[0] * TILE + 8 - cam, v[1] * TILE - 20 - cy, 60, 0.8); for (const m of S.mines) if (!m.dead) hole(m.x - cam, m.y - cy, 24, 0.7); for (const q of L.checkpoints) hole(q.x * TILE + 8 - cam, q.y * TILE + 8 - cy, 36, 0.8); for (const h of S.hearts) if (!h.got) hole(h.x - cam, h.y - cy, 26, 0.8); for (const s of S.shots) hole(s.x - cam, s.y - cy, 26, 0.8); if (S.magma) hole(W / 2, S.magma.y - cy + 40, 260, 0.9); ctx.drawImage(darkC, 0, cy);
      if (cy > 330) for (let i = 0; i < 7; i++) { const x = ((i * 67 + t * (9 + i % 3 * 4) - cam * 0.4) % 460 + 460) % 460 - 40, y = 40 + (i * 53) % 150 + Math.sin(t * 1.3 + i) * 8 + cy, k = (Math.sin(t * 2 + i) + 1) / 2, q = k < 0.5 ? "#ff8ad8" : "#7ad0ff"; if (solid(x + cam, y) || solid(x + cam, y + 7) || solid(x + cam, y - 6)) continue; ctx.globalAlpha = 0.12; ell(x, y, 9, 9, q); ctx.globalAlpha = 0.55; ell(x, y - 2, 2, 3, q); R(x - 3, y - 5, 7, 1, q); for (const d of [-2, 0, 2]) R(x + d, y + 2, 1, 3 + (Math.floor(t * 4 + i) % 2), q); ctx.globalAlpha = 1; } // とおくの 小さな ピカイカの むれ
    }
    function hud() {
      const S = env.L.sensui, c = S.sub; if (c) for (let k = 0; k < 3; k++) heart(20 + k * 17, 40, k < c.hp); if (S.says) { ctx.globalAlpha = 0.72; R(0, H - 27, W, 22, "#0e1a3a"); ctx.globalAlpha = 1; fn.say(S.says.s, W / 2, H - 22); }
    }
    return { init, ride, update, back, draw, front, hud, submarine, angler, mine };
  }
  window.PopoSensui = { create };
})();
