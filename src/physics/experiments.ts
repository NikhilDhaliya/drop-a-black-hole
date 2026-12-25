// The experiments. Each one only changes the starting state; what follows is gravity. Sources: docs/credits-world.md
import { GM, C, SUN_R, AU_KM, YEAR_S } from '../types.ts';
import type { Body, Kind, StarTrack, V3 } from '../types.ts';
import { World, drift, kindle, mainStar } from './world.ts';
export { setStarMass } from './world.ts';

const { sqrt, cos, sin, acos, max, min, cbrt, hypot, PI } = Math;
export type Params = Record<string, number | string>;
/** One thing the user can set. `log`: the slider moves in powers of ten. `value` is the default. */
export type Need =
  | { id: string; label: string; kind: 'range'; min: number; max: number; value: number; unit: string; log?: boolean; presets?: { label: string; value: number }[] }
  | { id: string; label: string; kind: 'choice'; value: string; options: { label: string; value: string }[] };
export interface Experiment {
  id: string;
  title: string;
  line: string;
  needs?: Need[];
  focus: string; // body to look at
  rate: number; // years per second that suit it with the default settings
  /** A better speed for other settings, years per second. */
  pace?(p: Params): number;
  apply(world: World, params: Params, ctx: { track: StarTrack; age: number }): void;
}

const DAY = 1 / 365.25, HOUR = DAY / 24;
const M_AU = AU_KM * 1000;
const perYear = (kmPerS: number): number => (kmPerS * YEAR_S) / AU_KM;
const plus = (a: V3, b: V3, k = 1): V3 => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const minus = (a: V3, b: V3): V3 => plus(a, b, -1);
const len = (a: V3): number => hypot(a[0], a[1], a[2]);
const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (a: V3): V3 => plus([0, 0, 0], a, 1 / (len(a) || 1));
/** Mass of a hole, Suns, from its horizon radius in metres. */
export const holeMass = (metres: number, gravity = 1): number => (metres / M_AU) * ((C * C) / (2 * GM * gravity));
export const holeRadius = (suns: number, gravity = 1): number => ((2 * GM * gravity * suns) / (C * C)) * M_AU;

const num = (p: Params, needs: Need[] | undefined, id: string): number => {
  const n = needs!.find((x) => x.id === id) as Extract<Need, { kind: 'range' }>;
  const v = Number(p[id] ?? n.value);
  return min(n.max, max(n.min, Number.isFinite(v) ? v : n.value));
};
const pick = (p: Params, needs: Need[] | undefined, id: string): string => {
  const n = needs!.find((x) => x.id === id) as Extract<Need, { kind: 'choice' }>;
  return n.options.some((o) => o.value === p[id]) ? String(p[id]) : n.value;
};

/** Size and light of an ordinary middle-aged star of this mass. Rounded power laws, for stars we make up. */
export function plainStar(m: number): { r: number; L: number; T: number } {
  const R = m < 0.1 ? 0.116 : m < 1 ? m ** 0.9 : m ** 0.7;
  if (m < 0.1) { const T = 2100 + max(0, m - 0.078) * 39000; return { r: R * SUN_R, T, L: R * R * (T / 5772) ** 4 }; }
  const L = m < 0.43 ? 0.23 * m ** 2.3 : m < 2 ? m ** 4 : m < 55 ? 1.4 * m ** 3.5 : 32000 * m;
  return { r: R * SUN_R, L, T: 5772 * (L / (R * R)) ** 0.25 };
}

/** The planet with its moons: all of them, their mass and their common speed. */
function family(w: World, id: string): { all: Body[]; m: number; pos: V3; vel: V3 } | null {
  const b = w.body(id);
  if (!b) return null;
  const all = [b, ...w.bodies.filter((o) => o.parent === id)], m = all.reduce((s, o) => s + o.m, 0);
  let pos: V3 = [0, 0, 0], vel: V3 = [0, 0, 0];
  for (const o of all) { pos = plus(pos, o.pos, o.m / m); vel = plus(vel, o.vel, o.m / m); }
  return { all, m, pos, vel };
}

