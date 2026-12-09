/* WHSCOMPLY service worker: makes the app installable, keeps recent pages and the app's files for patchy site signal,
 * and shows a friendly page when there is no connection. It never touches the AI or any other API call. */
const VERSION = "v1";
const STATIC = `whs-static-${VERSION}`;
const PAGES = `whs-pages-${VERSION}`;
const OFFLINE = "/offline.html";
const MAX_STATIC = 250;
const MAX_PAGES = 40;

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(STATIC)
      .then((c) => c.addAll([OFFLINE, "/icons/icon-192.png", "/icons/icon-512.png", "/logo.svg"]))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith("whs-") && k !== STATIC && k !== PAGES).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

/** Keeps a cache from growing without limit: the oldest entries go first. */
async function trim(name, max) {
  const cache = await caches.open(name);
  const keys = await cache.keys();
  for (let i = 0; i < keys.length - max; i++) await cache.delete(keys[i]);
}

/** Build files carry a hash in their name and never change, so the saved copy is always right. */
async function cacheFirst(request) {
  const cache = await caches.open(STATIC);
  const hit = await cache.match(request);
  if (hit) return hit;
  const res = await fetch(request);
  if (res.ok && res.type === "basic") {
    cache.put(request, res.clone());
    trim(STATIC, MAX_STATIC);
  }
  return res;
}

/** Pages: the live one when there is signal, the last good copy when there is not, then the offline page. */
async function networkFirstPage(request) {
  try {
    const res = await fetch(request);
    // a redirected response cannot be handed to a navigation, so only plain pages are kept
    if (res.ok && res.type === "basic" && !res.redirected) {
      const cache = await caches.open(PAGES);
      cache.put(request, res.clone());
      trim(PAGES, MAX_PAGES);
    }
    return res;
  } catch {
    const cache = await caches.open(PAGES);
    const hit = (await cache.match(request, { ignoreSearch: true })) || (await caches.match(OFFLINE));
    return hit || new Response("Offline", { status: 503, headers: { "Content-Type": "text/plain" } });
  }
}

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  // the AI, billing and every other server route always go to the network, never from a saved copy
  if (url.pathname.startsWith("/api/")) return;
  if (url.pathname === "/sw.js") return;

  if (url.pathname.startsWith("/_next/static/") || /\.(?:png|svg|jpe?g|webp|ico|woff2?)$/.test(url.pathname)) {
    event.respondWith(cacheFirst(request));
    return;
  }
  if (request.mode === "navigate") event.respondWith(networkFirstPage(request));
});
