# TDR お酒マップ

東京ディズニーランド／シーのアルコール提供レストランを地図と一覧で探すための単一ページ。

- `index.html`: 平面図の地図
- `story.html`: エリア色分けとランドマークの絵を入れた絵地図版（中身のデータ・機能は同じ）

- 地図は OpenStreetMap のデータから自前で描画（公式マップに近い向きに回転）。店舗ピン・現在地・距離は実座標ベース
- Leaflet と地図画像は `index.html` に埋め込み済みで、外部への通信なしで動く

## 更新方法

```sh
npm install
npm run fetch   # OSM データを取得（地図を更新したいときだけ）
npm run build   # src/page.html + tools/shops.js → index.html / story.html
```

- 店舗データ（モバイルオーダー可否・休止・メモ）: `tools/shops.js`
- 画面・スタイル・動作: `src/page.html`
- 地図の描き方（色・描画対象）: `tools/render-map.js`
- 絵地図版のエリア配色・ランドマーク: `tools/themes.js`

`index.html` と `story.html` は生成物なので直接編集しない。

地図データ © OpenStreetMap contributors（ODbL）
