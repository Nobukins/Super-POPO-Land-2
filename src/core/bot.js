// テスト用の自動プレイ。右へ走り、壁・穴・トゲ・敵の手前でジャンプするだけの単純なボット。
// 「ボットでもクリアできる」は最低ラインで、面白さの判定ではない。面白さは人が遊んで決める。
// 使う場所: tools/check.mjs と、ブラウザで ?bot=1 を付けたとき。
// 持ち主: 統合係 (roles/director.md)
(() => {
  "use strict";

  const root = typeof window !== "undefined" ? window : globalThis;
  const P = root.Popo;
  const C = P.contracts;
  const T = C.TILE;

  function createBot() {
    let lastPress = false;
    let bestX = 0;
    let stuckT = 0;
    let holdUntil = null; // この高さ (足もと) まで上がったらジャンプボタンを離す
    let moveBots = null;  // 新しい動き (stage.moves) 用のボット。あればそちらを先に聞く

    return function decide(world, dt = 1 / 60) {
      if (!moveBots) moveBots = world.moves.filter((m) => m.bot).map((m) => m.bot());
      for (const mb of moveBots) {
        const out = mb(world, dt);
        if (out) return out;
      }
      const p = world.player;
      const tile = (tx, ty) => P.world.tileAt(world, tx, ty);
      const standable = (ch) => C.SOLID.has(ch) || C.ONE_WAY.has(ch);
      // 速いほど先を見る (段差の手前で早めに跳ぶと、壁にぶつかって減速しない)
      const front = Math.floor((p.x + p.w + 2 + Math.abs(p.vx) * 0.1) / T);
      const footRow = Math.floor((p.y + p.h + 1) / T);
      const bodyTop = Math.floor(p.y / T);
      const bodyBot = Math.floor((p.y + p.h - 1) / T);

      let want = false;
      let retreat = false;
      if (p.onGround) {
        holdUntil = null;
        for (let ty = bodyTop; ty <= bodyBot; ty++) {
          if (!C.SOLID.has(tile(front, ty))) continue;
          want = true;
          // 壁のてっぺんまでだけ跳ぶ (小さい段差は小さく跳ぶ)
          let top = ty;
          while (top > 0 && C.SOLID.has(tile(front, top - 1))) top--;
          holdUntil = top * T - 6;
          break;
        }
        // 足もとの 1〜2 マス先に床がない、またはトゲがある
        for (let k = 0; k <= 1; k++) {
          const ch = tile(front + k, footRow);
          if (!standable(ch) || C.HAZARD.has(tile(front + k, footRow - 1))) want = true;
        }
        // 頭の上 2 マス以内に天井があると、敵を跳び越えられない
        const headRow = Math.floor(p.y / T) - 1;
        const lowCeiling = [0, 1].some((k) => [front - 1, front, front + 1].some((tx) => C.SOLID.has(tile(tx, headRow - k))));
        for (const a of world.actors) {
          if (a.dead || a.def.harmful === false) continue;
          const dx = a.x - (p.x + p.w);
          if (Math.abs(a.y + a.h - (p.y + p.h)) >= 24) continue;
          if (lowCeiling && dx > -4 && dx < 72) retreat = true;
          else if (dx > -4 && dx < 44) want = true;
        }
        if (p.x > bestX + 4 || retreat) { bestX = Math.max(bestX, p.x); stuckT = 0; }
        else stuckT += dt;
        if (stuckT > 1.5) { want = true; stuckT = 0; holdUntil = null; }
      }

      const press = want && !lastPress;
      lastPress = want && p.onGround;
      return {
        left: retreat, right: !retreat, up: false, down: false, run: true,
        jump: press || (p.vy < 0 && (holdUntil == null || p.y + p.h > holdUntil)),
        pressed: { jump: press },
        bot: true, // 乗り物などが「ボットが動かしている」と分かるように
      };
    };
  }

  P.bot = { createBot };
})();
