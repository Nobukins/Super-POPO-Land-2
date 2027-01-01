// ポポランドII の 登場キャラクター一覧 (名前つき) を assets/characters.png に書き出す。
//   node tools/export_characters.js
// ふつうの 敵と オバケ・ボスは、ゲームの 描画そのもの (game.js の drawEnemies など) で 1 ぴきずつ 描いて 切り抜く。
// ゲーム本体は変えずに、読み込み時に game.js へ書き出し用のフックを差し込んでいる。
const path = require("path");
const fs = require("fs");
const { chromium } = require("playwright");
const ROOT = path.resolve(__dirname, "..");
(async () => {
  const b = await chromium.launch(); const p = await b.newPage();
  const errs = []; p.on("pageerror", e => errs.push(String(e.stack)));
  await p.route("**/js/game.js*", async (route) => {
    let body = fs.readFileSync(path.join(ROOT, "js", "game.js"), "utf8");
    body = body.replace("window.PopoGame = { game,", "window.PopoGame = { _cast: { drawEnemies, drawIceKing, drawSun, sunInit, L: () => L }, game,");
    await route.fulfill({ contentType: "text/javascript", body });
  });
  await p.goto("file://" + path.join(ROOT, "index.html")); await p.waitForTimeout(300);
  const url = await p.evaluate(async () => {
    await document.fonts.load('16px "IPAGothic"');
    const A = PopoArt, G = PopoGame, C = G._cast, P = PopoChars;
    const mk = (w, h, fn) => { const c = document.createElement("canvas"); c.width = w; c.height = h; const g = c.getContext("2d"); g.imageSmoothingEnabled = false; fn && fn(g); return c; };
    const cv = document.getElementById("game"), gx = cv.getContext("2d"), CW = cv.width, CH = cv.height;
    // ゲーム画面に 描いたものを、すきまを のぞいて 切り抜く
    const grab = () => {
      const d = gx.getImageData(0, 0, CW, CH).data;
      let x0 = CW, y0 = CH, x1 = -1, y1 = -1;
      for (let y = 0; y < CH; y++) for (let x = 0; x < CW; x++) if (d[(y * CW + x) * 4 + 3] > 8) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
      if (x1 < 0) return null;
      const w = x1 - x0 + 1, h = y1 - y0 + 1;
      return mk(w, h, (g) => g.drawImage(cv, x0, y0, w, h, 0, 0, w, h));
    };
    const blank = () => { gx.setTransform(1, 0, 0, 1, 0, 0); gx.globalAlpha = 1; gx.clearRect(0, 0, CW, CH); };
    const stage = (name) => {
      for (let i = 0; i < 40; i++) { G.newGame(); G.loadLevel(i, false); G.game.paused = true; if (C.L().name === name) return C.L(); }
      throw new Error("stage not found: " + name);
    };
    // ステージの 中の 敵を 1 ぴきだけ のこして 描く
    const foe = (stageName, match) => {
      const L = stage(stageName);
      const e = L.enemies.find(match);
      if (!e) throw new Error("enemy not found in " + stageName);
      e.active = true; e.t = 0;
      L.enemies.length = 0; L.enemies.push(e);
      L.cam = Math.max(0, e.x - 120);
      blank(); C.drawEnemies();
      return grab();
    };
    const type = (t) => (e) => e.type === t && !e.four;
    const iceKing = () => { stage("3-6"); blank(); C.drawIceKing({ t: 0, maxHp: 3, hp: 3, state: "walk", flash: 0, facing: -1, w: 44, h: 40 }, 80, 70); return grab(); };
    const sun = () => { const L = stage("4-3"); L.sun = C.sunInit(true); L.sun.sx = 90; L.sun.y = 80; blank(); C.drawSun(); return grab(); };
    const K = A.gumiKingFrames()[0].walk1.l;
    const J = A.kurageFrames();
    const S = A.seaFrames();
    const sections = [
      ["主人公", [[A.popoFrame("idle"), "ポポ", 3], [A.popoFrame("right1"), "ダッシュ", 3], [A.popoFrame("jump"), "ジャンプ", 3], [A.popoFrame("crouch"), "しゃがみ", 3]]],
      ["アイテム", [[A.berry(), "ポポベリー", 4], [A.stars()[0], "スター", 4]]],
      ["ワールド 1  ポポの丘", [[foe("1-1", type("gumi")), "グミ", 4], [foe("1-1", type("toge")), "トゲ", 4], [P.img("nise", 0), "ニセブロック", 3], [K, "ボス グミキング", 5]]],
      ["ワールド 2  ポポ諸島", [[J.soft1, "ぷるクラゲ", 3], [foe("2-2", type("pata")), "パタ", 4], [S.ikaPink[0], "ピカイカ", 4], [S.goggle[0].l, "ゴーグルン", 4]]],
      ["ワールド 3  ポポゆきやま", [
        [foe("3-1", type("gumi")), "グミ", 4], [foe("3-2", type("kara")), "カラ", 4], [foe("3-1", type("toge")), "トゲ", 4], [foe("3-2", type("pata")), "パタ", 4],
        [foe("3-2", type("karatree")), "カラツリー", 3], [foe("3-2", type("gumicat")), "グミウィール キャタピラー", 3], [foe("3-6", type("hovertoge")), "ホバートゲ", 3],
        [foe("3-3", type("yurei")), "ふわふわおばけ", 4], [foe("3-3", type("chochin")), "ちょうちんおばけ", 4], [foe("3-3", type("karakasa")), "からかさおばけ", 4],
        [iceKing(), "ボス アイスキング", 2],
      ]],
      ["ワールド 4  ポポさばく", [[foe("4-1", type("saboru")), "サボール", 3], [foe("4-1", (e) => e.four), "ヨツカラ", 3], [sun(), "ボス サン", 2]]],
      ["わるもの", [[P.img("dokurobom", 0), "ドクロボム", 3]]],
    ];
    const W = 1100, pad = 24, cellGap = 28;
    let y = 90; const placed = [];
    for (const [title, items] of sections) {
      y += 34;
      const ty = y - 34 + 2; // 見出しは この グループの いちばん 上に
      let x = pad + 10, rowH = 0;
      for (const [img, name, s] of items) {
        if (!img) continue;
        const w = img.width * s, h = img.height * s;
        const cw = Math.max(w, 120);
        if (x + cw > W - pad) { x = pad + 10; y += rowH + 40; rowH = 0; }
        placed.push({ img, name, x: x + (cw - w) / 2, y, w, h, cx: x + cw / 2 });
        x += cw + cellGap; rowH = Math.max(rowH, h);
      }
      placed.push({ title, ty });
      y += rowH + 56;
    }
    const H = y + 10;
    return mk(W, H, (g) => {
      g.fillStyle = "#1a1430"; g.fillRect(0, 0, W, H);
      g.font = 'bold 34px "IPAGothic"'; g.fillStyle = "#ff69b4"; g.textAlign = "center";
      g.fillText("スーパーポポランドII キャラクター大集合", W / 2, 56);
      for (const it of placed) {
        if (it.title) {
          g.textAlign = "left"; g.font = 'bold 20px "IPAGothic"'; g.fillStyle = "#ffd23a";
          g.fillText(it.title, pad, it.ty + 20);
          g.fillStyle = "#3a3060"; g.fillRect(pad, it.ty + 28, W - pad * 2, 2);
          continue;
        }
        g.drawImage(it.img, it.x, it.y, it.w, it.h);
        g.textAlign = "center"; g.font = '16px "IPAGothic"'; g.fillStyle = "#ffffff";
        g.fillText(it.name, it.cx, it.y + it.h + 22);
      }
    }).toDataURL();
  });
  require("fs").writeFileSync(path.join(ROOT, "assets", "characters.png"), Buffer.from(url.split(",")[1], "base64"));
  if (errs.length) { console.error(errs.join("\n")); process.exit(1); }
  console.log("wrote assets/characters.png");
  await b.close();
})();