/** Puts a body in at rel (from the star) with speed vrel (against the star). All others get the push back, so nothing drifts away. */
function bring(w: World, b: Omit<Body, 'pos' | 'vel'>, rel: V3, vrel: V3): void {
  const s = mainStar(w), at: V3 = s ? s.pos : [0, 0, 0], v0: V3 = s ? s.vel : [0, 0, 0];
  const M = w.bodies.reduce((q, o) => q + o.m, 0);
  let id = b.id;
  for (let k = 2; w.body(id); k++) id = `${b.id}-${k}`;
  const share = b.m / (M + b.m);
  w.add({ ...b, id, pos: plus(at, rel), vel: plus(v0, vrel) });
  for (const o of w.bodies) o.vel = plus(o.vel, vrel, -share);
}

/** A direction in the plane of the planets with the most room at this distance from the star. If a direction is wanted, the nearest one to it with room enough. */
function room(w: World, d: number, want?: number): V3 {
  const s = mainStar(w);
  let best: V3 = [1, 0, 0], far = -1;
  for (let k = 0; k < 72; k++) {
    const a = (k * PI) / 36, u: V3 = [cos(a), sin(a), 0];
    let near = Infinity;
    for (const b of w.bodies) if (b !== s) near = min(near, len(minus(plus(s ? s.pos : [0, 0, 0], u, d), b.pos)));
    if (want !== undefined) near = near > 0.2 * d ? 1e9 - Math.abs(((a - want + 5 * PI) % (2 * PI)) - PI) : near;
    if (near > far) { far = near; best = u; }
  }
  return best;
}

/** State on a fly-by of mass M: closest distance q, speed vInf far away, now at distance D and coming in. `tilt` against the planets' plane. */
function flyby(mu: number, q: number, vInf: number, D: number, turn: number, tilt: number): [V3, V3] {
  mu = max(mu, 1e-9); // without gravity: a straight line
  const e = 1 + (q * vInf * vInf) / mu, p = q * (1 + e), nu = -acos(max(-1, min(1, (p / D - 1) / e)));
  const k = sqrt(mu / p);
  const flat = (x: number, y: number): V3 => {
    const y1 = y * cos(tilt), z = y * sin(tilt);
    return [x * cos(turn) - y1 * sin(turn), x * sin(turn) + y1 * cos(turn), z];
  };
  return [flat(D * cos(nu), D * sin(nu)), flat(-k * sin(nu), k * (e + cos(nu)))];
}

/** Real stars to put in the Sun's place: mass and radius in Suns, temperature K, light in Suns. */
export const REAL_STARS: Record<string, { name: string; kind: Kind; m: number; R: number; T: number; L: number; about: string }> = {
  proxima: { name: 'Proxima Centauri', kind: 'star', m: 0.1221, R: 0.162, T: 2833, L: 0.001567, about: 'the nearest star after the Sun, a small red one' },
  siriusa: { name: 'Sirius A', kind: 'star', m: 2.063, R: 1.7144, T: 9845, L: 24.74, about: 'the brightest star of the night sky' },
  vega: { name: 'Vega', kind: 'star', m: 2.15, R: 2.52, T: 9500, L: 47.2, about: 'a young white star that turns so fast it is flattened' },
  rigel: { name: 'Rigel', kind: 'star', m: 21, R: 74.1, T: 12100, L: 120000, about: 'a blue-white supergiant' },
  betelgeuse: { name: 'Betelgeuse', kind: 'star', m: 17.75, R: 764, T: 3600, L: 87100, about: 'a red supergiant close to its end' },
  vycma: { name: 'VY Canis Majoris', kind: 'star', m: 17, R: 1420, T: 3490, L: 270000, about: 'one of the largest stars known' },
  siriusb: { name: 'Sirius B', kind: 'whitedwarf', m: 1.018, R: 0.008098, T: 25369, L: 0.02448, about: 'a white dwarf: as heavy as the Sun, smaller than Earth' },
  crab: { name: 'The Crab pulsar', kind: 'neutron', m: 1.4, R: 12 / 695700, T: 1.6e6, L: 1.76e0, about: 'a neutron star that turns 30 times a second' },
  cygnusx1: { name: 'Cygnus X-1', kind: 'hole', m: 21.2, R: 0, T: 0, L: 0, about: 'the first black hole ever found' },
};
REAL_STARS.crab.L = REAL_STARS.crab.R ** 2 * (REAL_STARS.crab.T / 5772) ** 4; // heat of its surface only

