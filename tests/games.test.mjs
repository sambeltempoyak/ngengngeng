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
  const need = { imp: 24, likely: 28, kepo: 12, heads: 140 };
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
  const max = { imp: 52, likely: 72, tod: 92, deep: 84, kepo: 60, heads: 34, dice: 0, tween: 46, fib: 116, doodle: 28 };
  for (const [g, themes] of Object.entries(D.games)) for (const t of themes) {
    const seen = new Set();
    for (const card of cardsOf(t)) {
      const [c, by] = g === "heads" ? card.split("|") : [card], k = c.toLowerCase(); /* a Heads up word may carry a line above it */
      if (by !== undefined) assert.ok(by && by.length <= 34 && by === by.trim(), `${g}/${t.id}: "${card}"`);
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
  const g = E.ORDER[Math.floor(rnd() * E.ORDER.length)], n = E.themesOf(g).length, everyone = R.crew.concat(R.guests);
  const ids = some(everyone, Math.max(E.MINP[g], 2 + Math.floor(rnd() * (everyone.length - 1))));
  const opts = {}; for (const [k, size] of E.OPTS[g]) opts[k] = Math.floor(rnd() * size);
  const themes = rnd() < .3 ? [] : some(Array.from({ length: n }, (_, i) => i), 1 + Math.floor(rnd() * Math.min(4, n)));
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
    else if (t.game === "dice") { const counts = Object.fromEntries(a.ids.map((id, i) => [id, 1 + i % 5])); assert.deepEqual(E.diceRoll(a, 3, counts), E.diceRoll(b, 3, counts)); }
    else if (t.game === "tween") { assert.deepEqual(E.plan(a), E.plan(b)); assert.equal(E.tweenTarget(a, 2), E.tweenTarget(b, 2)); }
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

test("heads up: every song says who sings it", () => {
  const songs = D.games.heads.find(t => t.id === "song").c;
  assert.ok(songs.length >= 400, songs.length + " songs");
  for (const s of songs) assert.equal(s.split("|").length, 2, s);
  const t = E.makeTable({ game: "heads", ids: CREW, opts: {}, themes: [D.games.heads.findIndex(x => x.id === "song")], seed: 3 }, R0);
  for (const w of E.headsWords(t, 0, 0)) assert.ok(w.x && w.by && !w.x.includes("|"));
});

test("heads up: the songs don't crowd out the other themes in a mix", () => {
  for (let seed = 0; seed < 1024; seed += 31) {
    const t = E.makeTable({ game: "heads", ids: CREW, opts: {}, themes: [], seed }, R0), per = {};
    for (let p = 0; p < 5; p++) for (const w of E.headsWords(t, p, 1)) per[w.th] = (per[w.th] || 0) + 1;
    assert.equal(Object.keys(per).length, D.games.heads.length); assert.ok(Math.max(...Object.values(per)) <= 6, `seed ${seed}`);
  }
});

test("heads up: no word comes up more than twice in a day, over any rounds, themes and phones", () => {
  const song = D.games.heads.findIndex(x => x.id === "song"), sets = [[song], [1], [1, song], []], shown = [], count = new Map();
  for (let turn = 0; turn < 120; turn++) {
    const t = E.makeTable({ game: "heads", ids: CREW.slice(0, 2 + turn % 4), opts: {}, themes: sets[Math.floor(turn / 30)], seed: Math.floor(rnd() * 1024) }, R0);
    const words = E.headsTurn(t, turn % t.ids.length, turn % 3, shown), n = 8 + turn % 14;
    assert.ok(words.length >= 45, `turn ${turn}: only ${words.length} words`); assert.equal(new Set(words.map(w => w.h)).size, words.length, "a word came up twice in one turn");
    const used = words.slice(0, n);
    if (turn < 27) used.forEach(w => assert.ok(!count.has(w.h), `turn ${turn}: "${w.x}" came back while there were new songs`));
    used.forEach(w => { count.set(w.h, (count.get(w.h) || 0) + 1); shown.push(w.h); assert.ok(count.get(w.h) <= 2, `turn ${turn}: "${w.x}" a third time`); });
    if (turn < 30) assert.ok(used.every(w => w.th === song), "a playlist this long needs no help on one night");
  }
  assert.ok(shown.length > 1700); /* 120 turns is far more than one night */
});

test("heads up: when a theme is used up, the other themes help out, and the oldest words come back first", () => {
  const animals = 1, ids = CREW.slice(0, 2), t = E.makeTable({ game: "heads", ids, opts: {}, themes: [animals], seed: 9 }, R0);
  const all = E.pool("heads", [animals]).map(E.wordKey), size = all.length; assert.ok(size > 100);
  assert.equal(E.headsLeft(t, []), size * 2); assert.equal(E.headsLeft(t, all), size); assert.equal(E.headsLeft(t, all.concat(all)), 0);
  const again = E.headsTurn(t, 1, 0, all); /* every word has been seen once */
  assert.deepEqual(again.map(w => w.h), all.slice(0, again.length)); assert.ok(again.every(w => !w.extra));
  const end = E.headsTurn(t, 1, 1, all.concat(all.slice(5))); /* five words are left */
  assert.deepEqual(end.slice(0, 5).map(w => w.h), all.slice(0, 5)); assert.equal(end.length, 60); assert.ok(end.slice(5).every(w => w.extra && w.th !== animals));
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

test("the code alone gives every phone the same shuffled cards", () => {
  for (const game of ["likely", "tod", "deep", "kepo"]) {
    const orders = new Set();
    for (let seed = 0; seed < 40; seed++) {
      const t = E.makeTable({ game, ids: CREW, opts: E.DEF[game], themes: [1], seed }, R0), code = E.encode(t, R0);
      const other = E.decode(code, R0).t; /* a phone that has nothing but the digits */
      assert.deepEqual(E.plan(other), E.plan(t));
      orders.add(E.plan(t).map(c => c.x || c.truth.x).join("|"));
    }
    assert.ok(orders.size > (game === "kepo" ? 18 : 35), `${game}: 40 seeds gave only ${orders.size} different orders`); /* Kepo deals three questions, so there are only 30 ways to do it */
  }
});

test("next round: every phone works out the same one, with new cards", () => {
  for (const game of E.ORDER.filter(g => !E.PHONE.includes(g))) {
    let a = E.makeTable({ game, ids: CREW, opts: E.DEF[game], themes: [], seed: 1022 }, R0); a.code = E.encode(a, R0);
    let b = E.decode(a.code, R0).t; const codes = new Set([a.code]), shown = new Set(); let total = 0;
    for (let k = 0; k < 5; k++) {
      a = E.nextTable(a, R0); b = E.nextTable(b, R0);
      assert.equal(a.code, b.code); assert.equal(E.decode(a.code, R0).t.key, b.key); assert.ok(!codes.has(a.code)); codes.add(a.code);
      const cards = game === "imp" ? [E.impDeal(a).pair] : game === "heads" ? [0, 1].flatMap(n => a.ids.flatMap((_, p) => E.headsWords(a, p, n).map(c => c.x))) : game === "wolf" ? [] : E.plan(a).filter(c => c.turn !== null).map(c => c.x || c.truth.x);
      if (k) { total += cards.length; cards.forEach(c => shown.add(c)); } /* the first step here goes from seed 1023 back to 0 */
    }
    assert.ok(shown.size >= total * (game === "heads" ? .85 : 1), `${game}: ${total - shown.size} of ${total} cards came round again within four rounds`);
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


/* ---------- phone games: played in silence, every move in a player's own row ---------- */
const tableOf = (game, ids, opts = {}, seed = 5, themes = []) => E.makeTable({ game, ids, opts: { ...E.DEF[game], ...opts }, themes, seed }, R0);
const copy = x => JSON.parse(JSON.stringify(x));
const put = (rows, id, k, v) => { rows[id] = { ...(rows[id] || {}), [k]: v }; };

test("phone games have cards of the right shape", () => {
  assert.deepEqual(E.PHONE, ["dice", "tween", "fib", "doodle"]);
  assert.deepEqual(E.ORDER.slice(0, 7), ["wolf", "imp", "kepo", "deep", "likely", "tod", "heads"], "the first games keep their place in the code");
  for (const g of E.PHONE) { assert.ok(E.MINP[g] >= 2 && E.MINP[g] <= E.MAXP); assert.ok(E.DEF[g] && E.OPTS[g]); }
  for (const t of D.games.tween) {
    assert.ok(t.c.length >= E.MAXP * 3, `${t.id}: ${t.c.length} lines isn't enough for six players and three clues each`);
    for (const c of t.c) { const p = c.split("|"); assert.equal(p.length, 2, c); assert.ok(p[0] && p[1] && p[0] !== p[1], c); for (const x of p) assert.ok(x.length <= 22, `"${x}" is too long for one end of the line`); }
  }
  for (const t of D.games.fib) {
    assert.ok(t.c.length >= 3 * E.LEN.fib[2], `${t.id}: only ${t.c.length} questions`);
    for (const c of t.c) {
      const p = c.split("|"); assert.equal(p.length, 2, c);
      assert.ok(p[0].endsWith("?") && p[0].length <= 78, `"${p[0]}"`);
      assert.ok(p[1].length >= 1 && p[1].length <= 36 && !/[.!?]$/.test(p[1]), `"${p[1]}"`);
      assert.equal(E.fibTidy(p[1]), p[1], `"${p[1]}" should look the way a typed answer will`);
      assert.ok(!E.sameAnswer(p[0]).includes(E.sameAnswer(p[1])) || E.sameAnswer(p[1]).length < 4, `the answer is inside the question: ${c}`);
    }
  }
  for (const t of D.games.doodle) assert.ok(t.c.length >= 24, `${t.id}: only ${t.c.length} words`);
});

test("liar's dice: every phone holds the same secret dice", () => {
  const t = tableOf("dice", CREW, { d: 2 }), counts = Object.fromEntries(CREW.map(id => [id, 5]));
  const a = E.diceRoll(t, 0, counts), b = E.diceRoll(E.decode(E.encode(t, R0), R0).t, 0, counts);
  assert.deepEqual(a, b);
  for (const id of CREW) { assert.equal(a[id].length, 5); for (const d of a[id]) assert.ok(d >= 1 && d <= 6); assert.deepEqual(a[id], [...a[id]].sort()); }
  assert.notDeepEqual(E.diceRoll(t, 1, counts), a, "a new round rolls again");
  /* the dice are fair: over many rounds every face turns up about a sixth of the time */
  const seen = [0, 0, 0, 0, 0, 0, 0]; let n = 0;
  for (let r = 0; r < 400; r++) for (const hand of Object.values(E.diceRoll(t, r, counts))) for (const d of hand) { seen[d]++; n++; }
  for (let f = 1; f <= 6; f++) assert.ok(seen[f] > n / 6 * .85 && seen[f] < n / 6 * 1.15, `face ${f}: ${seen[f]} of ${n}`);
  assert.equal(E.diceHits({ a: [1, 3, 3], b: [3, 5] }, 3, false), 3);
  assert.equal(E.diceHits({ a: [1, 3, 3], b: [3, 5] }, 3, true), 4, "wild ones count as any face");
});

test("liar's dice: bids go up, a call costs somebody a die, and the last one standing wins", () => {
  assert.ok(E.diceBeats(1, 1, null)); assert.ok(E.diceBeats(3, 2, { q: 2, f: 6 })); assert.ok(E.diceBeats(2, 5, { q: 2, f: 4 }));
  assert.ok(!E.diceBeats(2, 4, { q: 2, f: 4 })); assert.ok(!E.diceBeats(2, 3, { q: 2, f: 4 })); assert.ok(!E.diceBeats(1, 6, { q: 2, f: 1 }));
  for (let run = 0; run < 120; run++) {
    const r = E.rngOf("dice" + run), n = 2 + run % 5, wild = run % 2, t = tableOf("dice", CREW.concat("zoe").slice(0, n).filter(id => R2.crew.concat(R2.guests).includes(id)), { d: run % 3, wild }, run), rows = {};
    let S = E.diceGame(t, rows), moves = 0, dice0 = S.total;
    assert.equal(S.total, t.ids.length * E.DICE[run % 3]); assert.equal(S.turn, S.ord[0]); assert.equal(S.k, 0);
    while (!S.winner) {
      const last = S.bids[S.bids.length - 1], lo = wild ? 2 : 1;
      /* a move made by someone whose turn it isn't changes nothing */
      const other = t.ids.find(id => id !== S.turn); const bogus = copy(rows); put(bogus, other, S.k, last ? "L" : [1, lo]);
      assert.equal(E.diceGame(t, bogus).k, S.k, "only the player whose turn it is can move");
      if (last) { const low = copy(rows); put(low, S.turn, S.k, [last.q, last.f]); assert.equal(E.diceGame(t, low).k, S.k, "a bid that doesn't go up is ignored"); }
      else { const early = copy(rows); put(early, S.turn, S.k, "L"); assert.equal(E.diceGame(t, early).k, S.k, "nobody can call a liar before the first bid"); }
      const canRaise = !last || last.q < S.total || last.f < 6;
      if (last && (!canRaise || r() < .3)) put(rows, S.turn, S.k, "L");
      else { let q = last ? last.q : 1, f = last ? last.f + 1 : lo + Math.floor(r() * (7 - lo)); if (f > 6) { q++; f = lo; } if (r() < .3 && q < S.total) q++; put(rows, S.turn, S.k, [q, f]); }
      const N = E.diceGame(t, rows); assert.equal(N.k, S.k + 1, "a move moves the game on by one");
      if (N.past.length > S.past.length) {
        const R = N.past[N.past.length - 1]; assert.equal(R.hits, E.diceHits(R.dice, R.f, !!wild));
        assert.equal(R.loser, R.hits >= R.q ? R.caller : R.bidder, "the bidder loses a bluff, the caller loses a true bid");
        assert.equal(N.total, S.total - 1); if (!N.winner) { assert.equal(N.bids.length, 0); assert.equal(N.turn, N.counts[R.loser] ? R.loser : N.turn); assert.ok(N.counts[N.turn] > 0); }
      } else { assert.notEqual(N.turn, S.turn); assert.ok(N.counts[N.turn] > 0, "someone with no dice left never gets a turn"); }
      for (const id of t.ids) assert.equal((N.dice[id] || []).length, N.winner ? N.dice[id].length : N.counts[id]);
      S = N; assert.ok(++moves < 3000);
    }
    assert.equal(S.total, S.counts[S.winner]); assert.equal(S.out.length, t.ids.length - 1); assert.equal(S.turn, null); assert.equal(S.past.length, dice0 - S.total);
    /* another phone that got the rows in another order, with rubbish mixed in, sees the same game */
    const mixed = {}; for (const id of [...t.ids].reverse()) mixed[id] = Object.fromEntries(Object.entries(rows[id] || {}).reverse()); mixed.nobody = { 0: "L" }; mixed[t.ids[0]].zz = [9, 9];
    assert.deepEqual(copy(E.diceGame(t, mixed)), copy(S));
  }
  for (const junk of [null, undefined, 5, "x", { ejak: null }, { ejak: 7 }, { ejak: { 0: [1.5, 2] } }, { ejak: { 0: [0, 2] } }, { ejak: { 0: [1, 7] } }, { ejak: { 0: { q: 1 } } }]) assert.doesNotThrow(() => E.diceGame(tableOf("dice", CREW), junk));
  const tw = tableOf("dice", CREW, { wild: 1 }), first = E.diceGame(tw, {}).turn;
  assert.equal(E.diceGame(tw, { [first]: { 0: [1, 1] } }).k, 0, "with wild ones nobody can bid on ones");
});

test("in between: a clue, a marker each, and points for landing close", () => {
  assert.deepEqual([0, 4, 5, 10, 11, 18, 19, 28, 29, 100].map(E.tweenPts), [4, 4, 3, 3, 2, 2, 1, 1, 0, 0]);
  for (const len of [0, 1, 2]) for (const n of [2, 3, 5, 6]) {
    const ids = CREW.concat("zoe").slice(0, n), R = E.makeRoster(CREW, ["zoe"]), t = E.makeTable({ game: "tween", ids, opts: { len }, themes: [], seed: 40 + n }, R), rows = {};
    let G = E.tweenGame(t, rows); const total = n * E.LEN.tween[len];
    assert.equal(G.rounds.length, total); assert.equal(G.cur, 0); assert.ok(!G.over);
    assert.equal(new Set(G.rounds.map(r => r.left + "|" + r.right)).size, total, "no line comes up twice");
    const gives = {}; G.rounds.forEach(r => gives[r.giver] = (gives[r.giver] || 0) + 1); for (const id of ids) assert.equal(gives[id], E.LEN.tween[len], "everyone gives the same number of clues");
    for (const r of G.rounds) { assert.ok(r.target >= 5 && r.target <= 95); assert.ok(r.left && r.right); assert.ok(!r.who.includes(r.giver)); }
    const want = Object.fromEntries(ids.map(id => [id, 0]));
    for (let i = 0; i < total; i++) {
      const r = G.rounds[i];
      put(rows, r.who[0], "g" + i, 50); assert.equal(Object.keys(E.tweenGame(t, rows).rounds[i].g).length, 0, "a marker placed before the clue doesn't count");
      put(rows, r.who[0], "c" + i, "not the giver"); assert.equal(E.tweenGame(t, rows).rounds[i].clue, "");
      rows[r.who[0]] = Object.fromEntries(Object.entries(rows[r.who[0]]).filter(([k]) => k !== "g" + i && k !== "c" + i));
      put(rows, r.giver, "c" + i, "  a   clue  "); G = E.tweenGame(t, rows); assert.equal(G.rounds[i].clue, "a clue"); assert.equal(G.cur, i);
      let sum = 0; r.who.forEach((id, j) => { const g = Math.max(0, Math.min(100, r.target + (j % 2 ? 1 : -1) * j * 7)); put(rows, id, "g" + i, g); const p = E.tweenPts(Math.abs(g - r.target)); want[id] += p; sum += p; if (j < r.who.length - 1) assert.equal(E.tweenGame(t, rows).cur, i); });
      want[r.giver] += Math.round(sum / r.who.length);
      G = E.tweenGame(t, rows); assert.equal(G.cur, i + 1); assert.ok(G.rounds[i].done);
    }
    assert.ok(G.over); assert.deepEqual(G.pts, want);
  }
  /* showing the answer early, and skipping a clue giver who has gone */
  const t = tableOf("tween", CREW), G0 = E.tweenGame(t, {}), r0 = G0.rounds[0], rows = {};
  put(rows, r0.who[0], "v0", 1); assert.equal(E.tweenGame(t, rows).cur, 0, "nothing to show before there is a clue and a guess");
  put(rows, r0.giver, "c0", "clue"); assert.equal(E.tweenGame(t, rows).cur, 0);
  put(rows, r0.who[1], "g0", r0.target); const G1 = E.tweenGame(t, rows); assert.equal(G1.cur, 1); assert.equal(G1.pts[r0.who[1]], 4); assert.equal(G1.pts[r0.giver], 4); assert.equal(G1.pts[r0.who[2]], 0);
  const r1 = G1.rounds[1]; put(rows, r1.who[0], "x1", 1); const G2 = E.tweenGame(t, rows); assert.equal(G2.cur, 2); assert.ok(G2.rounds[1].skipped); assert.deepEqual(G2.pts, G1.pts, "a skipped turn scores nothing");
  put(rows, G2.rounds[2].giver, "c2", "here"); put(rows, G2.rounds[3].giver, "c3", "too early");
  assert.equal(E.tweenGame(t, rows).cur, 2, "rounds are played in order");
  for (const junk of [null, 5, { ejak: "x" }, { ejak: { c0: 5, g0: "50", v0: null } }]) assert.doesNotThrow(() => E.tweenGame(t, junk));
});

test("fib or fact: fibs, votes and points", () => {
  assert.equal(E.sameAnswer("  The   Unicorn. "), E.sameAnswer("unicorn")); assert.equal(E.sameAnswer("A puffling!"), "puffling"); assert.notEqual(E.sameAnswer("A puffin"), E.sameAnswer("A puffling"));
  assert.equal(E.fibTidy("  the dot   over an i. "), "The dot over an i"); assert.equal(E.fibTidy(""), ""); assert.equal(E.fibTidy(7), "");
  for (const len of [0, 1, 2]) { const G = E.fibGame(tableOf("fib", CREW, { len }), {}); assert.equal(G.rounds.length, E.LEN.fib[len]); assert.equal(new Set(G.rounds.map(r => r.q)).size, G.rounds.length); }
  const t = tableOf("fib", CREW.slice(0, 4)), [a, b, c, d] = t.ids, rows = {}, r0 = E.fibGame(t, rows).rounds[0];
  assert.ok(r0.q.endsWith("?") && r0.truth);
  put(rows, a, "f0", r0.truth.toLowerCase() + "."); assert.equal(E.fibGame(t, rows).rounds[0].wrote.length, 0, "the real answer isn't a fib");
  put(rows, a, "f0", "a made up thing"); put(rows, b, "f0", "A made-up thing!"); put(rows, c, "f0", "something else");
  let G = E.fibGame(t, rows), r = G.rounds[0];
  assert.ok(!r.go, "the vote waits for everyone"); assert.deepEqual(r.wrote.sort(), [a, b, c].sort());
  put(rows, a, "v0", "T"); assert.equal(Object.keys(E.fibGame(t, rows).rounds[0].votes).length, 0, "no votes before the vote has started");
  put(rows, d, "f0", "the fourth one"); G = E.fibGame(t, rows); r = G.rounds[0];
  assert.ok(r.go); assert.equal(r.options.length, 4, "the truth, and three different fibs: two friends wrote the same one");
  assert.equal(r.options.filter(o => o.truth).length, 1); assert.deepEqual(r.options.find(o => o.by.includes(a)).by.sort(), [a, b].sort());
  assert.deepEqual(r.options.map(o => o.text), E.fibGame(t, { [d]: rows[d], [c]: rows[c], [b]: rows[b], [a]: rows[a] }).rounds[0].options.map(o => o.text), "every phone lists the answers in the same order");
  assert.deepEqual(r.votes, { [a]: "T" });
  put(rows, b, "v0", a); assert.ok(!(b in E.fibGame(t, rows).rounds[0].votes), "nobody can pick their own fib, even a shared one");
  rows[b] = { f0: rows[b].f0 }; put(rows, b, "v0", c); put(rows, c, "v0", b); put(rows, d, "v0", "nobody"); G = E.fibGame(t, rows);
  assert.equal(G.cur, 0, "a vote for nothing doesn't count"); assert.equal(Object.keys(G.rounds[0].votes).length, 3);
  rows[d] = { f0: rows[d].f0 }; put(rows, d, "v0", a); G = E.fibGame(t, rows); r = G.rounds[0];
  assert.ok(r.done); assert.equal(G.cur, 1);
  assert.deepEqual(G.pts, { [a]: 2 + 2, [b]: 2, [c]: 1, [d]: 0 }, "two for the truth, one for each friend a fib fooled; a shared fib pays both writers");
  /* starting the vote and showing the answer without waiting */
  put(rows, a, "f1", "only one fib"); assert.ok(!E.fibGame(t, rows).rounds[1].go);
  put(rows, b, "go1", 1); let r1 = E.fibGame(t, rows).rounds[1]; assert.ok(r1.go); assert.equal(r1.options.length, 2);
  put(rows, c, "f1", "a late fib"); const late = E.fibGame(t, rows).rounds[1]; assert.equal(late.options.length, 3);
  assert.deepEqual(late.options.filter(o => o.key !== c).map(o => o.key), r1.options.map(o => o.key), "a fib that arrives late doesn't move the others");
  put(rows, b, "v1", "T"); put(rows, d, "v1", a); assert.equal(E.fibGame(t, rows).cur, 1);
  put(rows, d, "rv1", 1); G = E.fibGame(t, rows); assert.equal(G.cur, 2); assert.deepEqual(G.rounds[1].got, { [a]: 1, [b]: 2, [c]: 0, [d]: 0 });
  for (const junk of [null, 5, { ejak: { f0: 5, v0: 7, go0: 0 } }]) assert.doesNotThrow(() => E.fibGame(t, junk));
});

test("doodle chain: drawings pack small and come back the same", () => {
  assert.equal(E.packInk([]), "-"); assert.deepEqual(E.unpackInk("-"), []); assert.ok(E.inkOk("-"));
  const strokes = [{ c: 0, p: [0, 0, 255, 255, 128, 3] }, { c: 3, p: [10, 20] }, { c: 2, p: [5, 6, 7, 8] }], ink = E.packInk(strokes);
  assert.ok(E.inkOk(ink)); assert.deepEqual(E.unpackInk(ink), strokes);
  assert.deepEqual(E.unpackInk(E.packInk([{ c: 9, p: [-4, 300, 12.4, 12.6] }])), [{ c: 1, p: [0, 255, 12, 13] }], "points are kept on the sheet");
  /* a scribble that never ends still fits in one row of the sheet */
  const r = E.rngOf("ink"), big = []; for (let s = 0; s < 40; s++) { const p = []; for (let i = 0; i < 800; i++) p.push(Math.floor(r() * 256), Math.floor(r() * 256)); big.push({ c: s % 4, p }); }
  const packed = E.packInk(big), back = E.unpackInk(packed);
  assert.ok(E.inkOk(packed) && packed.length <= 4400, `a full sheet is ${packed.length} characters`);
  assert.ok(back.reduce((n, s) => n + s.p.length / 2, 0) <= E.INK_MAX); assert.ok(back.every(s => s.p.length <= 510 && s.p.length % 2 === 0));
  for (const junk of ["", null, 5, "<svg>", "@@@@", "A".repeat(5000), "QQ=="]) assert.doesNotThrow(() => E.unpackInk(junk));
  assert.ok(!E.inkOk("<svg onload=x>")); assert.ok(!E.inkOk("A".repeat(5000))); assert.deepEqual(E.unpackInk("not base64!"), []);
});

test("doodle chain: every chain visits a new player each pass, and ends in hearts", () => {
  const dot = E.packInk([{ c: 0, p: [1, 2, 3, 4] }]);
  for (const n of [3, 4, 5, 6]) for (const len of [0, 1]) {
    const R = E.makeRoster(CREW, ["zoe"]), ids = CREW.concat("zoe").slice(0, n), t = E.makeTable({ game: "doodle", ids, opts: { len, sec: 1 }, themes: [], seed: 60 + n }, R), rows = {};
    let G = E.doodleGame(t, rows); const steps = Math.min(n, len ? 6 : 4);
    assert.equal(G.steps, steps); assert.equal(G.cur, 0); assert.equal(G.chains.length, n); assert.equal(new Set(G.chains.map(c => c.word)).size, n, "everyone starts with a different word");
    for (let s = 0; s < steps; s++) {
      G = E.doodleGame(t, rows); assert.equal(G.cur, s);
      assert.deepEqual(G.chains.map(c => c.items[s].by).sort(), [...ids].sort(), "in every pass each player holds exactly one chain");
      for (const c of G.chains) {
        assert.equal(new Set(c.items.map(i => i.by)).size, c.items.length, "a chain never comes back to someone who had it");
        if (s === 0) { assert.equal(c.items[0].by, c.owner); assert.equal(E.doodleSee(c, 0), c.word); }
        else if (s % 2) assert.equal(E.doodleSee(c, s), dot); else assert.equal(E.doodleSee(c, s), `guess ${c.j}.${s - 1}`);
      }
      G.chains.forEach((c, k) => { put(rows, c.items[s].by, "s" + s, s % 2 ? `guess ${c.j}.${s}` : dot); if (k < n - 1) assert.equal(E.doodleGame(t, rows).cur, s, "the pass waits for everyone"); });
    }
    G = E.doodleGame(t, rows); assert.ok(G.over); assert.ok(!G.allVoted);
    for (const c of G.chains) { assert.equal(c.items.length, steps); c.items.forEach((it, s) => assert.equal(it.draw, s % 2 === 0)); }
    /* hearts: one each, never for your own drawing */
    const mine = G.chains[0].items[0]; put(rows, mine.by, "fv", "0.0"); assert.equal(Object.keys(E.doodleGame(t, rows).votes).length, 0, "no heart for your own drawing");
    rows[mine.by] = Object.fromEntries(Object.entries(rows[mine.by]).filter(([k]) => k !== "fv"));
    put(rows, ids.find(id => id !== mine.by), "fv", "0.1"); assert.equal(Object.keys(E.doodleGame(t, rows).votes).length, 0, "a guess can't get a heart");
    for (const id of ids) { const j = id === mine.by ? G.chains.findIndex(c => c.items[0].by !== id) : 0; rows[id] = { ...rows[id], fv: j + ".0" }; }
    G = E.doodleGame(t, rows); assert.ok(G.allVoted); assert.equal(Object.values(G.pts).reduce((x, y) => x + y), n); assert.equal(G.pts[mine.by], n - 1);
  }
  /* carrying on without someone: the next player still has something to draw or to guess */
  const t = tableOf("doodle", CREW.slice(0, 4)), rows = {}, G0 = E.doodleGame(t, rows), [p0, p1, p2, p3] = G0.ord;
  for (const id of [p0, p1, p2]) put(rows, id, "s0", dot);
  assert.equal(E.doodleGame(t, rows).cur, 0); put(rows, p0, "k0", 1);
  let G = E.doodleGame(t, rows); assert.equal(G.cur, 1);
  const hole = G.chains.find(c => c.owner === p3); assert.equal(hole.items[0].v, ""); assert.equal(E.doodleSee(hole, 1), "", "the next player sees that nothing arrived");
  for (const id of [p1, p2, p3]) put(rows, id, "s1", "a guess by " + id); put(rows, p1, "k1", 1);
  G = E.doodleGame(t, rows); assert.equal(G.cur, 2);
  const gap = G.chains.find(c => c.items[1].by === p0); assert.equal(E.doodleSee(gap, 2), gap.word, "with no guess to draw, the word itself is passed on");
  put(rows, p0, "s0", "<script>"); assert.doesNotThrow(() => E.doodleGame(t, rows));
  for (const junk of [null, 5, { ejak: { s0: 5, fv: "9.9", k0: 0 } }, { ejak: { fv: "x" } }]) assert.doesNotThrow(() => E.doodleGame(t, junk));
});

test("a phone with half an update can't read tables as something else", () => {
  /* the version phones compare covers the cards, the list of games in the code and the way cards are dealt */
  assert.ok(E.VER.startsWith(`${D.v}.${E.ORDER.length}.`));
  const t = E.makeTable({ game: "imp", ids: ["ejak", "fathin", "thania"], opts: E.DEF.imp, themes: [], seed: 5 }, R0), code = E.encode(t, R0);
  assert.equal(E.decode(code, R0).t.key, t.key);
  /* no cards for a game on this phone: the code is refused, not a crash */
  const keep = D.games.dice; delete D.games.dice;
  try {
    const dice = String(BigInt(code) / 37n / BigInt(E.ORDER.length) * BigInt(E.ORDER.length) * 37n + BigInt(E.ORDER.indexOf("dice")) * 37n).padStart(8, "0");
    assert.doesNotThrow(() => E.decode(dice, R0));
    assert.equal(E.decode(dice, R0).err, "check");
    assert.equal(E.decode(code, R0).t.key, t.key, "the other games still read");
  } finally { D.games.dice = keep; }
});

test("phone games: late words fill in, and nobody's row can break the table", () => {
  const ids = ["ejak", "fathin", "thania"], mk = g => E.makeTable({ game: g, ids, opts: E.DEF[g], themes: [], seed: 3 }, R0);
  /* a skipped clue giver whose clue arrives after all: the clue stands and the round is played */
  const tw = mk("tween"), g0 = E.tweenGame(tw, {}).rounds[0].giver, other = ids.find(id => id !== g0);
  assert.equal(E.tweenGame(tw, { [other]: { x0: 1 } }).cur, 1);
  const late = E.tweenGame(tw, { [other]: { x0: 1 }, [g0]: { c0: "warm" } });
  assert.equal(late.cur, 0); assert.equal(late.rounds[0].skipped, false);
  /* a fib that arrives after the vote began keeps every earlier answer in its place */
  const fb = mk("fib"), a = E.fibGame(fb, { ejak: { f0: "one", go0: 1 }, fathin: { f0: "two" } }).rounds[0].options.map(o => o.text);
  const b = E.fibGame(fb, { ejak: { f0: "one", go0: 1 }, fathin: { f0: "two" }, thania: { f0: "three" } }).rounds[0].options.map(o => o.text);
  assert.deepEqual(b.filter(x => a.includes(x)), a);
  /* a drawing that arrives after the starter carried on is still in its chain */
  const dd = mk("doodle"), ink = E.packInk([{ c: 0, p: [10, 10, 200, 200] }]);
  const G = E.doodleGame(dd, { ejak: { s0: ink, k0: 1 }, fathin: { s0: ink }, thania: {} }); assert.equal(G.cur, 1);
  const G2 = E.doodleGame(dd, { ejak: { s0: ink, k0: 1 }, fathin: { s0: ink }, thania: { s0: ink } }); assert.equal(G2.cur, 1);
  assert.ok(G2.chains.every(c => c.items[0].v === ink));
  /* rubbish in a row is ignored, whatever the game */
  const junk = { ejak: { s0: 5, k0: {}, fv: "9.9", f0: ["x"], v0: null, c0: 7, g0: "50", x0: [], 0: "LL", 1: [0, 9], go0: "", rv0: 0 }, fathin: null, thania: "nope", stranger: { 0: [1, 1] } };
  for (const g of E.PHONE) assert.doesNotThrow(() => (g === "dice" ? E.diceGame : g === "tween" ? E.tweenGame : g === "fib" ? E.fibGame : E.doodleGame)(mk(g), junk), g);
});

test("Heads up: tonight doesn't open with last night's songs, and themes still take turns", () => {
  const song = D.games.heads.findIndex(t => t.id === "song"), film = D.games.heads.findIndex(t => t.id === "film");
  const one = E.makeTable({ game: "heads", ids: CREW, opts: { ...E.DEF.heads }, themes: [song], seed: 5 }, R0);
  const plain = E.headsTurn(one, 0, 0, []), last = new Map(plain.map((c, i) => [c.h, i + 1]));
  const before = c => last.get(c.h) || 0;
  assert.deepEqual(E.headsTurn(one, 0, 0, [], undefined, () => 0), plain);
  const tonight = E.headsTurn(one, 0, 0, [], undefined, before);
  assert.equal(tonight.length, plain.length);
  assert.ok(tonight.every(c => !last.has(c.h)), "a song from last night came up while new ones were left");
  const all = E.pool("heads", [song]).length, whole = E.headsTurn(one, 0, 0, [], all, before);
  assert.equal(new Set(whole.map(c => c.h)).size, all);
  assert.deepEqual(whole.slice(-plain.length).map(c => c.h), plain.map(c => c.h)); // last night's come at the very end, oldest first
  const two = E.makeTable({ game: "heads", ids: CREW, opts: { ...E.DEF.heads }, themes: [song, film], seed: 5 }, R0);
  const mix = E.headsTurn(two, 0, 0, [], 40, c => c.th === film ? 1 : 0); // every film was seen before, no song was
  assert.ok(Math.abs(mix.filter(c => c.th === film).length - 20) <= 6, "the songs crowded out the films");
});
