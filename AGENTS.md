# AGENTS.md: ポポランドII をみんなで作るための約束

このリポジトリは、何人ものエージェント (と人) が同時に作業します。
ぶつからないように、**役割ごとに触ってよいファイルを分けて**います。
いちばん大事なのは「遊んで楽しいか」です。動くだけ、きれいなだけでは完成ではありません。

## はじめに読むもの

1. この AGENTS.md
2. 自分の役割のファイル: `roles/<役割>.md`
3. 約束ごと (データの形): `docs/contracts.md`
4. 面白さの確かめ方: `docs/playtest.md`

## 役割と持ち物

| 役割 | ファイル | 変えてよいもの | 同時に何人まで |
| --- | --- | --- | --- |
| 統合係 (監督) | `roles/director.md` | `index.html`、`src/core/`、`src/playlist.js`、`src/manifest.js`、`tools/`、`roles/`、`docs/`、`AGENTS.md`、`CLAUDE.md`、`README.md`、`package.json` | 1 人だけ |
| ステージ職人 | `roles/stage-builder.md` | 任された `src/stages/<id>.js` 1 つと `docs/stages/<id>.md` | 何人でも (1 人 1 ステージ) |
| 敵・アイテム係 | `roles/actor-designer.md` | `src/actors/` | 1〜2 人 (1 人 1 ファイルずつ) |
| 見た目係 | `roles/artist.md` | `src/sprites/`、`src/themes/`、`assets/` | 1〜2 人 |
| 音係 | `roles/sound.md` | `src/audio/` | 1 人 |
| 操作・画面係 | `roles/controls-ui.md` | `src/ui/`、`style.css` | 1 人 |
| テストプレイ係 | `roles/playtester.md` | `docs/playtest-reports/` だけ (コードは触らない) | 何人でも |

機械で確かめる表は `roles/ownership.json` です。

## ぶつからないための決まり

- **自分の持ち物以外のファイルは変えない。** ほかの担当のファイルに直してほしい所があれば、自分のプルリクエストの説明に「○○係への依頼」として書く。
- **1 ステージ = 1 ファイル。** ステージ職人は任された id のファイルだけを作る。遊ぶ順番 (`src/playlist.js`) は統合係が、遊んでみて面白いものを選んで入れる。
- **部品どうしは直接呼ばない。** みんな `window.Popo` の受付 (`registerStage` / `registerActor` / `registerSprite` / `registerTheme` / `provide`) を通してつながる。形は `docs/contracts.md` に書いてある。
- **約束ごとを変えたいときは統合係に頼む。** 自分で `src/core/` を変えない。
- **`src/manifest.js` は自動生成。** 新しいファイルを足したら手元で `npm run manifest` を実行して遊んでよいが、コミットするのは統合係だけ。

## 作業の流れ (どの役割も同じ)

1. `main` から自分のブランチを作る: `agent/<役割>-<内容>` (例: `agent/stage-builder-stage-03`)
2. 作る → `npm run check` → `playtest/shots/` の写真を自分の目で見る → 直す、をくり返す
3. 遊んでみる: `npm run serve` で `http://localhost:8000/index.html?stage=<id>` (ステージ以外の担当は `index.html`)
4. 出す前に 2 つとも通す:
   - `npm run check` (まちがい 0)
   - `npm run owner -- --role <役割>` (ステージ職人は `--stage <id>` も)
5. プルリクエストを出す。説明には次を書く:
   - 何を作ったか (1〜2 行)
   - **どこが面白いか** (遊ぶ人から見て)
   - `npm run check` の表の自分の行
   - ほかの担当への依頼 (あれば)
6. `main` へのマージは統合係 (または Nobuaki) がする。自分でマージしない。

## 詰まったら

同じ問題で 2 回直してもだめなら、それ以上ねばらずに止まって、プルリクエストの説明 (または報告) に「何をしたかったか・何を試したか・どこで止まったか」を書く。
ほかの担当のファイルを直せば解決しそうなときも、自分では直さずに依頼として書く。

## 確かめる道具

| コマンド | すること |
| --- | --- |
| `npm run check` | 約束ごと・ゴールに届くか・ボットがクリアできるか・エラーがないかを調べ、画面の写真とステージ全体の地図を `playtest/shots/` に保存する。ブラウザ不要 |
| `npm run check -- stage-03` | そのステージだけ調べる |
| `npm run owner -- --role <役割>` | 自分の持ち物だけを変えたか確かめる |
| `npm run manifest` | 部品のファイル一覧 `src/manifest.js` を作り直す |
| `npm run playtest` | 本物のブラウザ (Playwright) で遊ばせて、写真とエラーを確かめる。先に `npm install` と `npx playwright install chromium` が必要 |
| `npm run sprite -- --in 絵.png --id 名前 --frame 16x16 --names walk1,walk2` | ドット絵の PNG をゲームの絵のファイルに変える |
| `npm run serve` | `http://localhost:8000/` で遊ぶ (`index.html` を直接開いても動く) |

ブラウザでは URL に `?stage=<id>` を付けるとそのステージだけ、`?bot=1` を付けるとボットが自動で遊びます。

## エージェントに仕事を頼むとき (Nobuaki 向け)

1 つのエージェント (Claude Code のセッションなど) に 1 つの役割と 1 つの持ち物を渡します。頼み方の例:

- ステージ: 「あなたは roles/stage-builder.md のステージ職人です。担当は stage-02、テーマは草原、アイデアは『雲の足場を渡る』。AGENTS.md を読んでから始めて、できたらプルリクエストを出してください」
- 敵: 「あなたは roles/actor-designer.md の敵・アイテム係です。担当は src/actors/hane-gumi.js (はねて動くグミ)。…」
- テストプレイ: 「あなたは roles/playtester.md のテストプレイ係です。main の全ステージを遊んで報告を書いてください」

ステージ職人は id がちがえば何人同時でも大丈夫です。統合係は 1 人だけにします。
