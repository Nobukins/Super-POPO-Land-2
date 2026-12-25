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
  };
  const COL = { sun: "#e8501a", popo: "#d8408a", crane: "#a87810", wiz: "#8a3ad8" };

  function create(env) {
    const { ctx, W, H, A, Input, Snd, fn } = env;
    const O = A.OUTLINE;
    let scenes = null, si = 0, bi = 0, bt = 0, st = 0, t = 0, end = -1;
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

    const SCENE = {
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
