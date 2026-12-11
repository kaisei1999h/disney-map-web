// src/page.html + OSM データ + 店舗データ → index.html（平面図）と story.html（絵地図）。どちらも単一ファイル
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

const seen = {};
const shops = SHOPS.map(s => {
  const ll = s.osm ? osmLatLng(s.osm) : s.at;
  const p = projector(s.park)(ll[0], ll[1]);
  // 同じ建物の別カウンターはピンが重ならないよう少しずらす
  const k = s.park + ":" + (s.osm || s.at.join(","));
  const dup = seen[k] = (seen[k] || 0) + 1;
  const out = { park: s.park, area: s.area, name: s.name, mo: s.mo, lat: +ll[0].toFixed(6), lng: +ll[1].toFixed(6),
    x: r1(p[0] + (dup - 1) * 14), y: r1(p[1]) };
  if (!s.osm) out.approx = true;
  ["moOnly", "alc", "xmas", "closed", "note"].forEach(f => { if (s[f]) out[f] = s[f]; });
  return out;
});

const js = v => JSON.stringify(v).replace(/</g, "\\u003c");
const leaflet = path.dirname(require.resolve("leaflet/package.json"));
const template = fs.readFileSync(path.join(root, "src/page.html"), "utf8");
const OUTPUTS = { plain: "index.html", story: "story.html" };
for (const theme of Object.keys(OUTPUTS)) {
  const maps = buildMaps(theme);
  const html = template
    .replace("__THEME__", theme)
    .replace("/*__LEAFLET_CSS__*/", () => fs.readFileSync(path.join(leaflet, "dist/leaflet.css"), "utf8"))
    .replace("/*__LEAFLET_JS__*/", () => fs.readFileSync(path.join(leaflet, "dist/leaflet.js"), "utf8").replace(/\/\/# sourceMappingURL=.*/, ""))
    .replace("/*__DATA__*/", () => "var MAPS = " + js(maps) + ";\nvar SHOPS = " + js(shops) + ";");
  fs.writeFileSync(path.join(root, OUTPUTS[theme]), html);
  console.log(OUTPUTS[theme], (html.length / 1024).toFixed(0) + "KB", "shops", shops.length, "approx", shops.filter(s => s.approx).length);
}
