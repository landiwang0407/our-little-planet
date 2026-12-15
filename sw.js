const cacheName = "little-planet-v1-05";
const files = [
  "./",
  "index.html",
  "style.css",
  "config.js",
  "game.js",
  "effects.js",
  "models.js",
  "view.js",
  "island.js",
  "online.js",
  "local.js",
  "vendor/three.js",
  "vendor/cloud.js",
  "icon.svg",
  "manifest.webmanifest",
  "icon-192.png",
  "icon-512.png",
];
self.addEventListener("install", (e) =>
  e.waitUntil(
    caches
      .open(cacheName)
      .then((c) => c.addAll(files))
      .then(() => self.skipWaiting()),
  ),
);
self.addEventListener("activate", (e) =>
  e.waitUntil(
    caches
      .keys()
      .then((k) =>
        Promise.all(
          k
            .filter((x) => x.startsWith("little-planet-") && x !== cacheName)
            .map((x) => caches.delete(x)),
        ),
      )
      .then(() => self.clients.claim()),
  ),
);
self.addEventListener("fetch", (e) => {
  if (
    e.request.method !== "GET" ||
    !e.request.url.startsWith(self.registration.scope)
  )
    return;
  e.respondWith(
    caches
      .open(cacheName)
      .then(async (c) => (await c.match(e.request)) || fetch(e.request)),
  );
});
