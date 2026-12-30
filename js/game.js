// Super POPO Land II 本体: ゲームループ・物理・敵・アイテム・画面遷移
(() => {
  "use strict";

  const A = window.PopoArt;
  const Snd = window.PopoAudio;
  const Input = window.PopoInput;
  const Levels = window.PopoLevels;
  const { T, TILE, SOLID } = A;

  const W = 384;
  const H = 224;
  const STEP = 1 / 60;

  const canvas = document.getElementById("game");
  const ctx = canvas.getContext("2d");
  ctx.imageSmoothingEnabled = false;

  // ------------------------------------------------------------ 物理パラメータ
  const PHYS = {
    walk: 90,
    run: 150,
    crawl: 45,
    accel: 520,
    runAccel: 640,
    airAccel: 420,
    friction: 520,
    skid: 1100,
    slideFriction: 220,
    jump: 410,
    jumpRunBonus: 0.15,
    gravityHold: 1150,
    gravity: 2400,
    gravityFall: 2000,
    maxFall: 420,
    coyote: 0.08,
    buffer: 0.12,
  };

  // 水の中 (ひみつの池)
  const SWIM = { stroke: 170, gravity: 320, maxFall: 70, sinkFast: 150 };

  const PLAYER_W = 18;
  const PLAYER_H = 26;
  const CROUCH_H = 15;

  // ------------------------------------------------------------ 共通アセット
  // ステージのテーマで敵の見た目が変わる (毒沼 / 溶岩城)
  const ENEMY_VARIANT = { swamp: "swamp", castle: "lava", snow: "snow", beach: "beach", surf: "beach", senkan: "beach", obake: "obake", icecave: "snow", yama: "snow", volcano: "lava", onsen: "lava", kouzan: "lava", yogan: "lava", sakasa: "lava" };
  const enemyArtSets = {};
  const enemyArtFor = (theme) => {
    const v = ENEMY_VARIANT[theme] || "normal";
    return enemyArtSets[v] || (enemyArtSets[v] = A.buildEnemies(v));
  };
  // キングメテオ (1-5 のボス): 燃えている / 冷えている
  const meteorArt = { hot: A.meteorFrames("hot"), cool: A.meteorFrames("cool"), crown: A.crown(1) };
  const berryArt = A.berry();

  // ---- ワールドマップ (js/worldmap.js)。点の上の小さい目じるしと、日本語の名前
  const MAP_JP = ["ポポの丘", "ポチッと はしれ!", "かべキックの とう", "ポポUFO そらの たび", "グミキング"];
  const worldMap = window.PopoWorldMap.create({
    ctx, W, H, A, Input, Snd, berry: berryArt,
    popoPals: [{ 0: "#7ac8ff", 2: "#3a7ac8" }, { 0: "#ffe06a", 2: "#d09a20" }],
    stages: Levels.info.map((s, i) => ({ ...s, jp: MAP_JP[i] || "" })),
    world2Open: () => beachMap.isOpen,
  });
  const village = window.PopoVillage.create({
    ctx, W, H, A, Input, Snd, berry: berryArt,
    bg: A.buildBackground("grass"), tiles: A.buildTileset("grass"),
  });
  // ---- ポポみなと (js/harbor.js)。ワールド 1 を クリアすると 入れる
  const harbor = window.PopoHarbor.create({ ctx, W, H, A, Input, Snd });
  // ---- ポポせきしょ (js/sekisho.js)。2-B で たいちょうを たおすと 入れる
  const sekisho = window.PopoSekisho.create({ ctx, W, H, A, Input, Snd });
  function openSekisho(fromRight) {
    game.mode = "sekisho";
    game.modeTime = 0;
    sekisho.open(fromRight);
  }
  // ---- ワールド 2 ポポ諸島 (js/beachmap.js)
  const W2_JP = ["ゆうやけ クラゲかいがん", "しおの みちひき", "サーフィンで GO!", "クレイン軍の せんかん", "せんすいかんで 海の 火山", "ふしぎな しま"];
  const beachMap = window.PopoBeachMap.create({
    ctx, W, H, A, Input, Snd,
    popoPals: [{ 0: "#7ac8ff", 2: "#3a7ac8" }, { 0: "#ffe06a", 2: "#d09a20" }],
    stages: Levels.world2Info.map((s, i) => ({ ...s, jp: W2_JP[i] || "" })),
    // ゆきやまへの 道の せきしょ (2-2 から ↑)。2-2 を クリアすると 行ける。ボスを たおすと 道が ひらく
    gate: {
      index: Levels.byName("2-B"), name: "2-B", title: "SEKISHO BOSS", jp: "せきしょの ドクロボム たいちょう",
      open: () => w2Cleared || snowMap.isOpen, beaten: () => gateBeaten,
    },
    east: { open: () => eastOpen(), boat: () => maps2[6].isOpen || senkanDone, surf: () => maps2[6].isOpen || surfDone, south: () => southOpen(), title: "EAST BEACH", jp: "ひがしの はま" }, // くもの にじが おりる はま (ジャングルへの ふねが ある)
    nextOpen: () => maps2[7].isOpen || magmaDone, // 2-6 を クリアすると マグマへの ふねが 出る
    // ひみつの うみの そこ (2-2 の ひみつの はたで 道が ひらく)
    secret: { index: Levels.byName("2-?"), name: "2-?", title: "SECRET REEF", jp: "ひみつの うみの そこ" },
  });
  // ワールド 2 の さいごの コースを クリアすると、せきしょへの 道が ひらく
  let w2Cleared = false;
  try { w2Cleared = localStorage.getItem("popo2.w2clear") === "1"; } catch (e) { /* storage unavailable */ }
  let gateBeaten = false; // せきしょの ボスを たおした
  try { gateBeaten = localStorage.getItem("popo2.w2gate") === "1"; } catch (e) { /* storage unavailable */ }
  // ---- ワールド 3 ポポゆきやま (js/beachmap.js の kind: "snow")
  const W3_JP = ["つるつる こおりの みち", "カラツリーの もり", "オバケやしき", "ふぶきの よる", "やまのぼり スキー", "こおりの どうくつ"];
  // オバケやしきの バケ (湊の キャラ): ステージを クリアしたあと スタートに いて、ランタンを たのまれる
  const OBAKE = Levels.byName("3-3");
  let obakeCleared = false, bakeDone = false;
  try { obakeCleared = localStorage.getItem("popo2.obakeclear") === "1"; bakeDone = localStorage.getItem("popo2.bake") === "1"; } catch (e) { /* storage unavailable */ }
  const snowMap = window.PopoBeachMap.create({
    kind: "snow", ctx, W, H, A, Input, Snd,
    popoPals: [{ 0: "#7ac8ff", 2: "#3a7ac8" }, { 0: "#ffe06a", 2: "#d09a20" }],
    stages: Levels.world3Info.map((s, i) => ({ ...s, jp: W3_JP[i] || "" })),
    town: { open: () => w3Cleared || snowMap.unlocked >= 1, title: "POPO YUKIMURA", jp: "オーロラの 雪の 村", hint: "↓: ポポゆきむら" }, // ポポゆきむら (3-1 から ↓)
    nextOpen: () => w3Cleared || desertMap.isOpen, // 3-6 で アイスキングを たおすと、さばくへの 道が ひらく
  });
  let w3Cleared = false;
  try { w3Cleared = localStorage.getItem("popo2.w3clear") === "1"; } catch (e) { /* storage unavailable */ }
  // ---- ワールド 4 ポポさばく (js/beachmap.js の kind: "desert")
  const W4_JP = ["さらさら さばくの みち", "ながれる すなの たに", "おこった おひさま", "せんやの じゅうたん", "とうぞくの どうくつ", "ギラミッドの ピラミッド"];
  // ---- ワールド 5〜9 の マップ (js/worldmaps2.js)。9 の ステージは これから
  const maps2 = {};
  for (const w of [5, 6, 7, 8, 9]) {
    maps2[w] = window.PopoWorldMaps2.create({
      town: w === 5 ? { title: "POPO KUMOMURA", jp: "雲の 上の 村", hint: "↑: ポポくもむら" } // js/kumomura.js
        : w === 6 ? { title: "POPO MORIMURA", jp: "木の 上の 村", hint: "↑: ポポもりむら" } : null, // js/morimura.js
      world: w, ctx, W, H, A, Input, Snd, stages: Levels.worldInfo(w),
      popoPals: [{ 0: "#7ac8ff", 2: "#3a7ac8" }, { 0: "#ffe06a", 2: "#d09a20" }],
      obake: (x, y, t) => { ctx.fillStyle = "#1e6a36"; ctx.fillRect(x - 1, y - 14, 3, 13); obake.flower(x, y - 24, { t, s: 0.42, mouth: Math.max(0, Math.sin(t * 2)) }); },
      wani: (open) => kawa.waniImg(true, open),
      ship: (x, y, t) => metal.drawShip(x, y, t), // クレインぐんの かいしゅうき
      crane: (t) => window.PopoChars && PopoChars.img("crane", Math.floor(t * 2) % 2),
      king: (x, y, t) => movie.king(x, y, t), // ワールド 9: お城の 上の キングメテオ
      blimp: (t) => dog.blimpImg(-1, 0, Math.floor(t * 8) % 2),
    });
  }
  // ---- せかいの ちず (js/travel.js)。ワールドの あいだを うつる とき ポポが すすむ
  const travel = window.PopoTravel.create({ ctx, W, H, A, Input, Snd,
    isOpen: (w) => (w === 1 ? true : w === 2 ? beachMap.isOpen : w === 3 ? snowMap.isOpen : w === 4 ? desertMap.isOpen : maps2[w].isOpen) });
  let travelThen = null, travelBack = null;
  function travelTo(from, to, then) { game.mode = "travel"; game.modeTime = 0; travelThen = then; travel.go(from, to); }
  const MAP_WORLD = { map: 1, beach: 2, snow: 3, desert: 4, world5: 5, world6: 6, world7: 7 };
  function openTravel() { travelBack = game.mode; travel.openFree(MAP_WORLD[game.mode]); game.mode = "travel"; game.modeTime = 0; travelThen = null; }
  function enterWorld(w) { // せかいの ちずで えらんだ ワールドへ
    if (w === 1) openMap(worldMap.unlocked);
    else if (w === 2) openBeach(beachMap.unlocked);
    else if (w === 3) openSnow(snowMap.unlocked);
    else if (w === 4) openDesert(desertMap.unlocked);
    else openWorld(w, 99);
  }
  // 5-6 を クリアした あと: そらじまから にじで ポポ諸島の ひがしの はまに おりて、ふねで ジャングルへ
  const eastOpen = () => { try { return maps2[6].isOpen || Number(localStorage.getItem("popo2.w5done")) >= 6; } catch (e) { return false; } };
  // 6-6 を クリアした あと: ジャングルから ふねで もどると、2-5 と 2-6 が あらわれる
  const southOpen = () => { try { return maps2[7].isOpen || Number(localStorage.getItem("popo2.w6done")) >= 6; } catch (e) { return false; } };
  function openWorld(w, at, arrive) {
    game.mode = "world" + w;
    game.modeTime = 0;
    maps2[w].open(at, arrive);
  }
  const desertMap = window.PopoBeachMap.create({
    kind: "desert", ctx, W, H, A, Input, Snd,
    popoPals: [{ 0: "#7ac8ff", 2: "#3a7ac8" }, { 0: "#ffe06a", 2: "#d09a20" }],
    stages: Levels.world4Info.map((s, i) => ({ ...s, jp: W4_JP[i] || "" })),
    nextOpen: () => { try { return localStorage.getItem("popo2.w4clear") === "1" || maps2[5].isOpen; } catch (e) { return false; } }, // 4-6 の あと、水ばしらで そらじまへ
    // ポポすなまち (4-1 から ↓)。4-1 を クリアすると 行ける
    town: { open: () => w41Cleared, title: "POPO SUNAMACHI", jp: "水が なくて こまる まち", hint: "↓: ポポすなまち" },
    secret: { index: -7, name: "", title: "ARABIAN CASTLE", jp: "アラビアンな お城", hint: "↑: アラビアンな お城" },
  });
  let w41Cleared = false, townVisited = false;
  try { w41Cleared = localStorage.getItem("popo2.w41") === "1"; townVisited = localStorage.getItem("popo2.w4town") === "1"; } catch (e) { /* storage unavailable */ }
  // ---- ポポすなまち (js/sunamachi.js)
  const sunamachi = window.PopoSunamachi.create({ ctx, W, H, A, Input, Snd });
  // ---- ポポくもむら (js/kumomura.js)
  const kumomura = window.PopoKumomura.create({ ctx, W, H, A, Input, Snd, gift: () => { game.lives += 3; saveHi(); } });
  // ---- ポポもりむら (js/morimura.js)
  const morimura = window.PopoMorimura.create({ ctx, W, H, A, Input, Snd, gift: () => { game.lives += 3; saveHi(); }, flower: (...a) => obake.flower(...a) });
  function openMorimura() {
    game.mode = "mori";
    game.modeTime = 0;
    morimura.open();
  }
  function openKumomura() {
    game.mode = "kumo";
    game.modeTime = 0;
    kumomura.open();
  }
  // ---- ポポゆきむら (js/yukimura.js)
  const yukimura = window.PopoYukimura.create({ ctx, W, H, A, Input, Snd });
  function openYukimura() {
    game.mode = "yuki";
    game.modeTime = 0;
    yukimura.open();
  }
  function openSunamachi() {
    game.mode = "suna";
    game.modeTime = 0;
    sunamachi.open();
  }
  function openDesert(at, revealTo, arrive, secretReveal) {
    // まえに クリアした ところの つぎの コースが あとから できても、道が ひらく ように する
    let done = 0;
    try { done = Number(localStorage.getItem("popo2.w4done")) || 0; } catch (e) { /* storage unavailable */ }
    if (revealTo === undefined && !secretReveal && done > desertMap.unlocked && done < Levels.WORLD4.length) { revealTo = done; at = done - 1; arrive = false; }
    game.mode = "desert";
    game.modeTime = 0;
    desertMap.open(at, revealTo, arrive, secretReveal);
  }
  // ---- 4-4 せんやの じゅうたん の しくみ (js/senya.js)
  const senya = window.PopoSenya.create({
    ctx, W, H, A, Input, Snd, TILE, T, get game() { return game; },
    get L() { return L; }, get player() { return player; },
    fn: {
      tileAt, setTile, isSolid: (t) => isSolid(t), sparkle, puff, debris, addCoin, hurt,
      popup: (x, y, text) => L.popups.push({ x, y, text, t: 0 }),
      spawnEnemy: (type, x, bottom) => { spawnEnemy(type, x, bottom); return L.enemies[L.enemies.length - 1]; },
      drawMajirobo: (...a) => drawMajirobo(...a), sayBubble: (...a) => drawSayBubble(...a),
    },
  });
  // ---- ステージの はじめの ムービー (js/movie.js)。マップから 入った ときに ながれる
  const movie = window.PopoMovie.create({
    ctx, W, H, A, Input, Snd,
    fn: {
      town: (cam, t) => sunamachi.scene(cam, t), yusou: () => yusou, // yusou: 5-5 の ムービー
      biru: () => biru, isles: (...a) => beachMap.scene(...a), palm: (...a) => beachMap.palm(...a), // ポポ諸島 (8-6 の あと)
      crown: () => meteorArt.crown, egg: (...a) => drawEgg(...a),
      drawMajirobo: (...a) => drawMajirobo(...a), sayBubble: (...a) => drawSayBubble(...a),
      drawSun: (o) => { const keep = L.sun; L.sun = { fire: [], wiz: null, say: null, flash: 0, heat: 0, ...o }; drawSun(); L.sun = keep; },
      background: (theme, scroll) => {
        tilesetFor(theme); const bg = backgrounds[theme], bh = Math.ceil(H / bg.bands.length);
        bg.bands.forEach((c, i) => { ctx.fillStyle = c; ctx.fillRect(0, i * bh, W, bh); });
        for (const l of bg.layers) { const off = Math.floor(scroll * l.par * 2) % l.c.width; for (let x = -off; x < W; x += l.c.width) ctx.drawImage(l.c, x, l.y); }
      },
      ground: (theme, y, scroll) => {
        const ts = tilesets[theme], off = Math.floor(scroll) % TILE;
        for (let x = -off; x < W; x += TILE) { ctx.drawImage(ts.groundTop, x, y); for (let q = y + TILE; q < H; q += TILE) ctx.drawImage(ts.ground, x, q); }
      },
    },
  });
  function startMovie() {
    game.sunCut = null; // ムービーの つづきで、マジロボが サンに まほうを かける
    loadLevel(game.levelIndex, false);
    game.movieNext = null;
    game.mode = "movie";
    game.modeTime = 0;
    movie.play(L.name);
  }
  // ---- 4-6 の ボス ギラミッド (js/gira.js)
  const gira = window.PopoGira.create({
    ctx, W, H, A, Input, Snd, TILE, T, get game() { return game; }, get L() { return L; }, get player() { return player; },
    fn: { setTile, sparkle, puff, addCoin, addScore, hurt, overlapsSolid, overlap: (a, b) => overlap(a, b), bossTalk: (...a) => bossTalk(...a) },
  });
  // ---- 5-6 の かみなりと ボス メタルポポ (js/metal.js)
  const metal = window.PopoMetal.create({
    ctx, W, H, A, Snd, TILE, T, get game() { return game; }, get L() { return L; }, get player() { return player; },
    fn: { setTile, sparkle, puff, addCoin, addScore, hurt, overlap: (a, b) => overlap(a, b), bossTalk: (...a) => bossTalk(...a), krain: (...a) => dog.krain(...a) },
  });
  // ギラミッドを たおした: まちに 水が もどる ムービー → さばくの マップ
  function startGiraEnd(k) {
    try { localStorage.setItem("popo2.w4clear", "1"); } catch (e) { /* storage unavailable */ }
    ["desertsun"].forEach(tilesetFor);
    game.mode = "movie";
    game.modeTime = 0;
    game.movieNext = () => openDesert(k);
    movie.play("giraEnd");
  }
  // おばけフラワーの あと: クレインの ひみつの けいかく → ジャングルの マップ
  function startObakeEnd(k) {
    game.mode = "movie";
    game.modeTime = 0;
    game.movieNext = () => { openWorld(6, k); maps2[6].advance(); };
    movie.play("obakeEnd");
  }
  // クレインを たおした あと: ポポシティから 帰る とちゅうに キングメテオ2 が 復活する → ポポ諸島の マップ
  function startBiruEnd() {
    game.mode = "movie";
    game.modeTime = 0;
    game.movieNext = () => { openBeach(beachMap.LAST); }; // 帰る とちゅうの ポポは、そのまま ポポ諸島に つく
    movie.play("biruEnd");
  }
  // ---- アラビアンな お城 (js/shiro.js)。4-4 の ひみつの はたで 道が ひらく
  const shiro = window.PopoShiro.create({ ctx, W, H, A, Input, Snd, senya: () => senya, gift: () => { game.lives += 3; saveHi(); } });
  function openShiro() {
    game.mode = "shiro";
    game.modeTime = 0;
    shiro.open();
  }
  // ---- そらじまの 雲 (js/sora.js)
  const sora = window.PopoSora.create({ ctx, W, A, Input, Snd, TILE, get game() { return game; }, get L() { return L; }, get player() { return player; }, fn: { puff, overlapsSolid } });
  // ---- ジャングルの ツタ・はっぱ・ジェットカラ (js/jungle.js)
  const jungle = window.PopoJungle.create({ ctx, W, H, A, Input, Snd, TILE, T, get game() { return game; }, get L() { return L; }, get player() { return player; },
    fn: { puff, debris, tileAt, setTile, overlapsSolid, collectCoins, isSolid: (t) => isSolid(t), frame: () => game.frame } });
  // ---- 6-2 ワニカーの 川くだり (js/kawa.js)
  const kawa = window.PopoKawa.create({ ctx, W, H, A, Snd, TILE, get game() { return game; }, get L() { return L; }, get player() { return player; },
    fn: { puff, addScore, hurt, stompBounce, overlapsSolid, sayBubble: (lines, x, y) => drawSayBubble(lines, x, y, "#7a3ac8", false, x) } });
  // ---- 6-3 の いせきと ズドンブロック (js/iseki.js)
  const iseki = window.PopoIseki.create({ ctx, W, H, A, Snd, TILE, T, get game() { return game; }, get L() { return L; }, get player() { return player; },
    fn: { hurt, killEnemy, debris, tileAt, setTile, overlapsSolid, isSolid: (t) => isSolid(t) } });
  // ---- 6-4 DJの ジャングル トレイン (js/train.js)
  const train = window.PopoTrain.create({ ctx, W, H, A, Snd, TILE, T, get game() { return game; }, get L() { return L; }, get player() { return player; },
    fn: { hurt, setTile, puff, addScore, bossTalk: (...a) => bossTalk(...a), sayBubble: (lines, x, y) => drawSayBubble(lines, x, y, "#d83a3a", false, x) } });
  // ---- 6-5 タンカーの きち (js/kichi.js)
  const kichi = window.PopoKichi.create({ ctx, W, H, A, Snd, TILE, T, get game() { return game; }, get L() { return L; }, get player() { return player; },
    fn: { hurt, setTile, tileAt, puff, addScore, stompBounce, isSolid: (t) => isSolid(t), overlap: (a, b) => overlap(a, b), bossTalk: (...a) => bossTalk(...a), krain: (...a) => dog.krain(...a) } });
  // ---- 6-6 おばけフラワー (js/obake.js)
  const obake = window.PopoObake.create({ ctx, W, H, A, Snd, TILE, get game() { return game; }, get L() { return L; }, get player() { return player; },
    fn: { hurt, puff, addScore, stompBounce, overlapsSolid, overlap: (a, b) => overlap(a, b), bossTalk: (...a) => bossTalk(...a), drawMajirobo: (...a) => drawMajirobo(...a) } });
  // ---- 7-1 ふんかの 山みち (js/funka.js)
  const funka = window.PopoFunka.create({ ctx, W, H, A, Snd, TILE, T, get game() { return game; }, get L() { return L; }, get player() { return player; },
    fn: { hurt, killEnemy, debris, tileAt, setTile, isSolid: (t) => isSolid(t) } });
  // ---- 7-3 マグマこうざん (js/kouzan.js)
  const kouzan = window.PopoKouzan.create({ ctx, W, H, A, Input, Snd, TILE, get game() { return game; }, get L() { return L; }, get player() { return player; },
    fn: { hurt, die, sparkle, addScore, oneUp, collectCoins, sprite: (name) => popoSprite(name), hanabi: (...a) => senkan.drawHanabi(...a), bubble: (lines, x, y) => drawSayBubble(lines, x, y, "#d83a3a", false, x),
      say: (s, x, y) => { ctx.font = PRO_FONT; ctx.textBaseline = "top"; ctx.textAlign = "center"; ctx.fillStyle = A.OUTLINE; for (const [a, b] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) ctx.fillText(s, x + a, y + b); ctx.fillStyle = "#ffe86a"; ctx.fillText(s, x, y); ctx.textAlign = "left"; } } });
  // ---- 8-1 ネオン ハイウェイの カーチェイス (js/race.js)
  const race = window.PopoRace.create({ ctx, W, H, A, Input, Snd, get game() { return game; }, get L() { return L; }, get player() { return player; },
    fn: { hurt, die, addScore, collectCoins,
      say: (s, x, y) => { ctx.font = PRO_FONT; ctx.textBaseline = "top"; ctx.textAlign = "center"; ctx.fillStyle = A.OUTLINE; for (const [a, b] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) ctx.fillText(s, x + a, y + b); ctx.fillStyle = "#ffe86a"; ctx.fillText(s, x, y); ctx.textAlign = "left"; } } });
  // ---- 8-2 まっくら 地下鉄 (js/metro.js)
  const metro = window.PopoMetro.create({ ctx, W, H, A, Snd, get game() { return game; }, get L() { return L; }, get player() { return player; },
    fn: { hurt, addScore, tileAt, isSolid: (t) => isSolid(t), HARD: T.HARD, get font() { return PRO_FONT; }, spark: (...a) => senkan.drawSpark(...a),
      say: (s, x, y) => { ctx.font = PRO_FONT; ctx.textBaseline = "top"; ctx.textAlign = "center"; ctx.fillStyle = A.OUTLINE; for (const [a, b] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) ctx.fillText(s, x + a, y + b); ctx.fillStyle = "#ffe86a"; ctx.fillText(s, x, y); ctx.textAlign = "left"; } } });
  // ---- 8-3 屋上 ダッシュと ポポタワー (js/okujo.js)
  const okujo = window.PopoOkujo.create({ ctx, W, H, A, Input, Snd, get game() { return game; }, get L() { return L; }, get player() { return player; },
    fn: { hurt, addScore, stompBounce, tileAt, isSolid: (t) => isSolid(t), CLOUD: T.CLOUD, para: (...a) => yusou.drawParagumi(...a), blimp: (...a) => dog.blimpImg(...a),
      say: (s, x, y) => { ctx.font = PRO_FONT; ctx.textBaseline = "top"; ctx.textAlign = "center"; ctx.fillStyle = A.OUTLINE; for (const [a, b] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) ctx.fillText(s, x + a, y + b); ctx.fillStyle = "#ffe86a"; ctx.fillText(s, x, y); ctx.textAlign = "left"; } } });
  window.PEEK_OKUJO = okujo;
  // ---- 8-4 大通りを とりかえせ (js/odori.js)
  const odori = window.PopoOdori.create({ ctx, W, H, A, Snd, get game() { return game; }, get L() { return L; }, get player() { return player; },
    fn: { hurt, addScore, tileAt, isSolid: (t) => isSolid(t), bossTalk: (...a) => bossTalk(...a), building: okujo.building, tank: (...a) => kichi.drawTank(...a), car: (...a) => race.car(...a), popo: (...a) => metro.popo(...a),
      bubble: (lines, x, y) => drawSayBubble(lines, x, y, "#d8408a", false, x),
      say: (s, x, y) => { ctx.font = PRO_FONT; ctx.textBaseline = "top"; ctx.textAlign = "center"; ctx.fillStyle = A.OUTLINE; for (const [a, b] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) ctx.fillText(s, x + a, y + b); ctx.fillStyle = "#ffe86a"; ctx.fillText(s, x, y); ctx.textAlign = "left"; } } });
  window.PEEK_ODORI = odori;
  // ---- 8-5 クラッシュテスト こうじょう (js/kojo.js)
  const kojo = window.PopoKojo.create({ ctx, W, H, A, Input, Snd, get game() { return game; }, get L() { return L; }, get player() { return player; },
    fn: { hurt, addScore, tileAt, collectCoins, isSolid: (t) => isSolid(t), bossTalk: (...a) => bossTalk(...a), car: (...a) => race.car(...a),
      say: (s, x, y) => { ctx.font = PRO_FONT; ctx.textBaseline = "top"; ctx.textAlign = "center"; ctx.fillStyle = A.OUTLINE; for (const [a, b] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) ctx.fillText(s, x + a, y + b); ctx.fillStyle = "#ffe86a"; ctx.fillText(s, x, y); ctx.textAlign = "left"; } } });
  window.PEEK_KOJO = kojo;
  // ---- 8-6 クレインビルの けっせん (js/biru.js)
  const biru = window.PopoBiru.create({ ctx, W, H, A, Snd, get game() { return game; }, get L() { return L; }, get player() { return player; },
    fn: { hurt, addScore, berry: (x, y) => spawnItem("berry", x, y), craneEnd: () => { game.checkpoint = null; const k = worldLocal(8, game.levelIndex); maps2[8].clear(k); startBiruEnd(); }, bossTalk: (...a) => bossTalk(...a), majirobo: (...a) => drawMajirobo(...a),
      say: (s, x, y) => { ctx.font = PRO_FONT; ctx.textBaseline = "top"; ctx.textAlign = "center"; ctx.fillStyle = A.OUTLINE; for (const [a, b] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) ctx.fillText(s, x + a, y + b); ctx.fillStyle = "#ffe86a"; ctx.fillText(s, x, y); ctx.textAlign = "left"; } } });
  window.PEEK_BIRU = biru;
  // ---- 9-1 赤い 大地と 機械の 門 (js/kasei.js)
  const kasei = window.PopoKasei.create({ ctx, W, H, A, Snd, T, get game() { return game; }, get L() { return L; }, get player() { return player; },
    fn: { hurt, addScore, stompBounce, tileAt, isSolid: (t) => isSolid(t) } });
  window.PEEK_KASEI = kasei;
  // ---- 海の なかま: タコツボ グミ・ウツボ・プロペットン (js/umi.js)
  const umi = window.PopoUmi.create({ ctx, W, H, A, Snd, get L() { return L; }, get player() { return player; }, fn: { solid: (x, y) => isSolid(tileAt(Math.floor(x / TILE), Math.floor(y / TILE))) } });
  window.PEEK_UMI = umi;
  const hasPot = (e) => e.type === "gumi" && L.potStage && !e.potOff; // 水の中の グミは タコツボ メット
  // ---- 2-5 せんすいかんで 海の 火山へ (js/sensui.js)
  const sensui = window.PopoSensui.create({ ctx, W, H, A, Input, Snd, umi, get game() { return game; }, get L() { return L; }, get player() { return player; },
    fn: { die, addScore, tileAt, collectCoins, isSolid: (t) => isSolid(t), GROUND: T.GROUND, gumi: () => enemyArtFor("normal").gumi,
      say: (s, x, y) => { ctx.font = PRO_FONT; ctx.textBaseline = "top"; ctx.textAlign = "center"; ctx.fillStyle = A.OUTLINE; for (const [a, b] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) ctx.fillText(s, x + a, y + b); ctx.fillStyle = "#ffe86a"; ctx.fillText(s, x, y); ctx.textAlign = "left"; } } });
  window.PEEK_SENSUI = sensui;
  // ---- 2-6 ふしぎな しま (js/fushigi.js)
  const fushigi = window.PopoFushigi.create({ ctx, W, H, A, Input, Snd, umi, get game() { return game; }, get L() { return L; }, get player() { return player; },
    fn: { hurt, addScore, tileAt, isSolid: (t) => isSolid(t),
      say: (s, x, y) => { ctx.font = PRO_FONT; ctx.textBaseline = "top"; ctx.textAlign = "center"; ctx.fillStyle = A.OUTLINE; for (const [a, b] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) ctx.fillText(s, x + a, y + b); ctx.fillStyle = "#ffe86a"; ctx.fillText(s, x, y); ctx.textAlign = "left"; } } });
  window.PEEK_METRO = metro;
  window.PEEK_RACE = race; // マップと 図かんでも 同じ 絵を つかう
  // ---- 7-6 トゲキングの しろと ドラゴン (js/toge.js)
  const toge = window.PopoToge.create({ ctx, W, H, A, Input, Snd, TILE, get game() { return game; }, get L() { return L; }, get player() { return player; },
    fn: { hurt, sparkle, addScore, stompBounce, collectCoins, bossTalk: (...a) => bossTalk(...a), bubble: (lines, x, y) => drawSayBubble(lines, x, y, "#d85a24", false, x),
      say: (s, x, y) => { ctx.font = PRO_FONT; ctx.textBaseline = "top"; ctx.textAlign = "center"; ctx.fillStyle = A.OUTLINE; for (const [a, b] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) ctx.fillText(s, x + a, y + b); ctx.fillStyle = "#ffe86a"; ctx.fillText(s, x, y); ctx.textAlign = "left"; } } });
  window.PEEK_DRAGON = toge.dragon; // マップでも 同じ 絵を つかう
  // ---- 7-5 さかさま どうくつ (js/sakasa.js)
  const sakasa = window.PopoSakasa.create({ ctx, W, H, A, Snd, TILE, T, get game() { return game; }, get L() { return L; }, get player() { return player; },
    fn: { hurt, sparkle, addScore, stompBounce, tiles: () => tilesets[L.theme], bubble: (lines, x, y) => drawSayBubble(lines, x, y, "#6a4ac8", true, x),
      big: (s, c, y) => { ctx.font = PRO_FONT; ctx.textBaseline = "top"; ctx.textAlign = "center"; ctx.fillStyle = A.OUTLINE; for (const [a, b] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) ctx.fillText(s, W / 2 + a, y + b); ctx.fillStyle = c; ctx.fillText(s, W / 2, y); ctx.textAlign = "left"; } } });
  // ---- 7-4 よるの ようがん海 (js/yogan.js)
  const yogan = window.PopoYogan.create({ ctx, W, H, A, Snd, TILE, get game() { return game; }, get L() { return L; }, get player() { return player; },
    fn: { hurt, die, sparkle, addScore, tileAt, LAVA: T.LAVA, bigWave: (...a) => surf.bigWave(...a), bubble: (lines, x, y) => drawSayBubble(lines, x, y, "#c8381a", false, x),
      big: (s, c, y) => { ctx.font = PRO_FONT; ctx.textBaseline = "top"; ctx.textAlign = "center"; ctx.fillStyle = A.OUTLINE; for (const [a, b] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) ctx.fillText(s, W / 2 + a, y + b); ctx.fillStyle = c; ctx.fillText(s, W / 2, y); ctx.textAlign = "left"; } } });
  // ---- 7-2 間けつせんの 谷 (js/onsen.js)
  const onsen = window.PopoOnsen.create({ ctx, W, H, A, Input, Snd, TILE, get game() { return game; }, get L() { return L; }, get player() { return player; },
    fn: { hurt, killEnemy, addScore, stompBounce, oneUp, gumi: () => enemyArtFor("normal").gumi[0].l } });
  // ---- 2-3 サーフィンで GO! (js/surf.js)
  const surf = window.PopoSurf.create({ ctx, W, H, A, Input, Snd, TILE, get game() { return game; }, get L() { return L; }, get player() { return player; },
    fn: { hurt, puff, sparkle, addScore, oneUp, collectCoins, art: () => enemyArtFor("surf"), sprite: (name) => popoSprite(name), sayBubble: (lines, x, y) => drawSayBubble(lines, x, y, "#1e6cc0", false, x),
      big: (s, c, y) => { ctx.font = PRO_FONT; ctx.textBaseline = "top"; ctx.textAlign = "center"; ctx.fillStyle = A.OUTLINE; for (const [a, b] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) ctx.fillText(s, W / 2 + a, y + b); ctx.fillStyle = c; ctx.fillText(s, W / 2, y); ctx.textAlign = "left"; } } });
  // ---- 2-4 クレイン軍の せんかん (js/senkan.js)
  const senkan = window.PopoSenkan.create({ ctx, W, H, A, Input, Snd, TILE, T, get game() { return game; }, get L() { return L; }, get player() { return player; },
    fn: { hurt, puff, sparkle, addScore, stompBounce, collectCoins, tileAt, isSolid: (t) => isSolid(t), sprite: (name) => popoSprite(name), krain: (...a) => dog.krain(...a), bossTalk: (...a) => bossTalk(...a) } });
  let senkanDone = false; // 2-4 を クリアした (ジャングルへの ふねが 出る)
  try { senkanDone = localStorage.getItem("popo2.senkan") === "1"; } catch (e) { /* storage unavailable */ }
  let magmaDone = false; // 2-6 を クリアした (マグマへの ふねが 出る)
  try { magmaDone = localStorage.getItem("popo2.magma") === "1"; } catch (e) { /* storage unavailable */ }
  let surfDone = false; // 2-3 を クリアした
  try { surfDone = localStorage.getItem("popo2.surf") === "1"; } catch (e) { /* storage unavailable */ }
  // ---- 5-3 の かみなり雲と ゴロゴロ大王 (js/goro.js)
  const goro = window.PopoGoro.create({ ctx, W, H, A, Snd, TILE, get game() { return game; }, get L() { return L; }, get player() { return player; },
    fn: { puff, addCoin, hurt, tileAt, isSolid: (t) => isSolid(t), overlap: (a, b) => overlap(a, b), bossTalk: (...a) => bossTalk(...a), shake: (s) => { L.shake = s; } } });
  // ---- 5-4 の ロケットン・ドッグファイター・ブリンプ (js/dogfight.js)
  const dog = window.PopoDogfight.create({ ctx, W, H, A, Snd, TILE, get game() { return game; }, get L() { return L; }, get player() { return player; },
    fn: { puff, addCoin, addScore, hurt, tileAt, overlapsSolid, stompBounce, isSolid: (t) => isSolid(t), overlap: (a, b) => overlap(a, b) } });
  // ---- 5-5 の クレインぐんの 大ゆそうき (js/yusouki.js)
  const yusou = window.PopoYusou.create({ ctx, W, H, A, Snd, TILE, get game() { return game; }, get L() { return L; }, get player() { return player; },
    fn: { puff, addScore, hurt, tileAt, stompBounce, krain: dog.krain, isSolid: (t) => isSolid(t), overlap: (a, b) => overlap(a, b), sayBubble: (lines, x, y) => drawSayBubble(lines, x, y, "#c82a3a", false, x) } });
  const worldLocal = (w, index) => Levels.worldInfo(w).findIndex((s) => s.index === index); // ワールド 5〜8
  const w4Local = (index) => Levels.WORLD4.indexOf(index);
  function openSnow(at, revealTo, arrive) {
    // 3-4 が できる 前に 3-3 を クリアしていたら、ここで 3-4 への 道を ひらく
    const next33 = Levels.WORLD3.indexOf(OBAKE) + 1;
    if ((obakeCleared || bakeDone) && snowMap.unlocked < next33 && (revealTo === undefined || revealTo < next33)) {
      revealTo = next33;
      if (at === undefined || at < 0 || at > next33 - 1) at = next33 - 1;
    }
    game.mode = "snow";
    game.modeTime = 0;
    snowMap.open(at, revealTo, arrive);
  }
  const w3Local = (index) => Levels.WORLD3.indexOf(index);
  function openBeach(at, revealTo, arrive, secretReveal, gateReveal) {
    game.mode = "beach";
    game.modeTime = 0;
    beachMap.open(at, revealTo, arrive, secretReveal, gateReveal);
  }
  const w2Local = (index) => Levels.WORLD2.indexOf(index); // ステージ全体の 番号 → ワールド 2 の 中の 番号

  function openMap(at, revealTo, byBoat) {
    game.mode = "map";
    game.modeTime = 0;
    worldMap.open(at, revealTo, byBoat);
  }
  const starArt = A.stars();
  const checkpointArt = [A.checkpoint(false), A.checkpoint(true)];
  const signArt = { down: A.sign("down"), right: A.sign("right") };
  const tilesets = {};
  const backgrounds = {};
  const castles = {};
  function tilesetFor(theme) {
    if (!tilesets[theme]) {
      tilesets[theme] = A.buildTileset(theme);
      backgrounds[theme] = A.buildBackground(theme);
      castles[theme] = A.castle(theme);
    }
    return tilesets[theme];
  }

  const PAL_ICE = { 0: "#9ae4ff", 1: "#1c3a6e", 2: "#4aa8e8", 4: "#d8f8ff", 5: "#3a78c8" }; // アイスポポ (全身 水色の 氷)
  const PAL_ICESHINE = { 0: "#ffffff", 1: "#1c3a6e", 2: "#d8f8ff", 4: "#ffffff", 5: "#3a78c8" };
  const PAL_SHIELD = { 4: "#ffd23a" };
  const PAL_STAR = [
    { 0: "#ffe14a", 2: "#e0a020" },
    { 0: "#6af0ff", 2: "#2aa0d0" },
    { 0: "#9aff6a", 2: "#40c040" },
    { 0: "#ffffff", 2: "#c0c0e0" },
  ];

  // ------------------------------------------------------------ 状態
  let hiScore = 0;
  try { hiScore = Number(localStorage.getItem("popo.hiscore")) || 0; } catch (e) { /* storage unavailable */ }

  const game = {
    mode: "title", // title | intro | play | dying | goal | gameover | ending
    paused: false,
    modeTime: 0,
    levelIndex: 0,
    lives: 3,
    score: 0,
    coins: 0,
    checkpoint: null,
    level: null,
    frame: 0,
  };

  let tapped = false;
  let L = null; // 現在のステージの実行時データ
  let player = null;

  function saveHi() {
    if (game.score > hiScore) {
      hiScore = game.score;
      try { localStorage.setItem("popo.hiscore", String(hiScore)); } catch (e) { /* storage unavailable */ }
    }
  }

  // ------------------------------------------------------------ タイル
  function tileAt(cx, cy) {
    if (cx < 0 || cx >= L.cols) return T.HARD; // 左右の端は壁
    if (cy < 0 || cy >= L.rows) return T.EMPTY;
    return L.tiles[cy * L.cols + cx];
  }
  function setTile(cx, cy, t) {
    if (cx < 0 || cx >= L.cols || cy < 0 || cy >= L.rows) return;
    L.tiles[cy * L.cols + cx] = t;
  }
  const isSolid = (t) => SOLID.has(t);

  // ------------------------------------------------------------ ステージ開始
  function loadLevel(index, fromCheckpoint) {
    const lv = Levels.build(index);
    tilesetFor(lv.theme);
    L = {
      ...lv,
      tiles: new Uint8Array(lv.tiles),
      enemies: [],
      items: [],
      lifts: [],
      nises: [],
      switches: [],
      pblocks: [],
      jellies: [],
      awas: [],
      icicles: [],
      ukis: [],
      fishes: [],
      warps: [],
      tide: lv.tide ? { t: TIDE.start, y: lv.tide.high * TILE, low: lv.tide.low * TILE, high: lv.tide.high * TILE, phase: "high", msg: 0 } : null,
      ptime: 0,
      particles: [],
      popups: [],
      bumps: new Map(),
      multi: new Map(),
      checkpoints: lv.deco.filter((d) => d.kind === "checkpoint").map((d) => ({ ...d, on: false })),
      signs: lv.deco.filter((d) => d.kind === "sign"),
      tips: lv.deco.filter((d) => d.kind === "tip"),
      candles: lv.deco.filter((d) => d.kind === "candle"),
      skis: lv.deco.filter((d) => d.kind === "ski"),
      cam: 0,
      timeLeft: lv.time,
      timeAcc: 0,
      hurried: false,
      flagY: 2 * TILE + 4 + ((lv.goalRows || lv.rows || 14) - 14) * TILE,
      goalRows: lv.goalRows || lv.rows || 14, // はたの ある 地面 (山の てっぺんの ゴールは 14)
      boss: null,
      bossLock: null,
      fireballs: [],
    };
    if (L.arena) L.arena = { ...L.arena, done: false };
    L.slopes = L.tiles.some((t) => t >= T.SLOPE_U && t <= T.SLOPE_D2L);
    L.trees = L.forest ? plantTrees() : null;
    for (const e of lv.entities) {
      if (e.kind === "enemy") spawnEnemy(e.type, e.x * TILE, (e.y + 1) * TILE);
      else if (e.kind === "nise") {
        L.nises.push({ cx: e.x, cy: e.y, x: e.x * TILE, y: e.y * TILE, state: "sleep", t: 0, runs: 0, dir: 1, tx: 0, peekT: 2 + Math.random() * 2 });
        L.tiles[e.y * L.cols + e.x] = T.NISE;
      } else if (e.kind === "ukiwa") {
        L.ukis.push({ x: e.x * TILE, y: (e.y + 1) * TILE, vx: -16, state: "float", t: Math.random() * 3, vy: 0 });
      } else if (e.kind === "fish") {
        L.fishes.push({ type: e.type, hx: e.x * TILE, hy: e.y * TILE, x: e.x * TILE, y: e.y * TILE, w: 14, h: 14, t: Math.random() * 6, vx: e.type === "goggle" ? -32 : 0, push: 0, dead: false, vy: 0 });
      } else if (e.kind === "warp") {
        L.warps.push({ x: e.x * TILE, y: e.y * TILE, to: e.to, side: e.to === "cove", inner: e.to === "oku" });
      } else if (e.kind === "icicle") {
        L.icicles.push({ x: e.x * TILE + 3, y: e.y * TILE, w: 10, h: 16, state: "hang", t: 0, vy: 0 });
      } else if (e.kind === "jelly") {
        const cyc = JELLY.soft + JELLY.warn + JELLY.spike;
        L.jellies.push({ x: e.x * TILE - 2, y: e.y * TILE + 2, y0: e.y * TILE, w: 20, h: 14, t: 0, off: ((e.x * 7) % 12) * (cyc / 12), squish: 0, spiky: false });
      } else if (e.kind === "ooawa") {
        L.awas.push({ x0: e.x * TILE - 2, y0: (e.y + 1) * TILE - 26, x: e.x * TILE - 2, y: (e.y + 1) * TILE - 26, w: 20, h: 22, t: 0, ride: false, rideT: 0, gone: null });
      } else if (e.kind === "pochi") {
        L.switches.push({ cx: e.x, cy: e.y, x: e.x * TILE + 1, y: e.y * TILE + 8, mode: e.mode, on: null, armed: true, tick: null });
      } else if (e.kind === "pblock") {
        L.pblocks.push({ cx: e.x, cy: e.y, type: e.type, sw: null, blink: false });
        L.tiles[e.y * L.cols + e.x] = e.type === "kabe" ? T.KABE : T.YUKA_OFF;
      } else if (e.kind === "lift") {
        const w = e.w * TILE;
        L.lifts.push({
          x: e.x * TILE, y: e.y * TILE, w, h: 8, axis: e.axis,
          x0: e.x * TILE, y0: e.y * TILE, range: e.range * TILE, speed: e.speed,
          t: 0, dx: 0, dy: 0, art: e.axis === "carpet" || e.axis === "leaf" || e.axis === "fuwa" || e.axis === "toke" ? null : e.axis === "tide" ? tilesets[lv.theme].raft(w) : tilesets[lv.theme].lift(w),
        });
      }
    }
    // ブロックは 左にあって いちばん近い スイッチに つながる
    for (const bl of L.pblocks) {
      for (const sw of L.switches) {
        if (sw.cx > bl.cx) continue;
        const best = bl.sw;
        if (!best || sw.cx > best.cx || (sw.cx === best.cx && Math.abs(sw.cy - bl.cy) < Math.abs(best.cy - bl.cy))) bl.sw = sw;
      }
    }
    let sx = lv.start.x * TILE;
    if (fromCheckpoint && game.checkpoint !== null) {
      const cp = L.checkpoints.find((c) => c.x === game.checkpoint);
      if (cp) {
        for (const c of L.checkpoints) if (c.x <= cp.x) c.on = true; // 手まえの はたに もどらない ように
        sx = cp.x * TILE;
      }
    }
    player = makePlayer(sx + 2, (lv.start.y + 2) * TILE - PLAYER_H);
    if (fromCheckpoint && game.checkpoint !== null) {
      const cp = L.checkpoints.find((c) => c.x === game.checkpoint);
      player.y = (cp && !L.ride ? cp.y + 2 : 12) * TILE - PLAYER_H; // フラッグの 足もとから
    }
    L.cam = clampCam(player.x - W * 0.4);
    L.camY = clampCamY(player.y + player.h / 2 - H * 0.55);
    if (lv.cave) tilesetFor("cave");
    if (lv.ride) rideInit(lv, fromCheckpoint && game.checkpoint !== null);
    if (lv.king) kingInit(lv);
    if (lv.dokuro) dokuroInit(lv);
    L.wind = lv.blizzard ? { phase: "calm", t: 3.5, dir: -1, k: 0 } : null;
    // 4-3: マジロボが お日さまに まほうを かける (いちど 見たら、やりなおしでは もう おこっている)
    L.senya = lv.senya ? senya.init(lv, fromCheckpoint && game.checkpoint !== null ? game.checkpoint : 0) : null;
    L.winds = lv.winds || []; L.vanes = lv.vanes || []; // 風 (js/sora.js)
    jungle.init(lv); // ツタ (js/jungle.js)
    kawa.init(lv); // 6-2 の 川 (js/kawa.js)
    iseki.init(lv); // ズドンブロック (js/iseki.js)
    train.init(lv); // 6-4 の 電車 (js/train.js)
    funka.init(lv); // 7-1 の ふんか (js/funka.js)
    senkan.init(lv); // 2-4 の せんかん (js/senkan.js)
    surf.init(lv); // 2-3 の サーフィン (js/surf.js)
    kouzan.init(lv); // 7-3 の トロッコ (js/kouzan.js)
    L.potStage = !!(lv.swim || lv.fushi);
    sensui.init(lv); // 2-5 の せんすいかん (js/sensui.js)
    fushigi.init(lv); // 2-6 の 水の 高さ (js/fushigi.js)
    kojo.init(lv); // 8-5 の こうじょう (js/kojo.js)
    kasei.init(lv); // 9-1 の 赤い 大地 (js/kasei.js)
    biru.init(lv); // 8-6 の クレインビル (js/biru.js)
    odori.init(lv); // 8-4 の 大通り (js/odori.js)
    okujo.init(lv); // 8-3 の 屋上と タワー (js/okujo.js)
    metro.init(lv); // 8-2 の 地下鉄 (js/metro.js)
    race.init(lv); // 8-1 の カーチェイス (js/race.js)
    toge.init(lv); // 7-6 の トゲキングと ドラゴン (js/toge.js)
    sakasa.init(lv); // 7-5 の じゅうりょく (js/sakasa.js)
    yogan.init(lv); // 7-4 の ようがん海 (js/yogan.js)
    onsen.init(lv); // 7-2 の 間けつせん (js/onsen.js)
    kichi.init(lv); // 6-5 の きち (js/kichi.js)
    obake.init(lv); // 6-6 の おばけフラワー (js/obake.js)
    yusou.init(lv); // 5-5 の 大ゆそうき (js/yusouki.js)
    dog.init(lv); // 5-4 の 飛行機たち (js/dogfight.js)
    L.gira = lv.gira ? gira.init(lv) : null;
    L.metal = lv.metal ? metal.init(lv) : null;
    L.sun = lv.sunMagic ? sunInit((fromCheckpoint && game.checkpoint !== null) || game.sunCut === index) : null;
    L.bake = null; L.lantern = null;
    if (index === OBAKE && (obakeCleared || bakeDone)) {
      L.bake = { x: 5 * TILE + 8, y: 12 * TILE - 6, t: 0, happy: bakeDone, pay: 0, near: false, face: -1, joy: 0 };
      if (!bakeDone && !game.bakeCarry) L.lantern = { x: 101 * TILE + 8, y: 5 * TILE, t: 0 };
    }
  }

  function makePlayer(x, y) {
    return {
      x, y, w: PLAYER_W, h: PLAYER_H, vx: 0, vy: 0,
      onGround: false, onLift: null, facing: 1,
      crouch: false, coyote: 0, buffer: 0, jumping: false,
      shield: false, star: 0, invuln: 0, ice: 0,
      animT: 0, landT: 0, hidden: false,
      combo: 0,
    };
  }

  function spawnEnemy(type, x, bottom) {
    const e = {
      type, x: x + 1, y: bottom - 14, w: 14, h: 14, vx: -30, vy: 0,
      alive: true, active: false, state: "walk", t: 0, onGround: false, combo: 0,
    };
    if (type === "kara") e.vx = -28;
    if (type === "toge") e.vx = -24;
    if (type === "pata") { e.baseY = e.y - 8; e.vx = -38; e.y = e.baseY; }
    // 湊の キャラ: カラツリー (かざりの ついた 大きな カラ) と グミウィール キャタピラー
    if (type === "karatree") { e.w = 24; e.h = 28; e.x = x - 4; e.y = bottom - e.h; e.vx = -20; }
    if (type === "gumicat") { e.w = 32; e.h = 30; e.x = x - 8; e.y = bottom - e.h; e.vx = -26; }
    // オバケやしきの オバケ
    if (type === "yurei") { e.w = 14; e.h = 14; e.baseY = e.y - 6; e.y = e.baseY; e.vx = -24; e.t = Math.random() * 3; }
    // 湊の ホバートゲ: ロケットで ふわふわ うかぶ トゲ (ふむと いたい)
    if (type === "hovertoge") { e.w = 24; e.h = 22; e.x = x - 5; e.baseY = bottom - 22; e.y = e.baseY; e.x0 = e.x; e.vx = -18; e.t = Math.random() * 6; }
    // 湊の さばくの キャラ: サボール (トゲトゲの サボテン。ふむと いたい) と ギラミッド (砂に かくれた ピラミッド)
    if (type === "saboru") { e.w = 16; e.h = 20; e.x = x - 1; e.y = bottom - e.h; e.vx = -16; e.hop = 1 + Math.random() * 2; }
    if (type === "giramid") { e.w = 30; e.h = 26; e.x = x - 8; e.y = bottom - e.h; e.vx = 0; e.state = "hide"; e.rise = 0; }
    // 湊の ヨツカラ: 4 本足で てくてく はやく 歩く カラの なかま。ふむと こうらに なって けれる
    if (type === "yotsukara") { e.type = "kara"; e.four = true; e.w = 18; e.h = 15; e.y = bottom - 15; e.x = x - 1; e.vx = -40; }
    // 湊の ジェットカラ (js/jungle.js)
    if (type === "jetkara") { e.w = 30; e.h = 24; e.x = x - 7; e.y = bottom - e.h; e.x0 = e.x; e.dir = -1; e.vx = -1; }
    if (type === "chochin") { e.w = 14; e.h = 18; e.y = bottom - e.h; e.vx = 0; e.wait = Math.random() * 0.6; }
    if (type === "karakasa") { e.w = 14; e.h = 22; e.y = bottom - e.h; e.vx = 0; e.wait = Math.random() * 0.8; }
    L.enemies.push(e);
    return e;
  }

  // ------------------------------------------------------------ ニセブロック
  // ふだんはレンガのふり (かたいタイル T.NISE)。ポポが地面を歩いて近づくと、目をあけて
  // 3 マス横へ逃げる。止まった直後は目をあけてキョロキョロ (このとき下からたたくチャンス)。
  // 3 回逃げるとつかれて、もう逃げない。下からたたくと ひっくり返って落ちる。
  const NISE = { notice: 3 * TILE, run: 3, speed: 150, peek: 0.9, rest: 0.5, maxRuns: 3 };

  function niseFree(cx, cy) {
    return cx >= 0 && cx < L.cols && tileAt(cx, cy) === T.EMPTY;
  }

  // dir の方へ何マス逃げられるか (0〜NISE.run)
  function niseRoom(n, dir) {
    let k = 0;
    while (k < NISE.run && niseFree(n.cx + dir * (k + 1), n.cy)) k++;
    return k;
  }

  function defeatNise(n) {
    if (n.state === "sleep" || n.state === "peek" || n.state === "tired") setTile(n.cx, n.cy, T.EMPTY);
    n.state = "dead";
    n.t = 0;
    n.vy = -240;
    n.vx = (player.x + player.w / 2 < n.x + 8 ? 1 : -1) * 30;
    addScore(1000, n.x, n.y - 8);
    spawnCoinPop(n.x, n.y);
    Snd.play("kick");
    puff(n.x + 8, n.y + 8, 6, "#f4a070");
  }

  // ------------------------------------------------------------ ポチッとスイッチ (1-2)
  const POCHI = { dur: 6, blink: 1.5, dashDelay: 0.9, dashSpeed: 130 };

  function pblockState(bl) {
    const g = bl.sw && bl.sw.on;
    if (!g) return { on: false, blink: false };
    let end = g.end;
    if (g.mode === "dash") end = g.t0 + POCHI.dashDelay + Math.max(0, bl.cx * TILE - g.sx) / POCHI.dashSpeed;
    if (L.ptime >= end) return { on: false, blink: false };
    const left = end - L.ptime;
    return { on: true, blink: left < POCHI.blink && Math.floor(left * 8) % 2 === 0 };
  }

  function updatePochi(dt) {
    if (!L.switches.length) return;
    L.ptime += dt;
    const p = player;
    const now = L.ptime;
    for (const sw of L.switches) {
      if (sw.on && now >= sw.on.end) sw.on = null;
      const over = p.x < sw.x + 14 && p.x + p.w > sw.x && p.y < sw.y + 8 && p.y + p.h > sw.y - 2;
      if (!over) sw.armed = true;
      // 上から ふむと ポチッ
      if (over && sw.armed && !sw.on && p.vy >= 0 && !p.dead) {
        sw.armed = false;
        sw.tick = null;
        let end = now + POCHI.dur;
        if (sw.mode === "dash") {
          let far = sw.x;
          for (const bl of L.pblocks) if (bl.sw === sw) far = Math.max(far, bl.cx * TILE);
          end = now + POCHI.dashDelay + (far - sw.x) / POCHI.dashSpeed + 0.6;
        }
        sw.on = { mode: sw.mode, t0: now, end, sx: sw.x };
        p.vy = -120; // ぴょこっと はねる
        Snd.play("stomp");
        L.popups.push({ x: sw.x - 6, y: sw.y - 22, text: sw.mode === "dash" ? "はしれ!" : "ポチッ", t: 0, jp: true });
      }
      // のこり 3・2・1
      if (sw.on && sw.mode === "time") {
        const left = Math.ceil(sw.on.end - now);
        if (left <= 3 && left !== sw.tick) {
          sw.tick = left;
          L.popups.push({ x: p.x + 5, y: p.y - 12, text: String(left), t: 0 });
          Snd.play("pochiTick");
        }
      }
    }
    for (const bl of L.pblocks) {
      const s = pblockState(bl);
      bl.blink = s.blink;
      const solid = bl.type === "yuka" ? s.on : !s.on;
      const idx = bl.cy * L.cols + bl.cx;
      const want = bl.type === "yuka" ? (solid ? T.YUKA : T.YUKA_OFF) : (solid ? T.KABE : T.KABE_OFF);
      if (L.tiles[idx] === want) continue;
      // かたくなる時、ポポが 中にいたら 待つ (はまらないように)
      if (solid && p.x < bl.cx * TILE + TILE && p.x + p.w > bl.cx * TILE && p.y < bl.cy * TILE + TILE && p.y + p.h > bl.cy * TILE) continue;
      L.tiles[idx] = want;
    }
  }

  function drawSwitches() {
    const cam = Math.floor(L.cam);
    for (const sw of L.switches) {
      const x = Math.round(sw.x - 1 - cam), y = sw.cy * TILE;
      if (x < -20 || x > W + 4) continue;
      const dash = sw.mode === "dash";
      const body = dash ? "#ffd23a" : "#ff4a78", dark = dash ? "#c07a10" : "#a01a40";
      ctx.fillStyle = A.OUTLINE; ctx.fillRect(x, y + 13, 16, 3);
      ctx.fillStyle = "#9a98a8"; ctx.fillRect(x + 1, y + 13, 14, 2);
      if (sw.on) {
        ctx.fillStyle = A.OUTLINE; ctx.fillRect(x + 2, y + 10, 12, 3);
        ctx.fillStyle = body; ctx.fillRect(x + 3, y + 11, 10, 1);
        ctx.fillStyle = dark; ctx.fillRect(x + 3, y + 12, 10, 1);
      } else {
        ctx.fillStyle = A.OUTLINE; ctx.fillRect(x + 4, y + 4, 8, 1); ctx.fillRect(x + 3, y + 5, 1, 1); ctx.fillRect(x + 12, y + 5, 1, 1); ctx.fillRect(x + 2, y + 6, 1, 7); ctx.fillRect(x + 13, y + 6, 1, 7);
        ctx.fillStyle = body; ctx.fillRect(x + 4, y + 5, 8, 1); ctx.fillRect(x + 3, y + 6, 10, 6);
        ctx.fillStyle = dark; ctx.fillRect(x + 3, y + 12, 10, 1); ctx.fillRect(x + 11, y + 6, 2, 6);
        ctx.fillStyle = "#ffffff"; ctx.fillRect(x + 5, y + 6, 2, 2);
        // はしれスイッチには 「→」
        if (dash) { ctx.fillStyle = A.OUTLINE; ctx.fillRect(x + 5, y + 9, 5, 1); ctx.fillRect(x + 8, y + 8, 1, 3); }
      }
    }
  }

  // スイッチの ブロック: ゆか (青) と かべ (赤むらさき)。出ていない時は 点線の わくだけ
  function drawPblock(t, x, y, cx, cy) {
    const yuka = t === T.YUKA || t === T.YUKA_OFF;
    const on = t === T.YUKA || t === T.KABE;
    const bl = L.pblocks.find((b) => b.cx === cx && b.cy === cy);
    const main = yuka ? "#3ab8ff" : "#c84ab8", dark = yuka ? "#1a5aa8" : "#6a1a6a", light = yuka ? "#b8ecff" : "#f0a8e8";
    if (on) {
      if (bl && bl.blink) { ctx.fillStyle = "#ffffff"; ctx.fillRect(x, y, 16, 16); ctx.fillStyle = main; ctx.fillRect(x + 2, y + 2, 12, 12); return; }
      ctx.fillStyle = A.OUTLINE; ctx.fillRect(x, y, 16, 16);
      ctx.fillStyle = main; ctx.fillRect(x + 1, y + 1, 14, 14);
      ctx.fillStyle = light; ctx.fillRect(x + 1, y + 1, 14, 2); ctx.fillRect(x + 1, y + 1, 2, 14);
      ctx.fillStyle = dark; ctx.fillRect(x + 1, y + 13, 14, 2); ctx.fillRect(x + 13, y + 1, 2, 14);
      ctx.fillStyle = dark; ctx.fillRect(x + 6, y + 6, 4, 4);
    } else {
      ctx.fillStyle = bl && bl.blink ? "#ffffff" : main;
      for (let k = 0; k < 16; k += 4) {
        ctx.fillRect(x + k, y, 2, 1); ctx.fillRect(x + k, y + 15, 2, 1);
        ctx.fillRect(x, y + k, 1, 2); ctx.fillRect(x + 15, y + k, 1, 2);
      }
    }
  }

  function updateNises(dt) {
    const p = player;
    const pcx = p.x + p.w / 2;
    for (const n of L.nises) {
      n.t += dt;
      if (n.state === "dead") {
        n.vy += 900 * dt;
        n.x += n.vx * dt;
        n.y += n.vy * dt;
        continue;
      }
      if (n.state === "run") {
        const step = NISE.speed * dt;
        n.x += n.dir * step;
        // 走っている間に下から頭が当たっても倒せる
        if (p.vy < 0 && p.x + p.w > n.x + 2 && p.x < n.x + TILE - 2 && p.y <= n.y + TILE && p.y > n.y + 4) {
          p.vy = 0;
          defeatNise(n);
          continue;
        }
        if ((n.dir > 0 && n.x >= n.tx) || (n.dir < 0 && n.x <= n.tx)) {
          n.x = n.tx;
          n.cx = Math.round(n.x / TILE);
          setTile(n.cx, n.cy, T.NISE);
          n.state = n.runs >= NISE.maxRuns ? "tired" : "peek";
          n.t = 0;
          Snd.play("bump");
        }
        continue;
      }
      if (n.state === "peek") {
        if (n.t > NISE.peek) { n.state = "sleep"; n.t = 0; n.peekT = 2.5 + Math.random() * 2; }
        continue;
      }
      if (n.state !== "sleep") continue; // tired: もう動かない
      // ポポが地面を歩いて、下の方から近づいてきたら逃げる
      const dx = n.x + TILE / 2 - pcx;
      const below = p.y >= n.y + TILE && p.y < n.y + 6 * TILE;
      if (n.t > NISE.rest && p.onGround && below && Math.abs(dx) < NISE.notice) {
        let dir = dx === 0 ? p.facing : Math.sign(dx);
        let room = niseRoom(n, dir);
        if (room === 0) { dir = -dir; room = niseRoom(n, dir); }
        if (room > 0) {
          setTile(n.cx, n.cy, T.EMPTY);
          n.state = "run";
          n.dir = dir;
          n.tx = (n.cx + dir * room) * TILE;
          n.runs++;
          n.t = 0;
          Snd.play("jump");
          L.popups.push({ x: n.x + 4, y: n.y - 10, text: "!", t: 0 });
        }
      }
    }
  }

  function drawNises() {
    const ts = tilesets[L.theme];
    const cam = L.cam;
    for (const n of L.nises) {
      const x = Math.round(n.x - cam);
      let y = Math.round(n.y);
      if (x < -16 || x > W || y > H) continue;
      if (n.state === "run") y += Math.round(-Math.abs(Math.sin(n.t * 18)) * 2);
      if (n.state === "dead") {
        ctx.save();
        ctx.translate(x, y + 16);
        ctx.scale(1, -1);
        ctx.drawImage(ts.brick, 0, 0);
        niseEyes(0, 0, "open", 0);
        ctx.restore();
        continue;
      }
      ctx.drawImage(ts.brick, x, y);
      let eyes = "none";
      let look = 0;
      if (n.state === "run") { eyes = "open"; look = n.dir; }
      else if (n.state === "peek") { eyes = "open"; look = Math.floor(n.t * 4) % 2 ? 1 : -1; }
      else if (n.state === "tired") { eyes = "tired"; }
      else if (n.t > n.peekT && n.t < n.peekT + 0.25) { eyes = "slit"; } // ときどき うす目 (ヒント)
      else if (n.t > n.peekT + 0.25) { n.t = NISE.rest + 0.01; n.peekT = 2.5 + Math.random() * 2; }
      niseEyes(x, y, eyes, look);
      if (n.state === "tired" && Math.floor(n.t * 3) % 2 === 0) {
        ctx.fillStyle = "#7ad0ff";
        ctx.fillRect(x + 14, y - 1 + (Math.floor(n.t * 3) % 4), 2, 3);
      }
    }
  }

  // 白い大きな目 2 つ (湊の絵: レンガに たて長の白目と黒目)
  function niseEyes(x, y, kind, look) {
    if (kind === "none") return;
    const K = "#1a1030";
    for (const ex of [2, 9]) {
      if (kind === "slit") {
        ctx.fillStyle = K; ctx.fillRect(x + ex, y + 7, 5, 3);
        ctx.fillStyle = "#ffffff"; ctx.fillRect(x + ex + 1, y + 8, 3, 1);
        continue;
      }
      const top = kind === "tired" ? 6 : 2;
      ctx.fillStyle = K;
      ctx.fillRect(x + ex + 1, y + top, 3, 1);
      ctx.fillRect(x + ex, y + top + 1, 5, 13 - top);
      ctx.fillRect(x + ex + 1, y + 14, 3, 1);
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(x + ex + 1, y + top + 1, 3, 13 - top);
      ctx.fillStyle = K;
      const px = x + ex + (look > 0 ? 2 : look < 0 ? 1 : 1);
      ctx.fillRect(px, y + (kind === "tired" ? 9 : 6), 2, 4);
    }
  }

  // ------------------------------------------------------------ スコア・演出
  function addScore(n, x, y) {
    game.score += n;
    if (x !== undefined) L.popups.push({ x, y, text: String(n), t: 0 });
  }
  function addCoin(x, y) {
    game.coins++;
    addScore(200);
    Snd.play("coin");
    if (game.coins >= 100) {
      game.coins -= 100;
      oneUp(x, y);
    }
  }
  function oneUp(x, y) {
    game.lives++;
    Snd.play("oneup");
    if (x !== undefined) L.popups.push({ x, y, text: "1UP", t: 0 });
  }
  function puff(x, y, n = 4, color = "#ffffff") {
    for (let i = 0; i < n; i++) {
      L.particles.push({
        x, y, vx: (Math.random() - 0.5) * 60, vy: -Math.random() * 40 - 10,
        g: 60, life: 0.35, t: 0, color, size: 2,
      });
    }
  }
  // あわ (水の中): ゆらゆら 上に のぼる 白い わ
  function bubble(x, y) {
    L.particles.push({ x, y, vx: (Math.random() - 0.5) * 10, vy: -30 - Math.random() * 20, g: -20, life: 1.6, t: 0, bubble: true, size: 2 + Math.floor(Math.random() * 3) });
  }
  function sparkle(x, y, color) {
    L.particles.push({ x, y, vx: (Math.random() - 0.5) * 30, vy: -20 - Math.random() * 30, g: 0, life: 0.4, t: 0, color, size: 1 });
  }
  function debris(cx, cy) {
    const th = tilesets[L.theme].theme;
    for (const [vx, vy, ox, oy] of [[-70, -330, 0, 0], [70, -330, 8, 0], [-60, -220, 0, 8], [60, -220, 8, 8]]) {
      L.particles.push({ x: cx * TILE + ox, y: cy * TILE + oy, vx, vy, g: 1200, life: 1.2, t: 0, color: th.brick, size: 6, outline: true });
    }
  }

  // ------------------------------------------------------------ 衝突 (タイル)
  function overlapsSolid(x, y, w, h) {
    const x0 = Math.floor(x / TILE);
    const x1 = Math.floor((x + w - 0.001) / TILE);
    const y0 = Math.floor(y / TILE);
    const y1 = Math.floor((y + h - 0.001) / TILE);
    for (let cy = y0; cy <= y1; cy++) {
      for (let cx = x0; cx <= x1; cx++) {
        if (isSolid(tileAt(cx, cy))) return true;
      }
    }
    return false;
  }

  // ---- ななめの さか: 足もとの まん中の 高さを しらべる
  function slopeY(x, foot) {
    const cx = Math.floor(x / TILE);
    let best = null;
    for (let cy = Math.floor((foot - 14) / TILE); cy <= Math.floor((foot + 14) / TILE); cy++) {
      const t = tileAt(cx, cy);
      let s = null;
      const o = x - cx * TILE;
      if (t === T.SLOPE_U) s = cy * TILE + TILE - o;
      else if (t === T.SLOPE_D) s = cy * TILE + o;
      else if (t === T.SLOPE_U2L) s = (cy + 1) * TILE - 2 * o;
      else if (t === T.SLOPE_U2H) s = (cy + 2) * TILE - 2 * o;
      else if (t === T.SLOPE_D2H) s = cy * TILE + 2 * o;
      else if (t === T.SLOPE_D2L) s = (cy - 1) * TILE + 2 * o;
      if (s !== null && (best === null || Math.abs(s - foot) < Math.abs(best - foot))) best = s;
    }
    return best;
  }
  // さかの 上に のせる (おちてきたとき、または さかを あるいているとき)。のったら true
  function snapSlope(b, wasGround) {
    if (b.vy < 0) return false;
    const s = slopeY(b.x + b.w / 2, b.y + b.h);
    if (s === null) return false;
    const foot = b.y + b.h;
    if ((foot >= s - 0.5 && foot - s < 14) || (wasGround && s - foot >= 0 && s - foot < 12)) {
      b.y = s - b.h; b.vy = 0;
      return true;
    }
    return false;
  }

  // 汎用の移動 + タイル衝突。結果フラグを返す
  function moveBody(b, dt, opts = {}) {
    const res = { hitX: false, hitTop: false, hitBottom: false, headTiles: [] };
    // X
    b.x += b.vx * dt;
    if (b.vx !== 0) {
      const y0 = Math.floor(b.y / TILE);
      const y1 = Math.floor((b.y + b.h - 0.001) / TILE);
      // さかの 上では、足もとの ちいさな だん (8px まで) は のりこえる
      // さかの 上 (まん中が さか) では、となりの 地面に 体の はしが すこし めりこんでも よい
      const onSlope = opts.slope && slopeY(b.x + b.w / 2, b.y + b.h) !== null;
      const stepUp = (cx, cy) => opts.slope && cy === y1 && b.y + b.h - cy * TILE <= 12 && !isSolid(tileAt(cx, cy - 1)) && !overlapsSolid(b.x, cy * TILE - b.h, b.w, b.h);
      if (b.vx > 0) {
        const cx = Math.floor((b.x + b.w - 0.001) / TILE);
        for (let cy = y0; cy <= y1; cy++) {
          if (isSolid(tileAt(cx, cy))) {
            if (onSlope) break;
            if (stepUp(cx, cy)) { b.y = cy * TILE - b.h; break; }
            b.x = cx * TILE - b.w; res.hitX = true; break;
          }
        }
      } else {
        const cx = Math.floor(b.x / TILE);
        for (let cy = y0; cy <= y1; cy++) {
          if (isSolid(tileAt(cx, cy))) {
            if (onSlope) break;
            if (stepUp(cx, cy)) { b.y = cy * TILE - b.h; break; }
            b.x = (cx + 1) * TILE; res.hitX = true; break;
          }
        }
      }
    }
    // Y
    const prevBottom = b.y + b.h;
    b.y += b.vy * dt;
    const x0 = Math.floor(b.x / TILE);
    const x1 = Math.floor((b.x + b.w - 0.001) / TILE);
    if (b.vy > 0) {
      const cy = Math.floor((b.y + b.h - 0.001) / TILE);
      for (let cx = x0; cx <= x1; cx++) {
        const t = tileAt(cx, cy);
        const oneWay = t === T.CLOUD && prevBottom <= cy * TILE + 0.5;
        if (isSolid(t) || oneWay) {
          b.y = cy * TILE - b.h;
          b.vy = 0;
          res.hitBottom = true;
          break;
        }
      }
    } else if (b.vy < 0) {
      const cy = Math.floor(b.y / TILE);
      for (let cx = x0; cx <= x1; cx++) {
        if (isSolid(tileAt(cx, cy))) res.headTiles.push(cx);
      }
      if (res.headTiles.length) {
        // 角に少しだけ当たった場合は横にずらして通す (コーナー補正)
        if (opts.cornerFix && res.headTiles.length === 1) {
          const cx = res.headTiles[0];
          const leftOver = b.x + b.w - cx * TILE;
          const rightOver = (cx + 1) * TILE - b.x;
          if (leftOver <= 6 && !overlapsSolid(cx * TILE - b.w, b.y, b.w, b.h)) {
            b.x = cx * TILE - b.w;
            res.headTiles = [];
            return res;
          }
          if (rightOver <= 6 && !overlapsSolid((cx + 1) * TILE, b.y, b.w, b.h)) {
            b.x = (cx + 1) * TILE;
            res.headTiles = [];
            return res;
          }
        }
        b.y = (cy + 1) * TILE;
        b.vy = 0;
        res.hitTop = true;
        res.headRow = cy;
      }
    }
    return res;
  }

  // ------------------------------------------------------------ ブロックを叩く
  function bumpTile(cx, cy, byPlayer) {
    const t = tileAt(cx, cy);
    const key = cy * L.cols + cx;
    const px = cx * TILE;
    const py = cy * TILE;
    if (t === T.BRICK) {
      if (byPlayer) {
        setTile(cx, cy, T.EMPTY);
        debris(cx, cy);
        addScore(50);
        Snd.play("brick");
      } else {
        L.bumps.set(key, 0);
        Snd.play("bump");
      }
    } else if (t === T.QCOIN || t === T.MULTI) {
      L.bumps.set(key, 0);
      spawnCoinPop(px, py);
      if (t === T.QCOIN) setTile(cx, cy, T.USED);
      else {
        const n = (L.multi.get(key) || 0) + 1;
        L.multi.set(key, n);
        if (n >= 6) setTile(cx, cy, T.USED);
      }
    } else if (t === T.NISE) {
      const n = L.nises.find((q) => q.cx === cx && q.cy === cy && q.state !== "dead");
      if (n) defeatNise(n);
      return;
    } else if (t === T.QPOWER || t === T.QSTAR) {
      L.bumps.set(key, 0);
      setTile(cx, cy, T.USED);
      spawnItem(t === T.QSTAR ? "star" : "berry", px, py);
      Snd.play("appear");
    } else {
      Snd.play("bump");
      return;
    }
    // 上に乗っている敵・アイテムを跳ね上げる
    for (const e of L.enemies) {
      if (!e.alive || e.state === "dead") continue;
      if (e.x + e.w > px && e.x < px + TILE && Math.abs(e.y + e.h - py) < 4) killEnemy(e, 1, true);
      // ホバートゲは ブロックの 上に ういていても、下から たたくと ゆれが とどいて たおせる
      else if (e.type === "hovertoge" && e.x + e.w > px - 6 && e.x < px + TILE + 6 && e.y + e.h <= py + 4 && py - (e.y + e.h) < 48) {
        killEnemy(e, 1, true);
        puff(e.x + 12, e.y + 4, 8, "#ffd23a");
      }
    }
    for (const it of L.items) {
      if (it.x + it.w > px && it.x < px + TILE && Math.abs(it.y + it.h - py) < 4) { it.vy = -250; it.vx = it.x + it.w / 2 < px + 8 ? -Math.abs(it.vx) : Math.abs(it.vx); }
    }
    // 上のコインも取れる
    if (tileAt(cx, cy - 1) === T.COIN) {
      setTile(cx, cy - 1, T.EMPTY);
      spawnCoinPop(px, py - TILE);
    }
  }

  function spawnCoinPop(x, y) {
    L.particles.push({ coin: true, x, y: y - 4, vx: 0, vy: -320, g: 900, life: 0.55, t: 0 });
    addCoin(x, y - 20);
    L.popups.push({ x: x + 2, y: y - 24, text: "200", t: 0 });
  }

  function spawnItem(type, x, y) {
    L.items.push({
      type, x: x + 1, y: y, w: 14, h: 14, vx: 0, vy: 0,
      emerge: 0, baseY: y - 15, t: 0,
    });
  }

  // ------------------------------------------------------------ しおの みちひき (2-2)
  // ひきしお → みちてくる → まんちょう → ひいていく を くりかえす。start は 最初の 時間 (まんちょうの とちゅうから)
  const TIDE = { low: 5.2, rise: 2.6, high: 4.2, fall: 2.4, start: 5.2 + 2.6 + 1.6 };
  function tidePhase(t) {
    const T0 = TIDE, cyc = T0.low + T0.rise + T0.high + T0.fall;
    let u = t % cyc;
    if (u < T0.low) return { phase: "low", k: 0 };
    u -= T0.low;
    if (u < T0.rise) return { phase: "rise", k: u / T0.rise };
    u -= T0.rise;
    if (u < T0.high) return { phase: "high", k: 1 };
    u -= T0.high;
    return { phase: "fall", k: 1 - u / T0.fall };
  }
  function updateTide(dt) {
    const td = L.tide;
    if (L.secretZone && player.x > L.secretZone * TILE) { td.y = td.low; td.msg = 0; return; } // いりえは しずか
    td.t += dt;
    const { phase, k } = tidePhase(td.t);
    if (phase !== td.phase) {
      if (phase === "rise") { Snd.play("tide"); td.msg = 1.8; }
      td.phase = phase;
    }
    if (td.msg > 0) td.msg -= dt;
    const e2 = 0.5 - Math.cos(k * Math.PI) / 2;
    td.y = td.low + (td.high - td.low) * e2;
    // 海に しずんだ てきは ながされる
    for (const e of L.enemies) {
      if (!e.alive || e.state === "dead" || e.type === "pata") continue;
      if (e.y + e.h * 0.5 > td.y) {
        e.state = "dead"; e.vy = -140; e.vx = 0; e.t = 0;
        for (let i = 0; i < 6; i++) L.particles.push({ x: e.x + 7, y: td.y, vx: (Math.random() - 0.5) * 80, vy: -80 - Math.random() * 80, g: 500, life: 0.5, t: 0, color: "#ffffff", size: 2 });
      }
    }
  }
  function drawTide() {
    const td = L.tide, y = Math.round(td.y), t = game.frame / 60;
    ctx.fillStyle = "rgba(40,120,210,0.55)";
    ctx.fillRect(0, y + 2, W, H - y);
    ctx.fillStyle = "rgba(20,80,170,0.35)";
    ctx.fillRect(0, y + 10, W, H - y);
    // なみの 線
    for (let x = 0; x < W; x += 2) {
      const wx = x + Math.floor(L.cam) ;
      const dy = Math.round(Math.sin(wx * 0.09 + t * 3) * 1.5);
      ctx.fillStyle = "rgba(210,245,255,0.95)";
      ctx.fillRect(x, y + dy, 2, 2);
      if ((wx >> 1) % 9 === Math.floor(t * 4) % 9) { ctx.fillStyle = "#ffffff"; ctx.fillRect(x, y + dy - 1, 2, 1); }
    }
    // しおが みちてくる!
    if (td.msg > 0 && Math.floor(td.msg * 6) % 2 === 0) {
      ctx.font = PRO_FONT; ctx.textBaseline = "top"; ctx.textAlign = "center";
      ctx.fillStyle = A.OUTLINE;
      for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) ctx.fillText("しおが みちてくる!", W / 2 + dx, 40 + dy);
      ctx.fillStyle = "#8ad8ff"; ctx.fillText("しおが みちてくる!", W / 2, 40);
      ctx.textAlign = "left";
    }
  }
  // しおの メーター (右上): 今の 水の 高さと、上がるか 下がるか
  function drawTideMeter() {
    const td = L.tide, x = W - 62, y = 30, h = 26;
    ctx.fillStyle = A.OUTLINE; ctx.fillRect(x - 1, y - 1, 8, h + 2);
    ctx.fillStyle = "#e8d8a0"; ctx.fillRect(x, y, 6, h);
    const lv = (td.low - td.y) / (td.low - td.high);
    const wh = Math.round(4 + lv * (h - 4));
    ctx.fillStyle = "#3a8ad8"; ctx.fillRect(x, y + h - wh, 6, wh);
    ctx.fillStyle = "#ff5a6a"; ctx.fillRect(x - 3, y + Math.round(h * 0.15), 12, 1); // あぶない 線
    const up = td.phase === "rise" || (td.phase === "low" && tidePhase(td.t + 1.2).phase === "rise");
    const dn = td.phase === "fall" || (td.phase === "high" && tidePhase(td.t + 1.0).phase === "fall");
    ctx.fillStyle = up ? "#ff5a6a" : dn ? "#6af06a" : "#ffffff";
    const ax = x + 10, ay = y + 8;
    if (up) { ctx.fillRect(ax + 2, ay, 1, 1); ctx.fillRect(ax + 1, ay + 1, 3, 1); ctx.fillRect(ax, ay + 2, 5, 1); ctx.fillRect(ax + 2, ay + 3, 1, 5); }
    else if (dn) { ctx.fillRect(ax + 2, ay, 1, 5); ctx.fillRect(ax, ay + 5, 5, 1); ctx.fillRect(ax + 1, ay + 6, 3, 1); ctx.fillRect(ax + 2, ay + 7, 1, 1); }
    else { ctx.fillRect(ax, ay + 3, 5, 2); }
  }

  // ------------------------------------------------------------ ドカン (ひみつの ステージへ)
  function enterPipe(w) {
    game.mode = "pipe";
    game.modeTime = 0;
    game.pipe = w;
    player.vx = 0; player.vy = 0;
    if (w.side) { player.x = w.x - 3 - player.w; player.y = w.y + 2 * TILE - player.h; player.facing = 1; }
    else player.x = w.x + 16 - player.w / 2;
    Snd.stopMusic();
    Snd.play("pipe");
  }
  // よこむきの ドカン (すなの はしらに めりこんでいる)。口は 左
  function drawSidePipe(w) {
    const th = tilesets[L.theme].theme, O = A.OUTLINE;
    const x = Math.round(w.x - L.cam), y = w.y;
    if (x < -40 || x > W) return;
    // つつは すなの はしらの 中へ うまっている
    ctx.fillStyle = O; ctx.fillRect(x + 6, y + 3, 22, 26);
    ctx.fillStyle = th.pipe; ctx.fillRect(x + 7, y + 4, 21, 24);
    ctx.fillStyle = th.pipeLight; ctx.fillRect(x + 7, y + 7, 21, 3);
    ctx.fillStyle = th.pipeDark; ctx.fillRect(x + 7, y + 22, 21, 6);
    // うまった ところの すな (ギザギザ)
    for (let k = 0; k < 13; k++) {
      const yy = y + 2 + k * 2, dx = (k * 5) % 4;
      ctx.fillStyle = th.ground; ctx.fillRect(x + 22 + dx, yy, 8, 2);
      ctx.fillStyle = th.groundDark; ctx.fillRect(x + 22 + dx, yy, 1, 2);
    }
    // 口の ふち
    ctx.fillStyle = O; ctx.fillRect(x - 3, y, 10, 32);
    ctx.fillStyle = th.pipe; ctx.fillRect(x - 2, y + 1, 8, 30);
    ctx.fillStyle = th.pipeLight; ctx.fillRect(x - 1, y + 1, 2, 30);
    ctx.fillStyle = th.pipeDark; ctx.fillRect(x + 4, y + 1, 2, 30);
  }
  function drawPipeFront() { // しずんでいく ポポの 前に ドカンを かさねる
    if (game.pipe.side) { drawSidePipe(game.pipe); return; }
    const w = game.pipe, ts = tilesets[L.theme], x = Math.round(w.x - L.cam);
    ctx.drawImage(ts.pipe.TL, x, w.y); ctx.drawImage(ts.pipe.TR, x + TILE, w.y);
    ctx.drawImage(ts.pipe.L, x, w.y + TILE); ctx.drawImage(ts.pipe.R, x + TILE, w.y + TILE);
  }

  // ------------------------------------------------------------ 海の なかま (ピカイカ / ゴーグルン)
  const seaArt = A.seaFrames();
  function updateFishes(dt) {
    const p = player;
    for (const f of L.fishes) {
      f.t += dt;
      if (f.dead) { f.vy += 500 * dt; f.y += f.vy * dt; continue; }
      if (f.type === "ika") {
        // ふわふわ 上下。ときどき ポポの ほうへ すいっと およぐ
        f.push -= dt;
        if (f.push <= -2.4 && Math.abs(p.x - f.x) < 140) { f.push = 0.6; f.vx = Math.sign(p.x - f.x) * 70; }
        f.vx *= Math.pow(0.35, dt);
        f.x += f.vx * dt;
        f.x += (f.hx - f.x) * Math.min(1, dt * 0.25);
        f.y = f.hy + Math.sin(f.t * 1.6) * 22;
        if (L.fushi) f.y = fushigi.fishY(f); // 2-6: 水が へると ゆかで ぴちぴち
      } else {
        // ゴーグルン: 左右に いったり きたり
        f.x += f.vx * dt;
        if (f.x < f.hx - 48 || f.x > f.hx + 48 || isSolid(tileAt(Math.floor((f.x + (f.vx < 0 ? 0 : 16)) / TILE), Math.floor((f.y + 8) / TILE)))) { f.vx = -f.vx; f.x += f.vx * dt * 2; }
        f.y = f.hy + Math.sin(f.t * 3) * 3;
      }
      if (game.mode !== "play") continue;
      const box = { x: f.x + 1, y: f.y + 2, w: 15, h: 13 };
      if (!overlap(p, box)) continue;
      const prevBottom = p.y + p.h - p.vy * dt;
      if (p.star > 0 || (p.vy > 0 && prevBottom <= box.y + 7)) {
        f.dead = true; f.vy = -120;
        addScore(200, f.x + 4, f.y - 6);
        Snd.play("stomp");
        if (p.star <= 0) p.vy = -220;
        for (let i = 0; i < 5; i++) sparkle(f.x + 8, f.y + 8, f.type === "ika" ? "#ffc0ec" : "#ffd08a");
      } else hurt();
    }
  }
  function drawFishes() {
    for (const f of L.fishes) {
      const x = Math.round(f.x - L.cam), y = Math.round(f.y);
      if (x < -24 || x > W + 4 || y > L.camY + H) continue;
      const step = Math.floor(f.t * 4) % 2;
      if (f.type === "ika") {
        // ピンク ⇄ 青 に ひかる (まわりも ぼんやり ひかる)
        const k = (Math.sin(f.t * 2.2) + 1) / 2;
        ctx.globalAlpha = 0.25;
        ctx.fillStyle = k < 0.5 ? "#ff8ad8" : "#7ad0ff";
        ctx.beginPath(); ctx.arc(x + 9, y + 9, 15 + Math.sin(f.t * 4) * 2, 0, Math.PI * 2); ctx.fill();
        ctx.globalAlpha = 1;
        const yy = y - 4;
        if (f.dead) { ctx.save(); ctx.translate(x + 9, yy + 12); ctx.scale(1, -1); ctx.drawImage(seaArt.ikaPink[0], -9, -12); ctx.restore(); continue; }
        ctx.drawImage(seaArt.ikaPink[step], x, yy);
        ctx.globalAlpha = k;
        ctx.drawImage(seaArt.ikaBlue[step], x, yy);
        ctx.globalAlpha = 1;
      } else {
        const img = seaArt.goggle[step][f.vx > 0 ? "r" : "l"];
        if (f.dead) { ctx.save(); ctx.translate(x + 11, y + 9); ctx.scale(1, -1); ctx.drawImage(img, -11, -9); ctx.restore(); continue; }
        ctx.drawImage(img, x - 3, y - 2);
      }
    }
  }

  // ------------------------------------------------------------ うきわグミ (2-2)
  // うきわに のって 海に うかんでいる グミ。しおと いっしょに 上がり下がり して、ゆっくり ただよう。
  // 上から ふむと たおせる。よこから さわると いたい
  function ukiFloor(cx, fromY) { // その 列で fromY より 下の いちばん上の 地面
    for (let r = Math.max(0, Math.floor(fromY / TILE)); r < L.rows; r++) if (isSolid(tileAt(cx, r))) return r * TILE;
    return H + 40;
  }
  function updateUkis(dt) {
    const p = player;
    for (const u of L.ukis) {
      u.t += dt;
      if (u.state === "dead") { u.vy += 900 * dt; u.y += u.vy * dt; continue; }
      const sea = L.tide ? L.tide.y : 12 * TILE;
      // かべ (すなの はしら) に ぶつかったら むきを かえる
      const nx = u.x + u.vx * dt;
      const ahead = Math.floor((u.vx < 0 ? nx + 1 : nx + 19) / TILE);
      if (isSolid(tileAt(ahead, Math.floor((u.y - 6) / TILE))) || isSolid(tileAt(ahead, Math.floor((u.y - 14) / TILE)))) u.vx = -u.vx;
      else u.x = nx;
      const floor = ukiFloor(Math.floor((u.x + 10) / TILE), u.y - 12);
      const target = Math.min(sea + 1, floor) + Math.round(Math.sin(u.t * 3) * 1);
      u.y += (target - u.y) * Math.min(1, dt * 8);
      if (game.mode !== "play") continue;
      const box = { x: u.x + 2, y: u.y - 20, w: 16, h: 20 };
      if (!overlap(p, box)) continue;
      const prevBottom = p.y + p.h - p.vy * dt;
      if (p.star > 0 || (p.vy > 0 && prevBottom <= box.y + 8)) {
        u.state = "dead"; u.vy = -220;
        addScore(200, u.x + 4, u.y - 24);
        Snd.play("stomp");
        if (p.star <= 0) { p.vy = -300; p.y = box.y - p.h; }
        for (let i = 0; i < 5; i++) sparkle(u.x + 10, u.y - 10, "#ffffff");
      } else hurt();
    }
  }
  function drawUkis() {
    const art = enemyArtFor(L.theme);
    for (const u of L.ukis) {
      const x = Math.round(u.x - L.cam), y = Math.round(u.y);
      if (x < -24 || x > W + 4) continue;
      const step = Math.floor(u.t * 3) % 2;
      const img = art.gumi[step][u.vx > 0 ? "r" : "l"];
      if (u.state === "dead") { // グミが ぽーんと とんで、うきわは のこる
        ctx.save(); ctx.translate(x + 10, y - 12); ctx.scale(1, -1); ctx.drawImage(img, -8, -8); ctx.restore();
        continue;
      }
      ctx.drawImage(img, x + 2, y - 19);
    }
    for (const u of L.ukis) { // うきわ (赤と 白)
      const x = Math.round(u.x - L.cam), y = Math.round(u.y + (u.state === "dead" ? 0 : 0));
      if (x < -24 || x > W + 4) continue;
      const ry = u.state === "dead" ? Math.round((L.tide ? L.tide.y : 12 * TILE) + 1) : y;
      ctx.fillStyle = A.OUTLINE; ctx.fillRect(x, ry - 7, 20, 7); ctx.fillRect(x + 2, ry - 8, 16, 9);
      for (let k = 0; k < 4; k++) { ctx.fillStyle = k % 2 ? "#ffffff" : "#ff4a5a"; ctx.fillRect(x + 1 + k * 4.5, ry - 6, 5, 5); }
      ctx.fillStyle = "#ff8a9a"; ctx.fillRect(x + 3, ry - 6, 3, 1);
      ctx.fillStyle = "rgba(255,255,255,0.8)"; ctx.fillRect(x + 12, ry - 6, 2, 1);
    }
  }

  // 氷の 上の すべりかた (ふつうの 何ばいか)
  const ICE = { accel: 0.35, friction: 0.12, skid: 0.25 };

  // ------------------------------------------------------------ つらら (ワールド 3)
  // 天井から さがっている。ポポが 下に 来ると ぷるぷる ふるえて (合図)、おちてくる。当たると いたい。地面で くだける
  function updateIcicles(dt) {
    const p = player;
    for (const c of L.icicles) {
      if (c.state === "gone") continue;
      c.t += dt;
      if (c.state === "hang") {
        const dx = p.x + p.w / 2 - (c.x + c.w / 2);
        if (p.y > c.y && dx > -40 && dx < 24) { c.state = "shake"; c.t = 0; Snd.play("crack"); }
      } else if (c.state === "shake") {
        if (c.t > 0.45) { c.state = "fall"; c.t = 0; c.vy = 0; }
      } else if (c.state === "fall") {
        c.vy = Math.min(c.vy + 1400 * dt, 520);
        c.y += c.vy * dt;
        const ty = Math.floor((c.y + c.h) / TILE);
        if (isSolid(tileAt(Math.floor((c.x + c.w / 2) / TILE), ty)) || c.y > H) {
          c.state = "gone";
          Snd.play("shatter");
          for (let i = 0; i < 8; i++) L.particles.push({ x: c.x + c.w / 2, y: ty * TILE - 2, vx: (Math.random() - 0.5) * 140, vy: -80 - Math.random() * 120, g: 700, life: 0.6, t: 0, color: i % 2 ? "#ffffff" : "#9ad8f8", size: 2 });
        }
      }
      if (c.state !== "gone" && game.mode === "play" && overlap(p, { x: c.x + 2, y: c.y + 2, w: c.w - 4, h: c.h - 4 })) {
        if (c.state === "fall") { c.state = "gone"; for (let i = 0; i < 6; i++) sparkle(c.x + 5, c.y + 10, "#ffffff"); }
        hurt();
      }
    }
  }
  function drawIcicles() {
    const O = A.OUTLINE;
    for (const c of L.icicles) {
      if (c.state === "gone") continue;
      const shake = c.state === "shake" ? (Math.floor(c.t * 30) % 2 ? 1 : -1) : 0;
      const x = Math.round(c.x - L.cam) + shake, y = Math.round(c.y);
      if (x < -16 || x > W + 4) continue;
      ctx.fillStyle = O; ctx.beginPath(); ctx.moveTo(x - 1, y); ctx.lineTo(x + c.w + 1, y); ctx.lineTo(x + c.w / 2, y + c.h + 1); ctx.fill();
      ctx.fillStyle = "#9ad8f8"; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + c.w, y); ctx.lineTo(x + c.w / 2, y + c.h); ctx.fill();
      ctx.fillStyle = "#ffffff"; ctx.fillRect(x + 2, y + 1, 2, Math.round(c.h * 0.5));
    }
  }
  // ふりつづける 雪 (ゆきやまの ステージ)
  function drawSnowfall() {
    ctx.fillStyle = "#ffffff";
    const t = game.frame / 60;
    for (let i = 0; i < 50; i++) {
      const sp = 18 + (i % 4) * 8;
      const x = ((i * 97.3 + Math.sin(t + i) * 8 + t * 10 - L.cam * (0.3 + (i % 3) * 0.2)) % W + W) % W;
      const y = (i * 41.7 + t * sp) % H;
      ctx.fillRect(Math.round(x), Math.round(y), i % 5 ? 1 : 2, i % 5 ? 1 : 2);
    }
  }

  // ------------------------------------------------------------ かべキック (1-3 かべキックの とう だけ)
  // 空中で かべに ふれて A → かべを けって 反対へ とぶ。かべの方へ レバーを入れると ずるずる すべる
  const KABE = { kickUp: 400, kickSide: 175, lock: 0.16, slide: 95, grace: 0.09 };
  function wallSideOf(p) {
    for (const side of [1, -1]) {
      const px = side > 0 ? p.x + p.w + 0.5 : p.x - 0.5;
      if (px < 0 || px >= L.cols * TILE) continue;
      const cx = Math.floor(px / TILE);
      if (isSolid(tileAt(cx, Math.floor((p.y + p.h * 0.5) / TILE))) && isSolid(tileAt(cx, Math.floor((p.y + 5) / TILE)))) return side;
    }
    return 0;
  }
  function wallKick(p, dt, dir, jumpedNow) {
    p.kickLock = Math.max(0, (p.kickLock || 0) - dt);
    p.wallGrace = Math.max(0, (p.wallGrace || 0) - dt);
    p.sliding = false;
    if (p.onGround || jumpedNow) { if (p.onGround) p.wallGrace = 0; return; }
    const side = wallSideOf(p);
    if (side) { p.wallGrace = KABE.grace; p.lastWall = side; }
    const wall = side || (p.wallGrace > 0 ? p.lastWall : 0);
    const wx = (s) => (s > 0 ? p.x + p.w : p.x);
    if (wall && p.buffer > 0) {
      p.vy = -KABE.kickUp;
      p.vx = -wall * KABE.kickSide;
      p.facing = -wall;
      p.buffer = 0;
      p.wallGrace = 0;
      p.kickLock = KABE.lock;
      p.kickFrom = wall;
      p.jumping = true;
      Snd.play("wallkick");
      puff(wx(wall), p.y + p.h * 0.5, 4);
      return;
    }
    if (side && dir === side && p.vy > 0) {
      p.sliding = true;
      p.facing = -side;
      if (p.vy > KABE.slide) p.vy = KABE.slide;
      p.slideT = (p.slideT || 0) + dt;
      if (p.slideT > 0.09) { p.slideT = 0; puff(wx(side), p.y + p.h * 0.5 + (Math.random() * 8 - 4), 1); }
    }
  }

  // ------------------------------------------------------------ ぷるクラゲ と おおあわ (2-1 クラゲかいがん)
  // クラゲ: やわらかい 時は 上から ふむと 大きく はねる (A を おしたままだと もっと 高い)。横や 下から さわっても 平気。
  //         赤く 点めつしたら 合図。トゲを 出したら どこから さわっても アウト。トゲの 時間は クラゲごとに ずれている
  // おおあわ: さわると 中に 入って 空へ うかぶ (左右には うごける)。3 秒で われる。少し すると また あらわれる
  const JELLY = { soft: 3.0, warn: 0.9, spike: 0.6, bounce: 440, bounceHold: 540 };
  const AWA = { ride: 3.0, lift: 125, top: 14 };
  let kurageArt = null;

  function updateJellies(dt) {
    const p = player;
    const cyc = JELLY.soft + JELLY.warn + JELLY.spike;
    for (const j of L.jellies) {
      j.t += dt;
      j.squish = Math.max(0, j.squish - dt);
      j.y = j.y0 + Math.sin(j.t * 2.6 + j.off) * 5 + (j.squish > 0 ? 3 : 0);
      const ph = (j.t + j.off) % cyc;
      j.phase = ph < JELLY.soft ? "soft" : ph < JELLY.soft + JELLY.warn ? "warn" : "spike";
      j.spiky = j.phase === "spike";
      if (game.mode !== "play" || !overlap(p, j)) continue;
      if (j.spiky) {
        // トゲの 当たりは かさの 所だけ
        if (p.x + 2 < j.x + j.w - 1 && p.x + p.w - 2 > j.x + 1 && p.y + 2 < j.y + 8 && p.y + p.h > j.y - 2) hurt();
        continue;
      }
      const prevBottom = p.y + p.h - p.vy * dt;
      if (p.vy > 0 && prevBottom <= j.y + 10) {
        const hold = Input.held("jump");
        p.vy = -(hold ? JELLY.bounceHold : JELLY.bounce);
        p.jumping = hold;
        p.onGround = false;
        j.squish = 0.18;
        Snd.play("jelly");
        puff(j.x + 10, j.y + 2, 3, "#c8f4ff");
      }
    }
  }

  function updateAwas(dt) {
    const p = player;
    for (const a of L.awas) {
      a.t += dt;
      if (a.gone !== null) {
        a.gone += dt;
        if (a.gone > 1.6) { a.gone = null; a.x = a.x0; a.y = a.y0; a.t = 0; }
        continue;
      }
      if (!a.ride) {
        a.x = a.x0;
        a.y = a.y0 + Math.sin(a.t * 3) * 2;
        if (game.mode === "play" && overlap(p, a)) {
          a.ride = true;
          a.rideT = 0;
          Snd.play("awa");
        }
        continue;
      }
      a.rideT += dt;
      // 画面の 上まで 来たら そこで ふわふわ 止まる
      p.vy = -(p.y > AWA.top ? AWA.lift : p.y > AWA.top - 6 ? 30 : 0);
      p.jumping = false;
      p.onGround = false;
      a.x = p.x + p.w / 2 - a.w / 2 - 4;
      a.y = p.y - 3;
      const head = isSolid(tileAt(Math.floor((p.x + 2) / TILE), Math.floor((p.y - 2) / TILE))) || isSolid(tileAt(Math.floor((p.x + p.w - 2) / TILE), Math.floor((p.y - 2) / TILE)));
      if (a.rideT > AWA.ride || head || game.mode !== "play") {
        a.ride = false;
        a.gone = 0;
        Snd.play("pop");
        for (let i = 0; i < 8; i++) sparkle(p.x + p.w / 2 + Math.cos(i) * 14, p.y + 12 + Math.sin(i) * 14, "#e8fbff");
      }
    }
  }

  function drawJellies() {
    kurageArt = kurageArt || A.kurageFrames();
    const cam = L.cam;
    for (const j of L.jellies) {
      const x = Math.round(j.x - 3 - cam), y = Math.round(j.y - 4);
      if (x < -30 || x > W + 4) continue;
      const wob = Math.floor(j.t * 4) % 2;
      let img;
      if (j.phase === "soft") img = j.squish > 0 ? kurageArt.squish : wob ? kurageArt.soft2 : kurageArt.soft1;
      else if (j.phase === "warn") img = Math.floor(j.t * 10) % 2 ? kurageArt.warn : kurageArt.soft1;
      else img = wob ? kurageArt.spike2 : kurageArt.spike1;
      ctx.drawImage(img, x, y);
    }
  }

  // おおあわ: にじいろに 光る 大きな シャボン玉 (ポポが 入っている 時は ポポの 前に かく)
  function drawAwa(a) {
    if (a.gone !== null) return;
    if (a.ride && a.rideT > AWA.ride - 0.8 && Math.floor(a.rideT * 12) % 2) return;
    const cx = Math.round(a.x + a.w / 2 - L.cam), cy = Math.round(a.y + a.h / 2);
    const rx = a.ride ? 17 : 10, ry = a.ride ? 18 : 11;
    if (cx < -30 || cx > W + 30) return;
    ctx.globalAlpha = 0.22;
    ctx.fillStyle = "#c8f4ff";
    ctx.beginPath(); ctx.ellipse(cx, cy + (a.ride ? 6 : 0), rx, ry, 0, 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha = 1;
    ctx.lineWidth = 1.5;
    const hue = (a.t * 120) % 360;
    ctx.strokeStyle = `hsl(${hue},90%,80%)`;
    ctx.beginPath(); ctx.ellipse(cx, cy + (a.ride ? 6 : 0), rx, ry, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(cx - rx + 4, cy - ry / 2 + (a.ride ? 6 : 0), 2, 4);
    ctx.fillRect(cx - rx + 6, cy - ry / 2 - 2 + (a.ride ? 6 : 0), 2, 2);
  }

  // ------------------------------------------------------------ ボスの セリフ (たたかう まえ)
  // ボスが おりてきたら しゃべる。A で つぎへ、さいごまで 読むと たたかいが はじまる。その あいだは ポポも ボスも とまっている
  const BOSS_TALK = {
    king: { name: "グミキング", col: "#1a9a4a", up: 54, pages: [
      ["ワシの 王かんを ぬすんだのは", "おまえか グミ〜!!"],
      ["ゆるさん グミ!", "ぺっちゃんこに してやる!!"],
    ] },
    dokuro: { name: "ドクロボム たいちょう", col: "#c82a3a", up: 62, pages: [["クレインさまの命令で", "お前をここで排除するボム！"]] },
    koori: { name: "アイスキング", col: "#2a7ac8", up: 46, pages: [
      ["フハハハ! ワシの どうくつに", "よく 来たな、ポポ!"],
      ["その からだ、カチコチに", "こおらせて やるコオ〜!!"],
    ] },
  };
  Object.assign(BOSS_TALK, {
    gira: { name: "ギラミッド", col: "#a87810", up: 62, pages: [
      ["クレインサマノメイレイデ、", "コノサバクノミズヲスベテスイトル。"],
      ["ジャマスルモノハ", "コナゴナニシテクレルワ"],
    ] },
    goro: { name: "ゴロゴロ大王", col: "#6a4ac8", up: 58, pages: [["ゴロゴロゴロ〜! この 空は", "オレさまの ものだゴロ!"], ["クレインさまの じゃまを する", "ポポは ビリビリに してやるゴロ!!"]] },
    metal: { name: "メタルポポ", col: "#5a6484", up: 74, pages: [
      ["ガガガ… メタルポポ、キドウ。", "クレインサマノ テキ、ハッケン。"],
      ["ポポ ヲ ロックオン!!", "ドリルデ コナゴナ ダ!"],
    ] },
    toge: { name: "トゲキング", col: "#2a58c8", up: 20, pages: [["トゲトゲトゲ! ワシの しろへ", "よく きたトゲ、ポポ!"], ["ワシは 頭も せなかも トゲだらけ!", "ふめるものなら ふんでみろトゲ!!"]] },
    togeEnd: { name: "トゲキング", col: "#c82a2a", up: 20, pages: [["ぐぬぬ… まだ おわりじゃ", "ないトゲ〜!!"], ["つぎは 空で しょうぶだトゲ!", "とべるものなら とんでみろトゲ!"]] },
    dragon: { name: "ドラゴンの 子", col: "#d85a24", up: 34, pages: [["たすけてくれて ありがとうドラ!", "トゲキングに つかまってたドラ…"], ["ボクの せなかに のるドラ!", "いっしょに やっつけるドラ〜!!"]] },
    togeShip: { name: "トゲキング", col: "#2a58c8", up: 20, pages: [["げげっ! ドラゴンが", "にげだしたトゲ!?"], ["ならば この トゲトゲ ひこうせんで", "まとめて くしざしだトゲ〜!!"]] },
    togeShipEnd: { name: "トゲキング", col: "#c82a2a", up: 20, pages: [["ワ、ワシの ひこうせんが〜!!"], ["クレインさま〜!", "おぼえてろトゲ〜〜〜!!"]] },
    metalEnd: { name: "メタルポポ", col: "#5a6484", up: 66, pages: [["ビリ… ビリビリ… ジブンノ", "カミナリデ… デンチギレ…"]] },
    dj: { name: "DJ", col: "#d83a3a", up: 20, pages: [["オレさまは 暴走トレイン DJ!", "かってに のるんじゃ ないゼ〜!"], ["オレさまの リズムに", "ついて こられるかな? ドゥンドゥン♪"]] },
    tanker: { name: "タンカー", col: "#4a6a2a", up: 24, pages: [["あやしい やつ 発見!", "ここは とおさないで あります!"], ["クレインさまの めいれいで", "うって うって うちまくるで あります!!"]] },
    obake: { name: "おばけフラワー", col: "#c81a4a", up: 50, pages: [["グオオオ〜!! ムズムズする〜!!", "あばれたくて たまらない〜!!"], ["おまえも タネも まとめて", "たべちゃうぞ〜!!"]] },
    obakeWiz: { name: "マジロボ", col: "#8a3ad8", up: 26, pages: [["ケケケ! こんな 所に", "でっかい 花が ねているぞ!"], ["クレインさまの まほうで", "だいあばれ するのだ〜!!"]] },
    obakeEnd: { name: "おばけフラワー", col: "#c81a4a", up: 50, pages: [["あれれ…? いままで", "なにを していたの…?"], ["まほうを といてくれたんだね。", "ポポ、ありがとう!"], ["あんしんしたら ねむく…", "ふわぁ〜…"]] },
    senkan: { name: "ドッカーンたいしょう", col: "#4a5a88", up: 24, pages: [["ドドーン! われこそは せんかんの", "ドッカーンたいしょうで あるドン!"], ["クレインさまの 海は とおさんドン!", "うちまくって やるドーン!!"]] },
    senkanEnd: { name: "ドッカーンたいしょう", col: "#4a5a88", up: 24, pages: [["ア、アチチ… うちすぎたドン…", "クレインさま〜 ごめんなさいドン〜!!"]] },
    odoriTank: { name: "タンカー", col: "#4a6a2a", up: 24, pages: [["また おまえで ありますか!", "きちでの うらみ、わすれないで あります!"], ["この 大通りは クレインさまの もの!", "車 1だい とおさないで あります!!"]] },
    kojoBig: { name: "ビッグクラッシャー", col: "#c83a3a", up: 24, pages: [["ピー… ガガガ… テスト カイシ。", "ターゲット: ポポ。"], ["クレインサマノ メイレイデ", "オマエヲ ペッチャンコニ スル。ドカーン!"]] },
    kojoBigEnd: { name: "ビッグクラッシャー", col: "#c83a3a", up: 40, pages: [["ピー… テスト シッパイ…", "クラッシュ シタノハ… ワタシ… デシタ…"]] },
    rushKara: { name: "カラキング", col: "#d8701a", up: 20, pages: [["カ〜ラカラカラ! ここは", "カラの 王さま、カラキングの 1かいカラ!"], ["ワシの こうらは カッチカチ!", "ひきつぶして やるカラ〜!!"]] },
    rushHand: { name: "ジャンケンハンド", col: "#5a6478", up: 20, pages: [["ゴゴゴ… よく きたな…", "ジャンケンで しょうぶだ…"], ["グーは ドスン、チョキは ビューン、", "パーは ペッチャンコだ…!"]] },
    rushMagma: { name: "マグマドン", col: "#c83a14", up: 20, pages: [["アッチッチ! オレさまは", "火山から きた マグマドンだマグ!"], ["ふめるものなら ふんでみろ!", "み、水だけは やめろマグ…"]] },
    rushWiz: { name: "マジロボ", col: "#8a3ad8", up: 20, pages: [["ケケケ! ポポめ、", "とうとう ここまで 来たか!"], ["ひっさつ! ぶんしんの 術!", "本物が わかるかな〜?"]] },
    rushCrane: { name: "クレイン", col: "#c82a2a", up: 20, pages: [["ポポめ… よくぞ ここまで", "のぼってきたな!"], ["ポポランドは ぜんぶ", "オレの ものだ!!"], ["オレの 鉄球で", "ペッチャンコに してくれる!!"]] },
    odoriTankEnd: { name: "タンカー", col: "#4a6a2a", up: 40, pages: [["バ、バスは つよいで あります〜…"], ["しんごうは まもるで あります…", "大通りは かえすで あります〜!"]] },
    tankerEnd: { name: "タンカー", col: "#4a6a2a", up: 40, pages: [["じ、じぶんの たまに", "やられたで あります〜…"], ["こうさん! こうさんで あります!", "門を あけるで あります…"]] },
    djEnd: { name: "DJ", col: "#d83a3a", up: 20, pages: [["ま、まいったゼ…", "おまえ、いい リズム してるゼ!"], ["きに いった! 駅まで", "オレさまが のせてやるゼ!"]] },
    metalShip: { name: "クレインぐんの かいしゅうき", col: "#c85a1a", up: 0, above: true, pages: [["メタルポポを かいしゅう する!"], ["クレインさまの きちで なおすのだ。", "おぼえていろ、ポポ!!"]] },
    giraEnd: { name: "ギラミッド", col: "#a87810", up: 56, pages: [["グオオ… オナカガ…", "ミズガ アフレルウウ〜!!"]] },
  });
  function bossTalk(id, body, onEnd) { L.bossTalk = { ...BOSS_TALK[id], body, onEnd, i: 0, t: 0 }; }
  function updateBossTalk(dt, tap) {
    const B = L.bossTalk, held = Input.held, pressed = Input.pressed;
    const go = pressed("jump") || pressed("start") || tap;
    Input.held = Input.pressed = () => false;
    updatePlayer(dt);
    Input.held = held; Input.pressed = pressed;
    if (L.shake > 0) L.shake -= dt;
    B.t += dt;
    updateParticles(dt);
    updateCamera();
    if (!go || B.t < (B.i ? 0.25 : 0.6)) return; // 出た しゅんかんの A は きかない
    B.i++; B.t = 0;
    if (B.i < B.pages.length) Snd.play("select");
    else { L.bossTalk = null; B.onEnd(); }
  }
  function drawBossTalk() {
    const B = L.bossTalk, b = B.body, x = b.x + b.w / 2 - L.cam;
    drawSayBubble([B.name, ...B.pages[B.i]], x, b.y - B.up, B.col, !!B.above, x);
    if (B.t > 0.6 && Math.floor(B.t * 3) % 2 === 0) A.drawText(ctx, "A", x + 26, b.y - B.up + 38, "#ffd23a", { align: "center", outline: A.OUTLINE });
  }

  // ------------------------------------------------------------ グミキング (1-5 のボス)
  //   ぴょこぴょこ 近づく → しゃがむ (合図) → ポポめがけて 大ジャンプ → 着地で しぶきが 左右に 走る → ぜえぜえ 休む
  //   あぶないのは とんでいる 時だけ。じっと している 時は 上から ふめる。3 回 ふむと たおれて、出口の ビリビリが 消える
  let kingArt = null;
  const KING_HP = 3;
  function kingInit(lv) {
    const K = lv.king;
    kingArt = kingArt || A.gumiKingFrames();
    const floorY = (K.y + 1) * TILE;
    // たたかう 場所の 左右の かべ: 床から 3 マス 上で、左右に さいしょに ある かたい マス
    const row = K.y - 3;
    let l = K.x, r = K.x;
    while (l > 0 && !isSolid(tileAt(l, row))) l--;
    while (r < L.cols - 1 && !isSolid(tileAt(r, row))) r++;
    L.king = {
      x: K.x * TILE, y: -80, w: 26, h: 26, vx: 0, vy: 0, onGround: false,
      hp: KING_HP, inv: 0, state: "wait", t: 0, flip: false, floorY,
      minX: (l + 1) * TILE + 2, maxX: r * TILE - 26 - 2, hops: 0, hopDir: -1, hopWait: 0, again: false, recoilDir: 1,
    };
    L.kingWaves = [];
    L.kingCoins = [];
    L.gate = lv.gate ? { x: lv.gate.x * TILE + 3, y: (lv.gate.y - 1) * TILE, w: 10, h: 32, open: false } : null;
  }

  function kingGo(k, state, extra) { k.state = state; k.t = 0; Object.assign(k, extra || {}); }
  const kingMood = (k) => KING_HP - k.hp;
  const kcx = (b) => b.x + b.w / 2;

  function kingFall(k, dt) {
    k.vy = Math.min(k.vy + 1500 * dt, 520);
    k.y += k.vy * dt;
    k.onGround = false;
    if (k.y + k.h >= k.floorY) { k.y = k.floorY - k.h; k.vy = 0; k.onGround = true; }
  }
  function kingMoveX(k, vx, dt) { k.x = Math.max(k.minX, Math.min(k.maxX, k.x + vx * dt)); }
  function kingFace(k) { k.flip = kcx(player) > kcx(k); }

  function kingLeap(k) {
    const p = player, mood = kingMood(k);
    const target = Math.max(k.minX, Math.min(k.maxX, kcx(p) + p.vx * 0.15 - k.w / 2));
    k.vy = -600;
    k.vx = Math.max(-300 - 40 * mood, Math.min(300 + 40 * mood, (target - k.x) / 0.62));
    k.onGround = false;
    kingGo(k, "leap");
    kingFace(k);
    Snd.play("kingJump");
  }

  function kingSplash(k) {
    const mood = kingMood(k);
    Snd.play("kingLand");
    L.shake = 0.25;
    for (const dir of [-1, 1]) {
      L.kingWaves.push({ x: kcx(k) - 6 + dir * (k.w / 2 - 4), y: k.floorY - 9, w: 12, h: 9, dir, speed: 105 + 30 * mood, t: 0, mood });
    }
    puff(kcx(k), k.floorY, 8);
  }

  function updateKing(dt) {
    const k = L.king, p = player;
    if (!k) return;
    if (L.shake > 0) L.shake -= dt;
    const mood = kingMood(k);
    k.t += dt;
    k.inv = Math.max(0, k.inv - dt);
    switch (k.state) {
      case "wait": {
        k.y = -80;
        const onFloor = p.onGround && p.y + p.h >= k.floorY - 3;
        if (onFloor && p.x > k.minX - 4 && p.x < k.maxX + k.w + 40) {
          // ポポから とおい 方の かべぎわに 空から おちてくる
          k.x = kcx(p) < (k.minX + k.maxX + k.w) / 2 ? k.maxX : k.minX;
          k.y = -40;
          k.vy = 0;
          kingGo(k, "drop");
          L.bossLock = clampCam((k.minX + k.maxX + k.w) / 2 - W / 2);
          Snd.stopMusic();
          Snd.playMusic("boss");
        }
        break;
      }
      case "drop":
        kingFall(k, dt);
        if (k.onGround) { kingSplashOnly(k); kingFace(k); kingGo(k, "say"); bossTalk("king", k, () => { kingGo(k, "roar", { roarFor: 1.0 }); Snd.play("kingRoar"); }); }
        break;
      case "roar":
        kingFall(k, dt);
        kingFace(k);
        if (k.t > k.roarFor) kingGo(k, "crouch", { crouchFor: 0.6 - 0.1 * mood });
        break;
      case "hop": {
        const wasAir = !k.onGround;
        if (!k.onGround) kingMoveX(k, k.hopDir * (70 + 25 * mood), dt);
        kingFall(k, dt);
        if (k.onGround) {
          if (wasAir) { k.hopWait = 0.16 - 0.03 * mood; Snd.play("kingHop"); }
          k.hopWait -= dt;
          if (k.hopWait <= 0) {
            if (k.hops <= 0) kingGo(k, "crouch", { crouchFor: 0.6 - 0.1 * mood });
            else {
              k.hops--;
              k.hopDir = Math.sign(kcx(p) - kcx(k)) || 1;
              k.vy = -250;
              k.onGround = false;
              kingFace(k);
            }
          }
        }
        break;
      }
      case "crouch":
        kingFall(k, dt);
        kingFace(k);
        if (k.t > k.crouchFor) kingLeap(k);
        break;
      case "leap":
        kingMoveX(k, k.vx, dt);
        kingFall(k, dt);
        if (k.onGround && k.t > 0.05) {
          kingSplash(k);
          if (mood === 2 && !k.again) kingGo(k, "crouch", { crouchFor: 0.3, again: true });
          else kingGo(k, "tired", { again: false, restFor: 1.6 - 0.2 * mood });
        }
        break;
      case "tired":
        kingFall(k, dt);
        if (k.t > k.restFor) kingGo(k, "hop", { hops: 2 + mood, hopWait: 0 });
        break;
      case "recoil":
        if (!k.onGround) kingMoveX(k, k.recoilDir * 150, dt);
        kingFall(k, dt);
        if (k.onGround && k.t > 0.1) { kingGo(k, "roar", { roarFor: 0.5 }); Snd.play("kingRoar"); }
        break;
      case "defeat":
        k.vy += 900 * dt;
        k.y += k.vy * dt;
        k.x += k.recoilDir * 40 * dt;
        break;
    }
    // ふむ / ぶつかる
    if (game.mode === "play" && k.state !== "wait" && k.state !== "defeat" && k.inv <= 0 && overlap(p, k)) {
      const moving = !k.onGround || k.state === "leap" || k.state === "drop";
      const prevBottom = p.y + p.h - p.vy * dt;
      if (p.vy > 0 && prevBottom <= k.y + 10) {
        k.hp--;
        k.inv = 1.1;
        player.vy = Input.held("jump") ? -420 : -360;
        player.jumping = Input.held("jump");
        Snd.play("kingStomp");
        addScore(1000, k.x, k.y - 8);
        k.recoilDir = kcx(k) - k.minX > k.maxX + k.w - kcx(k) ? -1 : 1;
        k.vy = -330;
        k.onGround = false;
        if (k.hp <= 0) kingDefeat(k);
        else kingGo(k, "recoil");
      } else if (moving) hurt();
      else if (p.star > 0) { k.hp = 0; kingDefeat(k); }
    }
    // しぶき
    for (const w of L.kingWaves) {
      w.t += dt;
      w.x += w.dir * w.speed * dt;
      if (w.x < k.minX - 8 || w.x > k.maxX + k.w + 8 - w.w || w.t > 6) w.dead = true;
      else if (game.mode === "play" && overlap(p, w)) hurt();
    }
    L.kingWaves = L.kingWaves.filter((w) => !w.dead);
    // ごほうびコイン
    for (const c of L.kingCoins) {
      c.t += dt;
      const before = c.vy;
      c.vy += 1200 * dt;
      c.x += c.vx * dt;
      c.y += c.vy * dt;
      if (c.x < k.minX - 16 || c.x > k.maxX + k.w + 6) c.vx = -c.vx;
      if (c.y + c.h >= k.floorY) { c.y = k.floorY - c.h; c.vx *= 0.9; c.vy = before > 80 ? -before * 0.45 : 0; }
      if (c.t > 10) c.dead = true;
      else if (overlap(p, c)) { c.dead = true; addCoin(c.x, c.y - 8); }
    }
    L.kingCoins = L.kingCoins.filter((c) => !c.dead);
    updateGate();
  }
  // 出口の ビリビリ: さわると いたい。とおれない
  function updateGate() {
    const g = L.gate, p = player;
    if (g && !g.open && game.mode === "play" && overlap(p, g)) {
      hurt();
      if (p.x + p.w / 2 < g.x + g.w / 2) { p.x = g.x - p.w; if (p.vx > 0) p.vx = -80; }
    }
  }
  function kingSplashOnly(k) { Snd.play("kingLand"); L.shake = 0.3; puff(kcx(k), k.floorY, 10); }

  function kingDefeat(k) {
    kingGo(k, "defeat");
    k.vy = -330;
    L.kingWaves = [];
    for (let i = 0; i < 8; i++) {
      L.kingCoins.push({ x: kcx(k) - 5, y: k.y + 4, w: 10, h: 12, vx: (i % 2 ? 1 : -1) * (25 + (i >> 1) * 28), vy: -(300 + ((i * 37) % 5) * 30), t: 0 });
    }
    if (L.gate) L.gate.open = true;
    L.bossLock = null;
    game.score += 5000;
    L.popups.push({ x: k.x - 4, y: k.y - 20, text: "5000", t: 0 });
    Snd.stopMusic();
    Snd.play("kingDown");
    setTimeout(() => { if (game.mode === "play") Snd.playMusic(L.music); }, 1600);
  }

  function drawKing() {
    const k = L.king;
    if (!k) return;
    drawGate();
    drawKingRest(k);
  }
  function drawGate() {
    const cam = L.cam;
    const g = L.gate;
    if (g && !g.open) {
      // ビリビリの さく: 2 本の 柱と、ちかちか 光る いなずま
      const x = Math.round(g.x - cam), y = g.y;
      ctx.fillStyle = A.OUTLINE; ctx.fillRect(x - 1, y - 1, 4, g.h + 1); ctx.fillRect(x + g.w - 3, y - 1, 4, g.h + 1);
      ctx.fillStyle = "#9a9aaa"; ctx.fillRect(x, y, 2, g.h); ctx.fillRect(x + g.w - 2, y, 2, g.h);
      const f = Math.floor(game.frame / 3) % 2;
      ctx.fillStyle = f ? "#fff6a0" : "#6af0ff";
      for (let yy = 2; yy < g.h - 2; yy += 6) {
        const zig = (Math.floor(yy / 6) + f) % 2;
        ctx.fillRect(x + 2, y + yy + zig * 2, 3, 2);
        ctx.fillRect(x + 5, y + yy + (1 - zig) * 2, 3, 2);
      }
    }
  }
  function drawKingRest(k) {
    const cam = L.cam;
    for (const w of L.kingWaves) {
      const x = Math.round(w.x - cam), y = Math.round(w.y);
      const [c1, c2] = kingArt.MOOD[w.mood];
      const hop = Math.floor(w.t * 10) % 2;
      ctx.fillStyle = A.OUTLINE; ctx.beginPath(); ctx.ellipse(x + 6, y + 6 - hop, 7, 5 + hop, 0, Math.PI, 0); ctx.fill(); ctx.fillRect(x - 1, y + 6 - hop, 14, 3 + hop);
      ctx.fillStyle = c1; ctx.beginPath(); ctx.ellipse(x + 6, y + 6 - hop, 6, 4 + hop, 0, Math.PI, 0); ctx.fill(); ctx.fillRect(x, y + 6 - hop, 12, 2 + hop);
      ctx.fillStyle = c2; ctx.fillRect(x + (w.dir > 0 ? 6 : 3), y + 3 - hop, 3, 2);
    }
    for (const c of L.kingCoins) {
      if (c.t > 8 && Math.floor(c.t * 8) % 2) continue;
      const x = Math.round(c.x - cam), y = Math.round(c.y);
      const wv = [8, 5, 2, 5][Math.floor(c.t * 10) % 4];
      ctx.fillStyle = A.OUTLINE; ctx.fillRect(x + 5 - wv / 2 - 1, y - 1, wv + 2, c.h + 2);
      ctx.fillStyle = "#ffd23a"; ctx.fillRect(x + 5 - wv / 2, y, wv, c.h);
      ctx.fillStyle = "#fff2b0"; ctx.fillRect(x + 5 - wv / 2, y + 1, 1, c.h - 2);
    }
    if (k.state === "wait" || k.y > H + 40) return;
    const mood = Math.min(2, kingMood(k));
    const fr = kingArt[mood];
    let pose = "walk1";
    if (k.state === "defeat") pose = "hurt";
    else if (k.inv > 0 && Math.floor(k.inv * 14) % 2 === 0) pose = "hurt";
    else if (k.state === "crouch") pose = "crouch";
    else if (k.state === "tired") pose = "tired";
    else if (k.state === "roar") pose = Math.floor(k.t * 10) % 2 ? "roar" : "walk1";
    else if (k.state === "hop") pose = k.onGround ? "walk2" : "walk1";
    const img = fr[pose][k.flip ? "r" : "l"];
    const x = Math.round(k.x + k.w / 2 - 16 - cam), y = Math.round(k.y + k.h - 32);
    ctx.save();
    if (k.state === "defeat") { ctx.translate(x + 16, y + 16); ctx.scale(1, -1); ctx.translate(-x - 16, -y - 16); }
    ctx.drawImage(img, x, y, 32, 32);
    // 王かんは ドクロボムに とられたので、あたまには なにも ない
    ctx.restore();
    if (k.state === "crouch" && Math.floor(k.t * 8) % 2 === 0) {
      // 合図: 「!」
      A.drawText(ctx, "!", x + 16, y - 16, "#ff5a3a", { align: "center", outline: A.OUTLINE });
    }
  }

  // ------------------------------------------------------------ ドクロボム たいちょう (2-B せきしょの ボス)
  //   のしのし 近づいて ドクロばくだんを なげる → なげおわると 「!」で おこって 体あたりダッシュ → かべに ぶつかって 目を まわす
  //   たおしかた: 地面で ジジジと している ばくだんに さわると、けりかえせる。とんでくる ばくだんに ジャンプで ぶつかると、はねかえせる。
  //   けった / はねかえした ばくだんが たいちょうに あたると 1 ダメージ。3 回で たおれる
  //   上から ふんでも、あたまの かたい パトランプで はねかえされる
  const DOKURO_HP = 3;
  const DK_S = 1.5; // 絵の 大きさ (ドクロボムの 1.5 ばい)
  function dokuroInit(lv) {
    const D = lv.dokuro;
    const floorY = (D.y + 1) * TILE;
    const row = D.y - 3;
    let l = D.x, r = D.x;
    while (l > 0 && !isSolid(tileAt(l, row))) l--;
    while (r < L.cols - 1 && !isSolid(tileAt(r, row))) r++;
    L.dokuro = {
      x: D.x * TILE, y: -80, w: 34, h: 30, vx: 0, vy: 0, onGround: false,
      hp: DOKURO_HP, inv: 0, state: "wait", t: 0, flip: false, floorY,
      minX: (l + 1) * TILE + 2, maxX: r * TILE - 34 - 2, throws: 0, throwT: 0, dashDir: 1, recoilDir: 1, step: 0,
    };
    L.dkBombs = [];
    L.dkBooms = [];
    L.kingCoins = L.kingCoins || [];
    L.gate = lv.gate ? { x: lv.gate.x * TILE + 3, y: (lv.gate.y - 1) * TILE, w: 10, h: 32, open: false } : null;
  }
  const dkMood = (d) => DOKURO_HP - d.hp;
  function dkGo(d, state, extra) { d.state = state; d.t = 0; Object.assign(d, extra || {}); }
  function dkFace(d) { d.flip = kcx(player) > kcx(d); }

  function dkThrow(d) {
    const p = player, mood = dkMood(d);
    const n = 1 + mood; // おこるほど たくさん なげる
    const sx = kcx(d) + (d.flip ? 10 : -10), sy = d.y - 4;
    // ばくだんの あいだは 80 ドット。あいだの まん中に いれば あたらない (かべぎわでも つめない)
    const lo = d.minX + 3, hi = d.maxX + d.w - 3, half = ((n - 1) / 2) * 80;
    const c = Math.max(lo + half, Math.min(hi - half, kcx(p) + p.vx * 0.3));
    for (let i = 0; i < n; i++) {
      const tx = c + (i - (n - 1) / 2) * 80;
      const T = 0.95 + i * 0.08;
      const gy = 900;
      const vy = (d.floorY - 10 - sy - 0.5 * gy * T * T) / T;
      L.dkBombs.push({ x: sx - 5, y: sy, w: 10, h: 10, vx: (tx - sx) / T, vy, gy, t: 0, fuse: -1, tx });
    }
    Snd.play("kick");
  }

  function dkBoom(x, y, safe) {
    L.dkBooms.push({ x, y, t: 0, r: 22, safe: !!safe });
    L.shake = 0.2;
    Snd.play("explode");
    puff(x, y, 8, "#ffb050");
  }

  function updateDokuro(dt) {
    const d = L.dokuro, p = player;
    if (!d) return;
    if (L.shake > 0) L.shake -= dt;
    const mood = dkMood(d);
    d.t += dt;
    d.inv = Math.max(0, d.inv - dt);
    const fall = () => {
      d.vy = Math.min(d.vy + 1500 * dt, 520);
      d.y += d.vy * dt;
      d.onGround = false;
      if (d.y + d.h >= d.floorY) { d.y = d.floorY - d.h; d.vy = 0; d.onGround = true; }
    };
    const moveX = (vx) => { d.x = Math.max(d.minX, Math.min(d.maxX, d.x + vx * dt)); };
    switch (d.state) {
      case "wait": {
        d.y = -80;
        const onFloor = p.onGround && p.y + p.h >= d.floorY - 3;
        if (onFloor && p.x > d.minX - 4 && p.x < d.maxX + d.w + 40) {
          d.x = kcx(p) < (d.minX + d.maxX + d.w) / 2 ? d.maxX : d.minX;
          d.y = -40;
          d.vy = 0;
          dkGo(d, "drop");
          L.bossLock = clampCam((d.minX + d.maxX + d.w) / 2 - W / 2);
          Snd.stopMusic();
          Snd.playMusic("boss");
        }
        break;
      }
      case "drop":
        fall();
        if (d.onGround) { Snd.play("kingLand"); L.shake = 0.3; puff(kcx(d), d.floorY, 10); dkFace(d); dkGo(d, "say"); bossTalk("dokuro", d, () => { dkGo(d, "laugh", { laughFor: 1.1 }); Snd.play("kingRoar"); }); }
        break;
      case "laugh": // わっはっは
        fall();
        dkFace(d);
        if (d.t > d.laughFor) dkGo(d, "walk", { throws: 0, throwT: 0.6 });
        break;
      case "walk": {
        fall();
        dkFace(d);
        // ポポと すこし はなれた ところまで のしのし 歩く
        const dx = kcx(p) - kcx(d);
        if (Math.abs(dx) > 120) moveX(Math.sign(dx) * (40 + 15 * mood));
        else if (Math.abs(dx) < 80) moveX(-Math.sign(dx || 1) * (35 + 10 * mood));
        d.step += dt;
        d.throwT -= dt;
        if (d.throwT <= 0) {
          if (d.throws >= 3) dkGo(d, "angry", { angryFor: 0.8 - 0.15 * mood });
          else dkGo(d, "throw");
        }
        break;
      }
      case "throw":
        fall();
        dkFace(d);
        if (d.t > 0.35 && !d.thrown) { d.thrown = true; dkThrow(d); }
        if (d.t > 0.6) { d.thrown = false; d.throws++; dkGo(d, "walk", { throwT: 1.6 - 0.2 * mood }); }
        break;
      case "angry": // 「!」 → 体あたり
        fall();
        dkFace(d);
        if (d.t > d.angryFor) { dkGo(d, "dash", { dashDir: d.flip ? 1 : -1 }); Snd.play("kingJump"); }
        break;
      case "dash": {
        fall();
        const before = d.x;
        moveX(d.dashDir * (230 + 40 * mood));
        d.step += dt * 2;
        if (d.x === before && d.t > 0.1) { // かべに どーん
          L.shake = 0.35;
          Snd.play("kingLand");
          puff(d.dashDir > 0 ? d.x + d.w : d.x, d.y + 10, 8);
          d.vy = -220;
          dkGo(d, "dizzy", { dizzyFor: 1.9 - 0.25 * mood });
        }
        break;
      }
      case "dizzy": // 目を まわしている
        fall();
        if (d.t > d.dizzyFor) dkGo(d, "walk", { throws: 0, throwT: 0.4 });
        break;
      case "recoil":
        if (!d.onGround) moveX(d.recoilDir * 150);
        fall();
        if (d.onGround && d.t > 0.1) dkGo(d, "laugh", { laughFor: 0.5 });
        break;
      case "defeat":
        d.vy += 900 * dt;
        d.y += d.vy * dt;
        d.x += d.recoilDir * 40 * dt;
        break;
    }
    // ふむ / ぶつかる
    if (game.mode === "play" && d.state !== "wait" && d.state !== "defeat" && d.inv <= 0 && overlap(p, d)) {
      const prevBottom = p.y + p.h - p.vy * dt;
      if (p.vy > 0 && prevBottom <= d.y + 10) {
        // かたい パトランプで カキーン (ふんでも きかない)
        player.vy = -300;
        player.onGround = false;
        player.y = d.y - player.h;
        Snd.play("bump");
        sparkle(kcx(d), d.y - 4, "#ffffff");
      } else if (d.state !== "dizzy" && d.state !== "laugh") hurt();
      else if (p.star > 0) { d.hp = 0; dokuroDefeat(d); }
    }
    function dkHit() { // けった ばくだんが あたった
      d.hp--;
      d.inv = 1.1;
      Snd.play("kingStomp");
      addScore(1000, d.x, d.y - 8);
      d.recoilDir = kcx(d) - d.minX > d.maxX + d.w - kcx(d) ? -1 : 1;
      d.vy = -330;
      d.onGround = false;
      if (d.hp <= 0) dokuroDefeat(d);
      else dkGo(d, "recoil");
    }
    // ドクロばくだん: とんで → 地面で ジジジ → どかーん
    for (const b of L.dkBombs) {
      b.t += dt;
      if (b.back) {
        // ジャンプで はねかえした ばくだん: たいちょうへ とんでいく (ポポには きかない)
        b.vy += b.gy * dt;
        b.x += b.vx * dt;
        b.y += b.vy * dt;
        const hitBoss = d.state !== "wait" && d.state !== "defeat" && d.inv <= 0 && overlap(b, d);
        if (hitBoss || b.y + b.h >= d.floorY || b.x < d.minX - 16 || b.x > d.maxX + d.w + 6) {
          b.dead = true;
          dkBoom(b.x + 5, b.y + 5, true);
          if (hitBoss) dkHit();
        }
      } else if (b.fuse < 0) {
        b.vy += b.gy * dt;
        b.x += b.vx * dt;
        b.y += b.vy * dt;
        if (b.y + b.h >= d.floorY) { b.y = d.floorY - b.h; b.fuse = 1.5; b.vx = 0; }
        if (b.x < d.minX - 14) { b.x = d.minX - 14; b.vx = Math.abs(b.vx) * 0.5; }
        if (b.x > d.maxX + d.w + 4) { b.x = d.maxX + d.w + 4; b.vx = -Math.abs(b.vx) * 0.5; }
        if (game.mode === "play" && overlap(p, b)) {
          if (!p.onGround) {
            // ジャンプで はねかえす！ たいちょうめがけて とんでいく
            const T = 0.55;
            const tx = kcx(d), ty = d.y + d.h / 2;
            b.back = true;
            b.vx = (tx - (b.x + 5)) / T;
            b.vy = (ty - (b.y + 5) - 0.5 * b.gy * T * T) / T;
            Snd.play("kick");
            sparkle(b.x + 5, b.y + 5, "#ffd23a");
            if (p.vy < 0) p.vy = Math.max(p.vy, -120); // ポポは すこし とまる
          } else { b.dead = true; dkBoom(b.x + 5, b.y + 5); }
        }
      } else if (b.kicked) {
        // けりかえした ばくだん: ゴロゴロ ころがって、たいちょうか かべに あたると どかーん (ポポには きかない)
        b.x += b.vx * dt;
        b.spin += b.vx * dt * 0.2;
        const hitBoss = d.state !== "wait" && d.state !== "defeat" && d.inv <= 0 && overlap(b, d);
        if (hitBoss || b.x < d.minX - 16 || b.x > d.maxX + d.w + 6) {
          b.dead = true;
          dkBoom(b.x + 5, b.y + 5, true);
          if (hitBoss) dkHit();
        }
      } else {
        b.fuse -= dt;
        if (b.fuse <= 0) { b.dead = true; dkBoom(b.x + 5, b.y + 5); }
        else if (game.mode === "play" && overlap(p, b)) {
          // けりかえす！
          const dir = kcx(p) < b.x + 5 ? 1 : -1;
          b.kicked = true;
          b.vx = dir * 300;
          b.spin = 0;
          b.x += dir * 4;
          Snd.play("kick");
          puff(b.x + 5, b.y + 10, 3);
        }
      }
    }
    L.dkBombs = L.dkBombs.filter((b) => !b.dead);
    for (const e of L.dkBooms) {
      e.t += dt;
      if (e.t > 0.4) e.dead = true;
      else if (game.mode === "play" && e.t < 0.25 && !e.safe) {
        const dx = kcx(p) - e.x, dy = p.y + p.h / 2 - e.y;
        if (dx * dx + dy * dy < (e.r + 4) * (e.r + 4)) hurt();
      }
    }
    L.dkBooms = L.dkBooms.filter((e) => !e.dead);
    // ごほうびコイン
    for (const c of L.kingCoins) {
      c.t += dt;
      const before = c.vy;
      c.vy += 1200 * dt;
      c.x += c.vx * dt;
      c.y += c.vy * dt;
      if (c.x < d.minX - 16 || c.x > d.maxX + d.w + 6) c.vx = -c.vx;
      if (c.y + c.h >= d.floorY) { c.y = d.floorY - c.h; c.vx *= 0.9; c.vy = before > 80 ? -before * 0.45 : 0; }
      if (c.t > 10) c.dead = true;
      else if (overlap(p, c)) { c.dead = true; addCoin(c.x, c.y - 8); }
    }
    L.kingCoins = L.kingCoins.filter((c) => !c.dead);
    updateGate();
  }

  function dokuroDefeat(d) {
    dkGo(d, "defeat");
    d.vy = -330;
    L.dkBombs = [];
    for (let i = 0; i < 8; i++) {
      L.kingCoins.push({ x: kcx(d) - 5, y: d.y + 4, w: 10, h: 12, vx: (i % 2 ? 1 : -1) * (25 + (i >> 1) * 28), vy: -(300 + ((i * 37) % 5) * 30), t: 0 });
    }
    if (L.gate) {
      // せきしょの 大きな とびらが ひらく (門の 下が ぜんぶ とおれるように なる)
      L.gate.open = true;
      L.gate.openT = 0;
      const tx = Math.floor(L.gate.x / TILE);
      for (let x = tx - 2; x <= tx; x++) for (let y = 4; y <= 9; y++) setTile(x, y, T.EMPTY);
    }
    L.bossLock = null;
    game.score += 5000;
    L.popups.push({ x: d.x - 4, y: d.y - 20, text: "5000", t: 0 });
    Snd.stopMusic();
    Snd.play("kingDown");
    setTimeout(() => { if (game.mode === "play") Snd.playMusic(L.music); }, 1600);
  }

  // せきしょの たてもの (出口の かべの 上に かぶせて かく)。はたは ドクロ → たおすと ピンクの ポポの はた
  // せきしょの 門 (コースの 右はし)。とじている ときは 大きな 木の とびら、ボスを たおすと ひらいて くぐれる
  function drawSekisho() {
    const g = L.gate;
    if (!g) return;
    const cam = L.cam;
    const O = A.OUTLINE;
    if (g.open && g.openT !== undefined && g.openT < 1) g.openT = Math.min(1, g.openT + 1 / 60);
    const k = g.open ? (g.openT === undefined ? 1 : g.openT) : 0; // とびらの ひらき ぐあい
    const wx = Math.round(g.x - 3 - cam) - 32; // 門の 下の あな: wx 〜 wx+48
    const L0 = wx - 12, R0 = wx + 50, top = 64, bot = 192;
    // とびら (ひらくと 左右に うすく なる)
    const dw = Math.round(26 * (1 - k)) ;
    for (const s of [-1, 1]) {
      const hinge = s < 0 ? wx - 2 : wx + 50;
      const w = Math.max(3, dw), x = s < 0 ? hinge : hinge - w;
      ctx.fillStyle = O; ctx.fillRect(x - 1, top + 4, w + 2, bot - top - 4);
      ctx.fillStyle = k > 0 ? "#8a5428" : "#a86a38"; ctx.fillRect(x, top + 5, w, bot - top - 6);
      if (w > 8) {
        ctx.fillStyle = "#8a5428";
        for (let xx = x + 6; xx < x + w - 2; xx += 7) ctx.fillRect(xx, top + 5, 1, bot - top - 6);
        ctx.fillStyle = "#5a3418"; ctx.fillRect(x, top + 30, w, 3); ctx.fillRect(x, bot - 40, w, 3);
        ctx.fillStyle = "#3a3a4c"; for (const yy of [top + 31, bot - 39]) for (let xx = x + 3; xx < x + w - 2; xx += 6) ctx.fillRect(xx, yy, 2, 1); // てつの びょう
        if (s < 0 && k === 0) { ctx.fillStyle = "#ffd23a"; ctx.fillRect(x + w - 4, top + 64, 3, 6); } // とって
        if (s > 0 && k === 0) { ctx.fillStyle = "#ffd23a"; ctx.fillRect(x + 1, top + 64, 3, 6); }
      }
    }
    // 柱 (太い 木)
    for (const px of [L0, R0]) {
      ctx.fillStyle = O; ctx.fillRect(px - 1, top - 2, 12, bot - top + 2);
      ctx.fillStyle = "#6a3a18"; ctx.fillRect(px, top - 2, 10, bot - top + 2);
      ctx.fillStyle = "#8a5428"; ctx.fillRect(px + 2, top - 2, 3, bot - top + 2);
      ctx.fillStyle = "#3a2410"; ctx.fillRect(px - 2, bot - 8, 14, 8);
    }
    // はり と やね
    ctx.fillStyle = O; ctx.fillRect(L0 - 6, top - 10, R0 - L0 + 22, 12);
    ctx.fillStyle = "#6a3a18"; ctx.fillRect(L0 - 5, top - 9, R0 - L0 + 20, 10);
    ctx.fillStyle = O; ctx.fillRect(wx - 2, 0, 52, top - 8);
    ctx.fillStyle = "#f4ead8"; ctx.fillRect(wx, 0, 48, top - 10);
    ctx.fillStyle = O; ctx.fillRect(wx + 22, 0, 3, top - 10);
    ctx.fillStyle = O; ctx.beginPath(); ctx.moveTo(L0 - 18, top - 8); ctx.lineTo(L0 - 4, top - 26); ctx.lineTo(R0 + 14, top - 26); ctx.lineTo(R0 + 28, top - 8); ctx.fill();
    ctx.fillStyle = "#4a5a7a"; ctx.beginPath(); ctx.moveTo(L0 - 14, top - 10); ctx.lineTo(L0 - 2, top - 24); ctx.lineTo(R0 + 12, top - 24); ctx.lineTo(R0 + 24, top - 10); ctx.fill();
    ctx.fillStyle = "#6a7a9a"; for (let x = L0 - 10; x < R0 + 22; x += 6) ctx.fillRect(x, top - 22, 2, 11);
    // たての かんばん「せきしょ」 (やねの 上)
    ctx.fillStyle = O; ctx.fillRect(wx + 15, 0, 18, 40);
    ctx.fillStyle = "#e8c888"; ctx.fillRect(wx + 16, 0, 16, 39);
    ctx.font = '12px "DotGothic16", "Hiragino Kaku Gothic ProN", "Noto Sans JP", sans-serif';
    ctx.textBaseline = "top"; ctx.textAlign = "center";
    ctx.fillStyle = "#5a3418";
    [..."せきしょ"].forEach((c, i) => ctx.fillText(c, wx + 24, -6 + i * 11 + (i === 3 ? -3 : 0)));
    ctx.textAlign = "left";
    // ちょうちん
    for (const lx of [L0 + 5, R0 + 5]) {
      const sw = Math.round(Math.sin(game.frame / 20 + lx) * 1);
      ctx.fillStyle = O; ctx.beginPath(); ctx.ellipse(lx + sw, top + 14, 5, 7, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#ff5a4a"; ctx.beginPath(); ctx.ellipse(lx + sw, top + 14, 4, 6, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#ffd23a"; ctx.fillRect(lx + sw - 3, top + 13, 6, 1);
    }
    // はた (やねの 上): とじている ときは ドクロ、ひらくと ピンク
    const fx = R0 + 14, fy = top - 46;
    ctx.fillStyle = "#3a2410"; ctx.fillRect(fx, fy, 2, 22);
    const wave = Math.floor(game.frame / 8) % 2;
    ctx.fillStyle = O; ctx.fillRect(fx + 2, fy, 18, 13);
    if (g.open) {
      ctx.fillStyle = "#ff69b4"; ctx.fillRect(fx + 2, fy + 1, 17 - wave, 11);
      ctx.fillStyle = "#ffffff"; ctx.fillRect(fx + 8, fy + 4, 5, 5);
    } else {
      ctx.fillStyle = "#3a3a4c"; ctx.fillRect(fx + 2, fy + 1, 17 - wave, 11);
      ctx.fillStyle = "#ffffff"; ctx.fillRect(fx + 8, fy + 3, 6, 5); ctx.fillRect(fx + 9, fy + 8, 4, 2);
      ctx.fillStyle = "#3a3a4c"; ctx.fillRect(fx + 9, fy + 5, 1, 1); ctx.fillRect(fx + 12, fy + 5, 1, 1);
    }
  }

  function drawDokuro() {
    const d = L.dokuro;
    if (!d) return;
    const cam = L.cam;
    drawSekisho();
    drawGate();
    const O = A.OUTLINE;
    for (const b of L.dkBombs) {
      const x = Math.round(b.x - cam), y = Math.round(b.y);
      const red = !b.kicked && !b.back && b.fuse >= 0 && b.fuse < 0.5 && Math.floor(b.fuse * 16) % 2 === 0;
      ctx.fillStyle = O; ctx.beginPath(); ctx.arc(x + 5, y + 5, 6, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = red ? "#ff3a3a" : "#3a3a4c"; ctx.beginPath(); ctx.arc(x + 5, y + 5, 5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#ffffff"; ctx.fillRect(x + 3, y + 4, 2, 2); ctx.fillRect(x + 6, y + 4, 2, 2); ctx.fillRect(x + 4, y + 7, 3, 1);
      ctx.fillStyle = "#c8a060"; ctx.fillRect(x + 7, y - 2, 1, 3);
      ctx.fillStyle = Math.floor(b.t * 20) % 2 ? "#ffd23a" : "#ff8a2a"; ctx.fillRect(x + 7, y - 4, 2, 2);
    }
    for (const e of L.dkBooms) {
      const x = Math.round(e.x - cam), y = Math.round(e.y);
      const r = e.r * Math.min(1, e.t / 0.12 + 0.3);
      ctx.globalAlpha = e.t > 0.25 ? 1 - (e.t - 0.25) / 0.15 : 1;
      ctx.fillStyle = "#ff5a1a"; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#ffd23a"; ctx.beginPath(); ctx.arc(x, y, r * 0.65, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#ffffff"; ctx.beginPath(); ctx.arc(x, y, r * 0.3, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = 1;
    }
    for (const c of L.kingCoins) {
      if (c.t > 8 && Math.floor(c.t * 8) % 2) continue;
      const x = Math.round(c.x - cam), y = Math.round(c.y);
      const wv = [8, 5, 2, 5][Math.floor(c.t * 10) % 4];
      ctx.fillStyle = O; ctx.fillRect(x + 5 - wv / 2 - 1, y - 1, wv + 2, c.h + 2);
      ctx.fillStyle = "#ffd23a"; ctx.fillRect(x + 5 - wv / 2, y, wv, c.h);
    }
    if (d.state === "wait" || d.y > H + 40) return;
    if (d.inv > 0 && d.state !== "defeat" && Math.floor(d.inv * 14) % 2 === 0) return;
    const walking = d.state === "walk" || d.state === "dash";
    const fr = walking ? Math.floor(d.step * 6) % 2 : 0;
    const img = PopoChars.img("dokurobom", fr, d.flip);
    const iw = Math.round(32 * DK_S), ih = Math.round(26 * DK_S);
    let x = Math.round(kcx(d) - iw / 2 - cam), y = Math.round(d.y + d.h - ih);
    if (d.state === "laugh") y -= Math.abs(Math.round(Math.sin(d.t * 18) * 2));
    if (d.state === "angry") x += Math.round(Math.sin(d.t * 60) * 1.5);
    ctx.save();
    if (d.state === "defeat") { ctx.translate(x + iw / 2, y + ih / 2); ctx.scale(1, -1); ctx.translate(-x - iw / 2, -y - ih / 2); }
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(img, x, y, iw, ih);
    // あたまの パトランプ (くるくる まわって ひかる。おこると はやく なる)
    const hx = x + iw / 2 + (d.flip ? 3 : -3), hy = y - 2;
    const fast = d.state === "angry" || d.state === "dash";
    const spin = d.state === "dizzy" || d.state === "defeat" ? 0 : (game.frame / 60) * (fast ? 14 : 5);
    ctx.fillStyle = O; ctx.fillRect(hx - 11, hy - 2, 22, 6); ctx.fillRect(hx - 8, hy - 13, 16, 12); ctx.fillRect(hx - 6, hy - 15, 12, 2);
    ctx.fillStyle = "#5a5a6a"; ctx.fillRect(hx - 10, hy - 1, 20, 4); // 土台
    ctx.fillStyle = "#9a9aaa"; ctx.fillRect(hx - 10, hy - 1, 20, 1);
    const lit = d.state !== "dizzy" && d.state !== "defeat";
    ctx.fillStyle = lit ? "#ff3a3a" : "#8a2a2a"; ctx.fillRect(hx - 7, hy - 12, 14, 11); ctx.fillRect(hx - 5, hy - 14, 10, 2); // 赤い ドーム
    if (lit) {
      // まわる ひかり (ドームの 中を 左右に うごく しろい すじ)
      const bx = Math.round(hx + Math.sin(spin) * 5);
      ctx.fillStyle = "#ffd0d0"; ctx.fillRect(bx - 2, hy - 12, 4, 11);
      ctx.fillStyle = "#ffffff"; ctx.fillRect(bx - 1, hy - 11, 2, 8);
      // 前を むいた 時は まわりに ピカッと ひかりが 出る
      if (Math.cos(spin) > 0.3) {
        ctx.globalAlpha = 0.55;
        ctx.fillStyle = "#ff6a6a";
        const dir = Math.sin(spin) > 0 ? 1 : -1;
        ctx.beginPath(); ctx.moveTo(hx + dir * 6, hy - 9); ctx.lineTo(hx + dir * 30, hy - 20); ctx.lineTo(hx + dir * 30, hy + 2); ctx.fill();
        ctx.globalAlpha = 1;
      }
    }
    ctx.restore();
    if (d.state === "angry" && Math.floor(d.t * 8) % 2 === 0) {
      A.drawText(ctx, "!", x + iw / 2, y - 26, "#ff5a3a", { align: "center", outline: O });
    }
    if (d.state === "dizzy") { // 目の まわりを まわる 星
      for (let i = 0; i < 3; i++) {
        const a = d.t * 6 + (i * Math.PI * 2) / 3;
        const sx = Math.round(x + iw / 2 + Math.cos(a) * 16), sy = Math.round(y - 6 + Math.sin(a) * 4);
        ctx.fillStyle = O; ctx.fillRect(sx - 2, sy - 2, 5, 5);
        ctx.fillStyle = "#ffd23a"; ctx.fillRect(sx - 1, sy - 1, 3, 3);
      }
    }
  }


  // ------------------------------------------------------------ ポポUFO (1-4 そらの たび)
  // UFO に さわると のりこむ。画面が 自動で 右へ 流れ、十字キーで とぶ。星の弾は 自動で 出る。
  // ↓の かんばんを こえると とびおりて、ふつうの アクションに もどる
  const RIDE = { scroll: 56, speed: 125, fireEvery: 0.17, shot: 300, leftPad: 2, rightPad: 120, top: 14 };
  const FOE = {
    s: { hp: 1, score: 100 }, // そらグミ: なみの形に とんでくる
    m: { hp: 4, score: 300 }, // トゲきらい: かたい。こわすと コイン 3 まい
    h: { hp: 2, score: 200 }, // タネはきグミ: すわって ポポを ねらう
    g: { hp: 6, score: 400, w: 30, h: 20 }, // ゴロゴロ雲 (js/goro.js)
    G: { hp: 95, score: 5000, w: 76, h: 44 }, // ゴロゴロ大王 (5-3 の ボス)
  };
  const rideBox = (p) => ({ x: p.x - 6, y: p.y, w: p.w + 12, h: p.h + 3 });

  function rideInit(lv, fromCp) {
    const R = lv.ride;
    L.ride = {
      on: false, mode: "park", modeT: 0, scrollX: 0, vx: 0, vy: 0, fireT: 0.3, power: 1, shotN: 0, liftFrom: 0,
      ufo: { x: R.ufo.x * TILE + 8 - 14, y: (R.ufo.y + 1) * TILE - 10, w: 28, h: 10, homeY: (R.ufo.y + 1) * TILE - 10, t: 0, vx: 0, vy: 0 },
      landX: R.land * TILE,
      storm: R.storm ? R.storm * TILE : 0,
      lockX: R.lock ? R.lock * TILE : null, // ボスの ところで 画面が 止まる
      foes: R.foes.map((f) => ({
        type: f.type, x: f.x * TILE + 1, y0: f.y * TILE + 1, y: f.y * TILE + 1, w: FOE[f.type].w || 14, h: FOE[f.type].h || 14, t: 0,
        hp: FOE[f.type].hp, active: false, alive: true, cool: 1, hitT: 0,
      })),
      powers: R.powers.map((q) => ({ x: q.x * TILE + 1, y0: q.y * TILE + 1, y: q.y * TILE + 1, w: 14, h: 14, t: 0, active: false, alive: true })),
      shots: [],
      tanes: [],
    };
    const u = L.ride.ufo;
    // 空の中の 中間フラッグから やりなおす時は、UFO が そこで まっていて すぐ のれる
    if (fromCp && player.x > u.x + 32 && player.x < L.ride.landX) {
      u.x = player.x + player.w / 2 - u.w / 2;
      rideBoard(true);
      L.ride.power = 2; // やりなおしは 2 本から (ほらあなの レンガを こわせるように)
      L.ride.scrollX = clampCam(player.x - 80);
      L.cam = L.ride.scrollX;
    }
  }

  function rideBoard(quick) {
    const R = L.ride, p = player, u = R.ufo;
    R.on = true;
    R.mode = quick ? "fly" : "takeoff";
    R.modeT = 0;
    R.vx = R.vy = 0;
    R.fireT = 0.3;
    R.scrollX = L.cam;
    if (p.crouch) { p.y += p.h - PLAYER_H; p.h = PLAYER_H; p.crouch = false; }
    p.x = u.x + u.w / 2 - p.w / 2;
    p.y = u.y + u.h - 9 - p.h;
    R.liftFrom = p.y;
    p.vx = p.vy = 0;
    Snd.play("ufo");
  }

  function rideMove(p, dx, dy) {
    for (const ax of ["x", "y"]) {
      const amount = ax === "x" ? dx : dy;
      if (!amount) continue;
      const steps = Math.ceil(Math.abs(amount));
      const unit = amount / steps;
      for (let i = 0; i < steps; i++) {
        p[ax] += unit;
        const b = rideBox(p);
        if (overlapsSolid(b.x, b.y, b.w, b.h)) { p[ax] -= unit; break; }
      }
    }
  }

  function rideFire() {
    const R = L.ride, p = player;
    const x = p.x + p.w + 2;
    // 弾の 高さを 3 だん (頭・まん中・UFO) で じゅんばんに かえる → UFO が 通れる 高さの 穴が あく
    const rows = [p.y + 1, p.y + 13, p.y + 25];
    const n = ++R.shotN;
    const list = R.power >= 3
      ? [[rows[1], 0], [rows[n % 3], 0], [rows[1], -0.28], [rows[1], 0.28]]
      : R.power === 2 ? [[rows[n % 3], 0], [rows[(n + 1) % 3], 0]] : [[rows[n % 3], 0]];
    for (const [y, slope] of list) R.shots.push({ x, y: y - 4, w: 10, h: 8, vx: RIDE.shot, vy: RIDE.shot * slope, t: 0 });
    if (n % 2) Snd.play("shot");
  }

  // ポポが のっている 時の うごき (updatePlayer の かわり)
  function updateRidePlayer(dt) {
    const R = L.ride, p = player, u = R.ufo;
    R.modeT += dt;
    const camMax = L.cols * TILE - W;
    if (R.mode === "takeoff") {
      // ふわっと 2 マス うきあがってから、画面が 流れはじめる
      const k = Math.min(1, R.modeT / 0.7);
      p.y = R.liftFrom - 34 * (1 - (1 - k) * (1 - k));
      if (k >= 1) R.mode = "fly";
    } else {
      const boss = R.lockX !== null && R.foes.find((f) => f.type === "G" && f.alive);
      const scroll = boss && R.scrollX >= R.lockX ? 0 : RIDE.scroll;
      R.scrollX = Math.min(camMax, R.scrollX + scroll * dt);
      if (boss) R.scrollX = Math.min(R.scrollX, Math.max(R.lockX, L.cam));
      const ix = (Input.held("right") ? 1 : 0) - (Input.held("left") ? 1 : 0);
      const iy = (Input.held("down") ? 1 : 0) - (Input.held("up") ? 1 : 0);
      const ease = Math.min(1, dt * 14);
      R.vx += (ix * RIDE.speed - R.vx) * ease;
      R.vy += (iy * RIDE.speed - R.vy) * ease;
      rideMove(p, ((R.scrollX < camMax ? scroll : 0) + R.vx) * dt, R.vy * dt);
      const minX = R.scrollX + RIDE.leftPad, maxX = R.scrollX + W - RIDE.rightPad;
      if (p.x > maxX) p.x = maxX;
      if (p.x < minX) {
        rideMove(p, minX - p.x, 0);
        if (p.x < minX - 0.5) { die(); return; } // かべと 画面の はしに はさまれた
      }
      if (p.y < RIDE.top) p.y = RIDE.top;
      if (p.y > H - p.h - 8) p.y = H - p.h - 8;
      const box = rideBox(p);
      if (touchesTile(box, T.SPIKE, 8)) hurt();
      collectCoins(box);
      R.fireT -= dt;
      if (R.fireT <= 0 && !L.bossTalk) { R.fireT = RIDE.fireEvery; rideFire(); }
      // おりる かんばんを こえたら、とびおりる
      if (p.x + p.w / 2 >= R.landX) {
        R.on = false;
        R.mode = "leave";
        p.vx = 60;
        p.vy = -200;
        p.facing = 1;
        p.jumping = false;
        u.vx = 40;
        u.vy = -30;
        Snd.play("jump");
      }
    }
    if (R.on) {
      p.vx = 0;
      p.vy = 0;
      p.onGround = false;
      p.facing = 1;
      u.x = p.x + p.w / 2 - u.w / 2;
      u.y = p.y + p.h + 7 - u.h + Math.round(Math.sin(u.t * 8) * 0.6);
    }
    p.animT += dt * 0.5;
    if (p.invuln > 0) p.invuln -= dt;
    if (p.star > 0) p.star -= dt;
    for (const cp of L.checkpoints) {
      if (!cp.on && p.x + p.w / 2 > cp.x * TILE + 8) {
        cp.on = true;
        game.checkpoint = cp.x;
        Snd.play("check");
        L.popups.push({ x: cp.x * TILE, y: p.y - 12, text: "CHECK!", t: 0 });
      }
    }
  }

  // UFO・空の 敵・弾 (のっていない 時も 動く)
  function updateRide(dt) {
    const R = L.ride, p = player, u = R.ufo;
    u.t += dt;
    if (R.mode === "park") {
      u.y = u.homeY + Math.round(Math.sin(u.t * 3) * 1.5);
      if (overlap(p, u) || overlap(p, { x: u.x, y: u.y - 4, w: u.w, h: 6 })) rideBoard(false);
    } else if (R.mode === "leave") {
      u.vx += 260 * dt;
      u.vy -= 120 * dt;
      u.x += u.vx * dt;
      u.y += u.vy * dt;
    }
    const me = R.on ? rideBox(p) : p;
    // 星の弾
    for (const s of R.shots) {
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.t += dt;
      if (s.x > L.cam + W + 8 || s.y < -16 || s.y > H + 16) { s.dead = true; continue; }
      const cx = Math.floor((s.x + s.w / 2) / TILE), cy = Math.floor((s.y + s.h / 2) / TILE);
      const t = tileAt(cx, cy);
      if (isSolid(t)) {
        s.dead = true;
        if (t === T.QCOIN || t === T.QPOWER || t === T.QSTAR) {
          setTile(cx, cy, T.USED);
          L.bumps.set(cy * L.cols + cx, 0);
          addCoin(cx * TILE, cy * TILE - 16);
          spawnCoinPop(cx * TILE, cy * TILE);
        } else if (t === T.BRICK) {
          setTile(cx, cy, T.EMPTY);
          debris(cx, cy);
          game.score += 50;
          Snd.play("brick");
        }
        continue;
      }
      for (const f of R.foes) {
        if (!f.alive || !f.active || f.safe || !overlap(s, f)) continue;
        s.dead = true;
        f.hp--;
        f.hitT = 0.1;
        if (f.hp <= 0) rideKill(f);
        else Snd.play("bump");
        break;
      }
    }
    R.shots = R.shots.filter((s) => !s.dead);
    // 空の 敵
    for (const f of R.foes) {
      if (!f.alive) continue;
      if (!f.active) { if (f.type === "G" ? R.on && R.scrollX >= R.lockX : f.x < L.cam + W + 16) f.active = true; else continue; }
      f.t += dt;
      if (f.hitT > 0) f.hitT -= dt;
      if (f.type === "s") { f.x -= 52 * dt; f.y = f.y0 + Math.sin(f.t * 3.2) * 18; }
      else if (f.type === "g" || f.type === "G") goro.foe(f, dt);
      else if (f.type === "m") { f.x -= 8 * dt; f.y = f.y0 + Math.sin(f.t * 2) * 5; }
      else if (f.type === "h") {
        // 下の 地面まで おちて すわる
        while (f.y + f.h < 12 * TILE && !isSolid(tileAt(Math.floor((f.x + 7) / TILE), Math.floor((f.y + f.h) / TILE)))) f.y += 1;
        const onScreen = f.x < L.cam + W - 12 && f.x > L.cam + 8;
        if (onScreen && p.x < f.x - 24) {
          f.cool -= dt;
          if (f.cool <= 0) {
            f.cool = 2.2;
            const sx = f.x + 3, sy = f.y - 2;
            const dx = p.x + p.w / 2 - (sx + 4), dy = p.y + p.h / 2 - (sy + 4);
            const len = Math.hypot(dx, dy) || 1;
            R.tanes.push({ x: sx, y: sy, w: 8, h: 8, vx: (dx / len) * 95, vy: (dy / len) * 95, t: 0 });
            Snd.play("tane");
          }
        }
      }
      if (f.x + f.w < L.cam - 48) { f.alive = false; continue; }
      if (game.mode === "play" && overlap(me, f)) {
        if (!R.on && f.type === "h" && p.vy > 0 && p.y + p.h - f.y < 10) { rideKill(f); stompBounce(); }
        else if (p.star > 0 && f.type !== "G") rideKill(f);
        else hurt();
      }
    }
    goro.update(dt, me);
    // タネ (星では 消せない。よける)
    for (const s of R.tanes) {
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.t += dt;
      if (s.t > 6 || s.x < L.cam - 16 || s.x > L.cam + W + 16 || s.y < -16 || s.y > H + 16 || isSolid(tileAt(Math.floor((s.x + 4) / TILE), Math.floor((s.y + 4) / TILE)))) { s.dead = true; continue; }
      if (game.mode === "play" && overlap(me, s)) { s.dead = true; hurt(); }
    }
    R.tanes = R.tanes.filter((s) => !s.dead);
    // パワーアップ (とるたびに 1 → 2 本 → 3 方向)
    for (const q of R.powers) {
      if (!q.alive) continue;
      if (!q.active) { if (q.x < L.cam + W + 16) q.active = true; else continue; }
      q.t += dt;
      q.x -= 12 * dt;
      q.y = q.y0 + Math.sin(q.t * 3) * 6;
      if (q.x < L.cam - 32) { q.alive = false; continue; }
      if (overlap(me, q)) {
        q.alive = false;
        R.power = Math.min(3, R.power + 1);
        game.score += 500;
        Snd.play("powerup");
        L.popups.push({ x: q.x - 8, y: q.y - 10, text: R.power >= 3 ? "3WAY!" : "POWER UP!", t: 0 });
      }
    }
  }

  function rideKill(f) {
    f.alive = false;
    addScore(FOE[f.type].score, f.x, f.y - 8);
    goro.kill(f);
    puff(f.x + 7, f.y + 7, 8, "#ffffff");
    puff(f.x + 7, f.y + 7, 4, "#ffd23a");
    Snd.play("kick");
    if (f.type === "m") for (let i = 0; i < 3; i++) { addCoin(f.x - 8 + i * 8, f.y - 8); spawnCoinPop(f.x - 8 + i * 10, f.y - 4 - i * 4); }
  }

  // UFO の 絵: ぎんいろの 円ばん。ふちの ライトが ちかちか、とんでいる時は 下が 光る
  function drawUfo(u, flying) {
    const x = Math.round(u.x - L.cam), y = Math.round(u.y);
    if (x < -40 || x > W + 10) return;
    const O = A.OUTLINE;
    if (flying) {
      ctx.globalAlpha = 0.35 + 0.15 * Math.sin(game.frame / 3);
      ctx.fillStyle = "#b8f0ff";
      ctx.beginPath(); ctx.moveTo(x + 8, y + 9); ctx.lineTo(x + 20, y + 9); ctx.lineTo(x + 24, y + 18); ctx.lineTo(x + 4, y + 18); ctx.fill();
      ctx.globalAlpha = 1;
    }
    ctx.fillStyle = O; ctx.beginPath(); ctx.ellipse(x + 14, y + 5, 15, 6, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#a8b0c8"; ctx.beginPath(); ctx.ellipse(x + 14, y + 5, 14, 5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#e8ecf8"; ctx.fillRect(x + 4, y + 2, 20, 2);
    ctx.fillStyle = "#6a7090"; ctx.fillRect(x + 3, y + 7, 22, 2);
    for (let i = 0; i < 5; i++) {
      const on = (Math.floor(game.frame / 6) + i) % 3 === 0;
      ctx.fillStyle = on ? "#ffe878" : "#ff69b4";
      ctx.fillRect(x + 4 + i * 5, y + 5, 2, 2);
    }
  }

  function drawRide() {
    const R = L.ride, cam = L.cam;
    if (R.mode !== "leave" || R.ufo.y > -40) drawUfo(R.ufo, R.mode !== "park");
    if (R.mode === "park" && Math.floor(game.frame / 20) % 2) {
      // のれるよ の 矢じるし
      const x = Math.round(R.ufo.x + 10 - cam), y = Math.round(R.ufo.y - 34);
      ctx.fillStyle = A.OUTLINE; ctx.fillRect(x - 1, y - 1, 10, 8); ctx.fillRect(x + 1, y + 7, 6, 3);
      ctx.fillStyle = "#ffe878"; ctx.fillRect(x, y, 8, 6); ctx.fillRect(x + 2, y + 6, 4, 3);
    }
    const art = enemyArtFor(L.theme);
    goro.draw();
    for (const f of R.foes) {
      if (!f.alive || !f.active) continue;
      if (f.type === "g" || f.type === "G") { goro.drawFoe(f, Math.round(f.x - cam), Math.round(f.y)); continue; }
      const x = Math.round(f.x - 1 - cam), y = Math.round(f.y + f.h - 16);
      if (x < -20 || x > W + 4) continue;
      const step = Math.floor(f.t * (f.type === "m" ? 3 : 8)) % 2;
      const img = (f.type === "m" ? art.toge : art.gumi)[step][f.type === "h" && player.x > f.x ? "r" : "l"];
      if (f.type === "s") { // そらグミ: 白い はね
        const flap = Math.floor(f.t * 10) % 2;
        ctx.fillStyle = A.OUTLINE; ctx.fillRect(x + 3, y + 2 - flap * 2, 6, 5); ctx.fillRect(x + 9, y + 2 - flap * 2, 6, 5);
        ctx.fillStyle = "#ffffff"; ctx.fillRect(x + 4, y + 3 - flap * 2, 4, 3); ctx.fillRect(x + 10, y + 3 - flap * 2, 4, 3);
      }
      if (f.hitT > 0) ctx.globalAlpha = 0.5;
      ctx.drawImage(img, x, y);
      ctx.globalAlpha = 1;
      if (f.type === "h") { // タネはきグミ: むらさきの ほっぺ
        ctx.fillStyle = "#a04ae0"; ctx.fillRect(x + 2, y + 10, 3, 2); ctx.fillRect(x + 11, y + 10, 3, 2);
      }
    }
    for (const q of R.powers) {
      if (!q.alive || !q.active) continue;
      const x = Math.round(q.x - cam), y = Math.round(q.y);
      ctx.fillStyle = A.OUTLINE; ctx.beginPath(); ctx.arc(x + 7, y + 7, 8, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = Math.floor(game.frame / 8) % 2 ? "#ff69b4" : "#ff9ad0"; ctx.beginPath(); ctx.arc(x + 7, y + 7, 7, 0, Math.PI * 2); ctx.fill();
      A.drawText(ctx, "P", x + 5, y + 4, "#ffffff");
    }
    for (const s of R.shots) {
      const x = Math.round(s.x - cam), y = Math.round(s.y);
      ctx.fillStyle = A.OUTLINE; ctx.fillRect(x, y + 2, 10, 4); ctx.fillRect(x + 3, y, 4, 8);
      ctx.fillStyle = Math.floor(s.t * 16) % 2 ? "#ffe878" : "#ffffff"; ctx.fillRect(x + 1, y + 3, 8, 2); ctx.fillRect(x + 4, y + 1, 2, 6);
    }
    for (const s of R.tanes) {
      const x = Math.round(s.x - cam), y = Math.round(s.y);
      if (s.elec) { goro.drawElec(x, y, s.t); continue; }
      ctx.fillStyle = A.OUTLINE; ctx.fillRect(x, y + 1, 8, 6); ctx.fillRect(x + 1, y, 6, 8);
      ctx.fillStyle = "#a04ae0"; ctx.fillRect(x + 1, y + 1, 6, 6);
      ctx.fillStyle = "#e0b0ff"; ctx.fillRect(x + 2, y + 2, 2, 2);
    }
  }

  // ------------------------------------------------------------ プレイヤー更新
  function updatePlayer(dt) {
    const p = player;
    if (L.ride && L.ride.on) { updateRidePlayer(dt); return; }
    if (L.sensui && sensui.ride(dt)) return; // せんすいかん
    if (L.kojo && kojo.ride(dt)) return; // リモコンで うんてん中
    if (L.race && race.ride(dt)) return; // ポポの 車
    if (L.toge && toge.ride(dt)) return; // ドラゴンの せなか
    if (L.senkan && senkan.ride(dt)) return; // ポポたいほう
    if (L.kouzan && kouzan.ride(dt)) return; // トロッコの 中
    if (L.surf && surf.ride(dt)) return; // サーフィン中
    if (L.vines.length && jungle.hang(dt)) return; // ツタに つかまっている
    const left = Input.held("left");
    const right = Input.held("right");
    const down = Input.held("down");
    const run = Input.held("run");

    // しゃがみ
    if (p.onGround && down && !p.crouch) {
      p.crouch = true;
      p.y += p.h - CROUCH_H;
      p.h = CROUCH_H;
    } else if (p.crouch && (!down || !p.onGround)) {
      // 立ち上がれる空間があるときだけ立つ
      if (!overlapsSolid(p.x, p.y + p.h - PLAYER_H, p.w, PLAYER_H)) {
        p.y += p.h - PLAYER_H;
        p.h = PLAYER_H;
        p.crouch = false;
      }
    }

    let dir = (right ? 1 : 0) - (left ? 1 : 0);
    // かべキックの すぐあとは、けった かべの方への レバーを きかなくする
    if (p.kickLock > 0 && dir === p.kickFrom) dir = 0;
    if (dir !== 0 && !(p.crouch && p.onGround && Math.abs(p.vx) > PHYS.crawl)) p.facing = dir;
    let maxSpeed = run ? PHYS.run : PHYS.walk;
    if (p.ice > 0) maxSpeed = run ? 172 : 138; // アイスポポは はやい
    if (p.crouch && p.onGround) maxSpeed = PHYS.crawl;
    if (L.swim) maxSpeed *= 0.75; // 水の中は ゆっくり
    if (p.inSand) maxSpeed *= 0.5; // ながれる すなの 中は のろのろ

    // 氷の 上は つるつる (止まりにくく、走り出しも おそい)
    const fx = Math.floor((p.x + p.w / 2) / TILE), fy = Math.floor((p.y + p.h + 1) / TILE);
    p.onIce = p.onGround && (tileAt(fx, fy) === T.ICE || (tileAt(Math.floor((p.x + 2) / TILE), fy) === T.ICE && tileAt(Math.floor((p.x + p.w - 2) / TILE), fy) === T.ICE));
    const ice = p.onIce ? ICE : null;
    if (p.crouch && p.onGround && Math.abs(p.vx) > PHYS.crawl) {
      // スライディング
      p.vx -= Math.sign(p.vx) * PHYS.slideFriction * dt;
    } else if (dir !== 0) {
      const accel = (p.onGround ? (run ? PHYS.runAccel : PHYS.accel) : PHYS.airAccel) * (ice ? ice.accel : 1);
      if (p.onGround && Math.sign(p.vx) === -dir && Math.abs(p.vx) > 30) {
        p.vx += dir * PHYS.skid * (ice ? ice.skid : 1) * dt;
        if (game.frame % 6 === 0) puff(p.x + p.w / 2, p.y + p.h, 1, ice ? "#c8f0ff" : "#ffffff");
      } else if (Math.abs(p.vx) < maxSpeed || Math.sign(p.vx) !== dir) {
        p.vx += dir * accel * dt;
        if (Math.abs(p.vx) > maxSpeed && Math.sign(p.vx) === dir) p.vx = dir * maxSpeed;
      } else if (p.onGround) {
        // 走りボタンを離したときはゆるやかに減速
        p.vx -= Math.sign(p.vx) * PHYS.friction * (ice ? ice.friction : 1) * dt;
        if (Math.abs(p.vx) < maxSpeed) p.vx = dir * maxSpeed;
      }
    } else if (p.onGround) {
      const f = PHYS.friction * (ice ? ice.friction : 1) * dt;
      if (ice && Math.abs(p.vx) > 40 && game.frame % 5 === 0) sparkle(p.x + p.w / 2, p.y + p.h - 1, "#e8f8ff");
      p.vx = Math.abs(p.vx) <= f ? 0 : p.vx - Math.sign(p.vx) * f;
    }

    // スキー: 右へ どんどん すべる (← で すこし ゆっくり、→ で もっと はやく)
    const wasSki = !!p.ski;
    p.ski = L.skis.length > 0 && L.skis.some((z) => p.x + p.w / 2 >= z.x * TILE && p.x + p.w / 2 < z.x1 * TILE);
    if (p.ski !== wasSki) { Snd.play(p.ski ? "powerup" : "select"); for (let k = 0; k < 6; k++) puff(p.x + p.w / 2, p.y + p.h, 1, "#ffffff"); }
    if (p.ski) {
      p.facing = 1;
      const want = right ? 205 : left ? 120 : 165;
      p.vx += (want - p.vx) * Math.min(1, dt * 3);
      if (p.vx < 100) p.vx = 100;
      if (p.onGround && game.frame % 3 === 0) L.particles.push({ x: p.x, y: p.y + p.h - 1, vx: -40 - Math.random() * 40, vy: -40 - Math.random() * 40, g: 300, t: 0, life: 0.4, color: "#ffffff", size: 2 });
    }

    if (L.swim) {
      // 水の中: A で何回でも 上に およぐ。しずむのは ゆっくり
      if (Input.pressed("jump") && !p.crouch) {
        p.vy = Input.held("down") ? -60 : -SWIM.stroke;
        p.onGround = false;
        p.onLift = null;
        p.swimT = 0.25;
        Snd.play("swim");
        for (let k = 0; k < 3; k++) bubble(p.x + p.w / 2 + (Math.random() - 0.5) * 10, p.y + 6);
      }
      if (p.swimT > 0) p.swimT -= dt;
      p.vy = Math.min(p.vy + SWIM.gravity * dt, Input.held("down") ? SWIM.sinkFast : SWIM.maxFall);
      if (!p.onGround) p.vx *= 1 - 1.2 * dt; // 水の ていこう
      if (p.y < 14) { p.y = 14; if (p.vy < 0) p.vy = 0; } // 水面より上には 出ない
      if (game.frame % 50 === 0) bubble(p.x + p.w / 2 + p.facing * 6, p.y + 4);
    }

    // ジャンプ (コヨーテタイム + 先行入力)
    if (!L.swim) {
    p.coyote = p.onGround ? PHYS.coyote : p.coyote - dt;
    p.buffer = Input.pressed("jump") ? PHYS.buffer : p.buffer - dt;
    let jumpedNow = false;
    if (p.buffer > 0 && p.coyote > 0) {
      jumpedNow = true;
      p.vy = -(PHYS.jump + Math.abs(p.vx) * PHYS.jumpRunBonus);
      if (L.senya && L.senya.jumpT > 0) p.vy *= 1.4; // せいれいの 大ジャンプ
      p.onGround = false;
      p.onLift = null;
      p.coyote = 0;
      p.buffer = 0;
      p.jumping = true;
      if (p.inSand) { for (let k = 0; k < 6; k++) puff(p.x + p.w / 2, p.y + p.h, 1, "#e8b868"); } // すなから よいしょ
      Snd.play("jump");
    }

    let g = PHYS.gravityFall;
    if (p.vy < 0) g = (p.jumping && Input.held("jump")) || (L.fushi && L.fushi.leap) ? PHYS.gravityHold : PHYS.gravity;
    p.vy = Math.min(p.vy + g * dt, PHYS.maxFall);
    if (p.inSand && p.vy > 0) p.vy = 20; // すなの 中は ゆっくり しずむ
    wallKick(p, dt, dir, jumpedNow); // かべキックは どの コースでも できる (水の 中 いがい)
    }

    // リフトに乗っていたら一緒に動く
    if (p.onLift) {
      p.x += p.onLift.dx;
      if (overlapsSolid(p.x, p.y, p.w, p.h)) p.x -= p.onLift.dx;
    }

    const wasGround = p.onGround;
    const fallSpeed = p.vy;
    const prevBottom = p.y + p.h + (p.onLift ? p.onLift.dy : 0);
    const res = moveBody(p, dt, { cornerFix: true, slope: L.slopes && (wasGround || p.onSlope) });

    if (res.hitTop) {
      const cxCenter = Math.floor((p.x + p.w / 2) / TILE);
      const target = res.headTiles.includes(cxCenter) ? cxCenter : res.headTiles[0];
      bumpTile(target, res.headRow, true);
      p.jumping = false;
    }

    p.onGround = res.hitBottom;
    p.onSlope = false;
    if (L.slopes && snapSlope(p, wasGround)) { p.onGround = true; p.onSlope = true; p.jumping = false; }
    p.onLift = null;
    // リフトとの当たり判定 (上からのみ)
    if (p.vy >= 0) {
      for (const lf of L.lifts) {
        if (p.x + p.w > lf.x && p.x < lf.x + lf.w && prevBottom <= lf.y + 1 + Math.max(0, lf.dy) && p.y + p.h >= lf.y) {
          p.y = lf.y - p.h;
          p.vy = 0;
          p.onGround = true;
          p.onLift = lf;
        }
      }
    }
    if (p.onGround) {
      p.jumping = false;
      if (!wasGround && fallSpeed > 260) {
        p.landT = 0.08;
        puff(p.x + p.w / 2, p.y + p.h, 3);
      }
      p.combo = 0;
    }
    if (p.landT > 0) p.landT -= dt;

    // ながれる すな: ずぶずぶ しずむ。ジャンプは できる。あたままで しずむと アウト
    p.inSand = false;
    {
      const sx = Math.floor((p.x + p.w / 2) / TILE), sy = Math.floor((p.y + p.h - 2) / TILE);
      if (tileAt(sx, sy) === T.QSAND) {
        let top = sy;
        while (top > 0 && tileAt(sx, top - 1) === T.QSAND) top--;
        const surface = top * TILE;
        p.inSand = true;
        if (p.vy > 0) { p.vy = 20; p.onGround = true; p.jumping = false; }
        if (!p.sandT) { Snd.play("bump"); for (let k = 0; k < 6; k++) puff(p.x + p.w / 2, surface, 1, "#e8b868"); }
        p.sandT = (p.sandT || 0) + dt;
        if (game.frame % 6 === 0) L.particles.push({ x: p.x + Math.random() * p.w, y: surface, vx: (Math.random() - 0.5) * 30, vy: -30 - Math.random() * 30, g: 300, t: 0, life: 0.4, color: "#c89048", size: 2 });
        if (p.y > surface + 2) { die(true); return; }
      } else p.sandT = 0;
    }

    // 画面左端より戻れない
    if (p.x < L.cam) { p.x = L.cam; if (p.vx < 0) p.vx = 0; }

    // コイン
    collectCoins(p);

    // ドカンに 入る (上で ↓ / よこむきの ドカンは → )
    if (L.warps.length && p.onGround) {
      for (const w of L.warps) {
        if (w.side ? Input.held("right") && p.x + p.w >= w.x - 5 && p.x + p.w <= w.x + 6 && p.y >= w.y - 2 && p.y + p.h <= w.y + 2 * TILE + 1
          : Input.held("down") && p.x + p.w / 2 > w.x + 6 && p.x + p.w / 2 < w.x + 26 && Math.abs(p.y + p.h - w.y) < 3) { enterPipe(w); return; }
      }
    }

    // しおが みちて しずんだ
    if (L.tide && p.y + p.h * 0.55 > L.tide.y) {
      Snd.play("splash");
      for (let i = 0; i < 10; i++) L.particles.push({ x: p.x + p.w / 2, y: L.tide.y, vx: (Math.random() - 0.5) * 120, vy: -120 - Math.random() * 140, g: 500, life: 0.7, t: 0, color: i % 2 ? "#ffffff" : "#8ad8ff", size: 2 });
      die(true);
      return;
    }

    // トゲ・溶岩
    if (touchesTile(p, T.LAVA, 6)) {
      if (L.theme === "beach" || L.theme === "senkan" || L.theme === "jungle") { // 海や 川に おちた: ざぶーん
        Snd.play("splash");
        for (let i = 0; i < 10; i++) L.particles.push({ x: p.x + p.w / 2, y: 12 * TILE, vx: (Math.random() - 0.5) * 120, vy: -120 - Math.random() * 140, g: 500, life: 0.7, t: 0, color: i % 2 ? "#ffffff" : "#8ad8ff", size: 2 });
        die(true);
      } else die();
      return;
    }
    if (touchesTile(p, T.SPIKE, 8)) hurt(true);

    // 落下
    if (p.y > L.rows * TILE + 16) { die(true); return; }

    // アニメ
    p.animT += dt * (Math.abs(p.vx) / 60 + 0.5);
    if (p.invuln > 0) p.invuln -= dt;
    if (p.star > 0) {
      p.star -= dt;
      if (game.frame % 4 === 0) sparkle(p.x + Math.random() * p.w, p.y + Math.random() * p.h, ["#ffe14a", "#6af0ff", "#ffffff"][game.frame % 3]);
      if (p.star <= 0) Snd.playMusic(L.music);
    }
    if (p.shield && game.frame % 20 === 0) sparkle(p.x + p.w / 2 + (Math.random() - 0.5) * 16, p.y - 4, "#ffd23a");

    // チェックポイント
    for (const cp of L.checkpoints) {
      if (!cp.on && p.x + p.w / 2 > cp.x * TILE + 8) {
        cp.on = true;
        game.checkpoint = cp.x;
        Snd.play("check");
        L.popups.push({ x: cp.x * TILE, y: cp.y * TILE - 8, text: "CHECK!", t: 0 });
      }
    }

    // ゴール
    if (L.goalX !== undefined) {
      // 旗の土台ブロックかポールに触れたらゴール
      if (L.secretZone && p.x > L.secretZone * TILE) { // ひみつの はた
        if (L.goal2 && p.x + p.w >= L.goal2 * TILE - 1) { L.goalX = L.goal2; L.secretExit = true; startGoal(); }
      } else if (p.x + p.w >= L.goalX * TILE - 1) startGoal();
    }
  }

  function touchesTile(b, t, inset) {
    const x0 = Math.floor((b.x + 3) / TILE);
    const x1 = Math.floor((b.x + b.w - 3) / TILE);
    const y0 = Math.floor((b.y + inset) / TILE);
    const y1 = Math.floor((b.y + b.h - 1) / TILE);
    for (let cy = y0; cy <= y1; cy++) {
      for (let cx = x0; cx <= x1; cx++) {
        if (tileAt(cx, cy) !== t) continue;
        // トゲ・溶岩はタイルの下半分 (溶岩は上 6px を除く) に触れたら
        const top = cy * TILE + (t === T.SPIKE ? 8 : 6);
        if (b.y + b.h > top) return true;
      }
    }
    return false;
  }

  function collectCoins(b) {
    const x0 = Math.floor((b.x + 2) / TILE);
    const x1 = Math.floor((b.x + b.w - 2) / TILE);
    const y0 = Math.floor((b.y + 2) / TILE);
    const y1 = Math.floor((b.y + b.h - 2) / TILE);
    for (let cy = y0; cy <= y1; cy++) {
      for (let cx = x0; cx <= x1; cx++) {
        if (tileAt(cx, cy) === T.COIN) {
          setTile(cx, cy, T.EMPTY);
          addCoin(cx * TILE, cy * TILE);
          for (let i = 0; i < 3; i++) sparkle(cx * TILE + 8, cy * TILE + 8, "#fff6c0");
        }
      }
    }
  }

  function hurt(fromSpike) {
    const p = player;
    if (p.invuln > 0 || p.star > 0 || p.ice > 0) return;
    if (p.shield) {
      p.shield = false;
      p.invuln = 2;
      Snd.play("hurt");
      if (fromSpike) { p.vy = -300; p.onGround = false; }
      for (let i = 0; i < 8; i++) sparkle(p.x + p.w / 2, p.y + 4, "#ffd23a");
    } else {
      die();
    }
  }

  function die(fellInPit) {
    if (game.mode !== "play") return;
    game.mode = "dying";
    game.modeTime = 0;
    player.vx = 0;
    player.vy = fellInPit ? 0 : -420;
    player.shield = false;
    player.star = 0; player.ice = 0;
    Snd.stopMusic();
    Snd.play("die");
  }

  // ------------------------------------------------------------ 敵
  function stompBounce() {
    player.vy = Input.held("jump") ? -420 : -260;
    player.jumping = Input.held("jump");
    player.onGround = false;
  }

  function comboScore(n) {
    const table = [100, 200, 400, 500, 800, 1000, 2000, 4000, 5000, 8000];
    return table[Math.min(n, table.length - 1)];
  }

  function killEnemy(e, dir, flip) {
    if (e.state === "dead") return;
    e.state = "dead";
    e.vy = -260;
    e.vx = 40 * (dir || 1);
    e.flip = flip;
    e.t = 0;
    addScore(100, e.x, e.y - 8);
    Snd.play("kick");
  }

  // ふわふわおばけ の すけぐあい (2.4 びょう 見えて、0.4 で きえて、1.3 びょう きえたまま、0.4 で 出てくる)
  function yureiAlpha(e) {
    if (e.state === "dead") return 1;
    const c = (e.t % 4.5);
    if (c < 2.4) return 1;
    if (c < 2.8) return 1 - (c - 2.4) / 0.4;
    if (c < 4.1) return 0;
    return (c - 4.1) / 0.4;
  }
  function drawObake(e, cam) {
    const O = A.OUTLINE;
    const x = Math.round(e.x - cam), y = Math.round(e.y);
    if (x < -30 || x > W + 10) return;
    const face = e.type === "yurei" ? (e.vx > 0 ? 1 : -1) : (e.face || -1);
    ctx.save();
    if (e.state === "dead") { ctx.translate(x + 7, y + e.h); ctx.scale(1, -1); ctx.translate(-x - 7, -y); }
    if (e.type === "yurei") {
      ctx.globalAlpha = Math.max(0.12, yureiAlpha(e) * 0.92);
      const wv = Math.floor(e.t * 8) % 2;
      ctx.fillStyle = O; ctx.beginPath(); ctx.arc(x + 7, y + 6, 8, Math.PI, 0); ctx.lineTo(x + 15, y + 15); ctx.lineTo(x - 1, y + 15); ctx.fill();
      ctx.fillStyle = "#f4f0ff"; ctx.beginPath(); ctx.arc(x + 7, y + 6, 7, Math.PI, 0); ctx.lineTo(x + 14, y + 13); ctx.lineTo(x, y + 13); ctx.fill();
      for (let k = 0; k < 4; k++) { ctx.fillStyle = O; ctx.fillRect(x + k * 4 - 1, y + 13, 4, 3 + ((k + wv) % 2)); ctx.fillStyle = "#f4f0ff"; ctx.fillRect(x + k * 4, y + 13, 2, 2 + ((k + wv) % 2)); }
      ctx.fillStyle = "#c8c0e8"; ctx.fillRect(x + 1, y + 9, 12, 2);
      const ex = x + 7 + face * 2;
      ctx.fillStyle = O; ctx.fillRect(ex - 3, y + 4, 2, 3); ctx.fillRect(ex + 2, y + 4, 2, 3);
      ctx.fillStyle = "#ff7aa8"; ctx.fillRect(ex - 1, y + 9, 2, 2); // べろ
      // しょっかく (ポポランドの オバケ)
      ctx.fillStyle = O; ctx.fillRect(x + 3, y - 4, 1, 3); ctx.fillRect(x + 11, y - 4, 1, 3);
      ctx.fillStyle = "#b8a8ff"; ctx.fillRect(x + 2, y - 6, 3, 3); ctx.fillRect(x + 10, y - 6, 3, 3);
    } else if (e.type === "chochin") {
      const squash = e.state === "flat" ? 0.4 : e.onGround && e.wait < 0.15 ? 0.85 : 1;
      const h = Math.round(18 * squash), top = y + e.h - h;
      ctx.fillStyle = O; ctx.fillRect(x + 3, top - 2, 9, 3); ctx.fillRect(x + 3, y + e.h - 2, 9, 3);
      ctx.fillStyle = O; ctx.beginPath(); ctx.ellipse(x + 7.5, top + h / 2, 8, h / 2, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#ffe8b0"; ctx.beginPath(); ctx.ellipse(x + 7.5, top + h / 2, 7, h / 2 - 1, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#ff9a3a"; for (let k = 1; k < 4; k++) ctx.fillRect(x + 1, Math.round(top + k * h / 4), 13, 1);
      ctx.fillStyle = "#3a2a1a"; ctx.fillRect(x + 4, top - 1, 7, 2); ctx.fillRect(x + 4, y + e.h - 1, 7, 2);
      if (e.state !== "flat") {
        const cx = x + 7 + face * 2;
        ctx.fillStyle = O; ctx.fillRect(cx - 3, top + 4, 7, 6); ctx.fillStyle = "#ffffff"; ctx.fillRect(cx - 2, top + 5, 5, 4); ctx.fillStyle = O; ctx.fillRect(cx - 1 + face, top + 6, 2, 2);
        ctx.fillStyle = O; ctx.fillRect(cx - 3, top + 12, 6, 2);
        ctx.fillStyle = "#ff5a7a"; ctx.fillRect(cx - 1, top + 13, 3, 4 + (Math.floor(e.t * 6) % 2)); // べろ
      }
    } else if (e.type === "karakasa") {
      // からかさ: とんがった かさに 1つ目、1本足
      ctx.fillStyle = O; ctx.beginPath(); ctx.moveTo(x - 3, y + 15); ctx.lineTo(x + 7, y - 2); ctx.lineTo(x + 17, y + 15); ctx.fill();
      ctx.fillStyle = "#c83a4a"; ctx.beginPath(); ctx.moveTo(x - 1, y + 14); ctx.lineTo(x + 7, y); ctx.lineTo(x + 15, y + 14); ctx.fill();
      ctx.fillStyle = "#ff7a8a"; ctx.beginPath(); ctx.moveTo(x + 7, y); ctx.lineTo(x + 3, y + 14); ctx.lineTo(x + 1, y + 14); ctx.fill();
      ctx.fillStyle = "#e8c070"; ctx.fillRect(x + 6, y - 4, 3, 3);
      const ex = x + 7 + face * 2;
      ctx.fillStyle = O; ctx.fillRect(ex - 3, y + 5, 6, 6); ctx.fillStyle = "#ffffff"; ctx.fillRect(ex - 2, y + 6, 4, 4); ctx.fillStyle = O; ctx.fillRect(ex - 1 + face, y + 7, 2, 2);
      ctx.fillStyle = "#ff5a7a"; ctx.fillRect(ex - 1, y + 12, 3, 4);
      ctx.fillStyle = O; ctx.fillRect(x + 5, y + 15, 4, 7); ctx.fillStyle = "#e8c070"; ctx.fillRect(x + 6, y + 15, 2, 6);
      ctx.fillStyle = O; ctx.fillRect(x + 3, y + 20, 8, 2); ctx.fillStyle = "#8a5428"; ctx.fillRect(x + 4, y + 20, 6, 1); // げた
    }
    ctx.restore();
  }

  // カラツリー: ふむと かざりが はじけて コインに なり、ふつうの カラに もどる
  function karatreeStomped(e) {
    const cx = e.x + e.w / 2;
    for (let i = 0; i < 3; i++) spawnCoinPop(cx - 12 + i * 8, e.y);
    for (const c of ["#ff4a4a", "#ffd23a", "#5ab4ff", "#ffffff", "#3ac85a"]) puff(cx, e.y + 6, 2, c);
    e.type = "kara";
    e.x = cx - 7; e.y = e.y + e.h - 14; e.w = 14; e.h = 14;
    e.vx = (e.vx > 0 ? 1 : -1) * 28;
    e.state = "walk";
  }
  // グミウィール キャタピラー: ふむと のっていた グミが とびだして、キャタピラーは こわれる
  function gumicatStomped(e) {
    const cx = e.x + e.w / 2;
    const g = spawnEnemy("gumi", cx - 8, e.y + 8);
    g.active = true; g.vy = -260; g.vx = (player.x + player.w / 2 < cx ? 1 : -1) * 40;
    g.grace = 0.6; // とびだした すぐは ポポに あたらない
    for (let i = 0; i < 4; i++) puff(cx - 12 + i * 8, e.y + e.h - 6, 2, i % 2 ? "#8a8a9a" : "#ffffff");
    Snd.play("bump");
    e.alive = false;
  }
  // キャタピラーは ポポを 見つけると ブルルン と ためてから ダッシュ!
  function gumicatAI(e, dt) {
    const p = player;
    const dx = p.x + p.w / 2 - (e.x + e.w / 2);
    if (e.state === "walk") {
      e.cool = Math.max(0, (e.cool || 0) - dt);
      const ahead = Math.sign(dx) === Math.sign(e.vx);
      if (!e.cool && ahead && Math.abs(dx) < 120 && Math.abs(p.y - e.y) < 40 && e.onGround && game.mode === "play") {
        e.state = "rev"; e.rt = 0; e.dir = Math.sign(e.vx); e.vx = 0;
      }
    } else if (e.state === "rev") {
      e.rt += dt;
      e.vx = 0;
      if (Math.random() < 0.4) puff(e.dir > 0 ? e.x : e.x + e.w, e.y + e.h - 4, 1, "#c8d0e0");
      if (e.rt > 0.55) { e.state = "dash"; e.rt = 0; e.vx = e.dir * 150; Snd.play("kick"); }
    } else if (e.state === "dash") {
      e.rt += dt;
      if (e.vx === 0 || Math.sign(e.vx) !== e.dir) e.rt = 9; // かべに ぶつかった
      if (Math.random() < 0.5) puff(e.dir > 0 ? e.x : e.x + e.w, e.y + e.h - 2, 1, "#ffffff");
      if (e.rt > 1.3) { e.state = "walk"; e.cool = 1.6; e.vx = -e.dir * 26; }
    }
  }

  function updateEnemies(dt) {
    const p = player;
    for (const e of L.enemies) {
      if (!e.alive) continue;
      if (!e.active) {
        if (e.x < L.cam + W + 24) e.active = true;
        else continue;
      }
      e.t += dt;

      if (e.state === "dead") {
        e.vy += 1200 * dt;
        e.x += e.vx * dt;
        e.y += e.vy * dt;
        if (e.y > L.rows * TILE + 32) e.alive = false;
        continue;
      }
      if (e.state === "flat") {
        if (e.t > 0.5) e.alive = false;
        continue;
      }

      if (e.type === "pata") {
        e.x += e.vx * dt;
        e.y = e.baseY + Math.sin(e.t * 3) * 22;
        if (e.x < L.cam - 64) e.alive = false;
      } else if (e.type === "jetkara" || e.type === "jetshell") {
        jungle.moveFoe(e, dt);
      } else if (e.type === "hovertoge") {
        // その場で ゆっくり 上下に ういて、すこし 左右に いったり きたり
        e.x += e.vx * dt;
        if (Math.abs(e.x - e.x0) > 28) { e.x = e.x0 + Math.sign(e.x - e.x0) * 28; e.vx = -e.vx; }
        e.y = e.baseY + Math.sin(e.t * 1.8) * 18;
        if (Math.floor(e.t * 12) % 3 === 0) L.particles.push({ x: e.x + 7 + Math.random() * 10, y: e.y + e.h + 4, vx: (Math.random() - 0.5) * 10, vy: 30, g: 0, t: 0, life: 0.25, color: "#ffb03a", size: 1 });
      } else if (e.type === "giramid" && (e.state === "hide" || e.state === "rise")) {
        // 砂の 中で まっている (てっぺんだけ 見える)。ポポが ちかづくと ズズズと 出てくる
        if (e.state === "hide" && Math.abs(p.x - e.x) < 100) { e.state = "rise"; e.t = 0; Snd.play("bump"); }
        if (e.state === "rise") {
          e.rise = Math.min(1, e.t / 0.5);
          if (Math.random() < 0.5) L.particles.push({ x: e.x + Math.random() * e.w, y: e.y + e.h - 2, vx: (Math.random() - 0.5) * 60, vy: -60 - Math.random() * 60, g: 400, t: 0, life: 0.5, color: "#f0c878", size: 2 });
          if (e.rise >= 1) { e.state = "walk"; e.t = 0; e.vx = (Math.sign(p.x - e.x) || -1) * 34; }
        }
        continue;
      } else if (e.type === "yurei") {
        // ふわふわ ポポに ちかづく。ときどき すうっと きえる (きえている 間は さわれない)
        const want = Math.sign(p.x - e.x) * 26;
        e.vx += (want - e.vx) * Math.min(1, dt * 1.5);
        e.x += e.vx * dt;
        e.baseY += Math.sign(p.y - 6 - e.baseY) * 10 * dt;
        e.y = e.baseY + Math.sin(e.t * 2.4) * 8;
      } else {
        const prevVx = e.vx;
        e.vy = Math.min(e.vy + 1400 * dt, 400);
        const res = moveBody(e, dt, { slope: L.slopes && e.onGround });
        e.onGround = res.hitBottom;
        if (L.slopes && snapSlope(e, e.onGround || e.wasG)) e.onGround = true;
        e.wasG = e.onGround;
        if (res.hitX) e.vx = -prevVx;
        // カラとトゲは崖で引き返す
        if ((e.type === "kara" || e.type === "toge" || e.type === "karatree" || e.type === "gumicat" || e.type === "saboru" || e.type === "giramid" || (L.slopes && e.type === "gumi")) && e.state === "walk" && e.onGround) { // 山の ステージでは グミも さかの 手前で ひきかえす
          const ahead = e.vx > 0 ? e.x + e.w + 1 : e.x - 1;
          const below = tileAt(Math.floor(ahead / TILE), Math.floor((e.y + e.h + 2) / TILE));
          if (!isSolid(below) && below !== T.CLOUD) e.vx = -e.vx;
        }
        if (e.y > L.rows * TILE + 32) { e.alive = false; continue; }
        if (touchesTile(e, T.LAVA, 6)) { e.alive = false; continue; }
        // サボールは ときどき ぴょんと はねる (ポポが ちかい ときは はねないので、とびこえやすい)
        if (e.type === "saboru" && e.state === "walk" && e.onGround && Math.abs(p.x - e.x) > 90) {
          e.hop -= dt;
          if (e.hop <= 0) { e.hop = 1.5 + Math.random() * 2; e.vy = -300; }
        }
        // ちょうちんおばけ / からかさおばけ は ぴょんぴょん ポポの ほうへ
        if ((e.type === "chochin" || e.type === "karakasa") && e.state === "walk") {
          if (e.onGround) {
            e.vx = 0;
            e.wait += dt;
            if (e.wait > (e.type === "karakasa" ? 1.1 : 0.7)) {
              e.wait = 0;
              const d = Math.sign(p.x - e.x) || -1;
              e.vx = d * (e.type === "karakasa" ? 55 : 70);
              e.vy = e.type === "karakasa" ? -430 : -260;
              e.face = d;
            }
          }
        }
      }

      // 動いている甲羅は他の敵を倒す
      if (e.state === "shell" && e.vx !== 0) {
        for (const o of L.enemies) {
          if (o === e || !o.alive || o.state === "dead" || !o.active) continue;
          if (overlap(e, o)) {
            e.combo++;
            killEnemy(o, Math.sign(e.vx), true);
            addScore(comboScore(e.combo) - 100);
          }
        }
        if (e.x < L.cam - 200 || e.x > L.cam + W + 200) e.alive = false;
      } else if (e.state === "walk") {
        // 歩く敵同士はぶつかったら反転
        for (const o of L.enemies) {
          if (o === e || !o.alive || o.state !== "walk" || o.type === "pata" || e.type === "pata" || o.type === "yurei" || e.type === "yurei" || o.type === "hovertoge" || e.type === "hovertoge") continue;
          if (overlap(e, o) && Math.sign(o.x - e.x) === Math.sign(e.vx)) {
            e.vx = -e.vx;
          }
        }
      }

      if (e.type === "gumicat") gumicatAI(e, dt);

      // プレイヤーとの接触
      if (e.grace > 0) { e.grace -= dt; continue; }
      if (e.type === "yurei" && yureiAlpha(e) < 0.4) continue; // きえている オバケには さわれない
      if (game.mode !== "play" || !overlap(e, p)) continue;
      if (p.star > 0 || p.ice > 0) {
        p.combo++;
        if (p.ice > 0) { Snd.play("kachin"); for (let k = 0; k < 8; k++) sparkle(e.x + Math.random() * e.w, e.y + Math.random() * e.h, k % 2 ? "#ffffff" : "#7ad8ff"); }
        killEnemy(e, Math.sign(e.x - p.x) || 1, true);
        continue;
      }
      // ホバートゲは 下から ジャンプで あたまを ぶつけると たおせる (上は トゲで いたい)
      if (e.type === "hovertoge" && p.vy < 0 && p.y > e.y + e.h * 0.45) {
        killEnemy(e, Math.sign(e.x - p.x) || 1, true);
        puff(e.x + 12, e.y + 4, 8, "#ffd23a");
        addScore(comboScore(p.combo), e.x, e.y - 8);
        p.combo++;
        p.vy = 60; p.y = e.y + e.h; // ゴツン! で すこし はねかえる
        Snd.play("bump");
        continue;
      }
      const stomping = p.vy > 40 && p.y + p.h - e.y < 10;
      if (e.type === "giramid" && e.state !== "walk") continue; // 砂の 中では さわれない
      if (stomping && e.type !== "toge" && e.type !== "hovertoge" && e.type !== "saboru") {
        p.y = e.y - p.h;
        if (hasPot(e)) { e.potOff = true; umi.potBreak(e.x + 7, e.y); }
        else if (e.type === "gumi") {
          e.state = "flat";
          e.t = 0;
        } else if (e.type === "kara") {
          if (e.state === "walk" || e.vx !== 0) {
            if (e.four && e.h > 14) { e.y += e.h - 14; e.h = 14; } // ヨツカラは 足を ひっこめる
            e.state = "shell";
            e.vx = 0;
            e.combo = 0;
          } else {
            kickShell(e);
          }
        } else if (e.type === "pata") {
          killEnemy(e, 1, true);
        } else if (e.type === "chochin") {
          e.state = "flat"; e.t = 0;
        } else if (e.type === "karakasa" || e.type === "yurei") {
          killEnemy(e, 1, true);
          puff(e.x + 7, e.y + 6, 6, "#e8e0ff");
        } else if (e.type === "jetkara") {
          jungle.stomped(e);
        } else if (e.type === "karatree") {
          karatreeStomped(e);
        } else if (e.type === "gumicat") {
          gumicatStomped(e);
        } else if (e.type === "giramid") { // くずれて 砂に もどる
          killEnemy(e, 1, true);
          for (let i = 0; i < 12; i++) L.particles.push({ x: e.x + Math.random() * e.w, y: e.y + Math.random() * e.h, vx: (Math.random() - 0.5) * 160, vy: -80 - Math.random() * 160, g: 600, t: 0, life: 0.8, color: i % 2 ? "#e8c078" : "#b88a48", size: 3 });
        }
        addScore(comboScore(p.combo), e.x, e.y - 8);
        p.combo++;
        Snd.play("stomp");
        stompBounce();
      } else if (e.state === "shell" && e.vx === 0) {
        kickShell(e);
      } else if (e.state === "shell" && e.kickGrace > 0) {
        // 蹴った直後は当たらない
      } else {
        if (!(e.bandit && e.t < 1)) hurt(false); // つぼから 出た ばかりの とうぞくグミは あたらない
      }
    }
    for (const e of L.enemies) if (e.kickGrace > 0) e.kickGrace -= dt;
    L.enemies = L.enemies.filter((e) => e.alive);
  }

  // ------------------------------------------------------------ ボス: キングメテオ (1-5)
  // 燃えながらジャンプして火の玉をまき散らす。着地すると少しのあいだ冷えて灰色になり、
  // そのときだけ踏める。3 回踏むと倒せて、奥の扉が開く。
  function startBoss() {
    const a = L.arena;
    for (let y = 2; y <= 11; y++) setTile(a.x0, y, T.HARD); // 後ろの扉を閉める
    L.bossLock = a.x0 * TILE;
    L.boss = {
      x: (a.x0 + 12) * TILE, y: 2 * TILE + 2, w: 36, h: 34, vx: 0, vy: 0,
      hp: 3, maxHp: 3, state: "enter", t: 0, facing: -1, flash: 0, spat: false, kind: a.boss,
    };
    if (a.boss === "koori") { L.boss.w = 44; L.boss.h = 40; } // こおりの よろいで ひとまわり 大きい
    Snd.stopMusic();
    Snd.playMusic("boss");
  }

  function bossFire(B) {
    const cx = B.x + B.w / 2;
    const cy = B.y + B.h / 2;
    const toP = Math.sign(player.x - B.x) || -1;
    const angry = B.hp <= 1;
    const vxs = angry ? [-120, -50, 50, 120] : [-80, 80];
    const ice = B.kind === "koori"; // アイスキング は こおりの だま
    if (B.safe > 0) return; // ふまれた すぐ あとは はかない
    for (const vx of vxs) L.fireballs.push({ x: cx - 4, y: cy - 4, w: 8, h: 8, vx, vy: -160, t: 0, ice });
    L.fireballs.push({ x: cx - 4, y: cy - 4, w: 8, h: 8, vx: toP * 140, vy: -60, t: 0, ice });
    Snd.play("laser");
  }

  function finishBoss() {
    const a = L.arena;
    a.done = true;
    L.boss = null;
    L.fireballs = [];
    for (let y = 2; y <= 11; y++) { setTile(a.x0, y, T.EMPTY); setTile(a.x1, y, T.EMPTY); }
    L.bossLock = null;
    Snd.playMusic(L.music);
  }

  function updateBoss(dt, frozen) {
    const a = L.arena;
    if (!a || a.done) return;
    const p = player;
    if (!L.boss) {
      if (!frozen && p.x > (a.x0 + 2) * TILE) startBoss();
      return;
    }
    const B = L.boss;
    B.t += dt;
    if (B.flash > 0) B.flash -= dt;

    // 火の玉
    for (const f of L.fireballs) {
      f.t += dt;
      f.vy = Math.min(f.vy + 500 * dt, 260);
      f.x += f.vx * dt;
      f.y += f.vy * dt;
      const t = tileAt(Math.floor((f.x + 4) / TILE), Math.floor((f.y + 4) / TILE));
      if (isSolid(t) || t === T.LAVA || f.y > H) {
        f.dead = true;
        puff(f.x + 4, f.y + 4, 3, "#ffb040");
      } else if (!frozen && game.mode === "play" && f.t > 0.2 && !(B.safe > 0) && overlap(f, p)) { // 出た ばかりの だまと、ふんだ すぐ あとは あたらない
        f.dead = true;
        hurt(false);
      }
    }
    L.fireballs = L.fireballs.filter((f) => !f.dead);
    if (frozen) return;

    if (B.state === "dying") {
      B.vy += 900 * dt;
      B.y += B.vy * dt;
      if (Math.floor(B.t * 20) % 3 === 0) puff(B.x + Math.random() * B.w, B.y + Math.random() * B.h, 2, ["#ff8a30", "#ffd23a", "#ffffff"][Math.floor(Math.random() * 3)]);
      if (B.y > H + 40) finishBoss();
      return;
    }

    if (B.state === "cool") {
      B.vx = 0;
      if (Math.random() < 0.15) puff(B.x + 4 + Math.random() * (B.w - 8), B.y + 2, 1, "#d8d8e0"); // 湯気
      const coolTime = [0.8, 1.0, 1.3][B.hp - 1] || 0.8;
      if (B.t > coolTime) {
        // 再点火してポポに向かってジャンプ
        B.state = "hop";
        B.t = 0;
        B.facing = p.x + p.w / 2 < B.x + B.w / 2 ? -1 : 1;
        B.vx = B.facing * (80 + (B.maxHp - B.hp) * 30 + Math.random() * 30);
        B.vy = -(400 + Math.random() * 90);
        B.spat = false;
        Snd.play("jump");
      }
    } else {
      // enter / hop
      const prevVy = B.vy;
      B.vy = Math.min(B.vy + 900 * dt, 520);
      const res = moveBody(B, dt);
      if (res.hitX) { B.vx = -B.vx; B.facing = Math.sign(B.vx) || B.facing; }
      if (B.state === "hop" && !B.spat && prevVy < 0 && B.vy >= 0) { B.spat = true; bossFire(B); }
      if (res.hitBottom) {
        if (B.state === "enter" && BOSS_TALK[B.kind]) { Snd.play("kingLand"); L.shake = 0.3; bossTalk(B.kind, B, () => Snd.play("kingRoar")); }
        B.state = "cool";
        B.t = 0;
        B.vx = 0;
        B.vy = 0;
        for (let i = 0; i < 6; i++) puff(B.x + B.w / 2, B.y + B.h, 1, "#a89a8a");
        Snd.play("bump");
      }
    }

    // ポポとの接触
    if (B.safe > 0) B.safe -= dt;
    if (game.mode !== "play" || !overlap(B, p)) return;
    if (B.safe > 0) return; // ふんだ すぐ あとは ぶつかっても へいき
    const koori = B.kind === "koori";
    // アイスキングは いつでも 上から ふめる (ジャンプ中でも OK)。上からの はんていも すこし ひろい
    const fromTop = p.vy > 0 && p.y + p.h - B.y < (koori ? 22 : 14);
    if (B.state === "cool" || (koori && fromTop && B.state !== "enter" && B.state !== "dying")) {
      const stomping = fromTop;
      if (!stomping) return; // 冷えているときは横から触れても平気
      p.y = B.y - p.h;
      stompBounce();
      B.hp--;
      B.flash = 0.6;
      B.safe = 1.0;
      for (const f of L.fireballs) if (Math.abs(f.x - p.x) < 64 && Math.abs(f.y - p.y) < 64) { f.dead = true; puff(f.x + 4, f.y + 4, 3, "#d8f0ff"); } // ちかくの だまは きえる
      Snd.play("stomp");
      for (let i = 0; i < 8; i++) sparkle(B.x + B.w / 2, B.y, "#ffd23a");
      if (B.kind === "koori") { // こおりの かけらが とびちる
        Snd.play("shatter");
        for (let i = 0; i < 14; i++) L.particles.push({ x: B.x + B.w / 2, y: B.y + B.h / 2, vx: (Math.random() - 0.5) * 260, vy: -100 - Math.random() * 200, g: 700, t: 0, life: 0.9, color: i % 2 ? "#d8f0ff" : "#7ac8ff", size: 3 });
      }
      if (B.hp <= 0) {
        B.state = "dying";
        B.t = 0;
        B.vy = -300;
        addScore(5000, B.x, B.y - 10);
        Snd.stopMusic();
        Snd.play("explode");
      } else {
        // 怒って逃げるようにジャンプ
        B.state = "hop";
        B.t = 0;
        B.spat = true;
        B.facing = p.x + p.w / 2 < B.x + B.w / 2 ? 1 : -1;
        B.vx = B.facing * 120;
        B.vy = -360;
        addScore(1000, B.x, B.y - 10);
      }
    } else if (B.state !== "dying") {
      hurt(false);
    }
  }

  function drawBoss() {
    const B = L.boss;
    if (B) {
      if (B.kind === "koori" && !(B.flash > 0 && Math.floor(game.frame / 3) % 2 === 0)) {
        const cx = Math.round(B.x + B.w / 2 - L.cam), cy = Math.round(B.y + B.h / 2);
        ctx.save();
        if (B.state === "dying") { ctx.translate(0, cy * 2); ctx.scale(1, -1); }
        drawIceKing(B, cx, cy);
        ctx.restore();
      }
      if (B.kind !== "koori" && !(B.flash > 0 && Math.floor(game.frame / 3) % 2 === 0)) {
        const hot = B.state !== "cool";
        const frames = hot ? meteorArt.hot : meteorArt.cool;
        const side = B.facing > 0 ? "r" : "l";
        const img = frames[Math.floor(B.t * 8) % 2][side];
        // 16x16 の絵を 3 倍 (48x48) で描く。芯は x 3〜39 (右向きは 9〜45)
        const dx = Math.round((B.facing > 0 ? B.x - 9 : B.x - 3) - L.cam);
        const dy = Math.round(B.y + B.h - 40);
        const coreX = dx + (B.facing > 0 ? 27 : 21);
        if (B.state === "dying") {
          ctx.save();
          ctx.translate(dx, dy + 48);
          ctx.scale(1, -1);
          ctx.drawImage(img, 0, 0, 48, 48);
          ctx.restore();
        } else {
          ctx.drawImage(img, dx, dy, 48, 48);
          ctx.drawImage(meteorArt.crown, coreX - 14, dy - 6);
        }
      }
    }
    for (const f of L.fireballs) {
      const x = Math.round(f.x - L.cam);
      const y = Math.round(f.y);
      ctx.fillStyle = A.OUTLINE;
      ctx.fillRect(x, y - 1, 8, 10);
      ctx.fillRect(x - 1, y, 10, 8);
      ctx.fillStyle = f.ice ? (Math.floor(f.t * 12) % 2 ? "#6ac8ff" : "#3a8aff") : Math.floor(f.t * 12) % 2 ? "#ff8a2a" : "#ff5a1a";
      ctx.fillRect(x, y, 8, 8);
      ctx.fillStyle = f.ice ? "#e8faff" : "#ffe85a";
      ctx.fillRect(x + 2, y + 2, 4, 4);
    }
  }

  // アイスキング: とげとげの こおりの けっしょうの ボス。白い たてながの 目。ふむたびに ひびが ふえる
  function drawIceKing(B, cx, cy) {
    const broken = B.maxHp - B.hp; // 0..2
    const R = 26, spikes = 9;
    const pts = [];
    for (let i = 0; i < spikes * 2; i++) {
      const a = -Math.PI / 2 + i * Math.PI / spikes + Math.sin(B.t * 0.8) * 0.03;
      const r = i % 2 === 0 ? R + 4 + (i % 4 === 0 ? 5 : 0) : R - 4;
      pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r * 0.92]);
    }
    const path = () => { ctx.beginPath(); pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.closePath(); };
    // 青い オーラ
    const gl = ctx.createRadialGradient(cx, cy, 8, cx, cy, R + 24);
    gl.addColorStop(0, "rgba(120,170,255,0.4)"); gl.addColorStop(1, "rgba(120,170,255,0)");
    ctx.fillStyle = gl; ctx.fillRect(cx - R - 24, cy - R - 24, (R + 24) * 2, (R + 24) * 2);
    // からだ
    ctx.strokeStyle = "#1a2e5a"; ctx.lineWidth = 3; path(); ctx.stroke();
    const body = ctx.createLinearGradient(cx - R, cy - R, cx + R, cy + R);
    body.addColorStop(0, "#f0faff"); body.addColorStop(0.5, B.state === "cool" ? "#b8e0ff" : "#a8d4ff"); body.addColorStop(1, "#5a8ad8");
    ctx.fillStyle = body; path(); ctx.fill();
    // めん (ファセット)
    for (let i = 0; i < pts.length; i += 2) {
      const [x, y] = pts[i], [x2, y2] = pts[(i + 1) % pts.length];
      ctx.fillStyle = i % 4 === 0 ? "rgba(255,255,255,0.35)" : "rgba(40,80,160,0.18)";
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x2, y2); ctx.lineTo(cx + (x2 - cx) * 0.5, cy + (y2 - cy) * 0.5); ctx.closePath(); ctx.fill();
    }
    ctx.strokeStyle = "rgba(255,255,255,0.7)"; ctx.lineWidth = 1;
    for (let i = 0; i < pts.length; i += 2) { ctx.beginPath(); ctx.moveTo(pts[i][0], pts[i][1]); ctx.lineTo(cx + (pts[i][0] - cx) * 0.5, cy + (pts[i][1] - cy) * 0.5); ctx.stroke(); }
    // 白い たてながの 目 (ときどき まばたき)
    const blink = !L.bossTalk && Math.floor(B.t * 10) % 37 === 0;
    const look = B.facing * 2;
    for (const ex of [-7, 7]) {
      ctx.fillStyle = "#1a2e5a"; ctx.beginPath(); ctx.ellipse(cx + ex + look, cy - 2, 4.5, blink ? 1.5 : 8.5, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#ffffff"; ctx.beginPath(); ctx.ellipse(cx + ex + look, cy - 2, 3, blink ? 0.6 : 7, 0, 0, Math.PI * 2); ctx.fill();
    }
    // ひび (ふまれるほど ふえる)
    ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 1.5;
    if (broken >= 1) { ctx.beginPath(); ctx.moveTo(cx - 20, cy - 16); ctx.lineTo(cx - 13, cy - 6); ctx.lineTo(cx - 18, cy + 4); ctx.lineTo(cx - 10, cy + 16); ctx.stroke(); }
    if (broken >= 2) {
      ctx.beginPath(); ctx.moveTo(cx + 22, cy - 10); ctx.lineTo(cx + 14, cy); ctx.lineTo(cx + 20, cy + 12); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(cx - 2, cy + 22); ctx.lineTo(cx + 2, cy + 12); ctx.lineTo(cx - 3, cy + 7); ctx.stroke();
    }
    const k = (Math.sin(B.t * 3) + 1) / 2;
    if (k > 0.75) { ctx.fillStyle = "#ffffff"; ctx.fillRect(cx - 14, cy - 22, 1, 7); ctx.fillRect(cx - 17, cy - 19, 7, 1); }
    // 金の 王かん (あたまの てっぺんに のっている)
    const O = "#1a2e5a", bx = cx, by = Math.round(cy - 18 + Math.sin(B.t * 2) * 0.5);
    const crown = () => { ctx.beginPath(); ctx.moveTo(bx - 12, by); ctx.lineTo(bx - 13, by - 11); ctx.lineTo(bx - 7, by - 5); ctx.lineTo(bx, by - 14); ctx.lineTo(bx + 7, by - 5); ctx.lineTo(bx + 13, by - 11); ctx.lineTo(bx + 12, by); ctx.closePath(); };
    ctx.strokeStyle = O; ctx.lineWidth = 3; crown(); ctx.stroke();
    ctx.fillStyle = "#ffd23a"; crown(); ctx.fill();
    ctx.fillStyle = "#fff2a0"; ctx.fillRect(bx - 11, by - 3, 22, 1);
    ctx.fillStyle = "#d89a20"; ctx.fillRect(bx - 12, by - 2, 24, 2);
    for (const [jx, jy, c] of [[-13, -12, "#ff4a6a"], [0, -15, "#6af0ff"], [13, -12, "#ff4a6a"]]) {
      ctx.fillStyle = O; ctx.beginPath(); ctx.arc(bx + jx, by + jy, 2.6, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = c; ctx.beginPath(); ctx.arc(bx + jx, by + jy, 1.7, 0, Math.PI * 2); ctx.fill();
    }
    ctx.fillStyle = "#4ab0ff"; ctx.fillRect(bx - 2, by - 7, 4, 3);
  }

  function drawBossHud() {
    const B = L.boss;
    if (!B || B.state === "dying") return;
    const o = { align: "center", shadow: A.OUTLINE };
    A.drawText(ctx, B.kind === "koori" ? "ICE KING" : "KING METEO", W / 2, 32, B.kind === "koori" ? "#7ad0ff" : "#ff8a5a", o);
    for (let i = 0; i < B.maxHp; i++) {
      const x = W / 2 - 22 + i * 16;
      ctx.fillStyle = A.OUTLINE;
      ctx.fillRect(x - 1, 41, 12, 8);
      ctx.fillStyle = i < B.hp ? "#ff5a3a" : "#3a1a1a";
      ctx.fillRect(x, 42, 10, 6);
    }
  }

  function kickShell(e) {
    const dir = player.x + player.w / 2 < e.x + e.w / 2 ? 1 : -1;
    e.vx = 220 * dir;
    e.kickGrace = 0.25;
    e.combo = 0;
    addScore(400, e.x, e.y - 8);
    Snd.play("kick");
  }

  function overlap(a, b) {
    return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
  }

  // ------------------------------------------------------------ アイテム
  function updateItems(dt) {
    const p = player;
    for (const it of L.items) {
      it.t += dt;
      if (it.emerge < 1) {
        it.emerge = Math.min(1, it.emerge + dt * 2);
        it.y = it.baseY + 15 * (1 - it.emerge);
        if (it.emerge >= 1) {
          it.vx = it.type === "star" ? 70 : 50;
          if (it.type === "star") it.vy = -200;
        }
        continue;
      }
      it.vy = Math.min(it.vy + (it.type === "star" ? 900 : 1200) * dt, 400);
      const prevVx = it.vx;
      const res = moveBody(it, dt);
      if (res.hitX) it.vx = -prevVx;
      if (res.hitBottom && it.type === "star") it.vy = -300;
      if (it.y > L.rows * TILE + 32 || touchesTile(it, T.LAVA, 6)) it.dead = true;
      if (game.mode === "play" && overlap(it, p)) {
        it.dead = true;
        if (it.type === "berry") {
          addScore(1000, it.x, it.y);
          p.shield = true;
          Snd.play("powerup");
        } else if (it.type === "star") {
          p.star = 10;
          addScore(1000, it.x, it.y);
          Snd.play("star");
          Snd.playMusic("star");
        }
      }
    }
    L.items = L.items.filter((it) => !it.dead);
  }

  // ------------------------------------------------------------ リフト
  function updateLifts(dt) {
    for (const lf of L.lifts) {
      lf.t += dt;
      if (lf.axis === "rocketter") { dog.moveLong(lf, dt); continue; }
      if (lf.axis === "fushi") { fushigi.move(lf); continue; }
      if (lf.axis === "kojo") { kojo.move(lf, dt); continue; }
      if (lf.axis === "biru") continue; // いちは biru.update が きめる
      if (lf.axis === "odori") { odori.move(lf, dt); continue; }
      if (lf.axis === "okujo") { okujo.move(lf, dt); continue; }
      if (lf.axis === "metro") { metro.move(lf, dt); continue; }
      if (lf.axis === "blimp") { dog.moveBlimp(lf, dt); continue; }
      if (lf.axis === "carpet") { senya.moveCarpet(lf, dt); continue; }
      const period = (lf.range * 2) / lf.speed;
      const phase = (lf.t % period) / period;
      const k = phase < 0.5 ? phase * 2 : 2 - phase * 2;
      const eased = 0.5 - Math.cos(k * Math.PI) / 2;
      const nx = lf.axis === "x" ? lf.x0 + eased * lf.range : lf.x0;
      const ny = lf.axis === "y" ? lf.y0 - eased * lf.range : lf.axis === "tide" && L.tide ? Math.min(lf.y0, L.tide.y - 5) : lf.y0;
      lf.dx = nx - lf.x;
      lf.dy = ny - lf.y;
      lf.x = nx;
      lf.y = ny;
    }
    // 乗っているプレイヤーは上下移動に追従
    const p = player;
    if (p.onLift && p.onLift.dy !== 0 && game.mode === "play") {
      p.y = p.onLift.y - p.h;
    }
  }

  // ------------------------------------------------------------ パーティクル
  function updateParticles(dt) {
    for (const pt of L.particles) {
      pt.t += dt;
      pt.vy += pt.g * dt;
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
    }
    L.particles = L.particles.filter((pt) => pt.t < pt.life);
    for (const pp of L.popups) { pp.t += dt; pp.y -= 30 * dt; }
    L.popups = L.popups.filter((pp) => pp.t < 0.9);
    for (const [k, t] of L.bumps) {
      if (t > 0.18) L.bumps.delete(k);
      else L.bumps.set(k, t + dt);
    }
  }

  // ------------------------------------------------------------ カメラ
  function clampCam(x) {
    if (L.secretZone && player) { // ひみつの いりえ は かべの むこう。おたがいに 見えない
      const cove = player.x > L.secretZone * TILE;
      const lo = cove ? (L.secretZone - 2) * TILE : 0;
      const hi = cove ? L.cols * TILE - W : (L.secretZone - 2) * TILE - W;
      return Math.max(lo, Math.min(x, hi));
    }
    return Math.max(0, Math.min(x, L.cols * TILE - W));
  }
  // たての カメラ (高い 山の ステージだけ。ふつうの ステージは いつも 0)
  function clampCamY(y) { return Math.max(0, Math.min(y, L.rows * TILE - H)); }
  function updateCameraY() {
    if (L.rows <= 14) { L.camY = 0; return; }
    let want = clampCamY(player.y + player.h / 2 - H * 0.55);
    if (L.kawa && player.x < L.kawa.falls.x * TILE) want = 0; // 滝の 上の 川では 下を 見せない
    if (L.obake && player.x > 54 * TILE) want = 0; // 6-6 の 上の 森は ふつうの 高さで 見せる
    L.camY += (want - L.camY) * 0.12;
    L.camY = clampCamY(L.camY);
  }
  function updateCamera() {
    updateCameraY();
    if (L.ride && L.ride.on) { L.cam = clampCam(L.ride.scrollX); return; }
    if (L.toge && L.toge.fly) { L.cam = clampCam(L.toge.fly.sx); return; }
    if (L.bossLock !== null) {
      // ボス戦中は画面を固定
      L.cam += (L.bossLock - L.cam) * 0.15;
      if (Math.abs(L.bossLock - L.cam) < 0.5) L.cam = L.bossLock;
      return;
    }
    let target = player.x + player.w / 2 - W * 0.42 + player.facing * 12;
    if (L.kawa && L.kawa.big && L.kawa.big.state !== "stop") target -= 72; // おおワニカーが 見える ように
    if (L.surf && L.surf.on) target = surf.camX();
    if (L.kouzan && L.kouzan.on) target = kouzan.camX();
    if (L.yogan && L.yogan.big) target = yogan.camX();
    if (L.race && L.race.car) target = race.camX();
    if (L.kojo && L.kojo.drive) target = kojo.camX();
    // 前方向はすぐ追従、戻りはゆっくり
    const want = clampCam(target);
    L.cam += (want - L.cam) * (want > L.cam ? 0.2 : 0.06);
    L.cam = clampCam(L.cam);
  }

  // ------------------------------------------------------------ ゴール
  function startGoal() {
    if (game.mode !== "play") return;
    game.mode = "goal";
    game.modeTime = 0;
    const p = player;
    if (L.gateBoss) { // せきしょの 門を くぐって そのまま 歩いていく (はたは ない)
      addScore(1000, p.x, p.y - 8);
      p.vx = 0; p.star = 0; p.facing = 1;
      game.goalPhase = "walk";
      Snd.stopMusic();
      Snd.play("clear");
      return;
    }
    const top = p.y;
    const pts = top < 3 * TILE ? 5000 : top < 5 * TILE ? 2000 : top < 7 * TILE ? 800 : top < 9 * TILE ? 400 : 100;
    addScore(pts, L.goalX * TILE + 12, top);
    p.x = L.goalX * TILE + 8 - p.w - 1;
    p.vx = 0;
    p.vy = 0;
    p.star = 0;
    p.facing = 1;
    if (p.crouch) { p.y += p.h - PLAYER_H; p.h = PLAYER_H; p.crouch = false; }
    game.goalPhase = "slide";
    Snd.stopMusic();
    Snd.play("flag");
  }

  function clearedW4(k) { // ワールド 4 で クリアした いちばん 先
    if (k === 0 && !townVisited) return;
    try { if ((Number(localStorage.getItem("popo2.w4done")) || 0) < k + 1) localStorage.setItem("popo2.w4done", String(k + 1)); } catch (e) { /* storage unavailable */ }
  }

  function updateGoal(dt) {
    const p = player;
    const baseY = (L.goalRows - 3) * TILE;
    if (game.goalPhase === "mission") { // バケに ランタンを わたした → MISSION CLEAR!
      p.vx = 0;
      p.vy = Math.min(p.vy + PHYS.gravityFall * dt, PHYS.maxFall);
      p.onGround = moveBody(p, dt).hitBottom;
      if (L.bake) updateBake(dt);
      if (L.bake.pay <= 0 && game.modeTime > 3.2) {
        game.goalPhase = "tally";
        game.modeTime = 0;
      }
    } else if (game.goalPhase === "slide") {
      p.y = Math.min(p.y + 150 * dt, baseY - p.h);
      L.flagY = Math.min(L.flagY + 150 * dt, baseY - 14);
      if (p.y >= baseY - p.h && L.flagY >= baseY - 14) {
        game.goalPhase = "hop";
        p.x += p.w + 2;
        p.facing = -1;
        game.modeTime = 0;
      }
    } else if (game.goalPhase === "hop") {
      if (game.modeTime > 0.35) {
        game.goalPhase = "walk";
        p.facing = 1;
        p.vy = -150;
        Snd.play("clear");
      }
    } else if (game.goalPhase === "walk") {
      p.vx = 70;
      p.vy = Math.min(p.vy + PHYS.gravityFall * dt, PHYS.maxFall);
      const res = moveBody(p, dt);
      p.onGround = res.hitBottom;
      p.animT += dt * 1.6;
      const door = (L.goalX + 7) * TILE;
      // とびらに ついたら (とびらが ステージの はしより 先でも、はしに ついたら) つぎへ
      if (p.x + p.w / 2 >= door || p.x + p.w >= L.cols * TILE - 2 || game.modeTime > 8) {
        p.hidden = true;
        game.goalPhase = "tally";
        game.modeTime = 0;
      }
    } else if (game.goalPhase === "tally") {
      if (L.timeLeft > 0) {
        const n = Math.min(L.timeLeft, 3);
        L.timeLeft -= n;
        game.score += n * 50;
        if (game.frame % 3 === 0) Snd.play("tick");
        game.modeTime = 0;
      } else if (game.modeTime > 1.6) {
        saveHi();
        if (L.last) {
          game.mode = "ending";
          game.modeTime = 0;
          Snd.playMusic("title");
        } else if (L.gateBoss) {
          // せきしょの ボスを たおした → ゆきやまへの 道が ひらく
          game.checkpoint = null;
          const first = !gateBeaten;
          gateBeaten = true;
          try { localStorage.setItem("popo2.w2gate", "1"); } catch (e) { /* storage unavailable */ }
          openBeach(beachMap.GATE, undefined, false, false, first ? true : "pass"); // せきしょを とおって ゆきやまへ
        } else if (L.secret && L.world === 2) {
          // ひみつの うみの そこ から もどる
          game.checkpoint = null;
          openBeach(beachMap.SECRET);
        } else if (L.secretExit && L.world === 4) {
          // 4-4 の ひみつの はた: アラビアンな お城への 道が ひらく
          game.checkpoint = null;
          const k = w4Local(game.levelIndex);
          clearedW4(k);
          openDesert(k, k + 1, false, true);
        } else if (L.secretExit) {
          // ひみつの はたで ゴール: 2-2 クリア + ひみつの ステージへの 道が ひらく
          game.checkpoint = null;
          if (!w2Cleared) { w2Cleared = true; try { localStorage.setItem("popo2.w2clear", "1"); } catch (e) { /* storage unavailable */ } }
          const k = w2Local(game.levelIndex);
          openBeach(k, k + 1, false, true);
        } else if (L.world === 2) {
          game.checkpoint = null;
          const k = w2Local(game.levelIndex);
          if (k === 1 && !w2Cleared) {
            w2Cleared = true;
            try { localStorage.setItem("popo2.w2clear", "1"); } catch (e) { /* storage unavailable */ }
          }
          openBeach(k, k + 1);
          if (game.levelIndex === Levels.byName("2-3") && !surfDone) {
            surfDone = true;
            try { localStorage.setItem("popo2.surf", "1"); } catch (e) { /* storage unavailable */ }
          }
          if (game.levelIndex === Levels.byName("2-6") && !magmaDone) { // ふねで マグマへ
            magmaDone = true;
            try { localStorage.setItem("popo2.magma", "1"); } catch (e) { /* storage unavailable */ }
            beachMap.sailSouth();
          }
          if (game.levelIndex === Levels.byName("2-4") && !senkanDone) { // 海の 道が ひらいて、ジャングルへの ふねが 出る
            senkanDone = true;
            try { localStorage.setItem("popo2.senkan", "1"); } catch (e) { /* storage unavailable */ }
            beachMap.walkEast();
          }
        } else if (L.world === 3) {
          game.checkpoint = null;
          const k = w3Local(game.levelIndex);
          if (game.levelIndex === OBAKE && !obakeCleared) {
            obakeCleared = true;
            try { localStorage.setItem("popo2.obakeclear", "1"); } catch (e) { /* storage unavailable */ }
          }
          if (k === Levels.WORLD3.length - 1 && !w3Cleared) { // アイスキングを たおした → さばくへの 道
            w3Cleared = true;
            try { localStorage.setItem("popo2.w3clear", "1"); } catch (e) { /* storage unavailable */ }
          }
          openSnow(k, k + 1);
        } else if (L.world === 4) {
          game.checkpoint = null;
          const k = w4Local(game.levelIndex);
          if (k === 0 && !w41Cleared) { // 4-1 を クリア → ポポすなまちへの 道
            w41Cleared = true;
            try { localStorage.setItem("popo2.w41", "1"); } catch (e) { /* storage unavailable */ }
          }
          clearedW4(k);
          // 4-2 への 道は、まちに 行って 出てきた ときに ひらく
          if (k === 0 && !townVisited) openDesert(k);
          else if (L.gira) startGiraEnd(k);
          else openDesert(k, k + 1);
        } else if (L.world >= 5) {
          game.checkpoint = null;
          const k = worldLocal(L.world, game.levelIndex);
          maps2[L.world].clear(k);
          if (L.obake) startObakeEnd(k);
          else {
            openWorld(L.world, k);
            maps2[L.world].advance(); // つぎの 点へ あるいていく
          }
        } else if (L.secret) {
          // ひみつの池から もどる: 池の そばの 1-3 に
          game.checkpoint = null;
          worldMap.pondCleared();
          openMap(2);
        } else {
          game.checkpoint = null;
          openMap(game.levelIndex, game.levelIndex + 1);
        }
      }
    }
    updateCamera();
  }

  // ------------------------------------------------------------ 画面遷移
  function startIntro() {
    game.mode = "intro";
    game.modeTime = 0;
    Snd.stopMusic();
    loadLevel(game.levelIndex, true);
  }

  function newGame() {
    game.lives = 3;
    game.score = 0;
    game.coins = 0;
    game.levelIndex = 0;
    game.checkpoint = null;
    // はじめては ポポむらから。つづきは いちばん先までひらいた点から
    openMap(worldMap.unlocked > 0 ? worldMap.unlocked : -1);
  }

  function update(dt) {
    game.frame++;
    game.modeTime += dt;
    Input.update();
    const tap = tapped;
    tapped = false;

    if (Input.pressed("start") && (game.mode === "play")) {
      game.paused = !game.paused;
      Snd.play("pause");
      if (game.paused) Snd.stopMusic();
      else if (L.gira && !["wait", "done", "defeat"].includes(L.gira.state)) Snd.playMusic("gira");
      else if (L.metal && L.metal.ship) { /* かいしゅうきが 来ている 間は しずか */ }
      else if (L.metal && !["wait", "done", "defeat"].includes(L.metal.state)) Snd.playMusic("metal");
      else if (L.ride && L.ride.bossOn) Snd.playMusic("boss");
      else if (L.toge && toge.song()) Snd.playMusic(toge.song());
      else if ((L.boss && L.boss.state !== "dying") || (L.king && L.king.state !== "wait" && L.king.state !== "defeat")) Snd.playMusic("boss");
      else Snd.playMusic(player.star > 0 ? "star" : L.music);
    }
    if (game.paused) return;
    if (MAP_WORLD[game.mode] && game.modeTime > 0.6 && beachMap.isOpen && Input.pressed("run")) { openTravel(); return; } // B: せかいの ちず

    switch (game.mode) {
      case "title":
        if (Snd.music !== "title" && game.modeTime > 0.1) Snd.playMusic("title");
        if (game.modeTime > 0.3 && (tap || Input.pressed("jump") || Input.pressed("start"))) {
          Snd.unlock();
          Snd.play("select");
          startPrologue();
        }
        break;
      case "prologue":
        updatePrologue(dt, tap);
        break;
      case "movieOnly": // ムービーだけ みる ページ (index.html?movie=biruEnd)
        if (game.modeTime > 0.4 && (tap || Input.pressed("jump") || Input.pressed("start"))) {
          Snd.unlock(); game.movieNext = () => { game.mode = "movieOnly"; game.modeTime = 0; };
          game.mode = "movie"; game.modeTime = 0; movie.play(game.movieOnly);
        }
        break;
      case "movie":
        if (movie.update(dt, tap)) { const f = game.movieNext; game.movieNext = null; if (f) f(); else startIntro(); }
        break;
      case "intro":
        if (game.modeTime > 2.2 || (game.modeTime > 0.5 && Input.pressed("start"))) {
          game.mode = "play";
          game.modeTime = 0;
          Snd.playMusic(L.music);
        }
        break;
      case "play":
        if (L.sun && L.sun.state === "cut") { // マジロボの まほうの あいだは ポポは とまって 見ている
          const ih = Input.held, ip = Input.pressed;
          Input.held = Input.pressed = () => false;
          updatePlayer(dt);
          Input.held = ih; Input.pressed = ip;
          updateSun(dt);
          updateParticles(dt);
          updateCamera();
          break;
        }
        if (L.senya && senya.modal(dt, tap)) { updateParticles(dt); break; }
        // ぼうけんしゃの ポポ: となりで A を おすと お話を きける (お話の あいだは とまる)
        if (L.bossTalk) { updateBossTalk(dt, tap); break; }
        if (L.talk) {
          if (Input.pressed("jump") || Input.pressed("start") || tap) { L.talk = null; Snd.play("select"); }
          updateParticles(dt);
          break;
        }
        if (Input.pressed("jump") && player.onGround && !Input.held("left") && !Input.held("right")) { // とまって A = お話 (あるきながら A は ジャンプ)
          const tp = nearTip();
          if (tp) {
            L.talk = tp; player.vx = 0; Snd.play("select");
            // ぼうけんしゃと かさならない ように となりに ならぶ
            const nx = tp.x * TILE + 8, side = player.x + player.w / 2 < nx ? -1 : 1;
            const tx = nx + side * 20 - player.w / 2;
            if (!overlapsSolid(tx, player.y, player.w, player.h)) { player.x = tx; player.facing = -side; }
            break;
          }
        }
        if (L.tide) updateTide(dt);
        if (L.yogan) yogan.before(dt);
        if (L.fushi) fushigi.before(dt);
        updateLifts(dt);
        updatePlayer(dt);
        if (game.mode === "play") {
          updateNises(dt);
          updatePochi(dt);
          if (!(L.senya && L.senya.sleepT > 0)) updateEnemies(dt); // せいれいの ねがいで てきが ねむっている
          updateBoss(dt);
          if (L.senya) senya.update(dt);
          if (L.world >= 5) sora.update(dt);
          if (L.world === 6) jungle.update(dt);
          if (L.kawa) kawa.update(dt);
          if (L.zudons.length) iseki.update(dt);
          if (L.train) train.update(dt);
          if (L.funka) funka.update(dt);
          if (L.senkan) senkan.update(dt);
          if (L.surf) surf.update(dt);
          if (L.kouzan) kouzan.update(dt);
          if (L.yogan) yogan.update(dt);
          if (L.sakasa) sakasa.update(dt);
          if (L.toge) toge.update(dt);
          if (L.race) race.update(dt);
          if (L.metro) metro.update(dt);
          if (L.okujo) okujo.update(dt);
          if (L.odori) odori.update(dt);
          if (L.kojo) kojo.update(dt);
          if (L.biru) biru.update(dt);
          if (L.kasei) kasei.update(dt);
          if (L.sensui) sensui.update(dt);
          if (L.onsen) onsen.update(dt);
          if (L.kichi) kichi.update(dt);
          if (L.obake) obake.update(dt);
          if (L.sun) updateSun(dt);
          if (L.ride) updateRide(dt);
          if (L.dog) dog.update(dt);
          if (L.yusou) yusou.update(dt);
          if (L.king) updateKing(dt);
          if (L.gira) gira.update(dt);
          if (L.metal) metal.update(dt);
          if (L.dokuro) updateDokuro(dt);
          if (L.jellies.length) updateJellies(dt);
          if (L.awas.length) updateAwas(dt);
          if (L.icicles.length) updateIcicles(dt);
          if (L.ukis.length) updateUkis(dt);
          if (L.fishes.length) updateFishes(dt);
          updateItems(dt);
          if (L.bake) updateBake(dt);
          if (L.wind) updateWind(dt);
          updateTimer(dt);
        }
        updateParticles(dt);
        updateCamera();
        break;
      case "pipe": // ドカンに しずんでいく
        if (game.pipe.side) player.x += 30 * dt; else player.y += 34 * dt;
        if (L.tide) updateTide(dt);
        updateLifts(dt);
        updateParticles(dt);
        if ((game.pipe.side || game.pipe.inner) && game.modeTime > 1.0) { // ひみつの いりえの ドカンから 出てくる
          const o = L.secretOut;
          game.pipe = { x: o.x * TILE, y: o.y * TILE };
          player.x = o.x * TILE + 16 - player.w / 2;
          player.y = o.y * TILE + 4;
          player.facing = 1;
          game.mode = "pipeout";
          game.modeTime = 0;
          L.cam = clampCam(player.x - W * 0.3);
          Snd.play("pipe");
        } else if (!game.pipe.side && game.modeTime > 1.1) {
          game.levelIndex = Levels.byName(game.pipe.to);
          game.checkpoint = null;
          game.pipe = null;
          startIntro();
        }
        break;
      case "pipeout": // ドカンから 出てくる
        player.y -= 34 * dt;
        if (L.tide) updateTide(dt);
        updateParticles(dt);
        if (player.y <= game.pipe.y - player.h) {
          player.y = game.pipe.y - player.h;
          game.mode = "play";
          game.pipe = null;
          Snd.playMusic(L.music);
        }
        break;
      case "dying":
        if (L.boss) updateBoss(dt, true);
        if (game.modeTime > 0.5) {
          player.vy += 1300 * dt;
          player.y += player.vy * dt;
        }
        updateParticles(dt);
        if (game.modeTime > 3) {
          game.lives--;
          saveHi();
          if (game.lives < 0) {
            game.mode = "gameover";
            game.modeTime = 0;
            Snd.play("gameover");
          } else {
            startIntro();
          }
        }
        break;
      case "goal":
        updateLifts(dt);
        updateNises(dt);
        updateEnemies(dt);
        if (L.sun) updateSun(dt);
        updateParticles(dt);
        updateGoal(dt);
        break;
      case "gameover":
        if (game.modeTime > 1.5 && (tap || Input.pressed("jump") || Input.pressed("start"))) {
          // コンティニュー: 同じステージの最初から
          game.lives = 3;
          game.score = 0;
          game.coins = 0;
          game.checkpoint = null;
          if (L.secret && L.world === 2) openBeach(beachMap.SECRET);
          else if (L.gateBoss) openBeach(beachMap.GATE);
          else if (w2Local(game.levelIndex) >= 0) openBeach(w2Local(game.levelIndex));
          else if (w3Local(game.levelIndex) >= 0) openSnow(w3Local(game.levelIndex));
          else if (w4Local(game.levelIndex) >= 0) openDesert(w4Local(game.levelIndex));
          else if (L.world >= 5) openWorld(L.world, worldLocal(L.world, game.levelIndex));
          else openMap(game.levelIndex === Levels.SECRET_POND ? 2 : game.levelIndex);
        }
        break;
      case "travel": {
        const r = travel.update(dt, tap);
        if (r === "done") travelThen();
        else if (r === "back" || (r && r === MAP_WORLD[travelBack])) { game.mode = travelBack; game.modeTime = 0; } // もとの マップへ
        else if (r) enterWorld(r);
        break;
      }
      case "map": {
        const pick = worldMap.update(dt, tap);
        if (pick === -3) { // 池に とびこんだ → ひみつの池
          game.levelIndex = Levels.SECRET_POND;
          game.checkpoint = null;
          startIntro();
        } else if (pick === -5) {
          game.mode = "harbor";
          game.modeTime = 0;
          harbor.open();
        } else if (pick === -2) {
          game.mode = "village";
          game.modeTime = 0;
          village.open();
        } else if (pick >= 0) {
          game.levelIndex = pick;
          game.checkpoint = null;
          startIntro();
        }
        break;
      }
      case "beach": {
        const pick = beachMap.update(dt, tap);
        if (pick === -2) travelTo(2, 1, () => openMap(Levels.count, undefined, true)); // ふねで はらっぱの みなとへ
        else if (pick === -8) travelTo(2, 6, () => openWorld(6, -1, true)); // ひがしの はまから ふねで ジャングルへ
        else if (pick === -9) travelTo(2, 5, () => openWorld(5, maps2[5].LAST)); // にじを のぼって そらじまへ
        else if (pick === -11) openWorld(9, -1, true); // まん中の キングメテオワールドへ
        else if (pick === -10) travelTo(2, 7, () => openWorld(7, -1, true)); // 2-6 の しまから ふねで マグマへ
        else if (pick === -4) travelTo(2, 3, () => openSnow(-1, undefined, true)); // せきしょの 先の 道を とおって ゆきやまへ
        else if (pick === -5) openSekisho(false); // せきしょの 中へ
        else if (pick >= 0) {
          game.levelIndex = pick;
          game.checkpoint = null;
          startIntro();
        }
        break;
      }
      case "snow": {
        const pick = snowMap.update(dt, tap);
        if (pick === -2) travelTo(3, 2, () => openBeach(beachMap.GATE)); // 道を もどって せきしょへ
        else if (pick === -4) travelTo(3, 4, () => openDesert(-1, undefined, true)); // 道を とおって さばくへ
        else if (pick === -6) openYukimura(); // ポポゆきむらへ
        else if (pick >= 0) {
          game.bakeCarry = false;
          game.levelIndex = pick;
          game.checkpoint = null;
          startIntro();
        }
        break;
      }
      case "desert": {
        const pick = desertMap.update(dt, tap);
        if (pick === -2) travelTo(4, 3, () => openSnow(Levels.WORLD3.length - 1)); // 道を もどって ゆきやまへ
        else if (pick === -4) travelTo(4, 5, () => openWorld(5, -1, true)); // 水ばしらに のって そらじまへ
        else if (pick === -6) openSunamachi(); // ポポすなまちへ
        else if (pick === -7) openShiro(); // アラビアンな お城へ
        else if (pick >= 0) {
          game.levelIndex = pick;
          game.checkpoint = null;
          if (movie.has(Levels.build(pick).name)) startMovie(); else startIntro();
        }
        break;
      }
      case "world5": case "world6": case "world7": case "world8": case "world9": {
        const w = Number(game.mode.slice(5)), pick = maps2[w].update(dt, tap);
        if (pick === -2) { // まえの ワールドへ
          if (w === 5) travelTo(5, 4, () => openDesert(Levels.WORLD4.length - 1));
          else if (w === 6) travelTo(6, 2, () => openBeach(beachMap.EAST, undefined, "sea"));
          else if (w === 7) travelTo(7, 2, () => openBeach(beachMap.LAST)); // ふねで ふしぎな しまへ
          else if (w === 9) openBeach(beachMap.LAST); // ポポ諸島へ もどる
          else openWorld(w - 1, maps2[w - 1].LAST);
        } else if (pick === -4) { // つぎの ワールドへ
          if (w === 5) travelTo(5, 2, () => openBeach(beachMap.EAST_FROM, undefined, "sky")); // にじを すべって ポポ諸島へ
          else if (w === 6) travelTo(6, 2, () => openBeach(beachMap.EAST, undefined, "sea-south")); // ふねで ポポ諸島に もどる
          else openWorld(w + 1, -1, true);
        }
        else if (pick === -6) { if (w === 6) openMorimura(); else openKumomura(); } // 村へ
        else if (pick >= 0) {
          game.levelIndex = pick;
          game.checkpoint = null;
          if (movie.has(Levels.build(pick).name)) startMovie(); else startIntro();
        }
        break;
      }
      case "kumo":
        if (kumomura.update(dt, tap)) openWorld(5, "town");
        break;
      case "mori":
        if (morimura.update(dt, tap)) openWorld(6, "town");
        break;
      case "yuki":
        if (yukimura.update(dt, tap)) openSnow(snowMap.TOWN);
        break;
      case "suna":
        if (sunamachi.update(dt, tap)) {
          // まちを 出ると 4-2 への 道が ひらく
          if (!townVisited) { townVisited = true; try { localStorage.setItem("popo2.w4town", "1"); } catch (e) { /* storage unavailable */ } }
          openDesert(desertMap.TOWN, 1);
        }
        break;
      case "shiro":
        if (shiro.update(dt, tap)) openDesert(desertMap.SECRET);
        break;
      case "sekisho": {
        const r = sekisho.update(dt, tap);
        if (r === "left") openBeach(beachMap.GATE);
        else if (r === "right") travelTo(2, 3, () => openSnow(-1, undefined, true)); // せきしょを ぬけて ゆきやまへ
        break;
      }
      case "harbor":
        const hr = harbor.update(dt, tap);
        if (hr === "sail") travelTo(1, 2, () => openBeach(-1, undefined, true)); // 船長の ふねで ポポ諸島へ
        else if (hr === true) openMap(Levels.count); // みなとの 点に もどる
        break;
      case "village":
      {
        const r = village.update(dt, tap);
        if (r === true) openMap(-1);
        else if (r && r.book) startPrologue(r.book, true); // 本だなの 紙芝居
      }
        break;
      case "ending":
        updateParticles(dt);
        if (game.frame % 20 === 0) fireworks();
        if (game.modeTime > 3 && (tap || Input.pressed("jump") || Input.pressed("start"))) {
          // つづきは ワールド 2 ポポ諸島へ (ふねで つく)
          game.checkpoint = null;
          travelTo(1, 2, () => openBeach(-1, undefined, true));
        }
        break;
    }
  }

  function fireworks() {
    const x = L.cam + 40 + Math.random() * (W - 80);
    const y = 30 + Math.random() * 70;
    const col = ["#ff69b4", "#ffd23a", "#6af0ff", "#9aff6a", "#c890ff"][Math.floor(Math.random() * 5)];
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      L.particles.push({ x, y, vx: Math.cos(a) * 80, vy: Math.sin(a) * 80, g: 60, life: 0.9, t: 0, color: col, size: 2 });
    }
    Snd.play("tick");
  }

  function updateTimer(dt) {
    L.timeAcc += dt;
    while (L.timeAcc >= 0.4) {
      L.timeAcc -= 0.4;
      L.timeLeft--;
      if (L.timeLeft === 100 && !L.hurried) {
        L.hurried = true;
        Snd.play("hurry");
      }
      if (L.timeLeft <= 0) {
        L.timeLeft = 0;
        die();
        return;
      }
    }
  }

  // ============================================================ 描画
  function drawBackground() {
    if (L.blizzard) { drawNightSky(); return; }
    const bg = backgrounds[L.theme];
    const bandH = Math.ceil(H / bg.bands.length);
    bg.bands.forEach((c, i) => {
      ctx.fillStyle = c;
      ctx.fillRect(0, i * bandH, W, bandH);
    });
    const pY = L.rows > 14 && !L.kawa && !L.iseki ? Math.round((L.rows * TILE - H - L.camY) * 0.15) : 0; // 高い ところでは 山が 下に 見える
    const bgCam = L.cam + (L.train ? L.train.dist : 0); // 電車の 上では けしきが とんでいく
    for (const layer of bg.layers) {
      const off = Math.floor(bgCam * layer.par) % layer.c.width;
      for (let x = -off; x < W; x += layer.c.width) ctx.drawImage(layer.c, x, layer.y + pY);
    }
    if (L.cave) {
      // ほらあなの 中だけ ほらあなの 背景に する (入り口と 出口は ぼかす)
      const x0 = L.cave[0] * TILE - L.cam, x1 = L.cave[1] * TILE - L.cam;
      if (x1 > 0 && x0 < W) {
        const cb = backgrounds.cave;
        ctx.save();
        ctx.beginPath(); ctx.rect(x0, 0, x1 - x0, H); ctx.clip();
        const bh = Math.ceil(H / cb.bands.length);
        cb.bands.forEach((c, i) => { ctx.fillStyle = c; ctx.fillRect(0, i * bh, W, bh); });
        for (const layer of cb.layers) {
          const off = Math.floor(L.cam * layer.par) % layer.c.width;
          for (let x = -off; x < W; x += layer.c.width) ctx.drawImage(layer.c, x, layer.y);
        }
        ctx.restore();
        for (const [ex, dir] of [[x0, -1], [x1, 1]]) {
          const g = ctx.createLinearGradient(ex, 0, ex + dir * 24, 0);
          g.addColorStop(0, "rgba(20,12,40,0.6)");
          g.addColorStop(1, "rgba(20,12,40,0)");
          ctx.fillStyle = g;
          ctx.fillRect(Math.min(ex, ex + dir * 24), 0, 24, H);
        }
      }
    }
    if (L.forest) drawForestBack();
    if (L.theme === "castle") {
      const glow = ctx.createLinearGradient(0, H - 60, 0, H);
      glow.addColorStop(0, "rgba(255,90,20,0)");
      glow.addColorStop(1, "rgba(255,90,20,0.35)");
      ctx.fillStyle = glow;
      ctx.fillRect(0, H - 60, W, 60);
    }
  }

  function drawTiles() {
    const tsMain = tilesets[L.theme];
    const tsCave = L.cave ? tilesets.cave : null;
    let ts = tsMain;
    const cam = Math.floor(L.cam);
    const c0 = Math.floor(cam / TILE);
    const c1 = Math.min(L.cols - 1, c0 + Math.ceil(W / TILE) + 1);
    const anim = Math.floor(game.frame / 10);
    for (let cy = 0; cy < L.rows; cy++) {
      for (let cx = c0; cx <= c1; cx++) {
        const t = L.tiles[cy * L.cols + cx];
        if (t === T.EMPTY) continue;
        ts = tsCave && cx >= L.cave[0] && cx < L.cave[1] ? tsCave : tsMain;
        let x = cx * TILE - cam;
        let y = cy * TILE;
        const bt = L.bumps.get(cy * L.cols + cx);
        if (bt !== undefined) y -= Math.round(Math.sin((bt / 0.18) * Math.PI) * 5);
        let img = null;
        switch (t) {
          case T.GROUND: {
            const above = cy > 0 ? L.tiles[(cy - 1) * L.cols + cx] : T.GROUND;
            img = above !== T.GROUND && above !== T.LAVA && !(above >= T.SLOPE_U && above <= T.SLOPE_D2L) ? ts.groundTop : ts.ground;
            break;
          }
          case T.BRICK: case T.MULTI: img = ts.brick; break;
          case T.QCOIN: case T.QPOWER: case T.QSTAR: img = ts.q[[0, 0, 1, 2][anim % 4] % 3]; break;
          case T.USED: img = ts.used; break;
          case T.HARD: img = ts.hard; break;
          case T.SLOPE_U: img = ts.slopeU; break;
          case T.SLOPE_D: img = ts.slopeD; break;
          case T.SLOPE_U2L: img = ts.steep.U2L; break;
          case T.SLOPE_U2H: img = ts.steep.U2H; break;
          case T.SLOPE_D2L: img = ts.steep.D2L; break;
          case T.SLOPE_D2H: img = ts.steep.D2H; break;
          case T.PIPE_TL: img = ts.pipe.TL; break;
          case T.PIPE_TR: img = ts.pipe.TR; break;
          case T.PIPE_L: img = ts.pipe.L; break;
          case T.PIPE_R: img = ts.pipe.R; break;
          case T.CLOUD: img = ts.cloud; break;
          case T.SPIKE: img = ts.spike; break;
          case T.LAVA: {
            const above = cy > 0 ? L.tiles[(cy - 1) * L.cols + cx] : T.LAVA;
            img = (above !== T.LAVA ? ts.lavaTop : ts.lava)[anim % 4];
            break;
          }
          case T.COIN: img = ts.coin[anim % 4]; break;
          case T.QSAND: drawQuicksand(x, y, cx, cy); break;
          case T.YUKA: case T.YUKA_OFF: case T.KABE: case T.KABE_OFF: drawPblock(t, x, y, cx, cy); break;
          case T.ICE: img = ts.ice; break;
        }
        if (img) ctx.drawImage(img, x, y);
      }
    }
  }

  // せつめいの かんばん: 木の板に 日本語で 2 行
  // ポポの となりに いる ぼうけんしゃ (いなければ null)
  function nearTip() {
    const cx = player.x + player.w / 2;
    if (L.sakasa && L.sakasa.flip) return null; // さかさまの ときは とどかない
    for (const tp of L.tips) if (Math.abs(tp.x * TILE + 8 - cx) < 22 && player.y + player.h > (tp.gy || 0) - 40) return tp;
    return null;
  }

  // せつめいは ぼうけんしゃの ポポが ふきだしで おしえてくれる (いろは ばしょごとに ちがう)
  const TIP_POPOS = [
    { 0: "#8ad0ff", 2: "#3a7ac8" }, { 0: "#ffd06a", 2: "#c8901a" }, { 0: "#9ae07a", 2: "#3a9a3a" },
    { 0: "#c8a0ff", 2: "#7a4ac8" }, { 0: "#ffa860", 2: "#c8602a" }, { 0: "#6ae0d0", 2: "#2a9a8a" }, // ピンクは つかわない (ポポと まちがえる)
  ];
  function drawTip(tp, cam, bubble) {
    ctx.font = PRO_FONT;
    const name = tp.bath ? "おんせんの ポポ" : "ぼうけんしゃの ポポ";
    const lines = [name, ...tp.lines];
    const tw = Math.max(...lines.map((l) => ctx.measureText(l).width));
    const w = Math.ceil(tw) + 12, h = lines.length * 13 + 6;
    if (tp.gy === undefined) { // 足もと: かんばんの 下で いちばん 上の 地面
      let y = tp.y + 1;
      while (y < L.rows - 1 && !isSolid(tileAt(tp.x, y))) y++;
      tp.gy = y * TILE;
    }
    const gy = tp.gy;
    const px = Math.round(tp.x * TILE - cam + 8); // ポポの まんなか
    if (px + w < -20 || px - w > W + 20) return;
    const k = tp.x % TIP_POPOS.length;
    const flip = player.x + player.w / 2 < tp.x * TILE + 8;
    const bob = Math.floor(game.frame / 30) % 2;
    if (!bubble && tp.bath) return; // おんせんの ポポは js/onsen.js が かく
    if (!bubble) { ctx.drawImage(A.popoFrame("idle", "tip" + k, TIP_POPOS[k], flip), px - 16, gy - 32 + bob, 32, 32); return; }
    if (bubble === "dots") { // とおい ときは 小さな「…」
      const bx = px - 8, by = gy - 46;
      ctx.fillStyle = A.OUTLINE; ctx.fillRect(bx - 1, by - 1, 18, 10);
      ctx.fillStyle = "#ffffff"; ctx.fillRect(bx, by, 16, 8);
      ctx.fillStyle = A.OUTLINE; ctx.fillRect(px - 1, by + 8, 2, 3);
      for (let d = 0; d < 3; d++) { ctx.fillStyle = Math.floor(game.frame / 15) % 3 === d ? "#e8501a" : "#2a2030"; ctx.fillRect(bx + 3 + d * 4, by + 3, 2, 2); }
      return;
    }
    if (bubble === "a") { // となりに いる: 「A で おはなし」
      ctx.font = PRO_FONT;
      const label = "A: おはなし", lw = Math.ceil(ctx.measureText(label).width) + 10;
      const bx = Math.round(px - lw / 2), by = gy - 52 + (Math.floor(game.frame / 20) % 2);
      ctx.fillStyle = A.OUTLINE; ctx.fillRect(bx - 1, by - 1, lw + 2, 16);
      ctx.fillStyle = "#fff6c8"; ctx.fillRect(bx, by, lw, 14);
      ctx.fillStyle = A.OUTLINE; ctx.fillRect(px - 2, by + 14, 4, 4);
      ctx.textBaseline = "top"; ctx.textAlign = "left"; ctx.fillStyle = "#c03020";
      ctx.fillText(label, bx + 5, by + 1);
      return;
    }
    // ふきだし (ブロックより 手前に かく)
    const x = Math.round(Math.max(2, Math.min(W - w - 2, px - w / 2))), y = gy - 38 - h;
    ctx.fillStyle = A.OUTLINE; ctx.fillRect(x - 1, y - 1, w + 2, h + 2);
    ctx.fillStyle = "#ffffff"; ctx.fillRect(x, y, w, h);
    ctx.fillStyle = A.OUTLINE; ctx.fillRect(px - 3, y + h, 6, 4);
    ctx.fillStyle = "#ffffff"; ctx.fillRect(px - 2, y + h - 1, 4, 4);
    ctx.textBaseline = "top"; ctx.textAlign = "left";
    lines.forEach((l, i) => {
      ctx.fillStyle = i === 0 ? TIP_POPOS[k][2] : "#2a2030";
      ctx.fillText(l, x + 6, y + 4 + i * 13);
    });
  }

  // ---- 森の ステージ (3-2): 雪の つもった もみの木
  function treeHash(a, b) {
    let h = (a * 374761393 + b * 668265263) | 0;
    h = (h ^ (h >>> 13)) * 1274126177;
    return ((h ^ (h >>> 16)) >>> 0) % 1000 / 1000;
  }
  function plantTrees() {
    const out = [];
    let last = -9;
    for (let cx = 1; cx < L.cols - 1; cx++) {
      // 地面の 上 (ゆかが あって、その上 3 マスが あいている ところ) に うえる
      let sy = -1;
      for (let y = 4; y < L.rows; y++) if (isSolid(L.tiles[y * L.cols + cx]) && !isSolid(L.tiles[(y - 1) * L.cols + cx])) { sy = y; break; }
      if (sy !== L.rows - 2 || cx - last < 3 || treeHash(cx, 5) > 0.55) continue; // 下の 地面だけ (ブロックの 上には うえない)
      let room = true;
      for (let y = sy - 3; y < sy; y++) if (y >= 0 && isSolid(L.tiles[y * L.cols + cx])) room = false;
      if (!room) continue;
      last = cx;
      out.push({ x: cx * TILE + 8 + Math.round((treeHash(cx, 6) - 0.5) * 8), y: sy * TILE, s: 0.8 + treeHash(cx, 7) * 0.7 });
    }
    return out;
  }
  function snowPine(x, y, s, col, dark, snow) {
    const tiers = 4;
    ctx.fillStyle = "#4a2e14"; ctx.fillRect(Math.round(x - 2 * s), Math.round(y - 8 * s), Math.round(4 * s), Math.round(8 * s) + 1);
    for (let k = 0; k < tiers; k++) {
      const w = (15 - k * 3.2) * s, by = y - (6 + k * 9) * s, h = 14 * s;
      ctx.fillStyle = A.OUTLINE;
      ctx.beginPath(); ctx.moveTo(x - w - 1, by + 1); ctx.lineTo(x, by - h - 1); ctx.lineTo(x + w + 1, by + 1); ctx.fill();
      ctx.fillStyle = dark;
      ctx.beginPath(); ctx.moveTo(x - w, by); ctx.lineTo(x, by - h); ctx.lineTo(x + w, by); ctx.fill();
      ctx.fillStyle = col;
      ctx.beginPath(); ctx.moveTo(x - w, by); ctx.lineTo(x, by - h); ctx.lineTo(x + w * 0.2, by); ctx.fill();
      // えだに つもった 雪
      ctx.fillStyle = snow;
      ctx.beginPath(); ctx.moveTo(x - w, by); ctx.lineTo(x - w * 0.55, by - h * 0.35); ctx.lineTo(x, by - h * 0.15); ctx.lineTo(x + w * 0.5, by - h * 0.3); ctx.lineTo(x + w, by); ctx.lineTo(x + w * 0.6, by - 2 * s); ctx.lineTo(x, by - 2 * s - h * 0.1); ctx.lineTo(x - w * 0.6, by - 2 * s); ctx.fill();
    }
    ctx.fillStyle = snow;
    ctx.beginPath(); ctx.moveTo(x - 3 * s, y - (6 + 3 * 9) * s - 14 * s * 0.7); ctx.lineTo(x, y - (6 + 3 * 9) * s - 14 * s - 1); ctx.lineTo(x + 3 * s, y - (6 + 3 * 9) * s - 14 * s * 0.7); ctx.fill();
  }
  // おくの 森 (ゆっくり うごく 青い 木の かげ)
  function drawForestBack() {
    for (const [par, base, step, col, dark, snow, sc] of [[0.3, 190, 22, "#5a78a8", "#4a6494", "#c8d8f0", 0.75], [0.55, 196, 30, "#3e6a7a", "#2e5664", "#e0ecf8", 1.0]]) {
      const off = L.cam * par;
      const i0 = Math.floor(off / step) - 1;
      for (let i = i0; i < i0 + W / step + 3; i++) {
        const x = i * step - off + (treeHash(i, step) - 0.5) * 10;
        snowPine(Math.round(x), base, sc * (0.7 + treeHash(i, 3) * 0.5), col, dark, snow);
      }
    }
  }

  function drawDeco() {
    if (L.candles && L.candles.length) drawCandles();
    if (L.trees) { // 手前の 大きな もみの木 (ブロックの うしろ)
      const cam = Math.floor(L.cam);
      for (const t of L.trees) {
        const x = t.x - cam;
        if (x < -40 || x > W + 40) continue;
        snowPine(x, t.y, t.s, "#2f8a5e", "#1f6a48", "#ffffff");
      }
    }
    const cam = Math.floor(L.cam);
    for (const s of L.signs) {
      const x = s.x * TILE - cam;
      if (x > -16 && x < W) ctx.drawImage(signArt[s.dir], x, s.y * TILE);
    }
    for (const tp of L.tips) drawTip(tp, cam, false);
    for (const cp of L.checkpoints) {
      const x = cp.x * TILE - cam;
      if (x > -16 && x < W) ctx.drawImage(checkpointArt[cp.on ? 1 : 0], x, (cp.y) * TILE);
    }
    if (L.goalX === undefined || L.gateBoss) return; // せきしょは 門を くぐって ゴール
    drawFlag(L.goalX * TILE - cam, L.flagY, L.secretExit);
    if (L.goal2 && !L.secretExit) drawFlag(L.goal2 * TILE - cam, 2 * TILE + 4, true);
  }
  // ゴールの はた。secret = ひみつの はた (いつもと ちがう 青い はたに 金の ほし)
  function drawFlag(gx, flagY, secret) {
    if (gx < -140 || gx > W + 20) return;
    // 城
    const castle = secret && L.senya ? senya.palaceArt() : L.fushi ? fushigi.shipArt() : castles[L.theme];
    ctx.save(); ctx.translate(0, (L.goalRows - 14) * TILE); // 高い ステージでは いちばん 下に
    ctx.drawImage(castle, gx + 4 * TILE + 8, 12 * TILE - castle.height);
    // ポール
    ctx.fillStyle = secret ? "#fff0b0" : "#e8f0e8";
    ctx.fillRect(gx + 7, 2 * TILE + 6, 2, 9 * TILE - 6);
    ctx.fillStyle = secret ? "#c8a040" : "#8aa08a";
    ctx.fillRect(gx + 8, 2 * TILE + 6, 1, 9 * TILE - 6);
    ctx.fillStyle = A.OUTLINE;
    ctx.fillRect(gx + 4, 2 * TILE - 2, 8, 8);
    ctx.fillStyle = secret ? "#ffd23a" : "#5ad04a";
    ctx.fillRect(gx + 5, 2 * TILE - 1, 6, 6);
    ctx.fillStyle = secret ? "#fff6c0" : "#c8ffb0";
    ctx.fillRect(gx + 6, 2 * TILE, 2, 2);
    ctx.restore();
    const fy = Math.round(flagY);
    ctx.fillStyle = A.OUTLINE;
    ctx.fillRect(gx - 9, fy - 1, 16, 14);
    if (secret) {
      ctx.fillStyle = "#2a6ad8";
      ctx.fillRect(gx - 8, fy, 15, 12);
      ctx.fillStyle = "#ffd23a"; // ほし
      ctx.fillRect(gx - 2, fy + 2, 2, 2); ctx.fillRect(gx - 5, fy + 4, 8, 2); ctx.fillRect(gx - 4, fy + 6, 6, 2); ctx.fillRect(gx - 5, fy + 8, 2, 2); ctx.fillRect(gx + 1, fy + 8, 2, 2);
      if (game.frame % 30 < 15) { ctx.fillStyle = "#ffffff"; ctx.fillRect(gx - 7, fy + 1, 1, 1); }
    } else {
      ctx.fillStyle = "#ff69b4";
      ctx.fillRect(gx - 8, fy, 15, 12);
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(gx - 4, fy + 3, 6, 6);
      ctx.fillStyle = A.OUTLINE;
      ctx.fillRect(gx - 2, fy + 4, 2, 3);
    }
  }

  function popoSprite(pose, shine) {
    const p = player;
    let name = "idle";
    const fast = Math.abs(p.vx) > 125;
    const moving = Math.abs(p.vx) > 8;
    if (game.mode === "dying") name = "jump";
    else if (p.crouch || p.landT > 0) name = "crouch";
    else if (!p.onGround && game.mode !== "goal") name = "jump";
    else if (game.mode === "goal" && game.goalPhase === "slide") name = "jump";
    else if (moving) {
      const f = Math.floor(p.animT * 1.5) % 2 === 0 ? 1 : 2;
      const side = p.vx > 0 ? "right" : "left";
      name = (fast ? "" : "walk_") + side + f;
    }
    if (pose) name = pose;
    const flip = (name === "idle" || name === "jump" || name === "crouch") && p.facing < 0;
    let key = "normal";
    let pal = null;
    if (p.star > 0) {
      const i = Math.floor(game.frame / 3) % PAL_STAR.length;
      key = "star" + i;
      pal = PAL_STAR[i];
    } else if (p.ice > 0 && (p.ice > 2.5 || Math.floor(p.ice * 6) % 2)) {
      key = "ice"; pal = PAL_ICE;
    } else if (p.shield) {
      key = "shield";
      pal = PAL_SHIELD;
    }
    if (shine) return A.popoFrame(name, "iceshine", PAL_ICESHINE, flip);
    return A.popoFrame(name, key, pal, flip);
  }

  function drawPlayer() {
    const p = player;
    if (p.hidden) return;
    if (L.kouzan && L.kouzan.on && game.mode === "play") { kouzan.drawPopo(); return; }
    if (L.surf && L.surf.on && game.mode === "play") { surf.drawPopo(); return; }
    if (p.invuln > 0 && Math.floor(game.frame / 3) % 2 === 0) return;
    const img = popoSprite();
    const x = Math.round(p.x + p.w / 2 - 16 - L.cam);
    const y = Math.round(p.y + p.h - 30);
    if (p.shield) {
      ctx.globalAlpha = 0.25 + 0.15 * Math.sin(game.frame / 6);
      ctx.fillStyle = "#ffe878";
      ctx.beginPath();
      ctx.ellipse(x + 16, y + 18, 15, 15, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
    }
    if (p.ice > 2.5 && p.star <= 0) { yogan.icePopo(img, popoSprite(null, true), x, y, game.frame / 60); return; }
    if (L.sakasa && L.sakasa.turn > 0) { ctx.save(); ctx.translate(x + 16, y + 17); ctx.rotate(sakasa.spin()); ctx.drawImage(img, -16, -17); ctx.restore(); return; } // くるっ
    ctx.drawImage(img, x, y);
  }

  // キャラの 絵を 小さく した もの (ドットが にじまない ように 1 マスずつ ちぢめる)
  const smallCache = new Map();
  function smallFoe(src, k) {
    if (smallCache.has(src)) return smallCache.get(src);
    const w = Math.round(src.width * k), h = Math.round(src.height * k);
    const c = document.createElement("canvas"); c.width = w; c.height = h;
    const g = c.getContext("2d"), d = src.getContext("2d").getImageData(0, 0, src.width, src.height).data;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const sx = Math.min(src.width - 1, Math.floor((x + 0.5) / k)), sy = Math.min(src.height - 1, Math.floor((y + 0.5) / k));
      const i = (sy * src.width + sx) * 4;
      if (d[i + 3] < 128) continue;
      g.fillStyle = `rgb(${d[i]},${d[i + 1]},${d[i + 2]})`; g.fillRect(x, y, 1, 1);
    }
    smallCache.set(src, c);
    return c;
  }
  function drawBigFoe(e, cam) {
    const dir = e.state === "rev" || e.state === "dash" ? e.dir : e.vx;
    const src = window.PopoChars && PopoChars.img(e.type, 0, dir > 0);
    if (!src) return;
    const im = e.type === "saboru" ? smallFoe(src, 0.62) : src; // サボールは とびこえられる 小ささ
    let x = Math.round(e.x + e.w / 2 - im.width / 2 - cam);
    let y = Math.round(e.y + e.h - im.height + 1);
    if (x < -im.width || x > W + 4) return;
    if (e.state === "walk") y -= Math.floor(e.t * 6) % 2;
    if (e.state === "rev") x += Math.round(Math.sin(e.rt * 70));
    if (e.state === "dead") {
      ctx.save(); ctx.translate(x, y + im.height); ctx.scale(1, -1); ctx.drawImage(im, 0, 0); ctx.restore();
      return;
    }
    if (e.type === "giramid" && (e.state === "hide" || e.state === "rise")) { // 砂から 出てくる (下は 地面に かくれる)
      const show = Math.round(8 + (im.height - 8) * (e.rise || 0));
      const sh = e.state === "rise" ? Math.round(Math.sin(e.t * 60)) : 0;
      ctx.drawImage(im, 0, 0, im.width, show, x + sh, y + im.height - show, im.width, show);
      return;
    }
    ctx.drawImage(im, x, y);
    if (e.state === "rev" && Math.floor(e.rt * 10) % 2 === 0) A.drawText(ctx, "!", x + im.width / 2, y - 8, "#ff5a5a", { align: "center", outline: A.OUTLINE });
  }

  // ヨツカラの ドット絵 (左むき)。0, 1 = 歩く (足が いれかわる)、"shell" = こうら
  const yotsuArt = {};
  function yotsuImg(k, flip) {
    const key = k + (flip ? "r" : "l");
    if (yotsuArt[key]) return yotsuArt[key];
    const c = document.createElement("canvas");
    const shell = k === "shell";
    c.width = shell ? 18 : 24; c.height = shell ? 16 : 17;
    const g = c.getContext("2d");
    const px = (x, y, w, h, col) => { g.fillStyle = col; g.fillRect(flip ? c.width - x - w : x, y, w, h); };
    const O = "#2a1a10", SH = "#d89a48", SD = "#9a5a22", SL = "#f6d08a", RIM = "#fff0c8", SK = "#8ac85a", SKD = "#4a8a3a";
    const x0 = shell ? 1 : 6; // こうらの 左はし
    // こうら (まるい おわん)
    for (let i = 0; i < 16; i++) {
      const top = Math.round(10 - Math.sqrt(Math.max(0, 64 - (i - 7.5) * (i - 7.5))) * (shell ? 0.9 : 1));
      px(x0 + i, top, 1, 1, O);
      px(x0 + i, top + 1, 1, 11 - top - 1, (i + Math.floor(top / 3)) % 5 === 0 ? SD : SH);
      if (i > 2 && i < 8 && top + 2 < 9) px(x0 + i, top + 2, 1, 1, SL);
    }
    // もようの すじ (ろっかっけい ふう)
    for (const [xx, yy] of [[5, 5], [10, 5], [7, 8], [12, 8], [3, 8]]) { px(x0 + xx, yy, 3, 1, SD); }
    // ふち
    px(x0 - 1, 10, 18, 1, O); px(x0, 11, 16, 2, RIM); px(x0 - 1, 13, 18, 1, O);
    if (!shell) {
      // あたま (左)
      px(0, 5, 8, 7, O); px(1, 6, 6, 5, SK); px(1, 10, 6, 1, SKD);
      px(2, 7, 3, 3, "#ffffff"); px(2, 8, 2, 2, O); // 目
      px(0, 9, 1, 1, SKD);
      // しっぽ
      px(22, 10, 2, 2, O); px(22, 10, 1, 1, SK);
      // 4 本の 足 (2 本ずつ いれかわって、てくてく)
      // まえ 2 本・うしろ 2 本。おくの 足は こい 色
      const legs = [[10, 1], [19, 1], [7, 0], [16, 0]];
      for (const [lx, ph] of legs) {
        const up = (ph === k) ? 1 : 0; // みじかい 足
        px(lx - 1, 14, 4, 3 - up, O); px(lx, 14, 2, 2 - up, ph ? SKD : SK);
        if (!ph) px(lx, 14, 1, 2 - up, "#b8f08a");
      }
    } else {
      px(x0 + 6, 14, 4, 1, O);
    }
    yotsuArt[key] = c;
    return c;
  }


  // ================================================================ 4-3 おこった おひさま「サン」と マジロボ
  // サン: さばくの お日さま。いつも サングラスを かけている
  // マジロボ: クレインの 子分の まほうつかい ロボ。むらさきの とんがりぼうしに 赤い 目、ロケットで とぶ
  const SUN_HOME = { sx: 300, y: 40 };
  function sunInit(angry) {
    return {
      state: angry ? "angry" : "calm", t: 0, sx: SUN_HOME.sx, y: SUN_HOME.y, cd: 2, heat: angry ? 1 : 0,
      n: 0, fire: [], wiz: null, say: null, flash: 0,
    };
  }

  function updateSun(dt) {
    const S = L.sun, p = player;
    S.t += dt;
    if (S.flash > 0) S.flash -= dt;
    const goal = game.mode === "goal";
    if (goal && S.state !== "calm" && S.state !== "healed") { // ゴールで まほうが とける
      S.state = "healed"; S.t = 0; S.fire.length = 0; S.flash = 0.6;
      for (let k = 0; k < 16; k++) sparkle(S.sx + L.cam + (Math.random() - 0.5) * 40, S.y + (Math.random() - 0.5) * 40, ["#ffe14a", "#ffffff", "#ff9ad0"][k % 3]);
      L.popups.push({ x: S.sx + L.cam - 30, y: S.y + 26, text: "MAHOU GA TOKETA!", t: 0 });
      Snd.play("star");
    }
    if (S.state === "healed") {
      S.heat = Math.max(0, S.heat - dt);
      S.sx += (SUN_HOME.sx - S.sx) * Math.min(1, dt * 2); S.y += (SUN_HOME.y - S.y) * Math.min(1, dt * 2);
      return;
    }
    if (S.state === "calm") {
      if (p.x > 15 * TILE && !goal) { S.state = "cut"; S.t = 0; S.wiz = { x: W + 30, y: 10, flip: true }; Snd.play("appear"); }
      return;
    }
    if (S.state === "cut") { updateSunCut(S, dt); return; }

    S.heat = Math.min(1, S.heat + dt);
    const cx = () => S.sx + L.cam;
    const px = p.x + p.w / 2 - L.cam;
    if (S.state === "angry" || S.state === "charge" || S.state === "aim") {
      // ポポの 上の ほうを ゆっくり ついてくる
      const want = Math.max(40, Math.min(W - 40, px + Math.sin(S.t * 0.7) * 50));
      const sp = S.state === "angry" ? 50 : 10;
      S.sx += Math.max(-sp * dt, Math.min(sp * dt, want - S.sx));
      // ポポが 高い ところに のぼると、とどかない ように すこし 上へ にげる
      const hy = Math.min(SUN_HOME.y - 10, p.y - 92) + Math.sin(S.t * 2) * 2;
      S.y += (hy - S.y) * Math.min(1, dt * 3);
    }
    if (S.state === "angry") {
      if (p.x < (L.goalX - 24) * TILE) S.cd -= dt; // ゴールの ちかくでは もう こうげき しない
      if (S.cd <= 0) {
        S.n++;
        S.state = S.n % 3 === 0 ? "aim" : "charge"; S.st = 0;
      }
    } else if (S.state === "charge") { // ぷるぷる ふるえて、火の玉を 3 つ ふらせる
      S.st += dt;
      if (S.st > 0.7) {
        for (const vx of [-60, 0, 60]) S.fire.push({ x: cx() - 4 + vx * 0.15, y: S.y + 12, w: 8, h: 8, vx, vy: -90, t: 0 });
        Snd.play("shoot");
        S.state = "angry"; S.cd = 2.6;
      }
    } else if (S.state === "aim") { // ねらって… つっこむ!
      S.st += dt;
      if (S.st > 0.8) {
        S.state = "dive"; S.st = 0;
        S.d = { x0: S.sx, y0: S.y, tx: px, ty: p.y + p.h / 2 };
        Snd.play("kingJump");
      }
    } else if (S.state === "dive") { // U の 字に ポポの ほうへ おりて、また 上へ
      S.st += dt;
      const u = Math.min(1, S.st / 1.5), d = S.d;
      S.sx = Math.max(16, Math.min(W - 16, d.x0 + (d.tx - d.x0) * 2 * u));
      S.y = d.y0 + (d.ty - d.y0) * Math.sin(Math.PI * u);
      if (game.frame % 3 === 0) L.particles.push({ x: cx(), y: S.y, vx: 0, vy: 0, g: 0, t: 0, life: 0.35, color: "#ffb040", size: 3 });
      if (u >= 1) { S.state = "angry"; S.cd = 2.4; }
    } else if (S.state === "away") { // スターで はじかれて 空の 上へ
      S.st += dt;
      S.y += (-70 - S.y) * Math.min(1, dt * 3);
      if (S.st > 4) { S.state = "angry"; S.cd = 2; }
    }

    // あたり
    if (!goal && S.state !== "away") {
      const r = 12, qx = Math.max(p.x, Math.min(cx(), p.x + p.w)), qy = Math.max(p.y, Math.min(S.y, p.y + p.h));
      if ((qx - cx()) ** 2 + (qy - S.y) ** 2 < r * r) {
        if (p.star > 0) {
          S.state = "away"; S.st = 0; S.flash = 0.5; Snd.play("kick");
          L.popups.push({ x: cx() - 10, y: S.y, text: "ACCHI!", t: 0 });
        } else hurt(false);
      }
    }
    for (const f of S.fire) {
      f.t += dt;
      f.vy = Math.min(f.vy + 320 * dt, 170);
      f.x += f.vx * dt; f.y += f.vy * dt;
      f.vx *= 1 - 0.6 * dt;
      const t = tileAt(Math.floor((f.x + 4) / TILE), Math.floor((f.y + 4) / TILE));
      if (isSolid(t) || t === T.QSAND || f.y > H + 8) { f.dead = true; puff(f.x + 4, f.y + 4, 3, "#ffb040"); }
      else if (!goal && f.t > 0.3 && overlap(f, p)) { f.dead = true; hurt(false); } // 出た ばかりの 火の玉は あたらない
    }
    S.fire = S.fire.filter((f) => !f.dead);
  }

  function updateSunCut(S, dt) {
    const w = S.wiz, t = S.t;
    const tx = S.sx + 46, ty = S.y + 46;
    if (t < 1.4) { const u = t / 1.4; w.x = W + 30 + (tx - W - 30) * (1 - (1 - u) * (1 - u)); w.y = 10 + (ty - 10) * u; }
    else if (t < 3.4) { w.x = tx; w.y = ty + Math.sin(t * 5) * 2; }
    else { w.x += 160 * dt; w.y -= 120 * dt; w.flip = false; }
    w.wave = t > 1.8 && t < 2.8;
    if (w.wave && game.frame % 2 === 0) { // まほうの キラキラが お日さまへ
      const u = Math.random();
      sparkle(L.cam + w.x - 10 + (S.sx - w.x + 10) * u, w.y - 12 + (S.y - w.y + 12) * u, ["#ff6ad8", "#b06aff", "#ffe14a"][game.frame % 3]);
    }
    if (t > 1.8 && !S.zap1) { S.zap1 = true; Snd.play("appear"); }
    if (t > 2.8 && !S.zap2) {
      S.zap2 = true; S.flash = 0.6; Snd.play("kingRoar");
      for (let k = 0; k < 20; k++) puff(S.sx + L.cam + (Math.random() - 0.5) * 30, S.y + (Math.random() - 0.5) * 30, 1, k % 2 ? "#ff6a1a" : "#ffd23a");
    }
    S.say = t > 1.4 && t < 3.0 ? { who: "wiz", text: ["マジロボ", "ケケケ! クレインさまの", "まほうを くらえ〜!"] }
      : t >= 3.0 && t < 4.6 ? { who: "sun", text: ["サン", "メラメラ〜!!", "あつく してやる〜!"] } : null;
    S.heat = t > 2.8 ? Math.min(1, (t - 2.8) / 1.2) : 0;
    if (t > 4.8) { S.state = "angry"; S.cd = 2.5; S.say = null; S.wiz = null; game.sunCut = L.index; Snd.playMusic(L.music); }
  }

  function drawSun() {
    const S = L.sun;
    const x = Math.round(S.sx), y = Math.round(S.y);
    const angry = S.state !== "calm" && S.state !== "healed" && !(S.state === "cut" && S.t < 2.8);
    const shake = (S.state === "charge" || S.state === "aim") ? Math.round(Math.sin(game.frame * 1.7) * 2) : 0;
    ctx.save();
    ctx.translate(x + shake, y); // お日さまは スクリーン ざひょう (sx) で うごく
    // ひかりの わ
    if (!angry) for (const [rad, a] of [[30, 0.14], [23, 0.22]]) { ctx.fillStyle = `rgba(255,240,170,${a})`; ctx.beginPath(); ctx.arc(0, 0, rad, 0, Math.PI * 2); ctx.fill(); }
    // ギザギザの ほのお
    const n = 12, rot = S.t * (angry ? 1.6 : 0.3);
    for (let i = 0; i < n; i++) {
      const a = rot + i * Math.PI * 2 / n, len = angry ? 22 + (i % 2) * 4 + Math.sin(S.t * 12 + i) * 2 : 19;
      ctx.fillStyle = angry ? (i % 2 ? "#ff5a1a" : "#ff9a2a") : "#ffe890";
      ctx.beginPath();
      ctx.moveTo(Math.cos(a - 0.2) * 13, Math.sin(a - 0.2) * 13);
      ctx.lineTo(Math.cos(a) * len, Math.sin(a) * len);
      ctx.lineTo(Math.cos(a + 0.2) * 13, Math.sin(a + 0.2) * 13);
      ctx.fill();
    }
    // まるい からだ (ドット)
    const flash = S.flash > 0 && Math.floor(S.flash * 20) % 2 === 0;
    const body = flash ? "#ffffff" : angry ? "#ffa030" : "#fff0a0", rim = angry ? "#c8401a" : "#e8b840", hi = angry ? "#ffd860" : "#fffbe0";
    for (let yy = -15; yy <= 15; yy++) {
      const half = Math.round(Math.sqrt(15 * 15 - yy * yy));
      ctx.fillStyle = A.OUTLINE; ctx.fillRect(-half - 1, yy, half * 2 + 2, 1);
    }
    for (let yy = -14; yy <= 14; yy++) {
      const half = Math.round(Math.sqrt(14 * 14 - yy * yy));
      ctx.fillStyle = rim; ctx.fillRect(-half, yy, half * 2, 1);
      ctx.fillStyle = body; ctx.fillRect(-half + 1, yy, half * 2 - 3, 1);
    }
    ctx.fillStyle = hi; ctx.fillRect(-8, -10, 5, 2); ctx.fillRect(-10, -8, 2, 3);
    // かお
    const K = A.OUTLINE, F = (a, b, c, d, col = K) => { ctx.fillStyle = col; ctx.fillRect(a, b, c, d); };
    // サングラス (いつも かけている)
    const shades = () => {
      F(-11, -4, 22, 1); // つる
      F(-10, -4, 8, 5); F(2, -4, 8, 5); F(-2, -3, 4, 1); // レンズと はな あて
      F(-9, -3, 2, 1, "#8a9ab8"); F(3, -3, 2, 1, "#8a9ab8"); // きらり
    };
    if (S.state === "healed") { // にっこり
      shades();
      F(-12, 2, 3, 2, "#ff8ab0"); F(9, 2, 3, 2, "#ff8ab0");
      F(-4, 4, 1, 1); F(-3, 5, 7, 1); F(4, 4, 1, 1);
    } else if (!angry) { // ふつうの かお
      shades();
      F(-2, 5, 5, 1);
    } else { // おこった かお: サングラスの 上に つりあがった まゆ、あけた 口 (歯なし)
      F(-10, -8, 2, 1); F(-8, -7, 2, 1); F(-6, -6, 2, 1);
      F(8, -8, 2, 1); F(6, -7, 2, 1); F(4, -6, 2, 1);
      shades();
      F(-5, 4, 11, 5);
      F(-4, 5, 9, 3, "#c81a1a");
    }
    ctx.restore();
    // 火の玉
    for (const f of S.fire) {
      const fx = Math.round(f.x - L.cam), fy = Math.round(f.y);
      F2(fx, fy - 1, 8, 10, A.OUTLINE); F2(fx - 1, fy, 10, 8, A.OUTLINE);
      F2(fx, fy, 8, 8, Math.floor(f.t * 12) % 2 ? "#ff8a2a" : "#ff5a1a");
      F2(fx + 2, fy + 2, 4, 4, "#ffe85a");
      if (game.frame % 4 === 0) L.particles.push({ x: f.x + 4, y: f.y, vx: (Math.random() - 0.5) * 10, vy: -20, g: 0, t: 0, life: 0.3, color: "#ffb040", size: 2 });
    }
    if (S.wiz) drawMajirobo(Math.round(S.wiz.x), Math.round(S.wiz.y), S.wiz.flip, S.wiz.wave);
    if (S.say) {
      const sp = S.say.who === "wiz" && S.wiz ? { x: S.wiz.x - 40, y: S.wiz.y + 64 } : { x: S.sx - 70, y: S.y + 55 };
      drawSayBubble(S.say.text, sp.x, sp.y, S.say.who === "wiz" ? "#8a3ad8" : "#e8501a", true, S.say.who === "wiz" ? S.wiz.x : S.sx);
    }
  }
  function F2(x, y, w, h, col) { ctx.fillStyle = col; ctx.fillRect(x, y, w, h); }

  // マジロボ (スクリーン ざひょう。x, y は からだの まんなか)
  function drawMajirobo(x, y, flip, wave) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(flip ? 2 : -2, 2); // 2 ばいの 大きさ
    const K = A.OUTLINE;
    // ロケットの ほのお
    const fl = 3 + (game.frame % 6 < 3 ? 2 : 0);
    F2(-3, 7, 6, fl + 1, K); F2(-2, 7, 4, fl, "#ff8a2a"); F2(-1, 7, 2, fl - 1, "#ffe85a");
    // からだ (まるい かんづめ)
    F2(-8, -6, 16, 14, K);
    F2(-7, -5, 14, 12, "#6a8ac8");
    F2(-7, -5, 14, 2, "#9ab8f0"); F2(-7, 5, 14, 2, "#4a62a0");
    F2(-2, 2, 4, 3, "#ffd23a"); // おなかの ボタン
    // 赤い 目 (1 つ)
    F2(-6, -3, 8, 6, K); F2(-5, -2, 6, 4, "#ff3a5a"); F2(-4, -2, 2, 1, "#ffffff");
    // とんがり ぼうし (むらさき、黄色い 月と 星)
    F2(-10, -8, 20, 3, K); F2(-9, -7, 18, 1, "#7a3ac8");
    for (let i = 0; i < 10; i++) {
      const hw = Math.max(1, 7 - Math.floor(i * 0.7));
      F2(-hw - 1 + Math.round(i * 0.4), -9 - i, hw * 2 + 2, 1, K);
      F2(-hw + Math.round(i * 0.4), -9 - i, hw * 2, 1, "#7a3ac8");
    }
    F2(4, -21, 3, 3, K); F2(5, -20, 1, 1, "#ffe14a"); // さきっぽの たま
    F2(-3, -13, 2, 1, "#ffe14a"); F2(-4, -12, 1, 2, "#ffe14a"); F2(-3, -11, 2, 1, "#ffe14a"); // 月
    F2(1, -11, 1, 1, "#ffe14a"); // 星
    // うでと まほうの つえ (お日さまの ほうへ)
    const up = wave ? (game.frame % 8 < 4 ? -4 : -1) : 0;
    F2(-12, -1 + up, 5, 2, K);
    F2(-14, -9 + up, 2, 10, "#8a5a2a");
    F2(-16, -12 + up, 6, 5, K); F2(-15, -11 + up, 4, 3, "#ffe14a");
    ctx.restore();
  }

  function drawSayBubble(lines, cx, cy, nameCol, fromBelow, tailX = cx) {
    ctx.font = PRO_FONT;
    const w = Math.max(...lines.map((l) => ctx.measureText(l).width)) + 12, h = lines.length * 14 + 8;
    const x = Math.round(Math.max(4, Math.min(W - w - 4, cx - w / 2))), y = Math.round(cy - h / 2);
    F2(x - 1, y - 1, w + 2, h + 2, A.OUTLINE); F2(x, y, w, h, "#ffffff");
    const tx = Math.round(Math.max(x + 6, Math.min(x + w - 10, tailX)));
    if (fromBelow) { F2(tx, y - 4, 4, 4, A.OUTLINE); F2(tx + 1, y - 3, 2, 4, "#ffffff"); }
    else { F2(tx, y + h, 4, 4, A.OUTLINE); F2(tx + 1, y + h - 1, 2, 4, "#ffffff"); }
    ctx.textBaseline = "top"; ctx.textAlign = "left";
    lines.forEach((l, i) => { ctx.fillStyle = i === 0 ? nameCol : "#2a2030"; ctx.fillText(l, x + 6, y + 5 + i * 14); });
  }

  // ながれる すな: こい 砂いろに、うずまきの もようが ゆっくり まわる
  function drawQuicksand(x, y, cx, cy) {
    const top = cy === 0 || L.tiles[(cy - 1) * L.cols + cx] !== T.QSAND;
    ctx.fillStyle = "#c88a44"; ctx.fillRect(x, y, TILE, TILE);
    const t = game.frame / 60;
    ctx.fillStyle = "#a86c30";
    for (let k = 0; k < 4; k++) {
      const a = t * 1.5 + k * 1.57 + cx * 0.7, r = 4 + (k % 2) * 2;
      ctx.fillRect(x + 8 + Math.round(Math.cos(a) * r), y + 8 + Math.round(Math.sin(a) * r * 0.6), 2, 1);
    }
    ctx.fillStyle = "#e0a85c";
    ctx.fillRect(x + ((cx * 5 + Math.floor(t * 4)) % 14), y + 3 + (cx % 3) * 4, 2, 1);
    if (top) {
      ctx.fillStyle = "#e8b868"; ctx.fillRect(x, y, TILE, 2);
      ctx.fillStyle = "#fad898"; ctx.fillRect(x + ((cx * 3 + Math.floor(t * 6)) % 12), y, 3, 1);
    }
  }

  function drawEnemies() {
    const cam = L.cam;
    for (const e of L.enemies) {
      if (!e.active) continue;
      if (e.four) { // ヨツカラ
        const shell = e.state === "shell" || e.state === "dead";
        const im = yotsuImg(shell ? "shell" : Math.floor(e.t * 8) % 2, e.vx > 0);
        const x = Math.round(e.x + e.w / 2 - im.width / 2 - cam), y = Math.round(e.y + e.h - im.height);
        if (x < -30 || x > W + 4) continue;
        if (e.state === "dead" && e.flip) { ctx.save(); ctx.translate(x, y + im.height); ctx.scale(1, -1); ctx.drawImage(im, 0, 0); ctx.restore(); }
        else ctx.drawImage(im, x, y);
        continue;
      }
      if (e.type === "jetkara" || e.type === "jetshell") { jungle.drawFoe(e, cam); continue; }
      if (e.type === "karatree" || e.type === "gumicat" || e.type === "hovertoge" || e.type === "saboru" || e.type === "giramid") { drawBigFoe(e, cam); continue; }
      if (e.type === "yurei" || e.type === "chochin" || e.type === "karakasa") { drawObake(e, cam); continue; }
      const x = Math.round(e.x - 1 - cam);
      const y = Math.round(e.y + e.h - 16);
      if (x < -20 || x > W + 4) continue;
      let set;
      let img;
      const step = Math.floor(e.t * 5) % 2;
      const side = e.vx > 0 ? "r" : "l";
      const enemyArt = enemyArtFor(L.theme);
      if (e.state === "flat") img = enemyArt.gumiFlat.l;
      else if (e.state === "shell" || (e.state === "dead" && e.type === "kara")) img = enemyArt.shell.l;
      else {
        set = enemyArt[e.type];
        img = set[e.type === "pata" ? Math.floor(e.t * 8) % 2 : step][side];
      }
      if (e.state === "dead" && e.flip) {
        ctx.save();
        ctx.translate(x, y + 16);
        ctx.scale(1, -1);
        ctx.drawImage(img, 0, 0);
        ctx.restore();
      } else {
        ctx.drawImage(img, x, y);
        if (hasPot(e) && e.state === "walk") umi.pot(x, y + step);
      }
    }
  }

  function drawItems() {
    for (const it of L.items) {
      const x = Math.round(it.x - 1 - L.cam);
      const y = Math.round(it.y - 2);
      const img = it.type === "star" ? starArt[Math.floor(game.frame / 4) % 2] : berryArt;
      if (it.emerge < 1) {
        // ブロックから生えてくる途中はブロックの上だけ見せる
        const visible = Math.ceil(16 * it.emerge);
        ctx.drawImage(img, 0, 0, 16, visible, x, y, 16, visible);
      } else {
        ctx.drawImage(img, x, y);
      }
    }
  }

  function drawLifts() {
    if (L.world >= 5) { sora.draw(); if (L.winds.length) sora.drawWind(); }
    for (const lf of L.lifts) if (lf.art) ctx.drawImage(lf.art, Math.round(lf.x - L.cam), Math.round(lf.y));
  }

  function drawParticles() {
    const ts = tilesets[L.theme];
    for (const pt of L.particles) {
      const x = Math.round(pt.x - L.cam);
      const y = Math.round(pt.y);
      if (pt.coin) {
        ctx.drawImage(ts.coin[Math.floor(pt.t * 20) % 4], x, y);
        continue;
      }
      if (pt.bubble) {
        if (pt.y < 6) continue; // 水面で われる
        const bx = x + Math.round(Math.sin(pt.t * 6) * 2), r = pt.size;
        ctx.fillStyle = "rgba(220,250,255,0.85)";
        ctx.fillRect(bx - r, y - r + 1, 1, r * 2 - 2); ctx.fillRect(bx + r, y - r + 1, 1, r * 2 - 2);
        ctx.fillRect(bx - r + 1, y - r, r * 2 - 1, 1); ctx.fillRect(bx - r + 1, y + r, r * 2 - 1, 1);
        ctx.fillStyle = "#ffffff"; ctx.fillRect(bx - r + 1, y - r + 1, 1, 1);
        continue;
      }
      if (pt.outline) {
        ctx.fillStyle = A.OUTLINE;
        ctx.fillRect(x - 1, y - 1, pt.size + 2, pt.size + 2);
      }
      ctx.fillStyle = pt.color;
      ctx.fillRect(x, y, pt.size, pt.size);
    }
    for (const pp of L.popups) {
      if (pp.jp) { // 日本語の 文字 (ポチッ など)
        ctx.font = PRO_FONT; ctx.textBaseline = "top"; ctx.textAlign = "left";
        ctx.fillStyle = A.OUTLINE; ctx.fillText(pp.text, Math.round(pp.x - L.cam) + 1, Math.round(pp.y) + 1);
        ctx.fillStyle = "#ffe878"; ctx.fillText(pp.text, Math.round(pp.x - L.cam), Math.round(pp.y));
        continue;
      }
      if (L.sakasa && L.sakasa.flip) { sakasa.free(() => A.drawText(ctx, pp.text, Math.round(pp.x - L.cam), Math.round(H - pp.y - 8), "#ffffff", { shadow: A.OUTLINE })); continue; }
      A.drawText(ctx, pp.text, Math.round(pp.x - L.cam), Math.round(pp.y), "#ffffff", { shadow: A.OUTLINE });
    }
  }

  function pad(n, len) { return String(Math.max(0, n)).padStart(len, "0"); }

  function drawHUD() {
    const sh = { shadow: A.OUTLINE };
    if (L.tide && !(L.secretZone && player.x > L.secretZone * TILE)) drawTideMeter();
    if (L.senya) senya.drawHud();
    if (L.gira) gira.drawHud();
    if (L.metal) metal.drawHud();
    if (L.train) train.drawHud();
    if (L.kichi) kichi.drawHud();
    if (L.obake) obake.drawHud();
    if (L.surf) surf.hud();
    if (L.kouzan) kouzan.hud();
    if (L.yogan) yogan.hud();
    if (L.sakasa) sakasa.hud();
    if (L.toge) toge.hud();
    if (L.race) race.hud();
    if (L.metro) metro.hud();
    if (L.okujo) okujo.hud();
    if (L.odori) odori.hud();
    if (L.kojo) kojo.hud();
    if (L.biru) biru.hud();
    if (L.kasei) kasei.hud();
    if (L.sensui) sensui.hud();
    if (L.fushi) fushigi.hud();
    if (L.ride) goro.drawHud();
    A.drawText(ctx, "POPO", 16, 8, "#ffb0dc", sh);
    A.drawText(ctx, pad(game.score, 6), 16, 18, "#ffffff", sh);
    // コイン
    const coinImg = tilesets[L.theme].coin[Math.floor(game.frame / 10) % 4];
    ctx.drawImage(coinImg, 116, 14);
    A.drawText(ctx, "×" + pad(game.coins, 2), 132, 18, "#ffffff", sh);
    A.drawText(ctx, "WORLD", 206, 8, "#ffffff", sh);
    A.drawText(ctx, L.name, 212, 18, "#ffffff", sh);
    A.drawText(ctx, "TIME", 312, 8, "#ffffff", sh);
    const tcol = L.timeLeft <= 100 && Math.floor(game.frame / 15) % 2 === 0 ? "#ff6a6a" : "#ffffff";
    A.drawText(ctx, pad(L.timeLeft, 3), 318, 18, tcol, sh);
    // 残機
    const icon = A.popoFrame("idle", "normal", null, false);
    ctx.drawImage(icon, 0, 0, 32, 32, 60, 5, 12, 12);
    A.drawText(ctx, "×" + game.lives, 74, 8, "#ffffff", sh);
    if (Snd.muted) A.drawText(ctx, "MUTE", W - 8, H - 12, "#ffffff", { ...sh, align: "right" });
  }

  function drawWorld() {
    drawBackground();
    if (L.sun && L.sun.heat > 0) { // おこった お日さまで 空が あつく なる (上の ほうが オレンジに)
      const gr = ctx.createLinearGradient(0, 0, 0, 170);
      gr.addColorStop(0, `rgba(255,100,40,${(0.85 * L.sun.heat).toFixed(3)})`);
      gr.addColorStop(0.55, `rgba(255,160,70,${(0.55 * L.sun.heat).toFixed(3)})`);
      gr.addColorStop(1, "rgba(255,200,100,0)");
      ctx.fillStyle = gr; ctx.fillRect(0, 0, W, 170);
    }
    if (L.ride) goro.back();
    if (L.dog) dog.back();
    if (L.yusou) yusou.back();
    if (L.metal) metal.back();
    if (L.funka) funka.back();
    if (L.toge) toge.back();
    if (L.odori) odori.back();
    if (L.kojo) kojo.back();
    if (L.biru) biru.back();
    if (L.kasei) kasei.back();
    if (L.sensui) sensui.back();
    ctx.save();
    if (L.shake > 0) ctx.translate(0, Math.round(Math.sin(game.frame * 2.3) * 2)); // ドシーン! の ゆれ
    if (L.camY) ctx.translate(0, -Math.round(L.camY));
    if (L.sakasa) sakasa.begin(); // さかさまの ときは ぜんぶ 上下 さかさまに かく
    if (L.gira) gira.drawBack();
    if (L.kawa) kawa.drawFar();
    if (L.train) train.drawFar();
    if (L.kichi) kichi.drawFar();
    if (L.obake) obake.drawFar();
    if (L.senkan) senkan.drawFar();
    if (L.kouzan) kouzan.drawFar();
    if (L.yogan) yogan.drawFar();
    if (L.iseki) iseki.drawFar();
    if (L.sakasa) sakasa.free(drawDeco); else drawDeco();
    drawTiles();
    for (const w of L.warps) if (w.side) drawSidePipe(w);
    drawNises();
    drawSwitches();
    drawLifts();
    if (L.kawa) kawa.draw();
    if (L.train) train.draw();
    if (L.kichi) kichi.draw();
    if (L.funka) funka.draw();
    if (L.senkan) senkan.draw();
    if (L.surf) surf.draw();
    if (L.kouzan) kouzan.draw();
    if (L.yogan) yogan.draw();
    if (L.sakasa) sakasa.draw();
    if (L.toge) toge.draw();
    if (L.race) race.draw();
    if (L.metro) metro.draw();
    if (L.okujo) okujo.draw();
    if (L.odori) odori.draw();
    if (L.kojo) kojo.draw();
    if (L.biru) biru.draw();
    if (L.kasei) kasei.draw();
    if (L.sensui) sensui.draw();
    if (L.fushi) fushigi.draw();
    if (L.onsen) onsen.draw();
    if (L.obake) obake.draw();
    if (L.zudons.length) iseki.draw();
    if (L.world === 6) jungle.drawBack();
    if (L.senya) senya.drawBack();
    drawItems();
    drawEnemies();
    drawBoss();
    if (L.sun) drawSun();
    if (L.ride) drawRide();
    if (L.dog) dog.draw();
    if (L.yusou) yusou.draw();
    if (L.king) drawKing();
    if (L.gira) gira.draw();
    if (L.metal) metal.draw();
    if (L.dokuro) drawDokuro();
    if (L.jellies.length) drawJellies();
    if (L.icicles.length) drawIcicles();
    if (L.ukis.length) drawUkis();
    if (L.fishes.length) drawFishes();
    for (const a of L.awas) if (!a.ride) drawAwa(a);
    if (L.bake) drawBake();
    drawPlayer();
    if (L.kawa) kawa.drawFront();
    if (L.train) train.drawFront();
    if (L.kichi) kichi.drawFront();
    if (L.senkan) senkan.front();
    if (L.surf) surf.front();
    if (L.kouzan) kouzan.front();
    if (L.yogan) yogan.front();
    if (L.sakasa) sakasa.front();
    if (L.toge) toge.front();
    if (L.okujo) okujo.front();
    if (L.kasei) kasei.front();
    if (L.sensui) sensui.front();
    if (L.fushi) fushigi.front();
    if (L.onsen) onsen.front();
    if (L.world === 6) jungle.drawFront();
    if (L.senya) senya.drawFront();
    if (L.bossTalk) drawBossTalk();
    { // お話ちゅうは ふきだし、となりに いると「A」、ほかは「…」
      const near = nearTip();
      if (!(L.sakasa && L.sakasa.flip)) for (const tp of L.tips) if (tp === L.talk || !(tp.bath && player.crouch)) drawTip(tp, L.cam, tp === L.talk ? true : tp === near ? "a" : "dots");
    }
    if (player.ski && !player.hidden) drawSkis();
    if (L.skis.length) drawSkiSigns();
    if (game.bakeCarry && L.bake && !player.hidden) drawLantern(Math.round(player.x + player.w / 2 + player.facing * 9 - L.cam), Math.round(player.y + 15), true);
    if ((game.mode === "pipe" || game.mode === "pipeout") && game.pipe) drawPipeFront();
    for (const a of L.awas) if (a.ride) drawAwa(a);
    if (L.tide) drawTide();
    drawParticles();
    if (L.camY) ctx.translate(0, Math.round(L.camY));
    if (L.theme === "icecave") drawIceSparkle();
    if (L.blizzard) drawBlizzard();
    else if (L.theme === "snow" || L.theme === "yama") drawSnowfall();
    if (L.funka) funka.front();
    ctx.restore();
    if (L.dark) drawDark();
    if (L.metro) metro.dark();
    if (L.bake) drawBakeTalk();
  }

  // ---- オバケやしき: まっくらで、ポポの まわりと ろうそくだけ 明るい。ときどき かみなりで ピカッ
  const darkC = document.createElement("canvas");
  darkC.width = W; darkC.height = H;
  const darkG = darkC.getContext("2d");
  function lightHole(x, y, r) {
    const g = darkG.createRadialGradient(x, y, r * 0.35, x, y, r);
    g.addColorStop(0, "rgba(0,0,0,1)");
    g.addColorStop(1, "rgba(0,0,0,0)");
    darkG.fillStyle = g;
    darkG.fillRect(x - r, y - r, r * 2, r * 2);
  }
  function drawDark() {
    if (L.flash === undefined) { L.flash = 0; L.nextFlash = 5; }
    L.nextFlash -= 1 / 60;
    if (L.nextFlash <= 0) { L.flash = 0.5; L.nextFlash = 7 + Math.random() * 5; Snd.play("bump"); }
    if (L.flash > 0) L.flash -= 1 / 60;
    const lit = L.flash > 0 ? Math.max(0, 1 - L.flash * 4) : 1; // ピカッ と 明るく
    darkG.globalCompositeOperation = "source-over";
    darkG.clearRect(0, 0, W, H);
    darkG.fillStyle = `rgba(6,3,16,${0.93 * lit})`;
    darkG.fillRect(0, 0, W, H);
    darkG.globalCompositeOperation = "destination-out";
    const p = player;
    if (!p.hidden) lightHole(p.x + p.w / 2 - L.cam, p.y + p.h / 2 - 4, 80 + (p.star > 0 ? 30 : 0) + (game.bakeCarry ? 34 : 0));
    if (L.lantern) lightHole(L.lantern.x - L.cam, L.lantern.y - 8, 44 + fl0());
    if (L.bake && L.bake.happy) lightHole(L.bake.x - L.cam, L.bake.y - 14, 70 + fl0());
    const fl = Math.sin(game.frame / 5) * 3 + Math.sin(game.frame / 3.1) * 2;
    for (const c of L.candles) {
      const x = c.x * TILE + 8 - L.cam;
      if (x < -60 || x > W + 60) continue;
      lightHole(x, c.y * TILE - 6, 50 + fl);
    }
    // ちょうちんおばけは 自分で 光る
    for (const e of L.enemies) if (e.type === "chochin" && e.alive && e.state !== "dead") lightHole(e.x + 7 - L.cam, e.y + 9, 30);
    darkG.globalCompositeOperation = "source-over";
    ctx.drawImage(darkC, 0, 0);
    if (L.flash > 0.3) { ctx.fillStyle = `rgba(230,220,255,${(L.flash - 0.3) * 2})`; ctx.fillRect(0, 0, W, H); }
  }
  // ---- ふぶきの よる (3-4): ときどき ふぶきが ふいて ポポを おす。しゃがむと ふんばれる
  function updateWind(dt) {
    const w = L.wind;
    w.t -= dt;
    if (w.t <= 0) {
      if (w.phase === "calm") { w.phase = "warn"; w.t = 1.6; w.dir = Math.random() < 0.75 ? -1 : 1; }
      else if (w.phase === "warn") { w.phase = "gust"; w.t = 1.8; Snd.play("wind"); }
      else { w.phase = "calm"; w.t = 4 + Math.random() * 1.5; }
    }
    w.k += ((w.phase === "gust" ? 1 : 0) - w.k) * Math.min(1, dt * 4);
    const p = player;
    if (w.k > 0.02 && !p.hidden) {
      const str = (p.onGround ? (p.crouch ? 0 : 34) : 44) * w.k * w.dir;
      const vx = p.vx, vy = p.vy;
      p.vx = str; p.vy = 0;
      moveBody(p, dt);
      p.vx = vx; p.vy = vy;
    }
  }
  // ほしと 月と オーロラの 夜空、うしろに くらい 雪山
  let nightCache = null;
  function nightLayers() {
    if (nightCache) return nightCache;
    const mk = (w, h, f) => { const c = document.createElement("canvas"); c.width = w; c.height = h; f(c.getContext("2d")); return c; };
    const rnd = (i, k) => treeHash(i, k);
    const sky = mk(W, H, (g) => {
      const gr = g.createLinearGradient(0, 0, 0, H);
      gr.addColorStop(0, "#060a24"); gr.addColorStop(0.55, "#16245a"); gr.addColorStop(1, "#34508a");
      g.fillStyle = gr; g.fillRect(0, 0, W, H);
      for (let i = 0; i < 90; i++) { g.fillStyle = i % 7 ? "#c8d4ff" : "#ffffff"; g.fillRect(Math.floor(rnd(i, 1) * W), Math.floor(rnd(i, 2) * 130), i % 9 ? 1 : 2, i % 9 ? 1 : 2); }
      g.fillStyle = "#fff8d8"; g.beginPath(); g.arc(310, 34, 12, 0, Math.PI * 2); g.fill();
      g.fillStyle = "#e8e0b8"; g.beginPath(); g.arc(306, 31, 3, 0, Math.PI * 2); g.arc(314, 38, 2, 0, Math.PI * 2); g.fill();
    });
    const peaks = (h, col, shade, cap, seed, list) => mk(512, h, (g) => {
      for (let x = 0; x < 512; x++) {
        let top = h, side = 0;
        for (const [cx, ty, sl] of list) for (const dx of [x - cx, x - cx - 512, x - cx + 512]) {
          const y = ty + Math.abs(dx) * sl + (rnd(x >> 2, seed) - 0.5) * 3;
          if (y < top) { top = y; side = dx; }
        }
        top = Math.round(top);
        g.fillStyle = side > 0 ? shade : col; g.fillRect(x, top, 1, h - top);
        g.fillStyle = cap; g.fillRect(x, top, 1, 8 + Math.round(rnd(x, seed) * 6));
      }
    });
    nightCache = { sky, far: peaks(120, "#2e4078", "#223060", "#b8c8f0", 1, [[40, 14, 0.9], [150, 4, 0.75], [260, 24, 0.9], [380, 8, 0.8], [470, 30, 1.0]]), near: peaks(100, "#1e2a58", "#141e48", "#e0eaff", 4, [[90, 22, 0.8], [220, 34, 1.0], [330, 16, 0.7], [450, 40, 0.9]]) };
    return nightCache;
  }
  function drawNightSky() {
    const n = nightLayers();
    ctx.drawImage(n.sky, 0, 0);
    // オーロラ
    const t = game.frame / 60;
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    for (const [yb, amp, col, a] of [[44, 10, "80,255,170", 0.26], [56, 8, "110,200,255", 0.2], [36, 12, "190,120,255", 0.14]]) {
      for (let x = 0; x < W; x += 2) {
        const wx = x + L.cam * 0.05;
        const y = yb + Math.sin(wx / 40 + t * 0.6 + yb) * amp + Math.sin(wx / 17 - t) * 3;
        const hgt = 26 + Math.sin(wx / 23 + t * 0.8) * 10;
        const gr = ctx.createLinearGradient(0, y - hgt, 0, y);
        gr.addColorStop(0, `rgba(${col},0)`); gr.addColorStop(1, `rgba(${col},${a})`);
        ctx.fillStyle = gr; ctx.fillRect(x, y - hgt, 2, hgt);
      }
    }
    ctx.restore();
    for (const [c, par, y] of [[n.far, 0.12, H - 120 - 10], [n.near, 0.3, H - 100 + 6]]) {
      const off = Math.floor(L.cam * par) % 512;
      for (let x = -off; x < W; x += 512) ctx.drawImage(c, x, y);
    }
  }
  function drawBlizzard() {
    const w = L.wind, k = w ? w.k : 0, dir = w ? w.dir : -1;
    // よるの いろ
    ctx.fillStyle = "rgba(14,22,70,0.28)"; ctx.fillRect(0, -4, W, H + 8);
    const t = game.frame / 60;
    ctx.fillStyle = "#ffffff";
    const n = 60 + Math.round(k * 90);
    for (let i = 0; i < n; i++) {
      const sp = 18 + (i % 4) * 8;
      const hs = (40 + (i % 5) * 30) * k;
      const x = ((i * 97.3 + Math.sin(t + i) * 8 * (1 - k) + t * (10 + hs * 4) * dir - L.cam * (0.3 + (i % 3) * 0.2)) % W + W) % W;
      const y = (i * 41.7 + t * (sp + k * 20)) % H;
      const len = 1 + Math.round(k * (4 + (i % 4) * 3));
      ctx.fillRect(Math.round(x), Math.round(y), len, i % 5 ? 1 : 2);
    }
    if (k > 0.05) { ctx.fillStyle = `rgba(220,232,255,${0.16 * k})`; ctx.fillRect(0, -4, W, H + 8); }
    if (w && w.phase === "warn" && game.mode === "play" && Math.floor(w.t * 6) % 2 === 0) {
      ctx.font = PRO_FONT; ctx.textBaseline = "top"; ctx.textAlign = "center";
      const msg = (dir < 0 ? "<<< " : "") + "ふぶきが くるよ!" + (dir > 0 ? " >>>" : "");
      ctx.fillStyle = A.OUTLINE; for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) ctx.fillText(msg, W / 2 + dx, 34 + dy);
      ctx.fillStyle = "#ffffff"; ctx.fillText(msg, W / 2, 34);
      ctx.textAlign = "left";
    }
  }
  // こおりの どうくつ: ゆっくり おちてくる きらきら
  function drawIceSparkle() {
    const t = game.frame / 60;
    for (let i = 0; i < 26; i++) {
      const x = ((i * 89.7 + Math.sin(t * 0.7 + i) * 10 - L.cam * (0.4 + (i % 3) * 0.2)) % W + W) % W;
      const y = (i * 53.3 + t * (8 + (i % 4) * 4)) % H;
      const tw = (Math.sin(t * 4 + i * 1.7) + 1) / 2;
      ctx.fillStyle = tw > 0.7 ? "#ffffff" : "#9ad8ff";
      ctx.fillRect(Math.round(x), Math.round(y), 1, 1);
      if (tw > 0.85) { ctx.fillRect(Math.round(x) - 1, Math.round(y), 3, 1); ctx.fillRect(Math.round(x), Math.round(y) - 1, 1, 3); }
    }
  }
  // スキーの いた (赤くて 先が そりあがる)
  function drawSkis() {
    const p = player, O = A.OUTLINE;
    const x = Math.round(p.x - L.cam) - 5, y = Math.round(p.y + p.h) - 1;
    const len = p.w + 12;
    ctx.fillStyle = O; ctx.fillRect(x - 1, y - 1, len + 1, 3); ctx.fillRect(x + len - 2, y - 4, 3, 4);
    ctx.fillStyle = "#ff4a5a"; ctx.fillRect(x, y, len - 1, 1); ctx.fillRect(x + len - 1, y - 3, 1, 3);
    ctx.fillStyle = "#ffffff"; ctx.fillRect(x + 2, y, 3, 1);
  }
  // スキー じょうの 目じるし: スタートに スキーたて、さいごに はた
  function drawSkiSigns() {
    const O = A.OUTLINE, cam = Math.round(L.cam);
    for (const z of L.skis) {
      const sx = z.x * TILE - cam;
      if (sx > -40 && sx < W + 40) {
        let gy = 0; while (gy < L.rows && !isSolid(L.tiles[gy * L.cols + z.x])) gy++;
        const by = gy * TILE;
        ctx.fillStyle = O; ctx.fillRect(sx - 10, by - 20, 3, 20); ctx.fillRect(sx + 10, by - 20, 3, 20); ctx.fillRect(sx - 11, by - 22, 25, 3);
        ctx.fillStyle = "#a86a3a"; ctx.fillRect(sx - 9, by - 19, 1, 19); ctx.fillRect(sx + 11, by - 19, 1, 19); ctx.fillRect(sx - 10, by - 21, 23, 1);
        for (const [dx, c] of [[-5, "#ff4a5a"], [-1, "#4aa8ff"], [3, "#ffd23a"], [7, "#5ad08a"]]) {
          ctx.fillStyle = O; ctx.fillRect(sx + dx - 1, by - 20, 3, 18);
          ctx.fillStyle = c; ctx.fillRect(sx + dx, by - 20, 1, 17);
        }
        A.drawText(ctx, "SKI", sx + 1, by - 32, "#ffffff", { align: "center", outline: O });
      }
    }
  }
  function fl0() { return Math.sin(game.frame / 5) * 3 + Math.sin(game.frame / 3.1) * 2; }

  // ---- バケ (くらいのが ニガテな オバケ) と ランタン
  function updateBake(dt) {
    const b = L.bake;
    b.t += dt;
    const pcx = player.x + player.w / 2;
    b.face = pcx < b.x ? -1 : 1;
    b.near = Math.abs(pcx - b.x) < 56 && player.y > 6 * TILE;
    const ln = L.lantern;
    if (ln) {
      ln.t += dt;
      if (Math.abs(pcx - ln.x) < 12 && player.y < ln.y && player.y + player.h > ln.y - 16) {
        L.lantern = null;
        game.bakeCarry = true;
        Snd.play("powerup");
        for (let k = 0; k < 10; k++) L.particles.push({ x: ln.x, y: ln.y - 8, vx: Math.cos(k) * 60, vy: Math.sin(k) * 60 - 40, g: 0, t: 0, life: 0.6, color: "#ffd84a", size: 2 });
      }
    }
    if (game.bakeCarry && !b.happy && Math.abs(pcx - b.x) < 32 && Math.abs(player.y + player.h - b.y) < 34) {
      game.bakeCarry = false;
      b.happy = true; b.joy = 0; b.pay = 200;
      bakeDone = true;
      try { localStorage.setItem("popo2.bake", "1"); } catch (e) { /* storage unavailable */ }
      Snd.stopMusic();
      Snd.play("clear");
      b.mission = true;
      player.vx = 0;
      game.mode = "goal";
      game.goalPhase = "mission";
      game.modeTime = 0;
    }
    if (b.happy) b.joy += dt;
    if (b.pay > 0 && b.joy > 0.6) { // おれいの 200 コイン (ちゃりんちゃりん 出てくる)
      for (let k = 0; k < 2 && b.pay > 0; k++) {
        b.pay--;
        addCoin(b.x, b.y - 30);
        L.particles.push({ x: b.x + (Math.random() - 0.5) * 20, y: b.y - 34, vx: (Math.random() - 0.5) * 120, vy: -120 - Math.random() * 80, t: 0, life: 0.7, color: "#ffd84a", size: 3, g: 400 });
      }
    }
  }
  function drawLantern(x, y, held) {
    const O = A.OUTLINE;
    const sw = held ? Math.round(Math.sin(game.frame / 6) * 1) : 0;
    x += sw;
    ctx.fillStyle = O; ctx.fillRect(x - 2, y - 15, 5, 3); ctx.fillRect(x - 5, y - 12, 11, 12);
    ctx.fillStyle = "#3a3a4a"; ctx.fillRect(x - 1, y - 14, 3, 1);
    ctx.fillStyle = "#c86a2a"; ctx.fillRect(x - 4, y - 11, 9, 2); ctx.fillRect(x - 4, y - 2, 9, 1);
    const f = (game.frame >> 3) & 1;
    ctx.fillStyle = "#ffd84a"; ctx.fillRect(x - 3, y - 9, 7, 7);
    ctx.fillStyle = "#fff8c0"; ctx.fillRect(x - 1, y - 8 + f, 3, 5 - f);
    ctx.fillStyle = "#c86a2a"; ctx.fillRect(x - 3, y - 6, 7, 1);
  }
  function drawBake() {
    const b = L.bake, O = A.OUTLINE;
    if (L.lantern) {
      const ln = L.lantern;
      const lx = Math.round(ln.x - L.cam), ly = Math.round(ln.y + Math.sin(ln.t * 3) * 1.5);
      if (lx > -20 && lx < W + 20) {
        ctx.fillStyle = "rgba(255,220,90,0.25)"; ctx.beginPath(); ctx.arc(lx, ly - 8, 11 + Math.sin(ln.t * 5), 0, Math.PI * 2); ctx.fill();
        drawLantern(lx, ly, false);
      }
    }
    const shiver = !b.happy ? (Math.floor(b.t * 20) % 2) : 0;
    const hop = b.happy && b.joy < 2.5 ? -Math.abs(Math.sin(b.joy * 7)) * 8 : 0;
    const x = Math.round(b.x - L.cam) + shiver, y = Math.round(b.y + Math.sin(b.t * 2.2) * 2 + hop);
    if (x < -40 || x > W + 40) return;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(b.face * 1.3, 1.3);
    // からだ (下が 右に すーっと のびる オバケの かたち)
    const body = () => {
      ctx.beginPath();
      ctx.moveTo(-12, -6);
      ctx.bezierCurveTo(-15, -30, 6, -36, 10, -20);
      ctx.bezierCurveTo(12, -12, 12, -6, 20, 0);
      ctx.bezierCurveTo(10, 2, 2, 2, -4, 1);
      ctx.bezierCurveTo(-10, 1, -12, -2, -12, -6);
      ctx.closePath();
    };
    ctx.fillStyle = O; ctx.lineWidth = 3; ctx.strokeStyle = O; body(); ctx.stroke();
    ctx.fillStyle = "#f4f6ff"; body(); ctx.fill();
    ctx.fillStyle = "#d4dcf4"; ctx.beginPath(); ctx.moveTo(4, -2); ctx.bezierCurveTo(10, -4, 12, -3, 18, 0); ctx.bezierCurveTo(10, 1, 6, 1, 4, -2); ctx.fill();
    // あたまの 三角 (はちまきと 三角の きれ)
    ctx.strokeStyle = O; ctx.lineWidth = 1;
    ctx.fillStyle = O; ctx.beginPath(); ctx.moveTo(-7, -27); ctx.lineTo(-2, -36); ctx.lineTo(3, -28); ctx.fill();
    ctx.fillStyle = "#ffffff"; ctx.beginPath(); ctx.moveTo(-5, -27.5); ctx.lineTo(-2, -33.5); ctx.lineTo(1.5, -28.5); ctx.fill();
    ctx.fillStyle = O; ctx.beginPath(); ctx.moveTo(-12, -24); ctx.quadraticCurveTo(-2, -30, 10, -23); ctx.lineTo(10, -20); ctx.quadraticCurveTo(-2, -27, -13, -21); ctx.fill();
    ctx.fillStyle = "#ffffff"; ctx.beginPath(); ctx.moveTo(-11, -23); ctx.quadraticCurveTo(-2, -28.5, 9, -22); ctx.lineTo(9, -21.5); ctx.quadraticCurveTo(-2, -26.5, -12, -22); ctx.fill();
    // め (たての 2本)
    if (b.happy && b.joy < 3) {
      ctx.strokeStyle = "#3a9ad8"; ctx.lineWidth = 1.5;
      for (const ex of [-5, 1]) { ctx.beginPath(); ctx.arc(ex, -15, 2, Math.PI, 0); ctx.stroke(); }
    } else {
      ctx.fillStyle = O; ctx.fillRect(-6, -19, 4, 7); ctx.fillRect(0, -19, 4, 7);
      ctx.fillStyle = "#4ab0e8"; ctx.fillRect(-5, -18, 2, 5);
      ctx.fillStyle = "#5ad08a"; ctx.fillRect(1, -18, 2, 5);
    }
    // くちは 目の 下に 赤い 1マス
    // ∩ ∩ の 黒い 手
    ctx.lineWidth = 2; ctx.strokeStyle = O;
    ctx.beginPath(); ctx.arc(-6, -4, 3, Math.PI * 1.05, Math.PI * 2.05); ctx.stroke();
    ctx.beginPath(); ctx.arc(4, -4, 3, Math.PI * 0.95, Math.PI * 1.95); ctx.stroke();
    // こわがって あせ / うれしくて ランタンを もつ
    if (!b.happy) {
      ctx.fillStyle = "#8ad0ff"; ctx.fillRect(9, -18 + Math.floor(b.t * 6) % 4, 2, 3);
    }
    ctx.restore();
    ctx.fillStyle = "#e83a3a"; ctx.fillRect(Math.round(x - b.face * 1.3) - 1, y - 14, 2, 2); // くちは 目の 下に 赤い 1マス
    if (b.happy) drawLantern(x + b.face * 21, y - 5, true);
  }
  function drawBakeTalk() {
    const b = L.bake;
    if (!b.near || (game.mode !== "play" && !(game.mode === "goal" && game.goalPhase === "mission"))) return;
    let lines;
    if (b.happy) lines = b.joy < 4 ? ["ありがとう!", "おれいの 200コインだよ!"] : ["ランタンが あるから", "もう こわくないよ!"];
    else if (game.bakeCarry) lines = ["あっ、ランタン!", "ぼくの ところまで もってきて!"];
    else lines = ["ぼく、オバケなのに くらいのが", "ニガテなんだ! きみ、ランタンを", "とってきて くれないかい?", "おれいは 200コイン!"];
    ctx.font = PRO_FONT;
    const tw = Math.max(...lines.map((l) => ctx.measureText(l).width));
    const w = Math.ceil(tw) + 14, h = lines.length * 14 + 8;
    const bx = Math.round(b.x - L.cam);
    const x = Math.max(4, Math.min(W - w - 4, bx - 20)), y = Math.max(4, Math.round(b.y) - 56 - h);
    ctx.fillStyle = A.OUTLINE; ctx.fillRect(x - 1, y - 1, w + 2, h + 2);
    ctx.fillStyle = "#ffffff"; ctx.fillRect(x, y, w, h);
    ctx.fillStyle = A.OUTLINE; ctx.beginPath(); ctx.moveTo(bx - 4, y + h); ctx.lineTo(bx + 4, y + h); ctx.lineTo(bx, y + h + 7); ctx.fill();
    ctx.fillStyle = "#ffffff"; ctx.beginPath(); ctx.moveTo(bx - 3, y + h - 1); ctx.lineTo(bx + 3, y + h - 1); ctx.lineTo(bx, y + h + 5); ctx.fill();
    ctx.textBaseline = "top"; ctx.textAlign = "left";
    ctx.fillStyle = "#3a9ad8"; ctx.fillText("バケ", x + 6, y - 13 < 0 ? y + h + 2 : y - 13);
    lines.forEach((l, i) => { ctx.fillStyle = "#2a2040"; ctx.fillText(l, x + 7, y + 5 + i * 14); });
  }
  function drawCandles() {
    const O = A.OUTLINE;
    for (const c of L.candles) {
      const x = Math.round(c.x * TILE + 8 - L.cam), y = c.y * TILE + 16;
      if (x < -20 || x > W + 20) continue;
      // しょく台 (金の 台に 3本の ろうそく)
      ctx.fillStyle = O; ctx.fillRect(x - 2, y - 14, 5, 14); ctx.fillRect(x - 6, y - 2, 13, 3); ctx.fillRect(x - 9, y - 16, 19, 3);
      ctx.fillStyle = "#c89a3a"; ctx.fillRect(x - 1, y - 14, 3, 13); ctx.fillRect(x - 5, y - 1, 11, 1); ctx.fillRect(x - 8, y - 15, 17, 1);
      for (const dx of [-7, 0, 7]) {
        ctx.fillStyle = O; ctx.fillRect(x + dx - 2, y - 23, 5, 8);
        ctx.fillStyle = "#f4ecd8"; ctx.fillRect(x + dx - 1, y - 22, 3, 7);
        const f = (game.frame + dx * 7) % 12 < 6;
        ctx.fillStyle = "#ffb03a"; ctx.fillRect(x + dx - 1, y - 27, 3, 4);
        ctx.fillStyle = "#fff6a0"; ctx.fillRect(x + dx, y - (f ? 28 : 27), 1, 3);
      }
    }
  }

  function dim(alpha) {
    ctx.fillStyle = `rgba(10,6,20,${alpha})`;
    ctx.fillRect(0, 0, W, H);
  }

  // ============================================================ プロローグ (紙芝居)
  // タイトルで START を押すと始まる。A / タップで次のページ、START でスキップ。
  // BGM はクリスタル洞窟の曲をオルゴール調にした "prologue"。
  // ポポランドII のお話 (湊と考えた: メカこうじょう + 王かん + タマゴ を ぜんぶまぜたもの)
  // ポポランドI の 紙芝居 (おじいちゃんポポの本だなで 読める)
  const PROLOGUE1 = [
    { scene: "peace1", text: "ここは ポポランド。\nピンクの 一つ目モンスター「ポポ」たちが\nのんびり くらす ちいさな ほし。" },
    { scene: "meteor", text: "ある夜、空から 大きな いん石が\nおちてきた！" },
    { scene: "king", text: "中から あらわれたのは、\nうちゅうの あばれもの「キングメテオ」！" },
    { scene: "castle", text: "キングメテオの ふしぎな ちからで、\nグミや カラ、トゲ、パタたちは らんぼうに。\nようがんの お城まで のっとられてしまった！" },
    { scene: "sleep", text: "ぶじだったのは、のんきに\nおひるねを していた ポポ だけ……。" },
    { scene: "go", text: "「ポポランドを 取り返すポ！」\nポポの ぼうけんが いま はじまる！" },
  ];
  const PROLOGUE = [
    { scene: "peace", text: "キングメテオを やっつけて、\nポポランドに 平和が もどった。\nポポたちは また のんびり くらしていた。" },
    { scene: "parts", text: "でも、メカキングメテオの こわれた部品を\nこっそり 拾い集める ロボが いた。\nナゾのロボ「クレイン」だ！" },
    { scene: "factory", text: "クレインは 大きな メカこうじょうを 作った。\nゼロワン、ロケットン、ボムが 次々に出てくる。\nレンガまで ニセブロックに されてしまった！" },
    { scene: "crown", text: "クレインの 子分の ドクロボムたちは、\nグミの王さま グミキングの 王かんを ぬすんだ！\nおこった グミたちは 大あばれ！" },
    { scene: "egg", text: "さらに トサカピヨの 大事なタマゴまで、\nロケットンが 工場へ 運んでいった。\nタマゴの パワーで 工場を 動かすつもりだ！" },
    { scene: "piyo", text: "「タマゴを 返してピヨ〜！」\n泣きながら 走ってきた トサカピヨ。" },
    { scene: "wani", text: "「まかせるポ！ 王かんも タマゴも、\nぜんぶ 取り返すポ！」 ポポは ワニカーに\n飛び乗った。新しい ぼうけんの はじまりだ！" },
  ];
  const PRO_FONT = '12px "DotGothic16", "Hiragino Kaku Gothic ProN", "Hiragino Sans", "Noto Sans JP", "Meiryo", "IPAGothic", sans-serif';
  const PX = 32, PY = 12, PW = 320, PH = 132; // 絵の枠
  const POPO_BLUE = { 0: "#7ac8ff", 2: "#3a7ac8" };
  const POPO_YELLOW = { 0: "#ffe06a", 2: "#d09a20" };

  // book: 1 = ポポランドI、2 = ポポランドII。fromVillage なら 読みおわったら 村にもどる
  function startPrologue(book = 2, fromVillage = false) {
    game.mode = "prologue";
    game.modeTime = 0;
    game.prologue = { page: 0, t: 0, slide: 1, pages: book === 1 ? PROLOGUE1 : PROLOGUE, fromVillage };
    if (document.fonts && document.fonts.load) document.fonts.load(PRO_FONT, "ポ").catch(() => {});
    ["grass", "castle", "space"].forEach(tilesetFor);
    Snd.playMusic(book === 1 ? "prologueCave" : "prologue");
  }

  function endPrologue() {
    Snd.stopMusic();
    if (game.prologue.fromVillage) {
      game.mode = "village";
      game.modeTime = 0;
      village.resume();
      return;
    }
    newGame();
  }

  function updatePrologue(dt, tap) {
    const pr = game.prologue;
    pr.t += dt;
    pr.slide = Math.max(0, pr.slide - dt * 3);
    if (game.modeTime < 0.3) return;
    if (Input.pressed("start")) { endPrologue(); return; }
    if (tap || Input.pressed("jump") || Input.pressed("run")) {
      const len = Array.from(pr.pages[pr.page].text).length;
      if (pr.t * 20 < len) {
        pr.t = len / 20 + 0.01; // 文字送り中なら全部表示
      } else if (pr.page < pr.pages.length - 1) {
        pr.page++;
        pr.t = 0;
        pr.slide = 1; // 紙芝居を引き抜くように、次の絵が右から入ってくる
        Snd.play("select");
      } else {
        endPrologue();
      }
    }
  }

  // ---- 場面の絵 (枠の中の座標 0..PW, 0..PH で描く)
  function sceneBands(colors) {
    const bh = Math.ceil(PH / colors.length);
    colors.forEach((c, i) => { ctx.fillStyle = c; ctx.fillRect(0, i * bh, PW, bh); });
  }
  function sceneLayer(theme, idx, y, scroll = 0) {
    const layer = backgrounds[theme].layers[idx];
    if (!layer) return;
    const off = Math.floor(scroll) % layer.c.width;
    for (let x = -off; x < PW; x += layer.c.width) ctx.drawImage(layer.c, x, y);
  }
  function sceneGround(theme, y) {
    const ts = tilesets[theme];
    for (let x = 0; x < PW; x += TILE) {
      ctx.drawImage(ts.groundTop, x, y);
      ctx.drawImage(ts.ground, x, y + TILE);
    }
  }
  function sceneStars(t, seed, color = "#ffffff") {
    for (let i = 0; i < 40; i++) {
      const x = (i * 97 + seed * 13) % PW;
      const y = (i * 53 + seed * 7) % (PH - 40);
      if ((Math.floor(t * 2) + i) % 7 === 0) continue; // またたき
      ctx.fillStyle = i % 5 === 0 ? "#ffe878" : color;
      ctx.fillRect(x, y, i % 9 === 0 ? 2 : 1, i % 9 === 0 ? 2 : 1);
    }
  }
  function drawMeteorKing(x, y, size, t, cool) {
    const frames = cool ? meteorArt.cool : meteorArt.hot;
    const img = frames[Math.floor(t * 6) % 2].l;
    ctx.drawImage(img, Math.round(x), Math.round(y), size, size);
    const k = size / 16;
    ctx.drawImage(meteorArt.crown, Math.round(x + 6.5 * k - 14), Math.round(y + 2 * k - 11));
  }

  const SCENES = {
    peace(t) {
      sceneBands(["#5cb8ff", "#72c4ff", "#8ad0ff", "#a4dcff", "#bfe8ff"]);
      sceneLayer("grass", 0, 4, t * 6);
      sceneLayer("grass", 1, 4);
      sceneGround("grass", PH - 22);
      const gy = PH - 22;
      // ポポむら (アーチ・家・木・ツツジ)
      ctx.save();
      ctx.translate(0, gy - village.GROUND);
      village.drawScene(t, 56);
      ctx.restore();
      // のんびりしているポポたち
      const hop = Math.abs(Math.sin(t * 3)) * 10;
      ctx.drawImage(A.popoFrame("idle"), 28, gy - 30);
      ctx.drawImage(A.popoFrame(hop > 6 ? "jump" : "idle", "blue", POPO_BLUE, true), 140, gy - 30 - hop);
      const walk = Math.floor(t * 4) % 2 ? "walk_left1" : "walk_left2";
      ctx.drawImage(A.popoFrame(walk, "yellow" + walk, POPO_YELLOW), 250 - ((t * 14) % 60), gy - 30);
    },
    // ポポランドI の 1 ページ目 (まだ 村が ない ころの 草原)
    peace1(t) {
      sceneBands(["#5cb8ff", "#72c4ff", "#8ad0ff", "#a4dcff", "#bfe8ff"]);
      sceneLayer("grass", 0, 4, t * 6);
      sceneLayer("grass", 1, 4);
      sceneGround("grass", PH - 22);
      const gy = PH - 22;
      const hop = Math.abs(Math.sin(t * 3)) * 10;
      ctx.drawImage(A.popoFrame("idle"), 60, gy - 30);
      ctx.drawImage(A.popoFrame(hop > 6 ? "jump" : "idle", "blue", POPO_BLUE, true), 130, gy - 30 - hop);
      const walk = Math.floor(t * 4) % 2 ? "walk_left1" : "walk_left2";
      ctx.drawImage(A.popoFrame(walk, "yellow" + walk, POPO_YELLOW), 250 - ((t * 14) % 60), gy - 30);
      ctx.drawImage(berryArt, 100, gy - 16);
      ctx.drawImage(berryArt, 200, gy - 16);
    },
    meteor(t) {
      sceneBands(["#05030f", "#080520", "#0c072a", "#120a36", "#180e40"]);
      sceneStars(t, 1);
      // 丘のシルエット
      sceneLayer("grass", 1, 26);
      ctx.fillStyle = "rgba(8,6,30,0.72)";
      ctx.fillRect(0, 26, PW, PH);
      const p = Math.min(1, (t % 3.2) / 1.6);
      const mx = 280 - 190 * p, my = -24 + 96 * p;
      if (p < 1) {
        for (let k = 1; k <= 10; k++) { // 炎の尾
          ctx.globalAlpha = 1 - k / 11;
          ctx.fillStyle = k % 2 ? "#ff9a2a" : "#ffe85a";
          const s = 9 - k * 0.6;
          ctx.fillRect(mx + 18 + k * 9, my + 14 - k * 4.5, s, s);
        }
        ctx.globalAlpha = 1;
        ctx.drawImage(meteorArt.hot[Math.floor(t * 8) % 2].l, mx, my, 32, 32);
      } else {
        const q = (t % 3.2) - 1.6; // 落ちた！
        ctx.globalAlpha = Math.max(0, 1 - q / 1.2);
        ctx.fillStyle = "#fff6c0";
        ctx.beginPath();
        ctx.ellipse(mx + 16, my + 24, 20 + q * 90, 8 + q * 30, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
        A.drawText(ctx, "DOOON!", mx + 16, my - 4, "#ffd23a", { align: "center", outline: A.OUTLINE, scale: 2 });
      }
    },
    king(t) {
      sceneBands(["#1a0610", "#2a0a14", "#3a0e18", "#4a1418", "#5a1a14"]);
      sceneStars(t, 3, "#ffb0a0");
      // クレーター
      ctx.fillStyle = "#2a1410";
      ctx.beginPath(); ctx.ellipse(PW / 2, PH + 10, 190, 40, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#4a2418";
      ctx.beginPath(); ctx.ellipse(PW / 2, PH + 14, 140, 28, 0, 0, Math.PI * 2); ctx.fill();
      // 熱気のゆらめき
      for (let i = 0; i < 14; i++) {
        const a = t * 1.5 + i;
        ctx.fillStyle = i % 2 ? "#ff8a2a" : "#ffd23a";
        ctx.fillRect(PW / 2 + Math.cos(a) * (46 + (i % 3) * 8), 70 + Math.sin(a * 1.3) * 34, 2, 2);
      }
      const bob = Math.sin(t * 4) * 3;
      drawMeteorKing(PW / 2 - 36, 30 + bob, 80, t, false);
      if (Math.floor(t * 3) % 2 === 0) A.drawText(ctx, "GAHAHA!", PW / 2 + 70, 26, "#ffffff", { align: "center", outline: A.OUTLINE });
    },
    castle(t) {
      const bg = backgrounds.castle;
      sceneBands(bg.bands);
      bg.layers.forEach((l, i) => sceneLayer("castle", i, -40, t * (i ? 10 : 4)));
      const gy = PH - 22;
      sceneGround("castle", gy);
      const castle = castles.castle;
      ctx.drawImage(castle, PW - castle.width - 18, gy - castle.height);
      // 城の上空で高笑いするキングメテオ
      drawMeteorKing(PW - castle.width / 2 - 38, 6 + Math.sin(t * 3) * 3, 40, t, false);
      // らんぼうになったなかまたち (溶岩城バージョン, 2 倍)
      const E = enemyArtFor("castle");
      ["gumi", "kara", "toge", "pata"].forEach((k, i) => {
        const x = 12 + i * 40;
        const jump = Math.abs(Math.sin(t * 6 + i)) * 6;
        const y = k === "pata" ? gy - 74 + Math.sin(t * 5) * 5 : gy - 32 - jump;
        ctx.drawImage(E[k][Math.floor(t * 5 + i) % 2].r, x, y, 32, 32);
        if (Math.floor(t * 4 + i) % 2 === 0) A.drawText(ctx, "!", x + 28, y - 6, "#ff5a3a", { outline: A.OUTLINE, scale: 2 });
      });
    },
    sleep(t) {
      sceneBands(["#101838", "#18224a", "#1e2c5a", "#26366a", "#2e407a"]);
      sceneStars(t, 5);
      ctx.fillStyle = "#fff2b0"; // おつきさま
      ctx.beginPath(); ctx.arc(250, 30, 14, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#18224a";
      ctx.beginPath(); ctx.arc(256, 26, 12, 0, Math.PI * 2); ctx.fill();
      sceneLayer("grass", 1, 26);
      ctx.fillStyle = "rgba(10,14,50,0.55)";
      ctx.fillRect(0, 26, PW, PH);
      const gy = PH - 22;
      sceneGround("grass", gy);
      ctx.fillStyle = "rgba(10,14,50,0.45)";
      ctx.fillRect(0, gy, PW, 22);
      ctx.drawImage(A.popoFrame("crouch"), 140, gy - 30);
      const z = ["Z", "z", "z"];
      z.forEach((c, i) => {
        const k = (t * 0.8 + i / 3) % 1;
        ctx.globalAlpha = 1 - k;
        A.drawText(ctx, c, 172 + k * 22 + i * 4, gy - 30 - k * 30 - i * 6, "#ffffff", { outline: A.OUTLINE, scale: i === 0 ? 2 : 1 });
      });
      ctx.globalAlpha = 1;
      ctx.drawImage(berryArt, 112, gy - 16);
    },
    go(t) {
      sceneBands(["#ff9a6a", "#ffb07a", "#ffc88a", "#ffe0a0", "#fff0c0"]);
      ctx.fillStyle = "#fff6c0"; // 朝日
      ctx.beginPath(); ctx.arc(PW / 2, PH - 26, 34, 0, Math.PI * 2); ctx.fill();
      sceneLayer("grass", 0, 2, t * 12);
      sceneLayer("grass", 1, 4, t * 30);
      const gy = PH - 22;
      const ts = tilesets.grass;
      const off = Math.floor(t * 60) % TILE; // 走っている感じに地面を流す
      for (let x = -off; x < PW; x += TILE) { ctx.drawImage(ts.groundTop, x, gy); ctx.drawImage(ts.ground, x, gy + TILE); }
      const bounce = Math.abs(Math.sin(t * 4)) * 26;
      const name = bounce > 8 ? "jump" : Math.floor(t * 8) % 2 ? "right1" : "right2";
      ctx.drawImage(A.popoFrame(name), PW / 2 - 16, gy - 30 - bounce);
      if (Math.floor(t * 2) % 2 === 0) A.drawText(ctx, "GO!", PW / 2 + 34, 20, "#ff69b4", { align: "center", outline: A.OUTLINE, scale: 3 });
    },
  };

  // ---- ポポランドII の場面
  function chr(name, frame, x, y, flip = false, scale = 1) {
    const im = window.PopoChars && PopoChars.img(name, frame, flip);
    if (!im) return;
    ctx.drawImage(im, Math.round(x), Math.round(y), im.width * scale, im.height * scale);
  }
  function drawEgg(x, y, wob = 0) {
    ctx.save();
    ctx.translate(Math.round(x), Math.round(y));
    ctx.rotate(wob);
    ctx.fillStyle = A.OUTLINE;
    ctx.beginPath(); ctx.ellipse(0, 0, 9, 11, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#fff6e0";
    ctx.beginPath(); ctx.ellipse(0, 0, 8, 10, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#ffd23a";
    for (const [ex, ey] of [[-3, -4], [3, 1], [-2, 5], [4, -6]]) ctx.fillRect(ex, ey, 2, 2);
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(-5, -6, 2, 3);
    ctx.restore();
  }
  function gumiKing(x, y, t, crown, angry) {
    const E = enemyArtFor("grass");
    const img = E.gumi[Math.floor(t * 4) % 2].r;
    ctx.drawImage(img, Math.round(x), Math.round(y), 48, 48);
    if (crown) ctx.drawImage(meteorArt.crown, Math.round(x + 10), Math.round(y - 14));
    if (angry && Math.floor(t * 4) % 2 === 0) A.drawText(ctx, "!!", x + 24, y - 10, "#ff5a3a", { align: "center", outline: A.OUTLINE });
  }
  function factoryShape(x, gy, t, dark) {
    // メカこうじょう: 建物 + えんとつ + 歯車のかんばん
    const body = dark ? "#2a2838" : "#5a5a6a", line = dark ? "#1a1828" : "#3a3a4a", win = "#ffd23a";
    ctx.fillStyle = body;
    ctx.fillRect(x, gy - 58, 120, 58);
    ctx.fillRect(x + 12, gy - 92, 14, 40);
    ctx.fillRect(x + 40, gy - 82, 14, 30);
    // ギザギザ屋根
    for (let i = 0; i < 5; i++) {
      ctx.beginPath(); ctx.moveTo(x + 60 + i * 12, gy - 58); ctx.lineTo(x + 72 + i * 12, gy - 70); ctx.lineTo(x + 72 + i * 12, gy - 58); ctx.fill();
    }
    ctx.fillStyle = line;
    ctx.fillRect(x, gy - 58, 120, 2);
    ctx.fillRect(x + 12, gy - 92, 14, 2);
    ctx.fillRect(x + 40, gy - 82, 14, 2);
    // 窓 (ちかちか)
    for (let i = 0; i < 5; i++) {
      ctx.fillStyle = (Math.floor(t * 3) + i) % 3 ? win : "#ff7a2a";
      ctx.fillRect(x + 8 + i * 22, gy - 44, 10, 8);
    }
    // 入口
    ctx.fillStyle = "#0c0818";
    ctx.fillRect(x + 46, gy - 26, 28, 26);
    // 歯車のかんばん
    const cx = x + 96, cy = gy - 80, a = t * 2;
    ctx.fillStyle = "#c8c8d8";
    for (let k = 0; k < 8; k++) ctx.fillRect(cx + Math.cos(a + k * Math.PI / 4) * 9 - 2, cy + Math.sin(a + k * Math.PI / 4) * 9 - 2, 4, 4);
    ctx.beginPath(); ctx.arc(cx, cy, 8, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = body;
    ctx.beginPath(); ctx.arc(cx, cy, 3, 0, Math.PI * 2); ctx.fill();
    // けむり
    for (let k = 0; k < 6; k++) {
      const q = (t * 0.5 + k / 6) % 1;
      ctx.globalAlpha = 0.7 * (1 - q);
      ctx.fillStyle = "#8a8a9a";
      const r = 4 + q * 10;
      const sx = (k % 2 ? x + 47 : x + 19) + q * 30;
      ctx.beginPath(); ctx.arc(sx, gy - 94 - q * 50 + (k % 2 ? 10 : 0), r, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  Object.assign(SCENES, {
    parts(t) {
      sceneBands(["#2a1a40", "#3a2250", "#4a2a5a", "#6a3a5a", "#8a4a50"]);
      sceneStars(t, 2, "#ffd0e0");
      sceneLayer("grass", 1, 26);
      ctx.fillStyle = "rgba(30,14,50,0.55)";
      ctx.fillRect(0, 26, PW, PH);
      const gy = PH - 22;
      sceneGround("grass", gy);
      ctx.fillStyle = "rgba(30,14,50,0.4)";
      ctx.fillRect(0, gy, PW, 22);
      // ちらばった メカの部品 (ネジ・歯車・板)
      const parts = [[40, 0], [78, 1], [118, 2], [250, 0], [282, 2], [300, 1]];
      for (const [px, k] of parts) {
        ctx.fillStyle = "#9aa0b0";
        if (k === 0) { ctx.fillRect(px, gy - 6, 10, 6); ctx.fillStyle = "#5a6070"; ctx.fillRect(px + 2, gy - 4, 2, 2); ctx.fillRect(px + 6, gy - 4, 2, 2); }
        else if (k === 1) { ctx.beginPath(); ctx.arc(px + 5, gy - 5, 5, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = "#5a6070"; ctx.fillRect(px + 4, gy - 6, 2, 2); }
        else { ctx.fillRect(px, gy - 3, 12, 3); ctx.fillStyle = "#ff4a4a"; ctx.fillRect(px + 4, gy - 3, 3, 1); }
      }
      // クレインが歩いてきて、鉄球をゆらしながら部品を拾う
      const cx = 150 + Math.sin(t * 0.8) * 30;
      const step = Math.floor(t * 4) % 2;
      chr("crane", 0, cx, gy - 57 - step, Math.sin(t * 0.8 + Math.PI / 2) < 0);
      // かかえた部品の山
      ctx.fillStyle = "#9aa0b0";
      ctx.fillRect(cx + 26, gy - 62 - step, 8, 5);
      if (Math.floor(t * 2) % 2 === 0) A.drawText(ctx, "?", cx + 60, gy - 70, "#ffffff", { outline: A.OUTLINE, scale: 2 });
    },
    factory(t) {
      // 絶望感: 赤黒い空、工場のうしろから うじゃうじゃ わいてくる敵、地面がゆれる
      const gy = PH - 22;
      const FX = 160; // 工場の左はし (幅 120)
      const shake = Math.floor(t * 10) % 7 === 0 ? 1 : 0;
      ctx.save();
      ctx.translate(shake, Math.floor(t * 13) % 5 === 0 ? 1 : 0);
      sceneBands(["#140810", "#220c16", "#341018", "#4a161a", "#64201c"]);
      // 赤いサーチライト
      ctx.globalAlpha = 0.18;
      ctx.fillStyle = "#ff3a2a";
      for (const [ox, sp] of [[FX + 18, 0.9], [FX + 46, -0.7]]) {
        const a = Math.sin(t * sp) * 0.5;
        ctx.beginPath();
        ctx.moveTo(ox, gy - 90);
        ctx.lineTo(ox + Math.sin(a - 0.12) * 200, gy - 90 - Math.cos(a - 0.12) * 200);
        ctx.lineTo(ox + Math.sin(a + 0.12) * 200, gy - 90 - Math.cos(a + 0.12) * 200);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      ctx.fillStyle = "rgba(20,6,14,0.72)";
      ctx.fillRect(0, 0, PW, gy);
      // 工場のうしろから とび出してくる敵 (のぼる間は工場のうしろ、落ちるときは前)
      const JUMP = ["zeroone", "bomb", "gumiwheel", "dokurobom", "bomb", "zeroone", "paragumi", "gumiwheel"];
      const jumpers = JUMP.map((name, i) => {
        const P = 2.4, u = ((t + i * (P / JUMP.length)) % P) / P;
        const im = PopoChars.img(name, 0);
        const x0 = FX + 20 + ((i * 37) % 80), xl = FX - 30 - (i % 3) * 26;
        const s = u / 0.6;
        if (s >= 1) { // 着地して左へ走っていく
          const q = (u - 0.6) / 0.4;
          return { name, i, x: xl - q * 160, y: gy - im.height, front: true };
        }
        const x = x0 + (xl - x0) * s;
        const y = gy - im.height - 4 * 78 * s * (1 - s);
        return { name, i, x, y, front: s > 0.5 };
      });
      for (const j of jumpers) if (!j.front) chr(j.name, Math.floor(t * 6 + j.i) % 2, j.x, j.y);
      // ロケットンの大群 (工場のうしろから左へ)
      for (let i = 0; i < 7; i++) {
        const u = ((t * 0.45 + i / 7) % 1);
        chr("rocketon", Math.floor(t * 8 + i) % 2, FX + 70 - u * 520, 10 + (i * 23) % 60 + Math.sin(t * 4 + i) * 3);
      }
      factoryShape(FX, gy, t, false);
      // 窓を赤く光らせる
      if (Math.floor(t * 4) % 2 === 0) {
        ctx.fillStyle = "rgba(255,40,30,0.45)";
        for (let i = 0; i < 5; i++) ctx.fillRect(FX + 8 + i * 22, gy - 44, 10, 8);
      }
      sceneGround("grass", gy);
      ctx.fillStyle = "rgba(40,10,20,0.5)";
      ctx.fillRect(0, gy, PW, 22);
      for (const j of jumpers) if (j.front) chr(j.name, Math.floor(t * 6 + j.i) % 2, j.x, j.y);
      // 入口から 行進してくる列
      const MARCH = ["zeroone", "bomb", "bomb", "zeroone", "dokurobom", "bomb"];
      const door = FX + 46;
      for (let i = 0; i < 12; i++) {
        const x = door - ((t * 34 + i * 30) % 360);
        if (x < -40) continue;
        const name = MARCH[i % MARCH.length];
        const im = PopoChars.img(name, 0);
        chr(name, Math.floor(t * 6 + i) % 2, x, gy - im.height - (Math.floor(t * 6 + i) % 2));
      }
      // レンガの列と、目をあけるニセブロック
      const ts = tilesets.grass;
      for (let i = 0; i < 4; i++) ctx.drawImage(ts.brick, 20 + i * 16, 24);
      chr("nise", Math.floor(t * 2) % 3 !== 0 ? 1 : 0, 20 + 4 * 16, 24);
      ctx.restore();
    },
    crown(t) {
      sceneBands(["#5cb8ff", "#72c4ff", "#8ad0ff", "#a4dcff", "#bfe8ff"]);
      sceneLayer("grass", 1, 4);
      const gy = PH - 22;
      sceneGround("grass", gy);
      // 王かんを持って飛んでいくドクロボム
      const dx = 220 + Math.sin(t * 1.3) * 60; // 画面の中を行ったり来たり
      const dy = 20 + Math.sin(t * 3) * 4;
      chr("dokurobom", Math.floor(t * 6) % 2, dx, dy);
      ctx.drawImage(meteorArt.crown, Math.round(dx + 2), Math.round(dy + 24));
      if (Math.floor(t * 3) % 2 === 0) A.drawText(ctx, "HEHEH!", dx + 16, dy - 8, "#ffffff", { align: "center", outline: A.OUTLINE });
      // 王かんのない グミキング と、おこったグミたち
      gumiKing(40, gy - 48 - Math.abs(Math.sin(t * 5)) * 4, t, false, true);
      const E = enemyArtFor("grass");
      for (let i = 0; i < 3; i++) {
        const x = 110 + i * 26;
        const y = gy - 16 - Math.abs(Math.sin(t * 7 + i * 2)) * 10;
        ctx.drawImage(E.gumi[Math.floor(t * 6 + i) % 2].r, x, y);
        if (Math.floor(t * 4 + i) % 2 === 0) A.drawText(ctx, "!", x + 14, y - 8, "#ff5a3a", { outline: A.OUTLINE });
      }
    },
    egg(t) {
      sceneBands(["#ff9a6a", "#ffb07a", "#ffc88a", "#ffd89a", "#ffe8b0"]);
      sceneLayer("grass", 0, 2, t * 8);
      const gy = PH - 22;
      // 遠くの工場
      factoryShape(220, gy, t, true);
      sceneLayer("grass", 1, 4);
      sceneGround("grass", gy);
      // タマゴをつかんで飛んでいくロケットン
      const q = (t * 0.35) % 1;
      const rx = -40 + q * 300, ry = 70 - q * 50 + Math.sin(t * 6) * 3;
      // つり下げたタマゴ
      ctx.fillStyle = "#5a5a6a";
      ctx.fillRect(Math.round(rx + 20), Math.round(ry + 18), 1, 8);
      drawEgg(rx + 20, ry + 36, Math.sin(t * 5) * 0.2);
      chr("rocketon", Math.floor(t * 8) % 2, rx, ry, true);
      // 地面で見上げる小さいトサカピヨ
      chr("piyo_small", Math.floor(t * 6) % 2, 40, gy - 20 - Math.abs(Math.sin(t * 8)) * 6);
      if (Math.floor(t * 4) % 2 === 0) A.drawText(ctx, "PIYO!?", 50, gy - 34, "#ff5a3a", { align: "center", outline: A.OUTLINE });
    },
    piyo(t) {
      sceneBands(["#5cb8ff", "#72c4ff", "#8ad0ff", "#a4dcff", "#bfe8ff"]);
      sceneLayer("grass", 0, 4, t * 6);
      sceneLayer("grass", 1, 4);
      const gy = PH - 22;
      sceneGround("grass", gy);
      // 泣きながら走ってくる トサカピヨ (左向き)
      const px = 250 - Math.min(1, t / 1.5) * 90;
      const hop = Math.abs(Math.sin(t * 10)) * 4;
      chr("piyo_big", Math.floor(t * 8) % 2, px, gy - 31 - hop);
      // なみだ
      for (let k = 0; k < 3; k++) {
        const q = (t * 2 + k / 3) % 1;
        ctx.fillStyle = "#6ac8ff";
        ctx.fillRect(Math.round(px + 6 + q * 18), Math.round(gy - 26 - hop - Math.sin(q * Math.PI) * 10 + q * 14), 2, 3);
      }
      // ポポ (びっくり)
      ctx.drawImage(A.popoFrame("idle"), 80, gy - 30);
      if (t > 1.2 && Math.floor(t * 3) % 2 === 0) A.drawText(ctx, "!", 106, gy - 44, "#ffd23a", { outline: A.OUTLINE, scale: 2 });
    },
    wani(t) {
      sceneBands(["#ff9a6a", "#ffb07a", "#ffc88a", "#ffe0a0", "#fff0c0"]);
      ctx.fillStyle = "#fff6c0"; // 朝日
      ctx.beginPath(); ctx.arc(PW / 2, PH - 26, 34, 0, Math.PI * 2); ctx.fill();
      sceneLayer("grass", 0, 2, t * 12);
      sceneLayer("grass", 1, 4, t * 40);
      const gy = PH - 22;
      const ts = tilesets.grass;
      const off = Math.floor(t * 90) % TILE; // ワニカーで走っている感じに地面を流す
      for (let x = -off; x < PW; x += TILE) { ctx.drawImage(ts.groundTop, x, gy); ctx.drawImage(ts.ground, x, gy + TILE); }
      const bump = Math.floor(t * 8) % 2;
      const x = PW / 2 - 40;
      // ワニカー (1.5 倍) の背中にポポ
      ctx.drawImage(A.popoFrame("right1"), x + 10, gy - 40 - 23 - bump);
      chr("wanicar", Math.floor(t * 8) % 2, x, gy - 40 - bump, true, 1.5);
      for (let k = 0; k < 3; k++) puffDot(x - 6 - k * 10 - ((t * 60) % 10), gy - 6 - k * 2);
      // うしろから ついてくる 小さいトサカピヨ
      chr("piyo_small", Math.floor(t * 8) % 2, x - 40, gy - 20 - Math.abs(Math.sin(t * 9)) * 8, true);
      if (Math.floor(t * 2) % 2 === 0) A.drawText(ctx, "GO!", PW / 2 + 70, 20, "#ff69b4", { align: "center", outline: A.OUTLINE, scale: 3 });
    },
  });
  function puffDot(x, y) {
    ctx.fillStyle = "rgba(255,255,255,0.8)";
    ctx.fillRect(Math.round(x), Math.round(y), 4, 4);
  }

  function drawPrologue() {
    const pr = game.prologue;
    const PAGES = pr.pages;
    const page = PAGES[pr.page];
    ctx.fillStyle = "#1a1030";
    ctx.fillRect(0, 0, W, H);
    // 紙芝居の木の枠
    ctx.fillStyle = "#3a2010";
    ctx.fillRect(PX - 10, PY - 8, PW + 20, PH + 16);
    ctx.fillStyle = "#a86a3a";
    ctx.fillRect(PX - 8, PY - 6, PW + 16, PH + 12);
    ctx.fillStyle = "#d8985a";
    ctx.fillRect(PX - 8, PY - 6, PW + 16, 2);
    ctx.fillStyle = "#5a3418";
    ctx.fillRect(PX - 2, PY - 2, PW + 4, PH + 4);
    // 絵 (めくるときは右からスライドしてくる)
    const ease = pr.slide * pr.slide;
    const slideX = Math.round(ease * PW);
    ctx.save();
    ctx.beginPath();
    ctx.rect(PX, PY, PW, PH);
    ctx.clip();
    if (slideX > 0 && pr.page > 0) {
      ctx.save();
      ctx.translate(PX + slideX - PW, PY);
      SCENES[PAGES[pr.page - 1].scene](game.modeTime);
      ctx.restore();
    }
    ctx.translate(PX + slideX, PY);
    SCENES[page.scene](pr.t);
    ctx.restore();
    // 文章
    const ty = PY + PH + 12;
    ctx.fillStyle = "#0c0818";
    ctx.fillRect(PX - 10, ty - 2, PW + 20, H - ty - 4);
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(PX - 9, ty - 1, PW + 18, 1);
    ctx.fillRect(PX - 9, H - 7, PW + 18, 1);
    const chars = Array.from(page.text);
    const shown = chars.slice(0, Math.floor(pr.t * 20)).join("");
    ctx.font = PRO_FONT;
    ctx.textBaseline = "top";
    ctx.textAlign = "left";
    shown.split("\n").forEach((line, i) => {
      ctx.fillStyle = A.OUTLINE;
      ctx.fillText(line, PX + 1, ty + 5 + i * 15);
      ctx.fillStyle = "#ffffff";
      ctx.fillText(line, PX, ty + 4 + i * 15);
    });
    const done = pr.t * 20 >= chars.length;
    if (done && Math.floor(game.modeTime * 3) % 2 === 0) {
      A.drawText(ctx, pr.page < PAGES.length - 1 ? "NEXT >" : pr.fromVillage ? "おわり" : "START!", PX + PW + 4, H - 17, "#ffd23a", { align: "right", outline: A.OUTLINE });
    }
    A.drawText(ctx, `${pr.page + 1}/${PAGES.length}`, PX + PW + 4, ty + 4, "#8a80b0", { align: "right" });
    A.drawText(ctx, "START: SKIP", PX - 4, H - 16, "#8a80b0");
  }

  function drawTitle() {
    if (!L || !L.titleDemo) {
      loadLevel(0, false);
      L.titleDemo = true;
    }
    L.cam = (game.modeTime * 20) % (L.cols * TILE - W);
    drawBackground();
    drawTiles();
    dim(0.25);
    const o = { outline: A.OUTLINE, align: "center" };
    A.drawText(ctx, "SUPER", W / 2, 24, "#ffd23a", { ...o, scale: 2 });
    // POPO LAND と、となりに 金いろの 「Ⅱ」
    const lx = Math.round((W - (212 + 16 + 24)) / 2);
    A.drawText(ctx, "POPO LAND", lx, 44, "#ff69b4", { outline: A.OUTLINE, scale: 4 });
    drawTitleII(lx + 228, 44);
    // ぴょんぴょん跳ねるポポ
    const bounce = Math.abs(Math.sin(game.modeTime * 3)) * 18;
    const frame = bounce > 10 ? "jump" : "idle";
    ctx.drawImage(A.popoFrame(frame), W / 2 - 32, 150 - 64 - bounce + 20, 64, 64);
    if (Math.floor(game.modeTime * 2) % 2 === 0) {
      A.drawText(ctx, matchMedia("(pointer: coarse)").matches ? "TAP A TO START" : "PRESS SPACE / ENTER", W / 2, 160, "#ffffff", o);
    }
    A.drawText(ctx, "HI " + pad(hiScore, 6), W / 2, 178, "#ffd23a", o);
    A.drawText(ctx, "6 STAGES: HILLS POCHI KABE SKY KING UFO", W / 2, 204, "#ffffff", o);
  }

  // タイトルの 「Ⅱ」: ローマ数字の 2 (上下が つながった 形)。金いろで、ときどき キラッと 光る
  const TITLE_II = ["######", ".#..#.", ".#..#.", ".#..#.", ".#..#.", ".#..#.", "######"];
  function drawTitleII(x, y) {
    const S = 4;
    const cell = (col, ox, oy, rowCol) => {
      TITLE_II.forEach((row, ry) => [...row].forEach((c, rx) => {
        if (c !== "#") return;
        ctx.fillStyle = rowCol ? rowCol(ry) : col;
        ctx.fillRect(x + rx * S + ox, y + ry * S + oy, S, S);
      }));
    };
    for (const [ox, oy] of [[-1, 0], [1, 0], [0, -1], [0, 1], [1, 1], [-1, 1], [1, -1], [-1, -1]]) cell(A.OUTLINE, ox * S, oy * S);
    cell(null, 0, 0, (ry) => (ry === 0 ? "#fff2b0" : ry === 6 ? "#e0a020" : "#ffd23a"));
    // キラッ
    const k = (game.modeTime * 1.2) % 3;
    if (k < 0.5) {
      const r = Math.round(6 * Math.sin((k / 0.5) * Math.PI));
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(x + 22 - r, y + 2, r * 2 + 1, 1);
      ctx.fillRect(x + 22, y + 2 - r, 1, r * 2 + 1);
    }
  }

  function drawIntro() {
    ctx.fillStyle = "#0c0818";
    ctx.fillRect(0, 0, W, H);
    const o = { align: "center" };
    A.drawText(ctx, "WORLD " + L.name, W / 2, 62, "#ffffff", { ...o, scale: 2 });
    A.drawText(ctx, L.title, W / 2, 86, "#ffd23a", o);
    ctx.drawImage(A.popoFrame("idle"), W / 2 - 40, 108);
    A.drawText(ctx, "×  " + game.lives, W / 2 + 14, 122, "#ffffff", o);
    if (game.checkpoint !== null) A.drawText(ctx, "CHECKPOINT", W / 2, 160, "#9aff6a", o);
    A.drawText(ctx, "SCORE " + pad(game.score, 6), W / 2, 190, "#ffffff", o);
  }

  function drawGameOver() {
    ctx.fillStyle = "#0c0818";
    ctx.fillRect(0, 0, W, H);
    const o = { align: "center" };
    A.drawText(ctx, "GAME OVER", W / 2, 80, "#ff6a6a", { ...o, scale: 3 });
    ctx.drawImage(A.popoFrame("crouch"), W / 2 - 16, 112);
    if (game.modeTime > 1.5 && Math.floor(game.modeTime * 2) % 2 === 0) A.drawText(ctx, "CONTINUE? PRESS START", W / 2, 162, "#ffffff", o);
    A.drawText(ctx, "HI " + pad(hiScore, 6), W / 2, 190, "#ffd23a", o);
  }

  function drawEnding() {
    drawBackground();
    drawTiles();
    drawParticles();
    dim(0.35);
    const o = { align: "center", outline: A.OUTLINE };
    A.drawText(ctx, "CONGRATULATIONS!", W / 2, 40, "#ffd23a", { ...o, scale: 2 });
    A.drawText(ctx, "POPO SAVED POPO LAND!", W / 2, 68, "#ffffff", o);
    const hop = Math.abs(Math.sin(game.modeTime * 4)) * 16;
    ctx.drawImage(A.popoFrame(hop > 8 ? "jump" : "idle"), W / 2 - 32, 82 - hop + 16, 64, 64);
    A.drawText(ctx, "SCORE " + pad(game.score, 6), W / 2, 160, "#ffffff", o);
    A.drawText(ctx, "HI " + pad(hiScore, 6), W / 2, 174, "#ffd23a", o);
    // つづきは ワールド 2
    ctx.font = PRO_FONT; ctx.textBaseline = "top"; ctx.textAlign = "center";
    ctx.fillStyle = A.OUTLINE; ctx.fillText("つづく… ふねで ポポ諸島へ!", W / 2 + 1, 193);
    ctx.fillStyle = "#ff9ad0"; ctx.fillText("つづく… ふねで ポポ諸島へ!", W / 2, 192);
    ctx.textAlign = "left";
  }

  function draw() {
    ctx.imageSmoothingEnabled = false;
    switch (game.mode) {
      case "title": drawTitle(); return;
      case "prologue": drawPrologue(); return;
      case "movie": movie.draw(); return;
      case "movieOnly":
        ctx.fillStyle = "#0c0814"; ctx.fillRect(0, 0, W, H); ctx.drawImage(A.popoFrame("idle", "normal", null), W / 2 - 32, 50, 64, 64);
        ctx.font = PRO_FONT; ctx.textBaseline = "top"; ctx.textAlign = "center"; ctx.fillStyle = "#ffe86a"; ctx.fillText("がめんを タップか A で ムービーが はじまるポ!", W / 2, 134); ctx.textAlign = "left";
        return;
      case "intro": drawIntro(); return;
      case "gameover": drawGameOver(); return;
      case "ending": drawEnding(); return;
      case "map": worldMap.draw(); travel.hint(); return;
      case "beach": beachMap.draw(); travel.hint(); return;
      case "snow": snowMap.draw(); travel.hint(); return;
      case "desert": desertMap.draw(); travel.hint(); return;
      case "travel": travel.draw(); return;
      case "world5": case "world6": case "world7": case "world8": case "world9": maps2[Number(game.mode.slice(5))].draw(); if (game.mode < "world8") travel.hint(); return;
      case "village": village.draw(); return;
      case "harbor": harbor.draw(); return;
      case "sekisho": sekisho.draw(); return;
      case "kumo": kumomura.draw(); return;
      case "mori": morimura.draw(); return;
      case "yuki": yukimura.draw(); return;
      case "suna": sunamachi.draw(); return;
      case "shiro": shiro.draw(); return;
    }
    drawWorld();
    drawHUD();
    if (L) drawBossHud();
    if (game.paused) {
      dim(0.5);
      A.drawText(ctx, "PAUSE", W / 2, H / 2 - 8, "#ffffff", { align: "center", scale: 2 });
    }
    if (game.mode === "play" && game.modeTime < 1.2) {
      A.drawText(ctx, L.title, W / 2, 48, "#ffffff", { align: "center", outline: A.OUTLINE });
    }
    if (game.mode === "goal" && (game.goalPhase === "mission" || (game.goalPhase === "tally" && L.bake && L.bake.mission))) {
      const sc = game.goalPhase === "mission" ? Math.min(1, game.modeTime * 3) : 1;
      if (sc > 0.3) A.drawText(ctx, "MISSION CLEAR!", W / 2, 40, game.frame % 16 < 8 ? "#ffd23a" : "#fff6a0", { align: "center", outline: A.OUTLINE, scale: 2 });
    } else if (game.mode === "goal" && game.goalPhase === "tally") {
      A.drawText(ctx, "COURSE CLEAR!", W / 2, 64, "#ffd23a", { align: "center", outline: A.OUTLINE, scale: 2 });
    }
  }

  // ------------------------------------------------------------ ループ
  let last = performance.now();
  let acc = 0;
  function frame(now) {
    acc += Math.min(0.1, (now - last) / 1000);
    last = now;
    while (acc >= STEP) {
      update(STEP);
      acc -= STEP;
    }
    draw();
    requestAnimationFrame(frame);
  }

  // ------------------------------------------------------------ 画面サイズ (整数倍で拡大してドットをくっきり)
  function fit() {
    const wrap = canvas.parentElement;
    const availW = wrap.clientWidth;
    const touch = document.body.classList.contains("is-touch");
    const landscape = touch && matchMedia("(orientation: landscape) and (max-height: 500px)").matches;
    const top = wrap.getBoundingClientRect().top + window.scrollY;
    let w = availW;
    let availH = window.innerHeight - top - 24;
    if (landscape) {
      // 左の十字キーと右の A/B の間に収める
      const left = document.querySelector(".dpad").getBoundingClientRect().right;
      const right = document.querySelector(".ab").getBoundingClientRect().left;
      w = Math.min(availW, right - left - 20);
      availH = window.innerHeight - 16;
    } else if (touch) {
      // 下のボタンの分 (最低 260px) をあけておく
      const pad = document.getElementById("touch");
      availH = window.innerHeight - top - Math.max(260, pad.offsetHeight) - 8;
    }
    let s = Math.min(w / W, Math.max(availH, 160) / H);
    if (s >= 2) s = Math.floor(s);
    canvas.style.width = `${Math.floor(W * s)}px`;
    canvas.style.height = `${Math.floor(H * s)}px`;
  }

  // 画面タップでもタイトル・ゲームオーバー・エンディングを進められる
  canvas.addEventListener("pointerdown", () => { tapped = true; Snd.unlock(); });
  // iPhone は「指を離した瞬間」の操作でないと音を出す許可が出ないことがあるので、そこでも音を有効にする
  for (const ev of ["touchend", "pointerup", "click", "keydown"]) {
    document.addEventListener(ev, () => Snd.unlock(), { passive: true });
  }

  Input.on((what) => {
    Snd.unlock();
    if (what === "mute") Snd.toggleMute();
  });
  Input.setupTouch(document.getElementById("touch"));
  if (matchMedia("(pointer: coarse)").matches) document.body.classList.add("is-touch");

  // iPhone Safari はダブルタップやピンチで画面を拡大してしまうので止める
  let lastTouchEnd = 0;
  document.addEventListener("touchend", (e) => {
    const now = Date.now();
    if (now - lastTouchEnd < 350 && !e.target.closest("a, button")) e.preventDefault();
    lastTouchEnd = now;
  }, { passive: false });
  document.addEventListener("dblclick", (e) => e.preventDefault(), { passive: false });
  for (const type of ["gesturestart", "gesturechange"]) {
    document.addEventListener(type, (e) => e.preventDefault(), { passive: false });
  }
  window.addEventListener("resize", fit);
  window.addEventListener("orientationchange", () => setTimeout(fit, 250));
  fit();

  const muteBtn = document.getElementById("mute");
  if (muteBtn) {
    const label = () => { muteBtn.textContent = Snd.muted ? "🔇 音オフ" : "🔊 音オン"; };
    label();
    muteBtn.addEventListener("click", () => { Snd.unlock(); Snd.toggleMute(); label(); muteBtn.blur(); });
    Input.on((w) => { if (w === "mute") label(); });
  }

  // デバッグ・テスト用
  window.PopoGame = { game, travel, travelTo, get level() { return L; }, get player() { return player; }, harbor, sekisho, openSekisho, sunamachi, openSunamachi, yukimura, openYukimura, kumomura, openKumomura, morimura, openMorimura, shiro, openShiro, senya, movie, beachMap, snowMap, desertMap, maps2, openWorld, openBeach, openSnow, openDesert, newGame, loadLevel, update, draw };

  // ムービーだけ みる: ?movie=biruEnd (または window.POPO_MOVIE)
  const only = window.POPO_MOVIE || new URLSearchParams(location.search).get("movie");
  if (only && movie.has(only)) { game.movieOnly = only; game.mode = "movieOnly"; game.modeTime = 0; }

  requestAnimationFrame(frame);
})();
