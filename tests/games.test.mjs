/* node --test
   Checks the cards (enough of them, no repeats, nothing too long for a phone) and the sums every phone must agree on. */
import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
require("../decks.js");
const E = require("../games.js");
const D = globalThis.NGENG_DECKS;

const CREW = ["ejak", "fathin", "thania", "ocha", "wisnu"];
const R0 = E.makeRoster(CREW, []);
const R2 = E.makeRoster(CREW, ["zoe", "adi", "~bima"]);
let seedN = 7;
const rnd = () => { seedN = (seedN * 1103515245 + 12345) & 0x7fffffff; return seedN / 0x7fffffff; };
const some = (a, n) => E.shuffled(a, rnd).slice(0, n);
const cardsOf = t => t.c || (t.truth ? [...t.truth, ...t.dare] : t.l ? t.l.flat() : []);

test("every theme is complete and big enough", () => {
  const need = { imp: 24, likely: 28, kepo: 12, heads: 36 };
  for (const [g, themes] of Object.entries(D.games)) {
    assert.equal(new Set(themes.map(t => t.id)).size, themes.length, g + ": theme ids repeat");
    for (const t of themes) {
      const at = `${g}/${t.id}`;
      for (const k of ["id", "e", "n", "d"]) assert.ok(t[k], `${at} has no ${k}`);
      assert.ok(t.n.length <= 24, `${at}: name too long`);
      assert.ok(t.d.length <= 34, `${at}: blurb too long (${t.d.length})`);
      if (need[g]) assert.ok(t.c.length >= need[g], `${at}: only ${t.c.length} cards`);
      if (g === "tod") { assert.ok(t.truth.length >= 12, at + " truths"); assert.ok(t.dare.length >= 12, at + " dares"); }
      if (g === "deep") { assert.equal(t.l.length, 3, at); t.l.forEach((l, i) => assert.ok(l.length >= 8, `${at} level ${i + 1}`)); }
      if (g === "wolf") {
        for (const r of ["wolf", "seer", "doc", "hunt", "vill"]) assert.ok(t.who[r] && t.who[r][0] && t.who[r][1], `${at}: role ${r}`);
        assert.ok(t.gone.length >= 5 && t.safe.length >= 3 && t.intro && t.win && t.lose, at);
        for (const x of t.gone) assert.ok(x.includes("{x}"), `${at}: "${x}" needs {x}`);
      }
    }
  }
  assert.ok(D.closers.length >= 6);
});

test("no card repeats inside a theme, and nothing is too long for a phone", () => {
  const max = { imp: 52, likely: 72, tod: 92, deep: 84, kepo: 60, heads: 34 };
  for (const [g, themes] of Object.entries(D.games)) for (const t of themes) {
    const seen = new Set();
    for (const c of cardsOf(t)) {
      const k = c.toLowerCase();
      assert.ok(!seen.has(k), `${g}/${t.id}: "${c}" is there twice`); seen.add(k);
      assert.ok(c.length <= max[g], `${g}/${t.id}: "${c}" is ${c.length} long`);
      assert.ok(!/\{(?![ab]\})/.test(c), `${g}/${t.id}: "${c}" has a name slot that isn't {a} or {b}`);
      assert.equal(c, c.trim());
    }
  }
});

test("impostor pairs are two different words, and a word shows up once per theme", () => {
  for (const t of D.games.imp) {
    const words = new Set();
    for (const c of t.c) {
      const p = c.split("|");
      assert.equal(p.length, 2, `${t.id}: "${c}"`);
      assert.ok(p[0] && p[1] && p[0].toLowerCase() !== p[1].toLowerCase(), `${t.id}: "${c}"`);
      for (const w of p) { assert.ok(w.length <= 26, `${t.id}: "${w}" is long`); assert.ok(!words.has(w.toLowerCase()), `${t.id}: "${w}" twice`); words.add(w.toLowerCase()); }
    }
  }
});

