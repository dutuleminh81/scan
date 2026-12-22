/* XỬ LÝ ẢNH: dò mép giấy, nắn phẳng, khử bóng, làm thẳng, bộ lọc. Không dùng thư viện ngoài. */
const scanCore = () => {
const mk = (w, h) => { w = Math.max(1, Math.round(w)); h = Math.max(1, Math.round(h)); if (typeof document === 'undefined') return new OffscreenCanvas(w, h); const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
const ctx = c => c.getContext('2d', { willReadFrequently: true });

function shrink(src, max) {
  const k = Math.min(1, max / Math.max(src.width, src.height));
  const c = mk(src.width * k, src.height * k), x = ctx(c);
  x.imageSmoothingQuality = 'high'; x.drawImage(src, 0, 0, c.width, c.height);
  return c;
}

/* ---------- Dò 4 góc tờ giấy ---------- */
function blur3(a, W, H, times) {
  let s = a;
  for (let t = 0; t < times; t++) {
    const o = new Float32Array(W * H);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const l = x ? x - 1 : 0, r = x < W - 1 ? x + 1 : x, u = y ? y - 1 : 0, d = y < H - 1 ? y + 1 : y;
      o[y * W + x] = (s[u * W + l] + 2 * s[u * W + x] + s[u * W + r] + 2 * s[y * W + l] + 4 * s[y * W + x] + 2 * s[y * W + r] + s[d * W + l] + 2 * s[d * W + x] + s[d * W + r]) / 16;
    }
    s = o;
  }
  return s;
}
function otsu(a) {
  const h = new Uint32Array(256); let n = a.length, sum = 0;
  for (let i = 0; i < n; i++) { const v = Math.max(0, Math.min(255, a[i] | 0)); h[v]++; sum += v; }
  let wB = 0, sB = 0, best = 0, th = 127;
  for (let v = 0; v < 256; v++) {
    wB += h[v]; if (!wB) continue; const wF = n - wB; if (!wF) break;
    sB += v * h[v]; const d = sB / wB - (sum - sB) / wF, b = wB * wF * d * d;
    if (b > best) { best = b; th = v; }
  }
  return th;
}
// giãn (v=1) hoặc co (v=0) mặt nạ theo hai trục
function morph(m, W, H, r, v) {
  const pass = (src, N, M, at) => {
    const o = new Uint8Array(src.length);
    for (let j = 0; j < M; j++) {
      let c = 0;
      for (let i = -r; i < N; i++) {
        if (i + r < N && src[at(i + r, j)] === v) c++;
        if (i - r - 1 >= 0 && src[at(i - r - 1, j)] === v) c--;
        if (i >= 0) o[at(i, j)] = c > 0 ? v : 1 - v;
      }
    }
    return o;
  };
  return pass(pass(m, W, H, (i, j) => j * W + i), H, W, (i, j) => i * W + j);
}
function biggest(m, W, H) {
  const lab = new Int32Array(W * H), st = new Int32Array(W * H); let id = 0, best = 0, bid = 0;
  for (let s = 0; s < W * H; s++) {
    if (!m[s] || lab[s]) continue;
    id++; let sp = 0, n = 0; st[sp++] = s; lab[s] = id;
    while (sp) {
      const p = st[--sp], x = p % W; n++;
      if (x > 0 && m[p - 1] && !lab[p - 1]) { lab[p - 1] = id; st[sp++] = p - 1; }
      if (x < W - 1 && m[p + 1] && !lab[p + 1]) { lab[p + 1] = id; st[sp++] = p + 1; }
      if (p >= W && m[p - W] && !lab[p - W]) { lab[p - W] = id; st[sp++] = p - W; }
      if (p < W * (H - 1) && m[p + W] && !lab[p + W]) { lab[p + W] = id; st[sp++] = p + W; }
    }
    if (n > best) { best = n; bid = id; }
  }
  const o = new Uint8Array(W * H); if (bid) for (let i = 0; i < o.length; i++) o[i] = lab[i] === bid ? 1 : 0;
  return { m: o, n: best };
}
function hull(m, W, H) {
  const P = [];
  for (let y = 0; y < H; y++) {
    let a = -1, b = -1;
    for (let x = 0; x < W; x++) if (m[y * W + x]) { if (a < 0) a = x; b = x; }
    if (a >= 0) { P.push([a, y]); if (b > a) P.push([b, y]); }
  }
  P.sort((p, q) => p[0] - q[0] || p[1] - q[1]);
  const cr = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const half = pts => { const h = []; for (const p of pts) { while (h.length > 1 && cr(h[h.length - 2], h[h.length - 1], p) <= 0) h.pop(); h.push(p); } h.pop(); return h; };
  return P.length < 3 ? P : half(P).concat(half(P.slice().reverse()));
}
const area = q => { let s = 0; q.forEach((p, i) => { const n = q[(i + 1) % q.length]; s += p[0] * n[1] - n[0] * p[1]; }); return Math.abs(s) / 2; };
function lineX(a, b, c, d) {
  const x1 = b[0] - a[0], y1 = b[1] - a[1], x2 = d[0] - c[0], y2 = d[1] - c[1], D = x1 * y2 - y1 * x2;
  if (Math.abs(D) < 1e-6) return null;
  const t = ((c[0] - a[0]) * y2 - (c[1] - a[1]) * x2) / D;
  return [a[0] + t * x1, a[1] + t * y1];
}
// rút đa giác lồi về 4 cạnh: mỗi bước bỏ cạnh làm diện tích tăng ít nhất
function toQuad(h) {
  let q = h.slice();
  while (q.length > 4) {
    let bi = -1, ba = 1e18, bp = null; const n = q.length;
    for (let i = 0; i < n; i++) {
      const a = q[(i + n - 1) % n], b = q[i], c = q[(i + 1) % n], d = q[(i + 2) % n];
      const p = lineX(a, b, d, c); if (!p) continue;
      const v1 = (p[0] - b[0]) * (b[0] - a[0]) + (p[1] - b[1]) * (b[1] - a[1]), v2 = (p[0] - c[0]) * (c[0] - d[0]) + (p[1] - c[1]) * (c[1] - d[1]);
      if (v1 < 0 || v2 < 0) continue;
      const s = area([b, p, c]); if (s < ba) { ba = s; bi = i; bp = p; }
    }
    if (bi < 0) return null;
    const j = (bi + 1) % q.length; q[bi] = bp; q.splice(j, 1);
  }
  return q.length === 4 ? q : null;
}
function order(q) { // trên-trái, trên-phải, dưới-phải, dưới-trái
  const cx = q.reduce((s, p) => s + p[0], 0) / 4, cy = q.reduce((s, p) => s + p[1], 0) / 4;
  const s = q.slice().sort((a, b) => Math.atan2(a[1] - cy, a[0] - cx) - Math.atan2(b[1] - cy, b[0] - cx));
  let k = 0, m = 1e18; s.forEach((p, i) => { if (p[0] + p[1] < m) { m = p[0] + p[1]; k = i; } });
  return [0, 1, 2, 3].map(i => s[(k + i) % 4]);
}
function detect(src) {
  const c = shrink(src, 480), W = c.width, H = c.height, d = ctx(c).getImageData(0, 0, W, H).data, N = W * H;
  const g = new Float32Array(N), w = new Float32Array(N);
  for (let i = 0, j = 0; i < N; i++, j += 4) {
    const r = d[j], gg = d[j + 1], b = d[j + 2], mx = Math.max(r, gg, b), mn = Math.min(r, gg, b);
    g[i] = r * .299 + gg * .587 + b * .114; w[i] = Math.max(0, mx - 1.6 * (mx - mn));
  }
  const G = blur3(g, W, H, 2), Wh = blur3(w, W, H, 2), grad = new Float32Array(N);
  let gs = 0;
  for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
    const p = y * W + x, v = Math.hypot(G[p + 1] - G[p - 1], G[p + W] - G[p - W]) + 0.5 * Math.hypot(Wh[p + 1] - Wh[p - 1], Wh[p + W] - Wh[p - W]);
    grad[p] = v; gs += v;
  }
  gs /= N;
  const masks = [];
  for (const a of [G, Wh]) {
    const t = otsu(a);
    for (const off of [0, 18, -14]) { const m = new Uint8Array(N); for (let i = 0; i < N; i++) m[i] = a[i] > t + off ? 1 : 0; masks.push(m); }
  }
  for (const f of [2.2, 1.4]) { // vùng được viền kín bởi cạnh, loang từ mép ảnh vào
    const wall = new Uint8Array(N); for (let i = 0; i < N; i++) wall[i] = grad[i] > gs * f + 3 ? 1 : 0;
    const th = morph(wall, W, H, 1, 1), out = new Uint8Array(N), st = []; const add = p => { if (!th[p] && !out[p]) { out[p] = 1; st.push(p); } };
    for (let x = 0; x < W; x++) { add(x); add((H - 1) * W + x); } for (let y = 0; y < H; y++) { add(y * W); add(y * W + W - 1); }
    while (st.length) { const p = st.pop(), x = p % W; if (x) add(p - 1); if (x < W - 1) add(p + 1); if (p >= W) add(p - W); if (p < N - W) add(p + W); }
    const m = new Uint8Array(N); for (let i = 0; i < N; i++) m[i] = 1 - out[i];
    masks.push(morph(m, W, H, 1, 0));
  }
  let best = null, bs = 0;
  for (let m of masks) {
    m = morph(morph(m, W, H, 4, 1), W, H, 4, 0);       // lấp chữ trong trang
    m = morph(morph(m, W, H, 5, 0), W, H, 5, 1);       // cắt phần dính ngoài mép
    const b = biggest(m, W, H); if (b.n < N * 0.12) continue;
    const h = hull(b.m, W, H); if (h.length < 4) continue;
    let q = toQuad(h); if (!q) continue;
    const A = area(q); if (A < N * 0.14) continue;
    const iou = area(h) / A, fill = b.n / A; if (iou < 0.88 || fill < 0.72) continue;
    q = order(q);
    if (q.some(p => p[0] < -W * .06 || p[1] < -H * .06 || p[0] > W * 1.06 || p[1] > H * 1.06)) continue;
    // mép thật phải có tương phản: đo gradient dọc 4 cạnh, bỏ qua cạnh nằm sát mép ảnh
    let sup = 0, ns = 0, border = 0;
    q.forEach((p, i) => {
      const n = q[(i + 1) % 4], mid = [(p[0] + n[0]) / 2, (p[1] + n[1]) / 2];
      if (Math.min(mid[0], mid[1], W - 1 - mid[0], H - 1 - mid[1]) < 4) { border++; return; }
      const L = Math.hypot(n[0] - p[0], n[1] - p[1]) || 1, nx = -(n[1] - p[1]) / L, ny = (n[0] - p[0]) / L; let ok = 0;
      for (let t = 1; t < 30; t++) {
        const X = p[0] + (n[0] - p[0]) * t / 30, Y = p[1] + (n[1] - p[1]) * t / 30; let mx = 0;
        for (let k = -4; k <= 4; k++) { const xx = Math.round(X + nx * k), yy = Math.round(Y + ny * k); if (xx > 0 && yy > 0 && xx < W && yy < H) mx = Math.max(mx, grad[yy * W + xx]); }
        if (mx > gs * 1.5 + 4) ok++;
      }
      sup += ok / 29; ns++;
    });
    if (border >= 3 || !ns || !plausible(q) || !twoSided(q, G, Wh, W, H)) continue;
    sup /= ns; if (sup < 0.55) continue;
    const s = iou * fill * (0.4 + sup) * (0.75 + 0.25 * Math.min(1, A / (N * 0.5))) * (1 - border * 0.06);
    if (s > bs) { bs = s; best = q; }
  }
  if (!best) return null;
  best = refine(best, grad, W, H);
  const near = best.every(p => (p[0] < W * .025 || p[0] > W * .975) && (p[1] < H * .025 || p[1] > H * .975));
  if (near) return null;
  const cx = best.reduce((s, p) => s + p[0], 0) / 4, cy = best.reduce((s, p) => s + p[1], 0) / 4;
  return best.map(p => { // co nhẹ vào trong để bỏ viền nền
    const x = p[0] + (cx - p[0]) * .008, y = p[1] + (cy - p[1]) * .008;
    return [Math.min(1, Math.max(0, x / W)), Math.min(1, Math.max(0, y / H))];
  });
}
// tờ giấy chụp nghiêng vẫn phải gần hình chữ nhật
function plausible(q) {
  const L = q.map((p, i) => { const n = q[(i + 1) % 4]; return Math.hypot(n[0] - p[0], n[1] - p[1]); });
  if (Math.min(L[0], L[2]) / Math.max(L[0], L[2]) < .55 || Math.min(L[1], L[3]) / Math.max(L[1], L[3]) < .55) return false;
  return q.every((p, i) => {
    const a = q[(i + 3) % 4], b = q[(i + 1) % 4], u = [a[0] - p[0], a[1] - p[1]], v = [b[0] - p[0], b[1] - p[1]];
    const c = (u[0] * v[0] + u[1] * v[1]) / (Math.hypot(...u) * Math.hypot(...v) || 1); return Math.abs(c) < .46;
  });
}
// nền trong và ngoài cạnh phải khác nhau (loại khung chữ trên giấy trắng)
function twoSided(q, G, Wh, W, H) {
  const cx = q.reduce((s, p) => s + p[0], 0) / 4, cy = q.reduce((s, p) => s + p[1], 0) / 4; let good = 0, n = 0;
  q.forEach((p, i) => {
    const e = q[(i + 1) % 4], mx = (p[0] + e[0]) / 2, my = (p[1] + e[1]) / 2;
    if (Math.min(mx, my, W - 1 - mx, H - 1 - my) < 10) return;
    n++; const L = Math.hypot(e[0] - p[0], e[1] - p[1]) || 1; let nx = -(e[1] - p[1]) / L, ny = (e[0] - p[0]) / L;
    if ((cx - mx) * nx + (cy - my) * ny < 0) { nx = -nx; ny = -ny; }
    const df = [];
    for (let t = 2; t < 38; t++) {
      const X = p[0] + (e[0] - p[0]) * t / 40, Y = p[1] + (e[1] - p[1]) * t / 40;
      const top = (A, s) => { let m = 0; for (let k = 4; k <= 11; k++) { const x = Math.round(X + nx * k * s), y = Math.round(Y + ny * k * s); if (x >= 0 && y >= 0 && x < W && y < H) m = Math.max(m, A[y * W + x]); } return m; };
      df.push(Math.max(top(G, 1) - top(G, -1), top(Wh, 1) - top(Wh, -1)));
    }
    df.sort((a, b) => a - b); if (df[df.length >> 1] > 5) good++;
  });
  return n > 0 && good >= Math.min(n, 3);
}
// khớp lại từng cạnh theo điểm có gradient lớn nhất
function refine(q, grad, W, H) {
  const L = q.map((p, i) => {
    const n = q[(i + 1) % 4], len = Math.hypot(n[0] - p[0], n[1] - p[1]) || 1, ux = (n[0] - p[0]) / len, uy = (n[1] - p[1]) / len, pts = [];
    for (let t = 0.06; t < 0.95; t += 0.02) {
      const X = p[0] + ux * len * t, Y = p[1] + uy * len * t; let b = 0, bk = null;
      for (let k = -5; k <= 5; k++) { const xx = Math.round(X - uy * k), yy = Math.round(Y + ux * k); if (xx < 1 || yy < 1 || xx > W - 2 || yy > H - 2) continue; const v = grad[yy * W + xx] * (1 - Math.abs(k) * .04); if (v > b) { b = v; bk = k; } }
      if (bk !== null && b > 6) pts.push([t * len, bk]);
    }
    if (pts.length < 12) return [p, n];
    let a = 0, b = 0, use = pts;
    for (let it = 0; it < 4; it++) {
      let sx = 0, sy = 0, sxx = 0, sxy = 0; const m = use.length; if (m < 6) return [p, n];
      use.forEach(([x, y]) => { sx += x; sy += y; sxx += x * x; sxy += x * y; });
      const D = m * sxx - sx * sx; if (Math.abs(D) < 1e-6) return [p, n];
      a = (m * sxy - sx * sy) / D; b = (sy - a * sx) / m;
      use = pts.filter(([x, y]) => Math.abs(y - a * x - b) < 3 - it * .5);
    }
    const at = s => [p[0] + ux * s - uy * (a * s + b), p[1] + uy * s + ux * (a * s + b)];
    return [at(0), at(len)];
  });
  const r = q.map((p, i) => { const a = L[(i + 3) % 4], b = L[i], x = lineX(a[0], a[1], b[0], b[1]); return x && Math.hypot(x[0] - p[0], x[1] - p[1]) < 16 ? x : p; });
  return r;
}

