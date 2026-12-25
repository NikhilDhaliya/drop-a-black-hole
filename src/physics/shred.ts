// A star passes too close to a black hole and is torn apart (a "tidal disruption event"). No screen in here, no DOM: Node 22 runs it, and so
// does a Worker. Nothing is scripted: the star is a ball of gas particles (SPH) in balance with its own gravity, and the hole does the rest.
//
// HOW IT WORKS
// 1. The pass. Gas particles with pressure, shocks and their own gravity, solved in the star's own rest frame. The hole pulls on each of them with the
//    exact orbit law of general relativity for a hole without spin (the Schwarzschild geodesic): innermost orbit, capture and precession come with it.
//    Star and tide are the same above and below the orbit plane, so only the upper half is computed.
// 2. After it. Once pressure and self-gravity no longer matter, every drop of gas is on its own free orbit, again exact in Schwarzschild's metric. Those
//    have a closed form, so any moment, hours or years later, costs the same: the timeline can be dragged freely in both directions.
// 3. Back at the hole. Where streams cross is computed; how fast the gas then settles into a disc is NOT KNOWN. We assume a time (`settle`) and say so.
//
// EXAMPLE
//   import { makeShred } from './shred.ts';
//   const run = makeShred({ hole: 1e6, star: 1, depth: 2 });   // Suns, Suns, tidal radius / closest distance. Returns at once
//   while (!run.work(8)) await nextFrame();                    // pieces of about 8 ms (now and then 50); 2 to 5 s in all. Best in a Worker
//   const drops = run.drops();                                 // arrays that are filled again and again
//   run.at(t, drops);                                          // t in years from the closest pass, negative before it
//   // drops.pos[3 * i ...] in AU from the hole, drops.seen[i] in K for the colour, drops.fate[i] what it is doing
//   run.timeline(0.5); run.look(t); run.facts(t); run.events; run.light(t);
//
// You need not wait for the end: `at(t)` is right for every t up to `run.ready` while the rest is still being computed, so the picture can start at once.
// `forecast(setup)` and `limits(hole, star)` answer at once from published fits: use them while a dial is moving.
//
// UNITS: AU, years, Suns, like src/types.ts. The hole is at the origin, the orbit in the x-y plane, counter-clockwise, closest point on the +x axis.
//
// HOW DEEP: limits(hole, star).most is the deepest pass we compute; ask for more and you get that one, except from `swallowed` on: then the star goes straight in.
// Between `touch` and `torn` a core survives. In very deep passes (near `most`) the first gas comes back too early, up to a factor 2: see the credits file.
//
// COST on a laptop (with other work running), 3,000 gas particles, 12,000 drops: makeShred 1 ms (20 ms the very first time); everything computed
// in 2 to 4 s, up to 10 s for a star that circles close to a heavy hole; the pass itself can be shown after 1.5 to 2.5 s. gas: 1000 takes 0.8 s, 8000 8 s. The star at rest
// is kept, so the next run with the same star saves 0.5 s. at() 1 ms around the pass, 3 to 6 ms later. fallback, light, look under 2 microseconds; facts 0.2 ms;
// limits + forecast 12 microseconds (2 ms for a star mass not asked before).
//
// Sources, numbers and errors: docs/credits-shred.md. Checked in tests/shred.test.mjs.
import { AU_KM, C, GM, SUN_KG, SUN_R, YEAR_S } from '../types.ts';
import type { Fact } from '../types.ts';
import { makeTrack } from './star.ts';

const { sqrt, cbrt, max, min, abs, PI, exp, log, sin, cos, atan2, hypot, floor, ceil, round } = Math;
const clamp = (x: number, a: number, b: number): number => min(b, max(a, x));
const F64 = (n: number): Float64Array => new Float64Array(n);
const smooth = (x: number): number => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };

// ================================================================== what one gets
export interface ShredSetup {
  hole: number; // Suns, 1e3 to 1e9
  star: number; // Suns, 0.1 to 30
  /** How deep it dives: tidal radius / closest distance. 1 = just at the tidal radius, 2 = half of it. See limits() for the useful range. */
  depth: number;
  gas?: number; // gas particles in the whole star, 3000 by default. Cost grows as its 4/3 power
  drops?: number; // what is drawn, 12000 by default: finer drops that ride on the gas particles
  seed?: number;
  /** Not known in science: how long returning gas takes to settle, in units of the time the first gas needs to come back. 1 by default. */
  settle?: number;
  /** Only for checks: another inner structure (polytropic index), or Newton's gravity. */
  lab?: { index?: number; newton?: boolean };
}

/** What a drop is doing. */
export const FATE = { star: 0, core: 1, falling: 2, settling: 3, gone: 4, free: 5 } as const;
export const FATE_WORDS = ['part of the star', 'held by what is left of the star', 'bound to the black hole, will fall back', 'back at the black hole, settling', 'inside the black hole', 'flying away for good'];

export interface Drops {
  n: number;
  pos: Float32Array; // 3n, AU from the hole
  size: Float32Array; // AU, radius of a soft blob that joins up with its neighbours
  gas: Float32Array; // K, temperature inside the gas
  seen: Float32Array; // K, what an eye would see from outside: use this for the colour
  fate: Uint8Array; // FATE at this moment
}
export type { Fact };
export interface ShredEvent { t: number; text: string; sure: 'measured' | 'predicted' | 'not known' }
export interface Known { part: string; how: 'measured' | 'predicted' | 'not known'; why: string }
export type Outcome = 'untouched' | 'partly' | 'torn' | 'swallowed';

export interface Light {
  back: number; // Suns a year falling back to the hole
  fed: number; // Suns a year reaching the hole, after the delay in the disc
  limit: number; // Eddington's limit in Suns' light
  low: number; likely: number; high: number; // light in Suns' light: the honest range
  watts: number; // `likely` in watts
  T: number; // K, colour of the flare in visible and ultraviolet light, as measured in real ones
  disc: number; // K, warmest part of the disc: X-rays
}

export interface Forecast {
  outcome: Outcome;
  lost: number; // share of the star torn off, 0 to 1
  first: number; peak: number; // years after the pass: first gas back, most gas back
  rate: number; // Suns a year at the peak
}

// ================================================================== the star
const LSUN = 3.828e26; // W, IAU 2015
const G_CGS_FREE_T = 2.311e7; // K: G Msun m_p / (k Rsun), from CODATA 2018 and IAU 2015 nominal values
const MU = 0.6; // particles are this many proton masses on average in fully ionised gas like the Sun's

export interface Victim { mass: number; R: number; T: number; L: number; index: number; dense: number }

/** Polytropic index: how strongly the gas is packed to the middle. Small stars are stirred all through (1.5); from one Sun up, 3 (Eddington's model).
 *  In between: matched to the centre density of real young stars in Law-Smith et al. 2020, table 1 (5.8 at 0.3 Suns, 11 at 0.5, 23 at 0.7, 42 at 1). */
function indexOf(m: number): number {
  const X = [0.3, 0.5, 0.7, 1], Y = [1.5, 1.98, 2.49, 3];
  if (m <= X[0]) return Y[0];
  for (let i = 1; i < 4; i++) if (m < X[i]) return Y[i - 1] + ((m - X[i - 1]) / (X[i] - X[i - 1])) * (Y[i] - Y[i - 1]);
  return 3;
}

interface Poly { r: Float64Array; rho: Float64Array; P: Float64Array; th: Float64Array; dense: number }
const polys = new Map<number, Poly>();
/** Lane-Emden: a ball of gas in balance, in units G = M = R = 1. */
function polytrope(n: number): Poly {
  const key = round(n * 1000), old = polys.get(key); if (old) return old;
  const h = 1e-3, X = [0], T = [1], D = [0]; let x = 1e-6, th = 1, d = -x / 3;
  const f = (x: number, t: number, d: number): number => -(max(t, 0) ** n) - (2 * d) / x;
  for (;;) {
    const l1 = f(x, th, d), k2 = d + (h / 2) * l1, l2 = f(x + h / 2, th + (h / 2) * d, k2), k3 = d + (h / 2) * l2, l3 = f(x + h / 2, th + (h / 2) * k2, k3), k4 = d + h * l3, l4 = f(x + h, th + h * k3, k4);
    const t2 = th + (h / 6) * (d + 2 * k2 + 2 * k3 + k4), d2 = d + (h / 6) * (l1 + 2 * l2 + 2 * l3 + l4);
    if (t2 <= 0) { const s = th / (th - t2); X.push(x + s * h); T.push(0); D.push(d + s * (d2 - d)); break; }
    x += h; th = t2; d = d2; X.push(x); T.push(th); D.push(d);
  }
  const x1 = X[X.length - 1], mu = -x1 * x1 * D[D.length - 1], rc = x1 ** 3 / (4 * PI * mu), Pc = ((4 * PI) / (x1 * x1) / (n + 1)) * rc * rc;
  const p: Poly = { r: Float64Array.from(X, (v) => v / x1), th: Float64Array.from(T), rho: Float64Array.from(T, (t) => rc * t ** n), P: Float64Array.from(T, (t) => Pc * t ** (n + 1)), dense: (rc * 4 * PI) / 3 };
  polys.set(key, p); return p;
}

const victims = new Map<number, Victim>();
/** A real star of this mass, two fifths through burning its hydrogen (as the Sun is now), and never older than 8 billion years. */
export function victim(mass: number): Victim {
  const m = clamp(mass, 0.1, 30), old = victims.get(m); if (old) return old;
  const t = makeTrack(m), main = t.stages.find((s) => s.phase === 'main')!, s = t.at(min(0.4155 * (main.to - main.from), 8e9)), index = indexOf(m);
  const v = { mass: m, R: s.R, T: s.T, L: s.L, index, dense: polytrope(index).dense };
  if (victims.size > 400) victims.clear();
  victims.set(m, v); return v;
}

// ================================================================== published rules
/** How much farther out a star is torn near a heavy hole, because of relativity: Ryu et al. 2020 IV, table 2, mean of their three stars. x = Newton's tearing
 *  distance in units GM/c^2 (their holes of 1e5, 1e6, 5e6, 1e7, 3e7 and 5e7 Suns). 1 far from the hole. */
const RYU: [number[], number[]] = [[114, 24.6, 8.4, 5.3, 2.54, 1.81], [1, 1.11, 1.48, 1.81, 2.43, 2.94]];
function relativity(x: number): number {
  const [X, Y] = RYU; if (x >= X[0]) return 1; if (x <= X[5]) return Y[5] * (X[5] / x) ** 0.6; // beyond their last point: carried on, not computed by anyone
  let k = 1; while (X[k] > x) k++; return Y[k - 1] * (Y[k] / Y[k - 1]) ** (log(x / X[k - 1]) / log(X[k] / X[k - 1]));
}
const tidal = (hole: number, v: Victim): number => v.R * SUN_R * cbrt(hole / v.mass); // AU
const rgOf = (hole: number): number => (GM * hole) / (C * C); // AU, half the horizon

export interface Limits {
  tidal: number; // AU, the tidal radius: star radius x (hole / star)^(1/3)
  edge: number; // AU, the horizon
  touch: number; // depth where the star starts to lose gas
  torn: number; // depth from which nothing of it survives
  swallowed: number; // depth from which it goes straight in (closest point 4 GM/c2, no spin). Infinity for light holes: the star is bigger than the hole and part of it always misses
  most: number; // deepest pass we can compute with fair numbers. Asked for more, makeShred uses this, unless it is `swallowed` or more: then the star goes straight in
  /** Suns. From about this hole mass on, such a star goes in whole and nothing is seen. Simple rule: tidal radius = horizon. */
  silent: number;
}
export function limits(hole: number, star: number): Limits {
  const v = victim(star), rt = tidal(hole, v), rg = rgOf(hole), deep = 0.5 * cbrt(v.dense), k = relativity(rt / deep / rg);
  const torn = deep / k; // Law-Smith et al. 2020: 0.5 (centre density / mean density)^(1/3)
  const touch = (0.5 + ((0.6 - 0.5) * (v.index - 1.5)) / 1.5) / k; // Guillochon & Ramirez-Ruiz 2013: 0.5 and 0.6
  const wide = ((v.R * SUN_R) / rg) * sqrt((2 * rg) / rt); // how much the turning (angular momentum, in GM/c) differs from one side of the star to the other
  const swallowed = wide < 0.15 ? rt / (4 * rg) : Infinity; // of a star big beside the hole, parts always miss: it is never swallowed whole
  // our own bounds: the hole must stay well outside the star, and beyond twice the depth that tears it, the star is pressed flatter than our particles can show
  const most = min(cbrt(v.dense), 0.4 * cbrt(hole / v.mass), swallowed * 0.96);
  const silent = (((v.R * SUN_R * C * C) / (2 * GM)) ** 1.5) / sqrt(v.mass);
  return { tidal: rt, edge: 2 * rg, touch, torn, swallowed, most, silent };
}

/** The depth that is worked out when somebody asks for `depth`: our particles have a bound, but a star that dives deep enough to go in does go in. */
export function depthOf(hole: number, star: number, depth: number): number { const L = limits(hole, star); return depth >= L.swallowed ? depth : min(depth, L.most); }

// Guillochon & Ramirez-Ruiz 2013, appendix (arXiv 1206.2350v3): fits to their simulations, for indices 1.5 and 3
const gA15 = (b: number): number => exp((10.253 - 17.38 * b + 5.9988 * b * b) / (1 - 0.46573 * b - 4.5066 * b * b));
const gA3 = (b: number): number => exp((27.261 - 27.516 * b + 3.8716 * b * b) / (1 - 3.2605 * b - 1.3865 * b * b));
const gB15 = (b: number): number => (-0.30908 + 1.1804 * sqrt(b) - 1.1764 * b) / (1 + 1.3089 * sqrt(b) - 4.194 * b);
const gB3 = (b: number): number => (-0.3867 + 0.57291 * sqrt(b) - 0.31231 * b) / (1 - 1.2744 * sqrt(b) - 0.90053 * b);
const gC15 = (b: number): number => (b >= 0.9 ? 1 : exp((3.1647 - 6.3777 * b + 3.1797 * b * b) / (1 - 3.4137 * b + 2.4616 * b * b)));
const gC3 = (b: number): number => (b >= 1.85 ? 1 : exp((12.996 - 31.149 * b + 12.865 * b * b) / (1 - 5.3232 * b + 6.4262 * b * b)));

/** Their fits, as published (Sun-like units; no relativity). For checks and for forecast(). */
export function published(index: 1.5 | 3, depth: number): { lost: number; peak: number; rate: number } {
  return index === 3 ? { lost: depth <= 0.6 ? 0 : gC3(depth), peak: gB3(clamp(depth, 0.6, 4)), rate: gA3(clamp(depth, 0.6, 4)) }
    : { lost: depth <= 0.5 ? 0 : gC15(depth), peak: gB15(clamp(depth, 0.5, 2.5)), rate: gA15(clamp(depth, 0.5, 2.5)) };
}

/** What published work expects, at once. The gas computed in work() then gives our own answer; the two differ by 10 to 20%.
 *  Not so where the tidal radius is under about 10 GM/c2 (1e7 Suns and more): there Ryu's rule tears stars in passes so shallow that our gas stays whole. See the credits file. */
