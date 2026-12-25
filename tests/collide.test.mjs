// Galaxies that meet, checked against published measurements and full computer simulations. Sources:
//  [M12]  van der Marel et al. 2012, arXiv 1205.6864 (motion of Andromeda) and 1205.6865 (their simulations, tables 2 to 4, figures 1 to 9)
//  [S25]  Sawala et al. 2025, arXiv 2408.00064: 44, 63, 37 and 54% merge within 10 billion years (two, with M33, with the LMC, all four)
//  [W26]  Wu et al. 2026, arXiv 2603.22863 (90%, 6.5 billion years) and 2612.10982 (94.3%, 5.1 billion years)
//  [C19]  Cautun et al. 2019, arXiv 1809.09116: the Large Magellanic Cloud falls in in 2.4 +1.2 -0.8 billion years
//  [B08]  Boylan-Kolchin et al. 2008, arXiv 0707.2960: how long small galaxies take to sink into big ones
//  [E19]  Eilers et al. 2019, arXiv 1810.09466: turning speed of the Milky Way. [C10] Corbelli et al. 2010, 0912.4133: Andromeda
//  [K10]  Karl et al. 2010, arXiv 1003.0685 (Antennae). [T20] Tress et al. 2020, 1909.10520 (M51). [R18] Renaud et al. 2018, 1709.02826 (Cartwheel)
//  [CL08] Cox & Loeb 2008, arXiv 0705.1170: where the Sun ends up
import test from 'node:test';
import assert from 'node:assert/strict';
import { makeCollision, makeStars, turning, starPull, STARS_GLSL, ROW, odds, sunFate, starHits, blackHoles, discAxis, haloSize, SKY, MOTIONS, lightYears, years, serve } from '../src/physics/collide.ts';

const near = (got, want, part, what) => assert.ok(Math.abs(got / want - 1) <= part, `${what}: got ${got}, want ${want} within ${part * 100}%`);
const within = (got, lo, hi, what) => assert.ok(got >= lo && got <= hi, `${what}: got ${got}, want ${lo} to ${hi}`);
const angle = (a, b) => (Math.acos(Math.min(1, (a[0] * b[0] + a[1] * b[1] + a[2] * b[2]) / Math.hypot(...a) / Math.hypot(...b))) * 180) / Math.PI;
const G = 4.30091e-6;

// The galaxies of [M12] table 2, built the way they built them: NFW halo of virial mass Mv and packing cv, replaced by a Hernquist halo.
function halo(Mv, cv) {
  const m = (c) => Math.log(1 + c) - c / (1 + c), h = 0.7, rv = (206 / h) * (0.27 * 360 / 97.2) ** (-1 / 3) * Math.cbrt((Mv * h) / 1e12), rs = rv / cv;
  const r200 = (M) => Math.cbrt((G * M) / (100 * 0.07 ** 2)); let r = rv, M = Mv; for (let i = 0; i < 60; i++) { M = (Mv * m(r / rs)) / m(cv); r = r200(M); }
  const a = haloSize(M, r / rs); return { m: M * ((r + a) / r) ** 2, a };
}
const body = (id, Mv, cv, md, rd, mb, spin, pos, vel) => ({ id, name: id, halo: halo(Mv - md - mb, cv), disc: { m: md, a: 1.1 * rd - 0.24 * rd, b: 0.24 * rd, rd, hz: 0.12 * rd }, bulge: { m: mb, a: 0.6 }, spin, pos, vel, share: 1 });
const at31 = [-378.9, 612.7, -283.1], at33 = [-476.1, 491.1, -412.9]; // [M12] at 770 and 794 kpc
const mw = (Mv, cv, md) => body('mw', Mv, cv, md, 3, 1e10, [0, 0, -1], [0, 0, 0], [0, 0, 0]);
const m31 = (Mv, cv, md, vel) => body('m31', Mv, cv, md, 5, 1.9e10, [-0.412, -0.767, -0.492], at31, vel);
const m33 = (Mv, cv, md) => body('m33', Mv, cv, md, 1.3, 0, [0.2, 0.96, -0.16], at33, [43.1, 101.3, 138.8]);
const canonical = () => [mw(1.5e12, 9.56, 7.5e10), m31(1.5e12, 9.56, 1.2e11, [72.6, -69.7, 50.9]), m33(1.5e11, 11.37, 9e9)];
const full = makeCollision({ galaxies: canonical(), end: 10 });
const c = makeCollision();

