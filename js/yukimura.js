// ポポゆきむら (ワールド 3 ポポゆきやまの 村)
// 3-1 を クリアすると、マップの 3-1 から ↓ で 行ける。オーロラの 見える 雪の 村。
// アイスキングが いる 間は おんせんが カチコチ。3-6 で たおすと (popo2.w3clear) おんせんが とけて、ポポも 入れる。
// あそび: 雪玉を ころがして 雪だるま、マフラーやさん、つるつるの スケートの 池。湊の クッキー・タキビー・カラツリーも すんでいる
// 左はしか 右はしまで 歩くと マップへ もどる。
// 使い方 (game.js から): const s = PopoYukimura.create({ ctx, W, H, A, Input, Snd })
//   s.open()  /  s.update(dt, tap) → true で 出ていく  /  s.draw()
(() => {
  "use strict";
  const JP_FONT = '12px "DotGothic16", "Hiragino Kaku Gothic ProN", "Hiragino Sans", "Noto Sans JP", "Meiryo", "IPAGothic", sans-serif';
  const WORLD_W = 1220, GROUND = 184, GRAV = 900, JUMP = -300, SPEED = 90, O = "#1a1030";
  const POND = [880, 1010], BATH = 716;

  // talk: アイスキングが いる 間 / warm: たおした あと
  const NPCS = [
    { x: 150, range: 0, kind: "popo", pal: { 0: "#7ac8ff", 2: "#3a7ac8" }, scarf: "#ff5a6a", name: "もんばんの ポポ",
      talk: ["ようこそ ポポゆきむらへ！\nさむいけど いい村だポ。", "でも アイスキングが あばれて\nじまんの おんせんが\nカチコチに なっちゃったポ…"],
      warm: ["ようこそ ポポゆきむらへ！", "おんせんが もどったポ！\nポカポカ あったまって いくポ〜！"] },
    { x: 284, range: 0, kind: "popo", pal: { 0: "#e0c8f0", 2: "#9a7ab8" }, scarf: "#8a5ac8", name: "おばあちゃん ポポ",
      talk: ["さむかったろう。\nあったかい スープを おのみ。", "ゴクゴク…\nからだが ポカポカ してきたポ！", "ゆきやまの おくの どうくつには\nアイスキングが おるそうじゃ。\n気をつけて おゆき。"],
      warm: ["ポポや、ありがとうねえ。\nスープの おかわりは どうじゃ？", "ゴクゴク…\nおいしい！ ポカポカだポ〜！"] },
    { x: 336, range: 0, kind: "takibee", name: "タキビー",
      talk: ["おいら タキビー！\nあたまの 火で スープを\nグツグツ してるんだ！", "さむい人は おいらの\nそばに おいで〜。\nポカポカだよ！", "でも おんせんの こおりは\nおいらの 火でも\nとけないんだ…"],
      warm: ["おんせんが とけたね！\nやったー！ メラメラ〜！", "スープも グツグツ！\nいつもより おいしく\nできたよ！"] },
    { x: 466, range: 14, speed: 30, kind: "popo", pal: { 0: "#ffe06a", 2: "#d09a20" }, scarf: "#3aa85a", name: "雪あそびの 子ども",
      talk: ["あそぼ あそぼ〜！", "そこの 雪玉を ころがすと\nどんどん 大きく なるポ！"],
      warm: ["アイスキングに かったの？\nすごい すごーい！", "ぼくも 大きくなったら\nポポみたいに なるポ！"] },
    { x: 570, range: 0, kind: "popo", pal: { 0: "#ffa860", 2: "#d0602a" }, scarf: "#ffffff", name: "マフラーやさん", shop: true,
      talk: ["いらっしゃい！\nポポに ぴったりの マフラーだポ！", "おだいは いらないポ。\nあったかくして いってポ！"] },
    { x: 822, range: 0, kind: "cookie", name: "クッキー",
      talk: ["ぼく クッキー！\nゆきやまに すんでる クマだよ。", "おんせんに 入るのが\nだいすき なんだけど…", "カチコチで 入れないんだ。\nおしりが つめた〜い！"],
      warm: ["ポポ！ おんせんが\nとけたよ！ ありがとう！", "ぼく、まいにち\n3かいも 入ってるんだ〜！"] },
    { x: 1080, range: 0, kind: "tree", name: "カラツリー",
      talk: ["……。\n（もりの カラツリーだポ。\nてきじゃ ないのかな？）", "…ぼく、たたかうのは きらい。\nここで ピカピカ してるのが\nすき なんだ。"],
      warm: ["…ピカピカ！\nきょうは いちばん\nきれいに ひかってるでしょ？"] },
    { x: 1142, range: 0, kind: "popo", pal: { 0: "#c8d0e0", 2: "#7a88a8" }, gear: "lincoln", scarf: "#c83a4a", name: "村の 長",
      talk: ["わしが 村の 長じゃ。", "アイスキングは こおりの だまを\nはいてくるが、\n上からは ふめる そうじゃ。", "たのんだぞ、ポポ！\nおんせんを とりもどして くれ！"],
      warm: ["おお、ポポよ！\nアイスキングを たおして\nくれたのじゃな！", "この オーロラは\n村みんなの ありがとうじゃ！"] },
  ];
  const ITEMS = [{ kind: "ball", x: 392 }, { kind: "bath", x: BATH }];

  const get = (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } };
  const set = (k, v) => { try { localStorage.setItem(k, v); } catch (e) { /* storage unavailable */ } };
  const warm = () => get("popo2.w3clear") === "1" || get("popo2.world4") === "1";
  const hash = (a, b) => { let h = (a * 374761393 + b * 668265263) | 0; h = (h ^ (h >>> 13)) * 1274126177; return ((h ^ (h >>> 16)) >>> 0) % 1000 / 1000; };

  function create(env) {
    const { ctx, W, H, A, Input, Snd } = env;
    const p = { x: 40, y: GROUND, vx: 0, vy: 0, face: 1, ground: true, walkT: 0, scarf: false };
    const st = { t: 0, cam: 0, talk: null, leaveT: -1, enterT: 0, ball: 0, ballX: 392, roll: 0, bath: false };
    const npcs = NPCS.map((n) => ({ ...n, cx: n.x, dir: 1, face: -1 }));
    const onIce = () => p.ground && p.x > POND[0] && p.x < POND[1];

    function open() {
      Object.assign(p, { x: 30, y: GROUND, vx: 0, vy: 0, face: 1, ground: true, scarf: get("popo2.scarf") === "1" });
      Object.assign(st, { t: 0, talk: null, leaveT: -1, enterT: 0, cam: 0, ball: 0, ballX: 392, roll: 0, bath: false });
      Snd.playMusic("yukimura");
    }
    function nearby() {
      let best = null, bd = 32;
      const pick = (d, max, o) => { if (d < max && d < bd) { bd = d; best = o; } };
      for (const n of npcs) pick(Math.abs(n.cx - p.x), n.kind === "popo" ? 24 : 30, { npc: n, x: n.cx, tall: n.kind === "tree" || n.kind === "takibee", up: n.kind === "takibee" ? 26 : 0 });
      pick(Math.abs(st.ballX - p.x), 26, { item: "ball", x: st.ballX, tall: st.ball > 2 });
      pick(Math.abs(BATH - p.x), 34, { item: "bath", x: BATH });
      return best;
    }
    function startTalk(q) {
      const say = (name, lines, who) => { st.talk = { who: who || null, name, lines, i: 0, x: q.x, high: q.tall, up: q.up || 0 }; };
      if (q.item === "ball") {
        if (st.ball < 3) { // ころころ → 大きく なる
          st.ball++; st.roll = 0.7; Snd.play(st.ball === 3 ? "powerup" : "bump");
          if (st.ball === 3) say("ポポ", ["できた〜！\nポポだるま だポ！！"]), (st.talk.high = true);
        } else { Snd.play("select"); say("ポポだるま", ["……。\n（ニッコリ わらってる\nみたいだポ！）"]); }
        return;
      }
      if (q.item === "bath") {
        if (!warm()) { Snd.play("bump"); say("ポポ", ["ポポゆきむらの おんせん だポ。", "カチコチに こおってる…\nアイスキングの せいだポ！"]); return; }
        st.bath = true; p.x = BATH; Snd.play("splash"); say("ポポ", ["ざぶ〜ん！", "ふぃ〜… いい ゆだポ〜…", "オーロラも 見えて\nさいこうだポ〜♪"]);
        return;
      }
      const n = q.npc; n.face = p.x < n.cx ? -1 : 1;
      Snd.play("select");
      let lines = (warm() && n.warm) || n.talk;
      if (n.shop) {
        if (!p.scarf) { p.scarf = true; set("popo2.scarf", "1"); Snd.play("powerup"); } else lines = ["その マフラー、\nとっても にあってるポ！"];
      }
      say(n.name, lines, n);
    }

    function update(dt, tap) {
      st.t += dt; st.enterT += dt; st.roll = Math.max(0, st.roll - dt);
      if (st.roll > 0) { st.ballX += 26 * dt; }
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
        if (!st.talk) st.bath = false;
        p.vx = 0;
        return false;
      }
      const mv = (Input.held("right") ? 1 : 0) - (Input.held("left") ? 1 : 0), top = SPEED * (Input.held("run") ? 1.6 : 1);
      if (mv) { p.face = mv; p.walkT += dt; }
      if (onIce() || (!p.ground && p.slip)) { p.slip = true; p.vx += (mv * top * 1.5 - p.vx) * Math.min(1, dt * (mv ? 1.8 : 0.5)); } // つるつる
      else { p.slip = false; p.vx = mv * top; }
      p.x += p.vx * dt;
      const near = p.ground ? nearby() : null;
      if (near && st.roll <= 0 && (Input.pressed("up") || Input.pressed("jump") || tap)) startTalk(near);
      else if (p.ground && Input.pressed("jump")) { p.vy = JUMP; p.ground = false; Snd.play("jump"); }
      p.vy += GRAV * dt; p.y += p.vy * dt;
      if (p.y >= GROUND) { p.y = GROUND; p.vy = 0; p.ground = true; }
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
    const SX = (x) => Math.round(x - st.cam);
    const seen = (x, w = 90) => SX(x) > -w && SX(x) < W + w;
    const text = (s, x, y, c, align = "center") => { ctx.font = JP_FONT; ctx.textBaseline = "top"; ctx.textAlign = align; ctx.fillStyle = c; ctx.fillText(s, x, y); ctx.textAlign = "left"; };

    function drawSky() {
      ["#120e34", "#1a1a4a", "#22285e", "#2c3a74", "#3a4e8a", "#4e669e"].forEach((c, i) => R(0, i * 24, W, 24, c));
      for (let i = 0; i < 50; i++) if (Math.sin(st.t * 2 + i * 7) > -0.7) R((hash(i, 1) * 420 - st.cam * 0.03 + 420) % 420, hash(i, 2) * 84 + 18, 1, 1, i % 4 ? "#c8d8ff" : "#ffffff");
      // オーロラ (アイスキングを たおすと もっと きれい)
      const cols = warm() ? ["#5affb0", "#5ad8ff", "#c08aff", "#ff8ac8"] : ["#3aa890", "#3a88b8"];
      cols.forEach((c, k) => { ctx.fillStyle = c; for (let x = 0; x < W; x += 3) { const u = (x + st.cam * 0.08) * 0.016, y = 40 + k * 11 + Math.sin(u + st.t * 0.4 + k) * 11 + Math.sin(u * 2.3 - st.t * 0.3) * 5; ctx.globalAlpha = 0.1 + 0.07 * Math.sin(u * 5 + st.t + k); ctx.fillRect(x, y, 3, 26); ctx.globalAlpha *= 0.7; ctx.fillRect(x, y + 26, 3, 14); } ctx.globalAlpha = 1; });
      // 雪山
      for (const [par, base, hh, gap, c1, c2] of [[0.12, 134, 54, 118, "#5a68a8", "#46528e"], [0.22, 142, 34, 84, "#7a8cc8", "#6474b2"]]) for (let i = -1; i < 7; i++) {
        const x = i * gap - (st.cam * par) % gap + 40, h2 = hh * (0.75 + hash(i + Math.floor(st.cam * par / gap), 9) * 0.35);
        for (let y = 0; y < h2; y++) { const w = y * 1.15; R(x - w, base - h2 + y, w, 1, y < h2 * 0.32 + (Math.round(x + y) % 3) ? "#f0f6ff" : c1); R(x, base - h2 + y, w + 1, 1, y < h2 * 0.28 ? "#c0d0ee" : c2); }
      }
      R(0, 134, W, 60, "#b8cae8"); R(0, 134, W, 2, "#d8e6fa");
      for (let i = 0; i < 30; i++) { const x = i * 46 + hash(i, 3) * 20 - st.cam * 0.5; if (x > -20 && x < W + 20) pine(x, 146 + hash(i, 4) * 8, 0.7, true); }
    }
    function pine(x, y, s, far) {
      R(x - 1, y - 4 * s, 3, 4 * s, "#5a3a28");
      for (let k = 0; k < 3; k++) for (let q = 0; q < 10 * s; q++) { const w = Math.round((q * 0.85 + 2) * (0.6 + k * 0.25)); R(x - w, y - 34 * s + k * 9 * s + q, w * 2 + 1, 1, q < 3 ? "#ffffff" : far ? "#4a7488" : "#2a7a5a"); }
    }
    const glow = (x, y, r) => { for (const [k, a] of [[1, 0.1], [0.65, 0.14]]) ell(x, y, r * k, r * k, `rgba(255,200,100,${a})`); };
    function cabin(cx, w, h, label) { // まるたの いえ
      if (!seen(cx, w)) return;
      const x = SX(cx) - w / 2, y = GROUND - h;
      R(x + w - 18, y - 32, 10, 30, O); R(x + w - 17, y - 31, 8, 30, "#9a6a5a"); R(x + w - 19, y - 34, 12, 4, "#ffffff");
      for (let k = 0; k < 4; k++) { const q = (st.t * 0.25 + k / 4) % 1; ctx.globalAlpha = 0.5 * (1 - q); ell(x + w - 13 + Math.sin(q * 6 + k) * 4, y - 38 - q * 30, 3 + q * 5, 2 + q * 4, "#e8eefa"); ctx.globalAlpha = 1; }
      R(x - 1, y - 1, w + 2, h + 1, O);
      for (let q = 0; q < h; q += 6) { R(x, y + q, w, 6, "#a8703e"); R(x, y + q + 5, w, 1, "#6a4224"); R(x, y + q, w, 1, "#c88e58"); }
      for (let q = 0; q < 26; q++) { const g = w / 2 + 8 - q * ((w / 2) / 26); R(SX(cx) - g - 1, y + 2 - q, g * 2 + 2, 1, O); R(SX(cx) - g, y + 2 - q, g * 2, 1, q < 5 ? "#c8daf2" : "#ffffff"); }
      R(x + 8, y + h - 26, 16, 26, O); R(x + 9, y + h - 25, 14, 25, "#7a4a28"); R(x + 20, y + h - 13, 2, 2, "#ffd23a");
      glow(x + w - 22, y + h - 24, 20);
      R(x + w - 32, y + h - 32, 20, 16, O); R(x + w - 31, y + h - 31, 18, 14, "#ffd878"); R(x + w - 23, y + h - 31, 2, 14, "#7a4a28"); R(x + w - 31, y + h - 25, 18, 2, "#7a4a28"); R(x + w - 33, y + h - 17, 22, 3, "#ffffff");
      if (label) { R(x + w / 2 - 30, y + 4, 60, 15, O); R(x + w / 2 - 29, y + 5, 58, 13, "#fff0d0"); text(label, x + w / 2, y + 5, "#6a3a18"); }
    }
    function kamakura(cx, r) {
      if (!seen(cx)) return;
      const x = SX(cx);
      ell(x, GROUND, r + 1, r * 0.85 + 1, O, true); ell(x, GROUND, r, r * 0.85, "#dce8f8", true); ell(x - 4, GROUND - 3, r - 8, r * 0.85 - 6, "#ffffff", true);
      glow(x, GROUND - 12, r * 0.8);
      ell(x, GROUND, r * 0.5 + 1, r * 0.55 + 1, O, true); ell(x, GROUND, r * 0.5, r * 0.55, "#e8a04a", true); ell(x, GROUND, r * 0.36, r * 0.4, "#ffd878", true);
    }
    function pot(cx) { // スープの おなべ。タキビーの あたまの 火で あたためる
      const x = SX(cx), im = window.PopoChars.img("takibee", Math.floor(st.t * 5) % 2), y = GROUND - im.height - 5 + Math.round(Math.sin(st.t * 6) * 0.6);
      glow(x, GROUND - 26, 34 + Math.sin(st.t * 7) * 2);
      // 木の さんきゃくに つるす
      for (const d of [-1, 1]) for (let q = 0; q < 62; q++) { const w = q * 0.42; R(x + d * w - 1, GROUND - 62 + q, 3, 1, O); R(x + d * w, GROUND - 62 + q, 1, 1, "#a8703e"); }
      R(x, GROUND - 60, 1, 60 - im.height - 4, "#c8a878");
      ctx.drawImage(im, Math.round(x - im.width / 2), GROUND - im.height);
      ell(x, y, 12, 6, O); ell(x, y, 11, 5, "#4a4a5e"); ell(x, y - 4, 11, 3, O); ell(x, y - 4, 10, 2, "#f0b060"); R(x - 5, y - 5, 3, 1, "#ff6a4a"); R(x + 2, y - 4, 3, 1, "#5ab85a");
      steam(x, y - 8, 8, 3);
    }
    function steam(x, y, w, n) { for (let k = 0; k < n; k++) { const q = (st.t * 0.4 + k / n) % 1; ctx.globalAlpha = 0.55 * (1 - q); ell(x + ((k * 37) % (w * 2)) - w + Math.sin(q * 5 + k) * 3, y - q * 26, 3 + q * 4, 2 + q * 3, "#ffffff"); ctx.globalAlpha = 1; } }
    function bathBack() {
      if (!seen(BATH, 120)) return;
      const x = SX(BATH);
      ell(x, GROUND + 6, 62, 15, O); ell(x, GROUND + 6, 60, 13, warm() ? "#5ac8d8" : "#b8e4fa");
      if (warm()) { R(x - 34 + Math.sin(st.t) * 4, GROUND + 1, 16, 1, "#d8faff"); R(x + 12 - Math.sin(st.t) * 4, GROUND + 9, 20, 1, "#d8faff"); return; }
      R(x - 30, GROUND + 2, 18, 1, "#ffffff"); R(x + 6, GROUND + 6, 24, 1, "#ffffff"); // カチコチ
      for (const [dx, h] of [[-40, 14], [-32, 22], [30, 18], [40, 26], [48, 12]]) for (let q = 0; q < h; q++) { const w = Math.round((q / h) * 5); R(x + dx - w - 1, GROUND + 6 - h + q, w * 2 + 3, 1, O); R(x + dx - w, GROUND + 6 - h + q, w * 2 + 1, 1, "#c8f0ff"); R(x + dx - w, GROUND + 6 - h + q, 1, 1, "#ffffff"); }
    }
    function bathFront() {
      if (!seen(BATH, 120)) return;
      const x = SX(BATH);
      for (let k = 0; k <= 14; k++) { const a = Math.PI * k / 14, rx = x + Math.cos(a) * 62, ry = GROUND + 7 + Math.sin(a) * 13; ell(rx, ry, 7, 5, O); ell(rx, ry, 6, 4, k % 2 ? "#8a90a8" : "#a0a6bc"); R(rx - 4, ry - 4, 7, 2, "#ffffff"); }
      R(x - 76, GROUND - 40, 4, 44, O); R(x - 75, GROUND - 39, 2, 43, "#a8703e"); R(x - 97, GROUND - 48, 46, 17, O); R(x - 96, GROUND - 47, 44, 15, "#3a6ac8"); text("おんせん", x - 74, GROUND - 46, "#ffffff");
      if (warm()) steam(x, GROUND, 46, 9);
    }
    // おゆに つかる ポポ (あたまに てぬぐい)
    function bather(x, y, key, pal) {
      const im = A.popoFrame("idle", key, pal), b = Math.round(Math.sin(st.t * 1.6 + x) * 1);
      ctx.drawImage(im, 0, 0, im.width, im.height * 0.72, Math.round(x - 16), y - 24 + b, 32, 23);
      R(x - 7, y - 21 + b, 14, 4, O); R(x - 6, y - 20 + b, 12, 2, "#ffffff"); R(x - 14, y - 1, 28, 2, "#d8faff");
    }
    function ball() {
      if (!seen(st.ballX)) return;
      const x = SX(st.ballX), a = (st.ballX - 392) / 6, b = (cy, r) => { ell(x, cy, r + 1, r + 1, O); ell(x, cy, r, r, "#dce8f8"); ell(x - 1, cy - 1, r - 2, r - 2, "#ffffff"); };
      if (st.ball < 3) { const r = [6, 10, 14][st.ball]; b(GROUND - r + 1, r); R(x + Math.cos(a) * r * 0.5, GROUND - r + Math.sin(a) * r * 0.5, 3, 1, "#b8cce8"); return; }
      b(GROUND - 13, 14); // ポポだるま: ひとつ目と しょっかく
      for (const d of [-5, 4]) { R(x + d, GROUND - 48, 2, 8, O); R(x + d - 1, GROUND - 51, 4, 4, "#9a4ad8"); }
      b(GROUND - 32, 10); ell(x, GROUND - 33, 5, 5, O); ell(x, GROUND - 33, 4, 4, "#ffffff"); R(x - 1, GROUND - 35, 3, 4, O); R(x - 2, GROUND - 26, 4, 1, "#e84a5a");
      R(x - 9, GROUND - 24, 18, 4, "#ff5a6a"); R(x + 4, GROUND - 21, 4, 8, "#d83a4a");
    }
    function scarfOn(x, y, c, flip) { R(x + 6, y + 19, 20, 4, O); R(x + 7, y + 20, 18, 2, c); const e = flip ? 7 : 21; R(x + e - 1, y + 21, 5, 8, O); R(x + e, y + 21, 3, 7, c); R(x + e, y + 26, 3, 1, "#ffffff"); }
    function popoGuy(n, sx) {
      const walk = n.range && !(st.talk && st.talk.who === n), name = walk ? (n.face > 0 ? "walk_right" : "walk_left") + (Math.floor(st.t * 6) % 2 ? 1 : 2) : "idle";
      const x = Math.round(sx - 16), y = GROUND - 32 - (warm() && !walk ? Math.round(Math.abs(Math.sin(st.t * 3 + n.x)) * 2) : 0);
      ctx.drawImage(A.popoFrame(name, "yk" + n.name + name, n.pal), x, y, 32, 32);
      if (n.scarf) scarfOn(x, y, n.scarf, n.face > 0);
      if (n.gear) A.popoGear(ctx, n.gear, x, y);
    }
    function drawNpc(n) {
      const sx = n.cx - st.cam;
      if (sx < -60 || sx > W + 60) return;
      if (n.kind === "takibee") return; // pot() で かく
      if (n.kind === "popo") return popoGuy(n, sx);
      const im = window.PopoChars.img(n.kind === "tree" ? "karatree" : "cookie", Math.floor(st.t * 2) % 2, n.face > 0);
      if (n.kind === "tree") glow(sx, GROUND - 18, 26 + Math.sin(st.t * 3) * 3);
      ctx.drawImage(im, Math.round(sx - im.width / 2), GROUND - im.height);
    }
    function ground() {
      R(0, GROUND, W, H - GROUND, "#e4eefc"); R(0, GROUND, W, 2, "#ffffff");
      for (let i = Math.floor(st.cam / 5); i < st.cam / 5 + W / 5 + 1; i++) R(i * 5 - st.cam, GROUND + 5 + Math.floor(hash(i, 3) * 34), 3, 1, hash(i, 4) < 0.5 ? "#c4d6f0" : "#ffffff");
      const a = SX(POND[0]), w = POND[1] - POND[0]; // スケートの 池
      if (a < W && a + w > 0) { R(a - 6, GROUND, w + 12, 20, "#8aa8d0"); R(a - 3, GROUND, w + 6, 17, "#a8dcf6"); R(a + 14, GROUND + 5, 34, 1, "#ffffff"); R(a + 70, GROUND + 10, 26, 1, "#ffffff"); R(a + 90, GROUND + 4, 12, 1, "#ffffff"); }
    }
    function lamp(cx) { if (!seen(cx)) return; const x = SX(cx); glow(x, GROUND - 42, 22); R(x - 1, GROUND - 38, 3, 38, O); R(x - 5, GROUND - 48, 11, 12, O); R(x - 4, GROUND - 47, 9, 10, "#ffd878"); R(x - 6, GROUND - 50, 13, 3, "#ffffff"); }
    function sign(cx, label) {
      if (!seen(cx)) return;
      const x = SX(cx);
      for (const d of [-32, 26]) { R(x + d, GROUND - 70, 6, 70, O); R(x + d + 1, GROUND - 69, 4, 69, "#a8703e"); }
      R(x - 42, GROUND - 82, 84, 18, O); R(x - 41, GROUND - 81, 82, 16, "#e8f4ff"); R(x - 43, GROUND - 85, 86, 4, "#ffffff"); text(label, x, GROUND - 80, "#2a5a9a");
    }
    function bubble(t) {
      const lines = t.lines[t.i].split("\n"); ctx.font = JP_FONT;
      const w = Math.max(ctx.measureText(t.name).width, ...lines.map((l) => ctx.measureText(l).width)) + 16, h = lines.length * 15 + 22;
      const bx = Math.max(4, Math.min(W - w - 4, Math.round(t.x - st.cam - w / 2))), by = Math.max(22, GROUND - (t.high ? 50 : 34) - (t.up || 0) - h - 14);
      R(bx - 1, by - 1, w + 2, h + 2, O); R(bx, by, w, h, "#ffffff");
      const tx = Math.max(bx + 6, Math.min(bx + w - 10, SX(t.x)));
      R(tx - 1, by + h, 8, 2, O); R(tx, by + h + 2, 5, 2, O); R(tx, by + h, 6, 1, "#ffffff"); R(tx + 1, by + h + 1, 4, 2, "#ffffff");
      ctx.textBaseline = "top"; ctx.textAlign = "left"; ctx.fillStyle = "#2a7ac8"; ctx.fillText(t.name, bx + 8, by + 4);
      ctx.fillStyle = O; lines.forEach((l, i) => ctx.fillText(l, bx + 8, by + 19 + i * 15));
      if (Math.floor(st.t * 3) % 2 === 0) { R(bx + w - 9, by + h - 6, 5, 2, "#2a7ac8"); R(bx + w - 8, by + h - 4, 3, 2, "#2a7ac8"); }
    }
    function drawPlayer() {
      if (st.bath) return bather(SX(p.x), GROUND + 8, "normal", null);
      const mv = !st.talk && (Input.held("left") || Input.held("right")) && p.ground;
      const frame = !p.ground ? "jump" : mv ? (p.face > 0 ? "walk_right" : "walk_left") + (onIce() ? 1 : Math.floor(p.walkT * 8) % 2 ? 1 : 2) : "idle";
      const x = Math.round(p.x - st.cam - 16), y = Math.round(p.y - 32);
      ctx.drawImage(A.popoFrame(frame, "normal", null, !p.ground && p.face < 0), x, y, 32, 32);
      if (p.scarf) scarfOn(x, y, "#ff5a3a", p.face > 0);
      if (onIce() && Math.abs(p.vx) > 40) for (let k = 0; k < 3; k++) R(x + 16 - Math.sign(p.vx) * (12 + k * 5), GROUND - 1 - (Math.floor(st.t * 20 + k) % 3), 2, 1, "#ffffff");
    }
    function draw() {
      drawSky();
      for (const x of [205, 496, 846, 1040, 1194]) if (seen(x)) pine(SX(x), GROUND + 1, 1.5);
      cabin(108, 76, 46); kamakura(238, 32); cabin(570, 92, 50, "マフラー"); cabin(1142, 80, 50);
      for (const x of [180, 372, 512, 862, 1028]) lamp(x);
      ground(); sign(60, "ポポゆきむら");
      bathBack();
      if (warm()) { bather(SX(BATH - 34), GROUND + 6, "ykb1", { 0: "#9ae07a", 2: "#4a9a3a" }); bather(SX(BATH + 34), GROUND + 6, "ykb2", { 0: "#ff9ad0", 2: "#c85a98" }); }
      if (st.bath) drawPlayer();
      bathFront();
      if (seen(336)) pot(336);
      { // 池で すべる ポポ
        const u = st.t * 0.8, x = 945 + Math.sin(u) * 48, d = Math.cos(u) > 0 ? "right" : "left";
        if (seen(x)) { ctx.drawImage(A.popoFrame("walk_" + d + "1", "yksk" + d, { 0: "#8ae0d0", 2: "#3a9a90" }), SX(x) - 16, GROUND - 28, 32, 32); scarfOn(SX(x) - 16, GROUND - 28, "#ffd23a", d === "right"); }
      }
      ball();
      for (const n of npcs) drawNpc(n);
      if (!st.bath) drawPlayer();
      for (let i = 0; i < 60; i++) R((hash(i, 51) * W * 1.2 + Math.sin(st.t + i) * 6 - st.cam * 0.6 + 9999 * W) % W, (hash(i, 52) * H + st.t * (16 + i % 4 * 6)) % H, i % 5 ? 1 : 2, i % 5 ? 1 : 2, "#ffffff");
      const q = !st.talk && p.ground && st.roll <= 0 ? nearby() : null;
      if (q) { const x = SX(q.x), by = Math.round(GROUND - (q.tall ? 62 : 46) - (q.up || 0) - Math.abs(Math.sin(st.t * 5)) * 3); R(x - 3, by - 11, 7, 15, O); R(x - 2, by - 10, 5, 8, "#ffd23a"); R(x - 2, by, 5, 3, "#ffd23a"); }
      if (st.talk) bubble(st.talk);
      R(0, 0, W, 18, "rgba(26,16,48,0.85)");
      text("ポポゆきむら", 8, 3, "#ffffff", "left"); text("↑ か A で おはなし", W - 8, 3, "#ffd23a", "right");
      const fade = st.leaveT >= 0 ? Math.min(1, st.leaveT / 0.6) : Math.max(0, 1 - st.enterT / 0.4);
      if (fade > 0) R(0, 0, W, H, `rgba(255,255,255,${fade})`);
    }
    return { open, update, draw, get player() { return p; }, get state() { return st; } };
  }
  window.PopoYukimura = { create };
})();
