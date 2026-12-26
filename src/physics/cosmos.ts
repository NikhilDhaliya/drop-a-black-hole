// The history of the universe, from measured numbers. Nothing here is made up; what nobody knows is said.
//
// Units: time in years since the beginning, lengths in light years, mass in Suns, temperature in kelvin. `a` is the size of space
// compared with today (1 today, 0.001 when everything was a thousand times closer); `lnA` is its natural logarithm, which stays usable
// when `a` itself is too large for a number. "Today" is always the moment when the glow of the early heat has cooled to 2.7255 K.
//
// Example
//   const u = makeCosmos();                         // ours (Planck 2018). 25 to 70 ms, once per recipe
//   const m = u.timeline.at(0.38);                  // the moment at a place on the timeline, 0 to 1. About 1 microsecond, any order, any jump
//   m.T, m.a, m.shares.light                        // its heat, its size, what it is made of. u.at(380_000) gives the moment at a time
//   u.clock(m), u.facts(m)                          // the words for the screen: '305,000 years', and label, value, note, sure. 0.4 ms
//   u.events(), u.stages()                          // each with its place `at` on the timeline and how sure science is. 10 ms, then kept
//   glow(m.T)                                       // the true colour of the sky then, how bright, and whether an eye sees it. 3 microseconds
//   u.today, u.end.kind, u.firstLight.z             // 1.38e10, 'forever', 1090. First light: 30 to 60 ms, only when first asked for
//   u.nuclei.helium, u.nuclei.deuterium             // from 12 nuclear reactions and the turning of neutrons into protons. 15 to 80 ms, when first asked for
//   makeCosmos({ matter: 6, dark: 0, H0: 67.36 })   // six times the matter, no dark energy: falls back together, u.end.years says when
//   makeCosmos({ w: -1.5 })                         // torn apart
//   u.seen({ z: 14.44 })                            // a far galaxy: when its light left, how far it is now and how far it was. 2 microseconds
//   u.box(m, 1e12).side                             // the side of a cube of space that holds a trillion Suns of matter, light years
//   const web = makeWeb(u, { n: 64, box: 5e8, seed: 1 });   // 0.3 s; the lumps in a cube 500 million light years wide (today)
//   web.place(m, out);                              // where the matter is, 0 to 1 across the cube. 10 to 15 ms for 262,144 points
//   while (web.step()) { /* 16 steps of real gravity, 0.45 s each */ }   // in a Worker; from then on web.place uses them by itself
//   web.frames, web.weights(m)                      // the same for the graphics card: four frames and four weights give every point's place
//
// Where a time `t` is asked for, a Moment does too, and close to an end only a Moment is exact.
//
// Main sources: Planck 2018 VI (arXiv 1807.06209), DESI DR2 (2503.14738), DES six years (2605.27221), Fixsen 2009 (0911.1955), Saikawa &
// Shirai 2018 (1803.01038), Serpico et al. 2004 (astro-ph/0408076), Pisanti et al. 2021 (2011.11537), Seager, Sasselov & Scott 1999
// (astro-ph/9909275), Eisenstein & Hu 1998 (astro-ph/9709112), Sheth & Tormen 1999 (astro-ph/9901122), Feng et al. 2016 (1603.00476).
// Every number, its error and what is left out: docs/credits-cosmos.md
import { SUN_KG, YEAR_S } from '../types.ts';
import type { Fact } from '../types.ts';
import { far, plain, span } from './facts.ts';
import { lifeOf } from './hawking.ts';
import { starColor } from './star.ts';

const { min, max, exp, log, log10, sqrt, abs, pow, PI, floor, expm1, log1p, sinh, sin, cos, cbrt } = Math;
const clamp = (x: number, a: number, b: number): number => min(b, max(a, x));

// ------------------------------------------------------------------ constants (CODATA 2022, SI)
const C = 299_792_458, G = 6.6743e-11, KB = 1.380649e-23, HP = 6.62607015e-34, HBAR = HP / (2 * PI), EV = 1.602176634e-19;
const M_E = 9.1093837139e-31, M_P = 1.67262192595e-27, M_U = 1.66053906892e-27, N_A = 6.02214076e23, ALPHA = 7.2973525643e-3;
const SIGMA_T = 6.6524587051e-29;
const MPC = 3.0856775814913673e22, LY = C * YEAR_S; // metres
const MLY = MPC / LY; // light years in a megaparsec
const H100 = (1e5 / MPC) * YEAR_S; // 100 km/s per megaparsec, per year
const CRIT = (3 * (1e5 / MPC) ** 2) / (8 * PI * G); // kg/m3 of a flat universe that grows at 100 km/s per megaparsec
const GEV_K = (1e9 * EV) / KB, MEV_K = GEV_K / 1000;

// ------------------------------------------------------------------ what is measured
export type Sure = 'measured' | 'predicted' | 'unknown';
export interface Measured { value: number; error: number; unit: string; what: string; source: string }
/** Planck 2018 table 2 (light, polarisation and lensing) unless another source is given. Errors are one sigma. */
export const MEASURED: Record<string, Measured> = {
  H0: { value: 67.36, error: 0.54, unit: 'km/s per megaparsec', what: 'Expansion rate today, from the first light', source: 'Planck 2018, arXiv 1807.06209' },
  H0near: { value: 73.5, error: 0.81, unit: 'km/s per megaparsec', what: 'Expansion rate today, from stars and galaxies near us', source: 'H0DN 2026, arXiv 2510.23823' },
  matter: { value: 0.1430, error: 0.0011, unit: 'x h2', what: 'All matter', source: 'Planck 2018' },
  ordinary: { value: 0.02237, error: 0.00015, unit: 'x h2', what: 'Ordinary matter', source: 'Planck 2018' },
  matterShare: { value: 0.3153, error: 0.0073, unit: '', what: 'Share of matter today', source: 'Planck 2018' },
  curvature: { value: 0.0007, error: 0.0019, unit: '', what: 'Curvature of space (0 is flat)', source: 'Planck 2018 with galaxy maps' },
  w: { value: -1.028, error: 0.031, unit: '', what: 'Pressure of dark energy over its energy, if it never changes', source: 'Planck 2018 with supernovae and galaxy maps' },
  lumps: { value: 2.1e-9, error: 0.03e-9, unit: '', what: 'Strength of the first lumps', source: 'Planck 2018' },
  tilt: { value: 0.9649, error: 0.0042, unit: '', what: 'How the first lumps change with size', source: 'Planck 2018' },
  age: { value: 13.797e9, error: 0.023e9, unit: 'years', what: 'Age today', source: 'Planck 2018' },
  sigma8: { value: 0.8111, error: 0.006, unit: '', what: 'Lumpiness today over 8 Mpc/h', source: 'Planck 2018' },
  zFirstLight: { value: 1089.92, error: 0.25, unit: '', what: 'Stretch of the first light', source: 'Planck 2018' },
  soundHorizon: { value: 144.43, error: 0.26, unit: 'Mpc', what: 'How far sound had travelled at first light', source: 'Planck 2018' },
  spots: { value: 0.0104110, error: 0.0000031, unit: 'radians', what: 'Size of the spots on the map of the first light', source: 'Planck 2018' },
  zEqual: { value: 3402, error: 26, unit: '', what: 'When matter overtook light', source: 'Planck 2018' },
  zStarlight: { value: 7.67, error: 0.73, unit: '', what: 'When starlight had split half of all atoms again', source: 'Planck 2018' },
  T0: { value: 2.7255, error: 0.0006, unit: 'K', what: 'Temperature of the glow today', source: 'Fixsen 2009, arXiv 0911.1955' },
  helium: { value: 0.2458, error: 0.0013, unit: '', what: 'Helium made in the first minutes, share of the mass', source: 'LBT Yp project 2026, arXiv 2601.22238' },
  deuterium: { value: 2.513e-5, error: 0.028e-5, unit: 'per hydrogen', what: 'Heavy hydrogen made in the first minutes', source: 'as averaged in arXiv 2601.22239' },
  farthest: { value: 14.44, error: 0.02, unit: '', what: 'Stretch of the farthest galaxy known, MoM-z14', source: 'Naidu et al. 2025, arXiv 2505.11263; still the record in October 2026, arXiv 2610.12121' },
  sun: { value: 4.5673e9, error: 0.0002e9, unit: 'years ago', what: 'The first solid grains round the Sun', source: 'Connelly et al. 2012, Science 338, 651' },
};
const T0 = MEASURED.T0.value;
const OURS = { m: 0.1430, b: 0.02237, As: 2.1e-9, ns: 0.9649, H0: 67.36, neff: 3.044, mnu: 0.06 };
const T_NU0 = T0 * cbrt(4 / 11);
const OMEGA_G = (((PI * PI) / 15) * (KB * T0) ** 4) / (HBAR * C) ** 3 / (C * C) / CRIT; // light, x h2
const OMEGA_NU = 0.2271 * OURS.neff * OMEGA_G; // neutrinos if they had no mass, x h2
const NU_Y = (OURS.mnu * EV) / (KB * T_NU0 * pow(OURS.neff / 3, 0.25)); // the heaviest neutrino's mass over its heat today
/** Neutrinos: two kinds without mass and one with 0.06 eV, the setting of Planck. Komatsu et al. 2011 (arXiv 1001.4538), eq. 26. */
const nuMass = (a: number): number => (2 + pow(1 + pow(0.3173 * NU_Y * a, 1.83), 1 / 1.83)) / 3;
const OMEGA_NUM = OMEGA_NU * (nuMass(1) - 2 / 3); // the massive one today: Planck counts it as matter
const DARK = (OURS.H0 / 100) ** 2 - OURS.m - OMEGA_G - (OMEGA_NU * 2) / 3; // dark energy today, x h2, for a flat universe

// ------------------------------------------------------------------ the early heat: how many kinds of particles share it
// Saikawa & Shirai 2018, appendix C: energy and entropy of everything in the standard model of particles, 2.7 K to 1e16 GeV.
const SS = [
  [1, 1.11724, 0.312672, -0.0468049, -0.0265004, -1.1976e-3, 1.82812e-4, 1.36436e-4, 8.55051e-5, 1.2284e-5, 3.82259e-7, -6.87035e-9],
  [1.43382e-2, 1.37559e-2, 2.92108e-3, -5.38533e-4, -1.62496e-4, -2.87906e-5, -3.84278e-6, 2.78776e-6, 7.40342e-7, 1.1721e-7, 3.72499e-9, -6.74107e-11],
  [1, 0.607869, -0.154485, -0.224034, -0.0282147, 0.029062, 6.86778e-3, -1.00005e-3, -1.69104e-4, 1.06301e-5, 1.69528e-6, -9.33311e-8],
  [70.7388, 91.8011, 33.1892, -1.39779, -1.52558, -0.0197857, -0.160146, 8.22615e-5, 0.0202651, -1.82134e-5, 7.83943e-5, 7.13518e-5],
];
const poly = (c: readonly number[], x: number): number => { let s = 0; for (let i = c.length - 1; i >= 0; i--) s = s * x + c[i]; return s; };
const cub = (k: number, b: number, c: number, d: number, x: number): number => (x > 500 ? 0 : exp(-k * x) * (1 + x * (b + x * (c + x * d))));
const fr = (x: number): number => cub(1.04855, 1.03757, 0.50863, 0.0893988, x), br = (x: number): number => cub(1.03149, 1.03317, 0.398264, 0.0648056, x);
const fs = (x: number): number => cub(1.0419, 1.034, 0.456426, 0.0595248, x), bs = (x: number): number => cub(1.03365, 1.03397, 0.342548, 0.0506182, x);
/** [energy, entropy] in units of one kind of light-speed particle, at T in GeV. */
function kinds(T: number): [number, number] {
  const low = (): [number, number] => {
    const e = 511e-6 / T, S = 1 + 1.75 * fs(e);
    let r = 2.03 + 1.353 * pow(S, 4 / 3) + 3.495 * fr(e), s = 2.008 + 1.923 * S + 3.442 * fs(e);
    if (T > 0.003) {
      r += 3.446 * fr(0.1056 / T) + 1.05 * br(0.135 / T) + 2.08 * br(0.14 / T) + 4.165 * br(0.5 / T) + 30.55 * br(0.77 / T) + 89.4 * br(1.2 / T) + 8209 * br(2 / T);
      s += 3.468 * fs(0.1056 / T) + 1.034 * bs(0.135 / T) + 2.068 * bs(0.14 / T) + 4.16 * bs(0.5 / T) + 30.55 * bs(0.77 / T) + 90 * bs(1.2 / T) + 6209 * bs(2 / T);
    }
    return [r, s];
  };
  const high = (): [number, number] => { const t = log(T), r = poly(SS[0], t) / poly(SS[1], t); return [r, r / (1 + poly(SS[2], t) / poly(SS[3], t))]; };
  if (T < 0.11) return low();
  if (T > 0.13) return high();
  const k = (T - 0.11) / 0.02, a = low(), b = high(); // the two fits meet at 0.12 GeV; joined over a short stretch
  return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];
}
const G0 = kinds(1e-12);
// Table by lnA: ln(T a / T0), and the heat density compared with light and massless neutrinos alone. The same for every recipe.
const N_HOT = -66, N_COOL = -17, HOT_STEP = 0.02, HOT = Math.round((N_COOL - N_HOT) / HOT_STEP);
let hot: { x: Float64Array; r: Float64Array } | null = null;
function heat(): { x: Float64Array; r: Float64Array } {
  if (hot) return hot;
  const x = new Float64Array(HOT + 1), r = new Float64Array(HOT + 1), norm = OMEGA_G * (G0[0] / 2) / (OMEGA_G + OMEGA_NU);
  let i = HOT, pN = N_COOL + 1, pX = 0, pR = 1;
  for (let y = -N_COOL - 0.5; i >= 0; y += 0.004) { // y = ln(T / T0)
    const [e, s] = kinds((T0 * exp(y)) / GEV_K), g = -log(s / G0[1]) / 3, N = g - y, R = ((e / G0[0]) * norm) * exp(4 * g);
    while (i >= 0 && N <= N_HOT + i * HOT_STEP) {
      const k = (N_HOT + i * HOT_STEP - pN) / (N - pN);
      x[i] = pX + (g - pX) * k; r[i] = pR + (R - pR) * k; i--;
    }
    pN = N; pX = g; pR = R;
  }
  return (hot = { x, r });
}
const look = (t: Float64Array, N: number, cold: number): number => {
  if (N >= N_COOL) return cold;
  const y = max(0, (N - N_HOT) / HOT_STEP), i = min(HOT - 1, floor(y));
  return t[i] + (t[i + 1] - t[i]) * min(1, y - i);
};
/** Temperature of the light when space was e^N of today. */
const tempAt = (N: number): number => T0 * exp(-N + look(heat().x, N, 0));
/** The other way: lnA at a temperature. */
function lnAAt(T: number): number {
  const y = log(T / T0);
  return y < 15 ? -y : -log(kinds(T / GEV_K)[1] / G0[1]) / 3 - y;
}

// ------------------------------------------------------------------ recipes
export interface Recipe {
  /** All matter, dark and ordinary, times ours. */
  matter: number;
  /** Ordinary matter (atoms), times ours. It is part of the matter above. */
  ordinary: number;
  /** Dark energy today, times ours. 0 for none; less than 0 pulls instead of pushing. */
  dark: number;
  /** Its pressure over its energy today: -1 stays the same for ever, above -1 it thins out, below -1 it grows. */
  w: number;
  /** How that changes: w at size a is w + wa (1 - a). Nobody knows whether this simple law holds; it is the usual way to test for change. */
  wa: number;
  /** Expansion rate today, km/s per megaparsec. What the amounts do not account for bends space. Left out: space is flat and the rate follows. */
  H0?: number;
}
export const OUR_RECIPE: Recipe = { matter: 1, ordinary: 1, dark: 1, w: -1, wa: 0 };
/** What can be put on dials without leaving the range in which the formulas mean something. */
export const LIMITS: Record<keyof Recipe, [number, number]> = { matter: [0.05, 20], ordinary: [0.05, 6], dark: [-3, 10], w: [-3, 0], wa: [-3, 1], H0: [20, 200] };

