// OSM データ → パークごとの SVG 地図（1px = 0.5m、公式マップと同じ向き）
const { PARKS, projector } = require("./geo");

const SCALE = 2;      // px / m
const MARGIN = 35;    // パーク外周の余白（m）

const COLORS = {
  outside: "#e9ece6", ground: "#f7f1e3", plaza: "#fffaf0", parking: "#e3e3df",
  green: "#cfe5b4", forest: "#b3d59b", sand: "#f1e3b9", rock: "#d8ccbb",
  water: "#a8d3ee", building: "#e2cdbb", buildingLine: "#b9a189",
  path: "#ffffff", pathCase: "#dccfb8", road: "#ffffff", roadCase: "#c9c9c4",
  rail: "#8a7f73", coaster: "#b48ac9", tree: "#93c47d", outline: "#8d7b63"
};

function areaClass(t) {
  if (t.building && t.building !== "no") return "building";
  if (t.natural === "water" || t.leisure === "swimming_pool" || t.waterway === "riverbank" || t.waterway === "dock" || t.amenity === "fountain") return "water";
  if (t.landuse === "forest" || t.natural === "wood" || t.natural === "scrub") return "forest";
  if (/^(garden|park|pitch|golf_course)$/.test(t.leisure || "") || /^(grass|flowerbed|farmland|meadow)$/.test(t.landuse || "") || t.natural === "grassland") return "green";
  if (t.natural === "sand" || t.natural === "beach") return "sand";
  if (t.natural === "bare_rock" || t.natural === "scree") return "rock";
  if (t.amenity === "parking") return "parking";
  if (/^(pedestrian|footway|service|platform)$/.test(t.highway || "") || t.man_made === "bridge" || t.man_made === "pier" || t.railway === "platform") return "plaza";
  return null;
}
function lineClass(t) {
  if (t.tunnel === "yes" || t.indoor === "yes" || t.highway === "corridor") return null;
  if (t.roller_coaster === "track" || t.attraction === "roller_coaster") return "coaster";
  if (/^(narrow_gauge|monorail|rail|light_rail)$/.test(t.railway || "")) return "rail";
  if (/^(footway|pedestrian|path|steps|platform)$/.test(t.highway || "")) return "path";
  if (t.highway && !/^(elevator|bus_stop|crossing|street_lamp|proposed|construction)$/.test(t.highway)) return "road";
  if (t.waterway === "river" || t.waterway === "stream" || t.waterway === "canal") return "waterline";
  return null;
}

// 関係（multipolygon）のメンバーウェイをつないで閉じたリングにする
function stitch(ways) {
  const segs = ways.map(w => w.slice()), rings = [];
  while (segs.length) {
    let cur = segs.pop();
    for (let guard = 0; guard < 10000 && cur[0] !== cur[cur.length - 1]; guard++) {
      const end = cur[cur.length - 1];
      const i = segs.findIndex(s => s[0] === end || s[s.length - 1] === end);
      if (i < 0) break;
      let s = segs.splice(i, 1)[0];
      if (s[0] !== end) s = s.slice().reverse();
      cur = cur.concat(s.slice(1));
    }
    if (cur[0] === cur[cur.length - 1] && cur.length > 3) rings.push(cur);
  }
  return rings;
}

function ringArea(pts) {
  let a = 0;
  for (let i = 0; i < pts.length - 1; i++) a += pts[i][0] * pts[i + 1][1] - pts[i + 1][0] * pts[i][1];
  return Math.abs(a / 2);
}
function inPolygon(pt, poly) {
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i], b = poly[j];
    if ((a[1] > pt[1]) !== (b[1] > pt[1]) && pt[0] < (b[0] - a[0]) * (pt[1] - a[1]) / (b[1] - a[1]) + a[0]) c = !c;
  }
  return c;
}

