// Gravity, meetings, experiments and facts, with the numbers printed. Run: node --test tests/world.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import * as A from 'astronomy-engine';
import { World, solarSystem, lifeOrbits, setStarMass, rocheDistance, drift, binding, JOULES } from '../src/physics/world.ts';
import { EXPERIMENTS, holeMass } from '../src/physics/experiments.ts';
import { factsFor, far, orbitOf, plain, span, tell, tidesOnEarth } from '../src/physics/facts.ts';
import { GM, C, AU_KM, SUN_R, YEAR_S, EARTH_M, kms, rs } from '../src/types.ts';

const DAY = 1 / 365.25, NOW = Date.UTC(2026, 11, 24), YEAR_MS = 365.25 * 864e5;
const dist = (a, b) => Math.hypot(a.pos[0] - b.pos[0], a.pos[1] - b.pos[1], a.pos[2] - b.pos[2]);
const speed = (a, b) => kms(Math.hypot(a.vel[0] - b.vel[0], a.vel[1] - b.vel[1], a.vel[2] - b.vel[2]));
const near = (x, y, tol, what) => assert.ok(Math.abs(x - y) <= tol, `${what}: ${x}, wanted ${y} within ${tol}`);
const note = (t, ...a) => t.diagnostic(a.join(' '));
const sunState = { age: 4.57e9, phase: 'main', mass: 1, R: 1, L: 1, T: 5772, core: 0, wind: 0 };
/** Sun, Earth and Moon-free planets on circles: a clean place for textbook numbers. */
const simple = (extra = []) => {
  const v = Math.sqrt(GM * (1 + EARTH_M));
  return new World([
    { id: 'sun', name: 'The Sun', kind: 'star', m: 1, r: SUN_R, pos: [0, 0, 0], vel: [0, 0, 0], color: '#ffffff', T: 5772, L: 1 },
    { id: 'earth', name: 'Earth', kind: 'planet', m: EARTH_M, r: 6371.0084 / AU_KM, pos: [1, 0, 0], vel: [0, v, 0], look: 'earth', color: '#6f9fd8' }, ...extra]);
};
const until = (w, years, step, stop) => { for (let t = 0; t < years && !stop(w); t += step) w.advance(step); };

// JPL Horizons, DE441, 2036-12-23 12:00 TDB (JD 2465051): AU from the Sun, ecliptic J2000; Mars and outwards with their moons.
const JPL = {
  mercury: [0.01935141703, 0.30665784208, 0.02329090776],
  venus: [-0.54403274629, -0.47590407807, 0.02483454083],
  earth: [-0.02973908967, 0.98319148138, -0.00008177503],
  mars: [-1.14827113292, -1.06809028905, 0.00574357719],
  jupiter: [0.7456878114, 5.04061413328, -0.03763254743],
  saturn: [-7.72580736078, 5.02824916064, 0.2202669584],
  uranus: [-5.44694462012, 17.95820572896, 0.13714014606],
  neptune: [26.94603645989, 12.76058902999, -0.88364673645],
  pluto: [29.0161952968, -24.20773684823, -5.80210827726],
  moon: [0.0024793764, -0.00108011124, -0.00011772005], // from Earth
};

test('positions after 10 years, against astronomy-engine', (t) => {
  const w = new World(solarSystem(NOW));
  for (let k = 0; k < 120; k++) w.advance(10 / 120);
  const ms = NOW + 10 * YEAR_MS, at = A.MakeTime(new Date(ms));
  const helio = (id) => { const b = w.body(id), s = w.body('sun'); return b.pos.map((x, i) => x - s.pos[i]); };
  const tilt = (23.4392911 * Math.PI) / 180, ecl = (v) => [v.x, v.y * Math.cos(tilt) + v.z * Math.sin(tilt), v.z * Math.cos(tilt) - v.y * Math.sin(tilt)];
  for (const id of ['Mercury', 'Venus', 'Earth', 'Mars', 'Jupiter', 'Saturn', 'Uranus', 'Neptune']) {
    let mine = helio(id.toLowerCase());
    if (id === 'Jupiter' || id === 'Saturn') { // compare the centre of mass with the moons
      const l = w.bodies.filter((b) => b.id === id.toLowerCase() || b.parent === id.toLowerCase()), M = l.reduce((s, b) => s + b.m, 0), s = w.body('sun');
      mine = [0, 1, 2].map((c) => l.reduce((q, b) => q + (b.pos[c] - s.pos[c]) * b.m, 0) / M);
    }
    const ref = ecl(A.HelioVector(id, at)), e = Math.hypot(...mine.map((x, c) => x - ref[c])), r = Math.hypot(...ref);
    note(t, `${id}: ${(e * AU_KM).toFixed(0)} km, ${((e / r) * 206265).toFixed(1)} arcsec from astronomy-engine`);
    assert.ok((e / r) * 206265 < 60, id); // astronomy-engine itself promises one arcminute
  }
  const m = w.body('moon').pos.map((x, c) => x - w.body('earth').pos[c]), g = ecl(A.GeoMoon(at)), e = Math.hypot(...m.map((x, c) => x - g[c]));
  note(t, `Moon: ${(e * AU_KM).toFixed(0)} km, ${((e / Math.hypot(...g)) * 3437.7).toFixed(1)} arcmin from astronomy-engine`);
  assert.ok(e * AU_KM < 1000);
});

