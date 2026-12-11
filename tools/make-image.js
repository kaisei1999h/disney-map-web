// お酒マップの画像（パークごとに1枚）を作る → download/osake-map-land.jpg / osake-map-sea.jpg
// ビルド済みの index.html（公式マップ版）から地図と店舗データを取り出し、ヘッドレスブラウザで1枚の画像に描く。
// 行きたいお店リストは入れず、アルコール提供店だけを載せる。
// 使い方: node tools/build.js のあとに node tools/make-image.js（Playwright と Chromium が必要）
const fs = require("fs"), path = require("path");
const { chromium } = require("playwright");

const root = path.join(__dirname, "..");
const html = fs.readFileSync(path.join(root, "index.html"), "utf8");
const MAPS = JSON.parse(html.match(/var MAPS = (\{.*\});\n/)[1]);
const SHOPS = JSON.parse(html.match(/var SHOPS = (\[.*\]);\n/)[1]);
const VISIT = "2026-12-13", W = 1500;                 // W: 画像の横幅（CSS px。実際の画像はこの2倍）
const esc = t => String(t).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const md = d => { const p = d.split("-"); return Number(p[1]) + "/" + Number(p[2]); };

function page(key) {
  const M = MAPS[key], H = M.h;
  const shops = SHOPS.filter(s => s.park === key && !s.extra).map(s => Object.assign({}, s, {
    closedNow: !!(s.closed && s.closed.from <= VISIT && VISIT <= s.closed.to) }));
  // poly・店舗は [y(下から), x]。画像の上からの px に直す
  const poly = M.poly.map(p => [p[1], H - p[0]]);
  const xs = poly.map(p => p[0]), ys = poly.map(p => p[1]), pad = 24;
  const x0 = Math.min(...xs) - pad, y0 = Math.min(...ys) - pad, cw = Math.max(...xs) - Math.min(...xs) + pad * 2, ch = Math.max(...ys) - Math.min(...ys) + pad * 2;
  const k = W / cw, mapH = Math.round(ch * k), imgW = M.bounds[1][1];
  const cls = s => s.closedNow ? "closed" : s.mo ? "ok" : "ng";
  // 同じ番号（同じ店の別窓口）のピンは1つにまとめる
  const seen = {}, pins = [];
  shops.forEach(s => { if (seen[s.no]) return; seen[s.no] = 1;
    pins.push(`<div class="pin ${cls(s)}" style="left:${((s.x - x0) * k).toFixed(1)}px;top:${((H - s.y - y0) * k).toFixed(1)}px">🍺<span>${s.no}</span></div>`); });
  const areas = [];
  shops.forEach(s => { let a = areas.find(a => a.n === s.area); if (!a) areas.push(a = { n: s.area, l: [] }); a.l.push(s); });
  const list = areas.map(a => `<section><h2>${esc(a.n)}</h2>` + a.l.map(s => {
    const memo = [];
    if (s.moOnly) memo.push("モバイルオーダー専用");
    if (s.alc) memo.push("🍺 " + s.alc);
    if (s.xmas) memo.push("🎄 " + s.xmas);
    if (s.note) memo.push(s.note);
    if (s.closed) memo.push("休止 " + md(s.closed.from) + "〜" + md(s.closed.to));
    return `<div class="row"><span class="no ${cls(s)}">${s.no}</span><div><b>🍺 ${esc(s.name)}</b>` +
      `<span class="tag ${cls(s)}">${s.closedNow ? "来園日は休止中" : "モバイルオーダー " + (s.mo ? "○" : "×")}</span>` +
      (memo.length ? `<div class="memo">${esc(memo.join("　"))}</div>` : "") + `</div></div>`;
  }).join("") + `</section>`).join("");
  const hole = poly.map(p => ((p[0] - x0) * k).toFixed(1) + "," + ((p[1] - y0) * k).toFixed(1)).join(" L");
  return `<!DOCTYPE html><html lang="ja"><meta charset="utf-8"><style>
  * { box-sizing: border-box; } html, body { margin: 0; background: #fff; color: #1d1f23;
    font-family: "Hiragino Sans", "Noto Sans CJK JP", "Noto Sans JP", "Yu Gothic UI", sans-serif; }
  #sheet { width: ${W}px; padding: 28px 32px 24px; }
  h1 { font-size: 34px; margin: 0; } h1 small { font-size: 18px; font-weight: normal; color: #5f6670; margin-left: 12px; }
  .key { font-size: 16px; color: #5f6670; margin: 8px 0 14px; display: flex; gap: 22px; align-items: center; }
  .key i { display: inline-block; width: 18px; height: 18px; border-radius: 50%; background: #fff; border: 4px solid; vertical-align: -3px; margin-right: 6px; }
  #map { position: relative; width: ${W - 64}px; height: ${Math.round(mapH * (W - 64) / W)}px; overflow: hidden; border: 1px solid #dde1e6; border-radius: 14px; }
  #in { position: absolute; left: 0; top: 0; width: ${W}px; height: ${mapH}px; transform-origin: 0 0; transform: scale(${((W - 64) / W).toFixed(5)}); }
  #in img { position: absolute; left: ${(-x0 * k).toFixed(1)}px; top: ${(-y0 * k).toFixed(1)}px; width: ${(imgW * k).toFixed(1)}px; }
  #in svg { position: absolute; left: 0; top: 0; }
  .pin { position: absolute; width: 32px; height: 32px; margin: -16px 0 0 -16px; border-radius: 50%; background: #fff; border: 3.5px solid #15803d;
    font-size: 17px; line-height: 25px; text-align: center; box-shadow: 0 0 0 2px #fff, 0 1px 6px rgba(0,0,0,.7); }
  .pin span { position: absolute; left: 19px; top: -11px; min-width: 20px; height: 17px; padding: 0 4px; border-radius: 9px; background: #15803d; color: #fff;
    font-size: 11.5px; font-weight: 800; line-height: 17px; box-shadow: 0 0 0 1.5px #fff; }
  .pin.ng { border-color: #6b7280; } .pin.ng span { background: #6b7280; } .pin.closed { border-color: #b91c1c; } .pin.closed span { background: #b91c1c; }
  #list { columns: 3; column-gap: 26px; margin-top: 18px; }
  section { break-inside: avoid; margin-bottom: 14px; }
  h2 { font-size: 17px; margin: 0 0 6px; padding: 3px 10px; background: #1d1f23; color: #fff; border-radius: 6px; }
  .row { display: flex; gap: 8px; padding: 5px 0; border-bottom: 1px solid #eceef1; font-size: 15px; line-height: 1.4; break-inside: avoid; }
  .no { flex: none; width: 34px; height: 24px; border-radius: 12px; border: 2.5px solid #15803d; font-size: 13px; font-weight: 800; text-align: center; line-height: 19px; }
  .no.ng { border-color: #6b7280; } .no.closed { border-color: #b91c1c; color: #b91c1c; }
  .tag { display: inline-block; font-size: 12px; font-weight: 700; border-radius: 6px; padding: 0 6px; margin-left: 6px; background: #dcfce7; color: #15803d; white-space: nowrap; }
  .tag.ng { background: #eceef1; color: #6b7280; font-weight: 400; } .tag.closed { background: #fee2e2; color: #b91c1c; }
  .memo { font-size: 12.5px; color: #5f6670; }
  footer { font-size: 12px; color: #5f6670; margin-top: 10px; line-height: 1.6; }
  </style><div id="sheet">
  <h1>🍺 ${esc(M.name)}　お酒が飲めるレストラン<small>来園日 2026/12/13（日）・全${shops.length}件</small></h1>
  <div class="key"><span><i style="border-color:#15803d"></i>モバイルオーダー ○</span><span><i style="border-color:#6b7280"></i>モバイルオーダー ×</span><span><i style="border-color:#b91c1c"></i>来園日は休止中</span><span>🍺 = お酒が飲めるお店（横の数字は公式マップの店舗番号）</span></div>
  <div id="map"><div id="in"><img src="${M.img}"><svg width="${W}" height="${mapH}"><path fill="#fff" fill-rule="evenodd" d="M0,0 H${W} V${mapH} H0 Z M${hole} Z"/></svg>${pins.join("")}</div></div>
  <div id="list">${list}</div>
  <footer>「モバイルオーダー○」は対象店舗かどうかを示します。受付中かどうか・時間枠の空き・営業時間は当日に公式アプリで確認してください。掲載は全店アルコール提供店舗（公式レストラン一覧 2026-11-16 時点、モバイルオーダー対象は 2026-12-05 に照合）。<br>地図画像出典：東京ディズニーリゾート公式サイト配布のパークマップ（個人利用）。</footer>
  </div></html>`;
}

(async () => {
  const out = path.join(root, "download");
  fs.mkdirSync(out, { recursive: true });
  const b = await chromium.launch();
  for (const key of Object.keys(MAPS)) {
    const p = await b.newPage({ viewport: { width: W, height: 1000 }, deviceScaleFactor: 2 });
    await p.setContent(page(key), { waitUntil: "load" });
    await p.waitForFunction(() => { const i = document.querySelector("img"); return i.complete && i.naturalWidth > 0; });
    const file = path.join(out, "osake-map-" + key + ".jpg");
    await (await p.$("#sheet")).screenshot({ path: file, type: "jpeg", quality: 86 });
    console.log(path.relative(root, file), (fs.statSync(file).size / 1024).toFixed(0) + "KB");
    await p.close();
  }
  await b.close();
})();
