// A shell round a star: against published numbers, then over the whole range of every dial.
import test from 'node:test';
import assert from 'node:assert/strict';
import { AU, C, DONE, G, HEAT, IN, MELTS, PEOPLE, PLAN, RINGS, SB, SOURCES, STARS, SUN, YEAR, caughtBy, clockAt, digLimit, basisAt, earthGets, eventsOf, factsAt, floats, flux, kardashev, makePlan, momentAt, nowAt, placeOf, sheetsAt, solid, warmth, whenAt, yearOf } from '../src/physics/shell.ts';

const sun = STARS[0], near = (a, b, part, what) => assert.ok(Math.abs(a / b - 1) <= part, `${what}: ${a} is not ${b} within ${part * 100}%`);
const plan = (o = {}) => makePlan({ star: 'sun', far: 0.387, weight: 80, from: 'mercury', cooled: true, ...o });

test('the light at Earth is the solar constant, 1361 W/m² (IAU 2015 nominal value)', () => near(flux(sun, AU), 1361, 0.002, 'flux'));

test('light holds up about 0.8 g on a square metre, the Sun, black sheets (Wright 2020, "Dyson Spheres")', () => {
  near(floats(sun) * 1000, 0.78, 0.03, 'g/m²');
  // the same at every distance: push = pull
  for (const d of [0.05, 1, 3]) near(flux(sun, d * AU) / C, (G * SUN.m * floats(sun)) / (d * AU) ** 2, 1e-9, 'push and pull');
  // a sheet that weighs so much hangs still, a heavier one circles more slowly than a stone
  assert.equal(plan({ weight: 0.7 }).still, true); assert.equal(yearOf(plan({ weight: 0.7 })), Infinity); near(yearOf(plan({ weight: 5000, far: 1 })), YEAR, 0.002, 'a year at 1 AU'); assert.ok(yearOf(plan({ weight: 2, far: 1 })) > 1.2 * YEAR);
});

test('heat: one lonely black sheet at 1 AU 331 K, a closed shell 394 K, the textbook values for two sides and for one side that radiate', () => {
  near(warmth(sun, AU, 0), 331, 0.003, 'lonely'); near(warmth(sun, AU, 1), 394, 0.003, 'closed');
  // what leaves is what came in: a closed shell sends out the whole power of the star, at every distance
  for (const s of STARS) for (const d of [0.1, 1, 3]) near(SB * warmth(s, d * AU, 1) ** 4 * 4 * Math.PI * (d * AU) ** 2, s.L * SUN.L, 1e-9, s.id);
});

test('Kardashev: 0.73 for people, 2.06 for all of the Sun (Sagan\'s formula, 1973)', () => { near(kardashev(PEOPLE), 0.73, 0.01, 'people'); near(kardashev(SUN.L), 2.06, 0.005, 'the Sun'); });

test('the plan of 2013 (Armstrong and Sandberg, Acta Astronautica 89, section 4)', () => {
  const p = plan({ weight: 3920, cooled: false }), m = SOURCES[0];
  // half of Mercury, spread over a ball of 5.79e10 m: 3.92 kg on each square metre
  near(p.sphere, 4.21e22, 0.005, 'm² of the ball'); near((PLAN.half * m.m) / p.sphere, 3.92, 0.005, 'kg/m²');
  near((3 * G * m.m ** 2) / (5 * m.r), 1.8e30, 0.01, 'J to take Mercury apart');
  // they say 31 years and 85 days until all of Mercury is dug up; five more until the last sheet is in its place
  const dug = p.t[p.dug.findIndex((x) => x >= m.m * 0.999999)] / YEAR; near(dug, 31.23, 0.16, 'years'); near(p.end / YEAR - dug, 5, 0.05, 'years for the last sheets');
  // most of it in the last four years
  const four = p.dug[p.t.findIndex((t) => t >= (dug - 4) * YEAR)]; assert.ok(four < 0.35 * m.m, 'most is dug in the last four years');
  near(p.last, 1, 0.01, 'one ball full'); near(p.caught, 1 - Math.exp(-1), 0.01, 'on crossing paths they catch 63%');
});

test('the heat of the digging: no ground gets hotter than 1,000 °C, and it takes longer', () => {
  const m = SOURCES[0], glow = SB * 1273 ** 4, sunshine = SUN.L / (4 * Math.PI * (m.a * AU) ** 2) / 4;
  // worked out another way: power that the whole surface can lose / energy to lift one kilogram
  near(digLimit(m), ((glow - sunshine) * 4 * Math.PI * m.r ** 2) / ((G * m.m) / m.r), 1e-9, 'kg/s');
  for (const from of ['mercury', 'earth']) for (const weight of [10, 80, 5000]) { const a = plan({ from, weight }), b = plan({ from, weight, cooled: false }); assert.ok(a.ground < 1275, `${a.ground} K`); assert.ok(a.end >= b.end * 0.999); for (let at = 0; at <= 1; at += 0.02) assert.ok(momentAt(a, at).ground < 1300, `${from} ${weight} at ${at}: ${momentAt(a, at).ground}`); }
  assert.ok(plan({ weight: 3920, cooled: false }).ground > 3000, 'without the rule the ground would boil');
  // the rock that is needed, dug at the fastest rate the heat allows, and the first years on top of it
  const p = plan(); near(p.end / YEAR, (p.raw / digLimit(m)) / YEAR + 20.7, 0.003, 'years');
  // a second, simple sum in even steps of a hundredth of a year, written apart from this code: 830.4 years; half of the light after 142.5, one hundredth after 22.4
  near(p.end / YEAR, 830.4, 0.003, 'years'); near(whenAt(p, Math.LN2) / YEAR, 142.5, 0.02, 'half'); near(whenAt(p, -Math.log(0.99)) / YEAR, 22.4, 0.02, 'one hundredth');
  near(plan({ weight: 3920 }).end / YEAR, 8640, 0.005, 'the plan of 2013 with cooled ground');
});

