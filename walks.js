/* ngeng ngeng · Walks
   Finds a walking route between two places that bends towards viewpoints, historic buildings,
   parks and water, without Google or any API key.

   How it works (the idea follows the open-source project orofarne/scenic-routing-mcp, moved into the browser):
   1. Places are searched with Photon (photon.komoot.io), an open geocoder built on OpenStreetMap.
   2. One Overpass API request fetches the walkable streets and paths around the two places,
      plus viewpoints, historic and heritage features, parks and water. All of it is OpenStreetMap data.
   3. The streets become a graph. A "heat" grid marks how lovely each spot is. Edges in warm cells cost less,
      so the shortest-path search drifts through them (soft pull).
   4. The best sights that fit inside the detour budget are picked and ordered with an exact
      subset search, and the route is forced through them (hard stops).
   5. Steps 2 to 4 run in a Web Worker (this same file), so the map stays smooth while it thinks.
   6. The finished walk is saved on the phone with a small vector map of its surroundings, the buildings along it
      and each sight's story. Opening a saved walk needs no network: the map is drawn here, in the app's colours.
   Map tiles are © OpenStreetMap contributors. */
(function (root) {
"use strict";

/* ================= engine: pure functions, no DOM ================= */
const RAD = Math.PI / 180, EARTH = 6371000;
function hav(la1, lo1, la2, lo2) {
  const dla = (la2 - la1) * RAD, dlo = (lo2 - lo1) * RAD;
  const a = Math.sin(dla / 2) ** 2 + Math.cos(la1 * RAD) * Math.cos(la2 * RAD) * Math.sin(dlo / 2) ** 2;
  return 2 * EARTH * Math.asin(Math.min(1, Math.sqrt(a)));
}

const WALK_MPM = 78; /* metres a minute, about 4.7 km/h */
const MAX_CROW = 6000; /* longest straight-line distance we plan for, in metres */

function bboxFor(a, b, ratio) {
  const crow = hav(a.lat, a.lon, b.lat, b.lon);
  const pad = Math.min(1300, Math.max(500, crow * (ratio > 1.3 ? 0.38 : 0.22)));
  const dLat = pad / 111320, mid = (a.lat + b.lat) / 2, dLon = pad / (111320 * Math.cos(mid * RAD));
  return { s: Math.min(a.lat, b.lat) - dLat, n: Math.max(a.lat, b.lat) + dLat, w: Math.min(a.lon, b.lon) - dLon, e: Math.max(a.lon, b.lon) + dLon, crow };
}
const bboxContains = (o, i) => o.s <= i.s + 1e-4 && o.n >= i.n - 1e-4 && o.w <= i.w + 1e-4 && o.e >= i.e - 1e-4; /* to within about ten metres: the saved name of an area is rounded */

function buildQuery(bb) {
  const f = x => x.toFixed(5);
  return `[out:json][timeout:45][bbox:${f(bb.s)},${f(bb.w)},${f(bb.n)},${f(bb.e)}];
way[highway][highway!~"^(motorway|motorway_link|construction|proposed|raceway|bus_guideway|busway|corridor|elevator|platform|rest_area|services|abandoned|razed|planned|no)$"][foot!~"^(no|private|use_sidepath)$"][access!~"^(no|private)$"][area!=yes]->.w;
.w out body qt;
node(w.w);
out skel qt;
(
nwr[tourism~"^(viewpoint|attraction|museum|gallery|artwork)$"];
nwr[historic][historic!=no];
nwr[heritage];
nwr[listed_status];
nwr[building~"^(cathedral|church|chapel|mosque|temple|synagogue|shrine|castle|palace|monastery)$"][name];
nwr[amenity=place_of_worship][wikidata];
nwr[man_made~"^(lighthouse|obelisk|tower)$"][name];
nwr[amenity=fountain][name];
node[natural=peak][name];
nwr[building][architect];
nwr[amenity~"^(theatre|townhall|library|arts_centre)$"][wikidata];
nwr[man_made=bridge][name];
nwr[amenity=marketplace];
nwr[shop~"^(mall|department_store)$"][name];
nwr[shop~"^(books|antiques|art|craft|gift|second_hand|music|chocolate|confectionery|tea|toys|games)$"][name];
)->.p;
.p out tags center qt;
(
way[leisure~"^(park|garden|nature_reserve)$"];
relation[leisure~"^(park|garden|nature_reserve)$"];
way[natural~"^(water|beach|coastline)$"];
relation[natural=water];
way[waterway~"^(river|canal|stream)$"];
)->.g;
.g out tags geom qt;`;
}

/* How pleasant each kind of street is on foot. 1 is neutral, lower is nicer. */
const WAY_FACTOR = {
  pedestrian: 0.85, footway: 0.88, path: 0.9, living_street: 0.9, steps: 1.1, track: 0.95, bridleway: 0.95,
  cycleway: 1.05, residential: 1, service: 1.05, unclassified: 1.02, road: 1.05,
  tertiary: 1.12, tertiary_link: 1.12, secondary: 1.22, secondary_link: 1.22,
  primary: 1.32, primary_link: 1.32, trunk: 1.6, trunk_link: 1.6
};

/* How each kind of street is drawn on the saved map: 0 main road, 1 street, 2 pedestrian street, 3 path, 4 steps. */
const WAY_CLASS = { primary: 0, primary_link: 0, secondary: 0, secondary_link: 0, tertiary: 0, tertiary_link: 0, trunk: 0, trunk_link: 0,
  pedestrian: 2, footway: 3, path: 3, track: 3, bridleway: 3, cycleway: 3, steps: 4 };

const BIG_HISTORIC = new Set(["castle", "fort", "fortress", "palace", "citywalls", "city_gate", "monastery", "archaeological_site", "ruins", "monument", "temple", "mosque", "church", "cathedral", "tower", "bridge", "manor", "ship", "aqueduct", "fountain", "abbey", "kraton", "candi", "pagoda", "shrine", "stupa", "castle_wall", "battlefield", "lighthouse", "windmill", "watermill"]);
const SMALL_HISTORIC = new Set(["wayside_cross", "wayside_shrine", "boundary_stone", "milestone", "cannon", "tomb", "stone", "pillory", "street_lamp", "anchor", "bomb_crater", "razed", "cattle_crush"]);
const WORSHIP = new Set(["cathedral", "church", "chapel", "mosque", "temple", "synagogue", "shrine", "castle", "palace", "monastery"]);
const tidy = s => String(s || "").replace(/_/g, " ").replace(/^./, c => c.toUpperCase());
const SHOPS = { books: "Bookshop", antiques: "Antiques shop", art: "Art shop", craft: "Craft shop", gift: "Gift shop", second_hand: "Second-hand shop", music: "Record shop", chocolate: "Chocolate shop", confectionery: "Sweet shop", tea: "Tea shop", toys: "Toy shop", games: "Games shop" };
/* The five interests a walk mixes: vista (views), historic (history), arch (architecture), sight (landmarks), shop (shopping). */

/* Gives a feature a weight between 0 and 1, a category and a short label. Returns null for things not worth a look. */
function scorePoi(t) {
  if (!t) return null;
  let w = 0, cat = "", kind = "";
  const named = !!(t.name || t["name:en"]);
  if (t.tourism === "viewpoint") { w = named ? 1 : 0.8; cat = "vista"; kind = "Viewpoint"; }
  else if (t.natural === "peak") { w = 0.7; cat = "vista"; kind = "Hilltop"; }
  else if (t.historic && t.historic !== "no") {
    const h = t.historic; cat = "historic"; kind = h === "yes" ? "Historic place" : tidy(h);
    if (BIG_HISTORIC.has(h)) w = 0.7;
    else if (h === "memorial") { const m = t.memorial || ""; w = /plaque|stolperstein|bench|blue_plaque|stone|ghost_bike/.test(m) ? 0.1 : 0.35; kind = m ? tidy(m) + " memorial" : "Memorial"; }
    else if (SMALL_HISTORIC.has(h)) w = 0.18;
    else if (h === "building" || h === "yes" || h === "house" || h === "heritage" || h === "district") { w = 0.5; kind = h === "district" ? "Historic quarter" : "Historic building"; }
    else w = 0.4;
  }
  else if (t.heritage || t.listed_status) { w = 0.42; cat = "arch"; kind = t.listed_status ? "Listed building" : "Heritage site"; }
  else if (t.tourism === "attraction") { w = 0.6; cat = "sight"; kind = "Sight"; }
  else if (t.tourism === "museum" || t.tourism === "gallery") { w = 0.48; cat = "sight"; kind = tidy(t.tourism); }
  else if (t.tourism === "artwork") { w = named ? 0.3 : 0.12; cat = "sight"; kind = t.artwork_type ? tidy(t.artwork_type) : "Artwork"; }
  else if (WORSHIP.has(t.building)) { w = 0.45; cat = "arch"; kind = tidy(t.building); }
  else if (t.amenity === "place_of_worship") { w = 0.45; cat = "arch"; kind = tidy(t.religion ? (t.building && t.building !== "yes" ? t.building : "Place of worship") : "Place of worship"); }
  else if (t.man_made === "lighthouse" || t.man_made === "obelisk" || t.man_made === "tower") { w = t.man_made === "tower" ? 0.3 : 0.5; cat = "sight"; kind = tidy(t.man_made); }
  else if (t.amenity === "fountain") { w = 0.3; cat = "sight"; kind = "Fountain"; }
  else if (t.man_made === "bridge") { w = 0.4; cat = "sight"; kind = "Bridge"; }
  else if (t.building && t.building !== "no" && t.architect) { w = 0.4; cat = "arch"; kind = "Architecture"; }
  else if (/^(theatre|townhall|library|arts_centre)$/.test(t.amenity || "")) { w = 0.38; cat = "arch"; kind = t.amenity === "townhall" ? "Town hall" : tidy(t.amenity); }
  else if (t.amenity === "marketplace") { w = 0.5; cat = "shop"; kind = "Market"; }
  else if (t.shop === "mall" || t.shop === "department_store") { w = 0.48; cat = "shop"; kind = t.shop === "mall" ? "Shopping centre" : "Department store"; }
  else if (t.shop && SHOPS[t.shop]) { w = 0.3; cat = "shop"; kind = SHOPS[t.shop]; }
  else return null;
  if (t.wikipedia || t.wikidata) w += 0.2;
  if (t.heritage || t.listed_status || t.HE_ref || t["heritage:operator"]) w += /^(1|2|A|I|Grade I)$/i.test(String(t.listed_status || t.heritage || "")) ? 0.15 : 0.1;
  if (!named && cat !== "vista") w *= 0.55;
  if (t.ruins === "yes" && cat !== "historic") w += 0.05;
  return { w: Math.min(1, w), cat, kind };
}

/* The few extra facts worth showing in a place's story. */
function pickFacts(t) {
  const f = {}, cut = (v, n) => String(v).slice(0, n);
  const built = t.start_date || t.construction_date || t.year_of_construction; if (built) f.built = cut(built, 24);
  if (t.architect) f.architect = cut(t.architect, 60);
  if (t.artist_name) f.artist = cut(t.artist_name, 60);
  if (t.listed_status) f.listed = /^[ABC]$/i.test(t.listed_status) ? "category " + t.listed_status.toUpperCase() : cut(t.listed_status, 30);
  else if (t.heritage) f.listed = "protected heritage";
  if (t.ele && (t.tourism === "viewpoint" || t.natural === "peak") && isFinite(+t.ele)) f.ele = +t.ele;
  const d = t["description:en"] || t.description; if (d) f.description = cut(d, 420);
  if (t.inscription) f.inscription = cut(t.inscription, 320);
  if (t.denomination || t.religion) f.faith = tidy(t.denomination || t.religion);
  return Object.keys(f).length ? f : undefined;
}

/* Small binary heap of (priority, value) pairs in typed arrays. */
function Heap(cap) { this.k = new Float64Array(cap); this.v = new Int32Array(cap); this.n = 0; }
Heap.prototype.push = function (key, val) {
  if (this.n === this.k.length) { const k = new Float64Array(this.n * 2), v = new Int32Array(this.n * 2); k.set(this.k); v.set(this.v); this.k = k; this.v = v; }
  let i = this.n++; const K = this.k, V = this.v;
  while (i > 0) { const p = (i - 1) >> 1; if (K[p] <= key) break; K[i] = K[p]; V[i] = V[p]; i = p; }
  K[i] = key; V[i] = val;
};
Heap.prototype.pop = function () {
  const K = this.k, V = this.v, top = V[0], n = --this.n;
  if (n > 0) { const key = K[n], val = V[n]; let i = 0;
    for (;;) { let c = 2 * i + 1; if (c >= n) break; if (c + 1 < n && K[c + 1] < K[c]) c++; if (K[c] >= key) break; K[i] = K[c]; V[i] = V[c]; i = c; }
    K[i] = key; V[i] = val; }
  return top;
};

/* Turns an Overpass answer into a street graph, a list of sights and a heat grid. */
function buildWorld(json, bb) {
  const els = json.elements || [];
  const nodeLL = new Map(), roads = [], rawPois = [], areas = [];
  for (const e of els) {
    if (e.type === "node" && e.lat != null && !e.tags) nodeLL.set(e.id, e);
    else if (e.type === "way" && e.nodes && e.tags && e.tags.highway) roads.push(e);
    else if (e.geometry || (e.members && e.members.some(m => m.geometry))) areas.push(e);
    else if (e.tags) rawPois.push(e);
  }
  /* --- graph --- */
  const idx = new Map(), lat = [], lon = [];
  const get = id => { let i = idx.get(id); if (i === undefined) { const n = nodeLL.get(id); if (!n) return -1; i = lat.length; idx.set(id, i); lat.push(n.lat); lon.push(n.lon); } return i; };
  const eu = [], ev = [], ef = [], ways = [];
  for (const w of roads) {
    const hw = w.tags.highway, f = WAY_FACTOR[hw] != null ? WAY_FACTOR[hw] : 1.05, ix = [];
    let prev = -1;
    for (const id of w.nodes) { const i = get(id); if (i < 0) { prev = -1; continue; } ix.push(i); if (prev >= 0 && prev !== i) { eu.push(prev); ev.push(i); ef.push(f); } prev = i; }
    if (ix.length > 1) ways.push({ c: WAY_CLASS[hw] != null ? WAY_CLASS[hw] : 1, n: w.tags["name:en"] || w.tags.name || "", ix });
  }
  const N = lat.length, M = eu.length;
  const LAT = Float64Array.from(lat), LON = Float64Array.from(lon);
  const deg = new Int32Array(N + 1);
  for (let k = 0; k < M; k++) { deg[eu[k] + 1]++; deg[ev[k] + 1]++; }
  for (let i = 0; i < N; i++) deg[i + 1] += deg[i];
  const start = deg, fill = start.slice(0, N), to = new Int32Array(2 * M), len = new Float32Array(2 * M), fac = new Float32Array(2 * M);
  for (let k = 0; k < M; k++) {
    const u = eu[k], v = ev[k], d = hav(LAT[u], LON[u], LAT[v], LON[v]);
    let p = fill[u]++; to[p] = v; len[p] = d; fac[p] = ef[k];
    p = fill[v]++; to[p] = u; len[p] = d; fac[p] = ef[k];
  }
  /* --- flat metric projection for grids --- */
  const lat0 = (bb.s + bb.n) / 2, kx = 111320 * Math.cos(lat0 * RAD), ky = 111320;
  const X = lo => (lo - bb.w) * kx, Y = la => (la - bb.s) * ky;
  const Wm = X(bb.e), Hm = Y(bb.n);
  /* --- node lookup grid --- */
  const NC = 60, ncx = Math.max(1, Math.ceil(Wm / NC)), ncy = Math.max(1, Math.ceil(Hm / NC));
  const cellOf = (la, lo) => { const cx = Math.floor(X(lo) / NC), cy = Math.floor(Y(la) / NC); return cx < 0 || cy < 0 || cx >= ncx || cy >= ncy ? -1 : cy * ncx + cx; };
  const buckets = new Map();
  for (let i = 0; i < N; i++) { const c = cellOf(LAT[i], LON[i]); if (c < 0) continue; let b = buckets.get(c); if (!b) buckets.set(c, b = []); b.push(i); }
  function nearest(la, lo, maxD, ok) {
    const cx = Math.floor(X(lo) / NC), cy = Math.floor(Y(la) / NC), rings = Math.ceil(maxD / NC) + 1;
    let best = -1, bd = maxD;
    for (let r = 0; r <= rings; r++) {
      if (best >= 0 && (r - 1) * NC > bd) break;
      for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
        const x = cx + dx, y = cy + dy; if (x < 0 || y < 0 || x >= ncx || y >= ncy) continue;
        const b = buckets.get(y * ncx + x); if (!b) continue;
        for (const i of b) { if (ok && !ok(i)) continue; const d = hav(la, lo, LAT[i], LON[i]); if (d < bd) { bd = d; best = i; } }
      }
    }
    return best < 0 ? null : { i: best, d: bd };
  }
  /* --- sights --- */
  const pois = [];
  for (const e of rawPois) {
    const sc = scorePoi(e.tags); if (!sc) continue;
    const la = e.lat != null ? e.lat : e.center && e.center.lat, lo = e.lon != null ? e.lon : e.center && e.center.lon;
    if (la == null || la < bb.s || la > bb.n || lo < bb.w || lo > bb.e) continue;
    const t = e.tags;
    pois.push({ id: e.type[0] + e.id, lat: la, lon: lo, w: sc.w, cat: sc.cat, kind: sc.kind, name: t["name:en"] || t.name || "", wikipedia: t.wikipedia || "", wikidata: t.wikidata || "", big: e.type !== "node", facts: pickFacts(t) });
  }
  /* one entry per real-world thing: the same name within 200 m, or the same wikidata id, keeps the strongest */
  pois.sort((a, b) => b.w - a.w);
  const seenQ = new Set(), kept = [];
  for (const p of pois) {
    if (p.wikidata) { if (seenQ.has(p.wikidata)) continue; seenQ.add(p.wikidata); }
    if (p.name && kept.some(q => q.name === p.name && hav(p.lat, p.lon, q.lat, q.lon) < 200)) continue;
    kept.push(p);
  }
  /* --- heat grid --- */
  const HC = 25, hx = Math.max(1, Math.ceil(Wm / HC)), hy = Math.max(1, Math.ceil(Hm / HC));
  const mk = () => new Float32Array(hx * hy);
  const heatPoi = { vista: mk(), historic: mk(), shop: mk() }, heatGreen = mk();
  function stamp(grid, la, lo, w, R) {
    const px = X(lo), py = Y(la), r = Math.ceil(R / HC);
    const cx = Math.floor(px / HC), cy = Math.floor(py / HC);
    for (let y = Math.max(0, cy - r); y <= Math.min(hy - 1, cy + r); y++) for (let x = Math.max(0, cx - r); x <= Math.min(hx - 1, cx + r); x++) {
      const d = Math.hypot((x + 0.5) * HC - px, (y + 0.5) * HC - py); if (d >= R) continue;
      const v = w * (1 - d / R) ** 2, k = y * hx + x; if (v > grid[k]) grid[k] = v;
    }
  }
  for (const p of kept) stamp(p.cat === "vista" ? heatPoi.vista : p.cat === "shop" ? heatPoi.shop : heatPoi.historic, p.lat, p.lon, p.w, p.cat === "vista" ? 130 : p.cat === "shop" ? 60 : p.big ? 110 : 80);
  function line(grid, g, w, R) {
    for (let i = 0; i < g.length; i++) {
      stamp(grid, g[i].lat, g[i].lon, w, R);
      if (i) { const d = hav(g[i - 1].lat, g[i - 1].lon, g[i].lat, g[i].lon), n = Math.floor(d / 30);
        for (let k = 1; k <= n; k++) { const f = k / (n + 1); stamp(grid, g[i - 1].lat + (g[i].lat - g[i - 1].lat) * f, g[i - 1].lon + (g[i].lon - g[i - 1].lon) * f, w, R); } }
    }
  }
  function fillPoly(grid, g, w) {
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity; const px = [], py = [];
    for (const p of g) { const x = X(p.lon), y = Y(p.lat); px.push(x); py.push(y); if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    const n = px.length;
    for (let cy = Math.max(0, Math.floor(y0 / HC)); cy <= Math.min(hy - 1, Math.floor(y1 / HC)); cy++) {
      const y = (cy + 0.5) * HC, xs = [];
      for (let i = 0, j = n - 1; i < n; j = i++) if ((py[i] > y) !== (py[j] > y)) xs.push(px[i] + (y - py[i]) / (py[j] - py[i]) * (px[j] - px[i]));
      xs.sort((a, b) => a - b);
      for (let k = 0; k + 1 < xs.length; k += 2) for (let cx = Math.max(0, Math.ceil(xs[k] / HC - 0.5)); cx <= Math.min(hx - 1, Math.floor(xs[k + 1] / HC - 0.5)); cx++) { const q = cy * hx + cx; if (w > grid[q]) grid[q] = w; }
    }
  }
  for (const a of areas) {
    const t = a.tags || {}, water = !!(t.waterway || t.natural === "water" || t.natural === "coastline" || t.natural === "beach");
    const parts = a.geometry ? [a.geometry] : a.members.filter(m => m.geometry && m.role !== "inner").map(m => m.geometry);
    for (const g of parts) {
      if (!g || g.length < 2) continue;
      const closed = g.length > 3 && g[0].lat === g[g.length - 1].lat && g[0].lon === g[g.length - 1].lon;
      if (water) line(heatGreen, g, t.natural === "coastline" || t.natural === "beach" ? 0.6 : t.waterway === "stream" ? 0.35 : 0.5, 75);
      else if (closed) { fillPoly(heatGreen, g, 0.45); line(heatGreen, g, 0.3, 40); }
      else line(heatGreen, g, 0.35, 50);
    }
  }
  function heatAt(la, lo, prefs) {
    const cx = Math.floor(X(lo) / HC), cy = Math.floor(Y(la) / HC); if (cx < 0 || cy < 0 || cx >= hx || cy >= hy) return 0;
    const k = cy * hx + cx; let h = 0;
    if (prefs.vista && heatPoi.vista[k] > h) h = heatPoi.vista[k];
    if (prefs.historic && heatPoi.historic[k] > h) h = heatPoi.historic[k];
    if (prefs.shop !== false && heatPoi.shop[k] > h) h = heatPoi.shop[k];
    if (prefs.green && heatGreen[k] > h) h = heatGreen[k];
    return h;
  }
  return { N, M, LAT, LON, start, to, len, fac, nearest, pois: kept, heatAt, bb, ways, areas };
}

function dijkstra(W, src, cost) {
  const { N, start, to } = W, dist = new Float64Array(N).fill(Infinity), prev = new Int32Array(N).fill(-1), done = new Uint8Array(N);
  const h = new Heap(1024); dist[src] = 0; h.push(0, src);
  while (h.n) {
    const u = h.pop(); if (done[u]) continue; done[u] = 1; const du = dist[u];
    for (let p = start[u], e = start[u + 1]; p < e; p++) { const v = to[p]; if (done[v]) continue; const nd = du + cost[p]; if (nd < dist[v]) { dist[v] = nd; prev[v] = u; h.push(nd, v); } }
  }
  return { dist, prev };
}
function trace(prev, src, dst) { const out = []; for (let v = dst; v !== -1; v = prev[v]) { out.push(v); if (v === src) break; } return out.reverse(); }
function pathLen(W, nodes) { let L = 0; for (let i = 1; i < nodes.length; i++) L += hav(W.LAT[nodes[i - 1]], W.LON[nodes[i - 1]], W.LAT[nodes[i]], W.LON[nodes[i]]); return L; }

/* is this kind of sight switched off? (the app keeps them all on; the switches stay for testing) */
const prefOff = (s, prefs) => (s.cat === "vista" ? !prefs.vista : s.cat === "shop" ? prefs.shop === false : !prefs.historic);
const CAT_BIT = { vista: 1, historic: 2, arch: 4, sight: 8, shop: 16 };
/* Which sights does a path pass, in walking order? */
function sightsAlong(W, nodes, prefs, stopIds) {
  const pts = [], cum = [0];
  for (let i = 0; i < nodes.length; i++) {
    const la = W.LAT[nodes[i]], lo = W.LON[nodes[i]];
    if (i) { const pla = W.LAT[nodes[i - 1]], plo = W.LON[nodes[i - 1]], d = hav(pla, plo, la, lo), n = Math.floor(d / 20);
      for (let k = 1; k <= n; k++) { const f = k / (n + 1); pts.push([pla + (la - pla) * f, plo + (lo - plo) * f, cum[i - 1] + d * f]); }
      cum.push(cum[i - 1] + d); }
    pts.push([la, lo, cum[i]]);
  }
  const C = 0.0006, key = (la, lo) => Math.floor(la / C) + ":" + Math.floor(lo / (C * 1.7)), grid = new Map();
  for (const p of pts) { const k = key(p[0], p[1]); let b = grid.get(k); if (!b) grid.set(k, b = []); b.push(p); }
  const out = [];
  for (const s of W.pois) {
    const isStop = stopIds && stopIds.has(s.id);
    if (!isStop) { if (prefOff(s, prefs)) continue; if (s.w < 0.28 || (!s.name && s.cat !== "vista")) continue; }
    const reach = isStop ? 200 : s.cat === "vista" ? 60 : s.big ? 70 : 45;
    let bd = reach, at = -1; const a = Math.floor(s.lat / C), b = Math.floor(s.lon / (C * 1.7)), r = Math.ceil(reach / 60) + 1;
    for (let i = -r; i <= r; i++) for (let j = -r; j <= r; j++) { const bk = grid.get((a + i) + ":" + (b + j)); if (!bk) continue; for (const p of bk) { const d = hav(s.lat, s.lon, p[0], p[1]); if (d < bd) { bd = d; at = p[2]; } } }
    if (at >= 0) out.push({ ...s, at, off: bd, stop: !!isStop });
  }
  out.sort((x, y) => x.at - y.at);
  return out;
}

/* The planner. from and to are {lat, lon}; ratio is how much longer than the shortest way we may walk. */
function plan(W, from, to, opts) {
  const prefs = Object.assign({ vista: true, historic: true, green: true, shop: true }, opts && opts.prefs), ratio = (opts && opts.ratio) || 1.5;
  const A = W.nearest(from.lat, from.lon, 600); if (!A) return { error: "nostart" };
  const E2 = W.to.length, lenCost = W.len;
  const dA = dijkstra(W, A.i, lenCost);
  const B = W.nearest(to.lat, to.lon, 600, i => dA.dist[i] < Infinity); if (!B) return { error: "noend" };
  const a = A.i, b = B.i, direct = dA.dist[b], directNodes = trace(dA.prev, a, b);
  const out = { direct: { nodes: directNodes, len: direct }, ratio };
  const coords = nodes => nodes.map(i => [W.LAT[i], W.LON[i]]);
  out.direct.coords = coords(directNodes);
  out.direct.sights = sightsAlong(W, directNodes, prefs, null);
  if (ratio <= 1.01 || a === b) { out.scenic = out.direct; out.stops = []; return out; }

  /* scenic edge costs: length x street kind x a discount where the heat grid is warm */
  const pull = ratio >= 1.9 ? 0.72 : ratio >= 1.4 ? 0.62 : 0.45;
  const sc = new Float32Array(E2);
  for (let u = 0; u < W.N; u++) for (let p = W.start[u], e = W.start[u + 1]; p < e; p++) {
    const v = W.to[p], h = W.heatAt((W.LAT[u] + W.LAT[v]) / 2, (W.LON[u] + W.LON[v]) / 2, prefs);
    sc[p] = W.len[p] * W.fac[p] * Math.max(0.3, 1 - pull * h);
  }
  const dB = dijkstra(W, b, lenCost);
  const budget = Math.max(direct * ratio, direct + 250), pen = ratio >= 1.9 ? 0.7 : 1.2; /* the long route spends its distance more freely */
  /* candidate stops: strong sights we can reach and still stay inside the budget */
  const cands = [];
  for (const s of W.pois) {
    if (prefOff(s, prefs)) continue;
    if (s.w < 0.45 || (!s.name && s.cat !== "vista")) continue;
    const n = W.nearest(s.lat, s.lon, s.big ? 220 : 130, i => dA.dist[i] < Infinity); if (!n) continue;
    const via = dA.dist[n.i] + dB.dist[n.i]; if (via > budget) continue;
    if (n.i === a || n.i === b) continue;
    cands.push({ s, node: n.i, via, val: s.w * s.w + (s.cat === "vista" ? 0.15 : 0) });
  }
  cands.sort((x, y) => y.val - x.val || x.via - y.via);
  const pick = [], clash = c => pick.some(q => q === c || q.node === c.node || hav(q.s.lat, q.s.lon, c.s.lat, c.s.lon) < 140);
  for (const cat of Object.keys(CAT_BIT)) { let n = 0; for (const c of cands) { if (n >= 2) break; if (c.s.cat !== cat || clash(c)) continue; pick.push(c); n++; } }
  for (const c of cands) { if (pick.length >= 12) break; if (clash(c)) continue; pick.push(c); }
  const K = pick.length;
  let order = [];
  if (K) {
    const D = pick.map(c => dijkstra(W, c.node, lenCost).dist);
    const FULL = 1 << K, dp = new Float64Array(FULL * K).fill(Infinity), par = new Int8Array(FULL * K).fill(-1);
    for (let i = 0; i < K; i++) dp[(1 << i) * K + i] = dA.dist[pick[i].node];
    let bestScore = 0, bestMask = 0, bestLast = -1;
    const span = Math.max(direct, 600);
    for (let m = 1; m < FULL; m++) {
      let val = 0, cnt = 0, kinds = 0; for (let i = 0; i < K; i++) if (m >> i & 1) { val += pick[i].val; cnt++; kinds |= CAT_BIT[pick[i].s.cat] || 8; }
      if (cnt > 9) continue;
      for (let k = kinds & (kinds - 1); k; k &= k - 1) val += 0.1; /* a little extra for each further kind of sight in the mix */
      for (let i = 0; i < K; i++) {
        if (!(m >> i & 1)) continue; const cur = dp[m * K + i]; if (cur === Infinity) continue;
        const total = cur + dB.dist[pick[i].node];
        if (total <= budget * 0.94) { const score = val - pen * (total - direct) / span; if (score > bestScore) { bestScore = score; bestMask = m; bestLast = i; } }
        if (cur > budget) continue;
        for (let j = 0; j < K; j++) { if (m >> j & 1) continue; const nm = m | (1 << j), nd = cur + D[i][pick[j].node]; if (nd < dp[nm * K + j]) { dp[nm * K + j] = nd; par[nm * K + j] = i; } }
      }
    }
    for (let m = bestMask, i = bestLast; i >= 0;) { order.push(i); const pi = par[m * K + i]; m ^= 1 << i; i = pi; }
    order.reverse();
  }
  /* walk it: start, each stop in order, end. Soft pull first; if that overshoots the budget, fall back to plain shortest legs. */
  const stopsNodes = [a, ...order.map(i => pick[i].node), b];
  function stitch(cost) { let nodes = []; for (let i = 0; i + 1 < stopsNodes.length; i++) { const r = dijkstra(W, stopsNodes[i], cost), leg = trace(r.prev, stopsNodes[i], stopsNodes[i + 1]); nodes = nodes.concat(i ? leg.slice(1) : leg); } return nodes; }
  let nodes = stitch(sc), L = pathLen(W, nodes);
  if (L > budget * 1.12) { nodes = stitch(lenCost); L = pathLen(W, nodes); }
  const stopIds = new Set(order.map(i => pick[i].s.id));
  out.scenic = { nodes, len: L, coords: coords(nodes), sights: sightsAlong(W, nodes, prefs, stopIds) };
  out.stops = order.map(i => pick[i].s);
  return out;
}

function toGpx(name, coords, sights) {
  const x = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  return `<?xml version="1.0" encoding="UTF-8"?>\n<gpx version="1.1" creator="ngeng ngeng" xmlns="http://www.topografix.com/GPX/1/1">\n` +
    sights.map(s => `<wpt lat="${s.lat.toFixed(6)}" lon="${s.lon.toFixed(6)}"><name>${x(s.name || s.kind)}</name><desc>${x(s.kind)}</desc></wpt>\n`).join("") +
    `<trk><name>${x(name)}</name><trkseg>\n` + coords.map(c => `<trkpt lat="${c[0].toFixed(6)}" lon="${c[1].toFixed(6)}"/>`).join("\n") + `\n</trkseg></trk>\n</gpx>\n`;
}

/* ---- the saved map ----
   A walk keeps a small vector map of its own surroundings, cut from the OpenStreetMap data already downloaded.
   Coordinates are stored as Web Mercator offsets from the top-left corner (whole world = 1), ready to draw. */
const mercX = lon => (lon + 180) / 360;
const mercY = lat => { const s = Math.sin(lat * RAD); return 0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI); };
function packBox(W, bb) {
  const s = Math.max(W.bb.s, bb.s), n = Math.min(W.bb.n, bb.n), w = Math.max(W.bb.w, bb.w), e = Math.min(W.bb.e, bb.e);
  return { s, n, w, e, km2: (n - s) * 111.32 * (e - w) * 111.32 * Math.cos((s + n) / 2 * RAD) };
}
/* how far the simple surroundings reach: far enough that a phone held either way, fitted to the walk, never runs off the map */
function aroundBox(pb) {
  const mid = (pb.s + pb.n) / 2, k = Math.cos(mid * RAD), h = (pb.n - pb.s) * 111320, w = (pb.e - pb.w) * 111320 * k;
  const reach = Math.min(6500, Math.max(h, w) * 1.1 + 300), dLat = (reach - h / 2) / 111320, dLon = (reach - w / 2) / (111320 * k);
  return { s: pb.s - Math.max(0.002, dLat), n: pb.n + Math.max(0.002, dLat), w: pb.w - Math.max(0.003, dLon), e: pb.e + Math.max(0.003, dLon) };
}
function makePack(W, pb, bld, cx) {
  const ox = mercX(pb.w), oy = mercY(pb.n), mw = mercX(pb.e) - ox, mh = mercY(pb.s) - oy;
  const inside = (la, lo) => la >= pb.s && la <= pb.n && lo >= pb.w && lo <= pb.e;
  const mk = () => ({ off: [0], xy: [], cls: [], name: [] });
  const fin0 = L => ({ off: Uint32Array.from(L.off), xy: Float32Array.from(L.xy) });
  const push = (L, la, lo) => { L.xy.push(mercX(lo) - ox, mercY(la) - oy); };
  const close = (L, c, n) => { L.off.push(L.xy.length / 2); L.cls.push(c || 0); L.name.push(n || 0); };
  const names = [""], nameIx = new Map();
  const nameOf = t => { if (!t) return 0; let i = nameIx.get(t); if (i === undefined) { if (names.length > 65000) return 0; i = names.length; names.push(t); nameIx.set(t, i); } return i; };
  /* streets: keep only the stretches inside the box, plus one point beyond each end so lines run off the edge cleanly */
  const streets = mk();
  for (const w of W.ways) {
    const ix = w.ix, n = ix.length; let open = false, count = 0;
    for (let k = 0; k < n; k++) {
      const i = ix[k], la = W.LAT[i], lo = W.LON[i], here = inside(la, lo), next = k + 1 < n && inside(W.LAT[ix[k + 1]], W.LON[ix[k + 1]]);
      if (here || next || (open && count)) { push(streets, la, lo); count++; open = here; if (!here && !next) { if (count > 1) close(streets, w.c, nameOf(w.n)); else streets.xy.length -= 2; count = 0; } }
    }
    if (count > 1) close(streets, w.c, nameOf(w.n)); else if (count === 1) streets.xy.length -= 2;
  }
  /* parks and water, and buildings when they were fetched */
  const park = mk(), water = mk(), wline = mk(), bldL = mk();
  const touches = g => { let s = 90, n = -90, w = 180, e = -180; for (const p of g) { if (p.lat < s) s = p.lat; if (p.lat > n) n = p.lat; if (p.lon < w) w = p.lon; if (p.lon > e) e = p.lon; } return !(n < pb.s || s > pb.n || e < pb.w || w > pb.e); };
  const add = (L, g) => { for (const p of g) push(L, p.lat, p.lon); close(L); };
  for (const a of W.areas) {
    const t = a.tags || {}, isWater = !!(t.waterway || t.natural === "water" || t.natural === "coastline");
    if (t.natural === "beach") continue;
    const parts = a.geometry ? [a.geometry] : a.members.filter(m => m.geometry && m.role !== "inner").map(m => m.geometry);
    for (const g of parts) {
      if (!g || g.length < 2 || !touches(g)) continue;
      const closed = g.length > 3 && g[0].lat === g[g.length - 1].lat && g[0].lon === g[g.length - 1].lon;
      if (isWater) add(closed && !t.waterway ? water : wline, g); else if (closed) add(park, g);
    }
  }
  if (bld) for (const b of bld.elements) if (!b.tags && b.geometry && b.geometry.length > 3 && touches(b.geometry)) add(bldL, b.geometry);
  /* the surroundings: only main roads, parks and water, for the part of the screen beyond the detailed map */
  let around = null;
  if (cx && cx.elements) {
    const roads = mk(), cp = mk(), cw = mk(), cl = mk();
    for (const el of cx.elements) { const t = el.tags, g = el.geometry; if (!t || !g || g.length < 2) continue;
      if (t.highway) add(roads, g); else if (t.waterway) add(cl, g);
      else if (g.length > 3 && g[0].lat === g[g.length - 1].lat && g[0].lon === g[g.length - 1].lon) add(t.natural === "water" ? cw : cp, g); }
    if (roads.off.length + cp.off.length + cw.off.length + cl.off.length > 4) around = { bb: cx.bb, roads: fin0(roads), park: fin0(cp), water: fin0(cw), wline: fin0(cl) };
  }
  const fin = (L, full) => { const o = { off: Uint32Array.from(L.off), xy: Float32Array.from(L.xy) }; if (full) { o.cls = Uint8Array.from(L.cls); o.name = Uint16Array.from(L.name); } return o; };
  return { v: 1, bb: { s: pb.s, n: pb.n, w: pb.w, e: pb.e }, ox, oy, mw, mh, names, streets: fin(streets, true), park: fin(park), water: fin(water), wline: fin(wline), bld: fin(bldL), around };
}

const engine = { hav, bboxFor, bboxContains, buildQuery, scorePoi, buildWorld, dijkstra, plan, toGpx, packBox, makePack, aroundBox, WALK_MPM, MAX_CROW };

/* ================= services: open data, no keys ================= */
const OVERPASS = ["https://overpass.private.coffee/api/interpreter", "https://overpass-api.de/api/interpreter", "https://maps.vk.com/osm/tools/overpass/api/interpreter"];
const PHOTON = "https://photon.komoot.io/api/";
const NOMINATIM = "https://nominatim.openstreetmap.org/search";
const TILES = "https://tile.openstreetmap.org/{z}/{x}/{y}.png";
const worlds = []; /* areas already read this session (lives in the worker) */
const now = () => (root.performance && performance.now ? performance.now() : Date.now());

async function fetchJson(url, init, ms) {
  const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), ms || 20000);
  try { const r = await fetch(url, Object.assign({ signal: ctl.signal }, init)); if (!r.ok) throw new Error("HTTP " + r.status); return await r.json(); }
  finally { clearTimeout(t); }
}
/* like fetchJson, but reports how many bytes have arrived so the loading bar can move */
async function download(url, init, ms, onBytes) {
  const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), ms);
  try {
    const r = await fetch(url, Object.assign({ signal: ctl.signal }, init)); if (!r.ok) throw new Error("HTTP " + r.status);
    if (!r.body || !r.body.getReader || typeof TextDecoder === "undefined") return await r.json();
    const rd = r.body.getReader(), dec = new TextDecoder(); let text = "", got = 0, last = 0;
    for (;;) { const { done, value } = await rd.read(); if (done) break; got += value.length; text += dec.decode(value, { stream: true }); if (got - last > 120000) { last = got; onBytes && onBytes(got); } }
    text += dec.decode(); onBytes && onBytes(got);
    return JSON.parse(text);
  } finally { clearTimeout(t); }
}
const mb = b => (b / 1048576).toFixed(1) + " MB";
/* asks the Overpass servers in turn until one answers */
async function overpass(q, ms, tries, onTry, onBytes) {
  let lastErr = null;
  for (let i = 0; i < Math.min(tries, OVERPASS.length); i++) {
    onTry && onTry(i);
    try { const j = await download(OVERPASS[i], { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded;charset=UTF-8" }, body: "data=" + encodeURIComponent(q) }, ms, onBytes);
      if (j && Array.isArray(j.elements) && !(j.remark && /error|timed out|out of memory/i.test(j.remark))) return j; lastErr = new Error("empty"); } catch (e) { lastErr = e; }
  }
  throw lastErr || new Error("no data");
}
async function getWorld(bb, step) {
  const hit = worlds.find(w => bboxContains(w.bb, bb)); if (hit) { step("data", "Streets and sights are already on this phone", 50); return hit; }
  const key = "https://walks.local/area2?" + [bb.s, bb.w, bb.n, bb.e].map(x => x.toFixed(4)).join(",");
  let json = null, cache = null;
  try { cache = root.caches && await caches.open("ngeng-walk-areas");
    /* any saved area that covers this one will do, not only an exact match */
    for (const k of cache ? await cache.keys() : []) { if (k.url.indexOf("/area2?") < 0) { await cache.delete(k); continue; } const v = (k.url.split("?")[1] || "").split(",").map(Number), kb = { s: v[0], w: v[1], n: v[2], e: v[3] };
      if (v.length === 4 && bboxContains(kb, bb)) { const c = await cache.match(k); if (c) { json = await c.json(); bb = kb; step("data", "Found this area saved on the phone", 45); break; } } } } catch (e) {}
  if (!json) {
    json = await overpass(buildQuery(bb), 50000, 3, i => step("data", i ? "That server is busy, asking another one" : "Asking OpenStreetMap for the streets and sights around you", 12),
      got => step("data", "Downloading streets and sights · " + mb(got), 12 + 36 * (1 - Math.exp(-got / 2.2e6))));
    if (!json.elements.length) throw new Error("empty");
    try { if (cache) { await cache.put(key, new Response(JSON.stringify(json), { headers: { "Content-Type": "application/json" } })); const ks = await cache.keys(); for (let i = 0; i < ks.length - 3; i++) await cache.delete(ks[i]); } } catch (e) {}
  }
  step("graph", "Joining the streets into a walking network", 54);
  const W = buildWorld(json, bb); worlds.push(W); if (worlds.length > 2) worlds.shift();
  return W;
}

/* One planning job. Runs inside a Web Worker when the phone allows it, so the screen never freezes.
   It ends by packing everything a saved walk needs: the route, the sights and a small map of the area. */
/* what to call a spot nobody named: the nearest named sight, or failing that the street it is on */
function nameNear(W, p) {
  let best = "", bd = 70;
  for (const q of W.pois) if (q.name) { const d = hav(p.lat, p.lon, q.lat, q.lon); if (d < bd) { bd = d; best = q.name; } }
  if (best) return best;
  bd = 45;
  for (const w of W.ways) if (w.n) for (const i of w.ix) { const dl = Math.abs(W.LAT[i] - p.lat); if (dl > 0.0006) continue; const d = hav(p.lat, p.lon, W.LAT[i], W.LON[i]); if (d < bd) { bd = d; best = w.n; } }
  return best;
}
const RATIOS = [1, 1.25, 1.5, 2];
/* Job 1: read the area once and plan four walks on it, all interests mixed: the shortest, and detours of about a quarter, a half and double. */
async function findRoutes(m, post) {
  const step = (key, text, pct) => post({ id: m.id, type: "step", key, text, pct });
  try {
    const t0 = now(), W = await getWorld(m.bb, step), t1 = now();
    step("graph", `Read ${W.N.toLocaleString("en-GB")} street corners and ${W.pois.length.toLocaleString("en-GB")} sights`, 58);
    const slim = s => s.map(p => ({ id: p.id, lat: +p.lat.toFixed(6), lon: +p.lon.toFixed(6), cat: p.cat, kind: p.kind, name: p.name, wikipedia: p.wikipedia, wikidata: p.wikidata, facts: p.facts, at: Math.round(p.at), stop: p.stop, w: p.w }));
    const line = c => c.map(x => [+x[0].toFixed(6), +x[1].toFixed(6)]);
    const trim = all => { /* a street of small shops shouldn't flood the list: keep the six best, then at most thirty sights in all */
      const extra = new Set(all.filter(s => s.cat === "shop" && !s.stop).sort((a, b) => b.w - a.w).slice(6)); let out = all.filter(s => !extra.has(s));
      if (out.length > 30) { const keep = new Set(out.slice().sort((a, b) => (b.stop - a.stop) || (b.w - a.w)).slice(0, 30)); out = out.filter(s => keep.has(s)); } return out; };
    const names = ["Measuring the shortest way", "Planning a small detour", "Planning a mid detour", "Planning the long route"], options = [];
    let ends = null, last = -1;
    for (let i = 0; i < RATIOS.length; i++) {
      step("plan", names[i], 62 + i * 9);
      const r = plan(W, m.from, m.to, { ratio: RATIOS[i] });
      if (r.error || !isFinite(r.direct.len)) { post({ id: m.id, type: "error", code: r.error || "nopath" }); return; }
      if (!ends) ends = { from: nameNear(W, m.from), to: nameNear(W, m.to) };
      const sights = trim(r.scenic.sights), o = { ratio: RATIOS[i], same: r.scenic === r.direct || Math.abs(r.scenic.len - r.direct.len) < 15,
        direct: { len: r.direct.len, coords: line(r.direct.coords), sights: r.direct.sights.length }, scenic: { len: r.scenic.len, coords: line(r.scenic.coords), sights: slim(sights) }, ends, dup: -1 };
      /* the planner may, rarely, come back shorter on a bigger allowance: then the two walks change places, so the names stay true */
      if (last >= 0 && o.scenic.len < options[last].scenic.len - 15) { const p = options[last]; for (const k of ["same", "scenic"]) { const t = p[k]; p[k] = o[k]; o[k] = t; } }
      /* a bigger allowance that finds nothing more gives the same walk again: say so instead of offering it twice */
      if (last >= 0 && Math.abs(o.scenic.len - options[last].scenic.len) < 15 && o.scenic.sights.length === options[last].scenic.sights.length) o.dup = last; else last = i;
      options.push(o);
    }
    post({ id: m.id, type: "done", res: { options, stats: { corners: W.N, streets: W.M, sights: W.pois.length, dataMs: Math.round(t1 - t0), planMs: Math.round(now() - t1) } } });
  } catch (e) { post({ id: m.id, type: "error", code: "net" }); }
}
/* Job 2: for the walk that was chosen (or one a friend shared), fetch the buildings and the wider map, and pack the walk's own map. */
async function packWalk(m, post) {
  const step = (key, text, pct) => post({ id: m.id, type: "step", key, text, pct });
  try {
    const t0 = now(), W = await getWorld(m.bb, step), t1 = now(), res = m.given;
    const route = res.scenic.coords, pb = packBox(W, m.bb);
    /* buildings only along the walk itself (within 200 m), so a long walk through a dense centre stays a small download */
    let bld = null, cx = null;
    step("bld", "Fetching the buildings along your walk", 60);
    try {
      const pts = []; let last = null;
      for (const c of route) if (!last || hav(last[0], last[1], c[0], c[1]) > 70) { pts.push(c[0].toFixed(5) + "," + c[1].toFixed(5)); last = c; }
      const end = route[route.length - 1]; pts.push(end[0].toFixed(5) + "," + end[1].toFixed(5));
      bld = await overpass(`[out:json][timeout:40];way[building](around:200,${pts.join(",")});out ids geom qt;`, 45000, 2, null, got => step("bld", "Fetching the buildings along your walk · " + mb(got), 60 + 14 * (1 - Math.exp(-got / 2e6))));
    } catch (e) { step("bld", "The buildings wouldn't download, so the map shows streets, parks and water", 74); }
    /* the surroundings are a separate, optional request: only main roads, parks and water, for the edges of the screen */
    step("around", "Fetching the main roads, parks and water further out", 76);
    try {
      const ob = aroundBox(pb), q = `(${ob.s.toFixed(4)},${ob.w.toFixed(4)},${ob.n.toFixed(4)},${ob.e.toFixed(4)})`, small = (ob.n - ob.s) * 111.32 < 9;
      const ar = await overpass(`[out:json][timeout:40];(way[highway~"^(motorway|trunk|primary|secondary${small ? "|tertiary" : ""})$"]${q};way[waterway~"^(river|canal)$"]${q};way[natural=water]${q};way[leisure~"^(park|nature_reserve)$"]${q};);out tags geom qt;`, 45000, 2, null, got => step("around", "Fetching the main roads, parks and water further out · " + mb(got), 76 + 9 * (1 - Math.exp(-got / 2e6))));
      cx = { bb: ob, elements: ar.elements };
    } catch (e) { step("around", "The wider map wouldn't download. Your walk's own area is complete.", 85); }
    step("map", "Drawing your own map of the area to keep", 88);
    const pack = makePack(W, pb, bld, cx), t2 = now();
    res.stats = { corners: W.N, streets: W.M, sights: W.pois.length, dataMs: Math.round(t1 - t0), packMs: Math.round(t2 - t1), buildings: pack.bld.off.length - 1, bldOk: !!bld, around: pack.around ? pack.around.roads.off.length - 1 : 0 };
    res.pack = pack; post({ id: m.id, type: "done", res });
  } catch (e) { post({ id: m.id, type: "error", code: "net" }); }
}
const job = (m, post) => (m.routes ? findRoutes(m, post) : packWalk(m, post));

const cityOf = p => p.city || (/^(city|town|village)$/.test(p.type || "") || /^(city|town|village)$/.test(p.osm_value || "") ? p.name || "" : "") || p.town || p.village || "";
/* which city is this spot in? Asked once per walk, only when neither end was searched by name. */
async function reverseCity(lat, lon) {
  try { const j = await fetchJson(PHOTON.replace(/api\/$/, "reverse") + "?lat=" + lat.toFixed(4) + "&lon=" + lon.toFixed(4), null, 8000), p = j.features && j.features[0] && j.features[0].properties, c = p && cityOf(p); if (c) return c; } catch (e) {}
  try { const j = await fetchJson(NOMINATIM.replace(/search$/, "reverse") + "?format=jsonv2&zoom=10&lat=" + lat.toFixed(4) + "&lon=" + lon.toFixed(4), null, 8000), a = j.address || {}; return a.city || a.town || a.village || a.municipality || a.county || ""; } catch (e) { return ""; }
}
function placeLabel(p) { const a = [p.name, p.street && p.housenumber ? p.street + " " + p.housenumber : p.street, p.district, p.city || p.county, p.country].filter(Boolean); return [...new Set(a)].slice(0, 4).join(", "); }
async function searchPlaces(text, near) {
  const m = text.match(/^\s*(-?\d{1,2}(?:\.\d+)?)\s*[, ]\s*(-?\d{1,3}(?:\.\d+)?)\s*$/);
  if (m) return [{ label: (+m[1]).toFixed(5) + ", " + (+m[2]).toFixed(5), lat: +m[1], lon: +m[2] }];
  try {
    const u = PHOTON + "?limit=6&q=" + encodeURIComponent(text) + (near ? "&lat=" + near.lat.toFixed(3) + "&lon=" + near.lng.toFixed(3) : "");
    const j = await fetchJson(u, null, 9000);
    const out = (j.features || []).map(f => ({ label: placeLabel(f.properties) || text, lat: f.geometry.coordinates[1], lon: f.geometry.coordinates[0], kind: f.properties.osm_value || "", city: cityOf(f.properties) }));
    if (out.length) return out;
  } catch (e) {}
  const j = await fetchJson(NOMINATIM + "?format=jsonv2&addressdetails=1&limit=5&q=" + encodeURIComponent(text), null, 9000);
  return j.map(r => { const a = r.address || {}; return { label: r.display_name.split(", ").slice(0, 4).join(", "), lat: +r.lat, lon: +r.lon, city: a.city || a.town || a.village || "" }; });
}

/* The short story of a place: Wikipedia by its OpenStreetMap tag, else through Wikidata, else the nearest article with a matching name. */
const words = s => String(s).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").split(/[^a-z0-9]+/).filter(w => w.length > 2 && !/^(the|and|for|von|der|des|van|saint)$/.test(w));
async function summary(lang, title) {
  const j = await fetchJson(`https://${lang}.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(title.replace(/ /g, "_"))}`, null, 9000);
  if (!j || j.type === "disambiguation" || !j.extract) return null;
  return { title: j.title, text: j.extract, img: j.thumbnail ? j.thumbnail.source : "", url: j.content_urls && j.content_urls.mobile ? j.content_urls.mobile.page : `https://${lang}.wikipedia.org/wiki/${encodeURIComponent(title)}` };
}
/* returns {title,text,img,url}, or {none:true} when nothing is written about it; throws when the network fails */
async function story(p) {
  const m = /^([a-z-]{2,12}):(.+)$/.exec(p.wikipedia || "");
  if (m) { const s = await summary(m[1], m[2]); if (s) return s; }
  if (/^Q\d+$/.test(p.wikidata || "")) {
    const j = await fetchJson(`https://www.wikidata.org/w/api.php?action=wbgetentities&ids=${p.wikidata}&props=sitelinks&format=json&origin=*`, null, 9000);
    const sl = j && j.entities && j.entities[p.wikidata] && j.entities[p.wikidata].sitelinks || {};
    const k = sl.enwiki ? "enwiki" : Object.keys(sl).find(x => /^[a-z]{2,3}wiki$/.test(x));
    if (k) { const s = await summary(k.replace(/wiki$/, ""), sl[k].title); if (s) return s; }
  }
  if (p.name) {
    const j = await fetchJson(`https://en.wikipedia.org/w/api.php?action=query&list=geosearch&gscoord=${p.lat}%7C${p.lon}&gsradius=250&gslimit=8&format=json&origin=*`, null, 9000);
    const want = words(p.name), hits = j && j.query && j.query.geosearch || [];
    const best = want.length && hits.find(h => { const have = new Set(words(h.title)); return want.filter(w => have.has(w)).length / want.length >= 0.6; });
    if (best) { const s = await summary("en", best.title); if (s) return s; }
  }
  return { none: true };
}
/* keeps a small copy of the photo inside the saved walk, so it shows with no signal */
async function inlineImage(url) {
  try { const r = await fetch(url); if (!r.ok) return ""; const b = await r.blob(); if (b.size > 120000 || !/^image\//.test(b.type)) return "";
    return await new Promise(res => { const fr = new FileReader(); fr.onload = () => res(String(fr.result)); fr.onerror = () => res(""); fr.readAsDataURL(b); }); } catch (e) { return ""; }
}
/* gathers every sight's story once, when the walk is made */
async function collectStories(sights, onOne) {
  let next = 0, done = 0;
  const one = async () => { for (;;) { const i = next++; if (i >= sights.length) return; const p = sights[i];
    try { const s = await story(p); if (s.img) { s.img = await inlineImage(s.img); } p.story = s; } catch (e) { /* left empty: fetched later on tap */ }
    onOne(++done, sights.length); } };
  await Promise.all([one(), one(), one()]);
}

/* ================= saved walks: kept in the phone's own database ================= */
const DB = {
  open() { return this.p || (this.p = new Promise((res, rej) => { const r = indexedDB.open("ngeng-walks", 1); r.onupgradeneeded = () => { r.result.createObjectStore("meta", { keyPath: "id" }); r.result.createObjectStore("walk", { keyPath: "id" }); }; r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); })); },
  async tx(stores, mode, fn) { const db = await this.open(); return new Promise((res, rej) => { const t = db.transaction(stores, mode); let out; t.oncomplete = () => res(out); t.onerror = t.onabort = () => rej(t.error); fn(t, v => { out = v; }); }); },
  list() { return this.tx(["meta"], "readonly", (t, set) => { const r = t.objectStore("meta").getAll(); r.onsuccess = () => set(r.result.sort((a, b) => b.created - a.created)); }).catch(() => []); },
  get(id) { return this.tx(["walk"], "readonly", (t, set) => { const r = t.objectStore("walk").get(id); r.onsuccess = () => set(r.result || null); }).catch(() => null); },
  put(walk, meta) { return this.tx(["meta", "walk"], "readwrite", t => { t.objectStore("walk").put(walk); if (meta) t.objectStore("meta").put(meta); }); },
  del(id) { return this.tx(["meta", "walk"], "readwrite", t => { t.objectStore("walk").delete(id); t.objectStore("meta").delete(id); }); }
};
function packBytes(w) { let n = 0; const p = w.pack; for (const k of ["streets", "bld", "park", "water", "wline"]) for (const a of Object.values(p[k])) if (a && a.byteLength) n += a.byteLength; if (p.around) for (const k of ["roads", "park", "water", "wline"]) n += p.around[k].xy.byteLength + p.around[k].off.byteLength; try { n += JSON.stringify(w.res).length + JSON.stringify(p.names).length; } catch (e) {} return n; }

/* ================= the saved map: drawn on the phone from the packed streets, in the app's colours ================= */
const PAPER = { land: "#F4EADF", out: "#EFE3D6", parkOut: "#D9DDC2", roadOut: "#FBF5EC", park: "#D3DAB9", water: "#B9CFD6", bld: "#E5D3C1", bldLine: "#D2BBA5", casing: "#C9B19C", road: "#FFFDF9", major: "#FFF6E6", path: "#A98C75", steps: "#8A2E3A", text: "#5E4A3E", halo: "#FFFCF8" };
function paperLayer(L, pack) {
  const CELL = 1 / 131072; /* a zoom-17 tile, about 150 m in Scotland */
  const gx = Math.max(1, Math.ceil(pack.mw / CELL)), gy = Math.max(1, Math.ceil(pack.mh / CELL));
  function index(layer) { /* which features touch which grid cell */
    const n = layer.off.length - 1, cells = new Map(), xy = layer.xy, off = layer.off;
    for (let i = 0; i < n; i++) { let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
      for (let k = off[i]; k < off[i + 1]; k++) { const x = xy[2 * k], y = xy[2 * k + 1]; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
      const a = Math.max(0, Math.floor(x0 / CELL)), b = Math.min(gx - 1, Math.floor(x1 / CELL)), c = Math.max(0, Math.floor(y0 / CELL)), d = Math.min(gy - 1, Math.floor(y1 / CELL));
      for (let y = c; y <= d; y++) for (let x = a; x <= b; x++) { const key = y * gx + x; let l = cells.get(key); if (!l) cells.set(key, l = []); l.push(i); } }
    return { layer, cells, seen: new Int32Array(n), stamp: 0 };
  }
  const IX = { park: index(pack.park), water: index(pack.water), wline: index(pack.wline), bld: index(pack.bld), streets: index(pack.streets) };
  function query(ix, x0, y0, x1, y1) { /* feature numbers inside a box given in map units */
    const out = [], a = Math.max(0, Math.floor(x0 / CELL)), b = Math.min(gx - 1, Math.floor(x1 / CELL)), c = Math.max(0, Math.floor(y0 / CELL)), d = Math.min(gy - 1, Math.floor(y1 / CELL)); const st = ++ix.stamp;
    for (let y = c; y <= d; y++) for (let x = a; x <= b; x++) { const l = ix.cells.get(y * gx + x); if (l) for (const i of l) if (ix.seen[i] !== st) { ix.seen[i] = st; out.push(i); } }
    return out;
  }
  /* the simple surroundings are few, so a plain list of boxes is enough to find what a tile needs */
  const boxed = l => { const n = l.off.length - 1, b = new Float32Array(4 * n); for (let i = 0; i < n; i++) { let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity; for (let k = l.off[i]; k < l.off[i + 1]; k++) { const x = l.xy[2 * k], y = l.xy[2 * k + 1]; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; } b[4 * i] = x0; b[4 * i + 1] = y0; b[4 * i + 2] = x1; b[4 * i + 3] = y1; } return { l, b, n }; };
  const near = (o, x0, y0, x1, y1) => { const out = [], b = o.b; for (let i = 0; i < o.n; i++) if (b[4 * i] <= x1 && b[4 * i + 2] >= x0 && b[4 * i + 1] <= y1 && b[4 * i + 3] >= y0) out.push(i); return out; };
  const AR = pack.around ? { roads: boxed(pack.around.roads), park: boxed(pack.around.park), water: boxed(pack.around.water), wline: boxed(pack.around.wline) } : null;
  /* street names: placed once per zoom, the same for every tile, so labels never clash or jump */
  const labelCache = new Map();
  function labels(z) {
    if (labelCache.has(z)) return labelCache.get(z);
    const S = 256 * Math.pow(2, z), st = pack.streets, n = st.off.length - 1, cand = [];
    for (let i = 0; i < n; i++) { const nm = st.name[i]; if (!nm || st.cls[i] > 2) continue; let len = 0; const a = st.off[i], b = st.off[i + 1];
      for (let k = a + 1; k < b; k++) len += Math.hypot(st.xy[2 * k] - st.xy[2 * k - 2], st.xy[2 * k + 1] - st.xy[2 * k - 1]);
      const text = pack.names[nm], tw = text.length * 6.4 + 8; if (len * S < tw) continue; cand.push({ i, len, tw, text, cls: st.cls[i] }); }
    cand.sort((p, q) => p.cls - q.cls || q.len - p.len);
    const placed = [], grid = new Map(), byName = new Map(), tiles = new Map();
    for (const c of cand) {
      const a = st.off[c.i], b = st.off[c.i + 1]; let run = 0, half = c.len / 2, cx = 0, cy = 0, ang = 0;
      for (let k = a + 1; k < b; k++) { const dx = st.xy[2 * k] - st.xy[2 * k - 2], dy = st.xy[2 * k + 1] - st.xy[2 * k - 1], d = Math.hypot(dx, dy); if (run + d >= half && d > 0) { const f = (half - run) / d; cx = (st.xy[2 * k - 2] + dx * f) * S; cy = (st.xy[2 * k - 1] + dy * f) * S; ang = Math.atan2(dy, dx); break; } run += d; }
      if (ang > Math.PI / 2) ang -= Math.PI; else if (ang < -Math.PI / 2) ang += Math.PI;
      const r = c.tw / 2, hw = Math.abs(Math.cos(ang)) * r + 8, hh = Math.abs(Math.sin(ang)) * r + 8;
      const same = byName.get(c.text); if (same && same.some(p => Math.hypot(p.x - cx, p.y - cy) < 380)) continue;
      const k0 = Math.floor((cx - hw) / 96), k1 = Math.floor((cx + hw) / 96), l0 = Math.floor((cy - hh) / 96), l1 = Math.floor((cy + hh) / 96); let clash = false;
      for (let y = l0; y <= l1 && !clash; y++) for (let x = k0; x <= k1 && !clash; x++) { const g = grid.get(x + ":" + y); if (g) for (const p of g) if (Math.abs(p.x - cx) < p.hw + hw && Math.abs(p.y - cy) < p.hh + hh) { clash = true; break; } }
      if (clash) continue;
      const lab = { x: cx, y: cy, hw, hh, ang, text: c.text, big: c.cls === 0 }; placed.push(lab);
      for (let y = l0; y <= l1; y++) for (let x = k0; x <= k1; x++) { const key = x + ":" + y; let g = grid.get(key); if (!g) grid.set(key, g = []); g.push(lab); }
      if (same) same.push(lab); else byName.set(c.text, [lab]);
    }
    /* file each label under every 256 px tile it touches (map-pixel space, measured from the pack's corner) */
    for (const lab of placed) for (let y = Math.floor((lab.y - lab.hh) / 256); y <= Math.floor((lab.y + lab.hh) / 256); y++) for (let x = Math.floor((lab.x - lab.hw) / 256); x <= Math.floor((lab.x + lab.hw) / 256); x++) { const key = x + ":" + y; let t = tiles.get(key); if (!t) tiles.set(key, t = []); t.push(lab); }
    labelCache.set(z, tiles); if (labelCache.size > 4) labelCache.delete(labelCache.keys().next().value);
    return tiles;
  }
  function draw(ctx, co, size, dpr) {
    const z = co.z, S = 256 * Math.pow(2, z), bx = pack.ox * S - co.x * size, by = pack.oy * S - co.y * size; /* where the pack's corner sits, in this tile's pixels */
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = PAPER.out; ctx.fillRect(0, 0, size, size);
    const x0 = (-bx - 24) / S, y0 = (-by - 24) / S, x1 = (size - bx + 24) / S, y1 = (size - by + 24) / S;
    ctx.lineJoin = ctx.lineCap = "round";
    const whole = x0 >= 0 && y0 >= 0 && x1 <= pack.mw && y1 <= pack.mh; /* tile lies wholly inside the detailed map */
    if (AR && !whole) {
      const f0 = Math.pow(2, z - 16), tr = (o, ids, close) => { const xy = o.l.xy, off = o.l.off; ctx.beginPath(); for (const i of ids) { const a = off[i], b = off[i + 1]; ctx.moveTo(bx + xy[2 * a] * S, by + xy[2 * a + 1] * S); for (let k = a + 1; k < b; k++) ctx.lineTo(bx + xy[2 * k] * S, by + xy[2 * k + 1] * S); if (close) ctx.closePath(); } };
      let ids = near(AR.park, x0, y0, x1, y1); if (ids.length) { tr(AR.park, ids, true); ctx.fillStyle = PAPER.parkOut; ctx.fill(); }
      ids = near(AR.water, x0, y0, x1, y1); if (ids.length) { tr(AR.water, ids, true); ctx.fillStyle = PAPER.water; ctx.fill(); }
      ids = near(AR.wline, x0, y0, x1, y1); if (ids.length) { tr(AR.wline, ids, false); ctx.strokeStyle = PAPER.water; ctx.lineWidth = Math.max(1.5, Math.min(26, 5 * f0)); ctx.stroke(); }
      ids = near(AR.roads, x0, y0, x1, y1); if (ids.length) { const w = Math.max(1.8, Math.min(22, 6.5 * f0)); tr(AR.roads, ids, false); ctx.strokeStyle = PAPER.casing; ctx.lineWidth = w + 1.4; ctx.stroke(); ctx.strokeStyle = PAPER.roadOut; ctx.lineWidth = w; ctx.stroke(); }
    }
    if (x1 < 0 || y1 < 0 || x0 > pack.mw || y0 > pack.mh) return;
    ctx.fillStyle = PAPER.land; ctx.fillRect(Math.max(0, bx), Math.max(0, by), Math.min(size, bx + pack.mw * S) - Math.max(0, bx), Math.min(size, by + pack.mh * S) - Math.max(0, by));
    const trace = (layer, ids, close) => { const xy = layer.xy, off = layer.off; ctx.beginPath(); for (const i of ids) { const a = off[i], b = off[i + 1]; ctx.moveTo(bx + xy[2 * a] * S, by + xy[2 * a + 1] * S); for (let k = a + 1; k < b; k++) ctx.lineTo(bx + xy[2 * k] * S, by + xy[2 * k + 1] * S); if (close) ctx.closePath(); } };
    const f = Math.pow(2, z - 16), cl = (v, a, b) => Math.max(a, Math.min(b, v));
    let ids = query(IX.park, x0, y0, x1, y1); if (ids.length) { trace(pack.park, ids, true); ctx.fillStyle = PAPER.park; ctx.fill(); }
    ids = query(IX.water, x0, y0, x1, y1); if (ids.length) { trace(pack.water, ids, true); ctx.fillStyle = PAPER.water; ctx.fill(); }
    ids = query(IX.wline, x0, y0, x1, y1); if (ids.length) { trace(pack.wline, ids, false); ctx.strokeStyle = PAPER.water; ctx.lineWidth = cl(5 * f, 1.5, 26); ctx.stroke(); }
    if (z >= 15) { ids = query(IX.bld, x0, y0, x1, y1); if (ids.length) { trace(pack.bld, ids, true); ctx.fillStyle = PAPER.bld; ctx.fill(); if (z >= 17) { ctx.strokeStyle = PAPER.bldLine; ctx.lineWidth = 1; ctx.stroke(); } } }
    ids = query(IX.streets, x0, y0, x1, y1);
    if (ids.length) {
      const by5 = [[], [], [], [], []], cls = pack.streets.cls; for (const i of ids) by5[cls[i]].push(i);
      const W = [cl(7.5 * f, 2.2, 26), cl(4.8 * f, 1.3, 18), cl(4.2 * f, 1.2, 16)];
      if (z >= 14) for (const c of [2, 1, 0]) if (by5[c].length) { trace(pack.streets, by5[c], false); ctx.strokeStyle = PAPER.casing; ctx.lineWidth = W[c] + (z >= 16 ? 2.4 : 1.4); ctx.stroke(); }
      for (const c of [2, 1, 0]) if (by5[c].length) { trace(pack.streets, by5[c], false); ctx.strokeStyle = c === 0 ? PAPER.major : PAPER.road; ctx.lineWidth = W[c]; ctx.stroke(); }
      if (z >= 15) {
        ctx.lineCap = "butt";
        if (by5[3].length) { trace(pack.streets, by5[3], false); ctx.strokeStyle = PAPER.path; ctx.lineWidth = cl(1.3 * f, 1, 3); ctx.setLineDash([cl(5 * f, 3, 10), cl(3.5 * f, 2, 7)]); ctx.stroke(); }
        if (by5[4].length) { trace(pack.streets, by5[4], false); ctx.strokeStyle = PAPER.steps; ctx.lineWidth = cl(3 * f, 1.5, 7); ctx.setLineDash([1.5, 2]); ctx.stroke(); }
        ctx.setLineDash([]); ctx.lineCap = "round";
      }
    }
    if (z >= 16) {
      /* labels live in map-pixel space measured from the pack corner; this tile covers [-bx, -bx+size) there */
      const tiles = labels(z), seen = new Set();
      ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.lineWidth = 3; ctx.strokeStyle = PAPER.halo; ctx.fillStyle = PAPER.text;
      for (let ty = Math.floor(-by / 256); ty <= Math.floor((-by + size) / 256); ty++) for (let tx = Math.floor(-bx / 256); tx <= Math.floor((-bx + size) / 256); tx++) {
        const list = tiles.get(tx + ":" + ty); if (!list) continue;
        for (const lab of list) { if (seen.has(lab)) continue; seen.add(lab); ctx.save(); ctx.translate(bx + lab.x, by + lab.y); ctx.rotate(lab.ang); ctx.font = (lab.big ? "700 12px" : "600 11px") + " Figtree,system-ui,sans-serif"; ctx.strokeText(lab.text, 0, 0); ctx.fillText(lab.text, 0, 0); ctx.restore(); }
      }
    }
  }
  const Layer = L.GridLayer.extend({ createTile(co) { const c = document.createElement("canvas"), s = this.getTileSize().x, dpr = Math.min(2, root.devicePixelRatio || 1); c.width = c.height = s * dpr; draw(c.getContext("2d"), co, s, dpr); return c; } });
  return new Layer({ minZoom: 11, maxZoom: 19, keepBuffer: 2, attribution: 'Map data © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>' });
}

/* ================= interface =================
   Three screens. Home: the list of saved walks (no map, nothing to load). Planner: the live map and the form, online.
   Viewer: a saved walk on its own drawn map, with a card in three sizes: small for walking, half for the list, full for reading. */
const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const km = m => m < 950 ? Math.max(10, Math.round(m / 10) * 10) + " m" : (m / 1000).toFixed(1) + " km";
const mins = m => { const t = Math.max(1, Math.round(m / WALK_MPM)); return t < 60 ? t + " min" : Math.floor(t / 60) + " h" + (t % 60 ? " " + t % 60 + " min" : ""); };
const short = s => String(s || "").split(", ")[0];
const store = { get(k, d) { try { const v = JSON.parse(localStorage.getItem("ngeng2-" + k)); return v == null ? d : v; } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem("ngeng2-" + k, JSON.stringify(v)); } catch (e) {} } };
const LEVELS = [{ r: 1, n: "Shortest", c: "#4F7A94" }, { r: 1.25, n: "Small detour", c: "#566B34" }, { r: 1.5, n: "Mid detour", c: "#8A2E3A" }, { r: 2, n: "Long route", c: "#B5761F" }];
const CATS = { vista: { g: "linear-gradient(135deg,#2F3D22,#4E5E33)", n: "View" }, historic: { g: "linear-gradient(135deg,#5A1822,#8A2E3A)", n: "History" }, arch: { g: "linear-gradient(135deg,#2E4756,#6C8FA3)", n: "Architecture" }, sight: { g: "linear-gradient(135deg,#4E3628,#8E6B57)", n: "Landmark" }, shop: { g: "linear-gradient(135deg,#7A4E17,#B5761F)", n: "Shopping" } };
/* the same little pictures the Trips pages use for each way of travelling */
const SPOT = { stay: "⌂", train: "🚆", bus: "🚌", coach: "🚌", plane: "✈️", flight: "✈️", ferry: "⛴️", tram: "🚊", car: "🚗" };
const spotIcon = k => `<span class="wk-ico" aria-hidden="true">${SPOT[k] || "📍"}</span>`;
const SCRIPT = typeof document !== "undefined" && document.currentScript ? document.currentScript.src : "walks.js";
/* a tiny drawing of the route for the list of saved walks */
function thumb(coords) {
  let s = 90, n = -90, w = 180, e = -180; for (const c of coords) { if (c[0] < s) s = c[0]; if (c[0] > n) n = c[0]; if (c[1] < w) w = c[1]; if (c[1] > e) e = c[1]; }
  const k = Math.cos((s + n) / 2 * RAD), gw = Math.max(1e-6, (e - w) * k), gh = Math.max(1e-6, n - s), sc = Math.min(52 / gw, 52 / gh), step = Math.max(1, Math.floor(coords.length / 50)), pts = [];
  for (let i = 0; i < coords.length; i += step) pts.push(((coords[i][1] - w) * k * sc + (64 - gw * sc) / 2).toFixed(1) + "," + ((n - coords[i][0]) * sc + (64 - gh * sc) / 2).toFixed(1));
  const l = coords[coords.length - 1]; pts.push(((l[1] - w) * k * sc + (64 - gw * sc) / 2).toFixed(1) + "," + ((n - l[0]) * sc + (64 - gh * sc) / 2).toFixed(1));
  return pts.join(" ");
}

/* ---- automatic names and folders. Plain rules on the phone: the places at each end, the note, and the hour it was made. ---- */
const cap = t => t ? t.charAt(0).toUpperCase() + t.slice(1) : t;
const vague = l => !l || /^(my location|dropped pin)$/i.test(l) || /^-?\d+\.\d+, -?\d+\.\d+$/.test(l);
/* ---- the trip's own checkpoints: where we sleep, and where each leg of the journey starts and ends.
   They are read from what the Trips pages already hold, so a new trip brings its own. Nothing here knows which country it is. ---- */
const PLACEY = /\b(station|terminal|airport|interchange|stop|square|street|st|road|rd|quay|pier|port|harbour|central|park)\b/i;
/* a name boiled down for comparing: "N St David St bus stop" and "North St David St" are the same place */
const placeKey = (name, city) => { const drop = new Set(String(city || "").toLowerCase().split(/\s+/));
  return String(name || "").toLowerCase().replace(/[^a-z0-9 ]/g, " ").split(/\s+/).map(t => ({ n: "north", s: "south", e: "east", w: "west", street: "st", saint: "st", road: "rd", avenue: "ave", square: "sq" })[t] || t).filter(t => t && !/^(the|station|bus|coach|train|railway|rail|stop|terminal)$/.test(t) && !drop.has(t)).join(" "); };
/* the place inside a timetable line: "Megabus 900C, Buchanan Bus Station, stance 49" is Buchanan Bus Station */
function stopName(text, city, last) {
  let t = String(text || "").replace(/\([^)]*\)/g, " ");
  if (t.includes("→")) { const a = t.split("→"); t = last ? a[a.length - 1] : a[0]; }
  const f = t.toLowerCase().lastIndexOf(" from "); if (f >= 0) t = t.slice(f + 6);
  t = t.replace(/^\s*(arrive|arrival|depart|departure|leave|board|change)(\s+(at|from|in))?\s+/i, "");
  const parts = t.split(",").map(x => x.replace(/\s+/g, " ").trim()).filter(Boolean);
  const keep = parts.filter(x => x.toLowerCase() !== String(city || "").toLowerCase() && !/^(stance|stand|platform|gate|bay|stop|coach|seat|door)\b/i.test(x) && !(/\d/.test(x) && !PLACEY.test(x)));
  return keep.find(x => PLACEY.test(x)) || keep[0] || parts[0] || "";
}
/* T: { legs: [{ kind, title: "A → B", t0, steps: [[time, text]] }], stays: { key: {} }, marks: { key: [[name, lat, lon]] }, boxes: { key: { n, s, w, e } }, tix: { key: { addr, map } } }
   Gives, for each city we sleep in (the one we are in now first): our stay, then the stations and stops our own journeys use there. */
function tripPlaces(T, now) {
  T = T || {}; const stays = T.stays || {}, out = [], t = now || Date.now();
  const legs = (T.legs || []).slice().sort((a, b) => (Date.parse(a.t0) || 0) - (Date.parse(b.t0) || 0)), ends = l => String(l.title || "").split("→").map(x => x.trim());
  const names = []; for (const l of legs) for (const c of ends(l)) if (c && !names.includes(c)) names.push(c);
  const cityOf = {}; for (const k of Object.keys(stays)) cityOf[k] = (T.names && T.names[k]) || names.find(c => c.toLowerCase().startsWith(k.toLowerCase())) || cap(k);
  const keyOf = c => Object.keys(cityOf).find(k => cityOf[k].toLowerCase() === String(c || "").toLowerCase());
  /* where we are now: the last leg that has left decides */
  let here = null, first = null; for (const l of legs) { const k = keyOf(ends(l)[1]); if (!k) continue; if (!first) first = k; if ((Date.parse(l.t0) || 0) <= t) here = k; }
  here = here || first; const order = Object.keys(stays).sort((a, b) => (b === here) - (a === here));
  for (const k of order) {
    const city = cityOf[k], box = T.boxes && T.boxes[k], marks = (T.marks && T.marks[k]) || [], ll = stays[k] && stays[k].ll;
    const near = box ? [(box.n + box.s) / 2, (box.w + box.e) / 2] : marks[0] ? [marks[0][1], marks[0][2]] : ll ? [ll[0], ll[1]] : null;
    const P = T.tix && T.tix[k];
    if (P) { const u = String(P.map || ""), m = u.match(/!3d(-?\d+\.\d+)!4d(-?\d+\.\d+)/) || u.match(/@(-?\d{1,2}\.\d{3,}),(-?\d{1,3}\.\d{3,})/) || u.match(/[?&](?:q|query|ll|destination)=(-?\d{1,2}\.\d{3,})(?:,|%2C)(-?\d{1,3}\.\d{3,})/);
      out.push({ key: k, city, kind: "stay", name: "our Airbnb", addr: String(P.addr || ""), lat: m ? +m[1] : null, lon: m ? +m[2] : null, near }); }
    const seen = new Set();
    for (const l of legs) { const e = ends(l), st = l.steps || [];
      for (const [side, step] of [[0, st[0]], [1, st[st.length - 1]]]) { if (!step || keyOf(e[side]) !== k) continue;
        const name = stopName(step[1], city, side === 1), pk = placeKey(name, city); if (!name || !pk || seen.has(pk)) continue; seen.add(pk);
        const m = marks.find(x => placeKey(x[0], city) === pk);
        out.push({ key: k + "-" + (l.kind || "stop") + "-" + pk.replace(/ /g, "-"), city, kind: l.kind || "stop", name, q: name + ", " + city, lat: m ? m[1] : null, lon: m ? m[2] : null, near }); } }
  }
  return out;
}
function endName(p, label, guess, places) {
  const lab = String(label || "").toLowerCase();
  /* anything by our own door is "our Airbnb"; a station lends its name only to a pin or to where the phone is, never to a place searched by name */
  for (const q of places || []) if (q.lat != null && p.lat != null && hav(p.lat, p.lon, q.lat, q.lon) < 90 && (!q.kind || q.kind === "stay" || vague(label))) return q.name;
  if (lab === "our airbnb") return "our Airbnb";
  if (!vague(label)) return short(label);
  return guess || "";
}
function autoName(w, places) {
  const e = (w.res && w.res.ends) || {}, a = endName(w.from || {}, w.fromLabel, e.from, places), b = endName(w.to || {}, w.toLabel, e.to, places);
  return a && b ? cap(a) + " to " + b : b ? "Walk to " + b : a ? "Walk from " + a : "A walk";
}
/* the city a walk is in: its folder of folders on the home list */
const OTHER = "Other places";
const tidyCity = t => cap(String(t || "").replace(/\s+/g, " ").trim().replace(/^city of /i, "").slice(0, 40));
const cityKey = c => String(c || "").toLowerCase();
/* a city we already know, spotted in a walk's place names ("…, Merchant City, Glasgow") */
function guessCity(e, known) {
  for (const lab of [e.toLabel, e.fromLabel]) { const parts = String(lab || "").split(","); for (let i = parts.length - 1; i >= 0; i--) { const c = known.get(parts[i].trim().toLowerCase()); if (c) return c; } }
  return "";
}
const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const PUB = /^(pub|bar|biergarten|nightclub)$/;
const tidyNote = t => cap(String(t || "").replace(/\s+/g, " ").trim().slice(0, 40));
const folderKey = t => String(t || "").toLowerCase().replace(/[^a-z0-9 ]/g, " ").split(/\s+/).filter(x => x && !/^(the|a|an|our|walk|walks|stroll|trip|route)$/.test(x)).join(" ");
/* a note decides the folder; otherwise a pub start in the evening does; otherwise the day and time of day */
function autoFolder(w, existing) {
  const d = new Date(w.created || Date.now()), h = d.getHours();
  let f = "";
  if (w.note) f = tidyNote(w.note);
  else if (w.from && PUB.test(w.from.kind || "") && (h >= 16 || h < 5) && !vague(w.fromLabel)) f = "After " + short(w.fromLabel);
  else { const day = DAYS[new Date(d.getTime() - 5 * 3600000).getDay()], part = h < 5 || h >= 21 ? "night" : h < 12 ? "morning" : h < 17 ? "afternoon" : "evening"; f = day + " " + part + " walk"; }
  const k = folderKey(f); for (const x of existing || []) if (x && folderKey(x) === k) return x;
  return f;
}
/* what goes to the group: the route and its sights, but not the map, stories or photos, which each phone fetches for itself */
function shareBody(w) {
  const r = w.res, sights = r.scenic.sights.map(p => { const q = Object.assign({}, p); delete q.story; return q; });
  const make = (thin, facts) => ({ v: 1, from: w.from, to: w.to, fromLabel: w.fromLabel, toLabel: w.toLabel, ratio: w.ratio, bb: w.pack.bb, res: { ratio: r.ratio, same: r.same, ends: r.ends,
    direct: { len: r.direct.len, sights: r.direct.sights, coords: r.same ? [] : r.direct.coords.filter((c, i, a) => i % thin === 0 || i === a.length - 1) },
    scenic: { len: r.scenic.len, coords: r.scenic.coords, sights: facts ? sights : sights.map(p => Object.assign({}, p, { facts: {} })) } } });
  for (const [thin, facts] of [[1, true], [3, true], [4, false]]) { const b = make(thin, facts); if (JSON.stringify(b).length < 38000) return b; }
  return null;
}
function cleanBody(b) {
  const num = x => typeof x === "number" && isFinite(x), str = (x, n) => (typeof x === "string" ? x.slice(0, n) : "");
  const pt = c => Array.isArray(c) && num(c[0]) && num(c[1]) && Math.abs(c[0]) <= 85 && Math.abs(c[1]) <= 180;
  if (!b || typeof b !== "object" || !b.res || !b.res.scenic || !b.bb) return null;
  const bb = { s: b.bb.s, n: b.bb.n, w: b.bb.w, e: b.bb.e };
  if (![bb.s, bb.n, bb.w, bb.e].every(num) || !(bb.n > bb.s && bb.e > bb.w) || bb.n - bb.s > 0.2 || bb.e - bb.w > 0.4) return null;
  const line = l => (Array.isArray(l) ? l : []).filter(pt).slice(0, 6000).map(c => [c[0], c[1]]);
  const sc = line(b.res.scenic.coords); if (sc.length < 2) return null;
  const sights = (Array.isArray(b.res.scenic.sights) ? b.res.scenic.sights : []).filter(p => p && num(p.lat) && num(p.lon)).slice(0, 40).map(p => {
    const f = {}, pf = p.facts && typeof p.facts === "object" ? p.facts : {};
    for (const k of ["built", "architect", "artist", "listed", "faith", "description", "inscription"]) if (typeof pf[k] === "string") f[k] = pf[k].slice(0, 500);
    if (num(pf.ele)) f.ele = pf.ele;
    return { id: str(String(p.id == null ? "" : p.id), 40), lat: p.lat, lon: p.lon, cat: CATS[p.cat] ? p.cat : "sight", kind: str(p.kind, 60) || "Sight", name: str(p.name, 120), wikipedia: str(p.wikipedia, 200), wikidata: /^Q\d+$/.test(p.wikidata || "") ? p.wikidata : "", facts: f, at: num(p.at) ? p.at : 0, stop: p.stop ? 1 : 0, w: num(p.w) ? p.w : 0 };
  });
  const end = (p, c) => (p && num(p.lat) && num(p.lon) ? { lat: p.lat, lon: p.lon, kind: str(p.kind, 30) } : { lat: c[0], lon: c[1], kind: "" });
  const d = b.res.direct || {}, dc = line(d.coords), len = num(b.res.scenic.len) && b.res.scenic.len > 0 ? b.res.scenic.len : 0, ends = b.res.ends || {};
  return { from: end(b.from, sc[0]), to: end(b.to, sc[sc.length - 1]), fromLabel: str(b.fromLabel, 160), toLabel: str(b.toLabel, 160), ratio: num(b.ratio) ? b.ratio : 1.5, bb,
    res: { ratio: num(b.res.ratio) ? b.res.ratio : 1.5, same: !!b.res.same || dc.length < 2, ends: { from: str(ends.from, 80), to: str(ends.to, 80) },
      direct: { len: num(d.len) ? d.len : len, sights: num(d.sights) ? d.sights : 0, coords: dc }, scenic: { len, coords: sc, sights } } };
}
const indexOf = e => ({ name: e.name || "", folder: e.folder || "", city: e.city || "", note: e.note || "", by: e.by || "", created: e.created, len: Math.round(e.len), n: e.n, ratio: e.ratio, thumb: e.thumb || "", fromLabel: e.fromLabel, toLabel: e.toLabel });

let worker = null, jobSeq = 0; const pending = new Map();
function runJob(m, onStep) {
  return new Promise((res, rej) => {
    m.id = ++jobSeq;
    const handle = msg => { if (msg.type === "step") { onStep(msg); return; } pending.delete(m.id); if (msg.type === "done") res(msg.res); else rej(msg); };
    if (worker === null) {
      try { worker = new Worker(SCRIPT); worker.onmessage = e => { const h = pending.get(e.data.id); if (h) h(e.data); };
        worker.onerror = () => { worker = false; [...pending.values()].forEach(h => h({ type: "error", code: "worker" })); }; } catch (e) { worker = false; }
    }
    if (worker) { pending.set(m.id, handle); worker.postMessage(m); } else job(m, handle);
  });
}

let HOST = {};
const UI = { host: null, map: null, el: null, mode: "", from: null, to: null, ratio: 1.5, pick: null, walk: null, metas: [], busy: false, watch: null, following: false, locked: false, me: null, toast: t => {} };

function mount(el, host) {
  UI.el = el; HOST = UI.host = host || {}; if (HOST.toast) UI.toast = HOST.toast;
  const saved = store.get("walk", {});
  if (RATIOS.includes(saved.ratio)) UI.ratio = saved.ratio; /* the kind of walk picked last time is offered first */
  UI.from = saved.from || null; UI.to = saved.to || null;
  try { localStorage.removeItem("ngeng2-walk-last"); } catch (e) {}
  el.innerHTML = `
<div class="wk" id="wk" data-mode="home" data-sheet="hidden">
 <div id="wkMap" role="application" aria-label="Map"></div>
 <div class="wk-fade t" aria-hidden="true"></div>
 <div class="wk-bar" id="wkBar" hidden><button type="button" class="wk-bb" id="wkBarHome" aria-label="All saved walks">‹ Walks</button><div class="wk-title" id="wkTitle"></div><button type="button" class="wk-bb new" id="wkBarNew">＋ New</button></div>
 <div class="wk-top" id="wkTop" hidden>
  <form class="wk-form" id="wkForm" autocomplete="off">
   <div class="wk-formhead"><button type="button" class="wk-bb" id="wkPlanHome" aria-label="Back to saved walks">‹ Walks</button><b>Make a new walk</b></div>
   <div class="wk-ends">
    <div class="wk-rail" aria-hidden="true"><i class="a"></i><span></span><i class="b"></i></div>
    <div class="wk-fields">
     <div class="wk-field"><label class="wk-sr" for="wkFrom">From</label><input type="text" id="wkFrom" placeholder="From: search, or tap ◎ for here" enterkeyhint="search"><button type="button" class="wk-ib" id="wkLoc" title="Use my location" aria-label="Use my location">◎</button><div class="wk-sug" id="wkFromSug" hidden></div></div>
     <div class="wk-field"><label class="wk-sr" for="wkTo">To</label><input type="text" id="wkTo" placeholder="Where are we going?" enterkeyhint="search"><button type="button" class="wk-ib" id="wkSwap" title="Swap start and end" aria-label="Swap start and end">⇅</button><div class="wk-sug" id="wkToSug" hidden></div></div>
    </div>
   </div>
   <div class="wk-spots" id="wkStays" hidden></div>
   <p class="wk-mix">Four walks are planned at once, from the shortest to a long detour, each mixing views, history, architecture, landmarks and shopping.</p>
   <div class="wk-field"><label class="wk-sr" for="wkNote">What kind of walk is this?</label><input type="text" id="wkNote" maxlength="40" placeholder="What kind of walk? (optional)" enterkeyhint="done" list="wkFolders"><datalist id="wkFolders"></datalist><datalist id="wkCities"></datalist></div>
   <button class="wk-go" id="wkGo">Find four routes</button>
  </form>
  <div class="wk-prog" id="wkProg" hidden><div class="wk-track" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-label="Making your walk"><i id="wkFill"></i></div><ol id="wkSteps"></ol></div>
  <p class="wk-status" id="wkStatus" role="status"></p>
 </div>
 <div class="wk-bar" id="wkPickBar" hidden><button type="button" class="wk-bb" id="wkPickBack" aria-label="Back to change the start or the end">‹ Change</button><div class="wk-title" id="wkPickTitle"></div></div>
 <section class="wk-pick" id="wkPick" aria-label="Choose your walk" hidden>
  <div class="wk-opts" id="wkOpts" role="radiogroup" aria-label="Four ways to walk it"></div>
  <div class="wk-pinfo" id="wkPickInfo"></div>
  <button type="button" class="wk-go" id="wkPickSave">Save this walk</button>
 </section>
 <div class="wk-call" id="wkCall" hidden></div>
 <section class="wk-sheet" id="wkSheet" data-state="hidden" aria-label="Your walk">
  <button type="button" class="wk-strip" id="wkStrip" aria-label="Make this card bigger or smaller"><i class="wk-grip" aria-hidden="true"></i><span class="wk-s1" id="wkS1"></span><span class="wk-s2" id="wkS2"></span><span class="wk-size" id="wkSize" aria-hidden="true"></span></button>
  <div class="wk-body" id="wkBody"></div>
 </section>
 <button type="button" class="wk-fab" id="wkMe" title="Show where I am" aria-label="Show where I am">◎</button>
 <div class="wk-home" id="wkHome"><div class="wk-home-in">
  <h2>Walks</h2>
  <p class="wk-lede">Walks that bend towards views, history, fine buildings, landmarks and good shops. Make one while you have signal. It's then kept on this phone with its own map and stories, and opens at once anywhere. Share the good ones with the group from the ⋯ menu.</p>
  <button type="button" class="wk-go" id="wkHomeNew">＋ Make a new walk</button>
  <div id="wkHomeList"></div>
  <p class="wk-foot">Map data © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> contributors. Place search by Photon, stories from Wikipedia. No Google, no API key.</p>
 </div></div>
 <dialog class="wk-dlg" id="wkDlg"></dialog>
</div>`;
  const $ = s => el.querySelector(s);
  const L = root.L, phone = () => root.matchMedia("(max-width:860px)").matches;
  let c0 = UI.from || UI.to; if (!c0) { try { const p = (HOST.places ? HOST.places() : []).find(x => x.near); if (p) c0 = { lat: p.near[0], lon: p.near[1] }; } catch (e) {} }
  c0 = c0 || { lat: 55.9521, lon: -3.1915 };
  UI.map = L.map($("#wkMap"), { zoomControl: false, preferCanvas: true, markerZoomAnimation: false, maxBoundsViscosity: 0.85 }).setView([c0.lat, c0.lon], 14);
  L.control.zoom({ position: "bottomright" }).addTo(UI.map);
  UI.map.attributionControl.setPrefix(false);
  const liveTiles = L.tileLayer(TILES, { maxZoom: 19, attribution: '© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>' });
  let paper = null, marks = [], cum = null, showing = -1;
  UI.layers = L.layerGroup().addTo(UI.map); UI.spots = L.layerGroup().addTo(UI.map); UI.pins = L.layerGroup().addTo(UI.map);

  /* ---- sizing. The map must always know its true size, or it only draws part of itself.
     It is re-measured whenever its box changes for any reason (rotation, address bar, the page-slide animation ending). ---- */
  function place() {
    const top = document.querySelector("header.top"), nav = document.querySelector("nav.tabs"), wk = $("#wk");
    const th = top ? Math.max(0, Math.round(top.getBoundingClientRect().height)) : 0;
    const nb = nav && getComputedStyle(nav).position === "fixed" ? Math.round(nav.getBoundingClientRect().height) : 0;
    wk.style.top = (nb ? 0 : th) + "px"; wk.style.bottom = nb + "px";
    UI.map.invalidateSize({ animate: false });
  }
  UI.place = place; root.addEventListener("resize", () => { if (!el.closest("[hidden]")) place(); });
  if (root.ResizeObserver) { let lw = 0, lh = 0; new ResizeObserver(() => { const m = $("#wkMap"), w = m.clientWidth, h = m.clientHeight; if (w && h && (w !== lw || h !== lh)) { lw = w; lh = h; UI.map.invalidateSize({ animate: false }); if (UI.needFit && UI.fit && UI.mode === "view") { UI.needFit = false; UI.fit(); } } }).observe($("#wkMap")); }
  /* room the cards take, so a route is fitted into the part of the map you can actually see */
  const pad = () => { const H = $("#wk").clientHeight; return phone() ? { paddingTopLeft: [26, (UI.mode === "plan" ? $("#wkTop").offsetHeight : 62) + 26], paddingBottomRight: [26, UI.mode === "view" ? 110 : UI.mode === "pick" ? $("#wkPick").offsetHeight + 22 : 40] } : { paddingTopLeft: [460, 40], paddingBottomRight: [60, 40] }; };

  /* ---- the four screens: home, plan, pick, view ---- */
  function setMode(mode) {
    UI.mode = mode; $("#wk").dataset.mode = mode;
    $("#wkHome").hidden = mode !== "home"; $("#wkTop").hidden = mode !== "plan"; $("#wkBar").hidden = mode !== "view"; $("#wkPickBar").hidden = $("#wkPick").hidden = mode !== "pick";
    if (mode !== "view") { if (paper) { UI.map.removeLayer(paper); paper = null; } UI.layers.clearLayers(); marks = []; cum = null; UI.walk = null; store.set("walk-open", null); call(-1); sheet("hidden"); UI.map.setMaxBounds(null); UI.map.setMinZoom(3); follow(false); }
    if (mode !== "plan") UI.spots.clearLayers();
    if (mode === "plan") { if (!UI.map.hasLayer(liveTiles)) liveTiles.addTo(UI.map); drawPins(); status(""); stayChips(); findSpots(); if (UI.from || UI.to) setTimeout(() => { const a = UI.from || UI.to, b = UI.to || UI.from; UI.map.fitBounds([[a.lat, a.lon], [b.lat, b.lon]], Object.assign({ maxZoom: 15, animate: false }, pad())); }, 0); }
    else if (mode === "pick") { if (!UI.map.hasLayer(liveTiles)) liveTiles.addTo(UI.map); }
    else if (UI.map.hasLayer(liveTiles)) UI.map.removeLayer(liveTiles);
    if (mode === "home") home();
    UI.map.invalidateSize({ animate: false });
  }

  /* ---- home: walks on this phone and walks the group shared, sorted into folders ---- */
  const group = () => (HOST.group && HOST.group.ready() ? HOST.group : null);
  const who = id => (id && HOST.who ? HOST.who(id) : "");
  const myId = () => (HOST.me ? HOST.me() : "") || "";
  /* our trip's places: the stays (known only once the group passcode has unlocked them) and the stations our journeys use.
     Where the trip pages hold no spot on the map for one, it is looked up once and remembered on this phone:
     a station by itself when the planner opens, our own address only when its button is tapped. */
  const places = () => { let l = []; try { l = UI.host.places ? UI.host.places() : []; } catch (e) {} return l.map(p => { const c = p.lat != null ? null : store.get("stay-" + p.key, null); return Object.assign({}, p, c ? { lat: c.lat, lon: c.lon } : null); }); };
  let lastField = null;
  function stayChips() {
    const l = places().filter(p => p.lat != null || p.addr || p.q), rows = new Map();
    for (const p of l) { const c = p.city || ""; if (!rows.has(c)) rows.set(c, []); rows.get(c).push(p); }
    $("#wkStays").hidden = !l.length;
    $("#wkStays").innerHTML = [...rows].map(([c, ps]) => `<div class="wk-chips" role="group" aria-label="${esc(c ? "Our places in " + c : "Our places")}">${c ? `<span class="wk-cap">${esc(c)}</span>` : ""}${ps.map(p => `<button type="button" class="wk-chip" data-stay="${esc(p.key)}">${spotIcon(p.kind || "stay")}${esc(cap(p.name))}</button>`).join("")}</div>`).join("");
    UI.spots.clearLayers(); if (UI.mode !== "plan") return;
    for (const p of l) if (p.lat != null) L.marker([p.lat, p.lon], { icon: L.divIcon({ className: "", html: `<span class="wk-spot">${spotIcon(p.kind || "stay")}</span>`, iconSize: [30, 30], iconAnchor: [15, 15] }), title: cap(p.name), keyboard: false }).addTo(UI.spots).on("click", () => useStay(p.key));
  }
  /* find a place by its name or address, near its city, and remember it. A match far from the city is not our place. */
  async function locate1(p) {
    const near = p.near ? { lat: p.near[0], lng: p.near[1] } : null, fits = r => !p.near || hav(r.lat, r.lon, p.near[0], p.near[1]) < 40000;
    for (const q of [p.addr || p.q, p.addr ? "" : p.name]) { if (!q) continue; const l = await searchPlaces(q, near).catch(() => []), r = l.find(fits); if (r) { store.set("stay-" + p.key, { lat: r.lat, lon: r.lon }); return r; } }
    return null;
  }
  const sought = new Set();
  async function findSpots() {
    if (UI.spotting || navigator.onLine === false) return; UI.spotting = true; let found = false;
    try { for (const p of places()) if (p.lat == null && p.kind && p.kind !== "stay" && p.q && !sought.has(p.key)) { sought.add(p.key); if (await locate1(p)) found = true; } } catch (e) {} finally { UI.spotting = false; }
    if (found && UI.mode === "plan") stayChips();
  }
  async function useStay(key) {
    const p = places().find(x => x.key === key); if (!p) return; let c = p.lat != null ? p : null;
    if (!c && (p.addr || p.q)) { status("Finding it on the map…"); c = await locate1(p); status(""); }
    if (!c) { UI.toast("Couldn't place it on the map. Search it by name instead."); return; }
    const k = lastField || (!UI.from ? "from" : "to"); lastField = null;
    setPlace(k, { label: cap(p.name), lat: c.lat, lon: c.lon, kind: !p.kind || p.kind === "stay" ? "home" : "", city: p.city || c.city || "" });
    if (p.lat == null) stayChips();
  }
  /* every city the app has heard of: the ones walks are filed under, and the ones we are staying in */
  const knownCities = list => { const m = new Map(); for (const p of places()) if (p.city) m.set(cityKey(p.city), tidyCity(p.city)); for (const e of list || []) if (e.city) m.set(cityKey(e.city), tidyCity(e.city)); return m; };
  function entries() {
    const g0 = group(), G = new Map((g0 ? g0.list() : []).map(g => [g.id, g])), out = [];
    for (const m of UI.metas) { const g = G.get(m.id); out.push(Object.assign({}, m, g ? { name: g.name || m.name, folder: g.folder || m.folder, city: g.city || m.city, note: g.note || m.note, by: g.by || m.by } : null, { local: true, shared: !!g })); G.delete(m.id); }
    for (const g of G.values()) if (g && g.created && g.len) out.push(Object.assign({}, g, { local: false, shared: true }));
    out.sort((a, b) => a.created - b.created);
    const names = []; for (const e of out) { e.name = e.name || autoName(e); e.folder = e.folder || autoFolder(e, names); if (!names.includes(e.folder)) names.push(e.folder); }
    const known = knownCities(out); for (const e of out) e.city = tidyCity(e.city) || guessCity(e, known);
    return out.reverse();
  }
  const folders = () => [...new Set((UI.entries || entries()).map(e => e.folder))];
  /* which folders are open. Only a tap is remembered; until then the city of the newest walk is open and the others closed. */
  const drawn = new Map();
  function home() {
    const es = UI.entries = entries(), by = new Map();
    for (const e of es) { const c = e.city || OTHER; if (!by.has(c)) by.set(c, new Map()); const f = by.get(c); if (!f.has(e.folder)) f.set(e.folder, []); f.get(e.folder).push(e); }
    $("#wkFolders").innerHTML = folders().map(f => `<option value="${esc(f)}">`).join("");
    $("#wkCities").innerHTML = [...knownCities(es).values()].map(c => `<option value="${esc(c)}">`).join("");
    const fold = store.get("walk-fold", {}); drawn.clear();
    const openIf = (k, d) => { const v = fold[k] == null ? d : !!fold[k]; drawn.set(k, v); return v ? "open" : ""; };
    const count = n => `${n} ${n === 1 ? "walk" : "walks"}`;
    const card = e => { const w = who(e.by), line = e.local ? (e.shared ? "Shared with the group" : "Only on this phone") + (w ? " · by " + esc(w) : "") : (w ? "From " + esc(w) : "From the group") + " · tap to save it on this phone";
      return `<li class="${e.local ? "" : "remote"}"><button type="button" class="wk-cardbtn" data-open="${esc(e.id)}"><svg viewBox="0 0 64 64" aria-hidden="true"><polyline points="${esc(e.thumb || "")}" fill="none" stroke="#FFFCF8" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/><polyline points="${esc(e.thumb || "")}" fill="none" stroke="${e.local ? "#8A2E3A" : "#6C8FA3"}" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"/></svg><span class="wk-li"><b>${esc(e.name)}</b><span>${km(e.len)} · ${mins(e.len)} · ${e.n} ${e.n === 1 ? "sight" : "sights"}</span><span>${line}</span></span></button><button type="button" class="wk-del" data-menu="${esc(e.id)}" aria-label="Rename, move, share or delete this walk">⋯</button></li>`; };
    $("#wkHomeList").innerHTML = es.length ? [...by].map(([c, fs], ci) => { const ck = cityKey(c); let n = 0; for (const l of fs.values()) n += l.length;
      return `<details class="wk-city" data-k="${esc("c:" + ck)}" ${openIf("c:" + ck, ci === 0)}><summary><b>${esc(c)}</b><span>${count(n)}</span></summary>${[...fs].map(([f, l]) => { const fk = "f:" + ck + "/" + folderKey(f);
        return `<details class="wk-folder" data-k="${esc(fk)}" ${openIf(fk, true)}><summary><b>${esc(f)}</b><span>${count(l.length)}</span></summary><ol class="wk-cards">${l.map(card).join("")}</ol></details>`; }).join("")}</details>`; }).join("")
      : `<div class="wk-empty"><b>No walks yet</b><span>Your walks, and the ones your friends share, will wait here. Make the first one while you have a connection.</span></div>`;
  }
  $("#wkHomeList").addEventListener("toggle", e => { const d = e.target, k = d.dataset && d.dataset.k; if (!k || !drawn.has(k) || drawn.get(k) === d.open) return;
    drawn.set(k, d.open); const old = store.get("walk-fold", {}), f = {}; for (const x of drawn.keys()) if (x === k) f[x] = d.open ? 1 : 0; else if (old[x] != null) f[x] = old[x]; store.set("walk-fold", f); }, true);
  /* a new name joins a city we already have when the two differ only by the word City ("Glasgow City", "Glasgow") */
  const joinCity = c => { c = tidyCity(c); if (!c) return ""; const K = knownCities(UI.entries || entries()), k = cityKey(c); return K.get(k) || K.get(k.replace(/ city$/, "")) || K.get(k + " city") || c; };
  /* which city is a walk in? Our own place tells us; else a city name in its labels; else the map is asked once. */
  async function cityFor(w) {
    for (const q of places()) if (q.city && q.lat != null && [w.from, w.to].some(p => p && hav(p.lat, p.lon, q.lat, q.lon) < 90)) return tidyCity(q.city);
    const c = guessCity(w, knownCities(UI.entries || entries())); if (c) return c;
    return navigator.onLine === false || !w.from ? "" : joinCity(await reverseCity(w.from.lat, w.from.lon));
  }
  /* walks saved before cities existed are placed once, quietly; a walk of mine that is shared tells the group its city too */
  const told = new Set();
  function tellCities() {
    const g = group(); if (!g) return;
    for (const sh of g.list()) { if (!sh || sh.city || told.has(sh.id) || (sh.by && sh.by !== myId())) continue; const m = UI.metas.find(x => x.id === sh.id); if (!m || !m.city) continue;
      told.add(sh.id); Promise.resolve(g.setIndex(sh.id, Object.assign(indexOf(Object.assign({}, m, sh)), { city: m.city }))).catch(() => {}); }
  }
  async function fillCities() {
    let changed = false;
    const day = Math.floor(Date.now() / 864e5), tried = store.get("walk-citytry", {}), next = {};
    for (const m of UI.metas) if (!m.city) { if (tried[m.id] === day) { next[m.id] = day; continue; } const w = await DB.get(m.id).catch(() => null); if (!w || !w.from) continue;
      const c = await cityFor(Object.assign({}, w, { fromLabel: m.fromLabel, toLabel: m.toLabel })).catch(() => ""); if (!c) { if (navigator.onLine !== false) next[m.id] = day; continue; } /* nothing found: ask again tomorrow at the earliest */
      m.city = w.city = c; await DB.put(w, m).catch(() => {}); changed = true; }
    store.set("walk-citytry", next); tellCities(); if (changed && UI.mode === "home") home();
  }
  UI.home = () => { tellCities(); if (UI.mode === "home") home(); };
  async function thumbs() { for (const m of UI.metas) if (!m.thumb) { const w = await DB.get(m.id).catch(() => null); if (!w) continue; m.thumb = thumb(w.res.scenic.coords); DB.put(w, m).catch(() => {}); } if (UI.mode === "home") home(); }
  const entry = id => (UI.entries || []).find(e => e.id === id);
  async function openEntry(e) {
    if (!e) return;
    if (!e.local) { fetchShared(e); return; }
    const w = await DB.get(e.id); if (!w) { UI.toast("That walk is no longer on this phone"); return; }
    w.name = e.name; w.folder = e.folder; w.by = e.by; open(w);
  }
  $("#wkHomeList").addEventListener("click", e => {
    const o = e.target.closest("[data-open]"), d = e.target.closest("[data-menu]");
    if (o) openEntry(entry(o.dataset.open)); else if (d) menu(entry(d.dataset.menu));
  });

  /* ---- the little menu of a walk, and a box to type a new name or folder ---- */
  const dlg = $("#wkDlg");
  function ask(title, hint, value, list) { /* list: the id of a list of suggestions */
    return new Promise(res => {
      dlg.innerHTML = `<form method="dialog" class="wk-ask"><h3>${esc(title)}</h3><p>${esc(hint)}</p><input type="text" id="wkAsk" maxlength="60" value="${esc(value || "")}" ${list ? `list="${list}"` : ""} autocomplete="off"><div class="wk-dbtns"><button type="button" class="wk-bb" data-x="no">Cancel</button><button type="submit" class="wk-bb new">Save</button></div></form>`;
      const done = v => { dlg.close(); res(v); };
      dlg.querySelector("form").addEventListener("submit", ev => { ev.preventDefault(); done(tidyName(dlg.querySelector("#wkAsk").value)); });
      dlg.querySelector("[data-x]").addEventListener("click", () => done(null));
      dlg.oncancel = () => res(null);
      if (!dlg.open) dlg.showModal(); dlg.querySelector("#wkAsk").select();
    });
  }
  const tidyName = t => String(t || "").replace(/\s+/g, " ").trim().slice(0, 60);
  const shareErr = e => UI.toast(e && e.code === "x" ? "Sharing isn't switched on in the group's sheet yet. Ejak has the steps." : e && e.code === "permission_denied" ? "The group passcode isn't right, so this can't be shared" : "Couldn't reach the group just now. Try again in a moment.");
  async function edit(e, patch) {
    Object.assign(e, patch);
    if (e.local) { const w = await DB.get(e.id), m = UI.metas.find(x => x.id === e.id); if (w && m) { Object.assign(w, patch); Object.assign(m, patch); await DB.put(w, m).catch(() => {}); } }
    if (e.shared && group()) await group().setIndex(e.id, indexOf(e)).catch(shareErr);
    home();
  }
  async function share(e) {
    const g = group(); if (!g) { UI.toast("Sign in with the group passcode first, then share"); return; }
    const w = await DB.get(e.id), body = w && shareBody(w); if (!body) { UI.toast("This walk is too long to share"); return; }
    if (!e.by) e.by = myId();
    UI.toast("Sharing with the group…");
    try { await g.setBody(e.id, body); await g.setIndex(e.id, indexOf(e)); const m = UI.metas.find(x => x.id === e.id); if (m && !m.by) { m.by = e.by; w.by = e.by; DB.put(w, m).catch(() => {}); } UI.toast("Shared. Your friends will see it under Walks."); } catch (x) { shareErr(x); }
    home();
  }
  function menu(e) {
    if (!e) return; const w = who(e.by);
    dlg.innerHTML = `<div class="wk-menu"><h3>${esc(e.name)}</h3><p>${esc((e.city ? e.city + " · " : "") + e.folder)}${w ? " · by " + esc(w) : ""}${e.note ? " · “" + esc(e.note) + "”" : ""}</p>
<button type="button" data-a="rename">Rename</button><button type="button" data-a="folder">Move to another folder</button><button type="button" data-a="city">Move to another city</button><button type="button" data-a="note">${e.note ? "Change the note" : "Add a note"}</button>
${e.local ? (e.shared ? (!e.by || e.by === myId() ? `<button type="button" data-a="unshare">Stop sharing with the group</button>` : "") : `<button type="button" data-a="share">Share with the group</button>`) : `<button type="button" data-a="save">Save it on this phone</button>`}
${e.local ? `<button type="button" data-a="del" class="bad">Delete from this phone</button>` : ""}<button type="button" data-a="close" class="wk-bb">Close</button></div>`;
    dlg.oncancel = null; if (!dlg.open) dlg.showModal();
    dlg.querySelector(".wk-menu").addEventListener("click", async ev => {
      const b = ev.target.closest("[data-a]"); if (!b) return; const a = b.dataset.a;
      if (a === "rename") { const v = await ask("Rename this walk", "The name everyone sees.", e.name); if (v) edit(e, { name: v }); }
      else if (a === "folder") { const v = await ask("Move to a folder", "Pick one you have, or type a new one.", e.folder, "wkFolders"); if (v) edit(e, { folder: autoFolder({ note: v }, folders()) }); }
      else if (a === "city") { const v = await ask("Which city is this walk in?", "Pick one you have, or type its name.", e.city || "", "wkCities"); if (v) edit(e, { city: joinCity(v) }); }
      else if (a === "note") { const v = await ask("What kind of walk is this?", "A few words, such as: after the pub, morning coffee run. The walk moves to the folder that fits.", e.note || ""); if (v != null) edit(e, v ? { note: v, folder: autoFolder({ note: v }, folders()) } : { note: "" }); }
      else { dlg.close();
        if (a === "share") share(e);
        else if (a === "save") fetchShared(e);
        else if (a === "unshare") { if (root.confirm("Stop sharing this walk? It stays on phones that already saved it.")) { await group().del(e.id).catch(shareErr); home(); } }
        else if (a === "del") { if (root.confirm(e.shared ? "Delete this walk from this phone? It stays shared with the group." : "Delete this walk from this phone?")) { await DB.del(e.id).catch(() => {}); UI.metas = UI.metas.filter(m => m.id !== e.id); home(); } } }
    });
  }
  $("#wkHomeNew").addEventListener("click", () => setMode("plan"));
  $("#wkPlanHome").addEventListener("click", () => setMode("home"));
  $("#wkBarHome").addEventListener("click", () => setMode("home"));
  $("#wkBarNew").addEventListener("click", () => setMode("plan"));

  /* ---- planner: start, end, options ---- */
  const save = () => store.set("walk", { from: UI.from, to: UI.to, ratio: UI.ratio });
  $("#wkStays").addEventListener("click", e => { const b = e.target.closest("[data-stay]"); if (b) useStay(b.dataset.stay); });
  function drawPins(a, b) {
    UI.pins.clearLayers(); a = a || UI.from; b = b || UI.to;
    const pin = (p, cls, txt) => p && L.marker([p.lat, p.lon], { icon: L.divIcon({ className: "", html: `<span class="wk-pin ${cls}">${txt}</span>`, iconSize: [30, 30], iconAnchor: [15, 15] }), zIndexOffset: 500, keyboard: false, interactive: false }).addTo(UI.pins);
    pin(a, "a", "A"); pin(b, "b", "B");
  }
  function setPlace(k, p, quiet) {
    UI[k] = p; $(k === "from" ? "#wkFrom" : "#wkTo").value = p ? p.label : ""; drawPins(); save();
    if (p && !quiet) { if (UI.from && UI.to) UI.map.fitBounds([[UI.from.lat, UI.from.lon], [UI.to.lat, UI.to.lon]], Object.assign({ maxZoom: 16, animate: false }, pad())); else UI.map.setView([p.lat, p.lon], Math.max(UI.map.getZoom(), 15), { animate: false }); }
  }
  if (UI.from) $("#wkFrom").value = UI.from.label; if (UI.to) $("#wkTo").value = UI.to.label;
  const status = t => { $("#wkStatus").textContent = t || ""; };
  function locate() {
    if (!navigator.geolocation) { UI.toast("This phone can't share its location"); return Promise.resolve(null); }
    status("Finding you…");
    return new Promise(res => navigator.geolocation.getCurrentPosition(p => { status(""); const me = { label: "My location", lat: p.coords.latitude, lon: p.coords.longitude }; setPlace("from", me); res(me); },
      () => { status(""); UI.toast("Couldn't get your location. Allow it in the browser, or search a start"); res(null); }, { enableHighAccuracy: true, timeout: 12000, maximumAge: 30000 }));
  }
  $("#wkLoc").addEventListener("click", locate);
  $("#wkSwap").addEventListener("click", () => { const a = UI.from, b = UI.to; setPlace("from", b, true); setPlace("to", a); });
  UI.map.on("click", e => {
    if (UI.mode === "view") { call(-1); return; }
    if (UI.mode !== "plan") return;
    const d = document.createElement("div"); d.className = "wk-pop";
    d.innerHTML = `<button class="wk-chip" data-k="from">Start here</button><button class="wk-chip" data-k="to">Go here</button>`;
    const pop = L.popup({ closeButton: false, autoPan: false }).setLatLng(e.latlng).setContent(d).openOn(UI.map);
    d.addEventListener("click", ev => { const b = ev.target.closest("[data-k]"); if (!b) return; setPlace(b.dataset.k, { label: "Dropped pin", lat: e.latlng.lat, lon: e.latlng.lng }, true); UI.map.closePopup(pop); });
  });
  function wire(k, inSel, sugSel) {
    const inp = $(inSel), sug = $(sugSel); let timer = null, seq = 0, items = [];
    const close = () => { sug.hidden = true; sug.innerHTML = ""; };
    const show = list => { items = list; sug.innerHTML = list.map((p, i) => `<button type="button" data-i="${i}">${esc(p.label)}</button>`).join("") || `<span>Nothing found. Try another name.</span>`; sug.hidden = false; };
    async function run() { const t = inp.value.trim(); if (t.length < 3) { close(); return; } const my = ++seq; try { const list = await searchPlaces(t, UI.map.getCenter()); if (my === seq) show(list); } catch (e) { if (my === seq) { sug.innerHTML = `<span>Search isn't answering. Check your connection.</span>`; sug.hidden = false; } } }
    inp.addEventListener("input", () => { if (UI[k] && inp.value !== UI[k].label) { UI[k] = null; drawPins(); } clearTimeout(timer); timer = setTimeout(run, 420); });
    inp.addEventListener("focus", () => { inp.select(); lastField = k; });
    sug.addEventListener("click", e => { const b = e.target.closest("[data-i]"); if (!b) return; setPlace(k, items[+b.dataset.i]); close(); });
    inp.addEventListener("blur", () => setTimeout(close, 250));
    return async () => { clearTimeout(timer); seq++; if (UI[k]) return UI[k]; const t = inp.value.trim(); if (!t) return null; const list = await searchPlaces(t, UI.map.getCenter()).catch(() => []); close(); if (list[0]) { setPlace(k, list[0], true); return list[0]; } return null; };
  }
  const needFrom = wire("from", "#wkFrom", "#wkFromSug"), needTo = wire("to", "#wkTo", "#wkToSug");

  /* ---- progress: a bar plus a running list of what is being done ---- */
  const prog = {
    start() { $("#wkSteps").innerHTML = ""; $("#wkProg").hidden = false; $("#wkForm").hidden = true; this.pct = 0; this.set(3); },
    set(p) { this.pct = Math.max(this.pct, p); $("#wkFill").style.transform = `scaleX(${this.pct / 100})`; $(".wk-track").setAttribute("aria-valuenow", Math.round(this.pct)); },
    step(key, text, pct) {
      const ol = $("#wkSteps"); let li = ol.querySelector(`[data-k="${key}"]`);
      if (!li) { ol.querySelectorAll("li").forEach(x => x.classList.add("done")); li = document.createElement("li"); li.dataset.k = key; ol.append(li); }
      li.textContent = text; if (pct) this.set(pct);
    },
    end() { $("#wkProg").hidden = true; $("#wkForm").hidden = false; }
  };

  /* ---- making a walk: slow, online, done once ---- */
  /* fetch the map and stories for a route (a new one, or one a friend shared), save it on this phone and open it */
  async function build(msg, info) {
    const t0 = now(); let res;
    try { res = await runJob(msg, s => prog.step(s.key, s.text, s.pct)); }
    catch (e) { if (e && e.code === "worker") res = await runJob(msg, s => prog.step(s.key, s.text, s.pct)); else throw e; }
    const sights = res.scenic.sights;
    if (sights.length) { prog.step("story", `Collecting the stories · 0 of ${sights.length}`, 90); await collectStories(sights, (d, n) => prog.step("story", `Collecting the stories · ${d} of ${n}`, 90 + 8 * d / n)); }
    prog.step("save", "Saving the walk on this phone", 99);
    res.stats.totalMs = Math.round(now() - t0);
    const pack = res.pack; delete res.pack;
    const walk = Object.assign({ from: msg.from, to: msg.to, ratio: msg.ratio, res, pack }, info);
    if (!walk.name) walk.name = autoName(walk, places());
    if (!walk.folder) walk.folder = autoFolder(walk, folders());
    walk.city = joinCity(walk.city) || await cityFor(walk).catch(() => "");
    const meta = { id: walk.id, created: walk.created, fromLabel: walk.fromLabel, toLabel: walk.toLabel, name: walk.name, folder: walk.folder, city: walk.city, note: walk.note || "", by: walk.by || "", len: res.scenic.len, n: sights.length, ratio: walk.ratio, bytes: packBytes(walk), thumb: thumb(res.scenic.coords) };
    let kept = true; try { await DB.put(walk, meta); } catch (e) { kept = false; }
    try { if (kept && navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {}); } catch (e) {}
    if (kept) UI.metas = [meta, ...UI.metas.filter(m => m.id !== meta.id)]; else UI.toast("Couldn't save it on this phone (storage is full or blocked). It stays open until you leave.");
    prog.set(100); prog.end(); open(walk);
  }
  async function fetchShared(e) {
    const g = group(); if (UI.busy || !g) return; UI.busy = true; setMode("plan"); let ok = false;
    try {
      prog.start(); prog.step("find", `Fetching “${e.name}” from the group`, 6);
      const raw = await g.body(e.id); if (!raw) throw { code: "gone" };
      const body = cleanBody(raw); if (!body) throw { code: "broken" };
      await build({ from: body.from, to: body.to, ratio: body.ratio, bb: body.bb, given: body.res }, { id: e.id, created: e.created, fromLabel: body.fromLabel, toLabel: body.toLabel, name: e.name, folder: e.folder, city: e.city || "", note: e.note || "", by: e.by || "" });
      ok = true;
    } catch (x) { prog.end(); setMode("home"); UI.toast(x && x.code === "gone" ? "That walk is no longer shared" : x && x.code === "broken" ? "That shared walk is damaged and can't be opened" : navigator.onLine === false ? "You're offline. Saving a friend's walk needs a connection." : "Couldn't fetch that walk just now. Try again in a moment."); }
    finally { UI.busy = false; }
  }
  const badRoute = e => { const c = e && e.code; return c === "old" ? "The app has just been updated. Close it, open it again, and ask once more." : c === "nostart" || c === "noend" || c === "nopath" ? "I couldn't find footpaths joining those two places. Try pins a little closer to a street."
    : navigator.onLine === false ? "You're offline. Making a new walk needs a connection. Your saved walks still open." : "The open map servers are busy just now. Wait a minute and try again."; };
  /* step one: read the area once and plan all four walks on it */
  async function go() {
    if (UI.busy) return; UI.busy = true; status(""); let ok = false, started = false;
    try {
      const to = await needTo(); if (!to) { UI.toast("Where are we going? Type a place in To"); $("#wkTo").focus(); return; }
      let from = await needFrom(); if (!from && !$("#wkFrom").value.trim()) from = await locate();
      if (!from) { status("I need a start. Search one, tap the map, or allow your location."); return; }
      const bb = bboxFor(from, to, 2);
      if (bb.crow > MAX_CROW) { status(`That's ${km(bb.crow)} as the crow flies, a bit far for a walk. I plan walks up to ${MAX_CROW / 1000} km.`); return; }
      if (bb.crow < 30) { status("Start and end are the same spot. Pick somewhere to go."); return; }
      prog.start(); started = true;
      prog.step("find", `${short(from.label)} to ${short(to.label)}, ${km(bb.crow)} apart as the crow flies`, 9);
      const msg = { routes: true, from: { lat: from.lat, lon: from.lon, kind: from.kind || "" }, to: { lat: to.lat, lon: to.lon, kind: to.kind || "" }, bb }, onStep = s => prog.step(s.key, s.text, s.pct);
      let res; try { res = await runJob(msg, onStep); } catch (e) { if (e && e.code === "worker") res = await runJob(msg, onStep); else throw e; }
      if (!res || !Array.isArray(res.options) || res.options.length !== RATIOS.length) throw { code: "old" };
      prog.set(100); prog.end(); ok = true;
      showPick({ from, to, bb, note: tidyNote($("#wkNote").value), options: res.options, sel: -1 });
    } catch (e) { status(badRoute(e)); }
    finally { UI.busy = false; if (started && !ok) prog.end(); }
  }
  /* step two: the four walks on the live map, side by side, to choose from */
  const kindsOf = l => { const c = {}; for (const p of l) c[p.cat] = (c[p.cat] || 0) + 1; return Object.keys(CATS).filter(k => c[k]).map(k => `<span><i style="background:${CATS[k].g}"></i>${c[k]} ${CATS[k].n}</span>`).join(""); };
  function showPick(P) {
    UI.pick = P; setMode("pick"); const O = P.options;
    if (!(P.sel >= 0)) { let i = Math.max(0, RATIOS.indexOf(UI.ratio)); while (O[i].dup >= 0) i = O[i].dup; P.sel = i; }
    const real = O.filter(x => x.dup < 0).length;
    $("#wkPickTitle").innerHTML = `<b>${esc(cap(short(P.from.label)))} to ${esc(short(P.to.label))}</b><span>${real > 1 ? "Tap one to see it, then save it" : "Only one way worth walking here"}</span>`;
    $("#wkOpts").innerHTML = O.map((x, i) => `<button type="button" class="wk-opt" role="radio" data-o="${i}" style="--c:${LEVELS[i].c}" aria-checked="false" ${x.dup >= 0 ? "disabled" : ""}><b>${LEVELS[i].n}</b>${x.dup >= 0 ? `<span class="n">Nothing more to see than the ${LEVELS[x.dup].n.toLowerCase()}</span>` : `<span class="d">${km(x.scenic.len)}</span><span>${mins(x.scenic.len)}</span><span>${x.scenic.sights.length} ${x.scenic.sights.length === 1 ? "sight" : "sights"}</span>`}</button>`).join("");
    drawPins(P.from, P.to); choose(P.sel, true);
  }
  function choose(i, fit) {
    const P = UI.pick; if (!P || UI.mode !== "pick" || !P.options[i] || P.options[i].dup >= 0) return; P.sel = i;
    const O = P.options, x = O[i], all = L.latLngBounds([]); UI.layers.clearLayers(); UI.map.closePopup();
    O.forEach((o, k) => { if (o.dup >= 0) return; all.extend(L.polyline(o.scenic.coords).getBounds()); if (k === i) return;
      L.polyline(o.scenic.coords, { color: "#FFFCF8", weight: 7.5, opacity: .7, interactive: false }).addTo(UI.layers);
      L.polyline(o.scenic.coords, { color: LEVELS[k].c, weight: 4.5, opacity: .85, interactive: false }).addTo(UI.layers);
      L.polyline(o.scenic.coords, { color: "#000", weight: 26, opacity: 0, bubblingMouseEvents: false }).addTo(UI.layers).on("click", () => choose(k)); }); /* a wide, unseen line, so a finger can pick a walk on the map */
    L.polyline(x.scenic.coords, { color: "#FFFCF8", weight: 11, opacity: .95, interactive: false }).addTo(UI.layers);
    L.polyline(x.scenic.coords, { color: LEVELS[i].c, weight: 6, opacity: 1, interactive: false }).addTo(UI.layers);
    x.scenic.sights.forEach((p, n) => L.marker([p.lat, p.lon], { icon: L.divIcon({ className: "", html: `<span class="wk-num sm" style="background:${CATS[p.cat].g}">${n + 1}</span>`, iconSize: [22, 22], iconAnchor: [11, 11] }), title: p.name || p.kind }).addTo(UI.layers)
      .bindPopup(`<div class="wk-pop s"><b>${esc(p.name || p.kind)}</b><span>${esc(p.name ? p.kind : CATS[p.cat].n)}</span></div>`, { closeButton: false, autoPan: false, offset: [0, -6] }));
    el.querySelectorAll("#wkOpts .wk-opt").forEach((b, k) => b.setAttribute("aria-checked", k === i));
    const extra = x.scenic.len - O[0].scenic.len, top = x.scenic.sights.filter(p => p.name).sort((a, b) => b.w - a.w).slice(0, 3).map(p => p.name), more = x.scenic.sights.length - top.length;
    $("#wkPickInfo").innerHTML = `<div class="wk-kinds">${kindsOf(x.scenic.sights) || "<span>No mapped sights on this one</span>"}</div><p>${i === 0 || extra < 15 ? "The direct way, as short as it gets." : `${km(extra)} and about ${mins(extra)} more than the shortest.`}${top.length ? ` Passes ${esc(top.join(", "))}${more > 0 ? ` and ${more} more` : ""}.` : ""}</p>`;
    $("#wkPickSave").textContent = "Save the " + LEVELS[i].n.toLowerCase();
    $("#wk").style.setProperty("--pickh", $("#wkPick").offsetHeight + "px");
    if (fit && all.isValid()) { const fitAll = () => { if (UI.mode === "pick") { UI.map.invalidateSize({ animate: false }); UI.map.fitBounds(all, Object.assign({ animate: false, maxZoom: 17 }, pad())); } };
      fitAll(); if (UI.map._animatingZoom) UI.map.once("zoomend", () => setTimeout(fitAll, 0)); /* a pinch still settling would undo the fit, so fit once more after it */ }
  }
  $("#wkOpts").addEventListener("click", e => { const b = e.target.closest("[data-o]"); if (b && !b.disabled) choose(+b.dataset.o); });
  $("#wkPickBack").addEventListener("click", () => { UI.pick = null; setMode("plan"); });
  /* step three: fetch the buildings, the wider map and the stories for the chosen walk only, and keep it */
  async function savePick() {
    const P = UI.pick; if (!P || UI.busy) return; UI.busy = true; let ok = false;
    const i = P.sel, o = P.options[i], from = P.from, to = P.to;
    setMode("plan"); prog.start(); prog.step("find", `Keeping the ${LEVELS[i].n.toLowerCase()}: ${km(o.scenic.len)}, about ${mins(o.scenic.len)}`, 8);
    try {
      /* the map to keep reaches a little past the chosen walk, not across everything that was searched */
      let lo = 90, hi = -90, we = 180, ea = -180; for (const c of o.scenic.coords) { if (c[0] < lo) lo = c[0]; if (c[0] > hi) hi = c[0]; if (c[1] < we) we = c[1]; if (c[1] > ea) ea = c[1]; }
      const t = bboxFor(from, to, o.ratio), dLat = 300 / 111320, dLon = 300 / (111320 * Math.cos((lo + hi) / 2 * RAD)), B = P.bb;
      const bb = { s: Math.max(B.s, Math.min(t.s, lo - dLat)), n: Math.min(B.n, Math.max(t.n, hi + dLat)), w: Math.max(B.w, Math.min(t.w, we - dLon)), e: Math.min(B.e, Math.max(t.e, ea + dLon)) };
      UI.ratio = o.ratio; save();
      await build({ from: { lat: from.lat, lon: from.lon, kind: from.kind || "" }, to: { lat: to.lat, lon: to.lon, kind: to.kind || "" }, ratio: o.ratio, bb, given: { ratio: o.ratio, same: o.same, ends: o.ends, direct: o.direct, scenic: o.scenic } },
        { id: "w" + Date.now().toString(36) + Math.random().toString(36).slice(2, 4), created: Date.now(), fromLabel: from.label, toLabel: to.label, note: P.note, by: myId(), city: tidyCity(from.city || to.city) });
      $("#wkNote").value = ""; UI.pick = null; ok = true;
    } catch (e) { prog.end(); UI.busy = false; showPick(P); UI.toast(navigator.onLine === false ? "You're offline. Saving the walk needs a connection." : "Couldn't save it just now. The four walks are still here, so try again in a moment."); }
    finally { UI.busy = false; }
  }
  $("#wkPickSave").addEventListener("click", savePick);
  $("#wkForm").addEventListener("submit", e => { e.preventDefault(); go(); });

  /* ---- the walk card: small (mini), half, or full ---- */
  const ORDER = ["mini", "half", "full"];
  function sheet(state) {
    const s = $("#wkSheet"); s.dataset.state = state; $("#wk").dataset.sheet = state; if (state !== "full") $("#wkBody").scrollTop = 0;
    $("#wkSize").textContent = state === "full" ? "Smaller ⌄" : "Bigger ⌃";
    if (state !== "mini") call(-1);
  }
  { const h = $("#wkStrip"); let y0 = null, moved = 0, dragged = false;
    const cycle = () => { const cur = $("#wkSheet").dataset.state; sheet(cur === "mini" ? "half" : cur === "half" ? "full" : "mini"); };
    const stepTo = d => { const cur = ORDER.indexOf($("#wkSheet").dataset.state); sheet(ORDER[Math.max(0, Math.min(2, cur + d))]); };
    h.addEventListener("pointerdown", e => { y0 = e.clientY; moved = 0; dragged = false; try { h.setPointerCapture(e.pointerId); } catch (x) {} });
    h.addEventListener("pointermove", e => { if (y0 != null) moved = e.clientY - y0; });
    h.addEventListener("pointerup", () => { if (y0 == null) return; if (Math.abs(moved) >= 12) { dragged = true; stepTo(moved < 0 ? (moved < -220 ? 2 : 1) : (moved > 220 ? -2 : -1)); setTimeout(() => { dragged = false; }, 350); } y0 = null; });
    h.addEventListener("pointercancel", () => { y0 = null; });
    h.addEventListener("click", () => { if (dragged) { dragged = false; return; } cycle(); }); }
  /* what the small strip says: the walk's size, or, while you walk, what comes next */
  function strip() {
    const w = UI.walk; if (!w) return; const s = w.res.scenic, n = s.sights.length;
    let a = `<b>${km(s.len)}</b> ${mins(s.len)} · ${n} ${n === 1 ? "sight" : "sights"}`, b = "Tap a number on the map for its story";
    const me = UI.me;
    if (UI.following && !me) { a = "<b>Finding you…</b>"; b = "Waiting for GPS. It is quicker outdoors."; }
    else if (UI.following && me && cum) {
      /* nearest point of the route, preferring the stretch just ahead of where we last were, so a route that crosses itself doesn't jump */
      const c = s.coords, lo = (UI.at == null ? -1e9 : UI.at - 200), hi = (UI.at == null ? 1e9 : UI.at + 700); let best = 0, bd = Infinity, wb = -1, wd = Infinity;
      for (let i = 0; i < c.length; i++) { const d = hav(me[0], me[1], c[i][0], c[i][1]); if (d < bd) { bd = d; best = i; } if (cum[i] >= lo && cum[i] <= hi && d < wd) { wd = d; wb = i; } }
      if (wb >= 0 && wd <= bd + 30) { best = wb; bd = wd; }
      const off = bd > 180 + Math.min(150, UI.acc || 0), at = cum[best], left = s.len * (1 - at / (cum[cum.length - 1] || 1)), nx = s.sights.find(p => p.at > at + 15);
      if (off) { a = `<b>${km(bd)}</b> off the walk`; b = "Head back to the red line"; }
      else { UI.at = at; a = left < 25 ? "<b>You've arrived</b>" : `<b>${km(left)}</b> to go · ${mins(left)}`; b = nx ? `Next: ${s.sights.indexOf(nx) + 1} · ${nx.name || nx.kind} in ${km(nx.at - at)}` : left < 25 ? "That was the whole walk." : "No more sights before the end"; }
      if (UI.gpsLost) b = "GPS signal lost. Showing where you last were.";
    }
    $("#wkS1").innerHTML = a; $("#wkS2").textContent = b;
  }

  /* ---- opening a saved walk: no network at all ---- */
  function open(walk) {
    setMode("view"); UI.layers.clearLayers(); if (paper) { UI.map.removeLayer(paper); paper = null; } UI.at = null;
    UI.walk = walk; store.set("walk-open", walk.id);
    paper = paperLayer(L, walk.pack).addTo(UI.map);
    const b = (walk.pack.around && walk.pack.around.bb) || walk.pack.bb, box = L.latLngBounds([b.s, b.w], [b.n, b.e]);
    UI.map.invalidateSize({ animate: false }); UI.needFit = UI.map.getSize().y < 80; UI.map.setMaxBounds(box); UI.map.setMinZoom(3);
    const res = walk.res, s = res.scenic, d = res.direct;
    cum = new Float64Array(s.coords.length); for (let i = 1; i < s.coords.length; i++) cum[i] = cum[i - 1] + hav(s.coords[i - 1][0], s.coords[i - 1][1], s.coords[i][0], s.coords[i][1]);
    if (!res.same) L.polyline(d.coords, { color: "#6B4E3D", weight: 4, opacity: .6, dashArray: "3 9", interactive: false }).addTo(UI.layers);
    L.polyline(s.coords, { color: "#FFFCF8", weight: 10, opacity: .95, interactive: false }).addTo(UI.layers);
    const line = L.polyline(s.coords, { color: "#8A2E3A", weight: 5.5, opacity: 1, interactive: false }).addTo(UI.layers);
    marks = s.sights.map((p, i) => { const m = L.marker([p.lat, p.lon], { icon: L.divIcon({ className: "", html: `<span class="wk-num" style="background:${CATS[p.cat].g}">${i + 1}</span>`, iconSize: [28, 28], iconAnchor: [14, 14] }), title: p.name || p.kind }).addTo(UI.layers); m.on("click", () => { if (phone()) call(i); else detail(i); }); return m; });
    drawPins(walk.from, walk.to);
    $("#wkTitle").innerHTML = `<b>${esc(walk.name || short(walk.fromLabel) + " to " + short(walk.toLabel))}</b><span>${esc(km(walk.res.scenic.len))}${who(walk.by) ? " · by " + esc(who(walk.by)) : ""}</span>`;
    strip(); list(); sheet(phone() ? "mini" : "half");
    UI.fit = () => { const o = pad(), lb = line.getBounds(), zr = UI.map.getBoundsZoom(lb, false, L.point(o.paddingTopLeft).add(o.paddingBottomRight));
      UI.map.setMinZoom(Math.max(11, Math.min(zr, 17, Math.ceil(UI.map.getBoundsZoom(box, true))))); UI.map.fitBounds(lb, Object.assign({ animate: false }, o)); };
    UI.fit();
  }

  function list() {
    const walk = UI.walk, res = walk.res, s = res.scenic, d = res.direct, extra = s.len - d.len, n = s.sights.length, st = res.stats || {};
    showing = -1; marks.forEach(m => { const e = m.getElement(); if (e) e.classList.remove("wk-on"); });
    $("#wkBody").innerHTML = `
<div class="wk-acts"><button type="button" class="wk-act" id="wkFollow">${UI.following ? "Stop walking mode" : "Start walking"}</button><button type="button" class="wk-act ghost" id="wkWhole">Whole route</button><button type="button" class="wk-act ghost" id="wkGpx">GPX</button></div>
<p class="wk-cmp">${res.same ? (res.ratio <= 1.01 ? "This is the shortest way." : "The shortest way is already the loveliest one here.") : `${km(extra)} and about ${mins(extra)} longer than the shortest way (${km(d.len)}, dashed on the map), passing ${n} ${n === 1 ? "sight" : "sights"} instead of ${d.sights}.`}</p>
<div class="wk-list"><h3>${n ? "On the way" : "Nothing mapped on the way"}</h3>${n ? `<ol>${s.sights.map((p, i) => `<li><button type="button" data-s="${i}"><span class="wk-num" style="background:${CATS[p.cat].g}">${i + 1}</span><span class="wk-li"><b>${esc(p.name || p.kind)}</b><span>${esc(p.name ? p.kind : CATS[p.cat].n)} · after ${km(p.at)}${p.stop ? " · the walk bends for this" : ""}</span></span><span class="wk-chev" aria-hidden="true">›</span></button></li>`).join("")}</ol>` : `<p class="wk-none">OpenStreetMap has no viewpoints or historic places close to this route. Try allowing a longer wander.</p>`}
 <p class="wk-foot">Saved on this phone on ${new Date(walk.created).toLocaleDateString("en-GB", { day: "numeric", month: "short" })}, with its own map${st.buildings ? ` (${st.buildings.toLocaleString("en-GB")} buildings)` : ""} and stories. Opens with no signal.${st.bldOk === false ? " The buildings wouldn't download when it was made, so the map shows streets, parks and water only." : ""} Map data © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> contributors, stories from Wikipedia.</p></div>`;
    $("#wkBody").querySelectorAll("[data-s]").forEach(b => b.addEventListener("click", () => detail(+b.dataset.s)));
    $("#wkGpx").addEventListener("click", () => { const blob = new Blob([toGpx(`${walk.fromLabel} to ${walk.toLabel}`, s.coords, s.sights)], { type: "application/gpx+xml" }), a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = "ngeng-walk.gpx"; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); });
    $("#wkFollow").addEventListener("click", () => { follow(!UI.following); if (UI.following && phone()) sheet("mini"); });
    $("#wkWhole").addEventListener("click", () => { UI.locked = false; if (phone()) sheet("mini"); UI.fit(); });
  }

  const excerpt = (t, n) => { t = String(t || ""); if (t.length <= n) return t; const cut = t.slice(0, n), dot = cut.lastIndexOf(". "); return (dot > n * 0.5 ? cut.slice(0, dot + 1) : cut.replace(/\s+\S*$/, "") + "…"); };
  /* ---- the small card: one sight, floating over the map, so the map and your position stay in view ---- */
  function call(i) {
    const box = $("#wkCall"), walk = UI.walk; marks.forEach((m, k) => { const e = m.getElement(); if (e) e.classList.toggle("wk-on", k === i); });
    $("#wk").toggleAttribute("data-call", i >= 0 && !!walk);
    if (i < 0 || !walk) { box.hidden = true; box.innerHTML = ""; return; }
    const s = walk.res.scenic.sights, p = s[i], st = p.story;
    if ($("#wkSheet").dataset.state !== "mini") sheet("mini");
    box.innerHTML = `${st && st.img ? `<img src="${esc(st.img)}" alt="">` : `<span class="wk-cnum" style="background:${CATS[p.cat].g}">${i + 1}</span>`}<div class="wk-ctext"><b>${esc(p.name || p.kind)}</b><span>${esc(p.name ? p.kind : CATS[p.cat].n)} · ${km(p.at)} into the walk</span><p>${esc(st && st.text ? excerpt(st.text, 120) : p.facts && p.facts.description ? excerpt(p.facts.description, 120) : "Tap Read for what the map knows about it.")}</p></div>
<div class="wk-cbtns"><span><button type="button" data-c="prev" aria-label="Previous sight" ${i ? "" : "disabled"}>‹</button><button type="button" data-c="next" aria-label="Next sight" ${i < s.length - 1 ? "" : "disabled"}>›</button><button type="button" class="wk-cx" data-c="x" aria-label="Close">✕</button></span><button type="button" class="wk-cread" data-c="read">Read the story</button></div>`;
    box.hidden = false; box.dataset.i = i; UI.locked = false;
    const z = Math.max(UI.map.getZoom(), 16), pt = UI.map.project([p.lat, p.lon], z); pt.y += 40; UI.map.setView(UI.map.unproject(pt, z), z, { animate: false });
  }
  $("#wkCall").addEventListener("click", e => { const b = e.target.closest("[data-c]"), i = +$("#wkCall").dataset.i; if (!b) { detail(i); return; } const c = b.dataset.c; if (c === "x") call(-1); else if (c === "read") detail(i); else call(i + (c === "next" ? 1 : -1)); });

  /* ---- the big card: a landmark's whole story, read from the saved walk ---- */
  function detail(i) {
    const walk = UI.walk, res = walk.res, p = res.scenic.sights[i]; if (!p) return; call(-1); showing = i;
    const f = p.facts || {}, chips = [CATS[p.cat].n === p.kind ? "" : p.kind, f.built ? "Built " + f.built : "", f.architect ? "By " + f.architect : "", f.artist ? "By " + f.artist : "", f.listed ? (/^protected/.test(f.listed) ? "Protected heritage" : "Listed, " + f.listed) : "", f.ele ? Math.round(f.ele) + " m above sea level" : "", f.faith ? f.faith : ""].filter(Boolean);
    const total = res.scenic.sights.length;
    $("#wkBody").innerHTML = `
<div class="wk-story">
 <div class="wk-nav"><button type="button" class="wk-back" id="wkBack">‹ All sights</button><span><button type="button" class="wk-step" id="wkPrev" aria-label="Previous sight" ${i ? "" : "disabled"}>‹</button><em>${i + 1} of ${total}</em><button type="button" class="wk-step" id="wkNext" aria-label="Next sight" ${i < total - 1 ? "" : "disabled"}>›</button></span></div>
 <div class="wk-hero" id="wkHero" style="background:${CATS[p.cat].g}"><span class="wk-tag">${esc(CATS[p.cat].n)}</span></div>
 <h3>${esc(p.name || p.kind)}</h3>
 <p class="wk-when">${km(p.at)} into the walk, about ${mins(p.at)} from the start${p.stop ? ". The walk bends to pass here." : "."}</p>
 ${chips.length ? `<div class="wk-facts">${chips.map(c => `<span>${esc(c)}</span>`).join("")}</div>` : ""}
 <div class="wk-text" id="wkText"></div>
 <button type="button" class="wk-act ghost dark" id="wkShow">Show it on the map</button>
</div>`;
    $("#wkBack").addEventListener("click", () => { list(); });
    $("#wkPrev").addEventListener("click", () => detail(i - 1)); $("#wkNext").addEventListener("click", () => detail(i + 1));
    $("#wkShow").addEventListener("click", () => { if (phone()) { list(); call(i); } else UI.map.setView([p.lat, p.lon], Math.max(UI.map.getZoom(), 17), { animate: false }); });
    sheet("full"); $("#wkBody").scrollTop = 0;
    const ll = L.latLng(p.lat, p.lon), z = Math.max(UI.map.getZoom(), 16);
    if (phone()) { const pt = UI.map.project(ll, z); pt.y += $("#wk").clientHeight * 0.36; UI.map.setView(UI.map.unproject(pt, z), z, { animate: false }); } else UI.map.setView(ll, z, { animate: false });
    marks.forEach((m, k) => { const e = m.getElement(); if (e) e.classList.toggle("wk-on", k === i); });
    const own = [f.description, f.inscription ? "Inscription: “" + f.inscription + "”" : ""].filter(Boolean).map(t => `<p>${esc(t)}</p>`).join("");
    const show = (s, failed) => {
      const box = $("#wkText"); if (showing !== i || !box) return;
      if (s && s.text) {
        if (s.img) { const hero = $("#wkHero"), img = new Image(); img.alt = ""; img.decoding = "async"; img.onload = () => { if (showing === i) { hero.classList.add("img"); hero.prepend(img); } }; img.src = s.img; }
        box.innerHTML = `<p>${esc(s.text)}</p>${own}<a class="wk-more" href="${esc(s.url)}" target="_blank" rel="noopener">Read the whole story on Wikipedia ↗</a><p class="wk-src">Text from Wikipedia (CC BY-SA). Facts from OpenStreetMap.</p>`;
      } else {
        const q = encodeURIComponent((p.name || p.kind) + " " + short(walk.toLabel.split(", ").slice(-2, -1)[0] || ""));
        box.innerHTML = `${own}<p>${failed ? "This story wasn't saved with the walk, and I can't reach Wikipedia just now. Here is what the map knows." : p.name ? `Nobody has written ${esc(p.name)} up on Wikipedia yet. The map knows it as ${/^[aeiou]/i.test(p.kind) ? "an" : "a"} ${esc(p.kind.toLowerCase())}.` : `An unnamed ${esc(p.kind.toLowerCase())} on the map. Worth a look as you pass.`}</p>${p.name ? `<a class="wk-more" href="https://duckduckgo.com/?q=${q}" target="_blank" rel="noopener">Search the web for it ↗</a>` : ""}<p class="wk-src">Facts from OpenStreetMap.</p>`;
      }
    };
    if (p.story) show(p.story);
    else { $("#wkText").innerHTML = `<span class="wk-skel"></span><span class="wk-skel"></span><span class="wk-skel s"></span>`;
      story(p).then(async s => { if (s.img) s.img = await inlineImage(s.img); p.story = s; DB.put(walk).catch(() => {}); show(s); }).catch(() => show(null, true)); }
  }

  /* ---- where am I. Walking mode keeps you in the middle of the map until you drag it away; ◎ brings you back. ---- */
  function dot(ll) { if (!UI.meDot) UI.meDot = L.marker(ll, { icon: L.divIcon({ className: "", html: `<span class="wk-me"></span>`, iconSize: [22, 22], iconAnchor: [11, 11] }), zIndexOffset: 900, interactive: false }).addTo(UI.map); else UI.meDot.setLatLng(ll); }
  function fix(p) { const ll = [p.coords.latitude, p.coords.longitude]; UI.me = ll; UI.acc = p.coords.accuracy || 0; UI.gpsLost = false; dot(ll); if (UI.locked) UI.map.setView(ll, Math.max(UI.map.getZoom(), 16), { animate: false }); strip(); }
  function watchOn() { if (UI.watch != null || !navigator.geolocation) return;
    UI.watch = navigator.geolocation.watchPosition(fix, e => { if (e && e.code === 1) { UI.toast("Location is switched off for this app. Allow it in the browser settings to use walking mode."); follow(false); } else { UI.gpsLost = true; strip(); } }, { enableHighAccuracy: true, maximumAge: 8000 }); }
  function watchOff() { if (UI.watch != null) { navigator.geolocation.clearWatch(UI.watch); UI.watch = null; } }
  function follow(on) {
    if (on && !navigator.geolocation) { UI.toast("This phone can't share its location"); return; }
    if (on === UI.following) return;
    UI.following = on; UI.locked = on; UI.gpsLost = false; if (on) watchOn(); else { watchOff(); UI.me = null; UI.at = null; if (UI.meDot) { UI.meDot.remove(); UI.meDot = null; } }
    const b = $("#wkFollow"); if (b) b.textContent = on ? "Stop walking mode" : "Start walking"; $("#wkMe").setAttribute("aria-pressed", on); strip();
  }
  UI.map.on("dragstart", () => { UI.locked = false; });
  UI.pause = () => watchOff(); UI.resume = () => { if (UI.following) watchOn(); };
  document.addEventListener("visibilitychange", () => { if (document.hidden) watchOff(); else if (UI.following && !el.closest("[hidden]")) watchOn(); });
  $("#wkMe").addEventListener("click", () => {
    if (UI.following) { UI.locked = true; if (UI.me) UI.map.setView(UI.me, Math.max(UI.map.getZoom(), 16), { animate: false }); return; }
    if (UI.mode === "view") { follow(true); return; }
    if (!navigator.geolocation) { UI.toast("This phone can't share its location"); return; }
    navigator.geolocation.getCurrentPosition(p => { const ll = [p.coords.latitude, p.coords.longitude]; dot(ll); UI.map.setView(ll, Math.max(UI.map.getZoom(), 16)); }, () => UI.toast("Couldn't get your location"), { enableHighAccuracy: true, timeout: 12000, maximumAge: 30000 });
  });

  /* ---- start: reopen the walk that was open last, with no network; otherwise the list ---- */
  place();
  (async () => {
    UI.metas = await DB.list();
    const id = store.get("walk-open", null), w = id && UI.metas.some(m => m.id === id) ? await DB.get(id) : null;
    if (w) open(w); else setMode("home");
    if (UI.metas.some(m => !m.thumb)) thumbs();
    if (UI.metas.some(m => !m.city)) fillCities(); else tellCities();
  })();
}
function shown() { if (UI.place) { UI.place(); setTimeout(UI.place, 60); if (UI.resume) UI.resume(); } }
function hidden() { if (UI.pause) UI.pause(); }
function groupChanged() { if (UI.home) UI.home(); }

root.Walks = { mount, shown, hidden, groupChanged, naming: { autoName, autoFolder, shareBody, cleanBody }, tripPlaces, scorePoi, engine, job, paperLayer, ui: UI };
if (typeof document === "undefined" && typeof root.importScripts === "function") root.onmessage = e => job(e.data, m => root.postMessage(m));
})(typeof window !== "undefined" ? window : typeof self !== "undefined" ? self : globalThis);
