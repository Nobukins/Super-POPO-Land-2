// ポポくもむら (ワールド 5 ポポそらじまの 村)
// 5-1 を クリアすると、マップの 5-2 から ↑ で 行ける。雲の 上に うかぶ 村。
// 5-3 の あと: 白い 雲に もどった ゴロゴロ大王が すんでいる。5-6 の あと: かみなりが やんで にじが 出る。メタルポポも 村で はたらく
// あそび: ぽよんぽよん はずむ 雲で ほしのかけらを 5 こ あつめる (はじめの 1 回は 3UP)。ふうせんを もらうと ふわふわ とべる
// 左はしか 右はしまで 歩くと マップへ もどる。
// 使い方 (game.js から): const s = PopoKumomura.create({ ctx, W, H, A, Input, Snd, gift })
//   s.open()  /  s.update(dt, tap) → true で 出ていく  /  s.draw()
(() => {
  "use strict";
  const JP_FONT = '12px "DotGothic16", "Hiragino Kaku Gothic ProN", "Hiragino Sans", "Noto Sans JP", "Meiryo", "IPAGothic", sans-serif';
  const WORLD_W = 1290, GROUND = 184, GRAV = 900, JUMP = -300, SPEED = 90, O = "#1a1030";
  // のれる 雲 [左, 右, 高さ, はずむ?]
  const CLOUDS = [[232, 284, 172, true], [312, 372, 112], [722, 774, 172, true], [796, 852, 114], [876, 932, 72]];
  const STARS = [[258, 66], [342, 88], [748, 66], [824, 90], [904, 46]];

  // talk: いつも / clear: 5-6 の あと。from: w5done が この 数に なったら 出てくる
  const NPCS = [
    { x: 156, range: 0, pal: { 0: "#8ad8ff", 2: "#3a8ac8" }, name: "もんばんの ポポ",
      talk: ["ようこそ ポポくもむらへ！\n雲の 上の 村だポ。", "下を 見ちゃ だめだポ。\n目が まわるポ〜。", "あっちの かみなり雲が\nこわくて、みんな\nドキドキ してるんだポ…"],
      clear: ["ようこそ ポポくもむらへ！", "かみなりが やんで\nにじが 出たポ！\nポポの おかげだポ〜！"] },
    { x: 420, range: 0, pal: { 0: "#ffc0dc", 2: "#d87aa8" }, name: "せんたくの おばさん",
      talk: ["おせんたくを ほすと、\nすぐ かみなりと 雨が\nくるのよ。", "メタルポポが おしろで\nかみなりを よんでるんですって。\nこまっちゃうわ〜。"],
      clear: ["見て！ おせんたくが\nカラッと かわいたわ〜！", "おひさまの においが するポ！\n…って、みんな いうのよ。"] },
    { x: 580, range: 0, pal: { 0: "#ffb060", 2: "#d06a2a" }, name: "ふうせんやさん", shop: true,
      talk: ["ふうせん いかがポ〜！\nポポには サービスだポ！", "もって ジャンプして、\nA を おしつづけると\nふわふわ とべるポ！"] },
    { x: 672, range: 14, speed: 26, pal: { 0: "#fff07a", 2: "#d8a82a" }, name: "ほしあつめの 子ども", stars: true, talk: [] },
    { x: 1000, range: 0, kind: "moko", from: 3, name: "もこもこ大王",
      talk: ["もこ〜。まえは ゴロゴロ大王\nだった もこ。", "おこるのを やめたら、\nからだが 白く なったもこ。\nふわふわで きもちいいもこ〜。"] },
    { x: 1086, range: 0, kind: "pata", name: "パタの カップル", // むらさきの パタと、ピンクの パタ (メス)
      talk: [{ n: "パタ (メス)", s: "パタパタ〜♪\nわたしたち、\nラブラブなの！" }, { n: "パタ", s: "て、てれるパタ…\nでも だいすきパタ！" }, { n: "パタ (メス)", s: "かみなりが やんだら、\nふたりで にじを\n見に いきたいな〜。" }],
      clear: [{ n: "パタ (メス)", s: "見て、にじよ！\nとっても きれい〜！" }, { n: "パタ", s: "き、きみの ほうが\nきれいパタ…！" }, { n: "パタ (メス)", s: "きゃ〜っ！\nだいすき〜♪" }] },
    { x: 1150, range: 0, kind: "metal", from: 6, name: "メタルポポ",
      talk: ["ガガガ… デンチ ヲ\nカエテ モラッタ。", "イマハ 村ノ デンキ ヲ\nツクッテ イル。", "ポポ… アリガトウ。\nガガガ。"] },
    { x: 1212, range: 0, pal: { 0: "#d0d8e8", 2: "#8090b0" }, gear: "lincoln", name: "村の 長",
      talk: ["わしが 村の 長じゃ。", "5-6の おしろには\nメタルポポが おる。\nふんでも カキーンじゃ。", "じゃが 金ぞくは\nかみなりを ひきよせる。\nよーく かんがえるのじゃ！"],
      clear: ["ポポよ、よくぞ\nかみなりを とめてくれた！", "あの メタルポポも\nなおして やったら、\nいい やつ じゃったわい。"] },
  ];

  const get = (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } };
  const set = (k, v) => { try { localStorage.setItem(k, v); } catch (e) { /* storage unavailable */ } };
  const done = () => Number(get("popo2.w5done")) || 0;
  const hash = (a, b) => { let h = (a * 374761393 + b * 668265263) | 0; h = (h ^ (h >>> 13)) * 1274126177; return ((h ^ (h >>> 16)) >>> 0) % 1000 / 1000; };

  function create(env) {
    const { ctx, W, H, A, Input, Snd } = env;
    const p = { x: 40, y: GROUND, vx: 0, vy: 0, face: 1, ground: true, walkT: 0, balloon: false };
    const st = { t: 0, cam: 0, talk: null, leaveT: -1, enterT: 0, got: [], squish: [], clear: false, given: false };
    let npcs = [];

    function open() {
      const d = done();
      npcs = NPCS.filter((n) => !n.from || d >= n.from).map((n) => ({ ...n, cx: n.x, dir: 1, face: -1 }));
      Object.assign(p, { x: 30, y: GROUND, vx: 0, vy: 0, face: 1, ground: true, balloon: false });
      Object.assign(st, { t: 0, talk: null, leaveT: -1, enterT: 0, cam: 0, got: STARS.map(() => false), squish: CLOUDS.map(() => 0), clear: d >= 6, given: false });
      Snd.playMusic("kumomura");
    }
    const count = () => st.got.filter(Boolean).length;
    function nearby() {
      if (p.y < GROUND) return null;
      let best = null, bd = 30;
      for (const n of npcs) { const d = Math.abs(n.cx - p.x); if (d < bd && d < (n.kind ? 30 : 24)) { bd = d; best = n; } }
      return best;
    }
    function startTalk(n) {
      n.face = p.x < n.cx ? -1 : 1;
      Snd.play("select");
      let lines = (st.clear && n.clear) || n.talk;
      if (n.shop) { if (p.balloon) lines = ["ふうせんで 空の おさんぽ、\nいってらっしゃいポ〜！"]; else { p.balloon = true; Snd.play("powerup"); } }
      if (n.stars) {
        const c = count();
        if (c < 5) lines = ["空から おちた ほしのかけらを\nあつめてるの！\nぜんぶで 5こ だポ。", "ぽよんぽよんの 雲で\nたかーく とんでみて！\nいま " + c + "こ だポ！"];
        else if (get("popo2.kumogift") !== "1") { set("popo2.kumogift", "1"); st.given = true; env.gift(); Snd.play("oneup"); lines = ["わあ、5こ ぜんぶ！\nポポ、すごーい！", "おれいに これ あげる！\nポポが 3人 ふえたポ！"]; }
        else lines = ["ほしのかけら キラキラ〜！\nありがとうポ！"];
      }
      st.talk = { who: n, name: n.name, lines, i: 0, x: n.cx, up: n.kind === "metal" ? 26 : n.kind ? 16 : 0 };
    }

    function update(dt, tap) {
      st.t += dt; st.enterT += dt;
      st.squish = st.squish.map((q) => Math.max(0, q - dt));
      if (st.leaveT >= 0) { st.leaveT += dt; return st.leaveT > 0.6; }
      for (const n of npcs) {
        if (!n.range || (st.talk && st.talk.who === n)) continue;
        n.cx += n.dir * n.speed * dt;
        if (Math.abs(n.cx - n.x) > n.range) { n.cx = n.x + Math.sign(n.cx - n.x) * n.range; n.dir = -n.dir; }
        n.face = n.dir;
      }
      if (st.talk) {
        if (Input.pressed("jump") || Input.pressed("up") || Input.pressed("start") || tap) {
          st.talk.i++;
          if (st.talk.i >= st.talk.lines.length) st.talk = null; else Snd.play("select");
        } else if (Input.pressed("left") || Input.pressed("right")) st.talk = null;
        p.vx = 0;
        return false;
      }
      const mv = (Input.held("right") ? 1 : 0) - (Input.held("left") ? 1 : 0);
      p.vx = mv * SPEED * (Input.held("run") ? 1.6 : 1);
      if (mv) { p.face = mv; p.walkT += dt; }
      p.x += p.vx * dt;
      const near = p.ground ? nearby() : null;
      if (near && (Input.pressed("up") || Input.pressed("jump") || tap)) startTalk(near);
      else if (p.ground && Input.pressed("jump")) { p.vy = p.balloon ? JUMP * 1.15 : JUMP; p.ground = false; Snd.play("jump"); }
      const old = p.y;
      p.vy += GRAV * dt;
      if (p.balloon && Input.held("jump") && p.vy > 34) p.vy = 34; // ふうせんで ふわふわ
      p.y += p.vy * dt; p.ground = false;
      if (p.y >= GROUND) { p.y = GROUND; p.vy = 0; p.ground = true; }
      CLOUDS.forEach(([x0, x1, y, bounce], i) => {
        if (bounce && p.ground && p.y === GROUND && p.x > x0 + 6 && p.x < x1 - 6) { p.vy = -470; p.ground = false; st.squish[i] = 0.3; Snd.play("jelly"); return; } // 歩いて さわっても ぽよん!
        if (p.vy < 0 || old > y + 0.5 || p.y < y || p.x < x0 - 4 || p.x > x1 + 4) return;
        p.y = y; st.squish[i] = 0.3;
        if (bounce) { p.vy = -440; Snd.play("jelly"); } else { p.vy = 0; p.ground = true; st.squish[i] = 0; }
      });
      if (p.y < 44) { p.y = 44; p.vy = Math.max(0, p.vy); }
      STARS.forEach(([x, y], i) => { if (!st.got[i] && Math.abs(p.x - x) < 17 && Math.abs(p.y - 16 - y) < 20) { st.got[i] = true; Snd.play(count() === 5 ? "star" : "coin"); } });
      if (p.x < 6 || p.x > WORLD_W - 6) {
        p.x = Math.max(6, Math.min(WORLD_W - 6, p.x));
        if (st.enterT > 0.5) { st.leaveT = 0; Snd.stopMusic(); }
      }
      st.cam = Math.max(0, Math.min(WORLD_W - W, p.x - W / 2));
      return false;
    }

    // ---------------------------------------------------------------- 絵
    const R = (x, y, w, h, c) => { ctx.fillStyle = c; ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); };
    const ell = (x, y, rx, ry, c, half) => { ctx.fillStyle = c; for (let d = -Math.floor(ry); d <= (half ? 0 : ry); d++) { const q = Math.round(rx * Math.sqrt(Math.max(0, 1 - (d / (ry + 0.5)) ** 2))); ctx.fillRect(Math.round(x) - q, Math.round(y) + d, q * 2 + 1, 1); } };
    const line = (x0, y0, x1, y1, w, c) => { const n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0))); for (let i = 0; i <= n; i++) R(x0 + (x1 - x0) * i / n - w / 2, y0 + (y1 - y0) * i / n - w / 2, w, w, c); };
    const SX = (x) => Math.round(x - st.cam);
    const seen = (x, w = 90) => SX(x) > -w && SX(x) < W + w;
    const text = (s, x, y, c, align = "center") => { ctx.font = JP_FONT; ctx.textBaseline = "top"; ctx.textAlign = align; ctx.fillStyle = c; ctx.fillText(s, x, y); ctx.textAlign = "left"; };
    const puff = (x, y, s, c1, c2) => { // とおくの 雲
      for (const [dx, dy, r] of [[-1.5, 0, 0.9], [-0.5, -0.5, 1.2], [0.6, -0.35, 1.1], [1.5, 0.05, 0.8]]) ell(x + dx * s, y + dy * s + 3, r * s, r * s * 0.75, c2);
      for (const [dx, dy, r] of [[-1.5, 0, 0.9], [-0.5, -0.5, 1.2], [0.6, -0.35, 1.1], [1.5, 0.05, 0.8]]) ell(x + dx * s, y + dy * s, r * s, r * s * 0.7, c1);
    };
    const wrap = (v, n) => ((v % n) + n) % n;

    function drawSky() {
      const c = st.clear ? ["#3a92f0", "#54a6f4", "#74baf8", "#96cefc", "#b8e0fe", "#d8f0ff"] : ["#5a7ec0", "#6e92cc", "#86a8d8", "#9ebce2", "#b6ceec", "#cee0f4"];
      c.forEach((q, i) => R(0, i * 32, W, 32, q));
      if (st.clear) { // にじ
        const x = 300 - st.cam * 0.08;
        ["#ff8a9a", "#ffc07a", "#fff29a", "#9aeaa0", "#8accff", "#c0a0ff"].forEach((q, k) => { ctx.globalAlpha = 0.65; for (let a = 0; a <= 180; a += 0.8) { const r = 158 - k * 6, u = a * Math.PI / 180; R(x + Math.cos(u) * r, 196 - Math.sin(u) * r, 4, 6, q); } ctx.globalAlpha = 1; });
        const sx = 330 - st.cam * 0.02; ell(sx, 44, 15, 15, "#fff6c0"); ell(sx, 44, 12, 12, "#ffe06a");
      } else { // とおくの かみなりの お城
        const x = 330 - st.cam * 0.1, f = Math.floor(st.t * 5) % 13 === 0;
        for (const [dx, w, h] of [[-20, 10, 30], [10, 10, 30], [-10, 20, 44]]) { R(x + dx, 118 - h, w, h, f ? "#c8c0f0" : "#5a5a98"); for (let k = 0; k < w; k += 5) R(x + dx + k, 114 - h, 3, 4, f ? "#c8c0f0" : "#5a5a98"); }
        for (let q = 0; q < 16; q++) R(x - 26 + q * 1.5, 118 + q, 52 - q * 3, 1, "#6a6488");
        puff(x, 66, 18, "#5a5684", "#423e68"); puff(x - 26, 76, 11, "#68648e", "#4a4670");
        if (Math.floor(st.t * 4) % 6 < 2) { line(x - 26, 86, x - 32, 98, 3, "#ffe14a"); line(x - 32, 98, x - 26, 98, 3, "#ffe14a"); line(x - 26, 98, x - 32, 112, 3, "#ffe14a"); }
      }
      for (let i = 0; i < 6; i++) puff(wrap(i * 97 + st.t * 4 - st.cam * 0.15, 560) - 80, 50 + (i * 37) % 60, 9 + i % 3 * 3, "#ffffff", "#dcebfb");
      for (let i = 0; i < 10; i++) puff(wrap(i * 61 - st.cam * 0.4, 610) - 90, 176 + (i * 13) % 14, 20, "#f4faff", "#cfe2f6"); // 雲の うみ
    }
    function ground() { // もこもこの 地面
      for (let i = Math.floor(st.cam / 22) - 1; i < (st.cam + W) / 22 + 1; i++) ell(i * 22 - st.cam, GROUND + 6, 14, 8, "#9ab4dc", true);
      for (let i = Math.floor(st.cam / 22) - 1; i < (st.cam + W) / 22 + 1; i++) ell(i * 22 - st.cam, GROUND + 7, 14, 7, "#ffffff", true);
      R(0, GROUND + 6, W, H, "#ffffff");
      for (let i = Math.floor(st.cam / 26) - 1; i < (st.cam + W) / 26 + 1; i++) { const x = i * 26 - st.cam; ell(x + hash(i, 1) * 8, GROUND + 22 + hash(i, 2) * 6, 9, 3, "#e2eefb"); ell(x + 12, GROUND + 36, 15, 5, "#cfe0f4"); }
    }
    function cloudBed([x0, x1, y, bounce], i) {
      if (!seen((x0 + x1) / 2)) return;
      const q = st.squish[i], w = x1 - x0, h = bounce ? 14 : 12, dy = q > 0 ? Math.round(Math.sin(q * 26) * 4) : 0, n = Math.round(w / 12);
      const c = bounce ? ["#ffe0f0", "#ffb0d4"] : ["#ffffff", "#c8dcf4"];
      for (const [g, col] of [[1, "#5a7ab8"], [0, c[1]]]) for (let k = 0; k <= n; k++) ell(SX(x0 + k * w / n), y + 6 + dy, h * 0.6 + g + (k % 2), h * 0.5 + g, col);
      for (let k = 0; k <= n; k++) ell(SX(x0 + k * w / n), y + 4 + dy, h * 0.55, h * 0.32, c[0]);
      if (bounce) { const b = Math.abs(Math.sin(st.t * 4)) * 4, x = SX((x0 + x1) / 2); for (let k = 0; k < 4; k++) R(x - k, y - 22 - b + k, k * 2 + 1, 1, "#ff69b4"); R(x - 1, y - 18 - b, 3, 5, "#ff69b4"); }
    }
    function star(x, y, r, c) { // ほしのかけら
      for (const [g, col] of [[2, O], [0, c]]) for (let d = -r - g; d <= r + g; d++) for (let e = -r - g; e <= r + g; e++) { const a = Math.atan2(e, d), l = Math.hypot(d, e), m = (r + g) * (0.62 + 0.38 * Math.cos(5 * (a + Math.PI / 2))); if (l <= m) R(x + d, y + e, 1, 1, col); }
      R(x - 1, y - 2, 2, 2, "#ffffff");
    }
    function house(cx, w, h, roof, roof2, label) { // きのこみたいな 雲の いえ
      if (!seen(cx, w)) return;
      const x = SX(cx), y = GROUND + 4;
      R(x - w / 2 - 1, y - h - 1, w + 2, h + 1, O); R(x - w / 2, y - h, w, h, "#fff8ea"); R(x + w / 2 - 6, y - h, 6, h, "#ecdcc8");
      ell(x, y - h + 2, w / 2 + 9, 25, O, true); ell(x, y - h + 1, w / 2 + 8, 23, roof2, true); ell(x - 3, y - h - 2, w / 2 + 3, 19, roof, true);
      for (const [dx, dy, r] of [[-w * 0.3, -8, 4], [4, -15, 5], [w * 0.36, -6, 3]]) ell(x + dx, y - h + dy, r, r * 0.8, "#ffffff");
      ell(x - w / 4, y - 14, 8, 10, O, true); R(x - w / 4 - 8, y - 14, 17, 14, O); ell(x - w / 4, y - 14, 7, 9, "#c88a5a", true); R(x - w / 4 - 7, y - 14, 15, 14, "#c88a5a"); R(x - w / 4 + 3, y - 10, 2, 2, "#ffe14a");
      ell(x + w / 4, y - h * 0.48, 8, 8, O); ell(x + w / 4, y - h * 0.48, 7, 7, "#a8e4ff"); R(x + w / 4, y - h * 0.48 - 7, 1, 15, O); R(x + w / 4 - 7, y - h * 0.48, 15, 1, O);
      if (label) { R(x - 32, y - h - 4, 64, 15, O); R(x - 31, y - h - 3, 62, 13, "#ffffff"); text(label, x, y - h - 3, "#c8407a"); }
    }
    function balloon(x, y, r, c) { ell(x, y, r + 1, r * 1.15 + 1, O); ell(x, y, r, r * 1.15, c); R(x - r * 0.5, y - r * 0.6, 2, 3, "#ffffff"); R(x - 1, y + r * 1.15, 3, 2, O); }
    function floatHouse(cx, by) { // ふうせんで うかぶ いえ
      if (!seen(cx)) return;
      const x = SX(cx), y = by + Math.sin(st.t * 1.2 + cx) * 3;
      for (const [dx, dy, c] of [[-14, -48, "#ff8ab8"], [14, -48, "#8ad0ff"], [0, -56, "#ffe06a"]]) { line(x + dx, y + dy + 10, x, y - 22, 1, "#5a6a98"); balloon(x + dx, y + dy, 9, c); }
      for (let k = 0; k < 10; k++) { R(x - 4 - k * 1.6 - 1, y - 24 + k, 10 + k * 3.2, 1, O); R(x - 3 - k * 1.6, y - 24 + k, 8 + k * 3.2, 1, "#8a7ae0"); }
      R(x - 15, y - 14, 31, 17, O); R(x - 14, y - 14, 29, 16, "#fff4dc"); R(x - 9, y - 9, 8, 11, "#c88a5a"); R(x + 4, y - 10, 7, 7, "#ffe89a"); R(x + 7, y - 10, 1, 7, O);
    }
    function windmill(cx) {
      if (!seen(cx)) return;
      const x = SX(cx), y = GROUND + 4;
      for (let k = 0; k < 58; k++) { const w = 9 + k * 0.16; R(x - w - 1, y - 58 + k, w * 2 + 2, 1, O); R(x - w, y - 58 + k, w * 2, 1, k % 19 > 15 ? "#ffb8d0" : "#fff8ea"); }
      ell(x, y - 58, 11, 9, O, true); ell(x, y - 58, 10, 8, "#ff8ab8", true);
      R(x - 5, y - 14, 10, 14, O); R(x - 4, y - 13, 8, 13, "#c88a5a");
      for (let k = 0; k < 4; k++) { const a = st.t * 1.4 + k * Math.PI / 2, c = Math.cos(a), s = Math.sin(a); line(x, y - 56, x + c * 30, y - 56 + s * 30, 3, O); for (let q = 8; q < 29; q += 2) line(x + c * q, y - 56 + s * q, x + c * q - s * 7, y - 56 + s * q + c * 7, 2, "#ffffff"); line(x, y - 56, x + c * 29, y - 56 + s * 29, 1, "#8a5a3a"); }
      ell(x, y - 56, 3, 3, "#ffd23a");
    }
    function laundry(x0, x1) { // せんたくもの
      if (!seen((x0 + x1) / 2, 120)) return;
      for (const x of [x0, x1]) { R(SX(x) - 2, GROUND - 46, 4, 52, O); R(SX(x) - 1, GROUND - 45, 2, 50, "#c88a5a"); }
      const sag = (x) => GROUND - 43 + Math.sin((x - x0) / (x1 - x0) * Math.PI) * 5;
      for (let x = x0; x < x1; x += 2) R(SX(x), sag(x), 2, 1, "#5a6a98");
      [["#ff9ac0", 13], ["#ffffff", 16], ["#8ad0ff", 12], ["#ffe06a", 14]].forEach(([c, w], k) => {
        const x = x0 + 9 + k * 20, y = sag(x);
        for (let q = 0; q < 20; q++) { const s = Math.sin(st.t * (st.clear ? 3 : 7) + k + q * 0.2) * q * (st.clear ? 0.12 : 0.28); R(SX(x) + s - 1, y + q, w + 2, 1, O); if (q < 19) R(SX(x) + s, y + q, w, 1, q % 6 === 4 && k !== 1 ? "#ffffff" : c); }
        if (!st.clear && Math.floor(st.t * 3 + k) % 3 === 0) R(SX(x) + 6, y + 21 + (st.t * 20 + k * 5) % 14, 1, 3, "#5aa8f0"); // ポタポタ
      });
    }
    function collar(x, y) { for (const [g, c] of [[1, O], [0, "#ffffff"]]) for (let k = 0; k < 5; k++) ell(x + 7 + k * 4.4, y + 21, 2 + g, 2 + g, c); }
    let pataArt = null;
    function heart(x, y, r) { // ハート
      for (const [g, c] of [[1, O], [0, "#ff5a8a"]]) { ell(x - r, y - r * 0.4, r + g, r + g, c); ell(x + r, y - r * 0.4, r + g, r + g, c); for (let k = 0; k <= r * 2 + g; k++) { const w = r * 2 + g - k; R(x - w, y + k, w * 2 + 1, 1, c); } }
      R(x - r - 1, y - r, 2, 1, "#ffffff");
    }
    function drawNpc(n) {
      const sx = n.cx - st.cam;
      if (sx < -60 || sx > W + 60) return;
      if (n.kind === "moko") { // 白い 雲に もどった ゴロゴロ大王
        const x = Math.round(sx), y = GROUND - 20 + Math.round(Math.sin(st.t * 1.5) * 3), blink = Math.floor(st.t * 1.3) % 4 === 0;
        for (const [g, c] of [[1, "#7a9ac8"], [0, "#d4e8fc"]]) for (const [dx, dy, r] of [[-22, 4, 11], [-9, -7, 15], [9, -7, 15], [22, 4, 11], [0, 7, 15]]) ell(x + dx, y + dy, r + g, r * 0.85 + g, c);
        for (const [dx, dy, r] of [[-22, 2, 9], [-9, -9, 13], [9, -9, 13], [22, 2, 9], [0, 4, 13]]) ell(x + dx, y + dy, r, r * 0.75, "#ffffff");
        for (const dx of [-11, 8]) if (blink) R(x + dx, y - 3, 5, 2, O); else { R(x + dx, y - 6, 4, 6, O); R(x + dx + 1, y - 5, 1, 2, "#ffffff"); }
        R(x - 4, y + 3, 9, 2, O); R(x - 5, y + 1, 2, 2, O); R(x + 4, y + 1, 2, 2, O); R(x - 19, y + 1, 6, 3, "#ffa8c8"); R(x + 14, y + 1, 6, 3, "#ffa8c8");
        R(x - 8, y - 26, 17, 7, O); R(x - 7, y - 22, 15, 3, "#ffd23a"); for (const dx of [-7, -1, 5]) R(x + dx, y - 25, 3, 4, "#ffd23a");
        return;
      }
      if (n.kind === "pata") { // ふたりで ふわふわ。ときどき くっついて 大きな ハート
        pataArt = pataArt || A.buildEnemies().pata;
        const she = window.PopoChars.img("pata2", Math.floor(st.t * 6) % 2, true), he = pataArt[Math.floor(st.t * 8) % 2].l;
        const q = st.t % 6, near = q > 3.6 && q < 5.2 ? Math.sin((q - 3.6) / 1.6 * Math.PI) : 0, b = Math.sin(st.t * 3) * 4;
        const y = GROUND - 26 + b * (1 - near);
        ctx.drawImage(she, Math.round(sx - 22 + near * 4 - she.width / 2), Math.round(y - she.height / 2));
        ctx.drawImage(he, Math.round(sx + 19 - near * 5 - 16), Math.round(GROUND - 26 - b * (1 - near) - 16), 32, 32);
        for (let k = 0; k < 3; k++) { const u = (st.t * 0.4 + k / 3) % 1; ctx.globalAlpha = 1 - u; heart(sx - 2 + Math.sin(u * 6 + k * 2) * 7, GROUND - 46 - u * 26, 2); ctx.globalAlpha = 1; }
        if (near > 0.5) heart(sx - 2, GROUND - 52, 4);
        return;
      }
      if (n.kind) {
        const im = window.PopoChars.img("metalpopo", Math.floor(st.t * 6) % 2, n.face < 0);
        const y = GROUND - im.height + 3;
        if (n.kind === "metal") { // でんきの まち灯り に つながっている
          line(sx + 12, GROUND - 30, sx + 34, GROUND - 44, 1, O); ell(sx + 34, GROUND - 50, 14, 14, "rgba(255,240,140,0.3)"); R(sx + 33, GROUND - 44, 3, 48, O); ell(sx + 34, GROUND - 50, 6, 6, O); ell(sx + 34, GROUND - 50, 5, 5, Math.floor(st.t * 9) % 12 ? "#fff29a" : "#ffffff");
        }
        ctx.drawImage(im, Math.round(sx - im.width / 2), Math.round(y));
        return;
      }
      const walk = n.range && !(st.talk && st.talk.who === n), name = walk ? (n.face > 0 ? "walk_right" : "walk_left") + (Math.floor(st.t * 6) % 2 ? 1 : 2) : "idle";
      const x = Math.round(sx - 16), y = GROUND - 32 - (st.clear && !walk ? Math.round(Math.abs(Math.sin(st.t * 3 + n.x)) * 3) : 0);
      ctx.drawImage(A.popoFrame(name, "km" + n.name + name, n.pal), x, y, 32, 32);
      collar(x, y);
      if (n.gear) A.popoGear(ctx, n.gear, x, y);
      if (n.shop) [["#ff5a7a", -8, -52], ["#5ac8ff", 6, -58], ["#6ad860", 18, -50]].forEach(([c, dx, dy], k) => { const s = Math.sin(st.t * 1.6 + k) * 2; line(sx + 13, GROUND - 14, sx + 10 + dx + s, GROUND + dy + 9, 1, "#5a6a98"); balloon(sx + 10 + dx + s, GROUND + dy, 7, c); });
    }
    function sign(cx, label) {
      if (!seen(cx)) return;
      const x = SX(cx);
      for (const d of [-32, 27]) { R(x + d, GROUND - 68, 5, 74, O); R(x + d + 1, GROUND - 67, 3, 73, "#ffd23a"); }
      for (const [g, c] of [[1, "#5a7ab8"], [0, "#ffffff"]]) { for (let k = 0; k < 7; k++) ell(x - 36 + k * 12, GROUND - 72, 8 + g, 9 + g, c); }
      text(label, x, GROUND - 79, "#2a6ac8");
    }
    function bubble(t) {
      const cur = t.lines[t.i], who = cur.n || t.name, lines = (cur.s || cur).split("\n"); ctx.font = JP_FONT;
      const w = Math.max(ctx.measureText(who).width, ...lines.map((l) => ctx.measureText(l).width)) + 16, h = lines.length * 15 + 22;
      const bx = Math.max(4, Math.min(W - w - 4, Math.round(t.x - st.cam - w / 2))), by = Math.max(22, GROUND - 34 - t.up - h - 14);
      R(bx - 1, by - 1, w + 2, h + 2, O); R(bx, by, w, h, "#ffffff");
      const tx = Math.max(bx + 6, Math.min(bx + w - 10, SX(t.x)));
      R(tx - 1, by + h, 8, 2, O); R(tx, by + h + 2, 5, 2, O); R(tx, by + h, 6, 1, "#ffffff"); R(tx + 1, by + h + 1, 4, 2, "#ffffff");
      ctx.textBaseline = "top"; ctx.textAlign = "left"; ctx.fillStyle = "#c8407a"; ctx.fillText(who, bx + 8, by + 4);
      ctx.fillStyle = O; lines.forEach((l, i) => ctx.fillText(l, bx + 8, by + 19 + i * 15));
      if (Math.floor(st.t * 3) % 2 === 0) { R(bx + w - 9, by + h - 6, 5, 2, "#c8407a"); R(bx + w - 8, by + h - 4, 3, 2, "#c8407a"); }
    }
    function drawPlayer() {
      const mv = !st.talk && (Input.held("left") || Input.held("right")) && p.ground;
      const frame = !p.ground ? "jump" : mv ? (p.face > 0 ? "walk_right" : "walk_left") + (Math.floor(p.walkT * 8) % 2 ? 1 : 2) : "idle";
      const x = Math.round(p.x - st.cam - 16), y = Math.round(p.y - 32);
      if (p.balloon) { const bx = x + 16 - p.face * 5 + Math.sin(st.t * 2) * 2 - p.vx * 0.05, by = y - 22; line(x + 16, y + 20, bx, by + 10, 1, "#5a6a98"); balloon(bx, by, 9, "#ff5a7a"); }
      ctx.drawImage(A.popoFrame(frame, "normal", null, !p.ground && p.face < 0), x, y, 32, 32);
    }
    function draw() {
      drawSky();
      floatHouse(250, 118 - 26); floatHouse(500, 92); floatHouse(1110, 88);
      sign(66, "ポポくもむら");
      house(118, 54, 40, "#ff9ac0", "#e0709c"); house(580, 72, 46, "#ffd86a", "#e0a838", "ふうせん"); house(1216, 62, 44, "#8ac8ff", "#5a98dc");
      windmill(970 - (done() >= 3 ? 26 : 0));
      laundry(446, 530);
      ground();
      CLOUDS.forEach(cloudBed);
      STARS.forEach(([x, y], i) => { if (!st.got[i] && seen(x)) star(SX(x), Math.round(y + Math.sin(st.t * 3 + i) * 2), 7, Math.floor(st.t * 5 + i) % 5 ? "#ffd23a" : "#fff6b0"); });
      for (const n of npcs) drawNpc(n);
      drawPlayer();
      const q = !st.talk && p.ground ? nearby() : null;
      if (q) { const x = SX(q.cx), by = Math.round(GROUND - (q.kind ? 60 : q.shop ? 74 : 46) - Math.abs(Math.sin(st.t * 5)) * 3); R(x - 3, by - 11, 7, 15, O); R(x - 2, by - 10, 5, 8, "#ffd23a"); R(x - 2, by, 5, 3, "#ffd23a"); }
      if (st.talk) bubble(st.talk);
      R(0, 0, W, 18, "rgba(26,16,48,0.85)");
      text("ポポくもむら", 8, 3, "#ffffff", "left"); text("↑ か A で おはなし", W - 8, 3, "#ffd23a", "right");
      star(150, 9, 4, "#ffd23a"); text(count() + "/5", 160, 3, "#ffffff", "left");
      const fade = st.leaveT >= 0 ? Math.min(1, st.leaveT / 0.6) : Math.max(0, 1 - st.enterT / 0.4);
      if (fade > 0) R(0, 0, W, H, `rgba(255,255,255,${fade})`);
    }
    return { open, update, draw, get player() { return p; }, get state() { return st; }, get npcs() { return npcs; } };
  }
  window.PopoKumomura = { create };
})();