test("the cards stay kind", () => {
  const no = /\b(beer|wine|whisky|whiskey|vodka|gin|drunk|tipsy|hangover|shots?|cocktails?|pub|sexy?|naked|nude|strip|kiss(es|ing)?|lick|fat|ugly|stupid|idiot|visa|deport\w*)\b/i;
  for (const [g, themes] of Object.entries(D.games)) for (const t of themes) {
    const texts = cardsOf(t).concat(g === "wolf" ? [t.intro, t.win, t.lose, ...t.gone, ...t.safe] : []);
    for (const c of texts) assert.ok(!no.test(c), `${g}/${t.id}: "${c}"`);
  }
});

test("theme sets turn into numbers and back", () => {
  for (const n of [7, 8, 9, 12, 14, 17, 21]) {
    assert.equal(E.rankThemes([], n), 0n);
    assert.equal(E.rankThemes(Array.from({ length: n }, (_, i) => i), n), 0n);
    const all = Array.from({ length: n }, (_, i) => i), ranks = new Set();
    for (let i = 0; i < n; i++) { const r = E.rankThemes([i], n); assert.ok(r >= 1n && r <= BigInt(n)); ranks.add(r); }
    assert.equal(ranks.size, n);
    for (let k = 0; k < 300; k++) {
      const sel = some(all, 1 + Math.floor(rnd() * (n - 1))).sort((a, b) => a - b), r = E.rankThemes(sel, n);
      assert.ok(r > 0n && r < (1n << BigInt(n)) - 1n);
      assert.deepEqual(E.unrankThemes(r, n), sel);
    }
    assert.equal(E.unrankThemes((1n << BigInt(n)) - 1n, n), null);
  }
  /* every number from 0 to 2^7-2 is a different set */
  const seen = new Set(); for (let r = 0n; r < 127n; r++) seen.add(E.unrankThemes(r, 7).join(",")); assert.equal(seen.size, 127);
});

function randomTable(R) {
  const g = E.ORDER[Math.floor(rnd() * 7)], n = E.themesOf(g).length, everyone = R.crew.concat(R.guests);
  const ids = some(everyone, Math.max(E.MINP[g], 2 + Math.floor(rnd() * (everyone.length - 1))));
  const opts = {}; for (const [k, size] of E.OPTS[g]) opts[k] = Math.floor(rnd() * size);
  const themes = rnd() < .3 ? [] : some(Array.from({ length: n }, (_, i) => i), 1 + Math.floor(rnd() * 4));
  return E.makeTable({ game: g, ids, opts, themes, seed: Math.floor(rnd() * E.SEEDS) }, R);
}

test("a code carries the whole table and reads back the same", () => {
  for (const R of [R0, R2]) for (let k = 0; k < 1500; k++) {
    const t = randomTable(R), code = E.encode(t, R), back = E.decode(code, R);
    assert.ok(back.t, `${code}: ${back.err}`);
    for (const f of ["game", "ids", "opts", "themes", "seed", "key", "all"]) assert.deepEqual(back.t[f], t[f], `${code} ${f}`);
    assert.equal(E.decode(E.fmtCode(code), R).t.key, t.key, "spaces in the code are fine");
    assert.ok(/^\d{8,}$/.test(code));
  }
});

test("the usual tables make short codes", () => {
  const len = (g, themes, R = R0) => E.encode(E.makeTable({ game: g, ids: CREW, opts: E.DEF[g], themes, seed: 1023 }, R), R).length;
  for (const g of E.ORDER) assert.ok(len(g, []) <= 9, `${g} with every theme: ${len(g, [])} digits`);
  assert.ok(len("imp", [20]) <= 10);
  assert.ok(len("imp", [19, 20]) <= 11);
  assert.ok(len("likely", [0]) <= 9);
});

test("one wrong digit or two swapped digits never pass", () => {
  for (let k = 0; k < 150; k++) {
    const t = randomTable(R0), code = E.encode(t, R0);
    for (let i = 0; i < code.length; i++) {
      for (let d = 0; d < 10; d++) { if (String(d) === code[i]) continue; const bad = code.slice(0, i) + d + code.slice(i + 1); assert.ok(E.decode(bad, R0).err, `${code} -> ${bad}`); }
      if (i + 1 < code.length && code[i] !== code[i + 1]) { const bad = code.slice(0, i) + code[i + 1] + code[i] + code.slice(i + 2); assert.ok(E.decode(bad, R0).err, `${code} -> ${bad}`); }
    }
  }
});

