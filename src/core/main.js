// ブラウザで動かす入り口: ファイルを読み込み、タイトル → ステージ → クリアの順に進める。
// URL のオプション:
//   ?stage=stage-01   そのステージだけを遊ぶ (playlist に入っていなくてもよい。ステージ職人の確認用)
//   ?bot=1            自動プレイ (テスト用)
// 持ち主: 統合係 (roles/director.md)
(() => {
  "use strict";

  const P = window.Popo;
  const C = P.contracts;
  const params = new URLSearchParams(location.search);
  const only = params.get("stage");
  const useBot = params.get("bot") === "1";

  const canvas = document.getElementById("game");
  const renderer = P.render.createRenderer(canvas);
  const d = renderer.draw;

  const game = {
    scene: "loading", // loading | title | play | pause | ending
    sceneT: 0,
    order: [],
    index: 0,
    world: null,
    bot: null,
    ready: false,
    totalCoins: 0,
  };
  window.__popo = { game, errors: P.errors, problems: P.problems };
  window.addEventListener("error", (e) => P.report(`${e.message} (${(e.filename || "").split("/").pop()}:${e.lineno})`));

  // ---------------------------------------------------------------- 読み込み
  function loadScript(src) {
    return new Promise((resolve) => {
      const s = document.createElement("script");
      s.src = src;
      s.onload = () => resolve(true);
      s.onerror = () => { P.report(`${src} が読み込めません`); resolve(false); };
      P.currentFile = src;
      document.body.appendChild(s);
    });
  }

  async function boot() {
    for (const f of P.manifest || []) await loadScript(f);
    const ids = only ? [only] : (P.playlist || []);
    for (const id of ids) {
      if (!P.stages[id]) await loadScript(`src/stages/${id}.js`);
    }
    P.currentFile = null;
    game.order = ids.filter((id) => {
      const def = P.stages[id];
      if (!def) return false;
      const v = C.validateStage(def, { actorTypes: Object.keys(P.actors) });
      v.errors.forEach((m) => P.report(`${id}: ${m}`));
      return v.errors.length === 0;
    });
    game.ready = true;
    if (!game.order.length) setScene("title");
    else if (only || useBot) startStage(0);
    else setScene("title");
  }

  // ---------------------------------------------------------------- 場面
  function setScene(s) {
    game.scene = s;
    game.sceneT = 0;
  }

  function startStage(i) {
    game.index = i;
    const def = P.stages[game.order[i]];
    game.world = P.world.createWorld(def);
    game.bot = useBot ? P.bot.createBot() : null;
    P.call("audio", "music", def.music || null);
    setScene("play");
  }

  // ---------------------------------------------------------------- 入力 (操作・画面係の input サービス。なければ最低限のキーボード)
  const fallbackKeys = {};
  const fallbackPrev = {};
  const KEYS = { ArrowLeft: "left", ArrowRight: "right", ArrowUp: "up", ArrowDown: "down", Space: "jump", KeyZ: "jump", KeyX: "run", Enter: "start" };
  window.addEventListener("keydown", (e) => { if (KEYS[e.code]) { fallbackKeys[KEYS[e.code]] = true; e.preventDefault(); } });
  window.addEventListener("keyup", (e) => { if (KEYS[e.code]) fallbackKeys[KEYS[e.code]] = false; });

  function readInput() {
    const s = P.call("input", "poll");
    if (s) return s;
    const out = { pressed: {} };
    for (const b of ["left", "right", "up", "down", "jump", "run", "start"]) {
      out[b] = !!fallbackKeys[b];
      out.pressed[b] = out[b] && !fallbackPrev[b];
      fallbackPrev[b] = out[b];
    }
    return out;
  }

  // ---------------------------------------------------------------- 1 フレーム
  function update(dt) {
    game.sceneT += dt;
    const input = readInput();
    if (input.pressed.start || input.pressed.jump) P.call("audio", "unlock");

    if (game.scene === "title") {
      if (game.order.length && (input.pressed.start || input.pressed.jump)) startStage(0);
      return;
    }
    if (game.scene === "ending") {
      if (game.sceneT > 1 && (input.pressed.start || input.pressed.jump)) setScene("title");
      return;
    }
    if (game.scene === "pause") {
      if (input.pressed.start) setScene("play");
      return;
    }
    if (game.scene !== "play") return;
    if (input.pressed.start && !useBot) {
      setScene("pause");
      return;
    }

    const w = game.world;
    P.world.step(w, game.bot ? game.bot(w, dt) : input, dt);
    for (const e of w.events) P.call("audio", "play", e.name);
    w.events.length = 0;

    if (w.state === "clear" && w.stateT > 3) {
      game.totalCoins += w.coins;
      if (only || useBot) startStage(game.index);
      else if (game.index + 1 < game.order.length) startStage(game.index + 1);
      else {
        P.call("audio", "music", null);
        setScene("ending");
      }
    }
  }

  function draw() {
    if (game.scene === "loading") {
      d.rect(0, 0, d.W, d.H, "#1a1030");
      d.text("LOADING...", d.W / 2, d.H / 2, "#ffffff", "center");
      return;
    }
    if (game.scene === "title") {
      const done = P.call("ui", "title", d, { t: game.sceneT, stages: game.order.length });
      if (!done) {
        d.rect(0, 0, d.W, d.H, "#1a1030");
        d.text("SUPER POPO LAND II", d.W / 2, 70, "#ff69b4", "center", 16);
        d.text(game.order.length ? "PRESS START" : "ステージがありません (src/playlist.js)", d.W / 2, 140, "#ffffff", "center");
      }
      return;
    }
    if (game.scene === "ending") {
      const done = P.call("ui", "ending", d, { t: game.sceneT, coins: game.totalCoins });
      if (!done) {
        d.rect(0, 0, d.W, d.H, "#1a1030");
        d.text("THANK YOU FOR PLAYING!", d.W / 2, 100, "#ffffff", "center", 12);
      }
      return;
    }
    renderer.drawWorld(game.world);
    if (game.world.state === "clear") P.call("ui", "clear", d, game.world);
    if (game.scene === "pause" && !P.call("ui", "pause", d, game.world)) {
      d.rect(0, d.H / 2 - 12, d.W, 24, "rgba(0,0,0,0.6)");
      d.text("PAUSE", d.W / 2, d.H / 2 - 4, "#ffffff", "center");
    }
  }

  // ---------------------------------------------------------------- ループ (1/60 秒ずつ進める)
  const STEP = 1 / 60;
  let acc = 0;
  let last = performance.now();
  function frame(now) {
    acc += Math.min(0.1, (now - last) / 1000);
    last = now;
    while (acc >= STEP) {
      try {
        update(STEP);
      } catch (e) {
        P.report(`update: ${e.message}`);
      }
      acc -= STEP;
    }
    try {
      draw();
    } catch (e) {
      P.report(`draw: ${e.message}`);
    }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
  boot();
})();
