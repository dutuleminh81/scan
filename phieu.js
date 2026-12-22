/* ĐỌC PHIẾU TRẢ LỜI TRẮC NGHIỆM theo mẫu của Bộ GD&ĐT cho kỳ thi tốt nghiệp THPT từ 2025
   (Công văn 1239/BGDĐT-QLCL): số báo danh 6 cột, mã đề 3 cột, Phần I 40 câu, Phần II 8 câu, Phần III 6 câu.
   Chỉ tính toán trên mảng số, không dùng giao diện hay thư viện ngoài, nên chạy được trong luồng phụ và trong node. */
const phieuCore = () => {
/* ---------- Mẫu phiếu, tọa độ trên khung chuẩn 1600 x 2260 ----------
   Tọa độ vạch và ô tô lấy từ dự án omr-thpt-2025-pure-cv (github.com/tinphuc99), giấy phép MIT, Copyright (c) 2026 tinphuc99. */
const W0 = 1600, H0 = 2260, X1 = 80, X2 = 1520, Y1 = 120, Y2 = 2140;
const RIGHT = [120, 292.9, 335.4, 377.8, 420.2, 462.7, 505.1, 547.6, 590, 632.4, 674.9, 800.3, 842.7, 879.2, 915.6, 953.3, 988.8, 1025.5, 1061.3, 1099.3, 1134.8, 1170.9, 1327, 1364.1, 1400.8, 1436.9, 1471.4, 1669, 1706.7, 1743.8, 1780.5, 1817.3, 1854, 1887.6, 1924.3, 1961.4, 1998.1, 2033.3, 2070.3, 2140];
const BOTTOM = [80, 196.2, 257.9, 319.4, 379.2, 541.8, 602.3, 662.8, 723.6, 885, 946.5, 1008.3, 1070, 1231.1, 1292.3, 1353.5, 1413.7, 1520];
const MARKS = [[X1, Y1], ...RIGHT.map(y => [X2, y]), ...BOTTOM.slice(0, -1).map(x => [x, Y2])];
const YID = [294.5, 337.5, 378.4, 421.5, 464.5, 507, 547.5, 590.6, 633.5, 674.3];
const B = { // nhóm ô tô: xs là các cột, ys là các hàng
  sbd: { xs: [1163, 1193, 1222.5, 1252, 1281.5, 1311], ys: YID },
  de: { xs: [1394, 1423.5, 1453], ys: YID },
  p1: { xs: [202, 263, 324, 385, 546, 607, 667, 728, 891, 952, 1013, 1073, 1235, 1296, 1357, 1418], ys: [839, 875.3, 912, 948.7, 985, 1021, 1057, 1093, 1129.6, 1166] },
  p2: { xs: [203, 260, 324, 385, 545, 602, 666, 726, 889, 946, 1010, 1071, 1233.5, 1291, 1354.5, 1415], ys: [1349.5, 1385, 1422, 1457] },
  p3: { xs: [194, 231, 268, 304, 414, 451, 487, 524, 633, 670, 707, 743.5, 853, 890, 926.5, 963, 1072.5, 1109.5, 1146, 1183, 1292, 1329, 1366, 1402.5], ys: [1664, 1701, 1738, 1774, 1810.5, 1847, 1883, 1919.5, 1956, 1992, 2029, 2065] },
};
const R = 12, P3 = '-,0123456789';
// mỗi "hàng chọn" là các ô mà thí sinh chỉ được tô một: {k: loại, q: câu, i: cột hoặc ý, c: [[x, y, giá trị]]}
const ROWS = [];
for (const k of ['sbd', 'de']) B[k].xs.forEach((x, i) => ROWS.push({ k, q: 0, i, c: B[k].ys.map((y, v) => [x, y, String(v)]) }));
for (let q = 0; q < 40; q++) ROWS.push({ k: 'p1', q, i: 0, c: [0, 1, 2, 3].map(j => [B.p1.xs[(q / 10 | 0) * 4 + j], B.p1.ys[q % 10], 'ABCD'[j]]) });
for (let q = 0; q < 8; q++) for (let i = 0; i < 4; i++) ROWS.push({ k: 'p2', q, i, c: [0, 1].map(j => [B.p2.xs[q * 2 + j], B.p2.ys[i], 'ĐS'[j]]) });
for (let q = 0; q < 6; q++) for (let i = 0; i < 4; i++) ROWS.push({ k: 'p3', q, i, c: [...P3].map((v, j) => [B.p3.xs[q * 4 + i], B.p3.ys[j], v]).filter((_, j) => j > 1 || (j ? i === 1 || i === 2 : i === 0)) });

/* ---------- Tìm các vạch đen định vị ---------- */
function integral(g, W, H) {
  const S = W + 1, I = new Float64Array(S * (H + 1));
  for (let y = 0; y < H; y++) { let r = 0; for (let x = 0; x < W; x++) { r += g[y * W + x]; I[(y + 1) * S + x + 1] = I[y * S + x + 1] + r; } }
  return I;
}
function blobs(g, W, H, th) { // các khối đen đặc hình chữ nhật dẹt
  const I = integral(g, W, H), S = W + 1, M = Math.max(W, H), r = Math.round(M / 38), m = new Uint8Array(W * H), out = [];
  for (let y = 0; y < H; y++) { const a = Math.max(0, y - r), b = Math.min(H, y + r + 1); for (let x = 0; x < W; x++) { const l = Math.max(0, x - r), q = Math.min(W, x + r + 1); if (g[y * W + x] * (q - l) * (b - a) < th * (I[b * S + q] - I[a * S + q] - I[b * S + l] + I[a * S + l])) m[y * W + x] = 1; } }
  const st = new Int32Array(W * H), lo = M * M * 8e-6, hi = M * M * 4e-4;
  for (let s = 0; s < m.length; s++) {
    if (m[s] !== 1) continue; let sp = 0, n = 0, sx = 0, sy = 0, xx = 0, yy = 0, xy = 0; st[sp++] = s; m[s] = 2;
    while (sp) {
      const p = st[--sp], x = p % W, y = (p - x) / W; n++; sx += x; sy += y; xx += x * x; yy += y * y; xy += x * y;
      if (x && m[p - 1] === 1) { m[p - 1] = 2; st[sp++] = p - 1; } if (x < W - 1 && m[p + 1] === 1) { m[p + 1] = 2; st[sp++] = p + 1; }
      if (y && m[p - W] === 1) { m[p - W] = 2; st[sp++] = p - W; } if (y < H - 1 && m[p + W] === 1) { m[p + W] = 2; st[sp++] = p + W; }
    }
    if (n < lo || n > hi || n < 12) continue;
    const cx = sx / n, cy = sy / n, a = xx / n - cx * cx + 1 / 12, b = yy / n - cy * cy + 1 / 12, c = xy / n - cx * cy, d = Math.hypot(a - b, 2 * c), l1 = (a + b + d) / 2, l2 = (a + b - d) / 2;
    const L = Math.sqrt(12 * l1), w = Math.sqrt(12 * l2), k = L / w; if (k < 1.2 || k > 6 || n < L * w * .82) continue;
    const z = Math.atan2(l1 - a, c); out.push({ x: cx, y: cy, n, L, w, ax: Math.abs(c) < 1e-6 ? (a > b ? 1 : 0) : Math.cos(z), ay: Math.abs(c) < 1e-6 ? (a > b ? 0 : 1) : Math.sin(z) });
  }
  return out;
}

/* ---------- Khớp vạch với mẫu ---------- */
function solve(A, n) { // khử Gauss, A là ma trận n x (n+1)
  for (let i = 0; i < n; i++) {
    let p = i; for (let r = i + 1; r < n; r++) if (Math.abs(A[r][i]) > Math.abs(A[p][i])) p = r;
    [A[i], A[p]] = [A[p], A[i]]; const d = A[i][i]; if (Math.abs(d) < 1e-12) return null;
    for (let c = i; c <= n; c++) A[i][c] /= d; for (let r = 0; r < n; r++) if (r !== i) { const f = A[r][i]; if (f) for (let c = i; c <= n; c++) A[r][c] -= f * A[i][c]; }
  }
  return A.map(r => r[n]);
}
const proj = (h, x, y) => { const z = h[6] * x + h[7] * y + 1; return [(h[0] * x + h[1] * y + h[2]) / z, (h[3] * x + h[4] * y + h[5]) / z]; };
function fitH(P, wt) { // P: [[x mẫu, y mẫu, u ảnh, v ảnh]], bình phương tối thiểu có chuẩn hóa
  const sc = Math.max(...P.map(p => Math.max(Math.abs(p[2]), Math.abs(p[3])))) || 1, N = Array.from({ length: 8 }, () => new Float64Array(9));
  P.forEach((p, i) => {
    const x = p[0] / W0, y = p[1] / W0, u = p[2] / sc, v = p[3] / sc, w = wt ? wt[i] : 1;
    for (const r of [[x, y, 1, 0, 0, 0, -u * x, -u * y, u], [0, 0, 0, x, y, 1, -v * x, -v * y, v]]) for (let a = 0; a < 8; a++) for (let b = 0; b < 9; b++) N[a][b] += w * r[a] * r[b];
  });
  const h = solve(N.map(r => [...r]), 8); return h && [h[0] * sc / W0, h[1] * sc / W0, h[2] * sc, h[3] * sc / W0, h[4] * sc / W0, h[5] * sc, h[6] / W0, h[7] / W0];
}
const lies = (c, ux, uy, par) => { const d = Math.abs(c.ax * ux + c.ay * uy); return c.L / c.w < 1.5 || (par ? d > .8 : d < .6); }; // vạch nằm dọc hay ngang so với đường
function along(C, a, ux, uy, tol, par) { return C.filter(c => Math.abs((c.x - a.x) * uy - (c.y - a.y) * ux) < tol && c.n < a.n * 2.4 && c.n > a.n * .4 && lies(c, ux, uy, par)).map(c => ({ c, t: (c.x - a.x) * ux + (c.y - a.y) * uy })).sort((p, q) => p.t - q.t); }
function columns(C, M) { // các cột vạch: những đường có nhiều vạch nằm vuông góc với nó
  const tol = M * .004, L = [], out = [];
  for (let i = 0; i < C.length; i++) for (let j = i + 1; j < C.length; j++) {
    const a = C[i], b = C[j], dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy); if (d < M * .12 || a.n > b.n * 2 || b.n > a.n * 2 || !lies(a, dx / d, dy / d) || !lies(b, dx / d, dy / d)) continue;
    let k = 0; for (const c of C) if (Math.abs((c.x - a.x) * dy - (c.y - a.y) * dx) < tol * d && c.n < a.n * 2.2 && c.n > a.n * .45) k++; if (k >= 10) L.push([k, a, dx / d, dy / d]);
  }
  L.sort((p, q) => q[0] - p[0]);
  for (const [, a, ux, uy] of L) { const on = along(C, a, ux, uy, tol * 1.6); if (on.length < 10 || out.some(o => { let s = 0; for (const p of on) if (o.some(q => q.c === p.c)) s++; return s > on.length * .4; })) continue; out.push(on); if (out.length > 4) break; }
  return out;
}
function floors(C, M, p, ref, vx, vy) { // các hàng vạch đi qua góc dưới bên phải p, gần vuông góc với cột vạch
  const L = []; for (const c of C) { const dx = c.x - p[0], dy = c.y - p[1], d = Math.hypot(dx, dy); if (d < M * .2 || Math.abs(dx * vx + dy * vy) > d * .5) continue; const a = { x: p[0], y: p[1], n: ref }, on = along(C, a, dx / d, dy / d, M * .007, true); if (on.length >= 7) L.push(on); }
  L.sort((a, b) => b.length - a.length); const out = []; for (const on of L) { if (out.some(o => o.filter(q => on.some(r => r.c === q.c)).length > on.length * .7)) continue; out.push(on); if (out.length > 5) break; } return out;
}
function match1(on, T) { // khớp dãy điểm trên một đường với dãy vạch mẫu qua phép chiếu một chiều
  const n = on.length, m = T.length, t = on.map(o => o.t), len = t[n - 1] - t[0]; let best = { k: 0 };
  const tri = [[0, .5, 1], [0, .4, .85], [.15, .6, 1], [.1, .5, .9], [.25, .5, .75]].map(f => f.map(v => Math.round(v * (n - 1))));
  for (const [i, j, k] of tri) {
    const a = t[i], b = t[j], c = t[k]; if (!(b - a > len * .05 && c - b > len * .05)) continue; const cr = (b - a) / (c - a);
    for (const dir of [1, -1]) for (let p = 0; p < m; p++) for (let r = p + k - i; r < m; r++) for (let q = p + j - i; q <= r - (k - j); q++) {
      const A = dir > 0 ? T[p] : T[r], C = dir > 0 ? T[r] : T[p], Q = dir > 0 ? T[q] : T[p + r - q] , f = (Q - A) / (C - A);
      // t = a + (c - a) * s * g / (1 + s * (g - 1)), s là vị trí tương đối trên mẫu
      const g = cr * (1 - f) / (f * (1 - cr)); if (!(g > .55 && g < 1.8)) continue;
      let s = 0, e = 0; const px = (c - a) / Math.abs(C - A), lim = Math.max(px * 13, 1.5); let z = 0; const pairs = [];
      for (let w = 0; w < m; w++) {
        const y = dir > 0 ? T[w] : T[m - 1 - w], v = (y - A) / (C - A), de = 1 + v * (g - 1); if (de < .2) continue; const u = a + (c - a) * v * g / de;
        while (z < n - 1 && Math.abs(t[z + 1] - u) <= Math.abs(t[z] - u)) z++; const d = Math.abs(t[z] - u); if (d < lim) { s++; e += d / lim; pairs.push([y, on[z].c]); }
      }
      const sco = s - e * .8; if (sco > best.k) best = { k: sco, n: s, pairs, at: y => { const v = (y - A) / (C - A); return a + (c - a) * v * g / (1 + v * (g - 1)); } };
    }
  }
  return best;
}
function locate(g, W, H, th = .7) { // -> {h: phép chiếu từ mẫu sang ảnh, n: số vạch khớp} hoặc null
  const M = Math.max(W, H); let C = blobs(g, W, H, th); if (C.length < 14) return null; if (C.length > 500) C = C.sort((a, b) => b.n - a.n).slice(0, 500);
  let best = null;
  for (const on of columns(C, M)) {
    const fr = match1(on, RIGHT); if (!(fr.n >= 12)) continue; const t0 = on[0], t1 = on[on.length - 1], D = t1.t - t0.t, vx = (t1.c.x - t0.c.x) / D, vy = (t1.c.y - t0.c.y) / D, e = fr.at(Y2) - t0.t, p = [t0.c.x + vx * e, t0.c.y + vy * e];
    for (const fl of floors(C, M, p, med(on.map(o => o.c.n)), vx, vy)) {
    const fb = match1(fl, BOTTOM); if (!(fb.n >= 7)) continue;
    let P = [...fr.pairs.map(([y, c]) => [X2, y, c.x, c.y]), ...fb.pairs.map(([x, c]) => [x, Y2, c.x, c.y])], h = fitH(P); if (!h) continue; let hit = null;
    for (let it = 0; it < 6 && h; it++) { // nới dần ra mọi vạch, kể cả vạch góc trên bên trái
      const tol = [30, 24, 16, 12, 9, 9][it]; P = []; hit = [];
      for (const [x, y] of MARKS) {
        const [u, v] = proj(h, x, y), [u2, v2] = proj(h, x + 10, y), k = Math.hypot(u2 - u, v2 - v) / 10; let bd = tol * k * (x === X1 && it < 3 ? 2.5 : 1), b = null;
        for (const c of C) { const d = Math.hypot(c.x - u, c.y - v); if (d < bd && c.L > 14 * k && c.L < 45 * k) { bd = d; b = c; } } if (b) { P.push([x, y, b.x, b.y]); hit.push([x, y]); }
      }
      h = P.length > 16 ? fitH(P) : null;
    }
    if (!h) continue; const det = h[0] * h[4] - h[1] * h[3]; if (det <= 0) continue; // không nhận ảnh lật gương
    if (!best || P.length > best.n) best = { h, n: P.length, tl: hit.some(p => p[0] === X1 && p[1] === Y1), bl: hit.some(p => p[0] === X1 && p[1] === Y2), tr: hit.some(p => p[0] === X2 && p[1] === Y1) };
    }
  }
  return best && best.n >= 28 ? best : null;
}