test('positions after 10 years, against JPL DE441', (t) => {
  const w = new World(solarSystem(NOW - 69184)); // 0h TDB
  for (let k = 0; k < 120; k++) w.advance(10 / 120);
  const out = [];
  for (const [id, ref] of Object.entries(JPL)) {
    const l = w.bodies.filter((b) => b.id === id || (b.parent === id && id !== 'earth')), M = l.reduce((s, b) => s + b.m, 0), from = w.body(id === 'moon' ? 'earth' : 'sun');
    const e = Math.hypot(...ref.map((x, c) => l.reduce((q, b) => q + (b.pos[c] - from.pos[c]) * b.m, 0) / M - x)) * AU_KM;
    out.push(`${id} ${e.toFixed(0)} km`);
    assert.ok(e < 5000, `${id} ${e}`);
  }
  note(t, out.join(', '));
});

test('energy and momentum over 1000 years of the planets', (t) => {
  const w = new World(solarSystem(NOW).filter((b) => !b.parent));
  const p = Math.sqrt(w.bodies.reduce((s, b) => s + (b.m * Math.hypot(...b.vel)) ** 2, 0)), p0 = w.momentum(), e0 = w.energy();
  const c = performance.now();
  for (let k = 0; k < 1000; k++) w.advance(1);
  const dE = Math.abs(w.energy() / e0 - 1), dP = Math.hypot(...w.momentum().map((x, i) => x - p0[i])) / p;
  note(t, `energy drift ${dE.toExponential(1)}, momentum drift ${dP.toExponential(1)}, ${((performance.now() - c) / 1000).toFixed(1)} s`);
  assert.ok(dE < 1e-6 && dP < 1e-11);
});

test('Earth stopped in its orbit reaches the Sun in 64 to 65 days', (t) => {
  const w = simple();
  w.body('earth').vel = [0, 0, 0];
  until(w, 0.3, DAY / 4, (q) => q.events.length);
  const e = w.events[0];
  note(t, `${(e.t / DAY).toFixed(2)} days: ${tell(e, w)}`);
  assert.equal(e.kind, 'swallowed');
  assert.ok(e.t / DAY > 64 && e.t / DAY < 65);
  near(e.speed, 613, 2, 'speed, km/s');
});

test('the Moon stopped at its average distance reaches Earth in about 4.8 days', (t) => {
  const w = new World(solarSystem(NOW)), e = w.body('earth'), m = w.body('moon');
  const d = dist(e, m), k = 384400 / AU_KM / d;
  m.pos = e.pos.map((x, i) => x + (m.pos[i] - x) * k);
  m.vel = [...e.vel];
  until(w, 0.03, DAY / 24, (q) => q.events.length);
  const x = w.events[0];
  note(t, `${(x.t / DAY).toFixed(2)} days: ${tell(x, w)} ${x.joules.toExponential(2)} J`);
  assert.equal(x.kind, 'collided');
  near(x.t / DAY, 4.8, 0.15, 'days');
  near(x.speed, 9.9, 0.2, 'km/s');
  assert.ok(w.body('earth') && w.debris.n > 200);
});

