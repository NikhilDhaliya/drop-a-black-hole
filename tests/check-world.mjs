// A second opinion on src/physics/world.ts: a plain fixed-step Runge-Kutta 4 written from scratch, tiny steps, no tricks.
// It shares only the starting states with the engine. Run: node tests/check-world.mjs   (about five minutes; exit code 1 on a miss)
import { World, solarSystem, setStarMass } from '../src/physics/world.ts';
import { EXPERIMENTS, holeRadius } from '../src/physics/experiments.ts';

// own constants, not taken from types.ts
const AU = 1.495978707e11, YEAR = 31557600, DAY = 86400, G_SUN = 1.32712440041e20, c = 299792458;
const NOW = Date.UTC(2026, 11, 24);

/** Bodies in SI: x y z vx vy vz, gm = G m, hole = horizon or 0. */
class Plain {
  constructor(world, gravity = 1) {
    this.b = world.bodies.map((q) => ({ id: q.id, gm: q.m * G_SUN * gravity, R: q.r * AU, hole: q.kind === 'hole' ? (2 * q.m * G_SUN * gravity) / c ** 2 : 0 }));
    this.n = this.b.length;
    this.s = new Float64Array(6 * this.n);
    world.bodies.forEach((q, i) => { for (let k = 0; k < 3; k++) { this.s[6 * i + k] = q.pos[k] * AU; this.s[6 * i + 3 + k] = (q.vel[k] * AU) / YEAR; } });
    this.t = 0;
    this.lost = null; // { gm, x, v, felt: Set of ids }
    this.k = [0, 1, 2, 3].map(() => new Float64Array(6 * this.n));
    this.w = new Float64Array(6 * this.n);
  }
  f(s, d, t) {
    const { n, b } = this;
    for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) { d[6 * i + k] = s[6 * i + 3 + k]; d[6 * i + 3 + k] = 0; }
    for (let i = 0; i < n; i++) for (let j = 0; j < i; j++) {
      const x = s[6 * j] - s[6 * i], y = s[6 * j + 1] - s[6 * i + 1], z = s[6 * j + 2] - s[6 * i + 2], r = Math.sqrt(x * x + y * y + z * z);
      const rh = b[i].hole + b[j].hole;
      // slope of the potentials named in docs/credits-world.md: -1/(r - rs) for holes, -1/r (1 + 3 GM/(c2 r)) for the rest
      const g = rh ? 1 / (r - rh) ** 2 : 1 / r ** 2 + (6 * (b[i].gm + b[j].gm)) / (c * c * r ** 3);
      const q = g / r;
      d[6 * i + 3] += q * b[j].gm * x; d[6 * i + 4] += q * b[j].gm * y; d[6 * i + 5] += q * b[j].gm * z;
      d[6 * j + 3] -= q * b[i].gm * x; d[6 * j + 4] -= q * b[i].gm * y; d[6 * j + 5] -= q * b[i].gm * z;
    }
    if (this.lost) for (let i = 0; i < n; i++) {
      if (!this.lost.felt.has(b[i].id)) continue;
      const L = this.lost, e = [0, 1, 2].map((k) => L.x[k] + L.v[k] * t - s[6 * i + k]), r = Math.hypot(...e);
      for (let k = 0; k < 3; k++) d[6 * i + 3 + k] += (L.gm * e[k]) / r ** 3;
    }
  }
  step(h) {
    const { s, k, w, t } = this, N = s.length;
    this.f(s, k[0], t);
    for (let i = 0; i < N; i++) w[i] = s[i] + 0.5 * h * k[0][i];
    this.f(w, k[1], t + h / 2);
    for (let i = 0; i < N; i++) w[i] = s[i] + 0.5 * h * k[1][i];
    this.f(w, k[2], t + h / 2);
    for (let i = 0; i < N; i++) w[i] = s[i] + h * k[2][i];
    this.f(w, k[3], t + h);
    for (let i = 0; i < N; i++) s[i] += (h / 6) * (k[0][i] + 2 * k[1][i] + 2 * k[2][i] + k[3][i]);
    this.t += h;
  }
  run(seconds, h) { const n = Math.ceil(seconds / h - 1e-9); for (let i = 0; i < n; i++) this.step(seconds / n); return this; }
  at(id) { const i = this.b.findIndex((q) => q.id === id); return { p: this.s.slice(6 * i, 6 * i + 3), v: this.s.slice(6 * i + 3, 6 * i + 6), R: this.b[i].R }; }
  gap(a, b) { const p = this.at(a), q = this.at(b); return Math.hypot(...p.p.map((x, k) => x - q.p[k])); }
  speed(a, b) { const p = this.at(a), q = this.at(b); return Math.hypot(...p.v.map((x, k) => x - q.v[k])); }
}

