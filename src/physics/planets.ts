// Dust and rock round a young star become planets. Nothing is scripted: every seed gives another system.
//
// THE METHOD, and what to say on screen (METHOD below holds the plain words):
// Growth takes tens of millions of years, about a hundred million rounds. No browser can follow every round, so this is a statistical model of encounters on
// real orbits (the way of Opik 1951, Arnold 1965 and Wetherill 1985), with true sizes, true masses and true years:
//  1. While there is gas: the first big rocks eat the small ones at the published rate, from a disc that is really used up (Ida & Lin 2004, after
//     Kokubo & Ida 2002). Heavy cores pull in gas and become giants if they are ready before the gas is gone (same paper).
//  2. Neighbours on calm orbits upset each other after a time that depends on their masses and spacing (Zhou, Lin & Sun 2007; Ida & Lin 2010).
//  3. Where orbits cross, every close pass is drawn by chance with its true probability (Kessler 1981), then worked out as two bodies passing each other:
//     energy, momentum and angular momentum go where they should. A pass that is too close is a crash.
//  4. Crash, bounce or break: the rules found in crash simulations (Genda, Kokubo & Ida 2012; Leinhardt & Stewart 2012). Moons: Canup 2008, Elser et al. 2011.
//  5. Between passes, orbits slowly trade their stretch and tilt (Laplace-Lagrange theory), so a giant is felt from far away.
// One number was set by us (STIR): it was tried at 2, 3, 4 and 6 against published full simulations, and 4 kept. So the match with
// them is not a blind test: docs/credits-planets.md. Where along its orbit a body is, the model does not know: Sky puts it somewhere and turns it by Kepler's law.
//
// Units: AU, Suns, years (types.ts); masses for the screen in Earths. Plane z = 0 is the disc; x, y, z like the rest of the lab.
//
// COST (Node 22, laptop): makePlanets 0.5 to 7 s, 1 to 2 s on average: call it in a Worker; the result is plain data (5 MB) and can be posted. new Sky 1 ms, sky.at(t)
// about 0.05 ms for 200 bodies, factsAt and familyAt under 0.1 ms. The same t always gives the same picture: drag time back and forth freely.
//
// EXAMPLE
//   const run = makePlanets({ seed: 7, star: 1, disc: 2 });        // in a Worker: postMessage(run)
//   const sky = new Sky(run, 60);                                   // from start to end of the timeline a body at 1 AU goes round 60 times (really: 200 million)
//   sky.at(timeAt(run, 0.5));                                       // halfway along the timeline: fills sky.n and the arrays
//   for (let k = 0; k < sky.n; k++) draw(sky.pos[3 * k], sky.pos[3 * k + 1], sky.pos[3 * k + 2], sky.radius[k], sky.ice[k]);
//   sky.ring(k, 96, out);                                           // the orbit of body k as 96 points
//   factsAt(run, 30e6); familyAt(run, 30e6); run.events; parts(run); // words
import type { Fact as PlainFact } from '../types.ts';
import { AU_KM, EARTH_M, GM, SUN_KG, YEAR_S } from '../types.ts';
import { plain, span } from './facts.ts';

const { abs, cbrt, ceil, cos, exp, floor, hypot, log, log10, max, min, pow, sin, sqrt, PI } = Math;
const TAU = 2 * PI;
const clamp = (x: number, a: number, b: number): number => min(b, max(a, x));

export const EARTH_R = 6371.0084 / AU_KM; // AU, mean radius (IUGG)
export const MOON_M = 0.0123000371; // Earths
const G_CM2 = 1e-3 * 1e4 * ((AU_KM * 1e3) ** 2 / SUN_KG); // 1 g/cm2 in Suns per AU2
const KMS = AU_KM / YEAR_S; // 1 AU per year in km/s

export type Sure = 'measured' | 'predicted' | 'unknown';
export interface Fact extends PlainFact { sure?: Sure }

// ---------------------------------------------------------------- what the caller may choose
export interface PlanetOptions {
  /** Another number, another system. Same number, same system. */
  seed?: number;
  /** Mass of the star, Suns. 0.3 to 2. */
  star?: number;
  /** How heavy the disc is. 1 = 10 g of rock on every square centimetre at Earth's distance (Ida & Lin 2004); our own needed about 0.7 at the very least. 0.3 to 5. */
  disc?: number;
  /** Beyond this distance water is ice, AU. Default 2.7 x (star mass)^2. */
  snow?: number;
  /** When the gas is gone, years. Default: drawn by chance from what is seen round young stars. */
  gas?: number;
  /** How long to follow it, years. */
  end?: number;
}

/** Bodies to start from, without gas and dust: to repeat published runs. */
export interface Start { m: number /* Earths */; a: number; e?: number; i?: number }

export type PlanetEventKind = 'first' | 'giant' | 'gasgone' | 'impact' | 'bounce' | 'shatter' | 'moon' | 'lost' | 'star' | 'end';
export interface PlanetEvent {
  t: number; // years since the disc formed
  kind: PlanetEventKind;
  text: string; // one plain sentence
  sure: Sure;
  id: number; // the body it happened to (the survivor)
  by?: number; // the other body
  /** Of an impact: masses before (Earths), speed (km/s), sine of the angle (0 head-on, 1 grazing), energy (J), distance from the star (AU). */
  m1?: number; m2?: number; speed?: number; graze?: number; joules?: number; au?: number;
  moon?: number; // mass of the Moon it may leave, Earths
}

/** Plain data only: can be posted from a Worker. `data` has 10 numbers per body and frame: mass (Earths), a, e cos w, e sin w, sin i cos O, sin i sin O,
 *  ice (share of mass), gas (share of mass), moon (Earths), and the rounds made so far (in units of one round at 1 AU per frame). */
export interface PlanetRun {
  opts: Required<PlanetOptions>;
  time: Float64Array; // the frames, years
  from: Uint32Array; // body k of frame f is at from[f] + k
  id: Uint16Array;
  small: Uint8Array; // 1 = a swarm of small rocks, drawn as one
  data: Float32Array;
  events: PlanetEvent[];
  gone: Float64Array; // per id: when it ended (Infinity: still there)
  into: Int16Array; // per id: what it became part of, -1 thrown out, -2 fell into the star, -3 none
  dust0: number; // solids at the start, Earths
  ready: number; // how many frames are worked out; all of them, except in an early look (makePlanets)
  counts: { impacts: number; bounces: number; shattered: number; small: number; lost: number; star: number; gentle: number };
}
const W = 10;

// ---------------------------------------------------------------- chance
/** Small, fast, good enough random numbers (sfc32), the same for the same seed everywhere. */
export function dice(seed: number): () => number {
  let a = 0x9e3779b9, b = 0x243f6a88, c = 0xb7e15162, d = (seed * 2654435761) >>> 0;
  const next = (): number => {
    const t = (((a + b) | 0) + d) | 0;
    d = (d + 1) | 0; a = b ^ (b >>> 9); b = (c + (c << 3)) | 0; c = (c << 21) | (c >>> 11); c = (c + t) | 0;
    return (t >>> 0) / 4294967296;
  };
  for (let k = 0; k < 15; k++) next();
  return next;
}

// ---------------------------------------------------------------- published pieces, exported so that the tests can hold them to the papers
/** Rock ground up in the disc: solids, g/cm2 (Ida & Lin 2004 eq. 11). */
const SOLID = 10, GAS = 2400, ICE = 4.2;

/** Time for a core to grow by its own mass, years: Ida & Lin 2004 eq. 6, small rocks of 1e18 g (about 10 km). m in Earths, sigma and gas in g/cm2. */
export const growYears = (m: number, a: number, sigma: number, gas: number, star = 1): number =>
  1.2e5 * (10 / sigma) * sqrt(a) * cbrt(m) * pow(star, -1 / 6) * pow(gas / 2400, -0.4) * pow(a, 0.1);

/** Mass when a core has eaten its whole ring, Earths: Ida & Lin 2004 eq. 20. */
export const fullMass = (a: number, sigma: number, star = 1): number => 0.16 * pow(sigma / 10, 1.5) * a * a * a / sqrt(star);

/** Years until two calm neighbours upset each other: Zhou, Lin & Sun 2007 as used in Ida & Lin 2010, eq. 15 and 16. b: spacing in mutual Hill radii, h: that radius / a. */
export function crossYears(mu: number, b: number, e12: number, h: number, period: number): number {
  const l = log10(mu), e0 = min(1, (0.5 * e12) / (b * h));
  const A = -2 + e0 - 0.27 * l, B = 18.7 + 1.1 * l - (16.8 + 1.2 * l) * e0;
  return period * pow(10, A + B * log10(b / 2.3));
}

/** Fastest crash (in escape speeds) that still ends as one body: Genda, Kokubo & Ida 2012 eq. 16. */
export function mergeSpeed(m1: number, m2: number, graze: number): number {
  const G = abs(m1 - m2) / (m1 + m2), T = pow(1 - graze, 2.5);
  return 2.43 * G * G * T - 0.0408 * G * G + 1.86 * T + 1.08;
}

/** What is left of the two bodies after a crash too fast to stay together, as shares of their masses: Leinhardt & Stewart 2012, equations 5, 10 to 12, 15, 23, 28, 44, 46 to 50.
 *  m1 the larger one; radii in AU, masses in Suns, speed v at the touch in AU a year, graze = sine of the angle (0 head-on, 1 just touching). */
