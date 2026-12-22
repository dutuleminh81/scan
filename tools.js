/* CÔNG CỤ: tách file PDF và ghép nhiều hình vào một trang */
window.Tools = A => {
const $ = id => document.getElementById(id);
const tile = (el, label, on) => { const b = document.createElement('button'), s = document.createElement('span'); s.textContent = label; b.append(el, s); b.onclick = on; return b; };
const mark = (b, t) => { let e = b.querySelector('b'); if (!t) { if (e) e.remove(); return; } if (!e) b.append(e = document.createElement('b')); e.textContent = t; };

/* ---------- Tách PDF ---------- */
let buf = null, total = 0, base = '', chosen = new Set(), tok = 0, working = false;
// "1-3, 5, 8-" -> các nhóm số trang tính từ 0
function ranges(t, n) {
  const G = []; for (const part of t.split(/[,;]+/).map(s => s.trim()).filter(Boolean)) {
    const m = /^(\d+)?\s*([-–])?\s*(\d+)?$/.exec(part); if (!m || (!m[1] && !m[3])) throw new Error(`Không hiểu “${part}”. Ví dụ đúng: 1-3, 5, 8-10.`);
    const a = +(m[1] || 1), b = m[3] ? +m[3] : m[2] ? n : a; if (a < 1 || b < 1 || a > n || b > n) throw new Error(`“${part}” nằm ngoài file, file có ${n} trang.`);
    G.push(Array.from({ length: Math.abs(b - a) + 1 }, (_, i) => a - 1 + (b >= a ? i : -i)));
  } return G;
}
function groups() {
  const m = $('sMode').value, all = Array.from({ length: total }, (_, i) => i); let G;
  if (m === 'pick') return chosen.size ? [[...chosen].sort((a, b) => a - b)] : [];
  if (m === 'all') return all.map(i => [i]);
  if (m === 'every') { const k = Math.max(1, Math.floor(+$('sEvery').value) || 1); return Array.from({ length: Math.ceil(total / k) }, (_, i) => all.slice(i * k, i * k + k)); }
  G = ranges($('sRange').value, total); return $('sJoin').checked && G.length ? [G.flat()] : G;
}
function plan() {
  const m = $('sMode').value; $('sR').hidden = $('sJ').hidden = m !== 'range'; $('sE').hidden = m !== 'every'; let G = [], err = '';
  if (buf) try { G = groups(); } catch (e) { err = e.message; }
  [...$('sList').children].forEach((b, i) => { const g = G.map((x, k) => x.includes(i) ? k + 1 : 0).filter(Boolean); b.setAttribute('aria-pressed', g.length > 0); mark(b, g.length ? m === 'pick' ? '✓' : 'File ' + g.join(', ') : ''); });
  $('sGo').disabled = !G.length || working; $('sCur').disabled = !A.pages.length || working; $('sFile').disabled = working;
  if (!working) $('sMsg').textContent = err || (!buf ? 'Chọn file PDF cần tách.' : G.length ? `File có ${total} trang, sẽ tạo ${G.length} file PDF.` : m === 'pick' ? 'Bấm vào các trang muốn lấy.' : `File có ${total} trang. Nhập khoảng trang, ví dụ 1-3, 4-6.`);
  return G;
}
async function openPdf(b, name) {
  const t = ++tok; buf = null; $('sList').textContent = ''; plan(); $('sMsg').textContent = 'Đang mở ' + name + '…'; let doc;
  try {
    await Input.lib('pdf.worker.min.js'); await Input.lib('pdf.min.js'); doc = await pdfjsLib.getDocument({ data: new Uint8Array(b.slice(0)), isEvalSupported: false }).promise;
  } catch (e) { if (t === tok) $('sMsg').textContent = /password/i.test(e.name + e.message) ? 'File PDF có mật khẩu, hãy gỡ mật khẩu rồi tách.' : 'Không đọc được file PDF này.'; return; }
  if (t !== tok) return doc.destroy(); buf = b; total = doc.numPages; base = name.replace(/\.pdf$/i, ''); chosen = new Set(); $('sRange').value = total > 1 ? `1-${Math.ceil(total / 2)}, ${Math.ceil(total / 2) + 1}-${total}` : '1';
  const C = Array.from({ length: total }, (_, i) => { const c = document.createElement('canvas'); c.width = 90; c.height = 127; $('sList').append(tile(c, 'Trang ' + (i + 1), () => { if ($('sMode').value !== 'pick') { $('sMode').value = 'pick'; chosen.clear(); } chosen.has(i) ? chosen.delete(i) : chosen.add(i); plan(); })); return c; }); plan();
  for (let i = 0; i < total && t === tok && $('split').open; i++) try { // hình nhỏ vẽ dần, không phải chờ
    const pg = await doc.getPage(i + 1), v0 = pg.getViewport({ scale: 1 }), v = pg.getViewport({ scale: 240 / Math.max(v0.width, v0.height) }), c = C[i]; c.width = v.width; c.height = v.height; await pg.render({ canvasContext: c.getContext('2d'), viewport: v }).promise; pg.cleanup(); await Input.pause();
  } catch (_) { }
  doc.destroy();
}
for (const b of document.querySelectorAll('[data-split]')) b.onclick = () => { if (A.busy()) return A.msg('Đang xử lý, chờ xong rồi tách.'); $('split').showModal(); plan(); };
$('sFile').onclick = () => $('sIn').click(); $('sIn').onchange = async e => { const f = e.target.files[0]; e.target.value = ''; if (f) openPdf(await f.arrayBuffer(), f.name); };
$('split').addEventListener('dragover', e => e.preventDefault()); $('split').addEventListener('drop', async e => { e.preventDefault(); const f = [...e.dataTransfer.files].find(f => /\.pdf$/i.test(f.name)); if (f && !working) openPdf(await f.arrayBuffer(), f.name); });
$('sCur').onclick = async () => { working = true; plan(); $('sMsg').textContent = 'Đang tạo PDF từ các trang đang mở…'; let b = null; await A.job(async () => { b = await A.makePdf('Scan'); A.msg(''); }); working = false; plan(); if (b) openPdf(await b.arrayBuffer(), ($('name').value.trim() || 'Scan') + '.pdf'); else $('sMsg').textContent = $('msg').textContent; };
for (const id of ['sMode', 'sRange', 'sEvery', 'sJoin']) $(id).oninput = plan; $('sX').onclick = () => $('split').close(); $('split').onclose = () => { tok++; buf = null; $('sList').textContent = ''; };
const label = g => { const o = []; for (let i = 0; i < g.length; i++) { let j = i; while (j + 1 < g.length && g[j + 1] === g[j] + 1) j++; o.push(j > i ? `${g[i] + 1}-${g[j] + 1}` : g[i] + 1); i = j; } const s = o.join('_'); return s.length > 40 ? `${g.length}_trang` : s; };
$('sGo').onclick = async () => {
  const G = plan(), nm = base.replace(/[\\/:*?"<>|\x00-\x1f]/g, ' ').trim() || 'PDF', b = buf; if (!G.length) return; working = true; plan(); let ok = false;
  await A.job(async () => {
    const L = await Out.split(b, G, async n => { if (A.stopped()) throw new Error('đã dừng theo yêu cầu'); A.prog(n / G.length); $('sMsg').textContent = `Đã tách ${n}/${G.length} file…`; await Input.pause(); }), used = {};
    await A.saveMany(L.map((blob, i) => { let k = `${nm}_trang_${label(G[i])}`; used[k] = (used[k] || 0) + 1; if (used[k] > 1) k += ` (${used[k]})`; return { name: k + '.pdf', blob, count: G[i].length }; }), nm + '_da_tach'); ok = true;
  });
  working = false; plan(); $('sMsg').textContent = $('msg').textContent; if (ok) $('split').close();
};

/* ---------- Ghép hình ---------- */
let order = [], mt = 0; // các trang được chọn, theo thứ tự bấm
// vẽ các hình vào một canvas; size: bề ngang của khổ A4 đứng tính bằng điểm ảnh
function compose(L, lay, paper, gap, size) {
  const n = L.length, cols = lay === 0 ? n : Math.min(n, lay), rows = Math.ceil(n / cols), u = size / 1654; gap *= u; let W, H, cw, ch, hs, m = paper === 'fit' ? 0 : 60 * u, c;
  const R = Array.from({ length: rows }, (_, r) => L.slice(r * cols, r * cols + cols));
  if (paper === 'fit') { // các hình cùng hàng cao bằng nhau, mọi hàng rộng bằng nhau
    W = size * (lay === 0 ? Math.min(n, 3) : cols > 1 ? 1.4 : 1); const full = R[0]; hs = R.map(r => { const q = r.length < full.length ? full.length / r.length : 1; return (W - gap * (r.length - 1)) / (r.reduce((s, i) => s + i.width / i.height, 0) * q); });
    H = hs.reduce((a, b) => a + b, 0) + gap * (rows - 1); const k = Math.min(1, 6 * size / H); if (k < 1) { W *= k; H *= k; gap *= k; hs = hs.map(h => h * k); }
  } else { [W, H] = paper === 'l' ? [size * Math.SQRT2, size] : [size, size * Math.SQRT2]; cw = (W - 2 * m - gap * (cols - 1)) / cols; ch = (H - 2 * m - gap * (rows - 1)) / rows; }
  c = Scan.mk(W, H); const x = Scan.ctx(c); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.imageSmoothingQuality = 'high'; let y = m;
  R.forEach((r, j) => {
    let X = m; if (paper === 'fit') { for (const i of r) { const w = i.width / i.height * hs[j]; x.drawImage(i, X, y, w, hs[j]); X += w + gap; } y += hs[j] + gap; }
    else { X = m + (cols - r.length) * (cw + gap) / 2; for (const i of r) { const k = Math.min(cw / i.width, ch / i.height), w = i.width * k, h = i.height * k; x.drawImage(i, X + (cw - w) / 2, y + (ch - h) / 2, w, h); X += cw + gap; } y += ch + gap; }
  }); return c;
}
const opts = () => [+$('mLay').value, $('mPaper').value, +$('mGap').value];
async function preview() {
  const t = ++mt; [...$('mList').children].forEach((b, i) => { const k = order.indexOf(A.pages[i]); b.setAttribute('aria-pressed', k >= 0); mark(b, k >= 0 ? k + 1 : ''); });
  $('mGo').disabled = order.length < 2; $('mMsg').textContent = order.length < 2 ? 'Bấm chọn từ 2 hình, theo thứ tự muốn ghép.' : `Ghép ${order.length} hình thành 1 trang.`;
  const L = await Promise.all(order.map(async p => { const i = new Image(); i.src = p.thumb; await i.decode(); return i; })); if (t !== mt) return;
  const v = $('mCv'), c = L.length ? compose(L, ...opts(), 500) : Scan.mk(500, 707); v.width = c.width; v.height = c.height; v.getContext('2d').drawImage(c, 0, 0);
}
$('bMerge').onclick = () => {
  if (A.busy() || !A.pages.length) return; order = A.pages.length <= 4 ? A.pages.slice() : []; $('mList').textContent = '';
  A.pages.forEach((p, i) => { const im = new Image(); im.src = p.thumb; im.alt = ''; $('mList').append(tile(im, `${i + 1}. ${p.name}`, () => { const k = order.indexOf(p); k >= 0 ? order.splice(k, 1) : order.push(p); preview(); })); }); $('merge').showModal(); preview();
};
for (const id of ['mLay', 'mPaper', 'mGap']) $(id).oninput = preview; $('mX').onclick = () => $('merge').close();
$('mGo').onclick = () => {
  const L = order.slice(), o = opts(), del = $('mDel').checked; $('merge').close();
  A.job(async () => {
    A.msg(`Đang ghép ${L.length} hình…`); const I = []; for (const p of L) { const c = await A.build(p), k = Scan.shrink(c, L.length > 4 ? 1600 : 2400); I.push(k); A.prog(I.length / (L.length + 1)); }
    const at = Math.min(...L.map(p => A.pages.indexOf(p))), p = await A.addCanvas(compose(I, ...o, 1654), `Ghép ${L.length} hình`);
    A.pages.splice(A.pages.indexOf(p), 1); A.pages.splice(at, 0, p); if (del) A.drop(L, `Đã ghép và bỏ ${L.length} hình gốc.`); A.select(p); A.msg(`Đã ghép ${L.length} hình thành một trang.`);
  });
};
return { ranges, compose };
};