/* ---------- Nắn phẳng ---------- */
function homography(from, to) { // giải hệ 8 ẩn: to -> from
  const A = [];
  for (let i = 0; i < 4; i++) {
    const [x, y] = to[i], [u, v] = from[i];
    A.push([x, y, 1, 0, 0, 0, -u * x, -u * y, u], [0, 0, 0, x, y, 1, -v * x, -v * y, v]);
  }
  for (let i = 0; i < 8; i++) {
    let p = i; for (let r = i + 1; r < 8; r++) if (Math.abs(A[r][i]) > Math.abs(A[p][i])) p = r;
    [A[i], A[p]] = [A[p], A[i]]; const d = A[i][i] || 1e-12;
    for (let c = i; c < 9; c++) A[i][c] /= d;
    for (let r = 0; r < 8; r++) if (r !== i) { const f = A[r][i]; if (f) for (let c = i; c < 9; c++) A[r][c] -= f * A[i][c]; }
  }
  return A.map(r => r[8]);
}
// Tỉ lệ dài/rộng thật của tờ giấy. Chụp nghiêng làm một chiều bị ngắn lại, đo thẳng trên ảnh sẽ ra trang méo.
// Coi tâm ảnh là tâm ống kính; tiêu cự tự suy từ 4 góc, không suy được thì lấy mức thường gặp của điện thoại.
function trueRatio(q, W, H) {
  const P = q.map(p => [p[0] - W / 2, p[1] - H / 2]), m = homography(P, [[0, 0], [1, 0], [1, 1], [0, 1]]), M = Math.max(W, H);
  const [a, b, , d, e, , g, h] = m; let f = M * .75;
  if (Math.abs(g * h) > 1e-4) { const t = Math.sqrt(-(a * b + d * e) / (g * h)); if (t > M * .5 && t < M * 2.5) f = t; }
  return Math.hypot(b / f, e / f, h) / (Math.hypot(a / f, d / f, g) || 1e-9);
}
function warp(src, quad) {
  const W = src.width, H = src.height, q = quad.map(p => [p[0] * W, p[1] * H]);
  const D = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
  let w = Math.max(D(q[0], q[1]), D(q[3], q[2])), h = Math.max(D(q[0], q[3]), D(q[1], q[2]));
  const t = trueRatio(q, W, H), o0 = h / w; if (t > o0 * .6 && t < o0 * 1.7) t > o0 ? h = w * t : w = h / t;
  const r = Math.max(w, h) / Math.min(w, h), A4 = Math.SQRT2;
  if (r > 1.3 && r < 1.52) { if (h >= w) w > h / A4 ? h = w * A4 : w = h / A4; else h > w / A4 ? w = h * A4 : h = w / A4; }
  const k = Math.min(1, 2800 / Math.max(w, h)); w = Math.max(8, Math.round(w * k)); h = Math.max(8, Math.round(h * k));
  const m = homography(q, [[0, 0], [w, 0], [w, h], [0, h]]);
  const s = ctx(src).getImageData(0, 0, W, H).data, c = mk(w, h), x = ctx(c), im = x.createImageData(w, h), o = im.data;
  for (let y = 0, j = 0; y < h; y++) for (let xx = 0; xx < w; xx++, j += 4) {
    const z = m[6] * xx + m[7] * y + 1;
    let u = (m[0] * xx + m[1] * y + m[2]) / z, v = (m[3] * xx + m[4] * y + m[5]) / z;
    u = u < 0 ? 0 : u > W - 1.001 ? W - 1.001 : u; v = v < 0 ? 0 : v > H - 1.001 ? H - 1.001 : v;
    const x0 = u | 0, y0 = v | 0, fx = u - x0, fy = v - y0, p = (y0 * W + x0) * 4, n = p + W * 4;
    const a = (1 - fx) * (1 - fy), b = fx * (1 - fy), e = (1 - fx) * fy, f = fx * fy;
    o[j] = s[p] * a + s[p + 4] * b + s[n] * e + s[n + 4] * f;
    o[j + 1] = s[p + 1] * a + s[p + 5] * b + s[n + 1] * e + s[n + 5] * f;
    o[j + 2] = s[p + 2] * a + s[p + 6] * b + s[n + 2] * e + s[n + 6] * f; o[j + 3] = 255;
  }
  x.putImageData(im, 0, 0); return c;
}

