// src/page.html + OSM データ + 店舗データ → index.html（公式マップ）・osm.html（平面図）・story.html（絵地図）。いずれも単一ファイル
// 使い方: node tools/fetch-osm.js（初回・地図更新時） → node tools/build.js
const fs = require("fs"), path = require("path");
const { PARKS, projector } = require("./geo");
const { renderPark } = require("./render-map");
const SHOPS = require("./shops");

const root = path.join(__dirname, "..");
const osm = JSON.parse(fs.readFileSync(path.join(__dirname, ".cache/osm.json"), "utf8"));
const wayById = {};
osm.ways.forEach(w => { wayById[w.id] = w; });
const r1 = v => Math.round(v * 10) / 10;

function wayCenter(w) {
  const pts = w.nd.map(id => osm.nodes[id]).filter(Boolean);
  return [pts.reduce((a, p) => a + p[0], 0) / pts.length, pts.reduce((a, p) => a + p[1], 0) / pts.length];
}
function osmLatLng(ref) {
  const id = ref.slice(1);
  if (ref[0] === "n") { if (!osm.nodes[id]) throw new Error("OSM に見つからない: " + ref); return osm.nodes[id]; }
  if (!wayById[id]) throw new Error("OSM に見つからない: " + ref);
  return wayCenter(wayById[id]);
}

const { AREA_STYLE } = require("./themes");

// theme ごとの地図データ（plain = 平面図 → index.html、story = 絵地図 → story.html）
function buildMaps(theme) {
  const maps = {};
  for (const key of Object.keys(PARKS)) {
    const P = PARKS[key], proj = projector(key), r = renderPark(key, osm, theme);
    const xs = r.outline.map(p => p[0]), ys = r.outline.map(p => p[1]);
    const inside = (lat, lng) => r.inside(proj(lat, lng));
    const label = (n, lat, lng) => { const p = proj(lat, lng); return { n, x: r1(p[0]), y: r1(p[1]) }; };

    const areas = r.areas.map(a => {
      const o = { n: a.n, x: r1(a.p[0]), y: r1(a.p[1]) };
      if (theme === "story" && AREA_STYLE[a.n]) o.c = AREA_STYLE[a.n].ribbon;
      return o;
    });

    // アトラクション名（目印用）。同名の要素は平均位置にまとめる
    const spots = {};
    const addSpot = (name, lat, lng) => {
      if (!name || !inside(lat, lng)) return;
      name = name.split(/[：:]/)[0].trim();
      (spots[name] = spots[name] || []).push([lat, lng]);
    };
    osm.tnodes.forEach(n => { if (n.tags.tourism === "attraction") addSpot(n.tags.name, n.lat, n.lon); });
    osm.ways.forEach(w => { if (w.tags.tourism === "attraction" && w.nd.length > 1) { const c = wayCenter(w); addSpot(w.tags.name, c[0], c[1]); } });
    const spotList = Object.keys(spots).map(n => {
      const l = spots[n];
      return label(n, l.reduce((a, p) => a + p[0], 0) / l.length, l.reduce((a, p) => a + p[1], 0) / l.length);
    });

    maps[key] = {
      name: P.name, lat0: P.lat0, lng0: P.lng0, up: P.up,
      bounds: r.bounds,
      fit: [[Math.min(...ys), Math.min(...xs)], [Math.max(...ys), Math.max(...xs)]],
      areas, spots: spotList, svg: r.svg
    };
    console.log(theme, key, "svg", (r.svg.length / 1024).toFixed(0) + "KB", "areas", areas.length, "spots", spotList.length);
  }
  return maps;
}

// 店舗の実座標（メートル）。同じ建物の別カウンターはピンが重ならないよう少しずらす
const seen = {};
const baseShops = SHOPS.map(s => {
  const ll = s.osm ? osmLatLng(s.osm) : s.at;
  const p = projector(s.park)(ll[0], ll[1]);
  const k = s.park + ":" + (s.osm || s.at.join(","));
  const dup = seen[k] = (seen[k] || 0) + 1;
  const out = { park: s.park, area: s.area, name: s.name, mo: s.mo, mx: r1(p[0] + (dup - 1) * 14), my: r1(p[1]) };
  if (!s.osm) out.approx = true;
  ["moOnly", "alc", "xmas", "closed", "note", "wish", "items", "extra"].forEach(f => { if (s[f]) out[f] = s[f]; });
  return out;
});

