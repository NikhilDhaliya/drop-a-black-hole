// The asteroids: where an orbit puts them, how well 12 bytes hold an orbit, and how they are spread.
import test from 'node:test';
import assert from 'node:assert/strict';
import { byLot, pack, since2000, stateAt, unpack } from '../src/physics/belt.ts';
import { GM } from '../src/types.ts';
const near = (x, y, by, what) => assert.ok(Math.abs(x - y) <= by, `${what}: ${x} is not ${y} within ${by}`), len = (v) => Math.hypot(...v), deg = Math.PI / 180;

test('an orbit gives the right distance, speed and time for a turn', () => {
  const o = { a: 2.7, e: 0.3, i: 0.2, node: 1, peri: 2, mean: 0 }; near(len(stateAt(o, 0).pos), 2.7 * 0.7, 1e-12, 'nearest to the Sun'); const T = Math.sqrt(2.7 ** 3 / (GM / (4 * Math.PI ** 2))); near(len(stateAt(o, T / 2).pos), 2.7 * 1.3, 1e-9, 'farthest'); near(len(stateAt(o, T).pos.map((x, k) => x - stateAt(o, 0).pos[k])), 0, 1e-9, 'back after one turn');
  for (const t of [0.3, 1.7, 26.9]) { const s = stateAt(o, t), h = 1e-5, a = stateAt(o, t - h).pos, b = stateAt(o, t + h).pos; near(len(s.vel) ** 2 / 2 - GM / len(s.pos), -GM / 5.4, 1e-9, 'energy'); near(len(s.vel.map((v, k) => v - (b[k] - a[k]) / (2 * h))), 0, 1e-5, 'speed is how the place changes'); }
  near(since2000(Date.UTC(2026, 11, 27, 12)), 9857 / 365.25, 1e-9, 'years since 2000'); // 26 years of 365 days, 7 leap days and 360 days
});
test('12 bytes are enough: the place is good to a few ten-thousandths of an AU, less than a point on the screen', () => {
  let worst = 0; const d = new Uint16Array(6); for (let k = 0; k < 400; k++) { const o = { a: 2 + k / 250, e: (k % 37) / 90, i: (k % 50) * deg, node: k * 1.7, peri: k * 2.3, mean: k * 0.9 }; pack(o, d, 0); const p = stateAt(o, 0).pos, q = stateAt(unpack(d, 0), 0).pos; worst = Math.max(worst, len(p.map((x, j) => x - q[j]))); } assert.ok(worst < 1.2e-3, `${worst} AU`);
});
test('they are spread like the known ones', () => {
  const n = 60000, d = byLot(0, n), all = Array.from({ length: n }, (_, k) => unpack(d, 6 * k)), part = (f) => all.filter(f).length / n; assert.deepEqual(byLot(0, 50), d.slice(0, 300)); // always the same ones
  assert.ok(part((o) => o.a > 2.1 && o.a < 3.3) > 0.9, 'more than nine of ten are in the main belt'); assert.ok(part((o) => Math.abs(o.a - 2.502) < 0.01) < 0.001, 'the gap at 2.5 AU'); assert.ok(part((o) => Math.abs(o.a - 2.6) < 0.01) > 0.01, 'none at 2.6 AU');
  const main = all.filter((o) => o.a > 2.1 && o.a < 3.27), mean = (f) => main.reduce((s, o) => s + f(o), 0) / main.length; near(mean((o) => o.e), 0.14, 0.02, 'usual e'); near(mean((o) => o.i) / deg, 7.7, 1.2, 'usual tilt, degrees');
  // Trojans stand 60 degrees before and behind Jupiter in its orbit, and stay there
  const J = (t) => 0.6005 + ((2 * Math.PI) / 11.862) * t; for (const t of [0, 27]) { const off = all.filter((o) => o.a > 5.05).map((o) => { const p = stateAt(o, t).pos, x = Math.atan2(p[1], p[0]) - J(t); return Math.abs(Math.atan2(Math.sin(x), Math.cos(x))) / deg; }).sort((a, b) => a - b); near(off[off.length >> 1], 60, 8, `Trojans after ${t} years`); }
});