test('places, speeds and tilts on the sky', () => {
  const s = c.speed('mw', 'm31', 0);
  near(c.distance('mw', 'm31', 0), 761, 0.02, 'distance to Andromeda, kpc'); // modulus 24.407
  within(s.towards, 105, 120, 'towards us, km/s'); // [M12] 109.3 +- 4.4
  within(s.across, 19.4 - 7.8, 19.4 + 7.8, 'sideways, km/s'); // [W26] 19.4 +- 7.8
  within(makeCollision({ measured: 'sawala', end: 0.1 }).speed('mw', 'm31', 0).across, 50, 90, 'sideways with [S25] input'); // they give 76 as the middle of all runs
  near(makeCollision({ sideways: 120, end: 0.1 }).speed('mw', 'm31', 0).across, 120, 1e-3, 'the dial');
  assert.ok(angle(c.whole[1].spin, [-0.412, -0.767, -0.492]) < 1.5, 'axis of Andromeda as in [M12]');
  const lmc = c.whole[3]; near(Math.hypot(...lmc.vel), 321, 0.03, 'speed of the LMC, km/s'); // Kallivayalil et al. 2013, arXiv 1301.0832: 321 +- 24
  const face = discAxis(0, 0, 0, 0, false); // face on and counterclockwise: the axis points at us
  const face2 = discAxis(0, 0, 0, 0, true); face.forEach((x, i) => assert.ok(Math.abs(x + face2[i]) < 1e-12));
});

test('discs turn as measured', () => {
  const [a, b, t, l] = c.whole;
  near(turning(a, 8.122).all, 229, 0.01, 'Milky Way at the Sun'); near(turning(a, 25).all, 200, 0.11, 'Milky Way at 25 kpc'); // [E19] 229 - 1.7 for each kpc
  for (const [R, v] of [[8.5, 232], [12.5, 251], [18.5, 242], [25.5, 226], [35.5, 238]]) near(turning(b, R).all, v, 0.09, `Andromeda at ${R} kpc`); // [C10] table 1
  near(turning(t, 4).all, 100, 0.12, 'M33 at 4 kpc'); within(turning(t, 15).all, 115, 132, 'M33 far out'); near(turning(l, 8.7).all, 91.7, 0.01, 'LMC');
  assert.ok(turning(a, 26).visible < 0.55 * turning(a, 26).all, 'visible matter alone is not enough far out');
  const heavy = makeCollision({ mwMass: 1.4, end: 0.1 }).whole[0]; near(turning(heavy, 8.122).all, 229, 0.01, 'also with another total mass');
});

test('the way of the galaxies against full simulations [M12]', () => {
  const p = full.passes('mw', 'm31');
  near(p[0].t, 3.97, 0.03, 'first pass'); near(p[0].kpc, 35, 0.2, 'its distance'); near(p[1].t, 4.79, 0.03, 'farthest'); near(p[1].kpc, 171.9, 0.05, 'its distance');
  near(p[3].t, 6.01, 0.03, 'farthest again'); near(full.merges('mw', 'm31'), 6.29, 0.04, 'merged');
  const q = full.passes('m31', 'm33'); near(q[0].kpc, 79.6, 0.05, 'M33 passes Andromeda'); near(q[1].kpc, 219, 0.06, 'and goes out to');
  const d = makeCollision({ galaxies: [mw(1.5e12, 9.56, 7.5e10), m31(1.5e12, 9.56, 1.2e11, [55.4, -90.4, 28.6]), m33(1.5e11, 11.37, 9e9)], end: 7 }).passes('mw', 'm31')[0];
  near(d.t, 3.86, 0.02, 'direct hit, time'); assert.ok(d.kpc < 5, 'direct hit: 3.2 kpc');
  const e = makeCollision({ galaxies: [body('mw', 1.26e12, 17.02, 5e10, 3, 1e10, [0, 0, -1], [0, 0, 0], [0, 0, 0]), body('m31', 1.51e12, 16.98, 7e10, 5, 1.9e10, [0, 0, 1], at31, [79, -71.4, 40])], end: 8 });
  near(e.passes('mw', 'm31')[1].kpc, 123, 0.1, 'packed halos, farthest'); near(e.merges('mw', 'm31'), 5.5, 0.06, 'packed halos, merged');
});