/** From the shares astronomers print: Omega of matter and dark energy, and the rate. */
export const fromShares = (H0: number, matter: number, dark = 1 - matter, w = -1, wa = 0): Recipe => {
  const h2 = (H0 / 100) ** 2;
  return { ...OUR_RECIPE, matter: (matter * h2) / OURS.m, dark: abs(matter + dark - 1) < 1e-9 ? (h2 * dark - OMEGA_G - (OMEGA_NU * 2) / 3) / DARK : (dark * h2) / DARK, w, wa, H0 };
};
export const RECIPES: { id: string; name: string; line: string; recipe: Partial<Recipe> }[] = [
  { id: 'ours', name: 'Our universe', line: 'The numbers measured from the first light.', recipe: {} },
  { id: 'desi', name: 'Ours, if dark energy is fading', line: 'Newer maps of galaxies hint at this. The case is not closed.', recipe: fromShares(67.51, 0.3114, 1 - 0.3114, -0.838, -0.62) },
  { id: 'nodark', name: 'No dark energy', line: 'Only matter, just enough to keep space flat. It grows for ever, but ever slower.', recipe: { dark: 0 } },
  { id: 'heavy', name: 'Too much matter', line: 'Six times our matter and no dark energy. It falls back together.', recipe: { matter: 6, dark: 0, H0: OURS.H0 } },
  { id: 'rip', name: 'Growing dark energy', line: 'Dark energy gets denser as space grows, and tears everything apart.', recipe: { w: -1.5 } },
  { id: 'light', name: 'No dark matter', line: 'Only ordinary matter. Light holds it back for too long, and no galaxies form.', recipe: { matter: 0.161 } },
  { id: 'pull', name: 'Dark energy that pulls', line: 'The same amount as ours, but it pulls. Growth stops and turns round.', recipe: { dark: -1, H0: OURS.H0 } },
];

// ------------------------------------------------------------------ what comes back
export interface Shares { light: number; neutrinos: number; hot: number; ordinary: number; darkMatter: number; darkEnergy: number }
export interface Moment {
  t: number; // years since the beginning
  left: number; // years until the end, exact to the last second; Infinity in a universe that never ends
  lnA: number; a: number; // size of space compared with today
  z: number; // stretch of light sent then and caught today: wavelengths times 1 + z
  growing: boolean; // false once space falls back together
  T: number; // K, of the light
  Tnu: number; // K, of the neutrinos (as if they had no mass)
  H: number; // growth per year (negative when shrinking)
  kms: number; // the same in km/s per megaparsec
  density: number; // kg/m3, everything
  shares: Shares; // of that density; adds up to 1. Dark energy that pulls is less than nothing: it is left out of the density, and its share is below 0
  curved: number; // share of the growth that comes from the bending of space: above 0 open, below 0 closed
  horizon: number; // light years at that moment: how far light can have come since the beginning
}
/** A time: years since the beginning, or a Moment. In the last hours before an end only a Moment is exact: a number of years has no digits left for them. */
export type When = number | Moment;
export interface End {
  kind: 'forever' | 'crunch' | 'rip';
  years: number; // Infinity, or when it ends
  turn?: number; // crunch: when space is largest
  text: string;
}
export interface Seen {
  t: number; // when the light left, years after the beginning
  z: number;
  lookback: number; // years the light has been on its way
  now: number; // light years: how far the thing is today
  then: number; // light years: how far it was when the light left
  speed: number; // how fast that distance grows today, in units of the speed of light
}
export interface Nuclei {
  helium: number; // share of the mass
  deuterium: number; helium3: number; lithium: number; // atoms per atom of hydrogen
  eta: number; // protons and neutrons per billion grains of light
  /** Share of the mass in each at a time: free neutrons, hydrogen, deuterium, helium. */
  at(t: When): { neutrons: number; hydrogen: number; deuterium: number; helium: number };
  half: number; // years: half of the helium is made
}
export interface FirstLight { t: number; z: number; T: number; sound: number /* light years then */; angle: number /* radians, size of the spots */; distance: number /* light years now */ }
/** `at` is the place on the timeline, 0 to 1; `left` the years before the end. */
export interface CosmosEvent { id: string; t: number; left: number; at: number; text: string; sure: Sure; how: string }
export interface CosmosStage { id: string; from: number; to: number; left: number; at: number; name: string; is: string; looks: string; sure: Sure; how: string }
export interface CosmosFact extends Fact { sure: Sure }
export interface Glow {
  color: [number, number, number]; // linear sRGB, brightest channel 1
  nits: number; // brightness to the day eye, cd/m2
  night: number; // to the night eye, scotopic cd/m2
  suns: number; // brightness compared with the face of the Sun
  eye: 'blinding' | 'bright' | 'dim' | 'grey' | 'dark'; // grey: too weak for colour. dark: nothing to see
}
export interface Lumps { biggest: number /* share of matter in lumps like the Milky Way's, at best */; when: number /* years: 1% of matter is in them */; firstStars: [number, number]; verdict: 'many' | 'few' | 'none'; text: string }
export interface Cosmos {
  recipe: Recipe;
  /** Set when a wish was impossible and what was done instead, in one sentence. */
  changed: string | null;
  /** Where a formula is used outside the range it was made for. */
  doubts: string[];
  ours: boolean;
  shares: Shares; // today
  curved: number;
  today: number; // years
  end: End;
  at(t: When): Moment;
  /** The moment space had this size. `after`: on the way back, in a universe that falls together. */
  atSize(lnA: number, after?: boolean): Moment;
  atTemperature(T: number, after?: boolean): Moment;
  /** So many years before the end of a universe that ends. Exact even for the last second. */
  beforeEnd(years: number): Moment;
  seen(what: { z?: number; t?: number; lookback?: number; now?: number }, from?: number): Seen;
  /** Light years at time t. seen: the farthest things whose light can have arrived. glow: the wall of first light. reach: beyond this, what is sent today never meets. */
  edge(t?: When): { seen: number; glow: number; reach: number };
  /** A cube of space that holds this mass of matter, dark and ordinary. */
  box(t: When, suns: number): { side: number; today: number; atoms: number };
  /** Growth of small lumps: 1 would be the size of space today if nothing but matter counted. */
  growth(t: When): number;
  /** Spread of density in balls that hold this mass (Suns), if all lumps had stayed small. */
  spread(suns: number, t?: When): number;
  /** Share of all matter that sits in lumps at least this heavy. */
  inLumps(suns: number, t: When): number;
  lumps: Lumps;
  nuclei: Nuclei;
  firstLight: FirstLight;
  /** Share of hydrogen atoms that are split, 0 to 1. */
  split(t: When): number;
  /** Light years a ray of light goes before it bumps into an electron. */
  clear(t: When): number;
  events(): CosmosEvent[];
  stages(): CosmosStage[];
  facts(t: When): CosmosFact[];
  /** The time in words: '372,000 years', and close to an end '3 minutes before the end'. */
  clock(t: When): string;
  /** A timeline that gives every age its room, 0 to 1 and back. First 4%: what nobody has tested, up to a trillionth of a second. Then even in the
   *  logarithm of time, up to first light at 19% and more slowly up to 100 million years at 31%; then even in years; then again in the logarithm, of the far future or of the time left before the end. */
  timeline: { at(u: number): Moment; of(t: number | { t: number; left: number }): number };
  /** For makeWeb, the sentences and the tests. */
  inner: {
    power(k: number): number; // Mpc^3 at k per Mpc, for growth 1
    push(t: When): number; // a^2 dD/dt, per year
    when(D: number): number; // years: growth D is reached
    most(): number; // largest growth before space turns round, or ever
    drag(): { z: number; r: number }; // when atoms no longer feel the light; how far sound had come, light years today
    half(): number; // years: half of the hydrogen is atoms
    sigma(mpc: number): number; // spread in balls of this radius, for growth 1
    starlight(): number; // lnA at which starlight has split half of all atoms again; Infinity if never
    reachLost(ly: number): number; // years: from then on nothing sent from this far (light years today) ever arrives here
    faster(): number; // years: growth begins to speed up; Infinity if never
    slower(): number; // years: it slows down again, when dark energy fades; Infinity if never
    pushBy(omega: number): number; // lnA at which dark energy beats an orbit of this many radians a year
  };
}

const GL = [[0.1127016653792583, 5 / 18], [0.5, 4 / 9], [0.8872983346207417, 5 / 18]];
const hermite = (y0: number, y1: number, s0: number, s1: number, k: number): number => {
  const d = y1 - y0;
  return y0 + k * (s0 + k * (3 * d - 2 * s0 - s1 + k * (s0 + s1 - 2 * d)));
};

