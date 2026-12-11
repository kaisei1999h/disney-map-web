// 実座標（パーク平面のメートル）→ 公式イラスト上のピクセル位置 への変換を作る。
// イラストはデフォルメされているので、目印の対応点から「アフィン＋薄板スプライン（平滑化あり）」を当てはめる。
// 対応点のうち他と大きく食い違うもの（読み取り違いの疑い）は外す。
function solve(A, b) {           // ガウスの消去法（b は列ごとの右辺の配列）
  const n = A.length, M = A.map((r, i) => r.concat(b.map(col => col[i])));
  for (let i = 0; i < n; i++) {
    let p = i;
    for (let k = i + 1; k < n; k++) if (Math.abs(M[k][i]) > Math.abs(M[p][i])) p = k;
    [M[i], M[p]] = [M[p], M[i]];
    for (let k = 0; k < n; k++) {
      if (k === i) continue;
      const f = M[k][i] / M[i][i];
      if (f) for (let j = i; j < n + b.length; j++) M[k][j] -= f * M[i][j];
    }
  }
  return b.map((_, c) => M.map((r, i) => r[n + c] / r[i]));
}
const U = r => r < 1e-9 ? 0 : r * r * Math.log(r);

// pts: [{u, v, x, y}]、lambda: 平滑化の強さ（大きいほどアフィンに近づく）
function fitTps(pts, lambda) {
  const n = pts.length, A = [];
  for (let i = 0; i < n; i++) {
    const row = pts.map((q, j) => U(Math.hypot(pts[i].u - q.u, pts[i].v - q.v)) + (i === j ? lambda : 0));
    A.push(row.concat([1, pts[i].u, pts[i].v]));
  }
  [q => 1, q => q.u, q => q.v].forEach(f => A.push(pts.map(f).concat([0, 0, 0])));
  const [sx, sy] = solve(A, [pts.map(q => q.x).concat([0, 0, 0]), pts.map(q => q.y).concat([0, 0, 0])]);
  const r2 = v => Math.round(v * 1e6) / 1e6;
  return { c: pts.map(q => [Math.round(q.u * 10) / 10, Math.round(q.v * 10) / 10]), wx: sx.map(r2), wy: sy.map(r2) };
}
// ページ側にも同じ式を置く（src/page.html の warp）
function evalTps(t, u, v) {
  const n = t.c.length;
  let x = t.wx[n] + t.wx[n + 1] * u + t.wx[n + 2] * v, y = t.wy[n] + t.wy[n + 1] * u + t.wy[n + 2] * v;
  for (let i = 0; i < n; i++) { const k = U(Math.hypot(u - t.c[i][0], v - t.c[i][1])); x += t.wx[i] * k; y += t.wy[i] * k; }
  return [x, y];
}

const LAMBDA = 3e5, OUTLIER_M = 60;

function buildWarp(pts) {
  // 1) 外れ値の除去：1点抜きで当てはめ直し、その点の予測とのずれが大きいものを最悪の1点ずつ外す
  let use = pts.slice(), dropped = [], scale = 1;
  for (;;) {
    const aff = fitTps(use, 1e12);
    scale = Math.hypot(aff.wx[use.length + 1], aff.wy[use.length + 1]);      // px / m
    let worst = null;
    use.forEach(q => {
      const r = evalTps(fitTps(use.filter(z => z !== q), LAMBDA), q.u, q.v);
      q.loo = Math.hypot(r[0] - q.x, r[1] - q.y) / scale;
      if (!worst || q.loo > worst.loo) worst = q;
    });
    if (!worst || worst.loo <= OUTLIER_M || use.length <= 6) break;
    dropped.push(worst);
    use = use.filter(z => z !== worst);
  }
  return { tps: fitTps(use, LAMBDA), scale, used: use, dropped };
}

module.exports = { buildWarp, evalTps };
