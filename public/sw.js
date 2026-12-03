// Offline support for the installed web app. Network first, so a new deploy is
// picked up on the next visit; the cache is only used when the device is offline.
// Install saves index.html and every file it links, so the next launch works
// offline; images and audio are saved as they are used.
const CACHE = "iqroqu-v1";

async function cacheAppShell() {
  const cache = await caches.open(CACHE);
  const page = await fetch("./", { cache: "no-cache" });
  const html = await page.clone().text();
  const linked = [...html.matchAll(/(?:src|href)="([^"#:]+)"/g)].map((match) => match[1]);
  await cache.put("./", page);
  await cache.addAll([...new Set(linked)]);
}

function saveFullCopy(request, response) {
  if (response.status === 200) return caches.open(CACHE).then((cache) => cache.put(request, response));
  // Audio is often streamed in ranges (206), which cannot be cached; save the whole file once.
  if (response.status === 206)
    return caches.match(request.url).then((saved) =>
      saved ? null : fetch(request.url).then((full) => full.status === 200 && caches.open(CACHE).then((cache) => cache.put(request.url, full))),
    );
}

self.addEventListener("install", (event) => {
  event.waitUntil(cacheAppShell().then(() => self.skipWaiting()));
});

// Only old IqroQu caches are removed; transformers.js keeps the Quran model in its own cache.
self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((key) => key.startsWith("iqroqu-") && key !== CACHE).map((key) => caches.delete(key))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET" || new URL(request.url).origin !== self.location.origin) return;
  event.respondWith(
    fetch(request)
      .then((response) => {
        event.waitUntil(Promise.resolve(saveFullCopy(request, response.clone())).catch(() => {}));
        return response;
      })
      .catch(() =>
        caches.match(request, { ignoreSearch: true }).then((cached) => cached || caches.match(request.url, { ignoreSearch: true })).then((cached) => cached || Response.error()),
      ),
  );
});
