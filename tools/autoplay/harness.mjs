// ポポランドII を ブラウザなしで Node の中で動かす (ボットと動画づくり用)。
// ゲームの js/*.js を index.html と同じ順に読みこみ、本物の canvas (@napi-rs/canvas) に描く。
// ゲームのコードは そのまま。読みこむときに 1 か所だけ、テスト用の出入り口 (__snap / __load) を足す。
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
function loadCanvasLib() {
  const tries = [process.env.POPO_CANVAS, "@napi-rs/canvas", "/tmp/popo-deps/node_modules/@napi-rs/canvas"].filter(Boolean);
  for (const t of tries) { try { return require(t); } catch (e) { /* next */ } }
  throw new Error("@napi-rs/canvas が いります: npm install --no-save @napi-rs/canvas (POPO_CANVAS で 場所を 指定できます)");
}
const CV = loadCanvasLib();
const FONT = ["/usr/share/fonts/opentype/ipafont-gothic/ipag.ttf", "/usr/share/fonts/truetype/ipafont-gothic/ipag.ttf", "/usr/share/fonts/truetype/fonts-japanese-gothic.ttf"].find((f) => fs.existsSync(f));
if (FONT) CV.GlobalFonts.registerFromPath(FONT, "IPAGothic");

export const BUTTONS = ["left", "right", "up", "down", "jump", "run", "start"];

