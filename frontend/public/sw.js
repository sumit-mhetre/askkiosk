// ASK Kiosk Service Worker - minimal offline shell + network-first API.
// Honest scope: this is NOT a full offline-first app. Payment, upload, and
// print flows REQUIRE network. The SW gives you a usable shell when offline
// (landing page loads, previously-cached assets work).

const CACHE_VERSION = "ask-kiosk-v2-1";
const SHELL = ["/", "/find", "/manifest.webmanifest"];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_VERSION).then(c => c.addAll(SHELL)).catch(() => {})
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then(keys =>
      Promise.all(keys.filter(k => k !== CACHE_VERSION).map(k => caches.delete(k)))
    )
  );
  self.clients.claim();
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);

  // Never cache API calls - always go to network
  if (url.pathname.startsWith("/api/")) {
    return;
  }

  // Never cache payment gateway scripts
  if (url.host.includes("razorpay.com")) return;

  // Cache-first for static assets (JS, CSS, images, fonts)
  if (url.pathname.startsWith("/assets/") || /\.(png|jpg|jpeg|svg|woff2?|css|js|ico)$/.test(url.pathname)) {
    event.respondWith(
      caches.match(req).then(cached => {
        if (cached) return cached;
        return fetch(req).then(res => {
          const clone = res.clone();
          caches.open(CACHE_VERSION).then(c => c.put(req, clone)).catch(() => {});
          return res;
        }).catch(() => cached);
      })
    );
    return;
  }

  // Network-first for HTML navigation, fallback to cached shell
  if (req.mode === "navigate") {
    event.respondWith(
      fetch(req).catch(() => caches.match("/"))
    );
    return;
  }
});
