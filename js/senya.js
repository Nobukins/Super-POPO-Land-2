// ワールド 4 ポポさばくの 4-4 と 4-5 の しくみ (levels.js の b.senya に 書いた ものだけ うごく)
//   4-4 せんやの じゅうたん: まほうの じゅうたん / マジロボの いたずら / ランプの せいれいと 3 つの ねがい
//   4-5 とうぞくの どうくつ: とうぞくの つぼ / あいことばの 玉と 石の とびら / おたからと ころがる 大岩
// 使い方 (game.js から): const s = PopoSenya.create({ ctx, W, H, A, Input, Snd, TILE, fn, get L, get player, ... })
//   s.init(lv, cp) → L.senya  /  s.modal(dt, tap) → true の 間は ゲームが とまる  /  s.update(dt)  /  s.moveCarpet(lf, dt)
//   s.drawBack() (ポポの うしろ)  /  s.drawFront() (ポポの 手前)  /  s.drawHud()
(() => {
  "use strict";

  const FONT = '12px "DotGothic16", "Hiragino Kaku Gothic ProN", "Hiragino Sans", "Noto Sans JP", "Meiryo", "IPAGothic", sans-serif';
  const GENIE_PAL = { 0: "#6ad8f0", 2: "#2a88b8" };
  const CRUISE = 152; // じゅうたんが とぶ 高さ
  const KEYS = ["ひ", "ら", "け"];
  const KEY_COL = ["#ff5a7a", "#ffd23a", "#5ad0ff"];
  const WISHES = [
    { id: "bridge", name: "はしを かけて!", hint: "あなに 金の はしが かかる" },
    { id: "sleep", name: "てきを ねむらせて!", hint: "てきが みんな ねむる" },
    { id: "jump", name: "大ジャンプ させて!", hint: "空の 上まで とべる" },
  ];

  function create(env) {
    const { ctx, W, H, A, Input, Snd, TILE, T, fn } = env;
    const O = A.OUTLINE;
    let heard = false; // せいれいの 長い お話を もう きいた

    const R = (x, y, w, h, c) => { ctx.fillStyle = c; ctx.fillRect(Math.round(x), Math.round(y), w, h); };
    const ell = (x, y, rx, ry, c, a0 = 0, a1 = Math.PI * 2) => { ctx.fillStyle = c; ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, a0, a1); ctx.fill(); };
    const jp = (s, x, y, c, align = "left") => { ctx.font = FONT; ctx.textBaseline = "top"; ctx.textAlign = align; ctx.fillStyle = c; ctx.fillText(s, Math.round(x), Math.round(y)); ctx.textAlign = "left"; };

    // cp: もどって きた 中間フラッグの 列 (さいしょからなら 0)
    function init(lv, cp) {
      const d = lv.senya;
      if (!cp) env.game.senyaKeys = []; // とった 玉は ミスしても なくならない
      const got = env.game.senyaKeys || [];
      return {
        t: 0, wild: 0, wiz: null, wizDone: false,
        jars: (d.jars || []).map((j) => ({ x: j.x * TILE + 8, what: j.what, shake: 0, gone: cp > j.x && j.what !== "key" })),
        keys: (d.keys || []).map((k, i) => ({ i, x: k.x * TILE + 8, y: k.y * TILE + 8, hidden: !!k.jar && !got[i], got: !!got[i] || cp > d.door })),
        door: d.door ? { x: d.door * TILE, open: cp > d.door ? 1 : 0, clear: false } : null,
        chest: d.chest ? { x: d.chest * TILE + 8, open: cp > d.chest } : null,
        rock: null, d,
        lamp: d.lamp ? { x: d.lamp * TILE + 8 } : null, wishes: cp > d.lamp ? 3 : -1, // -1: まだ ランプを ひろっていない
        genie: cp > d.lamp ? { x: 0, y: 60, t: 0 } : null,
        talk: null, menu: null, sleepT: 0, jumpT: 0, note: null, bridge: [],
      };
    }

    // ---------------------------------------------------------------- じゅうたん
    // のると ふわっと うかんで 右へ とぶ。ポポが とうに とびうつったら、さきで まっていて くれる
    function moveCarpet(lf, dt) {
      const L = env.L, S = L.senya, p = env.player;
      const end = S.d.land * TILE - lf.w;
      lf.go = lf.go || p.onLift === lf;
      let nx = lf.x, ny = lf.y;
      if (lf.go) {
        const pc = p.x + p.w / 2, on = p.onLift === lf;
        let v = 62;
        if (!on) {
          const want = p.onGround ? pc + 30 : pc - lf.w / 2; // とうの 上なら すこし さきへ、空中なら 足もとへ
          const dd = want - lf.x;
          v = Math.abs(dd) < 14 && !p.onGround ? 62 : Math.max(-115, Math.min(115, dd * 5));
        }
        nx = Math.max(S.d.carpet * TILE, Math.min(end, lf.x + v * dt));
        // マジロボの まほうで ぐにゃぐにゃ あばれる
        if (S.wild > 0 && nx > S.d.calm * TILE) { S.wild = 0; Snd.play("check"); note("じゅうたんが おちついた!"); }
        S.wt = (S.wt || 0) + dt;
        let wy = CRUISE + Math.sin(S.wt * 2) * 3;
        if (S.wild > 0) { S.wild = Math.min(1, S.wild + dt); wy = CRUISE + Math.sin(S.wt * 2.7) * 26 * S.wild; }
        const near = end - nx;
        if (near < 70) wy = 192 - (192 - wy) * Math.max(0, near / 70);
        ny += Math.max(-80 * dt, Math.min(80 * dt, wy - lf.y));
      }
      lf.dx = nx - lf.x; lf.dy = ny - lf.y; lf.x = nx; lf.y = ny;
      if (lf.go && nx < end && env.game.frame % 5 === 0) fn.sparkle(lf.x + Math.random() * 8, lf.y + 6, S.wild ? "#ff6ad8" : "#ffe14a");
    }

    function drawCarpet(lf) {
      const S = env.L.senya, x0 = Math.round(lf.x - env.L.cam), y0 = Math.round(lf.y);
      if (x0 > W || x0 < -60) return;
      const amp = S.wild ? 3 : lf.go ? 1.3 : 0;
      for (let k = 0; k < lf.w; k++) {
        const y = y0 + Math.round(Math.max(0, Math.sin(S.t * (S.wild ? 14 : 6) - k * 0.22) * amp));
        const c = k < 3 || k >= lf.w - 3 ? "#ffd23a" : (Math.floor(k / 6) % 2 ? "#d8306a" : "#a81e58");
        R(x0 + k, y - 1, 1, 8, O); R(x0 + k, y, 1, 6, c);
        R(x0 + k, y, 1, 1, "#ffe89a"); R(x0 + k, y + 5, 1, 1, "#ffd23a");
        const m = (k + 3) % 12; // ひしがた
        if (m > 3 && m < 9) R(x0 + k, y + 2 + (m === 6 ? 0 : 1) - (m === 6 ? 0 : 0), 1, m === 6 ? 3 : 1, "#8af0e8");
      }
      for (const k of [0, lf.w - 3]) for (let q = 0; q < 3; q++) R(x0 + k + q, y0 + 7, 1, 2 + (Math.floor(S.t * 8) + q) % 2, "#ffd23a"); // ふさ
    }

    // ---------------------------------------------------------------- 毎フレーム
    function note(text) { env.L.senya.note = { text, t: 2.2 }; }

    function openJar(j) {
      const L = env.L, S = L.senya;
      j.gone = true;
      Snd.play("brick");
      for (let k = 0; k < 8; k++) L.particles.push({ x: j.x, y: 182, vx: (Math.random() - 0.5) * 140, vy: -60 - Math.random() * 120, g: 600, t: 0, life: 0.6, color: k % 2 ? "#c86a3a" : "#e88a5a", size: 3 });
      if (j.what === "coin") { for (let k = 0; k < 3; k++) fn.addCoin(j.x - 16 + k * 8, 160 - k * 4); }
      else if (j.what === "gumi") {
        const e = fn.spawnEnemy("gumi", j.x - 8, 192);
        e.bandit = true; e.active = true; e.onGround = false; e.y -= 6; e.vy = -230;
        e.vx = env.player.x < j.x ? -34 : 34;
        fn.popup(j.x - 10, 160, "WA!");
      } else if (j.what === "key") { const k = S.keys.find((q) => q.hidden && !q.got); if (k) { k.hidden = false; k.x = j.x; k.y = 160; } }
    }

    function update(dt) {
      const L = env.L, S = L.senya, p = env.player, pc = p.x + p.w / 2;
      S.t += dt;
      if (L.shake > 0) L.shake -= dt;
      if (S.note && (S.note.t -= dt) <= 0) S.note = null;
      // マジロボ
      const lf = L.lifts.find((q) => q.axis === "carpet");
      if (lf && lf.go && !S.wizDone && !S.wiz && lf.x > S.d.wiz * TILE) { S.wiz = { t: 0, x: W + 30, y: 40 }; Snd.play("ufo"); }
      if (S.wiz) {
        const w = S.wiz; w.t += dt;
        if (w.t < 1) { w.x = W + 30 - 96 * (1 - (1 - w.t) ** 2); w.y = 46; }
        else if (w.t < 3) { w.y = 46 + Math.sin(w.t * 5) * 3; w.wave = w.t > 1.6; if (w.wave && env.game.frame % 2 === 0) { const u = Math.random(); fn.sparkle(L.cam + w.x - 30 + (lf.x + 24 - L.cam - w.x + 30) * u, w.y + (lf.y - w.y) * u, ["#ff6ad8", "#b06aff", "#ffe14a"][env.game.frame % 3]); } }
        else { w.wave = false; w.flip = true; w.x += 170 * dt; w.y -= 90 * dt; }
        if (w.t > 2.6 && !w.zap) { w.zap = true; S.wild = 0.05; Snd.play("kingRoar"); }
        if (w.t > 4.4) { S.wiz = null; S.wizDone = true; }
      }
      // つぼ: ふむと われる。とうぞくグミの つぼは ちかづくと ガタガタ → わっ!
      for (const j of S.jars) {
        if (j.gone) continue;
        const dx = Math.abs(j.x - pc);
        if (j.what === "gumi" && dx < 74 && p.y > 90) { j.shake += dt; if (j.shake > 0.55) { openJar(j); continue; } }
        if (dx < 15 && p.vy > 40 && p.y + p.h > 170 && p.y + p.h < 186) { openJar(j); p.vy = -230; p.jumping = false; p.onGround = false; }
      }
      // あいことばの 玉
      for (const k of S.keys) {
        if (k.got || k.hidden || Math.abs(k.x - pc) > 16 || Math.abs(k.y - p.y - p.h / 2) > 22) continue;
        k.got = true;
        env.game.senyaKeys[k.i] = true;
        Snd.play("powerup");
        for (let q = 0; q < 10; q++) fn.sparkle(k.x + (Math.random() - 0.5) * 24, k.y + (Math.random() - 0.5) * 24, KEY_COL[k.i]);
        const n = S.keys.filter((q) => q.got).length;
        note(n === 3 ? "あいことばが そろった! 「ひらけ!」" : "あいことばの 玉 " + n + " / 3");
      }
      // 石の とびら
      const D = S.door;
      if (D && D.open <= 0 && D.x - (p.x + p.w) < 26 && p.x < D.x) {
        if (S.keys.every((k) => k.got)) { D.open = 0.01; Snd.play("kingLand"); note("ひらけ、とびら!!"); L.shake = 0.5; }
        else if (!S.note) note("とびらが しまっている… 玉が 3つ いるポ");
      }
      if (D && D.open > 0 && D.open < 1) { D.open = Math.min(1, D.open + dt * 0.8); L.shake = 0.1; fn.puff(D.x + Math.random() * 32, 190, 1, "#d8c8a8"); }
      if (D && D.open > 0 && !D.clear) { // 下から じゅんに あく
        for (let y = 11; y >= 3; y--) if (D.open >= 1 || y * TILE >= 192 - D.open * 144) for (let x = 0; x < 2; x++) fn.setTile(S.d.door + x, y, T.EMPTY);
        D.clear = D.open >= 1;
      }
      // おたから → 大岩
      const C = S.chest;
      if (C && !C.open && Math.abs(C.x - pc) < 18 && p.y + p.h > 170) {
        C.open = true;
        for (let k = 0; k < 20; k++) fn.addCoin(C.x - 30 + (k % 7) * 9, 150 - Math.floor(k / 7) * 12);
        Snd.play("oneup");
        note("おたからだ! …ん? ゴゴゴゴ…");
        S.rock = { x: C.x - 90, y: 20, vy: 0, vx: 0, r: 22, a: 0, wait: 0.7, land: false };
      }
      if (S.rock) updateRock(S.rock, dt);
      // ランプ
      if (S.lamp && S.wishes < 0 && Math.abs(S.lamp.x - pc) < 16 && p.onGround) {
        S.wishes = 3;
        S.note = null;
        S.genie = { x: S.lamp.x, y: 120, t: 0 };
        p.vx = 0;
        for (let k = 0; k < 16; k++) fn.puff(S.lamp.x + (Math.random() - 0.5) * 30, 170 - Math.random() * 50, 1, k % 2 ? "#6ad8f0" : "#ffffff");
        Snd.play("star");
        S.talk = { i: 0, wait: 0.5, pages: heard ? [["また 会ったね ポポ!", "ねがいを 3つ かなえよう!"]] : [
          ["ボワワ〜ン!", "ランプの せいれい さんじょう!"],
          ["出してくれて ありがとう!", "ねがいを 3つ かなえよう!"],
          ["↑ を おすと", "ねがいを えらべるよ。"],
          ["まちの 水を 止めたのは", "ピラミッドに すみついた"],
          ["ギラミッドと いう", "まものの しわざだ…!"],
          ["そうそう、空の 上に", "ひみつの 入り口が あるらしい…"],
        ] };
        heard = true;
      }
      if (S.genie) {
        const g = S.genie; g.t += dt;
        const gx = p.x + p.w / 2 - p.facing * 26, gy = p.y - 26 + Math.sin(g.t * 2.4) * 4;
        g.x += (gx - g.x) * Math.min(1, dt * 4); g.y += (Math.max(24, gy) - g.y) * Math.min(1, dt * 4);
      }
      if (S.sleepT > 0) S.sleepT -= dt;
      if (S.jumpT > 0) { S.jumpT -= dt; if (env.game.frame % 3 === 0) fn.sparkle(p.x + Math.random() * p.w, p.y + p.h, "#8af0e8"); }
    }

    function updateRock(r, dt) {
      const L = env.L, p = env.player;
      if (r.wait > 0) { r.wait -= dt; L.shake = 0.1; return; }
      const floor = r.x < L.senya.d.rockEnd * TILE; // 小さい あなは のりこえて、さいごの 大きい あなに おちる
      if (!r.land || r.fall || !floor) {
        if (r.land && !r.fall) { r.fall = true; r.vy = 0; r.vx = 30; } // あなに ストンと おちる
        r.vy += 900 * dt; r.y += r.vy * dt; r.x += r.vx * dt;
        if (floor && !r.fall && r.y > 192 - r.r) { r.y = 192 - r.r; r.vy = 0; if (!r.land) { r.land = true; Snd.play("kingLand"); L.shake = 0.4; } }
        if (r.y > 300) { env.L.senya.rock = null; Snd.play("kingLand"); L.shake = 0.5; note("ふう… たすかった!"); return; }
      } else {
        // ポポとの あいだで はやさを かえる (ドキドキするけど、歩いても にげきれる)
        const gap = p.x - (r.x + r.r);
        const want = gap > 105 ? 165 : gap < 50 ? 76 : 100;
        r.vx += (want - r.vx) * Math.min(1, dt * 2);
        r.x += r.vx * dt; r.a += r.vx * dt / r.r;
        if (env.game.frame % 6 === 0) fn.puff(r.x - 10, 190, 1, "#d8c8a8");
        if (env.game.frame % 16 === 0) { L.shake = 0.08; Snd.play("bump"); }
        const fx = Math.floor((r.x + r.r - 2) / TILE);
        for (const ty of [10, 11]) if (fn.tileAt(fx, ty) === T.HARD) { fn.setTile(fx, ty, T.EMPTY); fn.debris(fx, ty); Snd.play("brick"); }
      }
      const qx = Math.max(p.x, Math.min(r.x, p.x + p.w)), qy = Math.max(p.y, Math.min(r.y, p.y + p.h));
      if ((qx - r.x) ** 2 + (qy - r.y) ** 2 < (r.r - 3) ** 2) fn.hurt(false);
    }

    // ---------------------------------------------------------------- お話と ねがいの メニュー (この 間は とまる)
    function modal(dt, tap) {
      const S = env.L.senya;
      const ok = Input.pressed("jump") || Input.pressed("start") || tap;
      if (S.talk) {
        S.t += dt; S.genie.t += dt;
        if (S.talk.wait > 0) S.talk.wait -= dt;
        else if (ok || Input.pressed("up")) { S.talk.i++; Snd.play("select"); if (S.talk.i >= S.talk.pages.length) S.talk = null; }
        return true;
      }
      if (S.menu) {
        S.t += dt; S.genie.t += dt;
        if (Input.pressed("right")) { S.menu.i = (S.menu.i + 1) % 3; Snd.play("select"); }
        if (Input.pressed("left")) { S.menu.i = (S.menu.i + 2) % 3; Snd.play("select"); }
        if (ok) { const id = WISHES[S.menu.i].id; S.menu = null; grant(id); } else if (Input.pressed("up") || Input.pressed("down") || Input.pressed("run")) S.menu = null;
        return true;
      }
      if (S.wishes >= 0 && Input.pressed("up")) {
        if (S.wishes > 0) { S.menu = { i: 0 }; Snd.play("appear"); return true; }
        note("ねがいは もう ぜんぶ つかったよ");
      }
      return false;
    }

    function grant(id) {
      const L = env.L, S = L.senya, p = env.player;
      if (id === "bridge") {
        // ポポの 前の あなを さがして 金の はしを かける
        const solid = (x) => fn.isSolid(fn.tileAt(x, 12));
        let x = Math.floor((p.x + p.w / 2) / TILE);
        const lim = x + 14;
        while (x < lim && solid(x)) x++;
        if (x >= lim) { note("ちかくに あなが ないみたい"); return; }
        while (x > 0 && !solid(x - 1)) x--;
        for (let k = 0; x < L.cols && !solid(x) && k < 20; x++, k++) { S.bridge.push({ x, t: -k * 0.05 }); fn.setTile(x, 12, T.CLOUD); }
        note("金の はしが かかった!");
      } else if (id === "sleep") { S.sleepT = 9; note("てきが ぐっすり ねむった!"); }
      else { S.jumpT = 10; note("いまなら 大ジャンプ できる!"); }
      S.wishes--;
      Snd.play("star");
      for (let k = 0; k < 14; k++) fn.sparkle(S.genie.x + (Math.random() - 0.5) * 50, S.genie.y + (Math.random() - 0.5) * 40, ["#ffe14a", "#8af0e8", "#ff9ad0"][k % 3]);
    }

    // ---------------------------------------------------------------- 絵
    function jarArt(x, y, glow) {
      ell(x, y - 9, 9, 10, O); ell(x, y - 9, 8, 9, "#c86a3a");
      R(x - 5, y - 21, 10, 5, O); R(x - 4, y - 20, 8, 3, "#e88a5a");
      R(x - 8, y - 11, 16, 2, "#ffd23a"); R(x - 5, y - 15, 2, 5, "#f0a878");
      if (glow) { const k = Math.floor(env.game.frame / 8) % 4; R(x - 1, y - 27 - k, 2, 2, "#ffe14a"); R(x + 5, y - 23 - k, 1, 1, "#ffffff"); }
    }

    function drawBack() {
      const L = env.L, S = L.senya, cam = L.cam;
      const vis = (x, m = 60) => x - cam > -m && x - cam < W + m;
      // たからの 山 (とびらの おく)
      if (S.chest && vis(S.chest.x, 260)) {
        for (const [dx, s] of [[-78, 14], [-46, 20], [34, 18], [62, 12]]) {
          const x = Math.round(S.chest.x + dx - cam);
          for (let k = 0; k < s; k++) { const w = Math.round((s - k) * 1.3); R(x - w - 1, 191 - k, w * 2 + 2, 1, O); R(x - w, 191 - k, w * 2, 1, (k * 7 + dx) % 5 === 0 ? "#fff0a0" : k % 3 ? "#ffc82a" : "#d89a18"); }
          R(x - 3, 186, 3, 3, "#ff5a7a"); R(x + 6, 188, 3, 2, "#5ad0ff");
        }
        const x = Math.round(S.chest.x - cam);
        R(x - 13, 175, 26, 17, O); R(x - 12, 180, 24, 11, "#8a4a28"); R(x - 12, 184, 24, 2, "#ffd23a"); R(x - 2, 182, 4, 5, "#ffd23a");
        if (S.chest.open) { R(x - 13, 165, 26, 8, O); R(x - 12, 166, 24, 6, "#6a3418"); R(x - 10, 176, 20, 4, "#ffe14a"); } else R(x - 12, 176, 24, 4, "#a8603a");
      }
      for (const j of S.jars) if (!j.gone && vis(j.x)) jarArt(Math.round(j.x - cam + (j.shake ? Math.sin(S.t * 50) * 2 : 0)), 192, j.what === "key");
      for (const k of S.keys) if (!k.got && !k.hidden && vis(k.x)) keyArt(Math.round(k.x - cam), Math.round(k.y + Math.sin(S.t * 3 + k.i) * 2), k.i);
      drawDoor(S, cam);
      for (const lf of L.lifts) if (lf.axis === "carpet") drawCarpet(lf);
      for (const b of S.bridge) { // 金の はし (くもの タイルの 上に かく)
        const x = Math.round(b.x * TILE - cam);
        if (x < -16 || x > W) continue;
        R(x, 192, 16, 8, O); R(x, 193, 16, 5, "#ffc82a"); R(x, 193, 16, 1, "#fff0a0"); R(x + 7, 194, 1, 4, "#b87a18"); R(x + 2, 188 - (Math.floor(S.t * 4 + b.x) % 3), 1, 1, "#ffffff");
      }
      if (S.lamp && S.wishes < 0 && vis(S.lamp.x)) lampArt(Math.round(S.lamp.x - cam), 190 + Math.round(Math.sin(S.t * 3)) - 2, true);
      if (S.rock && vis(S.rock.x)) drawRock(S.rock, cam);
    }

    function keyArt(x, y, i) {
      ell(x, y, 9, 9, O); ell(x, y, 8, 8, KEY_COL[i]);
      ctx.globalAlpha = 0.45; ell(x - 2, y - 3, 4, 3, "#ffffff"); ctx.globalAlpha = 1;
      jp(KEYS[i], x, y - 6, O, "center");
    }

    function drawDoor(S, cam) {
      const D = S.door;
      if (!D) return;
      const x = Math.round(D.x - cam);
      if (x < -60 || x > W + 60 || D.open >= 1) return;
      const up = Math.round(D.open * 144);
      ctx.save(); ctx.beginPath(); ctx.rect(x - 4, 48, 40, 144); ctx.clip();
      R(x - 2, 48 - up, 36, 144, O); R(x, 48 - up, 32, 143, "#a8906c"); R(x, 48 - up, 4, 143, "#d0b88c"); R(x + 28, 48 - up, 4, 143, "#7a6448");
      for (let y = 72; y < 190; y += 24) R(x, y - up, 32, 1, "#7a6448");
      // 目の もようと 3 つの くぼみ
      const ey = 84 - up; ell(x + 16, ey, 12, 7, O); ell(x + 16, ey, 10, 5, "#f0e0b8"); ell(x + 16, ey, 4, 4, S.keys.every((k) => k.got) ? "#ff3a5a" : "#4a3a28");
      S.keys.forEach((k, i) => { const y = 114 + i * 25 - up; if (k.got) keyArt(x + 16, y, i); else { ell(x + 16, y, 9, 9, O); ell(x + 16, y, 7, 7, "#5a4a38"); } });
      ctx.restore();
    }

    function drawRock(r, cam) {
      if (r.wait > 0) return;
      const x = Math.round(r.x - cam), y = Math.round(r.y);
      ell(x, y, r.r + 1, r.r + 1, O); ell(x, y, r.r, r.r, "#9a8468"); ell(x - 3, y - 4, r.r - 6, r.r - 7, "#b8a080");
      ctx.save(); ctx.translate(x, y); ctx.rotate(r.a);
      ctx.fillStyle = "#6a5844"; ctx.fillRect(-14, -3, 9, 2); ctx.fillRect(-7, -1, 2, 7); ctx.fillRect(6, -13, 2, 8); ctx.fillRect(7, -7, 7, 2); ctx.fillRect(3, 9, 10, 2);
      ctx.restore();
    }

    function lampArt(x, y, glow) {
      if (glow) { ctx.globalAlpha = 0.25 + Math.sin(env.game.frame * 0.1) * 0.1; ell(x, y - 6, 20, 14, "#ffe89a"); ctx.globalAlpha = 1; }
      ell(x, y - 5, 10, 5, O); ell(x, y - 5, 9, 4, "#ffc82a"); R(x - 6, y - 7, 8, 1, "#fff0a0");
      R(x + 8, y - 9, 6, 3, O); R(x + 8, y - 8, 5, 1, "#ffc82a"); R(x + 12, y - 11, 3, 3, O); R(x + 13, y - 10, 1, 1, "#ffe14a"); // くち
      R(x - 14, y - 9, 6, 7, O); R(x - 12, y - 7, 3, 3, "#1a1030"); R(x - 13, y - 8, 4, 1, "#ffc82a"); // とって
      R(x - 5, y - 1, 10, 3, O); R(x - 4, y - 1, 8, 1, "#d89a18"); R(x - 2, y - 12, 4, 3, O); R(x - 1, y - 11, 2, 1, "#ff5a7a");
    }

    // ランプの せいれい: 水いろの 1 つ目。下は けむりの しっぽ、金の うでわと ターバン
    function genieArt(x, y, t) {
      x = Math.round(x); y = Math.round(y);
      for (let k = 0; k < 20; k++) { // けむり
        const w = Math.max(1, Math.round(9 * (1 - k / 20))), dx = Math.sin(t * 4 + k * 0.4) * k * 0.28;
        R(x - w + dx - 1, y + 5 + k, w * 2 + 2, 1, O); R(x - w + dx, y + 5 + k, w * 2, 1, k % 5 === 4 ? "#a8f0ff" : "#4ab8d8");
      }
      ctx.drawImage(A.popoFrame("idle", "senyaGenie", GENIE_PAL), 0, 0, 32, 22, x - 16, y - 16, 32, 22);
      turban(x, y - 14, "#7a3ac8", "#ff5a7a");
      R(x - 14, y + 1, 5, 3, O); R(x - 13, y + 1, 3, 2, "#ffc82a"); R(x + 9, y + 1, 5, 3, O); R(x + 10, y + 1, 3, 2, "#ffc82a");
    }
    function turban(x, y, col, gem) {
      R(x - 8, y - 2, 16, 7, O); R(x - 6, y - 5, 12, 4, O); R(x - 7, y - 1, 14, 5, col); R(x - 5, y - 4, 10, 3, col);
      R(x - 6, y, 5, 1, "#ffffff"); R(x + 1, y + 2, 6, 1, "#ffffff"); R(x - 1, y - 1, 3, 4, O); R(x, y, 1, 2, gem); R(x, y - 8, 1, 4, O); R(x - 1, y - 9, 3, 3, "#ffd23a");
    }

    function drawFront() {
      const L = env.L, S = L.senya, cam = L.cam;
      for (const e of L.enemies) {
        if (!e.alive || !e.active) continue;
        const x = Math.round(e.x + e.w / 2 - cam), y = Math.round(e.y);
        if (e.bandit && e.state === "walk") { R(x - 8, y - 2, 16, 4, O); R(x - 7, y - 1, 14, 2, "#7a3ac8"); R(e.vx > 0 ? x - 11 : x + 7, y, 4, 3, "#7a3ac8"); }
        if (S.sleepT > 0 && e.state !== "dead" && e.state !== "flat") { const q = (S.t * 0.8 + e.x * 0.01) % 1; ctx.globalAlpha = 1 - q; jp("Z", x + q * 8, y - 12 - q * 12, "#ffffff"); ctx.globalAlpha = 1; }
      }
      if (S.genie) genieArt(S.genie.x - cam, S.genie.y, S.genie.t);
      if (S.wiz) {
        fn.drawMajirobo(Math.round(S.wiz.x), Math.round(S.wiz.y), !S.wiz.flip, S.wiz.wave);
        if (S.wiz.t > 1 && S.wiz.t < 3) fn.sayBubble(["マジロボ", "ケケケ! じゅうたんよ、", "ぐにゃぐにゃに なれ〜!"], S.wiz.x - 60, S.wiz.y + 60, "#8a3ad8", true, S.wiz.x);
      }
      if (S.talk && S.talk.wait <= 0) {
        fn.sayBubble(["ランプの せいれい", ...S.talk.pages[S.talk.i]], S.genie.x - cam, S.genie.y - 46 < 44 ? S.genie.y + 62 : S.genie.y - 46, "#2a88b8", S.genie.y - 46 < 44, S.genie.x - cam);
      }
    }

    function drawHud() {
      const S = env.L.senya;
      const got = S.keys.filter((k) => k.got).length;
      if (S.door && got > 0 && S.door.open < 1) S.keys.forEach((k, i) => { if (k.got) keyArt(150 + i * 22, 34, i); });
      if (S.wishes >= 0) { // ランプと のこりの ねがい
        lampArt(22, 42, false);
        A.drawText(ctx, "×" + S.wishes, 38, 34, "#ffffff", { outline: O });
        if (S.wishes > 0) jp("↑ ねがい", 60, 31, "#ffe08a");
        if (S.jumpT > 0) { R(8, 50, 62, 5, O); R(9, 51, Math.round(60 * S.jumpT / 10), 3, "#8af0e8"); }
        if (S.sleepT > 0) { R(8, 57, 62, 5, O); R(9, 58, Math.round(60 * S.sleepT / 9), 3, "#c8a0ff"); }
      }
      if (S.note && !S.menu && !S.talk) {
        ctx.font = FONT;
        const w = Math.ceil(ctx.measureText(S.note.text).width) + 16;
        R(W / 2 - w / 2 - 1, 61, w + 2, 20, O); R(W / 2 - w / 2, 62, w, 18, "#2a1a50");
        jp(S.note.text, W / 2, 65, "#ffe08a", "center");
      }
      if (S.menu) {
        R(0, 0, W, H, "rgba(16,8,40,0.55)");
        jp("ねがいを どうぞ (のこり " + S.wishes + ")", W / 2, 44, "#ffe08a", "center");
        WISHES.forEach((w, i) => {
          const x = 10 + i * 123, on = S.menu.i === i, y = on ? 66 : 70;
          R(x - 1, y - 1, 120, 78, on ? "#ffd23a" : O); R(x, y, 118, 76, on ? "#3a2470" : "#241748");
          wishIcon(w.id, x + 59, y + 40);
          jp(w.name, x + 59, y + 57, on ? "#ffffff" : "#a89ac8", "center");
        });
        jp(WISHES[S.menu.i].hint, W / 2, 154, "#ffffff", "center");
        jp("← → えらぶ   A きめる   ↑ やめる", W / 2, 174, "#c8b8f0", "center");
      }
    }
    function wishIcon(id, x, y) {
      if (id === "bridge") { R(x - 26, y, 12, 10, "#c8986a"); R(x + 14, y, 12, 10, "#c8986a"); R(x - 15, y - 2, 30, 5, O); R(x - 14, y - 1, 28, 3, "#ffc82a"); for (let k = -12; k < 14; k += 6) R(x + k, y - 10 + Math.abs(k) * 0.3, 1, 9, "#fff0a0"); }
      else if (id === "sleep") { ell(x, y, 11, 9, O); ell(x, y, 10, 8, "#3ac8b8"); R(x - 6, y - 1, 4, 1, O); R(x + 2, y - 1, 4, 1, O); jp("Z", x + 11, y - 20, "#ffffff"); jp("z", x + 20, y - 26, "#ffffff"); }
      else { ctx.drawImage(A.popoFrame("jump", "normal", null), x - 16, y - 32, 32, 32); for (let k = 0; k < 3; k++) R(x - 8 + k * 7, y + 2, 2, 8 - k % 2 * 3, "#8af0e8"); }
    }

    // ひみつの ゴールの むこうに 見える アラビアンな お城 (とびらの まんなかは 左から 40)
    let palace = null;
    function palaceArt() {
      if (palace) return palace;
      const c = document.createElement("canvas"); c.width = 104; c.height = 130;
      const g = c.getContext("2d");
      const r = (x, y, w, h, col) => { g.fillStyle = col; g.fillRect(x, y, w, h); };
      const dome = (cx, by, rr, col, hi) => { // たまねぎの やね
        for (let k = 0; k < rr * 2; k++) {
          const u = k / (rr * 2), w = Math.round(rr * (u < 0.55 ? Math.sin((u / 0.55) * 1.3 + 0.5) * 1.02 : Math.pow(1 - (u - 0.55) / 0.45, 1.25)));
          r(cx - w - 1, by - k, w * 2 + 2, 1, O); r(cx - w, by - k, w * 2, 1, col); r(cx - Math.round(w * 0.6), by - k, Math.max(1, Math.round(w * 0.3)), 1, hi);
        }
        r(cx - 1, by - rr * 2 - 7, 2, 8, "#ffd23a"); r(cx - 2, by - rr * 2 - 5, 4, 2, "#ffd23a");
      };
      const tower = (x, w, h) => { r(x - 1, 129 - h, w + 2, h + 1, O); r(x, 130 - h, w, h, "#f4e4d0"); r(x + w - 3, 130 - h, 3, h, "#d0b098"); r(x, 130 - h, w, 3, "#ffc82a"); };
      tower(4, 14, 76); dome(11, 53, 9, "#3a8ae0", "#a8d8ff");
      tower(84, 14, 76); dome(91, 53, 9, "#3a8ae0", "#a8d8ff");
      tower(20, 62, 58); dome(51, 71, 20, "#8a4ad8", "#d0a8ff");
      const arch = (cx, by, w, h, col) => { for (const q of [1, 0]) { g.fillStyle = q ? O : col; g.beginPath(); g.ellipse(cx, by - h + w / 2, w / 2 + q, w / 2 + q, 0, Math.PI, 0); g.fill(); g.fillRect(cx - w / 2 - q, by - h + w / 2, w + q * 2, h - w / 2); } };
      arch(40, 130, 18, 34, "#1a1030"); arch(66, 118, 8, 16, "#ffe08a"); arch(11, 92, 6, 12, "#ffe08a"); arch(91, 92, 6, 12, "#ffe08a");
      for (let k = 0; k < 8; k++) r(24 + k * 7, 78, 4, 4, k % 2 ? "#3ac8b8" : "#ff5a7a");
      palace = c; return c;
    }

    return { init, update, modal, moveCarpet, drawBack, drawFront, drawHud, genieArt, turban, lampArt, palaceArt };
  }

  window.PopoSenya = { create };
})();
