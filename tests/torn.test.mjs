// The page's own fall and the calculated Earth have to be at the same moment, or the picture jumps when one takes over from the other.
import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs';
import { minuteAt, Tear } from '../src/physics/torn.ts';
import { holeAt, unpack } from '../src/scene/wreck.ts';
import { World, solarSystem } from '../src/physics/world.ts'; import { EXPERIMENTS } from '../src/physics/experiments.ts';

const raw = readFileSync(new URL('../public/data/wreck-earth.bin', import.meta.url)), data = await unpack(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength));
const YEAR = 525_960, KM = 149_597_870.7, earth = (pos, vel) => ({ id: 'earth', m: 3.0035e-6, r: 6371 / KM, pos, vel }), hole = (pos, vel) => ({ id: 'hole', m: 1.127 * 3.0035e-6, r: 1e-12, pos, vel });
const world = (km, side = 0, more = {}) => { const all = [earth([km / KM, 0, 0], [-1, side, 0]), hole([0, 0, 0], [0, 0, 0])]; return { gravity: 1, t: 0, events: [], body: (id) => all.find((b) => b.id === id), all, ...more }; };

test('the distance on the page gives the minute of the calculation', () => {
  assert.equal(minuteAt(6371), 0); const p = [0, 0, 0];
  for (const m of [-20, -15, -10, -6]) { const far = Math.hypot(...holeAt(data, m, p)) * 1000 * 2.127; assert.ok(Math.abs(minuteAt(far) - m) < 0.35, `${m}: ${minuteAt(far)}`); }
});
test('only this one fall is shown with it', () => {
  const at = (w) => new Tear().at(w); assert.ok(at(world(15_000))); assert.equal(at(world(40_000)), null); assert.equal(at(world(15_000, 0.3)), null, 'it would miss'); assert.equal(at(world(15_000, 0, { gravity: 2 })), null);
  const heavy = world(15_000); heavy.all[1].m *= 2; assert.equal(at(heavy), null); const big = world(15_000); big.all[0].r *= 1.5; assert.equal(at(big), null);
});
test('through the whole fall of the page: the minutes run on evenly, and the centre stays where both together would be', () => {
  const w = new World(solarSystem(Date.UTC(2026, 11, 26))); EXPERIMENTS.find((q) => q.id === 'hole-earth').apply(w, {}, {}); const t = new Tear(), step = 1 / YEAR; let was = null, gone = 0, first = null;
  w.advance(27.7 / 8766); assert.equal(t.at(w), null, 'too early');
  for (let i = 0; i < 180; i++) {
    w.advance(step); const a = t.at(w); if (!a) { assert.ok(!was, 'it never stops once it has begun'); continue; } first ??= a.minutes;
    if (was) { assert.ok(Math.abs(a.minutes - was.minutes - 1) < 0.06, `minute ${was.minutes} to ${a.minutes}`); assert.ok(a.along.every((x, k) => Math.abs(x - was.along[k]) < 0.002)); }
    if (!w.body('earth')) gone++; was = a; }
  assert.ok(first <= data.at[0], `begins at ${first}, the calculation at ${data.at[0]}`); assert.ok(gone > 120, 'most of it is after the Earth'); assert.ok(was.minutes > 140);
  // the same Earth and hole as one body, left alone for as long: this is where the centre has to be
  const s = new World(solarSystem(Date.UTC(2026, 11, 26))); EXPERIMENTS.find((q) => q.id === 'hole-earth').apply(s, {}, {}); const e = s.body('earth'), h = s.body('hole'), all = e.m + h.m;
  e.pos = e.pos.map((x, i) => (x * e.m + h.pos[i] * h.m) / all); e.vel = e.vel.map((x, i) => (x * e.m + h.vel[i] * h.m) / all); e.m = all; s.remove('hole'); s.advance(w.t - s.t);
  const off = Math.hypot(...was.at.map((x, i) => x - s.body('earth').pos[i])) * KM; assert.ok(off < 400, `${off.toFixed(0)} km beside it`);
});