const HOLE_R = { one: holeRadius(1), sgr: holeRadius(4.3e6), m87: holeRadius(6.5e9) };
const holeNeeds: Need[] = [
  { id: 'radius', label: 'Radius', kind: 'range', min: 0.001, max: HOLE_R.m87, value: HOLE_R.sgr, unit: 'm', log: true, presets: [
    { label: '1 cm', value: 0.01 }, { label: 'One Sun', value: HOLE_R.one }, { label: 'Sagittarius A*', value: HOLE_R.sgr }, { label: 'M87*', value: HOLE_R.m87 }] },
  { id: 'distance', label: 'Distance from the Sun', kind: 'range', min: 0.02, max: 2000, value: 2, unit: 'AU', log: true },
  { id: 'motion', label: 'How it arrives', kind: 'choice', value: 'still', options: ['still', 'passing by', 'in orbit'].map((v) => ({ label: v[0].toUpperCase() + v.slice(1), value: v })) },
];
/** A hole must start outside its own reach: never closer than 6 horizon radii. */
const holeAt = (p: Params): { m: number; d: number; far: number; motion: string } => {
  const r = num(p, holeNeeds, 'radius'), m = holeMass(r), d = max(num(p, holeNeeds, 'distance'), (6 * r) / M_AU);
  return { m, d, far: max(8, 5 * d), motion: pick(p, holeNeeds, 'motion') };
};