/* ---------- Làm thẳng dòng chữ ---------- */
function skew(src) { // trả về góc (độ) cần xoay thêm, 0 nếu không chắc
  const c = shrink(src, 900), W = c.width, H = c.height, d = ctx(c).getImageData(0, 0, W, H).data;
  const g = new Float32Array(W * H); for (let i = 0, j = 0; i < g.length; i++, j += 4) g[i] = d[j] * .3 + d[j + 1] * .59 + d[j + 2] * .11;
  const bg = blur3(g, W, H, 1), px = [], py = [], mx = W * .05, my = H * .05;
  const S = W + 1, I = new Float64Array(S * (H + 1));
  for (let y = 0; y < H; y++) { let r = 0; for (let x = 0; x < W; x++) { r += g[y * W + x]; I[(y + 1) * S + x + 1] = I[y * S + x + 1] + r; } }
  for (let y = my | 0; y < H - my; y++) for (let x = mx | 0; x < W - mx; x++) {
    const x0 = Math.max(0, x - 14), x1 = Math.min(W, x + 15), y0 = Math.max(0, y - 14), y1 = Math.min(H, y + 15);
    const m = (I[y1 * S + x1] - I[y0 * S + x1] - I[y1 * S + x0] + I[y0 * S + x0]) / ((x1 - x0) * (y1 - y0));
    if (bg[y * W + x] < m * .82) { px.push(x - W / 2); py.push(y); }
  }
  if (px.length < 400) return 0;
  const st = Math.max(1, Math.floor(px.length / 40000)), B = new Float32Array(H * 2 + 40);
  const score = deg => {
    B.fill(0); const t = Math.tan(deg * Math.PI / 180);
    for (let i = 0; i < px.length; i += st) { const y = py[i] + px[i] * t + H / 2, f = y | 0; B[f] += 1 - (y - f); B[f + 1] += y - f; }
    let s = 0; for (let i = 1; i < B.length; i++) { const e = B[i] - B[i - 1]; s += e * e; } return s;
  };
  let b = 0, bs = -1, tot = 0, n = 0;
  for (let a = -10; a <= 10.01; a += .5) { const s = score(a); tot += s; n++; if (s > bs) { bs = s; b = a; } }
  const conf = bs / (tot / n);
  for (const step of [.2, .05]) for (let a = b - step * 3, e = b + step * 3.1; a <= e; a += step) { const s = score(a); if (s > bs) { bs = s; b = a; } }
  return conf < 1.35 || Math.abs(b) < .12 || Math.abs(b) > 9.6 ? 0 : +b.toFixed(2);
}
function rotate(src, deg, fill) {
  const r = ((deg % 360) + 360) % 360; if (!r) return src;
  const q = r % 90 === 0, w = src.width, h = src.height, sw = q && r % 180;
  const c = mk(sw ? h : w, sw ? w : h), x = ctx(c); x.fillStyle = fill || '#fff'; x.fillRect(0, 0, c.width, c.height);
  x.imageSmoothingQuality = 'high'; x.translate(c.width / 2, c.height / 2); x.rotate(r * Math.PI / 180); x.drawImage(src, -w / 2, -h / 2); return c;
}

