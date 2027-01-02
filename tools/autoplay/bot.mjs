// ポポランドII の じどう プレイ ボット。
// ゲームを そのまま 動かして、「すこし先まで ためして いちばん ゴールに 近づいた 入力」を えらんでいく (ビームサーチ)。
// ゲームの ルールや ステージは いじらない。ボットが できるのは ボタンを おすことだけ。
export const ACTIONS = [
  { right: true, run: true },
  { right: true, run: true, jump: true },
  { right: true },
  { right: true, jump: true },
  {},
  { jump: true },
  { left: true },
  { left: true, jump: true },
  { left: true, run: true, jump: true },
  { left: true, run: true },
  { down: true },
  { right: true, run: true, down: true },
  { up: true },
  { up: true, right: true },
  { down: true, right: true },
  { up: true, left: true },
  { down: true, left: true },
];

// ゴール (はたの 列) からの きょりを、かべを よけて 数えた 地図。重力は 考えない 目安
function distanceField(P) {
  const L = P.L, A = P.sandbox.PopoArt;
  const { cols, rows } = L;
  const T = A.T;
  const hard = (t) => A.SOLID.has(t) && t !== T.YUKA && t !== T.KABE && t !== T.BRICK && t !== T.NISE;
  const INF = 1e9;
  const d = new Float64Array(cols * rows).fill(INF);
  const q = [];
  const gx = Math.min(cols - 1, L.goalX);
  for (let y = 0; y < rows; y++) for (let x = gx; x < cols; x++) if (!hard(L.tiles[y * cols + x])) { d[y * cols + x] = 0; q.push(y * cols + x); }
  for (let i = 0; i < q.length; i++) {
    const c = q[i], x = c % cols, y = (c / cols) | 0;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= cols || ny >= rows) continue;
      const n = ny * cols + nx;
      if (d[n] !== INF || hard(L.tiles[n])) continue;
      d[n] = d[c] + 1;
      q.push(n);
    }
  }
  return (px, py) => {
    const cx = Math.floor(px / 16), cy = Math.floor(py / 16);
    if (cy < 0) return d[Math.max(0, Math.min(cols - 1, cx))] + 1 - cy;
    if (cx < 0 || cx >= cols || cy >= rows) return 5000;
    const v = d[cy * cols + cx];
    return v === INF ? 4000 : v;
  };
}

function bossDamage(P) {
  const L = P.L;
  let n = 0;
  if (L.king) n += 5 - Math.max(0, L.king.hp) ; // KING_HP 未満でも 差だけ 見る
  if (L.dokuro) n += 5 - Math.max(0, L.dokuro.hp);
  if (L.boss) n += L.boss.maxHp - Math.max(0, L.boss.hp);
  if (L.gate && L.gate.open) n += 10;
  return n;
}

// ステージごとの 目あて (ルールは 変えず、ボットに「ここが 大事」と 教えるだけ)
function hints(P) {
  const L = P.L;
  let s = 0;
  // 1-4: 空と ほらあなは UFO に のって 進む (ほらあなの レンガは UFO の 弾で こわす)
  if (L.ride && L.ride.mode !== "park") s += 20000;
  return s;
}