export function leftAfter(m1: number, r1: number, m2: number, r2: number, graze: number, v: number): [number, number] {
  const LEN = AU_KM * 1e3, G = 6.6743e-11, U = 0.36, V = (v * LEN) / YEAR_S, l = (r1 + r2) * (1 - graze);
  const holds = (big: number, small: number, share: number): number => { // largest piece in Suns
    const M = big + small, mu = (big * small) / M, part = (share * small * big) / (share * small + big), rc = cbrt((3 * M * SUN_KG) / (4e3 * PI)), g = small / big;
    const need = 1.9 * 0.8 * PI * 1e3 * G * rc * rc * pow(((g + 1) * (g + 1)) / (4 * g), 2 / (3 * U) - 1) * pow(mu / part, 2 - 1.5 * U), Q = (0.5 * mu * V * V) / M / need;
    return M * (Q < 1.8 ? 1 - 0.5 * Q : 0.1 * pow(Q / 1.8, -1.5));
  };
  const share = l >= 2 * r2 ? 1 : max(1e-6, (3 * r2 * l * l - l * l * l) / (4 * r2 ** 3));
  const f = 2 * Math.acos(clamp((l - r2) / r2, -1, 1)), area = r2 * r2 * (PI - (f - sin(f)) / 2), hits = min(m1, (3 * m1 * area * 2 * sqrt(max(0, r1 * r1 - (r1 - l / 2) ** 2))) / (4 * PI * r1 ** 3));
  return [min(1, holds(m1, m2, share) / m1), hits > 0 ? min(1, holds(m2, hits, 1) / m2) : 1];
}

/** Rock and gas thrown into orbit by a grazing crash, share of the total mass: Canup 2008 as in Elser et al. 2011 eq. 1 to 5. Good to a factor 2. */
export function moonDisc(m1: number, m2: number, r1: number, r2: number, graze: number): number {
  const g = min(m1, m2) / (m1 + m2), ri = min(r1, r2), rt = max(r1, r2), D = graze * (ri + rt);
  const hit = (r: number): number => { // volume of a ball of radius r, off by D, that runs into the target
    let V = 0;
    const n = 60;
    for (let k = 0; k < n; k++) {
      const f = ((k + 0.5) * PI) / n, s = r * sin(f); // radius of this slice of the ball
      let A: number;
      if (D + s <= rt) A = PI * s * s;
      else if (D - s >= rt) A = 0;
      else if (s - D >= rt) A = PI * rt * rt;
      else {
        const ti = Math.acos(clamp((D * D + s * s - rt * rt) / (2 * D * s), -1, 1)), tt = Math.acos(clamp((D * D + rt * rt - s * s) / (2 * D * rt), -1, 1));
        A = rt * rt * tt + s * s * ti - D * s * sin(ti);
      }
      V += A * r * sin(f) * (PI / n);
    }
    return V;
  };
  // iron core of half the radius, twice as dense as the rock round it
  const vol = (4 / 3) * PI * ri ** 3, core = vol / 8, hitCore = hit(ri / 2), hitAll = hit(ri);
  const pass = 1 - (hitAll + hitCore) / (vol + core);
  return 2.8 * pow(0.1 / g, 1.25) * (pass * g) ** 2;
}

/** Radius in Earth radii. Solid: M^(1/3.7), larger with ice (Zeng et al. 2019). With a deep gas shell: the mean of measured planets (Chen & Kipping 2017). */
export function planetRadius(m: number, ice = 0, gas = 0): number {
  const solid = pow(m, 1 / 3.7) * (1 + 0.55 * ice - 0.14 * ice * ice);
  if (gas <= 0.01) return solid;
  const J = 0.414 * 317.83, deep = 1.008 * pow(2.04, 0.279) * pow(min(m, J) / 2.04, 0.589) * pow(max(m, J) / J, -0.044);
  return max(solid, solid + (deep - solid) * clamp((gas - 0.01) / 0.09, 0, 1));
}

/** Laplace coefficients b(3/2,1) and b(3/2,2) of celestial mechanics, times (1 - x)^2 so that they can be read from a table. */
const LN = 400;
let L1: Float64Array | null = null, L2: Float64Array | null = null;
function laplaceTable(): void {
  L1 = new Float64Array(LN + 2); L2 = new Float64Array(LN + 2);
  for (let k = 0; k <= LN; k++) {
    const x = min(k / LN, 0.9985), n = ceil(40 + 12 / (1 - x));
    let s1 = 0, s2 = 0;
    for (let j = 0; j < n; j++) { const p = (TAU * (j + 0.5)) / n, c = cos(p), d = pow(1 - 2 * x * c + x * x, -1.5); s1 += c * d; s2 += (2 * c * c - 1) * d; }
    L1[k] = ((2 * s1) / n) * (1 - x) ** 2; L2[k] = ((2 * s2) / n) * (1 - x) ** 2;
  }
  L1[LN + 1] = L1[LN]; L2[LN + 1] = L2[LN];
}
export function laplace(x: number, j: 1 | 2): number {
  if (!L1) laplaceTable();
  const T = (j === 1 ? L1 : L2) as Float64Array, u = x * LN, k = floor(u);
  return (T[k] + (T[k + 1] - T[k]) * (u - k)) / (1 - x) ** 2;
}

/** How fast orbit j turns because of body k, and how strongly their shapes are tied: Murray & Dermott 1999, eq. 7.9 to 7.12 (radians per year). mk in units of the star. */
export function secular(aj: number, ak: number, mk: number, nj: number): [own: number, tie: number, tilt: number] {
  const inside = ak < aj, x = inside ? ak / aj : aj / ak, f = 0.25 * nj * mk * x * (inside ? 1 : x);
  const b1 = laplace(x, 1);
  return [f * b1, -f * laplace(x, 2), f * b1];
}

/** Share of discs older than t is exp(-t / 2.5 million years) (Mamajek 2009). A disc's own gas thins slowly, then clears in a tenth of its life. */
export function gasLeft(t: number, gone: number): number {
  const slow = pow(1 + t / (0.5 * gone), -1.5);
  return t <= 0.9 * gone ? slow : slow * exp(-((t - 0.9 * gone) / (0.1 * gone)) * 6.908);
}

// ---------------------------------------------------------------- the run
const CELLS = 3200, SWARMS = 160, FRAMES = 1100;
const TURN = 0.12, WIDE = 0.7, FLOOR = 3.46, STIR = 4; // see `reach`

interface Sim {
  star: number; gone: number; end: number; rnd: () => number; perfect: boolean; breaks: boolean; density: number;
}

/** One system from dust to planets, one to eight seconds. `early` gets the first part, soon after the gas is gone, while the rest is still being worked out. */
export function makePlanets(o: PlanetOptions = {}, early?: (part: PlanetRun) => void): PlanetRun {
  const star = clamp(o.star ?? 1, 0.1, 3), seed = floor(abs(o.seed ?? 1)), disc = clamp(o.disc ?? 2, 0.05, 20);
  const rnd = dice(seed), snow = o.snow ?? 2.7 * star * star;
  const gone = o.gas ?? clamp(-2.5e6 * log(1 - rnd()), 1e6, 1e7);
  const opts = { seed, star, disc, snow, gas: gone, end: o.end ?? 2e8 };
  return run(opts, rnd, null, { star, gone, end: opts.end, rnd, perfect: false, breaks: true, density: 0 }, early);
}

/** The last part alone, from given bodies, no gas, no dust: how the tests repeat published computer runs. density in g/cm3 (0: the radii of planetRadius). */
export function makeImpacts(start: Start[], o: { seed?: number; end?: number; perfect?: boolean; density?: number; star?: number } = {}): PlanetRun {
  const rnd = dice(o.seed ?? 1), star = o.star ?? 1, end = o.end ?? 3e8;
  return run({ seed: o.seed ?? 1, star, disc: 0, snow: 1e9, gas: 0, end }, rnd, start, { star, gone: 0, end, rnd, perfect: o.perfect ?? false, breaks: false, density: o.density ?? 0 });
}