test('the Sun 25 times heavier: Earth dives to 1/49 AU, or into the larger star after 13 days', (t) => {
  const w = simple();
  setStarMass(w, 25, { ...sunState, mass: 25, R: 0.01 }); // tiny on purpose, to see the whole dive
  let low = 9, at = 0;
  for (let k = 0; k < 30000; k++) { w.advance(DAY / 1000); const d = dist(w.body('earth'), w.body('sun')); if (d < low) { low = d; at = w.t; } }
  note(t, `closest ${low.toFixed(5)} AU = 1/${(1 / low).toFixed(2)} after ${(at / DAY).toFixed(2)} days`);
  near(1 / low, 49, 0.3, 'closest approach');
  const s = simple();
  setStarMass(s, 25, { ...sunState, mass: 25, R: 6.5, L: 8e4, T: 38000 });
  until(s, 0.2, DAY / 4, (q) => q.events.length);
  note(t, `${(s.events[0].t / DAY).toFixed(2)} days: ${tell(s.events[0], s)}`);
  assert.equal(s.events[0].kind, 'swallowed');
  near(s.events[0].t / DAY, 13.2, 0.5, 'days');
});

test('the Sun removed: Earth turns for 499 s more, then goes straight at 29.8 km/s', (t) => {
  const w = simple(), S = 1 / YEAR_S;
  w.remove('sun');
  const e = w.body('earth'), wait = w.newsArrivesIn('earth'), v0 = [...e.vel];
  w.advance(wait * S * 0.999);
  const v1 = [...e.vel];
  w.advance(2 * S);
  const v2 = [...e.vel];
  w.advance(1);
  const v3 = e.vel, d = (a, b) => kms(Math.hypot(...a.map((x, i) => x - b[i]))) * 1000;
  note(t, `news after ${wait.toFixed(1)} s; turned by ${d(v0, v1).toFixed(3)} m/s until then, ${d(v2, v3).toExponential(1)} m/s in the year after; speed ${kms(Math.hypot(...v3)).toFixed(2)} km/s`);
  near(wait, 499, 0.1, 'seconds');
  near(d(v0, v1), 0.00593 * 498.5, 0.01, 'm/s of turning');
  assert.ok(d(v2, v3) < 1e-6);
  near(kms(Math.hypot(...v3)), 29.785, 0.01, 'km/s');
});

test('a supernova that takes more than half of the mass frees the planets; less than half does not', (t) => {
  for (const [left, free] of [[0.45, true], [0.6, false]]) {
    const w = simple();
    setStarMass(w, left, { ...sunState, mass: left });
    const o = orbitOf(w, 'earth');
    w.advance(60);
    note(t, `${left} of the mass left: ${o.bound ? `new orbit ${o.a.toFixed(2)} AU, e ${o.e.toFixed(2)}` : 'free'}; after 60 years ${dist(w.body('earth'), w.body('sun')).toFixed(0)} AU; ${w.events.map((e) => tell(e, w))}`);
    assert.equal(!o.bound, free);
    assert.equal(w.events.some((e) => e.kind === 'escaped'), free);
  }
});

