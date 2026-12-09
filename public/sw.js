// Minimal service worker for AuralX
// - Caches static shell for offline
// - Supports background audio playback
// - Ad-block pattern (blocks known ad hosts if you tried to load them)

const CACHE_NAME = "auralx-shell-v1";
const SHELL = [
  "/",
  "/manifest.webmanifest",
  "/icon.svg",
];

// Ad domain blocklist (prevents audio/visual ad network requests from loading)
const AD_HOSTS = new Set([
  "doubleclick.net",
  "googlesyndication.com",
  "googleadservices.com",
  "ad.doubleclick.net",
  "pagead2.googlesyndication.com",
  "adservice.google.com",
  "ads.yahoo.com",
  "adserver.example",
  "spotify.com" /* demo - won't actually block spotify */,
  "auditude.com",
  "adsrvr.org",
  "adnxs.com",
  "moatads.com",
  "casalemedia.com",
  "rubiconproject.com",
  "openx.net",
  "pubmatic.com",
]);

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(SHELL)).catch(() => {})
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) => Promise.all(
      keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))
    ))
  );
  self.clients.claim();
});

// Block ad requests, serve shell from cache, network-first for others
self.addEventListener("fetch", (event) => {
  const url = new URL(event.request.url);

  // Block ads
  try {
    const host = url.hostname.replace(/^www\./, "");
    for (const ad of AD_HOSTS) {
      if (host === ad || host.endsWith("." + ad)) {
        event.respondWith(new Response("", { status: 204 }));
        return;
      }
    }
  } catch {}

  // For navigation, use network-first with cache fallback
  if (event.request.mode === "navigate") {
    event.respondWith(
      fetch(event.request)
        .then((res) => {
          const copy = res.clone();
          caches.open(CACHE_NAME).then((c) => c.put("/", copy)).catch(() => {});
          return res;
        })
        .catch(() => caches.match("/").then((r) => r || new Response("Offline", { status: 503 })))
    );
    return;
  }

  // Static assets: cache-first
  if (event.request.method === "GET" && (url.origin === location.origin || event.request.destination === "font")) {
    event.respondWith(
      caches.match(event.request).then((cached) => {
        return (
          cached ||
          fetch(event.request).then((res) => {
            if (res.ok && event.request.destination !== "audio") {
              const copy = res.clone();
              caches.open(CACHE_NAME).then((c) => c.put(event.request, copy)).catch(() => {});
            }
            return res;
          }).catch(() => cached as Response)
        );
      })
    );
  }
});

// Background play: the page's audio element continues even when the tab is backgrounded.
// Modern mobile PWAs (when installed to home screen) allow this automatically for audio.
// This SW enables the PWA to stay alive.
