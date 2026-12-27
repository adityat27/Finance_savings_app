// Lets Pearlbox open quickly and without internet. It always asks GitHub for a newer version first.
// Savings requests go straight to Google and are never stored here.
const CACHE = 'pearlbox-14';
const FILES = ['./', 'index.html', 'style.css', 'games.css', 'config.js', 'glass.js', 'cash.js', 'pals.js', 'games.js', 'grid.js', 'more.js', 'app.js', 'manifest.webmanifest',
  'fonts/inter-tight-latin-wght-normal.woff2', 'fonts/inter-tight-latin-ext-wght-normal.woff2',
  ...['arrow', 'box', 'box_t', 'diya', 'ganesh', 'gifts', 'halo', 'kandil', 'leaf', 'lid', 'links', 'lock', 'mari-o', 'mari-y', 'cash', 'note', 'orbp', 'orbv', 'p-diya', 'p-gold', 'p-heart', 'p-modak', 'p-moon', 'p-snow', 'p-star', 'shack', 'snowcap', 'stack', 'sweets', 'tree', 'pal_a', 'g-discp', 'g-discv', 'g-hoopp', 'g-hoopv', 'g-pebp', 'g-pebv', 'g-ringp', 'g-ringv', 'g-slabp', 'g-slabv', 'g-tallp', 'g-tallv', 'pal_b', 'w-antler', 'w-bangle', 'w-beads', 'w-bowr', 'w-fo', 'w-fw', 'w-muff', 'w-nap', 'w-nose', 'w-rose', 'w-santa', 'w-scarfg', 'w-scarfr', 'w-tailg', 'w-tailr', 'w-tie', 'w-tikka', 'w-tilak', 'w-topi', 'w-turban', 'w-veil'].map(n => 'img/' + n + '.webp'), 'icons/cash-192.png'];
self.addEventListener('install', (e) => e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', (e) => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n.startsWith('pearlbox-') && n !== CACHE).map(n => caches.delete(n)))).then(() => self.clients.claim())));
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  e.respondWith((async () => {
    const cache = await caches.open(CACHE), old = await cache.match(e.request, { ignoreSearch: true });
    const fresh = fetch(e.request, { cache: 'no-cache' }).then(r => { if (r.ok) cache.put(e.request, r.clone()); return r; });
    if (!old) return fresh;
    e.waitUntil(fresh.catch(() => {}));
    if (/\.(webp|png|woff2|mp3)$/.test(u.pathname)) return old;                                   // pictures and sounds: instant, refreshed behind the scenes
    return Promise.race([fresh.catch(() => old), new Promise(r => setTimeout(() => r(old), 2500))]); // code: newest, unless the connection is slow
  })());
});
/* notifications: the words come from the Google Sheet's script, sealed so that only this phone can read them */
self.addEventListener('push', (e) => {
  let d = {}; try { d = e.data.json(); } catch (_) {}
  e.waitUntil(self.registration.showNotification(d.title || 'Pearlbox', { body: d.body || 'Something new is waiting in the box.', icon: 'icons/cash-192.png', tag: d.tag || 'pearlbox' }));
});
self.addEventListener('notificationclick', (e) => {
  e.notification.close(); e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(w => (w.length ? w[0].focus() : self.clients.openWindow('./'))));
});
