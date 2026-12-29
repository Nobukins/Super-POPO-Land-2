// 7-3 トロッコで GO! マグマこうざん
//   トロッコに のると レールの 上を 自動で 走る。→ はやく / ← ゆっくり / A ジャンプ / ↓ しゃがむ (ひくい はり)
//   レールが 切れている 所は とびこえる。上の レール・下の レール (わかれ道) は ジャンプで えらぶ
//   うしろから 敵の トロッコ (ボム・ハナビー): 「!」が 出たら ジャンプ。上から ふめる
//   さいごは こうざんが くずれて 大だっしゅつ! ほうせきを ぜんぶ とると 1UP
// levels.js で b.kouzan = { exit, legs: [{ x0, x1, rails: [[[x, y], …], …], chasers: [[x, しゅるい]], fall, fin }], items: [[しゅるい, x, y か しゅるい]], work: [[x, y]], dj: [[なん本めの コース, はじめ, おわり, セリフ]], djEnd: [DJが まつ x, トンネルの x] } (マス)
(() => {
  "use strict";
  function create(env) {
    const { ctx, W, H, A, Input, Snd, TILE, fn } = env, O = A.OUTLINE, LAVA = 12 * TILE + 6, STAND = 26, DUCK = 15;
    const R = (x, y, w, h, c) => { ctx.fillStyle = c; ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); };
    const ell = (x, y, rx, ry, c) => { for (let d = -Math.floor(ry); d <= ry; d++) { const q = Math.round(rx * Math.sqrt(Math.max(0, 1 - (d / (ry + 0.5)) ** 2))); R(x - q, y + d, q * 2 + 1, 1, c); } };
    const rnd = (n) => (Math.random() - 0.5) * n, hash = (a, b = 0) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };
    const HOP = { bomb: 0, hanabi: 1 }, FIRE = ["#ff5a8a", "#ffd23a", "#5ae0ff", "#8aff7a", "#ffffff"];

    // ---------------------------------------------------------------- レール
    const inRail = (r, x) => x >= r[0][0] * TILE && x <= r[r.length - 1][0] * TILE;
    function yOn(r, x) { let i = 0; while (i < r.length - 2 && x > r[i + 1][0] * TILE) i++; const [x0, y0] = r[i], [x1, y1] = r[i + 1], u = Math.max(0, Math.min(1, (x / TILE - x0) / (x1 - x0))); return (y0 + (y1 - y0) * u * u * (3 - 2 * u)) * TILE; }
    const slope = (r, x) => (yOn(r, x + 5) - yOn(r, x - 5)) / 10;
    const railsAt = (S, x) => S.rails.filter((r) => inRail(r, x));
    const low = (S, x) => railsAt(S, x).reduce((b, r) => (!b || yOn(r, x) > yOn(b, x) ? r : b), null);

    function init(lv) {
      const D = lv.kouzan, L = env.L, g = env.game; L.kouzan = null; if (!D) return;
      if (g.checkpoint === null || !g.gemGot) g.gemGot = {};
      const S = L.kouzan = { t: 0, D, on: false, legs: D.legs.map((l) => ({ ...l, a: l.x0 * TILE, b: l.x1 * TILE, seen: {} })), rails: D.legs.flatMap((l) => l.rails), leg: null, rail: null, air: false, vy: 0, px: 0, ang: 0, slow: 0, buf: 0, coy: 0, combo: 0, clack: 0, chase: [], fires: [], wall: null, parked: [], wreck: null, msg: null };
      S.items = D.items.map(([type, x, k], i) => {
        const X = x * TILE, up = k === "up", rs = railsAt(S, X), r = up ? rs.reduce((b, q) => (!b || yOn(q, X) < yOn(b, X) ? q : b), null) : low(S, X);
        return { type, id: i, kind: k, x: X, rail: r, y: type === "gem" ? k * TILE : r ? yOn(r, X) : 10 * TILE, t: i * 0.6, st: "ok", vy: 0, got: type === "gem" && !!g.gemGot[i] };
      });
      S.gems = S.items.filter((q) => q.type === "gem").length;
    }
    const pop = (x, y, text) => env.L.popups.push({ x, y, text, t: 0 });
    const spark = (x, y, n) => { for (let k = 0; k < n; k++) env.L.particles.push({ x, y, vx: -60 - Math.random() * 130, vy: -20 - Math.random() * 110, g: 420, t: 0, life: 0.35, color: k % 3 ? "#ffd23a" : "#ffffff", size: 2 }); };
    const chips = (x, y, n, cols) => { for (let k = 0; k < n; k++) env.L.particles.push({ x: x + rnd(14), y: y + rnd(12), vx: rnd(220), vy: -60 - Math.random() * 160, g: 560, t: 0, life: 0.7, color: cols[k % cols.length], size: 3 }); };

    // ---------------------------------------------------------------- のる・走る (true = トロッコの 中)
    function ride(dt) {
      const L = env.L, S = L.kouzan, p = env.player, c = p.x + p.w / 2;
      if (!S.on) {
        const l = S.legs.find((q) => c >= q.a + 2 && c < q.b - 20); if (!l || p.y + p.h < 40) return false;
        const r = low(S, Math.max(c, l.a + 2)); if (!r) return false;
        S.on = true; S.leg = l; S.air = p.y + p.h < yOn(r, c) - 6; S.rail = S.air ? null : r; S.vy = S.air ? p.vy : 0; S.px = Math.max(50, p.vx); S.combo = 0; S.slow = 0; S.ang = 0;
        if (p.crouch) { p.y -= STAND - DUCK; p.h = STAND; p.crouch = false; }
        p.onLift = null; p.kickLock = 0; Snd.play("kingLand"); spark(c, p.y + p.h, 6);
        if (l.fall) { S.wall = { x: p.x - 300, v: 150, t: 0 }; Snd.play("gogogo"); L.shake = 0.8; S.msg = { t: 2.2, text: "にげろ〜!!" }; }
      }
      const l = S.leg, right = Input.held("right"), left = Input.held("left");
      let want = right ? 208 : left ? 122 : 165; S.slow = Math.max(0, S.slow - dt); if (S.slow > 0) want = 95;
      if (S.flying) want = 236;
      if (S.rail) want += slope(S.rail, c) * 95;
      S.px += (want - S.px) * Math.min(1, dt * 3.4); const f0 = p.y + p.h; p.x += S.px * dt; p.vx = S.px; p.facing = 1; const c1 = p.x + p.w / 2;
      if (c1 >= l.b) return getOff(S, p, l, c1);
      // ジャンプ
      S.buf = Input.pressed("jump") ? 0.13 : S.buf - dt; S.coy = S.air ? S.coy - dt : 0.1;
      const ramp = l.fin && c1 > (l.fin - 11) * TILE; // さいごの 坂は かってに とびだす
      if (S.buf > 0 && S.coy > 0 && !S.flying && !(ramp && S.rail)) {
        const sl = S.rail ? slope(S.rail, c1) * S.px : 0; if (p.crouch) stand(p);
        S.air = true; S.rail = null; S.vy = -400 + Math.max(-70, Math.min(0, sl * 0.6)); S.buf = 0; S.coy = 0; S.hold = true; Snd.play("jump"); spark(c1, f0, 5);
      }
      if (!S.air && !inRail(S.rail, c1)) { // レールの はし
        const e = S.rail[S.rail.length - 1][0] * TILE - 2; S.vy = Math.min(40, slope(S.rail, e - 6) * S.px * 0.75); S.air = true; S.hold = true; S.rail = null; if (p.crouch) stand(p);
        }
      if (l.fin && c1 > l.fin * TILE && !S.flying) { S.vy = -400; S.flying = true; S.coy = 0; S.wall = null; L.shake = 0.7; Snd.play("dokkan"); S.msg = { t: 1.8, text: "だっしゅつ!!" }; chips(c1, f0, 16, ["#ffd23a", "#ff7a2a", "#7a5a62"]); }
      if (S.air) {
        if (!Input.held("jump") && !S.flying) S.hold = false;
        const g = Input.held("down") && !S.flying ? 1900 : S.vy < 0 && !S.hold ? 1700 : 1080, b0 = p.y + p.h; S.vy = Math.min(400, S.vy + g * dt); p.y += S.vy * dt; const b1 = p.y + p.h; if (p.y < 4) { p.y = 4; S.vy = Math.max(0, S.vy); }
        if (S.vy > 0) { const r = railsAt(S, c1).find((q) => b0 <= yOn(q, c1 - S.px * dt) + 5 && b1 >= yOn(q, c1)); if (r) { S.rail = r; S.air = false; S.vy = 0; S.combo = 0; S.bump = 0.12; Snd.play("gatan"); spark(c1, yOn(r, c1), 8); } }
        if (S.air && p.y + p.h > LAVA + 8) { chips(c1, LAVA, 14, ["#ffd23a", "#ff7a2a", "#ff5a20"]); fn.die(true); return true; }
      }
      if (!S.air) {
        const duck = Input.held("down"); if (duck && !p.crouch) { p.crouch = true; p.h = DUCK; } else if (!duck && p.crouch) stand(p);
        p.y = yOn(S.rail, c1) - p.h; S.clack -= S.px * dt; if (S.clack < 0) { S.clack = 44; S.bump = 0.05; Snd.play("gatan"); } if (env.game.frame % 5 === 0) spark(c1 - 10, p.y + p.h - 1, 1);
      }
      S.bump = Math.max(0, (S.bump || 0) - dt); p.onGround = !S.air; p.vy = S.vy;
      const aim = S.air ? Math.max(-0.4, Math.min(0.4, S.vy * 0.0011)) : Math.atan(slope(S.rail, c1)); S.ang += (aim - S.ang) * Math.min(1, dt * 14);
      p.animT += dt; if (p.invuln > 0) p.invuln -= dt; if (p.star > 0) { p.star -= dt; if (p.star <= 0) { p.star = 0; Snd.playMusic(L.music); } }
      fn.collectCoins(p); hitItems(S, p, dt);
      if (env.game.mode === "play") hitChase(S, p);
      if (S.wall && env.game.mode === "play") { const w = S.wall; w.v += ((S.slow > 0 ? 150 : 158) - w.v) * dt; w.t += dt; w.x = Math.max(w.x + w.v * dt, p.x - Math.max(146, 300 - w.t * 110)); if (w.x > p.x - 14 && p.invuln <= 0) { fn.hurt(false); L.shake = 0.5; if (env.game.mode === "play") { w.x = p.x - 146; S.px = 230; } } }
      return true;
    }
    function stand(p) { p.crouch = false; p.y -= STAND - DUCK; p.h = STAND; }
    function getOff(S, p, l, x) { // えきに ついた
      const g = l.fin ? 0 : yOn(low(S, l.b - 1), l.b - 1); if (p.crouch) stand(p);
      S.on = false; S.leg = null; S.chase = []; S.wall = null; p.jumping = false; p.onGround = false; Snd.play("jump");
      if (S.flying) { S.flying = false; S.wreck = { x, y: p.y + 20, vx: 150, vy: S.vy - 60, t: 0, a: 0 }; p.vx = 150; p.vy = Math.min(S.vy, -120); return true; }
      if (p.y + p.h > g) p.y = g - p.h; p.vx = 110; p.vy = -190; S.parked.push({ x: l.b - 16, y: g }); spark(l.b - 10, g, 10); return true;
    }

    // ---------------------------------------------------------------- 物に あたる
    const hit = (p, x, y, w, h) => p.x + 2 < x + w && p.x + p.w - 2 > x && p.y + 2 < y + h && p.y + p.h > y;
    function stomped(S, p, q) { // 敵の トロッコを ふんだ
      q.st = "ko"; q.vy = -120; S.combo = Math.min(6, S.combo + 1); fn.addScore(300 * S.combo, q.x, q.y - 34); Snd.play("stomp"); chips(q.x, q.y - 12, 8, ["#8a90a4", "#ffd23a", "#5a5a6a"]);
      if (q.kind === "hanabi") S.fires.push({ x: q.x, y: q.y - 30, t: -0.55, r: 46, c: S.fires.length % 4 }); else { Snd.play("explode"); env.L.shake = 0.15; }
      if (!(p.star > 0)) { S.air = true; S.rail = null; S.vy = Input.held("jump") ? -390 : -270; S.hold = Input.held("jump"); if (p.crouch) stand(p); }
    }
    function cartHit(S, p, q) {
      if (q.st !== "ok" || !hit(p, q.x - 13, q.y - 31, 26, 30)) return;
      if (p.star > 0 || (S.air && S.vy > 0 && p.y + p.h < q.y - 14)) stomped(S, p, q); else fn.hurt(false);
    }
    function hitChase(S, p) { for (const q of S.chase) { cartHit(S, p, q); if (env.game.mode !== "play") return; } }
    function hitItems(S, p) {
      const L = env.L;
      for (const q of S.items) {
        if (q.st !== "ok" || Math.abs(q.x - p.x) > 70) continue;
        if (q.type === "gem") {
          if (!q.got && Math.abs(p.x + p.w / 2 - q.x) < 17 && Math.abs(p.y + p.h / 2 - q.y) < 25) {
            q.got = true; env.game.gemGot[q.id] = 1; Snd.play("coin"); fn.addScore(500, q.x, q.y - 14); for (let k = 0; k < 8; k++) fn.sparkle(q.x + Math.cos(k * 0.8) * 13, q.y + Math.sin(k * 0.8) * 13, "#ffffff");
            if (S.items.every((r) => r.type !== "gem" || r.got)) { S.msg = { t: 2.6, text: "ほうせき コンプリート!" }; fn.oneUp(q.x, q.y - 24); }
          }
        } else if (q.type === "rock") {
          if (q.down === false) { if (q.fy > 0 && hit(p, q.x - 9, q.fy - 9, 18, 18)) { q.st = "gone"; chips(q.x, q.fy, 8, ["#8a7078", "#5a4048"]); fn.hurt(false); } }
          else if (hit(p, q.x - 9, q.y - 17, 18, 17)) { q.st = "gone"; S.slow = 0.6; S.px = 80; S.air = true; S.rail = null; S.vy = -250; S.hold = false; if (p.crouch) stand(p); L.shake = 0.2; Snd.play("iwa"); pop(p.x - 4, p.y - 14, "GOTSUN!"); chips(q.x, q.y - 8, 12, ["#8a7078", "#5a4048", "#c0a0a4"]); }
        } else if (q.type === "beam") { if (hit(p, q.x - 8, 0, 16, q.y - 20) && !(p.invuln > 0) && !(p.star > 0)) { fn.hurt(false); Snd.play("bump"); pop(p.x - 4, p.y - 14, "GOTSUN!"); S.slow = 0.4; } }
        else if (q.type === "cart") cartHit(S, p, { ...q, set st(v) { q.st = v; }, get st() { return q.st; }, set vy(v) { q.vy = v; } });
        if (env.game.mode !== "play") return;
      }
    }

    // ---------------------------------------------------------------- まいフレーム
    function clearAhead(S, x) { // この先 しばらく あぶない ものが ない?
      for (let d = 0; d < 370; d += 14) if (!railsAt(S, x + d).length) return false;
      return !S.items.some((q) => q.type !== "gem" && q.st === "ok" && q.x > x - 10 && q.x < x + 330);
    }
    function update(dt) {
      const L = env.L, S = L.kouzan, p = env.player; S.t += dt; if (S.msg && (S.msg.t -= dt) <= 0) S.msg = null; if (L.shake > 0) L.shake -= dt;
      if (S.wall && S.on) { L.shake = Math.max(L.shake || 0, 0.05); if (Math.random() < 0.05) Snd.play("iwa"); }
      if (S.on) for (const [x, kind] of S.leg.chasers || []) if (p.x > x * TILE && !S.leg.seen[x]) { S.leg.seen[x] = 1; S.chase.push({ kind, x: p.x - 250, y: p.y + p.h, st: "ok", mode: "come", t: 0, vy: 0 }); Snd.play("wind"); }
      moveDj(S, p, dt); if (S.D.djEnd && !S.bye && !S.on && p.onGround && p.x > (S.D.djEnd[0] - 11) * TILE) { S.bye = env.game.frame; Snd.play("powerup"); }
      for (const q of S.chase) {
        q.t += dt; if (q.st === "ko") { q.vy += 700 * dt; q.y += q.vy * dt; q.x += 40 * dt; continue; }
        if (q.mode === "come") { q.x += ((p.x - 84) - q.x) * Math.min(1, dt * 3.4) + S.px * dt * 0.9; if (q.t > 0.9 && S.on && clearAhead(S, p.x)) { q.mode = "warn"; q.t = 0; Snd.play("pochiTick"); } }
        else if (q.mode === "warn") { q.x += ((p.x - 84) - q.x) * Math.min(1, dt * 5) + S.px * dt * 0.9; if (q.t > 0.95) { q.mode = "dash"; q.v = S.px + 165; Snd.play("tane"); } }
        else { q.x += q.v * dt; if (q.x > p.x + 330) q.st = "gone"; }
        const rs = railsAt(S, q.x); if (rs.length) { const y = yOn(rs.reduce((b, r) => (Math.abs(yOn(r, q.x) - q.y) < Math.abs(yOn(b, q.x) - q.y) ? r : b)), q.x); q.y += (y - q.y) * Math.min(1, dt * 16); q.ang = Math.atan(slope(rs[0], q.x)); } else q.ang = -0.15;
        if (q.x > S.leg?.b - 10) q.st = "gone";
      }
      S.chase = S.chase.filter((q) => q.st !== "gone" && q.y < H + 50);
      for (const q of S.items) {
        q.t += dt;
        if (q.type === "cart") {
          if (q.st === "ko") { q.vy += 700 * dt; q.y += q.vy * dt; if (q.y > H + 50) q.st = "gone"; }
          else if (q.st === "ok" && S.on && q.rail && q.x - p.x < 300 && q.x > p.x - 200) { const x = q.x - 55 * dt; if (inRail(q.rail, x - 14)) q.x = x; q.y = yOn(q.rail, q.x); q.ang = Math.atan(slope(q.rail, q.x)); }
        } else if (q.type === "rock" && q.kind === "fall") { // 天じょうから おちてくる
          if (q.down === undefined) { q.down = false; q.fy = -20; q.w = 0; }
          if (!q.down && S.on && q.x - p.x < 270) { q.w += dt; if (!q.said) { q.said = 1; Snd.play("tick"); } if (q.w > 0.45) { q.fy += (q.vy += 900 * dt) * dt; if (q.fy > q.y - 9) { q.down = true; L.shake = Math.max(L.shake || 0, 0.15); Snd.play("iwa"); chips(q.x, q.y - 4, 6, ["#8a7078", "#5a4048"]); } } }
        }
      }
      for (const q of S.fires) { const a = q.t; q.t += dt; if (a < 0) { q.y -= 130 * dt; if (q.t >= 0) Snd.play("explode"); } } S.fires = S.fires.filter((q) => q.t < 1.3);
      if (S.wreck) { const w = S.wreck; w.t += dt; w.vy += 700 * dt; w.x += w.vx * dt; w.y += w.vy * dt; w.a += w.vx * dt * 0.03; if (w.y > 12 * TILE - 8) { w.y = 12 * TILE - 8; w.vx *= 0.55; w.vy = w.vy > 90 ? -w.vy * 0.4 : 0; if (w.vy) { Snd.play("bump"); chips(w.x, w.y, 6, ["#8a90a4", "#5a5a6a"]); } else { w.vx = 0; w.a += (Math.round(w.a / Math.PI) * Math.PI + 0.2 - w.a) * Math.min(1, dt * 8); } } }
    }
    // ---------------------------------------------------------------- DJ (6-4 の きかんしゃ) が うしろの レールで いっしょに 走る (湊の アイデア)
    const DJY = 111;
    function moveDj(S, p, dt) {
      const li = S.leg ? S.legs.indexOf(S.leg) : -1, r = (S.D.dj || []).find((q) => q[0] === li), J = S.dj;
      if (J) { J.t += dt; const far = J.x > J.end; J.v += (((far ? S.px + 150 : S.px + ((p.x + 118 + Math.sin(J.t * 1.3) * 34) - J.x) * 1.6)) - J.v) * Math.min(1, dt * 5); J.x += J.v * dt; if (!S.on || J.x > p.x + 420) S.dj = null; else if (env.game.frame % 9 === 0) J.puffs.push({ x: J.x + 14, y: DJY - 46, t: 0 }); if (J.puffs) { for (const q of J.puffs) { q.t += dt; q.y -= 14 * dt; } J.puffs = J.puffs.filter((q) => q.t < 1); } }
      else if (r && !S.leg.dj && p.x > r[1] * TILE) { S.leg.dj = 1; S.dj = { x: p.x - 230, v: S.px + 160, t: 0, end: r[2] * TILE, say: r[3], puffs: [] }; Snd.play("powerup"); }
    }
    function drawDj(S, cam) {
      for (const [li, a, b] of S.D.dj || []) { // おくの レール (くらい 色)
        const l = S.legs[li], x0 = Math.max(l.a + 10, cam), x1 = Math.min(l.fin ? S.D.exit * TILE - 20 : l.b - 10, cam + W); if (x1 <= x0) continue;
        for (let k = Math.floor(x0 / 56); k * 56 < x1; k++) { const x = k * 56 + 20 - cam; if (k * 56 + 20 < x0 - 8 || k * 56 + 20 > x1) continue; R(x, DJY + 4, 6, 110, "#1e1018"); R(x + 1, DJY + 4, 4, 110, "#46302a"); }
        R(x0 - cam, DJY, x1 - x0, 6, "#1e1018"); R(x0 - cam, DJY + 1, x1 - x0, 1, "#8a8ea4"); for (let x = Math.ceil(x0 / 9) * 9; x < x1; x += 9) R(x - cam, DJY + 3, 5, 2, "#6a4a34");
      }
      const J = S.dj; if (!J) return; const x = J.x - cam, bob = Math.floor(J.t * 10) % 2;
      for (const q of J.puffs) { ctx.globalAlpha = 0.5 * (1 - q.t); ell(q.x - cam - q.t * 20, q.y, 4 + q.t * 7, 3 + q.t * 6, "#d8d0dc"); } ctx.globalAlpha = 1;
      cart(x - 48, DJY, 0, "#8a5a34", "#c88a4a", "#5a3a28", () => { GEM.slice(0, 4).forEach((c, k) => { const gx = -11 + k * 7, gy = -22 - (k % 2) * 3; ell(gx, gy, 5, 5, O); ell(gx, gy, 4, 4, c); R(gx - 2, gy - 2, 2, 2, "#ffffff"); }); }); R(x - 32, DJY - 9, 8, 3, O);
      const im = window.PopoChars.img("dj", 7 - Math.floor(J.t * 12) % 8, true); ctx.drawImage(im, Math.round(x - im.width / 2), DJY - im.height + 1 - bob);
      for (let k = 0; k < 2; k++) { const u = (J.t * 0.8 + k * 0.5) % 1, nx = x - 20 - u * 34, ny = DJY - 48 - u * 22 + Math.sin(u * 9) * 4; ctx.globalAlpha = 1 - u; R(nx, ny, 2, 8, "#ffe86a"); ell(nx - 1, ny + 8, 2, 2, "#ffe86a"); R(nx, ny, 5, 2, "#ffe86a"); ctx.globalAlpha = 1; } // ♪
    }
    // ゴールの うしろ: レールと トンネル。DJが「じゃあな、ポポ!」と 言って トンネルへ 走って いく (湊の アイデア)
    const BYE = 172; // うしろの レールの 高さ
    function byeState(S) { // ゴールの 旗に つかまっても 止まらないように 時間は フレームで かぞえる
      const D = S.D.djEnd; if (!D) return null; const t = S.bye ? (env.game.frame - S.bye) / 60 : 0, go = Math.max(0, t - 1.5);
      return { t, go, x: byeAt(S, go), hole: D[1] * TILE };
    }
    function drawBye(S, cam) {
      const b = byeState(S); if (!b || b.hole + 150 - cam < 0 || S.D.exit * TILE - cam > W) return; const hx = b.hole - cam, x0 = Math.max(0, S.D.exit * TILE + 190 - cam);
      if (S.bye && b.x > b.hole - 10 && !S.byeIn) { S.byeIn = 1; Snd.play("wind"); }
      for (let x = x0; x < Math.min(W, hx + 20); x++) { const wx = x + cam, h = BYE + 2 + Math.max(0, 24 - (wx - S.D.exit * TILE - 190)) * 0.8; R(x, h, 1, 200 - h, "#4a3450"); R(x, h, 1, 2, "#6e4c6a"); if (hash(wx, 5) > 0.93) R(x, h + 5 + hash(wx, 7) * 9, 3, 2, "#5c4260"); } // どて
      for (let x = Math.ceil((x0 + cam) / 9) * 9 - cam; x < hx + 8; x += 9) R(x, BYE + 2, 5, 3, "#7a5238"); R(x0, BYE, hx + 8 - x0, 2, O); R(x0, BYE, hx + 8 - x0, 1, "#c8ccd8");
      for (let x = -14; x < 150; x++) { const X = hx + x; if (X < 0 || X >= W) continue; const u = (x - 62) / 78, h = Math.max(0, Math.sqrt(Math.max(0, 1 - u * u)) * 92 + hash((x + 40) >> 3) * 7 - 3), y = 200 - h; if (h < 4) continue; R(X, y - 1, 1, h, O); R(X, y, 1, h, "#5a3e58"); R(X, y, 1, 3, "#8a6078"); if (x > 84) R(X, y + 3, 1, h, "#4a3450"); if (hash(x, 9) > 0.8) R(X, y + 10 + hash(x, 4) * h * 0.7, 4, 2, "#6e4c6a"); } // 山
      ell(hx + 14, BYE - 28, 26, 33, O); R(hx - 12, BYE - 28, 53, 33, O); // トンネルの 石の わく
      for (let k = 0; k < 11; k++) { const a = Math.PI + (k / 10) * Math.PI, X = hx + 14 + Math.cos(a) * 22, Y = BYE - 28 + Math.sin(a) * 29; R(X - 4, Y - 4, 8, 8, O); R(X - 3, Y - 3, 6, 6, k % 2 ? "#a8a0b0" : "#c4bcc8"); }
      for (let k = 0; k < 4; k++) for (const X of [hx - 12, hx + 32]) { R(X, BYE - 25 + k * 8, 9, 8, O); R(X + 1, BYE - 24 + k * 8, 7, 6, k % 2 ? "#c4bcc8" : "#a8a0b0"); }
      ell(hx + 14, BYE - 27, 17, 23, "#140c1c"); R(hx - 3, BYE - 27, 35, 31, "#140c1c"); R(hx - 3, BYE, 24, 1, "#6a6e80");
      if (b.x < b.hole + 90) { // DJ (トンネルの 中に 入ると 見えなくなる)
        ctx.save(); ctx.beginPath(); ctx.rect(0, 0, Math.max(0, hx + 14), H); ctx.clip(); const x = b.x - cam, bob = S.bye ? Math.floor(b.t * (b.go ? 12 : 7)) % 2 : 0;
        cart(x - 48, BYE, 0, "#8a5a34", "#c88a4a", "#5a3a28", () => { GEM.slice(0, 4).forEach((c, k) => { const gx = -11 + k * 7, gy = -22 - (k % 2) * 3; ell(gx, gy, 5, 5, O); ell(gx, gy, 4, 4, c); R(gx - 2, gy - 2, 2, 2, "#ffffff"); }); }); R(x - 32, BYE - 9, 8, 3, O);
        const im = window.PopoChars.img("dj", b.go ? 7 - Math.floor(b.t * 13) % 8 : 0, true); ctx.drawImage(im, Math.round(x - im.width / 2), BYE - im.height + 1 - bob); ctx.restore();
      }
      for (let k = 0; k < 9; k++) { const q = b.go - k * 0.16; if (q < 0 || q > 40) continue; const age = q % 1.44, born = b.go - age; if (born < 0) continue; const bx = byeAt(S, born) + 14, y = BYE - 46 - age * 16; if (bx > b.hole) { if (born < 2.6) { ctx.globalAlpha = 0.5 * (1 - age / 1.44); ell(hx + 6 - age * 16, BYE - 40 - age * 18, 5 + age * 7, 4 + age * 6, "#e8dce4"); } } else { ctx.globalAlpha = 0.6 * (1 - age / 1.44); ell(bx - cam - age * 12, y, 4 + age * 6, 3 + age * 5, "#e8dce4"); } } ctx.globalAlpha = 1; // けむり
    }
    const byeAt = (S, go) => S.D.djEnd[0] * TILE + (go < 1 ? 70 * go * go : 70 + 140 * (go - 1) + 20 * (go - 1) * (go - 1));
    const camX = () => { const S = env.L.kouzan, p = env.player; return p.x + p.w / 2 - (S.wall ? 176 : S.chase.length ? 158 : 116); };

    // ---------------------------------------------------------------- 絵
    function cart(x, y, ang, c0, c1, c2, rider, mark) { // y = レールの 上。rider() は 中に のっている 人
      ctx.save(); ctx.translate(Math.round(x), Math.round(y)); ctx.rotate(ang); ctx.imageSmoothingEnabled = false;
      if (rider) rider();
      for (let k = 0; k < 15; k++) { const w = 17 - k * 0.28; R(-w - 1, -19 + k, w * 2 + 2, 1, O); if (k) { R(-w, -19 + k, w * 2, 1, k < 4 ? c1 : c0); R(w * 0.55, -19 + k, w * 0.45, 1, c2); } } R(-13, -4, 26, 1, O);
      R(-18, -20, 36, 4, O); R(-17, -19, 34, 2, c1); for (const s of [-12, 10]) { R(s, -14, 2, 2, c1); R(s, -8, 2, 2, c1); }
      if (mark) mark();
      const q = Math.floor(x / 5 + env.L.cam / 5) % 2; for (const s of [-9, 9]) { ell(s, -3, 4, 4, O); ell(s, -3, 3, 3, "#8a90a4"); R(s - (q ? 2 : 0), -3 - (q ? 0 : 2), q ? 5 : 1, q ? 1 : 5, "#e8ecf8"); }
      ctx.restore();
    }
    function helmet(y) { // こうざんの ヘルメット (ライトつき)。y = 目の まん中
      [4, 6, 8, 9, 9, 9].forEach((w, k) => R(-w - 1, y - 13 + k, w * 2 + 2, 1, O)); R(-3, y - 14, 6, 1, O); [3, 5, 7, 8, 8].forEach((w, k) => { R(-w, y - 13 + k, w * 2, 1, "#ffc82a"); R(-w + 1, y - 13 + k, Math.max(2, w - 2), 1, k < 3 ? "#fff0a0" : "#ffd85a"); });
      R(-10, y - 8, 22, 3, O); R(-9, y - 7, 20, 1, "#e89a1a"); ell(5, y - 10, 3, 3, O); ell(5, y - 10, 2, 2, "#ffffff"); R(5, y - 10, 1, 1, "#8ae8ff");
    }
    function drawPopo() {
      const S = env.L.kouzan, p = env.player; if (p.hidden) return; const x = p.x + p.w / 2 - env.L.cam, y = p.y + p.h - (S.bump > 0 ? 1 : 0), pose = S.air ? "jump" : p.crouch ? "crouch" : "idle";
      const blink = p.invuln > 0 && Math.floor(env.game.frame / 3) % 2 === 0;
      if (!blink && p.x < S.D.exit * TILE - 60) { ctx.save(); ctx.globalAlpha = 0.13; ctx.fillStyle = "#fff6c0"; ctx.beginPath(); const ly = y - (p.crouch ? 17 : 31); ctx.moveTo(x + 7, ly); ctx.lineTo(x + 120, ly - 24); ctx.lineTo(x + 120, ly + 40); ctx.fill(); ctx.restore(); }
      cart(x, y, S.ang, "#ff69b4", "#ffb0d8", "#c83a80", blink ? null : () => { const dy = p.crouch ? 7 : 0; ctx.drawImage(fn.sprite(pose), -16, -42 + dy, 32, 32); helmet({ idle: -29, jump: -31, crouch: -17 }[pose]); if (p.shield) { ctx.globalAlpha = 0.3; ell(0, -24, 18, 18, "#ffe878"); ctx.globalAlpha = 1; } }, () => { ell(0, -11, 4, 4, "#ffffff"); ell(1, -11, 1, 2, O); });
    }
    function foeCart(kind, x, y, ang, t, warn) {
      const sh = warn ? Math.sin(t * 60) * 1.5 : 0;
      cart(x + sh, y, ang || 0, "#6a7088", "#a8b0c8", "#464a60", () => { if (kind === "hanabi") fn.hanabi(0, -15, t, warn ? "lit" : "ride"); else { const im = window.PopoChars.img("bomb", Math.floor(t * 6) % 2, true); if (im) ctx.drawImage(im, Math.round(-im.width / 2), -12 - im.height + 2); } }, () => { ell(0, -12, 4, 3, "#ffffff"); R(-3, -13, 2, 2, O); R(1, -13, 2, 2, O); R(-2, -9, 5, 2, "#ffffff"); });
    }
    function drawKo(q, x) { ctx.save(); ctx.translate(Math.round(x), Math.round(q.y - 14)); ctx.rotate(q.t * 6 % 6.28); ctx.translate(0, 12); cart(0, 0, 0, "#6a7088", "#a8b0c8", "#464a60"); ctx.restore(); }

    function drawFar() { // ほらあなの 天じょう・木の わく・ランプ・そとの 空
      const L = env.L, S = L.kouzan, cam = Math.floor(L.cam), t = S.t, ex = S.D.exit * TILE;
      if (ex - cam < W) { // でぐちの むこう: 夕やけの 空
        for (let x = Math.max(0, ex - cam - 14); x < W; x += 2) { const wx = x + cam, top = 0; const m = 34 + Math.sin(wx * 0.016) * 14 + Math.sin(wx * 0.05) * 6; const edge = wx < ex + 14; if (edge) { const e = 60 + (wx - ex + 14) * 3 + hash(wx >> 2) * 14; if (wx < ex) continue; void e; }
          const BY = ["#5a4a9a", "#8a5aa8", "#c8689a", "#f08a7a", "#ffb870"]; for (let k = 0; k < 5; k++) R(x, top + k * 40, 2, 40, BY[k]); R(x, 200 - m, 2, m + 24, "#7a4a78"); R(x, 200 - m, 2, 2, "#b8749a"); }
        const sx = ex + 250 - cam * 1 + (cam - ex) * 0.7; if (sx > ex - cam + 20) { ell(sx, 118, 20, 20, "#ffd890"); ell(sx, 118, 15, 15, "#fff4cc"); }
      }
      drawBye(S, cam); drawDj(S, cam);
      for (let k = Math.floor(cam / 224) - 1; k < (cam + W) / 224 + 1; k++) { const X = k * 224 + 60 - cam; if (k * 224 + 60 > ex - 60 || k < 0) continue; // 木の わく と ランプ
        for (const s of [0, 118]) { R(X + s, 14, 10, 184, O); R(X + s + 1, 14, 8, 183, "#5a3a28"); R(X + s + 1, 14, 2, 183, "#7a5238"); } R(X - 8, 24, 144, 11, O); R(X - 7, 25, 142, 9, "#6a4630"); R(X - 7, 25, 142, 2, "#8a6040");
        const lx = X + 64 + Math.sin(t * 1.6 + k) * 3; ctx.globalAlpha = 0.16 + Math.sin(t * 9 + k * 2) * 0.03; ell(lx, 52, 34, 28, "#ffd070"); ctx.globalAlpha = 1; R(X + 64, 34, 1, 10, O); R(lx - 5, 43, 11, 14, O); R(lx - 4, 46, 9, 9, "#ffe88a"); R(lx - 1, 48, 3, 6, "#ffffff"); R(lx - 4, 44, 9, 2, "#8a90a4"); }
      for (let x = 0; x < W; x++) { const wx = x + cam; if (wx > ex + 6) break; const near = Math.max(0, 1 - (ex - wx) / 60), h = 13 + Math.sin(wx * 0.045) * 4 + hash(wx >> 3) * 7 + (hash(wx >> 5, 3) > 0.8 ? (16 - Math.abs((wx & 31) - 16)) * 1.1 : 0) + near * near * 60; R(x, 0, 1, h + 2, O); R(x, 0, 1, h, "#3a222c"); R(x, h - 3, 1, 3, "#5a3642"); }
      if (ex - cam < W + 40 && ex - cam > -40) for (let y = 0; y < 216; y += 2) { const u = Math.abs(y - 116) / 100, w = 8 + u * u * 30 + hash(y >> 3) * 9, x = ex - cam; R(x - 34, y, 34 + w + 2, 2, O); R(x - 34, y, 34 + w, 2, "#3a222c"); R(x + w - 5, y, 5, 2, "#7a4a4e"); } // でぐちの 岩
      for (const [x, y] of S.D.work) { const X = x * TILE - cam; if (X < -50 || X > W + 50) continue; const im = window.PopoChars.img("zeroone", Math.floor(t * 5) % 2, false); if (im) worker(X, y * TILE, t + x, im); }
    }
    function worker(x, y, t, im) { // クレインぐんの ほる 人 (ゼロワン。うしろに いるだけ)
      ctx.globalAlpha = 0.8; ctx.drawImage(im, Math.round(x - im.width / 2), Math.round(y - im.height + 1)); ctx.globalAlpha = 1; R(x - 7, y - im.height - 2, 14, 5, O); R(x - 6, y - im.height - 1, 12, 3, "#ffc82a");
      const a = 1.5 - Math.abs(Math.sin(t * 4)) * 1.5; ctx.save(); ctx.translate(Math.round(x - 17), y - 8); ctx.rotate(a); R(-1, -18, 3, 20, O); R(0, -17, 1, 18, "#c88a4a"); for (let k = -8; k < 9; k++) R(k, -19 + k * k * 0.07, 1, 3, k % 3 ? "#c8d0de" : O); ctx.restore();
      ell(x - 34, y - 3, 7, 6, O); ell(x - 34, y - 3, 6, 5, "#7a5a62"); if (Math.sin(t * 4) ** 2 > 0.9) { R(x - 30, y - 12, 2, 2, "#ffd23a"); R(x - 38, y - 14, 2, 2, "#ffffff"); }
    }
    function drawRail(r, cam) { // 木の あしばと レール
      const a = Math.max(r[0][0] * TILE, cam - 4), b = Math.min(r[r.length - 1][0] * TILE, cam + W + 4); if (b <= a) return; const end = r[r.length - 1][0] * TILE;
      for (let k = Math.ceil((a - 40) / 40); k * 40 < b + 40; k++) { const wx = k * 40 + 8; if (wx < r[0][0] * TILE + 2 || wx > end - 4) continue; const x = wx - cam, y = yOn(r, wx) + 5; R(x - 3, y, 7, 214 - y, O); R(x - 2, y, 5, 214 - y, "#6a4630"); R(x - 2, y, 1, 214 - y, "#8a6040"); if (wx + 40 < end) { const y2 = yOn(r, wx + 40) + 5; for (let q = 0; q < 40; q += 2) { const Y = y + 26 + (y2 - y - 22) * (q / 40); if (Y < 212) { R(x + q, Y - 1, 2, 4, O); R(x + q, Y, 2, 2, "#5a3a28"); } } } }
      for (let wx = Math.floor(a); wx < b; wx++) { const x = wx - cam, y = Math.round(yOn(r, wx)); R(x, y - 1, 1, 9, O); R(x, y, 1, 2, "#c8d0de"); R(x, y + 2, 1, 1, "#6a7088"); if (wx % 9 < 6) { R(x, y + 3, 1, 3, wx % 9 === 0 ? "#a87848" : "#8a5a34"); } }
      for (const e of [r[0][0] * TILE, end]) { const x = e - cam, y = yOn(r, e); if (x > -10 && x < W + 10) { R(x - 3, y - 2, 6, 10, O); R(x - 2, y - 1, 4, 8, "#ffc82a"); R(x - 2, y + 2, 4, 2, "#c82a3a"); } }
    }
    function boulder(x, y, r) { ell(x, y, r + 1, r + 1, O); ell(x, y, r, r, "#7a5a62"); ell(x - 2, y - 3, r * 0.55, r * 0.4, "#a88890"); R(x + 1, y + 2, 4, 1, O); R(x - 4, y + 4, 3, 1, O); R(x + 4, y - 3, 1, 3, O); }
    const GEM = ["#5ae0ff", "#ff7ad0", "#8aff7a", "#ffd23a", "#c08aff"];
    function gem(q, x) { const y = q.y + Math.sin(q.t * 3) * 2, c = GEM[q.id % 5]; ctx.globalAlpha = 0.2; ell(x, y, 14, 14, c); ctx.globalAlpha = 1; const W2 = [4, 6, 8, 9, 8, 7, 6, 5, 4, 3, 2, 1]; W2.forEach((w, k) => R(x - w - 1, y - 7 + k, w * 2 + 3, 1, O)); R(x - 4, y - 8, 9, 1, O); R(x, y + 5, 1, 1, O); W2.forEach((w, k) => { if (w < 2) return; R(x - w + 1, y - 7 + k, w * 2 - 1, 1, c); if (k > 2) R(x, y - 7 + k, w - 1, 1, "rgba(30,10,60,0.22)"); }); R(x - 4, y - 6, 4, 2, "#ffffff"); if (Math.floor(q.t * 3) % 4 === 0) { R(x + 7, y - 9, 1, 5, "#ffffff"); R(x + 5, y - 7, 5, 1, "#ffffff"); } }
    function draw() {
      const L = env.L, S = L.kouzan, cam = Math.floor(L.cam), t = S.t;
      for (const r of S.rails.slice().sort((a, b) => b[0][1] - a[0][1])) drawRail(r, cam);
      for (const q of S.items) {
        const x = q.x - cam; if (x < -60 || x > W + 60 || q.st === "gone") continue;
        if (q.type === "beam") { // ひくい はり (しゃがむ)
          const y = q.y - 20; R(x - 9, 0, 18, y, O); R(x - 8, 0, 16, y - 1, "#6a4630"); R(x - 8, 0, 3, y - 1, "#8a6040"); for (let k = y - 14; k > 40; k -= 22) R(x - 8, k, 16, 1, "#4a2e20"); R(x - 15, y - 12, 30, 12, O); for (let k = 0; k < 28; k++) R(x - 14 + k, y - 11, 1, 10, (k + 40) % 8 < 4 ? "#ffd23a" : "#2a2030");
          const s = x - 46, k = Math.floor(t * 4) % 2; R(s - 9, y - 34, 18, 18, O); R(s - 8, y - 33, 16, 16, k ? "#ffd23a" : "#fff0a0"); R(s - 1, y - 30, 3, 6, O); for (let d = 0; d < 4; d++) R(s - 4 + d, y - 24 + d, 9 - d * 2, 1, O); R(s, 0, 1, y - 34, O); }
        else if (q.type === "gem") { if (!q.got) gem(q, x); }
        else if (q.type === "rock") { if (q.down === false) { if (q.w > 0) { const k = Math.floor(S.t * 10) % 2; for (let d = -13; d < 14; d += 3) R(x + d, q.y - 3 - Math.abs(d) * 0.1, 2, 2, k ? "#ff5a3a" : "#ffd23a"); A.drawText(ctx, "!", x, q.y - 24, "#ff5a5a", { align: "center", outline: O }); if (q.fy > -14) boulder(x, q.fy, 9); } } else boulder(x, q.y - 9, 9); }
        else if (q.type === "cart") { if (q.st === "ko") drawKo(q, x); else foeCart(q.kind === "up" ? "bomb" : q.kind, x, q.y, q.ang, q.t); }
      }
      for (const l of S.legs) if (S.leg !== l && !(env.player.x > l.a + 30)) { const y = l.rails[0][0][1] * TILE, x = l.a + 12 - cam; if (x > -40 && x < W + 40) { cart(x, y, 0, "#ff69b4", "#ffb0d8", "#c83a80", null, () => { ell(0, -11, 4, 4, "#ffffff"); ell(1, -11, 1, 2, O); }); const Y = y - 44 + Math.sin(t * 6) * 2; for (let q = 0; q < 6; q++) { R(x - 7 + q, Y + q, 15 - q * 2, 2, O); R(x - 6 + q, Y + q, 13 - q * 2, 1, "#ffd23a"); } } }
      for (const q of S.parked) cart(q.x - cam, q.y, 0, "#ff69b4", "#ffb0d8", "#c83a80");
      for (const q of S.chase) { const x = q.x - cam; if (q.st === "ko") { drawKo(q, x); continue; } foeCart(q.kind, x, q.y, q.ang, q.t, q.mode === "warn"); if (q.mode === "warn" && Math.floor(q.t * 12) % 3) A.drawText(ctx, "!", Math.max(10, x), q.y - 62, "#ff4a4a", { align: "center", outline: O }); if (q.mode === "dash") for (let k = 0; k < 4; k++) R(x - 40 - k * 9, q.y - 24 + k * 6, 16, 1, "#ffffff"); }
      if (S.wreck) { const w = S.wreck; ctx.save(); ctx.translate(Math.round(w.x - cam), Math.round(w.y - 2)); ctx.rotate(w.a); ctx.translate(0, 10); cart(0, 0, 0, "#ff69b4", "#ffb0d8", "#c83a80"); ctx.restore(); }
    }
    function front() {
      const L = env.L, S = L.kouzan, cam = Math.floor(L.cam), t = S.t;
      const y = byeState(S); if (S.bye && y.t < 3.2 && y.x < y.hole - 6) fn.bubble(["DJ「じゃあな、ポポ!」"], Math.max(70, Math.min(W - 70, y.x - cam)), BYE - 66);
      if (S.dj && S.dj.t > 0.9 && S.dj.t < 4.2) fn.bubble(["DJ「" + S.dj.say + "」"], Math.max(90, Math.min(W - 90, S.dj.x - cam)), DJY - 62);
      for (const q of S.fires) { if (q.t < 0) { const x = q.x - cam; ell(x, q.y, 3, 3, "#ffd23a"); R(x - 1, q.y + 4, 2, 10, "#ff7a2a"); continue; } const u = Math.min(1, q.t / 0.5), r = q.r * (1 - (1 - u) ** 3); ctx.globalAlpha = q.t > 0.7 ? Math.max(0, 1 - (q.t - 0.7) / 0.6) : 1; for (let a = 0; a < 16; a++) for (const [k, s] of [[1, 3], [0.7, 2], [0.4, 2]]) { const g = a / 16 * 6.283; R(q.x - cam + Math.cos(g) * r * k, q.y + Math.sin(g) * r * k + q.t * q.t * 9, s, s, FIRE[(q.c + (k === 1 ? 0 : 2) + a % 2) % 5]); } ctx.globalAlpha = 1; }
      if (S.wall) { // うしろから くずれてくる 岩
        const x = S.wall.x - cam; for (let k = 0; k < 26; k++) { const y = (k * 37 + t * 210 * (0.6 + hash(k) * 0.6)) % 250 - 14, dx = -hash(k, 2) * 70 + Math.sin(k) * 6; boulder(x + dx, y, 8 + hash(k, 5) * 11); }
        for (let k = 0; k < 9; k++) { ctx.globalAlpha = 0.55; ell(x + 6 + Math.sin(t * 5 + k * 2) * 7, k * 27 + Math.sin(t * 3 + k) * 6, 17, 14, k % 2 ? "#a08088" : "#c0a4a8"); } ctx.globalAlpha = 1; if (x > 0) R(0, 0, Math.max(0, x - 46), H, "#3a222c");
      }
    }
    function hud() {
      const S = env.L.kouzan, n = S.items.filter((q) => q.type === "gem" && q.got).length; for (let k = 0; k < S.gems; k++) { const x = W / 2 - S.gems * 5 + k * 10 + 5; R(x - 4, 31, 8, 7, O); R(x - 3, 32, 6, 4, k < n ? GEM[k % 5] : "#5a4a5a"); R(x - 1, 36, 2, 1, k < n ? GEM[k % 5] : "#5a4a5a"); if (k < n) R(x - 2, 32, 2, 1, "#ffffff"); }
      if (S.msg) fn.say(S.msg.text, W / 2, 62);
    }
    return { init, ride, update, draw, drawFar, front, hud, drawPopo, camX, foeCart, cart, helmet, worker };
  }
  window.PopoKouzan = { create };
})();
