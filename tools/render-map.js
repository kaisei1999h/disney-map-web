// OSM データ → パークごとの SVG 地図（1px = 0.5m、公式マップに近い向き）
// theme: "plain"（平面図）/ "story"（エリア色分け＋ランドマークの絵地図）
const { PARKS, projector } = require("./geo");
const { AREA_STYLE, LANDMARKS } = require("./themes");

const SCALE = 2;      // px / m
const MARGIN = 35;    // パーク外周の余白（m）

// OSM に無いエリア名の補完
const EXTRA_AREAS = { sea: [{ n: "マーメイドラグーン", at: [35.62715, 139.88300] }] };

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
function centroid(pts) {
  return [pts.reduce((a, p) => a + p[0], 0) / pts.length, pts.reduce((a, p) => a + p[1], 0) / pts.length];
}
function inPolygon(pt, poly) {
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i], b = poly[j];
    if ((a[1] > pt[1]) !== (b[1] > pt[1]) && pt[0] < (b[0] - a[0]) * (pt[1] - a[1]) / (b[1] - a[1]) + a[0]) c = !c;
  }
  return c;
}

// パーク内のエリア名と位置（メートル座標）
function parkAreas(key, osm, outline) {
  const proj = projector(key);
  return osm.tnodes.filter(n => n.tags.place === "locality" && n.tags.name).map(n => ({ n: n.tags.name, p: proj(n.lat, n.lon) }))
    .concat((EXTRA_AREAS[key] || []).map(a => ({ n: a.n, p: proj(a.at[0], a.at[1]) })))
    .filter(a => inPolygon(a.p, outline));
}

// 描画に使う図形をパークの座標系に集める
function collect(key, osm) {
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
  const pushArea = (cls, path, size, c, named) => { (areas[cls] = areas[cls] || []).push({ path, size, c, named }); };

  osm.ways.forEach(w => {
    const t = w.tags, pts = w.nd.map(xy);
    if (pts.length < 2 || pts.some(p => !p) || !visible(pts)) return;
    const closed = w.nd[0] === w.nd[w.nd.length - 1] && pts.length > 3;
    const ac = closed ? areaClass(t) : null;
    const isHighwayLoop = t.highway && t.area !== "yes" && ac === "plaza" && !t.man_made;
    if (ac && !isHighwayLoop) { pushArea(ac, d(pts, true), ringArea(pts), centroid(pts), !!t.name); if (ac !== "plaza" || t.area === "yes" || t.man_made) return; }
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
    pushArea(ac, rings.map(ring => d(ring, true)).join(""), Math.max(...rings.map(ringArea)), centroid(rings[0]), !!r.tags.name);
  });

  osm.tnodes.forEach(n => {
    if (n.tags.natural !== "tree") return;
    const p = proj(n.lat, n.lon);
    if (p[0] > x0 && p[0] < x1 && p[1] > y0 && p[1] < y1) trees.push(px(p));
  });

  Object.keys(areas).forEach(k => areas[k].sort((a, b) => b.size - a.size));
  return { key, proj, W, H, px, d, outline, areas, lines, trees, rect: [x0, y0, x1, y1], bounds: [[y0, x0], [y1, x1]] };
}

const fillPath = (list, color, extra) => list && list.length
  ? `<path fill="${color}" fill-rule="evenodd" ${extra || ""} d="${list.map(a => a.path).join("")}"/>` : "";
const strokePath = (list, color, width, extra) => list && list.length
  ? `<path fill="none" stroke="${color}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round" ${extra || ""} d="${list.join("")}"/>` : "";
const dots = (pts, color, width, dx, dy) => pts.length
  ? `<path fill="none" stroke="${color}" stroke-width="${width}" stroke-linecap="round" d="${pts.map(p => "M" + (p[0] + (dx || 0)) + " " + (p[1] + (dy || 0)) + "h0").join("")}"/>` : "";

