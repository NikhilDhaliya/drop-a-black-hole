// A star torn apart by a black hole (src/physics/shred.ts) against published values. Run: node --test tests/shred.test.mjs   (about 15 s)
// GRR = Guillochon & Ramirez-Ruiz 2013, ApJ 767, 25 (arXiv 1206.2350v3, fits in the appendix) · Ryu = Ryu, Krolik, Piran & Noble 2020, ApJ 904, 98 to 101
// (arXiv 2001.03501 to 03504) · Kesden 2012, PRD 85, 024037 (1109.6329) · Law-Smith et al. 2020, ApJ 905, 141 (2007.10996) · Nicholl et al. 2020, MNRAS 499, 482 (2006.02454)
import test from 'node:test';
import assert from 'node:assert/strict';
import { depthOf, makeShred, limits, forecast, published, victim, presets, known, pull, Orbits, FATE, span } from '../src/physics/shred.ts';
import { GM, C } from '../src/types.ts';

const near = (got, want, part, what) => assert.ok(Math.abs(got - want) <= part * Math.abs(want), `${what}: got ${got}, want ${want} within ${part * 100}%`);
const between = (got, lo, hi, what) => assert.ok(got >= lo && got <= hi, `${what}: got ${got}, want ${lo} to ${hi}`);
const run = (setup) => { const r = makeShred(setup); while (!r.work(50)); return r; };
const D = 365.25;

test('tidal radius, capture and the heaviest hole that still gives a flare', () => {
  const L = limits(1e6, 1), rg = (GM * 1e6) / C ** 2;
  near(L.tidal / rg, 47.5, 0.02, 'tidal radius of the Sun at 1e6 Suns, in GM/c2 (Ryu I)');
  near(L.edge, 2 * rg, 1e-9, 'horizon');
  near(L.swallowed, 47.5 / 4, 0.02, 'a parabolic orbit is captured inside 4 GM/c2');
  near(limits(1, 1).silent, 1.1e8, 0.06, 'Hills mass for the Sun, no spin (Kesden: about 1.1e8)');
  assert.ok(limits(1e6, 10).silent > 1e8 && limits(1e6, 0.3).silent < 1e8, 'bigger stars can be torn by heavier holes');
  assert.equal(limits(1e4, 1).swallowed, Infinity, 'a star bigger than the hole is never swallowed whole');
  near(limits(8e6, 1).tidal / L.tidal, 2, 1e-9, 'tidal radius grows as the cube root of the mass');
});

test('the star: polytropes with the right centre', () => {
  near(victim(0.3).dense, 5.99, 0.005, 'centre / mean density, index 1.5'); near(victim(1).dense, 54.18, 0.005, 'index 3');
  near(victim(0.5).dense, 11, 0.1, '0.5 Suns (Law-Smith: 11 to 12)'); between(victim(0.7).dense, 20, 36, '0.7 Suns (Law-Smith: 23 to 36)');
  near(victim(1).R, 1, 0.03, 'the Sun is as big as the Sun');
  near(limits(1e4, 0.3).torn, 0.9, 0.06, 'nothing is left from depth 0.9 on for index 1.5 (GRR)'); near(limits(1e4, 1).torn, 1.85, 0.06, 'and 1.85 for index 3 (GRR)');
});

// free fall around a hole, step by step, units GM/c2 and GM/c3
const o = new Float64Array(3), slope = (s) => { pull(1, 1, ...s, o); return [s[3], s[4], s[5], o[0], o[1], o[2]]; };
const step = (s, dt) => { const a = slope(s), b = slope(s.map((v, i) => v + (dt / 2) * a[i])), c = slope(s.map((v, i) => v + (dt / 2) * b[i])), d = slope(s.map((v, i) => v + dt * c[i])); return s.map((v, i) => v + (dt / 6) * (a[i] + 2 * b[i] + 2 * c[i] + d[i])); };
const go = (s, t, T) => { while (t < T) { const dt = Math.min(0.01 * Math.hypot(s[0], s[1], s[2]) ** 1.5, T - t); s = step(s, dt); t += dt; } return s; };