test("different cards or an unknown guest are caught", () => {
  let caught = 0, guest = 0;
  for (let k = 0; k < 300; k++) {
    const t = randomTable(R2), code = E.encode(t, R2);
    if (E.decode(code, R2, "older" + k).err) caught++; /* a different other version each time: one pair of versions either always or never collides for the same guests */
    if (t.ids.some(id => R2.guests.includes(id))) { guest++; assert.ok(E.decode(code, R0).err, "a phone that doesn't know the guest"); }
  }
  assert.ok(caught >= 280, `only ${caught} of 300 caught a different deck`);
  assert.ok(guest > 50);
  for (const junk of ["", "12", "abc", "00000000", "99999999999999999999999999999999"]) assert.ok(E.decode(junk, R0).err, junk);
});

test("every phone works out the same round from the code", () => {
  for (let k = 0; k < 300; k++) {
    const t = randomTable(R2), code = E.encode(t, R2), a = E.decode(code, R2).t, b = E.decode(code, E.makeRoster(CREW, ["~bima", "adi", "zoe"])).t;
    assert.deepEqual(E.turnOrder(a), E.turnOrder(b));
    if (t.game === "imp") { const x = E.impDeal(a), y = E.impDeal(b); assert.deepEqual([x.pair, x.word, x.other, x.imps, x.ord], [y.pair, y.word, y.other, y.imps, y.ord]); }
    else if (t.game === "wolf") assert.deepEqual(E.wolfDeal(a), E.wolfDeal(b));
    else if (t.game === "heads") assert.deepEqual(E.headsWords(a, 1, 2), E.headsWords(b, 1, 2));
    else assert.deepEqual(E.plan(a), E.plan(b));
  }
});

test("impostor: fair deal", () => {
  const P = D.games.imp[0].c.length, pairs = new Set();
  for (let s = 0; s < P; s++) pairs.add(E.impDeal(E.makeTable({ game: "imp", ids: CREW, opts: { mode: 0, n: 0 }, themes: [0], seed: s }, R0)).pair);
  assert.equal(pairs.size, P, "the first seeds reach every pair of a theme");
  const mix = new Set(); for (let s = 0; s < E.SEEDS; s++) mix.add(E.impDeal(E.makeTable({ game: "imp", ids: CREW, opts: {}, themes: [], seed: s }, R0)).pair);
  assert.equal(mix.size, Math.min(E.SEEDS, E.pool("imp", E.makeTable({ game: "imp", ids: CREW, themes: [] }, R0).themes).length));
  const count = {}; CREW.forEach(id => count[id] = 0);
  for (let s = 0; s < E.SEEDS; s++) for (const mode of [0, 1, 2]) {
    const t = E.makeTable({ game: "imp", ids: CREW, opts: { mode, n: 1 }, themes: [], seed: s }, R0), d = E.impDeal(t);
    assert.equal(d.imps.length, 1, "two impostors need six players");
    assert.deepEqual([...d.ord].sort(), [...CREW].sort());
    if (mode) { assert.ok(!d.imps.includes(d.ord[0]), "an impostor with no word never starts"); assert.equal(d.wordFor(d.imps[0]), null); }
    else assert.equal(d.wordFor(d.imps[0]), d.other);
    assert.notEqual(d.word, d.other);
    assert.ok(d.pair.split("|").includes(d.word));
    for (const id of CREW) if (!d.imps.includes(id)) assert.equal(d.wordFor(id), d.word);
    if (!mode) count[d.imps[0]]++;
  }
  for (const id of CREW) assert.ok(count[id] > E.SEEDS / 5 * .7 && count[id] < E.SEEDS / 5 * 1.3, `${id} is the impostor ${count[id]} times in ${E.SEEDS}`);
  const six = E.impDeal(E.makeTable({ game: "imp", ids: [...CREW, "zoe"], opts: { n: 1 }, themes: [], seed: 5 }, R2));
  assert.equal(six.imps.length, 2);
  const p = E.impPoints(E.makeTable({ game: "imp", ids: CREW, opts: {}, themes: [], seed: 3 }, R0), "nobody", false);
  assert.equal(p.out, "away"); assert.equal(Object.values(p.pts).reduce((a, b) => a + b), 3);
});