export function forecast(s: ShredSetup): Forecast {
  const v = victim(s.star), L = limits(s.hole, s.star), b = s.depth;
  const scale = sqrt(s.hole / 1e6) * v.R ** 1.5; // years scale as this / mass
  // spread of the energies in units G hole R / tidal^2: Ryu et al. 2020 I, fits for stars and for the hole's relativity (theirs end at 5e7 Suns)
  const X = exp((v.mass - 0.674) / 0.212), wide = ((0.62 + min(X, 1e9)) / (1 + 0.553 * min(X, 1e9))) * max(0.4, 1.27 - 0.3 * (s.hole / 1e6) ** 0.242), first = ((PI / Math.SQRT2) * sqrt(s.hole * GM) * (v.R * SUN_R) ** 1.5) / (v.mass * GM) / wide ** 1.5;
  if (b >= L.swallowed && L.swallowed < Infinity) return { outcome: 'swallowed', lost: 1, first: 0, peak: 0, rate: 0 };
  if (b <= L.touch) return { outcome: 'untouched', lost: 0, first: NaN, peak: NaN, rate: 0 };
  const w = (v.index - 1.5) / 1.5; // between the two structures: mix at the same place between "touch" and "torn"
  const x = (b - L.touch) / (L.torn - L.touch), lo = published(1.5, 0.5 + 0.4 * x), hi = published(3, 0.6 + 1.25 * x);
  const lost = lo.lost ** (1 - w) * hi.lost ** w, peak = lo.peak * (1 - w) + hi.peak * w, rate = lo.rate ** (1 - w) * hi.rate ** w;
  return { outcome: lost >= 0.995 ? 'torn' : 'partly', lost, first, peak: (peak * scale) / v.mass, rate: (rate * v.mass * v.mass) / scale };
}

export interface Preset { id: string; name: string; line: string; setup: ShredSetup; measured: Fact[]; peak: { t: number; watts: number; T: number } | null; source: string }
/** Real events. Hole, star and depth are fits to the light by the papers' authors, not direct measurements. */
export const presets: Preset[] = [
  {
    id: 'at2019qiz', name: 'AT2019qiz', line: 'Seen in 2019, 214 million light years away. The closest one found in visible light at the time.',
    setup: { hole: 10 ** 5.89, star: 0.97, depth: 0.86 },
    measured: [
      { label: 'Brightest', value: '9 billion Suns', note: '3.6 x 10^36 watts, on 8 October 2019' },
      { label: 'Time to get there', value: '31 days', note: 'counted back to a size of zero; the first light was seen about a week later' },
      { label: 'Colour of the flare', value: '20,000 K, then 15,000 K', note: 'blue-white' },
      { label: 'Light in all', value: '10^43 joules', note: 'what the Sun gives in about 830 million years' },
      { label: 'How it faded', value: 'time to the power -2.54', note: 'steeper than -5/3: part of the star may have survived' },
      { label: 'Black hole', value: 'about 1 million Suns', note: 'from the light curve 0.8 million, from the stars around it 0.6 to 3 million' },
    ],
    peak: { t: 30.6 / 365.25, watts: 3.6e36, T: 20000 }, source: 'Nicholl et al. 2020, MNRAS 499, 482 (arXiv 2006.02454)',
  },
  {
    id: 'asassn14li', name: 'ASASSN-14li', line: 'Seen in November 2014, 295 million light years away, in visible light, ultraviolet, X-rays and radio.',
    setup: { hole: 10 ** 6.23, star: 0.2, depth: 0.9 },
    measured: [
      { label: 'Brightest', value: '26 billion Suns', note: '10^37 watts; its rise was missed, so the time of the pass is not known' },
      { label: 'Colour of the flare', value: '35,000 K', note: 'in visible and ultraviolet light, almost steady for 6 months' },
      { label: 'X-rays', value: '580,000 K', note: 'from gas close to the black hole' },
      { label: 'Light in 6 months', value: '7 x 10^43 joules', note: 'as much as 0.004 Suns of gas can give if a tenth of its mass turns to light' },
      { label: 'Black hole', value: '1.7 million Suns', note: 'from the speed of stars around it: 0.7 to 4 million. A fit to the light gives 9 million' },
    ],
    peak: null, source: 'Holoien et al. 2016 (arXiv 1507.01598), Miller et al. 2015 (1510.06348), Wevers et al. 2017 (1706.08965), Mockler et al. 2019 (1801.08221)',
  },
];

/** What is measured, what is predicted, what nobody knows. */
export const known: Known[] = [
  { part: 'That it happens', how: 'measured', why: 'More than a hundred such flares have been seen in the middle of galaxies. All are too far away to show a shape: one sees only a point of light that brightens and fades.' },
  { part: 'The star being stretched and torn', how: 'predicted', why: 'Follows from gravity and gas physics. Many groups compute the same result; nobody has seen it happen.' },
  { part: 'Half falls back, half escapes', how: 'predicted', why: 'Follows from the energies the pass gives to the gas. The fading of many real flares fits it.' },
  { part: 'The orbits near the hole', how: 'predicted', why: 'General relativity for a hole without spin. Real holes spin, which would tilt and shift the stream. How fast they spin is not known for these events.' },
  { part: 'How the gas settles after it is back', how: 'not known', why: 'Computer models disagree: from days to many times the first return. We assume one return time. You can change it.' },
  { part: 'Where the light comes from', how: 'not known', why: 'Either gas streams crashing into each other, or gas close to the hole whose light is caught and sent on by a cloud around it.' },
  { part: 'How bright it gets', how: 'not known', why: 'We know how much gas arrives. How much of that becomes light we do not: in real flares it was between 0.04% and 8% of the mass.' },
  { part: 'Colour of the flare', how: 'measured', why: 'Thirty flares from one survey were between 12,600 and 36,300 K at their brightest: blue-white.' },
];

// ================================================================== gravity of the hole, exact without spin (Schwarzschild), distant observer's time
/** Acceleration d2x/dt2 of anything in free fall. M = G x hole mass, ic = 1 / c^2. Derived from the geodesic equation. */
export function pull(M: number, ic: number, x: number, y: number, z: number, vx: number, vy: number, vz: number, o: Float64Array): void {
  const r2 = x * x + y * y + z * z, r = sqrt(r2), f = 1 - (2 * M * ic) / r, vr = (x * vx + y * vy + z * vz) / r, vt2 = vx * vx + vy * vy + vz * vz - vr * vr;
  const g = (-M / (r2 * r)) * (f - (vr * vr * ic) / f + 2 * vt2 * ic), k = (2 * M * vr * ic) / (r2 * f);
  o[0] = g * x + k * vx; o[1] = g * y + k * vy; o[2] = g * z + k * vz;
}
const kk = [F64(6), F64(6), F64(6), F64(6)], kt = F64(6), ko = F64(3);
function fall(M: number, ic: number, s: Float64Array, dt: number): void {
  for (let q = 0; q < 4; q++) {
    const w = q === 0 ? 0 : q === 3 ? dt : dt / 2; for (let i = 0; i < 6; i++) kt[i] = s[i] + (q ? w * kk[q - 1][i] : 0);
    pull(M, ic, kt[0], kt[1], kt[2], kt[3], kt[4], kt[5], ko); const k = kk[q]; k[0] = kt[3]; k[1] = kt[4]; k[2] = kt[5]; k[3] = ko[0]; k[4] = ko[1]; k[5] = ko[2];
  }
  for (let i = 0; i < 6; i++) s[i] += (dt / 6) * (kk[0][i] + 2 * kk[1][i] + 2 * kk[2][i] + kk[3][i]);
}
/** (energy per mass - rest energy), exact for free fall: below 0 it is bound to the hole. */
export function energy(M: number, c2: number, x: number, y: number, z: number, vx: number, vy: number, vz: number): number {
  const r = hypot(x, y, z), f = 1 - (2 * M) / c2 / r, vr = (x * vx + y * vy + z * vz) / r, vt2 = vx * vx + vy * vy + vz * vz - vr * vr;
  return 0.5 * c2 * ((f * f) / (f - ((vr * vr) / f + vt2) / c2) - 1);
}

/** The star's own rest frame. B turns offsets seen from far away into lengths the star itself measures; Q turns forces felt in the star back into
 *  acceleration seen from far away; G = how much slower the star's clock runs. This is where heavy holes tear harder than Newton says. */
interface Rest { B: number[]; Q: number[]; G: number }
function rest(M: number, ic: number, s: Float64Array): Rest {
  const r = hypot(s[0], s[1]), nx = s[0] / r, ny = s[1] / r, f = 1 - (2 * M * ic) / r, vr = nx * s[3] + ny * s[4], vt = nx * s[4] - ny * s[3], G = 1 / sqrt(f - ((vr * vr) / f + vt * vt) * ic);
  const Ur = (G * vr) / f, Ut = G * vt, a = 1 / f + Ur * Ur * ic, b = Ur * Ut * ic, d = 1 + Ut * Ut * ic, q = sqrt(a * d - b * b), k = 1 / sqrt(a + d + 2 * q), S0 = (a + q) * k, S1 = b * k, S2 = (d + q) * k;
  const g2 = 1 / (G * G), w = ic / f, m0 = g2 * (f - vr * vr * w), m1 = -g2 * vr * vt * w, m2 = g2 * (1 - vt * vt * w);
  const turn = (a: number, b: number, c: number, d: number): number[] => { const p = nx * a - ny * c, q = nx * b - ny * d, u = ny * a + nx * c, v = ny * b + nx * d; return [p * nx - q * ny, p * ny + q * nx, u * nx - v * ny, u * ny + v * nx]; };
  return { B: turn(S0, S1, S1, S2), Q: turn(m0 * S0 + m1 * S1, m0 * S1 + m1 * S2, m1 * S0 + m2 * S1, m1 * S1 + m2 * S2), G };
}

