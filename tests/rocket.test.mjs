import test from 'node:test';
import assert from 'node:assert/strict';
import { GROUND, LIMIT, MEND, MOON_R, MU, ORBIT, ROCKETS, Story, air, axial, both, climb, coast, ellipse, liftOff, look, moonAt, moonStart, trip } from '../src/physics/rocket.ts';

const near = (a, b, by, what) => assert.ok(Math.abs(a - b) <= by, `${what}: ${a}, expected ${b} ± ${by}`), deg = 180 / Math.PI, hours = (h) => h * 3600;
const steep = (l) => Math.asin(l.up / l.v) * deg, A8 = { flight: 0, lean: 66, load: 39637, push: 3040, aim: 51.6 }, A11 = { flight: 1, lean: 66, load: 45693, push: 3040, aim: 44.6 };

test('the air: U.S. Standard Atmosphere 1976, tables I and II', () => {
  for (const [h, d, p, c] of [[0, 1.225, 101325, 340.29], [5000, 0.73643, 54048, 320.55], [11000, 0.36480, 22700, 295.15], [20000, 0.088910, 5529.3, 295.07], [32000, 0.013555, 889.06, 303.02], [50000, 1.0269e-3, 79.779, 329.80], [70000, 8.2829e-5, 5.2209, 297.06], [80000, 1.8458e-5, 1.0524, 282.54]]) { const a = air(h); near(a.d / d, 1, 0.004, `density at ${h}`); near(a.p / p, 1, 0.004, `pressure at ${h}`); near(a.c / c, 1, 0.003, `sound at ${h}`); }
  for (const [h, d] of [[100e3, 5.604e-7], [200e3, 2.541e-10]]) near(air(h).d / d, 1, 0.01, `density at ${h}`); let last = 2; for (let h = 0; h < 1e6; h += 500) { const d = air(h).d; assert.ok(d < last && d > 0); last = d; } assert.ok(axial(1.2) > axial(0.5) && axial(1.2) > axial(5));
});

test('the way up of Apollo 8, against its flight evaluation report (MPR-SAT-FE-69-1)', () => {
  const c = climb(ROCKETS[0], 39637, 66), l1 = look(c.one), l2 = look(c.two), l3 = look(c.three), mid = look(c.path.at(125.93));
  near(c.mach1.t, 61.48, 2, 'faster than sound, s'); near(c.mach1.h, 7350, 500, 'and how high'); near(c.press.q, 37200, 0.05 * 37200, 'greatest air pressure'); near(c.press.t, 78.9, 6, 'when');
  near(mid.h, 41480, 1500, 'middle engine off: height'); near(mid.v, 1894, 40, 'speed'); near(l1.h, 65750, 2000, 'first stage empty: height'); near(l1.v, 2712.65, 30, 'speed'); near(steep(l1), 20.7, 0.7, 'angle'); near(l1.far, 89460, 3000, 'distance');
  near(l2.h, 191540, 5000, 'second stage empty: height'); near(l2.v, 6821, 70, 'speed'); near(l2.far, 1504300, 40000, 'distance'); near(c.three.t, 684.98, 6, 'in orbit, s'); near(l3.v, 7791.4, 5, 'speed'); near(l3.far, 2577300, 60000, 'distance'); near(steep(l3), 0, 0.05, 'level');
  near(c.one.m, 822829, 6000, 'mass at the end of the first stage'); near(c.two.m, 212425, 2000, 'of the second'); near(c.three.m, 128095, 1500, 'in orbit'); const F = c.push[c.path.n - 1]; assert.ok(F > 9e5);
});
test('the way up of Apollo 11, against its report (MPR-SAT-FE-69-9)', () => {
  const c = climb(ROCKETS[1], 45693, 66), l1 = look(c.one), l2 = look(c.two), l3 = look(c.three);
  near(c.mach1.t, 66.3, 2.5, 'faster than sound, s'); near(c.press.q, 35200, 0.07 * 35200, 'greatest air pressure'); near(l1.h, 66100, 2500, 'first stage empty: height'); near(l1.v, 2764, 40, 'speed'); near(l2.h, 187300, 5000, 'second stage empty: height'); near(l2.v, 6916, 40, 'speed'); near(c.three.t, 699.33, 6, 'in orbit, s'); near(l3.v, 7791, 5, 'speed'); near(c.three.m, 135182, 1500, 'mass in orbit');
});
test('the empty stages fall where the real ones fell (Apollo by the Numbers, SP-4029)', () => {
  const T = trip(A8), top = (p) => { let h = 0, t = 0; for (let i = 0; i < p.n; i++) { const l = look(p.at(p.time(i))); if (l.h > h) { h = l.h; t = p.time(i); } } return [h, t]; }, [one, two] = T.drops.map((d) => d.path);
  near(top(one)[0], 119800, 8000, 'first stage, highest'); near(top(one)[1], 266.5, 12, 'when'); near(one.to, 540.4, 25, 'first stage in the sea, s'); near(look(one.at(one.to)).far, 654600, 45000, 'how far out'); near(two.to, 1165, 90, 'second stage in the sea, s'); near(look(two.at(two.to)).far, 4159000, 350000, 'how far out');
});