/* ---------- Trải phẳng về khung chuẩn, chia cho nền giấy ---------- */
function flat(ch, W, H, h, w, hh) { // lấy mẫu song tuyến tính; điểm ngoài ảnh = -1
  const o = new Float32Array(w * hh), s = W0 / w;
  for (let y = 0, i = 0; y < hh; y++) for (let x = 0; x < w; x++, i++) {
    const X = (x + .5) * s, Y = (y + .5) * s, z = h[6] * X + h[7] * Y + 1, u = (h[0] * X + h[1] * Y + h[2]) / z, v = (h[3] * X + h[4] * Y + h[5]) / z;
    if (u < 0 || v < 0 || u >= W - 1 || v >= H - 1) { o[i] = -1; continue; } const x0 = u | 0, y0 = v | 0, fx = u - x0, fy = v - y0, p = y0 * W + x0;
    o[i] = (ch[p] * (1 - fx) + ch[p + 1] * fx) * (1 - fy) + (ch[p + W] * (1 - fx) + ch[p + W + 1] * fx) * fy;
  }
  return o;
}
function ink(a, w, h) { // 0 = giấy trắng, 1 = đen; nền lấy theo ô lưới 40 px, mức 80%
  const S = 40, gw = Math.ceil(w / S), gh = Math.ceil(h / S), b = new Float32Array(gw * gh);
  for (let y = 0; y < gh; y++) for (let x = 0; x < gw; x++) { const v = []; for (let yy = y * S; yy < Math.min(h, y * S + S); yy += 3) for (let xx = x * S; xx < Math.min(w, x * S + S); xx += 3) if (a[yy * w + xx] >= 0) v.push(a[yy * w + xx]); v.sort((p, q) => p - q); b[y * gw + x] = v.length > 20 ? v[v.length * .8 | 0] : -1; }
  const c = b.map((v, i) => { const x = i % gw, y = i / gw | 0, L = []; for (let j = -1; j <= 1; j++) for (let k = -1; k <= 1; k++) { const X = x + k, Y = y + j; if (X >= 0 && Y >= 0 && X < gw && Y < gh && b[Y * gw + X] >= 0) L.push(b[Y * gw + X]); } L.sort((p, q) => p - q); return Math.max(30, L.length ? L[L.length * .6 | 0] : 255); });
  const o = new Float32Array(w * h);
  for (let y = 0, i = 0; y < h; y++) { const v = Math.min(gh - 1.001, Math.max(0, (y + .5) / S - .5)), y0 = v | 0, fy = v - y0, y1 = Math.min(gh - 1, y0 + 1); for (let x = 0; x < w; x++, i++) { const u = Math.min(gw - 1.001, Math.max(0, (x + .5) / S - .5)), x0 = u | 0, fx = u - x0, x1 = Math.min(gw - 1, x0 + 1), g = (c[y0 * gw + x0] * (1 - fx) + c[y0 * gw + x1] * fx) * (1 - fy) + (c[y1 * gw + x0] * (1 - fx) + c[y1 * gw + x1] * fx) * fy; o[i] = a[i] < 0 ? 0 : Math.max(0, Math.min(1, 1 - a[i] / g)); } }
  return o;
}

