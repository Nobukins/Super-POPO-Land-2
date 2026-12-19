# 約束ごと (データの形)

部品どうしはこの形でだけつながります。ここを変えられるのは統合係だけです。
変えたら `src/core/registry.js` の `contractVersion` を 1 つ上げて、変わった所をこのファイルの最後の「変更の記録」に書きます。

今の版: **contractVersion 1**

## つながり方

どのファイルも `window.Popo` の受付に自分を登録するだけです。ほかの人のファイルの中身を直接呼びません。

| 受付 | だれが使う | 書く場所 |
| --- | --- | --- |
| `Popo.registerStage(def)` | ステージ職人 | `src/stages/<id>.js` |
| `Popo.registerActor(id, def)` | 敵・アイテム係 | `src/actors/<id>.js` |
| `Popo.registerSprite(id, def)` | 見た目係 | `src/sprites/<id>.js` |
| `Popo.registerTheme(id, def)` | 見た目係 | `src/themes/<id>.js` |
| `Popo.addTune(name, def)` | 音係 | `src/audio/` |
| `Popo.provide("audio" / "input" / "ui", impl)` | 音係・操作画面係 | `src/audio/`、`src/ui/` |

読み込む順番は `index.html` (core) → `src/manifest.js` に書かれた部品 → `src/playlist.js` → ステージ。
部品のファイルを足したら `npm run manifest` で一覧を作り直します (コミットは統合係)。

大きさの決まり: 1 マス 16 ドット、画面は横 384 × 縦 224 ドット (24 × 14 マス)。

## ステージ

```js
window.Popo.registerStage({
  id: "stage-03",            // ファイル名と同じ。stage-数字 か stage-数字-英小文字 (例 stage-03-cave)
  title: "ほらあなの おく",   // 画面に出る名前
  author: "stage-builder",
  idea: "このステージのどこが面白いか、1〜2 文",  // 書かないと注意が出る
  theme: "grass",            // registerTheme の id。なければふつうの色
  music: "hill",             // addTune の名前
  time: 300,                 // 制限時間 (秒)
  actors: { g: "gumi", t: "toge" },  // マップの英小文字 → 敵・アイテムの id
  moves: ["kabe-kick"],      // (なくてよい) このステージで使えるポポの新しい動き。下の「ポポの新しい動き」
  map: [ /* 14 行。全部同じ長さ。24〜600 文字 */ ],
});
```

### ポポの新しい動き (`moves`)

ステージが `moves` に書いた動きだけが、そのステージで使えます。書かなければ今までどおり。
動きの中身は `src/core/` にあり (統合係の持ち物)、動き (world.js)・届くかの計算 (reach.js)・ボット (bot.js) から呼ばれます。

| id | 名前 | 操作 | ファイル |
| --- | --- | --- | --- |
| `kabe-kick` | かべキック | 空中で壁にふれてジャンプ → 壁をけって反対へ跳ぶ。空中で壁の方へレバーを入れると、ゆっくりすべり落ちる (かべずり) | `src/core/kabe-kick.js` |

かべキックがあると、マップの目安が変わります: 横幅 3〜6 マスの「えんとつ」(両側が高い壁のすき間) なら、壁から壁へけって上れます。

### マップの文字

| 文字 | 意味 |
| --- | --- |
| `.` | からっぽ |
| `#` | 地面 (かたい) |
| `B` | レンガ (かたい) |
| `X` | かたいブロック |
| `?` | はてなブロック (下からたたくとコイン、たたくと `U` になる) |
| `U` | たたいたあとのブロック (かたい) |
| `o` | コイン |
| `=` | くも (上に乗れる・下からすり抜ける) |
| `^` | トゲ (さわるとアウト) |
| `P` | ポポのスタート (ちょうど 1 つ) |
| `G` | ゴールの旗 (ちょうど 1 つ) |
| `C` | 中間フラッグ (いくつでも) |
| `o` 以外の英小文字 | 敵・アイテム。どれを置くかは `actors` で決める |

いちばん下の行より下に落ちるとアウトです。
新しい文字がほしいときは統合係への依頼にします (自分で `src/core/contracts.js` を変えない)。