function run(opts: Required<PlanetOptions>, rnd: () => number, start: Start[] | null, S: Sim, early?: (part: PlanetRun) => void): PlanetRun {
  const { star, gone, end } = S, mu = GM * star, disc = opts.disc, snow = opts.snow, E = EARTH_M;
  const CAP = 1400;
  // One slot per body, never reused, so that a body can be followed by its number. Masses here in Suns.
  const f64 = (): Float64Array => new Float64Array(CAP);
  const m = f64(), ice = f64(), gas = f64(), a = f64(), kx = f64(), ky = f64(), sx = f64(), sy = f64(), ecc = f64(), si = f64(), R = f64(), moon = f64();
  const wait = f64(), limit = f64(), partner = new Int32Array(CAP).fill(-1);
  const kind = new Uint8Array(CAP); // 0 not there, 1 a body, 2 a swarm that is still part of the disc, 3 a swarm that goes its own way
  const goneAt = new Float64Array(CAP).fill(Infinity), into = new Int16Array(CAP).fill(-3);
  let used = 0;
  const events: PlanetEvent[] = [], tell = (e: Omit<PlanetEvent, 'sure'>): void => { events.push({ ...e, sure: 'predicted' }); };
  const counts = { impacts: 0, bounces: 0, shattered: 0, small: 0, lost: 0, star: 0, gentle: 0 };
  const gauss = (): number => sqrt(-2 * log(1 - rnd())) * cos(TAU * rnd());
  const rayleigh = (rms: number): number => rms * sqrt(-log(1 - rnd()));
  let t = 0;

  const hm = f64(); // each body's own Hill radius, per AU of distance
  const hill = (i: number, j: number): number => { const p = hm[i], q = hm[j]; return p > 2.5 * q ? p : q > 2.5 * p ? q : cbrt(p * p * p + q * q * q); };
  const size = (i: number): void => {
    const M = m[i] / E;
    hm[i] = cbrt(m[i] / (3 * star));
    if (kind[i] === 3) { R[i] = 0; return; } // many small rocks: no size of their own
    R[i] = S.density ? cbrt((3 * m[i] * SUN_KG) / (4 * PI * S.density * 1000)) / (AU_KM * 1000) : planetRadius(M, ice[i] / m[i], gas[i] / m[i]) * EARTH_R;
  };
  const shape = (i: number): void => { ecc[i] = hypot(kx[i], ky[i]); si[i] = min(0.9999, hypot(sx[i], sy[i])); };
  const setOrbit = (i: number, e: number, s: number): void => { // keeps the directions, or draws them
    let c = kx[i], d = ky[i], h = hypot(c, d);
    if (h < 1e-12) { const p = TAU * rnd(); c = cos(p); d = sin(p); h = 1; }
    kx[i] = (c / h) * e; ky[i] = (d / h) * e;
    c = sx[i]; d = sy[i]; h = hypot(c, d);
    if (h < 1e-12) { const p = TAU * rnd(); c = cos(p); d = sin(p); h = 1; }
    sx[i] = (c / h) * s; sy[i] = (d / h) * s;
    shape(i);
  };
  const add = (k: number, mass: number, dist: number, e: number, s: number, iced: number): number => {
    const i = used++;
    kind[i] = k; m[i] = mass; a[i] = dist; ice[i] = iced; setOrbit(i, e, s); size(i);
    return i;
  };

  // ------------------------------------------------ the disc: rings of dust and small rock
  const inner = 0.4 * star, outer = 14 * sqrt(star), step = log(outer / inner) / CELLS;
  const cell = new Float64Array(CELLS), cellA = new Float64Array(CELLS + 1);
  const bodies: number[] = []; // slots of kind 1, sorted by distance
  const swarms: number[] = []; // slots of kind 2 and 3
  const seeds: { a: number; m: number; t: number }[] = [];
  const solidAt = (r: number): number => SOLID * disc * pow(r, -1.5) * (r > snow ? ICE : 1);
  const iceShare = 1 - 1 / ICE; // of what lies beyond the snow line
  let dust0 = 0;
  const per = CELLS / SWARMS;
  if (!start) {
    for (let k = 0; k <= CELLS; k++) cellA[k] = inner * exp(k * step);
    for (let k = 0; k < CELLS; k++) { const r = sqrt(cellA[k] * cellA[k + 1]); cell[k] = solidAt(r) * G_CM2 * TAU * r * (cellA[k + 1] - cellA[k]); dust0 += cell[k]; }
    for (let k = 0; k < SWARMS; k++) {
      const r = inner * exp((k + 0.5) * per * step);
      swarms.push(add(2, 1e-20, r, 1e-3, 5e-4, r > snow ? iceShare * 1e-20 : 0));
    }
    // The first big rocks: one per ring of 10 Hill radii, at a fiftieth of the mass they can reach. When: the same growth law, run from nothing.
    let r = inner * (1 + 0.004 * rnd());
    while (r < outer) {
      const sig = solidAt(r), m0 = min(0.05, 0.02 * fullMass(r, sig, star)), h = cbrt((2 * m0 * E) / (3 * star));
      seeds.push({ a: r, m: m0 * E, t: 3 * growYears(m0, r, sig, GAS * disc * pow(r, -1.5), star) * (0.7 + 0.6 * rnd()) });
      r *= 1 + 10 * h * (0.75 + 0.5 * rnd());
    }
    seeds.sort((p, q) => p.t - q.t);
  } else {
    for (const b of start) bodies.push(add(1, b.m * E, b.a, b.e ?? rayleigh(0.01), b.i !== undefined ? sin(b.i) : rayleigh(0.005), 0));
    for (const b of start) dust0 += b.m * E;
  }
  let nextSeed = 0;
  let gasNow = start ? 0 : 1, biggest = 0;
  const sortBodies = (): void => { for (let p = 1; p < bodies.length; p++) { const i = bodies[p]; let q = p - 1; while (q >= 0 && a[bodies[q]] > a[i]) { bodies[q + 1] = bodies[q]; q--; } bodies[q + 1] = i; } };
  const drop = (i: number, to: number): void => {
    kind[i] = 0; goneAt[i] = t; into[i] = to;
    const L = bodies.includes(i) ? bodies : swarms, p = L.indexOf(i);
    if (p >= 0) L.splice(p, 1);
  };
  const E1 = (x: number): string => { const v = x / E; return v >= 10 ? v.toFixed(0) : v >= 1 ? v.toFixed(1) : v >= 0.095 ? v.toFixed(1) : v.toFixed(2); };

  // ------------------------------------------------ growth while there is gas
  const rate = f64(); // solids eaten, Suns per year, smoothed
  const grew = f64(); // heaviest so far, to tell a giant once
  function grow(dt: number): void {
    const F = gasNow;
    while (nextSeed < seeds.length && seeds[nextSeed].t <= t) {
      const s = seeds[nextSeed++], k = floor(log(s.a / inner) / step);
      if (k < 0 || k >= CELLS) continue;
      // Only where no neighbour has taken over yet.
      let free = true;
      for (const i of bodies) if (abs(a[i] - s.a) < 5 * cbrt((m[i] + s.m) / (3 * star)) * s.a) { free = false; break; }
      if (!free) continue;
      const w = ceil((5 * cbrt((2 * s.m) / (3 * star))) / step), k0 = max(0, k - w), k1 = min(CELLS - 1, k + w);
      let have = 0;
      for (let c = k0; c <= k1; c++) have += cell[c];
      if (have < 1.01 * s.m) continue;
      for (let c = k0; c <= k1; c++) cell[c] *= 1 - s.m / have;
      const h = cbrt(s.m / (3 * star)), i = add(1, s.m, s.a, rayleigh(h), rayleigh(h / 2), s.a > snow ? iceShare * s.m : 0);
      bodies.push(i);
    }
    sortBodies();
    for (const i of bodies) {
      const M = m[i] / E;
      let eaten = 0;
      if (M < 30) {
        const h = cbrt(m[i] / (3 * star)), w = 5 * h * a[i];
        const k0 = max(0, floor(log(max(inner, a[i] - w) / inner) / step)), k1 = min(CELLS - 1, floor(log(min(outer * 0.9999, a[i] + w) / inner) / step));
        let have = 0, iced = 0;
        for (let c = k0; c <= k1; c++) { have += cell[c]; if (cellA[c] > snow) iced += cell[c]; }
        const area = PI * (cellA[k1 + 1] ** 2 - cellA[k0] ** 2);
        if (have > 1e-14 && area > 0) {
          const sig = have / area / G_CM2, tau = growYears(M, a[i], sig, max(1e-4, F) * GAS * disc * pow(a[i], -1.5), star);
          eaten = min(0.5 * have, m[i] * (exp(min(dt / tau, 1.5)) - 1));
          const keep = 1 - eaten / have;
          for (let c = k0; c <= k1; c++) cell[c] *= keep;
          ice[i] += (iced / have) * iceShare * eaten;
        }
      }
      rate[i] = eaten / dt;
      m[i] += eaten;
      // gas: Ida & Lin 2004 eq. 33, 34 and 38, and no faster than gas flows through such discs (1e-8 Suns a year, Hartmann et al. 1998)
      const M2 = m[i] / E, crit = 10 * pow((rate[i] / E) / 1e-6, 0.25), top = 3.8e-4 * pow(a[i], 0.75) * star;
      if (F > 1e-3 && M2 > max(crit, 0.5) && m[i] < top) {
        const got = min(dt * min(m[i] * M2 ** 3 / 1e9, 1e-8 * disc * F), top - m[i]);
        m[i] += got; gas[i] += got;
        if (m[i] > 100 * E && grew[i] < 100 * E) tell({ t, kind: 'giant', id: i, au: a[i], m1: m[i] / E, text: `A core of ${ice[i] > 0.02 * (m[i] - gas[i]) ? 'ice and rock' : 'rock'} pulls in gas and becomes a giant, ${dist(a[i])} from the star.` });
        grew[i] = m[i];
      }
      size(i);
      if (biggest < MOON_M && m[i] / E >= MOON_M) tell({ t, kind: 'first', id: i, au: a[i], m1: m[i] / E, text: `The first body as heavy as our Moon is there, ${dist(a[i])} from the star.` });
      biggest = max(biggest, m[i] / E);
    }
    // Neighbours that come within 7 Hill radii while the gas keeps them calm join: this keeps them about 10 apart, as seen by Kokubo & Ida 1998.
    for (let p = 0; p + 1 < bodies.length; p++) {
      const i = bodies[p], j = bodies[p + 1];
      if (gas[i] > 0.5 * m[i] || gas[j] > 0.5 * m[j]) continue;
      if (a[j] - a[i] < 7 * hill(i, j) * 0.5 * (a[i] + a[j])) {
        const [big, small] = m[i] >= m[j] ? [i, j] : [j, i];
        join(big, small);
        counts.gentle++;
        p = max(-1, p - 2);
      }
    }
    // The gas rounds the orbits: Tanaka & Ward 2004.
    for (const i of bodies) {
      const te = calmYears(i), q = exp(-dt / te), h = cbrt(m[i] / (3 * star));
      if (ecc[i] > h || si[i] > h / 2) setOrbit(i, max(min(ecc[i], h), ecc[i] * q), max(min(si[i], h / 2), si[i] * q));
    }
  }
  /** How fast gas rounds an orbit, years (Tanaka & Ward 2004: 0.78; thickness of the gas h/a = 0.05 a^(1/4), Ida & Lin 2004 eq. 16). */
  function calmYears(i: number): number {
    const S2 = GAS * disc * pow(a[i], -1.5) * gasNow * G_CM2 * a[i] * a[i];
    return S2 > 0 ? (1 / 0.78) * (star / m[i]) * (star / S2) * pow(0.05, 4) * a[i] * sqrt((a[i] ** 3) / mu) : Infinity;
  }
  /** Two bodies on calm orbits become one: mass, energy and the shape of the orbit are shared out by mass (Ida & Lin 2010 eq. 19, 20). */
  function join(i: number, j: number): void {
    const M = m[i] + m[j], p = m[i] / M, q = m[j] / M;
    a[i] = 1 / (p / a[i] + q / a[j]);
    kx[i] = p * kx[i] + q * kx[j]; ky[i] = p * ky[i] + q * ky[j]; sx[i] = p * sx[i] + q * sx[j]; sy[i] = p * sy[i] + q * sy[j];
    m[i] = M; ice[i] += ice[j]; gas[i] += gas[j]; if (moon[j] > moon[i]) moon[i] = 0;
    shape(i); size(i); drop(j, i);
  }
  /** A ring of small rocks leaves the disc and goes its own way: near a giant, or everywhere once the gas is gone. */
  function free(k: number, stir: number): void {
    const i = swarms[k], n = i; // the swarms were added first, so slot = ring number
    let M = 0;
    for (let c = n * per; c < (n + 1) * per; c++) { M += cell[c]; cell[c] = 0; }
    if (M < 2e-5 * E) { kind[i] = 0; goneAt[i] = t; into[i] = -3; swarms.splice(k, 1); return; }
    m[i] = M; ice[i] = a[i] > snow ? iceShare * M : 0; kind[i] = 3;
    a[i] = inner * exp((n + rnd()) * per * step);
    setOrbit(i, min(0.9, rayleigh(stir)), min(0.5, rayleigh(stir / 2))); size(i);
  }
  /** How stirred up the small rocks are: Thommes, Duncan & Levison 2003 eq. 10. M: the largest body near, Earths. */
  const stirred = (r: number, M: number, F: number): number => {
    const rho = (1.4e-9 / 1) * disc * max(F, 1e-3) * pow(r, -2.75);
    return min(0.3, 0.04 * pow(star, -1 / 3) * pow(rho / 1.4e-9, -0.2) * pow((1e18 / 5.972e27) / 1e-9, 1 / 15) * pow(r, -0.2) * cbrt(M));
  };

  // ------------------------------------------------ calm neighbours upset each other
  function unrest(dt: number): void {
    const n = bodies.length;
    for (let p = 0; p + 1 < n; p++) {
      const i = bodies[p], j = bodies[p + 1], am = 0.5 * (a[i] + a[j]), h = hill(i, j), gap = a[j] - a[i];
      if (gap <= ecc[i] * a[i] + ecc[j] * a[j]) { partner[i] = -1; continue; } // already crossing
      const b = gap / (h * am), er = hypot(ecc[i], ecc[j]), tilt = hypot(si[i], si[j]);
      const period = TAU * sqrt((am * am * am) / mu);
      let years = Infinity;
      if (b * b < 12 + (4 / 3) * (er * er + tilt * tilt) / (h * h) && b < 3.47) years = 300 * period; // too close to be safe even alone (Gladman 1993)
      else if (min(m[i], m[j]) > 0.01 * max(m[i], m[j])) {
        if (n > 2) years = crossYears((m[i] + m[j]) / 2 / star, max(b, 2.4), er, h, period); // two alone would stay calm for ever (Gladman 1993)
      } else { // a small body beside a big one: the zone where its motion is chaotic (Wisdom 1980, Duncan et al. 1989)
        if (gap < 1.5 * pow(max(m[i], m[j]) / star, 2 / 7) * am) years = 1e4 * period;
      }
      if (years > 1e12) continue;
      if (gasNow > 0 && min(calmYears(i), calmYears(j)) < years) continue; // gas soothes faster (Kominami & Ida 2002)
      if (swarms.length && years > 1e3 * period && crowd(i) + crowd(j) > 1) continue; // so do many small rocks (Ida & Lin 2010)
      if (partner[i] !== j) { partner[i] = j; wait[i] = 0; limit[i] = pow(10, 0.4 * gauss()); }
      wait[i] += dt / years;
      if (wait[i] > limit[i]) { upset(p); partner[i] = -1; }
    }
  }
  /** Mass of the small rocks within 5 Hill radii, in units of the body. */
  function crowd(i: number): number {
    const w = 5 * cbrt(m[i] / (3 * star)) * a[i];
    let s = 0;
    for (const k of swarms) if (kind[k] === 3 && abs(a[k] - a[i]) < w) s += m[k];
    return s / m[i];
  }
  /** Stretch the orbits of neighbours p and p+1 until they touch. Energy stays the same; the angular momentum this needs is passed on by the next bodies in and out. */
  function upset(p: number): void {
    const i = bodies[p], j = bodies[p + 1], need = 1.03 * (a[j] - a[i]) - ecc[i] * a[i] - ecc[j] * a[j];
    if (need <= 0) return;
    const before = deficit(i) + deficit(j), M = m[i] + m[j];
    setOrbit(i, min(0.6, ecc[i] + (need * m[j]) / M / a[i]), si[i]); setOrbit(j, min(0.6, ecc[j] + (need * m[i]) / M / a[j]), si[j]);
    setOrbit(i, ecc[i], max(si[i], ecc[i] / 2)); setOrbit(j, ecc[j], max(si[j], ecc[j] / 2));
    pass(bodies[max(0, p - 1)], bodies[min(bodies.length - 1, p + 2)], deficit(i) + deficit(j) - before);
  }

  // ------------------------------------------------ orbits trade stretch and tilt from afar
  const NS = 48, Mx = new Float64Array(NS * NS), Xr = new Float64Array(NS), Xi = new Float64Array(NS), Yr = new Float64Array(NS), Yi = new Float64Array(NS), Mi = new Float64Array(NS * NS), Mt = new Float64Array(NS * NS);
  function trade(dt: number): void {
    const n = min(NS, bodies.length);
    if (n < 2) return;
    Mx.fill(0, 0, n * n); Mt.fill(0, 0, n * n);
    for (let p = 0; p < n; p++) for (let q = p + 1; q < n; q++) {
      const i = bodies[p], j = bodies[q];
      if (a[j] * (1 - ecc[j]) < a[i] * (1 + ecc[i]) || a[j] - a[i] < 3 * hill(i, j) * a[i] || max(ecc[i], ecc[j]) > 0.5) continue; // these meet, or are too stretched for this theory
      const [oi, ti, bi] = secular(a[i], a[j], m[j] / star, sqrt(mu / a[i] ** 3)), [oj, tj, bj] = secular(a[j], a[i], m[i] / star, sqrt(mu / a[j] ** 3));
      Mx[p * n + p] += oi; Mx[p * n + q] = ti; Mx[q * n + q] += oj; Mx[q * n + p] = tj;
      Mt[p * n + p] -= bi; Mt[p * n + q] = bi; Mt[q * n + q] -= bj; Mt[q * n + p] = bj;
    }
    turn(Mx, kx, ky, n, dt); turn(Mt, sx, sy, n, dt);
    for (let p = 0; p < n; p++) shape(bodies[p]);
    // Swarms feel the giants: exact turning round the forced shape.
    for (const g of bodies) if (m[g] > 30 * E) {
      for (const k of swarms) {
        if (kind[k] !== 3) continue;
        const x = a[k] < a[g] ? a[k] / a[g] : a[g] / a[k];
        if (x > 0.85 || (a[k] < a[g] ? a[k] * (1 + ecc[k]) > a[g] * (1 - ecc[g]) : a[k] * (1 - ecc[k]) < a[g] * (1 + ecc[g]))) continue;
        const [own, tie, tl] = secular(a[k], a[g], m[g] / star, sqrt(mu / a[k] ** 3)), f = -tie / own, c = cos(own * dt), s = sin(own * dt), c2 = cos(tl * dt), s2 = -sin(tl * dt);
        let x0 = kx[k] - f * kx[g], y0 = ky[k] - f * ky[g];
        kx[k] = f * kx[g] + x0 * c - y0 * s; ky[k] = f * ky[g] + x0 * s + y0 * c;
        x0 = sx[k] - sx[g]; y0 = sy[k] - sy[g];
        sx[k] = sx[g] + x0 * c2 - y0 * s2; sy[k] = sy[g] + x0 * s2 + y0 * c2;
        const e = hypot(kx[k], ky[k]); if (e > 0.98) { kx[k] *= 0.98 / e; ky[k] *= 0.98 / e; }
        const z = hypot(sx[k], sy[k]); if (z > 0.98) { sx[k] *= 0.98 / z; sy[k] *= 0.98 / z; } // the theory is for small tilts; this only keeps it from running away
        shape(k);
      }
    }
  }
  /** z' = i A z, one step that never creates or destroys stretch (Crank-Nicolson): (1 - i A dt/2) z1 = (1 + i A dt/2) z0. */
  function turn(A: Float64Array, X: Float64Array, Y: Float64Array, n: number, dt: number): void {
    const h = dt / 2;
    for (let p = 0; p < n; p++) {
      let r = X[bodies[p]], s = Y[bodies[p]];
      for (let q = 0; q < n; q++) { const w = h * A[p * n + q], j = bodies[q]; r -= w * Y[j]; s += w * X[j]; }
      Yr[p] = r; Yi[p] = s;
    }
    // Real form of the matrix: solve by elimination in complex numbers, Mr + i Mi with Mr = 1, Mi = -h A.
    const Re = Xmat, Im = Mi;
    for (let p = 0; p < n * n; p++) { Re[p] = 0; Im[p] = -h * A[p]; }
    for (let p = 0; p < n; p++) Re[p * n + p] = 1;
    for (let c = 0; c < n; c++) {
      const pr = Re[c * n + c], pi = Im[c * n + c], d = pr * pr + pi * pi;
      for (let r = c + 1; r < n; r++) {
        const xr = Re[r * n + c], xi = Im[r * n + c];
        if (xr === 0 && xi === 0) continue;
        const fr = (xr * pr + xi * pi) / d, fi = (xi * pr - xr * pi) / d;
        for (let q = c; q < n; q++) { const ur = Re[c * n + q], ui = Im[c * n + q]; Re[r * n + q] -= fr * ur - fi * ui; Im[r * n + q] -= fr * ui + fi * ur; }
        Yr[r] -= fr * Yr[c] - fi * Yi[c]; Yi[r] -= fr * Yi[c] + fi * Yr[c];
      }
    }
    for (let c = n - 1; c >= 0; c--) {
      let r = Yr[c], s = Yi[c];
      for (let q = c + 1; q < n; q++) { r -= Re[c * n + q] * Xr[q] - Im[c * n + q] * Xi[q]; s -= Re[c * n + q] * Xi[q] + Im[c * n + q] * Xr[q]; }
      const pr = Re[c * n + c], pi = Im[c * n + c], d = pr * pr + pi * pi;
      Xr[c] = (r * pr + s * pi) / d; Xi[c] = (s * pr - r * pi) / d;
    }
    for (let p = 0; p < n; p++) { const i = bodies[p], z = hypot(Xr[p], Xi[p]), k = z > 0.99 ? 0.99 / z : 1; X[i] = Xr[p] * k; Y[i] = Xi[p] * k; }
  }
  const Xmat = new Float64Array(NS * NS);

  /** Angular momentum an orbit lacks because it is stretched and tilted. */
  const deficit = (k: number): number => m[k] * sqrt(mu * a[k]) * (1 - sqrt(max(0, (1 - ecc[k] ** 2) * (1 - si[k] ** 2))));
  /** Body u (inside) hands energy to body v (outside), so that the angular momentum `need` is found and the energy stays the same. */
  function pass(u: number, v: number, need: number): void {
    const eps = need / (sqrt(a[v] ** 3 / mu) - sqrt(a[u] ** 3 / mu)), cap = 0.04;
    const du = clamp((2 * a[u] * eps) / (mu * m[u]), -cap, cap), dv = clamp((2 * a[v] * eps) / (mu * m[v]), -cap, cap);
    a[u] /= 1 + du; a[v] /= 1 - dv;
  }

  // ------------------------------------------------ close passes, drawn by chance
  // Two kinds of pass. Near: closer than `b1`, worked out one by one. Far: from b1 out to `B`, beyond which a pass takes longer than an orbit and cancels out
  // (at least 3.5 Hill radii: closer neighbours always disturb each other, Gladman 1993). Far ones are many and weak, and each octave of distance stirs as
  // much as the next. So they are drawn (b/b1)^2 times less often and b/b1 times stronger, which adds up to the same stirring. b1 is where a pass turns the
  // path by about TURN; it is always wider than the target. STIR: neighbours meet again and again, so far passes add up faster than chance alone would
  // have it; four times as fast fits the published full simulations (docs/credits-planets.md).
  let b1 = 0, B = 0, far = 0, place = 0;
  function reach(i: number, j: number): void {
    place = 0.5 * (max(a[i] * (1 - ecc[i]), a[j] * (1 - ecc[j])) + min(a[i] * (1 + ecc[i]), a[j] * (1 + ecc[j]))); // the middle of the ring both visit
    const h = hill(i, j), v2 = min(2, ecc[i] ** 2 + ecc[j] ** 2 + si[i] ** 2 + si[j] ** 2) + h * h, M = (m[i] + m[j]) / star, both = R[i] + R[j];
    b1 = max(place * min(h, (2 * M) / ((kind[i] === kind[j] ? TURN : 3 * TURN) * v2)), 2 * both * sqrt(1 + (2 * M * place) / (both * v2)));
    B = max(b1, place * max(FLOOR * h, WIDE * sqrt(v2))); far = 2 * STIR * log(B / b1);
  }
  // Pairs that meet often are looked at often: a pair of level k is tested 2^k times in a step.
  const LEVELS = 12, P0 = new Int32Array(24000), PF = new Float64Array(12000), P1: Int32Array[] = [], P2: Int32Array[] = [], np = new Int32Array(LEVELS);
  for (let k = 0; k < LEVELS; k++) { P1.push(new Int32Array(12000)); P2.push(new Int32Array(12000)); }
  let top = -1, calmest = 0;
  /** Lists the pairs that can meet: bodies with bodies, or with swarms of small rock. Returns the step: dt, or shorter if the orbits will have changed too much by then. */
  function pairs(dt: number, rocks: boolean): number {
    let n0 = 0; calmest = 1e6;
    const each = (i: number, j: number): void => {
      if (a[i] * (1 + ecc[i]) < 0.5 * a[j] * (1 - ecc[j]) || a[j] * (1 + ecc[j]) < 0.5 * a[i] * (1 - ecc[i])) return;
      reach(i, j);
      if (a[i] * (1 + ecc[i]) + 0.5 * B < a[j] * (1 - ecc[j]) || a[j] * (1 + ecc[j]) + 0.5 * B < a[i] * (1 - ecc[i])) return;
      if (n0 >= 12000) return;
      const x = b1 / place, s = max(si[i], si[j], x), often = (x * x * (1 + far) * sqrt(mu / place ** 3) * (place * place) / (a[i] * a[j])) / (PI * PI * s);
      if (si[i] <= si[j]) { P0[2 * n0] = i; P0[2 * n0 + 1] = j; } else { P0[2 * n0] = j; P0[2 * n0 + 1] = i; }
      PF[n0++] = often;
      calmest = min(calmest, (rocks ? 250 : max(m[i], m[j]) > 30 * E ? 100 : 3) / often);
    };
    for (let p = 0; p < bodies.length; p++) {
      const i = bodies[p];
      if (rocks) { for (const j of swarms) if (kind[j] === 3) each(i, j); continue; }
      for (let q = p + 1; q < bodies.length; q++) {
        const j = bodies[q];
        // While there is thick gas, only passes by giants matter.
        if (gasNow > 1e-2 && max(m[i], m[j]) < 30 * E && ecc[i] + ecc[j] < 0.02) continue;
        each(i, j);
      }
    }
    if (!rocks) dt = min(dt, max(100, calmest));
    np.fill(0); top = -1;
    for (let c = 0; c < n0; c++) { const k = clamp(ceil(Math.log2((PF[c] * dt) / (rocks ? 0.35 : 0.12))), 0, LEVELS - 1); P1[k][np[k]] = P0[2 * c]; P2[k][np[k]++] = P0[2 * c + 1]; top = max(top, k); }
    return dt;
  }
  /** Small rocks change slowly: they get longer steps of their own. */
  let owed = 0, due = 0;
  function hail(dt: number): void {
    owed += dt;
    if (owed < due) return;
    pairs(owed, true);
    if (top >= 0) passes(owed);
    owed = 0;
    due = calmest;
  }
  function passes(dt: number): void {
    for (let s = 0, n = 2 ** top; s < n; s++) for (let k = 0; k <= top; k++) if (np[k] && s % 2 ** (top - k) === 0) for (let c = 0; c < np[k]; c++) pass1(P1[k][c], P2[k][c], dt / 2 ** k);
  }

  function pass1(i: number, j: number, dt: number): void {
    if (kind[i] === 0 || kind[j] === 0) return;
    // Body i somewhere on its orbit, with the time it spends there as weight; is body j near?
    const ei = ecc[i], ai = a[i], ph = TAU * rnd(), cE = cos(ph), w = 1 - ei * cE, r = ai * w, aj = a[j], ej = ecc[j];
    const x0 = r - aj * (1 - ej), x1 = aj * (1 + ej) - r;
    if (x0 < -0.5 * aj || x1 < -0.5 * aj) return;
    reach(i, j);
    const distant = rnd() * (1 + far) >= 1, b = distant ? B : b1, X = x0 * x1, Xs = max(0.5 * b * aj * ej, 0.25 * b * b);
    if (X < -Xs) return;
    const u = TAU * rnd(), sB = si[i] * sin(u), sj = si[j], bs = b / r;
    const Y = sj * sj - sB * sB, Ys = max(0.5 * bs * sj, 0.25 * bs * bs);
    if (Y < -Ys) return;
    const cB = sqrt(1 - sB * sB);
    // both velocities there: outward, along, up
    const hi = sqrt(mu * ai * (1 - ei * ei)), hj = sqrt(mu * aj * (1 - ej * ej));
    const vri = (sqrt(mu * ai) * ei * sin(ph)) / r, vti = hi / r, ci = min(1, sqrt(1 - si[i] * si[i]) / cB), vpi = vti * ci, vui = vti * sqrt(1 - ci * ci) * (cos(u) < 0 ? -1 : 1);
    const k = floor(rnd() * 4), vtj = hj / r, vrj = (k & 1 ? -1 : 1) * sqrt(max(0, mu * (2 / r - 1 / aj) - vtj * vtj));
    const cj = min(1, sqrt(1 - sj * sj) / cB), vpj = vtj * cj, vuj = (k & 2 ? -1 : 1) * vtj * sqrt(1 - cj * cj);
    const U1 = vri - vrj, U2 = vpi - vpj, U3 = vui - vuj, U = sqrt(U1 * U1 + U2 * U2 + U3 * U3);
    const chance = (b1 * b1 * (1 + far) * U * dt) / (2 * PI * PI * ai * aj * sqrt(max(X, Xs) * max(Y, Ys)));
    if (rnd() >= chance) return;
    // Several passes at once (a body lingers at the ends of its orbit): the closest of n, or n far kicks added up, is the same as one that is sqrt(n) closer.
    meet(i, j, r, sB, cB, (distant ? b1 : b1 * sqrt(rnd())) / sqrt(max(1, chance)), vri, vpi, vui, vrj, vpj, vuj, U1, U2, U3, U);
  }

  /** New orbit of body i after its velocity at distance r changed. Directions of its long axis and tilt move by exactly as much as they should. */
  function reorbit(i: number, r: number, sB: number, cB: number, o1: number, o2: number, o3: number, n1: number, n2: number, n3: number): boolean {
    const inv = 1 / a[i] - (n1 * n1 + n2 * n2 + n3 * n3 - o1 * o1 - o2 * o2 - o3 * o3) / mu;
    // where it is, seen from its old long axis and node
    const ot = sqrt(o2 * o2 + o3 * o3), nt = sqrt(n2 * n2 + n3 * n3);
    let c = (ot * ot * r) / mu - 1, s = (o1 * ot * r) / mu, d = c * c + s * s, x: number, y: number;
    if (d > 1e-16) { const q = sqrt(d * (kx[i] * kx[i] + ky[i] * ky[i])) || 1; x = (kx[i] * c - ky[i] * s) / q; y = (kx[i] * s + ky[i] * c) / q; } else { const p = TAU * rnd(); x = cos(p); y = sin(p); }
    if (!(inv > 1e-4)) { lose(i, -1); return false; } // free of the star, or on its way out beyond 10,000 AU
    const an = 1 / inv, l = (nt * r) ** 2 / mu, e = min(0.99999, sqrt(max(0, 1 - l / an)));
    if (an * (1 - e) < 0.01) { lose(i, -2); return false; }
    c = l / r - 1; s = (n1 * nt * r) / mu; d = sqrt(c * c + s * s) || 1;
    a[i] = an; kx[i] = ((x * c + y * s) / d) * e; ky[i] = ((y * c - x * s) / d) * e;
    // the node: sin i e^(iO) = e^(i place) (up - i along sin B) / speed
    c = o3 / ot; s = (-o2 * sB) / ot; d = sqrt((c * c + s * s) * (sx[i] * sx[i] + sy[i] * sy[i]));
    if (d > 1e-12) { x = (sx[i] * c + sy[i] * s) / d; y = (sy[i] * c - sx[i] * s) / d; } else { const p = TAU * rnd(); x = cos(p); y = sin(p); }
    // Only the change counts: a pass may happen a little above the highest point an orbit reaches, and that alone must not tilt it.
    c = n3 / nt - c; s = (-n2 * sB) / nt - s;
    sx[i] += x * c - y * s; sy[i] += x * s + y * c; shape(i);
    void cB;
    return true;
  }
  function lose(i: number, how: -1 | -2): void {
    const big = kind[i] === 1;
    drop(i, how);
    if (how === -1) counts.lost++; else counts.star++;
    if (big && m[i] > 0.01 * E) tell(how === -1
      ? { t, kind: 'lost', id: i, m1: m[i] / E, text: `A close pass throws a body of ${E1(m[i])} Earth masses out into the dark between the stars.` }
      : { t, kind: 'star', id: i, m1: m[i] / E, text: `A body of ${E1(m[i])} Earth masses falls into the star.` });
  }

  function meet(i: number, j: number, r: number, sB: number, cB: number, b: number, a1: number, a2: number, a3: number, b1: number, b2: number, b3: number, U1: number, U2: number, U3: number, U: number): void {
    const M = m[i] + m[j], gm = GM * M, both = R[i] + R[j], ve2 = (2 * gm) / both, reach = both * sqrt(1 + ve2 / (U * U));
    const p = m[i] / M, q = m[j] / M;
    let turnBy: number, V = U, broken = -1, swarm = kind[i] !== 1 || kind[j] !== 1;
    if (b < reach) { // they touch
      const graze = b / reach, v = sqrt(U * U + ve2), vs = v / sqrt(ve2);
      if (swarm || S.perfect || M > 20 * E || vs <= mergeSpeed(m[i], m[j], graze)) {
        const [big, small] = kind[i] === 1 && (kind[j] !== 1 || m[i] >= m[j]) ? [i, j] : [j, i];
        crash(big, small, graze, v, r);
        const c1 = p * a1 + q * b1, c2 = p * a2 + q * b2, c3 = p * a3 + q * b3;
        const o1 = big === i ? a1 : b1, o2 = big === i ? a2 : b2, o3 = big === i ? a3 : b3;
        drop(small, big);
        reorbit(big, r, sB, cB, o1, o2, o3, c1, c2, c3);
        return;
      }
      const [big, small] = m[i] >= m[j] ? [i, j] : [j, i], left = S.breaks ? leftAfter(m[big], R[big], m[small], R[small], graze, v) : [1, 1];
      if (left[1] < 0.5) broken = small; // too fast for the smaller one: it becomes a swarm of rocks that flies on
      // Hit and run: the inward speed is lost, the sideways speed stays, at least the escape speed (Kokubo & Genda 2010).
      if (broken < 0) counts.bounces++; else counts.shattered++;
      const vt = max(v * graze, sqrt(ve2)), hv = cbrt(M / (3 * star)) * sqrt(mu / r);
      V = max(sqrt(max(0, vt * vt - ve2)), hv);
      const e1 = sqrt(1 + (2 * b * U / ve2 / both * U) ** 2), pp = (b * U) ** 2 / gm; // the way in: a hyperbola with this shape
      const f1 = Math.acos(clamp(-1 / e1, -1, 1)) - Math.acos(clamp((pp / both - 1) / e1, -1, 1)), f2 = Math.acos(clamp(-1 / (1 + (both * V * V) / gm), -1, 1));
      turnBy = PI - (f1 + f2);
      if (min(m[i], m[j]) > 0.02 * E) {
        tell({ t, kind: broken < 0 ? 'bounce' : 'shatter', id: big, by: small, m1: m[big] / E, m2: m[small] / E, speed: v * KMS, graze, au: r, joules: energy(big, small, v),
          text: broken < 0 ? `Two bodies of ${E1(m[big])} and ${E1(m[small])} Earth masses graze each other at ${(v * KMS).toFixed(0)} km a second, and both fly on.`
            : `A body of ${E1(m[small])} Earth masses hits one of ${E1(m[big])} at ${(v * KMS).toFixed(0)} km a second and breaks into rubble.` });
      }
    } else turnBy = 2 * Math.atan(gm / (b * U * U));
    // turn the relative velocity by that angle, towards a random side
    const l = sqrt(U1 * U1 + U2 * U2) || 1e-30, ph = TAU * rnd(), c = cos(ph), s = sin(ph);
    const g1 = U2 / l, g2 = -U1 / l; // sideways, flat
    const h1 = (-g2 * U3) / U, h2 = (g1 * U3) / U, h3 = (U1 * g2 - U2 * g1) / U; // and the third direction (U x g)
    const ct = cos(turnBy) * (V / U), st = sin(turnBy) * V;
    const d1 = U1 * ct + (g1 * c + h1 * s) * st - U1, d2 = U2 * ct + (g2 * c + h2 * s) * st - U2, d3 = U3 * ct + h3 * s * st - U3;
    reorbit(i, r, sB, cB, a1, a2, a3, a1 + q * d1, a2 + q * d2, a3 + q * d3);
    reorbit(j, r, sB, cB, b1, b2, b3, b1 - p * d1, b2 - p * d2, b3 - p * d3);
    if (broken >= 0 && kind[broken] === 1) { bodies.splice(bodies.indexOf(broken), 1); kind[broken] = 3; swarms.push(broken); moon[broken] = 0; size(broken); }
  }
  const energy = (i: number, j: number, v: number): number => 0.5 * ((m[i] * m[j]) / (m[i] + m[j])) * SUN_KG * (v * KMS * 1000) ** 2;

  function crash(big: number, small: number, graze: number, v: number, r: number): void {
    if (kind[small] !== 1) { counts.small++; m[big] += m[small]; ice[big] += ice[small]; size(big); return; }
    counts.impacts++;
    const m1 = m[big], m2 = m[small], vs = v / sqrt((2 * GM * (m1 + m2)) / (R[big] + R[small]));
    let made = 0;
    if (m1 + m2 < 10 * E && graze > 0.4 && ((vs < 1.4 && graze < 0.7) || (vs < 1.1 && graze < 0.8))) made = (0.5 * moonDisc(m1, m2, R[big], R[small], graze) * (m1 + m2)) / E;
    const had = moon[big];
    moon[big] = made > 0.1 * MOON_M ? made : 0;
    const e: Omit<PlanetEvent, 'sure'> = { t, kind: moon[big] ? 'moon' : 'impact', id: big, by: small, m1: m1 / E, m2: m2 / E, speed: v * KMS, graze, joules: energy(big, small, v), au: r, text: '' };
    if (moon[big]) e.moon = made;
    e.text = m1 > 10 * E
      ? `${gas[big] > 0.5 * m1 ? 'A giant' : 'A large planet'} of ${E1(m1)} Earth masses swallows a body of ${E1(m2)} Earth masses.`
      : `Bodies of ${E1(m1)} and ${E1(m2)} Earth masses crash at ${(v * KMS).toFixed(0)} km a second and become one, ${dist(r)} from the star.`
        + (made && moon[big] ? ` The rock thrown up may make a moon of up to ${moonWords(made)}.` : had > 0 ? ' The moon it had is probably lost.' : '');
    if (m2 > 0.005 * E) tell(e);
    m[big] += m2; ice[big] += ice[small]; gas[big] += gas[small]; size(big);
  }

  // ------------------------------------------------ frames for the timeline
  const time = new Float64Array(FRAMES), from = new Uint32Array(FRAMES + 1);
  const T0 = 1e5, span = log(1 + end / T0);
  for (let f = 0; f < FRAMES; f++) time[f] = f === FRAMES - 1 ? end : T0 * (exp((span * f) / (FRAMES - 1)) - 1);
  let room = 200000, data = new Float32Array(room * W), id = new Uint16Array(room), small = new Uint8Array(room), at = 0, frame = 0;
  const rounds = f64();
  function shoot(): void {
    from[frame++] = at;
    if (at + CAP > room) { room *= 2; const d = new Float32Array(room * W), q = new Uint16Array(room), s = new Uint8Array(room); d.set(data); q.set(id); s.set(small); data = d; id = q; small = s; }
    for (let i = 0; i < used; i++) {
      if (kind[i] === 0) continue;
      let M = m[i], iced = ice[i];
      if (kind[i] === 2) { M = 0; for (let c = i * per; c < (i + 1) * per; c++) M += cell[c]; if (M < 2e-5 * E) continue; iced = a[i] > snow ? iceShare * M : 0; }
      const o = at * W;
      data[o] = M / E; data[o + 1] = a[i]; data[o + 2] = kx[i]; data[o + 3] = ky[i]; data[o + 4] = sx[i]; data[o + 5] = sy[i]; data[o + 6] = iced / M; data[o + 7] = gas[i] / M; data[o + 8] = moon[i];
      rounds[i] += pow(a[i], -1.5); data[o + 9] = rounds[i];
      id[at] = i; small[at++] = kind[i] === 1 ? 0 : 1;
    }
  }

  // ------------------------------------------------ time runs
  const pulls = (g: number): number => 1.5 * pow(m[g] / star, 2 / 7) * a[g];
  let told = false, calm = 0;
  const result = (): PlanetRun => {
    from.fill(at, frame);
    return {
      opts, time, from, id: id.slice(0, at), small: small.slice(0, at), data: data.slice(0, at * W), events: [...events].sort((p, q) => p.t - q.t), ready: frame,
      gone: goneAt.slice(0, used), into: into.slice(0, used), dust0: dust0 / E, counts,
    };
  };
  while (frame < FRAMES) {
    while (frame < FRAMES && time[frame] <= t) shoot();
    if (frame >= FRAMES) break;
    if (early && frame > 0.42 * FRAMES) { early(result()); early = undefined; }
    let dt = clamp(0.004 * t, 100, 2e5);
    if (!start && gasNow > 0) {
      dt = min(clamp(0.01 * t, 100, 2500), dt * 3);
      gasNow = gasLeft(t, gone);
      grow(dt);
      let big = 0;
      for (const g of bodies) if (m[g] > 30 * E) { big++; const w = pulls(g); for (let k = swarms.length - 1; k >= 0; k--) { const i = swarms[k]; if (kind[i] === 2 && abs(a[i] - a[g]) < w) free(k, max(0.02, 1.1 * abs(a[i] / a[g] - 1))); } }
      if (!told && gasNow < 1e-3) {
        told = true;
        tell({ t, kind: 'gasgone', id: -1, text: 'The gas is gone. Little keeps the orbits round now, and no new giant can form.' });
        for (let k = swarms.length - 1; k >= 0; k--) {
          const i = swarms[k]; if (kind[i] !== 2) continue;
          let M = 0.01; for (const g of bodies) if (abs(a[g] - a[i]) < 0.15 * a[i]) M = max(M, min(10, m[g] / E));
          free(k, stirred(a[i], M, 1e-3));
        }
        gasNow = 0;
      }
      if (big || !gasNow) { dt = pairs(dt, false); unrest(dt); if (top >= 0) passes(dt); if (big) { trade(dt); hail(dt); } }
    } else {
      sortBodies();
      dt = pairs(dt, false);
      unrest(dt);
      if (top >= 0) passes(dt);
      hail(dt);
      if (calm += dt, calm > 0.002 * t || bodies.length < 12) { trade(calm); calm = 0; }
    }
    t += dt;
  }
  return result();
}