// ================================================================== the gas: smoothed particle hydrodynamics
// Cubic spline kernel, about 60 neighbours, entropy form with grad-h terms (Springel & Hernquist 2002), number density for unequal masses, Monaghan (1997)
// viscosity with Balsara's switch, gravity by a tree (Barnes & Hut 1986) with softening close to the kernel size. Units G = M = R = 1 of the star.
// Only z > 0 is kept; what lies below is its mirror image, written ~j in the lists.
const SOLO = 12; // particles in a leaf
const SOFT = 0.7; // gravity of a particle is spread over this part of its kernel: with 1, the star's middle is held too weakly (tested against runs with 4 times the particles)
class Gas {
  N: number; nodes: number; inner: number;
  x: Float64Array; y: Float64Array; z: Float64Array; ux: Float64Array; uy: Float64Array; uz: Float64Array; ax: Float64Array; ay: Float64Array; az: Float64Array;
  gx: Float64Array; gy: Float64Array; gz: Float64Array; m: Float64Array; h: Float64Array; A: Float64Array; dA: Float64Array; n: Float64Array; dv: Float64Array;
  rho: Float64Array; P: Float64Array; cs: Float64Array; bal: Float64Array; fp: Float64Array; hinv: Float64Array; id: Int32Array;
  first: Int32Array; last: Int32Array; b0: Float64Array; b1: Float64Array; b2: Float64Array; b3: Float64Array; b4: Float64Array; b5: Float64Array;
  cx: Float64Array; cy: Float64Array; cz: Float64Array; cm: Float64Array; hm: Float64Array; wide: Float64Array;
  lx: Float64Array; ly: Float64Array; lz: Float64Array; lm: Float64Array; lh: Float64Array; ls: Int32Array; nb: Int32Array; ns: Int32Array; stack = new Int32Array(256);
  sig = 0;
  constructor(N: number) {
    this.N = N; const f = (): Float64Array => F64(N); this.x = f(); this.y = f(); this.z = f(); this.ux = f(); this.uy = f(); this.uz = f(); this.ax = f(); this.ay = f(); this.az = f(); this.gx = f(); this.gy = f(); this.gz = f();
    this.m = f(); this.h = f(); this.A = f(); this.dA = f(); this.n = f(); this.dv = f(); this.rho = f(); this.P = f(); this.cs = f(); this.bal = f(); this.fp = f(); this.hinv = f(); this.id = Int32Array.from({ length: N }, (_, i) => i);
    this.nodes = 2 ** (max(0, ceil(Math.log2(N / SOLO))) + 1) - 1; this.inner = this.nodes >> 1; const g = (): Float64Array => F64(this.nodes);
    this.b0 = g(); this.b1 = g(); this.b2 = g(); this.b3 = g(); this.b4 = g(); this.b5 = g(); this.cx = g(); this.cy = g(); this.cz = g(); this.cm = g(); this.hm = g(); this.wide = g();
    this.first = new Int32Array(this.nodes); this.last = new Int32Array(this.nodes); this.last[0] = N;
    for (let i = 0; i < this.inner; i++) { const a = this.first[i], b = this.last[i], c = (a + b) >> 1; this.first[2 * i + 1] = a; this.last[2 * i + 1] = c; this.first[2 * i + 2] = c; this.last[2 * i + 2] = b; }
    const M = 2 * N + 64; this.lx = F64(2 * M); this.ly = F64(2 * M); this.lz = F64(2 * M); this.lm = F64(2 * M); this.lh = F64(2 * M); this.ls = new Int32Array(M); this.nb = new Int32Array(N * 120); this.ns = new Int32Array(N + 1);
  }
  copy(): Gas { const g = new Gas(this.N); for (const k of ['x', 'y', 'z', 'm', 'h', 'A', 'n', 'rho', 'P', 'id'] as const) (g[k] as Float64Array).set(this[k] as Float64Array); return g; }
  /** Halve the cloud again and again across its longest side; particles are stored in that order. */
  sort(): void {
    const N = this.N, o = new Int32Array(N), Q = [this.x, this.y, this.z]; for (let i = 0; i < N; i++) o[i] = i;
    for (let k = 0; k < this.inner; k++) {
      const a = this.first[k], b = this.last[k], c = (a + b) >> 1; if (b - a < 2) continue; let best = 0, bw = -1;
      for (let d = 0; d < 3; d++) { const p = Q[d]; let lo = Infinity, hi = -Infinity; for (let i = a; i < b; i++) { const v = p[o[i]]; if (v < lo) lo = v; if (v > hi) hi = v; } if (hi - lo > bw) { bw = hi - lo; best = d; } }
      const p = Q[best]; let lo = a, hi = b - 1;
      while (lo < hi) { const pv = p[o[(lo + hi) >> 1]]; let i = lo, j = hi; while (i <= j) { while (p[o[i]] < pv) i++; while (p[o[j]] > pv) j--; if (i <= j) { const t = o[i]; o[i] = o[j]; o[j] = t; i++; j--; } } if (c <= j) hi = j; else if (c >= i) lo = i; else break; }
    }
    const T = F64(N); for (const a of [this.x, this.y, this.z, this.ux, this.uy, this.uz, this.ax, this.ay, this.az, this.gx, this.gy, this.gz, this.m, this.h, this.A, this.dA, this.n, this.dv, this.rho, this.P]) { for (let i = 0; i < N; i++) T[i] = a[o[i]]; a.set(T); }
    const I = new Int32Array(N); for (let i = 0; i < N; i++) I[i] = this.id[o[i]]; this.id.set(I);
  }
  boxes(): void {
    const { x, y, z, m, h, first, last, b0, b1, b2, b3, b4, b5, cx, cy, cz, cm, hm, wide, inner } = this;
    for (let k = this.nodes - 1; k >= 0; k--) {
      if (k >= inner) {
        let p = Infinity, q = Infinity, r = Infinity, u = -Infinity, v = -Infinity, w = -Infinity, sx = 0, sy = 0, sz = 0, sm = 0, H = 0;
        for (let i = first[k]; i < last[k]; i++) { const X = x[i], Y = y[i], Z = z[i], M = m[i]; if (X < p) p = X; if (X > u) u = X; if (Y < q) q = Y; if (Y > v) v = Y; if (Z < r) r = Z; if (Z > w) w = Z; sx += M * X; sy += M * Y; sz += M * Z; sm += M; if (h[i] > H) H = h[i]; }
        b0[k] = p; b1[k] = u; b2[k] = q; b3[k] = v; b4[k] = r; b5[k] = w; cx[k] = sx / sm; cy[k] = sy / sm; cz[k] = sz / sm; cm[k] = sm; hm[k] = H;
      } else {
        const a = 2 * k + 1, b = a + 1, p = cm[a], q = cm[b], M = p + q; b0[k] = min(b0[a], b0[b]); b1[k] = max(b1[a], b1[b]); b2[k] = min(b2[a], b2[b]); b3[k] = max(b3[a], b3[b]); b4[k] = min(b4[a], b4[b]); b5[k] = max(b5[a], b5[b]);
        cm[k] = M; cx[k] = (p * cx[a] + q * cx[b]) / M; cy[k] = (p * cy[a] + q * cy[b]) / M; cz[k] = (p * cz[a] + q * cz[b]) / M; hm[k] = max(hm[a], hm[b]);
      }
      wide[k] = max(b1[k] - b0[k], b3[k] - b2[k], b5[k] - b4[k]);
    }
  }
  gravity(): void {
    const { N, x, y, z, m, h, gx, gy, gz, first, last, cx, cy, cz, cm, wide, lx, ly, lz, lm, lh, stack, b0, b1, b2, b3, b4, b5, inner } = this, open = 1 / (0.8 * 0.8), O = 2 * N + 64;
    for (let g = inner; g < this.nodes; g++) {
      const p0 = b0[g], p1 = b1[g], q0 = b2[g], q1 = b3[g], r0 = b4[g], r1 = b5[g]; let c = 0, p = O;
      for (let s = 1; s >= -1; s -= 2) {
        let sp = 0; stack[sp++] = 0;
        while (sp > 0) {
          const k = stack[--sp], X = cx[k], Y = cy[k], Z = s * cz[k], ex = X < p0 ? p0 - X : X > p1 ? X - p1 : 0, ey = Y < q0 ? q0 - Y : Y > q1 ? Y - q1 : 0, ez = Z < r0 ? r0 - Z : Z > r1 ? Z - r1 : 0, S = wide[k];
          if (S * S * open < ex * ex + ey * ey + ez * ez) { lx[c] = X; ly[c] = Y; lz[c] = Z; lm[c++] = cm[k]; continue; }
          if (k < inner) { stack[sp++] = 2 * k + 1; stack[sp++] = 2 * k + 2; continue; }
          for (let j = first[k]; j < last[k]; j++) { lx[p] = x[j]; ly[p] = y[j]; lz[p] = s * z[j]; lh[p] = SOFT * h[j]; lm[p++] = m[j]; }
        }
      }
      for (let i = first[g]; i < last[g]; i++) {
        const X = x[i], Y = y[i], Z = z[i], H = SOFT * h[i]; let sx = 0, sy = 0, sz = 0;
        for (let j = 0; j < c; j++) { const dx = lx[j] - X, dy = ly[j] - Y, dz = lz[j] - Z, r2 = dx * dx + dy * dy + dz * dz, f = lm[j] / (r2 * sqrt(r2)); sx += f * dx; sy += f * dy; sz += f * dz; }
        for (let j = O; j < p; j++) {
          const dx = lx[j] - X, dy = ly[j] - Y, dz = lz[j] - Z, r2 = dx * dx + dy * dy + dz * dz, e = H + lh[j]; let f;
          if (r2 < e * e) { const q = 1 / (e * e); f = (lm[j] * (2.5 - 1.5 * r2 * q) * q) / e; } else f = lm[j] / (r2 * sqrt(r2)); // inside: a round blob with density 1 - r^2
          sx += f * dx; sy += f * dy; sz += f * dz;
        }
        gx[i] = sx; gy[i] = sy; gz[i] = sz;
      }
    }
  }
  /** Who is near whom, with 10% to spare: good for three steps. */
  lists(): void {
    const { N, x, y, z, h, first, last, ls, lx, ly, lz, lh, stack, b0, b1, b2, b3, b4, b5, hm, inner, ns } = this, S = 2.2; let nb = this.nb, w = 0;
    for (let g = inner; g < this.nodes; g++) {
      const p0 = b0[g], p1 = b1[g], q0 = b2[g], q1 = b3[g], r0 = b4[g], r1 = b5[g], H = hm[g]; let c = 0;
      for (let s = 1; s >= -1; s -= 2) {
        let sp = 0; stack[sp++] = 0;
        while (sp > 0) {
          const k = stack[--sp], R = S * max(H, hm[k]), z0 = s > 0 ? b4[k] : -b5[k], z1 = s > 0 ? b5[k] : -b4[k], dx = max(0, b0[k] - p1, p0 - b1[k]), dy = max(0, b2[k] - q1, q0 - b3[k]), dz = max(0, z0 - r1, r0 - z1);
          if (dx * dx + dy * dy + dz * dz > R * R) continue;
          if (k < inner) { stack[sp++] = 2 * k + 1; stack[sp++] = 2 * k + 2; continue; }
          for (let j = first[k]; j < last[k]; j++) {
            const X = x[j], Y = y[j], Z = s * z[j], ex = X < p0 ? p0 - X : X > p1 ? X - p1 : 0, ey = Y < q0 ? q0 - Y : Y > q1 ? Y - q1 : 0, ez = Z < r0 ? r0 - Z : Z > r1 ? Z - r1 : 0, r = S * (h[j] > H ? h[j] : H);
            if (ex * ex + ey * ey + ez * ez < r * r) { lx[c] = X; ly[c] = Y; lz[c] = Z; lh[c] = S * S * h[j] * h[j]; ls[c++] = s > 0 ? j : ~j; }
          }
        }
      }
      if (w + c * (last[g] - first[g]) > nb.length) { const t = new Int32Array(2 * nb.length + c * 64); t.set(nb); this.nb = nb = t; }
      for (let i = first[g]; i < last[g]; i++) {
        const X = x[i], Y = y[i], Z = z[i], R2 = S * S * h[i] * h[i]; ns[i] = w;
        for (let q = 0; q < c; q++) { const dx = X - lx[q], dy = Y - ly[q], dz = Z - lz[q], r2 = dx * dx + dy * dy + dz * dz; if (r2 < R2 || r2 < lh[q]) { const j = ls[q]; if (j !== i) nb[w++] = j; } }
      }
    }
    ns[N] = w;
  }
  density(): void {
    const { N, x, y, z, ux, uy, uz, m, h, A, n, rho, P, cs, bal, dv, fp, nb, ns } = this;
    for (let i = 0; i < N; i++) {
      const X = x[i], Y = y[i], Z = z[i], ih = 1 / h[i], R2 = 4 * h[i] * h[i], VX = ux[i], VY = uy[i], VZ = uz[i]; let w = 1, dw = 0, d = 0, qx = 0, qy = 0, qz = 0;
      for (let e = ns[i], e1 = ns[i + 1]; e < e1; e++) {
        let j = nb[e], s = 1; if (j < 0) { j = ~j; s = -1; } const dx = X - x[j], dy = Y - y[j], dz = Z - s * z[j], r2 = dx * dx + dy * dy + dz * dz; if (r2 >= R2) continue;
        const u = sqrt(r2) * ih; let W, D; if (u < 1) { W = 1 - u * u * (1.5 - 0.75 * u); D = -3 + 2.25 * u; } else { const t = 2 - u; W = 0.25 * t * t * t; D = (-0.75 * t * t) / u; }
        w += W; dw += u * u * D; const wx = VX - ux[j], wy = VY - uy[j], wz = VZ - s * uz[j]; d += D * (wx * dx + wy * dy + wz * dz); qx += D * (wy * dz - wz * dy); qy += D * (wz * dx - wx * dz); qz += D * (wx * dy - wy * dx);
      }
      const s = (ih * ih * ih) / PI, nn = w * s, om = 1 - (3 * w + dw) / (3 * w), ro = m[i] * nn, cb = cbrt(ro), p = A[i] * ro * cb * cb, cc = sqrt((5 / 3) * (p / ro)), f = (s * ih * ih) / (nn * om), di = -d * f, cu = sqrt(qx * qx + qy * qy + qz * qz) * f;
      n[i] = nn; rho[i] = ro; P[i] = p; cs[i] = cc; dv[i] = di; bal[i] = abs(di) / (abs(di) + cu + 1e-4 * cc * ih); fp[i] = ((p / (om * nn * nn)) * s) * ih * ih;
    }
  }
  force(shocks: boolean): void {
    const { N, x, y, z, ux, uy, uz, m, h, rho, cs, bal, fp, dA, ax, ay, az, nb, ns, hinv } = this; let sig = 0; for (let i = 0; i < N; i++) hinv[i] = 1 / h[i];
    for (let i = 0; i < N; i++) {
      const X = x[i], Y = y[i], Z = z[i], hi = h[i], ih = 1 / hi, fi = fp[i], ki = (ih * ih * ih * ih * ih) / PI, VX = ux[i], VY = uy[i], VZ = uz[i], ci = cs[i], mi = m[i]; let sx = 0, sy = 0, sz = 0, hh = 0, vs = 2 * ci;
      for (let e = ns[i], e1 = ns[i + 1]; e < e1; e++) {
        let j = nb[e], s = 1; if (j < 0) { j = ~j; s = -1; }
        const dx = X - x[j], dy = Y - y[j], dz = Z - s * z[j], r = sqrt(dx * dx + dy * dy + dz * dz), hj = h[j], ir = 1 / r; let Di = 0, Dj = 0;
        if (r < hi) Di = -3 + 2.25 * r * ih; else if (r < 2 * hi) { const t = 2 - r * ih; Di = -0.75 * t * t * hi * ir; }
        const jh = hinv[j]; if (r < hj) Dj = -3 + 2.25 * r * jh; else if (r < 2 * hj) { const t = 2 - r * jh; Dj = -0.75 * t * t * hj * ir; } if (Di === 0 && Dj === 0) continue;
        let f = fi * Di + fp[j] * Dj; const vr = (VX - ux[j]) * dx + (VY - uy[j]) * dy + (VZ - s * uz[j]) * dz;
        if (vr < 0 && shocks) {
          const mu = vr * ir, vv = ci + cs[j] - 3 * mu; if (vv > vs) vs = vv; const j2 = jh * jh;
          const D = ((-0.25 * vv * mu * (bal[i] + bal[j])) / (rho[i] + rho[j])) * mi * m[j] * (Di * ki + (Dj * j2 * j2 * jh) / PI); f += D; hh += 0.5 * D * vr;
        }
        sx -= f * dx; sy -= f * dy; sz -= f * dz;
      }
      const im = 1 / mi, cb = cbrt(rho[i]); ax[i] = sx * im; ay[i] = sy * im; az[i] = sz * im; dA[i] = ((2 / 3) * hh * im) / (cb * cb); const s = vs * ih; if (s > sig) sig = s;
    }
    this.sig = sig;
  }
  /** Kernel sizes follow the crowding, a step at a time. */
  sizes(dt: number): void {
    const { N, h, n, dv } = this; for (let i = 0; i < N; i++) { const a = h[i], w = 1.2 / cbrt(n[i]); h[i] = clamp((a + 0.7 * (w - a)) * (1 + clamp((dt * dv[i]) / 3, -0.1, 0.1)), 0.8 * a, 1.25 * a); }
  }
  densest(): number { let b = 0; for (let i = 1; i < this.N; i++) if (this.rho[i] > this.rho[b]) b = i; return b; }
}