test("werewolf: sensible roles for every table size", () => {
  const everyone = [...CREW, "adi", "zoe", "~bima", "~citra", "~dewi"], R = E.makeRoster(CREW, everyone);
  for (let n = 4; n <= 10; n++) for (let w = 0; w < 3; w++) for (let s = 0; s < 40; s++) {
    const t = E.makeTable({ game: "wolf", ids: everyone.slice(0, n), opts: { w, seer: 1, doc: 1, hunt: 1 }, themes: [], seed: s }, R), d = E.wolfDeal(t), roles = Object.values(d.roles);
    assert.equal(roles.length, n);
    const wolves = roles.filter(r => r === "wolf").length;
    assert.ok(wolves >= 1 && wolves * 2 < n, `${n} players, ${wolves} wolves`);
    assert.ok(roles.includes("vill"), "at least one plain villager");
    assert.ok(roles.filter(r => r === "seer").length <= 1);
    assert.ok(d.place && d.place.who);
  }
  assert.equal(Object.values(E.wolfDeal(E.makeTable({ game: "wolf", ids: CREW, opts: { w: 2, seer: 1, doc: 1 }, themes: [1], seed: 9 }, R0)).roles).filter(r => r === "wolf").length, 1);
});

test("rounds have the right length and no repeats", () => {
  for (const len of [0, 1, 2]) {
    const L = E.plan(E.makeTable({ game: "likely", ids: CREW, opts: { len }, themes: [0], seed: 11 }, R0));
    assert.equal(L.length, E.LEN.likely[len]); assert.equal(new Set(L.map(c => c.x)).size, L.length);
    const T = E.plan(E.makeTable({ game: "tod", ids: CREW, opts: { len }, themes: [], seed: 11 }, R0));
    assert.equal(T.length, 5 * E.LEN.tod[len]); assert.equal(new Set(T.map(c => c.truth.x)).size, T.length); assert.equal(new Set(T.map(c => c.dare.x)).size, T.length);
    assert.deepEqual(T.slice(0, 5).map(c => c.turn).sort(), [...CREW].sort(), "everyone gets a turn before anyone gets two");
    for (const themes of [[0], []]) {
      const t = E.makeTable({ game: "deep", ids: CREW, opts: { len }, themes, seed: 4 }, R0), P = E.plan(t), k = E.LEN.deep[len];
      assert.equal(P.length, 3 * k + 1); assert.equal(new Set(P.map(c => c.x)).size, P.length);
      assert.deepEqual(P.map(c => c.level), [...Array(k).fill(0), ...Array(k).fill(1), ...Array(k).fill(2), 3]);
      const sp = E.spare(t, 1, 1); assert.ok(sp && !P.some(c => c.x === sp.x), "a swapped card is a new one");
    }
    const K = E.plan(E.makeTable({ game: "kepo", ids: CREW, opts: { len }, themes: [3], seed: 2 }, R0));
    assert.equal(K.length, E.LEN.kepo[len]);
  }
  const t = E.makeTable({ game: "kepo", ids: CREW, opts: { len: 1 }, themes: [], seed: 8 }, R0);
  const pot = E.kepoPot(t, ["ejak", "fathin"]), n = E.plan(t).length;
  assert.equal(pot.length, 2 * n, "every answer of everyone who is in comes up once");
  assert.deepEqual(pot, E.kepoPot(t, ["fathin", "ejak", "nobody"]), "the order doesn't depend on the phone");
  assert.ok(pot.every(p => p.id === "ejak" || p.id === "fathin"));
  const sp = E.spare(E.makeTable({ game: "tod", ids: CREW, opts: { len: 0 }, themes: [], seed: 1 }, R0), "dare", 1); assert.ok(sp.x);
});

test("heads up: turns don't share words", () => {
  const t = E.makeTable({ game: "heads", ids: CREW, opts: {}, themes: [], seed: 77 }, R0), all = [];
  for (let turn = 0; turn < 3; turn++) for (let p = 0; p < 5; p++) all.push(...E.headsWords(t, p, turn).map(c => c.x));
  assert.equal(all.length, 15 * E.TURN_WORDS); assert.equal(new Set(all).size, all.length);
});