test('small ones sinking into big ones [B08]: about 15% too fast, 30% at worst', () => {
  let s = 0, n = 0, worst = 0;
  for (const [q, eta, want] of [[0.3, 0.78, 4.4], [0.2, 0.65, 4.5], [0.1, 0.46, 6], [0.1, 0.65, 8.25], [0.05, 0.46, 11]]) {
    const M = 1e12, a = 40, R = Math.cbrt((G * M) / (100 * 0.07 ** 2)), vc2 = (G * M * R) / (R + a) ** 2, vt = eta * Math.sqrt(vc2), vr = -Math.sqrt(Math.max(0, vc2 - vt * vt));
    const bare = (id, m, a, pos, vel) => ({ id, name: id, halo: { m, a }, disc: { m: 0, a: 0.1, b: 1, rd: 1, hz: 1 }, bulge: { m: 0, a: 1 }, spin: [0, 0, 1], pos, vel, share: 1 });
    const k = makeCollision({ galaxies: [bare('mw', M, a, [0, 0, 0], [0, 0, 0]), bare('m31', q * M, a * Math.cbrt(q), [R, 0, 0], [vr, vt, 0])], end: 14 }), got = k.merges('mw', 'm31') ?? 14;
    s += Math.log(got / want); n++; worst = Math.max(worst, Math.abs(got / want - 1));
  }
  within(Math.exp(s / n), 0.75, 1, 'mean time over published'); assert.ok(worst < 0.35, `worst ${worst}`);
});

test('the default case', () => {
  const p = c.passes('mw', 'm31'), m = c.merges('mw', 'm31');
  within(p[0].t, 4.3, 6.2, 'first pass'); within(p[0].kpc, 1, 63, 'its distance, kpc'); // [W26] 5.3 +0.9 -0.6 at 28.9 +33.8 -8.9
  within(m, 4.5, 6.9, 'merged'); // [W26] 5.1 +1.8 -0.6
  within(c.merges('mw', 'lmc'), 1.6, 3.6, 'the LMC sinks in'); // [C19]
  const s = c.at(m + 0.5); assert.equal(s.phase, 'one'); assert.ok(s.galaxies.some((g) => g.merged)); assert.equal(c.at(0).phase, 'apart');
  assert.equal(makeCollision({ measured: 'gaia4team', end: 10 }).merges('mw', 'm31'), null, 'the other reading of the same data: no merger');
});

test('momentum is kept, nothing jumps', () => {
  const { orbit: o, galaxies: g } = c; let worst = 0, jump = 0; const M = g.map((x) => x.halo.m + x.disc.m + x.bulge.m), tot = M.reduce((a, b) => a + b);
  for (let r = 0; r < o.rows; r += 7) for (let d = 0; d < 3; d++) { let s = 0; for (let i = 0; i < o.n; i++) s += M[i] * o.P[(r * o.n + i) * ROW + d]; worst = Math.max(worst, Math.abs(s / tot)); }
  for (let r = 1; r < o.rows; r++) for (let i = 0; i < o.n; i++) { let s = 0; for (let d = 0; d < 3; d++) s += (o.P[(r * o.n + i) * ROW + d] - o.P[((r - 1) * o.n + i) * ROW + d]) ** 2; jump = Math.max(jump, Math.sqrt(s)); }
  assert.ok(worst < 0.05, `middle of mass moved ${worst} kpc`); assert.ok(jump < 1.3, `largest step ${jump} kpc in a million years`);
  assert.ok(o.P.every(Number.isFinite) && o.V.every(Number.isFinite) && o.H.every(Number.isFinite));
});

