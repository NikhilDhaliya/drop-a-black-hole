// The three-body problem: our gravity against the published solution, and the second run that starts a little beside the first. Run: node --test tests/twin.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { World, solarSystem } from '../src/physics/world.ts';
import { EXPERIMENTS } from '../src/physics/experiments.ts';
import { Twin } from '../src/physics/twin.ts';
import { makeTrack } from '../src/physics/star.ts';
import { AU_KM, GM } from '../src/types.ts';

const X = EXPERIMENTS.find((q) => q.id === 'three-body'), track = makeTrack(1), gap = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const start = (p) => { const w = new World(solarSystem(Date.UTC(2026, 11, 25)), 60); X.apply(w, p, { track, age: 4.57e9 }); return w; };
const middle = (w) => { const s = w.bodies.filter((b) => b.m > 0.1), M = s.reduce((q, b) => q + b.m, 0); return [0, 1, 2].map((i) => s.reduce((q, b) => q + b.pos[i] * b.m, 0) / M); };

// Burrau 1913, solved by Szebehely and Peters 1967 (AJ 72, 876). The numbers were worked out by a program of its own (Dormand-Prince, tolerance 1e-13, Newton only): the closest meeting comes at 15.830, 0.000414 apart.
test('masses 3, 4 and 5, let go from rest, do what they do in the books', () => {
  const L = 1000, unit = Math.sqrt(L ** 3 / GM), star = (id, m, x, y) => ({ id, name: id, kind: 'whitedwarf', m, r: 1e-6, T: 9000, L: 0, color: '#fff', pos: [x * L, y * L, 0], vel: [0, 0, 0] }), w = new World([star('three', 3, 1, 3), star('four', 4, -2, -1), star('five', 5, 1, -1)], 0);
  const at = (units, want) => { while (w.t < units * unit * (1 - 1e-12)) w.advance(Math.min(5, units * unit - w.t)); for (const [id, x, y] of want) { const b = w.body(id); assert.ok(Math.hypot(b.pos[0] / L - x, b.pos[1] / L - y) < 0.02, `${id} at ${units}: ${b.pos.map((q) => (q / L).toFixed(3))}`); } };
  at(10, [['three', 0.78, 0.14], ['four', -2.03, 0.1], ['five', 1.15, -0.16]]); at(20, [['three', 3, 0.51], ['four', -1.39, -0.47], ['five', -0.69, 0.07]]); at(30, [['three', 0.86, 2.29], ['four', -0.88, -0.87], ['five', 0.19, -0.68]]);
  // later on the last digits decide: in the published solution the lightest is thrown out in the end, here it is now one, now another
});
test('all three starts: only the stars (and Earth), the middle stands still, energy is kept', () => {
  for (const [p, n, years] of [[{ start: 'rest' }, 3, 4], [{ start: 'triangle' }, 3, 2], [{}, 4, 2]]) {
    const w = start(p), e = w.energy(); assert.equal(w.bodies.length, n); assert.equal(w.newsArrivesIn('sun'), 0); assert.ok(Math.hypot(...middle(w)) < 1e-9); for (let t = 0; t < years; t += 0.01) w.advance(0.01);
    assert.equal(w.bodies.length, n); assert.ok(Math.hypot(...middle(w)) < (n > 3 ? 1e-4 : 1e-9), 'the middle'); // Earth pulls a little too
    assert.ok(Math.abs(w.energy() / e - 1) < 1e-6, `energy ${w.energy() / e - 1}`);
  }
  const w = start({ start: 'triangle' }), s = w.bodies.map((b) => Math.hypot(...b.pos)); for (let t = 0; t < 1; t += 0.01) w.advance(0.01); w.bodies.forEach((b, i) => assert.ok(Math.abs(Math.hypot(...b.pos) / s[i] - 1) < 1e-6, 'the triangle turns and keeps its size'));
  const e = start({ start: 'earth' }), q = e.body('earth'), sun = e.body('sun'); assert.ok(Math.abs(gap(q.pos, sun.pos) - 1) < 1e-9);
});
const play = (p, km, rate, years, pace) => { const w = start(p), run = new Twin(w, 'sun-c', km, AU_KM), gaps = []; while (w.t < years) { const y = pace / rate; w.watch = { every: Math.min(y, 0.004), call: (b) => run.note(w.t, b) }; w.advance(y); run.note(w.t, w.bodies); run.run(); gaps.push(run.gap(run.n - 1)); } return { w, run, gaps }; };
const fate = (w) => w.events.filter((e) => e.id === 'earth').map((e) => `${e.kind} ${e.t.toFixed(1)}`).join();
test('a thousand kilometres give Earth another fate, whatever the speed of the computer', () => {
  for (const rate of [60, 25]) { const { w, run } = play({}, 1000, rate, 38, 1); assert.equal(fate(w), 'swallowed 24.1'); assert.equal(fate(run.world), 'escaped 36.5'); const i = run.index(15); assert.ok(run.gap(0) * AU_KM > 999.99 && run.gap(i) > 0.05 && run.gap(run.index(20)) > 1, 'the runs part'); }
});
test('it is the move that grows, not the rounding of the computer', () => {
  for (const [p, years, pace] of [[{ start: 'earth' }, 20, 1], [{ start: 'rest' }, 18, 0.6], [{ start: 'triangle' }, 2, 0.1]]) { const none = play(p, 0, 60, years, pace).run, some = play(p, 1000, 60, years, pace).run; assert.ok(none.gap(none.n - 1) < 0.01 * some.gap(some.n - 1), `${p.start}: ${none.gap(none.n - 1)} against ${some.gap(some.n - 1)}`); }
});
test('a second look changes nothing', () => {
  const { w, run } = play({ start: 'rest' }, 1000, 60, 3, 0.6), n = run.n, i = run.index(1.5013); assert.ok(run.time(i) <= 1.5013 && run.time(i + 1) > 1.5013); run.note(1.5, w.bodies); run.run(); assert.equal(run.n, n); assert.equal(run.index(-1), -1); assert.equal(run.index(1e9), n - 1);
});
test('a long run is thinned out, and a body that is gone is not a number', () => {
  const w = new World(solarSystem(0).filter((b) => ['sun', 'jupiter'].includes(b.id)), 0), run = new Twin(w, 'jupiter', 1000, AU_KM); for (let i = 1; i <= 90_000; i++) { if (i === 50_000) w.bodies = w.bodies.filter((b) => b.id !== 'jupiter'); run.note(i * 1e-5, w.bodies); if (i % 1000 === 0) run.run(); }
  assert.ok(run.n < 40_000 && run.n > 10_000, `${run.n}`); assert.ok(Math.abs(run.time(run.n - 1) - 0.9) < 1e-3); assert.ok(Number.isNaN(run.x(run.n - 1, run.ids.indexOf('jupiter'), false, 0))); for (let i = 1; i < run.n; i++) assert.ok(run.time(i) > run.time(i - 1));
});
