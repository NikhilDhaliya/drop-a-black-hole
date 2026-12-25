import test from 'node:test';
import assert from 'node:assert/strict';
import { GROUP, GROWN, LY_KM, NEAREST, PATHS, PLACE, SECONDS, SHELLS, SPOT, THINGS, drawn, factsAt, groupPlaces, long, lookAt, spotIn, when, wide } from '../src/physics/sizes.ts';
import { makeCosmos } from '../src/physics/cosmos.ts';

const AU = 149_597_870.7, by = Object.fromEntries(THINGS.map((t) => [t.id, t]));
test('every thing is larger than the one before, by its true width and by what is drawn', () => {
  for (let i = 1; i < THINGS.length; i++) { assert.ok(THINGS[i].r > THINGS[i - 1].r, THINGS[i].id); assert.ok(drawn(THINGS[i]) > drawn(THINGS[i - 1]), `${THINGS[i].id} drawn`); assert.ok(PLACE[i] - drawn(THINGS[i]) > PLACE[i - 1] + drawn(THINGS[i - 1]), `${THINGS[i].id} does not touch its neighbour`); }
});
test('what the sentences say is true', () => {
  assert.ok(384_399 * 2 < 2 * by.sun.r && 405_500 < by.sun.r, 'the path of the Moon fits inside the Sun');
  assert.ok(by.sgra.r < 0.3075 * AU, 'the hole of the Milky Way fits inside the path of Mercury'); assert.ok(by.betelgeuse.r > 1.666 * AU && by.betelgeuse.r < 4.95 * AU, 'Betelgeuse: past Mars, not Jupiter'); assert.ok(by.vycma.r > 5.46 * AU, 'VY Canis Majoris: past Jupiter');
  assert.ok(Math.abs(by.proxima.r / by.jupiter.r - 1.6) < 0.05); assert.ok(Math.abs(by.jupiter.r / by.earth.r - 11) < 0.1); assert.ok(Math.abs(by.moon.r / by.earth.r - 0.27) < 0.01); assert.ok(by.siriusb.r < by.earth.r); assert.ok(Math.abs(by.voyager.r / 299792.458 / 86400 - 1) < 0.01, 'light needs a day');
  assert.ok(SPOT > 2.59 && SPOT < 2.61);
});
test('widths in words belong to the numbers', () => {
  const unit = { km: 1, 'million km': 1e6, 'billion km': 1e9, 'light years': LY_KM, 'million light years': 1e6 * LY_KM, 'billion light years': 1e9 * LY_KM };
  for (const t of THINGS) { const m = wide(t).match(/([\d.,]+) ((?:million |billion )?(?:km|light years))/); assert.ok(m, wide(t)); const km = Number(m[1].replace(/,/g, '')) * unit[m[2]]; assert.ok(Math.abs(km / (2 * t.r) - 1) < 0.05, `${t.id}: ${wide(t)}`); }
});
test('the camera goes smoothly, only outwards, and stops at every thing', () => {
  let last = lookAt(0); for (let i = 1; i <= 20000; i++) { const q = lookAt(i / 20000); assert.ok(q.scale >= last.scale * 0.999999 && q.scale / last.scale < 1.03 && q.x >= last.x, `at ${i / 20000}`); last = q; }
  THINGS.forEach((t, i) => { const q = lookAt(when(i) + 0.5 / SECONDS); assert.equal(q.i, i); assert.ok(Math.abs(q.scale / drawn(t) - 1) < 1e-9 && Math.abs(q.x - PLACE[i]) <= 1e-9 * drawn(t)); });
});
test('facts: Earths in a row and inside, light time, the pea', () => {
  const at = (id, ruler = 'earth') => Object.fromEntries(factsAt(THINGS.findIndex((t) => t.id === id), ruler).map((f) => [f.label, f.value]));
  assert.equal(at('sun')['Next to Earth'], '109 Earths in a row'); assert.match(at('sun')['Room inside'], /1\.3 million/); assert.equal(at('sun')['Light crosses it in'], '4.6 seconds'); assert.match(at('sun')['If Earth were a pea, 8 mm wide'], /87 cm/); assert.equal(at('earth')['Next to Earth'], 'The very same');
  for (const t of THINGS) for (const r of ['earth', 'sun', 'path']) for (const f of factsAt(THINGS.indexOf(t), r)) assert.ok(f.label && f.value && !/NaN|undefined|no end/.test(f.label + f.value + (f.note ?? '')), `${t.id} ${r} ${f.label}: ${f.value}`);
  assert.equal(long(1e-6), '1 mm'); assert.equal(long(0.5), '500 m');
});
test('the nearest stars and the Local Group stand where they are', () => {
  assert.ok(NEAREST.every(([, , ly]) => ly > 4.2 && ly < 12)); const apart = (a, b) => Math.hypot(...a.map((x, i) => x - b[i]));
  const [abA, prox] = NEAREST; assert.ok(apart(spotIn(...abA.slice(0, 3)), spotIn(...prox.slice(0, 3))) < 0.25, 'Proxima belongs to Alpha Centauri');
  const g = groupPlaces(), find = (n) => g.find((x) => x.name === n).at; assert.ok(Math.abs(apart(find('The Milky Way'), find('Andromeda')) - 2.55e6) < 5e4); const m33 = apart(find('Andromeda'), find('Triangulum')); assert.ok(m33 > 6e5 && m33 < 8.5e5, `Andromeda to Triangulum ${m33}`);
  assert.ok(g.every((x) => Math.hypot(...x.at) < 4.7e6), 'all of them inside the ring'); assert.equal(GROUP.length + 1, 28); assert.equal(PATHS.length, 8);
});
test('the size of all that can be seen and its layers agree with the Big Bang show', () => {
  const u = makeCosmos({}); assert.ok(Math.abs(u.edge(u.today).seen / 1e9 - by.all.r / LY_KM / 1e9) < 0.1); assert.ok(Math.abs(u.growth(u.today) - GROWN) < 1e-3);
  for (const s of SHELLS.slice(1)) { const q = u.seen({ z: s.z }); assert.ok(Math.abs(q.now / 1e9 - s.gly) < 0.1 && Math.abs(q.lookback / 1e9 - s.ago) < 0.06, `z ${s.z}`); }
});
