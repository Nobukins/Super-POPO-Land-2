// ブラウザなしで写真を撮るための、とても小さなキャンバス。
// fillRect / drawImage (拡大なし) / fillText (英数字だけの小さな文字) だけに対応。
// 日本語の文字は四角で表される (ブラウザで見たときは正しく出る)。
import { encodePNG } from "./png.mjs";

function parseColor(s) {
  if (typeof s !== "string") return [0, 0, 0, 255];
  s = s.trim();
  let m;
  if ((m = /^#([0-9a-f]{3})$/i.exec(s))) return [...m[1]].map((c) => parseInt(c + c, 16)).concat(255);
  if ((m = /^#([0-9a-f]{6})([0-9a-f]{2})?$/i.exec(s))) {
    const n = m[1];
    return [0, 2, 4].map((i) => parseInt(n.slice(i, i + 2), 16)).concat(m[2] ? parseInt(m[2], 16) : 255);
  }
  if ((m = /^rgba?\(([^)]+)\)$/i.exec(s))) {
    const p = m[1].split(",").map((v) => parseFloat(v));
    return [p[0], p[1], p[2], p.length > 3 ? Math.round(p[3] * 255) : 255];
  }
  if ((m = /^hsla?\(([^)]+)\)$/i.exec(s))) {
    const p = m[1].split(",").map((v) => parseFloat(v));
    const h = p[0] / 360, sat = p[1] / 100, l = p[2] / 100;
    const q = l < 0.5 ? l * (1 + sat) : l + sat - l * sat;
    const pp = 2 * l - q;
    const f = (t) => {
      t = (t + 1) % 1;
      if (t < 1 / 6) return pp + (q - pp) * 6 * t;
      if (t < 1 / 2) return q;
      if (t < 2 / 3) return pp + (q - pp) * (2 / 3 - t) * 6;
      return pp;
    };
    return [f(h + 1 / 3), f(h), f(h - 1 / 3)].map((v) => Math.round(v * 255)).concat(p.length > 3 ? Math.round(p[3] * 255) : 255);
  }
  return [255, 0, 255, 255]; // 分からない色はピンク紫で目立たせる
}

const FONT = {
  A: "010101111101101", B: "110101110101110", C: "011100100100011", D: "110101101101110",
  E: "111100110100111", F: "111100110100100", G: "011100101101011", H: "101101111101101",
  I: "111010010010111", J: "001001001101010", K: "101101110101101", L: "100100100100111",
  M: "101111111101101", N: "110101101101101", O: "010101101101010", P: "110101110100100",
  Q: "010101101110011", R: "110101110101101", S: "011100010001110", T: "111010010010010",
  U: "101101101101111", V: "101101101101010", W: "101101111111101", X: "101101010101101",
  Y: "101101010010010", Z: "111001010100111", 0: "111101101101111", 1: "010110010010111",
  2: "110001010100111", 3: "110001010001110", 4: "101101111001001", 5: "111100110001110",
  6: "011100111101111", 7: "111001010010010", 8: "111101111101111", 9: "111101111001110",
  "!": "010010010000010", "?": "110001010000010", ".": "000000000000010", ":": "000010000010000",
  "-": "000000111000000", "/": "001001010100100", " ": "000000000000000",
};

export class SoftCanvas {
  constructor(w, h) {
    this.width = w;
    this.height = h;
    this.data = new Uint8ClampedArray(w * h * 4);
    this._ctx = null;
  }

  getContext() {
    if (!this._ctx) this._ctx = new SoftContext(this);
    return this._ctx;
  }

  toPNG() {
    return encodePNG(this.width, this.height, this.data);
  }
}

class SoftContext {
  constructor(canvas) {
    this.canvas = canvas;
    this._fill = [0, 0, 0, 255];
    this.globalAlpha = 1;
    this.imageSmoothingEnabled = false;
    this.font = "8px monospace";
    this.textAlign = "left";
    this.textBaseline = "top";
  }

  set fillStyle(v) { this._fill = parseColor(v); this._fillRaw = v; }
  get fillStyle() { return this._fillRaw; }

  _blend(x, y, r, g, b, a) {
    const c = this.canvas;
    if (x < 0 || y < 0 || x >= c.width || y >= c.height) return;
    const i = (y * c.width + x) * 4;
    const al = (a / 255) * this.globalAlpha;
    if (al <= 0) return;
    const d = c.data;
    const da = d[i + 3] / 255;
    const oa = al + da * (1 - al);
    d[i] = (r * al + d[i] * da * (1 - al)) / oa;
    d[i + 1] = (g * al + d[i + 1] * da * (1 - al)) / oa;
    d[i + 2] = (b * al + d[i + 2] * da * (1 - al)) / oa;
    d[i + 3] = oa * 255;
  }

  fillRect(x, y, w, h) {
    const [r, g, b, a] = this._fill;
    const x0 = Math.max(0, Math.round(x)), y0 = Math.max(0, Math.round(y));
    const x1 = Math.min(this.canvas.width, Math.round(x + w)), y1 = Math.min(this.canvas.height, Math.round(y + h));
    for (let yy = y0; yy < y1; yy++) for (let xx = x0; xx < x1; xx++) this._blend(xx, yy, r, g, b, a);
  }

  clearRect(x, y, w, h) {
    const c = this.canvas;
    for (let yy = Math.max(0, y); yy < Math.min(c.height, y + h); yy++) c.data.fill(0, (yy * c.width + Math.max(0, x)) * 4, (yy * c.width + Math.min(c.width, x + w)) * 4);
  }

  drawImage(img, ...a) {
    let sx = 0, sy = 0, sw = img.width, sh = img.height, dx, dy;
    if (a.length === 2 || a.length === 4) [dx, dy] = a;
    else if (a.length === 8) [sx, sy, sw, sh, dx, dy] = a;
    else throw new Error("drawImage の引数の数が対応外です");
    if (!img.data) return;
    dx = Math.round(dx); dy = Math.round(dy);
    for (let y = 0; y < sh; y++) {
      for (let x = 0; x < sw; x++) {
        const i = ((sy + y) * img.width + sx + x) * 4;
        if (img.data[i + 3]) this._blend(dx + x, dy + y, img.data[i], img.data[i + 1], img.data[i + 2], img.data[i + 3]);
      }
    }
  }

  fillText(text, x, y) {
    const size = parseFloat(/(\d+(?:\.\d+)?)px/.exec(this.font || "")?.[1] || "8");
    const s = Math.max(1, Math.round(size / 8));
    const chars = [...String(text)];
    const width = chars.length * 4 * s;
    let cx = Math.round(this.textAlign === "center" ? x - width / 2 : this.textAlign === "right" ? x - width : x);
    const cy = Math.round(y + s);
    const [r, g, b, a] = this._fill;
    for (const ch of chars) {
      const glyph = FONT[ch.toUpperCase()];
      for (let gy = 0; gy < 5; gy++) {
        for (let gx = 0; gx < 3; gx++) {
          const on = glyph ? glyph[gy * 3 + gx] === "1" : true;
          if (!on) continue;
          for (let yy = 0; yy < s; yy++) for (let xx = 0; xx < s; xx++) this._blend(cx + gx * s + xx, cy + gy * s + yy, r, g, b, glyph ? a : a * 0.5);
        }
      }
      cx += 4 * s;
    }
  }

  measureText(text) { return { width: [...String(text)].length * 4 }; }
  save() {}
  restore() {}
  beginPath() {}
  closePath() {}
}
