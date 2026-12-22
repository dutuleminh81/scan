/* IPHONE, IPAD: lưu và gửi file, nhận file từ app khác, chừa tai thỏ, chạy không cần mạng.
   Có hai kiểu chạy: app iOS thật (thư mục ios/, có cầu nối webkit.messageHandlers.scan) và trang web thêm vào màn hình chính. */
(() => {
const app = window.webkit?.messageHandlers?.scan, ios = /iP(hone|ad|od)/.test(navigator.userAgent) || navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1;
const web = !app && !window.androidApp && !window.winApp && !window.claude && location.protocol === 'https:';
if (web) { // trang web: có biểu tượng riêng, mở lại được khi mất mạng
  const l = document.createElement('link'); l.rel = 'manifest'; l.href = 'manifest.webmanifest'; document.head.append(l);
  if (navigator.serviceWorker) addEventListener('load', () => navigator.serviceWorker.register('sw.js').then(() => navigator.serviceWorker.ready).then(r => r.active.postMessage('lib')).catch(e => console.warn('Lưu để dùng không cần mạng:', e.message)));
}
if (!ios && !app) return;

document.querySelector('meta[name=viewport]').content = 'width=device-width,initial-scale=1,viewport-fit=cover';
const st = document.createElement('style'); // chữ trong ô nhập từ 16px trở lên thì iOS không tự phóng to màn hình
st.textContent = `body{padding:env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left)}
input,select,textarea,#dlg input,#dlg select{font-size:16px}button,label,.pg,summary{-webkit-user-select:none;user-select:none;-webkit-touch-callout:none;touch-action:manipulation}
@media(max-width:800px){#cam{padding:calc(10px + env(safe-area-inset-top)) 10px calc(10px + env(safe-area-inset-bottom))}.text aside{padding-bottom:env(safe-area-inset-bottom)}dialog.big{padding:calc(10px + env(safe-area-inset-top)) 10px calc(10px + env(safe-area-inset-bottom))}}`;
document.head.append(st);
if (navigator.storage?.persist) navigator.storage.persist().catch(() => { });
if (!app && !(web && navigator.canShare)) return; // mở trong khung khác thì giữ cách tải file sẵn có

const queue = []; let last = [], asked = false;
const b64 = a => { let s = ''; for (let i = 0; i < a.length; i += 32768) s += String.fromCharCode.apply(null, a.subarray(i, i + 32768)); return btoa(s); };
async function write({ name, blob }) { // ghi từng khúc vào Tệp > Trên iPhone > Scan tài liệu
  const N = 786432; await app.postMessage({ op: 'open', name });
  for (let i = 0; i < blob.size; i += N) await app.postMessage({ op: 'write', data: b64(new Uint8Array(await blob.slice(i, i + N).arrayBuffer())) });
  return app.postMessage({ op: 'close' });
}
window.iosApp = {
  where: app ? ' Đã lưu trong app Tệp, mục Scan tài liệu.' : ' Bấm Gửi để lưu vào Tệp hoặc gửi đi.',
  async save(files) { // files: [{name, blob}]
    if (!app) { last = files.map(f => new File([f.blob], f.name, { type: f.blob.type })); return; }
    const L = []; for (const f of files) L.push(await write(f)); last = L;
  },
  send(share) { // luôn được gọi từ một lần bấm nút, vì iOS chỉ mở bảng chia sẻ khi có người bấm
    if (app) return app.postMessage({ op: share ? 'share' : 'view', files: last });
    return navigator.share({ files: last }).catch(e => { if (e.name !== 'AbortError') document.getElementById('msg').textContent = 'Không mở được bảng chia sẻ: ' + e.message; });
  },
  // app iOS gọi push khi có file mở từ app khác; giao diện lấy ra bằng shared(), giống bản Android
  push(list) { queue.push(...list); if (asked && window.onShared) window.onShared(); },
  shared() { asked = true; return JSON.stringify(queue.splice(0)); }
};
if (!app) document.getElementById('bOpen').hidden = true;
})();
