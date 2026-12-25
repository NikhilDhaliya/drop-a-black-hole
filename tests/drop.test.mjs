import test from 'node:test';
import assert from 'node:assert/strict';
import { CROUCH, GROUNDS, HOLD, LONG, RISE, factsAt, flight, ground, heightAt, landings, leap, makeDrop, nice, nowOf, steady } from '../src/physics/drop.ts';

const near = (a, b, by, what) => assert.ok(Math.abs(a - b) <= by, `${what}: ${a}, expected ${b} ± ${by}`), LIGHT = 299_792_458;
test('without air: the school formula, and a feather falls like a person', () => {
  for (const w of GROUNDS) if (w.id !== 'neutron') for (const h of [10, 1000, 3000]) { const f = flight(w, 'person', h, false), T = Math.sqrt(2 * h / w.g); near(f.seconds, T, 1e-9 * T, w.id); near(f.speed, w.g * T, 1e-6 * f.speed, w.id); near(f.height(T / 2), h * 0.75, 1e-6 * h, 'half the time, a quarter of the way'); assert.equal(flight(w, 'feather', h, false).seconds, f.seconds); }
  near(flight(ground('earth'), 'person', 1000, false).seconds, 14.3, 0.05, 'Earth'); near(flight(ground('moon'), 'person', 1000, false).seconds, 35.1, 0.1, 'the Moon');
});
test('with air: the steady speed is reached, and next to no air changes next to nothing', () => {
  near(steady(ground('earth'), 'person'), 54, 1e-9, 'a person'); near(steady(ground('earth'), 'feather'), 1, 1e-9, 'a feather'); near(flight(ground('earth'), 'person', 3000, true).speed, 54, 0.6, 'at the end, a little more because the air above is thinner'); near(flight(ground('venus'), 'person', 1000, true).speed, steady(ground('venus'), 'person'), 0.02, 'Venus');
  // the known answer for air that is equally thick everywhere: h = (v² / g) ln cosh(g t / v)
  const w = { ...ground('earth'), thin: 1e12 }, v = steady(w, 'person'), T = flight(w, 'person', 1000, true).seconds; near((v * v / w.g) * Math.log(Math.cosh(w.g * T / v)), 1000, 0.5, 'the exact formula');
  const thin = { ...ground('earth'), air: 1e-9 }; near(flight(thin, 'person', 1000, true).seconds, flight(thin, 'person', 1000, false).seconds, 1e-3, 'next to no air'); for (const q of GROUNDS) assert.ok(flight(q, 'person', 1000, true).seconds >= flight(q, 'person', 1000, false).seconds - 1e-3, q.id);
  // a feather on Venus sinks so slowly that a formula takes over: the time must be the sum of h / speed all the way down
  { const v = ground('venus'), f = flight(v, 'feather', 3000, true), H = 2 * v.thin; near(f.seconds, (H / steady(v, 'feather')) * (1 - Math.exp(-3000 / H)), 5, 'a feather, 3 km, Venus'); assert.ok(f.seconds > 6 * 3600); let last = 3000; for (let i = 1; i <= 400; i++) { const h = f.height((i / 400) * f.seconds); assert.ok(h < last && last - h < 12); last = h; } assert.equal(landings(makeDrop('feather', 3000, true)).at(-1).text.split(':')[0], 'Venus'); }
  const order = landings(makeDrop('person', 1000, true)).map((e) => e.text.split(':')[0]); assert.equal(order.at(-1), 'Venus'); assert.equal(order.at(-2), 'Titan');
});
test('a neutron star: Einstein, and Newton where it is weak', () => {
  const f = flight(ground('neutron'), 'person', 1000, false); near(f.speed / LIGHT, 0.178, 0.004, 'speed'); assert.ok(f.seconds > 3e-5 && f.seconds < 5e-5); const low = flight(ground('neutron'), 'person', 10, false); near(low.seconds, Math.sqrt(20 / ground('neutron').g), 0.03 * low.seconds, 'from 10 m the simple formula holds'); assert.equal(f.height(1), 0); near(f.height(0), 1000, 1e-3, 'at the start');
});
test('jumps: 45 cm on Earth, higher where the pull is weak, none on Jupiter', () => {
  const d = makeDrop('jump', 1000, false), top = (id) => d.flights.find((f) => f.world.id === id).top; near(top('earth'), RISE, 1e-9, 'Earth'); near(top('moon'), 4.73, 0.02, 'the Moon'); assert.equal(leap(ground('jupiter').g), 0); assert.ok(top('pluto') > 12 && top('pluto') < 14); assert.ok(leap(ground('pluto').g) < Math.sqrt(2 * 9.78 * (RISE + CROUCH)));
  const i = GROUNDS.findIndex((w) => w.id === 'earth'); let up = 0; for (let t = 0; t < d.span; t += 0.01) { const h = heightAt(d, i, t); assert.ok(h >= 0 && h <= RISE + 1e-9); if (h > 0.4) up++; } assert.ok(up > 20, 'again and again'); assert.ok(HOLD.jump > HOLD.person);
});
test('every setting: the story ends when all are down, and the words hold together', () => {
  for (const what of ['person', 'feather', 'jump']) for (const h of [10, 137, 3000]) for (const air of [true, false]) {
    const d = makeDrop(what, h, air); assert.ok(d.span / d.pace <= LONG + 1e-6 && d.pace >= 1 && d.span > d.longest); assert.ok(d.longest / d.step <= 140, `${what} ${h} ${air}: ${d.longest / d.step} dots`); assert.equal(nice(d.step), d.step);
    for (let k = 0; k <= 60; k++) { const t = (k / 60) * d.span; assert.ok(!/NaN|undefined|Infinity/.test(nowOf(d, t) + JSON.stringify(factsAt(d, t)))); d.flights.forEach((_, i) => assert.ok(Number.isFinite(heightAt(d, i, t)))); }
    assert.equal(landings(d).length, what === 'jump' ? 0 : GROUNDS.length);
  }
});
