const CACHE_VERSION = 'fitops-static-v3';
const STATIC_SHELL = [
  '/',
  '/index.html',
  '/offline.html',
  '/manifest.webmanifest',
  '/fittrack.webmanifest',
  '/fittrack-app.html',
  '/icons/icon-192.png',
  '/icons/icon-512.png',
  '/icons/fittrack-192.png',
  '/icons/fittrack-512.png',
  '/images/hero-fitness.svg',
  '/images/hero-products.svg',
  '/images/cat-protein.svg',
  '/images/cat-supplements.svg',
  '/images/cat-equipment.svg',
  '/images/cat-accessories.svg',
  '/images/cat-wellness.svg',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_VERSION).then((cache) => cache.addAll(STATIC_SHELL))
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((k) => k !== CACHE_VERSION).map((k) => caches.delete(k)))
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener('message', (event) => {
  if (event.data?.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);

  // SECURITY: Never cache API calls, authenticated responses, customer records, or health data
  if (url.origin !== self.location.origin || url.pathname.startsWith('/api/')) {
    return;
  }

  // SPA navigation: network-first with offline fallback
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request).catch(() =>
        caches.match('/index.html').then((cached) => cached || caches.match('/offline.html'))
      )
    );
    return;
  }

  // Safe static assets: cache-first with background refresh
  const isStatic =
    url.pathname.startsWith('/assets/') ||
    url.pathname.startsWith('/images/') ||
    url.pathname.startsWith('/icons/') ||
    url.pathname === '/manifest.webmanifest';

  if (isStatic) {
    event.respondWith(
      caches.match(request).then((cached) => {
        const fetched = fetch(request)
          .then((res) => {
            if (res && res.status === 200) {
              const clone = res.clone();
              caches.open(CACHE_VERSION).then((cache) => cache.put(request, clone));
            }
            return res;
          })
          .catch(() => cached);
        return cached || fetched;
      })
    );
  }
});