function dice(seed: number): () => number { let s = seed >>> 0; return () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

/** Upper half of a star of index n in balance. Outer layers get more, lighter particles than the middle (crowding goes as density^kap). */
function* settleStar(index: number, half: number, seed: number): Generator<number, Gas> {
  const p = polytrope(index), K = p.r.length, kap = 0.7 - (0.3 * (index - 1.5)) / 1.5, N = 2 * half, sum = F64(K);
  for (let i = 1; i < K; i++) { const r = (p.r[i] + p.r[i - 1]) / 2; sum[i] = sum[i - 1] + 4 * PI * r * r * ((p.rho[i] + p.rho[i - 1]) / 2) ** kap * (p.r[i] - p.r[i - 1]); }
  const all = sum[K - 1], rnd = dice(seed), a = cbrt((8 * PI) / 3 / N), q = ceil(1.2 / a), ox = rnd() * a, oy = rnd() * a, pts: number[][] = [];
  for (let i = -q; i <= q; i++) for (let j = -q; j <= q; j++) for (let k = 0; k <= q; k++) for (const o of [0, 0.5]) { const X = (i + o) * a + ox, Y = (j + o) * a + oy, Z = (k + o + 0.25) * a; pts.push([X, Y, Z, hypot(X, Y, Z)]); }
  pts.sort((p, q) => p[3] - q[3]); const g = new Gas(half); let j = 0, mt = 0;
  for (let i = 0; i < half; i++) {
    const want = (all * (i + 0.5)) / half; while (sum[j + 1] < want) j++; const f = (want - sum[j]) / (sum[j + 1] - sum[j]), mix = (v: Float64Array): number => v[j] + f * (v[j + 1] - v[j]), r = mix(p.r), rho = mix(p.rho), c = pts[i], k = r / max(c[3], 1e-9), nd = (N * rho ** kap) / all;
    g.x[i] = c[0] * k; g.y[i] = c[1] * k; g.z[i] = c[2] * k; g.m[i] = rho / nd; mt += 2 * g.m[i]; g.A[i] = mix(p.P) / rho ** (5 / 3); g.h[i] = 1.2 / cbrt(nd);
    const th = mix(p.th); if (index > 1.5 && th < 0.1) g.A[i] *= (th / 0.1) ** ((5 * index) / 3 - index - 1); // the last thin skin would be endlessly hot in this form
  }
  for (let i = 0; i < half; i++) g.m[i] /= mt;
  g.sort(); for (let k = 0; k < 4; k++) { g.boxes(); g.lists(); g.density(); g.sizes(0); yield 0.05; }
  const vx = F64(half), vy = F64(half), vz = F64(half), T = 60, back = new Int32Array(half); void back;
  for (let s = 0; s < T; s++) { // let it come to rest
    if (s % 3 === 0) { g.boxes(); g.lists(); } g.density(); g.force(false); if (s % 3 === 0) g.gravity(); const dt = 0.6 / g.sig;
    for (let i = 0; i < half; i++) { vx[i] = (vx[i] + dt * (g.ax[i] + g.gx[i])) * 0.85; vy[i] = (vy[i] + dt * (g.ay[i] + g.gy[i])) * 0.85; vz[i] = (vz[i] + dt * (g.az[i] + g.gz[i])) * 0.85; g.x[i] += dt * vx[i]; g.y[i] += dt * vy[i]; g.z[i] = abs(g.z[i] + dt * vz[i]); }
    g.sizes(0); yield 0.05 + (0.95 * (s + 1)) / T;
  }
  let X = 0, Y = 0; for (let i = 0; i < half; i++) { X += 2 * g.m[i] * g.x[i]; Y += 2 * g.m[i] * g.y[i]; } for (let i = 0; i < half; i++) { g.x[i] -= X; g.y[i] -= Y; }
  g.id.forEach((_, i) => { g.id[i] = i; }); g.boxes(); g.lists(); g.density(); return g;
}
const rested = new Map<string, Gas>(); // stars at rest are kept: turning the dials for the hole or the depth does not compute them again

// ================================================================== free orbits in Schwarzschild's metric, closed form
// Darwin (1959): r = p / (1 + e cos chi). Kepler's equation in the form that works for every e, plus the two relativistic terms in time and the turning of the orbit.
// Everything in here is in units of the hole: length GM/c^2, time GM/c^3.
/** c2 and c3 of Stumpff: sums that join ellipse, parabola and hyperbola. */
const ST = F64(2); // results: c2, c3
const overFact = (k: number): number => { let f = 1; for (let i = 2; i <= k; i++) f *= i; return 1 / f; };
const [a20, a21, a22, a23, a24, a25, a26, a27, a28] = Array.from({ length: 9 }, (_, k) => overFact(2 * k + 2)), [a30, a31, a32, a33, a34, a35, a36, a37, a38] = Array.from({ length: 9 }, (_, k) => overFact(2 * k + 3));
function stumpff(x: number): void {
  if (x < -9) { const q = sqrt(-x), E = exp(q), ch = (E + 1 / E) / 2, sh = (E - 1 / E) / 2; ST[0] = (ch - 1) / -x; ST[1] = (sh - q) / (q * q * q); return; }
  ST[0] = a20 - x * (a21 - x * (a22 - x * (a23 - x * (a24 - x * (a25 - x * (a26 - x * (a27 - x * a28)))))));
  ST[1] = a30 - x * (a31 - x * (a32 - x * (a33 - x * (a34 - x * (a35 - x * (a36 - x * (a37 - x * a38)))))));
}
const STEP = 1024; // pieces of half a turn in the tables
/** How far an orbit of width p and shape e runs ahead of Kepler's: angle (radians) and time, from the closest point to chi. */
function ahead(p: number, e: number): [Float64Array, Float64Array] {
  const D = F64(STEP + 1), T = F64(STEP + 1), S = sqrt((p - 2) ** 2 - 4 * e * e) * sqrt(p), h0 = S / (p * sqrt(p - 4)), h1 = h0 * (2 / p + 1 / (p - 4)), sub = 1, dx = PI / STEP / sub;
  const f = (chi: number): [number, number] => {
    const w = max(0, 1 + e * cos(chi)), s = p - 4 - 2 * w; let k; // k = (h - h0 - h1 w) / w^2, the rest after the two terms done in closed form
    if (w < 0.02) { const A = 1 / p, B = 1 / sqrt(p - 4); k = 0.5 * S * (8 * A * A * A * B + 4 * A * A * B * B * B + 3 * A * B ** 5); } else k = (S / ((p - 2 * w) * sqrt(s)) - h0 - h1 * w) / (w * w);
    return [sqrt(p / s) - 1, k * p * sqrt(p)];
  };
  let a = f(0); for (let i = 0; i < STEP; i++) { let d = 0, t = 0; for (let j = 0; j < sub; j++) { const x = (i * sub + j) * dx, m = f(x + dx / 2), b = f(x + dx); d += (dx / 6) * (a[0] + 4 * m[0] + b[0]); t += (dx / 6) * (a[1] + 4 * m[1] + b[1]); a = b; } D[i + 1] = D[i] + d; T[i + 1] = T[i] + t; }
  return [D, T];
}

export class Orbits {
  n: number; p0: number; tp: Float64Array; q: Float64Array; e: Float64Array; al: Float64Array; ka: Float64Array; kb: Float64Array; p: Float64Array; P: Float64Array; ex: Float64Array; ey: Float64Array; ez: Float64Array; fx: Float64Array; fy: Float64Array; fz: Float64Array;
  E: Float64Array; warm: Float64Array; D: Float64Array[]; T: Float64Array[]; turn: Float64Array;
  // results of put()
  X = 0; Y = 0; Z = 0; r = 0; fine = false; doom = false; // fine: exact, whatever it costs. doom: the last set() met no orbit at all, it goes in now
  constructor(n: number, p0: number) {
    this.n = n; this.p0 = max(8.3, p0); const f = (): Float64Array => F64(n); this.tp = f(); this.q = f(); this.e = f(); this.al = f(); this.ka = f(); this.kb = f(); this.p = f(); this.P = f(); this.ex = f(); this.ey = f(); this.ez = f(); this.fx = f(); this.fy = f(); this.fz = f(); this.E = f(); this.warm = f(); this.turn = f();
    const p = this.p0, dp = 0.02 * (p - 8), de = 0.02, a = ahead(p, 1), b = ahead(p + dp, 1), c = ahead(p, 1 - de); // tables, with how they change with p and e
    this.D = [a[0], a[0].map((v, i) => (b[0][i] - v) / dp), a[0].map((v, i) => (v - c[0][i]) / de)]; this.T = [a[1], a[1].map((v, i) => (b[1][i] - v) / dp), a[1].map((v, i) => (v - c[1][i]) / de)];
  }
  private table(T: Float64Array[], i: number, chi: number): number {
    const x = (abs(chi) / PI) * STEP, j = min(STEP - 1, x | 0), f = x - j, dp = this.p[i] - this.p0, de = this.e[i] - 1, a = T[0], b = T[1], c = T[2];
    const k = this.p0 > 60 ? this.p0 / this.p[i] : 1, v = k !== 1 ? (a[j] + f * (a[j + 1] - a[j])) * k : a[j] + f * (a[j + 1] - a[j]) + dp * (b[j] + f * (b[j + 1] - b[j])) + de * (c[j] + f * (c[j + 1] - c[j]));
    return chi < 0 ? -v : v;
  }
  /** Orbit number i from place and speed (hole units) at time t. False if it leads into the hole. */
  set(i: number, t: number, x: number, y: number, z: number, vx: number, vy: number, vz: number): boolean {
    this.doom = false; const r = hypot(x, y, z), f = 1 - 2 / r, vr = (x * vx + y * vy + z * vz) / r, hx = y * vz - z * vy, hy = z * vx - x * vz, hz = x * vy - y * vx, h = hypot(hx, hy, hz), D = f - (vr * vr) / f - (h * h) / (r * r), G = 1 / sqrt(D);
    if (!(r > 2 && D > 0)) { this.set(i, t, 40, 0, 0, 0, 0.2, 0); this.doom = true; return false; } // already inside
    let l2 = (h * G) ** 2, E2 = (f * f) / D - 1, ok = true, tries = 0; // energy^2 - 1
    let u1 = 0, u2 = 0, u3 = 0;
    for (;;) { // the three places where a radial speed of zero is possible: 2 l^2 u^3 - l^2 u^2 + 2 u + E2 = 0
      const b = 1 / l2, c = E2 / (2 * l2), Q = (0.25 - 3 * b) / 9, R = (-0.25 + 4.5 * b + 27 * c) / 54;
      if (Q > 0 && R * R < Q * Q * Q) { const th = Math.acos(R / sqrt(Q * Q * Q)), s = -2 * sqrt(Q); u3 = s * cos((th + 2 * PI) / 3) + 1 / 6; u2 = s * cos((th - 2 * PI) / 3) + 1 / 6; if (u2 > u3) { const w = u2; u2 = u3; u3 = w; } for (let k = 0; k < 2; k++) u2 -= (((u2 - 0.5) * u2 + b) * u2 + c) / ((3 * u2 - 1) * u2 + b); u1 = -c / (u2 * u3); if (2 / (u1 + u2) > 6 + (2 * (u2 - u1)) / (u1 + u2) + 0.05) break; }
      ok = false; if (++tries > 60) { E2 = clamp(E2, -0.02, 0.02); tries = 0; this.doom = true; } l2 = max(l2 * 1.002, 16); // too little turning: it will go in on its return. Until then this orbit is nearly right
    }
    const p = 2 / (u1 + u2), e = (u2 - u1) / (u2 + u1), q = 1 / u2, S = sqrt((p - 2) ** 2 - 4 * e * e) * sqrt(p), h0 = S / (p * sqrt(p - 4)), h1 = h0 * (2 / p + 1 / (p - 4));
    this.p[i] = p; this.e[i] = e; this.q[i] = q; this.E[i] = E2 / 2; const al = (2 * u1 * u2) / (u1 + u2); this.al[i] = al; this.ka[i] = h0 * q + h1 * p; this.kb[i] = h0 * e;
    const u = clamp(1 / r, max(u1, 0) + 1e-15, u2), tn = sqrt(max(0, u2 - u) / (u - u1)), sg = vr < 0 ? -1 : 1, chi = 2 * Math.atan(tn), w = ((1 - e) / (1 + e)) * tn * tn;
    const Aw = abs(w) < 1e-3 ? 1 - w / 3 + (w * w) / 5 : w > 0 ? Math.atan(sqrt(w)) / sqrt(w) : Math.atanh(min(1 - 1e-12, sqrt(-w))) / sqrt(-w), s = ((2 * sqrt(p)) / (1 + e)) * tn * Aw; stumpff(al * s * s);
    this.tp[i] = t - sg * (this.ka[i] * s + this.kb[i] * s * s * s * ST[1] + this.table(this.T, i, chi));
    this.turn[i] = 2 * this.table(this.D, i, PI);
    if (al > 0) { const sP = PI / sqrt(al); stumpff(PI * PI); this.P[i] = 2 * (this.ka[i] * sP + this.kb[i] * sP * sP * sP * ST[1] + this.table(this.T, i, PI)); } else this.P[i] = Infinity;
    const ph = sg * (chi + this.table(this.D, i, chi)), c = cos(ph), d = sin(ph), rx = x / r, ry = y / r, rz = z / r, nx = hx / h, ny = hy / h, nz = hz / h, tx = ny * rz - nz * ry, ty = nz * rx - nx * rz, tz = nx * ry - ny * rx;
    this.ex[i] = c * rx - d * tx; this.ey[i] = c * ry - d * ty; this.ez[i] = c * rz - d * tz; this.fx[i] = d * rx + c * tx; this.fy[i] = d * ry + c * ty; this.fz[i] = d * rz + c * tz; this.warm[i] = NaN;
    return ok;
  }
  /** Anomaly s for a time after the closest point: a s + b s^3 c3 = T. */
  static solve(a: number, b: number, al: number, T: number, from = NaN): number {
    let s = from;
    if (!(s === s)) { const w = (3 * T) / b, k = (2 * a) / b, y = cbrt(w + (w < 0 ? -1 : 1) * sqrt(w * w + k * k * k)); s = y - k / y; } // parabola first
    if (al > 0) { const q = al * s * s; if (q > 3.5) { const top = PI / sqrt(al); s = clamp(s * (1 + 0.012 * q), -top, top); } }
    else if (al * s * s < -1) { const k = sqrt(-al), g = log((2 * abs(T) * k * k * k) / b + 1.8) / k; if (g < abs(s)) s = s < 0 ? -g : g; } // escaping fast: Danby's first guess
    for (let it = 0; it < 9; it++) {
      const s2 = s * s; stumpff(al * s2); const c2 = ST[0], c3 = ST[1], F = s * (a + b * s2 * c3) - T, d1 = a + b * s2 * c2, ds = (-F * d1) / (d1 * d1 - 0.5 * F * b * s * (1 - al * s2 * c3)); s += ds; // Halley
      if (abs(ds) < 1e-3 * abs(s) + 1e-12) break; // the next error would be about its cube
    }
    stumpff(al * s * s); return s;
  }
  /** Where drop i is at time t. */
  put(i: number, t: number): void {
    let T = t - this.tp[i], lap = 0; const P = this.P[i], q = this.q[i], e = this.e[i], al = this.al[i];
    if (T > 0.5 * P) { lap = round(T / P); T -= lap * P; } else if (T < -0.5 * P) T = -0.5 * P;
    if (this.p0 > 60 && !this.fine) { // far from the hole: the extra turning is small, and the last term in time is a few seconds at most (its end value will do)
      const lead = this.T[0][STEP], s = Orbits.solve(this.ka[i], this.kb[i], al, T < 0 ? T + lead : T - lead), s2 = s * s, r = q + e * s2 * ST[0], x = q - s2 * ST[0], y = sqrt(q * (1 + e)) * s * (1 - al * s2 * ST[1]);
      const u = abs(x), v = abs(y), g = u > v ? v / u : u / v, g2 = g * g; let an = g * (0.99997726 + g2 * (-0.33262347 + g2 * (0.19354346 + g2 * (-0.11643287 + g2 * (0.05265332 - g2 * 0.01172120))))); if (v > u) an = PI / 2 - an; if (x < 0) an = PI - an; // angle to 0.00001
      const w = (an / PI) * STEP, j = min(STEP - 1, w | 0), D = this.D[0]; let d = ((D[j] + (w - j) * (D[j + 1] - D[j])) * this.p0) / this.p[i]; if (s < 0) d = -d; d += lap * this.turn[i];
      let c, k; if (abs(d) < 0.25) { const d2 = d * d; c = 1 - d2 * (0.5 - d2 * (1 / 24 - d2 / 720)); k = d * (1 - d2 * (1 / 6 - d2 * (1 / 120 - d2 / 5040))); } else { c = cos(d); k = sin(d); }
      const z = s < 0 ? -abs(y) : abs(y), X = c * x - k * z, Y = k * x + c * z; this.r = r; this.X = X * this.ex[i] + Y * this.fx[i]; this.Y = X * this.ey[i] + Y * this.fy[i]; this.Z = X * this.ez[i] + Y * this.fz[i]; return;
    }
    const a = this.ka[i], b = this.kb[i], o = sqrt(q * (1 + e)), lead = this.T[0][STEP]; let s = Orbits.solve(a, b, al, T < 0 ? T + lead : T - lead), chi = 0;
    for (let k = 0; ; k++) { const s2 = s * s; chi = atan2(o * s * (1 - al * s2 * ST[1]), q - s2 * ST[0]); if (chi * s < 0) chi = s < 0 ? -PI : PI; if (k === 8) break; const ds = (T - this.table(this.T, i, chi) - s * (a + b * s2 * ST[1])) / (a + b * s2 * ST[0]); if (abs(ds) < 1e-7 * abs(s) + 1e-12) break; s += ds; stumpff(al * s * s); }
    this.at(i, q + e * s * s * ST[0], chi, lap);
  }
  /** Place on the sky of the orbit at distance r and angle chi, after `lap` full turns. */
  at(i: number, r: number, chi: number, lap: number): void {
    const ph = chi + this.table(this.D, i, chi) + lap * this.turn[i], c = r * cos(ph), d = r * sin(ph); this.r = r;
    this.X = c * this.ex[i] + d * this.fx[i]; this.Y = c * this.ey[i] + d * this.fy[i]; this.Z = c * this.ez[i] + d * this.fz[i];
  }
}

// ================================================================== the run
interface Shot { t: number; c: Float64Array; w: Float32Array; T: Float32Array; h: Float32Array } // time, centre (6), particles (6 each), temperature, size

export interface Shred {
  setup: Required<Omit<ShredSetup, 'lab'>>;
  star: Victim; limits: Limits; forecast: Forecast;
  /** Compute for about this many milliseconds (a single step can take 15). True when all is done. */
  work(ms: number): boolean;
  progress: number; // 0 to 1
  ready: number; // years: at(t) is right up to here; Infinity when done
  done: boolean;
  from: number; to: number; // years, ends of the timeline
  /** Place on the ribbon (0 to 1) to years, and back. Even steps near the pass, then ever longer ones: hours, days, months, years. */
  timeline(u: number): number; place(t: number): number;
  drops(): Drops;
  at(t: number, out: Drops): void;
  mass: Float32Array; // Suns in each drop
  /** Known when done: FATE.free, FATE.falling or FATE.core for each drop, whatever the time. For colouring by what will become of it. */
  end: Uint8Array;
  /** Middle of the star, or of what is left of it, AU and AU a year. */
  middle(t: number): { x: number; y: number; vx: number; vy: number };
  /** Where a camera should look and how wide, AU. */
  look(t: number): { x: number; y: number; r: number };
  // answers, once done
  outcome: Outcome; left: number; // share of the star that survives
  first: number; peak: number; rate: number; // years, years, Suns a year
  spread: number; // energy spread of the gas (90% of it lies within +- this), in units of G hole R / tidal^2
  cross: number; // AU, where the returning stream meets the one still coming in
  fallback(t: number): number; // Suns a year
  light(t: number): Light;
  events: ShredEvent[];
  facts(t: number): Fact[];
}

const num = (x: number): string => { // 1,234 or 2.3 million
  const a = abs(x); if (!(a > 0)) return '0'; const r = (v: number): string => (v >= 100 ? round(v) : v >= 10 ? round(v) : round(v * 10) / 10).toLocaleString('en-US');
  return a >= 1e15 ? `10^${round(Math.log10(a))}` : a >= 1e12 ? `${r(x / 1e12)} trillion` : a >= 1e9 ? `${r(x / 1e9)} billion` : a >= 1e6 ? `${r(x / 1e6)} million` : a >= 1000 ? (round(x / 10 ** (floor(Math.log10(a)) - 1)) * 10 ** (floor(Math.log10(a)) - 1)).toLocaleString('en-US') : a >= 10 ? String(round(x)) : a >= 1 ? String(round(x * 10) / 10) : String(Number(x.toPrecision(2)));
};
const one = (n: string, w: string): string => `${n} ${w}${n === '1' ? '' : 's'}`;
/** A stretch of time in plain words. */
export function span(years: number): string {
  const s = abs(years) * YEAR_S; if (s < 90) return one(num(s), 'second'); if (s < 5400) return one(num(s / 60), 'minute'); if (s < 129600) return one(num(s / 3600), 'hour'); if (s < 86400 * 120) return one(num(s / 86400), 'day'); if (years < 2) return one(num(abs(years) * 12), 'month'); return one(num(abs(years)), 'year');
}
const suns = (m: number): string => (num(m) === '1' ? '1 Sun' : `${num(m)} Suns`);
const far = (au: number): string => (au < 0.02 ? `${num(au * AU_KM)} km` : `${num(au)} AU`);

export function makeShred(input: ShredSetup): Shred {
  const hole = clamp(input.hole, 1e3, 1e9), v0 = victim(input.star), lim = limits(hole, v0.mass), depth = input.depth >= lim.swallowed && lim.swallowed < Infinity ? min(input.depth, 2 * lim.swallowed) : clamp(input.depth, 0.2, max(0.2, lim.most)), half = round(clamp(input.gas ?? 3000, 600, 40000) / 2), N = round(clamp(input.drops ?? 12000, 500, 60000)), seed = input.seed ?? 1, settle = clamp(input.settle ?? 1, 0.02, 100);
  const index = input.lab?.index ?? v0.index, star: Victim = index === v0.index ? v0 : { ...v0, index, dense: polytrope(index).dense };
  // star units: G = mass = radius = 1
  const AU1 = star.R * SUN_R, YR1 = sqrt(AU1 ** 3 / (GM * star.mass)), M = hole / star.mass, c2 = input.lab?.newton ? 1e14 : (C * C * AU1) / (GM * star.mass), ic = 1 / c2, rt = cbrt(M), rp = rt / depth, rg = M * ic, tg = rg / sqrt(c2); // tg: hole's unit of time
  const T1 = (G_CGS_FREE_T * MU * star.mass) / star.R; // K for P / rho = 1
  const swallow = depth >= lim.swallowed && lim.swallowed < Infinity && !input.lab?.newton; // a fall from far away with less turning than this goes in
  // The star's own path: energy zero (parabola). Angular momentum from the closest distance; if there is none, less than 4 GM/c, shrinking with depth
  const l = swallow ? M * sqrt(ic) * (4 - 1.3 * (1 / rg) * sqrt((2 * rg) / rt)) * sqrt(rp / (4 * rg)) * 0.999 : rp * sqrt((2 * M) / (rp - 2 * rg));
  const horizon = 2 * rg, near = 2.1 * rg;

  const s0 = F64(6); let t0 = 0, after: Orbits | null = null; const r0 = max(2.6 * rt, swallow ? 3.2 * rg + 2 : 1.25 * rp); // gas is followed from here
  const speeds = (r: number, inward: number): [number, number] => { const f = 1 - (2 * rg) / r, u = (l * l) / (r * r); return [inward * f * sqrt(max(0, 1 - f * (1 + u * ic)) * c2), (f * l) / r]; }; // dr/dt, r dphi/dt for energy zero
  const wayIn: number[][] = []; // the way in: t, x, y, vx, vy
  const fr = 3.2 * max(2.6 * rt, 2.2 * rp, swallow ? 9 * rg : 0); // where the timeline begins
  if (swallow) {
    const s = F64(6), [a, b] = speeds(fr, -1); s[0] = fr; s[3] = a; s[4] = b; let t = 0; wayIn.push([0, s[0], s[1], s[3], s[4]]);
    for (let i = 0; i < 20000; i++) { const r = hypot(s[0], s[1]); if (r < near) break; const f = 1 - horizon / r, dt = 0.02 * sqrt(r ** 3 / M) * min(1, 3 * f + 0.05); fall(M, ic, s, dt); t += dt; wayIn.push([t, s[0], s[1], s[3], s[4]]); }
    const end = wayIn[wayIn.length - 1], turn = -atan2(end[2], end[1]), c = cos(turn), d = sin(turn); for (const w of wayIn) { w[0] -= end[0]; const [, x, y, u, v] = w; w[1] = c * x - d * y; w[2] = d * x + c * y; w[3] = c * u - d * v; w[4] = d * u + c * v; } // reaches the edge on +x at t = 0
  } else {
    const s = F64(6), [, vt] = speeds(rp, 0); s[0] = rp; s[4] = vt; let t = 0; wayIn.push([0, s[0], s[1], s[3], s[4]]); // backwards from the closest point
    while (hypot(s[0], s[1]) < fr) { const d = 0.012 * sqrt(rp ** 3 / M) * (hypot(s[0], s[1]) / rp) ** 1.5; fall(M, ic, s, -d); t -= d; wayIn.push([t, s[0], s[1], s[3], s[4]]); } wayIn.reverse();
  }
  const comes = (t: number, o: Float64Array): void => { // the star's middle on its way in, star units
    let a = 0, b = wayIn.length - 1; if (t >= 0) a = b - 1; else while (b - a > 1) { const m = (a + b) >> 1; if (wayIn[m][0] <= t) a = m; else b = m; }
    herm(wayIn[a], wayIn[a + 1], min(t, 0), o);
  };
  const herm = (A: number[], B: number[], t: number, o: Float64Array): void => { const h = B[0] - A[0], u = clamp((t - A[0]) / h, 0, 1), u2 = u * u, u3 = u2 * u; for (let k = 0; k < 2; k++) { const p = A[1 + k], q = B[1 + k], a = A[3 + k] * h, b = B[3 + k] * h; o[k] = p * (1 - 3 * u2 + 2 * u3) + a * (u - 2 * u2 + u3) + q * (3 * u2 - 2 * u3) + b * (u3 - u2); o[3 + k] = (p * (6 * u2 - 6 * u) + a * (1 - 4 * u + 3 * u2) + q * (6 * u - 6 * u2) + b * (3 * u2 - 2 * u)) / h; } };
  { const w = wayIn[max(0, wayIn.findIndex((w) => hypot(w[1], w[2]) <= r0))]; t0 = w[0]; s0.set([w[1], w[2], 0, w[3], w[4], 0]); } // moment the gas computation starts
  const tA = wayIn[0][0]; // start of the timeline, star units
  const tC = min(40, max(5, 0.45 * sqrt(M))); // a core is followed to here (star's own time units after the pass); near light holes only until the first gas turns back
  const tS = min(tC, 4.5 - (index - 1.5) / 1.5 + (depth < lim.touch * 1.05 ? 1 : 0)); // gas forces at least to here

  // ---------------------------------------------------------------- state filled by the computation
  const shots: Shot[] = []; let gas!: Gas, orbit!: Orbits, coreOrbit: Orbits | null = null, own!: Float32Array, coreM = 0, coreSpin = 0, coreAt = 0;
  const par = new Int32Array(4 * N), wei = new Float32Array(4 * N), flip = new Int8Array(N), mass = new Float32Array(N), dest = new Uint8Array(N), rnd = F64(N), back = F64(N), sEnd = new Float32Array(N), TEnd = new Float32Array(N), lost = new Uint8Array(N), meetX = F64(N), meetT = F64(N);
  let curve: { lt: Float64Array; y: Float64Array } = { lt: F64(0), y: F64(0) }, fedCurve = F64(0);
  const W = F64(6 * 2 * half), WT = F64(half), WH = F64(half), CC = F64(6);

  const self: Shred = {
    setup: { hole, star: star.mass, depth, gas: 2 * half, drops: N, seed, settle }, star, limits: lim, forecast: forecast({ hole, star: star.mass, depth }),
    progress: 0, ready: t0 * YR1, done: false, from: tA * YR1, to: swallow ? -tA * YR1 * 0.15 : 10, mass, end: dest, outcome: 'torn', left: 0, first: NaN, peak: NaN, rate: 0, spread: 0, cross: NaN, events: [],
    work, timeline, place, drops, at, middle, look, fallback, light, facts,
  };
  const job = compute();
  function work(ms: number): boolean { const end = performance.now() + ms; while (!self.done) { const r = job.next(); if (r.done) { self.done = true; self.progress = 1; self.ready = Infinity; } else self.progress = r.value; if (performance.now() >= end) break; } return self.done; }

  // ---------------------------------------------------------------- the computation, one step at a time
  function* compute(): Generator<number, void> {
    const key = `${round(index * 1000)}|${half}|${seed}`; let calm = rested.get(key);
    if (!calm) { const it = settleStar(index, half, seed); for (;;) { const r = it.next(); if (r.done) { calm = r.value; break; } yield 0.12 * r.value; } if (rested.size > 8) rested.clear(); rested.set(key, calm); }
    const g = (gas = calm.copy()); scatter(calm);
    const X = F64(half), Y = F64(half), Z = F64(half), U = F64(half), V = F64(half), Wz = F64(half), PU = F64(half), PV = F64(half), PW = F64(half), AX = F64(half), AY = F64(half), AZ = F64(half), a = F64(3), b = F64(3), s = s0.slice(); let t = t0;
    // at rest in the star's own frame, seen from far away
    let fr = rest(M, ic, s); const s2 = s.slice(), eps = 1e-4 * sqrt(r0 ** 3 / M); fall(M, ic, s2, eps); const f2 = rest(M, ic, s2); let dB = fr.B.map((v, i) => (f2.B[i] - v) / eps); const det = fr.B[0] * fr.B[3] - fr.B[1] * fr.B[2];
    const inv = (p: number, q: number): [number, number] => [(fr.B[3] * p - fr.B[1] * q) / det, (fr.B[0] * q - fr.B[2] * p) / det];
    for (let i = 0; i < half; i++) { const [x, y] = inv(g.x[i], g.y[i]); X[i] = x; Y[i] = y; Z[i] = g.z[i]; const [u, v] = inv(-(dB[0] * x + dB[1] * y), -(dB[2] * x + dB[3] * y)); U[i] = u; V[i] = v; }
    PU.set(U); PV.set(V); let am = 0;
    const local = (): void => { const [A, B, D, E] = fr.B, G = fr.G; for (let i = 0; i < half; i++) { const k = g.id[i], x = X[k], y = Y[k], u = PU[k], v = PV[k]; g.x[i] = A * x + B * y; g.y[i] = D * x + E * y; g.z[i] = Z[k]; g.ux[i] = G * (A * u + B * v + dB[0] * x + dB[1] * y); g.uy[i] = G * (D * u + E * v + dB[2] * x + dB[3] * y); g.uz[i] = G * PW[k]; } };
    const forces = (): void => {
      pull(M, ic, s[0], s[1], 0, s[3], s[4], 0, b); const [q0, q1, q2, q3] = fr.Q, qz = 1 / (fr.G * fr.G); am = 0;
      for (let i = 0; i < half; i++) { const k = g.id[i], fx = g.ax[i] + g.gx[i], fy = g.ay[i] + g.gy[i], fz = g.az[i] + g.gz[i]; pull(M, ic, s[0] + X[k], s[1] + Y[k], Z[k], s[3] + PU[k], s[4] + PV[k], PW[k], a); AX[k] = a[0] - b[0] + q0 * fx + q1 * fy; AY[k] = a[1] - b[1] + q2 * fx + q3 * fy; AZ[k] = a[2] + qz * fz; const e = (AX[k] ** 2 + AY[k] ** 2 + AZ[k] ** 2) / (g.h[i] * g.h[i]); if (e > am) am = e; }
    };
    const shoot = (): void => { const w = new Float32Array(6 * half), T = new Float32Array(half), h = new Float32Array(half); for (let i = 0; i < half; i++) { const k = g.id[i], o = 6 * k; w[o] = X[k]; w[o + 1] = Y[k]; w[o + 2] = Z[k]; w[o + 3] = U[k]; w[o + 4] = V[k]; w[o + 5] = Wz[k]; T[k] = (T1 * g.P[i]) / g.rho[i]; h[k] = g.h[i]; } shots.push({ t, c: s.slice(), w, T, h }); self.ready = t * YR1; };
    local(); g.sort(); g.boxes(); g.lists(); g.density(); g.force(true); g.gravity(); forces(); shoot();
    let dt = 0.4 / g.sig, n = 0, since = 0, grown = 0, next = t; const stop = swallow ? Infinity : tC, inside = max(2.6 * rg, 2.1 * rg + 2), cfl = 0.8;
    const lap = (): number => { const r = hypot(s[0], s[1]); return min(max(0.12, 0.08 * t), 0.2 * sqrt(r ** 3 / M)); }; next += lap();
    let low = Infinity, mark = 0; const full = g.rho[g.densest()]; // lowest crowding of the middle so far
    while (t < stop) {
      const r = hypot(s[0], s[1]); if (!swallow && depth > 1.05 * lim.torn) { // one rest frame for the whole star is only right while it is small. In very deep dives the stream bends round the hole: by then every bit falls freely
        let w = 0, q = 0; for (let i = 0; i < half; i++) { const k = g.id[i]; w += g.m[i]; q += g.m[i] * (X[k] * X[k] + Y[k] * Y[k]); } if ((1.5 * sqrt(q / w) * rg) / (r * r) > 0.03 && t > -0.5 * sqrt(rp ** 3 / M)) break;
      }
      if (!swallow && t > 1) { const now = g.rho[g.densest()]; if (now < low) { low = now; mark = t; } if (t > tS && (low > 0.45 * full || (now > 1.12 * low && t > mark + 0.4))) { whole = true; break; } if (t > 1.3 * tS && now < 0.01 * full) break; } // closed up again; or so thin that nothing will bring it back
      if (swallow && r < inside) break;
      dt = min((cfl / g.sig) * fr.G, 0.3 / sqrt(sqrt(am)), 0.04 * sqrt(r ** 3 / M), 1.3 * dt, max(1e-9, stop - t)); const H = dt / 2;
      for (let i = 0; i < half; i++) { U[i] += H * AX[i]; V[i] += H * AY[i]; Wz[i] += H * AZ[i]; X[i] += dt * U[i]; Y[i] += dt * V[i]; Z[i] += dt * Wz[i]; PU[i] = U[i] + H * AX[i]; PV[i] = V[i] + H * AY[i]; PW[i] = Wz[i] + H * AZ[i]; if (Z[i] < 0) { Z[i] = -Z[i]; Wz[i] = abs(Wz[i]); PW[i] = abs(PW[i]); } }
      for (let i = 0; i < half; i++) g.A[i] = max(0.5 * g.A[i], g.A[i] + (dt / fr.G) * g.dA[i]);
      g.sizes(dt / fr.G); fall(M, ic, s, dt); t += dt; n++; since++; const p = fr; fr = rest(M, ic, s); dB = fr.B.map((v, i) => (v - p.B[i]) / dt); local();
      if (n % 12 === 0) g.sort(); const fresh = n % 3 === 0; if (fresh) { g.boxes(); g.lists(); } g.density(); g.force(true); grown += (dt / fr.G) * sqrt(4 * PI * g.rho[g.densest()]); if (since >= 4 || grown > 0.28) { if (!fresh) g.boxes(); g.gravity(); since = 0; grown = 0; } forces();
      for (let i = 0; i < half; i++) { U[i] += H * AX[i]; V[i] += H * AY[i]; Wz[i] += H * AZ[i]; PU[i] = U[i]; PV[i] = V[i]; PW[i] = Wz[i]; }
      if (t >= next) { shoot(); next = t + lap(); }
      yield t < tS ? 0.12 + (0.7 * (t - t0)) / ((swallow ? 0 : tS) - t0) : 0.82 + 0.1 * (log(t / tS) / log(tC / tS));
    }
    if (swallow) { yield* plunge(); return; }
    shoot(); if (whole) yield* coast(); else own = new Float32Array(half); yield* finish();
    // -------- pressure is over; a core that survived still pulls on the tails near it. Its mass counts as round
    function* coast(): Generator<number, void> {
      const m = F64(half), T = F64(half), h = F64(half); for (let i = 0; i < half; i++) { const k = g.id[i]; m[k] = g.m[i]; T[k] = (T1 * g.P[i]) / g.rho[i]; h[k] = g.h[i]; }
      const top = g.id[g.densest()], ord = Array.from({ length: half }, (_, i) => i), R = F64(half), Mi = F64(half), hard = new Uint8Array(half), tT = t; let cx = X[top], cy = Y[top], cu = U[top], cv = V[top], hill = 0, held = 0;
      const round1 = (): void => { for (let i = 0; i < half; i++) R[i] = sqrt((X[i] - cx) ** 2 + (Y[i] - cy) ** 2 + Z[i] ** 2); ord.sort((p, q) => R[p] - R[q]); let w = 0; for (const i of ord) { Mi[i] = w + m[i]; w += 2 * m[i]; } };
      const grip = (i: number): number => 0.5 * ((U[i] - cu) ** 2 + (V[i] - cv) ** 2 + Wz[i] ** 2) - Mi[i] / (R[i] + 1e-3); // below 0: slower than the star's escape speed
      // what belongs to the star: slower than its escape speed, and nearer than where the hole's pull wins (Hill)
      const holds = (move: boolean): void => { for (let k = 0; k < 12; k++) { round1(); hill = cbrt((held || 0.3) / (3 * M)) * hypot(s[0], s[1]); let w = 0, px = 0, py = 0, pu = 0, pv = 0; for (let i = 0; i < half; i++) if (R[i] < hill && grip(i) < 0) { w += m[i]; px += m[i] * X[i]; py += m[i] * Y[i]; pu += m[i] * U[i]; pv += m[i] * V[i]; } if (!(w > 0)) { held = 0; return; } held = 2 * w; if (move) { cx = px / w; cy = py / w; cu = pu / w; cv = pv / w; } } };
      holds(true);
      // deep inside: goes round and settles by itself, so it is only carried along from here
      for (let i = 0; i < half; i++) { const e = grip(i); if (R[i] < 0.5 * hill && e < 0 && -Mi[i] / e < 0.6 * hill) hard[i] = 1; }
      const RX = F64(half), RY = F64(half), d = F64(3); for (let i = 0; i < half; i++) { RX[i] = X[i] - cx; RY[i] = Y[i] - cy; }
      const pullAll = (): void => { pull(M, ic, s[0], s[1], 0, s[3], s[4], 0, b); pull(M, ic, s[0] + cx, s[1] + cy, 0, s[3] + cu, s[4] + cv, 0, d); for (let i = 0; i < half; i++) { if (hard[i]) continue; pull(M, ic, s[0] + X[i], s[1] + Y[i], Z[i], s[3] + U[i], s[4] + V[i], Wz[i], a); const r2 = R[i] * R[i] + 0.01, f = -Mi[i] / (r2 * sqrt(r2)); AX[i] = a[0] - b[0] + f * (X[i] - cx); AY[i] = a[1] - b[1] + f * (Y[i] - cy); AZ[i] = a[2] + f * Z[i]; } };
      round1(); pullAll(); let k = 0, nextS = t * 1.12; const T0 = T.slice(), h0 = h.slice();
      const tE = max(tC, 2 * tT);
      while (t < tE) {
        let quick = 1e9; for (let i = 0; i < half; i++) if (!hard[i]) { const q = (R[i] * R[i] + 0.01) ** 1.5 / Mi[i]; if (q < quick) quick = q; } const dt = min(0.06 * (t / tT), 0.15 * sqrt(quick), 0.03 * sqrt(hypot(s[0], s[1]) ** 3 / M), tE - t + 1e-9), H = dt / 2; for (let i = 0; i < half; i++) if (!hard[i]) { U[i] += H * AX[i]; V[i] += H * AY[i]; Wz[i] += H * AZ[i]; X[i] += dt * U[i]; Y[i] += dt * V[i]; Z[i] += dt * Wz[i]; }
        cu += H * (d[0] - b[0]); cv += H * (d[1] - b[1]); const ox = cx, oy = cy; cx += dt * cu; cy += dt * cv; for (let i = 0; i < half; i++) if (hard[i]) { X[i] += cx - ox; Y[i] += cy - oy; U[i] = cu; V[i] = cv; Wz[i] = 0; }
        fall(M, ic, s, dt); t += dt; if (++k % 2 === 0) round1(); else for (let i = 0; i < half; i++) R[i] = sqrt((X[i] - cx) ** 2 + (Y[i] - cy) ** 2 + Z[i] ** 2);
        pullAll(); for (let i = 0; i < half; i++) if (!hard[i]) { U[i] += H * AX[i]; V[i] += H * AY[i]; Wz[i] += H * AZ[i]; } cu += H * (d[0] - b[0]); cv += H * (d[1] - b[1]);
        if (t >= nextS || t >= tE) { nextS = t * 1.12; const thin = (tT / t) ** (4 / 3), big = (t / tT) ** (2 / 3), w = new Float32Array(6 * half); for (let i = 0; i < half; i++) { const o = 6 * i; w[o] = X[i]; w[o + 1] = Y[i]; w[o + 2] = Z[i]; w[o + 3] = U[i]; w[o + 4] = V[i]; w[o + 5] = Wz[i]; T[i] = hard[i] ? T0[i] : T0[i] * thin; h[i] = hard[i] ? h0[i] : h0[i] * big; } shots.push({ t, c: s.slice(), w, T: Float32Array.from(T), h: Float32Array.from(h) }); self.ready = t * YR1; }
        if (k % 8 === 0) yield 0.92 + (0.06 * (t - tT)) / (tE - tT);
      }
      holds(false); own = new Float32Array(half); coreM = 0; let spin = 0, inertia = 0; for (let i = 0; i < half; i++) if (hard[i] || (R[i] < hill && grip(i) < 0)) { own[i] = 1; coreM += 2 * m[i]; }
      if (coreM < 0.02) { own.fill(0); coreM = 0; }
      for (let i = 0; i < half; i++) { const k = g.id[i]; if (own[k]) { const p = RX[k], q = RY[k]; spin += g.m[i] * (p * g.uy[i] - q * g.ux[i]); inertia += g.m[i] * (p * p + q * q); } }
      coreSpin = inertia > 0 ? clamp(spin / inertia, -0.5, 0.5) * 0.5 : 0; coreAt = t; middleEnd.set([cx, cy, cu, cv]);
    }
    // -------- a star that goes in: free fall for each particle, until it reaches the edge
    function* plunge(): Generator<number, void> {
      const S = F64(6), P = F64(6 * half); for (let k = 0; k < half; k++) P.set([s[0] + X[k], s[1] + Y[k], Z[k], s[3] + U[k], s[4] + V[k], Wz[k]], 6 * k); const T = shots[shots.length - 1].T, h = shots[shots.length - 1].h, end = 40 * tg; const q = s.slice(), old = F64(6); let out = half;
      while (t < end || (out > 0 && t < 400 * tg)) {
        const dt = (t < end ? 0.25 : 1) * tg; const step = (S: Float64Array): void => { const r = hypot(S[0], S[1], S[2]), f = 1 - horizon / r; if (r < 1.004 * horizon) { S[3] = S[4] = S[5] = 0; return; } const n = max(1, ceil(0.12 / max(0.02, f))); for (let j = 0; j < n; j++) { old.set(S); fall(M, ic, S, dt / n); if (!(hypot(S[0], S[1], S[2]) > 1.002 * horizon)) { S.set(old); const c = (1.002 * horizon) / hypot(S[0], S[1], S[2]); S[0] *= c; S[1] *= c; S[2] *= c; S[3] = S[4] = S[5] = 0; break; } } };
        out = 0; for (let k = 0; k < half; k++) { S.set(P.subarray(6 * k, 6 * k + 6)); step(S); P.set(S, 6 * k); if (hypot(S[0], S[1], S[2]) > 1.02 * horizon) out++; } step(q); t += dt;
        const w = new Float32Array(6 * half); for (let k = 0; k < half; k++) for (let j = 0; j < 6; j++) w[6 * k + j] = P[6 * k + j] - q[j]; shots.push({ t, c: q.slice(), w, T, h }); self.ready = t * YR1; yield 0.92;
      }
      own = new Float32Array(half); dest.fill(FATE.gone); self.outcome = 'swallowed'; self.left = 0; self.to = t * YR1; yield* tell();
    }
  }
  const middleEnd = F64(4); let whole = false, over = false; // whole: a core closed up again. over: the physics is done, every moment can be asked for

  // ---------------------------------------------------------------- drops: four gas particles each, and a fixed share of them
  function scatter(g: Gas): void {
    const rn = dice(seed + 77), order = new Int32Array(half); for (let i = 0; i < half; i++) order[g.id[i]] = i; let i = 0; const per = N / half, cut: number[] = [], d2: number[] = [];
    for (let k = 0; k < half; k++) {
      const want = round((k + 1) * per) - i; if (want <= 0) continue; cut.length = d2.length = 0;
      for (let e = g.ns[k]; e < g.ns[k + 1]; e++) { const j = g.nb[e], q = j < 0 ? ~j : j, dz = g.z[k] - (j < 0 ? -g.z[q] : g.z[q]), d = (g.x[k] - g.x[q]) ** 2 + (g.y[k] - g.y[q]) ** 2 + dz * dz; let p = cut.length; while (p > 0 && d2[p - 1] > d) p--; if (p < 14) { cut.splice(p, 0, j); d2.splice(p, 0, d); if (cut.length > 14) { cut.length = 14; d2.length = 14; } } }
      for (let c = 0; c < want; c++, i++) {
        flip[i] = c % 2 ? -1 : 1; mass[i] = (2 * g.m[k] * star.mass) / want; const u = rn() - 0.5, v = rn() - 0.5, w = rn() - 0.5, f = [1 - 0.8 * (u + v + w), 0.8 * u, 0.8 * v, 0.8 * w]; rnd[i] = rn(); // even on all sides, so the cloud keeps its size
        for (let q = 0; q < 4; q++) { const j = q === 0 ? k : cut.length ? cut[floor(rn() * cut.length)] : k; par[4 * i + q] = j < 0 ? g.id[~j] + half : g.id[j]; wei[4 * i + q] = f[q]; }
      }
    }
    for (; i < N; i++) { par[4 * i] = par[4 * i + 1] = par[4 * i + 2] = par[4 * i + 3] = 0; wei[4 * i] = 1; flip[i] = 1; }
  }
  /** Gas particles at time t between two stored moments: W gets places (and their mirror images), CC the middle of the star. */
  function between(t: number): number {
    let a = 0, b = shots.length - 1; if (t >= shots[b].t) a = max(0, b - 1); else while (b - a > 1) { const m = (a + b) >> 1; if (shots[m].t <= t) a = m; else b = m; } b = min(shots.length - 1, a + 1);
    const A = shots[a], B = shots[b], h = max(1e-12, B.t - A.t), u = clamp((t - A.t) / h, 0, 1), u2 = u * u, u3 = u2 * u, p = 1 - 3 * u2 + 2 * u3, q = 3 * u2 - 2 * u3, v = (u - 2 * u2 + u3) * h, w = (u3 - u2) * h, aw = A.w, bw = B.w;
    for (let k = 0; k < half; k++) { const o = 6 * k, x = 3 * k, m = 3 * (k + half); W[x] = W[m] = p * aw[o] + q * bw[o] + v * aw[o + 3] + w * bw[o + 3]; W[x + 1] = W[m + 1] = p * aw[o + 1] + q * bw[o + 1] + v * aw[o + 4] + w * bw[o + 4]; const z = p * aw[o + 2] + q * bw[o + 2] + v * aw[o + 5] + w * bw[o + 5]; W[x + 2] = z; W[m + 2] = -z; WT[k] = A.T[k] + u * (B.T[k] - A.T[k]); WH[k] = A.h[k] + u * (B.h[k] - A.h[k]); }
    for (let k = 0; k < 3; k++) CC[k] = p * A.c[k] + q * B.c[k] + v * A.c[k + 3] + w * B.c[k + 3];
    return u;
  }

  // ---------------------------------------------------------------- after the computation: every drop on its orbit, and the answers
  function* finish(): Generator<number, void> {
    const L = shots[shots.length - 1], t = L.t / tg, k1 = 1 / rg, k2 = tg / rg, p0 = 2 / ((1 - 0) * 1) * (rp / rg); orbit = new Orbits(N, p0); const es: [number, number][] = [];
    for (let i = 0; i < N; i++) {
      if (i % 2000 === 1999) yield 0.98; const o = F64(6); let T = 0, h = 0, held = 0; for (let q = 0; q < 4; q++) { const j = par[4 * i + q], up = j < half, k = up ? j : j - half, w = wei[4 * i + q], s = up ? 1 : -1; for (let d = 0; d < 6; d++) o[d] += w * L.w[6 * k + d] * (d % 3 === 2 ? s : 1); if (q === 0) { T = L.T[k]; h = L.h[k]; } held += w * own[k]; }
      o[2] *= flip[i]; o[5] *= flip[i]; sEnd[i] = h; TEnd[i] = T;
      if (held > 0.5) { dest[i] = FATE.core; continue; }
      const x = L.c[0] + o[0], y = L.c[1] + o[1], z = o[2], u = L.c[3] + o[3], v = L.c[4] + o[4], w = o[5]; if (!orbit.set(i, t, x * k1, y * k1, z * k1, u * k2, v * k2, w * k2)) lost[i] = orbit.doom || orbit.p[i] < 0.5 * p0 ? 2 : 1; // 2: goes in now
      const E = energy(M, c2, x, y, z, u, v, w); es.push([E, mass[i]]);
      if (orbit.al[i] > 0) { dest[i] = FATE.falling; back[i] = (orbit.tp[i] + orbit.P[i]) * tg; meet(i); } else { dest[i] = FATE.free; back[i] = Infinity; }
    }
    if (coreM > 0) { coreOrbit = new Orbits(1, p0); coreOrbit.fine = true; const c = middleEnd; coreOrbit.set(0, t, (L.c[0] + c[0]) * k1, (L.c[1] + c[1]) * k1, 0, (L.c[3] + c[2]) * k2, (L.c[4] + c[3]) * k2, 0); }
    let mCore = 0, mAll = 0; for (let i = 0; i < N; i++) { mAll += mass[i]; if (dest[i] === FATE.core) mCore += mass[i]; } self.left = mCore / mAll; self.outcome = self.left > 0.995 ? 'untouched' : self.left > 0 ? 'partly' : 'torn';
    yield 0.985; rates(es); yield 0.987; rounding(); yield 0.99; yield* tell();
  }
  /** Where the outgoing gas meets the stream still coming in: half a turn after the closest point, counted with the extra turning. */
  function meet(i: number): void {
    const O = orbit, tot = (chi: number): number => chi + O['table'](O.D, i, chi); let a = PI / 2, b = PI; for (let k = 0; k < 30; k++) { const m = (a + b) / 2; if (tot(m) < PI) a = m; else b = m; }
    const chi = (a + b) / 2, e = min(O.e[i], 1 - 1e-12), tn = Math.tan(chi / 2), w = ((1 - e) / (1 + e)) * tn * tn, A = abs(w) < 1e-3 ? 1 - w / 3 : Math.atan(sqrt(w)) / sqrt(w), s = ((2 * sqrt(O.p[i])) / (1 + e)) * tn * A; stumpff(O.al[i] * s * s);
    meetX[i] = chi; meetT[i] = O.tp[i] + O.P[i] + O.ka[i] * s + O.kb[i] * s * s * s * ST[1] + O['table'](O.T, i, chi);
  }
  // ASSUMED: after the crossing the gas keeps its turning (angular momentum) while its orbit gets rounder, e = e0 exp(-t / tau). Along the way it obeys the orbit law
  // dchi/dt = (1 + e cos chi)^2 / p^1.5. All drops have nearly the same p and start at nearly the same angle, so this is worked out once for a few values of e0
  const ROWS = 24; let rows: { t: Float64Array; x: Float64Array; laps: number }[] = [], tauP = 1, chiM = PI, flat = 0; // time in units p^1.5
  function rounding(): void {
    if (!(self.first > 0)) return;
    const ps: number[] = [], xs: number[] = []; flat = 1e-6; for (let i = 0; i < N; i++) if (dest[i] === FATE.falling && !lost[i]) { ps.push(orbit.p[i]); xs.push(meetX[i]); flat = max(flat, 1 - orbit.e[i]); } if (!ps.length) return;
    ps.sort((a, b) => a - b); xs.sort((a, b) => a - b); tauP = (settle * self.first) / YR1 / tg / ps[ps.length >> 1] ** 1.5; chiM = xs[xs.length >> 1]; rows = [];
    for (let k = 0; k < ROWS; k++) {
      const e0 = 1 - max(1e-7, flat * (k / (ROWS - 1)) ** 2), T = [0], X = [chiM]; let t = 0, x = chiM, laps = 1; const f = (x: number, t: number): number => 1 / (1 + e0 * exp(-t / tauP) * cos(x)) ** 2;
      for (let j = 0; j < 40000; j++) {
        const w = 1 + e0 * exp(-t / tauP) * cos(x); let h = min(0.13, 0.15 * sqrt(2 * w), 0.1 * tauP * w * w * w); const end = 2 * PI * laps, on = x + h >= end - 1e-9; if (on) h = end - x;
        const a = f(x, t), b = f(x + h / 2, t + (h / 2) * a), c = f(x + h / 2, t + (h / 2) * b), d = f(x + h, t + h * c); t += (h / 6) * (a + 2 * b + 2 * c + d); x += h; T.push(t); X.push(x);
        if (on) { if (e0 * exp(-t / tauP) < 0.5 || laps >= 250) break; laps++; }
      }
      rows.push({ t: Float64Array.from(T), x: Float64Array.from(X), laps });
    }
  }
  function rates(es: [number, number][]): void {
    const unit = M / (rt * rt), B = 1200, top = 5 * max(1, M ** (-1 / 3) * 6), de = (2 * top) / B, H = F64(B); let tot = 0; es.sort((a, b) => a[0] - b[0]); for (const [E, m] of es) { const k = floor((E / unit + top) / de); if (k >= 0 && k < B) H[k] += m; tot += m; }
    if (tot < 1e-9 * star.mass || self.outcome === 'untouched') { curve = { lt: F64(2), y: F64(2) }; fedCurve = F64(2); return; }
    let c = 0, a5 = 0, a95 = 0, a02 = NaN; for (const [E, m] of es) { c += m / tot; if (!(a02 === a02) && c >= 0.004) a02 = E; if (c < 0.05) a5 = E; if (c < 0.95) a95 = E; } self.spread = (a95 - a5) / 2 / unit;
    const wid = 0.045 * self.spread, S = F64(B), K = ceil((4 * wid) / de), ker = F64(2 * K + 1); let ks = 0; for (let j = -K; j <= K; j++) ks += ker[j + K] = exp(-0.5 * ((j * de) / wid) ** 2); for (let i = 0; i < B; i++) { let s = 0; for (let j = -K; j <= K; j++) { const q = i + j; if (q >= 0 && q < B) s += H[q] * ker[j + K]; } S[i] = s / ks / de / unit; } // dM/dE
    // Kepler's third law turns energy into time of return: dM/dt = dM/dE (2 pi G M)^(2/3) / 3 t^(-5/3)
    const n = 1600, lt = F64(n), y = F64(n), f = (2 * PI * M) ** (2 / 3), tm = ((2 * PI * M) / (2 * abs(a02)) ** 1.5) * 0.35; let best = 0;
    for (let k = 0; k < n; k++) { const T = tm * exp((k / n) * log(1e5)), E = (-0.5 * f) / T ** (2 / 3) / unit, q = (E + top) / de - 0.5, j = floor(q); lt[k] = log(T * YR1); if (j < 0 || j > B - 2) continue; const w = max(0, S[j] + (q - j) * (S[j + 1] - S[j])); y[k] = ((w * f) / 3 / T ** (5 / 3)) / YR1; if (y[k] > y[best]) best = k; }
    // the last bit of gas near zero energy is too thin to count particles: carry on with the known laws, -5/3 torn, -9/4 with a core (Coughlin & Nixon 2019)
    const from = min(n - 1, best + round((log(12) / log(1e5)) * n)), pw = self.left > 0 ? -9 / 4 : -5 / 3; if (y[from] > 0) for (let k = from + 1; k < n; k++) y[k] = y[from] * exp(pw * (lt[k] - lt[from]));
    curve = { lt, y }; self.peak = exp(lt[best]); self.rate = y[best]; self.first = ((2 * PI * M) / (2 * abs(a02)) ** 1.5) * YR1; delay();
    const near = []; for (let i = 0; i < N; i += 7) if (dest[i] === FATE.falling && back[i] * YR1 < 1.3 * self.peak) near.push((orbit.p[i] / (1 + orbit.e[i] * cos(meetX[i]))) * rg * AU1); near.sort((a, b) => a - b); self.cross = near.length ? near[near.length >> 1] : NaN;
  }
  /** Slow drift of gas through a thick disc (Shakura & Sunyaev 1973): 1 / (alpha (H/R)^2 orbital rate), with alpha 0.1 and H/R 0.3 at twice the closest distance. */
  const drift = ((sqrt((2 * rp) ** 3 / M) / (0.1 * 0.3 * 0.3)) * YR1); // years
  function delay(): void { // Mockler et al. 2019, eq. for the viscous delay
    const { lt, y } = curve, n = lt.length; fedCurve = F64(n); let q = 0; for (let k = 1; k < n; k++) { const dt = exp(lt[k]) - exp(lt[k - 1]), d = exp(-dt / drift); q = q * d + 0.5 * (y[k] + y[k - 1]) * (1 - d); fedCurve[k] = q; }
  }
  const read = (Y: Float64Array, t: number): number => { const { lt } = curve, n = lt.length; if (n < 3 || !(t > 0)) return 0; const x = ((log(t) - lt[0]) / (lt[n - 1] - lt[0])) * (n - 1); if (x < 0) return 0; if (x >= n - 1) return Y[n - 1] * (t / exp(lt[n - 1])) ** (self.left > 0 ? -9 / 4 : -5 / 3); const j = floor(x); return Y[j] + (x - j) * (Y[j + 1] - Y[j]); };
  function fallback(t: number): number { return over ? read(curve.y, t) : NaN; }
  function light(t: number): Light {
    const back = over ? read(curve.y, t) : 0, fed = over && fedCurve.length > 2 ? read(fedCurve, t) : 0, mc2 = (SUN_KG * 299792458 ** 2) / YEAR_S / LSUN; // light of the Sun per Sun of mass a year
    // Eddington's limit for ionised gas like the Sun's (hydrogen share 0.70): 4 pi G M c / kappa, kappa = 0.2 (1 + X) cm2/g
    const limit = (4 * PI * 6.6743e-11 * SUN_KG * 299792458) / (0.02 * 1.7) / LSUN * hole, full = (1 - sqrt(8 / 9)) * fed * mc2; // 5.7%: energy given up on the way to the innermost orbit
    const high = full < limit ? full : limit * (1 + log(full / limit)), likely = min(0.01 * back * mc2, limit), low = min(4e-4 * back * mc2, limit);
    const T0 = 20000, eat = min(fed, (10 * limit) / mc2), ri = 6 * rg * AU1 * AU_KM * 1000, disc = eat > 0 ? 0.488 * ((3 * 6.6743e-11 * hole * SUN_KG * ((eat * SUN_KG) / YEAR_S)) / (8 * PI * 5.670374e-8 * ri ** 3)) ** 0.25 : 0;
    return { back, fed, limit, low: min(low, likely), likely, high: max(high, likely), watts: likely * LSUN, T: likely > 0 ? T0 : 0, disc };
  }

  // ---------------------------------------------------------------- the timeline
  const soft = 2.2 * YR1 * min(1, depth ** -0.75); // years: even pace within this of the pass
  const curveOf = (t: number): number => Math.asinh(t / soft), uA = (): number => curveOf(self.from), uB = (): number => curveOf(self.to);
  function timeline(u: number): number { const a = uA(); return soft * Math.sinh(a + clamp(u, 0, 1) * (uB() - a)); }
  function place(t: number): number { const a = uA(); return clamp((curveOf(t) - a) / (uB() - a), 0, 1); }

  function drops(): Drops { return { n: N, pos: new Float32Array(3 * N), size: new Float32Array(N), gas: new Float32Array(N), seen: new Float32Array(N), fate: new Uint8Array(N) }; }

  /** Middle of the star, star units, into CC. */
  function centre(t: number): void {
    if (t < t0 || !shots.length) { comes(t, CC); return; }
    if (!over || !coreOrbit || t <= coreAt) { const b = shots[shots.length - 1]; between(min(t, b.t)); return; }
    coreOrbit.put(0, t / tg); CC[0] = coreOrbit.X * rg; CC[1] = coreOrbit.Y * rg;
  }
  function middle(ty: number): { x: number; y: number; vx: number; vy: number } {
    const t = ty / YR1, h = 1e-3 * (abs(t) + 0.1), pos = (t: number): [number, number] => { centre(t); let x = CC[0], y = CC[1]; if (over && shots.length && t >= t0 && t <= coreAt && coreM > 0) { const k = smooth(t / max(1e-9, coreAt)); x += k * middleEnd[0]; y += k * middleEnd[1]; } else if (over && !coreOrbit && !swallow && t > shots[shots.length - 1].t) { if (!after) { after = new Orbits(1, (2 * rp) / rg); after.fine = true; const L = shots[shots.length - 1], k = tg / rg; after.set(0, L.t / tg, L.c[0] / rg, L.c[1] / rg, 0, L.c[3] * k, L.c[4] * k, 0); } after.put(0, t / tg); x = after.X * rg; y = after.Y * rg; } return [x, y]; };
    const a = pos(t - h), b = pos(t + h), c = pos(t); return { x: c[0] * AU1, y: c[1] * AU1, vx: ((b[0] - a[0]) / (2 * h)) * (AU1 / YR1), vy: ((b[1] - a[1]) / (2 * h)) * (AU1 / YR1) };
  }

  const skin = star.T, dayT = 1 / 365.25 / YR1; // one day in star units
  /** Gas that streams out: cools as it spreads (Kasen & Ramirez-Ruiz 2010): hydrogen holds it near 10,000 K while it joins up again, then about 5,000 K after a week. */
  const cool = (T: number, t: number): number => max(T, 1e4 * clamp((2 * dayT) / t, 0.5, 1));

  const shown = (T: number, t: number): number => (t <= 0 ? skin : skin + smooth(t / (6 * dayT)) * (clamp(T, 5000, 10000) - skin)); // the skin of the star at first, bare gas after some days

  function at(ty: number, out: Drops): void {
    const t = ty / YR1, { pos, size, gas: Tg, seen, fate } = out, blob = cbrt((2 * half) / N) * 0.9, end = shots.length ? shots[shots.length - 1].t : -Infinity;
    if (!shots.length || t <= end || !over || swallow) {
      let still = 1; if (!shots.length) { comes(t, CC); if (!gas) { for (let i = 0; i < N; i++) { pos[3 * i] = CC[0] * AU1; pos[3 * i + 1] = CC[1] * AU1; pos[3 * i + 2] = 0; size[i] = AU1; Tg[i] = seen[i] = skin; fate[i] = 0; } return; } }
      const early = t < t0 || !shots.length; if (early) { if (shots.length) between(t0); comes(t, CC); } else { between(min(t, end)); still = 0; }
      for (let i = 0; i < N; i++) {
        let x = 0, y = 0, z = 0, T = 0, h = 0; const o = 4 * i; for (let q = 0; q < 4; q++) { const j = par[o + q], w = wei[o + q]; x += w * W[3 * j]; y += w * W[3 * j + 1]; z += w * W[3 * j + 2]; } z *= flip[i]; { const j = par[o], k = j < half ? j : j - half; T = WT[k]; h = WH[k]; }
        const X = CC[0] + x, Y = CC[1] + y; pos[3 * i] = X * AU1; pos[3 * i + 1] = Y * AU1; pos[3 * i + 2] = z * AU1; size[i] = h * blob * AU1; const c = still || t < 0.1 || (over && dest[i] === FATE.core) ? T : cool(T, t); Tg[i] = c; seen[i] = shown(c, t); fate[i] = over && t > 0 && dest[i] !== FATE.core ? dest[i] : FATE.star;
        if (swallow) { const r = sqrt(X * X + Y * Y + z * z); fate[i] = r < 1.02 * horizon ? FATE.gone : FATE.star; }
        else if (t > 0 && over && dest[i] === FATE.core && self.left < 0.995) fate[i] = FATE.core;
      }
      return;
    }
    // every drop on its own orbit
    const tt = t / tg, thin = (end / t) ** (4 / 3), big = min(40, (t / end) ** (2 / 3)), first = max(1e-9, self.first / YR1), tau = (settle * first) / tg, wear = drift / YR1 / tg, L = light(ty), inner = 6, eat = L.fed; if (coreOrbit) { coreOrbit.put(0, tt); CC[0] = coreOrbit.X * rg; CC[1] = coreOrbit.Y * rg; }
    const c = cos(coreSpin * min(t - coreAt, 1e6)), d = sin(coreSpin * min(t - coreAt, 1e6)), last = shots[shots.length - 1], disc3 = eat > 0 ? L.disc / 0.488 : 0;
    for (let i = 0; i < N; i++) {
      const o = 3 * i, what = dest[i];
      if (what === FATE.core) {
        let x = 0, y = 0, z = 0; for (let q = 0; q < 4; q++) { const j = par[4 * i + q], up = j < half, k = up ? j : j - half, w = wei[4 * i + q]; x += w * last.w[6 * k]; y += w * last.w[6 * k + 1]; z += w * last.w[6 * k + 2] * (up ? 1 : -1); } x -= middleEnd[0]; y -= middleEnd[1];
        pos[o] = (CC[0] + c * x - d * y) * AU1; pos[o + 1] = (CC[1] + d * x + c * y) * AU1; pos[o + 2] = z * flip[i] * AU1; size[i] = sEnd[i] * blob * AU1; Tg[i] = TEnd[i]; seen[i] = skin; fate[i] = FATE.core; continue;
      }
      const O = orbit;
      if (lost[i] === 2 || (what === FATE.falling && ((lost[i] && t > back[i]) || (!rows.length && tt > meetT[i])))) { pos[o] = pos[o + 1] = pos[o + 2] = 0; size[i] = 0; Tg[i] = seen[i] = 0; fate[i] = FATE.gone; continue; } // too little turning: straight in
      if (what === FATE.free || tt < meetT[i]) {
        O.put(i, tt); pos[o] = O.X * rg * AU1; pos[o + 1] = O.Y * rg * AU1; pos[o + 2] = O.Z * rg * AU1; size[i] = sEnd[i] * big * blob * AU1; const T = cool(TEnd[i] * thin, t); Tg[i] = T; seen[i] = shown(T, t); fate[i] = what === FATE.falling && t > back[i] ? FATE.settling : what; continue;
      }
      // ASSUMED from here on: the streams have crossed. The orbit gets rounder within `tau`, then the gas drifts inwards within `drift`
      const since = tt - meetT[i], e0 = O.e[i], p = O.p[i], late = max(0, since - 1.5 * tau) / wear, shrink = 1 - late; if (shrink <= (inner / p) ** 1.5) { pos[o] = pos[o + 1] = pos[o + 2] = 0; size[i] = 0; Tg[i] = seen[i] = 0; fate[i] = FATE.gone; continue; }
      const u = since / p ** 1.5, row = rows[min(ROWS - 1, round(sqrt((1 - e0) / flat) * (ROWS - 1)))], end2 = row.t.length - 1, e = max(1e-9, e0 * exp(-u / tauP)); let r, tot;
      if (u < row.t[end2]) { let a = 0, b = end2; while (b - a > 1) { const m = (a + b) >> 1; if (row.t[m] <= u) a = m; else b = m; } tot = row.x[a] + ((u - row.t[a]) / (row.t[b] - row.t[a])) * (row.x[b] - row.x[a]) + meetX[i] - chiM; r = (p * shrink ** (2 / 3)) / (1 + e * cos(tot)); }
      else { // many quick turns: Kepler's mean anomaly, the integral of (1 - e^2)^1.5
        const u0 = row.t[end2], es = e0 * exp(-u0 / tauP), g0 = sqrt(1 - es * es), g1 = sqrt(1 - e * e), Ma = tauP * (g0 ** 3 / 3 + g0 - log(1 + g0) - (g1 ** 3 / 3 + g1 - log(1 + g1))) + (u - u0) + (late > 0 ? (wear * -log(shrink) - (since - 1.5 * tau)) / p ** 1.5 : 0);
        const lap = round(Ma / (2 * PI)), pn = p * shrink ** (2 / 3), q = pn / (1 + e), al = ((1 - e) * (1 + e)) / pn, s = Orbits.solve(q, e, al, (Ma - 2 * PI * lap) / (al * sqrt(al))), s2 = s * s; r = q + e * s2 * ST[0]; tot = atan2(sqrt(pn) * s * (1 - al * s2 * ST[1]), q - s2 * ST[0]) + 2 * PI * (lap + row.laps) + meetX[i] - chiM;
      }
      const ph = tot + O.turn[i] * (1 + tot / (2 * PI)), cp = cos(ph), sp = sin(ph), calm = 1 - e / e0;
      const lift = 0.25 * calm * (2 * rnd[i] - 1) * sin(ph + 40 * rnd[i]); pos[o] = r * (cp * O.ex[i] + sp * O.fx[i]) * rg * AU1; pos[o + 1] = r * (cp * O.ey[i] + sp * O.fy[i]) * rg * AU1; pos[o + 2] = r * (cp * O.ez[i] + sp * O.fz[i] + lift) * rg * AU1;
      const T3 = max(5000, disc3 * (inner / max(r, inner)) ** 0.75); size[i] = min(sEnd[i] * big, 0.12 * r * rg) * blob * AU1; Tg[i] = seen[i] = T3; fate[i] = FATE.settling;
    }
  }

  // ---------------------------------------------------------------- the camera's advice
  let views: { t: number; x: number; y: number; r: number; w: number }[] = []; // place = w x middle of the star + (x, y): it follows the star first and stays with the hole later
  function look(ty: number): { x: number; y: number; r: number } {
    const m = middle(ty); if (!views.length) return { x: m.x, y: m.y, r: 4 * AU1 }; const f0 = views[0]; if (ty <= f0.t) return { x: m.x + f0.x, y: m.y + f0.y, r: f0.r };
    let k = 1; while (k < views.length - 1 && views[k].t < ty) k++; const a = views[k - 1], b = views[k], f = smooth((place(ty) - place(a.t)) / max(1e-9, place(b.t) - place(a.t))), w = a.w + f * (b.w - a.w); return { x: w * m.x + a.x + f * (b.x - a.x), y: w * m.y + a.y + f * (b.y - a.y), r: exp(log(a.r) + f * (log(b.r) - log(a.r))) };
  }
  function* watch(): Generator<number, void> { // the whole star at first, later most of the gas that stays bound, always with room around it
    const d = drops(), v: typeof views = [], K = 44, R = F64(N), uz = place(t0 * YR1), end = shots[shots.length - 1].t * YR1;
    for (let k = 0; k <= K; k++) {
      const t = timeline(uz + ((1 - uz) * k) / K), after = !swallow && self.outcome !== 'untouched' && t > end; at(t, d); const m = after ? { x: 0, y: 0 } : middle(t); let x = 0, y = 0, w = 0, n = 0;
      const mine = (i: number): boolean => (after ? dest[i] === FATE.falling : self.outcome !== 'untouched' || dest[i] === FATE.core) && d.fate[i] !== FATE.gone;
      for (let i = 0; i < N; i++) if (!after && mine(i)) { x += mass[i] * (d.pos[3 * i] - m.x); y += mass[i] * (d.pos[3 * i + 1] - m.y); w += mass[i]; } if (w > 0) { x /= w; y /= w; }
      for (let i = 0; i < N; i++) if (mine(i)) R[n++] = hypot(d.pos[3 * i] - m.x - x, d.pos[3 * i + 1] - m.y - y); const S = R.slice(0, n).sort(); let r = max(3 * AU1, 1.6 * (n ? S[floor((after ? 0.75 : 0.97) * (n - 1))] : 0));
      if (after) { const p = v[v.length - 1], q = p.w ? middle(p.t) : { x: 0, y: 0 }; r = min(max(r, hypot(p.w * q.x + p.x, p.w * q.y + p.y) + 0.7 * p.r), 2.5 * orbitFar()); } v.push({ t, x, y, r, w: after ? 0 : 1 }); yield 0.99 + (0.01 * k) / K;
    }
    for (let q = 0; q < 2; q++) for (let k = 1; k < v.length - 1; k++) { const a = v[k - 1], b = v[k], c = v[k + 1]; v[k] = { t: b.t, x: (a.x + 2 * b.x + c.x) / 4, y: (a.y + 2 * b.y + c.y) / 4, r: exp((log(a.r) + 2 * log(b.r) + log(c.r)) / 4), w: a.w === c.w ? b.w : (a.w + 2 * b.w + c.w) / 4 }; } views = v;
  }
  /** Farthest point of the gas that comes back when most of it does, AU. */
  const orbitFar = (): number => (self.peak > 0 ? 2 * cbrt(GM * hole * (self.peak / (2 * PI)) ** 2) : 100 * AU1 * rt);

  // ---------------------------------------------------------------- words
  function* tell(): Generator<number, void> {
    over = true; self.ready = Infinity;
    const ev: ShredEvent[] = [], add = (t: number, text: string, sure: ShredEvent['sure'] = 'predicted'): void => { if (t >= self.from && t <= self.to) ev.push({ t, text, sure }); }, S = star.mass, who = S === 1 ? 'a star like the Sun' : `a star of ${num(S)} Suns`;
    const cross = (r: number): number => { const o = F64(6); let a = tA, b = 0; for (let k = 0; k < 60; k++) { const m = (a + b) / 2; comes(m, o); if (hypot(o[0], o[1]) > r) a = m; else b = m; } return ((a + b) / 2) * YR1; };
    add(self.from, `${who[0].toUpperCase()}${who.slice(1)} falls towards a black hole of ${num(hole)} Suns.`);
    if (swallow) {
      if (rt > 2.3 * rg && rt < fr) add(cross(rt), 'It crosses the tidal radius: from here the black hole pulls so much harder on its near side that it can tear a star apart.');
      add(cross(4 * rg), 'It is too close to swing round and get away. It will fall in.'); add(0, `It goes in, whole or in pieces. Nothing falls back and there is no flare. Seen from far away its light fades within about ${span(12 * tg * YR1)}.`);
      ev.sort((a, b) => a.t - b.t); self.events = ev; yield* watch(); return;
    }
    if (depth > 1.02) add(cross(rt), 'It crosses the tidal radius: from here the black hole pulls so much harder on its near side that it can tear a star apart.');
    const sp = speeds(rp, 0)[1] * (AU1 / YR1) * (AU_KM / YEAR_S); add(0, `Closest point: ${far(rp * AU1)} from the middle of the black hole, at ${num(sp)} km/s, ${num((sp / 299792.458) * 100)}% of the speed of light.`);
    if (self.outcome === 'untouched') { add(3 * YR1, 'The star is stretched and shakes, but it loses almost nothing and flies on.'); self.events = ev; yield* watch(); return; }
    const L = self.left; add(2 * YR1, L > 0 ? `The star loses ${num((1 - L) * 100)}% of its gas. A core survives and flies on.` : 'The star no longer holds together. It is a stream of gas now.');
    add(tS * YR1, `The gas is now in free fall. ${num(shareFree() * 100)}% of what was torn off is too fast to be held and leaves for good.`);
    add(7 / 365.25, 'About now the escaping gas has cooled so far that it turns clear. It may glow faintly for a few days.');
    add(self.first, `The first gas is back at the black hole, ${span(self.first)} after the pass.`); if (self.cross > 0) add(self.first * 1.02, `Gas that swings round meets the stream still coming in, ${far(self.cross)} from the hole. How fast it settles after that is not known.`, 'not known');
    add(self.peak, `Most gas arrives now: ${num(self.rate)} Suns a year.`); const lim1 = superEnd(); if (lim1 > self.peak) add(lim1, 'From now on so little gas arrives that even at its brightest the light cannot push gas away any more (the Eddington limit).');
    let t10 = self.peak; while (read(curve.y, t10) > 0.1 * self.rate && t10 < 1e3) t10 *= 1.02; add(t10, 'Ten times less gas arrives than at the peak. The flare fades, slower and slower.'); ev.sort((a, b) => a.t - b.t); self.events = ev; yield* watch();
  }
  const shareFree = (): number => { let a = 0, b = 0; for (let i = 0; i < N; i++) { if (dest[i] === FATE.free) a += mass[i]; if (dest[i] !== FATE.core) b += mass[i]; } return b > 0 ? a / b : 0; };
  /** When the most light the gas could give falls under Eddington's limit, years. */
  const superEnd = (): number => { let t = self.peak; const L = light(t); if (L.high <= L.limit) return NaN; while (t < 1e4) { const q = light(t); if (q.high <= q.limit) return t; t *= 1.02; } return NaN; };

  function facts(t: number): Fact[] {
    const o: Fact[] = [], m = middle(t), r = hypot(m.x, m.y), v = (hypot(m.vx, m.vy) * AU_KM) / YEAR_S, torn = self.outcome === 'torn' && t > 3 * YR1;
    o.push({ label: 'Black hole', value: `${num(hole)} Suns`, note: `Its edge is ${far(lim.edge)} from the middle` });
    o.push({ label: 'Star', value: suns(star.mass), note: abs(star.R - 1) < 0.03 ? 'As wide as the Sun' : `${num(star.R)} times as wide as the Sun` });
    o.push({ label: 'It tears stars closer than', value: far(lim.tidal), note: 'Called the tidal radius. Stars with dense centres hold on a little deeper' });
    if (t < 3 * YR1 || self.left > 0) o.push({ label: self.outcome === 'partly' && t > 0 && over ? 'Distance of the core' : 'Distance', value: far(r), note: swallow ? (t >= 0 ? undefined : `Moving at ${num(v)} km/s, as seen from far away`) : `Moving at ${num(v)} km/s` });
    if (!over) return o;
    if (swallow) { o.push({ label: 'What happens', value: 'Goes straight in', note: `A star that falls in from far and comes closer than ${far((4 * rgOf(hole)))} cannot get away. No gas falls back, so there is no flare` }); o.push({ label: 'Largest hole that can tear this star outside', value: `about ${num(lim.silent)} Suns`, note: 'Simple rule for a hole without spin. A fast spinning one could be up to about six times heavier' }); return o; }
    o.push({ label: t < 3 * YR1 ? 'What will happen' : 'What happened', value: self.outcome === 'torn' ? 'Torn apart completely' : self.outcome === 'partly' ? `${num((1 - self.left) * 100)}% torn off` : 'Survives', note: self.outcome === 'partly' ? `A core of ${num(self.left * star.mass)} Suns flies on` : undefined });
    if (self.outcome === 'untouched') return o;
    if (torn || t > 3 * YR1) { let fast = 0; for (let i = 0; i < N; i += 11) if (dest[i] === FATE.free) fast = max(fast, orbit.E[i]); o.push({ label: 'Escapes for good', value: `${num(shareFree() * 100)}% of the torn gas`, note: `The fastest leaves at ${num(sqrt(2 * fast) * 299792.458)} km/s` }); }
    o.push({ label: 'First gas back', value: `${span(self.first)} after the pass` }); o.push({ label: 'Most gas arrives', value: `${span(self.peak)} after the pass`, note: `${num(self.rate)} Suns a year` });
    if (t > 0.9 * self.first) {
      const L = light(t); o.push({ label: 'Arriving now', value: `${num(L.back)} Suns a year` }); if (L.high > 0) o.push({ label: 'Light', value: `about ${num(L.likely)} Suns`, note: `Uncertain: between ${num(L.low)} and ${num(L.high)} Suns. Eddington's limit for this hole is ${num(L.limit)}` });
      o.push({ label: 'Colour of the flare', value: '13,000 to 36,000 K', note: 'Measured in 30 real flares: blue-white' }); if (L.disc > 0) o.push({ label: 'Gas next to the hole', value: `about ${num(L.disc)} K`, note: L.disc > 2e5 ? 'Hot enough for X-rays' : 'Shines in ultraviolet light' });
    }
    return o;
  }
  return self;
}
