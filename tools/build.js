// src/page.html + OSM データ + 店舗データ → index.html（平面図）・story.html（絵地図）・official.html（公式イラストマップ）。いずれも単一ファイル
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
  ["moOnly", "alc", "xmas", "closed", "note"].forEach(f => { if (s[f]) out[f] = s[f]; });
  return out;
});

// ---------- 公式イラストマップ版 ----------
const OFFICIAL = require("./official/data");
const { buildWarp, evalTps } = require("./official/warp");
const PIN_TRUST_M = 60;      // イラストから読んだ位置と実座標からの換算がこれ以内なら、読んだ位置を使う

function buildOfficial() {
  const maps = {}, shops = [];
  for (const key of Object.keys(PARKS)) {
    const P = PARKS[key], proj = projector(key), im = OFFICIAL.IMAGES[key], pos = OFFICIAL.PIN_POS[key];
    const mine = baseShops.filter(s => s.park === key);
    // 対応点：実位置が OSM にある店舗のうちイラスト上の位置が読まれているもの＋目印
    const ctrl = mine.filter(s => pos[s.name] && !s.approx && !/（/.test(s.name))
      .map(s => ({ n: s.name, u: s.mx, v: s.my, x: im.w * pos[s.name][0] / 100, y: im.h * pos[s.name][1] / 100 }))
      .concat(OFFICIAL.GEO_CTRL[key].map(c => { const m = proj(c.lat, c.lng); return { n: c.name, u: m[0], v: m[1], x: im.w * c.x / 100, y: im.h * c.y / 100 }; }));
    const w = buildWarp(ctrl);
    const loo = w.used.map(q => q.loo).sort((a, b) => a - b);
    console.log("official", key, "対応点", w.used.length, "ずれ中央値", loo[loo.length >> 1].toFixed(0) + "m", "最大", loo[loo.length - 1].toFixed(0) + "m",
      "除外:", w.dropped.map(q => q.n + " " + q.loo.toFixed(0) + "m").join(" / ") || "なし");

    const pts = [];
    mine.forEach(s => {
      let q = evalTps(w.tps, s.mx, s.my);
      const t = pos[s.name];
      if (t) {
        const r = [im.w * t[0] / 100, im.h * t[1] / 100];
        if (Math.hypot(r[0] - q[0], r[1] - q[1]) / w.scale <= PIN_TRUST_M) q = r;
        else console.log("  読み取り位置を不採用:", s.name, "（換算との差 " + (Math.hypot(r[0] - q[0], r[1] - q[1]) / w.scale).toFixed(0) + "m）");
      }
      const o = Object.assign({}, s);
      // 画像の外に出る店舗は端に寄せて、その旨を表示する
      const cx = Math.min(im.w - 40, Math.max(40, q[0])), cy = Math.min(im.h - 40, Math.max(40, q[1]));
      if (cx !== q[0] || cy !== q[1]) o.edge = true;
      o.x = Math.round(cx); o.y = Math.round(im.h - cy);
      pts.push([o.x, o.y]);
      shops.push(o);
    });
    w.used.forEach(q => pts.push([q.x, im.h - q.y]));
    const pad = 260, xs = pts.map(p => p[0]), ys = pts.map(p => p[1]);
    maps[key] = {
      name: P.name, lat0: P.lat0, lng0: P.lng0, up: P.up,
      bounds: [[0, 0], [im.h, im.w]],
      fit: [[Math.max(0, Math.min(...ys) - pad), Math.max(0, Math.min(...xs) - pad)], [Math.min(im.h, Math.max(...ys) + pad), Math.min(im.w, Math.max(...xs) + pad)]],
      areas: [], spots: [], scale: +w.scale.toFixed(3), h: im.h, warp: w.tps,
      img: "data:image/webp;base64," + fs.readFileSync(path.join(__dirname, "official", im.file)).toString("base64")
    };
  }
  return { maps, shops };
}

const js = v => JSON.stringify(v).replace(/</g, "\\u003c");
const leaflet = path.dirname(require.resolve("leaflet/package.json"));
const template = fs.readFileSync(path.join(root, "src/page.html"), "utf8");
const OUTPUTS = { plain: "index.html", story: "story.html", official: "official.html" };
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
