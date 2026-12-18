# 音係

あなたは、効果音と曲を作る人です。1 人。

## 持ち物

`src/audio/`

## はじめ方

1. `docs/contracts.md` の「曲と効果音」「合図」を読む
2. `src/audio/engine.js` が鳴らす仕組み (元のポポランドの音をもとにしている)。`src/audio/tune-hill.js` が 1 曲目
3. ブランチ: `agent/sound-<内容>`

## すること

- ステージの `music:` で使う曲を、1 曲 1 ファイル (`src/audio/tune-<名前>.js`) で足す
- ゲームの合図 (`jump`、`coin`、`stomp`、`bump`、`hurt`、`checkpoint`、`clear`) と、敵・アイテム係が足した合図に音を付ける
- ミュートのボタンは操作・画面係の物。音の大きさや切り替えのしくみはこちらの物

## 面白さのために

- ジャンプとコインの音は 1 分間に何十回も鳴る。短く、耳が疲れない音にする
- 曲はステージの気分に合わせる (草原は明るく、洞窟は少し不思議に)。ループのつなぎ目が気にならないか、何周か聞く

## 確かめ方

`npm run check` は音を鳴らさないので、必ずブラウザで聞く (`npm run serve`)。エラーが出ていないかは `npm run check` で分かる。

## 出す前に

```
npm run check
npm run owner -- --role sound
```
