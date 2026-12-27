// Today's puzzle: the list, the rules, and whole puzzles played through with every body in them. Run: node --test tests/daily.test.mjs
// The whole list is proved by `node tools/daily.mjs prove 0 1`, which takes much longer; here it is every 41st day. Rules and numbers: docs/daily.md
import test from 'node:test';
import assert from 'node:assert/strict';
import { statSync } from 'node:fs';
import { DAYS, dailyFor, numberOf, onDial, puzzle, shareText } from '../src/daily.ts';
import { KINDS, NAMED, play, skyAt, starOf } from '../src/daily-kinds.ts';
import { World } from '../src/physics/world.ts';
import { makeTrack } from '../src/physics/star.ts';
import { GM } from '../src/types.ts';

const all = Array.from({ length: DAYS }, (_, i) => puzzle(i + 1)), some = all.filter((_, i) => i % 41 === 0), D0 = Date.UTC(2026, 11, 26);
const words = (d) => [d.title, d.text, d.win, d.may, d.over, d.hint, d.learned, ...d.dials.flatMap((x) => [x.label, x.unit])];
const broken = /NaN|undefined|null|Infinity|no end|×|object/, dice = (seed) => { let s = seed; return () => { s = (s * 1103515245 + 12345) % 2147483648; return s / 2147483648; }; };
const any = (d, r) => Object.fromEntries(d.dials.map((x) => [x.id, onDial(x, x.min + (x.max - x.min) * r())]));
/** As a page plays it: `fps` pictures a second, slower where the puzzle asks for it. */
const live = (p, v, fps, r) => { const w = new World(p.build(v), 60), j = p.judge(v); let s = j(w), n = 0; while (!s.done && w.t < p.end * 1.5) { const t = w.t; w.advance((p.pace * (s.slow ?? 1) * (r ? 0.4 + 1.2 * r() : 1)) / fps); assert.ok(w.t > t, 'time runs forwards'); s = j(w); n++; assert.doesNotMatch(s.say, broken); } return { ...s, n, seconds: n / fps }; };