/* ---------- Bám theo vòng tròn in sẵn để bù giấy cong ---------- */
const RING = Array.from({ length: 24 }, (_, i) => [Math.cos(i * Math.PI / 12), Math.sin(i * Math.PI / 12)]);
const at = (a, x, y) => { const X = Math.round(x), Y = Math.round(y); return X < 0 || Y < 0 || X >= W0 || Y >= H0 ? 0 : a[Y * W0 + X]; };
function settle(G) { // mỗi khối ô tô: tìm độ lệch cục bộ, khối nhỏ thì lệch ít hơn
  const ring = (x, y) => { let s = 0; for (const [c, d] of RING) s += Math.max(at(G, x + c * R, y + d * R), at(G, x + c * (R - 1.5), y + d * (R - 1.5))) - .7 * at(G, x + c * (R + 5), y + d * (R + 5)); return Math.min(s / 24, .45); };
  const best = (P, x0, y0, r, st) => { let b = -1e9, o = [x0, y0]; for (let y = -r; y <= r; y += st) for (let x = -r; x <= r; x += st) { let s = 0; for (const p of P) s += ring(p[0] + x0 + x, p[1] + y0 + y); s = s / P.length - Math.hypot(x, y) * .0012; if (s > b) { b = s; o = [x0 + x, y0 + y]; } } return o; };
  const groups = [];
  const add = (k, xs, ys) => groups.push({ k, P: xs.flatMap(x => ys.map(y => [x, y])) });
  for (const k of ['de', 'sbd']) add(k, B[k].xs, B[k].ys);
  for (let b = 3; b >= 0; b--) { add('p1', B.p1.xs.slice(b * 4, b * 4 + 4), B.p1.ys); add('p2', B.p2.xs.slice(b * 4, b * 4 + 4), B.p2.ys); } for (let q = 5; q >= 0; q--) add('p3', B.p3.xs.slice(q * 4, q * 4 + 4), B.p3.ys.slice(2));
  const off = new Map(), last = {}; // dò từ cột vạch bên phải lần sang trái, khối sau bắt đầu từ độ lệch của khối trước
  for (const g of groups) {
    const z = g.k === 'sbd' ? 'de' : g.k, [ax, ay] = last[z] || [0, 0]; let [dx, dy] = best(g.P, ax, ay, last[z] ? 10 : 12, 2);
    [dx, dy] = best(g.P, dx, dy, 1, 1); last[z] = [dx, dy]; const ys = [...new Set(g.P.map(p => p[1]))].sort((a, b) => a - b), n = ys.length;
    // mỗi hàng chỉnh thêm theo các hàng lân cận
    ys.forEach((y, i) => { const near = new Set(ys.slice(Math.max(0, i - 1), i + 2)), o = n > 3 ? best(g.P.filter(p => near.has(p[1])), dx, dy, 3, 1) : [dx, dy]; for (const p of g.P) if (p[1] === y) off.set(p[0] + ',' + y, o); });
  }
  return (x, y) => off.get(x + ',' + y) || off.get(x + ',' + B.p3.ys[2]) || [0, 0]; // hàng dấu trừ, dấu phẩy theo hàng số 0
}

