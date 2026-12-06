// الشبكة الأول (عشان التحديثات توصل)، والكاش بديل لما النت يقطع.
const C = 'naseej-v6';
const ASSETS = ['./', './index.html', './app.css?v=13', './manifest.webmanifest',
  './js/app.js?v=13', './js/store.js?v=13', './js/sources.js?v=13', './js/pack.js?v=13', './js/twin.js?v=13',
  './js/srs.js?v=13', './js/gym.js?v=13', './js/views.js?v=13', './js/glossary.js?v=13', './js/ics.js?v=13',
  './js/sample.js?v=13', './icons/icon.svg'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(C).then(c => c.addAll(ASSETS)).catch(() => {}).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(ks => Promise.all(ks.filter(k => k !== C).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  e.respondWith((async () => {
    try {
      const r = await fetch(e.request, { cache: 'no-cache' });
      if (r && r.ok) { const c = await caches.open(C); c.put(e.request, r.clone()); }
      return r;
    } catch (_) {
      const hit = await caches.match(e.request);
      if (hit) return hit;
      if (e.request.mode === 'navigate') {
        const shell = await caches.match('./index.html');
        if (shell) return shell;
      }
      return new Response('غير متصل', { status: 504, headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
    }
  })());
});