/** A made-up star: 10 Suns, loses 2 slowly, swells to `giant` solar radii, then explodes and leaves 1.4 (or `rest`). */
const fake = (giant, rest = 1.4) => {
  const at = (age) => age >= 1e7 ? { ...sunState, age, phase: 'neutron', mass: rest, R: 1.7e-5, L: 1, T: 1e6, core: rest }
    : age < 9e6 ? { ...sunState, age, mass: 10, R: 5, L: 5000, T: 25000 } : { ...sunState, age, phase: 'naked', mass: 10 - 2 * ((age - 9e6) / 1e6), R: 5 + (giant - 5) * ((age - 9e6) / 1e6), T: 3500, core: 3 };
  return { birth: 10, at, stages: [{ phase: 'main', from: 0, to: 9e6, label: '' }, { phase: 'naked', from: 9e6, to: 1e7, label: '' }, { phase: 'neutron', from: 1e7, to: Infinity, label: '' }],
    death: { age: 1e7, how: 'supernova', leaves: 'neutron', remnant: rest, ejected: 8 - rest, speed: 4000, before: at(1e7 - 1), sure: true } };
};
test('Life: orbits widen, planets are swallowed and thrown out, as a pure function of age', (t) => {
  const s = solarSystem(NOW), L = lifeOrbits(s, fake(430), 1e6), of = (age) => Object.fromEntries(L.at(age).map((o) => [o.id, o]));
  const a0 = of(1e6), a1 = of(9.5e6), a2 = of(1.0001e7);
  near(a1.jupiter.a / a0.jupiter.a, 10 / 9, 1e-9, 'a x M stays the same');
  note(t, `mercury swallowed at ${span(a2.mercury.swallowedAt)}, earth ${span(a2.earth.swallowedAt)}, jupiter free ${span(a2.jupiter.freedAt - 1e7)} after the explosion`);
  assert.ok(a2.mercury.swallowedAt < a2.earth.swallowedAt && a2.moon.swallowedAt === a2.earth.swallowedAt && !a2.jupiter.swallowedAt);
  near((a2.jupiter.freedAt - 1e7) * 365.25, (5.2 * 1.2 * AU_KM) / 4000 / 86400, 0.5, 'days until the gas has passed Jupiter');
  assert.ok(a2.neptune.freedAt && a2.neptune.a > 30);
  assert.deepEqual(L.at(9.5e6), L.at(9.5e6));
  assert.deepEqual(L.bodiesAt(9.5e6, 3.3), L.bodiesAt(9.5e6, 3.3));
  const keep = lifeOrbits(s, fake(300, 5), 1e6).at(1.0001e7).find((o) => o.id === 'neptune');
  note(t, `5 of 8 Suns left: Neptune stays, at ${keep.a.toFixed(0)} AU`);
  assert.ok(!keep.freedAt && keep.a > 30 * 1.25 && keep.a < 200);
  const same = L.bodiesAt(1e6, 0), worst = Math.max(...same.map((b, i) => Math.hypot(...b.pos.map((x, c) => x - same[0].pos[c] - s[i].pos[c] + s[0].pos[c]))));
  assert.ok(worst < 1e-14);
  const w = new World(L.bodiesAt(9.5e6, 7));
  near(orbitOf(w, 'jupiter').a, a1.jupiter.a, 0.03, 'a live world started from it has that orbit');
});

test('Roche distance: inside it a moon breaks up, outside it stays whole', (t) => {
  const lim = rocheDistance({ m: 3.6943e-8, r: 1737.4 / AU_KM, kind: 'moon' }, { m: EARTH_M });
  note(t, `Moon near Earth: ${(lim * AU_KM).toFixed(0)} km`);
  near(lim * AU_KM, 18366, 40, 'km');
  for (const [k, breaks] of [[0.9, true], [1.03, false]]) {
    const w = new World(solarSystem(NOW)), x = EXPERIMENTS.find((q) => q.id === 'moon-ring');
    x.apply(w, { distance: lim * k * AU_KM }, {});
    w.advance(5 * DAY);
    note(t, `at ${k} of it: ${w.events.map((e) => `${span(e.t)}: ${tell(e, w)}`).join(' ') || 'whole after 5 days'}`);
    assert.equal(w.events.some((e) => e.kind === 'shredded' && e.id === 'moon'), breaks);
    assert.ok(w.body('earth'));
    if (breaks) { // the cloud settles into a flat ring
      w.advance(60 * DAY);
      const e = w.body('earth'), n = w.debris.n, r = [];
      let flat = 0;
      for (let i = 0; i < n; i++) { const p = [0, 1, 2].map((c) => (w.debris.pos[3 * i + c] - e.pos[c]) / e.r); r.push(Math.hypot(...p)); flat += Math.abs(p[2]); }
      r.sort((a, b) => a - b);
      note(t, `after two months ${n} pieces, middle 80% between ${r[n * 0.1 | 0].toFixed(2)} and ${r[n * 0.9 | 0].toFixed(2)} Earth radii`);
      assert.ok(n > 2000 && r[n * 0.9 | 0] < 4);
    }
  }
});

test('a hole of 4.3 million Suns arrives', (t) => {
  const w = new World(solarSystem(NOW));
  EXPERIMENTS.find((q) => q.id === 'hole').apply(w, { radius: 1.27e10, distance: 5, motion: 'still' }, {});
  const E = w.body('earth').m;
  until(w, 0.02, 0.0001, (q) => q.bodies.length < 3);
  for (const e of w.events) note(t, `${span(e.t)}: ${tell(e, w)}`);
  assert.ok(w.events.find((e) => e.id === 'earth').kind === 'shredded' && w.events.find((e) => e.id === 'sun').kind === 'shredded');
  assert.ok(w.events.every((e) => e.speed < 299792.458));
  assert.ok(E > 0 && w.body('hole').feeding > 0);
});