// ---------- 平面図 ----------
function paintPlain(g) {
  const C = {
    outside: "#e9ece6", ground: "#f7f1e3", plaza: "#fffaf0", parking: "#e3e3df",
    green: "#cfe5b4", forest: "#b3d59b", sand: "#f1e3b9", rock: "#d8ccbb",
    water: "#a8d3ee", building: "#e2cdbb", buildingLine: "#b9a189",
    path: "#ffffff", pathCase: "#dccfb8", road: "#ffffff", roadCase: "#c9c9c4",
    rail: "#8a7f73", coaster: "#b48ac9", tree: "#93c47d", outline: "#8d7b63"
  };
  const { W, H, d, outline, areas: A, lines: L } = g;
  return [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">`,
    `<rect width="${W}" height="${H}" fill="${C.outside}"/>`,
    `<path fill="${C.ground}" d="${d(outline, true)}"/>`,
    fillPath(A.parking, C.parking), fillPath(A.sand, C.sand), fillPath(A.rock, C.rock), fillPath(A.green, C.green), fillPath(A.forest, C.forest),
    fillPath(A.water, C.water), strokePath(L.waterline, C.water, 8),
    strokePath(L.road, C.roadCase, 11), strokePath(L.road, C.road, 8),
    strokePath(L.path, C.pathCase, 7),
    fillPath(A.plaza, C.plaza, `stroke="${C.pathCase}" stroke-width="1"`),
    strokePath(L.path, C.path, 5),
    dots(g.trees, C.tree, 7),
    fillPath(A.building, C.building, `stroke="${C.buildingLine}" stroke-width="1.5"`),
    strokePath(L.rail, C.rail, 3, `stroke-dasharray="10 6"`), strokePath(L.coaster, C.coaster, 2.5),
    // パーク外を薄くする
    `<path fill="${C.outside}" fill-opacity=".72" fill-rule="evenodd" d="M0 0h${W}v${H}h${-W}z${d(outline, true)}"/>`,
    `<path fill="none" stroke="${C.outline}" stroke-width="3" stroke-dasharray="2 7" stroke-linecap="round" d="${d(outline, true)}"/>`,
    `</svg>`
  ].join("");
}

// ---------- 絵地図 ----------
// ランドマークの絵（原点 = 足元中央、上が -y、1 単位 ≒ 0.5m × s）
const INK = "#5b4636";
const ICONS = {
  castle: c => `<g stroke="${INK}" stroke-width="2" stroke-linejoin="round">
<path fill="${c[0]}" d="M-40 0v-48h16v14h12v-30h24v30h12v-14h16v48z"/>
<path fill="${c[1]}" d="M-44 -48l12 -26l12 26zM20 -48l12 -26l12 26zM-17 -64l17 -42l17 42z"/>
<path fill="${c[1]}" d="M-26 -34l5 -14l5 14zM16 -34l5 -14l5 14z"/>
<path fill="${INK}" d="M-7 0v-13a7 7 0 0 1 14 0v13z"/>
<path fill="#f5c542" d="M0 -106v-14l10 4l-10 4"/>
<path fill="#fff8" stroke="none" d="M-3 -52h6v10h-6zM-35 -40h5v8h-5zM30 -40h5v8h-5z"/></g>`,
  mountain: c => `<g stroke="${INK}" stroke-width="2" stroke-linejoin="round">
<path fill="${c[0]}" d="M-58 0l24 -40l10 10l22 -40l18 30l12 -14l30 54z"/>
<path fill="${c[1]}" stroke="none" d="M-2 -66l-12 22l10 -4l6 10l4 -14zM28 -50l-6 12l8 -2l6 8z"/></g>`,
  volcano: c => `<g stroke="${INK}" stroke-width="2" stroke-linejoin="round">
<circle cx="-6" cy="-86" r="9" fill="#fff" stroke="none" opacity=".85"/><circle cx="8" cy="-98" r="12" fill="#fff" stroke="none" opacity=".75"/><circle cx="-4" cy="-114" r="8" fill="#fff" stroke="none" opacity=".6"/>
<path fill="${c[0]}" d="M-62 0l44 -66h36l44 66z"/>
<path fill="${c[1]}" stroke="none" d="M-40 -4l28 -44l8 22l-14 22z"/>
<path fill="#ff7a3c" d="M-18 -66q18 -9 36 0l-6 10q-4 22 -10 6q-4 16 -10 0q-4 -4 -4 -8z"/>
<path fill="#ffd166" stroke="none" d="M-10 -66q10 -4 20 0l-4 6h-12z"/></g>`,
  ship: c => `<g stroke="${INK}" stroke-width="2" stroke-linejoin="round">
<path fill="#fff" d="M-40 -16v-12h78v12z"/>
<path fill="${c[1]}" d="M-26 -28v-22h12v22zM-4 -28v-22h12v22zM18 -28v-22h12v22z"/>
<path fill="${INK}" stroke="none" d="M-26 -50h12v5h-12zM-4 -50h12v5h-12zM18 -50h12v5h-12z"/>
<path fill="${c[0]}" d="M-66 -16h130l-14 16h-104z"/>
<path fill="${c[1]}" stroke="none" d="M-56 -5h106l-4 4h-98z"/></g>`,
  tower: c => `<g stroke="${INK}" stroke-width="2" stroke-linejoin="round">
<path fill="${c[0]}" d="M-26 0v-46h10v-34h32v34h10v46z"/>
<path fill="${c[1]}" d="M-20 -80l20 -30l20 30zM-30 -46l9 -14l9 14zM12 -46l9 -14l9 14z"/>
<path fill="#f5c542" stroke="none" d="M-9 -70h6v9h-6zM3 -70h6v9h-6zM-9 -54h6v9h-6zM3 -54h6v9h-6zM-18 -34h6v9h-6zM12 -34h6v9h-6z"/>
<path fill="${INK}" d="M-6 0v-12a6 6 0 0 1 12 0v12z"/></g>`,
  pyramid: c => `<g stroke="${INK}" stroke-width="2" stroke-linejoin="round">
<path fill="${c[0]}" d="M-50 0v-16h12v-16h12v-16h12v-14h28v14h12v16h12v16h12v16z"/>
<path fill="${c[1]}" stroke="none" d="M-8 0v-60h16v60z"/>
<path fill="${INK}" d="M-6 -62v-12h12v12z"/></g>`
};

