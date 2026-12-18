// 空の敵 (ポポUFO のシューティング面で出る)。絵はいまある グミ・トゲ を使う。
//   sora-gumi : なみの形にゆれながら左へ飛んでくるグミ。星 1 発でポン
//   sora-toge : ぷかぷかうかぶトゲの機雷。かたくて星 4 発。こわすとコイン 3 枚
//   gumi-hou  : 地面にすわって、ポポをねらって紫のタネをはくグミ。星 2 発
//   tane      : gumi-hou のタネ。星では消せないので、よける
// 星の弾で消えるかどうかは def.shootable (false なら消えない) と def.hp (何発でポンか) で決める。
// 持ち主: 敵・アイテム係 (roles/actor-designer.md)
(() => {
  "use strict";

  const P = window.Popo;
  const VIEW_W = 384;

  const offLeft = (a, api) => a.x + a.w < api.world.camX - 48;

  P.registerActor("sora-gumi", {
    name: "そらグミ",
    size: { w: 14, h: 14 },
    sprite: "gumi",
    frames: ["walk1", "walk2"],
    fps: 8,
    hp: 1,
    score: 100,
    stompable: false,
    harmful: true,
    init(a) {
      a.data.y0 = a.y;
    },
    update(a, api) {
      a.x -= 52 * api.dt;
      a.y = a.data.y0 + Math.sin(a.t * 3.2) * 18;
      a.flip = false;
      if (offLeft(a, api)) api.remove(a);
    },
  });

  P.registerActor("sora-toge", {
    name: "トゲきらい",
    size: { w: 14, h: 13 },
    sprite: "toge",
    frames: ["walk1", "walk2"],
    fps: 3,
    hp: 4,
    score: 300,
    stompable: false,
    harmful: true,
    init(a) {
      a.data.y0 = a.y;
    },
    update(a, api) {
      a.x -= 8 * api.dt;
      a.y = a.data.y0 + Math.sin(a.t * 2) * 5;
      if (offLeft(a, api)) api.remove(a);
    },
    // こわすとコインが 3 枚出る
    onShotDown(a, api) {
      api.addCoins(3);
      for (let i = 0; i < 3; i++) {
        api.world.effects.push({ kind: "coin", x: a.x - 8 + i * 8, y: a.y - 8 - i * 4, t: 0, life: 0.5 });
      }
    },
  });

  P.registerActor("gumi-hou", {
    name: "タネはきグミ",
    size: { w: 14, h: 14 },
    sprite: "gumi",
    frames: ["walk1"],
    hp: 2,
    score: 200,
    stompable: true,
    harmful: true,
    init(a) {
      a.data.cool = 1.0;
    },
    update(a, api) {
      api.fall(a);
      const p = api.player;
      a.flip = p.x > a.x;
      a.frame = a.data.cool < 0.25 ? "walk2" : "walk1";
      const onScreen = a.x < api.world.camX + VIEW_W - 12 && a.x > api.world.camX + 8;
      if (onScreen && p.x < a.x - 24) {
        a.data.cool -= api.dt;
        if (a.data.cool <= 0) {
          a.data.cool = 2.2;
          const s = api.spawn("tane", a.x, a.y);
          if (s) {
            s.x = a.x + 3;
            s.y = a.y - 2;
            const dx = p.x + p.w / 2 - (s.x + 4);
            const dy = p.y + p.h / 2 - (s.y + 4);
            const len = Math.hypot(dx, dy) || 1;
            s.vx = (dx / len) * 95;
            s.vy = (dy / len) * 95;
            s.awake = true;
          }
        }
      }
      if (offLeft(a, api)) api.remove(a);
    },
  });

  P.registerActor("tane", {
    name: "タネ",
    size: { w: 8, h: 8 },
    sprite: "tane",
    frames: ["a", "b"],
    fps: 8,
    shootable: false,
    stompable: false,
    harmful: true,
    update(a, api) {
      api.fly(a);
      const w = api.world;
      if (a.t > 6 || a.x < w.camX - 16 || a.x > w.camX + VIEW_W + 16 || a.y < -16 || a.y > 240) api.remove(a);
      else if (api.solidAt(a.x + 4, a.y + 4)) api.remove(a);
    },
  });
})();
