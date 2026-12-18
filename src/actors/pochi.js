// ポチッとスイッチと、スイッチで出たり消えたりするブロック。
//   pochi       ふむと 6 秒だけ、右にある「ゆか」が出て「かべ」が消える。時間が来るともとにもどる (もう一度ふめる)
//   pochi-dash  ふむと右の「ゆか」がいっぺんに出て、スイッチの側から順に消えていく (走って逃げる橋)
//   pochi-yuka  スイッチが入っている間だけ乗れるブロック。切れている間は点線のわくだけ見える
//   pochi-kabe  スイッチが入っている間だけ消えるブロック (ふだんはかたい)
// ブロックは「自分より左にあって、いちばん近いスイッチ」につながる。だからステージ職人は、
// スイッチの右に、そのスイッチで動かしたいブロックを並べるだけでよい。
//
// 注意 (統合係への依頼): ブロックの出し入れは api.world.grid を直接書きかえている。
// 約束ごとに api.setTile(px, py, ch) のような受付ができたら、そちらに乗りかえる。
// 持ち主: 敵・アイテム係 (roles/actor-designer.md)
(() => {
  const P = window.Popo;
  const DUR = 6;            // pochi の効き目 (秒)
  const BLINK = 1.5;        // 消える前に点滅する時間 (秒)
  const DASH_DELAY = 0.9;   // pochi-dash: ふんでから消えはじめるまで (秒)
  const DASH_SPEED = 130;   // pochi-dash: 消えていく速さ (ドット/秒)。歩き 90 より速く、走り 150 より遅い
  const SWITCHES = new Set(["pochi", "pochi-dash"]);

  // ステージ全体で 1 つの「スイッチの状態」。ミスしてやり直すと (敵・アイテムが出し直されると) 最初にもどる
  // (敵・アイテムを出し直すときは world.actors が新しい配列になるので、init の時だけそれで見分ける)
  function stateOf(api, fromInit) {
    const w = api.world;
    if (!w.__pochi || (fromInit && w.__pochi.actors !== w.actors)) w.__pochi = { actors: w.actors, on: {} };
    return w.__pochi;
  }
  const keyOf = (s) => `${s.x},${s.y}`;

  // ブロックがつながるスイッチ (左にあって、いちばん近いもの)
  function findSwitch(api, tx, ty) {
    let best = null;
    for (const s of api.world.stage.spawns) {
      if (!SWITCHES.has(s.type) || s.x > tx) continue;
      if (!best || s.x > best.x || (s.x === best.x && Math.abs(s.y - ty) < Math.abs(best.y - ty))) best = s;
    }
    return best;
  }

  // このブロックは今「入っている」か。戻り値: { on, blink }
  function blockOn(api, a) {
    const sw = a.data.sw;
    const g = sw && stateOf(api).on[keyOf(sw)];
    if (!g) return { on: false, blink: false };
    const now = api.world.t;
    let end = g.end;
    if (g.mode === "dash") end = g.t0 + DASH_DELAY + Math.max(0, a.x - g.sx) / DASH_SPEED;
    if (now >= end) return { on: false, blink: false };
    const left = end - now;
    return { on: true, blink: left < BLINK && Math.floor(left * 8) % 2 === 0 };
  }

  const overlapsPlayer = (api, a) => {
    const p = api.player;
    return p.x < a.x + a.w && p.x + p.w > a.x && p.y < a.y + a.h && p.y + p.h > a.y;
  };

  // マス目を書きかえる。ポポが中にいる時はかたくしない (はまらないように)
  function setSolid(api, a, solid) {
    const tx = a.data.tx, ty = a.data.ty;
    const g = api.world.grid;
    if (!g[ty]) return;
    if (solid) {
      if (g[ty][tx] !== "X" && !overlapsPlayer(api, a)) g[ty][tx] = "X";
    } else if (g[ty][tx] === "X") g[ty][tx] = ".";
  }

  function blockDef(name, kind) {
    return {
      name,
      size: { w: 16, h: 16 },
      sprite: "pochi",
      stompable: false,
      harmful: false,
      init(a, api) {
        a.data.tx = Math.floor((a.x + 8) / 16);
        a.data.ty = Math.floor((a.y + 8) / 16);
        a.data.sw = findSwitch(api, a.data.tx, a.data.ty);
        stateOf(api, true);
        // マス目を最初の形にする (中間フラッグで覚えた形でも、ここでもとにもどす)
        const g = api.world.grid;
        g[a.data.ty][a.data.tx] = kind === "kabe" ? "X" : ".";
        a.frame = `${kind}-${kind === "kabe" ? "on" : "off"}`;
      },
      update(a, api) {
        const s = blockOn(api, a);
        const solid = kind === "yuka" ? s.on : !s.on;
        setSolid(api, a, solid);
        const really = api.world.grid[a.data.ty][a.data.tx] === "X";
        if (kind === "yuka") a.frame = really ? (s.blink ? "yuka-blink" : "yuka-on") : "yuka-off";
        else a.frame = really ? "kabe-on" : (s.blink ? "kabe-blink" : "kabe-off");
      },
      onTouch() {}, // さわっても何もおきない (乗るのはマス目の仕事)
    };
  }

  function switchDef(name, mode) {
    const up = mode === "dash" ? "dash-up" : "up";
    const down = mode === "dash" ? "dash-down" : "down";
    return {
      name,
      size: { w: 14, h: 8 },
      sprite: "pochi",
      stompable: false,
      harmful: false,
      init(a, api) {
        a.data.key = `${Math.floor((a.x + 7) / 16)},${Math.floor((a.y + 4) / 16)}`;
        a.data.armed = true;
        a.frame = up;
        stateOf(api, true);
      },
      update(a, api) {
        const st = stateOf(api);
        const g = st.on[a.data.key];
        const now = api.world.t;
        if (g && now >= g.end) delete st.on[a.data.key];
        const on = !!st.on[a.data.key];
        if (!overlapsPlayer(api, a)) a.data.armed = true;
        a.frame = on ? down : up;
        if (on && mode === "time") {
          // のこり 3, 2, 1 秒をポポの頭の上に出す
          const left = Math.ceil(g.end - now);
          if (left <= 3 && left !== a.data.lastTick) {
            a.data.lastTick = left;
            const p = api.player;
            api.world.effects.push({ kind: "score", text: String(left), x: p.x + 3, y: p.y - 12, t: 0, life: 0.7 });
            api.emit("bump");
            api.emit("pochi-tick");
          }
        }
      },
      onTouch(a, api) {
        const st = stateOf(api);
        if (!a.data.armed || st.on[a.data.key]) return;
        a.data.armed = false;
        a.data.lastTick = null;
        const now = api.world.t;
        let end = now + DUR;
        if (mode === "dash") {
          // いちばん遠いブロックが消えるまで
          let far = a.x;
          for (const s of api.world.stage.spawns) {
            if (s.type !== "pochi-yuka" && s.type !== "pochi-kabe") continue;
            const sw = findSwitch(api, s.x, s.y);
            if (sw && keyOf(sw) === a.data.key) far = Math.max(far, s.x * 16);
          }
          end = now + DASH_DELAY + (far - a.x) / DASH_SPEED + 0.6;
        }
        st.on[a.data.key] = { mode, t0: now, end, sx: a.x };
        a.frame = mode === "dash" ? "dash-down" : "down";
        api.world.effects.push({ kind: "score", text: mode === "dash" ? "はしれ!" : "ポチッ", x: a.x - 6, y: a.y - 20, t: 0, life: 0.9 });
        api.emit("stomp");
        api.emit("pochi-on");
      },
    };
  }

  P.registerActor("pochi", switchDef("ポチッとスイッチ", "time"));
  P.registerActor("pochi-dash", switchDef("はしれスイッチ", "dash"));
  P.registerActor("pochi-yuka", blockDef("スイッチゆか", "yuka"));
  P.registerActor("pochi-kabe", blockDef("スイッチかべ", "kabe"));
})();
