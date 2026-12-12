/* OAU Pass service worker.
 * Purpose: make the app installable and give a friendly offline screen.
 * Privacy/safety: it NEVER caches pages, API calls, receipts or passes (those are per-person and live).
 * It only keeps content-hashed static files and fonts, plus a static offline page. */
const VERSION = "v1";
const STATIC = `oaupass-static-${VERSION}`;
const PRECACHE = [
  "/offline.html",
  "/fonts/aspekta-vf.woff2",
  "/fonts/bricolage-latin.woff2",
  "/fonts/bricolage-latin-ext.woff2",
  "/pwa-icon/192",
];

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(STATIC).then((c) => c.addAll(PRECACHE)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith("oaupass-") && k !== STATIC).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith("/api/")) return; // money, auth and live data always go to the network

  if (req.mode === "navigate") {
    // Always the network (pages are personal and live). Offline: a friendly static page.
    event.respondWith(fetch(req).catch(() => caches.match("/offline.html")));
    return;
  }

  if (url.pathname.startsWith("/_next/static/") || url.pathname.startsWith("/fonts/")) {
    event.respondWith(
      caches.open(STATIC).then(async (cache) => {
        const hit = await cache.match(req);
        if (hit) return hit;
        const res = await fetch(req);
        if (res.ok) cache.put(req, res.clone());
        return res;
      }),
    );
  }
});
