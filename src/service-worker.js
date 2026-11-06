// The service worker, served as /sw.js. Not part of the app's bundle: the build
// (scripts/service-worker.ts) puts `self.__SW_BUILD__ = { version, precache }` above this
// file, naming this deploy and its files.
//
// - Each deploy's files go into a cache of their own when the new worker installs, so the
//   app starts from the phone and every page's code is there without a connection.
// - Opening a page answers from the cache at once when this deploy is cached, and from
//   the network otherwise (the first start). A newer deploy installs behind it and takes
//   over at the next page change (src/lib/service-worker.ts).
// - The API is never touched: data, sign-in and saved sets go to the network as before.

/* global self, caches, fetch */

const { version, precache } = self.__SW_BUILD__;
const CACHE = `tyldum-${version}`;

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) =>
        cache.addAll(
          // The hashed files never change, so the HTTP cache may serve them; the page
          // itself must come from this deploy.
          precache.map((url) =>
            url.startsWith("/assets/") ? url : new Request(url, { cache: "reload" }),
          ),
        ),
      )
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      // Earlier deploys' files. A page still open on one of them that needs a file now
      // gone reloads on its own (src/lib/stale-code.ts).
      for (const name of await caches.keys()) {
        if (name.startsWith("tyldum-") && name !== CACHE) {
          await caches.delete(name);
        }
      }
      await self.clients.claim();
    })(),
  );
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  const url = new URL(request.url);

  if (
    request.method !== "GET" ||
    url.origin !== self.location.origin ||
    url.pathname.startsWith("/api/")
  ) {
    return;
  }

  if (request.mode === "navigate" && !url.pathname.includes(".")) {
    event.respondWith(openPage(event));
  } else if (url.pathname.startsWith("/assets/")) {
    event.respondWith(hashedFile(request));
  }
});

/** The app as this deploy cached it. */
async function cachedApp() {
  const cache = await caches.open(CACHE);

  return cache.match("/", { ignoreVary: true });
}

/**
 * The cached app at once, so the app starts without waiting on the network; the network
 * only before this deploy is cached. The network's page is never stored here: only the
 * cached app matches the cached files.
 */
async function openPage(event) {
  return (await cachedApp()) ?? fetch(event.request);
}

/**
 * A file named by its content's hash never changes, so the cached one is always right.
 * Files not cached at install (the golf model's WebAssembly, rarer font subsets) are kept
 * the first time they load.
 */
async function hashedFile(request) {
  const cache = await caches.open(CACHE);
  // A server may answer `Vary: Origin` (Vite's preview does), and a module script's
  // request carries an Origin the install's did not; the file is the same either way.
  const cached = await cache.match(request, { ignoreVary: true });

  if (cached) {
    return cached;
  }

  const response = await fetch(request);

  if (response.ok && response.type === "basic") {
    await cache.put(request, response.clone());
  }

  return response;
}