/* ---------- Bộ lọc ---------- */
// ước lượng nền giấy theo lưới ô nhỏ; ô nằm trong hình tô màu hoặc mảng đen được lấp bằng màu giấy xung quanh,
// nếu không thì ruột hình bị coi là giấy và bị tẩy trắng
function background(d, W, H, chs) {
  const S = Math.max(4, Math.round(Math.max(W, H) / 130)), w = Math.ceil(W / S), h = Math.ceil(H / S), n = w * h, rgb = [0, 1, 2].map(() => new Float32Array(n)), lum = new Float32Array(n);
  const top = v => { v.sort((p, q) => p - q); return v[Math.floor((v.length - 1) * .85)]; };
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const X1 = Math.min(W, (x + 1) * S), Y1 = Math.min(H, (y + 1) * S), v = [[], [], [], []];
    for (let yy = y * S; yy < Y1; yy += 2) for (let xx = x * S; xx < X1; xx += 2) { const j = (yy * W + xx) * 4; v[0].push(d[j]); v[1].push(d[j + 1]); v[2].push(d[j + 2]); v[3].push(d[j] * .299 + d[j + 1] * .587 + d[j + 2] * .114); }
    for (let k = 0; k < 3; k++) rgb[k][y * w + x] = top(v[k]); lum[y * w + x] = top(v[3]);
  }
  const pic = pictures(rgb, lum, w, h);
  return chs.map(ch => {
    let a = ch < 0 ? lum : rgb[ch]; if (pic) a = fill(a, pic, w, h);
    // đóng hình thái (giãn rồi co) để lấp nét chữ mà không kéo vùng sáng vào bóng
    for (const up of [1, 1, 0, 0]) { const R = 2, o = new Float32Array(n); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let m = up ? 0 : 1e9; for (let j = -R; j <= R; j++) for (let i = -R; i <= R; i++) { const X = x + i, Y = y + j; if (X >= 0 && Y >= 0 && X < w && Y < h) { const v = a[Y * w + X]; if (up ? v > m : v < m) m = v; } } o[y * w + x] = m; } a = o; }
    return { a: blur3(a, w, h, 2), w, h, S, pic };
  });
}
// ô không phải giấy: khác hẳn tông màu giấy, hoặc tối hẳn so với xung quanh. Bóng đổ giữ nguyên tông màu nên không bị nhầm.
function pictures(rgb, lum, w, h) {
  const n = w * h, m = new Uint8Array(n), st = [], mid = v => v.sort((a, b) => a - b)[v.length >> 1], lim = mid([...lum]), hi = []; for (let i = 0; i < n; i++) if (lum[i] >= lim) hi.push(i);
  const rg = i => (rgb[0][i] + 12) / (rgb[1][i] + 12), bg = i => (rgb[2][i] + 12) / (rgb[1][i] + 12), r0 = mid(hi.map(rg)), b0 = mid(hi.map(bg));
  const ref = morphMax(lum, w, h, 10);
  for (let i = 0; i < n; i++) {
    if (Math.abs(Math.log(rg(i) / r0)) > .26 || Math.abs(Math.log(bg(i) / b0)) > .3) m[i] = 1;
    else if (lum[i] < ref[i] * .38) { m[i] = 1; st.push(i); }
  }
  while (st.length) { // mảng tối lớn: loang vào giữa mảng
    const i = st.pop(), x = i % w; for (const j of [x ? i - 1 : -1, x < w - 1 ? i + 1 : -1, i - w, i + w]) if (j >= 0 && j < n && !m[j] && lum[j] < lum[i] * 1.12) { m[j] = 1; st.push(j); }
  }
  let c = 0; for (let i = 0; i < n; i++) c += m[i]; return c && c < n * .6 ? morph(m, w, h, 1, 1) : null;
}
function morphMax(a, w, h, R) {
  const o = new Float32Array(a.length), p = new Float32Array(a.length);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let v = 0; for (let i = Math.max(0, x - R); i <= Math.min(w - 1, x + R); i++) v = Math.max(v, a[y * w + i]); p[y * w + x] = v; }
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let v = 0; for (let i = Math.max(0, y - R); i <= Math.min(h - 1, y + R); i++) v = Math.max(v, p[i * w + x]); o[y * w + x] = v; }
  return o;
}
function fill(a, m, w, h) { // lan màu giấy từ viền vào trong rồi làm mượt
  const o = a.slice(), done = Uint8Array.from(m, v => 1 - v), all = []; let edge = [];
  for (let i = 0; i < m.length; i++) if (m[i]) edge.push(i);
  while (edge.length) {
    const next = [], set = [];
    for (const i of edge) { const x = i % w; let s = 0, c = 0; for (const j of [x ? i - 1 : -1, x < w - 1 ? i + 1 : -1, i - w, i + w]) if (j >= 0 && j < m.length && done[j]) { s += o[j]; c++; } if (c) set.push([i, s / c]); else next.push(i); }
    if (!set.length) return a; for (const [i, v] of set) { o[i] = v; done[i] = 1; all.push(i); } edge = next;
  }
  for (let t = 0; t < 60; t++) for (const i of all) { const x = i % w; let s = 0, c = 0; for (const j of [x ? i - 1 : -1, x < w - 1 ? i + 1 : -1, i - w, i + w]) if (j >= 0 && j < m.length) { s += o[j]; c++; } o[i] = s / c; }
  return o;
}
function applyFilter(c, mode, dark) { // dark: -50..50, càng lớn chữ càng đậm
  if (mode === 'orig' && !dark) return c;
  const x = ctx(c), W = c.width, H = c.height, im = x.getImageData(0, 0, W, H), d = im.data, N = W * H, gam = Math.pow(2, (dark || 0) / 40);
  if (mode === 'orig') { const L = new Uint8ClampedArray(256); for (let v = 0; v < 256; v++) L[v] = 255 * Math.pow(v / 255, gam); for (let j = 0; j < d.length; j += 4) { d[j] = L[d[j]]; d[j + 1] = L[d[j + 1]]; d[j + 2] = L[d[j + 2]]; } x.putImageData(im, 0, 0); return c; }
  const color = mode === 'magic', chs = color ? [0, 1, 2] : [-1], B = background(d, W, H, chs);
  const LUT = new Uint8ClampedArray(1024); // tỉ số điểm ảnh / nền, 1.0 = trắng giấy
  for (let i = 0; i < 1024; i++) { let t = (i / 800 - .18) / (.9 - .18); t = t < 0 ? 0 : t > 1 ? 1 : t; LUT[i] = 255 * Math.pow(t, 1.15 * gam); }
  const { w, h, S, pic } = B[0], ix = new Int32Array(W), fx = new Float32Array(W);
  for (let X = 0; X < W; X++) { let u = (X + .5) / S - .5; u = Math.max(0, Math.min(w - 1.001, u)); ix[X] = u | 0; fx[X] = u - ix[X]; }
  const g = mode === 'bw' ? new Uint8ClampedArray(N) : null;
  for (let y = 0; y < H; y++) {
    let v = (y + .5) / S - .5; v = Math.max(0, Math.min(h - 1.001, v)); const y0 = v | 0, fy = v - y0, y1 = Math.min(h - 1, y0 + 1);
    for (let X = 0; X < W; X++) {
      const j = (y * W + X) * 4, a0 = ix[X], a1 = Math.min(w - 1, a0 + 1), f = fx[X];
      for (let k = 0; k < B.length; k++) {
        const a = B[k].a, bg = Math.max(28, (a[y0 * w + a0] * (1 - f) + a[y0 * w + a1] * f) * (1 - fy) + (a[y1 * w + a0] * (1 - f) + a[y1 * w + a1] * f) * fy);
        const p = color ? d[j + k] : d[j] * .299 + d[j + 1] * .587 + d[j + 2] * .114, q = Math.min(1023, p / bg * 800 | 0);
        if (color) d[j + k] = LUT[q]; else if (g) g[y * W + X] = Math.min(255, q * .31875); else d[j] = d[j + 1] = d[j + 2] = LUT[q];
      }
    }
  }
  if (g) {
    const S1 = W + 1, I = new Float64Array(S1 * (H + 1));
    for (let y = 0; y < H; y++) { let r = 0; for (let X = 0; X < W; X++) { r += g[y * W + X]; I[(y + 1) * S1 + X + 1] = I[y * S1 + X + 1] + r; } }
    const R = Math.max(12, Math.round(Math.min(W, H) / 40)), T = Math.min(.97, .88 + (dark || 0) * .0018), top = 205 + (dark || 0) * .7;
    for (let y = 0; y < H; y++) { const a = Math.max(0, y - R), b = Math.min(H, y + R + 1); for (let X = 0; X < W; X++) { const l = Math.max(0, X - R), r = Math.min(W, X + R + 1), m = (I[b * S1 + r] - I[a * S1 + r] - I[b * S1 + l] + I[a * S1 + l]) / ((r - l) * (b - a)), v = g[y * W + X], j = (y * W + X) * 4; d[j] = d[j + 1] = d[j + 2] = v < (pic && pic[(y / S | 0) * w + (X / S | 0)] ? 125 : 70) || (v < m * T && v < top) ? 0 : 255; } }
  }
  x.putImageData(im, 0, 0); return c;
}

