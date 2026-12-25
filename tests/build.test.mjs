// Worlds that the visitor adds: what they are, where they go, and whether the page's warnings are true. The page's own gravity is the judge.
import test from 'node:test';
import assert from 'node:assert/strict';
import { World, mainStar, solarSystem, rocheDistance } from '../src/physics/world.ts';
import { orbitOf } from '../src/physics/facts.ts';
import { add, called, clean, EARTH, forecast, JUPITER, lasting, matter, MOST, pack, trouble, unpack, usualSize, WEIGHTS, weigh } from '../src/physics/build.ts';
import { PLACES } from '../src/physics/places.ts';

const AU_KM = 149597870.7, now = Date.UTC(2026, 11, 25), near = (a, b, part, what) => assert.ok(Math.abs(a / b - 1) < part, `${what ?? ''} ${a} instead of ${b}`);
const ours = () => new World(solarSystem(now), 0);
const only = (...ids) => new World(solarSystem(now).filter((b) => ids.includes(b.id)), 0);

test('sizes are those of real worlds of that weight', () => {
  near(usualSize(EARTH) * AU_KM, 6371, 0.02, 'Earth'); near(usualSize(0.815 * EARTH) * AU_KM, 6052, 0.02, 'Venus'); near(usualSize(0.107 * EARTH) * AU_KM, 3390, 0.06, 'Mars'); near(usualSize(0.0123 * EARTH) * AU_KM, 1737, 0.1, 'Moon');
  near(usualSize(17.15 * EARTH) * AU_KM, 24622, 0.15, 'Neptune'); near(usualSize(JUPITER) * AU_KM, 69911, 0.001, 'Jupiter'); near(usualSize(40 * JUPITER) * AU_KM, 69911, 0.001, 'brown dwarf');
  near(matter('whitedwarf', 1.02).r * AU_KM / 6371, 0.9, 0.12, 'Sirius B, 0.0084 Suns wide'); near(matter('hole', 1).r * AU_KM, 2.953, 0.001, 'hole of one Sun'); near(matter('world', 1).L, 1, 0.02, 'the Sun'); near(matter('world', 1).T, 5772, 0.01, 'the Sun');
});

test('a world that is added goes round as Kepler says, and pushes nothing', () => {
  for (const [au, stretch] of [[0.5, 0], [2.5, 0], [2.5, 0.6], [45, 0.2]]) {
    const w = ours(), c = [...w.body('sun').vel], sum = () => w.bodies.reduce((s, b) => s.map((x, i) => x + b.m * b.vel[i]), [0, 0, 0]), before = sum();
    const b = add(w, { made: 'world', suns: EARTH, au, stretch }), o = orbitOf(w, b.id);
    near(o.a, au, 0.02, 'distance'); assert.ok(Math.abs(o.e - stretch) < 0.02, `stretch ${o.e} instead of ${stretch}`); near(o.years, Math.sqrt(au ** 3), 0.03, 'year');
    sum().forEach((x, i) => assert.ok(Math.abs(x - before[i] - EARTH * c[i]) < 1e-14, 'the whole gets no push')); // it comes along with the Sun, that is all
  }
  const w = ours(), m = add(w, { made: 'world', suns: 0.01 * EARTH, au: 2e5 / AU_KM, around: 'mars' }), o = orbitOf(w, m.id); assert.equal(m.kind, 'moon'); assert.equal(m.parent, 'mars'); near(o.a, 2e5 / AU_KM, 0.01, 'moon'); w.advance(1); near(orbitOf(w, m.id).a, 2e5 / AU_KM, 0.05, 'moon after a year');
  const two = only('sun'), s = add(two, { made: 'world', suns: 1, au: 10 }), gap = () => Math.hypot(...s.pos.map((x, k) => two.body(s.id).pos[k] - two.body('sun').pos[k])); near(gap(), 10, 0.001, 'second star'); const from = [...two.body(s.id).pos]; two.advance(Math.sqrt(1000 / 2) / 2); near(gap(), 10, 0.001, 'half a turn later'); two.advance(Math.sqrt(1000 / 2) / 2); assert.ok(Math.hypot(...from.map((x, k) => two.body(s.id).pos[k] - x)) < 0.2, 'one turn of two Suns takes the root of a cubed, halved');
});

