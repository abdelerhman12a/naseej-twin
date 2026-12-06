const C = 'naseej-v4';
const ASSETS = ['./', './index.html', './app.css', './manifest.webmanifest', './js/app.js', './js/store.js', './js/sources.js', './js/pack.js', './js/twin.js', './js/srs.js', './js/gym.js', './js/views.js', './js/glossary.js', './js/ics.js', './js/sample.js', './icons/icon.svg'];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(C).then(c => c.addAll(ASSETS)).then(() => self.skipWaiting()).catch(() => {}));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== C).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET') return;
  if (u.origin !== location.origin) return; // المصادر بتروح للشبكة على طول
  e.respondWith(
    caches.match(e.request).then(hit => hit || fetch(e.request).then(r => {
      const copy = r.clone();
      caches.open(C).then(c => c.put(e.request, copy)).catch(() => {});
      return r;
    }).catch(() => caches.match('./index.html')))
  );
});
