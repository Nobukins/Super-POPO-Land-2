// ワールドマップ (ワールド 1: ポポのはらっぱ)
// 草原に ツツジのしげみが あちこちにあって、ポポベリーが なっている。
// ステージは道でつながった点。← → で歩いて、A (ジャンプ) か START でステージに入る。
// クリアすると次の道がひらけて、ポポが次の点まで歩いていく。
// 使い方 (game.js から): const map = PopoWorldMap.create({ ctx, W, H, A, Input, Snd, berry, stages })
//   map.open(at, revealTo)  … マップを開く。revealTo があれば、そこまでの道をひらく演出をする
//   map.update(dt, tap)     … 入るステージが決まったら、その番号を返す (ポポむらは -2、それ以外は -1)
//   map.draw()
(() => {
  "use strict";

  const JP_FONT = '12px "DotGothic16", "Hiragino Kaku Gothic ProN", "Hiragino Sans", "Noto Sans JP", "Meiryo", "IPAGothic", sans-serif';
  const SAVE_KEY = "popo2.unlocked";
  const POND_KEY = "popo2.pond";   // ひみつの池: 1 = 見つけた、2 = クリアした
  const BRIDGE_SEG = 2;            // 1-3 → 1-4 の道 (みずうみの 橋)

  // 点の位置 (画面の座標)。道は となりの点どうしを、少し曲がった線でつなぐ
  const NODES = [
    { x: 92, y: 160, bend: -16 },
    { x: 134, y: 114, bend: 18 },
    { x: 176, y: 158, bend: 10 },   // 1-3 → 1-4 は みずうみの橋をわたる
    { x: 258, y: 158, bend: -12 },
    { x: 292, y: 104, bend: -16 },  // 1-5 グミキングは 一だん高い台地の上
  ];
  // ポポみなと (1-5 の おく。ワールド 1 を クリアするまでは てきに せんりょう されている)
  const PORT = { x: 344, y: 76 };
  const PORT_I = NODES.length;     // みなとの 点の番号

  // 地面 (だ円をかさねた形)。下にがけ (茶色) が見える
  const LAND = [[70, 140, 64, 56], [150, 140, 76, 62], [236, 156, 82, 46], [206, 112, 58, 38], [300, 146, 62, 44]];
  const PLATEAU = [[322, 92, 56, 36], [290, 110, 32, 22], [350, 74, 28, 22]]; // 一だん高い台地
  const LAKE = { x: 216, y: 166, rx: 24, ry: 11 };
  const ISLE = { x: 362, y: 34, rx: 20, ry: 10 }; // メカこうじょうのある はなれ島
  const VILLAGE = { x: 42, y: 140 };               // ポポむら (ここから出発)
  const VNODE = { x: 58, y: 150 };                 // ポポむらの入口 (点の番号は -1)
  const BOAT = { x: 368, y: 156 };                 // ポポビーチへの ふね (1-5 を クリアすると 来る)

  // ツツジのしげみ (x, y, 大きさ, ポポベリーの数)。少なめ
  const BUSHES = [[118, 86, 10, 1], [198, 92, 9, 1], [148, 190, 10, 2], [232, 128, 8, 0], [334, 116, 9, 1], [92, 192, 8, 1]];

  // ポポむらの家 (x, y, 色)
  const HOUSES = [[26, 118, "#7ac8ff"], [56, 110, "#9a9aaa"], [20, 150, "#a8e070"], [62, 146, "#7ac8ff"]]; // 村の家 (住んでいるポポの色)

  function hash(a, b) {
    let h = (a * 374761393 + b * 668265263) | 0;
    h = (h ^ (h >>> 13)) * 1274126177;
    return ((h ^ (h >>> 16)) >>> 0) % 1000 / 1000;
  }

  function create(env) {
    const { ctx, W, H, A, Input, Snd, berry, stages } = env;
    let unlocked = 0;
    try { unlocked = Math.min(stages.length - 1, Number(localStorage.getItem(SAVE_KEY)) || 0); } catch (e) { /* storage unavailable */ }

    const st = {
      at: 0,          // ポポがいる点
      walk: null,     // { from, to, t } 歩いている途中
      reveal: null,   // { seg, t } 道がひらいていく途中 (seg 番目の道)
      t: 0,
      enterT: -1,     // ステージに入る演出
    };
    let ground = null; // 草原の絵 (1 回だけ描いて使い回す)
    let pond = 0;
    try { pond = Number(localStorage.getItem(POND_KEY)) || 0; } catch (e) { /* storage unavailable */ }
    function savePond(v) {
      pond = Math.max(pond, v);
      try { localStorage.setItem(POND_KEY, String(pond)); } catch (e) { /* storage unavailable */ }
    }

    // 道の線の上の点 (seg 番目の道、0..1)
    function pathPoint(seg, u) {
      if (seg < 0) { // ポポむら → 1-1 はまっすぐ
        const b = NODES[0];
        return { x: VNODE.x + (b.x - VNODE.x) * u, y: VNODE.y + (b.y - VNODE.y) * u };
      }
      const a = NODES[seg], b = seg + 1 === PORT_I ? PORT : NODES[seg + 1];
      const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2 + a.bend;
      const x = (1 - u) * (1 - u) * a.x + 2 * (1 - u) * u * mx + u * u * b.x;
      const y = (1 - u) * (1 - u) * a.y + 2 * (1 - u) * u * my + u * u * b.y;
      return { x, y };
    }

    function save() {
      try { localStorage.setItem(SAVE_KEY, String(unlocked)); } catch (e) { /* storage unavailable */ }
    }

    function open(at, revealTo /* , byBoat */) {
      st.at = at;
      st.walk = null;
      st.reveal = null;
      st.t = 0;
      st.enterT = -1;
      st.dive = null;
      st.sail = null;
      if (revealTo !== undefined && revealTo < stages.length && revealTo > unlocked) {
        unlocked = revealTo;
        save();
        st.reveal = { seg: revealTo - 1, t: 0 };
      }
      Snd.playMusic("map");
    }

    // いま 歩いている ところ (u = 道の上の位置)
    function walkPoint() {
      const seg = Math.min(st.walk.from, st.walk.to);
      const u = st.walk.to > st.walk.from ? st.walk.t : 1 - st.walk.t;
      return { seg, p: pathPoint(seg, u) };
    }
    function onBridge() {
      if (!st.walk) return false;
      const w = walkPoint();
      return w.seg === BRIDGE_SEG && inLake(w.p.x, w.p.y, 0);
    }
    // 池に とびこむ (ひみつの池へ)
    function startDive() {
      const w = walkPoint();
      st.dive = { t: 0, x: w.p.x, y: w.p.y };
      st.walk = null;
      savePond(1);
      Snd.stopMusic();
      Snd.play("jump");
    }

    const w2 = () => !!(env.world2Open && env.world2Open());
    function update(dt, tap) {
      st.t += dt;
      if (st.sail) { // ふねで ポポビーチへ
        st.sail.t += dt;
        return st.sail.t > 1.6 ? -4 : -1;
      }
      if (st.dive) {
        st.dive.t += dt;
        if (st.dive.t > 0.45 && !st.dive.splash) { st.dive.splash = true; Snd.play("splash"); }
        return st.dive.t > 1.5 ? -3 : -1;
      }
      if (st.enterT >= 0) {
        st.enterT += dt;
        return st.enterT > 0.7 ? (st.at < 0 ? -2 : st.at === PORT_I ? -5 : st.at) : -1;
      }
      if (st.reveal) {
        st.reveal.t += dt;
        if (st.reveal.t > 1.0) {
          // ひらいたら、次の点まで自動で歩く
          const to = st.reveal.seg + 1;
          st.reveal = null;
          if (st.at === to - 1) st.walk = { from: st.at, to, t: 0 };
        }
        return -1;
      }
      if (st.walk) {
        // 橋の上は ゆっくり (ぎし ぎし)。↓ で 池に とびこめる
        const bridge = onBridge();
        if (bridge && (Input.pressed("down") || st.walk.dive && st.walk.t >= 0.5)) { startDive(); return -1; }
        st.walk.t += dt / (bridge ? 1.6 : 0.55);
        if (st.walk.t >= 1) {
          st.at = st.walk.to;
          st.walk = null;
          Snd.play("select");
        }
        return -1;
      }
      if (Input.pressed("up") && st.at === PORT_I - 1 && w2()) { // 1-5 から ↑ で みなとへ
        st.walk = { from: st.at, to: PORT_I, t: 0 };
      } else if ((Input.pressed("right") || Input.pressed("up")) && st.at < unlocked) {
        st.walk = { from: st.at, to: st.at + 1, t: 0 };
      } else if (Input.pressed("right") && st.at === stages.length - 1 && w2()) {
        st.sail = { t: 0 };
        Snd.play("ufo");
      } else if (Input.pressed("down") && pond > 0 && (st.at === BRIDGE_SEG || st.at === BRIDGE_SEG + 1) && unlocked > BRIDGE_SEG) {
        // 一度 見つけたら、1-3 か 1-4 で ↓ を押すと 橋まで 歩いて とびこむ
        st.walk = { from: st.at, to: st.at === BRIDGE_SEG ? BRIDGE_SEG + 1 : BRIDGE_SEG, t: 0, dive: true };
      } else if ((Input.pressed("left") || Input.pressed("down")) && st.at > -1) {
        st.walk = { from: st.at, to: st.at - 1, t: 0 };
      } else if (st.t > 0.3 && (Input.pressed("jump") || Input.pressed("start") || tap)) {
        st.enterT = 0;
        Snd.stopMusic();
        Snd.play("appear");
      }
      return -1;
    }

    // ---------------------------------------------------------------- 絵
    function flower(g, x, y, petal) {
      g.fillStyle = petal;
      g.fillRect(x - 1, y, 3, 1);
      g.fillRect(x, y - 1, 1, 3);
      g.fillStyle = "#fff6a0";
      g.fillRect(x, y, 1, 1);
    }

    function azalea(x, y, petal, dark) {
      ctx.fillStyle = dark;
      ctx.fillRect(x - 2, y - 1, 5, 4);
      ctx.fillRect(x - 1, y - 2, 3, 5);
      ctx.fillStyle = petal;
      ctx.fillRect(x - 2, y - 1, 4, 3);
      ctx.fillRect(x - 1, y - 2, 3, 4);
      ctx.fillStyle = "#ffe0f0";
      ctx.fillRect(x - 1, y - 1, 1, 1);
      ctx.fillStyle = "#fff06a";
      ctx.fillRect(x, y, 1, 1);
    }

    function blobs(g, list, dy, grow, color) {
      g.fillStyle = color;
      for (const [x, y, rx, ry] of list) { g.beginPath(); g.ellipse(x, y + dy, rx + grow, ry + grow, 0, 0, Math.PI * 2); g.fill(); }
    }
    // がけのある 台地: 下にがけ (茶色)、上に草
    function landLayer(g, list, cliff) {
      blobs(g, list, cliff, 1, "#3a2410");
      blobs(g, list, cliff, 0, "#8a5a2a");
      for (let k = 2; k < cliff; k += 3) blobs(g, list, k, 0, k % 2 ? "#7a4a22" : "#9a6a34"); // がけのしま
      blobs(g, list, 0, 1, "#2e7a2a");
      blobs(g, list, 0, 0, "#74c850");
    }

    function popoHouse(g, x, y, col) {
      // ポポの形の家: まるい屋根に アンテナ 2 本、大きな 丸まど
      g.fillStyle = "#1a1030";
      g.fillRect(x - 4, y - 16, 1, 4); g.fillRect(x + 3, y - 16, 1, 4);
      g.fillStyle = "#9a5ac8";
      g.fillRect(x - 5, y - 18, 3, 3); g.fillRect(x + 2, y - 18, 3, 3);
      g.fillStyle = "#1a1030";
      g.beginPath(); g.ellipse(x, y, 10, 13, 0, Math.PI, 0); g.fill();
      g.fillRect(x - 10, y - 1, 21, 2);
      g.fillStyle = col;
      g.beginPath(); g.ellipse(x, y, 9, 12, 0, Math.PI, 0); g.fill();
      g.fillStyle = "rgba(255,255,255,0.5)";
      g.fillRect(x - 6, y - 9, 2, 3);
      // 丸い まど (十字の さん)
      g.fillStyle = "#1a1030"; g.beginPath(); g.arc(x, y - 6, 3.5, 0, Math.PI * 2); g.fill();
      g.fillStyle = "#8ad0ff"; g.beginPath(); g.arc(x, y - 6, 2.5, 0, Math.PI * 2); g.fill();
      g.fillStyle = "#a86a38"; g.fillRect(x - 2, y - 6, 5, 1); g.fillRect(x, y - 8, 1, 5);
      // とびら
      g.fillStyle = "#5a3418"; g.fillRect(x - 2, y - 3, 4, 3);
    }

    function buildGround() {
      const c = document.createElement("canvas");
      c.width = W; c.height = H;
      const g = c.getContext("2d");
      // 海
      g.fillStyle = "#3a86d0";
      g.fillRect(0, 0, W, H);
      for (let i = 0; i < 90; i++) {
        const x = Math.floor(hash(i, 3) * W), y = Math.floor(hash(i, 4) * H);
        g.fillStyle = i % 2 ? "#5aa6e8" : "#2a70b8";
        g.fillRect(x, y, 4, 1);
      }
      // はなれ島とメカこうじょう
      landLayer(g, [[ISLE.x, ISLE.y, ISLE.rx, ISLE.ry]], 5);
      g.fillStyle = "#4a4a5a";
      g.fillRect(ISLE.x - 12, ISLE.y - 14, 26, 14);
      g.fillRect(ISLE.x - 9, ISLE.y - 22, 5, 9);
      g.fillRect(ISLE.x + 2, ISLE.y - 19, 5, 6);
      g.fillStyle = "#ffd23a";
      for (let i = 0; i < 3; i++) g.fillRect(ISLE.x - 9 + i * 8, ISLE.y - 9, 4, 3);
      // 大きな草原 (がけつき)
      landLayer(g, LAND, 8);
      // 草のつぶつぶと 小さい花 (草の上だけ)
      const img = g.getImageData(0, 0, W, H).data;
      const isGrass = (x, y) => { const k = (y * W + x) * 4; return img[k] === 0x74 && img[k + 1] === 0xc8 && img[k + 2] === 0x50; };
      for (let i = 0; i < 700; i++) {
        const x = Math.floor(hash(i, 1) * W), y = Math.floor(hash(i, 2) * H);
        if (!isGrass(x, y) || !isGrass(x, Math.min(H - 1, y + 2))) continue;
        if (i % 11 === 0) { flower(g, x, y, i % 2 ? "#ffffff" : "#ffd0e8"); continue; }
        g.fillStyle = i % 3 ? "#5aac3e" : "#a0e078";
        g.fillRect(x, y, 1, 2);
      }
      // みずうみ
      g.fillStyle = "#2e7a2a";
      g.beginPath(); g.ellipse(LAKE.x, LAKE.y, LAKE.rx + 2, LAKE.ry + 2, 0, 0, Math.PI * 2); g.fill();
      g.fillStyle = "#8a5a2a";
      g.beginPath(); g.ellipse(LAKE.x, LAKE.y, LAKE.rx + 1, LAKE.ry + 1, 0, 0, Math.PI * 2); g.fill();
      g.fillStyle = "#3a96e0";
      g.beginPath(); g.ellipse(LAKE.x, LAKE.y + 1, LAKE.rx, LAKE.ry, 0, 0, Math.PI * 2); g.fill();
      g.fillStyle = "#8ad0ff";
      g.fillRect(LAKE.x - 14, LAKE.y - 2, 5, 1); g.fillRect(LAKE.x + 8, LAKE.y + 4, 6, 1);
      // 一だん高い台地 (がけつき)
      landLayer(g, PLATEAU, 10);
      for (let i = 0; i < 120; i++) {
        const x = Math.floor(hash(i, 11) * W), y = Math.floor(hash(i, 12) * H);
        const k = (y * W + x) * 4;
        const d = g.getImageData(x, y, 1, 1).data;
        if (d[0] === 0x74 && d[1] === 0xc8 && d[2] === 0x50 && x > 250) { g.fillStyle = i % 3 ? "#5aac3e" : "#a0e078"; g.fillRect(x, y, 1, 2); }
      }
      // ポポむら: 広場と家
      g.fillStyle = "#e0c888";
      g.beginPath(); g.ellipse(VILLAGE.x, VILLAGE.y, 30, 22, 0, 0, Math.PI * 2); g.fill();
      g.fillStyle = "#c8a868";
      for (let i = 0; i < 30; i++) g.fillRect(Math.floor(VILLAGE.x - 24 + hash(i, 21) * 48), Math.floor(VILLAGE.y - 16 + hash(i, 22) * 32), 2, 1);
      // 村から 1-1 への道
      for (let u = 0; u <= 1; u += 0.12) {
        const x = VILLAGE.x + 22 + (NODES[0].x - VILLAGE.x - 22) * u, y = VILLAGE.y + 8 + (NODES[0].y - VILLAGE.y - 8) * u;
        g.fillStyle = "#8a6a3a"; g.fillRect(Math.round(x) - 2, Math.round(y) - 1, 5, 4);
        g.fillStyle = "#f0d890"; g.fillRect(Math.round(x) - 1, Math.round(y) - 1, 3, 3);
      }
      [...HOUSES].sort((a, b) => a[1] - b[1]).forEach(([x, y, col]) => popoHouse(g, x, y, col));
      return c;
    }

    function bush(x, y, r, berries, t) {
      // ツツジ: こい緑のこんもりしたしげみに、ピンクと赤むらさきの花
      const blobs = [[0, 0, 1], [-0.7, 0.25, 0.7], [0.7, 0.25, 0.7], [-0.35, -0.45, 0.65], [0.4, -0.4, 0.6]];
      ctx.fillStyle = "#1e5a2a";
      for (const [ox, oy, k] of blobs) { ctx.beginPath(); ctx.arc(x + ox * r, y + oy * r, r * k + 1.5, 0, Math.PI * 2); ctx.fill(); }
      ctx.fillStyle = "#2e7a36";
      for (const [ox, oy, k] of blobs) { ctx.beginPath(); ctx.arc(x + ox * r, y + oy * r, r * k, 0, Math.PI * 2); ctx.fill(); }
      ctx.fillStyle = "#3e9244";
      for (const [ox, oy, k] of blobs) { ctx.beginPath(); ctx.arc(x + ox * r - 1, y + oy * r - 1, r * k * 0.55, 0, Math.PI * 2); ctx.fill(); }
      // ツツジの花: 大きめのピンクの花がたくさん
      const n = Math.round(r * 1.1);
      for (let i = 0; i < n; i++) {
        const a = hash(x + i, y) * Math.PI * 2, d = Math.sqrt(hash(y, x + i)) * r * 0.9;
        const fx = Math.round(x + Math.cos(a) * d), fy = Math.round(y + Math.sin(a) * d * 0.8);
        azalea(fx, fy, i % 3 === 0 ? "#e0509a" : "#ff86c8", i % 3 === 0 ? "#a02a6a" : "#e0509a");
      }
      // ポポベリー (ゆらゆら)
      for (let i = 0; i < berries; i++) {
        const bx = x - 7 + i * 10 - (berries - 1) * 3, by = y - r * 0.2 + Math.sin(t * 2 + x + i) * 1;
        ctx.drawImage(berry, Math.round(bx), Math.round(by), 12, 12);
      }
    }

    function inLake(x, y, m = 3) {
      const dx = (x - LAKE.x) / (LAKE.rx + m), dy = (y - LAKE.y) / (LAKE.ry + m);
      return dx * dx + dy * dy < 1;
    }

    // ポポビーチへの ふね (ほの ついた 小さい ふね)。ゆらゆら
    function drawBoat() {
      const sx = st.sail ? Math.max(0, st.sail.t - 0.5) * 60 : 0;
      const x = Math.round(BOAT.x + sx), y = Math.round(BOAT.y + Math.sin(st.t * 3) * 1);
      ctx.fillStyle = "#1a1030";
      ctx.beginPath(); ctx.moveTo(x - 12, y - 3); ctx.lineTo(x + 12, y - 3); ctx.lineTo(x + 8, y + 3); ctx.lineTo(x - 8, y + 3); ctx.fill();
      ctx.fillStyle = "#ffffff"; ctx.fillRect(x - 10, y - 2, 20, 2);
      ctx.fillStyle = "#ff5a8a"; ctx.fillRect(x - 8, y, 16, 2);
      ctx.fillStyle = "#3a2410"; ctx.fillRect(x - 1, y - 17, 2, 14);
      ctx.fillStyle = "#1a1030"; ctx.beginPath(); ctx.moveTo(x + 1, y - 17); ctx.lineTo(x + 10, y - 6); ctx.lineTo(x + 1, y - 6); ctx.fill();
      ctx.fillStyle = "#fff6e0"; ctx.beginPath(); ctx.moveTo(x + 2, y - 14); ctx.lineTo(x + 8, y - 7); ctx.lineTo(x + 2, y - 7); ctx.fill();
      ctx.fillStyle = "rgba(255,255,255,0.6)"; ctx.fillRect(x - 15, y + 4, 4, 1); ctx.fillRect(x + 11, y + 4, 4, 1);
    }

    function drawPath(seg, upto) {
      for (let u = 0; u <= upto; u += 0.07) {
        const p = pathPoint(seg, u);
        if (inLake(p.x, p.y)) { // 木の橋
          ctx.fillStyle = "#5a3418";
          ctx.fillRect(Math.round(p.x) - 2, Math.round(p.y) - 5, 5, 11);
          ctx.fillStyle = "#c88a4a";
          ctx.fillRect(Math.round(p.x) - 1, Math.round(p.y) - 4, 3, 9);
          continue;
        }
        ctx.fillStyle = "#8a6a3a";
        ctx.fillRect(Math.round(p.x) - 2, Math.round(p.y) - 1, 5, 4);
        ctx.fillStyle = "#f0d890";
        ctx.fillRect(Math.round(p.x) - 1, Math.round(p.y) - 1, 3, 3);
      }
    }

    // ステージの目じるし: 1 目で どんなステージか わかる 小さい たてもの・地形
    const LANDMARKS = ["hill", "pochi", "kabe", "uforide", "gumiking"];

    // まだ 行けない ステージは 灰色にする
    function shade(col, locked) {
      if (!locked) return col;
      const n = parseInt(col.slice(1), 16);
      const l = Math.round(((n >> 16) * 0.3 + ((n >> 8) & 255) * 0.55 + (n & 255) * 0.15) * 0.7 + 40);
      const h = Math.min(255, l).toString(16).padStart(2, "0");
      return "#" + h + h + h;
    }

    function landmark(kind, x, y, locked, t) {
      const k = (c) => shade(c, locked);
      const O = "#1a1030";
      const ell = (cx, cy, rx, ry, col, a0 = 0, a1 = Math.PI * 2) => { ctx.fillStyle = col; ctx.beginPath(); ctx.ellipse(cx, cy, rx, ry, 0, a0, a1); ctx.fill(); };
      const rect = (rx, ry, w, h, col) => { ctx.fillStyle = col; ctx.fillRect(Math.round(rx), Math.round(ry), w, h); };
      switch (kind) {
        case "hill": { // ポポの丘: まるい丘 (てっぺんが 少し とがる) と お花
          ell(x, y + 2, 17, 17, O, Math.PI, 0);
          ell(x, y + 2, 16, 16, k("#5ad04a"), Math.PI, 0);
          ctx.fillStyle = O; ctx.beginPath(); ctx.moveTo(x - 5, y - 12); ctx.lineTo(x, y - 18); ctx.lineTo(x + 5, y - 12); ctx.fill();
          ctx.fillStyle = k("#5ad04a"); ctx.beginPath(); ctx.moveTo(x - 4, y - 12); ctx.lineTo(x, y - 17); ctx.lineTo(x + 4, y - 12); ctx.fill();
          ell(x - 6, y - 6, 5, 3, k("#a6f07a"));
          for (const [dx, dy, c] of [[-9, -2, "#ff8ac0"], [7, -5, "#ffffff"], [2, -1, "#ffd23a"]]) rect(x + dx, y + dy, 2, 2, k(c));
          break;
        }
        case "cave": { // クリスタル洞窟: 岩山に まっくらな ほらあな、上に 水色の クリスタル
          ell(x, y + 2, 17, 19, O, Math.PI, 0);
          ell(x, y + 2, 16, 18, k("#6a6a8a"), Math.PI, 0);
          ell(x - 5, y - 8, 7, 6, k("#8a8ab0"));
          ell(x, y + 2, 7, 10, O, Math.PI, 0);
          rect(x - 7, y + 1, 14, 1, O);
          const glow = !locked && Math.floor(t * 3) % 2;
          for (const [dx, h] of [[4, 9], [8, 6], [-1, 5]]) {
            rect(x + dx - 1, y - 14 - h + 4, 3, h, O);
            rect(x + dx, y - 13 - h + 4, 1, h - 1, k(glow ? "#c0f8ff" : "#6ad8f0"));
          }
          break;
        }
        case "kabe": { // かべキックの とう: せまい すきまの 2 本の 高い とう と、ジグザグの 足あと
          for (const dx of [-10, 6]) {
            rect(x + dx - 1, y - 27, 7, 28, O);
            rect(x + dx, y - 26, 5, 26, k("#b8b0a0"));
            rect(x + dx, y - 26, 5, 2, k("#e8e0d0"));
            for (let r = 0; r < 4; r++) rect(x + dx + (r % 2 ? 0 : 2), y - 21 + r * 6, 3, 1, k("#7a7262"));
            rect(x + dx + 4, y - 24, 1, 24, k("#8a8270"));
          }
          // 旗 (てっぺん)
          rect(x + 8, y - 34, 1, 8, O);
          rect(x + 9, y - 34, 5, 3, k("#ff4a78"));
          // ジグザグに けって のぼる 点
          const hop = locked ? 0 : Math.floor(t * 4) % 5;
          [[-3, -2], [3, -8], [-3, -14], [3, -20], [-1, -26]].forEach(([dx, dy], i) => {
            rect(x + dx, y + dy, 2, 2, i === hop && !locked ? "#ffffff" : k("#ffd23a"));
          });
          break;
        }
        case "uforide": { // ポポUFO そらの たび: くもの 上に うかぶ 小さい UFO と、星の弾
          ell(x - 4, y - 2, 10, 5, O); ell(x + 6, y - 3, 9, 5, O);
          ell(x - 4, y - 2, 9, 4, k("#ffffff")); ell(x + 6, y - 3, 8, 4, k("#ffffff"));
          rect(x - 12, y - 1, 26, 3, k("#d8e8ff"));
          const bob = locked ? 0 : Math.round(Math.sin(t * 3) * 1.5);
          const uy = y - 18 + bob;
          ell(x, uy - 3, 5, 5, O, Math.PI, 0); ell(x, uy - 3, 4, 4, k("#b8f0ff"), Math.PI, 0);
          ell(x, uy, 11, 4, O); ell(x, uy, 10, 3, k("#a8b0c8"));
          rect(x - 8, uy - 1, 16, 1, k("#e8ecf8"));
          for (let q = 0; q < 3; q++) rect(x - 6 + q * 5, uy + 1, 2, 1, k((Math.floor(t * 4) + q) % 3 ? "#ff69b4" : "#ffe878"));
          if (!locked) {
            const sx = x + 13 + Math.floor((t * 20) % 8);
            rect(sx, uy - 1, 4, 2, "#ffe878");
          }
          break;
        }
        case "gumiking": { // グミキング: くぼ地に すわる 大きな グミと 金の かんむり
          ell(x, y + 1, 16, 5, O); ell(x, y + 1, 15, 4, k("#8a6a3a"));
          const sq = locked ? 0 : (Math.floor(t * 2) % 2);
          ell(x, y - 7 + sq, 11, 10 - sq, O, Math.PI, 0); rect(x - 11, y - 7 + sq, 22, 7 - sq, O);
          ell(x, y - 7 + sq, 10, 9 - sq, k("#3ac86a"), Math.PI, 0); rect(x - 10, y - 7 + sq, 20, 6 - sq, k("#3ac86a"));
          ell(x - 4, y - 11 + sq, 3, 2, k("#c0ffc8"));
          rect(x - 5, y - 8 + sq, 3, 3, "#ffffff"); rect(x + 2, y - 8 + sq, 3, 3, "#ffffff");
          rect(x - 4, y - 7 + sq, 1, 2, O); rect(x + 3, y - 7 + sq, 1, 2, O);
          // かんむり
          const cy = y - 21 + sq;
          rect(x - 7, cy + 3, 14, 5, O); rect(x - 6, cy + 4, 12, 3, k("#ffd23a"));
          for (const dx of [-7, -1, 5]) { rect(x + dx, cy, 3, 4, O); rect(x + dx + 1, cy + 1, 1, 3, k("#ffd23a")); }
          rect(x - 1, cy + 5, 2, 1, k("#ff4a6a"));
          break;
        }
        case "pochi": { // ポチッと はしれ!: 大きな 赤い スイッチと、点線の 橋
          for (let q = 0; q < 3; q++) {
            const on = !locked && Math.floor(t * 1.2) % 2 === 1;
            ctx.strokeStyle = k(on ? "#3ab8ff" : "#ffffff"); ctx.lineWidth = 1;
            if (on) { rect(x + 6 + q * 5, y - 5, 5, 4, k("#3ab8ff")); rect(x + 6 + q * 5, y - 5, 5, 1, k("#b8ecff")); }
            else { ctx.setLineDash([1, 1]); ctx.strokeRect(x + 6.5 + q * 5, y - 4.5, 4, 3); ctx.setLineDash([]); }
          }
          const down = !locked && Math.floor(t * 1.2) % 2 === 1;
          rect(x - 13, y - 4, 18, 4, O); rect(x - 12, y - 3, 16, 3, k("#9a98a8"));
          if (down) { rect(x - 10, y - 7, 12, 3, O); rect(x - 9, y - 6, 10, 2, k("#ff4a78")); }
          else {
            ell(x - 4, y - 8, 8, 6, O, Math.PI, 0); rect(x - 12, y - 8, 16, 4, O);
            ell(x - 4, y - 8, 7, 5, k("#ff4a78"), Math.PI, 0); rect(x - 11, y - 8, 14, 3, k("#ff4a78"));
            rect(x - 8, y - 11, 3, 2, k("#ffffff"));
          }
          break;
        }
        case "cloud": { // くものうえ: ふわふわ うかぶ くも (地面に かげ)
          const b = locked ? 0 : Math.round(Math.sin(t * 2) * 1.5);
          ell(x, y + 1, 12, 3, "rgba(26,16,48,0.25)");
          const cy = y - 12 + b;
          for (const [dx, dy, r] of [[-9, 2, 7], [0, -2, 9], [9, 2, 7]]) ell(x + dx, cy + dy, r + 1, r * 0.75 + 1, O);
          for (const [dx, dy, r] of [[-9, 2, 7], [0, -2, 9], [9, 2, 7]]) ell(x + dx, cy + dy, r, r * 0.75, k("#ffffff"));
          ell(x, cy + 5, 15, 2, k("#c8e0ff"));
          rect(x - 4, cy - 6, 3, 2, k("#ffffff"));
          break;
        }
        case "swamp": { // 毒沼: むらさきの ぬまに ぶくぶく あわ、かれた木
          ell(x, y, 16, 7, O);
          ell(x, y, 15, 6, k("#5a8a3a"));
          ell(x, y + 1, 12, 4, k("#8a4ab8"));
          // かれた木
          rect(x + 9, y - 16, 2, 15, k("#5a4a3a")); rect(x + 10, y - 12, 4, 1, k("#5a4a3a")); rect(x + 6, y - 14, 3, 1, k("#5a4a3a"));
          rect(x + 13, y - 14, 1, 2, k("#5a4a3a"));
          if (!locked) for (let q = 0; q < 3; q++) {
            const u = (t * 0.7 + q / 3) % 1;
            ctx.globalAlpha = 1 - u;
            ell(x - 6 + q * 5, y - u * 14, 1.5 + u * 1.5, 1.5 + u * 1.5, "#c88aff");
            ctx.globalAlpha = 1;
          }
          break;
        }
        case "castle": { // 溶岩城: 黒い お城と 赤い はた、下は ようがん
          ell(x, y + 1, 16, 5, k("#ff6a1a"));
          rect(x - 12, y - 18, 24, 18, O);
          rect(x - 11, y - 17, 22, 17, k("#5a5a6a"));
          for (const dx of [-11, -5, 1, 7]) rect(x + dx, y - 21, 4, 4, O), rect(x + dx + 1, y - 20, 2, 3, k("#5a5a6a"));
          rect(x - 3, y - 8, 6, 8, O);
          rect(x - 8, y - 13, 2, 3, k("#ffd23a")); rect(x + 6, y - 13, 2, 3, k("#ffd23a"));
          rect(x, y - 30, 1, 10, O);
          const f = locked ? 0 : Math.floor(t * 4) % 2;
          rect(x + 1, y - 30, 6, 3 + f, k("#e83a3a"));
          if (!locked) { ctx.fillStyle = "rgba(255,120,30,0.35)"; ctx.fillRect(x - 15, y - 2, 30, 3); }
          break;
        }
        case "port": { // ポポみなと: 倉庫と 灯台。はたは てき (ドクロ) か ポポ (ピンク)
          const free = !locked;
          rect(x - 16, y - 13, 18, 13, O); rect(x - 15, y - 12, 16, 12, k("#c88a4a"));
          for (let q = 0; q < 4; q++) rect(x - 15, y - 10 + q * 3, 16, 1, k("#a86a38"));
          ctx.fillStyle = O; ctx.beginPath(); ctx.moveTo(x - 18, y - 12); ctx.lineTo(x - 7, y - 19); ctx.lineTo(x + 4, y - 12); ctx.fill();
          ctx.fillStyle = k("#e85a4a"); ctx.beginPath(); ctx.moveTo(x - 16, y - 13); ctx.lineTo(x - 7, y - 18); ctx.lineTo(x + 2, y - 13); ctx.fill();
          rect(x - 10, y - 6, 5, 6, O);
          // 灯台
          rect(x + 5, y - 22, 8, 22, O); rect(x + 6, y - 21, 6, 21, k("#ffffff"));
          rect(x + 6, y - 15, 6, 3, k("#e83a4a")); rect(x + 6, y - 7, 6, 3, k("#e83a4a"));
          rect(x + 4, y - 27, 10, 6, O); rect(x + 5, y - 26, 8, 4, k(free && Math.floor(t * 2) % 2 ? "#fff6a0" : "#ffd23a"));
          if (free && Math.floor(t * 2) % 2) { ctx.fillStyle = "rgba(255,246,160,0.35)"; ctx.beginPath(); ctx.moveTo(x + 13, y - 25); ctx.lineTo(x + 30, y - 31); ctx.lineTo(x + 30, y - 19); ctx.fill(); }
          // はた
          rect(x - 22, y - 26, 1, 26, O);
          const wv = Math.round(Math.sin(t * 5));
          if (free) { rect(x - 21, y - 26 + wv, 9, 6, O); rect(x - 21, y - 25 + wv, 8, 4, "#ff69b4"); rect(x - 18, y - 24 + wv, 2, 2, "#ffffff"); }
          else { rect(x - 21, y - 26 + wv, 9, 7, O); rect(x - 21, y - 25 + wv, 8, 5, "#3a3440"); rect(x - 19, y - 24 + wv, 4, 2, "#ffffff"); rect(x - 18, y - 22 + wv, 2, 1, "#ffffff"); }
          break;
        }
      }
    }

    // みなとの 点 (さん橋と 灯台)。ワールド 1 を クリアするまでは てきの はた
    function drawPort() {
      const n = PORT, open = w2();
      // さん橋 (海へ のびる 木の みち)
      ctx.fillStyle = "#1a1030"; ctx.fillRect(n.x + 18, n.y - 1, 22, 5);
      ctx.fillStyle = shade("#c88a4a", !open); ctx.fillRect(n.x + 18, n.y, 21, 3);
      ctx.fillStyle = shade("#8a5428", !open); for (let q = 0; q < 5; q++) ctx.fillRect(n.x + 20 + q * 4, n.y + 3, 1, 4);
      ctx.fillStyle = "#1a1030";
      ctx.beginPath(); ctx.ellipse(n.x, n.y + 3, 12, 5, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = open ? "#6ad0ff" : "#8a8a96";
      ctx.beginPath(); ctx.ellipse(n.x, n.y + 2, 11, 4, 0, 0, Math.PI * 2); ctx.fill();
      landmark("port", n.x, n.y, !open, st.t);
      ctx.font = JP_FONT; ctx.textBaseline = "top"; ctx.textAlign = "center";
      ctx.fillStyle = "#1a1030"; for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) ctx.fillText("みなと", n.x + dx, n.y + 7 + dy);
      ctx.fillStyle = open ? "#ffffff" : "#c8c8d0"; ctx.fillText("みなと", n.x, n.y + 7);
      ctx.textAlign = "left";
    }

    function drawNode(i) {
      const n = NODES[i];
      const open = i <= unlocked;
      const cleared = i < unlocked;
      // 足もとの まるい 台
      ctx.fillStyle = "#1a1030";
      ctx.beginPath(); ctx.ellipse(n.x, n.y + 3, 12, 5, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = !open ? "#8a8a96" : cleared ? "#ff69b4" : "#ffd23a";
      ctx.beginPath(); ctx.ellipse(n.x, n.y + 2, 11, 4, 0, 0, Math.PI * 2); ctx.fill();
      landmark(LANDMARKS[i], n.x, n.y, !open, st.t);
      // クリアしたら 小さい ピンクの はた
      if (cleared) {
        ctx.fillStyle = "#1a1030"; ctx.fillRect(n.x - 15, n.y - 14, 1, 16);
        ctx.fillStyle = "#ff69b4"; ctx.fillRect(n.x - 14, n.y - 14, 6, 4);
      }
      A.drawText(ctx, stages[i].name, n.x, n.y + 9, open ? "#ffffff" : "#c8c8d0", { align: "center", outline: A.OUTLINE });
    }

    // 池: ときどき キラッと光る (ひみつの 合図)。見つけたら ハスの葉 (クリアすると 金の花)
    function drawLake() {
      const q = st.t % 2.4;
      if (q < 0.5) {
        const k = Math.floor(st.t / 2.4) % 3;
        const x = LAKE.x - 12 + k * 11, y = LAKE.y - 3 + (k % 2) * 5;
        const a = 1 - Math.abs(q - 0.25) / 0.25;
        ctx.fillStyle = `rgba(255,255,255,${a})`;
        ctx.fillRect(x - 3, y, 7, 1); ctx.fillRect(x, y - 3, 1, 7);
      }
      if (pond > 0) {
        const x = LAKE.x - 13, y = LAKE.y + 6 + Math.round(Math.sin(st.t * 2) * 0.6);
        ctx.fillStyle = "#1a4a1a"; ctx.beginPath(); ctx.ellipse(x, y, 8, 4, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "#5ac850"; ctx.beginPath(); ctx.ellipse(x, y, 7, 3, 0, 0.3, Math.PI * 2); ctx.lineTo(x, y); ctx.fill();
        ctx.fillStyle = pond > 1 ? "#ffd23a" : "#ff8ac0";
        ctx.fillRect(x - 2, y - 3, 4, 3); ctx.fillRect(x - 1, y - 4, 2, 1);
      }
    }

    // とびこみ: ぴょんと とんで、池に ざぶーん
    function drawDive() {
      const d = st.dive, t = d.t;
      const tx = LAKE.x, ty = LAKE.y;
      if (t < 0.45) {
        const u = t / 0.45;
        const x = d.x + (tx - d.x) * u, y = d.y + (ty - d.y) * u - Math.sin(u * Math.PI) * 26;
        ctx.drawImage(A.popoFrame("jump"), Math.round(x - 16), Math.round(y - 30), 32, 32);
      } else {
        const u = (t - 0.45) / 1.05;
        // しぶきと わっか
        for (const k of [0, 1, 2]) {
          const r = 4 + (u * 30) - k * 6;
          if (r <= 0) continue;
          ctx.strokeStyle = `rgba(255,255,255,${Math.max(0, 0.9 - u)})`; ctx.lineWidth = 1;
          ctx.beginPath(); ctx.ellipse(tx, ty, r, r * 0.4, 0, 0, Math.PI * 2); ctx.stroke();
        }
        if (u < 0.5) for (let k = 0; k < 8; k++) {
          const a = Math.PI + (k / 7) * Math.PI, v = u * 2;
          ctx.fillStyle = "#c8f0ff";
          ctx.fillRect(Math.round(tx + Math.cos(a) * 14 * v), Math.round(ty + Math.sin(a) * 16 * v + v * v * 12), 2, 2);
        }
        ctx.fillStyle = `rgba(40,120,200,${Math.max(0, (u - 0.3) / 0.7)})`; // 水の色に なっていく
        ctx.fillRect(0, 0, W, H);
      }
    }

    function draw() {
      if (!ground) ground = buildGround();
      ctx.drawImage(ground, 0, 0);
      // 工場のけむり
      for (let k = 0; k < 4; k++) {
        const q = (st.t * 0.4 + k / 4) % 1;
        ctx.globalAlpha = 0.6 * (1 - q);
        ctx.fillStyle = "#7a7a8a";
        ctx.beginPath(); ctx.arc(ISLE.x - 7 + (k % 2) * 11 + q * 12, ISLE.y - 24 - q * 14, 2 + q * 4, 0, Math.PI * 2); ctx.fill();
      }
      ctx.globalAlpha = 1;
      // ポポむらの ポポたち (青と黄色)。うろうろ歩いたり、ぴょんととんだり
      const pals = env.popoPals || [];
      [[30, 134, 0, 0.8], [54, 128, 1, 1.1], [40, 160, 0, 0.6]].forEach(([x, y, k, sp], i) => {
        const dx = Math.sin(st.t * sp + i * 2) * 8;
        const hop = Math.abs(Math.sin(st.t * 3 + i)) * (i === 1 ? 4 : 1);
        const moving = Math.cos(st.t * sp + i * 2);
        const name = moving > 0.2 ? "walk_right" + (Math.floor(st.t * 6) % 2 ? 1 : 2) : moving < -0.2 ? "walk_left" + (Math.floor(st.t * 6) % 2 ? 1 : 2) : "idle";
        const pal = pals[k];
        ctx.drawImage(A.popoFrame(name, "map" + k + name, pal || null), Math.round(x + dx - 8), Math.round(y - 15 - hop), 16, 16);
      });
      ctx.font = JP_FONT;
      ctx.textBaseline = "top";
      ctx.textAlign = "left";
      ctx.fillStyle = "#1a1030";
      ctx.fillText("ポポむら", VILLAGE.x - 23, VILLAGE.y + 17);
      ctx.fillStyle = "#ffffff";
      ctx.fillText("ポポむら", VILLAGE.x - 24, VILLAGE.y + 16);
      // しげみ (うしろのものから)
      [...BUSHES].sort((a, b) => a[1] - b[1]).forEach(([x, y, r, b]) => bush(x, y, r, b, st.t));
      drawLake();
      // 道
      for (let s = 0; s < NODES.length - 1; s++) {
        if (s + 1 <= unlocked && !(st.reveal && st.reveal.seg === s)) drawPath(s, 1);
        else if (st.reveal && st.reveal.seg === s) drawPath(s, Math.min(1, st.reveal.t));
      }
      if (w2()) drawPath(PORT_I - 1, 1);
      for (let i = 0; i < NODES.length; i++) drawNode(i);
      drawPort();
      if (w2()) drawBoat();
      // ポポ
      const here = st.at < 0 ? VNODE : st.at === PORT_I ? PORT : NODES[st.at];
      let px = here.x, py = here.y, frame = "idle", flip = false;
      if (st.walk) {
        const seg = Math.min(st.walk.from, st.walk.to);
        const u = st.walk.to > st.walk.from ? st.walk.t : 1 - st.walk.t;
        const p = pathPoint(seg, u);
        px = p.x; py = p.y;
        const side = st.walk.to > st.walk.from ? "right" : "left";
        frame = "walk_" + side + (Math.floor(st.t * 8) % 2 ? 1 : 2);
      } else if (st.enterT >= 0) {
        frame = "jump";
        py -= Math.sin(Math.min(1, st.enterT / 0.5) * Math.PI) * 14;
      }
      const hop = st.walk || st.enterT >= 0 ? 0 : Math.abs(Math.sin(st.t * 3)) * 2;
      if (st.sail) { const k = Math.min(1, st.sail.t / 0.5); px += (BOAT.x - 10 - px) * k; py += (BOAT.y - 6 - py) * k; }
      if (st.dive) drawDive();
      else ctx.drawImage(A.popoFrame(frame, "normal", null, flip), Math.round(px - 16), Math.round(py - 30 - hop), 32, 32);

      // 上の看板
      ctx.fillStyle = "rgba(26,16,48,0.85)";
      ctx.fillRect(0, 0, W, 18);
      A.drawText(ctx, "WORLD 1", 8, 5, "#ffd23a", { outline: A.OUTLINE });
      ctx.font = JP_FONT;
      ctx.textBaseline = "top";
      ctx.textAlign = "left";
      ctx.fillStyle = "#ffffff";
      ctx.fillText("ポポのはらっぱ", 70, 3);
      // 下の看板: いまいるステージ
      const curI = st.walk ? st.walk.to : st.at;
      const cur = curI < 0 ? { name: "", title: "POPO VILLAGE", jp: "ポポむら" } : curI === PORT_I ? { name: "", title: "POPO PORT", jp: w2() ? "ポポみなと" : "ポポみなと (てきが いる!)" } : stages[curI];
      ctx.fillStyle = "rgba(26,16,48,0.85)";
      ctx.fillRect(0, H - 20, W, 20);
      A.drawText(ctx, (cur.name ? cur.name + " " : "") + cur.title, 8, H - 14, "#ffffff", { outline: A.OUTLINE });
      ctx.font = JP_FONT;
      ctx.fillStyle = "#ffd0e8";
      ctx.fillText(cur.jp, 196, H - 17);
      if (!st.walk && !st.reveal && !st.dive && pond > 0 && (st.at === BRIDGE_SEG || st.at === BRIDGE_SEG + 1) && unlocked > BRIDGE_SEG) {
        ctx.font = JP_FONT;
        ctx.textAlign = "right";
        ctx.fillStyle = "#1a1030";
        for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) ctx.fillText("↓: ひみつの池", W - 6 + dx, H - 36 + dy);
        ctx.fillStyle = "#8ad8ff";
        ctx.fillText("↓: ひみつの池", W - 6, H - 36);
        ctx.textAlign = "left";
      }
      if (!st.walk && !st.reveal && !st.dive && !st.sail && st.at === stages.length - 1 && w2()) {
        ctx.font = JP_FONT; ctx.textAlign = "right";
        ctx.fillStyle = "#1a1030";
        for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) ctx.fillText("→: ポポビーチへ", W - 6 + dx, H - 36 + dy);
        ctx.fillStyle = "#ffe08a"; ctx.fillText("→: ポポビーチへ", W - 6, H - 36);
        for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) { ctx.fillStyle = "#1a1030"; ctx.fillText("↑: ポポみなと", W - 6 + dx, H - 52 + dy); }
        ctx.fillStyle = "#ffe08a"; ctx.fillText("↑: ポポみなと", W - 6, H - 52);
        ctx.textAlign = "left";
      }
      if (st.sail) { // 白く なって ポポビーチへ
        ctx.fillStyle = `rgba(255,255,255,${Math.max(0, (st.sail.t - 0.9) / 0.7)})`;
        ctx.fillRect(0, 0, W, H);
      }
      if (!st.walk && !st.reveal && !st.dive && !st.sail && Math.floor(st.t * 2) % 2 === 0) {
        A.drawText(ctx, curI < 0 || curI === PORT_I ? "A: ENTER" : "A: START", W - 6, H - 14, "#ffd23a", { align: "right", outline: A.OUTLINE });
      }
      // ステージに入るときは白くなる
      if (st.enterT >= 0) {
        ctx.fillStyle = `rgba(255,255,255,${Math.min(1, st.enterT / 0.7)})`;
        ctx.fillRect(0, 0, W, H);
      }
    }

    return {
      open, update, draw,
      get unlocked() { return unlocked; },
      unlockAll() { unlocked = stages.length - 1; save(); },
      pondCleared() { savePond(2); },
      get pond() { return pond; },
    };
  }

  window.PopoWorldMap = { create };
})();
