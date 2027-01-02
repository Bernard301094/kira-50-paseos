// Guarda el juego para jugar sin conexión. Con conexión pide siempre la versión
// nueva; si no llega en 4 segundos, abre la guardada.
const CACHE = "kira-v1";

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(["./", "manifest.webmanifest", "icono-192.png", "icono-512.png"])).then(() => self.skipWaiting()));
});
self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", (e) => {
  if (e.request.method !== "GET" || new URL(e.request.url).origin !== location.origin) return;
  // Las canciones casi nunca cambian: se bajan una vez. Su dirección lleva la
  // versión (?v=…), así que una canción nueva se descarga y borra la anterior.
  if (new URL(e.request.url).pathname.includes("/musica/")) {
    e.respondWith((async () => {
      const cache = await caches.open(CACHE);
      const saved = await cache.match(e.request);
      if (saved) return saved;
      const r = await fetch(e.request);
      if (r.status === 200) { const copy = r.clone(); e.waitUntil(cache.delete(e.request, { ignoreSearch: true }).then(() => cache.put(e.request, copy))); }
      return r;
    })());
    return;
  }
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const saved = await cache.match(e.request, { ignoreSearch: true });
    const fresh = fetch(e.request).then((r) => {
      if (r.ok) e.waitUntil(cache.put(e.request, r.clone()));
      return r;
    });
    if (!saved) return fresh;
    fresh.catch(() => {});
    const late = new Promise((done) => setTimeout(() => done(saved), 4000));
    return Promise.race([fresh.catch(() => saved), late]);
  })());
});
