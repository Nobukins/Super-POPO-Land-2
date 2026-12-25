// ポポランドII の RTA 動画を つくる (ブラウザ不要)。
// ボット (bot.mjs) が ワールド 1-1 から 4-3 まで 通しで あそび、その ようすを 1 コマずつ 絵に して mp4 に する。
// タイマーは 1-1 の はじまりから 4-3 の ゴールに さわるまでの 本当の 時間 (ゲームの 1/60 秒 × コマ数)。
//
// 使い方: node tools/autoplay/rta.mjs <出力.mp4> [--route ルート.json] [--only 1-1,1-2]
//   --route: ボットが 見つけた 入力を 保存・再利用する ファイル (なければ さがして 作る)
// 必要なもの: Node 18+、ffmpeg、日本語フォント (IPAゴシック)、@napi-rs/canvas (npm install --no-save @napi-rs/canvas)
import fs from "node:fs";
import path from "node:path";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import { loadGame } from "./harness.mjs";
import { solveStage, ACTIONS } from "./bot.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const repo = path.resolve(here, "../..");
const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf(k); return i >= 0 ? args.splice(i, 2)[1] : d; };
const routeFile = path.resolve(opt("--route", path.join(here, "route.json")));
const only = opt("--only", null);
const outFile = args[0];
if (!outFile) { console.error("使い方: node tools/autoplay/rta.mjs <out.mp4> [--route route.json] [--only 1-1,1-2]"); process.exit(2); }

const ROUTE = ["1-1", "1-2", "1-3", "1-4", "1-5", "2-1", "2-2", "2-B", "3-1", "3-2", "3-3", "3-4", "3-5", "3-6", "4-1", "4-2", "4-3"];
const stages = only ? only.split(",") : ROUTE;

