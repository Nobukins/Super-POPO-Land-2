// ポポランドII の「受付」。各担当のファイルは、ここにある register*/provide で自分の部品を登録する。
// どのファイルもほかの担当のファイルを直接呼ばない。つなぎ方は docs/contracts.md を見る。
// 持ち主: 統合係 (roles/director.md)
(() => {
  "use strict";

  const root = typeof window !== "undefined" ? window : globalThis;
  const P = root.Popo || (root.Popo = {});

  P.contractVersion = 1;
  P.stages = {};   // ステージ職人:   registerStage(def)
  P.actors = {};   // 敵・アイテム係: registerActor(id, def)
  P.sprites = {};  // 見た目係:       registerSprite(id, def)
  P.themes = {};   // 見た目係:       registerTheme(id, def)
  P.services = {}; // 音係 = audio, 操作・画面係 = input / ui
  P.problems = []; // 登録のときに見つかった問題 (チェックで表示する)

  function where() {
    return P.currentFile ? ` (${P.currentFile})` : "";
  }

  function put(kind, store, id, def) {
    if (typeof id !== "string" || !id) {
      P.problems.push(`${kind} の id がありません${where()}`);
      return;
    }
    if (!def || typeof def !== "object") {
      P.problems.push(`${kind} "${id}" の中身がありません${where()}`);
      return;
    }
    if (store[id]) P.problems.push(`${kind} "${id}" が 2 回登録されました${where()}`);
    def.id = id;
    def.file = P.currentFile || def.file || null;
    store[id] = def;
  }

  P.registerStage = (def) => put("stage", P.stages, def && def.id, def);
  P.registerActor = (id, def) => put("actor", P.actors, id, def);
  P.registerSprite = (id, def) => put("sprite", P.sprites, id, def);
  P.registerTheme = (id, def) => put("theme", P.themes, id, def);

  // 音・入力・画面などの「サービス」。同じ名前に何度 provide しても足し合わせになる。
  P.provide = (name, impl) => {
    P.services[name] = Object.assign(P.services[name] || {}, impl);
  };

  // サービスを呼ぶ。まだ誰も作っていなければ何もしない (ゲームは止めない)。
  P.call = (service, fn, ...args) => {
    const s = P.services[service];
    if (!s || typeof s[fn] !== "function") return undefined;
    try {
      return s[fn](...args);
    } catch (e) {
      P.report(`${service}.${fn} でエラー: ${e && e.message}`);
      return undefined;
    }
  };

  // 遊んでいる最中のエラーは画面を止めずに記録する (テストでは失敗として数える)
  P.errors = [];
  P.report = (msg) => {
    if (P.errors.length < 50) P.errors.push(msg);
    if (root.console) root.console.error("[popo]", msg);
  };

  // キャンバスの作り方。ブラウザでは本物、tools/ のチェックでは画像ファイルに書ける疑似キャンバスに差し替える。
  P.makeCanvas = P.makeCanvas || ((w, h) => {
    const c = root.document.createElement("canvas");
    c.width = w;
    c.height = h;
    return c;
  });
})();