// いまの ステージを ゴールまで とく。frames: 1 コマずつの ボタン
// beam: 1 だんごとに のこす 数。ぜんぶ ミスに なったら 少し もどって、もっと たくさん のこして やりなおす
export function solveStage(P, { beam = 40, macro = 6, maxSec = 300, log = () => {}, score: extra, cap = 4 } = {}) {
  const field = distanceField(P);
  const startLives = P.game.lives;
  const evalNode = () => {
    const p = P.player;
    const dist = field(p.x + p.w / 2, p.y + p.h / 2);
    let s = -dist * 100 + bossDamage(P) * 5000 + p.x * 0.5;
    if (p.shield) s += 300;
    s += hints(P);
    if (extra) s += extra(P);
    return s;
  };
  const maxDepth = Math.ceil((maxSec * 60) / macro);
  const saved = new Map(); // だん → その ときの ビーム (5 だんごと)
  let nodes = [{ snap: P.snap(), hist: null, score: evalNode(), t: 0 }];
  let depth = 0, width = beam, wideUntil = -1, retries = 0;
  let best = -Infinity, bestDepth = 0, bestHist = null;
  const histFrames = (h0) => { const fr = []; for (let h = h0; h; h = h.prev) for (let i = 0; i < h.n; i++) fr.push(ACTIONS[h.a]); return fr.reverse(); };
  const fails = new Map();
  while (depth < maxDepth) {
    if (depth % 5 === 0 && !saved.has(depth)) saved.set(depth, nodes);
    const seen = new Map();
    let winner = null;
    for (const nd of nodes) {
      for (let ai = 0; ai < ACTIONS.length; ai++) {
        P.load(nd.snap);
        let dead = false, goal = -1;
        for (let f = 0; f < macro; f++) {
          P.step(ACTIONS[ai]);
          const m = P.game.mode;
          if (m === "dying" || m === "gameover" || P.game.lives < startLives) { dead = true; break; }
          if (m === "goal") { goal = f + 1; break; }
        }
        if (dead) continue;
        const hist = { a: ai, n: goal > 0 ? goal : macro, prev: nd.hist };
        if (goal > 0) { if (!winner || nd.t < winner.t) winner = { hist, t: nd.t + goal }; continue; }
        const p = P.player;
        const key = `${Math.floor(p.x / 8)},${Math.floor(p.y / 8)},${p.vy < -50 ? 0 : p.vy > 50 ? 2 : 1},${bossDamage(P)},${p.shield ? 1 : 0}`;
        const sc = evalNode();
        const old = seen.get(key);
        if (!old || sc > old.score) seen.set(key, { snap: null, ai, parent: nd, hist, score: sc, t: nd.t + macro, col: `${Math.floor(p.x / 32)},${Math.floor(p.y / 48)}` });
      }
    }
    if (winner) {
      const frames = [];
      for (let h = winner.hist; h; h = h.prev) for (let i = 0; i < h.n; i++) frames.push(ACTIONS[h.a]);
      frames.reverse();
      return { ok: true, frames, retries };
    }
    const all = [...seen.values()].sort((a, b) => b.score - a.score);
    const cand = [], perCol = new Map(), rest = [];
    for (const c of all) {
      if (cand.length >= width) break;
      const n = perCol.get(c.col) || 0;
      if (n < cap) { cand.push(c); perCol.set(c.col, n + 1); } else rest.push(c);
    }
    for (const c of rest) { if (cand.length >= width) break; cand.push(c); }
    if (!cand.length) {
      // ぜんぶ ミス → もどって ひろく さがしなおす
      const k = (fails.get(depth) || 0) + 1;
      fails.set(depth, k);
      retries++;
      if (k > 6 || retries > 60) return { ok: false, reason: "どの 入力でも ミスに なる", depth, t: depth * macro / 60, frames: histFrames(bestHist) };
      const back = Math.max(0, Math.floor((depth - 10 * k) / 5) * 5);
      width = Math.min(beam * 2 ** k, 600);
      wideUntil = depth + 30;
      log(`  もどる: ${(depth * macro / 60).toFixed(1)}s → ${(back * macro / 60).toFixed(1)}s (はば ${width})`);
      for (const d of [...saved.keys()]) if (d > back) saved.delete(d);
      nodes = saved.get(back);
      depth = back;
      continue;
    }
    for (const c of cand) {
      P.load(c.parent.snap);
      for (let f = 0; f < macro; f++) P.step(ACTIONS[c.ai]);
      c.snap = P.snap();
    }
    nodes = cand;
    depth++;
    if (depth > wideUntil && width !== beam) width = beam;
    if (cand[0].score > best + 1) { best = cand[0].score; bestDepth = depth; bestHist = cand[0].hist; }
    if (depth % 50 === 0) { P.load(cand[0].snap); log(`  t=${(cand[0].t / 60).toFixed(1)}s x=${P.player.x.toFixed(0)} y=${P.player.y.toFixed(0)} score=${cand[0].score.toFixed(0)} boss=${bossDamage(P)} mode=${P.game.mode}`); }
    if (depth - bestDepth > (60 * 40) / macro) return { ok: false, reason: "40 びょう すすめなかった", depth, t: depth * macro / 60, frames: histFrames(bestHist) };
  }
  return { ok: false, reason: "時間ぎれ" };
}
