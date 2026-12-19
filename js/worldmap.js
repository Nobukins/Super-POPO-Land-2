// ワールドマップ (ワールド 1: ポポのはらっぱ)
// 草原に ツツジのしげみが あちこちにあって、ポポベリーが なっている。
// ステージは道でつながった点。← → で歩いて、A (ジャンプ) か START でステージに入る。
// クリアすると次の道がひらけて、ポポが次の点まで歩いていく。
// 使い方 (game.js から): const map = PopoWorldMap.create({ ctx, W, H, A, Input, Snd, berry, stages })
//   map.open(at, revealTo)  … マップを開く。revealTo があれば、そこまでの道をひらく演出をする
//   map.update(dt, tap)     … 入るステージが決まったら、その番号を返す (それ以外は -1)
//   map.draw()
(() => {
  "use strict";

  const JP_FONT = '12px "DotGothic16", "Hiragino Kaku Gothic ProN", "Hiragino Sans", "Noto Sans JP", "Meiryo", "IPAGothic", sans-serif';
  const SAVE_KEY = "popo2.unlocked";

  // 点の位置 (画面の座標)。道は となりの点どうしを、少し曲がった線でつなぐ
  const NODES = [
    { x: 46, y: 166, bend: -18 },
    { x: 104, y: 122, bend: 16 },
    { x: 162, y: 160, bend: -20 },
    { x: 220, y: 112, bend: 18 },
    { x: 278, y: 150, bend: -16 },
    { x: 334, y: 100, bend: 0 },
  ];

  // ツツジのしげみ (x, y, 大きさ, ポポベリーの数)
  const BUSHES = [
    [22, 70, 13, 1], [70, 58, 10, 0], [128, 74, 12, 2], [196, 62, 11, 1], [250, 72, 13, 1],
    [20, 118, 11, 1], [66, 196, 12, 1], [140, 198, 10, 0], [204, 194, 13, 2], [262, 196, 10, 1],
    [318, 190, 12, 1], [364, 152, 11, 1], [150, 112, 9, 0], [252, 110, 9, 1], [96, 166, 9, 1],
    [306, 120, 8, 0], [362, 206, 9, 0], [8, 200, 9, 1],
  ];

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

    // 道の線の上の点 (seg 番目の道、0..1)
    function pathPoint(seg, u) {
      const a = NODES[seg], b = NODES[seg + 1];
      const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2 + a.bend;
      const x = (1 - u) * (1 - u) * a.x + 2 * (1 - u) * u * mx + u * u * b.x;
      const y = (1 - u) * (1 - u) * a.y + 2 * (1 - u) * u * my + u * u * b.y;
      return { x, y };
    }

    function save() {
      try { localStorage.setItem(SAVE_KEY, String(unlocked)); } catch (e) { /* storage unavailable */ }
    }

    function open(at, revealTo) {
      st.at = at;
      st.walk = null;
      st.reveal = null;
      st.t = 0;
      st.enterT = -1;
      if (revealTo !== undefined && revealTo < stages.length && revealTo > unlocked) {
        unlocked = revealTo;
        save();
        st.reveal = { seg: revealTo - 1, t: 0 };
      }
      Snd.playMusic("map");
    }

    function update(dt, tap) {
      st.t += dt;
      if (st.enterT >= 0) {
        st.enterT += dt;
        return st.enterT > 0.7 ? st.at : -1;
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
        st.walk.t += dt / 0.55;
        if (st.walk.t >= 1) {
          st.at = st.walk.to;
          st.walk = null;
          Snd.play("select");
        }
        return -1;
      }
      if ((Input.pressed("right") || Input.pressed("up")) && st.at < unlocked) {
        st.walk = { from: st.at, to: st.at + 1, t: 0 };
      } else if ((Input.pressed("left") || Input.pressed("down")) && st.at > 0) {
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

    function buildGround() {
      const c = document.createElement("canvas");
      c.width = W; c.height = H;
      const g = c.getContext("2d");
      // 草原
      g.fillStyle = "#74c850";
      g.fillRect(0, 0, W, H);
      // ゆるい丘のもよう (明るい緑のふくらみ)
      g.fillStyle = "#86d660";
      for (const [x, y, r] of [[60, 100, 60], [200, 150, 80], [330, 60, 70], [120, 230, 70], [300, 230, 60]]) {
        g.beginPath(); g.ellipse(x, y, r, r * 0.45, 0, 0, Math.PI * 2); g.fill();
      }
      // 草のつぶつぶ
      for (let i = 0; i < 420; i++) {
        const x = Math.floor(hash(i, 1) * W), y = Math.floor(hash(i, 2) * H);
        g.fillStyle = i % 3 ? "#5aac3e" : "#a0e078";
        g.fillRect(x, y, 1, 2);
        if (i % 3 === 0) g.fillRect(x + 2, y + 1, 1, 1);
      }
      // 小さい花 (草の間)
      for (let i = 0; i < 40; i++) {
        flower(g, Math.floor(hash(i, 7) * W), Math.floor(hash(i, 8) * H), i % 2 ? "#ffffff" : "#ffd0e8");
      }
      // 遠くのメカこうじょう (右上、けむりは毎回描く)
      g.fillStyle = "#4a4a5a";
      g.fillRect(342, 30, 30, 18);
      g.fillRect(346, 20, 5, 12);
      g.fillRect(356, 24, 5, 8);
      g.fillStyle = "#ffd23a";
      for (let i = 0; i < 3; i++) g.fillRect(345 + i * 9, 36, 4, 3);
      g.fillStyle = "#2a2a3a";
      g.fillRect(342, 30, 30, 1);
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

    function drawPath(seg, upto) {
      for (let u = 0; u <= upto; u += 0.07) {
        const p = pathPoint(seg, u);
        ctx.fillStyle = "#8a6a3a";
        ctx.fillRect(Math.round(p.x) - 2, Math.round(p.y) - 1, 5, 4);
        ctx.fillStyle = "#f0d890";
        ctx.fillRect(Math.round(p.x) - 1, Math.round(p.y) - 1, 3, 3);
      }
    }

    function drawNode(i) {
      const n = NODES[i];
      const open = i <= unlocked;
      const cleared = i < unlocked;
      const icon = stages[i].icon;
      ctx.fillStyle = "#1a1030";
      ctx.beginPath(); ctx.ellipse(n.x, n.y + 1, 10, 7, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = !open ? "#8a8a96" : cleared ? "#ff69b4" : "#ffd23a";
      ctx.beginPath(); ctx.ellipse(n.x, n.y, 9, 6, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = !open ? "#b0b0bc" : cleared ? "#ffb0d8" : "#fff2a0";
      ctx.beginPath(); ctx.ellipse(n.x - 2, n.y - 2, 4, 2, 0, 0, Math.PI * 2); ctx.fill();
      // ステージの小さい目じるし
      if (icon) icon(ctx, n.x, n.y - 10, open, st.t);
      A.drawText(ctx, stages[i].name, n.x, n.y + 9, open ? "#ffffff" : "#c8c8d0", { align: "center", outline: A.OUTLINE });
    }

    function draw() {
      if (!ground) ground = buildGround();
      ctx.drawImage(ground, 0, 0);
      // 工場のけむり
      for (let k = 0; k < 4; k++) {
        const q = (st.t * 0.4 + k / 4) % 1;
        ctx.globalAlpha = 0.6 * (1 - q);
        ctx.fillStyle = "#7a7a8a";
        ctx.beginPath(); ctx.arc(348 + (k % 2) * 10 + q * 14, 18 - q * 16, 2 + q * 4, 0, Math.PI * 2); ctx.fill();
      }
      ctx.globalAlpha = 1;
      // しげみ (うしろのものから)
      [...BUSHES].sort((a, b) => a[1] - b[1]).forEach(([x, y, r, b]) => bush(x, y, r, b, st.t));
      // 道
      for (let s = 0; s < NODES.length - 1; s++) {
        if (s + 1 <= unlocked && !(st.reveal && st.reveal.seg === s)) drawPath(s, 1);
        else if (st.reveal && st.reveal.seg === s) drawPath(s, Math.min(1, st.reveal.t));
      }
      for (let i = 0; i < NODES.length; i++) drawNode(i);
      // ポポ
      let px = NODES[st.at].x, py = NODES[st.at].y, frame = "idle", flip = false;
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
      ctx.drawImage(A.popoFrame(frame, "normal", null, flip), Math.round(px - 16), Math.round(py - 30 - hop), 32, 32);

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
      const cur = stages[st.walk ? st.walk.to : st.at];
      ctx.fillStyle = "rgba(26,16,48,0.85)";
      ctx.fillRect(0, H - 20, W, 20);
      A.drawText(ctx, cur.name + " " + cur.title, 8, H - 14, "#ffffff", { outline: A.OUTLINE });
      ctx.font = JP_FONT;
      ctx.fillStyle = "#ffd0e8";
      ctx.fillText(cur.jp, 196, H - 17);
      if (!st.walk && !st.reveal && Math.floor(st.t * 2) % 2 === 0) {
        A.drawText(ctx, "A: START", W - 6, H - 14, "#ffd23a", { align: "right", outline: A.OUTLINE });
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
    };
  }

  window.PopoWorldMap = { create };
})();
