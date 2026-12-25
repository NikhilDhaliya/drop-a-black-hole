import test from 'node:test'; import assert from 'node:assert/strict';
import { casesOf, fromAddress, toAddress } from '../src/address.ts'; import { EXPERIMENTS } from '../src/physics/experiments.ts';
const known = { places: ['solar', 'sgr-a', 'galaxy'], runs: EXPERIMENTS, shows: [{ id: 'fall', needs: [{ id: 'mass', label: '', kind: 'range', min: 3, max: 1e10, value: 4.3e6, unit: 'Suns' }, { id: 'view', label: '', kind: 'choice', value: 'ride', options: [{ label: '', value: 'ride' }, { label: '', value: 'far' }] }] }] };
const round = (v) => assert.deepEqual(fromAddress(toAddress(v, known), known), v);
test('a view goes into an address and comes back the same', () => {
  round({}); round({ place: 'sgr-a' }); round({ place: 'galaxy' }); round({ age: 12.2985e9, mass: 1.5, sky: 'earth' }); round({ show: { id: 'fall', at: 0.4321, set: { mass: 10, view: 'far' } } });
  round({ place: 'sgr-a', run: { id: 'hole', set: { distance: 3 } } }); assert.equal(toAddress({}, known), ''); assert.equal(toAddress({ place: 'solar' }, known), '');
  assert.equal(toAddress({ show: { id: 'fall', at: 0.5, set: { mass: 4.3e6, view: 'ride' } } }, known), '#show=fall&at=0.5', 'what is usual stays out');
});
test('a broken or evil address does no harm', () => {
  for (const h of ['#', '#show=nova', '#place=<script>', '#try=__proto__', '#age=abc', '#mass=', '#sky=../../x', '#%E0%A4%A', '#&&&===']) assert.deepEqual(fromAddress(h, known), {}, h);
  assert.deepEqual(fromAddress('#show=fall&mass=1e99&view=up&at=7', known), { show: { id: 'fall', at: 1, set: { mass: 1e10 } } }); assert.deepEqual(fromAddress('#mass=5000&age=-4', known), { mass: 100, age: 0 });
});
test('a link to a real case opens that case, also what has no dial', () => {
  const show = { id: 'merge', needs: [{ id: 'm1', label: '', kind: 'range', min: 1, max: 300, value: 36, unit: 'Suns' }], more: [{ id: 'angle', label: '', kind: 'range', min: 5, max: 90, value: 60, unit: '°' }], presets: [{ set: { event: 'first', wa: 0, m1: 36 } }, { set: { event: 'stars', wa: -0.62, kind: 'stars', m1: 1.5 } }] };
  const k = { places: [], runs: [], shows: [{ ...show, cases: casesOf(show) }] }, back = (set) => fromAddress(toAddress({ show: { id: 'merge', at: 0, set } }, k), k).show.set;
  assert.deepEqual(back({ event: 'stars', wa: -0.62, kind: 'stars', m1: 1.5, angle: 18 }), { event: 'stars', wa: -0.62, kind: 'stars', m1: 1.5, angle: 18 }); assert.deepEqual(back({ event: 'first', wa: 0, m1: 36, angle: 60 }), {}); assert.deepEqual(fromAddress('#show=merge&event=evil&wa=9', k).show.set, {});
});

test('a system that was built by hand goes through the address unchanged', () => {
  const known = { places: ['solar', 'sirius'], runs: [], shows: [] }, bodies = 'sun_0_0_0_0_0_0*own-1_1.2_0.00001_-3e-7_0_6.1_0_1_0.000003_0.00004_0_0_4_4f8fd0__Señora’s world';
  const url = toAddress({ place: 'sirius', bodies, gravity: 2 }, known), back = fromAddress(url, known); assert.equal(back.bodies, bodies); assert.equal(back.gravity, 2); assert.equal(back.place, 'sirius'); assert.ok(!/[ <>"]/.test(url)); assert.equal(fromAddress(`#bodies=${'x'.repeat(13000)}`, known).bodies, undefined);
});
