// Flight close to the speed of light, held against exact relativity, published numbers and a second way to work each thing out. Sources: docs/credits-fast.md
import test from 'node:test';
import assert from 'node:assert/strict';
import { angleAtRest, angleSeen, clockRate, EDGE, factsAt, FAST_GLSL, gapOf, gasDose, glowPatch, light, logGlow, parts, PUSH, REACH, RED_HOT, rush, rushFromGap, rushUniform, shift, sizeAfter, skyGlow, skyHeats, SKY_T, speedOf, speedWords, starSeen, TARGETS, trip, yearsToSize } from '../src/physics/fast.ts';

const near = (got, want, tol, what) => assert.ok(Math.abs(got / want - 1) <= tol, `${what}: ${got}, wanted ${want} within ${tol * 100}%`);
const { PI, cos, sin, acos, exp, sinh, cosh, sqrt, log, hypot } = Math;

test('direction and shift: against a Lorentz transformation of the light itself', () => {
  for (const b of [0.001, 0.3, 0.9, 0.999]) for (const a of [0, 0.4, 1.3, 2.2, 3.1]) {
    const x = rush(b), g = 1 / sqrt(1 - b * b), D = g * (1 + b * cos(a)), seen = acos((cos(a) + b) / (1 + b * cos(a)));
    near(shift(cos(a), x), D, 1e-11, 'shift'); assert.ok(Math.abs(angleSeen(a, x) - seen) < 1e-7, 'angle'); assert.ok(Math.abs(angleAtRest(angleSeen(a, x), x) - a) < 1e-9, 'and back');
  }
  near(clockRate(rush(0.6)), 1.25, 1e-12, 'clock'); near(speedOf(3), 0.99505, 1e-5, 'speed'); near(gapOf(rushFromGap(1e-20)), 1e-20, 1e-9, 'gap');
  near((angleAtRest(PI / 2, 29.78 / 299792.458) - PI / 2) * (180 / PI) * 3600, 20.49, 0.002, 'Bradley: the stars swing 20.5 arc seconds as Earth goes round');
});

test('all light together: summed over the whole sky it is the energy a moving ship meets', () => {
  // equal stars all over the sky: energy flow through the ship frame per star, D^2 (D per photon, D for their rate); mean = cosh^2 + sinh^2 / 3
  const x = 1.7, n = 20000; let E = 0, N = 0, half = 0;
  for (let i = 0; i < n; i++) { const c = -1 + (2 * (i + 0.5)) / n; E += starSeen(6000, c, x).energy / n; const D = shift(c, x); N += 1 / (D * D) / n; if (angleSeen(acos(c), x) < angleSeen(PI / 2, x)) half += 1 / n; }
  near(E, cosh(x) ** 2 + sinh(x) ** 2 / 3, 1e-4, 'energy'); near(half, 0.5, 1e-3, 'half of the stars'); near(N, 1, 1e-3, 'the seen sky is still one whole sky');
});

test('brightness for our eyes', () => {
  near(exp(logGlow(2041.4)), 6.0e5, 0.01, 'the old standard candle: freezing platinum gives 60 candela per square cm'); near(exp(logGlow(5772)), 1.84e9, 0.02, 'Sun, its disc without the darker edge');
  near(exp(logGlow(2e9) - logGlow(1e9)), 2, 1e-3, 'very hot: in step with T');
  // a slow approach: change of brightness by a direct sum over the shifted light
  const h = 14387.77, B = (um, T) => 1 / (um ** 5 * (exp(h / (um * T)) - 1)), V = (um) => 1.019 * exp(-285.4 * (um - 0.559) ** 2); // a simple curve of the eye
  const sum = (T) => { let s = 0; for (let um = 0.38; um < 0.78; um += 0.002) s += V(um) * B(um, T); return s; }, D = shift(1, 0.2);
  near(starSeen(5000, 1, 0.2).gain, sum(5000 * D) / sum(5000) / D ** 2, 0.02, 'gain'); assert.ok(starSeen(3500, 1, 1).gain > 10, 'red stars ahead flare up'); assert.ok(starSeen(3500, -1, 1).gain < 1e-3, 'and go out behind');
  const t = light(); assert.equal(t.data.length, 4 * t.n); for (const v of t.data) assert.ok(Number.isFinite(v)); near(t.data[4 * 255 + 3], logGlow(1e6), 1e-6, 'end of the table');
});

