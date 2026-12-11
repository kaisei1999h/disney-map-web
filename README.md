# TDR お酒マップ

東京ディズニーランド／シーのアルコール提供レストランを地図と一覧で探すための単一ページ。

- `index.html`: 公式マップ（配布 PDF の1ページ全体）を下地にした版（トップページ）。ピンは地図上の店舗番号の位置、現在地は実座標からの換算。「凡例を隠す」でパークの絵だけにできる
- `osm.html`: 平面図の地図
- `story.html`: エリア色分けとランドマークの絵を入れた絵地図版（中身のデータ・機能は同じ）

- 地図は OpenStreetMap のデータから自前で描画（公式マップに近い向きに回転）。店舗ピン・現在地・距離は実座標ベース
- Leaflet と地図画像は各ページに埋め込み済みで、外部への通信なしで動く

行きたいお店リスト（`tools/shops.js` の `wish`）の店は赤い番号ピンで表示する。「🍺 お酒のお店」「★ 行きたいお店」で、それぞれの表示をオンオフできる（設定は端末に保存）。

「⬇ お酒マップ画像」は、アルコール提供店だけを公式マップに載せた1枚画像（`download/osake-map-land.jpg`・`osake-map-sea.jpg`）を保存するリンク。画像は `npm run image`（`tools/make-image.js`、Playwright が必要）で作り直す。店舗データを変えたら `npm run build` のあとに実行する。

## 更新方法

```sh
npm install
npm run fetch   # OSM データを取得（地図を更新したいときだけ）
npm run build   # src/page.html + tools/shops.js → index.html / osm.html / story.html
```

- 店舗データ（モバイルオーダー可否・休止・メモ）: `tools/shops.js`
- 画面・スタイル・動作: `src/page.html`
- 地図の描き方（色・描画対象）: `tools/render-map.js`
- 絵地図版のエリア配色・ランドマーク: `tools/themes.js`
- 公式マップ版の画像・イラスト上の位置・換算: `tools/official/`（`data.js` の対応点を増やすと換算の精度が上がる）

`osm.html`・`story.html`・`index.html` は生成物なので直接編集しない。

地図データ © OpenStreetMap contributors（ODbL）