export const EXPERIMENTS: Experiment[] = [
  {
    id: 'hole', title: 'Drop a black hole', focus: 'hole', rate: 0.15, needs: holeNeeds,
    line: 'From one the size of a pinhead to one as heavy as 6.5 billion Suns.',
    pace(p) {
      const { m, d, far, motion } = holeAt(p), D = motion === 'passing by' ? far : d;
      return min(2, max(HOUR / 60, sqrt(D ** 3 / (GM * (1 + m))) / 12)); // the fall takes about 13 seconds
    },
    apply(w, p) {
      const { m, d, far, motion } = holeAt(p), s = mainStar(w);
      const mu = GM * w.gravity * ((s?.m ?? 0) + m), mars = w.body('mars'), u = room(w, d, mars && s && d >= 1 && d <= 4 ? Math.atan2(mars.pos[1] - s.pos[1], mars.pos[0] - s.pos[0]) : undefined); // near the path of Mars: next to Mars, so that a heavy one soon has gas that glows. Alone it is dark on dark
      let x: V3 = plus([0, 0, 0], u, d), v: V3 = [0, 0, 0];
      if (motion === 'in orbit') v = plus([0, 0, 0], [-u[1], u[0], 0], sqrt(mu / d));
      if (motion === 'passing by') [x, v] = flyby(mu, d, perYear(20), far, Math.atan2(u[1], u[0]), 0.15);
      bring(w, { id: 'hole', name: 'The black hole', kind: 'hole', m, r: w.horizon(m), color: '#dfe5f2', T: 0, L: 0, feeding: 0 }, x, v);
    },
  },
  {
    id: 'hole-earth', title: 'Put a 1 cm black hole next to Earth', focus: 'earth', rate: 3 * HOUR,
    line: 'It is as small as a cherry and weighs 1.13 times as much as Earth. It starts at half the Moon’s distance, standing still.',
    apply(w) {
      const e = w.body('earth'), s = mainStar(w);
      if (!e) return;
      const moon = w.body('moon'), out = moon ? minus(moon.pos, e.pos) : unit(minus(e.pos, s!.pos)), d = 192200 / AU_KM;
      const side = unit(cross([0, 0, 1], out)); // at a right angle to the Moon
      const m = holeMass(0.01, w.gravity || 1);
      w.add({ id: 'hole', name: 'The black hole', kind: 'hole', m, r: w.horizon(m), color: '#dfe5f2', T: 0, L: 0, feeding: 0, pos: plus(e.pos, side, d), vel: [...e.vel] });
    },
  },
  {
    id: 'sun-gone', title: 'Take the Sun away', focus: 'earth', rate: 60 / YEAR_S,
    line: 'Gravity travels at the speed of light. For a little over 8 minutes Earth goes on turning around nothing.',
    apply(w) { const s = mainStar(w); if (s) w.remove(s.id); },
  },
  {
    id: 'stop-earth', title: 'Stop Earth in its orbit', focus: 'earth', rate: 5 * DAY,
    line: 'Without its 30 km a second sideways, nothing keeps Earth from falling. It takes about two months.',
    needs: [{ id: 'percent', label: 'Speed taken away', kind: 'range', min: 10, max: 100, value: 100, unit: '%' }],
    apply(w, p) {
      const f = family(w, 'earth'), s = mainStar(w);
      if (!f || !s) return;
      const v = plus([0, 0, 0], minus(f.vel, s.vel), -num(p, this.needs, 'percent') / 100);
      for (const b of f.all) b.vel = plus(b.vel, v); // the Moon keeps circling Earth
    },
  },
  {
    id: 'moon-falls', title: 'Stop the Moon', focus: 'moon', rate: 9 * HOUR,
    line: 'It falls straight down and hits Earth after four or five days, at almost 10 km a second.',
    apply(w) { const e = w.body('earth'), m = w.body('moon'); if (e && m) m.vel = [...e.vel]; },
  },
  {
    id: 'second-sun', title: 'Let another star pass close by', focus: 'sun', rate: 0.25,
    line: 'It only visits once. The planets do not forget it.',
    needs: [
      { id: 'mass', label: 'Weight of the star', kind: 'range', min: 0.1, max: 20, value: 1, unit: 'Suns', log: true },
      { id: 'closest', label: 'How close it comes', kind: 'range', min: 0.3, max: 40, value: 2, unit: 'AU', log: true },
    ],
    apply(w, p) {
      const m = num(p, this.needs, 'mass'), q = num(p, this.needs, 'closest'), s = mainStar(w), look = plainStar(m);
      const [x, v] = flyby(GM * w.gravity * ((s?.m ?? 0) + m), q, perYear(20), max(25, 4 * q), 0.9, 0.2);
      bring(w, { id: 'star', name: 'The other star', kind: 'star', m, r: look.r, T: look.T, L: look.L, color: m > 1.6 ? '#cfdcff' : m > 0.7 ? '#fff4ea' : '#ffc08a' }, x, v);
    },
  },
  {
    id: 'swap-star', title: 'Put another star in the Sun’s place', focus: 'sun', rate: 0.1,
    line: 'Real stars, with their mass, size and heat as well as we know them.',
    needs: [
      { id: 'star', label: 'Star', kind: 'choice', value: 'betelgeuse', options: Object.entries(REAL_STARS).map(([value, s]) => ({ value, label: s.name })) },
      { id: 'speeds', label: 'The planets', kind: 'choice', value: 'keep', options: [{ value: 'keep', label: 'Keep the speed they have' }, { value: 'fit', label: 'Get the speed that suits the new star' }] },
    ],
    pace(p) { return p.star === 'proxima' ? 0.3 : p.star === 'siriusb' || p.star === 'crab' ? 0.1 : 0.03; },
    apply(w, p) {
      const s = mainStar(w), n = REAL_STARS[pick(p, this.needs, 'star')];
      if (!s) return;
      const k = sqrt(n.m / s.m);
      if (pick(p, this.needs, 'speeds') === 'fit') {
        for (const b of w.bodies) {
          if (b === s || (b.parent && w.body(b.parent))) continue;
          const f = family(w, b.id)!, dv = plus([0, 0, 0], minus(f.vel, s.vel), k - 1);
          for (const o of f.all) o.vel = plus(o.vel, dv);
        }
      }
      Object.assign(s, { name: n.name, kind: n.kind, m: n.m, r: n.kind === 'hole' ? w.horizon(n.m) : n.R * SUN_R, T: n.T, L: n.L, feeding: 0 });
    },
  },
  {
    id: 'jupiter-star', title: 'Make Jupiter a star', focus: 'jupiter', rate: 0.2,
    line: 'It has the right stuff but not enough of it. Made 90 times heavier it lights up, small and red, and hardly grows.',
    needs: [{ id: 'times', label: 'Jupiter’s weight', kind: 'range', min: 2, max: 1000, value: 90, unit: 'times', log: true }],
    apply(w, p) {
      const j = w.body('jupiter');
      if (!j) return;
      const f = family(w, 'jupiter')!, k = num(p, this.needs, 'times');
      j.m *= k;
      // from Jupiter up to the lightest stars size stays about the same: more mass only packs it tighter
      if (j.m >= 0.078) { j.r = plainStar(j.m).r; j.kind = 'planet'; kindle(j); if (j.m > 0.1) Object.assign(j, { L: plainStar(j.m).L, T: plainStar(j.m).T }); j.color = '#ff9a5c'; }
      for (const b of f.all) if (b !== j) b.vel = plus(j.vel, minus(b.vel, j.vel), sqrt(k)); // its moons get the speed to stay
    },
  },
  {
    id: 'giant-moon', title: 'Give Earth a giant Moon', focus: 'earth', rate: 1.5 * DAY,
    line: 'At the same distance a heavier Moon circles faster, and the tides grow with its weight.',
    needs: [{ id: 'times', label: 'The Moon’s weight', kind: 'range', min: 0.1, max: 81.3, value: 40, unit: 'times', log: true, presets: [{ label: 'As heavy as Mars', value: 8.7 }, { label: 'As heavy as Earth', value: 81.3 }] }],
    apply(w, p) {
      const e = w.body('earth'), m = w.body('moon');
      if (!e || !m) return;
      const f = family(w, 'earth')!, k = num(p, this.needs, 'times'), d = minus(m.pos, e.pos), v = minus(m.vel, e.vel);
      const M0 = e.m + m.m;
      m.m *= k; m.r *= cbrt(k);
      const M = e.m + m.m, u = sqrt(M / M0), q = m.m / M;
      e.pos = plus(f.pos, d, -q); m.pos = plus(f.pos, d, 1 - q);
      e.vel = plus(f.vel, v, -q * u); m.vel = plus(f.vel, v, (1 - q) * u);
    },
  },
  {
    id: 'rogue', title: 'Send a lost planet past Earth', focus: 'rogue', rate: 6 * DAY,
    line: 'Planets without a star are real, and there may be billions of them. This one crosses our path in 5 months.',
    needs: [
      { id: 'mass', label: 'Weight of the planet', kind: 'range', min: 0.003, max: 13, value: 1, unit: 'Jupiters', log: true, presets: [{ label: 'Earth', value: 0.00315 }, { label: 'Jupiter', value: 1 }] },
      { id: 'miss', label: 'Aimed to miss Earth by', kind: 'range', min: 0, max: 0.2, value: 0.02, unit: 'AU' },
    ],
    apply(w, p) {
      const e = w.body('earth'), s = mainStar(w);
      if (!e || !s) return;
      const T = 0.4, m = num(p, this.needs, 'mass') * 9.5458e-4;
      // where Earth will be, then the visitor's own path round the Sun, run backwards from there
      const f = new World(w.clone().bodies, 0);
      f.gravity = w.gravity;
      f.advance(T);
      const e1 = f.body('earth'), s1 = f.body(s.id);
      if (!e1 || !s1) return;
      const r = minus(e1.pos, s1.pos), out = unit(r), v1 = minus(e1.vel, s1.vel), fwd = unit(minus(v1, plus([0, 0, 0], out, v1[0] * out[0] + v1[1] * out[1] + v1[2] * out[2])));
      const mu = GM * w.gravity * (s.m + m), speed = sqrt(perYear(20) ** 2 + (2 * mu) / len(r));
      const v = plus([0, 0, 0], unit(plus(plus(plus([0, 0, 0], out, -0.55), fwd, 0.83), [0, 0, 1], 0.12)), speed);
      const x = plus(r, unit(cross([0, 0, 1], minus(v, v1))), num(p, this.needs, 'miss'));
      const q = new Float64Array([...x, ...v]);
      drift(q, 0, mu, -T);
      const jr = 69911 / AU_KM, size = m > 2e-4 ? jr : min(jr, (6371 / AU_KM) * (m / 3.0035e-6) ** 0.55); // gas giants are all about as large as Jupiter
      bring(w, { id: 'rogue', name: 'The lost planet', kind: 'planet', m, r: size, look: m > 5e-5 ? 'neptune' : 'mars', color: '#7f8fb8' }, [q[0], q[1], q[2]], [q[3], q[4], q[5]]);
    },
  },
  {
    id: 'gravity-double', title: 'Make gravity twice as strong', focus: 'sun', rate: 0.1,
    line: 'Every orbit becomes a dive towards the Sun and back. (A real Sun would also shine far brighter; here its light stays the same.)',
    needs: [{ id: 'times', label: 'Gravity', kind: 'range', min: 0.25, max: 4, value: 2, unit: 'times', log: true }],
    apply(w, p) { w.gravity = num(p, this.needs, 'times'); },
  },
  {
    id: 'half-sun', title: 'Take away half of the Sun', focus: 'sun', rate: 0.4,
    line: 'Lose a little and the orbits stretch. Lose more than about half in one moment and most planets are free. (Its light is left as it was.)',
    needs: [{ id: 'percent', label: 'Part taken away', kind: 'range', min: 5, max: 95, value: 55, unit: '%' }],
    apply(w, p) { const s = mainStar(w); if (s) { s.m *= 1 - num(p, this.needs, 'percent') / 100; if (s.kind === 'hole') s.r = w.horizon(s.m); } },
  },
  {
    id: 'push-earth', title: 'Push Earth until it leaves', focus: 'earth', rate: 0.15,
    line: 'About 42% more speed is all it takes. With 30% it only swings out past Jupiter and is back after six or seven years.',
    needs: [{ id: 'percent', label: 'Extra speed', kind: 'range', min: 1, max: 100, value: 45, unit: '%' }],
    apply(w, p) {
      const f = family(w, 'earth'), s = mainStar(w);
      if (!f || !s) return;
      const v = plus([0, 0, 0], minus(f.vel, s.vel), num(p, this.needs, 'percent') / 100);
      for (const b of f.all) b.vel = plus(b.vel, v);
    },
  },
  {
    id: 'moon-ring', title: 'Turn the Moon into a ring', focus: 'earth', rate: 4 * HOUR,
    line: 'Closer than about 18,400 km Earth pulls harder on the Moon’s near side than the Moon can hold. It comes apart.',
    needs: [{ id: 'distance', label: 'Distance from Earth’s centre', kind: 'range', min: 9000, max: 40000, value: 14000, unit: 'km' }],
    apply(w, p) {
      const f = family(w, 'earth'), e = w.body('earth'), m = w.body('moon');
      if (!f || !e || !m) return;
      const d = num(p, this.needs, 'distance') / AU_KM, u = unit(minus(m.pos, e.pos)), n = unit(cross(minus(m.pos, e.pos), minus(m.vel, e.vel)));
      const v = plus([0, 0, 0], cross(n, u), sqrt((GM * w.gravity * (e.m + m.m)) / d)), q = m.m / (e.m + m.m);
      e.pos = plus(f.pos, u, -q * d); m.pos = plus(f.pos, u, (1 - q) * d);
      e.vel = plus(f.vel, v, -q); m.vel = plus(f.vel, v, 1 - q);
    },
  },
  {
    id: 'twin-earth', title: 'Put a second Earth in our orbit', focus: 'earth', rate: 6,
    line: 'For a century one creeps up on the other, and before they meet both turn back. Two moons of Saturn do this for real.',
    needs: [{ id: 'days', label: 'How far it follows behind', kind: 'range', min: 12, max: 180, value: 16, unit: 'days' }],
    apply(w, p) {
      const f = family(w, 'earth'), e = w.body('earth'), s = mainStar(w);
      if (!f || !e || !s) return;
      const q = new Float64Array([...minus(f.pos, s.pos), ...minus(f.vel, s.vel)]);
      drift(q, 0, GM * w.gravity * (s.m + f.m), -num(p, this.needs, 'days') * DAY);
      w.add({ ...e, id: 'twin', name: 'The second Earth', color: '#8fd0b4', pos: plus(s.pos, [q[0], q[1], q[2]]), vel: plus(s.vel, [q[3], q[4], q[5]]) });
    },
  },
  {
    id: 'three-suns', title: 'Split the Sun into three', focus: 'sun', rate: 3 * DAY,
    line: 'Three small stars chase each other along a figure of eight, a dance found in 1993. Together they weigh one Sun but give only a few percent of its light.',
    needs: [{ id: 'size', label: 'Width of the eight', kind: 'range', min: 0.06, max: 0.4, value: 0.2, unit: 'AU' }],
    apply(w, p) {
      const s = mainStar(w);
      if (!s) return;
      const L = num(p, this.needs, 'size') / 2 / 1.081, m = s.m / 3, V = sqrt((GM * w.gravity * m) / L), look = plainStar(m);
      const X: V3 = [0.97000436, -0.24308753, 0], U: V3 = [0.4662036850, 0.4323657300, 0]; // Chenciner and Montgomery, unit masses
      const at = [...s.pos] as V3, v = [...s.vel] as V3;
      const part = { kind: 'star' as Kind, m, r: look.r, T: look.T, L: look.L, color: '#ffc08a' };
      Object.assign(s, part, { name: 'The first star', pos: at, vel: plus(v, U, -2 * V) });
      w.add({ ...part, id: 'sun-b', name: 'The second star', look: 'sun', pos: plus(at, X, L), vel: plus(v, U, V) });
      w.add({ ...part, id: 'sun-c', name: 'The third star', look: 'sun', pos: plus(at, X, -L), vel: plus(v, U, V) });
    },
  },
  {
    id: 'three-body', title: 'The three-body problem', focus: 'sun', rate: 1,
    line: 'For two bodies a formula tells the future. For three there is none that is of any use.',
    needs: [
      { id: 'start', label: 'The three stars', kind: 'choice', value: 'earth', options: [{ value: 'earth', label: 'With Earth among them' }, { value: 'rest', label: 'Let go from rest' }, { value: 'triangle', label: 'A perfect triangle' }] },
      { id: 'moved', label: 'In a second run, one star is moved by', kind: 'range', min: 1, max: 1e6, value: 1000, unit: 'km', log: true },
    ],
    pace(p) { return { earth: 1, rest: 0.6, triangle: 0.1 }[pick(p, this.needs, 'start')]!; },
    apply(w, p) {
      const s = mainStar(w), how = pick(p, this.needs, 'start');
      if (!s) return;
      const earth = how === 'earth' ? w.body('earth') : undefined; w.fine = true;
      w.bodies = w.bodies.filter((b) => b === s || b === earth); // as if the others had never been there: not even their last pull is on its way
      const put = (b: Body, name: string, color: string, m: number, pos: V3, vel: V3): Body => {
        const small = how === 'rest', look = small ? { r: 0.01125 * SUN_R * sqrt((m / 1.454) ** (-2 / 3) - (m / 1.454) ** (2 / 3)), T: 9000 + 14000 * (m - 0.6), L: 0 } : plainStar(m); // white dwarfs: the heavier, the smaller (Nauenberg 1972)
        return Object.assign(b, { name, kind: small ? 'whitedwarf' : 'star', m, color, ...look, L: small ? (look.r / SUN_R) ** 2 * (look.T / 5772) ** 4 : look.L, pos, vel });
      };
      const more = (id: string): Body => ({ id, name: '', kind: 'star', look: 'sun', m: 0, r: 0, color: '', pos: [0, 0, 0], vel: [0, 0, 0] }), b2 = more('sun-b'), b3 = more('sun-c'), warm = '#ffb48a', blue = '#9fc4ff', pale = '#f1ead8', still: V3 = [0, 0, 0];
      if (how === 'rest') { // Burrau 1913: masses 3, 4 and 5 at the corners of a triangle with sides 3, 4 and 5
        put(s, 'The heavy star', pale, 1, [1, -1, 0], [...still]); put(b2, 'The middle star', blue, 0.8, [-2, -1, 0], [...still]); put(b3, 'The light star', warm, 0.6, [1, 3, 0], [...still]);
      } else if (how === 'triangle') { // Lagrange 1772: three equal masses at the corners of a triangle that turns
        const L = 0.5, v = sqrt((GM * w.gravity * 3) / (sqrt(3) * L) ** 3) * L, at = (k: number): [V3, V3] => { const a = (k * 2 * PI) / 3; return [[L * cos(a), L * sin(a), 0], [-v * sin(a), v * cos(a), 0]]; };
        put(s, 'The first star', pale, 1, ...at(0)); put(b2, 'The second star', blue, 1, ...at(1)); put(b3, 'The third star', warm, 1, ...at(2));
      } else { // made up, found by trying many: Earth has 24 years, and a thousand kilometres at the start give it another fate
        put(s, 'The Sun', pale, 1, [-2.54, 1.28, -0.15], [-0.787, -1.463, 0]); put(b2, 'The second star', '#a5dcb4', 0.74, [-0.11, -3.62, 0.42], [1.625, -0.051, 0]); put(b3, 'The third star', warm, 0.52, [3.22, 1, 0.08], [-0.494, 1.752, 0]);
        if (earth) { earth.pos = plus(s.pos, [1, 0, 0]); earth.vel = plus(s.vel, [0, sqrt(GM * w.gravity), 0]); }
      }
      let M = 0, P: V3 = [0, 0, 0], X: V3 = [0, 0, 0]; for (const b of [s, b2, b3]) { M += b.m; P = plus(P, b.vel, b.m); X = plus(X, b.pos, b.m); }
      w.add(b2); w.add(b3); for (const b of w.bodies) { b.pos = plus(b.pos, X, -1 / M); b.vel = plus(b.vel, P, -1 / M); } // the common middle stands still
    },
  },
];