/* ---------- Làm trọn một trang: cắt, nắn, xoay, lọc, nén. Chạy được cả trong luồng phụ ---------- */
const enc = (c, type, q) => c.convertToBlob ? c.convertToBlob({ type, quality: q }) : new Promise((ok, no) => c.toBlob(b => b ? ok(b) : no(new Error('hết bộ nhớ')), type, q));
async function load(src, max) {
  const im = src instanceof Blob ? await createImageBitmap(src) : src, k = Math.min(1, max / Math.max(im.width, im.height)), c = mk(im.width * k, im.height * k), x = ctx(c);
  x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.imageSmoothingQuality = 'high'; x.drawImage(im, 0, 0, c.width, c.height); if (im.close) im.close(); return c;
}
async function pack(c) { // ảnh đen trắng 1 bit: nét hơn và nhẹ hơn JPEG nhiều lần
  const W = c.width, H = c.height, d = ctx(c).getImageData(0, 0, W, H).data, row = (W + 7) >> 3, a = new Uint8Array(row * H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (d[(y * W + x) * 4] > 127) a[y * row + (x >> 3)] |= 128 >> (x & 7);
  if (typeof CompressionStream === 'undefined') return { bits: a, flate: false };
  return { bits: new Uint8Array(await new Response(new Blob([a]).stream().pipeThrough(new CompressionStream('deflate'))).arrayBuffer()), flate: true };
}
// j: {src, p: {quad, rot, skew, filter, dark}, auto: dò mép, frame: vùng cắt khi không dò được, level: đo góc nghiêng, store: nén lại ảnh nguồn, q: chất lượng, only}
async function process(j) {
  const c = await load(j.src, j.max || 3000), p = { ...j.p }, r = { w: c.width, h: c.height };
  if (j.only === 'detect') return { quad: detect(c) };
  if (j.auto) p.quad = detect(c); if (!p.quad && j.frame) p.quad = j.frame;
  if (j.store) r.blob = await enc(c, 'image/jpeg', .93);
  let f = rotate(p.quad ? warp(c, p.quad) : c, p.rot); if (j.level) p.skew = skew(f); f = applyFilter(rotate(f, p.skew), p.filter, p.dark);
  const bw = p.filter === 'bw', fin = { W: f.width, H: f.height, view: await enc(f, bw ? 'image/png' : 'image/jpeg', .92) };
  if (bw) Object.assign(fin, await pack(f)); else fin.jpg = await enc(f, 'image/jpeg', j.q);
  const t = shrink(f, 280), tb = new Uint8Array(await (await enc(t, 'image/jpeg', .72)).arrayBuffer()); r.thumb = 'data:image/jpeg;base64,' + btoa(Array.from(tb, v => String.fromCharCode(v)).join(''));
  return { ...r, p, fin };
}
return { mk, ctx, shrink, detect, warp, skew, rotate, applyFilter, process };
};
window.Scan = scanCore();

