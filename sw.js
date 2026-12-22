const CACHE = 'qatoolkit-v2.3.0';
const ASSETS = [
  './',
  './index.html',
  './css/app.css?v=2.3.0',
  './js/registry.js?v=2.3.0',
  './js/ui.js?v=2.3.0',
  './js/units.js?v=2.3.0',
  './js/icons.js?v=2.3.0',
  './js/stats-core.js?v=2.3.0',
  './js/router.js?v=2.3.0',
  './js/app.js?v=2.3.0',
  './modules/stackup/math.js?v=2.3.0',
  './modules/stackup/view.js?v=2.3.0',
  './modules/uncertainty/math.js?v=2.3.0',
  './modules/uncertainty/view.js?v=2.3.0',
  './modules/statistics/math.js?v=2.3.0',
  './modules/statistics/view.js?v=2.3.0',
  './modules/isofits/math.js?v=2.3.0',
  './modules/isofits/view.js?v=2.3.0',
  './modules/hardness/math.js?v=2.3.0',
  './modules/hardness/view.js?v=2.3.0',
  './modules/torque/math.js?v=2.3.0',
  './modules/torque/view.js?v=2.3.0',
  './modules/sealgroove/math.js?v=2.3.0',
  './modules/sealgroove/view.js?v=2.3.0',
  './modules/threads/math.js?v=2.3.0',
  './modules/threads/view.js?v=2.3.0',
  './modules/gdt/view.js?v=2.3.0',
  './modules/tools/math.js?v=2.3.0',
  './modules/tools/view.js?v=2.3.0',
  './icon.svg',
  './icons/apple-touch-icon.png',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/favicon-32.png',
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
