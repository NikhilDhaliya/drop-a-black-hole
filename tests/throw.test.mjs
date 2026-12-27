// Throwing by hand: the speeds, and the line that says where it will go, against closed formulas and against the page's own gravity.
import test from 'node:test';
import assert from 'node:assert/strict';
import { lapOf, thrown, wayOf } from '../src/physics/throw.ts';
import { World } from '../src/physics/world.ts';
const near = (x, y, by, what) => assert.ok(Math.abs(x - y) <= by, `${what}: ${x} is not ${y} within ${by}`);
const body = (id, kind, m, r, pos, vel = [0, 0, 0]) => ({ id, name: id, kind, m, r, color: '#fff', pos: [...pos], vel: [...vel] });
const sun = () => body('sun', 'star', 1, 0.00465, [0, 0, 0]), earth = (x = 1) => body('earth', 'planet', 3.003e-6, 4.26e-5, [x, 0, 0], [0, 6.2832, 0]);

test('600 pixels a second is a circle, 850 is enough to leave', () => {
  const s = sun(), e = earth(); near(Math.hypot(...thrown(e, s, [0, 1, 0], 600)), 2 * Math.PI, 1e-3, 'speed of a circle, AU a year'); near(lapOf(e, s), 1, 1e-4, 'years for a turn'); assert.equal(thrown(e, s, [0, 1, 0], 50), null); assert.equal(thrown(e, s, [0, 0, 0], 900), null);
  assert.equal(wayOf([s, e], e, s, thrown(e, s, [0, 1, 0], 840)).end, 'stays'); assert.equal(wayOf([s, e], e, s, thrown(e, s, [0, 1, 0], 860)).end, 'leaves');
  const w = wayOf([s, e], e, s, [0, 0, 0]); assert.equal(w.end, 'hits'); assert.equal(w.by.id, 'sun'); near(w.after, 0.17678, 0.0008, 'let go from rest it falls into the Sun after 64.6 days');
});
test('the line closes on itself, and it is the way the page takes', () => {
  const s = sun(), e = earth(), w = wayOf([s, e], e, s, [0, 2 * Math.PI, 0], 1, 1); const i = 3 * (w.n - 1); near(Math.hypot(w.points[i] - 1, w.points[i + 1]), 0, 0.02, 'after one turn it is back');
  // Thrown while a hole of 10 Suns comes by, far off and so close that the Sun itself is swung round: the line against the world's own steps
  for (const [x, y, by] of [[6, 5, 0.002], [4, 1, 0.03]]) {
    const v = [2, 7, 0.5], all = [sun(), { ...earth(), vel: v }, body('hole', 'hole', 10, 1.97e-7, [x, y, 0], [-3, 0, 0])], years = 0.5, line = wayOf(all, all[1], all[0], v, 1, years), W = new World(all.map((b) => ({ ...b, pos: [...b.pos], vel: [...b.vel] })), 10);
    let to = 0; while (to < years - 1e-12) { const went = W.advance(Math.min(0.01, years - to), 50); if (!(went > 0)) break; to += went; } const a = W.body('earth'), b = W.body('sun'), k = 3 * (line.n - 1), alone = wayOf(all.slice(0, 2), all[1], all[0], v, 1, years);
    near(line.after, years, 1e-9, 'worked out to the end'); near(Math.hypot(...[0, 1, 2].map((q) => a.pos[q] - b.pos[q] - line.points[k + q])), 0, by, `half a year, hole at ${x} ${y}, AU`); assert.ok(Math.hypot(...[0, 1, 2].map((q) => line.points[k + q] - alone.points[3 * (alone.n - 1) + q])) > 0.2, 'the hole matters');
  }
  // Straight at the hole the least change of the throw decides what follows: the line stops there
  const all = [sun(), earth(), body('hole', 'hole', 1, 1.97e-8, [1, 1, 0])], risk = wayOf(all, all[1], all[0], [0, 30, 0]); assert.equal(risk.end, 'close'); assert.equal(risk.by.id, 'hole');
});
test('it is quick enough to be drawn while the hand moves', () => {
  const all = [sun(), earth(), ...Array.from({ length: 9 }, (_, i) => body(`p${i}`, 'planet', 1e-4, 1e-5, [2 + 2 * i, 0.1 * i, 0], [0, 6.28 / Math.sqrt(2 + 2 * i), 0]))]; const t = performance.now(); for (let i = 0; i < 50; i++) wayOf(all, all[1], all[0], [1 + i / 20, 6, 0]); const ms = (performance.now() - t) / 50; assert.ok(ms < 4, `${ms} ms`);
});
