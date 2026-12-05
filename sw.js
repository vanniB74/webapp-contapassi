/* ============================================================================
   Contapassi PWA — Service Worker
   Fase 1: cache dell'app shell per funzionamento offline e installabilità.
   Strategia: cache-first sull'app shell (asset statici di Fase 1),
   network-first per il resto (le pagine future con dati remoti gestiranno la
   loro cache nei moduli competenti).
   ========================================================================== */
const VERSION = "contapassi-v1";
const APP_SHELL = [
  "./",
  "./index.html",
  "./manifest.webmanifest",
  "./styles/app.css",
  "./app/db.js",
  "./app/store.js",
  "./app/ui.js",
  "./app/pages.js",
  "./app/sensors.js",
  "./app/app.js",
  "./assets/img/logo.gif",
  "./assets/img/logo-static.png",
  "./assets/img/hero-800.webp",
  "./assets/img/hero-800.jpg",
  "./assets/img/icon-192.png",
  "./assets/img/icon-512.png",
  "./assets/img/apple-touch-icon-180.png",
  "./assets/img/favicon-32.png",
  "./assets/img/avatars/avatar-1.png",
  "./assets/img/avatars/avatar-2.png",
  "./assets/img/avatars/avatar-3.png",
  "./assets/img/avatars/avatar-4.png",
  "./assets/img/avatars/avatar-5.png"
];

self.addEventListener("install", (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(VERSION);
    // Aggiunge in batch; ignora i singoli fallimenti (es. file futuri mancanti)
    await Promise.all(
      APP_SHELL.map((url) =>
        cache.add(new Request(url, { cache: "reload" })).catch(() => {})
      )
    );
    await self.skipWaiting();
  })());
});

self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k)));
    await self.clients.claim();
  })());
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;

  const url = new URL(req.url);
  // Solo same-origin: lascia passare le richieste a Google Maps, OpenStreetMap,
  // Open Food Facts, API del backend (fase 7) senza interferire.
  if (url.origin !== self.location.origin) return;

  // Navigazioni: prova network, fallback alla app shell cached.
  if (req.mode === "navigate") {
    event.respondWith(
      (async () => {
        try {
          const net = await fetch(req);
          const cache = await caches.open(VERSION);
          cache.put("./index.html", net.clone()).catch(() => {});
          return net;
        } catch (e) {
          const cached = await caches.match("./index.html");
          return cached || Response.error();
        }
      })()
    );
    return;
  }

  // Asset statici: cache-first.
  event.respondWith(
    (async () => {
      const cached = await caches.match(req);
      if (cached) return cached;
      try {
        const net = await fetch(req);
        if (net && net.status === 200 && net.type === "basic") {
          const cache = await caches.open(VERSION);
          cache.put(req, net.clone());
        }
        return net;
      } catch (e) {
        return cached || Response.error();
      }
    })()
  );
});

// Messaggio dal client per forzare l'attivazione dopo un update.
self.addEventListener("message", (event) => {
  if (event.data === "SKIP_WAITING") self.skipWaiting();
});
