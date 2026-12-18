// 本物のブラウザ (Playwright の Chromium) で遊ばせて確かめる。npm run check の次の段階。
//   npm run playtest                 playlist の全ステージ
//   npm run playtest -- stage-03     そのステージだけ
// 先に一度だけ: npm install && npx playwright install chromium
// やること: ステージを ?bot=1 で開き、ボットに遊ばせ、画面を playtest/browser/ に保存し、
//           コンソールのエラーとゲーム内のエラーがないかを見る。
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { ROOT, listJs } from "./lib/load.mjs";

let chromium;
try {
  ({ chromium } = await import("playwright"));
} catch (e) {
  console.error("Playwright が入っていません。npm install と npx playwright install chromium を実行してください。");
  process.exit(2);
}

const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".png": "image/png", ".json": "application/json" };
const server = http.createServer((req, res) => {
  const url = decodeURIComponent(new URL(req.url, "http://x").pathname);
  const file = path.join(ROOT, url === "/" ? "index.html" : url);
  if (!file.startsWith(ROOT) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
    res.writeHead(404);
    res.end();
    return;
  }
  res.writeHead(200, { "content-type": TYPES[path.extname(file)] || "application/octet-stream" });
  fs.createReadStream(file).pipe(res);
});
await new Promise((r) => server.listen(0, "127.0.0.1", r));
const port = server.address().port;

const only = process.argv.slice(2).filter((a) => !a.startsWith("-"));
const ids = only.length ? only : listJs("src/stages").map((f) => path.basename(f, ".js"));
const outDir = path.join(ROOT, "playtest", "browser");
fs.mkdirSync(outDir, { recursive: true });

const browser = await chromium.launch();
let failed = 0;
for (const id of ids) {
  const page = await browser.newPage({ viewport: { width: 800, height: 600 } });
  const problems = [];
  page.on("console", (m) => { if (m.type() === "error") problems.push(`console: ${m.text()}`); });
  page.on("pageerror", (e) => problems.push(`pageerror: ${e.message}`));
  // 外のフォントは読めなくてもよい (テストを外のネットにたよらせない)
  await page.route(/fonts\.(googleapis|gstatic)\.com/, (r) => r.abort());
  await page.goto(`http://127.0.0.1:${port}/index.html?stage=${encodeURIComponent(id)}&bot=1`);
  let cleared = false;
  try {
    await page.waitForFunction(() => window.__popo && window.__popo.game.world && window.__popo.game.world.stats.clearTime != null, null, { timeout: 90000 });
    cleared = true;
  } catch (e) { /* 時間切れ */ }
  await page.locator("#game").screenshot({ path: path.join(outDir, `${id}.png`) });
  const inGame = await page.evaluate(() => (window.__popo ? window.__popo.errors.slice() : ["ゲームが起動していません"]));
  problems.push(...inGame.map((m) => `game: ${m}`));
  const real = problems.filter((m) => !/fonts\.(googleapis|gstatic)|ERR_FAILED/.test(m));
  console.log(`${real.length ? "×" : "○"} ${id}: ボット${cleared ? "クリア" : "クリアできず"} / エラー ${real.length}`);
  real.forEach((m) => console.log(`    ${m}`));
  if (real.length) failed++;
  await page.close();
}
await browser.close();
server.close();
console.log(`画面: playtest/browser/<id>.png`);
process.exit(failed ? 1 : 0);