test('Earth gets the same warmth outside the shell, more inside it', () => {
  const p = plan(), e = earthGets(p, p.caught); assert.equal(e.inside, false); assert.equal(e.warmth, 1); near(e.light, 0.01, 1e-6, 'light');
  // inside a closed ball at 1.5 AU: sunlight, and the ball glows inwards from all sides at once; a small ball takes that in with all of its surface, four times its cross-section
  const q = plan({ far: 1.5, weight: 10 }), i = earthGets(q, 1); assert.equal(i.inside, true); near(i.warmth, 1 + (4 * SB * warmth(sun, 1.5 * AU, 1) ** 4) / flux(sun, AU), 1e-6, 'warmth');
});

test('one hundredth of full sunlight is a cloudy day, not a night (full sun about 100,000 lux, a cloudy noon 1,000 to 2,000)', () => {
  const earth = (p) => { const m = momentAt(p, 0.7); return factsAt(p, m).find((x) => x.label === 'Earth would get'); }, a = earth(plan()), b = earth(plan({ weight: 0.7 }));
  assert.match(a.value, /1% of the light/); assert.match(a.note, /cloudy day/); assert.match(b.value, /no daylight/); assert.ok(!eventsOf(plan()).some((e) => /no daylight/.test(e.text))); assert.ok(eventsOf(plan({ weight: 0.7 })).some((e) => /no daylight/.test(e.text)));
  // too few sheets to matter: nothing is claimed that one could not see
  const few = plan({ far: 3, weight: 5000, from: 'asteroids' }); for (let at = 0; at <= 1; at += 0.02) { const m = momentAt(few, at), all = [nowAt(few, m), basisAt(few, m), ...factsAt(few, m).flatMap((x) => [x.value, x.note ?? ''])].join(' | '); assert.ok(!/all of it of|(^|\s)1 times|stars like this/i.test(all), `${at}: ${all}`); }
});

test('sheets that cross by chance shade each other: 4.6 balls of sheet for 99%', () => { near(-Math.log(0.01), 4.605, 0.001, 'balls'); near(caughtBy(4.605, false), 0.99, 1e-4, 'caught'); assert.equal(caughtBy(1, true), 1); assert.ok(caughtBy(1e-20, false) > 0); });

test('a solid ball would be crushed: hundreds of times stronger than steel at 1 AU', () => { assert.ok(solid(plan({ far: 1 })) > 100 && solid(plan({ far: 1 })) < 5000); });

test('the whole range of every dial: words and numbers whole, time forwards, light and heat together all of it', () => {
  const bad = /NaN|undefined|Infinity|null|no end|e[+-]\d/; let n = 0, slow = 0;
  for (const star of STARS.map((s) => s.id)) for (const from of SOURCES.map((s) => s.id)) for (const cooled of [true, false]) for (const far of [0.03, 0.05, 0.1, 0.387, 0.99, 1, 1.05, 1.7, 3]) for (const weight of [0.5, 0.77, 0.8, 2, 10, 80, 600, 3920, 5000]) {
    const t0 = performance.now(), p = makePlan({ star, from, cooled, far, weight }); slow = Math.max(slow, performance.now() - t0); const say = `${star} ${from} ${cooled} ${far} ${weight}`; n++;
    assert.ok(p.end > 5 * YEAR && p.end < 1e7 * YEAR, `${say}: ${p.end / YEAR} years`); assert.ok(p.caught > 0 && p.caught <= 1); assert.ok(warmth(p.star, p.r, 1) <= MELTS, `${say}: iron would melt`); assert.ok(p.dug[p.n - 1] <= p.from.m * 1.000001);
    for (let i = 1; i < p.n; i++) assert.ok(p.t[i] > p.t[i - 1] && p.a[i] >= p.a[i - 1] && p.dug[i] >= p.dug[i - 1], `${say}: step ${i}`);
    let t = -1, a = 0; for (let k = 0; k <= 50; k++) {
      const at = k / 50, m = momentAt(p, at); assert.ok(m.t >= t && m.a >= a, `${say}: back in time at ${at}`); t = m.t; a = m.a; for (const [q, v] of Object.entries(m)) assert.ok(Number.isFinite(v), `${say} ${at} ${q}`); assert.ok(Math.abs(m.f + m.light - 1) < 1e-12);
      const f = factsAt(p, m), words = [clockAt(p, m), nowAt(p, m), basisAt(p, m), ...f.flatMap((x) => [x.label, x.value, x.note ?? ''])]; assert.ok(f.length <= 7); for (const w of words) assert.ok(typeof w === 'string' && !bad.test(w), `${say} ${at}: ${w}`);
    }
    const ev = eventsOf(p); for (const e of ev) assert.ok(!bad.test(e.when + e.text) && e.at >= 0 && e.at <= 1, `${say}: ${e.when} ${e.text}`); for (let i = 1; i < ev.length; i++) assert.ok(ev[i].at >= ev[i - 1].at);
    assert.ok(sheetsAt(p, DONE) === p.last && sheetsAt(p, RINGS) < p.last && placeOf(p, p.last * 0.5) <= DONE && whenAt(p, p.last) === p.end && DONE < IN && IN < HEAT);
  }
  assert.equal(n, 3 * 3 * 2 * 9 * 9); assert.ok(slow < 60, `a dial takes ${slow} ms at most`); console.log(`slowest plan: ${slow.toFixed(1)} ms`);
});
