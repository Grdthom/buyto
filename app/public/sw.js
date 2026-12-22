// Permet d'ouvrir BuyTo sans réseau. Les listes passent par l'application, jamais par ce cache.
// CACHE et FILES sont remplis par scripts/build-web.mjs.
const CACHE = 'buyto-dev', HOME = '/buyto/', FILES = [];
self.addEventListener('install', (e) => {
  self.skipWaiting();
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll([new Request(HOME, { cache: 'reload' }), ...FILES])));
});
self.addEventListener('activate', (e) => e.waitUntil((async () => {
  // On garde la version précédente : une page déjà ouverte peut encore en avoir besoin.
  const old = (await caches.keys()).filter((k) => k.startsWith('buyto-') && k !== CACHE);
  await Promise.all(old.slice(0, -1).map((k) => caches.delete(k)));
  await self.clients.claim();
})()));
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin || !u.pathname.startsWith(HOME)) return;
  const saved = async (key) => (await (await caches.open(CACHE)).match(key)) || caches.match(key);
  if (e.request.mode === 'navigate') e.respondWith(fetch(HOME, { cache: 'no-cache' }).then((r) => (r.ok ? r : saved(HOME))).catch(() => saved(HOME)));
  else e.respondWith(saved(e.request).then((hit) => hit || fetch(e.request)));
});
