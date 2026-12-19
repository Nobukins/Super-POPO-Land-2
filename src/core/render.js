// 画面に描く。絵の中身は見た目係の sprites / themes、文字や画面は操作・画面係の ui サービスから借りる。
// まだ絵がない敵は「仮の四角」で描くので、絵がそろう前でも遊んで確かめられる。
// 使ってよい描き方は fillRect / drawImage / fillText だけ (tools/ の疑似キャンバスでも写真が撮れるように)。
// 持ち主: 統合係 (roles/director.md)
(() => {
  "use strict";

  const root = typeof window !== "undefined" ? window : globalThis;
  const P = root.Popo;
  const C = P.contracts;
  const T = C.TILE;

  const DEFAULT_THEME = {
    sky: ["#5cb8ff", "#72c4ff", "#8ad0ff", "#a4dcff", "#bfe8ff"],
    hill: "#7ad06a", hillDark: "#4aa04a",
    // 背景 "oka" の色 (前作 1-1 と同じ)
    bgCloud: "#ffffff", bgCloudDark: "#d8ecff",
    okaHill: "#3fae50", okaHillLight: "#4cbc5c", okaLine: "#1f6a2c", okaStripe: "#2a8a3a",
    ground: "#c8743a", groundDark: "#8a4a22", top: "#5ad04a", topDark: "#2f9a2f",
    brick: "#d0603a", brickDark: "#5a2a14", hard: "#c09a70", hardDark: "#6a5038",
    block: "#ffc030", blockDark: "#a06010", used: "#a07050",
    cloud: "#ffffff", cloudDark: "#b8d8ff", spike: "#e8e8f0", spikeDark: "#7a7a90",
    coin: "#ffd23a", coinDark: "#c08a10", pole: "#e0e0e0", flag: "#ff69b4",
  };
  const OUTLINE = "#18141c";

  function themeOf(id) {
    return Object.assign({}, DEFAULT_THEME, (P.themes[id] || {}));
  }

  function paint(w, h, fn) {
    const c = P.makeCanvas(w, h);
    const g = c.getContext("2d");
    const r = (x, y, rw, rh, col) => { g.fillStyle = col; g.fillRect(x, y, rw, rh); };
    fn(r, g);
    return c;
  }

  // ---------------------------------------------------------------- スプライト (見た目係のデータ → 絵)
  const spriteCache = new Map();
  function spriteFrame(id, frame, flip) {
    const k = `${id}|${frame}|${flip ? 1 : 0}`;
    if (spriteCache.has(k)) return spriteCache.get(k);
    const def = P.sprites[id];
    let out = null;
    if (def && def.frames) {
      const rows = def.frames[frame];
      if (rows) {
        const [w, h] = def.size || [rows[0].length, rows.length];
        out = paint(w, h, (r) => {
          for (let y = 0; y < Math.min(h, rows.length); y++) {
            for (let x = 0; x < w; x++) {
              const col = def.palette[rows[y][x]];
              if (col) r(flip ? w - 1 - x : x, y, 1, 1, col);
            }
          }
        });
      }
    }
    spriteCache.set(k, out);
    return out;
  }

  function hashColor(s) {
    let h = 0;
    for (const ch of s) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
    return `hsl(${h % 360}, 70%, 60%)`;
  }

  // ---------------------------------------------------------------- タイル (テーマの色で描く)
  const tileCache = new Map();
  function tileArt(themeId, ch, variant) {
    const k = `${themeId}|${ch}|${variant}`;
    if (tileCache.has(k)) return tileCache.get(k);
    const th = themeOf(themeId);
    const art = paint(T, T, (r) => {
      switch (ch) {
        case "#":
          r(0, 0, T, T, th.ground);
          for (let i = 0; i < 6; i++) r((i * 7 + 3) % 14 + 1, (i * 5 + 6) % 12 + 3, 2, 2, th.groundDark);
          if (variant === "top") {
            r(0, 0, T, 5, th.top);
            r(0, 5, T, 1, th.topDark);
            r(2, 5, 3, 2, th.top);
            r(9, 5, 4, 2, th.top);
          }
          break;
        case "B":
          r(0, 0, T, T, th.brick);
          for (const y of [0, 4, 8, 12]) r(0, y + 3, T, 1, th.brickDark);
          for (const [x, y] of [[7, 0], [15, 0], [3, 4], [11, 4], [7, 8], [15, 8], [3, 12], [11, 12]]) r(x, y, 1, 3, th.brickDark);
          break;
        case "X":
          r(0, 0, T, T, th.hardDark);
          r(1, 1, T - 3, T - 3, th.hard);
          r(4, 4, 7, 7, th.hardDark);
          r(5, 5, 5, 5, th.hard);
          break;
        case "?":
        case "U":
          r(0, 0, T, T, OUTLINE);
          r(1, 1, T - 2, T - 2, ch === "?" ? th.block : th.used);
          r(1, T - 3, T - 2, 2, ch === "?" ? th.blockDark : OUTLINE);
          if (ch === "?") {
            r(6, 3, 4, 1, OUTLINE); r(10, 4, 1, 3, OUTLINE); r(8, 7, 2, 1, OUTLINE);
            r(7, 8, 1, 2, OUTLINE); r(7, 11, 1, 1, OUTLINE);
          }
          break;
        case "o":
          r(5, 2, 6, 12, th.coinDark);
          r(4, 3, 8, 10, th.coinDark);
          r(5, 3, 5, 10, th.coin);
          r(6, 4, 2, 6, "#fff4b0");
          break;
        case "=":
          r(1, 4, 14, 8, th.cloudDark);
          r(2, 2, 12, 8, th.cloud);
          r(0, 5, 16, 4, th.cloud);
          break;
        case "^":
          for (let i = 0; i < 2; i++) {
            const bx = i * 8;
            for (let y = 0; y < 8; y++) r(bx + 4 - Math.floor(y / 2), 8 + y, 1 + Math.floor(y / 2) * 2, 1, y < 2 ? th.spike : th.spikeDark);
          }
          break;
        default:
          break;
      }
    });
    tileCache.set(k, art);
    return art;
  }

  // ---------------------------------------------------------------- 描くための道具 (ui サービスにも渡す)
  function drawHelper(ctx) {
    return {
      ctx,
      W: C.VIEW_W,
      H: C.VIEW_H,
      rect(x, y, w, h, col) { ctx.fillStyle = col; ctx.fillRect(Math.round(x), Math.round(y), w, h); },
      text(str, x, y, col = "#ffffff", align = "left", size = 8) {
        ctx.fillStyle = col;
        ctx.font = `${size}px "DotGothic16", monospace`;
        ctx.textAlign = align;
        ctx.textBaseline = "top";
        ctx.fillText(String(str), Math.round(x), Math.round(y));
      },
      // スプライトを x (中央), y (足もと) に描く。なければ false
      sprite(id, frame, x, y, flip = false) {
        const c = spriteFrame(id, frame, flip);
        if (!c) return false;
        ctx.drawImage(c, Math.round(x - c.width / 2), Math.round(y - c.height));
        return true;
      },
    };
  }

  function createRenderer(canvas) {
    const ctx = canvas.getContext("2d");
    ctx.imageSmoothingEnabled = false;
    const d = drawHelper(ctx);

    // 背景の形 (theme.backdrop)
    //   "oka"  … 前作ポポランド 1-1 と同じ、流れる雲と丸い丘 (草原 grass とテーマなしの面はこれ)
    //   "yama" … しま模様の山 (ポポランドII のはじめの背景。ほかのテーマはこれ)
    const BACKDROP_HASH = (x, y) => (((x * 73856093) ^ (y * 19349663)) >>> 0) % 997;
    const backdropCache = new Map();

    function okaClouds(th) {
      const h = 80, count = 6, seed = 1;
      return paint(512, h, (r) => {
        for (let i = 0; i < count; i++) {
          const cx = (BACKDROP_HASH(i, seed) * 7) % 512;
          const cy = 14 + (BACKDROP_HASH(seed, i) % (h - 34));
          for (const [ox, oy, rad] of [[0, 6, 10], [12, 0, 12], [26, 4, 10], [36, 8, 7]]) {
            for (let y = -rad; y <= rad; y++) {
              for (let x = -rad; x <= rad; x++) {
                if (x * x + y * y > rad * rad) continue;
                const py = cy + oy + y;
                if (py >= 0 && py < h) r((cx + ox + x + 512) % 512, py, 1, 1, y > rad * 0.45 ? th.bgCloudDark : th.bgCloud);
              }
            }
          }
        }
      });
    }

    function okaHills(th) {
      return paint(512, 120, (r) => {
        for (const [cx, cy, rad, col] of [[90, 120, 70, th.okaHill], [260, 120, 50, th.okaHillLight], [420, 120, 80, th.okaHill]]) {
          for (let y = 0; y < 120; y++) {
            for (let x = -rad; x <= rad; x++) {
              const dd = Math.hypot(x, (y - cy) * 1.3);
              if (dd <= rad) r((cx + x + 512) % 512, y, 1, 1, dd > rad - 2 ? th.okaLine : col);
            }
          }
          for (let k = 0; k < 4; k++) {
            r((cx - 20 + k * 13 + 512) % 512, Math.round(cy - rad * 0.55 + (k % 2) * 10), 3, 6, th.okaStripe);
          }
        }
      });
    }

    function backdropOf(themeId, th) {
      const kind = th.backdrop || (themeId === "grass" || !P.themes[themeId] ? "oka" : "yama");
      if (kind !== "oka") return null;
      const key = [th.bgCloud, th.bgCloudDark, th.okaHill, th.okaHillLight, th.okaLine, th.okaStripe].join("|");
      if (!backdropCache.has(key)) {
        backdropCache.set(key, [
          { c: okaClouds(th), par: 0.15, y: 8 },
          { c: okaHills(th), par: 0.35, y: 104 },
        ]);
      }
      return backdropCache.get(key);
    }

    function background(world, th) {
      const bands = th.sky;
      const bh = Math.ceil(C.VIEW_H / bands.length);
      bands.forEach((col, i) => d.rect(0, i * bh, C.VIEW_W, bh, col));
      const layers = backdropOf(world.stage.theme, th);
      if (layers) {
        for (const L of layers) {
          const off = Math.floor(world.camX * L.par) % L.c.width;
          for (let x = -off; x < C.VIEW_W; x += L.c.width) ctx.drawImage(L.c, x, L.y);
        }
        return;
      }
      // 遠くの丘 (ゆっくり動く)
      const off = -((world.camX * 0.3) % 128);
      for (let x = off - 128; x < C.VIEW_W + 128; x += 128) {
        for (let k = 0; k < 40; k++) {
          const hh = Math.round(Math.sin((k / 40) * Math.PI) * 36);
          d.rect(x + k * 2, C.VIEW_H - 32 - 20 - hh, 2, hh + 20, k % 10 < 5 ? th.hill : th.hillDark);
        }
      }
    }

    function tiles(world) {
      const x0 = Math.floor(world.camX / T);
      const x1 = Math.min(world.stage.w - 1, x0 + Math.ceil(C.VIEW_W / T) + 1);
      for (let ty = 0; ty < world.stage.h; ty++) {
        for (let tx = x0; tx <= x1; tx++) {
          const ch = world.grid[ty][tx];
          if (ch === ".") continue;
          const variant = ch === "#" && (ty === 0 || world.grid[ty - 1][tx] !== "#") ? "top" : "";
          ctx.drawImage(tileArt(world.stage.theme, ch, variant), tx * T - Math.round(world.camX), ty * T);
        }
      }
    }

    function flags(world, th) {
      const cam = Math.round(world.camX);
      const st = world.stage;
      if (st.goalX != null) {
        const gx = st.goalX * T + 7 - cam;
        const top = 2 * T;
        const bottom = (st.goalY + 1) * T;
        d.rect(gx, top, 2, bottom - top, th.pole);
        d.rect(gx - 2, top - 4, 6, 6, th.coin);
        const wave = world.state === "clear" ? Math.min(1, world.stateT) * (bottom - top - 24) : 0;
        d.rect(gx - 14, top + 4 + wave, 14, 10, th.flag);
      }
      for (const cp of st.checkpoints) {
        const on = world.checkpointsReached.has(`${cp.x},${cp.y}`);
        const cx = cp.x * T + 7 - cam;
        d.rect(cx, (cp.y - 1) * T, 2, 2 * T, th.pole);
        d.rect(cx + 2, (cp.y - 1) * T, 10, 7, on ? th.flag : "#808080");
      }
    }

    function actors(world) {
      const cam = Math.round(world.camX);
      for (const a of world.actors) {
        if (a.x + a.w < world.camX - 16 || a.x > world.camX + C.VIEW_W + 16) continue;
        const def = a.def;
        const frames = def.frames || [];
        let frame = a.frame;
        if (a.dead) frame = "dead";
        else if (frames.length > 1) frame = frames[Math.floor(a.t * (def.fps || 6)) % frames.length];
        const ok = def.sprite && d.sprite(def.sprite, frame, a.x + a.w / 2 - cam, a.y + a.h, a.flip);
        if (!ok && !(a.dead && Math.floor(a.deadT * 20) % 2)) {
          // 仮の絵: 見た目係の絵が届くまでの四角
          d.rect(a.x - cam, a.y, a.w, a.h, OUTLINE);
          d.rect(a.x - cam + 1, a.y + 1, a.w - 2, a.h - 2, hashColor(a.type));
          d.rect(a.x - cam + 3, a.y + 4, 2, 3, "#ffffff");
          d.rect(a.x - cam + a.w - 5, a.y + 4, 2, 3, "#ffffff");
        }
      }
    }

    const PLAYER_FRAMES = {
      idle: ["idle"], jump: ["jump", "idle"], dead: ["dead", "jump", "idle"], wall: ["wall", "crouch", "jump", "idle"],
      run: [], // 下で決める
    };
    function player(world) {
      const p = world.player;
      const cam = Math.round(world.camX);
      let names = PLAYER_FRAMES[p.anim] || ["idle"];
      if (p.anim === "run") names = [Math.floor(p.walkDist / 10) % 2 ? "run2" : "run1", "idle"];
      const flip = p.facing < 0;
      const px = p.x + p.w / 2 - cam;
      const py = p.y + p.h + 2;
      for (const n of names) {
        // 左向きの絵 (名前_left) があればそれを使い、なければ右向きの絵を反転する
        if (flip && d.sprite("popo", `${n}_left`, px, py, false)) return;
        if (d.sprite("popo", n, px, py, flip)) return;
      }
      d.rect(p.x - cam, p.y, p.w, p.h, "#ff69b4");
    }

    function effects(world) {
      const cam = Math.round(world.camX);
      for (const e of world.effects) {
        if (e.kind === "coin") {
          ctx.drawImage(tileArt(world.stage.theme, "o", ""), e.x - cam, Math.round(e.y - e.t * 60));
        } else if (e.kind === "dust") {
          // かべキック・かべずりのけむり
          const k = e.t / (e.life || 0.3);
          const s = Math.max(1, Math.round(4 - k * 3));
          d.rect(Math.round(e.x - cam + e.side * (2 + k * 6) - s / 2), Math.round(e.y - k * 6), s, s, k < 0.5 ? "#ffffff" : "#d8d0e8");
        } else if (e.kind === "score") {
          d.text(e.text, e.x - cam, e.y - e.t * 30, "#ffffff");
        }
      }
    }

    function fallbackHud(world) {
      d.text(`COIN ${world.coins}`, 8, 6);
      d.text(`TIME ${Math.max(0, Math.ceil(world.timeLeft))}`, C.VIEW_W - 8, 6, "#ffffff", "right");
      d.text(world.stage.title, C.VIEW_W / 2, 6, "#ffffff", "center");
    }

    function drawWorld(world, opts = {}) {
      const th = themeOf(world.stage.theme);
      background(world, th);
      tiles(world);
      flags(world, th);
      actors(world);
      player(world);
      effects(world);
      if (opts.hud === false) return;
      if (P.services.ui && P.services.ui.hud) P.call("ui", "hud", d, world);
      else fallbackHud(world);
    }

    return { ctx, draw: d, drawWorld, background, tiles, flags, actors, player, themeOf };
  }

  P.render = { createRenderer, drawHelper, spriteFrame, tileArt, themeOf };
})();