/** One universe. Costs 20 to 60 ms; everything after that is quick. */
export function makeCosmos(wish: Partial<Recipe> = {}): Cosmos {
  const recipe: Recipe = { ...OUR_RECIPE, ...wish };
  let changed: string | null = null;
  const doubts: string[] = [];
  for (const k of ['matter', 'ordinary', 'dark', 'w', 'wa', 'H0'] as const) {
    const v = recipe[k], [lo, hi] = LIMITS[k];
    if (v === undefined) continue;
    if (!Number.isFinite(v)) { if (k === 'H0') delete recipe.H0; else recipe[k] = OUR_RECIPE[k]; } else recipe[k] = clamp(v, lo, hi);
  }
  if (recipe.w + recipe.wa > 0) { recipe.wa = -recipe.w; changed = 'Dark energy that strong in the beginning would have spoiled the first atoms, so its change is held back.'; }
  const wb = OURS.b * recipe.ordinary;
  let wcb = OURS.m * recipe.matter - OMEGA_NUM;
  if (wcb < wb) { wcb = wb; recipe.matter = (wb + OMEGA_NUM) / OURS.m; if (wish.matter !== undefined && wish.matter < recipe.matter * 0.99) changed = 'There cannot be less matter than ordinary matter alone, so there is no dark matter here.'; }
  const wc = wcb - wb, wr = OMEGA_G + OMEGA_NU, today0 = OMEGA_G + OMEGA_NU * nuMass(1) + wcb;
  const { w, wa } = recipe;
  const darkAt = (N: number): number => exp(-3 * (1 + w + wa) * N + 3 * wa * (exp(min(N, 600)) - 1)); // times today
  let wd = 0, h2 = 0, wk = 0, turnN = Infinity;
  heat();
  const radiation = (N: number): number => (N < N_COOL ? wr * look(heat().r, N, 1) : OMEGA_G + OMEGA_NU * nuMass(exp(N))) * exp(-4 * N);
  /** (growth rate / 100 km/s per Mpc)^2 when space was e^N of today. */
  const rate2 = (N: number): number => radiation(N) + wcb * exp(-3 * N) + wk * exp(-2 * N) + (wd ? wd * darkAt(N) : 0);
  const set = (dark: number): 'ok' | 'nostart' | 'flat' => {
    recipe.dark = dark; wd = DARK * dark; turnN = Infinity;
    const sum = today0 + wd;
    if (recipe.H0 === undefined && sum < 1e-4) return 'flat';
    h2 = recipe.H0 === undefined ? sum : (recipe.H0 / 100) ** 2;
    wk = h2 - sum; if (abs(wk) < 1e-9 * h2) wk = 0;
    for (let N = 0; N > -12; N -= 0.01) if (rate2(N) <= 0) return 'nostart';
    const top = wa > 0 ? min(40, log(33 / wa)) : 40;
    for (let N = 0.01; N < top; N += 0.01) if (rate2(N) <= 0) {
      let a = N - 0.01, b = N;
      for (let i = 0; i < 60; i++) { const m = (a + b) / 2; if (rate2(m) > 0) a = m; else b = m; }
      turnN = a; break;
    }
    return 'ok';
  };
  const first = set(recipe.dark);
  if (first === 'flat') { recipe.H0 = OURS.H0; set(recipe.dark); changed = 'Dark energy that pulls this hard bends space, so the expansion rate is kept at ours.'; }
  if (first === 'nostart' || (first === 'flat' && set(recipe.dark) === 'nostart')) {
    let lo = 0, hi = recipe.dark;
    for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2; if (set(m) === 'ok') lo = m; else hi = m; }
    set(lo * 0.999);
    changed = lo > 0 ? 'With more dark energy than this there would have been no hot beginning, and we do see its glow. The dial stops here.' : 'With dark energy that pulls harder than this, space could never have grown to this size. The dial stops here.';
  }
  const ours = ([['matter', 1], ['ordinary', 1], ['dark', 1], ['w', -1], ['wa', 0]] as const).every(([k, v]) => abs(recipe[k] - v) < 1e-6) && wk === 0;
  if (wcb > 0.25 || wcb < 0.025) doubts.push('The growth of lumps uses a fit made for 0.17 to 1.75 times our matter.');
  if (wb > wcb / 2) doubts.push('The growth of lumps uses a fit made for less than half ordinary matter.');
  if (wb > 0.055 || wb < 0.004) doubts.push('The first cores are computed far from the amounts at which this has been compared with other programs.');
  if (wa !== 0) doubts.push('The far future follows a simple law for dark energy that nobody has tested there.');

  // ---- time against size. In a universe that turns round, steps are even in sqrt(turnN - N), so that the turn itself is smooth.
  const turns = turnN < Infinity, N0 = N_HOT;
  const topN = turns ? turnN : wa > 0 ? min(40, log(33 / wa)) : 40;
  const n = turns ? 5000 : Math.ceil((topN - N0) / 0.02), S = sqrt(topN - N0);
  const Nu = (u: number): number => (turns ? turnN - (S * (1 - u / n)) ** 2 : N0 + ((topN - N0) * u) / n);
  const dNu = (u: number): number => (turns ? (2 * S * S * (1 - u / n)) / n : (topN - N0) / n);
  const slope2 = turns ? abs(rate2(turnN + 1e-5) - rate2(turnN - 1e-5)) / 2e-5 : 0;
  /** Years per step of u. */
  const dt = (u: number): number => {
    const N = Nu(u);
    if (turns && u > n - 0.5) return (2 * S) / n / (H100 * sqrt(slope2)); // the last half step before the turn
    return dNu(u) / (H100 * sqrt(max(1e-300, rate2(N))));
  };
  const ts = new Float64Array(n + 1), es = new Float64Array(n + 1), hs = new Float64Array(n + 1);
  { const h = H100 * sqrt(rate2(N0)); ts[0] = 1 / (2 * h); es[0] = 1 / (exp(N0) * h); }
  for (let i = 0; i < n; i++) {
    let a = 0, b = 0;
    for (const [x, g] of GL) { const q = g * dt(i + x); a += q; b += q * exp(-Nu(i + x)); }
    ts[i + 1] = ts[i] + a; es[i + 1] = es[i] + b;
  }
  for (let i = 0; i <= n; i++) hs[i] = dt(i);
  // beyond the table one part rules: growth rate ~ e^(-p N)
  const Hn = H100 * sqrt(max(0, rate2(topN))), p = turns ? 0 : (() => { const q = -0.5 * (log(rate2(topN)) - log(rate2(topN - 1e-3))) / 1e-3; return abs(q) < 1e-7 ? 0 : abs(q - 1) < 1e-6 ? 1 : q; })();
  const rips = !turns && p < 0;
  const left = new Float64Array(rips ? n + 1 : 0), far = new Float64Array(!turns && p < 1 ? n + 1 : 0); // years, and light years today, still to come
  if (rips) left[n] = 1 / (-p * Hn);
  if (far.length) far[n] = exp(-topN) / (Hn * (1 - p));
  for (let i = n - 1; i >= 0 && (rips || far.length); i--) {
    let a = 0, b = 0;
    for (const [x, g] of GL) { const q = g * dt(i + x); a += q; b += q * exp(-Nu(i + x)); }
    if (rips) left[i] = left[i + 1] + a;
    if (far.length) far[i] = far[i + 1] + b;
  }
  const tEnd = turns ? 2 * ts[n] : rips ? ts[0] + left[0] : Infinity;

  const cell = (arr: Float64Array, v: number, down = false): number => {
    let lo = 0, hi = n;
    while (hi - lo > 1) { const m = (lo + hi) >> 1; if (down ? arr[m] >= v : arr[m] <= v) lo = m; else hi = m; }
    return lo;
  };
  /** Reads ln(arr) between the steps, with its true slope; `s` is how the slope of arr follows from hs. */
  const read = (arr: Float64Array, u: number, s: (i: number) => number): number => {
    const i = min(n - 1, max(0, floor(u))), k = u - i;
    return exp(hermite(log(arr[i]), log(arr[i + 1]), s(i) / arr[i], s(i + 1) / arr[i + 1], k));
  };
  const back = (arr: Float64Array, v: number, s: (i: number) => number, down = false): number => { // the u at which arr has the value v
    const i = cell(arr, v, down), y0 = log(arr[i]), y1 = log(arr[i + 1]), s0 = s(i) / arr[i], s1 = s(i + 1) / arr[i + 1], y = log(v);
    let a = 0, b = 1, k = clamp((y - y0) / (y1 - y0), 0, 1);
    for (let j = 0; j < 30; j++) {
      const f = hermite(y0, y1, s0, s1, k) - y, d = y1 - y0;
      if ((f > 0) === y1 > y0) b = k; else a = k;
      const g = s0 + k * (2 * (3 * d - 2 * s0 - s1) + 3 * k * (s0 + s1 - 2 * d));
      let q = k - f / g;
      if (!(q > a && q < b)) q = (a + b) / 2;
      if (abs(q - k) < 1e-14) { k = q; break; }
      k = q;
    }
    return i + k;
  };
  const sT = (i: number): number => hs[i], sE = (i: number): number => hs[i] * exp(-Nu(i)), sL = (i: number): number => -hs[i], sF = (i: number): number => -hs[i] * exp(-Nu(i));

  /** A place in the history: lnA, time, and which way space goes. */
  interface Spot { N: number; t: number; back: boolean; left: number }
  const uOf = (N: number): number => clamp(turns ? n * (1 - sqrt(max(0, turnN - N)) / S) : ((N - N0) * n) / (topN - N0), 0, n);
  const timeOf = (N: number): number => {
    if (N <= N0) return ts[0] * exp(2 * (N - N0));
    if (N >= topN) return turns ? ts[n] : rips ? tEnd - left[n] * exp(p * (N - topN)) : ts[n] + (p ? expm1(p * (N - topN)) / (p * Hn) : (N - topN) / Hn);
    return read(ts, uOf(N), sT);
  };
  const sizeOf = (t: number): number => {
    if (t <= ts[0]) return N0 + 0.5 * log(max(t, 1e-300) / ts[0]);
    if (t >= ts[n]) return turns ? turnN : topN + (p ? log1p(max(-1 + 1e-16, p * Hn * (t - ts[n]))) / p : Hn * (t - ts[n]));
    return Nu(back(ts, t, sT));
  };
  const spot = (w: When): Spot => {
    if (typeof w !== 'number') return { N: w.lnA, t: w.t, back: !w.growing, left: w.left };
    const t = w > 0 ? min(w, tEnd) : 1e-300, y = max(tEnd - t, 1 / YEAR_S);
    if (turns && t > ts[n]) return { N: sizeOf(y), t, back: true, left: y };
    if (rips && t > tEnd / 2) return { N: sizeLeft(y), t, back: false, left: y };
    return { N: sizeOf(t), t, back: false, left: y };
  };
  function sizeLeft(y: number): number { // years before a big rip
    if (y <= left[n]) return topN + log(max(y, 1e-300) / left[n]) / p;
    return y >= left[0] ? N0 : Nu(back(left, y, sL, true));
  }
  const leftOf = (N: number): number => (N >= topN ? left[n] * exp(p * (N - topN)) : read(left, uOf(N), sL));
  const today = timeOf(0);

  /** Light years today that light can cross from the beginning until space has size N. */
  const path = (N: number, after: boolean): number => {
    const e = N <= N0 ? es[0] * exp(N - N0) : N >= topN && !turns ? (p < 1 && far.length ? es[n] + far[n] - far[n] * exp((p - 1) * (N - topN)) : es[n] + (exp(-topN) / Hn) * (p === 1 ? N - topN : expm1((p - 1) * (N - topN)) / (p - 1))) : read(es, uOf(N), sE);
    return after ? 2 * es[n] - e : e;
  };
  const moment = (s: Spot): Moment => {
    const N = s.N, r2 = N > topN && !turns ? (Hn / H100) ** 2 * exp(-2 * p * (N - topN)) : max(0, rate2(N)), a = exp(N), T = tempAt(N);
    // everything times a^3, so that nothing gets too large or too small for a number
    const light = OMEGA_G * exp(4 * look(heat().x, N, 0) - N), rad = radiation(N) * exp(3 * min(N, 200));
    // neutrinos: heated with everything else until about 1.5 MeV, then by themselves
    const nu = N < N_COOL ? (T > 1.5 * MEV_K ? (21 / 8) * light : min(rad - light, OMEGA_NU * exp(-N))) : rad - light;
    const d = wd ? wd * darkAt(N) * exp(3 * N) : 0, only = !(abs(d) < 1e280), sum = rad + wcb + max(0, d);
    const H = (s.back ? -1 : 1) * H100 * sqrt(r2);
    const shares = only ? { light: 0, neutrinos: 0, hot: 0, ordinary: 0, darkMatter: 0, darkEnergy: 1 }
      : { light: light / sum, neutrinos: nu / sum, hot: max(0, rad - light - nu) / sum, ordinary: wb / sum, darkMatter: wc / sum, darkEnergy: d / sum };
    const floorT = p === 0 && !turns ? (HBAR * (Hn / YEAR_S)) / (2 * PI * KB) : 0; // a space that dark energy drives never gets colder than this
    return {
      t: s.t, left: s.left, lnA: N, a, z: expm1(-N), growing: !s.back, T: max(T, floorT), Tnu: N < N_COOL && T > 1.5 * MEV_K ? T : T_NU0 * exp(-N), H, kms: (H / H100) * 100,
      density: (only ? r2 : sum * exp(-3 * N)) * CRIT, shares, curved: r2 > 0 ? (wk * exp(-2 * N)) / r2 : 0, horizon: a * path(N, s.back),
    };
  };
  const at = (t: When): Moment => (typeof t === 'number' ? moment(spot(t)) : t);
  const clip = (N: number): number => (turns ? min(N, turnN) : N);
  const atSize = (lnA: number, after = false): Moment => {
    const N = clip(lnA), q = timeOf(N);
    if (turns) return moment(after ? { N, t: tEnd - q, back: true, left: q } : { N, t: q, back: false, left: tEnd - q });
    const y = rips ? leftOf(N) : Infinity;
    return moment({ N, t: y < tEnd / 2 ? tEnd - y : q, back: false, left: y });
  };
  const atTemperature = (T: number, after = false): Moment => atSize(lnAAt(T), after);
  const beforeEnd = (y: number): Moment => {
    y = clamp(y, 1e-300, 1e300);
    if (tEnd === Infinity) return at(1e300);
    if (turns) return y < ts[n] ? moment({ N: sizeOf(y), t: tEnd - y, back: true, left: y }) : at(tEnd - y);
    return y < tEnd / 2 ? moment({ N: sizeLeft(y), t: tEnd - y, back: false, left: y }) : at(tEnd - y);
  };

  // ---- distances
  const wayAt = (t: When): { s: Spot; e: number } => { const s = spot(t); return { s, e: path(s.N, s.back) }; };
  const seen: Cosmos['seen'] = (what, from = today) => {
    const o = wayAt(from), aNow = exp(o.s.N);
    let t = 0;
    if (what.t !== undefined) t = what.t;
    else if (what.lookback !== undefined) t = from - what.lookback;
    else if (what.z !== undefined) t = timeOf(clip(o.s.N - log1p(max(0, what.z))));
    else { // by distance now: find when the light left
      const e = max(0, o.e - (what.now ?? 0) / aNow);
      if (e <= es[0]) t = ts[0] * (e / es[0]) ** 2;
      else if (turns && e > es[n]) t = tEnd - timeOf(Nu(back(es, 2 * es[n] - e, sE)));
      else t = e < es[n] ? timeOf(Nu(back(es, e, sE))) : from;
    }
    t = clamp(t, 0, from);
    const q = wayAt(t), d = max(0, o.e - q.e), H = moment(o.s).H;
    return { t, z: exp(o.s.N - q.s.N) - 1, lookback: from - t, now: d * aNow, then: d * exp(q.s.N), speed: d * aNow * H };
  };
  const farAhead = (N: number): number => (!far.length ? Infinity : N >= topN ? far[n] * exp((p - 1) * (N - topN)) : N <= N0 ? far[0] + es[0] : read(far, uOf(N), sF));
  const edge: Cosmos['edge'] = (t = today) => {
    const o = wayAt(t), a = exp(o.s.N), L = firstLight();
    return { seen: a * o.e, glow: o.s.t > L.t ? a * max(0, o.e - path(log(1 / (1 + L.z)), false)) : 0, reach: turns ? a * (2 * es[n] - o.e) : a > 1e300 ? (p < 1 ? 1 / (Hn * (1 - p)) : Infinity) : a * farAhead(o.s.N) };
  };
  const box: Cosmos['box'] = (t, suns) => {
    const kg = suns * SUN_KG, side0 = cbrt(kg / ((wcb + OMEGA_NUM) * CRIT)) / LY;
    return { side: side0 * exp(spot(t).N), today: side0, atoms: (kg * (wb / (wcb + OMEGA_NUM)) * 0.76) / M_P + (kg * (wb / (wcb + OMEGA_NUM)) * 0.24) / (4 * M_P) };
  };

  // ---- growth of small lumps: D'' + 2 H D' = 4 pi G rho D, for cold matter among smooth light, neutrinos and dark energy
  let grown: { D: Float64Array; V: Float64Array; D2: Float64Array; V2: Float64Array; from: number } | null = null;
  const grow = (): NonNullable<typeof grown> => {
    if (grown) return grown;
    const D = new Float64Array(n + 1), V = new Float64Array(n + 1), D2 = new Float64Array(turns ? n + 1 : 0), V2 = new Float64Array(turns ? n + 1 : 0);
    const eq = wr / wcb, from = max(1, floor(uOf(log(eq) - 9)));
    const k = 1.5 * H100 * H100 * wcb;
    for (let i = 0; i <= from; i++) { const a = exp(Nu(i)); D[i] = a + (2 / 3) * eq; V[i] = a * H100 * sqrt(rate2(Nu(i))); }
    const f = (u: number, d: number, v: number, sg: number): [number, number] => { const q = dt(u), N = Nu(u), H = sg * H100 * sqrt(max(0, rate2(N))); return [q * v, q * (k * exp(-3 * N) * d - 2 * H * v)]; };
    const go = (i: number, j: number, d: number, v: number, sg: number): [number, number] => {
      const m = (i + j) / 2, h = 1, [a1, b1] = f(i, d, v, sg), [a2, b2] = f(m, d + (h / 2) * a1, v + (h / 2) * b1, sg), [a3, b3] = f(m, d + (h / 2) * a2, v + (h / 2) * b2, sg), [a4, b4] = f(j, d + a3, v + b3, sg);
      return [d + (a1 + 2 * a2 + 2 * a3 + a4) / 6, v + (b1 + 2 * b2 + 2 * b3 + b4) / 6];
    };
    for (let i = from; i < n; i++) [D[i + 1], V[i + 1]] = go(i, i + 1, D[i], V[i], 1);
    if (turns) {
      D2[n] = D[n]; V2[n] = V[n];
      for (let i = n; i > 0; i--) { if (D2[i] > 1e6 || Nu(i) < -9) { D2[i - 1] = D2[i]; V2[i - 1] = V2[i]; } else [D2[i - 1], V2[i - 1]] = go(i, i - 1, D2[i], V2[i], -1); }
    }
    return (grown = { D, V, D2, V2, from });
  };
  const growth = (t: When): number => {
    const s = spot(t), g = grow(), D = s.back ? g.D2 : g.D, V = s.back ? g.V2 : g.V, u = uOf(s.N), i = min(n - 1, floor(u));
    return hermite(D[i], D[i + 1], V[i] * hs[i] * (s.back ? -1 : 1), V[i + 1] * hs[i + 1] * (s.back ? -1 : 1), u - i);
  };
  /** Years: from lnA on, the first time that growth speeds up (or slows down). */
  const turnOf = (from: number, up: boolean): number => {
    const f = (N: number): number => (log(rate2(N + 1e-4) / rate2(N - 1e-4)) / 2e-4 + 2) * (up ? 1 : -1);
    for (let N = from; N < min(topN, 39) - 0.02; N += 0.01) if (f(N) > 0) { let a = N - 0.01, b = N; for (let i = 0; i < 20; i++) { const m = (a + b) / 2; if (f(m) > 0) b = m; else a = m; } return timeOf(b); }
    return Infinity;
  };
  const inner: Cosmos['inner'] = {
    power: (k) => power(k),
    push: (t) => { const s = spot(t), g = grow(), V = s.back ? g.V2 : g.V, u = uOf(s.N), i = min(n - 1, floor(u)); return exp(2 * s.N) * (V[i] + (V[i + 1] - V[i]) * (u - i)); },
    when: (d) => {
      const g = grow(), x = (a: Float64Array, i: number): number => ts[i] + ((ts[i + 1] - ts[i]) * (d - a[i])) / (a[i + 1] - a[i]);
      if (d < g.D[n]) return x(g.D, min(n - 1, cell(g.D, d)));
      return turns ? tEnd - x(g.D2, cell(g.D2, d, true)) : ts[n];
    },
    most: () => grow().D[n],
    drag: () => recombine().drag, half: () => timeOf(recombine().half), sigma: (R) => sigmaR(R), starlight: () => starlightAt(),
    reachLost: (ly) => { if (!far.length || ly > far[0]) return Infinity; return ly <= far[n] ? timeOf(topN + log(ly / far[n]) / (p - 1)) : timeOf(Nu(back(far, ly, sF, true))); },
    faster: () => turnOf(-12, true), slower: () => { const t = turnOf(-12, true); return t < Infinity ? turnOf(sizeOf(t) + 0.01, false) : t; },
    pushBy: (omega) => {
      const f = (N: number): number => log(max(1e-300, -0.5 * wd * darkAt(N) * (3 * (w + wa * (1 - exp(N))) + 1)) * H100 * H100) - 2 * log(omega); // above 0: it wins
      if (f(topN) < 0) return rips ? topN + f(topN) / (2 * p) : Infinity;
      let a = 0, b = topN; if (f(a) > 0) return 0;
      for (let i = 0; i < 60; i++) { const m = (a + b) / 2; if (f(m) > 0) b = m; else a = m; }
      return b;
    },
  };

  // ---- spectrum of the lumps: Eisenstein & Hu 1998, with the strength measured by Planck
  const fc = wc / wcb, fb = wb / wcb, th = T0 / 2.7, zeq = (2.5e4 * wcb) / th ** 4, keq = (0.0746 * wcb) / (th * th);
  const zd = (() => { const b1 = 0.313 * pow(wcb, -0.419) * (1 + 0.607 * pow(wcb, 0.674)), b2 = 0.238 * pow(wcb, 0.223); return ((1291 * pow(wcb, 0.251)) / (1 + 0.659 * pow(wcb, 0.828))) * (1 + b1 * pow(wb, b2)); })();
  const Rof = (z: number): number => (31.5 * wb * 1000) / th ** 4 / z, Rd = Rof(zd), Req = Rof(zeq);
  const sound = (2 / (3 * keq)) * sqrt(6 / Req) * log((sqrt(1 + Rd) + sqrt(Rd + Req)) / (1 + sqrt(Req)));
  const silk = 1.6 * pow(wb, 0.52) * pow(wcb, 0.73) * (1 + pow(10.4 * wcb, -0.95));
  const ac = pow(pow(46.9 * wcb, 0.67) * (1 + pow(32.1 * wcb, -0.532)), -fb) * pow(pow(12 * wcb, 0.424) * (1 + pow(45 * wcb, -0.582)), -(fb ** 3));
  const bc = 1 / (1 + (0.944 / (1 + pow(458 * wcb, -0.708))) * (pow(max(fc, 1e-9), pow(0.395 * wcb, -0.0266)) - 1));
  const ab = (() => { const y = (1 + zeq) / (1 + zd), q = sqrt(1 + y); return 2.07 * keq * sound * pow(1 + Rd, -0.75) * y * (-6 * q + (2 + 3 * y) * log((q + 1) / (q - 1))); })();
  const bb = 0.5 + fb + (3 - 2 * fb) * sqrt((17.2 * wcb) ** 2 + 1), bnode = 8.41 * pow(wcb, 0.435);
  const T_ = (q: number, a: number, b: number): number => { const l = log(Math.E + 1.8 * b * q); return l / (l + (14.2 / a + 386 / (1 + 69.9 * pow(q, 1.08))) * q * q); };
  const transfer = (k: number): number => { // k per Mpc
    const q = k / (13.41 * keq), ks = k * sound, f = 1 / (1 + (ks / 5.4) ** 4), st = ks / cbrt(1 + (bnode / ks) ** 3);
    const c = f * T_(q, 1, bc) + (1 - f) * T_(q, ac, bc);
    const b = (T_(q, 1, 1) / (1 + (ks / 5.2) ** 2) + (ab / (1 + (bb / ks) ** 3)) * exp(-pow(k / silk, 1.4))) * (st < 1e-4 ? 1 : sin(st) / st);
    return fb * b + fc * c;
  };
  /** Power of the lumps, Mpc^3, for growth D = 1. */
  function power(k: number): number {
    const kh = (k * C) / 1e5; // k c / (100 km/s per Mpc)
    return ((2 * PI * PI) / k ** 3) * (4 / 25) * OURS.As * pow(k / 0.05, OURS.ns - 1) * (kh * kh / wcb) ** 2 * transfer(k) ** 2;
  }
  const sigmaR = (R: number): number => { // Mpc, for growth 1
    let s = 0; const h = 0.05;
    for (let x = log(1e-4); x < log(30 / R); x += h) { const k = exp(x), y = k * R, W = y < 0.01 ? 1 - (y * y) / 10 : (3 * (sin(y) - y * cos(y))) / y ** 3; s += ((k ** 3 * power(k)) / (2 * PI * PI)) * W * W * h; }
    return sqrt(s);
  };
  const LM0 = 2, LM1 = 17, LMN = 75; // log10 Suns
  let sig: Float64Array | null = null;
  const sigmaM = (suns: number): number => {
    if (!sig) { sig = new Float64Array(LMN + 1); for (let i = 0; i <= LMN; i++) sig[i] = log(sigmaR(cbrt((3 * 10 ** (LM0 + ((LM1 - LM0) * i) / LMN) * SUN_KG) / (4 * PI * wcb * CRIT)) / MPC)); }
    const x = clamp(((log10(suns) - LM0) / (LM1 - LM0)) * LMN, 0, LMN), i = min(LMN - 1, floor(x));
    return exp(sig[i] + (sig[i + 1] - sig[i]) * (x - i));
  };
  const spread: Cosmos['spread'] = (suns, t = today) => sigmaM(suns) * growth(t);
  const inLumps: Cosmos['inLumps'] = (suns, t) => collapsed(1.686 / spread(suns, t));

  // ---- atoms and first light
  let atoms: { N: Float64Array; x: Float64Array; light: FirstLight; drag: { z: number; r: number }; half: number } | null = null;
  const Yp = (): number => nuclei().helium;
  const starlightAt = (): number => { // lnA at which starlight has split half of all atoms again. Ours is measured; elsewhere the same share of matter in lumps is asked for.
    if (ours) return -log1p(MEASURED.zStarlight.value);
    if (relight === undefined) {
      const want = OUR_LUMPS();
      relight = Infinity;
      for (let N = -4.5; N < min(topN, 12); N += 0.02) if (inLumps(1e8, timeOf(N)) >= want) { relight = N; break; }
    }
    return relight;
  };
  let relight: number | undefined;
  const recombine = (): NonNullable<typeof atoms> => {
    if (atoms) return atoms;
    const Y = Yp(), nH0 = (wb * CRIT * (1 - Y)) / (M_P * 1.00054), fHe = Y / (3.97153 * (1 - Y)); // per m3 today
    const from = -log(1e4), to = min(0, topN), h = STEP_X, m = Math.ceil((to - from) / h), N = new Float64Array(m + 1), x = new Float64Array(m + 1);
    const lam = 121.5682e-9, nu2 = C / lam, E1 = 13.598434 * EV, E2 = HP * (E1 / HP - nu2), He1 = 24.587387 * EV, He2 = 54.417765 * EV;
    const free = (T: number, E: number): number => pow((2 * PI * M_E * KB * T) / (HP * HP), 1.5) * exp(-E / (KB * T));
    let xp = 1, Tm = tempAt(from), peebles = false, was = 0;
    for (let i = 0; i <= m; i++) {
      const M = min(0, from + i * h); N[i] = M;
      const a3 = exp(-3 * M), nH = nH0 * a3, T = tempAt(M), H = (H100 * sqrt(rate2(M))) / YEAR_S;
      // helium: in balance (Saha), first the second electron, then the first
      let xe = 1 + 2 * fHe, x1 = 0, x2 = 1;
      if (T > 3000) for (let j = 0; j < 60; j++) {
        const r2 = free(T, He2) / nH, r1 = (4 * free(T, He1)) / nH;
        const s2 = r2 / xe, s1 = r1 / xe, d = 1 + s1 + s1 * s2;
        x1 = s1 / d; x2 = (s1 * s2) / d;
        const rh = free(T, E1) / nH, h1 = peebles ? xp : rh / (rh + xe), next = h1 + fHe * (x1 + 2 * x2);
        if (abs(next - xe) < 1e-10) { xe = next; break; }
        xe = (xe + next) / 2;
      } else { x1 = 0; x2 = 0; xe = xp; }
      const he = fHe * (x1 + 2 * x2);
      if (!peebles) { const rh = free(T, E1) / nH; xp = rh / (rh + xe); if (xp < 0.985) peebles = true; Tm = T; }
      else {
        // the last excited step holds hydrogen back (Peebles), numbers of Seager, Sasselov & Scott 1999
        const cool = ((8 * SIGMA_T * 4 * 5.670374419e-8 * T ** 4) / (3 * H * M_E * C * C)) * (xe / (1 + fHe + xe)); // light keeps the gas warm
        Tm = (Tm + h * cool * T) / (1 + h * (cool + 2));
        const t4 = Tm / 1e4, al = (F_H * 1e-19 * 4.309 * pow(t4, -0.6166)) / (1 + 0.6703 * pow(t4, 0.53));
        const be = al * free(Tm, E2), K = (lam ** 3 / (8 * PI * H)) * slower(-M), ex = exp(-(HP * nu2) / (KB * Tm));
        const f = (q: number): number => { const n1 = nH * max(0, 1 - q), cp = (1 + K * 8.22458 * n1) / (1 + K * (8.22458 + be) * n1); return (-((q + he) * q * nH * al - be * (1 - q) * ex) * cp) / H; };
        let q = xp; const h1 = was ? h / 2 : h, x0 = xp + (was ? h1 * was : 0); // trapezium step; the first one implicit
        for (let j = 0; j < 8; j++) { const e = 1e-6 * max(q, 1e-6), g = q - x0 - h1 * f(q), dg = 1 - (h1 * (f(q + e) - f(q))) / e, d = g / dg; q = clamp(q - d, 1e-9, 1); if (abs(d) < 1e-12) break; }
        xp = q; xe = xp + he; was = f(q);
      }
      x[i] = xe;
    }
    // Back from today, without the starlight: where has a ray bumped into something once? (tau = 1)
    const tau = (drag: boolean): number => {
      let s = 0, prev = 0;
      for (let i = m; i >= 0; i--) {
        const M = N[i], nH = nH0 * exp(-3 * M), H = (H100 * sqrt(rate2(M))) / YEAR_S, R = (0.75 * wb * exp(-3 * M)) / (OMEGA_G * exp(-4 * M));
        const d = ((x[i] * nH * SIGMA_T * C) / H) / (drag ? R : 1);
        if (i < m) { const q = ((d + prev) / 2) * h; if (s + q > 1) return M + h * (1 - (1 - s) / q); s += q; }
        prev = d;
      }
      return N[0];
    };
    const heard = (N1: number): number => { // how far sound has come, light years today
      let s = 0; const q = 400, a1 = exp(N1);
      for (let i = 0; i < q; i++) { const a = (a1 * (i + 0.5)) / q, R = (0.75 * wb * a) / OMEGA_G; s += (a1 / q / (sqrt(3 * (1 + R)) * a * a * H100 * sqrt(rate2(log(a))))); }
      return s;
    };
    const N1 = tau(false), N2 = tau(true), t = timeOf(N1), r = heard(N1), d = path(0, false) - path(N1, false), k = sqrt(abs(wk)) * H100;
    const dist = wk > 0 ? sinh(k * d) / k : wk < 0 ? sin(k * d) / k : d;
    let hi = 0; while (hi < m && x[hi] > 0.5) hi++;
    return (atoms = { N, x, light: { t, z: expm1(-N1), T: tempAt(N1), sound: r * exp(N1), angle: r / abs(dist), distance: d }, drag: { z: expm1(-N2), r: heard(N2) }, half: N[hi] });
  };
  const firstLight = (): FirstLight => recombine().light;
  const split: Cosmos['split'] = (t) => {
    const s = spot(t), r = recombine(), N = s.N;
    if (N < r.N[0]) return 1;
    if (s.back) return tempAt(N) > 3500 ? 1 : 0.999; // starlight and then the heat keep atoms split on the way back
    const y = min((N - r.N[0]) / STEP_X, r.N.length - 1), i = min(r.N.length - 2, floor(y)), x = min(1, r.x[i] + (r.x[i + 1] - r.x[i]) * (y - i));
    const Nr = starlightAt(), z = expm1(-N), zr = expm1(-Nr); // shape as in Planck 2018: a smooth step, half a unit of z wide
    const q = (1 + z) ** 1.5, qr = (1 + zr) ** 1.5, dq = 1.5 * sqrt(1 + zr) * 0.5;
    return max(x, Number.isFinite(Nr) ? 0.5 * (1 + Math.tanh((qr - q) / dq)) : 0);
  };
  const clear: Cosmos['clear'] = (t) => {
    const s = spot(t), T = tempAt(s.N), nb = (wb * CRIT * exp(-3 * s.N)) / M_P, th_ = (KB * T) / (M_E * C * C);
    let ne = nb * (1 - Yp() / 2) * split(t);
    if (T > 1e8) { // pairs of electrons and positrons made by the heat
      let q = 0; const top = 1 / th_ + 30;
      for (let i = 0; i < 60; i++) { const y = (30 * (i + 0.5)) / 60, e = y + 1 / th_; q += (e * sqrt(max(0, e * e - 1 / (th_ * th_))) / (exp(min(700, e)) + 1)) * 0.5; if (e > top) break; }
      ne += (2 / (PI * PI)) * ((KB * T) / (HBAR * C)) ** 3 * q;
    }
    return 1 / (ne * SIGMA_T) / LY;
  };

  // ---- first cores
  let cores: Nuclei | null = null;
  const nuclei = (): Nuclei => {
    if (cores) return cores;
    const c = cook(wb, (N) => H100 * sqrt(rate2(N)));
    const nT = c.N.length;
    const at_ = (t: When): ReturnType<Nuclei['at']> => {
      const s = spot(t), N = s.N;
      if (s.back && tempAt(N) > 1e9) { const [xn] = weakBalance(tempAt(N)); return { neutrons: xn, hydrogen: 1 - xn, deuterium: 0, helium: 0 }; } // on the way back the heat takes cores apart again
      let i = 0;
      if (N <= c.N[0]) { const [xn] = weakBalance(tempAt(N)); return { neutrons: xn, hydrogen: 1 - xn, deuterium: 0, helium: 0 }; }
      if (N >= c.N[nT - 1]) i = nT - 2; else { let hi = nT - 1; while (hi - i > 1) { const m = (i + hi) >> 1; if (c.N[m] <= N) i = m; else hi = m; } }
      const k = clamp((N - c.N[i]) / (c.N[i + 1] - c.N[i]), 0, 1), v = (j: number, A: number): number => A * (c.Y[i][j] + (c.Y[i + 1][j] - c.Y[i][j]) * k);
      return { neutrons: v(0, 1), hydrogen: v(1, 1), deuterium: v(2, 2), helium: v(5, 4) };
    };
    const f = c.Y[nT - 1], H = f[1];
    let i = 0; while (4 * c.Y[i][5] < 2 * f[5]) i++;
    return (cores = { helium: 4 * f[5], deuterium: f[2] / H, helium3: (f[3] + f[4]) / H, lithium: (f[6] + f[7]) / H, eta: 1e9 * c.eta, at: at_, half: timeOf(c.N[i]) });
  };

  // ---- could galaxies form?
  let lumps_: Lumps | null = null;
  const lumps = (): Lumps => {
    if (lumps_) return lumps_;
    const g = grow(), most = turns ? 1e9 : g.D[n], dStar = 1.686 / sigmaM(1e6);
    const when = (d: number): number => { // years at which growth D is reached; Infinity if never
      if (d > g.D[n]) { if (!turns) return Infinity; let i = n; while (i > 1 && g.D2[i] < d) i--; return i > 1 && Nu(i) > -7 ? tEnd - ts[i] : Infinity; }
      let lo = 0, hi = n; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (g.D[m] <= d) lo = m; else hi = m; }
      return lo + 1 >= n && !turns ? ts[lo] : ts[lo] + ((ts[hi] - ts[lo]) * (d - g.D[lo])) / max(1e-300, g.D[hi] - g.D[lo]);
    };
    // A universe that falls back counts only until its sky is as hot as a planet's day, 300 K: after that nothing settles any more.
    const D = turns ? growth(atTemperature(300, true).t) : most, biggest = turns && exp(turnN) * 300 < T0 ? 0 : collapsed(1.686 / (sigmaM(1e12) * D));
    const one = (() => { let lo = 0.2, hi = 6; for (let i = 0; i < 50; i++) { const m = (lo + hi) / 2; if (collapsed(m) > 0.01) lo = m; else hi = m; } return lo; })();
    const w1 = when(1.686 / one / sigmaM(1e12)), usable = turns ? tEnd : Infinity;
    const verdict = biggest < 0.002 || w1 > usable && biggest < 0.01 ? 'none' : biggest < 0.1 ? 'few' : 'many';
    const text = verdict === 'many' ? 'Gravity has time enough to build galaxies like ours.' : verdict === 'few' ? 'Only a few places are dense enough to become galaxies like ours.' : 'Matter thins out, or everything ends, before galaxies like ours can form.';
    return (lumps_ = { biggest, when: w1, firstStars: [when(dStar / 4), when(dStar / 3)], verdict, text });
  };

  const endText = turns ? 'Space stops growing and falls back together. Everything gets hot again. What happens at the very end is not known.'
    : rips ? 'Dark energy gets stronger and stronger, until it tears apart galaxies, stars, planets and atoms.'
      : p < 0.999 ? 'Space grows for ever, and ever faster. It gets cold, dark and empty.' : 'Space grows for ever, but ever more slowly. It gets cold and dark.';
  const end: End = { kind: turns ? 'crunch' : rips ? 'rip' : 'forever', years: tEnd, text: endText, ...(turns ? { turn: ts[n] } : {}) };

  let evs: CosmosEvent[] | undefined, sts: CosmosStage[] | undefined, line: Cosmos['timeline'] | undefined;
  const u: Cosmos = {
    recipe, changed, doubts, ours, shares: atSize(0).shares, curved: wk / h2, today, end, at, atSize, atTemperature, beforeEnd, seen, edge, box, growth, spread, inLumps,
    get lumps() { return lumps(); }, get nuclei() { return nuclei(); }, get firstLight() { return firstLight(); },
    split, clear, inner, events: () => (evs ??= eventsOf(u)), stages: () => (sts ??= stagesOf(u)), facts: (t) => factsOf(u, t),
    clock: (w) => { const m = at(w); return w === Infinity ? 'for ever' : m.left < min(1e8, tEnd / 50) ? `${clock(m.left)} before the end` : clock(typeof w === 'number' ? w : m.t); },
    get timeline() { return (line ??= timelineOf({ at, beforeEnd, light: () => firstLight().t, today, tEnd })); },
  };
  return u;
}
const STEP_X = 0.004;
// Two small corrections make the simple atom agree with programs that follow hundreds of its levels: the numbers that CAMB uses (2026), fitted to CosmoRec
const F_H = 1.125;
const slower = (y: number): number => 1 - 0.1395272483 * exp(-(((y - 7.2813061282) / 0.163896641) ** 2)) + 0.0729891952 * exp(-(((y - 6.7667038679) / 0.2785834127) ** 2));

