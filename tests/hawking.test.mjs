// A leaking black hole, held against Page, MacGibbon and others. Sources: docs/credits-hawking.md
import test from 'node:test';
import assert from 'node:assert/strict';
import { balance, energyScale, eventsOf, factsAt, gammas, holeAt, LAST, leftAt, lifeOf, lightThrough, look, losses, massAt, massForPower, massOfHeat, parts, placeOfLeft, PLANCK_KG, power, radius, shrinksIn, skyFeeds, SKY_T, temperature } from '../src/physics/hawking.ts';

const near = (got, want, tol, what) => assert.ok(Math.abs(got / want - 1) <= tol, `${what}: ${got}, wanted ${want} within ${tol * 100}%`);
const SUN = 1.98841e30, YEAR = 31557600, RATE = (1.054571817e-34 * 299792458 ** 4) / 6.6743e-11 ** 2;
const share = (kg, kind) => losses(kg).kinds.find((k) => k.kind === kind)?.share ?? 0;

test('heat and size', () => {
  near(temperature(SUN), 6.17e-8, 1e-3, 'one Sun'); near(energyScale(1e10), 1.058, 1e-3, 'Ukwatta et al. 2016 eq. 3'); near(radius(SUN), 2953.3, 1e-4, 'size'); near(massOfHeat(temperature(5e11)), 5e11, 1e-12, 'back');
});

test('what a hole sends out: Page 1976', () => {
  // three kinds of light neutrinos count here, two in 1976, so add up per state
  const big = losses(SUN); near(big.alpha, 3.7474e-5, 5e-4, 'only light and gravity waves (Page 2013)'); near(share(SUN, 'light'), 3.3638 / 3.7474, 1e-3, 'light');
  const mid = losses(1e18); near(mid.alpha * (share(1e18, 'light') + share(1e18, 'gravity waves') + (share(1e18, 'neutrinos') * 4) / 6), 2.011e-4, 2e-3, 'Page: 2.011e-4 with his four kinds'); near(lifeOf(SUN) / YEAR, 1.159e67, 1e-3, 'life of one Sun, Page 2013 eq. 4');
  // with electrons, 5e11 to 1e14 kg... Page: 3.6e-4, 45% electrons, 45% neutrinos, 9% light, 1% gravity waves
  const e = losses(5e12), two = e.alpha * (1 - share(5e12, 'neutrinos') / 3); near(two, 3.6e-4, 0.03, 'with electrons'); near((e.alpha * share(5e12, 'electrons')) / two, 0.45, 0.03, 'electrons'); near((e.alpha * share(5e12, 'light')) / two, 0.09, 0.05, 'light');
  near(power(1e18) * 1e7, 3.458e46 / 1e42 * (mid.alpha / 2.011e-4), 2e-3, 'and in watts, his eq. 29');
});

test('hot holes: MacGibbon, Ukwatta et al. 2016', () => {
  near(losses(1.058e10 / 1000).alpha * RATE, 8.0e17, 0.01, 'all known particles, their eq. 19'); near(losses(1.058e10 / 50).alpha * RATE, 8.0e17, 0.08, '50 GeV: they switch particles on at once'); near(losses(1.058e10).alpha * RATE, 6.6e17, 0.12, '1 GeV');
  near(massAt(1), 1.3e6, 0.04, 'one second left, eq. 20'); near(energyScale(massAt(1)) / 1000, 7.8, 0.02, 'TeV, eq. 21'); near(lifeOf(1.058e10 / 5000), 480 / 125, 0.05, 'eq. 22');
  const now = massAt(13.787e9 * YEAR); assert.ok(now > 4.96e11 && now < 5.4e11, `ends today: ${now} kg; published 5.0 to 5.3e11`);
});

test('mass against time: the table is the sum of the rate', () => {
  for (const kg of [1, 1e4, 1e6, 3e8, 1e10, 2e11, 5e11, 1e13, 1e17, 1e22, 1e24, 1e27, SUN]) {
    near(massAt(lifeOf(kg)), kg, 1e-5, 'there and back'); const h = 1e-3, rate = (kg * 2 * h) / (lifeOf(kg * (1 + h)) - lifeOf(kg * (1 - h))); near(rate, (losses(kg).alpha * RATE) / kg ** 2, 0.02, `rate at ${kg}`);
  }
  assert.equal(massAt(0), 0); let last = Infinity; for (let x = 0; x <= 1; x += 0.001) { const m = massAt(leftAt(1e12, x)); assert.ok(m < last); last = m; }
  near(leftAt(5e11, 1), LAST, 1e-9, 'end'); near(placeOfLeft(5e11, leftAt(5e11, 0.3)), 0.3, 1e-9, 'place');
});