test('without dark matter', () => {
  const d = makeCollision({ dark: false, end: 14 }); assert.equal(d.merges('mw', 'm31'), null);
  const on = makeStars(makeCollision({ end: 1 }), { count: 1500, only: 'mw' }), off = makeStars(makeCollision({ dark: false, end: 1 }), { count: 1500, only: 'mw' });
  const share = (f, t) => { f.goto(t); const r = f.from(0); let s = 0, n = 0; for (let i = 0; i < f.n; i++) if (f.born[i] > 12) { n++; if (r[i] > 1.6 * f.born[i]) s++; } return s / n; };
  assert.ok(share(on, 0.8) < 0.05, 'with dark matter the outer stars stay'); assert.ok(share(off, 0.8) > 0.5, 'without it most of them leave');
});

test('a galaxy left alone stays as it is', () => {
  const lone = c.whole[0], k = makeCollision({ galaxies: [{ ...lone, pos: [0, 0, 0], vel: [0, 0, 0] }, { ...c.whole[2], pos: [9000, 0, 0], vel: [0, 0, 0] }], end: 3 }), f = makeStars(k, { count: 6000, only: 'mw' });
  const look = () => { const r = f.from(0); let z = 0, n = 0; const bins = [0, 0, 0, 0], w = [2, 5, 9, 16]; for (let i = 0; i < f.n; i++) { for (let b = 0; b < 4; b++) if (r[i] < w[b]) bins[b] += f.light[i]; if (r[i] > 5 && r[i] < 11 && f.kind[i] === 0) { z += Math.abs(f.pos[3 * i + 2] - k.orbit.P[2]); n++; } } return [...bins, z / n]; };
  f.goto(0); const a = look(); f.goto(3); const b = look(); ['2 kpc', '5 kpc', '9 kpc', '16 kpc'].forEach((w, i) => near(b[i], a[i], 0.05, `light inside ${w} after 3 billion years`)); near(b[4], a[4], 0.12, 'thickness');
});

test('the same moment always gives the same stars', () => {
  const k = makeCollision({ preset: 'whirlpool' }), f = makeStars(k, { count: 500 }), g = makeStars(k, { count: 500 }), h = makeStars(k, { count: 500, seed: 2 });
  const a = f.goto(0.1234).slice(); f.goto(0.9); f.goto(-0.3); assert.deepEqual(f.goto(0.1234).slice(), a, 'after jumping about');
  for (let t = -0.4; t < 0.1234; t += 0.0017) g.goto(t); assert.deepEqual(g.goto(0.1234).slice(), a, 'after playing there'); assert.notDeepEqual(h.goto(0.1234).slice(), a);
  while (h.bake(50) < 1); assert.equal(h.nearest(0.1), -0.424 + 0.6); assert.ok(f.goto(99).every(Number.isFinite));
});