// 各エリア代表点のボロノイ領域（外枠の矩形を垂直二等分線で切り取る）
function voronoiCell(p, others, rect) {
  let poly = [[rect[0], rect[1]], [rect[2], rect[1]], [rect[2], rect[3]], [rect[0], rect[3]]];
  others.forEach(q => {
    const mx = (p[0] + q[0]) / 2, my = (p[1] + q[1]) / 2, nx = q[0] - p[0], ny = q[1] - p[1];
    const side = pt => (pt[0] - mx) * nx + (pt[1] - my) * ny;
    const out = [];
    for (let i = 0; i < poly.length; i++) {
      const a = poly[i], b = poly[(i + 1) % poly.length], sa = side(a), sb = side(b);
      if (sa <= 0) out.push(a);
      if ((sa < 0 && sb > 0) || (sa > 0 && sb < 0)) { const t = sa / (sa - sb); out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); }
    }
    poly = out;
  });
  return poly;
}

function paintStory(g, osm) {
  const C = {
    paper: "#f3e9d0", ground: "#fbf0d2", parking: "#e9e2cf",
    green: "#bfe08f", forest: "#7fc06c", sand: "#f4e0a0", rock: "#cdaa86",
    water: "#56b9dd", waterLine: "#2f8fb8", path: "#fff7df", pathCase: "#dfc08a",
    road: "#fffaf0", roadCase: "#d8cdb6", building: "#e6d2ba", ink: INK,
    rail: "#6b4a2f", coaster: "#d6453d", treeDark: "#3f9a4a", treeLight: "#86d36f", gold: "#c9972b"
  };
  const { W, H, d, px, outline, areas: A, lines: L, key } = g;
  const outlinePath = d(outline, true);
  const lands = parkAreas(key, osm, outline).filter(a => AREA_STYLE[a.n]);

  // エリアごとの地面の色
  const tints = lands.map(a => {
    const cell = voronoiCell(a.p, lands.filter(b => b !== a).map(b => b.p), g.rect);
    return cell.length > 2 ? `<path fill="${AREA_STYLE[a.n].ground}" d="${d(cell.concat([cell[0]]), true)}"/>` : "";
  }).join("");

  // 建物はパーク内なら最寄りエリアの屋根色。名前のない巨大な建物（バックヤード）は控えめな色のまま
  const roofs = {};
  (A.building || []).forEach(b => {
    let color = C.building;
    if (inPolygon(b.c, outline) && (b.named || b.size < 9000)) {
      let best = null, bd = Infinity;
      lands.forEach(a => { const dd = Math.hypot(a.p[0] - b.c[0], a.p[1] - b.c[1]); if (dd < bd) { bd = dd; best = a; } });
      if (best) color = AREA_STYLE[best.n].roof;
    }
    (roofs[color] = roofs[color] || []).push(b);
  });
  const allBuildings = (A.building || []).map(b => b.path).join("");

  const landmarks = (LANDMARKS[key] || []).map(m => {
    const q = px(g.proj(m.at[0], m.at[1]));
    return `<g transform="translate(${q[0]} ${q[1] + Math.round(30 * m.s)}) scale(${m.s})">${ICONS[m.icon](m.c)}</g>`;
  }).join("");

  // 方位記号：外枠の四隅のうち、パークの輪郭から最も離れた隅に置く
  const o = outline.map(px);
  const corner = [[70, 70], [W - 70, 70], [70, H - 70], [W - 70, H - 70]]
    .map(c => ({ c, dist: Math.min(...o.map(p => Math.hypot(p[0] - c[0], p[1] - c[1]))) }))
    .sort((a, b) => b.dist - a.dist)[0].c;
  const compass = `<g transform="translate(${corner[0]} ${corner[1]})"><circle r="44" fill="#fffaf0" stroke="${C.gold}" stroke-width="4"/>` +
    `<g transform="rotate(${-PARKS[key].up})"><path fill="#d6453d" d="M0 -36l9 36h-18z"/><path fill="${INK}" d="M0 36l9 -36h-18z"/>` +
    `<text y="-46" text-anchor="middle" font-family="sans-serif" font-size="20" font-weight="700" fill="${INK}">N</text></g></g>`;

  return [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">`,
    `<defs><clipPath id="park"><path d="${outlinePath}"/></clipPath>`,
    `<filter id="soft" x="-10%" y="-10%" width="120%" height="120%"><feGaussianBlur stdDeviation="28"/></filter>`,
    `<pattern id="wave" width="36" height="18" patternUnits="userSpaceOnUse"><path d="M0 9q9 -8 18 0t18 0" fill="none" stroke="#fff" stroke-opacity=".38" stroke-width="2" stroke-linecap="round"/></pattern></defs>`,
    `<rect width="${W}" height="${H}" fill="${C.paper}"/>`,
    `<path fill="${C.ground}" d="${outlinePath}"/>`,
    `<g clip-path="url(#park)"><g filter="url(#soft)" opacity=".9">${tints}</g></g>`,
    fillPath(A.parking, C.parking), fillPath(A.sand, C.sand), fillPath(A.rock, C.rock), fillPath(A.green, C.green), fillPath(A.forest, C.forest),
    fillPath(A.water, C.water, `stroke="${C.waterLine}" stroke-width="2.5"`), fillPath(A.water, "url(#wave)"),
    strokePath(L.waterline, C.water, 8),
    strokePath(L.road, C.roadCase, 11), strokePath(L.road, C.road, 8),
    strokePath(L.path, C.pathCase, 8),
    fillPath(A.plaza, C.path, `stroke="${C.pathCase}" stroke-width="1.5"`),
    strokePath(L.path, C.path, 5.5),
    dots(g.trees, C.treeDark, 10), dots(g.trees, C.treeLight, 5, -2, -2),
    allBuildings ? `<path fill="#5a3c1e" fill-opacity=".3" fill-rule="evenodd" transform="translate(4 5)" d="${allBuildings}"/>` : "",
    Object.keys(roofs).map(color => fillPath(roofs[color], color, `stroke="${C.ink}" stroke-opacity=".75" stroke-width="1.6" stroke-linejoin="round"`)).join(""),
    strokePath(L.rail, C.rail, 5), strokePath(L.rail, "#f3e9d0", 2.5, `stroke-dasharray="3 9"`),
    strokePath(L.coaster, C.coaster, 3),
    landmarks,
    // パーク外は紙の色で薄くする
    `<path fill="${C.paper}" fill-opacity=".8" fill-rule="evenodd" d="M0 0h${W}v${H}h${-W}z${outlinePath}"/>`,
    `<path fill="none" stroke="${C.gold}" stroke-width="7" stroke-linejoin="round" d="${outlinePath}"/>`,
    `<path fill="none" stroke="#fff8e1" stroke-width="2" stroke-dasharray="1 9" stroke-linecap="round" d="${outlinePath}"/>`,
    compass,
    `</svg>`
  ].join("");
}

function renderPark(key, osm, theme) {
  const g = collect(key, osm);
  return {
    svg: theme === "story" ? paintStory(g, osm) : paintPlain(g),
    bounds: g.bounds, outline: g.outline, inside: p => inPolygon(p, g.outline),
    areas: parkAreas(key, osm, g.outline)
  };
}

module.exports = { renderPark };
