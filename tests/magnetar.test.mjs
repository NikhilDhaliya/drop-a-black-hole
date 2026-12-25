import test from 'node:test';
import assert from 'node:assert/strict';
import { AU, END, STAR, atDistance, distance, dose, edgeOfTurning, eventsOf, eye, factsAt, fieldAt, flashJ, flux, hull, looks, makeRide, marks, quakeAt, reach, stretch, surfaceHeat } from '../src/physics/magnetar.ts';

const near = (a, b, by, what) => assert.ok(Math.abs(a - b) <= by, `${what}: ${a}, expected ${b} ± ${by}`);
const best = { field: 2e11, light: 6e28, period: 7.5, quake: true }, weak = { field: 1.6e8, light: 6.4e24, period: 0.237, quake: true };
test('the known landmarks', () => {
  near(reach(best, 2.35e5) / 1e3, 1000, 200, 'atoms, km'); near(reach(best, 0.03) / 384_400e3, 0.5, 0.12, 'bank cards, half way to the Moon'); near(edgeOfTurning(best) / 1e3, 358_000, 1000, 'light cylinder'); near(fieldAt(best, 2 * STAR.R), best.field / 8, 1, 'eight times less at twice the distance');
  near(flux(best, Math.sqrt(best.light / (4 * Math.PI * 1361))), 1361, 1e-6, 'sunlight'); near(hull({ light: 3.828e26 }, AU), 278, 2, 'a black ball where Earth is, kelvin'); near(stretch(6.371e6) * 9.81, (2 * STAR.GM * 1.8) / 6.371e6 ** 3, 1e-12, 'stretch'); assert.ok(surfaceHeat(best) > 2e6 && surfaceHeat(best) < 5e6);
  near(flashJ(best) / 3.828e26 / 3.156e7, 56_000, 3000, 'years of sunlight'); near(dose(best, 20.5 * AU), 5, 0.1, 'one second is deadly');
});
test('to the eye: the Sun at Earth’s distance would be the Sun', () => { const sun = { light: 4 * Math.PI * STAR.R ** 2 * 5.670374e-8 * 5772 ** 4 }; near(looks(sun, (AU * STAR.R) / 6.957e8), -26.74, 0.01, 'magnitude'); assert.match(eye(-12.7), /full Moon/); assert.match(eye(-26.7), /Sun/); });
test('the X-rays come first, then the magnetism, then gravity', () => { const r = Object.fromEntries(marks(best).map((m) => [m.id, m.r])); assert.ok(r.hour > r.second && r.second > r.steel && r.steel > r.card && r.card > r.atoms && r.atoms > r.torn); assert.ok(reach(weak, 0.03) > edgeOfTurning(weak)); near(fieldAt(weak, reach(weak, 0.03)), 0.03, 1e-9, 'beyond the edge the field and its reach still agree'); });
test('the way in: always closer, and every event at its place', () => {
  for (const m of [best, weak, { ...best, field: 1e8 }, { ...best, field: 1e10, light: 1.7e27 }]) { const ride = makeRide(m); let last = Infinity; for (let i = 0; i <= 500; i++) { const r = distance(ride, i / 500); assert.ok(r <= last); last = r; for (const f of factsAt(ride, i / 500)) assert.ok(!/NaN|undefined|Infinity|no end/.test(f.label + f.value + (f.note ?? '')), JSON.stringify(f)); } near(last, END, 1, 'the end');
    for (const q of ride.marks) near(distance(ride, atDistance(ride, q.r)) / q.r, 1, 1e-6, q.id); const e = eventsOf(ride); for (let i = 1; i < e.length; i++) assert.ok(e[i].at >= e[i - 1].at); assert.ok(e.every((q) => q.at >= 0 && q.at <= 1)); }
});
test('only magnetars have quakes', () => { assert.equal(makeRide(weak).quakes, false); const ride = makeRide(best); assert.equal(quakeAt(ride, 0.8), -1); near(quakeAt(ride, 0.98), 400, 1, 'seconds at the end'); assert.equal(makeRide({ ...best, quake: false }).quakes, false); });