const dist = (au: number): string => `${au < 1 ? au.toFixed(2) : au < 10 ? au.toFixed(1) : au.toFixed(0)} times Earth's distance`;
const moonWords = (m: number): string => { const x = m / MOON_M; return x < 0.95 ? `${x.toFixed(1)} times the mass of ours` : x < 1.05 ? 'the mass of ours' : `${x.toFixed(1)} times the mass of ours`; };

// ---------------------------------------------------------------- the picture
/** The timeline 0 to 1 is not even in years: the first million years get as much room as the last hundred. */
export function timeAt(run: PlanetRun, x: number): number {
  const f = clamp(x, 0, 1) * (run.time.length - 1), k = min(run.time.length - 2, floor(f));
  return run.time[k] + (run.time[k + 1] - run.time[k]) * (f - k);
}
export function placeOf(run: PlanetRun, t: number): number {
  const k = frameOf(run, t), u = (t - run.time[k]) / (run.time[k + 1] - run.time[k]);
  return clamp((k + u) / (run.time.length - 1), 0, 1);
}
function frameOf(run: PlanetRun, t: number): number {
  let lo = 0, hi = run.time.length - 2;
  while (lo < hi) { const c = (lo + hi + 1) >> 1; if (run.time[c] <= t) lo = c; else hi = c - 1; }
  return lo;
}