test('orbits near the hole follow general relativity', () => {
  // from far away with angular momentum L (GM/c): 4 is the edge between coming back and going in
  const end = (L) => { const r = 60, f = 1 - 2 / r, u = (L * L) / (r * r); let s = [r, 0, 0, -f * Math.sqrt(1 - f * (1 + u)), (f * L) / r, 0], low = 99; for (let i = 0; i < 6000; i++) { const q = Math.hypot(s[0], s[1]); low = Math.min(low, q); if (q < 2.05 || q > 61) break; s = step(s, 0.01 * q ** 1.5 * Math.min(1, 1 - 2 / q + 0.05)); } return low; };
  assert.ok(end(3.98) < 2.1, 'L = 3.98 goes in'); between(end(4.02), 3.9, 4.8, 'L = 4.02 turns round close to 4 GM/c2');
  // innermost stable circle at 6 GM/c2: a small push grows just inside, stays small outside
  const wobble = (r0) => { let s = [r0, 0, 0, -1e-4, Math.sqrt(1 / r0), 0], a = 0; for (let i = 0; i < 9000; i++) { s = step(s, 0.02 * r0 ** 1.5); const q = Math.hypot(s[0], s[1]); a = Math.max(a, Math.abs(q - r0)); if (q < 2.5) break; } return a; };
  assert.ok(wobble(6.6) < 0.1 && wobble(5.4) > 1, 'circles are stable outside 6 GM/c2 and not inside');
  // turning of the ellipse: weak field formula 6 pi / p, and exact value by steps
  const O = new Orbits(1, 5000), v = Math.sqrt(1.9 / 2500) * 1; O.fine = true; O.set(0, 0, 2500, 0, 0, 0, v, 0); near(O.turn[0], (6 * Math.PI) / O.p[0], 0.01, 'turning far from the hole (Einstein 1915)');
  for (const [rp, dv] of [[23.6, -0.002], [10, -0.002], [200, -0.003]]) { // closed form against steps, out, round and back
    let s = [rp, 0, 0, 0, (1 - 2 / rp) * Math.sqrt(2 / (rp - 2)) + dv, 0.01], t = 40 * rp ** 1.5; s = go(s, 0, t); const Q = new Orbits(1, 2 * rp); Q.fine = true; assert.ok(Q.set(0, t, ...s)); const P = Q.P[0];
    for (const T of [t, 2 * t, Q.tp[0] + P / 2, Q.tp[0] + 1.02 * P]) { s = go(s, t, T); t = T; Q.put(0, T); const r = Math.hypot(s[0], s[1], s[2]); assert.ok(Math.hypot(Q.X - s[0], Q.Y - s[1], Q.Z - s[2]) < 3e-3 * r + 0.02, `closed form at rp ${rp}, T ${T}: off by ${Math.hypot(Q.X - s[0], Q.Y - s[1], Q.Z - s[2]) / r}`); }
  }
});

test('torn completely: energies, half falls back, start, peak and the 5/3 law', () => {
  const r = run({ hole: 1e6, star: 0.3, depth: 1, lab: { newton: true } }), k = r.star.mass / r.star.R ** 1.5, g = published(1.5, 1); // k: to Sun-like units
  assert.equal(r.outcome, 'torn'); between(r.spread, 0.6, 1.1, '90% of the energies within, in G M R / rt^2 (Ryu: 0.75 for 0.3 Suns)');
  let free = 0, all = 0; for (let i = 0; i < r.mass.length; i++) { all += r.mass[i]; if (r.end[i] === FATE.free) free += r.mass[i]; } near(all, 0.3, 1e-3, 'no gas is lost by drawing'); near(free / all, 0.5, 0.05, 'half escapes');
  near(r.peak * k * D, g.peak * D, 0.2, 'time of the peak (GRR: 59 days)'); near((r.rate / k / 0.3 ** 1) * 1, g.rate, 0.2, 'rate at the peak (GRR: 1.33 Suns a year)');
  between(r.first / r.peak, 0.3, 0.9, 'the first gas comes before the most');
  const s = Math.log(r.fallback(11 * r.peak) / r.fallback(4 * r.peak)) / Math.log(11 / 4); between(s, -2.05, -1.4, 'late slope (-5/3)');
  let back = 0; const T = [...Array(4000)].map((_, i) => r.first * 0.3 * 1.004 ** i); for (let i = 1; i < T.length; i++) back += r.fallback((T[i] + T[i - 1]) / 2) * (T[i] - T[i - 1]); near(back, all - free, 0.06, 'what returns adds up to the bound half');
});

