// ポポUFO: さわると乗りこんで、空を飛ぶシューティングになる「のりもの」。
// 乗っている間は画面が自動で右へ流れ、十字キーで上下左右に動き、星の弾は自動で出る。
// 看板 ufo-oriba を通りすぎるとポポは飛びおりて、ふつうのアクションにもどる。
// ほかに: 星の弾 hoshi-tama、パワーアップ power-hoshi、ポン! pon、レンガのかけら kakera、看板 ufo-kanban / ufo-oriba。
// 使う受付: api.input (このフレームの操作。統合係に足してもらう約束ごと。docs/contracts.md への追記を依頼中)
// 持ち主: 敵・アイテム係 (roles/actor-designer.md)
(() => {
  "use strict";

  const P = window.Popo;
  const T = 16;
  const VIEW_W = 384;
  const VIEW_H = 224;
  const SCROLL = 56;      // 画面が流れる速さ (ドット/秒)
  const SPEED = 125;      // UFO が動く速さ
  const FIRE_EVERY = 0.17; // 星の弾が出る間隔 (秒)
  const SHOT_SPEED = 300;
  const LEFT_PAD = 2;      // 画面の左はしからこれより後ろに押されたら「はさまれた」
  const RIGHT_PAD = 120;   // 画面の右はしからこれより前には出られない (敵を見る余裕)
  const TOP_PAD = 16;      // 上の文字 (コイン・時間) の下まで

  const SOLID = P.contracts.SOLID;
  const PH = P.contracts.PHYS;

  // 乗っている時の当たりの箱 (ポポ + UFO)。ポポの体より少し大きい
  function rideBox(p) {
    return { x: p.x - 6, y: p.y, w: p.w + 12, h: p.h + 3 };
  }

  function tile(world, tx, ty) {
    if (tx < 0 || tx >= world.stage.w) return "X";
    if (ty < 0) return ".";
    if (ty >= world.stage.h) return ".";
    return world.grid[ty][tx];
  }

  // 箱がかたいマスにかさなっているか
  function hitsSolid(world, b) {
    const x0 = Math.floor(b.x / T), x1 = Math.floor((b.x + b.w - 0.01) / T);
    const y0 = Math.floor(b.y / T), y1 = Math.floor((b.y + b.h - 0.01) / T);
    for (let ty = y0; ty <= y1; ty++) {
      for (let tx = x0; tx <= x1; tx++) if (SOLID.has(tile(world, tx, ty))) return true;
    }
    return false;
  }

  // こわせないかたいマス (レンガ以外) にかさなっているか
  function hitsHard(world, b) {
    const x0 = Math.floor(b.x / T), x1 = Math.floor((b.x + b.w - 0.01) / T);
    const y0 = Math.floor(b.y / T), y1 = Math.floor((b.y + b.h - 0.01) / T);
    for (let ty = y0; ty <= y1; ty++) {
      for (let tx = x0; tx <= x1; tx++) {
        const ch = tile(world, tx, ty);
        if (SOLID.has(ch) && ch !== "B") return true;
      }
    }
    return false;
  }

  function hitsSpike(world, b) {
    const x0 = Math.floor((b.x + 2) / T), x1 = Math.floor((b.x + b.w - 2.01) / T);
    const y0 = Math.floor(b.y / T), y1 = Math.floor((b.y + b.h - 0.01) / T);
    for (let ty = y0; ty <= y1; ty++) {
      for (let tx = x0; tx <= x1; tx++) {
        if (tile(world, tx, ty) === "^" && b.y + b.h > ty * T + 8) return true;
      }
    }
    return false;
  }

  // ステージにある「おりる看板」の x (ドット)。なければ null
  function landingX(world) {
    const s = world.stage.spawns.find((sp) => sp.type === "ufo-oriba");
    return s ? s.x * T : null;
  }

  // 乗りこむ
  function board(a, api, quick) {
    const w = api.world;
    const p = api.player;
    const d = a.data;
    p.ride = a;
    p.power = p.power || 1;
    d.mode = quick ? "fly" : "takeoff";
    d.modeT = 0;
    d.vx = 0;
    d.vy = 0;
    d.fireT = 0.3;
    d.scrollX = w.camX;
    d.liftFrom = p.y;
    // UFO の上に立つ
    if (!quick) p.y = a.y + a.h - 9 - p.h;
    p.x = a.x + a.w / 2 - p.w / 2;
    api.emit("checkpoint");
  }

  // カメラを「自動で流れる画面」に合わせる。
  // 本体はこのあと camX を ポポの位置 + 向き×24 に少しずつ寄せるので、向き (facing) を
  // ちょうど寄せる先がスクロール位置になる値にする。画面の右半分にいる時だけは camX を先回りで調整する。
  function lockCamera(w, p, camX, dt) {
    const want = camX + VIEW_W / 2 - p.x - p.w / 2;
    const f = want / 24;
    if (f > 0.02) {
      p.facing = f;
      w.camX = camX;
    } else {
      p.facing = 0.02;
      const target = p.x + p.w / 2 - VIEW_W / 2 + p.facing * 24;
      const k = Math.min(1, dt * 6);
      w.camX = (camX - target * k) / (1 - k);
    }
  }

  // 箱を dx, dy だけ動かす。かたいマスに当たったらそこで止める
  function moveRide(world, p, dx, dy) {
    const tryAxis = (ax, amount) => {
      if (!amount) return;
      const steps = Math.ceil(Math.abs(amount));
      const unit = amount / steps;
      for (let i = 0; i < steps; i++) {
        p[ax] += unit;
        if (hitsSolid(world, rideBox(p))) {
          p[ax] -= unit;
          return;
        }
      }
    };
    tryAxis("x", dx);
    tryAxis("y", dy);
  }

  // ---------------------------------------------------------------- テスト用の自動そうじゅう (ボットが動かしている時だけ)
  function autopilot(a, api) {
    const w = api.world;
    const p = api.player;
    const d = a.data;
    const dt = api.dt;
    const sx = p.x - d.scrollX;
    const dx = sx < 56 ? 1 : sx > 76 ? -1 : 0;
    const cur = p.y;
    const minY = TOP_PAD;
    const maxY = VIEW_H - p.h - 8;
    const look = 7 * T;
    // 敵の速さを前のフレームとの差から見積もる
    const prev = d.seen || new Map();
    const seen = new Map();
    const threats = [];
    for (const t of w.actors) {
      if (t.removed || t.dead || t.def.harmful === false) continue;
      if (t.x - p.x < -40 || t.x - p.x > 260) continue;
      const before = prev.get(t);
      const vx = before ? (t.x - before.x) / dt : 0;
      const vy = before ? (t.y - before.y) / dt : 0;
      seen.set(t, { x: t.x, y: t.y });
      const hp = t.data.hp != null ? t.data.hp : (t.def.hp || 1);
      threats.push({ t, vx: t.awake ? vx : 0, vy: t.awake ? vy : 0, tough: t.def.shootable === false || hp > 1 ? 3 : 1, wave: t.type === "sora-gumi" ? 20 : 4 });
    }
    d.seen = seen;
    let best = cur;
    let bestCost = Infinity;
    for (let y = minY; y <= maxY; y += 3) {
      // 今いる列で、そこまで上下に動けるか
      let ok = true;
      const step = y > cur ? 3 : -3;
      for (let yy = cur; (step > 0 ? yy < y : yy > y); yy += step) {
        if (hitsSolid(w, rideBox({ x: p.x, y: yy, w: p.w, h: p.h }))) { ok = false; break; }
      }
      if (!ok) continue;
      let cost = Math.abs(y - cur) * 0.3 + Math.abs(y - 96) * 0.03 + (d.aim != null ? Math.abs(y - d.aim) * 0.1 : 0);
      for (let ax = 8; ax <= look; ax += 8) {
        const b = rideBox({ x: p.x + ax, y, w: p.w, h: p.h });
        const near = (look + 16 - ax) / look;
        if (hitsSolid(w, b)) cost += (hitsHard(w, b) ? 120 : 25) * near;
        if (hitsSpike(w, b)) cost += 150 * near;
      }
      // これから 1.4 秒の間に、敵とぶつかりそうか
      for (let k = 1; k <= 14; k++) {
        const ft = k * 0.1;
        const my = cur + Math.max(-SPEED * ft, Math.min(SPEED * ft, y - cur));
        const box = rideBox({ x: p.x + SCROLL * ft, y: my, w: p.w, h: p.h });
        for (const th of threats) {
          const t = th.t;
          const tx = t.x + th.vx * ft;
          const ty = t.y + th.vy * ft;
          const m = 6;
          if (tx < box.x + box.w + m && tx + t.w > box.x - m && ty - th.wave < box.y + box.h + m && ty + t.h + th.wave > box.y - m) {
            cost += (1.6 - ft) * 60 * th.tough;
          }
        }
      }
      if (cost < bestCost) { bestCost = cost; best = y; }
    }
    d.aim = best;
    const dy = best > cur + 2 ? 1 : best < cur - 2 ? -1 : 0;
    return { dx, dy };
  }

  // ---------------------------------------------------------------- 星の弾をうつ
  function fire(a, api) {
    const p = api.player;
    const lv = p.power || 1;
    const x = p.x + p.w + 2;
    // 弾の高さを 3 段 (ポポの頭・まん中・UFO) で順番に変える。
    // こうすると UFO が通れる高さぶん、レンガのかべに穴をあけられる
    const rows = [p.y + 1, p.y + 13, p.y + 25];
    const n = (a.data.shotN = (a.data.shotN || 0) + 1);
    const shots = lv >= 3
      ? [[rows[1], 0], [rows[n % 3], 0], [rows[1], -0.28], [rows[1], 0.28]]
      : lv === 2 ? [[rows[n % 3], 0], [rows[(n + 1) % 3], 0]] : [[rows[n % 3], 0]];
    for (const [y, slope] of shots) {
      const s = api.spawn("hoshi-tama", x, y);
      if (!s) continue;
      s.x = x;
      s.y = y - s.h / 2;
      s.vx = SHOT_SPEED;
      s.vy = SHOT_SPEED * slope;
      s.awake = true;
    }
    api.emit("shot");
  }

  P.registerActor("popo-ufo", {
    name: "ポポUFO",
    size: { w: 28, h: 10 },
    sprite: "popo-ufo",
    frames: ["park"],
    harmful: false,
    stompable: false,
    shootable: false,
    init(a, api) {
      const d = a.data;
      d.mode = "park";
      d.homeY = a.y;
      a.flip = false;
      // 空の中の中間フラッグからやり直す時は、そこで待っていてすぐ乗れるようにする
      const w = api.world;
      const land = landingX(w);
      const s = w.save;
      if (s && land != null && s.x * T > a.x + 32 && s.x * T < land) {
        d.autoBoard = true;
        a.x = s.x * T + T / 2 - a.w / 2;
        a.y = (s.y + 1) * T - a.h;
      }
    },
    onTouch(a, api) {
      const p = api.player;
      if (a.data.mode === "park" && !p.ride) board(a, api, false);
    },
    update(a, api) {
      const d = a.data;
      const w = api.world;
      const p = api.player;
      const dt = api.dt;

      if (d.mode === "park") {
        if (d.autoBoard && !p.ride) {
          d.autoBoard = false;
          board(a, api, true);
          d.scrollX = Math.max(0, p.x - 80);
        } else {
          a.y = d.homeY + Math.round(Math.sin(a.t * 3) * 1.5);
          a.frame = "park";
          if (p.ride && p.ride !== a && Math.abs(a.x - p.x) < 40) api.remove(a);
          return;
        }
      }

      if (d.mode === "leave") {
        a.frame = Math.floor(a.t * 12) % 2 ? "fly1" : "fly2";
        d.vx += 260 * dt;
        d.vy -= 120 * dt;
        a.x += d.vx * dt;
        a.y += d.vy * dt;
        if (a.y < -40) api.remove(a);
        return;
      }

      if (p.ride !== a) return;
      d.modeT += dt;
      const camMax = w.stage.w * T - VIEW_W;

      if (d.mode === "takeoff") {
        // ふわっと 2 マスうき上がってから、画面が流れはじめる
        const k = Math.min(1, d.modeT / 0.7);
        p.y = d.liftFrom - 34 * (1 - (1 - k) * (1 - k));
        if (k >= 1) d.mode = "fly";
      } else {
        d.scrollX = Math.min(camMax, d.scrollX + SCROLL * dt);
        // 本体がこのフレームに少しだけ動かしたポポを、UFO の位置にもどす
        if (d.px != null) { p.x = d.px; p.y = d.py; }
        if (hitsSolid(w, rideBox(p))) {
          // 万一めりこんでいたら、近くのすき間へ出す
          for (let k = 1; k <= 20; k++) {
            if (!hitsSolid(w, rideBox({ x: p.x, y: p.y - k, w: p.w, h: p.h }))) { p.y -= k; break; }
            if (!hitsSolid(w, rideBox({ x: p.x, y: p.y + k, w: p.w, h: p.h }))) { p.y += k; break; }
          }
        }
        const inp = api.input || {};
        let ix = (inp.right ? 1 : 0) - (inp.left ? 1 : 0);
        let iy = (inp.down ? 1 : 0) - (inp.up ? 1 : 0);
        if (inp.bot) ({ dx: ix, dy: iy } = autopilot(a, api));
        const ease = Math.min(1, dt * 14);
        d.vx += (ix * SPEED - d.vx) * ease;
        d.vy += (iy * SPEED - d.vy) * ease;
        const scrollNow = d.scrollX < camMax ? SCROLL : 0;
        moveRide(w, p, (scrollNow + d.vx) * dt, d.vy * dt);
        // 画面の中におさめる
        const minX = d.scrollX + LEFT_PAD;
        const maxX = d.scrollX + VIEW_W - RIGHT_PAD;
        if (p.x > maxX) p.x = maxX;
        if (p.x < minX) {
          const before = p.x;
          moveRide(w, p, minX - p.x, 0);
          if (p.x < minX - 0.5 && before < minX - 0.5) {
            // かべと画面のはしにはさまれた
            api.hurtPlayer();
            return;
          }
        }
        if (p.y < TOP_PAD) p.y = TOP_PAD;
        if (p.y > VIEW_H - p.h - 8) p.y = VIEW_H - p.h - 8;
        if (hitsSpike(w, rideBox(p))) {
          api.hurtPlayer();
          return;
        }
        // UFO の底でもコインがとれる
        const b = rideBox(p);
        for (let ty = Math.floor(b.y / T); ty <= Math.floor((b.y + b.h - 0.01) / T); ty++) {
          for (let tx = Math.floor(b.x / T); tx <= Math.floor((b.x + b.w - 0.01) / T); tx++) {
            if (tile(w, tx, ty) === "o") {
              w.grid[ty][tx] = ".";
              api.addCoins(1);
            }
          }
        }
        d.fireT -= dt;
        if (d.fireT <= 0) {
          d.fireT = FIRE_EVERY;
          fire(a, api);
        }
        // おりる看板を通りすぎたら、飛びおりる
        const land = landingX(w);
        if (land != null && p.x + p.w / 2 >= land) {
          p.ride = null;
          p.vx = 60;
          p.vy = -200;
          p.facing = 1;
          d.mode = "leave";
          d.vx = 40;
          d.vy = -30;
          api.emit("jump");
          return;
        }
      }

      // ポポは止まったまま乗っている。本体の重力やジャンプはここで打ち消す
      p.vx = 0;
      // 次のフレームで本体が重力を足すと、ちょうど 0 になる速さにしておく
      // (下向きだと敵を「ふむ」判定になり、上向きだと頭でブロックをたたいてしまうため)
      const inp = api.input || {};
      p.vy = -(inp.jump ? PH.gravityHold : PH.gravity) * dt;
      p.onGround = false;
      p.coyote = 0;
      p.anim = "idle";
      lockCamera(w, p, d.mode === "takeoff" ? d.scrollX : d.scrollX, dt);
      d.px = p.x;
      d.py = p.y;
      // UFO はポポの足もとに
      a.x = p.x + p.w / 2 - a.w / 2;
      a.y = p.y + p.h + 7 - a.h + Math.round(Math.sin(a.t * 8) * 0.6);
      a.frame = Math.floor(a.t * 12) % 2 ? "fly1" : "fly2";
    },
  });

  // ---------------------------------------------------------------- 星の弾
  function hitTile(a, api) {
    const w = api.world;
    const cx = a.x + a.w / 2, cy = a.y + a.h / 2;
    const tx = Math.floor(cx / T), ty = Math.floor(cy / T);
    const ch = tile(w, tx, ty);
    if (!SOLID.has(ch)) return false;
    if (ch === "?") {
      w.grid[ty][tx] = "U";
      w.effects.push({ kind: "coin", x: tx * T, y: (ty - 1) * T, t: 0, life: 0.5 });
      api.addCoins(1);
    } else if (ch === "B") {
      w.grid[ty][tx] = ".";
      w.score += 50;
      for (let i = 0; i < 4; i++) {
        const k = api.spawn("kakera", tx * T + 8, ty * T + 8);
        if (!k) continue;
        k.x = tx * T + (i % 2) * 8 + 1;
        k.y = ty * T + Math.floor(i / 2) * 8;
        k.vx = (i % 2 ? 1 : -1) * (40 + i * 12);
        k.vy = -180 + Math.floor(i / 2) * 80;
        k.awake = true;
      }
      api.emit("bump");
    }
    return true;
  }

  function overlaps(a, b) {
    return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
  }

  P.registerActor("hoshi-tama", {
    name: "星の弾",
    size: { w: 10, h: 8 },
    sprite: "hoshi-tama",
    frames: ["a", "b"],
    fps: 16,
    harmful: false,
    shootable: false,
    onTouch() {},
    update(a, api) {
      api.fly(a);
      const w = api.world;
      if (a.x > w.camX + VIEW_W + 8 || a.y < -16 || a.y > VIEW_H + 16 || a.x < w.camX - 16) {
        api.remove(a);
        return;
      }
      if (hitTile(a, api)) {
        api.remove(a);
        return;
      }
      for (const t of w.actors) {
        if (t === a || t.removed || t.dead || !t.awake) continue;
        if (t.def.harmful === false || t.def.shootable === false) continue;
        if (!overlaps(a, t)) continue;
        api.remove(a);
        const hp = (t.data.hp != null ? t.data.hp : (t.def.hp || 1)) - 1;
        t.data.hp = hp;
        const pon = api.spawn("pon", t.x, t.y);
        if (hp > 0) {
          if (pon) { pon.x = a.x + a.w - 8; pon.y = a.y - 4; pon.data.small = true; pon.awake = true; }
          api.emit("bump");
        } else {
          if (pon) { pon.x = t.x + t.w / 2 - 8; pon.y = t.y + t.h / 2 - 8; pon.awake = true; }
          api.remove(t);
          w.score += t.def.score || 100;
          w.stats.stomps++;
          w.effects.push({ kind: "score", text: String(t.def.score || 100), x: t.x, y: t.y, t: 0, life: 0.6 });
          if (t.def.onShotDown) t.def.onShotDown(t, api);
          api.emit("stomp");
        }
        return;
      }
    },
  });

  // ---------------------------------------------------------------- やっつけた時の「ポン!」とレンガのかけら
  P.registerActor("pon", {
    name: "ポン",
    size: { w: 16, h: 16 },
    sprite: "pon",
    frames: ["p1", "p2", "p3"],
    fps: 15,
    harmful: false,
    shootable: false,
    onTouch() {},
    update(a, api) {
      if (a.t > (a.data.small ? 0.1 : 0.2)) api.remove(a);
    },
  });

  P.registerActor("kakera", {
    name: "レンガのかけら",
    size: { w: 6, h: 6 },
    sprite: "kakera",
    frames: ["a", "b"],
    fps: 10,
    harmful: false,
    shootable: false,
    onTouch() {},
    update(a, api) {
      a.vy += 900 * api.dt;
      api.fly(a);
      if (a.t > 0.9) api.remove(a);
    },
  });

  // ---------------------------------------------------------------- パワーアップ (とるたびに 1 → 2 本 → 3 方向)
  P.registerActor("power-hoshi", {
    name: "パワーアップ",
    size: { w: 14, h: 14 },
    sprite: "power-hoshi",
    frames: ["a", "b"],
    fps: 6,
    harmful: false,
    shootable: false,
    init(a) { a.data.y0 = a.y; },
    update(a, api) {
      a.x -= 12 * api.dt;
      a.y = a.data.y0 + Math.sin(a.t * 3) * 6;
      if (a.x < api.world.camX - 32) api.remove(a);
    },
    onTouch(a, api) {
      const p = api.player;
      p.power = Math.min(3, (p.power || 1) + 1);
      api.world.effects.push({ kind: "score", text: p.power >= 3 ? "3WAY!" : "POWER UP!", x: a.x - 8, y: a.y - 6, t: 0, life: 0.9 });
      api.world.score += 500;
      api.emit("coin");
      api.remove(a);
    },
  });

  // ---------------------------------------------------------------- 看板 (さわっても何もない)
  for (const [id, name, frames] of [["ufo-kanban", "のりかたの看板", ["a"]], ["ufo-oriba", "おりる看板", ["a", "b"]]]) {
    P.registerActor(id, {
      name,
      size: { w: 16, h: 32 },
      sprite: id,
      frames,
      fps: 3,
      harmful: false,
      shootable: false,
      onTouch() {},
      update() {},
    });
  }
})();