/** The system at any moment, in arrays that are filled again on every call. Bodies are in order of their number `id`, which never changes. */
export class Sky {
  readonly run: PlanetRun;
  n = 0;
  t = 0;
  readonly id: Uint16Array;
  readonly small: Uint8Array; // 1 = a swarm of small rocks: draw it faint, or as many dots along its ring
  readonly mass: Float32Array; // Earths
  readonly radius: Float32Array; // AU, true size
  readonly a: Float32Array;
  readonly e: Float32Array;
  readonly tilt: Float32Array; // radians
  readonly ice: Float32Array; // share of the mass
  readonly gas: Float32Array; // share of the mass
  readonly moon: Float32Array; // Earths, 0 for none
  readonly pos: Float32Array; // x y z, AU
  /** Gas left, 1 to 0. */
  thickness = 1;
  private readonly el: Float64Array; // a, e cos w, e sin w, sin i cos O, sin i sin O, mean longitude
  private readonly turn: number;

  /** rounds: how often a body at 1 AU goes round between the start and the end of the timeline. The truth, 200 million, cannot be shown. */
  constructor(run: PlanetRun, rounds = 60) {
    this.run = run;
    let cap = 0;
    for (let f = 0; f < run.time.length; f++) cap = max(cap, run.from[f + 1] - run.from[f]);
    this.id = new Uint16Array(cap); this.small = new Uint8Array(cap);
    const F = (n = 1): Float32Array => new Float32Array(cap * n);
    this.mass = F(); this.radius = F(); this.a = F(); this.e = F(); this.tilt = F(); this.ice = F(); this.gas = F(); this.moon = F(); this.pos = F(3);
    this.el = new Float64Array(cap * 6);
    this.turn = (TAU * rounds) / (run.time.length - 1);
  }