### ジャンプで届く高さと幅 (マップを作るときの目安)

- 上へ: 4 マスまで (ダッシュしなくても届く)
- 横の穴: 走っていれば 5 マス、歩きなら 3 マス
- これより厳しい所は `npm run check` の「ゴールまで行けるか」が × になります

## 敵・アイテム

```js
window.Popo.registerActor("gumi", {
  name: "グミ",
  size: { w: 14, h: 14 },     // 当たりの大きさ (ドット)
  sprite: "gumi",             // registerSprite の id
  frames: ["walk1", "walk2"], // くり返す絵の名前
  fps: 5,
  speed: 28,                  // api.walk の速さ (ドット/秒)
  stompable: true,            // 上からふめるか
  harmful: true,              // 横からさわるとアウトか (false ならさわっても平気)
  init(a, api) {},            // 出てきた時に 1 回 (なくてよい)
  update(a, api) { api.walk(a); },  // 毎フレーム (画面の近くに来てから動き出す)
  onTouch(a, api) {},         // ポポがさわった時 (アイテム向け。あると stompable/harmful より先に呼ばれる)
});
```

`a` (自分) にあるもの: `x, y, w, h, vx, vy, dir (-1 左 / 1 右), t (経過秒), onGround, dead, frame, flip, data (自由に使ってよい箱)`

`api` にあるもの:

| 名前 | すること |
| --- | --- |
| `api.dt` | 1 フレームの秒数 |
| `api.player` | ポポ (`x, y, w, h, vx, vy`)。読むだけにする |
| `api.TILE` | 16 |
| `api.walk(a, { speed, edges })` | 歩く。壁で引き返す。`edges: true` なら崖でも引き返す |
| `api.fall(a, g)` | 重力で落ちるだけ |
| `api.fly(a)` | `vx, vy` のまま飛ぶ (壁は通り抜ける) |
| `api.tileAt(px, py)` / `api.solidAt(px, py)` | その場所 (ドット) のマスの文字 / かたいか |
| `api.kill(a)` / `api.remove(a)` | やられる (つぶれた絵) / すぐ消える |
| `api.hurtPlayer()` | ポポをアウトにする |
| `api.bouncePlayer(vy)` | ポポを上にはねさせる |
| `api.addCoins(n)` | コインを足す |
| `api.spawn(type, px, py)` | ほかの敵・アイテムを出す |
| `api.emit(name)` | 音などの合図を出す (下の「合図」) |

## 絵 (スプライト)

```js
window.Popo.registerSprite("gumi", {
  size: [16, 16],                                   // 1 コマの幅と高さ
  palette: { "1": "#18141c", "2": "#2fc0a8" },      // 文字 → 色。"." は透明
  frames: {
    walk1: [ "................", /* 高さぶんの行 */ ],
    walk2: [ /* ... */ ],
  },
});
```

- 絵は **左向き**か**右向き**のどちらかで描いて、`npm run sprite` で PNG から作るのがおすすめ。
- 敵の絵は左向きで描く (右へ動くときに自動で反転)。
- ポポ (`popo`) は右向きで描く。左向きの絵を別に用意したいときは `run1_left` のように `_left` を付ける。

### ポポに必要なコマ

`idle`、`run1`、`run2`、`jump`、(あれば) `dash1`、`dash2`、`crouch`。足りないコマは近いコマで代わりに描きます。

### 12 体のキャラクター (別のセッションで作成中)

ポポランドII 用の 12 体のドット絵は別の場所で作っています。ここでは置き場所と形だけ決めておきます。

1. 元の PNG を `assets/characters/<id>.png` に置く (横にコマを並べた 1 枚絵)
2. `npm run sprite -- --in assets/characters/<id>.png --id <id> --frame 16x16 --names walk1,walk2` で `src/sprites/<id>.js` を作る
3. 敵・アイテムにするなら、敵・アイテム係が `registerActor` で `sprite: "<id>"` を指定する

`<id>` は英小文字とハイフンだけ (例 `gumi`、`hane-gumi`)。12 体の名前と id の表は、絵ができた時に見た目係が `assets/characters/README.md` に書きます。

