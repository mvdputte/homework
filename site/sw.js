// Zorgt dat de app ook zonder internet opent met het laatst opgehaalde menu.
const DOOS = 'homework-1';
const BASIS = ['./', 'index.html', 'app.css', 'app.js', 'tekeningen.js', 'instellingen.json', 'manifest.webmanifest', 'lettertypes/bodoni.woff2', 'lettertypes/bodoni-cursief.woff2', 'lettertypes/figtree.woff2', 'iconen/icoon-192.png', 'data/menus.json', 'data/nieuws.json'];
self.addEventListener('install', e => e.waitUntil(caches.open(DOOS).then(c => c.addAll(BASIS)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n.startsWith('homework-') && n !== DOOS).map(n => caches.delete(n)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  // eerst het internet, na 4 seconden of zonder verbinding de bewaarde versie
  e.respondWith((async () => {
    const c = await caches.open(DOOS), sleutel = u.origin + u.pathname, oud = await c.match(sleutel);
    const vers = fetch(e.request).then(r => { if (r.ok) c.put(sleutel, r.clone()); return r; });
    if (!oud) return vers; vers.catch(() => { });
    return Promise.race([vers.then(r => r.ok ? r : oud), new Promise(r => setTimeout(() => r(oud), 4000))]).catch(() => oud);
  })());
});
