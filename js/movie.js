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
        { dur: 3.6, say: ["crane", "クレイン", "フフフ… もうすぐだ。", "もうすぐ 「あいつ」が…!"] },
        { dur: 2.6, eyes: true },
      ] },
    ],
    // 8-6 の あと: ひみつの へやへ にげた クレイン (「あいつ」の 名前は まだ 言わない)
    biruEnd: [
      { scene: "report", music: "kichi", beats: [
        { dur: 1.6 },
        { dur: 3.4, say: ["wiz", "マジロボ", "ク、クレインさま〜!", "ビルを とられました〜!"] },
        { dur: 3.4, say: ["crane", "クレイン", "ぬぬぬ… おのれ ポポ!", "だが まだ おわりでは ない!"] },
      ] },
      { scene: "shadow", beats: [
        { dur: 1.8, rumble: true },
        { dur: 3.6, say: ["crane", "クレイン", "「あいつ」さえ 目を さませば…", "フフフ… ハーッハッハ!!"] },
        { dur: 2.6, eyes: true },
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
  const COL = { kid: "#4a9a3a", ohana: "#d0a000", chief: "#7a4ac8",  sun: "#e8501a", popo: "#d8408a", crane: "#a87810", wiz: "#8a3ad8", dokuro: "#4a4a5a", para: "#1a8a7a" };

  function create(env) {
    const { ctx, W, H, A, Input, Snd, fn } = env;
    const O = A.OUTLINE;
    let scenes = null, si = 0, bi = 0, bt = 0, st = 0, t = 0, end = -1, cam = 0;
    const R = (x, y, w, h, c) => { ctx.fillStyle = c; ctx.fillRect(Math.round(x), Math.round(y), w, h); };
    const beat = () => scenes[si].beats[bi];
    const music = () => { const m = scenes[si].music; if (m) { Snd.stopMusic(); Snd.playMusic(m); } };

    function play(name) {
      scenes = MOVIES[name];
      si = bi = bt = st = t = 0; end = -1;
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
      if (beat().item) Snd.play("appear");
      if (beat().go) Snd.play("tane");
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

    // 6-6 の あとの ひみつの へや。glow = あかるい 台の かず
    function secret(glow, crane) {
      ["#0c0814", "#120c1e", "#181028", "#1e1432", "#24183a"].forEach((c, i) => R(0, i * 45, W, 45, c));
      for (let k = 0; k < 9; k++) { R(k * 48 - 4, 0, 3, 176, "#0a0610"); for (let j = 0; j < 4; j++) R(k * 48 - 4, 26 + j * 42, 3, 3, "#4a345a"); }
      R(0, 176, W, H - 176, "#1c1628"); R(0, 176, W, 3, "#6a5a80");
      for (let k = 0; k < 14; k++) R(k * 32 - 6, 182, 16, 5, k % 2 ? "#a07818" : "#120e1c");
      for (let i = 0; i < 3; i++) {
        const x = 200 + i * 62, on = i < glow, y = 128 + (on ? Math.sin(t * 2.4 + i) * 4 : 0);
        if (on) { ctx.fillStyle = "rgba(255,240,150,0.16)"; ctx.beginPath(); ctx.moveTo(x - 8, 0); ctx.lineTo(x + 8, 0); ctx.lineTo(x + 28, 176); ctx.lineTo(x - 28, 176); ctx.fill(); }
        R(x - 19, 154, 38, 23, O); R(x - 18, 155, 36, 21, "#4a4460"); R(x - 18, 155, 36, 3, on ? "#ffe14a" : "#6a6484"); R(x - 4, 163, 8, 6, on ? "#ff5a4a" : "#2a2438");
        ctx.save(); if (!on) ctx.globalAlpha = 0.25;
        if (i === 0) { const c = fn.crown(); ctx.drawImage(c, Math.round(x - c.width * 0.75), Math.round(y + 14 - c.height * 1.5), Math.round(c.width * 1.5), Math.round(c.height * 1.5)); }
        else if (i === 1) { // こわれた パーツ: はぐるま と 赤い レンズ
          ctx.save(); ctx.translate(x, y + 2); ctx.rotate(on ? t * 0.7 : 0.2);
          for (const [c, g] of [[O, 1], ["#9aa4bc", 0]]) { ctx.fillStyle = c; for (let k = 0; k < 8; k++) { ctx.rotate(Math.PI / 4); ctx.fillRect(-3 - g, -16 - g, 6 + g * 2, 8 + g * 2); } ctx.beginPath(); ctx.arc(0, 0, 11 + g, 0, Math.PI * 2); ctx.fill(); }
          ctx.restore(); R(x - 6, y - 4, 13, 13, O); R(x - 5, y - 3, 11, 11, "#4a5068"); R(x - 3, y - 1, 7, 7, on && Math.floor(t * 4) % 2 ? "#ff7a6a" : "#d82a3a"); R(x - 2, y, 2, 2, "#ffffff");
        } else fn.egg(x, y + 4, on ? Math.sin(t * 7) * 0.12 : 0);
        ctx.restore();
        if (on) for (let k = 0; k < 3; k++) { const q = (t * 0.8 + k / 3 + i * 0.2) % 1; R(x - 16 + ((k * 13 + i * 7) % 32), 150 - q * 44, 2, 2, "#fff6a0"); }
      }
      if (!crane) return;
      const im = window.PopoChars.img("crane", Math.floor(t * (talking("crane") ? 5 : 1.5)) % 2, true), cw = im.width * 1.7, ch = im.height * 1.7;
      ctx.drawImage(im, Math.round(78 - cw / 2), Math.round(177 - ch + (talking("crane") ? Math.round(Math.sin(t * 24)) : 0)), Math.round(cw), Math.round(ch));
    }

    const SCENE = {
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

    return { has: (n) => !!MOVIES[n], play, update, draw, get scene() { return scenes && si + ":" + bi; } };
  }

  window.PopoMovie = { create };
})();
