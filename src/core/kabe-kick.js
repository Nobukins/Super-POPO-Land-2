// ポポの新しい動き「かべキック」。
//   - 空中で壁にふれている時にジャンプ → 壁をけって反対側へ跳ぶ
//   - 空中で壁の方へレバーを入れていると、ずるずる ゆっくりすべり落ちる (かべずり)
// ステージが moves: ["kabe-kick"] と書いた時だけ使える (ほかのステージの手ざわりは変わらない)。
// 動き (world.js)・届くかの計算 (reach.js)・ボット (bot.js) から、ここにある関数が呼ばれる。
// 持ち主: 統合係 (roles/director.md)
(() => {
  "use strict";

  const root = typeof window !== "undefined" ? window : globalThis;
  const P = root.Popo;
  const C = P.contracts;
  const T = C.TILE;
  P.moves = P.moves || {};

  const K = {
    kickUp: 400,      // けった時の上向きの速さ (ふつうのジャンプは 410)
    kickSide: 175,    // けった時の横向きの速さ
    lock: 0.16,       // けってから、壁の方へのレバーを効かなくする秒数 (同じ壁にすぐ戻らないように)
    slide: 95,        // かべずりの時の落ちる速さの上限
    grace: 0.09,      // 壁から少しはなれても、まだけれる秒数
  };

  // ポポの横 (side = -1 左 / 1 右) が壁か。体の真ん中と上のほうの 2 か所で見る
  function wallSide(world, p) {
    const solidAt = (px, py) => C.SOLID.has(P.world.tileAt(world, Math.floor(px / T), Math.floor(py / T)));
    for (const side of [1, -1]) {
      const px = side > 0 ? p.x + p.w + 0.5 : p.x - 0.5;
      if (px < 0 || px >= world.stage.w * T) continue; // ステージの端はけれない
      if (solidAt(px, p.y + p.h * 0.5) && solidAt(px, p.y + 5)) return side;
    }
    return 0;
  }

  function dust(world, p, side, life = 0.3) {
    const x = side > 0 ? p.x + p.w : p.x;
    world.effects.push({ kind: "dust", x, y: p.y + p.h * 0.5 + (Math.random() * 8 - 4), side, t: 0, life });
  }

  P.moves["kabe-kick"] = {
    name: "かべキック",
    K,
    wallSide,

    // レバーの入力を少し変える (けった直後は壁の方へのレバーを無視)
    input(world, p, input) {
      if (!(p.kickLock > 0)) return input;
      const toward = p.kickFrom;
      if ((toward > 0 && input.right) || (toward < 0 && input.left)) {
        return { ...input, right: toward > 0 ? false : input.right, left: toward < 0 ? false : input.left };
      }
      return input;
    },

    // 重力をかけたあと、横に動く前に呼ばれる
    air(world, p, input, dt, h) {
      p.kickLock = Math.max(0, (p.kickLock || 0) - dt);
      p.wallGrace = Math.max(0, (p.wallGrace || 0) - dt);
      p.sliding = false;
      if (p.onGround && !h.jumped) {
        p.wallGrace = 0;
        return;
      }
      if (h.jumped) return; // 地面からのジャンプが先
      const side = wallSide(world, p);
      if (side) {
        p.wallGrace = K.grace;
        p.lastWall = side;
      }
      const wall = side || (p.wallGrace > 0 ? p.lastWall : 0);
      if (wall && p.buffer > 0) {
        // けった!
        p.vy = -K.kickUp;
        p.vx = -wall * K.kickSide;
        p.facing = -wall;
        p.buffer = 0;
        p.wallGrace = 0;
        p.kickLock = K.lock;
        p.kickFrom = wall;
        p.kicks = (p.kicks || 0) + 1;
        world.stats.jumps++;
        world.stats.kicks = (world.stats.kicks || 0) + 1;
        for (let i = 0; i < 4; i++) dust(world, p, wall, 0.35);
        h.emit("jump", { move: "kabe-kick" });
        return;
      }
      const dir = (input.right ? 1 : 0) - (input.left ? 1 : 0);
      if (side && dir === side && p.vy > 0) {
        // かべずり
        p.sliding = true;
        p.facing = -side;
        if (p.vy > K.slide) p.vy = K.slide;
        p.slideT = (p.slideT || 0) + dt;
        if (p.slideT > 0.09) {
          p.slideT = 0;
          dust(world, p, side, 0.25);
        }
      }
    },

    // 見た目の向き (けった直後は、けった方と反対を向く)
    anim(world, p) {
      if (p.sliding) p.anim = "wall";
      else if (!p.onGround && p.kickLock > 0) p.facing = -p.kickFrom;
    },

    // ---------------------------------------------------------- 届くかの計算 (reach.js から)
    // 壁にはりついた所 (x, y, side) を点にして、けって行ける所をたどる。控えめな目安。
    reach(ctx) {
      const { at, free, stand, push, st } = ctx;
      const solid = (x, y) => C.SOLID.has(at(x, y));
      const seen = new Set();
      const onWall = (x, y, s) => y >= 1 && y < st.h - 1 && free(x, y) && free(x, y - 1) && solid(x + s, y) && solid(x + s, y - 1);
      // (x0, y0) から (x1, y1) へ、上るなら先に上ってから横、下るなら先に横から下る道が空いているか
      const clearPath = (x0, y0, x1, y1) => {
        const lo = Math.min(x0, x1), hi = Math.max(x0, x1);
        const okCol = (x, a, b) => { for (let y = Math.min(a, b); y <= Math.max(a, b); y++) if (!free(x, y)) return false; return true; };
        if (y1 <= y0) {
          if (!okCol(x0, y1 - 1, y0)) return false;
          for (let x = lo; x <= hi; x++) if (!okCol(x, y1 - 1, y1)) return false;
        } else {
          for (let x = lo; x <= hi; x++) if (!okCol(x, y0 - 1, y0)) return false;
          if (!okCol(x1, y0 - 1, y1)) return false;
        }
        return true;
      };
      const queue = [];
      const addWall = (x, y, s) => {
        const k = `${x},${y},${s}`;
        if (seen.has(k) || !onWall(x, y, s)) return;
        seen.add(k);
        queue.push([x, y, s]);
      };
      const drain = () => {
        while (queue.length) {
          const [x, y, s] = queue.shift();
          // すべり落ちる
          addWall(x, y + 1, s);
          for (let yy = y; yy < st.h - 1 && free(x, yy); yy++) if (stand(x, yy)) { push(x, yy); break; }
          // けって反対側へ: 横 4 マスまでなら 3 段上まで、遠くなるほど低い所まで
          const d = -s;
          const RISE = { 1: 3, 2: 3, 3: 3, 4: 3, 5: 3, 6: 2 };
          for (let dx = 1; dx <= 6; dx++) {
            for (let dy = -RISE[dx]; dy <= 4; dy++) {
              const tx = x + d * dx, ty = y + dy;
              if (!clearPath(x + d, y, tx, ty)) continue;
              if (stand(tx, ty)) push(tx, ty);
              addWall(tx, ty, d);
            }
          }
        }
      };
      // 立っている所から跳んで、壁にはりつく
      return function fromStand(x, y) {
        for (let up = -6; up <= 4; up++) {
          for (let dx = 0; dx <= (up > 0 ? 3 : 5); dx++) {
            for (const d of [-1, 1]) {
              const tx = x + d * dx, ty = y - up;
              if (!clearPath(x, y, tx, ty)) continue;
              addWall(tx, ty, d);
              addWall(tx, ty, -d);
            }
          }
        }
        drain();
      };
    },

    // ---------------------------------------------------------- ボット (bot.js から)
    // 空中で、頭より上まで続く壁にふれたらけって、反対の壁へ向かう。地面に着いたらふだんのボットに戻す。
    bot() {
      let steer = 0;
      let pressedLast = false;
      return function decide(world, dt) {
        const p = world.player;
        if (p.onGround) {
          steer = 0;
          pressedLast = false;
          return null;
        }
        const side = wallSide(world, p);
        const tile = (tx, ty) => P.world.tileAt(world, tx, ty);
        let press = false;
        if (side && !pressedLast && p.vy > -90) {
          const col = Math.floor((side > 0 ? p.x + p.w + 1 : p.x - 1) / T);
          const head = Math.floor(p.y / T);
          // 今いる高さより上まで壁が続いているなら、上るためにける
          const tall = C.SOLID.has(tile(col, head - 1)) || C.SOLID.has(tile(col, head));
          // 足もとに立てる床がすぐ下にないなら、落ちないようにける
          const foot = Math.floor((p.y + p.h + 1) / T);
          let floorNear = false;
          for (let k = 0; k <= 2; k++) {
            const ch = tile(Math.floor((p.x + p.w / 2) / T), foot + k);
            if (C.HAZARD.has(ch)) break;
            if (C.SOLID.has(ch) || C.ONE_WAY.has(ch)) { floorNear = true; break; }
          }
          if (tall || !floorNear) {
            press = true;
            steer = -side;
          }
        }
        pressedLast = press;
        if (!steer) return null;
        return {
          left: steer < 0, right: steer > 0, up: false, down: false, run: true,
          jump: press || p.vy < 0, pressed: { jump: press },
        };
      };
    },
  };
})();
