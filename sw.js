// My Movies service worker: precache everything, serve cache-first so the app works offline.
const VERSION = 'mm-v1';
const ASSETS = [
  "./",
  "./data.js",
  "./icon-192.png",
  "./icon-512.png",
  "./icon-maskable-512.png",
  "./index.html",
  "./manifest.webmanifest",
  "./posters-1.jpg",
  "./posters-10.jpg",
  "./posters-11.jpg",
  "./posters-12.jpg",
  "./posters-13.jpg",
  "./posters-2.jpg",
  "./posters-3.jpg",
  "./posters-4.jpg",
  "./posters-5.jpg",
  "./posters-6.jpg",
  "./posters-7.jpg",
  "./posters-8.jpg",
  "./posters-9.jpg"
];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;
  e.respondWith(
    caches.open(VERSION).then(async cache => {
      const hit = await cache.match(req, { ignoreSearch: true });
      if (hit) {
        // refresh in the background when online
        fetch(req).then(res => { if (res && res.ok) cache.put(req, res.clone()); }).catch(() => {});
        return hit;
      }
      try {
        const res = await fetch(req);
        if (res && res.ok) cache.put(req, res.clone());
        return res;
      } catch (err) {
        if (req.mode === 'navigate') {
          const idx = await cache.match('./index.html');
          if (idx) return idx;
        }
        throw err;
      }
    })
  );
});