let bad = 0;
/** Prints how far apart both answers are, in km and as a part of the distance to `from`. */
const compare = (title, w, p, ids, from, limitKm) => {
  const out = [];
  for (const id of ids) {
    const a = w.body(id), o = w.body(from), P = p.at(id).p, O = p.at(from).p;
    const e = Math.hypot(...[0, 1, 2].map((k) => (a.pos[k] - o.pos[k]) * AU - (P[k] - O[k]))) / 1000;
    const lim = typeof limitKm === 'number' ? limitKm : (limitKm[id] ?? limitKm.rest);
    if (!(e <= lim)) bad++;
    out.push(`${id} ${e.toPrecision(3)}${e <= lim ? '' : ` (MISS, limit ${lim})`}`);
  }
  console.log(`${title}\n   km apart: ${out.join(', ')}`);
};
const check = (what, engine, plain, tol) => { const ok = Math.abs(engine - plain) <= tol; if (!ok) bad++; console.log(`   ${what}: engine ${engine.toPrecision(7)}, plain ${plain.toPrecision(7)}${ok ? '' : `  MISS, limit ${tol}`}`); };
const fresh = () => new World(solarSystem(NOW));
const go = (w, years, n) => { for (let i = 0; i < n; i++) w.advance(years / n); return w; };
const X = (id) => EXPERIMENTS.find((x) => x.id === id);
const PLANETS = ['mercury', 'venus', 'earth', 'mars', 'jupiter', 'saturn', 'uranus', 'neptune', 'pluto'];

