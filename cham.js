/* CHẤM TRẮC NGHIỆM: màn hình nạp đáp án, chụp liên tiếp nhiều bài, xem lại, xuất bảng điểm.
   Tự gắn nút và hộp thoại vào giao diện nên không phải sửa app.js. */
(() => {
const mk = (html, tag = 'div') => { const d = document.createElement(tag); d.innerHTML = html; return d; }, $ = id => document.getElementById(id);
document.head.append(mk(`
.big{width:min(1080px,calc(100vw - 24px));max-width:none;height:calc(100dvh - 24px);max-height:none}.big[open]{display:grid;grid-template-rows:auto auto auto minmax(0,1fr) auto;gap:12px}.big h2{margin:0;font-size:22px}.big .row{margin:0}
.big p{margin:0;color:var(--dim)}#gKey{display:grid;gap:10px;background:var(--soft);border-radius:10px;padding:12px}#gKey b{font-size:16px}#gKey .bad{color:var(--red);white-space:pre-line;max-height:7em;overflow:auto}
.big input[type=number]{width:74px;min-height:38px;border:1px solid var(--line);border-radius:7px;background:var(--bg);padding:0 8px}.big .row label{gap:6px}
#gMore summary{cursor:pointer;min-height:30px;font-weight:600}#gMore .row{margin-top:8px}
#gWrap{overflow:auto;border:1px solid var(--line);border-radius:8px}#gList{width:100%;border-collapse:collapse;font-variant-numeric:tabular-nums}#gList th{position:sticky;top:0;background:var(--soft);text-align:start;font-weight:600}#gList th,#gList td{padding:9px 10px;border-bottom:1px solid var(--line)}#gList tbody tr{cursor:pointer}#gList tbody tr:hover{background:var(--soft)}#gList td:nth-child(5){font-weight:700;font-size:17px}#gList .n{color:var(--red)}#gList button{all:unset;cursor:pointer;text-decoration:underline;text-underline-offset:3px}#gList button:focus-visible{outline:3px solid light-dark(#0c7a63,#6fd3bb)}
#gNone{padding:18px;max-width:60ch}#gSay{flex:1}#gSay.err{color:light-dark(#a82a11,#ff9a80)}
#gView[open]{grid-template-rows:auto auto minmax(0,1fr) auto}#gInfo{display:flex;flex-wrap:wrap;gap:4px 18px;align-items:baseline}#gInfo b{font-size:22px}#gInfo .n{color:var(--red);flex:1 0 100%}#gBox{overflow:auto;background:var(--bed);border-radius:8px;display:grid;justify-items:center;align-items:start;padding:8px}#gCv{width:100%;max-width:1200px;background:#fff;cursor:pointer}
.key{display:inline-block;width:14px;height:14px;border-radius:50%;border:3px solid;vertical-align:-2px;margin-inline-end:5px}
#gCam{width:min(1100px,calc(100vw - 24px));max-width:none}#gCamBox{position:relative;height:72dvh;background:#000;border-radius:8px;overflow:hidden}#gVid,#gCamSvg{position:absolute;inset:0;width:100%;height:100%}#gVid{object-fit:contain}#gQuad{fill:#2fd19a33;stroke:#2fd19a;stroke-width:5;vector-effect:non-scaling-stroke}#gTip{position:absolute;left:10px;right:10px;top:10px;margin:0 auto;width:fit-content;max-width:calc(100% - 20px);background:#0f1614d9;color:#fff;border-radius:8px;padding:8px 14px;text-align:center;font-size:16px}#gCam .row{flex-wrap:wrap}
#gQr canvas{display:block;width:min(100%,360px);margin:0 auto;image-rendering:pixelated;background:#fff}#gQr{max-height:calc(100dvh - 24px);overflow:auto}#gQr h2{margin:0 0 8px;font-size:20px}#gQrs{display:grid;gap:14px;text-align:center}
@media(max-width:800px){.big{width:100vw;height:100dvh;border-radius:0;margin:0;padding:10px}.big[open]{gap:8px}.big h2{font-size:19px}.big button,.big select{min-height:44px}#gKey{padding:10px;gap:8px}#gKey .row{gap:6px}#gKey button{padding:0 9px;font-size:14px}#gList thead{display:none}#gList tbody tr{display:flex;flex-wrap:wrap;align-items:baseline;gap:2px 14px;padding:10px;border-bottom:1px solid var(--line)}#gList td{border:0;padding:0}#gList td:empty{display:none}#gList td:nth-child(1){min-width:22px;color:var(--dim)}#gList td:nth-child(4)::before{content:"Đề ";color:var(--dim)}#gList td:nth-child(5){margin-inline-start:auto;order:1}#gList td:nth-child(6){flex:1 0 100%;order:2;font-size:14px}#gView button{padding:0 8px;font-size:14px}#gMain .row:nth-of-type(3) button{padding:0 9px}#gCam{width:100vw;height:100dvh;max-height:100dvh;border-radius:0;margin:0;padding:10px}#gCam[open]{display:grid;grid-template-rows:minmax(0,1fr) auto}#gCamBox{height:auto}#gCam button{min-height:46px}#gShot{flex:1 0 100%;order:-1}#gBox.zoom #gCv{width:200%;max-width:none}}
`, 'style'));
document.body.append(...mk(`
<dialog id="gMain" class="big"><div class="row"><h2>Chấm trắc nghiệm</h2><span class="sp"></span><button id="gX">Đóng</button></div>
  <div id="gKey"><div><b id="gK1"></b><p id="gK2"></p><div id="gK3" class="bad" hidden></div></div><details id="gMore"><summary>Nạp, đổi đáp án và in phiếu</summary><div class="row"><button id="gXls">Nạp đáp án Excel</button><button id="gScan">Quét mã QR</button><button id="gTpl">Tải file đáp án mẫu</button><button id="gQrB">Tạo mã QR</button><button id="gForm">Tải phiếu trống</button></div>
  <div class="row"><label>Phần I, mỗi câu <input id="gD1" type="number" min="0.05" max="10" step="0.05"> điểm</label><label>Phần III, mỗi câu <input id="gD3" type="number" min="0.05" max="10" step="0.05"> điểm</label></div></details></div>
  <div class="row"><button id="gGo" class="go">Chụp bài làm</button><button id="gAdd">Thêm ảnh, PDF</button><span class="sp"></span><button id="gClr">Xóa hết bài</button></div>
  <div id="gWrap"><table id="gList"><thead><tr><th>STT</th><th>SBD</th><th>Họ tên</th><th>Mã đề</th><th>Điểm</th><th>Ghi chú</th></tr></thead><tbody></tbody></table><p id="gNone">Chưa có bài nào. Nạp đáp án, bấm Chụp bài làm rồi đưa lần lượt từng phiếu vào khung hình. Mỗi phiếu chụp xong được chấm và lưu ngay trên máy.</p></div>
  <div class="row"><span id="gSay" role="status"></span><button id="gOpen" hidden>Mở</button><button id="gSend" hidden>Gửi</button><button id="gOut" class="go">Xuất Excel</button></div>
  <input id="gInX" type="file" accept=".xlsx" hidden><input id="gInF" type="file" accept="image/*,.pdf" multiple hidden></dialog>
<dialog id="gView" class="big"><div class="row"><button id="gPrev">Bài trước</button><button id="gNext">Bài sau</button><span class="sp"></span><button id="gZoom" aria-pressed="false">Phóng to</button><button id="gDel">Xóa bài</button><button id="gVX">Đóng</button></div>
  <div id="gInfo"></div><div id="gBox"><canvas id="gCv" width="1200" height="1695"></canvas></div>
  <p><span class="key" style="border-color:#0c9a6a"></span>đúng &ensp;<span class="key" style="border-color:#d3301a"></span>sai &ensp;<span class="key" style="border-color:#2b6fd6;border-style:dashed"></span>đáp án đúng &ensp;<span class="key" style="border-color:#e69a00"></span>cần xem. Bấm vào ô tròn để sửa nếu máy đọc sai.</p></dialog>
<dialog id="gCam"><div id="gCamBox"><video id="gVid" autoplay playsinline muted></video><svg id="gCamSvg" preserveAspectRatio="xMidYMid meet"><path id="gQuad"/></svg><div id="gTip" role="status"></div></div>
  <div class="row"><button id="gShot" class="go">Chụp</button><label><input id="gAuto" type="checkbox" checked>Tự chụp khi thấy phiếu</label><button id="gTorch" aria-pressed="false" hidden>Đèn</button><span id="gN" class="sp"></span><button id="gCX">Xong</button></div></dialog>
<dialog id="gQr"><h2>Mã QR đáp án</h2><p>Trên máy khác: mở Chấm trắc nghiệm, bấm Quét mã QR rồi đưa camera vào mã này. Ai quét được mã đều xem được đáp án.</p><div id="gQrs"></div><div class="row"><button id="gQS">Lưu ảnh</button><span class="sp"></span><button id="gQX">Đóng</button></div></dialog>`).children);
{ const b = mk('Chấm trắc nghiệm', 'button'), c = mk('Chấm bài trắc nghiệm', 'button'); b.id = 'bCham'; document.querySelector('header [data-split]').after(b); document.querySelector('#start [data-split]').after(c); b.onclick = c.onclick = open; }

/* ---------- Lưu trên máy ---------- */
let dbp = null; const db = () => dbp || (dbp = new Promise((ok, no) => { const r = indexedDB.open('cham-trac-nghiem', 1); r.onupgradeneeded = () => { r.result.createObjectStore('bai', { keyPath: 'id' }); r.result.createObjectStore('meta'); }; r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); }));
const tx = async (st, fn, mode) => { const d = await db(); return new Promise((ok, no) => { const t = d.transaction(st, mode || 'readwrite'), r = fn(t.objectStore(st)); t.oncomplete = () => ok(r && r.result); t.onerror = t.onabort = () => no(t.error || new Error('máy hết chỗ lưu')); }); };
let key = { d1: .25, d3: .5, de: {}, hs: {} }, list = [], uid = 0, loaded = null, cur = -1; // list: bài đã đọc; phần ảnh nằm trong cơ sở dữ liệu
const put = r => tx('bai', s => s.put(r)), saveKey = () => tx('meta', s => s.put(key, 'dap-an')).catch(() => { });
const load = () => loaded || (loaded = (async () => { try { key = { ...key, ...await tx('meta', s => s.get('dap-an'), 'readonly') }; list = (await tx('bai', s => s.getAll(), 'readonly')).map(slim); uid = Math.max(0, ...list.map(r => r.id)); } catch (e) { say('Không mở được dữ liệu đã lưu: ' + e.message, true); } })());
const slim = ({ sheet, ...r }) => r;
const say = (t, err) => { $('gSay').textContent = t; $('gSay').className = err ? 'err' : ''; $('gOpen').hidden = $('gSend').hidden = true; };

/* ---------- Đọc phiếu trong luồng phụ ---------- */
const reader = (P, mkc, enc) => async j => { // j: {src: ảnh, find: chỉ dò phiếu, max}
  const im = j.src instanceof Blob ? await createImageBitmap(j.src) : j.src, k = Math.min(1, j.max / Math.max(im.width, im.height)), w = Math.round(im.width * k), h = Math.round(im.height * k), c = mkc(w, h), x = c.getContext('2d', { willReadFrequently: true });
  x.imageSmoothingQuality = 'high'; x.drawImage(im, 0, 0, w, h); if (im.close) im.close(); const d = x.getImageData(0, 0, w, h).data;
  if (j.find) { const L = P.find(d, w, h); return L && { n: L.n, q: [[0, 0], [1600, 0], [1600, 2260], [0, 2260]].map(([a, b]) => { const p = P.proj(L.h, a, b); return [p[0] / w, p[1] / h]; }) }; }
  const r = P.read(d, w, h), o = mkc(r.ok ? 1200 : Math.round(w * Math.min(1, 1000 / Math.max(w, h))), r.ok ? 1695 : Math.round(h * Math.min(1, 1000 / Math.max(w, h)))), y = o.getContext('2d');
  if (r.ok) { const m = y.createImageData(1200, 1695); m.data.set(P.sheet(d, w, h, r.h, 1200, 1695)); y.putImageData(m, 0, 0); r.rows = r.rows.map(q => ({ pick: q.pick, doubt: q.doubt, xy: q.xy })); } else y.drawImage(c, 0, 0, o.width, o.height);
  r.sheet = await enc(o); return r;
};
const Doc = (() => {
  const slots = [], wait = []; let dead = typeof Worker === 'undefined' || typeof OffscreenCanvas === 'undefined', url = ''; const MAX = Math.min(2, Math.max(1, (navigator.hardwareConcurrency || 2) - 1)), main = reader(Phieu, Scan.mk, c => new Promise((ok, no) => c.toBlob(b => b ? ok(b) : no(new Error('hết bộ nhớ')), 'image/jpeg', .72)));
  const next = () => { while (wait.length) { let s = slots.find(s => !s.job); if (!s && slots.length < MAX) { try { s = make(); } catch (e) { return die(); } } if (!s) return; s.job = wait.shift(); s.w.postMessage(s.job.j, s.job.tr); } };
  const die = () => { dead = true; for (const q of wait.splice(0)) q.no(new Error('luồng phụ')); for (const s of slots) if (s.job) { s.job.no(new Error('luồng phụ')); s.job = null; } };
  const make = () => {
    if (!url) url = URL.createObjectURL(new Blob([`const P=(${phieuCore})(),f=(${reader})(P,(w,h)=>new OffscreenCanvas(w,h),c=>c.convertToBlob({type:'image/jpeg',quality:.72}));onmessage=async e=>{try{postMessage({r:await f(e.data)})}catch(x){postMessage({e:String(x&&x.message||x)})}}`], { type: 'text/javascript' }));
    const s = { w: new Worker(url), job: null }; slots.push(s); s.w.onmessage = e => { const t = s.job; s.job = null; if (t) e.data.e ? t.no(new Error(e.data.e)) : t.ok(e.data.r); next(); }; s.w.onerror = die; return s;
  };
  return { size: MAX, async run(j, first) { // src: canvas hoặc Blob
    const cv = !(j.src instanceof Blob);
    if (!dead) try { const src = cv ? await createImageBitmap(j.src) : j.src; return await new Promise((ok, no) => { wait[first ? 'unshift' : 'push']({ j: { ...j, src }, tr: cv ? [src] : [], ok, no }); next(); }); } catch (e) { if (!dead && (cv || !/decode|source image/i.test(e.message))) throw e; }
    return main({ ...j, src: cv ? j.src : await Input.image(j.src, j.max) });
  } };
})();

/* ---------- Tính điểm từng bài ---------- */
function view(r) { // -> {a, m, g, hs, sbd, notes}
  if (r.err) return { sbd: '', notes: [r.err], bad: true, name: r.name }; const a = Phieu.answers(r.rows), notes = [], ks = Object.keys(key.de), sbd = a.sbd.replace(/_/g, ' ').replace(/\*/g, '?').trim(); let m = DapAn.findDe(key, a.de);
  if (/_/.test(a.sbd.trim()) || /\*/.test(a.sbd)) notes.push(/^_+$/.test(a.sbd) ? 'Không tô số báo danh' : 'Số báo danh tô thiếu hoặc trùng');
  if (!m) { if (ks.length === 1 && /^_+$/.test(a.de)) { m = ks[0]; notes.push(`Không tô mã đề, chấm theo mã ${m}`); } else if (ks.length) notes.push(/^\d+$/.test(a.de) ? `Mã đề ${a.de} không có trong đáp án` : 'Mã đề tô thiếu hoặc trùng'); }
  const g = m ? DapAn.grade(a, key, m) : null, D = m && key.de[m], use = R => R.k === 'sbd' || R.k === 'de' ? true : D && R.q < D[R.k].length;
  if (!r.seen) { let n = 0, z = 0; r.rows.forEach((q, i) => { if (use(Phieu.ROWS[i]) && q.doubt) q.doubt === 'multi' ? z++ : n++; }); if (n) notes.push(`${n} ô tô mờ hoặc tẩy chưa sạch, cần xem`); if (z) notes.push(`${z} chỗ tô nhiều ô`); if (r.edge) notes.push('Phiếu bị mất góc hoặc cong, nên xem lại'); }
  if (a.p3.some((s, i) => D && i < D.p3.length && (/^_/.test(s) || /_./.test(s)))) notes.push('Phần III có cột bỏ trống ở giữa');
  return { a, m, g, sbd, hs: key.hs[DapAn.tail(sbd, 6)] && /^[\d ]+$/.test(sbd) ? key.hs[DapAn.tail(sbd, 6)] : null, notes, use, name: r.name };
}
function views() { const V = list.map(view), n = {}; V.forEach(v => { if (/^\d+$/.test(v.sbd)) (n[v.sbd] ||= []).push(v); }); for (const L of Object.values(n)) if (L.length > 1) L.forEach(v => v.notes.push(`Trùng số báo danh với ${L.length - 1} bài khác`)); return V; }
const vn = v => v.toLocaleString('vi-VN', { maximumFractionDigits: 2 });

/* ---------- Màn hình chính ---------- */
async function open() { await load(); say(''); $('gMore').open = !Object.keys(key.de).length || innerWidth > 800; $('gMain').showModal(); draw(); }
function draw() {
  const ks = Object.keys(key.de), d = ks.length && key.de[ks[0]], V = views(), T = $('gList').tBodies[0];
  $('gK1').textContent = ks.length ? `Đáp án: mã đề ${ks.join(', ')}` : 'Chưa có đáp án'; $('gK2').textContent = ks.length ? `${d.p1.length} câu Phần I, ${d.p2.length} câu Phần II, ${d.p3.length} câu Phần III. Điểm tối đa ${vn(DapAn.maxOf(key, ks[0]))}.` + (Object.keys(key.hs).length ? ` Danh sách có ${Object.keys(key.hs).length} học sinh.` : '') : 'Tải file đáp án mẫu, điền rồi nạp lại, hoặc quét mã QR đáp án từ máy khác.';
  if (document.activeElement !== $('gD1')) $('gD1').value = key.d1; if (document.activeElement !== $('gD3')) $('gD3').value = key.d3; $('gQrB').disabled = !ks.length; $('gOut').disabled = !list.length || !ks.length; $('gClr').disabled = !list.length; $('gNone').hidden = !!list.length; T.textContent = '';
  V.forEach((v, i) => { const tr = document.createElement('tr'), td = t => { const e = document.createElement('td'); e.textContent = t; tr.append(e); return e; }; td(i + 1); const b = document.createElement('button'); b.textContent = v.sbd || 'Xem ảnh'; td('').append(b); td(v.hs?.ten || ''); td(v.m || v.a?.de.replace(/_/g, ' ').replace(/\*/g, '?') || ''); td(v.g ? vn(v.g.s) : ''); td(v.notes.join('. ')).className = v.notes.length ? 'n' : ''; tr.onclick = () => look(i); T.append(tr); });
}
const guard = fn => async (...a) => { try { await fn(...a); } catch (e) { console.error(e); say('Lỗi: ' + (e.message || e), true); } };
$('gX').onclick = () => $('gMain').close();
$('gXls').onclick = () => $('gInX').click();
$('gInX').onchange = guard(async e => {
  const f = e.target.files[0]; e.target.value = ''; if (!f) return; say('Đang đọc ' + f.name); const k = DapAn.parseKey(await DapAn.readXlsx(await f.arrayBuffer())), n = Object.keys(k.de).length, h = Object.keys(k.hs).length;
  if (!n && !h) throw new Error('không thấy đáp án trong file. Dòng đầu cần có số mã đề, hãy dùng file đáp án mẫu'); if (n) key.de = k.de; if (h) key.hs = k.hs; saveKey(); draw(); if (n && innerWidth <= 800) $('gMore').open = false;
  $('gK3').hidden = !k.err.length; $('gK3').textContent = k.err.length ? `File có ${k.err.length} chỗ cần sửa:\n` + k.err.slice(0, 40).join('\n') : ''; say(n ? `Đã nạp đáp án ${n} mã đề${h ? ` và danh sách ${h} học sinh` : ''}.` + (list.length ? ' Các bài đã chụp được chấm lại.' : '') : `Đã nạp danh sách ${h} học sinh.`);
});
for (const [id, k] of [['gD1', 'd1'], ['gD3', 'd3']]) $(id).onchange = () => { const v = +$(id).value; if (v > 0 && v <= 10) { key[k] = v; saveKey(); } draw(); };
const host = window.androidApp || window.iosApp;
async function give(name, blob) { await Out.save(name, blob); say(window.androidApp ? `Đã lưu ${name} vào Tải xuống/Scan_PDF.` : `Đã xuất ${name}.` + (window.iosApp ? iosApp.where : '')); if (host) { $('gOpen').hidden = $('bOpen').hidden; $('gSend').hidden = false; } }
$('gOpen').onclick = () => host.send(false); $('gSend').onclick = () => host.send(true);
$('gTpl').onclick = guard(async () => give(Object.keys(key.de).length ? 'Dap_an.xlsx' : 'Mau_dap_an.xlsx', await DapAn.template(key)));
$('gForm').onclick = guard(async () => { say('Đang tạo phiếu…'); await give('Phieu_tra_loi_trac_nghiem.pdf', await DapAn.form()); });
const stamp = () => { const d = new Date(), z = n => String(n).padStart(2, '0'); return `${d.getFullYear()}${z(d.getMonth() + 1)}${z(d.getDate())}_${z(d.getHours())}${z(d.getMinutes())}`; };
$('gOut').onclick = guard(async () => { say('Đang tạo bảng điểm…'); await give(`Bang_diem_${stamp()}.xlsx`, await DapAn.report(views(), key)); });
$('gClr').onclick = guard(async () => { if ($('gClr').dataset.ask !== '1') { $('gClr').dataset.ask = '1'; $('gClr').textContent = `Bấm lần nữa để xóa ${list.length} bài`; setTimeout(() => { $('gClr').dataset.ask = ''; $('gClr').textContent = 'Xóa hết bài'; }, 4000); return; } await tx('bai', s => s.clear()); list = []; draw(); say('Đã xóa hết bài làm. Đáp án vẫn giữ.'); });

/* ---------- Thêm bài ---------- */
const print = r => r.rows.map(q => q.pick.join('')).join('|');
async function take(src, name, o = {}) { // đọc một ảnh rồi lưu; o.auto: ảnh tự chụp, hỏng thì bỏ qua để chụp lại
  const r = await Doc.run({ src, max: 2600 }); if (!r.ok && o.auto) return null; const old = r.ok && o.auto && list.find(q => q.rows && print(q) === print(r)); if (old) return { again: true, rec: old };
  const rec = { id: o.id || ++uid, t: Date.now(), name, rows: r.rows || null, err: r.ok ? '' : r.why + ' Hãy chụp lại, lấy trọn tờ phiếu.', edge: r.ok && (!r.corner || r.out > 0), seen: false, sheet: r.sheet };
  await put(rec); list.push(slim(rec)); return { rec };
}
$('gAdd').onclick = () => $('gInF').click();
$('gInF').onchange = guard(async e => {
  const F = [...e.target.files]; e.target.value = ''; let n = 0, bad = 0, tot = F.length; const lost = [];
  const one = async (src, name, id) => { try { const r = await take(src, name, { id }); r.rec.err ? bad++ : n++; } catch (x) { console.error(x); lost.push(name); } list.sort((a, b) => a.id - b.id); say(`Đã đọc ${n + bad + lost.length}/${tot} bài…`); draw(); };
  const imgs = F.filter(f => !/\.pdf$/i.test(f.name) && f.type !== 'application/pdf'); let i = 0; const id0 = uid; uid += imgs.length; say(`Đang đọc ${tot} file…`); // giữ đúng thứ tự file dù đọc song song
  await Promise.all(Array.from({ length: Doc.size }, async () => { while (i < imgs.length) { const f = imgs[i++]; await one(f, f.name, id0 + i); } }));
  for (const f of F.filter(f => !imgs.includes(f))) try { tot--; await Input.pdf(await f.arrayBuffer(), f.name, 'PDF', async p => { tot++; await one(p.canvas, p.name); }, t => say(t)); } catch (x) { lost.push(f.name); tot++; }
  list.sort((a, b) => a.id - b.id); draw(); say(`Đã chấm ${n} bài.` + (bad ? ` ${bad} ảnh không đọc được, xem ghi chú trong bảng.` : '') + (lost.length ? ` Không mở được: ${lost.join(', ')}.` : ''), bad + lost.length > 0);
});

/* ---------- Camera ---------- */
let stream = null, mode = '', timer = 0, armed = true, miss = 0, last = null, shots = 0, busy = 0, tail = Promise.resolve();
const tip = t => { $('gTip').textContent = t; }, off = () => { clearTimeout(timer); if (stream) stream.getTracks().forEach(t => t.stop()); stream = null; $('gVid').srcObject = null; $('gQuad').setAttribute('d', ''); };
async function cam(m) {
  mode = m; if (!navigator.mediaDevices?.getUserMedia) return say('Trình duyệt này không mở được camera. Hãy chụp bằng máy ảnh rồi bấm Thêm ảnh, PDF.', true);
  try { off(); stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment', width: { ideal: 3840 }, height: { ideal: 2160 } }, audio: false }); } catch (e) { return say(e.name === 'NotFoundError' ? 'Máy này không có camera. Hãy bấm Thêm ảnh, PDF.' : 'Không mở được camera. Hãy cho phép dùng camera rồi thử lại.', true); }
  $('gVid').srcObject = stream; armed = true; miss = 0; last = null; shots = 0; const c = stream.getVideoTracks()[0].getCapabilities?.() || {}; $('gTorch').hidden = !c.torch; $('gTorch').setAttribute('aria-pressed', 'false'); const qr = m === 'qr'; $('gShot').hidden = $('gAuto').parentNode.hidden = qr; count();
  tip(qr ? 'Đưa mã QR đáp án vào giữa khung hình' : Object.keys(key.de).length ? 'Đưa trọn tờ phiếu vào khung hình' : 'Chưa có đáp án: bài vẫn được lưu, nạp đáp án sau sẽ chấm'); if (qr) await Input.lib('jsqr.js'); $('gCam').showModal(); watch();
}
const count = () => { $('gN').textContent = mode === 'qr' ? '' : `Đã chụp ${shots} bài` + (busy ? `, đang chấm ${busy}` : '') + `. Tổng ${list.length} bài`; };
const grab = max => { const v = $('gVid'), k = Math.min(1, max / Math.max(v.videoWidth, v.videoHeight)), c = Scan.mk(v.videoWidth * k, v.videoHeight * k), x = Scan.ctx(c); x.imageSmoothingQuality = 'high'; x.drawImage(v, 0, 0, c.width, c.height); return c; };
async function still() { // luồng video nhỏ quá thì xin ảnh tĩnh nét hơn
  const c = grab(3000), t = stream?.getVideoTracks()[0]; if (Math.min(c.width, c.height) >= 1000 || !window.ImageCapture || !t) return c; let to = 0;
  try { const b = await Promise.race([new ImageCapture(t).takePhoto(), new Promise((_, no) => { to = setTimeout(() => no(new Error('chậm')), 2500); })]); return await Input.image(b, 3000); } catch (_) { return c; } finally { clearTimeout(to); }
}
async function watch() {
  const s = stream; if (!s || !$('gCam').open) return; const t0 = performance.now(), v = $('gVid');
  try {
    if (v.videoWidth && mode === 'qr') { const c = grab(1000), r = jsQR(Scan.ctx(c).getImageData(0, 0, c.width, c.height).data, c.width, c.height, { inversionAttempts: 'dontInvert' }), k = r && DapAn.fromQr(r.data); if (k) gotQr(k); else if (r && r.data) tip('Mã QR này không phải đáp án của app Scan'); }
    else if (v.videoWidth && busy < 4) {
      const r = await Doc.run({ src: grab(1100), find: true, max: 1100 }, true); if (stream !== s) return; const W = v.videoWidth, H = v.videoHeight, full = r && r.n >= 48 && r.q.every(([x, y]) => x > -.03 && x < 1.03 && y > -.03 && y < 1.03);
      $('gCamSvg').setAttribute('viewBox', `0 0 ${W} ${H}`); $('gQuad').setAttribute('d', full ? `M${r.q.map(([x, y]) => `${x * W} ${y * H}`).join('L')}Z` : '');
      if (!full) { last = null; if (++miss >= 2 && !armed) { armed = true; tip('Đưa phiếu tiếp theo vào khung hình'); } }
      else { miss = 0; const calm = last && r.q.every((p, i) => Math.hypot(p[0] - last[i][0], p[1] - last[i][1]) < .012); last = r.q; if (armed && calm && $('gAuto').checked) await shot(true); }
    }
  } catch (e) { console.warn(e); }
  if (stream === s) timer = setTimeout(watch, Math.max(120, (performance.now() - t0) * .4));
}
async function shot(auto) {
  if (!$('gVid').videoWidth || $('gShot').disabled) return; $('gShot').disabled = true; armed = false;
  try {
    const c = await still(); $('gVid').animate([{ opacity: .15 }, { opacity: 1 }], 260); navigator.vibrate?.(60); shots++; busy++; count(); if (auto) tip('Đã chụp. Đổi sang phiếu tiếp theo');
    const pr = take(c, 'Camera ' + new Date().toLocaleTimeString('vi-VN'), { auto }); pr.catch(() => { });
    tail = tail.then(async () => {
      try { const r = await pr; if (!r) { shots--; armed = true; tip('Ảnh bị nhòe hoặc thiếu mép, giữ yên máy để chụp lại'); } else if (r.again) { shots--; tip('Bài này đã chấm rồi. Đổi sang phiếu tiếp theo'); } else if (r.rec.err) tip('Không đọc được phiếu. Chụp lại, lấy trọn tờ giấy'); else { const x = view(r.rec); tip(`Bài ${list.length}: SBD ${x.sbd || 'trống'}` + (x.g ? `, mã đề ${x.m}, ${vn(x.g.s)} điểm` : '') + (x.notes.length ? '. ' + x.notes[0] : '')); } }
      catch (e) { shots--; tip('Lỗi: ' + e.message); } finally { busy--; count(); if (!$('gCam').open) draw(); }
    });
  } finally { $('gShot').disabled = false; }
}
function gotQr(k) { const had = Object.keys(key.de), now = Object.keys(k.de), fresh = !gotQr.on; if (fresh) { gotQr.on = {}; } if (now.every(m => gotQr.on[m])) return; Object.assign(gotQr.on, k.de); key.de = { ...gotQr.on }; key.d1 = k.d1; key.d3 = k.d3; saveKey(); navigator.vibrate?.(60); $('gK3').hidden = true; tip(`Đã nhận đáp án mã đề ${Object.keys(key.de).join(', ')}. Còn mã QR khác thì quét tiếp, hết thì bấm Xong`); if (fresh && had.length) say('Đáp án cũ đã được thay bằng đáp án vừa quét.'); }
$('gGo').onclick = () => cam('bai'); $('gScan').onclick = guard(async () => { gotQr.on = null; await cam('qr'); }); $('gShot').onclick = () => shot(false); $('gCX').onclick = () => $('gCam').close(); $('gCam').onclose = () => { off(); draw(); };
$('gTorch').onclick = async () => { const on = $('gTorch').getAttribute('aria-pressed') !== 'true'; try { await stream.getVideoTracks()[0].applyConstraints({ advanced: [{ torch: on }] }); $('gTorch').setAttribute('aria-pressed', on); } catch (_) { tip('Không bật được đèn.'); } };

/* ---------- Mã QR đáp án ---------- */
$('gQrB').onclick = guard(async () => {
  await Input.lib('qrcode.js'); $('gQrs').textContent = '';
  for (const { text, de } of DapAn.toQr(key)) { const q = qrcode(0, 'M'); q.addData(text, 'Byte'); q.make(); const n = q.getModuleCount(), s = 8, m = 4, c = Scan.mk((n + m * 2) * s, (n + m * 2) * s + 44), x = Scan.ctx(c); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.fillStyle = '#000'; for (let y = 0; y < n; y++) for (let i = 0; i < n; i++) if (q.isDark(y, i)) x.fillRect((i + m) * s, (y + m) * s, s, s); x.font = '600 26px Arial'; x.textAlign = 'center'; x.fillText('Đáp án mã đề ' + de.join(', '), c.width / 2, c.height - 22, c.width - 20); $('gQrs').append(c); }
  $('gQr').showModal();
});
$('gQX').onclick = () => $('gQr').close(); $('gQS').onclick = guard(async () => { const C = [...$('gQrs').children]; $('gQr').close(); for (let i = 0; i < C.length; i++) await give(`QR_dap_an${C.length > 1 ? '_' + (i + 1) : ''}.png`, await new Promise(ok => C[i].toBlob(ok, 'image/png'))); });

/* ---------- Xem và sửa một bài ---------- */
let img = null, tok = 0;
async function look(i) {
  cur = i; const r = list[i], t = ++tok; if (!r) return $('gView').close(); if (!$('gView').open) $('gView').showModal(); img = null; paint();
  try { const f = await tx('bai', s => s.get(r.id), 'readonly'), im = await createImageBitmap(f.sheet); if (t === tok) { img = im; paint(); } } catch (e) { $('gInfo').textContent = 'Không mở được ảnh: ' + e.message; }
}
function paint() {
  const r = list[cur], v = views()[cur], c = $('gCv'), x = c.getContext('2d'), k = 1200 / Phieu.W0, I = $('gInfo'), add = (t, b, cls) => { const e = document.createElement(b ? 'b' : 'span'); e.textContent = t; if (cls) e.className = cls; I.append(e); }; $('gPrev').disabled = cur <= 0; $('gNext').disabled = cur >= list.length - 1; I.textContent = '';
  add(`Bài ${cur + 1}/${list.length}`); if (v.hs) add(v.hs.ten + (v.hs.lop ? ', ' + v.hs.lop : '')); if (!r.err) add('SBD ' + (v.sbd || 'trống')); if (v.m) add('Mã đề ' + v.m); if (v.g) { add(vn(v.g.s) + ' điểm', true); add(`Phần I ${vn(v.g.s1)}, Phần II ${vn(v.g.s2)}, Phần III ${vn(v.g.s3)}`); } if (v.notes.length) add(v.notes.join('. '), false, 'n');
  c.width = 1200; c.height = img && r.err ? Math.round(1200 * img.height / img.width) : 1695; x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); if (img) x.drawImage(img, 0, 0, c.width, c.height); if (r.err || !img) return;
  const ring = ([X, Y], col, w, dash) => { x.strokeStyle = col; x.lineWidth = w; x.setLineDash(dash ? [4, 3] : []); x.beginPath(); x.arc(X * k, Y * k, 11.5, 0, 7); x.stroke(); };
  r.rows.forEach((q, i) => {
    const R = Phieu.ROWS[i]; if (!v.use(R)) return; const at = z => q.xy[R.c.findIndex(o => o[2] === z)], id = R.k === 'sbd' || R.k === 'de', D = v.m && key.de[v.m]; let ok = null, right = '';
    if (D && !id) { right = R.k === 'p1' ? D.p1[R.q] : R.k === 'p2' ? D.p2[R.q][R.i] : ''; ok = R.k === 'p1' ? v.g.r1[R.q] : R.k === 'p2' ? v.g.r2[R.q][R.i] : v.g.r3[R.q]; }
    for (const z of q.pick) ring(at(z), ok === null ? '#5b6bd6' : ok ? '#0c9a6a' : '#d3301a', 4); if (right && !ok) ring(at(right), '#2b6fd6', 3, true);
    if (q.doubt && !r.seen) { const X = q.xy.map(p => p[0]), Y = q.xy.map(p => p[1]); x.setLineDash([]); x.strokeStyle = '#e69a00'; x.lineWidth = 3; x.strokeRect((Math.min(...X) - 20) * k, (Math.min(...Y) - 17) * k, (Math.max(...X) - Math.min(...X) + 40) * k, (Math.max(...Y) - Math.min(...Y) + 34) * k); }
  });
  if (v.g) { x.font = '700 24px Arial'; x.textAlign = 'center'; v.g.r3.forEach((ok, q) => { if (!ok) { x.fillStyle = '#2b6fd6'; x.fillText(key.de[v.m].p3[q].replace(/\|/g, ' hoặc '), (Phieu.B.p3.xs[q * 4 + 2] + 30) * k, 1586 * k + 2); } }); }
}
$('gCv').onclick = e => {
  const r = list[cur]; if (!r || r.err || !img) return; const b = $('gCv').getBoundingClientRect(), X = (e.clientX - b.left) / b.width * Phieu.W0, Y = (e.clientY - b.top) / b.height * Phieu.H0; let bd = 24, hit = null; const use = view(r).use;
  r.rows.forEach((q, i) => { if (use(Phieu.ROWS[i])) q.xy.forEach((p, j) => { const d = Math.hypot(p[0] - X, p[1] - Y); if (d < bd) { bd = d; hit = [i, j]; } }); }); if (!hit) return;
  const q = r.rows[hit[0]], z = Phieu.ROWS[hit[0]].c[hit[1]][2]; q.pick = q.pick.length === 1 && q.pick[0] === z ? [] : [z]; q.doubt = ''; paint(); keep(r); // bấm ô khác thì chuyển sang ô đó, bấm lại ô đang chọn thì bỏ
};
const keep = guard(async r => { const f = await tx('bai', s => s.get(r.id), 'readonly'); await put({ ...r, sheet: f.sheet }); });
const leave = i => { const r = list[cur]; if (r && !r.err && !r.seen) { r.seen = true; keep(r); } if (i === undefined) $('gView').close(); else look(i); }; // xem xong thì bỏ nhắc
$('gPrev').onclick = () => leave(cur - 1); $('gNext').onclick = () => leave(cur + 1); $('gVX').onclick = () => leave(); $('gView').onclose = () => { tok++; draw(); };
$('gZoom').onclick = () => { const on = $('gBox').classList.toggle('zoom'); $('gZoom').setAttribute('aria-pressed', on); }; $('gZoom').hidden = !matchMedia('(max-width:800px)').matches;
$('gDel').onclick = guard(async () => { const r = list[cur]; await tx('bai', s => s.delete(r.id)); list.splice(cur, 1); draw(); say('Đã xóa một bài.'); if (list.length) look(Math.min(cur, list.length - 1)); else $('gView').close(); });

/* ---------- Nút Back và tắt camera khi rời app (Android) ---------- */
const back = window.onBack, away = window.onLeave;
if (back) window.onBack = () => { for (const d of ['gQr', 'gCam', 'gView', 'gMain']) if ($(d).open) { d === 'gView' ? leave() : $(d).close(); return true; } return back(); };
if (away) window.onLeave = () => { if ($('gCam').open) $('gCam').close(); away(); };
})();
