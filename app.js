/* GIAO DIỆN. Mỗi trang chỉ giữ ảnh nén (blob); ảnh đầy đủ được dựng lại khi cần, nên nhiều trang vẫn nhẹ máy. */
(async () => {
const $ = id => document.getElementById(id), S = Ocr.store, coarse = matchMedia('(pointer:coarse)').matches;
const pages = []; // {id,name,tag,blob,w,h,quad,rot,skew,filter,dark,words,ocr,text,ai,thumb,src}; src: các trang cùng một file có chung số
let sel = -1, uid = 0, busy = false, stopNow = false, crop = null, zoom = false, undo = null, viewTok = 0;
const cur = () => pages[sel], msg = (t, err) => { $('sent').hidden = true; $('msg').textContent = t; $('msg').className = err ? 'err' : ''; }, prog = p => $('bar').style.width = Math.round(p * 100) + '%';

/* ---------- Lưu tạm để mở lại không mất trang ---------- */
let dbp = null; const db = () => dbp || (dbp = new Promise((ok, no) => { const r = indexedDB.open('scan-tai-lieu', 1); r.onupgradeneeded = () => { r.result.createObjectStore('blob'); r.result.createObjectStore('meta'); }; r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); }));
const tx = async (st, fn, mode) => { const d = await db(); return new Promise((ok, no) => { const t = d.transaction(st, mode || 'readwrite'), r = fn(t.objectStore(st)); t.oncomplete = () => ok(r && r.result); t.onerror = () => no(t.error); }); };
let svT = 0; const keep = () => { clearTimeout(svT); svT = setTimeout(async () => { try { await tx('meta', s => s.put({ uid, pages: pages.map(({ blob, ...m }) => m) }, 'v1')); const ids = new Set(pages.map(p => p.id).concat(undo ? undo.map(u => u.p.id) : [])), all = await tx('blob', s => s.getAllKeys(), 'readonly'); for (const k of all) if (!ids.has(k)) await tx('blob', s => s.delete(k)); for (const k of fins.keys()) if (!ids.has(k)) fins.delete(k); } catch (_) { } }, 500); };
async function restore() {
  try { const m = await tx('meta', s => s.get('v1'), 'readonly'); if (!m || !m.pages.length) return; uid = m.uid; for (const p of m.pages) { const b = await tx('blob', s => s.get(p.id), 'readonly'); if (b) pages.push({ ...p, blob: b }); } if (pages.length) { sel = 0; refresh(); msg(`Đã mở lại ${pages.length} trang của lần trước.`); } } catch (_) { }
}

/* ---------- Dựng ảnh từng trang ---------- */
// Mỗi trang chỉ xử lý một lần (trong luồng phụ): kết quả đã nén dùng chung cho xem trước, nhận dạng chữ và xuất PDF
const cache = new Map(), fins = new Map(), jobs = new Map(), qual = () => +$('qual').value, geo = p => [p.id, JSON.stringify(p.quad), p.rot, p.skew].join('|'), keyOf = p => [geo(p), p.filter, p.dark].join('|');
const look = p => ({ quad: p.quad, rot: p.rot, skew: p.skew, filter: p.filter, dark: p.dark });
const done = (p, res) => fins.set(p.id, { k: keyOf(p) + '|' + qual(), res });
function made(p) { // -> {fin, thumb}
  const e = fins.get(p.id); if (e && e.k === keyOf(p) + '|' + qual()) return e.res;
  const res = Pool.run({ src: p.blob, p: look(p), q: qual() }); done(p, res); res.catch(() => { if (fins.get(p.id)?.res === res) fins.delete(p.id); }); return res;
}
async function build(p) {
  const k = keyOf(p); if (cache.has(k)) { const c = cache.get(k); cache.delete(k); cache.set(k, c); return c; }
  const c = await Input.image((await made(p)).fin.view, 1e5); cache.set(k, c); while (cache.size > 3) cache.delete(cache.keys().next().value); return c;
}
async function changed(p, moved = true) { // moved: vị trí chữ đã đổi; chỉ đổi bộ lọc thì giữ chữ đã nhận dạng
  if (moved) { p.ocr = null; if (!p.edited) { p.text = null; p.ai = false; } } p.thumb = (await made(p)).thumb; keep(); later();
}
async function straighten(p) { const r = await Pool.run({ src: p.blob, p: look(p), level: true, q: qual() }); p.skew = r.p.skew; done(p, Promise.resolve(r)); }
const prepare = (src, photo, o = {}) => Pool.run({ src, p: { quad: null, rot: 0, skew: 0, filter: photo ? S.get('scan.filter') || 'magic' : 'orig', dark: 0 }, auto: o.auto ?? (photo && $('auto').checked), frame: o.frame, level: photo && $('auto').checked, store: true, q: qual() });
async function push(r, name, tag, words, src) {
  const p = { id: ++uid, name, tag, src: src || uid, w: r.w, h: r.h, ...r.p, words: words || null, ocr: null, text: null, blob: r.blob, thumb: r.thumb }; done(p, Promise.resolve(r));
  pages.push(p); sel = pages.length - 1; try { await tx('blob', s => s.put(p.blob, p.id)); } catch (_) { } keep(); later(); return p;
}

/* ---------- Nhận dạng chữ ngầm trong lúc người dùng xem trang, để bấm Xuất PDF là có ngay ---------- */
const own = p => p.words && !p.quad && !p.rot && !p.skew; // chữ có sẵn từ Word/PDF chỉ dùng khi trang chưa bị cắt, xoay
function ocrOf(p, onP) {
  const lang = $('lang').value, g = geo(p), k = g + lang, e = jobs.get(p.id); if (e && e.k === k) return e.pr;
  const pr = made(p).then(m => Ocr.read(m.fin.view, lang, onP)).then(r => { if (geo(p) === g && $('lang').value === lang) { p.ocr = r.words; p.bad = false; if (!p.text) p.text = reflow(r.text); keep(); } return r.words; }).finally(() => { if (jobs.get(p.id)?.pr === pr) jobs.delete(p.id); });
  jobs.set(p.id, { k, pr }); return pr;
}
let laT = 0; const later = () => { clearTimeout(laT); laT = setTimeout(() => {
  if (busy || crop || $('cam').open || !$('ocr').checked) return; // xong việc đang làm sẽ gọi lại
  for (const p of pages) { if (jobs.size >= Ocr.size) break; if (own(p) || p.ocr || p.bad || jobs.has(p.id)) continue; ocrOf(p).then(() => { if (!busy && !crop) { list(); text(); } }, () => { p.bad = true; }).finally(later); }
}, 500); };
const isImg = f => !/\.(docx?|pdf)$/i.test(f.name) && (f.type.startsWith('image/') || /\.(jpe?g|png|webp|bmp|gif|heic|heif)$/i.test(f.name));
async function add(files) {
  files = [...files]; if (!files.length) return; if (busy) return msg('Đang xử lý, chờ xong rồi thêm tiếp.'); start(); const notes = [], n0 = pages.length, ready = [];
  for (let i = 0; i < files.length; i++) {
    const f = files[i], src = uid + 1; if (stopNow) break; prog(i / files.length); const on = async r => { await push(await prepare(r.canvas, false), r.name, r.tag, r.words, src); refresh(); };
    for (let k = i; k < files.length && k < i + Pool.size + 1; k++) if (!ready[k] && isImg(files[k])) { ready[k] = prepare(files[k], true); ready[k].catch(() => { }); } // xử lý trước vài ảnh kế tiếp
    try {
      if (/\.docx?$/i.test(f.name) || /wordprocessingml|msword/.test(f.type)) { const n = await Input.docx(f, on, msg); if (n) notes.push(n); }
      else if (/\.pdf$/i.test(f.name) || f.type === 'application/pdf') await Input.pdf(await f.arrayBuffer(), f.name.replace(/\.pdf$/i, ''), 'PDF', on, msg);
      else if (ready[i]) { msg(`Đang xử lý ảnh ${i + 1}/${files.length}`); const r = await ready[i]; ready[i] = 1; await push(r, f.name.replace(/\.\w+$/, ''), ''); }
      else notes.push('Bỏ qua ' + f.name + ': loại file không hỗ trợ.');
    } catch (e) { console.error(e); notes.push(`Không đọc được ${f.name}: ${e.message}.`); }
    refresh();
  }
  end(); const k = pages.length - n0; msg(notes.length ? notes.join(' ') : `Đã thêm ${k} trang.`, notes.length);
}
const start = () => { busy = true; stopNow = false; document.body.classList.add('busy'); prog(.02); }, end = () => { busy = false; document.body.classList.remove('busy'); prog(0); refresh(); later(); };
async function job(fn) { if (busy) return; start(); try { await fn(); } catch (e) { console.error(e); if (e.needKey) { $('dlg').showModal(); msg('Nhập khóa API để dùng AI đọc công thức.'); } else msg('Lỗi: ' + (e.message || e.code || e), true); } finally { end(); } }

/* ---------- Vẽ màn hình ---------- */
const LB = { WORD: 'Word', PDF: 'PDF', CAM: 'Camera', GHEP: 'Ghép' };
const mates = p => pages.filter(q => p && p.src && q.src === p.src);
const turn = (p, d) => job(async () => { p.rot = (p.rot + d + 360) % 360; await changed(p); msg(''); });
function list() {
  const L = $('list'); L.textContent = ''; pages.forEach((p, i) => {
    const box = document.createElement('div'), b = document.createElement('button'); box.className = 'pgw'; b.className = 'pg'; b.draggable = !coarse; if (i === sel) b.setAttribute('aria-current', 'true');
    const im = new Image(); im.src = p.thumb; im.alt = ''; im.draggable = false; const s = document.createElement('span'); s.textContent = `${i + 1}. ${p.name}`; b.append(im, s); b.title = p.name;
    const t = [LB[p.tag], p.ai ? 'AI' : p.ocr ? 'OCR' : ''].filter(Boolean).join(' · '); if (t) { const e = document.createElement('i'); e.textContent = t; b.append(e); }
    b.onclick = () => { if (busy && crop) return; crop = null; sel = i; refresh(); }; b.ondragstart = e => { e.dataTransfer.setData('text/x-page', i); e.dataTransfer.effectAllowed = 'move'; };
    b.ondragover = e => { if ([...e.dataTransfer.types].includes('text/x-page')) { e.preventDefault(); e.stopPropagation(); b.classList.add('over'); } }; b.ondragleave = () => b.classList.remove('over');
    b.ondrop = e => { const f = e.dataTransfer.getData('text/x-page'); if (f === '') return; e.preventDefault(); e.stopPropagation(); const [m] = pages.splice(+f, 1); pages.splice(i, 0, m); sel = i; keep(); refresh(); };
    const mini = (cls, label, ch, fn) => { const x = document.createElement('button'); x.className = 'mini ' + cls; x.textContent = ch; x.title = label; x.setAttribute('aria-label', `${label} ${i + 1}`); x.disabled = busy || !!crop; x.onclick = fn; return x; };
    box.append(b, mini('del', 'Xóa trang', '✕', () => { if (!busy) drop([p], `Đã xóa trang ${i + 1}.`); }), mini('rot', 'Xoay trang', '↻', () => { if (!busy) { sel = i; turn(p, 90); } })); L.append(box);
  });
}
function refresh() {
  const L = $('list'), has = pages.length > 0; if (sel >= pages.length) sel = pages.length - 1; if (has && sel < 0) sel = 0;
  document.body.classList.toggle('empty', !has); document.body.classList.toggle('cropping', !!crop); list();
  const c = L.children[sel]; if (c) { const a = L.getBoundingClientRect(), r = c.getBoundingClientRect(); if (r.top < a.top || r.bottom > a.bottom) L.scrollTop += r.top - a.top - 20; if (r.left < a.left || r.right > a.right) L.scrollLeft += r.left - a.left - 20; }
  for (const e of document.querySelectorAll('[data-need]')) e.disabled = !has || busy; for (const id of ['bUp', 'bDn']) $(id).disabled = busy || (id === 'bUp' ? sel <= 0 : sel >= pages.length - 1);
  const p = cur(), n = mates(p).length; $('bDelF').hidden = n < 2; $('bDelF').textContent = `Xóa cả file (${n} trang)`;
  if (p) { $('filter').value = p.filter; $('dark').value = p.dark; $('ang').value = p.skew; $('count').textContent = `Trang ${sel + 1}/${pages.length}`; } show(); text();
}
async function show() {
  const tok = ++viewTok, p = cur(), v = $('view'); if (!p) { full = null; v.width = v.height = 0; return; }
  let c; try { c = crop ? Scan.rotate(await Input.image(p.blob, 1800), p.rot) : await build(p); } catch (e) { return msg('Không mở được trang: ' + e.message, true); }
  if (tok !== viewTok) return; full = c; v.classList.toggle('zoom', zoom && !crop); fit(); if (crop) handles();
}
let full = null; // ảnh đầy đủ của trang đang xem; khung xem chỉ vẽ đúng độ phân giải màn hình để nét mảnh không bị mất
function fit() {
  const v = $('view'), s = $('stage'); if (!full || !cur()) return; const pad = 28, W = full.width, H = full.height, k = zoom && !crop ? Math.max(1, (s.clientWidth - pad) / W) : Math.min(1, (s.clientWidth - pad) / W, (s.clientHeight - pad) / H);
  if (k <= 0) return; $('paper').style.width = W * k + 'px'; $('paper').style.height = H * k + 'px'; const m = Math.min(1, k * (devicePixelRatio || 1)), w = Math.max(1, Math.round(W * m)), h = Math.max(1, Math.round(H * m));
  v.width = w; v.height = h; const x = v.getContext('2d'); let src = full; while (src.width > w * 2) src = Scan.shrink(src, Math.max(src.width, src.height) / 2); x.imageSmoothingQuality = 'high'; x.drawImage(src, 0, 0, w, h);
}
new ResizeObserver(() => { fit(); if (crop) handles(); }).observe($('stage'));

/* ---------- Kéo 4 góc ---------- */
const toView = ([x, y], r) => r === 90 ? [1 - y, x] : r === 180 ? [1 - x, 1 - y] : r === 270 ? [y, 1 - x] : [x, y], toSrc = (q, r) => toView(q, (360 - r) % 360), R = p => ((p.rot % 360) + 360) % 360;
const FULL = [[0, 0], [1, 0], [1, 1], [0, 1]];
function handles() {
  const s = $('quad'), w = $('paper').clientWidth, h = $('paper').clientHeight, r = R(cur()), P = crop.map(p => toView(p, r)).map(([x, y]) => [x * w, y * h]);
  s.setAttribute('viewBox', `0 0 ${w} ${h}`); $('shade').setAttribute('d', `M0 0H${w}V${h}H0Z M${P.map(p => p.join(' ')).join('L')}Z`); $('edge').setAttribute('d', `M${P.map(p => p.join(' ')).join('L')}Z`);
  [...s.querySelectorAll('g')].forEach((g, i) => g.setAttribute('transform', `translate(${P[i]})`));
}
[...$('quad').querySelectorAll('g')].forEach((g, i) => {
  const move = e => { const b = $('paper').getBoundingClientRect(), q = [Math.min(1, Math.max(0, (e.clientX - b.left - g.dx) / b.width)), Math.min(1, Math.max(0, (e.clientY - b.top - g.dy) / b.height))]; crop[i] = toSrc(q, R(cur())); handles(); loupe(q, e); };
  g.onpointerdown = e => { e.preventDefault(); g.setPointerCapture(e.pointerId); const b = $('paper').getBoundingClientRect(), q = toView(crop[i], R(cur())); g.dx = e.clientX - b.left - q[0] * b.width; g.dy = e.clientY - b.top - q[1] * b.height; g.onpointermove = move; move(e); };
  g.onpointerup = g.onpointercancel = () => { g.onpointermove = null; $('loupe').hidden = true; };
});
function loupe([x, y], e) { // kính lúp để đặt góc chính xác, nhất là trên điện thoại
  const l = $('loupe'), v = full, n = 120, z = v.width / $('paper').clientWidth / 2; l.hidden = false; l.style.left = e.clientX < innerWidth / 2 ? 'auto' : '12px'; l.style.right = e.clientX < innerWidth / 2 ? '12px' : 'auto';
  const c = l.getContext('2d'); c.fillStyle = '#222'; c.fillRect(0, 0, n, n); c.drawImage(v, x * v.width - n / 2 * z, y * v.height - n / 2 * z, n * z, n * z, 0, 0, n, n); c.strokeStyle = '#e2401f'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(n / 2, 0); c.lineTo(n / 2, n); c.moveTo(0, n / 2); c.lineTo(n, n / 2); c.stroke();
}
$('bCrop').onclick = () => { if (!cur() || busy) return; crop = (cur().quad || FULL).map(p => p.slice()); refresh(); msg('Kéo 4 góc vào đúng mép giấy rồi bấm Xong.'); };
$('cAuto').onclick = async () => { const { quad: q } = await Pool.run({ src: cur().blob, only: 'detect', max: 1600 }, true); if (!crop) return; if (q) { crop = q; handles(); msg('Đã dò được mép giấy.'); } else msg('Không thấy mép giấy rõ ràng, hãy kéo tay 4 góc.'); };
$('cFull').onclick = () => { crop = FULL.map(p => p.slice()); handles(); };
$('cNo').onclick = () => { crop = null; refresh(); msg(''); };
$('cOk').onclick = () => { const p = cur(), full = crop.every((q, i) => Math.hypot(q[0] - FULL[i][0], q[1] - FULL[i][1]) < .004); p.quad = full ? null : crop.map(q => q.slice()); crop = null; job(async () => { await straighten(p); await changed(p); msg('Đã cắt và nắn phẳng trang.'); }); };

/* ---------- Nút chỉnh trang ---------- */
// làm nhiều trang cùng lúc, có thanh tiến độ
async function each(L, fn) { let n = 0; await Promise.all(L.map(async p => { if (stopNow) return; await fn(p); prog(++n / L.length); })); return n; }
$('bL').onclick = () => cur() && turn(cur(), 270); $('bR').onclick = () => cur() && turn(cur(), 90);
$('bRAll').onclick = () => job(async () => { const n = await each(pages, p => { p.rot = (p.rot + 90) % 360; return changed(p); }); msg(`Đã xoay ${n} trang sang phải.`); });
$('ang').oninput = () => { const p = cur(); if (p) $('view').style.transform = `rotate(${$('ang').value - p.skew}deg)`; };
$('ang').onchange = () => { const p = cur(); if (p) job(async () => { p.skew = +$('ang').value; try { await changed(p); } finally { $('view').style.transform = ''; } msg(p.skew ? `Đã nghiêng trang ${p.skew.toLocaleString('vi-VN')}°.` : 'Đã bỏ góc nghiêng.'); }); };
$('bSk').onclick = () => { const p = cur(); if (p) job(async () => { const o = p.skew; await straighten(p); await changed(p); msg(p.skew ? `Đã xoay ${Math.abs(p.skew).toLocaleString('vi-VN')}° cho thẳng dòng.` : o ? 'Đã bỏ góc xoay cũ.' : 'Trang đã thẳng.'); }); };
$('filter').onchange = () => { const p = cur(); if (!p) return; job(async () => { p.filter = $('filter').value; if (!LB[p.tag] || p.tag === 'CAM') S.set('scan.filter', p.filter); await changed(p, false); msg(''); }); };
$('dark').onchange = () => { const p = cur(); if (p) job(async () => { p.dark = +$('dark').value; await changed(p, false); msg(''); }); };
$('bAll').onclick = () => { const { filter, dark } = cur() || {}; job(async () => { await each(pages.filter(p => p.filter !== filter || p.dark !== dark), p => { p.filter = filter; p.dark = dark; return changed(p, false); }); msg(`Đã áp dụng bộ lọc cho ${pages.length} trang.`); }); };
const swap = d => { const j = sel + d; if (busy || j < 0 || j >= pages.length) return; [pages[sel], pages[j]] = [pages[j], pages[sel]]; sel = j; keep(); refresh(); };
$('bUp').onclick = () => swap(-1); $('bDn').onclick = () => swap(1);
let uT = 0; function drop(list, t) { undo = list.map(p => ({ p, i: pages.indexOf(p) })); for (const p of list) pages.splice(pages.indexOf(p), 1); crop = null; $('undoT').textContent = t; $('undo').hidden = false; clearTimeout(uT); uT = setTimeout(() => { undo = null; $('undo').hidden = true; keep(); }, 9000); keep(); refresh(); msg(''); }
$('bDel').onclick = () => { if (cur() && !busy) drop([cur()], 'Đã xóa 1 trang.'); }; $('bDelF').onclick = () => { const L = mates(cur()); if (L.length && !busy) drop(L, `Đã xóa cả file, ${L.length} trang.`); }; $('bClear').onclick = () => { if (pages.length && !busy) drop(pages.slice(), `Đã xóa ${pages.length} trang.`); };
$('bUndo').onclick = () => { if (!undo) return; undo.sort((a, b) => a.i - b.i).forEach(u => pages.splice(u.i, 0, u.p)); sel = undo[0].i; undo = null; $('undo').hidden = true; clearTimeout(uT); keep(); refresh(); };
$('view').onclick = () => { if (!crop) { zoom = !zoom; $('view').classList.toggle('zoom', zoom); fit(); } };
$('bStop').onclick = () => { stopNow = true; msg('Đang dừng…'); };

/* ---------- Chữ nhận dạng ---------- */
function reflow(t) { // nối các dòng bị ngắt do hết khổ giấy thành đoạn văn
  const L = t.split('\n'), max = Math.max(...L.map(l => l.length)), o = []; let long = false;
  for (const l of L) {
    const s = l.trim(), i = o.length - 1, mark = /^(câu|bài|phần|chương|ví dụ|lời giải|[A-ZĐ][.)]|[a-zđ]\)|\d+[.)]|[-–•+*|])/i.test(s);
    if (s && long && !mark && o[i]) o[i] += ' ' + s; else o.push(l); long = max > 50 && s.length > max * .78;
  }
  return o.join('\n');
}
async function wordsOf(p, onP) {
  if (own(p)) { const k = (await made(p)).fin.W / p.w; return k === 1 ? p.words : p.words.map(w => ({ ...w, base: w.base && w.base * k, b: { x0: w.b.x0 * k, x1: w.b.x1 * k, y0: w.b.y0 * k, y1: w.b.y1 * k } })); }
  return p.ocr || ocrOf(p, onP);
}
function join(ws) { // ghép chữ có sẵn thành dòng
  const L = []; for (const w of ws) { const l = L[L.length - 1], m = (w.b.y0 + w.b.y1) / 2, h = w.b.y1 - w.b.y0; if (l && Math.abs(l.m - m) < Math.max(h, l.h) * .55) { l.t += (w.b.x0 - l.x > h * .08 ? ' ' : '') + w.t; l.x = w.b.x1; } else L.push({ m, h, x: w.b.x1, t: w.t }); } return L.map(l => l.t).join('\n');
}
async function textOf(p, onP) { if (!p.text) { const w = await wordsOf(p, onP); if (!p.text) p.text = reflow(join(w)); } return p.text; }
let tab = 'edit';
function text() {
  const p = cur(), T = $('ta'); if (!p) return; const t = p.text || ''; if (document.activeElement !== T) T.value = t; $('ta').hidden = tab !== 'edit' || !t; $('pv').hidden = tab !== 'view' || !t; $('none').hidden = !!t; $('tE').setAttribute('aria-pressed', tab === 'edit'); $('tV').setAttribute('aria-pressed', tab === 'view');
  if (t && tab === 'view') Out.preview(t, $('pv')).catch(e => msg(e.message, true));
}
$('ta').oninput = () => { const p = cur(); p.text = $('ta').value; p.edited = true; keep(); }; $('tE').onclick = () => { tab = 'edit'; text(); }; $('tV').onclick = () => { tab = 'view'; text(); };
$('bText').onclick = () => { document.body.classList.toggle('text'); fit(); };
$('bOcr').onclick = () => { const p = cur(); if (p) job(async () => { document.body.classList.add('text'); msg('Đang nhận dạng chữ…'); p.text = null; p.ocr = null; p.ai = p.edited = false; tab = 'edit'; await textOf(p, prog); keep(); msg(p.text.trim() ? 'Đã nhận dạng xong.' : 'Không thấy chữ trong trang.'); }); };
// AI đọc hai trang một lúc; trang lỗi thì bỏ qua, đọc tiếp trang khác. Trả về các trang chưa đọc được
async function aiRead(L) {
  const Q = L.slice(), bad = []; let n = 0, err = null; msg(`AI đang đọc công thức: 0/${L.length} trang`); prog(.05);
  const one = async () => { while (Q.length && !stopNow) { const p = Q.shift(); try { p.text = await Ocr.math(await build(p), () => stopNow); p.ai = true; p.edited = false; keep(); } catch (e) { if (e.needKey) throw e; console.warn(e.message); bad.push(p); err = e; if (/khóa API|mô hình này không/.test(e.message)) Q.length = 0; } msg(`AI đang đọc công thức: ${++n}/${L.length} trang`); prog(n / L.length); } };
  await Promise.all([one(), one()]); if (L.every(p => !p.ai)) { if (stopNow) throw new Error('đã dừng theo yêu cầu'); if (err) throw err; } return L.filter(p => !p.ai);
}
const nums = L => L.map(p => pages.indexOf(p) + 1).join(', ');
const ai = L => L.length ? job(async () => { document.body.classList.add('text'); L.forEach(p => { p.ai = false; }); const bad = await aiRead(L); tab = 'view'; msg(bad.length ? `AI đọc được ${L.length - bad.length} trang, chưa đọc được trang ${nums(bad)}. Bấm lại để thử tiếp.` : `AI đã đọc xong ${L.length} trang. Nên soát lại công thức trước khi dùng.`, bad.length); }) : msg('AI đã đọc hết các trang.');
$('bAi').onclick = () => cur() && ai([cur()]); $('bAiAll').onclick = () => ai(pages.filter(p => !p.ai));
$('bCopy').onclick = async () => { try { await navigator.clipboard.writeText(cur().text || ''); msg('Đã chép chữ.'); } catch (_) { $('ta').hidden = false; $('ta').select(); msg('Chữ đã được chọn, giữ để sao chép.'); } };
$('lang').onchange = () => { S.set('scan.lang', $('lang').value); pages.forEach(p => { p.ocr = null; if (!p.ai && !p.edited) p.text = null; }); refresh(); later(); };

