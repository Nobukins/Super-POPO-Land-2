// src/manifest.js を作り直す (部品のファイル一覧)。新しい部品ファイルを足したら実行する。
// コミットするのは統合係だけ (ほかの担当は手元で遊ぶために実行してよいが、コミットしない)。
import fs from "node:fs";
import path from "node:path";
import { ROOT, partFiles } from "./lib/load.mjs";

const files = partFiles();
const body = `// 自動生成ファイル: npm run manifest で作り直す。手で書きかえない。
// 部品 (テーマ・絵・敵とアイテム・音・画面) のファイル一覧。ステージは src/playlist.js から読む。
window.Popo.manifest = ${JSON.stringify(files, null, 2)};
`;
fs.writeFileSync(path.join(ROOT, "src/manifest.js"), body);
console.log(`src/manifest.js: ${files.length} ファイル`);
