// The real places against published measurements. Run: node --test tests/places.test.mjs (about 10 s). Sources: docs/credits-places.md
import test from 'node:test';
import assert from 'node:assert/strict';
import { PLACES, placeById } from '../src/physics/places.ts';
import { World } from '../src/physics/world.ts';
import { makeTrack } from '../src/physics/star.ts';
import { AU_KM, C, EARTH_M, GM, SUN_R, YEAR_S, kms, rs } from '../src/types.ts';

const NOW = Date.UTC(2026, 11, 24), RAD = Math.PI / 180, YEAR = 365.25;
const jd = (d) => (d - 2440587.5) * 864e5, year = (y) => jd(2451545 + (y - 2000) * YEAR); // to milliseconds
const note = (t, s) => t.diagnostic(s);
const near = (got, want, by, what) => assert.ok(Math.abs(got - want) <= by, `${what}: ${got}, wanted ${want} within ${by}`);
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], less = (a, b) => a.map((x, k) => x - b[k]), len = (a) => Math.hypot(...a);
/** Body b measured from body a: place, speed, distance, and the speed at which the distance grows times the distance. */
const from = (w, a, b) => { const A = w.body(a), B = w.body(b), x = less(B.pos, A.pos), v = less(B.vel, A.vel); return { x, v, r: len(x), s: dot(x, v) }; };
const at = (id, ms) => new World(placeById(id).bodies(ms));
/** Runs until b is closest to a; returns that moment (years from the start) to a fraction of a second. */
function closest(w, a, b, step, end) {
  let t = 0, before = from(w, a, b).s;
  while (t < end) {
    const c = w.clone(); w.advance(step); t += step; const s = from(w, a, b).s;
    if (before < 0 && s >= 0) { let lo = 0, hi = step, g; for (let i = 0; i < 45; i++) { const m = (lo + hi) / 2, q = c.clone(); q.advance(m); g = from(q, a, b); if (g.s < 0) lo = m; else hi = m; } return { ...g, t: t - step + lo, over: step - lo }; }
    before = s;
  }
  assert.fail(`${b} did not come closest to ${a} in ${end} years`);
}
/** East and north on our sky and the distance towards us, for a place seen in the plane of its orbits. i and node as the papers give them. */
function sky(x, i, node) {
  const right = -x[0] * Math.cos(i * RAD) + x[2] * Math.sin(i * RAD), up = x[1], n = node * RAD; // y is where the orbit crosses the sky's plane, going away from us
  return { east: up * Math.sin(n) + right * Math.cos(n), north: up * Math.cos(n) - right * Math.sin(n), near: x[0] * Math.sin(i * RAD) + x[2] * Math.cos(i * RAD) };
}

