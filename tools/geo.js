// 緯度経度 → パークごとの平面座標（メートル、公式マップと同じ向きに回転）
// up: 画面の上方向が指す方位（度、北=0・東=90）。公式マップに近い向き（エントランスが下）にしている
const PARKS = {
  land: { name: "東京ディズニーランド", osm: /東京ディズニーランド$/, lat0: 35.6329, lng0: 139.8804, up: 156 },
  sea:  { name: "東京ディズニーシー",   osm: /東京ディズニーシー$/,   lat0: 35.6267, lng0: 139.8850, up: 270 }
};
function projector(p) {
  const P = PARKS[p], kx = 111320 * Math.cos(P.lat0 * Math.PI / 180), ky = 110574;
  const b = P.up * Math.PI / 180, c = Math.cos(b), s = Math.sin(b);
  // 戻り値 [x(右), y(上)] メートル
  return (lat, lng) => {
    const u = (lng - P.lng0) * kx, v = (lat - P.lat0) * ky;
    return [u * c - v * s, u * s + v * c];
  };
}
module.exports = { PARKS, projector };