test('a hole of 6.5 billion Suns takes the planets whole', (t) => {
  const w = new World(solarSystem(NOW));
  EXPERIMENTS.find((q) => q.id === 'hole').apply(w, { radius: 1.92e13, distance: 1, motion: 'still' }, {});
  until(w, 2, 0.002, (q) => q.bodies.length < 2);
  const e = w.events.find((q) => q.id === 'earth');
  note(t, `${span(e.t)}: ${tell(e, w)}`);
  assert.ok(e.kind === 'swallowed');
  near(e.speed / 299792.458, 0.942, 0.02, 'part of the speed of light, at 1.1 horizon radii after a fall from rest at 6');
});

test('last stable orbit round a hole is 3 horizon radii', (t) => {
  const M = 1e6, r0 = rs(M), out = [];
  for (const k of [2.9, 3.1]) {
    const r = k * r0, v = Math.sqrt((GM * M * r) / (r - r0) ** 2) * (1 - 1e-5);
    const w = new World([{ id: 'hole', name: 'The black hole', kind: 'hole', m: M, r: r0, pos: [0, 0, 0], vel: [0, 0, 0], color: '#000000' },
      { id: 'probe', name: 'A probe', kind: 'planet', m: 1e-20, r: 1e-12, pos: [r, 0, 0], vel: [0, v / (1 + (v / C) ** 16) ** (1 / 16), 0], color: '#ffffff' }]);
    w.advance((200 * 2 * Math.PI * r) / v);
    out.push(`${k}: ${w.events.length ? 'falls in' : 'still circling after 200 turns'}`);
    assert.equal(w.events.length > 0, k < 3);
  }
  note(t, out.join('; '));
});

test('a 1 cm hole weighs 1.13 Earths and tears Earth apart; a light body does not break a heavy one', (t) => {
  near(holeMass(0.01) / EARTH_M, 1.127, 0.002, 'Earths');
  const w = new World(solarSystem(NOW));
  EXPERIMENTS.find((q) => q.id === 'hole-earth').apply(w, {}, {});
  until(w, 0.02, DAY / 48, (q) => q.events.length);
  note(t, `${span(w.events[0].t)}: ${tell(w.events[0], w)}`);
  assert.ok(w.events[0].kind === 'shredded' && w.events[0].id === 'earth');
  const e = simple(), p = e.body('earth'), J = binding(p) * JOULES;
  near(J / 2.24e32, 1, 0.02, 'energy that holds Earth together, J');
  e.add({ id: 'rock', name: 'A rock', kind: 'moon', m: 1e-9 * EARTH_M, r: 6 / AU_KM, pos: [1.0005, 0, 0], vel: [-5, p.vel[1], 0], color: '#999999' });
  e.advance(0.01);
  note(t, tell(e.events[0], e));
  assert.ok(e.events[0].id === 'rock' && e.events[0].kind === 'collided' && e.body('earth'));
});

test('Kepler solver: 200,000 random orbits come back when time is turned round', (t) => {
  let worst = 0, seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let k = 0; k < 2e5; k++) {
    const s = new Float64Array(6).map((_, i) => (rnd() - 0.5) * (i < 3 ? 2 : 14)), q = s.slice(), dt = 10 ** (rnd() * 4 - 3);
    drift(q, 0, GM, dt); drift(q, 0, GM, -dt);
    const e = Math.hypot(q[0] - s[0], q[1] - s[1], q[2] - s[2]) / Math.hypot(s[0], s[1], s[2]);
    assert.ok(Number.isFinite(e), `not finite: ${s} ${dt}`);
    worst = Math.max(worst, e);
  }
  note(t, `worst return error ${worst.toExponential(1)}`);
  assert.ok(worst < 1e-6);
});

test('every experiment runs, tells its story in words and gives facts', () => {
  const s = solarSystem(NOW);
  assert.equal(new Set(EXPERIMENTS.map((x) => x.id)).size, EXPERIMENTS.length);
  for (const x of EXPERIMENTS) {
    const w = new World(structuredClone(s));
    x.apply(w, {}, { age: 4.57e9 });
    for (let k = 0; k < 300; k++) w.advance(x.rate / 60, 30);
    for (const b of w.bodies) {
      assert.ok([...b.pos, ...b.vel, b.m, b.r].every(Number.isFinite), `${x.id} ${b.id}`);
      for (const f of factsFor(w, b.id, sunState)) assert.ok(f.label && f.value && !/NaN|undefined|Infinity/.test(f.value + (f.note ?? '')), `${x.id} ${b.id} ${f.label}: ${f.value} ${f.note}`);
    }
    for (const e of w.events) assert.ok(/^[A-Z].*\.$/.test(tell(e, w)) && !/NaN|undefined/.test(tell(e, w)));
  }
});

