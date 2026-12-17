// My Movies service worker.
// App shell (pages, index.html, data.js, manifest, sw-driven files): network-first with a 3.5s timeout, cache fallback -> updates show on next open when online, still works offline.
// Posters/icons: cache-first, refreshed in the background.
const VERSION = 'mm-v10';
const ASSETS = [
  "./",
  "./cast.js",
  "./data.js",
  "./heads-1.jpg",
  "./heads-10.jpg",
  "./heads-11.jpg",
  "./heads-12.jpg",
  "./heads-13.jpg",
  "./heads-14.jpg",
  "./heads-2.jpg",
  "./heads-3.jpg",
  "./heads-4.jpg",
  "./heads-5.jpg",
  "./heads-6.jpg",
  "./heads-7.jpg",
  "./heads-8.jpg",
  "./heads-9.jpg",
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
  "./posters-14.jpg",
  "./posters-2.jpg",
  "./posters-3.jpg",
  "./posters-4.jpg",
  "./posters-5.jpg",
  "./posters-6.jpg",
  "./posters-7.jpg",
  "./posters-8.jpg",
  "./posters-9.jpg"
];
const SHELL = new Set(['', 'index.html', 'data.js', 'cast.js', 'manifest.webmanifest']);

self.addEventListener('install', e => {
  // bypass the HTTP cache so a fresh deploy is precached, not a stale copy
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(ASSETS.map(u => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    const old = (await caches.keys()).filter(k => k !== VERSION);
    await Promise.all(old.map(k => caches.delete(k)));
    await self.clients.claim();
    // upgraded from an older cache: reload open windows once so they show the new version right away
    if (old.length) {
      const cs = await self.clients.matchAll({ type: 'window' });
      cs.forEach(c => { try { c.navigate(c.url); } catch (err) {} });
    }
  })());
});

function isShell(req, url) {
  if (req.mode === 'navigate') return true;
  const base = new URL('./', self.registration.scope).pathname;
  if (!url.pathname.startsWith(base)) return false;
  return SHELL.has(url.pathname.slice(base.length));
}

async function networkFirst(req, cache) {
  const key = req.mode === 'navigate' ? './index.html' : req;
  try {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 3500);
    const res = await fetch(req, { cache: 'no-cache', signal: ctrl.signal });
    clearTimeout(timer);
    if (res && res.ok) { cache.put(key, res.clone()); return res; }
    throw new Error('bad response');
  } catch (err) {
    const hit = await cache.match(key, { ignoreSearch: true }) || (req.mode === 'navigate' ? await cache.match('./') : null);
    if (hit) return hit;
    throw err;
  }
}

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;
  e.respondWith(
    caches.open(VERSION).then(async cache => {
      if (isShell(req, url)) return networkFirst(req, cache);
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
