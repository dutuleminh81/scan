/* ĐẦU RA: PDF có lớp chữ ẩn, Word có công thức Equation */
window.Out = (() => {
const bytes = b => { const s = atob(b), a = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) a[i] = s.charCodeAt(i); return a; };

async function pdf(opt) { // {count, page(i) -> {W, H, jpg | bits, words}, a4, ocr, title, step}
  for (const f of ['pdf-lib.min.js', 'fontkit.umd.min.js']) await Input.lib(f); if (opt.ocr) await Input.lib('font.js');
  const L = PDFLib, N = L.PDFName, n = L.PDFNumber.of, op = (o, a) => L.PDFOperator.of(o, a), O = L.PDFOperatorNames;
  const doc = await L.PDFDocument.create(); doc.registerFontkit(fontkit);
  const font = opt.ocr ? await doc.embedFont(bytes(window.NOTO_B64), { subset: true, features: { liga: false, clig: false, dlig: false } }) : null, has = font && new Set(font.getCharacterSet());
  // ánh xạ thẳng từng kí tự sang glyph: bỏ bước tách dấu của phông, nếu không "Cho" sẽ bị chép thành "Chọ"
  if (font) { const f = font.embedder.font; f.layout = t => { const glyphs = [...t].map(ch => f.glyphForCodePoint(ch.codePointAt(0))); return { glyphs, positions: glyphs.map(g => ({ xAdvance: g.advanceWidth, yAdvance: 0, xOffset: 0, yOffset: 0 })), advanceWidth: glyphs.reduce((x, g) => x + g.advanceWidth, 0) }; }; }
  for (let i = 0; i < opt.count; i++) {
    const p = await opt.page(i), { W, H } = p; let PW, PH;
    if (opt.a4) { [PW, PH] = W > H ? [841.89, 595.28] : [595.28, 841.89]; } else { PW = W * 72 / 200; PH = H * 72 / 200; }
    const k = Math.min(PW / W, PH / H), dw = W * k, dh = H * k, ox = (PW - dw) / 2, oy = (PH - dh) / 2, pg = doc.addPage([PW, PH]);
    if (p.bits) {
      const ref = doc.context.register(doc.context[p.flate ? 'stream' : 'flateStream'](p.bits, { ...(p.flate ? { Filter: 'FlateDecode' } : {}), Type: 'XObject', Subtype: 'Image', Width: W, Height: H, BitsPerComponent: 1, ColorSpace: 'DeviceGray' }));
      const nm = pg.node.newXObject('Im', ref); pg.pushOperators(L.pushGraphicsState(), op(O.ConcatTransformationMatrix, [dw, 0, 0, dh, ox, oy].map(n)), op(O.DrawObject, [nm]), L.popGraphicsState());
    } else pg.drawImage(await doc.embedJpg(await p.jpg.arrayBuffer()), { x: ox, y: oy, width: dw, height: dh });
    if (font && p.words && p.words.length) {
      const fk = pg.node.newFontDictionary(font.name, font.ref), ops = [L.pushGraphicsState(), op(O.BeginText), op(O.SetTextRenderingMode, [n(3)])];
      for (const w of p.words) {
        const t = [...w.t].filter(ch => has.has(ch.codePointAt(0))).join(''); if (!t.trim()) continue;
        const h = (w.h || w.b.y1 - w.b.y0) * k, size = Math.max(3, Math.min(h * .8, 72)), base = w.base || w.b.y1 - (w.b.y1 - w.b.y0) * .2;
        const real = font.widthOfTextAtSize(t, size) || 1, want = Math.max(1, (w.b.x1 - w.b.x0) * k); // co giãn ngang để khối chọn khớp với chữ trong ảnh
        ops.push(op(O.SetFontAndSize, [fk, n(size)]), op(O.SetTextHorizontalScaling, [n(Math.max(20, Math.min(400, want / real * 100)))]), op(O.SetTextMatrix, [1, 0, 0, 1, ox + w.b.x0 * k, oy + (H - base) * k].map(n)), op(O.ShowText, [font.encodeText(t + ' ')]));
      }
      ops.push(op(O.EndText), L.popGraphicsState()); pg.pushOperators(...ops);
    }
    if (opt.step) await opt.step(i);
  }
  doc.setTitle(opt.title); doc.setProducer('Scan tài liệu'); doc.setCreator('Scan tài liệu');
  return new Blob([await doc.save()], { type: 'application/pdf' });
}

/* ---------- Chữ có LaTeX -> các mảnh ---------- */
function parts(s) { // [{t}|{m, block}]
  const o = [], re = /\$\$([\s\S]+?)\$\$|\\\[([\s\S]+?)\\\]|\$((?:\\.|[^$\\\n])+?)\$|\\\((.+?)\\\)/g; let i = 0, m;
  while ((m = re.exec(s))) { if (m.index > i) o.push({ t: s.slice(i, m.index) }); const b = m[1] || m[2]; o.push({ m: (b || m[3] || m[4]).trim(), block: !!b, raw: m[0] }); i = re.lastIndex; }
  if (i < s.length) o.push({ t: s.slice(i) }); return o;
}
const mathml = (tex, block) => katex.renderToString(tex.replace(/\\(lim|max|min)(?=\s*_)/g, '\\$1\\limits').replace(/\\(?:wideparen|overarc|arc)\s*\{/g, '\\overset{\\frown}{').replace(/\\begin\{(align|eqnarray|gather)\*?\}/g, '\\begin{aligned}').replace(/\\end\{(align|eqnarray|gather)\*?\}/g, '\\end{aligned}').replace(/\\vec\s*\{([^{}]{2,})\}/g, '\\overrightarrow{$1}').replace(/\\hat\s*\{([^{}]{2,})\}/g, '\\widehat{$1}'), { output: 'mathml', displayMode: !!block, throwOnError: true, strict: 'ignore' }).replace(/^<span[^>]*>|<\/span>$/g, '');
async function preview(text, el) { // xem trước công thức
  await Input.lib('katex.min.js'); el.textContent = '';
  for (const p of parts(text)) {
    if (p.t !== undefined) { p.t.split(/(\*\*[^*]+\*\*)/).forEach(q => { if (/^\*\*[^*]+\*\*$/.test(q)) { const b = document.createElement('b'); b.textContent = q.slice(2, -2); el.append(b); } else el.append(q); }); continue; }
    const s = document.createElement(p.block ? 'div' : 'span'); s.className = 'mj'; try { s.innerHTML = mathml(p.m, p.block); } catch (_) { s.textContent = p.raw; s.className = 'bad'; } el.append(s);
  }
}
const esc = s => s.replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]).replace(/[\x00-\x08\x0b\x0c\x0e-\x1f]/g, '');
const run = (t, b) => t ? `<w:r>${b ? '<w:rPr><w:b/></w:rPr>' : ''}<w:t xml:space="preserve">${esc(t)}</w:t></w:r>` : '';
function omml(p) { try { return toOmml(mathml(p.m, p.block)); } catch (_) { return run(p.raw); } }
function inline(s) {
  return parts(s).map(p => p.t !== undefined ? p.t.split(/(\*\*[^*]+\*\*)/).map(q => /^\*\*[^*]+\*\*$/.test(q) ? run(q.slice(2, -2), 1) : run(q)).join('') : omml(p)).join('');
}
async function word(texts, title) {
  for (const f of ['jszip.min.js', 'katex.min.js']) await Input.lib(f);
  let body = '';
  texts.forEach((text, pi) => {
    const lines = text.replace(/\$\$([\s\S]+?)\$\$/g, m => m.replace(/\n+/g, ' ')).replace(/\\\[([\s\S]+?)\\\]/g, m => m.replace(/\n+/g, ' ')).split('\n'); let first = pi > 0;
    const P = x => { body += `<w:p>${first ? '<w:pPr><w:pageBreakBefore/></w:pPr>' : ''}${x}</w:p>`; first = false; };
    for (let i = 0; i < lines.length; i++) {
      if (/^\s*\|.*\|\s*$/.test(lines[i])) {
        const rows = []; while (i < lines.length && /^\s*\|.*\|\s*$/.test(lines[i])) { if (!/^[\s|:\-]+$/.test(lines[i])) rows.push(cells(lines[i])); i++; } i--;
        const nc = Math.max(1, ...rows.map(r => r.length)); if (!rows.length) continue; if (first) P('');
        body += `<w:tbl><w:tblPr><w:tblW w:w="5000" w:type="pct"/><w:tblBorders>${['top', 'left', 'bottom', 'right', 'insideH', 'insideV'].map(b => `<w:${b} w:val="single" w:sz="4" w:space="0" w:color="000000"/>`).join('')}</w:tblBorders></w:tblPr><w:tblGrid>${`<w:gridCol w:w="${9600 / nc | 0}"/>`.repeat(nc)}</w:tblGrid>${rows.map(r => `<w:tr>${Array.from({ length: nc }, (_, j) => `<w:tc><w:tcPr><w:tcW w:w="${9600 / nc | 0}" w:type="dxa"/></w:tcPr><w:p>${inline(r[j] || '')}</w:p></w:tc>`).join('')}</w:tr>`).join('')}</w:tbl><w:p/>`;
      } else if (lines[i].trim() || first) P(inline(lines[i].replace(/^#{1,4}\s+(.*)$/, '**$1**').trim()));
    }
  });
  const ns = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:m="http://schemas.openxmlformats.org/officeDocument/2006/math"', X = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>', z = new JSZip();
  z.file('[Content_Types].xml', X + '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/><Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/></Types>');
  z.file('_rels/.rels', X + '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/></Relationships>');
  z.file('docProps/core.xml', X + `<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:title>${esc(title)}</dc:title></cp:coreProperties>`);
  z.file('word/_rels/document.xml.rels', X + '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>');
  z.file('word/styles.xml', X + `<w:styles ${ns}><w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Times New Roman" w:hAnsi="Times New Roman" w:cs="Times New Roman" w:eastAsia="Times New Roman"/><w:sz w:val="26"/><w:szCs w:val="26"/><w:lang w:val="vi-VN"/></w:rPr></w:rPrDefault><w:pPrDefault><w:pPr><w:spacing w:after="80" w:line="276" w:lineRule="auto"/></w:pPr></w:pPrDefault></w:docDefaults><w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/></w:style></w:styles>`);
  z.file('word/document.xml', X + `<w:document ${ns}><w:body>${body}<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1134" w:right="1134" w:bottom="1134" w:left="1134" w:header="567" w:footer="567" w:gutter="0"/></w:sectPr></w:body></w:document>`);
  return z.generateAsync({ type: 'blob', compression: 'DEFLATE', mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' });
}
function cells(l) { // tách ô theo | nhưng không cắt trong $...$
  const o = []; let c = '', m = false; for (const ch of l.trim().slice(1, -1)) { if (ch === '$') m = !m; if (ch === '|' && !m) { o.push(c.trim()); c = ''; } else c += ch; } o.push(c.trim()); return o;
}

/* ---------- Tách PDF: chép nguyên trang gốc nên chữ và hình không giảm chất lượng ---------- */
async function split(buf, groups, step) { // groups: mảng các mảng số trang, tính từ 0
  await Input.lib('pdf-lib.min.js'); let src; try { src = await PDFLib.PDFDocument.load(buf); } catch (e) { throw new Error(/encrypt/i.test(e.message) ? 'file PDF có mật khẩu, hãy gỡ mật khẩu rồi tách' : 'file PDF hỏng, không đọc được'); }
  const out = []; for (const g of groups) { const d = await PDFLib.PDFDocument.create(); for (const p of await d.copyPages(src, g)) d.addPage(p); out.push(new Blob([await d.save()], { type: 'application/pdf' })); if (step) await step(out.length); } return out;
}
async function zip(files) { await Input.lib('jszip.min.js'); const z = new JSZip(); for (const f of files) z.file(f.name, f.blob); return z.generateAsync({ type: 'blob', mimeType: 'application/zip' }); }

/* ---------- Lưu file ---------- */
async function save(name, blob) {
  if (window.claude) {
    const d = await claude.use('downloads'); if (!d) throw new Error('khung xem này không cho tải file, hãy mở trang trong trình duyệt');
    await d.save({ filename: name, data: blob }); return;
  }
  if (window.iosApp) return iosApp.save([{ name, blob }]);
  if (window.androidApp) { // bản Android: ghi vào Tải xuống/Scan_PDF theo từng khúc
    let e = androidApp.open(name, blob.type); if (e) throw new Error(e); const N = 393216;
    for (let i = 0; i < blob.size; i += N) {
      const a = new Uint8Array(await blob.slice(i, i + N).arrayBuffer()); let s = ''; for (let j = 0; j < a.length; j += 32768) s += String.fromCharCode.apply(null, a.subarray(j, j + 32768));
      e = androidApp.write(btoa(s)); if (e) throw new Error(e);
    }
    e = androidApp.close(); if (e) throw new Error(e); return;
  }
  const u = URL.createObjectURL(blob), a = document.createElement('a'); a.href = u; a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 60000);
}
return { pdf, word, preview, save, split, zip };
})();
