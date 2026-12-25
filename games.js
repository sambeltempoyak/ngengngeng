/* ngeng ngeng · games
   One table, one code. The code is a number that carries the game, who is playing, the options, the chosen themes
   and a random seed. Every phone works out the same roles, words, turn order and card order from it, with no signal
   needed. Phones that are online also pass the code and the place in the round to each other through the shared sheet.

   This file has two halves. The first is the engine: plain sums, no screen, tested with node --test.
   The second draws the screens. The cards themselves live in decks.js. */
(root => {
"use strict";
const DECKS = root.NGENG_DECKS, B = BigInt;

/* ====================================================================================================
   ENGINE: everything every phone must agree on
   ==================================================================================================== */
const ORDER = ["wolf", "imp", "kepo", "deep", "likely", "tod", "heads"]; /* a game's place here is part of the code */
const SEEDS = 1024, MOD = 37n;
/* each game's options and how many choices each has; the code stores which choice, counted from 0 */
const OPTS = {
  wolf: [["w", 3], ["seer", 2], ["doc", 2], ["hunt", 2]],
  imp: [["mode", 3], ["n", 2]],
  kepo: [["len", 3]],
  deep: [["len", 3]],
  likely: [["len", 3]],
  tod: [["len", 3]],
  heads: [["sec", 3], ["act", 2]]
};
const DEF = { wolf: { w: 0, seer: 1, doc: 1, hunt: 0 }, imp: { mode: 0, n: 0 }, kepo: { len: 1 }, deep: { len: 1 }, likely: { len: 1 }, tod: { len: 1 }, heads: { sec: 1, act: 0 } };
const LEN = { likely: [10, 15, 25], tod: [2, 3, 5], deep: [3, 5, 7], kepo: [2, 3, 5], heads: [45, 60, 90] };
const MINP = { wolf: 4, imp: 3, kepo: 3, deep: 2, likely: 3, tod: 2, heads: 2 };
const TURN_WORDS = 15; /* words set aside for one Heads up turn */

/* seeded random numbers: the same key gives the same numbers on every phone */
function xmur(s) { let h = 1779033703 ^ s.length; for (let i = 0; i < s.length; i++) { h = Math.imul(h ^ s.charCodeAt(i), 3432918353); h = h << 13 | h >>> 19; } return () => { h = Math.imul(h ^ h >>> 16, 2246822507); h = Math.imul(h ^ h >>> 13, 3266489909); return (h ^= h >>> 16) >>> 0; }; }
function rngOf(key) { let a = xmur(key)(); return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const shuffled = (a, r) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const hashOf = s => xmur(s)().toString(36);

const themesOf = g => DECKS.games[g];
const allThemes = g => themesOf(g).map((_, i) => i);

/* ---------- a set of themes as one number ----------
   0 means all of them, then come the single themes, then the pairs, and so on, so the usual choices make short codes */
function choose(n, k) { if (k < 0 || k > n) return 0n; k = Math.min(k, n - k); let r = 1n; for (let i = 1; i <= k; i++) r = r * B(n - k + i) / B(i); return r; }
function rankThemes(sel, n) {
  const s = [...new Set(sel)].filter(i => i >= 0 && i < n).sort((a, b) => a - b), k = s.length;
  if (!k || k >= n) return 0n;
  let r = 1n; for (let j = 1; j < k; j++) r += choose(n, j);
  s.forEach((c, i) => { r += choose(c, i + 1); });
  return r;
}
function unrankThemes(rank, n) {
  if (rank === 0n) return Array.from({ length: n }, (_, i) => i);
  let r = rank - 1n, k = 1;
  while (k < n && r >= choose(n, k)) { r -= choose(n, k); k++; }
  if (k >= n) return null;
  const out = [];
  for (let i = k; i >= 1; i--) { let c = i - 1; while (choose(c + 1, i) <= r) c++; r -= choose(c, i); out.unshift(c); }
  return out;
}

const optRadix = g => OPTS[g].reduce((a, [, n]) => a * n, 1);
function packOpts(g, o) { let v = 0; for (const [k, n] of OPTS[g]) v = v * n + Math.min(n - 1, Math.max(0, (o && o[k]) | 0)); return v; }
function unpackOpts(g, v) { const o = {}; for (const [k, n] of OPTS[g].slice().reverse()) { o[k] = v % n; v = Math.floor(v / n); } return o; }

/* who can be at a table: the crew in their fixed order, then guests by id. A person's place here is their bit in the code. */
function makeRoster(crewIds, otherIds) {
  const rest = [...new Set(otherIds)].filter(id => !crewIds.includes(id));
  /* guests who only exist on this phone (ids starting with ~) go last, so they never shift anyone else's place */
  return { crew: crewIds.slice(), guests: rest.filter(id => id[0] !== "~").sort().concat(rest.filter(id => id[0] === "~").sort()).slice(0, 24) };
}
const inOrder = (ids, R) => R.crew.concat(R.guests).filter(id => ids.includes(id));
/* the last part of the code: it changes when the cards or the guests differ, and a slipped or swapped digit never passes it */
const checkOf = (v, guestIds) => B(xmur(v + "|" + guestIds.join(","))() % 37);

function makeTable(cfg, R) {
  const g = cfg.game, n = themesOf(g).length;
  let themes = [...new Set(cfg.themes || [])].filter(i => i >= 0 && i < n).sort((a, b) => a - b);
  if (!themes.length || themes.length >= n) themes = allThemes(g);
  const ids = inOrder(cfg.ids, R), opts = unpackOpts(g, packOpts(g, cfg.opts)), seed = ((cfg.seed | 0) % SEEDS + SEEDS) % SEEDS;
  return { game: g, ids, opts, themes, all: themes.length === n, seed, key: `${g}|${seed}|${ids.join(",")}|${themes.join(".")}` };
}
/* value = ((((guests · 2^themes + themeRank) · options + option) · 1024 + seed) · 2^crew + crew) · 7 + game, then · 37 + check */
function encode(t, R, v = DECKS.v) {
  const g = t.game, n = themesOf(g).length; let cm = 0n, gm = 0n; const gs = [];
  R.crew.forEach((id, i) => { if (t.ids.includes(id)) cm |= 1n << B(i); });
  R.guests.forEach((id, i) => { if (t.ids.includes(id)) { gm |= 1n << B(i); gs.push(id); } });
  let b = gm * (1n << B(n)) + rankThemes(t.themes, n);
  b = b * B(optRadix(g)) + B(packOpts(g, t.opts));
  b = b * B(SEEDS) + B(t.seed);
  b = (b << B(R.crew.length)) + cm;
  b = b * 7n + B(ORDER.indexOf(g));
  return (b * MOD + checkOf(v, gs)).toString().padStart(8, "0");
}
/* returns {t} or {err}: "short" not a code, "guest" someone this phone doesn't know, "check" a wrong digit or different cards */
function decode(str, R, v = DECKS.v) {
  const s = String(str == null ? "" : str).replace(/\D/g, "");
  if (s.length < 6 || s.length > 28) return { err: "short" };
  let b = B(s); const chk = b % MOD; b /= MOD;
  const g = ORDER[Number(b % 7n)]; b /= 7n;
  const cn = B(R.crew.length), cm = b & ((1n << cn) - 1n); b >>= cn;
  const seed = Number(b % B(SEEDS)); b /= B(SEEDS);
  const or = B(optRadix(g)), ov = Number(b % or); b /= or;
  const n = themesOf(g).length, tr = b & ((1n << B(n)) - 1n), gm = b >> B(n);
  const themes = unrankThemes(tr, n);
  if (!themes) return { err: "check" };
  if (gm >> B(R.guests.length)) return { err: "guest" };
  const ids = R.crew.filter((_, i) => cm >> B(i) & 1n), gs = R.guests.filter((_, i) => gm >> B(i) & 1n);
  if (checkOf(v, gs) !== chk) return { err: "check" };
  if (!ids.length && !gs.length) return { err: "check" };
  const t = makeTable({ game: g, ids: ids.concat(gs), opts: unpackOpts(g, ov), themes, seed }, R);
  t.code = s.replace(/^0+(?=\d{8})/, "").padStart(8, "0");
  return { t };
}
const fmtCode = c => { c = String(c); const n = c.length <= 8 ? 4 : 3, out = []; for (let i = c.length; i > 0; i -= n) out.unshift(c.slice(Math.max(0, i - n), i)); return out.join(" "); };

/* ---------- cards ----------
   Each theme keeps its cards in one fixed order, the same on every phone and at every table. The chosen themes are dealt
   in turn, one card from each. The seed never reorders the cards: it only says where in that line a round begins. So a
   new round can begin at cards the table hasn't seen yet, and nothing comes round again until the themes run out. */
const books = new Map(), pools = new Map();
/* part: "truth"/"dare" for Truth or dare, 0-2 for a Not strangers level */
function book(g, ti, part) {
  const k = `${g}|${ti}|${part}`; if (books.has(k)) return books.get(k);
  const th = themesOf(g)[ti], list = !th ? [] : part === undefined ? th.c : typeof part === "number" ? th.l[part] : th[part];
  const v = shuffled(list || [], rngOf(`book|${g}|${th ? th.id : ""}|${part}`)); books.set(k, v); return v;
}
function pool(g, themes, part) {
  const k = `${g}|${themes.join(".")}|${part}`; if (pools.has(k)) return pools.get(k);
  const bs = themes.map(ti => book(g, ti, part)), seen = new Set(), out = [];
  for (let i = 0, more = true; more; i++) { more = false; bs.forEach((b, j) => { if (i >= b.length) return; more = true; const x = b[i], key = x.toLowerCase(); if (!seen.has(key)) { seen.add(key); out.push({ x, th: themes[j] }); } }); }
  if (pools.size > 80) pools.clear(); pools.set(k, out); return out;
}
const at = (P, i) => P[(i % P.length + P.length) % P.length];
/* where a round begins: the line is cut into stretches of one round each, and the seed picks the stretch. The last stretch
   may be short; it runs on from the front of the line, so a small theme still shows all its cards before it starts again */
const startOf = (t, n, per) => t.seed % Math.max(1, Math.ceil(n / per)) * per;
const turnOrder = t => shuffled(t.ids, rngOf(t.key + "|turn"));
const turnOf = (t, i) => { const o = turnOrder(t); return o[i % o.length]; };

/* Impostor: one pair of words, who is the odd one out, and who gives the first clue */
function impDeal(t) {
  const P = pool("imp", t.themes), n = t.ids.length, card = at(P, startOf(t, P.length, 1)), r = rngOf(t.key + "|imp");
  let [a, b] = card.x.split("|"); if (r() < .5) [a, b] = [b, a];
  const count = t.opts.n && n >= 6 ? 2 : 1, imps = shuffled(t.ids, r).slice(0, count), mode = t.opts.mode;
  let ord = turnOrder(t);
  if (mode) { const k = ord.findIndex(id => !imps.includes(id)); ord = ord.slice(k).concat(ord.slice(0, k)); } /* someone with a word gives the first clue */
  return { pair: card.x, word: a, other: mode ? null : b, theme: themesOf("imp")[card.th], imps, ord, mode,
    wordFor: id => imps.includes(id) ? (mode ? null : b) : a };
}
/* Werewolf: who is what, and where the story happens */
function wolfDeal(t) {
  const n = t.ids.length, r = rngOf(t.key + "|wolf"), ids = shuffled(t.ids, r);
  const wolves = Math.min(t.opts.w + 1, Math.max(1, Math.floor((n - 2) / 2))), list = Array(wolves).fill("wolf");
  for (const k of ["seer", "doc", "hunt"]) if (t.opts[k] && list.length < n - 1) list.push(k);
  while (list.length < n) list.push("vill");
  const roles = {}; ids.forEach((id, i) => roles[id] = list[i]);
  return { roles, wolves, place: themesOf("wolf")[t.themes[Math.floor(rngOf(t.key + "|place")() * t.themes.length)]] };
}
/* where each deck of a round begins: {s, per} plus the decks themselves */
function decksOf(t) {
  const g = t.game, n = t.ids.length;
  if (g === "tod") { const T = pool(g, t.themes, "truth"), D = pool(g, t.themes, "dare"), per = n * LEN.tod[t.opts.len]; return { T, D, per, s: startOf(t, Math.min(T.length, D.length), per) }; }
  if (g === "deep") { const L = [0, 1, 2].map(l => pool(g, t.themes, l)), per = LEN.deep[t.opts.len]; return { L, per, s: startOf(t, Math.min(...L.map(p => p.length)), per) }; }
  const P = pool(g, t.themes), per = g === "heads" ? TURN_WORDS : g === "imp" ? 1 : LEN[g][t.opts.len]; return { P, per, s: startOf(t, P.length, per) };
}
/* the cards of a round, in order */
function plan(t) {
  const g = t.game, d = decksOf(t), out = [];
  if (g === "likely") for (let i = 0; i < d.per; i++) out.push({ ...at(d.P, d.s + i), turn: turnOf(t, i) });
  else if (g === "tod") for (let i = 0; i < d.per; i++) out.push({ truth: at(d.T, d.s + i), dare: at(d.D, d.s + i), turn: turnOf(t, i) });
  else if (g === "deep") { let i = 0; for (let l = 0; l < 3; l++) for (let j = 0; j < d.per; j++) out.push({ ...at(d.L[l], d.s + j), level: l, turn: turnOf(t, i++) });
    out.push({ x: DECKS.closers[Math.floor(rngOf(t.key + "|close")() * DECKS.closers.length)], level: 3, turn: null }); }
  else if (g === "kepo") for (let i = 0; i < d.per; i++) out.push(at(d.P, d.s + i));
  return out;
}
/* a different card for the same turn: the next ones along. n counts the swaps so far in that deck, from 1 */
function spare(t, part, n) {
  const d = decksOf(t);
  if (t.game === "tod") return at(part === "truth" ? d.T : d.D, d.s + d.per + n - 1);
  if (t.game === "deep") return at(d.L[part], d.s + d.per + n - 1);
  return null;
}
/* Kepo: the answers of everyone who is in (`who`), in the order they come up. The order depends on the table alone,
   never on which answers have reached this phone yet, so every phone shows the same answer at the same time. */
function kepoPot(t, who) {
  const qs = plan(t), all = [], inn = new Set(who);
  qs.forEach((q, qi) => t.ids.forEach(id => all.push({ qi, id })));
  return shuffled(all, rngOf(t.key + "|pot")).filter(p => inn.has(p.id));
}
/* Heads up: the words for one turn. Every player's every turn gets its own stretch of the line, so turns don't share words
   until the themes run out. A turn that needs more than its stretch simply carries on into the next one. */
function headsWords(t, playerIdx, turnNo, count = TURN_WORDS) {
  const d = decksOf(t), first = d.s + (playerIdx + t.ids.length * turnNo) * TURN_WORDS, out = [];
  for (let j = 0; j < count; j++) out.push(at(d.P, first + j));
  return out;
}
/* who a card is about. Each time round the table everybody is {a} once, and never on their own turn; the next time round
   they get a different friend. So over a few rounds everyone has asked about everyone, and nobody is left out. */
function aboutOf(t, i) {
  const o = turnOrder(t), n = o.length, me = i % n; if (n < 2) return [];
  const steps = shuffled(Array.from({ length: n - 1 }, (_, k) => k + 1), rngOf(t.key + "|about")), s = steps[Math.floor(i / n) % (n - 1)];
  const a = (me + s) % n; let b = (a + 1) % n; if (b === me) b = (b + 1) % n;
  return [o[a], o[b]];
}
/* {a} and {b} in a card become two people at the table, never the one whose turn it is */
function fill(x, t, i, nameOf, avoid) {
  if (!x || x.indexOf("{") < 0) return x;
  const c = avoid && avoid === turnOf(t, i) ? aboutOf(t, i) : shuffled(t.ids.filter(id => id !== avoid), rngOf(`${t.key}|who|${i}`)), a = c[0], b = c[1] || c[0];
  return x.replace(/\{a\}/g, a ? nameOf(a) : "someone").replace(/\{b\}/g, b ? nameOf(b) : "someone");
}
/* what a round would show, for choosing cards the table hasn't seen */
function preview(t) {
  const g = t.game;
  if (g === "imp") return [impDeal(t).pair];
  if (g === "tod") return plan(t).flatMap(c => [c.truth.x, c.dare.x]);
  if (g === "heads") { const out = []; t.ids.forEach((_, i) => out.push(...headsWords(t, i, 0).map(c => c.x))); return out; }
  if (g === "wolf") return [];
  return plan(t).map(c => c.x);
}
/* choose the seed whose round has the fewest cards this phone has already shown; the freshest-seen cards count most */
function pickSeed(cfg, R, seen, counter, rand = Math.random) {
  if (cfg.game === "wolf" || !seen) return Math.floor(rand() * SEEDS);
  let best = Infinity, picks = [];
  for (let s = 0; s < SEEDS; s++) {
    let cost = 0; for (const x of preview(makeTable({ ...cfg, seed: s }, R))) { const at = seen[hashOf(x)]; if (at) cost += 1 + at / (counter + 1); }
    if (cost < best - 1e-9) { best = cost; picks = [s]; } else if (Math.abs(cost - best) < 1e-9) picks.push(s);
  }
  return picks[Math.floor(rand() * picks.length)];
}
function themeLabel(t) {
  if (t.all) return t.game === "wolf" ? "Any place" : "Mix of everything";
  const n = t.themes.map(i => themesOf(t.game)[i].n);
  return n.length < 3 ? n.join(" + ") : `${n[0]} + ${n.length - 1} more`;
}
/* Impostor points: got away 3 each; caught but guessed the word 2 each; caught 1 for everyone else */
function impPoints(t, voted, guessed) {
  const d = impDeal(t), pts = {}, caught = d.imps.includes(voted);
  t.ids.forEach(id => pts[id] = 0);
  if (!caught) d.imps.forEach(id => pts[id] = 3);
  else if (guessed) d.imps.forEach(id => pts[id] = 2);
  else t.ids.forEach(id => { if (!d.imps.includes(id)) pts[id] = 1; });
  return { pts, caught, out: !caught ? "away" : guessed ? "guess" : "caught" };
}

/* ---------- where the round is, agreed between phones ----------
   The state of a round is a small object: plain keys (the phase, the card we're on) and a few maps with one entry per
   card or player (MAPS). st.r counts how often each part was changed. The shared sheet keeps only the last copy a phone
   sent, so each phone merges what it reads with what it has: the higher count wins, part by part. With the same count
   and different answers both phones pick the same one, so they always end up equal and a tap is never undone by a
   slower phone. `redo` says this phone knows something the copy it read doesn't, and should send its own again. */
const MAPS = ["w", "c", "s", "x", "sc"];
function bumped(st, p) { return { ...st, r: { ...(st.r || {}), [p]: ((st.r || {})[p] | 0) + 1 } }; }
function mergeState(mine, theirs) {
  const obj = x => x && typeof x === "object" && !Array.isArray(x) ? x : {}, word = v => v === undefined ? "" : JSON.stringify(v);
  mine = obj(mine); theirs = obj(theirs);
  const lr = obj(mine.r), rr = obj(theirs.r), st = {}, r = {}; let redo = false;
  const pick = (p, lv, rv) => {
    const a = lr[p] | 0, b = rr[p] | 0, lw = word(lv), rw = word(rv);
    if (a > b || (a === b && lw > rw)) { redo = true; if (a) r[p] = a; return lv; }
    if (b) r[p] = b; return rv;
  };
  for (const k of new Set([...Object.keys(theirs), ...Object.keys(mine)])) {
    if (k === "r") continue;
    if (MAPS.includes(k)) {
      const lm = obj(mine[k]), rm = obj(theirs[k]), m = {};
      for (const kk of new Set([...Object.keys(rm), ...Object.keys(lm)])) { const v = pick(k + "." + kk, lm[kk], rm[kk]); if (v !== undefined) m[kk] = v; }
      st[k] = m;
    } else { const v = pick(k, mine[k], theirs[k]); if (v !== undefined) st[k] = v; }
  }
  if (Object.keys(r).length) st.r = r;
  return { st, redo };
}
const Engine = { ORDER, SEEDS, OPTS, DEF, LEN, MINP, TURN_WORDS, rngOf, shuffled, hashOf, choose, rankThemes, unrankThemes, packOpts, unpackOpts, optRadix,
  makeRoster, makeTable, encode, decode, fmtCode, MAPS, bumped, mergeState, pool, turnOrder, turnOf, impDeal, wolfDeal, plan, spare, kepoPot, headsWords, aboutOf, fill, preview, pickSeed, themeLabel, impPoints, themesOf };
if (typeof module !== "undefined" && module.exports) module.exports = Engine;
root.NGENG_ENGINE = Engine;
if (typeof document === "undefined") return;

/* ====================================================================================================
   SCREENS
   ==================================================================================================== */
const E = Engine;
let H = null, $page = null, $play = null, $pill = null, $over = null;
let onGames = false, sub = "";
let cur = null;        /* the table this phone is at: {t, by, at, n, mine, one, hostOne} */
let st = {};           /* where the round is: place in the cards, phase, who tapped what. st.r counts the changes to each part */
let ui = {};           /* what only this screen needs: an open sheet, whose turn to peek, a running timer */
const ui0 = {};        /* the same, but not tied to one table */
const draft = {};      /* choices on a game's start screen */
const FRESH = 6 * 3600e3;
const COLS = ["#A5432A", "#4E3628", "#5A1822", "#3E5A86", "#2F6B5A", "#86581C"];

const esc = s => H.esc(s);
const store = { get: (k, d) => H.ls.get("g-" + k, d), set: (k, v) => H.ls.set("g-" + k, v) };
const now = () => Date.now();
const sleep = ms => new Promise(r => setTimeout(r, ms));
const plural = (n, w, ws) => `${n} ${n === 1 ? w : ws || w + "s"}`;
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const game = id => H.games.find(g => g.id === id) || { id, n: id, c: "g1", d: "" };
const go = s => { const h = "#games" + (s ? "/" + s : ""); if (location.hash === h) render(); else location.hash = h; };
const swap = s => location.replace("#games" + (s ? "/" + s : ""));

/* ---------- people ---------- */
const localGuests = () => store.get("guests", []);
function people() { const base = H.people(), have = new Set(base.map(p => p.id)); return base.concat(localGuests().filter(g => !have.has(g.id)).map((g, i) => ({ id: g.id, n: g.n, c: COLS[i % COLS.length], local: true }))); }
const P = id => people().find(p => p.id === id) || { id, n: String(id || "Someone").replace(/^~/, ""), c: "#4E3628" };
const nameOf = id => P(id).n;
const dot = (id, sz = 30) => { const p = P(id); return `<span class="dot" style="background:${esc(p.c)};width:${sz}px;height:${sz}px;font-size:${Math.round(sz * .45)}px" aria-hidden="true">${esc((p.n[0] || "?").toUpperCase())}</span>`; };
const listNames = ids => { const n = ids.map(nameOf); return n.length < 2 ? n.join("") : n.slice(0, -1).join(", ") + " and " + n[n.length - 1]; };
const rosterNow = () => E.makeRoster(H.crew.map(p => p.id), people().map(p => p.id));
const isHost = () => !!cur && (cur.mine || (!!H.me() && cur.by === H.me()));
/* who this phone is at the table: an id, "-" for watching, or null when we have to ask */
function iAm() {
  if (!cur) return null; const ids = cur.t.ids, me = H.me(), as = store.get("as", null);
  if (as && ids.includes(as)) return as;
  if (me && ids.includes(me)) return me;
  return store.get("watch", "") === cur.t.code ? "-" : null;
}

/* ---------- what each game says about itself ---------- */
const INFO = {
  wolf: { tag: "Secret roles. Something hunts at night.", pick: "Where does it happen?", go: "Deal the roles", unit: ["story", "stories"],
    how: ["Everyone gets a secret role on their own phone.", "For the night, one phone goes in the middle. It tells each role when to wake up and tap.", "By day, argue it out and vote one person out.", "The village wins when the wolves are gone. The wolves win when they match the villagers."] },
  imp: { tag: "Same word for everyone, except one.", pick: "What are the words about?", go: "Deal the words", unit: ["word pair", "word pairs"],
    how: ["Everyone gets the same secret word. One person gets something else.", "Take turns giving one clue about your word. Go round twice.", "Count to three and point at the odd one out.", "Caught? The impostor gets one last guess at the word."] },
  kepo: { tag: "Answer in secret. Guess who wrote what.", pick: "What are the questions about?", go: "Hand out the questions", unit: ["question", "questions"],
    how: ["Everyone answers the same few questions, each on their own phone.", "The answers come up one at a time, with no names.", "Guess out loud who wrote it. The writer bluffs along.", "Hold to see the writer, then tap who guessed right."] },
  deep: { tag: "Question cards, from light to honest.", pick: "What do you want to talk about?", go: "Deal the cards", unit: ["question", "questions"],
    how: ["Three levels: warm-up, closer, real talk.", "The card says whose turn it is. They answer, and anyone may add to it.", "Everyone can swap one card they'd rather not answer.", "The last card is for all of you."] },
  likely: { tag: "Read the card. Three, two, one, point!", pick: "What kind of cards?", go: "Deal the cards", unit: ["card", "cards"],
    how: ["The card says who reads it out.", "Count to three, then everybody points at someone.", "Tap who got the most fingers.", "At the end you see who collected the most."] },
  tod: { tag: "Kind truths and harmless dares.", pick: "What kind of truths and dares?", go: "Start the round", unit: ["card", "cards"],
    how: ["The card says whose turn it is.", "They choose truth or dare before they see it.", "Everyone may swap one card. Chickening out gets counted.", "Nothing that breaks the flat or anybody's heart."] },
  heads: { tag: "Guess the word on your forehead.", pick: "What kind of words?", go: "Start", unit: ["word", "words"],
    how: ["Take turns. Hold the phone on your forehead, screen towards your friends.", "They describe the word without saying it.", "Tilt the phone down when you get it, up to pass. Tapping works too.", "Whoever gets the most words wins."] }
};
const OPT_UI = {
  wolf: [{ k: "w", label: "Werewolves", pick: ["1", "2", "3"], cap: "More werewolves need more players: two from six, three from eight." }, { k: "seer", label: "Seer", pick: ["Off", "On"], hint: ["", "Learns the truth about one person each night."] },
    { k: "doc", label: "Healer", pick: ["Off", "On"], hint: ["", "Keeps one person safe each night."] }, { k: "hunt", label: "Hunter", pick: ["Off", "On"], hint: ["", "Takes someone along when they go."] }],
  imp: [{ k: "mode", label: "The impostor gets", pick: ["A close word", "Only the theme", "Nothing"],
    hint: ["Nobody knows who the odd one out is, not even them.", "They know they're the impostor, and what the words are about.", "They know they're the impostor and nothing else. The hard one."] },
    { k: "n", label: "Impostors", pick: ["1", "2"], hint: ["", "Two odd ones out. They win or lose together."], cap: "Two impostors need six players or more." }],
  kepo: [{ k: "len", label: "Questions each", pick: ["2", "3", "5"] }],
  deep: [{ k: "len", label: "How long", pick: ["Short", "Medium", "Long"], hint: ["10 cards, about 20 minutes.", "16 cards, about 40 minutes.", "22 cards. Make tea first."] }],
  likely: [{ k: "len", label: "Cards", pick: ["10", "15", "25"] }],
  tod: [{ k: "len", label: "Turns each", pick: ["2", "3", "5"] }],
  heads: [{ k: "act", label: "How", pick: ["On your forehead", "Act it out"], hint: ["You can't see the word. The others describe it.", "Only you see the word. Act it out without a sound."] },
    { k: "sec", label: "Seconds a turn", pick: ["45", "60", "90"] }]
};

/* ---------- cards this phone has shown ---------- */
const seenAll = () => store.get("seen", { n: 0, g: {} });
const marked = new Set();
function markSeen(g, texts, key) {
  if (key) { if (marked.has(key)) return; marked.add(key); }
  const s = seenAll(); s.g[g] = s.g[g] || {};
  for (const x of texts) if (x) s.g[g][E.hashOf(x)] = ++s.n;
  store.set("seen", s);
}
/* every card of the chosen themes, for counting */
function cardsIn(g, themes) {
  if (g === "wolf") return themes.map(i => ({ x: E.themesOf(g)[i].id }));
  if (g === "tod") return E.pool(g, themes, "truth").concat(E.pool(g, themes, "dare"));
  if (g === "deep") return [0, 1, 2].flatMap(l => E.pool(g, themes, l));
  return E.pool(g, themes);
}

/* ---------- the table ---------- */
const saveSt = () => { if (cur) store.set("st", { code: cur.t.code, st }); };
const saveCur = () => store.set("cur", cur ? { code: cur.t.code, by: cur.by, at: cur.at, n: cur.n, mine: cur.mine, one: cur.one, hostOne: cur.hostOne } : null);
function setCur(t, info) {
  cur = { t, by: info.by || "", at: info.at || now(), n: info.n | 0, mine: !!info.mine, one: !!info.one, hostOne: !!info.hostOne };
  st = info.st && typeof info.st === "object" ? { ...info.st } : {}; ui = {};
  closeOver(); saveCur(); saveSt();
  if (t.game === "imp") markSeen("imp", [E.impDeal(t).pair]);
}
function dropCur() { cur = null; st = {}; ui = {}; closeOver(); saveCur(); }
const canShare = () => !!cur && (cur.mine || store.get("remote", "") === cur.t.code);
let pushT = 0, pushTry = 0;
function push(soon) { if (!canShare()) return; clearTimeout(pushT); pushT = setTimeout(doPush, soon ? 0 : 220); }
function doPush() {
  if (!canShare()) return;
  const t = cur.t, roles = {}; t.ids.forEach(id => roles[id] = "in");
  const d = { game: t.game, round: cur.at, roles, by: cur.by, at: cur.at, meta: { code: t.code, v: DECKS.v, n: cur.n, one: (cur.mine ? cur.one : cur.hostOne) ? 1 : 0, st } };
  heard(t.code, cur.n);
  Promise.resolve().then(() => H.setDeal(d)).then(() => { pushTry = 0; }, () => { if (++pushTry < 5) { clearTimeout(pushT); pushT = setTimeout(doPush, 2500); } });
}
/* the newest table this phone has heard of: its code and its number. Tables are numbered 1, 2, 3… as they are dealt,
   so every phone agrees which one is newer without comparing clocks. */
const heardOf = () => ({ code: store.get("remote", ""), n: store.get("rn", 0) | 0 });
const heard = (code, n) => { store.set("remote", code); store.set("rn", n | 0); };
/* change where the round is; E.mergeState explains how phones agree */
function bump(p) { st = E.bumped(st, p); }
function setSt(patch) { for (const [k, v] of Object.entries(patch)) { st[k] = v; bump(k); } saveSt(); push(); render(); }
function setIn(map, key, v) { st[map] = { ...(st[map] || {}), [key]: v }; bump(map + "." + key); saveSt(); push(); render(); }
function mergeIn(rst) {
  const m = E.mergeState(st, rst), changed = !same(m.st, st);
  st = m.st;
  if (changed) saveSt();
  if (m.redo) push();
  if (st.end && cur) { const who = cur.by && cur.by !== H.me() ? nameOf(cur.by) : ""; dropCur(); if (who) H.toast(`${who} ended the game`); if (onGames && sub === "table") swap(""); }
  return changed;
}
/* the table in the shared sheet: join a new one, or catch up with the one we're at */
function syncIn() {
  const d = H.deal(), m = d && d.meta;
  if (!m || typeof m.code !== "string" || !m.v) {
    /* A phone that still has yesterday's app open has dealt a round its own way. It can't read our tables and we can't
       read its, so say who needs to reopen the app, and put the table from this phone back in the sheet. */
    if (d && typeof d.at === "number" && now() - d.at < 10 * 60e3 && ui0.oldSeen !== d.at) { ui0.oldSeen = d.at; if (d.by && d.by !== H.me()) H.toast(`${nameOf(d.by)}’s app is an older version. Ask them to close it and open it again.`); }
    if (d && cur && cur.mine && now() - cur.at < FRESH) push();
    return;
  }
  const n = m.n | 0, last = heardOf();
  if (m.code === last.code) {
    if (cur && cur.t.code === m.code) {
      if (cur.by !== d.by || cur.hostOne !== !!m.one) { cur.by = d.by || cur.by; cur.hostOne = !!m.one; saveCur(); }
      mergeIn(m.st);
    }
    return;
  }
  const dead = !!(m.st && m.st.end) || now() - (d.at || 0) > FRESH, older = n < last.n || (n === last.n && m.code < last.code);
  if (cur && cur.mine && cur.t.code !== m.code && (dead || older)) {
    /* the sheet shows a finished table, or an earlier one whose last word arrived late. The table dealt on this phone is the one that's on: say so again. */
    if (cur.n <= n) { cur.n = n + 1; saveCur(); }
    return push();
  }
  if (older) { if (cur && cur.t.code === last.code) push(); return; }
  if (dead) return heard(m.code, n);
  if (m.v !== DECKS.v) { ui0.stale = { by: d.by, code: m.code }; return; }
  const r = E.decode(m.code, rosterNow());
  if (!r.t) { ui0.unread = { by: d.by, code: m.code, one: !!m.one }; return; } /* perhaps a guest this phone hasn't heard of yet: try again when the list of people updates */
  heard(m.code, n); ui0.stale = ui0.unread = null;
  if (cur && cur.t.code === m.code) { cur.by = d.by || cur.by; cur.n = n; cur.hostOne = !!m.one; saveCur(); mergeIn(m.st); return; }
  adopt(r.t, d);
}
function adopt(t, d) {
  const inPlay = onGames && sub === "table" && !!cur, mine = !!d.by && d.by === H.me();
  setCur(t, { by: d.by, at: d.at, n: d.meta.n, st: d.meta.st, hostOne: !!d.meta.one, mine });
  if (mine) return;
  const who = nameOf(d.by), g = game(t.game).n;
  if (inPlay) H.toast(`${who} dealt a new round`);
  else if (onGames && sub === "join") swap("table");
  else if (!cur.hostOne) { ui0.invite = t.code; if (onGames) H.toast(`${who} started ${g}`); } /* in Games a card at the top offers it; on the other tabs the invitation does */
}
/* the live table in the sheet when this phone isn't at it */
function remoteTable() {
  const d = H.deal(), m = d && d.meta;
  if (!m || typeof m.code !== "string" || !m.v || (m.st && m.st.end) || now() - (d.at || 0) > FRESH) return null;
  if (cur && cur.t.code === m.code) return null;
  if (m.v !== DECKS.v) return { by: d.by, stale: true };
  const r = E.decode(m.code, rosterNow());
  return r.t ? { by: d.by, t: r.t, one: !!m.one, code: m.code } : { by: d.by, unread: true, one: !!m.one };
}
function joinCode(str) {
  const r = E.decode(str, rosterNow());
  if (!r.t) {
    H.toast(r.err === "short" ? "A table code has at least 8 digits" : r.err === "guest" ? "That table has a guest this phone doesn't know yet. Check the digits, or sign in so it can catch up."
      : "That code doesn't fit. Check the digits. If they're right, close the app and open it again so both phones have the same cards.");
    return false;
  }
  const d = H.deal(), m = d && d.meta, live = m && m.code === r.t.code;
  setCur(r.t, live ? { by: d.by, at: d.at, n: m.n, st: m.st, hostOne: !!m.one } : { by: "", at: now() });
  if (live) heard(r.t.code, m.n);
  return true;
}
/* start a table from this phone: pick the freshest cards, make the code, tell the others */
function deal(cfg, one) {
  const R = rosterNow(), s = seenAll(), seed = E.pickSeed(cfg, R, s.g[cfg.game] || {}, s.n);
  const t = E.makeTable({ ...cfg, seed }, R); t.code = E.encode(t, R);
  const d = H.deal(), inSheet = d && d.meta ? d.meta.n | 0 : 0;
  setCur(t, { by: H.me() || "", at: now(), n: Math.max(heardOf().n, inSheet) + 1, mine: true, one, hostOne: one });
  store.set("players", t.ids); ui0.invite = null;
  doPush();
}
function nextRound() { if (!cur) return; const t = cur.t; deal({ game: t.game, ids: t.ids, opts: t.opts, themes: t.all ? [] : t.themes }, cur.one); render(); }
function saveResult(meta) {
  if (!cur) return; const id = "r" + cur.t.code, log = H.log() || [];
  if (log.some(d => d && d.id === id)) return;
  H.setLog(id, { game: cur.t.game, meta, who: H.me() || cur.by || "", at: now() });
  /* scores are for tonight. A few results from earlier nights are cleared with each new one, so the shared sheet stays small and quick to read. */
  const cut = now() - 36 * 3600e3;
  log.filter(d => d && /^r\d+$/.test(d.id) && d.at < cut && d.meta && d.meta.pts).slice(0, 4).forEach(d => H.dropLog(d.id));
}
function tonight(g) {
  const cut = now() - 18 * 3600e3, tot = {}; let rounds = 0;
  for (const d of H.log() || []) { if (!d || d.game !== g || !(d.at > cut) || !d.meta || !d.meta.pts) continue; rounds++; for (const [id, n] of Object.entries(d.meta.pts)) tot[id] = (tot[id] || 0) + (+n || 0); }
  return { rounds, rows: Object.entries(tot).sort((a, b) => b[1] - a[1]) };
}

/* ---------- start screen choices ---------- */
function draftOf(g) {
  if (!draft[g]) { const d = (store.get("draft", {}) || {})[g] || {}, n = E.themesOf(g).length; draft[g] = { ids: null, themes: (d.themes || []).filter(i => i >= 0 && i < n), opts: { ...E.DEF[g], ...(d.opts || {}) }, one: !!d.one }; }
  const d = draft[g], all = people().map(p => p.id);
  if (!d.ids) d.ids = store.get("players", null) || H.crew.map(p => p.id);
  d.ids = d.ids.filter(id => all.includes(id));
  return d;
}
function keepDraft(g) { const all = store.get("draft", {}) || {}, d = draft[g]; all[g] = { themes: d.themes, opts: d.opts, one: d.one }; store.set("draft", all); store.set("players", d.ids); }

/* ---------- drawing ---------- */
/* swap a screen's HTML only when it changed, and keep what someone is typing, where they are and how far they scrolled */
/* Put new HTML on the page by changing only what differs. A field someone is typing in keeps its keyboard, a secret card
   being held stays open, a list doesn't jump, and nothing flickers when a friend's tap arrives. */
function morph(a, b) {
  if (a.tagName === "CANVAS") return; /* the QR code is drawn once; its size is set by the drawing */
  if (a.tagName === "INPUT" || a.tagName === "TEXTAREA") { const nv = b.getAttribute("value") || ""; if (nv !== (a.getAttribute("value") || "") && a !== document.activeElement) a.value = nv; }
  for (const { name } of [...a.attributes]) if (!b.hasAttribute(name)) a.removeAttribute(name);
  for (const { name, value } of [...b.attributes]) {
    const v = name === "class" && a.hasAttribute("data-peek") && a.classList.contains("open") ? value + " open" : value;
    if (a.getAttribute(name) !== v) a.setAttribute(name, v);
  }
  morphKids(a, b);
}
function morphKids(a, b) {
  const ac = [...a.childNodes], bc = [...b.childNodes];
  const alike = ac.length === bc.length && ac.every((x, i) => { const y = bc[i]; return x.nodeType === y.nodeType && (x.nodeType !== 1 || (x.tagName === y.tagName && x.id === y.id && (x.dataset.key || "") === (y.dataset.key || ""))); });
  if (!alike) return a.replaceChildren(...bc);
  ac.forEach((x, i) => { if (x.nodeType === 1) morph(x, bc[i]); else if (x.nodeValue !== bc[i].nodeValue) x.nodeValue = bc[i].nodeValue; });
}
function paint(el, html) {
  if (el._h === html) return false;
  const keep = new Map(); el.querySelectorAll("input[id],textarea[id]").forEach(i => keep.set(i.id, { node: i, v: i.value, own: i.dataset.own || "" }));
  const act = document.activeElement, aid = act && el.contains(act) ? act.id : "", sel = aid && act.selectionStart != null ? [act.selectionStart, act.selectionEnd] : null;
  const sc = el.querySelector("[data-scroll]"), top = sc ? sc.scrollTop : 0, was = el._k;
  const tpl = document.createElement("template"); tpl.innerHTML = html;
  morphKids(el, tpl.content); el._h = html;
  /* a field that had to be rebuilt keeps what was typed in it, and the cursor */
  for (const [id, k] of keep) { const i = el.querySelector("#" + id); if (i && i !== k.node && (i.dataset.own || "") === k.own && k.v) i.value = k.v; }
  if (aid) { const i = el.querySelector("#" + aid); if (i && i !== document.activeElement) { i.focus({ preventScroll: true }); if (sel) try { i.setSelectionRange(sel[0], sel[1]); } catch (e) {} } }
  const keyEl = el.querySelector("[data-key]"), sc2 = el.querySelector("[data-scroll]"); el._k = keyEl ? keyEl.dataset.key : "";
  if (el._k !== was) { if (keyEl) keyEl.classList.add("fresh"); if (sc2) sc2.scrollTop = 0; } else if (sc2 && sc2 !== sc) sc2.scrollTop = top;
  return true;
}
const ACT = {}, FORM = {};
function listen(el) {
  el.addEventListener("click", e => { const b = e.target.closest("[data-a]"); if (!b || !el.contains(b) || b.disabled) return; e.preventDefault(); const f = ACT[b.dataset.a]; if (f) { lastTouch = now(); f(b.dataset.v, b); } });
  el.addEventListener("submit", e => { const f = FORM[e.target.dataset.form]; if (f) { e.preventDefault(); f(e.target); } });
  /* press and hold to see a secret card; letting go hides it again */
  el.addEventListener("pointerdown", e => { const p = e.target.closest("[data-peek]"); if (!p) return; e.preventDefault(); p.classList.add("open"); ui.peeked = true; });
  el.addEventListener("contextmenu", e => { if (e.target.closest("[data-peek]")) e.preventDefault(); });
  el.addEventListener("keydown", e => { const p = e.target.closest && e.target.closest("[data-peek]"); if (p && (e.key === " " || e.key === "Enter")) { e.preventDefault(); p.classList.add("open"); } });
  el.addEventListener("keyup", e => { const p = e.target.closest && e.target.closest("[data-peek]"); if (p) p.classList.remove("open"); });
}
const shutPeeks = () => document.querySelectorAll("[data-peek].open").forEach(p => p.classList.remove("open"));
let lastTouch = 0;

function render() {
  if (!H || !$page) return;
  const play = onGames && sub === "table" && !!cur;
  document.body.classList.toggle("in-play", play);
  $play.hidden = !play;
  if (play) { $play.className = "gp " + game(cur.t.game).c; if (paint($play, playHTML())) afterPlay(); }
  else if (onGames) paint($page, sub === "join" ? joinHTML() : sub.startsWith("new/") ? setupHTML(sub.slice(4)) : homeHTML());
  pill(); pace(); awake();
}
/* The screen stays on while this phone is the one the whole table is looking at: a turn of Heads up, the night in
   Werewolf, a phone being passed round, a running timer. A phone in your own hand may sleep as usual. */
let wakeL = null, wakeAsk = false;
function awake() {
  const want = !document.hidden && (!!HU || !!W || (!!cur && onGames && sub === "table" && (cur.one || !!ui.timer)));
  if (!want) { if (wakeL) { const w = wakeL; wakeL = null; w.release().catch(() => {}); } return; }
  if (wakeL || wakeAsk || !navigator.wakeLock) return;
  wakeAsk = true;
  navigator.wakeLock.request("screen").then(w => { wakeAsk = false; wakeL = w; w.addEventListener("release", () => { if (wakeL === w) wakeL = null; }); awake(); }, () => { wakeAsk = false; });
}
/* ask the sheet more often while a game is on screen, and go back to the slow beat when it isn't */
function pace() { const busy = onGames && !document.hidden && H.synced() && now() - Math.max(lastTouch, cur ? cur.at : 0, ui0.woke || 0) < 40 * 60e3; H.pace(busy ? 3000 : 7000); }
/* a small invitation on the other tabs when a friend starts a game */
function pill() {
  const on = !!cur && ui0.invite === cur.t.code && !onGames && iAm() !== "-" && now() - cur.at < 20 * 60e3;
  $pill.hidden = !on;
  if (on) paint($pill, `<span>${dot(cur.by, 26)}<span><b>${esc(nameOf(cur.by))}</b> started ${esc(game(cur.t.game).n)}</span></span><a class="gb sm" href="#games/table">Join</a><button data-a="noPill" aria-label="Not now">×</button>`);
}
ACT.noPill = () => { ui0.invite = null; render(); };

/* ---------- Games: the first screen ---------- */
const SHOW = ["imp", "likely", "heads", "tod", "kepo", "deep", "wolf"];
function liveCard() {
  const art = id => `<span class="gart" aria-hidden="true">${H.art[id] || ""}</span>`;
  if (cur) {
    const t = cur.t, g = game(t.game), host = cur.by ? nameOf(cur.by) : "", mine = isHost();
    return `<a class="gl-live ${g.c}" href="#games/table">${art(t.game)}<span class="gl-txt"><span class="gl-k">${mine ? "Your table is on" : host ? esc(host) + "’s table is on" : "You’re at a table"}</span><b>${esc(g.n)}</b><span>${esc(E.themeLabel(t))} · ${t.ids.length} playing</span></span><span class="gb sm">${mine || ui0.invite !== t.code ? "Back to it" : "Join"}</span></a>`;
  }
  const r = remoteTable(); if (!r) return "";
  const who = esc(nameOf(r.by));
  if (r.stale) return `<div class="card gl-note"><b>${who} started a game with newer cards</b><span class="muted">Reload to get them, then you can join.</span><button class="btn" data-a="reload">Reload the app</button></div>`;
  if (r.unread) return r.one ? "" : `<div class="card gl-note"><b>${who} started a game</b><span class="muted">This phone doesn’t know everyone at that table yet. Give it a moment, or type the table code.</span></div>`;
  const g = game(r.t.game);
  return `<button class="gl-live ${g.c}" data-a="joinLive">${art(r.t.game)}<span class="gl-txt"><span class="gl-k">${who}’s table is on</span><b>${esc(g.n)}</b><span>${esc(E.themeLabel(r.t))} · ${r.t.ids.length} playing${r.one ? " · one phone" : ""}</span></span><span class="gb sm">Join</span></button>`;
}
function tonightHTML() {
  const parts = [];
  for (const id of SHOW) { const t = tonight(id); if (!t.rounds) continue;
    parts.push(`<div class="gt-row"><b>${esc(game(id).n)}</b><span class="muted small">${plural(t.rounds, "round")}</span><div class="gt-who">${t.rows.filter(r => r[1] > 0).slice(0, 6).map(([p, n]) => `<span>${dot(p, 22)}${esc(nameOf(p))} <b>${n}</b></span>`).join("")}</div></div>`); }
  return parts.length ? `<div class="card gt"><h3>Tonight’s scores</h3>${parts.join("")}</div>` : "";
}
function homeHTML() {
  const tiles = SHOW.map(id => { const g = game(id), n = E.themesOf(id).length; return `<a class="gz-tile ${g.c}" href="#games/new/${id}"><span class="gart" aria-hidden="true">${H.art[id] || ""}</span><b>${esc(g.n)}</b><span>${esc(INFO[id].tag)}</span><i>${E.MINP[id]}+ players · ${n} ${id === "wolf" ? "places" : "themes"}</i></a>`; }).join("");
  return `<div class="gz" data-key="home">${liveCard()}
  <div class="gz-head"><div><h2>Game night</h2><p class="muted">One of you picks a game and starts it. Everyone else taps Join.</p></div><a class="btn green gz-join" href="#games/join">Join a game</a></div>
  <div class="gz-grid">${tiles}</div>${tonightHTML()}</div>`;
}
ACT.reload = () => location.reload();
ACT.gate = () => H.gate();
ACT.joinLive = () => { const r = remoteTable(); if (r && r.code && joinCode(r.code)) { if (onGames && sub === "table") render(); else go("table"); } };

/* ---------- Join ---------- */
function joinHTML() {
  const live = liveCard(), synced = H.synced();
  return `<div class="gz" data-key="join"><a class="gz-back" href="#games">‹ Games</a><h2>Join a game</h2>
  ${live || `<div class="card gj-wait">${synced ? `<span class="gj-dots" aria-hidden="true"><i></i><i></i><i></i></span><b>Waiting for someone to start</b><span class="muted">Keep this open. When a friend starts a game, it opens here by itself.</span>`
    : `<b>This phone isn’t connected to the group yet</b><span class="muted">Sign in with the group passcode and games open by themselves. Or type the table code below.</span><button class="btn" data-a="gate">Sign in</button>`}</div>`}
  <form class="card gj-code" data-form="code"><label for="gCode"><b>${live ? "Different table?" : "Or type the table code"}</b><span class="muted small">It’s on the starter’s screen: tap “Table” at the top.</span></label>
  <div class="gj-row"><input id="gCode" data-own="code" type="text" inputmode="numeric" autocomplete="off" maxlength="40" placeholder="1234 5678" aria-label="Table code"><button class="btn">Join</button></div></form></div>`;
}
FORM.code = f => { const i = f.querySelector("input"); if (joinCode(i.value)) { i.value = ""; swap("table"); } };

/* ---------- Start a game: players, themes, options ---------- */
const setupGame = () => { const g = sub.startsWith("new/") ? sub.slice(4) : ""; return E.ORDER.includes(g) ? g : ""; };
const optCap = (g, k, n) => g === "imp" && k === "n" ? (n >= 6 ? 1 : 0) : g === "wolf" && k === "w" ? Math.max(1, Math.floor((n - 2) / 2)) - 1 : 99;
function setupHTML(g) {
  if (!E.ORDER.includes(g)) return homeHTML();
  const G = game(g), I = INFO[g], d = draftOf(g), themes = E.themesOf(g), n = d.ids.length, min = E.MINP[g];
  const sel = d.themes.length ? d.themes : themes.map((_, i) => i), cards = cardsIn(g, sel), seen = seenAll().g[g] || {}, fresh = cards.filter(c => !seen[E.hashOf(c.x)]).length;
  const label = d.themes.length ? E.themeLabel({ game: g, themes: d.themes, all: false }) : g === "wolf" ? "Any place" : "Mix of everything";
  const count = g === "wolf" ? "" : ` · ${plural(cards.length, I.unit[0], I.unit[1])}${fresh === cards.length ? "" : fresh ? `, ${fresh} new to you` : ", all seen before"}`;
  const hasLocal = d.ids.some(id => id[0] === "~"), one = g !== "heads" && (d.one || hasLocal);
  const groups = [...new Set((g === "tod" ? ["About each other"] : []).concat(themes.map(t => t.g || "")))];
  const grid = groups.map(gr => `${gr ? `<h4 class="gs-gr">${esc(gr)}</h4>` : ""}<div class="gs-themes">${themes.map((t, i) => (t.g || "") !== gr ? "" : `<button class="th" data-a="theme" data-v="${i}" aria-pressed="${d.themes.includes(i)}"><span class="e" aria-hidden="true">${t.e}</span><b>${esc(t.n)}</b><span>${esc(t.d)}</span></button>`).join("")}</div>`).join("");
  const opts = OPT_UI[g].map(o => { const cap = optCap(g, o.k, n), v = Math.min(d.opts[o.k] | 0, cap);
    const hint = cap < o.pick.length - 1 && o.cap ? o.cap : (o.hint && o.hint[v]) || ""; /* a choice that is switched off says why */
    return `<div class="gs-opt"><span class="gs-ol">${esc(o.label)}</span><div class="seg" role="group" aria-label="${esc(o.label)}">${o.pick.map((p, i) => `<button data-a="opt" data-v="${o.k}:${i}" aria-pressed="${v === i}"${i > cap ? " disabled" : ""}>${esc(p)}</button>`).join("")}</div>${hint ? `<span class="muted small">${esc(hint)}</span>` : ""}</div>`; }).join("");
  const how = !(store.get("how", []) || []).includes(g);
  const short = g === "tod" && Math.min(E.pool(g, sel, "truth").length, E.pool(g, sel, "dare").length) < n * E.LEN.tod[d.opts.len] ? "A small pack for this many turns, so some cards will come round twice. Add a theme for more."
    : g === "heads" && cards.length < n * 12 ? "A small pack for this many players, so words will come round again. Add a theme for more." : "";
  const live = cur && !cur.mine || !cur && remoteTable() ? liveCard() : "";
  return `<div class="gs" data-key="new-${g}"><a class="gz-back" href="#games">‹ Games</a>${live}
  <div class="gs-hero ${G.c}"><span class="gart" aria-hidden="true">${H.art[g] || ""}</span><div><h2>${esc(G.n)}</h2><p>${esc(I.tag)}</p></div>
   <button class="gs-howb" data-a="how" aria-expanded="${how}">How to play <span aria-hidden="true">${how ? "▴" : "▾"}</span></button>${how ? `<ol class="gs-how">${I.how.map(s => `<li>${esc(s)}</li>`).join("")}</ol>` : ""}</div>
  <section class="gs-step"><h3>Who’s playing? <small>${n} of you</small></h3>
   <div class="gs-ppl">${people().map(p => `<button class="chip" data-a="who" data-v="${esc(p.id)}" aria-pressed="${d.ids.includes(p.id)}">${dot(p.id, 22)}${esc(p.n)}${p.local ? ` <small>no app</small>` : ""}</button>`).join("")}<button class="chip add" data-a="addGuest" aria-expanded="${!!ui0.adding}">+ Someone else</button></div>
   ${ui0.adding ? `<form class="gs-add" data-form="guest"><input id="gGuest" data-own="guest" type="text" maxlength="16" placeholder="Their name" autocomplete="off" aria-label="Name"><button class="btn">Add</button></form><span class="muted small">For a friend without the app. They play when you pass this phone round.${localGuests().length ? ` <button class="lnk" data-a="clearGuests">Remove the guests</button>` : ""}</span>` : ""}
   ${n < min ? `<span class="gs-warn">${esc(G.n)} needs at least ${min} players.</span>` : ""}</section>
  <section class="gs-step"><h3>${esc(I.pick)}</h3>
   <div class="gs-quick"><button class="chip" data-a="themeAll" aria-pressed="${!d.themes.length}">✨ ${g === "wolf" ? "Any place" : "Mix of everything"}</button><button class="chip" data-a="themeDice">🎲 Surprise me</button></div>
   ${grid}${short ? `<span class="gs-warn">${short}</span>` : ""}</section>
  <section class="gs-step"><h3>Options</h3>${opts}</section>
  ${g === "heads" ? "" : `<section class="gs-step"><h3>How are you playing?</h3><div class="seg" role="group" aria-label="How are you playing?"><button data-a="one" data-v="0" aria-pressed="${!one}"${hasLocal ? " disabled" : ""}>Everyone’s own phone</button><button data-a="one" data-v="1" aria-pressed="${one}">Pass one phone round</button></div>
   <span class="muted small">${one ? (hasLocal ? "A guest without the app is playing, so this phone gets passed round. " : "") + "Only this phone is needed. It says who to hand it to." : "You each read your own card on your own phone. The others tap Join a game."}</span></section>`}
  <div class="gs-go"><div class="gs-sum"><b>${plural(n, "player")}${one ? " · one phone" : ""}</b><span>${esc(label)}${count}</span></div><button class="btn red" data-a="start"${n < min || ui0.starting ? " disabled" : ""}>${ui0.starting ? "Starting…" : esc(I.go)}</button></div>
  ${ui0.clash && cur ? `<div class="gs-clash" role="dialog" aria-label="Someone else started"><div class="card"><b>${esc(nameOf(cur.by))} just started ${esc(game(cur.t.game).n)}</b><span class="muted">Two tables at once is how everyone gets lost. Join theirs?</span><a class="btn green" href="#games/table" data-a="clashJoin">Join ${esc(nameOf(cur.by))}’s game</a><button class="btn ghost" data-a="clashMine">Start mine instead</button></div></div>` : ""}</div>`;
}
const edit = f => { const g = setupGame(); if (!g) return; f(draftOf(g), g); keepDraft(g); render(); };
ACT.who = id => edit(d => { d.ids = d.ids.includes(id) ? d.ids.filter(x => x !== id) : d.ids.concat(id); });
ACT.theme = v => edit((d, g) => { const i = +v; d.themes = d.themes.includes(i) ? d.themes.filter(x => x !== i) : d.themes.concat(i).sort((a, b) => a - b); if (d.themes.length >= E.themesOf(g).length) d.themes = []; });
ACT.themeAll = () => edit(d => { d.themes = []; });
ACT.themeDice = () => edit((d, g) => { const n = E.themesOf(g).length, k = g === "wolf" ? 1 : 2 + Math.floor(Math.random() * 2); d.themes = E.shuffled(Array.from({ length: n }, (_, i) => i), Math.random).slice(0, k).sort((a, b) => a - b); });
ACT.opt = v => edit(d => { const [k, i] = v.split(":"); d.opts[k] = +i; });
ACT.one = v => edit(d => { d.one = v === "1"; });
ACT.how = () => { const g = setupGame(), seen = store.get("how", []) || []; store.set("how", seen.includes(g) ? seen.filter(x => x !== g) : seen.concat(g)); render(); };
ACT.addGuest = () => { ui0.adding = !ui0.adding; render(); if (ui0.adding) { const i = document.getElementById("gGuest"); if (i) i.focus(); } };
ACT.clearGuests = () => { store.set("guests", []); edit(d => { d.ids = d.ids.filter(id => id[0] !== "~"); }); };
FORM.guest = f => {
  const i = f.querySelector("input"), n = i.value.trim().replace(/\s+/g, " ").slice(0, 16); if (!n) return;
  const list = localGuests(), id = "~" + (n.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "guest" + (list.length + 1));
  if (people().some(p => p.n.toLowerCase() === n.toLowerCase())) { H.toast(n + " is already on the list"); return; }
  if (list.length >= 8) { H.toast("That's a full house already"); return; }
  store.set("guests", list.concat({ id, n })); i.value = ""; ui0.adding = false;
  edit(d => { if (!d.ids.includes(id)) d.ids.push(id); });
};
ACT.start = async () => {
  const g = setupGame(); if (!g || ui0.starting) return; const d = draftOf(g);
  if (d.ids.length < E.MINP[g]) return H.toast(`${game(g).n} needs at least ${E.MINP[g]} players`);
  keepDraft(g);
  const one = g !== "heads" && (d.one || d.ids.some(id => id[0] === "~"));
  if (H.synced() && !one) { /* look once more before dealing: two people starting at the same moment is how a table splits */
    const had = cur ? cur.t.code : ""; ui0.starting = true; render();
    await Promise.race([Promise.resolve().then(() => H.refresh()).catch(() => {}), sleep(2500)]);
    ui0.starting = false; syncIn();
    if (cur && !cur.mine && cur.t.code !== had && setupGame() === g) { ui0.clash = true; render(); return; }
    if (setupGame() !== g) return render();
  }
  begin(g);
};
function begin(g) { const d = draftOf(g); ui0.clash = false; deal({ game: g, ids: d.ids, opts: d.opts, themes: d.themes }, g !== "heads" && (d.one || d.ids.some(id => id[0] === "~"))); swap("table"); }
ACT.clashJoin = () => { ui0.clash = false; swap("table"); };
ACT.clashMine = () => { const g = setupGame(); if (g) begin(g); };

/* ====================================================================================================
   THE TABLE: one full screen for whatever is being played
   ==================================================================================================== */
const PLAY = {};
const btn = (a, label, cls = "", v) => `<button class="gb ${cls}" data-a="${a}"${v === undefined ? "" : ` data-v="${esc(v)}"`}${/\boff\b/.test(cls) ? " disabled" : ""}>${label}</button>`;
const progress = (i, n, word) => `<div class="gprog"><span>${word} ${Math.min(i + 1, n)} of ${n}</span><div role="progressbar" aria-valuemin="0" aria-valuemax="${n}" aria-valuenow="${i}"><i style="width:${Math.round(100 * (i + 1) / n)}%"></i></div></div>`;
const stepper = (i, n, next) => `<div class="gp-row">${i ? btn("pos", "‹", "alt sq", i - 1) : ""}${btn("pos", i + 1 >= n ? "Finish ›" : next || "Next card ›", "", i + 1)}</div>`;
const turnLine = (id, verb, mineTxt) => `<div class="gturn">${dot(id, 28)}<b>${id === iAm() && !cur.one ? esc(mineTxt) : esc(nameOf(id)) + " " + verb}</b></div>`;
const peek = (title, k, w, s, cls = "") => `<div class="peek ${cls}" data-peek tabindex="0" role="button" aria-label="${esc(title)}"><div class="shut"><span class="ring" aria-hidden="true">👆</span><b>${esc(title)}</b><span>Let go to hide it again</span></div><div class="show"><span class="k">${esc(k)}</span><b class="w">${w}</b>${s ? `<span class="s">${s}</span>` : ""}</div></div>`;
const watching = () => `<div class="gcard"><div class="k">You’re watching</div><div class="big sm">No card for you this round</div><p>Tap “Table” at the top if you want to play after all.</p></div>`;
const fmtTime = s => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
const handover = (id, i, ids) => `<div class="gcard hand" data-key="pass-${i}"><div class="k">${i ? "Now pass the phone to" : "Hand the phone to"}</div>${dot(id, 64)}<div class="big">${esc(nameOf(id))}</div><p>Everyone else looks away.</p></div><div class="gdots" aria-hidden="true">${ids.map((x, j) => `<i class="${j < i ? "on" : j === i ? "now" : ""}"></i>`).join("")}</div>`;
/* one phone going round the table: who gets it next, then their secret card */
function passFlow(cardFor) {
  const ids = cur.t.ids, i = ui.pass | 0; if (i >= ids.length) return null; const id = ids[i];
  if (!ui.passOpen) return { main: handover(id, i, ids), foot: btn("passOpen", `I’m ${esc(nameOf(id))}`) };
  return { main: `<div class="gstack" data-key="peek-${i}">${cardFor(id)}</div>`, foot: btn("passNext", i + 1 < ids.length ? "Seen it. Hide and pass on ›" : "Seen it. Hide ›") };
}
function nextFoot(label) {
  if (isHost()) return btn("again", label);
  return `<p class="gnote">${cur.by ? esc(nameOf(cur.by)) + " deals the next round." : "Whoever started deals the next round."}</p>${btn("again", "Deal from this phone instead", "alt sm")}`;
}
function playHTML() {
  const t = cur.t, g = game(t.game), me = iAm();
  const b = !cur.one && (me === null || ui.asking) ? whoHTML() : PLAY[t.game](t, me);
  return `<header class="gp-top"><button class="gp-x" data-a="exit" aria-label="Back to all games">‹</button><div class="gp-title"><b>${esc(g.n)}</b><span>${esc(t.game === "wolf" ? E.wolfDeal(t).place.n : E.themeLabel(t))}</span></div>
   <button class="gp-code" data-a="sheet" aria-haspopup="dialog"><span>Table</span><b>${t.code.length > 11 ? "Open ›" : E.fmtCode(t.code)}</b></button></header>
  <main class="gp-main" data-scroll>${b.main}</main><footer class="gp-foot">${b.foot || ""}</footer>${ui.sheet ? sheetHTML() : ""}${ui.mine ? mineHTML() : ""}`;
}
function whoHTML() {
  const t = cur.t, me = H.me();
  return { main: `<div class="gcard" data-key="who"><div class="k">${me && !t.ids.includes(me) ? `You’re signed in as ${esc(nameOf(me))}, who isn’t at this table` : "Before you look at your card"}</div><div class="big">Which one are you?</div></div>
    <div class="gwho">${t.ids.map(id => `<button class="gname" data-a="as" data-v="${esc(id)}">${dot(id, 34)}<b>${esc(nameOf(id))}</b></button>`).join("")}</div>`, foot: btn("watch", "I’m just watching", "alt") };
}
function sheetHTML() {
  const t = cur.t, me = iAm(), host = isHost(), link = location.origin + location.pathname + "#games/t/" + t.code;
  return `<div class="gsh" data-a="closeSheet"><div class="gsh-box" role="dialog" aria-label="This table" data-a="noop">
   <div class="gsh-head"><div><span class="k">Table code</span><b class="gsh-code${t.code.length > 11 ? " long" : ""}">${E.fmtCode(t.code)}</b></div><button class="gsh-x" data-a="closeSheet" aria-label="Close">×</button></div>
   <p class="muted small">${H.synced() ? "Friends who are signed in get this table by themselves when they tap Join a game. Anyone else can type the code or scan this." : "This phone isn’t connected to the group, so read the code out or let friends scan this."}</p>
   <canvas class="gsh-qr" id="gQR" width="1" height="1" data-link="${esc(link)}" role="img" aria-label="QR code that opens this table"></canvas>
   <div class="gsh-ppl">${t.ids.map(id => `<span class="${id === me ? "me" : ""}">${dot(id, 24)}${esc(nameOf(id))}${id === me ? " <small>you</small>" : id === cur.by ? " <small>started it</small>" : ""}</span>`).join("")}</div>
   ${cur.one ? "" : `<button class="lnk" data-a="reask">${me === "-" ? "You’re watching. Want to play after all?" : me ? `Not ${esc(nameOf(me))}? Change who you are` : "Choose who you are"}</button>`}
   ${t.game === "heads" ? "" : `<div class="seg" role="group" aria-label="How this phone plays"><button data-a="mode" data-v="0" aria-pressed="${!cur.one}">My own phone</button><button data-a="mode" data-v="1" aria-pressed="${cur.one}">Pass this phone round</button></div>`}
   <div class="gsh-acts"><button class="btn ${host ? "red" : "ghost"}" data-a="again">${host ? "New round, same settings" : "Deal a new round from this phone"}</button><button class="btn ghost" data-a="change">Change themes or players</button>
   ${host ? `<button class="btn ghost" data-a="end">End the game for everyone</button>` : `<button class="btn ghost" data-a="leave">Leave this table</button>`}</div></div></div>`;
}
function mineHTML() { const t = cur.t, me = iAm(); if (!me || me === "-") return ""; return `<div class="gsh mid" data-a="closeMine"><div class="gmine" data-a="noop">${t.game === "imp" ? impSecret(me, E.impDeal(t)) : wolfSecret(me, E.wolfDeal(t))}${btn("closeMine", "Done", "alt")}</div></div>`; }
let qrLib = null, tick = 0;
function afterPlay() {
  const c = $play.querySelector("#gQR");
  if (c) (qrLib || (qrLib = import("./vendor/qr/nano.js"))).then(m => { m.generate(c.dataset.link).toCanvas(c, { on: [43, 31, 24], off: [255, 252, 248], pad: 2 }); c.classList.add("on"); }).catch(() => { qrLib = null; c.hidden = true; });
}
ACT.noop = () => {};
ACT.exit = () => go("");
ACT.sheet = () => { ui.sheet = true; render(); };
ACT.closeSheet = () => { ui.sheet = false; render(); };
ACT.mine = () => { ui.mine = true; render(); };
ACT.closeMine = () => { ui.mine = false; render(); };
ACT.as = id => { store.set("as", id); store.set("watch", ""); ui.asking = false; render(); };
ACT.watch = () => { store.set("as", null); store.set("watch", cur.t.code); ui.asking = false; render(); };
ACT.reask = () => { ui.asking = true; ui.sheet = false; render(); };
ACT.mode = v => { cur.one = v === "1"; if (cur.mine) { cur.hostOne = cur.one; push(); } ui.pass = 0; ui.passOpen = false; saveCur(); render(); };
ACT.again = () => { nextRound(); };
ACT.change = () => { const t = cur.t; draft[t.game] = { ids: t.ids.slice(), themes: t.all ? [] : t.themes.slice(), opts: { ...t.opts }, one: cur.one }; go("new/" + t.game); };
ACT.leave = () => { dropCur(); swap(""); };
ACT.end = () => { if (!cur) return; st.end = 1; bump("end"); saveSt(); doPush(); dropCur(); swap(""); };
ACT.passOpen = () => { ui.passOpen = true; render(); };
ACT.passNext = () => { shutPeeks(); ui.pass = (ui.pass | 0) + 1; ui.passOpen = false; render(); };
ACT.ph = v => { ui.vote = null; ui.timer = null; setSt({ ph: +v, i: 0 }); };
ACT.pos = v => { const n = Math.max(0, +v), was = st.i | 0; setSt({ i: n }); if (n > was) roundDone(); };
ACT.fin = () => { setSt({ fin: 1 }); roundDone(); };
ACT.won = id => { const i = st.i | 0, w = (st.w || {})[i] || []; setIn("w", i, w.includes(id) ? w.filter(x => x !== id) : w.concat(id)); };
ACT.swapCard = () => { const t = cur.t, i = st.i | 0, c = E.plan(t)[i]; if (!c) return; const kind = t.game === "tod" ? (st.c || {})[i] : c.level;
  const n = 1 + Object.entries(st.s || {}).filter(([k]) => t.game === "tod" ? (st.c || {})[k] === kind : (E.plan(t)[k] || {}).level === kind).length; setIn("s", i, n); };

/* when the last card has gone by, keep the result so Tonight's scores can show it */
function roundDone() {
  if (!cur) return; const t = cur.t, g = t.game;
  if (g === "likely") { const P = E.plan(t); if ((st.i | 0) >= P.length || st.fin) saveResult({ pts: tally(t, i => (st.w || {})[i] || []) }); }
  else if (g === "kepo") { const pot = E.kepoPot(t, kepoWho()); if (pot.length && ((st.i | 0) >= pot.length || st.fin)) saveResult({ pts: tally(t, i => ((st.w || {})[i] || []).filter(id => pot[i] && id !== pot[i].id)) }); }
  else if (g === "heads") { if (st.fin) { const pts = {}; t.ids.forEach(id => pts[id] = ((st.sc || {})[id] || []).reduce((a, b) => a + b, 0)); saveResult({ pts }); } }
}
function tally(t, of) { const pts = {}; t.ids.forEach(id => pts[id] = 0); for (const i of Object.keys(st.w || {})) for (const id of of(+i)) if (id in pts) pts[id]++; return pts; }
const ranked = pts => Object.entries(pts).sort((a, b) => b[1] - a[1]);
const topOf = rows => rows.length && rows[0][1] > 0 ? rows.filter(r => r[1] === rows[0][1]).map(r => r[0]) : []; /* more than one when it's a tie */
const faces = ids => `<div class="gfaces">${ids.map(id => dot(id, ids.length > 1 ? 48 : 64)).join("")}</div>`;
const board = (title, rows, unit) => { const top = Math.max(1, ...rows.map(r => r[1])); return `<div class="gboard"><div class="k">${title}</div>${rows.map(([id, n]) => `<div>${dot(id, 24)}<span>${esc(nameOf(id))}</span><em><i style="width:${Math.round(100 * n / top)}%"></i></em><b>${n}${unit || ""}</b></div>`).join("")}</div>`; };

/* ---------- Impostor ---------- */
function impSecret(id, d) {
  const w = d.wordFor(id);
  if (w) return peek("Hold to see your word", "Your word", esc(w), d.mode ? "Give clues without saying it." : "Give clues without saying it. You might be the odd one out.");
  const mates = d.imps.filter(x => x !== id);
  return peek("Hold to see your word", "You are", "The impostor", (d.mode === 1 ? `The words are about <b>${esc(d.theme.n)}</b>. ` : "You get no word. ") + "Listen, blend in, and work out what the others have." + (mates.length ? ` Your partner is ${esc(listNames(mates))}.` : ""));
}
PLAY.imp = (t, me) => {
  const d = E.impDeal(t), ph = st.ph | 0, two = d.imps.length > 1;
  if (ph === 0) {
    if (cur.one) { const p = passFlow(id => impSecret(id, d)); if (p) return p;
      return { main: `<div class="gcard" data-key="imp-ready"><div class="k">Everyone has seen theirs</div><div class="big">Phone in the middle</div><p>Next come the clues.</p></div>`, foot: btn("ph", "Start the clues ›", "", 1) }; }
    return { main: `<div class="gstack" data-key="imp-peek-${t.code}">${me === "-" ? watching() : impSecret(me, d)}<p class="gnote">${t.ids.length} players. ${two ? "Two of you have" : "One of you has"} ${d.mode ? "no word" : "a different word"}.</p></div>`, foot: btn("ph", "Everyone’s seen their word ›", "", 1) };
  }
  if (ph === 1) {
    const secs = 30 * t.ids.length, left = ui.timer ? Math.max(0, Math.ceil((ui.timer - now()) / 1000)) : secs;
    return { main: `<div class="gcard" data-key="imp-clues"><div class="k">Clues</div><div class="big">One clue each. Twice round.</div><p>A word or a short phrase about your word. Too obvious and the impostor catches on.</p></div>
      <ol class="gorder">${d.ord.map((id, i) => `<li>${dot(id, 30)}<b>${esc(nameOf(id))}</b>${i ? "" : `<span>starts</span>`}</li>`).join("")}</ol>
      <div class="gp-row two">${cur.one || me === "-" ? "" : btn("mine", "👁 My word", "alt sm")}<button class="gb alt sm" data-a="timer" id="gTimer">${ui.timer ? fmtTime(left) : "⏱ " + fmtTime(secs)}</button></div>`, foot: btn("ph", "Time to vote ›", "", 2) };
  }
  if (ph === 2) {
    const v = ui.vote;
    return { main: `<div class="gcard" data-key="imp-vote"><div class="k">The vote</div><div class="big">Three, two, one… point!</div><p>Everyone points at who they think it is. Then tap who got the most fingers.</p></div>
      <div class="gwho">${t.ids.map(id => `<button class="gname" data-a="vote" data-v="${esc(id)}" aria-pressed="${v === id}">${dot(id, 34)}<b>${esc(nameOf(id))}</b></button>`).join("")}</div>`,
      foot: v ? `<div class="gp-row two">${btn("vote", "Not yet", "alt", "")}${btn("reveal", `Reveal ${esc(nameOf(v))}`)}</div>` : btn("ph", "‹ Back to the clues", "alt sm", 1) };
  }
  const res = E.impPoints(t, st.vo, st.g === 1), imps = listNames(d.imps);
  if (res.caught && st.g == null) return { main: `<div class="gcard" data-key="imp-guess"><div class="k">Caught!</div>${dot(st.vo, 64)}<div class="big">${esc(nameOf(st.vo))} ${d.mode ? "was the impostor" : "had the odd word"}</div><p><b>One last chance.</b> ${esc(nameOf(st.vo))}, say out loud what you think ${d.mode ? "the word" : "everyone else’s word"} was.</p></div>`,
    foot: `<div class="gp-row two">${btn("guess", "Wrong", "alt", 0)}${btn("guess", "They got it!", "", 1)}</div>` };
  const T = tonight("imp"), lines = t.ids.filter(id => res.pts[id]).map(id => `<span>${dot(id, 22)}${esc(nameOf(id))} <b>+${res.pts[id]}</b></span>`).join("");
  return { main: `<div class="gcard" data-key="imp-end"><div class="k">${res.out === "away" ? "Got away with it" : res.out === "guess" ? "Caught, but they guessed the word" : "Caught!"}</div>
     <div class="big">${res.out === "away" ? `${esc(nameOf(st.vo))} was innocent. It was ${esc(imps)}!` : `${esc(imps)} ${two ? "were the impostors" : "was the impostor"}`}</div>
     <div class="gwords"><div><span>Everyone’s word</span><b>${esc(d.word)}</b></div><div><span>${two ? "The impostors had" : "The impostor had"}</span><b>${d.other ? esc(d.other) : "no word"}</b></div></div><div class="gpts">${lines}</div></div>
     ${T.rows.length ? board(`Tonight · ${plural(T.rounds, "round")}`, T.rows) : ""}`, foot: nextFoot("Next round ›") };
};
ACT.vote = v => { ui.vote = v || null; render(); };
const saveImp = () => { const r = E.impPoints(cur.t, st.vo, st.g === 1); saveResult({ pts: r.pts, out: r.out }); };
ACT.reveal = () => { const v = ui.vote; if (!v) return; ui.vote = null; setSt({ vo: v, ph: 3 }); if (!E.impDeal(cur.t).imps.includes(v)) saveImp(); };
ACT.guess = v => { setSt({ g: +v }); saveImp(); };
ACT.timer = () => {
  clearInterval(tick);
  if (ui.timer) { ui.timer = null; return render(); }
  ui.timer = now() + 30 * cur.t.ids.length * 1000; render();
  tick = setInterval(() => {
    const el = document.getElementById("gTimer"); if (!cur || !ui.timer || !el) return clearInterval(tick);
    const left = Math.max(0, Math.ceil((ui.timer - now()) / 1000)); el.textContent = fmtTime(left);
    if (!left) { clearInterval(tick); ui.timer = null; if (navigator.vibrate) navigator.vibrate([120, 80, 120]); H.toast("Time! Vote."); render(); }
  }, 500);
};

/* ---------- Who's most likely ---------- */
PLAY.likely = t => {
  const P = E.plan(t), n = P.length, i = st.i | 0;
  if (i >= n || st.fin) {
    const pts = tally(t, k => (st.w || {})[k] || []), rows = ranked(pts), tops = topOf(rows), any = tops.length > 0, one = tops.length === 1;
    const mine = id => Object.keys(st.w || {}).filter(k => (st.w[k] || []).includes(id) && P[k]).map(k => E.fill(P[k].x, t, +k, nameOf));
    const head = !any ? `<div class="big">Nobody got pointed at?</div><p>Tap who got the most fingers on each card and you get a winner here.</p>`
      : one ? `${faces(tops)}<div class="big">${esc(nameOf(tops[0]))} is most likely to do… most things</div>`
      : tops.length === t.ids.length ? `<div class="big">A perfect tie. You’re all as likely as each other.</div>` : `${faces(tops)}<div class="big">${esc(listNames(tops))} share the crown</div>`;
    const list = !any ? "" : one ? `<div class="gcard left"><div class="k">${esc(nameOf(tops[0]))} is most likely to…</div><ul>${mine(tops[0]).slice(0, 6).map(x => `<li>${esc(x)}</li>`).join("")}</ul></div>`
      : `<div class="gcard left"><div class="k">Most likely to…</div><ul>${t.ids.filter(id => mine(id).length).map(id => `<li><b>${esc(nameOf(id))}</b>: ${esc(mine(id)[0])}</li>`).join("")}</ul></div>`;
    return { main: `<div class="gcard" data-key="likely-end"><div class="k">That’s the round</div>${head}</div>${any ? board("Fingers collected", rows) : ""}${list}`, foot: nextFoot("Play again · new cards ›") };
  }
  const c = P[i], w = (st.w || {})[i] || []; markSeen("likely", [c.x], t.code + "|" + i);
  return { main: `${progress(i, n, "Card")}<div class="gcard q" data-key="likely-${i}">${turnLine(c.turn, "reads it out", "You read this one out")}<div class="k">Who’s most likely to…</div><div class="big">${esc(E.fill(c.x, t, i, nameOf))}?</div></div>
    <p class="gnote">Count to three, then everybody points.</p>
    <div class="gtap"><span class="k">Who got the most fingers?</span><div>${t.ids.map(id => `<button class="chip" data-a="won" data-v="${esc(id)}" aria-pressed="${w.includes(id)}">${dot(id, 22)}${esc(nameOf(id))}</button>`).join("")}</div></div>`, foot: stepper(i, n) };
};

/* ---------- Truth or dare ---------- */
PLAY.tod = (t, me) => {
  const P = E.plan(t), n = P.length, i = st.i | 0, C = st.c || {}, S = st.s || {}, X = st.x || {};
  if (i >= n || st.fin) {
    const cnt = k => { const o = {}; t.ids.forEach(id => o[id] = 0); P.forEach((c, j) => { if (k === "x" ? X[j] : C[j] === k && !X[j]) o[c.turn]++; }); return ranked(o); };
    const dares = cnt("d"), truths = cnt("t"), chick = cnt("x"), award = (rows, label) => rows[0] && rows[0][1] > 0 ? `<div>${dot(rows[0][0], 30)}<span><b>${esc(nameOf(rows[0][0]))}</b>${label} · ${rows[0][1]}</span></div>` : "";
    return { main: `<div class="gcard" data-key="tod-end"><div class="k">That’s the round</div><div class="big">Nobody broke the flat. Well done.</div><div class="gawards">${award(dares, "Bravest: most dares")}${award(truths, "Open book: most truths")}${award(chick, "Chicken of the night 🐔")}</div></div>${board("Dares done", dares)}`, foot: nextFoot("Play again · new cards ›") };
  }
  const c = P[i], ch = C[i], sp = S[i], who = c.turn, mineTurn = who === me && !cur.one;
  if (!ch) return { main: `${progress(i, n, "Turn")}<div class="gcard" data-key="tod-${i}">${dot(who, 64)}<div class="k">${mineTurn ? "Your turn" : esc(nameOf(who)) + "’s turn"}</div><div class="big">Truth or dare?</div><p>Choose before you see it.</p></div>`,
    foot: `<div class="gp-row two">${btn("tod", "Truth", "", "t")}${btn("tod", "Dare", "burg", "d")}</div>${i ? btn("pos", "‹ Back", "alt sm", i - 1) : ""}` };
  const kind = ch === "t" ? "truth" : "dare", card = sp ? E.spare(t, kind, sp) : c[kind], used = Object.keys(S).some(k => +k !== i && S[k] && P[k] && P[k].turn === who);
  markSeen("tod", [card.x], `${t.code}|${i}|${ch}|${sp || 0}`);
  return { main: `${progress(i, n, "Turn")}<div class="gcard q ${ch === "d" ? "dare" : ""}" data-key="tod-${i}-${ch}-${sp || 0}">${turnLine(who, ch === "t" ? "tells the truth" : "does the dare", ch === "t" ? "Your truth" : "Your dare")}<div class="k">${ch === "t" ? "Truth" : "Dare"}</div><div class="big">${esc(E.fill(card.x, t, i, nameOf, who))}</div></div>
    <div class="gp-row two">${sp || used ? `<span class="gnote">${sp ? "Swapped once. That’s the one." : esc(nameOf(who)) + " has used their swap."}</span>` : btn("swapCard", "🔄 Swap this card", "alt sm")}${btn("chicken", "🐔 Chicken out", "alt sm")}</div>`,
    foot: `<div class="gp-row">${btn("tod", "‹", "alt sq", "")}${btn("pos", i + 1 >= n ? "Done. Finish ›" : "Done ›", "", i + 1)}</div>` };
};
ACT.tod = v => setIn("c", st.i | 0, v || "");
ACT.chicken = () => { const i = st.i | 0; st.x = { ...(st.x || {}), [i]: 1 }; bump("x." + i); setSt({ i: i + 1 }); };

/* ---------- Not strangers ---------- */
const LEVELS = ["Level 1 · Warm-up", "Level 2 · Closer", "Level 3 · Real talk", "The last card"];
PLAY.deep = t => {
  const P = E.plan(t), n = P.length, i = st.i | 0, per = E.LEN.deep[t.opts.len];
  if (i >= n || st.fin) return { main: `<div class="gcard" data-key="deep-end"><div class="k">That’s the round</div><div class="big">Thank you for being honest with each other.</div><p>Stay with it for a minute before the next game.</p></div>`, foot: nextFoot("Another round · new cards ›") };
  const c = P[i], sp = (st.s || {})[i], card = sp && c.level < 3 ? E.spare(t, c.level, sp) : c, who = c.turn, used = who && Object.keys(st.s || {}).some(k => +k !== i && st.s[k] && P[k] && P[k].turn === who);
  markSeen("deep", [card.x], `${t.code}|${i}|${sp || 0}`);
  return { main: `<div class="glevels" role="group" aria-label="Level">${[0, 1, 2].map(l => `<button data-a="pos" data-v="${l * per}" aria-pressed="${Math.min(c.level, 2) === l}" aria-label="Go to level ${l + 1}">${l + 1}</button>`).join("")}<span>${esc(LEVELS[c.level])}</span></div>${progress(i, n, "Card")}
    <div class="gcard q lv${c.level}" data-key="deep-${i}-${sp || 0}">${who ? turnLine(who, "answers", "Your question") : `<div class="gturn"><b>Everyone, one by one</b></div>`}<div class="big">${esc(E.fill(card.x, t, i, nameOf, who))}</div></div>
    ${c.level < 3 ? `<div class="gp-row">${sp || used ? `<span class="gnote">${sp ? "Swapped once. This one stays." : esc(nameOf(who)) + " has used their swap."}</span>` : btn("swapCard", "🔄 Swap this card · one each", "alt sm")}</div>` : ""}`, foot: stepper(i, n) };
};

/* ---------- Kepo ---------- */
function kepoAnswers() {
  const code = cur.t.code, out = {}, loc = store.get("kepo", null);
  if (loc && loc.code === code) Object.assign(out, loc.a);
  for (const [id, c] of Object.entries(H.crewDocs() || {})) { const k = c && c.kepo; if (k && k.c === code && Array.isArray(k.a)) out[typeof k.as === "string" ? k.as : id] = k.a.map(x => String(x == null ? "" : x).slice(0, 80)); }
  return out;
}
/* who is in the guessing: fixed by the phone that starts it, so a late answer can't shuffle the order under everyone */
const kepoDone = (A, id, n) => (A[id] || []).filter(a => a && a.trim()).length >= n;
function kepoWho() { const t = cur.t; if (Array.isArray(st.k)) return st.k.filter(id => t.ids.includes(id)); const A = kepoAnswers(), n = E.plan(t).length; return t.ids.filter(id => kepoDone(A, id, n)); }
ACT.kepoGo = () => { const who = kepoWho(); if (who.length < 2) return; setSt({ ph: 1, i: 0, k: who }); };
ACT.kepoBack = () => { st = { ...st, k: null }; bump("k"); setSt({ ph: 0, i: 0 }); };
function kepoSave(id, list) {
  const code = cur.t.code, loc = store.get("kepo", null), L = loc && loc.code === code ? loc : { code, a: {} };
  L.a[id] = list; store.set("kepo", L);
  const me = H.me(); if (me && !cur.one) H.saveMine({ kepo: id === me ? { c: code, a: list } : { c: code, a: list, as: id } });
}
function kepoForm(Q, id, mineA) {
  const saved = mineA.filter(a => a && a.trim()).length >= Q.length;
  return `<form class="gcard gkf" data-form="kepo" data-key="kepo-write-${esc(id)}" data-id="${esc(id)}"><div class="k">${cur.one ? esc(nameOf(id)) + ", only you look" : "Only you see this"}</div><div class="big sm">Answer honestly. Short is fine.</div>
   ${Q.map((q, i) => `<label for="kq${i}">${esc(q.x)}</label><input id="kq${i}" data-own="${esc(cur.t.code + id)}" type="text" maxlength="80" autocomplete="off" value="${esc(mineA[i] || "")}">`).join("")}
   <button class="btn red">${cur.one ? "Save, hide and pass on" : saved ? "Save changes" : "Save my answers"}</button>${!cur.one && !H.me() ? `<span class="muted small">This phone isn’t signed in, so the others won’t get your answers. Sign in from the top of the app first.</span>` : ""}</form>`;
}
FORM.kepo = f => {
  const id = f.dataset.id, list = [...f.querySelectorAll("input")].map(i => i.value.trim().slice(0, 80));
  if (list.some(a => !a)) return H.toast("Answer every question first. Short is fine.");
  kepoSave(id, list);
  if (cur.one) { ui.pass = (ui.pass | 0) + 1; ui.passOpen = false; } else H.toast("Saved. Nobody sees it until the guessing starts.");
  render();
};
PLAY.kepo = (t, me) => {
  const Q = E.plan(t), A = kepoAnswers(), ph = st.ph | 0, done = id => kepoDone(A, id, Q.length), ready = t.ids.filter(done);
  Q.forEach((q, i) => markSeen("kepo", [q.x], t.code + "|q" + i));
  if (ph === 0) {
    const chips = `<div class="gready"><span class="k">${ready.length} of ${t.ids.length} ready</span><div>${t.ids.map(id => `<span class="${done(id) ? "ok" : ""}">${dot(id, 22)}${esc(nameOf(id))}${done(id) ? " ✓" : ""}</span>`).join("")}</div></div>`;
    const startBtn = btn("kepoGo", ready.length >= 2 ? `Start guessing · ${ready.length} of ${t.ids.length} ready ›` : "Waiting for answers…", ready.length >= 2 ? "" : "off");
    if (cur.one) {
      const ids = t.ids, k = ui.pass | 0;
      if (k < ids.length) return ui.passOpen ? { main: kepoForm(Q, ids[k], []), foot: "" } : { main: handover(ids[k], k, ids), foot: btn("passOpen", `I’m ${esc(nameOf(ids[k]))}`) };
      return { main: `<div class="gcard" data-key="kepo-ready"><div class="k">All written</div><div class="big">Phone in the middle</div><p>The answers come up one by one, with no names on them.</p></div>${chips}`, foot: startBtn };
    }
    if (me === "-") return { main: `<div class="gstack" data-key="kepo-watch">${watching()}${chips}</div>`, foot: startBtn };
    return { main: `${kepoForm(Q, me, A[me] || [])}${chips}`, foot: done(me) ? startBtn : "" };
  }
  const pot = E.kepoPot(t, kepoWho()), n = pot.length, i = st.i | 0;
  if (!n) return { main: `<div class="gcard" data-key="kepo-none"><div class="big">No answers yet</div><p>Go back and write some first.</p></div>`, foot: btn("kepoBack", "‹ Back to writing", "alt") };
  if (i >= n || st.fin) {
    const pts = tally(t, k => ((st.w || {})[k] || []).filter(id => pot[k] && id !== pot[k].id)), rows = ranked(pts), tops = topOf(rows);
    return { main: `<div class="gcard" data-key="kepo-end"><div class="k">That’s every answer</div>${tops.length ? `${faces(tops)}<div class="big">${esc(listNames(tops))} ${tops.length > 1 ? "know" : "knows"} you all best</div>` : `<div class="big">Now you know each other a little better.</div>`}</div>${tops.length ? board("Right guesses", rows) : ""}`, foot: nextFoot("Play again · new questions ›") };
  }
  const p = pot[i], w = (st.w || {})[i] || [], ans = (A[p.id] || [])[p.qi];
  return { main: `${progress(i, n, "Answer")}<div class="gcard q" data-key="kepo-${i}"><div class="k">${esc(Q[p.qi].x)}</div><div class="big">${ans ? `“${esc(ans)}”` : "…"}</div>${ans ? "" : `<p>This answer is still on its way to this phone. Give it a few seconds.</p>`}</div>
    <p class="gnote">Whose answer is this? Guess out loud. The writer bluffs along.</p>
    ${peek("Hold to see who wrote it", "Written by", esc(nameOf(p.id)), "", "small")}
    <div class="gtap"><span class="k">Who guessed right?</span><div>${t.ids.map(id => `<button class="chip" data-a="won" data-v="${esc(id)}" aria-pressed="${w.includes(id)}">${dot(id, 22)}${esc(nameOf(id))}</button>`).join("")}</div></div>`, foot: stepper(i, n, "Next answer ›") };
};

/* ---------- Heads up / charades ---------- */
let HU = null; /* the turn being played on this phone */
PLAY.heads = t => {
  const sc = st.sc || {}, turns = id => (sc[id] || []).length, total = id => (sc[id] || []).reduce((a, b) => a + (+b || 0), 0), ord = E.turnOrder(t), played = ord.some(turns);
  if (st.fin) { const rows = ranked(Object.fromEntries(t.ids.map(id => [id, total(id)]))), tops = topOf(rows);
    return { main: `<div class="gcard" data-key="heads-end"><div class="k">Final scores</div>${tops.length ? `${faces(tops)}<div class="big">${esc(listNames(tops))} ${tops.length > 1 ? "share the win" : "wins"} with ${plural(rows[0][1], "word")}</div>` : `<div class="big">Not a single word. Impressive, in a way.</div>`}</div>${board("Words guessed", rows)}`, foot: nextFoot("Play again · new words ›") }; }
  const least = Math.min(...ord.map(turns)), next = ui.hu && t.ids.includes(ui.hu) ? ui.hu : ord.find(id => turns(id) === least);
  return { main: `<div class="gcard" data-key="heads-${esc(next)}-${turns(next)}"><div class="k">Next up</div>${dot(next, 64)}<div class="big">${esc(nameOf(next))}</div>
     <p>${t.opts.act ? "Only you look at the screen. Act the word out without a sound, and tap when they get it." : "Hold the phone on your forehead, screen towards your friends. Tilt it down when you get the word, up to pass."}</p></div>
    <div class="glist">${ord.map(id => `<button class="grow" data-a="huPick" data-v="${esc(id)}" aria-pressed="${id === next}">${dot(id, 30)}<b>${esc(nameOf(id))}</b><span>${turns(id) ? plural(turns(id), "turn") : "not yet"}</span><i>${total(id)}</i></button>`).join("")}</div>`,
    foot: btn("huGo", `Start ${esc(nameOf(next))}’s turn · ${E.LEN.heads[t.opts.sec]} seconds`, "", next) + (played ? btn("fin", "Finish and crown the winner", "alt sm") : "") };
};
ACT.huPick = id => { ui.hu = id; render(); };
ACT.huGo = id => {
  const t = cur.t, idx = t.ids.indexOf(id); if (idx < 0) return;
  const D = window.DeviceOrientationEvent; if (!t.opts.act && D && typeof D.requestPermission === "function") D.requestPermission().catch(() => {}); /* iPhones ask before they share the tilt */
  HU = { id, words: E.headsWords(t, idx, ((st.sc || {})[id] || []).length, E.TURN_WORDS * 4), k: 0, got: [], miss: [], secs: E.LEN.heads[t.opts.sec], state: "ready", n: 3, armed: false, act: !!t.opts.act, flash: "", t0: now() };
  openOver(); huDraw(); HU.tm = setInterval(huTick, 200);
  if (!HU.act) addEventListener("deviceorientation", huTilt);
};
function huTick() {
  if (!HU) return;
  if (HU.state === "ready") { const n = 3 - Math.floor((now() - HU.t0) / 1000); if (n <= 0) { HU.state = "run"; HU.end = now() + HU.secs * 1000; huDraw(); } else if (n !== HU.n) { HU.n = n; huDraw(); } }
  else if (HU.state === "run") { const left = Math.max(0, Math.ceil((HU.end - now()) / 1000)), el = document.getElementById("huT"); if (el) { el.textContent = left; el.classList.toggle("hot", left <= 5); } if (!left) huStop(); }
}
function huMark(ok) {
  if (!HU || HU.state !== "run" || HU.flash) return; const w = HU.words[HU.k]; if (!w) return huStop();
  (ok ? HU.got : HU.miss).push(w.x); HU.k++; HU.flash = ok ? "ok" : "no"; if (navigator.vibrate) navigator.vibrate(ok ? 70 : [30, 50, 30]);
  huDraw(); HU.ft = setTimeout(() => { if (!HU) return; HU.flash = ""; if (HU.k >= HU.words.length) huStop(); else huDraw(); }, 420);
}
function huStop() {
  if (!HU || HU.state === "done") return; HU.state = "done"; HU.flash = ""; clearInterval(HU.tm); clearTimeout(HU.ft); removeEventListener("deviceorientation", huTilt);
  if (navigator.vibrate) navigator.vibrate([160, 90, 160]);
  markSeen("heads", HU.got.concat(HU.miss)); huDraw();
}
/* how far the screen faces the sky: 1 flat on its back, 0 upright, -1 face down. On a forehead, a nod is "got it" and a look up is "pass". */
function huTilt(e) {
  if (!HU || HU.state !== "run" || e.beta == null || e.gamma == null) return;
  const up = Math.cos(e.beta * Math.PI / 180) * Math.cos(e.gamma * Math.PI / 180);
  if (!HU.armed) { if (Math.abs(up) < .35) HU.armed = true; return; }
  if (up < -.62) { HU.armed = false; huMark(true); } else if (up > .62) { HU.armed = false; huMark(false); }
}
function huDraw() {
  if (!HU) return;
  const rot = !HU.act && innerHeight > innerWidth && HU.state !== "done"; /* the installed app stays upright, so we turn the word instead */
  $over.className = "go hu" + (HU.state === "run" && HU.flash ? " " + HU.flash : "") + (rot ? " rot" : "") + (HU.state === "done" ? " done" : "");
  const quit = `<button class="hu-x" data-a="huQuit" aria-label="Stop this turn">×</button>`;
  let h;
  if (HU.state === "ready") h = `${quit}<div class="hu-in"><span class="hu-top"><span>${esc(nameOf(HU.id))}</span></span><div class="hu-word">${HU.n}</div><span class="hu-sub">${HU.act ? "Get ready to act" : "Phone on your forehead, screen out"}</span></div>`;
  else if (HU.state === "run") { const w = HU.words[HU.k] || { x: "" };
    h = `${quit}<div class="hu-in"><span class="hu-top"><b id="huT">${Math.max(0, Math.ceil((HU.end - now()) / 1000))}</b><span>${HU.got.length} right</span></span><div class="hu-word${w.x.length > 13 ? " long" : ""}">${HU.flash ? (HU.flash === "ok" ? "✓" : "Pass") : esc(w.x)}</div><div class="hu-btns"><button data-a="huNo">Pass</button><button data-a="huOk">Got it ✓</button></div></div>`; }
  else h = `<div class="hu-in"><span class="hu-top"><span>Time!</span></span><div class="hu-word">${HU.got.length}</div><span class="hu-sub">${esc(nameOf(HU.id))} got ${plural(HU.got.length, "word")}</span>
    <div class="hu-list">${HU.got.map(x => `<span class="ok">✓ ${esc(x)}</span>`).join("")}${HU.miss.map(x => `<span>${esc(x)}</span>`).join("")}</div><div class="hu-btns one"><button data-a="huDone">Save the score</button></div></div>`;
  paint($over, h);
}
ACT.huOk = () => huMark(true);
ACT.huNo = () => huMark(false);
ACT.huQuit = () => closeOver();
ACT.huDone = () => { if (!HU) return; const id = HU.id, n = HU.got.length, prev = (st.sc || {})[id] || []; closeOver(); ui.hu = null; setIn("sc", id, prev.concat(n)); };

/* ---------- Werewolf ---------- */
const ROLE_ICON = { wolf: "🐺", seer: "🔮", doc: "🩹", hunt: "🏹", vill: "🙂" };
function wolfSecret(id, d) {
  const r = d.roles[id], w = d.place.who[r], pack = r === "wolf" ? Object.keys(d.roles).filter(x => d.roles[x] === "wolf" && x !== id) : [];
  return peek("Hold to see your role", "You are the", `${ROLE_ICON[r]} ${esc(w[0])}`, esc(w[1]) + (pack.length ? ` With you: ${esc(listNames(pack))}.` : ""));
}
const wolfSaved = () => { const w = store.get("wrun", null); return w && cur && w.code === cur.t.code ? w : null; };
PLAY.wolf = (t, me) => {
  const d = E.wolfDeal(t), ph = st.ph | 0, out = st.out || [], N = r => d.place.who[r][0], roles = Object.values(d.roles), cnt = r => roles.filter(x => x === r).length;
  const cast = ["wolf", "seer", "doc", "hunt", "vill"].filter(cnt).map(r => `<span>${ROLE_ICON[r]} ${esc(N(r))}${cnt(r) > 1 ? " ×" + cnt(r) : ""}</span>`).join("");
  if (st.win) return { main: `<div class="gcard" data-key="wolf-end"><div class="k">${st.win === "v" ? "The village wins" : esc(d.place.who.wolf[2] || N("wolf")) + " win"}</div><div class="big sm">${esc(st.win === "v" ? d.place.win : d.place.lose)}</div>
     <div class="galive">${t.ids.map(id => `<span class="${out.includes(id) ? "out" : ""}">${dot(id, 26)}${esc(nameOf(id))} · ${ROLE_ICON[d.roles[id]]} ${esc(N(d.roles[id]))}</span>`).join("")}</div></div>${(() => { const T = tonight("wolf"); return T.rows.length ? board("Wins tonight", T.rows) : ""; })()}`, foot: nextFoot("Play again · new roles ›") };
  if (!ph && cur.one) { const p = passFlow(id => wolfSecret(id, d)); if (p) return p; }
  const story = `<div class="gstory"><span class="e" aria-hidden="true">${d.place.e}</span><b>${esc(d.place.n)}</b><p>${esc(d.place.intro)}</p><div class="gcast">${cast}</div></div>`;
  const status = `<div class="gcard" data-key="wolf-status"><div class="k">${st.n ? "Night " + st.n : "The night begins"}</div><div class="big sm">${t.ids.length - out.length} of ${t.ids.length} still here</div><div class="galive">${t.ids.map(id => `<span class="${out.includes(id) ? "out" : ""}">${dot(id, 26)}${esc(nameOf(id))}</span>`).join("")}</div><p>The phone in the middle runs the night. Close your eyes when it says so.</p></div>`;
  const mine = cur.one ? "" : me === "-" ? watching() : wolfSecret(me, d), saved = wolfSaved();
  return { main: `<div class="gstack" data-key="wolf-${ph}-${t.code}">${ph ? status : ""}${mine}${ph ? "" : story}</div>`,
    foot: btn("wolfRun", saved ? "Carry on the night on this phone ›" : ph ? "Run the night from this phone instead" : "Start the night on this phone ›", ph && !saved ? "alt sm" : "") + (ph ? "" : `<p class="gnote">One phone goes in the middle of the table. It tells each role when to wake up.</p>`) };
};
let W = null; /* the night, as run by this phone */
const wrSave = () => { if (W) { const { vt, wt, ...keep } = W; store.set("wrun", keep); } };
const wrAlive = () => cur.t.ids.filter(id => !W.dead.includes(id));
function say(text, then) {
  const S = window.speechSynthesis; clearTimeout(W.vt);
  const done = () => { clearTimeout(W.vt); const f = then; then = null; if (f && W) f(); };
  if (!W.voice || !S || !window.SpeechSynthesisUtterance) { W.vt = setTimeout(done, 250); return; }
  try { S.cancel(); const u = new SpeechSynthesisUtterance(text); u.lang = "en-GB"; u.rate = .95; u.onend = done; u.onerror = done; S.speak(u); } catch (e) {}
  W.vt = setTimeout(done, 1600 + text.length * 85); /* some phones never say when they've finished speaking */
}
const wait = (ms, f) => { clearTimeout(W.wt); W.wt = setTimeout(() => { if (W) f(); }, ms); };
function wrLine(step, d) {
  const N = r => d.place.who[r][0], pack = d.wolves > 1 ? d.place.who.wolf[2] || N("wolf") : N("wolf");
  return { sleep: `Night ${W.n}. Everyone, close your eyes.`, wolf: `${pack}, open your eyes. Choose who disappears tonight, and tap their name.`, wolfOff: `${pack}, close your eyes.`,
    doc: `${N("doc")}, open your eyes. Tap the person you want to keep safe tonight.`, docOff: `${N("doc")}, close your eyes.`,
    seer: `${N("seer")}, open your eyes. Tap a name to learn the truth about them.`, seerOff: `${N("seer")}, close your eyes.`, dawn: "The night is over. Everyone, open your eyes." }[step];
}
/* move the night on one step; the phone speaks, waits for a tap, or pauses for a role that is no longer there */
function wrGo(step) {
  const t = cur.t, d = E.wolfDeal(t), has = r => Object.values(d.roles).includes(r), up = r => t.ids.some(id => d.roles[id] === r && !W.dead.includes(id));
  W.step = step; W.wait = false; W.shown = null; clearTimeout(W.wt);
  if (step === "sleep") { W.vic = W.prot = W.look = null; setSt({ ph: 1, n: W.n, out: W.dead.slice() }); wrDraw(); say(wrLine("sleep", d), () => wait(W.voice ? 1800 : 0, () => wrGo("wolf"))); }
  else if (step === "wolf") { W.wait = true; wrDraw(); say(wrLine("wolf", d)); }
  else if (step === "doc" || step === "seer") {
    if (!has(step)) return wrGo(step === "doc" ? "seer" : "dawn");
    W.wait = up(step); wrDraw();
    say(wrLine(step, d), () => { if (!up(step) && W.voice) wait(4500 + Math.random() * 2500, () => wrOff(step)); }); /* nobody wakes, but the table mustn't be able to tell */
  }
  else if (step === "dawn") {
    const saved = W.vic && W.vic === W.prot, P = d.place; W.last = W.prot; W.gone = [];
    if (W.vic && !saved) wrDie(W.vic, d);
    const pick = a => a[Math.floor(Math.random() * a.length)];
    W.note = W.gone.length ? pick(P.gone).replace(/\{x\}/g, nameOf(W.vic)) : pick(P.safe);
    setSt({ out: W.dead.slice(), n: W.n }); wrDraw(); say(wrLine("dawn", d) + " " + W.note);
  }
  else { wrDraw(); }
  wrSave();
}
function wrOff(step) { const d = E.wolfDeal(cur.t); W.wait = false; W.shown = null; wrDraw(); say(wrLine(step + "Off", d), () => wait(W.voice ? 900 : 0, () => wrGo(step === "wolf" ? "doc" : step === "doc" ? "seer" : "dawn"))); }
function wrDie(id, d) { if (W.dead.includes(id)) return; W.dead.push(id); W.gone.push(id); if (d.roles[id] === "hunt") W.hunt = id; }
function wrWin(d) { const a = wrAlive(), wolves = a.filter(id => d.roles[id] === "wolf").length; return !wolves ? "v" : wolves >= a.length - wolves ? "w" : ""; }
/* after a death by day or by night: the hunter's shot if there is one, then the end, or on to the next part */
function wrAfter(next) {
  const d = E.wolfDeal(cur.t);
  if (W.hunt && wrAlive().length) { W.then = next; return wrGo("hunt"); }
  const win = wrWin(d);
  if (win) { W.win = win; const pts = {}; cur.t.ids.forEach(id => pts[id] = (d.roles[id] === "wolf") === (win === "w") ? 1 : 0); setSt({ win, out: W.dead.slice() }); saveResult({ pts, win }); return wrGo("end"); }
  if (next === "night") { W.n++; return wrGo("sleep"); }
  wrGo("day");
}
function wrDraw() {
  if (!W || !cur) return;
  const t = cur.t, d = E.wolfDeal(t), N = r => d.place.who[r][0], s = W.step, alive = wrAlive();
  const grid = (a, off = [], on = "") => `<div class="gwho">${alive.map(id => `<button class="gname" data-a="${a}" data-v="${esc(id)}"${off.includes(id) ? " disabled" : ""}${on ? ` aria-pressed="${id === on}"` : ""}>${dot(id, 34)}<b>${esc(nameOf(id))}</b></button>`).join("")}</div>`;
  const read = k => W.voice ? "" : `<p class="wr-read"><span>Read out loud</span>“${esc(wrLine(k, d))}”</p>`;
  const title = s === "intro" ? d.place.n : s === "end" ? "The end" : ["dawn", "day", "hunt", "gone"].includes(s) ? "Day " + W.n : "Night " + W.n;
  let body = "", foot = "";
  if (s === "intro") { body = `<div class="gstory"><span class="e" aria-hidden="true">${d.place.e}</span><b>${esc(d.place.n)}</b><p>${esc(d.place.intro)}</p></div>
      <div class="gcard left"><div class="k">How the night works</div><ul><li>Put this phone in the middle of the table, where everyone can reach it.</li><li>When it says so, everyone closes their eyes. It calls each role in turn.</li><li>If it calls you, open your eyes, tap a name, and close them again.</li></ul>
      <button class="gb alt sm dark" data-a="wrTest">🔊 Can everyone hear the voice?</button><p class="small">No sound? Switch the voice off at the top. Then one person who isn’t playing reads the lines out.</p></div>`; foot = btn("wrStart", "Night falls ›"); }
  else if (s === "sleep") body = `<div class="wr-big"><span aria-hidden="true">🌙</span><b>Everyone, close your eyes</b></div>${read("sleep")}`;
  else if (s === "wolf") body = W.wait ? `<div class="wr-ask"><span aria-hidden="true">🐺</span><b>${esc(d.wolves > 1 ? d.place.who.wolf[2] || N("wolf") : N("wolf"))}: who disappears tonight?</b></div>${read("wolf")}${grid("wrVic")}` : `<div class="wr-big"><span aria-hidden="true">🌙</span><b>Close your eyes</b></div>${read("wolfOff")}`;
  else if (s === "doc") { body = W.wait ? `<div class="wr-ask"><span aria-hidden="true">🩹</span><b>${esc(N("doc"))}: who do you keep safe?</b></div>${read("doc")}${grid("wrProt", W.last ? [W.last] : [])}${W.last ? `<p class="gnote">Not ${esc(nameOf(W.last))} again: nobody is kept safe two nights in a row.</p>` : ""}`
      : `<div class="wr-big"><span aria-hidden="true">🌙</span><b>Everyone sleeps</b></div>${read("doc")}${W.voice ? "" : `<p class="gnote">The ${esc(N("doc").toLowerCase())} is out. Read the line anyway, count to five, then carry on.</p>`}`; if (!W.wait && !W.voice) foot = btn("wrSkip", "Carry on ›", "", "doc"); }
  else if (s === "seer") {
    if (W.shown) { const isW = d.roles[W.shown] === "wolf"; body = `<div class="wr-big ${isW ? "bad" : ""}"><span aria-hidden="true">${isW ? "🐺" : "🙂"}</span><b>${esc(nameOf(W.shown))} ${isW ? "is one of them" : "is not one of them"}</b></div>`; }
    else body = W.wait ? `<div class="wr-ask"><span aria-hidden="true">🔮</span><b>${esc(N("seer"))}: who do you want to know about?</b></div>${read("seer")}${grid("wrLook")}`
      : `<div class="wr-big"><span aria-hidden="true">🌙</span><b>Everyone sleeps</b></div>${read("seer")}${W.voice ? "" : `<p class="gnote">The ${esc(N("seer").toLowerCase())} is out. Read the line anyway, count to five, then carry on.</p>`}`;
    if (!W.wait && !W.voice && !W.shown) foot = btn("wrSkip", "Carry on ›", "", "seer"); }
  else if (s === "dawn") { body = `<div class="gcard" data-key="wr-dawn-${W.n}"><div class="k">Morning ${W.n}</div><div class="big sm">${esc(W.note)}</div>${W.gone.map(id => `<p>${dot(id, 26)} <b>${esc(nameOf(id))}</b> was the ${ROLE_ICON[d.roles[id]]} ${esc(N(d.roles[id]))}.</p>`).join("") || "<p>Nobody is missing this morning.</p>"}</div>${read("dawn")}`; foot = btn("wrDay", "Carry on ›"); }
  else if (s === "hunt") body = `<div class="wr-ask"><span aria-hidden="true">🏹</span><b>${esc(nameOf(W.hunt))} was the ${esc(N("hunt"))}, and takes someone along. Who?</b></div>${grid("wrShot")}`;
  else if (s === "day") { const v = W.pick;
    body = `<div class="gcard" data-key="wr-day-${W.n}"><div class="k">Day ${W.n} · ${alive.length} of you left</div><div class="big sm">Talk it through. Accuse, defend, then vote.</div><p>Tap who the table sends away.</p></div>${grid("wrPick", [], v || "")}`;
    foot = v ? `<div class="gp-row two">${btn("wrPick", "Not yet", "alt", "")}${btn("wrOut", `Send ${esc(nameOf(v))} away`)}</div>` : btn("wrNone", "Nobody goes today ›", "alt"); }
  else if (s === "gone") { const id = W.gone[0], isW = d.roles[id] === "wolf"; body = `<div class="gcard" data-key="wr-gone-${W.n}"><div class="k">The table has spoken</div>${dot(id, 64)}<div class="big">${esc(nameOf(id))} was the ${ROLE_ICON[d.roles[id]]} ${esc(N(d.roles[id]))}</div><p>${isW ? "Good instincts." : "An innocent. Oh dear."}</p></div>`; foot = btn("wrNight", "Carry on ›"); }
  else if (s === "end") { body = `<div class="gcard" data-key="wr-end"><div class="k">${W.win === "v" ? "The village wins" : esc(d.place.who.wolf[2] || N("wolf")) + " win"}</div><div class="big sm">${esc(W.win === "v" ? d.place.win : d.place.lose)}</div>
      <div class="galive">${t.ids.map(id => `<span class="${W.dead.includes(id) ? "out" : ""}">${dot(id, 26)}${esc(nameOf(id))} · ${ROLE_ICON[d.roles[id]]} ${esc(N(d.roles[id]))}</span>`).join("")}</div></div>`; foot = btn("wrClose", "Done"); }
  $over.className = "go wr" + (["dawn", "day", "hunt", "gone", "end", "intro"].includes(s) ? " sun" : "");
  paint($over, `<header class="wr-top"><button class="gp-x" data-a="wrClose" aria-label="Leave the night">‹</button><b>${esc(title)}</b><button class="wr-voice" data-a="wrVoice" aria-pressed="${!!W.voice}">${W.voice ? "🔊 Voice on" : "🔇 Voice off"}</button></header><main class="wr-main" data-scroll>${body}</main><footer class="gp-foot">${foot}</footer>`);
}
ACT.wolfRun = () => {
  if (!cur) return; const saved = wolfSaved();
  W = saved ? { ...saved } : { code: cur.t.code, n: 0, step: "intro", dead: [], gone: [], last: null, hunt: null, voice: !!(window.speechSynthesis && window.SpeechSynthesisUtterance) };
  openOver(); if (saved && ["sleep", "wolf", "doc", "seer"].includes(W.step)) wrGo("sleep"); else wrDraw(); /* a night that was interrupted starts again from "close your eyes" */
};
ACT.wrClose = () => { if (W && W.step === "end") store.set("wrun", null); else wrSave(); closeOver(); render(); };
ACT.wrVoice = () => { W.voice = !W.voice; try { speechSynthesis.cancel(); } catch (e) {} wrSave(); wrDraw(); };
ACT.wrTest = () => { W.voice = true; wrDraw(); say("Can everyone hear me? Good. Then close your eyes when I say so."); };
ACT.wrStart = () => { W.n = 1; wrGo("sleep"); };
ACT.wrVic = id => { const d = E.wolfDeal(cur.t); if (!W.wait) return; if (d.roles[id] === "wolf") return H.toast("Not one of your own"); W.vic = id; wrOff("wolf"); };
ACT.wrProt = id => { if (!W.wait || id === W.last) return; W.prot = id; wrOff("doc"); };
ACT.wrLook = id => { if (!W.wait) return; W.look = id; W.shown = id; W.wait = false; wrDraw(); wait(3200, () => wrOff("seer")); };
ACT.wrSkip = step => wrOff(step);
ACT.wrDay = () => wrAfter("day");
ACT.wrShot = id => { const d = E.wolfDeal(cur.t); if (id === W.hunt) return; W.hunt = null; W.gone = []; wrDie(id, d); W.hunt = null; H.toast(`${nameOf(id)} was the ${d.place.who[d.roles[id]][0]}`); setSt({ out: W.dead.slice() }); wrAfter(W.then || "day"); };
ACT.wrPick = id => { W.pick = id || null; wrDraw(); };
ACT.wrNone = () => { W.pick = null; wrAfter("night"); };
ACT.wrOut = () => { const d = E.wolfDeal(cur.t), id = W.pick; if (!id) return; W.pick = null; W.gone = []; wrDie(id, d); setSt({ out: W.dead.slice() }); wrGo("gone"); };
ACT.wrNight = () => wrAfter("night");

/* ---------- putting it on the page ---------- */
function openOver() { $over.hidden = false; $over._h = ""; awake(); }
function closeOver() {
  if (!$over) return;
  if (HU) { clearInterval(HU.tm); clearTimeout(HU.ft); removeEventListener("deviceorientation", huTilt); HU = null; }
  if (W) { clearTimeout(W.vt); clearTimeout(W.wt); try { speechSynthesis.cancel(); } catch (e) {} W = null; }
  $over.hidden = true; $over._h = ""; $over.innerHTML = ""; awake();
}
let wantBack = null;
function restore() {
  const c = wantBack; if (!c) return;
  const r = E.decode(c.code, rosterNow()); if (!r.t) return; /* a guest we haven't heard of yet: try again when the list of people arrives */
  wantBack = null; cur = { t: r.t, by: c.by || "", at: c.at, n: c.n | 0, mine: !!c.mine, one: !!c.one, hostOne: !!c.hostOne };
  const s = store.get("st", null); st = s && s.code === c.code && s.st ? s.st : {};
}
function mount(el, host) {
  H = host; $page = el;
  const make = (cls, id) => { const d = document.createElement("div"); d.className = cls; d.hidden = true; if (id) d.id = id; document.body.append(d); listen(d); return d; };
  $play = make("gp", "gp"); $over = make("go", "gOver"); $pill = make("g-pill", "gPill"); listen($page);
  for (const ev of ["pointerup", "pointercancel", "blur"]) addEventListener(ev, shutPeeks);
  document.addEventListener("visibilitychange", () => { shutPeeks(); if (!document.hidden) { ui0.woke = now(); render(); } });
  addEventListener("resize", () => { if (HU) huDraw(); });
  const c = store.get("cur", null); if (c && c.code && now() - (c.at || 0) < FRESH) { wantBack = c; restore(); }
  syncIn();
}
function route(s) {
  if (!H) return; onGames = true; s = String(s || "").replace(/^\/+|\/+$/g, "");
  if (s.startsWith("t/")) return swap(joinCode(s.slice(2)) ? "table" : "join");
  if (s === "table" && !cur) return swap("");
  if (s.startsWith("new/") && !E.ORDER.includes(s.slice(4))) return swap("");
  if (s !== sub) { ui0.clash = false; ui0.adding = false; ui0.starting = false; if (cur && s === "table" && ui0.invite === cur.t.code) ui0.invite = null; if (s !== "table") closeOver(); }
  sub = s; lastTouch = now(); render();
}
function hidden() { if (!H) return; onGames = false; closeOver(); render(); }
function changed() { if (!H) return; if (!cur && wantBack) restore(); syncIn(); render(); }
root.Games = { mount, route, hidden, changed, live: () => !!cur };
})(typeof window === "undefined" ? globalThis : window);
