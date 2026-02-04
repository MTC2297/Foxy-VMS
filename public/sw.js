/* Foxy VMS - simple Service Worker (offline-first app shell)
   Note: This is intentionally minimal (no build plugin required).
*/

const CACHE_NAME = 'foxy-vms-cache-v1';
const APP_SHELL = [
  '/',
  '/index.html',
  '/offline.html',
  '/logo.png',
  '/manifest.webmanifest'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(APP_SHELL))
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.map((k) => (k === CACHE_NAME ? null : caches.delete(k))))
    )
  );
  self.clients.claim();
});

// Respuesta de fallback para que respondWith siempre reciba una Response válida (evita "Failed to convert value to 'Response'").
function networkErrorResponse() {
  return new Response(JSON.stringify({ error: 'Network error' }), {
    status: 503,
    statusText: 'Service Unavailable',
    headers: { 'Content-Type': 'application/json' }
  });
}

// Network-first for navigations, cache-first for static. No cachear POST ni /api (Cache API solo admite GET).
self.addEventListener('fetch', (event) => {
  const req = event.request;
  const url = new URL(req.url);

  // Only handle same-origin
  if (url.origin !== self.location.origin) return;

  // Peticiones que no son GET no se cachean (ej. POST /api/smtp-config, /api/send-email): pasar al network
  // Siempre devolver una Response (si fetch falla, 503) para evitar TypeError en el SW.
  if (req.method !== 'GET') {
    event.respondWith(fetch(req).catch(networkErrorResponse));
    return;
  }

  // API: no cachear, solo pasar al network (si falla, 503).
  if (url.pathname.startsWith('/api')) {
    event.respondWith(fetch(req).catch(networkErrorResponse));
    return;
  }

  // HTML navigations: network-first, fallback offline page
  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req)
        .then((res) => {
          const copy = res.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(req, copy));
          return res;
        })
        .catch(async () => {
          const cached = await caches.match(req);
          return cached || (await caches.match('/offline.html')) || networkErrorResponse();
        })
    );
    return;
  }

  // Static assets: cache-first, then network (solo GET). Si no hay cache y fetch falla, 503 (nunca undefined).
  event.respondWith(
    caches.match(req).then((cached) => {
      if (cached) return cached;
      return fetch(req)
        .then((res) => {
          const copy = res.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(req, copy));
          return res;
        })
        .catch(() => cached || networkErrorResponse());
    })
  );
});

