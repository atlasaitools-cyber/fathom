// FATHOM service worker — offline + instant repeat loads, framework-free.
// network-first for the document (updates land immediately), cache-first for hashed assets.
const C = 'fathom-v1';

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(
  caches.keys().then(ks => Promise.all(ks.filter(k => k !== C).map(k => caches.delete(k)))).then(() => self.clients.claim())
));
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;                 // leave fonts / CORS audio to the network
  if (req.mode === 'navigate') {                              // HTML: network-first, fall back to cache offline
    e.respondWith(fetch(req).then(r => { const c = r.clone(); caches.open(C).then(k => k.put(req, c)); return r; })
      .catch(() => caches.match(req).then(m => m || caches.match('./'))));
  } else {                                                    // assets (content-hashed → immutable): cache-first
    e.respondWith(caches.match(req).then(hit => hit || fetch(req).then(r => {
      if (r.status === 200) { const c = r.clone(); caches.open(C).then(k => k.put(req, c)); }
      return r;
    })));
  }
});
