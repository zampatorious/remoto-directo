/* Guarda la página del mando para abrirla sin internet en las siguientes partidas. */
const CAJA = 'mando', L = ['movil.html', 'movil.js', 'motor.js', 'enlace.js', 'style.css', 'baraja.webp', 'fonts/lilita-one-latin-400-normal.woff2', 'fonts/nunito-latin-wght-normal.woff2', 'fonts/simbolos.woff2'].map(f => new URL(f, location).href);
self.addEventListener('install', e => { self.skipWaiting(); e.waitUntil(caches.open(CAJA).then(c => c.addAll(L))); });
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', e => {
  const u = e.request.url.split(/[?#]/)[0]; if (e.request.method !== 'GET' || L.indexOf(u) < 0) return;
  e.respondWith(fetch(e.request).then(r => { if (r.ok) { const k = r.clone(); e.waitUntil(caches.open(CAJA).then(c => c.put(u, k))); } return r; }).catch(() => caches.match(u)));
});
