# CLAUDE.md: ポポランドII の作り方

ポポランドII は、**1 つの Claude Code セッションが全部を作る**やり方で進めます (1 作目と同じ)。
役割分担・持ち物の決まり・並行開発・プルリクエストの積み重ねはしません。

## だれの言うことで作るか

- ポポの原作者は **湊** (Nobuaki の息子)。開発は湊の指示に従って進める
- 湊のアイデアは、そのまま形にすることを第一にする。むずかしい所は作ってから「こうしたよ」と見せて、いっしょに直す
- 説明はやさしい言葉で、短く。画面写真を見せながら話す

## いちばん大事なこと

- 「遊んで楽しいか」。動くだけ、きれいなだけでは完成ではない
- 作ったら必ず自分で遊ぶ (Playwright で動かして画面写真を見る)。見ていないものを「できた」と言わない
- 1 つ作るごとに小さくコミットして、作業ブランチに push する

## ファイル

```
index.html          画面とタッチボタン (script の読み込み順もここ)
style.css           見た目
js/sprites.js       ポポのドット絵 (tools/make_sprites.py で自動生成。手で直さない)
js/art.js           タイル・敵・アイテム・背景・ドットフォントをコードで描く
js/chars2.js        湊の スケッチから 描いた キャラの ドット絵 (手で 1 ドットずつ)
js/chars3.js        湊の 新キャラ 16 人 (tools/make_chars3.py で 自動生成。手で 直さない)
js/audio.js         効果音と BGM (WebAudio のチップチューン。すべてオリジナル曲)
js/input.js         キーボード / タッチ / ゲームパッド
js/levels.js        ステージデータ (b.ground / b.row / b.enemy / b.goal …)
js/beachmap.js      ワールド 2 ポポ諸島 / ワールド 3 ポポゆきやま / ワールド 4 ポポさばく のマップ
js/worldmaps2.js    ワールド 5 そらじま / 6 ジャングル / 7 かざん / 8 メカこうじょう のマップ (ステージは 6-1 まで)
js/village.js       ポポむら (村の中を歩いて、村のポポとお話し)
js/harbor.js        ポポみなと (1-5 の おくの みなと。船長・船員・うちゅうじんと お話し)
js/sekisho.js       ポポせきしょ (2-B を クリアすると 入れる せきしょの 中。左は ポポ諸島、右は ゆきやま)
js/yukimura.js      ポポゆきむら (3-1 を クリアすると 入れる ゆきやまの 村。アイスキングを たおすと おんせんが とける)
js/sunamachi.js     ポポすなまち (4-1 を クリアすると 入れる さばくの まち。水が なくて こまっている)
js/kumomura.js      ポポくもむら (5-1 を クリアすると 入れる そらじまの 村。ほしあつめ・ふうせん・パタの カップル。5-6 の あと にじが 出る)
js/senya.js         4-4 せんやの じゅうたん (じゅうたん・ランプの せいれい) と 4-5 とうぞくの どうくつ (つぼ・とびら・大岩) の しくみ
js/shiro.js         アラビアンな お城 (4-4 の ひみつの はたで 行ける)
js/gira.js          4-6 の ボス ギラミッド (水で パンパンの ときだけ ふめる)
js/sora.js          ワールド 5 の しくみ (はずむ もこもこ雲・きえる うすい雲・風)
js/jungle.js        ワールド 6 の しくみ (ゆれる ツタ・川の はっぱ・ジェットカラ)
js/goro.js          5-3 の 敵 (ゴロゴロ雲と ボス ゴロゴロ大王)
js/dogfight.js      5-4 の キャラ (ロケットン・ロケッター・ドッグファイター・ブリンプ)
js/yusouki.js       5-5 の クレインぐんの 大ゆそうき (ボム・ゼロワン・ドクロボムが おちてくる)
js/metal.js         5-6 かみなりの お城 (おちてくる かみなり) と ボス メタルポポ
js/movie.js         ムービー (4-3 の はじめ、4-6 の あと)
js/game.js          本体 (物理・敵・アイテム・画面遷移・描画)
tools/              スプライト変換・1 ファイル版ビルド・ステージ地図の書き出し
assets/             元画像・敵の PNG・ステージ地図
docs/ideas.md       これから入れたいアイデア (II の試作から持ってきたもの)
```

ビルドはいらない。`index.html` を開けば動く (`file://` でも)。外部ライブラリは足さない。

## 確かめ方

- 遊ぶ: `python3 -m http.server 8000` → `http://localhost:8000/`
- 画面写真: Playwright (`require('playwright')`、インストール不要) でページを開き、キー入力を送って写真を撮り、自分の目で見る
- ステージ全景: `node tools/export_stage_maps.js` → `assets/stage_maps/`
- キャラ大ずかん: `node tools/make_character_sheet.js` → `assets/characters_all.png` (新キャラを 入れたら 作りなおす)
- 1 ファイル版: `python3 tools/build_single.py` → `dist/super-popo-land-2.html`
- コンソールのエラーが 0 であること

## 公開

`main` に入ると `.github/workflows/pages.yml` が GitHub Pages に公開する。`main` へのマージは Nobuaki がする。
