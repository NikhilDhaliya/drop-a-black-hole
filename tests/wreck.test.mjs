import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { holeAt, kelvin, mixOf, unpack } from '../src/scene/wreck.ts';

const near = (a, b, by, what) => assert.ok(Math.abs(a - b) <= by, `${what}: ${a}, expected ${b} ± ${by}`);
const file = readFileSync(process.env.WRECK ?? new URL('../public/data/wreck-earth.bin', import.meta.url)), d = await unpack(file.buffer.slice(file.byteOffset, file.byteOffset + file.length));
const HOLE = 1.127, RE = 6.371; // Earth masses; 1000 km
const middle = (m) => { const { k, w } = mixOf(d.at, m), c = [0, 0, 0]; for (let j = 0; j < 4; j++) { const p = d.pos[k[j]]; for (let i = 0; i < d.n; i++) for (let e = 0; e < 3; e++) c[e] += w[j] * p[3 * i + e] / d.n; } return c; };
const apart = (m) => { const c = middle(m), h = holeAt(d, m); return Math.hypot(c[0] - h[0], c[1] - h[1], c[2] - h[2]); };

test('the file reads back whole, and is small enough', () => {
  assert.ok(file.length < 3.1e6, `${file.length} bytes`); assert.ok(d.n >= 20000 && d.iron > 0.3 * d.n && d.iron < 0.35 * d.n); assert.equal(d.pos.length, d.at.length); assert.equal(d.path.length, 3 * d.hole.n);
  for (let k = 0; k < d.at.length; k++) { assert.equal(d.pos[k].length, 3 * d.n); for (const x of d.pos[k]) assert.ok(Math.abs(x) < 1000); for (let i = 0; i < d.n; i++) assert.ok(d.T[k][i] < 128 && d.rho[k][i] < 128); } for (const x of d.path) assert.ok(Number.isFinite(x));
});
test('the moments run forwards, from before the contact to long after', () => {
  for (let k = 1; k < d.at.length; k++) assert.ok(d.at[k] > d.at[k - 1]); assert.ok(d.at[0] <= -20 && d.at.at(-1) >= 150); assert.ok(d.hole.from <= d.at[0] && d.hole.from + d.hole.every * (d.hole.n - 1) >= d.at.at(-1));
});
test('the curve between the moments goes through each of them and keeps a straight line straight', () => {
  for (let m = d.at[0]; m <= d.at.at(-1); m += 0.37) { const { k, w } = mixOf(d.at, m); near(w[0] + w[1] + w[2] + w[3], 1, 1e-9, 'sum'); if (k[0] < k[1] && k[2] < k[3]) near(k.reduce((s, e, j) => s + w[j] * d.at[e], 0), m, 1e-9, 'line'); }
  d.at.forEach((m, i) => { const { k, w } = mixOf(d.at, m); near(k.reduce((s, e, j) => s + (e === i ? w[j] : 0), 0), 1, 1e-9, 'at a moment'); });
});
test('at the start it is the Earth: round, its radius, iron inside', () => {
  const c = middle(d.at[0]), p = d.pos[0], far = []; let core = 0; for (let i = 0; i < d.n; i++) { const r = Math.hypot(p[3 * i] - c[0], p[3 * i + 1] - c[1], p[3 * i + 2] - c[2]); far.push(r); if (i < d.iron) core = Math.max(core, r); } far.sort((a, b) => a - b); near(far.at(-1), RE, 0.35, 'radius'); near(core, 3.48, 0.35, 'core');
  const hot = [...d.T[0]].map(kelvin); assert.ok(Math.min(...hot) >= 300 && Math.max(...hot) < 7000);
});
test('Earth and hole move round one common middle that stays where it is', () => {
  for (const m of [...d.at, -10.3, -3, 1.7, 13, 55.5]) { const c = middle(m), h = holeAt(d, m); for (let e = 0; e < 3; e++) near(c[e] + HOLE * h[e], 0, 0.06, `minute ${m}, axis ${e}`); }
});
test('contact: 6,371 km from the middle at minute 0, at the speed of the fall; the raised ground meets it a little earlier', () => {
  near(apart(0), RE, 0.04, 'distance'); near((apart(-0.25) - apart(0.25)) * 1000 / 30, 16.3, 0.35, 'km/s'); near(d.touch, -3.1, 0.5, 'ground'); assert.ok(apart(-20) > 17 && apart(-20) < 20);
  let least = 1e9; const { k } = mixOf(d.at, d.touch), p = d.pos[k[1]], h = holeAt(d, d.at[k[1]]); for (let i = 0; i < d.n; i++) least = Math.min(least, Math.hypot(p[3 * i] - h[0], p[3 * i + 1] - h[1], p[3 * i + 2] - h[2])); assert.ok(least < 1.5, `ground ${least} from the hole`);
});
test('before the contact the tide draws the Earth out as the formula says', () => {
  // A fluid ball answers the hole's tide like one swing: Q'' = 3 C G m / d^3 - w^2 Q, with C its turning moment and w from C alone (Radau and Darwin). Q = sum of m (x^2 - (y^2 + z^2) / 2), 1e24 kg (1000 km)^2.
  const G = 66.743, ME = 5.9722, MH = HOLE * ME, M = ME + MH, R = 6.384, mp = ME / d.n; // R: outer edge of the calculated Earth
  const shape = (m) => { const c = middle(m), { k, w } = mixOf(d.at, m); let Q = 0, I = 0; for (let i = 0; i < d.n; i++) { const v = [0, 0, 0]; for (let j = 0; j < 4; j++) for (let e = 0; e < 3; e++) v[e] += w[j] * d.pos[k[j]][3 * i + e]; const [x, y, z] = v.map((a, e) => a - c[e]); Q += mp * (x * x - (y * y + z * z) / 2); I += mp * (x * x + y * y + z * z); } return { Q, C: 2 / 3 * I / (ME * R * R) }; };
  const { C } = shape(d.at[0]), z = (2.5 * (1 - 1.5 * C)) ** 2, k2 = (4 - z) / (1 + z), w2 = 3 * C * G * ME / R ** 3 / k2; near(C, 0.333, 0.01, 'turning moment (Earth 0.3307)');
  let r = 6 * RE, v = Math.sqrt(2 * G * M * (1 / r - 1 / 192.2)), Q = 0, W = 0; const say = [-20, -16, -12, -9].map((m) => ({ m, d: apart(m) })), h = 2e-4;
  while (say.length) { W += h * (3 * C * ME * R * R * G * MH / r ** 3 - w2 * Q); Q += h * W; v += h * G * M / r ** 2; r -= h * v; if (r <= say[0].d) { const { m } = say.shift(); near(shape(m).Q / Q, 1.07, 0.07, `stretch against the formula, minute ${m}`); } }
});
test('it goes through, and what it tears off glows', () => {
  const share = (m, T) => { const { k } = mixOf(d.at, m); let n = 0; for (const x of d.T[k[1]]) if (kelvin(x) > T) n++; return n / d.n; }; assert.ok(share(60, 2500) > 0.5 && share(d.at[0], 5500) < 0.3);
  let past = 0; for (let m = 0; m < 30; m += 0.25) if (holeAt(d, m)[0] > middle(m)[0]) { past = m; break; } assert.ok(past > 4 && past < 10, `past the middle at ${past}`);
});
