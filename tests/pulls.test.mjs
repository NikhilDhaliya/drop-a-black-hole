// The record of where the heavy bodies were: right between the moments it keeps, small, and right after going back and changing something.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Pulls } from '../src/physics/pulls.ts';
import { World } from '../src/physics/world.ts';
const body = (id, kind, m, r, pos, vel = [0, 0, 0]) => ({ id, name: id, kind, m, r, color: '#fff', pos: [...pos], vel: [...vel] });
const all = () => [body('sun', 'star', 1, 0.00465, [0, 0, 0]), body('jupiter', 'planet', 9.5e-4, 4.8e-4, [5.2, 0, 0], [0, 2.755, 0]), body('earth', 'planet', 3e-6, 4.3e-5, [0, 1, 0], [-6.283, 0, 0]), body('hole', 'hole', 10, 2e-7, [9, 7, 1], [-3, -1, 0])];
const none = () => [0, 0, 0], horizon = (m) => 1.97e-8 * m;

test('between the kept moments every body is where the page had it', () => {
  const w = new World(all(), 10), p = new Pulls(), seen = []; p.start(0, w.bodies, horizon); w.watch = { every: 0.0011, call: (b) => { p.note(w.t, b, horizon); seen.push([w.t, b.map((q) => [...q.pos]), b.map((q) => q.id)]); } };
  for (let i = 0; i < 300; i++) { w.advance(1 / 150, 50); p.note(w.t, w.bodies, horizon); } assert.ok(p.size < seen.length / 2, `${p.size} kept of ${seen.length}`);
  const ids = ['sun', 'jupiter', 'earth', 'hole'], out = new Float32Array(2 * 4 * 4); let worst = 0; for (const [t, pos, names] of seen) { p.fill(t, t + 1e-9, 1, ids, none, out); ids.forEach((id, j) => { const i = names.indexOf(id); if (i >= 0) worst = Math.max(worst, Math.hypot(...[0, 1, 2].map((k) => out[4 * j + k] - pos[i][k]))); }); } assert.ok(worst < 3e-5, `${worst} AU`);
  assert.deepEqual(p.chief(0, 2, none, [2.1, 3.3], 2, 1e-7).sort(), ['hole', 'sun']); assert.ok(!p.chief(0, 0.2, none, [2.1, 3.3], 6, 1e-3).includes('earth')); assert.ok(p.chief(0, 2, none, [2.1, 3.3], 6, 1e-3).includes('earth')); // the hole pulls Earth out through the belt
});
test('one curve for each body is close enough, and shorter where it has to be', () => {
  const w = new World(all(), 10), p = new Pulls(), out = new Float32Array(64), row = new Float64Array(32), ids = ['sun', 'jupiter', 'earth', 'hole']; p.start(0, w.bodies, horizon); w.watch = { every: 0.0011, call: (b) => p.note(w.t, b, horizon) }; for (let i = 0; i < 300; i++) w.advance(1 / 150, 50); p.note(w.t, w.bodies, horizon);
  let t = 0, n = 0, long = [0, 0], short = 0; while (t < 1.99) { const to = p.curves(t, Math.min(1.99, t + 1.5), ids, none, out); assert.ok(to > t); for (const s of [0, 0.13, 0.4, 0.61, 0.9, 1]) { p.fill(t + s * (to - t), t + s * (to - t) + 1e-9, 1, ids, none, row); for (let j = 0; j < 4; j++) { const off = Math.hypot(...[0, 1, 2].map((x) => out[16 * j + x] + s * (out[16 * j + 4 + x] + s * (out[16 * j + 8 + x] + s * out[16 * j + 12 + x])) - row[4 * j + x])); if (to - t > 0.004) long[j > 0 && j < 3 ? 1 : 0] = Math.max(long[j > 0 && j < 3 ? 1 : 0], off); else short = Math.max(short, off); } } t = to; n++; }
  assert.ok(long[0] < 1e-3, `Sun and hole: ${long[0]} AU`); assert.ok(long[1] < 0.04, `planets: ${long[1]} AU`); assert.ok(short < 0.04, `${short} AU`); // Jupiter swings round the hole within a day: so short a turn is not followed more closely, and no asteroid feels the difference assert.ok(n < 60, `${n} curves for two years`);
});
test('when everything is shifted at once, what is counted from the start is shifted with it, also after going back', () => {
  const w = new World(all(), 10), p = new Pulls(); p.start(0, w.bodies, horizon, 1, w.frame); w.shift([1, 0, 0], [0, 2, 0]); p.note(0, w.bodies, horizon, 1, w.frame); const near = (a, b) => assert.ok(Math.hypot(...a.map((x, k) => x - b[k])) < 1e-9, `${a} is not ${b}`); near(p.shifted(0), [1, 0, 0]);
  w.advance(0.5, 200); p.note(w.t, w.bodies, horizon, 1, w.frame); near(p.shifted(w.t), [1, 2 * w.t, 0]); const k = w.keep(), t = w.t; w.shift([0, 0, 3], [0, -2, 0]); p.note(t, w.bodies, horizon, 1, w.frame); w.advance(0.5, 200); p.note(w.t, w.bodies, horizon, 1, w.frame); near(p.shifted(w.t), [1, 2 * t, 3]);
  const later = w.t; w.back(k); p.cut(t - 1e-6); w.advance(0.5, 200); p.note(w.t, w.bodies, horizon, 1, w.frame); near(p.shifted(w.t), [1, 2 * w.t, 0]); assert.ok(later > t);
});
test('a jump by hand is a jump, a body that is gone does not pull, and after a cut it goes the new way', () => {
  const p = new Pulls(), b = all(), out = new Float32Array(3 * 4), at = (t) => { p.fill(t, t + 1e-6, 1, ['jupiter'], none, out); return [...out.slice(0, 4)]; }; p.start(0, b, horizon); p.note(1, b, horizon); b[1].pos = [3, 0, 0]; p.note(1, b, horizon); b[1].pos = [2.5, 0, 0]; p.note(1, b, horizon); p.note(2, b, horizon);
  assert.ok(Math.abs(at(0.5)[0] - 5.2) < 1e-6); assert.ok(Math.abs(at(1.5)[0] - 2.5) < 1e-6); p.note(3, b.filter((q) => q.id !== 'jupiter'), horizon); assert.equal(at(3.5)[3], 0); assert.ok(at(1.5)[3] > 0);
  p.note(1.2, b, horizon); assert.equal(p.to, 3); p.cut(1.5); assert.equal(p.to, 1); b[1].pos = [4, 0, 0]; p.note(1.5, b, horizon); p.note(2, b, horizon); assert.ok(Math.abs(at(1.8)[0] - 4) < 1e-6);
});
test('what pulls the hardest at a place is found, also when it came at the moment the other one went; and a weight that changes in steps ends each part', () => {
  const p = new Pulls(), b = all(), at = [5.2, 0, 0]; p.start(0, b, horizon); assert.equal(p.round([5.3, 0, 0], 0)[0][0], 'jupiter'); const small = body('small', 'hole', 1e-3, 1e-10, at), now = b.filter((q) => q.id !== 'jupiter'); p.note(0, [...now, small], horizon); // Jupiter taken away and a small hole put in its place while time stands still
  assert.deepEqual(p.where('jupiter', 0).x, at); assert.equal(p.round(p.where('jupiter', 0).x, 0)[0][0], 'small'); assert.ok(!p.round(at, 0).some(([id]) => id === 'jupiter')); p.note(1, [...now, small], horizon); p.note(2, now, horizon); assert.ok(!p.round(at, 1).some(([id]) => id === 'small'), 'gone a moment later');
  const q = new Pulls(), d = all().slice(0, 2); q.start(0, d, horizon); for (const [t, m] of [[1, 9e-4], [2, 8e-4], [3, 7e-4]]) { q.note(t, d, horizon); d[1].m = m; q.note(t, d, horizon); } q.note(4, d, horizon); const ends = []; for (let t = 0; t < 4;) { t = Math.min(4, q.stirred('jupiter', t, 4, 1e9, q.where('jupiter', t).mu)); ends.push(t); } assert.deepEqual(ends, [1, 2, 3, 4]);
});