test('the formula for the graphics card gives the same pull', () => {
  // the shader text is turned into JavaScript: this checks the formula, not a graphics card
  const js = STARS_GLSL.replace(/vec4 got\([^}]*\}/, '').replace(/vec3 starPull\(vec3 p, int home, int row\)/, 'function pullJs(p, home, row)').replace(/\b(float|int|vec4) (?=\w+ =)/g, 'let ');
  const make = new Function('got', 'GALAXIES', 'sqrt', 'max', 'vec3', `${js}; return pullJs;`), o = c.orbit;
  const f = make((k, j, r) => { const q = (r * o.n + k) * ROW + 4 * j; return { x: o.P[q], y: o.P[q + 1], z: o.P[q + 2], w: o.P[q + 3] }; }, o.n, Math.sqrt, Math.max, (...v) => v);
  for (const [r, h, x, y, z] of [[0, 0, 5, -3, 0.2], [2100, 3, 12, 4, -9], [4590, 1, 20, 8, 3], [6260, 0, 0.5, 0.2, 0], [9000, 2, 90, -40, 12]]) {
    const q = (r * o.n + h) * ROW, p = [o.P[q] + x, o.P[q + 1] + y, o.P[q + 2] + z], a = starPull(o, r, h, ...p), b = f({ x: p[0], y: p[1], z: p[2] }, h, r), s = Math.hypot(...a);
    a.forEach((v, i) => assert.ok(Math.abs(v - b[i]) < 1e-9 * s + 1e-15, `row ${r}: ${v} and ${b[i]}`));
  }
  // steps of one million years, as a graphics card would take them, against the class
  const k = makeCollision({ preset: 'cartwheel' }), s = makeStars(k, { count: 60 }), X = Float64Array.from(s.pos0), U = Float64Array.from(s.vel0);
  for (let i = 0; i < s.n; i++) { let a = starPull(k.orbit, 0, s.home[i], X[3 * i], X[3 * i + 1], X[3 * i + 2]); for (let r = 1; r <= 80; r++) { for (let d = 0; d < 3; d++) { U[3 * i + d] += a[d] / 2; X[3 * i + d] += U[3 * i + d]; } a = starPull(k.orbit, r, s.home[i], X[3 * i], X[3 * i + 1], X[3 * i + 2]); for (let d = 0; d < 3; d++) U[3 * i + d] += a[d] / 2; } }
  s.goto(k.start + 0.08); const off = []; for (let i = 0; i < s.n; i++) off.push(Math.hypot(X[3 * i] - s.pos[3 * i], X[3 * i + 1] - s.pos[3 * i + 1], X[3 * i + 2] - s.pos[3 * i + 2])); off.sort((a, b) => a - b);
  assert.ok(off[30] < 0.2, `half of the stars within ${off[30]} kpc`);
});

test('how likely: the recipe of [S25] gives their odds', () => {
  const o = { rule: 'paper', runs: 300 }, all = odds({ ...o, measured: 'sawala' });
  within(all.merged, 0.54 - 0.09, 0.54 + 0.09, 'all four'); within(all.middle, 6.8, 8.3, 'typical time'); // 7.6
  within(odds({ ...o, measured: 'sawala', with: [] }).merged, 0.44 - 0.09, 0.44 + 0.09, 'only the two'); within(odds({ ...o, measured: 'sawala', with: ['lmc'] }).merged, 0.37 - 0.09, 0.37 + 0.09, 'with the LMC');
  const new4 = odds({ ...o, measured: 'gaia4' }); assert.ok(new4.merged > 0.9, `[W26] 94%: ${new4.merged}`); within(new4.middle, 4.5, 6.2, 'typical time'); // 5.1
  const ours = odds({ runs: 60, measured: 'sawala' }); within(ours.merged, 0.25, 0.7, 'our own galaxies'); assert.equal(ours.runs, 60); assert.deepEqual(odds({ runs: 5 }).times, odds({ runs: 5 }).times);
});

test('where the Sun ends up', () => {
  const [a, b] = sunFate(full, [3.5, 10], { runs: 400 });
  assert.ok(a.twice < 0.02, 'nothing happens to it before the first pass'); within(1 - b.closer, 0.78, 0.95, 'farther out than today'); // [M12] 85%
  within(b.over50, 0.05, 0.35, 'beyond 50 kpc'); assert.ok(b.over100 < 0.08); // [M12] 10% and 0.1%; [CL08] 54% beyond 30 kpc: we throw stars too far
});

