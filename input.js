/* ĐẦU VÀO: ảnh, Word (.docx có công thức Equation), PDF. Mỗi trang trả về {canvas, words, name, tag} */
window.Input = (() => {
const loaded = {};
const lib = f => loaded[f] || (loaded[f] = new Promise((ok, no) => { const s = document.createElement('script'); s.src = 'lib/' + f; s.onload = ok; s.onerror = () => { delete loaded[f]; no(new Error('Không nạp được ' + f)); }; document.head.appendChild(s); }));
const pause = ms => new Promise(r => setTimeout(r, ms || 0));

async function image(blob, max) {
  let im = await createImageBitmap(blob).catch(() => null);
  if (!im) im = await new Promise((ok, no) => { const i = new Image(), u = URL.createObjectURL(blob); i.onload = () => ok(i); i.onerror = () => no(new Error('ảnh hỏng hoặc trình duyệt không đọc được định dạng này')); i.src = u; });
  const w = im.naturalWidth || im.width, h = im.naturalHeight || im.height, k = Math.min(1, max / Math.max(w, h));
  const c = Scan.mk(w * k, h * k), x = Scan.ctx(c); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.imageSmoothingQuality = 'high'; x.drawImage(im, 0, 0, c.width, c.height);
  if (im.close) im.close(); return c;
}

/* ---------- PDF ---------- */
async function pdf(buf, name, tag, onPage, say) {
  await lib('pdf.worker.min.js'); await lib('pdf.min.js');
  const doc = await pdfjsLib.getDocument({ data: new Uint8Array(buf), isEvalSupported: false }).promise;
  for (let i = 1; i <= doc.numPages; i++) {
    say(`Đang đọc ${name}: trang ${i}/${doc.numPages}`);
    const pg = await doc.getPage(i), v0 = pg.getViewport({ scale: 1 }), v = pg.getViewport({ scale: Math.min(4, 2339 / Math.max(v0.width, v0.height)) });
    const c = Scan.mk(v.width, v.height), x = Scan.ctx(c); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height);
    await pg.render({ canvasContext: x, viewport: v }).promise;
    const words = [], tc = await pg.getTextContent();
    for (const it of tc.items) {
      if (!it.str || !it.str.trim()) continue;
      const m = pdfjsLib.Util.transform(v.transform, it.transform), h = Math.hypot(m[2], m[3]); if (Math.abs(m[1]) > Math.abs(m[0]) * .05) continue;
      words.push({ t: it.str.normalize('NFC'), b: { x0: m[4], x1: m[4] + it.width * v.scale, y0: m[5] - h * .8, y1: m[5] + h * .2 }, base: m[5] });
    }
    const chars = words.reduce((s, w) => s + w.t.length, 0);
    await onPage({ canvas: c, words: chars > 40 ? words : null, name: `${name} (tr.${i})`, tag });
    pg.cleanup(); await pause();
  }
  await doc.destroy();
}

/* ---------- Word ---------- */
async function docx(file, onPage, say) {
  const base = file.name.replace(/\.docx?$/i, '');
  if (window.winApp) { // bản Windows: nhờ Microsoft Word dựng trang, đúng 100% kể cả MathType
    say('Đang mở bằng Microsoft Word: ' + file.name);
    const r = await winApp.wordToPdf(file.name, await file.arrayBuffer()).catch(e => ({ error: e.message }));
    if (r && r.pdf) { await pdf(r.pdf, base, 'WORD', onPage, say); return ''; }
  }
  if (/\.doc$/i.test(file.name)) throw new Error('file .doc đời cũ: hãy lưu lại thành .docx hoặc PDF rồi thêm vào');
  say('Đang đọc Word: ' + file.name);
  await lib('jszip.min.js'); await lib('docx-preview.min.js');
  const zip = await JSZip.loadAsync(await file.arrayBuffer());
  const mathType = Object.keys(zip.files).some(f => /embeddings\/oleObject|media\/.*\.(wmf|emf)$/i.test(f));
  const host = document.createElement('div'); host.style.cssText = 'position:fixed;left:-20000px;top:0;background:#fff;color:#000;color-scheme:light';
  document.body.appendChild(host);
  try {
    const eq = await takeMath(zip); await docx_render(eq.length ? await zip.generateAsync({ type: 'blob' }) : file, host); putMath(host, eq);
    await pause(200); await Promise.all([...host.querySelectorAll('img')].map(i => i.decode().catch(() => { i.style.visibility = 'hidden'; })));
    const css = [...host.querySelectorAll('style')].map(s => s.textContent).join('\n'), secs = [...host.querySelectorAll('section')]; let n = 0;
    for (const sec of secs) {
      sec.style.margin = '0'; sec.style.boxShadow = 'none'; sec.style.background = '#fff';
      const W = Math.ceil(sec.offsetWidth), H = Math.ceil(sec.scrollHeight), min = parseFloat(getComputedStyle(sec).minHeight) || W * Math.SQRT2;
      const words = domWords(sec), k = Math.min(2.4, 2339 / Math.max(W, min));
      // cắt trang dài tại khoảng trắng giữa hai dòng
      const cs = getComputedStyle(sec), pt = parseFloat(cs.paddingTop) || 60, pb = parseFloat(cs.paddingBottom) || 60, cuts = [0];
      if (H > min * 1.03) {
        const T = sec.getBoundingClientRect().top;
        const lines = words.map(w => [w.b.y0 - 1, w.b.y1 + 1]).concat([...sec.querySelectorAll('img,math,svg')].map(e => { const r = e.getBoundingClientRect(); return [r.top - T, r.bottom - T]; }));
        while (H - cuts[cuts.length - 1] > min * 1.03 - (cuts.length > 1 ? pt : 0)) {
          const from = cuts[cuts.length - 1]; let y = from + min - pb - (cuts.length > 1 ? pt : 0);
          for (let t = 0; t < 60; t++) { const hit = lines.filter(l => l[0] < y && l[1] > y && l[1] - l[0] < min * .5); if (!hit.length) break; y = Math.min(...hit.map(l => l[0])) - 1; }
          if (y < from + min * .3) y = from + min - pb - pt; cuts.push(y);
        }
      }
      cuts.push(H);
      const big = await snap(sec, css, W, H, k);
      for (let i = 0; i < cuts.length - 1; i++) {
        const y0 = cuts[i], y1 = cuts[i + 1], top = i ? pt : 0, c = Scan.mk(W * k, Math.max(min, i ? 0 : y1 - y0) * k), x = Scan.ctx(c);
        if (cuts.length > 2 && y1 - y0 < 3) continue;
        x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(big, 0, y0 * k, W * k, (y1 - y0) * k, 0, top * k, W * k, (y1 - y0) * k);
        const ws = words.filter(w => (w.b.y0 + w.b.y1) / 2 >= y0 && (w.b.y0 + w.b.y1) / 2 < y1).map(w => ({ t: w.t, b: { x0: w.b.x0 * k, x1: w.b.x1 * k, y0: (w.b.y0 - y0 + top) * k, y1: (w.b.y1 - y0 + top) * k } }));
        await onPage({ canvas: c, words: ws.length ? ws : null, name: `${base} (tr.${++n})`, tag: 'WORD' }); await pause();
      }
    }
  } finally { host.remove(); }
  return mathType ? 'File Word có công thức MathType hoặc hình WMF, bản web không vẽ được. Hãy dùng bản Windows, hoặc trong Word chọn Lưu thành PDF rồi thêm file PDF.' : '';
}
// Tách mọi công thức ra khỏi file Word, chừa lại dấu đánh số, dựng trang xong mới đặt công thức vào đúng chỗ
async function takeMath(zip) {
  const W = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main', MM = 'http://schemas.openxmlformats.org/officeDocument/2006/math', eq = [];
  for (const f of Object.keys(zip.files).filter(f => /^word\/(document|header\d*|footer\d*|footnotes|endnotes)\.xml$/.test(f))) {
    const d = new DOMParser().parseFromString(await zip.file(f).async('string'), 'text/xml'), L = [...d.getElementsByTagNameNS(MM, 'oMath')]; if (!L.length) continue;
    for (const m of L) {
      const para = m.parentNode.localName === 'oMathPara', r = d.createElementNS(W, 'w:r'), sz = m.getElementsByTagNameNS(W, 'sz')[0], t = d.createElementNS(W, 'w:t');
      if (sz) { const pr = d.createElementNS(W, 'w:rPr'); pr.append(sz.cloneNode(true)); r.append(pr); }
      t.textContent = `⟦M${eq.length}⟧`; r.append(t); eq.push(fromOmml(m).replace('<math ', para ? '<math display="block" ' : '<math ')); m.replaceWith(r);
    }
    for (const p of [...d.getElementsByTagNameNS(MM, 'oMathPara')]) p.replaceWith(...[...p.childNodes].filter(c => c.localName === 'r'));
    zip.file(f, new XMLSerializer().serializeToString(d));
  }
  return eq;
}
function putMath(host, eq) {
  if (!eq.length) return; const tw = document.createTreeWalker(host, NodeFilter.SHOW_TEXT), N = []; while (tw.nextNode()) if (/⟦M\d+⟧/.test(tw.currentNode.data)) N.push(tw.currentNode);
  for (const n of N) { const s = document.createElement('span'); s.innerHTML = n.data.replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]).replace(/⟦M(\d+)⟧/g, (_, i) => eq[+i] || ''); n.replaceWith(...s.childNodes); }
}
const docx_render = (file, host) => window.docx.renderAsync(file, host, host, { useBase64URL: true, inWrapper: false, breakPages: true, ignoreLastRenderedPageBreak: false, renderChanges: false, renderComments: false });
function domWords(sec) {
  const R = sec.getBoundingClientRect(), out = [], tw = document.createTreeWalker(sec, NodeFilter.SHOW_TEXT), rg = document.createRange();
  while (tw.nextNode()) {
    const nd = tw.currentNode; if (nd.parentElement.closest('style,script,annotation')) continue;
    for (const m of nd.data.matchAll(/\S+/g)) {
      rg.setStart(nd, m.index); rg.setEnd(nd, m.index + m[0].length); const r = rg.getBoundingClientRect(); if (!r.width || !r.height) continue;
      const w = { t: m[0].normalize('NFC'), b: { x0: r.left - R.left, x1: r.right - R.left, y0: r.top - R.top, y1: r.bottom - R.top } }, l = out[out.length - 1];
      // Word hay tách một chữ thành nhiều đoạn định dạng: nối lại
      if (l && m.index === 0 && l.end && Math.abs(l.b.x1 - w.b.x0) < 1 && Math.abs(l.b.y0 - w.b.y0) < 3) { l.t += w.t; l.b.x1 = w.b.x1; l.end = m[0].length === nd.data.length; } else { w.end = m.index + m[0].length === nd.data.length; out.push(w); }
    }
  }
  return out;
}
async function snap(sec, css, W, H, k) { // chụp DOM qua SVG để giữ được công thức MathML
  const box = document.createElement('div'); box.setAttribute('xmlns', 'http://www.w3.org/1999/xhtml'); box.style.cssText = 'background:#fff;color:#000';
  const st = document.createElement('style'); st.textContent = css + '\n*{animation:none!important}'; box.append(st, sec.cloneNode(true));
  const body = new XMLSerializer().serializeToString(box), svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${Math.round(W * k)}" height="${Math.round(H * k)}" viewBox="0 0 ${W} ${H}"><foreignObject width="${W}" height="${H}">${body}</foreignObject></svg>`;
  try {
    const im = new Image(); im.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg); await im.decode();
    const c = Scan.mk(W * k, H * k), x = Scan.ctx(c); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(im, 0, 0, c.width, c.height);
    const d = x.getImageData(0, 0, c.width, Math.min(c.height, 1500)).data; let ink = 0; for (let i = 0; i < d.length; i += 40) if (d[i] < 128) ink++;
    if (ink > 3 || !sec.textContent.trim()) return c;
  } catch (e) { console.warn('SVG:', e); }
  await lib('html2canvas.min.js'); return html2canvas(sec, { scale: k, backgroundColor: '#fff' });
}
return { lib, image, pdf, docx, pause };
})();
