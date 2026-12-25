import assert from 'node:assert/strict';
import test from 'node:test';
import { flight, hit, MT } from '../src/physics/impact.ts';

const near = (a, b, part, what) => assert.ok(Math.abs(a / b - 1) <= part, `${what}: ${a} instead of ${b}`);
const R = 200e3; // table 6 of the paper: everything 200 km from the place. Its debris and its years are a little off its own equations (47) and (3), which are used here.
const iron = hit({ size: 40, speed: 20, density: 8000, angle: 45, ground: 2500 }), ries = hit({ size: 1750, speed: 20, density: 2700, angle: 45, ground: 2750 }), big = hit({ size: 18000, speed: 20, density: 2700, angle: 45, ground: 2750 });

test('the 40 m iron of table 6', () => {
  near(iron.speed, 10, 0.06, 'half its speed is lost'); near(iron.given, 1.3e16, 0.2, 'energy'); near(iron.crater.width, 1200, 0.05, 'crater'); assert.ok(iron.crater.simple); assert.equal(iron.fireball, 0);
  near(iron.quake, 4.9, 0.02, 'quake'); near(iron.push(R), 400, 0.15, 'pressure'); near(iron.wind(R), 0.96, 0.15, 'wind'); assert.equal(iron.debris(R), 0);
});
test('the 1.75 km stone of table 6', () => {
  near(ries.energy, 1.5e21, 0.02, 'energy'); near(ries.every, 2.1e6, 0.15, 'how often'); near(ries.crater.width, 23700, 0.02, 'crater'); near(ries.fireball, 23000, 0.02, 'fireball'); near(ries.bright, 1.2, 0.05, 'brightest'); near(ries.heat(R), 14.8e6, 0.03, 'heat'); near(ries.glows, 300, 0.05, 'glows');
  near(ries.quake, 8.3, 0.01, 'quake'); near(flight(R), 206, 0.01, 'flight'); near(ries.debris(R), 0.09, 0.12, 'debris'); near(ries.push(R), 0.8e5, 0.03, 'pressure'); near(ries.wind(R), 145, 0.03, 'wind');
  assert.ok(ries.reach.burns > R && ries.reach.windows > R && ries.reach.trees > R);
});
test('the 18 km stone of table 6', () => {
  near(big.energy, 1.65e24, 0.02, 'energy'); near(big.every, 4.6e8, 0.25, 'how often'); near(big.crater.width, 186e3, 0.02, 'crater'); near(big.fireball, 236e3, 0.01, 'fireball'); near(big.quake, 10.4, 0.01, 'quake'); near(big.debris(R), 137, 0.16, 'debris'); assert.ok(big.push(R) > 77e5 && big.push(R) < 1.8 * 77e5); // so close to so large a hit the table is lower than its own equation (54): 77 bar, not 131
});
test('the 75 m stone of the text bursts like Tunguska', () => {
  const h = hit({ size: 75, speed: 17, density: 2000, angle: 45 }); near(h.breaks, 66000, 0.08, 'breaks'); near(h.burst, 5000, 0.35, 'bursts'); near(h.reach.trees, 15000, 0.4, 'trees down'); near(h.every, 900, 0.3, 'how often'); assert.equal(h.crater, null);
});
test('Chelyabinsk, 15 February 2013: 0.5 megatons, 27 to 33 km up, windows broken as far as 120 km away (measured)', () => {
  const h = hit({ size: 19, speed: 19, density: 3300, angle: 18 }); near(h.megatons, 0.5, 0.15, 'energy'); assert.ok(h.burst > 27e3 && h.burst < 33e3, String(h.burst)); assert.ok(h.reach.panes > 50e3 && h.reach.panes < 180e3, String(h.reach.panes)); assert.equal(h.reach.windows, 0);
});
test('Meteor Crater, Arizona: 1.2 km wide', () => { near(hit({ size: 45, speed: 12.8, density: 7800, angle: 45, ground: 2500 }).crater.width, 1186, 0.12, 'crater'); });
test('the blast does not jump where the bomb tests end', () => { const a = hit({ size: 52.4, speed: 17, density: 2700, angle: 35 }); let was = a.push(1); for (let r = 100; r < 2e5; r *= 1.1) { const p = a.push(r); assert.ok(p <= was * 1.6, `${r}`); was = p; } });
test('nothing breaks at the ends of the dials', () => {
  for (const size of [5, 19, 60, 300, 999, 1001, 1e4, 1e5]) for (const speed of [11.2, 20, 72]) for (const density of [1000, 3000, 7800]) for (const angle of [10, 45, 90]) {
    const h = hit({ size, speed, density, angle }), all = [h.energy, h.given, h.speed, h.burst, h.breaks, h.fireball, h.glows, h.quake, h.every, h.push(1e4), h.heat(1e5), h.shake(1e5), ...Object.values(h.reach), h.crater?.width ?? 0, h.crater?.depth ?? 0];
    assert.ok(all.every((x) => Number.isFinite(x) && x >= (x === h.shake(1e5) || x === h.quake ? -20 : 0)), JSON.stringify({ size, speed, density, angle, all })); assert.ok(h.speed <= speed + 1e-9); assert.equal(h.crater === null, h.burst > 0); assert.ok(h.given <= h.energy * 1.0001 && h.given / MT >= 0);
  }
});