test("names fill in, and never the person whose turn it is", () => {
  const names = id => id.toUpperCase();
  for (let s = 0; s < 200; s++) {
    const t = E.makeTable({ game: "tod", ids: s % 2 ? CREW : CREW.slice(0, 2), opts: {}, themes: [], seed: s }, R0);
    const out = E.fill("Swap seats with {a} and tell {b} about {a}", t, s, names, t.ids[0]);
    assert.ok(!/[{}]/.test(out)); assert.ok(!out.includes(names(t.ids[0])));
  }
  assert.equal(E.fill("No names here", null, 0, names), "No names here");
});

test("truth or dare about each other: every card names someone, and names go round fairly", () => {
  const five = D.games.tod.filter(x => ["first", "fave", "know", "were", "duo"].includes(x.id));
  assert.equal(five.length, 5);
  for (const x of five) for (const c of x.truth.concat(x.dare)) assert.ok(c.includes("{a}"), `${x.id}: "${c}" is about nobody`);
  for (const x of five) assert.ok(Math.min(x.truth.length, x.dare.length) >= 25, `${x.id}: a long round for five would repeat cards`);
  for (let n = 2; n <= 5; n++) for (let seed = 0; seed < 60; seed++) {
    const t = E.makeTable({ game: "tod", ids: CREW.slice(0, n), opts: { len: 2 }, themes: [], seed }, R0), met = {};
    for (let lap = 0; lap < n - 1; lap++) {
      const about = [];
      for (let k = 0; k < n; k++) {
        const i = lap * n + k, who = E.turnOf(t, i), [a, b] = E.aboutOf(t, i);
        assert.ok(a !== who && b !== who); if (n > 2) assert.notEqual(a, b);
        assert.equal(E.fill("{a}", t, i, id => id, who), a);
        about.push(a); (met[who] = met[who] || new Set()).add(a);
      }
      assert.deepEqual(about.sort(), t.ids.slice().sort(), "everyone comes up once each time round");
    }
    for (const id of t.ids) assert.equal(met[id].size, n - 1, "and everyone meets everyone");
  }
});

test("a small theme shows all its cards before any comes back", () => {
  const cfg = { game: "tod", ids: CREW, opts: { len: 1 }, themes: [D.games.tod.findIndex(x => x.id === "first")] }, seen = {}, shown = new Set(), all = D.games.tod[cfg.themes[0]].truth;
  let n = 0;
  for (let r = 0; r < 2; r++) { const t = E.makeTable({ ...cfg, seed: E.pickSeed(cfg, R0, seen, n) }, R0); for (const c of E.plan(t)) { shown.add(c.truth.x); seen[E.hashOf(c.truth.x)] = ++n; seen[E.hashOf(c.dare.x)] = ++n; } }
  assert.equal(shown.size, all.length);
});

test("a new round steers away from cards this phone has shown", () => {
  const cfg = { game: "imp", ids: CREW, opts: {}, themes: [5] }, P = D.games.imp[5].c, seen = {};
  P.slice(0, P.length - 3).forEach((x, i) => seen[E.hashOf(x)] = i + 1);
  for (let k = 0; k < 40; k++) { const s = E.pickSeed(cfg, R0, seen, P.length, rnd), pair = E.impDeal(E.makeTable({ ...cfg, seed: s }, R0)).pair; assert.ok(P.slice(-3).includes(pair), pair); }
  /* a 32-card theme makes three rounds of ten; after two of them, the third is the one that gets picked */
  const cfg2 = { game: "likely", ids: CREW, opts: { len: 0 }, themes: [1] }, seen2 = {}; let n = 0;
  for (const seed of [0, 1]) for (const c of E.plan(E.makeTable({ ...cfg2, seed }, R0))) seen2[E.hashOf(c.x)] = ++n;
  assert.equal(n, 20);
  for (let k = 0; k < 20; k++) { const plan = E.plan(E.makeTable({ ...cfg2, seed: E.pickSeed(cfg2, R0, seen2, n, rnd) }, R0)); assert.equal(plan.filter(c => seen2[E.hashOf(c.x)]).length, 0, "ten fresh cards were still there"); }
  /* themes keep their own order, so adding a theme doesn't bring back what was seen */
  const cfg3 = { game: "likely", ids: CREW.slice(0, 4), opts: { len: 0 }, themes: [1, 2] };
  const mixed = E.plan(E.makeTable({ ...cfg3, seed: E.pickSeed(cfg3, R0, seen2, n, rnd) }, R0));
  assert.equal(mixed.filter(c => seen2[E.hashOf(c.x)]).length, 0);
});

