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
  const pad = Math.min(1300, Math.max(380, crow * (ratio > 1.3 ? 0.38 : 0.22)));
  const dLat = pad / 111320, mid = (a.lat + b.lat) / 2, dLon = pad / (111320 * Math.cos(mid * RAD));
  return { s: Math.min(a.lat, b.lat) - dLat, n: Math.max(a.lat, b.lat) + dLat, w: Math.min(a.lon, b.lon) - dLon, e: Math.max(a.lon, b.lon) + dLon, crow };
}
const bboxContains = (o, i) => o.s <= i.s && o.n >= i.n && o.w <= i.w && o.e >= i.e;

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

const BIG_HISTORIC = new Set(["castle", "fort", "fortress", "palace", "citywalls", "city_gate", "monastery", "archaeological_site", "ruins", "monument", "temple", "mosque", "church", "cathedral", "tower", "bridge", "manor", "ship", "aqueduct", "fountain", "abbey", "kraton", "candi", "pagoda", "shrine", "stupa", "castle_wall", "battlefield", "lighthouse", "windmill", "watermill"]);
const SMALL_HISTORIC = new Set(["wayside_cross", "wayside_shrine", "boundary_stone", "milestone", "cannon", "tomb", "stone", "pillory", "street_lamp", "anchor", "bomb_crater", "razed", "cattle_crush"]);
const WORSHIP = new Set(["cathedral", "church", "chapel", "mosque", "temple", "synagogue", "shrine", "castle", "palace", "monastery"]);
const tidy = s => String(s || "").replace(/_/g, " ").replace(/^./, c => c.toUpperCase());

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
  else if (t.heritage || t.listed_status) { w = 0.42; cat = "historic"; kind = t.listed_status ? "Listed building" : "Heritage site"; }
  else if (t.tourism === "attraction") { w = 0.6; cat = "sight"; kind = "Sight"; }
  else if (t.tourism === "museum" || t.tourism === "gallery") { w = 0.48; cat = "sight"; kind = tidy(t.tourism); }
  else if (t.tourism === "artwork") { w = named ? 0.3 : 0.12; cat = "sight"; kind = t.artwork_type ? tidy(t.artwork_type) : "Artwork"; }
  else if (WORSHIP.has(t.building)) { w = 0.45; cat = "historic"; kind = tidy(t.building); }
  else if (t.amenity === "place_of_worship") { w = 0.45; cat = "historic"; kind = tidy(t.religion ? (t.building && t.building !== "yes" ? t.building : "Place of worship") : "Place of worship"); }
  else if (t.man_made === "lighthouse" || t.man_made === "obelisk" || t.man_made === "tower") { w = t.man_made === "tower" ? 0.3 : 0.5; cat = "sight"; kind = tidy(t.man_made); }
  else if (t.amenity === "fountain") { w = 0.3; cat = "sight"; kind = "Fountain"; }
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
  const eu = [], ev = [], ef = [];
  for (const w of roads) {
    const f = WAY_FACTOR[w.tags.highway] != null ? WAY_FACTOR[w.tags.highway] : 1.05;
    let prev = -1;
    for (const id of w.nodes) { const i = get(id); if (i < 0) { prev = -1; continue; } if (prev >= 0 && prev !== i) { eu.push(prev); ev.push(i); ef.push(f); } prev = i; }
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
  const heatPoi = { vista: mk(), historic: mk() }, heatGreen = mk();
  function stamp(grid, la, lo, w, R) {
    const px = X(lo), py = Y(la), r = Math.ceil(R / HC);
    const cx = Math.floor(px / HC), cy = Math.floor(py / HC);
    for (let y = Math.max(0, cy - r); y <= Math.min(hy - 1, cy + r); y++) for (let x = Math.max(0, cx - r); x <= Math.min(hx - 1, cx + r); x++) {
      const d = Math.hypot((x + 0.5) * HC - px, (y + 0.5) * HC - py); if (d >= R) continue;
      const v = w * (1 - d / R) ** 2, k = y * hx + x; if (v > grid[k]) grid[k] = v;
    }
  }
  for (const p of kept) stamp(p.cat === "vista" ? heatPoi.vista : heatPoi.historic, p.lat, p.lon, p.w, p.cat === "vista" ? 130 : p.big ? 110 : 80);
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
    if (prefs.green && heatGreen[k] > h) h = heatGreen[k];
    return h;
  }
  return { N, M, LAT, LON, start, to, len, fac, nearest, pois: kept, heatAt, bb };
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
    if (!isStop) { if (s.cat === "vista" ? !prefs.vista : !prefs.historic) continue; if (s.w < 0.28 || (!s.name && s.cat !== "vista")) continue; }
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
  const prefs = Object.assign({ vista: true, historic: true, green: true }, opts && opts.prefs), ratio = (opts && opts.ratio) || 1.5;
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
  const budget = Math.max(direct * ratio, direct + 250);
  /* candidate stops: strong sights we can reach and still stay inside the budget */
  const cands = [];
  for (const s of W.pois) {
    if (s.cat === "vista" ? !prefs.vista : !prefs.historic) continue;
    if (s.w < 0.45 || (!s.name && s.cat !== "vista")) continue;
    const n = W.nearest(s.lat, s.lon, s.big ? 220 : 130, i => dA.dist[i] < Infinity); if (!n) continue;
    const via = dA.dist[n.i] + dB.dist[n.i]; if (via > budget) continue;
    if (n.i === a || n.i === b) continue;
    cands.push({ s, node: n.i, via, val: s.w * s.w + (s.cat === "vista" ? 0.15 : 0) });
  }
  cands.sort((x, y) => y.val - x.val || x.via - y.via);
  const pick = [];
  for (const c of cands) { if (pick.length >= 12) break; if (pick.some(q => q.node === c.node || hav(q.s.lat, q.s.lon, c.s.lat, c.s.lon) < 140)) continue; pick.push(c); }
  const K = pick.length;
  let order = [];
  if (K) {
    const D = pick.map(c => dijkstra(W, c.node, lenCost).dist);
    const FULL = 1 << K, dp = new Float64Array(FULL * K).fill(Infinity), par = new Int8Array(FULL * K).fill(-1);
    for (let i = 0; i < K; i++) dp[(1 << i) * K + i] = dA.dist[pick[i].node];
    let bestScore = 0, bestMask = 0, bestLast = -1;
    const span = Math.max(direct, 600);
    for (let m = 1; m < FULL; m++) {
      let val = 0, cnt = 0; for (let i = 0; i < K; i++) if (m >> i & 1) { val += pick[i].val; cnt++; }
      if (cnt > 9) continue;
      for (let i = 0; i < K; i++) {
        if (!(m >> i & 1)) continue; const cur = dp[m * K + i]; if (cur === Infinity) continue;
        const total = cur + dB.dist[pick[i].node];
        if (total <= budget * 0.94) { const score = val - 1.2 * (total - direct) / span; if (score > bestScore) { bestScore = score; bestMask = m; bestLast = i; } }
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

const engine = { hav, bboxFor, bboxContains, buildQuery, scorePoi, buildWorld, dijkstra, plan, toGpx, WALK_MPM, MAX_CROW };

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
async function getWorld(bb, step) {
  const hit = worlds.find(w => bboxContains(w.bb, bb)); if (hit) { step("data", "Streets and sights are already on this phone", 62); return hit; }
  const q = buildQuery(bb), key = "https://walks.local/area?" + [bb.s, bb.w, bb.n, bb.e].map(x => x.toFixed(4)).join(",");
  let json = null, cache = null;
  try { cache = root.caches && await caches.open("ngeng-walk-areas"); const c = cache && await cache.match(key); if (c) { json = await c.json(); step("data", "Found this area saved on the phone", 55); } } catch (e) {}
  if (!json) {
    let lastErr = null;
    for (let i = 0; i < OVERPASS.length && !json; i++) {
      step("data", i ? "That server is busy, asking another one" : "Asking OpenStreetMap for the streets and sights around you", 14);
      try {
        const j = await download(OVERPASS[i], { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded;charset=UTF-8" }, body: "data=" + encodeURIComponent(q) }, 50000,
          got => step("data", "Downloading streets and sights · " + mb(got), 14 + 44 * (1 - Math.exp(-got / 2.2e6))));
        if (j && Array.isArray(j.elements) && j.elements.length) json = j; else lastErr = new Error("empty");
      } catch (e) { lastErr = e; }
    }
    if (!json) throw lastErr || new Error("no data");
    try { if (cache) { await cache.put(key, new Response(JSON.stringify(json), { headers: { "Content-Type": "application/json" } })); const ks = await cache.keys(); for (let i = 0; i < ks.length - 5; i++) await cache.delete(ks[i]); } } catch (e) {}
  }
  step("graph", "Joining the streets into a walking network", 64);
  const W = buildWorld(json, bb); worlds.push(W); if (worlds.length > 2) worlds.shift();
  return W;
}

/* One planning job. Runs inside a Web Worker when the phone allows it, so the screen never freezes. */
async function job(m, post) {
  const step = (key, text, pct) => post({ id: m.id, type: "step", key, text, pct });
  try {
    const t0 = now(), W = await getWorld(m.bb, step), t1 = now();
    step("graph", `Read ${W.N.toLocaleString("en-GB")} street corners and ${W.pois.length.toLocaleString("en-GB")} sights`, 74);
    step("plan", m.ratio <= 1.01 ? "Measuring the shortest way" : "Choosing the loveliest stops inside your detour", 86);
    const r = plan(W, m.from, m.to, { ratio: m.ratio, prefs: m.prefs }), t2 = now();
    if (r.error || !isFinite(r.direct.len)) { post({ id: m.id, type: "error", code: r.error || "nopath" }); return; }
    const slim = s => s.map(p => ({ id: p.id, lat: +p.lat.toFixed(6), lon: +p.lon.toFixed(6), cat: p.cat, kind: p.kind, name: p.name, wikipedia: p.wikipedia, wikidata: p.wikidata, facts: p.facts, at: Math.round(p.at), stop: p.stop, w: p.w }));
    const line = c => c.map(x => [+x[0].toFixed(6), +x[1].toFixed(6)]);
    let sights = r.scenic.sights; if (sights.length > 30) { const keep = new Set(sights.slice().sort((a, b) => (b.stop - a.stop) || (b.w - a.w)).slice(0, 30)); sights = sights.filter(s => keep.has(s)); }
    step("draw", "Drawing your walk", 96);
    post({ id: m.id, type: "done", res: { ratio: m.ratio, same: r.scenic === r.direct || Math.abs(r.scenic.len - r.direct.len) < 15,
      direct: { len: r.direct.len, coords: line(r.direct.coords), sights: r.direct.sights.length }, scenic: { len: r.scenic.len, coords: line(r.scenic.coords), sights: slim(sights) },
      stats: { corners: W.N, streets: W.M, sights: W.pois.length, dataMs: Math.round(t1 - t0), planMs: Math.round(t2 - t1) } } });
  } catch (e) { post({ id: m.id, type: "error", code: "net" }); }
}

function placeLabel(p) { const a = [p.name, p.street && p.housenumber ? p.street + " " + p.housenumber : p.street, p.district, p.city || p.county, p.country].filter(Boolean); return [...new Set(a)].slice(0, 4).join(", "); }
async function searchPlaces(text, near) {
  const m = text.match(/^\s*(-?\d{1,2}(?:\.\d+)?)\s*[, ]\s*(-?\d{1,3}(?:\.\d+)?)\s*$/);
  if (m) return [{ label: (+m[1]).toFixed(5) + ", " + (+m[2]).toFixed(5), lat: +m[1], lon: +m[2] }];
  try {
    const u = PHOTON + "?limit=6&q=" + encodeURIComponent(text) + (near ? "&lat=" + near.lat.toFixed(3) + "&lon=" + near.lng.toFixed(3) : "");
    const j = await fetchJson(u, null, 9000);
    const out = (j.features || []).map(f => ({ label: placeLabel(f.properties) || text, lat: f.geometry.coordinates[1], lon: f.geometry.coordinates[0] }));
    if (out.length) return out;
  } catch (e) {}
  const j = await fetchJson(NOMINATIM + "?format=jsonv2&limit=5&q=" + encodeURIComponent(text), null, 9000);
  return j.map(r => ({ label: r.display_name.split(", ").slice(0, 4).join(", "), lat: +r.lat, lon: +r.lon }));
}

/* The short story of a place: Wikipedia by its OpenStreetMap tag, else through Wikidata, else the nearest article with a matching name. */
const stories = new Map();
const words = s => String(s).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").split(/[^a-z0-9]+/).filter(w => w.length > 2 && !/^(the|and|for|von|der|des|van|saint)$/.test(w));
async function summary(lang, title) {
  const j = await fetchJson(`https://${lang}.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(title.replace(/ /g, "_"))}`, null, 9000);
  if (!j || j.type === "disambiguation" || !j.extract) return null;
  return { title: j.title, text: j.extract, desc: j.description || "", img: j.thumbnail ? j.thumbnail.source : "", url: j.content_urls && j.content_urls.mobile ? j.content_urls.mobile.page : `https://${lang}.wikipedia.org/wiki/${encodeURIComponent(title)}`, lang };
}
function story(p) {
  if (stories.has(p.id)) return stories.get(p.id);
  const run = (async () => {
    try {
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
    } catch (e) { stories.delete(p.id); return { failed: true }; }
    return null;
  })();
  stories.set(p.id, run); return run;
}

/* ================= interface ================= */
const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const km = m => m < 950 ? Math.round(m / 10) * 10 + " m" : (m / 1000).toFixed(1) + " km";
const mins = m => { const t = Math.max(1, Math.round(m / WALK_MPM)); return t < 60 ? t + " min" : Math.floor(t / 60) + " h" + (t % 60 ? " " + t % 60 + " min" : ""); };
const store = { get(k, d) { try { const v = JSON.parse(localStorage.getItem("ngeng2-" + k)); return v == null ? d : v; } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem("ngeng2-" + k, JSON.stringify(v)); } catch (e) {} } };
const LEVELS = [{ r: 1, n: "Straight there", s: "Shortest" }, { r: 1.25, n: "A little detour", s: "+25%" }, { r: 1.5, n: "Scenic", s: "+50%" }, { r: 2, n: "The long way round", s: "×2" }];
const CATS = { vista: { c: "#3F5A2E", g: "linear-gradient(135deg,#2F3D22,#4E5E33)", n: "View" }, historic: { c: "#8A2E3A", g: "linear-gradient(135deg,#5A1822,#8A2E3A)", n: "Historic" }, sight: { c: "#6B4E3D", g: "linear-gradient(135deg,#4E3628,#8E6B57)", n: "Sight" } };
const SCRIPT = typeof document !== "undefined" && document.currentScript ? document.currentScript.src : "walks.js";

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

const UI = { map: null, el: null, from: null, to: null, ratio: 1.5, prefs: { vista: true, historic: true, green: true }, result: null, busy: false, watch: null, following: false, toast: t => {} };

function mount(el, host) {
  UI.el = el; if (host && host.toast) UI.toast = host.toast;
  const saved = store.get("walk", {});
  if (saved.ratio) UI.ratio = saved.ratio; if (saved.prefs) Object.assign(UI.prefs, saved.prefs);
  UI.from = saved.from || null; UI.to = saved.to || null;
  el.innerHTML = `
<div class="wk" id="wk">
 <div id="wkMap" role="application" aria-label="Map"></div>
 <div class="wk-fade t" aria-hidden="true"></div><div class="wk-fade b" aria-hidden="true"></div>
 <div class="wk-col">
  <div class="wk-top" id="wkTop">
   <button type="button" class="wk-trip" id="wkTrip" hidden></button>
   <form class="wk-form" id="wkForm" autocomplete="off">
    <div class="wk-ends">
     <div class="wk-rail" aria-hidden="true"><i class="a"></i><span></span><i class="b"></i></div>
     <div class="wk-fields">
      <div class="wk-field"><label class="wk-sr" for="wkFrom">From</label><input type="text" id="wkFrom" placeholder="From: search, or tap ◎ for here" enterkeyhint="search"><button type="button" class="wk-ib" id="wkLoc" title="Use my location" aria-label="Use my location">◎</button><div class="wk-sug" id="wkFromSug" hidden></div></div>
      <div class="wk-field"><label class="wk-sr" for="wkTo">To</label><input type="text" id="wkTo" placeholder="Where are we going?" enterkeyhint="search"><button type="button" class="wk-ib" id="wkSwap" title="Swap start and end" aria-label="Swap start and end">⇅</button><div class="wk-sug" id="wkToSug" hidden></div></div>
     </div>
    </div>
    <div class="wk-chips" id="wkLevels" role="group" aria-label="How far may we wander?">${LEVELS.map(l => `<button type="button" class="wk-chip" data-r="${l.r}"><b>${l.n}</b><span>${l.s}</span></button>`).join("")}</div>
    <div class="wk-chips" id="wkPrefs" role="group" aria-label="Pull the route towards"><button type="button" class="wk-chip p" data-p="vista"><i style="background:${CATS.vista.g}"></i>Views</button><button type="button" class="wk-chip p" data-p="historic"><i style="background:${CATS.historic.g}"></i>Historic buildings</button><button type="button" class="wk-chip p" data-p="green"><i style="background:linear-gradient(135deg,#4E5E33,#6C8FA3)"></i>Parks and water</button></div>
    <button class="wk-go" id="wkGo">Find the walk</button>
   </form>
   <div class="wk-prog" id="wkProg" hidden><div class="wk-track" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-label="Planning your walk"><i id="wkFill"></i></div><ol id="wkSteps"></ol></div>
   <p class="wk-status" id="wkStatus" role="status"></p>
  </div>
  <section class="wk-sheet" id="wkSheet" data-state="hidden" aria-label="Your walk"><button type="button" class="wk-handle" id="wkHandle" aria-label="Show more or less"><i></i></button><div class="wk-body" id="wkBody"></div></section>
 </div>
 <button type="button" class="wk-fab" id="wkMe" title="Show where I am" aria-label="Show where I am">◎</button>
</div>`;
  const $ = s => el.querySelector(s);
  const L = root.L, phone = () => root.matchMedia("(max-width:860px)").matches;
  const c0 = UI.from || UI.to || { lat: 55.9521, lon: -3.1915 };
  UI.map = L.map($("#wkMap"), { zoomControl: false, preferCanvas: true, fadeAnimation: false, markerZoomAnimation: false }).setView([c0.lat, c0.lon], 14);
  L.control.zoom({ position: "bottomright" }).addTo(UI.map);
  UI.map.attributionControl.setPrefix(false);
  L.tileLayer(TILES, { maxZoom: 19, keepBuffer: 1, updateWhenIdle: true, updateWhenZooming: false, attribution: '© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>' }).addTo(UI.map);
  UI.layers = L.layerGroup().addTo(UI.map); UI.pins = L.layerGroup().addTo(UI.map);
  let marks = [];

  /* ---- sizing: the map fills everything between the app's top bar and its tab bar ---- */
  function place() {
    const top = document.querySelector("header.top"), nav = document.querySelector("nav.tabs"), wk = $("#wk");
    const th = top ? Math.max(0, Math.round(top.getBoundingClientRect().height)) : 0;
    const nb = nav && getComputedStyle(nav).position === "fixed" ? Math.round(nav.getBoundingClientRect().height) : 0;
    wk.style.top = (nb ? 0 : th) + "px"; wk.style.bottom = nb + "px";
    UI.map.invalidateSize();
  }
  UI.place = place; root.addEventListener("resize", () => { if (!el.closest("[hidden]")) place(); });
  const pad = () => phone() ? { paddingTopLeft: [28, $("#wkTop").offsetHeight + 28], paddingBottomRight: [28, UI.result ? 170 : 40] } : { paddingTopLeft: [460, 40], paddingBottomRight: [60, 40] };

  /* ---- start, end, options ---- */
  const paint = () => {
    el.querySelectorAll("#wkLevels .wk-chip").forEach(b => b.setAttribute("aria-pressed", +b.dataset.r === UI.ratio));
    el.querySelectorAll("#wkPrefs .wk-chip").forEach(b => b.setAttribute("aria-pressed", !!UI.prefs[b.dataset.p]));
  };
  const save = () => store.set("walk", { from: UI.from, to: UI.to, ratio: UI.ratio, prefs: UI.prefs });
  $("#wkLevels").addEventListener("click", e => { const b = e.target.closest("[data-r]"); if (!b) return; UI.ratio = +b.dataset.r; paint(); save(); if (UI.result) go(); });
  $("#wkPrefs").addEventListener("click", e => { const b = e.target.closest("[data-p]"); if (!b) return; UI.prefs[b.dataset.p] = !UI.prefs[b.dataset.p]; paint(); save(); if (UI.result) go(); });
  paint();
  function drawPins() {
    UI.pins.clearLayers();
    const pin = (p, cls, txt) => p && L.marker([p.lat, p.lon], { icon: L.divIcon({ className: "", html: `<span class="wk-pin ${cls}">${txt}</span>`, iconSize: [30, 30], iconAnchor: [15, 15] }), zIndexOffset: 500, keyboard: false }).addTo(UI.pins);
    pin(UI.from, "a", "A"); pin(UI.to, "b", "B");
  }
  function setPlace(k, p, quiet) {
    UI[k] = p; $(k === "from" ? "#wkFrom" : "#wkTo").value = p ? p.label : ""; drawPins(); save();
    if (p && !quiet) { if (UI.from && UI.to) UI.map.fitBounds([[UI.from.lat, UI.from.lon], [UI.to.lat, UI.to.lon]], Object.assign({ maxZoom: 16 }, pad())); else UI.map.setView([p.lat, p.lon], Math.max(UI.map.getZoom(), 15)); }
  }
  if (UI.from) $("#wkFrom").value = UI.from.label; if (UI.to) $("#wkTo").value = UI.to.label; drawPins();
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
    const d = document.createElement("div"); d.className = "wk-pop";
    d.innerHTML = `<button class="wk-chip" data-k="from">Start here</button><button class="wk-chip" data-k="to">Go here</button>`;
    const pop = L.popup({ closeButton: false, autoPan: false }).setLatLng(e.latlng).setContent(d).openOn(UI.map);
    d.addEventListener("click", ev => { const b = ev.target.closest("[data-k]"); if (!b) return; setPlace(b.dataset.k, { label: "Dropped pin", lat: e.latlng.lat, lon: e.latlng.lng }, true); UI.map.closePopup(pop); edit(true); });
  });

  function wire(k, inSel, sugSel) {
    const inp = $(inSel), sug = $(sugSel); let timer = null, seq = 0, items = [];
    const close = () => { sug.hidden = true; sug.innerHTML = ""; };
    const show = list => { items = list; sug.innerHTML = list.map((p, i) => `<button type="button" data-i="${i}">${esc(p.label)}</button>`).join("") || `<span>Nothing found. Try another name.</span>`; sug.hidden = false; };
    async function run() { const t = inp.value.trim(); if (t.length < 3) { close(); return; } const my = ++seq; try { const list = await searchPlaces(t, UI.map.getCenter()); if (my === seq) show(list); } catch (e) { if (my === seq) { sug.innerHTML = `<span>Search isn't answering. Check your connection.</span>`; sug.hidden = false; } } }
    inp.addEventListener("input", () => { if (UI[k] && inp.value !== UI[k].label) { UI[k] = null; drawPins(); } clearTimeout(timer); timer = setTimeout(run, 420); });
    inp.addEventListener("focus", () => inp.select());
    sug.addEventListener("click", e => { const b = e.target.closest("[data-i]"); if (!b) return; setPlace(k, items[+b.dataset.i]); close(); });
    inp.addEventListener("blur", () => setTimeout(close, 250));
    return async () => { clearTimeout(timer); seq++; if (UI[k]) return UI[k]; const t = inp.value.trim(); if (!t) return null; const list = await searchPlaces(t, UI.map.getCenter()).catch(() => []); close(); if (list[0]) { setPlace(k, list[0], true); return list[0]; } return null; };
  }
  const needFrom = wire("from", "#wkFrom", "#wkFromSug"), needTo = wire("to", "#wkTo", "#wkToSug");

  /* ---- progress: a bar plus a running list of what is being done ---- */
  const prog = {
    start() { $("#wkSteps").innerHTML = ""; $("#wkProg").hidden = false; this.pct = 0; this.set(3); },
    set(p) { this.pct = Math.max(this.pct, p); $("#wkFill").style.transform = `scaleX(${this.pct / 100})`; $(".wk-track").setAttribute("aria-valuenow", Math.round(this.pct)); },
    step(key, text, pct) {
      const ol = $("#wkSteps"); let li = ol.querySelector(`[data-k="${key}"]`);
      if (!li) { ol.querySelectorAll("li").forEach(x => x.classList.add("done")); li = document.createElement("li"); li.dataset.k = key; ol.append(li); }
      li.textContent = text; if (pct) this.set(pct);
    },
    end() { $("#wkProg").hidden = true; }
  };

  /* ---- the search card folds into one line once there is a walk ---- */
  function edit(open) {
    const has = !!UI.result; $("#wkForm").hidden = has && !open; $("#wkTrip").hidden = !has || open;
    if (has) { const lv = LEVELS.find(l => l.r === UI.result.ratio) || LEVELS[2]; $("#wkTrip").innerHTML = `<span class="wk-rail" aria-hidden="true"><i class="a"></i><span></span><i class="b"></i></span><span class="wk-tt"><b>${esc(UI.result.fromLabel)}</b><b>${esc(UI.result.toLabel)}</b></span><span class="wk-tl">${esc(lv.n)}<small>Change</small></span>`; }
  }
  $("#wkTrip").addEventListener("click", () => { edit(true); sheet("peek"); });

  async function go() {
    if (UI.busy) return; UI.busy = true; $("#wkGo").disabled = true; status(""); prog.start();
    try {
      prog.step("find", "Looking up the two places", 6);
      const to = await needTo(); if (!to) { UI.toast("Where are we going? Type a place in To"); $("#wkTo").focus(); return; }
      let from = await needFrom(); if (!from && !$("#wkFrom").value.trim()) { prog.step("find", "Finding where you are", 8); from = await locate(); }
      if (!from) { status("I need a start. Search one, tap the map, or allow your location."); return; }
      const bb = bboxFor(from, to, UI.ratio);
      if (bb.crow > MAX_CROW) { status(`That's ${km(bb.crow)} as the crow flies, a bit far for a walk. I plan walks up to ${MAX_CROW / 1000} km.`); return; }
      if (bb.crow < 30) { status("Start and end are the same spot. Pick somewhere to go."); return; }
      prog.step("find", `Found both. ${km(bb.crow)} apart as the crow flies`, 10);
      const msg = { from: { lat: from.lat, lon: from.lon }, to: { lat: to.lat, lon: to.lon }, ratio: UI.ratio, prefs: UI.prefs, bb };
      const t0 = now(); let res;
      try { res = await runJob(msg, s => prog.step(s.key, s.text, s.pct)); }
      catch (e) { if (e && e.code === "worker") res = await runJob(msg, s => prog.step(s.key, s.text, s.pct)); else throw e; }
      res.fromLabel = from.label; res.toLabel = to.label; res.stats.totalMs = Math.round(now() - t0);
      UI.result = res; prog.set(100); store.set("walk-last", res);
      draw(res, true);
    } catch (e) {
      const c = e && e.code;
      status(c === "nostart" || c === "noend" || c === "nopath" ? "I couldn't find footpaths joining those two places. Try pins a little closer to a street."
        : navigator.onLine === false ? "You're offline. Planning a new walk needs a connection." : "The open map servers are busy just now. Wait a minute and try again.");
    } finally { UI.busy = false; $("#wkGo").disabled = false; setTimeout(() => prog.end(), UI.result ? 350 : 0); }
  }
  $("#wkForm").addEventListener("submit", e => { e.preventDefault(); go(); });

  /* ---- bottom sheet ---- */
  function sheet(state) { const s = $("#wkSheet"); s.dataset.state = state; $("#wk").dataset.sheet = state; if (state !== "open") $("#wkBody").scrollTop = 0; }
  { const h = $("#wkHandle"); let y0 = null, moved = 0;
    h.addEventListener("pointerdown", e => { y0 = e.clientY; moved = 0; h.setPointerCapture(e.pointerId); });
    h.addEventListener("pointermove", e => { if (y0 != null) moved = e.clientY - y0; });
    h.addEventListener("pointerup", () => { if (y0 == null) return; const cur = $("#wkSheet").dataset.state; sheet(Math.abs(moved) < 12 ? (cur === "open" ? "peek" : "open") : moved < 0 ? "open" : "peek"); y0 = null; }); }

  function draw(res, fit) {
    UI.layers.clearLayers(); marks = [];
    const s = res.scenic, d = res.direct;
    if (!res.same) L.polyline(d.coords, { color: "#6B4E3D", weight: 4, opacity: .6, dashArray: "3 9", interactive: false }).addTo(UI.layers);
    L.polyline(s.coords, { color: "#FFFCF8", weight: 10, opacity: .95, interactive: false }).addTo(UI.layers);
    const line = L.polyline(s.coords, { color: "#8A2E3A", weight: 5.5, opacity: 1, interactive: false }).addTo(UI.layers);
    s.sights.forEach((p, i) => {
      const m = L.marker([p.lat, p.lon], { icon: L.divIcon({ className: "", html: `<span class="wk-num" style="background:${CATS[p.cat].g}">${i + 1}</span>`, iconSize: [28, 28], iconAnchor: [14, 14] }), title: p.name || p.kind }).addTo(UI.layers);
      m.on("click", () => detail(i)); marks.push(m);
    });
    if (UI.from && UI.to) drawPins();
    edit(false); list(res); sheet("peek");
    if (fit) UI.map.fitBounds(line.getBounds(), pad());
  }

  function list(res) {
    const s = res.scenic, d = res.direct, extra = s.len - d.len, n = s.sights.length, st = res.stats || {};
    $("#wkBody").innerHTML = `
<div class="wk-sum">
 <div class="wk-big"><b>${km(s.len)}</b><span>${mins(s.len)} on foot</span><span class="wk-count">${n} ${n === 1 ? "sight" : "sights"}</span></div>
 <p>${res.same ? (res.ratio <= 1.01 ? "This is the shortest way." : "The shortest way is already the loveliest one here.") : `${km(extra)} and about ${mins(extra)} longer than the shortest way (${km(d.len)}, dashed), passing ${n} ${n === 1 ? "sight" : "sights"} instead of ${d.sights}.`}</p>
 <div class="wk-acts"><button type="button" class="wk-act" id="wkFollow">${UI.following ? "Stop following" : "Follow me"}</button><button type="button" class="wk-act ghost" id="wkGpx">Save GPX</button></div>
</div>
<div class="wk-list"><h3>${n ? "On the way" : "Nothing mapped on the way"}</h3>${n ? `<ol>${s.sights.map((p, i) => `<li><button type="button" data-s="${i}"><span class="wk-num" style="background:${CATS[p.cat].g}">${i + 1}</span><span class="wk-li"><b>${esc(p.name || p.kind)}</b><span>${esc(p.name ? p.kind : CATS[p.cat].n)} · after ${km(p.at)}${p.stop ? " · the walk bends for this" : ""}</span></span><span class="wk-chev" aria-hidden="true">›</span></button></li>`).join("")}</ol>` : `<p class="wk-none">OpenStreetMap has no viewpoints or historic places close to this route. Try allowing a longer wander.</p>`}
 <p class="wk-foot">${st.corners ? `Worked out on this phone in ${(st.totalMs / 1000).toFixed(1)} s from ${st.corners.toLocaleString("en-GB")} street corners and ${st.sights.toLocaleString("en-GB")} mapped sights. ` : ""}Map data © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> contributors. Search by Photon. No Google, no API key.</p></div>`;
    $("#wkBody").querySelectorAll("[data-s]").forEach(b => b.addEventListener("click", () => detail(+b.dataset.s)));
    $("#wkGpx").addEventListener("click", () => { const blob = new Blob([toGpx(`${res.fromLabel} to ${res.toLabel}`, s.coords, s.sights)], { type: "application/gpx+xml" }), a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = "ngeng-walk.gpx"; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); });
    $("#wkFollow").addEventListener("click", () => follow(!UI.following));
  }

  /* ---- a landmark's story ---- */
  let showing = -1;
  function detail(i) {
    const res = UI.result, p = res.scenic.sights[i]; if (!p) return; showing = i;
    const f = p.facts || {}, chips = [CATS[p.cat].n === p.kind ? "" : p.kind, f.built ? "Built " + f.built : "", f.architect ? "By " + f.architect : "", f.artist ? "By " + f.artist : "", f.listed ? (/^protected/.test(f.listed) ? "Protected heritage" : "Listed, " + f.listed) : "", f.ele ? Math.round(f.ele) + " m above sea level" : "", f.faith ? f.faith : ""].filter(Boolean);
    const total = res.scenic.sights.length;
    $("#wkBody").innerHTML = `
<div class="wk-story">
 <div class="wk-nav"><button type="button" class="wk-back" id="wkBack">‹ All sights</button><span><button type="button" class="wk-step" id="wkPrev" aria-label="Previous sight" ${i ? "" : "disabled"}>‹</button><em>${i + 1} of ${total}</em><button type="button" class="wk-step" id="wkNext" aria-label="Next sight" ${i < total - 1 ? "" : "disabled"}>›</button></span></div>
 <div class="wk-hero" id="wkHero" style="background:${CATS[p.cat].g}"><span class="wk-tag">${esc(CATS[p.cat].n)}</span></div>
 <h3>${esc(p.name || p.kind)}</h3>
 <p class="wk-when">${km(p.at)} into the walk, about ${mins(p.at)} from the start${p.stop ? ". The walk bends to pass here." : "."}</p>
 ${chips.length ? `<div class="wk-facts">${chips.map(c => `<span>${esc(c)}</span>`).join("")}</div>` : ""}
 <div class="wk-text" id="wkText"><span class="wk-skel"></span><span class="wk-skel"></span><span class="wk-skel s"></span></div>
</div>`;
    $("#wkBack").addEventListener("click", () => { showing = -1; list(UI.result); });
    $("#wkPrev").addEventListener("click", () => detail(i - 1)); $("#wkNext").addEventListener("click", () => detail(i + 1));
    sheet("open"); $("#wkBody").scrollTop = 0;
    const ll = L.latLng(p.lat, p.lon), z = Math.max(UI.map.getZoom(), 16);
    if (phone()) { const pt = UI.map.project(ll, z); pt.y += $("#wk").offsetHeight * 0.26; UI.map.setView(UI.map.unproject(pt, z), z, { animate: false }); } else UI.map.setView(ll, z, { animate: false });
    marks.forEach((m, k) => { const e = m.getElement(); if (e) e.classList.toggle("wk-on", k === i); });
    story(p).then(s => {
      if (showing !== i) return; const box = $("#wkText"); if (!box) return;
      const own = [f.description, f.inscription ? "Inscription: “" + f.inscription + "”" : ""].filter(Boolean).map(t => `<p>${esc(t)}</p>`).join("");
      if (s && s.text) {
        if (s.img) { const hero = $("#wkHero"), img = new Image(); img.alt = ""; img.decoding = "async"; img.onload = () => { if (showing === i) { hero.classList.add("img"); hero.prepend(img); } }; img.src = s.img; }
        box.innerHTML = `<p>${esc(s.text)}</p>${own}<a class="wk-more" href="${esc(s.url)}" target="_blank" rel="noopener">Read the whole story on Wikipedia ↗</a><p class="wk-src">Text from Wikipedia (CC BY-SA). Facts from OpenStreetMap.</p>`;
      } else {
        const q = encodeURIComponent((p.name || p.kind) + " " + (res.toLabel || "").split(", ").slice(-2, -1));
        box.innerHTML = `${own}<p>${s && s.failed ? "I couldn't reach Wikipedia just now, so here is only what the map knows." : p.name ? `Nobody has written ${esc(p.name)} up on Wikipedia yet. The map knows it as ${/^[aeiou]/i.test(p.kind) ? "an" : "a"} ${esc(p.kind.toLowerCase())}.` : `An unnamed ${esc(p.kind.toLowerCase())} on the map. Worth a look as you pass.`}</p>${p.name ? `<a class="wk-more" href="https://duckduckgo.com/?q=${q}" target="_blank" rel="noopener">Search the web for it ↗</a>` : ""}<p class="wk-src">Facts from OpenStreetMap.</p>`;
      }
    });
  }

  /* ---- where am I ---- */
  function dot(ll) { if (!UI.meDot) UI.meDot = L.marker(ll, { icon: L.divIcon({ className: "", html: `<span class="wk-me"></span>`, iconSize: [22, 22], iconAnchor: [11, 11] }), zIndexOffset: 900, interactive: false }).addTo(UI.map); else UI.meDot.setLatLng(ll); }
  function watchOn() { if (UI.watch != null || !navigator.geolocation) return; let first = true;
    UI.watch = navigator.geolocation.watchPosition(p => { const ll = [p.coords.latitude, p.coords.longitude]; dot(ll); if (first) { first = false; UI.map.setView(ll, Math.max(UI.map.getZoom(), 16)); } },
      () => { UI.toast("Couldn't follow your location"); follow(false); }, { enableHighAccuracy: true, maximumAge: 8000 }); }
  function watchOff() { if (UI.watch != null) { navigator.geolocation.clearWatch(UI.watch); UI.watch = null; } }
  function follow(on) {
    if (on && !navigator.geolocation) { UI.toast("This phone can't share its location"); return; }
    UI.following = on; if (on) watchOn(); else { watchOff(); if (UI.meDot) { UI.meDot.remove(); UI.meDot = null; } }
    const b = $("#wkFollow"); if (b) b.textContent = on ? "Stop following" : "Follow me"; $("#wkMe").setAttribute("aria-pressed", on);
  }
  UI.pause = () => watchOff(); UI.resume = () => { if (UI.following) watchOn(); };
  document.addEventListener("visibilitychange", () => { if (document.hidden) watchOff(); else if (UI.following && !el.closest("[hidden]")) watchOn(); });
  $("#wkMe").addEventListener("click", () => {
    if (UI.following && UI.meDot) { UI.map.setView(UI.meDot.getLatLng(), Math.max(UI.map.getZoom(), 16)); return; }
    if (!navigator.geolocation) { UI.toast("This phone can't share its location"); return; }
    navigator.geolocation.getCurrentPosition(p => { const ll = [p.coords.latitude, p.coords.longitude]; dot(ll); UI.map.setView(ll, Math.max(UI.map.getZoom(), 16)); }, () => UI.toast("Couldn't get your location"), { enableHighAccuracy: true, timeout: 12000, maximumAge: 30000 });
  });

  place();
  const last = store.get("walk-last", null);
  if (last && last.scenic && UI.from && UI.to && last.fromLabel === UI.from.label && last.toLabel === UI.to.label) { UI.result = last; setTimeout(() => draw(last, true), 80); }
}
function shown() { if (UI.place) { setTimeout(UI.place, 30); if (UI.resume) UI.resume(); } }
function hidden() { if (UI.pause) UI.pause(); }

root.Walks = { mount, shown, hidden, engine, job };
if (typeof document === "undefined" && typeof root.importScripts === "function") root.onmessage = e => job(e.data, m => root.postMessage(m));
})(typeof window !== "undefined" ? window : typeof self !== "undefined" ? self : globalThis);
