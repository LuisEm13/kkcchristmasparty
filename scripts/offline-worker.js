// Vite supplies the cache name and content hashes for this build.
// Keep a newer build waiting until all old tabs have closed.
const paths = Object.keys(integrity);
const asset = (path) =>
  new Request(new URL(path, location.origin), {
    cache: "reload",
    integrity: integrity[path],
  });
self.oninstall = (event) =>
  event.waitUntil(
    (async () => {
      const cache = await caches.open(cacheName);
      await cache.addAll(paths.map(asset));
    })(),
  );
self.onactivate = (event) =>
  event.waitUntil(
    (async () => {
      const old = (await caches.keys()).filter(
        (name) => /^kkc-[a-f0-9]{16}$/.test(name) && name !== cacheName,
      );
      await Promise.all(old.map((name) => caches.delete(name)));
      await clients.claim();
    })(),
  );
self.onfetch = (event) => {
  const req = event.request,
    url = new URL(req.url);
  if (req.method !== "GET" || url.origin !== location.origin) return;
  const key = req.mode === "navigate" ? "/index.html" : url.pathname;
  if (!Object.hasOwn(integrity, key)) return;
  event.respondWith(
    (async () => {
      const cached = await caches
        .match(key, { cacheName, ignoreVary: true })
        .catch(() => null);
      if (cached) return cached;
      const response = await fetch(asset(key));
      if (response.ok) {
        const copy = response.clone();
        await caches
          .open(cacheName)
          .then((cache) => cache.put(key, copy))
          .catch(() => {});
      }
      return response;
    })(),
  );
};
self.onmessage = (event) => {
  if (event.data !== "check-offline") return;
  event.waitUntil(
    caches
      .open(cacheName)
      .then(async (cache) => {
        const requests = await cache.keys();
        const keys = new Set(requests.map((r) => new URL(r.url).pathname));
        const missing = paths.filter((path) => !keys.has(path));
        if (missing.length) await cache.addAll(missing.map(asset));
        event.ports[0].postMessage(true);
      })
      .catch(() => event.ports[0].postMessage(false)),
  );
};