/* ---------- Quyết định ô nào được tô ---------- */
function fillOf(A, x, y) { // độ đậm trung bình trong lòng ô, và phần diện tích có nét (nét gạch lướt qua chỉ phủ một phần nhỏ)
  const v = [], r = R - 3; let s = 0; for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) if (i * i + j * j <= r * r) { const q = at(A, x + i, y + j); s += q; v.push(q); } s /= v.length; let d = 0, n = 0; for (let j = -r + 1; j < r; j += 2) for (let i = -r + 1; i < r; i += 2) if (i * i + j * j < r * r) { let q = 0; for (let b = -2; b <= 2; b++) for (let a = -2; a <= 2; a++) q += at(A, x + i + a, y + j + b); if (q > 25 * s * .4) d++; n++; } return [s, d / n];
}
const med = v => { v = [...v].sort((a, b) => a - b); return v.length ? v[v.length >> 1] : 0; };
function judge(A, move) {
  const all = ROWS.map(r => r.c.map(([x, y]) => { const [dx, dy] = move(x, y), [f, c] = fillOf(A, x + dx, y + dy); return { x: x + dx, y: y + dy, f, c, e: 0 }; }));
  // chữ số in trong ô số báo danh, mã đề cũng làm ô sậm: trừ mức chung của cột và phần riêng của từng chữ số
  const low = (v, k) => { v = [...v].sort((a, b) => a - b); return v[v.length * k | 0]; };
  for (const ids of [all.slice(0, 6), all.slice(6, 9)]) {
    const m = ids.map(c => med(c.map(o => o.f))), lim = med(m) * .2; // nhiều em cùng tô số 0 nên phần riêng phải có giới hạn
    for (let v = 0; v < 10; v++) { const b = Math.max(-lim, Math.min(lim, low(ids.map((c, i) => c[v].f - m[i]), .3))); ids.forEach((c, i) => { c[v].e = Math.max(0, c[v].f - m[i] - b); }); }
  }
  const zone = i => { const r = ROWS[i]; return r.k + (r.k === 'p1' ? r.q / 10 | 0 : r.k === 'p2' ? r.q >> 1 : r.k === 'p3' ? r.q >> 1 : ''); }, zs0 = {};
  all.forEach((c, i) => { if (i > 8) (zs0[zone(i)] ||= []).push(...c); }); for (const L of Object.values(zs0)) { const b = low(L.map(o => o.f), .3); for (const o of L) o.e = Math.max(0, o.f - b); }
  // Mức tô thường thấy: bút chì nhạt và bút mực khác nhau, mỗi vùng phiếu sáng mờ cũng khác nhau, nên tính theo phần và theo cột câu.
  const Z = {}, noise = L => { const E = L.map(c => c.map(o => o.e).sort((a, b) => a - b)[c.length < 3 ? 0 : c.length * .7 | 0]).sort((a, b) => a - b); return E[E.length * .7 | 0]; }; // mức của các ô chắc chắn trống
  const bI = Math.max(.022, noise(all.slice(0, 9)) * 2.5), bP = Math.max(.04, noise(all.slice(9)) * 4), base = i => ROWS[i].k[0] === 'p' ? bP : bI, over = all.map(c => Math.max(...c.map(o => o.e))), whole = [0, 1].map(t => med(over.filter((v, i) => (i < 9) == t && v > base(i) * 1.3)) || .3);
  all.forEach((_, i) => { if (over[i] > base(i) * 1.3) (Z[zone(i)] ||= []).push(over[i]); });
  return ROWS.map((r, i) => {
    const c = all[i], o = c.map((_, j) => j).sort((a, b) => c[b].e - c[a].e), t = c[o[0]], s = c[o[1]], zs = Z[zone(i)] || [], ref = (med(zs) * zs.length + whole[+(i < 9)] * 3) / (zs.length + 3), id = r.k[0] !== 'p', T = Math.max(base(i), Math.min(.3, ref * .42)), on = j => c[j].e > T && (id || c[j].c > .5); let pick = [], doubt = '';
    if (on(o[0])) {
      pick = o.filter(j => on(j) && c[j].e > t.e * .55); // ô nhạt hơn hẳn là vết tẩy
      if (pick.length > 1) doubt = 'multi'; else if (s && s.e > Math.max(T * .75, t.e * .4) && (id || s.c > .4)) doubt = 'erase'; else if (t.e < T * 1.15) doubt = 'faint';
    } else if (t.e > Math.max(base(i), T * .55) && (id || t.c > .7)) { doubt = 'faint'; if (!s || s.e < t.e * .45) pick = [o[0]]; } // nhạt nhưng là ô duy nhất nổi lên: nhận, và nhắc xem lại
    else if (t.e > base(i) * 1.8 && c[o[0]].c > .8 && (!s || s.e < t.e * .5)) doubt = 'faint';
    return { pick: pick.map(j => r.c[j][2]).sort((a, b) => r.c.findIndex(z => z[2] === a) - r.c.findIndex(z => z[2] === b)), doubt, e: c.map(z => +z.e.toFixed(3)), c: c.map(z => +z.c.toFixed(2)), T: +T.toFixed(3), xy: c.map(z => [Math.round(z.x), Math.round(z.y)]) };
  });
}