## テーマ (色)

```js
window.Popo.registerTheme("cave", {
  sky: ["#1a1030", "#221640"],   // 上から下への空の帯
  hill: "#3a2a60", hillDark: "#2a1a48",
  ground: "#6a5a7a", groundDark: "#3a2a4a", top: "#9a8aaa", topDark: "#6a5a7a",
  brick: "#8a4a6a", brickDark: "#3a1a2a", hard: "#8a7a9a", hardDark: "#4a3a5a",
  block: "#ffc030", blockDark: "#a06010", used: "#a07050",
  cloud: "#ffffff", cloudDark: "#b8d8ff", spike: "#e8e8f0", spikeDark: "#7a7a90",
  coin: "#ffd23a", coinDark: "#c08a10", pole: "#e0e0e0", flag: "#ff69b4",
});
```

書かなかった色はふつうの色 (草原) になります。

背景の形は `backdrop` で選べます (なくてよい)。

| backdrop | 背景 | 使う色 |
| --- | --- | --- |
| `"oka"` | 前作ポポランド 1-1 と同じ、流れる雲と丸い丘。`grass` とテーマなしの面は書かなくてもこれ | `bgCloud`、`bgCloudDark`、`okaHill`、`okaHillLight`、`okaLine`、`okaStripe` |
| `"yama"` | しま模様の山。`grass` 以外のテーマは書かなくてもこれ | `hill`、`hillDark` |

## 曲と効果音

```js
window.Popo.addTune("hill", {
  bpm: 140,
  parts: {   // 1 つの記号が 8 分音符 1 つ分。"." はお休み
    lead: "E5 . G5 . C6 . G5 E5 ...",
    bass: "C3 . G3 . ...",
    drum: "x . h . ...",   // x 強い / h 弱い
  },
});
```

`provide("audio", { unlock(), play(name), music(name or null), setMuted(bool), isMuted() })`

### 合図 (効果音を鳴らすきっかけ)

ゲームが出す合図: `jump`、`coin`、`stomp`、`bump`、`hurt`、`checkpoint`、`clear`。
敵・アイテム係が `api.emit("名前")` で新しい合図を出したら、音係がその名前の音を足します。知らない合図は鳴らないだけで、エラーにはなりません。

## 操作 (input)

`provide("input", { poll() })`。`poll()` は毎フレーム呼ばれ、次の形を返します。

```js
{ left, right, up, down, jump, run, start,   // 押しているか (true/false)
  pressed: { jump: true, start: true, ... } } // このフレームで押し始めたか
```

キーボード・タッチ・ゲームパッドの違いは操作・画面係の中で吸収します。

## 画面 (ui)

`provide("ui", { title(d, info), hud(d, world), clear(d, world), pause(d, world), ending(d, info) })`

- `d` は描くための道具: `d.W`、`d.H`、`d.rect(x, y, w, h, 色)`、`d.text(文字, x, y, 色, "left"|"center"|"right", 大きさ)`、`d.sprite(id, コマ, 中心x, 足元y, 反転)`、`d.ctx` (そのままのキャンバス)
- `title` の `info`: `{ t, stages }`。`ending` の `info`: `{ t, coins }`
- `world` から読んでよいもの: `world.coins`、`world.score`、`world.timeLeft`、`world.stage.title`、`world.state`
- 返り値 `true` で「描いた」。用意しなければ core の簡単な画面が出ます

## チェックで測るもの

`npm run check` は、ステージごとに次を表にします (`playtest/report.md`)。

- 約束ごとのまちがい・注意
- ゴールまでたどれるか (ジャンプで届く範囲を計算)
- ボットがクリアできたか、かかった時間、ミスの回数と場所
- ジャンプ・ふみつけ・コインの数 (どれくらい「することがあるか」の目安)

## 変更の記録

- v1: はじめの版
- v1 のまま (足しただけ): テーマの `backdrop` (背景の形) と、その色 `bgCloud` など。草原の背景を前作 1-1 と同じにした
- v1 のまま (足しただけ): ステージの `moves` と、動き `kabe-kick` (かべキック) を足した。書かないステージは変わらない
