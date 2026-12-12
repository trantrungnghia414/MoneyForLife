const CACHE = "moneytome-v5-20261212";
const ICON_VERSION = "20261212";
const SHELL = [
  "./",
  "./index.html",
  "./css/style.css",
  "./js/app.js",
  "./js/db.js",
  "./js/auth.js",
  "./js/fx.js",
  "./js/firebase.js",
  "./js/firebase-config.js",
  `./manifest.json?v=${ICON_VERSION}`,
  `./icon.svg?v=${ICON_VERSION}`,
];
// Chỉ cache app shell và SDK Firebase. API tỷ giá luôn đi thẳng ra mạng (không cache) để luôn là số thực tế.
const cacheable = (u) =>
  u.origin === location.origin ||
  (u.hostname === "www.gstatic.com" && u.pathname.startsWith("/firebasejs/"));
self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)));
  self.skipWaiting();
});
self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches
      .keys()
      .then((ks) =>
        Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k))),
      )
      .then(() => self.clients.claim()),
  );
});
self.addEventListener("fetch", (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== "GET" || !cacheable(u)) return;
  if (
    u.pathname.endsWith("/icon.svg") ||
    u.pathname.endsWith("/manifest.json")
  ) {
    e.respondWith(fetch(e.request, { cache: "no-store" }));
    return;
  }
  e.respondWith(
    fetch(e.request)
      .then((r) => {
        if (r.ok) {
          const c = r.clone();
          caches.open(CACHE).then((x) => x.put(e.request, c));
        }
        return r;
      })
      .catch(() =>
        caches.match(e.request).then((c) => c || caches.match("./index.html")),
      ),
  );
});
