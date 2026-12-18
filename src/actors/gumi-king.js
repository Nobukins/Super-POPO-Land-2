// グミキング: ポポランドII 最初のボス。3 回ふむとたおせて、出口のビリビリの柵が消える。
//
// 動きのくり返し (怒るほど速く、多く):
//   1. ぴょこぴょこ近づく          … 横からさわるとアウト。上からならふめる
//   2. しゃがんで力をためる (合図) … ここで身がまえる
//   3. ポポめがけて大ジャンプ       … 着地すると、しぶきが左右に走る (跳んでよける)
//   4. ぜえぜえ休む                … いちばんのふみどき
// 1 回ふむと色が変わる (みどり → オレンジ → あか)。あかになると大ジャンプが 2 連続になる。
// ふまれたあとは少しの間、白く光ってさわっても平気。
//
// このファイルで 4 つ登録する: gumi-king (ボス)、gumi-king-wave (しぶき)、gumi-king-gate (出口の柵)、gumi-king-coin (ごほうび)
// 柵は、同じステージで先に出てきたグミキングがたおれると消える (マップではボスを柵より左か上に置く)。
// 持ち主: 敵・アイテム係 (roles/actor-designer.md)
(() => {
  "use strict";

  const P = window.Popo;
  let lastFight = null; // いちばん新しく出てきたグミキングの戦い。柵はこれを見て消える

  const HP = 3;
  const sign = (v) => (v < 0 ? -1 : 1);
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const cx = (b) => b.x + b.w / 2;

  function setFrame(a, pose) {
    const d = a.data;
    if (d.inv > 0 && d.state !== "defeat" && Math.floor(d.inv * 14) % 2 === 0) {
      a.frame = "hurt";
      return;
    }
    a.frame = pose === "dead" || pose === "hurt" ? pose : `${pose}_${HP - d.hp}`;
  }

  function face(a, api) {
    a.flip = cx(api.player) > cx(a); // 絵は左向き。右を向くときに反転
  }

  // 横へ動く (戦う場所の中だけ)
  function moveX(a, vx, dt) {
    const d = a.data;
    a.x = clamp(a.x + vx * dt, d.minX, d.maxX);
  }

  function go(a, state, extra) {
    a.data.state = state;
    a.data.t = 0;
    Object.assign(a.data, extra || {});
  }

  function leapAt(a, api) {
    const d = a.data;
    const p = api.player;
    const mood = HP - d.hp;
    // ポポのいる所 (と少し先) をねらう。空にいる時間は約 0.62 秒
    const target = clamp(cx(p) + p.vx * 0.15 - a.w / 2, d.minX, d.maxX);
    a.vy = -600;
    d.vx = clamp((target - a.x) / 0.62, -300 - 40 * mood, 300 + 40 * mood);
    a.onGround = false;
    go(a, "leap");
    face(a, api);
  }

  function splash(a, api) {
    const d = a.data;
    const mood = HP - d.hp;
    api.emit("bump");
    for (const dir of [-1, 1]) {
      const w = api.spawn("gumi-king-wave", cx(a), a.y + a.h - 1);
      if (!w) continue;
      w.x = cx(a) - w.w / 2 + dir * (a.w / 2 - 4);
      w.y = a.y + a.h - w.h;
      w.dir = dir;
      w.flip = dir > 0;
      w.data.speed = 105 + 30 * mood;
      w.data.minX = d.minX - 8;
      w.data.maxX = d.maxX + a.w + 8 - w.w;
      w.awake = true;
    }
  }

  function burstCoins(a, api) {
    for (let i = 0; i < 8; i++) {
      const c = api.spawn("gumi-king-coin", cx(a), a.y + a.h - 1);
      if (!c) continue;
      c.x = cx(a) - c.w / 2;
      c.y = a.y + 4;
      c.dir = i % 2 ? 1 : -1;
      c.data.speed = 25 + (i >> 1) * 28;
      c.vy = -(300 + ((i * 37) % 5) * 30);
      c.awake = true;
    }
  }

  P.registerActor("gumi-king", {
    name: "グミキング",
    size: { w: 26, h: 26 },
    sprite: "gumi-king",
    frames: ["walk1_0"], // コマは update で自分で決める
    stompable: true,
    harmful: true,

    init(a, api) {
      const d = a.data;
      const T = api.TILE;
      d.hp = HP;
      d.inv = 0;
      d.t = 0;
      d.state = "wait";
      d.homeX = a.x;
      d.homeY = a.y;
      // 戦う場所の左右のかべ: 床から 3 マス上の高さで、左右に最初にあるかたいマス
      const row = a.y + a.h - 3 * T - T / 2;
      let l = Math.floor(cx(a) / T);
      while (l > 0 && !api.solidAt(l * T + 1, row)) l--;
      let r = Math.floor(cx(a) / T);
      while (r < 600 && !api.solidAt(r * T + 1, row)) r++;
      d.minX = (l + 1) * T + 2;
      d.maxX = r * T - a.w - 2;
      d.fight = { down: false };
      lastFight = d.fight;
      a.y = -80; // ポポが下に降りてくるまで、空の上で待つ
      a.frame = "walk1_0";
    },

    update(a, api) {
      const d = a.data;
      const dt = api.dt;
      const p = api.player;
      const mood = HP - d.hp;
      d.t += dt;
      d.inv = Math.max(0, d.inv - dt);

      switch (d.state) {
        case "wait": {
          a.y = -80;
          const onFloor = p.y + p.h >= d.homeY + a.h - 3;
          if (onFloor && p.x > d.minX - 4 && p.x < d.maxX + a.w + 40) {
            // ポポから遠い方のかべぎわに落ちてくる (頭の上には落ちない)
            a.x = cx(p) < (d.minX + d.maxX + a.w) / 2 ? d.maxX : d.minX;
            a.y = -40;
            a.vy = 0;
            go(a, "drop");
          }
          setFrame(a, "jump");
          return;
        }
        case "drop":
          api.fall(a);
          setFrame(a, "jump");
          if (a.onGround) {
            api.emit("bump");
            go(a, "roar", { roarFor: 1.0 });
          }
          return;
        case "roar":
          api.fall(a);
          face(a, api);
          setFrame(a, Math.floor(d.t * 10) % 2 ? "roar" : "walk1");
          if (d.t > d.roarFor) go(a, "crouch", { crouchFor: 0.6 - 0.1 * mood });
          return;
        case "hop": {
          const wasAir = !a.onGround;
          if (!a.onGround) moveX(a, d.hopDir * (70 + 25 * mood), dt);
          api.fall(a);
          if (a.onGround) {
            if (wasAir) d.hopWait = 0.16 - 0.03 * mood;
            d.hopWait -= dt;
            if (d.hopWait <= 0) {
              if (d.hops <= 0) {
                go(a, "crouch", { crouchFor: 0.6 - 0.1 * mood });
              } else {
                d.hops--;
                d.hopDir = sign(cx(p) - cx(a));
                a.vy = -250;
                a.onGround = false;
                face(a, api);
              }
            }
          }
          setFrame(a, a.onGround ? "walk2" : "walk1");
          return;
        }
        case "crouch":
          api.fall(a);
          face(a, api);
          setFrame(a, "crouch");
          if (d.t > d.crouchFor) leapAt(a, api);
          return;
        case "leap":
          moveX(a, d.vx, dt);
          api.fall(a);
          setFrame(a, "jump");
          if (a.onGround && d.t > 0.05) {
            splash(a, api);
            if (mood === 2 && !d.again) {
              go(a, "crouch", { crouchFor: 0.3, again: true });
            } else {
              go(a, "tired", { again: false, restFor: 1.6 - 0.2 * mood });
            }
          }
          return;
        case "tired":
          api.fall(a);
          setFrame(a, Math.floor(d.t * 3) % 2 ? "tired2" : "tired1");
          if (d.t > d.restFor) go(a, "hop", { hops: 2 + mood, hopWait: 0 });
          return;
        case "recoil":
          // ふまれて、広い方へ跳ねてにげる
          if (!a.onGround) moveX(a, d.recoilDir * 150, dt);
          api.fall(a);
          setFrame(a, "jump");
          if (a.onGround && d.t > 0.1) go(a, "roar", { roarFor: 0.5 });
          return;
        case "defeat":
          // さかさまになって、地面をすりぬけて落ちていく
          a.vy += 900 * dt;
          a.y += a.vy * dt;
          a.x += d.recoilDir * 40 * dt;
          a.frame = "dead";
          return;
        default:
          go(a, "hop", { hops: 2, hopWait: 0 });
      }
    },

    onTouch(a, api) {
      const d = a.data;
      const p = api.player;
      if (d.state === "wait" || d.state === "defeat" || d.inv > 0) return;
      // 当たると危ないのは、跳んでいる時だけ (地面でじっとしている時はぷにぷにで平気)
      const moving = !a.onGround || d.state === "leap" || d.state === "drop";
      const prevBottom = p.y + p.h - p.vy * api.dt;
      if (p.vy > 0 && prevBottom <= a.y + 10) {
        d.hp--;
        d.inv = 1.1;
        api.bouncePlayer(360);
        api.emit("stomp");
        const roomLeft = cx(a) - d.minX;
        const roomRight = d.maxX + a.w - cx(a);
        d.recoilDir = roomLeft > roomRight ? -1 : 1;
        if (d.hp <= 0) {
          d.fight.down = true;
          a.vy = -330;
          api.addCoins(5);
          burstCoins(a, api);
          go(a, "defeat");
        } else {
          a.vy = -330;
          a.onGround = false;
          go(a, "recoil");
        }
        setFrame(a, "hurt");
      } else if (moving) {
        api.hurtPlayer();
      }
    },
  });

  // しぶき: 地面をすべる。ふめないので、跳んでよける
  P.registerActor("gumi-king-wave", {
    name: "グミのしぶき",
    size: { w: 12, h: 9 },
    sprite: "gumi-king-wave",
    frames: ["a", "b"],
    fps: 10,
    stompable: false,
    harmful: true,
    init(a) {
      a.data.speed = a.data.speed || 110;
    },
    update(a, api) {
      const d = a.data;
      a.x += a.dir * d.speed * api.dt;
      api.fall(a);
      a.flip = a.dir > 0;
      if ((d.minX != null && a.x < d.minX) || (d.maxX != null && a.x > d.maxX) || a.t > 6) api.remove(a);
    },
  });

  // 出口の柵: グミキングがいる間はビリビリ (さわるとアウト)。たおすと消える
  P.registerActor("gumi-king-gate", {
    name: "ビリビリの柵",
    size: { w: 10, h: 32 },
    sprite: "gumi-king-gate",
    frames: ["on1", "on2"],
    fps: 12,
    stompable: false,
    harmful: true,
    init(a) {
      a.data.fight = lastFight;
    },
    update(a, api) {
      const f = a.data.fight;
      if (!f || f.down) {
        api.emit("checkpoint"); // ひらいた合図
        api.remove(a);
      }
    },
  });

  // ごほうびコイン: グミキングをたおすと飛び出す。さわると 1 枚
  P.registerActor("gumi-king-coin", {
    name: "ごほうびコイン",
    size: { w: 10, h: 12 },
    sprite: "gumi-king-coin",
    frames: ["c1"],
    stompable: false,
    harmful: false,
    update(a, api) {
      const d = a.data;
      const before = a.vy;
      api.walk(a, { speed: d.speed });
      a.flip = false;
      if (a.onGround) {
        d.speed *= 0.9;
        if (before > 80) a.vy = -before * 0.45;
      }
      const spin = ["c1", "c2", "c3", "c2"][Math.floor(a.t * 10) % 4];
      a.frame = a.t > 8 && Math.floor(a.t * 8) % 2 ? "blank" : spin;
      if (a.t > 10) api.remove(a);
    },
    onTouch(a, api) {
      api.addCoins(1);
      api.remove(a);
    },
  });
})();
