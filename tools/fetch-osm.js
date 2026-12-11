// 舞浜一帯の OpenStreetMap データを公式 API から取得し、tools/.cache/osm.json にまとめる
// （プロキシ環境では NODE_USE_ENV_PROXY=1 を付けて実行）
const fs = require("fs"), path = require("path");

const BBOX = { s: 35.6225, w: 139.8720, n: 35.6385, e: 139.8940 }, ROWS = 4, COLS = 4;
const dec = s => s.replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">")
  .replace(/&#(\d+);/g, (m, d) => String.fromCodePoint(+d)).replace(/&amp;/g, "&");
const attr = (s, k) => { const m = s.match(new RegExp("\\b" + k + '="([^"]*)"')); return m ? dec(m[1]) : null; };

(async () => {
  const nodes = {}, tagged = {}, ways = {}, rels = {};
  for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
    const s = BBOX.s + (BBOX.n - BBOX.s) * r / ROWS, n = BBOX.s + (BBOX.n - BBOX.s) * (r + 1) / ROWS;
    const w = BBOX.w + (BBOX.e - BBOX.w) * c / COLS, e = BBOX.w + (BBOX.e - BBOX.w) * (c + 1) / COLS;
    const res = await fetch(`https://api.openstreetmap.org/api/0.6/map?bbox=${w.toFixed(5)},${s.toFixed(5)},${e.toFixed(5)},${n.toFixed(5)}`,
      { headers: { "User-Agent": "park-map-builder/1.0" } });
    if (!res.ok) throw new Error("OSM API " + res.status + " (tile " + r + "," + c + ")");
    const xml = await res.text();
    const re = /<(node|way|relation)\b([^>]*?)(\/>|>([\s\S]*?)<\/\1>)/g;
    let m;
    while ((m = re.exec(xml))) {
      const id = attr(m[2], "id"), body = m[4] || "", tags = {};
      body.replace(/<tag k="([^"]*)" v="([^"]*)"\/>/g, (a, k, v) => { tags[dec(k)] = dec(v); });
      if (m[1] === "node") {
        const lat = +attr(m[2], "lat"), lon = +attr(m[2], "lon");
        nodes[id] = [lat, lon];
        if (Object.keys(tags).length) tagged[id] = { id, lat, lon, tags };
      } else if (m[1] === "way") {
        const nd = [];
        body.replace(/<nd ref="(\d+)"\/>/g, (a, ref) => { nd.push(ref); });
        ways[id] = { id, nd, tags };
      } else {
        const members = [];
        body.replace(/<member type="(\w+)" ref="(\d+)" role="([^"]*)"\/>/g, (a, t, ref, ro) => { members.push({ t, r: ref, ro }); });
        rels[id] = { id, members, tags };
      }
    }
    console.log(`tile ${r * COLS + c + 1}/${ROWS * COLS}`);
  }
  const out = { nodes, tnodes: Object.values(tagged), ways: Object.values(ways), rels: Object.values(rels) };
  fs.mkdirSync(path.join(__dirname, ".cache"), { recursive: true });
  fs.writeFileSync(path.join(__dirname, ".cache/osm.json"), JSON.stringify(out));
  console.log("nodes", Object.keys(nodes).length, "ways", out.ways.length, "relations", out.rels.length);
})().catch(e => { console.error(e.message); process.exit(1); });
