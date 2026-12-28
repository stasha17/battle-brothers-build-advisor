/* Battle Brothers Build Advisor — Service Worker (Instant Cache-First + Background Revalidate) */
const CACHE_NAME = 'bb-advisor-v14';
const CORE_ASSETS = [
  './',
  './index.html',
  './styles.css',
  './js/data.js',
  './js/crests.js',
  './js/portraits.js',
  './js/parser.js',
  './js/engine.js',
  './js/app.js',
  './manifest.webmanifest',
  './icons/icon.svg',
  './icons/icon-192.png',
  './icons/icon-512.png'
];

function fetchWithTimeout(req, ms) {
  if (typeof AbortController === 'undefined') return fetch(req);
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), ms);
  return fetch(req, { signal: ctrl.signal }).finally(() => clearTimeout(timer));
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll(CORE_ASSETS))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);
  // Always hit live network for API requests (handled with 5s timeout in app.js)
  if (url.pathname.includes('/api/')) return;
  if (url.origin !== self.location.origin) return;

  // Stale-while-revalidate: serve cache IMMEDIATELY so the Android splash logo never hangs!
  event.respondWith(
    caches.match(req).then((cached) => {
      const revalidate = fetchWithTimeout(req, 4000)
        .then((res) => {
          if (res && res.ok) {
            const clone = res.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(req, clone)).catch(() => {});
          }
          return res;
        })
        .catch(() => null);

      if (cached) {
        event.waitUntil(revalidate);
        return cached;
      }

      return revalidate.then((res) => res || caches.match('./index.html'));
    })
  );
});
