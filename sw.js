/* ngeng ngeng service worker: makes the app installable and keeps it working with no signal.
   Bump VERSION whenever the list below changes. Pages and scripts are fetched fresh when online,
   so a new release shows up on the next open without clearing anything. */
const VERSION = "v7.0";
const SHELL = "ngeng-shell-" + VERSION, MEDIA = "ngeng-media-v1", FONTS = "ngeng-fonts-v1";
const CORE = ["./", "index.html", "manifest.webmanifest", "games.js", "games.css", "decks.js", "vendor/qr/nano.js", "walks.js", "walks.css", "vendor/leaflet/leaflet.js", "vendor/leaflet/leaflet.css",
  "icons/icon-192.png", "icons/icon-512.png", "icons/apple-touch-icon.png", "tickets.enc.json",
  "booked/gla-0.jpg", "booked/edi-0.jpg", "maps/gla.jpg", "maps/edi.jpg"];

self.addEventListener("install", e => {
  e.waitUntil(caches.open(SHELL).then(c => Promise.all(CORE.map(u => c.add(new Request(u, { cache: "reload" })).catch(() => {})))).then(() => self.skipWaiting()));
});
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith("ngeng-shell-") && k !== SHELL).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});

const put = (name, req, res) => { if (res && res.ok) { const copy = res.clone(); caches.open(name).then(c => c.put(req, copy)).catch(() => {}); } return res; };
/* fresh copy first, saved copy if the network is slow or gone */
function networkFirst(req, name, ms) {
  return new Promise(resolve => {
    let settled = false;
    const fallback = () => caches.match(req, { ignoreSearch: req.mode === "navigate" }).then(r => r || (req.mode === "navigate" ? caches.match("index.html") : undefined));
    const timer = setTimeout(() => fallback().then(r => { if (r && !settled) { settled = true; resolve(r); } }), ms);
    fetch(req).then(res => { clearTimeout(timer); put(name, req, res); if (!settled) { settled = true; resolve(res); } })
      .catch(() => { clearTimeout(timer); fallback().then(r => { if (!settled) { settled = true; resolve(r || Response.error()); } }); });
  });
}
const cacheFirst = (req, name) => caches.match(req).then(r => r || fetch(req).then(res => put(name, req, res)));
const staleWhileRevalidate = (req, name) => caches.match(req).then(r => { const net = fetch(req).then(res => put(name, req, res)).catch(() => r); return r || net; });

self.addEventListener("fetch", e => {
  const req = e.request; if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin === self.location.origin) {
    if (req.mode === "navigate") { e.respondWith(networkFirst(req, SHELL, 3500)); return; }
    if (/\.(jpe?g|png|webp|svg|gif)$/i.test(url.pathname)) { e.respondWith(cacheFirst(req, MEDIA)); return; }
    e.respondWith(networkFirst(req, SHELL, 3500)); return;
  }
  if (url.hostname === "fonts.googleapis.com" || url.hostname === "fonts.gstatic.com") { e.respondWith(staleWhileRevalidate(req, FONTS)); return; }
  /* everything else (the shared sheet, map tiles, place search, street data) goes straight to the network */
});
