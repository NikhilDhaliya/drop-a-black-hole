import test from 'node:test';
import assert from 'node:assert/strict';
import { EDGE, FUTURE, ROW, NEXT, NOW, OURS, SAID, STARS_A_YEAR, STARS_NEAR, SUN, TODAY, WORLDS, atOf, clockAt, factsAt, hears, makeSkies, meanOf, momentAt, nearPair, nearSun, nearestOf, nextOf, nowAt, ourYears, quietAt, rateOf, ahead, settingOf, yearAt } from '../src/physics/others.ts';

const near = (a, b, by, what) => assert.ok(Math.abs(a - b) <= by, `${what}: ${a}, expected ${b} ± ${by}`);
const PRESETS = { few: { life: 100, send: 50, lasts: 5000 }, drake: { life: 1, send: 7, lasts: 1e5 }, many: { life: 1, send: 1, lasts: 1e7 }, lasting: { life: 1000, send: 1000, lasts: 1e8 }, alone: { life: 1e12, send: 300, lasts: 1e4 } };
const at0 = (x, y, z, from, to) => ({ x, y, z, from, to, ring: true, far: 0, sun: 0 });

test('the measured part', () => {
  near(STARS_A_YEAR, 2.9, 0.1, 'stars born a year: 1.65 Suns (Licquia and Newman 2015) of 0.57 Suns each (Kroupa 2001)');
  { const part = (a, b, p) => (b ** (p + 1) - a ** (p + 1)) / (p + 1), k = 0.5; near((part(0.08, 0.5, -0.3) + k * part(0.5, 100, -1.3)) / (part(0.08, 0.5, -1.3) + k * part(0.5, 100, -2.3)), 0.574, 0.002, 'mean new star, Suns, from Kroupa’s curve'); }
  near(STARS_A_YEAR * WORLDS, 0.86, 0.02, 'suitable new worlds a year'); assert.ok(WORLDS > 0.16 && WORLDS < 0.6, 'between small red stars (Dressing and Charbonneau 2015) and stars like the Sun (Bryson and others 2021)');
  assert.equal(OURS, NOW - 1936); near(STARS_NEAR * (4 / 3) * Math.PI * 32.616 ** 3, 339, 0.5, 'systems within 10 parsecs (Reyle and others 2021)'); near(STARS_NEAR * (4 / 3) * Math.PI * 90 ** 3, 7100, 60, 'systems within 90 light years');
});
test('what was said in 1961 and in 2018', () => {
  // Green Bank: 1 star a year, 0.2 to 0.5 with planets, 1 to 5 good ones, life and minds on all, 0.1 to 0.2 send, for 1,000 to 100 million years.
  const n = meanOf(settingOf(PRESETS.drake)); assert.ok(n > 1000 && n < 1e8, `inside what they agreed on: ${n}`); const r = rateOf(settingOf(PRESETS.drake)); assert.ok(r > 0.02 && r < 0.5, `inside their own product: ${r}`);
  // Sandberg, Drexler and Ord call us alone in the galaxy for N < 1, and alone in all we can see for N < 1e-10.
  assert.ok(meanOf(settingOf(PRESETS.alone)) < 1e-10);
});
test('the shape of the galaxy: the stars near the Sun give about the known number in all', () => {
  const all = (0.1 / 3.26156 ** 3) * (4 / 3) * Math.PI * 100 ** 3 / nearSun(100); assert.ok(all > 0.8e11 && all < 4e11, `${all} stars`);
  let was = 0; for (let d = 1; d < 9e4; d *= 1.3) { const s = nearSun(d); assert.ok(s >= was && s <= 1); was = s; } near(nearSun(2 * EDGE), 1, 0.001, 'all of them'); assert.equal(nearestOf(0.3), Infinity); assert.ok(nearestOf(1e4) < nearestOf(1e3));
  const q = makeSkies(settingOf(PRESETS.many)); const R = q.all.map((a) => Math.hypot(a.x, a.y)).sort((a, b) => a - b); near(R[R.length >> 1], 9070, 500, 'half of them within: 30% in the bulge, the rest in a disc that thins by 1/e every 8,480 light years'); assert.ok(R.at(-1) < EDGE + 15000);
});
test('how far apart they are: the counted tables, against the dice of the show', () => {
  const all = [1, 2, 3, 4, 5, 6].flatMap((luck) => makeSkies(settingOf({ ...PRESETS.many, luck })).all), apart = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z), middle = (a) => a.sort((x, y) => x - y)[a.length >> 1];
  for (const d of [6000, 13_000, 27_000, 40_000]) near(all.filter((a) => a.sun < d).length / all.length / nearSun(d), 1, d < 1e4 ? 0.12 : 0.05, `share within ${d} light years of the Sun`);
  for (const d of [3000, 9000, 20_000, 40_000]) { let n = 0; for (let i = 0; i + 1 < all.length; i += 2) if (apart(all[i], all[(i * 7 + 1) % all.length]) < d) n++; near(n / (all.length / 2) / nearPair(d), 1, d < 5000 ? 0.12 : 0.04, `pairs closer than ${d} light years`); }
  // The one next to each: thrown out in full. The average crowd round everybody is no help here, because most of the crowd is in the middle.
  for (const n of [10, 86, 1000, 12_300]) { const found = []; for (let from = 0; from + n <= all.length && found.length < 12_000; from += n) for (let i = 0; i < Math.min(n, 300); i++) { let best = Infinity; for (let j = 0; j < n; j++) if (j !== i) best = Math.min(best, apart(all[from + i], all[from + j])); found.push(best); } near(middle(found) / nextOf(n - 1), 1, 0.08, `half have the next of ${n} closer than`); }
  let was = Infinity; for (let n = 0; n < 1e9; n = n * 1.7 + 0.1) { const d = nextOf(n); assert.ok(d > 0 && d < was); was = d; }
  const q = makeSkies(settingOf(PRESETS.drake)); assert.equal(q.flock.length, q.all.length * ROW); { let i = 0; while (!ahead(77, 12_500)) assert.ok(++i < 1000); const a = makeSkies(settingOf({ ...PRESETS.drake, luck: 77 })).all[500], b = makeSkies(settingOf({ ...PRESETS.drake, luck: 77 })).all[500]; assert.deepEqual(a, b); }
});
test('who hears whom, by hand', () => {
  const a = at0(0, 0, 0, 0, 5000), b = (d, from, to) => at0(d, 0, 0, from, to);
  { const h = hears(a, b(1000, 0, 5000)); assert.equal(h.t, 1000); assert.equal(h.answered, 2000); assert.ok(h.still); } // both there: question and answer
  { const h = hears(a, b(3000, 0, 5000)); assert.equal(h.t, 3000); assert.ok(h.still && Number.isNaN(h.answered)); } // heard, but the answer takes until year 6,000
  { const h = hears(a, b(20000, 19000, 24000)); assert.equal(h.t, 20000); assert.ok(!h.still); } // the sender is long gone
  assert.equal(hears(a, b(20000, 0, 5000)), null); assert.equal(hears(a, b(1000, 7000, 9000)), null); { const h = hears(a, b(1000, 4000, 9000)); assert.equal(h.t, 4000); assert.equal(h.answered, 5000); } // begins to listen while the call is passing
});
test('chance is fair: over many throws as many send as Drake’s formula says, and as many calls pass Earth', () => {
  // Grimaldi, Marcy, Tellis and Drake 2018: on average as many calls pass over Earth as there are senders, whether these still exist or not.
  for (const p of [{ life: 100, send: 50, lasts: 5000 }, { life: 100, send: 10, lasts: 20_000 }, { life: 1000, send: 30, lasts: 300_000 }]) { const s = settingOf(p), N = meanOf(s); let send = 0, over = 0, n = 0; for (let luck = 1; luck <= 160; luck++) { const q = makeSkies({ ...s, luck }); for (const t of [-q.span, -q.span / 2, 0, FUTURE]) { const m = momentAt(q, t); send += m.sending; over += m.over; n++; } } near(send / n / N, 1, 0.12, `sending, N ${N.toFixed(1)}`); near(over / n / N, 1, 0.15, `passing Earth, N ${N.toFixed(1)}`); }
  // The number of answers to expect, against a count.
  { const q = makeSkies(settingOf({ life: 10, send: 50, lasts: 50_000 })); const some = makeSkies(settingOf(PRESETS.many)).all; let got = 0, n = 0; const L = 50_000, T = 6 * L; for (let i = 0; i + 1 < some.length; i += 2) for (let k = 0; k < 6; k++) { const from = -3 * L + T * ((i * 0.6180339 + k * 0.377) % 1), h = hears({ ...some[i], from: 0, to: L }, { ...some[i + 1], from, to: from + L }); n++; if (h && !Number.isNaN(h.answered)) got++; } near((q.rate * T * got) / n / q.ever, 1, 0.06, 'answers one can expect'); }
});
test('a dial that is turned up adds new ones and leaves the old where they are', () => {
  const a = makeSkies(settingOf({ life: 100, send: 50 })), b = makeSkies(settingOf({ life: 60, send: 50 })), key = (q) => new Set(q.all.map((x) => `${x.x} ${x.y}`)), B = key(b); assert.ok(b.all.length > a.all.length); for (const k of key(a)) assert.ok(B.has(k)); assert.deepEqual(makeSkies(settingOf({})).all, makeSkies(settingOf({})).all); assert.notDeepEqual(makeSkies(settingOf({ luck: 2 })).all, a.all);
});
test('the picture is drawn honestly: all of them, or a share that is said', () => {
  for (const p of Object.values(PRESETS)) { const q = makeSkies(settingOf(p)), alive = q.all.filter((a) => a.from <= 0 && a.to > 0).length; assert.ok(alive <= 13_500 && q.all.length < 45_000); if (q.mean > 100) near(alive / (q.mean * q.share), 1, 0.05, 'lights drawn'); if (q.share < 0.5) assert.match(JSON.stringify(factsAt(q, 0.3)) + nowAt(q, 0.01), /is drawn.*stands for/); }
  assert.equal(makeSkies(settingOf(PRESETS.alone)).all.length, 0); assert.match(nowAt(makeSkies(settingOf(PRESETS.alone)), 0.1), /^Silence/); assert.match(JSON.stringify(factsAt(makeSkies(settingOf(PRESETS.alone)), 0.2)), /nobody.*trillion years/);
  assert.ok(quietAt(makeSkies(settingOf(PRESETS.alone)), 0.3) && !quietAt(makeSkies(settingOf(PRESETS.alone)), 0.6)); for (let i = 0; i <= 200; i++) for (const p of [PRESETS.few, PRESETS.drake, { life: 1e4, send: 1e4 }]) { const q = makeSkies(settingOf(p)); if (quietAt(q, i / 200)) assert.equal(momentAt(q, yearAt(q, i / 200)).calls, 0, 'it hurries only where nothing can be seen'); if (i > 20) break; }
});
test('time runs forwards, and the words hold together at every setting', () => {
  const bad = /NaN|undefined|Infinity|no end|for ever|null|\b1 (stars|years|light years)\b/;
  for (const life of [1, 100, 1e4, 1e8, 1e12]) for (const send of [1, 50, 1e3, 1e6]) for (const lasts of [100, 1000, 5000, 1e5, 1e7, 1e9]) for (const worlds of [0.05, 0.3, 1.5]) {
    const s = settingOf({ life, send, lasts, worlds }), q = makeSkies(s, 48, 4000), say = JSON.stringify(s); assert.equal(yearAt(q, 0), -q.span); near(yearAt(q, 1), FUTURE, 1e-6, 'the end'); let last = -Infinity, ball = 0;
    for (let i = 0; i <= 80; i++) { const at = i / 80, t = yearAt(q, at), y = ourYears(at); assert.ok(t >= last && y >= ball, `${say} ${at}`); last = t; ball = y; const w = clockAt(q, at) + nowAt(q, at) + JSON.stringify(factsAt(q, at)) + SAID.play(q); assert.ok(!bad.test(w), `${say} ${at}: ${w}`); }
    let e0 = 0; for (const e of q.told) { assert.ok(e.at >= e0 && e.at <= 1, `${say}: ${e.at} after ${e0}`); e0 = e.at; assert.ok(!bad.test(e.when + e.text), `${say}: ${e.when} ${e.text}`); }
  }
  assert.ok(Math.abs(yearAt(makeSkies(settingOf({})), TODAY) + OURS) < 1); near(ourYears(NEXT), OURS, 1e-9, 'our ball today'); { const q = makeSkies(settingOf({})); for (const t of [-1.5e5, -4e4, 5, 900, 3e4]) near(yearAt(q, atOf(q, t)), t, 1, 'there and back'); }
  assert.deepEqual(settingOf({ life: 'x', send: -4, lasts: 1e30 }), { life: 100, send: 1, lasts: 1e9, worlds: 0.3, luck: 1 }); assert.ok(SUN[0] < 0);
});
