const CACHE_NAME = 'xocson-offline-v10';
const PRECACHE_URLS = [
  '/',
  '/index.html',
  '/manifest.webmanifest',
  '/icon.svg',
  '/pwa-192x192.png',
  '/pwa-512x512.png',
  '/apple-touch-icon.png',
];

const STATIC_EXT_RE = /\.(?:js|css|svg|png|jpg|jpeg|webp|woff2?|json|webmanifest)$/i;
const NAV_TIMEOUT_MS = 1500;

function fetchWithTimeout(request, timeoutMs) {
  if (typeof AbortController === 'undefined') {
    return fetch(request);
  }
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  return fetch(request, { signal: controller.signal }).finally(() => clearTimeout(timer));
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) =>
        Promise.allSettled(
          PRECACHE_URLS.map((url) =>
            fetch(url, { cache: 'reload' }).then((res) => {
              if (res && res.ok) return cache.put(url, res);
              return undefined;
            })
          )
        )
      )
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);

  // Gracefully silence external font requests while offline so zero errors/stalls occur
  if (
    url.hostname === 'fonts.googleapis.com' ||
    url.hostname === 'fonts.gstatic.com'
  ) {
    event.respondWith(
      caches.open(CACHE_NAME).then(async (cache) => {
        const cached = await cache.match(event.request);
        if (cached) return cached;
        try {
          const res = await fetchWithTimeout(event.request, 1200);
          if (res && (res.status === 200 || res.type === 'opaque')) {
            cache.put(event.request, res.clone());
          }
          return res;
        } catch {
          if (url.hostname === 'fonts.googleapis.com') {
            return new Response('', {
              status: 200,
              headers: { 'Content-Type': 'text/css; charset=utf-8' },
            });
          }
          return new Response('', { status: 200 });
        }
      })
    );
    return;
  }

  if (url.origin !== self.location.origin) return;

  // Never cache Vite dev module endpoints, API routes, or WebSocket handshakes
  if (
    url.pathname.startsWith('/src/') ||
    url.pathname.startsWith('/@') ||
    url.pathname.startsWith('/node_modules/') ||
    url.pathname.startsWith('/api/') ||
    url.pathname.startsWith('/ws')
  ) {
    return;
  }

  // Cache-First for immutable Vite /assets/* bundles and same-origin static files (zero offline lag)
  if (url.pathname.startsWith('/assets/') || STATIC_EXT_RE.test(url.pathname)) {
    event.respondWith(
      caches.open(CACHE_NAME).then(async (cache) => {
        const cached = await cache.match(event.request);
        if (cached) return cached;
        try {
          const res = await fetchWithTimeout(event.request, 2500);
          if (res && res.status === 200) cache.put(event.request, res.clone());
          return res;
        } catch {
          return cached || Response.error();
        }
      })
    );
    return;
  }

  // Navigation / HTML shell: instant Cache-First with background refresh so offline launch never waits
  event.respondWith(
    caches.open(CACHE_NAME).then(async (cache) => {
      const cached =
        (await cache.match(event.request)) ||
        (await cache.match('/index.html')) ||
        (await cache.match('/'));
      const networkFetch = fetchWithTimeout(event.request, NAV_TIMEOUT_MS)
        .then((res) => {
          if (res && res.status === 200) {
            cache.put(event.request, res.clone());
          }
          return res;
        })
        .catch(() => null);
      if (cached) {
        event.waitUntil(networkFetch);
        return cached;
      }
      const fresh = await networkFetch;
      return fresh || Response.error();
    })
  );
});
