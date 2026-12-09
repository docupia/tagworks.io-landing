// TagWorks Notes service worker (scope /notes).
// Notes themselves live in IndexedDB; this only keeps the app shell available offline.
// Bump VERSION to drop old caches after a change to this file.
const VERSION = "v1";
const CACHE = `tagworks-notes-${VERSION}`;
const SHELL = ["/notes", "/notes/manifest.webmanifest", "/brand/tagworks-mark.svg", "/brand/icon-192.png"];

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      // Only our own caches: other tagworks.io apps share this origin.
      .then((keys) => Promise.all(keys.filter((key) => key.startsWith("tagworks-notes-") && key !== CACHE).map((key) => caches.delete(key))))
      .then(() => self.clients.claim()),
  );
});

// The page hands over the static files it loaded before this worker took control.
self.addEventListener("message", (event) => {
  const data = event.data;
  if (!data || data.type !== "cache-urls" || !Array.isArray(data.urls)) return;
  const urls = data.urls.filter((url) => typeof url === "string" && new URL(url).origin === self.location.origin && new URL(url).pathname.startsWith("/_next/static/"));
  event.waitUntil(caches.open(CACHE).then((cache) => Promise.all(urls.map((url) => cache.add(url).catch(() => undefined)))));
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // The app page: network first so updates arrive, cache when offline.
  if (request.mode === "navigate" && (url.pathname === "/notes" || url.pathname.startsWith("/notes/"))) {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response.ok) {
            const copy = response.clone();
            caches.open(CACHE).then((cache) => cache.put("/notes", copy));
          }
          return response;
        })
        .catch(() => caches.match("/notes").then((cached) => cached || Response.error())),
    );
    return;
  }

  // Build output has content-hashed names and never changes: cache first.
  if (url.pathname.startsWith("/_next/static/") || SHELL.includes(url.pathname)) {
    event.respondWith(
      caches.match(request).then((cached) => cached || fetch(request).then((response) => {
        if (response.ok) {
          const copy = response.clone();
          caches.open(CACHE).then((cache) => cache.put(request, copy));
        }
        return response;
      })),
    );
  }
});