test('every place keeps the contract', (t) => {
  const LOOKS = 'mercury venus mars jupiter saturn uranus neptune moon io europa ganymede callisto titan pluto earth'.split(' ');
  assert.equal(new Set(PLACES.map((p) => p.id)).size, PLACES.length);
  assert.equal(placeById('nowhere'), undefined);
  for (const p of PLACES) {
    const b = p.bodies(NOW), M = b.reduce((s, q) => s + q.m, 0), say = (s) => `${p.id}: ${s}`;
    assert.equal(new Set(b.map((q) => q.id)).size, b.length, say('ids'));
    assert.equal(b.some((q) => q.id === 'sun'), !!p.star, say('the star of the ribbon is the body sun'));
    for (const c of [0, 1, 2]) {
      near(b.reduce((s, q) => s + q.m * q.pos[c], 0) / M, 0, 1e-9 * Math.max(1, p.frame), say('centre of mass')); near(b.reduce((s, q) => s + q.m * q.vel[c], 0) / M, 0, 1e-9, say('its speed'));
    }
    for (const q of b) {
      assert.ok([q.m, q.r, ...q.pos, ...q.vel].every(Number.isFinite) && q.m > 0 && q.r > 0 && /^#[0-9a-f]{6}$/i.test(q.color) && q.name, say(q.id));
      if (q.kind === 'planet' || q.kind === 'moon') { assert.ok(LOOKS.includes(q.look), say(q.look)); assert.ok((q.look === 'earth') === (q.id === 'earth'), say('only our Earth looks like Earth')); }
      else if (q.kind === 'hole') near(q.r / rs(q.m), 1, 1e-12, say('horizon'));
      else if (p.id !== 'solar') assert.ok(q.T > 0 && q.L > 0, say(`${q.id} shines`));
      if (q.parent) assert.ok(b.some((o) => o.id === q.parent), say('parent'));
      for (const o of b) if (o !== q) assert.ok(len(less(o.pos, q.pos)) > 1.2 * (o.r + q.r), say(`${o.id} and ${q.id} touch`));
    }
    assert.ok(p.line.length < 270 && p.assumed.length > 20 && p.assumed.length < 135 && p.frame > 0 && p.rate > 0 && Math.abs(p.dec) <= 90 && p.ra >= 0 && p.ra < 360, say('words and numbers'));
  }
  note(t, PLACES.map((p) => `${p.name} ${p.lightYears.toFixed(p.lightYears < 100 ? 1 : 0)} ly, ${p.bodies(NOW).length} bodies`).join('; '));
});

test('S2 passes the black hole in May 2018 at 120 AU and 7,750 km/s; S29 and S301 where their papers say', (t) => {
  for (const [id, from0, when, by, au, aub, v, vb] of [['s2', 2017.5, 2018.3789, 0.002, 119.6, 0.5, 7750, 30], ['s29', 2020.5, 2021.4102, 0.002, 100, 2, 8740, 120], ['s301', 2022.5, 2023.119, 0.002, 12, 0.3, 25000, 400]]) {
    const w = at('sgr-a', year(from0)), g = closest(w, 'sgr-a', id, 0.002, 2), speed = kms(len(g.v));
    near(from0 + g.t, when, by, `${id} date`); near(g.r, au, aub, `${id} distance, AU`); near(speed, v, vb, `${id} speed, km/s`);
    note(t, `${id}: ${new Date(year(from0 + g.t)).toISOString().slice(0, 10)}, ${g.r.toFixed(1)} AU, ${speed.toFixed(0)} km/s, ${((100 * len(g.v)) / C).toFixed(1)}% of light`);
  }
  const stars = placeById('sgr-a').bodies(NOW).filter((b) => /^s\d/.test(b.id)); assert.ok(stars.length >= 12); note(t, `${stars.length} S-stars: ${stars.map((b) => b.name).join(' ')}`);
});

test('the stars of the centre stand, and move, where telescopes saw them', (t) => {
  // Gillessen 2017, table 5: milliarcseconds east and north of the black hole; km/s away from us
  const seen = {
    s2: [[2003.446, 38.2, 77.7], [2009.336, -19.4, 179.2], [2016.53, -65.1, 62.7]], s1: [[2016.53, 224.7, -291.3]], s4: [[2016.53, 370, 90.2]], s8: [[2016.53, 495.3, -398.3]], s9: [[2016.53, 134.1, -315.3]], s12: [[2016.53, 53, 477.8]],
    s13: [[2016.53, 299.4, 3.7]], s14: [[2016.53, 350.1, 267.6]], s17: [[2016.53, 85.3, 178.2]], s18: [[2016.53, -265.7, -221.8]], s21: [[2016.53, -336.6, -52.9]], s31: [[2016.53, -7, -91]], s38: [[2009.718, -239.5, 17.4]], s55: [[2010.627, -55.1, -54.1]],
  };
  const speeds = { s2: [[2000.487, 1199], [2007.673, -482], [2016.519, 1198]], s1: [[2016.519, -1003]], s4: [[2016.519, -950]], s8: [[2016.519, -161]], s9: [[2016.519, 660]], s17: [[2003.271, 864], [2016.519, -162]], s21: [[2016.284, 459]] };
  const rel = (id, y) => from(at('sgr-a', year(y)), 'sgr-a', id), out = [];
  for (const [id, list] of Object.entries(seen)) for (const [y, E, N] of list) { const { x } = rel(id, y), off = Math.hypot((-x[0] / 8275.9) * 1000 - E, (x[1] / 8275.9) * 1000 - N); assert.ok(off < 6, `${id} in ${y} is off by ${off} milliarcseconds`); out.push(`${id} ${off.toFixed(1)}`); }
  for (const [id, list] of Object.entries(speeds)) for (const [y, v] of list) near(-kms(rel(id, y).v[2]), v, 90, `${id} in ${y}, km/s away from us`);
  note(t, `off by milliarcseconds: ${out.join(', ')}`);
  // the paper's angle of S29 is the one of 1977; by its closest approach in 2021 relativity had turned it by half of what a whole turn gives
  const O = 4.9259 * RAD, i = 144.24 * RAD, u = 203.68 * RAD + (3 * Math.PI * GM * 4.2996e6) / (C * C * 0.39025 * 8275.9 * (1 - 0.9688 ** 2)), { x, r } = rel('s29', 2021.4102);
  const want = [-(Math.sin(O) * Math.cos(u) + Math.cos(O) * Math.sin(u) * Math.cos(i)), Math.cos(O) * Math.cos(u) - Math.sin(O) * Math.sin(u) * Math.cos(i), -Math.sin(u) * Math.sin(i)];
  near(Math.acos(Math.min(1, dot(x, want) / r)) / RAD, 0, 0.02, 'S29, the direction of its closest point, degrees');
});

test('Sirius B stands where Hubble saw it', (t) => {
  for (const [y, sep, pa] of [[1997.2137, 3.6811, 191.864], [2003.2942, 5.8598, 121.202], [2010.6697, 9.0224, 88.952], [2016.6361, 10.6983, 74.645]]) { // Bond 2017, table 2
    const s = sky(from(at('sirius', year(y)), 'sun', 'sirius-b').x, 136.336, 45.4), d = Math.hypot(s.east, s.north) * 0.3789, p = (Math.atan2(s.east, s.north) / RAD + 360) % 360;
    near(d, sep, 0.01, 'separation, arc seconds'); near(p, pa, 0.1, 'direction, degrees'); note(t, `${y}: ${d.toFixed(3)}" at ${p.toFixed(2)} degrees`);
  }
});

test('the orbit of S2 turns forward', (t) => {
  // General relativity: 6 pi GM / (c^2 a (1-e^2)) a turn = 12.2 arc minutes. World's pull near a hole (Paczynski and Wiita) has two thirds of it.
  const pair = placeById('sgr-a').bodies(year(2017.5)).filter((b) => b.id === 'sgr-a' || b.id === 's2'), w = new World(pair);
  const one = closest(w, 'sgr-a', 's2', 0.01, 2), two = closest(w, 'sgr-a', 's2', 0.01, 17), x = one.x, y = two.x;
  const turn = Math.atan2(len([x[1] * y[2] - x[2] * y[1], x[2] * y[0] - x[0] * y[2], x[0] * y[1] - x[1] * y[0]]), dot(x, y)) / RAD * 60;
  const a = 0.12502 * 8275.9, gr = ((6 * Math.PI * GM * 4.2996e6) / (C * C * a * (1 - 0.88444 ** 2))) / RAD * 60;
  near(gr, 12.2, 0.1, 'general relativity, arc minutes');
  assert.ok(Math.abs(turn - gr) < 0.15 || Math.abs(turn - (gr * 2) / 3) < 0.15, `turns by ${turn} arc minutes`);
  note(t, `World: ${turn.toFixed(2)} arc minutes a turn; general relativity ${gr.toFixed(2)}${turn < 10 ? '. TOO LITTLE: World lacks a third of it next to a black hole' : ''}`);
});

test('Alpha Centauri: A and B stand where they were seen, Proxima too', (t) => {
  for (const [y, sep, pa] of [[2010, 6.751, 245.357], [2026.3, 9.445, 12.837]]) { // table 12 of Akeson 2021
    const s = sky(from(at('alpha-centauri', year(y)), 'sun', 'alpha-cen-b').x, 79.243, 205.073), d = Math.hypot(s.east, s.north) * 0.75081, p = (Math.atan2(s.east, s.north) / RAD + 360) % 360;
    near(d, sep, 0.01, 'separation, arc seconds'); near(p, pa, 0.1, 'direction, degrees'); note(t, `${y}: ${d.toFixed(3)}" at ${p.toFixed(1)} degrees`);
  }
  // HARPS: A moved at -21.842 km/s on 2010.25, B at -24.885 on 2018.36; the pair as a whole at -22.380
  const slow = (y, id) => { const b = at('alpha-centauri', year(y)).body(id); return -kms(b.vel[0] * Math.sin(79.243 * RAD) + b.vel[2] * Math.cos(79.243 * RAD)); };
  near(slow(2010.25, 'sun') - 22.38, -21.842, 0.01, 'A, km/s'); near(slow(2018.36, 'alpha-cen-b') - 22.38, -24.885, 0.01, 'B, km/s');
  const w = at('alpha-centauri', NOW), A = w.body('sun'), B = w.body('alpha-cen-b'), mid = A.pos.map((x, k) => (x * A.m + B.pos[k] * B.m) / (A.m + B.m)), s = sky(less(w.body('proxima').pos, mid), 79.243, 205.073);
  const D = 206264.806 / 0.75081, e = s.east / (D - s.near), n = s.north / (D - s.near); // on our sky
  const ra0 = 219.8589 * RAD, de0 = -60.8316 * RAD, ra = 217.3935 * RAD, de = -62.6762 * RAD, k = Math.sin(de0) * Math.sin(de) + Math.cos(de0) * Math.cos(de) * Math.cos(ra - ra0);
  near(e / RAD, (Math.cos(de) * Math.sin(ra - ra0)) / k / RAD, 0.03, 'Proxima east, degrees'); near(n / RAD, (Math.cos(de0) * Math.sin(de) - Math.sin(de0) * Math.cos(de) * Math.cos(ra - ra0)) / k / RAD, 0.03, 'Proxima north, degrees');
  note(t, `Proxima: ${(Math.hypot(e, n) / RAD).toFixed(2)} degrees from the pair, ${(len(less(w.body('proxima').pos, mid))).toFixed(0)} AU from it, ${(s.near / 63241).toFixed(3)} light years nearer to us`);
});

test('TRAPPIST-1: the seven planets cross their star when Agol 2021 said they would', (t) => {
  // the last forecast crossings of 2023; the state in places.ts belongs to December 2026, so gravity is run backwards three years
  const due = { b: 10256.645934, c: 10256.781928, d: 10257.785349, e: 10252.637599, f: 10249.273465, g: 10247.275019, h: 10252.325699 };
  for (const [p, day] of Object.entries(due)) {
    const w = at('trappist-1', jd(2450000 + day)), g = from(w, 'sun', `trappist-1${p}`), late = (-g.x[1] / g.v[1]) * YEAR * 1440;
    assert.ok(g.x[0] > 0, `${p} is on our side`); near(late, 0, 5, `${p}, minutes`); note(t, `${p}: ${late.toFixed(1)} minutes from the forecast`);
  }
  // and what the Webb telescope measured later, in 2024 (arXiv 2512.07695, table 2)
  for (const [p, day] of [['d', 496.693679], ['e', 496.63793], ['b', 496.872697], ['e', 502.738577], ['b', 502.916128], ['e', 655.257098], ['b', 655.512395]]) {
    const g = from(at('trappist-1', jd(2460000 + day)), 'sun', `trappist-1${p}`), late = (-g.x[1] / g.v[1]) * YEAR * 1440;
    assert.ok(g.x[0] > 0); near(late, 0, 8, `${p}, minutes`); note(t, `${p}, seen by Webb: ${late.toFixed(1)} minutes`);
  }
});

test('HR 8799: the planets were photographed where they stand', (t) => {
  for (const [ms, seen] of [[Date.UTC(2014, 6, 12), { b: [1570, 704], c: [-521, 790], d: [-391, -530], e: [-387, -10] }], [Date.UTC(2021, 7, 20), { b: [1626, 578], c: [-339, 890], d: [-563, -391], e: [-287, 272] }]]) { // Zurlo 2022
    const w = at('hr-8799', ms), out = [];
    for (const [p, [E, N]] of Object.entries(seen)) { const s = sky(from(w, 'sun', `hr-8799-${p}`).x, 26.8734, 62.1852), off = Math.hypot(s.east * 24.525662 - E, s.north * 24.525662 - N); assert.ok(off < 10, `${p} is off by ${off} milliarcseconds`); out.push(`${p} ${off.toFixed(0)}`); }
    note(t, `${new Date(ms).toISOString().slice(0, 10)}, off by milliarcseconds: ${out.join(', ')}`);
  }
  for (const [p, v] of Object.entries({ b: 1.9, c: 0, d: -2.7, e: -2.1 })) { const x = from(at('hr-8799', year(2020.5)), 'sun', `hr-8799-${p}`).v; near(-kms(x[0] * Math.sin(26.8734 * RAD) + x[2] * Math.cos(26.8734 * RAD)), v, 0.4, `${p}, km/s away from us`); } // Wang 2021
});

test('Kepler-16: the eclipses are on time, and the planet stops crossing the big star in 2018 until about 2042', (t) => {
  for (const [day, by] of [[2454973.43, 0.1], [2454973.43 + 230.3, 0.15], [2454973.43 + 230.3 + 221.5, 0.15]]) { // the planet's own crossings: Kepler eclipsing binary catalogue, Doyle 2011
    const g = from(at('kepler-16', jd(day)), 'sun', 'kepler-16b'); assert.ok(g.x[0] > 0); const late = (-g.x[1] / g.v[1]) * YEAR; near(late, 0, by, `the planet crosses on ${day}, days`);
  }
  const w = at('kepler-16', year(2017)), i = 90.34 * RAD, out = [], dark = []; let last, before;
  for (let y = 2017; y < 2046; y += 0.2 / YEAR) {
    const side = (id) => { const { x } = from(w, 'sun', id); return { y: x[1], front: x[0] * Math.sin(i) + x[2] * Math.cos(i) > 0, h: Math.abs(x[2] * Math.sin(i) - x[0] * Math.cos(i)) / SUN_R }; };
    const p = side('kepler-16b'), b = side('kepler-16-b-star');
    if (last && p.front && p.y * last.y < 0) out.push([y, p.h < 0.6489 + 0.7538 * 0.1028]);
    if (before && b.front && b.y * before.y < 0) dark.push(2451545 + (y - 2000) * YEAR - (0.2 * b.y) / (b.y - before.y));
    last = p; before = b; w.advance(0.2 / YEAR);
  }
  const P = (dark.at(-1) - dark[0]) / (dark.length - 1), n = (dark[0] - 2455089) / 41.077588;
  near(P, 41.077588, 0.0005, 'days between eclipses'); near((n - Math.round(n)) * 41, 0, 0.6, 'eclipses against the one of BJD 2,455,089, days');
  const end = out.find((q) => !q[1])[0], back = out.find((q) => q[0] > end && q[1])[0];
  near(end, 2018.4, 0.7, 'crossings end'); near(back, 2042.3, 1.5, 'crossings return'); note(t, `an eclipse every ${P.toFixed(5)} days; the planet stops crossing by ${end.toFixed(1)} and starts again in ${back.toFixed(1)}`);
});

test('years, sizes and forces of the other places', (t) => {
  const P = (id, a, b, step, end) => { const w = at(id, NOW); const { over } = closest(w, a, b, step, end); return (over + closest(w, a, b, step, end).t) * YEAR; };
  near(P('sirius', 'sun', 'sirius-b', 0.1, 60) / YEAR, 50.1284, 0.02, 'Sirius, years');
  near(P('cygnus-x1', 'cygnus-x1', 'hd-226868', 0.1 / YEAR, 12 / YEAR), 5.599829, 0.003, 'Cygnus X-1, days');
  near(P('gaia-bh21', 'gaia-bh21', 'bh21-star', 1 / YEAR, 1), 172.779, 0.05, 'Gaia BH21, days');
  const cyg = at('cygnus-x1', NOW), q = 40.6 / 21.2, roche = (0.49 * q ** (2 / 3)) / (0.6 * q ** (2 / 3) + Math.log(1 + Math.cbrt(q))), full = cyg.body('hd-226868').r / (roche * from(cyg, 'cygnus-x1', 'hd-226868').r); // Eggleton 1983
  assert.ok(full > 0.85 && full < 1.02, `the star of Cygnus X-1 fills ${full} of its room`); note(t, `the blue star fills ${(100 * full).toFixed(0)}% of the width it can have before the hole pulls its surface off`);
  const c = at('55-cancri', NOW), e = from(c, 'sun', '55-cancri-e'), wide = (2 * Math.asin(c.body('sun').r / e.r)) / RAD; near(wide / 0.533, 65, 2, '55 Cancri A in the sky of e, Suns wide');
  const s = at('betelgeuse', year(2024.79)), k = sky(from(s, 'sun', 'siwarha').x, 98, 0), apart = Math.hypot(k.east, k.north) / 168.1; near(apart * 1000, 48, 5, 'Siwarha in October 2024, milliarcseconds'); // seen at 47 and 52
  for (const [p, days, by] of [['e', 0.736546, 1e-3], ['b', 14.651552, 0.02], ['f', 260.58, 1], ['d', 4799, 15]]) { // from one crossing of the line to Earth to the next
    const w = at('55-cancri', NOW), when = []; let o = from(w, 'sun', `55-cancri-${p}`), t1 = 0;
    while (when.length < 2) { const dt = days / 60 / YEAR; w.advance(dt); t1 += dt; const n = from(w, 'sun', `55-cancri-${p}`); if (n.x[0] > 0 && o.x[1] < 0 && n.x[1] >= 0) when.push(t1 - (dt * n.x[1]) / (n.x[1] - o.x[1])); o = n; }
    near((when[1] - when[0]) * YEAR, days, by, `55 Cancri ${p}, days`);
  }
  const psr = at('psr-b1257', NOW); note(t, `the pulsar's planets: ${['a', 'b', 'c'].map((x) => from(psr, 'b1257', `b1257-${x}`).r.toFixed(2)).join(', ')} AU, ${(psr.body('b1257-a').m / EARTH_M / 0.0123).toFixed(1)} Moons the lightest`);
});

test('the double pulsar turns by 17 degrees a year and has 85 million years left', (t) => {
  const w = at('double-pulsar', NOW), P = 0.1022515592973 / YEAR, one = closest(w, 'pulsar-a', 'pulsar-b', P / 50, 2 * P); w.advance(P * 400.5); const two = closest(w, 'pulsar-a', 'pulsar-b', P / 50, 2 * P);
  const rate = Math.atan2(one.x[0] * two.x[1] - one.x[1] * two.x[0], dot(one.x, two.x)) / RAD / (P * 401); // 401 turns later
  near(rate, 16.8993, 0.01, 'degrees a year'); // Kramer 2021
  const [m1, m2] = [w.body('pulsar-a').m, w.body('pulsar-b').m], a = ((m1 + m2) * P * P * GM / (4 * Math.PI ** 2)) ** (1 / 3), e = 0.087777;
  const left = ((5 / 256) * C ** 5 * a ** 4) / (GM ** 3 * m1 * m2 * (m1 + m2)) * (1 - e * e) ** 3.5 * (1 + 0.31 * e * e); // Peters 1964, small e
  near(left / 1e6, 85, 3, 'million years'); note(t, `${rate.toFixed(2)} degrees a year; ${(a * AU_KM).toFixed(0)} km apart; ${(left / 1e6).toFixed(0)} million years to go; ${((P * YEAR_S) / 3600).toFixed(2)} hours a turn`);
});

test('the stars on the ribbon are close to what was measured', (t) => {
  for (const p of PLACES) {
    if (!p.star || p.id === 'solar') continue;
    const b = p.bodies(NOW).find((q) => q.id === 'sun'), s = makeTrack(p.star.birthMass).at(p.star.age), pc = (a, c) => `${a / c > 1 ? '+' : ''}${(100 * (a / c - 1)).toFixed(0)}%`;
    near(s.mass / b.m, 1, 0.01, `${p.id} mass`); near(s.R / (b.r / SUN_R), 1, 0.08, `${p.id} size`); near(s.T / b.T, 1, 0.09, `${p.id} heat`); near(s.L / b.L, 1, 0.27, `${p.id} light`);
    note(t, `${b.name}: life story against measurement: size ${pc(s.R, b.r / SUN_R)}, heat ${pc(s.T, b.T)}, light ${pc(s.L, b.L)}`);
  }
});

test('every place runs for 50 turns of its longest short orbit, or 20 years: nothing is lost and nothing touches', (t) => {
  const YEARS = { 'alpha-centauri': 50 * 79.8, sirius: 50 * 50.13, 'trappist-1': 20, 'hr-8799': 50 * 45, 'kepler-16': 32, betelgeuse: 50 * 5.78, 'gaia-bh21': 50 * 0.473, 'double-pulsar': 0.2, 'sgr-a': 50 * 16.05 };
  for (const p of PLACES) {
    const w = new World(p.bodies(NOW)), n = w.bodies.length, E = w.energy(), years = YEARS[p.id] ?? 20, t0 = performance.now(), main = w.bodies.reduce((a, b) => (b.m > a.m ? b : a)).id;
    const far0 = Math.max(...w.bodies.map((b) => from(w, main, b.id).r)); let left = years;
    while (left > 1e-12) { w.advance(Math.min(left, years / 20)); left -= years / 20; assert.equal(w.events.length, 0, `${p.id}: ${JSON.stringify(w.events[0])}`); }
    assert.equal(w.bodies.length, n, p.id); assert.ok(Math.max(...w.bodies.map((b) => from(w, main, b.id).r)) < 3 * far0, `${p.id}: somebody left`);
    const drift = Math.abs((w.energy() - E) / E); assert.ok(drift < 2e-5, `${p.id}: energy ${drift}`);
    note(t, `${p.id}: ${years.toPrecision(3)} years in ${((performance.now() - t0) / 1000).toFixed(1)} s, energy changed by ${drift.toExponential(0)}`);
  }
});
