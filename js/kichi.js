// 6-5 しのびこめ! タンカーの きち (湊の タンカーと ゼロツー)
//   サーチライト: 光に 入ると「!」→ サイレンが なって、右から ゼロツーが とんでくる。光は ブロックで さえぎられる (かげは あんぜん)。ライトは 上から ふむと こわれる
//   草むら: ↓で しゃがむと 見えない / タル: ↓で かぶる。かぶった まま そろそろ あるける。光の 中では 止まって いれば バレない
//   ねている ゼロツー: 近くで 走ると 起きて とんでくる / シャッター: サイレンの 間は しまる
//   タンカー: 黒い たまを ふんで はねかえす。赤い たまは よける。3 回 あてると 白はた → 門が あく
// levels.js で b.kichi = { lights: [{ x, y, x0, x1, sp, off }], grass: [[x0, x1]], barrels: [x], sleepers: [x], shutters: [x], base: [x0, x1], boss: { x0, gate } }
(() => {
  "use strict";
  const FL = 192, RAD = 27, ALARM = 5, BW = 108, BH = 76;
  const PLAN = { 3: ["b"], 2: ["b", "r"], 1: ["r", "b", "h", "b"] }, EVERY = { 3: 2, 2: 1.6, 1: 1.3 }, SPD = { 3: 120, 2: 138, 1: 144 };
  const FONT = '12px "DotGothic16", "Hiragino Kaku Gothic ProN", "Hiragino Sans", "Noto Sans JP", "Meiryo", "IPAGothic", sans-serif';
  function create(env) {
    const { ctx, W, H, A, Snd, TILE, T, fn } = env;
    const O = A.OUTLINE;
    const R = (x, y, w, h, c) => { ctx.fillStyle = c; ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); };
    const ell = (x, y, rx, ry, c) => { ctx.fillStyle = c; for (let d = -Math.floor(ry); d <= ry; d++) { const q = Math.round(rx * Math.sqrt(Math.max(0, 1 - (d / (ry + 0.5)) ** 2))); ctx.fillRect(Math.round(x) - q, Math.round(y) + d, q * 2 + 1, 1); } };
    const rnd = (n) => (Math.random() - 0.5) * n;
    const solid = (x, y) => fn.isSolid(fn.tileAt(Math.floor(x / TILE), Math.floor(y / TILE)));

    function init(lv) {
      const d = lv.kichi; env.L.kichi = null;
      if (!d) return;
      env.L.kichi = { d, t: 0, see: 0, alarm: 0, seen: 0, siren: 0, spawn: 0, hide: false, wear: null, foes: [], boss: null, prize: false, fresh: !env.game.checkpoint,
        lights: d.lights.map((l) => ({ ...l, sx: l.x * TILE + 8, sy: l.y * TILE + 10, tx: l.x0 * TILE, t: l.off || 0, dead: false })),
        barrels: d.barrels.map((x) => ({ x: x * TILE + 8, worn: false })),
        shutters: d.shutters.map((x) => ({ x, k: 0, shut: false })) };
      for (const x of d.sleepers) env.L.kichi.foes.push(foe(x * TILE, FL - 26, "sleep"));
    }
    const foe = (x, y, st) => ({ x, y, w: 26, h: 24, vx: 0, vy: 0, st, t: 0, face: -1, dead: false });

    // ---- 光: ランプから (x, y) まで さえぎる ものが ないか
    function cast(l, x, y) { // 光が とどく 所
      const dx = x - l.sx, dy = y - l.sy, n = Math.ceil(Math.hypot(dx, dy) / 5);
      for (let i = 2; i <= n; i++) { const u = i / n; if (solid(l.sx + dx * u, l.sy + dy * u)) return u - 1 / n; }
      return 1;
    }
    function inLight(l, x, y) {
      const k = (y - l.sy) / (FL - l.sy); if (k <= 0.05 || l.dead) return false;
      return Math.abs(x - (l.sx + (l.tx - l.sx) * k)) < RAD * k + 2 && cast(l, x, y) === 1;
    }

    function update(dt) {
      const L = env.L, S = L.kichi, p = env.player, play = env.game.mode === "play", cx = p.x + p.w / 2;
      S.t += dt;
      for (const l of S.lights) { l.t += dt; const q = Math.sin(l.t * (l.sp || 0.9)); l.tx = ((l.x0 + l.x1) / 2 + Math.max(-1, Math.min(1, q * 1.25)) * (l.x1 - l.x0) / 2) * TILE + 8; }
      if (p.onGround || !S.gy) S.gy = p.y + p.h; // ゼロツーは ポポの 立っている 高さに とんでくる
      // ---- かくれる
      const down = p.crouch && p.onGround && play;
      if (S.wear && !down) { S.wear.worn = false; S.wear = null; Snd.play("bump"); }
      if (!S.wear && down) { const b = S.barrels.find((b) => Math.abs(b.x - cx) < 15 && p.y + p.h > FL - 4); if (b) { S.wear = b; b.worn = true; Snd.play("pipe"); } }
      if (S.wear) S.wear.x = cx;
      const grass = down && !S.wear && p.y + p.h > FL - 4 && S.d.grass.some(([a, b]) => cx > a * TILE + 2 && cx < (b + 1) * TILE - 2);
      S.hide = grass || (!!S.wear && Math.abs(p.vx) < 12);
      // ---- 見つかる
      const lit = play && !S.boss && S.lights.some((l) => Math.abs(l.sx - cx) < 260 && inLight(l, cx, p.y + p.h / 2));
      S.lit = lit;
      if (lit && !S.hide) S.see += dt; else S.see = Math.max(0, S.see - dt * 2);
      if (S.see > 0.26 && S.alarm < ALARM - 1.5) { if (S.alarm <= 0) S.seen++; S.alarm = ALARM; S.spawn = 0.35; S.siren = 0; }
      if (S.alarm > 0) {
        S.alarm -= dt; S.siren -= dt; S.spawn -= dt;
        if (S.siren <= 0) { S.siren = 0.7; Snd.play("siren"); }
        if (S.spawn <= 0 && play && S.alarm > 0.8 && !S.hide) { S.spawn = 1.7; S.foes.push(foe(L.cam + W + 8, Math.max(60, Math.min(FL - 27, S.gy - 25)), "warn")); Snd.play("tick"); }
      }
      // ---- シャッター
      for (const s of S.shutters) {
        const x = s.x * TILE, want = S.alarm > 0 && !(p.x + p.w > x - 4 && p.x < x + TILE + 4);
        if (want !== s.shut && (want || S.alarm <= 0)) { s.shut = want; for (let y = 3; y < 12; y++) fn.setTile(s.x, y, want ? T.HARD : T.EMPTY); if (Math.abs(x - L.cam - W / 2) < W) Snd.play(want ? "kingLand" : "pipe"); }
        s.k += ((s.shut ? 1 : 0) - s.k) * Math.min(1, dt * 12);
      }
      // ---- ライトを ふむ
      for (const l of S.lights) if (!l.dead && play && p.vy > 0 && fn.overlap(p, { x: l.sx - 12, y: l.sy - 13, w: 24, h: 16 }) && p.y + p.h < l.sy + 4) {
        l.dead = true; fn.stompBounce(); Snd.play("shatter"); fn.addScore(1000, l.sx, l.sy - 12);
        for (let k = 0; k < 12; k++) L.particles.push({ x: l.sx, y: l.sy, vx: rnd(200), vy: -40 - Math.random() * 120, g: 500, t: 0, life: 0.6, color: k % 2 ? "#fff6a0" : "#a8b0c0", size: 2 });
      }
      moveFoes(S, dt, p, play, cx);
      if (S.d.boss) moveBoss(S, dt, p, play);
    }
    function moveFoes(S, dt, p, play, cx) {
      const L = env.L;
      for (const z of S.foes) {
        z.t += dt;
        const zx = z.x + z.w / 2;
        if (z.st === "sleep") {
          const near = Math.abs(zx - cx) < 66 && Math.abs(p.y + p.h - z.y - z.h) < 60;
          if (play && ((near && p.onGround && Math.abs(p.vx) > 104) || (S.alarm > 0 && Math.abs(zx - cx) < 190))) { z.st = "wake"; z.t = 0; Snd.play("crack"); }
        } else if (z.st === "wake") {
          z.face = cx < zx ? -1 : 1;
          if (z.t > 0.55) { z.st = "fly"; z.t = 0; z.vx = z.face * 150; Snd.play("ufo"); }
        } else if (z.st === "warn") { z.x = L.cam + W + 8; if (z.t > 0.65) { z.st = "fly"; z.t = 0; z.vx = -165; Snd.play("ufo"); } }
        else if (z.st === "fly") {
          z.x += z.vx * dt; z.y += Math.sin(z.t * 9) * 12 * dt;
          if (solid(z.vx > 0 ? z.x + z.w : z.x, z.y + 10)) { z.dead = true; if (Math.abs(z.x - L.cam - W / 2) < W) { Snd.play("explode"); fn.puff(zx, z.y + 10, 8, "#ffb03a"); } }
          if (z.x < L.cam - 80 || z.x > L.cam + W + 90) z.dead = true;
        }
        if (z.dead || z.st === "warn" || !play || !fn.overlap(p, { x: z.x + 3, y: z.y + 3, w: z.w - 6, h: z.h - 4 })) continue;
        if (p.star > 0 || (p.vy > 0 && p.y + p.h - z.y < 16)) {
          if (p.star <= 0) fn.stompBounce(); z.dead = true; Snd.play("stomp"); fn.addScore(200, z.x, z.y - 8); fn.puff(zx, z.y + 12, 8, "#ffffff"); fn.puff(zx, z.y + 12, 5, "#5a6ad8");
        } else if (z.st === "sleep") { z.st = "wake"; z.t = 0; Snd.play("crack"); }
        else if (z.st === "fly" && !S.hide) fn.hurt(false);
      }
      S.foes = S.foes.filter((z) => !z.dead);
    }

    // ---------------------------------------------------------------- タンカー
    const muzzle = (B) => [B.x + 6, B.y + 30];
    function moveBoss(S, dt, p, play) {
      const L = env.L, d = S.d.boss, x0 = d.x0 * TILE, home = d.gate * TILE - BW - 4;
      let B = S.boss;
      if (!B) {
        if (!(play && p.onGround && p.x > x0 + 56)) return;
        B = S.boss = { x: home + 150, y: FL - BH + 2, hp: 3, st: "enter", t: 0, shells: [], i: 0, cd: 0, kick: 0, gate: 0, roll: 0 };
        L.bossLock = x0; S.alarm = 0; S.foes = []; Snd.stopMusic(); Snd.playMusic("boss");
        if (S.seen === 0 && S.fresh && !S.prize) { S.prize = true; env.game.lives++; Snd.play("oneup"); S.bonus = 3; }
      }
      const go = (s) => { B.st = s; B.t = 0; };
      B.t += dt; B.kick = Math.max(0, B.kick - dt * 4); S.bonus = Math.max(0, (S.bonus || 0) - dt);
      if (L.shake > 0) L.shake -= dt;
      const drive = (to, v) => { const s = Math.max(-v * dt, Math.min(v * dt, to - B.x)); B.x += s; B.roll += s; if (Math.random() < 0.4) fn.puff(B.x + BW - 8, FL - 2, 1, "#a8a090"); return Math.abs(to - B.x) < 0.5; };
      const fight = !["done", "open"].includes(B.st);
      if (fight) p.x = Math.max(x0 + 2, p.x);
      if (B.st === "enter") { L.shake = 0.05; if (drive(home, 90)) { go("talk"); Snd.play("kingLand"); fn.bossTalk("tanker", { x: B.x, w: 60, y: B.y, h: 10 }, () => { go("fire"); B.cd = 0.9; Snd.play("powerup"); }); } }
      else if (B.st === "fire") {
        B.cd -= dt;
        const k = PLAN[B.hp][B.i % PLAN[B.hp].length]; B.next = B.cd < 0.5 ? k : null;
        if (B.cd <= 0) {
          const [mx, my] = muzzle(B); B.i++; B.cd = EVERY[B.hp]; B.kick = 1;
          B.shells.push({ k, x: mx - 14, y: my - 7, vx: -SPD[B.hp], vy: 0, to: k === "h" ? FL - 42 : FL - 19, t: 0, back: false });
          Snd.play("explode"); fn.puff(mx - 8, my, 6, "#ffd23a");
        }
      } else if (B.st === "hit") { if (B.t > 1.1) { if (B.hp > 0) { go("charge"); Snd.play("kingRoar"); } else { go("talk2"); fn.bossTalk("tankerEnd", { x: B.x, w: 60, y: B.y, h: 10 }, () => { go("open"); Snd.play("pipe"); }); } } }
      else if (B.st === "charge") { L.shake = 0.08; if (B.t > 0.5 && drive(x0 + 172, 105)) { go("back"); Snd.play("kingLand"); } }
      else if (B.st === "back") { if (B.t > 0.4 && drive(home, 80)) { go("fire"); B.i = 0; B.cd = 0.8; } }
      else if (B.st === "open") { // 門が 下から あく
        const was = Math.floor(B.gate); B.gate = Math.min(9, B.gate + dt * 8);
        for (let q = was; q < Math.floor(B.gate); q++) for (const c of [0, 1]) fn.setTile(d.gate + c, 11 - q, T.EMPTY);
        if (B.gate >= 9) { go("done"); L.bossLock = null; Snd.play("oneup"); Snd.stopMusic(); Snd.playMusic("kichi"); fn.addScore(5000, B.x + 50, B.y - 10); }
      }
      // ---- たま
      for (const s of B.shells) {
        s.t += dt; s.x += s.vx * dt;
        if (s.back) s.y += s.vy * dt; else s.y += Math.max(-70 * dt, Math.min(70 * dt, s.to - s.y));
        if (s.back) { if (s.x + 14 > B.x + 16) { s.dead = true; if (B.st === "fire" && B.hp > 0) hitBoss(S, B); } continue; }
        if (s.x < x0 - 20) s.dead = true;
        if (!play || !fn.overlap(p, { x: s.x + 2, y: s.y + 2, w: 13, h: 12 })) continue;
        if (s.k === "b" && p.vy > 0 && p.y + p.h - s.y < 15) {
          fn.stompBounce(); Snd.play("kick"); const [mx, my] = muzzle(B), T0 = Math.max(0.1, (mx + 20 - s.x) / 300);
          s.back = true; s.vx = 300; s.vy = (my - s.y) / T0; fn.addScore(200, s.x, s.y - 8);
        } else fn.hurt(false);
      }
      B.shells = B.shells.filter((s) => !s.dead);
      // ---- 車体: 上は カキーン、前は いたい
      if (!fight || !play || B.st === "talk" || B.st === "talk2") return;
      const top = B.y + 10;
      if (p.x + p.w <= B.x + 14 || p.x >= B.x + BW || p.y + p.h <= top) return;
      if (p.vy > 0 && p.y + p.h - top < 26) { p.y = top - p.h; p.vy = -300; p.vx = -170; p.onGround = false; p.jumping = false; Snd.play("bump"); fn.puff(p.x + 9, top, 4, "#ffffff"); }
      else { p.x = B.x + 14 - p.w; if (p.vx > 0) p.vx = 0; if (B.st !== "hit") fn.hurt(false); }
    }
    function hitBoss(S, B) {
      const L = env.L; B.hp--; B.st = "hit"; B.t = 0; B.next = null; L.shake = 0.4; Snd.play("explode"); Snd.play("kingStomp");
      B.shells.forEach((s) => { if (!s.dead) { s.dead = true; fn.puff(s.x + 7, s.y + 7, 5, "#ffffff"); } }); fn.addScore(1000, B.x + 30, B.y);
      for (let k = 0; k < 20; k++) L.particles.push({ x: B.x + 24, y: B.y + 30, vx: rnd(280), vy: -60 - Math.random() * 180, g: 500, t: 0, life: 0.7, color: ["#ffd23a", "#ff8a2a", "#ffffff", "#6a7a4a"][k % 4], size: 3 });
    }

    // ---------------------------------------------------------------- 絵
    function drawFar() { // きちの 中の かべ、とう、光
      const L = env.L, S = L.kichi, cam = L.cam;
      for (const [a, b] of S.d.base) {
        const x0 = Math.max(0, a * TILE - cam), x1 = Math.min(W, (b + 1) * TILE - cam);
        if (x1 > x0) {
          ctx.save(); ctx.beginPath(); ctx.rect(x0, 0, x1 - x0, H); ctx.clip(); R(x0, 0, x1 - x0, H, "#262a3a");
          for (let k = Math.floor(cam / 48); k <= (cam + W) / 48; k++) for (let y = 0; y < 5; y++) { const x = k * 48 - cam; R(x, y * 44, 46, 42, (k + y) % 5 ? "#2f3448" : "#363c52"); R(x, y * 44, 46, 1, "#454c66"); for (const [q, w] of [[3, 3], [41, 3], [3, 37], [41, 37]]) R(x + q, y * 44 + w, 2, 2, "#1c2030"); }
          for (let k = Math.floor(cam / 240); k <= (cam + W) / 240; k++) { const x = k * 240 - cam + 70; R(x - 6, 86, 76, 34, "#1c2030"); R(x - 5, 87, 74, 32, "#5a2438"); ctx.save(); ctx.translate(x, 92); ctx.scale(2, 2); ctx.globalAlpha = 0.75; fn.krain(ctx, 0, 0); ctx.restore(); }
          R(x0, 40, x1 - x0, 1, "#10121c"); R(x0, 168, x1 - x0, 3, "#c89a20"); for (let k = Math.floor(cam / 16); k <= (cam + W) / 16; k++) R(k * 16 - cam, 168, 7, 3, "#1c2030");
          if (S.alarm > 0) { ctx.globalAlpha = 0.16 + 0.14 * Math.sin(S.t * 9); R(x0, 0, x1 - x0, H, "#ff2a2a"); ctx.globalAlpha = 1; }
          ctx.restore();
        }
      }
      const inside = (x) => S.d.base.some(([a, b]) => x >= a && x <= b);
      for (const l of S.lights) { // とう (そと だけ)
        const x = l.sx - cam; if (x < -60 || x > W + 60 || inside(l.x)) continue;
        for (const s of [-1, 1]) for (let y = l.sy + 4; y < FL; y++) { const q = 5 + (y - l.sy) * 0.07; R(x + s * q - 1, y, 3, 1, O); R(x + s * q, y, 1, 1, "#6a7288"); }
        for (let y = l.sy + 16; y < FL - 8; y += 22) { const q = 5 + (y - l.sy) * 0.07; for (let k = 0; k <= 20; k++) { const u = k / 20; R(x - q + u * q * 2, y + u * 18, 1, 1, "#4a5268"); R(x + q - u * q * 2, y + u * 18, 1, 1, "#4a5268"); } }
      }
      for (const l of S.lights) { // 光 (ブロックで さえぎられる)
        if (l.dead || Math.abs(l.sx - cam - W / 2) > W) continue;
        const hot = S.alarm > 0, pts = [];
        for (let i = 0; i <= 26; i++) { const x = l.tx + (i / 13 - 1) * RAD, u = cast(l, x, FL - 1); pts.push([l.sx + (x - l.sx) * u - cam, l.sy + (FL - l.sy) * u]); }
        const g = ctx.createLinearGradient(0, l.sy, 0, FL), c = hot ? "255,70,60" : "255,240,150"; g.addColorStop(0, `rgba(${c},0.75)`); g.addColorStop(1, `rgba(${c},0.32)`);
        ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(l.sx - 3 - cam, l.sy); for (const [x, y] of pts) ctx.lineTo(x, y); ctx.lineTo(l.sx + 3 - cam, l.sy); ctx.fill();
      }
    }
    function lamp(l, cam, hot) {
      const x = Math.round(l.sx - cam), y = l.sy, d = Math.max(-1, Math.min(1, (l.tx - l.sx) / 90)); if (x < -30 || x > W + 30) return;
      R(x - 9, y - 13, 19, 5, O); R(x - 8, y - 12, 17, 3, "#8a92a8"); R(x - 3, y - 9, 7, 4, O);
      if (l.dead) { ell(x, y, 8, 7, O); ell(x, y, 7, 6, "#4a5060"); R(x - 4, y - 1, 3, 1, O); R(x + 1, y + 1, 4, 1, O); return; }
      ell(x, y, 9, 8, O); ell(x, y, 8, 7, "#7a8298"); ell(x - 2, y - 3, 3, 2, "#c0c8d8"); ell(x + d * 4, y + 3, 5, 4, O); ell(x + d * 4, y + 3, 4, 3, hot ? "#ff5a4a" : "#fff6b0");
    }
    function zero(z, cam, S) { // ゼロツー。右を むいても 02 は うらがえらない
      if (z.st === "warn") { if (Math.floor(z.t * 10) % 2 === 0) { const y = z.y + 12; R(W - 24, y - 13, 20, 26, O); R(W - 23, y - 12, 18, 24, "#ff5a4a"); R(W - 16, y - 8, 4, 10, "#ffffff"); R(W - 16, y + 5, 4, 4, "#ffffff"); } return; }
      const x = Math.round(z.x + z.w / 2 - cam + (z.st === "wake" ? Math.sin(z.t * 60) * 1.5 : 0)), im = window.PopoChars.img("zerotwo", 0, z.face > 0); if (x < -50 || x > W + 50) return;
      const breathe = z.st === "sleep" ? Math.round(Math.sin(S.t * 2.5 + z.x) + 1) : 0, X = x - (z.face > 0 ? 23 : 17), Y = Math.round(z.y + z.h - 32 + breathe);
      ctx.drawImage(im, X, Y, 40, 34 - breathe);
      if (z.face > 0) ctx.drawImage(window.PopoChars.img("zerotwo", 0), 16, 12, 11, 11, X + 13, Y + 12, 11, 11);
      if (z.st === "sleep") { const q = (S.t * 0.6 + z.x) % 1; ctx.globalAlpha = 1 - q; A.drawText(ctx, "Z", x + 8 + q * 8, z.y - 8 - q * 14, "#c8d4ff", { outline: O }); ctx.globalAlpha = 1; }
      else { // 目が ぱっちり
        const ex = z.face > 0 ? X + 27 : X + 6; R(ex - 1, Y + 5, 9, 9, O); R(ex, Y + 6, 7, 7, "#ffffff"); R(ex + (z.face > 0 ? 4 : 0), Y + 8, 3, 4, "#e8303a"); for (let k = 0; k < 8; k++) R(z.face > 0 ? ex + 7 - k : ex - 1 + k, Y + 4 + Math.floor((7 - k) / -3) + 2, 1, 2, O);
        if (z.st === "wake") { R(x - 2, z.y - 22, 5, 12, O); R(x - 1, z.y - 21, 3, 7, "#ffe14a"); R(x - 1, z.y - 13, 3, 2, "#ffe14a"); }
        else for (let k = 0; k < 3; k++) { const l = 8 + Math.random() * 12 - k * 3; R(z.face > 0 ? X + 1 - l : X + 39, Y + 11 + k * 4, l, 3, ["#ff8a2a", "#ffe14a", "#ff5a2a"][k]); }
      }
    }
    function draw() {
      const L = env.L, S = L.kichi, cam = L.cam;
      for (const l of S.lights) lamp(l, cam, S.alarm > 0);
      for (const s of S.shutters) { // シャッター
        const x = s.x * TILE - cam; if (x < -20 || x > W + 4) continue;
        const h = Math.round(8 + 136 * s.k); R(x - 1, 48, 18, h, O); for (let y = 0; y < h - 2; y += 6) { R(x, 48 + y, 16, 5, "#8a92a8"); R(x, 48 + y, 16, 1, "#c0c8d8"); } R(x, 48 + h - 6, 16, 5, "#d8a020"); R(x + 4, 48 + h - 6, 4, 5, O); R(x + 12, 48 + h - 6, 4, 5, O);
        R(x + 4, 38, 8, 8, O); R(x + 5, 39, 6, 6, S.alarm > 0 && Math.floor(S.t * 6) % 2 ? "#ff3a3a" : s.shut ? "#8a1a1a" : "#3ad86a");
      }
      for (const b of S.barrels) if (!b.worn) barrel(b.x - cam, FL, false);
      for (const z of S.foes) zero(z, cam, S);
      if (S.boss) drawTank(S, S.boss, cam);
    }
    function barrel(x, y, eyes, wob = 0) {
      x = Math.round(x); if (x < -30 || x > W + 30) return;
      for (let d = 0; d < 26; d++) { const q = 11 + Math.round(Math.sin((d + 0.5) / 26 * Math.PI) * 3), X = x + Math.round(wob * (1 - d / 26)); R(X - q - 1, y - 26 + d, q * 2 + 2, 1, O); if (d > 0 && d < 25) { const band = (d > 4 && d < 8) || (d > 18 && d < 22); R(X - q, y - 26 + d, q * 2, 1, band ? "#8a92a8" : "#b8743a"); R(X - q, y - 26 + d, 4, 1, band ? "#c8d0e0" : "#e0a060"); R(X + q - 4, y - 26 + d, 4, 1, band ? "#5a6278" : "#7a4420"); if (!band) R(X - 1, y - 26 + d, 1, 1, "#8a5428"); } }
      if (eyes) { R(x - 7, y - 17, 14, 7, O); ell(x, y - 14, 4, 2, "#ffffff"); R(x - 1 + env.player.facing * 2, y - 15, 2, 3, "#1a1020"); } // のぞきあな
    }
    function drawTank(S, B, cam) {
      const hurt = B.st === "hit", x = Math.round(B.x - cam + B.kick * 5 + (hurt ? Math.sin(B.t * 55) * 3 : 0)), y = Math.round(B.y + (["enter", "charge", "back"].includes(B.st) ? Math.floor(S.t * 14) % 2 : 0));
      if (x < W + 10) {
        ctx.save(); ctx.imageSmoothingEnabled = false; if (hurt && Math.floor(B.t * 16) % 2) ctx.filter = "brightness(1.7)"; ctx.drawImage(window.PopoChars.img("tanker", 0), x, y, BW, BH); ctx.restore();
        for (let k = 0; k < 14; k++) { const q = ((k * 8 - B.roll) % 100 + 100) % 100; R(x + 5 + q, y + 72, 4, 2, "#8a8a9a"); } // キャタピラ
        const beat = ["talk2", "open", "done"].includes(B.st);
        if (B.next) { const c = B.next === "b" ? "#c8d4ff" : "#ff4a3a", q = 7 + Math.floor(S.t * 20) % 3 * 2; ctx.globalAlpha = 0.6; ell(x + 11, y + 30, q, q, c); ctx.globalAlpha = 1; }
        if (beat) { // 目を まわして、白い はた
          ell(x + 12, y + 30, 6, 8, "#ffffff"); for (let k = -4; k <= 4; k++) { R(x + 11 + k, y + 29 + k, 2, 2, O); R(x + 11 - k, y + 29 + k, 2, 2, O); }
          R(x + 62, y - 30, 3, 36, O); const w = Math.sin(S.t * 5) * 2; for (let k = 0; k < 26; k++) { const dy = Math.sin(S.t * 6 + k * 0.3) * 2; R(x + 65 + k, y - 31 + dy, 1, 18, O); R(x + 65 + k, y - 30 + dy, 1, 16, "#ffffff"); }
          for (let k = 0; k < 3; k++) { const u = (S.t * 0.6 + k / 3) % 1; ctx.globalAlpha = 0.6 * (1 - u); ell(x + 40 + k * 12 + w, y - u * 36, 4 + u * 7, 4 + u * 6, "#6a6a78"); ctx.globalAlpha = 1; }
        }
      }
      for (const s of B.shells) {
        const X = Math.round(s.x - cam) + 8, Y = Math.round(s.y) + 7;
        if (s.k === "b") { ell(X, Y, 8, 8, "#ffffff"); ell(X, Y, 7, 7, O); ell(X, Y, 6, 6, "#4a5068"); ell(X - 2, Y - 3, 2, 1, "#d0d8f0"); if (s.back) for (let k = 1; k < 4; k++) R(X - 8 - k * 7, Y - 1, 5, 2, "#ffe14a"); else if (Math.floor(S.t * 6) % 2) { R(X - 3, Y - 17, 7, 2, "#ffffff"); R(X - 2, Y - 15, 5, 1, "#ffffff"); R(X - 1, Y - 14, 3, 1, "#ffffff"); } }
        else { const q = Math.floor(S.t * 14) % 2; ell(X + 7, Y, 9 + q * 2, 5, "#ff8a2a"); ell(X, Y, 8, 8, "#8a1010"); ell(X, Y, 7, 7, "#ff3a2a"); ell(X - 1, Y - 1, 3, 3, "#ffd23a"); }
      }
    }
    function drawFront() {
      const L = env.L, S = L.kichi, cam = L.cam, p = env.player;
      if (S.wear) barrel(S.wear.x - cam, p.y + p.h + (Math.abs(p.vx) > 12 && Math.floor(S.t * 10) % 2 ? -1 : 0), true, Math.abs(p.vx) > 12 ? Math.sin(S.t * 14) * 2 : 0);
      for (const [a, b] of S.d.grass) { // 草むら
        const x0 = a * TILE - cam, x1 = (b + 1) * TILE - cam; if (x1 < -10 || x0 > W + 10) continue;
        for (const [c, st, h0] of [["#0e4a2e", 0, 27], ["#1e7a42", 3, 23], ["#3aa858", 5, 16]]) for (let x = x0 + st; x < x1; x += 6) { const n = Math.round(x - x0), h = h0 + (n * 7) % 6, sway = Math.sin(S.t * 2 + n * 0.2) * 1.5 + (S.hide && Math.abs(x - (p.x + 9 - cam)) < 16 ? Math.sin(S.t * 5) * 1.5 : 0); for (let q = 0; q < h; q += 2) { const w = 1 + Math.round((1 - q / h) * 4); R(x + sway * q / h + (n % 4 - 1.5) * q / h * 2, FL - q - 2, w, 2, c); } }
      }
      const px = Math.round(p.x + p.w / 2 - cam), py = Math.round(p.y - 24);
      if (S.see > 0.02 || (S.alarm > ALARM - 0.9)) { const c = S.alarm > ALARM - 0.9 ? "#ff3a3a" : "#ffe14a"; R(px - 4, py - 4, 9, 20, O); R(px - 2, py - 2, 5, 11, c); R(px - 2, py + 11, 5, 3, c); }
    }
    function banner(s, y, c, bg) { ctx.font = FONT; ctx.textBaseline = "top"; ctx.textAlign = "center"; const w = Math.ceil(ctx.measureText(s).width) + 16; R(W / 2 - w / 2 - 1, y, w + 2, 20, O); R(W / 2 - w / 2, y + 1, w, 18, bg); ctx.fillStyle = c; ctx.fillText(s, W / 2, y + 4); ctx.textAlign = "left"; }
    function drawHud() {
      const L = env.L, S = L.kichi, B = S.boss;
      if (S.alarm > 0) { const q = Math.floor(S.t * 5) % 2; ctx.globalAlpha = 0.5; for (const x of [0, W - 5]) R(x, 0, 5, H, q ? "#ff2a2a" : "#8a1010"); ctx.globalAlpha = 1; banner("ウ〜! 見つかった! にげろ〜!", 40, q ? "#ffffff" : "#ffd0d0", "#a81a2a"); }
      if (S.bonus > 0) banner("いちども 見つからなかった! 1UP!", 200, "#ffe14a", "#1a5a3a");
      if (!B || L.bossTalk || !["fire", "hit", "charge", "back"].includes(B.st)) return;
      A.drawText(ctx, "TANKER", W / 2, 34, "#ffe14a", { align: "center", shadow: O });
      for (let i = 0; i < 3; i++) { const x = W / 2 - 22 + i * 16; R(x - 1, 43, 12, 8, O); R(x, 44, 10, 6, i < B.hp ? "#ff5a4a" : "#3a3650"); }
      if (B.st === "fire" && B.hp > 1) banner(B.hp === 3 ? "黒い たまを ふんで はねかえすポ!" : "赤い たまは ふめないポ!", 56, "#ffe08a", "#2a2458");
    }
    return { drawTank, init, update, drawFar, draw, drawFront, drawHud };
  }
  window.PopoKichi = { create };
})();
