// 島の ワールドマップ (ワールド 2: ポポ諸島 / ワールド 3: ポポゆきやま / ワールド 4: ポポさばく)
// ポポ諸島: 南の 海に 小さい 島と 岩礁 (がんしょう) が あつまった ところ。コースは 1 つずつ べつの 島に あって、
//   木の 橋で つながっている。ヤシの木と パラソル、うきわで 泳ぐ ポポ、すなの お城、さんご、岩に くだける なみ。
// ポポゆきやま: 北の 雪の 島。雪の つもった もみの木、かまくら、雪だるま、こおった 海で スケートする ポポ。
// 前の ワールドを クリアすると、ふねで 来られる。ふなつきば (点の 番号 -1) から ふねで 前の ワールドへ もどれる。
// ポポ諸島の 2-2 で ↑ を おすと、ゆきやまへ つづく 道の せきしょ (env.gate)。ボスを たおすと そのまま とおって ゆきやまへ。あとは ↑ で とおれて、A で せきしょの 中 (js/sekisho.js) に 入れる。
// ゆきやまの 入り口 (ROAD) からは 道を もどって せきしょへ 帰れる。
// 使い方 (game.js から): const map = PopoBeachMap.create({ kind: "beach" | "snow", ctx, W, H, A, Input, Snd, stages, nextOpen })
//   stages = [{ index, name, title, jp }] (index は ステージ全体の 番号)
//   map.open(at, revealTo) / map.update(dt, tap) → 入る ステージの index、ふねで もどるなら -2、ほかは -1 / map.draw()
(() => {
  "use strict";

  const JP_FONT = '12px "DotGothic16", "Hiragino Kaku Gothic ProN", "Hiragino Sans", "Noto Sans JP", "Meiryo", "IPAGothic", sans-serif';
  // 点の 位置。作っていない コースは「?」の かんばん
  const KINDS = {
    beach: {
      world: 2, name: "ポポ諸島", saveKey: "popo2.w2", openKey: "popo2.world2", music: "beachMap",
      back: { title: "TO WORLD 1", jp: "ふねで はらっぱへ" }, nextJp: "", label: [244, 26],
      DOCK: { x: 40, y: 168 }, NEXT: { x: 204, y: 170 }, SOUTH: 4, // 2-5 から 先は ジャングルの あとで あらわれる。NEXT: マグマへの ふね
      SECRET: { x: 236, y: 74, from: 1, bend: 6 }, // ひみつの うみの そこ (2-2 から →)
      EAST: { x: 346, y: 176, from: 3, bend: 0 }, // ひがしの はま (2-4 から →)。ふねで ジャングルへ。くもの にじは 2-3 に おりる
      GATE: { x: 168, y: 58, from: 1, bend: 0 }, // せきしょ (2-2 から ↑)。その 先の 道は 上へ つづいて ゆきやまへ
      NODES: [
        { x: 104, y: 150, bend: -14 }, { x: 168, y: 112, bend: 34 },
        { x: 300, y: 98, bend: -6 }, { x: 346, y: 128, bend: 16 },
        { x: 292, y: 178, bend: 10 }, { x: 242, y: 144, bend: 0 },
      ],
      // コースの 島 (ふなつきばと 2-1 は いっしょの 島) と、小さい 島
      ISLAND: [[74, 158, 46, 20], [166, 110, 26, 18], [240, 146, 30, 18], [302, 96, 26, 16], [348, 134, 22, 16],
        [168, 58, 20, 9], [168, 40, 30, 14], [168, 18, 40, 16], [36, 72, 14, 8], [104, 50, 10, 6], [206, 188, 12, 6], [340, 178, 26, 11], [362, 58, 12, 7]],
      // 岩礁 (x, y, 大きさ)
      ROCKS: [[20, 110, 5], [29, 117, 3], [86, 96, 4], [93, 100, 3], [140, 66, 5], [146, 71, 3], [196, 60, 4], [272, 58, 4], [281, 63, 3],
        [376, 98, 4], [252, 196, 3], [186, 158, 4], [192, 163, 2], [22, 192, 4], [236, 82, 9], [226, 80, 4], [246, 83, 4]],
      // さんご (x, y)
      CORALS: [[130, 178], [210, 96], [278, 160], [320, 66], [60, 108], [372, 120], [160, 190]],
      col: { sea: "#2a78c8", seaHi: "#5aa6e8", seaLo: "#1e64b0", ring: ["#3aa8d8", "#4ac8d8", "#7ae0d8"], edge: "#d8b070", land: "#f6dc9a", dot: ["#e8c888", "#fff4c8"], path: ["#b08040", "#fff0c8"], wave: "rgba(255,255,255,0.7)" },
    },
    snow: {
      world: 3, name: "ポポゆきやま", saveKey: "popo2.w3", openKey: "popo2.world3", music: "snowMap",
      back: { title: "TO WORLD 2", jp: "みちで ポポ諸島へ" }, nextJp: "→: さばくへ", label: [192, 187],
      TOWN: { x: 148, y: 176, from: 0, bend: -4 }, // ポポゆきむら (3-1 から ↓)
      DOCK: { x: 40, y: 172 }, NEXT: { x: 400, y: 176 }, nextRoad: true, road: true, // 3-6 の 先の 道は 右へ つづいて さばくへ // ふなつきばの かわりに 道 (下へ つづいて ポポ諸島の せきしょへ)
      NODES: [
        { x: 100, y: 156, bend: -12 }, { x: 150, y: 116, bend: 14 }, { x: 218, y: 150, bend: -16 },
        { x: 276, y: 108, bend: 12 }, { x: 342, y: 116, bend: -10 }, { x: 352, y: 176, bend: 0 },
      ],
      ISLAND: [],
      // だんだんの 雪の だいち (おくの だんは 雪山に つながる)。h は がけの 高さ
      TIERS: [
        { h: 20, blobs: [[262, 98, 140, 26], [150, 112, 38, 14], [374, 122, 30, 20], [50, 104, 70, 14], [-6, 120, 24, 22]] },
        { h: 14, blobs: [[98, 158, 64, 26], [206, 158, 72, 22], [300, 150, 40, 14], [44, 192, 22, 22], [40, 218, 24, 16]] },
      ],
      col: { sea: "#1e4a8a", seaHi: "#4a7ac0", seaLo: "#163a70", ring: ["#2e5e9e", "#5a8ac8", "#a8cce8"], edge: "#8aa8c8", land: "#f4f8ff", dot: ["#d8e6f4", "#ffffff"], path: ["#7a9ac0", "#ffffff"], wave: "rgba(220,240,255,0.8)" },
    },
    desert: {
      world: 4, name: "ポポさばく", saveKey: "popo2.w4", openKey: "popo2.world4", music: "desertMap",
      back: { title: "TO WORLD 3", jp: "みちで ゆきやまへ" }, nextJp: "→: 水ばしらで そらへ", label: [14, 180],
      DOCK: { x: 26, y: 150 }, NEXT: { x: 352, y: -20 }, nextRoad: true, nextWater: true, // 4-6 の あと、水ばしらに のって そらじまへ
      road: "left", // 左の はしから 道が 入ってくる (ゆきやまへ もどる 道)
      NODES: [
        { x: 84, y: 156, bend: -12 }, { x: 140, y: 118, bend: 12 }, { x: 204, y: 150, bend: -14 },
        { x: 262, y: 112, bend: 10 }, { x: 316, y: 150, bend: -10 }, { x: 352, y: 104, bend: 0 },
      ],
      ISLAND: [],
      OASIS: [[196, 194, 30, 9]], // オアシスの いずみ (いまは 水が かれている)
      TOWN: { x: 138, y: 196, from: 0, bend: -6 }, // ポポすなまち (4-1 から ↓)
      SECRET: { x: 292, y: 82, from: 3, bend: -8, key: "up" }, // アラビアンな お城 (4-4 から ↑)
      CACTI: [[56, 120], [176, 104], [236, 176], [340, 188], [20, 112], [372, 140], [110, 92]],
      col: { sea: "#2a78c8", seaHi: "#5aa6e8", seaLo: "#1e64b0", ring: ["#3aa8d8", "#4ac8d8", "#7ae0d8"], edge: "#d8a858", land: "#f2cc84", dot: ["#e0b46a", "#fff0c0"], path: ["#a8783a", "#fff0c8"], wave: "rgba(255,255,255,0.7)" },
    },
  };
  // ヤシの木 (x, y, 向き)
  const PALMS = [[48, 150, 1], [114, 156, -1], [182, 104, -1], [262, 144, -1], [318, 94, -1], [330, 136, -1], [36, 72, 1], [324, 174, -1], [362, 58, 1], [206, 187, 1]];
  // パラソル (x, y, 色)
  const PARASOLS = [[82, 182, "#ff5a6a"], [216, 164, "#5ac8ff"], [364, 150, "#ffd23a"]];

  function hash(a, b) {
    let h = (a * 374761393 + b * 668265263) | 0;
    h = (h ^ (h >>> 13)) * 1274126177;
    return ((h ^ (h >>> 16)) >>> 0) % 1000 / 1000;
  }

  function create(env) {
    const { ctx, W, H, A, Input, Snd, stages } = env;
    const kind = env.kind || "beach";
    const K = KINDS[kind];
    const { DOCK, NODES, ISLAND, NEXT } = K;
    const SAT = 9; // ひみつの 点の 番号
    const SEC = K.SECRET && env.secret ? K.SECRET : null;
    let secretOpen = false;
    try { secretOpen = localStorage.getItem("popo2.w" + K.world + "secret") === "1"; } catch (e) { /* storage unavailable */ }
    const TI = 7; // まちの 点の 番号
    const TOWN = K.TOWN && env.town ? K.TOWN : null;
    const townOpen = () => !!(TOWN && env.town.open());
    const GI = 8; // せきしょの 点の 番号
    const GATE = K.GATE && env.gate ? K.GATE : null;
    const EI = 6; // ひがしの はまの 番号
    const EAST = K.EAST && env.east ? K.EAST : null;
    const eastOpen = () => !!(EAST && env.east.open());
    const boatOpen = () => !!(eastOpen() && env.east.boat()); // 2-4 を クリアすると ジャングルへの ふねが 出る
    // ポポ諸島の 2-3 からは、くもの にじが かかってから
    const top = () => (!EAST ? unlocked : eastOpen() ? (southOpen() ? Math.min(stages.length - 1, nextOpen() ? 5 : Math.max(unlocked, 4)) : Math.min(3, Math.max(unlocked, env.east.surf() ? 3 : 2))) : Math.min(unlocked, 1));
    const southOpen = () => !!(EAST && env.east.south && env.east.south()); // ジャングルを クリアした
    const gateOpen = () => !!(GATE && env.gate.open());
    const gateBeaten = () => !!(GATE && env.gate.beaten());
    const nodeAt = (i) => (i === EI ? EAST : i === SAT ? SEC : i === GI ? GATE : i === TI ? TOWN : i < 0 ? DOCK : NODES[i]);
    const stageAt = (i) => (i === EI ? { name: "", title: env.east.title, jp: env.east.jp } : i === TI ? { name: "", title: env.town.title, jp: env.town.jp } : i === SAT ? env.secret : i === GI ? { ...env.gate, jp: gateBeaten() ? "ひらいた せきしょ" : env.gate.jp } : stages[i]);
    const SAVE_KEY = K.saveKey, OPEN_KEY = K.openKey;
    const C = K.col;
    const nextOpen = () => !!(NEXT && env.nextOpen && env.nextOpen());
    let unlocked = 0;
    try { unlocked = Math.min(stages.length - 1, Number(localStorage.getItem(SAVE_KEY)) || 0); } catch (e) { /* storage unavailable */ }
    let isOpen = false;
    try { isOpen = localStorage.getItem(OPEN_KEY) === "1"; } catch (e) { /* storage unavailable */ }

    const st = { at: -1, walk: null, reveal: null, t: 0, enterT: -1, boat: null, sail: null };
    let ground = null;

    function save() {
      try { localStorage.setItem(SAVE_KEY, String(unlocked)); } catch (e) { /* storage unavailable */ }
    }

    function secretPoint(u) {
      const a = NODES[SEC.from], b = SEC;
      const mx = (a.x + b.x) / 2 + SEC.bend, my = (a.y + b.y) / 2;
      return { x: (1 - u) * (1 - u) * a.x + 2 * (1 - u) * u * mx + u * u * b.x, y: (1 - u) * (1 - u) * a.y + 2 * (1 - u) * u * my + u * u * b.y };
    }
    function eastPoint(u) { const a = NODES[EAST.from], b = EAST, v = 1 - u; return { x: v * v * a.x + 2 * v * u * 368 + u * u * b.x, y: v * v * a.y + 2 * v * u * 152 + u * u * b.y }; }
    const rainPoint = (u) => { const v = 1 - u; return { x: v * v * 396 + 2 * v * u * 314 + u * u * NODES[2].x, y: v * v * 4 + 2 * v * u * 22 + u * u * NODES[2].y }; }; // そらじまの にじ
    function gatePoint(u) {
      const a = NODES[GATE.from], b = GATE;
      const mx = (a.x + b.x) / 2 + GATE.bend, my = (a.y + b.y) / 2;
      return { x: (1 - u) * (1 - u) * a.x + 2 * (1 - u) * u * mx + u * u * b.x, y: (1 - u) * (1 - u) * a.y + 2 * (1 - u) * u * my + u * u * b.y };
    }
    function townPoint(u) {
      const a = NODES[TOWN.from], b = TOWN;
      const mx = (a.x + b.x) / 2 + TOWN.bend, my = (a.y + b.y) / 2;
      return { x: (1 - u) * (1 - u) * a.x + 2 * (1 - u) * u * mx + u * u * b.x, y: (1 - u) * (1 - u) * a.y + 2 * (1 - u) * u * my + u * u * b.y };
    }
    // ゆきやまの 入り口の 道 (下の はしから ROAD まで)
    const roadPoint = K.road === "left" ? (u) => ({ x: -16 + (DOCK.x + 16) * u, y: DOCK.y }) : (u) => ({ x: DOCK.x, y: H + 16 + (DOCK.y - H - 16) * u });
    // つぎの ワールドへの 道 (さいごの 点から 右の はしへ)
    const nextPoint = (u) => { const a = NODES[stages.length - 1] || NODES[NODES.length - 1]; return { x: a.x + (NEXT.x - a.x) * u, y: a.y + (NEXT.y - a.y) * u }; };
    function pathPoint(seg, u) {
      if (seg < 0) { // ふなつきば → 2-1
        const b = NODES[0];
        const mx = (DOCK.x + b.x) / 2, my = (DOCK.y + b.y) / 2 + 8;
        return { x: (1 - u) * (1 - u) * DOCK.x + 2 * (1 - u) * u * mx + u * u * b.x, y: (1 - u) * (1 - u) * DOCK.y + 2 * (1 - u) * u * my + u * u * b.y };
      }
      const a = NODES[seg], b = NODES[seg + 1];
      const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2 + a.bend;
      return { x: (1 - u) * (1 - u) * a.x + 2 * (1 - u) * u * mx + u * u * b.x, y: (1 - u) * (1 - u) * a.y + 2 * (1 - u) * u * my + u * u * b.y };
    }

    // arrive: ふねで ついた ところから (ふねが すべってくる)
    function open(at, revealTo, arrive, secretReveal, gateReveal) {
      st.at = at;
      if (EAST && revealTo === 2 && !eastOpen()) revealTo = undefined;
      if (EAST && revealTo === 4) revealTo = undefined; // 2-5 は ジャングルから もどったら
      st.sreveal = null; st.auto = null;
      st.greveal = gateReveal === true && GATE ? { t: 0 } : null;
      st.north = gateReveal === "pass" && GATE ? { t: 0 } : null; // もう ひらいた せきしょを とおりぬける
      st.inside = null;
      st.tin = null;
      if (secretReveal && SEC && !secretOpen) {
        secretOpen = true;
        try { localStorage.setItem("popo2.w" + K.world + "secret", "1"); } catch (e) { /* storage unavailable */ }
        st.sreveal = { t: 0 };
        if (revealTo !== undefined && revealTo < stages.length && revealTo > unlocked) { unlocked = revealTo; save(); }
        revealTo = undefined; // さきに ひみつの 道を 見せる
      }
      st.walk = null;
      st.reveal = null;
      st.t = 0;
      st.enterT = -1;
      st.boat = arrive === true ? { t: 0, dir: 1 } : null;
      st.ride = arrive === "sky" || arrive === "sea" ? { kind: arrive, t: 0, dir: 1 } : arrive === "sea-south" ? { kind: "sea", t: 0, dir: 1 } : null; if (arrive === "sea-south") st.auto = unlocked > 4 || nextOpen() ? [K.EAST.from] : [K.EAST.from, K.SOUTH]; // ひがしの はまに つく
      st.sail = null;
      if (!isOpen) { isOpen = true; try { localStorage.setItem(OPEN_KEY, "1"); } catch (e) { /* storage unavailable */ } }
      if (revealTo !== undefined && revealTo < stages.length && revealTo > unlocked) {
        unlocked = revealTo;
        save();
        st.reveal = { seg: revealTo - 1, t: 0 };
      }
      Snd.playMusic(K.music);
    }

    function update(dt, tap) {
      st.t += dt;
      if (st.ride) { // にじ / ジャングルの ふね
        st.ride.t += dt; if (st.ride.t < 1.6) return -1;
        const r = st.ride; if (r.dir < 0) return r.kind === "sea" ? -8 : -9;
        st.ride = null; Snd.play("select"); return -1;
      }
      if (st.sail) { // つぎの ワールドへ
        st.sail.t += dt;
        return st.sail.t > 1.6 ? (EAST ? -10 : -4) : -1;
      }
      if (st.tin) { // まちへ 入る
        st.tin.t += dt;
        return st.tin.t > 0.7 ? -6 : -1;
      }
      if (st.inside) { // せきしょの 中へ 入る
        st.inside.t += dt;
        return st.inside.t > 0.7 ? -5 : -1;
      }
      if (st.north) { // せきしょを とおって ゆきやまへ
        st.north.t += dt;
        return st.north.t > 1.5 ? -4 : -1;
      }
      if (st.greveal) { // せきしょが ひらいた！
        st.greveal.t += dt;
        if (st.greveal.t > 2.2) { st.greveal = null; st.north = { t: 0 }; Snd.play("select"); } // そのまま とおって ゆきやまへ
        return -1;
      }
      if (st.boat) {
        st.boat.t += dt;
        if (st.boat.dir > 0 && st.boat.t > 1.6) st.boat = null; // ついた
        else if (st.boat.dir < 0 && st.boat.t > 1.4) return -2;  // ワールド 1 へ
        return -1;
      }
      if (st.enterT >= 0) {
        st.enterT += dt;
        return st.enterT > 0.7 ? stageAt(st.at).index : -1;
      }
      if (st.sreveal) { // ひみつの 道が ひらく → ポポが あるいていく
        st.sreveal.t += dt * 0.6;
        if (st.sreveal.t > 1.2) { st.sreveal = null; if (st.at === SEC.from) st.walk = { from: SEC.from, to: SAT, t: 0 }; }
        return -1;
      }
      if (st.reveal) {
        st.reveal.t += dt;
        if (st.reveal.t > 1.0) {
          const to = st.reveal.seg + 1;
          st.reveal = null;
          if (st.at === to - 1) st.walk = { from: st.at, to, t: 0 };
        }
        return -1;
      }
      if (st.walk) {
        st.walk.t += dt / 0.55;
        if (st.walk.t >= 1) { st.at = st.walk.to; st.walk = null; Snd.play("select"); }
        return -1;
      }
      if (st.auto && st.auto.length) { const to = st.auto.shift(); st.walk = { from: st.at, to, t: -0.35 }; return -1; } // じどうで あるく
      if (st.mw) { st.mw += dt; if (st.mw > 0.7) { st.mw = 0; return -11; } return -1; } // キングメテオワールドへ
      if (EAST && meteoWorld() && st.at === K.SOUTH + 1 && Input.pressed("up")) { st.mw = 0.01; Snd.stopMusic(); Snd.play("appear"); return -1; }
      const south = EAST && southOpen(), SO = K.SOUTH, dirs = !south ? null : st.at === SO - 1 ? { down: SO } : st.at === SO ? { left: SO + 1, up: st.at < top() ? SO + 1 : SO - 1, right: SO - 1 } : st.at === SO + 1 ? { right: SO, down: SO } : null;
      if (dirs) { const key = Object.keys(dirs).find((k) => Input.pressed(k)); if (key) { if (dirs[key] > top()) Snd.play("bump"); else st.walk = { from: st.at, to: dirs[key], t: 0 }; return -1; } }
      if (south && st.at === SO + 1 && Input.pressed("left")) { if (nextOpen()) { st.sail = { t: 0 }; Snd.play("ufo"); } else Snd.play("bump"); return -1; }
      const toGate = GATE && st.at === GATE.from && gateOpen();
      if (st.at === EI) {
        const A1 = st.t > 0.3 && (Input.pressed("jump") || Input.pressed("start") || tap);
        if (Input.pressed("right") || A1) { st.ride = { kind: "sea", t: 0, dir: -1 }; Snd.play("ufo"); }
        else if (Input.pressed("left") || Input.pressed("up")) st.walk = { from: EI, to: EAST.from, t: 0 };
      } else if (eastOpen() && st.at === 2 && Input.pressed("up")) { st.ride = { kind: "sky", t: 0, dir: -1 }; Snd.play("ufo"); // にじで そらじまへ
      } else if (eastOpen() && st.at === EAST.from && (Input.pressed("down") || Input.pressed("right"))) {
        if (boatOpen()) st.walk = { from: st.at, to: EI, t: 0 }; else Snd.play("bump");
      } else if (TOWN && townOpen() && st.at === TOWN.from && Input.pressed("down")) {
        st.walk = { from: st.at, to: TI, t: 0 };
      } else if (st.at === TI) {
        if (Input.pressed("up") || Input.pressed("left") || Input.pressed("right")) st.walk = { from: TI, to: TOWN.from, t: 0 };
        else if (st.t > 0.3 && (Input.pressed("jump") || Input.pressed("start") || tap)) { st.tin = { t: 0 }; Snd.stopMusic(); Snd.play("appear"); }
      } else if (toGate && Input.pressed("up")) {
        st.walk = { from: st.at, to: GI, t: 0 };
      } else if (SEC && secretOpen && st.at === SEC.from && Input.pressed(SEC.key || "right")) {
        st.walk = { from: st.at, to: SAT, t: 0 };
      } else if (st.at === SAT) {
        if (Input.pressed("down") || Input.pressed("left")) st.walk = { from: SAT, to: SEC.from, t: 0 };
        else if (st.t > 0.3 && (Input.pressed("jump") || Input.pressed("start") || tap)) { st.enterT = 0; Snd.stopMusic(); Snd.play("appear"); }
      } else if (st.at === GI) {
        if (Input.pressed("down")) st.walk = { from: GI, to: GATE.from, t: 0 };
        else if (gateBeaten() && Input.pressed("up")) { st.north = { t: 0 }; Snd.play("select"); }
        else if (gateBeaten() && st.t > 0.3 && (Input.pressed("jump") || Input.pressed("start") || tap)) { st.inside = { t: 0 }; Snd.stopMusic(); Snd.play("appear"); } // せきしょの 中へ
        else if (st.t > 0.3 && (Input.pressed("jump") || Input.pressed("start") || tap)) { st.enterT = 0; Snd.stopMusic(); Snd.play("appear"); }
      } else if ((Input.pressed("right") || (Input.pressed("up") && !toGate)) && st.at < top()) {
        st.walk = { from: st.at, to: st.at + 1, t: 0 };
      } else if (!EAST && Input.pressed("right") && st.at === stages.length - 1 && st.at <= unlocked && nextOpen()) {
        st.sail = { t: 0 };
        Snd.play(K.nextRoad ? "select" : "ufo");
      } else if ((Input.pressed("left") || Input.pressed("down")) && st.at > -1) {
        st.walk = { from: st.at, to: st.at - 1, t: 0 };
      } else if (K.road && st.at < 0 && (Input.pressed(K.road === "left" ? "left" : "down"))) { // 道を もどる
        st.boat = { t: 0, dir: -1 };
      } else if (st.t > 0.3 && (Input.pressed("jump") || Input.pressed("start") || tap)) {
        if (st.at < 0) { // ふねに のって (ゆきやまは 道を あるいて) 前の ワールドへ
          st.boat = { t: 0, dir: -1 };
          Snd.play(K.road ? "select" : "ufo");
        } else {
          st.enterT = 0;
          Snd.stopMusic();
          Snd.play("appear");
        }
      }
      return -1;
    }

    // ---------------------------------------------------------------- 絵
    let landMask = null; // 島の 上か どうか (橋を かくのに つかう)
    function blobs(g, list, grow, color, dy = 0) {
      g.fillStyle = color;
      for (const [x, y, rx, ry] of list) { g.beginPath(); g.ellipse(x, y + dy, rx + grow, ry + grow, 0, 0, Math.PI * 2); g.fill(); }
    }

    // ---- ゆきやまの よぞら: ほし、つき、オーロラ、おくの 雪山 ----
    const HZ = 96; // 山の ふもと
    const FAR = [[0, 70], [34, 56], [58, 68], [96, 46], [132, 66], [170, 42], [204, 62], [244, 50], [280, 68], [322, 40], [356, 60], [384, 52]];
    const NEAR = [[0, 86], [26, 72], [52, 88], [90, 66], [124, 88], [164, 76], [198, 90], [238, 70], [272, 88], [306, 74], [344, 90], [384, 76]];
    function prof(list, x) {
      for (let i = 0; i < list.length - 1; i++) {
        const [x0, y0] = list[i], [x1, y1] = list[i + 1];
        if (x <= x1) return { y: y0 + (y1 - y0) * (x - x0) / (x1 - x0), pk: y0 < y1 ? list[i] : list[i + 1] };
      }
      return { y: list[list.length - 1][1], pk: list[list.length - 1] };
    }
    function mountains(g) {
      // 山より 上の あさせを けす (そこは よぞら)
      for (let x = 0; x < W; x++) g.clearRect(x, 0, 1, Math.floor(prof(FAR, x).y));
      for (const [list, base, lit, dark, capL, capD, cap] of [
        [FAR, HZ, "#6a74c8", "#4a52a0", "#eef0ff", "#b8bce8", 11],
        [NEAR, HZ + 2, "#3e4a98", "#2a3274", "#dce4ff", "#9aa4d8", 8],
      ]) {
        for (let x = 0; x < W; x++) {
          const { y, pk } = prof(list, x);
          const top = Math.floor(y), shade = x > pk[0];
          g.fillStyle = shade ? dark : lit;
          g.fillRect(x, top, 1, base - top);
          const capY = pk[1] + cap + Math.floor(hash(x, pk[0]) * 4) - (Math.abs(x - pk[0]) % 6 < 2 ? 3 : 0);
          if (top < capY) { g.fillStyle = shade ? capD : capL; g.fillRect(x, top, 1, capY - top); }
          if (!shade && x % 2 === 0 && hash(x, 7) < 0.3) { g.fillStyle = capL; g.fillRect(x, top, 1, 1); }
        }
      }
      // ふもとの もや
      for (let i = 0; i < 6; i++) { g.fillStyle = `rgba(244,248,255,${0.16 * (i + 1)})`; g.fillRect(0, HZ - 10 + i * 2, W, 2); }
    }
    // だんの がけ (こおりの かべ) と 上の 雪
    const CLIFF = ["#3a4a88", "#6a86c4", "#8aa6dc", "#5a74b0", "#a8c0ec"];
    let cliffAt = null;
    function tier(g, T) {
      for (let d = T.h; d >= 1; d--) blobs(g, T.blobs, 0, d === T.h ? CLIFF[0] : d > T.h * 0.45 ? CLIFF[1] : CLIFF[2], d);
      // がけの たての すじ
      const id = g.getImageData(0, 0, W, H), q = id.data;
      const c1 = [0x6a, 0x86, 0xc4], c2 = [0x8a, 0xa6, 0xdc];
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        const k = (y * W + x) * 4;
        const is1 = q[k] === c1[0] && q[k + 1] === c1[1] && q[k + 2] === c1[2], is2 = q[k] === c2[0] && q[k + 1] === c2[1] && q[k + 2] === c2[2];
        if (!is1 && !is2) continue;
        const m = (x + Math.floor(hash(Math.floor(x / 5), 3) * 3)) % 6;
        if (m === 0) { q[k] = 0x5a; q[k + 1] = 0x74; q[k + 2] = 0xb0; }
        else if (m === 2 && is2) { q[k] = 0xa8; q[k + 1] = 0xc0; q[k + 2] = 0xec; }
      }
      g.putImageData(id, 0, 0);
      blobs(g, T.blobs, 0, "#c4d4ee", 1); // ふちの かげ
      blobs(g, T.blobs, 0, C.land, 0);
      // つらら
      const id2 = g.getImageData(0, 0, W, H), r = id2.data;
      g.fillStyle = "#ffffff";
      for (let x = 1; x < W - 1; x++) for (let y = 1; y < H - 4; y++) {
        const k = (y * W + x) * 4, ku = ((y - 1) * W + x) * 4;
        if (r[ku] === 0xc4 && r[ku + 1] === 0xd4 && r[k] !== 0xc4 && r[k] !== 0xf4 && hash(x, y) < 0.35) {
          g.fillRect(x, y, 1, 1 + Math.floor(hash(y, x) * 3));
        }
      }
    }
    // こおった 海 (ところどころ)
    const ICE = [[316, 200, 50, 10]]; // こおった 池 (スケート場)
    function ice(g) {
      blobs(g, ICE, 2, "#5a7ab0");
      blobs(g, ICE, 0, "#a8c8ec");
      blobs(g, ICE.map(([x, y, rx, ry]) => [x - 2, y - 2, rx - 4, ry - 4]), 0, "#cfe6fa");
      g.fillStyle = "#ffffff";
      for (const [x, y, rx, ry] of ICE) {
        for (let i = 0; i < 6; i++) { // ひび と ひかり
          const px = Math.round(x + (hash(i, x) - 0.5) * rx * 1.2), py = Math.round(y + (hash(i, y) - 0.5) * ry * 1.2);
          g.fillRect(px, py, 5, 1); g.fillRect(px + 4, py + 1, 3, 1);
        }
      }
      g.fillStyle = "#8aaad4";
      for (const [x, y, rx, ry] of ICE) for (let i = 0; i < 3; i++) {
        const px = Math.round(x + (hash(i, x + 9) - 0.5) * rx), py = Math.round(y + (hash(i, y + 9) - 0.5) * ry);
        g.fillRect(px, py, 1, 3); g.fillRect(px + 1, py + 2, 4, 1);
      }
    }
    let sky = null;
    function buildSky() {
      const c = document.createElement("canvas");
      c.width = W; c.height = HZ;
      const g = c.getContext("2d");
      const gr = g.createLinearGradient(0, 0, 0, HZ);
      gr.addColorStop(0, "#070822"); gr.addColorStop(0.55, "#15204e"); gr.addColorStop(1, "#33407e");
      g.fillStyle = gr; g.fillRect(0, 0, W, HZ);
      for (let i = 0; i < 160; i++) {
        const x = Math.floor(hash(i, 61) * W), y = Math.floor(hash(i, 62) * HZ * 0.9);
        g.fillStyle = i % 7 ? "rgba(255,255,255,0.55)" : "#fff6c8";
        g.fillRect(x, y, 1, 1);
      }
      // つき
      const mx = 54, my = 36;
      for (const [r, a] of [[22, 0.06], [17, 0.1], [13, 0.16]]) { g.fillStyle = `rgba(255,248,210,${a})`; g.beginPath(); g.arc(mx, my, r, 0, Math.PI * 2); g.fill(); }
      g.fillStyle = "#fff8dc"; g.beginPath(); g.arc(mx, my, 10, 0, Math.PI * 2); g.fill();
      g.fillStyle = "#e8dcb0";
      for (const [dx, dy, r] of [[-3, -2, 2.5], [3, 3, 2], [4, -4, 1.2], [-4, 4, 1.2]]) { g.beginPath(); g.arc(mx + dx, my + dy, r, 0, Math.PI * 2); g.fill(); }
      return c;
    }
    function aurora(t) {
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      for (const [k, col, y0, amp] of [[0, "80,255,170", 40, 8], [1, "90,200,255", 50, 6], [2, "220,110,255", 32, 6]]) {
        for (let x = 0; x < W; x += 2) {
          const y = y0 + Math.sin(x * 0.018 + t * 0.4 + k * 2) * amp + Math.sin(x * 0.05 - t * 0.7 + k) * 3;
          const glow = 0.5 + 0.5 * Math.sin(x * 0.03 - t * 1.1 + k * 1.7);
          const a = (k === 2 ? 0.2 : 0.32) * (0.35 + glow * 0.65);
          const h = 14 + glow * 12;
          ctx.fillStyle = `rgba(${col},${a})`;
          ctx.fillRect(x, Math.round(y), 2, Math.round(h * 0.35));
          ctx.fillStyle = `rgba(${col},${a * 0.6})`;
          ctx.fillRect(x, Math.round(y - h * 0.65), 2, Math.round(h * 0.65));
          ctx.fillStyle = `rgba(255,255,255,${a * 0.5})`;
          ctx.fillRect(x, Math.round(y + h * 0.35) - 1, 2, 1);
        }
      }
      ctx.restore();
      // きらきら ほし
      for (let i = 0; i < 12; i++) {
        const x = Math.floor(hash(i, 71) * W), y = Math.floor(hash(i, 72) * 60) + 4;
        const b = Math.sin(t * 2.5 + i * 1.7);
        if (b < 0.3) continue;
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(x, y, 1, 1);
        if (b > 0.8) { ctx.fillRect(x - 1, y, 3, 1); ctx.fillRect(x, y - 1, 1, 3); }
      }
    }

    // ---- さばく: あつい 空、お日さま、ピラミッド、砂丘の なみ もよう、オアシス ----
    const DH = 74; // 砂丘の はじまり
    function desertGround(g) {
      const gr = g.createLinearGradient(0, 0, 0, DH);
      gr.addColorStop(0, "#3a8ae0"); gr.addColorStop(0.6, "#8ac8f0"); gr.addColorStop(1, "#f4e2b0");
      g.fillStyle = gr; g.fillRect(0, 0, W, DH + 4);
      // お日さま
      for (const [r, a] of [[24, 0.14], [18, 0.24], [14, 0.4]]) { g.fillStyle = `rgba(255,244,190,${a})`; g.beginPath(); g.arc(320, 38, r, 0, Math.PI * 2); g.fill(); }
      g.fillStyle = "#fff8d0"; g.beginPath(); g.arc(320, 38, 10, 0, Math.PI * 2); g.fill();
      // とおくの ピラミッド
      for (const [cx, hgt] of [[70, 30], [104, 20], [236, 26]]) {
        for (let y = 0; y < hgt; y++) {
          const w = Math.round(y * 1.1);
          g.fillStyle = y % 5 === 4 ? "#d4ac68" : "#e8c47c"; g.fillRect(cx - w, DH - hgt + y, w, 1);
          g.fillStyle = y % 5 === 4 ? "#a07a3a" : "#b8904c"; g.fillRect(cx, DH - hgt + y, w + 1, 1);
        }
      }
      // 砂丘 (おく から てまえへ)
      for (const [y0, amp, f, ph, lit, dark] of [[DH - 4, 5, 0.03, 0, "#f0d098", "#d8b070"], [DH + 6, 7, 0.022, 2, "#f2cc84", "#dcac62"]]) {
        for (let x = 0; x < W; x++) {
          const y = Math.round(y0 + Math.sin(x * f + ph) * amp + Math.sin(x * f * 2.7) * 2);
          const shade = Math.cos(x * f + ph) < 0;
          g.fillStyle = shade ? dark : lit; g.fillRect(x, y, 1, H - y);
          g.fillStyle = "#fff0c8"; g.fillRect(x, y, 1, 1);
        }
      }
      g.fillStyle = C.land; g.fillRect(0, DH + 16, W, H);
      // 風の もよう (砂の なみ)
      for (let i = 0; i < 40; i++) {
        const x = Math.floor(hash(i, 51) * W), y = DH + 20 + Math.floor(hash(i, 52) * (H - DH - 30));
        g.fillStyle = "#e2b46c";
        for (let k = 0; k < 14; k++) g.fillRect(x + k, y + Math.round(Math.sin(k * 0.45) * 1.5), 1, 1);
      }
      // オアシス
      for (const [x, y, rx, ry] of K.OASIS) { // 水が かれて ひびわれた オアシス
        for (const [gw, col] of [[6, "#b8a858"], [3, "#d8b070"], [0, "#c89a58"]]) { g.fillStyle = col; g.beginPath(); g.ellipse(x, y, rx + gw, ry + gw, 0, 0, Math.PI * 2); g.fill(); }
        g.fillStyle = "#4a8ad8"; g.beginPath(); g.ellipse(x + 6, y + 2, 4, 1.5, 0, 0, Math.PI * 2); g.fill(); // のこった 水たまり
        g.strokeStyle = "#9a7038"; g.lineWidth = 1;
        for (const [ax, ay, bx2, by2, cx2, cy2] of [[-22, -2, -12, 1, -6, -3], [-8, 4, 0, 1, 8, 5], [4, -4, 12, -1, 20, -3], [-16, 4, -10, 6, -2, 6]]) {
          g.beginPath(); g.moveTo(x + ax, y + ay); g.lineTo(x + bx2, y + by2); g.lineTo(x + cx2, y + cy2); g.stroke();
        }
      }
    }
    function cactus(x, y, t) {
      const O = "#1a3a1a";
      const sw = Math.sin(t * 1.5 + x) > 0.97 ? 1 : 0;
      ctx.fillStyle = O; ctx.fillRect(x - 3, y - 15, 7, 15); ctx.fillRect(x - 8, y - 11, 4, 7); ctx.fillRect(x - 8, y - 6, 6, 3); ctx.fillRect(x + 4, y - 13, 4, 7); ctx.fillRect(x + 3, y - 8, 4, 3);
      ctx.fillStyle = "#4aa84a"; ctx.fillRect(x - 2, y - 14, 5, 14); ctx.fillRect(x - 7, y - 10, 2, 5); ctx.fillRect(x - 7, y - 5, 5, 1); ctx.fillRect(x + 5, y - 12, 2, 5); ctx.fillRect(x + 3, y - 7, 3, 1);
      ctx.fillStyle = "#8ad86a"; ctx.fillRect(x - 1, y - 13, 1, 12);
      ctx.fillStyle = "rgba(120,80,30,0.3)"; ctx.fillRect(x - 4, y, 10, 2);
      if (sw) { ctx.fillStyle = "#ff8ac8"; ctx.fillRect(x, y - 17, 2, 2); }
      else { ctx.fillStyle = "#ff69b4"; ctx.fillRect(x, y - 16, 2, 1); }
    }
    // 4-1 の 目じるし: サボテンと 小さな 砂の 山
    function sandMark(x, y, t) { cactus(x + 2, y, t); }
    // さいごの コースの 目じるし: 大きな ピラミッド
    function pyramidMark(x, y, t) {
      const O = "#3a2410";
      for (let k = 0; k < 22; k++) {
        ctx.fillStyle = O; ctx.fillRect(x - k - 1, y - 22 + k, 2 * k + 3, 1);
        ctx.fillStyle = k % 5 === 4 ? "#d0a860" : "#e8c078"; ctx.fillRect(x - k, y - 22 + k, k, 1);
        ctx.fillStyle = k % 5 === 4 ? "#a07838" : "#b88a48"; ctx.fillRect(x, y - 22 + k, k + 1, 1);
      }
      ctx.fillStyle = "#1a1030"; ctx.fillRect(x - 3, y - 6, 6, 6);
      const k = Math.floor(t * 2) % 4 === 0;
      ctx.fillStyle = "#ffffff"; ctx.fillRect(x - 4, y - 15, 8, 3); ctx.fillStyle = k ? "#e8c078" : "#3aa85a"; ctx.fillRect(x - 1, y - 15, 2, 3);
    }
    function buildGround() {
      const c = document.createElement("canvas");
      c.width = W; c.height = H;
      const g = c.getContext("2d");
      // 海 (とおくは こい 青)。ゆきやまは 上が よぞら (sky に かく) なので 山の ふもとから 下だけ
      g.fillStyle = kind === "snow" ? "#e2ebfa" : kind === "desert" ? C.land : C.sea; // ゆきやまは 海なし。下は ひくい 雪の だいち
      g.fillRect(0, kind === "snow" ? HZ - 12 : 0, W, H);
      if (kind === "desert") desertGround(g);
      if (kind === "snow") for (let i = 0; i < 260; i++) {
        g.fillStyle = i % 3 ? "#cfdcf2" : "#ffffff";
        g.fillRect(Math.floor(hash(i, 81) * W), HZ + Math.floor(hash(i, 82) * (H - HZ)), 2, 1);
      }
      // 島の まわりの あさせ
      blobs(g, ISLAND, 16, C.ring[0]);
      blobs(g, ISLAND, 9, C.ring[1]);
      blobs(g, ISLAND, 4, C.ring[2]);
      if (kind === "snow") {
        for (const T of K.TIERS) blobs(g, T.blobs, 3, "rgba(90,110,170,0.25)", T.h); // がけの 下の かげ
        ice(g);
        tier(g, K.TIERS[0]);
        mountains(g); // 雪山の ふもとが おくの だんに つながる
        for (const T of K.TIERS.slice(1)) tier(g, T);
      }
      // すなはま / 雪原
      blobs(g, ISLAND, 1, C.edge);
      blobs(g, ISLAND, 0, C.land);
      // さんご (あさせの 中の ピンクと オレンジ)
      for (const [x, y] of K.CORALS || []) {
        for (const [dx, dy, c] of [[0, 0, "#ff7a9a"], [3, 1, "#ffa860"], [-3, 2, "#ff9ac8"], [1, 3, "#ff7a9a"], [5, -1, "#ffd0e0"]]) {
          g.fillStyle = "#c84a6a"; g.fillRect(x + dx - 1, y + dy, 3, 2);
          g.fillStyle = c; g.fillRect(x + dx, y + dy - 1, 2, 2);
        }
      }
      if (kind === "beach" && GATE) {
        // せきしょの 島から 上は ゆきやまへ つづく 陸 (上に いくほど 雪)
        const d = g.getImageData(0, 0, W, 56), q = d.data;
        const E = [0xd8, 0xb0, 0x70], Ld = [0xf6, 0xdc, 0x9a];
        for (let y = 0; y < 56; y++) for (let x = 120; x < 220; x++) {
          const k = (y * W + x) * 4;
          const snow = y < 38 || (y < 52 && hash(x, y) < (52 - y) / 14);
          if (!snow) continue;
          if (q[k] === Ld[0] && q[k + 1] === Ld[1] && q[k + 2] === Ld[2]) { q[k] = 0xf4; q[k + 1] = 0xf8; q[k + 2] = 0xff; }
          else if (q[k] === E[0] && q[k + 1] === E[1] && q[k + 2] === E[2]) { q[k] = 0x8a; q[k + 1] = 0xa8; q[k + 2] = 0xc8; }
        }
        g.putImageData(d, 0, 0);
      }
      const img = g.getImageData(0, 0, W, H).data;
      if (kind === "snow") forest = makeForest((x, y) => { if (x < 0 || x >= W) return x < 0 && y > 100 && y < 122; const k = (y * W + x) * 4; return img[k] === 0xf4 && img[k + 1] === 0xf8 && img[k + 2] === 0xff && y < 134; });
      cliffAt = (x, y) => { const k = (Math.round(y) * W + Math.round(x)) * 4; return CLIFF.some((h) => img[k] === parseInt(h.slice(1, 3), 16) && img[k + 1] === parseInt(h.slice(3, 5), 16) && img[k + 2] === parseInt(h.slice(5, 7), 16)); };
      landMask = (x, y) => { const k = (Math.round(y) * W + Math.round(x)) * 4; return (img[k] === L0[0] && img[k + 1] === L0[1] && img[k + 2] === L0[2]) || (img[k] === 0xf4 && img[k + 1] === 0xf8 && img[k + 2] === 0xff); };
      const rgb = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
      const L0 = rgb(C.land), S0 = rgb(C.sea);
      const isLand = (x, y) => { const k = (y * W + x) * 4; return img[k] === L0[0] && img[k + 1] === L0[1] && img[k + 2] === L0[2]; };
      for (let i = 0; i < 500; i++) {
        const x = Math.floor(hash(i, 31) * W), y = Math.floor(hash(i, 32) * H);
        if (!isLand(x, y)) continue;
        g.fillStyle = i % 3 ? C.dot[0] : C.dot[1];
        g.fillRect(x, y, kind === "snow" ? 2 : 1, 1);
        if (kind === "beach" && i % 37 === 0) { g.fillStyle = "#ffb0c0"; g.fillRect(x, y, 2, 1); g.fillRect(x, y - 1, 1, 1); } // かいがら
      }
      // 海の きらきら (雪の 海には 小さい 流氷)
      for (let i = 0; i < 70; i++) {
        const x = Math.floor(hash(i, 41) * W), y = Math.floor(hash(i, 42) * H);
        const k = (y * W + x) * 4;
        if (img[k] !== S0[0] || img[k + 1] !== S0[1]) continue;
        if (kind === "snow" && i % 5 === 0) {
          g.fillStyle = "#8ab0d8"; g.fillRect(x - 1, y + 1, 9, 3);
          g.fillStyle = "#ffffff"; g.fillRect(x, y, 7, 3);
          continue;
        }
        g.fillStyle = i % 2 ? C.seaHi : C.seaLo;
        g.fillRect(x, y, 4, 1);
      }
      if (kind === "desert") { // 砂の つぶ
        for (let i = 0; i < 700; i++) {
          const x = Math.floor(hash(i, 91) * W), y = DH + Math.floor(hash(i, 92) * (H - DH));
          const k = (y * W + x) * 4;
          if (img[k] !== L0[0] || img[k + 1] !== L0[1]) continue;
          g.fillStyle = i % 3 ? C.dot[0] : C.dot[1];
          g.fillRect(x, y, 2, 1);
        }
      }
      if (K.road) return c; // ゆきやまは ふなつきばの かわりに 道 (draw で かく)
      // ふなつきば (木の さんばし)
      g.fillStyle = "#5a3418";
      g.fillRect(DOCK.x - 26, DOCK.y - 2, 30, 8);
      g.fillStyle = "#c88a4a";
      for (let x = DOCK.x - 25; x < DOCK.x + 3; x += 4) g.fillRect(x, DOCK.y - 1, 3, 6);
      g.fillStyle = "#5a3418";
      for (const x of [DOCK.x - 24, DOCK.x - 12, DOCK.x]) g.fillRect(x, DOCK.y + 5, 2, 5);
      return c;
    }

    function palm(x, y, dir, t) {
      // みき (少し まがる)
      for (let k = 0; k < 18; k++) {
        const bx = x + Math.round(Math.sin(k / 18 * 1.4) * 5 * dir);
        ctx.fillStyle = "#3a2410"; ctx.fillRect(bx - 2, y - k, 5, 1);
        ctx.fillStyle = k % 3 ? "#a86a38" : "#8a5428"; ctx.fillRect(bx - 1, y - k, 3, 1);
      }
      const tx = x + Math.round(Math.sin(1.4) * 5 * dir), ty = y - 18;
      const sway = Math.sin(t * 1.5 + x) * 1;
      // は っぱ
      for (const [ang, len] of [[-2.6, 12], [-1.9, 10], [-1.2, 10], [-0.5, 12], [0.2, 9], [-3.3, 9]]) {
        for (let k = 0; k < len; k++) {
          const lx = tx + Math.cos(ang) * k + sway, ly = ty + Math.sin(ang) * k * 0.6 + (k * k) * 0.04;
          ctx.fillStyle = "#1e5a2a"; ctx.fillRect(Math.round(lx) - 1, Math.round(ly) - 1, 3, 3);
        }
        for (let k = 0; k < len; k++) {
          const lx = tx + Math.cos(ang) * k + sway, ly = ty + Math.sin(ang) * k * 0.6 + (k * k) * 0.04;
          ctx.fillStyle = k % 2 ? "#4ab04a" : "#6ad05a"; ctx.fillRect(Math.round(lx), Math.round(ly), 1, 1);
        }
      }
      // ヤシの実
      ctx.fillStyle = "#5a3418"; ctx.fillRect(tx - 2, ty + 1, 2, 2); ctx.fillRect(tx + 1, ty + 1, 2, 2);
    }

    function parasol(x, y, col) {
      ctx.fillStyle = "#3a2410"; ctx.fillRect(x, y - 14, 1, 14);
      ctx.fillStyle = "#1a1030"; ctx.beginPath(); ctx.ellipse(x, y - 13, 11, 6, 0, Math.PI, 0); ctx.fill();
      for (let i = 0; i < 5; i++) {
        ctx.fillStyle = i % 2 ? "#ffffff" : col;
        ctx.beginPath(); ctx.moveTo(x, y - 18); ctx.lineTo(x - 10 + i * 4, y - 13); ctx.lineTo(x - 6 + i * 4, y - 13); ctx.fill();
      }
      // しいた タオル
      ctx.fillStyle = col; ctx.fillRect(x - 7, y - 2, 10, 4);
      ctx.fillStyle = "#ffffff"; ctx.fillRect(x - 7, y - 1, 10, 1);
    }

    // 岩礁: ごつごつした 岩に、しろい なみが くだける
    function rock(x, y, sz, t) {
      const O = "#1a1030";
      const f = (Math.sin(t * 2.2 + x * 0.3) + 1) / 2;
      ctx.fillStyle = "rgba(255,255,255,0.75)";
      ctx.beginPath(); ctx.ellipse(x, y + sz * 0.5, sz + 2 + f * 2, sz * 0.5 + 1 + f, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = O;
      ctx.beginPath(); ctx.moveTo(x - sz - 1, y + sz * 0.5); ctx.lineTo(x - sz * 0.6, y - sz * 0.6); ctx.lineTo(x - sz * 0.1, y - sz - 1); ctx.lineTo(x + sz * 0.5, y - sz * 0.7); ctx.lineTo(x + sz + 1, y + sz * 0.5); ctx.fill();
      ctx.fillStyle = "#6a6a7a";
      ctx.beginPath(); ctx.moveTo(x - sz, y + sz * 0.4); ctx.lineTo(x - sz * 0.55, y - sz * 0.5); ctx.lineTo(x - sz * 0.1, y - sz); ctx.lineTo(x + sz * 0.45, y - sz * 0.6); ctx.lineTo(x + sz, y + sz * 0.4); ctx.fill();
      ctx.fillStyle = "#9a9aaa";
      ctx.beginPath(); ctx.moveTo(x - sz * 0.55, y - sz * 0.5); ctx.lineTo(x - sz * 0.1, y - sz); ctx.lineTo(x, y - sz * 0.2); ctx.fill();
    }

    // すなの お城
    function sandCastle(x, y) {
      const O = "#8a6030";
      ctx.fillStyle = O; ctx.fillRect(x - 9, y - 8, 19, 9);
      ctx.fillStyle = "#ffe0a0"; ctx.fillRect(x - 8, y - 7, 17, 7);
      ctx.fillStyle = O; ctx.fillRect(x - 4, y - 15, 9, 8);
      ctx.fillStyle = "#ffe0a0"; ctx.fillRect(x - 3, y - 14, 7, 7);
      for (const dx of [-8, -4, 4, 8]) { ctx.fillStyle = O; ctx.fillRect(x + dx, y - 10, 2, 2); }
      ctx.fillStyle = "#5a3418"; ctx.fillRect(x - 1, y - 4, 3, 4);
      ctx.fillStyle = "#3a2410"; ctx.fillRect(x, y - 21, 1, 7);
      ctx.fillStyle = "#ff5a8a"; ctx.fillRect(x + 1, y - 21, 4, 3);
    }

    // うきわで ぷかぷか 泳ぐ ポポ
    function swimmer(x, y, pal, key, t, ph) {
      const bob = Math.round(Math.sin(t * 2.5 + ph) * 1.5);
      ctx.drawImage(A.popoFrame("idle", key, pal || null), 0, 0, 32, 20, Math.round(x - 8), Math.round(y - 10 + bob), 16, 10);
      ctx.fillStyle = "#1a1030"; ctx.beginPath(); ctx.ellipse(x, y + bob + 1, 10, 4, 0, 0, Math.PI * 2); ctx.fill();
      for (let i = 0; i < 4; i++) {
        ctx.fillStyle = i % 2 ? "#ffffff" : "#ff5a6a";
        ctx.beginPath(); ctx.ellipse(x, y + bob + 1, 9, 3, 0, (i * Math.PI) / 2, ((i + 1) * Math.PI) / 2); ctx.lineTo(x, y + bob + 1); ctx.fill();
      }
      ctx.fillStyle = "#4ac8d8"; ctx.beginPath(); ctx.ellipse(x, y + bob + 1, 4, 1.5, 0, 0, Math.PI * 2); ctx.fill();
      // 水の わっか
      ctx.fillStyle = "rgba(255,255,255,0.6)";
      const r = (t * 8 + ph * 5) % 14;
      ctx.fillRect(Math.round(x - 10 - r / 2), y + 4, 3, 1);
      ctx.fillRect(Math.round(x + 8 + r / 2), y + 4, 3, 1);
    }

    function boat(x, y, withPopo) {
      ctx.fillStyle = "#1a1030";
      ctx.beginPath(); ctx.moveTo(x - 16, y - 4); ctx.lineTo(x + 16, y - 4); ctx.lineTo(x + 11, y + 4); ctx.lineTo(x - 11, y + 4); ctx.fill();
      ctx.fillStyle = "#ffffff"; ctx.fillRect(x - 14, y - 3, 28, 3);
      ctx.fillStyle = "#ff5a8a"; ctx.fillRect(x - 12, y, 24, 3);
      // ほ
      ctx.fillStyle = "#3a2410"; ctx.fillRect(x - 1, y - 22, 2, 19);
      ctx.fillStyle = "#1a1030"; ctx.beginPath(); ctx.moveTo(x + 1, y - 22); ctx.lineTo(x + 13, y - 7); ctx.lineTo(x + 1, y - 7); ctx.fill();
      ctx.fillStyle = "#fff6e0"; ctx.beginPath(); ctx.moveTo(x + 2, y - 19); ctx.lineTo(x + 11, y - 8); ctx.lineTo(x + 2, y - 8); ctx.fill();
      if (withPopo) ctx.drawImage(A.popoFrame("idle", "normal", null), x - 15, y - 26, 24, 24);
    }

    function drawPath(seg, upto, locked, pt) {
      for (let u = 0; u <= upto; u += pt === eastPoint ? 0.018 : 0.07) {
        const p = pt ? pt(u) : pathPoint(seg, u);
        if (locked) {
          if (Math.floor(u / 0.07) % 2) continue;
          ctx.fillStyle = kind === "snow" ? "rgba(90,120,170,0.6)" : kind === "desert" ? "rgba(140,90,40,0.6)" : "rgba(160,120,70,0.6)";
          ctx.fillRect(Math.round(p.x) - 1, Math.round(p.y), 2, 2);
          continue;
        }
        if (kind === "beach" && landMask && !landMask(p.x, p.y)) { // 海の 上は 木の 橋
          ctx.fillStyle = "#5a3418"; ctx.fillRect(Math.round(p.x) - 2, Math.round(p.y) - 4, 5, 10);
          ctx.fillStyle = "#c88a4a"; ctx.fillRect(Math.round(p.x) - 1, Math.round(p.y) - 3, 3, 8);
          ctx.fillStyle = "rgba(255,255,255,0.5)"; ctx.fillRect(Math.round(p.x) - 1, Math.round(p.y) + 7, 3, 1);
          continue;
        }
        if (kind === "snow" && cliffAt && cliffAt(p.x, p.y)) { // がけは こおりの かいだん
          ctx.fillStyle = "#3a4a88"; ctx.fillRect(Math.round(p.x) - 4, Math.round(p.y) - 1, 9, 4);
          ctx.fillStyle = "#e8f4ff"; ctx.fillRect(Math.round(p.x) - 4, Math.round(p.y) - 2, 9, 2);
          continue;
        }
        ctx.fillStyle = C.path[0];
        ctx.fillRect(Math.round(p.x) - 2, Math.round(p.y) - 1, 5, 4);
        ctx.fillStyle = C.path[1];
        ctx.fillRect(Math.round(p.x) - 1, Math.round(p.y) - 1, 3, 3);
      }
    }

    // 2-1 の 目じるし: なみの 上で ゆれる 水色の クラゲ
    function jellyMark(x, y, t) {
      const O = "#1a1030";
      for (let k = 0; k < 3; k++) { // なみ
        const wx = x - 14 + k * 10;
        ctx.fillStyle = "#3a8ad8"; ctx.beginPath(); ctx.ellipse(wx + 4, y + 1, 6, 3, 0, Math.PI, 0); ctx.fill();
        ctx.fillStyle = "#ffffff"; ctx.fillRect(wx + 1, y - 2, 4, 1);
      }
      const bob = Math.round(Math.sin(t * 2.6) * 2);
      const jy = y - 12 + bob;
      ctx.fillStyle = O; ctx.beginPath(); ctx.ellipse(x, jy, 9, 8, 0, Math.PI, 0); ctx.fill(); ctx.fillRect(x - 9, jy, 19, 2);
      ctx.fillStyle = "#7fd8ff"; ctx.beginPath(); ctx.ellipse(x, jy, 8, 7, 0, Math.PI, 0); ctx.fill();
      ctx.fillStyle = "#e8fbff"; ctx.fillRect(x - 5, jy - 5, 2, 2);
      ctx.fillStyle = O; ctx.fillRect(x - 3, jy - 3, 2, 2); ctx.fillRect(x + 2, jy - 3, 2, 2);
      for (let i = 0; i < 4; i++) {
        const lx = x - 6 + i * 4, wob = Math.floor(t * 4 + i) % 2;
        ctx.fillStyle = O; ctx.fillRect(lx + wob, jy + 2, 1, 4);
      }
    }

    // 2-2 の 目じるし: すなの はしらと、上がったり 下がったり する 海
    function shipMark(x, y, t) { // 2-4: せんかん
      const O = "#1a1030", F = (a, b, w, h, c) => { ctx.fillStyle = c; ctx.fillRect(Math.round(x + a), Math.round(y + b), w, h); };
      for (let k = 0; k < 3; k++) { const u = (t * 0.5 + k / 3) % 1; ctx.globalAlpha = 1 - u; F(2 - u * 8, -25 - u * 10, 4, 4, "#6a6480"); ctx.globalAlpha = 1; }
      for (let k = 0; k < 8; k++) { F(-18 + k, -9 + k, 38 - k * 2, 2, O); if (k < 7) F(-17 + k, -8 + k, 36 - k * 2, 1, k > 4 ? "#c82a3a" : "#7a8498"); }
      F(-7, -17, 15, 9, O); F(-6, -16, 13, 8, "#a8b2c4"); F(-4, -13, 3, 3, "#ffe08a"); F(1, -13, 3, 3, "#ffe08a"); F(1, -24, 6, 8, O); F(2, -23, 4, 7, "#c82a3a");
      F(-17, -13, 9, 5, O); F(-16, -12, 7, 4, "#7a8498"); F(-24, -12, 8, 3, O); F(-23, -11, 7, 1, "#a8b2c4");
    }
    function surfMark(x, y, t) { // 2-3: 大きな 波と サーフボード
      const O = "#1a1030", E = (a, b, rx, ry, c) => { ctx.fillStyle = c; ctx.beginPath(); ctx.ellipse(a, b, rx, ry, 0, 0, Math.PI * 2); ctx.fill(); }, b = Math.sin(t * 3) * 1.5;
      E(x + 9, y - 13, 5, 14, O); E(x + 9, y - 13, 4, 13, "#ffd23a"); ctx.fillStyle = "#ff5a8a"; ctx.fillRect(x + 8, y - 25, 2, 24);
      for (let k = 0; k < 20; k++) { const w = k < 6 ? 8 + k : 13 - Math.sin((k - 6) / 14 * Math.PI) * 6 + (k - 6) * 0.5; ctx.fillStyle = O; ctx.fillRect(x - 15, y - 19 + k + b * 0.4, w + 3, 2); ctx.fillStyle = k < 8 ? "#4ab8f4" : "#2a88d8"; ctx.fillRect(x - 14, y - 19 + k + b * 0.4, w, 1); }
      for (let k = 0; k < 4; k++) E(x - 12 + k * 4, y - 19 + b * 0.4 + (k === 3 ? 2 : 0), 3, 3, "#ffffff");
    }
    function subMark(x, y, t) { // 2-5: 海の 中の 火山と せんすいかん
      const O = "#1a1030", F = (a, b, w, h, c) => { ctx.fillStyle = c; ctx.fillRect(Math.round(x + a), Math.round(y + b), w, h); }, b = Math.sin(t * 2) * 1.5;
      for (let k = 0; k < 16; k++) { F(6 - k * 0.6 - 1, -20 + k, 7 + k * 1.2 | 0, 1, O); F(6 - k * 0.6, -20 + k, 5 + k * 1.2 | 0, 1, k < 3 ? "#ff7a2a" : k % 5 === 4 ? "#4a4668" : "#6a6290"); } for (let k = 0; k < 4; k++) { const u = (t * 0.6 + k / 4) % 1; ctx.globalAlpha = 1 - u; F(7 + Math.sin(k * 3 + t * 2) * 4, -23 - u * 18, 3, 3, k % 2 ? "#ffffff" : "#ffb07a"); ctx.globalAlpha = 1; }
      F(-17, -15 + b, 19, 11, O); F(-16, -14 + b, 17, 9, "#ff69b4"); F(-16, -14 + b, 17, 2, "#ffc0dc"); F(-10, -19 + b, 6, 5, O); F(-9, -18 + b, 4, 4, "#ff8ac4"); F(-6, -13 + b, 7, 7, O); F(-5, -12 + b, 5, 5, "#bfeeff"); F(-19, -12 + b, 2, 5, "#e0e4f0"); ctx.globalAlpha = 0.4; F(-20, -5, 40, 5, "#4ac8e8"); ctx.globalAlpha = 1;
    }
    function wonderMark(x, y, t) { // 2-6: わくわくの ふしぎな しま (半分 青い 水、半分 あつい 水)
      const O = "#1a1030", F = (a, b, w, h, c) => { ctx.fillStyle = c; ctx.fillRect(Math.round(x + a), Math.round(y + b), w, h); }, q = Math.round(4 + (Math.sin(t * 1.5) * 0.5 + 0.5) * 9);
      for (let k = 0; k < 24; k++) { const w = 3 + k * 0.55; F(-w - 1, -27 + k, w * 2 + 3 | 0, 1, O); F(-w, -27 + k, w * 2 + 1 | 0, 1, k < 7 ? "#7ad85a" : k % 6 === 5 ? "#8a6a4a" : "#b08a5a"); } F(-1, -34, 2, 8, "#8a5a34"); F(-6, -36, 5, 2, "#3aa858"); F(1, -36, 5, 2, "#3aa858"); F(-3, -38, 6, 3, "#3aa858");
      ctx.globalAlpha = 0.8; F(-20, -q, 20, q, "#3a9ae8"); F(0, -q, 20, q, "#ff7a3a"); ctx.globalAlpha = 1; F(-20, -q, 20, 1, "#ffffff"); F(0, -q, 20, 1, "#ffe0a0"); for (let k = 0; k < 2; k++) { const u = (t * 0.7 + k / 2) % 1; ctx.globalAlpha = 0.7 * (1 - u); F(7 + k * 6, -q - 4 - u * 12, 3, 3, "#ffffff"); ctx.globalAlpha = 1; }
    }
    function tideMark(x, y, t) {
      const O = "#1a1030";
      ctx.fillStyle = O; ctx.fillRect(x - 6, y - 17, 12, 17);
      ctx.fillStyle = "#e8c890"; ctx.fillRect(x - 5, y - 16, 10, 16);
      ctx.fillStyle = "#fff0c0"; ctx.fillRect(x - 5, y - 16, 10, 2);
      ctx.fillStyle = "#c8a060"; ctx.fillRect(x - 2, y - 10, 3, 1); ctx.fillRect(x + 1, y - 5, 3, 1);
      const lv = Math.round(5 + (Math.sin(t * 1.4) * 0.5 + 0.5) * 8); // 水の 高さ
      ctx.globalAlpha = 0.8;
      ctx.fillStyle = "#3a8ad8"; ctx.fillRect(x - 13, y - lv, 26, lv);
      ctx.globalAlpha = 1;
      ctx.fillStyle = "#ffffff"; ctx.fillRect(x - 13, y - lv, 7, 1); ctx.fillRect(x + 6, y - lv, 7, 1);
      ctx.fillStyle = O; ctx.fillRect(x - 13, y - lv - 3, 6, 3); // いかだ
      ctx.fillStyle = "#b8763a"; ctx.fillRect(x - 12, y - lv - 2, 4, 1);
    }

    // ---- ポポゆきやまの かざり
    const PINES = [[126, 112], [192, 100], [232, 96], [312, 100], [388, 112], [52, 150], [150, 170], [272, 150], [196, 140]];
    function pine(x, y, sc = 1, far = 0) {
      const S = (v) => Math.max(1, Math.round(v * sc));
      ctx.fillStyle = "#3a2410"; ctx.fillRect(x - 1, y - S(4), sc < 0.8 ? 2 : 3, S(5));
      const leaf = far > 0.5 ? "#2e5e5a" : far > 0 ? "#2a6c58" : "#2a7a5a";
      for (let k = 0; k < 3; k++) {
        const w = (9 - k * 2) * sc, ty = y - S(4) - Math.round(k * 6 * sc), h = 8 * sc;
        ctx.fillStyle = "#1a1030"; ctx.beginPath(); ctx.moveTo(x - w - 1, ty + 1); ctx.lineTo(x + 0.5, ty - h - 1); ctx.lineTo(x + w + 2, ty + 1); ctx.fill();
        ctx.fillStyle = leaf; ctx.beginPath(); ctx.moveTo(x - w, ty); ctx.lineTo(x + 0.5, ty - h); ctx.lineTo(x + w + 1, ty); ctx.fill();
        ctx.fillStyle = "#ffffff"; ctx.fillRect(Math.round(x - w + 1), ty - 1, Math.max(1, Math.round(w * 2 - 1)), 1); ctx.fillRect(x - 1, Math.round(ty - h + 1), 3, 2);
      }
    }
    // 左上の 森: 上の だんの 雪の 上に、すこし ずつ ずらして 木を うえる (おくほど 小さい)
    let forest = null;
    function makeForest(isTop) {
      const out = [];
      for (let i = 0; i < 400 && out.length < 34; i++) {
        const x = Math.round(hash(i, 91) * 120) - 4, y = 92 + Math.round(hash(i, 92) * 36);
        if (!isTop(x, y) || !isTop(x, y + 4) || !isTop(x - 6, y) || !isTop(x + 6, y)) continue; // がけの きわは さける
        if (out.some((q) => Math.abs(q.x - x) < 9 && Math.abs(q.y - y) < 5)) continue;
        if (Math.abs(x - 150) < 16 && Math.abs(y - 116) < 20) continue; // 3-2 の まわり
        const sc = 0.6 + (y - 92) / 36 * 0.4 + hash(i, 93) * 0.12;
        out.push({ x, y, sc, far: 1 - (y - 92) / 36 });
      }
      return out;
    }
    function kamakura(x, y) { // かまくら (雪の おうち)
      ctx.fillStyle = "#1a1030"; ctx.beginPath(); ctx.ellipse(x, y, 13, 11, 0, Math.PI, 0); ctx.fill();
      ctx.fillStyle = "#ffffff"; ctx.beginPath(); ctx.ellipse(x, y, 12, 10, 0, Math.PI, 0); ctx.fill();
      ctx.fillStyle = "#c8dcf0"; ctx.fillRect(x - 11, y - 2, 22, 2);
      ctx.fillStyle = "#1a1030"; ctx.beginPath(); ctx.ellipse(x, y, 5, 6, 0, Math.PI, 0); ctx.fill();
      ctx.fillStyle = "#ffb050"; ctx.beginPath(); ctx.ellipse(x, y, 3, 4, 0, Math.PI, 0); ctx.fill(); // 中の あかり
    }
    function snowman(x, y, t) {
      ctx.fillStyle = "#1a1030"; ctx.beginPath(); ctx.arc(x, y - 4, 6, 0, Math.PI * 2); ctx.fill(); ctx.beginPath(); ctx.arc(x, y - 13, 4.5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#ffffff"; ctx.beginPath(); ctx.arc(x, y - 4, 5, 0, Math.PI * 2); ctx.fill(); ctx.beginPath(); ctx.arc(x, y - 13, 3.5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#1a1030"; ctx.fillRect(x - 2, y - 14, 1, 1); ctx.fillRect(x + 1, y - 14, 1, 1);
      ctx.fillStyle = "#ff8a2a"; ctx.fillRect(x, y - 13, 3, 1);
      ctx.fillStyle = "#ff5a6a"; ctx.fillRect(x - 4, y - 10, 8, 2); ctx.fillRect(x + 2, y - 9, 2, 3 + Math.round(Math.sin(t * 3)));
      ctx.fillStyle = "#3a2410"; ctx.fillRect(x - 9, y - 8, 4, 1); ctx.fillRect(x + 6, y - 8, 4, 1);
    }
    function skater(x, y, pal, key, t, ph) {
      const dx = Math.sin(t * 1.2 + ph) * 18;
      const dir = Math.cos(t * 1.2 + ph) > 0 ? "right" : "left";
      ctx.drawImage(A.popoFrame("walk_" + dir + "1", key + dir, pal || null), Math.round(x + dx - 8), Math.round(y - 15), 16, 16);
      ctx.fillStyle = "rgba(255,255,255,0.8)"; ctx.fillRect(Math.round(x + dx - (dir === "right" ? 12 : -6)), y, 6, 1);
    }
    function snowfall(t) {
      ctx.fillStyle = "#ffffff";
      for (let i = 0; i < 60; i++) {
        const x = (hash(i, 51) * W + Math.sin(t + i) * 6 + t * 6) % W;
        const y = (hash(i, 52) * H + t * (14 + (i % 4) * 5)) % H;
        ctx.fillRect(Math.round(x), Math.round(y), i % 5 ? 1 : 2, i % 5 ? 1 : 2);
      }
    }
    // 3-1 の 目じるし: つららの さがった 氷の ブロック
    function iceMark(x, y, t) {
      const O = "#1a1030";
      ctx.fillStyle = O; ctx.fillRect(x - 13, y - 17, 26, 12);
      ctx.fillStyle = "#a8e0ff"; ctx.fillRect(x - 12, y - 16, 24, 10);
      ctx.fillStyle = "#e8f8ff"; ctx.fillRect(x - 11, y - 15, 10, 2); ctx.fillRect(x + 4, y - 12, 5, 1);
      ctx.fillStyle = "#ffffff"; ctx.fillRect(x - 13, y - 19, 26, 3);
      for (const [dx, h] of [[-9, 7], [-3, 10], [3, 6], [8, 9]]) {
        const drip = Math.floor(t * 2 + dx) % 4 === 0 ? 1 : 0;
        ctx.fillStyle = O; ctx.beginPath(); ctx.moveTo(dx + x - 2, y - 6); ctx.lineTo(dx + x + 2, y - 6); ctx.lineTo(dx + x, y - 6 + h + 1); ctx.fill();
        ctx.fillStyle = "#c8f0ff"; ctx.beginPath(); ctx.moveTo(dx + x - 1, y - 6); ctx.lineTo(dx + x + 1, y - 6); ctx.lineTo(dx + x, y - 6 + h); ctx.fill();
        if (drip) { ctx.fillStyle = "#8ad0ff"; ctx.fillRect(dx + x, y - 4 + h, 1, 2); }
      }
    }

    // アラビアンな お城 (たまねぎの やね)
    function castleNode(x, y, t) {
      const O = "#1a1030";
      const box = (dx, w, h) => { ctx.fillStyle = O; ctx.fillRect(x + dx - 1, y - h - 1, w + 2, h + 2); ctx.fillStyle = "#f8ecd8"; ctx.fillRect(x + dx, y - h, w, h); ctx.fillStyle = "#d8b8a0"; ctx.fillRect(x + dx + w - 2, y - h, 2, h); };
      const dome = (dx, by, ws, c) => ws.forEach((w, k) => { ctx.fillStyle = O; ctx.fillRect(x + dx - w - 1, by - k, w * 2 + 2, 1); ctx.fillStyle = c; ctx.fillRect(x + dx - w, by - k, w * 2, 1); });
      box(-18, 6, 18); box(12, 6, 18); box(-11, 22, 13);
      dome(-15, y - 19, [3, 4, 4, 3, 2, 1, 0], "#3a8ae0"); dome(15, y - 19, [3, 4, 4, 3, 2, 1, 0], "#3a8ae0");
      dome(0, y - 14, [6, 8, 9, 9, 8, 7, 5, 4, 2, 1, 1, 0], "#8a4ad8");
      ctx.fillStyle = "#ffd23a"; ctx.fillRect(x - 1, y - 29, 2, 4); ctx.fillRect(x - 11, y - 13, 22, 1);
      ctx.fillStyle = O; ctx.fillRect(x - 3, y - 8, 6, 8);
      if (Math.floor(t * 2) % 2) { ctx.fillStyle = "#ffffff"; ctx.fillRect(x - 5, y - 22, 1, 3); ctx.fillRect(x - 6, y - 21, 3, 1); }
      A.drawText(ctx, "CASTLE", x, y + 4, "#ffe08a", { align: "center", outline: O });
    }

    // ひみつの 点: 海べの ほらあな (中が きらきら)
    function drawSecretNode(t) {
      const n = SEC, O = "#1a1030";
      if (kind === "desert") { castleNode(n.x, n.y, t); return; }
      ctx.fillStyle = O; ctx.beginPath(); ctx.ellipse(n.x, n.y - 6, 13, 12, 0, Math.PI, 0); ctx.fill(); ctx.fillRect(n.x - 13, n.y - 6, 26, 7);
      ctx.fillStyle = "#8a7a6a"; ctx.beginPath(); ctx.ellipse(n.x, n.y - 6, 12, 11, 0, Math.PI, 0); ctx.fill(); ctx.fillRect(n.x - 12, n.y - 6, 24, 6);
      ctx.fillStyle = "#b0a090"; ctx.fillRect(n.x - 9, n.y - 15, 5, 2); ctx.fillRect(n.x + 3, n.y - 13, 4, 2);
      ctx.fillStyle = "#1e3a78"; ctx.beginPath(); ctx.ellipse(n.x, n.y, 7, 9, 0, Math.PI, 0); ctx.fill();
      if (Math.floor(t * 3) % 2) { ctx.fillStyle = "#ffd23a"; ctx.fillRect(n.x - 2, n.y - 5, 2, 2); ctx.fillRect(n.x + 2, n.y - 3, 1, 1); }
      A.drawText(ctx, env.secret.name, n.x, n.y + 6, "#9ad8ff", { align: "center", outline: "#1a1030" });
    }

    // せきしょ: 木の 門と かわらの やね。ボスが いる 間は ドクロの はたと ドクロボム たいちょう
    function drawGateNode(t) {
      const n = GATE, O = "#1a1030";
      const beaten = gateBeaten() && !(st.greveal && st.greveal.t < 0.8);
      const x = n.x, y = n.y;
      // はしら と かべ
      ctx.fillStyle = O; ctx.fillRect(x - 15, y - 18, 6, 19); ctx.fillRect(x + 9, y - 18, 6, 19);
      ctx.fillStyle = "#a86a38"; ctx.fillRect(x - 14, y - 17, 4, 17); ctx.fillRect(x + 10, y - 17, 4, 17);
      ctx.fillStyle = O; ctx.fillRect(x - 10, y - 18, 20, 5);
      ctx.fillStyle = "#f4ead8"; ctx.fillRect(x - 9, y - 17, 18, 3);
      // やね
      ctx.fillStyle = O; ctx.beginPath(); ctx.moveTo(x - 21, y - 17); ctx.lineTo(x - 15, y - 25); ctx.lineTo(x + 15, y - 25); ctx.lineTo(x + 21, y - 17); ctx.fill();
      ctx.fillStyle = "#4a5a7a"; ctx.beginPath(); ctx.moveTo(x - 19, y - 18); ctx.lineTo(x - 14, y - 24); ctx.lineTo(x + 14, y - 24); ctx.lineTo(x + 19, y - 18); ctx.fill();
      ctx.fillStyle = "#6a7a9a"; for (let k = -14; k < 14; k += 4) ctx.fillRect(x + k, y - 23, 2, 5);
      // はた
      ctx.fillStyle = "#3a2410"; ctx.fillRect(x - 1, y - 36, 2, 12);
      const wv = Math.floor(t * 4) % 2;
      ctx.fillStyle = O; ctx.fillRect(x + 1, y - 36, 11, 8);
      ctx.fillStyle = beaten ? "#ff69b4" : "#3a3a4c"; ctx.fillRect(x + 1, y - 35, 10 - wv, 6);
      ctx.fillStyle = "#ffffff"; ctx.fillRect(x + 4, y - 34, 3, 3);
      // 門の 中: ボスが いる 間は ビリビリ
      if (!beaten) {
        const f = Math.floor(t * 8) % 2;
        ctx.fillStyle = f ? "#fff6a0" : "#6af0ff";
        for (let yy = y - 12; yy < y - 1; yy += 4) { ctx.fillRect(x - 9 + ((yy >> 2) + f) % 2 * 2, yy, 18, 1); }
        // ドクロボム たいちょう (門の 前で いばっている)
        const im = window.PopoChars && PopoChars.img("dokurobom", Math.floor(t * 3) % 2, true);
        const bob = Math.round(Math.abs(Math.sin(t * 3)) * 2);
        if (im) ctx.drawImage(im, x + 12, y - 15 - bob, 22, 18);
        // あたまの パトランプ (ピカピカ)
        ctx.fillStyle = O; ctx.fillRect(x + 19, y - 21 - bob, 8, 6);
        ctx.fillStyle = Math.floor(t * 6) % 2 ? "#ff3a3a" : "#ffb0b0"; ctx.fillRect(x + 20, y - 20 - bob, 6, 4);
        ctx.fillStyle = "#5a5a6a"; ctx.fillRect(x + 19, y - 16 - bob, 8, 1);
      }
      if (st.greveal && st.greveal.t > 0.8) { // きらきら
        for (let i = 0; i < 6; i++) {
          const a = st.greveal.t * 3 + i;
          ctx.fillStyle = i % 2 ? "#ffd23a" : "#ffffff";
          ctx.fillRect(Math.round(x + Math.cos(a) * 24), Math.round(y - 14 + Math.sin(a) * 14), 2, 2);
        }
      }
      A.drawText(ctx, env.gate.name, x, y + 6, gateOpen() ? "#ffffff" : "#d8d0c0", { align: "center", outline: O });
    }

    // 3-3 の 目じるし: 小さな オバケやしきと ふわふわ オバケ
    function obakeMark(x, y, t) {
      const O = "#1a1030";
      ctx.fillStyle = O; ctx.fillRect(x - 11, y - 18, 22, 18);
      ctx.fillStyle = "#5a3a7a"; ctx.fillRect(x - 10, y - 17, 20, 17);
      ctx.fillStyle = O; ctx.beginPath(); ctx.moveTo(x - 14, y - 17); ctx.lineTo(x, y - 29); ctx.lineTo(x + 14, y - 17); ctx.fill();
      ctx.fillStyle = "#3a2a4a"; ctx.beginPath(); ctx.moveTo(x - 11, y - 18); ctx.lineTo(x, y - 27); ctx.lineTo(x + 11, y - 18); ctx.fill();
      ctx.fillStyle = "#ffffff"; ctx.beginPath(); ctx.moveTo(x - 6, y - 22); ctx.lineTo(x, y - 27); ctx.lineTo(x + 6, y - 22); ctx.fill();
      const on = Math.floor(t * 2) % 3 !== 0;
      ctx.fillStyle = on ? "#ffd23a" : "#2a1a3a"; ctx.fillRect(x - 7, y - 14, 4, 4); ctx.fillRect(x + 3, y - 14, 4, 4);
      ctx.fillStyle = O; ctx.fillRect(x - 3, y - 8, 6, 8);
      const gy = y - 34 + Math.sin(t * 2) * 2, gx = x + 12;
      ctx.globalAlpha = 0.5 + 0.4 * Math.sin(t * 1.3);
      ctx.fillStyle = "#f4f0ff"; ctx.beginPath(); ctx.arc(gx, gy, 4, Math.PI, 0); ctx.fill(); ctx.fillRect(gx - 4, gy, 8, 4);
      ctx.fillStyle = O; ctx.fillRect(gx - 2, gy - 1, 1, 2); ctx.fillRect(gx + 1, gy - 1, 1, 2);
      ctx.globalAlpha = 1;
    }

    // 3-5 こおりの どうくつ: 雪の 山に ぽっかり あいた どうくつ。入り口に つららと 青い けっしょう
    function iceCaveMark(x, y, t) {
      const O = "#1a2a4a";
      ctx.fillStyle = O; ctx.beginPath(); ctx.moveTo(x - 16, y); ctx.lineTo(x - 7, y - 22); ctx.lineTo(x + 3, y - 26); ctx.lineTo(x + 16, y); ctx.fill();
      ctx.fillStyle = "#e8f2ff"; ctx.beginPath(); ctx.moveTo(x - 14, y - 1); ctx.lineTo(x - 6, y - 21); ctx.lineTo(x + 3, y - 24); ctx.lineTo(x + 14, y - 1); ctx.fill();
      ctx.fillStyle = "#b8d0f0"; ctx.beginPath(); ctx.moveTo(x + 3, y - 24); ctx.lineTo(x + 14, y - 1); ctx.lineTo(x + 5, y - 1); ctx.fill();
      ctx.fillStyle = "#0c1830"; ctx.beginPath(); ctx.arc(x - 1, y - 1, 8, Math.PI, 0); ctx.fill();
      ctx.fillStyle = "#bfeaff"; for (const dx of [-6, -2, 2, 5]) ctx.fillRect(x - 1 + dx, y - 8 + (dx === -2 ? 0 : 1), 1, 3);
      const k = (Math.sin(t * 3) + 1) / 2;
      ctx.fillStyle = k > 0.5 ? "#7ae0ff" : "#4ab0e8";
      ctx.beginPath(); ctx.moveTo(x + 10, y); ctx.lineTo(x + 12, y - 9); ctx.lineTo(x + 14, y); ctx.fill();
      ctx.beginPath(); ctx.moveTo(x + 13, y); ctx.lineTo(x + 16, y - 6); ctx.lineTo(x + 17, y); ctx.fill();
      if (k > 0.8) { ctx.fillStyle = "#ffffff"; ctx.fillRect(x + 12, y - 11, 1, 3); ctx.fillRect(x + 11, y - 10, 3, 1); }
    }

    // ポポすなまち: つちの いえと まるい ドーム。いまは 水が なくて しょんぼり
    function drawTownNode(t) {
      const n = TOWN, O = "#3a2410", x = n.x, y = n.y;
      if (kind === "snow") { // ポポゆきむら: まるたの いえと かまくら
        kamakura(x + 15, y);
        const q = (t * 0.4) % 1; ctx.globalAlpha = 0.7 * (1 - q); ctx.fillStyle = "#ffffff"; ctx.fillRect(Math.round(x + 1 + Math.sin(q * 6) * 2), Math.round(y - 24 - q * 12), 3, 3); ctx.globalAlpha = 1;
        ctx.fillStyle = "#1a1030"; ctx.fillRect(x + 1, y - 23, 4, 9); ctx.fillRect(x - 13, y - 12, 20, 13);
        ctx.fillStyle = "#a8703e"; ctx.fillRect(x - 12, y - 11, 18, 11); ctx.fillStyle = "#7a4a28"; ctx.fillRect(x - 12, y - 8, 18, 1); ctx.fillRect(x - 12, y - 4, 18, 1);
        for (let k = 0; k < 8; k++) { ctx.fillStyle = "#1a1030"; ctx.fillRect(x - 17 + k * 1.5, y - 11 - k, 28 - k * 3, 1); ctx.fillStyle = "#ffffff"; ctx.fillRect(x - 16 + k * 1.5, y - 11 - k, 26 - k * 3, 1); }
        ctx.fillStyle = "#1a1030"; ctx.fillRect(x - 9, y - 7, 5, 7); ctx.fillStyle = "#ffd878"; ctx.fillRect(x - 1, y - 8, 4, 4);
        if (townOpen()) A.drawText(ctx, "MURA", x, y + 5, "#ffffff", { align: "center", outline: "#1a1030" });
        return;
      }
      const box = (bx, by, w, h) => { ctx.fillStyle = O; ctx.fillRect(bx - 1, by - 1, w + 2, h + 1); ctx.fillStyle = "#ecc690"; ctx.fillRect(bx, by, w, h); ctx.fillStyle = "#d0a468"; ctx.fillRect(bx + w - 3, by, 3, h); };
      box(x - 18, y - 12, 14, 12); box(x + 4, y - 10, 13, 10); box(x - 6, y - 18, 14, 18);
      ctx.fillStyle = O; ctx.beginPath(); ctx.ellipse(x + 1, y - 18, 6, 6, 0, Math.PI, 0); ctx.fill();
      ctx.fillStyle = "#f6dca8"; ctx.beginPath(); ctx.ellipse(x + 1, y - 18, 5, 5, 0, Math.PI, 0); ctx.fill();
      ctx.fillStyle = O; ctx.fillRect(x - 1, y - 7, 4, 7); ctx.fillRect(x - 15, y - 8, 3, 3); ctx.fillRect(x + 8, y - 7, 3, 3);
      ctx.fillStyle = "#e83a4a"; for (let k = 0; k < 3; k++) ctx.fillRect(x - 17 + k * 4, y - 13, 2, 2);
      if (townOpen()) A.drawText(ctx, "MACHI", x, y + 6, "#ffffff", { align: "center", outline: "#1a1030" });
    }

    function drawNode(i) {
      const n = NODES[i];
      const real = i < stages.length;
      const open = real && i <= top();
      // 土台
      ctx.fillStyle = "#1a1030"; ctx.beginPath(); ctx.ellipse(n.x, n.y + 1, 9, 4, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = open ? "#ff69b4" : "#a89a8a"; ctx.beginPath(); ctx.ellipse(n.x, n.y, 8, 3, 0, 0, Math.PI * 2); ctx.fill();
      if (real && i === 0 && kind === "desert") sandMark(n.x, n.y - 2, st.t);
      else if (kind === "desert" && i === NODES.length - 1) pyramidMark(n.x, n.y - 2, st.t);
      else if (real && i === 0) (kind === "snow" ? iceMark : jellyMark)(n.x, n.y - 2, st.t);
      else if (real && i === 1 && kind === "beach") tideMark(n.x, n.y - 2, st.t);
      else if (real && i === 2 && kind === "beach") surfMark(n.x, n.y - 2, st.t);
      else if (real && i === 3 && kind === "beach") shipMark(n.x, n.y - 2, st.t);
      else if (real && i === 4 && kind === "beach") subMark(n.x, n.y - 2, st.t);
      else if (real && i === 5 && kind === "beach") wonderMark(n.x, n.y - 2, st.t);
      else if (real && i === 1 && kind === "snow") pine(n.x, n.y - 2, 0.9); // 3-2 カラツリーの もり
      else if (real && i === 2 && kind === "snow") obakeMark(n.x, n.y - 2, st.t);
      else if (real && i === 5 && kind === "snow") iceCaveMark(n.x, n.y - 2, st.t);
      else if (!real) {
        // まだ ない コース: 「?」の かんばん
        ctx.fillStyle = "#5a3418"; ctx.fillRect(n.x - 1, n.y - 12, 2, 10);
        ctx.fillStyle = "#1a1030"; ctx.fillRect(n.x - 7, n.y - 21, 14, 11);
        ctx.fillStyle = "#c8a878"; ctx.fillRect(n.x - 6, n.y - 20, 12, 9);
        A.drawText(ctx, "?", n.x - 2, n.y - 19, "#5a3418");
      }
      const label = real ? stages[i].name : K.world + "-" + (i + 1);
      A.drawText(ctx, label, n.x, n.y + 6, open ? "#ffffff" : "#d8d0c0", { align: "center", outline: "#1a1030" });
    }

    const meteoWorld = () => { try { return Number(localStorage.getItem("popo2.w8done")) >= 6; } catch (e) { return false; } };
    function draw() {
      if (!ground) ground = buildGround();
      const t = st.t;
      if (kind === "snow") {
        if (!sky) sky = buildSky();
        ctx.drawImage(sky, 0, 0);
        aurora(t);
      }
      ctx.drawImage(ground, 0, 0);
      // なみうちぎわの しろい なみ (ゆらゆら)
      ctx.fillStyle = C.wave;
      const nw = ISLAND.length * 8;
      for (let i = 0; i < nw; i++) {
        const a = (i / nw) * Math.PI * 2 * ISLAND.length;
        const isl = ISLAND[i % ISLAND.length];
        const x = isl[0] + Math.cos(a) * (isl[2] + 6 + Math.sin(t * 2 + i) * 1.5);
        const y = isl[1] + Math.sin(a) * (isl[3] + 6 + Math.sin(t * 2 + i) * 1.5);
        if (kind === "snow") break; // ゆきやまに 海は ない
        ctx.fillRect(Math.round(x), Math.round(y), 4, 1);
      }
      const pals = env.popoPals || [];
      for (const [x, y, sz] of K.ROCKS || []) rock(x, y, sz, t);
      if (kind === "beach") {
        // ポポたち: うきわで 泳ぐ、すなの お城
        swimmer(276, 192, pals[0], "bswim0", t, 0);
        swimmer(318, 160, pals[1], "bswim1", t, 2);
        swimmer(60, 124, pals[0], "bswim2", t, 4);
        sandCastle(56, 170);
        ctx.drawImage(A.popoFrame(Math.floor(t * 2) % 2 ? "idle" : "jump", "bcastle", pals[1] || null), 64, 152, 16, 16);
      } else if (kind === "desert") {
        // オアシスは かれている (ポポすなまちで 話を きこう)。ギラミッドを たおすと 水が もどる
        let wet = false; try { wet = localStorage.getItem("popo2.w4clear") === "1"; } catch (e) { /* storage unavailable */ }
        if (wet) for (const [x, y, rx, ry] of K.OASIS) {
          ctx.fillStyle = "#5ab84a"; ctx.beginPath(); ctx.ellipse(x, y, rx + 4, ry + 3, 0, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = "#3a98e0"; ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = "#8ad8ff"; ctx.fillRect(Math.round(x - 14 + Math.sin(t * 2) * 3), y - 3, 10, 1); ctx.fillRect(Math.round(x + 4 - Math.sin(t * 2) * 3), y + 2, 12, 1);
        }
      } else {
        // ポポたち: こおった 池で スケート、かまくら、雪だるま
        skater(316, 199, pals[0], "sskate0", t, 0);
        skater(316, 197, pals[1], "sskate1", t, 2.5);
        kamakura(66, 160);
        kamakura(246, 166);
        snowman(182, 172, t);
        snowman(366, 124, t + 1);
      }
      // 8-6 の あと: まん中に キングメテオの 巨大ワールド
      if (kind === "beach" && meteoWorld()) {
        ctx.fillStyle = "rgba(20,14,60,0.35)"; ctx.fillRect(0, 0, W, H); ctx.fillStyle = "#0e2450"; ctx.beginPath(); ctx.ellipse(207, 156, 38, 12, 0, 0, 7); ctx.fill();
        window.PopoMeteoWorld.draw(ctx, 207, 160, 31, 76, t); ctx.fillStyle = "#c8e4ff"; for (let k = -32; k < 32; k += 6) ctx.fillRect(207 + k, Math.round(158 + Math.sin(t * 5 + k)), 5, 2);
      }
      // 道
      drawPath(-1, 1, false);
      for (let s = 0; s < NODES.length - 1; s++) {
        const real = s + 1 < stages.length;
        if (EAST && s >= K.SOUTH - 1 && !southOpen()) continue;
        if (real && s + 1 <= top() && !(st.reveal && st.reveal.seg === s)) drawPath(s, 1, false);
        else if (st.reveal && st.reveal.seg === s) drawPath(s, Math.min(1, st.reveal.t), false);
        else drawPath(s, 1, true);
      }
      // せきしょへの 道と、その 先の ゆきやまへの 道 (上の はしへ つづく)
      if (GATE) {
        drawPath(0, 1, !gateOpen(), gatePoint);
        drawPath(0, 1, !gateBeaten(), (u) => ({ x: GATE.x, y: GATE.y - 2 - u * (GATE.y + 2) }));
        if (gateOpen()) { // かんばん「ゆきやま」
          const sx = GATE.x - 48, sy = 38;
          ctx.fillStyle = "#5a3418"; ctx.fillRect(sx - 1, sy, 2, 10);
          ctx.fillStyle = "#1a1030"; ctx.fillRect(sx - 31, sy - 15, 62, 16);
          ctx.fillStyle = "#e8f4ff"; ctx.fillRect(sx - 30, sy - 14, 60, 14);
          ctx.font = JP_FONT; ctx.textBaseline = "top"; ctx.textAlign = "center";
          ctx.fillStyle = "#3a6aa8"; ctx.fillText("ゆきやま ↑", sx, sy - 14);
          ctx.textAlign = "left";
        }
      }
      // ゆきやまの 入り口の 道 (下へ ポポ諸島へ)
      if (K.road) drawPath(0, 1, false, roadPoint);
      if (K.nextWater && nextOpen()) { // ピラミッドの てっぺんから 空への 水ばしら
        const x = NEXT.x, b = NODES[NODES.length - 1].y - 20;
        ctx.fillStyle = "#1a5a9a"; ctx.fillRect(x - 6, 18, 13, b - 18); ctx.fillStyle = "#4ab8f0"; ctx.fillRect(x - 5, 18, 11, b - 18); ctx.fillStyle = "#c8f4ff"; ctx.fillRect(x - 3, 18, 3, b - 18);
        for (let k = 0; k < 5; k++) { ctx.fillRect(x + 3, 18 + (400 - Math.floor(t * 50) % 80 + k * 16) % (b - 18), 1, 5); ctx.fillRect(x + Math.round(Math.sin(t * 7 + k * 2) * 9), b - 2 - k % 3 * 2, 2, 2); }
      } else if (K.nextRoad && NEXT && !K.nextWater) drawPath(0, 1, !nextOpen(), nextPoint); // つぎの ワールドへの 道
      if (TOWN) drawPath(0, 1, !townOpen(), townPoint); // まちへの 道
      if (eastOpen()) { // ひがしの はまへの 橋と、そらじまの にじ
        drawPath(0, 1, !boatOpen(), eastPoint);
        ["#ff6a7a", "#ffb05a", "#fff07a", "#7ae08a", "#6ab8ff", "#b08af0"].forEach((c, k) => { ctx.fillStyle = c; for (let u = 0; u < 0.97; u += 0.006) { const p = rainPoint(u); ctx.fillRect(Math.round(p.x) - 6 + k * 2, Math.round(p.y), 2, 2); } });
      }
      // ひみつの 道
      if (SEC && (secretOpen || st.sreveal)) {
        const upto = st.sreveal ? Math.min(1, st.sreveal.t) : 1;
        for (let u = 0; u <= upto; u += 0.08) {
          const p = secretPoint(u);
          ctx.fillStyle = "#2a6ad8"; ctx.fillRect(Math.round(p.x) - 2, Math.round(p.y) - 1, 5, 4);
          ctx.fillStyle = "#9ad8ff"; ctx.fillRect(Math.round(p.x) - 1, Math.round(p.y) - 1, 3, 3);
        }
        if (st.sreveal && Math.floor(st.t * 10) % 2) { const p = secretPoint(upto); ctx.fillStyle = "#ffffff"; ctx.fillRect(Math.round(p.x) - 1, Math.round(p.y) - 6, 2, 2); }
      }
      // ヤシの木と パラソル (うしろから)
      const props = kind === "desert" ? [...K.CACTI.map((c) => ({ y: c[1], f: () => cactus(c[0], c[1], t) })), ...[[166, 192, 1], [226, 190, -1], [178, 182, 1]].map((p) => ({ y: p[1], f: () => palm(p[0], p[1], p[2], t) }))]
        : kind === "snow" ? PINES.map((p) => ({ y: p[1], f: () => pine(p[0], p[1]) })).concat((forest || []).map((q) => ({ y: q.y, f: () => pine(q.x, q.y, q.sc, q.far) })))
        : [...PALMS.map((p) => ({ y: p[1], f: () => palm(p[0], p[1], p[2], t) })), ...PARASOLS.map((p) => ({ y: p[1], f: () => parasol(p[0], p[1], p[2]) }))];
      props.sort((a, b) => a.y - b.y).forEach((p) => p.f());
      for (let i = 0; i < NODES.length; i++) if (!EAST || i < K.SOUTH || southOpen()) drawNode(i);
      if (SEC && (secretOpen && !(st.sreveal && st.sreveal.t < 1))) drawSecretNode(t);
      if (GATE) drawGateNode(t);
      if (eastOpen()) {
        ctx.fillStyle = "#1a1030"; ctx.beginPath(); ctx.ellipse(EAST.x, EAST.y + 1, 9, 4, 0, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = "#6ad8ff"; ctx.beginPath(); ctx.ellipse(EAST.x, EAST.y, 8, 3, 0, 0, Math.PI * 2); ctx.fill();
        if (boatOpen()) {
        const r = st.ride && st.ride.kind === "sea" ? st.ride : null, k = r ? Math.min(1, r.t / 1.4) : 0, off = r ? (r.dir < 0 ? k * k * 60 : (1 - k) * (1 - k) * 60) : 0;
        boat(Math.round(EAST.x + 28 + off), Math.round(EAST.y + 10 + Math.sin(t * 3)), !!r);
        }
      }
      if (TOWN) drawTownNode(t);
      // ふね (ゆきやまは 道なので ふねは ない)
      const docked = (!st.boat || K.road) && !(st.ride && st.ride.kind === "sea");
      let bx = DOCK.x - 30, by = DOCK.y + 6;
      if (st.boat) {
        const k = Math.min(1, st.boat.t / 1.4);
        const e = st.boat.dir > 0 ? 1 - (1 - k) * (1 - k) : k * k;
        bx = st.boat.dir > 0 ? -30 + (DOCK.x - 30 + 30) * e : DOCK.x - 30 - (DOCK.x + 10) * e;
        by += Math.sin(t * 6) * 1;
      }
      if (!K.road) boat(Math.round(bx), Math.round(by), !!st.boat);
      // つぎの ワールドへの ふね
      if (nextOpen() && !K.nextRoad) {
        const sx = st.sail ? Math.max(0, st.sail.t - 0.5) * 60 : 0;
        boat(Math.round(NEXT.x + (EAST ? -sx * 0.5 : sx)), Math.round(NEXT.y + (EAST ? sx * 0.7 : 0) + Math.sin(t * 3)), !!st.sail && st.sail.t > 0.5);
      }
      // ポポ
      if (docked && !(st.sail && st.sail.t > 0.5 && !K.nextRoad)) {
        const here = nodeAt(st.at);
        let px = here.x, py = here.y, frame = "idle";
        const sp = st.walk ? [SAT, GI, TI, EI].find((k) => st.walk.to === k || st.walk.from === k) : undefined;
        if (sp !== undefined) {
          const u = st.walk.to === sp ? st.walk.t : 1 - st.walk.t;
          const p = sp === EI ? eastPoint(u) : sp === SAT ? secretPoint(u) : sp === TI ? townPoint(u) : gatePoint(u);
          px = p.x; py = p.y;
          const end = nodeAt(st.walk.to), start = nodeAt(st.walk.from);
          frame = "walk_" + (end.x >= start.x ? "right" : "left") + (Math.floor(t * 8) % 2 ? 1 : 2);
        } else if (st.ride) {
          const k = Math.min(1, st.ride.t / 1.4), q = rainPoint(st.ride.dir > 0 ? k : 1 - k); px = q.x; py = q.y; frame = "jump";
        } else if (st.north) {
          py = GATE.y - st.north.t * 50;
          frame = "walk_right" + (Math.floor(t * 8) % 2 ? 1 : 2);
        } else if (K.road && st.boat) {
          const k = Math.min(1, st.boat.t / 1.4);
          const p = roadPoint(st.boat.dir > 0 ? k : 1 - k);
          px = p.x; py = p.y;
          frame = "walk_right" + (Math.floor(t * 8) % 2 ? 1 : 2);
        } else if (st.walk) {
          const seg = Math.min(st.walk.from, st.walk.to);
          const u = st.walk.to > st.walk.from ? st.walk.t : 1 - st.walk.t;
          const p = pathPoint(seg, u);
          px = p.x; py = p.y;
          frame = "walk_" + (st.walk.to > st.walk.from ? "right" : "left") + (Math.floor(t * 8) % 2 ? 1 : 2);
        } else if (st.enterT >= 0) {
          frame = "jump";
          py -= Math.sin(Math.min(1, st.enterT / 0.5) * Math.PI) * 14;
        }
        if (st.sail && K.nextRoad) { const q = nextPoint(Math.min(1, st.sail.t / 1.4)); px = q.x; py = q.y; frame = K.nextWater ? "jump" : "walk_right" + (Math.floor(t * 8) % 2 ? 1 : 2); }
        else if (st.sail) { const k = Math.max(0, Math.min(1, st.sail.t / 0.5)); px += (NEXT.x - 8 - px) * k; py += (NEXT.y - 4 - py) * k; }
        const hop = st.walk || st.north || st.boat || st.sail || st.enterT >= 0 ? 0 : Math.abs(Math.sin(t * 3)) * 2;
        ctx.drawImage(A.popoFrame(frame, "normal", null), Math.round(px - 16), Math.round(py - 30 - hop), 32, 32);
      }
      if (kind === "snow") snowfall(t);
      // ワールドの 名前
      ctx.font = JP_FONT; ctx.textBaseline = "top"; ctx.textAlign = "left";
      ctx.fillStyle = "#1a1030"; ctx.fillText(K.name, K.label[0] + 1, K.label[1] + 1);
      ctx.fillStyle = "#ffffff"; ctx.fillText(K.name, K.label[0], K.label[1]);
      // 上の 看板
      ctx.fillStyle = "rgba(26,16,48,0.85)";
      ctx.fillRect(0, 0, W, 18);
      A.drawText(ctx, "WORLD " + K.world, 8, 5, "#ffd23a", { outline: A.OUTLINE });
      ctx.fillStyle = "#ffffff";
      ctx.fillText(K.name, 70, 3);
      // 下の 看板
      const curI = st.walk ? st.walk.to : st.at;
      const cur = curI < 0 ? { name: "", title: K.back.title, jp: K.back.jp } : stageAt(curI);
      ctx.fillStyle = "rgba(26,16,48,0.85)";
      ctx.fillRect(0, H - 20, W, 20);
      A.drawText(ctx, (cur.name ? cur.name + " " : "") + cur.title, 8, H - 14, "#ffffff", { outline: A.OUTLINE });
      ctx.font = JP_FONT;
      ctx.fillStyle = "#ffd0e8";
      ctx.fillText(cur.jp, 166, H - 17);
      if (!st.walk && !st.reveal && !st.boat && !st.sail && !EAST && st.at === stages.length - 1 && nextOpen()) {
        ctx.textAlign = "right";
        ctx.fillStyle = "#1a1030";
        for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) ctx.fillText(K.nextJp, W - 6 + dx, H - 36 + dy);
        ctx.fillStyle = "#ffe08a"; ctx.fillText(K.nextJp, W - 6, H - 36);
        ctx.textAlign = "left";
      }
      const idle = !st.walk && !st.reveal && !st.boat && !st.sail && !st.north && !st.inside && !st.tin && !st.greveal && !st.sreveal && st.enterT < 0;
      const hints = [];
      if (idle && !st.ride && eastOpen() && st.at === 2) hints.push("↑: にじで そらじま");
      if (idle && !st.ride && boatOpen() && st.at === EAST.from) hints.push("→: ふねの はま");
      if (idle && !st.ride && EAST && southOpen()) { if (st.at === K.SOUTH - 1) hints.push("↓: 海の 火山"); if (st.at === K.SOUTH && top() > K.SOUTH) hints.push("←: ふしぎな しま"); if (st.at === K.SOUTH + 1 && nextOpen()) hints.push("←: ふねで マグマへ"); if (st.at === K.SOUTH + 1 && meteoWorld()) hints.push("↑: キングメテオワールド"); }
      if (idle && !st.ride && st.at === EI) hints.push("→: ふねで ジャングル");
      if (idle && GATE && st.at === GATE.from && gateOpen()) hints.push("↑: せきしょ");
      if (idle && SEC && secretOpen && st.at === SEC.from) hints.push(env.secret.hint || "→: ひみつの うみ");
      if (idle && st.at === GI && gateBeaten()) hints.push("↑: ゆきやま  A: なかへ");
      if (idle && TOWN && townOpen() && st.at === TOWN.from) hints.push(env.town.hint);
      hints.forEach((h, i) => {
        const hy = H - 36 - (hints.length - 1 - i) * 15;
        ctx.textAlign = "right";
        ctx.fillStyle = "#1a1030";
        for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) ctx.fillText(h, W - 6 + dx, hy + dy);
        ctx.fillStyle = "#ffe08a"; ctx.fillText(h, W - 6, hy);
        ctx.textAlign = "left";
      });
      if (st.greveal && st.greveal.t > 0.8) {
        const msg = "せきしょが ひらいた！";
        ctx.fillStyle = "rgba(26,16,48,0.85)"; ctx.fillRect(W / 2 - 80, 74, 160, 20);
        ctx.textAlign = "center";
        ctx.fillStyle = "#1a1030";
        for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) ctx.fillText(msg, W / 2 + dx, 77 + dy);
        ctx.fillStyle = "#ffe08a"; ctx.fillText(msg, W / 2, 77);
        ctx.textAlign = "left";
      }
      if (st.north) {
        ctx.fillStyle = `rgba(255,255,255,${Math.max(0, (st.north.t - 0.7) / 0.7)})`;
        ctx.fillRect(0, 0, W, H);
      }
      if (st.ride && st.ride.dir < 0) { ctx.fillStyle = `rgba(255,255,255,${Math.max(0, (st.ride.t - 0.9) / 0.7)})`; ctx.fillRect(0, 0, W, H); }
      if (st.sail) {
        ctx.fillStyle = `rgba(255,255,255,${Math.max(0, (st.sail.t - 0.9) / 0.7)})`;
        ctx.fillRect(0, 0, W, H);
      }
      if (!st.walk && !st.reveal && !st.boat && !st.sail && !st.north && !st.inside && !st.greveal && Math.floor(t * 2) % 2 === 0) {
        A.drawText(ctx, curI < 0 ? (K.road ? "A: GO" : "A: BOAT") : (curI === GI && gateBeaten()) || curI === TI ? "A: ENTER" : curI === EI ? "A: BOAT" : (curI === SAT && kind === "desert") ? "A: ENTER" : "A: START", W - 6, H - 14, "#ffd23a", { align: "right", outline: A.OUTLINE });
      }
      if (st.mw) { ctx.fillStyle = `rgba(60,90,8,${Math.min(1, st.mw / 0.6)})`; ctx.fillRect(0, 0, W, H); }
      if (st.enterT >= 0 || st.inside || st.tin) {
        ctx.fillStyle = `rgba(255,255,255,${Math.min(1, (st.tin ? st.tin.t : st.inside ? st.inside.t : st.enterT) / 0.7)})`;
        ctx.fillRect(0, 0, W, H);
      }
      if (st.boat && st.boat.dir < 0) {
        ctx.fillStyle = `rgba(255,255,255,${Math.max(0, (st.boat.t - 0.8) / 0.6)})`;
        ctx.fillRect(0, 0, W, H);
      }
    }

    // ムービーで つかう けしきだけ (道や 文字は なし)。scared = みんな にげた あと
    function scene(t, scared) {
      if (!ground) ground = buildGround();
      ctx.drawImage(ground, 0, 0); ctx.fillStyle = C.wave;
      const nw = ISLAND.length * 8, pals = env.popoPals || [];
      for (let i = 0; i < nw; i++) { const a = (i / nw) * Math.PI * 2 * ISLAND.length, isl = ISLAND[i % ISLAND.length]; ctx.fillRect(Math.round(isl[0] + Math.cos(a) * (isl[2] + 6 + Math.sin(t * 2 + i) * 1.5)), Math.round(isl[1] + Math.sin(a) * (isl[3] + 6 + Math.sin(t * 2 + i) * 1.5)), 4, 1); }
      for (const [x, y, sz] of K.ROCKS || []) rock(x, y, sz, t);
      if (!scared) { swimmer(276, 192, pals[0], "bswim0", t, 0); swimmer(318, 160, pals[1], "bswim1", t, 2); swimmer(60, 124, pals[0], "bswim2", t, 4); }
      for (const [x, y, d] of [[48, 152, -1], [108, 150, 1], [160, 106, -1], [252, 142, 1], [300, 92, -1], [350, 130, 1], [166, 40, 1]]) palm(x, y, d, t);
    }
    return {
      scene, palm, open, update, draw, sailSouth() { st.reveal = null; st.sail = { t: -1.2 }; }, LAST: NODES.length - 1, walkEast() { st.reveal = null; st.walk = { from: K.EAST.from, to: EI, t: -0.8 }; }, EAST_FROM: 2, SECRET: SAT, EAST: EI, GATE: GI, TOWN: TI,
      get isOpen() { return isOpen; },
      get unlocked() { return top(); },
    };
  }

  window.PopoBeachMap = { create };
})();
