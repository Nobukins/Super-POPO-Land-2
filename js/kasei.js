// 9-1 赤い 大地と 機械の 門 (キングメテオワールドの 入り口)
//   青い マグマの ふきだし・毒々しい 黄緑の サーチライト・見はりメカ・スイッチを おすと しまっていく キバの 門
//   levels.js: b.kasei = { jets: [[x, はば, おくれ, 高さ, 門の 番号?]], lights: [[x, ふれはば, はやさ, おくれ]], mechas: [[x0, x1, y]],
//                          gates: [{ sw: スイッチ, x: 門, time: びょう, big }] }  (x は マス)
//   サーチライトに 見つかると 見はりメカが とんでくる。鉄の 屋根の 下は 見つからない
(() => {
  "use strict";
  const TILE = 16, FL = 192, CYC = 2.9, G1 = "#c8ff1a", G2 = "#7ad808", G3 = "#3a5a08";
  function create(env) {
    const { ctx, W, H, A, Snd, T, fn } = env, O = A.OUTLINE;
    const R = (x, y, w, h, c) => { ctx.fillStyle = c; ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); };
    const hash = (a, b) => { const n = Math.sin(a * 127.1 + b * 311.7) * 43758.5; return n - Math.floor(n); };
    const solid = (x, y) => fn.isSolid(fn.tileAt(Math.floor(x / TILE), Math.floor(y / TILE)));
    const near = (x) => x > env.L.cam - 40 && x < env.L.cam + W + 40;
    let far = null, base = null, baseT = -9, baseK = -1;

    function gateTiles(g, shut) { const L = env.L; for (let y = 0; y < 12; y++) for (let k = 0; k < 2; k++) L.tiles[y * L.cols + g.x + k] = shut || y < 5 ? T.HARD : 0; }
    function init(lv) {
      const L = env.L, D = lv.kasei; L.kasei = null; if (!D) return; const cp = env.game.checkpoint || 0;
      const S = L.kasei = { D, t: 0, alarm: 0, says: null, bits: [], seen: 0 };
      S.mechas = D.mechas.map(([a, b, y]) => mecha(a * TILE, b * TILE, y));
      S.gates = D.gates.map((g) => ({ ...g, st: cp > g.x ? "done" : "shut", t: 0, u: cp > g.x ? 0 : 1 })); for (const g of S.gates) gateTiles(g, g.st === "shut");
    }
    const mecha = (x0, x1, y, hunt) => ({ x: (x0 + x1) / 2, y, y0: y, x0, x1, dir: -1, st: "fly", t: 0, cd: 0.6, hunt, vx: 0, vy: 0, alive: true });
    const say = (s, d, c) => { env.L.kasei.says = { s, t: d, c: c || "#ffffff" }; };
    const spray = (x, y, n, cs, v = 110) => { for (let i = 0; i < n; i++) env.L.kasei.bits.push({ x, y, vx: (Math.random() - 0.5) * v * 2, vy: -Math.random() * v * 1.5, t: 0, c: cs[i % cs.length] }); };

    // ---------------------------------------------------------------- 青い マグマ
    function jetState(j) { // → [しょうたい, 高さ 0〜1]
      const S = env.L.kasei, g = j[4] === undefined ? null : S.gates[j[4]];
      const u = ((g && g.st === "open" ? g.t : S.t) + j[2] + CYC * 9) % CYC;
      return u < 1.35 ? ["off", 0] : u < 1.85 ? ["warn", 0] : [u < 2.75 ? "on" : "down", u < 1.98 ? (u - 1.85) / 0.13 : u < 2.75 ? 1 : 1 - (u - 2.75) / 0.15];
    }
    // ---------------------------------------------------------------- サーチライト
    const beam = (q) => { const S = env.L.kasei, a = Math.sin(S.t * q[2] + q[3]) * q[1] * TILE; return { x: q[0] * TILE + 8, y: 26, gx: q[0] * TILE + 8 + a }; };
    function litBy(p) {
      const cx = p.x + p.w / 2, cy = p.y + p.h / 2;
      for (const q of env.L.kasei.D.lights) { const b = beam(q), k = (cy - b.y) / (FL - b.y), x = b.x + (b.gx - b.x) * k; if (Math.abs(cx - x) > 22 * k + 2) continue;
        let hid = false; for (let i = 1; i < 12 && !hid; i++) { const u = i / 12; if (solid(b.x + (cx - b.x) * u, b.y + (cy - b.y) * u)) hid = true; } if (!hid) return true; }
      return false;
    }

    function update(dt) {
      const L = env.L, S = L.kasei, p = env.player, cx = p.x + p.w / 2; S.t += dt; if (L.shake > 0) L.shake -= dt; if (S.says && (S.says.t -= dt) <= 0) S.says = null; if (S.alarm > 0) S.alarm -= dt;
      const play = () => env.game.mode === "play";
      for (const j of S.D.jets) {
        const [st, h] = jetState(j), x = j[0] * TILE, w = j[1] * TILE; if (st !== j.st) { if (near(x) && st === "on") Snd.play("splash"); j.st = st; }
        if (st === "on" && near(x) && Math.random() < 0.5) S.bits.push({ x: x + Math.random() * w, y: FL - j[3] * h, vx: (Math.random() - 0.5) * 70, vy: -50 - Math.random() * 60, t: 0, c: Math.random() < 0.5 ? "#dcf4ff" : "#5aa8ff" });
        if (h > 0.3 && st === "on" && play() && p.x + p.w > x + 4 && p.x < x + w - 4 && p.y + p.h > FL - j[3] * h + 5) fn.hurt(false);
      }
      // 見つかった!
      if (S.D.lights.length && play() && S.alarm <= 0 && litBy(p)) {
        S.seen += dt; if (S.seen > 0.12) { S.seen = 0; S.alarm = 5; Snd.play("gogogo"); say("ビーッ! シンニュウシャ ハッケン!", 1.8, G1);
          if (S.mechas.filter((m) => m.alive && m.hunt).length < 2) S.mechas.push(Object.assign(mecha(cx - 90, cx + 90, 74, true), { x: L.cam + (p.facing > 0 ? W + 24 : -24), cd: 0.9 })); }
      } else if (S.seen > 0) S.seen = Math.max(0, S.seen - dt * 0.5);
      for (const m of S.mechas) {
        if (!m.alive || (!m.hunt && Math.abs(m.x - p.x) > 460)) continue; m.t += dt; m.cd -= dt;
        if (m.st === "fly") {
          if (m.hunt) { m.x += Math.max(-105, Math.min(105, (cx - m.x) * 2)) * dt; if (m.t > 12) { m.st = "leave"; m.t = 0; } }
          else { m.x += m.dir * 42 * dt; if (m.x < m.x0) m.dir = 1; if (m.x > m.x1) m.dir = -1; }
          m.y += (m.y0 + Math.sin(S.t * 3 + m.x0) * 4 - m.y) * Math.min(1, dt * 4);
          if (m.cd <= 0 && Math.abs(cx - m.x) < 58 && p.y > m.y && play()) { m.st = "aim"; m.t = 0; Snd.play("tick"); }
        } else if (m.st === "aim") { if (m.t > 0.55) { m.st = "dive"; m.t = 0; const dx = cx - m.x, dy = Math.max(30, p.y + 6 - m.y), d = Math.hypot(dx, dy); m.vx = dx / d * 185; m.vy = dy / d * 185; Snd.play("kick"); } }
        else if (m.st === "dive") { m.x += m.vx * dt; m.y += m.vy * dt; if (m.y > FL - 12 || solid(m.x, m.y + 7) || m.t > 1.3) { m.st = "daze"; m.t = 0; m.y = Math.min(m.y, FL - 11); spray(m.x, m.y + 6, 6, ["#a84c32", "#d8744a"], 70); if (near(m.x)) Snd.play("bump"); } }
        else if (m.st === "daze") { if (m.t > 0.9) { m.st = "up"; m.t = 0; } } // ふむ チャンス
        else if (m.st === "up") { m.y -= 80 * dt; if (m.y <= m.y0) { m.st = "fly"; m.t = m.hunt ? m.t : 0; m.cd = 1.5; if (!m.hunt) m.x = Math.max(m.x0, Math.min(m.x1, m.x)); } if (m.hunt && m.t > 6) m.alive = false; }
        else { m.y -= 90 * dt; if (m.y < -30) m.alive = false; }
        if (m.hunt) { m.life = (m.life || 0) + dt; if (m.life > 11 && m.st === "fly") { m.st = "leave"; } }
        if (play() && p.x + p.w > m.x - 11 && p.x < m.x + 11 && p.y + p.h > m.y - 7 && p.y < m.y + 7) {
          if ((p.vy > 0 && p.y + p.h < m.y + 7) || p.star > 0) { m.alive = false; Snd.play("stomp"); if (!(p.star > 0)) fn.stompBounce(); fn.addScore(400, m.x, m.y - 10); spray(m.x, m.y, 14, ["#3a3546", "#8a849a", G1]); } else if (m.st !== "daze") fn.hurt(false);
        }
      }
      S.mechas = S.mechas.filter((m) => m.alive);
      // ---- キバの 門
      for (const g of S.gates) {
        g.t += dt; const X = g.x * TILE, sx = g.sw * TILE + 8;
        if (g.st === "shut") { g.u = Math.min(1, g.u + dt * 6); if (g.t > 0.7 && Math.abs(cx - sx) < 11 && play()) { g.st = "open"; g.t = 0; g.tick = g.time; gateTiles(g, false); Snd.play("pochi"); Snd.play("gogogo"); L.shake = 0.35; say(g.big ? "キバの 門が あいたポ! 走れ〜!!" : "門が あいたポ! いそぐポ!", 1.6); } }
        else if (g.st === "open") {
          const left = g.time - g.t; g.u = g.t < 0.5 ? 1 - g.t / 0.5 : left > 0.22 ? Math.max(0, 1 - left / g.time) * 0.55 : 0.55 + (1 - left / 0.22) * 0.45; const n = Math.ceil(left); if (n < g.tick) { g.tick = n; if (n > 0) Snd.play("tick"); }
          const past = p.x > X + 34; if (past || left <= 0) {
            const inG = !past && p.x + p.w > X - 1; if (inG) p.x = X + 33; g.u = 1; g.t = 0; g.st = past || inG ? "done" : "shut"; gateTiles(g, true); Snd.play("dokkan"); L.shake = 0.6; for (const k of [4, 16, 28]) spray(X + k, FL - 4, 6, ["#c8c4d4", G1, "#8a849a"]);
            if (g.st === "done") { fn.addScore(g.big ? 2000 : 500, p.x, p.y - 14); say(g.big ? "ギリギリ セーフ! くぐりぬけたポ!!" : "とおれたポ!", 2); } else say("ガシャン! しまっちゃった… もう 1かい スイッチ!", 2.2);
          }
        }
      }
      for (const b of S.bits) { b.t += dt; b.vy += 420 * dt; b.x += b.vx * dt; b.y += b.vy * dt; } S.bits = S.bits.filter((b) => b.t < 0.7);
    }

    // ---------------------------------------------------------------- 絵
    function farArt() { // とおくの こうじょうと 赤い さばく
      if (far) return far; far = [0, 1].map((k) => { const c = document.createElement("canvas"); c.width = 768; c.height = H; const g = c.getContext("2d"), r = (x, y, w, h, q) => { g.fillStyle = q; g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); };
        if (k === 0) for (let i = 0; i < 30; i++) { const x = i * 26, w = 14 + hash(i, 3) * 16, h = 26 + hash(i, 4) * 44; r(x, 150 - h, w, h + 60, "#2a1016"); for (let q = 0; q < 14; q++) r(x + w / 2 - q / 5, 136 - h + q, q / 2.5 + 1, 1, "#2a1016"); for (let y = 158 - h; y < 146; y += 7) if (hash(i, y) > 0.5) r(x + 3 + hash(y, i) * (w - 8), y, 3, 1, "#8ac010"); }
        else { for (let x = 0; x < 768; x++) { const u = x / 768 * Math.PI * 2, y = 162 - Math.sin(u * 3) * 9 - Math.sin(u * 7 + 1) * 5; r(x, y, 1, 80, "#7a3022"); r(x, y, 1, 2, "#b85a38"); if (hash(x, 9) > 0.8) r(x, y + 6 + hash(x, 8) * 40, 3, 1, "#5a201a"); } for (let i = 0; i < 9; i++) { const x = 40 + i * 84, h = 20 + hash(i, 7) * 26; for (let q = 0; q < h; q++) { const w = (1 - q / h) * 6; r(x - w - 1 + q * 0.3, 166 - q, w * 2 + 2, 1, O); r(x - w + q * 0.3, 166 - q, w * 2, 1, "#3a3040"); } } }
        return c; }); return far;
    }
    function back() {
      const L = env.L, S = L.kasei, t = S.t, k = Math.min(1, L.cam / (L.cols * TILE - W)); for (let i = 0; i < 40; i++) R(hash(i, 1) * W, 4 + hash(i, 2) * 90, 1, 1, i % 3 ? "#8a5a5a" : "#ffd8c0");
      for (let d = -18; d <= 18; d++) { const w = Math.sqrt(324 - d * d); R(64 - w, 44 + d, w * 2, 1, "#8a3c2c"); R(64 - w, 44 + d, w * 0.5, 1, "#5a2420"); } R(58, 36, 6, 3, "#5a2420"); R(68, 48, 8, 4, "#5a2420"); // 赤い 月
      const f = farArt(), lay = (c, par) => { const o = Math.floor(L.cam * par) % 768; ctx.drawImage(c, -o, 0); if (o > 768 - W) ctx.drawImage(c, 768 - o, 0); }; lay(f[0], 0.07);
      // すすむと だんだん 大きく なる キングメテオの きち
      const hw = Math.round((56 + k * 84) / 2) * 2; if (!base) { base = document.createElement("canvas"); base.width = 460; base.height = 190; }
      if (Math.abs(t - baseT) > 0.09 || hw !== baseK) { const g = base.getContext("2d"); g.clearRect(0, 0, 460, 190); if (window.PopoMeteoWorld) window.PopoMeteoWorld.draw(g, 230, 188, hw, hw * 0.95, t); baseT = t; baseK = hw; }
      ctx.drawImage(base, Math.round(250 - k * 40 - 230), 170 - 188); lay(f[1], 0.25);
      if (S.alarm > 3 || S.gates.some((g) => g.st === "open")) { ctx.globalAlpha = 0.1 + 0.1 * Math.sin(t * 12); R(0, 0, W, H, G1); ctx.globalAlpha = 1; }
    }
    function drawMecha(x, y, m = {}, t = 0) {
      const aim = m.st === "aim", dz = m.st === "daze", tilt = m.st === "dive" ? Math.sign(m.vx) * 2 : 0, f = Math.floor(t * 20) % 2, e = dz ? "#5a7a18" : aim && f ? "#ffffff" : G1; x = Math.round(x + (aim ? (f ? 1 : -1) : 0)); y = Math.round(y);
      for (const s of [-1, 1]) { for (let q = 0; q < 6; q++) { R(x + s * (8 + q) - 1, y - 3 - q + s * tilt, 3, 4, O); R(x + s * (8 + q), y - 2 - q + s * tilt, 1, 2, "#8a849a"); } if (!dz) { R(x + s * 13 - (f ? 6 : 3), y - 10 + s * tilt, f ? 12 : 6, 2, "#c8c4d4"); } for (let q = 0; q < 5; q++) R(x + s * (6 - q * 0.4) - 1, y + 5 + q, 2, 1, O); } // はね・つめ
      for (let d = -6; d <= 6; d++) { const w = Math.round(Math.sqrt(1 - d * d / 49) * 11); R(x - w - 1, y + d, w * 2 + 2, 1, O); if (Math.abs(d) < 6) { R(x - w, y + d, w * 2, 1, d < -2 ? "#6e687c" : d < 2 ? "#4a4456" : "#2c2836"); } }
      R(x - 7, y - 3, 14, 6, O); R(x - 6, y - 2, 12, 4, G3); if (dz) { R(x - 5, y, 10, 1, e); } else { const lx = m.look || 0; R(x - 3 + lx, y - 2, 6, 4, e); R(x - 1 + lx, y - 2, 2, 4, "#142204"); } for (let q = 0; q < 6; q++) { R(x - 7 + q, y - 5 + q * 0.4, 1, 2, O); R(x + 6 - q, y - 5 + q * 0.4, 1, 2, O); } // つりあがった 目
      if (aim) { R(x - 2, y - 24, 5, 13, O); R(x - 1, y - 23, 3, 7, G1); R(x - 1, y - 14, 3, 2, G1); } if (dz) for (let k = 0; k < 3; k++) { const a = t * 6 + k * 2.1; R(x + Math.cos(a) * 12 - 1, y - 12 + Math.sin(a) * 3, 3, 3, "#ffe14a"); }
    }
    function draw() {
      const L = env.L, S = L.kasei, t = S.t, X = (x) => Math.round(x - L.cam), p = env.player;
      for (const j of S.D.jets) { // ふきだし口と 青い マグマ
        const x = X(j[0] * TILE), w = j[1] * TILE; if (x < -40 || x > W + 10) continue; const [st, h] = jetState(j), top = FL - j[3] * h;
        if (h > 0) for (let y = top; y < FL; y += 2) { const k = Math.sin(y * 0.3 + t * 22) * 1.5; R(x + 1 + k, y, w - 2, 2, "#2a5aff"); R(x + 3 + k, y, w - 6, 2, "#5aa8ff"); if ((y + t * 260 | 0) % 14 < 6) R(x + w / 2 - 2 + k, y, 4, 2, "#dcf4ff"); } if (h > 0) for (let q = 0; q < 4; q++) { const a = Math.sin(t * 18 + q * 2) * 3; R(x - 2 + q * (w / 4) + a, top - 4 + (q % 2) * 3, w / 4 + 3, 6, q % 2 ? "#5aa8ff" : "#dcf4ff"); }
        if (st === "warn") for (let q = 0; q < 4; q++) R(x + 2 + (q * 7 + t * 30) % (w - 4), FL - 4 - (t * 50 + q * 5) % 12, 3, 3, q % 2 ? "#dcf4ff" : "#5aa8ff");
        R(x - 2, FL - 3, w + 4, 7, O); R(x - 1, FL - 2, w + 2, 5, "#5c566a"); for (let q = 1; q < w; q += 4) R(x + q, FL - 1, 2, 3, st === "off" ? "#1a3a8a" : "#8ac8ff");
      }
      for (const g of S.gates) drawGate(g, X(g.x * TILE), t), drawSwitch(g, X(g.sw * TILE), t);
      for (const m of S.mechas) if (near(m.x)) { m.look = Math.max(-2, Math.min(2, Math.round((p.x + 9 - m.x) / 20))); drawMecha(X(m.x), m.y, m, t); }
      for (const b of S.bits) R(X(b.x) - 1, b.y - 1, 3, 3, b.c);
    }
    function drawSwitch(g, x, t) {
      if (x < -30 || x > W + 10) return; const on = g.st !== "shut"; R(x - 4, FL - 5, 24, 6, O); R(x - 3, FL - 4, 22, 4, "#5c566a"); const h = on ? 2 : 6; R(x - 1, FL - 5 - h, 18, h + 1, O); R(x, FL - 4 - h, 16, h, on ? G3 : Math.sin(t * 6) > 0 ? G1 : G2);
      if (!on) { const b = Math.sin(t * 5) * 2; for (let q = 0; q < 5; q++) { R(x + 3 + q, FL - 26 + q + b, 10 - q * 2, 1, G1); } R(x + 6, FL - 32 + b, 4, 6, G1); }
    }
    function drawGate(g, x, t) { // 上と 下の キバが かみあう 門
      if (x < -90 || x > W + 60) return; const big = g.big, top = 80, open = FL - top, u = g.u, up = open * 0.5 * u, m = big ? 22 : 8;
      R(x - m - 1, -4, 32 + m * 2 + 2, top + 4, O); R(x - m, -4, 32 + m * 2, top + 2, "#2c2836"); R(x - m, -4, 5, top + 2, "#5c566a"); for (let y = 8; y < top - 6; y += 18) { R(x - m, y, 32 + m * 2, 1, O); for (let q = 4; q < 28 + m * 2; q += 12) R(x - m + q, y + 7, 2, 2, "#8a849a"); }
      for (const s of [-1, 1]) for (let q = 0; q < 12; q++) R(x + 16 + s * (3 + q * (big ? 1.4 : 0.9)) - 1, 44 - q * 0.7, 3, big ? 7 : 5, g.st === "open" && Math.floor(t * 8) % 2 ? "#ffffff" : G1); // おこった 目
      const teeth = (y, d) => { for (const [q, c] of [[1, O], [0, null]]) for (let k = 0; k < 4; k++) for (let i = 0; i < 11 + q; i++) { const w = (1 - i / (11 + q)) * 4 + q; R(x + 4 + k * 8 - w, y + d * i, w * 2, 1, c || (k % 2 ? "#e8e4f0" : "#c8c4d4")); } };
      R(x - 1, top - 2, 34, up + 2, O); R(x, top - 2, 32, up, "#4a4456"); R(x, top - 2, 6, up, "#6e687c"); teeth(top + up - (u >= 1 ? 6 : 0), 1); const lo = FL - open * 0.5 * Math.max(0, (u - 0.55) / 0.45); R(x - 1, lo, 34, FL - lo, O); R(x, lo + 1, 32, FL - lo, "#4a4456"); if (lo < FL - 1) teeth(lo + (u >= 1 ? 5 : 0), -1);
      if (g.st === "shut" && u >= 1) R(x + 2, FL - open / 2, 28, 1, G2);
    }
    const FONT = '12px "DotGothic16", "Hiragino Kaku Gothic ProN", "Noto Sans JP", sans-serif';
    function text(s, x, y, c, z = 1) { ctx.save(); ctx.font = FONT; ctx.textBaseline = "top"; ctx.textAlign = "center"; ctx.translate(Math.round(x), Math.round(y)); ctx.scale(z, z); ctx.fillStyle = O; for (const [a, b] of [[-1, 0], [1, 0], [0, -1], [0, 1], [1, 1], [-1, -1]]) ctx.fillText(s, a, b); ctx.fillStyle = c; ctx.fillText(s, 0, 0); ctx.restore(); }
    function front() { // サーチライトの ひかり
      const L = env.L, S = L.kasei, t = S.t;
      for (const q of S.D.lights) { const b = beam(q), x = b.x - L.cam, gx = b.gx - L.cam; if (x < -190 || x > W + 190) continue; const hot = S.alarm > 0;
        const poly = (c, al, w) => { ctx.globalAlpha = al; ctx.fillStyle = c; ctx.beginPath(); ctx.moveTo(x - 3, b.y); ctx.lineTo(gx - w, FL); ctx.lineTo(gx + w, FL); ctx.lineTo(x + 3, b.y); ctx.fill(); ctx.globalAlpha = 1; };
        poly(G1, hot && Math.floor(t * 10) % 2 ? 0.42 : 0.24, 24); poly("#f0ffa0", 0.16, 12); ctx.globalAlpha = 0.5; for (let d = -2; d <= 2; d++) { const w = 24 * Math.sqrt(1 - d * d / 7); R(gx - w, FL + d, w * 2, 1, G1); } ctx.globalAlpha = 1;
        R(x - 2, 0, 4, 18, O); R(x - 8, 14, 17, 13, O); R(x - 7, 15, 15, 11, "#4a4456"); R(x - 7, 15, 15, 2, "#8a849a"); R(x - 4, 22, 9, 5, G1); }
    }
    function hud() {
      const S = env.L.kasei, g = S.gates.find((q) => q.st === "open"); if (g) { const n = Math.max(0, Math.ceil(g.time - g.t)), hot = n <= 3 && Math.floor(S.t * 8) % 2; text("ガシャン まで " + n, W / 2, 40, hot ? "#ffffff" : G1, 2); }
      if (S.says) text(S.says.s, W / 2, g ? 70 : 46, S.says.c);
    }
    return { init, update, back, draw, front, hud, drawMecha };
  }
  window.PopoKasei = { create };
})();