/** Share of matter in lumps rarer than nu sigma: Sheth & Tormen 1999, a = 0.707, p = 0.3, integrated over all heavier lumps. */
export function collapsed(nu: number): number {
  let s = 0; const h = 0.04; // steps in r with y = nu + r^3, because the curve is endlessly steep at 0
  for (let r = h / 2; r < 2; r += h) { const v = 0.707 * (nu + r ** 3) ** 2; s += (1 + pow(v, -0.3)) * exp(-v / 2) * 3 * r * r * h; }
  return min(1, 0.3222 * sqrt((2 * 0.707) / PI) * s);
}
let ourLumps: number | undefined;
const OUR_LUMPS = (): number => { if (ourLumps === undefined) { const o = makeCosmos(); ourLumps = o.inLumps(1e8, o.atSize(-log1p(MEASURED.zStarlight.value)).t); } return ourLumps; };

// ------------------------------------------------------------------ the first cores
// 0 n, 1 p, 2 D, 3 T, 4 He3, 5 He4, 6 Li7, 7 Be7. Masses of the bare cores in u (CODATA 2022; lithium and beryllium AME2020).
const ME_U = 5.485799090441e-4;
const MASS = [1.00866491606, 1.0072764665789, 2.013553212544, 3.01550071597, 3.014932246932, 4.001506179129, 7.01600343426 - 3 * ME_U, 7.016928714 - 4 * ME_U];
const SPIN = [2, 2, 3, 2, 2, 1, 4, 4];
const TAU_N = 878.3; // s, neutron lifetime, 0.4 (Particle Data Group, as used in arXiv 2601.22239)
/** exp(b / T9^(1/3)) T9^(-2/3) times a series in T9^(1/3). */
const third = (c: number[], b: number) => (T9: number): number => { const x = cbrt(T9); return (exp(b / x) / (x * x)) * poly(c, x); };
// Rates in cm3/mol/s, from Serpico et al. 2004, appendix C, except the three that burn deuterium (below).
const r2 = (S: number[], a: number, b: number): ((T9: number) => number) => { // from the measured S(E), MeV barn, by summing over all speeds
  const mu = ((MASS[a] * MASS[b]) / (MASS[a] + MASS[b])) * M_U, EG = (2 * mu * C * C * (PI * ALPHA) ** 2) / (1e6 * EV); // MeV
  const n = 160, tab = new Float64Array(n + 1), L0 = log(0.01), L1 = log(120);
  let done = false;
  const fill = (): void => {
    for (let i = 0; i <= n; i++) {
      const T9 = exp(L0 + ((L1 - L0) * i) / n), kT = (KB * T9 * 1e9) / (1e6 * EV); let s = 0;
      const h = 0.05;
      for (let y = -9; y < 4; y += h) { const E = kT * exp(y); if (E > 5) break; s += max(0.1 * S[0], poly(S, min(E, 2.5))) * exp(-E / kT - sqrt(EG / E)) * E * h; }
      tab[i] = log(N_A * 1e6 * sqrt(8 / (PI * mu)) * pow(kT * 1e6 * EV, -1.5) * s * (1e6 * EV) ** 2 * 1e-28);
    }
    done = true;
  };
  return (T9) => { if (!done) fill(); const x = clamp(((log(T9) - L0) / (L1 - L0)) * n, 0, n), i = min(n - 1, floor(x)); return exp(tab[i] + (tab[i + 1] - tab[i]) * (x - i)); };
};
const pn = (T9: number): number => { const x = sqrt(min(T9, 1.5)); return 44060 * poly([1, 0.106597, -2.75037, 4.62949, -3.52204, 1.34596, -0.209351], x); }; // fitted up to 1.5; above that the balance is so fast that the rate does not matter
interface Reaction { a: number; b: number; c: number; d: number /* -1: light */; rate(T9: number): number }
const REACTIONS: Reaction[] = [
  { a: 0, b: 1, c: 2, d: -1, rate: pn },
  // deuterium burning: Pisanti et al. 2021, appendix A, with the LUNA measurement of 2020
  { a: 2, b: 1, c: 4, d: -1, rate: r2([0.2121e-6, 5.975e-6, 5.463e-6, -1.665e-6], 2, 1) },
  { a: 2, b: 2, c: 0, d: 4, rate: r2([0.05225, 0.3655, -0.1799, 0.05832, -0.007393], 2, 2) },
  { a: 2, b: 2, c: 1, d: 3, rate: r2([0.0552, 0.2151, -0.02555], 2, 2) },
  { a: 3, b: 2, c: 0, d: 5, rate: (T) => (exp(-1.34274 / cbrt(T) - 0.233098 * T * T) / cbrt(T * T)) * poly([-8.11449e7, 2.23153e9, -2.94397e9, 1.87645e9, -6.05116e8, 9.51966e7, -5.29011e6], T) + 6.22657e8 * pow(T, -0.567854) * exp(-0.497116 / T) },
  { a: 4, b: 2, c: 1, d: 5, rate: (T) => third([-3.13359e7, 1.14185e8, 1.75002e8, -6.20511e8, -1.75134e9, 5.27922e9, -1.87822e9, -3.32382e9, 2.03463e9, 6.56428e8, -4.95421e8, -1.77029e8, 1.53089e8, -2.51653e7], -1.45406)(T) * exp(-0.00623408 * T * T) + 3.10384e8 * exp(-1.6191 / T) * pow(T, -0.121595) },
  { a: 4, b: 0, c: 1, d: 3, rate: (T) => 1e8 * poly([7.06494, -4.92737, 6.73321, -13.6597, 17.1812, -6.62993, -4.53677, 4.83495, -1.22167], sqrt(T)) },
  { a: 7, b: 0, c: 1, d: 6, rate: (T) => poly([6.8423e9, -1.4988e10, 1.76749e10, -1.05769e10, 2.6622e9, 2.74476e8, -3.35616e8, 7.64252e7, -5.93091e6], sqrt(T)) - 2.28294e7 * exp(-0.0503518 / T) * pow(T, -1.5) },
  { a: 5, b: 4, c: 7, d: -1, rate: (T) => (exp(-0.481029 * T) / (sqrt(T) * (1 + 1.17918 * T) ** 3)) * poly([0.0000461656, -0.000460361, -0.0216009, 0.0696278, 7.34661, -95.1232, 391.131, -187.237, 86.1115, -21.6302, 3.60069, -0.343228, 0.0181067, -0.000356815], T) },
  { a: 5, b: 3, c: 6, d: -1, rate: (T) => (exp(-8.4e-7 * T) / (sqrt(T) * (1 + 1.78617 * T) ** 3)) * poly([0.0946142, -4.92731, 99.359, -989.812, 4368.45, 931.936, -391.079, 159.231, -34.4076, 3.3919, 0.0175562, -0.0362534, 0.00311188, -0.0000871447], T) },
  { a: 6, b: 1, c: 5, d: 5, rate: third([-8.96541e7, 3.86917e8, 4.97213e8, -2.58516e8, 2.64448e7, -1.29464e6, -2.68313e7, -1.09411e8, 9.98996e7], -7.7339) },
  { a: 3, b: 1, c: 5, d: -1, rate: third([2.2e4, 2.2e4 * 0.108, 2.2e4 * 1.68, 2.2e4 * 1.26, 2.2e4 * 0.551, 2.2e4 * 1.06], -3.869) },
];
const PHASE = pow((M_U * KB * 1e9) / (2 * PI * HBAR * HBAR), 1.5) * 1e-6 / N_A; // mol/cm3 at T9 = 1
/** The way back, from balance: factor, energy set free in units of 1e9 K, and whether light carries it off. */
const BACK = REACTIONS.map(({ a, b, c, d }) => {
  const E = ((MASS[a] + MASS[b] - MASS[c] - (d < 0 ? 0 : MASS[d])) * M_U * C * C) / (KB * 1e9), g = (SPIN[a] * SPIN[b]) / SPIN[c], m = (MASS[a] * MASS[b]) / MASS[c];
  return d < 0 ? { k: PHASE * pow(m, 1.5) * g, E, light: true } : { k: (pow(m / MASS[d], 1.5) * g) / SPIN[d], E, light: false };
});
// Neutrons to protons and back, per second: Serpico et al. 2004, appendix B, all corrections in, good to 0.06% from 0.01 to 10 MeV.
const NP = [1, 0.15735, 4.6172, -40.52, 138.75, -59.898, 66.752, -16.705, 3.8071, -0.3914, 0.02359, -0.83696e-4, -0.42095e-4, 0.17675e-5];
const PN = [-0.62173, 22.211, -72.798, 115.71, -11.763, 45.521, -3.7973, 0.41266, -0.02621, 0.87934e-3, -0.12016e-4];
const weak = (T9: number): [number, number] => {
  const x = (KB * T9 * 1e9) / (M_E * C * C); // 1 / z
  return [(exp(-0.33979 * x) * poly(NP, x)) / TAU_N, x < 0.1 / 0.511 ? 0 : (max(0, poly(PN, x)) * exp(-2.8602 / x)) / TAU_N];
};
/** Balance of neutrons and protons while the heat still turns one into the other: their mass differs by 1.2933 MeV. */
const weakBalance = (T: number): [number, number] => { const r = exp((-1.29333251 * MEV_K) / T), x = r / (1 + r); return [x, 1 - x]; };

