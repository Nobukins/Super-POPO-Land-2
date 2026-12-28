// 7-1 ふんか! ようがんの 山みち
//   ゴゴゴ… と ゆれる → ドッカーン! → もえる 岩が ふってくる (おちる 所に 赤い しるしが 出る)
//   おちた 岩は さいしょ まっか (さわると あちち)。すぐ さめて 足場に なる。しばらくすると くずれる
//   ようがんの 上に おちた 岩は ぷかぷか うく。レンガは こわす。屋根の 下に いれば だいじょうぶ
//   levels.js: b.funka = { zones: [[x0, x1, { n: 岩の 数, fast: さいごの 大ふんか }]], spots: [[x, おくれ]] (かならず 岩が おちる 所) }
(() => {
  "use strict";
  const CALM = 2.2, RUMBLE = 1.3, RAIN = 2.6; // びょう
  const MARK = 1.15, HOT = 0.8, LIVE = 9, LIVE2 = 5, RW = 32, RH = 26;
  function create(env) {
    const { ctx, W, H, A, Snd, TILE, T, fn } = env;
    const O = A.OUTLINE, FONT = '12px "DotGothic16", "Hiragino Kaku Gothic ProN", "Noto Sans JP", sans-serif';
    const R = (x, y, w, h, c) => { ctx.fillStyle = c; ctx.fillRect(Math.round(x), Math.round(y), w, h); };
    const hash = (a, b) => { const n = Math.sin(a * 127.1 + b * 311.7) * 43758.5; return n - Math.floor(n); };
    let cone = null; const rockImg = {};
    function init(lv) {
      env.L.funka = lv.funka ? { ...lv.funka, t: 0, phase: "calm", rocks: [], bits: [], pow: 0, plan: [] } : null;
    }
    const zoneNow = (F) => { const x = env.player.x / TILE; return F.zones.find((z) => x >= z[0] && x <= z[1]); };
    // 岩が おちて 止まる 所。レンガは とおりぬける
    function landing(x) {
      const L = env.L, c0 = Math.floor((x + 5) / TILE), c1 = Math.floor((x + RW - 6) / TILE);
      for (let r = Math.max(0, Math.floor((L.camY - 40) / TILE)); r < L.rows; r++) for (let c = c0; c <= c1; c++) {
        const t = fn.tileAt(c, r);
        if (t === T.LAVA) return { y: r * TILE + 6, lava: true };
        if ((fn.isSolid(t) && t !== T.BRICK) || (t >= T.SLOPE_U && t <= T.SLOPE_D2L)) return { y: r * TILE, lava: false };
      }
      return null;
    }
    function drop(x, spot) {
      const F = env.L.funka;
      if (F.rocks.some((q) => q.spot === spot && spot !== null)) return;
      if (spot === null && (F.rocks.some((q) => Math.abs(q.x - x) < RW + 6) || F.spots.some((s) => Math.abs(s[0] * TILE - x) < RW + 14))) return;
      const g = landing(x); if (!g) return;
      F.rocks.push({ x, y: env.L.camY - 60, vy: 0, floor: g.y, lava: g.lava, spot, state: "mark", t: 0, r: Math.floor(x) % 3, lf: null });
    }
    function gone(q) { q.dead = true; if (q.lf) { const L = env.L; L.lifts = L.lifts.filter((l) => l !== q.lf); if (env.player.onLift === q.lf) env.player.onLift = null; } }
    function update(dt) {
      const L = env.L, F = L.funka, p = env.player, z = zoneNow(F), o = z && z[2] || {};
      F.t += dt; F.clock = (F.clock || 0) + dt; if (L.shake > 0) L.shake -= dt;
      const go = (s) => { F.phase = s; F.t = 0; };
      F.pow += ((F.phase === "rain" ? 1 : F.phase === "rumble" ? 0.35 : 0) - F.pow) * Math.min(1, dt * 5);
      if (F.phase === "calm") { if (z && F.t > (o.fast ? 0.7 : CALM)) { go("rumble"); Snd.play("gogogo"); } }
      else if (F.phase === "rumble") {
        L.shake = 0.1;
        if (F.t > (o.fast ? 0.8 : RUMBLE)) {
          go("rain"); L.shake = 0.5; Snd.play("dokkan"); F.plan = [];
          const n = o.n === undefined ? 2 : o.n;
          for (let i = 0; i < n; i++) F.plan.push({ at: 0.25 + i * (2 / Math.max(1, n)), lead: i % 2 === 0 });
          for (const s of F.spots) if (Math.abs(s[0] * TILE - p.x) < 340) F.plan.push({ at: 0.1 + (s[1] || 0), spot: s });
        }
      } else {
        for (const q of F.plan) if (!q.done && F.t >= q.at) {
          q.done = true;
          if (q.spot) drop(q.spot[0] * TILE, q.spot);
          else if (z) drop(Math.max(8, p.x + p.w / 2 - RW / 2 + (q.lead ? p.vx * 0.9 : (Math.random() < 0.5 ? -1 : 1) * (50 + Math.random() * 60))), null);
        }
        if (F.t > (o.fast ? 1.9 : RAIN)) go("calm");
      }
      for (const q of F.rocks) {
        q.t += dt; const top = q.floor - RH;
        const hit = p.x + p.w > q.x + 5 && p.x < q.x + RW - 5 && p.y + p.h > q.y + 5 && p.y < q.y + RH - 2;
        if (q.state === "mark") { q.y = L.camY - 60; if (q.t > MARK) { q.state = "fall"; q.vy = 260; } }
        else if (q.state === "fall") {
          q.vy = Math.min(430, q.vy + 500 * dt); q.y += q.vy * dt;
          if (env.game.frame % 3 === 0) F.bits.push({ x: q.x + 8 + Math.random() * 16, y: q.y, vx: 0, vy: -10, t: 0, life: 0.35, g: 0, c: Math.random() < 0.5 ? "#ffb03a" : "#ff6a2a" });
          for (const c of [Math.floor((q.x + 5) / TILE), Math.floor((q.x + RW - 6) / TILE)]) { const r = Math.floor((q.y + RH) / TILE); if (r * TILE < q.floor && fn.tileAt(c, r) === T.BRICK) { fn.setTile(c, r, T.EMPTY); fn.debris(c, r); Snd.play("brick"); } }
          for (const e of L.enemies) if (e.alive && e.active && e.state !== "dead" && e.x < q.x + RW - 4 && e.x + e.w > q.x + 4 && e.y + e.h > q.y && e.y < q.y + RH) fn.killEnemy(e, e.x < q.x ? -1 : 1, true);
          if (hit) fn.hurt();
          if (q.y >= top) {
            q.y = top; q.state = "hot"; q.t = 0;
            if (q.x + RW > L.cam && q.x < L.cam + W) { Snd.play("iwa"); L.shake = Math.max(L.shake || 0, 0.15); }
            for (let i = 0; i < 9; i++) F.bits.push({ x: q.x + 16, y: q.floor - 3, vx: (i - 4) * 26, vy: -60 - Math.random() * 90, t: 0, life: 0.6, g: 420, c: q.lava ? (i % 2 ? "#ffd040" : "#ff7a20") : (i % 2 ? "#ffb03a" : "#8a6a72") });
          }
        } else if (q.state === "hot") {
          if (hit) fn.hurt();
          if (q.t > HOT) { q.state = "cool"; q.t = 0; q.lf = { x: q.x + 1, y: top + 2, x0: q.x + 1, y0: top + 2, w: RW - 2, h: 8, axis: "rock", range: 0, speed: 1, t: 0, dx: 0, dy: 0, art: null }; L.lifts.push(q.lf); for (let i = 0; i < 5; i++) F.bits.push({ x: q.x + 4 + i * 6, y: top, vx: 0, vy: -26 - i * 4 % 12, t: 0, life: 0.7, g: 0, c: "#f4e8f0" }); }
        } else {
          if (q.lava) { q.lf.y0 = top + 2 + Math.sin(F.clock * 2.4 + q.x) * 1.5; q.y = q.lf.y - 2; }
          if (q.t > (q.spot ? LIVE : LIVE2)) { gone(q); for (let i = 0; i < 8; i++) F.bits.push({ x: q.x + 4 + (i % 4) * 8, y: q.y + 6 + (i >> 2) * 10, vx: (i % 4 - 1.5) * 30, vy: -50, t: 0, life: 0.6, g: 500, c: i % 2 ? "#6a5660" : "#4a3a46" }); if (q.x + RW > L.cam && q.x < L.cam + W) Snd.play("brick"); }
        }
        if (Math.abs(q.x - p.x) > 640) gone(q);
      }
      F.rocks = F.rocks.filter((q) => !q.dead);
      for (const b of F.bits) { b.t += dt; b.vy += b.g * dt; b.x += b.vx * dt; b.y += b.vy * dt; }
      F.bits = F.bits.filter((b) => b.t < b.life);
    }
    // ---- 絵
    function rockArt(kind, r) { // kind: hot / cool
      const k = kind + r; if (rockImg[k]) return rockImg[k];
      const c = document.createElement("canvas"); c.width = RW; c.height = RH + 2; const g = c.getContext("2d"), hot = kind === "hot";
      const px = (x, y, q) => { g.fillStyle = q; g.fillRect(x, y, 1, 1); };
      const inside = (x, y) => { const dx = (x - 15.5) / 15.5, dy = (y - 13.5) / 13.5, a = Math.atan2(dy, dx), w = 0.97 - 0.06 * (1 + Math.sin(a * 5 + r * 2)) ; return Math.pow(Math.abs(dx), 3) + Math.pow(Math.abs(dy), 3) < w; };
      for (let y = 0; y < RH + 2; y++) for (let x = 0; x < RW; x++) if (inside(x, y)) {
        const edge = !inside(x - 1, y) || !inside(x + 1, y) || !inside(x, y - 1) || !inside(x, y + 1) || y === 0 || y === RH + 1;
        const s = (x + y * 1.6) / 70 + (hash(x >> 2, (y >> 2) + r * 9) - 0.5) * 0.22;
        const crack = Math.abs(Math.sin(x * 0.42 + r) * 3 + 13 - y + Math.sin(y * 0.8) * 1.5) < 0.9 || (Math.abs(x - 13 - r * 3 - Math.sin(y * 0.7) * 2) < 0.8 && y > 11) || (Math.abs(x - 22 + r * 2 + Math.sin(y * 0.6) * 2) < 0.8 && y < 13);
        px(x, y, edge ? O : hot ? (crack ? "#fff6a0" : s < 0.24 ? "#ffd040" : s < 0.5 ? "#ff9a2a" : "#e8501a") : (crack ? "#5a2a30" : s < 0.24 ? "#b8a0a8" : s < 0.5 ? "#8a727c" : "#64505c"));
      }
      if (!hot) for (let x = 8; x < 24; x++) if (inside(x, 1)) px(x, 1 + (hash(x, r) > 0.7 ? 1 : 0), "#dccad0");
      return (rockImg[k] = c);
    }
    function coneArt() { // うしろの 大きな 火山
      if (cone) return cone;
      cone = document.createElement("canvas"); cone.width = 340; cone.height = 190; const g = cone.getContext("2d");
      for (let y = 0; y < 190; y++) {
        const w = 25 + Math.pow(y / 190, 1.5) * 142, wl = w + (hash(y >> 1, 1) - 0.5) * 3, wr = w + (hash(y >> 1, 2) - 0.5) * 3;
        for (let x = Math.round(170 - wl); x < 170 + wr; x += 2) { const u = (x - 170) / w, n = hash(x >> 3, y >> 3) * 0.3; g.fillStyle = u + n < -0.35 ? "#8a4450" : u + n < 0.3 ? "#6a3244" : "#4a2238"; g.fillRect(x, y, 2, 1); }
      }
      g.fillStyle = "#a85a58"; for (let x = 145; x < 195; x += 3) g.fillRect(x, 0, 3, 2 + Math.round(hash(x, 5) * 3)); // ふち
      for (const [x0, len, sw] of [[158, 120, -0.34], [174, 176, 0.08], [186, 96, 0.42]]) for (let y = 0; y < len; y++) { // ながれる ようがん
        const x = x0 + y * sw + Math.sin(y * 0.13 + x0) * 4, w = 3 + (1 - y / len) * 5; g.fillStyle = "#8a1a1a"; g.fillRect(Math.round(x - w / 2 - 1), y, Math.round(w) + 2, 1); g.fillStyle = y % 9 < 3 ? "#ffd040" : "#ff6a20"; g.fillRect(Math.round(x - w / 2), y, Math.round(w), 1);
      }
      return cone;
    }
    function back() {
      const L = env.L, F = L.funka, t = F.clock || 0, top = 62 + Math.round(L.camY * -0.05 + (L.rows * TILE - H) * 0.05), x = Math.round(232 - L.cam * 0.035), pw = F.pow;
      const gl = ctx.createRadialGradient(x, top, 4, x, top, 120); gl.addColorStop(0, `rgba(255,190,80,${(0.45 + pw * 0.45).toFixed(2)})`); gl.addColorStop(1, "rgba(255,90,30,0)"); ctx.fillStyle = gl; ctx.fillRect(0, 0, W, H);
      for (let k = 0; k < 9; k++) { // けむり
        const u = (t * 0.11 + k / 9) % 1, r = Math.round(7 + u * 26), sx = x + Math.sin(k * 2.1) * 6 + u * 74, sy = top - 4 - u * 86;
        ctx.globalAlpha = (1 - u) * 0.75; for (let d = -r; d <= r; d += 2) { const w = Math.round(Math.sqrt(r * r - d * d)); R(sx - w, sy + d * 0.7, w * 2, 2, d < -r * 0.2 ? "#8a5668" : "#5a3450"); } ctx.globalAlpha = 1;
      }
      if (pw > 0.04) { // ふき上がる ようがん
        const h = pw * 74;
        for (let y = 0; y < h; y++) { const w = 5 + (y / 74) * 13 + Math.sin(t * 30 + y * 0.5) * 2.5; R(x - w, top - y, w * 2, 1, "#e8401a"); R(x - w * 0.6, top - y, w * 1.2, 1, "#ff9a2a"); R(x - w * 0.25, top - y, w * 0.5, 1, "#fff0a0"); }
        for (let k = 0; k < 16; k++) { const u = (t * 0.9 + k * 0.137) % 1, d = (hash(k, 3) - 0.5) * 230; R(x + d * u, top - h * 0.7 - Math.sin(u * 2.4) * 60 * pw + u * u * 90, 3, 3, k % 2 ? "#ffd040" : "#ff7a20"); }
      }
      ctx.drawImage(coneArt(), x - 170, top);
      if (Math.sin(t * 3) > 0) R(x - 20, top, 40, 1, "#ffb03a");
    }
    function draw() {
      const L = env.L, F = L.funka, X = (x) => Math.round(x - L.cam);
      for (const q of F.rocks) {
        const x = X(q.x); if (x < -40 || x > W + 10) continue;
        if (q.state === "mark" || q.state === "fall") { // おちる 所の しるし
          const u = q.state === "mark" ? q.t / MARK : 1, w = Math.round(6 + u * 11), on = Math.floor(env.game.frame / 5) % 2;
          ctx.globalAlpha = 0.75; for (let d = -3; d <= 3; d++) { const v = Math.round(w * Math.sqrt(1 - d * d / 14)); R(x + 16 - v, q.floor - 2 + d, v * 2, 1, on ? "#ff3a2a" : "#8a1020"); } ctx.globalAlpha = 1;
          const by = q.floor - 32 - (on ? 1 : 0); R(x + 12, by, 9, 16, O); R(x + 13, by + 1, 7, 14, on ? "#ffe14a" : "#ff6a2a"); R(x + 15, by + 3, 3, 6, O); R(x + 15, by + 11, 3, 2, O);
          if (q.state === "mark") continue;
        }
        const heat = q.state === "cool" ? 0 : q.state === "hot" ? 1 - q.t / HOT * 0.75 : 1, live = q.spot ? LIVE : LIVE2, sh = q.state === "cool" && q.t > live - 1.4 ? (Math.floor(env.game.frame / 2) % 2 ? 1 : -1) : 0;
        if (q.state === "fall") for (let k = 0; k < 7; k++) { const w = 13 - k * 1.7; R(x + 16 - w + Math.sin(env.game.frame * 0.7 + k) * 2, q.y - 2 - k * 5, w * 2, 6, k < 2 ? "#ffd040" : k < 4 ? "#ff8a2a" : "#e8401a"); }
        const y = Math.round(q.y);
        ctx.drawImage(rockArt("cool", q.r), x + sh, y); if (heat > 0) { ctx.globalAlpha = heat; ctx.drawImage(rockArt("hot", q.r), x + sh, y); ctx.globalAlpha = 1; }
        if (q.lava) for (let k = 0; k < 4; k++) R(x + 1 + k * 8 + Math.sin(F.clock * 4 + k) * 2, q.floor - 4 + (k % 2), 6, 2, k % 2 ? "#ffd040" : "#ff8a2a");
      }
      for (const b of F.bits) { ctx.globalAlpha = 1 - b.t / b.life * 0.6; R(X(b.x), b.y, 3, 3, b.c); } ctx.globalAlpha = 1;
    }
    function front() { // ふわふわ とぶ 火の粉と 「ゴゴゴ…」
      const L = env.L, F = L.funka, t = F.clock || 0;
      for (let k = 0; k < 14; k++) { const x = ((k * 71 + t * (10 + k % 4 * 5) - L.cam * 0.6) % (W + 20) + W + 20) % (W + 20) - 10, y = H - ((k * 53 + t * (16 + k % 5 * 5)) % (H + 10)); if (Math.sin(t * 4 + k * 2) > -0.4) R(x + Math.sin(t * 2 + k) * 4, y, k % 3 ? 1 : 2, k % 3 ? 1 : 2, k % 2 ? "#ffd040" : "#ff8a3a"); }
      const say = F.phase === "rumble" ? "ゴゴゴゴ…" : F.phase === "rain" && F.t < 0.9 ? "ドッカーン!" : "";
      if (say) {
        ctx.save(); ctx.font = FONT; ctx.textBaseline = "top"; ctx.textAlign = "center"; const big = say[0] === "ド" ? 3 : 2;
        ctx.translate(W / 2 + (env.game.frame % 4 < 2 ? 1 : -1), 36); ctx.scale(big, big);
        for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1], [-1, -1], [1, 1], [1, -1], [-1, 1]]) { ctx.fillStyle = O; ctx.fillText(say, dx, dy); }
        ctx.fillStyle = big === 3 ? "#ffd040" : "#ff8a5a"; ctx.fillText(say, 0, 0); ctx.restore();
      }
    }
    return { init, update, back, draw, front, rockArt };
  }
  window.PopoFunka = { create };
})();