// ---------- 公式イラストマップ版 ----------
const OFFICIAL = require("./official/data");
const { buildWarp, evalTps } = require("./official/warp");

function buildOfficial() {
  const maps = {}, shops = [];
  for (const key of Object.keys(PARKS)) {
    const P = PARKS[key], proj = projector(key), im = OFFICIAL.IMAGES[key], pins = OFFICIAL.PINS[key];
    const k = im.w / OFFICIAL.SRC_W;                     // 原寸 px → 縮小後の画像 px
    const base = n => n.replace(/（.*$/, "");            // 「（テラス席）」などは親店舗の番号を使う
    const pin = s => { const t = pins[base(s.name)]; return t && t.x != null ? [t.x * k, t.y * k] : null; };
    const mine = baseShops.filter(s => s.park === key);
    // 対応点：実位置が OSM にある店舗のうち番号アイコンの位置が分かっているもの＋目印
    const ctrl = mine.filter(s => pin(s) && !s.approx && !/（/.test(s.name))
      .map(s => ({ n: s.name, u: s.mx, v: s.my, x: pin(s)[0], y: pin(s)[1] }))
      .concat(OFFICIAL.GEO_CTRL[key].map(c => { const m = proj(c.lat, c.lng); return { n: c.name, u: m[0], v: m[1], x: c.x * k, y: c.y * k }; }));
    const w = buildWarp(ctrl);
    const loo = w.used.map(q => q.loo).sort((a, b) => a - b);
    console.log("official", key, "対応点", w.used.length, "ずれ中央値", loo[loo.length >> 1].toFixed(0) + "m", "最大", loo[loo.length - 1].toFixed(0) + "m",
      "除外:", w.dropped.map(q => q.n + " " + q.loo.toFixed(0) + "m").join(" / ") || "なし");

    mine.forEach(s => {
      // 番号アイコンの位置が分かっていればそこに置く。なければ実座標から換算する
      let q = pin(s) || evalTps(w.tps, s.mx, s.my);
      if (pin(s) && /（/.test(s.name)) q = [q[0] + 26, q[1] + 22];   // 同じ番号の別窓口は少しずらす
      const o = Object.assign({}, s), t = pins[base(s.name)];
      if (t) o.no = t.no;
      o.x = Math.round(q[0]); o.y = Math.round(im.h - q[1]);
      shops.push(o);
    });
    const bx = OFFICIAL.PARK_BOX[key].map(v => v * k);
    maps[key] = {
      name: P.name, lat0: P.lat0, lng0: P.lng0, up: P.up,
      bounds: [[0, 0], [im.h, im.w]],
      fit: [[im.h - bx[3], bx[0]], [im.h - bx[1], bx[2]]],
      poly: OFFICIAL.PARK_POLY[key].map(q => [Math.round(im.h - q[1] * k), Math.round(q[0] * k)]),
      areas: [], spots: [], scale: +w.scale.toFixed(3), h: im.h, warp: w.tps,
      img: "data:image/webp;base64," + fs.readFileSync(path.join(__dirname, "official", im.file)).toString("base64")
    };
  }
  return { maps, shops };
}

const js = v => JSON.stringify(v).replace(/</g, "\\u003c");
const leaflet = path.dirname(require.resolve("leaflet/package.json"));
const template = fs.readFileSync(path.join(root, "src/page.html"), "utf8");
const OUTPUTS = { official: "index.html", plain: "osm.html", story: "story.html" };
for (const theme of Object.keys(OUTPUTS)) {
  const off = theme === "official" ? buildOfficial() : null;
  const maps = off ? off.maps : buildMaps(theme);
  const shops = off ? off.shops : baseShops.map(s => Object.assign({ x: s.mx, y: s.my }, s));
  const html = template
    .replace("__THEME__", theme)
    .replace("/*__LEAFLET_CSS__*/", () => fs.readFileSync(path.join(leaflet, "dist/leaflet.css"), "utf8"))
    .replace("/*__LEAFLET_JS__*/", () => fs.readFileSync(path.join(leaflet, "dist/leaflet.js"), "utf8").replace(/\/\/# sourceMappingURL=.*/, ""))
    .replace("/*__DATA__*/", () => "var MAPS = " + js(maps) + ";\nvar SHOPS = " + js(shops) + ";");
  fs.writeFileSync(path.join(root, OUTPUTS[theme]), html);
  console.log(OUTPUTS[theme], (html.length / 1024).toFixed(0) + "KB", "shops", shops.length, "approx", shops.filter(s => s.approx).length);
}
