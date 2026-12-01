// Offline shell. Cache-first for the app itself, network-first for content that
// might update (the curriculum bundle), so a learner who installed once can open
// the app in flight mode forever.
const VERSION = "agni-v1";
const SHELL = [
  "./",
  "./index.html",
  "./styles.css",
  "./manifest.webmanifest",
  "./icon.svg",
  "./curriculum.json",
  "./privacy.html",
  "./js/app.js",
  "./js/db.js",
  "./js/core/index.js",
  "./js/core/srs.js",
  "./js/core/grading.js",
  "./js/core/xp.js",
  "./js/core/outbox.js",
  "./js/core/conflict.js",
  "./js/core/redact.js",
  "./js/core/routing.js",
  "./js/core/consent.js",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(VERSION).then((cache) => cache.addAll(SHELL)).then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((key) => key !== VERSION).map((key) => caches.delete(key))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  if (url.pathname.endsWith("curriculum.json")) {
    event.respondWith(
      fetch(request)
        .then((response) => {
          const copy = response.clone();
          caches.open(VERSION).then((cache) => cache.put(request, copy));
          return response;
        })
        .catch(() => caches.match(request)),
    );
    return;
  }

  event.respondWith(
    caches.match(request).then((cached) => cached ?? fetch(request).then((response) => {
      const copy = response.clone();
      caches.open(VERSION).then((cache) => cache.put(request, copy));
      return response;
    }).catch(() => caches.match("./index.html"))),
  );
});
