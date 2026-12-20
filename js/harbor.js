// ポポみなと (みなとの 中)
// ワールドマップの 1-5 の おくに ある みなと。ずっと クレイン軍に せんりょう されていたけど、
// ワールド 1 を クリアすると てきが にげて、中に 入れるように なる。
// 船長と 船員の ポポ、いろいろな 目と しょっかくの 数の うちゅうじんたちと お話しできる (近くで ↑ か A)。
// 左はしまで 歩くと マップに もどる。
// 使い方 (game.js から): const h = PopoHarbor.create({ ctx, W, H, A, Input, Snd })
//   h.open()            … みなとに 入る
//   h.update(dt, tap)   … マップに もどるときに true を返す
//   h.draw()
(() => {
  "use strict";

  const JP_FONT = '12px "DotGothic16", "Hiragino Kaku Gothic ProN", "Hiragino Sans", "Noto Sans JP", "Meiryo", "IPAGothic", sans-serif';
  const WORLD_W = 1040;  // みなとの 横はば
  const GROUND = 184;    // さん橋の 高さ
  const SEA_Y = 118;     // 水平線
  const GRAV = 900, JUMP = -300, SPEED = 90;
  const O = "#1a1030";

  // みなとの 人たち。kind: popo (ぼうしなど gear つき) / alien (目と しょっかくの 数)
  const NPCS = [
    { x: 130, range: 0, speed: 0, kind: "popo", pal: { 0: "#ffe06a", 2: "#d09a20" }, gear: "sailor", name: "みはりの せんいん",
      talk: ["ようこそ ポポみなとへ！", "ここは ずっと クレイン軍に\nとられて いたんだポ。", "ポポが ワールド1を すくって くれたから、\nてきは みんな にげて いったポ！"] },
    { x: 268, range: 22, speed: 22, kind: "popo", pal: { 0: "#9ae07a", 2: "#4a9a3a" }, gear: "bandana", name: "にもつはこびの せんいん",
      talk: ["よいしょ、よいしょ！\nにもつを はこぶポ〜。", "てきが いた ときは\nハコの 中に かくれてたポ…"] },
    { x: 482, range: 0, speed: 0, kind: "popo", pal: { 0: "#6a9af0", 2: "#2a4aa8" }, gear: "captain", name: "せんちょうポポ",
      talk: ["わしが この みなとの せんちょうじゃ！", "クレイン軍に みなとを とられて、\nずっと ふねを 出せなかったんじゃ。",
        "ポポの おかげで また 海に 出られる！\nほんとうに ありがとうな！", "さあ、 ポポまるで\nポポビーチへ 行くかね？"],
      choice: ["のる！", "まだ いい"] },
    { x: 560, range: 22, speed: 18, kind: "popo", pal: { 0: "#ffb070", 2: "#d0702a" }, gear: "sailor", name: "ロープの せんいん",
      talk: ["ロープの むすびかた、\nおしえて あげるポ！", "ここを こうして… こうして…", "…あれ？ からまったポ〜。"] },
    { x: 650, range: 26, speed: 16, kind: "alien", eyes: 2, ant: 1, square: true, col: "#7ae0a0", dark: "#3a9a68", light: "#c8ffe0", tip: "#ff8ac0", name: "うちゅうじん ピロロ",
      talk: ["ピロロ〜！ ボクら、とおい ほしから\nきたんだピロ。", "クレイン軍に つかまって、\nここで はたらかされてたピロ…", "ポポ、たすけてくれて\nありがとピロ！"] },
    { x: 748, range: 20, speed: 12, kind: "alien", eyes: 3, ant: 3, col: "#c08aff", dark: "#7a4ac8", light: "#ecd8ff", tip: "#7affd0", name: "うちゅうじん トリポン",
      talk: ["目が 3つ あるから、\nうしろ いがい ぜんぶ 見えるポン！", "…うしろは 見えないポン。"] },
    { x: 820, range: 0, speed: 0, hop: true, kind: "alien", eyes: 1, ant: 4, col: "#6ad0ff", dark: "#2a86c8", light: "#d0f4ff", tip: "#ffd23a", name: "うちゅうじん モノリン",
      talk: ["あっ！ ポポも 目が 1つ なのリン？", "おそろいだリン！\nでも しょっかくは 4本 だリン♪"] },
    { x: 890, range: 24, speed: 20, kind: "alien", eyes: 4, ant: 2, square: true, col: "#ffa860", dark: "#d0602a", light: "#ffe0b8", tip: "#8ad8ff", name: "うちゅうじん クワッチ",
      talk: ["目が 4つ あると、\nまばたきが いそがしいッチ！", "うちゅうせんが こわれて\nかえれないッチ…", "でも ポポランドの 海、\nきれいだから すきッチ！"] },
  ];

  // さわれるもの (↑ で しらべる)
  const ITEMS = [
    { kind: "crates", x: 208, lines: ["てきが のこした ハコだポ。\n中は… ポポベリーの ジャム！"], once: "もう からっぽだポ。", sfx: "coin" },
    { kind: "badflag", x: 330, lines: ["クレイン軍の はただポ。\nボロボロ…", "もう だれも いないポ！"] },
    { kind: "bell", x: 408, lines: ["カーン！ カーン！\nしゅっこうの 合図だポ！"], sfx: "bell", delay: 1.2 },
    { kind: "anchor", x: 612, lines: ["大きな いかりだポ！", "…おもくて もちあがらないポ。"], sfx: "bump" },
    { kind: "ufo", x: 704, lines: ["うちゅうじんの ふねだポ。", "けむりが 出てる…\nこわれてるポ。"] },
    { kind: "light", x: 968, lines: ["とうだいの スイッチを いれたポ！\nピカー！"], once: "とうだいが ピカピカ\n光ってるポ！", sfx: "appear" },
  ];

  function hash(a, b) {
    let h = (a * 374761393 + b * 668265263) | 0;
    h = (h ^ (h >>> 13)) * 1274126177;
    return ((h ^ (h >>> 16)) >>> 0) % 1000 / 1000;
  }

  function create(env) {
    const { ctx, W, H, A, Input, Snd } = env;
    const p = { x: 40, y: GROUND, vy: 0, face: 1, ground: true, walkT: 0 };
    const st = { t: 0, cam: 0, talk: null, leaveT: -1, enterT: 0, used: new Set(), light: false, bellT: -1 };
    const npcs = NPCS.map((n) => ({ ...n, cx: n.x, dir: 1, face: n.kind === "alien" ? -1 : 1 }));
    for (const n of npcs) if (n.kind === "alien") n.art = A.alienFrames(n);

    function open() {
      p.x = 40; p.y = GROUND; p.vy = 0; p.face = 1; p.ground = true;
      st.t = 0; st.talk = null; st.leaveT = -1; st.enterT = 0; st.bellT = -1;
      st.sail = null;
      Snd.playMusic("port");
    }

    function nearby() {
      let best = null, bd = 26;
      const pick = (d, max, o) => { if (d < max && d < bd) { bd = d; best = o; } };
      for (const n of npcs) pick(Math.abs(n.cx - p.x), 26, { kind: "npc", ref: n, x: n.cx });
      for (const it of ITEMS) pick(Math.abs(it.x - p.x), 18, { kind: "item", ref: it, x: it.x });
      return best;
    }

    function say(name, lines, x, who = null) {
      st.talk = { who, name, lines, i: 0, x, y: GROUND - 34 };
    }

    function startTalk(target) {
      if (target.kind === "item") {
        const it = target.ref;
        const again = it.once && st.used.has(it);
        st.used.add(it);
        Snd.play(again ? "select" : it.sfx || "select");
        if (it.kind === "light") st.light = true;
        if (it.kind === "bell") st.bellT = 0;
        say("ポポ", again ? [it.once] : it.lines, it.x);
        if (it.delay && !again) st.talk.delay = it.delay;
        return;
      }
      const who = target.ref;
      Snd.play("select");
      say(who.name, who.talk, target.x, who);
      if (who.choice) st.talk.choice = { opts: who.choice, i: 0 };
      who.face = p.x < target.x ? -1 : 1;
    }

    function update(dt, tap) {
      st.t += dt;
      st.enterT += dt;
      if (st.bellT >= 0) st.bellT += dt;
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
      if (st.sail) { // ふねが 出ていく
        st.sail.t += dt;
        return st.sail.t > 3.4 ? "sail" : false;
      }
      if (st.talk && st.talk.delay > 0) { st.talk.delay -= dt; return false; }
      // えらぶ ところ (船長の 「のる？」)。↑↓ で えらんで A で きめる
      const ch = st.talk && st.talk.choice && st.talk.i === st.talk.lines.length - 1 ? st.talk.choice : null;
      if (ch) {
        if (Input.pressed("up") || Input.pressed("down")) {
          ch.i = (ch.i + 1) % ch.opts.length;
          Snd.play("select");
        } else if (Input.pressed("jump") || Input.pressed("start") || tap) {
          const pick = ch.i;
          st.talk = null;
          if (pick === 0) { // ふねに のる
            st.sail = { t: 0, x: p.x };
            Snd.play("jump");
          } else Snd.play("select");
        } else if (Input.held("left") || Input.held("right")) {
          st.talk = null;
        }
        return false;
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
      // 右は とうだいで 行きどまり。左はしまで 行くと マップへ
      if (p.x > WORLD_W - 22) p.x = WORLD_W - 22;
      if (p.x < 6) {
        p.x = 6;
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

    function drawSky() {
      const bands = ["#7ac4f8", "#8acdfa", "#9ad6fc", "#acdffd", "#c0e8fe"];
      const bh = Math.ceil(SEA_Y / bands.length);
      bands.forEach((c, i) => R(0, i * bh, W, bh, c));
      // 雲
      for (let i = 0; i < 6; i++) {
        const x = ((i * 190 + st.t * 6 - st.cam * 0.2) % (W + 120) + W + 120) % (W + 120) - 60;
        const y = 18 + (i % 3) * 22;
        ell(x, y, 22, 7, "#ffffff"); ell(x - 12, y + 2, 12, 6, "#ffffff"); ell(x + 13, y + 1, 14, 6, "#ffffff");
        R(x - 20, y + 5, 40, 2, "#e4f2fc");
      }
      // とおくの 島 (クレインの こうじょう。けむりは もう 出ていない)
      const ix = Math.round(300 - st.cam * 0.12);
      ell(ix, SEA_Y, 46, 9, "#5a8ab8", Math.PI, 0);
      R(ix - 14, SEA_Y - 20, 24, 12, "#6a86a8"); R(ix - 10, SEA_Y - 28, 4, 8, "#6a86a8"); R(ix + 2, SEA_Y - 25, 4, 5, "#6a86a8");
      // 海
      R(0, SEA_Y, W, GROUND - SEA_Y, "#3a86d0");
      R(0, SEA_Y, W, 2, "#8ad0ff");
      for (let i = 0; i < 40; i++) {
        const y = SEA_Y + 6 + Math.floor(hash(i, 2) * (GROUND - SEA_Y - 8));
        const x = ((hash(i, 1) * 1400 - st.cam * (0.3 + (y - SEA_Y) / 140) + Math.sin(st.t + i) * 4) % W + W) % W;
        R(x, y, 6 + (i % 3) * 3, 1, i % 2 ? "#6ab0ec" : "#2a70b8");
      }
      // カモメ
      for (let i = 0; i < 3; i++) {
        const x = ((i * 260 + st.t * (18 + i * 5)) % (W + 80)) - 40, y = 40 + i * 14 + Math.sin(st.t * 2 + i) * 4;
        const up = Math.floor(st.t * 5 + i) % 2;
        R(x - 4, y + (up ? -1 : 0), 3, 1, O); R(x - 1, y + 1, 2, 1, O); R(x + 1, y + (up ? -1 : 0), 3, 1, O);
      }
    }

    // 大きな ふね (さん橋の うしろに とまっている)
    // ふねが 出ていく ときの ずれ (ポポが のってから うごきだす)
    function sailOff() {
      if (!st.sail) return 0;
      const t = Math.max(0, st.sail.t - 0.9);
      return Math.round(t * t * 46);
    }
    // ふねの 上の ポポ (わたり板を ぴょんと とんで のる)
    function sailPopo(x0, y) {
      const t = st.sail.t, deckX = x0 + 150, deckY = y - 4;
      let x = deckX, yy = deckY, frame = "idle";
      if (t < 0.6) {
        const u = t / 0.6;
        const sx = st.sail.x - st.cam;
        x = sx + (deckX - sx) * u; yy = GROUND + (deckY - GROUND) * u - Math.sin(u * Math.PI) * 30; frame = "jump";
      } else if (Math.floor(t * 3) % 2) frame = "jump";
      ctx.drawImage(A.popoFrame(frame), Math.round(x - 16), Math.round(yy - 32 - (frame === "jump" && t >= 0.6 ? 3 : 0)), 32, 32);
    }
    function ship() {
      const x0 = SX(372) + sailOff(), wv = Math.round(Math.sin(st.t * 1.5) * 1);
      if (x0 > W + 20 || x0 < -280) return;
      const y = 150 + wv;
      // マストと ほ
      for (const [mx, top, sw] of [[86, 34, 48], [170, 52, 40]]) {
        R(x0 + mx - 2, y - (150 - top), 5, 150 - top, O); R(x0 + mx - 1, y - (150 - top), 3, 150 - top, "#8a5428");
        for (const [sy, sh, k] of [[top + 10, 40, 1], [top + 56, 34, 0.85]]) {
          const w = Math.round(sw * k), sx = x0 + mx - w / 2, yy = y - 150 + sy;
          R(sx - 1, yy - 1, w + 2, sh + 2, O);
          R(sx, yy, w, sh, "#fff6e0");
          R(sx, yy, w, 3, "#e8dcc0");
          R(sx + w - 4, yy + 3, 4, sh - 3, "#e8dcc0");
          if (k === 1) { // ポポの マーク
            ell(sx + w / 2, yy + sh / 2, 9, 9, O); ell(sx + w / 2, yy + sh / 2, 8, 8, "#ff69b4");
            ell(sx + w / 2, yy + sh / 2, 4, 4, "#ffffff"); R(sx + w / 2, yy + sh / 2 - 1, 2, 3, O);
            R(sx + w / 2 - 6, yy + sh / 2 - 11, 2, 4, O); R(sx + w / 2 + 4, yy + sh / 2 - 11, 2, 4, O);
          }
        }
        const fw = Math.round(Math.sin(st.t * 6 + mx) * 1.5);
        R(x0 + mx + 2, y - (150 - top) - 1, 12, 7, O); R(x0 + mx + 3, y - (150 - top) + fw * 0, 10, 5, "#ff69b4");
      }
      // ふねの からだ
      ctx.fillStyle = O;
      ctx.beginPath(); ctx.moveTo(x0 - 4, y - 4); ctx.lineTo(x0 + 252, y - 4); ctx.lineTo(x0 + 236, y + 40); ctx.lineTo(x0 + 14, y + 40); ctx.fill();
      ctx.fillStyle = "#8a4a2a";
      ctx.beginPath(); ctx.moveTo(x0 - 1, y - 2); ctx.lineTo(x0 + 249, y - 2); ctx.lineTo(x0 + 234, y + 38); ctx.lineTo(x0 + 16, y + 38); ctx.fill();
      R(x0, y - 2, 249, 4, "#c86a3a");
      R(x0 + 4, y + 8, 242, 5, "#ffffff");
      R(x0 + 6, y + 13, 238, 3, "#e83a4a");
      for (let k = 0; k < 7; k++) { // まるい まど
        const wx = x0 + 28 + k * 32;
        ell(wx, y + 24, 5, 5, O); ell(wx, y + 24, 4, 4, "#ffd23a"); R(wx - 2, y + 22, 2, 1, "#ffffff");
      }
      // 船の 名前
      ctx.font = JP_FONT; ctx.textBaseline = "top"; ctx.textAlign = "left";
      ctx.fillStyle = "#ffffff"; ctx.fillText("ポポまる", x0 + 190, y - 1);
      // 手すり
      for (let k = 0; k < 25; k++) R(x0 + 2 + k * 10, y - 12, 2, 8, O);
      R(x0, y - 13, 252, 2, O);
      if (st.sail) { sailPopo(x0, y); return; }
      // わたり板 (ふね → さん橋)
      ctx.fillStyle = O;
      ctx.beginPath(); ctx.moveTo(x0 + 96, y - 2); ctx.lineTo(x0 + 124, y - 2); ctx.lineTo(x0 + 136, GROUND); ctx.lineTo(x0 + 108, GROUND); ctx.fill();
      ctx.fillStyle = "#c88a4a";
      ctx.beginPath(); ctx.moveTo(x0 + 98, y); ctx.lineTo(x0 + 122, y); ctx.lineTo(x0 + 133, GROUND); ctx.lineTo(x0 + 110, GROUND); ctx.fill();
    }

    function dock() {
      const first = Math.floor(st.cam / 24);
      for (let i = first; i < first + Math.ceil(W / 24) + 2; i++) {
        const x = i * 24 - Math.floor(st.cam);
        R(x, GROUND, 24, 10, "#c88a4a");
        R(x, GROUND, 24, 2, "#e8b070");
        R(x, GROUND, 1, 10, "#8a5428");
        R(x + 8, GROUND + 4, 1, 1, "#8a5428"); R(x + 17, GROUND + 7, 1, 1, "#8a5428");
      }
      R(0, GROUND + 10, W, 4, "#5a3418");
      R(0, GROUND + 14, W, H - GROUND - 14, "#2a70b8");
      for (let i = 0; i < 18; i++) {
        const x = ((i * 77 - st.cam * 1.0 + Math.sin(st.t * 2 + i) * 3) % W + W) % W;
        R(x, GROUND + 18 + (i % 4) * 5, 8, 1, "#5aa6e8");
      }
      // くい
      const f2 = Math.floor(st.cam / 64);
      for (let i = f2; i < f2 + Math.ceil(W / 64) + 2; i++) {
        const x = i * 64 + 20 - Math.floor(st.cam);
        R(x, GROUND + 14, 8, H - GROUND - 14, O); R(x + 1, GROUND + 14, 6, H - GROUND - 14, "#6a3a18"); R(x + 2, GROUND + 14, 1, H - GROUND - 14, "#8a5428");
      }
    }

    // そうこ (れんがの 倉庫)
    function warehouse() {
      const cx = SX(194);
      if (cx < -90 || cx > W + 90) return;
      const w = 104, h = 64, x = cx - w / 2, y = GROUND - h;
      R(x - 1, y - 1, w + 2, h + 1, O);
      R(x, y, w, h, "#c86a4a");
      for (let r = 0; r < h; r += 6) for (let c = (r / 6) % 2 ? 0 : 8; c < w; c += 16) R(x + c, y + r, 1, 6, "#a84a3a");
      for (let r = 6; r < h; r += 6) R(x, y + r, w, 1, "#a84a3a");
      // やね
      ctx.fillStyle = O; ctx.beginPath(); ctx.moveTo(x - 8, y + 2); ctx.lineTo(cx, y - 26); ctx.lineTo(x + w + 8, y + 2); ctx.fill();
      ctx.fillStyle = "#4a6a8a"; ctx.beginPath(); ctx.moveTo(x - 5, y); ctx.lineTo(cx, y - 23); ctx.lineTo(x + w + 5, y); ctx.fill();
      // とびら (あいている)
      R(cx - 18, GROUND - 40, 36, 40, O); R(cx - 16, GROUND - 38, 32, 38, "#2a1a20");
      R(cx - 30, GROUND - 40, 12, 40, O); R(cx - 29, GROUND - 39, 10, 39, "#8a5428");
      ctx.fillStyle = "#6a3a18"; ctx.beginPath(); ctx.moveTo(cx - 29, GROUND - 39); ctx.lineTo(cx - 19, GROUND); ctx.lineTo(cx - 19, GROUND - 3); ctx.lineTo(cx - 26, GROUND - 39); ctx.fill();
      // かんばん
      R(cx - 22, y + 4, 44, 14, O); R(cx - 21, y + 5, 42, 12, "#ffe8a8");
      ctx.font = JP_FONT; ctx.textBaseline = "top"; ctx.textAlign = "center";
      ctx.fillStyle = "#6a3a18"; ctx.fillText("そうこ", cx, y + 4);
      ctx.textAlign = "left";
    }

    function crate(x, y, s = 16) {
      R(x - 1, y - 1, s + 2, s + 2, O); R(x, y, s, s, "#c88a4a");
      R(x + 2, y + 2, s - 4, s - 4, "#a86a38"); R(x + 2, y + 2, s - 4, 1, "#e8b070");
      for (let k = 0; k < s - 4; k++) R(x + 2 + k, y + 2 + k, 2, 1, "#c88a4a");
    }

    // みなとの 入口の アーチ
    function arch() {
      const sx = SX(74);
      if (sx < -80) return;
      R(sx - 34, GROUND - 60, 5, 60, "#6a3a18"); R(sx + 29, GROUND - 60, 5, 60, "#6a3a18");
      R(sx - 41, GROUND - 76, 82, 20, O); R(sx - 40, GROUND - 75, 80, 18, "#6ad0ff");
      ctx.font = JP_FONT; ctx.textBaseline = "top"; ctx.textAlign = "center";
      ctx.fillStyle = "#1a3a8a"; ctx.fillText("ポポみなと", sx, GROUND - 73);
      ctx.textAlign = "left";
      // うきわの かざり
      for (const d of [-40, 40]) { ell(sx + d, GROUND - 66, 6, 6, O); ell(sx + d, GROUND - 66, 5, 5, "#ff5a5a"); ell(sx + d, GROUND - 66, 2, 2, O); R(sx + d - 5, GROUND - 67, 2, 2, "#ffffff"); R(sx + d + 3, GROUND - 67, 2, 2, "#ffffff"); }
      // ← マップ
      const kx = SX(22);
      R(kx - 2, GROUND - 26, 4, 26, "#6a3a18");
      R(kx - 25, GROUND - 41, 50, 18, O); R(kx - 24, GROUND - 40, 48, 16, "#c88a4a");
      ctx.font = JP_FONT; ctx.textAlign = "center"; ctx.fillStyle = O; ctx.fillText("← マップ", kx, GROUND - 39); ctx.textAlign = "left";
    }

    // ボロボロの てきの はた (たおれかけ)
    function badFlag(cx) {
      ctx.save();
      ctx.translate(cx, GROUND);
      ctx.rotate(0.35);
      R(-2, -56, 4, 56, O); R(-1, -55, 2, 55, "#6a6a7a");
      const fl = Math.round(Math.sin(st.t * 3) * 1);
      R(2, -54 + fl, 26, 18, O); R(3, -53 + fl, 24, 16, "#3a3440");
      // ドクロ
      R(10, -50 + fl, 8, 6, "#e8e8f0"); R(11, -44 + fl, 6, 2, "#e8e8f0"); R(11, -48 + fl, 2, 2, O); R(15, -48 + fl, 2, 2, O);
      // やぶれ
      R(22, -40 + fl, 6, 4, "#7ac4f8"); R(25, -37 + fl, 3, 3, "#7ac4f8");
      ctx.restore();
      // 地面に たおれた 石
      R(cx - 8, GROUND - 4, 14, 4, O); R(cx - 7, GROUND - 3, 12, 3, "#8a8a96");
    }

    function bellPost(cx) {
      R(cx - 2, GROUND - 40, 4, 40, O); R(cx - 1, GROUND - 40, 2, 40, "#8a5428");
      R(cx - 12, GROUND - 42, 24, 4, O); R(cx - 11, GROUND - 41, 22, 2, "#8a5428");
      const sw = st.bellT >= 0 && st.bellT < 1.4 ? Math.sin(st.bellT * 14) * 0.5 * (1 - st.bellT / 1.4) : 0;
      ctx.save(); ctx.translate(cx + 8, GROUND - 38); ctx.rotate(sw);
      ctx.fillStyle = O; ctx.beginPath(); ctx.moveTo(-5, 0); ctx.lineTo(5, 0); ctx.lineTo(7, 11); ctx.lineTo(-7, 11); ctx.fill();
      ctx.fillStyle = "#ffd23a"; ctx.beginPath(); ctx.moveTo(-4, 1); ctx.lineTo(4, 1); ctx.lineTo(6, 10); ctx.lineTo(-6, 10); ctx.fill();
      R(-3, 2, 1, 7, "#fff6a0"); R(-1, 11, 3, 2, O);
      ctx.restore();
    }

    function anchor(cx) {
      const y = GROUND;
      R(cx - 2, y - 34, 5, 30, O); R(cx - 1, y - 33, 3, 28, "#8a8aa0");
      ell(cx, y - 37, 5, 5, O); ell(cx, y - 37, 3, 3, "#c8d0e0");
      R(cx - 10, y - 28, 21, 4, O); R(cx - 9, y - 27, 19, 2, "#8a8aa0");
      ctx.strokeStyle = O; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(cx, y - 16, 12, 0.2, Math.PI - 0.2); ctx.stroke();
      ctx.strokeStyle = "#8a8aa0"; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(cx, y - 16, 12, 0.2, Math.PI - 0.2); ctx.stroke();
      R(cx - 15, y - 15, 5, 5, O); R(cx + 11, y - 15, 5, 5, O);
      // ロープの まき
      ell(cx + 20, y - 3, 9, 4, O); ell(cx + 20, y - 3, 8, 3, "#e8c890"); ell(cx + 20, y - 3, 4, 1.5, "#c8a060");
    }

    // うちゅうじんの まるい ふね (こわれて けむりが 出ている)
    function alienShip(cx) {
      const y = GROUND - 14;
      R(cx - 16, y + 4, 3, 10, O); R(cx + 13, y + 4, 3, 10, O); R(cx - 19, GROUND - 2, 8, 2, O); R(cx + 11, GROUND - 2, 8, 2, O);
      ell(cx, y - 8, 11, 10, O, Math.PI, 0); ell(cx, y - 8, 10, 9, "#a8f0e0", Math.PI, 0);
      R(cx - 6, y - 15, 3, 3, "#ffffff");
      ell(cx, y, 28, 8, O); ell(cx, y, 27, 7, "#c8c8d8"); ell(cx, y - 2, 26, 4, "#e4e4f0");
      for (let k = 0; k < 6; k++) R(cx - 20 + k * 8, y + 1, 3, 2, (Math.floor(st.t * 2) + k) % 3 === 0 ? "#ff5a5a" : "#6a6a7a");
      R(cx + 10, y - 4, 7, 2, O); // ひび
      for (let k = 0; k < 4; k++) {
        const q = (st.t * 0.5 + k / 4) % 1;
        ctx.globalAlpha = 0.6 * (1 - q);
        ell(cx + 14 + q * 8, y - 10 - q * 26, 2 + q * 5, 2 + q * 5, "#8a8a96");
      }
      ctx.globalAlpha = 1;
    }

    function lighthouse(cx) {
      const top = 40;
      if (st.light) { // ぐるぐる まわる 光
        const a = st.t * 1.6, len = 260;
        ctx.fillStyle = "rgba(255,246,160,0.35)";
        for (const s of [1, -1]) {
          const k = Math.cos(a) * s;
          ctx.beginPath(); ctx.moveTo(cx, top + 8); ctx.lineTo(cx + k * len, top - 6); ctx.lineTo(cx + k * len, top + 22); ctx.fill();
        }
      }
      ctx.fillStyle = O; ctx.beginPath(); ctx.moveTo(cx - 13, top + 14); ctx.lineTo(cx + 13, top + 14); ctx.lineTo(cx + 19, GROUND); ctx.lineTo(cx - 19, GROUND); ctx.fill();
      for (let k = 0; k < 6; k++) {
        const y0 = top + 15 + k * ((GROUND - top - 15) / 6), y1 = y0 + (GROUND - top - 15) / 6;
        const w0 = 12 + (y0 - top - 14) * 6 / (GROUND - top - 14), w1 = 12 + (y1 - top - 14) * 6 / (GROUND - top - 14);
        ctx.fillStyle = k % 2 ? "#e83a4a" : "#ffffff";
        ctx.beginPath(); ctx.moveTo(cx - w0, y0); ctx.lineTo(cx + w0, y0); ctx.lineTo(cx + w1, y1); ctx.lineTo(cx - w1, y1); ctx.fill();
      }
      R(cx - 5, GROUND - 20, 10, 20, O); R(cx - 4, GROUND - 19, 8, 19, "#6a3a18");
      R(cx - 16, top + 10, 32, 5, O); R(cx - 15, top + 11, 30, 3, "#3a3a4a");
      R(cx - 9, top - 4, 18, 15, O); R(cx - 8, top - 3, 16, 13, st.light ? "#fff6a0" : "#8ab0c8");
      if (st.light) R(cx - 4, top + 1, 8, 5, "#ffffff");
      ctx.fillStyle = O; ctx.beginPath(); ctx.moveTo(cx - 12, top - 3); ctx.lineTo(cx, top - 14); ctx.lineTo(cx + 12, top - 3); ctx.fill();
      ctx.fillStyle = "#e83a4a"; ctx.beginPath(); ctx.moveTo(cx - 9, top - 4); ctx.lineTo(cx, top - 12); ctx.lineTo(cx + 9, top - 4); ctx.fill();
    }

    function bollard(cx) {
      R(cx - 5, GROUND - 10, 10, 10, O); R(cx - 4, GROUND - 9, 8, 9, "#4a4a5a"); R(cx - 6, GROUND - 12, 12, 4, O); R(cx - 5, GROUND - 11, 10, 2, "#6a6a7a");
    }

    function scenery() {
      arch();
      warehouse();
      if (seen(208)) { const x = SX(208); crate(x - 20, GROUND - 16); crate(x - 3, GROUND - 16); crate(x - 12, GROUND - 32); crate(x + 14, GROUND - 12, 12); }
      if (seen(330)) badFlag(SX(330));
      if (seen(370)) bollard(SX(368));
      if (seen(630)) bollard(SX(632));
      if (seen(408)) bellPost(SX(408));
      if (seen(612)) anchor(SX(612));
      if (seen(704)) alienShip(SX(704));
      if (seen(968, 300)) lighthouse(SX(968));
      // ロープ (ふね ↔ くい)
      ctx.strokeStyle = "#e8c890"; ctx.lineWidth = 1;
      for (const [a, b] of [[368, 380], [632, 618]]) {
        if (!seen(a) || st.sail) continue;
        ctx.beginPath(); ctx.moveTo(SX(a), GROUND - 10); ctx.quadraticCurveTo((SX(a) + SX(b)) / 2, GROUND - 6, SX(b), 152); ctx.stroke();
      }
    }

    function popoGuy(n, sx, moving, hop) {
      const name = moving ? (n.face > 0 ? "walk_right" : "walk_left") + (Math.floor(st.t * 6) % 2 ? 1 : 2) : "idle";
      const x = Math.round(sx - 16), y = Math.round(GROUND - 32 - hop);
      ctx.drawImage(A.popoFrame(name, "h" + n.name + name, n.pal), x, y, 32, 32);
      if (n.gear) A.popoGear(ctx, n.gear, x, y);
    }

    function drawNpc(n) {
      const sx = n.cx - st.cam;
      if (sx < -40 || sx > W + 40) return;
      const talking = st.talk && st.talk.who === n;
      const moving = !talking && n.range > 0;
      if (n.kind === "alien") {
        const hop = n.hop && !talking ? Math.abs(Math.sin(st.t * 5)) * 6 : Math.abs(Math.sin(st.t * 3 + n.x)) * 1.5;
        const f = n.art[moving ? 1 + (Math.floor(st.t * 6) % 2) : 0];
        ctx.drawImage(n.face > 0 ? f.r : f.l, Math.round(sx - 16), Math.round(GROUND - 32 - hop));
        return;
      }
      popoGuy(n, sx, moving, 0);
    }

    function bubble(t) {
      const ch = t.choice && t.i === t.lines.length - 1 ? t.choice : null;
      const text = t.lines[t.i].split("\n");
      const lines = ch ? text.concat(ch.opts.map((o, k) => (k === ch.i ? "▶ " : "　 ") + o)) : text;
      ctx.font = JP_FONT;
      const w = Math.max(ctx.measureText(t.name).width, ...lines.map((l) => ctx.measureText(l).width)) + 16;
      const h = lines.length * 15 + 22;
      let bx = Math.round(t.x - st.cam - w / 2);
      bx = Math.max(4, Math.min(W - w - 4, bx));
      const by = Math.max(22, Math.round(t.y - h - 30));
      R(bx - 1, by - 1, w + 2, h + 2, O);
      R(bx, by, w, h, "#ffffff");
      const tx = Math.max(bx + 6, Math.min(bx + w - 10, Math.round(t.x - st.cam)));
      R(tx - 1, by + h, 8, 2, O); R(tx, by + h + 2, 5, 2, O); R(tx + 1, by + h + 4, 2, 2, O);
      R(tx, by + h, 6, 1, "#ffffff"); R(tx + 1, by + h + 1, 4, 2, "#ffffff"); R(tx + 2, by + h + 3, 1, 1, "#ffffff");
      ctx.textBaseline = "top"; ctx.textAlign = "left";
      ctx.fillStyle = t.who && t.who.kind === "alien" ? "#3a8a6a" : "#c84a88";
      ctx.fillText(t.name, bx + 8, by + 4);
      ctx.fillStyle = O;
      lines.forEach((l, i) => {
        const k = i - text.length;
        ctx.fillStyle = k < 0 ? O : k === ch.i ? "#c84a88" : "#8a80a0";
        ctx.fillText(l, bx + 8, by + 19 + i * 15);
      });
      if (Math.floor(st.t * 3) % 2 === 0) { R(bx + w - 9, by + h - 6, 5, 2, "#c84a88"); R(bx + w - 8, by + h - 4, 3, 2, "#c84a88"); }
    }

    function drawPlayer() {
      if (st.sail) return;
      const moving = !st.talk && (Input.held("left") || Input.held("right")) && p.ground;
      let frame = "idle";
      if (!p.ground) frame = "jump";
      else if (moving) frame = (p.face > 0 ? "walk_right" : "walk_left") + (Math.floor(p.walkT * 8) % 2 ? 1 : 2);
      ctx.drawImage(A.popoFrame(frame, "normal", null, !p.ground && p.face < 0), Math.round(p.x - st.cam - 16), Math.round(p.y - 32), 32, 32);
    }

    function draw() {
      drawSky();
      ship();
      dock();
      scenery();
      for (const n of npcs) drawNpc(n);
      drawPlayer();
      // 話せる相手の上に「！」
      if (!st.talk && p.ground) {
        const n = nearby();
        if (n) {
          const x = SX(n.x), by = Math.round(GROUND - 46 - Math.abs(Math.sin(st.t * 5)) * 3);
          R(x - 3, by - 11, 7, 15, O); R(x - 2, by - 10, 5, 8, "#ffd23a"); R(x - 2, by, 5, 3, "#ffd23a");
        }
      }
      if (st.talk && !(st.talk.delay > 0)) bubble(st.talk);
      R(0, 0, W, 18, "rgba(26,16,48,0.85)");
      ctx.font = JP_FONT; ctx.textBaseline = "top"; ctx.textAlign = "left";
      ctx.fillStyle = "#ffffff"; ctx.fillText("ポポみなと", 8, 3);
      ctx.fillStyle = "#ffd23a"; ctx.textAlign = "right"; ctx.fillText("↑ か A で おはなし", W - 8, 3); ctx.textAlign = "left";
      if (st.sail && st.sail.t > 1.0) {
        ctx.font = JP_FONT; ctx.textAlign = "center"; ctx.textBaseline = "top";
        ctx.fillStyle = O; for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) ctx.fillText("しゅっこう！ ポポビーチへ", W / 2 + dx, 40 + dy);
        ctx.fillStyle = "#ffd23a"; ctx.fillText("しゅっこう！ ポポビーチへ", W / 2, 40);
        ctx.textAlign = "left";
      }
      const fade = st.sail ? Math.max(0, (st.sail.t - 2.4) / 1.0) : st.leaveT >= 0 ? Math.min(1, st.leaveT / 0.6) : Math.max(0, 1 - st.enterT / 0.4);
      if (fade > 0) R(0, 0, W, H, `rgba(255,255,255,${fade})`);
    }

    return { open, update, draw, GROUND, WORLD_W, get player() { return p; }, get state() { return st; } };
  }

  window.PopoHarbor = { create };
})();
