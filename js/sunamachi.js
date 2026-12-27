// ポポすなまち (ワールド 4 ポポさばくの まち)
// 4-1 を クリアすると、マップの 4-1 から ↓ で 行ける。オアシスの そばの 砂の まち。
// いまは 水が なくなって みんな こまっている。いどは からっぽ、ふんすいも カラカラ、ヤシの木も しおれている。
// 湊の オハナーちゃん & カビーン (カビーンの 上に さいている おはなが オハナーちゃん) も 水が なくて しおれそう。
// まちの 長の 話では、とおくの ピラミッドから ゴゴゴ… と 音が してから 水が 出なく なった らしい。
// 左はしか 右はしまで 歩くと マップへ もどる。
// 使い方 (game.js から): const s = PopoSunamachi.create({ ctx, W, H, A, Input, Snd })
//   s.open()  /  s.update(dt, tap) → true で 出ていく  /  s.draw()
(() => {
  "use strict";

  const JP_FONT = '12px "DotGothic16", "Hiragino Kaku Gothic ProN", "Hiragino Sans", "Noto Sans JP", "Meiryo", "IPAGothic", sans-serif';
  const WORLD_W = 960;
  const GROUND = 184;
  const GRAV = 900, JUMP = -300, SPEED = 90;
  const O = "#1a1030";

  // talk の 1 ぎょうは 文字 (name の ひとが 話す) か { n: 話す ひと, s: 文字 }
  const NPCS = [
    { x: 150, range: 0, kind: "popo", pal: { 0: "#ffa860", 2: "#d0602a" }, gear: "bandana", name: "もんばんの ポポ", tired: true,
      talk: ["ようこそ ポポすなまちへ…", "…ごめんポ、げんきが でないポ。", "いま この まちには\n水が ぜんぜん ないんだポ…"] },
    { x: 300, range: 40, speed: 22, kind: "popo", pal: { 0: "#9ae07a", 2: "#4a9a3a" }, name: "まちの 子ども",
      talk: ["のど かわいたポ〜…", "まえは オアシスで\nまいにち およいでたのに…", "また みんなで\nみずあそび したいポ！"] },
    { x: 380, range: 0, kind: "popo", pal: { 0: "#ffe06a", 2: "#d09a20" }, gear: "captain", name: "水やさんの ポポ",
      talk: ["いらっしゃい！ おいしい 水だポ！\n1ぱい 999コイン！", "……うそだポ。", "うる 水も もう\n1てきも ないポ…\nみせ じまいだポ〜。"] },
    { x: 560, range: 0, kind: "ohana", name: "オハナーちゃん",
      talk: [
        { n: "オハナーちゃん", s: "あら… ポポちゃん…\nこんにちは…" },
        { n: "オハナーちゃん", s: "水が なくて…\nわたし しおれちゃいそう…" },
        { n: "カビーン", s: "オハナーちゃんは ぼくの 上に\nさいている おはな なんだカビ！" },
        { n: "カビーン", s: "オハナーちゃんに 水を\nあげたいカビ…\nでも まちの 水が ないカビ…" },
        { n: "カビーン", s: "ポポ、おねがいカビ！\nまちに 水を とりもどして ほしいカビ！" },
      ] },
    { x: 650, range: 0, kind: "camel", name: "ラクダ",
      talk: ["ブフゥ〜…", "（のどが かわいて\nうごけない みたいだポ…）"] },
    { x: 760, range: 0, kind: "popo", pal: { 0: "#c8a0ff", 2: "#7a4ac8" }, gear: "lincoln", name: "まちの 長",
      talk: ["わしは この まちの 長じゃ。", "むかしは オアシスから\n水が こんこんと わきでて、\nゆたかな まち じゃった。", "ところが ある日、とおくの ピラミッドから\nゴゴゴ… と 大きな 音が してのう。", "それから 水が ぜんぜん\n出なく なって しまったのじゃ。", "ピラミッドに なにかが\nすみついたのかも しれん…"] },
    { x: 860, range: 0, kind: "popo", pal: { 0: "#a8e0ff", 2: "#4a8ac8" }, name: "たびびとの ポポ", lying: true,
      talk: ["み… みず…", "さばくを あるいて きたのに…\nこの まちにも 水が ないなんて…", "ポポ… あとは たのんだポ…\n（ぐう〜）"] },
  ];

  const ITEMS = [
    { kind: "well", x: 232, lines: ["いど だポ。のぞいて みると…", "そこまで カラカラだポ！\n小石を おとしたら\n「カツーン」って 音が したポ。"], sfx: "bump" },
    { kind: "jars", x: 440, lines: ["水がめ だポ。", "ぜんぶ からっぽ…\n1てきも のこってないポ。"] },
    { kind: "fountain", x: 486, lines: ["まちの まんなかの ふんすい だポ。", "ひびわれて カラカラ…\nまえは きれいな 水が\nふきでて いたんだって。"] },
  ];

  // ギラミッドを たおして 水が もどった あとの お話 (popo2.w4clear)
  const WET = {
    "もんばんの ポポ": ["ようこそ ポポすなまちへ！\n水の まち だポ！", "ポポの おかげで\nみんな げんき いっぱいポ！"],
    "まちの 子ども": ["わーい！ 水だ 水だ〜！", "ポポ、いっしょに\nみずあそび しよ〜！"],
    "水やさんの ポポ": ["いらっしゃい！\nつめたい 水だポ〜！", "きょうは とくべつ、\nポポは タダ だポ！"],
    "オハナーちゃん": [{ n: "オハナーちゃん", s: "ポポちゃん、ありがとう！\nお水、とっても おいしいわ！" }, { n: "カビーン", s: "オハナーちゃんが わらってるカビ〜！\nポポは ぼくらの ヒーローカビ！" }],
    "ラクダ": ["ブフゥ〜〜♪", "（おなか いっぱい 水を のんで\nごきげん みたいだポ！）"],
    "まちの 長": ["おお、えいゆう ポポよ！", "ギラミッドを たおして\n水を とりもどして くれたのじゃな！", "しかし クレインめ…\nつぎは なにを たくらんで おるのか…"],
    "たびびとの ポポ": ["ぷは〜っ！ いきかえったポ！", "ポポは いのちの おんじんだポ！\nつぎの たびも がんばるポ！"],
  };
  const WET_ITEM = {
    well: ["いど だポ。のぞいて みると…", "水が いっぱい！\nキラキラ してるポ〜！"],
    jars: ["水がめ だポ。", "どれも なみなみ\n水が はいってるポ！"],
    fountain: ["ふんすい だポ！", "ザバーッ！\nつめたくて きもちいいポ〜！"],
  };
  const wet = () => { try { return localStorage.getItem("popo2.w4clear") === "1"; } catch (e) { return false; } };

  function hash(a, b) {
    let h = (a * 374761393 + b * 668265263) | 0;
    h = (h ^ (h >>> 13)) * 1274126177;
    return ((h ^ (h >>> 16)) >>> 0) % 1000 / 1000;
  }

  function create(env) {
    const { ctx, W, H, A, Input, Snd } = env;
    const p = { x: 40, y: GROUND, vy: 0, face: 1, ground: true, walkT: 0 };
    const st = { t: 0, cam: 0, talk: null, leaveT: -1, enterT: 0 };
    const npcs = NPCS.map((n) => ({ ...n, cx: n.x, dir: 1, face: -1 }));

    function open() {
      p.x = 30; p.y = GROUND; p.vy = 0; p.face = 1; p.ground = true;
      st.t = 0; st.talk = null; st.leaveT = -1; st.enterT = 0;
      st.cam = 0;
      Snd.playMusic("sunamachi");
    }

    // まほうの 水: 1 = もっている、2 = オハナーちゃんに あげた (js/shiro.js)
    function mizu() { try { return localStorage.getItem("popo2.mizu"); } catch (e) { return null; } }
    function setMizu(v) { try { localStorage.setItem("popo2.mizu", v); } catch (e) { /* storage unavailable */ } }

    function nearby() {
      let best = null, bd = 30;
      const pick = (d, max, o) => { if (d < max && d < bd) { bd = d; best = o; } };
      for (const n of npcs) pick(Math.abs(n.cx - p.x), n.kind === "camel" || n.kind === "ohana" ? 30 : 24, { kind: "npc", ref: n, x: n.cx });
      for (const it of ITEMS) pick(Math.abs(it.x - p.x), it.kind === "fountain" ? 26 : 18, { kind: "item", ref: it, x: it.x });
      return best;
    }

    function startTalk(target) {
      if (target.kind === "item") {
        const it = target.ref;
        Snd.play((!wet() && it.sfx) || "select");
        st.talk = { who: null, name: "ポポ", lines: wet() ? WET_ITEM[it.kind] : it.lines, i: 0, x: it.x };
        return;
      }
      const who = target.ref;
      let lines = wet() ? WET[who.name] || who.talk : who.talk;
      if (who.kind === "ohana" && mizu() === "1") { // お城で もらった まほうの 水を あげる
        setMizu("2");
        st.joy = 2.5;
        Snd.play("powerup");
        lines = [{ n: "ポポ", s: "オハナーちゃん、\n「まほうの 水」だポ！" }, { n: "オハナーちゃん", s: "ごく ごく…\nわあ、げんきが でてきた！" }, { n: "オハナーちゃん", s: "ポポちゃん、だいすき！\nありがとう！" }, { n: "カビーン", s: "オハナーちゃんが さいたカビ〜！\nポポ、ありがとうカビ！！" }];
      } else if (who.kind === "ohana" && mizu() === "2" && !wet()) lines = [{ n: "オハナーちゃん", s: "ポポちゃん、こんにちは！\nわたし、とっても げんきよ！" }, { n: "カビーン", s: "つぎは まちの みんなに\n水を とりもどすカビ！" }];
      Snd.play("select");
      st.talk = { who, name: who.name, lines, i: 0, x: target.x, high: who.kind === "camel" || who.kind === "ohana" };
      who.face = p.x < target.x ? -1 : 1;
    }

    function update(dt, tap) {
      st.t += dt;
      st.enterT += dt;
      if (st.leaveT >= 0) {
        st.leaveT += dt;
        return st.leaveT > 0.6;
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
      if (p.x < 6 || p.x > WORLD_W - 6) {
        p.x = Math.max(6, Math.min(WORLD_W - 6, p.x));
        if (st.enterT > 0.5) { st.leaveT = 0; Snd.stopMusic(); }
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

    // あつい 空、ぎらぎらの お日さま、とおくの ピラミッド (てっぺんで あやしい 目が ひかる)
    function drawSky() {
      const bands = wet() ? ["#5ab0f0", "#78c0f0", "#98d0f0", "#bce0ec", "#f0e8c8"] : ["#e8a04a", "#f0b45a", "#f6c870", "#f8d88a", "#fae4a4"];
      const bh = Math.ceil(130 / bands.length);
      bands.forEach((c, i) => R(0, i * bh, W, bh, c));
      const sx = 300 - st.cam * 0.05;
      for (const [r, a] of [[30, 0.12], [22, 0.22], [16, 0.4]]) { ctx.fillStyle = `rgba(255,250,210,${a})`; ctx.beginPath(); ctx.arc(sx, 34, r, 0, Math.PI * 2); ctx.fill(); }
      ell(sx, 34, 11, 11, "#fffbe0");
      // かげろう (ゆらゆら)
      for (let i = 0; i < 6; i++) {
        const y = 104 + i * 4;
        ctx.fillStyle = "rgba(255,255,255,0.12)";
        ctx.fillRect(0, y + Math.sin(st.t * 3 + i) * 1.5, W, 1);
      }
      // とおくの 砂丘と ピラミッド
      const mo = st.cam * 0.15;
      ctx.fillStyle = "#e0b070";
      ctx.beginPath(); ctx.moveTo(0, 130);
      for (let x = 0; x <= W; x += 4) ctx.lineTo(x, 112 + Math.sin((x + mo) * 0.02) * 6);
      ctx.lineTo(W, 130); ctx.fill();
      const px = 700 - st.cam * 0.2;
      for (let y = 0; y < 50; y++) {
        const w = Math.round(y * 1.05);
        R(px - w, 72 + y, w, 1, y % 6 === 5 ? "#c89a58" : "#d8ac68");
        R(px, 72 + y, w + 1, 1, y % 6 === 5 ? "#9a7238" : "#ae8448");
      }
      if (wet()) { // ピラミッドの 水ばしらと にじ
        for (let k = 0; k < 5; k++) { ctx.strokeStyle = ["#ff8a8a", "#ffc86a", "#fff08a", "#8ae0a0", "#8ab8ff"][k]; ctx.globalAlpha = 0.5; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(px - 60, 122, 74 - k * 3, Math.PI, 0); ctx.stroke(); ctx.globalAlpha = 1; }
        R(px - 1, 58, 3, 16, "#8ad8ff"); for (let k = 0; k < 8; k++) { const q = (st.t * 0.8 + k / 8) % 1; R(px + (k % 2 ? 1 : -1) * q * 14, 57 + q * q * 26, 1, 2, "#c8f4ff"); }
      } else if (Math.floor(st.t * 0.8) % 3 === 0) { R(px - 2, 84, 5, 2, "#ffffff"); R(px, 84, 1, 2, "#3aa85a"); } // ギラリ
      // まちの うしろの 砂の かべ
      R(0, 124, W, GROUND - 124, "#e8c088");
      for (let i = Math.floor(st.cam / 24); i < Math.floor(st.cam / 24) + W / 24 + 2; i++) {
        const x = i * 24 - st.cam;
        R(x, 124, 1, GROUND - 124, "#d4a868");
      }
    }

    // つちの いえ: まるい まどと 日よけ、やねの 上の まるい ドーム
    function house(cx, w, h, awn, dome) {
      if (!seen(cx, w)) return;
      const x = SX(cx) - w / 2, y = GROUND - h;
      R(x - 1, y - 1, w + 2, h + 1, O); R(x, y, w, h, "#e8c08a"); R(x, y, w, 3, "#f8d8a8");
      R(x + w - 6, y, 6, h, "#d4a870");
      if (dome) { ell(x + w / 2, y, w * 0.28 + 1, w * 0.22 + 1, O, Math.PI, 0); ell(x + w / 2, y, w * 0.28, w * 0.22, "#f0d0a0", Math.PI, 0); R(x + w / 2, y - w * 0.22 - 5, 1, 5, O); }
      // とびら
      ell(x + w * 0.3, y + h - 16, 7, 7, O, Math.PI, 0); R(x + w * 0.3 - 7, y + h - 16, 14, 16, O); R(x + w * 0.3 - 5, y + h - 15, 10, 15, "#7a4a28");
      // まど
      for (const k of [0.66]) { ell(x + w * k, y + 18, 5, 6, O); ell(x + w * k, y + 18, 4, 5, "#3a2418"); }
      // 日よけ
      if (awn) {
        for (let i = 0; i < 6; i++) R(x + w * 0.5 + i * 5, y + h - 34, 5, 7, i % 2 ? "#ffffff" : awn);
        R(x + w * 0.5, y + h - 35, 30, 1, O);
        for (let i = 0; i < 6; i++) R(x + w * 0.5 + i * 5 + 1, y + h - 27, 3, 2, i % 2 ? "#ffffff" : awn);
      }
    }

    // しおれた ヤシの木 (はっぱが ちゃいろく たれさがる)
    function palm(cx) {
      if (!seen(cx)) return;
      const x = SX(cx);
      for (let k = 0; k < 40; k++) R(x + Math.sin(k * 0.08) * 3, GROUND - k, 4, 1, k % 4 === 0 ? "#6a4a28" : "#8a6a3a");
      const green = wet();
      const tx = x + Math.sin(40 * 0.08) * 3 + 2, ty = GROUND - 40;
      for (const a of [-2.6, -2.2, -0.9, -0.5, 1.6]) {
        for (let k = 0; k < 16; k++) {
          const dx = Math.cos(a) * k * (green ? 1.2 : 1), dy = green ? Math.sin(a) * k * 0.7 + k * k * 0.045 - 2 : Math.sin(a) * k * 0.4 + k * k * 0.07;
          R(tx + dx, ty + dy, 2, 2, green ? (k % 3 ? "#3aa84a" : "#7ad86a") : k > 10 ? "#a88a4a" : "#7a8a3a");
        }
      }
    }

    function well(cx) {
      const x = SX(cx);
      ell(x, GROUND - 10, 16, 6, O); R(x - 16, GROUND - 20, 32, 14, O); R(x - 15, GROUND - 19, 30, 13, "#b89a7a");
      for (let k = 0; k < 4; k++) R(x - 15 + k * 8, GROUND - 19, 1, 13, "#8a7458");
      R(x - 15, GROUND - 13, 30, 1, "#8a7458");
      ell(x, GROUND - 20, 15, 5, O); ell(x, GROUND - 20, 13, 4, wet() ? "#3aa8e8" : "#2a1a10"); if (wet()) R(x - 7 + Math.sin(st.t * 2) * 3, GROUND - 21, 7, 1, "#c8f4ff");
      R(x - 14, GROUND - 44, 3, 25, O); R(x + 12, GROUND - 44, 3, 25, O); R(x - 14, GROUND - 46, 29, 4, O); R(x - 13, GROUND - 45, 27, 2, "#8a5428");
      R(x - 1, GROUND - 42, 1, 14, "#c8a878"); // つな
      R(x - 4, GROUND - 28, 8, 6, O); R(x - 3, GROUND - 27, 6, 4, "#8a5428"); // からっぽの おけ
    }

    function jars(cx) {
      const x = SX(cx);
      for (const [dx, s] of [[-12, 1], [0, 1.2], [12, 0.9]]) {
        const h = 14 * s;
        ell(x + dx, GROUND - h / 2, 6 * s + 1, h / 2 + 1, O); ell(x + dx, GROUND - h / 2, 6 * s, h / 2, "#c86a3a");
        R(x + dx - 3 * s, GROUND - h - 2, 6 * s, 3, O); R(x + dx - 2 * s, GROUND - h - 1, 4 * s, 2, "#a84a2a");
        R(x + dx - 3 * s, GROUND - h * 0.7, 2, 3, "#e88a5a");
        if (wet()) { R(x + dx - 2 * s, GROUND - h - 2, 4 * s, 1, "#5ac8ff"); }
      }
    }

    // かれた ふんすい (ひびわれ)
    function fountain(cx) {
      const x = SX(cx);
      ell(x, GROUND - 6, 34, 9, O); ell(x, GROUND - 7, 32, 8, "#c8b090");
      ell(x, GROUND - 8, 27, 5, wet() ? "#3aa8e8" : "#b49a78");
      ctx.strokeStyle = wet() ? "#a8e8ff" : "#8a7458"; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(x - 20, GROUND - 8); ctx.lineTo(x - 12, GROUND - 6); ctx.lineTo(x - 6, GROUND - 10); ctx.lineTo(x + 4, GROUND - 7); ctx.lineTo(x + 14, GROUND - 9); ctx.lineTo(x + 20, GROUND - 7); ctx.stroke();
      R(x - 4, GROUND - 34, 8, 26, O); R(x - 3, GROUND - 33, 6, 25, "#d8c0a0"); R(x - 3, GROUND - 33, 2, 25, "#f0dcc0");
      ell(x, GROUND - 35, 9, 4, O); ell(x, GROUND - 35, 8, 3, "#d8c0a0");
      if (wet()) { // ザバーッ!
        R(x - 2, GROUND - 58, 4, 22, "#8ad8ff"); R(x - 1, GROUND - 60, 2, 24, "#e8faff");
        for (let k = 0; k < 22; k++) { const q = (st.t * 0.9 + k / 22) % 1, d = k % 2 ? 1 : -1; R(x + d * q * (14 + k % 5 * 3), GROUND - 60 - Math.sin(q * Math.PI) * 10 + q * q * 50, 2, 3, k % 3 ? "#5ac8ff" : "#d8f8ff"); }
      } else if (Math.floor(st.t * 1.5) % 5 === 0) { R(x - 1, GROUND - 40, 2, 2, "#8ac8ff"); } // ぽたっ… (1 てきだけ)
    }

    function gateSign(cx, label) {
      if (!seen(cx)) return;
      const x = SX(cx);
      R(x - 30, GROUND - 70, 6, 70, O); R(x - 29, GROUND - 69, 4, 69, "#a8784a");
      R(x + 24, GROUND - 70, 6, 70, O); R(x + 25, GROUND - 69, 4, 69, "#a8784a");
      R(x - 40, GROUND - 82, 80, 18, O); R(x - 39, GROUND - 81, 78, 16, "#f0d098");
      text(label, x, GROUND - 80, "#6a3a18");
    }

    function camel(sx, talking) {
      const x = Math.round(sx), y = GROUND;
      const b = talking ? 0 : Math.round(Math.sin(st.t * 1.2));
      const C = "#d8a060", D = "#a87038", L = "#f0c080";
      // 4 本の 足 (ほそくて ながい)
      for (const [lx, far] of [[-12, 1], [10, 1], [-15, 0], [7, 0]]) { R(x + lx - 1, y - 18, 5, 18, O); R(x + lx, y - 17, 3, 16, far ? D : C); R(x + lx - 1, y - 2, 6, 2, O); }
      // からだ と こぶ 2 つ
      ell(x - 2, y - 24, 20, 9, O); ell(x - 2, y - 24, 19, 8, C);
      ell(x - 9, y - 31, 7, 7, O); ell(x - 9, y - 31, 6, 6, C); ell(x + 5, y - 30, 7, 7, O); ell(x + 5, y - 30, 6, 6, C);
      R(x - 14, y - 34, 4, 2, L); R(x + 1, y - 33, 4, 2, L);
      R(x + 17, y - 26, 2, 8, O); // しっぽ
      // くび (前へ のびて、のどが かわいて あたまが さがる)
      for (const line of [true, false]) for (let k = 0; k < 12; k++) { const nx = x - 20 - k * 0.9, ny = y - 26 + k * 0.6 + (k > 6 ? (k - 6) * 0.8 : 0) + b * (k / 12); if (line) R(nx - 1, ny - 3, 6, 7, O); else R(nx, ny - 2, 4, 5, C); }
      const hx = x - 33, hy = y - 13 + b;
      ell(hx, hy, 8, 5, O); ell(hx, hy, 7, 4, C);
      ell(hx - 6, hy + 1, 3, 3, O); ell(hx - 6, hy + 1, 2, 2, L); // はな さき
      R(hx - 1, hy - 2, 3, 1, O); // とじた 目 (ぐったり)
      R(hx + 3, hy - 6, 2, 3, O); // みみ
      if (!talking) { const q = (st.t * 0.5) % 1; ctx.globalAlpha = 1 - q; ell(hx - 10 - q * 6, hy - q * 8, 2 + q * 2, 1.5 + q, "#ffffff"); ctx.globalAlpha = 1; }
    }

    // オハナーちゃん & カビーン: おはなの ところを くたっと まげて しおれさせる
    // オハナーちゃんの かわいい 女の子の かお (もとの 絵の 上に かきなおす)
    let cuteImg = null;
    function cuteOhana() {
      if (cuteImg) return cuteImg;
      const src = window.PopoChars && PopoChars.img("ohana", 0);
      if (!src) return null;
      const c = document.createElement("canvas");
      c.width = src.width; c.height = src.height;
      const g = c.getContext("2d");
      g.drawImage(src, 0, 0);
      const P = (x, y, w, h, col) => { g.fillStyle = col; g.fillRect(x, y, w, h); };
      const Y = "#ffd23a", K = "#1a1020";
      // まえの かおを けす (きいろで ぬる)
      P(14, 8, 8, 6, Y); P(13, 8, 1, 4, Y); P(22, 8, 1, 4, Y);
      // たてながの 目 (黒い たて 1 れつ)
      for (const ex of [15, 20]) P(ex, 7, 1, 4, K);
      // ほっぺ (ピンク)
      P(13, 11, 2, 1, "#ff8ab0"); P(21, 11, 2, 1, "#ff8ab0");
      // まつげ (目の そとがわの 上に 1 本ずつ)
      P(14, 6, 1, 1, K); P(13, 5, 1, 1, K); P(21, 6, 1, 1, K); P(22, 5, 1, 1, K);
      // V の 形の 口
      P(16, 12, 1, 1, "#a8283a"); P(17, 13, 2, 1, "#a8283a"); P(19, 12, 1, 1, "#a8283a");
      // あたまの ピンクの リボン
      const RB = "#ff69b4", RD = "#c83a88";
      P(24, 1, 3, 4, K); P(29, 1, 3, 4, K); P(27, 2, 2, 2, K);
      P(25, 2, 2, 2, RB); P(30, 2, 1, 2, RB); P(29, 2, 1, 2, RD); P(27, 2, 2, 1, RD);
      P(25, 2, 1, 1, "#ffd0e8");
      cuteImg = c;
      return c;
    }

    function ohana(sx, talking) {
      const im = cuteOhana();
      if (!im) return;
      const x = Math.round(sx - im.width / 2), y = GROUND - im.height;
      const cut = 21; // ここより 上が おはな
      if (mizu() === "2" || wet()) { // 水を のんで げんき!
        const hop = Math.round(Math.abs(Math.sin(st.t * 3)) * 2);
        ctx.drawImage(im, x, y - hop);
        if (Math.floor(st.t * 3) % 2) { R(x + 2, y + 4 - hop, 1, 3, "#ffffff"); R(x + 1, y + 5 - hop, 3, 1, "#ffffff"); }
        for (let k = 0; k < 3; k++) { const q = (st.t * 0.5 + k / 3) % 1; ctx.globalAlpha = 1 - q; R(x - 4 + k * 20, y + 10 - q * 24, 2, 2, "#ff8ab8"); R(x - 1 + k * 20, y + 10 - q * 24, 2, 2, "#ff8ab8"); R(x - 4 + k * 20, y + 12 - q * 24, 5, 1, "#ff8ab8"); R(x - 3 + k * 20, y + 13 - q * 24, 3, 1, "#ff8ab8"); ctx.globalAlpha = 1; }
        return;
      }
      ctx.drawImage(im, 0, cut, im.width, im.height - cut, x, y + cut, im.width, im.height - cut);
      // しおれて おはなが よこに たれる (ドットが くずれない ように まわさず ずらす)
      const dx = talking ? 2 : 4 + (Math.sin(st.t * 1.3) > 0.6 ? 1 : 0), dy = talking ? 1 : 3;
      ctx.drawImage(im, 0, 0, im.width, cut, x + dx, y + dy, im.width, cut);
      R(x + 18, y + cut - 2 + dy - 1, 2, 3 - dy + 2, "#3aa85a"); // まがった くき
      // あせ
      const q = (st.t * 0.8) % 1;
      R(x + 30, y + 6 + q * 6, 2, 3, "#8ac8ff");
    }

    // たおれている たびびと
    function lyingPopo(n, sx) {
      const im = A.popoFrame("idle", "sl" + n.name, n.pal);
      ctx.save();
      ctx.translate(Math.round(sx), GROUND - 6);
      ctx.rotate(-Math.PI / 2);
      ctx.drawImage(im, -16, -16, 32, 32);
      ctx.restore();
      const q = (st.t * 0.6) % 1;
      ctx.globalAlpha = 1 - q;
      text("z", sx + 14 + q * 6, GROUND - 22 - q * 12, "#ffffff");
      ctx.globalAlpha = 1;
    }

    function popoGuy(n, sx, moving) {
      const name = moving ? (n.face > 0 ? "walk_right" : "walk_left") + (Math.floor(st.t * 6) % 2 ? 1 : 2) : "idle";
      const x = Math.round(sx - 16), y = GROUND - 32 + (wet() ? -Math.round(Math.abs(Math.sin(st.t * 5 + n.x)) * 5) : n.tired ? 1 : 0);
      ctx.drawImage(A.popoFrame(name, "sm" + n.name + name, n.pal), x, y, 32, 32);
      if (n.gear) A.popoGear(ctx, n.gear, x, y);
      if ((n.tired || n.range) && !wet()) { // あせ
        const q = (st.t * 0.9 + n.x) % 1;
        R(x + 26, y + 6 + q * 5, 2, 3, "#8ac8ff");
      }
    }

    function drawNpc(n) {
      const sx = n.cx - st.cam;
      if (sx < -60 || sx > W + 60) return;
      const talking = st.talk && st.talk.who === n;
      if (n.kind === "camel") return camel(sx, talking);
      if (n.kind === "ohana") return ohana(sx, talking);
      if (n.lying && !wet()) return lyingPopo(n, sx);
      popoGuy(n, sx, !talking && n.range > 0);
    }

    function bubble(t) {
      const ln = t.lines[t.i];
      const name = typeof ln === "string" ? t.name : ln.n;
      const lines = (typeof ln === "string" ? ln : ln.s).split("\n");
      ctx.font = JP_FONT;
      const w = Math.max(ctx.measureText(name).width, ...lines.map((l) => ctx.measureText(l).width)) + 16;
      const h = lines.length * 15 + 22;
      let bx = Math.round(t.x - st.cam - w / 2);
      bx = Math.max(4, Math.min(W - w - 4, bx));
      const by = Math.max(22, Math.round(GROUND - (t.high ? 50 : 34) - h - 26));
      R(bx - 1, by - 1, w + 2, h + 2, O);
      R(bx, by, w, h, "#ffffff");
      const tx = Math.max(bx + 6, Math.min(bx + w - 10, Math.round(t.x - st.cam)));
      R(tx - 1, by + h, 8, 2, O); R(tx, by + h + 2, 5, 2, O); R(tx + 1, by + h + 4, 2, 2, O);
      R(tx, by + h, 6, 1, "#ffffff"); R(tx + 1, by + h + 1, 4, 2, "#ffffff"); R(tx + 2, by + h + 3, 1, 1, "#ffffff");
      ctx.textBaseline = "top"; ctx.textAlign = "left";
      ctx.fillStyle = name === "カビーン" ? "#c8582a" : name === "オハナーちゃん" ? "#d0a000" : name === "ラクダ" ? "#a87038" : "#c84a88";
      ctx.fillText(name, bx + 8, by + 4);
      ctx.fillStyle = O;
      lines.forEach((l, i) => ctx.fillText(l, bx + 8, by + 19 + i * 15));
      if (Math.floor(st.t * 3) % 2 === 0) { R(bx + w - 9, by + h - 6, 5, 2, "#c84a88"); R(bx + w - 8, by + h - 4, 3, 2, "#c84a88"); }
    }

    function ground() {
      R(0, GROUND, W, H - GROUND, "#e8b868");
      for (let i = Math.floor(st.cam / 3); i < Math.floor(st.cam / 3) + W / 3 + 2; i++) {
        const wx = i * 3;
        R(wx - st.cam, GROUND + 3 + Math.floor(hash(i, 3) * 36), 2, 1, hash(i, 4) < 0.5 ? "#c89048" : "#fad898");
      }
      R(0, GROUND, W, 2, "#c89048");
      if (wet()) { // みずたまりと くさと おはな
        for (let i = Math.floor(st.cam / 44); i < st.cam / 44 + W / 44 + 1; i++) {
          const x = i * 44 + hash(i, 7) * 26 - st.cam;
          for (let k = 0; k < 4; k++) R(x + k * 3, GROUND - 3 - k % 2 * 2, 1, 5 + k % 2 * 2, "#4ab84a");
          if (i % 2) { R(x + 5, GROUND - 7, 3, 3, i % 4 === 1 ? "#ff8ac8" : "#ffe14a"); R(x + 6, GROUND - 6, 1, 1, "#ffffff"); }
          if (i % 3 === 0) { ell(x + 20, GROUND + 20, 15, 4, "#5ab8e8"); R(x + 12, GROUND + 19, 8, 1, "#d8f8ff"); }
        }
        return;
      }
      // ひびわれ (かわいた 地面)
      ctx.strokeStyle = "#b8803a"; ctx.lineWidth = 1;
      for (let i = Math.floor(st.cam / 70); i < Math.floor(st.cam / 70) + W / 70 + 2; i++) {
        const x = i * 70 + hash(i, 5) * 30 - st.cam, y = GROUND + 10 + hash(i, 6) * 20;
        ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + 6, y + 3); ctx.lineTo(x + 10, y + 1); ctx.lineTo(x + 16, y + 4); ctx.moveTo(x + 6, y + 3); ctx.lineTo(x + 7, y + 8); ctx.stroke();
      }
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
      house(110, 70, 64, null, true);
      house(380, 76, 70, "#e83a4a", false);
      house(620, 64, 58, null, true);
      house(770, 84, 78, "#3a8ad8", true);
      house(900, 60, 54, null, false);
      palm(196); palm(530); palm(700); palm(930);
      ground();
      gateSign(60, "ポポすなまち");
      if (seen(232)) well(232);
      if (seen(440)) jars(440);
      if (seen(486)) fountain(486);
      for (const n of npcs) drawNpc(n);
      drawPlayer();
      if (!st.talk && p.ground) {
        const n = nearby();
        if (n) {
          const tall = n.ref && (n.ref.kind === "ohana" || n.ref.kind === "camel");
          const x = SX(n.x), by = Math.round(GROUND - (tall ? 60 : 46) - Math.abs(Math.sin(st.t * 5)) * 3);
          R(x - 3, by - 11, 7, 15, O); R(x - 2, by - 10, 5, 8, "#ffd23a"); R(x - 2, by, 5, 3, "#ffd23a");
        }
      }
      if (st.talk) bubble(st.talk);
      R(0, 0, W, 18, "rgba(26,16,48,0.85)");
      text("ポポすなまち", 8, 3, "#ffffff", "left");
      text("↑ か A で おはなし", W - 8, 3, "#ffd23a", "right");
      const fade = st.leaveT >= 0 ? Math.min(1, st.leaveT / 0.6) : Math.max(0, 1 - st.enterT / 0.4);
      if (fade > 0) R(0, 0, W, H, `rgba(255,255,255,${fade})`);
    }

    // ムービーで つかう: まちの けしきだけ (ポポと もじは なし)
    function scene(cam, t) {
      st.cam = Math.max(0, Math.min(WORLD_W - W, cam)); st.t = t; st.talk = null;
      drawSky();
      house(110, 70, 64, null, true); house(380, 76, 70, "#e83a4a", false); house(620, 64, 58, null, true); house(770, 84, 78, "#3a8ad8", true); house(900, 60, 54, null, false);
      palm(196); palm(530); palm(700); palm(930);
      ground(); gateSign(60, "ポポすなまち");
      if (seen(232)) well(232);
      if (seen(440)) jars(440);
      if (seen(486)) fountain(486);
      for (const n of npcs) drawNpc(n);
    }

    return { open, update, draw, scene, GROUND, WORLD_W, get player() { return p; }, get state() { return st; }, get ohanaImg() { return cuteOhana(); } };
  }

  window.PopoSunamachi = { create };
})();