test('a dense star is torn only in part, as published', () => {
  const r = run({ hole: 1e6, star: 1, depth: 1.3, gas: 2000, lab: { newton: true } }), g = published(3, 1.3);
  assert.equal(r.outcome, 'partly'); near(1 - r.left, g.lost, 0.2, 'share torn off (GRR: 0.31)'); near(r.rate, g.rate, 0.25, 'peak rate (GRR: 1.42)'); near(r.peak, g.peak, 0.25, 'peak time (GRR: 31 days)');
  const c = r.middle(1), d = r.drops(); r.at(1, d); let n = 0, x = 0; for (let i = 0; i < d.n; i++) if (d.fate[i] === FATE.core) { n++; x += d.pos[3 * i]; } near(x / n, c.x, 0.02, 'the core is drawn where middle() says');
});

test('times grow as the root of the hole mass, as Kepler says', () => {
  const [a, b] = [1e5, 1e7].map((hole) => run({ hole, star: 0.3, depth: 1.2, gas: 1000, drops: 3000, lab: { newton: true } })); near(b.first / a.first, 10, 0.15, '100 times the mass, 10 times the wait'); near(b.rate / a.rate, 0.1, 0.3, 'and a tenth of the rate');
  const f = forecast({ hole: 1e6, star: 1, depth: 2 }); between(f.first * D, 15, 41, 'first gas of the Sun at 1e6 Suns: 41 days for spread 1 (Dai et al. 2015), less with the spread of real stars'); near(f.peak, published(3, 1.94).peak, 0.1, 'forecast uses GRR');
});

test('relativity tears harder near a heavy hole (Ryu IV)', () => {
  const s = { hole: 1e7, star: 0.3, depth: 0.66, gas: 1500, drops: 4000 }, gr = run(s), newton = run({ ...s, lab: { newton: true } });
  assert.equal(gr.outcome, 'torn', 'Ryu: nothing is left from depth 0.51 on; ours from about 0.64'); assert.equal(newton.outcome, 'partly'); assert.ok(newton.left > 0.7, `Newton leaves most of it: ${newton.left}`);
});

test('the button "Swallowed whole" really has the star swallowed', () => {
  assert.equal(forecast({ hole: 3e8, star: 1, depth: depthOf(3e8, 1, 1) }).outcome, 'swallowed');
  assert.ok(depthOf(3e8, 1, 0.2) < limits(3e8, 1).swallowed); assert.equal(depthOf(1e6, 1, 1.2), 1.2); assert.equal(depthOf(1e6, 1, 6), Math.min(6, limits(1e6, 1).most));
});

test('swallowed whole: no gas comes back, no light', () => {
  const r = run({ hole: 1e9, star: 1, depth: 1, gas: 1000, drops: 3000 }), d = r.drops(); assert.equal(r.outcome, 'swallowed'); assert.equal(forecast(r.setup).outcome, 'swallowed');
  r.at(r.to, d); assert.ok(d.fate.every((f) => f === FATE.gone)); assert.equal(r.light(0.1).likely, 0); assert.equal(r.fallback(0.1), 0); assert.ok(r.events.some((e) => /no flare/.test(e.text)));
  r.at(r.to, d); for (let i = 0; i < d.n; i++) assert.ok(Math.hypot(d.pos[3 * i], d.pos[3 * i + 1], d.pos[3 * i + 2]) >= 0.98 * r.limits.edge, 'seen from far away nothing is ever drawn inside the edge');
});

test('words are true: a star that keeps a core, a small star near a heavy hole, one that goes straight in', () => {
  const part = run({ hole: 1e6, star: 1, depth: 1.2, gas: 600, drops: 600 }); assert.equal(part.outcome, 'partly'); // it holds together in part: no sentence may say it cannot
  assert.doesNotMatch(part.events.find((e) => /tidal radius/.test(e.text)).text, /than the star can hold together/);
  for (const t of [0.001, 1]) { const f = part.facts(t).find((f) => / AU$/.test(f.value) && f.label !== 'It tears stars closer than'); assert.match(f.label, /^Distance/, `${f.label}: ${f.value}`); }
  const inside = run({ hole: 1e7, star: 0.1, depth: 1.2, gas: 600, drops: 600 }); assert.equal(inside.outcome, 'swallowed'); // 4 GM/c2 is farther out than the tidal radius here
  for (let i = 1; i < inside.events.length; i++) assert.ok(inside.events[i].t >= inside.events[i - 1].t, `in order: ${inside.events[i].text}`);
  assert.ok(inside.events.every((e) => !/Every path/.test(e.text)), 'every path leads in only behind the edge, not at 4 GM/c2');
});

