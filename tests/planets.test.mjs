// Growth of planets, held against the papers it is built from and against published simulations. Sources: docs/credits-planets.md
// The full comparison (50 runs, and direct simulations of 8 bodies) takes minutes and stands in that file; here a short version runs every time.
import test from 'node:test';
import assert from 'node:assert/strict';
import { crossYears, dice, discSuns, EARTH_R, factsAt, familyAt, fullMass, gasLeft, growYears, laplace, leftAfter, makeImpacts, makePlanets, mergeSpeed, METHOD, moonDisc, MOON_M, parts, placeOf, planetRadius, secular, Sky, timeAt } from '../src/physics/planets.ts';

const near = (got, want, tol, what) => assert.ok(Math.abs(got / want - 1) <= tol, `${what}: ${got}, wanted ${want} within ${tol * 100}%`);
const E = 3.0034896e-6, W = 10, TAU = 2 * Math.PI;
const mean = (x) => x.reduce((a, b) => a + b, 0) / x.length;
const last = (run) => { const f = run.time.length - 1, out = []; for (let k = run.from[f]; k < run.from[f + 1]; k++) out.push({ id: run.id[k], small: run.small[k], d: run.data.subarray(k * W, k * W + W) }); return out; };

test('the published formulas, at values one can work out by hand', () => {
  near(growYears(1, 1, 10, 2400), 1.2e5, 1e-9, 'time to grow, Ida & Lin 2004 eq. 6');
  near(growYears(8, 1, 10, 2400), 2.4e5, 1e-9, 'it grows as the cube root of the mass');
  near(fullMass(1, 10), 0.16, 1e-9, 'isolation mass, eq. 20');
  near(fullMass(2.71, 10 * 4.2 * 2.71 ** -1.5), 0.16 * 4.2 ** 1.5 * 2.71 ** 0.75, 1e-9, 'and beyond the snow line, eq. 21');
  near(mergeSpeed(1, 1, 0), 2.94, 1e-9, 'fastest head-on merger of equals, Genda et al. 2012 eq. 16');
  near(mergeSpeed(1, 1, 1), 1.08, 1e-9, 'and grazing');
  assert.ok(mergeSpeed(1, 0.1, 0.5) > mergeSpeed(1, 1, 0.5));
  // crossing time, Ida & Lin 2010 eq. 15 and 16, worked by hand for a mass of 1e-7 stars 23 Hill radii apart
  near(crossYears(1e-7, 23, 0, 0.01, 1), 10 ** (-0.11 + 11), 1e-9, 'round orbits'); near(crossYears(1e-7, 23, 0.2 * 23 * 0.01, 0.01, 2), 2 * 10 ** (-0.01 + 10.16), 1e-9, 'stretched ones');
  // the same paper, figure 3: with Earths left over, the time jumps from below a million years to beyond ten billion
  assert.ok(crossYears(E, 40, 0.02, Math.cbrt((2 * E) / 3), 1) > 1e10);
  // The Moon (Canup 2004, 2008): 0.13 of the mass, sine 0.7, about 1.5 to 2 Moon masses in the disc; the rule is good to a factor 2
  const disc = moonDisc(0.89, 0.13, 0.97, 0.576, 0.72) * 1.02 / MOON_M;
  assert.ok(disc > 0.7 && disc < 4, `disc of ${disc} Moons`);
  assert.ok(moonDisc(0.89, 0.13, 0.97, 0.576, 0.1) < 1e-4, 'head-on leaves no disc');
  // Leinhardt & Stewart 2012: equal bodies head-on are half gone when the energy is that of their eq. 28 with c* = 1.9; worked out by hand: 4.56 (2 G M / Rc)
  { const M = 2 * E, rc = Math.cbrt((3 * M * 1.98841e30) / (4e3 * Math.PI)), v = Math.sqrt((9.12 * 6.6743e-11 * M * 1.98841e30) / rc) / 1e3 / 4.740470463; near(leftAfter(E, EARTH_R, E, EARTH_R, 0, v)[0] * E / M, 0.5, 1e-3, 'half is left'); }
  assert.ok(leftAfter(E, EARTH_R, 0.1 * E, 0.5 * EARTH_R, 0.5, 2.5)[1] > 0.9 && leftAfter(E, EARTH_R, 0.1 * E, 0.5 * EARTH_R, 0.6, 12)[1] < 0.05, 'slow ones stay whole, fast ones do not');
  near(planetRadius(1), 1, 1e-9, 'Earth'); near(planetRadius(0.107), 0.532, 0.04, 'Mars'); near(planetRadius(17.1, 0.6, 0.12), 3.86, 0.25, 'Neptune'); near(planetRadius(317.8, 0.03, 0.95), 10.97, 0.3, 'Jupiter');
  assert.ok(gasLeft(0, 3e6) === 1 && gasLeft(3e6, 3e6) < 1e-3 && gasLeft(2.7e6, 3e6) > 0.03);
  near(discSuns({ star: 1, disc: 1 }), 0.0105, 0.05, 'mass of the disc');
});

