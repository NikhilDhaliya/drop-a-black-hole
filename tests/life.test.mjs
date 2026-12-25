// Where water stays liquid, against published edges. Kopparapu and others 2014, arXiv 1404.5292.
import test from 'node:test';
import assert from 'node:assert/strict';
import { lightAt, zoneOf } from '../src/physics/life.ts';
import { makeTrack } from '../src/physics/star.ts';
import { toAddress, fromAddress } from '../src/address.ts';

test('the zone of the Sun today, and of TRAPPIST-1', () => {
  const s = zoneOf(1, 5780); assert.ok(Math.abs(s.inner - 0.95) < 0.002 && Math.abs(s.outer - 1.676) < 0.003, JSON.stringify(s)); assert.ok(s.hot < s.inner && s.cold > s.outer); assert.ok(Math.abs(s.hot - 0.75) < 0.002, 'Venus at 0.72 AU is just too close');
  // TRAPPIST-1: L 0.000553, 2,566 K (Agol and others 2021). Published conservative zone: planets e, f and g
  const t = zoneOf(0.000553, 2566), a = { d: 0.02227, e: 0.02925, f: 0.03849, g: 0.04683, h: 0.06189 }; for (const [k, d] of Object.entries(a)) assert.equal(d > t.inner && d < t.outer, 'efg'.includes(k), k); assert.equal(t.rough, true);
});
test('it moves out as the Sun grows brighter, and leaves Earth behind in about a billion years', () => {
  const sun = makeTrack(1); let age = 4.57e9, was = 0; for (; age < 9e9; age += 1e7) { const s = sun.at(age), z = zoneOf(s.L, s.T); assert.ok(z.inner >= was - 1e-9); was = z.inner; if (z.inner > 1) break; } assert.ok(age - 4.57e9 > 0.9e9 && age - 4.57e9 < 1.3e9, `${(age - 4.57e9) / 1e9}`);
});
test('no light, no zone; cooler stars need less light', () => { assert.equal(zoneOf(0, 5000), null); assert.equal(zoneOf(1, 0), null); assert.ok(lightAt('boils', 3000) < lightAt('boils', 5780) && lightAt('freezes', 7000) > lightAt('freezes', 5780)); assert.ok(Number.isFinite(zoneOf(20, 10000).outer)); });
test('the zone goes into a link and comes back', () => { const known = { places: ['solar', 'x'], runs: [], shows: [] }; const h = toAddress({ place: 'x', zone: true }, known); assert.equal(fromAddress(h, known).zone, true); assert.equal(fromAddress('#zone=0', known).zone, undefined); });