test('times in words, and today is today', (t) => {
  assert.deepEqual([3e-13, 1 / YEAR_S, 499 / YEAR_S, 3 / 8766, 64 * DAY, 7.6e9, 1e30].map(span),
    ['9.5 microseconds', '1 second', '8 minutes', '3 hours', '64 days', '7.6 billion years', '1.0 × 10³⁰ years']);
  const w = new World(solarSystem(NOW)), year = orbitOf(w, 'earth').years / DAY;
  note(t, `year ${year.toFixed(2)} days, tides ${tidesOnEarth(w).toFixed(2)}`);
  near(year, 365.25, 0.5, 'days');
});

// ---- each of these was wrong or missing once
const facts = (w, id) => Object.fromEntries(factsFor(w, id, sunState).map((f) => [f.label, f]));
const TEXT = (f) => `${f.label}: ${f.value} (${f.note ?? ''})`;

test('the untouched system shows the temperatures measured today, and no sunlight that is "not today"', (t) => {
  const w = new World(solarSystem(NOW)), C0 = { mercury: 167, venus: 464, earth: 15, mars: -63, jupiter: -108, saturn: -139, uranus: -197, neptune: -201, pluto: -229 };
  for (const [id, want] of Object.entries(C0)) {
    const T = Number(facts(w, id)['Average temperature'].value.replace('−', '-').replace(' °C', ''));
    note(t, `${id}: ${T} °C, measured about ${want}; sunlight ${facts(w, id).Sunlight.value}`);
    near(T, want, 3, id);
    assert.ok(!/(of|times) today/.test(facts(w, id).Sunlight.value));
  }
  assert.match(facts(w, 'mercury').Sunlight.value, /^69% of its average today$/); // it is far from the Sun on this day
});

test('the Sun taken away: Earth is lit until the news arrives, then dark', () => {
  const w = new World(solarSystem(NOW));
  w.remove('sun');
  w.advance(60 / YEAR_S);
  assert.equal(facts(w, 'earth').Sunlight.value, 'as before');
  assert.ok(!facts(w, 'earth')['Average temperature']);
  w.advance(600 / YEAR_S);
  assert.equal(facts(w, 'earth').Sunlight.value, 'none');
});

test('a moon that hits a gas giant does not turn it into molten rock', () => {
  const w = new World(solarSystem(NOW));
  w.body('io').vel = [...w.body('jupiter').vel];
  until(w, 0.01, DAY / 24, (q) => q.events.length);
  assert.ok(w.events[0].id === 'io' && w.events[0].by === 'jupiter');
  assert.ok(!w.body('jupiter').molten && facts(w, 'jupiter')['Average temperature'].value !== 'Molten rock');
});

test('words: rounding carries over, one is one, holes of 3 Suns are known', () => {
  assert.deepEqual([999.96e6, 9.99e15, 999999, 9.999, 0].map((x) => plain(x)), ['1 billion', '1.0 × 10¹⁶', '1 million', '10', '0']);
  assert.equal(far(63241.077), '1 light year');
  const w = new World([{ id: 'hole', name: 'The black hole', kind: 'hole', m: 3.6, r: 1e-7, pos: [0, 0, 0], vel: [0, 0, 0], color: '#000000' }]);
  assert.ok(!facts(w, 'hole').Mass.note);
});

test('with 55% of the Sun gone most planets are free, but not all: the text must not promise it', (t) => {
  const w = new World(solarSystem(NOW)), x = EXPERIMENTS.find((q) => q.id === 'half-sun');
  x.apply(w, {}, {});
  const stay = w.bodies.filter((b) => b.kind === 'planet' && orbitOf(w, b.id).bound).map((b) => b.id);
  note(t, `still bound: ${stay}`);
  assert.deepEqual(stay, ['mercury']);
  assert.match(x.line, /most planets/);
});

