// 7-4 よるの ようがん海 (湊の えらんだ 案 + 湊の アイデア)
//   岩の いかだ: のっていると だんだん しずむ。はなれると また うく
//   メラウオ: ようがんから とびだす ほのおの 魚。せなかが もえているので ふめない。アイスポポなら カチーン!
//   アイスポポ (湊の アイデア): アイスクリスタルを とると 全身が 水色の 氷に。8 びょうだけ ようがんの 上を 走れて、敵も さわると こおる
//   マグマザブーン (湊の アイデア): おおなみ ザブーンの マグマバージョン。さいごに うしろから おいかけてくる
// levels.js で b.yogan = { rafts: [[x, よこに うごく はば, はやさ]], fish: [[x, ずらす 時間, よこに とぶ はば]], ice: [[x, y]], chase: { from, wake, shore } } (マス)
(() => {
  "use strict";
  const ICE = 8, FLOAT = 183, SINK = 7.5, SEA = 192;
  function create(env) {
    const { ctx, W, H, A, Snd, TILE, fn } = env, O = A.OUTLINE;
    const R = (x, y, w, h, c) => { ctx.fillStyle = c; ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); };
    const ell = (x, y, rx, ry, c) => { for (let d = -Math.floor(ry); d <= ry; d++) { const q = Math.round(rx * Math.sqrt(Math.max(0, 1 - (d / (ry + 0.5)) ** 2))); R(x - q, y + d, q * 2 + 1, 1, c); } };
    const hash = (a, b = 1) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };
    const lift = (x, y, w) => ({ x, y, x0: x, y0: y, w, h: 8, axis: "yo", range: 0, speed: 1, t: 0, dx: 0, dy: 0, art: null });
    const isLava = (x) => fn.tileAt(Math.floor(x / TILE), 12) === fn.LAVA;

    function init(lv) {
      const L = env.L, D = lv.yogan; L.yogan = null; if (!D) return;
      const S = L.yogan = { t: 0, D, big: null, say: null, froze: null, ice: [], floor: lift(-999, 9999, 60), bits: [] };
      S.rafts = D.rafts.map(([x, range = 0, sp = 24], i) => { const lf = lift(x * TILE, FLOAT, 56); L.lifts.push(lf); return { lf, x0: x * TILE, range: range * TILE, sp, y: FLOAT, id: i, wet: 0 }; });
      S.fish = D.fish.map(([x, off = 0, dx = 0]) => ({ x: x * TILE, x0: x * TILE, dx: dx * TILE, t: off, y: 230, vy: 0, st: "wait", ko: 0 }));
      S.gems = D.ice.map(([x, y]) => ({ x: x * TILE + 8, y: y * TILE + 8, wait: 0 }));
      L.lifts.push(S.floor);
    }
    const spray = (x, y, n, cols, up = 130) => { for (let k = 0; k < n; k++) env.L.particles.push({ x: x + (Math.random() - 0.5) * 16, y, vx: (Math.random() - 0.5) * 110, vy: -up * (0.4 + Math.random() * 0.7), g: 480, t: 0, life: 0.6, color: cols[k % cols.length], size: 2 }); };
    const FIRE = ["#ffe070", "#ff9a30", "#ff5a20"], COLD = ["#ffffff", "#c8f4ff", "#7ad8ff"];

    // ---------------------------------------------------------------- リフトの まえ (いかだと こおりの 床の 場所を きめる)
    function before(dt) {
      const L = env.L, S = L.yogan, p = env.player; S.t += dt;
      for (const r of S.rafts) {
        const on = p.onLift === r.lf; r.on = on;
        r.y = on ? r.y + (r.range ? 3 : SINK) * dt : Math.max(FLOAT, r.y - 22 * dt);
        if (r.y > 204) r.y = 204;
        r.lf.y0 = r.y + (on ? 0 : Math.sin(S.t * 2 + r.id) * 0.8);
        if (r.range) r.lf.x0 = r.x0 + (0.5 - Math.cos(S.t * r.sp / r.range * Math.PI) / 2) * r.range;
        if (on && r.y > 190 && env.game.frame % 8 === 0) { spray(r.lf.x + Math.random() * 56, 196, 2, FIRE, 80); if (env.game.frame % 24 === 0) Snd.play("bukubuku"); }
      }
      const cx = p.x + p.w / 2, ice = p.ice > 0 && (isLava(cx) || isLava(p.x + 2) || isLava(p.x + p.w - 2));
      const f = S.floor; f.x = f.x0 = cx - 30; f.y0 = ice ? SEA : 9999; f.y = f.y0; f.dx = f.dy = 0;
      if (p.onLift === f && !ice) p.onLift = null;
    }
    // ---------------------------------------------------------------- アイスポポ
    function makeIce(x, y) {
      const p = env.player, first = !(p.ice > 0); p.ice = ICE; Snd.play("koori");
      for (let k = 0; k < 14; k++) fn.sparkle(x + Math.cos(k * 0.45) * 16, y + Math.sin(k * 0.45) * 16, COLD[k % 3]);
      if (first) env.L.popups.push({ x: p.x - 8, y: p.y - 30, text: "ICE POPO!", t: 0 });
    }
    function update(dt) {
      const L = env.L, S = L.yogan, p = env.player, cx = p.x + p.w / 2, by = p.y + p.h;
      if (L.shake > 0) L.shake -= dt;
      if (p.ice > 0) {
        const was = p.ice; p.ice = Math.max(0, p.ice - dt);
        if (p.ice < 2.5 && Math.floor(was * 3) !== Math.floor(p.ice * 3)) Snd.play("tick");
        if (p.ice <= 0) { Snd.play("shatter"); spray(cx, p.y + 14, 12, COLD, 120); }
        if (env.game.frame % 5 === 0) fn.sparkle(p.x + Math.random() * p.w, p.y + Math.random() * p.h, COLD[env.game.frame % 3]);
        if (p.onLift === S.floor) { const k = Math.round(cx / 8), q = S.ice.find((i) => i.k === k); if (q) q.t = 0; else S.ice.push({ k, t: 0 }); if (Math.abs(p.vx) > 60 && env.game.frame % 4 === 0) spray(cx - 6, SEA, 1, COLD, 90); }
      }
      for (const q of S.ice) q.t += dt; S.ice = S.ice.filter((q) => q.t < 1.3);
      for (const g of S.gems) {
        if (g.wait > 0) { g.wait -= dt; continue; }
        if (Math.abs(cx - g.x) < 17 && Math.abs(p.y + p.h / 2 - g.y) < 23) { g.wait = 5; makeIce(g.x, g.y); fn.addScore(300, g.x, g.y - 12); }
      }
      for (const f of S.fish) moveFish(f, dt, p, cx, by);
      if (env.game.mode === "play") chase(S, p, dt, cx);
      if (S.say && (S.say.t -= dt) <= 0) S.say = null;
    }
    function moveFish(f, dt, p, cx, by) {
      f.t += dt; const seen = Math.abs(f.x0 - env.L.cam - W / 2) < W / 2 + 40;
      if (f.st === "wait") { f.y = 230; if (f.t > 1.9) { f.st = "ready"; f.t = 0; } return; }
      if (f.st === "ready") { if (f.t > 0.85) { f.st = "jump"; f.t = 0; f.vy = -345; f.y = 200; f.dir = f.dx < 0 ? -1 : 1; f.x = f.x0; spray(f.x, 196, seen ? 9 : 0, FIRE); if (seen) Snd.play("splash"); } return; }
      if (f.st === "ice") { f.vy += 620 * dt; f.y += f.vy * dt; if (f.y > 215) { f.st = "wait"; f.t = -2.5; } return; }
      f.vy += 620 * dt; f.y += f.vy * dt; f.x = f.x0 + f.dx * Math.min(1, f.t / 1.11);
      if (f.y > 204 && f.vy > 0) { f.st = "wait"; f.t = 0; if (seen) spray(f.x, 196, 6, FIRE, 90); return; }
      if (env.game.mode === "play" && Math.abs(f.x - cx) < 14 && p.y < f.y + 6 && by > f.y - 7) {
        if (p.ice > 0 || p.star > 0) { f.st = "ice"; f.vy = -120; Snd.play("kachin"); spray(f.x, f.y, 8, COLD); fn.addScore(500, f.x, f.y - 14); }
        else fn.hurt(false);
      }
    }
    // ---------------------------------------------------------------- マグマザブーン
    function chase(S, p, dt, cx) {
      const C = S.D.chase, L = env.L; if (!C) return;
      if (!S.big && !S.froze && cx > C.wake * TILE && cx < (C.shore - 20) * TILE) {
        S.big = { x: p.x - 340, t: 0, v: 190 }; S.say = { t: 3.4, s: "あつあつの なみに のみこんでやる〜!" }; Snd.play("kingRoar"); L.shake = 0.6;
      }
      const b = S.big; if (!b) return;
      b.t += dt; const late = cx > (C.from + (C.shore - C.from) * 0.55) * TILE; b.late = late;
      b.v += ((b.t < 1.8 ? 205 : late ? 124 : 112) - b.v) * Math.min(1, dt * 2);
      b.x = Math.max(b.x + b.v * dt, p.x - (b.t < 1.8 ? 330 : 142));
      if (b.x > p.x - 76 && !b.near) { b.near = 1; Snd.play("wind"); } else if (b.x < p.x - 110) b.near = 0;
      if (cx > C.shore * TILE + 14 && p.onGround) { // 岸の 大きな クリスタルの 力で カチーン!
        b.last = true; p.ice = 0; b.x = Math.max(b.x, p.x - 210) + 420 * dt; if (b.x < C.shore * TILE - 36) return; // ザバーッと とびかかって…
        S.froze = { x: C.shore * TILE - 36, t: 0 }; S.big = null; S.say = { t: 3.6, s: "さ、さ、さむい〜…" }; Snd.play("kachin"); Snd.play("koori"); L.shake = 0.5;
        for (let k = 0; k < 24; k++) fn.sparkle(S.froze.x - 60 + Math.random() * 100, 70 + Math.random() * 120, COLD[k % 3]); fn.addScore(3000, p.x, p.y - 20); return;
      }
      if (!b.last && b.x > p.x - 4) {
        if (p.shield) { fn.hurt(true); p.shield = false; p.invuln = 2; b.x = p.x - 142; p.vy = -260; Snd.play("splash"); }
        else if (!(p.invuln > 0)) { p.ice = 0; fn.die(); spray(p.x, p.y + 10, 20, FIRE, 260); }
      }
    }
    const camX = () => { const p = env.player; return p.x + p.w / 2 - 200; };

    // ---------------------------------------------------------------- 絵
    function crystal(x, y, s = 1) { // アイスクリスタル
      for (let k = 0; k < 20 * s; k++) { const u = k / (20 * s), w = (u < 0.3 ? u / 0.3 : u < 0.62 ? 1 : (1 - u) / 0.38) * 7 * s; R(x - w - 1, y - 10 * s + k, w * 2 + 3, 1, O); }
      for (let k = 1; k < 20 * s - 1; k++) { const u = k / (20 * s), w = (u < 0.3 ? u / 0.3 : u < 0.62 ? 1 : (1 - u) / 0.38) * 7 * s - 0.5; if (w < 0.5) continue; const Y = y - 10 * s + k; R(x - w, Y, w * 2 + 1, 1, "#7ad8ff"); R(x - w, Y, w, 1, "#c8f4ff"); R(x + w * 0.45, Y, w * 0.55 + 1, 1, "#3aa0e0"); }
      R(x - 3 * s, y - 4 * s, 2 * s, 5 * s, "#ffffff");
    }
    function raft(r) {
      const x = r.lf.x - env.L.cam, y = Math.round(r.lf.y); if (x < -60 || x > W + 10) return;
      const sh = r.on && r.y > 189 ? Math.round(Math.sin(env.L.yogan.t * 50)) : 0, hot = Math.max(0, Math.min(1, (r.y - FLOAT) / 14));
      for (let k = 0; k < 56; k++) { const e = Math.min(k, 55 - k), d = Math.min(12, 3 + e * 1.3 + hash(k >> 2, r.id) * 3), top = e < 1 ? 1 : 0; R(x + k + sh, y + top, 1, d, O); if (e < 1) continue; R(x + k + sh, y + 1, 1, d - 2, "#6e6478"); R(x + k + sh, y + 1, 1, 2, r.range ? "#e8b050" : "#a89cb0"); if (d > 6) R(x + k + sh, y + d - 4, 1, 3, hot > 0.5 ? "#d8481a" : "#4a4054"); if (hash(k, r.id + 3) > 0.84) R(x + k + sh, y + 4, 1, 3, hot > 0.25 ? "#ff9a30" : "#3a3244"); }
      for (let k = 0; k < 8; k++) R(x + k * 8 + Math.sin(env.L.yogan.t * 4 + k) * 2 - 3, 197 + (k & 1), 6, 2, k & 1 ? "#ffd050" : "#ff8a28");
    }
    function fishArt(x, y, a, face, t, ice) { // メラウオ
      ctx.save(); ctx.translate(Math.round(x), Math.round(y)); ctx.scale(face, 1); ctx.rotate(a);
      if (!ice) { for (let k = 0; k < 6; k++) { const h = 7 + Math.sin(t * 18 + k * 2) * 3 - Math.abs(k - 2) * 0.8; for (let d = 0; d < h; d++) R(-11 + k * 3.2 - d * 0.7, -5 - d, Math.max(1, (h - d) * 0.6), 1, d < h * 0.4 ? "#ffe070" : d < h * 0.7 ? "#ff9a30" : "#ff5a20"); } }
      const B = ice ? ["#7ad8ff", "#c8f4ff", "#3aa0e0"] : ["#f0522a", "#ff9a50", "#a82a1c"];
      const w = Math.round(Math.sin(t * 14) * 2); for (let k = 0; k < 7; k++) { R(-19 + k, -2 - (7 - k) + w, 2, (7 - k) * 2 + 4, O); } for (let k = 0; k < 6; k++) R(-18 + k, -1 - (6 - k) + w, 1, (6 - k) * 2 + 2, ice ? "#c8f4ff" : "#ffb030");
      ell(0, 0, 13, 8, O); ell(0, 0, 12, 7, B[0]); ell(1, 3, 9, 3, B[1]); R(-9, -5, 14, 1, B[2]); for (let k = 0; k < 3; k++) R(-7 + k * 4, -2 + (k & 1), 2, 3, B[2]);
      ell(6, -2, 4, 4, O); ell(6, -2, 3, 3, "#ffffff"); R(6, -3, 2, 4, O); if (!ice) { R(2, -7, 3, 2, O); R(4, -6, 4, 2, O); } R(9, 3, 4, 1, O); if (ice) { R(-6, -5, 5, 2, "#ffffff"); R(-8, -3, 2, 2, "#ffffff"); }
      ctx.restore();
    }
    function big(S, cam) { // マグマザブーン (形は 2-3 の ザブーンと 同じ)
      const M = { sea: ["#ff7a28", "#e8481c", "#b82a18"], line: "#ffc048", foam: "#ffb038", tip: "#fff0a0" }, C = { sea: ["#a8ecff", "#7accf4", "#4a9cdc"], line: "#e8fbff", foam: "#c8f0ff", tip: "#ffffff" };
      if (S.big) { const x = S.big.x - cam; fn.bigWave(x, SEA + 6, S.t, Math.min(1, S.big.t / 1.3), S.big.late, M); for (let k = 0; k < 6; k++) { const u = (S.t * 0.9 + k * 0.17) % 1; ell(x + 20 - k * 16 + u * 24, 60 - Math.sin(u * 3.1) * 26 + u * 60, 2, 2, k & 1 ? "#ffe070" : "#ff8a28"); } }
      if (S.froze) { const q = S.froze, x = q.x - cam; q.t += 1 / 60; if (x < -90) return; fn.bigWave(x, SEA + 6, 0.4, 1, true, C); for (let k = 0; k < 5; k++) { const X = x + 14 - k * 13, h = 12 + (k * 7) % 9; for (let d = 0; d < h; d++) { const w = Math.max(1, (h - d) * 0.35); R(X - w / 2 - 1, 70 + (k ? 6 : 0) + d, w + 2, 1, O); R(X - w / 2, 70 + (k ? 6 : 0) + d, w, 1, "#e8fbff"); } } for (let k = 0; k < 4; k++) if (Math.floor(S.t * 3 + k) % 4 === 0) { const a = x - 20 - k * 24, b = 90 + (k * 31) % 70; R(a - 3, b, 7, 1, "#ffffff"); R(a, b - 3, 1, 7, "#ffffff"); } }
    }
    function drawFar() { big(env.L.yogan, Math.floor(env.L.cam)); }
    function draw() { // ポポの うしろ
      const L = env.L, S = L.yogan, cam = Math.floor(L.cam), t = S.t;
      for (const q of S.ice) { const x = q.k * 8 - cam; if (x < -20 || x > W + 20 || !isLava(q.k * 8)) continue; const s = q.t < 0.8 ? 1 : (1.3 - q.t) / 0.5, w = 9 * s; R(x - w - 1, SEA - 1, w * 2 + 2, 6 * s + 2, "#3a78b8"); R(x - w, SEA, w * 2, 5 * s, "#9ae4ff"); R(x - w, SEA, w * 2, 1, "#ffffff"); if (q.k % 2) R(x - 2, SEA + 2, 5, 1, "#e8fbff"); }
      for (const r of S.rafts) raft(r);
      for (const g of S.gems) { const x = g.x - cam, y = g.y + Math.sin(t * 3 + g.x) * 2; if (x < -30 || x > W + 30) continue; if (g.wait > 0) { if (g.wait < 1) { ctx.globalAlpha = 1 - g.wait; crystal(x, y); ctx.globalAlpha = 1; } continue; } ctx.globalAlpha = 0.22 + Math.sin(t * 5) * 0.06; ell(x, y, 19, 19, "#8ae4ff"); ctx.globalAlpha = 1; crystal(x, y); const k = Math.floor(t * 5 + g.x) % 4; if (k < 2) R(x + 8 - k * 14, y - 9 + k * 6, 2, 2, "#ffffff"); }
      const C = S.D.chase; if (C) { const x = C.shore * TILE + 34 - cam; if (x > -40 && x < W + 40) { ctx.globalAlpha = 0.2 + Math.sin(t * 4) * 0.05; ell(x, 150, 34, 38, "#8ae4ff"); ctx.globalAlpha = 1; crystal(x - 13, 163, 1.3); crystal(x + 12, 166, 1.1); crystal(x, 152, 2.5); } }
      for (const f of S.fish) {
        const x = f.x0 - cam; if (x < -90 || x > W + 90) continue;
        if (f.st === "ready") for (let k = 0; k < 5; k++) { const u = (f.t * 2.2 + k * 0.21) % 1; ell(x - 9 + k * 5, 197 - u * 12, 2 + (k & 1), 2, k & 1 ? "#ffe070" : "#ff9a30"); }
        else if (f.st !== "wait") { const face = f.dir || 1; fishArt(f.x - cam, f.y, f.st === "ice" ? 0.2 : Math.atan2(f.vy, 210), face, f.t, f.st === "ice"); }
      }
    }
    function icePopo(img, white, x, y, t) { // 全身 氷: 光る すじが キラーンと とおる
      ctx.drawImage(img, x, y); const s = Math.floor(t * 34) % 62 - 6;
      if (s < 40) { ctx.save(); ctx.beginPath(); for (let k = 0; k < 32; k += 2) ctx.rect(x + s - k / 2 + 4, y + k, 4, 2); ctx.clip(); ctx.drawImage(white, x, y); ctx.restore(); }
    }
    function front() {
      const L = env.L, S = L.yogan, p = env.player, cam = Math.floor(L.cam);
      if (p.ice > 0 && !p.hidden) { // あと どれくらい? (頭の 上の バー)
        const x = Math.round(p.x + p.w / 2 - cam), y = Math.round(p.y - 14), u = p.ice / ICE, hot = p.ice < 2.5, on = !hot || Math.floor(p.ice * 6) % 2; R(x - 16, y, 32, 6, O); R(x - 15, y + 1, 30, 4, "#2a3a5a"); R(x - 15, y + 1, 30 * u, 4, on ? (hot ? "#ff6a4a" : "#6ad8ff") : "#ffffff"); R(x - 15, y + 1, 30 * u, 1, "#e8fbff");
      }
      if (S.say) { const x = (S.big || S.froze || { x: 0 }).x - cam; if (x > -130) fn.bubble(["マグマザブーン", S.say.s], Math.max(90, x), 44); }
    }
    function hud() {
      const S = env.L.yogan, p = env.player;
      if (p.ice > 0) { crystal(318, 42, 0.7); A.drawText(ctx, "ICE " + Math.ceil(p.ice), 330, 38, p.ice < 2.5 ? "#ff8a6a" : "#a8ecff", { outline: O }); }
      if (S.big && S.big.late && !S.say && Math.floor(S.t * 4) % 2) fn.big("→ で にげろ!", "#ffe070", 60);
    }
    return { init, before, update, drawFar, draw, front, hud, camX, icePopo, fishArt, crystal };
  }
  window.PopoYogan = { create };
})();