test('orbits trade shape as in the textbook', () => {
  // b(3/2,1) for small x is 3x, b(3/2,2) is 15/4 x^2
  near(laplace(0.01, 1), 0.03, 0.01, 'b1'); near(laplace(0.05, 2), 3.75 * 0.0025, 0.03, 'b2');
  // Jupiter and Saturn: the two rates at which their long axes turn. First-order theory; the full answer is 4.257 and 28.245 (Laskar et al. 2011).
  const m = [954.79e-6, 285.88e-6], a = [5.2026, 9.5549], n = a.map((x) => TAU * x ** -1.5), [p, t] = secular(a[0], a[1], m[1], n[0]), [q, s] = secular(a[1], a[0], m[0], n[1]);
  const c = (p + q) / 2, d = Math.sqrt(((p - q) / 2) ** 2 + t * s), sec = (180 / Math.PI) * 3600;
  near((c - d) * sec, 4.257, 0.25, 'slow rate, arc seconds a year'); near((c + d) * sec, 28.245, 0.25, 'fast rate');
});

test('chance: same seed, same system; other seed, another', () => {
  const r = dice(3), x = Array.from({ length: 20000 }, r); near(mean(x), 0.5, 0.01, 'mean'); near(mean(x.map((v) => v * v)), 1 / 3, 0.02, 'mean square');
  const start = Array.from({ length: 8 }, (_, k) => ({ m: 0.2, a: 0.7 * 1.08 ** k })), A = makeImpacts(start, { seed: 4, end: 2e7 }), B = makeImpacts(start, { seed: 4, end: 2e7 }), C = makeImpacts(start, { seed: 5, end: 2e7 });
  assert.deepEqual(A.data, B.data); assert.notDeepEqual(A.data, C.data);
});

test('the last crashes: 16 bodies become the planets that full simulations find (Kokubo & Genda 2010)', () => {
  const S = { n: [], big: [], crash: [], M1: [], M2: [], a1: [], e1: [], drift: [] };
  for (let seed = 1; seed <= 10; seed++) {
    const start = []; let a = 0.5 * (1 + 0.02 * dice(1000 + seed)());
    for (let k = 0; k < 16; k++) { const m = 0.16 * a ** 0.75; start.push({ m, a }); a *= 1 + 10 * Math.cbrt((2 * m * E) / 3); }
    const run = makeImpacts(start, { seed, density: 3 }), P = last(run).map(({ d }) => ({ m: d[0], a: d[1], e: Math.hypot(d[2], d[3]), i: Math.hypot(d[4], d[5]) })).sort((x, y) => y.m - x.m);
    S.n.push(P.length); S.big.push(P.filter((p) => p.m > 0.5).length); S.crash.push(run.counts.impacts); S.M1.push(P[0].m); S.M2.push(P[1]?.m ?? 0); S.a1.push(P[0].a); S.e1.push(P[0].e);
    near(P.reduce((s, p) => s + p.m, 0), run.dust0, run.counts.lost + run.counts.star ? 0.3 : 1e-5, 'no mass is lost');
    const L = (Q) => Q.reduce((s, p) => s + p.m * Math.sqrt(p.a * (1 - (p.e ?? 0) ** 2) * (1 - (p.i ?? 0) ** 2)), 0);
    if (!run.counts.lost && !run.counts.star) S.drift.push(Math.abs(L(P) / L(start) - 1));
  }
  const say = Object.entries(S).map(([k, v]) => `${k} ${mean(v).toFixed(2)}`).join(', ');
  console.log(`10 runs: ${say}   (published: n 3.6, big 2.0, crash 12.4, M1 1.18, M2 0.72, a1 0.79, e1 0.12)`);
  assert.ok(Math.abs(mean(S.n) - 3.6) < 0.9, say); assert.ok(Math.abs(mean(S.big) - 2) < 0.5, say); assert.ok(Math.abs(mean(S.crash) - 12.4) < 1, say);
  assert.ok(Math.abs(mean(S.M1) - 1.18) < 0.25, say); assert.ok(Math.abs(mean(S.M2) - 0.72) < 0.2, say); assert.ok(Math.abs(mean(S.a1) - 0.79) < 0.2, say);
  assert.ok(mean(S.e1) > 0.03 && mean(S.e1) < 0.16, say); assert.ok(Math.max(...S.drift) < 0.04, `angular momentum ${S.drift}`);
});

