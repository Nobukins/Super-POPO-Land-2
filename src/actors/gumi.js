// グミ: ゆっくり歩く。上からふめる。横からさわるとアウト。
// 持ち主: 敵・アイテム係 (roles/actor-designer.md)
window.Popo.registerActor("gumi", {
  name: "グミ",
  size: { w: 14, h: 14 },
  sprite: "gumi",          // 見た目係の registerSprite の id
  frames: ["walk1", "walk2"],
  fps: 5,
  speed: 28,
  stompable: true,
  harmful: true,
  update(a, api) {
    api.walk(a);           // 壁で引き返す。穴には落ちる
  },
});