function cook(wb: number, H: (lnA: number) => number): { N: Float64Array; Y: Float64Array[]; eta: number } {
  const nb0 = (wb * CRIT) / (M_U * 1.00606); // protons and neutrons per m3 today (mean mass of one, a quarter of them in helium)
  const ng0 = ((2 * 1.2020569) / (PI * PI)) * ((KB * T0) / (HBAR * C)) ** 3;
  const S = 8, NR = REACTIONS.length, f = new Float64Array(NR), g = new Float64Array(NR);
  let wn = 0, wp = 0, on = false;
  const prepare = (N: number): void => {
    const T9 = tempAt(N) / 1e9, sec = 1 / (H(N) / YEAR_S), rho = (nb0 * exp(-3 * N) * 1e-6) / N_A; // mol/cm3
    [wn, wp] = weak(T9); wn *= sec; wp *= sec;
    for (let i = 0; i < NR; i++) {
      const r = REACTIONS[i], q = on ? max(0, r.rate(T9)) * sec : 0, b = BACK[i], half = r.a === r.b ? 0.5 : 1;
      f[i] = q * rho * half;
      const e = exp(-min(700, b.E / T9));
      g[i] = b.light ? q * half * b.k * T9 * sqrt(T9) * e : q * rho * half * b.k * e;
    }
  };
  const slope = (Y: Float64Array, out: Float64Array): void => {
    out.fill(0);
    const e = wp * Y[1] - wn * Y[0]; out[0] += e; out[1] -= e;
    for (let i = 0; i < NR; i++) { const { a, b, c, d } = REACTIONS[i], v = f[i] * Y[a] * Y[b] - g[i] * Y[c] * (d < 0 ? 1 : Y[d]); out[a] -= v; out[b] -= v; out[c] += v; if (d >= 0) out[d] += v; }
  };
  const jac = (Y: Float64Array, J: Float64Array): void => {
    J.fill(0); J[0] -= wn; J[1] += wp; J[S] += wn; J[S + 1] -= wp;
    for (let i = 0; i < NR; i++) {
      const { a, b, c, d } = REACTIONS[i], put = (k: number, v: number): void => { J[a * S + k] -= v; J[b * S + k] -= v; J[c * S + k] += v; if (d >= 0) J[d * S + k] += v; };
      put(a, f[i] * Y[b]); put(b, f[i] * Y[a]); put(c, -g[i] * (d < 0 ? 1 : Y[d])); if (d >= 0) put(d, -g[i] * Y[c]);
    }
  };
  const lu = (A: Float64Array, piv: Int32Array): void => {
    for (let k = 0; k < S; k++) {
      let m = k; for (let i = k + 1; i < S; i++) if (abs(A[i * S + k]) > abs(A[m * S + k])) m = i;
      piv[k] = m; if (m !== k) for (let j = 0; j < S; j++) { const t = A[k * S + j]; A[k * S + j] = A[m * S + j]; A[m * S + j] = t; }
      for (let i = k + 1; i < S; i++) { const q = (A[i * S + k] /= A[k * S + k]); if (q) for (let j = k + 1; j < S; j++) A[i * S + j] -= q * A[k * S + j]; }
    }
  };
  const solve = (A: Float64Array, piv: Int32Array, x: Float64Array): void => {
    for (let k = 0; k < S; k++) { const m = piv[k]; if (m !== k) { const t = x[k]; x[k] = x[m]; x[m] = t; } }
    for (let i = 1; i < S; i++) for (let j = 0; j < i; j++) x[i] -= A[i * S + j] * x[j];
    for (let i = S - 1; i >= 0; i--) { for (let j = i + 1; j < S; j++) x[i] -= A[i * S + j] * x[j]; x[i] /= A[i * S + i]; }
  };
  // Stiff steps after Kaps & Rentrop with Shampine's numbers (Numerical Recipes, section 16.6)
  const from = lnAAt(7e10), join = lnAAt(1e10), to = lnAAt(1e8), Ns: number[] = [from], Ys: Float64Array[] = [];
  let Y = new Float64Array(S); [Y[0], Y[1]] = weakBalance(7e10); Ys.push(Y);
  let N = from, h = 1e-3;
  const J = new Float64Array(S * S), A = new Float64Array(S * S), piv = new Int32Array(S), d0 = new Float64Array(S), d1 = new Float64Array(S), dx = new Float64Array(S), y = new Float64Array(S);
  const g1 = new Float64Array(S), g2 = new Float64Array(S), g3 = new Float64Array(S), g4 = new Float64Array(S);
  for (let step = 0; step < 4000 && N < to - 1e-9; step++) {
    if (!on && N > join - 1e-9) { on = true; h = 1e-7; } // hotter than 10 billion degrees no core lasts
    h = min(h, (on ? to : join) - N, 0.05);
    const e = 1e-5; prepare(N + e); slope(Y, dx); prepare(N); slope(Y, d0); jac(Y, J);
    for (let i = 0; i < S; i++) dx[i] = (dx[i] - d0[i]) / e;
    for (;;) {
      for (let i = 0; i < S * S; i++) A[i] = -J[i];
      for (let i = 0; i < S; i++) A[i * S + i] += 1 / (0.5 * h);
      lu(A, piv);
      for (let i = 0; i < S; i++) g1[i] = d0[i] + h * 0.5 * dx[i]; solve(A, piv, g1);
      for (let i = 0; i < S; i++) y[i] = Y[i] + 2 * g1[i];
      prepare(N + h); slope(y, d1);
      for (let i = 0; i < S; i++) g2[i] = d1[i] - 1.5 * h * dx[i] - (8 * g1[i]) / h; solve(A, piv, g2);
      for (let i = 0; i < S; i++) y[i] = Y[i] + 1.92 * g1[i] + 0.24 * g2[i];
      prepare(N + 0.6 * h); slope(y, d1);
      for (let i = 0; i < S; i++) g3[i] = d1[i] + 2.42 * h * dx[i] + (14.88 * g1[i] + 2.4 * g2[i]) / h; solve(A, piv, g3);
      for (let i = 0; i < S; i++) g4[i] = d1[i] + 0.116 * h * dx[i] + (-0.896 * g1[i] - 0.432 * g2[i] - 0.4 * g3[i]) / h; solve(A, piv, g4);
      let err = 0; const next = new Float64Array(S);
      for (let i = 0; i < S; i++) {
        next[i] = Y[i] + (19 / 9) * g1[i] + 0.5 * g2[i] + (25 / 108) * g3[i] + (125 / 108) * g4[i];
        const q = (17 / 54) * g1[i] + (7 / 36) * g2[i] + (125 / 108) * g4[i];
        err = max(err, abs(q) / (1e-3 * (abs(Y[i]) + 1e-14)));
      }
      if (err <= 1 || h < 1e-9) { for (let i = 0; i < S; i++) next[i] = max(0, next[i]); N += h; Y = next; Ns.push(N); Ys.push(Y); h *= err > 0 ? min(2, 0.9 * pow(err, -0.25)) : 2; break; }
      h *= max(0.3, 0.9 * pow(err, -1 / 3));
    }
  }
  return { N: Float64Array.from(Ns), Y: Ys, eta: nb0 / ng0 };
}

