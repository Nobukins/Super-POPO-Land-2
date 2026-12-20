// ポポむら (村の中)
// ワールドマップの「ポポむら」に入ると、横から見た村の中を歩ける。
// ポポの形の家がならんでいて、村のポポたちと お話しできる (近くで ↑ か A)。
// 家のドアの前で ↑ を押すと、家の人が出てきて お話しする。
// 左はしか右はしまで歩くと、マップにもどる。
// 使い方 (game.js から): const v = PopoVillage.create({ ctx, W, H, A, Input, Snd, berry, bg, tiles })
//   v.open()            … 村に入る
//   v.update(dt, tap)   … マップにもどるときに true を返す
//   v.draw()
(() => {
  "use strict";

  const JP_FONT = '12px "DotGothic16", "Hiragino Kaku Gothic ProN", "Hiragino Sans", "Noto Sans JP", "Meiryo", "IPAGothic", sans-serif';
  const WORLD_W = 960;   // 村の横はば (画面 2 枚半)
  const GROUND = 184;    // 地面の高さ
  const GRAV = 900, JUMP = -300, SPEED = 90;

  const BLUE = { 0: "#7ac8ff", 2: "#3a7ac8" };
  const YELLOW = { 0: "#ffe06a", 2: "#d09a20" };
  const GREEN = { 0: "#9ae07a", 2: "#4a9a3a" };
  const ELDER = { 0: "#d0b8e8", 2: "#8a6ab8" };

  // 家 (x はまん中, 色, 住んでいる人)
  const HOUSES = [
    { x: 150, col: "#7ac8ff", dark: "#3a7ac8", who: { pal: BLUE, name: "おかあさんポポ",
      talk: ["あら、ぼうけんに 行くの？", "おなかが すいたら\nポポベリーを 食べるのよ。"] },
      room: { wall: "#d4ecff", wall2: "#a8cef0", rx: 250, items: [
        { kind: "pie", x: 180, lines: ["ポポベリーの パイ！\nひときれ もらったポ。 おいしい〜！"], once: "あとで みんなで 食べるポ。" },
        { kind: "stove", x: 310, lines: ["ぐつぐつ…\nポポベリーの スープだポ。"] },
      ] } },
    { x: 400, col: "#9a9aaa", dark: "#5a5a6a", sign: "hammer", who: { pal: YELLOW, name: "かじやポポ",
      talk: ["トンテンカン！", "クレインの ロボは かたいけど、\nふんづければ たおせるポ！"] },
      room: { wall: "#3a3640", wall2: "#2a2630", rx: 232, hammer: true, dark: true, items: [
        { kind: "anvil", x: 186, lines: ["カーン！\n…手が しびれたポ〜。"], sfx: "bump" },
        { kind: "forge", x: 300, lines: ["あつい！\nかまどの 火が ごうごう もえてるポ。"] },
      ] } },
    { x: 610, col: "#a8e070", dark: "#5a9a3a", who: { pal: GREEN, name: "ねぼすけポポ",
      talk: ["むにゃ… あと 5 分…", "…ぐう。"] },
      room: { wall: "#e4f8c8", wall2: "#bce494", rx: 236, sleep: true, items: [
        { kind: "clock", x: 312, lines: ["チクタク チクタク…\nもう お昼だポ。"] },
        { kind: "plant", x: 160, lines: ["おはなに 水を あげたポ。"] },
      ] } },
    { x: 800, col: "#7ac8ff", dark: "#3a7ac8", who: { pal: BLUE, name: "おじいちゃんポポ",
      talk: ["ゴホン。 1-1 の どこかに\nニセブロックが かくれておる。", "あやしい レンガは\n下から たたくのじゃ！"] },
      room: { wall: "#d8e4f8", wall2: "#a8bce0", rx: 236, beard: true, items: [
        { kind: "books", x: 312, lines: ["『ポポランドの れきし』…\n紙芝居の 本が ならんでるポ。", "どの 紙芝居を 読むポ？"],
          choice: ["ポポランドI", "ポポランドII", "やめる"] },
        { kind: "photo", x: 160, lines: ["わかいころの\nおじいちゃんの しゃしんだポ。"] },
      ] } },
  ];

  // 村の ポポたち (外を歩いている)
  const NPCS = [
    { x: 70, range: 20, speed: 14, pal: BLUE, guard: true, name: "門番ポポ",
      talk: ["ようこそ ポポむらへ！", "右へ行くと 村の おくだポ。\nはしまで行くと マップに もどれるポ。"] },
    { x: 270, range: 40, speed: 30, pal: YELLOW, hop: true, name: "ちびポポ",
      talk: ["ねえねえ！ 海の むこうの\nこうじょう、見た？", "ないしょ だよ…\nみずうみの 橋の上で ↓ を おすと\nいいこと あるかもポ！"] },
    { x: 335, range: 16, speed: 12, tako: true, name: "タコちゃん",
      talk: ["あっ、ポポ！ ♡", "ぼうけん、 がんばってね！\nわたし ここで まってるから。", "かえってきたら いっしょに\nポポベリーの パイ 食べようね♡"] },
    { x: 500, range: 0, speed: 0, pal: ELDER, elder: true, name: "長老ポポ",
      talk: ["よく来たのう、ポポよ。", "クレインの 子分の ドクロボムが\nグミキングの 王かんを ぬすんだのじゃ。",
        "グミたちが あばれておるのは\nそのせいじゃ。 たのんだぞ！"] },
    { x: 700, range: 30, speed: 20, piyo: true, name: "トサカピヨ",
      talk: ["タマゴ… ぜったい\n取り返してピヨ〜！", "ポポなら できるピヨ！"] },
  ];

  // ツツジのしげみ (x)。ポポベリーがなっている
  const BUSHES = [230, 690, 880];

  // 木 (x, 大きさ, しゅるい)。round = まるい木、bloom = 花の木、pine = とがった木、fruit = 実のなる木
  const TREES = [
    [268, 1.2, "bloom"], [325, 0.8, "pine"], [560, 1.1, "fruit"],
    [745, 1.1, "bloom"], [848, 0.9, "pine"], [895, 1.0, "round"],
  ];

  // 村の まん中の ひろば: 井戸と 鐘 (↑ で さわれる)
  const PLAZA = [
    { kind: "well", x: 462, lines: ["井戸を のぞいてみた。\n「ポポ〜…」 「ポポ〜…」\nこだまが かえってきたポ！"], sfx: "select" },
    { kind: "bell", x: 532, lines: ["カーン！ カーン！\n村じゅうに 鐘の音が ひびいたポ！"], sfx: "bell", delay: 1.3 },
  ];

  function hash(a, b) {
    let h = (a * 374761393 + b * 668265263) | 0;
    h = (h ^ (h >>> 13)) * 1274126177;
    return ((h ^ (h >>> 16)) >>> 0) % 1000 / 1000;
  }

  function create(env) {
    const { ctx, W, H, A, Input, Snd, berry, bg, tiles } = env;
    const p = { x: 40, y: GROUND, vy: 0, face: 1, ground: true, walkT: 0 };
    const st = { t: 0, cam: 0, talk: null, leaveT: -1, enterT: 0, out: null, room: null, door: null, used: new Set() };
    const DOOR_X = 44; // 家の中の ドアの位置
    const npcs = NPCS.map((n) => ({ ...n, cx: n.x, dir: 1 }));
    const eaten = new Set();

    function open() {
      p.x = 56; p.y = GROUND; p.vy = 0; p.face = 1; p.ground = true;
      st.t = 0; st.talk = null; st.leaveT = -1; st.enterT = 0; st.out = null; st.room = null; st.door = null; st.used.clear();
      eaten.clear();
      Snd.playMusic("village");
    }

    // 家の中の人 (お話し用に npc と同じ形にする)
    function resident(h) {
      if (!h.res) h.res = { ...h.who, cx: h.room.rx, face: -1, range: 0 };
      return h.res;
    }

    // いちばん近くの お話しできる相手 / 入れるドア / さわれるもの
    function nearby() {
      let best = null, bd = 26;
      const pick = (d, max, o) => { if (d < max && d < bd) { bd = d; best = o; } };
      if (st.room) {
        const h = st.room;
        pick(Math.abs(DOOR_X - p.x), 14, { kind: "exit", x: DOOR_X });
        pick(Math.abs(h.room.rx - p.x), 26, { kind: "npc", ref: resident(h), x: h.room.rx });
        for (const it of h.room.items) pick(Math.abs(it.x - p.x), 20, { kind: "item", ref: it, x: it.x });
        return best;
      }
      for (const n of npcs) pick(Math.abs(n.cx - p.x), 26, { kind: "npc", ref: n, x: n.cx });
      for (const h of HOUSES) pick(Math.abs(h.x - p.x), 14, { kind: "house", ref: h, x: h.x });
      for (const it of PLAZA) pick(Math.abs(it.x - p.x), 16, { kind: "item", ref: it, x: it.x });
      for (const b of BUSHES) if (!eaten.has(b)) pick(Math.abs(b - p.x), 18, { kind: "bush", ref: b, x: b });
      return best;
    }

    function say(name, lines, x, who = null) {
      st.talk = { who, name, lines, i: 0, x, y: GROUND - 34 };
    }

    function startTalk(target) {
      if (target.kind === "bush") {
        eaten.add(target.ref);
        Snd.play("coin");
        say("ポポ", ["ポポベリーを 食べた！\nあまくて おいしいポ〜！"], p.x);
        return;
      }
      if (target.kind === "house" || target.kind === "exit") {
        // ドアを開けて 中へ / 外へ (くらくなって 切りかわる)
        st.door = { t: 0, to: target.kind === "house" ? target.ref : null };
        Snd.play("bump");
        return;
      }
      if (target.kind === "item") {
        const it = target.ref;
        const again = it.once && st.used.has(it);
        st.used.add(it);
        Snd.play(again ? "select" : it.sfx || (it.once ? "coin" : "select"));
        if (it.kind === "anvil") st.sparkT = 0;
        if (it.kind === "bell") st.bellT = 0;
        say("ポポ", again ? [it.once] : it.lines, it.x);
        if (it.choice) st.talk.choice = { opts: it.choice, i: 0 };
        if (it.bubbleDx) st.talk.bx = it.x + it.bubbleDx;
        if (it.delay) st.talk.delay = it.delay; // 鐘が ゆれるのを 見てから お話し
        return;
      }
      const who = target.ref;
      Snd.play("select");
      say(who.name, who.talk, target.x, who);
      if (!who.sleep) who.face = p.x < target.x ? -1 : 1;
    }

    function update(dt, tap) {
      st.t += dt;
      st.enterT += dt;
      if (st.leaveT >= 0) {
        st.leaveT += dt;
        return st.leaveT > 0.6;
      }
      if (st.out) st.out.t += dt;
      if (st.sparkT !== undefined) st.sparkT += dt;
      if (st.bellT !== undefined) st.bellT += dt;
      if (st.door) {
        st.door.t += dt;
        if (st.door.t >= 0.25 && !st.door.swapped) {
          st.door.swapped = true;
          if (st.door.to) { // 中へ
            st.outsideX = p.x;
            st.room = st.door.to;
            p.x = DOOR_X + 18; p.face = 1;
          } else { // 外へ
            p.x = st.room.x; p.face = 1;
            st.room = null;
          }
          p.y = GROUND; p.vy = 0; p.ground = true;
          st.cam = st.room ? 0 : Math.max(0, Math.min(WORLD_W - W, p.x - W / 2));
        }
        if (st.door.t >= 0.5) st.door = null;
        return false;
      }

      // 村のポポたちが うろうろ歩く (お話し中の人は止まる)
      for (const n of npcs) {
        if (st.talk && st.talk.who === n) continue;
        if (!n.range) continue;
        n.cx += n.dir * n.speed * dt;
        if (n.cx > n.x + n.range) { n.cx = n.x + n.range; n.dir = -1; }
        if (n.cx < n.x - n.range) { n.cx = n.x - n.range; n.dir = 1; }
        n.face = n.dir;
      }

      // お話し中: ボタンで次へ。歩くと おしまい
      if (st.talk && st.talk.delay > 0) { st.talk.delay -= dt; return false; }
      // えらぶ ところ (本だなの 紙芝居)。↑↓ で えらんで A で きめる
      const ch = st.talk && st.talk.choice && st.talk.i === st.talk.lines.length - 1 ? st.talk.choice : null;
      if (ch) {
        if (Input.pressed("up") || Input.pressed("down")) {
          ch.i = (ch.i + (Input.pressed("up") ? ch.opts.length - 1 : 1)) % ch.opts.length;
          Snd.play("select");
        } else if (Input.pressed("jump") || Input.pressed("start") || tap) {
          const pick = ch.i;
          st.talk = null;
          if (pick < 2) { Snd.play("appear"); return { book: pick + 1 }; }
        } else if (Input.held("left") || Input.held("right")) {
          st.talk = null;
        }
        return false;
      }
      if (st.talk) {
        if (Input.pressed("jump") || Input.pressed("up") || Input.pressed("start") || tap) {
          st.talk.i++;
          if (st.talk.i >= st.talk.lines.length) { st.talk = null; st.out = null; }
          else Snd.play("select");
        } else if (Input.held("left") || Input.held("right")) {
          st.talk = null; st.out = null;
        }
        if (st.talk) return false;
      }

      // ポポを動かす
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

      if (st.room) { // 家の中: かべで止まる
        p.x = Math.max(24, Math.min(W - 24, p.x));
        st.cam = 0;
        return false;
      }
      // はしまで行くとマップへ
      if (p.x < 6 || p.x > WORLD_W - 6) {
        p.x = Math.max(6, Math.min(WORLD_W - 6, p.x));
        if (st.enterT > 0.5) { st.leaveT = 0; Snd.stopMusic(); }
      }
      st.cam = Math.max(0, Math.min(WORLD_W - W, p.x - W / 2));
      return false;
    }

    // ---------------------------------------------------------------- 絵
    function drawBg() {
      const bandH = Math.ceil(H / bg.bands.length);
      bg.bands.forEach((c, i) => { ctx.fillStyle = c; ctx.fillRect(0, i * bandH, W, bandH); });
      for (const layer of bg.layers) {
        const off = Math.floor(st.cam * layer.par) % layer.c.width;
        for (let x = -off; x < W; x += layer.c.width) ctx.drawImage(layer.c, x, layer.y);
      }
    }

    // かじやの 看板: 鉄の うでから ぶらさがった 木の板に、灰色の かなづち
    function hammerSign(x, y) {
      const sway = Math.sin(st.t * 1.6) * 1.2;
      // x は 家の かべ。うでは 左へ のびる
      box(x - 26, y, 26, 3, "#3a3a4a");           // 鉄の うで
      ctx.fillStyle = "#3a3a4a"; ctx.fillRect(x - 3, y, 3, 12);
      ctx.fillStyle = "#1a1030";
      ctx.fillRect(x - 22, y + 3, 1, 6); ctx.fillRect(x - 10, y + 3, 1, 6); // くさり
      const bx = Math.round(x - 29 + sway), by = y + 9;
      box(bx, by, 26, 20, "#a86a38");
      ctx.fillStyle = "#c88a4a"; ctx.fillRect(bx, by, 26, 2);
      ctx.fillStyle = "#8a5428"; ctx.fillRect(bx, by + 10, 26, 1);
      // かなづち (灰色)
      ctx.save();
      ctx.translate(bx + 13, by + 10);
      ctx.rotate(-0.6);
      ctx.fillStyle = "#1a1030"; ctx.fillRect(-2, -3, 3, 13); ctx.fillRect(-8, -9, 15, 8);
      ctx.fillStyle = "#5a5a6a"; ctx.fillRect(-1, -2, 1, 11);
      ctx.fillStyle = "#9a9aaa"; ctx.fillRect(-7, -8, 13, 6);
      ctx.fillStyle = "#c8c8d8"; ctx.fillRect(-7, -8, 13, 1);
      ctx.fillStyle = "#6a6a7a"; ctx.fillRect(-7, -3, 13, 1);
      ctx.restore();
    }

    // ポポの形の家 (大きいの)。まるい屋根、アンテナ 2 本、丸い まど。色は 住んでいるポポに 合わせる
    function house(h, sx) {
      const cx = Math.round(sx), base = GROUND;
      const rx = 34, ry = 46;
      // アンテナ
      ctx.fillStyle = "#1a1030";
      ctx.fillRect(cx - 14, base - ry - 16, 3, 18);
      ctx.fillRect(cx + 11, base - ry - 16, 3, 18);
      ctx.fillStyle = "#9a5ac8";
      ctx.beginPath(); ctx.arc(cx - 12.5, base - ry - 18, 5, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(cx + 12.5, base - ry - 18, 5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#c89ae8";
      ctx.fillRect(cx - 15, base - ry - 21, 2, 2); ctx.fillRect(cx + 10, base - ry - 21, 2, 2);
      // 屋根 (からだ)
      ctx.fillStyle = "#1a1030";
      ctx.beginPath(); ctx.ellipse(cx, base, rx + 2, ry + 2, 0, Math.PI, 0); ctx.fill();
      ctx.fillStyle = h.col;
      ctx.beginPath(); ctx.ellipse(cx, base, rx, ry, 0, Math.PI, 0); ctx.fill();
      ctx.fillStyle = h.dark;
      ctx.beginPath(); ctx.ellipse(cx, base, rx, ry, 0, Math.PI, Math.PI * 1.15); ctx.lineTo(cx, base); ctx.fill();
      ctx.fillStyle = "rgba(255,255,255,0.45)";
      ctx.fillRect(cx - 22, base - 36, 4, 8); ctx.fillRect(cx - 18, base - 40, 4, 3);
      // 丸い まど (木のわくに 十字の さん、ガラスが 光る)
      const wy = base - 30;
      ctx.fillStyle = "#1a1030";
      ctx.beginPath(); ctx.arc(cx, wy, 13, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#a86a38";
      ctx.beginPath(); ctx.arc(cx, wy, 12, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#1a1030";
      ctx.beginPath(); ctx.arc(cx, wy, 9, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#8ad0ff";
      ctx.beginPath(); ctx.arc(cx, wy, 8, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#ffe8a0"; // 中の あかり
      ctx.fillRect(cx - 7, wy + 1, 14, 6);
      ctx.fillStyle = "#ffffff"; // ガラスの 光
      ctx.fillRect(cx - 6, wy - 6, 3, 1); ctx.fillRect(cx - 6, wy - 5, 1, 3);
      ctx.fillStyle = "#a86a38"; // 十字の さん
      ctx.fillRect(cx - 1, wy - 8, 2, 16); ctx.fillRect(cx - 8, wy - 1, 16, 2);
      ctx.fillStyle = "#c88a4a"; ctx.fillRect(cx - 10, wy - 10, 3, 2); // わくの 光
      // ドア
      const opened = (st.out && st.out.house === h) || (st.door && st.door.to === h);
      ctx.fillStyle = "#1a1030";
      ctx.beginPath(); ctx.ellipse(cx, base, 9, 15, 0, Math.PI, 0); ctx.fill();
      ctx.fillStyle = opened ? "#2a1a10" : "#8a5428";
      ctx.beginPath(); ctx.ellipse(cx, base, 7, 13, 0, Math.PI, 0); ctx.fill();
      if (!opened) {
        ctx.fillStyle = "#ffd23a";
        ctx.fillRect(cx + 3, base - 7, 2, 2);
      }
      if (h.sign === "hammer") hammerSign(cx - 30, base - 62);
      // 表札 (家の人の名前)
      if (Math.abs(p.x - h.x) < 40 && !opened) {
        label(h.who.name, cx, base - ry - 36, "#ffe0f0");
      }
    }

    // 木。葉っぱは風で ゆらゆら
    function tree(sx, k, kind, seed) {
      const cx = Math.round(sx), base = GROUND;
      const sway = Math.round(Math.sin(st.t * 1.5 + seed * 0.05) * 1.5 * k);
      const trunkH = Math.round(34 * k), tw = Math.max(6, Math.round(8 * k));
      // みき
      ctx.fillStyle = "#3a2410";
      ctx.fillRect(cx - tw / 2 - 1, base - trunkH, tw + 2, trunkH);
      ctx.fillStyle = "#8a5428";
      ctx.fillRect(cx - tw / 2, base - trunkH, tw, trunkH);
      ctx.fillStyle = "#a86a38";
      ctx.fillRect(cx - tw / 2 + 1, base - trunkH, 2, trunkH);
      ctx.fillStyle = "#6a3a18";
      ctx.fillRect(cx - tw / 2 - 3, base - 3, 3, 3); ctx.fillRect(cx + tw / 2, base - 3, 3, 3); // 根っこ
      const top = base - trunkH;
      if (kind === "pine") {
        // とがった木: 三角を 3 だん
        for (let i = 0; i < 3; i++) {
          const w = (26 - i * 6) * k, y = top + 6 - i * 16 * k, hh = 22 * k;
          for (let r = 0; r < hh; r++) {
            const hw = Math.round(w * (r / hh));
            ctx.fillStyle = "#1a3a1a";
            ctx.fillRect(cx + sway * (1 - r / hh) - hw - 1, Math.round(y - hh + r), hw * 2 + 2, 1);
            ctx.fillStyle = r < 3 ? "#5aac4a" : "#2e7a3a";
            ctx.fillRect(cx + sway * (1 - r / hh) - hw, Math.round(y - hh + r), hw * 2, 1);
            ctx.fillStyle = "#4a9a4a";
            ctx.fillRect(cx + sway * (1 - r / hh) - hw, Math.round(y - hh + r), Math.max(1, Math.round(hw * 0.6)), 1);
          }
        }
        return;
      }
      // まるい葉っぱ (いくつかの丸を かさねる)
      const leaf = kind === "bloom" ? ["#c84a88", "#ff8ac0", "#ffc0e0"] : ["#1e5a26", "#3a9a3a", "#6ac850"];
      const balls = [[0, -22, 22], [-16, -12, 15], [16, -12, 15], [-8, -32, 14], [10, -30, 14]];
      const outline = kind === "bloom" ? "#5a1a3a" : "#0e2a12";
      for (const [dx, dy, r] of balls) {
        ctx.fillStyle = outline;
        ctx.beginPath(); ctx.arc(cx + dx * k + sway, top + dy * k, r * k + 1.5, 0, Math.PI * 2); ctx.fill();
      }
      for (const [dx, dy, r] of balls) {
        ctx.fillStyle = leaf[0];
        ctx.beginPath(); ctx.arc(cx + dx * k + sway, top + dy * k, r * k, 0, Math.PI * 2); ctx.fill();
      }
      for (const [dx, dy, r] of balls) {
        ctx.fillStyle = leaf[1];
        ctx.beginPath(); ctx.arc(cx + (dx - 2) * k + sway, top + (dy - 2) * k, r * k * 0.8, 0, Math.PI * 2); ctx.fill();
      }
      ctx.fillStyle = leaf[2];
      for (const [dx, dy, r] of balls) ctx.fillRect(Math.round(cx + (dx - r * 0.5) * k + sway), Math.round(top + (dy - r * 0.5) * k), Math.round(3 * k), Math.round(2 * k));
      if (kind === "bloom") {
        // 花びらが ひらひら落ちる
        for (let i = 0; i < 3; i++) {
          const q = (st.t * 0.25 + i / 3 + seed * 0.01) % 1;
          const fx = cx + Math.sin(q * 9 + i) * 14 * k + (i - 1) * 10;
          const fy = top - 10 * k + q * (trunkH + 10 * k);
          ctx.fillStyle = "#ffc0e0";
          ctx.fillRect(Math.round(fx), Math.round(fy), 2, 2);
        }
      }
      if (kind === "fruit") {
        // 赤い実
        [[-14, -10], [8, -16], [16, -6], [-4, -28], [-20, -20]].forEach(([dx, dy]) => {
          const x = Math.round(cx + dx * k + sway), y = Math.round(top + dy * k);
          ctx.fillStyle = "#5a0a1a"; ctx.fillRect(x - 1, y - 1, 6, 6);
          ctx.fillStyle = "#e83a4a"; ctx.fillRect(x, y, 4, 4);
          ctx.fillStyle = "#ffb0b0"; ctx.fillRect(x + 1, y + 1, 1, 1);
        });
      }
    }

    function bush(x, sx) {
      const cx = Math.round(sx), base = GROUND;
      ctx.fillStyle = "#1a4a1a";
      ctx.beginPath(); ctx.ellipse(cx, base - 10, 22, 14, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#3a8a3a";
      ctx.beginPath(); ctx.ellipse(cx, base - 11, 20, 12, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#5aac4a";
      ctx.beginPath(); ctx.ellipse(cx - 5, base - 15, 10, 6, 0, 0, Math.PI * 2); ctx.fill();
      // ツツジの花
      [[-12, -14], [-3, -20], [8, -17], [14, -8], [-15, -5], [3, -9]].forEach(([dx, dy], i) => {
        ctx.fillStyle = i % 2 ? "#ff6ab0" : "#ff9ad0";
        ctx.fillRect(cx + dx - 2, base + dy - 2, 5, 4);
        ctx.fillRect(cx + dx - 1, base + dy - 3, 3, 6);
        ctx.fillStyle = "#fff06a";
        ctx.fillRect(cx + dx, base + dy - 1, 1, 1);
      });
      if (!eaten.has(x)) {
        const bob = Math.round(Math.sin(st.t * 3 + x) * 1);
        ctx.drawImage(berry, cx - 6, base - 26 + bob, 12, 12);
      }
    }

    function label(text, x, y, col) {
      ctx.font = JP_FONT;
      ctx.textBaseline = "top";
      ctx.textAlign = "center";
      ctx.fillStyle = "#1a1030";
      for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) ctx.fillText(text, x + dx, y + dy);
      ctx.fillStyle = col;
      ctx.fillText(text, x, y);
      ctx.textAlign = "left";
    }

    function popo(pal, x, y, face, moving, hop, key) {
      const name = moving ? (face > 0 ? "walk_right" : "walk_left") + (Math.floor(st.t * 6) % 2 ? 1 : 2) : "idle";
      ctx.drawImage(A.popoFrame(name, key + name, pal), Math.round(x - 16), Math.round(y - 32 - hop), 32, 32);
    }

    function drawNpc(n) {
      const sx = n.cx - st.cam;
      if (sx < -40 || sx > W + 40) return;
      const talking = st.talk && st.talk.who === n;
      const moving = !talking && n.range > 0;
      if (n.tako) { // タコちゃん: ふわふわ ゆれる。お話し中は ハートが うかぶ
        const im = window.PopoChars && PopoChars.img("tako", 0, n.face < 0);
        if (im) ctx.drawImage(im, Math.round(sx - im.width / 2), Math.round(GROUND - im.height - Math.abs(Math.sin(st.t * 3)) * 1.5));
        if (talking || Math.floor(st.t * 0.5) % 3 === 0) {
          const q = (st.t * 0.8) % 1, hx = Math.round(sx + 10 + Math.sin(st.t * 4) * 2), hy = Math.round(GROUND - 34 - q * 12);
          ctx.globalAlpha = 1 - q;
          ctx.fillStyle = "#ff4a7a";
          ctx.fillRect(hx, hy, 2, 2); ctx.fillRect(hx + 3, hy, 2, 2); ctx.fillRect(hx - 1, hy + 1, 7, 2); ctx.fillRect(hx, hy + 3, 5, 1); ctx.fillRect(hx + 1, hy + 4, 3, 1); ctx.fillRect(hx + 2, hy + 5, 1, 1);
          ctx.globalAlpha = 1;
        }
        return;
      }
      if (n.piyo) {
        const im = window.PopoChars && PopoChars.img("piyo_small", Math.floor(st.t * 5) % 2, n.face > 0);
        if (im) ctx.drawImage(im, Math.round(sx - im.width / 2), Math.round(GROUND - im.height - Math.abs(Math.sin(st.t * 8)) * 2));
        return;
      }
      const hop = n.hop && !talking ? Math.abs(Math.sin(st.t * 5)) * 6 : 0;
      popo(n.pal, sx, GROUND, n.face || 1, moving, hop, "v" + n.name);
      if (n.guard) A.popoGear(ctx, "guard", Math.round(sx - 16), Math.round(GROUND - 32 - hop)); // 中世の 兵隊
      if (n.elder) {
        // 白いおひげと つえ
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(Math.round(sx) - 6, GROUND - 13, 12, 4);
        ctx.fillRect(Math.round(sx) - 4, GROUND - 9, 8, 3);
        ctx.fillRect(Math.round(sx) - 2, GROUND - 6, 4, 2);
        ctx.fillStyle = "#6a3a18";
        ctx.fillRect(Math.round(sx) + 13, GROUND - 22, 2, 22);
        ctx.fillRect(Math.round(sx) + 11, GROUND - 24, 5, 3);
      }
    }

    function bubble(t) {
      const ch = t.choice && t.i === t.lines.length - 1 ? t.choice : null;
      const text = t.lines[t.i].split("\n");
      const lines = ch ? text.concat(ch.opts.map((o, k) => (k === ch.i ? "▶ " : "　 ") + o)) : text;
      ctx.font = JP_FONT;
      const w = Math.max(...lines.map((l) => ctx.measureText(l).width)) + 16;
      const h = lines.length * 15 + 22;
      let bx = Math.round((t.bx !== undefined ? t.bx : t.x) - st.cam - w / 2);
      bx = Math.max(4, Math.min(W - w - 4, bx));
      const by = Math.max(4, Math.round(t.y - h - 30));
      ctx.fillStyle = "#1a1030";
      ctx.fillRect(bx - 1, by - 1, w + 2, h + 2);
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(bx, by, w, h);
      // しっぽ
      const tx = Math.max(bx + 6, Math.min(bx + w - 10, Math.round(t.x - st.cam)));
      ctx.fillStyle = "#1a1030";
      ctx.fillRect(tx - 1, by + h, 8, 2); ctx.fillRect(tx, by + h + 2, 5, 2); ctx.fillRect(tx + 1, by + h + 4, 2, 2);
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(tx, by + h, 6, 1); ctx.fillRect(tx + 1, by + h + 1, 4, 2); ctx.fillRect(tx + 2, by + h + 3, 1, 1);
      ctx.textBaseline = "top";
      ctx.textAlign = "left";
      ctx.fillStyle = "#c84a88";
      ctx.fillText(t.name, bx + 8, by + 4);
      ctx.fillStyle = "#1a1030";
      lines.forEach((l, i) => {
        const k = i - text.length;
        ctx.fillStyle = k < 0 ? "#1a1030" : k === ch.i ? "#c84a88" : "#8a80a0";
        ctx.fillText(l, bx + 8, by + 19 + i * 15);
      });
      if (Math.floor(st.t * 3) % 2 === 0) {
        ctx.fillStyle = "#c84a88";
        ctx.fillRect(bx + w - 9, by + h - 6, 5, 2); ctx.fillRect(bx + w - 8, by + h - 4, 3, 2);
      }
    }

    // アーチ・木・家・しげみ (紙芝居の絵にも使う)
    function scenery() {
      // 村の名前のアーチ
      {
        const sx = Math.round(100 - st.cam);
        if (sx > -80) {
          ctx.fillStyle = "#6a3a18";
          ctx.fillRect(sx - 30, GROUND - 60, 5, 60); ctx.fillRect(sx + 25, GROUND - 60, 5, 60);
          ctx.fillStyle = "#1a1030"; ctx.fillRect(sx - 37, GROUND - 76, 74, 20);
          ctx.fillStyle = "#ffd23a"; ctx.fillRect(sx - 36, GROUND - 75, 72, 18);
          ctx.font = JP_FONT; ctx.textBaseline = "top"; ctx.textAlign = "center";
          ctx.fillStyle = "#c84a88"; ctx.fillText("ポポむら", sx, GROUND - 73);
          ctx.textAlign = "left";
          [-36, 36].forEach((d) => { ctx.fillStyle = "#ff8ac0"; ctx.beginPath(); ctx.arc(sx + d, GROUND - 66, 4, 0, Math.PI * 2); ctx.fill(); });
        }
      }
      for (const [x, k, kind] of TREES) {
        const sx = x - st.cam;
        if (sx > -60 && sx < W + 60) tree(sx, k, kind, x);
      }
      for (const h of HOUSES) {
        const sx = h.x - st.cam;
        if (sx > -60 && sx < W + 60) house(h, sx);
      }
      for (const b of BUSHES) {
        const sx = b - st.cam;
        if (sx > -30 && sx < W + 30) bush(b, sx);
      }
      for (const it of PLAZA) {
        const sx = Math.round(it.x - st.cam);
        if (sx < -50 || sx > W + 50) continue;
        if (it.kind === "well") well(sx); else bell(sx);
      }
    }

    // 石の 井戸 (屋根と つるべ つき)
    function well(cx) {
      const g = GROUND;
      // 屋根の はしら
      box(cx - 20, g - 58, 4, 40, "#6a3a18"); box(cx + 16, g - 58, 4, 40, "#6a3a18");
      // 屋根
      ctx.fillStyle = "#1a1030";
      ctx.beginPath(); ctx.moveTo(cx - 30, g - 52); ctx.lineTo(cx, g - 74); ctx.lineTo(cx + 30, g - 52); ctx.fill();
      ctx.fillStyle = "#c84a3a";
      ctx.beginPath(); ctx.moveTo(cx - 27, g - 53); ctx.lineTo(cx, g - 71); ctx.lineTo(cx + 27, g - 53); ctx.fill();
      ctx.fillStyle = "#e86a4a"; for (let k = 0; k < 4; k++) ctx.fillRect(cx - 20 + k * 11, g - 58 + Math.abs(k - 1.5) * 2, 6, 2);
      // まきあげ棒と なわと おけ
      box(cx - 18, g - 47, 36, 3, "#8a5428");
      ctx.fillStyle = "#c8a870"; ctx.fillRect(cx - 1, g - 44, 2, 14);
      box(cx - 5, g - 31, 10, 7, "#8a5428");
      ctx.fillStyle = "#5a3418"; ctx.fillRect(cx - 5, g - 29, 10, 1);
      // 石の つつ
      box(cx - 22, g - 22, 44, 22, "#8a8a9a");
      for (let r = 0; r < 3; r++) for (let c = 0; c < 5; c++) {
        ctx.fillStyle = (r + c) % 2 ? "#9a9aaa" : "#7a7a8a";
        ctx.fillRect(cx - 22 + c * 9 + (r % 2) * 4, g - 22 + r * 7 + 1, 8, 6);
      }
      ctx.fillStyle = "#c8c8d8"; ctx.fillRect(cx - 22, g - 22, 44, 2);
      ctx.fillStyle = "#1a1030"; ctx.fillRect(cx - 18, g - 22, 36, 1);
    }

    // 鐘の やぐら (鳴らすと 鐘が ゆれる)
    function bell(cx) {
      const g = GROUND;
      // やぐら
      box(cx - 22, g - 86, 5, 86, "#6a3a18"); box(cx + 17, g - 86, 5, 86, "#6a3a18");
      box(cx - 26, g - 90, 52, 6, "#8a5428");
      ctx.fillStyle = "#1a1030";
      ctx.beginPath(); ctx.moveTo(cx - 32, g - 88); ctx.lineTo(cx, g - 108); ctx.lineTo(cx + 32, g - 88); ctx.fill();
      ctx.fillStyle = "#3a7ac8";
      ctx.beginPath(); ctx.moveTo(cx - 29, g - 89); ctx.lineTo(cx, g - 105); ctx.lineTo(cx + 29, g - 89); ctx.fill();
      ctx.fillStyle = "#7ac8ff"; ctx.fillRect(cx - 2, g - 104, 4, 3);
      // すじかい
      ctx.strokeStyle = "#6a3a18"; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(cx - 18, g - 40); ctx.lineTo(cx + 18, g - 10); ctx.moveTo(cx + 18, g - 40); ctx.lineTo(cx - 18, g - 10); ctx.stroke();
      box(cx - 18, g - 42, 36, 3, "#8a5428");
      // 鐘 (鳴らすと ゆれる)
      const bt = st.bellT !== undefined ? st.bellT : 9;
      const swing = bt < 2 ? Math.sin(bt * 14) * 0.5 * (1 - bt / 2) : Math.sin(st.t * 1.5) * 0.04;
      ctx.save();
      ctx.translate(cx, g - 84);
      ctx.rotate(swing);
      ctx.fillStyle = "#1a1030"; ctx.fillRect(-2, 0, 4, 5);
      ctx.beginPath(); ctx.moveTo(-9, 6); ctx.quadraticCurveTo(-9, 4, 0, 4); ctx.quadraticCurveTo(9, 4, 9, 6); ctx.lineTo(13, 24); ctx.lineTo(-13, 24); ctx.fill();
      ctx.fillStyle = "#e8b030";
      ctx.beginPath(); ctx.moveTo(-8, 7); ctx.quadraticCurveTo(-8, 5, 0, 5); ctx.quadraticCurveTo(8, 5, 8, 7); ctx.lineTo(12, 23); ctx.lineTo(-12, 23); ctx.fill();
      ctx.fillStyle = "#ffe878"; ctx.fillRect(-6, 8, 2, 12);
      ctx.fillStyle = "#b07a18"; ctx.fillRect(-12, 20, 24, 3);
      ctx.fillStyle = "#1a1030"; ctx.fillRect(-2, 23, 4, 4); // した
      ctx.restore();
      // なわ
      ctx.fillStyle = "#c8a870"; ctx.fillRect(cx + 1, g - 60, 1, 24);
      // 音の わっか
      if (bt < 1.2) {
        ctx.strokeStyle = `rgba(255,232,120,${1 - bt / 1.2})`; ctx.lineWidth = 2;
        for (const r of [bt * 40 + 10, bt * 40 + 22]) { ctx.beginPath(); ctx.arc(cx, g - 72, r, -0.9, 0.9); ctx.stroke(); ctx.beginPath(); ctx.arc(cx, g - 72, r, Math.PI - 0.9, Math.PI + 0.9); ctx.stroke(); }
      }
    }

    // 紙芝居用: 村の景色だけを描く (cam = 左はしの位置、t = 時間)。地面の高さは GROUND
    function drawScene(t, cam) {
      const keep = [st.t, st.cam, p.x];
      st.t = t; st.cam = cam; p.x = cam + W; // 家の目は右のほうを見る
      scenery();
      [st.t, st.cam, p.x] = keep;
    }

    // ---------------------------------------------------------------- 家の中
    function box(x, y, w, h, col, line = "#1a1030") {
      ctx.fillStyle = line; ctx.fillRect(Math.round(x) - 1, Math.round(y) - 1, w + 2, h + 2);
      ctx.fillStyle = col; ctx.fillRect(Math.round(x), Math.round(y), w, h);
    }

    function drawItem(h, it) {
      const x = it.x, g = GROUND, t = st.t;
      const used = st.used.has(it);
      switch (it.kind) {
        case "pie": {
          box(x - 22, g - 24, 44, 5, "#a86a38");
          box(x - 18, g - 19, 4, 19, "#8a5428"); box(x + 14, g - 19, 4, 19, "#8a5428");
          // パイ (食べると ひときれ へる)
          ctx.fillStyle = "#1a1030"; ctx.beginPath(); ctx.ellipse(x, g - 28, 13, 6, 0, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = "#e8b060"; ctx.beginPath(); ctx.ellipse(x, g - 28, 12, 5, 0, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = "#8a3ab8"; ctx.beginPath(); ctx.ellipse(x, g - 29, 9, 3, 0, 0, Math.PI * 2); ctx.fill();
          if (used) { ctx.fillStyle = "#a86a38"; ctx.beginPath(); ctx.moveTo(x, g - 28); ctx.lineTo(x + 13, g - 31); ctx.lineTo(x + 13, g - 24); ctx.fill(); }
          if (!used) for (let k = 0; k < 2; k++) { // ゆげ
            const q = (t * 0.6 + k / 2) % 1;
            ctx.fillStyle = `rgba(255,255,255,${0.7 * (1 - q)})`;
            ctx.fillRect(Math.round(x - 4 + k * 7 + Math.sin(q * 6) * 2), Math.round(g - 36 - q * 14), 2, 3);
          }
          break;
        }
        case "stove": {
          box(x - 18, g - 30, 36, 30, "#5a5a6a");
          box(x - 12, g - 18, 24, 12, "#2a1a1a");
          ctx.fillStyle = Math.floor(t * 8) % 2 ? "#ff8a2a" : "#ffd23a";
          ctx.fillRect(x - 9, g - 12, 18, 5); ctx.fillRect(x - 5, g - 15, 10, 3);
          box(x - 12, g - 42, 24, 12, "#7a7a8a"); // なべ
          ctx.fillStyle = "#9a5ac8"; ctx.fillRect(x - 11, g - 42, 22, 2);
          for (let k = 0; k < 3; k++) {
            const q = (t * 0.5 + k / 3) % 1;
            ctx.fillStyle = `rgba(255,255,255,${0.6 * (1 - q)})`;
            ctx.beginPath(); ctx.arc(x - 6 + k * 6 + Math.sin(q * 5 + k) * 3, g - 46 - q * 20, 2 + q * 3, 0, Math.PI * 2); ctx.fill();
          }
          break;
        }
        case "anvil": {
          box(x - 8, g - 10, 16, 10, "#3a3a4a");
          box(x - 4, g - 18, 8, 8, "#4a4a5a");
          box(x - 16, g - 26, 30, 8, "#5a5a6a");
          ctx.fillStyle = "#8a8a9a"; ctx.fillRect(x - 15, g - 26, 28, 2);
          ctx.fillStyle = "#4a4a5a"; ctx.fillRect(x + 13, g - 24, 6, 3);
          const sp = st.sparkT !== undefined && st.sparkT < 0.4 ? st.sparkT : (h.room.hammer && (t % 1.2) < 0.25 ? t % 1.2 : -1);
          if (sp >= 0) for (let k = 0; k < 6; k++) { // 火花
            const a = -Math.PI * (0.15 + k * 0.14);
            ctx.fillStyle = k % 2 ? "#ffd23a" : "#ff8a2a";
            ctx.fillRect(Math.round(x + Math.cos(a) * sp * 70), Math.round(g - 28 + Math.sin(a) * sp * 60 + sp * sp * 80), 2, 2);
          }
          break;
        }
        case "forge": {
          box(x - 22, g - 56, 44, 56, "#9a4a3a");
          ctx.fillStyle = "#7a3a2a";
          for (let r = 0; r < 7; r++) for (let c = 0; c < 4; c++) ctx.fillRect(x - 22 + c * 11 + (r % 2) * 5, g - 56 + r * 8, 1, 8);
          for (let r = 1; r < 7; r++) ctx.fillRect(x - 22, g - 56 + r * 8, 44, 1);
          ctx.fillStyle = "#1a1030"; ctx.beginPath(); ctx.ellipse(x, g - 14, 14, 13, 0, Math.PI, 0); ctx.fill(); ctx.fillRect(x - 14, g - 14, 28, 14);
          const fl = Math.sin(t * 12) * 2;
          ctx.fillStyle = "#ff5a1a"; ctx.beginPath(); ctx.ellipse(x, g - 2, 12, 9 + fl, 0, Math.PI, 0); ctx.fill();
          ctx.fillStyle = "#ffd23a"; ctx.beginPath(); ctx.ellipse(x, g - 2, 7, 6 - fl, 0, Math.PI, 0); ctx.fill();
          if (!h.room.dark) { ctx.fillStyle = "rgba(255,140,40,0.18)"; ctx.beginPath(); ctx.arc(x, g - 10, 34, 0, Math.PI * 2); ctx.fill(); }
          break;
        }
        case "clock": {
          box(x - 10, g - 64, 20, 64, "#8a5428");
          ctx.fillStyle = "#1a1030"; ctx.beginPath(); ctx.arc(x, g - 52, 8, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = "#fff6e0"; ctx.beginPath(); ctx.arc(x, g - 52, 7, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = "#1a1030"; ctx.fillRect(x, g - 57, 1, 5); ctx.fillRect(x, g - 52, 4, 1);
          box(x - 6, g - 40, 12, 32, "#5a3418");
          const sw = Math.sin(t * Math.PI) * 4; // ふりこ
          ctx.fillStyle = "#d0a030"; ctx.fillRect(Math.round(x + sw * 0.5), g - 38, 1, 20);
          ctx.beginPath(); ctx.arc(x + sw, g - 16, 3, 0, Math.PI * 2); ctx.fill();
          break;
        }
        case "plant": {
          ctx.fillStyle = "#2e7a2a";
          for (const [dx, dy] of [[-6, -26], [5, -30], [0, -36], [-9, -18], [9, -20]]) { ctx.beginPath(); ctx.ellipse(x + dx, g + dy, 5, 3, dx * 0.1, 0, Math.PI * 2); ctx.fill(); }
          ctx.fillStyle = "#ff8ac0"; ctx.beginPath(); ctx.arc(x, g - 38, 3, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = "#2e7a2a"; ctx.fillRect(x, g - 34, 1, 20);
          box(x - 8, g - 14, 16, 14, "#c86a3a");
          ctx.fillStyle = "#e88a4a"; ctx.fillRect(x - 9, g - 15, 18, 3);
          break;
        }
        case "books": {
          box(x - 22, g - 66, 44, 66, "#6a3a18");
          const cols = ["#e83a4a", "#3a7ac8", "#ffd23a", "#4a9a3a", "#9a5ac8", "#ff8ac0"];
          for (let r = 0; r < 3; r++) {
            ctx.fillStyle = "#3a2010"; ctx.fillRect(x - 20, g - 64 + r * 21, 40, 19);
            for (let c = 0; c < 7; c++) {
              const hh = 12 + ((r * 7 + c) * 5) % 6;
              ctx.fillStyle = cols[(r * 3 + c) % cols.length];
              ctx.fillRect(x - 19 + c * 5 + (c > 4 ? 2 : 0), g - 64 + r * 21 + 19 - hh, 4, hh);
            }
          }
          break;
        }
        case "photo": {
          box(x - 16, g - 90, 32, 28, "#d0a030");
          ctx.fillStyle = "#bfe8ff"; ctx.fillRect(x - 13, g - 87, 26, 22);
          ctx.fillStyle = "#74c850"; ctx.fillRect(x - 13, g - 70, 26, 5);
          ctx.drawImage(A.popoFrame("idle", "photo", { 0: "#c8a8e8", 2: "#8a6ab8" }), x - 9, g - 86, 18, 18);
          box(x - 16, g - 30, 32, 5, "#a86a38"); // 小さい つくえ
          box(x - 12, g - 25, 4, 25, "#8a5428"); box(x + 8, g - 25, 4, 25, "#8a5428");
          ctx.fillStyle = "#ffd23a"; ctx.fillRect(x - 3, g - 38, 6, 8); // ろうそく
          ctx.fillStyle = Math.floor(t * 6) % 2 ? "#ff8a2a" : "#ffd23a"; ctx.fillRect(x - 1, g - 42, 2, 4);
          break;
        }
      }
    }

    // ツノの生えた バイキングの かぶと (かじやポポ用)。ox, oy は ポポの絵の左上
    function helmet(ox, oy) {
      const P = (x, y, w, h, c) => { ctx.fillStyle = c; ctx.fillRect(ox + x, oy + y, w, h); };
      // ツノ (左右)。ねもとは太く、先は上に まがる
      const horn = [[0, 0, 4, 3], [-2, -1, 4, 3], [-4, -3, 4, 3], [-5, -6, 3, 4], [-5, -9, 3, 3], [-4, -11, 2, 2]];
      for (const side of [-1, 1]) {
        for (const [dx, dy, w, hh] of horn) {
          const x = side < 0 ? 6 + dx : 26 - dx - w;
          P(x - 1, 5 + dy - 1, w + 2, hh + 2, "#1a1030");
        }
        for (const [dx, dy, w, hh] of horn) {
          const x = side < 0 ? 6 + dx : 26 - dx - w;
          P(x, 5 + dy, w, hh, "#f0e0b0");
          P(side < 0 ? x : x + w - 1, 5 + dy, 1, hh, "#c8a870");
        }
      }
      // かぶと (まるい 鉄)
      const rows = [[3, 12, 10], [4, 10, 14], [5, 9, 16], [6, 8, 18]];
      for (const [y, x, w] of rows) P(x - 1, y - 1, w + 2, 2, "#1a1030");
      for (const [y, x, w] of rows) {
        P(x - 1, y, w + 2, 1, "#1a1030");
        P(x, y, w, 1, "#8a8a9a");
      }
      P(12, 3, 3, 1, "#d8d8e8"); P(10, 4, 3, 1, "#c8c8d8"); P(9, 5, 2, 1, "#c8c8d8");
      P(20, 4, 3, 1, "#5a5a6a"); P(22, 5, 3, 1, "#5a5a6a"); P(23, 6, 3, 1, "#5a5a6a");
      P(15, 2, 3, 5, "#6a6a7a"); P(16, 1, 1, 1, "#1a1030"); // まん中の すじ
      // ふちの おび (びょう つき)
      P(6, 7, 22, 3, "#1a1030");
      P(7, 7, 20, 2, "#b08a3a");
      for (let x = 8; x < 27; x += 4) P(x, 7, 1, 1, "#ffe878");
    }

    // ロッキングチェア (おじいちゃんポポの家)。下の まるい足で 前後に ゆれる
    function rockingChair(h, r, x, g, t, talking) {
      const a = Math.sin(t * 1.8) * (talking ? 0.04 : 0.13);
      const wood = "#8a5428", light = "#b07a40", line = "#1a1030";
      ctx.save();
      ctx.translate(x, g - 1);
      ctx.rotate(a);
      // まるい足 (ロッカー)
      for (const [w, c] of [[5, line], [3, wood]]) {
        ctx.strokeStyle = c; ctx.lineWidth = w;
        ctx.beginPath(); ctx.moveTo(-25, -6); ctx.quadraticCurveTo(0, 6, 25, -6); ctx.stroke();
      }
      // 足
      box(-15, -16, 3, 15, wood); box(11, -16, 3, 15, wood);
      // せもたれ (うしろ = 右がわ)
      ctx.save();
      ctx.translate(14, -18);
      ctx.rotate(0.18);
      box(0, -38, 4, 38, wood);
      box(-14, -38, 4, 22, wood);
      box(-14, -42, 18, 5, light);                 // 上の 横木
      ctx.fillStyle = line;
      for (const sx of [-9, -5, -1]) ctx.fillRect(sx, -37, 2, 22); // たての さん
      ctx.fillStyle = wood;
      for (const sx of [-9, -5, -1]) ctx.fillRect(sx, -36, 1, 20);
      ctx.restore();
      // すわる ところと クッション
      box(-18, -19, 34, 4, wood);
      ctx.fillStyle = light; ctx.fillRect(-18, -19, 34, 1);
      box(-16, -23, 28, 4, "#c84a3a");
      ctx.fillStyle = "#e86a5a"; ctx.fillRect(-16, -23, 28, 1);
      // おじいちゃん
      popo(r.pal, -1, -21, r.face || -1, false, 0, "in" + r.name);
      A.popoGear(ctx, "lincoln", -17, -53); // リンカーンひげ
      // ひじかけ (前)
      box(-21, -28, 12, 3, light);
      box(-19, -25, 3, 4, wood);
      ctx.restore();
      // ひざかけ毛布の 横の つえ
      ctx.fillStyle = "#6a3a18";
      ctx.fillRect(x - 32, g - 30, 2, 30); ctx.fillRect(x - 34, g - 32, 6, 3);
    }

    function drawResident(h) {
      const r = resident(h), x = h.room.rx, g = GROUND, t = st.t;
      const talking = st.talk && st.talk.who === r;
      if (h.room.sleep) {
        // ベッドで ねている
        box(x - 32, g - 30, 6, 30, "#8a5428"); box(x + 26, g - 20, 6, 20, "#8a5428");
        box(x - 28, g - 16, 56, 10, "#a86a38");
        const breathe = Math.round(Math.sin(t * 2) * 1);
        ctx.drawImage(A.popoFrame("idle", "bed" + r.name, r.pal), x - 30, g - 42 + breathe, 28, 28);
        ctx.fillStyle = "#1a1030"; ctx.fillRect(x - 19, g - 30 + breathe, 7, 2); // とじた目
        box(x - 24, g - 26, 50, 12, "#7ac8ff"); // ふとん
        ctx.fillStyle = "#ffffff";
        for (let k = 0; k < 5; k++) ctx.fillRect(x - 20 + k * 10, g - 22, 4, 4);
        if (!talking) for (let k = 0; k < 3; k++) { // Zzz
          const q = (t * 0.5 + k / 3) % 1;
          ctx.globalAlpha = 1 - q;
          label("Z", x - 6 + q * 20 + k * 2, g - 52 - q * 26 - k * 4, "#9ad0ff");
          ctx.globalAlpha = 1;
        }
        return;
      }
      if (h.room.beard) { // ロッキングチェアに すわって ゆらゆら
        rockingChair(h, r, x, g, t, talking);
        return;
      }
      const hop = h.room.hammer && !talking ? (t % 1.2 < 0.25 ? 3 : 0) : 0;
      popo(r.pal, x, g, r.face || -1, false, hop, "in" + r.name);
      if (h.room.hammer) helmet(Math.round(x - 16), Math.round(g - 32 - hop));
      if (h.room.hammer) { // かなづち
        const up = !talking && t % 1.2 > 0.9;
        ctx.fillStyle = "#6a3a18"; ctx.fillRect(x - 22, up ? g - 34 : g - 24, 15, 2);
        box(x - 26, up ? g - 38 : g - 28, 6, 8, "#7a7a8a");
      }
    }

    // かじやの へや: 石のかべと 鉄の はしら。かまどの火だけが あかるい
    function drawForgeRoom(h) {
      const R = h.room, g = GROUND, t = st.t;
      ctx.fillStyle = "#0c0a10";
      ctx.fillRect(0, 0, W, H);
      ctx.save();
      ctx.beginPath(); ctx.ellipse(W / 2, g, W / 2 + 2, g - 26, 0, Math.PI, 0); ctx.clip();
      // 石の ブロック
      ctx.fillStyle = "#1a1820"; ctx.fillRect(0, 0, W, g);
      for (let r = 0; r * 14 < g; r++) {
        for (let c = -1; c * 28 < W; c++) {
          const x = c * 28 + (r % 2) * 14, y = r * 14;
          const v = hash(c + 9, r + 3);
          ctx.fillStyle = v < 0.3 ? "#2a2630" : v < 0.7 ? "#322e3a" : "#3a3644";
          ctx.fillRect(x + 1, y + 1, 26, 12);
          ctx.fillStyle = "#46424e"; ctx.fillRect(x + 1, y + 1, 26, 1);
          if (v > 0.85) { ctx.fillStyle = "#1a1820"; ctx.fillRect(x + 8, y + 4, 1, 5); ctx.fillRect(x + 9, y + 8, 3, 1); } // ひび
        }
      }
      ctx.restore();
      // ふちどり
      ctx.strokeStyle = "#4a4a5a"; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.ellipse(W / 2, g, W / 2 + 2, g - 26, 0, Math.PI, 0); ctx.stroke();
      // 鉄の はしらと はり (びょう つき)
      for (const bx of [96, 276]) {
        box(bx - 5, 40, 10, g - 40, "#4a4a5a");
        ctx.fillStyle = "#6a6a7a"; ctx.fillRect(bx - 4, 40, 2, g - 40);
        ctx.fillStyle = "#8a8a9a"; for (let y = 50; y < g; y += 16) ctx.fillRect(bx - 1, y, 2, 2);
      }
      box(60, 54, W - 120, 7, "#4a4a5a");
      ctx.fillStyle = "#8a8a9a"; for (let x = 66; x < W - 60; x += 14) ctx.fillRect(x, 56, 2, 2);
      // まど: 鉄ごうしの 丸まど (外は 夕やけ)
      const wx = W / 2, wy = 92;
      ctx.fillStyle = "#1a1030"; ctx.beginPath(); ctx.arc(wx, wy, 20, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#5a5a6a"; ctx.beginPath(); ctx.arc(wx, wy, 18, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#c84a3a"; ctx.beginPath(); ctx.arc(wx, wy, 14, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#ff8a4a"; ctx.fillRect(wx - 14, wy + 2, 28, 5);
      ctx.fillStyle = "#2a1a2a"; ctx.fillRect(wx - 14, wy + 7, 28, 8);
      ctx.fillStyle = "#2a2a34";
      for (let k = -2; k <= 2; k++) ctx.fillRect(wx + k * 6 - 1, wy - 14, 2, 28);
      ctx.fillRect(wx - 14, wy - 1, 28, 2);
      for (let k = 0; k < 8; k++) { ctx.fillStyle = "#8a8a9a"; const a = k * Math.PI / 4; ctx.fillRect(Math.round(wx + Math.cos(a) * 16) - 1, Math.round(wy + Math.sin(a) * 16) - 1, 2, 2); }
      // くさりと フック (天井から)
      for (const [cx, len] of [[150, 46], [240, 30]]) {
        for (let y = 61; y < 61 + len; y += 5) { ctx.fillStyle = "#1a1030"; ctx.fillRect(cx - 2, y, 5, 4); ctx.fillStyle = "#7a7a8a"; ctx.fillRect(cx - 1, y, 3, 3); }
        ctx.fillStyle = "#7a7a8a"; ctx.fillRect(cx, 61 + len, 2, 6); ctx.fillRect(cx - 4, 65 + len, 4, 2); ctx.fillRect(cx - 4, 61 + len, 2, 4);
      }
      // かべの 道具: 盾と かなづち と つるぎ
      const sx = 136, sy = 120;
      box(sx - 9, sy - 10, 18, 20, "#8a2a2a");
      ctx.fillStyle = "#b08a3a"; ctx.fillRect(sx - 9, sy - 1, 18, 2); ctx.fillRect(sx - 1, sy - 10, 2, 20);
      ctx.fillStyle = "#ffe878"; ctx.fillRect(sx - 1, sy - 1, 2, 2);
      for (const [x, flip] of [[112, 0], [160, 1]]) { // つるぎ
        ctx.fillStyle = "#1a1030"; ctx.fillRect(x - 1, 98, 4, 34);
        ctx.fillStyle = "#c8c8d8"; ctx.fillRect(x, 98, 2, 24);
        ctx.fillStyle = "#b08a3a"; ctx.fillRect(x - 3, 122, 8, 2);
        ctx.fillStyle = "#6a3a18"; ctx.fillRect(x, 124, 2, 7);
      }
      for (const x of [250, 262]) { // かべの かなづち
        ctx.fillStyle = "#6a3a18"; ctx.fillRect(x, 108, 2, 22);
        box(x - 4, 104, 10, 6, "#7a7a8a");
      }
      // ゆか: 石の いたと 鉄の あみ
      ctx.fillStyle = "#24202a"; ctx.fillRect(0, g, W, H - g);
      for (let r = 0; g + r * 10 < H; r++) for (let c = -1; c * 40 < W; c++) {
        const x = c * 40 + (r % 2) * 20, y = g + r * 10;
        ctx.fillStyle = hash(c, r + 50) < 0.5 ? "#34303c" : "#3a3644";
        ctx.fillRect(x + 1, y + 1, 38, 8);
      }
      ctx.fillStyle = "#1a1030"; ctx.fillRect(0, g, W, 2);
      box(W / 2 - 30, g + 8, 60, 10, "#2a2a34");
      ctx.fillStyle = "#4a4a5a"; for (let x = W / 2 - 28; x < W / 2 + 30; x += 6) ctx.fillRect(x, g + 9, 2, 8);
      // ドア (重い 鉄のとびら)
      ctx.fillStyle = "#1a1030"; ctx.beginPath(); ctx.ellipse(DOOR_X, g, 16, 36, 0, Math.PI, 0); ctx.fill();
      ctx.fillStyle = "#4a4a5a"; ctx.beginPath(); ctx.ellipse(DOOR_X, g, 15, 35, 0, Math.PI, 0); ctx.fill();
      ctx.fillStyle = "#1a1030"; ctx.beginPath(); ctx.ellipse(DOOR_X, g, 11, 31, 0, Math.PI, 0); ctx.fill();
      ctx.fillStyle = "#6a5a7a"; ctx.beginPath(); ctx.ellipse(DOOR_X, g, 10, 30, 0, Math.PI, 0); ctx.fill();
      ctx.fillStyle = "#8a8a9a"; for (let y = g - 26; y < g; y += 8) { ctx.fillRect(DOOR_X - 13, y, 2, 2); ctx.fillRect(DOOR_X + 11, y, 2, 2); }
      // へやを 暗くして、かまどの 火で 赤く てらす
      ctx.fillStyle = "rgba(8,4,16,0.35)";
      ctx.fillRect(0, 0, W, H);
      for (const it of R.items) drawItem(h, it);
      drawResident(h);
      const fx = R.items.find((it) => it.kind === "forge").x;
      const fl = 1 + Math.sin(t * 9) * 0.05 + Math.sin(t * 23) * 0.03;
      const gr = ctx.createRadialGradient(fx, g - 14, 4, fx, g - 14, 150 * fl);
      gr.addColorStop(0, "rgba(255,120,30,0.35)");
      gr.addColorStop(1, "rgba(255,80,20,0)");
      ctx.fillStyle = gr;
      ctx.fillRect(0, 0, W, H);
      // 火の粉が 上に のぼる
      for (let k = 0; k < 10; k++) {
        const q = (t * 0.35 + k / 10) % 1;
        const ex = fx - 10 + hash(k, 7) * 20 + Math.sin(q * 8 + k) * 10 - q * 30;
        const ey = g - 20 - q * 140;
        ctx.globalAlpha = 1 - q;
        ctx.fillStyle = k % 2 ? "#ffd23a" : "#ff6a2a";
        ctx.fillRect(Math.round(ex), Math.round(ey), 2, 2);
      }
      ctx.globalAlpha = 1;
    }

    function drawRoom(h) {
      if (h.room.dark) { drawForgeRoom(h); return; }
      const R = h.room, g = GROUND;
      ctx.fillStyle = "#1a1030";
      ctx.fillRect(0, 0, W, H);
      // まるい かべと天井 (ポポの おなかの中みたい)
      ctx.fillStyle = R.wall2;
      ctx.beginPath(); ctx.ellipse(W / 2, g, W / 2 + 6, g - 22, 0, Math.PI, 0); ctx.fill();
      ctx.fillStyle = R.wall;
      ctx.beginPath(); ctx.ellipse(W / 2, g, W / 2 + 2, g - 26, 0, Math.PI, 0); ctx.fill();
      ctx.save();
      ctx.beginPath(); ctx.ellipse(W / 2, g, W / 2 + 2, g - 26, 0, Math.PI, 0); ctx.clip();
      ctx.fillStyle = R.wall2;
      for (let x = 12; x < W; x += 32) for (let y = 56; y < g - 30; y += 28) ctx.fillRect(x + ((y / 28) % 2) * 16, y, 3, 3); // かべの もよう
      ctx.fillRect(0, g - 30, W, 3);
      ctx.restore();
      // ひとつ目の まど (中から見ると 空が見える)
      const wx = W / 2, wy = 70;
      ctx.fillStyle = "#1a1030"; ctx.beginPath(); ctx.arc(wx, wy, 24, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#ffffff"; ctx.beginPath(); ctx.arc(wx, wy, 22, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#8ad0ff"; ctx.beginPath(); ctx.arc(wx, wy, 18, 0, Math.PI * 2); ctx.fill();
      ctx.save();
      ctx.beginPath(); ctx.arc(wx, wy, 18, 0, Math.PI * 2); ctx.clip();
      ctx.fillStyle = "#ffffff";
      const cl = ((st.t * 4) % 50) - 25;
      ctx.fillRect(Math.round(wx + cl - 5), wy - 6, 10, 3); ctx.fillRect(Math.round(wx + cl - 3), wy - 8, 6, 2);
      ctx.fillStyle = "#74c850"; ctx.fillRect(wx - 18, wy + 8, 36, 10);
      ctx.restore();
      ctx.fillStyle = "#1a1030"; ctx.fillRect(wx - 1, wy - 18, 2, 36); ctx.fillRect(wx - 18, wy - 1, 36, 2);
      // 天井の ランプ
      for (const lx of [wx - 90, wx + 90]) {
        ctx.fillStyle = "#1a1030"; ctx.fillRect(lx, 40, 1, 22);
        ctx.fillStyle = "rgba(255,240,160,0.25)"; ctx.beginPath(); ctx.arc(lx, 66, 16, 0, Math.PI * 2); ctx.fill();
        box(lx - 5, 62, 10, 7, "#ffe878");
      }
      // ゆか
      ctx.fillStyle = "#a86a38"; ctx.fillRect(0, g, W, H - g);
      ctx.fillStyle = "#8a5428";
      for (let y = g + 8; y < H; y += 9) ctx.fillRect(0, y, W, 1);
      for (let y = g; y < H; y += 9) for (let x = ((y / 9) % 2) * 24; x < W; x += 48) ctx.fillRect(x, y, 1, 9);
      ctx.fillStyle = "#1a1030"; ctx.fillRect(0, g, W, 2);
      // じゅうたん
      ctx.fillStyle = "#c84a88"; ctx.beginPath(); ctx.ellipse(W / 2 + 20, g + 14, 70, 8, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#ff8ac0"; ctx.beginPath(); ctx.ellipse(W / 2 + 20, g + 14, 62, 6, 0, 0, Math.PI * 2); ctx.fill();
      // ドア (外の光)
      ctx.fillStyle = "#1a1030"; ctx.beginPath(); ctx.ellipse(DOOR_X, g, 16, 36, 0, Math.PI, 0); ctx.fill();
      ctx.fillStyle = "#8a5428"; ctx.beginPath(); ctx.ellipse(DOOR_X, g, 15, 35, 0, Math.PI, 0); ctx.fill();
      ctx.fillStyle = "#1a1030"; ctx.beginPath(); ctx.ellipse(DOOR_X, g, 11, 31, 0, Math.PI, 0); ctx.fill();
      ctx.fillStyle = "#bfe8ff"; ctx.beginPath(); ctx.ellipse(DOOR_X, g, 10, 30, 0, Math.PI, 0); ctx.fill();
      ctx.fillStyle = "#74c850"; ctx.fillRect(DOOR_X - 10, g - 8, 20, 8);
      ctx.fillStyle = "#5aac3e"; ctx.fillRect(DOOR_X - 6, g - 10, 2, 2); ctx.fillRect(DOOR_X + 3, g - 11, 2, 3);
      for (const it of R.items) drawItem(h, it);
      drawResident(h);
    }

    function draw() {
      if (st.room) { drawInside(); return; }
      drawBg();
      // 地面
      const T = 16;
      const first = Math.floor(st.cam / T);
      for (let i = first; i < first + Math.ceil(W / T) + 2; i++) {
        const sx = i * T - Math.floor(st.cam);
        ctx.drawImage(tiles.groundTop, sx, GROUND);
        for (let y = GROUND + T; y < H; y += T) ctx.drawImage(tiles.ground, sx, y);
      }
      scenery();
      // 村の入口の看板 (左はし・右はし)
      for (const [x, text] of [[32, "← マップ"], [WORLD_W - 32, "マップ →"]]) {
        const sx = Math.round(x - st.cam);
        if (sx < -40 || sx > W + 40) continue;
        ctx.fillStyle = "#6a3a18"; ctx.fillRect(sx - 2, GROUND - 26, 4, 26);
        ctx.fillStyle = "#1a1030"; ctx.fillRect(sx - 29, GROUND - 41, 58, 18);
        ctx.fillStyle = "#c88a4a"; ctx.fillRect(sx - 28, GROUND - 40, 56, 16);
        ctx.font = JP_FONT; ctx.textBaseline = "top"; ctx.textAlign = "center";
        ctx.fillStyle = "#1a1030"; ctx.fillText(text, sx, GROUND - 39);
        ctx.textAlign = "left";
      }
      // 家から出てきた人
      if (st.out) {
        const h = st.out.house;
        const q = Math.min(1, st.out.t / 0.3);
        popo(h.who.pal, h.x - st.cam + 6 + 16 * q, GROUND, -1, false, Math.sin(q * Math.PI) * 4, "h" + h.who.name);
      }
      for (const n of npcs) drawNpc(n);
      drawPlayer();
      drawUi("ポポむら");
    }

    function drawPlayer() {
      const moving = !st.talk && !st.door && (Input.held("left") || Input.held("right")) && p.ground;
      let frame = "idle";
      if (!p.ground) frame = "jump";
      else if (moving) frame = (p.face > 0 ? "walk_right" : "walk_left") + (Math.floor(p.walkT * 8) % 2 ? 1 : 2);
      ctx.drawImage(A.popoFrame(frame, "normal", null, !p.ground && p.face < 0), Math.round(p.x - st.cam - 16), Math.round(p.y - 32), 32, 32);
    }

    function drawInside() {
      const h = st.room;
      drawRoom(h);
      drawPlayer();
      if (!st.talk && p.ground && Math.abs(p.x - DOOR_X) < 14) label("でる", DOOR_X, GROUND - 62, "#ffffff");
      drawUi(h.who.name + "の いえ");
    }

    function drawUi(title) {
      // 話せる相手の上に「！」
      if (!st.talk && !st.door && p.ground) {
        const n = nearby();
        if (n) {
          const x = n.x;
          const y = n.kind === "house" || n.kind === "exit" ? GROUND - 30 : GROUND - 44;
          const by = Math.round(y - Math.abs(Math.sin(st.t * 5)) * 3);
          ctx.fillStyle = "#1a1030"; ctx.fillRect(Math.round(x - st.cam) - 3, by - 11, 7, 15);
          ctx.fillStyle = "#ffd23a"; ctx.fillRect(Math.round(x - st.cam) - 2, by - 10, 5, 8); ctx.fillRect(Math.round(x - st.cam) - 2, by, 5, 3);
        }
      }
      if (st.talk && !(st.talk.delay > 0)) bubble(st.talk);
      // 上の看板
      ctx.fillStyle = "rgba(26,16,48,0.85)";
      ctx.fillRect(0, 0, W, 18);
      ctx.font = JP_FONT; ctx.textBaseline = "top"; ctx.textAlign = "left";
      ctx.fillStyle = "#ffffff";
      ctx.fillText(title, 8, 3);
      ctx.fillStyle = "#ffd23a";
      ctx.textAlign = "right";
      ctx.fillText("↑ か A で おはなし", W - 8, 3);
      ctx.textAlign = "left";
      // 入るとき・出るときは白く
      const fade = st.leaveT >= 0 ? Math.min(1, st.leaveT / 0.6) : Math.max(0, 1 - st.enterT / 0.4);
      if (fade > 0) {
        ctx.fillStyle = `rgba(255,255,255,${fade})`;
        ctx.fillRect(0, 0, W, H);
      }
      // ドアを 通るときは くらくなる
      if (st.door) {
        ctx.fillStyle = `rgba(26,16,48,${1 - Math.abs(st.door.t - 0.25) / 0.25})`;
        ctx.fillRect(0, 0, W, H);
      }
    }

    // 紙芝居から もどってきたとき (いた場所のまま)
    function resume() {
      st.talk = null; st.enterT = 0; st.leaveT = -1; st.door = null;
      Snd.playMusic("village");
    }

    return { open, resume, update, draw, drawScene, GROUND, get leftSide() { return p.x < WORLD_W / 2; } };
  }

  window.PopoVillage = { create };
})();
