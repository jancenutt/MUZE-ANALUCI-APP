// AnaLuci service worker — deliberately network-only.
// Its job is to make the site installable as an app and to stay out of the
// way: the archive catalog updates often, so NOTHING is cached here and no
// response is ever served from a cache. Every request goes to the network
// exactly as if this worker did not exist.
self.addEventListener("install", () => {
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener("fetch", (event) => {
  event.respondWith(fetch(event.request));
});