test('nonsense: every experiment on top of all the others, gravity 0 and 100, masses from 0 to a trillion times', (t) => {
  let slow = 0;
  const S = solarSystem(NOW), fine = (name, w, rate, frames) => {
    for (let k = 0; k < frames; k++) { w.advance(rate / 60, 8); slow = Math.max(slow, w.cost.ms); }
    for (const b of w.bodies) {
      assert.ok([...b.pos, ...b.vel, b.m, b.r].every(Number.isFinite), `${name}: ${b.id}`);
      for (const f of factsFor(w, b.id, sunState)) assert.ok(!/NaN|undefined|Infinity/.test(TEXT(f)), `${name}: ${TEXT(f)}`);
    }
    for (const e of w.events) assert.ok(!/NaN|undefined|Infinity/.test(tell(e, w)), `${name}: ${tell(e, w)}`);
    for (let i = 0; i < 3 * w.debris.n; i++) assert.ok(Number.isFinite(w.debris.pos[i] + w.debris.vel[i]), `${name}: loose rock`);
  };
  for (const list of [EXPERIMENTS, [...EXPERIMENTS].reverse()]) {
    const w = new World(structuredClone(S));
    for (const x of list) { x.apply(w, {}, {}); fine(`pile up to ${x.id}`, w, x.rate, 200); }
  }
  for (const g of [0, 100]) for (const x of EXPERIMENTS) {
    const w = new World(structuredClone(S));
    w.gravity = g; x.apply(w, {}, {}); w.gravity = g;
    fine(`gravity ${g}, ${x.id}`, w, x.rate, 40);
  }
  for (const id of ['sun', 'earth', 'moon']) for (const k of [0, 1e-30, 1e3, 1e12]) {
    const w = new World(structuredClone(S));
    w.body(id).m *= k;
    fine(`${id} x ${k}`, w, 0.1, 60);
  }
  const w = new World(structuredClone(S)); // Earth gone, its Moon stays
  w.remove('earth');
  fine('no Earth', w, 0.1, 200);
  assert.ok(w.body('moon'));
  note(t, `slowest frame ${slow.toFixed(0)} ms with a budget of 8`);
  assert.ok(slow < 100);
});

test('cost of a frame', (t) => {
  const mid = (a) => a.sort((x, y) => x - y)[a.length >> 1], p95 = (a) => a[Math.floor(a.length * 0.95)];
  const run = (name, w, rate, n = 600) => {
    const ms = []; let done = 0;
    for (let k = 0; k < n; k++) { const c = performance.now(); done += w.advance(rate / 60, 8); ms.push(performance.now() - c); }
    const m = mid(ms);
    note(t, `${name}: middle ${m.toFixed(2)} ms, 95% under ${p95(ms).toFixed(2)} ms, ${w.debris.n} pieces, ${((100 * done) / ((rate / 60) * n)).toFixed(0)}% of the speed asked for`);
    return m;
  };
  assert.ok(run('normal system, 5 years a second', new World(solarSystem(NOW)), 5) < 4);
  run('normal system, 100 years a second', new World(solarSystem(NOW)), 100, 200);
  const fill = (id, p, rate) => {
    const w = new World(solarSystem(NOW)), x = EXPERIMENTS.find((q) => q.id === id);
    x.apply(w, p, {});
    until(w, 1, rate / 60, (q) => q.debris.n > 0);
    const d = w.debris; // copy pieces, a little moved, until it is full
    for (let i = 0; d.n && d.n < 6000; i++, d.n++) { const o = 3 * d.n; for (let c = 0; c < 3; c++) { d.pos[o + c] = d.pos[3 * i + c] + 1e-9 * c; d.vel[o + c] = d.vel[3 * i + c]; } d.color.copyWithin(o, 3 * i, 3 * i + 3); }
    return w;
  };
  run('Moon to ring, 6000 pieces', fill('moon-ring', {}, 4 / 8766), 4 / 8766);
  run('1 cm hole at Earth, 6000 pieces', fill('hole-earth', {}, 3 / 8766), 3 / 8766);
  run('Sagittarius A* in orbit, 6000 pieces', fill('hole', { radius: 1.27e10, distance: 1.5, motion: 'in orbit' }, 2e-4), 2e-4);
  run('Jupiter a star, 6000 pieces', fill('jupiter-star', {}, 0.2), 0.2);
});
