// 遊んで確かめるチェック (ブラウザなしで動く)。
//   npm run check                  全ステージ
//   npm run check -- stage-03      そのステージだけ
// やること:
//   1. 約束ごと (データの形) を守っているか
//   2. マス目だけ見て、スタートからゴールまで届きそうか
//   3. ボットに本当に遊ばせて、クリアできるか (何回ミスしたか、何秒かかったか)
//   4. 画面の写真と、ステージ全体の地図を playtest/shots/ に保存 (エージェントも人も目で見られる)
//   5. 遊んでいる最中にエラーが出ないか
// 失敗があれば終了コード 1。結果は playtest/report.md にも書く。
import fs from "node:fs";
import path from "node:path";
import { ROOT, loadGame, makeCanvas } from "./lib/load.mjs";

const only = process.argv.slice(2).filter((a) => !a.startsWith("-"));
const { Popo: P, loadErrors, stageFiles } = loadGame({ stages: only.length ? only : "all" });
const C = P.contracts;
const outDir = path.join(ROOT, "playtest", "shots");
fs.mkdirSync(outDir, { recursive: true });

const errors = [];
const warnings = [];
const rows = [];
for (const e of loadErrors) errors.push(`${e.file}: 読み込みでエラー: ${e.message}`);
for (const m of P.problems) errors.push(`登録: ${m}`);

// ---------------------------------------------------------------- 部品のつながり
const popo = P.sprites.popo;
if (!popo) warnings.push("ポポの絵 (sprite \"popo\") がありません。四角で表示されます");
else for (const f of ["idle", "run1", "run2", "jump"]) if (!popo.frames[f]) warnings.push(`ポポの絵にフレーム "${f}" がありません`);
for (const [id, a] of Object.entries(P.actors)) {
  if (a.sprite && !P.sprites[a.sprite]) warnings.push(`敵・アイテム "${id}" の絵 "${a.sprite}" がまだありません (仮の四角で表示)`);
  else if (a.sprite) for (const f of a.frames || []) if (!P.sprites[a.sprite].frames[f]) warnings.push(`敵・アイテム "${id}" の絵にフレーム "${f}" がありません`);
}
for (const [id, s] of Object.entries(P.sprites)) {
  const [w, h] = s.size || [];
  for (const [fname, rowsOf] of Object.entries(s.frames || {})) {
    if (rowsOf.length !== h || rowsOf.some((r) => r.length !== w)) errors.push(`絵 "${id}" のフレーム "${fname}" の大きさが size [${w}, ${h}] と合いません`);
    const bad = new Set([...rowsOf.join("")].filter((ch) => ch !== "." && !(ch in s.palette)));
    if (bad.size) warnings.push(`絵 "${id}" のフレーム "${fname}" に palette にない文字 ${[...bad].join("")} (透明になります)`);
  }
}
for (const id of P.playlist || []) if (!P.stages[id]) errors.push(`playlist の "${id}" に当たるステージファイルがありません`);

// ---------------------------------------------------------------- 写真
function render(world, opts) {
  const canvas = makeCanvas(C.VIEW_W, C.VIEW_H);
  P.render.createRenderer(canvas).drawWorld(world, opts);
  return canvas;
}
function saveMap(world, file) {
  const W = world.stage.w * C.TILE;
  const big = makeCanvas(W, C.VIEW_H);
  const g = big.getContext("2d");
  const keep = world.camX;
  for (let x = 0; x < W; x += C.VIEW_W) {
    world.camX = Math.min(x, W - C.VIEW_W);
    g.drawImage(render(world, { hud: false }), world.camX, 0);
  }
  world.camX = keep;
  fs.writeFileSync(file, big.toPNG());
}