  /** extra: years to turn on by when the timeline stands still, so that the bodies do not freeze. */
  at(t: number, extra = 0): this {
    const { run, el } = this, f = frameOf(run, t), T = run.time;
    this.t = t = clamp(t, 0, T[T.length - 1]);
    this.thickness = gasLeft(t, max(1, run.opts.gas)) * (run.opts.disc ? 1 : 0);
    const u = clamp((t - T[f]) / (T[f + 1] - T[f]), 0, 1), root = sqrt(run.opts.star);
    let k = 0, q = run.from[f + 1];
    const qe = run.from[f + 2] ?? q;
    for (let p = run.from[f]; p < run.from[f + 1]; p++) {
      const id = run.id[p];
      while (q < qe && run.id[q] < id) { if (u >= 1) this.put(k++, q, q, 0, root, extra); q++; }
      const there = q < qe && run.id[q] === id;
      if (!there && t >= run.gone[id]) continue;
      this.put(k++, p, there ? q : p, u, root, extra);
      if (there) q++;
    }
    if (u >= 1) for (; q < qe; q++) this.put(k++, q, q, 0, root, extra);
    this.n = k;
    for (let c = 0; c < k; c++) this.place(c, el[6 * c + 5], this.pos, 3 * c);
    return this;
  }

  private put(k: number, p: number, q: number, u: number, root: number, extra: number): void {
    const D = this.run.data, P = p * W, Q = q * W, v = 1 - u, el = this.el, mixed = (c: number): number => D[P + c] * v + D[Q + c] * u;
    const id = this.run.id[p], m = mixed(0), a = mixed(1);
    this.id[k] = id; this.small[k] = this.run.small[p]; this.mass[k] = m; this.a[k] = a;
    const h = mixed(2), l = mixed(3), s = mixed(4), c = mixed(5);
    this.e[k] = hypot(h, l); this.tilt[k] = Math.asin(min(1, hypot(s, c)));
    this.ice[k] = mixed(6); this.gas[k] = mixed(7); this.moon[k] = D[P + 8];
    this.radius[k] = planetRadius(m, this.ice[k], this.gas[k]) * EARTH_R;
    const o = 6 * k, n = pow(a, -1.5), made = p === q ? D[P + 9] + n * u : mixed(9);
    el[o] = a; el[o + 1] = h; el[o + 2] = l; el[o + 3] = s; el[o + 4] = c;
    el[o + 5] = ((id * 2.399963229728653) % TAU) + root * (made * this.turn + n * TAU * extra); // where it starts is our choice: spread out by the golden angle
  }