test('the sky feeds heavy holes', () => {
  near(skyFeeds(SUN), 27 * Math.PI * 1476.625 ** 2 * 4 * 5.670374e-8 * SKY_T ** 4, 0.01, 'a big hole is a black disc');
  // at the same temperature a hole takes in as much light as it gives
  const m = massOfHeat(SKY_T); near(skyFeeds(m), power(m) * share(m, 'light'), 0.02, 'balance of light alone'); near(m, 4.5e22, 0.01, 'that mass');
  const b = balance(); assert.ok(b > m && b < 1.2 * m, `${b}: a little heavier, for gravity waves and neutrinos also leave`); assert.ok(holeAt(7.35e22).grows && !holeAt(4e22).grows, 'a hole like the Moon still grows');
  near(shrinksIn(SUN) / 1e9, 17.48 * Math.log((SUN / b) * (0.6847 / 0.3153) ** (1 / 3) * 2 ** (2 / 3)) - 13.8, 0.02, 'one Sun: billions of years until the sky is cold enough'); assert.equal(shrinksIn(1e20), 0);
  near(lightThrough(0.01) / lightThrough(0.02), 0.25, 1e-3, 'long waves pass by');
});

test('the look', () => {
  const v = look(massAt(1)); assert.equal(v.band, 'gamma rays'); assert.ok(v.eye < 1e-30 && v.level > 0.85 && v.level < 1); assert.equal(look(2e19).band, 'visible light'); assert.equal(look(SUN).band, 'radio waves');
  for (const kg of [1e-3, 1e6, 1e12, 1e18, 2e19, 1e20, 3e20, 1e22, SUN, 1e40]) { const l = look(kg); for (const c of [...l.rgb, l.eye, l.luminous, l.level]) assert.ok(Number.isFinite(c) && c >= 0, `${kg} ${JSON.stringify(l)}`); near(Math.max(...l.rgb), 1, 1e-9, 'brightest channel'); }
  assert.ok(look(1.5e20).rgb[0] === 1 && look(1e19).rgb[2] === 1, 'red when cool, blue when hot');
  near(massForPower(3.828e26), 1.37e4, 0.02, 'as strong as the Sun'); // gamma rays: rate and sum over the last second against the fit of Bugaev et al. (eq. 42): 2.6e30 above 1 GeV
  near(gammas(0.01) / gammas(1), 10, 0.05, 'grows as one over the root of the time left'); let s = 0; for (let i = 0; i < 400; i++) { const u = (i + 0.5) / 400; s += gammas(u * u) * 2 * u / 400; } assert.ok(s > 2.6e30 / 2 && s < 2.6e30 * 2, `${s}`);
});

test('words', () => {
  for (const kg of [1e-9, 1e-3, 1, 1e6, 5e11, 1e15, 2e19, 4e22, 1e23, SUN, 1e9 * SUN]) for (const f of factsAt(kg)) assert.ok(f.label && f.value && !/NaN|undefined|Infinity/.test(f.value + (f.note ?? '')), `${kg} ${JSON.stringify(f)}`);
  assert.equal(factsAt(PLANCK_KG / 2)[0].sure, 'unknown');
  for (const kg of [10, 5e11, 1e23, SUN]) { const e = eventsOf(kg); assert.ok(e.length >= 2); let l = Infinity; for (const x of e) { assert.ok(x.left <= l && /^[A-Z].*\.$/.test(x.text) && !/NaN|undefined/.test(x.text), x.text); l = x.left; } assert.equal(e.at(-1).sure, 'unknown'); }
  for (const p of parts()) assert.ok(['measured', 'predicted', 'unknown'].includes(p.sure));
  let t = performance.now(); for (let i = 0; i < 2000; i++) holeAt(1e6 * 1.01 ** i); const a = (performance.now() - t) / 2; t = performance.now(); for (let i = 0; i < 2000; i++) look(1e6 * 1.01 ** i); const b = (performance.now() - t) / 2; t = performance.now(); for (let i = 0; i < 1e5; i++) massAt(1.001 ** i); console.log(`holeAt ${a.toFixed(1)}, look ${b.toFixed(1)}, massAt ${((performance.now() - t) / 100).toFixed(2)} microseconds`);
});

test('one Earth is not "1 Earths", and a tenth of a millimetre is not 108,000 millionths of one', () => {
  const v = (kg, label) => factsAt(kg).find((f) => f.label === label).value;
  assert.equal(v(5.9722e24, 'Mass'), '1 Earth'); assert.equal(v(SUN, 'Mass'), '1 Sun'); assert.match(v(7.3e22, 'Mass'), /^0\.012 Earths$/);
  assert.equal(v(7.3e22, 'Middle to edge'), '0.108 mm'); assert.match(eventsOf(5.9722e24)[0].text, /^A black hole of 1 Earth, 8\.87 mm/);
  for (let kg = 1; kg < 1e38; kg *= 1.7) assert.ok(!/\d{2},000 millionths of a mm|(?<![\d.])1 (Earths|Suns)\b/.test(JSON.stringify(factsAt(kg))), JSON.stringify(factsAt(kg).slice(0, 2)));
});