test('it is put where there is room', () => {
  const w = ours(), e = w.body('earth'); for (let i = 0; i < 6; i++) { const b = add(w, { made: 'world', suns: EARTH, au: 1 }); assert.ok(Math.hypot(...b.pos.map((x, k) => x - e.pos[k])) > 0.3, 'not on top of Earth'); }
  assert.equal(new Set(w.bodies.map((b) => b.id)).size, w.bodies.length); assert.equal(new Set(w.bodies.map((b) => b.name)).size, w.bodies.length);
  assert.equal(add(w, { made: 'world', suns: EARTH, au: 7, name: 'earth' }).name, 'earth 2');
  while (add(w, { made: 'world', suns: EARTH, au: 3 + w.bodies.length })); assert.equal(w.bodies.length, MOST); assert.ok(forecast(w, { made: 'world', suns: EARTH, au: 3 }).no);
});

test('which planets last beside a second star: the numbers of Holman and Wiegert', () => {
  near(lasting(1, 1, 1, 0)[0], 0.27, 0.03); near(lasting(1, 1, 1, 0.5)[0], 0.12, 0.05); near(lasting(1, 1, 1, 0)[1], 2.39, 0.01); near(lasting(1, 1, 1, 0.5)[1], 3.6, 0.01);
});

/** How far a world strays from where it started, as a part of its distance, or Infinity if it is lost. */
const strays = (w, id, years, steps = 40) => { const a0 = orbitOf(w, id).a; let most = 0; for (let i = 0; i < steps; i++) { w.advance(years / steps); const o = w.body(id) && orbitOf(w, id); if (!o?.bound) return Infinity; most = Math.max(most, Math.abs(o.a / a0 - 1)); } return most; };
test('the warnings come true: a second star', () => {
  const run = (id, au, suns = 1) => { const w = only('sun', id); add(w, { made: 'world', suns, au, angle: 0 }); let least = Infinity, most = 0; for (let i = 0; i < 300; i++) { w.advance(20); const b = w.body(id), s = w.body('sun'); if (!b) return Infinity; const d = Math.hypot(...b.pos.map((x, k) => x - s.pos[k])); least = Math.min(least, d); most = Math.max(most, d); } return most / least; }; // over 6000 years
  const warned = (id, au, suns = 1) => { const w = only('sun', id); return /throws/.test(trouble(w, w.body('sun'), matter('world', suns), au, 0)); };
  assert.ok(!warned('jupiter', 30) && run('jupiter', 30) < 1.6, 'Jupiter lives with a Sun at 30 AU'); assert.ok(warned('jupiter', 9) && run('jupiter', 9) > 5, 'and is lost with one at 9 AU');
  assert.ok(!warned('neptune', 5, 0.15) && run('neptune', 5, 0.15) < 2, 'Neptune circles the Sun and a small star'); assert.ok(warned('neptune', 14) && run('neptune', 14) > 5, 'but another Sun at 14 AU pulls it in, and then throws it out');
});
test('the warnings come true: moons', () => {
  const day = 1 / 365.25, reach = Math.cbrt(EARTH / 3); // AU
  const run = (part) => { const w = only('sun', 'earth'), m = add(w, { made: 'world', suns: 1e-3 * EARTH, au: part * reach, around: 'earth' }); let far = 0; for (let i = 0; i < 400; i++) { w.advance(15 * day); const e = w.body('earth'), b = w.body(m.id); if (!b) return Infinity; far = Math.max(far, Math.hypot(...b.pos.map((x, k) => x - e.pos[k])) / reach); } return far; };
  const says = (part) => /Too far out/.test(forecast(only('sun', 'earth'), { made: 'world', suns: 1e-3 * EARTH, au: part * reach, around: 'earth' }).text);
  assert.ok(!says(0.3) && run(0.3) < 0.5, 'a moon at 0.3 of the reach stays'); assert.ok(says(0.8) && run(0.8) > 1.5, 'one at 0.8 is lost');
});
test('the warnings come true: two planets', () => {
  const pair = (au) => { const w = only('sun', 'jupiter'); return { says: trouble(w, w.body('sun'), matter('world', JUPITER), au, 0), w }; };
  assert.match(pair(6).says, /Jupiter/); assert.equal(pair(12).says, ''); assert.match(trouble(ours(), ours().body('sun'), matter('world', EARTH), 1, 0), /Earth/); assert.equal(trouble(ours(), ours().body('sun'), matter('world', EARTH), 2.6, 0), '');
  const { w } = pair(6), b = add(w, { made: 'world', suns: JUPITER, au: 6.2 }); assert.ok(strays(w, b.id, 4000) > 0.1, 'the close one is thrown about');
  const { w: far } = pair(12), c = add(far, { made: 'world', suns: JUPITER, au: 12 }); assert.ok(strays(far, c.id, 4000) < 0.06, 'the far one stays');
});

