const CACHE = 'qatoolkit-v1.1.0';
const ASSETS = [
  './',
  './index.html',
  './css/app.css?v=1.1.0',
  './js/registry.js?v=1.1.0',
  './js/ui.js?v=1.1.0',
  './js/router.js?v=1.1.0',
  './js/app.js?v=1.1.0',
  './modules/stackup/math.js?v=1.1.0',
  './modules/stackup/view.js?v=1.1.0',
  './modules/uncertainty/math.js?v=1.1.0',
  './modules/uncertainty/view.js?v=1.1.0',
  './icon.svg',
  './manifest.webmanifest',
];
self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('qatoolkit-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  e.respondWith(caches.match(e.request).then(hit => hit || fetch(e.request)));
});
