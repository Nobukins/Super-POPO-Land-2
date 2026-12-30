// キャラ大ずかん: ゲームの 絵を そのまま つかって、ぜんぶの キャラを 1 まいの 画像に する
// 使い方: node tools/make_character_sheet.js → assets/characters_all.png
// (ゲームの 中の かく関数を よぶため、js/ を 一時フォルダに コピーして「のぞき穴」を つけて から ひらく)
const fs = require("fs"), os = require("os"), path = require("path");
const { chromium } = require("playwright");
const ROOT = path.join(__dirname, "..");

(async () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "popo-sheet-"));
  for (const f of ["index.html", "style.css"]) fs.copyFileSync(path.join(ROOT, f), path.join(tmp, f));
  fs.cpSync(path.join(ROOT, "assets", "favicon.png"), path.join(tmp, "assets", "favicon.png"));
  fs.mkdirSync(path.join(tmp, "js"));
  for (const f of fs.readdirSync(path.join(ROOT, "js"))) {
    let s = fs.readFileSync(path.join(ROOT, "js", f), "utf8");
    const at = f === "game.js" ? s.indexOf("  window.PopoGame = {") : s.lastIndexOf("\n    return {");
    if (at > 0) s = s.slice(0, at) + "\n;(window.PEEK = window.PEEK || {})[" + JSON.stringify(f.replace(".js", "")) + "] = (q) => eval(q);\n" + s.slice(at);
    fs.writeFileSync(path.join(tmp, "js", f), s);
  }
  const browser = await chromium.launch(), page = await browser.newPage({ viewport: { width: 900, height: 600 } });
  page.on("pageerror", (e) => console.log("ERR", String(e)));
  await page.goto("file://" + path.join(tmp, "index.html"));
  await page.waitForTimeout(500);
  const out = await page.evaluate(() => {
    window.requestAnimationFrame = () => 0;
    const G = window.PopoGame, A = window.PopoArt, E = window.PEEK, g = E.game, bad = [];
    const cv = document.getElementById("game"), ctx = cv.getContext("2d"), W = cv.width, H = cv.height;
    const lev = (n) => { G.game.levelIndex = window.PopoLevels.byName(n); G.game.checkpoint = null; G.loadLevel(G.game.levelIndex); G.game.mode = "play"; G.level.cam = 0; G.game.frame = 60; };
    const trim = (c) => { // まわりの すきまを とる
      const w = c.width, h = c.height, d = c.getContext("2d").getImageData(0, 0, w, h).data; let x0 = w, y0 = h, x1 = -1, y1 = -1;
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (d[(y * w + x) * 4 + 3] > 90) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
      if (x1 < 0) return null;
      const o = document.createElement("canvas"); o.width = x1 - x0 + 1; o.height = y1 - y0 + 1; const u = o.getContext("2d"); u.drawImage(c, -x0, -y0);
      const m = u.getImageData(0, 0, o.width, o.height); for (let i = 3; i < m.data.length; i += 4) if (m.data[i] < 90) m.data[i] = 0; // ぼんやりした ひかりは けす
      u.putImageData(m, 0, 0); return o;
    };
    const shot = (fn) => { // ゲームの 画面に かいて、切りとる
      ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1; ctx.clearRect(0, 0, W, H); ctx.imageSmoothingEnabled = false; ctx.save(); fn(); ctx.restore();
      const c = document.createElement("canvas"); c.width = W; c.height = H; c.getContext("2d").drawImage(cv, 0, 0); return trim(c);
    };
    const list = []; let sec;
    const S = (title, col) => { sec = { title, col, items: [] }; list.push(sec); };
    const add = (name, make, note) => { try { const c = make(); if (!c) throw new Error("空っぽ"); sec.items.push({ name, c, note }); } catch (e) { bad.push(name + ": " + e.message); } };
    const D = (name, fn, note) => add(name, () => shot(fn), note);
    const im = (i) => () => ctx.drawImage(i, 60, 40);
    const C = (name, id, flip) => D(name, im(PopoChars.img(id, 0, !!flip)));
    const popo = (f, pal, key) => A.popoFrame(f, key || "normal", pal || null);

    // ---------------------------------------------------------------- 主人公と なかま
    lev("1-4");
    S("主人公と なかまたち", "#ff69b4");
    D("ポポ", im(popo("idle")));
    D("ポポ (ジャンプ)", im(popo("jump")));
    D("ポポUFO", () => { ctx.drawImage(popo("idle"), 98, 70); g("drawUfo")({ x: 100, y: 96 }, false); });
    C("タコちゃん", "tako");
    C("トサカピヨ", "piyo_big"); C("子どもの トサカピヨ", "piyo_small");
    C("ワニカー", "wanicar", true); C("クッキー", "cookie"); C("タキビー", "takibee");
    { const s = G.sunamachi; s.open(); s.state.cam = 0; D("オハナーちゃん\nと カビーン", () => E.sunamachi("ohana")(190, false)); D("ラクダ", () => E.sunamachi("camel")(190, false)); }
    lev("4-4"); D("ランプの せいれい", () => E.senya("genieArt")(190, 100, 1));
    { lev("3-3"); const b = { x: 190, y: 110, t: 1, face: 1, happy: true, joy: 9 }; D("バケ", () => { G.level.bake = b; const l = G.level.lantern; G.level.lantern = null; g("drawBake")(); G.level.lantern = l; G.level.bake = null; }); }
    localStorage.setItem("popo2.w5done", "6"); G.kumomura.open();
    D("もこもこ大王", () => E.kumomura("drawNpc")({ ...G.kumomura.npcs.find((n) => n.kind === "moko"), cx: 190 }));
    C("パタ (メス)", "pata2");
    lev("4-3"); { const sun = (st) => () => { const s = G.level.sun || (G.level.sun = {}); Object.assign(s, { state: st, t: 1, sx: 190, y: 100, heat: 0 }); g("drawSun")(); }; D("サン", sun("calm")); }

    // ---------------------------------------------------------------- ポポランド 1
    const foes = (v, names) => { const e = A.buildEnemies(v); ["gumi", "kara", "toge", "pata"].forEach((k, i) => names[i] && D(names[i], im(e[k][0].l))); };
    S("ポポランド1の 敵: ふつう", "#5ad890"); foes(undefined, ["グミ", "カラ", "トゲ", "パタ"]);
    S("ポポランド1の 敵: 毒沼", "#b070e0"); foes("swamp", ["ドクグミ", "コケカラ", "ドクトゲ", "カパタ"]);
    S("ポポランド1の 敵: 溶岩の お城", "#ff8a3a"); foes("lava", ["マグマグミ", "ヨウガンカラ", "ホノオトゲ", "ヒパタ"]);
    S("ポポランド1の 敵: 宇宙", "#6ad0ff"); { const e = A.buildSpaceEnemies(); [["gumi", "グミ・アストロ"], ["kara", "カラ・ソーサー"], ["toge", "トゲ・メテオ"], ["pata", "パタ・ジェット"]].forEach(([k, n]) => D(n, im(e[k][0].l))); }
    S("ポポランド1の ボス", "#ff5a5a");
    D("キングメテオ", () => g("drawMeteorKing")(150, 80, 64, 0, false)); D("キングメテオ\n(ひえた とき)", () => g("drawMeteorKing")(150, 80, 64, 0, true));
    D("メカキングメテオ", () => { const m = A.ringedBoss(A.mechaMeteorFrames().map((f) => f.l || f), 96, "#5ad8ff", "#e8ffff")[0]; ctx.drawImage(m.l || m, 60, 60); });

    // ---------------------------------------------------------------- ポポランド II
    S("ワールド1 ポポむらの まわり", "#8ae06a");
    lev("1-2"); D("ニセブロック", () => { const n = G.level.nises[0] || {}; const all = G.level.nises; G.level.nises = [{ ...n, x: 190, y: 100, state: "run", t: 0, dir: -1 }]; g("drawNises")(); G.level.nises = all; });
    C("グミウィール", "gumiwheel");
    lev("1-4"); { const ride = (type) => () => { const R = G.level.ride, k = { f: R.foes, m: R.mode, p: R.powers, s: R.shots, t: R.tanes, y: R.ufo.y }; Object.assign(R, { mode: "leave", powers: [], shots: [], tanes: [], foes: [{ type, x: 190, y: 100, w: 14, h: 14, t: 0, vx: -1, alive: true, active: true, hitT: 0 }] }); R.ufo.y = -90; g("drawRide")(); Object.assign(R, { foes: k.f, mode: k.m, powers: k.p, shots: k.s, tanes: k.t }); R.ufo.y = k.y; }; D("そらグミ", ride("s")); D("タネはきグミ", ride("h")); }
    S("ワールド2 ポポ諸島", "#5ac8f0");
    D("カモメパタ", im(A.buildEnemies("beach").pata[0].l));
    { const k = A.kurageFrames(); D("ぷるクラゲ", im(k.soft1)); D("ぷるクラゲ (トゲ)", im(k.spike1)); const s = A.seaFrames(); D("ピカイカ", im(s.ikaPink[0])); D("ゴーグルン", im(s.goggle[0].l)); }
    lev("2-2"); D("うきわグミ", () => { const L = G.level, u = L.ukis; L.ukis = [{ x: 190, y: 100, t: 0, vx: -1, state: "float" }]; g("drawUkis")(); L.ukis = u; });
    C("ボム", "bomb");
    lev("2-3"); { const sf = E.onsen ? window.PEEK.surf : null; G.level.cam = 0; const foe = (type) => () => window.PEEK.surf("foe")({ type, t: 0, y: 110, st: "ok", ang: 0 }, 190); D("サーファーカラ", foe("kara")); D("おおなみ ザブーン", () => { ctx.save(); ctx.translate(150, 60); ctx.scale(0.42, 0.42); ctx.translate(70, 0); window.PEEK.surf("bigWave")(60, 140, 0, 1, false); ctx.restore(); }); D("トゲブイ", () => window.PEEK.surf("bui")({ t: 0, y: 108 }, 190)); }
    lev("2-4"); { const S = G.level.senkan, sk = window.PEEK.senkan; G.level.cam = 0; D("ハナビー", () => sk("drawHanabi")(190, 118, 0, "ok")); D("スパーク (黄色)", () => sk("drawSpark")(190, 100, 0, "yellow")); D("スパーク (緑)", () => sk("drawSpark")(190, 100, 0, "green")); D("小ほうだい", () => sk("drawFoe")({ type: "gun", t: 0, fy: 118, st: "ok" }, 190)); D("ドッカーン たいしょう", () => { const B = { ...S.boss, x: 200, fy: 130, st: "wait" }; sk("drawBoss")(S, B, 0); }); }
    lev("2-5"); D("ポポ せんすいかん", () => window.PEEK_SENSUI.submarine(190, 100, 1, 0));
    D("アンコウ", () => window.PEEK_SENSUI.angler(190, 100, -1, 0)); D("ウツボ", () => { const e = window.PEEK_UMI.eel(190, 66, 1); e.st = "bite"; e.out = 50; window.PEEK_UMI.eelDraw(e, 0); });
    D("ウニボン", () => window.PEEK_UMI.uniDraw(window.PEEK_UMI.uni(190, 112), 0)); D("ウニボン (つるつる)", () => { const u = window.PEEK_UMI.uni(190, 112); u.st = "bald"; window.PEEK_UMI.uniDraw(u, 0); }); D("タコツボ グミ", () => { ctx.drawImage(A.buildEnemies(undefined).gumi[0].l, 182, 96); window.PEEK_UMI.pot(182, 96); }); D("プロペットン", () => window.PEEK_UMI.prop(190, 100, 0)); D("クレイン軍の きらい", () => window.PEEK_SENSUI.mine(190, 100, 0));
    S("ワールド3 ポポゆきやま", "#a8d8ff");
    { const e = A.buildEnemies("snow"); D("ユキグミ", im(e.gumi[0].l)); D("ユキカラ", im(e.kara[0].l)); D("コオリトゲ", im(e.toge[0].l)); D("ユキパタ", im(e.pata[0].l)); }
    C("カラツリー", "karatree"); C("グミウィール\nキャタピラー", "gumicat"); C("ホバートゲ", "hovertoge");
    lev("3-3"); for (const [t, n, h] of [["yurei", "ふわふわおばけ", 16], ["chochin", "ちょうちんおばけ", 18], ["karakasa", "からかさおばけ", 24]]) D(n, () => { const e = { type: t, x: 190, y: 100, w: 15, h, t: 0.3, vx: -1, vy: 0, face: -1, state: "walk", wait: 1, onGround: true, alive: true, home: 190, a: 1 }; const f = g("yureiAlpha"); g("yureiAlpha = () => 1.08"); g("drawObake")(e, 0); window.__f = f; g("yureiAlpha = window.__f"); });
    S("ワールド4 ポポさばく", "#ffc85a");
    C("サボール", "saboru"); D("ヨツカラ", () => ctx.drawImage(g("yotsuImg")(0, false), 60, 60));
    D("マジロボ", () => g("drawMajirobo")(190, 110, false, 0));
    D("おこった サン", () => { G.level.sun = { state: "chase", t: 1, sx: 190, y: 100, heat: 0, fire: [] }; g("drawSun")(); });
    S("ワールド5 ポポそらじま", "#8ab8ff");
    lev("5-3"); D("ゴロゴロ雲", () => E.goro("drawFoe")({ type: "g", hp: 6, max: 6, t: 1, x: 190, y: 90, hitT: 0 }, 190, 90));
    C("ロケットン", "rocketon"); D("ロケッター", im(E.dogfight("longImg")(0)));
    D("ドッグファイター", im(E.dogfight("planeImg")(0, -1))); D("ブリンプ", im(E.dogfight("blimpImg")(-1, false, 0)));
    C("パラグミ", "paragumi"); C("ゼロワン", "zeroone"); C("ドクロボム", "dokurobom"); D("クレインぐんの\n大ゆそうき", im(E.yusouki("planeImg")()));

    S("ワールド6 ポポジャングル", "#6ad870");
    C("ジェットカラ", "jetkara");
    C("ズドンブロック", "zudon"); C("DJ", "dj"); C("ゼロツー", "zerotwo"); C("タンカー", "tanker");
    D("おばけフラワー", () => g("obake").flower(192, 112, { t: 0, magic: false, mood: "calm" })); D("おばけフラワー (まほう)", () => g("obake").flower(192, 112, { t: 0 }));
    D("はらぺこワニカー", im(E.kawa("waniImg")(true, 0)));
    D("おおワニカー", () => { const m = E.kawa("waniImg")(true, 8); ctx.drawImage(m, 60, 40, m.width * 3, m.height * 3); });

    S("ワールド7 ポポかざん", "#ff8a4a");
    D("ホネウオ", () => { lev("7-2"); G.level.cam = 0; E.onsen("drawFish")({ x: 190, y: 100, row: 90, dir: -1, t: 0.1, a: 0, st: "jump" }); });
    { const yu = (pal, n) => () => { ctx.drawImage(A.popoFrame("idle", "yu" + n, pal), 174, 84, 32, 32); E.onsen("towel")(190, 84); }; D("おんせんの ポポ", yu({ 0: "#7ac8ff", 2: "#3a7ac8" }, "blue")); D("おんせんの ポポ", yu({ 0: "#ffe06a", 2: "#d09a20" }, "yellow")); }
    D("おんせんの グミ", () => { ctx.drawImage(A.buildEnemies(undefined).gumi[0].l, 182, 92); E.onsen("towel")(190, 91); });
    lev("7-3"); { const kz = window.PEEK.kouzan; G.level.cam = 0; D("トロッコの ポポ", () => { ctx.save(); kz("cart")(190, 118, 0, "#ff69b4", "#ffb0d8", "#c83a80", () => { ctx.drawImage(A.popoFrame("idle"), -16, -42, 32, 32); kz("helmet")(-29); }); ctx.restore(); }); D("トロッコの ボム", () => kz("foeCart")("bomb", 190, 118, 0, 0)); D("トロッコの ハナビー", () => kz("foeCart")("hanabi", 190, 118, 0, 0)); D("こうざんの ゼロワン", () => kz("worker")(196, 118, 0.2, window.PopoChars.img("zeroone", 0, false))); }
    lev("7-4"); { const yo = window.PEEK.yogan; G.level.cam = 0; const ice = (w) => A.popoFrame("idle", w ? "iceshine" : "ice", w ? { 0: "#ffffff", 1: "#1c3a6e", 2: "#d8f8ff", 4: "#ffffff", 5: "#3a78c8" } : { 0: "#9ae4ff", 1: "#1c3a6e", 2: "#4aa8e8", 4: "#d8f8ff", 5: "#3a78c8" }); D("アイスポポ", () => yo("icePopo")(ice(0), ice(1), 174, 86, 0.5)); D("アイス\nクリスタル", () => yo("crystal")(190, 106)); D("メラウオ", () => yo("fishArt")(190, 108, -0.3, -1, 0.1, false)); D("マグマザブーン", () => { ctx.save(); ctx.translate(150, 60); ctx.scale(0.42, 0.42); ctx.translate(-20, -56); yo("big")({ t: 0.4, big: { x: 165, t: 9 } }, 0); ctx.restore(); }); }
    lev("7-5"); { const sa = window.PEEK.sakasa; G.level.cam = 0; D("バッサー", () => sa("bat")(190, 84, 1, "hang", 0)); D("バッサー (とぶ)", () => sa("bat")(190, 88, 1, "dive", 0.02)); D("さかさまポポ", () => { ctx.save(); ctx.translate(190, 118); ctx.scale(1, -1); ctx.drawImage(A.popoFrame("idle", "sakasa", { 0: "#b49aff", 2: "#6a4ac8" }), -16, 0, 32, 32); ctx.restore(); }); }
    lev("7-6"); { const to = window.PEEK.toge; G.level.cam = 0; D("ドラゴンの 子 (かり)", () => to("dragon")(188, 104, 0.9, {})); D("トゲキング (まるまり)", () => to("ball")(190, 98, 0.3, false)); D("おこった トゲキング", () => to("king")(190, 122, -1, true)); D("トゲトゲ\nひこうせん", () => { ctx.save(); ctx.translate(190, 105); ctx.scale(0.62, 0.62); to("ship")({ x: 0, y: 22, flash: 0, hp: 40, st: "fight", t: 0 }, 0); ctx.restore(); }); }
    S("ワールド8 のっとられた ポポシティ", "#ff5ab0");
    lev("8-1"); { const rc = window.PEEK_RACE; D("ポポの 車", () => rc.car(190, 118, 0, 0, {})); D("クレインの\nコントロールカー", () => rc.car(190, 118, 0, 1, {})); D("タクシー", () => rc.car(190, 118, 0, 2, {})); D("あばれ電車", () => { ctx.save(); ctx.translate(190, 118); ctx.beginPath(); ctx.rect(-42, -80, 84, 90); ctx.clip(); ctx.translate(40, -190); window.PEEK_METRO.madTrain(0); ctx.restore(); }); }
    lev("8-3"); D("光る ドローン", () => window.PEEK_OKUJO.drone({ x: 190, y: 74, tx: 190, roof: 118, lit: false }, 0, { hide: false }));
    lev("8-4"); D("ポポバス", () => { ctx.save(); ctx.translate(190, 118); ctx.scale(0.8, 0.8); ctx.translate(-52, -192); window.PEEK_ODORI.vehicle("bus", 0, 0, { pax: true }); ctx.restore(); });
    { const bi = window.PEEK_BIRU; lev("8-6"); D("カラキング", () => bi.karaKing(190, 118, -1, "walk", 0)); D("ジャンケンハンド", () => { bi.hand(165, 90, "gu", -1, 0, ""); bi.hand(218, 90, "choki", -1, 0, ""); }); D("マグマドン", () => bi.magma(190, 118, "live", 0, 1)); }
    lev("8-5"); D("ビッグクラッシャー", () => window.PEEK_KOJO.bigCar(140, 70, { dir: -1, st: "talk", t: 0, hp: 3 }));


    // ---------------------------------------------------------------- ボス
    S("ポポランドIIの ボス", "#ff5a5a");
    { const k = A.gumiKingFrames(); D("グミキング", () => { ctx.drawImage(k[0].walk1.l, 160, 90, 64, 64); }); }
    lev("2-B"); D("ドクロボム\nたいちょう", () => { g("drawSekisho = () => {}"); g("drawGate = () => {}"); const L = G.level; Object.assign(L.dokuro, { state: "walk", x: 180, y: 120, step: 0, inv: 0, flip: false, t: 1 }); G.game.frame = 95; g("drawDokuro")(); });
    lev("3-6"); D("アイスキング", () => g("drawIceKing")({ maxHp: 3, hp: 3, t: 0, state: "fly", facing: -1, flash: 0, vx: 0, vy: 0, x: 160, y: 80, w: 48, h: 48 }, 190, 110));
    lev("4-6"); D("ギラミッド", () => { Object.assign(G.level.gira, { state: "rest", x: 160, y: 120, t: 0 }); E.gira("draw")(); });
    lev("5-3"); D("ゴロゴロ大王", () => E.goro("drawFoe")({ type: "G", hp: 95, max: 95, t: 1, st: "hover", s: 1, x: 150, y: 80, hitT: 0 }, 150, 80));
    lev("5-6"); D("メタルポポ", () => { Object.assign(G.level.metal, { state: "rest", x: 160, y: 120, t: 0, face: 1 }); G.level.metal.d.traps = []; E.metal("draw")(); }); D("クレインぐんの\nかいしゅうき", () => { ctx.save(); ctx.translate(100, 60); ctx.scale(2, 2); E.metal("drawShip")(66, 4, 0.05); ctx.restore(); });
    C("クレイン", "crane");
    C("トゲキング", "togeking");
    S("これから ゲームに 出てくる キャラ", "#ffd23a");
    C("キングメテオ2", "meteo2");
    { lev("9-1"); D("見はりメカ", () => window.PEEK_KASEI.drawMecha(190, 110, { st: "fly" }, 0)); }

    // ---------------------------------------------------------------- 村の みんな
    const still = (n) => ({ ...n, cx: 190, range: 0, face: -1, lying: false });
    const town = (title, col, key, npcs, fn) => { S(title, col); for (const n of npcs) D(n.name.replace(/^うちゅうじん /, "うちゅうじん\n"), () => E[key](fn)(still(n)), 0); };
    S("ポポむら", "#ffb0dc"); G.maps2 && 0;
    {
      const v = E.village; v("open")(); v("st").cam = 0; v("st").t = 1;
      for (const n of v("NPCS")) if (!n.tako && !n.piyo) D(n.name, () => v("drawNpc")(still({ ...n, hop: false })));
      for (const h of v("HOUSES")) { const r = h.who; D(r.name, () => { v("popo")(r.pal, 190, 184, -1, false, 0, "sheet" + r.name); if (h.room.hammer) v("helmet")(174, 152); if (h.room.beard) { ctx.fillStyle = "#ffffff"; ctx.fillRect(184, 171, 12, 4); ctx.fillRect(186, 175, 8, 3); ctx.fillRect(188, 178, 4, 2); } }); }
    }
    G.harbor.open(); E.harbor("st").cam = 0; E.harbor("st").t = 0; town("ポポみなと", "#6ab0ff", "harbor", E.harbor("npcs"), "drawNpc");
    G.openSekisho(); E.sekisho("st").cam = 0; E.sekisho("st").t = 0; town("ポポせきしょ", "#e8a060", "sekisho", E.sekisho("npcs").filter((n) => n.kind === "popo"), "drawNpc");
    G.yukimura.open(); G.yukimura.state.cam = 0; town("ポポゆきむら", "#c8e8ff", "yukimura", E.yukimura("npcs").filter((n) => n.kind === "popo"), "drawNpc");
    G.sunamachi.open(); G.sunamachi.state.cam = 0; town("ポポすなまち", "#f0c878", "sunamachi", E.sunamachi("npcs").filter((n) => n.kind === "popo"), "drawNpc");
    G.shiro.open(); E.shiro("st").cam = 0; town("アラビアンな お城", "#d08aff", "shiro", E.shiro("npcs").filter((n) => !n.genie), "guy");
    G.kumomura.open(); G.kumomura.state.cam = 0; G.kumomura.state.clear = false; town("ポポくもむら", "#a8d0ff", "kumomura", E.kumomura("npcs").filter((n) => !n.kind), "drawNpc");
    localStorage.setItem("popo2.w6done", "6"); G.morimura.open(); G.morimura.state.cam = 0; G.morimura.state.clear = false; town("ポポもりむら", "#8ae06a", "morimura", E.morimura("npcs").filter((n) => !n.kind || n.kind === "flower").map((n) => ({ ...n, y: 184 })), "drawNpc");

    // ================================================================ ならべる
    const COLS = 8, CW = 200, PAD = 40, BOX = 118, FONT = '"DotGothic16", "IPAGothic", sans-serif';
    const lineN = (s) => Math.ceil(s.items.length / COLS), RH = BOX + 72, HEAD = 62, TOP = 150;
    // みじかい グループは よこに ならべる
    const rows = []; let cur = null;
    for (const s of list) { const n = s.items.length; if (cur && n <= COLS && cur.used + n <= COLS) { cur.g.push([s, cur.used]); cur.used += n; } else { cur = { g: [[s, 0]], used: n >= COLS ? COLS : n, h: HEAD + lineN(s) * RH }; rows.push(cur); if (n > COLS) cur.used = COLS; } }
    const width = PAD * 2 + COLS * CW, height = TOP + rows.reduce((a, r) => a + r.h, 0) + 60;
    const o = document.createElement("canvas"); o.width = width; o.height = height; const q = o.getContext("2d");
    q.fillStyle = "#1c1636"; q.fillRect(0, 0, width, height);
    for (let i = 0; i < 260; i++) { q.fillStyle = i % 5 ? "#2e2656" : "#4a3f7a"; q.fillRect((i * 397) % width, (i * 811) % height, 4, 4); }
    q.textAlign = "center"; q.textBaseline = "middle";
    q.font = "bold 58px " + FONT; q.fillStyle = "#1a1030"; q.fillText("ポポランド キャラ大ずかん", width / 2 + 4, 64); q.fillStyle = "#ff69b4"; q.fillText("ポポランド キャラ大ずかん", width / 2, 60);
    const total = list.reduce((a, s) => a + s.items.length, 0);
    q.font = "26px " + FONT; q.fillStyle = "#ffe08a"; q.fillText("ポポランド1 と ポポランドII    原作: 湊", width / 2, 114);
    q.imageSmoothingEnabled = false;
    let y = TOP;
    for (const r of rows) {
      for (const [s, c0] of r.g) {
        const x0 = PAD + c0 * CW, n = Math.min(COLS, s.items.length);
        q.fillStyle = s.col; q.fillRect(x0 + 4, y + 8, 10, 30); q.fillRect(x0 + 4, y + 44, n * CW - 12, 3);
        q.font = "bold 26px " + FONT; q.textAlign = "left"; q.fillText(s.title, x0 + 24, y + 24, n * CW - 30); q.textAlign = "center";
        s.items.forEach((it, i) => {
          const cx = x0 + (i % COLS) * CW + CW / 2, by = y + HEAD + Math.floor(i / COLS) * RH + BOX, w = it.c.width, h = it.c.height;
          const k = Math.min(w <= 26 && h <= 26 ? 4.5 : 3, (CW - 26) / w, (BOX - 4) / h), sc = k >= 1 ? Math.floor(k * 2) / 2 : k;
          { const X = cx - CW / 2 + 6, Y = by - BOX - 4, w2 = CW - 12, h2 = BOX + 14; q.fillStyle = "#6478b4"; q.fillRect(X + 4, Y, w2 - 8, h2); q.fillRect(X, Y + 4, w2, h2 - 8); q.fillStyle = "#7a90ca"; q.fillRect(X + 4, Y + 4, w2 - 8, h2 * 0.55); }
          q.fillStyle = "rgba(0,0,0,0.28)"; q.beginPath(); q.ellipse(cx, by, Math.min(80, w * sc * 0.45), 6, 0, 0, 7); q.fill();
          q.drawImage(it.c, Math.round(cx - w * sc / 2), Math.round(by - h * sc), Math.round(w * sc), Math.round(h * sc));
          q.font = "20px " + FONT; q.fillStyle = "#ffffff"; it.name.split("\n").forEach((l, j) => q.fillText(l, cx, by + 27 + j * 21, CW - 8));
        });
      }
      y += r.h;
    }
    return { png: o.toDataURL(), total, bad, size: [width, height], n: list.map((s) => s.title + " " + s.items.length) };
  });
  fs.writeFileSync(path.join(ROOT, "assets", "characters_all.png"), Buffer.from(out.png.split(",")[1], "base64"));
  console.log(out.size.join("x"), "ぜんぶで", out.total, "\n" + out.n.join("\n"), "\nだめだったもの:", out.bad);
  await browser.close();
  fs.rmSync(tmp, { recursive: true, force: true });
})();
