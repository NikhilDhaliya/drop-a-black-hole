// Planets too fast to see: when they become a ring, that they stay on their path, and that dates are kept.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Smears, onPath, pathOf } from '../src/physics/smear.ts';
import { World, lifeOrbits, solarSystem } from '../src/physics/world.ts';
import { makeTrack } from '../src/physics/star.ts';
import { GM } from '../src/types.ts';

const start = solarSystem(Date.UTC(2026, 11, 26)), of = (bodies, id) => bodies.find((b) => b.id === id), less = (a, b) => a.map((x, i) => x - b[i]), size = (a) => Math.hypot(...a);
const path = (bodies, id, about = 'sun') => { const b = of(bodies, id), c = of(bodies, about); return pathOf(less(b.pos, c.pos), less(b.vel, c.vel), GM * (b.m + c.m)); };
const run = (rate, seconds = 3, keep = false) => { const s = new Smears(); let out; for (let i = 0; i < seconds * 60; i++) out = s.update(start, rate, 1 / 60, keep); return { s, out }; };

test('a place on an ellipse, and back', () => {
  const p = path(start, 'mercury'), b = of(start, 'mercury'), c = of(start, 'sun'), q = onPath(p, p.mean);
  assert.ok(size(less(q.r, less(b.pos, c.pos))) < 1e-9); assert.ok(size(less(q.v, less(b.vel, c.vel))) < 1e-7);
  for (let m = 0; m < 6.3; m += 0.37) { const o = onPath(p, m), r = pathOf(o.r, o.v, GM * (b.m + c.m)); assert.ok(Math.abs(r.a - p.a) < 1e-10 && Math.abs(r.e - p.e) < 1e-10 && Math.abs(Math.sin(r.mean - m)) < 1e-8); }
});
test('slow enough to follow: nothing is touched', () => { assert.equal(run(0.002).out, start); // Io, the fastest, goes round in 1.8 days
  const { s, out } = run(0.04); assert.ok(![...s.now.keys()].some((id) => of(start, id).kind === 'planet')); for (const b of start) if (b.kind === 'planet') assert.ok(size(less(of(out, b.id).pos, b.pos)) < 1e-8, b.id); });
test('the inner planets become rings first, and at 100 million years a second all of them are', () => {
  const part = (rate, id) => run(rate).s.now.get(id)?.part ?? 0;
  assert.ok(part(3, 'mercury') > 0.95 && part(3, 'earth') < 0.35 && part(3, 'neptune') === 0);
  assert.ok(part(10, 'earth') > 0.95 && part(10, 'jupiter') < 0.1); assert.ok(part(300, 'jupiter') > 0.95 && part(300, 'neptune') < 0.25);
  const { s } = run(1e8); for (const b of start) if (b.kind === 'planet') assert.ok(s.now.get(b.id).part >= 1, b.id);
  assert.ok(Math.abs(s.now.get('earth').turns / 1e8 - 1) < 0.01); // Earth goes round once a year
});
test('a ring has one place for its name: it stands still, on the path', () => {
  const { s, out } = run(1e8, 4), next = s.update(start, 1e8, 1 / 60, false);
  for (const id of ['mercury', 'earth', 'pluto']) { assert.ok(size(less(of(out, id).pos, of(next, id).pos)) < 1e-6 * size(of(out, id).pos), id); const a = path(out, id), b = path(start, id); assert.ok(Math.abs(a.a - b.a) < 1e-8 * b.a && Math.abs(a.e - b.e) < 1e-8, id); }
  const at = path(out, 'moon', 'earth'), was = path(start, 'moon', 'earth'); assert.ok(Math.abs(at.a / was.a - 1) < 1e-8, 'the Moon stays with Earth');
  const mid = (bodies) => [0, 1, 2].map((i) => bodies.reduce((q, b) => q + b.pos[i] * b.m, 0)); assert.ok(size(less(mid(out), mid(start))) < 1e-9);
});
test('no name ever races or jumps while time speeds up', () => {
  const s = new Smears(); let was = null;
  for (let i = 0; i < 1200; i++) { const rate = 0.01 * 10 ** (i / 120), out = s.update(start, rate, 1 / 60, false), a = path(out, 'earth'), L = a.mean + a.turn; if (was !== null && s.now.has('earth')) { const d = Math.abs(Math.atan2(Math.sin(L - was), Math.cos(L - was))); assert.ok(d < 0.6, `${d} at ${rate}`); } was = L; }
});
test('dates are kept: after a fast stretch every planet is back at its true place', () => {
  const w = new World(start.map((b) => ({ ...b, pos: [...b.pos], vel: [...b.vel] })), 0), s = new Smears(); for (let i = 0; i < 90; i++) { w.advance(20 / 60, 50); s.update(w.bodies, 20, 1 / 60, true); }
  let out; for (let i = 0; i < 240; i++) { w.advance(0.01 / 60, 50); out = s.update(w.bodies, 0.01, 1 / 60, true); }
  for (const id of ['mercury', 'venus', 'earth', 'mars', 'jupiter']) assert.ok(size(less(of(out, id).pos, of(w.bodies, id).pos)) < 1e-9, id);
});
test('a planet thrown out by its star’s death is no ring', () => {
  const track = makeTrack(25), life = lifeOrbits(start, track, 0), s = new Smears(), free = life.bodiesAt(track.death.age + 50, 0); s.update(free, 1e5, 1 / 60, false);
  for (const b of free) if (b.kind === 'planet') { const c = of(free, 'sun'), p = c && pathOf(less(b.pos, c.pos), less(b.vel, c.vel), GM * (b.m + c.m)); if (!p) assert.ok(!s.now.has(b.id), b.id); }
});
