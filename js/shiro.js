// アラビアンな お城 (ワールド 4 ポポさばく)
// 4-4 の ひみつの はたで ゴールすると、マップの 4-4 から ↑ で 行ける。金と むらさきの きらきらの ひろま。
// おひめさまから「まほうの 水」を もらって、ポポすなまちの オハナーちゃんに あげられる (popo2.mizu: 1 = もっている、2 = あげた)
// 使い方 (game.js から): const s = PopoShiro.create({ ctx, W, H, A, Input, Snd, senya: () => senya, gift })
//   s.open()  /  s.update(dt, tap) → true で 出ていく  /  s.draw()
(() => {
  "use strict";

  const JP_FONT = '12px "DotGothic16", "Hiragino Kaku Gothic ProN", "Hiragino Sans", "Noto Sans JP", "Meiryo", "IPAGothic", sans-serif';
  const WORLD_W = 860, GROUND = 184, GRAV = 900, JUMP = -300, SPEED = 90;
  const O = "#1a1030";
  const load = (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } };
  const save = (k, v) => { try { localStorage.setItem(k, v); } catch (e) { /* storage unavailable */ } };

  const NPCS = [
    { x: 130, pal: { 0: "#ffa860", 2: "#d0602a" }, gear: "guard", name: "お城の もんばん",
      talk: () => ["ようこそ アラビアンな お城へ！", "ひみつの ドカンを 見つけるとは…\nおぬし、ただものでは ないポ！"] },
    { x: 232, range: 34, speed: 34, pal: { 0: "#ff9ad0", 2: "#c84a9a" }, turban: ["#3ac8b8", "#ffd23a"], name: "おどりこの ポポ",
      talk: () => ["シャララ〜ン♪", "まいばん ここで おどって いるポ！\nポポも いっしょに くるくる〜♪"] },
    { x: 440, pal: { 0: "#ffd06a", 2: "#c8901a" }, turban: ["#e83a5a", "#5ad0ff"], cape: "#e83a5a", name: "お城の 王さま",
      talk: () => load("popo2.w4clear") === "1" ? ["ほっほっほ、よくやった ポポ！", "さばくに 水が もどったぞ。\nおぬしは えいゆうじゃ！"] : ["ほっほっほ。わしが この お城の\n王さまじゃ。", "さばくの 水は ピラミッドの 下から\nわいて おった。", "それを ギラミッドが\nせきとめて しまったのじゃ！", "ギラミッドは ピラミッドの おく。\nたのんだぞ、ポポ！"] },
    { x: 520, pal: { 0: "#c8a0ff", 2: "#7a4ac8" }, veil: true, name: "おひめさま",
      talk: () => {
        const m = load("popo2.mizu");
        if (load("popo2.w4clear") === "1") return ["ポポ、ありがとう！", "お城の ふんすいも\nげんきに なったわ。"];
        if (m === "2") return ["オハナーちゃんが げんきに なったのね！\nほんとうに よかった…！"];
        if (m === "1") return ["その 水を すなまちの\nオハナーちゃんに あげてね。"];
        return ["まあ、ポポ！ 会いたかったわ。", "すなまちの オハナーちゃんが\nしおれて いるんですって？", "お城に のこった さいごの\n「まほうの 水」を あげるわ。", { get: "mizu", s: "ポポは 「まほうの 水」を もらった！" }];
      } },
    { x: 650, genie: true, name: "ランプの せいれい",
      talk: () => ["やあ ポポ！ ここは ぼくの\nおうちでも あるんだ。", "こまった ときは また 4-4 で\nランプを ひろってね！"] },
  ];

  function create(env) {
    const { ctx, W, H, A, Input, Snd } = env;
    const p = { x: 40, y: GROUND, vy: 0, face: 1, ground: true, walkT: 0 };
    const st = { t: 0, cam: 0, talk: null, leaveT: -1, enterT: 0, got: 0 };
    const npcs = NPCS.map((n) => ({ ...n, cx: n.x, dir: 1, face: -1 }));
    const CHEST = 750;
    const opened = () => load("popo2.shirochest") === "1";

    function open() {
      Object.assign(p, { x: 30, y: GROUND, vy: 0, face: 1, ground: true });
      Object.assign(st, { t: 0, talk: null, leaveT: -1, enterT: 0, got: 0, cam: 0 });
      Snd.playMusic("shiro");
    }

    function nearby() {
      let best = null, bd = 26;
      for (const n of npcs) { const d = Math.abs(n.cx - p.x); if (d < bd) { bd = d; best = { npc: n, x: n.cx }; } }
      if (Math.abs(CHEST - p.x) < bd) best = { chest: true, x: CHEST };
      if (Math.abs(340 - p.x) < bd && !best) best = { fountain: true, x: 340 };
      return best;
    }

    function startTalk(o) {
      Snd.play("select");
      if (o.npc) {
        o.npc.face = p.x < o.x ? -1 : 1;
        st.talk = { who: o.npc, name: o.npc.name, lines: o.npc.talk(), i: 0, x: o.x };
      } else if (o.fountain) st.talk = { name: "ポポ", x: o.x, i: 0, lines: ["ふんすい だポ。\n水が ちょろちょろ…", "お城の 水も あと すこし\nなんだって。"] };
      else if (opened()) st.talk = { name: "ポポ", x: o.x, i: 0, lines: ["もう からっぽ だポ。"] };
      else {
        save("popo2.shirochest", "1");
        env.gift();
        Snd.play("oneup");
        st.got = 2;
        st.talk = { name: "ポポ", x: o.x, i: 0, lines: ["たからばこ だポ！", "ポポの いのちが 3つ ふえた！"] };
      }
    }

    function update(dt, tap) {
      st.t += dt; st.enterT += dt;
      if (st.got > 0) st.got -= dt;
      if (st.leaveT >= 0) { st.leaveT += dt; return st.leaveT > 0.6; }
      for (const n of npcs) {
        if (!n.range || (st.talk && st.talk.who === n)) continue;
        n.cx += n.dir * n.speed * dt;
        if (Math.abs(n.cx - n.x) > n.range) { n.cx = n.x + n.dir * n.range; n.dir = -n.dir; }
        n.face = n.dir;
      }
      if (st.talk) {
        if (Input.pressed("jump") || Input.pressed("up") || Input.pressed("start") || tap) {
          st.talk.i++;
          const ln = st.talk.lines[st.talk.i];
          if (ln === undefined) st.talk = null;
          else if (ln.get) { save("popo2.mizu", "1"); st.got = 2.5; Snd.play("powerup"); } else Snd.play("select");
        }
        return false;
      }
      const mv = (Input.held("right") ? 1 : 0) - (Input.held("left") ? 1 : 0);
      if (mv) { p.face = mv; p.walkT += dt; }
      p.x += mv * SPEED * (Input.held("run") ? 1.6 : 1) * dt;
      const near = p.ground ? nearby() : null;
      if (near && (Input.pressed("up") || Input.pressed("jump") || tap)) startTalk(near);
      else if (p.ground && Input.pressed("jump")) { p.vy = JUMP; p.ground = false; Snd.play("jump"); }
      p.vy += GRAV * dt; p.y += p.vy * dt;
      if (p.y >= GROUND) { p.y = GROUND; p.vy = 0; p.ground = true; }
      if (p.x < 6 && st.enterT > 0.5) { st.leaveT = 0; Snd.stopMusic(); }
      p.x = Math.max(6, Math.min(WORLD_W - 20, p.x));
      st.cam = Math.max(0, Math.min(WORLD_W - W, p.x - W / 2));
      return false;
    }

    // ---------------------------------------------------------------- 絵
    const R = (x, y, w, h, c) => { ctx.fillStyle = c; ctx.fillRect(Math.round(x), Math.round(y), w, h); };
    const ell = (x, y, rx, ry, c, a0 = 0, a1 = Math.PI * 2) => { ctx.fillStyle = c; ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, a0, a1); ctx.fill(); };
    const SX = (x) => Math.round(x - st.cam);
    const text = (s, x, y, c, align = "center") => { ctx.font = JP_FONT; ctx.textBaseline = "top"; ctx.textAlign = align; ctx.fillStyle = c; ctx.fillText(s, Math.round(x), Math.round(y)); ctx.textAlign = "left"; };

    // アーチの まど: むこうに 夜空と 三日月
    function windowAt(cx, moon) {
      const x = SX(cx);
      if (x < -50 || x > W + 50) return;
      ell(x, 70, 25, 28, "#ffc82a", Math.PI, 0); R(x - 25, 70, 50, 62, "#ffc82a");
      ell(x, 70, 21, 24, "#1e1452", Math.PI, 0); R(x - 21, 70, 42, 58, "#1e1452"); R(x - 21, 104, 42, 24, "#4a2a7c");
      for (let i = 0; i < 9; i++) { const sx = x - 17 + (i * 23 + cx) % 34, sy = 58 + (i * 17) % 42; if (Math.floor(st.t * 2 + i) % 5) R(sx, sy, 1, 1, i % 3 ? "#ffffff" : "#ffe89a"); }
      if (moon) { ell(x + 2, 72, 9, 9, "#ffe89a"); ell(x + 6, 69, 8, 8, "#1e1452"); }
      ell(x - 10, 116, 6, 6, "#28164e", Math.PI, 0); R(x - 15, 116, 10, 12, "#28164e"); R(x + 4, 110, 9, 18, "#28164e"); R(x - 11, 119, 2, 3, "#ffc85a"); R(x + 7, 114, 2, 3, "#ffc85a");
    }
    function pillar(cx) {
      const x = SX(cx);
      if (x < -20 || x > W + 20) return;
      R(x - 9, 24, 18, GROUND - 24, O); R(x - 8, 24, 16, GROUND - 24, "#f0dcc8"); R(x - 8, 24, 4, GROUND - 24, "#fff6e8"); R(x + 4, 24, 4, GROUND - 24, "#c8a898");
      for (const y of [24, GROUND - 14]) { R(x - 12, y, 24, 14, O); R(x - 11, y + 1, 22, 12, "#ffc82a"); R(x - 11, y + 3, 22, 2, "#fff0a0"); for (let k = 0; k < 4; k++) R(x - 9 + k * 5, y + 7, 3, 3, k % 2 ? "#3ac8b8" : "#d8306a"); }
    }
    function lantern(cx, y) {
      const x = SX(cx + Math.sin(st.t + cx) * 1.5);
      if (x < -30 || x > W + 30) return;
      R(x, 18, 1, y - 18, "#ffc82a");
      ctx.globalAlpha = 0.18 + Math.sin(st.t * 3 + cx) * 0.05; ell(x, y + 6, 22, 20, "#ffe89a"); ctx.globalAlpha = 1;
      ell(x, y + 6, 7, 8, O); ell(x, y + 6, 6, 7, cx % 3 ? "#ff8a5a" : "#5ad0c8"); R(x - 1, y + 1, 3, 10, "#fff6c8"); R(x - 4, y - 2, 9, 2, "#ffc82a");
    }
    function fountain(cx) {
      const x = SX(cx);
      if (x < -60 || x > W + 60) return;
      ell(x, GROUND - 5, 36, 9, O); ell(x, GROUND - 6, 34, 8, "#f0dcc8"); ell(x, GROUND - 8, 29, 5, "#3aa8d8"); ell(x - 8 + Math.sin(st.t * 2) * 4, GROUND - 9, 9, 1, "#a8e8ff");
      R(x - 4, GROUND - 34, 8, 26, O); R(x - 3, GROUND - 33, 6, 24, "#ffe0a0"); ell(x, GROUND - 35, 12, 4, O); ell(x, GROUND - 36, 11, 3, "#3aa8d8");
      for (let k = 0; k < 8; k++) { const u = (st.t * 0.9 + k / 8) % 1, d = k % 2 ? 1 : -1; R(x + d * u * 18, GROUND - 38 - Math.sin(u * Math.PI) * 12 + u * u * 28, 2, 2, "#c8f4ff"); }
    }
    function throne() {
      const x = SX(480);
      if (x < -130 || x > W + 130) return;
      // 赤い カーテンと だん
      for (let k = 0; k < 14; k++) { R(x - 84 + k * 12, 24, 12, 20 + Math.abs(Math.sin(k * 0.9)) * 10, k % 2 ? "#a81e58" : "#d8306a"); }
      R(x - 84, 22, 168, 4, "#ffc82a");
      for (const s of [-1, 1]) { ell(x - 40 + (s > 0 ? 80 : 0), GROUND - 44, 15, 17, O, Math.PI, 0); R(x - 55 + (s > 0 ? 80 : 0), GROUND - 44, 30, 44, O); ell(x - 40 + (s > 0 ? 80 : 0), GROUND - 44, 13, 15, "#ffc82a", Math.PI, 0); R(x - 53 + (s > 0 ? 80 : 0), GROUND - 44, 26, 44, "#ffc82a"); R(x - 49 + (s > 0 ? 80 : 0), GROUND - 42, 18, 42, s < 0 ? "#d8306a" : "#7a3ac8"); }
    }
    function chest() {
      const x = SX(CHEST), o = opened();
      R(x - 15, GROUND - 19, 30, 19, O); R(x - 14, GROUND - 13, 28, 12, "#8a4a28"); R(x - 14, GROUND - 9, 28, 2, "#ffc82a"); R(x - 2, GROUND - 11, 4, 5, "#ffc82a");
      if (o) { R(x - 15, GROUND - 29, 30, 9, O); R(x - 14, GROUND - 28, 28, 7, "#6a3418"); R(x - 13, GROUND - 18, 26, 4, "#2a1420"); } else R(x - 14, GROUND - 18, 28, 4, "#b8683a");
    }
    function waterDrop(x, y) { // まほうの 水 (ガラスの びん)
      ctx.globalAlpha = 0.3; ell(x, y, 16, 16, "#c8f4ff"); ctx.globalAlpha = 1;
      R(x - 3, y - 11, 6, 5, O); R(x - 2, y - 10, 4, 3, "#c8783a"); ell(x, y, 8, 8, O); ell(x, y, 7, 7, "#e8faff"); ell(x, y + 1, 6, 5, "#3ab0f0"); R(x - 4, y - 3, 2, 3, "#ffffff");
    }

    function guy(n) {
      const sx = n.cx - st.cam;
      if (sx < -50 || sx > W + 50) return;
      if (n.genie) { env.senya().genieArt(sx, GROUND - 34 + Math.sin(st.t * 2) * 4, st.t); return; }
      const moving = n.range && !(st.talk && st.talk.who === n);
      const name = moving ? (n.face > 0 ? "walk_right" : "walk_left") + (Math.floor(st.t * 8) % 2 ? 1 : 2) : "idle";
      const x = Math.round(sx - 16), y = GROUND - 32 - (moving ? Math.round(Math.abs(Math.sin(st.t * 7)) * 5) : 0);
      if (n.cape) { R(x + 6, y + 14, 20, 17, O); R(x + 7, y + 14, 18, 16, n.cape); R(x + 7, y + 28, 18, 2, "#ffffff"); }
      ctx.drawImage(A.popoFrame(name, "sr" + n.name + name, n.pal), x, y, 32, 32);
      if (n.gear) A.popoGear(ctx, n.gear, x, y);
      if (n.turban) env.senya().turban(x + 16, y + 3, n.turban[0], n.turban[1]);
      if (n.veil) { // ティアラと うすい ベール
        R(x + 9, y + 2, 14, 4, O); R(x + 10, y + 3, 12, 2, "#ffc82a"); R(x + 15, y, 3, 4, "#ff5a9a");
        ctx.globalAlpha = 0.55; R(x + 5, y + 5, 3, 20, "#ffd0f0"); R(x + 24, y + 5, 3, 20, "#ffd0f0"); R(x + 10, y + 21, 12, 3, "#ffd0f0"); ctx.globalAlpha = 1;
      }
    }

    function bubble(t) {
      const ln = t.lines[t.i], lines = (ln.s || ln).split("\n"), name = ln.get ? "" : t.name;
      ctx.font = JP_FONT;
      const w = Math.ceil(Math.max(ctx.measureText(name).width, ...lines.map((l) => ctx.measureText(l).width))) + 16, h = lines.length * 15 + (name ? 22 : 8);
      const bx = Math.max(4, Math.min(W - w - 4, Math.round(t.x - st.cam - w / 2))), by = Math.max(22, GROUND - 60 - h);
      R(bx - 1, by - 1, w + 2, h + 2, O); R(bx, by, w, h, "#ffffff");
      const tx = Math.max(bx + 6, Math.min(bx + w - 10, SX(t.x)));
      R(tx - 1, by + h, 8, 4, O); R(tx, by + h - 1, 6, 4, "#ffffff");
      if (name) text(name, bx + 8, by + 4, "#a8308a", "left");
      lines.forEach((l, i) => text(l, bx + 8, by + (name ? 19 : 5) + i * 15, O, "left"));
    }

    function draw() {
      // かべ: むらさきに 金の もよう
      R(0, 0, W, GROUND, "#5a2a78");
      for (let i = Math.floor(st.cam * 0.9 / 24) - 1; i < st.cam * 0.9 / 24 + W / 24 + 1; i++) for (let j = 0; j < 7; j++) {
        const x = i * 24 + (j % 2) * 12 - st.cam * 0.9, y = 30 + j * 22;
        R(x, y - 2, 1, 5, "#8a4aa0"); R(x - 2, y, 5, 1, "#8a4aa0");
      }
      R(0, GROUND - 26, W, 26, "#3a1a58"); R(0, GROUND - 27, W, 2, "#ffc82a");
      windowAt(80, false); windowAt(180, true); windowAt(290, false); windowAt(390, false); windowAt(590, true); windowAt(700, false); windowAt(800, false);
      throne();
      for (const x of [30, 130, 236, 340 + 0, 640, 750, 850]) if (x !== 340) pillar(x);
      for (const [x, y] of [[104, 46], [262, 54], [364, 44], [560, 52], [668, 46], [776, 54]]) lantern(x, y);
      // ゆか: 市松の タイルと 赤い じゅうたん
      R(0, GROUND, W, H - GROUND, "#e8d0b8");
      for (let i = Math.floor(st.cam / 16); i < st.cam / 16 + W / 16 + 1; i++) for (let j = 0; j < 3; j++) if ((i + j) % 2) R(i * 16 - st.cam, GROUND + j * 14, 16, 14, "#3aa8a0");
      R(0, GROUND, W, 2, "#ffc82a");
      R(0, GROUND + 8, W, 16, O); R(0, GROUND + 9, W, 14, "#c8285a"); R(0, GROUND + 10, W, 1, "#ffc82a"); R(0, GROUND + 21, W, 1, "#ffc82a");
      fountain(340); chest();
      for (const n of npcs) guy(n);
      const moving = !st.talk && (Input.held("left") || Input.held("right")) && p.ground;
      const frame = !p.ground ? "jump" : moving ? (p.face > 0 ? "walk_right" : "walk_left") + (Math.floor(p.walkT * 8) % 2 ? 1 : 2) : "idle";
      ctx.drawImage(A.popoFrame(frame, "normal", null, !p.ground && p.face < 0), SX(p.x) - 16, Math.round(p.y - 32), 32, 32);
      const cur = st.talk && st.talk.lines[st.talk.i];
      if (cur && cur.get) waterDrop(SX(p.x), GROUND - 46 + Math.round(Math.sin(st.t * 4) * 2));
      if (!st.talk && p.ground) {
        const n = nearby();
        if (n) { const x = SX(n.x), by = Math.round(GROUND - (n.npc && n.npc.genie ? 66 : 50) - Math.abs(Math.sin(st.t * 5)) * 3); R(x - 3, by - 11, 7, 15, O); R(x - 2, by - 10, 5, 8, "#ffd23a"); R(x - 2, by, 5, 3, "#ffd23a"); }
      }
      if (st.talk) bubble(st.talk);
      R(0, 0, W, 18, "rgba(26,16,48,0.85)");
      text("アラビアンな お城", 8, 3, "#ffffff", "left"); text("↑ か A で おはなし", W - 8, 3, "#ffd23a", "right");
      const fade = st.leaveT >= 0 ? Math.min(1, st.leaveT / 0.6) : Math.max(0, 1 - st.enterT / 0.4);
      if (fade > 0) R(0, 0, W, H, `rgba(255,255,255,${fade})`);
    }

    return { open, update, draw, get player() { return p; }, get state() { return st; } };
  }

  window.PopoShiro = { create };
})();