test('round Earth, and the push to the Moon', () => {
  const T = trip(A8), c = T.climb, e = ellipse(c.three), b = look(T.burn.at(T.go.off)), after = ellipse(T.burn.at(T.go.off)); near((2 * Math.PI * e.a ** 1.5) / MU ** 0.5 / 60, 88.19, 0.3, 'one turn, minutes'); assert.ok(e.low - GROUND > 185e3 && e.high - GROUND < 196e3); near(ORBIT, 6378.1e3 + 185.2e3, 200, '99.99 nautical miles');
  near(T.go.on, 10237.8, 5, 'the burn begins, s'); near(T.go.off - T.go.on, 317.7, 12, 'it lasts, s'); near(b.v, 10830, 15, 'speed after it'); near(T.burn.at(T.go.off).m, 59285, 700, 'mass after it'); near(steep(b), 7.445, 0.35, 'angle'); near(Math.hypot(T.burn.at(T.go.off).x, T.burn.at(T.go.off).y), 6378.2e3 + 332.2e3, 15e3, 'from the middle of Earth'); near(-MU / after.a / 1e6, -1.556, 0.12, 'energy, km²/s²');
  const U = trip(A11), d = look(U.burn.at(U.go.off)); near(U.go.on, 9856.2, 5, 'Apollo 11, the burn begins'); near(U.go.off - U.go.on, 346.8, 6, 'it lasts'); near(d.v, 10834, 15, 'speed after it'); near(steep(d), 7.367, 0.3, 'angle'); near(-MU / ellipse(U.burn.at(U.go.off)).a / 1e6, -1.39, 0.15, 'energy');
});
test('three days to the Moon, behind it, and home', () => {
  const T = trip(A8); assert.equal(T.end, 'home'); near(T.pass.t / 3600, 69.14, 1.5, 'Apollo 8 reached the Moon after 69 h 8 min'); assert.ok(T.pass.behind && T.pass.d > 100e3 && T.pass.d < 1500e3); assert.ok(T.fix.v < 10, 'a small correction, as in the real flights'); near(T.over / 3600, 146, 8, 'a path that comes home by itself takes about twice the way there: Apollo 13 needed 77 h, and would have been home after 152 h without its burn'); near(T.speed, 11000, 60, 'it meets the air at 11 km a second (Apollo 8: 11,040)');
  near(T.pass.dark[1] - T.pass.dark[0], 1700, 700, 'half an hour without radio'); const U = trip(A11); assert.equal(U.end, 'home'); near(U.pass.t / 3600, 75.8, 4, 'Apollo 11 reached the Moon after 75 h 50 min');
});
test('the Moon of that week (worked out from the tables of the Moon, 21 and 24 December 1968)', () => {
  const R = ROCKETS[0], at = (h) => { const m = moonAt(R, moonStart(0), hours(h)); return [Math.hypot(m.x, m.y) / 1000, Math.hypot(m.u, m.v)]; }; near(at(0)[0], 360699, 1500, 'at lift-off, km'); near(at(0)[1], 1090.8, 8, 'its speed'); near(at(72)[0], 377120, 2000, 'three days later'); near(at(150)[0], 395737, 2500, 'six days later'); let b = 0; const p = moonAt(R, 1, hours(10)), q = moonAt(R, 1, hours(10) + 1); near(Math.hypot(q.x - p.x - p.u, q.y - p.y - p.v), 0, 0.01, 'speed is the change of place'); void b;
});
test('nothing is gained or lost on the way: the energy that must stay the same does', () => { // with a Moon on a circle there is one number that never changes (Jacobi, 1836)
  const R = { moon: { a: 3.844e8, e: 0, nu: 0 } }, pull = both(R, 0), n = Math.sqrt((MU + 4.9028e12) / 3.844e8 ** 3), J = (s) => { const m = moonAt(R, 0, s.t), k = 4.9028e12 / (MU + 4.9028e12), cx = m.x * k, cy = m.y * k, u = s.u - m.u * k, v = s.v - m.v * k, x = s.x - cx, y = s.y - cy; return (u * u + v * v) / 2 - MU / Math.hypot(s.x, s.y) - 4.9028e12 / Math.hypot(s.x - m.x, s.y - m.y) - n * (y * u - x * v); };
  const s0 = { t: 0, x: 6.7e6, y: 0, u: 0, v: -10900, m: 1 }, s1 = coast(null, s0, pull, hours(60), () => false, 1e-10); near(J(s1) / J(s0), 1, 2e-4, 'Jacobi’s number');
});

