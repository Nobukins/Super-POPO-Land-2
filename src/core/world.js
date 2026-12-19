// ゲームの中身 (動き・当たり判定・ゴール)。画面に描くことは render.js、音や入力はサービスにまかせる。
// 絵も音も使わないので、tools/check.mjs が Node の中でそのまま遊ばせて確かめられる。
// 持ち主: 統合係 (roles/director.md)
(() => {
  "use strict";

  const root = typeof window !== "undefined" ? window : globalThis;
  const P = root.Popo;
  const C = P.contracts;
  const T = C.TILE;
  const PH = C.PHYS;

  const NO_INPUT = { left: false, right: false, up: false, down: false, jump: false, run: false, pressed: {} };

  function cloneGrid(grid) {
    return grid.map((r) => r.slice());
  }

  function createWorld(stageDef, opts = {}) {
    const stage = C.parseStage(stageDef);
    const world = {
      stage,
      def: stageDef,
      grid: cloneGrid(stage.grid),
      t: 0,
      timeLeft: stage.time,
      coins: 0,
      score: 0,
      deaths: 0,
      state: "play",        // play | dead | clear
      stateT: 0,
      camX: 0,
      actors: [],
      effects: [],
      events: [],           // このフレームで起きたこと (音・テスト用)。読んだら空にしてよい
      save: null,           // 中間フラッグで覚える状態
      checkpointsReached: new Set(),
      stats: { jumps: 0, stomps: 0, coins: 0, coinSpots: new Set(), deaths: 0, clearTime: null, maxX: 0, deathAt: [] },
      noDeath: !!opts.noDeath,
      moves: [],            // このステージで使える新しい動き (stage.moves。例 "kabe-kick")
    };
    for (const id of stageDef.moves || []) {
      const m = P.moves && P.moves[id];
      if (m) world.moves.push(m);
      else P.report(`動き "${id}" がありません (src/core/ にある moves のどれか)`);
    }
    world.save = { x: stage.start.x, y: stage.start.y, grid: cloneGrid(world.grid), coins: 0 };
    spawnAll(world);
    placePlayer(world);
    return world;
  }

  function placePlayer(world) {
    const s = world.save;
    world.player = {
      x: s.x * T + (T - C.PLAYER.w) / 2,
      y: (s.y + 1) * T - C.PLAYER.h,
      w: C.PLAYER.w, h: C.PLAYER.h, vx: 0, vy: 0,
      onGround: false, facing: 1, coyote: 0, buffer: 0, walkDist: 0, anim: "idle",
    };
    world.camX = clampCam(world, world.player.x + world.player.w / 2 - C.VIEW_W / 2);
  }

  function spawnAll(world) {
    world.actors = [];
    for (const s of world.stage.spawns) spawnActor(world, s.type, s.x, s.y);
  }

  function spawnActor(world, type, tx, ty) {
    const def = P.actors[type];
    if (!def) {
      P.report(`敵・アイテム "${type}" が登録されていません`);
      return null;
    }
    const size = def.size || { w: 14, h: 14 };
    const a = {
      type, def, w: size.w, h: size.h,
      x: tx * T + (T - size.w) / 2, y: (ty + 1) * T - size.h,
      vx: 0, vy: 0, dir: -1, t: 0, onGround: false, awake: false, dead: false, deadT: 0,
      frame: def.frames ? def.frames[0] : null, flip: false, data: {},
    };
    world.actors.push(a);
    try {
      if (def.init) def.init(a, apiFor(world, 0));
    } catch (e) {
      P.report(`actor "${type}" の init でエラー: ${e.message}`);
    }
    return a;
  }

  // ---------------------------------------------------------------- マス目
  function tileAt(world, tx, ty) {
    if (tx < 0 || tx >= world.stage.w) return "X";
    if (ty < 0 || ty >= world.stage.h) return ".";
    return world.grid[ty][tx];
  }
  const solid = (world, tx, ty) => C.SOLID.has(tileAt(world, tx, ty));

  const EPS = 1e-6; // 体の右端・下端は「その線の手前まで」として扱う

  function moveX(world, b, dx) {
    if (!dx) return false;
    b.x += dx;
    const top = Math.floor(b.y / T);
    const bot = Math.floor((b.y + b.h - EPS) / T);
    const tx = dx > 0 ? Math.floor((b.x + b.w - EPS) / T) : Math.floor(b.x / T);
    for (let ty = top; ty <= bot; ty++) {
      if (solid(world, tx, ty)) {
        b.x = dx > 0 ? tx * T - b.w : (tx + 1) * T;
        return true;
      }
    }
    return false;
  }

  // 戻り値: null / { hit: "floor" } / { hit: "ceil", tx, ty }
  function moveY(world, b, dy, oneWay = true) {
    if (!dy) return null;
    const prevBottom = b.y + b.h;
    b.y += dy;
    const left = Math.floor(b.x / T);
    const right = Math.floor((b.x + b.w - EPS) / T);
    if (dy > 0) {
      const ty = Math.floor((b.y + b.h - EPS) / T);
      for (let tx = left; tx <= right; tx++) {
        const ch = tileAt(world, tx, ty);
        if (C.SOLID.has(ch) || (oneWay && C.ONE_WAY.has(ch) && prevBottom <= ty * T + 0.01)) {
          b.y = ty * T - b.h;
          return { hit: "floor" };
        }
      }
    } else {
      const ty = Math.floor(b.y / T);
      const cx = Math.floor((b.x + b.w / 2) / T);
      const order = [cx, left, right].filter((v, i, a) => a.indexOf(v) === i && v >= left && v <= right);
      for (const tx of order) {
        if (solid(world, tx, ty)) {
          b.y = (ty + 1) * T;
          return { hit: "ceil", tx, ty };
        }
      }
    }
    return null;
  }

  function overlap(a, b) {
    return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
  }

  function clampCam(world, x) {
    return Math.max(0, Math.min(x, world.stage.w * T - C.VIEW_W));
  }

  function emit(world, name, extra) {
    world.events.push(extra ? { name, ...extra } : { name });
  }

  // ---------------------------------------------------------------- 敵・アイテムに渡す道具 (docs/contracts.md)
  function apiFor(world, dt) {
    const api = {
      dt,
      world,
      get player() { return world.player; },
      // このフレームの操作 (読むだけ)。乗り物などがポポの代わりに動くとき用
      get input() { return world.input || NO_INPUT; },
      TILE: T,
      emit: (name) => emit(world, name),
      tileAt: (px, py) => tileAt(world, Math.floor(px / T), Math.floor(py / T)),
      solidAt: (px, py) => solid(world, Math.floor(px / T), Math.floor(py / T)),
      // 重力だけかける。床に乗ったら a.onGround = true
      fall(a, gravity = 2000) {
        a.vy = Math.min(a.vy + gravity * dt, PH.maxFall);
        const r = moveY(world, a, a.vy * dt);
        a.onGround = !!(r && r.hit === "floor");
        if (r) a.vy = 0;
      },
      // 歩く: 壁で向きを変える。edges: true なら床の端でも引き返す
      walk(a, opts = {}) {
        const speed = opts.speed != null ? opts.speed : (a.def.speed != null ? a.def.speed : 30);
        a.vx = speed * a.dir;
        if (moveX(world, a, a.vx * dt)) a.dir = -a.dir;
        api.fall(a);
        if (opts.edges && a.onGround) {
          const fx = a.dir > 0 ? a.x + a.w + 1 : a.x - 1;
          if (!api.solidAt(fx, a.y + a.h + 1)) a.dir = -a.dir;
        }
        a.flip = a.dir > 0;
      },
      // 壁も床も無視して動く (飛ぶ敵など)
      fly(a) {
        a.x += a.vx * dt;
        a.y += a.vy * dt;
      },
      kill(a) {
        a.dead = true;
        a.deadT = 0;
      },
      remove(a) {
        a.removed = true;
      },
      hurtPlayer() { killPlayer(world, "enemy"); },
      bouncePlayer(v = PH.stompBounce) { world.player.vy = -v; },
      addCoins(n = 1) { addCoins(world, n); },
      spawn(type, px, py) { return spawnActor(world, type, Math.floor(px / T), Math.floor(py / T)); },
    };
    return api;
  }

  // spot = "x,y" を渡すと、ミスしてやり直しても同じコインを 2 回数えない (チェックの集計用)
  function addCoins(world, n, spot) {
    world.coins += n;
    world.score += 100 * n;
    if (!spot) world.stats.coins += n;
    else if (!world.stats.coinSpots.has(spot)) {
      world.stats.coinSpots.add(spot);
      world.stats.coins += n;
    }
    emit(world, "coin");
  }

  // ---------------------------------------------------------------- 1 フレーム進める
  function step(world, input = NO_INPUT, dt = 1 / 60) {
    world.input = input || NO_INPUT;
    world.t += dt;
    world.stateT += dt;
    const fx = world.effects;
    for (const e of fx) e.t += dt;
    world.effects = fx.filter((e) => e.t < (e.life || 0.6));

    if (world.state === "clear") return;
    if (world.state === "dead") {
      const p = world.player;
      p.vy = Math.min(p.vy + PH.gravity * 0.6 * dt, PH.maxFall);
      p.y += p.vy * dt;
      if (world.stateT > 1.3) respawn(world);
      return;
    }

    world.timeLeft -= dt;
    if (world.timeLeft <= 0) {
      killPlayer(world, "time");
      return;
    }

    updatePlayer(world, input || NO_INPUT, dt);
    if (world.state !== "play") return;
    updateActors(world, dt);
    if (world.state !== "play") return;

    const p = world.player;
    world.stats.maxX = Math.max(world.stats.maxX, p.x);
    const target = p.x + p.w / 2 - C.VIEW_W / 2 + p.facing * 24;
    world.camX = clampCam(world, world.camX + (target - world.camX) * Math.min(1, dt * 6));

    for (const cp of world.stage.checkpoints) {
      const key = `${cp.x},${cp.y}`;
      if (!world.checkpointsReached.has(key) && p.x + p.w / 2 >= cp.x * T) {
        world.checkpointsReached.add(key);
        world.save = { x: cp.x, y: cp.y, grid: cloneGrid(world.grid), coins: world.coins };
        emit(world, "checkpoint");
      }
    }
    if (world.stage.goalX != null && p.x + p.w / 2 >= world.stage.goalX * T + T / 2) {
      world.state = "clear";
      world.stateT = 0;
      world.stats.clearTime = world.t;
      world.score += Math.ceil(world.timeLeft) * 10;
      emit(world, "clear");
    }
  }

  function updatePlayer(world, input, dt) {
    const p = world.player;
    for (const m of world.moves) if (m.input) input = m.input(world, p, input) || input;
    let jumped = false;
    const dir = (input.right ? 1 : 0) - (input.left ? 1 : 0);
    const max = input.run ? PH.run : PH.walk;
    if (dir) {
      p.facing = dir;
      if (p.onGround && p.vx * dir < 0) p.vx += dir * PH.skid * dt;
      else p.vx += dir * (p.onGround ? (input.run ? PH.runAccel : PH.accel) : PH.airAccel) * dt;
      if (Math.abs(p.vx) > max) p.vx = Math.sign(p.vx) * Math.max(max, Math.abs(p.vx) - PH.friction * dt);
    } else if (p.onGround) {
      const f = PH.friction * dt;
      p.vx = Math.abs(p.vx) <= f ? 0 : p.vx - Math.sign(p.vx) * f;
    }

    p.coyote = p.onGround ? PH.coyote : p.coyote - dt;
    p.buffer = input.pressed && input.pressed.jump ? PH.buffer : p.buffer - dt;
    if (p.buffer > 0 && p.coyote > 0) {
      p.vy = -(PH.jump + Math.abs(p.vx) * PH.jumpRunBonus);
      p.buffer = 0;
      p.coyote = 0;
      p.onGround = false;
      world.stats.jumps++;
      jumped = true;
      emit(world, "jump");
    }
    const g = p.vy < 0 && input.jump ? PH.gravityHold : p.vy < 0 ? PH.gravity : PH.gravityFall || PH.gravity;
    p.vy = Math.min(p.vy + g * dt, PH.maxFall);
    if (world.moves.length) {
      const h = { jumped, emit: (name, extra) => emit(world, name, extra) };
      for (const m of world.moves) if (m.air) m.air(world, p, input, dt, h);
    }

    if (moveX(world, p, p.vx * dt)) p.vx = 0;
    p.x = Math.max(0, Math.min(p.x, world.stage.w * T - p.w));
    const r = moveY(world, p, p.vy * dt);
    p.onGround = !!(r && r.hit === "floor");
    if (r) {
      if (r.hit === "ceil") bump(world, r.tx, r.ty);
      p.vy = 0;
    }
    p.walkDist += Math.abs(p.vx * dt);
    p.anim = !p.onGround ? "jump" : Math.abs(p.vx) > 5 ? "run" : "idle";
    for (const m of world.moves) if (m.anim) m.anim(world, p);

    // コインとトゲ (体のふちを少しだけ甘くする)
    const m = 3;
    const x0 = Math.floor((p.x + m) / T), x1 = Math.floor((p.x + p.w - 1 - m) / T);
    const y0 = Math.floor((p.y + m) / T), y1 = Math.floor((p.y + p.h - 1) / T);
    for (let ty = y0; ty <= y1; ty++) {
      for (let tx = x0; tx <= x1; tx++) {
        const ch = tileAt(world, tx, ty);
        if (ch === "o") {
          world.grid[ty][tx] = ".";
          addCoins(world, 1, `${tx},${ty}`);
        } else if (C.HAZARD.has(ch) && p.y + p.h - 1 >= ty * T + 6) {
          killPlayer(world, "spike");
          return;
        }
      }
    }
    if (p.y > world.stage.h * T + 32) killPlayer(world, "fall");
  }

  function bump(world, tx, ty) {
    if (tileAt(world, tx, ty) === "?") {
      world.grid[ty][tx] = "U";
      world.effects.push({ kind: "coin", x: tx * T, y: (ty - 1) * T, t: 0, life: 0.5 });
      addCoins(world, 1, `${tx},${ty}`);
    } else {
      emit(world, "bump");
    }
  }

  function updateActors(world, dt) {
    const p = world.player;
    const api = apiFor(world, dt);
    for (const a of world.actors) {
      if (a.removed) continue;
      if (!a.awake) {
        if (Math.abs(a.x - p.x) < C.VIEW_W * 0.75) a.awake = true;
        else continue;
      }
      a.t += dt;
      if (a.dead) {
        a.deadT += dt;
        if (a.deadT > 0.6) a.removed = true;
        continue;
      }
      try {
        if (a.def.update) a.def.update(a, api);
        else api.walk(a);
      } catch (e) {
        P.report(`actor "${a.type}" の update でエラー: ${e.message}`);
        a.removed = true;
        continue;
      }
      if (a.y > world.stage.h * T + 64) {
        a.removed = true;
        continue;
      }
      if (world.state !== "play" || !overlap(p, a)) continue;
      if (a.def.onTouch) {
        a.def.onTouch(a, api);
        if (world.state !== "play") return;
        continue;
      }
      const prevBottom = p.y + p.h - p.vy * dt;
      if (a.def.stompable && p.vy > 0 && prevBottom <= a.y + 6) {
        api.kill(a);
        if (a.def.onStomp) a.def.onStomp(a, api);
        p.vy = -(PH.stompBounce + 40);
        world.score += 200;
        world.stats.stomps++;
        world.effects.push({ kind: "score", text: "200", x: a.x, y: a.y, t: 0, life: 0.7 });
        emit(world, "stomp");
      } else if (a.def.harmful !== false) {
        killPlayer(world, a.type);
        return;
      }
    }
    world.actors = world.actors.filter((a) => !a.removed);
  }

  function killPlayer(world, cause) {
    if (world.state !== "play") return;
    if (world.noDeath) return;
    world.state = "dead";
    world.stateT = 0;
    world.deaths++;
    world.stats.deaths++;
    const p = world.player;
    world.stats.deathAt.push({ x: Math.round(p.x / T), y: Math.round(p.y / T), cause });
    p.vx = 0;
    p.vy = -320;
    p.anim = "dead";
    emit(world, "hurt", { cause });
  }

  function respawn(world) {
    world.grid = cloneGrid(world.save.grid);
    world.coins = world.save.coins;
    world.timeLeft = world.stage.time;
    world.effects = [];
    spawnAll(world);
    placePlayer(world);
    world.state = "play";
    world.stateT = 0;
  }

  P.world = { createWorld, step, tileAt, NO_INPUT };
})();
