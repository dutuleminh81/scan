/* OCR: Tesseract chạy ngay trong máy (không cần mạng) và AI đọc công thức Toán ra LaTeX */
window.Ocr = (() => {
const cores = navigator.hardwareConcurrency || 2, mem = navigator.deviceMemory || 4, MAX = mem < 3 ? 1 : Math.max(1, Math.min(mem < 6 ? 2 : 3, cores >> 1));
const idle = [], wait = []; let made = 0; const urls = {};
async function script(lang) {
  if (urls[lang]) return urls[lang]; const ls = lang.split('+'); await Promise.all(['tesseract.min.js', 'ocr-core.js', ...ls.map(l => `ocr-${l}.js`)].map(Input.lib));
  // gộp lõi + dữ liệu ngôn ngữ vào một worker, nên mở bằng file:// vẫn chạy
  const shim = `const D=${JSON.stringify(Object.fromEntries(ls.map(l => [l, OCR_LANG[l]])))};const F=self.fetch;self.fetch=(u,o)=>{const m=/([a-z]+)\\.traineddata/.exec(String(u));if(m&&D[m[1]]){const s=atob(D[m[1]]),a=new Uint8Array(s.length);for(let i=0;i<s.length;i++)a[i]=s.charCodeAt(i);return Promise.resolve(new Response(a))}return F(u,o)};\n`;
  return urls[lang] || (urls[lang] = URL.createObjectURL(new Blob([shim, OCR_CORE, '\n;self.TesseractCore=TesseractCore;\n', OCR_WORKER], { type: 'text/javascript' })));
}
async function make(lang) {
  const o = { lang, prog: null }; o.w = await Tesseract.createWorker(lang, 1, { workerPath: await script(lang), workerBlobURL: false, langPath: 'https://local.invalid', cacheMethod: 'none', logger: m => { if (m.status === 'recognizing text' && o.prog) o.prog(m.progress); } });
  await o.w.setParameters({ preserve_interword_spaces: '1', user_defined_dpi: '200' }); return o;
}
async function take(lang) { // mượn một bộ nhận dạng; hết thì xếp hàng
  for (;;) {
    const i = idle.findIndex(o => o.lang === lang); if (i >= 0) return idle.splice(i, 1)[0];
    if (made >= MAX && idle.length) { made--; await idle.pop().w.terminate(); }
    if (made < MAX) { made++; try { await script(lang); return await make(lang); } catch (e) { made--; const n = wait.shift(); if (n) n(); throw e; } }
    await new Promise(r => wait.push(r));
  }
}
const give = o => { idle.push(o); const n = wait.shift(); if (n) n(); };
async function read(image, lang, prog) { // image: canvas hoặc Blob
  const o = await take(lang); o.prog = prog; let data;
  try { ({ data } = await o.w.recognize(image, {}, { text: true, blocks: true })); } finally { o.prog = null; give(o); }
  const words = [];
  for (const b of data.blocks || []) for (const p of b.paragraphs) for (const l of p.lines) for (const x of l.words) {
    if (!x.text.trim() || x.confidence < 25 && !(l.confidence >= 70 && /\p{L}{2}/u.test(x.text))) continue; // chữ mờ trong dòng đọc tốt vẫn giữ, để không hụt chữ khi tìm
    const s = l.baseline, dx = s.x1 - s.x0 || 1, mid = (x.bbox.x0 + x.bbox.x1) / 2, base = s.y0 + (s.y1 - s.y0) * (mid - s.x0) / dx;
    words.push({ t: x.text.normalize('NFC'), b: x.bbox, base: base > x.bbox.y0 && base <= x.bbox.y1 + 3 ? base : null, h: l.bbox.y1 - l.bbox.y0 });
  }
  return { text: (data.text || '').normalize('NFC').replace(/\n{3,}/g, '\n\n').trim(), words };
}

/* ---------- AI đọc công thức ---------- */
const PROMPT = `Chép lại chính xác toàn bộ nội dung trang tài liệu trong ảnh.
- Giữ nguyên tiếng Việt có dấu, số câu, xuống dòng và thứ tự như bản gốc.
- Mọi công thức, biểu thức, kí hiệu Toán viết bằng LaTeX: trong dòng đặt giữa $...$, đứng riêng một dòng đặt giữa $$...$$.
- Hệ phương trình dùng \\begin{cases}...\\end{cases}, vectơ dùng \\vec{} hoặc \\overrightarrow{}, góc dùng \\widehat{}, cung dùng \\overset{\\frown}{}. Số thập phân kiểu Việt Nam viết 2{,}5.
- Bốn phương án A. B. C. D. giữ đúng cách xuống dòng như trong ảnh.
- Bảng viết dạng | ô 1 | ô 2 |, mỗi hàng một dòng, không cần hàng gạch ngang.
- Hình vẽ ghi [Hình: mô tả ngắn].
- Không giải bài, không sửa đề, không thêm lời dẫn. Chỗ không đọc được ghi [?].
Chỉ trả về nội dung đã chép.`;
let sample = null, sampleImg = false;
const online = !!window.claude;
const ready = online ? (async () => { try { sample = await claude.use('sample'); if (sample) sampleImg = !!(await sample.limits()).images; } catch (_) { } return sampleImg; })() : Promise.resolve(false);
const store = { get: k => { try { return localStorage.getItem(k) || ''; } catch (_) { return ''; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch (_) { } } };
const small = async c => new Promise(r => Scan.shrink(c, 1800).toBlob(r, 'image/jpeg', .88));
const b64 = async b => { const a = new Uint8Array(await b.arrayBuffer()); let s = ''; for (let i = 0; i < a.length; i += 32768) s += String.fromCharCode.apply(null, a.subarray(i, i + 32768)); return btoa(s); };
const clean = t => t.replace(/^```[a-z]*\n?|\n?```\s*$/g, '').trim();
// Mô hình Gemini đọc được ảnh, theo tài liệu Google tháng 12/2026. Bấm Kiểm tra khóa sẽ tải thêm danh sách thật của khóa đó.
const MODEL = 'gemini-helium', KNOWN = [['gemini-helium', 'Helium: nhanh, có gói miễn phí (nên dùng)'], ['gemini-4-carbon', '4 Carbon: suy luận mạnh nhất, trả phí'], ['gemini-4-neon', '4 Neon: mạnh và nhanh, trả phí'], ['gemini-4-hydrogen', '4 Hydrogen: có gói miễn phí'], ['gemini-3.8-flash', '3.8 Flash: đời trước, có gói miễn phí']];
if (store.get('scan.model') === 'gemini-3.8-flash' && !store.get('scan.model3')) store.set('scan.model', MODEL); store.set('scan.model3', '1'); // mặc định cũ chuyển sang bản mới, chỉ một lần
const nap = ms => new Promise(r => setTimeout(r, ms));
async function gem(path, key, body, stop) {
  for (let n = 0; ; n++) {
    let r; try { r = await fetch('https://generativelanguage.googleapis.com/v1beta/' + path, { method: body ? 'POST' : 'GET', headers: { 'x-goog-api-key': key, 'Content-Type': 'application/json' }, body: body && JSON.stringify(body) }); } catch (_) { if (n < 2) { await nap(1500); continue; } throw new Error('không nối được tới Google, hãy kiểm tra mạng'); }
    const j = await r.json().catch(() => ({})); if (r.ok) return j; const m = (j.error && j.error.message) || '';
    if (r.status === 400 && body && body.generationConfig) { const { generationConfig, store: _, ...rest } = body; body = rest; continue; } // mô hình không nhận tùy chọn phụ
    if ((r.status === 429 || r.status >= 500) && n < 4 && !(stop && stop())) { const w = /"?retryDelay"?:\s*"?(\d+)/.exec(JSON.stringify(j)); await nap(Math.min(40, w ? +w[1] + 1 : 2 ** n * 2) * 1000); if (!(stop && stop())) continue; }
    throw new Error(r.status === 429 ? 'hết lượt dùng tạm thời hoặc mô hình này cần trả phí, hãy chọn Helium hoặc thử lại sau ít phút' : r.status === 404 ? 'mô hình này không còn dùng được, hãy chọn mô hình khác' : /API key/i.test(m) || r.status === 401 || r.status === 403 ? 'khóa API không đúng hoặc chưa được cấp quyền' : r.status >= 500 ? 'máy chủ Google đang quá tải, hãy thử lại sau ít phút' : m || 'lỗi ' + r.status);
  }
}
const models = async key => { // [[mã, tên hiển thị]], mô hình đã biết đứng trước
  const L = (await gem('models?pageSize=1000', key)).models.filter(m => (m.supportedGenerationMethods || []).includes('generateContent')).map(m => m.name.replace('models/', '')).filter(n => /^gemini/.test(n) && !/tts|image|live|audio|embedding|robotics|computer|transcribe|translate|decision|banana|omni|customtools/.test(n));
  return [...KNOWN.filter(k => L.includes(k[0])), ...L.filter(n => !KNOWN.some(k => k[0] === n)).sort().reverse().map(n => [n, n])];
};
async function math(canvas, stop) {
  const img = await small(canvas);
  if (online) {
    if (!await ready) throw new Error('phiên này không cho phép dùng AI đọc ảnh');
    const r = await sample(PROMPT, { images: [img], modelTier: 'default' }); return clean(r.text) + (r.truncated ? '\n[Nội dung bị cắt vì quá dài]' : '');
  }
  const key = store.get('scan.key'); if (!key) { const e = new Error('chưa có khóa API'); e.needKey = true; throw e; }
  const j = await gem(`models/${encodeURIComponent(store.get('scan.model') || MODEL)}:generateContent`, key, { contents: [{ parts: [{ inlineData: { mimeType: 'image/jpeg', data: await b64(img) } }, { text: PROMPT }] }], generationConfig: { thinkingConfig: { thinkingLevel: 'LOW' } }, store: false }, stop); // store: false để Google không lưu ảnh đề vào nhật ký của dự án
  const c = (j.candidates || [])[0], t = c && c.content && (c.content.parts || []).filter(p => !p.thought).map(p => p.text || '').join(''); if (!t) throw new Error('AI không trả về nội dung'); return clean(t);
}
return { read, size: MAX, math, models, KNOWN, MODEL, store, online, ready };
})();