function renderPark(key, osm) {
  const proj = projector(key), nodes = osm.nodes;
  const xy = id => { const n = nodes[id]; return n ? proj(n[0], n[1]) : null; };
  const wayById = {};
  osm.ways.forEach(w => { wayById[w.id] = w; });

  const parkWay = osm.ways.find(w => w.tags.tourism === "theme_park" && PARKS[key].osm.test(w.tags.name || ""));
  const outline = parkWay.nd.map(xy);
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  outline.forEach(p => { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); });
  x0 = Math.floor(x0 - MARGIN); x1 = Math.ceil(x1 + MARGIN); y0 = Math.floor(y0 - MARGIN); y1 = Math.ceil(y1 + MARGIN);
  const W = (x1 - x0) * SCALE, H = (y1 - y0) * SCALE;
  const px = p => [Math.round((p[0] - x0) * SCALE), Math.round((y1 - p[1]) * SCALE)];
  const visible = pts => pts.some(p => p[0] > x0 - 20 && p[0] < x1 + 20 && p[1] > y0 - 20 && p[1] < y1 + 20);

  // 座標列 → 相対座標の SVG パス
  function d(pts, close) {
    const q = pts.map(px);
    let s = "M" + q[0][0] + " " + q[0][1], last = q[0];
    for (let i = 1; i < q.length - (close ? 1 : 0); i++) {
      const dx = q[i][0] - last[0], dy = q[i][1] - last[1];
      if (!dx && !dy) continue;
      s += "l" + dx + " " + dy; last = q[i];
    }
    return s + (close ? "z" : "");
  }

  const areas = {}, lines = {}, trees = [];
  const pushArea = (cls, path, size) => { (areas[cls] = areas[cls] || []).push({ path, size }); };

  osm.ways.forEach(w => {
    const t = w.tags, pts = w.nd.map(xy);
    if (pts.length < 2 || pts.some(p => !p) || !visible(pts)) return;
    const closed = w.nd[0] === w.nd[w.nd.length - 1] && pts.length > 3;
    const ac = closed ? areaClass(t) : null;
    const isHighwayLoop = t.highway && t.area !== "yes" && ac === "plaza" && !t.man_made;
    if (ac && !isHighwayLoop) { pushArea(ac, d(pts, true), ringArea(pts)); if (ac !== "plaza" || t.area === "yes" || t.man_made) return; }
    const lc = lineClass(t);
    if (lc) (lines[lc] = lines[lc] || []).push(d(pts, false));
  });

  osm.rels.forEach(r => {
    if (r.tags.type !== "multipolygon") return;
    const ac = areaClass(r.tags);
    if (!ac) return;
    const members = r.members.filter(m => m.t === "way");
    if (members.some(m => !wayById[m.r])) return;           // 取得範囲外にはみ出す巨大な関係は描かない
    const rings = stitch(members.map(m => wayById[m.r].nd)).map(ring => ring.map(xy));
    if (!rings.length || rings.some(ring => ring.some(p => !p)) || !rings.some(visible)) return;
    pushArea(ac, rings.map(ring => d(ring, true)).join(""), Math.max(...rings.map(ringArea)));
  });

  osm.tnodes.forEach(n => {
    if (n.tags.natural !== "tree") return;
    const p = proj(n.lat, n.lon);
    if (p[0] > x0 && p[0] < x1 && p[1] > y0 && p[1] < y1) trees.push(px(p));
  });

  const C = COLORS;
  const fill = (cls, color, extra) => {
    const list = (areas[cls] || []).sort((a, b) => b.size - a.size);
    return list.length ? `<path fill="${color}" fill-rule="evenodd" ${extra || ""} d="${list.map(a => a.path).join("")}"/>` : "";
  };
  const stroke = (cls, color, width, extra) => lines[cls]
    ? `<path fill="none" stroke="${color}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round" ${extra || ""} d="${lines[cls].join("")}"/>` : "";

  const svg = [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">`,
    `<rect width="${W}" height="${H}" fill="${C.outside}"/>`,
    `<path fill="${C.ground}" d="${d(outline, true)}"/>`,
    fill("parking", C.parking), fill("sand", C.sand), fill("rock", C.rock), fill("green", C.green), fill("forest", C.forest),
    fill("water", C.water), stroke("waterline", C.water, 8),
    stroke("road", C.roadCase, 11), stroke("road", C.road, 8),
    stroke("path", C.pathCase, 7), 
    fill("plaza", C.plaza, `stroke="${C.pathCase}" stroke-width="1"`),
    stroke("path", C.path, 5),
    trees.length ? `<path fill="none" stroke="${C.tree}" stroke-width="7" stroke-linecap="round" d="${trees.map(p => "M" + p[0] + " " + p[1] + "h0").join("")}"/>` : "",
    fill("building", C.building, `stroke="${C.buildingLine}" stroke-width="1.5"`),
    stroke("rail", C.rail, 3, `stroke-dasharray="10 6"`), stroke("coaster", C.coaster, 2.5),
    // パーク外を薄くする
    `<path fill="${C.outside}" fill-opacity=".72" fill-rule="evenodd" d="M0 0h${W}v${H}h${-W}z${d(outline, true)}"/>`,
    `<path fill="none" stroke="${C.outline}" stroke-width="3" stroke-dasharray="2 7" stroke-linecap="round" d="${d(outline, true)}"/>`,
    `</svg>`
  ].join("");

  return { svg, bounds: [[y0, x0], [y1, x1]], outline, inside: p => inPolygon(p, outline) };
}

module.exports = { renderPark };

if (require.main === module) {
  const fs = require("fs"), path = require("path");
  const osm = JSON.parse(fs.readFileSync(path.join(__dirname, ".cache/osm.json"), "utf8"));
  for (const key of Object.keys(PARKS)) {
    const r = renderPark(key, osm);
    fs.writeFileSync(path.join(__dirname, ".cache", key + ".svg"), r.svg);
    console.log(key, (r.svg.length / 1024).toFixed(0) + "KB", JSON.stringify(r.bounds));
  }
}
