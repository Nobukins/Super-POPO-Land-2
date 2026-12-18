// トゲ: 床の端で引き返す。背中がトゲトゲなのでふめない。よけるかジャンプで越える。
// 持ち主: 敵・アイテム係 (roles/actor-designer.md)
window.Popo.registerActor("toge", {
  name: "トゲ",
  size: { w: 14, h: 13 },
  sprite: "toge",
  frames: ["walk1", "walk2"],
  fps: 4,
  speed: 22,
  stompable: false,
  harmful: true,
  update(a, api) {
    api.walk(a, { edges: true });
  },
});
