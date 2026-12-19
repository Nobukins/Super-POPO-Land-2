// ぷるクラゲ: 空中をふわふわ浮かぶクラゲ。
// - やわらかい時 (水色) は上からふむと大きくはねる「トランポリン」。横や下からさわっても平気。
// - 赤く点めつしたら合図。そのあとトゲを出す (赤) と、どこからさわってもアウト。
// ジャンプボタンをおしたまま ふむと、もっと高くはねる。
// 穴の上にならべると「敵をふみ台にして渡る」場所になる。トゲの出る時間はクラゲごとに少しずれている。
// 持ち主: 敵・アイテム係 (roles/actor-designer.md)
(() => {
  const SOFT = 3.0;   // やわらかい時間 (秒)
  const WARN = 0.9;   // 点めつ (まだやわらかい)
  const SPIKE = 0.6;  // トゲ
  const CYCLE = SOFT + WARN + SPIKE;
  const BOUNCE = 440; // ふんだ時にはねる強さ (ふつうのふみつけは 300 くらい)

  function phase(a) {
    return (a.t + a.data.offset) % CYCLE;
  }

  window.Popo.registerActor("kurage", {
    name: "ぷるクラゲ",
    size: { w: 20, h: 14 },  // ふむ時は広め。トゲの当たりは onTouch でかさの部分だけにする
    sprite: "kurage",
    frames: ["soft1"],      // コマは update の中で a.frame を自分で決める
    stompable: false,
    harmful: true,          // ボット向けの目安。本当の当たりは onTouch で決める
    init(a, api) {
      a.data.y0 = a.y - 2;
      // 置いた場所でトゲの出る時間を少しずらす (となりのクラゲと同時にならないように)
      const tx = Math.floor(a.x / api.TILE);
      a.data.offset = ((tx * 7) % 12) * (CYCLE / 12);
      a.data.squish = 0;
    },
    update(a, api) {
      const ph = phase(a);
      a.data.squish = Math.max(0, a.data.squish - api.dt);
      a.y = a.data.y0 + Math.sin(a.t * 2.6 + a.data.offset) * 5 + (a.data.squish > 0 ? 3 : 0);
      const wob = Math.floor(a.t * 4) % 2;
      if (ph < SOFT) a.frame = a.data.squish > 0 ? "squish" : wob ? "soft2" : "soft1";
      else if (ph < SOFT + WARN) a.frame = Math.floor(a.t * 10) % 2 ? "warn" : "soft1";
      else a.frame = wob ? "spike2" : "spike1";
      a.data.spiky = ph >= SOFT + WARN;
    },
    onTouch(a, api) {
      const p = api.player;
      if (a.data.spiky) {
        // トゲの当たりは、かさ (丸い頭) の部分だけ。絵より少し小さめ
        const hit = p.x + 2 < a.x + a.w - 1 && p.x + p.w - 2 > a.x + 1 && p.y + 2 < a.y + 8 && p.y + p.h > a.y - 2;
        if (hit) api.hurtPlayer();
        return;
      }
      const prevBottom = p.y + p.h - p.vy * api.dt;
      if (p.vy > 0 && prevBottom <= a.y + 10) {
        api.bouncePlayer(BOUNCE);
        a.data.squish = 0.18;
        api.emit("stomp");
      }
      // やわらかい時に横や下からさわっても平気 (ぷにっとするだけ)
    },
  });
})();