// 決まった順の でたらめ (同じ 入力なら 毎回 同じ 動きになる)
function makeRandom(seed) {
  const r = { s: seed >>> 0 };
  r.next = () => { r.s = (r.s + 0x6d2b79f5) >>> 0; let t = r.s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  return r;
}

// 深い コピー (同じ ものを 指していたら コピーでも 同じ ものを 指す)。canvas や 関数は そのまま 共有
function deepClone(v, memo) {
  if (v === null || typeof v !== "object") return v;
  if (memo.has(v)) return memo.get(v);
  let out;
  if (Array.isArray(v)) {
    out = new Array(v.length); memo.set(v, out);
    for (let i = 0; i < v.length; i++) out[i] = deepClone(v[i], memo);
    return out;
  }
  if (ArrayBuffer.isView(v)) { out = v.slice(); memo.set(v, out); return out; }
  const tag = Object.prototype.toString.call(v);
  if (tag === "[object Map]") { out = new Map(); memo.set(v, out); for (const [k, x] of v) out.set(k, deepClone(x, memo)); return out; }
  if (tag === "[object Set]") { out = new Set(); memo.set(v, out); for (const x of v) out.add(deepClone(x, memo)); return out; }
  const proto = Object.getPrototypeOf(v);
  // ふつうの オブジェクト (ゲームの 中で 作ったものは べつの Object.prototype を もつ) だけ コピー。canvas など 絵は 共有
  if (proto !== null && Object.getPrototypeOf(proto) !== null) return v;
  out = {}; memo.set(v, out);
  for (const k of Object.keys(v)) {
    const d = Object.getOwnPropertyDescriptor(v, k);
    if (d.get || d.set) Object.defineProperty(out, k, d); else out[k] = deepClone(v[k], memo);
  }
  return out;
}

export function loadGame(repo, { seed = 1 } = {}) {
  const html = fs.readFileSync(path.join(repo, "index.html"), "utf8");
  const scripts = [...html.matchAll(/<script src="([^"]+)"><\/script>/g)].map((m) => m[1]);
  const rnd = makeRandom(seed);
  const drawRnd = makeRandom(seed ^ 0x5eed); // 絵を かく ときの でたらめは べつに する (ゲームの 動きが かわらない ように)
  const store = new Map();
  const timers = [];
  let now = 0;
  const elements = {};
  const makeEl = (tag) => {
    if (tag === "canvas") return CV.createCanvas(1, 1);
    return { style: {}, classList: { add() {}, remove() {}, toggle() {}, contains: () => false }, addEventListener() {}, querySelectorAll: () => [], getBoundingClientRect: () => ({ top: 0, left: 0, right: 0, bottom: 0 }), contains: () => false, clientWidth: 384, offsetHeight: 0, parentElement: null, blur() {} };
  };
  const screen = CV.createCanvas(384, 224);
  screen.style = {};
  screen.addEventListener = () => {};
  screen.parentElement = makeEl("div");
  elements.game = screen;
  // 入力: ボットが 毎コマ ボタンを きめる
  const input = { cur: {}, prev: {}, want: {} };
  const PopoInput = {
    setupTouch() {},
    update() { for (const b of BUTTONS) { input.prev[b] = input.cur[b]; input.cur[b] = !!input.want[b]; } },
    held: (b) => !!input.cur[b],
    pressed: (b) => !!input.cur[b] && !input.prev[b],
    released: (b) => !input.cur[b] && !!input.prev[b],
    on() {},
  };
  const silentAudio = { unlock: () => false, play() {}, playMusic(n) { silentAudio._m = n; }, stopMusic() { silentAudio._m = null; }, toggleMute() { return true; }, get muted() { return false; }, get music() { return silentAudio._m || null; }, _m: null };
  const sandbox = {
    console, Math: Object.create(Math), Date: { now: () => now },
    performance: { now: () => now },
    requestAnimationFrame() {},
    setTimeout(fn, ms) { timers.push({ at: now + (ms || 0), fn }); return timers.length; },
    clearTimeout() {},
    localStorage: { getItem: (k) => (store.has(k) ? store.get(k) : null), setItem: (k, v) => store.set(k, String(v)), removeItem: (k) => store.delete(k) },
    matchMedia: () => ({ matches: false }),
    navigator: { getGamepads: () => [] },
    innerHeight: 800, scrollY: 0,
    addEventListener() {},
    Image: CV.Image, ImageData: CV.ImageData,
  };
  sandbox.Math.random = rnd.next;
  sandbox.document = {
    createElement: makeEl,
    getElementById: (id) => elements[id] || null,
    querySelector: () => makeEl("div"),
    addEventListener() {},
    body: { classList: { add() {}, contains: () => false } },
    hidden: false,
  };
  sandbox.window = sandbox;
  vm.createContext(sandbox);
  for (const s of scripts) {
    if (s.endsWith("input.js")) { sandbox.PopoInput = PopoInput; continue; }
    if (s.endsWith("audio.js")) { sandbox.PopoAudio = silentAudio; continue; }
    let src = fs.readFileSync(path.join(repo, s), "utf8");
    if (s.endsWith("game.js")) {
      // テスト用の 出入り口: いまの ステージの ようすを まるごと 取り出す / もどす
      const hook = "window.PopoGame = { __get: () => ({ L, player, tapped }), __set: (o) => { L = o.L; player = o.player; tapped = o.tapped; },";
      if (!src.includes("window.PopoGame = {")) throw new Error("game.js に window.PopoGame が 見つかりません");
      src = src.replace("window.PopoGame = {", hook);
    }
    vm.runInContext(src, sandbox, { filename: s });
  }
  const G = sandbox.PopoGame;
  const api = {
    sandbox, G, game: G.game, input, screen, rnd, store,
    get L() { return G.level; },
    get player() { return G.player; },
    get time() { return now; },
    // 1 コマ (1/60 秒) すすめる
    step(buttons) {
      input.want = buttons || {};
      G.update(1 / 60);
      now += 1000 / 60;
      while (timers.length && timers[0].at <= now) { const t = timers.shift(); try { t.fn(); } catch (e) { /* ignore */ } }
    },
    draw() { sandbox.Math.random = drawRnd.next; try { G.draw(); } finally { sandbox.Math.random = rnd.next; } return screen; },
    rgba() { return screen.getContext("2d").getImageData(0, 0, 384, 224).data; },
    snap() {
      const memo = new Map();
      const st = G.__get();
      return { st: deepClone({ game: G.game, ...st, input: { cur: input.cur, prev: input.prev } }, memo), rnd: rnd.s, now, music: silentAudio._m };
    },
    load(s) {
      const c = deepClone(s.st, new Map());
      const g = c.game;
      for (const k of Object.keys(G.game)) if (!(k in g)) delete G.game[k];
      Object.assign(G.game, g);
      // L や player の 中から game を 指していることは ないが、念のため game は 本物に つなぎかえる
      G.__set({ L: c.L, player: c.player, tapped: c.tapped });
      input.cur = c.input.cur; input.prev = c.input.prev;
      rnd.s = s.rnd; now = s.now; silentAudio._m = s.music;
      timers.length = 0;
    },
  };
  return api;
}