test('the shader does the same sums (its lines redone here in single precision; not run on a graphics card)', () => {
  const f = Math.fround, way = [0.6, 0, 0.8], v3 = (a) => a.map(f);
  for (const x of [0.1, 1, 5, 9]) for (const a of [0.01, 1, 2, 3.1]) {
    const u = rushUniform(x).map(f), side = [0.8, 0, -0.6], dir = v3(way.map((w, i) => w * cos(a) + side[i] * sin(a))), h = dir.map((d, i) => f(d + f(way[i]))), nearer = f(0.5 * f(h[0] * h[0] + h[1] * h[1] + h[2] * h[2]));
    const D = f(u[1] + f(u[0] * nearer)), k = f(u[0] + f((u[2] - 1) * f(nearer - 1))), s = dir.map((d, i) => f(d + f(f(way[i]) * k))), r = hypot(...s), along = (s[0] * 0.6 + s[2] * 0.8) / r, across = hypot(s[0] * 0.8 - s[2] * 0.6, s[1]) / r;
    near(D, shift(cos(a), x), 2e-3, `shift at ${x} ${a}`); assert.ok(Math.abs(Math.atan2(across, along) - angleSeen(a, x)) < 1e-3 + 1e-3 * angleSeen(a, x), `angle at ${x} ${a}`);
  }
  for (const name of ['uWay', 'uRush', 'uLight', 'FastStar fastStar', 'vec4 fastLook', 'vec4 fastSky']) assert.ok(FAST_GLSL.includes(name)); near(log(1e6 / 500), 7.60090246, 1e-8, 'width of the table');
  assert.equal((FAST_GLSL.match(/[{(]/g)).length, (FAST_GLSL.match(/[})]/g)).length);
});

test('the glow of the sky', () => {
  near(skyGlow(0, 2), SKY_T * exp(2), 1e-9, 'ahead'); near(skyGlow(PI, 2), SKY_T * exp(-2), 1e-9, 'behind');
  const x = 369.82 / 299792.458; near((skyGlow(0, x) - SKY_T) * 1000, 3.3621, 1e-3, 'our own motion makes one side 3.362 mK warmer (Planck 2018: 369.82 km/s)');
  near(skyGlow(glowPatch(8), 8), RED_HOT, 1e-9, 'edge of the red patch'); assert.equal(glowPatch(5), 0);
  // a black ball: sum of the light over all directions
  let s = 0; const n = 4000; for (let i = 0; i < n; i++) { const c = -1 + (2 * (i + 0.5)) / n; s += skyGlow(acos(c), 1.5) ** 4 / n; } near(s ** 0.25, skyHeats(1.5), 1e-3, 'ship temperature');
});

test('gas', () => {
  assert.equal(gasDose(0.1), 0); const d = gasDose(rush(0.99), 1.8); assert.ok(d > 61 / 5 && d < 61, `${d} Gy/s, Edelstein & Edelstein 2012: 61 Sv/s at 99% with 1.8 atoms`);
  // stopping power of water, known to all who treat cancer with protons: 100 MeV 7.29 MeV cm2/g (NIST PSTAR)
  const g = 1 + 100 / 938.272, x = Math.acosh(g); near(gasDose(x) / (1e6 * speedOf(x) * 299792458 * 1.602176634e-14), Math.min(7.29, 5), 0.01, 'a 100 MeV proton leaves all its energy in 20 cm');
  const h = Math.acosh(1 + 200 / 938.272); near(gasDose(h) / (1e6 * speedOf(h) * 299792458 * 1.602176634e-14), 4.49, 0.01, '200 MeV');
});

test('trips at one g', () => {
  const p = trip('proxima'), c = trip('centre'), a = trip('andromeda');
  near(p.own, 3.542, 1e-3, 'Proxima on board'); near(p.home, sqrt(4.2465 ** 2 + (4 * 4.2465) / PUSH), 1e-9, 'at home, from the other form of the law'); near(c.own, 19.83, 1e-3, 'centre'); near(a.own, 28.59, 1e-3, 'Andromeda');
  for (const go of [p, c, a, trip('centre', 1, false)]) {
    let s = 0, way = 0; const n = 200000; for (let i = 0; i < n; i++) { const m = go.at(((i + 0.5) / n) * go.own); s += (m.rate * go.own) / n; way += (sinh(m.x) * go.own) / n; }
    near(s, go.home, 1e-4, 'sum of the clocks'); near(way, go.target.ly, 1e-4, 'sum of the way'); near(go.at(go.own).gone, go.target.ly, 1e-12, 'there'); near(go.at(go.own).home, go.home, 1e-12, 'then');
  }
  near(p.at(p.own / 2).left, 4.2465 / 2, 1e-9, 'half way'); assert.ok(p.at(p.own).x < 1e-9); near(p.fuel, 37.7, 0.01, 'fuel');
  near(trip('proxima', 1e-6).home, 2 * sqrt(4.2465 / (PUSH * 1e-6)), 1e-3, 'a very soft push: as Newton has it');
});

