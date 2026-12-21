// ポポせきしょ (せきしょの 中)
// ポポ諸島の 2-2 の 上に ある せきしょ。ドクロボム たいちょうに のっとられて いたけど、
// 2-B で たいちょうを たおすと、中に 入れるように なる (マップの せきしょで A)。
// 門番・おちゃやさん・たびびと・やくにんの ポポ、まいった たいちょうと 子分の ボムと お話しできる (近くで ↑ か A)。
// 左はしまで 歩くと ポポ諸島の マップ、右はしまで 歩くと ポポゆきやま へ。
// 使い方 (game.js から): const s = PopoSekisho.create({ ctx, W, H, A, Input, Snd })
//   s.open(fromRight)   … せきしょに 入る (fromRight: ゆきやま がわから)
//   s.update(dt, tap)   … "left" / "right" で 出ていく
//   s.draw()
(() => {
  "use strict";

  const JP_FONT = '12px "DotGothic16", "Hiragino Kaku Gothic ProN", "Hiragino Sans", "Noto Sans JP", "Meiryo", "IPAGothic", sans-serif';
  const WORLD_W = 900;
  const GROUND = 184;
  const GRAV = 900, JUMP = -300, SPEED = 90;
  const O = "#1a1030";

  const NPCS = [
    { x: 168, range: 0, kind: "popo", pal: { 0: "#ffa860", 2: "#d0602a" }, gear: "guard", name: "門番ポポ",
      talk: ["ようこそ ポポせきしょへ！", "ここは ドクロボム たいちょうに\nのっとられて いたんだポ。", "ポポが ボムを けりかえして\nやっつけて くれたポ！ ありがとポ！"] },
    { x: 246, range: 0, kind: "popo", pal: { 0: "#ffe06a", 2: "#d09a20" }, gear: "bandana", name: "おちゃやの ポポ",
      talk: ["いらっしゃいポ〜！", "せきしょが しまって いたから、\nおきゃくさんが ずっと こなかったポ…", "また にぎやかに なって うれしいポ！"] },
    { x: 330, range: 30, speed: 14, kind: "popo", pal: { 0: "#9ae07a", 2: "#4a9a3a" }, hat: "kasa", name: "たびびとの ポポ",
      talk: ["これから ゆきやまへ 行くポ。", "マフラー もってくれば よかったポ…\nさむそうだポ〜。"] },
    { x: 498, range: 16, speed: 30, kind: "bomb", name: "子分ボム",
      talk: ["たいちょう〜、\nげんき だしてボム〜！", "ボムたち、もう いたずら\nしないボム…"] },
    { x: 560, range: 0, kind: "dokuro", name: "ドクロボム たいちょう",
      talk: ["う〜ん… まいったボム…", "まさか ボムを けりかえされるとは\nおもわなかったボム！", "もう わるいことは しないボム。\nこれからは せきしょの おそうじ がかりボム…", "…パトランプは まだ まわるボム。\nピーポー ピーポー！"] },
    { x: 626, range: 12, speed: 40, kind: "bomb", name: "子分ボム",
      talk: ["ポポ つよいボム〜！", "こんど ボムの けりかた\nおしえてボム！"] },
    { x: 724, range: 0, kind: "popo", pal: { 0: "#c8a0ff", 2: "#7a4ac8" }, gear: "lincoln", name: "やくにんの ポポ",
      talk: ["わしは この せきしょの やくにんじゃ。", "とおって よし！\nゆきやまへは 右へ すすむのじゃ。", "ゆきやまの よぞらには\nオーロラが 出るそうじゃよ。"] },
    { x: 810, range: 20, speed: 16, kind: "popo", pal: { 0: "#a8e0ff", 2: "#4a8ac8" }, hat: "knit", name: "ゆきやまの ポポ",
      talk: ["ゆきやまから きたポ！", "せきしょが あいたから、\nやっと 南の 島に 行けるポ！", "ビーチで ひなたぼっこ するポ〜♪"] },
  ];

  const ITEMS = [
    { kind: "kousatsu", x: 400, lines: ["たてふだ だポ。\n「せきしょを とおるときは ニコニコ すること」", "…ニコニコ！"] },
    { kind: "fence", x: 452, lines: ["たいちょうの でんきの さくだポ。", "スイッチは もう きれてるポ。\nビリビリ しないポ！"] },
    { kind: "dango", x: 214, lines: ["おだんごを もらったポ！\nもぐもぐ… おいしいポ〜！"], once: "おなかいっぱいだポ。", sfx: "coin" },
    { kind: "drum", x: 676, lines: ["ボムの たる だポ。", "中は… からっぽ。\nもう ばくはつ しないポ！"], sfx: "bump" },
  ];

  function hash(a, b) {
    let h = (a * 374761393 + b * 668265263) | 0;
    h = (h ^ (h >>> 13)) * 1274126177;
    return ((h ^ (h >>> 16)) >>> 0) % 1000 / 1000;
  }

  function create(env) {
    const { ctx, W, H, A, Input, Snd } = env;
    const p = { x: 40, y: GROUND, vy: 0, face: 1, ground: true, walkT: 0 };
    const st = { t: 0, cam: 0, talk: null, leaveT: -1, leaveTo: null, enterT: 0, used: new Set() };
    const npcs = NPCS.map((n) => ({ ...n, cx: n.x, dir: 1, face: -1 }));

    function open(fromRight) {
      p.x = fromRight ? WORLD_W - 30 : 30; p.y = GROUND; p.vy = 0; p.face = fromRight ? -1 : 1; p.ground = true;
      st.t = 0; st.talk = null; st.leaveT = -1; st.leaveTo = null; st.enterT = 0;
      st.cam = Math.max(0, Math.min(WORLD_W - W, p.x - W / 2));
      Snd.playMusic("port");
    }

    function nearby() {
      let best = null, bd = 26;
      const pick = (d, max, o) => { if (d < max && d < bd) { bd = d; best = o; } };
      for (const n of npcs) pick(Math.abs(n.cx - p.x), n.kind === "dokuro" ? 34 : 26, { kind: "npc", ref: n, x: n.cx });
      for (const it of ITEMS) pick(Math.abs(it.x - p.x), 18, { kind: "item", ref: it, x: it.x });
      return best;
    }

    function startTalk(target) {
      if (target.kind === "item") {
        const it = target.ref;
        const again = it.once && st.used.has(it);
        st.used.add(it);
        Snd.play(again ? "select" : it.sfx || "select");
        st.talk = { who: null, name: "ポポ", lines: again ? [it.once] : it.lines, i: 0, x: it.x };
        return;
      }
      const who = target.ref;
      Snd.play("select");
      st.talk = { who, name: who.name, lines: who.talk, i: 0, x: target.x, high: who.kind === "dokuro" };
      who.face = p.x < target.x ? -1 : 1;
    }

    function update(dt, tap) {
      st.t += dt;
      st.enterT += dt;
      if (st.leaveT >= 0) {
        st.leaveT += dt;
        return st.leaveT > 0.6 ? st.leaveTo : false;
      }
      for (const n of npcs) {
        if (st.talk && st.talk.who === n) continue;
        if (!n.range) continue;
        n.cx += n.dir * n.speed * dt;
        if (n.cx > n.x + n.range) { n.cx = n.x + n.range; n.dir = -1; }
        if (n.cx < n.x - n.range) { n.cx = n.x - n.range; n.dir = 1; }
        n.face = n.dir;
      }
      if (st.talk) {
        if (Input.pressed("jump") || Input.pressed("up") || Input.pressed("start") || tap) {
          st.talk.i++;
          if (st.talk.i >= st.talk.lines.length) st.talk = null;
          else Snd.play("select");
        } else if (Input.held("left") || Input.held("right")) {
          st.talk = null;
        }
        if (st.talk) return false;
      }
      let mv = 0;
      if (Input.held("left")) mv -= 1;
      if (Input.held("right")) mv += 1;
      if (mv) { p.face = mv; p.walkT += dt; }
      p.x += mv * SPEED * (Input.held("run") ? 1.6 : 1) * dt;
      const near = p.ground ? nearby() : null;
      if (near && (Input.pressed("up") || Input.pressed("jump") || tap)) {
        startTalk(near);
      } else if (p.ground && Input.pressed("jump")) {
        p.vy = JUMP; p.ground = false;
        Snd.play("jump");
      }
      p.vy += GRAV * dt;
      p.y += p.vy * dt;
      if (p.y >= GROUND) { p.y = GROUND; p.vy = 0; p.ground = true; }
      // 左はしは ポポ諸島、右はしは ゆきやま
      if (p.x < 6 || p.x > WORLD_W - 6) {
        const to = p.x < 6 ? "left" : "right";
        p.x = Math.max(6, Math.min(WORLD_W - 6, p.x));
        if (st.enterT > 0.5) { st.leaveT = 0; st.leaveTo = to; Snd.stopMusic(); }
      }
      st.cam = Math.max(0, Math.min(WORLD_W - W, p.x - W / 2));
      return false;
    }

    // ---------------------------------------------------------------- 絵
    const R = (x, y, w, h, c) => { ctx.fillStyle = c; ctx.fillRect(Math.round(x), Math.round(y), w, h); };
    const ell = (x, y, rx, ry, c, a0 = 0, a1 = Math.PI * 2) => { ctx.fillStyle = c; ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, a0, a1); ctx.fill(); };
    const SX = (x) => Math.round(x - st.cam);
    const seen = (x, w = 80) => SX(x) > -w && SX(x) < W + w;
    const text = (s, x, y, c, align = "center") => { ctx.font = JP_FONT; ctx.textBaseline = "top"; ctx.textAlign = align; ctx.fillStyle = c; ctx.fillText(s, x, y); ctx.textAlign = "left"; };

    // 空: 左は 南の 海、右へ いくほど 雪山
    function drawSky() {
      const bands = ["#6ab4f0", "#7abef2", "#8ac8f4", "#9ad2f6", "#acdcf8"];
      const bh = Math.ceil(120 / bands.length);
      bands.forEach((c, i) => R(0, i * bh, W, bh, c));
      for (let i = 0; i < 5; i++) {
        const x = ((i * 170 + st.t * 5 - st.cam * 0.15) % (W + 120) + W + 120) % (W + 120) - 60, y = 16 + (i % 3) * 18;
        ell(x, y, 20, 6, "#ffffff"); ell(x - 11, y + 2, 11, 5, "#ffffff"); ell(x + 12, y + 1, 12, 5, "#ffffff");
      }
      // とおくの 雪山 (右の ほう)
      const mo = st.cam * 0.25;
      for (const [mx, mh, mw] of [[420, 70, 70], [520, 92, 80], [640, 78, 70], [760, 100, 90], [880, 84, 80]]) {
        const x = mx - mo;
        ctx.fillStyle = "#7a8ac8"; ctx.beginPath(); ctx.moveTo(x - mw, 124); ctx.lineTo(x, 124 - mh); ctx.lineTo(x + mw, 124); ctx.fill();
        ctx.fillStyle = "#ffffff"; ctx.beginPath(); ctx.moveTo(x - mw * 0.32, 124 - mh * 0.68); ctx.lineTo(x, 124 - mh); ctx.lineTo(x + mw * 0.32, 124 - mh * 0.68);
        ctx.lineTo(x + mw * 0.12, 124 - mh * 0.6); ctx.lineTo(x, 124 - mh * 0.7); ctx.lineTo(x - mw * 0.14, 124 - mh * 0.6); ctx.fill();
      }
      // 左の 海と ヤシの木
      const so = st.cam * 0.25;
      R(-so - 40, 112, 340, 12, "#3a96e0"); R(-so - 40, 112, 340, 2, "#9ad8ff");
      for (const px of [40, 120, 210]) {
        const x = px - so;
        R(x - 1, 92, 3, 32, "#8a6a3a");
        for (const [dx, dy] of [[-10, -2], [10, -2], [-7, -5], [7, -5], [0, -7]]) ell(x + dx, 92 + dy, 7, 2.5, "#2a8a4a");
      }
      // へいの うしろの 木 (左は ヤシの みどり、右は 雪の もみの木)
      R(0, 124, W, GROUND - 124, "#c8d8a0");
      for (let i = 0; i < 40; i++) {
        const wx = i * 26, x = wx - st.cam * 0.6;
        if (x < -20 || x > W + 20) continue;
        const snowy = wx > 420;
        ctx.fillStyle = snowy ? "#3e6a7a" : "#4a9a4a";
        ctx.beginPath(); ctx.moveTo(x - 10, 140); ctx.lineTo(x, 114 + (i % 3) * 4); ctx.lineTo(x + 10, 140); ctx.fill();
        if (snowy) { ctx.fillStyle = "#ffffff"; ctx.beginPath(); ctx.moveTo(x - 4, 122 + (i % 3) * 4); ctx.lineTo(x, 114 + (i % 3) * 4); ctx.lineTo(x + 4, 122 + (i % 3) * 4); ctx.fill(); }
      }
    }

    // 白い へい と かわらの やね (せきしょの なか)
    function wall() {
      const y = 130;
      R(0, y, W, GROUND - y, "#f4efe0");
      R(0, y + 30, W, GROUND - y - 30, "#5a4a3a");
      for (let i = Math.floor(st.cam / 20); i < Math.floor(st.cam / 20) + W / 20 + 2; i++) {
        const x = i * 20 - st.cam;
        R(x, y + 30, 1, GROUND - y - 30, "#3a2e24");
      }
      R(0, y + 29, W, 2, "#3a2e24");
      R(0, y - 8, W, 9, O); R(0, y - 7, W, 6, "#4a5a7a");
      for (let i = Math.floor(st.cam / 8); i < Math.floor(st.cam / 8) + W / 8 + 2; i++) R(i * 8 - st.cam, y - 7, 1, 6, "#2e3a54");
      // 雪が つもる (右の ほう)
      for (let i = Math.floor(st.cam / 4); i < Math.floor(st.cam / 4) + W / 4 + 2; i++) {
        const wx = i * 4;
        if (wx < 480 || hash(i, 1) < (560 - wx) / 120) continue;
        R(wx - st.cam, y - 10, 4, 3 + Math.floor(hash(i, 2) * 2), "#ffffff");
      }
    }

    // 石だたみ (左は 砂、右は 雪)
    function ground() {
      R(0, GROUND, W, H - GROUND, "#9a94a0");
      for (let i = Math.floor(st.cam / 16) - 1; i < Math.floor(st.cam / 16) + W / 16 + 2; i++) {
        for (let r = 0; r < 3; r++) {
          const x = i * 16 + (r % 2) * 8 - st.cam, y = GROUND + 4 + r * 12;
          R(x, y, 15, 11, "#b8b2bc"); R(x, y, 15, 1, "#d0cad4");
        }
      }
      R(0, GROUND, W, 4, "#7a7480");
      for (let i = Math.floor(st.cam / 3); i < Math.floor(st.cam / 3) + W / 3 + 2; i++) {
        const wx = i * 3;
        if (wx < 160 && hash(i, 7) < (160 - wx) / 160) R(wx - st.cam, GROUND + Math.floor(hash(i, 8) * 30), 3, 2, "#f0dca0"); // 砂
        if (wx > 600 && hash(i, 9) < (wx - 600) / 300) R(wx - st.cam, GROUND + Math.floor(hash(i, 10) * 36), 3, 2, "#ffffff"); // 雪
      }
    }

    // せきしょの 門 (左は 入口、右は 出口)
    function gate(wx, label, arrow) {
      if (!seen(wx, 100)) return;
      const cx = SX(wx);
      for (const d of [-36, 30]) { R(cx + d - 1, GROUND - 78, 8, 78, O); R(cx + d, GROUND - 77, 6, 77, "#8a5428"); R(cx + d + 1, GROUND - 77, 1, 77, "#b07a40"); }
      R(cx - 48, GROUND - 84, 96, 8, O); R(cx - 47, GROUND - 83, 94, 6, "#6a3a18");
      ctx.fillStyle = O; ctx.beginPath(); ctx.moveTo(cx - 56, GROUND - 84); ctx.lineTo(cx, GROUND - 106); ctx.lineTo(cx + 56, GROUND - 84); ctx.fill();
      ctx.fillStyle = "#4a5a7a"; ctx.beginPath(); ctx.moveTo(cx - 52, GROUND - 85); ctx.lineTo(cx, GROUND - 103); ctx.lineTo(cx + 52, GROUND - 85); ctx.fill();
      if (wx > 400) { ctx.fillStyle = "#ffffff"; ctx.beginPath(); ctx.moveTo(cx - 30, GROUND - 93); ctx.lineTo(cx, GROUND - 104); ctx.lineTo(cx + 30, GROUND - 93); ctx.fill(); }
      // あいた とびら
      for (const s of [-1, 1]) {
        const x0 = cx + s * 30;
        ctx.fillStyle = O; ctx.beginPath(); ctx.moveTo(x0, GROUND - 74); ctx.lineTo(x0 + s * 12, GROUND - 70); ctx.lineTo(x0 + s * 12, GROUND); ctx.lineTo(x0, GROUND); ctx.fill();
        ctx.fillStyle = "#a86a38"; ctx.beginPath(); ctx.moveTo(x0 + s, GROUND - 72); ctx.lineTo(x0 + s * 11, GROUND - 68); ctx.lineTo(x0 + s * 11, GROUND - 1); ctx.lineTo(x0 + s, GROUND - 1); ctx.fill();
      }
      R(cx - 26, GROUND - 74, 52, 16, O); R(cx - 25, GROUND - 73, 50, 14, "#ffe8a8");
      text(label, cx, GROUND - 73, "#6a3a18");
      // ちょうちん
      for (const d of [-44, 44]) {
        const sw = Math.sin(st.t * 2 + d) * 1;
        ell(cx + d + sw, GROUND - 66, 5, 7, O); ell(cx + d + sw, GROUND - 66, 4, 6, "#ff5a4a"); R(cx + d + sw - 3, GROUND - 67, 6, 1, "#ffd23a");
      }
      // ゆびさし かんばん
      const kx = arrow < 0 ? SX(40) : SX(WORLD_W - 40);
      R(kx - 2, GROUND - 26, 4, 26, "#6a3a18");
      R(kx - 34, GROUND - 42, 68, 18, O); R(kx - 33, GROUND - 41, 66, 16, "#c88a4a");
      text(arrow < 0 ? "← ポポ諸島" : "ゆきやま →", kx, GROUND - 40, O);
    }

    // おちゃや: 赤い かさと えんだい
    function teahouse(cx) {
      R(cx - 1, GROUND - 60, 3, 60, O); R(cx, GROUND - 60, 1, 60, "#8a5428");
      ctx.fillStyle = O; ctx.beginPath(); ctx.moveTo(cx - 36, GROUND - 50); ctx.lineTo(cx, GROUND - 70); ctx.lineTo(cx + 36, GROUND - 50); ctx.fill();
      ctx.fillStyle = "#e83a3a"; ctx.beginPath(); ctx.moveTo(cx - 33, GROUND - 51); ctx.lineTo(cx, GROUND - 68); ctx.lineTo(cx + 33, GROUND - 51); ctx.fill();
      for (let k = -3; k <= 3; k++) R(cx + k * 9, GROUND - 60 + Math.abs(k) * 2.5, 1, 9 - Math.abs(k) * 2, "#b82a2a");
      // えんだい (赤い ぬのの ベンチ)
      R(cx - 30, GROUND - 14, 44, 4, O); R(cx - 29, GROUND - 13, 42, 2, "#e85a5a");
      R(cx - 27, GROUND - 10, 3, 10, O); R(cx + 9, GROUND - 10, 3, 10, O);
      // おだんご
      const dx = SX(214);
      R(dx, GROUND - 26, 1, 12, "#c8a060");
      for (const [k, c] of [[0, "#ffb0c8"], [1, "#ffffff"], [2, "#9ae07a"]]) { ell(dx + 0.5, GROUND - 24 + k * 4, 2.5, 2.2, O); ell(dx + 0.5, GROUND - 24 + k * 4, 2, 1.7, c); }
      R(dx + 8, GROUND - 19, 6, 5, O); R(dx + 9, GROUND - 18, 4, 3, "#6ab07a"); // おちゃ
    }

    function kousatsu(cx) { // たてふだ
      R(cx - 2, GROUND - 46, 4, 46, O); R(cx - 1, GROUND - 46, 2, 46, "#8a5428");
      R(cx - 22, GROUND - 52, 44, 26, O); R(cx - 21, GROUND - 51, 42, 24, "#f4e6c0");
      ctx.fillStyle = O; ctx.beginPath(); ctx.moveTo(cx - 26, GROUND - 52); ctx.lineTo(cx, GROUND - 60); ctx.lineTo(cx + 26, GROUND - 52); ctx.fill();
      for (let k = 0; k < 6; k++) R(cx + 14 - k * 6, GROUND - 48, 2, 18, "#6a5a4a");
    }

    function fence(cx) { // こわれた でんきの さく
      for (const d of [-14, 0, 14]) { R(cx + d - 2, GROUND - 34, 5, 34, O); R(cx + d - 1, GROUND - 33, 3, 33, "#8a8aa0"); }
      R(cx - 18, GROUND - 26, 36, 3, O); R(cx - 18, GROUND - 14, 36, 3, O);
      ctx.save(); ctx.translate(cx + 10, GROUND - 6); ctx.rotate(0.5); R(-14, -2, 28, 3, "#6a6a7a"); ctx.restore();
      if (Math.floor(st.t * 1.3) % 4 === 0) R(cx + 4, GROUND - 32, 2, 2, "#ffe878"); // パチッ (ちょっとだけ)
    }

    function drum(cx) { // ボムの たる
      ell(cx, GROUND - 14, 10, 14, O); R(cx - 9, GROUND - 26, 18, 25, "#8a5428");
      R(cx - 9, GROUND - 22, 18, 2, "#4a4a5a"); R(cx - 9, GROUND - 8, 18, 2, "#4a4a5a");
      ell(cx, GROUND - 26, 9, 3, "#a86a38");
      ell(cx, GROUND - 15, 4, 4, "#e8e8f0"); R(cx - 2, GROUND - 16, 1, 1, O); R(cx + 1, GROUND - 16, 1, 1, O); // ドクロ
    }

    function guardHouse(cx) { // ばんしょ (やくにんの こや)
      R(cx - 40, GROUND - 52, 80, 52, O); R(cx - 39, GROUND - 51, 78, 51, "#f4efe0");
      R(cx - 39, GROUND - 22, 78, 22, "#8a5428");
      ctx.fillStyle = O; ctx.beginPath(); ctx.moveTo(cx - 50, GROUND - 50); ctx.lineTo(cx, GROUND - 74); ctx.lineTo(cx + 50, GROUND - 50); ctx.fill();
      ctx.fillStyle = "#4a5a7a"; ctx.beginPath(); ctx.moveTo(cx - 46, GROUND - 51); ctx.lineTo(cx, GROUND - 71); ctx.lineTo(cx + 46, GROUND - 51); ctx.fill();
      ctx.fillStyle = "#ffffff"; ctx.beginPath(); ctx.moveTo(cx - 24, GROUND - 60); ctx.lineTo(cx, GROUND - 71); ctx.lineTo(cx + 24, GROUND - 60); ctx.fill();
      R(cx - 37, GROUND - 46, 18, 16, O); R(cx - 36, GROUND - 45, 16, 14, "#ffe8a8"); R(cx - 28, GROUND - 45, 1, 14, O); R(cx - 36, GROUND - 38, 16, 1, O);
      R(cx - 16, GROUND - 47, 54, 17, O); R(cx - 15, GROUND - 46, 52, 15, "#ffe8a8");
      text("ばんしょ", cx + 11, GROUND - 45, "#6a3a18");
    }

    // ポポの ぼうし (この ばめんだけの もの)
    function hat(kind, x, y) {
      if (kind === "kasa") { // すげがさ
        ctx.fillStyle = O; ctx.beginPath(); ctx.moveTo(x + 3, y + 7); ctx.lineTo(x + 16, y - 3); ctx.lineTo(x + 29, y + 7); ctx.fill();
        ctx.fillStyle = "#e8c070"; ctx.beginPath(); ctx.moveTo(x + 5, y + 6); ctx.lineTo(x + 16, y - 1); ctx.lineTo(x + 27, y + 6); ctx.fill();
        R(x + 9, y + 3, 14, 1, "#c89a48");
      } else if (kind === "knit") { // ニットぼう
        R(x + 10, y + 1, 13, 7, O); R(x + 11, y + 2, 11, 5, "#e83a4a"); R(x + 10, y + 6, 13, 3, O); R(x + 11, y + 6, 11, 2, "#ffffff");
        ell(x + 16.5, y, 3, 3, O); ell(x + 16.5, y, 2, 2, "#ffffff");
        for (let k = 0; k < 4; k++) R(x + 12 + k * 3, y + 3, 1, 3, "#ff7a8a");
      }
    }

    function popoGuy(n, sx, moving) {
      const name = moving ? (n.face > 0 ? "walk_right" : "walk_left") + (Math.floor(st.t * 6) % 2 ? 1 : 2) : "idle";
      const x = Math.round(sx - 16), y = GROUND - 32;
      ctx.drawImage(A.popoFrame(name, "s" + n.name + name, n.pal), x, y, 32, 32);
      if (n.gear) A.popoGear(ctx, n.gear, x, y);
      if (n.hat) hat(n.hat, x, y);
    }

    function drawNpc(n) {
      const sx = n.cx - st.cam;
      if (sx < -50 || sx > W + 50) return;
      const talking = st.talk && st.talk.who === n;
      const moving = !talking && n.range > 0;
      if (n.kind === "bomb") {
        const im = window.PopoChars && PopoChars.img("bomb", Math.floor(st.t * 4) % 2, n.face > 0);
        const hop = Math.abs(Math.sin(st.t * 6 + n.x)) * 4;
        if (im) ctx.drawImage(im, Math.round(sx - im.width / 2), Math.round(GROUND - im.height - hop));
        return;
      }
      if (n.kind === "dokuro") {
        // まいった たいちょう: すわりこんで ばんそうこう、パトランプは ゆっくり まわる
        const im = window.PopoChars && PopoChars.img("dokurobom", 0, p.x > n.cx);
        if (!im) return;
        const w = im.width * 1.5, h = im.height * 1.5;
        const x = Math.round(sx - w / 2), y = Math.round(GROUND - h + 3 + (talking ? 0 : Math.round(Math.sin(st.t * 1.5))));
        ctx.drawImage(im, x, y, w, h);
        R(x + w * 0.28, y + h * 0.22, 10, 4, O); R(x + w * 0.28 + 1, y + h * 0.22 + 1, 8, 2, "#ffd8a8"); R(x + w * 0.28 + 4, y + h * 0.22, 1, 4, "#e8b080");
        const lx = Math.round(sx), ly = y - 6, a = st.t * 2.5;
        ell(lx, ly + 2, 7, 6, O, Math.PI, 0); ell(lx, ly + 2, 6, 5, "#e83a3a", Math.PI, 0);
        R(lx - 6 + Math.round((Math.sin(a) + 1) * 5), ly - 2, 2, 3, "#ffffff");
        R(lx - 8, ly + 2, 16, 3, O); R(lx - 7, ly + 2, 14, 2, "#8a8aa0");
        // ためいきの あわ
        if (!talking) for (let k = 0; k < 2; k++) {
          const q = (st.t * 0.4 + k / 2) % 1;
          ctx.globalAlpha = 1 - q; ell(sx + (p.x > n.cx ? 22 : -22), y + 8 - q * 20, 2 + q * 2, 2 + q * 2, "#d8e4f4"); ctx.globalAlpha = 1;
        }
        return;
      }
      popoGuy(n, sx, moving);
    }

    function bubble(t) {
      const lines = t.lines[t.i].split("\n");
      ctx.font = JP_FONT;
      const w = Math.max(ctx.measureText(t.name).width, ...lines.map((l) => ctx.measureText(l).width)) + 16;
      const h = lines.length * 15 + 22;
      let bx = Math.round(t.x - st.cam - w / 2);
      bx = Math.max(4, Math.min(W - w - 4, bx));
      const by = Math.max(22, Math.round(GROUND - (t.high ? 54 : 34) - h - 30));
      R(bx - 1, by - 1, w + 2, h + 2, O);
      R(bx, by, w, h, "#ffffff");
      const tx = Math.max(bx + 6, Math.min(bx + w - 10, Math.round(t.x - st.cam)));
      R(tx - 1, by + h, 8, 2, O); R(tx, by + h + 2, 5, 2, O); R(tx + 1, by + h + 4, 2, 2, O);
      R(tx, by + h, 6, 1, "#ffffff"); R(tx + 1, by + h + 1, 4, 2, "#ffffff"); R(tx + 2, by + h + 3, 1, 1, "#ffffff");
      ctx.textBaseline = "top"; ctx.textAlign = "left";
      ctx.fillStyle = t.who && (t.who.kind === "bomb" || t.who.kind === "dokuro") ? "#6a6a8a" : "#c84a88";
      ctx.fillText(t.name, bx + 8, by + 4);
      ctx.fillStyle = O;
      lines.forEach((l, i) => ctx.fillText(l, bx + 8, by + 19 + i * 15));
      if (Math.floor(st.t * 3) % 2 === 0) { R(bx + w - 9, by + h - 6, 5, 2, "#c84a88"); R(bx + w - 8, by + h - 4, 3, 2, "#c84a88"); }
    }

    function drawPlayer() {
      const moving = !st.talk && (Input.held("left") || Input.held("right")) && p.ground;
      let frame = "idle";
      if (!p.ground) frame = "jump";
      else if (moving) frame = (p.face > 0 ? "walk_right" : "walk_left") + (Math.floor(p.walkT * 8) % 2 ? 1 : 2);
      ctx.drawImage(A.popoFrame(frame, "normal", null, !p.ground && p.face < 0), Math.round(p.x - st.cam - 16), Math.round(p.y - 32), 32, 32);
    }

    function draw() {
      drawSky();
      wall();
      ground();
      gate(112, "せきしょ", -1);
      gate(WORLD_W - 112, "せきしょ", 1);
      if (seen(246)) teahouse(SX(246));
      if (seen(400)) kousatsu(SX(400));
      if (seen(452)) fence(SX(452));
      if (seen(676)) drum(SX(676));
      if (seen(724, 100)) guardHouse(SX(744));
      for (const n of npcs) drawNpc(n);
      drawPlayer();
      if (!st.talk && p.ground) {
        const n = nearby();
        if (n) {
          const x = SX(n.x), by = Math.round(GROUND - (n.ref && n.ref.kind === "dokuro" ? 66 : 46) - Math.abs(Math.sin(st.t * 5)) * 3);
          R(x - 3, by - 11, 7, 15, O); R(x - 2, by - 10, 5, 8, "#ffd23a"); R(x - 2, by, 5, 3, "#ffd23a");
        }
      }
      if (st.talk) bubble(st.talk);
      R(0, 0, W, 18, "rgba(26,16,48,0.85)");
      text("ポポせきしょ", 8, 3, "#ffffff", "left");
      text("↑ か A で おはなし", W - 8, 3, "#ffd23a", "right");
      const fade = st.leaveT >= 0 ? Math.min(1, st.leaveT / 0.6) : Math.max(0, 1 - st.enterT / 0.4);
      if (fade > 0) R(0, 0, W, H, `rgba(255,255,255,${fade})`);
    }

    return { open, update, draw, GROUND, WORLD_W, get player() { return p; }, get state() { return st; } };
  }

  window.PopoSekisho = { create };
})();
