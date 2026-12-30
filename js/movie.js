// ステージの はじめの ムービー (がめん いっぱいの アニメ。セリフは じどうで すすむ。A で つぎへ、START で とばす)
// 使い方 (game.js から): const m = PopoMovie.create({ ctx, W, H, A, Input, Snd, fn })
//   m.has("4-3")  /  m.play("4-3")  /  m.update(dt, tap) → true で おわり  /  m.draw()
(() => {
  "use strict";

  // beats: ひとつの セリフ (または うごき) ごとの 時間。say = [だれ, なまえ, 行, 行]
  const MOVIES = {
    "4-3": [
      { scene: "morning", music: "sunamachi", beats: [
        { dur: 2.2 },
        { dur: 3.2, say: ["sun", "サン", "ふぁ〜、いい あさだぜ!", "きょうも ポカポカに するぞ〜!"] },
        { dur: 2.8, say: ["popo", "ポポ", "サン、おはよう だポ!"] },
      ] },
      { scene: "factory", music: "boss", beats: [
        { dur: 1.6 },
        { dur: 3.2, say: ["crane", "クレイン", "ポポめ… とうとう", "さばくまで 来たか!"] },
        { dur: 3.6, say: ["crane", "クレイン", "マジロボよ、あの お日さまに", "まほうを かけるのだ!!"] },
        { dur: 3.0, say: ["wiz", "マジロボ", "ケケケ! クレインさま、", "おまかせ ください〜!"] },
        { dur: 1.4, fly: true },
      ] },
      { scene: "chase", beats: [
        { dur: 1.6 },
        { dur: 3.2, say: ["wiz", "マジロボ", "ケケケ! まってろよ、", "お日さまの サン!!"] },
        { dur: 1.8, away: true },
      ] },
    ],
    // 5-5: クレインぐんが 大ゆそうきから おりてくる
    "5-5": [
      { scene: "cloudy", music: "yusou", beats: [
        { dur: 2.4 },
        { dur: 3, say: ["popo", "ポポ", "きゅうに くもってきたポ…", "なんだか あやしいポ"] },
        { dur: 2.6, rumble: true, say: ["popo", "ポポ", "ポ!? なんの 音だポ!?"] },
      ] },
      { scene: "cargo", beats: [
        { dur: 1.2 },
        { dur: 3.4, say: ["crane", "クレイン", "クレインぐんよ!", "下に いる ポポを たおせ!!"] },
        { dur: 2.8, say: ["dokuro", "ドクロボム", "りょうかいボム!", "ぜんいん、とびおりるボム!!"] },
        { dur: 3.4, say: ["para", "パラグミ", "ひ、ひえ〜…", "た、たかいグミ〜…"] },
      ] },
      { scene: "jump", beats: [
        { dur: 1.4 },
        { dur: 2.4, go: true, say: ["para", "パラグミ", "わああ〜〜〜!!"] },
        { dur: 3.2, open: true, say: ["para", "パラグミ", "あれ? ふわふわ して", "たのしいグミ〜♪"] },
      ] },
      { scene: "landing", beats: [
        { dur: 1.2 },
        { dur: 3, say: ["popo", "ポポ", "て、てきが いっぱい", "おりてきたポ〜!!"] },
      ] },
    ],
    // 6-6 の あと: クレインが あつめていた 3 つの もの (キングメテオ2 の 復活の ヒント。名前は まだ 言わない)
    obakeEnd: [
      { scene: "report", music: "kichi", beats: [
        { dur: 1.6 },
        { dur: 3.4, say: ["wiz", "マジロボ", "ク、クレインさま〜!", "花の まほうが とけました〜!"] },
        { dur: 3.4, say: ["crane", "クレイン", "フン… かまわん。", "じゅんびは できたからな"] },
      ] },
      { scene: "three", beats: [
        { dur: 1.2, n: 0 },
        { dur: 2.8, n: 1, item: true, say: ["crane", "クレイン", "グミキングの", "王かん…"] },
        { dur: 2.8, n: 2, item: true, say: ["crane", "クレイン", "メカキングメテオの", "パーツ…"] },
        { dur: 2.8, n: 3, item: true, say: ["crane", "クレイン", "そして トサカピヨの", "タマゴ…"] },
        { dur: 3, n: 3, say: ["crane", "クレイン", "ついに 3つ", "そろったぞ!!"] },
      ] },
      { scene: "shadow", beats: [
        { dur: 1.8, rumble: true },
        { dur: 3.6, say: ["crane", "クレイン", "フフフ… もうすぐだ。", "もうすぐ あのお方が…!"] },
        { dur: 2.6, eyes: true },
      ] },
    ],
    // 8-6 の あと (湊の アイデア): 王かん・パーツ・タマゴを 合わせて、キングメテオ2が ポポ諸島の まん中に 復活する
    biruEnd: [
      { scene: "roof", music: "kessen", beats: [ // クレインが ポポに たおされた ところから
        { dur: 0.7 },
        { dur: 1.7, hush: true, snd: ["kingStomp", "explode"] },
        { dur: 4, say: ["crane", "クレイン", "お前が 勝ったと 思っているなら", "大まちがいだ!"] },
        { dur: 4, say: ["crane", "クレイン", "オレが 倒れても、あのお方が", "もうすぐ 復活する!"] },
        { dur: 4, say: ["crane", "クレイン", "せいぜい がんばるが いい!", "ナハハ…"] },
        { dur: 1.7, snd: ["wind"] },
        { dur: 3.8, snd: ["ufo"], say: ["wiz", "マジロボ", "クレインさまー!", "覚えとけよ ポポー!"] },
        { dur: 2, snd: ["appear", "ufo"] },
        { dur: 3.2, snd: ["clear"], say: ["popo", "ポポ", "やったポ!!", "ポポシティを とりかえしたポ〜!"] },
        { dur: 3.2, say: ["popo", "ポポ", "でも… 「あのお方」って", "いったい だれだポ…?"] },
      ] },
      { scene: "home", music: "beachMap", beats: [ // ポポシティから 自分の 足で 歩いて 帰る とちゅう
        { dur: 2 },
        { dur: 3.2, say: ["popo", "ポポ", "ふ〜、つかれたポ。", "おうちに 帰って おひるねポ♪"] },
      ] },
      { scene: "lair", music: "kichi", beats: [ // そのころ… たおれた クレインの かわりに、マジロボが まほうを かける
        { dur: 1.6 },
        { dur: 3.4, say: ["wiz", "マジロボ", "クレインさまの かたきだ!", "あのお方を 復活させるぞ!"] },
        { dur: 3.6, say: ["wiz", "マジロボ", "王かん! パーツ! タマゴ!", "3つよ、1つに なれ〜!!"] },
      ] },
      { scene: "fuse", beats: [
        { dur: 3, snd: ["appear", "ufo"] },
        { dur: 3.4, snd: ["gogogo"], say: ["wiz", "マジロボ", "よみがえれ!!", "キングメテオさま〜!!!"] },
        { dur: 2, beam: true, snd: ["explode", "laser"] },
      ] },
      { scene: "sky", beats: [ // 帰る とちゅうの ポポの 上を、青い 光が とんでいく
        { dur: 1.2 },
        { dur: 1.9, light: true, snd: ["wind", "laser"] },
        { dur: 3.2, say: ["popo", "ポポ", "ポ!? いまの 青い 光、", "ポポ諸島の ほうへ とんだポ!"] },
        { dur: 1.6, go: 1, snd: ["wind"] },
      ] },
      { scene: "isles", music: "kichi", beats: [
        { dur: 2 },
        { dur: 3, say: ["popo", "ポポ", "ひかりが 向かったのは", "こっちの 方だポ…"] },
        { dur: 3, dark: true, hush: true, snd: ["gogogo", "kingRoar"], say: ["popo", "ポポ", "ポ!? なんだか 空が", "ゴロゴロ いってるポ…!?"] },
        { dur: 1.8, dark: true, fall: true, snd: ["wind"] },
        { dur: 1.2, dark: true, hit: true, snd: ["explode", "dokkan", "splash"] },
      ] },
      { scene: "rise", beats: [
        { dur: 1.8, snd: ["gogogo"] },
        { dur: 3.6, up: true, snd: ["splash", "gogogo"] },
        { dur: 2, roar: true, snd: ["kingRoar", "explode"] },
        { dur: 3.6, music: "kessen", say: ["king", "キングメテオ", "グオオオオ!!", "我こそ キングメテオ!!!"] },
        { dur: 4, say: ["king", "キングメテオ", "ここに オレさまの", "巨大ワールドを 作ってやる!!"] },
      ] },
      { scene: "world", beats: [ // 海から 巨大な ワールドが せり上がる
        { dur: 1.4, snd: ["gogogo"] },
        { dur: 2.2, snd: ["gogogo", "splash"] },
        { dur: 2.2, snd: ["gogogo", "explode"] },
        { dur: 2, land: true, snd: ["dokkan", "kingRoar"] },
        { dur: 4, say: ["king", "キングメテオ", "これが キングメテオ", "ワールドだ! グワハハハ!!"] },
      ] },
      { scene: "after", beats: [
        { dur: 1.6 },
        { dur: 3.4, say: ["popo", "ポポ", "な、なんだポ!?", "あの でっかい お城は〜!?"] },
        { dur: 3.4, say: ["popo", "ポポ", "「あのお方」って…", "キングメテオだったのかポ!"] },
        { dur: 3.4, say: ["popo", "ポポ", "ポポ諸島は ぜったいに", "ポポが まもるポ!!"] },
        { dur: 3, end: true, snd: ["kingRoar"] },
      ] },
    ],
    // 4-6 の あと: ピラミッドから 水が ふき出して、すなまちに 水が もどる
    giraEnd: [
      { scene: "gush", music: "beachMap", beats: [
        { dur: 1.4 },
        { dur: 2.6, gush: true },
        { dur: 3, say: ["sun", "サン", "やったな ポポ!", "水が もどったぜ〜!!"] },
      ] },
      { scene: "town", beats: [
        { dur: 1.2, cam: 230 },
        { dur: 3.2, cam: 230, say: ["kid", "まちの 子ども", "水だ〜!! 水が", "もどってきたポ〜!!"] },
        { dur: 3.4, cam: 400, say: ["ohana", "オハナーちゃん", "お水、おいしい!", "ポポちゃん、ありがとう!"] },
        { dur: 3.6, cam: 570, say: ["chief", "まちの 長", "ポポよ、おぬしは", "この まちの えいゆうじゃ!"] },
        { dur: 2.4, cam: 570, end: true },
      ] },
    ],
  };
  const COL = { kid: "#4a9a3a", ohana: "#d0a000", chief: "#7a4ac8",  sun: "#e8501a", popo: "#d8408a", crane: "#a87810", wiz: "#8a3ad8", dokuro: "#4a4a5a", para: "#1a8a7a", surf: "#2a8ad0", king: "#2a5ae0" };

  function create(env) {
    const { ctx, W, H, A, Input, Snd, fn } = env; // fn.isles = ポポ諸島の けしき
    const O = A.OUTLINE;
    let scenes = null, si = 0, bi = 0, bt = 0, st = 0, t = 0, end = -1, cam = 0, thud = false;
    const R = (x, y, w, h, c) => { ctx.fillStyle = c; ctx.fillRect(Math.round(x), Math.round(y), w, h); };
    const beat = () => scenes[si].beats[bi];
    const music = () => { const m = scenes[si].music; if (m) { Snd.stopMusic(); Snd.playMusic(m); } };

    function play(name) {
      scenes = MOVIES[name];
      si = bi = bt = st = t = 0; end = -1; thud = false;
      music();
    }
    function next() {
      bt = 0; bi++;
      if (bi >= scenes[si].beats.length) {
        if (si === scenes.length - 1) { bi--; bt = beat().dur; end = 0; Snd.stopMusic(); return; }
        si++; bi = 0; st = 0; music();
      }
      if (beat().fly || beat().away) Snd.play("ufo");
      if (beat().rumble || beat().eyes) Snd.play("kingRoar");
      for (const n of beat().snd || []) Snd.play(n);
      if (beat().hush) Snd.stopMusic();
      if (beat().music) { Snd.stopMusic(); Snd.playMusic(beat().music); }
      if (beat().item) Snd.play("appear");
      if (beat().go && !beat().snd) Snd.play("tane");
      if (beat().open) Snd.play("appear");
      if (beat().gush) { Snd.play("explode"); Snd.play("splash"); }
    }
    function update(dt, tap) {
      t += dt;
      if (end >= 0) { end += dt; return end > 0.4; }
      bt += dt; st += dt;
      if (t < 0.4) return false;
      if (Input.pressed("start")) { end = 0; Snd.stopMusic(); return false; }
      const hurry = beat().say && bt > 0.25 && (tap || Input.pressed("jump"));
      if (hurry) Snd.play("select");
      if (hurry || bt >= beat().dur) next();
      return false;
    }

    // ---------------------------------------------------------------- 絵
    const popo = (name, x, y) => ctx.drawImage(A.popoFrame(name, "normal", null), Math.round(x), Math.round(y), 32, 32);
    const talking = (who) => beat().say && beat().say[0] === who;

    // 王かん・パーツ・タマゴ
    function thing(i, x, y, on) {
        ctx.save(); if (!on) ctx.globalAlpha = 0.25;
        if (i === 0) { const c = fn.crown(); ctx.drawImage(c, Math.round(x - c.width * 0.75), Math.round(y + 14 - c.height * 1.5), Math.round(c.width * 1.5), Math.round(c.height * 1.5)); }
        else if (i === 1) { // こわれた パーツ: はぐるま と 赤い レンズ
          ctx.save(); ctx.translate(x, y + 2); ctx.rotate(on ? t * 0.7 : 0.2);
          for (const [c, g] of [[O, 1], ["#9aa4bc", 0]]) { ctx.fillStyle = c; for (let k = 0; k < 8; k++) { ctx.rotate(Math.PI / 4); ctx.fillRect(-3 - g, -16 - g, 6 + g * 2, 8 + g * 2); } ctx.beginPath(); ctx.arc(0, 0, 11 + g, 0, Math.PI * 2); ctx.fill(); }
          ctx.restore(); R(x - 6, y - 4, 13, 13, O); R(x - 5, y - 3, 11, 11, "#4a5068"); R(x - 3, y - 1, 7, 7, on && Math.floor(t * 4) % 2 ? "#ff7a6a" : "#d82a3a"); R(x - 2, y, 2, 2, "#ffffff");
        } else fn.egg(x, y + 4, on ? Math.sin(t * 7) * 0.12 : 0);
        ctx.restore();
    }
    // 6-6 の あとの ひみつの へや。glow = あかるい 台の かず
    function secret(glow, crane, bare) {
      ["#0c0814", "#120c1e", "#181028", "#1e1432", "#24183a"].forEach((c, i) => R(0, i * 45, W, 45, c));
      for (let k = 0; k < 9; k++) { R(k * 48 - 4, 0, 3, 176, "#0a0610"); for (let j = 0; j < 4; j++) R(k * 48 - 4, 26 + j * 42, 3, 3, "#4a345a"); }
      R(0, 176, W, H - 176, "#1c1628"); R(0, 176, W, 3, "#6a5a80");
      for (let k = 0; k < 14; k++) R(k * 32 - 6, 182, 16, 5, k % 2 ? "#a07818" : "#120e1c");
      for (let i = 0; i < 3; i++) {
        const x = 200 + i * 62, on = i < glow, y = 128 + (on ? Math.sin(t * 2.4 + i) * 4 : 0);
        if (on) { ctx.fillStyle = "rgba(255,240,150,0.16)"; ctx.beginPath(); ctx.moveTo(x - 8, 0); ctx.lineTo(x + 8, 0); ctx.lineTo(x + 28, 176); ctx.lineTo(x - 28, 176); ctx.fill(); }
        R(x - 19, 154, 38, 23, O); R(x - 18, 155, 36, 21, "#4a4460"); R(x - 18, 155, 36, 3, on ? "#ffe14a" : "#6a6484"); R(x - 4, 163, 8, 6, on ? "#ff5a4a" : "#2a2438");
        if (!bare) thing(i, x, y, on);
        if (on && !bare) for (let k = 0; k < 3; k++) { const q = (t * 0.8 + k / 3 + i * 0.2) % 1; R(x - 16 + ((k * 13 + i * 7) % 32), 150 - q * 44, 2, 2, "#fff6a0"); }
      }
      if (!crane) return;
      const im = window.PopoChars.img("crane", Math.floor(t * (talking("crane") ? 5 : 1.5)) % 2, true), cw = im.width * 1.7, ch = im.height * 1.7;
      ctx.drawImage(im, Math.round(78 - cw / 2), Math.round(177 - ch + (talking("crane") ? Math.round(Math.sin(t * 24)) : 0)), Math.round(cw), Math.round(ch));
    }

    // キングメテオ2 (z ばい。base = 足もと)。roar = 口を あける、mad = おこった かお
    function king(x, base, z, roar, mad) {
      const im = window.PopoChars.img("meteo2", 0), w = im.width * z, h = im.height * z, X = Math.round(x - w / 2), Y = Math.round(base - h), P = (a, b, c, d, col) => R(X + a * z, Y + b * z, Math.ceil(c * z), Math.ceil(d * z), col);
      for (let k = 0; k < 16; k++) { // あおい ほのおの オーラ
        const q = (t * 0.9 + k / 16) % 1, a = k * 2.4, r = (1 - q) * 6 * z; ctx.globalAlpha = 0.75 * (1 - q); const fx = x + Math.cos(a) * w * 0.46, fy = base - h * 0.35 + Math.sin(a) * h * 0.3 - q * h * 0.5;
        R(fx - r / 2, fy - r / 2, r, r, "#2a6aff"); R(fx - r / 4, fy - r / 4, r / 2, r / 2, "#a8e4ff");
      }
      ctx.globalAlpha = 1; ctx.imageSmoothingEnabled = false; ctx.drawImage(im, X, Y, Math.round(w), Math.round(h));
      if (mad) { // ふつうの 目に、つりあがった まゆげ と への字口 (ドットの 大きさは 3)
        for (const [x, c] of [[12, 15], [24, 24]]) { P(x, 21, 6, 6, "#ffffff"); P(c, 24, 3, 3, O); }
        for (const [x, y] of [[9, 15], [12, 18], [15, 21], [30, 15], [27, 18], [24, 21]]) P(x, y, 3, 3, O);
        for (const [x, y] of [[9, 18], [12, 21], [30, 18], [27, 21]]) P(x, y, 3, 1.5, O);
        if (!roar) { P(9, 30, 18, 3, "#8a4a38"); P(12, 30, 12, 3, O); P(9, 33, 3, 3, O); P(24, 33, 3, 3, O); }
      }
      if (roar) { P(12, 30, 12, 9, O); P(15, 33, 6, 3, "#c83a4a"); }
    }
    function clouds(k) { // よるの 島 → くろい 雲が ひろがって まっくらに なる
      R(0, 0, W, H, `rgba(8,6,36,${0.52 + 0.24 * k})`); if (k <= 0) return; for (let i = 0; i < 12; i++) { const s = i % 2 ? 1 : -1, x = W / 2 + s * (150 + (i * 23) % 50 + (1 - k) * 230) + Math.sin(t + i) * 4, y = 14 + (i * 41) % 200; if (y > 40 && Math.abs(x - 192) < 190) continue; ctx.fillStyle = "rgba(20,16,44,0.75)"; ctx.beginPath(); ctx.ellipse(x, y, 52, 17, 0, 0, 7); ctx.fill(); }
      if ((t * 0.8) % 1 < 0.08 && k === 1) R(0, 0, W, H, "rgba(190,205,255,0.4)");
    }
    function bolt(x, y0, y1, seed) { // いなずま
      let px = x; for (let y = y0; y < y1; y += 8) { const nx = px + Math.sin(seed * 7 + y * 1.7) * 9; for (let k = 0; k < 8; k++) { const q = px + (nx - px) * k / 8; R(q - 2, y + k, 5, 1, "#7a9aff"); R(q - 1, y + k, 3, 1, "#ffffff"); } px = nx; }
    }
    function road(dusk) {
      const b = beat(), dash = b.go ? bt * bt * 110 : 0, still = 1.2, m = !dusk ? st * 34 : 60 + Math.min(st, still) * 34 + dash, stop = talking("popo") && dusk;
      (dusk ? ["#1c1440", "#33205a", "#5a2f6e", "#8a4070", "#b85a60"] : ["#4a2a6e", "#8a3a78", "#c8566a", "#f08a5a", "#ffc070"]).forEach((c, i) => R(0, i * 25, W, 26, c));
      ctx.fillStyle = dusk ? "#e8885a" : "#ffe6a0"; ctx.beginPath(); ctx.arc(250, 122, 24, Math.PI, 0); ctx.fill();
      const cx = 78 - st * 5; for (let k = 0; k < 9; k++) { const h = [30, 46, 38, 64, 42, 88, 50, 36, 26][k], x = cx - 62 + k * 15; R(x, 122 - h, 14, h, dusk ? "#1e1440" : "#4a2a62"); for (let q = 0; q < h / 8 - 1; q++) if ((k * 3 + q * 5) % 4) R(x + 3 + (q % 2) * 5, 126 - h + q * 8, 3, 3, "#ffd88a"); } // とおくなる ポポシティ
      R(0, 122, W, 50, dusk ? "#2a2458" : "#7a4a86"); for (let k = 0; k < 26; k++) R((k * 67 + t * 10) % W, 126 + (k * 11) % 44, 12, 1, k % 3 ? (dusk ? "#5a4a88" : "#c07a90") : "#ffd0a0"); R(238, 124, 24, 2, "#ffe6a0"); R(232, 130, 34, 2, "#f0a878");
      for (let k = -1; k < 5; k++) { const x = k * 110 - (m % 110); R(x, 34, 9, 140, O); R(x + 1, 35, 7, 138, dusk ? "#7a3048" : "#c04a50"); R(x + 1, 35, 2, 138, dusk ? "#a04a5c" : "#f0807a"); for (let q = 0; q <= 110; q += 2) { const y = 38 + Math.sin(q / 110 * Math.PI) * 74; R(x + 4 + q, y, 3, 3, dusk ? "#7a3048" : "#c04a50"); if (q % 14 === 0 && q) R(x + 4 + q, y, 1, 157 - y, dusk ? "#7a3048" : "#c04a50"); } }
      R(0, 156, W, 3, O); R(0, 157, W, 2, dusk ? "#a04a5c" : "#f0807a"); R(0, 172, W, H - 172, dusk ? "#26224a" : "#3e3a64"); R(0, 172, W, 2, "#c8ccd8"); for (let k = -1; k < 9; k++) R(k * 52 - (m % 52), 186, 26, 3, "#ffe14a");
      if (b.light) { const u = Math.min(1.2, bt / 1.3), X = (q) => -40 + q * 480, Y = (q) => 70 - Math.sin(Math.min(1, q) * 3.14) * 34; for (let k = 26; k >= 0; k--) { const q = u - k * 0.016; ctx.globalAlpha = 1 - k / 28; ctx.fillStyle = k > 6 ? "#4a8aff" : "#dcecff"; ctx.beginPath(); ctx.arc(X(q), Y(q), 12 - k * 0.38, 0, 7); ctx.fill(); } ctx.globalAlpha = 1; R(0, 0, W, H, `rgba(120,170,255,${0.35 * Math.max(0, Math.sin(Math.min(1, u) * 3.14))})`); }
      const hop = stop ? Math.abs(Math.sin(t * 9)) * 9 : 0, fr = Math.floor(t * (b.go ? 16 : 7)) % 2 ? 1 : 2; popo(stop ? (hop > 3 ? "jump" : "idle") : b.light ? "idle" : "walk_right" + fr, 134 + dash, 152 - hop); // 自分の 足で 歩く。光を 見たら 走る
      if (b.go) for (let k = 0; k < 4; k++) R(128 + dash - k * 9, 180 - ((t * 40 + k * 5) % 8), 4, 3, "#c8c0e0");
      if (dusk && bi === 1 && bt > 0.6) A.drawText(ctx, "!", 150, 126, "#ffe14a", { align: "center", outline: O, scale: 2 });
      return { popo: [150, 112, false] };
    }
    const CX = 208, CY = 140; // ポポ諸島の まん中の 海

    const SCENE = {
      // クレインビルの 屋上: さいごの ひとふみ → クレインが たおれて、マジロボが つれて にげる
      roof() {
        const F = 176, X = 236, j = bi === 1 ? Math.round(Math.sin(t * 60) * 4 * Math.max(0, 1 - bt)) : bi === 5 && bt > 0.55 && bt < 0.9 ? Math.round(Math.sin(t * 60) * 4) : 0, bi0 = fn.biru(), im = window.PopoChars.img("crane", 0); ctx.save(); ctx.translate(j, 0); fn.background("city", 0);
        ctx.save(); ctx.translate(0, F - 192); bi0.fence(0); ctx.restore(); R(-8, F, W + 16, H - F, "#3a3458"); R(-8, F, W + 16, 3, O); R(-8, F + 1, W + 16, 2, "#c8ccd8"); for (let k = 0; k < 13; k++) R(k * 32, F + 8, 16, 4, "#ffc82a");
        const hit = bi > 0, up = bi === 7 ? bt * bt * 62 : bi > 7 ? 999 : 0, lean = bi < 2 ? 0 : bi < 5 ? [0.05, 0.13, 0.24][bi - 2] + Math.sin(t * 5) * 0.03 + (talking("crane") ? Math.sin(t * 26) * 0.012 : 0) : bi === 5 ? (bt < 0.55 ? 0.24 + (Math.PI / 2 - 0.24) * Math.pow(bt / 0.55, 2) : Math.PI / 2 - Math.max(0, Math.sin((bt - 0.55) * 9)) * 0.1 * Math.max(0, 1 - (bt - 0.55) * 2.6)) : Math.PI / 2;
        if (up < 300) { // からだは 右うしろへ たおれる。鉄球は くさりが 切れて ゆかに ころがる
          const cx = X, cy = F - up + (bi === 7 ? Math.sin(t * 9) * 2 : 0); ctx.save(); ctx.translate(cx + 23, cy); ctx.rotate(lean); if (bi === 1 && bt < 0.25) ctx.scale(1, 0.83 + bt * 0.68); ctx.translate(-cx - 23, -cy);
          bi0.crane({ st: "" }, { x: cx, y: cy, side: 1, st: bi === 1 ? "lose" : "", tip: hit ? cy - 128 : undefined, sw: { x: cx - (hit ? 52 : 74), y: cy - 70 } }, 0, t); ctx.restore();
          if (hit) { const q = bi === 1 ? Math.min(1, bt / 0.4) : 1; ctx.drawImage(im, 0, 34, 17, 17, X - 74 - 17, F - 87 + 53 * q * q - up, 34, 34); }
        }
        if (hit && bi < 7) for (let k = 0; k < 7; k++) { const q = (t * 1.1 + k / 7) % 1, r = (bi === 1 ? 13 : 5) * (0.4 + q), lie = bi > 5 ? 60 : 0; ctx.globalAlpha = 1 - q; ctx.fillStyle = bi === 1 ? "#ff8a2a" : "#6a6a80"; ctx.beginPath(); const ex = X + lie + ((k * 47) % 60) - 30, ey = F - (lie ? 40 : (k * 31) % 90) - q * 24; ctx.arc(ex, ey, r, 0, 7); ctx.fill(); if (bi === 1) { ctx.fillStyle = "#ffe14a"; ctx.beginPath(); ctx.arc(ex, ey, r * 0.6, 0, 7); ctx.fill(); } ctx.globalAlpha = 1; }
        if (bi === 6 || bi === 7) { // マジロボが とんできて、まほうで はこぶ
          const q = bi === 7 ? 1 : Math.min(1, bt / 0.7), wx = 440 - 126 * q * (2 - q), wy = 92 - (bi === 7 ? up : 0) + Math.sin(t * 6) * 3 + (talking("wiz") ? Math.sin(t * 40) * 1.5 : 0); if (bi === 7) for (let k = 0; k < 26; k++) { const a = (t * 1.5 + k / 26) % 1; R(X + 20 + (k * 41) % 124, F - 56 * a - up, 3, 3, k % 2 ? "#c08aff" : "#ffe14a"); } fn.drawMajirobo(Math.round(wx), Math.round(wy), false, bi === 7);
        }
        const LX = 60; let px = X - 16, py = -34 + 92 * Math.pow(Math.min(1, bt / 0.7), 2), pose = "jump"; if (hit) { const q = bi > 1 ? 1 : Math.min(1, bt / 0.9); px = X - 16 - (X - 16 - LX) * q; py = 58 + 86 * q - Math.sin(q * 3.14) * 46; if (q >= 1) pose = "idle"; } if (bi === 8) { const h = Math.abs(Math.sin(t * 8)) * 16; py -= h; pose = h > 3 ? "jump" : "idle"; }
        popo(pose, px, py); ctx.restore(); if (bi === 1 && bt < 0.25) R(0, 0, W, H, `rgba(255,255,255,${1 - bt * 4})`);
        if (bi === 5 && bt > 0.55) { if (!thud) { thud = true; Snd.play("dokkan"); } }
        if (bi === 8) { for (let k = 0; k < 40; k++) R((k * 53 + Math.sin(t * 2 + k) * 8) % W, (k * 37 + t * 60) % 176, 3, 4, ["#ff69b4", "#ffe14a", "#5affc8", "#6ab8ff"][k % 4]); A.drawText(ctx, "WORLD 8 CLEAR!", W / 2, 40, "#ffe14a", { align: "center", outline: O, scale: 2 }); }
        if (bi === 9) A.drawText(ctx, "?", LX + 38, 146 + Math.sin(t * 4) * 2, "#ffe14a", { outline: O, scale: 2 });
        return { crane: [X - 10, 54, false], popo: [LX + 16, 104, false], wiz: [180, 62, false] };
      },
      // ポポシティから 帰る 道 (夕やけの 海の 上の てつの はし)
      home() { return road(false); },
      sky() { return road(true); },
      lair() {
        secret(3, false);
        const inn = Math.min(1, st / 1.2), wx = -40 + 140 * inn, wy = 116 + Math.sin(t * 5) * 4 + (talking("wiz") ? Math.sin(t * 40) * 1.5 : 0);
        fn.drawMajirobo(Math.round(wx), Math.round(wy), false, bi === 2);
        return { wiz: [wx + 10, 46, false] };
      },
      // 3つが ぐるぐる まわって、1つの 光に なる
      fuse() {
        const beam = beat().beam, j = bi > 0 ? Math.round(Math.sin(t * 50) * (beam ? 3 : 1.5)) : 0; ctx.save(); ctx.translate(j, 0); secret(3, false, true); fn.drawMajirobo(100, Math.round(116 + Math.sin(t * 5) * 4), false, true);
        const u = Math.min(1, st / 1.4), v = Math.min(1, Math.max(0, (st - 3) / 3.2)), rad = 44 * (1 - v), gx = 262, gy = 86;
        for (let k = 4; k > 0; k--) { ctx.fillStyle = "rgba(110,150,255,0.17)"; ctx.beginPath(); ctx.arc(gx, gy, Math.max(0, (10 + v * 34) * (k / 3) * u + Math.sin(t * 9 + k) * 2), 0, Math.PI * 2); ctx.fill(); }
        if (!beam) for (let i = 0; i < 3; i++) { const a = st * (1.5 + v * 5) * u + (i - 1) * 2.09 - Math.PI / 2, tx = gx + Math.cos(a) * rad, ty = gy + Math.sin(a) * rad * 0.75, sx = 200 + i * 62; thing(i, sx + (tx - sx) * u, 128 + (ty - 128) * u, true); }
        for (let k = 0; k < 20; k++) { const q = 1 - (t * 1.3 + k / 20) % 1, a = k * 2.4 + t; R(gx + Math.cos(a) * q * 90 * u, gy + Math.sin(a) * q * 60 * u, 2, 2, k % 2 ? "#a8d8ff" : "#fff6a0"); }
        if (beam) { const w = 14 + Math.min(1, bt * 3) * 26 + Math.sin(t * 40) * 3; R(gx - w, 0, Math.round(w * 2), 176, "rgba(90,130,255,0.6)"); R(gx - w * 0.6, 0, Math.round(w * 1.2), 176, "#a8d8ff"); R(gx - w * 0.3, 0, Math.round(w * 0.6), 176, "#ffffff"); }
        ctx.restore(); if (beam && bt < 0.3 || bt > 1.5 && beam) R(0, 0, W, H, `rgba(255,255,255,${bt < 0.3 ? 1 - bt / 0.3 : Math.min(1, (bt - 1.5) * 2.2)})`);
        return { wiz: [110, 46, false] };
      },
      // ポポ諸島を 上から: へいわ → 空が くらくなって、あおい 光が まん中に おちる
      isles() {
        const b = beat(), shake = b.hit ? Math.round(Math.sin(t * 60) * 5 * (1 - bt / 1.2)) : 0, dk = !b.dark ? 0 : bi === 2 ? Math.min(1, bt / 1.5) : 1;
        ctx.save(); ctx.translate(shake, 0); fn.isles(t, 0); clouds(dk);
        const hop = talking("popo") ? Math.abs(Math.sin(t * 9)) * 6 : 0, inn = bi === 0 ? Math.min(1, bt / 1.6) : 1; // 左から 走って くる
        popo(inn < 1 ? "walk_right" + (Math.floor(t * 14) % 2 ? 1 : 2) : hop > 2 ? "jump" : "idle", -30 + 106 * inn, 134 - hop);
        if (b.fall) { const q = Math.min(1, bt / 1.7), e = q * q, x = 330 + (CX - 330) * e, y = -30 + (CY + 30) * e; for (let k = 12; k >= 0; k--) { const p = Math.max(0, e - k * 0.035), r = 11 - k * 0.7; ctx.globalAlpha = 1 - k / 14; const X = 330 + (CX - 330) * p, Y = -30 + (CY + 30) * p; ctx.fillStyle = k ? "#4a8aff" : "#ffffff"; ctx.beginPath(); ctx.arc(X, Y, Math.max(1, r), 0, 7); ctx.fill(); } ctx.globalAlpha = 1; R(x - 4, y - 4, 8, 8, "#ffffff"); }
        if (b.hit) for (let k = 0; k < 3; k++) { ctx.strokeStyle = `rgba(200,235,255,${Math.max(0, 1 - bt)})`; ctx.lineWidth = 4; ctx.beginPath(); ctx.ellipse(CX, CY, 8 + bt * (70 + k * 60), 5 + bt * (40 + k * 34), 0, 0, 7); ctx.stroke(); }
        ctx.restore(); if (b.hit && bt < 0.5) R(0, 0, W, H, `rgba(255,255,255,${1 - bt * 2})`);
        return { popo: [92, 104, false] };
      },
      // 海の 中から ザバーッと あらわれる
      rise() {
        const upT = bi === 0 ? 0 : bi === 1 ? Math.min(1, bt / 3.2) : 1, e = upT * upT * (3 - 2 * upT), roar = beat().roar, j = bi < 3 ? Math.round(Math.sin(t * 46) * (roar ? 4 : 1 + e * 1.5)) : 0, sea = 168, sl = bi < 3 ? 0 : bi > 3 ? 1 : Math.min(1, bt / 0.5), kx = 192 + 66 * sl * (2 - sl); // しゃべる ときは 右に よる
        ["#0a0a20", "#10102e", "#181840", "#222254", "#2e2e68", "#3c3c7c"].forEach((c, i) => R(0, i * 28, W, 28, c));
        const fl = (t * 0.9) % 1; if (fl < 0.12) { R(0, 0, W, sea, "rgba(140,160,255,0.35)"); bolt(Math.floor(t * 0.9) % 2 ? 60 : 320, 0, 150, Math.floor(t * 0.9)); }
        for (let k = 0; k < 9; k++) for (const [c, d] of [["#1a1a30", 0], ["#2c2c4a", -4]]) { const x = ((k * 61 + t * 14) % (W + 120)) - 60; ctx.fillStyle = c; ctx.beginPath(); ctx.ellipse(x, 16 + (k % 3) * 9 + d, 44, 13, 0, 0, 7); ctx.fill(); }
        ctx.save(); ctx.translate(j, 0);
        for (const [x, w] of [[34, 62], [350, 58]]) { for (let d = 0; d < 14; d++) { const q = Math.round(w * Math.sqrt(d / 14)); R(x - q, sea - 14 + d, q * 2, 1, d < 3 ? "#6a8a5a" : "#8a7a58"); } fn.palm(x - 12, sea - 10, -1, t * 3); fn.palm(x + 14, sea - 11, 1, t * 3); }
        const talk = talking("king"); ctx.save(); ctx.beginPath(); ctx.rect(-10, 0, W + 20, sea + 6); ctx.clip(); king(kx + (talk ? Math.sin(t * 30) : 0), sea + 216 - e * 196, 3, roar || talk && Math.floor(t * 7) % 2 === 0, bi >= 2); ctx.restore();
        R(-10, sea, W + 20, H - sea, "#142a5c"); for (let k = 0; k < 7; k++) for (let x = -20; x < W + 20; x += 24) R(x + ((k * 11 + t * (20 + k * 6)) % 24), sea + 2 + k * 8, 12, 2, k % 2 ? "#2a4c90" : "#5a8ad0");
        for (let k = 0; k < 44; k++) { const q = (t * 1.1 + k * 0.137) % 1, d = ((k * 37) % 100) / 50 - 1, p = bi === 0 ? 0.35 : bi === 1 ? 1 : 0.4; R(kx + d * (62 + q * 46), sea - Math.sin(q * 3.14) * 58 * p, 3, 4, k % 3 ? "#8ac4ff" : "#ffffff"); }
        for (let x = -78; x < 78; x += 6) R(kx + x, sea - 3 + Math.sin(t * 8 + x) * 3, 7, 7, "#d8ecff");
        ctx.restore(); if (roar) { for (let k = 0; k < 4; k++) { const q = (bt * 1.4 + k / 4) % 1; ctx.strokeStyle = `rgba(160,200,255,${1 - q})`; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(192, 110, 30 + q * 190, 0, 7); ctx.stroke(); } if (bt < 0.25) R(0, 0, W, H, `rgba(255,255,255,${1 - bt * 4})`); }
        return { king: [78, 60, false] };
      },
      // ゴゴゴゴ… 島よりも 大きな ワールドが 海から 出てくる
      world() {
        const g = Math.min(1, Math.max(0, (st - 1.4) / 4.4)), e = g * g * (3 - 2 * g), sea = 178, land = beat().land, j = bi < 3 ? Math.round(Math.sin(t * 50) * (1 + e * 3)) : land ? Math.round(Math.sin(t * 60) * 5 * Math.max(0, 1 - bt)) : 0;
        ["#08081a", "#0c0c26", "#141436", "#1c1c48", "#26265a", "#32326c"].forEach((c, i) => R(0, i * 30, W, 30, c));
        const fl = (t * 1.1) % 1; if (fl < 0.12) { R(0, 0, W, sea, "rgba(140,160,255,0.3)"); bolt([36, 350, 90][Math.floor(t * 1.1) % 3], 0, 170, Math.floor(t * 1.1)); }
        for (let k = 0; k < 9; k++) for (const [c, d] of [["#121226", 0], ["#22223e", -4]]) { ctx.fillStyle = c; ctx.beginPath(); ctx.ellipse(((k * 61 + t * 14) % (W + 120)) - 60, 14 + (k % 3) * 8 + d, 44, 12, 0, 0, 7); ctx.fill(); }
        ctx.save(); ctx.translate(j, 0); window.PopoMeteoWorld.draw(ctx, 192, sea, 156, 118, t, e);
        for (const [x, w] of [[14, 30], [372, 26]]) { for (let d = 0; d < 8; d++) { const q = Math.round(w * Math.sqrt(d / 8)); R(x - q, sea - 8 + d, q * 2, 1, "#5a5a48"); } fn.palm(x, sea - 5, x < 99 ? -1 : 1, t * 4); } // 島と くらべると こんなに 大きい
        R(-10, sea, W + 20, H - sea, "#0e1e46"); for (let k = 0; k < 6; k++) for (let x = -20; x < W + 20; x += 24) R(x + ((k * 11 + t * (20 + k * 6)) % 24), sea + 3 + k * 7, 12, 2, k % 2 ? "#1e3a78" : "#4a78c0");
        if (e < 1) for (let k = 0; k < 90; k++) { const q = (t * 1.2 + k * 0.137) % 1, d = ((k * 37) % 100) / 50 - 1; R(192 + d * (150 + q * 40), sea - Math.sin(q * 3.14) * (18 + e * 34), 3, 4, k % 3 ? "#8ac4ff" : "#ffffff"); }
        for (let x = -164; x < 164; x += 6) R(192 + x, sea - 3 + Math.sin(t * 8 + x) * 3, 7, 6, "#d8ecff");
        const talk = talking("king"); if (bi >= 3) { const q = land ? Math.min(1, bt / 0.35) : 1; king(192 + (talk ? Math.sin(t * 30) : 0), -30 + 107 * q * q, 1, land || talk && Math.floor(t * 7) % 2 === 0, true); }
        ctx.restore(); if (land && bt > 0.35 && bt < 0.6) R(0, 0, W, H, `rgba(255,255,255,${1 - (bt - 0.35) * 4})`);
        return { king: [80, 44, false] };
      },
      // まん中に そびえる 巨大ワールドと キングメテオ
      after() {
        fn.isles(t, 1); clouds(1);
        for (let k = 0; k < 3; k++) { const q = (t * 0.5 + k / 3) % 1; ctx.strokeStyle = `rgba(200,235,255,${(1 - q) * 0.7})`; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(CX, CY + 6, 34 + q * 50, 11 + q * 20, 0, 0, 7); ctx.stroke(); }
        const roar = beat().end; R(CX - 70, CY + 22, 170, 8, "#0c1c44"); window.PopoMeteoWorld.draw(ctx, CX + 18, CY + 28, 88, 106, t, 1); king(CX + 18 + (roar ? Math.sin(t * 40) * 2 : 0), CY + 28 - 91, 1, roar, true);
        for (let x = -92; x < 92; x += 5) R(CX + 18 + x, CY + 25 + Math.sin(t * 7 + x) * 2, 6, 4, "#d8ecff");
        const hop = talking("popo") ? Math.abs(Math.sin(t * 9)) * 8 : 0, hero = A.popoFrame(hop > 3 ? "jump" : "idle", "normal", null); ctx.drawImage(hero, 26, Math.round(142 - hop), 64, 64);
        if (roar && bt > 0.4) A.drawText(ctx, "THE FINAL BATTLE!", W / 2 + 34, 186, "#ffe14a", { align: "center", outline: O, scale: 2 });
        return { popo: [60, 112, false] };
      },
      report() {
        secret(0, true);
        const inn = Math.min(1, st / 1.2), wx = W + 40 - 200 * inn, wy = 66 + Math.sin(t * 5) * 4 + (talking("wiz") ? Math.sin(t * 40) * 1.5 : 0);
        fn.drawMajirobo(Math.round(wx), Math.round(wy), true, false);
        return { crane: [104, 58, false], wiz: [wx - 10, 104, true] };
      },
      three() {
        secret(beat().n, true);
        return { crane: [104, 58, false] };
      },
      // だいの 後ろに 大きな 黒い かげ…
      shadow() {
        const j = Math.round(Math.sin(t * 40) * Math.min(1.5, st));
        ctx.save(); ctx.translate(j, 0); secret(3, false);
        const im = window.PopoChars.img("meteo2", 0, false), up = Math.min(1, st / 1.8), z = 2.5, w = im.width * z, h = im.height * z, x = 118 - w / 2, y = 180 - h * (0.3 + 0.7 * up);
        const c = document.createElement("canvas"); c.width = im.width; c.height = im.height; const g = c.getContext("2d"); g.drawImage(im, 0, 0); g.globalCompositeOperation = "source-in"; g.fillStyle = "#050308"; g.fillRect(0, 0, c.width, c.height);
        for (let k = 3; k > 0; k--) { ctx.fillStyle = `rgba(150,40,200,${0.16})`; ctx.beginPath(); ctx.arc(118, 116, 56 + k * 14 + Math.sin(t * 3) * 3, 0, Math.PI * 2); ctx.fill(); }
        ctx.save(); ctx.beginPath(); ctx.rect(0, 0, W, 176); ctx.clip(); ctx.drawImage(c, Math.round(x), Math.round(y), Math.round(w), Math.round(h)); ctx.restore();
        if (beat().eyes && bt > 0.3) for (const e of [-1, 1]) { const o = Math.min(1, (bt - 0.3) * 5), ex = 112 + e * 16; R(ex - 7, 124 - 3 * o, 14, Math.max(1, Math.round(7 * o)), "#ff2a3a"); R(ex - 3, 124 - 1 * o, 5, Math.max(1, Math.round(3 * o)), "#ffd0a0"); }
        ctx.restore();
        return { crane: [250, 58, false] };
      },
      // 1. さばくの あさ: サンが のぼってきて、ポポが 歩いてくる
      morning() {
        fn.background("desertsun", st * 10);
        fn.ground("desertsun", 176, st < 5.4 ? st * 0 : 0);
        const up = Math.min(1, st / 1.8), sy = 150 - 82 * (1 - (1 - up) * (1 - up));
        if (up < 1) { ctx.save(); ctx.beginPath(); ctx.rect(0, 0, W, 176); ctx.clip(); }
        fn.drawSun({ sx: 262, y: sy + (talking("sun") ? Math.abs(Math.sin(t * 9)) * -3 : 0), state: "calm", t });
        if (up < 1) ctx.restore();
        const walk = Math.min(1, st / 4), px = -30 + 120 * walk;
        const hop = talking("popo") ? Math.abs(Math.sin(t * 8)) * 10 : 0;
        popo(walk < 1 ? "walk_right" + (Math.floor(t * 8) % 2 ? 1 : 2) : hop > 3 ? "jump" : "idle", px, 144 - hop);
        return { sun: [262, 130, true], popo: [px + 16, 96, false] };
      },
      // 2. クレインの メカこうじょう: モニターに ポポが うつっている
      factory() {
        ["#120a1c", "#1c1028", "#281634", "#341c3e", "#402244"].forEach((c, i) => R(0, i * 45, W, 45, c));
        for (let k = 0; k < 9; k++) { R(k * 48 - 4, 0, 3, 176, "#1a0e26"); for (let j = 0; j < 4; j++) R(k * 48 - 4, 26 + j * 42, 3, 3, "#6a4a7a"); }
        // まわる はぐるま
        for (const [gx, gy, rr, sp] of [[26, 60, 24, 0.8], [66, 38, 15, -1.3], [362, 52, 22, -0.9]]) {
          ctx.save(); ctx.translate(gx, gy); ctx.rotate(t * sp); ctx.fillStyle = "#54406a";
          for (let k = 0; k < 8; k++) { ctx.rotate(Math.PI / 4); ctx.fillRect(-4, -rr - 4, 8, 8); }
          ctx.beginPath(); ctx.arc(0, 0, rr, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = "#281634"; ctx.beginPath(); ctx.arc(0, 0, rr * 0.4, 0, Math.PI * 2); ctx.fill(); ctx.restore();
        }
        // モニター
        R(136, 26, 112, 72, O); R(138, 28, 108, 68, "#7a8098"); R(143, 33, 98, 58, "#f0c878");
        R(143, 33, 98, 30, "#8ac8f0"); R(143, 60, 98, 4, "#fae0a0");
        popo("walk_right" + (Math.floor(t * 8) % 2 ? 1 : 2), 176, 50);
        for (let y = 33; y < 91; y += 3) R(143, y, 98, 1, "rgba(20,10,40,0.18)");
        if (Math.floor(t * 3) % 2) { R(146, 36, 5, 5, "#ff3a3a"); }
        R(0, 176, W, H - 176, "#2a2038"); R(0, 176, W, 3, "#8a7aa0");
        for (let k = 0; k < 14; k++) R(k * 32 - 6, 182, 16, 5, k % 2 ? "#d8a020" : "#1a1428");
        // クレイン (2 ばいの 大きさ) と マジロボ
        const shake = talking("crane") ? Math.round(Math.sin(t * 24)) : 0;
        const im = window.PopoChars.img("crane", Math.floor(t * (talking("crane") ? 5 : 1.5)) % 2, true);
        const cw = im.width * 1.7, ch = im.height * 1.7;
        ctx.drawImage(im, Math.round(78 - cw / 2), Math.round(177 - ch + shake), Math.round(cw), Math.round(ch));
        const inn = Math.min(1, Math.max(0, st - 0.4) / 1.2);
        let wx = W + 40 - 96 * inn, wy = 136 + Math.sin(t * 3) * 3;
        if (beat().fly) { wx += bt * bt * 60; wy -= bt * bt * 130; }
        fn.drawMajirobo(Math.round(wx), Math.round(wy), !beat().fly, talking("wiz"));
        return { crane: [82, 58, false], wiz: [wx, 76, false] };
      },
      // 3. マジロボが さばくの 空を とんで サンの ところへ
      chase() {
        fn.background("desertsun", 60 + st * 90);
        fn.ground("desertsun", 176, st * 160);
        const a = beat().away ? bt : 0;
        fn.drawSun({ sx: 330, y: 62, state: "calm", t });
        const wx = Math.min(130, -40 + st * 110) + a * a * 110, wy = 120 + Math.sin(t * 5) * 5 - a * a * 24;
        for (let k = 1; k < 8; k++) { const q = (t * 3 + k * 0.37) % 1; R(wx - 14 - k * 11 + q * 5, wy + 8 + Math.sin(t * 6 + k) * 7, 3, 3, ["#ff6ad8", "#b06aff", "#ffe14a"][k % 3]); }
        fn.drawMajirobo(Math.round(wx), Math.round(wy), false, talking("wiz"));
        if (a > 0) R(0, 0, W, H, `rgba(60,10,70,${Math.min(0.5, a * 0.3)})`);
        return { wiz: [wx, 50, false] };
      },
      // 5-5 の 1: 雲が あやしくなって、大きな かげが とおる
      cloudy() {
        fn.yusou().back(st * 14, t);
        const r = beat().rumble ? bt : 0;
        if (r) fn.yusou().drawPlane({ sx: r * 270 - 240, y: 30, t, open: 0 });
        fn.ground("sora", 176, 0);
        if (r) { ctx.globalAlpha = 0.35; R(r * 270 - 240, 178, 236, 10, "#1a1030"); ctx.globalAlpha = 1; }
        const walk = Math.min(1, st / 2.4), px = -30 + 160 * walk, hop = r && r < 0.4 ? Math.sin(r / 0.4 * Math.PI) * 14 : 0;
        popo(walk < 1 ? "walk_right" + (Math.floor(t * 8) % 2 ? 1 : 2) : hop > 2 ? "jump" : "idle", px + (r ? Math.round(Math.sin(t * 50)) : 0), 144 - hop);
        return { popo: [px + 16, 108, false] };
      },
      // 5-5 の 2: ゆそうきの 中。モニターの クレインと、ならんだ クレインぐん
      cargo() {
        const j = Math.round(Math.sin(t * 13)); // ゆれる
        R(0, 0, W, H, "#2c2840");
        for (let k = 0; k < 9; k++) { const x = k * 48 + 4; R(x, 0, 8, 176, "#48425e"); R(x, 0, 2, 176, "#6a6484"); for (let y = 24; y < 170; y += 22) R(x + 4, y, 2, 2, "#1c1830"); }
        for (const x of [22, 70, 310, 358]) { R(x - 1, 63, 24, 24, O); R(x, 64, 22, 22, "#7a7498"); R(x + 2, 66, 18, 18, "#8a8a98"); for (let q = 0; q < 2; q++) { const o = (t * 40 + q * 14 + x) % 30; R(x + 2 + Math.max(0, 18 - o), 70 + q * 7, Math.min(6, Math.max(0, o - 2)), 2, "#c8c8d4"); } }
        const talk = talking("crane"); // モニター
        R(130, 22 + j, 124, 78, O); R(132, 24 + j, 120, 74, "#7a8098"); R(138, 30 + j, 108, 62, "#4a1a3a"); 
        for (let k = 0; k < 6; k++) R(138, 30 + j + k * 11, 108, 5, "#5a2446");
        const im = window.PopoChars.img("crane", Math.floor(t * (talk ? 5 : 1.5)) % 2, true);
        ctx.drawImage(im, 164, 32 + j + (talk ? Math.round(Math.sin(t * 24)) : 0));
        for (let y = 30; y < 92; y += 3) R(138, y + j, 108, 1, "rgba(20,10,40,0.2)");
        if (Math.floor(t * 3) % 2) R(142, 34 + j, 5, 5, "#ff3a3a");
        R(0, 176, W, H - 176, "#3a3450"); R(0, 176, W, 3, "#9a94b8");
        for (let k = 0; k < 14; k++) R(k * 32 - 6, 182, 16, 5, k % 2 ? "#d8a020" : "#1a1428"); // しましま
        const go = talking("dokuro"), F = Math.floor(t * 6);
        const man = (n, x, i, flip, up) => { const m = window.PopoChars.img(n, (F + i) % 2, flip); ctx.drawImage(m, x, Math.round(177 - m.height - (up ? Math.abs(Math.sin(t * 10 + i)) * 8 : 0))); };
        const cheer = go && bt > 1;
        man("bomb", 28, 0, true, cheer); man("zeroone", 60, 1, false, cheer); man("bomb", 102, 2, true, cheer); man("zeroone", 134, 3, false, cheer);
        const d = window.PopoChars.img("dokurobom", F % 2, false); ctx.drawImage(d, 178, Math.round(151 - (go ? Math.abs(Math.sin(t * 9)) * 7 : 0)));
        for (let i = 0; i < 4; i++) { const scared = talking("para"); fn.yusou().drawParagumi(242 + i * 32 + (scared ? Math.sin(t * 45 + i) * 1.5 : 0), 177 - (cheer && i ? Math.abs(Math.sin(t * 10 + i)) * 6 : 0), true, Math.sin(t * 3 + i) * 0.4, 0); }
        return { crane: [192, 110, true], dokuro: [194, 112, false], para: [306, 106, false] };
      },
      // 5-5 の 3: ハッチが ひらいて、とびおりる
      jump() {
        fn.yusou().back(st * 60, t);
        const go = bi >= 1 ? st - 1.4 : -1, op = bi >= 2 ? bt : -1;
        // 雲が 下から 上へ (おちている かんじ)
        const men = [["bomb", 60, 0.5], ["para", 192, 0], ["zeroone", 280, 0.35], ["para", 116, 0.7], ["dokurobom", 330, 0.8], ["para", 246, 1.0]];
        const lift = go > 0 ? go * go * 34 : 0;
        fn.yusou().drawPlane({ sx: 74, y: 40 - lift, t, open: Math.min(1, st) });
        for (let k = 0; k < 12 && go > 0; k++) R((k * 61) % W, H - ((t * 260 + k * 47) % (H + 30)), 1, op >= 0 ? 8 : 22, "rgba(255,255,255,0.5)");
        for (const [n, x, d] of men) {
          const u = go - d; if (u < 0) continue;
          const sx = 192 + (x - 192) * Math.min(1, u * 1.2), y0 = Math.min(150 - d * 30, 96 + u * 90);
          if (n === "para") { const sw = Math.sin(t * 2.4 + x); fn.yusou().drawParagumi(sx + (op >= 0 ? sw * 10 : 0), y0 + 8 - (op >= 0 ? Math.min(1, op * 3) * 14 : 0), op >= 0 ? Math.min(1, 0.4 + op * 3) : 0.35 + Math.abs(Math.sin(t * 18 + x)) * 0.15, op >= 0 ? sw : Math.sin(t * 20 + x), 0); }
          else { const m = window.PopoChars.img(n, Math.floor(t * 10) % 2, x > 192 && n !== "zeroone"); ctx.drawImage(m, Math.round(sx - m.width / 2), Math.round(y0 - m.height + (op >= 0 ? op * op * 60 : 0))); }
        }
        return { para: [192, op >= 0 ? 72 : 84, false] };
      },
      // 5-5 の 4: ポポの 上に どんどん おりてくる
      landing() {
        fn.yusou().back(40, t);
        fn.yusou().drawPlane({ sx: -40 + st * 34, y: 24, t, open: 1 });
        fn.ground("sora", 176, 0);
        for (let i = 0; i < 4; i++) { const sw = Math.sin(t * 2.4 + i * 1.7); fn.yusou().drawParagumi(190 + i * 52 + sw * 10, Math.min(176, 70 + (i * 37) % 50 + st * 24), true, sw, Math.floor(t * 6) % 2); }
        const hop = talking("popo") ? Math.abs(Math.sin(t * 9)) * 12 : 0;
        popo(hop > 3 ? "jump" : "idle", 84, 144 - hop);
        return { popo: [100, 104, false] };
      },
      // 4. ピラミッドの てっぺんから 水が ドバーッ!
      gush() {
        fn.background("desertsun", 0);
        const open = bi > 0, k = open ? Math.min(1, (st - 1.4) / 0.6) : 0;
        fn.drawSun({ sx: 60, y: 58, state: "healed", t });
        const px = 220 + (open ? 0 : Math.round(Math.sin(t * 50) * Math.min(2, st * 1.6)));
        if (open) { // 水ばしらと しずく
          R(px - 9, 72 - 60 * k, 18, 20 + 60 * k, "#1a5a9a"); R(px - 8, 72 - 60 * k, 16, 20 + 60 * k, "#4ab8f0"); R(px - 4, 72 - 60 * k, 4, 20 + 60 * k, "#c8f4ff");
          for (let i = 0; i < 70; i++) { const q = (t * 0.7 + i * 0.137) % 1, d = ((i * 37) % 100) / 50 - 1; if (st - 1.4 > q * 1.4) R(px + d * q * 150, 14 - Math.sin(q * 3.1) * 8 + q * q * 165, 2 + i % 2, 3, i % 3 ? "#5ac8ff" : "#d8f8ff"); }
          const f = st - 1.4; // ギラミッドは おそらの かなたへ
          if (f < 1.3) { const im = window.PopoChars.img("giramid", 0), z = 1 - f / 1.5; ctx.save(); ctx.translate(px + f * 110, 60 - f * 50); ctx.rotate(f * 12); ctx.imageSmoothingEnabled = false; ctx.drawImage(im, -21 * z, -18 * z, 42 * z, 36 * z); ctx.restore(); }
          else if (f < 1.9) { const x = px + 143, y = 22; R(x - 6, y, 13, 1, "#ffffff"); R(x, y - 6, 1, 13, "#ffffff"); R(x - 2, y - 2, 5, 5, "#fff6a0"); }
        }
        for (let y = 0; y < 100; y++) { const w = Math.round(y * 1.1); R(px - w - 1, 78 + y, w * 2 + 2, 1, O); R(px - w, 78 + y, w, 1, y % 10 === 9 ? "#c0904a" : "#e8c078"); R(px, 78 + y, w, 1, y % 10 === 9 ? "#8a6430" : "#b08a48"); }
        R(px - 9, 158, 18, 20, O); R(px - 7, 160, 14, 18, "#2a1a10");
        fn.ground("desertsun", 176, 0);
        const hop = open ? Math.abs(Math.sin(t * 6)) * 14 : 0;
        popo(hop > 3 ? "jump" : "idle", 84, 144 - hop);
        return { sun: [60, 116, true] };
      },
      // 5. すなまちに 水が もどった!
      town() {
        const c = beat().cam; cam += (c - cam) * 0.07; if (st < 0.05) cam = c;
        fn.town(cam, t);
        const x = [300, 540, 760][c === 230 ? 0 : c === 400 ? 1 : 2] - cam;
        popo(Math.floor(t * 3) % 2 ? "jump" : "idle", x + 28, 152 - Math.abs(Math.sin(t * 5)) * 9);
        if (beat().end) { ctx.textAlign = "center"; A.drawText(ctx, "WORLD 4 CLEAR!", W / 2, 60, "#ffe14a", { align: "center", outline: O, scale: 2 }); ctx.textAlign = "left"; }
        return { kid: [300 - cam, 104, false], ohana: [560 - cam, 92, false], chief: [760 - cam, 104, false] };
      },
    };

    function draw() {
      if (!scenes) return;
      const at = SCENE[scenes[si].scene]();
      // 上と 下の 黒い おび
      const bar = Math.round(18 * Math.min(1, t / 0.5));
      R(0, 0, W, bar, "#000000"); R(0, H - bar, W, bar, "#000000");
      const say = beat().say;
      if (say && bt < beat().dur && end < 0) {
        const [x, y, below] = at[say[0]];
        fn.sayBubble(say.slice(1), x, y, COL[say[0]], below, x);
      }
      A.drawText(ctx, "A: NEXT  START: SKIP", W - 8, H - 12, "#8a80b0", { align: "right" });
      const left = si < scenes.length - 1 && bi === scenes[si].beats.length - 1 ? beat().dur - bt : 1;
      const dark = end >= 0 ? Math.min(1, end / 0.35) : Math.max(0, 1 - st / 0.35, 1 - left / 0.3);
      if (dark > 0) R(0, 0, W, H, `rgba(0,0,0,${dark})`);
    }

    return { king: (x, y, tt) => { const o = t; t = tt; king(x, y, 1, false, true); t = o; }, has: (n) => !!MOVIES[n], play, update, draw, get scene() { return scenes && si + ":" + bi; } };
  }

  window.PopoMovie = { create };
})();