// ------------------------------------------------------------------ what one would see
// The eye by day (CIE 1924) and by night (CIE 1951), 380 to 780 nm in steps of 10
const DAY = [3.9e-5, 0.00012, 0.000396, 0.00121, 0.004, 0.0116, 0.023, 0.038, 0.06, 0.09098, 0.139, 0.208, 0.323, 0.503, 0.71, 0.862, 0.954, 0.995, 0.995, 0.952, 0.87, 0.757, 0.631, 0.503, 0.381, 0.265, 0.175, 0.107, 0.061, 0.032, 0.017, 0.00821, 0.004102, 0.002091, 0.001047, 0.00052, 0.0002492, 0.00012, 6e-5, 3e-5, 1.499e-5];
const NIGHT = [0.000589, 0.002209, 0.00929, 0.03484, 0.0966, 0.1998, 0.3281, 0.455, 0.567, 0.676, 0.793, 0.904, 0.982, 0.997, 0.935, 0.811, 0.65, 0.481, 0.3288, 0.2076, 0.1212, 0.0655, 0.03315, 0.01593, 0.00737, 0.003335, 0.001497, 0.000677, 0.0003129, 0.000148, 7.15e-5, 3.533e-5, 1.78e-5, 9.14e-6, 4.78e-6, 2.546e-6, 1.379e-6, 7.6e-7, 4.25e-7, 2.413e-7, 1.39e-7];
/** Brightness of a sky that glows at T, cd/m2: [to the day eye, to the night eye]. */
function brightness(T: number): [number, number] {
  let d = 0, n = 0;
  for (let i = 0; i < DAY.length; i++) { const l = 380e-9 + i * 1e-8, B = ((2 * HP * C * C) / l ** 5 / expm1((HP * C) / (l * KB * T))) * 1e-8; d += B * DAY[i]; n += B * NIGHT[i]; }
  return [683 * d, 1700 * n];
}
const SUN_NITS = brightness(5772)[0];
const FAINTEST = 10 ** -5.4162; // cd/m2: the faintest patch 2 degrees wide that people saw in the dark (Blackwell 1946, in Crumey 2014, arXiv 1405.4209)
const COLOUR = 0.005; // cd/m2: under this only the night eye works, without colour (CIE 191:2010, in the same paper)
/** The glow of space itself at a temperature: true colour, and what the eye makes of it. 3 microseconds. */
export function glow(T: number): Glow {
  const [nits, night] = T > 100 ? brightness(T) : [0, 0];
  return { color: starColor(T), nits, night, suns: nits / SUN_NITS, eye: nits > 3e4 ? 'blinding' : nits > 3 ? 'bright' : nits > COLOUR ? 'dim' : night > FAINTEST ? 'grey' : 'dark' };
}
const coldest = (ok: (T: number) => boolean): number => { let a = 300, b = 3000; for (let i = 0; i < 50; i++) { const m = (a + b) / 2; if (ok(m)) b = m; else a = m; } return b; };
/** K: under this the eye sees no colour, and under this nothing at all. */
export const T_GREY = coldest((T) => brightness(T)[0] > COLOUR), T_DARK = coldest((T) => brightness(T)[1] > FAINTEST);

/** New stars per year in a cube a megaparsec wide (today's size), Suns, in our universe: Madau & Dickinson 2014 (arXiv 1403.0007), eq. 15. Measured up to z of about 8. */
export const starBirth = (z: number): number => (0.015 * (1 + z) ** 2.7) / (1 + ((1 + z) / 2.9) ** 5.6);

// ------------------------------------------------------------------ words
const deg = (T: number): string => (T > 1e4 ? `${plain(T, 2)} degrees` : `${plain(T, T < 10 ? 3 : 2)} K`);
/** An age in words: from 10^-43 seconds to 10^100 years. */
export function clock(t: number): string {
  const s = t * YEAR_S;
  if (!Number.isFinite(t)) return 'for ever';
  return s < 0.995 && s > 0 ? `${plain(s, 2)} seconds` : span(t);
}
const Z = MEASURED;

/** What happens, in order. Times are computed for this universe; only ours can be measured. */
function eventsOf(u: Cosmos): CosmosEvent[] {
  const out: CosmosEvent[] = [], ours = u.ours, seen: Sure = ours ? 'measured' : 'predicted', L = u.firstLight, end = u.end.years;
  const add = (id: string, w: When, text: string, sure: Sure, how: string): void => {
    if (typeof w === 'number' && !(w >= 0 && w < end)) return;
    const m = u.at(w), t = w === 0 ? 0 : m.t; out.push({ id, t, left: m.left, at: u.timeline.of(m), text, sure, how });
  };
  const from = (how: string): string => (ours ? how : 'Computed for this mix.');
  const hot = (T: number): Moment => u.atTemperature(T), sized = (z: number): Moment => u.atSize(-log1p(z));
  add('start', 0, 'The clock starts here. What really happened in this instant, nobody knows.', 'unknown', 'Our theories of gravity and of the very small do not work together here.');
  add('swell', T_SWELL[0], 'Many scientists think that space suddenly swelled by a huge amount. There is no proof yet.', 'unknown', 'The idea is called inflation, and its time is a guess. The spots on the first light fit it. Its own mark, waves in space, has been looked for and not found.');
  add('forces', hot(159.5 * GEV_K), 'Particles get their mass.', 'predicted', 'Computed from the Higgs particle found at CERN. Particle colliders reach this energy.');
  add('quarks', hot(0.1565 * GEV_K), 'Quarks stick together in threes. Now there are protons and neutrons.', 'predicted', 'Computed: at 1.82 trillion degrees, give or take 1%. Colliders make drops of the soup from before.');
  add('neutrinos', hot(2 * MEV_K), 'Neutrinos stop bumping into things and fly free. They still fill all of space.', 'predicted', 'Never caught directly. The first light shows their pull: 2.99 ± 0.17 kinds, where 3.04 are expected.');
  add('pairs', hot(0.18 * MEV_K), 'Matter and antimatter are cancelling out. About one particle in a billion will be left over, and it becomes everything we see.', 'predicted', 'Why any matter was left over is not known.');
  add('cores', u.nuclei.half, 'Protons and neutrons join. Cores of helium form.', seen, `Helium still makes up ${plain(u.nuclei.helium * 100, 3)}% of ordinary matter here. ${ours ? 'Measured in very old gas: 24.58 ± 0.13%' : 'In our universe it is 24.6%'}.`);
  add('matter', u.atSize(log((OMEGA_G + OMEGA_NU) / (u.recipe.matter * OURS.m - OMEGA_NUM))), 'There is now more matter than light and neutrinos. Its pull begins to gather lumps.', seen, from('From the pattern of the first light.'));
  add('atoms', u.inner.half(), 'It is cool enough for electrons to stay with the cores. Half of all hydrogen is atoms now.', seen, from('From the pattern of the first light.'));
  add('light', L.t, `The fog clears and light flies free. Every place shines like ${L.T > 2500 && L.T < 3500 ? 'the wire in a light bulb' : 'a furnace'}.`, seen, ours ? 'We still see this light. It is the oldest there is, and space has stretched it 1,090 times.' : 'Computed for this mix of matter.');
  add('grey', hot(T_GREY), 'The glow is too weak for the eye to see its colour.', 'predicted', 'From the temperature and what human eyes can do.');
  add('dark', hot(T_DARK), 'The glow has turned into heat that eyes cannot see.', 'predicted', 'From the temperature and what human eyes can do.');
  const [s1, s2] = u.lumps.firstStars, warm = s1 < end && u.at(s1).T > 100;
  add('stars', s1, 'In the densest places the first stars light up.', 'predicted', ours ? 'Most models say 100 to 300 million years. The very first may have come after 30 million. The Webb telescope has seen one possible group of them, from much later.'
    : warm ? 'From how fast lumps grow here. Gas can only become a star when it gets cool, and here all of space is still warm, so it may be later.' : 'From how fast lumps grow here.');
  if (ours) {
    add('farthest', sized(Z.farthest.value), 'The light of the farthest galaxy we know, MoM-z14, starts on its way to us.', 'measured', 'Webb telescope: its light is stretched 15.44 ± 0.02 times.');
    add('split', sized(Z.zStarlight.value), 'Starlight has split half of all atoms in space apart again.', 'measured', 'From the first light: space was 8.7 ± 0.7 times smaller.');
    add('clear', sized(5.3), 'Starlight has finished: the gas between galaxies is clear and thin.', 'measured', 'From the light of 67 far quasars.');
    const peak = (() => { let b = 0; for (let z = 0; z < 5; z += 0.01) if (starBirth(z) > starBirth(b)) b = z; return b; })();
    add('peak', sized(peak), 'More stars are born now than at any other time, about nine times as many as today.', 'measured', 'Counted from the light of galaxies at every distance.');
    add('sun', u.today - Z.sun.value, 'The Sun and its planets form.', 'measured', 'Oldest grains in meteorites: 4,567.3 ± 0.2 million years.');
  } else {
    if (s2 < u.lumps.when) add('more', s2, 'Stars become common.', 'predicted', 'From how fast lumps grow here.');
    add('galaxies', u.lumps.when, 'One part in a hundred of all matter now sits in lumps as heavy as the one that holds our galaxy.', 'predicted', 'From a formula that fits big computer models.');
  }
  const over = ((): When => { if (u.recipe.dark <= 0) return Infinity; for (let N = -8; N < 30; N += 0.005) { const m = u.atSize(N), q = m.shares; if (q.darkEnergy > q.ordinary + q.darkMatter) return m; } return Infinity; })();
  add('faster', u.inner.faster(), 'Dark energy begins to win. Until now growth slowed down. From here it speeds up.', seen, `${from('From exploding stars and maps of galaxies.')} What dark energy is, nobody knows.`);
  add('dark-energy', over, 'There is now more dark energy than matter.', seen, from('From the same measurements.'));
  add('today', u.today, ours ? 'Today.' : 'The glow has cooled to 2.7 K, as it has around us today.', seen, ours ? `${plain(u.today / 1e9)} billion years, give or take ${plain(Z.age.error / 1e6)} million.` : 'The same temperature as in our universe.');
  add('slower', u.inner.slower(), 'Dark energy has become so thin that growth slows down again.', 'predicted', 'Only if it keeps fading as simply as in this recipe.');
  if (u.end.kind === 'crunch') {
    const back = (T: number): Moment => u.atTemperature(T, true), last = (id: string, m: Moment, text: string, how: string): void => { if (!m.growing && m.lnA < u.at(u.end.turn!).lnA - 1e-6) add(id, m, text, 'predicted', how); };
    add('turn', u.end.turn!, 'Space stops growing. From now on everything comes closer again.', 'predicted', 'Gravity has won.');
    last('red', back(T_DARK), 'The night sky begins to glow, everywhere, a faint dark red.', 'The old light is squeezed and gets hotter.');
    last('boil', back(5772), 'The whole sky is as hot as the face of the Sun. Planets melt, and stars can no longer get rid of their heat.', 'From the temperature.');
    last('apart', back(tempCoresBreak(u)), 'The cores of atoms break into protons and neutrons.', 'From the temperature.');
    const m = u.beforeEnd(1 / YEAR_S); out.push({ id: 'end', t: end, left: 0, at: u.timeline.of(m), text: 'Everything has come together. What happens then is not known.', sure: 'unknown', how: 'Our theories stop here, as they do at the beginning.' });
  } else if (u.end.kind === 'rip') {
    const tear = (id: string, years: number, text: string): void => { const m = u.atSize(u.inner.pushBy((2 * PI) / years)); if (m.lnA > 0) add(id, m, text, 'predicted', 'When dark energy pushes harder than gravity or the bonds hold (Caldwell and others, 2003).'); };
    tear('rip-galaxy', ORBIT.galaxy, 'Galaxies like ours are torn apart.');
    tear('rip-planets', 1, 'Planets like Earth are torn from their stars.');
    tear('rip-earth', ORBIT.ground, 'Planets like Earth burst.');
    out.push({ id: 'end', t: end, left: 0, at: 1, text: 'Even atoms are torn apart, and time as we know it ends.', sure: 'predicted', how: 'Only if dark energy keeps growing like this. Nothing shows that ours does.' });
  } else if (s1 < end) {
    if (ours) {
      add('sun-end', u.today + 7.59e9, 'The Sun has swollen into a red giant. It may swallow Earth. Then it shrinks to a white dwarf.', 'predicted', 'Schröder and Smith, 2008: 7.59 billion years from now.');
      add('alone', u.inner.reachLost(16.5 * MLY), 'Whatever happens from now on in the Virgo cluster, the nearest big group of galaxies, can never be seen from here.', 'predicted', 'If dark energy stays as it is.');
    }
    add('last-stars', 1e14, 'The gas is used up and the last small stars go out.', 'predicted', 'Adams and Laughlin, 1997. It could be ten times sooner or later.');
    add('scatter', 1e20, 'Most dead stars have been thrown out of their galaxies by passing close to each other.', 'predicted', 'Adams and Laughlin, 1997: 10¹⁹ to 10²⁰ years.');
    add('protons', 2.4e34, 'Protons may start to fall apart around now, or much later, or never. That is not known.', 'unknown', 'Nobody has seen one do it. They live longer than 2.4 × 10³⁴ years (Super-Kamiokande, 2020).');
    add('holes-small', lifeOf(SUN_KG) / YEAR_S, 'Black holes as heavy as the Sun have leaked away.', 'predicted', 'Hawking, 1974. Never seen.');
    add('holes-big', lifeOf(1e11 * SUN_KG) / YEAR_S, 'The biggest black holes are gone too. Only thin, cold light and a few particles are left.', 'predicted', 'For a hole of 100 billion Suns.');
  }
  return out.sort((a, b) => a.t - b.t || a.at - b.at);
}
const T_SWELL = [1e-36 / YEAR_S, 1e-32 / YEAR_S]; // the times usually given: Caldwell et al. 2003, table 1; ESA's Planck pages
const T_TESTED = 1e16; // K, 0.9 TeV a particle: about what quarks carry when they collide in the largest machine
const ORBIT = { galaxy: 2.18e8, ground: 5061 / YEAR_S }; // years round our galaxy at the Sun's place (8.122 kpc, 229 km/s), and round Earth at the ground
/** K at which helium comes apart into protons and neutrons again (half of it), from balance. */
function tempCoresBreak(u: Cosmos): number {
  const B = (2 * (MASS[0] + MASS[1]) - MASS[5]) * M_U * C * C, eta = u.nuclei.eta * 1e-9;
  const half = (T: number): number => { // ln of helium cores per pair of free ones
    const n = eta * ((2 * 1.2020569) / (PI * PI)) * ((KB * T) / (HBAR * C)) ** 3, q = pow((2 * PI * HBAR * HBAR) / (M_U * KB * T), 1.5);
    return log((8 * n ** 3 * q ** 3) / 16 / 64) + B / (KB * T); // n4 against np^2 nn^2 with a quarter of all in each
  };
  let a = 1e9, b = 2e10; for (let i = 0; i < 50; i++) { const m = (a + b) / 2; if (half(m) > 0) a = m; else b = m; }
  return a;
}

