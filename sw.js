/* Giữ bản sao của app trong máy để mở được khi không có mạng. Chỉ dùng khi app chạy như trang web.
   Mã của app: lấy bản mới trên mạng trước, mạng chậm hoặc mất thì dùng bản đã lưu. Thư viện lớn trong lib/: dùng bản đã lưu, cập nhật ngầm. */
const C = 'scan-tai-lieu', LIB = ['docx-preview.min.js', 'font.js', 'fontkit.umd.min.js', 'html2canvas.min.js', 'jsqr.js', 'jszip.min.js', 'katex.min.js', 'ocr-core.js', 'ocr-eng.js', 'ocr-vie.js', 'pdf-lib.min.js', 'pdf.min.js', 'pdf.worker.min.js', 'qrcode.js', 'tesseract.min.js'].map(f => 'lib/' + f);
self.addEventListener('install', e => e.waitUntil((async () => {
  const c = await caches.open(C), html = await (await fetch('./', { cache: 'reload' })).text(), js = [...html.matchAll(/<script src="([^":]+)"/g)].map(m => m[1]); // tự lấy danh sách trong index.html nên thêm file mới không phải sửa ở đây
  await c.addAll(['./', 'manifest.webmanifest', 'icon-180.png', 'icon-512.png', ...js].map(u => new Request(u, { cache: 'reload' }))); await self.skipWaiting();
})()));
self.addEventListener('activate', e => e.waitUntil((async () => { await self.clients.claim(); })()));
const got = async (c, q) => { const r = await fetch(q); if (r.ok) await c.put(q, r.clone()); return r; };
self.addEventListener('message', e => { if (e.data === 'lib') e.waitUntil((async () => { const c = await caches.open(C); for (const f of LIB) if (!await c.match(f)) await got(c, new Request(f)).catch(() => { }); })()); });
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin) return; // ảnh gửi tới Gemini không đi qua đây
  e.respondWith((async () => {
    const c = await caches.open(C), old = await c.match(e.request, { ignoreSearch: true }), net = got(c, e.request);
    if (!old) return net; if (u.pathname.includes('/lib/')) { e.waitUntil(net.catch(() => { })); return old; }
    return Promise.race([net.catch(() => old), new Promise(r => setTimeout(() => r(old), 3000))]);
  })());
});