  /** Position of body k at mean longitude `l` on its orbit. */
  private place(k: number, l: number, out: Float32Array, at: number): void {
    const el = this.el, o = 6 * k, a = el[o], h = el[o + 1], g = el[o + 2], e2 = min(0.98, h * h + g * g);
    // Kepler's equation without angles of the long axis: F - h sin F + g cos F = l
    let F = l + h * sin(l) - g * cos(l), c = cos(F), s = sin(F);
    for (let i = 0; i < 12; i++) { const d = (F - h * s + g * c - l) / (1 - h * c - g * s); F -= clamp(d, -1, 1); c = cos(F); s = sin(F); if (abs(d) < 1e-6) break; }
    const b = 1 / (1 + sqrt(1 - e2)), x = a * ((1 - g * g * b) * c + h * g * b * s - h), y = a * ((1 - h * h * b) * s + h * g * b * c - g);
    // tilt: turn about the line of the nodes
    const si = hypot(el[o + 3], el[o + 4]);
    if (si < 1e-9) { out[at] = x; out[at + 1] = y; out[at + 2] = 0; return; }
    const cn = el[o + 3] / si, sn = el[o + 4] / si, ci = sqrt(max(0, 1 - si * si)), across = y * cn - x * sn, along = x * cn + y * sn;
    out[at] = along * cn - across * ci * sn; out[at + 1] = along * sn + across * ci * cn; out[at + 2] = across * si;
  }

