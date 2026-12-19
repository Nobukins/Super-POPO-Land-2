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
    { x: 150, col: "#ff8ac0", dark: "#c84a88", who: { pal: BLUE, name: "おかあさんポポ",
      talk: ["あら、ぼうけんに 行くの？", "おなかが すいたら\nポポベリーを 食べるのよ。"] } },
    { x: 400, col: "#7ac8ff", dark: "#3a7ac8", who: { pal: YELLOW, name: "かじやポポ",
      talk: ["トンテンカン！", "クレインの ロボは かたいけど、\nふんづければ たおせるポ！"] } },
    { x: 610, col: "#ffe06a", dark: "#d09a20", who: { pal: GREEN, name: "ねぼすけポポ",
      talk: ["ふぁ〜あ… まだ ねむいポ…", "…ぐう。"] } },
    { x: 800, col: "#ff8ac0", dark: "#c84a88", who: { pal: BLUE, name: "おじいちゃんポポ",
      talk: ["ゴホン。 1-1 の どこかに\nニセブロックが かくれておる。", "あやしい レンガは\n下から たたくのじゃ！"] } },
  ];

  // 村の ポポたち (外を歩いている)
  const NPCS = [
    { x: 70, range: 20, speed: 14, pal: BLUE, name: "門番ポポ",
      talk: ["ようこそ ポポむらへ！", "右へ行くと 村の おくだポ。\nはしまで行くと マップに もどれるポ。"] },
    { x: 270, range: 40, speed: 30, pal: YELLOW, hop: true, name: "ちびポポ",
      talk: ["ねえねえ！ 海の むこうの\nこうじょう、見た？", "ぼくも いつか ぼうけん したいポ！"] },
    { x: 500, range: 0, speed: 0, pal: ELDER, elder: true, name: "長老ポポ",
      talk: ["よく来たのう、ポポよ。", "クレインの 子分の ドクロボムが\nグミキングの 王かんを ぬすんだのじゃ。",
        "グミたちが あばれておるのは\nそのせいじゃ。 たのんだぞ！"] },
    { x: 700, range: 30, speed: 20, piyo: true, name: "トサカピヨ",
      talk: ["タマゴ… ぜったい\n取り返してピヨ〜！", "ポポなら できるピヨ！"] },
  ];

  // ツツジのしげみ (x)。ポポベリーがなっている
  const BUSHES = [230, 455, 690, 880];

  // 木 (x, 大きさ, しゅるい)。round = まるい木、bloom = 花の木、pine = とがった木、fruit = 実のなる木
  const TREES = [
    [268, 1.2, "bloom"], [325, 0.8, "pine"], [505, 1.3, "fruit"],
    [545, 0.8, "round"], [745, 1.1, "bloom"], [848, 0.9, "pine"], [925, 1.1, "round"],
  ];

  function create(env) {
    const { ctx, W, H, A, Input, Snd, berry, bg, tiles } = env;
    const p = { x: 40, y: GROUND, vy: 0, face: 1, ground: true, walkT: 0 };
    const st = { t: 0, cam: 0, talk: null, leaveT: -1, enterT: 0, out: null };
    const npcs = NPCS.map((n) => ({ ...n, cx: n.x, dir: 1 }));
    const eaten = new Set();

    function open() {
      p.x = 56; p.y = GROUND; p.vy = 0; p.face = 1; p.ground = true;
      st.t = 0; st.talk = null; st.leaveT = -1; st.enterT = 0; st.out = null;
      eaten.clear();
      Snd.playMusic("village");
    }

    // いちばん近くの お話しできる相手
    function nearby() {
      let best = null, bd = 26;
      for (const n of npcs) {
        const d = Math.abs(n.cx - p.x);
        if (d < bd) { bd = d; best = { kind: "npc", ref: n }; }
      }
      for (const h of HOUSES) {
        const d = Math.abs(h.x - p.x);
        if (d < 14 && d < bd) { bd = d; best = { kind: "house", ref: h }; }
      }
      for (const b of BUSHES) {
        const d = Math.abs(b - p.x);
        if (d < 18 && d < bd && !eaten.has(b)) { bd = d; best = { kind: "bush", ref: b }; }
      }
      return best;
    }

    function startTalk(target) {
      if (target.kind === "bush") {
        eaten.add(target.ref);
        Snd.play("coin");
        st.talk = { who: null, name: "ポポ", lines: ["ポポベリーを 食べた！\nあまくて おいしいポ〜！"], i: 0, x: p.x, y: p.y - 34 };
        return;
      }
      const who = target.kind === "house" ? target.ref.who : target.ref;
      if (target.kind === "house") {
        st.out = { house: target.ref, t: 0 };
        Snd.play("bump");
      } else {
        Snd.play("select");
      }
      const x = target.kind === "house" ? target.ref.x : target.ref.cx;
      st.talk = { who, name: who.name, lines: who.talk, i: 0, x, y: GROUND - 34 };
      if (target.kind === "npc") target.ref.face = p.x < target.ref.cx ? -1 : 1;
    }

    function update(dt, tap) {
      st.t += dt;
      st.enterT += dt;
      if (st.leaveT >= 0) {
        st.leaveT += dt;
        return st.leaveT > 0.6;
      }
      if (st.out) st.out.t += dt;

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

    // ポポの形の家 (大きいの)。まるい屋根、アンテナ 2 本、ひとつ目の窓はときどき まばたき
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
      // ひとつ目の窓
      const blink = (st.t + h.x * 0.01) % 4 < 0.15;
      ctx.fillStyle = "#1a1030";
      ctx.beginPath(); ctx.arc(cx, base - 30, 12, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = blink ? h.dark : "#ffffff";
      ctx.beginPath(); ctx.arc(cx, base - 30, 10, 0, Math.PI * 2); ctx.fill();
      if (!blink) {
        // 目玉はポポのほうを見る
        const look = Math.max(-4, Math.min(4, (p.x - h.x) / 20));
        ctx.fillStyle = "#1a1030";
        ctx.fillRect(cx - 2 + Math.round(look), base - 35, 4, 9);
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(cx - 1 + Math.round(look), base - 34, 1, 2);
      } else {
        ctx.fillStyle = "#1a1030";
        ctx.fillRect(cx - 8, base - 30, 16, 2);
      }
      // ドア
      const opened = st.out && st.out.house === h;
      ctx.fillStyle = "#1a1030";
      ctx.beginPath(); ctx.ellipse(cx, base, 9, 15, 0, Math.PI, 0); ctx.fill();
      ctx.fillStyle = opened ? "#2a1a10" : "#8a5428";
      ctx.beginPath(); ctx.ellipse(cx, base, 7, 13, 0, Math.PI, 0); ctx.fill();
      if (!opened) {
        ctx.fillStyle = "#ffd23a";
        ctx.fillRect(cx + 3, base - 7, 2, 2);
      }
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
      if (n.piyo) {
        const im = window.PopoChars && PopoChars.img("piyo_small", Math.floor(st.t * 5) % 2, n.face > 0);
        if (im) ctx.drawImage(im, Math.round(sx - im.width / 2), Math.round(GROUND - im.height - Math.abs(Math.sin(st.t * 8)) * 2));
        return;
      }
      const hop = n.hop && !talking ? Math.abs(Math.sin(st.t * 5)) * 6 : 0;
      popo(n.pal, sx, GROUND, n.face || 1, moving, hop, "v" + n.name);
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
      const lines = t.lines[t.i].split("\n");
      ctx.font = JP_FONT;
      const w = Math.max(...lines.map((l) => ctx.measureText(l).width)) + 16;
      const h = lines.length * 15 + 22;
      let bx = Math.round(t.x - st.cam - w / 2);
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
      lines.forEach((l, i) => ctx.fillText(l, bx + 8, by + 19 + i * 15));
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
    }

    // 紙芝居用: 村の景色だけを描く (cam = 左はしの位置、t = 時間)。地面の高さは GROUND
    function drawScene(t, cam) {
      const keep = [st.t, st.cam, p.x];
      st.t = t; st.cam = cam; p.x = cam + W; // 家の目は右のほうを見る
      scenery();
      [st.t, st.cam, p.x] = keep;
    }

    function draw() {
      drawBg();
      // 地面
      const T = 16;
      const first = Math.floor(st.cam / T);
      for (let i = first; i < first + Math.ceil(W / T) + 2; i++) {
        const sx = i * T - Math.floor(st.cam);
        ctx.drawImage(tiles.groundTop, sx, GROUND);
        for (let y = GROUND + T; y < H; y += T) ctx.drawImage(tiles.ground, sx, y);
      }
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
      scenery();
      // 家から出てきた人
      if (st.out) {
        const h = st.out.house;
        const q = Math.min(1, st.out.t / 0.3);
        popo(h.who.pal, h.x - st.cam + 6 + 16 * q, GROUND, -1, false, Math.sin(q * Math.PI) * 4, "h" + h.who.name);
      }
      for (const n of npcs) drawNpc(n);
      // ポポ
      const moving = !st.talk && (Input.held("left") || Input.held("right")) && p.ground;
      let frame = "idle";
      if (!p.ground) frame = "jump";
      else if (moving) frame = (p.face > 0 ? "walk_right" : "walk_left") + (Math.floor(p.walkT * 8) % 2 ? 1 : 2);
      ctx.drawImage(A.popoFrame(frame, "normal", null, !p.ground && p.face < 0), Math.round(p.x - st.cam - 16), Math.round(p.y - 32), 32, 32);
      // 話せる相手の上に「！」
      if (!st.talk && p.ground) {
        const n = nearby();
        if (n) {
          const x = n.kind === "npc" ? n.ref.cx : n.kind === "house" ? n.ref.x : n.ref;
          const y = n.kind === "house" ? GROUND - 20 : GROUND - 44;
          const by = Math.round(y - Math.abs(Math.sin(st.t * 5)) * 3);
          ctx.fillStyle = "#1a1030"; ctx.fillRect(Math.round(x - st.cam) - 3, by - 11, 7, 15);
          ctx.fillStyle = "#ffd23a"; ctx.fillRect(Math.round(x - st.cam) - 2, by - 10, 5, 8); ctx.fillRect(Math.round(x - st.cam) - 2, by, 5, 3);
        }
      }
      if (st.talk) bubble(st.talk);
      // 上の看板
      ctx.fillStyle = "rgba(26,16,48,0.85)";
      ctx.fillRect(0, 0, W, 18);
      ctx.font = JP_FONT; ctx.textBaseline = "top"; ctx.textAlign = "left";
      ctx.fillStyle = "#ffffff";
      ctx.fillText("ポポむら", 8, 3);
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
    }

    return { open, update, draw, drawScene, GROUND, get leftSide() { return p.x < WORLD_W / 2; } };
  }

  window.PopoVillage = { create };
})();