function stagesOf(u: Cosmos): CosmosStage[] {
  type Point = { t: number; left: number };
  const E = Object.fromEntries(u.events().map((e) => [e.id, e])) as Record<string, CosmosEvent | undefined>, end = u.end.years, ours = u.ours, m: Sure = ours ? 'measured' : 'predicted';
  const hot = (T: number): Point => u.atTemperature(T), p = (t: number): Point => ({ t, left: end - t }), alone = max(1e11, 7 * u.today);
  type Row = [id: string, from: Point | undefined, name: string, is: string, looks: string, sure: Sure, how: string];
  const glare = 'The same blinding blue-white glare on every side. You could not see your own hand.', late = !E.stars;
  const rows: Row[] = [
    ['instant', p(0), 'The first instant', 'Not known.', 'Not known.', 'unknown', 'Nobody has a tested theory for this.'],
    ['swell', p(T_SWELL[0]), 'A sudden swelling?', 'Perhaps space, almost empty, growing faster than ever since. Perhaps something else.', 'Not known.', 'unknown', 'The idea is called inflation. It fits the first light, but there is no proof.'],
    ['untested', p(T_SWELL[1]), 'Hotter than any experiment', 'Probably a soup of every kind of particle there is.', glare, 'unknown', 'Known physics carried on to heat that nobody has ever made.'],
    ['soup', hot(T_TESTED), 'A soup of quarks', 'Quarks, electrons, light and their antimatter, all flying about loose.', glare, 'predicted', 'Particle colliders make drops of this soup and it behaves as computed.'],
    ['protons', E.quarks, 'Protons and neutrons', 'Protons, neutrons, electrons, neutrinos and light. Electrons and their antimatter are almost equal in number.', glare, 'predicted', 'Well known physics, but nothing from this time can be seen today.'],
    ['cores', hot(1e10), 'The first cores', 'Protons and neutrons join into helium and a little heavy hydrogen.', glare, m, 'The amounts can still be measured in old gas, and they fit.'],
    ['fog', hot(3.5e8), 'A hot fog', 'Cores of hydrogen and helium, loose electrons, and more than a billion grains of light for each of them.', 'Bright fog. Light bounces off electrons all the time, so nothing can be seen through it.', m, 'The first light still carries the shape of this heat.'],
    ['matter', E.matter && E.light && E.matter.t < E.light.t ? E.matter : undefined, 'Matter takes over', 'The same fog, but now there is more matter than light. Dark matter begins to gather.', 'Bright fog, slowly turning from blue-white to orange.', m, 'From the pattern of the first light.'],
    ['glow', E.light, 'The glow fades', `Atoms of hydrogen and helium${u.shares.darkMatter > 0.001 ? ', and dark matter' : ''}. No stars yet.`, 'Clear at last. The whole sky glows orange, then red, then too faint to see.', m, ours ? 'This light is still here: we see it as a glow at 2.7 K from all sides.' : 'Computed from the temperature.'],
    ['dark', E.dark && !(E.stars && E.stars.t < E.dark.t) ? E.dark : undefined, 'The dark time', late ? 'Thin cold gas that never gathers into stars.' : 'Thin cold gas. Dark matter pulls it into threads and lumps.', 'Black. There is nothing that shines.', 'predicted', ours ? 'No telescope has seen this time yet.' : 'From how fast lumps grow here.'],
    ['dawn', E.stars, 'The first stars and galaxies', 'Small galaxies with hot young stars. Their light splits the gas around them.', 'Points of blue-white light, far apart, more and more of them.', m, ours ? 'Galaxies from 280 million years on have been seen with the Webb telescope. The very first stars have not been seen for certain.' : 'From how fast lumps grow here.'],
    ['galaxies', ours ? E.clear : E.galaxies, 'Galaxies grow', 'Galaxies merge and grow along the threads. Stars make carbon, oxygen and iron.', 'Many bright, untidy galaxies.', m, ours ? 'Counted in the light of millions of galaxies.' : 'From a formula that fits big computer models.'],
    ['now', ours ? E.sun : undefined, 'The time of planets like ours', 'Calm galaxies, old stars and new ones, planets, and at least in one place people.', 'The night sky we know, changing slowly.', 'measured', 'We live in it.'],
    ['turned', E.turn, 'Falling back together', 'Galaxies come closer and merge. The old light gets warmer.', 'For a long time much as before, but the light of galaxies that come closer is bluer instead of redder.', 'predicted', 'Computed from the pull of all matter.'],
    ['burning', E.red, 'The sky lights up', 'Hot gas again, and stars and planets that cannot cool.', 'The whole sky glows red, then white, brighter every moment.', 'predicted', 'The first history backwards.'],
    ['tearing', E['rip-galaxy'], 'Torn apart', 'First galaxies break up, then planets leave their stars, at last atoms.', 'Stars drift apart until each is alone in the dark.', 'predicted', 'Only if dark energy grows like this.'],
    ['alone', u.end.kind === 'forever' && (E.galaxies || ours) && Number.isFinite(u.edge(1e12).reach) ? p(alone) : undefined, 'Alone', 'Each group of galaxies has become one big galaxy of old red stars.', 'A dimmer, redder sky. All other galaxies are too far and too faint to see.', 'predicted', 'If dark energy stays as it is.'],
    ['embers', E['last-stars'], 'The stars go out', 'White dwarfs, neutron stars, black holes and cold planets.', 'Black. Now and then two dead stars meet and flash.', 'predicted', 'Computed from how stars burn.'],
    ['holes', E.scatter, 'Cold remains', 'Dead stars far apart, and black holes. Whether protons last for ever is not known.', 'Black.', 'predicted', 'Nothing here can be tested today.'],
    ['last-holes', E['holes-small'], 'Only the big black holes', 'Heavy black holes, slowly leaking. The rest is thin, cold light.', 'Black.', 'predicted', 'From Hawking’s theory. Nobody has seen a black hole leak.'],
    ['empty', E['holes-big'], 'Almost nothing', 'A few particles and light of enormous wavelength, farther and farther apart.', 'Black.', 'predicted', 'If nothing happens that we do not know of.'],
  ];
  const kept = rows.filter((r): r is Row & { 1: Point } => r[1] !== undefined).sort((a, b) => a[1].t - b[1].t || u.timeline.of(a[1]) - u.timeline.of(b[1]));
  return kept.map(([id, from, name, is, looks, sure, how], i) => ({ id, from: from.t, to: kept[i + 1]?.[1].t ?? end, left: from.left, at: from.t === 0 ? 0 : u.timeline.of(from), name, is, looks, sure, how }));
}

/** Numbers for the screen at any moment. */
function factsOf(u: Cosmos, w: When): CosmosFact[] {
  const s = u.at(w), t = s.t, out: CosmosFact[] = [], L = u.firstLight, ours = u.ours, early = s.T > 1.2e10, now = abs(t / u.today - 1) < 1e-3;
  const base: Sure = s.T > T_TESTED && s.growing ? 'unknown' : early || t > u.today * 1.001 || !ours ? 'predicted' : 'measured';
  const add = (label: string, value: string, note?: string, sure: Sure = base): void => { out.push({ label, value, ...(note ? { note } : {}), sure }); };
  add('Since the beginning', clock(w === 0 ? 0 : t), now && ours ? `give or take ${plain(Z.age.error / 1e6)} million years` : undefined);
  if (u.end.years < Infinity && t > u.today) add('Until the end', clock(s.left));
  const g = glow(s.T), sun = g.suns >= 0.95 ? `glows ${plain(g.suns, 2)} times as bright as the face of the Sun` : g.suns > 1e-5 ? `glows ${plain(1 / g.suns, 2)} times less bright than the face of the Sun` : 'glows red';
  add('Temperature of space', deg(s.T), now && ours ? 'measured to 0.0006 K' : g.eye === 'dark' ? 'warmth or radio waves, nothing for eyes' : g.eye === 'grey' ? 'a glow at the edge of what eyes can see' : sun);
  if (abs(s.lnA) > 1e-3) add('Size of space', s.a < 1 ? `${plain(1 / s.a, 3)} times smaller than today` : s.lnA < 230 ? `${plain(s.a)} times larger than today` : `10 to the power ${plain(s.lnA / Math.LN10)} times larger than today`, 'the distance between any two places far apart');
  if (s.a < 1) { const edge = u.edge(u.today).seen, r = edge * s.a; add('The farthest place we can see today', `then ${r > 0.5 ? `${plain(r, 2)} light years` : far(r * AU_LY)} away`, `now ${plain(edge / 1e9, 2)} billion light years`); }
  const parts = Object.entries({ light: s.shares.light, neutrinos: s.shares.neutrinos, 'hot particles': s.shares.hot, [s.T > 4000 ? 'ordinary matter' : 'atoms']: s.shares.ordinary, 'dark matter': s.shares.darkMatter, 'dark energy': s.shares.darkEnergy }).filter(([, v]) => v > 0.005).sort((a, b) => b[1] - a[1]);
  add('Made of', parts.map(([k, v]) => `${plain(v * 100, 2)}% ${k}`).join(', '), s.shares.darkEnergy < -0.005 ? 'and dark energy that pulls' : s.shares.darkEnergy > 0.02 ? 'nobody knows yet what dark energy and dark matter are' : s.shares.darkMatter > 0.02 ? 'nobody knows yet what dark matter is' : undefined);
  const atoms = (s.density * s.shares.ordinary) / M_P;
  add('Density', s.density > 1 ? `${plain(s.density / 1000, 2)} times that of water` : atoms < 1e-60 ? 'almost nothing' : `${plain(atoms, 2)} protons and neutrons per cubic metre`, s.density > 1 ? undefined : 'on average, atoms only');
  if (abs(s.kms) < 0.01 && u.end.kind === 'crunch') add('Growth', 'none: this is as large as space gets');
  else add(s.growing ? 'Growth' : 'Shrinking', abs(s.H) > 1e-6 ? `at this pace twice as ${s.growing ? 'large' : 'small'} in ${clock(Math.LN2 / abs(s.H))}` : `${plain(abs(s.kms))} km/s for every 3.26 million light years`, now && ours ? 'from the first light 67.4 ± 0.5, from stars nearby 73.5 ± 0.8; why they differ is not known' : undefined);
  if (s.T > 1e8 && s.T < 1e11 && s.growing) { const c = u.nuclei.at(s); add('First cores', `${plain(c.helium * 100, 2)}% helium`, `${plain(c.neutrons * 100, 2)}% loose neutrons`); }
  if (s.T < 1e8 && s.T > 1e3 && (t < 2 * L.t || !s.growing)) add('How far light gets', far(u.clear(s) * AU_LY), 'before it bumps into an electron');
  if (t > L.t && s.growing) { const e = u.edge(s); if (e.seen < 1e18) add('Edge of what can be seen', `${plain(e.seen)} light years away`, Number.isFinite(e.reach) ? `what is sent now from beyond ${plain(e.reach, 2)} light years never arrives` : undefined, 'predicted'); }
  if (s.T < 60 && s.growing && t < 1e13 && s.left > 1e8) { const q = u.inLumps(1e12, s) * 100; add('In lumps like our galaxy’s', `${q < 0.01 ? 'less than 0.01' : plain(q, 2)}% of matter`, 'a trillion Suns or more', 'predicted'); }
  return out;
}
const AU_LY = 63241.077; // astronomical units in a light year

/** What is shown, and how sure science is of it. For our universe; every other recipe is a prediction. */
export const PARTS: { part: string; sure: Sure; why: string }[] = [
  { part: 'How space has grown since the first second', sure: 'measured', why: 'The first light, the first helium, exploding stars and maps of galaxies all fit one set of numbers.' },
  { part: 'The first second', sure: 'predicted', why: 'Tested physics, but no trace from that time has been caught.' },
  { part: 'The first trillionth of a second', sure: 'unknown', why: 'Hotter than anything ever tested.' },
  { part: 'The beginning itself', sure: 'unknown', why: 'There is no tested theory for it. The clock only shows where the known equations point.' },
  { part: 'Helium and heavy hydrogen', sure: 'measured', why: 'Computed amounts fit the oldest gas. For lithium three times too much comes out, and nobody knows why.' },
  { part: 'The colour of the glow', sure: 'predicted', why: 'Follows from the temperature, which is measured today. Nobody was there to see it.' },
  { part: 'The sparks and the grains in the glow', sure: 'predicted', why: 'Matter that meets antimatter, and later light itself on its way. A few points stand for far more than any picture can hold.' },
  { part: 'The threads and lumps of matter', sure: 'predicted', why: 'Their strength at every size is measured. The places in this picture are drawn by chance, so it is a universe like ours, not a map of ours.' },
  { part: 'Dark matter', sure: 'measured', why: 'Its pull is measured in many ways. What it is made of is not known.' },
  { part: 'Dark energy', sure: 'measured', why: 'That growth speeds up is measured. What drives it is not known, nor whether it changes. Newer data hint that it does, but it is too early to be sure.' },
  { part: 'The far future', sure: 'predicted', why: 'If dark energy stays as it is and nothing new turns up.' },
  { part: 'How large the whole universe is', sure: 'unknown', why: 'We see a ball around us. Space goes on beyond it, nobody knows how far.' },
];

// ------------------------------------------------------------------ a timeline that gives every age its room
interface Ends { at(t: number): Moment; beforeEnd(y: number): Moment; light(): number; today: number; tEnd: number }
function timelineOf(u: Ends): Cosmos['timeline'] {
  const ends = u.tEnd < Infinity, q = min(1e8, u.tEnd / 50), mid = ends ? u.tEnd - q : max(2.2 * u.today, 2 * q), X = [0, 0.04, 0.19, 0.31, ends ? 0.82 : 0.68, 1], f = clamp(u.light() || 3.7e5, 1, q / 4), lf = log(f); // f: the fog clears
  const l0 = log(1e-43 / YEAR_S), l1 = log(1e-12 / YEAR_S), lq = log(q), lm = log(mid), hi = log(1e101), last = log(1 / YEAR_S);
  const mix = (x: number, i: number, a: number, b: number): number => a + ((b - a) * (x - X[i])) / (X[i + 1] - X[i]), unmix = (v: number, i: number, a: number, b: number): number => X[i] + (X[i + 1] - X[i]) * clamp((v - a) / (b - a), 0, 1);
  return {
    at(x) {
      x = clamp(x, 0, 1);
      if (x < X[1]) return u.at(exp(mix(x, 0, l0, l1)));
      if (x < X[2]) return u.at(exp(mix(x, 1, l1, lf)));
      if (x < X[3]) return u.at(exp(mix(x, 2, lf, lq)));
      if (x < X[4]) return u.at(mix(x, 3, q, mid));
      return ends ? u.beforeEnd(exp(mix(x, 4, lq, last))) : u.at(exp(mix(x, 4, lm, hi)));
    },
    of(w) {
      const t = typeof w === 'number' ? w : w.t, left = typeof w === 'number' ? u.tEnd - w : w.left, l = log(max(t, 1e-300));
      if (l < l1) return unmix(l, 0, l0, l1);
      if (t < f) return unmix(l, 1, l1, lf);
      if (t < q) return unmix(l, 2, lf, lq);
      if (ends ? left > q : t < mid) return unmix(t, 3, q, mid);
      return ends ? unmix(log(max(1e-300, left)), 4, lq, last) : unmix(l, 4, lm, hi);
    },
  };
}

// ------------------------------------------------------------------ the web of matter
// Lumps drawn by chance with the measured strength at every size (the power above), then moved. First by the straight paths Zel'dovich found
// in 1970 with the next correction (2LPT, Scoccimarro 1998), which holds until streams of matter cross. Then, step by step, by gravity itself on a mesh, with
// the steps of FastPM (Feng et al. 2016), which keep the large waves exact however few the steps are.

/** Fourier transform of a cube of real numbers, n a power of two. k holds pairs (real, imaginary) for kx, ky of 0..n-1 and kz of 0..n/2. */
export class Cube {
  readonly n: number; readonly h: number;
  private tw: Float64Array; private a: Float64Array; private b: Float64Array;
  constructor(n: number) {
    this.n = n; this.h = n / 2; this.tw = new Float64Array(2 * n); this.a = new Float64Array(2 * n); this.b = new Float64Array(2 * n);
    for (let i = 0; i < n; i++) { this.tw[2 * i] = cos((2 * PI * i) / n); this.tw[2 * i + 1] = -sin((2 * PI * i) / n); }
  }
  /** One line of m numbers in this.a, forward; the result is in the returned buffer. The way back: swap real and imaginary parts outside. */
  private line(m: number): Float64Array {
    let x = this.a, y = this.b; const tw = this.tw, n = this.n;
    for (let l = m, s = 1; l > 1;) {
      if (l % 4 === 0) {
        const q4 = l >> 2, t = n / l;
        for (let p = 0; p < q4; p++) {
          const c1 = tw[2 * p * t], s1 = tw[2 * p * t + 1], c2 = tw[4 * p * t], s2 = tw[4 * p * t + 1], c3 = tw[6 * p * t], s3 = tw[6 * p * t + 1];
          for (let q = 0; q < s; q++) {
            const i0 = 2 * (q + s * p), i1 = i0 + 2 * s * q4, i2 = i1 + 2 * s * q4, i3 = i2 + 2 * s * q4, o = 2 * (q + 4 * s * p), d = 2 * s;
            const ar = x[i0] + x[i2], ai = x[i0 + 1] + x[i2 + 1], br = x[i0] - x[i2], bi = x[i0 + 1] - x[i2 + 1];
            const cr = x[i1] + x[i3], ci = x[i1 + 1] + x[i3 + 1], dr = -(x[i1 + 1] - x[i3 + 1]), di = x[i1] - x[i3];
            y[o] = ar + cr; y[o + 1] = ai + ci;
            let u = br - dr, v = bi - di; y[o + d] = u * c1 - v * s1; y[o + d + 1] = u * s1 + v * c1;
            u = ar - cr; v = ai - ci; y[o + 2 * d] = u * c2 - v * s2; y[o + 2 * d + 1] = u * s2 + v * c2;
            u = br + dr; v = bi + di; y[o + 3 * d] = u * c3 - v * s3; y[o + 3 * d + 1] = u * s3 + v * c3;
          }
        }
        l >>= 2; s <<= 2;
      } else { // only the last stage can be odd: l = 2
        for (let q = 0; q < s; q++) { const i = 2 * q, j = i + 2 * s; y[i] = x[i] + x[j]; y[i + 1] = x[i + 1] + x[j + 1]; y[j] = x[i] - x[j]; y[j + 1] = x[i + 1] - x[j + 1]; }
        l >>= 1; s <<= 1;
      }
      const z = x; x = y; y = z;
    }
    return x;
  }
  private across(k: Float64Array, back: boolean): void {
    const { n, h, a } = this, w = 2 * (h + 1), r = back ? 1 : 0, i = 1 - r;
    for (let x = 0; x < n; x++) for (let z = 0; z <= h; z++) {
      const o = x * n * w + 2 * z;
      for (let y = 0; y < n; y++) { a[2 * y] = k[o + y * w + r]; a[2 * y + 1] = k[o + y * w + i]; }
      const f = this.line(n);
      for (let y = 0; y < n; y++) { k[o + y * w + r] = f[2 * y]; k[o + y * w + i] = f[2 * y + 1]; }
    }
    const W = n * w;
    for (let y = 0; y < n; y++) for (let z = 0; z <= h; z++) {
      const o = y * w + 2 * z;
      for (let x = 0; x < n; x++) { a[2 * x] = k[o + x * W + r]; a[2 * x + 1] = k[o + x * W + i]; }
      const f = this.line(n);
      for (let x = 0; x < n; x++) { k[o + x * W + r] = f[2 * x]; k[o + x * W + i] = f[2 * x + 1]; }
    }
  }
  forward(v: Float64Array, k: Float64Array): void {
    const { n, h, a, tw } = this, w = 2 * (h + 1);
    for (let j = 0; j < n * n; j++) {
      for (let z = 0; z < n; z++) a[z] = v[j * n + z];
      const f = this.line(h), o = j * w;
      for (let z = 0; z <= h; z++) {
        const p = 2 * (z % h), q = 2 * ((h - z) % h), er = (f[p] + f[q]) / 2, ei = (f[p + 1] - f[q + 1]) / 2, or = (f[p + 1] + f[q + 1]) / 2, oi = (f[q] - f[p]) / 2;
        const c = z === h ? -1 : tw[2 * z], s = z === h ? 0 : tw[2 * z + 1];
        k[o + 2 * z] = er + or * c - oi * s; k[o + 2 * z + 1] = ei + or * s + oi * c;
      }
    }
    this.across(k, false);
  }
  /** Adds up all waves; no division by n^3. Destroys k. */
  back(k: Float64Array, v: Float64Array): void {
    this.across(k, true);
    const { n, h, a, tw } = this, w = 2 * (h + 1);
    for (let j = 0; j < n * n; j++) {
      const o = j * w;
      for (let z = 0; z < h; z++) {
        const p = o + 2 * z, q = o + 2 * (h - z), er = k[p] + k[q], ei = k[p + 1] - k[q + 1], dr = k[p] - k[q], di = k[p + 1] + k[q + 1], c = tw[2 * z], s = -tw[2 * z + 1];
        const or = dr * c - di * s, oi = dr * s + di * c;
        a[2 * z + 1] = er - oi; a[2 * z] = ei + or; // swapped, for the way back
      }
      const f = this.line(h);
      for (let z = 0; z < h; z++) { v[j * n + 2 * z] = f[2 * z + 1]; v[j * n + 2 * z + 1] = f[2 * z]; }
    }
  }
}

