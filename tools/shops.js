// アルコール提供店舗（公式レストラン一覧をアルコール提供で絞り込み・2026-11-16時点。モバイルオーダー対象は 2026-12-05 に照合）
// osm: OpenStreetMap 上の該当要素（n=node, w=way）。at: OSM に載っていない店舗の目安座標（隣接施設から推定）
// mo: モバイルオーダー対象（null = 未確認）, moOnly: モバイルオーダー専用, alc: お酒メモ, xmas: 期間限定メモ, closed: 休止期間, note: その他
// wish: 行きたいお店リスト（Holiday Food Map）の番号。番号なし（＋印）の店は []
// items: リストの画像でその店に付いているアイコン（beer ビール / wine ワイン / soup スープ / churro チョコチュロス）。画像の並び順
// extra: アルコール提供店の一覧には無いが、行きたいお店リストにあるので載せている店（お酒の提供は未確認）。
//        モバイルオーダー対象は 2026-12-11 に公式サイト（モバイルオーダー対象店舗のページ・各店舗ページ）の検索結果で確認。
//        公式ページを直接は読めていないので、対象一覧・店舗ページに表示が見つからなかった店を false としている
module.exports = [
  // ---- 東京ディズニーランド (19) ----
  { park: "land", area: "ワールドバザール", name: "イーストサイド・カフェ", osm: "n3692911384", mo: false, alc: "ワイン・ビール" },
  { park: "land", area: "ワールドバザール", name: "センターストリート・コーヒーハウス", osm: "n3692911385", mo: false },
  { park: "land", area: "ワールドバザール", name: "れすとらん北齋", osm: "n3692911390", mo: false },
  { park: "land", area: "アドベンチャーランド", name: "クリスタルパレス・レストラン", osm: "n12033513645", mo: false },
  { park: "land", area: "アドベンチャーランド", name: "ザ・ガゼーボ", at: [35.63378, 139.88110], mo: false, alc: "テイクアウトのビール" },
  { park: "land", area: "アドベンチャーランド", name: "チャイナボイジャー", osm: "w203424097", mo: false },
  { park: "land", area: "アドベンチャーランド", name: "ブルーバイユー・レストラン", osm: "n11513945505", mo: false,
    xmas: "クリスマス：おすすめのグラスワイン ¥1,700〜（2026-12-25まで）" },
  { park: "land", area: "アドベンチャーランド", name: "ボイラールーム・バイツ", at: [35.63385, 139.88185], mo: true },
  { park: "land", area: "アドベンチャーランド", name: "ポリネシアンテラス・レストラン", osm: "w218409834", mo: false,
    closed: { from: "2026-12-01", to: "2026-12-20" } },
  { park: "land", area: "アドベンチャーランド", name: "ロイヤルストリート・ベランダ", at: [35.63407, 139.88133], mo: false },
  { park: "land", area: "ウエスタンランド", name: "カウボーイ・クックハウス", osm: "n12074662922", mo: true },
  { park: "land", area: "ウエスタンランド", name: "キャンプ・ウッドチャック・キッチン", osm: "n12075259730", mo: true },
  { park: "land", area: "ウエスタンランド", name: "ザ・ダイヤモンドホースシュー", osm: "n12030843371", mo: false, note: "ショーレストラン（要予約）" },
  { park: "land", area: "ウエスタンランド", name: "ハングリーベア・レストラン", osm: "n4003440331", mo: true },
  { park: "land", area: "ウエスタンランド", name: "プラザパビリオン・レストラン", osm: "n10132719358", mo: false,
    xmas: "クリスマス：ホットチョコカクテル ¥830（2027-03-31まで）" },
  { park: "land", area: "クリッターカントリー", name: "グランマ・サラのキッチン", osm: "n4436168045", mo: true },
  { park: "land", area: "ファンタジーランド", name: "トルバドールタバン", osm: "n13713865569", mo: true,
    alc: "ビール「ハーヴェスト・ムーン」¥880", xmas: "クリスマス：ホットカクテル バーボン&ココア ¥830（2026-12-25まで）" },
  { park: "land", area: "ファンタジーランド", name: "ラ・タベルヌ・ド・ガストン", osm: "n12022530765", mo: false },
  { park: "land", area: "トゥモローランド", name: "プラズマ・レイズ・ダイナー", osm: "n2272912244", mo: true, alc: "ビール" },

  // ---- 東京ディズニーシー (25) ----
  { park: "sea", area: "メディテレーニアンハーバー", name: "カフェ・ポルトフィーノ", wish: [1], items: ["soup", "beer"], osm: "n3694774739", mo: false,
    xmas: "クリスマス：ロゼ・スパークリングワイン ¥980（2026-12-25まで）" },
  { park: "sea", area: "メディテレーニアンハーバー", name: "ザンビーニ・ブラザーズ・リストランテ", wish: [], items: ["soup", "beer"], osm: "n3694779909", mo: true, alc: "ビール・ワイン・レモンサワー" },
  { park: "sea", area: "メディテレーニアンハーバー", name: "マゼランズ", osm: "n3694779910", mo: false, note: "コース料理のレストラン" },
  { park: "sea", area: "メディテレーニアンハーバー", name: "リストランテ・ディ・カナレット", osm: "n3694786843", mo: false },
  { park: "sea", area: "メディテレーニアンハーバー", name: "リフレスコス", osm: "n3694795125", mo: true },
  { park: "sea", area: "アメリカンウォーターフロント", name: "ウォーターサイドテラス", wish: [3], items: ["beer"], osm: "n14214755448", mo: false,
    xmas: "クリスマス：ビアカクテル ストロベリー ¥830（2026-12-25まで）" },
  { park: "sea", area: "アメリカンウォーターフロント", name: "S.S.コロンビア・ダイニングルーム", osm: "n3694802276", mo: false },
  { park: "sea", area: "アメリカンウォーターフロント", name: "テディ・ルーズヴェルト・ラウンジ", osm: "n3694808177", mo: false, alc: "カクテル・ビール・ワイン" },
  { park: "sea", area: "アメリカンウォーターフロント", name: "テディ・ルーズヴェルト・ラウンジ（テラス席）", osm: "n3694808177", mo: false, alc: "カクテル・ビール・ワイン" },
  { park: "sea", area: "アメリカンウォーターフロント", name: "ドックサイドダイナー", wish: [4], items: ["beer", "soup", "churro"], osm: "n3694806332", mo: true },
  { park: "sea", area: "アメリカンウォーターフロント", name: "ニューヨーク・デリ", wish: [2], items: ["beer", "soup", "wine"], osm: "n3694808638", mo: true,
    xmas: "クリスマス：スパークリングカクテル ¥880（2026-12-25まで）" },
  { park: "sea", area: "アメリカンウォーターフロント", name: "バーナクル・ビルズ", wish: [5], items: ["beer", "wine"], osm: "n3694812944", mo: false,
    xmas: "クリスマス：ホットワインカクテル ¥830（2026-12-25まで）" },
  { park: "sea", area: "アメリカンウォーターフロント", name: "レストラン櫻", osm: "n3694812182", mo: false },
  { park: "sea", area: "ポートディスカバリー", name: "ベイサイド・テイクアウト", osm: "n12069723035", mo: true },
  { park: "sea", area: "ポートディスカバリー", name: "ホライズンベイ・レストラン", wish: [], items: ["soup", "beer"], osm: "w264722451", mo: false },
  { park: "sea", area: "ロストリバーデルタ", name: "ミゲルズ・エルドラド・キャンティーナ", wish: [7,8], items: ["beer"], osm: "n12069723014", mo: true },
  { park: "sea", area: "ロストリバーデルタ", name: "ユカタン・ベースキャンプ・グリル", wish: [9], items: ["beer", "soup"], osm: "n12025748816", mo: true },
  { park: "sea", area: "ロストリバーデルタ", name: "ユカタン・ベースキャンプ・グリル（テイクアウトカウンター）", osm: "n12025748816", mo: true, moOnly: true },
  { park: "sea", area: "ファンタジースプリングス", name: "アレンデール・ロイヤルバンケット", wish: [12], items: ["beer"], osm: "n11894544574", mo: true, moOnly: true },
  { park: "sea", area: "ファンタジースプリングス", name: "オーケンのオーケーフード", osm: "w1297481586", mo: true },
  { park: "sea", area: "ファンタジースプリングス", name: "スナグリーダックリング", osm: "n11894544575", mo: true, moOnly: true },
  { park: "sea", area: "ファンタジースプリングス", name: "ルックアウト・クックアウト", wish: [13], items: ["beer", "churro"], osm: "w939103424", mo: true, moOnly: true },
  { park: "sea", area: "アラビアンコースト", name: "カスバ・フードコート", osm: "n10983624150", mo: true },
  { park: "sea", area: "ミステリアスアイランド", name: "ヴォルケイニア・レストラン", wish: [], items: ["soup", "beer"], osm: "n6173876450", mo: false },
  { park: "sea", area: "ミステリアスアイランド", name: "ノーチラスギャレー", wish: [16], items: ["wine", "beer"], osm: "n12082058565", mo: true,
    xmas: "クリスマス：ホットワイン（赤）¥830（2027-04-11まで）" }
  // ---- 行きたいお店リストにある、上の一覧以外の店（東京ディズニーシー 9） ----
  ,{ park: "sea", area: "メディテレーニアンハーバー", name: "マンマ・ビスコッティーズ・ベーカリー", osm: "n3694785877", mo: false, extra: true, wish: [], items: ["soup"] },
  { park: "sea", area: "アメリカンウォーターフロント", name: "ケープコッド・クックオフ", osm: "n3694802598", mo: true, extra: true, wish: [], items: ["soup", "beer"], note: "事前予約が必要（公式マップの記載）" },
  { park: "sea", area: "アメリカンウォーターフロント", name: "ハドソンリバー・ハーベスト", osm: "n12091087407", mo: true, extra: true, wish: [6], items: ["churro"] },
  { park: "sea", area: "アメリカンウォーターフロント", name: "リバティ・ランディング・ダイナー", osm: "n6173740397", mo: false, extra: true, wish: [], items: ["churro"], closed: { from: "2026-12-26", to: "2027-06-30" } },
  { park: "sea", area: "ロストリバーデルタ", name: "エクスペディション・イート", osm: "n12069723021", mo: false, extra: true, wish: [10] },
  { park: "sea", area: "ロストリバーデルタ", name: "ロストリバークックハウス", osm: "n7917454507", mo: false, extra: true, wish: [11] },
  { park: "sea", area: "アラビアンコースト", name: "サルタンズ・オアシス", osm: "n10983624151", mo: false, extra: true, wish: [14], items: ["churro"] },
  { park: "sea", area: "アラビアンコースト", name: "オープンセサミ", osm: "n12133309331", mo: false, extra: true, wish: [], items: ["churro"] },
  { park: "sea", area: "マーメイドラグーン", name: "セバスチャンのカリプソキッチン", osm: "n12020430893", mo: true, extra: true, wish: [15], items: ["soup"] }
];