test('the famous pairs', () => {
  const a = makeCollision({ preset: 'antennae' }), p = a.passes('n4038', 'n4039').filter((q) => q.kind === 'near');
  near(p[1].t - p[0].t, 0.6, 0.12, 'Antennae: time between the two passes'); within(p[1].t, -0.08, 0, 'second pass 40 million years ago'); within(a.merges('n4038', 'n4039'), 0.02, 0.12, 'one in 50 million years'); // [K10]
  const f = makeStars(a, { count: 3000 }); f.goto(0); let far = 0; const x = f.from(0), y = f.from(1); for (let i = 0; i < f.n; i++) if (Math.min(x[i], y[i]) > 60) far++; assert.ok(far > 30, `tails longer than 60 kpc: ${far} stars`);
  const w = makeCollision({ preset: 'whirlpool' }), q = w.passes('m51', 'n5195')[0]; near(q.t - w.start, 0.11, 0.15, 'M51: closest 110 million years after the start'); // [T20]
  const g = w.at(0).galaxies, d = g[1].pos.map((v, i) => v - g[0].pos[i]); within(Math.hypot(d[0], d[1]), 6, 14, 'M51: companion as far on the sky as seen, 11 kpc'); assert.ok(d[1] > 0 && d[2] < 0, 'north of it and behind it');
  const r = makeCollision({ preset: 'cartwheel' }), h = r.passes('cartwheel', 'visitor')[0]; near(h.t - r.start, 0.104, 0.03, 'Cartwheel: hit after 104 million years'); near(h.kpc, 0.6, 0.5, '600 pc from the middle'); assert.equal(r.merges('cartwheel', 'visitor'), null); // [R18]
  const s = makeStars(r, { count: 4000, only: 'cartwheel' }), ring = (t) => { // where most of the young stars from beyond 5 kpc are
    s.goto(t); const m = s.pos, n = new Float64Array(40), use = Array.from(s.kind, (k, i) => i).filter((i) => s.kind[i] === 2 && s.born[i] > 5), mid = [0, 1].map((d) => use.reduce((q, i) => q + m[3 * i + d], 0) / use.length);
    for (const i of use) n[Math.min(39, Math.floor(Math.hypot(m[3 * i] - mid[0], m[3 * i + 1] - mid[1]) / 2))]++;
    const b = n.indexOf(Math.max(...n)), near3 = [b - 1, b, b + 1]; return near3.reduce((q, k) => q + n[k] * (2 * k + 1), 0) / near3.reduce((q, k) => q + n[k], 0);
  };
  const r1 = ring(h.t + 0.06), r2 = ring(h.t + 0.15); within(((r2 - r1) / 90) * 977.8, 85, 145, `ring runs outwards, km/s (${r1} to ${r2} kpc)`); // [R18] 120
  near(r2, 22, 0.15, 'size of the ring today, kpc'); // 44 kpc across: Mayya et al. 2023, arXiv 2311.06583, section 1
});

test('stars do not touch, black holes do', () => {
  const h = starHits(c.whole[0], c.whole[1]); within(h.low, 0.05, 2, 'pairs, small stars'); within(h.high, 0.5, 20, 'pairs, stars like the Sun'); assert.ok(h.stars > 1e11);
  const b = blackHoles(c.whole[0], c.whole[1]); assert.deepEqual(b.masses, [4.3e6, 1.4e8]); assert.ok(b.soonest < b.latest);
});

test('words', () => {
  assert.equal(lightYears(761), '2.5 million light years'); assert.equal(lightYears(30), '98,000 light years'); assert.equal(years(5.12), '5.1 billion years'); assert.equal(years(0.03), '30 million years');
  for (const k of [c, makeCollision({ dark: false }), makeCollision({ sideways: 150 }), ...['whirlpool', 'antennae', 'cartwheel'].map((preset) => makeCollision({ preset }))]) {
    assert.ok(k.events.length >= 2 && k.events.every((e, i) => i === 0 || e.t >= k.events[i - 1].t)); assert.ok(k.parts.length >= 3);
    for (let t = k.start; t <= k.end; t += 0.7) for (const w of [k.now(t), ...k.facts(t).flatMap((x) => [x.label, x.value, x.note ?? '']), ...k.events.map((e) => e.text), ...k.parts.map((e) => e.text)]) assert.ok(!/NaN|undefined|null|Infinity/.test(w), w);
  }
  assert.ok(Object.values(MOTIONS).every((m) => m.published && m.source)); assert.ok(SKY.m31.mass[0] === 130);
});