/* Nhiều trang được xử lý cùng lúc trên các nhân CPU; máy không cho dùng luồng phụ thì chạy trên luồng chính như cũ */
window.Pool = (() => {
const cores = navigator.hardwareConcurrency || 2, mem = navigator.deviceMemory || 4, MAX = mem < 3 ? 1 : Math.max(1, Math.min(mem < 6 ? 2 : 4, cores - 1));
let dead = typeof Worker === 'undefined' || typeof OffscreenCanvas === 'undefined', url = '', n = 0; const idle = [], wait = [];
const make = () => {
  if (!url) url = URL.createObjectURL(new Blob([`const S=(${scanCore})();onmessage=async e=>{try{postMessage({r:await S.process(e.data)})}catch(x){postMessage({e:String(x&&x.message||x)})}}`], { type: 'text/javascript' }));
  const w = new Worker(url), w0 = { w, job: null }; n++;
  w.onmessage = e => { const t = w0.job; w0.job = null; idle.push(w0); if (t) e.data.e ? t.no(new Error(e.data.e)) : t.ok(e.data.r); next(); };
  w.onerror = () => { dead = true; const t = w0.job; w0.job = null; if (t) t.no(new Error('luồng phụ lỗi')); for (const q of wait.splice(0)) q.no(new Error('luồng phụ lỗi')); };
  return w0;
};
const next = () => { while (wait.length && (idle.length || n < MAX)) { let w; try { w = idle.pop() || make(); } catch (e) { dead = true; for (const q of wait.splice(0)) q.no(e); return; } w.job = wait.shift(); w.w.postMessage(w.job.j, w.job.tr); } };
const send = (j, tr, first) => new Promise((ok, no) => { wait[first ? 'unshift' : 'push']({ j, tr, ok, no }); next(); });
// j.src là Blob hoặc canvas
async function run(j, first) {
  const canvas = !(j.src instanceof Blob);
  if (!dead) try { const src = canvas ? await createImageBitmap(j.src) : j.src; return await send({ ...j, src }, canvas ? [src] : [], first); } catch (e) { if (!dead) console.warn('Luồng phụ:', e.message); }
  return Scan.process({ ...j, src: canvas ? j.src : await Input.image(j.src, j.max || 3000) });
}
return { run, size: MAX };
})();
