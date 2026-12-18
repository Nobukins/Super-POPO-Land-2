// 自分の役割のファイルだけを変えたかを確かめる。プルリクエストを出す前に実行する。
//   node tools/check-ownership.mjs --role stage-builder --stage stage-03
//   node tools/check-ownership.mjs --role sound
// 比べる相手はふつう origin/main (--base で変えられる)。まだコミットしていない変更も数える。
import { execSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { ROOT } from "./lib/load.mjs";

const args = process.argv.slice(2);
const opt = (name, def) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 ? args[i + 1] : def;
};
const role = opt("role");
const stages = (opt("stage", "") || "").split(",").filter(Boolean);
const base = opt("base", "origin/main");

const table = JSON.parse(fs.readFileSync(path.join(ROOT, "roles/ownership.json"), "utf8")).roles;
if (!role || !table[role]) {
  console.error(`--role に役割の名前を入れてください: ${Object.keys(table).join(", ")}`);
  process.exit(2);
}
let patterns = table[role];
if (patterns.some((p) => p.includes("{stage}"))) {
  if (!stages.length) {
    console.error("ステージ職人は --stage <任されたステージの id> を付けてください (例: --stage stage-03)");
    process.exit(2);
  }
  patterns = patterns.flatMap((p) => (p.includes("{stage}") ? stages.map((s) => p.replaceAll("{stage}", s)) : [p]));
}

const toRegex = (glob) => new RegExp("^" + glob
  .replace(/[.+^${}()|[\]\\]/g, "\\$&")
  .replace(/\*\*/g, "\u0000")
  .replace(/\*/g, "[^/]*")
  .replace(/\u0000/g, ".*") + "$");
const allowed = patterns.map(toRegex);

const git = (cmd) => execSync(`git ${cmd}`, { cwd: ROOT, encoding: "utf8" }).split("\n").filter(Boolean);
let changed;
try {
  changed = new Set([
    ...git(`diff --name-only ${base}...HEAD`),
    ...git("diff --name-only HEAD"),
    ...git("ls-files --others --exclude-standard"),
  ]);
} catch (e) {
  console.error(`git で ${base} と比べられませんでした。git fetch origin を実行してから、もう一度ためしてください。`);
  process.exit(2);
}

const outside = [...changed].filter((f) => !allowed.some((re) => re.test(f)));
console.log(`役割: ${role}${stages.length ? ` (${stages.join(", ")})` : ""} / 変えたファイル ${changed.size} 個`);
if (outside.length) {
  console.log("自分の担当ではないファイルを変えています。元に戻して、必要ならプルリクエストの説明に「統合係への依頼」として書いてください:");
  for (const f of outside) console.log(`  - ${f}`);
  process.exit(1);
}
console.log("OK: 担当のファイルだけを変えています");
