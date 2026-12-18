# Super POPO Land II

ポポの 8bit 横スクロールアクション、ポポランドの 2 作目です。
何人ものエージェントが役割ごとに分かれて、同じファイルをいっしょに触らずに作れるようにしてあります。

## 遊ぶ

- `index.html` をブラウザで開く (ビルド不要)。または `npm run serve` で `http://localhost:8000/`
- 操作: ← → 移動、Z / スペース ジャンプ、X 走る、Enter ポーズ。スマホは画面のボタン
- `index.html?stage=stage-01` でそのステージだけ、`?bot=1` でボットが自動で遊ぶ

## 作る

はじめに [AGENTS.md](AGENTS.md) を読んでください。役割ごとの説明は [roles/](roles/)、データの形は [docs/contracts.md](docs/contracts.md)、面白さの確かめ方は [docs/playtest.md](docs/playtest.md) にあります。

```
npm run check          # まちがい・ゴールまで行けるか・ボットがクリアできるかを調べて、写真を撮る
npm run owner -- --role stage-builder --stage stage-03   # 自分の持ち物だけ変えたか
npm run manifest       # 部品の一覧を作り直す
```

## もとにしたもの

ポポの絵・音・操作は [Super POPO Land](https://github.com/Nobukins/Super-POPO-Land) から持ってきています。
