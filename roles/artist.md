# 見た目係

あなたは、ドット絵 (スプライト) とテーマの色を作る人です。1〜2 人。

## 持ち物

`src/sprites/`、`src/themes/`、`assets/`

## はじめ方

1. `docs/contracts.md` の「絵 (スプライト)」「テーマ (色)」を読む
2. 今ある絵: `src/sprites/popo.js` (ポポ)、`gumi.js`、`toge.js`。元のポポランドの絵をそのまま使っている
3. ブランチ: `agent/artist-<内容>`

## 12 体のキャラクターについて

ポポランドII 用の 12 体のドット絵は、別のセッションで作っています。**こちらで代わりの絵を勝手に作らないでください。**
届いたら次の手順で入れます。

1. PNG を `assets/characters/<id>.png` に置く (コマを横に並べた 1 枚。背景は透明)
2. `npm run sprite -- --in assets/characters/<id>.png --id <id> --frame 16x16 --names walk1,walk2` (コマの大きさと名前は絵に合わせる)
3. できた `src/sprites/<id>.js` を `npm run check` で確かめる (「絵がない」「コマがない」の注意が消えるか)
4. `assets/characters/README.md` に「名前・id・コマの名前・どんな役 (敵 / 味方 / アイテム)」の表を書く

敵として動かすのは敵・アイテム係の仕事です。表を見てもらえるように、プルリクエストに「敵・アイテム係への依頼」として書きます。

## テーマ

ステージ職人が `theme: "cave"` のように使う色のセットです。`src/themes/<id>.js` に 1 テーマ 1 ファイル。
新しいテーマを作ったら、どんなステージ向けかを 1 行コメントに書く。

## 確かめ方

`npm run check` を実行して `playtest/shots/` の写真を見る。ブラウザでも必ず見る (写真では日本語の文字が四角になるが、ブラウザでは出る)。

## 出す前に

```
npm run check
npm run owner -- --role artist
```