let ours;
test('from dust to planets', () => {
  const t0 = performance.now(); ours = [1, 2].map((seed) => makePlanets({ seed, gas: 3.8e6 }));
  console.log(`makePlanets ${((performance.now() - t0) / 2).toFixed(0)} ms each, ${(ours[0].data.byteLength / 1e6).toFixed(1)} MB`);
  for (const run of ours) {
    const all = last(run), solid = all.reduce((s, { d }) => s + d[0] * (1 - d[7]), 0);
    assert.ok(solid <= run.dust0 * 1.0001, `solids ${solid} of ${run.dust0}`); if (!run.counts.lost && !run.counts.star) near(solid, run.dust0, 0.01, 'solids');
    for (const v of run.data) assert.ok(Number.isFinite(v));
    for (const { d } of all) assert.ok(d[0] > 0 && d[1] > 0 && Math.hypot(d[2], d[3]) < 1 && Math.hypot(d[4], d[5]) <= 1 && d[6] >= 0 && d[6] <= 0.77 && d[7] >= 0 && d[7] < 1, d.join(' '));
    const P = familyAt(run, 2e8, 0.05), early = familyAt(run, 1e5, 0.001);
    assert.ok(P.length >= 2 && P.length < 40, `${P.length} planets`); assert.ok(early.length > P.length); assert.ok(early[0].a < 1.5, 'the inner ones come first');
    const young = familyAt(run, 1e6); assert.ok(young.some((p) => p.a > run.opts.snow && p.ice > 0.4) && young.filter((p) => p.a < 0.8 * run.opts.snow).every((p) => p.ice < 0.01), 'ice only from beyond the snow line');
    let t = 0; for (const e of run.events) { assert.ok(e.t >= t && /^[A-Z].*\.$/.test(e.text), e.text); t = e.t; }
  }
  assert.notEqual(last(ours[0]).length, 0); assert.notDeepEqual(familyAt(ours[0], 2e8), familyAt(ours[1], 2e8));
});

test('the whole system does not tip over: its angular momentum keeps its direction', () => {
  for (const run of ours) { let x = 0, y = 0, z = 0; for (const { d } of last(run)) { const l = d[0] * Math.sqrt(d[1] * (1 - d[2] ** 2 - d[3] ** 2)); x += l * d[4]; y += l * d[5]; z += l * Math.sqrt(1 - d[4] ** 2 - d[5] ** 2); }
    assert.ok(Math.hypot(x, y) / z < 0.06, `tipped by ${((Math.atan2(Math.hypot(x, y), z) * 180) / Math.PI).toFixed(1)} degrees`); for (const p of last(run)) if (p.d[0] > 30) assert.ok(Math.hypot(p.d[4], p.d[5]) < 0.06, 'a giant lies flat'); }
});

test('an early look is the same story', () => { let part; const all = makePlanets({ seed: 3, gas: 3e6 }, (r) => { part = r; }); assert.ok(part && part.ready > 300 && part.ready < all.time.length && all.ready === all.time.length); const n = part.from[part.ready]; assert.deepEqual([...part.data.subarray(0, n * 10)].slice(-50), [...all.data.subarray(0, n * 10)].slice(-50)); assert.ok(n > 1000 && all.from[part.ready] === n); });

test('energy: crashes and rubble may only take a little, so nothing sinks into the star by mistake', () => {
  for (const run of ours) {
    const sum = (f) => { let e = 0; for (let k = run.from[f]; k < run.from[f + 1]; k++) e += run.data[k * W] / (2 * run.data[k * W + 1]); return e; };
    const one = run.time.findIndex((t) => t > 1.1 * run.opts.gas), a = sum(one), b = sum(run.time.length - 1); assert.ok(b > 0.9 * a && b < 1.7 * a, `energy ${a} to ${b}`);
  }
});

