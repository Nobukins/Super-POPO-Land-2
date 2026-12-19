// 「スタートからゴールまで届きそうか」をマス目だけで大まかに調べる。
// ジャンプで届く高さ・幅は contracts.js の PHYS から決めた控えめな目安。敵は考えない。
// 持ち主: 統合係 (roles/director.md)
(() => {
  "use strict";

  const root = typeof window !== "undefined" ? window : globalThis;
  const P = root.Popo;
  const C = P.contracts;

  // 上に h マス登るジャンプで、横に何マスまで行けるか (走っている前提の目安)
  const REACH_UP = { 0: 4, 1: 4, 2: 4, 3: 3, 4: 2 };
  const MAX_UP = 4;

  function analyze(stageDef) {
    const st = C.parseStage(stageDef);
    const g = st.grid;
    const at = (x, y) => (x < 0 || x >= st.w ? "X" : y < 0 ? "." : y >= st.h ? "." : g[y][x]);
    const free = (x, y) => !C.SOLID.has(at(x, y)) && !C.HAZARD.has(at(x, y));
    const ground = (x, y) => C.SOLID.has(at(x, y)) || C.ONE_WAY.has(at(x, y));
    // (x, y) に立てる = 足の下 (y+1) が床で、体の 2 マスが空いている
    const stand = (x, y) => y >= 1 && y < st.h - 1 && free(x, y) && free(x, y - 1) && ground(x, y + 1);

    const key = (x, y) => y * st.w + x;
    const seen = new Uint8Array(st.w * st.h);
    const queue = [];
    let farthest = st.start.x;
    const push = (x, y) => {
      if (x < 0 || x >= st.w || y < 0 || y >= st.h) return;
      if (!stand(x, y) || seen[key(x, y)]) return;
      seen[key(x, y)] = 1;
      queue.push([x, y]);
    };
    // 落ちた先 (x の列を下に見て最初に立てる所)
    const landBelow = (x, y) => {
      for (let yy = y; yy < st.h - 1; yy++) {
        if (!free(x, yy)) return;
        if (stand(x, yy)) { push(x, yy); return; }
      }
    };
    // 横に移動する間、体が通れるか (高い方の段で見る)
    // 跳んでいる間に体が通る段 (y と y-1) が空いているか。lift=1 なら 1 段上を通る (トゲや穴を跳び越えるとき)
    const pathClear = (x0, x1, y, lift = 0) => {
      const s = Math.sign(x1 - x0);
      for (let x = x0 + s; x !== x1; x += s) if (!free(x, y - lift) || !free(x, y - 1 - lift)) return false;
      return true;
    };

    // 新しい動き (stage.moves) があれば、その動きで行ける所も足す
    const extra = (stageDef.moves || []).map((id) => P.moves && P.moves[id]).filter((m) => m && m.reach)
      .map((m) => m.reach({ at, free, ground, stand, push, st }));

    let sy = st.start.y;
    while (sy < st.h - 1 && !stand(st.start.x, sy)) sy++;
    push(st.start.x, sy);

    while (queue.length) {
      const [x, y] = queue.shift();
      farthest = Math.max(farthest, x);
      if (st.goalX != null && x >= st.goalX) return { reachable: true, farthest: x };
      for (const fn of extra) fn(x, y);
      for (const d of [-1, 1]) {
        push(x + d, y);
        if (free(x + d, y) && free(x + d, y - 1)) for (const k of [1, 2, 3]) landBelow(x + d * k, y);
      }
      // ジャンプ: 頭の上に空きがいる
      let headroom = 0;
      while (headroom < MAX_UP + 1 && free(x, y - 2 - headroom)) headroom++;
      for (let up = 1; up <= Math.min(MAX_UP, headroom); up++) {
        for (let dx = 1; dx <= REACH_UP[up]; dx++) {
          for (const d of [-1, 1]) {
            const tx = x + d * dx;
            const ty = y - up;
            if (pathClear(x, tx, ty)) push(tx, ty);
          }
        }
      }
      // 同じ高さ・下の段へのジャンプ (穴を飛び越える)
      if (headroom >= 2) {
        for (let dx = 2; dx <= 6; dx++) {
          for (const d of [-1, 1]) {
            const tx = x + d * dx;
            if (!pathClear(x, tx, y, 1)) continue;
            for (let down = 0; down <= 6; down++) {
              if (dx > REACH_UP[0] + Math.min(down, 2)) continue;
              push(tx, y + down);
            }
          }
        }
      }
    }
    return { reachable: false, farthest };
  }

  P.reach = { analyze };
})();
