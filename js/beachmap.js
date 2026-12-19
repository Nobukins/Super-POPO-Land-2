// ワールドマップ (ワールド 2: ポポビーチ)
// 南の 島の 白い すなはま。ヤシの木と パラソルが ならんで、ポポたちが うきわで 泳いだり、すなの お城を 作ったりしている。
// ワールド 1 の 1-6 を クリアすると、ふねで ここに 来られる。ふなつきば (点の 番号 -1) から ふねで ワールド 1 へ もどれる。
// 使い方 (game.js から): const map = PopoBeachMap.create({ ctx, W, H, A, Input, Snd, stages })
//   stages = [{ index, name, title, jp }] (index は ステージ全体の 番号)
//   map.open(at, revealTo) / map.update(dt, tap) → 入る ステージの index、ふねで もどるなら -2、ほかは -1 / map.draw()
(() => {
  "use strict";

  const JP_FONT = '12px "DotGothic16", "Hiragino Kaku Gothic ProN", "Hiragino Sans", "Noto Sans JP", "Meiryo", "IPAGothic", sans-serif';
  const SAVE_KEY = "popo2.w2";      // ワールド 2 で ひらいた 点の 数 (0 = 2-1 だけ)
  const OPEN_KEY = "popo2.world2";  // 1 = ポポビーチに 来られる

  // 点の 位置。2-1 の 先は まだ 作っていない コース (「?」の かんばん)
  const DOCK = { x: 40, y: 168 };
  const NODES = [
    { x: 104, y: 150, bend: -14 },
    { x: 168, y: 112, bend: 12 },
    { x: 238, y: 140, bend: -14 },
    { x: 300, y: 98, bend: 10 },
    { x: 346, y: 128, bend: 0 },
  ];
  // 島 (だ円を かさねた 形)
  const ISLAND = [[96, 140, 72, 44], [178, 120, 70, 50], [262, 128, 72, 46], [326, 112, 52, 44]];
  // ヤシの木 (x, y, 向き)
  const PALMS = [[70, 118, 1], [140, 88, 1], [206, 86, -1], [282, 92, 1], [330, 78, -1], [360, 150, -1], [198, 168, 1]];
  // パラソル (x, y, 色)
  const PARASOLS = [[128, 186, "#ff5a6a"], [262, 182, "#5ac8ff"], [306, 170, "#ffd23a"]];

  function hash(a, b) {
    let h = (a * 374761393 + b * 668265263) | 0;
    h = (h ^ (h >>> 13)) * 1274126177;
    return ((h ^ (h >>> 16)) >>> 0) % 1000 / 1000;
  }

  function create(env) {
    const { ctx, W, H, A, Input, Snd, stages } = env;
    let unlocked = 0;
    try { unlocked = Math.min(stages.length - 1, Number(localStorage.getItem(SAVE_KEY)) || 0); } catch (e) { /* storage unavailable */ }
    let isOpen = false;
    try { isOpen = localStorage.getItem(OPEN_KEY) === "1"; } catch (e) { /* storage unavailable */ }

    const st = { at: -1, walk: null, reveal: null, t: 0, enterT: -1, boat: null };
    let ground = null;

    function save() {
      try { localStorage.setItem(SAVE_KEY, String(unlocked)); } catch (e) { /* storage unavailable */ }
    }

    function pathPoint(seg, u) {
      if (seg < 0) { // ふなつきば → 2-1
        const b = NODES[0];
        const mx = (DOCK.x + b.x) / 2, my = (DOCK.y + b.y) / 2 + 8;
        return { x: (1 - u) * (1 - u) * DOCK.x + 2 * (1 - u) * u * mx + u * u * b.x, y: (1 - u) * (1 - u) * DOCK.y + 2 * (1 - u) * u * my + u * u * b.y };
      }
      const a = NODES[seg], b = NODES[seg + 1];
      const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2 + a.bend;
      return { x: (1 - u) * (1 - u) * a.x + 2 * (1 - u) * u * mx + u * u * b.x, y: (1 - u) * (1 - u) * a.y + 2 * (1 - u) * u * my + u * u * b.y };
    }

    // arrive: ふねで ついた ところから (ふねが すべってくる)
    function open(at, revealTo, arrive) {
      st.at = at;
      st.walk = null;
      st.reveal = null;
      st.t = 0;
      st.enterT = -1;
      st.boat = arrive ? { t: 0, dir: 1 } : null;
      if (!isOpen) { isOpen = true; try { localStorage.setItem(OPEN_KEY, "1"); } catch (e) { /* storage unavailable */ } }
      if (revealTo !== undefined && revealTo < stages.length && revealTo > unlocked) {
        unlocked = revealTo;
        save();
        st.reveal = { seg: revealTo - 1, t: 0 };
      }
      Snd.playMusic("beachMap");
    }

    function update(dt, tap) {
      st.t += dt;
      if (st.boat) {
        st.boat.t += dt;
        if (st.boat.dir > 0 && st.boat.t > 1.6) st.boat = null; // ついた
        else if (st.boat.dir < 0 && st.boat.t > 1.4) return -2;  // ワールド 1 へ
        return -1;
      }
      if (st.enterT >= 0) {
        st.enterT += dt;
        return st.enterT > 0.7 ? stages[st.at].index : -1;
      }
      if (st.reveal) {
        st.reveal.t += dt;
        if (st.reveal.t > 1.0) {
          const to = st.reveal.seg + 1;
          st.reveal = null;
          if (st.at === to - 1) st.walk = { from: st.at, to, t: 0 };
        }
        return -1;
      }
      if (st.walk) {
        st.walk.t += dt / 0.55;
        if (st.walk.t >= 1) { st.at = st.walk.to; st.walk = null; Snd.play("select"); }
        return -1;
      }
      if ((Input.pressed("right") || Input.pressed("up")) && st.at < unlocked) {
        st.walk = { from: st.at, to: st.at + 1, t: 0 };
      } else if ((Input.pressed("left") || Input.pressed("down")) && st.at > -1) {
        st.walk = { from: st.at, to: st.at - 1, t: 0 };
      } else if (st.t > 0.3 && (Input.pressed("jump") || Input.pressed("start") || tap)) {
        if (st.at < 0) { // ふねに のって ワールド 1 へ
          st.boat = { t: 0, dir: -1 };
          Snd.play("ufo");
        } else {
          st.enterT = 0;
          Snd.stopMusic();
          Snd.play("appear");
        }
      }
      return -1;
    }

    // ---------------------------------------------------------------- 絵
    function blobs(g, list, grow, color, dy = 0) {
      g.fillStyle = color;
      for (const [x, y, rx, ry] of list) { g.beginPath(); g.ellipse(x, y + dy, rx + grow, ry + grow, 0, 0, Math.PI * 2); g.fill(); }
    }

    function buildGround() {
      const c = document.createElement("canvas");
      c.width = W; c.height = H;
      const g = c.getContext("2d");
      // 海 (とおくは こい 青)
      g.fillStyle = "#2a78c8";
      g.fillRect(0, 0, W, H);
      // 島の まわりの あさせ (エメラルド)
      blobs(g, ISLAND, 16, "#3aa8d8");
      blobs(g, ISLAND, 9, "#4ac8d8");
      blobs(g, ISLAND, 4, "#7ae0d8");
      // すなはま
      blobs(g, ISLAND, 1, "#d8b070");
      blobs(g, ISLAND, 0, "#f6dc9a");
      // すなの つぶつぶ
      const img = g.getImageData(0, 0, W, H).data;
      const isSand = (x, y) => { const k = (y * W + x) * 4; return img[k] === 0xf6 && img[k + 1] === 0xdc && img[k + 2] === 0x9a; };
      for (let i = 0; i < 500; i++) {
        const x = Math.floor(hash(i, 31) * W), y = Math.floor(hash(i, 32) * H);
        if (!isSand(x, y)) continue;
        g.fillStyle = i % 3 ? "#e8c888" : "#fff4c8";
        g.fillRect(x, y, 1, 1);
        if (i % 37 === 0) { g.fillStyle = "#ffb0c0"; g.fillRect(x, y, 2, 1); g.fillRect(x, y - 1, 1, 1); } // かいがら
      }
      // 海の きらきら
      for (let i = 0; i < 70; i++) {
        const x = Math.floor(hash(i, 41) * W), y = Math.floor(hash(i, 42) * H);
        const k = (y * W + x) * 4;
        if (img[k] !== 0x2a) continue;
        g.fillStyle = i % 2 ? "#5aa6e8" : "#1e64b0";
        g.fillRect(x, y, 4, 1);
      }
      // ふなつきば (木の さんばし)
      g.fillStyle = "#5a3418";
      g.fillRect(DOCK.x - 26, DOCK.y - 2, 30, 8);
      g.fillStyle = "#c88a4a";
      for (let x = DOCK.x - 25; x < DOCK.x + 3; x += 4) g.fillRect(x, DOCK.y - 1, 3, 6);
      g.fillStyle = "#5a3418";
      for (const x of [DOCK.x - 24, DOCK.x - 12, DOCK.x]) g.fillRect(x, DOCK.y + 5, 2, 5);
      return c;
    }

    function palm(x, y, dir, t) {
      // みき (少し まがる)
      for (let k = 0; k < 18; k++) {
        const bx = x + Math.round(Math.sin(k / 18 * 1.4) * 5 * dir);
        ctx.fillStyle = "#3a2410"; ctx.fillRect(bx - 2, y - k, 5, 1);
        ctx.fillStyle = k % 3 ? "#a86a38" : "#8a5428"; ctx.fillRect(bx - 1, y - k, 3, 1);
      }
      const tx = x + Math.round(Math.sin(1.4) * 5 * dir), ty = y - 18;
      const sway = Math.sin(t * 1.5 + x) * 1;
      // は っぱ
      for (const [ang, len] of [[-2.6, 12], [-1.9, 10], [-1.2, 10], [-0.5, 12], [0.2, 9], [-3.3, 9]]) {
        for (let k = 0; k < len; k++) {
          const lx = tx + Math.cos(ang) * k + sway, ly = ty + Math.sin(ang) * k * 0.6 + (k * k) * 0.04;
          ctx.fillStyle = "#1e5a2a"; ctx.fillRect(Math.round(lx) - 1, Math.round(ly) - 1, 3, 3);
        }
        for (let k = 0; k < len; k++) {
          const lx = tx + Math.cos(ang) * k + sway, ly = ty + Math.sin(ang) * k * 0.6 + (k * k) * 0.04;
          ctx.fillStyle = k % 2 ? "#4ab04a" : "#6ad05a"; ctx.fillRect(Math.round(lx), Math.round(ly), 1, 1);
        }
      }
      // ヤシの実
      ctx.fillStyle = "#5a3418"; ctx.fillRect(tx - 2, ty + 1, 2, 2); ctx.fillRect(tx + 1, ty + 1, 2, 2);
    }

    function parasol(x, y, col) {
      ctx.fillStyle = "#3a2410"; ctx.fillRect(x, y - 14, 1, 14);
      ctx.fillStyle = "#1a1030"; ctx.beginPath(); ctx.ellipse(x, y - 13, 11, 6, 0, Math.PI, 0); ctx.fill();
      for (let i = 0; i < 5; i++) {
        ctx.fillStyle = i % 2 ? "#ffffff" : col;
        ctx.beginPath(); ctx.moveTo(x, y - 18); ctx.lineTo(x - 10 + i * 4, y - 13); ctx.lineTo(x - 6 + i * 4, y - 13); ctx.fill();
      }
      // しいた タオル
      ctx.fillStyle = col; ctx.fillRect(x - 7, y - 2, 10, 4);
      ctx.fillStyle = "#ffffff"; ctx.fillRect(x - 7, y - 1, 10, 1);
    }

    // すなの お城
    function sandCastle(x, y) {
      const O = "#8a6030";
      ctx.fillStyle = O; ctx.fillRect(x - 9, y - 8, 19, 9);
      ctx.fillStyle = "#ffe0a0"; ctx.fillRect(x - 8, y - 7, 17, 7);
      ctx.fillStyle = O; ctx.fillRect(x - 4, y - 15, 9, 8);
      ctx.fillStyle = "#ffe0a0"; ctx.fillRect(x - 3, y - 14, 7, 7);
      for (const dx of [-8, -4, 4, 8]) { ctx.fillStyle = O; ctx.fillRect(x + dx, y - 10, 2, 2); }
      ctx.fillStyle = "#5a3418"; ctx.fillRect(x - 1, y - 4, 3, 4);
      ctx.fillStyle = "#3a2410"; ctx.fillRect(x, y - 21, 1, 7);
      ctx.fillStyle = "#ff5a8a"; ctx.fillRect(x + 1, y - 21, 4, 3);
    }

    // うきわで ぷかぷか 泳ぐ ポポ
    function swimmer(x, y, pal, key, t, ph) {
      const bob = Math.round(Math.sin(t * 2.5 + ph) * 1.5);
      ctx.drawImage(A.popoFrame("idle", key, pal || null), 0, 0, 32, 20, Math.round(x - 8), Math.round(y - 10 + bob), 16, 10);
      ctx.fillStyle = "#1a1030"; ctx.beginPath(); ctx.ellipse(x, y + bob + 1, 10, 4, 0, 0, Math.PI * 2); ctx.fill();
      for (let i = 0; i < 4; i++) {
        ctx.fillStyle = i % 2 ? "#ffffff" : "#ff5a6a";
        ctx.beginPath(); ctx.ellipse(x, y + bob + 1, 9, 3, 0, (i * Math.PI) / 2, ((i + 1) * Math.PI) / 2); ctx.lineTo(x, y + bob + 1); ctx.fill();
      }
      ctx.fillStyle = "#4ac8d8"; ctx.beginPath(); ctx.ellipse(x, y + bob + 1, 4, 1.5, 0, 0, Math.PI * 2); ctx.fill();
      // 水の わっか
      ctx.fillStyle = "rgba(255,255,255,0.6)";
      const r = (t * 8 + ph * 5) % 14;
      ctx.fillRect(Math.round(x - 10 - r / 2), y + 4, 3, 1);
      ctx.fillRect(Math.round(x + 8 + r / 2), y + 4, 3, 1);
    }

    function boat(x, y, withPopo) {
      ctx.fillStyle = "#1a1030";
      ctx.beginPath(); ctx.moveTo(x - 16, y - 4); ctx.lineTo(x + 16, y - 4); ctx.lineTo(x + 11, y + 4); ctx.lineTo(x - 11, y + 4); ctx.fill();
      ctx.fillStyle = "#ffffff"; ctx.fillRect(x - 14, y - 3, 28, 3);
      ctx.fillStyle = "#ff5a8a"; ctx.fillRect(x - 12, y, 24, 3);
      // ほ
      ctx.fillStyle = "#3a2410"; ctx.fillRect(x - 1, y - 22, 2, 19);
      ctx.fillStyle = "#1a1030"; ctx.beginPath(); ctx.moveTo(x + 1, y - 22); ctx.lineTo(x + 13, y - 7); ctx.lineTo(x + 1, y - 7); ctx.fill();
      ctx.fillStyle = "#fff6e0"; ctx.beginPath(); ctx.moveTo(x + 2, y - 19); ctx.lineTo(x + 11, y - 8); ctx.lineTo(x + 2, y - 8); ctx.fill();
      if (withPopo) ctx.drawImage(A.popoFrame("idle", "normal", null), x - 15, y - 26, 24, 24);
    }

    function drawPath(seg, upto, locked) {
      for (let u = 0; u <= upto; u += 0.07) {
        const p = pathPoint(seg, u);
        if (locked) {
          if (Math.floor(u / 0.07) % 2) continue;
          ctx.fillStyle = "rgba(160,120,70,0.6)";
          ctx.fillRect(Math.round(p.x) - 1, Math.round(p.y), 2, 2);
          continue;
        }
        ctx.fillStyle = "#b08040";
        ctx.fillRect(Math.round(p.x) - 2, Math.round(p.y) - 1, 5, 4);
        ctx.fillStyle = "#fff0c8";
        ctx.fillRect(Math.round(p.x) - 1, Math.round(p.y) - 1, 3, 3);
      }
    }

    // 2-1 の 目じるし: なみの 上で ゆれる 水色の クラゲ
    function jellyMark(x, y, t) {
      const O = "#1a1030";
      for (let k = 0; k < 3; k++) { // なみ
        const wx = x - 14 + k * 10;
        ctx.fillStyle = "#3a8ad8"; ctx.beginPath(); ctx.ellipse(wx + 4, y + 1, 6, 3, 0, Math.PI, 0); ctx.fill();
        ctx.fillStyle = "#ffffff"; ctx.fillRect(wx + 1, y - 2, 4, 1);
      }
      const bob = Math.round(Math.sin(t * 2.6) * 2);
      const jy = y - 12 + bob;
      ctx.fillStyle = O; ctx.beginPath(); ctx.ellipse(x, jy, 9, 8, 0, Math.PI, 0); ctx.fill(); ctx.fillRect(x - 9, jy, 19, 2);
      ctx.fillStyle = "#7fd8ff"; ctx.beginPath(); ctx.ellipse(x, jy, 8, 7, 0, Math.PI, 0); ctx.fill();
      ctx.fillStyle = "#e8fbff"; ctx.fillRect(x - 5, jy - 5, 2, 2);
      ctx.fillStyle = O; ctx.fillRect(x - 3, jy - 3, 2, 2); ctx.fillRect(x + 2, jy - 3, 2, 2);
      for (let i = 0; i < 4; i++) {
        const lx = x - 6 + i * 4, wob = Math.floor(t * 4 + i) % 2;
        ctx.fillStyle = O; ctx.fillRect(lx + wob, jy + 2, 1, 4);
      }
    }

    function drawNode(i) {
      const n = NODES[i];
      const real = i < stages.length;
      const open = real && i <= unlocked;
      // 土台
      ctx.fillStyle = "#1a1030"; ctx.beginPath(); ctx.ellipse(n.x, n.y + 1, 9, 4, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = open ? "#ff69b4" : "#a89a8a"; ctx.beginPath(); ctx.ellipse(n.x, n.y, 8, 3, 0, 0, Math.PI * 2); ctx.fill();
      if (real && i === 0) jellyMark(n.x, n.y - 2, st.t);
      else if (!real) {
        // まだ ない コース: 「?」の かんばん
        ctx.fillStyle = "#5a3418"; ctx.fillRect(n.x - 1, n.y - 12, 2, 10);
        ctx.fillStyle = "#1a1030"; ctx.fillRect(n.x - 7, n.y - 21, 14, 11);
        ctx.fillStyle = "#c8a878"; ctx.fillRect(n.x - 6, n.y - 20, 12, 9);
        A.drawText(ctx, "?", n.x - 2, n.y - 19, "#5a3418");
      }
      const label = real ? stages[i].name : "2-" + (i + 1);
      A.drawText(ctx, label, n.x, n.y + 6, open ? "#ffffff" : "#d8d0c0", { align: "center", outline: "#1a1030" });
    }

    function draw() {
      if (!ground) ground = buildGround();
      ctx.drawImage(ground, 0, 0);
      const t = st.t;
      // なみうちぎわの しろい なみ (ゆらゆら)
      ctx.fillStyle = "rgba(255,255,255,0.7)";
      for (let i = 0; i < 24; i++) {
        const a = (i / 24) * Math.PI * 2;
        const isl = ISLAND[i % ISLAND.length];
        const x = isl[0] + Math.cos(a) * (isl[2] + 6 + Math.sin(t * 2 + i) * 1.5);
        const y = isl[1] + Math.sin(a) * (isl[3] + 6 + Math.sin(t * 2 + i) * 1.5);
        ctx.fillRect(Math.round(x), Math.round(y), 4, 1);
      }
      // ポポたち: うきわで 泳ぐ、すなの お城
      const pals = env.popoPals || [];
      swimmer(300, 200, pals[0], "bswim0", t, 0);
      swimmer(328, 192, pals[1], "bswim1", t, 2);
      swimmer(54, 108, pals[0], "bswim2", t, 4);
      sandCastle(172, 176);
      ctx.drawImage(A.popoFrame(Math.floor(t * 2) % 2 ? "idle" : "jump", "bcastle", pals[1] || null), 182, 158, 16, 16);
      // 道
      drawPath(-1, 1, false);
      for (let s = 0; s < NODES.length - 1; s++) {
        const real = s + 1 < stages.length;
        if (real && s + 1 <= unlocked && !(st.reveal && st.reveal.seg === s)) drawPath(s, 1, false);
        else if (st.reveal && st.reveal.seg === s) drawPath(s, Math.min(1, st.reveal.t), false);
        else drawPath(s, 1, true);
      }
      // ヤシの木と パラソル (うしろから)
      const props = [...PALMS.map((p) => ({ y: p[1], f: () => palm(p[0], p[1], p[2], t) })), ...PARASOLS.map((p) => ({ y: p[1], f: () => parasol(p[0], p[1], p[2]) }))];
      props.sort((a, b) => a.y - b.y).forEach((p) => p.f());
      for (let i = 0; i < NODES.length; i++) drawNode(i);
      // ふね
      const docked = !st.boat;
      let bx = DOCK.x - 30, by = DOCK.y + 6;
      if (st.boat) {
        const k = Math.min(1, st.boat.t / 1.4);
        const e = st.boat.dir > 0 ? 1 - (1 - k) * (1 - k) : k * k;
        bx = st.boat.dir > 0 ? -30 + (DOCK.x - 30 + 30) * e : DOCK.x - 30 - (DOCK.x + 10) * e;
        by += Math.sin(t * 6) * 1;
      }
      boat(Math.round(bx), Math.round(by), !docked);
      // ポポ
      if (docked) {
        const here = st.at < 0 ? DOCK : NODES[st.at];
        let px = here.x, py = here.y, frame = "idle";
        if (st.walk) {
          const seg = Math.min(st.walk.from, st.walk.to);
          const u = st.walk.to > st.walk.from ? st.walk.t : 1 - st.walk.t;
          const p = pathPoint(seg, u);
          px = p.x; py = p.y;
          frame = "walk_" + (st.walk.to > st.walk.from ? "right" : "left") + (Math.floor(t * 8) % 2 ? 1 : 2);
        } else if (st.enterT >= 0) {
          frame = "jump";
          py -= Math.sin(Math.min(1, st.enterT / 0.5) * Math.PI) * 14;
        }
        const hop = st.walk || st.enterT >= 0 ? 0 : Math.abs(Math.sin(t * 3)) * 2;
        ctx.drawImage(A.popoFrame(frame, "normal", null), Math.round(px - 16), Math.round(py - 30 - hop), 32, 32);
      }
      // 「ポポビーチ」の 文字
      ctx.font = JP_FONT; ctx.textBaseline = "top"; ctx.textAlign = "left";
      ctx.fillStyle = "#1a1030"; ctx.fillText("ポポビーチ", 191, 185);
      ctx.fillStyle = "#ffffff"; ctx.fillText("ポポビーチ", 190, 184);
      // 上の 看板
      ctx.fillStyle = "rgba(26,16,48,0.85)";
      ctx.fillRect(0, 0, W, 18);
      A.drawText(ctx, "WORLD 2", 8, 5, "#ffd23a", { outline: A.OUTLINE });
      ctx.fillStyle = "#ffffff";
      ctx.fillText("ポポビーチ", 70, 3);
      // 下の 看板
      const curI = st.walk ? st.walk.to : st.at;
      const cur = curI < 0 ? { name: "", title: "TO WORLD 1", jp: "ふねで はらっぱへ" } : stages[curI];
      ctx.fillStyle = "rgba(26,16,48,0.85)";
      ctx.fillRect(0, H - 20, W, 20);
      A.drawText(ctx, (cur.name ? cur.name + " " : "") + cur.title, 8, H - 14, "#ffffff", { outline: A.OUTLINE });
      ctx.font = JP_FONT;
      ctx.fillStyle = "#ffd0e8";
      ctx.fillText(cur.jp, 166, H - 17);
      if (!st.walk && !st.reveal && !st.boat && Math.floor(t * 2) % 2 === 0) {
        A.drawText(ctx, curI < 0 ? "A: BOAT" : "A: START", W - 6, H - 14, "#ffd23a", { align: "right", outline: A.OUTLINE });
      }
      if (st.enterT >= 0) {
        ctx.fillStyle = `rgba(255,255,255,${Math.min(1, st.enterT / 0.7)})`;
        ctx.fillRect(0, 0, W, H);
      }
      if (st.boat && st.boat.dir < 0) {
        ctx.fillStyle = `rgba(255,255,255,${Math.max(0, (st.boat.t - 0.8) / 0.6)})`;
        ctx.fillRect(0, 0, W, H);
      }
    }

    return {
      open, update, draw,
      get isOpen() { return isOpen; },
      get unlocked() { return unlocked; },
    };
  }

  window.PopoBeachMap = { create };
})();