test('heavy discs that keep their gas make giants, light ones do not', () => {
  const giants = (o) => familyAt(makePlanets(o), 2e7).filter((p) => p.kind === 'giant');
  let heavy = 0; for (const seed of [1, 2]) heavy += giants({ seed, disc: 3, gas: 5e6, end: 2e7 }).length;
  assert.ok(heavy >= 1); assert.equal(giants({ seed: 1, disc: 0.5, gas: 5e6, end: 2e7 }).length, 0); assert.equal(giants({ seed: 1, disc: 3, gas: 3e5, end: 2e7 }).length, 0);
});

test('the picture: true orbits, and the same moment always looks the same', () => {
  const run = ours[0], sky = new Sky(run, 60), ring = new Float32Array(3 * 96);
  for (const x of [0, 0.2, 0.5, 0.77, 1]) {
    sky.at(timeAt(run, x)); assert.ok(sky.n > 20); near(placeOf(run, timeAt(run, x)) + 1, x + 1, 1e-9, 'timeline there and back');
    for (let k = 0; k < sky.n; k++) {
      const r = Math.hypot(sky.pos[3 * k], sky.pos[3 * k + 1], sky.pos[3 * k + 2]);
      assert.ok(r >= sky.a[k] * (1 - sky.e[k]) * 0.999 && r <= sky.a[k] * (1 + sky.e[k]) * 1.001, `${r} on ${sky.a[k]} ${sky.e[k]}`); assert.ok(Math.abs(sky.pos[3 * k + 2]) <= r * Math.sin(sky.tilt[k]) * 1.001 + 1e-9);
    }
    sky.ring(3, 96, ring); let lo = 1e9, hi = 0; for (let i = 0; i < 96; i++) { const r = Math.hypot(ring[3 * i], ring[3 * i + 1], ring[3 * i + 2]); lo = Math.min(lo, r); hi = Math.max(hi, r); }
    near(lo, sky.a[3] * (1 - sky.e[3]), 0.01, 'nearest'); near(hi, sky.a[3] * (1 + sky.e[3]), 0.01, 'farthest'); assert.ok(Math.abs(ring[0] - sky.pos[9]) < 1e-5);
  }
  const t = timeAt(run, 0.6), one = sky.at(t).pos.slice(0, 3 * sky.n); sky.at(1e8); sky.at(3); assert.deepEqual(sky.at(t).pos.slice(0, one.length), one);
  // smooth from frame to frame; a close pass or crash changes an orbit within one frame, a thousandth of the timeline
  let worst = 0; for (let f = 0; f < 600; f++) { const x = f / 600; sky.at(timeAt(run, x)); const m = new Map(); for (let k = 0; k < sky.n; k++) if (sky.a[k] > 0.8 && sky.a[k] < 1.2) m.set(sky.id[k], sky.pos.slice(3 * k, 3 * k + 3)); sky.at(timeAt(run, x + 1e-4)); for (let k = 0; k < sky.n; k++) { const p = m.get(sky.id[k]); if (p) worst = Math.max(worst, Math.hypot(sky.pos[3 * k] - p[0], sky.pos[3 * k + 1] - p[1], sky.pos[3 * k + 2] - p[2])); } }
  assert.ok(worst < 0.5, `a jump of ${worst} AU in a ten-thousandth of the timeline`);
  let a = performance.now(); for (let k = 0; k < 2000; k++) sky.at(timeAt(run, k / 2000)); const ms = (performance.now() - a) / 2000; console.log(`sky.at ${(ms * 1000).toFixed(0)} microseconds, worst jump ${worst.toFixed(3)} AU`); assert.ok(ms < 1);
});

test('words', () => {
  for (const x of [0, 0.1, 0.5, 0.9, 1]) for (const f of factsAt(ours[1], timeAt(ours[1], x))) { assert.ok(f.label && f.value && !/NaN|undefined|Infinity/.test(f.value + (f.note ?? '')), JSON.stringify(f)); }
  for (const p of parts(ours[0])) assert.ok(['measured', 'predicted', 'unknown'].includes(p.sure) && /\.$/.test(p.text));
  assert.ok(METHOD.length > 50);
});

test('only a body that is mostly gas is called a giant', () => {
  let seen = 0; for (const run of [...ours, makePlanets({ seed: 27, star: 1.3497004402489052, disc: 4.778366457290032, gas: 781045.071658292 })]) for (const e of run.events) if (/ swallows /.test(e.text)) {
    const b = familyAt(run, e.t, 0.01).find((p) => p.id === e.id); if (!b) continue; seen++; assert.ok(/^A giant/.test(e.text) ? b.gas > 0.4 : b.gas < 0.6, `${e.text} gas ${b.gas}`); }
  assert.ok(seen > 0);
});
