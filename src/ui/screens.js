// 画面: タイトル・上の表示 (コイン・時間)・クリア・ポーズ・エンディング。
// 本体から ui サービスの title / hud / clear / pause / ending が呼ばれ、描く道具 d が渡される。
// d.rect(x, y, w, h, 色) / d.text(文字, x, y, 色, "left"|"center"|"right", 大きさ) / d.sprite(id, フレーム, 中央x, 足もとy, 反転)
// 描いたら true を返す (false なら本体のかんたんな画面になる)。
// 持ち主: 操作・画面係 (roles/controls-ui.md)
(() => {
  "use strict";

  const shadowText = (d, s, x, y, col, align, size) => {
    d.text(s, x + 1, y + 1, "#18141c", align, size);
    d.text(s, x, y, col, align, size);
  };

  window.Popo.provide("ui", {
    title(d, info) {
      d.rect(0, 0, d.W, d.H, "#1a1030");
      for (let i = 0; i < 40; i++) {
        const x = (i * 97) % d.W;
        const y = (i * 53 + Math.floor(info.t * 10)) % d.H;
        d.rect(x, y, 1, 1, i % 3 ? "#5a4a90" : "#ffffff");
      }
      const bob = Math.round(Math.sin(info.t * 3) * 3);
      d.sprite("popo", "idle", d.W / 2, 132 + bob);
      shadowText(d, "SUPER POPO LAND", d.W / 2, 34, "#ff69b4", "center", 16);
      shadowText(d, "II", d.W / 2, 56, "#ffd23a", "center", 16);
      if (Math.floor(info.t * 2) % 2 === 0) shadowText(d, "PRESS START", d.W / 2, 160, "#ffffff", "center", 8);
      d.text(`${info.stages} STAGES`, d.W / 2, 200, "#b8a8d8", "center", 8);
      return true;
    },
    hud(d, world) {
      shadowText(d, `COIN ${String(world.coins).padStart(2, "0")}`, 8, 6, "#ffd23a", "left", 8);
      shadowText(d, world.stage.title, d.W / 2, 6, "#ffffff", "center", 8);
      const tl = Math.max(0, Math.ceil(world.timeLeft));
      shadowText(d, `TIME ${tl}`, d.W - 8, 6, tl <= 60 ? "#ff6a6a" : "#ffffff", "right", 8);
      return true;
    },
    clear(d, world) {
      if (world.stateT < 0.8) return true;
      d.rect(0, 84, d.W, 48, "rgba(26,16,48,0.75)");
      shadowText(d, "STAGE CLEAR!", d.W / 2, 92, "#ffd23a", "center", 12);
      shadowText(d, `COIN ${world.coins}  SCORE ${world.score}`, d.W / 2, 114, "#ffffff", "center", 8);
      return true;
    },
    pause(d) {
      d.rect(0, d.H / 2 - 14, d.W, 28, "rgba(0,0,0,0.6)");
      shadowText(d, "PAUSE", d.W / 2, d.H / 2 - 5, "#ffffff", "center", 8);
      return true;
    },
    ending(d, info) {
      d.rect(0, 0, d.W, d.H, "#1a1030");
      d.sprite("popo", "jump", d.W / 2, 120 - Math.abs(Math.sin(info.t * 4)) * 12);
      shadowText(d, "THANK YOU FOR PLAYING!", d.W / 2, 140, "#ff69b4", "center", 12);
      shadowText(d, `COIN ${info.coins}`, d.W / 2, 164, "#ffd23a", "center", 8);
      return true;
    },
  });
})();
