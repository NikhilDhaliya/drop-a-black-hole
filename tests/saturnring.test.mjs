// Saturn's ring: is it dense where Cassini found it dense, does it turn as fast as measured, does it lie right, and when is it let go. (What the graphics chip makes of the pieces: tests/check-ring.mjs.)
import test from 'node:test';
import assert from 'node:assert/strict';
import { AXIS, CALM, FROM, HOLDS, holds, INNER, lap, LET, OUTER, SATURN, spread, STEP, TO } from '../src/physics/saturnring.ts';
import { Pulls } from '../src/physics/pulls.ts';
import { solarSystem, World } from '../src/physics/world.ts';
import { AU_KM, GM } from '../src/types.ts';
const near = (x, y, by, what) => assert.ok(Math.abs(x - y) <= by, `${what}: ${x} is not ${y} within ${by}`), mean = (a, b) => { let s = 0, n = 0; for (let km = a; km < b; km += 50) { s += holds(km); n++; } return s / n; }, HARD = (GM * SATURN.m) / OUTER ** 3, horizon = (m) => 1.97e-8 * m;

test('it is as dense as Cassini measured, with its edges and gaps where the PDS table has them', () => {
  assert.equal(HOLDS.length, Math.round((TO - FROM) / STEP)); assert.ok(HOLDS.every((h) => h >= 0 && h <= 1));
  assert.ok(mean(75_000, 91_900) < 0.2, 'C ring: thin'); assert.ok(mean(100_000, 117_400) > 0.85, 'B ring: almost closed'); assert.ok(mean(117_800, 121_900) < 0.25, 'Cassini Division: thin'); assert.ok(mean(122_200, 133_300) > 0.35 && mean(122_200, 133_300) < 0.65, 'A ring: about half');
  // inner edge of the B ring, its outer edge, the inner edge of the A ring, its outer edge: the place where it changes most (Mimas makes the outer edge of the B ring swing by some 100 km)
  for (const [km, up, what] of [[91_975, 1, 'B ring begins'], [117_570, -1, 'B ring ends'], [122_050, 1, 'A ring begins'], [136_770, -1, 'A ring ends']]) { let best = 0, at = 0; for (let x = km - 600; x <= km + 600; x += 50) { const jump = up * (holds(x + 100) - holds(x - 100)); if (jump > best) { best = jump; at = x; } } assert.ok(best > 0.2, `${what}: ${best}`); near(at, km, 150, what); }
  assert.ok(holds(133_584) < 0.05, 'the Encke gap is empty'); assert.ok(holds(133_200) > 0.3 && holds(133_950) > 0.3); assert.ok(mean(137_200, 139_500) < 0.01, 'nothing between the A ring and the F ring'); assert.ok(Math.max(...Array.from({ length: 6 }, (_, i) => holds(140_000 + 100 * i))) > 0.01, 'the F ring: a thin line');
});
test('the dots are spread the same way, however many there are', () => {
  for (const n of [2 ** 14, 2 ** 18]) {
    const d = spread(n), many = (a, b) => { let c = 0; for (let k = 0; k < n; k++) { const km = d[2 * k] * AU_KM; if (km >= a && km < b) c++; } return c / n; }; let all = 0; HOLDS.forEach((h, i) => { all += h * (FROM + (i + 0.5) * STEP); });
    for (const [a, b] of [[74_000, 92_000], [92_000, 117_600], [117_600, 122_000], [122_000, 136_800], [136_800, 140_700]]) { let want = 0; for (let i = (a - FROM) / STEP; i < (b - FROM) / STEP; i++) want += HOLDS[i] * (FROM + (i + 0.5) * STEP); near(many(a, b), want / all, 2e-3, `part from ${a} to ${b} km`); }
    let x = 0, y = 0; for (let k = 0; k < n; k++) { x += Math.cos(d[2 * k + 1]); y += Math.sin(d[2 * k + 1]); } assert.ok(Math.hypot(x, y) / n < 0.03, 'the same all round'); const few = d.slice(0, 2 * 2048); near([...few].filter((_, i) => i % 2 === 0 && few[i] * AU_KM > 92_000 && few[i] * AU_KM < 117_600).length / 2048, many(92_000, 117_600), 0.01, 'the first of them are spread as all');
  }
});
test('it turns as fast as it should and lies as it lies in the sky', () => {
  near(lap(136_770 / AU_KM) * 365.25 * 24, 14.3, 0.06, 'hours for one turn at the edge of the A ring (with the flattening of Saturn 14.30: El Moutamid and others 2016)'); near(lap(INNER) * 365.25 * 24, 5.7, 0.1, 'hours at the inner edge');
  const deg = Math.PI / 180, ra = 40.589 * deg, dec = 83.537 * deg, tilt = 23.4392911 * deg, x = Math.cos(dec) * Math.cos(ra), y = Math.cos(dec) * Math.sin(ra), z = Math.sin(dec), want = [x, y * Math.cos(tilt) + z * Math.sin(tilt), z * Math.cos(tilt) - y * Math.sin(tilt)]; // north pole of Saturn, IAU
  assert.ok(Math.acos(want.reduce((s, w, k) => s + w * AXIS[k], 0) / Math.hypot(...AXIS)) / deg < 0.02, `axis ${want}`); near(Math.hypot(...AXIS), 1, 1e-4, 'its length');
  const w = solarSystem(Date.UTC(2026, 11, 27)), s = w.find((b) => b.id === 'saturn'); near(s.m / SATURN.m, 1, 1e-6, 'as heavy as in the experiments'); near(s.r * AU_KM, SATURN.km, 1, 'and as wide');
});
test('it is let go when something heavy comes close, and only then', () => {
  const w = new World(solarSystem(Date.UTC(2026, 11, 27)), 10), p = new Pulls(24_000, 1e-7), own = GM * SATURN.m; p.start(0, w.bodies, horizon); w.watch = { every: 1 / 2000, call: (b) => p.note(w.t, b, horizon) };
  while (w.t < 0.05) w.advance(0.005, 1000); assert.equal(p.stirred('saturn', 0, w.t, HARD * CALM, own), Infinity, 'Sun, Jupiter and the rest leave it alone');
  const s = w.body('saturn'), t0 = w.t; w.add({ id: 'hole', name: 'hole', kind: 'hole', m: 1e-3, r: 2e-11, color: '#fff', pos: [s.pos[0] + 0.06, s.pos[1] + 0.006, s.pos[2]], vel: [s.vel[0] - 3, s.vel[1], s.vel[2]] }); p.note(w.t, w.bodies, horizon); while (w.t < t0 + 0.03) w.advance(0.001, 1000);
  const t = p.stirred('saturn', 0, w.t, HARD * LET, own), far = (x) => Math.hypot(...p.where('hole', x).x.map((q, k) => q - p.where('saturn', x).x[k])); assert.ok(t > t0 && t < w.t, `let go ${t}`); const edge = Math.cbrt((GM * 1e-3) / (HARD * LET)); assert.ok(far(t) > edge && far(t) < 1.4 * edge, `how near the hole is then: ${far(t)}, not much before ${edge}`); assert.ok(far(t) > OUTER * 10);
  assert.ok(p.tides('saturn', t0, w.t).get('hole') > p.tides('saturn', t0, w.t).get('sun'), 'the hole pulls hardest'); const b = p.where('saturn', w.t); near(Math.hypot(...b.x.map((q, k) => q - w.body('saturn').pos[k])), 0, 1e-5, 'where Saturn is'); near(Math.hypot(...b.v.map((q, k) => q - w.body('saturn').vel[k])), 0, 0.02, 'how fast');
});
test('Saturn made lighter or taken away also lets it go, from that moment on', () => {
  const own = GM * SATURN.m, fresh = () => { const w = new World(solarSystem(Date.UTC(2026, 11, 27)), 10), p = new Pulls(24_000, 1e-7); p.start(0, w.bodies, horizon); for (let i = 0; i < 5; i++) { w.advance(0.002, 1000); p.note(w.t, w.bodies, horizon); } return [w, p]; };
  { const [w, p] = fresh(), t = w.t; w.body('saturn').m *= 0.5; p.note(t, w.bodies, horizon); w.advance(0.002, 1000); p.note(w.t, w.bodies, horizon); assert.equal(p.stirred('saturn', 0, w.t, HARD * LET, own), t); assert.equal(p.last('saturn', 0), Infinity); }
  { const [w, p] = fresh(), t = w.t, was = [...w.body('saturn').pos]; w.remove('saturn'); p.note(t, w.bodies, horizon); w.advance(0.002, 1000); p.note(w.t, w.bodies, horizon); assert.equal(p.stirred('saturn', 0, w.t, HARD * LET, own), t); assert.equal(p.last('saturn', 0), t); assert.deepEqual(p.where('saturn', t).x, was, 'at that very moment it is still known where it was'); assert.equal(p.where('saturn', w.t), null); assert.ok(p.tides('saturn', t, t).get('sun') > 0); }
});