test('two years and more, one a day, each different, small enough', () => {
  assert.ok(DAYS >= 731, `${DAYS} days`); assert.ok(all.every(Boolean)); assert.ok(statSync(new URL('../src/daily-list.ts', import.meta.url)).size < 40 * 1024);
  const asked = new Set(all.map((d) => `${d.id}|${d.title}|${d.id === 'shot' ? d.text.replace(/The Moon is .*? today/, '') : d.text}|${d.win}|${d.may}`)); assert.equal(asked.size, DAYS, 'no puzzle twice');
  for (let i = 1; i < DAYS; i++) assert.notEqual(all[i].id, all[i - 1].id, `day ${i + 1} is of the same kind as the day before`); assert.ok(new Set(all.map((d) => d.id)).size >= 6);
});
test('the day is the visitor’s own calendar day', () => {
  assert.equal(numberOf(new Date(2026, 11, 26, 0, 0, 1)), 1); assert.equal(numberOf(new Date(2026, 11, 26, 23, 59)), 1); assert.equal(numberOf(new Date(2026, 11, 27)), 2); assert.equal(numberOf(new Date(2027, 6, 1, 12)), 188);
  assert.equal(dailyFor(new Date(2026, 11, 25, 12)).n, 1, 'before the first day there is the first one'); assert.equal(dailyFor(new Date(2026, 11, 26, 12)).n, 1); assert.equal(dailyFor(new Date(2026, 11, 26 + DAYS - 1, 12)).n, DAYS); assert.equal(dailyFor(new Date(2026, 11, 26 + DAYS, 12)), null); assert.equal(puzzle(1.5), null); assert.equal(puzzle(0), null);
  assert.equal(all[9].date.toISOString(), '2027-01-04T00:00:00.000Z');
});
test('every day has rules in words and one to three dials that make sense', () => {
  for (const d of all) {
    for (const t of words(d)) assert.ok(typeof t === 'string' && !broken.test(t) && !/[!–—]/.test(t), `day ${d.n}: ${t}`); for (const t of [d.text, d.win, d.may, d.over, d.hint, d.learned]) assert.match(t, /^[A-Z“].*\.$/, `day ${d.n}: ${t}`);
    assert.ok(d.dials.length >= 1 && d.dials.length <= 3); assert.ok(d.end / d.pace >= 5 && d.end / d.pace <= 45, `day ${d.n}`);
    for (const x of d.dials) { assert.ok(x.min < x.max && x.step > 0 && (x.max - x.min) / x.step <= 1000, `day ${d.n} ${x.label}`); assert.equal(onDial(x, x.value), x.value, `day ${d.n} ${x.label}: ${x.value}`); assert.equal(onDial(x, d.way[x.id]), d.way[x.id], `day ${d.n} ${x.label}: ${d.way[x.id]}`); }
    assert.ok(d.dials.some((x) => { const at = (d.way[x.id] - x.min) / (x.max - x.min); return at > 0.03 && at < 0.97; }), `day ${d.n}: the answer is at the end of a dial`);
  }
});
test('the known answer wins, slow screen or fast; where the dials stand at first does not', () => {
  for (const d of some) {
    for (const [fps, r] of [[10, null], [60, dice(d.n)]]) { const s = live(d.puzzle, d.way, fps, r); assert.equal(s.done, 'won', `day ${d.n} ${d.title} at ${fps}: ${s.say}`); assert.equal(s.close, 1); assert.ok(s.seconds < 40, `day ${d.n}: ${s.seconds} s`); }
    assert.notEqual(live(d.puzzle, any(d, () => 0), 30).done, 'won', `day ${d.n}: won at the low end`); assert.notEqual(live(d.puzzle, any(d, () => 1), 30).done, 'won', `day ${d.n}: won at the high end`);
    const s = live(d.puzzle, Object.fromEntries(d.dials.map((x) => [x.id, x.value])), 30); assert.notEqual(s.done, 'won', `day ${d.n}`); assert.ok(s.done && s.tell && s.turn && s.close >= 0 && s.close < 1, `day ${d.n}: ${JSON.stringify(s)}`);
  }
});
test('the number of pictures a second does not change what happens', () => {
  for (const d of some) { const r = dice(d.n + 7); for (let k = 0; k < 2; k++) { const v = any(d, r), a = live(d.puzzle, v, 12, r), b = live(d.puzzle, v, 60); assert.equal(a.done, b.done, `day ${d.n} ${JSON.stringify(v)}: ${a.say} / ${b.say}`); assert.deepEqual(a.turn, b.turn, `day ${d.n} ${JSON.stringify(v)}`); assert.ok(Math.abs(a.close - b.close) < 0.03, `day ${d.n} ${JSON.stringify(v)}: ${a.close} / ${b.close}`); } }
});
test('somebody who only follows the hints gets there in a few tries', () => {
  const tries = [];
  for (const d of some) { const thin = puzzle(d.n, true).puzzle, r = dice(3 * d.n + 1);
    for (let k = 0; k < 4; k++) {
      const v = any(d, r), lim = Object.fromEntries(d.dials.map((x) => [x.id, [x.min, x.max]])); let n = 1;
      for (; n < 20; n++) { const s = play(thin, v, thin.end / 150); if (s.done === 'won') break; const [id, way] = s.turn, x = d.dials.find((q) => q.id === id), l = lim[id]; l[way > 0 ? 0 : 1] = v[id];
        if (l[1] - l[0] < 1.5 * x.step) { const w = 0.15 * (x.max - x.min); l[0] = Math.max(x.min, v[id] - (way < 0 ? w : 0)); l[1] = Math.min(x.max, v[id] + (way > 0 ? w : 0)); } v[id] = onDial(x, (l[0] + l[1]) / 2 + (r() - 0.5) * x.step); }
      tries.push(n); assert.ok(n < 16, `day ${d.n} ${d.title}: ${n} tries`);
    } }
  const mean = tries.reduce((a, b) => a + b) / tries.length; assert.ok(mean > 2 && mean < 6, `${mean} tries`);
});

