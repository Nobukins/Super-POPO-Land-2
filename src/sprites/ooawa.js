// おおあわの絵 (大きなシャボン玉)。ポポ (32x32) がすっぽり入る大きさ。円は計算で描く。
// 持ち主: 見た目係 (roles/artist.md)  ※ 新作案 4 の試作で敵・アイテム係が仮に描いた
(() => {
  const W = 32, H = 36;
  function bubble(rx, ry, shine) {
    const cx = (W - 1) / 2, cy = H - 1 - ry;
    const rows = [];
    for (let y = 0; y < H; y++) {
      let row = "";
      for (let x = 0; x < W; x++) {
        const d = Math.hypot((x - cx) / rx, (y - cy) / ry);
        let ch = ".";
        if (d <= 1 && d > 1 - 1.6 / Math.min(rx, ry)) ch = "1";
        else if (d <= 1 - 1.6 / Math.min(rx, ry) && d > 1 - 3 / Math.min(rx, ry)) ch = "2";
        // 左上のてかり
        const hx = (x - (cx - rx * 0.45)) / (rx * 0.22), hy = (y - (cy - ry * 0.5)) / (ry * 0.14);
        if (shine && Math.hypot(hx, hy) < 1) ch = "3";
        if (shine && Math.hypot((x - (cx + rx * 0.5)) / 1.2, (y - (cy + ry * 0.45)) / 1.2) < 1) ch = "3";
        row += ch;
      }
      rows.push(row);
    }
    return rows;
  }
  window.Popo.registerSprite("ooawa", {
    size: [W, H],
    palette: { "1": "#5ac8f0", "2": "#c8f4ff", "3": "#ffffff" },
    frames: {
      idle: bubble(11, 12, true),
      idle2: bubble(11.5, 11.5, true),
      ride: bubble(15.5, 17.5, true),
      blink: bubble(15.5, 17.5, false).map((r) => r.replace(/2/g, ".")),
      gone: Array.from({ length: H }, () => ".".repeat(W)),
    },
  });
})();
