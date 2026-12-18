// ドット絵の PNG を、ゲームで使う絵のファイル (src/sprites/<id>.js) に変える。見た目係の道具。
//   node tools/png-to-sprite.mjs --in assets/characters/gumi.png --id gumi --frame 16x16 --names walk1,walk2,dead
// PNG は 1 ドット = 1 ピクセルで描き、フレームを左から右 (折り返して下の段) に並べる。
// 半分より透明なピクセルは透明になる。色は 60 色まで。
import fs from "node:fs";
import path from "node:path";
import { ROOT } from "./lib/load.mjs";
import { decodePNG } from "./lib/png.mjs";

const args = process.argv.slice(2);
const opt = (n, d) => { const i = args.indexOf(`--${n}`); return i >= 0 ? args[i + 1] : d; };
const input = opt("in");
const id = opt("id");
const [fw, fh] = (opt("frame", "16x16")).split("x").map(Number);
const names = (opt("names", "") || "").split(",").filter(Boolean);
if (!input || !id || !/^[a-z0-9-]+$/.test(id)) {
  console.error("使い方: node tools/png-to-sprite.mjs --in 画像.png --id 名前 --frame 16x16 --names walk1,walk2");
  process.exit(2);
}
const img = decodePNG(fs.readFileSync(path.resolve(input)));
const cols = Math.floor(img.width / fw);
const count = cols * Math.floor(img.height / fh);
const KEYS = "123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ";
const palette = new Map();
const hex = (i) => "#" + [0, 1, 2].map((k) => img.rgba[i + k].toString(16).padStart(2, "0")).join("");
const frames = {};
for (let f = 0; f < count; f++) {
  const ox = (f % cols) * fw;
  const oy = Math.floor(f / cols) * fh;
  const rows = [];
  let any = false;
  for (let y = 0; y < fh; y++) {
    let r = "";
    for (let x = 0; x < fw; x++) {
      const i = ((oy + y) * img.width + ox + x) * 4;
      if (img.rgba[i + 3] < 128) { r += "."; continue; }
      const c = hex(i);
      if (!palette.has(c)) {
        if (palette.size >= KEYS.length) { console.error(`色が ${KEYS.length} 色を超えました`); process.exit(1); }
        palette.set(c, KEYS[palette.size]);
      }
      r += palette.get(c);
      any = true;
    }
    rows.push(r);
  }
  if (!any && f >= names.length) continue;
  frames[names[f] || `frame${f + 1}`] = rows;
}
const pal = Object.fromEntries([...palette].map(([c, k]) => [k, c]));
const out = [
  `// ${id}: ${path.basename(input)} から tools/png-to-sprite.mjs で作ったファイル。絵を直すときは PNG を直して作り直す。`,
  "// 持ち主: 見た目係 (roles/artist.md)",
  `window.Popo.registerSprite(${JSON.stringify(id)}, {`,
  `  size: [${fw}, ${fh}],`,
  `  palette: ${JSON.stringify(pal)},`,
  "  frames: {",
  ...Object.entries(frames).flatMap(([n, rows]) => [`    ${JSON.stringify(n)}: [`, ...rows.map((r) => `      ${JSON.stringify(r)},`), "    ],"]),
  "  },",
  "});",
  "",
].join("\n");
const dest = path.join(ROOT, opt("out", `src/sprites/${id}.js`));
fs.writeFileSync(dest, out);
console.log(`${path.relative(ROOT, dest)}: フレーム ${Object.keys(frames).length} 個 (${Object.keys(frames).join(", ")}) / 色 ${palette.size}`);