export interface WebOptions {
  n?: number; // points along a side: 32, 64 or 128. Default 64
  box?: number; // side of the cube today, light years. Default 5e8
  seed?: number;
  mesh?: number; // cells along a side for gravity. Default 2 n, at most 128
  steps?: number; // of gravity. Default 16
}
export interface Web {
  n: number; count: number; box: number;
  suns: number; // each point stands for this much matter
  /** Side of the cube at a time, light years. */
  side(t: When): number;
  /** Where every point is at a time: x, y, z from 0 to 1 across the cube, three numbers a point. What leaves on one side comes in on the other. */
  place(t: When, out: Float32Array): void;
  /** How crowded it is round every point: 1 is the average, 200 and more is inside a lump that holds together. */
  crowd(place: Float32Array, out: Float32Array): void;
  /** One step of gravity. False when there is nothing left to do; `done` goes from 0 to 1. */
  step(): boolean;
  readonly done: number;
  /** Until when the web has been followed. After that `place` keeps the last picture (in the cube, which goes on growing). */
  until: number;
  /** For drawing on the graphics card: shift of every point from its even start, in cubes. start = (i + 0.5) / n, with x changing slowest.
   *  Before gravity: shift = growth * first + growth^2 * second. After it: the sum of four frames with the weights below, frames[k] belonging to growth k * every. */
  first: Float32Array; second: Float32Array; frames: Float32Array[]; every: number;
  weights(t: When): { from: number; w: [number, number, number, number] };
}

const mixBits = (h: number): number => { h = Math.imul(h ^ (h >>> 16), 0x7feb352d); h = Math.imul(h ^ (h >>> 15), 0x846ca68b); return (h ^ (h >>> 16)) >>> 0; };
/** Two bell-shaped random numbers that belong to one wave: the same for every number of points and every recipe, so the same lumps come back. */
function chance(seed: number, i: number, j: number, k: number): [number, number] {
  let h = mixBits(seed + 0x9e3779b9); h = mixBits(h ^ (i + 0x10000)); h = mixBits(h ^ (j + 0x20000)); h = mixBits(h ^ (k + 0x40000));
  const a = (h + 0.5) / 4294967296, b = mixBits(h ^ 0x5bd1e995) / 4294967296, r = sqrt(-2 * log(a));
  return [r * cos(2 * PI * b), r * sin(2 * PI * b)];
}

export function makeWeb(u: Cosmos, options: WebOptions = {}): Web {
  const n = options.n ?? 64, box = options.box ?? 5e8, seed = options.seed ?? 1, steps = options.steps ?? 16, m = options.mesh ?? min(128, 2 * n), count = n ** 3;
  const cube = new Cube(n), h = n / 2, w = 2 * (h + 1), L = box / MLY, V = L ** 3, dk = (2 * PI) / L;
  const freq = (i: number, N: number): number => (i > N / 2 ? i - N : i);
  // ---- the waves
  const waves = new Float64Array(n * n * w), work = new Float64Array(n * n * w), real = new Float64Array(count);
  const LK = 512, l0 = log(dk * 0.99), l1 = log(dk * n), amp = Float64Array.from({ length: LK + 1 }, (_, i) => sqrt(u.inner.power(exp(l0 + ((l1 - l0) * i) / LK)) / (2 * V)));
  for (let x = 0; x < n; x++) for (let y = 0; y < n; y++) for (let z = 0; z < h; z++) {
    const i = freq(x, n), j = freq(y, n), q = i * i + j * j + z * z;
    if (!q || x === h || y === h) continue;
    const other = z === 0 && (j < 0 || (j === 0 && i < 0)), s = other ? -1 : 1; // half of the flat waves mirror the other half
    const [a, b] = chance(seed, s * i, s * j, z), y_ = ((log(dk * sqrt(q)) - l0) / (l1 - l0)) * LK, f = min(LK - 1, floor(y_)), A = amp[f] + (amp[f + 1] - amp[f]) * (y_ - f), o = (x * n + y) * w + 2 * z;
    waves[o] = a * A; waves[o + 1] = s * b * A;
  }
  /** out = sum over waves of f(i, j, k) times the wave, times i (the root of -1) if `turn`. */
  const sum = (src: Float64Array, f: (i: number, j: number, k: number, q: number) => number, turn: boolean): void => {
    for (let x = 0; x < n; x++) for (let y = 0; y < n; y++) for (let z = 0; z <= h; z++) {
      const i = freq(x, n), j = freq(y, n), q = i * i + j * j + z * z, o = (x * n + y) * w + 2 * z;
      const c = !q || x === h || y === h || z === h ? 0 : f(i, j, z, q);
      if (turn) { work[o] = -src[o + 1] * c; work[o + 1] = src[o] * c; } else { work[o] = src[o] * c; work[o + 1] = src[o + 1] * c; }
    }
    cube.back(work, real);
  };
  const first = new Float32Array(3 * count), second = new Float32Array(3 * count);
  const pick = [(i: number): number => i, (_: number, j: number): number => j, (_: number, __: number, k: number): number => k];
  for (let c = 0; c < 3; c++) { sum(waves, (i, j, k, q) => pick[c](i, j, k) / q / (2 * PI), true); for (let p = 0; p < count; p++) first[3 * p + c] = real[p]; }
  { // the second correction
    const S = new Float64Array(count), D: Float64Array[] = [];
    for (let c = 0; c < 3; c++) { sum(waves, (i, j, k, q) => pick[c](i, j, k) ** 2 / q, false); D.push(real.slice()); }
    for (let p = 0; p < count; p++) S[p] = D[0][p] * D[1][p] + D[0][p] * D[2][p] + D[1][p] * D[2][p];
    for (const [a, b] of [[0, 1], [0, 2], [1, 2]]) { sum(waves, (i, j, k, q) => (pick[a](i, j, k) * pick[b](i, j, k)) / q, false); for (let p = 0; p < count; p++) S[p] -= real[p] * real[p]; }
    const T = new Float64Array(n * n * w); cube.forward(S, T);
    for (let i = 0; i < T.length; i++) T[i] *= 3 / 7 / count;
    for (let c = 0; c < 3; c++) { sum(T, (i, j, k, q) => pick[c](i, j, k) / q / (2 * PI), true); for (let p = 0; p < count; p++) second[3 * p + c] = real[p]; }
  }
  const moves = sqrt(first.reduce((q, v) => q + v * v, 0) / first.length); // typical shift for growth 1, in cubes
  // ---- how far to follow it
  const Dnow = u.growth(u.today), Dend = min(u.inner.most() * (u.end.kind === 'crunch' ? 2 : 1), 2.5 * Dnow), every = Dend / steps;
  const frames: Float32Array[] = [];
  let mom: Float32Array | null = null, pm: { cube: Cube; rho: Float64Array; k: Float64Array; w: Float64Array } | null = null, at = 0;
  const push = (D: number): number => u.inner.push(u.inner.when(D));

  /** Pull of all matter on every point, in cubes: kicks `mom` by `f` times it. */
  const pull = (shift: Float32Array, D: number, f: number): void => {
    // Waves finer than the points stand apart show only the even start itself, not matter, until the points have moved. Taken in too early
    // they pull up to twice too hard; so they come in while the points move from 0.15 to 0.5 of the way to their neighbours.
    const x = clamp((D * moves * n - 0.15) / 0.35, 0, 1), fine = x * x * (3 - 2 * x);
    const { cube: C3, rho, k, w: W } = pm!, H = m / 2, ww = 2 * (H + 1);
    spreadOut(shift, rho, m); C3.forward(rho, k);
    for (let c = 0; c < 3; c++) {
      for (let x = 0; x < m; x++) for (let y = 0; y < m; y++) for (let z = 0; z <= H; z++) {
        const i = freq(x, m), j = freq(y, m), q = i * i + j * j + z * z, o = (x * m + y) * ww + 2 * z;
        const e = !q || x === H || y === H || z === H ? 0 : ((c === 0 ? i : c === 1 ? j : z) / q / (2 * PI) / count) * (abs(i) < h && abs(j) < h && z < h ? 1 : fine);
        W[o] = -k[o + 1] * e; W[o + 1] = k[o] * e;
      }
      C3.back(W, rho); // rho is free from here on: it carries one component of the pull
      gather(shift, rho, m, (p, v) => { mom![3 * p + c] += f * v; });
    }
  };
  /** Shares each point among the eight cells round it. */
  const cells = (shift: Float32Array, M: number, each: (p: number, i: Int32Array, g: Float64Array) => void): void => {
    const idx = new Int32Array(8), g = new Float64Array(8); let p = 0;
    for (let a = 0; a < n; a++) for (let b = 0; b < n; b++) for (let c = 0; c < n; c++, p++) {
      let x = (a + 0.5) / n + shift[3 * p], y = (b + 0.5) / n + shift[3 * p + 1], z = (c + 0.5) / n + shift[3 * p + 2];
      x = (x - floor(x)) * M; y = (y - floor(y)) * M; z = (z - floor(z)) * M;
      const i = floor(x), j = floor(y), k = floor(z), dx = x - i, dy = y - j, dz = z - k;
      const i0 = (i % M) * M * M, i1 = ((i + 1) % M) * M * M, j0 = (j % M) * M, j1 = ((j + 1) % M) * M, k0 = k % M, k1 = (k + 1) % M, ex = 1 - dx, ey = 1 - dy, ez = 1 - dz;
      idx[0] = i0 + j0 + k0; idx[1] = i0 + j0 + k1; idx[2] = i0 + j1 + k0; idx[3] = i0 + j1 + k1; idx[4] = i1 + j0 + k0; idx[5] = i1 + j0 + k1; idx[6] = i1 + j1 + k0; idx[7] = i1 + j1 + k1;
      g[0] = ex * ey * ez; g[1] = ex * ey * dz; g[2] = ex * dy * ez; g[3] = ex * dy * dz; g[4] = dx * ey * ez; g[5] = dx * ey * dz; g[6] = dx * dy * ez; g[7] = dx * dy * dz;
      each(p, idx, g);
    }
  };
  const spreadOut = (shift: Float32Array, rho: Float64Array, M: number): void => { rho.fill(0); cells(shift, M, (_, i, g) => { for (let q = 0; q < 8; q++) rho[i[q]] += g[q]; }); };
  const gather = (shift: Float32Array, v: Float64Array, M: number, take: (p: number, v: number) => void): void => cells(shift, M, (p, i, g) => { let s = 0; for (let q = 0; q < 8; q++) s += v[i[q]] * g[q]; take(p, s); });

  const early = (D: number, out: Float32Array): void => { for (let i = 0; i < 3 * count; i++) out[i] = D * (first[i] + D * second[i]); };
  const step = (): boolean => {
    if (at >= steps) return false;
    if (!pm) {
      pm = { cube: m === n ? cube : new Cube(m), rho: new Float64Array(m ** 3), k: new Float64Array(m * m * (m + 2)), w: new Float64Array(m * m * (m + 2)) };
      frames.push(new Float32Array(3 * count)); const f = new Float32Array(3 * count); early(every, f); frames.push(f); at = 1;
      mom = new Float32Array(3 * count); const g = push(every); for (let i = 0; i < 3 * count; i++) mom[i] = g * (first[i] + 2 * every * second[i]);
      pull(f, every, (push(1.5 * every) - g) / every);
    } else {
      const D = at * every, half = 1 / push(D + every / 2), a = frames[at], b = new Float32Array(3 * count);
      for (let i = 0; i < 3 * count; i++) b[i] = a[i] + every * half * mom![i];
      frames.push(b); at++;
      if (at < steps) pull(b, D + every, (push(D + 1.5 * every) - push(D + 0.5 * every)) / (D + every)); else { pm = null; mom = null; }
    }
    return at < steps;
  };
  const weights: Web['weights'] = (t) => {
    const x = clamp(u.growth(t) / every, 0, at), i = min(max(0, at - 1), floor(x)), k = x - i; // through four frames in a row; at the ends the outer one is made up
    const a = -0.5 * k + k * k - 0.5 * k ** 3, b = 1 - 2.5 * k * k + 1.5 * k ** 3, c = 0.5 * k + 2 * k * k - 1.5 * k ** 3, d = -0.5 * k * k + 0.5 * k ** 3;
    if (i === 0) return { from: 0, w: [b + 2 * a, c - a, d, 0] };
    if (i + 2 > at) return { from: i - 1, w: [a, b - d, c + 2 * d, 0] };
    return { from: i - 1, w: [a, b, c, d] };
  };
  const place: Web['place'] = (t, out) => {
    const D = min(u.growth(t), Dend), use = at > 1 && D > every && D <= at * every;
    let A: Float32Array = first, B: Float32Array = second, C_: Float32Array = first, E_: Float32Array = first, wa = D, wb = D * D, wc = 0, wd = 0;
    if (use) { const q = weights(t), f = (i: number): Float32Array => frames[min(at, q.from + i)]; [wa, wb, wc, wd] = q.w; A = f(0); B = f(1); C_ = f(2); E_ = f(3); }
    let p = 0;
    for (let a = 0; a < n; a++) for (let b = 0; b < n; b++) for (let c = 0; c < n; c++) for (let q = 0; q < 3; q++, p++) {
      const x = ((q === 0 ? a : q === 1 ? b : c) + 0.5) / n + (use ? wa * A[p] + wb * B[p] + wc * C_[p] + wd * E_[p] : wa * A[p] + wb * B[p]);
      out[p] = x - floor(x);
    }
  };
  const near = new Float64Array(count);
  const crowd: Web['crowd'] = (pos, out) => {
    // the cells are as wide as the points were apart at the start
    const shift = new Float32Array(3 * count); let p = 0;
    for (let a = 0; a < n; a++) for (let b = 0; b < n; b++) for (let c = 0; c < n; c++, p += 3) { shift[p] = pos[p] - (a + 0.5) / n; shift[p + 1] = pos[p + 1] - (b + 0.5) / n; shift[p + 2] = pos[p + 2] - (c + 0.5) / n; }
    spreadOut(shift, near, n); gather(shift, near, n, (i, v) => { out[i] = v; });
  };
  return {
    n, count, box, suns: ((((u.recipe.matter * OURS.m) * CRIT) * (box * LY) ** 3) / SUN_KG) / count, side: (t) => box * u.at(t).a, place, crowd, step, get done() { return at / steps; },
    until: u.inner.when(Dend), first, second, frames, every, weights,
  };
}