test('every setting gives a whole sentence with real numbers', () => {
  for (const place of [null, ...PLACES.filter((p) => ['trappist-1', 'sgr-a', 'double-pulsar', 'cygnus-x1'].includes(p.id))]) {
    const w = place ? new World(place.bodies(now), 0) : ours();
    for (const made of Object.keys(WEIGHTS)) for (const t of [0, 0.2, 0.4, 0.6, 0.8, 1]) for (const au of [1e-4, 0.01, 0.3, 1, 7, 400]) for (const stretch of [0, 0.9]) for (const around of place ? [undefined] : [undefined, 'earth', 'jupiter', 'moon']) {
      const [a, b] = WEIGHTS[made], suns = a * (b / a) ** t, f = forecast(w, { made, suns, au, stretch, around }); assert.ok(!/NaN|undefined|Infinity|null|the The/.test(f.text) && /\.$/.test(f.text), f.text); assert.ok(f.text.length < 330, `${f.text.length}: ${f.text}`);
    }
  }
  assert.match(forecast(ours(), { made: 'world', suns: EARTH, au: 1.4 }).text, /Water could stay liquid/); assert.ok(forecast(ours(), { made: 'world', suns: EARTH, au: 0.004 }).no);
  assert.match(forecast(ours(), { made: 'world', suns: EARTH, au: 0.006 }).text, /tear it apart/); assert.equal(weigh(1), '1 Sun'); assert.equal(weigh(EARTH), '1 Earth'); assert.equal(weigh(JUPITER), '1 Jupiter'); assert.match(called('world', 20 * JUPITER), /brown dwarf/);
});

test('a whole system goes into a link and comes back the same', () => {
  const start = solarSystem(now), w = new World(start.map((b) => ({ ...b, pos: [...b.pos], vel: [...b.vel] })), 0); w.remove('saturn'); w.body('earth').m *= 3; add(w, { made: 'world', suns: EARTH, au: 2.5, name: 'Señora’s <b>world</b> 7' }); add(w, { made: 'hole', suns: 10, au: 60 }); add(w, { made: 'world', suns: 0.01 * EARTH, au: 0.003, around: 'mars' });
  const text = pack(w.bodies, start), back = unpack(text, start); assert.ok(back && text.length < 3000, `${text.length} letters`); assert.equal(back.length, w.bodies.length); assert.ok(/^[\p{L}\p{N}_*. ’'-]+$/u.test(text), text);
  w.bodies.forEach((b, i) => { const q = back[i]; assert.equal(q.id, b.id); assert.equal(q.name, b.name); assert.equal(q.kind, b.kind); assert.equal(q.color.toLowerCase(), b.color.toLowerCase()); near(q.m, b.m, 1e-4); near(q.r, b.r, 1e-4); const c = b.parent && w.body(b.parent), c2 = b.parent && back.find((x) => x.id === b.parent), d = (p, o) => Math.hypot(...p.pos.map((x, k) => x - (o ? o.pos[k] : 0))); if (d(b, c) > 1e-3) near(d(q, c2), d(b, c), 1e-4, b.id); });
  assert.equal(back.find((b) => b.id === 'titan').parent, undefined); assert.equal(clean('  a\n<script>  b '), 'ascript b');
  const again = new World(back, 0); again.advance(3); assert.ok(orbitOf(again, 'earth').bound);
  for (const bad of ['', 'x', 'earth_1_2', 'earth_1_0_0_0_NaN_0', 'sun_0_0_0_0_0_0*sun_0_0_0_0_0_0', 'zz_1_0_0_0_6_0', 'earth_1_0_0_0_99999999_0', `q_1_0_0_0_6_0_1_-3_1e-5_0_0_1_ffffff__a`, 'EARTH_1_0_0_0_6_0', Array(50).fill('earth_1_0_0_0_6_0').join('*')]) assert.equal(unpack(bad, start), null, bad.slice(0, 40));
});
