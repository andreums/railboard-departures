// Guarda la carcasa de la aplicación. Los horarios los guarda la propia app (cache.js).
const CACHE = "railboard-v45";
const SHELL = ["/", "/app.js", "/cache.js", "/styles.css", "/manifest.webmanifest", "/icon-192.png", "/icon-512.png", "/badges.js", "/panel.js", "/platforms.js", "/tft.js", "/rows.js", "/icons.js", "/search.js", "/zones.js", "/live.js", "/adif.js", "/alerts.js", "/i18n.js", "/operators.js", "/splash.js", "/splash.webp", "/status.js", "/install.js", "/timeline.js",
  ...["board", "def", "drum", "geometry", "render", "svg", "ticker", "words"].map((n) => `/solari/${n}.js`)];

self.addEventListener("install", (e) => e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting())));
self.addEventListener("activate", (e) => e.waitUntil(
  caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())));

self.addEventListener("fetch", (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET" || url.origin !== location.origin || url.pathname.startsWith("/api/")) return;
  const key = e.request.mode === "navigate" ? "/" : url.pathname;
  if (!SHELL.includes(key)) return;
  // Red primero para recibir las versiones nuevas; sin red, la copia.
  e.respondWith(fetch(e.request).then((res) => {
    if (res.ok) { const copy = res.clone(); e.waitUntil(caches.open(CACHE).then((c) => c.put(key, copy))); }
    return res;
  }).catch(() => caches.match(key)));
});
