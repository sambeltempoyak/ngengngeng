/* ngeng ngeng service worker: makes the app installable, keeps it working with no signal and brings new releases by itself.
   The files in RELEASE are the app. They are kept as one complete copy and always opened from it, so the app starts at once and never
   mixes two releases. When a page asks "release?", the copy is compared with the site; if anything changed, the whole set is fetched and
   swapped in, and the pages are told (selfUpdate in index.html reloads them at a quiet moment). Nothing needs bumping for a normal release.
   Bump VERSION only when the lists below or this file's way of saving things change. */
const VERSION = "v8.1";
const SHELL = "ngeng-shell-" + VERSION, MEDIA = "ngeng-media-v1", FONTS = "ngeng-fonts-v1";
const RELEASE = ["index.html", "games.js", "games.css", "decks.js", "walks.js", "walks.css"];
const EXTRA = ["manifest.webmanifest", "vendor/qr/nano.js", "vendor/leaflet/leaflet.js", "vendor/leaflet/leaflet.css",
  "icons/icon-192.png", "icons/icon-512.png", "icons/apple-touch-icon.png", "tickets.enc.json",
  "booked/gla-0.jpg", "booked/edi-0.jpg", "maps/gla.jpg", "maps/edi.jpg"];
const SCOPE = new URL("./", self.location).href;

/* the whole release or nothing: a half-downloaded one is never used. "no-cache" asks the site each time, which costs almost nothing when a file hasn't changed. */
const fetchRelease = () => Promise.all(RELEASE.map(u => fetch(SCOPE + u, { cache: "no-cache" }).then(r => { if (!r.ok || r.redirected) throw new Error(u); return r; })));
async function nameOf(list) { /* a release is named by its content */
  const parts = await Promise.all(list.map(async r => new Uint8Array(await crypto.subtle.digest("SHA-256", await r.clone().arrayBuffer()))));
  const all = new Uint8Array(parts.length * 32); parts.forEach((p, i) => all.set(p, i * 32));
  return [...new Uint8Array(await crypto.subtle.digest("SHA-256", all))].slice(0, 8).map(b => b.toString(16).padStart(2, "0")).join("");
}
const save = (c, list) => Promise.all(list.map((r, i) => c.put(SCOPE + RELEASE[i], r)));
async function savedName() {
  const c = await caches.open(SHELL), list = await Promise.all(RELEASE.map(u => c.match(SCOPE + u)));
  return list.every(Boolean) ? nameOf(list) : "";
}
/* checked: this name has just been compared with the site, so a page that carries it is up to date */
const tell = release => self.clients.matchAll().then(cs => cs.forEach(c => c.postMessage({ release, checked: true })));
let looking = null;
const look = () => looking || (looking = (async () => {
  const list = await fetchRelease(), name = await nameOf(list);
  if (name !== await savedName()) await save(await caches.open(SHELL), list);
  await tell(name);
})().catch(() => {}).finally(() => { looking = null; }));

self.addEventListener("message", e => {
  if (e.data !== "release?") return;
  e.waitUntil(savedName().then(release => { if (release && e.source) e.source.postMessage({ release }); }).then(look));
});
self.addEventListener("install", e => {
  e.waitUntil((async () => {
    const c = await caches.open(SHELL); await save(c, await fetchRelease());
    await Promise.all(EXTRA.map(u => c.add(new Request(u, { cache: "reload" })).catch(() => {})));
    await self.skipWaiting();
  })());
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
    const file = (url.origin + url.pathname).slice(SCOPE.length) || "index.html";
    if (RELEASE.includes(file)) { e.respondWith(caches.open(SHELL).then(c => c.match(SCOPE + file)).then(r => r || networkFirst(req, SHELL, 3500))); return; }
    if (req.mode === "navigate") { e.respondWith(networkFirst(req, SHELL, 3500)); return; }
    if (/\.(jpe?g|png|webp|svg|gif)$/i.test(url.pathname)) { e.respondWith(cacheFirst(req, MEDIA)); return; }
    e.respondWith(networkFirst(req, SHELL, 3500)); return;
  }
  if (url.hostname === "fonts.googleapis.com" || url.hostname === "fonts.gstatic.com") { e.respondWith(staleWhileRevalidate(req, FONTS)); return; }
  /* everything else (the shared sheet, map tiles, place search, street data) goes straight to the network */
});
