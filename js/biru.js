// 8-6 クレインビルの けっせん (湊の アイデア: ボスラッシュの あとに クレイン)
//   エレベーターで 上がりながら 1かいごとに ボス。たおすと そこから やりなおせる
//   1F カラキング: ふむと こうらに 入って ぐるぐる 走る。とびこえて、目を まわしたら また ふむ
//   10F ジャンケンハンド: ジャン・ケン・ポン! グー (おちてくる) チョキ (よこから) パー (ひろい)。ゆかで 休んでいる 手を ふむ
//   20F マグマドン: 熱くて ふめない。まん中の スプリンクラーを 下から たたくと 水で かたまる → ふむ
//   30F マジロボ: ぶんしんの 術。ゆかに かげが あるのが 本物
//   屋上 クレイン: 鉄球が おちたら 上に のる → もち上げられたら 屋根へ とびうつって ふむ
// levels.js で b.biru = { x0, gate } (マス)
(() => {
  "use strict";
  const TILE = 16, FL = 192, NAMES = ["1F", "10F", "20F", "30F", "ROOF"], TALK = ["rushKara", "rushHand", "rushMagma", "rushWiz", "rushCrane"], HP = [3, 4, 3, 3, 4];
  function create(env) {
    const { ctx, W, H, A, Snd, fn } = env, O = A.OUTLINE;
    const R = (x, y, w, h, c) => { ctx.fillStyle = c; ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); };
    const ell = (x, y, rx, ry, c) => { for (let d = -Math.floor(ry); d <= ry; d++) { const q = Math.round(rx * Math.sqrt(Math.max(0, 1 - (d / (ry + 0.5)) ** 2))); R(x - q, y + d, q * 2 + 1, 1, c); } };
    const rnd = (n) => (Math.random() - 0.5) * n, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), hit = (p, x, y, w, h) => p.x < x + w && p.x + p.w > x && p.y < y + h && p.y + p.h > y;
    const spray = (x, y, n, cols, up = 150, wide = 220) => { for (let k = 0; k < n; k++) env.L.particles.push({ x: x + rnd(24), y: y + rnd(16), vx: rnd(wide), vy: -up * (0.3 + Math.random()), g: 420, t: 0, life: 0.8, color: cols[k % cols.length], size: 3 }); };
    const FIRE = ["#ff7a2a", "#ffe14a", "#ffffff", "#4a4a68"], STONE = ["#8a94a8", "#5a6478", "#c8d0e0"], say = (s, t = 3) => { env.L.biru.says = { s, t }; };
    const boom = (x, y) => { env.L.biru.booms.push({ x, y, t: 0 }); Snd.play("explode"); env.L.shake = 0.3; spray(x, y, 14, FIRE); };
    let saved = 0;

    function init(lv) {
      const L = env.L, D = lv.biru; L.biru = null; if (!D) return; const cp = env.game.checkpoint; if (!cp) saved = 0; // はたから やりなおすと、たおした ボスの つぎから
      L.biru = { D, t: 0, ph: saved, st: "wait", u: 0, B: null, says: null, booms: [], shots: [], safe: 0, lift: { x: 0, y: -999, w: 0, h: 8, x0: 0, y0: 0, axis: "biru", range: 1, speed: 1, t: 0, dx: 0, dy: 0, art: null } }; L.lifts.push(L.biru.lift);
    }
    const move = () => {}; // 鉄球の いちは boss5 が きめる

    // ---------------------------------------------------------------- ながれ
    function update(dt) {
      const L = env.L, S = L.biru, p = env.player, x0 = S.D.x0 * TILE, x1 = S.D.gate * TILE; S.t += dt; S.u += dt; S.safe = Math.max(0, S.safe - dt); if (S.says && (S.says.t -= dt) <= 0) S.says = null; for (const b of S.booms) b.t += dt; S.booms = S.booms.filter((b) => b.t < 0.4); if (env.game.mode !== "play") return;
      const go = (st) => { S.st = st; S.u = 0; };
      if (S.st === "wait") { if (p.x < x0 + 60 || !p.onGround) return; L.bossLock = x0; for (const e of L.enemies) if (e.alive) { e.alive = false; e.dead = true; spray(e.x + 8, e.y + 8, 8, STONE); } L.enemies = []; ride(); return; }
      if (S.st !== "open") { if (p.x < x0 + 2) p.x = x0 + 2; if (p.x + p.w > x1 - 2) p.x = x1 - p.w - 2; }
      if (S.st === "ride") { const T = S.ph ? 3.2 : 1.6; if (S.u < T - 0.4) { L.shake = Math.max(L.shake, 0.03); if (Math.floor(S.u * 3) !== Math.floor((S.u - dt) * 3)) Snd.play("tick"); } if (S.u >= T) { Snd.play("bell"); spawn(S, x0); go("enter"); } return; }
      const B = S.B; if (S.st === "enter") { enter(S, B, dt, x0); return; }
      if (S.st === "fight") { if (B.pause > 0) { B.pause -= dt; } BOSS[S.ph](S, B, dt, p, x0); shots(S, dt, p, x0); return; }
      if (S.st === "dead") { S.shots = []; S.lift.y = -999; if (Math.floor(S.u * 6) !== Math.floor((S.u - dt) * 6)) boom(B.x + rnd(60), B.y + rnd(40)); if (S.u > 1.5) { S.B = null; Snd.play("clear"); fn.addScore(3000, x0 + 190, 110); for (let k = 0; k < 5; k++) spray(x0 + 60 + k * 66, 60, 8, ["#ffe14a", "#fff6b0", "#ff69b4"], 60, 80);
        if (S.ph < 4) { S.ph++; saved = S.ph; ride(); } } return; }
      if (S.st === "fly") { B.y -= (40 + S.u * 160) * dt; B.x += Math.sin(S.u * 5) * 40 * dt; if (Math.floor(S.u * 12) !== Math.floor((S.u - dt) * 12)) spray(B.x, B.y + 6, 3, FIRE, -80, 60); if (S.u > 2.6) { S.B = null; go("open"); L.bossLock = null; for (let y = 0; y < 12; y++) L.tiles[y * L.cols + S.D.gate] = 0; Snd.play("powerup"); say("やったポ! ポポシティを とりかえしたポ!!", 5); Snd.stopMusic(); Snd.playMusic("biru"); } }
    }
    function ride() { const L = env.L, S = L.biru, x0 = S.D.x0 * TILE; S.st = "ride"; S.u = 0; S.shots = []; Snd.stopMusic(); Snd.playMusic("biru"); if (!env.player.shield) fn.berry(x0 + 184, 176); say(S.ph ? (S.ph === 4 ? "つぎは 屋上… クレインが いるポ!" : "エレベーターで 上へ! つぎは " + NAMES[S.ph] + " だポ!") : "クレインビルに とつげきだポ!!", 2.6); }
    function spawn(S, x0) { S.B = [{ x: x0 + 310, y: -40, w: 66, dir: -1, st: "walk" }, { x: x0 + 192, y: -60 }, { x: x0 + 300, y: FL + 60, st: "live", side: 1 }, { x: x0 + 300, y: -40, st: "hide" }, { x: x0 + 320, y: -110, st: "idle", side: 1 }][S.ph]; Object.assign(S.B, { hp: HP[S.ph], t: 0, vy: 0, a: 0, n: 0 }); Snd.stopMusic(); }
    function enter(S, B, dt, x0) { // とうじょう → セリフ → たたかい
      const L = env.L, ph = S.ph; let ok = false; B.a += dt;
      if (ph === 2) { B.y = Math.max(FL, B.y - 60 * dt); L.shake = 0.06; ok = B.y <= FL; } else if (ph === 1 || ph === 3) { const y = ph === 1 ? 114 : 120; B.y = Math.min(y, B.y + 90 * dt); ok = B.y >= y; } else { B.vy += 700 * dt; B.y = Math.min(FL, B.y + B.vy * dt); ok = B.y >= FL; if (ok) { L.shake = 0.5; Snd.play("kingLand"); spray(B.x, FL - 4, 20, STONE, 120, 300); } }
      if (ph === 1 && !B.h) B.h = [-1, 1].map((s) => ({ s, x: B.x + s * 70, y: B.y, hp: 2, st: "idle", t: 0, k: "gu", hx: x0 + 192 + s * 112 })); if (ph === 1) for (const h of B.h) h.y = B.y;
      if (!ok) return; const c = { x: B.x - 30, w: 60, y: ph === 1 ? 96 : ph === 3 ? 90 : ph === 4 ? 100 : FL - 56, h: 40 }; S.st = "talk"; fn.bossTalk(TALK[ph], c, () => { S.st = "fight"; S.u = 0; B.t = 0; Snd.play("powerup"); Snd.playMusic(ph === 4 ? "kessen" : "boss"); say(["こうらに 入ったら ジャンプで よけるポ!", "手が ゆかで 休んだら ふむポ!", "まん中の スプリンクラーを たたくポ!", "ゆかに かげが あるのが 本物だポ!", "鉄球が おちたら 上に のるポ!"][ph], 4.5); });
    }
    function damage(S, B, x, y, cols) { const p = env.player; p.vy = -330; p.jumping = true; p.onGround = false; p.onLift = null; S.safe = 0.7; B.hp--; Snd.play("kingStomp"); env.L.shake = 0.35; spray(x, y, 22, cols || FIRE); fn.addScore(1000, x, y - 14); if (B.hp > 0) return false; S.st = "dead"; S.u = 0; B.x = x; B.y = y + 16; Snd.stopMusic(); return true; }
    const onTop = (p, y, d = 18) => p.vy > 20 && p.y + p.h - y < d, bounce = (S, y) => { const p = env.player; p.y = y - p.h; p.vy = -300; p.jumping = true; S.safe = 0.35; Snd.play("bump"); };
    const ouch = (S) => { if (S.safe <= 0) fn.hurt(false); };

    const BOSS = [
      // ---- カラキング
      (S, B, dt, p, x0) => {
        const L = env.L, go = (s) => { B.st = s; B.t = 0; }, lo = x0 + 36, hi = x0 + 348, sh = B.st === "spin" || B.st === "tuck"; B.t += dt; B.a += dt * (B.st === "spin" ? 5 : 1); B.y = FL;
        if (B.st === "walk") { if (Math.abs(p.x + 9 - B.x) > 30) B.want = p.x + 9 > B.x ? 1 : -1; if (B.want && B.want !== B.dir) { B.turn = (B.turn || 0) + dt; if (B.turn > 0.5) { B.dir = B.want; B.turn = 0; } } { const nx = B.x + B.dir * (34 + (3 - B.hp) * 7) * dt; if (nx > lo + 42 && nx < hi - 42 || (nx - x0 - 192) * B.dir < 0) B.x = nx; } if (B.t > 5) go("tuck"); }
        else if (B.st === "tuck") { if (B.t > 0.75) { go("spin"); B.dir = p.x + 9 > B.x ? 1 : -1; B.n = 2 + (3 - B.hp); Snd.play("kick"); } }
        else if (B.st === "spin") { B.x += B.dir * [0, 235, 205, 175][B.hp] * dt; if (env.game.frame % 5 === 0) spray(B.x, FL - 3, 2, ["#ffb04a", "#ffffff"], 50, 60); if (B.x < lo - 8 || B.x > hi + 8) { B.x = clamp(B.x, lo - 8, hi + 8); B.dir *= -1; B.n--; L.shake = 0.2; Snd.play("bump"); if (B.n <= 0) go("dizzy"); } }
        else if (B.st === "dizzy" && B.t > 3.8) { go("walk"); S.safe = 0.9; if (hit(p, B.x - 33, FL - 50, 66, 50)) p.vx = p.x + 9 < B.x ? -170 : 170; }
        const h = sh ? 36 : 50, w = sh ? 25 : 31; if (!hit(p, B.x - w, FL - h, w * 2, h)) return;
        if (onTop(p, FL - h)) { if (sh) bounce(S, FL - h); else if (!damage(S, B, B.x, FL - h)) go("tuck"); } else if (B.st !== "dizzy") ouch(S);
      },
      // ---- ジャンケンハンド
      (S, B, dt, p, x0) => {
        const L = env.L, alive = B.h.filter((h) => h.hp > 0), cx = p.x + 9; B.a += dt; B.t += dt; const busy = alive.some((h) => h.st !== "idle");
        if (!busy && B.t > (alive.length === 1 ? 0.7 : 1.1)) { const h = alive[B.n % alive.length]; h.k = ["gu", "choki", "gu", "pa"][B.n % 4]; h.st = "call"; h.t = 0; B.n++; B.call = 0; Snd.play("select"); }
        for (const h of alive) {
          h.t += dt; const go = (s) => { h.st = s; h.t = 0; }, W2 = h.k === "pa" ? 42 : 23;
          if (h.st === "idle") { h.x += (h.hx - h.x) * Math.min(1, dt * 4); h.y += (84 + Math.sin(B.a * 2 + h.s) * 6 - h.y) * Math.min(1, dt * 5); }
          else if (h.st === "call") { const k = Math.floor(h.t / 0.4); if (k !== B.call) { B.call = k; Snd.play("tick"); } if (h.k === "choki") { h.x += (x0 + 192 + h.s * 160 - h.x) * Math.min(1, dt * 5); h.y += (FL - 18 - h.y) * Math.min(1, dt * 5); } else { h.x += (clamp(cx, x0 + 46, x0 + 338) - h.x) * Math.min(1, dt * (h.k === "pa" ? 3 : 5)); h.y += (56 - h.y) * Math.min(1, dt * 5); } if (h.t > 1.35) { go("go"); Snd.play(h.k === "choki" ? "kick" : "wind"); h.v = 60; } }
          else if (h.st === "go") {
            if (h.k === "choki") { h.v = Math.min(alive.length === 1 ? 250 : 215, h.v + 520 * dt); h.x -= h.s * h.v * dt; if (h.s * (h.x - x0 - 192) < -168) { Snd.play("bump"); go("back"); } }
            else if (h.t > 0.35) { h.v += 1100 * dt; h.y += h.v * dt; const f = FL - (h.k === "pa" ? 11 : 19); if (h.y >= f) { h.y = f; L.shake = 0.45; Snd.play("kingStomp"); spray(h.x, FL - 3, 16, STONE, 100, 300); go("rest"); } }
          } else if (h.st === "rest") { if (h.t > (alive.length === 1 ? 1.7 : 2.1)) go("back"); }
          else if (h.st === "back" || h.st === "ouch") { h.x += (h.hx - h.x) * Math.min(1, dt * 4); h.y += (84 - h.y) * Math.min(1, dt * 4); if (h.t > 0.8) { go("idle"); B.t = 0; } }
          const top = h.y - (h.k === "pa" ? 11 : 19); if ((h.st === "go" || h.st === "rest") && hit(p, h.x - W2, top, W2 * 2, h.k === "pa" ? 22 : 37)) {
            if (h.st === "rest") { if (onTop(p, top)) { h.hp--; if (!damage(S, B, h.x, top, STONE)) { if (h.hp > 0) go("ouch"); else { boom(h.x, h.y); spray(h.x, h.y, 34, STONE, 220, 300); say("あと 1つだポ!", 2); B.t = -0.6; } } } else { const l = cx < h.x; p.x = l ? h.x - W2 - p.w : h.x + W2; } } else ouch(S); }
        }
      },
      // ---- マグマドン
      (S, B, dt, p, x0) => {
        const L = env.L, go = (s) => { B.st = s; B.t = 0; }, bx = x0 + 172; B.a += dt; B.t += dt; B.cd = Math.max(0, (B.cd || 0) - dt); B.rain = Math.max(0, (B.rain || 0) - dt); B.press = Math.max(0, (B.press || 0) - dt * 4);
        const home = x0 + (B.side > 0 ? 302 : 82);
        if (p.vy < 0 && B.cd <= 0 && hit(p, bx, 112, 40, 15)) { p.vy = 50; p.jumping = false; B.cd = 6.5; B.rain = 1.6; B.press = 1; Snd.play("check"); Snd.play("splash"); say("ジャ〜! 水が 出たポ!", 1.6); S.shots = []; if (B.st === "live") { go("stone"); Snd.play("koori"); } }
        if (B.st === "live") { B.x += (home + Math.sin(B.a * 0.9) * 34 - B.x) * Math.min(1, dt * 2); B.shot = (B.shot === undefined ? 1.2 : B.shot) - dt; if (B.shot < 0) { B.shot = [0, 2.1, 2.3, 2.6][B.hp]; B.n++; Snd.play("shoot"); if (B.hp < 3 && B.n % 3 === 0) S.shots.push({ k: "wave", x: B.x - B.side * 34, y: FL - 8, vx: -B.side * 105, vy: 0, g: 0, t: 0 }); else for (let k = 0; k < (B.hp === 1 ? 2 : 1); k++) { const T = 1.15 + k * 0.25, tx = p.x + 9 + k * B.side * -46; S.shots.push({ k: "lava", tx, x: B.x, y: FL - 52, vx: (tx - B.x) / T, vy: -200 - k * 30, g: 2 * (52 + (200 + k * 30) * T) / T / T, t: 0 }); } } }
        else if (B.st === "stone") { if (B.t > 4.2) { go("live"); B.shot = 0.8; Snd.play("achichi"); spray(B.x, FL - 30, 14, FIRE); } }
        else if (B.st === "sink") { B.y = FL + Math.min(60, B.t * 90); if (B.t > 0.9) { B.side *= -1; B.x = x0 + (B.side > 0 ? 302 : 82); go("rise"); Snd.play("gogogo"); } }
        else if (B.st === "rise") { if (B.t > 1.2) B.y = Math.max(FL, FL + 60 - (B.t - 1.2) * 110); if (B.t > 1.8) { B.y = FL; go("live"); B.shot = 1; } }
        const up = FL - B.y + 48; if (up > 8 && hit(p, B.x - 29, FL - up, 58, up)) { if (B.st === "stone") { if (onTop(p, FL - up)) { if (!damage(S, B, B.x, FL - 48, STONE)) go("sink"); } else p.x = p.x + 9 < B.x ? B.x - 29 - p.w : B.x + 29; } else { if (S.safe <= 0) Snd.play("achichi"); ouch(S); if (env.game.mode === "play" && S.safe <= 0) { p.vx = p.x + 9 < B.x ? -150 : 150; p.vy = -220; } } }
      },
      // ---- マジロボ (ぶんしんの 術)
      (S, B, dt, p, x0) => {
        const go = (s) => { B.st = s; B.t = 0; }, cx = p.x + 9; B.a += dt; B.t += dt;
        if (B.st === "hide") { if (B.t > 0.8) { const all = [52, 145, 239, 332].map((v) => x0 + v).filter((v) => Math.abs(v - cx) > 56).sort(() => Math.random() - 0.5), n = Math.min(all.length, 5 - B.hp); B.c = all.slice(0, n).map((x, k) => ({ x, real: k === 0, gone: false, off: k * 1.7 })); go("show"); B.shot = 0; Snd.play("appear"); for (const c of B.c) spray(c.x, 150, 7, ["#c08aff", "#ffe14a", "#ffffff"], 80, 120); } return; }
        if (B.st === "show") {
          const r = B.c[0]; B.x = r.x; B.y = 158 + Math.sin(B.a * 3 + r.off) * 3; const shot = Math.floor((B.t - 0.6) / (B.hp === 1 ? 1.1 : 1.5)); if (B.t > 1.5 && shot > B.shot) { B.shot = shot; Snd.play("laser"); const d = Math.hypot(cx - r.x, p.y + 12 - B.y) || 1; S.shots.push({ k: "star", x: r.x, y: B.y - 8, vx: (cx - r.x) / d * 100, vy: (p.y + 12 - B.y) / d * 100, g: 0, t: 0 }); }
          for (const c of B.c) { if (c.gone) continue; const y = 158 + Math.sin(B.a * 3 + c.off) * 3 - 28; if (B.t < 0.35 || !hit(p, c.x - 18, y, 36, 46)) continue; if (c.real) { if (onTop(p, y, 20)) { if (!damage(S, B, c.x, y)) go("ouch"); return; } ouch(S); } else { c.gone = true; Snd.play("pop"); spray(c.x, 150, 16, ["#c08aff", "#8a5ad8", "#ffffff"]); if (p.vy > 0) { p.vy = -260; p.jumping = true; } fn.addScore(100, c.x, 120); } }
          if (B.t > 5) go("hide");
        } else if (B.st === "ouch" && B.t > 0.9) go("hide");
      },
      // ---- クレイン
      (S, B, dt, p, x0) => {
        const L = env.L, lf = S.lift, go = (s) => { B.st = s; B.t = 0; }, cx = p.x + 9, side = B.side, RF = FL - 86; B.a += dt; B.t += dt; B.y = FL; B.sw = B.sw || { x: B.x - side * 90, y: 60 }; const q = B.sw, ox = q.x, oy = q.y;
        const pace = [0, 0.75, 0.85, 1, 1.15][B.hp], home = x0 + 192 + side * 134; if (B.st !== "hop") B.x += (home - B.x) * Math.min(1, dt * 3);
        const beams = (n) => { for (let k = 0; k < n; k++) S.shots.push({ k: "beam", x: x0 + 40 + Math.random() * 300, y: 30, vx: 0, vy: 0, g: 0, t: -k * 0.4 }); };
        if (B.st === "idle") { q.x += (clamp(cx, x0 + 30, x0 + 354) - q.x) * Math.min(1, dt * 1.5); q.y += (54 - q.y) * Math.min(1, dt * 4); if (B.t > 1.1 * pace) { B.n++; if (B.hp <= 3 && B.n % 3 === 0) beams(5 - B.hp); go(B.hp <= 2 && B.n % 2 === 0 ? "wind" : "aim"); Snd.play("select"); } }
        else if (B.st === "aim") { q.x += (clamp(cx, x0 + 30, x0 + 354) - q.x) * Math.min(1, dt * 5) * (B.t < 0.75 * pace ? 1 : 0); q.y = 54 + (B.t > 0.75 * pace ? rnd(3) : 0); if (B.t > 1.15 * pace) { go("fall"); B.v = 80; Snd.play("wind"); } }
        else if (B.st === "fall") { B.v += 1000 * dt; q.y += B.v * dt; if (q.y >= FL - 17) { q.y = FL - 17; L.shake = 0.5; Snd.play("dokkan"); spray(q.x, FL - 3, 20, STONE, 120, 320); go("rest"); } }
        else if (B.st === "rest") { if (B.t > 2.2) { go("lift"); B.fx = q.x; Snd.play("pipe"); } }
        else if (B.st === "lift") { const k = Math.min(1, B.t / 1.7), e = k * k * (3 - 2 * k), tx = B.x - side * 46; q.x = B.fx + (tx - B.fx) * e; q.y = FL - 17 - (FL - 17 - 108) * e; if (p.onLift === lf && !B.yell && k > 0.4) { B.yell = true; say("クレイン「な、なに!? 鉄球から おりろ〜!」", 2.4); } if (B.t > 3.3) { B.yell = false; go("idle"); } }
        else if (B.st === "wind") { const tx = x0 + 192 + side * 60; q.x += (tx - q.x) * Math.min(1, dt * 5); q.y += (FL - 17 - q.y) * Math.min(1, dt * 5); if (B.t > 0.9) { go("sweep"); B.v = 40; Snd.play("wind"); } }
        else if (B.st === "sweep") { B.v = Math.min(230, B.v + 420 * dt); q.x -= side * B.v * dt; if (side * (q.x - x0 - 192) < -170) { L.shake = 0.3; Snd.play("bump"); go("idle"); } }
        else if (B.st === "hop") { const k = Math.min(1, B.t / 0.9); B.x = B.fx + (x0 + 192 + B.side * 134 - B.fx) * k; B.y = FL - Math.sin(k * Math.PI) * 66; q.x = B.x - B.side * 50; q.y = B.y - 130; if (k >= 1) { L.shake = 0.5; Snd.play("kingLand"); spray(B.x, FL - 3, 16, STONE, 100, 260); go("idle"); if (B.hp === 2) say("クレイン「ぬぬぬ… ほんきを 出すぞ!!」", 2.6); } }
        const ride = B.st === "rest" || B.st === "lift"; lf.dx = q.x - ox; lf.dy = q.y - oy; if (!ride) { if (p.onLift === lf) p.onLift = null; lf.y = -999; lf.w = 0; lf.dx = lf.dy = 0; } else { const was = lf.y > -900; lf.x = q.x - 15; lf.w = 30; lf.y = q.y - 17; if (!was) lf.dx = lf.dy = 0; }
        const L0 = q.x - 15, T0 = q.y - 15; if (hit(p, L0, T0, 30, 31) && p.onLift !== lf) { if (B.st === "fall" || B.st === "sweep") ouch(S); else if (ride && p.y + p.h > lf.y + 9) p.x = cx < q.x ? q.x - 15 - p.w : q.x + 15; }
        if (B.st !== "hop" && hit(p, B.x - 23, RF, 46, 86)) { if (onTop(p, RF, 20)) { if (!damage(S, B, B.x, RF)) { B.side *= -1; B.fx = B.x; B.yell = false; go("hop"); } else { S.st = "talk2"; S.u = 0; B.x = clamp(B.x, x0 + 60, x0 + 320); B.y = FL; lf.y = -999; S.shots = []; B.st = "lose"; fn.bossTalk("rushCraneEnd", { x: B.x - 30, w: 60, y: 100, h: 40 }, () => { S.st = "fly"; S.u = 0; Snd.play("dokkan"); boom(B.x, FL - 30); }); } } else p.x = cx < B.x ? B.x - 23 - p.w : B.x + 23; }
      },
    ];
    function shots(S, dt, p, x0) {
      for (const s of S.shots) { s.t += dt; if (s.k === "beam") { if (s.t < 1.1) continue; s.g = 600; } s.vy += s.g * dt; s.x += s.vx * dt; s.y += s.vy * dt; if (s.k === "flame") { if (s.t > 0.9) s.dead = true; } else if (s.k === "lava" && s.y > FL - 6) { s.k = "flame"; s.t = 0; s.vx = s.vy = s.g = 0; s.y = FL - 7; spray(s.x, FL - 6, 6, FIRE, 80, 120); } else if (s.k === "beam" && s.y > FL - 5) { s.dead = true; Snd.play("bump"); spray(s.x, FL - 5, 8, STONE, 100, 160); } else if (s.x < x0 - 10 || s.x > x0 + 394 || s.y > FL + 8 || s.y < -20 || s.t > 6) s.dead = true;
        const w = s.k === "beam" ? 15 : 6; if (!s.dead && hit(p, s.x - w, s.y - 5, w * 2, 10)) { ouch(S); if (s.k !== "flame" && s.k !== "wave") s.dead = true; } } S.shots = S.shots.filter((s) => !s.dead);
    }

    // ---------------------------------------------------------------- え
    const eyes = (x, y, g = 5) => { for (const s of [-1, 1]) { R(x + s * g - 3, y - 4, 6, 9, O); R(x + s * g - 2, y - 3, 4, 7, "#ffffff"); R(x + s * g - (s > 0 ? 2 : 0), y - 1, 2, 4, O); R(x + s * g - 4 + (s > 0 ? -1 : 1), y - 6, 7, 2, O); } };
    const crown = (x, y) => { R(x - 11, y - 2, 22, 9, O); R(x - 10, y, 20, 6, "#ffd23a"); for (const k of [-9, 0, 9]) { for (let d = 0; d < 8; d++) { const w = Math.floor(d / 2); R(x + k - w - 1, y - 9 + d, w * 2 + 3, 1, O); } for (let d = 0; d < 8; d++) { const w = Math.floor(d / 2); R(x + k - w, y - 8 + d, w * 2 + 1, 1, "#ffd23a"); } R(x + k - 1, y - 11, 3, 3, "#fff6b0"); } for (const k of [-6, 0, 6]) R(x + k - 1, y + 2, 3, 3, k ? "#4ab8e8" : "#ff4a6a"); };
    const stars = (x, y, t) => { for (let k = 0; k < 4; k++) { const a = t * 4 + k * Math.PI / 2; A.drawText(ctx, "*", x + Math.cos(a) * 24, y + Math.sin(a) * 5, "#ffe14a", { align: "center", outline: O }); } };
    function karaKing(x, y, dir, st, a) {
      ctx.save(); ctx.translate(Math.round(x), Math.round(y)); if (dir > 0) ctx.scale(-1, 1); const sh = st === "spin" || st === "tuck", cy = sh ? -18 : -28, r = sh ? 18 : 22, wob = st === "tuck" ? rnd(3) : 0;
      if (!sh) { const s = st === "walk" ? Math.floor(a * 5) % 2 : 0; R(-33, -13, 64, 13, O); R(-32, -12, 62, 9, "#ffe0a0"); R(-32, -5, 62, 3, "#e8b060"); for (let k = 0; k < 5; k++) R(-29 + k * 13 + s * 2, -3, 7, 3, O); R(-33, -36, 17, 26, O); R(-32, -35, 15, 27, "#ffe0a0"); R(-32, -35, 4, 27, "#fff0c8"); if (st === "dizzy") { for (const k of [-29, -21]) { for (let q = 0; q < 5; q++) { R(k + q, -30 + q, 1, 1, O); R(k + 4 - q, -30 + q, 1, 1, O); } } } else { R(-31, -31, 5, 9, "#ffffff"); R(-23, -31, 5, 9, "#ffffff"); R(-31, -29, 2, 6, O); R(-23, -29, 2, 6, O); R(-32, -34, 7, 2, O); R(-24, -34, 7, 2, O); } R(-28, -17, 9, 2, O); }
      const sx = sh ? wob : 8; ell(sx, cy, r + 3, r, O); ell(sx, cy, r + 2, r - 1, "#f08a2a"); ell(sx - 3, cy - 5, r - 6, r - 9, "#ffb04a"); for (let k = 0; k < 60; k++) { const q = k / 60 * Math.PI * 5 + (sh ? a * 3 : 0), d = 3 + k / 60 * (r - 6); R(sx + Math.cos(q) * d - 1, cy + Math.sin(q) * d * 0.9 - 1, 3, 3, "#a84a14"); }
      for (let k = 0; k < 5; k++) { const q = Math.PI + k / 4 * Math.PI; const X = sx + Math.cos(q) * (r + 3), Y = cy + Math.sin(q) * r; ell(X, Y, 3, 3, O); ell(X, Y, 2, 2, "#fff0c8"); } if (sh) { R(-22 + wob, -4, 44, 4, O); if (st === "tuck") { R(-9 + wob, -9, 5, 4, "#ffffff"); R(4 + wob, -9, 5, 4, "#ffffff"); R(-7 + wob, -8, 2, 3, O); R(5 + wob, -8, 2, 3, O); } else crown(sx, cy - r + 1); } else crown(-24, -43); if (st === "tuck") crown(sx, cy - r + 1); ctx.restore();
    }
    function hand(x, y, k, s, a, st) { // 岩の 手。k = gu / choki / pa
      ctx.save(); ctx.translate(Math.round(x), Math.round(y)); if (s > 0) ctx.scale(-1, 1); const C = ["#8a94a8", "#c0cadc", "#5a6478"], B = (X, Y, w, h) => { R(X, Y, w, h, O); R(X + 1, Y + 1, w - 2, h - 2, C[0]); R(X + 1, Y + 1, w - 2, 2, C[1]); R(X + 1, Y + h - 4, w - 2, 3, C[2]); };
      if (k === "pa") { for (let q = 0; q < 4; q++) B(10 + (q % 2) * 2, -11 + q * 5.5, 32, 7); B(-14, -20, 10, 12); B(-42, -11, 56, 22); eyes(-14, 0); R(-36, 3, 8, 2, C[2]); R(2, 6, 9, 2, C[2]); }
      else if (k === "choki") { const o = Math.round(Math.abs(Math.sin(a * 12)) * 7); B(8, -14 - o * 0.5, 34, 9); B(8, -2 + o * 0.5, 34, 9); B(-24, -17, 36, 34); B(0, 6, 14, 10); eyes(-8, -2); }
      else { B(-23, -19, 46, 38); for (let q = 0; q < 4; q++) B(-22 + q * 11, 6, 11, 13); B(-25, -4, 12, 9); eyes(1, -7); }
      R(-4, -17, 1, 4, C[2]); R(-3, -13, 4, 1, C[2]); R(12, -15, 5, 2, "#5aa84a"); if (st === "ouch") for (let q = 0; q < 8; q++) R(-10 + q * 2, -16 + (q % 3) * 4, 2, 3, O); ctx.restore();
    }
    const handMark = (x, y, k) => { R(x - 11, y - 11, 22, 22, O); R(x - 10, y - 10, 20, 20, "#ffffff"); const c = k === "gu" ? "#e84a4a" : k === "pa" ? "#3a8ae8" : "#3ab85a"; if (k === "gu") { ell(x, y + 1, 6, 5, O); ell(x, y + 1, 5, 4, c); } else if (k === "pa") { R(x - 6, y - 1, 12, 8, c); for (let q = 0; q < 4; q++) R(x - 6 + q * 3, y - 8, 2, 8, c); R(x + 6, y, 3, 3, c); } else { R(x - 4, y + 1, 8, 6, c); for (let q = 0; q < 9; q++) { R(x - 2 - q * 0.5, y + 1 - q, 2, 1, c); R(x + 1 + q * 0.5, y + 1 - q, 2, 1, c); } } };
    function magma(x, y, st, a, side) { // マグマドン。y = ゆか
      const cold = st === "stone", c = cold ? ["#7a8090", "#a8b0c0", "#585e70"] : ["#f0501a", "#ff9a2a", "#a82a14"], w = cold ? 0 : Math.sin(a * 5) * 2; for (let d = 0; d < 50; d++) { const k = d / 50, q = (d < 26 ? 24 * Math.sqrt(1 - ((26 - d) / 26) ** 2) + 5 : 29 + (d - 26) * 0.16) + (cold ? 0 : Math.sin(d * 0.35 + a * 6) * 1.6); if (y - 50 + d > FL) break; R(x - q - 1, y - 50 + d - w * (1 - k), q * 2 + 3, 1, O); R(x - q, y - 50 + d - w * (1 - k), q * 2 + 1, 1, d < 5 && !cold ? "#ffe06a" : k > 0.8 ? c[2] : c[0]); R(x - q + 4, y - 50 + d - w * (1 - k), q * 0.5, 1, c[1]); }
      if (y > FL + 20) return; const Y = y - 28 - w; if (!cold) for (let k = 0; k < 5; k++) { const h = 7 + Math.sin(a * 9 + k * 2) * 4; for (let q = 0; q < h; q++) R(x - 20 + k * 10 - (h - q) * 0.3, y - 48 - w - q + Math.abs(k - 2) * 4, Math.max(1, (h - q) * 0.7), 1, q > h - 4 ? "#ffe06a" : "#ff7a1a"); }
      for (const s of [-1, 1]) { const X = x + s * 10 - side * 4; ell(X, Y, 6, 6, O); ell(X, Y, 5, 5, cold ? "#c0c8d8" : "#ffe06a"); R(X - side * 2 - 1, Y - 2, 3, 5, O); for (let q = 0; q < 9; q++) R(X + s * (q - 4), Y - 5 - q * 0.6, 2, 3, O); } R(x - 12 - side * 4, y - 16 - w, 25, 7, O); for (let k = 0; k < 4; k++) R(x - 10 - side * 4 + k * 6, y - 15 - w, 4, 4, cold ? "#c0c8d8" : "#ffe06a");
      if (cold) for (let q = 0; q < 14; q++) { R(x - 18 + (q * 5) % 9, y - 44 + q * 2, 2, 2, "#3e4454"); R(x + 12 + (q * 3) % 7, y - 38 + q * 2, 2, 2, "#3e4454"); }
    }
    let cr = null;
    function crane(S, B, cam, t) { // クレイン (スケッチの 絵を 2ばい) と うごく うで・鉄球
      const im = cr || (cr = window.PopoChars.img("crane", 0)), x = Math.round(B.x - cam), y = Math.round(B.y), s = B.side || 1, q = B.sw, sh = B.st === "aim" || B.st === "lose" ? Math.round(rnd(2)) : 0; ctx.imageSmoothingEnabled = false;
      if (q && B.st !== "lose" && S.st !== "fly") { const tx = q.x - cam, ty = Math.max(6, Math.min(q.y - 40, y - 150)), bx = x - s * 18, by = y - 66; for (let k = 0; k <= 40; k++) { const X = bx + (tx - bx) * k / 40, Y = by + (ty - by) * k / 40; R(X - 5, Y - 5, 11, 11, O); } for (let k = 0; k <= 40; k++) { const X = bx + (tx - bx) * k / 40, Y = by + (ty - by) * k / 40; R(X - 3, Y - 3, 7, 7, k % 8 < 5 ? "#ffc82a" : "#241c30"); } for (let Y = ty + 6; Y < q.y - 15; Y += 7) { ell(tx, Y, 2, 2, O); R(tx - 1, Y - 1, 2, 2, "#c8ccd8"); } ctx.save(); ctx.translate(Math.round(tx), Math.round(q.y)); if (s < 0) ctx.scale(-1, 1); ctx.drawImage(im, 0, 34, 17, 17, -17, -17, 34, 34); ctx.restore(); }
      ctx.save(); ctx.translate(x + sh, y); if (s < 0) ctx.scale(-1, 1); ctx.drawImage(im, 33, 5, 23, 52, -23, -104, 46, 104); ctx.restore(); if (S.st === "fly") { const f = Math.floor(t * 16) % 2; for (const k of [-10, 10]) { R(x + k - 5, y, 10, 14 + f * 6, "#ff7a2a"); R(x + k - 3, y, 6, 9 + f * 5, "#ffe14a"); } }
    }

    function room(ph, x, y, t) { // へやの けしき (384 x 192、左上 x, y)
      const wall = [["#3e3a5e", "#4e4874"], ["#4a4438", "#5e5646"], ["#3a2430", "#4e2e36"], ["#2a1e4e", "#382866"], null][ph]; if (!wall) return; R(x, y, 384, FL, wall[0]); for (let k = 0; k < 8; k++) R(x + k * 48 + 2, y + 2, 44, FL - 4, wall[1]);
      if (ph === 0) for (let k = 0; k < 4; k++) { R(x + 24 + k * 96, y + 46, 48, 70, O); R(x + 26 + k * 96, y + 48, 44, 66, "#c8364a"); A.drawText(ctx, "KRAIN", x + 48 + k * 96, y + 100, "#ffe14a", { align: "center" }); ell(x + 48 + k * 96, y + 72, 14, 14, O); ell(x + 48 + k * 96, y + 72, 12, 12, "#2a2838"); eyes(x + 48 + k * 96, y + 73, 5); }
      else if (ph === 1) for (let k = 0; k < 5; k++) { const X = x + 14 + k * 84; R(X, y, 20, FL, O); R(X + 2, y, 16, FL, "#8a8070"); R(X + 3, y, 4, FL, "#b8ac94"); R(X - 5, y + 20, 30, 9, O); R(X - 4, y + 21, 28, 7, "#a89c86"); R(X + 40, y + 60, 26, 40, O); R(X + 42, y + 62, 22, 36, "#7a92a8"); handMark(X + 53, y + 80, ["gu", "choki", "pa"][k % 3]); }
      else if (ph === 2) { for (let k = 0; k < 4; k++) { const X = x + 20 + k * 100; R(X, y + 60, 56, 92, O); R(X + 2, y + 62, 52, 88, "#6a4a4a"); R(X + 2, y + 62, 12, 88, "#8a6a62"); ell(X + 28, y + 96, 17, 17, O); ell(X + 28, y + 96, 15, 15, "#ff7a2a"); ell(X + 28, y + 99, 10, 9 + Math.sin(t * 8 + k) * 2, "#ffe06a"); R(X + 66, y, 14, FL, O); R(X + 68, y, 10, FL, "#8a5a4a"); R(X + 69, y, 3, FL, "#c08a6a"); } }
      else for (let k = 0; k < 4; k++) { const X = x + 18 + k * 96; R(X, y + 50, 60, 100, O); R(X + 2, y + 52, 56, 96, "#4a3a86"); for (let r = 0; r < 3; r++) { R(X + 2, y + 80 + r * 30, 56, 4, O); for (let q = 0; q < 4; q++) { const c = ["#ff5a9a", "#5affc8", "#ffe14a", "#6ab8ff"][(q + r + k) % 4]; R(X + 7 + q * 13, y + 66 + r * 30, 8, 14, O); R(X + 8 + q * 13, y + 70 + r * 30, 6, 9, c); } } const a = (t * 0.6 + k / 4) % 1; ctx.globalAlpha = 1 - a; ell(X + 76, y + 140 - a * 90, 2 + a * 3, 2 + a * 3, "#c08aff"); ctx.globalAlpha = 1; }
    }
    function back() {
      const S = env.L.biru, x0 = S.D.x0 * TILE, X = Math.round(x0 - env.L.cam), t = S.t, din = x0 - 12 * TILE - Math.round(env.L.cam); if (S.st === "wait" || S.st === "ride" && S.ph === 0) { if (din < W) { R(din, 0, W, FL, "#2e2a4a"); for (let k = 0; k < 10; k++) R(din + 6 + k * 48, 4, 40, FL - 8, "#3e3a5e"); R(din - 6, 0, 8, FL, O); R(din - 4, 0, 4, FL, "#ffc82a"); R(din - 150, 34, 144, 26, O); R(din - 148, 36, 140, 22, "#c8364a"); A.drawText(ctx, "KRAIN TOWER", din - 78, 43, "#ffe14a", { align: "center", outline: O }); } if (X < W) { room(S.ph, X, 0, t); elevator(X, t, S); } return; }
      if (S.st === "open") return; if (S.st !== "ride") { room(S.ph, X, 0, t); if (S.ph < 4) elevator(X, t, S); else fence(X); return; }
      const T = 3.2, k = Math.min(1, S.u / (T - 0.4)), e = k * k * (3 - 2 * k), d = e * 640; for (let q = 0; q < 3; q++) { const y = d - 640 + (q === 0 ? 0 : 0); if (q === 0 && y > -FL) room(S.ph, X, y, t); if (q === 1 && d < FL) room(S.ph - 1, X, d, t); } // 下へ ながれる けしき
      const top = S.ph === 4 ? Math.max(0, d - 640 + FL) : 0; for (let y = top; y < FL; y += 1) { const v = y - d; if (v > -640 + FL && v < 0) { const m = ((v % 64) + 64) % 64; R(X, y, 384, 1, m < 5 ? "#6a6a88" : m < 7 ? O : "#2a2840"); if (m > 20 && m < 40) for (let q = 0; q < 6; q++) R(X + 30 + q * 60, y, 22, 1, m > 22 && m < 38 ? "#ffd88a" : O); } }
      elevator(X, t, S);
    }
    function fence(X) { for (let k = 0; k < 384; k += 24) { R(X + k, FL - 26, 4, 26, O); R(X + k + 1, FL - 25, 2, 25, "#8a8ca4"); } R(X, FL - 28, 384, 4, O); R(X, FL - 27, 384, 2, "#c8ccd8"); R(X, FL - 14, 384, 3, O); R(X, FL - 13, 384, 1, "#c8ccd8"); }
    function elevator(X, t, S) { for (const q of [0, 376]) { R(X + q, 0, 8, FL, O); R(X + q + 2, 0, 4, FL, "#8a8ca4"); } R(X + 73, 34, 46, 18, O); R(X + 74, 35, 44, 16, "#8a8ca4"); R(X + 76, 37, 40, 12, "#1a1020"); A.drawText(ctx, S.st === "ride" && S.ph ? (Math.floor(t * 8) % 2 ? "^ " : "  ") + NAMES[S.ph] : NAMES[S.ph], X + 96, 39, "#ff8a3a", { align: "center" }); }

    function draw() {
      const L = env.L, S = L.biru, cam = Math.round(L.cam), x0 = S.D.x0 * TILE - cam, t = S.t, B = S.B, gx = S.D.gate * TILE - cam; if (S.st !== "open" && gx < W + 4) { R(gx, 0, 16, FL, O); for (let y = 0; y < FL; y += 12) { R(gx + 1, y + 1, 14, 10, "#8a94b0"); R(gx + 1, y + 1, 14, 2, "#d0d8ec"); } }
      if (x0 < W && S.st !== "open") { R(x0, FL, 384, 8, O); R(x0 + 1, FL + 1, 382, 6, "#8a8ca4"); R(x0 + 1, FL + 1, 382, 1, "#e0e4f0"); for (let q = 0; q < 384; q += 16) R(x0 + q, FL + 4, 8, 3, "#ffc82a"); }
      if (S.ph === 2 && S.st !== "ride" && S.st !== "wait" && B) { const X = x0 + 172, y = 112 - Math.round((B.press || 0) * 5), on = !(B.cd > 0); R(X + 18, 0, 5, y, O); R(X + 19, 0, 3, y, "#8a8ca4"); R(X, y, 40, 16, O); R(X + 1, y + 1, 38, 14, on ? "#3a9ae8" : "#5a6478"); R(X + 1, y + 1, 38, 3, on ? "#a8dcff" : "#8a94a8"); for (let d = 0; d < 9; d++) { const w = d < 5 ? d : 8 - d; R(X + 20 - w * 0.7, y + 3 + d, w * 1.4 + 1, 1, on ? "#ffffff" : "#8a94a8"); } if (on && Math.floor(t * 4) % 2) A.drawText(ctx, "^", X + 20, y + 21, "#ffe14a", { align: "center", outline: O }); if (B.rain > 0) for (let k = 0; k < 90; k++) { const a = (k * 53) % 380, b = (k * 37 + t * 420) % FL; R(x0 + a, b, 1, 7, k % 3 ? "#8ad8ff" : "#ffffff"); } }
      if (B) {
        const x = B.x - cam, dead = S.st === "dead"; if (dead && Math.floor(S.u * 16) % 2) { /* てんめつ */ } else if (S.ph === 0) { const st = S.st === "fight" ? B.st : dead ? "dizzy" : "walk"; karaKing(x + (st === "dizzy" && B.t > 3.1 ? rnd(3) : 0), dead ? FL : B.y, B.dir, st, B.a); if (st === "dizzy") stars(x - (B.dir < 0 ? 24 : -24), FL - 60, t); }
        else if (S.ph === 1 && B.h) for (const h of B.h) { if (h.hp <= 0) continue; const X = h.x - cam; if (h.y < 150) { ctx.globalAlpha = 0.3; ell(X, FL - 1, h.k === "pa" && h.st !== "idle" ? 40 : 20, 3, h.st === "go" || h.st === "call" && h.t > 0.8 ? "#ff3a3a" : "#000000"); ctx.globalAlpha = 1; } const ks = h.st === "call" && h.t < 1.2 ? ["gu", "choki", "pa"][Math.floor(h.t * 9) % 3] : h.st === "idle" ? "gu" : h.k; hand(X + (h.st === "go" && h.v < 100 ? rnd(3) : 0), h.y, ks, h.s, B.a, h.st); if (h.st === "call") { fn.say(["ジャン…", "ケン…", "ポン!"][Math.min(2, Math.floor(h.t / 0.4))], X, h.y - 40); if (h.t > 0.8) handMark(X + 34, h.y - 24, h.k); } if (h.st === "rest") A.drawText(ctx, "v", X, h.y - 38 + Math.sin(t * 8) * 2, "#ffe14a", { align: "center", outline: O }); }
        else if (S.ph === 2) { if (B.st === "rise" && B.t < 1.3) for (let k = 0; k < 6; k++) ell(x - 24 + k * 10, FL - (t * 30 + k * 7) % 14, 3, 3, k % 2 ? "#ff7a2a" : "#ffe06a"); magma(x, B.y, dead ? "stone" : B.st, B.a, B.side); if (B.st === "stone" && !dead) A.drawText(ctx, "v", x, FL - 66 + Math.sin(t * 8) * 2, "#ffe14a", { align: "center", outline: O }); }
        else if (S.ph === 3) { if (S.st !== "fight" || B.st === "ouch") fn.majirobo(Math.round(x + (B.st === "ouch" ? rnd(4) : 0)), Math.round(B.y), env.player.x > B.x, false); else if (B.st === "show") for (const c of B.c) { if (c.gone) continue; const X = c.x - cam, y = 158 + Math.sin(B.a * 3 + c.off) * 3; if (c.real) { ctx.globalAlpha = 0.45; ell(X, FL - 1, 17, 3, "#000000"); ctx.globalAlpha = 1; } else ctx.globalAlpha = 0.86; if (B.t < 0.35) ctx.globalAlpha = B.t / 0.35; fn.majirobo(Math.round(X), Math.round(y), env.player.x > c.x, B.t > 1.1); ctx.globalAlpha = 1; } }
        else if (S.ph === 4) { if (B.sw && (B.st === "aim" || B.st === "idle" || B.st === "fall") && S.st === "fight") { ctx.globalAlpha = 0.4; ell(B.sw.x - cam, FL - 1, 18, 3, B.st === "idle" ? "#000000" : "#ff3a3a"); ctx.globalAlpha = 1; } crane(S, B, cam, t); if (B.st === "rest") A.drawText(ctx, "v", B.sw.x - cam, FL - 50 + Math.sin(t * 8) * 2, "#ffe14a", { align: "center", outline: O }); if (B.st === "lift" && env.player.onLift === S.lift) A.drawText(ctx, "JUMP!", x, FL - 124 + Math.sin(t * 10) * 2, "#ffe14a", { align: "center", outline: O }); }
      }
      for (const s of S.shots) { const x = s.x - cam; if (s.k === "lava") { R(s.tx - cam - 9, FL - 1, 19, 2, Math.floor(t * 12) % 2 ? "#ff3a3a" : "#ffd23a"); ell(x, s.y, 6, 6, O); ell(x, s.y, 5, 5, "#ff6a1a"); ell(x - 1, s.y - 1, 2, 2, "#ffe06a"); } else if (s.k === "flame" || s.k === "wave") { const h = (s.k === "wave" ? 16 : 13) + Math.sin(t * 20) * 3; for (let q = 0; q < h; q++) { const w = (h - q) * 0.5 + 1; R(x - w, FL - q - 1, w * 2, 1, q < h * 0.4 ? "#ffe06a" : "#ff6a1a"); } } else if (s.k === "star") { const a = t * 9; for (let k = 0; k < 5; k++) ell(x + Math.cos(a + k * 1.257) * 5, s.y + Math.sin(a + k * 1.257) * 5, 2, 2, "#c08aff"); ell(x, s.y, 4, 4, O); ell(x, s.y, 3, 3, "#ffe14a"); } else if (s.k === "beam" && s.t > 0) { if (s.t < 1.1) { if (Math.floor(s.t * 10) % 2) for (let q = 44; q < FL; q += 9) R(x - 1, q, 2, 4, "#ff5a5a"); ell(x, FL - 1, 14, 2, "#ff3a3a"); } const y = s.y + (s.t < 1.1 ? rnd(2) : 0); R(x - 16, y - 5, 32, 10, O); R(x - 15, y - 4, 30, 3, "#ff8a5a"); R(x - 15, y + 1, 30, 3, "#c8502a"); R(x - 13, y - 1, 26, 2, "#8a3018"); } }
      for (const b of S.booms) { const r = 8 + b.t * 80; ctx.globalAlpha = 1 - b.t / 0.4; ell(b.x - cam, b.y, r, r, "#ff8a2a"); ell(b.x - cam, b.y, r * 0.65, r * 0.65, "#ffe14a"); ctx.globalAlpha = 1; }
    }
    function hud() {
      const S = env.L.biru, B = S.B; if (B && S.st === "fight") { const n = HP[S.ph]; for (let k = 0; k < n; k++) { const x = W / 2 - (n - 1) * 8 + k * 16; ell(x, 45, 5, 5, O); ell(x, 45, 4, 4, k < B.hp ? "#ff4a5a" : "#3a3450"); if (k < B.hp) R(x - 2, 42, 2, 2, "#ffc0c8"); } }
      if (S.says) { ctx.globalAlpha = 0.72; R(0, H - 27, W, 22, "#1a1030"); ctx.globalAlpha = 1; fn.say(S.says.s, W / 2, H - 22); }
    }
    return { init, move, update, back, draw, hud, karaKing, hand, magma };
  }
  window.PopoBiru = { create };
})();