test('AT2019qiz: the real event falls inside our range; the timeline can be dragged', () => {
  const p = presets.find((p) => p.id === 'at2019qiz'), r = run({ ...p.setup, gas: 2000 });
  assert.equal(r.outcome, 'partly'); near(r.peak, p.peak.t, 0.3, 'time from the pass to the peak (30.6 days)'); const L = r.light(r.peak), sun = 3.828e26; between(p.peak.watts / sun, L.low, L.high, 'brightest light seen, 3.6e36 W'); between(L.likely * sun / p.peak.watts, 0.2, 5, 'likely light');
  near(L.limit * sun, 1.26e31 * p.setup.hole, 0.2, "Eddington's limit"); between(L.disc, 1e5, 1e6, 'inner disc in K');
  // every moment, in any order, gives the same picture; nothing broken anywhere
  const d = r.drops(), want = new Map(), T = [0, 0.1, 0.17, 0.25, 0.4, 0.55, 0.7, 0.85, 1].map((u) => r.timeline(u)); for (const t of T) { r.at(t, d); want.set(t, d.pos.slice()); assert.ok(d.pos.every(Number.isFinite) && d.seen.every(Number.isFinite) && d.size.every((s) => s >= 0)); }
  for (const t of [...T].reverse()) { r.at(t, d); assert.deepEqual(d.pos, want.get(t)); }
  for (const u of [0.05, 0.3, 0.9]) near(r.place(r.timeline(u)), u, 1e-6, 'timeline and back');
  // no jumps: between two close moments nothing moves faster than light
  const e = r.drops(); for (let u = 0.03; u < 1; u += 0.06) { const t = r.timeline(u), h = 1e-6 * Math.abs(t) + 1e-9; r.at(t - h, d); r.at(t + h, e); let bad = 0; for (let i = 0; i < d.n; i++) { if (d.fate[i] === FATE.gone || e.fate[i] === FATE.gone) continue; const m = Math.hypot(d.pos[3 * i] - e.pos[3 * i], d.pos[3 * i + 1] - e.pos[3 * i + 1], d.pos[3 * i + 2] - e.pos[3 * i + 2]), q = Math.hypot(d.pos[3 * i], d.pos[3 * i + 1]); if (m > 2 * h * C * 1.2 + 2e-5 * q) bad++; } assert.ok(bad <= 3, `${bad} drops jump at ${span(t)}`); }
  // words: sorted, short, with every number a real one
  assert.ok(r.events.length >= 6); for (let i = 1; i < r.events.length; i++) assert.ok(r.events[i].t >= r.events[i - 1].t); for (const t of T) { for (const f of r.facts(t)) assert.ok(!/NaN|Infinity|undefined/.test(f.label + f.value + (f.note ?? '')), JSON.stringify(f)); const k = r.look(t); assert.ok(k.r > 0 && Number.isFinite(k.x + k.y)); }
  for (const e of r.events) assert.ok(!/NaN|Infinity|undefined/.test(e.text) && e.text.length < 170, e.text); assert.ok(known.some((k) => k.how === 'not known') && known.some((k) => k.how === 'measured'));
  const t0 = performance.now(); for (let i = 0; i < 40; i++) r.at(r.timeline(0.3 + i / 60), d); const ms = (performance.now() - t0) / 40; assert.ok(ms < 25, `one frame costs ${ms.toFixed(1)} ms`); console.log(`  one frame: ${ms.toFixed(1)} ms for ${d.n} drops`);
});

test('the same seed gives the same star, another seed nearly the same answer', () => {
  const s = { hole: 1e6, star: 0.3, depth: 1, gas: 800, drops: 2000 }, a = run(s), b = run(s), c = run({ ...s, seed: 7 }), d = a.drops(), e = b.drops(); a.at(0.1, d); b.at(0.1, e); assert.deepEqual(d.pos, e.pos); assert.equal(a.peak, b.peak); near(c.rate, a.rate, 0.25, 'another seed');
});
