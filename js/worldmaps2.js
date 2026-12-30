// ワールド 5〜9 の マップ (9 = キングメテオワールド: 火星みたいな 赤い 大地 + 凶悪な 機械の きち)
//   5 ポポそらじま (空に うかぶ 島) / 6 ポポジャングル / 7 ポポかざん / 8 のっとられた ポポシティ
// 4-6 を クリアすると、ピラミッドの 水ばしらに のって そらじまへ 行ける。
// まだ ステージの ない 点は「?」の かんばん。ステージが できるまでは、じゆうに あるいて つぎの ワールドまで 行ける。
// ステージを 作ったら、クリアするまで その 先へは 行けなくなる (popo2.w5done などに クリアした 数を おぼえる)
// 使い方 (game.js から): const m = PopoWorldMaps2.create({ world: 5, ctx, W, H, A, Input, Snd, stages })
//   m.open(at, arrive) / m.update(dt, tap) → ステージの index、まえの ワールドなら -2、つぎの ワールドなら -4、ほかは -1 / m.draw() / m.clear(k)
(() => {
  "use strict";
  const FONT = '12px "DotGothic16", "Hiragino Kaku Gothic ProN", "Hiragino Sans", "Noto Sans JP", "Meiryo", "IPAGothic", sans-serif';
  const O = "#1a1030";
  const HOLD = "まだ ひみつの ステージ";

  // IN: 入ってくる 道の はし、DOCK: 入り口、NODES: [x, y, 道の まがり]、OUT: 出ていく 道の はし
  const WORLDS = {
    5: { name: "ポポそらじま", title: "SKY ISLANDS", music: "skyMap", back: "水ばしらで さばくへ", next: "→: にじで ポポ諸島へ", label: [282, 184], TOWN: { x: 62, y: 62, from: 1, bend: -8 }, IN: [30, 226], DOCK: [30, 176], OUT: [400, 150],
      NODES: [[78, 144, -10], [128, 98, 12], [178, 150, -10], [232, 104, 14], [288, 146, -8], [338, 88, -14]] },
    6: { name: "ポポジャングル", title: "JUNGLE", music: "jungleMap", back: "ふねで ポポ諸島へ", next: "→: ふねで ポポ諸島へ", label: [284, 186], TOWN: { x: 62, y: 186, from: 1, bend: 6, hint: [136, 184] }, IN: [-20, 98], DOCK: [26, 88], OUT: [402, 128],
      NODES: [[70, 118, 10], [108, 170, -8], [184, 146, 12], [234, 178, -8], [280, 134, -8], [338, 112, 6]] },
    7: { name: "ポポかざん", title: "VOLCANO", music: "volcanoMap", back: "ふねで ポポ諸島へ", next: "→: ドラゴンで ポポシティへ", label: [10, 186], IN: [-16, 128], DOCK: [24, 128], OUT: [402, 104],
      NODES: [[70, 146, 8], [118, 178, -6], [168, 146, 8], [220, 178, -8], [276, 152, -14], [306, 106, -6]] },
    8: { name: "のっとられた ポポシティ", title: "POPO CITY", music: "cityMap", back: "てつの はしで かざんへ", next: "", label: [244, 188], IN: [-16, 172], DOCK: [20, 172], OUT: null,
      NODES: [[64, 172, 0], [112, 130, 0], [164, 172, 0], [212, 130, 0], [262, 172, 0], [318, 130, 0]] },
    9: { name: "キングメテオワールド", title: "METEO WORLD", music: "meteoMap", back: "ポポ諸島へ もどる", next: "", label: [250, 186], IN: [-16, 152], DOCK: [18, 152], OUT: null,
      NODES: [[58, 180, 8], [112, 152, -6], [172, 184, 8], [246, 178, -6], [318, 154, -20], [192, 131, 0]] },
  };

  function hash(a, b) {
    let h = (a * 374761393 + b * 668265263) | 0;
    h = (h ^ (h >>> 13)) * 1274126177;
    return ((h ^ (h >>> 16)) >>> 0) % 1000 / 1000;
  }
  const mix = (a, b, k) => {
    const p = (h, i) => parseInt(h.slice(i, i + 2), 16), q = (i) => Math.round(p(a, i) + (p(b, i) - p(a, i)) * k).toString(16).padStart(2, "0");
    return "#" + q(1) + q(3) + q(5);
  };
  const R = (g, x, y, w, h, c) => { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), w, h); };
  function ell(g, x, y, rx, ry, c) { // カクカクの まる (ドット絵)
    g.fillStyle = c;
    for (let dy = -Math.floor(ry); dy <= ry; dy++) { const w = Math.round(rx * Math.sqrt(Math.max(0, 1 - (dy / (ry + 0.5)) ** 2))); g.fillRect(Math.round(x) - w, Math.round(y) + dy, w * 2 + 1, 1); }
  }
  function bands(g, y0, y1, a, b, W, step = 6) { for (let y = y0; y < y1; y += step) R(g, 0, y, W, step, mix(a, b, (y - y0) / (y1 - y0))); }
  function line(g, x0, y0, x1, y1, w, c) { const n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0))); for (let i = 0; i <= n; i++) R(g, x0 + (x1 - x0) * i / n - w / 2, y0 + (y1 - y0) * i / n - w / 2, w, w, c); }

  function create(env) {
    const { world, ctx, W, H, A, Input, Snd } = env;
    const stages = env.stages || [];
    const K = WORLDS[world], N = K.NODES, LAST = N.length - 1;
    const load = (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } };
    const store = (k, v) => { try { localStorage.setItem(k, v); } catch (e) { /* storage unavailable */ } };
    let done = Number(load("popo2.w" + world + "done")) || 0;
    let isOpen = load("popo2.world" + world) === "1";
    const st = { at: -1, t: 0, walk: null, go: null, enterT: -1, msg: 0 };
    let ground = null, props = null;

    const passed = (i) => i < 0 || i >= stages.length || i < done; // ここの 先へ 行けるか
    const reach = (i) => { for (let k = 0; k < i; k++) if (!passed(k)) return false; return true; };
    const pos = (i) => (i < 0 ? K.DOCK : N[i]);
    function curve(a, b, bend, u) {
      if (world === 8) { const w = Math.abs(b[0] - a[0]), h = Math.abs(b[1] - a[1]), d = u * (w + h); return d < w ? [a[0] + Math.sign(b[0] - a[0]) * d, a[1]] : [b[0], a[1] + Math.sign(b[1] - a[1]) * (d - w)]; } // 街の 道は かどで まがる
      const mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2 + bend, v = 1 - u;
      return [v * v * a[0] + 2 * v * u * mx + u * u * b[0], v * v * a[1] + 2 * v * u * my + u * u * b[1]];
    }
    // seg: -2 = 入ってくる 道、-1 = 入り口 → 1、LAST = つぎの ワールドへ
    const segs = [];
    for (let s = -2; s <= LAST; s++) if (s < LAST || K.OUT) segs.push(s);
    function point(s, u) {
      if (s === -2) return curve(K.IN, K.DOCK, world === 6 ? 4 : 0, u);
      if (s === LAST) return curve(N[LAST], K.OUT, world === 5 ? -46 : 0, u);
      return curve(pos(s), N[s + 1], s < 0 ? 6 : N[s][2], u);
    }
    // 村 (そらじまの ポポくもむら): from の 点から ↑ で 行く。st.town: 0 いない / 1 むかう / 2 いる / 3 もどる
    const TOWN = K.TOWN && env.town ? K.TOWN : null;
    const townOpen = () => !!TOWN && done >= TOWN.from;
    const townPoint = (u) => curve(N[TOWN.from], [TOWN.x, TOWN.y], TOWN.bend, u);
    const route = []; // 道の 点 (木や 岩を 道に おかない ため)
    for (const s of segs) for (let u = 0; u <= 1; u += 0.05) route.push(point(s, u));
    if (TOWN) for (let u = 0; u <= 1; u += 0.05) route.push(townPoint(u));
    const far = (x, y, d) => route.every((p) => Math.hypot(p[0] - x, (p[1] - y) * 1.3) > d);

    function open(at, arrive) {
      Object.assign(st, { at: at === undefined || at === "town" ? -1 : Math.min(at, LAST), t: 0, walk: null, enterT: -1, msg: 0, go: arrive ? { seg: -2, dir: 1, t: 0 } : null });
      st.town = 0; st.tt = 0;
      if (at === "town" && townOpen()) { st.at = TOWN.from; st.town = 2; }
      if (!reach(st.at)) st.at = Math.min(done, LAST);
      if (!isOpen) { isOpen = true; store("popo2.world" + world, "1"); }
      Snd.playMusic(K.music);
    }
    function clear(k) { if (k + 1 > done) { done = k + 1; store("popo2.w" + world + "done", String(done)); } }

    function advance() { if (st.at >= 0 && st.at < LAST && passed(st.at)) st.walk = { from: st.at, to: st.at + 1, t: -0.8 }; }

    function update(dt, tap) {
      st.t += dt;
      if (st.msg > 0) st.msg -= dt;
      if (st.go) {
        st.go.t += dt / 1.4;
        if (st.go.t < 1.12) return -1;
        const g = st.go;
        if (g.seg === -2 && g.dir > 0) { st.go = null; return -1; }
        return g.seg === -2 ? -2 : -4;
      }
      if (st.enterT >= 0) { st.enterT += dt; return st.enterT > 0.7 ? stages[st.at].index : -1; }
      if (st.town) {
        if (st.enterTown) { st.enterTown += dt; if (st.enterTown > 0.6) { st.enterTown = 0; return -6; } return -1; }
        if (st.town !== 2) { st.tt += dt / 0.6; if (st.tt >= 1) { st.town = st.town === 1 ? 2 : 0; Snd.play("select"); } return -1; }
        if (st.t > 0.3 && (Input.pressed("jump") || Input.pressed("start") || tap)) { st.enterTown = 0.01; Snd.stopMusic(); Snd.play("appear"); }
        else if (["down", "right", "left", "up"].some((k) => Input.pressed(k))) { st.town = 3; st.tt = 0; }
        return -1;
      }
      if (townOpen() && !st.walk && st.at === TOWN.from && Input.pressed("up")) { st.town = 1; st.tt = 0; return -1; }
      if (st.walk) {
        st.walk.t += dt / 0.55;
        if (st.walk.t >= 1) { st.at = st.walk.to; st.walk = null; Snd.play("select"); }
        return -1;
      }
      const A1 = st.t > 0.3 && (Input.pressed("jump") || Input.pressed("start") || tap);
      if (Input.pressed("right") || Input.pressed("up")) {
        if (!passed(st.at)) Snd.play("bump");
        else if (st.at < LAST) st.walk = { from: st.at, to: st.at + 1, t: 0 };
        else if (K.OUT) { st.go = { seg: LAST, dir: 1, t: 0 }; Snd.play(world === 5 ? "ufo" : "select"); }
      } else if (Input.pressed("left") || Input.pressed("down") || (A1 && st.at < 0)) {
        if (st.at >= 0) st.walk = { from: st.at, to: st.at - 1, t: 0 };
        else { st.go = { seg: -2, dir: -1, t: 0 }; Snd.play(world === 5 ? "splash" : "select"); }
      } else if (A1) {
        if (st.at < stages.length) { st.enterT = 0; Snd.stopMusic(); Snd.play("appear"); } else { st.msg = 1.8; Snd.play("bump"); }
      }
      return -1;
    }

    // ================================================================ ワールド 5 そらじま
    const ISLES = [...N.map((n, i) => [n[0], n[1] + 2, i === 5 ? 34 : 27, i === 5 ? 34 : 26]), [62, 66, 25, 20], [196, 58, 12, 13], [384, 184, 24, 22], [236, 186, 13, 12]];
    function isle(g, x, y, rx, h) {
      for (let d = h; d >= 0; d--) { // 下の 岩 (とがっていく)
        const w = Math.round(rx * Math.pow(1 - d / (h + 1), 0.7) * (0.94 + hash(d, x) * 0.08));
        R(g, x - w - 1, y + d, w * 2 + 3, 2, O);
      }
      for (let d = 0; d < h; d++) {
        const w = Math.round(rx * Math.pow(1 - d / (h + 1), 0.7) * (0.94 + hash(d, x) * 0.08));
        R(g, x - w, y + d, w * 2 + 1, 1, "#a8744a"); R(g, x - w, y + d, Math.max(1, Math.round(w * 0.5)), 1, "#c8966a"); R(g, x + Math.round(w * 0.35), y + d, Math.max(1, w - Math.round(w * 0.35)), 1, "#7a4e38");
        if (d % 7 === 5) R(g, x - w * 0.6, y + d, Math.max(2, Math.round(w * 0.9)), 1, "#8a5c3e");
      }
      const ry = Math.round(rx * 0.33);
      ell(g, x, y + 2, rx + 2, ry + 2, O); ell(g, x, y + 2, rx + 1, ry + 1, "#2e8a4a");
      for (let k = -rx; k < rx; k += 3) { const yy = y + 2 + ry * Math.sqrt(Math.max(0, 1 - (k / rx) ** 2)); R(g, x + k, yy, 2, 2 + Math.floor(hash(k, y) * 4), "#2e8a4a"); }
      ell(g, x, y, rx, ry, "#5ac85a"); ell(g, x - 1, y - 1, rx - 4, ry - 2, "#7ae06a");
      for (let k = 0; k < rx / 2; k++) { const a = hash(k, x) * 6.3, q = Math.sqrt(hash(x, k)); const fx = x + Math.cos(a) * q * (rx - 5), fy = y + Math.sin(a) * q * (ry - 2); R(g, fx, fy, 2, 1, k % 4 ? "#48b04e" : ["#ffffff", "#ffb0d8", "#ffe06a"][k % 3]); }
    }
    function cloud(g, x, y, s, c1 = "#ffffff", c2 = "#cfe4fa") {
      for (const [dx, dy, r] of [[-1.5, 0, 0.9], [-0.5, -0.5, 1.2], [0.6, -0.35, 1.1], [1.5, 0.05, 0.8]]) ell(g, x + dx * s, y + dy * s + 2, r * s, r * s * 0.75, c2);
      for (const [dx, dy, r] of [[-1.5, 0, 0.9], [-0.5, -0.5, 1.2], [0.6, -0.35, 1.1], [1.5, 0.05, 0.8]]) ell(g, x + dx * s, y + dy * s, r * s, r * s * 0.7, c1);
    }
    function groundSky(g) {
      bands(g, 0, H, "#3a8ae8", "#c8f0ff", W, 7);
      ["#ff8a9a", "#ffc08a", "#fff0a0", "#a0e8b0", "#9ac8ff", "#c8b0f8"].forEach((c, k) => { g.globalAlpha = 0.45; for (let a = 0; a <= 1; a += 0.0015) R(g, 170 + Math.cos(Math.PI * (1 + a)) * (176 - k * 4), 214 + Math.sin(Math.PI * (1 + a)) * (168 - k * 4), 3, 4, c); });
      g.globalAlpha = 1;
      for (let i = 0; i < 9; i++) cloud(g, hash(i, 3) * W, 180 + hash(i, 4) * 26, 12 + hash(i, 5) * 9, "#eef8ff", "#c0dcf4"); // 下の 雲の 海
      for (let i = 0; i < 12; i++) cloud(g, i * 34 + 4, 204 + (i % 3) * 3, 15, "#ffffff", "#d4e8fa");
      for (const s of ISLES) isle(g, ...s);
    }
    function backSky(t) {
      for (let i = 0; i < 6; i++) { ctx.globalAlpha = 0.75; cloud(ctx, (hash(i, 8) * 480 + t * (3 + i)) % 480 - 48, 34 + i * 25, 6 + (i % 3) * 2); ctx.globalAlpha = 1; }
      // のってきた 水ばしら
      R(ctx, 21, 184, 19, 40, "#1a5a9a"); R(ctx, 22, 184, 17, 40, "#4ab8f0"); R(ctx, 26, 184, 4, 40, "#c8f4ff"); for (let k = 0; k < 3; k++) R(ctx, 33, 222 - (t * 60 + k * 14) % 38, 2, 6, "#c8f4ff");
      cloud(ctx, 30, 182 + Math.sin(t * 2), 10);
      // 島から おちる たき
      for (const [x, y, h] of [[196, 154, 44], [250, 108, 60]]) { R(ctx, x, y, 7, h, "#8ad8ff"); for (let k = 0; k < 4; k++) R(ctx, x + 1 + k % 3 * 2, y + (t * 50 + k * h / 4) % h, 1, 7, "#ffffff"); for (let k = 0; k < 4; k++) { ctx.globalAlpha = 0.6; ell(ctx, x + 3 + Math.sin(t * 3 + k * 2) * 6, y + h + k, 4, 2, "#ffffff"); ctx.globalAlpha = 1; } }
    }
    function tree(g, x, y, c = "#3aa84a", l = "#7ad86a") { R(g, x - 2, y - 7, 4, 8, O); R(g, x - 1, y - 7, 2, 7, "#8a5428"); ell(g, x, y - 12, 8, 7, O); ell(g, x, y - 12, 7, 6, c); ell(g, x - 2, y - 14, 3, 2, l); }
    function thunderCastle(x, y, t) { // さいごの 島: かみなり雲の お城
      const fl = Math.floor(t * 5) % 11 === 0;
      const box = (dx, w, h) => { R(ctx, x + dx - 1, y - h - 1, w + 2, h + 1, O); R(ctx, x + dx, y - h, w, h, fl ? "#e8e0ff" : "#8a8ad0"); R(ctx, x + dx + w - 3, y - h, 3, h, "#6262a8"); for (let k = 0; k < w; k += 5) { R(ctx, x + dx + k - 1, y - h - 4, 4, 4, O); R(ctx, x + dx + k, y - h - 3, 2, 3, "#8a8ad0"); } };
      box(-16, 8, 18); box(9, 8, 18); box(-8, 17, 26); R(ctx, x - 3, y - 9, 7, 9, O); R(ctx, x - 5, y - 20, 3, 4, "#ffe14a"); R(ctx, x + 3, y - 20, 3, 4, "#ffe14a");
      cloud(ctx, x + Math.sin(t) * 2, y - 36, 9, "#6a6a98", "#45456e"); cloud(ctx, x - 12, y - 30, 5, "#7a7aa8", "#50507a");
      if (Math.floor(t * 4) % 7 < 2) for (const dx of [-14, 13]) { R(ctx, x + dx + 2, y - 29, 3, 5, "#ffe14a"); R(ctx, x + dx - 1, y - 25, 5, 2, "#ffe14a"); R(ctx, x + dx - 1, y - 23, 2, 5, "#ffe14a"); }
    }
    function propsSky() {
      const list = [];
      for (const [x, y] of [[58, 141], [96, 142], [110, 95], [160, 146], [214, 101], [306, 143], [380, 180]]) list.push({ y, f: () => tree(ctx, x, y) });
      list.push({ y: 104, f: (t) => { // ふうしゃ
        const x = 247, y = 102; for (let k = 0; k < 14; k++) { const w = 3 + k * 0.25; R(ctx, x - w - 1, y - 14 + k, w * 2 + 2, 1, O); R(ctx, x - w, y - 14 + k, w * 2, 1, k > 9 ? "#d86a5a" : "#fff4e0"); }
        for (let k = 0; k < 4; k++) { const a = t * 1.6 + k * Math.PI / 2; line(ctx, x, y - 13, x + Math.cos(a) * 11, y - 13 + Math.sin(a) * 11, 3, O); line(ctx, x, y - 13, x + Math.cos(a) * 10, y - 13 + Math.sin(a) * 10, 1, "#ffffff"); } } });
      list.push({ y: 145, f: () => { R(ctx, 263, 133, 16, 12, O); R(ctx, 264, 134, 14, 11, "#fff0d8"); for (let k = 0; k < 7; k++) R(ctx, 270 - k * 1.4, 126 + k, 3 + Math.round(k * 2.8), 1, "#ff8ab8"); R(ctx, 269, 138, 4, 7, "#8a5428"); } });
      list.push({ y: 66, f: (t) => { // ポポくもむら
        for (const [dx, dy, c, c2] of [[-14, 2, "#ff9ac0", "#e0709c"], [15, 2, "#8ac8ff", "#5a98dc"], [0, -3, "#ffd86a", "#e0a838"]]) {
          const x = 62 + dx, y = 64 + dy; R(ctx, x - 6, y - 10, 13, 11, O); R(ctx, x - 5, y - 9, 11, 9, "#fff8ea"); R(ctx, x - 1, y - 6, 4, 6, "#c88a5a");
          for (let q = 0; q < 8; q++) { const w = Math.round(9 * Math.sqrt(1 - ((7 - q) / 8) ** 2)); R(ctx, x - w - 1, y - 17 + q, w * 2 + 3, 1, O); R(ctx, x - w, y - 17 + q + (q ? 0 : 1), w * 2 + 1, 1, q > 5 ? c2 : c); } R(ctx, x - 4, y - 13, 2, 2, "#ffffff"); R(ctx, x + 3, y - 14, 2, 2, "#ffffff");
        }
        const b = Math.sin(t * 1.5) * 2; R(ctx, 44, 40 + b, 1, 12, "#5a6a98"); ell(ctx, 44, 36 + b, 5, 5, O); ell(ctx, 44, 36 + b, 4, 4, "#ff5a7a");
        if (townOpen()) A.drawText(ctx, "MURA", 62, 70, "#ffffff", { align: "center", outline: O });
      } });
      list.push({ y: 87, f: (t) => thunderCastle(358, 86, t) });
      return list;
    }
    function frontSky(t) {
      { // ききゅうの ポポ
        const x = 150 + Math.sin(t * 0.3) * 14, y = 44 + Math.sin(t * 0.9) * 3; line(ctx, x - 5, y + 8, x - 4, y + 16, 1, O); line(ctx, x + 5, y + 8, x + 4, y + 16, 1, O);
        ell(ctx, x, y, 12, 12, O); ell(ctx, x, y, 11, 11, "#ff69b4"); ell(ctx, x, y, 6, 11, "#fff0c8"); ell(ctx, x, y, 2, 11, "#ff69b4"); ctx.drawImage(A.popoFrame("idle", "sky1", (env.popoPals || [])[0] || null), Math.round(x - 6), Math.round(y + 8), 12, 12); R(ctx, x - 6, y + 16, 12, 6, O); R(ctx, x - 5, y + 17, 10, 4, "#c88a4a");
      }
      { // UFO
        const x = (t * 22) % 520 - 60, y = 126 + Math.sin(t * 2) * 5; ell(ctx, x, y - 4, 6, 5, O); ell(ctx, x, y - 4, 5, 4, "#a8f0ff"); ell(ctx, x, y, 12, 3, O); ell(ctx, x, y - 1, 11, 2, "#c8c8e0"); for (let k = -1; k < 2; k++) R(ctx, x + k * 6 - 1, y, 2, 1, Math.floor(t * 6 + k) % 3 ? "#ffd23a" : "#ff5a6a");
      }
      for (let k = 0; k < 4; k++) { const x = (t * 14 + k * 11) % 440 - 30, y = 78 + (k % 2) * 6 + k * 2, f = Math.floor(t * 6 + k) % 2; R(ctx, x, y, 2, 2, "#ffffff"); R(ctx, x - 3, y - (f ? 2 : -1), 3, 1, "#ffffff"); R(ctx, x + 2, y - (f ? 2 : -1), 3, 1, "#ffffff"); }
    }

    // ================================================================ ワールド 6 ジャングル
    const river = (y) => 146 + Math.sin(y / 24) * 12;
    const inRiver = (x, y, m = 0) => y > 66 && Math.abs(x - river(y)) < 9 + (y - 66) * 0.05 + m;
    function groundJungle(g) {
      bands(g, 0, 60, "#4ab8d8", "#d8f4d0", W, 5);
      for (const [h0, amp, c, k] of [[44, 10, "#8ac8a8", 41], [54, 8, "#4a9a78", 27]]) for (let x = 0; x < W; x++) { const y = h0 - amp * Math.abs(Math.sin(x / k + h0)) - hash(x >> 2, h0) * 3; R(g, x, y, 1, 90 - y, c); }
      for (let i = 0; i < 90; i++) { const x = hash(i, 1) * W, y = 62 + hash(i, 2) * 8; ell(g, x, y, 9, 6, i % 2 ? "#23683c" : "#2e7c46"); ell(g, x - 2, y - 3, 4, 2, "#48a058"); }
      R(g, 0, 70, W, H - 70, "#5aa844");
      for (let i = 0; i < 700; i++) { const x = hash(i, 11) * W, y = 72 + hash(i, 12) * (H - 72); R(g, x, y, 2, 1, i % 3 ? "#4a963a" : "#86cc58"); }
      // がけと 川
      for (let x = 112; x < 176; x++) { const y = 46 + Math.abs(x - 144) * 0.35 + hash(x >> 1, 3) * 4; R(g, x, y, 1, 80 - y, x % 7 < 2 ? "#6a5a48" : "#8a7860"); R(g, x, y, 1, 4, "#4ab04a"); }
      for (let y = 66; y < H; y++) { const x = Math.round(river(y)), w = Math.round(9 + (y - 66) * 0.05); R(g, x - w - 3, y, w * 2 + 7, 1, "#c8a868"); R(g, x - w - 1, y, w * 2 + 3, 1, "#2a78a8"); R(g, x - w, y, w * 2 + 1, 1, "#3aa8c8"); }
    }
    function seaBoat(x, y) { const b = Math.sin(st.t * 6); R(ctx, x - 15, y - 5 + b, 31, 4, O); R(ctx, x - 14, y - 4 + b, 29, 2, "#ffffff"); for (let q = 0; q < 7; q++) R(ctx, x - 13 + q, y - 2 + b + q, 27 - q * 2, 1, q > 5 ? O : "#ff5a8a"); }
    function backJungle(t) {
      for (const [m, c] of [[4, "#c8a868"], [2, "#fff0c8"], [0, "#2a88c0"]]) ell(ctx, -4, 96, 26 + m, 26 + m, c); for (let k = 0; k < 5; k++) R(ctx, (k * 7 + t * 3) % 16, 78 + k * 9, 5, 1, "#a8ecf4"); // ひがしの はまから つく 海
      if (!(st.go && st.go.seg === -2)) seaBoat(6, 100);
      const fx = Math.round(river(66));
      R(ctx, fx - 9, 48, 19, 24, "#2a88b8"); R(ctx, fx - 8, 48, 17, 24, "#7ad8f0"); for (let k = 0; k < 7; k++) R(ctx, fx - 7 + k * 2.3, 48 + (t * 40 + k * 9) % 20, 1, 5, "#ffffff");
      for (let k = 0; k < 6; k++) ell(ctx, fx - 9 + k * 4, 72 + Math.sin(t * 5 + k) * 1.5, 3, 2, "#ffffff");
      for (let k = 0; k < 12; k++) { const y = 80 + (t * 16 + k * 11) % 126; R(ctx, river(y) - 6 + (k * 5) % 12, y, 4, 1, "#a8ecf4"); }
      const cy = 192 + Math.sin(t) * 2, cx = river(192); R(ctx, cx - 6, cy, 13, 3, O); R(ctx, cx - 5, cy, 11, 2, "#3a9a4a"); for (const d of [-3, 2]) { R(ctx, cx + d, cy - 3, 3, 3, O); R(ctx, cx + d, cy - 2, 2, 2, "#fff6a0"); } // ワニ?
    }
    function jTree(g, x, y, s, k) { // こんもりした 木
      const c = ["#1e6a38", "#2a7a3e", "#34883e"][k % 3], l = ["#3a9a4a", "#4aac50", "#62bc50"][k % 3];
      R(g, x - 2, y - 8 * s, 4, 8 * s + 1, O); R(g, x - 1, y - 8 * s, 2, 8 * s, "#7a5030");
      for (const [dx, dy, r] of [[-6, -9, 6], [6, -9, 6], [0, -14, 8]]) ell(g, x + dx * s, y + dy * s, (r + 1) * s, (r - 0.5) * s, "#123a28");
      for (const [dx, dy, r] of [[-6, -9, 6], [6, -9, 6], [0, -14, 8]]) { ell(g, x + dx * s, y + dy * s, r * s, (r - 1.5) * s, c); ell(g, x + (dx - 2) * s, y + (dy - 2) * s, r * 0.45 * s, r * 0.3 * s, l); }
    }
    function jPalm(g, x, y) { for (let k = 0; k < 18; k++) { R(g, x + Math.sin(k / 9) * 3 - 1, y - k, 4, 1, O); R(g, x + Math.sin(k / 9) * 3, y - k, 2, 1, k % 4 ? "#a87848" : "#7a5030"); } for (const [a, s] of [[-1, 1], [-0.4, 1], [0.4, 1], [1, 1], [-1.5, 0.8], [1.5, 0.8]]) for (let k = 0; k < 12; k++) R(g, x + 3 + Math.sin(a) * k * s, y - 18 - Math.cos(a) * k * 0.6 + k * k * 0.07, 3, 2, k % 3 ? "#3aa84a" : "#86dc5a"); }
    function temple(x, y, t) { // いせき
      for (let k = 0; k < 4; k++) { const w = 26 - k * 5, yy = y - 8 - k * 7; R(ctx, x - w - 1, yy - 1, w * 2 + 2, 9, O); R(ctx, x - w, yy, w * 2, 7, "#a8a888"); R(ctx, x - w, yy, w * 2, 2, "#ccccaa"); R(ctx, x + w - 6, yy + 2, 6, 5, "#80806a"); for (let q = -w + 4; q < w - 3; q += 8) R(ctx, x + q, yy + 3, 1, 4, "#80806a"); R(ctx, x - w + k * 3, yy, 7, 2, "#5aa84a"); }
      R(ctx, x - 5, y - 28, 11, 28, "#d8d4b0"); for (let k = 0; k < 9; k++) R(ctx, x - 5, y - 26 + k * 3, 11, 1, "#8a8a70"); R(ctx, x - 6, y - 40, 13, 11, O); R(ctx, x - 5, y - 39, 11, 9, "#c0bc98"); R(ctx, x - 3, y - 36, 7, 7, O);
      const on = Math.sin(t * 2) > -0.3; R(ctx, x - 2, y - 34, 2, 2, on ? "#ff5a3a" : "#5a1a1a"); R(ctx, x + 1, y - 34, 2, 2, on ? "#ff5a3a" : "#5a1a1a");
    }
    function bigFlower(x, y, t) { // でっかい 花 (パックン しない、ねむっている)
      const b = Math.sin(t * 1.5); R(ctx, x - 1, y - 14, 3, 14, "#2a7a3e"); ell(ctx, x - 6, y - 4, 5, 2, "#3a9a4a"); ell(ctx, x + 7, y - 3, 5, 2, "#3a9a4a");
      for (let k = 0; k < 6; k++) { const a = k * 1.047 + b * 0.08; ell(ctx, x + Math.cos(a) * 9, y - 18 + Math.sin(a) * 6, 6, 4, O); } for (let k = 0; k < 6; k++) { const a = k * 1.047 + b * 0.08; ell(ctx, x + Math.cos(a) * 9, y - 18 + Math.sin(a) * 6, 5, 3, k % 2 ? "#e83a5a" : "#ff6a7a"); R(ctx, x + Math.cos(a) * 10, y - 18 + Math.sin(a) * 6, 2, 1, "#ffe0e0"); }
      ell(ctx, x, y - 18, 7, 5, O); ell(ctx, x, y - 18, 6, 4, "#ffd23a"); R(ctx, x - 4, y - 19, 3, 1, O); R(ctx, x + 2, y - 19, 3, 1, O); ell(ctx, x, y - 16, 1.5 + b * 0.5, 1, O);
      const q = (t * 0.5) % 1; ctx.globalAlpha = 1 - q; A.drawText(ctx, "Z", x + 10 + q * 5, y - 30 - q * 8, "#ffffff"); ctx.globalAlpha = 1;
    }
    function propsJungle() {
      const list = [];
      const taken = [[366, 108, 32], [208, 116, 20], [66, 192, 27], [30, 96, 0], [26, 190, 20]];
      for (let i = 0; i < 1400 && list.length < 92; i++) {
        const x = Math.round(hash(i, 21) * (W + 20) - 10), y = Math.round(84 + hash(i, 22) * 130);
        if (!far(x, y - 4, 17) || inRiver(x, y, 9) || taken.some((q) => Math.hypot(q[0] - x, q[1] - y) < q[2] + 4) || list.some((q) => Math.hypot(q.x - x, (q.y - y) * 1.6) < 13)) continue;
        if (route.some((p) => Math.abs(p[0] - x) < 15 && y > p[1] && y - p[1] < 26)) continue; // 道の 手まえに 木を おくと かくれてしまう
        if (x > 270 && y > 178 && y < 206) continue;
        list.push({ x, y, f: i % 6 === 0 ? () => jPalm(ctx, x, y) : () => jTree(ctx, x, y, 0.85 + hash(i, 23) * 0.35, i) });
      }
      if (TOWN) list.push({ x: 0, y: 999, f: () => { if (townOpen()) A.drawText(ctx, "MURA", 62, 192, "#ffffff", { align: "center", outline: O }); } });
      list.push({ x: 0, y: 108, f: (t) => temple(364, 108, t) }, { x: 0, y: 122, f: (t) => bigFlower(208, 120, t) });
      list.push({ x: 0, y: 190, f: (t) => { // ポポもりむら (木の 上の 家)
        for (const [x, y, c] of [[48, 190, "#3a9a4a"], [76, 188, "#d8903a"]]) {
          R(ctx, x - 4, y - 22, 8, 22, O); R(ctx, x - 3, y - 22, 6, 21, "#8a5a38"); R(ctx, x - 3, y - 22, 2, 21, "#b07c50");
          ell(ctx, x, y - 38, 14, 8, O); ell(ctx, x, y - 38, 13, 7, "#2e9a4a"); ell(ctx, x - 2, y - 40, 9, 4, "#5ac858");
          R(ctx, x - 9, y - 23, 19, 3, O); R(ctx, x - 6, y - 33, 13, 11, O); R(ctx, x - 5, y - 32, 11, 9, "#ffe0b0"); R(ctx, x - 1, y - 28, 4, 5, "#7a4a28");
          for (let k = 0; k < 6; k++) { R(ctx, x - 2 - k * 1.4 - 1, y - 38 + k, 6 + k * 2.8, 1, O); R(ctx, x - 1 - k * 1.4, y - 38 + k, 4 + k * 2.8, 1, c); }
        }
        for (let x = 58; x < 67; x++) R(ctx, x, 167 + Math.sin((x - 58) / 9 * 3.14) * 2, 1, 2, "#e8c890");
        R(ctx, 13, 189, 22, 1, O); for (let k = 0; k < 13; k++) { R(ctx, 24 - k * 0.85 - 1, 176 + k, k * 1.7 + 3, 1, O); R(ctx, 24 - k * 0.85, 176 + k, k * 1.7 + 1, 1, k % 4 < 2 ? "#ff9a4a" : "#fff0d0"); } R(ctx, 21, 182, 6, 7, O); // テント
        const b = Math.floor(t * 2) % 2; ctx.drawImage(A.popoFrame(b ? "idle" : "jump", "jg1", (env.popoPals || [])[1] || null), 26, 176, 16, 16);
 } });
      return list;
    }
    function frontJungle(t) {
      for (let k = 0; k < 9; k++) { const x = 8 + k * 46, len = 14 + hash(k, 5) * 26, sw = Math.sin(t * 1.1 + k) * 2; for (let y = 0; y < len; y++) R(ctx, x + sw * y / len, 18 + y, 2, 1, y % 5 ? "#2a7a3e" : "#5ab84a"); ell(ctx, x + sw, 18 + len, 3, 2, "#4aac50"); } // ツル
      for (let k = 0; k < 5; k++) { const a = t * (0.4 + k * 0.07) + k * 2, x = 60 + k * 66 + Math.sin(a) * 24, y = 110 + (k * 29) % 70 + Math.cos(a * 1.7) * 12, f = Math.floor(t * 8 + k) % 2, c = ["#ffb0e8", "#8ad8ff", "#ffe06a"][k % 3]; R(ctx, x - (f ? 4 : 2), y - 2, f ? 4 : 2, 4, c); R(ctx, x + 1, y - 2, f ? 4 : 2, 4, c); R(ctx, x, y - 2, 1, 4, O); } // ちょうちょ
      { const x = 420 - (t * 26) % 480, y = 40 + Math.sin(t * 2) * 5, f = Math.floor(t * 6) % 2; ell(ctx, x, y, 6, 3, O); ell(ctx, x, y, 5, 2, "#e83a4a"); R(ctx, x - 8, y - 2, 4, 3, "#ffd23a"); R(ctx, x - 1, y - (f ? 6 : 0), 4, f ? 5 : 5, "#3a7ae0"); R(ctx, x + 5, y, 6, 2, "#3aa84a"); } // 鳥
    }

    // ================================================================ ワールド 7 かざん
    const VX = 332, VTOP = 54, vHalf = (y) => 17 + Math.pow(Math.max(0, y - VTOP) / 84, 1.35) * 82; // 火山の かたち
    const LAVA = [[338, 190, 24, 5], [250, 200, 20, 4], [198, 121, 27, 8]];
    const lavaY = (x) => 162 + Math.sin(x / 26) * 5; // ようがんの 川 (たての 帯)
    const inLava = (x, y, m = 0) => LAVA.some(([a, b, c, d]) => ((x - a) / (c + m)) ** 2 + ((y - b) / (d + m)) ** 2 < 1) || Math.abs(x - (196 + Math.sin(y / 17) * 9)) < 7 + m && y > 122;
    function groundVolcano(g) {
      bands(g, 0, 100, "#2a0e1e", "#d8582a", W, 5);
      for (let i = 0; i < 9; i++) cloud(g, hash(i, 31) * W, 30 + hash(i, 32) * 26, 11 + hash(i, 33) * 8, "#4a2030", "#381624");
      for (let x = 0; x < W; x++) { const y = 82 - 13 * Math.abs(Math.sin(x / 33)) - hash(x >> 1, 4) * 4; R(g, x, y, 1, 40, "#5a2430"); }
      R(g, 0, 98, W, H - 98, "#54404a");
      for (let x = 0; x < W; x++) R(g, x, 96 - hash(x >> 2, 6) * 4, 1, 6, "#54404a");
      for (let y = VTOP; y < 142; y++) { // 火山
        const w = Math.round(vHalf(y) + hash(y, 7) * 3), k = (y - VTOP) / 88;
        R(g, VX - w - 1, y, w * 2 + 2, 1, y < 104 ? O : "#3a2630"); R(g, VX - w, y, w * 2, 1, mix("#5c3a40", "#54404a", k)); R(g, VX - w, y, Math.round(w * 0.55), 1, mix("#7c5250", "#5e4850", k)); R(g, VX + Math.round(w * 0.4), y, Math.round(w * 0.6), 1, mix("#42262e", "#4a3640", k));
      }
      for (let i = 0; i < 800; i++) { const x = hash(i, 41) * W, y = 100 + hash(i, 42) * (H - 100); if (Math.abs(x - VX) < vHalf(y) && y < 142) continue; R(g, x, y, 2 + i % 2, 1, i % 3 ? "#44323c" : "#705862"); }
      for (let i = 0; i < 16; i++) { let x = hash(i, 43) * W, y = 104 + hash(i, 44) * 96; if (!far(x, y, 14)) continue; for (let k = 0; k < 12; k++) { R(g, x, y, 2, 1, k % 4 === 1 ? "#ff8a3a" : "#a83a2a"); x += 2; y += Math.round(hash(i, k) * 2 - 1); } } // 赤い ひび
      for (const [m, c] of [[4, "#2a1a22"], [2, "#8a2a1a"]]) for (let y = 110; y < H; y++) for (let x = 0; x < W; x++) if (inLava(x, y, m)) R(g, x, y, 1, 1, c);
      for (let y = 110; y < H; y++) for (let x = 0; x < W; x++) if (inLava(x, y)) R(g, x, y, 1, 1, "#ff6a1a");
      // おんせん
      ell(g, 88, 112, 23, 9, "#8a7a80"); ell(g, 88, 112, 20, 7, "#b8a8a8"); ell(g, 88, 113, 17, 5, "#7ad8e0"); ell(g, 86, 112, 10, 2, "#b8f4f0");
    }
    function backVolcano(t) {
      const gl = 0.5 + Math.sin(t * 3) * 0.15; ctx.globalAlpha = gl * 0.4; ell(ctx, VX, VTOP - 2, 34, 18, "#ff8a3a"); ctx.globalAlpha = 1;
      for (let k = 0; k < 7; k++) { const q = (t * 0.16 + k / 7) % 1; ctx.globalAlpha = 0.65 * (1 - q); ell(ctx, VX + Math.sin(k * 3 + t * 0.5) * 6 + q * 26, VTOP - 4 - q * 40, 7 + q * 12, 5 + q * 8, k % 2 ? "#5a4048" : "#7a5a60"); ctx.globalAlpha = 1; }
      ell(ctx, VX, VTOP, 18, 4, O); ell(ctx, VX, VTOP, 16, 3, "#ff6a1a"); ell(ctx, VX, VTOP, 10, 2, "#ffe06a");
      for (const [off, len] of [[-5, 34], [7, 76], [1, 20]]) for (let k = 0; k < len; k++) { const x = VX + off * (1 + k / 26) + Math.sin(k / 6 + off) * 2, hot = (k - Math.floor(t * 14)) % 9; R(ctx, x - 3, VTOP + k, 6, 1, "#b83a1a"); R(ctx, x - 2, VTOP + k, 4, 1, hot > -3 && hot < 1 ? "#ffd84a" : "#ff7a2a"); }
      for (let k = 0; k < 9; k++) { const q = (t * 0.45 + k / 9) % 1, d = hash(k, 9) * 2 - 1; const x = VX + d * q * 66, y = VTOP - Math.sin(q * 2.6) * (22 + hash(k, 8) * 14) + q * q * 26; R(ctx, x - 2, y - 2, 4, 4, O); R(ctx, x - 1, y - 1, 3, 3, k % 2 ? "#ffb03a" : "#ff5a2a"); } // ふん石
      LAVA.forEach(([x, y, rx], i) => { for (let k = 0; k < 3; k++) { const q = (t * 0.7 + k / 3 + i * 0.2) % 1; ell(ctx, x - rx * 0.6 + k * rx * 0.6, y, 1 + q * 2, 1 + q, q > 0.85 ? "#fff0a0" : "#ffb03a"); } });
      for (let k = 0; k < 8; k++) { const y = 124 + (t * 9 + k * 11) % 82; R(ctx, 193 + Math.sin(y / 17) * 9 + (k * 3) % 7, y, 4, 1, "#ffd84a"); }
    }
    function spire(g, x, y, h) { for (let k = 0; k < h; k++) { const w = 1 + (k / h) * h * 0.36; R(g, x - w - 1, y - h + k, w * 2 + 2, 1, O); R(g, x - w, y - h + k, w * 2, 1, "#4a343e"); R(g, x - w, y - h + k, w * 0.8 + 1, 1, "#7a6068"); } }
    function deadTree(x, y) { for (const [c, w] of [[O, 4], ["#6a4a48", 2]]) { line(ctx, x, y, x + 1, y - 15, w, c); line(ctx, x, y - 8, x - 7, y - 15, w - 1, c); line(ctx, x + 1, y - 11, x + 7, y - 18, w - 1, c); } }
    function propsVolcano() {
      const list = [];
      for (let i = 0; i < 500 && list.length < 26; i++) {
        const x = Math.round(hash(i, 51) * W), y = Math.round(112 + hash(i, 52) * 94);
        if (!far(x, y - 5, 20) || inLava(x, y, 9) || Math.hypot(x - 88, y - 112) < 40 || (Math.abs(x - VX) < vHalf(y) + 6 && y < 142) || list.some((q) => Math.hypot(q.x - x, q.y - y) < 20) || (x < 100 && y > 176)) continue;
        if (route.some((p) => Math.abs(p[0] - x) < 20 && y > p[1] && y - p[1] < 36)) continue;
        list.push({ x, y, f: i % 5 === 0 ? () => deadTree(x, y) : () => spire(ctx, x, y, 10 + Math.floor(hash(i, 53) * 12)) });
      }
      list.push({ x: 88, y: 116, f: (t) => { // おんせんの ポポ
        (env.popoPals || [null, null]).forEach((pal, i) => { const x = 74 + i * 14, y = 100 + Math.round(Math.sin(t * 2 + i * 2)); ctx.drawImage(A.popoFrame("idle", "onsen" + i, pal), 0, 0, 32, 20, x, y, 16, 10); R(ctx, x + 4, y - 1, 8, 2, "#ffffff"); });
        for (let k = 0; k < 4; k++) { const q = (t * 0.4 + k / 4) % 1; ctx.globalAlpha = 0.5 * (1 - q); ell(ctx, 74 + k * 9 + Math.sin(t * 2 + k) * 2, 104 - q * 18, 3, 3, "#ffffff"); ctx.globalAlpha = 1; } } });
      return list;
    }
    function frontVolcano(t) { for (let k = 0; k < 46; k++) { const y = 18 + (hash(k, 62) * 190 + (k % 3 ? t * 9 : -t * 16) + 4000) % 188, x = (hash(k, 61) * W + Math.sin(t + k) * 7 + t * 5) % W; R(ctx, x, y, 1 + k % 2, 1, k % 3 ? "#a89098" : Math.floor(t * 5 + k) % 2 ? "#ffd06a" : "#ff7a3a"); } } // はいと 火のこ

    // ================================================================ ワールド 8 のっとられた ポポシティ (湊の アイデア)
    // ニューヨークみたいな 大きな 街 (湊: あやしく くもった オレンジの 夕やけ、クレイン軍 いっぱい)。レンガの アパート・とんがり ビル・つり橋・黄色い タクシー
    const CROSS = N.map((n) => n[0]).slice(1), AVE = [130, 172], STEAM = [[144, 133], [92, 176], [292, 176], [238, 133]];
    const BRICK = [["#a04a3a", "#7a3430"], ["#8a4a48", "#663438"], ["#b0683e", "#884a32"], ["#7a5450", "#5a3c40"]];
    const lit = (a, b, k = 0.42) => hash(a, b) < k;
    function waterTank(g, x, y) { for (const q of [0, 4, 8]) R(g, x + q, y - 5, 1, 5, O); R(g, x - 1, y - 14, 11, 10, O); R(g, x, y - 13, 9, 8, "#8a5a3c"); R(g, x, y - 13, 3, 8, "#b87a4c"); R(g, x, y - 9, 9, 1, "#5a3828"); for (let q = 0; q < 5; q++) R(g, x + q - 1, y - 15 - q, 11 - q * 2, 1, q ? "#5a4048" : O); } // 屋上の 水タンク
    function apart(g, x, base, w, h, k) { // レンガの アパートと 外の ひじょう階だん
      const [c, d] = BRICK[k % 4]; R(g, x - 1, base - h - 1, w + 2, h + 1, O); R(g, x, base - h, w, h, c); R(g, x + w - 3, base - h, 3, h, d); for (let y = base - h + 5; y < base; y += 3) for (let q = (y % 2) * 3; q < w - 4; q += 6) R(g, x + q, y, 3, 1, d);
      R(g, x - 2, base - h - 2, w + 4, 5, O); R(g, x - 1, base - h - 1, w + 2, 3, mix(c, "#ffd0a0", 0.45)); for (let q = 1; q < w; q += 4) R(g, x + q, base - h + 1, 2, 2, d);
      for (let y = base - h + 7; y < base - 11; y += 9) for (let q = x + 3; q < x + w - 5; q += 6) { R(g, q, y, 4, 5, O); R(g, q, y, 3, 4, lit(q, y + k) ? "#ffd86a" : "#4a4660"); R(g, q - 1, y + 5, 5, 1, "#d8a888"); }
      const fx = x + (w >> 1) - 5; for (let y = base - h + 13, n = 0; y < base - 8; y += 9, n++) { R(g, fx, y, 12, 1, O); R(g, fx, y - 3, 1, 3, O); R(g, fx + 11, y - 3, 1, 3, O); R(g, fx, y - 3, 12, 1, O); if (y + 9 < base - 8) for (let q = 0; q < 9; q++) R(g, n % 2 ? fx + 10 - q : fx + 1 + q, y + q, 1, 1, O); }
      R(g, x + 3, base - 8, 5, 8, "#3a2430"); R(g, x + 4, base - 7, 3, 3, "#ffd86a"); if (k % 2 === 0) waterTank(g, x + w - 13, base - h - 2);
    }
    function midBuilding(g, x, base, w, h, k) { // 大通りの 間の、かんばんの ない ふつうの ビル
      const [c, d] = [["#8a7888", "#64566e"], ["#7a5450", "#5a3c40"], ["#6a6a8a", "#4c4c6c"], ["#a0685a", "#784a48"]][k]; R(g, x - 1, base - h - 1, w + 2, h + 2, O); R(g, x, base - h, w, h, c); R(g, x + w - 3, base - h, 3, h, d); R(g, x, base - h, w, 5, d); R(g, x + 1, base - h + 1, w - 2, 3, mix(c, "#1a1030", 0.35)); R(g, x, base - h, w, 1, mix(c, "#ffd0a0", 0.6)); // 屋上
      for (let q = x + 7; q < x + w - 12; q += 23) { R(g, q, base - h - 2, 9, 5, O); R(g, q + 1, base - h - 1, 7, 3, "#a8a0b8"); R(g, q + 2, base - h, 5, 1, "#5a5470"); }
      for (let r = 0; r < 2; r++) for (let q = x + 3; q < x + w - 5; q += 6) { const y = base - h + 7 + r * 7; R(g, q, y, 4, 5, O); R(g, q, y, 3, 4, lit(q, y + k) ? "#ffd86a" : "#4a4660"); }
      const m = x + (w >> 1) - 4; R(g, m, base - 10, 9, 10, O); R(g, m + 1, base - 9, 3, 9, "#8ac0d8"); R(g, m + 5, base - 9, 3, 9, "#8ac0d8"); R(g, x, base - 1, w, 1, d);
    }
    function spire(g, x, base, w, h, k) { // だんだんに ほそくなる とんがり ビル
      const [c, d] = k % 2 ? ["#8a7888", "#64566e"] : ["#a88a78", "#7a6060"]; let y = base, ww = w; const cut = [0.52, 0.26, 0.14];
      for (const q of cut) { const hh = Math.round(h * q), xx = x + ((w - ww) >> 1); R(g, xx - 1, y - hh - 1, ww + 2, hh + 1, O); R(g, xx, y - hh, ww, hh, c); R(g, xx + ww - 3, y - hh, 3, hh, d); R(g, xx, y - hh, ww, 1, mix(c, "#ffd0a0", 0.6)); for (let v = xx + 2; v < xx + ww - 3; v += 4) for (let u = y - hh + 4; u < y - 3; u += 5) R(g, v, u, 2, 3, lit(v, u + k) ? "#ffd86a" : "#4a4660"); y -= hh; ww = Math.max(6, ww - 8); }
      const m = x + (w >> 1); for (let q = 0; q < 6; q++) R(g, m - 3 + (q >> 1), y - q - 1, 7 - (q >> 1) * 2, 1, q % 2 ? d : c); R(g, m, y - 17, 1, 12, O); R(g, m, y - 18, 1, 2, "#ff5a4a");
    }
    function glass(g, x, base, w, h, k) { R(g, x - 1, base - h - 1, w + 2, h + 1, O); R(g, x, base - h, w, h, "#4a5a7a"); for (let y = base - h + 2; y < base - 9; y += 4) { R(g, x + 1, y, w - 5, 3, mix("#e8885a", "#5a6a92", (y - base + h) / h)); if (hash(y, k) > 0.5) R(g, x + 2 + hash(y, k + 3) * (w - 9), y, 4, 3, "#ffd86a"); } R(g, x + w - 4, base - h, 4, h, "#343e5c"); R(g, x + 4, base - h - 4, w - 10, 4, O); R(g, x + 5, base - h - 3, w - 12, 3, "#6a7490"); }
    function banner(x, y, h, t, k = 0) { R(ctx, x - 1, y - 1, 12, h + 2, O); R(ctx, x, y, 10, h, k ? "#ffc82a" : "#c8302a"); const c = k ? "#c8302a" : "#ffc82a"; R(ctx, x + 2, y + 3, 7, 2, c); R(ctx, x + 7, y + 3, 1, 9, c); R(ctx, x + 2, y + 5, 1, 4, c); ell(ctx, x + 2, y + 10, 1, 1, c); for (let q = 0; q < 10; q += 4) R(ctx, x + q + (Math.floor(t * 3) % 2), y + h - 1, 2, 2, O); } // クレイン軍の はた
    function neonSign(x, y, w, s, c, t) { const on = Math.floor(t * 2.5 + x) % 6; R(ctx, x - 1, y - 1, w + 2, 12, O); R(ctx, x, y, w, 10, on ? c : mix(c, "#1a1030", 0.5)); if (on) { ctx.globalAlpha = 0.25; R(ctx, x - 3, y - 3, w + 6, 16, c); ctx.globalAlpha = 1; } A.drawText(ctx, s, x + (w >> 1), y + 2, "#ffffff", { align: "center" }); }
    function shop(g, x, base, w, c, kind) { // レンガの たてものの 1かいの お店
      R(g, x - 1, base - 20, w + 2, 21, O); R(g, x, base - 19, w, 19, "#8a4a48"); for (let y = base - 18; y < base - 12; y += 2) for (let q = (y % 4) ? 0 : 2; q < w; q += 5) R(g, x + q, y, 3, 1, "#a86258"); R(g, x, base - 19, w, 1, "#e0a888");
      for (let q = 0; q < w; q++) R(g, x + q, base - 12, 1, 4, (q >> 1) % 2 ? "#fff0d8" : c); R(g, x + 2, base - 7, w - 10, 6, "#ffd86a"); R(g, x + 3, base - 6, 4, 4, "#fff2b8"); R(g, x + w - 6, base - 8, 4, 8, "#3a2430"); R(g, x + w - 5, base - 7, 2, 3, "#ffd86a");
      if (kind === "cafe") { R(g, x + 5, base - 26, 9, 6, O); R(g, x + 6, base - 25, 6, 4, "#ffffff"); R(g, x + 12, base - 24, 3, 3, O); R(g, x + 12, base - 23, 1, 1, "#ffffff"); }
      if (kind === "donut") { ell(g, x + 9, base - 24, 5, 4, O); ell(g, x + 9, base - 24, 4, 3, "#ff8ab0"); R(g, x + 8, base - 24, 3, 1, O); R(g, x + 6, base - 25, 1, 1, "#ffffff"); R(g, x + 12, base - 23, 1, 1, "#fff06a"); }
      if (kind === "pizza") for (let q = 0; q < 7; q++) { R(g, x + 4 + q * 0.5 - 1, base - 27 + q, 12 - q * 1.6, 1, O); R(g, x + 4 + q * 0.5, base - 27 + q, 10 - q * 1.6, 1, q ? (q === 3 ? "#e8402a" : "#ffd23a") : "#c8803a"); }
    }
    function cityTree(g, x, y, r = 5) { R(g, x - 1, y - 6, 3, 7, O); R(g, x, y - 6, 1, 6, "#6a4030"); ell(g, x, y - 8 - r / 2, r + 1, r + 1, O); ell(g, x, y - 8 - r / 2, r, r, "#a85a2a"); ell(g, x - 1, y - 10 - r / 2, r - 2, r - 3, "#e08a3a"); }
    function signal(g, x, y, t) { const q = t % 6; R(g, x, y - 17, 1, 17, O); R(g, x - 3, y - 26, 6, 13, O); R(g, x - 2, y - 25, 4, 11, "#e8a82a"); R(g, x - 1, y - 24, 2, 2, q >= 3.6 ? "#ff4a3a" : "#5a2a2a"); R(g, x - 1, y - 21, 2, 2, q >= 3 && q < 3.6 ? "#fff06a" : "#5a4a20"); R(g, x - 1, y - 18, 2, 2, q < 3 ? "#5affa0" : "#2a4a3a"); } // 黄色い 信号
    function groundCity(g) {
      const sky = ["#2e1a56", "#4e2468", "#7c2e70", "#b03e68", "#de5c54", "#f4824a", "#ffae5a", "#ffd68a"]; for (let k = 0; k < 8; k++) { R(g, 0, k * 15, W, 16, sky[k]); if (k) for (let x = 0; x < W; x += 4) R(g, x + (k % 2) * 2, k * 15 - 2, 2, 2, sky[k]); }
      // とおくの とんがった 街なみ と つり橋
      for (let k = 0; k < 34; k++) { const w = 9 + hash(k, 5) * 8 | 0, h = 22 + hash(k, 73) * 34 | 0, x = k * 12 - 6, c = k % 2 ? "#a85a4e" : "#964e4c"; R(g, x, 122 - h, w, h, c); if (k % 3 === 0) { R(g, x + 2, 118 - h, w - 4, 4, c); R(g, x + (w >> 1), 109 - h, 1, 10, c); } for (let y = 126 - h; y < 112; y += 5) for (let q = x + 2; q < x + w - 1; q += 3) if (lit(q, y, 0.3)) R(g, q, y, 1, 2, "#ffd08a"); }
      const B = "#6a3448"; for (const x of [98, 158]) { R(g, x, 56, 3, 60, B); R(g, x + 8, 56, 3, 60, B); for (let y = 58; y < 92; y += 9) R(g, x, y, 11, 2, B); R(g, x - 1, 54, 13, 3, B); } for (let x = 40; x < 222; x++) { const u = x < 103 ? (103 - x) / 63 : x < 163 ? Math.abs(x - 133) / 30 : (x - 163) / 59, y = x < 103 ? 56 + u * 34 : x < 163 ? 86 - u * u * 30 : 56 + u * 34; R(g, x, y, 1, 2, B); if (x % 5 === 0) R(g, x, y, 1, 92 - y, "#84464e"); } R(g, 30, 90, 200, 3, B);
      R(g, 0, 93, W, 8, "#4a5a50"); R(g, 0, 93, W, 1, "#8aa08a"); for (let x = 0; x < W; x += 6) { R(g, x, 95, 1, 4, "#2e3a38"); R(g, x + 1, 96, 4, 1, "#36443e"); } for (let x = 8; x < W; x += 34) { R(g, x, 101, 5, 22, "#4a5a50"); R(g, x + 4, 101, 1, 22, "#2e3a38"); } // みどりの 鉄の 高架
      // 歩道・公園・大通り
      R(g, 0, 118, W, H - 118, "#3c2a5a"); for (let y = 118, j = 0; y < H; y += 9, j++) for (let x = (j % 2) * -9; x < W; x += 18) { const q = hash(x + 60, y); R(g, x + 1, y + 1, 16, 7, q > 0.7 ? "#5c3e78" : q > 0.35 ? "#523670" : "#482f66"); R(g, x + 1, y + 1, 16, 1, "#74508c"); if (q > 0.8) R(g, x + 4, y + 6, 9, 1, [PINK, CYAN, "#ffe14a"][j % 3]); }
      for (const y of AVE) { R(g, 0, y - 12, W, 2, "#2a7a9a"); R(g, 0, y - 11, W, 1, CYAN); R(g, 0, y - 10, W, 1, "#c8fcff"); R(g, 0, y - 9, W, 18, "#2e2450"); R(g, 0, y + 9, W, 1, "#ffc0e0"); R(g, 0, y + 10, W, 1, PINK); R(g, 0, y + 11, W, 1, "#8a2a6a"); }
      for (const x of CROSS) { R(g, x - 10, 140, 1, 22, CYAN); R(g, x + 9, 140, 1, 22, PINK); R(g, x - 9, 130, 18, 42, "#2e2450"); for (let y = 143; y < 162; y += 6) R(g, x, y, 1, 3, "#f0c04a"); }
      for (const y of AVE) for (let x = 2; x < W; x += 12) if (!CROSS.some((c) => Math.abs(c - x - 3) < 20)) R(g, x, y, 6, 1, "#f0c04a");
      for (const c of CROSS) for (const y of AVE) { for (const s of [-15, 11]) for (let q = 0; q < 5; q++) R(g, c + s, y - 8 + q * 4, 5, 2, "#d8c8c0"); const v = y < 150 ? 140 : 159; for (let q = 0; q < 5; q++) R(g, c - 8 + q * 4, v, 2, 4, "#d8c8c0"); }
      for (const [x, y] of STEAM) { ell(g, x, y, 4, 1, "#2a2434"); R(g, x - 2, y, 5, 1, "#6a6070"); }
      R(g, 222, 142, 30, 20, "#6a6a3a"); for (let k = 0; k < 16; k++) R(g, 223 + hash(k, 3) * 28, 143 + hash(k, 9) * 18, 2, 1, k % 2 ? "#8a8a48" : "#d8843a"); ell(g, 237, 153, 8, 4, "#4a4a68"); ell(g, 237, 152, 7, 3, "#e89a6a"); // 公園の いけ
      R(g, 304, 184, 76, 20, "#6a6a3a"); for (let k = 0; k < 22; k++) R(g, 305 + hash(k, 13) * 72, 185 + hash(k, 19) * 18, 2, 1, k % 2 ? "#8a8a48" : "#d8843a");
    }
    // ネオンの 空中 ハイウェイ (まえの ポポシティから)。ビルの まえを ぐるんと ループ。切れ目は 車が ジャンプする
    const PINK = "#ff5ab0", CYAN = "#4ae8f8", TRACK = [], gap = [0, 0];
    if (world === 8) {
      const add = (x, y) => TRACK.push([x, y]), loop = (x, y, r, dx) => { for (let a = 0; a <= 60; a++) { const q = a / 60 * Math.PI * 2; add(x + Math.sin(q) * r + dx * a / 60, y - r + Math.cos(q) * r); } };
      const run = (x0, y0, x1, y1, up) => { for (let x = x0; x < x1; x += 2) { const u = (x - x0) / (x1 - x0), e = u * u * (3 - 2 * u); add(x, y0 + (y1 - y0) * e - Math.sin(u * Math.PI) * up); } };
      run(-14, 76, 70, 90, -3); loop(70, 90, 21, 10); run(80, 90, 226, 88, 20); loop(226, 88, 27, 12); run(238, 88, 290, 66, 0);
      gap[0] = TRACK.length; run(290, 66, 316, 62, 13); gap[1] = TRACK.length; run(316, 62, 400, 70, 0);
      let len = 0; TRACK.forEach((p, i) => { const a = TRACK[Math.max(0, i - 1)], b = TRACK[Math.min(TRACK.length - 1, i + 1)]; len += i ? Math.hypot(p[0] - a[0], p[1] - a[1]) : 0; p[2] = Math.atan2(b[1] - a[1], b[0] - a[0]); p[3] = len; });
    }
    function trackAt(d) { let lo = 0, hi = TRACK.length - 1; while (lo < hi) { const m = (lo + hi) >> 1; if (TRACK[m][3] < d) lo = m + 1; else hi = m; } return TRACK[lo]; }
    let way = null;
    function highway(t) {
      if (!way) {
        way = document.createElement("canvas"); way.width = W; way.height = H; const g = way.getContext("2d");
        for (const x of [16, 118, 149, 197, 246, 270]) { const p = TRACK.find((q, i) => i > (x > 100 ? 100 : 0) && q[0] >= x && (q[0] - x) < 3 && Math.abs(q[2]) < 1); if (!p) continue; R(g, p[0] - 2, p[1], 5, 119 - p[1], O); R(g, p[0] - 1, p[1], 3, 119 - p[1], "#6a5a9a"); R(g, p[0] - 1, p[1], 1, 119 - p[1], "#a88ad0"); }
        const road = (r, c, off = 0) => TRACK.forEach((p, i) => { if (i >= gap[0] - 1 && i < gap[1]) return; const n = TRACK[Math.min(TRACK.length - 1, i + 1)], m = Math.max(1, Math.ceil(Math.hypot(n[0] - p[0], n[1] - p[1]))); for (let q = 0; q < m; q++) { const u = q / m; ell(g, p[0] + (n[0] - p[0]) * u - Math.sin(p[2]) * off, p[1] + (n[1] - p[1]) * u + Math.cos(p[2]) * off, r, r, c); } });
        road(4, O); road(3, "#46328a"); road(1, PINK, 2); road(0, "#8af4ff", -2);
      }
      ctx.drawImage(way, 0, 0); const total = TRACK[TRACK.length - 1][3];
      for (let k = 0; k < 6; k++) { // ポポシティの 車を コントロールカーが おいかける
        const kind = k % 2, d = (t * 90 + (k >> 1) * total / 3 + (kind ? 0 : 32)) % total, p = trackAt(d); ctx.globalAlpha = 0.6; for (let q = 1; q < 7; q++) { const b = trackAt(Math.max(0, d - q * 4)); R(ctx, b[0] + Math.sin(b[2]) * 5, b[1] - Math.cos(b[2]) * 5, 2, 1, kind ? "#ff5a3a" : "#8af4ff"); } ctx.globalAlpha = 1;
        ctx.save(); ctx.translate(Math.round(p[0]), Math.round(p[1])); ctx.rotate(p[2]); ctx.scale(0.9, 0.9); ctx.imageSmoothingEnabled = false; if (kind && window.PEEK_RACE) { ctx.scale(0.7, 0.7); window.PEEK_RACE.car(0, 0, 0, 1, {}); } else ctx.drawImage(carImg(7), -15, -18); ctx.restore();
      }
    }
    const glow = (x, y, w, h, c, t) => { ctx.globalAlpha = 0.22 + Math.sin(t * 3 + x) * 0.06; R(ctx, x - 2, y - 2, w + 4, h + 4, c); ctx.globalAlpha = 1; R(ctx, x, y, w, h, c); R(ctx, x, y, w, 1, mix(c, "#ffffff", 0.5)); };
    function neonEdge(x, y, w, h, c, t) { glow(x, y, w, 1, c, t); glow(x, y, 1, h, c, t); glow(x + w - 1, y, 1, h, c, t); } // ビルの ふちの ネオン
    function horns(x, y, t) { for (const d of [-5, 5]) { R(ctx, x + d - 1, y - 9, 3, 9, O); R(ctx, x + d, y - 9, 1, 9, "#d8a8f0"); ell(ctx, x + d, y - 10, 2, 2, O); ell(ctx, x + d, y - 10, 1, 1, Math.floor(t * 2 + x) % 2 ? PINK : "#ffc0e8"); } } // やねの しょっかく
    let cars = null;
    function carImg(k) { // 0 = ポポシティの 車 (しょっかくつき)、1 = クレインぐんの パトロールカー、2 = ポポの 車 (大)
      cars = cars || {};
      if (cars[k]) return cars[k];
      const c = document.createElement("canvas"); c.width = 30; c.height = 18; const g = c.getContext("2d");
      if (k === 2) { // ポポの 車。ピンクの オープンカー
        R(g, 1, 4, 8, 4, O); R(g, 2, 5, 6, 2, CYAN); R(g, 4, 7, 3, 2, O); R(g, 2, 8, 26, 7, O); R(g, 3, 9, 24, 5, "#ff69b4"); R(g, 3, 9, 24, 1, "#ffc0dc"); R(g, 3, 13, 24, 1, "#c83a86"); R(g, 25, 10, 2, 2, "#fff6b0"); R(g, 3, 10, 1, 2, "#ff3a3a"); R(g, 19, 5, 2, 4, O); R(g, 20, 5, 1, 3, "#c8f0ff"); R(g, 14, 11, 3, 1, "#c83a86");
        for (const x of [7, 22]) { ell(g, x, 14, 3, 3, O); ell(g, x, 14, 1, 1, CYAN); }
      } else if (k === 5) { // バス
        R(g, 1, 3, 28, 12, O); R(g, 2, 4, 26, 10, "#f4f0e4"); R(g, 2, 10, 26, 2, "#3a9a6a"); for (let q = 0; q < 5; q++) R(g, 4 + q * 5, 6, 4, 3, "#6ab0d0"); R(g, 27, 11, 1, 2, "#fff6b0"); for (const x of [7, 22]) { ell(g, x, 14, 2, 2, O); R(g, x, 14, 1, 1, "#c8ccd4"); }
      } else { const b = ["#e85a4a", "#5a5a78", "#4a8ad8", "#ffd23a", "#f4f4f4", "", "", "#4ae0f0"][k] || "#4a8ad8", l = mix(b, "#ffffff", 0.5);
        R(g, 9, 5, 12, 5, O); R(g, 10, 6, 10, 4, "#a8dcf0"); R(g, 14, 6, 1, 4, O); R(g, 5, 9, 20, 5, O); R(g, 6, 10, 18, 3, b); R(g, 6, 10, 18, 1, l); R(g, 23, 11, 1, 1, "#fff6b0"); if (k === 1) { R(g, 13, 3, 4, 2, O); R(g, 14, 3, 2, 1, "#ff3a3a"); } if (k === 3) { R(g, 13, 3, 4, 2, O); R(g, 14, 3, 2, 1, "#ffffff"); }
        for (const x of [9, 20]) { ell(g, x, 13, 2, 2, O); R(g, x, 13, 1, 1, "#c8ccd4"); } }
      return (cars[k] = c);
    }
    const puff = (x, y, r, c, a) => { ctx.globalAlpha = a; ell(ctx, x, y, r, r * 0.7, c); ctx.globalAlpha = 1; };
    function backCity(t) {
      for (const [y, v, col, hi, n, r] of [[26, 3, "#36204e", "#a03a80", 9, 34], [46, 6, "#5c2a5c", "#f05a80", 7, 26], [66, 9, "#94405a", "#ff9a58", 5, 18]]) for (let k = 0; k < n; k++) { const L = W + 120, x = ((k * L / n + hash(k, y) * 30 - t * v) % L + L) % L - 60, Y = y + hash(k, y + 1) * 9; ell(ctx, x, Y, r, r * 0.22, col); ell(ctx, x - r * 0.4, Y - r * 0.15, r * 0.5, r * 0.22, col); ell(ctx, x + r * 0.35, Y - r * 0.1, r * 0.42, r * 0.18, col); ell(ctx, x + r * 0.1, Y + r * 0.2, r * 0.7, 1, hi); } // あやしい 雲
      { const x = Math.round((t * 46) % (W + 420)) - 170; for (let k = 0; k < 4; k++) { const X = x + k * 38; R(ctx, X, 80, 37, 13, O); R(ctx, X + 1, 81, 35, 11, "#b8b0b8"); R(ctx, X + 1, 82, 35, 1, "#ffe0c0"); R(ctx, X + 1, 89, 35, 1, "#6a6474"); for (let q = 0; q < 5; q++) R(ctx, X + 3 + q * 7, 84, 5, 4, "#ffd86a"); } } // ちかてつ (ぎんいろ)
      if (env.blimp) { const im = env.blimp(t), x = (t * 7 + 40) % (W + 160) - 80; ctx.save(); ctx.translate(Math.round(W - x), 24 + Math.round(Math.sin(t * 0.8) * 2)); ctx.scale(0.6, 0.6); ctx.imageSmoothingEnabled = false; ctx.drawImage(im, -im.width >> 1, 0); ctx.restore(); } // ブリンプ
      for (const [k, x] of [[0, 100], [1, 300]]) { const a = -Math.PI / 2 + Math.sin(t * 0.5 + k * 2) * 0.7; ctx.globalAlpha = 0.16; ctx.fillStyle = "#fff0b0"; ctx.beginPath(); ctx.moveTo(x, 110); ctx.lineTo(x + Math.cos(a - 0.1) * 130, 110 + Math.sin(a - 0.1) * 130); ctx.lineTo(x + Math.cos(a + 0.1) * 130, 110 + Math.sin(a + 0.1) * 130); ctx.fill(); ctx.globalAlpha = 1; } // サーチライト
      if (env.ship) { const x = (t * 13) % (W + 200) - 70; ctx.save(); ctx.translate(Math.round(x), 34 + Math.round(Math.sin(t) * 2)); ctx.scale(0.5, 0.5); env.ship(0, 0, t); ctx.restore(); line(ctx, x, 57, x, 65, 1, "#5a6474"); ctx.drawImage(window.PopoChars.img("metalpopo", 0), Math.round(x - 8), 63, 17, 17); } // かいしゅうき
      for (let k = 0; k < 3; k++) { const x = W + 40 - (t * 24 + k * 158) % (W + 90), im = window.PopoChars.img("zeroone", Math.floor(t * 10 + k) % 2); ctx.drawImage(im, Math.round(x), Math.round([22, 50, 34][k] + Math.sin(t * 2 + k) * 3)); } // ゼロワンの たいれつ
      for (let k = 0; k < 3; k++) { const u = (t * 0.07 + k * 0.37) % 1, x = [70, 152, 286][k] + Math.sin(t * 1.4 + k * 2) * 7, im = window.PopoChars.img("paragumi", 0); ctx.save(); ctx.imageSmoothingEnabled = false; ctx.drawImage(im, Math.round(x - 10), Math.round(16 + u * 84), 20, 28); ctx.restore(); } // パラグミが おりてくる
    }
    function traffic(t) { // 大通り: 黄色い タクシーが いっぱい、クレイン軍の パトロールカーも
      for (let k = 0; k < 8; k++) { const y = AVE[k >> 2], d = k % 2 ? 1 : -1, x = ((hash(k, 81) * 60 + (k >> 1) % 2 * 210 + d * t * (24 + (k % 4) * 3)) % (W + 50) + W + 50) % (W + 50) - 25; ctx.save(); ctx.translate(Math.round(x), y + (d > 0 ? 7 : -1)); if (d < 0) ctx.scale(-1, 1); ctx.scale(0.8, 0.8); ctx.imageSmoothingEnabled = false; ctx.drawImage(carImg([3, 5, 1, 3, 3, 1, 5, 3][k]), -15, -16); ctx.restore(); }
      for (const [x, y] of STEAM) for (let k = 0; k < 4; k++) { const u = (t * 0.5 + k / 4 + x * 0.01) % 1; puff(x + Math.sin(u * 5 + k) * 3 + u * 5, y - u * 22, 2 + u * 5, "#ffe8d8", 0.55 * (1 - u)); } // マンホールの ゆげ
    }
    function popoTower(x, y, t) { // ポポの 形の ビル。目が バツじるしに されている
      R(ctx, x - 14, y - 34, 29, 35, O); ell(ctx, x, y - 34, 14, 10, O); ell(ctx, x, y - 34, 13, 9, "#ff69b4"); R(ctx, x - 13, y - 34, 27, 34, "#ff69b4"); R(ctx, x - 13, y - 34, 3, 34, "#ffb0d8"); R(ctx, x + 10, y - 34, 4, 34, "#c83a86");
      for (const d of [-7, 7]) { R(ctx, x + d - 1, y - 53, 3, 12, O); R(ctx, x + d, y - 52, 1, 11, "#ff69b4"); ell(ctx, x + d, y - 53, 3, 3, O); ell(ctx, x + d, y - 53, 2, 2, Math.floor(t * 2) % 2 ? "#9a4ae0" : "#d8a0ff"); }
      ell(ctx, x, y - 31, 8, 8, O); ell(ctx, x, y - 31, 7, 7, "#ffffff"); if (done >= 3) { R(ctx, x - 1, y - 34, 4, 7, O); ctx.globalAlpha = 0.25 + Math.sin(t * 5) * 0.1; ell(ctx, x, y - 31, 19, 19, "#ff8ac8"); ctx.globalAlpha = 1; } else for (let k = -4; k <= 4; k++) { R(ctx, x + k - 1, y - 31 + k, 3, 1, "#e02a3a"); R(ctx, x + k - 1, y - 31 - k, 3, 1, "#e02a3a"); }
      for (let r = 0; r < 3; r++) for (let q = 0; q < 4; q++) R(ctx, x - 9 + q * 5, y - 19 + r * 5, 3, 3, hash(q + Math.floor(t * 0.7), r) > 0.4 ? "#ffe8a0" : "#a83a7a");
    }
    function screen(x, y, t) { // のっとられた テレビ: クレインが いばっている
      for (const d of [-12, 11]) { R(ctx, x + d - 1, y - 14, 4, 15, O); R(ctx, x + d, y - 14, 2, 14, "#6a62a8"); }
      R(ctx, x - 21, y - 42, 43, 29, O); R(ctx, x - 20, y - 41, 41, 27, "#ffc82a"); R(ctx, x - 18, y - 39, 37, 23, "#f08a8a");
      const im = env.crane && env.crane(t); if (im) { ctx.save(); ctx.beginPath(); ctx.rect(x - 18, y - 39, 37, 23); ctx.clip(); ctx.drawImage(im, Math.round(x + 5 - im.width * 0.82), Math.round(y - 37 + Math.sin(t * 2))); ctx.restore(); }
      ctx.globalAlpha = 0.2; for (let k = 0; k < 8; k++) R(ctx, x - 18, y - 39 + (k * 3 + Math.floor(t * 9)) % 23, 37, 1, "#ffb0b0"); ctx.globalAlpha = 1;
    }
    function statue(x, y, t) { // たいまつを もった ポポの ぞう。くさりで しばられている
      R(ctx, x - 14, y - 9, 29, 10, O); R(ctx, x - 13, y - 8, 27, 8, "#8a7a80"); R(ctx, x - 13, y - 8, 27, 2, "#d0b8a8"); R(ctx, x + 12, y - 36, 3, 16, O); R(ctx, x + 13, y - 36, 1, 15, "#8ad0b0"); R(ctx, x + 10, y - 40, 7, 4, O); R(ctx, x + 11, y - 39, 5, 2, "#5aa088"); const f = Math.floor(t * 8) % 3; ell(ctx, x + 13, y - 43 - (f & 1), 3, 3 + (f & 1), "#ff8a2a"); ell(ctx, x + 13, y - 42, 1, 2, "#fff0a0");
      ctx.drawImage(A.popoFrame("idle", "statue8b", { 0: "#7ac8a8", 1: "#1c4a44", 2: "#4a9080" }), Math.round(x - 16), y - 39, 32, 32); for (let q = -2; q < 3; q++) R(ctx, x + q * 4 - 1, y - 42 + Math.abs(q), 2, 5, "#8ad0b0"); R(ctx, x - 9, y - 38, 19, 2, "#5aa088");
      for (const [a, b] of [[-20, -13], [-13, -19]]) for (let k = 0; k < 9; k++) { const u = k / 8; R(ctx, x - 11 + u * 22, y + a + (b - a) * u, 3, 2, k % 2 ? "#4a4458" : "#c8c0cc"); }
    }
    function barrier(x, y, t) { // とおせんぼ
      for (const d of [-16, 3]) { R(ctx, x + d, y - 12, 4, 13, O); R(ctx, x + d + 1, y - 12, 2, 12, "#c8c8d8"); } R(ctx, x - 20, y - 14, 31, 8, O); for (let q = 0; q < 29; q++) for (let r = 0; r < 6; r++) R(ctx, x - 19 + q, y - 13 + r, 1, 1, (q + r) % 10 < 5 ? "#ffc82a" : "#2a2038");
      const on = Math.floor(t * 4) % 2; for (const d of [-18, 6]) { ell(ctx, x + d, y - 16, 2, 2, O); ell(ctx, x + d, y - 16, 1, 1, on === (d > 0 ? 1 : 0) ? "#ff3a3a" : "#7a2a3a"); }
    }
    function trooper(name, x, y, t, dir = -1, k = 1) { const im = window.PopoChars.img(name, Math.floor(t * 3 + x) % 2), w = Math.round(im.width * k), h = Math.round(im.height * k); ctx.save(); ctx.imageSmoothingEnabled = false; ctx.translate(Math.round(x), Math.round(y)); if (dir > 0) ctx.scale(-1, 1); ctx.drawImage(im, -(w >> 1), -h, w, h); ctx.restore(); }
    function krainTower(x, y, t) { // クレインの ビル: 街で いちばん 目だつ。やねの 上に クレイン
      const im = env.crane && env.crane(t); if (im) ctx.drawImage(im, Math.round(x - im.width * 0.62), Math.round(y - 60 - im.height + 3));
      R(ctx, x - 22, y - 60, 45, 61, O); R(ctx, x - 21, y - 59, 43, 59, "#78808e"); R(ctx, x + 14, y - 59, 8, 59, "#5c6472"); R(ctx, x - 21, y - 59, 43, 2, "#a8b0bc");
      for (let r = 0; r < 5; r++) for (let q = 0; q < 6; q++) R(ctx, x - 18 + q * 6 + (q > 4 ? 2 : 0), y - 42 + r * 6, 4, 4, hash(q + Math.floor(t * 0.5), r) > 0.75 ? "#ffd23a" : "#3a4a62");
      R(ctx, x - 24, y - 57, 49, 13, O); R(ctx, x - 23, y - 56, 47, 11, "#ffd23a"); A.drawText(ctx, "Krain", x, y - 54, "#c8302a", { align: "center" });
      R(ctx, x - 7, y - 9, 15, 9, O); R(ctx, x - 6, y - 8, 6, 8, "#8ac0d8"); R(ctx, x + 1, y - 8, 6, 8, "#8ac0d8");
    }
    function propsCity() {
      const list = [[36, 121, popoTower], [174, 121, screen], [350, 203, statue], [192, 203, barrier], [252, 203, barrier]].map(([x, y, f]) => ({ y, f: (t) => f(x, y, t) }));
      const add = (y, f) => list.push({ y, f });
      add(119.25, highway); add(119.3, (t) => krainTower(350, 119, t));
      add(119.1, (t) => { for (const [x, y, w, h, c] of [[-7, 75, 23, 43, PINK], [57, 81, 25, 38, CYAN], [84, 78, 28, 40, PINK], [121, 79, 25, 39, "#ffe14a"], [200, 65, 19, 53, CYAN], [221, 87, 23, 32, PINK], [246, 82, 26, 36, "#b08aff"], [273, 77, 24, 41, CYAN], [299, 71, 19, 47, PINK]]) neonEdge(x, y - 1, w, h, c, t); horns(68, 78, t); horns(209, 60, t); horns(231, 84, t); horns(308, 66, t); }); add(119.5, traffic);
      for (const [f, x, w, h, k] of [[apart, -7, 23, 44, 0], [apart, 57, 25, 38, 1], [spire, 84, 28, 78, 0], [apart, 121, 25, 40, 2], [glass, 200, 19, 54, 1], [apart, 221, 23, 32, 3], [spire, 246, 26, 70, 1], [apart, 273, 24, 42, 0], [glass, 299, 19, 48, 2]]) add(119, () => f(ctx, x, 119, w, h, k));
      add(119.2, (t) => { banner(92, 62, 24, t); banner(204, 70, 20, t, 1); banner(253, 66, 22, t); banner(303, 76, 20, t, 1); neonSign(122, 104, 24, "DELI", "#e8402a", t); neonSign(221, 103, 23, "TAXI", "#e0a020", t); neonSign(58, 103, 23, "CAFE", "#3a8ac8", t); neonSign(274, 103, 23, "SHOW", "#a03ac8", t); });
      for (const [x, y, w, c, kind] of [[14, 203, 24, "#4aa86a", "donut"], [82, 203, 24, "#f09a3a", "pizza"]]) add(y, () => shop(ctx, x, y, w, c, kind));
      for (const [x, y, r] of [[226, 160, 5], [249, 158, 5], [101, 161, 4], [204, 161, 3], [6, 203, 4], [316, 203, 5], [376, 203, 4]]) add(y, () => cityTree(ctx, x, y, r));
      for (const [x, w, k] of [[3, 93, 0], [124, 29, 2], [175, 26, 3], [274, 33, 1]]) add(161, () => midBuilding(ctx, x, 161, w, 23, k)); // 大通りの 間の ビル
      for (const c of CROSS) add(141, (t) => signal(ctx, c + 13, 141, t + c * 0.02));
      // クレイン軍: 戦車・ゼロツー・ボム・ドクロボム・こうしん する グミたち
      add(203.1, (t) => trooper("tanker", 222, 204, t, -1, 0.85)); add(162, (t) => trooper("zerotwo", 350, 161, t, -1, 1)); add(161.5, (t) => trooper("dokurobom", 238, 163, t, Math.sin(t * 0.7) > 0 ? 1 : -1, 0.66)); add(203.2, (t) => trooper("bomb", 292, 204, t, -1, 0.75));
      for (let k = 0; k < 4; k++) add(203.3 + k * 0.1, (t) => { const v = 14, u = (t * 9) % (v * 2), x = 111 + k * 15 + (u < v ? u : v * 2 - u); trooper(k === 0 ? "dokurobom" : "bomb", x, 204 - Math.abs(Math.sin(t * 7 + k)) * 2, t, u < v ? 1 : -1, k ? 0.62 : 0.72); });
      return list;
    }
    function frontCity() {}

    // ================================================================ ワールド 9 キングメテオワールド
    const inBlue = (x, y, m = 0) => y > 118 && (Math.abs(x - 140 - Math.sin(y / 11) * 7 - (y - 118) * 0.05) < 4 + (y - 118) * 0.05 + m || Math.abs(x - 278 - Math.sin(y / 13 + 2) * 8 + (y - 118) * 0.12) < 4 + (y - 118) * 0.05 + m);
    function groundMeteo(g) {
      bands(g, 0, 122, "#0c0612", "#7a1e18", W, 5); for (let i = 0; i < 40; i++) R(g, hash(i, 1) * W, 18 + hash(i, 2) * 60, 1, 1, i % 3 ? "#8a5a5a" : "#ffd8c0");
      ell(g, 334, 48, 15, 15, "#5a2420"); ell(g, 331, 46, 12, 12, "#8a3c2c"); ell(g, 328, 43, 3, 2, "#5a2420"); ell(g, 337, 52, 4, 3, "#5a2420"); // 赤い 月
      for (let i = 0; i < 26; i++) { const w = 7 + hash(i, 3) * 12, h = 12 + hash(i, 4) * 32, x = i * 15 - 4; R(g, x, 118 - h, w, h + 6, "#22101a"); for (let q = 0; q < 9; q++) R(g, x + w / 2 - (9 - q) / 5, 118 - h - 9 + q - 1, (9 - q) / 3 + 1, 1, "#22101a"); for (let y = 122 - h; y < 114; y += 6) if (hash(i, y) > 0.55) R(g, x + 2 + hash(y, i) * (w - 5), y, 2, 1, "#a8e810"); } // とおくの こうじょう
      R(g, 0, 112, W, H - 112, "#8a3a28"); for (let x = 0; x < W; x++) R(g, x, 110 - hash(x >> 2, 6) * 4, 1, 6, "#8a3a28");
      for (let y = 114; y < H; y++) if (y % 9 < 2) for (let x = 0; x < W; x += 4) if (hash(x >> 4, y) > 0.35) R(g, x, y + Math.sin(x / 19) * 2, 4, 1, y % 9 ? "#6a2a20" : "#a84c32");
      for (let i = 0; i < 700; i++) R(g, hash(i, 41) * W, 114 + hash(i, 42) * (H - 114), 1 + i % 3, 1, i % 3 ? "#6e2c20" : "#b86040");
      for (let i = 0; i < 26; i++) { const x = hash(i, 51) * W, y = 128 + hash(i, 52) * 74, r = 4 + hash(i, 53) * 7; if (!far(x, y, 13 + r) || inBlue(x, y, r + 3)) continue; ell(g, x, y, r + 1, r * 0.45 + 1, "#c06a44"); ell(g, x, y, r, r * 0.45, "#4a1a18"); ell(g, x, y + 1, r - 2, r * 0.3, "#642620"); } // クレーター
      for (let y = 118; y < H; y++) for (let x = 0; x < W; x++) if (inBlue(x, y, 3)) R(g, x, y, 1, 1, inBlue(x, y, 0) ? "#2a5aff" : inBlue(x, y, 2) ? "#1c1824" : "#5c566a"); // 鉄の みぞを ながれる 青い マグマ
      for (const [x, y, w] of [[62, 128, 34], [330, 186, 40], [206, 156, 32], [36, 200, 30]]) { R(g, x - w / 2 - 1, y - 5, w + 2, 11, O); R(g, x - w / 2, y - 4, w, 9, "#2c2836"); R(g, x - w / 2, y - 4, w, 1, "#6e687c"); for (let k = 0; k < w - 3; k += 5) for (let q = 0; q < 4; q++) R(g, x - w / 2 + k + q, y + 3 - q, 2, 1, k % 10 ? "#2c2836" : "#a8e810"); } // 鉄の ゆか
    }
    function backMeteo(t) {
      for (const [x, k] of [[24, 0], [360, 2]]) { const a = Math.sin(t * 0.7 + k) * 60; ctx.globalAlpha = 0.16; ctx.fillStyle = "#c8ff1a"; ctx.beginPath(); ctx.moveTo(x - 2, 112); ctx.lineTo(x + a - 14, 18); ctx.lineTo(x + a + 14, 18); ctx.lineTo(x + 2, 112); ctx.fill(); ctx.globalAlpha = 1; } // サーチライト
      if (window.PopoMeteoWorld) window.PopoMeteoWorld.draw(ctx, 192, 122, 116, 58, t); if (env.king) env.king(192, 68 + Math.sin(t * 2) * 1.5, t);
      for (let y = 119; y < H; y += 2) for (let x = 126; x < 296; x += 2) if (inBlue(x, y, -1)) { const q = (y - t * 16 + Math.sin(x / 3) * 3) % 14; if (((q + 14) % 14) < 4) R(ctx, x, y, 2, 2, ((q + 14) % 14) < 2 ? "#dcf4ff" : "#6ab8ff"); }
    }
    function propsMeteo() {
      const out = [], spike = (x, y, h) => out.push({ y, f: () => { for (const [d, k] of [[-5, 0.55], [5, 0.65], [0, 1]]) for (let q = 0; q < h * k; q++) { const w = (1 - q / (h * k)) * 3.4; R(ctx, x + d + d * q * 0.03 - w - 1, y - q, w * 2 + 2, 2, O); R(ctx, x + d + d * q * 0.03 - w, y - q, w * 2, 1, "#3a3546"); R(ctx, x + d + d * q * 0.03 - w, y - q, w * 0.7, 1, "#8a849a"); } } });
      for (const [x, y, h] of [[22, 190, 20], [88, 194, 16], [84, 134, 18], [214, 200, 14], [286, 196, 18], [364, 168, 22], [300, 134, 16], [42, 140, 14]]) spike(x, y, h);
      for (const [x, y] of [[62, 129], [330, 187], [206, 157]]) out.push({ y, f: (t) => { R(ctx, x - 6, y - 17, 13, 17, O); R(ctx, x - 5, y - 16, 11, 15, "#3a3546"); R(ctx, x - 5, y - 16, 3, 15, "#6e687c"); const on = Math.sin(t * 5 + x) > 0; ell(ctx, x, y - 19, 4, 3, O); ell(ctx, x, y - 19, 3, 2, on ? "#c8ff1a" : "#3a5a08"); R(ctx, x - 1, y - 11, 5, 2, "#e8ff6a"); R(ctx, x - 1, y - 7, 5, 2, on ? "#5aa8ff" : "#2a5aff"); } }); // けいほうランプの 機械
      return out;
    }
    function frontMeteo(t) { // 見はりの メカ (黄緑の 目で パトロール)
      for (let k = 0; k < 4; k++) { const v = t * (13 + k * 4) + k * 131, f = Math.floor(v / (W + 60)) % 2, u = v % (W + 60) - 30, x = f ? W - u : u, y = [38, 90, 104, 74][k] + Math.sin(t * 2 + k) * 4; for (let q = 0; q < 8; q++) { R(ctx, x - 9 + q, y - 3 + q * 0.6, 18 - q * 2 + 1, 2, O); } for (let q = 0; q < 6; q++) R(ctx, x - 7 + q, y - 2 + q * 0.6, 14 - q * 2 + 1, 1, q ? "#3a3546" : "#8a849a"); for (const s of [-1, 1]) for (let q = 0; q < 5; q++) R(ctx, x + s * (8 + q), y - 2 - q, 2, 2, q > 3 ? "#8a849a" : O); R(ctx, x - 2, y - 1, 4, 2, "#c8ff1a"); R(ctx, x - 1 + (f ? -1 : 1), y - 1, 1, 1, "#ffffff"); }
    }

    const PAINT = { 9: [groundMeteo, backMeteo, propsMeteo, frontMeteo], 5: [groundSky, backSky, propsSky, frontSky], 6: [groundJungle, backJungle, propsJungle, frontJungle], 7: [groundVolcano, backVolcano, propsVolcano, frontVolcano], 8: [groundCity, backCity, propsCity, frontCity] }[world];

    // ---------------------------------------------------------------- 道と 点
    const onIsle = (x, y) => ISLES.some(([a, b, rx]) => ((x - a) / rx) ** 2 + ((y - b) / (rx * 0.36)) ** 2 < 1);
    function drawRoad(s, t) {
      const lock = s >= 0 && !passed(s), pts = [];
      let len = 0, p0 = point(s, 0);
      for (let u = 0; u <= 1.0001; u += 0.01) { const p = point(s, u); len += Math.hypot(p[0] - p0[0], p[1] - p0[1]); p0 = p; pts.push([p[0], p[1], len]); }
      const every = (d, off, f) => { let nx = off; for (const p of pts) while (p[2] >= nx) { f(p, nx); nx += d; } };
      if (world === 5) {
        if (s === -2) return; // 水ばしら
        if (s === LAST) { ["#ff6a7a", "#ffb05a", "#fff07a", "#7ae08a", "#6ab8ff", "#b08af0"].forEach((c, k) => { for (const p of pts) R(ctx, p[0], p[1] - 5 + k * 2, 3, 2, c); }); return; } // にじの すべりだい
        every(9, 4, (p, n) => { if (onIsle(p[0], p[1])) { R(ctx, p[0] - 2, p[1] - 1, 5, 3, "#a87848"); R(ctx, p[0] - 1, p[1] - 1, 3, 2, lock ? "#c8b8a0" : "#fff0c8"); } else { const y = p[1] + Math.sin(t * 2 + n) * 1.2; ell(ctx, p[0], y + 1, 5, 2, "#a8c8ec"); ell(ctx, p[0], y, 5, 2, lock ? "#dce4f0" : "#ffffff"); } });
      } else if (world === 6) {
        if (s === -2) return; // 海 (ふねで つく)
        for (const p of pts) ell(ctx, p[0], p[1], 5, 3, "#8a6a3a"); for (const p of pts) ell(ctx, p[0], p[1], 4, 2, lock ? "#b09a70" : "#d8b878");
        every(4, 0, (p) => { if (inRiver(p[0], p[1], 5)) { R(ctx, p[0] - 1, p[1] - 6, 4, 12, "#4a2a18"); R(ctx, p[0] - 1, p[1] - 5, 3, 10, "#c88a4a"); } }); // つりばし
        const br = pts.filter((p) => inRiver(p[0], p[1], 6)); for (const p of br) { R(ctx, p[0], p[1] - 9, 1, 1, "#e8d0a0"); R(ctx, p[0], p[1] + 5, 1, 1, "#e8d0a0"); }
      } else if (world === 7) {
        const iron = s === LAST;
        for (const p of pts) ell(ctx, p[0], p[1], 5, 3, "#2a1a22"); for (const p of pts) ell(ctx, p[0], p[1], 4, 2, iron ? "#7a7a90" : lock ? "#6a5a62" : "#a08890");
        every(iron ? 5 : 8, 2, (p) => { if (iron) R(ctx, p[0], p[1] - 3, 1, 6, "#3a3a50"); else if (inLava(p[0], p[1], 5)) { ell(ctx, p[0], p[1], 5, 4, O); ell(ctx, p[0], p[1] - 1, 4, 3, "#b8a8ac"); } else R(ctx, p[0] - 1, p[1] - 1, 3, 1, "#e0ccc8"); });
      } else if (world === 9) { // くろい 鉄の 道。黄緑の ライトが ながれる
        for (const p of pts) ell(ctx, p[0], p[1], 6, 4, O); for (const p of pts) ell(ctx, p[0], p[1], 5, 3, "#4a4456"); for (const p of pts) ell(ctx, p[0], p[1], 3, 2, "#2c2836");
        every(7, lock ? 3 : (t * 9) % 7, (p) => R(ctx, p[0] - 1, p[1] - 1, 3, 2, lock ? "#3a5a08" : "#c8ff1a"));
      } else {
        every(8, lock ? 4 : (t * 10) % 8, (p) => { R(ctx, p[0] - 2, p[1] - 2, 5, 5, O); R(ctx, p[0] - 1, p[1] - 1, 3, 3, lock ? "#9a9aa4" : "#ffe14a"); }); // 行く 道の しるし
      }
    }
    function drawNode(i, t) {
      const [x, y] = N[i], real = i < stages.length, open2 = reach(i);
      ell(ctx, x, y + 1, 9, 4, O); ell(ctx, x, y, 8, 3, open2 ? (real ? "#ff69b4" : "#ffb03a") : "#a89a8a"); R(ctx, x - 4, y - 2, 5, 1, "#ffffff");
      if (!real) { const s = Math.round(Math.sin(t * 2 + i)); R(ctx, x - 1, y - 12, 3, 12, O); R(ctx, x, y - 12, 1, 11, "#a86a38"); R(ctx, x - 7, y - 22 + s, 15, 12, O); R(ctx, x - 6, y - 21 + s, 13, 10, "#e8c890"); R(ctx, x - 6, y - 21 + s, 13, 2, "#fff0c8"); A.drawText(ctx, "?", x - 2, y - 20 + s, "#8a3a1a"); }
      else if (world === 5 && i === 0) { const b = Math.abs(Math.sin(t * 2.5)) * 5; cloud(ctx, x, y - 12 - b, 6, "#fff0f8", "#ffb8dc"); R(ctx, x - 4, y - 14 - b, 2, 2, O); R(ctx, x + 2, y - 14 - b, 2, 2, O); }
      else if (world === 5 && i === 1) { R(ctx, x - 1, y - 18, 3, 18, O); R(ctx, x, y - 18, 1, 17, "#c88a4a"); ["#ff5a7a", "#ffd23a", "#5ac8ff", "#6ad860"].forEach((c, k) => { const a = t * 4 + k * Math.PI / 2; for (let q = 1; q < 8; q++) R(ctx, x + Math.cos(a) * q - Math.sin(a) * (4 - Math.abs(q - 4)) * 0.6 - 1, y - 20 + Math.sin(a) * q + Math.cos(a) * (4 - Math.abs(q - 4)) * 0.6 - 1, 3, 3, c); }); R(ctx, x - 1, y - 21, 2, 2, "#ffffff"); }
      else if (world === 5 && i === 2) { const b = Math.sin(t * 2) * 2, q = Math.floor(t * 6); ell(ctx, x, y - 15 + b, 6, 5, O); ell(ctx, x, y - 15 + b, 5, 4, "#a8f0ff"); ell(ctx, x, y - 11 + b, 12, 4, O); ell(ctx, x, y - 11 + b, 11, 3, "#c8cce0"); for (let k = -1; k < 2; k++) R(ctx, x + k * 6 - 1, y - 11 + b, 3, 2, (q + k) % 3 ? "#ff69b4" : "#ffe14a"); }
      else if (world === 5 && i === 3) { const b = Math.sin(t * 3) * 2; R(ctx, x + 5, y - 22 + b, 5, 7, O); R(ctx, x + 6, y - 21 + b, 3, 6, "#ff5a4a"); ell(ctx, x, y - 13 + b, 11, 5, O); ell(ctx, x, y - 13 + b, 10, 4, "#8aa8d8"); ell(ctx, x - 7, y - 13 + b, 4, 4, O); ell(ctx, x - 7, y - 13 + b, 3, 3, "#f0c080"); R(ctx, x - 11, y - 13 + b, 2, 2, O); R(ctx, x - 8, y - 15 + b, 1, 3, O); R(ctx, x - 5, y - 16 + b, 2, 5, "#a8683a"); R(ctx, x, y - 11 + b, 7, 2, "#c8dcf8"); }
      else if (world === 5 && i === 4) { const b = Math.sin(t * 2) * 1.5, q = (t * 0.7) % 1; cloud(ctx, x - 2, y - 24, 7, "#6a6480"); R(ctx, x - 14, y - 25 + b, 5, 8, O); ell(ctx, x, y - 17 + b, 14, 5, O); ell(ctx, x, y - 17 + b, 13, 4, "#6a6488"); R(ctx, x + 5, y - 19 + b, 5, 2, "#ffe14a"); R(ctx, x - 10, y - 15 + b, 18, 1, "#c83a4a"); ell(ctx, x - 2, y - 11 + q * 9, 2, 2, O); }
      else if (world === 5 && i === 5) { // 5-6: いりぐちの 前に メタルポポ
        const im = window.PopoChars.img("metalpopo", 0, true); ctx.drawImage(im, x + 9, y - 19, 24, 24);
      }
      else if (world === 7 && i === 0) { // 7-1: 小さな 火山が ドッカーン!
        const u = (t * 0.45) % 1, sh = u > 0.7 ? Math.floor(t * 20) % 2 : 0;
        for (let k = 0; k < 17; k++) { const w = 4 + k * 0.62; R(ctx, x - w - 1 + sh, y - 19 + k, w * 2 + 3, 1, O); R(ctx, x - w + sh, y - 19 + k, w * 2 + 1, 1, "#8a5a62"); R(ctx, x + w * 0.3 + sh, y - 19 + k, w * 0.7, 1, "#5e3a48"); }
        R(ctx, x - 4 + sh, y - 20, 9, 2, "#ffd040"); for (let k = 0; k < 9; k++) R(ctx, x - 1 + Math.sin(k) * 1.5 + sh, y - 18 + k, 3, 1, k % 3 ? "#ff6a20" : "#ffd040");
        if (u < 0.55) for (let k = 0; k < 5; k++) { const v = Math.min(1, u / 0.5), d = (k - 2) * 9; R(ctx, x + d * v - 2, y - 21 - Math.sin(v * 2.6) * 17 + v * v * 8, 4, 4, O); R(ctx, x + d * v - 1, y - 20 - Math.sin(v * 2.6) * 17 + v * v * 8, 2, 2, k % 2 ? "#ffd040" : "#ff7a20"); }
      }
      else if (world === 7 && i === 1) { // 7-2: ブシャー! お湯の 上に グミ
        const u = (t * 0.4) % 1, h = u < 0.35 ? 0 : u < 0.45 ? (u - 0.35) * 200 : u < 0.88 ? 20 + Math.sin(t * 9) : (1 - u) / 0.12 * 20;
        ell(ctx, x, y - 3, 8, 3, O); ell(ctx, x, y - 4, 7, 2, "#e8dcd0"); ell(ctx, x, y - 4, 4, 1, "#2a8aa8");
        if (h > 1) { R(ctx, x - 4, y - 4 - h, 9, h, "#4ac0d8"); R(ctx, x - 2, y - 4 - h, 4, h, "#b8f4f8"); for (let k = -1; k < 2; k++) ell(ctx, x + k * 5, y - 4 - h, 4, 3, "#ffffff"); }
        else for (let k = 0; k < 3; k++) ell(ctx, x - 4 + k * 4, y - 6 - ((t * 14 + k * 3) % 7), 1, 1, "#c8f8f8");
      }
      else if (world === 9 && i === 0) { // 9-1: ガシャンと しまる キバの 門
        const u = (t * 0.5) % 1, d = u < 0.7 ? 0 : u < 0.76 ? (u - 0.7) / 0.06 : u < 0.9 ? 1 : (1 - u) * 10; R(ctx, x - 15, y - 33, 31, 31, O); R(ctx, x - 14, y - 32, 29, 29, "#4a4456"); R(ctx, x - 14, y - 32, 4, 29, "#8a849a"); R(ctx, x - 9, y - 21, 19, 18, "#142204"); R(ctx, x - 5, y - 12, 11, 9, "#7ac808");
        for (const s of [-1, 1]) for (let q = 0; q < 6; q++) R(ctx, x + s * (3 + q), y - 26 - q * 0.6, 1, 3, "#c8ff1a"); for (let k = 0; k < 3; k++) for (let q = 0; q < 6; q++) { R(ctx, x - 9 + k * 6 + q * 0.5, y - 21 + q + d * 5, 6 - q, 1, "#e8e4f0"); R(ctx, x - 9 + k * 6 + q * 0.5, y - 4 - q - d * 4, 6 - q, 1, "#c8c4d4"); }
      }
      else if (world === 8 && i === 5) { // 8-6: クレインビル (てっぺんで 鉄球が ゆれる)
        R(ctx, x - 14, y - 50, 28, 48, O); R(ctx, x - 13, y - 49, 26, 46, "#3a3458"); R(ctx, x - 13, y - 49, 5, 46, "#5a5284"); for (let k = 0; k < 7; k++) for (let q = 0; q < 3; q++) R(ctx, x - 6 + q * 6, y - 45 + k * 5, 4, 3, (k + q + Math.floor(t * 1.5)) % 4 ? "#ffb04a" : "#241c38"); R(ctx, x - 6, y - 10, 12, 8, "#c8364a"); R(ctx, x - 1, y - 10, 2, 8, O);
        line(ctx, x - 6, y - 52, x + 14, y - 66, 5, O); line(ctx, x - 6, y - 52, x + 14, y - 66, 3, "#ffc82a"); const a = Math.sin(t * 2) * 4; line(ctx, x + 14, y - 65, x + 15 + a, y - 55, 1, "#c8ccd8"); ell(ctx, x + 15 + a, y - 52, 5, 5, O); ell(ctx, x + 15 + a, y - 52, 4, 4, "#3a3a50"); R(ctx, x + 12 + a, y - 53, 2, 2, "#ffffff"); R(ctx, x + 16 + a, y - 53, 2, 2, "#ffffff");
      }
      else if (world === 8 && i === 4) { // 8-5: クラッシュテスト こうじょう (プレス機が ガッシャン)
        const u = (t * 0.7) % 1, d = u < 0.1 ? u * 100 : u < 0.4 ? 10 : (1 - u) * 16; R(ctx, x - 19, y - 24, 38, 22, O); R(ctx, x - 18, y - 23, 36, 20, "#5a6484"); for (let k = 0; k < 4; k++) for (let q = 0; q < 7; q++) R(ctx, x - 18 + k * 9, y - 30 + q, q + 2, 1, q ? "#8a94b4" : O); R(ctx, x + 12, y - 40, 6, 17, O); R(ctx, x + 13, y - 39, 4, 16, "#c83a3a"); for (let k = 0; k < 3; k++) { const v = (t * 0.4 + k / 3) % 1; ctx.globalAlpha = 0.7 * (1 - v); ell(ctx, x + 15 + v * 8, y - 42 - v * 12, 2 + v * 3, 2 + v * 3, "#c8ccd8"); ctx.globalAlpha = 1; }
        R(ctx, x - 13, y - 21, 26, 18, "#1a1a2c"); R(ctx, x - 9, y - 8, 18, 5, "#e4e6f0"); R(ctx, x - 5, y - 11, 9, 3, "#5a5c74"); R(ctx, x - 1, y - 7, 3, 3, "#ffd21a"); R(ctx, x - 10, y - 21 + d * 0.6, 20, 4, "#c83a3a"); R(ctx, x - 10, y - 18 + d * 0.6, 20, 1, "#ffc82a");
      }
      else if (world === 8 && i === 3) { // 8-4: ポポの バスと 信号
        R(ctx, x - 19, y - 23, 30, 19, O); R(ctx, x - 18, y - 22, 28, 17, "#ff69b4"); R(ctx, x - 18, y - 22, 28, 2, "#ffc0dc"); R(ctx, x - 18, y - 11, 28, 2, "#ffffff"); for (let k = 0; k < 3; k++) { R(ctx, x - 16 + k * 9, y - 19, 7, 6, O); R(ctx, x - 15 + k * 9, y - 18, 5, 4, "#8ad8f0"); } for (const k of [-12, 4]) { ell(ctx, x + k, y - 4, 3, 3, O); ell(ctx, x + k, y - 4, 1, 1, "#c8ccd8"); }
        R(ctx, x + 14, y - 16, 2, 14, O); R(ctx, x + 11, y - 32, 8, 17, O); ["#ff4a4a", "#ffd23a", "#5aff8a"].forEach((c, k) => R(ctx, x + 13, y - 30 + k * 5, 4, 4, Math.floor(t) % 3 === k ? c : "#3a3450"));
      }
      else if (world === 8 && i === 2) { // 8-3: 屋上の 水タンクと ものほし
        for (const k of [-9, 6]) R(ctx, x + k, y - 14, 3, 12, O); R(ctx, x - 11, y - 28, 22, 15, O); R(ctx, x - 10, y - 27, 20, 13, "#9a6444"); for (let k = -7; k < 10; k += 5) R(ctx, x + k, y - 27, 1, 13, "#6a4030"); R(ctx, x - 10, y - 23, 20, 1, "#c8ccd8"); for (let q = 0; q < 7; q++) R(ctx, x - 12 + q * 2, y - 29 - q, 24 - q * 4, 1, q ? "#6a4858" : O);
        const u = t * 1.5 % 1; for (let k = 0; k < 4; k++) ell(ctx, x + 12 + k + u, y - 14 + ((k * 3 + t * 14) % 12), 2, 2, k % 2 ? "#6ac8f8" : "#c8f4ff");
      }
      else if (world === 8 && i === 1) { // 8-2: 地下鉄の 入口。中から ポポが のぞく
        const X = x - 7;
        R(ctx, X - 14, y - 26, 28, 24, O); R(ctx, X - 13, y - 25, 26, 22, "#8a86a8"); R(ctx, X - 10, y - 17, 20, 14, "#0e0a18"); for (let k = 0; k < 4; k++) R(ctx, X - 9 + k * 2, y - 6 - k * 3, 18 - k * 4, 2, "#5a5678"); R(ctx, X - 13, y - 25, 26, 7, "#3aa858"); R(ctx, X - 13, y - 25, 26, 1, "#8af0a0"); for (const k of [-8, -2, 4]) R(ctx, X + k, y - 23, 4, 3, "#ffffff");
        const on = Math.sin(t * 2) > -0.3; if (on) { R(ctx, X - 4, y - 14, 3, 4, "#ffe14a"); R(ctx, X + 2, y - 14, 3, 4, "#ffe14a"); } for (const k of [-15, 14]) { R(ctx, X + k, y - 32, 2, 30, O); ell(ctx, X + k + 0.5, y - 33, 3, 3, O); ell(ctx, X + k + 0.5, y - 33, 2, 2, on ? "#6aff8a" : "#2a7a3a"); }
      }
      else if (world === 8 && i === 0) { // 8-1: ループを 走る 車
        for (let k = 0; k < 44; k++) { const a = k / 44 * Math.PI * 2; ell(ctx, x + Math.sin(a) * 12, y - 17 + Math.cos(a) * 12, 3, 3, O); } for (let k = 0; k < 60; k++) { const a = k / 60 * Math.PI * 2; ell(ctx, x + Math.sin(a) * 12, y - 17 + Math.cos(a) * 12, 1, 1, "#ff5ab0"); R(ctx, x + Math.sin(a) * 10, y - 17 + Math.cos(a) * 10, 1, 1, "#8af4ff"); }
        const a = t * 3; ctx.save(); ctx.translate(Math.round(x + Math.sin(a) * 9), Math.round(y - 17 + Math.cos(a) * 9)); ctx.rotate(-a); ctx.scale(0.6, 0.6); ctx.imageSmoothingEnabled = false; ctx.drawImage(carImg(7), -15, -16); ctx.restore();
      }
      else if (world === 7 && i === 5) { // 7-6: トゲキングの しろ
        for (const [q, w, h] of [[-12, 7, 24], [6, 7, 24], [-7, 15, 17]]) { R(ctx, x + q - 1, y - h - 3, w + 2, h + 2, O); R(ctx, x + q, y - h - 2, w, h, "#5a4a78"); for (let k = 0; k < w; k += 4) { R(ctx, x + q + k, y - h - 6, 3, 4, O); R(ctx, x + q + k + 1, y - h - 5, 1, 3, "#f0ecf4"); } } ell(ctx, x, y - 6, 4, 6, "#1a0e16"); R(ctx, x - 10, y - 18, 2, 3, "#ffd23a"); R(ctx, x + 9, y - 18, 2, 3, "#ffd23a");
        R(ctx, x, y - 32, 1, 12, O); R(ctx, x + 1, y - 32, 7 + Math.round(Math.sin(t * 5)), 5, "#3a68d8");
      }
      else if (world === 7 && i === 4) { // 7-5: さかさまの ポポと 上下の やじるし
        const up = Math.floor(t * 0.8) % 2; ell(ctx, x, y - 3, 13, 4, O); ell(ctx, x, y - 4, 12, 3, "#8a7ab8"); R(ctx, x - 12, y - 39, 25, 5, O); R(ctx, x - 11, y - 38, 23, 3, "#8a7ab8"); for (const s of [-9, 7]) R(ctx, x + s, y - 34, 3, 30, "#5e5088");
        ctx.save(); ctx.translate(Math.round(x), up ? y - 14 - 20 : y - 5); if (up) ctx.scale(1, -1); ctx.drawImage(A.popoFrame("idle"), -10, up ? -19 : -19, 20, 20); ctx.restore();
      }
      else if (world === 7 && i === 3) { // 7-4: いかだの 上の アイスポポ
        const b = Math.sin(t * 2) * 1.5; ell(ctx, x, y - 3, 17, 5, O); ell(ctx, x, y - 3, 16, 4, "#e8481c"); ell(ctx, x - 3, y - 4, 9, 1, "#ffb03a"); R(ctx, x - 9, y - 9 + b, 19, 6, O); R(ctx, x - 8, y - 8 + b, 17, 3, "#a89cb0"); R(ctx, x - 8, y - 5 + b, 17, 1, "#4a4054");
        ctx.drawImage(A.popoFrame("idle", "ice", { 0: "#9ae4ff", 1: "#1c3a6e", 2: "#4aa8e8", 4: "#d8f8ff", 5: "#3a78c8" }), Math.round(x - 10), Math.round(y - 28 + b), 20, 20); const q = Math.floor(t * 4) % 4; R(ctx, x - 13 + q * 8, y - 26 + (q % 2) * 7, 2, 2, "#ffffff");
      }
      else if (world === 7 && i === 2) { // 7-3: こうざんの 入口と トロッコ
        for (let k = 0; k < 22; k++) { const w = Math.min(15, 6 + k); R(ctx, x - w - 1, y - 25 + k, w * 2 + 2, 1, O); R(ctx, x - w, y - 25 + k, w * 2, 1, k < 3 ? "#a88890" : "#7a5a62"); } ell(ctx, x, y - 11, 9, 9, "#1a0e16"); R(ctx, x - 9, y - 11, 19, 9, "#1a0e16"); for (const s of [-11, 9]) R(ctx, x + s, y - 17, 3, 15, "#a87848"); R(ctx, x - 12, y - 20, 25, 3, "#c89058"); R(ctx, x - 18, y - 3, 37, 2, "#c8d0de");
        const d = Math.sin(t * 1.6) * 9, j = Math.floor(t * 10) % 2; R(ctx, x + d - 7, y - 13 + j, 15, 8, O); R(ctx, x + d - 6, y - 12 + j, 13, 6, "#ff69b4"); R(ctx, x + d - 6, y - 12 + j, 13, 1, "#ffb0d8"); for (const s of [-4, 3]) { R(ctx, x + d + s - 1, y - 6, 4, 4, O); R(ctx, x + d + s, y - 5, 2, 2, "#e8ecf8"); }
      }
      else if (world === 6 && i === 0) { // 6-1: ツタに ぶらさがる ターザンポポ
        const a = Math.sin(t * 2.2) * 0.6, ex = x + Math.sin(a) * 24, ey = y - 34 + Math.cos(a) * 24;
        R(ctx, x - 10, y - 37, 21, 4, O); R(ctx, x - 9, y - 36, 19, 2, "#a87040"); ell(ctx, x - 7, y - 37, 6, 3, "#2e8a42"); ell(ctx, x + 7, y - 37, 6, 3, "#3a9a4a"); line(ctx, x, y - 34, ex, ey, 3, O); line(ctx, x, y - 34, ex, ey, 1, "#6ad860");
        ctx.drawImage(A.popoFrame("jump", "tarzan", { 0: "#f08a62", 2: "#b04e30" }, Math.cos(t * 2.2) < 0), Math.round(ex - 8), Math.round(ey - 5), 16, 16);
      }
      else if (world === 6 && i === 1) { // 6-2: 水から 顔を 出す はらぺこワニカー
        const q = Math.max(0, Math.sin(t * 2)), im = env.wani && env.wani(q > 0.5 ? 5 : 0);
        if (im) { ctx.save(); ctx.beginPath(); ctx.rect(x - 24, y - 50, 48, 47); ctx.clip(); ctx.drawImage(im, Math.round(x - 14), Math.round(y - 16 - q * 14)); ctx.restore(); }
        for (let k = -2; k < 3; k++) ell(ctx, x + k * 5, y - 3 + Math.sin(t * 5 + k), 4, 1, "#a8ecf4");
      }
      else if (world === 6 && i === 2) { // 6-3: いせきの 門で ズドン!
        const q = (t * 0.6) % 1, d = q < 0.25 ? 0 : q < 0.33 ? (q - 0.25) / 0.08 : q < 0.55 ? 1 : Math.max(0, 1 - (q - 0.55) / 0.4), im = window.PopoChars.img("zudon", q > 0.12 && q < 0.33 ? 1 : 0);
        for (const s of [-13, 9]) { R(ctx, x + s, y - 32, 5, 31, O); R(ctx, x + s + 1, y - 31, 3, 29, "#a8ac94"); } R(ctx, x - 15, y - 37, 31, 7, O); R(ctx, x - 14, y - 36, 29, 5, "#c8ccae"); R(ctx, x - 14, y - 36, 29, 1, "#4ec04a");
        ctx.drawImage(im, Math.round(x - 7), Math.round(y - 30 + d * 13), 16, 16);
      }
      else if (world === 6 && i === 3) { // 6-4: シュッシュッと はしる DJ
        const im = window.PopoChars.img("dj", 7 - Math.floor(t * 12) % 8, true), q = Math.floor(t * 5) % 2; R(ctx, x - 22, y - 5, 45, 3, O); for (let k = 0; k < 5; k++) R(ctx, x - 20 + k * 10, y - 3, 4, 3, "#8a5428");
        for (let k = 0; k < 3; k++) { const u = (t * 0.8 + k / 3) % 1; ctx.globalAlpha = 0.8 * (1 - u); ell(ctx, x + 6 - u * 24, y - 31 - u * 12, 3 + u * 4, 3 + u * 3, "#ffffff"); ctx.globalAlpha = 1; }
        ctx.drawImage(im, Math.round(x - 19), Math.round(y - 33 - q), 38, 31);
      }
      else if (world === 6 && i === 4) { // 6-5: 見はりの ライトと タンカー
        const a = Math.sin(t * 1.4) * 15; ctx.globalAlpha = 0.45; ctx.fillStyle = "#fff6a0"; ctx.beginPath(); ctx.moveTo(x - 17, y - 32); ctx.lineTo(x - 7 + a, y - 2); ctx.lineTo(x + 7 + a, y - 2); ctx.fill(); ctx.globalAlpha = 1;
        R(ctx, x - 20, y - 30, 3, 28, O); R(ctx, x - 16, y - 30, 3, 28, O); ell(ctx, x - 17, y - 33, 5, 4, O); ell(ctx, x - 17, y - 33, 4, 3, "#c8d0e0");
        ctx.drawImage(window.PopoChars.img("tanker", 0), Math.round(x - 11), Math.round(y - 25 + Math.floor(t * 6) % 2), 36, 25);
      }
      else if (world === 6 && i === 5) env.obake(x, y, t); // 6-6: おばけフラワー
      A.drawText(ctx, world + "-" + (i + 1), x, y + 6, "#ffffff", { align: "center", outline: O });
    }
    function label(s, x, y, c, align = "left") {
      ctx.font = FONT; ctx.textBaseline = "top"; ctx.textAlign = align; ctx.fillStyle = O;
      for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1], [1, 1]]) ctx.fillText(s, x + dx, y + dy);
      ctx.fillStyle = c; ctx.fillText(s, x, y); ctx.textAlign = "left";
    }

    function draw() {
      const t = st.t + 20;
      if (!ground) { ground = document.createElement("canvas"); ground.width = W; ground.height = H; PAINT[0](ground.getContext("2d")); props = PAINT[2](); }
      ctx.drawImage(ground, 0, 0);
      PAINT[1](t);
      for (const s of segs) drawRoad(s, t);
      if (TOWN && townOpen()) for (let k = 1; k < 7; k++) { const [x, y] = townPoint(k / 7); if (world === 5) cloud(ctx, x, y - 2 + Math.sin(t * 2 + k), 2.6); else { ell(ctx, x, y, 4, 2, O); ell(ctx, x, y, 3, 1, "#e8c890"); } } // 村への 雲の 道
      if (world !== 5) { ell(ctx, K.DOCK[0], K.DOCK[1] + 1, 7, 3, O); ell(ctx, K.DOCK[0], K.DOCK[1], 6, 2, "#ffffff"); }
      const all = [...props, ...N.map((n, i) => ({ y: n[1], f: () => drawNode(i, t) }))];
      all.sort((a, b) => a.y - b.y).forEach((p) => p.f(t));
      // ポポ
      let [px, py] = pos(st.at), frame = "idle", hop = Math.abs(Math.sin(t * 3)) * 2;
      const step = Math.floor(t * 8) % 2 ? 1 : 2;
      if (st.go) {
        const u = Math.min(1, st.go.t); [px, py] = point(st.go.seg, st.go.dir > 0 ? u : 1 - u); hop = 0;
        if (world === 6 && st.go.seg === -2) seaBoat(px - 4, py + 2);
        frame = world === 6 && st.go.seg === -2 ? "idle" : world === 5 ? "jump" : "walk_" + (st.go.dir > 0 ? "right" : "left") + step;
      } else if (st.walk) {
        const f = st.walk.to > st.walk.from; [px, py] = point(Math.min(st.walk.from, st.walk.to), f ? Math.max(0, st.walk.t) : 1 - st.walk.t); hop = 0;
        const a = pos(st.walk.from)[0], b = pos(st.walk.to)[0]; frame = "walk_" + (b >= a ? "right" : "left") + step;
      } else if (st.enterT >= 0) { frame = "jump"; hop = Math.sin(Math.min(1, st.enterT / 0.5) * Math.PI) * 14; }
      if (st.town) {
        const u = st.town === 1 ? Math.min(1, st.tt) : st.town === 3 ? 1 - Math.min(1, st.tt) : 1;
        [px, py] = townPoint(u); if (st.town !== 2) { hop = 0; frame = "walk_" + (st.town === 1 ? "left" : "right") + step; }
        if (st.enterTown) { frame = "jump"; hop = Math.sin(Math.min(1, st.enterTown / 0.5) * Math.PI) * 14; }
      }
      if (world === 7 && st.go && st.go.seg === LAST && window.PEEK_DRAGON) { // 7-6 の あとは 子どもドラゴンに のって ポポシティへ
        const u = Math.min(1, st.go.t), Y = py - 12 - u * 26 + Math.sin(t * 6) * 2; ctx.drawImage(A.popoFrame("idle", "normal", null), Math.round(px - 13), Math.round(Y - 27), 26, 26);
        ctx.save(); window.PEEK_DRAGON(px, Y, t * 14); ctx.restore();
      } else if (world === 8) { // ポポシティでは 車に のる
        const left = frame.includes("left") || (st.walk && pos(st.walk.to)[0] < pos(st.walk.from)[0]), fast = st.go || st.walk, X = Math.round(px), Y = Math.round(py - (st.enterT >= 0 ? hop : fast ? Math.floor(t * 20) % 2 : 0));
        ctx.drawImage(A.popoFrame("idle", "normal", null), X - 14 + (left ? 2 : -2), Y - 32, 28, 28);
        ctx.save(); ctx.translate(X, Y); if (left) ctx.scale(-1, 1); ctx.scale(1.2, 1.2); ctx.imageSmoothingEnabled = false; ctx.drawImage(carImg(2), -15, -14); ctx.restore();
        if (fast) for (let k = 0; k < 4; k++) R(ctx, X + (left ? 1 : -1) * (24 + ((t * 60 + k * 9) % 16)), Y - 12 + k * 3, 6, 1, "#ffffff");
      } else ctx.drawImage(A.popoFrame(frame, "normal", null), Math.round(px - 16), Math.round(py - 30 - hop), 32, 32);
      PAINT[3](t);
      if (st.msg > 0) { // まだ ない ステージ
        const s = "ここは まだ ひみつ だポ！"; ctx.font = FONT; const w = Math.ceil(ctx.measureText(s).width) + 14, x = Math.max(4, Math.min(W - w - 4, Math.round(px - w / 2))), y = Math.max(22, Math.round(py - 54));
        R(ctx, x - 1, y - 1, w + 2, 20, O); R(ctx, x, y, w, 18, "#ffffff"); R(ctx, px - 2, y + 18, 5, 2, "#ffffff"); R(ctx, px - 1, y + 20, 3, 2, "#ffffff"); ctx.fillStyle = O; ctx.textBaseline = "top"; ctx.fillText(s, x + 7, y + 3);
      }
      // 上と 下の 看板
      const cur = st.walk ? st.walk.to : st.at, still = !st.walk && !st.go && st.enterT < 0;
      if (world < 8) label(K.name, K.label[0], K.label[1], "#ffffff");
      R(ctx, 0, 0, W, 18, "rgba(26,16,48,0.85)"); A.drawText(ctx, "WORLD " + world, 8, 5, "#ffd23a", { outline: A.OUTLINE });
      ctx.font = FONT; ctx.textBaseline = "top"; ctx.fillStyle = "#ffffff"; ctx.fillText(K.name, 70, 3);
      R(ctx, 0, H - 20, W, 20, "rgba(26,16,48,0.85)");
      const s = st.town ? env.town : cur < 0 ? null : stages[cur];
      A.drawText(ctx, st.town ? s.title : cur < 0 ? "TO WORLD " + (world === 6 || world === 7 || world === 9 ? 2 : world - 1) : world + "-" + (cur + 1) + " " + (s ? s.title : "???"), 8, H - 14, "#ffffff", { outline: A.OUTLINE });
      ctx.font = FONT; ctx.textBaseline = "top"; ctx.fillStyle = "#ffd0e8"; ctx.fillText(cur < 0 ? K.back : s ? s.jp : HOLD, 150, H - 17);
      if (still && K.OUT && cur === LAST && passed(LAST)) label(K.next, W - 6, H - 52, "#ffe08a", "right");
      if (still && !st.town && townOpen() && cur === TOWN.from) label(env.town.hint, ...(TOWN.hint || [100, 186]), "#ffe08a");
      if (still && Math.floor(t * 2) % 2 === 0 && (cur < 0 || s)) A.drawText(ctx, st.town ? "A: ENTER" : cur < 0 ? "A: GO" : "A: START", W - 6, H - 14, "#ffd23a", { align: "right", outline: A.OUTLINE });
      const white = st.enterTown ? st.enterTown / 0.6 : st.enterT >= 0 ? st.enterT / 0.7 : st.go && !(st.go.seg === -2 && st.go.dir > 0) ? (st.go.t - 0.6) / 0.5 : st.go ? 1 - st.go.t * 3 : 0;
      if (white > 0) R(ctx, 0, 0, W, H, `rgba(255,255,255,${Math.min(1, white)})`);
    }
    return { open, update, draw, clear, advance, LAST, get isOpen() { return isOpen; } };
  }
  window.PopoWorldMaps2 = { create };
})();