/* ---------- Đọc trọn một ảnh: rgba là Uint8ClampedArray hoặc Uint8Array 4 kênh ---------- */
function planes(d, W, H) {
  const N = W * H, g = new Uint8Array(N), r = new Uint8Array(N), k = new Uint8Array(N);
  for (let i = 0, j = 0; i < N; i++, j += 4) { r[i] = d[j]; g[i] = d[j + 1]; k[i] = (d[j] * 3 + d[j + 1] * 4 + d[j + 2]) >> 3; } return { r, g, k };
}
function half(a, W, H) { const w = W >> 1, h = H >> 1, o = new Uint8Array(w * h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const p = 2 * (y * W + x); o[y * w + x] = (a[p] + a[p + 1] + a[p + W] + a[p + W + 1]) >> 2; } return o; }
function sheet(d, W, H, h, w, hh) { // ảnh màu của phiếu đã trải phẳng, để xem lại
  const o = new Uint8ClampedArray(w * hh * 4), s = W0 / w;
  for (let y = 0, i = 0; y < hh; y++) for (let x = 0; x < w; x++, i += 4) { const [u, v] = proj(h, (x + .5) * s, (y + .5) * s), X = Math.round(u), Y = Math.round(v), p = (Y * W + X) * 4, k = X >= 0 && Y >= 0 && X < W && Y < H; for (let c = 0; c < 3; c++) o[i + c] = k ? d[p + c] : 235; o[i + 3] = 255; }
  return o;
}
function find(d, W, H) { return locate(planes(d, W, H).k, W, H); }
function read(d, W, H) {
  const p = planes(d, W, H), big = Math.max(W, H) > 1500; let L = locate(p.k, W, H), a;
  if (!L || L.n < 50) { // phiếu in mờ hoặc vạch in dạng lưới chấm: thu nửa cho liền nét rồi tìm lại với ngưỡng nhẹ hơn
    const s = big ? half(p.k, W, H) : p.k, w = big ? W >> 1 : W, h = big ? H >> 1 : H;
    for (const th of big ? [.7, .84] : [.84]) { a = locate(s, w, h, th); if (a && a.n > (L ? L.n : 0)) L = big ? { ...a, h: up(a.h) } : a; if (L && L.n > 50) break; }
  }
  if (!L) return { ok: false, why: 'Không thấy đủ các vạch đen ở mép phải và mép dưới phiếu.' };
  // kênh đỏ làm mờ khung in hồng nên chỉ còn nét bút; kênh lục giữ vòng tròn để căn
  const red = flat(p.r, W, H, L.h, W0, H0), G = ink(flat(p.g, W, H, L.h, W0, H0), W0, H0), A = ink(red, W0, H0), move = settle(G), rows = judge(A, move);
  let out = 0; for (const r of rows) for (const [x, y] of r.xy) if (red[Math.max(0, Math.min(H0 - 1, y)) * W0 + Math.max(0, Math.min(W0 - 1, x))] < 0) out++;
  return { ok: true, h: L.h, n: L.n, corner: L.tl && L.tr && L.bl, out, rows };
}
const up = h => { const r = h.slice(); for (let i = 0; i < 6; i++) r[i] *= 2; return r; }; // từ ảnh thu nửa về ảnh gốc

/* ---------- Gom kết quả thành bài làm ---------- */
function answers(rows) { // rows[i].pick -> {sbd, de, p1: 40 chữ, p2: 8 chuỗi 4 chữ, p3: 6 chuỗi}; "_" trống, "*" tô nhiều ô
  const a = { sbd: '', de: '', p1: [], p2: Array(8).fill(''), p3: Array(6).fill('') }, one = p => p.length === 1 ? p[0] : p.length ? '*' : '_';
  ROWS.forEach((r, i) => { const v = one(rows[i].pick); if (r.k === 'sbd' || r.k === 'de') a[r.k] += v; else if (r.k === 'p1') a.p1.push(v); else a[r.k][r.q] += v; });
  a.p3 = a.p3.map(s => s.replace(/_+$/, '')); return a;
}
return { W0, H0, R, B, ROWS, MARKS, RIGHT, BOTTOM, P3, proj, find, read, sheet, answers };
};
if (typeof window !== 'undefined') window.Phieu = phieuCore(); else if (typeof module !== 'undefined') module.exports = phieuCore();
