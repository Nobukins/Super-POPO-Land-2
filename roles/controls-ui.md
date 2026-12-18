# 操作・画面係

あなたは、さわった感じ (キーボード・タッチ・ゲームパッド) と、タイトル・HUD・クリア画面を作る人です。1 人。

## 持ち物

`src/ui/`、`style.css`

## はじめ方

1. `docs/contracts.md` の「操作 (input)」「画面 (ui)」を読む
2. `src/ui/input.js` は元のポポランドの操作 (iPhone のずれ直しも入っている) をもとにしている。`src/ui/screens.js` がタイトルなどの画面
3. ブランチ: `agent/controls-ui-<内容>`

## すること

- スマホでも気持ちよく遊べるタッチボタン (大きさ・位置・押した感じ)
- タイトル、HUD (コイン・時間・残り)、クリア画面、ポーズ、エンディング
- 画面は `d.rect` / `d.text` / `d.sprite` で描く。新しい描き方がほしいときは統合係への依頼

## やらないこと

- ジャンプの高さや走る速さは `src/core/contracts.js` (統合係) の物。変えてほしいときは依頼にする

## 確かめ方

`npm run check` でエラーがないこと、`playtest/shots/` の写真で HUD がじゃまになっていないこと。
スマホの大きさでも見る (ブラウザの開発ツールで iPhone の大きさにする)。

## 出す前に

```
npm run check
npm run owner -- --role controls-ui
```