/* ---------- Xuất ---------- */
const stamp = () => { const d = new Date(), z = n => String(n).padStart(2, '0'); return `Scan_${d.getFullYear()}${z(d.getMonth() + 1)}${z(d.getDate())}_${z(d.getHours())}${z(d.getMinutes())}${z(d.getSeconds())}`; };
const fname = ext => ($('name').value.trim().replace(/[\\/:*?"<>|\x00-\x1f]/g, ' ').replace(/\s+/g, ' ').replace(/\.(pdf|docx)$/i, '').trim() || stamp()) + ext;
const size = b => b > 1048576 ? (b / 1048576).toLocaleString('vi-VN', { maximumFractionDigits: 1 }) + ' MB' : Math.round(b / 1024) + ' KB';
async function save(name, blob, count = pages.length) { try { await Out.save(name, blob); msg(window.androidApp ? `Đã lưu ${name} (${size(blob.size)}) vào Tải xuống/Scan_PDF.` : `Đã xuất ${name}, ${count} trang, ${size(blob.size)}.` + (window.winApp ? ' Thư mục lưu đang mở.' : window.iosApp ? iosApp.where : '')); if (window.androidApp || window.iosApp) $('sent').hidden = false; } catch (e) { if (e && /declin|cancel|denied/i.test((e.code || '') + (e.message || ''))) msg('Đã hủy lưu file.'); else throw e; } }
async function makePdf(title) { // mọi trang được chuẩn bị song song, đóng gói theo thứ tự
  const L = pages.slice(), N = L.length, useOcr = $('ocr').checked; let n = 0; msg(`Đang chuẩn bị ${N} trang…`);
  const R = L.map(async p => { const [m, words] = await Promise.all([made(p), useOcr ? wordsOf(p) : null]); prog(++n / N); if (!stopNow) msg(`Đã xong ${n}/${N} trang…`); return { ...m.fin, words }; }); R.forEach(x => x.catch(() => { }));
  return Out.pdf({ count: N, a4: $('size').value === 'a4', ocr: useOcr, title, page: async i => { const x = await R[i]; if (stopNow) throw new Error('đã dừng theo yêu cầu'); return x; }, step: i => i % 8 ? null : Input.pause() });
}
$('bPdf').onclick = () => job(async () => { const name = fname('.pdf'), b = await makePdf(name.replace(/\.pdf$/, '')); prog(1); await save(name, b); });
const noAi = () => Ocr.online && $('bAi').hidden;
function askWord() {
  if (busy || !pages.length) return; const left = pages.filter(p => !p.ai && !(p.edited && p.text)).length; $('wAi').disabled = noAi(); $('wAi').checked = !noAi() && S.get('scan.word') !== 'ocr'; $('wOcr').checked = !$('wAi').checked;
  $('wMsg').textContent = !left ? 'AI đã đọc xong mọi trang.' : !Ocr.online && !S.get('scan.key') ? 'Lần đầu dùng AI cần nhập khóa API miễn phí của Google.' : `AI sẽ đọc ${left} trang.`; $('word').showModal();
}
async function toWord(useAi) {
  S.set('scan.word', useAi ? 'ai' : 'ocr'); if (useAi && !Ocr.online && !S.get('scan.key')) { wordNext = true; $('dlg').showModal(); return; }
  await job(async () => {
    let bad = []; if (useAi) { const L = pages.filter(p => !p.ai && !(p.edited && p.text)); if (L.length) bad = await aiRead(L); if (stopNow) throw new Error('đã dừng theo yêu cầu'); }
    msg('Đang lấy chữ các trang…'); await each(pages, p => textOf(p)); if (stopNow) throw new Error('đã dừng theo yêu cầu'); const name = fname('.docx'), b = await Out.word(pages.map(p => p.text || ''), name.replace(/\.docx$/, '')); await save(name, b);
    msg($('msg').textContent + (bad.length ? ` Trang ${nums(bad)} AI chưa đọc được nên công thức có thể sai.` : useAi ? ' Công thức là Equation, bấm vào để sửa.' : ''), bad.length); if (host) $('sent').hidden = false;
  });
}
let wordNext = false, camNext = false; $('bDocx').onclick = askWord; $('wX').onclick = () => $('word').close(); $('wGo').onclick = () => { $('word').close(); toWord($('wAi').checked); };
// nhiều file: app Windows, Android lưu từng file vào thư mục Scan_PDF; trình duyệt tải một file zip
async function saveMany(files, zipName) {
  if (files.length === 1) return save(files[0].name, files[0].blob, files[0].count);
  if (window.androidApp || window.winApp) { for (let i = 0; i < files.length; i++) { prog((i + 1) / files.length); await Out.save(files[i].name, files[i].blob); await Input.pause(150); } return msg(`Đã lưu ${files.length} file PDF vào ${window.androidApp ? 'Tải xuống/Scan_PDF' : 'thư mục Scan_PDF'}.`); }
  if (window.iosApp) { await iosApp.save(files); msg(`Đã tạo ${files.length} file PDF.` + iosApp.where); $('sent').hidden = false; return; }
  await Out.save(zipName + '.zip', await Out.zip(files)); msg(`Đã tách thành ${files.length} file PDF, nằm trong ${zipName}.zip.`);
}
Tools({ pages, select: p => { sel = pages.indexOf(p); keep(); }, job, msg, prog, drop, build, makePdf, saveMany, stopped: () => stopNow, busy: () => busy, addCanvas: async (c, name) => push(await prepare(c, false), name, 'GHEP') });

/* ---------- Thêm file, camera ---------- */
for (const id of ['file', 'file2', 'phone']) $(id).onchange = e => { const f = [...e.target.files]; e.target.value = ''; add(f); };
for (const b of document.querySelectorAll('[data-pick]')) b.onclick = () => $(b.dataset.pick).click(); for (const b of document.querySelectorAll('[data-cam]')) b.onclick = () => { camNext = b.dataset.cam === 'word'; cam(); };
const inside = e => [...(e.dataTransfer?.types || [])].includes('Files'); let deep = 0;
addEventListener('dragenter', e => { if (inside(e) && !document.querySelector('dialog[open]')) { deep++; document.body.classList.add('drag'); } }); addEventListener('dragleave', e => { if (inside(e) && --deep <= 0) { deep = 0; document.body.classList.remove('drag'); } });
addEventListener('dragover', e => e.preventDefault()); addEventListener('drop', e => { e.preventDefault(); deep = 0; document.body.classList.remove('drag'); if (e.dataTransfer.files.length && !document.querySelector('dialog[open]')) add(e.dataTransfer.files); });
addEventListener('paste', e => { const f = [...(e.clipboardData?.files || [])]; if (f.length) { e.preventDefault(); add(f); } });
addEventListener('keydown', e => { if (document.querySelector('dialog[open]') || /INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName) || !cur() || busy) return; if (e.key === 'Escape' && crop) return $('cNo').click(); if (e.key === 'Enter' && crop) { e.preventDefault(); return $('cOk').click(); } if (crop) return; if (e.key === 'Delete') $('bDel').click(); else if (/Arrow(Up|Left)|PageUp/.test(e.key) && sel > 0) { sel--; refresh(); e.preventDefault(); } else if (/Arrow(Down|Right)|PageDown/.test(e.key) && sel < pages.length - 1) { sel++; refresh(); e.preventDefault(); } });
let stream = null, shots = 0, area = null, live = null, camT = 0, tail = Promise.resolve(), waiting = 0; // area: vùng chụp [x0, y0, x1, y1] theo tỉ lệ khung hình; live: mép giấy đang thấy
const camOff = () => { clearTimeout(camT); if (stream) stream.getTracks().forEach(t => t.stop()); stream = null; live = null; };
async function camOn(id) {
  camOff(); const got = await navigator.mediaDevices.getUserMedia({ video: { ...(id ? { deviceId: { exact: id } } : { facingMode: 'environment' }), width: { ideal: 3840 }, height: { ideal: 2160 } }, audio: false }); camOff(); stream = got; $('vid').srcObject = stream;
  const ds = (await navigator.mediaDevices.enumerateDevices()).filter(d => d.kind === 'videoinput'), tr = stream.getVideoTracks()[0]; $('camSel').textContent = ''; ds.forEach((d, i) => $('camSel').add(new Option(d.label || 'Camera ' + (i + 1), d.deviceId))); const t = tr.getSettings().deviceId; if (t) $('camSel').value = t; $('camSel').hidden = ds.length < 2;
  $('torch').hidden = !(tr.getCapabilities && tr.getCapabilities().torch); $('torch').setAttribute('aria-pressed', 'false');
}
function setArea() { // khung mặc định nằm giữa, đúng tỉ lệ A4 hoặc thẻ
  const v = $('vid'), W = v.videoWidth, H = v.videoHeight, m = $('camMode').value; if (!W) return; const r = m === 'card' ? 85.6 / 53.98 : 1 / Math.SQRT2; let w = W * .9, h = w / r; if (h > H * .9) { h = H * .9; w = h * r; }
  area = m === 'all' ? null : [.5 - w / W / 2, .5 - h / H / 2, .5 + w / W / 2, .5 + h / H / 2]; drawArea();
}
const corners = () => area && [[area[0], area[1]], [area[2], area[1]], [area[2], area[3]], [area[0], area[3]]];
function drawArea() {
  const v = $('vid'), W = v.videoWidth || 16, H = v.videoHeight || 9, s = $('camSvg'), path = q => q ? `M${q.map(([x, y]) => `${x * W} ${y * H}`).join('L')}Z` : '', q = corners(), auto = $('camMode').value === 'auto', u = Math.max(W, H) / 100;
  s.setAttribute('viewBox', `0 0 ${W} ${H}`); $('camShade').setAttribute('d', q ? `M0 0H${W}V${H}H0Z ${path(auto && live || q)}` : ''); $('camLive').setAttribute('d', auto ? path(live) : ''); $('camEdge').setAttribute('d', path(q)); $('camEdge').style.opacity = auto && live ? .35 : 1;
  [...s.querySelectorAll('g')].forEach((g, i) => { g.style.display = q ? '' : 'none'; if (q) { g.setAttribute('transform', `translate(${q[i][0] * W} ${q[i][1] * H})`); g.children[0].setAttribute('r', u * 4.5); g.children[1].setAttribute('r', u * 1.3); } });
}
[...$('camSvg').querySelectorAll('g')].forEach((g, i) => {
  g.onpointerdown = e => { e.preventDefault(); g.setPointerCapture(e.pointerId); g.onpointermove = m => {
    const s = $('camSvg'), p = new DOMPoint(m.clientX, m.clientY).matrixTransform(s.getScreenCTM().inverse()), x = Math.min(1, Math.max(0, p.x / $('vid').videoWidth)), y = Math.min(1, Math.max(0, p.y / $('vid').videoHeight));
    if (i === 0 || i === 3) area[0] = Math.min(x, area[2] - .15); else area[2] = Math.max(x, area[0] + .15); if (i < 2) area[1] = Math.min(y, area[3] - .15); else area[3] = Math.max(y, area[1] + .15); drawArea();
  }; };
  g.onpointerup = g.onpointercancel = () => { g.onpointermove = null; };
});
const grab = max => { const v = $('vid'), k = Math.min(1, max / Math.max(v.videoWidth, v.videoHeight)), c = Scan.mk(v.videoWidth * k, v.videoHeight * k), x = Scan.ctx(c); x.imageSmoothingQuality = 'high'; x.drawImage(v, 0, 0, c.width, c.height); return c; };
async function watch() { // dò mép giấy liên tục để người chụp thấy trước vùng sẽ cắt
  if (!stream || !$('cam').open) return; const t = performance.now();
  if ($('camMode').value === 'auto' && $('vid').videoWidth && !waiting) { try { const r = await Pool.run({ src: grab(480), only: 'detect', max: 480 }, true); live = r.quad; } catch (_) { live = null; } drawArea(); }
  if (stream) camT = setTimeout(watch, Math.max(250, (performance.now() - t) * 1.5));
}
async function still() { // camera chỉ cho video nhỏ thì xin ảnh tĩnh đủ nét, miễn là cùng khung hình
  const c = grab(1e5), t = stream && stream.getVideoTracks()[0]; if (Math.min(c.width, c.height) >= 1400 || !window.ImageCapture || !t) return c;
  try { const b = await Promise.race([new ImageCapture(t).takePhoto(), new Promise((_, no) => setTimeout(() => no(new Error('chậm')), 2500))]), im = await Input.image(b, 3000); return im.width > c.width * 1.2 && Math.abs(im.width / im.height - c.width / c.height) < .03 ? im : c; } catch (_) { return c; }
}
async function cam() {
  if (busy) return msg('Đang xử lý, chờ xong rồi chụp.'); if (!navigator.mediaDevices?.getUserMedia) return $('phone').click();
  try { shots = 0; $('camN').textContent = ''; await camOn(); $('cam').showModal(); setArea(); watch(); }
  catch (e) { camOff(); msg(e.name === 'NotFoundError' ? 'Máy này không có camera.' : 'Không mở được camera. Hãy cho phép dùng camera, hoặc chụp bằng điện thoại rồi thêm ảnh.', true); if (coarse && e.name !== 'NotAllowedError') $('phone').click(); }
}
$('vid').onresize = $('vid').onloadedmetadata = setArea; $('camMode').value = S.get('scan.cam') || 'auto'; $('camMode').onchange = () => { S.set('scan.cam', $('camMode').value); live = null; setArea(); };
$('torch').onclick = async () => { const on = $('torch').getAttribute('aria-pressed') !== 'true'; try { await stream.getVideoTracks()[0].applyConstraints({ advanced: [{ torch: on }] }); $('torch').setAttribute('aria-pressed', on); } catch (_) { $('camN').textContent = 'Không bật được đèn.'; } };
$('camOwn').onclick = () => { $('cam').close(); $('phone').click(); }; $('camOwn').hidden = !coarse;
$('camSel').onchange = () => camOn($('camSel').value).then(watch).catch(e => msg('Không mở được camera: ' + e.message, true)); $('camX').onclick = () => $('cam').close();
$('cam').onclose = () => { camOff(); const w = camNext && shots > 0; camNext = false; if (waiting) { start(); tail.then(() => { end(); if (w) askWord(); }); } else { refresh(); later(); if (w) askWord(); } };
$('shot').onclick = async () => { // chụp liên tiếp được, ảnh xử lý phía sau
  if (!$('vid').videoWidth || $('shot').disabled) return; $('shot').disabled = true; const m = $('camMode').value, seen = live, fr = corners();
  try {
    const c = await still(), name = 'Camera ' + new Date().toLocaleTimeString('vi-VN'), r = prepare(c, true, { auto: m === 'auto', frame: m === 'auto' ? seen || fr : fr }); r.catch(() => { }); waiting++; $('camN').textContent = `Đã chụp ${++shots} trang`; $('vid').animate([{ opacity: .2 }, { opacity: 1 }], 220);
    tail = tail.then(async () => { try { await push(await r, name, 'CAM'); refresh(); } catch (e) { $('camN').textContent = 'Lỗi: ' + e.message; msg('Lỗi khi xử lý ảnh chụp: ' + e.message, true); } finally { waiting--; } });
  } catch (e) { $('camN').textContent = 'Lỗi: ' + e.message; } finally { $('shot').disabled = false; }
};

/* ---------- Cài đặt AI (chỉ bản chạy trên máy) ---------- */
$('bKey').hidden = Ocr.online; $('bKey').onclick = () => $('dlg').showModal(); $('key').value = S.get('scan.key');
const fillModels = L => { const old = $('model').value || S.get('scan.model') || Ocr.MODEL; $('model').textContent = ''; for (const [id, name] of L) $('model').add(new Option(name, id)); if (![...$('model').options].some(o => o.value === old)) return old; $('model').value = old; };
{ const m = S.get('scan.model'); fillModels(!m || Ocr.KNOWN.some(k => k[0] === m) ? Ocr.KNOWN : [...Ocr.KNOWN, [m, m]]); }
$('kLoad').onclick = async () => { $('kMsg').textContent = 'Đang kiểm tra…'; try { const m = await Ocr.models($('key').value.trim()); if (!m.length) throw new Error('khóa này không có mô hình đọc được ảnh'); const lost = fillModels(m); $('kMsg').textContent = `Khóa dùng được, có ${m.length} mô hình.` + (lost ? ` Khóa này không có ${lost}, đã chọn ${$('model').value}.` : ''); } catch (e) { $('kMsg').textContent = 'Không dùng được: ' + e.message; } };
$('kSave').onclick = () => { const k = $('key').value.trim(), go = wordNext && k; S.set('scan.key', k); S.set('scan.model', $('model').value); $('dlg').close(); msg('Đã lưu cài đặt AI trên máy này.'); if (go) toWord(true); }; $('kX').onclick = () => $('dlg').close(); $('dlg').onclose = () => { wordNext = false; };
Ocr.ready.then(ok => { if (Ocr.online && !ok) $('bAi').hidden = $('bAiAll').hidden = true; });
if (S.get('scan.lang')) $('lang').value = S.get('scan.lang'); for (const id of ['auto', 'ocr', 'size', 'qual']) { const e = $(id), k = 'scan.' + id, v = S.get(k), c = e.type === 'checkbox'; if (v) c ? e.checked = v === '1' : e.value = v; e.addEventListener('change', () => { S.set(k, c ? (e.checked ? '1' : '0') : e.value); if (id === 'ocr') later(); }); }
const host = window.androidApp || window.iosApp; if (host) { // bản Android, iPhone: mở, gửi file; nhận file chia sẻ từ Zalo, Drive...; phím Back
  $('bOpen').onclick = () => host.send(false); $('bSend').onclick = () => host.send(true);
  const queue = []; let pulling = false;
  window.onShared = async () => {
    queue.push(...JSON.parse(host.shared())); if (pulling) return; pulling = true;
    try { while (queue.length) { while (busy) await Input.pause(300); const L = queue.splice(0), F = []; for (const s of L) { try { const r = await fetch(s.url); if (!r.ok) throw 0; F.push(new File([await r.blob()], s.name, { type: s.type })); } catch (_) { msg('Không mở được file chia sẻ: ' + s.name, true); } } await add(F); } } finally { pulling = false; }
  };
  window.onLeave = () => { if ($('cam').open && stream) $('cam').close(); };
  window.onBack = () => { for (const d of ['dlg', 'word', 'cam', 'split', 'merge']) if ($(d).open) { $(d).close(); return true; } if ($('opt').open) { $('opt').open = false; return true; } if (crop) { $('cNo').click(); return true; } if (document.body.classList.contains('text') && innerWidth <= 800 && cur()) { $('bText').click(); return true; } return false; };
}
if (innerWidth > 1100) document.body.classList.add('text');
refresh(); await restore(); if (window.onShared) window.onShared();
})();