test('growing space', () => {
  near(EDGE / 1e9, 46.1, 0.005, 'edge of the visible universe'); near(sizeAfter(0), 1, 1e-12, 'today'); near(yearsToSize(sizeAfter(30)) / 1e9, 30, 1e-9, 'there and back'); near(yearsToSize(1e300) / 1e9, (300 * Math.LN10) / ((67.36 / 977.79222) * sqrt(0.6847)), 0.03, 'far future');
  near(REACH / 1e9, 16.7, 0.01, 'as far as light can still get');
  const l = trip('last'), e = trip('edge'); assert.ok(l.possible && !e.possible); near(l.at(l.own).gone, TARGETS.last.ly, 1e-3, 'gets there'); assert.ok(e.at(e.own).left > 25e9);
  assert.ok(l.own > 48 && l.own < 60, `Heyl 2005: a bit more than half of a hundred years; ${l.own}`); near(sinh(l.top), 1.4e10, 0.35, 'and never above about 1.4e10 (his speed limit, for the Hubble rate of today)');
  const near10 = trip({ ...TARGETS.andromeda, far: true }); near(near10.own, trip('andromeda').own, 2e-4, 'the long sum agrees with the short formula'); near(near10.home, 2.482e6, 2e-3, 'at home too');
});

test('words, and the same moment is always the same', () => {
  for (const id of Object.keys(TARGETS)) { const go = trip(id); for (const k of [0, 0.03, 0.3, 0.5, 0.8, 1]) for (const f of factsAt(go, k * go.own)) assert.ok(f.label && f.value && !/NaN|undefined|Infinity/.test(f.value + (f.note ?? '')), `${id} ${k} ${JSON.stringify(f)}`); let t = -1; for (const e of go.events) { assert.ok(e.t >= t && /^[A-Z0-9].*\.$/.test(e.text), e.text); t = e.t; } }
  const go = trip('last'), one = go.at(12.3); go.at(40); go.at(0); assert.deepEqual(go.at(12.3), one);
  for (const x of [0.001, 0.5, 3, 8, 14, 24]) assert.ok(speedWords(x).value); for (const p of parts()) assert.ok(['measured', 'predicted', 'unknown'].includes(p.sure));
  let t = performance.now(); for (let k = 0; k < 20000; k++) go.at((k / 20000) * go.own); console.log(`at ${((performance.now() - t) / 20).toFixed(2)} microseconds`); t = performance.now(); trip('last'); console.log(`far trip ${(performance.now() - t).toFixed(0)} ms`);
});

test('other pushes: nobody is said to have arrived who has not, and the words fit the push', () => {
  const one = trip('last');
  for (const g of [0.001, 0.05, 0.3, 10, 100]) { const go = trip('last', g); near(go.at(go.own).gone, go.target.ly, 1e-9, `there at ${g} g`); near(go.home, one.home, 1e-3, `at home at ${g} g`); assert.ok(go.at(go.own).left < 100); assert.ok(!/as on Earth\.$/.test(go.events[0].text) || /times/.test(go.events[0].text), go.events[0].text); }
  assert.ok(one.at(one.own).left < 1e-3 && one.at(0).left === one.target.ly, 'nothing is left to go on arrival'); assert.match(one.events[0].text, /stands as on Earth/); assert.match(trip('proxima', 3).events[0].text, /3 times as much/);
  // pushing for ever towards something that cannot be reached: the speed never falls
  const e = trip('edge', 1, false); let x = -1; for (let k = 0; k <= 50; k++) { const m = e.at((k / 50) * e.own); assert.ok(m.x >= x - 1e-9 && !m.braking, `${k} ${m.x}`); x = m.x; } assert.ok(!e.possible && e.at(e.own).left > 25e9);
  assert.ok(!one.events.some((v) => /Halfway/.test(v.text)) && trip('centre').events.some((v) => /Halfway/.test(v.text)), 'in growing space the turn is not half the way');
  assert.ok(!/colder/.test(factsAt(one, 0).find((f) => /Glow/.test(f.label)).note), 'at rest the glow is the same all round');
});