// 日本語の 面の 名前は game.js の 地図の 名前から とる
const gsrc = fs.readFileSync(path.join(repo, "js/game.js"), "utf8");
const jpList = (name) => { const m = gsrc.match(new RegExp(`const ${name} = \\[([^\\]]*)\\]`)); return m ? [...m[1].matchAll(/"([^"]*)"/g)].map((x) => x[1]) : []; };
const JP = {};
[["MAP_JP", 1], ["W2_JP", 2], ["W3_JP", 3], ["W4_JP", 4]].forEach(([n, w]) => jpList(n).forEach((t, i) => { JP[`${w}-${i + 1}`] = t; }));
const g2 = gsrc.match(/name: "2-B", title: "[^"]*", jp: "([^"]*)"/);
if (g2) JP["2-B"] = g2[1];

const SCALE = 3, W = 384, H = 224, OW = W * SCALE, OH = H * SCALE, FPS = 30;
const P = loadGame(repo, { seed: 2026 });
const CV = (await import("node:module")).createRequire(import.meta.url)(fs.existsSync("/tmp/popo-deps/node_modules/@napi-rs/canvas") && !process.env.POPO_CANVAS ? "/tmp/popo-deps/node_modules/@napi-rs/canvas" : (process.env.POPO_CANVAS || "@napi-rs/canvas"));
const big = CV.createCanvas(OW, OH);
const bg = big.getContext("2d");
bg.imageSmoothingEnabled = false;
const FONT = (px) => `${px}px IPAGothic`;
const tfmt = (f) => { const s = f / 60; return `${Math.floor(s / 60)}:${(s % 60).toFixed(2).padStart(5, "0")}`; };

// ------------------------------------------------ ルート (ボットの 入力) の 保存
const enc = (frames) => { const out = []; for (const f of frames) { const a = ACTIONS.indexOf(f); if (out.length && out[out.length - 1][0] === a) out[out.length - 1][1]++; else out.push([a, 1]); } return out; };
const dec = (rle) => rle.flatMap(([a, n]) => Array(n).fill(ACTIONS[a]));
let route = {};
try { route = JSON.parse(fs.readFileSync(routeFile, "utf8")); } catch (e) { /* まだ ない */ }
const fingerprint = () => [P.rnd.s, P.game.frame, Math.round(P.player.x * 100), Math.round(P.player.y * 100), P.game.score, P.game.coins].join(":");

// ------------------------------------------------ 動画
const ff = spawn("ffmpeg", ["-y", "-loglevel", "error", "-f", "rawvideo", "-pix_fmt", "rgba", "-s", `${OW}x${OH}`, "-r", String(FPS), "-i", "-",
  "-c:v", "libx264", "-preset", "medium", "-crf", "23", "-pix_fmt", "yuv420p", "-movflags", "+faststart", path.resolve(outFile)], { stdio: ["pipe", "inherit", "inherit"] });
const ffDone = new Promise((res, rej) => ff.on("close", (c) => (c ? rej(new Error(`ffmpeg ${c}`)) : res())));
async function emit() {
  const buf = Buffer.from(bg.getImageData(0, 0, OW, OH).data.buffer);
  if (!ff.stdin.write(buf)) await new Promise((r) => ff.stdin.once("drain", r));
}
function outlined(text, x, y, px, color, align = "left") {
  bg.font = FONT(px); bg.textAlign = align; bg.textBaseline = "alphabetic";
  bg.lineJoin = "round"; bg.lineWidth = Math.max(4, px / 5); bg.strokeStyle = "#18141c"; bg.strokeText(text, x, y);
  bg.fillStyle = color; bg.fillText(text, x, y);
}
async function card(lines, sec) {
  bg.fillStyle = "#1a1030"; bg.fillRect(0, 0, OW, OH);
  for (const l of lines) outlined(l.text, l.x ?? OW / 2, l.y, l.size, l.color || "#ffffff", l.align || "center");
  for (let i = 0; i < sec * FPS; i++) await emit();
}

// いまの ゲーム画面 + タイマー + スプリット
let clock = 0; // RTA の コマ数 (60 コマで 1 びょう)
let running = false;
const splits = [];
let shown = null; // 画面に 出す スプリット
async function frameOut(label) {
  P.draw();
  bg.drawImage(P.screen, 0, 0, OW, OH);
  outlined(tfmt(clock), OW - 18, OH - 20, 44, running ? "#ffd23a" : "#9aff6a", "right");
  if (label) outlined(label, 18, OH - 24, 26, "#ffffff", "left");
  if (shown && clock - shown.at < 60 * 3.5) outlined(`${shown.name}  ${tfmt(shown.t)}`, OW - 18, OH - 76, 30, "#ffffff", "right");
  await emit();
}
let sub = 0, misses = 0;
async function tick(buttons, label) {
  const before = P.game.mode;
  P.step(buttons);
  if (P.game.mode === "dying" && before !== "dying") misses++;
  if (running) clock++;
  if (++sub % (60 / FPS) === 0) await frameOut(label);
}

// ------------------------------------------------ 通しで あそぶ
await card([
  { text: "スーパーポポランドII", y: OH / 2 - 70, size: 76 },
  { text: `RTA  ぜん${stages.length}めん`, y: OH / 2 + 20, size: 52, color: "#ffd23a" },
  { text: "ボットが じどうで プレイ  (ワールド1〜4)", y: OH / 2 + 90, size: 30, color: "#c8c0e0" },
], 3);

P.game.lives = 3; P.game.score = 0; P.game.coins = 0;
const results = [];
let changed = false;
for (const [n, name] of stages.entries()) {
  const idx = P.sandbox.PopoLevels.byName(name);
  const label = `${name} ${JP[name] || ""}`;
  P.game.levelIndex = idx; P.game.checkpoint = null;
  P.G.loadLevel(idx, true);
  P.game.mode = "intro"; P.game.modeTime = 0;
  running = true;
  // 面の はじめの 名前の 画面: 0.5 びょう 見せて START で とばす (いつもの あそびかた)
  let pressed = false;
  while (P.game.mode === "intro") { const go = !pressed && P.game.modeTime > 0.5; if (go) pressed = true; await tick(go ? { start: true } : {}, label); }
  const fp = fingerprint();
  let frames = null;
  if (route[name] && route[name].start === fp) frames = dec(route[name].inputs);
  const s0 = P.snap();
  if (frames) {
    for (const f of frames) P.step(f);
    if (P.game.mode !== "goal") { console.log(`  ${name}: 保存した 入力が あわないので さがしなおす`); frames = null; }
    P.load(s0);
  }
  if (!frames) {
    const t0 = Date.now();
    const r = solveStage(P, { log: (s) => console.log(`  ${name}${s}`) });
    P.load(s0);
    if (!r.ok) { console.log(`× ${name}: ボットが クリアできなかった (${r.reason}, ${r.t ? r.t.toFixed(1) + "びょう" : ""})`); results.push({ name, ok: false }); break; }
    frames = r.frames;
    route[name] = { start: fp, inputs: enc(frames) };
    changed = true;
    console.log(`  ${name}: ボットが ${((Date.now() - t0) / 1000).toFixed(0)} びょうで 道を 見つけた`);
  }
  const startClock = clock;
  for (const f of frames) await tick(f, label);
  if (P.game.mode !== "goal") throw new Error(`${name}: ゴールに つかなかった (mode=${P.game.mode})`);
  const L = P.L;
  const boss = L.king ? `グミキング のこり ${L.king.hp}` : L.dokuro ? `たいちょう のこり ${L.dokuro.hp}` : L.arena ? `ボス ${L.arena.done ? "たおした" : "まだ"}` : "";
  const isLast = n === stages.length - 1;
  splits.push({ name, jp: JP[name] || "", t: clock, seg: clock - startClock + 0 });
  shown = { name, t: clock, at: clock };
  results.push({ name, ok: true, split: clock, seg: (clock - startClock) / 60, boss });
  console.log(`○ ${name} ${JP[name] || ""}: ${tfmt(clock)} (この面 ${((clock - startClock) / 60).toFixed(2)}びょう) ${boss}`);
  if (isLast) running = false;
  // ゴールの えんしゅつ (はた・タイムの 点数) は そのまま 見せる
  while (P.game.mode === "goal") await tick({}, label);
  if (P.game.mode === "ending") { // 1-5 の あと: ワールド 1 の エンディング → ふねで ポポ諸島へ
    let go = false;
    while (P.game.mode === "ending") { const b = !go && P.game.modeTime > 3.2; if (b) go = true; await tick(b ? { jump: true } : {}, "ワールド1 クリア!"); }
  }
  if (name === "4-1" && !isLast && stages.includes("4-2")) { // 4-2 への 道は ポポすなまちを とおると ひらく
    P.G.openSunamachi();
    while (P.game.mode === "suna") await tick({ right: true, run: true }, "ポポすなまち");
  }
}
if (changed) fs.writeFileSync(routeFile, JSON.stringify(route) + "\n");

// おわりの カード
const allOk = results.every((r) => r.ok) && results.length === stages.length;
const lines = [{ text: allOk ? `RTA タイム  ${tfmt(clock)}` : "クリアできない めんが ありました", y: 84, size: 56, color: "#ffd23a" }];
const half = Math.ceil(splits.length / 2);
splits.forEach((s, i) => {
  const col = i < half ? 0 : 1, row = i < half ? i : i - half;
  const jp = s.jp.length > 12 ? s.jp.slice(0, 11) + "…" : s.jp;
  lines.push({ text: `${s.name} ${jp}`, x: 40 + col * 560, y: 150 + row * 52, size: 24, align: "left" });
  lines.push({ text: tfmt(s.t), x: 520 + col * 560, y: 150 + row * 52, size: 24, align: "right", color: "#ffd23a" });
});
lines.push({ text: `ミス ${misses}   THANK YOU FOR PLAYING!`, y: OH - 30, size: 28, color: "#ff69b4" });
await card(lines, 8);
ff.stdin.end();
await ffDone;
console.log(`RTA ${tfmt(clock)}${allOk ? "" : " (とちゅうまで)"}  ミス ${misses}`);
console.log(`できた: ${outFile} (${(fs.statSync(outFile).size / 1e6).toFixed(1)} MB)`);
process.exit(allOk ? 0 : 1);