const ENDS = new Set(), clean = (s, where) => assert.ok(typeof s === 'string' && s.length > 0 && !/NaN|undefined|Infinity|null|no end/.test(s), `${where}: ${s}`);
function whole(d) {
  const T = trip(d), s = new Story(T), name = JSON.stringify(d); ENDS.add(T.end); let last = -10; for (let i = 0; i <= 60; i++) { const at = i / 60, t = s.time(at); assert.ok(t > last, `time runs forwards: ${name} ${at}`); last = t; const q = s.ship(Math.max(0, t)); for (const v of [q.x, q.y, q.u, q.v, q.m, q.way, q.push]) assert.ok(Number.isFinite(v), `${name} ${at}`); assert.ok(Math.hypot(q.x, q.y) > GROUND - 3000); if (i % 4 === 0) { const w = s.words(at); clean(w.clock, name); clean(w.now, name); assert.ok(w.facts.length >= 1 && w.facts.length <= 6); for (const f of w.facts) { clean(f.label, name); clean(f.value, name + f.label); if (f.note) clean(f.note, name + f.label); } } }
  for (let i = 0; i < s.stages.length; i++) { clean(s.stages[i].label, name); if (s.stages[i].when) clean(s.stages[i].when, name); assert.ok(s.stages[i].at >= 0 && s.stages[i].at < 1 && (!i || s.stages[i].at > s.stages[i - 1].at + 0.02), `stages in order: ${name} ${s.stages.map((x) => x.at)}`); } assert.ok(s.stages.length >= 4 && s.stages.length <= 9); for (const e of s.news) { clean(e.when + e.text, name); assert.ok(e.at >= 0 && e.at <= 1); } const r = s.result(); clean(r.what + r.hint, name); return T;
}
test('every dial from end to end, and mixed at random: time runs forwards and the words hold', () => {
  for (const flight of [0, 1]) { const D = flight ? A11 : A8; for (let x = 0; x <= 88; x += 4) whole({ ...D, lean: x }); for (let x = 10; x <= 160; x += 10) whole({ ...D, load: x * 1000 }); for (let x = 2900; x <= 3200; x += 20) whole({ ...D, push: x }); for (let x = 30; x <= 70; x += 2) whole({ ...D, aim: x }); }
  let q = 11; const chance = () => (q = (q * 16807) % 2147483647) / 2147483647; for (let i = 0; i < 160; i++) whole({ flight: i % 2, lean: 88 * chance(), load: 1000 * (10 + 150 * chance()), push: 2900 + 300 * chance(), aim: 30 + 40 * chance() });
  for (const e of ['air', 'sea', 'short', 'miss', 'hit', 'flung', 'wide', 'home']) assert.ok(ENDS.has(e), `it can end with: ${e}`);
});
test('what goes wrong, goes wrong for the right reason', () => {
  assert.equal(trip({ ...A8, lean: 88 }).end, 'air'); assert.equal(trip({ ...A8, load: 130000 }).end, 'sea'); assert.ok(trip({ ...A8, load: 60000 }).go.dry); assert.ok(trip({ ...A8, lean: 0 }).go.dry); assert.equal(trip({ ...A8, push: 2900 }).end, 'short'); assert.equal(trip({ ...A8, aim: 50 }).end, 'hit'); assert.ok(trip({ ...A8, push: 3030, aim: 51 }).pass.ahead < 0);
  const S = trip({ ...A8, push: 3030, aim: 51 }); assert.equal(S.end, 'flung', 'like the empty third stage of Apollo 8, which passed behind the Moon and now goes round the Sun'); assert.ok(S.speed > 0 && ellipse(S.out.at(S.out.to)).a < 0); assert.ok(LIMIT > 1.3 * climb(ROCKETS[0], 39637, 66).press.q && MEND < 262); assert.ok(MOON_R > 1.7e6);
});
test('the same aim means the same with another load or lean', () => { // it once hit the Moon only because the burn took less long
  for (const load of [10e3, 16e3, 22e3, 28e3, 34e3, 44e3]) { const T = trip({ ...A8, load }); assert.equal(T.end, 'home', `load ${load}`); near(T.pass.d, 777e3, 130e3, `past the Moon with ${load} kg`); } for (const lean of [54, 60, 70, 76]) assert.equal(trip({ ...A8, lean }).end, 'home', `lean ${lean}`);
});
test('the words tell the truth where they once did not', () => {
  const all = (s) => { let o = ''; for (let i = 0; i <= 300; i++) o += JSON.stringify(s.words(i / 300)); return o + JSON.stringify(s.events(1)); }, has = (s, r, yes) => assert.equal(r.test(s), yes, `${r} ${yes ? 'is missing' : 'should not be there'}`);
  near(liftOff(ROCKETS[0]) / 33.85e6, 1, 0.03, 'push at lift-off against the nominal one'); const a8 = all(new Story(trip(A8))); has(a8, /Only 22 in 100 more than its weight/, true); has(a8, /[^\d.]1 seconds/, false); has(a8, /1 second before lift-off/, true); has(a8, /almost by itself/, true);
  const sea = all(new Story(trip({ ...A8, load: 130e3 }))); has(sea, /Fuel left in orbit/, false); has(sea, /21 big blue whales/, true); has(all(new Story(trip({ ...A8, push: 2900 }))), /Fast enough to leave Earth far behind/, false); has(all(new Story(trip({ ...A8, lean: 0 }))), /leans over a little/, false);
  const flung = all(new Story(trip({ ...A8, push: 3030, aim: 51 }))); has(flung, /right round|has to steer/, false); has(flung, /goes round the Sun/, true); has(all(new Story(trip({ ...A8, aim: 53 }))), /by itself/, false);
});
test('following the hints leads home', () => { // from a bad start, always do what the last words say
  const go = (d) => { for (let i = 0; i < 40; i++) { const s = new Story(trip(d)); if (s.T.end === 'home') return i; const h = s.result().hint, step = /about (\d+) degrees\b/.exec(h); if (/less on top/.test(h)) d.load = Math.max(10000, d.load - (d.load > 60000 ? 20000 : 4000)); else if (/lean over further/.test(h)) d.lean = 68; else if (/lean over less/.test(h)) d.lean = Math.min(68, d.lean - 6); else if (/Push (a little )?harder/.test(h)) d.push += d.push < 2980 ? 40 : 10; else if (/Push less/.test(h)) d.push -= d.push > 3100 ? 40 : 10; else if (/ahead/.test(h)) d.aim += (/less far/.test(h) ? -1 : 1) * (step ? Number(step[1]) : /half a degree/.test(h) ? 0.5 : 1); else assert.fail(h); } return 99; };
  for (const d of [{ ...A8, lean: 20, load: 90000, push: 2920, aim: 32 }, { ...A8, lean: 88, load: 150000, push: 3180, aim: 68 }, { ...A8, lean: 40, load: 30000, push: 3000, aim: 60 }, { ...A11, lean: 75, load: 55000, push: 3100, aim: 38 }, { ...A8, aim: 30 }, { ...A8, push: 3150, aim: 40 }]) { const n = go({ ...d }); assert.ok(n < 25, `home after ${n} tries from ${JSON.stringify(d)}`); }
});
