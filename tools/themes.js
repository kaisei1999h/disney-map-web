// 絵地図版（story）のエリア別配色と、ランドマークのイラスト配置
// ground: 地面の色味, roof: 建物の屋根, ribbon: エリア名リボン
const AREA_STYLE = {
  "ワールドバザール":           { ground: "#f7d2c8", roof: "#dc7a6c", ribbon: "#c2413a" },
  "アドベンチャーランド":       { ground: "#f8dba3", roof: "#e39240", ribbon: "#d97706" },
  "ウエスタンランド":           { ground: "#ecd0a8", roof: "#b86c40", ribbon: "#9a4a1f" },
  "クリッターカントリー":       { ground: "#d9e4a6", roof: "#93a24f", ribbon: "#5d7a1f" },
  "ファンタジーランド":         { ground: "#f4d2ef", roof: "#c890da", ribbon: "#9b4fc2" },
  "トゥーンタウン":             { ground: "#fdeb92", roof: "#f3b934", ribbon: "#d98200" },
  "トゥモローランド":           { ground: "#d1e3f8", roof: "#82abdc", ribbon: "#2f6fc0" },
  "メディテレーニアンハーバー": { ground: "#f8dcbc", roof: "#dc8e5c", ribbon: "#c2562a" },
  "アメリカンウォーターフロント": { ground: "#ecd3cb", roof: "#ad564c", ribbon: "#8f2f3a" },
  "ポートディスカバリー":       { ground: "#cdeee8", roof: "#52b4a8", ribbon: "#0f8a80" },
  "ロストリバーデルタ":         { ground: "#e0e5ac", roof: "#aa8e3e", ribbon: "#6f7a1c" },
  "アラビアンコースト":         { ground: "#edd5f4", roof: "#a96ec6", ribbon: "#7b3fa8" },
  "マーメイドラグーン":         { ground: "#fcd5dc", roof: "#f193a9", ribbon: "#e0527a" },
  "ミステリアスアイランド":     { ground: "#e2d0c0", roof: "#8e6c54", ribbon: "#6b4a36" },
  "ファンタジースプリングス":   { ground: "#d8f0cc", roof: "#82c692", ribbon: "#2f9a6a" }
};

// icon: 絵の種類, at: 緯度経度（OSM の該当施設の位置）, s: 大きさ, c: 色（[主色, 屋根など]）
const LANDMARKS = {
  land: [
    { icon: "castle",   at: [35.63205, 139.88085], s: 1.35, c: ["#f4f1fa", "#5b7fd6"] },   // シンデレラ城
    { icon: "castle",   at: [35.63119, 139.87822], s: 0.75, c: ["#f7e3ea", "#b05a9a"] },   // 美女と野獣の城
    { icon: "mountain", at: [35.63262, 139.88346], s: 1.1,  c: ["#c8794e", "#e6a473"] },   // ビッグサンダー・マウンテン
    { icon: "mountain", at: [35.63068, 139.88286], s: 0.95, c: ["#9a7a55", "#7fb86a"] }    // スプラッシュ・マウンテン
  ],
  sea: [
    { icon: "volcano",  at: [35.62570, 139.88455], s: 1.5,  c: ["#8a5a44", "#a8765c"] },   // プロメテウス火山
    { icon: "ship",     at: [35.62340, 139.88715], s: 1.15, c: ["#2b2d42", "#d6453d"] },   // S.S.コロンビア号
    { icon: "tower",    at: [35.62410, 139.88827], s: 1.0,  c: ["#a8524a", "#5a6b3a"] },   // タワー・オブ・テラー
    { icon: "castle",   at: [35.62699, 139.88296], s: 0.75, c: ["#fbe7ef", "#3cb6b0"] },   // キング・トリトンズ・キャッスル
    { icon: "pyramid",  at: [35.62671, 139.88061], s: 0.95, c: ["#c9a05a", "#a17c3e"] },   // クリスタルスカルの魔宮
    { icon: "castle",   at: [35.62964, 139.87749], s: 0.8,  c: ["#eef6fb", "#6fb7d9"] }    // アレンデール城
  ]
};

module.exports = { AREA_STYLE, LANDMARKS };
