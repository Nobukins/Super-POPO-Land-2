// ポポもりむら (ワールド 6 ポポジャングルの 村。大きな 木の 上に 家が ある)
// 6-1 を クリアすると、マップの 6-2 から ↑ で 行ける。
// 6-4 の あと: DJ が えきに あそびに くる。6-5 の あと: タンカーが 門ばんに なる。6-6 の あと: 夜の おまつり (ちょうちん・花火) と ちいさな おはな
// あそび: はしごの ツタ (↑) → つり橋 → ロープで ビューン! / たいこの まねっこ (← ↑ → で おなじ じゅんに たたく。はじめの 1 回は 3UP)
// 左はしか 右はしまで 歩くと マップへ もどる。
// 使い方 (game.js から): const s = PopoMorimura.create({ ctx, W, H, A, Input, Snd, gift, flower })
//   s.open()  /  s.update(dt, tap) → true で 出ていく  /  s.draw()
(() => {
  "use strict";
  const JP_FONT = '12px "DotGothic16", "Hiragino Kaku Gothic ProN", "Hiragino Sans", "Noto Sans JP", "Meiryo", "IPAGothic", sans-serif';
  const WORLD_W = 1400, GROUND = 184, DECK = 106, GRAV = 900, JUMP = -300, SPEED = 90, O = "#1a1030";
  const LADDER = 224, B0 = 352, B1 = 474, D0 = 196, D1 = 596; // はしご、つり橋の 左右、上の ゆかの 左右
  const ZIP = { x0: 588, y0: 66, x1: 902, y1: 138 };
  const DRUMS = [{ x: 700, c: "#e85a4a", key: "←" }, { x: 734, c: "#ffd23a", key: "↑" }, { x: 768, c: "#4ab8e8", key: "→" }];

  // talk: いつも / clear: 6-6 の あと。from: w6done が この 数に なったら 出てくる
  const NPCS = [
    { x: 140, range: 0, leaf: true, pal: { 0: "#8ae06a", 2: "#3a9a4a" }, name: "もんばんの ポポ",
      talk: ["ようこそ ポポもりむらへ！\n木の 上の 村だポ。", "ツタの はしごは\n↑ で のぼれるポ！", "夜に なると、ピカーッと\nライトが 光って ねむれないポ。\nなにが あるんだポ…？"],
      clear: ["ようこそ ポポもりむらへ！\nこんやは おまつりだポ！", "森が しずかに なったのは\nポポの おかげだポ〜！"] },
    { x: 304, y: DECK, range: 0, scope: true, pal: { 0: "#ffb060", 2: "#d06a2a" }, name: "たんけんかの ポポ",
      talk: ["ここからは 森が\nぜーんぶ 見えるポ！", "あっちに でっかい 花が\nねているポ。いびきが\nここまで 聞こえるポ〜。", "つり橋の さきの ロープで\nビューンと すべれるポ！"],
      clear: ["森の むこうに、けむりの\n出ている 山が 見えるポ。", "あつそうな 山だポ…。\nポポ、つぎは あそこへ\n行くのかポ？"] },
    { x: 348, range: 0, plain: true, tent: true, pal: { 0: "#ffe06a", 2: "#d09a20" }, name: "テントの ポポ",
      talk: ["やっほー！ ここで\nキャンプしてるんだポ。\nぼくは ふつうの ポポだポ！", "みんなは 木の 上に\nすんでるけど、ぼくは\nテントが すきなんだポ〜。", "だって、高い 所は\nちょっと こわいポ…"],
      clear: ["見て 見て！ テントから\n花火が 見えるポ！", "ここが いちばんの\nとくとうせき だポ〜！"] },
    { x: 350, y: DECK, range: 0, tarzan: true, pal: { 0: "#f08a62", 2: "#b04e30" }, name: "ターザンポポ",
      talk: ["おれは ターザンポポ！\nこの ツリーハウスに\nすんでいるポ！", "ツタに つかまって\nア〜アア〜〜！！\nきもちいいポ〜！", "ツタから とぶ ときは、\n前に ゆれた ときに\nA を おすポ！"],
      clear: ["おまつりだ！ おれも\nいっぱい とぶポ！\nア〜アア〜〜！！"] },
    { x: 440, range: 0, fruit: true, pal: { 0: "#ffc0dc", 2: "#d87aa8" }, name: "くだものやさん",
      talk: ["いらっしゃ〜い！ 森の\nくだもの、あまいわよ〜。", "はらぺこワニカーが 来てね、\nバナナを 100本も\nたべちゃったの！"],
      clear: ["おまつりだから、きょうは\nぜんぶ タダよ〜！", "はらぺこワニカーも\nよんで あげたわ。\nもう 200本 たべたけど…"] },
    { x: 542, y: DECK, range: 12, speed: 24, pal: { 0: "#8ad8ff", 2: "#3a8ac8" }, name: "森の 子ども",
      talk: ["つり橋、ゆらゆら するの！\nこわくないもん！", "…ちょっとだけ こわいポ。"],
      clear: ["ロープで 10回も\nすべっちゃった！", "ポポも やってみて！\nビューンって するポ！"] },
    { x: 646, range: 0, taiko: true, beard: true, pal: { 0: "#c8a8f0", 2: "#7a5ab8" }, name: "たいこの 長老", talk: [] },
    { x: 962, range: 0, kind: "flower", from: 6, name: "ちいさな おはな",
      talk: ["ポポ、あそびに きたよ！\nおおきな おはなの\n子ども だよ。", "ママが「ありがとう」って！\nいまは すやすや\nおひるね してるの。"] },
    { x: 1096, range: 0, kind: "dj", from: 4, name: "DJ",
      talk: ["ポッポー！ ここは\nもりむらえき だぜ！", "きみの リズム、\nさいこうだったぜ！\nまた いっしょに のろうな！"],
      clear: ["ポッポー！ おまつりの\n音楽は おれに まかせな！", "ズンズン チャッ！\nズンズン チャッ！"] },
    { x: 1270, range: 0, kind: "tanker", from: 5, name: "タンカー",
      talk: ["ポポどのに まけたので、\nクレインぐんは やめたで\nあります！", "いまは 村の 門を\nまもっているで あります！\nライトも 消したで あります！"],
      clear: ["おまつりの 花火は、\nわたしが うっているで\nあります！", "ドーン！ と、いっぱつ\nいくで あります！"] },
  ];

  const get = (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } };
  const set = (k, v) => { try { localStorage.setItem(k, v); } catch (e) { /* storage unavailable */ } };
  const done = () => Number(get("popo2.w6done")) || 0;
  const hash = (a, b) => { let h = (a * 374761393 + b * 668265263) | 0; h = (h ^ (h >>> 13)) * 1274126177; return ((h ^ (h >>> 16)) >>> 0) % 1000 / 1000; };
  const mix = (a, b, k) => { const q = (i) => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - k) + parseInt(b.slice(i, i + 2), 16) * k).toString(16).padStart(2, "0"); return "#" + q(1) + q(3) + q(5); };

  function create(env) {
    const { ctx, W, H, A, Input, Snd } = env;
    const p = { x: 30, y: GROUND, vx: 0, vy: 0, face: 1, ground: true, walkT: 0, climb: false, zip: false };
    const st = { t: 0, cam: 0, talk: null, leaveT: -1, enterT: 0, clear: false, drum: null, hit: [0, 0, 0], fire: [], zips: 0 };
    let npcs = [];

    function open() {
      const d = done();
      npcs = NPCS.filter((n) => !n.from || d >= n.from).map((n) => ({ ...n, y: n.y || GROUND, cx: n.x, dir: 1, face: -1 }));
      Object.assign(p, { x: 30, y: GROUND, vx: 0, vy: 0, face: 1, ground: true, climb: false, zip: false });
      Object.assign(st, { t: 0, talk: null, leaveT: -1, enterT: 0, cam: 0, clear: d >= 6, drum: null, hit: [0, 0, 0], fire: [], zips: 0 });
      Snd.playMusic("morimura");
    }
    const sag = (x) => (x > B0 && x < B1 ? Math.sin((x - B0) / (B1 - B0) * Math.PI) * 8 + (Math.abs(x - p.x) < 40 && p.ground && p.y < 130 ? 2 : 0) : 0); // つり橋の たるみ
    const zipY = (x) => ZIP.y0 + (ZIP.y1 - ZIP.y0) * (x - ZIP.x0) / (ZIP.x1 - ZIP.x0) + Math.sin((x - ZIP.x0) / (ZIP.x1 - ZIP.x0) * Math.PI) * 10;
    const atZip = () => p.ground && p.y < 130 && p.x > D1 - 32;
    const onLadder = () => Math.abs(p.x - LADDER) < 13;
    function nearby() {
      let best = null, bd = 30;
      for (const n of npcs) { const d = Math.abs(n.cx - p.x); if (Math.abs(n.y - p.y) < 12 && !n.swing && d < bd && d < (n.kind === "dj" || n.kind === "tanker" ? 30 : 22)) { bd = d; best = n; } }
      return best;
    }
    const say = (n, lines, end) => { st.talk = { who: n, name: n.name, lines, i: 0, x: n.cx, y: n.y, up: { dj: 30, tanker: 18, flower: 16 }[n.kind] || 0, end }; };
    function startTalk(n) {
      n.face = p.x < n.cx ? -1 : 1;
      Snd.play("select");
      if (n.taiko) {
        const won = get("popo2.morigift") === "1";
        say(n, [won ? "ほっほっほ、また\nたいこを たたくかの？" : "ほっほっほ。わしは\nたいこの 名人じゃ。", "わしの まねを して\n← ↑ → で たたくのじゃ！\n(↓ で やめる)"], () => startDrum());
      } else say(n, (st.clear && n.clear) || n.talk);
    }

    // ---------------------------------------------------------------- たいこの まねっこ
    function startDrum() { st.drum = { round: 0, seq: [], phase: "wait", t: 0, i: 0 }; p.x = 734; p.y = GROUND; p.vx = p.vy = 0; p.ground = true; nextRound(); }
    function nextRound() { const D = st.drum, n = 3 + D.round; D.seq = []; for (let i = 0; i < n; i++) { let k = Math.floor(Math.random() * 3); if (i > 1 && D.seq[i - 1] === k && D.seq[i - 2] === k) k = (k + 1) % 3; D.seq.push(k); } D.phase = "show"; D.t = -0.7; D.i = 0; }
    function beat(k) { st.hit[k] = 0.22; Snd.play("taiko" + k); }
    function updateDrum(dt) {
      const D = st.drum, chief = npcs.find((n) => n.taiko); D.t += dt;
      if (Input.pressed("down") || Input.pressed("start")) { st.drum = null; Snd.play("select"); return; }
      if (D.phase === "show") {
        if (D.t >= 0.5 * D.i && D.i < D.seq.length) { beat(D.seq[D.i]); D.i++; }
        if (D.i === D.seq.length && D.t > 0.5 * D.i + 0.15) { D.phase = "play"; D.t = 0; D.i = 0; }
      } else if (D.phase === "play") {
        const k = Input.pressed("left") ? 0 : Input.pressed("up") || Input.pressed("jump") ? 1 : Input.pressed("right") ? 2 : -1;
        if (k < 0) return;
        beat(k); D.face = k;
        if (k !== D.seq[D.i]) { D.phase = "miss"; D.t = 0; Snd.play("bump"); return; }
        if (++D.i === D.seq.length) { D.phase = "good"; D.t = 0; Snd.play("check"); }
      } else if (D.phase === "miss") { if (D.t > 1.1) { D.phase = "show"; D.t = -0.4; D.i = 0; } } // おなじ リズムを もう一度
      else if (D.t > 1.1) {
        if (++D.round < 3) { nextRound(); return; }
        st.drum = null;
        for (let i = 0; i < 5; i++) burst(600 + i * 60 + Math.random() * 20, 60 + Math.random() * 40, i * 0.25);
        if (get("popo2.morigift") !== "1") { set("popo2.morigift", "1"); env.gift(); Snd.play("oneup"); say(chief, ["おみごと！ おぬしこそ\nたいこの 名人じゃ！", "ほうびに これを やろう！\nポポが 3人 ふえたぞい！"]); }
        else { Snd.play("star"); say(chief, ["おみごと！ なんど 聞いても\nいい 音じゃのう！"]); }
      }
    }
    function burst(x, y, wait = 0) { st.fire.push({ x, y, t: -wait, c: ["#ff6a8a", "#ffe14a", "#6ad8ff", "#8af08a", "#d08aff"][Math.floor(Math.random() * 5)] }); }

    function update(dt, tap) {
      st.t += dt; st.enterT += dt;
      st.hit = st.hit.map((h) => Math.max(0, h - dt));
      for (const f of st.fire) f.t += dt;
      st.fire = st.fire.filter((f) => f.t < 1.4);
      if (st.clear && Math.floor(st.t / 1.7) !== Math.floor((st.t - dt) / 1.7)) burst(st.cam + 40 + Math.random() * (W - 80), 34 + Math.random() * 40);
      if (st.leaveT >= 0) { st.leaveT += dt; return st.leaveT > 0.6; }
      for (const n of npcs) {
        if (st.talk && st.talk.who === n) continue;
        if (n.tarzan) { // つり橋の 上を ツタで 行ったり 来たり
          n.wt = (n.wt || 0) + dt; const L = 350, X = 482;
          if (!n.swing) { n.face = n.right ? -1 : 1; if (n.wt > 3.2 && !(st.drum) && Math.abs(p.x - n.cx) > 34) { n.swing = true; n.wt = 0; if (seen(n.cx)) Snd.play("wind"); } }
          else { const u = Math.min(1, n.wt / 1.5), e = 0.5 - Math.cos(u * Math.PI) / 2; n.cx = n.right ? X - (X - L) * e : L + (X - L) * e; n.y = DECK - Math.sin(u * Math.PI) * 9; if (u >= 1) { n.swing = false; n.wt = 0; n.y = DECK; n.right = !n.right; } }
          continue;
        }
        if (!n.range) continue;
        n.cx += n.dir * n.speed * dt;
        if (Math.abs(n.cx - n.x) > n.range) { n.cx = n.x + Math.sign(n.cx - n.x) * n.range; n.dir = -n.dir; }
        n.face = n.dir;
      }
      const follow = () => { const to = Math.max(0, Math.min(WORLD_W - W, p.x - W / 2)); st.cam += (to - st.cam) * (p.zip ? 0.3 : 1); };
      if (st.talk) {
        if (Input.pressed("jump") || Input.pressed("up") || Input.pressed("start") || tap) {
          st.talk.i++;
          if (st.talk.i >= st.talk.lines.length) { const e = st.talk.end; st.talk = null; if (e) e(); } else Snd.play("select");
        } else if (Input.pressed("left") || Input.pressed("right")) st.talk = null;
        p.vx = 0;
        return false;
      }
      if (st.drum) { updateDrum(dt); follow(); return false; }
      const mv = (Input.held("right") ? 1 : 0) - (Input.held("left") ? 1 : 0);
      if (p.zip) { // ロープで ビューン!
        p.zv = Math.min(270, p.zv + 260 * dt); p.x += p.zv * dt; p.y = zipY(p.x) + 38; p.face = 1;
        if (p.x > ZIP.x1 - 12 || Input.pressed("down")) { p.zip = false; p.vy = -120; p.vx = 0; p.ground = false; p.fly = 130; Snd.play("jump"); }
        follow(); return false;
      }
      if (p.climb) { // ツタの はしご
        const v = (Input.held("down") ? 1 : 0) - (Input.held("up") ? 1 : 0);
        p.y += v * 80 * dt; p.x += (LADDER - p.x) * 0.3; if (v) p.walkT += dt; p.vy = 0;
        if (p.y <= DECK) { p.y = DECK; p.climb = false; p.ground = true; Snd.play("select"); }
        else if (p.y >= GROUND) { p.y = GROUND; p.climb = false; p.ground = true; }
        else if (Input.pressed("jump")) { p.climb = false; p.vy = -160; Snd.play("jump"); }
        follow(); return false;
      }
      p.vx = mv * SPEED * (Input.held("run") ? 1.6 : 1);
      if (p.fly > 0) { p.x += p.fly * dt; p.fly = p.ground ? 0 : p.fly - 60 * dt; }
      if (mv) { p.face = mv; p.walkT += dt; }
      p.x += p.vx * dt;
      const act = Input.pressed("up") || Input.pressed("jump") || tap, near = p.ground ? nearby() : null;
      if (near && act) startTalk(near);
      else if (atZip() && act) { p.zip = true; p.zv = 60; p.ground = false; st.zips++; Snd.play("wind"); return false; }
      else if (onLadder() && Input.held("up") && p.y > DECK + 4) { p.climb = true; p.ground = false; Snd.play("wallkick"); return false; }
      else if (onLadder() && Input.held("down") && p.ground && p.y < 130) { p.climb = true; p.ground = false; p.y += 3; return false; }
      else if (p.ground && Input.pressed("jump")) { p.vy = JUMP; p.ground = false; Snd.play("jump"); }
      const old = p.y, wasG = p.ground;
      p.vy += GRAV * dt; p.y += p.vy * dt; p.ground = false;
      if (p.x > D0 - 4 && p.x < D1 + 4 && p.vy >= 0) { const y = DECK + sag(p.x); if (old <= y + (wasG ? 6 : 1) && p.y >= y - (wasG ? 5 : 0)) { p.y = y; p.vy = 0; p.ground = true; } }
      if (p.y >= GROUND) { p.y = GROUND; p.vy = 0; p.ground = true; }
      if (p.x < 6 || p.x > WORLD_W - 6) {
        p.x = Math.max(6, Math.min(WORLD_W - 6, p.x));
        if (st.enterT > 0.5) { st.leaveT = 0; Snd.stopMusic(); }
      }
      follow();
      return false;
    }

    // ---------------------------------------------------------------- 絵
    const R = (x, y, w, h, c) => { ctx.fillStyle = c; ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); };
    const ell = (x, y, rx, ry, c, half) => { ctx.fillStyle = c; for (let d = -Math.floor(ry); d <= (half ? 0 : ry); d++) { const q = Math.round(rx * Math.sqrt(Math.max(0, 1 - (d / (ry + 0.5)) ** 2))); ctx.fillRect(Math.round(x) - q, Math.round(y) + d, q * 2 + 1, 1); } };
    const line = (x0, y0, x1, y1, w, c) => { const n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0))); for (let i = 0; i <= n; i++) R(x0 + (x1 - x0) * i / n - w / 2, y0 + (y1 - y0) * i / n - w / 2, w, w, c); };
    const SX = (x) => Math.round(x - st.cam);
    const seen = (x, w = 90) => SX(x) > -w && SX(x) < W + w;
    const text = (s, x, y, c, align = "center") => { ctx.font = JP_FONT; ctx.textBaseline = "top"; ctx.textAlign = align; ctx.fillStyle = c; ctx.fillText(s, x, y); ctx.textAlign = "left"; };
    const wrap = (v, n) => ((v % n) + n) % n;
    const N = (c, k = 0.45) => (st.clear ? mix(c, "#1c1a4a", k) : c); // おまつりの 夜の 色

    function drawSky() {
      const c = st.clear ? ["#16143c", "#201c50", "#302464", "#4a2e74", "#6a3c7c", "#8a5080"] : ["#8adcc8", "#9ce4cc", "#b0ead0", "#c4f0d4", "#d4f4d8", "#e2f8e0"];
      c.forEach((q, i) => R(0, i * 32, W, 32, q));
      if (st.clear) {
        for (let i = 0; i < 46; i++) if (Math.floor(st.t * 2 + i) % 7) R(wrap(i * 53 - st.cam * 0.03, W), 20 + (i * 37) % 80, 1, 1, "#fff6c0");
        ell(320 - st.cam * 0.03, 46, 14, 14, "#fff0b8"); ell(325 - st.cam * 0.03, 43, 12, 12, "#201c50");
        for (const f of st.fire) { // 花火
          if (f.t < 0) continue; const x = f.x - st.cam, u = f.t / 1.4;
          if (f.t < 0.35) { R(x, f.y + 110 * (1 - f.t / 0.35), 2, 6, "#fff6a0"); continue; }
          const r = 42 * Math.sqrt((f.t - 0.35) / 1.05); ctx.globalAlpha = 1 - u * u;
          for (let k = 0; k < 18; k++) { const a = k * Math.PI / 9; for (const q of [1, 0.62]) R(x + Math.cos(a) * r * q, f.y + Math.sin(a) * r * q + u * u * 14, q === 1 ? 3 : 2, q === 1 ? 3 : 2, q === 1 ? f.c : "#ffffff"); }
          ctx.globalAlpha = 1;
        }
      } else if (done() < 5) { const x = 340 - st.cam * 0.08, a = Math.sin(st.t * 0.8) * 0.5; ctx.globalAlpha = 0.35; for (let k = 0; k < 76; k += 2) { const w = 2 + k * 0.16; R(x + Math.sin(a) * k - w / 2, 112 - k, w, 2, "#fffbd0"); } ctx.globalAlpha = 1; R(x - 5, 112, 11, 12, "#7ab8a4"); } // とおくの サーチライト
      // とおくの 木
      for (const [par, y, r, n, c1] of [[0.12, 124, 30, 9, "#8cd0b0"], [0.25, 146, 34, 9, "#64b48c"]]) {
        const col = N(c1, 0.6);
        for (let i = 0; i < n; i++) { const x = wrap(i * 62 - st.cam * par, n * 62) - 70; R(x - 3, y, 7, 70, N(mix(c1, "#3a6a5a", 0.4), 0.6)); ell(x, y - 6, r, 16, col); ell(x + 18, y + 4, 18, 11, col); }
        R(0, y + 30, W, 60, col);
      }
      for (let i = 0; i < 16; i++) { const x = wrap(i * 34 - st.cam * 0.5, 544) - 60; for (let k = -3; k <= 3; k++) line(x, GROUND + 6, x + k * 7, GROUND - 18 + Math.abs(k) * 5, 2, N("#3a9468", 0.6)); } // シダ
    }
    function ground() {
      R(0, GROUND, W, H - GROUND, N("#8a5a34")); R(0, GROUND, W, 7, N("#4ec04a")); R(0, GROUND, W, 2, N("#9af078"));
      for (let i = Math.floor(st.cam / 9) - 1; i < (st.cam + W) / 9 + 1; i++) { const x = i * 9 - st.cam; R(x, GROUND + 7, 5, 1 + hash(i, 3) * 4, N("#3a9a3e")); if (hash(i, 4) > 0.6) R(x, GROUND + 15 + hash(i, 5) * 20, 6, 3, N("#6e4426")); if (hash(i, 6) > 0.8) { R(x, GROUND - 3, 1, 3, N("#3a9a3e")); R(x - 1, GROUND - 5, 3, 2, ["#ff8ab8", "#ffe14a", "#ffffff"][i % 3 < 0 ? 0 : i % 3]); } }
    }
    function bigTree(cx, w, top) { // 大きな 木
      if (!seen(cx, 150)) return;
      const x = SX(cx), c = N("#8a5a38"), d = N("#5e3a22"), l = N("#b07c50");
      for (let y = top; y < GROUND + 5; y++) { const q = w / 2 + Math.max(0, (y - GROUND + 26) ** 2 * (y > GROUND - 26 ? 0.022 : 0)) + Math.sin(y * 0.2) * 1; R(x - q - 1, y, q * 2 + 2, 1, O); R(x - q, y, q * 2, 1, c); R(x - q, y, 4, 1, l); R(x + q - 7, y, 7, 1, d); }
      for (let k = 0; k < 7; k++) R(x - w / 4 + (k * 7) % (w / 2), top + 14 + k * 17, 2, 9, d);
    }
    function crown(cx, y, s) { // 葉っぱ
      if (!seen(cx, 170)) return;
      const x = SX(cx), B = [[-1.5, 0.25, 0.8], [1.5, 0.25, 0.8], [-0.75, -0.3, 1], [0.75, -0.3, 1], [0, -0.55, 1.05], [0, 0.3, 1.1]], sw = Math.sin(st.t * 0.9 + cx) * 1.5;
      for (const [dx, dy, r] of B) ell(x + dx * s + sw, y + dy * s, r * s + 1, r * s * 0.62 + 1, O);
      for (const [dx, dy, r] of B) ell(x + dx * s + sw, y + dy * s, r * s, r * s * 0.62, N("#2e9a4a"));
      for (const [dx, dy, r] of B) ell(x + dx * s - 3 + sw, y + dy * s - 4, r * s * 0.75, r * s * 0.38, N("#4ec04a"));
      for (let k = 0; k < 16; k++) { const q = (hash(k, cx) - 0.5) * 3.4 * s, e = (hash(k, cx + 1) - 0.6) * s; if (Math.abs(q) < 1.9 * s) R(x + q + sw, y + e, 4, 2, N(k % 2 ? "#8ae06a" : "#1e7a3a")); }
      if (cx % 3 < 2) for (const k of [-1.1, -0.2, 0.9]) { ell(x + k * s + sw, y + 0.55 * s, 4, 4, O); ell(x + k * s + sw, y + 0.55 * s, 3, 3, N("#ff8a3a", 0.2)); }
    }
    function hut(cx, base, w, h, wall, roof, label) { // 木の 家 (葉っぱの やね)
      if (!seen(cx, w)) return;
      const x = SX(cx), y = base;
      R(x - w / 2 - 1, y - h - 1, w + 2, h + 1, O); R(x - w / 2, y - h, w, h, N(wall, 0.3)); for (let k = 4; k < h; k += 6) R(x - w / 2, y - h + k, w, 1, N("#a87848", 0.3));
      for (let k = 0; k < 24; k++) { const q = 3 + k * (w / 2 + 9) / 24; R(x - q - 1, y - h - 22 + k, q * 2 + 2, 1, O); R(x - q, y - h - 22 + k, q * 2, 1, N(k % 6 < 2 ? mix(roof, "#ffffff", 0.3) : roof)); }
      for (let k = -4; k <= 4; k++) R(x + k * (w / 2 + 7) / 4 - 2, y - h + 2, 4, 5, N(roof));
      const dx = -w / 4; ell(x + dx, y - 15, 8, 8, O, true); R(x + dx - 8, y - 15, 17, 15, O); ell(x + dx, y - 15, 7, 7, N("#7a4a28", 0.3), true); R(x + dx - 7, y - 15, 15, 15, N("#7a4a28", 0.3)); R(x + dx + 3, y - 10, 2, 2, "#ffe14a");
      ell(x + w / 4, y - h * 0.52, 7, 7, O); ell(x + w / 4, y - h * 0.52, 6, 6, st.clear ? "#ffe89a" : "#a8e4ff"); R(x + w / 4, y - h * 0.52 - 6, 1, 13, O); R(x + w / 4 - 6, y - h * 0.52, 13, 1, O);
      if (label) { R(x - 32, y - h - 7, 64, 15, O); R(x - 31, y - h - 6, 62, 13, "#fff4d8"); text(label, x, y - h - 6, "#8a4a1a"); }
    }
    function deck() {
      const plank = (a, b) => { for (let x = a; x < b; x += 10) if (seen(x, 12)) { R(SX(x), DECK, 10, 8, O); R(SX(x), DECK + 1, 9, 6, N("#c08a50", 0.3)); R(SX(x), DECK + 1, 9, 2, N("#e8b878", 0.3)); } };
      for (const x of [D0 + 8, B0 - 12, B1 + 10, D1 - 12]) if (seen(x)) { const s = x < (x < 400 ? 274 : 535) ? 1 : -1; line(SX(x), DECK + 8, SX(x + s * 34), DECK + 38, 5, O); line(SX(x), DECK + 8, SX(x + s * 34), DECK + 38, 3, N("#8a5a38")); }
      plank(D0, B0); plank(B1, D1);
      for (const [a, b] of [[D0 + 48, B0], [B1, D1 - 34]]) { for (let x = a; x <= b; x += 18) if (seen(x, 5)) { R(SX(x) - 1, DECK - 15, 4, 16, O); R(SX(x), DECK - 14, 2, 14, N("#e8b878", 0.3)); } if (seen((a + b) / 2, 130)) R(SX(a), DECK - 14, b - a, 2, N("#8a5a38")); }
      for (let x = B0; x < B1; x += 8) if (seen(x, 10)) { const y = DECK + sag(x + 4); R(SX(x), y, 7, 6, O); R(SX(x) + 1, y + 1, 5, 4, N("#c08a50", 0.3)); R(SX(x) + 1, y + 1, 5, 1, N("#e8b878", 0.3)); R(SX(x), y - 17, 8, 2, N("#d8b070", 0.2)); if (x % 24 < 8) R(SX(x) + 3, y - 16, 1, 16, N("#d8b070", 0.2)); } // つり橋
    }
    function ladder() {
      if (!seen(LADDER)) return; const x = SX(LADDER);
      for (const d of [-7, 7]) for (let y = DECK - 2; y < GROUND; y++) { const q = Math.sin(y * 0.12 + d) * 1.2; R(x + d + q - 1, y, 4, 1, O); R(x + d + q, y, 2, 1, N("#4ec04a", 0.25)); }
      for (let y = DECK + 8; y < GROUND; y += 10) { R(x - 7, y, 16, 4, O); R(x - 6, y + 1, 14, 2, N("#8ae06a", 0.25)); if (y % 20 < 10) { R(x + 9, y - 2, 4, 3, N("#ffe14a", 0.1)); } }
      if (p.y > 150 && !st.talk) { const b = Math.abs(Math.sin(st.t * 4)) * 3; R(x - 6, GROUND - 58 - b, 13, 14, O); R(x - 5, GROUND - 57 - b, 11, 12, "#ffd23a"); for (let k = 0; k < 4; k++) R(x - k, GROUND - 55 - b + k, k * 2 + 1, 1, O); R(x - 1, GROUND - 51 - b, 3, 5, O); }
    }
    function zipline() {
      if (!seen((ZIP.x0 + ZIP.x1) / 2, 200)) return;
      R(SX(ZIP.x0) - 3, ZIP.y0 - 6, 6, DECK - ZIP.y0 + 7, O); R(SX(ZIP.x0) - 2, ZIP.y0 - 5, 4, DECK - ZIP.y0 + 5, N("#c08a50", 0.3));
      R(SX(ZIP.x1) - 3, ZIP.y1 - 8, 7, GROUND - ZIP.y1 + 9, O); R(SX(ZIP.x1) - 2, ZIP.y1 - 7, 5, GROUND - ZIP.y1 + 7, N("#c08a50", 0.3));
      for (let x = ZIP.x0; x < ZIP.x1; x += 2) if (seen(x, 4)) R(SX(x), zipY(x), 2, 2, N("#fff0c8", 0.15));
      const hx = p.zip ? p.x : ZIP.x0 + 5, hy = zipY(hx); R(SX(hx) - 4, hy - 3, 9, 5, O); R(SX(hx) - 3, hy - 2, 7, 3, "#ff5a4a"); R(SX(hx) - 6, hy + 5, 13, 3, O); R(SX(hx), hy + 2, 1, 4, O);
      if (atZip() && !st.talk) { const s = "↑: ビューン！", x = Math.min(W - 44, SX(ZIP.x0)); R(x - 40, 44, 80, 16, O); R(x - 39, 45, 78, 14, "#ffd23a"); text(s, x, 46, O); }
    }
    function drums() {
      if (!seen(734, 120)) return;
      const fx = SX(822), f = Math.floor(st.t * 10); // たき火
      for (const [a, b] of [[-10, 8], [8, -10]]) { line(fx + a, GROUND, fx + b, GROUND - 7, 5, O); line(fx + a, GROUND, fx + b, GROUND - 7, 3, "#8a5a38"); }
      for (let k = 0; k < 14; k++) { const w = (14 - k) * 0.55 + ((k * 7 + f) % 3); R(fx - w, GROUND - 7 - k * 1.6, w * 2 + 1, 2, k > 8 ? "#ff5a2a" : "#ff9a2a"); if (k < 7) R(fx - w * 0.45, GROUND - 6 - k * 1.5, w, 2, "#ffe86a"); }
      const D = st.drum;
      DRUMS.forEach((d, i) => {
        const x = SX(d.x), q = st.hit[i] > 0 ? 3 : 0, y = GROUND - 24 + q; // ジャンベ: 上が ひろくて、下が 細い
        if (q) { ctx.globalAlpha = st.hit[i] * 3; ell(x, y, 20, 9, "#fff6a0"); ctx.globalAlpha = 1; }
        for (let k = 0; k < 24 - q; k++) { const w = k < 12 ? 12 - k * 0.5 : 6 + (k - 12) * 0.22; R(x - w - 1, y + k, w * 2 + 3, 1, O); R(x - w, y + k, w * 2 + 1, 1, N(k % 12 === 5 ? "#ffffff" : d.c, 0.2)); R(x - w, y + k, 2, 1, "rgba(255,255,255,0.4)"); }
        ell(x, y, 13, 4, O); ell(x, y, 12, 3, "#fff0d0");
        if (D) { const on = st.hit[i] > 0, yy = GROUND - 78 - (on ? 5 : 0); R(x - 9, yy, 19, 18, O); R(x - 8, yy + 1, 17, 16, on ? "#ffffff" : d.c); text(d.key, x + 1, yy + 3, O); }
      });
    }
    function lantern(x, y, c) { R(x - 5, y - 1, 11, 13, O); ell(x, y + 5, 5, 5, c); R(x - 2, y + 2, 3, 5, "#fff6c0"); R(x - 3, y - 2, 7, 2, O); R(x - 3, y + 11, 7, 2, O); }
    function lanterns() {
      if (!st.clear) return;
      for (const [a, b, y0, y1] of [[60, 200, 96, 100], [600, 902, 92, 104], [902, 1040, 100, 90], [1160, 1360, 88, 96]]) {
        if (SX(b) < -10 || SX(a) > W + 10) continue;
        for (let x = a; x < b; x += 2) { const u = (x - a) / (b - a); R(SX(x), y0 + (y1 - y0) * u + Math.sin(u * Math.PI) * 14, 2, 1, "#c8b890"); }
        const n = Math.round((b - a) / 34); for (let k = 0; k < n; k++) { const u = (k + 0.5) / n, x = a + (b - a) * u, s = Math.sin(st.t * 2 + k) * 1; lantern(SX(x) + s, Math.round(y0 + (y1 - y0) * u + Math.sin(u * Math.PI) * 14) + 2, ["#ff5a5a", "#ffb03a", "#ff8ac0"][k % 3]); }
      }
    }
    function stall() { // くだもの
      if (!seen(440)) return; const x = SX(440);
      for (const d of [-34, 31]) { R(x + d, GROUND - 50, 5, 50, O); R(x + d + 1, GROUND - 50, 3, 50, N("#c08a50", 0.3)); }
      for (let k = 0; k < 8; k++) { R(x - 40 + k * 10, GROUND - 60, 10, 13, O); R(x - 40 + k * 10, GROUND - 59, 10, 9, k % 2 ? "#ffffff" : "#ff6a5a"); ell(x - 35 + k * 10, GROUND - 50, 4, 4, k % 2 ? "#ffffff" : "#ff6a5a"); }
    }
    function tent() { // ふつうの ポポの テント
      if (!seen(348)) return; const x = SX(348), y0 = GROUND - 50;
      for (let k = 0; k < 51; k++) { const w = 3 + k * 0.62; R(x - w - 1, y0 + k, w * 2 + 3, 1, O); R(x - w, y0 + k, w * 2 + 1, 1, N(Math.floor((k + 2) / 8) % 2 ? "#fff0d0" : "#ff9a4a", 0.3)); }
      for (let k = 12; k < 51; k++) { const w = (k - 12) * 0.46; R(x - w - 1, y0 + k, w * 2 + 3, 1, O); R(x - w, y0 + k, w * 2 + 1, 1, st.clear ? "#ffd88a" : "#5a3a2a"); }
      R(x - 1, y0 - 9, 2, 11, O); const s = Math.sin(st.t * 4) * 1; R(x + 1, y0 - 9 + s, 9, 6, O); R(x + 1, y0 - 8 + s, 8, 4, "#ff69b4");
      for (const d of [-1, 1]) { line(x + d * 33, GROUND - 1, x + d * 26, GROUND - 14, 1, N("#e8c890", 0.2)); R(x + d * 33 - 1, GROUND - 4, 3, 5, O); }
    }
    function counter() {
      if (!seen(440)) return; const x = SX(440);
      for (const s of [-1, 1]) { const X = x + s * 27; R(X - 12, GROUND - 14, 25, 15, O); R(X - 11, GROUND - 13, 23, 13, N("#b07c50", 0.3)); R(X - 11, GROUND - 13, 23, 3, N("#e8b878", 0.3)); for (let k = 0; k < 3; k++) { const fx = X - 7 + k * 7, fy = GROUND - 17; if (s < 0) { for (let q = 0; q < 8; q++) R(fx - 3 + q * 0.7, fy + 2 - Math.abs(q - 7) * 0.5, 3, 4, q === 0 ? O : "#ffe14a"); } else { ell(fx, fy, 4, 4, O); ell(fx, fy, 3, 3, ["#ff5a4a", "#c86ae0", "#ff9a3a"][k]); R(fx, fy - 5, 1, 2, "#3a9a4a"); } } }
    }
    function station() { // もりむらえき
      if (!seen(1096, 130)) return; const x = SX(1096);
      for (let k = -8; k < 9; k++) R(x + k * 9, GROUND + 3, 5, 5, N("#6a4426")); R(x - 78, GROUND, 158, 2, N("#c8ccd8", 0.3));
      R(x - 62, GROUND - 66, 4, 66, O); R(x - 61, GROUND - 66, 2, 66, N("#c08a50", 0.3)); R(x - 98, GROUND - 80, 76, 18, O); R(x - 97, GROUND - 79, 74, 16, "#ffffff"); R(x - 97, GROUND - 67, 74, 3, "#3a9a4a"); text("もりむらえき", x - 60, GROUND - 79, O);
    }
    function sign(cx, label) {
      if (!seen(cx)) return; const x = SX(cx);
      for (const d of [-38, 33]) { R(x + d, GROUND - 70, 6, 72, O); R(x + d + 1, GROUND - 69, 4, 70, N("#8a5a38")); }
      R(x - 46, GROUND - 82, 93, 21, O); R(x - 45, GROUND - 81, 91, 19, N("#c08a50", 0.2)); R(x - 45, GROUND - 81, 91, 3, N("#e8b878", 0.2));
      for (const d of [-44, 44]) for (let k = 0; k < 3; k++) ell(x + d + (k - 1) * 4, GROUND - 81 + k % 2 * 4, 5, 3, N(k % 2 ? "#8ae06a" : "#3aa84a"));
      text(label, x, GROUND - 77, "#ffffff");
    }
    function drawNpc(n) {
      const sx = n.cx - st.cam, base = n.y || GROUND;
      if (sx < -70 || sx > W + 70) return;
      const talk = st.talk && st.talk.who === n, F = Math.floor(st.t * (talk ? 7 : 2));
      if (n.kind === "flower") { // おばけフラワーの 子ども
        const b = Math.sin(st.t * 2.4) * 2, y = base - 28 + (st.clear ? Math.abs(Math.sin(st.t * 4)) * -3 : 0);
        line(sx, base, sx + b, y + 8, 5, O); line(sx, base, sx + b, y + 8, 3, "#3a9a4a"); for (const s of [-1, 1]) { ell(sx + s * 8, base - 4, 7, 3, O); ell(sx + s * 8, base - 4, 6, 2, "#5ac858"); }
        env.flower(Math.round(sx + b), Math.round(y), { t: st.t, s: 0.45, mood: "calm", mouth: talk && F % 2 ? 0.5 : 0 });
        return;
      }
      if (n.kind) { const im = window.PopoChars.img(n.kind, 0, n.kind === "dj" ? false : n.face > 0); ctx.drawImage(im, Math.round(sx - im.width / 2), Math.round(base - im.height + 1 - (talk || (st.clear && n.kind === "dj") ? Math.floor(st.t * 8) % 2 : 0))); if (n.kind === "dj") for (let k = 0; k < 3; k++) { const u = (st.t * 0.5 + k / 3) % 1; ctx.globalAlpha = 1 - u; ell(sx - 14 - u * 12, base - 50 - u * 30, 3 + u * 5, 3 + u * 4, "#f0f0f8"); ctx.globalAlpha = 1; } return; }
      const walk = n.range && !talk, name = walk ? (n.face > 0 ? "walk_right" : "walk_left") + (Math.floor(st.t * 6) % 2 ? 1 : 2) : "idle";
      const x = Math.round(sx - 16), y = base - 32 - (st.clear && !walk ? Math.round(Math.abs(Math.sin(st.t * 4 + n.x)) * 5) : 0);
      if (n.tarzan && n.swing) { // ツタに つかまって ア〜アア〜!
        const d = n.right ? -1 : 1, hx = sx + d * 9, hy = y + 4;
        line(SX(416), 18, hx, hy, 4, O); line(SX(416), 18, hx, hy, 2, "#4ec04a"); line(hx, hy, hx - d * 3, hy + 22, 4, O); line(hx, hy, hx - d * 3, hy + 22, 2, "#4ec04a");
        const w = 66, bx = Math.max(4, Math.min(W - w - 4, sx - w / 2)); R(bx - 1, y - 24, w + 2, 17, O); R(bx, y - 23, w, 15, "#fff6a0"); text("ア〜アア〜!", bx + w / 2, y - 22, "#c04a1a");
      }
      ctx.drawImage(A.popoFrame(n.tarzan && n.swing ? "jump" : name, "mm" + n.name + (n.swing ? "jump" : name), n.pal), x, y, 32, 32);
      if (n.tarzan) { // ぼさぼさの かみと、ヒョウがらの ふく
        const HB = "#6a3a1e", HL = "#9a5c30";
        for (const [dx, dy, w, h] of [[9, 3, 15, 5], [6, 6, 4, 12], [23, 6, 4, 12]]) R(x + dx - 1, y + dy - 1, w + 2, h + 2, O);
        for (const [dx, dy, w, h] of [[9, 3, 15, 5], [6, 6, 4, 12], [23, 6, 4, 12]]) R(x + dx, y + dy, w, h, HB);
        for (const [dx, dy, w, h] of [[11, 4, 4, 1], [17, 4, 4, 1], [7, 8, 1, 7], [24, 8, 1, 7]]) R(x + dx, y + dy, w, h, HL);
        for (let k = 0; k < 4; k++) R(x + 10 + k * 4, y + 8, 2, 1, HB); // まえがみ
        R(x + 8, y + 23, 17, 6, O); R(x + 9, y + 23, 15, 5, "#ffc84a"); for (let k = 0; k < 4; k++) R(x + 9 + k * 4, y + 28, 3, 2, "#ffc84a"); // ヒョウがらの こしまき
        for (const [dx, dy] of [[10, 24], [14, 26], [17, 24], [21, 26], [22, 23]]) R(x + dx, y + dy, 2, 2, "#8a4a1a");
        return;
      }
      if (n.plain) return;
      for (let k = 0; k < 6; k++) { R(x + 6 + k * 3.6, y + 24, 4, 5 + k % 2, O); R(x + 7 + k * 3.6, y + 24, 2, 4 + k % 2, k % 2 ? "#3aa84a" : "#8ae06a"); } // 葉っぱの こしみの
      if (n.leaf) { R(x + 28, y - 4, 3, 36, O); R(x + 29, y - 3, 1, 35, "#e8b878"); for (let k = 0; k < 6; k++) R(x + 29 - k / 2, y - 10 + k, k + 1, 1, k < 5 ? "#e8ecf8" : O); }
      if (n.scope) { R(x - 5, y + 11, 15, 6, O); R(x - 4, y + 12, 9, 4, "#ffd23a"); R(x + 5, y + 12, 4, 4, "#c08a50"); R(x + 7, y - 1, 19, 6, O); R(x + 8, y, 17, 4, "#d8b070"); R(x + 4, y + 4, 25, 3, O); R(x + 5, y + 4, 23, 2, "#e8c890"); }
      if (n.beard) { R(x + 11, y + 20, 11, 3, "#ffffff"); R(x + 12, y + 23, 9, 3, "#ffffff"); R(x + 14, y + 26, 5, 2, "#ffffff"); for (let k = 0; k < 5; k++) { R(x + 7 + k * 4, y - 4 - (k === 2 ? 4 : k % 2 ? 2 : 0), 4, 9 + (k === 2 ? 4 : 0), O); R(x + 8 + k * 4, y - 3 - (k === 2 ? 4 : k % 2 ? 2 : 0), 2, 7, ["#ff5a4a", "#ffe14a", "#4ab8e8", "#ffe14a", "#ff5a4a"][k]); } }
      if (n.fruit) { ell(x + 16, y + 3, 9, 4, O, true); ell(x + 16, y + 3, 8, 3, "#ffe14a", true); R(x + 6, y + 3, 21, 3, O); R(x + 7, y + 3, 19, 2, "#ffb03a"); ell(x + 21, y - 1, 3, 3, "#ff5a4a"); }
    }
    function bubble(t) {
      const lines = t.lines[t.i].split("\n"); ctx.font = JP_FONT;
      const w = Math.max(ctx.measureText(t.name).width, ...lines.map((l) => ctx.measureText(l).width)) + 16, h = lines.length * 15 + 22;
      const below = t.y < 130, bx = Math.max(4, Math.min(W - w - 4, Math.round(t.x - st.cam - w / 2))), by = below ? t.y + 14 : Math.max(22, t.y - 34 - t.up - h - 14);
      R(bx - 1, by - 1, w + 2, h + 2, O); R(bx, by, w, h, "#ffffff");
      const tx = Math.max(bx + 6, Math.min(bx + w - 10, SX(t.x)));
      if (below) { R(tx - 1, by - 3, 8, 3, O); R(tx, by - 2, 6, 3, "#ffffff"); } else { R(tx - 1, by + h, 8, 2, O); R(tx, by + h + 2, 5, 2, O); R(tx, by + h, 6, 1, "#ffffff"); R(tx + 1, by + h + 1, 4, 2, "#ffffff"); }
      ctx.textBaseline = "top"; ctx.textAlign = "left"; ctx.fillStyle = "#2a8a3e"; ctx.fillText(t.name, bx + 8, by + 4);
      ctx.fillStyle = O; lines.forEach((l, i) => ctx.fillText(l, bx + 8, by + 19 + i * 15));
      if (Math.floor(st.t * 3) % 2 === 0) { R(bx + w - 9, by + h - 6, 5, 2, "#2a8a3e"); R(bx + w - 8, by + h - 4, 3, 2, "#2a8a3e"); }
    }
    function drawPlayer() {
      const mv = !st.talk && !st.drum && (Input.held("left") || Input.held("right")) && p.ground;
      const D = st.drum, hop = D && Math.max(...st.hit) > 0 && D.phase === "play" ? 4 : D && D.phase === "good" ? Math.abs(Math.sin(st.t * 12)) * 9 : 0;
      const step = Math.floor(p.walkT * 8) % 2 ? 1 : 2;
      const frame = p.climb ? "walk_" + (step === 1 ? "left" : "right") + 1 : !p.ground ? "jump" : mv ? (p.face > 0 ? "walk_right" : "walk_left") + step : hop > 3 ? "jump" : "idle";
      ctx.drawImage(A.popoFrame(frame, "normal", null, !p.ground && p.face < 0), Math.round(p.x - st.cam - 16), Math.round(p.y - 32 - hop), 32, 32);
      if (p.zip) for (let k = 0; k < 5; k++) R(SX(p.x) - 24 - ((st.t * 200 + k * 13) % 30), p.y - 28 + k * 6, 12, 1, "#ffffff");
    }
    function drumHud() {
      const D = st.drum; if (!D) return;
      const s = D.phase === "show" ? "よーく 見て 聞くのじゃ!" : D.phase === "play" ? "まねして たたこう!  ← ↑ →" : D.phase === "miss" ? "おしい! もう一度 じゃ!" : "いいぞ いいぞ!";
      ctx.font = JP_FONT; const w = Math.ceil(ctx.measureText(s).width) + 18; R(W / 2 - w / 2 - 1, 24, w + 2, 19, O); R(W / 2 - w / 2, 25, w, 17, D.phase === "miss" ? "#ffb0b0" : D.phase === "good" ? "#c0f8a0" : "#fff4d8"); text(s, W / 2, 27, O);
      const n = D.seq.length, k = D.phase === "good" ? n : D.i; for (let i = 0; i < n; i++) { const x = W / 2 - n * 8 + i * 16; ell(x + 8, 54, 6, 6, O); ell(x + 8, 54, 5, 5, i < k ? DRUMS[D.seq[i]].c : "#6a6a88"); }
      for (let i = 0; i < 3; i++) { R(W - 46 + i * 13, 26, 10, 10, O); R(W - 45 + i * 13, 27, 8, 8, i < D.round || (i === D.round && D.phase === "good") ? "#ffd23a" : "#4a4668"); }
    }
    function draw() {
      drawSky();
      for (const x of [1000, 1350]) { bigTree(x, 26, 70); crown(x, 62, 34); }
      bigTree(278, 46, 40); bigTree(536, 46, 40);
      sign(62, "ポポもりむら");
      tent(); stall(); ladder(); deck();
      hut(268, DECK, 52, 30, "#e8c088", "#3a9a4a"); hut(502, DECK, 46, 28, "#e8c088", "#d8903a");
      crown(278, 36, 42); crown(536, 36, 42);
      zipline(); station(); lanterns();
      ground(); drums();
      for (const n of npcs) drawNpc(n);
      counter();
      drawPlayer();
      if (!st.clear) for (let k = 0; k < 6; k++) { const a = st.t * (0.4 + k * 0.07) + k * 2, x = SX(120 + k * 230 + Math.sin(a) * 40), y = 120 + (k * 23) % 40 + Math.cos(a * 1.7) * 12, f = Math.floor(st.t * 8 + k) % 2; R(x - (f ? 4 : 2), y - 2, f ? 4 : 2, 4, ["#ffb0e8", "#8ad8ff", "#ffe06a"][k % 3]); R(x + 1, y - 2, f ? 4 : 2, 4, ["#ffb0e8", "#8ad8ff", "#ffe06a"][k % 3]); R(x, y - 2, 1, 4, O); } // ちょうちょ
      else for (let k = 0; k < 14; k++) { const x = wrap(k * 71 + Math.sin(st.t + k) * 12 - st.cam * 0.9, W), y = 110 + (k * 31) % 66 + Math.cos(st.t * 1.3 + k) * 7; if (Math.sin(st.t * 3 + k * 2) > -0.2) R(x, y, 2, 2, "#e8ff8a"); } // ほたる
      const q = !st.talk && !st.drum && p.ground ? nearby() : null;
      if (q) { const x = SX(q.cx), by = Math.round(q.y - ({ dj: 78, tanker: 56, flower: 58 }[q.kind] || 46) - Math.abs(Math.sin(st.t * 5)) * 3); R(x - 3, by - 11, 7, 15, O); R(x - 2, by - 10, 5, 8, "#ffd23a"); R(x - 2, by, 5, 3, "#ffd23a"); }
      if (st.talk) bubble(st.talk);
      R(0, 0, W, 18, "rgba(26,16,48,0.85)");
      text("ポポもりむら", 8, 3, "#ffffff", "left"); text("↑ か A で おはなし", W - 8, 3, "#ffd23a", "right");
      drumHud();
      const fade = st.leaveT >= 0 ? Math.min(1, st.leaveT / 0.6) : Math.max(0, 1 - st.enterT / 0.4);
      if (fade > 0) R(0, 0, W, H, `rgba(255,255,255,${fade})`);
    }
    return { open, update, draw, get player() { return p; }, get state() { return st; }, get npcs() { return npcs; } };
  }
  window.PopoMorimura = { create };
})();