test('words agree with the numbers and with the dials', () => {
  const team = makeCollision({ measured: 'gaia4team', end: 0.1 }).speed('mw', 'm31', 0).across, side = (k) => k.parts.find((p) => p.what.startsWith('How fast Andromeda'));
  assert.ok(side(c).text.includes('about 20 and about 180 ')); near(team, 180, 0.03, 'what the Gaia team has, km/s sideways');
  const fact = (k, t, label) => k.facts(t).find((f) => f.label.startsWith(label));
  // set by hand is not measured
  const hand = makeCollision({ sideways: 120, mwMass: 0.4 }); assert.notEqual(side(hand).sure, 'measured'); assert.match(side(hand).text, /set by hand/i);
  const heavy = (k) => k.parts.find((p) => p.what.startsWith('How heavy')); assert.notEqual(heavy(hand).sure, 'measured'); assert.equal(heavy(c).sure, 'measured'); assert.equal(side(c).sure, 'measured');
  assert.notEqual(fact(hand, 0, 'Coming closer').sure, 'measured'); assert.equal(fact(c, 0, 'Coming closer').sure, 'measured');
  // without dark matter they still meet and stay together if they fall straight at each other: then no sentence may say they do not come back
  const straight = makeCollision({ dark: false, sideways: 0 }), m = straight.merges('mw', 'm31'); assert.ok(m > 4 && m < 8, `straight fall: ${m}`);
  assert.doesNotMatch(fact(straight, m + 1, 'Do they merge').note, /too weak to bring them back/); assert.doesNotMatch(straight.now(m + 1), /pass each other by/);
  assert.match(fact(makeCollision({ dark: false }), 6, 'Do they merge').note, /too weak to bring them back/);
  // how wide Andromeda looks: an angle, so it cannot grow for ever (six Moons wide today, 3.1 degrees: a disc of 21 kpc round its middle)
  const low = makeCollision({ sideways: 0, mwMass: 0.4, m31Mass: 0.4 }); for (const k of [c, low]) for (let t = 0; t < (k.merges('mw', 'm31') ?? k.end); t += 0.02) {
    const f = fact(k, t, 'Andromeda in our sky'), d = k.distance('mw', 'm31', t), x = parseFloat(f.value); if (d < 20) assert.match(f.value, /all around us/, `${d} kpc: ${f.value}`); else if (/times/.test(f.value)) near(x, Math.atan(21 / d) / Math.atan(21 / k.distance('mw', 'm31', 0)), 0.06, `times as wide at ${d.toFixed(0)} kpc`);
  }
  // the turning speed far out is one of today, and a world without dark matter does not say "the rest is dark matter"
  for (const k of [c, straight]) assert.match(fact(k, 6, 'Stars 80,000').label, /today/); assert.doesNotMatch(fact(straight, 6, 'Stars 80,000').note, /The rest is dark matter/);
});

test('impossible masses and ends do not break it', () => {
  for (const o of [{ mwMass: 0 }, { m31Mass: 0 }, { mwMass: -1 }, { mwMass: NaN }, { sideways: NaN }, { end: -1 }, { end: 0 }]) { const k = makeCollision(o); assert.ok(k.orbit.P.every(Number.isFinite), JSON.stringify(o)); assert.ok(k.facts(k.end).every((f) => !/NaN/.test(f.value + f.note))); }
});

test('works through messages, as in a Worker', async () => {
  const got = [], s = { postMessage: (m) => got.push(m), onmessage: null }; serve(s); s.onmessage({ data: { id: 1, make: { preset: 'cartwheel' }, stars: { count: 100 } } }); s.onmessage({ data: { id: 2, t: 0 } });
  assert.equal(got[0].ready, true); assert.equal(got[1].pos.length, 300); await new Promise((r) => setTimeout(r, 300)); s.onmessage({ data: { id: 3, t: 0 } }); assert.equal(got[2].baked, 1); assert.deepEqual(got[2].pos, got[1].pos);
});
