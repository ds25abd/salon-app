// Keeps the app working without internet. Network first, so updates arrive when online.
const CACHE = 'salon-v4';
const FILES = ['./', 'index.html', 'style.css', 'app.js', 'posters.js', 'fonts/playfair.ttf', 'fonts/playfair-italic.ttf', 'fonts/caveat.ttf', 'fonts/bebas.ttf', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png'];
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES))));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || !e.request.url.startsWith(self.location.origin)) return;
  e.respondWith(fetch(e.request).then(res => {
    if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); }
    return res;
  }).catch(() => caches.match(e.request)));
});