// ---------------------------------------------------------------- the numbers in the words
test('a lighter or heavier Sun: the year is what the energy of the path says', () => { // vis-viva: a planet that keeps its speed at 1 AU gets a = 1 / (2 - 1/M), year = sqrt(a^3 / M)
  const p = (sun) => { const q = KINDS.year(D0, ['neptune', 300, 340, 10, 900, 1], [100], true), w = new World(q.build({ sun }), 1), s = w.body('sun'), b = w.body('neptune'), r = Math.hypot(...b.pos.map((x, i) => x - s.pos[i])), v2 = b.vel.reduce((t, x, i) => t + (x - s.vel[i]) ** 2, 0), a = 1 / (2 / r - v2 / (GM * s.m)); return a > 0 ? Math.sqrt(a ** 3 / s.m) : Infinity; }, one = p(100);
  assert.ok(p(75) / one > 2 && p(75) / one < 2.4); assert.ok(p(48) === Infinity); assert.ok(p(200) / one < 0.5); assert.ok(Math.abs(p(400) / one - 0.216) < 0.02);
  const year = (sun) => play(KINDS.year(D0, ['earth', 690, 770, 40, 100, 1], [100], false), { sun }).say.match(/after (\d+) days/)[1]; // at the end of December Earth is nearest to the Sun, 0.9833 AU: at 75% that makes 1.526 AU and 795 days
  for (const sun of [75, 78, 85]) { const r = 0.9833, a = 1 / (2 / r - (2 / r - 1) / (sun / 100)), days = 365.256 * Math.sqrt(a ** 3 / (sun / 100)); assert.ok(Math.abs(Number(year(sun)) / days - 1) < 0.01, `${sun}%: ${year(sun)} and ${days} days`); }
});
test('the shot at the Moon: 11.0 km a second turns back halfway, 11.1 gets there in almost five days', () => {
  const top = (kms) => { const p = KINDS.shot(D0, [kms, 5000], [0], false), w = new World(p.build({ aim: 90 }), 1); let far = 0, at = 0; for (let i = 0; i < 1200; i++) { w.advance(0.01 / 365.25); const a = w.body('probe'), e = w.body('earth'); if (!a) break; const d = Math.hypot(...a.pos.map((x, k) => x - e.pos[k])) * 149597870.7; if (d < far) break; far = d; at = w.t * 365.25; if (d > 384400) break; } return [far, at]; };
  const [half] = top(11), [far, days] = top(11.1); assert.ok(half > 170000 && half < 215000, `${half} km`); assert.ok(far > 384000 && days > 3.5 && days < 5.2, `${far} km in ${days} days`);
});
test('launch windows come back when they really do, and lost planets need half of the Sun', () => { // 780, 584 and 399 days: the textbook numbers
  for (const [to, days] of [['mars', 780], ['venus', 584], ['jupiter', 399]]) { const t = KINDS.launch(D0, ['earth', to, 6, 100, 0.1], [0], true).learned.match(/every (\d+) days/); assert.ok(Math.abs(Number(t[1]) - days) <= 1, `${to} ${t[1]}`); }
  const p = KINDS.lighter(D0, ['mercury', 0, 5, 95, 1], [5], true), lost = (part) => play(p, { part }).say; assert.match(lost(30), /No planet has left/); assert.match(lost(65), /all eight planets/);
});
test('stars with names are as they are measured to be, and their light fits their size and heat', () => { // docs/credits-places.md: Suárez Mascareño and others 2025, Agol and others 2021, von Braun and others 2011, Akeson and others 2021
  for (const id of Object.keys(NAMED)) { const s = starOf(id), L = s.R ** 2 * (s.T / 5772) ** 4; assert.ok(Math.abs(L / s.L - 1) < 0.2, `${id}: ${L} and ${s.L}`); const own = makeTrack(s.mass).at(5e9).L; assert.ok(Math.abs(own / s.L - 1) < 0.35, `${id}: the page's own story of the stars says ${own}`); }
});
test('the sky is that of the day, and nobody can spoil it', () => { const a = skyAt(D0), b = skyAt(D0); a[1].pos[0] = 99; assert.notEqual(b[1].pos[0], 99); assert.equal(skyAt(D0)[1].pos[0], b[1].pos[0]); assert.equal(a.length, 16); });

// ---------------------------------------------------------------- the page's side
test('on the page: start sets up the day, see follows it, and only the dials may be used', () => {
  const d = all.find((x) => x.id === 'year'), nothing = () => {}, sim = { touched: new Set(), gravity: 1, byHand: false, rate: 0 };
  const lab = { sim, stage: { look: nothing, tilt: nothing }, zone: nothing, go: nothing, reset: () => { sim.world = new World(skyAt(0), 10); sim.byHand = true; }, setGravity: () => { sim.world = new World(sim.world.clone().bodies, 10); }, select: nothing, ringNew: nothing };
  const go = (v, change) => { d.start(lab, v); assert.equal(sim.title, d.title); assert.ok(sim.rate > 0); let s = d.see(lab), n = 0; while (!s.done && n++ < 5000) { sim.world.advance(sim.rate / 30); if (n === 20) change?.(); s = d.see(lab); } return s; };
  assert.equal(go(d.way).done, 'won'); assert.equal(d.see(lab).done, 'won', 'it stays won'); assert.notEqual(go({}).done, 'won');
  for (const change of [() => sim.touched.add('earth'), () => { sim.gravity = 2; }, () => { sim.world = new World(skyAt(D0), 10); }]) { const s = go(d.way, change); assert.equal(s.done, 'lost'); assert.match(s.say, /Only the dials/); sim.gravity = 1; }
});
test('the text to share: short, no answer, no picture signs, no address', () => {
  for (const d of some) for (const [n, won] of [[1, true], [3, true], [6, false]]) { const t = shareText(d.n, n, won, [0, 0.4, 0.97, 1].slice(-n)); assert.ok(t.length < 200, t); assert.doesNotMatch(t, /\p{Extended_Pictographic}|https?:|www\.|\.com|NaN|undefined/u); assert.match(t, new RegExp(`puzzle ${d.n}: `)); assert.ok(!t.includes(d.hint)); }
  assert.match(shareText(1, 1, true), /Solved in 1 try,/); assert.match(shareText(1, 3, true, [0.1, 0.8, 1]), /Solved in 3 tries, with real gravity.*\n▁ ▆ █$/s); assert.match(shareText(1, 3, true, [0.1, 0.8, 1], true), /with a hint/);
});