{ // 1
  const w = fresh(), p = new Plain(w), q = fresh();
  p.run(YEAR, 60);
  go(w, 1, 360);
  compare('1. The system as it is, 1 year, 360 calls', w, p, PLANETS, 'sun', 1);
  compare('   moons', w, p, ['moon'], 'earth', 1);
  compare('   Jupiter’s', w, p, ['io', 'europa', 'ganymede', 'callisto'], 'jupiter', 5);
  compare('   Titan', w, p, ['titan'], 'saturn', 5);
  go(q, 1, 2);
  compare('   the same in 2 calls, as at high speed (moons on rails)', q, p, PLANETS, 'sun', 300);
  compare('   Moon', q, p, ['moon'], 'earth', 3000);
}
{ // 2
  const w = fresh(), st = { age: 0, phase: 'main', mass: 25, R: 6.5, L: 8e4, T: 38000, core: 0, wind: 0 };
  setStarMass(w, 25, st);
  const p = new Plain(w), d0 = w.clone();
  p.run(8 * DAY, 20); go(d0, 8 / 365.25, 100);
  compare('2. The star 25 times heavier, 8 days', d0, p, ['earth', 'mars', 'jupiter', 'saturn'], 'sun', 1);
  while (p.gap('earth', 'sun') > p.at('earth').R + p.at('sun').R) p.step(1);
  while (!w.events.some((e) => e.id === 'earth')) w.advance(0.1 / 365.25);
  const e = w.events.find((q) => q.id === 'earth');
  check('Earth hits after, days', e.t * 365.25, p.t / DAY, 1e-4);
  check('speed, km/s', e.speed, p.speed('earth', 'sun') / 1000, 0.5);
}
{ // 3
  const w = fresh();
  X('hole').apply(w, { radius: holeRadius(1), distance: 3, motion: 'passing by' }, {});
  const p = new Plain(w), T = 4;
  let low = Infinity, lowW = Infinity;
  for (let i = 0; i < 1600; i++) { p.run((T * YEAR) / 1600, 200); low = Math.min(low, p.gap('hole', 'sun')); w.advance(T / 1600); lowW = Math.min(lowW, Math.hypot(...w.body('hole').pos.map((x, k) => x - w.body('sun').pos[k]))); }
  compare(`3. A hole of one Sun passes at 3 AU, 4 years (${w.events.length} events)`, w, p, [...PLANETS, 'hole'], 'sun', 1000);
  check('closest to the Sun, AU', lowW, low / AU, 1e-5);
  check('and that is the 3 AU asked for', lowW, 3, 0.05);
}
{ // 4
  const w = fresh();
  X('hole-earth').apply(w, {}, {});
  const p = new Plain(w), T = 27 * 3600;
  p.run(T, 1); go(w, T / YEAR, 60);
  compare(`4. A 1 cm hole near Earth and Moon, 27 hours (${w.events.length} events)`, w, p, ['earth', 'moon'], 'hole', 5);
  check('hole to Earth, km', Math.hypot(...w.body('hole').pos.map((x, k) => x - w.body('earth').pos[k])) * AU / 1000, p.gap('hole', 'earth') / 1000, 1);
}
{ // 5
  const w = fresh(), p = new Plain(w), sun = p.at('sun');
  const keep = p.b.filter((q) => q.id !== 'sun').map((q) => q.id), gm = p.b[0].gm;
  X('sun-gone').apply(w, {}, {});
  const r = new Plain(w);
  r.lost = { gm, x: [...sun.p], v: [...sun.v], felt: new Set(keep) };
  const reach = () => { for (const id of [...r.lost.felt]) if (Math.hypot(...r.at(id).p.map((x, k) => x - r.lost.x[k])) <= c * r.t) r.lost.felt.delete(id); };
  const T = 0.05 * YEAR;
  while (r.lost.felt.size) { reach(); r.step(0.25); } // the moment the news arrives must be hit well
  r.run(T - r.t, 20);
  go(w, T / YEAR, 200);
  compare('5. The Sun taken away, news at the speed of light, 18 days', w, r, PLANETS.slice(1), 'mercury', 30);
  const v = (o) => Math.hypot(...o);
  check('Earth’s own speed, km/s', v(w.body('earth').vel) * AU / YEAR / 1000, v(r.at('earth').v) / 1000, 1e-4);
}
{ // 6
  const w = fresh();
  X('moon-falls').apply(w, {}, {});
  const p = new Plain(w);
  while (p.gap('moon', 'earth') > p.at('earth').R + p.at('moon').R) p.step(0.5);
  while (!w.events.length) w.advance(1 / 8766);
  console.log('6. The Moon stopped');
  check('hits after, days', w.events[0].t * 365.25, p.t / DAY, 1e-4);
  check('speed, km/s', w.events[0].speed, p.speed('moon', 'earth') / 1000, 0.01);
}
{ // 7
  const w = fresh();
  X('three-suns').apply(w, {}, {});
  const p = new Plain(w), T = 0.2;
  p.run(T * YEAR, 10); go(w, T, 200);
  compare('7. Three suns, 73 days', w, p, ['sun-b', 'sun-c', 'jupiter', 'neptune'], 'sun', 5);
}
{ // 8
  const w = fresh();
  X('gravity-double').apply(w, {}, {});
  const p = new Plain(w, 2);
  let meet = 0;
  for (let i = 0; i < YEAR / 30; i++) { p.step(30); if (!meet && p.gap('io', 'europa') < p.at('io').R + p.at('europa').R) meet = p.t / DAY; }
  go(w, 1, 360);
  // Jupiter itself is left out: Io and Europa meet and are gone in the engine, and the plain code has no collisions
  compare('8. Gravity twice as strong, 1 year', w, p, PLANETS.filter((id) => id !== 'jupiter'), 'sun', 50);
  check('Io meets Europa after, days', (w.events[0]?.t ?? NaN) * 365.25, meet, 0.01);
}
{ // 9
  const w = fresh();
  X('second-sun').apply(w, {}, {});
  const p = new Plain(w);
  p.run(6 * YEAR, 120); go(w, 6, 1440);
  compare(`9. Another star passes at 2 AU, 6 years (${w.events.length} events)`, w, p, [...PLANETS, 'star'].filter((id) => w.body(id)), 'sun', 2e5);
}
console.log(bad ? `${bad} misses` : 'all agree');
process.exitCode = bad ? 1 : 0;