// ---------------------------------------------------------------- ステージごと
const BOT_SECONDS = 150;
for (const file of stageFiles) {
  const id = path.basename(file, ".js");
  const def = P.stages[id];
  const row = { id, title: def ? def.title : "?", ok: false };
  rows.push(row);
  if (!def) {
    errors.push(`${file}: registerStage({ id: "${id}" }) が見つかりません`);
    continue;
  }
  const v = C.validateStage(def, { fileName: path.basename(file), actorTypes: Object.keys(P.actors), themes: Object.keys(P.themes) });
  v.errors.forEach((m) => errors.push(`${id}: ${m}`));
  v.warnings.forEach((m) => warnings.push(`${id}: ${m}`));
  if (v.errors.length) continue;

  const reach = P.reach.analyze(def);
  const errBefore = P.errors.length;
  let world;
  try {
    world = P.world.createWorld(def);
    fs.writeFileSync(path.join(outDir, `${id}-start.png`), render(world).toPNG());
    saveMap(P.world.createWorld(def), path.join(outDir, `${id}-map.png`));
    const bot = P.bot.createBot();
    const dt = 1 / 60;
    let midShot = false;
    for (let f = 0; f < BOT_SECONDS * 60; f++) {
      P.world.step(world, bot(world, dt), dt);
      world.events.length = 0;
      if (!midShot && world.t >= 8) {
        fs.writeFileSync(path.join(outDir, `${id}-8s.png`), render(world).toPNG());
        midShot = true;
      }
      if (world.state === "clear" && world.stateT > 1) break;
    }
    fs.writeFileSync(path.join(outDir, `${id}-end.png`), render(world).toPNG());
  } catch (e) {
    errors.push(`${id}: 遊んでいる途中でエラー: ${e.message}`);
    continue;
  }
  for (const m of P.errors.slice(errBefore)) errors.push(`${id}: ${m}`);

  const st = world.stage;
  const cleared = world.stats.clearTime != null;
  Object.assign(row, {
    ok: true,
    width: st.w,
    coins: def.map.join("").split("o").length - 1 + (def.map.join("").split("?").length - 1),
    enemies: st.spawns.length,
    reach: reach.reachable,
    cleared,
    clearTime: cleared ? world.stats.clearTime.toFixed(1) : "-",
    deaths: world.stats.deaths,
    jumps: world.stats.jumps,
    stomps: world.stats.stomps,
    gotCoins: world.stats.coins,
    deathAt: world.stats.deathAt.slice(0, 5).map((d) => `x${d.x}(${d.cause})`).join(" "),
    farthest: reach.farthest,
  });
  if (!reach.reachable && !cleared) errors.push(`${id}: ゴールに届かないようです (マス目で x=${reach.farthest} まで。ボットもクリアできず)`);
  else if (!cleared) warnings.push(`${id}: ボットはクリアできませんでした (ミス: ${row.deathAt || "なし"})。人が遊べば行けるかもしれないので、${id}-end.png を見て確かめてください`);
  else if (!reach.reachable) warnings.push(`${id}: マス目の目安では届かない所がありますが、ボットはクリアしました`);
}

// ---------------------------------------------------------------- 結果
const yes = (b) => (b ? "○" : "×");
const table = [
  "| ステージ | 名前 | 横幅 | コイン | 敵 | 届く | ボット | 秒 | ミス | ジャンプ | ふんだ | ミスした所 |",
  "| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |",
  ...rows.map((r) => r.ok
    ? `| ${r.id} | ${r.title} | ${r.width} | ${r.gotCoins}/${r.coins} | ${r.enemies} | ${yes(r.reach)} | ${yes(r.cleared)} | ${r.clearTime} | ${r.deaths} | ${r.jumps} | ${r.stomps} | ${r.deathAt || "-"} |`
    : `| ${r.id} | ${r.title} | - | - | - | - | - | - | - | - | - | 約束ごとの間違いあり |`),
];
const report = [
  "# チェック結果",
  "",
  `ステージ ${rows.length} 個 / 部品: 敵・アイテム ${Object.keys(P.actors).length}, 絵 ${Object.keys(P.sprites).length}, テーマ ${Object.keys(P.themes).length}`,
  "",
  ...table,
  "",
  "写真: playtest/shots/<id>-start.png (最初の画面), <id>-8s.png (8 秒後), <id>-end.png (ボットの最後), <id>-map.png (ステージ全体)",
  "ボットの数字は目安です。面白いかどうかは人が遊んで決めます (docs/playtest.md)。",
  "",
  `## まちがい (${errors.length})`,
  ...errors.map((m) => `- ${m}`),
  "",
  `## 気をつけること (${warnings.length})`,
  ...warnings.map((m) => `- ${m}`),
  "",
].join("\n");
fs.writeFileSync(path.join(ROOT, "playtest", "report.md"), report);
console.log(report);
process.exit(errors.length ? 1 : 0);
