/* Hors connexion : tout est téléchargé d'un bloc. Si un seul fichier manque, l'ancienne version reste en place. */
const VERSION = 'bad8d38406';
const FICHIERS = ["./", "app.js", "donnees.js", "icone-180.png", "icone-192.png", "icone-512.png", "index.html", "manifest.webmanifest", "style.css"];
const CACHE = 'shiori-' + VERSION;
self.addEventListener('install', e => e.waitUntil((async () => {
  const c = await caches.open(CACHE);
  try { await c.addAll(FICHIERS.map(f => new Request(f, { cache: 'reload' }))); }
  catch (err) { await caches.delete(CACHE); throw err; }
  await self.skipWaiting();
})()));
self.addEventListener('activate', e => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith('shiori-') && k !== CACHE) await caches.delete(k);
  await self.clients.claim();
})()));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith((async () => {
    const cible = e.request.mode === 'navigate' ? './' : e.request;
    return (await caches.match(cible, { cacheName: CACHE, ignoreSearch: true })) || (await caches.match(cible, { ignoreSearch: true })) || fetch(e.request);
  })());
});
