/* ĐÁP ÁN VÀ CHẤM ĐIỂM: đọc đáp án từ Excel hoặc mã QR, chấm, xuất bảng điểm Excel, in phiếu trống.
   Cách tính điểm theo Quyết định 764/QĐ-BGDĐT: Phần I mỗi câu 0,25; Phần II đúng 1, 2, 3, 4 ý được 0,1; 0,25; 0,5; 1;
   Phần III môn Toán mỗi câu 0,5, môn khác 0,25. */
window.DapAn = (() => {
const XLSX = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', TF = [0, .1, .25, .5, 1], r2 = v => Math.round(v * 100) / 100;
const plain = s => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').trim().toUpperCase();

/* ---------- Đọc file Excel (.xlsx) thành bảng ô ---------- */
async function readXlsx(buf) { // -> [{name, rows: [[ô]]}]
  await Input.lib('jszip.min.js'); let z; try { z = await JSZip.loadAsync(buf); } catch (_) { throw new Error('file này không phải Excel .xlsx. File .xls đời cũ: mở bằng Excel rồi lưu lại thành .xlsx'); }
  const xml = async f => { const e = z.file(f); return e ? new DOMParser().parseFromString(await e.async('string'), 'text/xml') : null; }, T = (n, t) => n ? [...n.getElementsByTagNameNS('*', t)] : [];
  const wb = await xml('xl/workbook.xml'); if (!wb) throw new Error('không thấy bảng tính trong file');
  const rel = new Map(T(await xml('xl/_rels/workbook.xml.rels'), 'Relationship').map(r => [r.getAttribute('Id'), r.getAttribute('Target')]));
  const txt = n => T(n, 't').filter(t => t.parentNode.localName !== 'rPh').map(t => t.textContent).join(''), sst = T(await xml('xl/sharedStrings.xml'), 'si').map(txt), out = [];
  for (const s of T(wb, 'sheet')) {
    const id = s.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships', 'id') || s.getAttribute('r:id'), p = rel.get(id); if (!p) continue;
    const d = await xml(p[0] === '/' ? p.slice(1) : 'xl/' + p), rows = []; if (!d) continue;
    T(d, 'row').forEach((r, i) => {
      const y = (+r.getAttribute('r') || i + 1) - 1, a = rows[y] = []; let x = -1; if (y > 20000) return;
      for (const c of T(r, 'c')) {
        const ref = (c.getAttribute('r') || '').match(/^[A-Z]+/); x = ref ? [...ref[0]].reduce((n, h) => n * 26 + h.charCodeAt(0) - 64, 0) - 1 : x + 1;
        const t = c.getAttribute('t'), v = T(c, 'v')[0]?.textContent; a[x] = t === 's' ? sst[+v] ?? '' : t === 'inlineStr' ? txt(c) : v === undefined ? '' : t === 'str' || t === 'e' || t === 'b' ? v : +v;
      }
    });
    out.push({ name: s.getAttribute('name') || '', rows: Array.from(rows, r => Array.from(r || [], v => v ?? '')) });
  }
  return out;
}

/* ---------- Ghi file Excel ---------- */
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]).replace(/[\x00-\x08\x0b\x0c\x0e-\x1f]/g, '');
const col = i => { let s = ''; for (i++; i; i = (i - 1) / 26 | 0) s = String.fromCharCode(65 + (i - 1) % 26) + s; return s; };
const X = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>', M = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main';
// kiểu ô: 1 tiêu đề, 2 thường giữa, 3 sai (đỏ), 4 điểm hai số lẻ, 5 điểm tổng đậm, 6 cần xem (vàng), 7 chữ canh trái, 8 phần trăm
async function writeXlsx(sheets) { // [{name, rows: [[giá trị | {v, s}]], widths, freeze: 'C2'}]
  await Input.lib('jszip.min.js'); const z = new JSZip(), n = sheets.length;
  z.file('[Content_Types].xml', X + `<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="${XLSX}.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>${sheets.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('')}</Types>`);
  const R = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships', P = '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">';
  z.file('_rels/.rels', X + P + `<Relationship Id="rId1" Type="${R}/officeDocument" Target="xl/workbook.xml"/></Relationships>`);
  z.file('xl/_rels/workbook.xml.rels', X + P + sheets.map((_, i) => `<Relationship Id="rId${i + 1}" Type="${R}/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('') + `<Relationship Id="rId${n + 1}" Type="${R}/styles" Target="styles.xml"/></Relationships>`);
  z.file('xl/workbook.xml', X + `<workbook xmlns="${M}" xmlns:r="${R}"><sheets>${sheets.map((s, i) => `<sheet name="${esc(s.name)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('')}</sheets></workbook>`);
  const bd = '<border><left style="thin"><color rgb="FFB8C4BF"/></left><right style="thin"><color rgb="FFB8C4BF"/></right><top style="thin"><color rgb="FFB8C4BF"/></top><bottom style="thin"><color rgb="FFB8C4BF"/></bottom><diagonal/></border>';
  const xf = (f, l, num, al) => `<xf numFmtId="${num}" fontId="${f}" fillId="${l}" borderId="1" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="${al || 'center'}" vertical="center"${f === 1 && l === 2 ? ' wrapText="1"' : ''}/></xf>`, fill = c => `<fill><patternFill patternType="solid"><fgColor rgb="${c}"/><bgColor indexed="64"/></patternFill></fill>`;
  z.file('xl/styles.xml', X + `<styleSheet xmlns="${M}"><fonts count="4"><font><sz val="12"/><name val="Times New Roman"/></font><font><b/><sz val="12"/><name val="Times New Roman"/></font><font><sz val="12"/><color rgb="FFA82A11"/><name val="Times New Roman"/></font><font><b/><sz val="13"/><name val="Times New Roman"/></font></fonts><fills count="5"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill>${fill('FFDCE8E3')}${fill('FFFBE3DD')}${fill('FFFFF1C2')}</fills><borders count="2"><border><left/><right/><top/><bottom/><diagonal/></border>${bd}</borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="9"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>${xf(1, 2, 0)}${xf(0, 0, 0)}${xf(2, 3, 0)}${xf(0, 0, 2)}${xf(3, 0, 2)}${xf(0, 4, 0)}${xf(0, 0, 0, 'left')}${xf(0, 0, 9)}</cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`);
  sheets.forEach((s, i) => {
    const cell = (c, x, y) => { const o = c && typeof c === 'object' ? c : { v: c, s: y ? 2 : 1 }, at = `r="${col(x)}${y + 1}" s="${o.s ?? 2}"`; return o.v === '' || o.v === null || o.v === undefined ? `<c ${at}/>` : typeof o.v === 'number' ? `<c ${at}><v>${o.v}</v></c>` : `<c ${at} t="inlineStr"><is><t xml:space="preserve">${esc(o.v)}</t></is></c>`; };
    const f = s.freeze && s.freeze.match(/([A-Z]+)(\d+)/), fx = f ? f[1].charCodeAt(0) - 65 : 0, fy = f ? f[2] - 1 : 0;
    z.file(`xl/worksheets/sheet${i + 1}.xml`, X + `<worksheet xmlns="${M}"><sheetViews><sheetView workbookViewId="0"${i ? '' : ' tabSelected="1"'}>${f ? `<pane${fx ? ` xSplit="${fx}"` : ''}${fy ? ` ySplit="${fy}"` : ''} topLeftCell="${s.freeze}" activePane="${fx && fy ? 'bottomRight' : fy ? 'bottomLeft' : 'topRight'}" state="frozen"/>` : ''}</sheetView></sheetViews><sheetFormatPr defaultRowHeight="17"/>${s.widths ? `<cols>${s.widths.map((w, k) => `<col min="${k + 1}" max="${k + 1}" width="${w}" customWidth="1"/>`).join('')}</cols>` : ''}<sheetData>${s.rows.map((r, y) => `<row r="${y + 1}">${r.map((c, x) => cell(c, x, y)).join('')}</row>`).join('')}</sheetData></worksheet>`);
  });
  return z.generateAsync({ type: 'blob', compression: 'DEFLATE', mimeType: XLSX });
}

/* ---------- Đáp án ---------- */
// {p1đ, p3đ, de: {'101': {p1: ['A'...], p2: ['ĐSĐS'...], p3: ['-1,5'...]}}, hs: {'12': {sbd, ten, lop}}}
const num = v => { const s = String(v).trim().replace(/[−–]/g, '-').replace(/\s/g, '').replace('.', ','); return /^-?\d*(,\d+)?$/.test(s) && /\d/.test(s) ? parseFloat(s.replace(',', '.')) : null; };
const p3text = v => typeof v === 'number' ? String(+v.toFixed(6)).replace('.', ',') : String(v).trim().replace(/[−–]/g, '-').replace(/\s/g, '').replace(/\./g, ',');
function fits(s) { // đáp số có tô được vào 4 cột của phiếu không
  return s.length > 0 && s.length <= 4 && /^-?\d+(,\d+)?$/.test(s) && ![0, 3].includes(s.indexOf(','));
}
const tf = v => { const s = plain(v).replace(/DUNG/g, 'D').replace(/SAI/g, 'S').replace(/[^A-Z]/g, '').replace(/T/g, 'D').replace(/F/g, 'S'); return /^[DS]+$/.test(s) ? s.replace(/D/g, 'Đ') : null; };
const ROM = { I: 1, II: 2, III: 3, 1: 1, 2: 2, 3: 3 };
function parseKey(sheets) {
  const err = [], de = {}; let hs = {};
  for (const sh of sheets) {
    const L = sh.rows, h = L.findIndex(r => { const p = r.map(plain); return p.some(c => /^(CAU|MA DE|PHAN)/.test(c)) && r.some((c, i) => i && /^\d{1,4}$/.test(String(c).trim().replace(/^MÃ ĐỀ\s*/i, ''))); });
    if (h < 0) { const k = roster(L); if (k) hs = { ...hs, ...k }; continue; }
    const cols = L[h].map((c, i) => [i, String(c).trim().replace(/^MÃ ĐỀ\s*/i, '')]).filter(([i, c]) => i && /^\d{1,4}$/.test(c)), first = cols[0][0]; let part = 0;
    for (const [i, m] of cols) { if (de[m]) err.push(`Mã đề ${m} có hai cột.`); de[m] = { p1: [], p2: [], p3: [] }; }
    for (let y = h + 1; y < L.length; y++) {
      const r = L[y], left = r.slice(0, first).map(plain).filter(Boolean); if (!left.length) continue;
      for (const c of left) { const m = c.match(/^PHAN\s*(III|II|I|[123])\b/) || (left.length > 1 && c === left[0] && c.match(/^(III|II|I)$/)); if (m) part = ROM[m[1]]; }
      const q = left[left.length - 1].match(/^(?:CAU\s*)?(\d{1,2})\s*[).]?\s*([ABCD])?\s*\)?$/); if (!q) continue; const k = +q[1] - 1, sub = q[2] ? 'ABCD'.indexOf(q[2]) : -1; if (k < 0 || k > 39) continue;
      for (const [i, m] of cols) {
        const v = r[i]; if (v === undefined || String(v).trim() === '') continue; const p = part || (sub >= 0 || (tf(v) || '').length === 4 ? 2 : /^[ABCD]$/.test(plain(v)) ? 1 : num(v) !== null ? 3 : 0), D = de[m], where = `Mã đề ${m}, Phần ${['?', 'I', 'II', 'III'][p]}, câu ${q[1]}${q[2] ? q[2].toLowerCase() : ''}`;
        if (p === 1) { const a = plain(v); if (/^[ABCD]$/.test(a)) D.p1[k] = a; else err.push(`${where}: "${v}" không phải A, B, C, D.`); }
        else if (p === 2) { const t = tf(v); if (!t || (sub < 0 ? t.length !== 4 : t.length !== 1) || k > 7) err.push(`${where}: "${v}" không phải Đ hoặc S.`); else if (sub < 0) D.p2[k] = t; else { const a = [...(D.p2[k] || '____')]; a[sub] = t; D.p2[k] = a.join(''); } }
        else if (p === 3) { const a = p3text(v).split(/[;|]/).filter(Boolean); if (!a.length || !a.every(fits) || k > 5) err.push(`${where}: "${v}" không tô được vào phiếu (tối đa 4 kí tự, dấu phẩy ở cột 2 hoặc 3).`); else D.p3[k] = a.join('|'); }
      }
    }
  }
  err.push(...check(de)); return { de, hs, err };
}
function check(de) {
  const err = [], seen = {};
  for (const m of Object.keys(de)) {
    const D = de[m]; for (const [p, t] of [['p1', 'I'], ['p2', 'II'], ['p3', 'III']]) { const L = D[p] = Array.from(D[p], v => v || ''); L.forEach((v, i) => { if (!v || v.includes('_')) err.push(`Mã đề ${m}, Phần ${t}: thiếu đáp án câu ${i + 1}.`); }); }
    if (!D.p1.length && !D.p2.length && !D.p3.length) { err.push(`Mã đề ${m} chưa có đáp án nào.`); delete de[m]; continue; }
    const t = tail(m, 3); if (seen[t]) err.push(`Mã đề ${seen[t]} và ${m} giống nhau ba số cuối, phiếu chỉ tô được ba số.`); seen[t] = m;
  }
  return err;
}
const tail = (s, n) => String(s).replace(/\D/g, '').slice(-n).padStart(n, '0'); // phiếu có 3 cột mã đề, 6 cột số báo danh: so theo các số cuối
function roster(L) { // trang danh sách học sinh: SBD, Họ tên, Lớp
  const h = L.findIndex(r => r.some(c => /^(SBD|SO BAO DANH)/.test(plain(c)))); if (h < 0) return null; const H = L[h].map(plain), at = re => H.findIndex(c => re.test(c)), a = at(/^(SBD|SO BAO DANH)/), b = at(/^(HO|TEN)/), d = at(/^LOP/), o = {};
  for (const r of L.slice(h + 1)) { const s = String(r[a] ?? '').trim(); if (/\d/.test(s)) o[tail(s, 6)] = { sbd: s, ten: String(b >= 0 ? r[b] ?? '' : '').trim(), lop: String(d >= 0 ? r[d] ?? '' : '').trim() }; } return o;
}
async function template(key) { // file mẫu; có đáp án sẵn thì ghi luôn đáp án đang dùng
  const de = key && Object.keys(key.de).length ? key.de : null, M = de ? Object.keys(de) : ['101', '102', '103', '104'], n = p => de ? Math.max(...M.map(m => de[m][p].length)) : { p1: 12, p2: 4, p3: 6 }[p], ex = m => m === '101' && !de;
  const rows = [['Phần', 'Câu', ...M]], put = (p, q, f) => rows.push([{ v: p, s: 2 }, { v: q, s: 2 }, ...M.map(m => ({ v: f(m) ?? '', s: 2 }))]);
  for (let q = 0; q < n('p1'); q++) put('I', String(q + 1), m => de ? de[m].p1[q] : ex(m) ? 'ABCD'[q * 7 % 4] : '');
  for (let q = 0; q < n('p2'); q++) for (let i = 0; i < 4; i++) put('II', q + 1 + 'abcd'[i], m => de ? de[m].p2[q]?.[i] : ex(m) ? 'ĐSĐĐSSĐS'[(q * 3 + i) % 8] : '');
  for (let q = 0; q < n('p3'); q++) put('III', String(q + 1), m => de ? de[m].p3[q] : ex(m) ? ['-1,5', '12', '0,25', '2025', '3,14', '-7'][q] : '');
  const note = ['Cách điền', 'Mỗi cột là một mã đề. Sửa số mã đề ở dòng đầu, thêm hoặc bớt cột tùy số mã đề.', 'Phần I ghi A, B, C, D. Phần II ghi Đ hoặc S cho từng ý. Phần III ghi đáp số, ví dụ -1,5.', 'Phần III có nhiều cách ghi đúng thì ngăn bằng dấu chấm phẩy, ví dụ 0,5;1,2.', 'Thêm dòng nếu có nhiều câu hơn, tối đa 40 câu Phần I, 8 câu Phần II, 6 câu Phần III.', 'Cột mã đề 101 đang là đáp án ví dụ, hãy thay bằng đáp án thật.', 'Trang "Danh sách" không bắt buộc: điền số báo danh để bảng điểm có họ tên và lớp.'];
  const hs = key ? Object.values(key.hs || {}) : [];
  return writeXlsx([{ name: 'Đáp án', rows, widths: [8, 8, ...M.map(() => 10)], freeze: 'C2' }, { name: 'Danh sách', rows: [['SBD', 'Họ tên', 'Lớp'], ...(hs.length ? hs.map(h => [h.sbd, { v: h.ten, s: 7 }, h.lop]) : [])], widths: [12, 30, 10], freeze: 'A2' }, { name: 'Hướng dẫn', rows: note.filter((_, i) => !de || i !== 5).map((t, i) => [{ v: t, s: i ? 7 : 1 }]), widths: [100] }]);
}

/* ---------- Mã QR: TN1/điểm câu Phần I/điểm câu Phần III/mã đề:Phần I:Phần II:Phần III/... ---------- */
function toQr(key) { // mỗi mã QR chứa tối đa 5 mã đề để máy yếu vẫn quét được
  const L = Object.entries(key.de).map(([m, d]) => [m, d.p1.join(''), d.p2.join('').replace(/Đ/g, 'D'), d.p3.join(';')].join(':')), out = [];
  for (let i = 0; i < L.length; i += 5) out.push({ text: ['TN1', key.d1, key.d3, ...L.slice(i, i + 5)].join('/'), de: Object.keys(key.de).slice(i, i + 5) }); return out;
}
function fromQr(t) {
  const L = String(t).trim().split('/'); if (L[0] !== 'TN1' || L.length < 4) return null; const de = {}, ok = v => v > 0 && v <= 10;
  for (const s of L.slice(3)) { const [m, a, b, c] = s.split(':'); if (!/^\d{1,4}$/.test(m) || !/^[ABCD]{0,40}$/.test(a) || !/^([DS]{4}){0,8}$/.test(b)) return null; const p3 = c ? c.split(';') : []; if (p3.length > 6 || !p3.every(x => x.split('|').every(fits))) return null; de[m] = { p1: [...a], p2: (b.match(/.{4}/g) || []).map(x => x.replace(/D/g, 'Đ')), p3 }; }
  return { d1: ok(+L[1]) ? +L[1] : .25, d3: ok(+L[2]) ? +L[2] : .5, de };
}

/* ---------- Chấm ---------- */
const findDe = (key, m) => /^\d+$/.test(m) ? Object.keys(key.de).find(k => tail(k, 3) === tail(m, 3)) : undefined;
function same(a, b) { // so theo giá trị: 0,50 bằng 0,5
  if (!a || /[_*]/.test(a)) return false; return b.split('|').some(x => { const u = num(a), v = num(x); return u !== null && v !== null ? Math.abs(u - v) < 1e-9 : a === x; });
}
function grade(a, key, m) { // a: bài làm từ Phieu.answers, m: mã đề trong đáp án
  const D = key.de[m]; if (!D) return null; const r1 = D.p1.map((v, i) => a.p1[i] === v), r2_ = D.p2.map((v, i) => [...v].map((c, j) => a.p2[i][j] === c)), r3 = D.p3.map((v, i) => same(a.p3[i], v));
  const s1 = r1.filter(Boolean).length * key.d1, n2 = r2_.map(l => l.filter(Boolean).length), s2 = n2.reduce((s, n) => s + TF[n], 0), s3 = r3.filter(Boolean).length * key.d3;
  return { r1, r2: r2_, r3, n1: r1.filter(Boolean).length, n2, n3: r3.filter(Boolean).length, s1: r2(s1), s2: r2(s2), s3: r2(s3), s: r2(s1 + s2 + s3) };
}
const maxOf = (key, m) => r2(key.de[m].p1.length * key.d1 + key.de[m].p2.length + key.de[m].p3.length * key.d3);

/* ---------- Bảng điểm Excel ---------- */
async function report(list, key) { // list: [{a, m, g, hs, sbd, notes, name}]
  const score = [['STT', 'SBD', 'Họ tên', 'Lớp', 'Mã đề', 'Số câu đúng Phần I', 'Điểm Phần I', 'Số ý đúng Phần II', 'Điểm Phần II', 'Số câu đúng Phần III', 'Điểm Phần III', 'Tổng điểm', 'Ghi chú']];
  const N = p => Math.max(0, ...Object.values(key.de).map(d => d[p].length)), n1 = N('p1'), n2 = N('p2'), n3 = N('p3');
  const det = [['SBD', 'Họ tên', 'Mã đề', 'Tổng điểm', ...Array.from({ length: n1 }, (_, i) => `I.${i + 1}`), ...Array.from({ length: n2 * 4 }, (_, i) => `II.${(i / 4 | 0) + 1}${'abcd'[i % 4]}`), ...Array.from({ length: n3 }, (_, i) => `III.${i + 1}`)]];
  const say = v => v === '_' || v === '' ? '' : v === '*' ? 'Tô nhiều ô' : v.replace(/_/g, ' ').replace(/\*/g, '?');
  list.forEach((x, i) => {
    const g = x.g, note = x.notes.join('; ');
    score.push([i + 1, x.sbd, { v: x.hs?.ten || '', s: 7 }, x.hs?.lop || '', x.m || x.a?.de.replace(/_/g, ' ').replace(/\*/g, '?') || '', g ? g.n1 : '', { v: g ? g.s1 : '', s: 4 }, g ? g.n2.reduce((a, b) => a + b, 0) : '', { v: g ? g.s2 : '', s: 4 }, g ? g.n3 : '', { v: g ? g.s3 : '', s: 4 }, { v: g ? g.s : '', s: 5 }, { v: note, s: note ? 6 : 2 }]);
    if (!g) return; const c = (v, ok) => ({ v: say(v), s: ok === false ? 3 : 2 }), row = [x.sbd, { v: x.hs?.ten || '', s: 7 }, x.m, { v: g.s, s: 5 }];
    for (let q = 0; q < n1; q++) row.push(q in g.r1 ? c(x.a.p1[q], g.r1[q]) : ''); for (let q = 0; q < n2 * 4; q++) row.push(g.r2[q >> 2] ? c(x.a.p2[q >> 2][q % 4], g.r2[q >> 2][q % 4]) : ''); for (let q = 0; q < n3; q++) row.push(q in g.r3 ? c(x.a.p3[q], g.r3[q]) : '');
    det.push(row);
  });
  const st = [['Mã đề', 'Phần', 'Câu', 'Đáp án', 'Số bài', 'Số bài đúng', 'Tỉ lệ đúng']];
  for (const [m, D] of Object.entries(key.de)) {
    const L = list.filter(x => x.g && x.m === m), add = (p, q, v, f) => { const k = L.filter(f).length; st.push([m, p, q, v, L.length, k, { v: k / L.length, s: 8 }]); }; if (!L.length) continue;
    D.p1.forEach((v, i) => add('I', String(i + 1), v, x => x.g.r1[i])); D.p2.forEach((v, i) => [...v].forEach((c, j) => add('II', i + 1 + 'abcd'[j], c, x => x.g.r2[i][j]))); D.p3.forEach((v, i) => add('III', String(i + 1), v, x => x.g.r3[i]));
  }
  return writeXlsx([{ name: 'Bảng điểm', rows: score, widths: [6, 12, 28, 9, 9, 11, 10, 11, 10, 11, 10, 10, 46], freeze: 'D2' }, { name: 'Chi tiết', rows: det, widths: [12, 26, 9, 10, ...det[0].slice(4).map(t => t.startsWith('III') ? 9 : 6.5)], freeze: 'E2' }, { name: 'Thống kê câu', rows: st, widths: [9, 8, 8, 10, 9, 12, 11], freeze: 'A2' }]);
}

/* ---------- In phiếu trống đúng vị trí mẫu của Bộ ---------- */
async function form() {
  for (const f of ['pdf-lib.min.js', 'fontkit.umd.min.js', 'font.js']) await Input.lib(f); const L = PDFLib, F = Phieu, doc = await L.PDFDocument.create(); doc.registerFontkit(fontkit);
  const font = await doc.embedFont(Uint8Array.from(atob(window.NOTO_B64), c => c.charCodeAt(0))), pg = doc.addPage([595.28, 841.89]), pink = L.rgb(.84, .2, .42), black = L.rgb(0, 0, 0), k = 533.2 / 1440, ky = 755.4 / 2020;
  const px = x => 30.2 + (x - 80) * k, py = y => 797.4 - (y - 120) * ky, T = (s, x, y, size = 24, o = {}) => { const z = size * k, w = font.widthOfTextAtSize(s, z); pg.drawText(s, { x: px(x) - (o.mid ? w / 2 : o.end ? w : 0), y: py(y) - z * .36, size: z, font, color: o.c || black }); if (o.bold) pg.drawText(s, { x: px(x) - (o.mid ? w / 2 : o.end ? w : 0) + .35, y: py(y) - z * .36, size: z, font, color: o.c || black }); };
  const box = (x0, y0, x1, y1, w = .9) => pg.drawRectangle({ x: px(x0), y: py(y1), width: (x1 - x0) * k, height: (y1 - y0) * ky, borderColor: pink, borderWidth: w }), line = (x0, y0, x1, y1) => pg.drawLine({ start: { x: px(x0), y: py(y0) }, end: { x: px(x1), y: py(y1) }, color: pink, thickness: .7 });
  const dot = (x, y, t) => { pg.drawCircle({ x: px(x), y: py(y), size: 11 * k, borderColor: pink, borderWidth: .6 }); if (t) T(t, x, y, 16, { mid: true, c: pink }); }, dots = (s, x, y, to) => { T(s, x, y); const w = font.widthOfTextAtSize(s, 24 * k) / k, n = Math.floor((to - x - w) * k / font.widthOfTextAtSize('.', 24 * k)); if (n > 0) T('.'.repeat(n), x + w, y); };
  for (const [x, y] of F.MARKS) pg.drawRectangle({ x: px(x) - 5.2, y: py(y) - 1.9, width: 10.4, height: 3.8, color: black });
  T('PHIẾU TRẢ LỜI TRẮC NGHIỆM', 735, 114, 38, { mid: true, bold: true }); dots('Kỳ thi: ', 480, 168, 975); dots('Bài thi: ', 112, 216, 735); dots('Ngày thi: ', 750, 216, 1110); T('7. Số báo danh', 1236, 172, 23, { mid: true }); T('8. Mã đề thi', 1423, 172, 23, { mid: true });
  box(112, 246, 440, 666); line(112, 456, 440, 456); for (const [i, y] of [[1, 268], [2, 478]]) { T('Họ tên, chữ ký', 276, y, 23, { mid: true }); T('của cán bộ coi thi ' + i, 276, y + 32, 23, { mid: true }); }
  box(456, 246, 1118, 666); ['1. Hội đồng thi: ', '2. Điểm thi: ', '3. Phòng thi số: ', '4. Họ và tên thí sinh: ', '5. Ngày sinh: ', '6. Chữ ký của thí sinh: '].forEach((s, i) => dots(s, 470, 290 + i * 69, 1098)); T('Chú ý: Tô kín ô tròn bằng bút chì. Muốn đổi câu trả lời thì tẩy thật sạch ô cũ.', 612, 700, 22, { mid: true });
  for (const g of [F.B.sbd, F.B.de]) { const a = g.xs[0] - 15, b = g.xs[g.xs.length - 1] + 15, n = g.xs.length, w = (b - a) / n; box(a, 204, b, 248); box(a, 273, b, 696); for (let i = 1; i < n; i++) { line(a + w * i, 204, a + w * i, 248); line(a + w * i, 273, a + w * i, 696); } g.ys.forEach((y, v) => { if (v) line(a, (y + g.ys[v - 1]) / 2, b, (y + g.ys[v - 1]) / 2); for (const x of g.xs) dot(x, y, String(v)); }); }
  T('PHẦN I', 134, 756, 25, { bold: true }); T('PHẦN II', 134, 1222, 25, { bold: true }); T('PHẦN III', 134, 1526, 25, { bold: true }); const { p1, p2, p3 } = F.B;
  for (let b = 0; b < 4; b++) {
    const x = p1.xs.slice(b * 4, b * 4 + 4); box(x[0] - 76, 783, x[3] + 34, 1191, 1.1); x.forEach((v, i) => T('ABCD'[i], v, 804, 19, { mid: true, c: pink })); p1.ys.forEach((y, i) => { T(String(b * 10 + i + 1), x[0] - 32, y, 23, { end: true, bold: true }); for (const v of x) dot(v, y); });
    const z = p2.xs.slice(b * 4, b * 4 + 4), mid = (z[1] + z[2]) / 2 - 3; box(z[0] - 76, 1246, z[3] + 36, 1486, 1.1); line(mid, 1246, mid, 1486); for (const j of [0, 1]) { T('Câu ' + (b * 2 + j + 1), (z[j * 2] + z[j * 2 + 1]) / 2, 1274, 22, { mid: true, bold: true }); T('Đúng', z[j * 2], 1310, 20, { mid: true }); T('Sai', z[j * 2 + 1], 1310, 20, { mid: true }); } p2.ys.forEach((y, i) => { T('abcd'[i] + ')', z[0] - 36, y, 23, { end: true }); for (const v of z) dot(v, y); });
  }
  box(126, 1555, 1446, 2096, 1.1); for (let q = 0; q < 6; q++) {
    const x = p3.xs.slice(q * 4, q * 4 + 4); if (q) line(126 + 220 * q, 1555, 126 + 220 * q, 2096); T('Câu ' + (q + 1), x[0] - 6, 1582, 22, { mid: true, bold: true }); box(x[0] - 14, 1603, x[0] + 120, 1640); for (let i = 1; i < 4; i++) line(x[0] - 14 + 33.5 * i, 1603, x[0] - 14 + 33.5 * i, 1640);
    p3.ys.forEach((y, j) => T(F.P3[j], x[0] - 28, y - (j === 1 ? 4 : 0), 23, { mid: true, bold: true })); for (const r of F.ROWS) if (r.k === 'p3' && r.q === q) for (const [a, y] of r.c) dot(a, y);
  }
  doc.setTitle('Phiếu trả lời trắc nghiệm'); return new Blob([await doc.save()], { type: 'application/pdf' });
}
return { readXlsx, writeXlsx, parseKey, template, toQr, fromQr, findDe, grade, maxOf, report, form, tail, num };
})();