/* ---------- phones agreeing on where the round is ---------- */
test("phones that tap at the same time still end up on the same screen", () => {
  // Three phones, one shared copy that keeps only the last thing sent to it, and messages that arrive late and out of order.
  for (let run = 0; run < 300; run++) {
    const rnd = E.rngOf("merge" + run), pickOf = a => a[Math.floor(rnd() * a.length)];
    let sheet = {}; const phones = [{}, {}, {}].map(() => ({ st: {}, inbox: [] })), wire = [];
    const send = p => wire.push({ at: rnd(), st: JSON.parse(JSON.stringify(p.st)) });
    const read = p => { const m = E.mergeState(p.st, sheet); p.st = m.st; if (m.redo) send(p); };
    for (let step = 0; step < 60; step++) {
      const p = pickOf(phones), what = rnd();
      if (what < 0.3) { const k = pickOf(["ph", "i", "vo"]); p.st = E.bumped({ ...p.st, [k]: Math.floor(rnd() * 9) }, k); send(p); }
      else if (what < 0.5) { const k = pickOf(E.MAPS), kk = String(Math.floor(rnd() * 4)); p.st = E.bumped({ ...p.st, [k]: { ...(p.st[k] || {}), [kk]: Math.floor(rnd() * 9) } }, k + "." + kk); send(p); }
      else if (what < 0.8) read(p);
      else if (wire.length) { wire.sort((a, b) => a.at - b.at); sheet = wire.shift().st; }
    }
    // let it settle: everything on the wire lands, everyone reads, until nobody has anything left to say
    for (let i = 0; i < 50; i++) { while (wire.length) sheet = wire.shift().st; phones.forEach(read); if (!wire.length) break; }
    assert.equal(wire.length, 0, "the phones stop talking once they agree");
    const flat = x => JSON.stringify(x, Object.keys(x).sort()), full = p => JSON.stringify(Object.entries(p.st).sort().map(([k, v]) => [k, v && typeof v === "object" && !Array.isArray(v) ? Object.entries(v).sort() : v]));
    assert.equal(full(phones[0]), full(phones[1]), `run ${run}`); assert.equal(full(phones[1]), full(phones[2]), `run ${run}`);
  }
});
test("a later tap beats an earlier one, whoever made it", () => {
  let a = E.bumped({ i: 1 }, "i");                      // Ana moves to card 1
  let b = E.mergeState({}, a).st;                        // Budi reads it
  b = E.bumped({ ...b, i: 2 }, "i");                     // …and moves to card 2
  const m = E.mergeState(a, b);                          // Ana reads Budi's copy
  assert.equal(m.st.i, 2); assert.equal(m.redo, false);  // she follows, and has nothing to send back
  const stale = E.mergeState(b, a);                      // Budi reads an old copy of Ana's that arrived late
  assert.equal(stale.st.i, 2); assert.equal(stale.redo, true); // he keeps his tap and says it again
  // two different parts changed at once: both survive
  const x = E.bumped({ ...b, ph: 3 }, "ph"), y = E.bumped({ ...b, w: { 0: ["ana"] } }, "w.0");
  const xy = E.mergeState(x, y).st, yx = E.mergeState(y, x).st;
  assert.equal(xy.ph, 3); assert.deepEqual(xy.w, { 0: ["ana"] }); assert.deepEqual(yx.w, xy.w); assert.equal(yx.ph, 3);
  // junk from the sheet can't break a phone
  for (const junk of [null, 5, "x", [], { r: 7 }, { w: "no" }]) assert.doesNotThrow(() => E.mergeState(x, junk));
});