  /** The orbit of body k as a closed line of n points (3 numbers each), starting at the body. */
  ring(k: number, n: number, out: Float32Array, at = 0): void {
    const l = this.el[6 * k + 5];
    for (let i = 0; i < n; i++) this.place(k, l + (TAU * i) / (n - 1), out, at + 3 * i);
  }
}

// ---------------------------------------------------------------- words
export interface Member { id: number; kind: 'rock' | 'ice and rock' | 'giant' | 'small giant'; mass: number; a: number; e: number; radius: number /* Earths */; ice: number; gas: number; moon: number; year: number /* years */ }

/** The larger bodies at time t, from the star outwards. least: smallest mass counted, Earths. */
export function familyAt(run: PlanetRun, t: number, least = 0.05): Member[] {
  const f = frameOf(run, t), out: Member[] = [], D = run.data, last = t >= run.time[f + 1] ? f + 1 : f;
  for (let p = run.from[last]; p < run.from[last + 1]; p++) {
    const o = p * W, m = D[o], a = D[o + 1];
    if (run.small[p] || m < least || t >= run.gone[run.id[p]]) continue;
    const ice = D[o + 6], gas = D[o + 7], e = hypot(D[o + 2], D[o + 3]);
    out.push({ id: run.id[p], kind: m > 50 && gas > 0.5 ? 'giant' : gas > 0.1 ? 'small giant' : ice > 0.1 ? 'ice and rock' : 'rock', mass: m, a, e, radius: planetRadius(m, ice, gas), ice, gas, moon: D[o + 8], year: sqrt((a * a * a) / run.opts.star) });
  }
  return out.sort((p, q) => p.a - q.a);
}

/** How heavy the whole disc is, gas and dust out to its edge at 14 AU (for one Sun), in Suns. */
export function discSuns(o: { star: number; disc: number }): number {
  return 4 * PI * GAS * o.disc * G_CM2 * (sqrt(14 * sqrt(o.star)) - sqrt(0.4 * o.star));
}

export function factsAt(run: PlanetRun, t: number): Fact[] {
  const o = run.opts, all = familyAt(run, t, MOON_M), left = o.disc ? gasLeft(t, o.gas) : 0, out: Fact[] = [];
  const f = frameOf(run, t); let rocks = 0;
  for (let p = run.from[f]; p < run.from[f + 1]; p++) if (run.small[p]) rocks += run.data[p * W];
  const past = run.events.filter((e) => e.t <= t), crashes = past.filter((e) => e.kind === 'impact' || e.kind === 'moon'), big = all.reduce<Member | null>((b, m) => (!b || m.mass > b.mass ? m : b), null);
  out.push({ label: 'Since the disc formed', value: span(t) });
  if (o.disc) out.push(left > 0.002
    ? { label: 'Gas left', value: `${plain(left * 100, 2)}%`, note: `Here it is gone after ${span(o.gas)}. Round our Sun it took about 4 million years.`, sure: 'predicted' }
    : { label: 'Gas', value: 'gone', note: `After ${span(o.gas)}. Half of all young stars lose theirs within 2 to 3 million years.`, sure: 'predicted' });
  out.push({ label: 'Bodies as heavy as our Moon, or more', value: String(all.length), sure: 'predicted' });
  if (big) out.push({ label: 'Heaviest', value: `${plain(big.mass, 2)} Earth masses`, note: `${{ rock: 'Rock', 'ice and rock': 'Ice and rock', giant: 'A gas giant', 'small giant': 'Ice and rock under a deep shell of gas' }[big.kind]}, ${dist(big.a)} from the star.`, sure: 'predicted' });
  out.push({ label: 'Still dust and small rocks', value: `${plain((rocks / run.dust0) * 100, 2)}%`, note: `At the start: ${plain(run.dust0, 2)} Earth masses.`, sure: 'predicted' });
  out.push({ label: 'Big crashes so far', value: String(crashes.length), note: crashes.length ? `The last one ${span(t - crashes[crashes.length - 1].t)} ago.` : undefined, sure: 'predicted' });
  const moons = all.filter((m) => m.moon > 0);
  if (moons.length) out.push({ label: 'Planets with a moon from a crash', value: String(moons.length), note: 'How big such a moon gets is known only roughly: it may be half or twice as big.', sure: 'predicted' });
  const lost = past.filter((e) => e.kind === 'lost').length;
  if (lost) out.push({ label: 'Thrown out for ever', value: String(lost), sure: 'predicted' });
  return out;
}

/** What to say about the way this is made. */
export const METHOD = 'Real growth takes millions of rounds, too many to follow one by one. Here chance decides who passes whom, with the true odds, and gravity decides what happens then. Where a body is on its orbit is not known, so it is drawn at some point and circles far slower than it really would.';

/** What is measured, what is predicted, what nobody knows. */
export function parts(run: PlanetRun): { what: string; sure: Sure; text: string }[] {
  return [
    { what: 'Discs of gas and dust round young stars', sure: 'measured', text: 'Seen by telescopes round hundreds of young stars. Half of them are gone after 2 to 3 million years.' },
    { what: 'How dust becomes the first big rocks', sure: 'unknown', text: 'Grains stick up to about a centimetre. How they get past that is still debated. We start with rocks 10 km wide.' },
    { what: 'How planets grow from there', sure: 'predicted', text: 'Gravity and chance. Large simulations agree on it, and ours gives the same number and size of planets.' },
    { what: 'Giants', sure: 'predicted', text: 'A core of about 10 Earth masses pulls in gas. Real giants also wander through the disc. How far is not settled, so ours stay where they form.' },
    { what: 'This system', sure: 'predicted', text: `One of endless possible ones. Number ${run.opts.seed} of chance; another number gives another system.` },
    { what: 'Our own Moon', sure: 'predicted', text: 'A crash with a body the size of Mars explains it best. When is still debated: about 40 to 140 million years after the Sun formed.' },
  ];
}
