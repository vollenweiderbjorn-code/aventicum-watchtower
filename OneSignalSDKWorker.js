importScripts("https://cdn.onesignal.com/sdks/web/v16/OneSignalSDK.sw.js");

// App hors réseau : garde seulement les fichiers de l'app, jamais les ventes.
// (Les dernières données sont gardées par la page, et effacées quand on verrouille l'appareil.)
const CACHE = "watchtower-1";
const FILES = ["/", "/manifest.json", "/widget.js", "/icons/icon-192.png", "/icons/apple-touch-icon.png"];

self.addEventListener("install", (e) => {
  self.skipWaiting();
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: "reload" })))));
});
self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys()
    .then((l) => Promise.all(l.filter((k) => k.startsWith("watchtower-") && k !== CACHE).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener("fetch", (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET" || url.origin !== location.origin) return; // serveur, OneSignal : direct
  const key = e.request.mode === "navigate" ? "/" : url.pathname;
  if (!FILES.includes(key)) return;
  e.respondWith((async () => {
    const cache = await caches.open(CACHE), saved = await cache.match(key);
    const fresh = fetch(e.request).then((r) => { if (r.ok) cache.put(key, r.clone()); return r; });
    e.waitUntil(fresh.catch(() => {}));
    if (!saved) return fresh;
    // réseau d'abord, mais jamais plus de 3 secondes d'attente
    return Promise.race([fresh.catch(() => saved), new Promise((ok) => setTimeout(() => ok(saved), 3000))]);
  })());
});
