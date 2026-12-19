// おおあわ: 地面の上でゆれている大きなシャボン玉 (アイテム)。
// さわるとポポがあわの中に入って、ゆっくり空へ浮かぶ。浮かんでいる間も左右に動ける。
// 3 秒ほどたつ (点めつが合図) か、天井に頭が当たるとパチンとわれて、ふつうに落ちる。
// 高いがけを登ったり、空の上のコインを取ったりするのに使う。トゲのクラゲに当たるとアウトなので、よけながら浮かぶ。
// 持ち主: 敵・アイテム係 (roles/actor-designer.md)
(() => {
  const RIDE = 3.0;   // 浮かんでいられる秒数
  const LIFT = 125;
  const TOP = 14;     // これより上 (ドット) には浮かばない   // 毎フレーム ポポを上へ押す強さ (重力とつり合って、毎秒 80〜100 ドットくらい上がる)

  window.Popo.registerActor("ooawa", {
    name: "おおあわ",
    size: { w: 20, h: 22 },
    sprite: "ooawa",
    frames: ["idle"],
    harmful: false,
    init(a) {
      a.data.x0 = a.x;
      a.data.y0 = a.y - 4;
    },
    update(a, api) {
      if (a.data.gone != null) {
        // われたあと、少ししたら元の場所にもう一度あらわれる (何度でもためせる)
        a.data.gone += api.dt;
        a.frame = "gone";
        if (a.data.gone > 1.6) {
          a.data.gone = null;
          a.x = a.data.x0;
          a.t = 0;
        }
        return;
      }
      if (!a.data.ride) {
        a.y = a.data.y0 + Math.sin(a.t * 3) * 2;
        a.frame = Math.floor(a.t * 3) % 2 ? "idle2" : "idle";
        return;
      }
      const p = api.player;
      a.data.rideT += api.dt;
      // 画面の上まで来たら、そこでふわふわ止まる (画面の外へは行かない)
      api.bouncePlayer(p.y > TOP ? LIFT : p.y > TOP - 6 ? 30 : 0);
      a.x = p.x + p.w / 2 - a.w / 2;
      a.y = p.y + p.h + 3 - a.h;
      const late = a.data.rideT > RIDE - 0.8;
      a.frame = late && Math.floor(a.data.rideT * 12) % 2 ? "blink" : "ride";
      const head = api.solidAt(p.x + 2, p.y - 2) || api.solidAt(p.x + p.w - 2, p.y - 2);
      if (a.data.rideT > RIDE || head) {
        api.emit("bump");
        a.data.ride = false;
        a.data.gone = 0;
        a.y = a.data.y0;
      }
    },
    onTouch(a, api) {
      if (a.data.ride || a.data.gone != null) return;
      a.data.ride = true;
      a.data.rideT = 0;
      api.emit("coin");
    },
  });
})();
