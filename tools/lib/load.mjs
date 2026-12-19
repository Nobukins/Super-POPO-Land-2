// ブラウザなしでゲームの部品を読み込む (Node の vm の中に小さな「ブラウザもどき」を作る)
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";
import { SoftCanvas } from "./softcanvas.mjs";

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");

export const CORE_FILES = [
  "src/core/registry.js",
  "src/core/contracts.js",
  "src/core/world.js",
  "src/core/kabe-kick.js",
  "src/core/reach.js",
  "src/core/bot.js",
  "src/core/render.js",
];
// manifest に入る部品のフォルダ (この順で読む)
export const PART_DIRS = ["src/themes", "src/sprites", "src/actors", "src/audio", "src/ui"];

export function listJs(dir) {
  const abs = path.join(ROOT, dir);
  if (!fs.existsSync(abs)) return [];
  return fs.readdirSync(abs).filter((f) => f.endsWith(".js")).sort().map((f) => `${dir}/${f}`);
}

export function partFiles() {
  return PART_DIRS.flatMap(listJs);
}

function stubElement() {
  const el = {
    style: {}, dataset: {}, children: [],
    classList: { add() {}, remove() {}, toggle() {}, contains: () => false },
    setAttribute() {}, appendChild(c) { el.children.push(c); return c; }, addEventListener() {},
    querySelectorAll: () => [], querySelector: () => null, contains: () => false,
    set innerHTML(v) {}, set textContent(v) {}, get textContent() { return ""; },
  };
  return el;
}

// 戻り値: { Popo, loadErrors: [{file, message}], context }
export function loadGame({ stages = "all" } = {}) {
  const sandbox = {
    console,
    setTimeout, clearTimeout, setInterval: () => 0, clearInterval() {},
    performance: { now: () => 0 },
    navigator: { maxTouchPoints: 0 },
    location: { search: "" },
    localStorage: { getItem: () => null, setItem() {} },
    addEventListener() {}, removeEventListener() {},
    requestAnimationFrame() {},
  };
  sandbox.document = {
    body: stubElement(), getElementById: () => null, createElement: () => stubElement(),
    addEventListener() {}, elementFromPoint: () => null, hidden: false,
  };
  sandbox.window = sandbox;
  vm.createContext(sandbox);
  const loadErrors = [];
  const run = (file) => {
    sandbox.Popo && (sandbox.Popo.currentFile = file);
    try {
      vm.runInContext(fs.readFileSync(path.join(ROOT, file), "utf8"), sandbox, { filename: file });
    } catch (e) {
      loadErrors.push({ file, message: e.message });
    }
  };
  // 本物のキャンバスの代わりに写真が撮れるキャンバスを使う
  vm.runInContext("window.Popo = {};", sandbox);
  sandbox.Popo.makeCanvas = (w, h) => new SoftCanvas(w, h);
  for (const f of CORE_FILES) run(f);
  for (const f of partFiles()) run(f);
  const stageFiles = listJs("src/stages").filter((f) => stages === "all" || stages.includes(path.basename(f, ".js")));
  for (const f of stageFiles) run(f);
  vm.runInContext("try { " + fs.readFileSync(path.join(ROOT, "src/playlist.js"), "utf8") + " } catch (e) {}", sandbox);
  sandbox.Popo.currentFile = null;
  return { Popo: sandbox.Popo, loadErrors, stageFiles, context: sandbox };
}

export function makeCanvas(w, h) {
  return new SoftCanvas(w, h);
}
