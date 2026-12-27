/* Public static asset cache; no demo entry shell. Never cache financial data, API responses,
 * POST requests, auth callbacks, request credentials or third-party content.
 * /account and /api are network-only. Cloud data is never an offline demo.
 */
const CACHE_PREFIX = "raas-paisa-public-shell-";
const CACHE_NAME = CACHE_PREFIX + "__PWA_VERSION__";
const STATIC_ASSETS = __PWA_ASSETS__;
// Never precache entry redirects: following them would cache private account HTML.
const SHELL_ROUTES = [];
const PRECACHE = [...STATIC_ASSETS, ...SHELL_ROUTES];
self.addEventListener("install", (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE_NAME);
      try {
        await cache.addAll(
          PRECACHE.map(
            (path) =>
              new Request(path, { cache: "reload", credentials: "omit" }),
          ),
        );
      } catch (error) {
        await caches.delete(CACHE_NAME);
        throw error;
      }
      // Do not force an update into existing tabs. The UI asks before activation.
    })(),
  );
});
self.addEventListener("activate", (event) => {
  // Keep earlier public shell caches for already-open tabs using older chunks.
  // Do not delete localStorage, IndexedDB, cookies or another app's caches.
  event.waitUntil(self.clients.claim());
});
self.addEventListener("message", (event) => {
  if (event.data?.type === "ACTIVATE_UPDATE") self.skipWaiting();
});
self.addEventListener("fetch", (event) => {
  const request = event.request;
  const url = new URL(request.url);
  if (
    request.method !== "GET" ||
    url.origin !== self.location.origin ||
    request.headers.has("authorization")
  )
    return;
  // Explicit separation before generic navigation handling. No cloud fallback or caching.
  if (
    url.pathname === "/account" ||
    url.pathname.startsWith("/account/") ||
    url.pathname.startsWith("/api/")
  )
    return;
  if (STATIC_ASSETS.includes(url.pathname)) {
    event.respondWith(
      (async () => {
        const cache = await caches.open(CACHE_NAME);
        return (await cache.match(url.pathname)) || fetch(request);
      })(),
    );
    return;
  }
  // Exact immutable chunks from earlier builds may still be needed in old tabs.
  if (url.pathname.startsWith("/_next/static/")) {
    event.respondWith(
      (async () => {
        for (const name of await caches.keys()) {
          if (name.startsWith(CACHE_PREFIX)) {
            const hit = await (await caches.open(name)).match(url.pathname);
            if (hit) return hit;
          }
        }
        return fetch(request);
      })(),
    );
    return;
  }
  if (request.mode === "navigate") {
    event.respondWith(
      (async () => {
        try {
          return await fetch(request);
        } catch {
          const cache = await caches.open(CACHE_NAME);
          // Never store live navigation responses or query-bearing auth URLs.
          const shell =
            !url.search && SHELL_ROUTES.includes(url.pathname)
              ? await cache.match(url.pathname)
              : undefined;
          return (
            shell || (await cache.match("/offline.html")) || Response.error()
          );
        }
      })(),
    );
  }
});
