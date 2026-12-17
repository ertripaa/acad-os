/* ACAD//OS · service worker: caché del shell para uso sin conexión */
const VER = 'akados-v1.3';
const SHELL = ['./', './index.html', './style.css', './app.js', './drive.js', './manifest.json',
  './fonts/jetbrains-mono-400.woff2', './fonts/jetbrains-mono-700.woff2',
  './icons/icon-192.png', './icons/icon-512.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VER).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== VER).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== self.location.origin) return;
  e.respondWith(
    caches.match(e.request).then(hit => hit || fetch(e.request).then(res => {
      const copy = res.clone();
      caches.open(VER).then(c => c.put(e.request, copy));
      return res;
    })).catch(() => caches.match('./index.html'))
  );
});
