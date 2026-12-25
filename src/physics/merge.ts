// Two black holes, or two neutron stars, circle closer and become one; and the wave they send out.
//
// The wave is one published model from the first slow turn to the last ringing: IMRPhenomD (Husa et al. 2016, arXiv 1508.07250; Khan et al.
// 2016, arXiv 1508.07253): post-Newtonian theory while the two are far apart, joined smoothly to a merger and a ringing that were fitted to
// computer solutions of Einstein's equations ("numerical relativity"). For two neutron stars the pull of their tides is added with NRTidalv2
// (Dietrich et al. 2019, arXiv 1905.06011). What is left at the end comes from fits to hundreds of such solutions: mass and spin
// (Jimenez-Forteza et al. 2017, arXiv 1611.00332), the greatest power (Keitel et al. 2017, arXiv 1612.09566), the push the new hole gets
// (Healy & Lousto 2018, arXiv 1801.08162). The ringing is that of a spinning hole (Teukolsky's equation, solved with Leaver's method; the
// table below was computed for this file; the tests solve it again and compare with published fits). Every coefficient was read from the papers'
// own files. All sources, choices and errors: docs/credits-merge.md
//
// HOW TO USE IT
//   import { makeMerger, realEvents } from './merge.ts';
//   const g = makeMerger(realEvents[0].spec);        // GW150914. Or { m1: 30, m2: 20, s1: 0.5, mpc: 400, tilt: 20 }. About 20 ms.
//   const s = g.at(-0.05);                           // 0.05 seconds before the wave is strongest; about 0.2 microseconds
//   s.a, s.b                                         // where the two are, km, orbit in the x-y plane, turning from x to y
//   s.distance, s.turns, s.speed, s.power, s.sent    // km, turns a second, share of the speed of light, Suns of light, Suns of mass sent out so far
//   g.wave(-0.05, { km: 1000, tilt: 60 })            // { plus, cross } for a watcher 1,000 km away, 60 degrees from the axis of the orbit
//   g.atEarth(-0.05)                                 // the same on Earth, by a clock on Earth, and how far it squeezes the Earth
//   g.end                                            // mass, spin, size, ringing and kick of what is left
//   g.sound({ octaves: 'auto' })                     // { data: Float32Array, rate, octaves, note }
//   g.ripple(data, t, 20000)                         // fills a strip of numbers that a shader turns into the pattern in space (rippleGlsl)
//   g.facts(t), g.events, g.sure(t), g.now(t)        // words
//
// TIME. t is in seconds on a clock near the pair; 0 is when the wave is strongest, before is negative. Any t works: before g.first (millions
// of years before) the simplest rule takes over, and it goes on for ever. A wave needs time to travel: "at t" always means the moment it left. A clock on
// Earth runs (1 + z) times longer because space grew on the way; atEarth, sound and since use Earth's clock, everything else the near one.
// Nothing here is random, and nothing is remembered between calls: at(t) gives the same for the same t, forwards, backwards or after a jump.
//
// COST (laptop, Node 22). makeMerger 20 to 30 ms (two neutron stars 5 ms), at 0.2 us, wave 0.1 us, ripple with 512 points 0.02 ms, facts 0.01 ms, 60 s of sound 0.2 s.

export type V3 = [number, number, number];
export type Kind = 'holes' | 'stars' | 'mixed'; // two black holes, two neutron stars, a hole and a neutron star
export type Sure = 'measured' | 'predicted' | 'unknown';
export interface Fact { label: string; value: string; note?: string; sure?: Sure }

export interface MergerSpec {
  m1: number; // Suns
  m2: number;
  s1?: number; // spin along the axis of the orbit, -1 (against the orbit) to 1 (with it)
  s2?: number;
  kind?: Kind; // default 'holes'
  mpc?: number; // luminosity distance from Earth, millions of parsecs. Default 400
  z?: number; // redshift; if left out it follows from mpc and the measured growth of the universe
  tilt?: number; // degrees between the axis of the orbit and the line to Earth: 0 = we look down on the orbit, 90 = from the side. Default 30
  tides?: number; // two neutron stars: how easily they are pulled out of shape ("Lambda tilde"). Default from their mass and an 11.9 km radius
  event?: string; // name of a real event of the list below: its words, and for GW170817 the light that followed, come with it
}

export interface Watcher { km?: number; mpc?: number; z?: number; tilt?: number; turn?: number }

export interface MergerState {
  t: number; // seconds, near clock
  /** spiral: circling closer. merge: the last plunge, until the wave is strongest. ring: one hole, shaking. quiet: under a thousandth of the peak is left. */
  phase: 'spiral' | 'merge' | 'ring' | 'quiet';
  joined: boolean; // one skin (horizon) round both, or for neutron stars: they touch
  a: V3; // km, the first body from the middle of mass
  b: V3;
  distance: number; // km between the centres. After `joined` it only runs down to 0 to give the picture something smooth: nobody can see it
  angle: number; // radians, how far they have turned; 0 at t = 0
  turns: number; // turns a second
  hz: number; // of the wave: two waves for each turn
  speed: number; // of one past the other, share of the speed of light
  speedA: number; // of each round the middle, share of the speed of light
  speedB: number;
  strength: number; // km. Size of the wave times distance, for a watcher over the axis: at d km everything is stretched by strength / d
  power: number; // Suns of light (3.828e26 watts each)
  watts: number;
  sent: number; // Suns of mass turned into waves since they were far apart
  mass: number; // Suns, what is left
  shake: number; // 0 to 1: how strongly the new hole still shakes (its wave against the peak); 0 before `joined`
  shakeAngle: number; // radians: the long side of its bulge points here
}

export interface End {
  known: boolean; // false for two neutron stars: nobody saw what was left
  mass: number; // Suns
  massError: number; // of the fit
  spin: number; // share of the greatest possible
  spinError: number;
  radius: number; // km of the horizon
  kick: number; // km/s, for spins along the axis
  ringHz: number; // near clock
  ringMs: number; // time to fall to 37%
  sent: number; // Suns
  peakPower: number; // Suns of light
  peakWatts: number;
  areaBefore: number; // km2, horizons of the two
  areaAfter: number;
}

export interface EarthView {
  t: number; // seconds on Earth's clock before (-) or after the strongest wave arrives
  plus: number; cross: number; // how much a length changes, as a share
  size: number; // the larger of the two shapes at this moment
  hz: number; // as heard here
  /** metres: how much wider and narrower Earth gets, peak of this wave to rest: half the strain times 12,742 km. */
  earth: number;
  protons: number; // the same in widths of a proton
  arm: number; // metres: difference between the two 4 km arms of LIGO at best, arms along the squeeze
}

export interface SoundOptions {
  rate?: number; // samples a second, default 44100
  /** Whole octaves up. 0 = true pitch. 'auto' = as few as bring the last note to 200 Hz or more. */
  octaves?: number | 'auto';
  /** 'faster' plays the true wave quicker, every beat of it kept (default). 'same length' keeps the true time and doubles the beats for each octave. */
  how?: 'faster' | 'same length';
  /** Lasts this many times longer than real, at the same pitch: for a picture in slow motion. Beats are repeated, and the note says so. */
  slower?: number;
  seconds?: number; // longest sound before the merger, default 60
  fromHz?: number; // start where the wave reaches this pitch (before shifting), default 20
}
export interface Sound { data: Float32Array; rate: number; octaves: number; zero: number /* index of t = 0 */; seconds: number; peakHz: number; note: string }
export interface MergerEvent { t: number; text: string; sure: Sure }

export interface Merger {
  spec: Required<Pick<MergerSpec, 'm1' | 'm2' | 's1' | 's2' | 'kind' | 'mpc' | 'z' | 'tilt'>> & MergerSpec;
  total: number; // Suns
  /** km: horizons of the two holes, or the surfaces of the neutron stars (11.9, or as `tides` asks). */
  radiusA: number;
  radiusB: number;
  first: number; // seconds, earliest t that is worked out (negative)
  joined: number; // seconds, when one horizon goes round both (for neutron stars: they touch)
  last: number; // seconds, when a thousandth of the peak is left
  end: End;
  inRange: boolean; // masses and spins inside what the model was checked against
  at(t: number, out?: MergerState): MergerState;
  wave(t: number, w?: Watcher): { plus: number; cross: number };
  atEarth(t: number): EarthView;
  /** Years the wave was on its way to Earth. */
  travel: number;
  /** The strongest wave on Earth for this tilt, and for one who looks straight down on the orbit. */
  peakAtEarth: { size: number; best: number; hz: number };
  /** Earth's clock: how long, and for how many waves, the pair is heard from this pitch until the wave is strongest. */
  since(hz: number): { seconds: number; waves: number };
  /** Near clock: when the wave has this pitch, as heard near the pair. */
  when(hz: number): number;
  /** Two numbers for each point, from the middle out to `reach` km: size times distance (km), and angle of the wave there minus that in the middle now.
   *  Returns the angle in the middle now (0 to 2 pi) and the distance inside which it is not yet a wave. */
  ripple(out: Float32Array, t: number, reach: number): { angle: number; near: number };
  /** The pattern at one place (km from the middle) and moment; the same as the shader computes. */
  rippleAt(x: number, y: number, z: number, t: number): { plus: number; cross: number };
  sound(o?: SoundOptions): Sound;
  events: MergerEvent[];
  now(t: number): string;
  facts(t: number): Fact[];
  sure(t: number): { all: Sure; parts: { what: string; sure: Sure; why: string }[] };
}

const { PI, sqrt, abs, min, max, exp, log, cos, sin, atan2, hypot, floor, ceil, round, cbrt } = Math;
const TAU = 2 * PI;
const EULER = 0.5772156649015329;
const LIGHT = 299792.458; // km/s
const GM_S = 1.3271244e20; // m3/s2, one Sun (IAU 2015, nominal)
const SEC = GM_S / (LIGHT * 1000) ** 3; // seconds in one solar mass: 4.9255e-6
const KM = SEC * LIGHT; // km in one solar mass: 1.47663
const L_SUN = 3.828e26; // W (IAU 2015, nominal)
const SUN_KG = GM_S / 6.6743e-11; // CODATA 2018 G
const MC2 = SUN_KG * (LIGHT * 1000) ** 2; // J in one Sun
const MPC_KM = 3.0856775814913673e19;
const EARTH_KM = 2 * 6371.0084;
const PROTON = 2 * 0.84075e-15; // m, width (CODATA 2022)
const NS_KM = 11.9; // radius of both stars of GW170817, +-1.4 (arXiv 1805.11581)
const Y22 = sqrt(5 / (4 * PI)); // |h22| to the plus shape seen along the axis
const clamp = (x: number, a: number, b: number): number => min(b, max(a, x));
const smooth = (t: number): number => { t = clamp(t, 0, 1); return t * t * t * (10 + t * (6 * t - 15)); };

// ------------------------------------------------------------------ what is left: fits to numerical relativity
/** Final spin and share of the mass sent out: arXiv 1611.00332, eqs. 10-28, coefficients from its ancillary files. */
export function remnant(m1: number, m2: number, s1: number, s2: number): { mass: number; spin: number } {
  if (m2 > m1) [m1, m2, s1, s2] = [m2, m1, s2, s1];
  const M = m1 + m2, x1 = m1 / M, x2 = m2 / M, n = x1 * x2, n2 = n * n, n3 = n2 * n, dm = sqrt(max(0, 1 - 4 * n)), d = s1 - s2;
  const tot = x1 * x1 * s1 + x2 * x2 * s2, S = tot / (x1 * x1 + x2 * x2);
  const p3 = (f0: number, f1: number, f2: number): number => f0 + f1 * n + f2 * n2 + (64 - 64 * f0 - 16 * f1 - 4 * f2) * n3;
  const b1 = 1.0009563702914628 * p3(0, 4.409160174224525, 0.5118334706832706), b2 = 0.7877509372255369 * p3(0, 8.77367320110712, -32.060648277652994);
  const b3 = 0.6540138407185817 * p3(0, 22.830033250479833, -153.83722669033995), b5 = 0.8396665722805308 * p3(1.8804718791591157, -4.770246856212403, 0);
  const flat = (1.3 * -9.487364155598392 * n3 + 5.24 * 3.8326341618708577 * n2 + 2 * sqrt(3) * n) / (1 + 2.88 * 2.5134875145648374 * n);
  const turn = (0.00954 * b3 * S * S * S + 0.0851 * b2 * S * S - 0.194 * b1 * S) / (1 - 0.579 * b5 * S);
  const spin = tot + flat + turn + 0.3223660562764661 * dm * n2 * (1 + 9.332575956437443 * n) * d - 0.059808322561702126 * n3 * d * d
    + 2.3170397514509933 * dm * n3 * (1 - 3.2624649875884852 * n) * S * d;
  const p2 = (f0: number, f1: number): number => f0 + f1 * n + (16 - 16 * f0 - 4 * f1) * n2;
  const c1 = -0.2091189048177395 * p2(1.8083565298668276, 15.738082204419655), c2 = -0.19709136361080587 * p2(4.271313308472851, 0);
  const c3 = -0.1588185739358418 * p2(31.08987570280556, -243.6299258830685), c5 = 2.9852925538232014 * p2(1.5673498395263061, -0.5808669012986468);
  const still = 3.145145224278187 * n2 * n2 - 0.84667563764404 * n3 + 0.5609904135313374 * n2 + (1 - (2 * sqrt(2)) / 3) * n;
  const gone = (still * (1 + 0.346 * c1 * S + 0.211 * c2 * S * S + 0.128 * c3 * S * S * S)) / (1 - 0.212 * c5 * S)
    - 0.09803730445895877 * dm * n2 * (1 - 3.2283713377939134 * n) * d + 0.01118530335431078 * n3 * d * d - 0.01978238971523653 * dm * n * (1 - 4.91667749015812 * n) * S * d;
  return { mass: M * (1 - gone), spin: clamp(spin, -1, 1) };
}

/** Greatest power in units of c^5/G (3.63e52 W), all shapes of the wave together: arXiv 1612.09566, eq. 11. */
export function peakPower(m1: number, m2: number, s1: number, s2: number): number {
  if (m2 > m1) [m1, m2, s1, s2] = [m2, m1, s2, s1];
  const M = m1 + m2, x1 = m1 / M, x2 = m2 / M, n = x1 * x2, n2 = n * n, n3 = n2 * n, dm = sqrt(max(0, 1 - 4 * n)), d = s1 - s2;
  const S = (x1 * x1 * s1 + x2 * x2 * s2) / (x1 * x1 + x2 * x2);
  const f = (f0: number, f1: number, one: number): number => f0 + f1 * n + (16 * one - 16 * f0 - 4 * f1) * n2;
  const still = 0.8742169580717333 + n * (-2.111792574893241 + n * (35.214103272783646 + n * (-244.94930678226913 + n * (877.1061892200927 - 1172.549896493467 * n))));
  const top = 0.107 * -0.1779843936224084 * S * S * f(31.710537408279116, -273.84758785648336, 1) + 0.465 * 0.9800204548606681 * S * f(1.6281049269810424, -3.6322940180721037, 1)
    + S ** 4 * f(0.21139341988062182, 1.5255885529750841, 0) + S ** 3 * f(-0.23470852321351202, 6.961626779884965, 0);
  const low = 1 - 0.328 * 1.7859209418791981 * S * f(3.0901740789623453, -16.66465705511997, 1) + S * S * f(0.8362061463375388, 0, 0);
  const all = still + top / low + 0.40214125006660567 * n3 * d * d + 3.789116271213293 * dm * n3 * d + 4.273116678713487 * dm * n3 * S * d;
  return n2 * 0.0163792 * all; // the last number: mean of the three codes in the paper's data for two equal holes without spin, over 0.25^2
}

/** km/s, the push the new hole gets when the spins lie along the axis: arXiv 1801.08162, eqs. 19-21 and table VIII. */
export function kick(m1: number, m2: number, s1: number, s2: number): number {
  if (m1 > m2) [m1, m2, s1, s2] = [m2, m1, s2, s1]; // the paper counts the lighter one first
  const M = m1 + m2, x1 = m1 / M, x2 = m2 / M, n = x1 * x2, d = x1 - x2, S = x1 * x1 * s1 + x2 * x2 * s2, D = x2 * s2 - x1 * s1;
  const vm = n * n * d * (-8712 - 6516 * d * d + 3907 * d ** 4);
  const vp = 7499.115 * n * n * (D - 1.73651 * S * d - 0.598144 * D * S - 0.318117 * D * D * d - 0.748613 * S * S * d - 1.749784 * D * S * S - 0.011247 * D ** 3
    - 0.920198 * D * d * d - 0.434318 * S * D * D * d - 1.716134 * S ** 3 * d + 0.619181 * S * d ** 3 + 1.633127 * D * S * d * d - 2.253606 * D * S ** 3 - 0.028194 * S * D ** 3);
  const xi = 2.48924 + 1.428658 * S + 0.558505 * d * D;
  return hypot(vm + vp * cos(xi), vp * sin(xi));
}

// Slowest-fading ringing (l = m = 2) of a hole with spin a: angle and damping per unit of its own mass, at a = 1 - exp(u), u even from ln 1.995 to ln 0.002
const RING_W = [0.29183, 0.322013, 0.353852, 0.387114, 0.421496, 0.456661, 0.492243, 0.527857, 0.563113, 0.597638, 0.631096, 0.663201, 0.693728, 0.722513, 0.749449,
  0.774482, 0.7976, 0.818827, 0.838217, 0.855845, 0.871804, 0.886196, 0.899131, 0.910721, 0.921077, 0.93031, 0.938524];
const RING_D = [0.088039, 0.088994, 0.089171, 0.088704, 0.087655, 0.086047, 0.083889, 0.081193, 0.077992, 0.074346, 0.070335, 0.066058, 0.061615, 0.057105, 0.052614,
  0.048217, 0.04397, 0.039919, 0.036095, 0.032518, 0.029199, 0.026141, 0.023342, 0.020794, 0.018486, 0.016405, 0.014534];
/** Ringing of a black hole: radians and e-folds for each unit of time GM/c^3 of its own mass. */
export function ringing(spin: number): { w: number; d: number } {
  const u0 = log(1.995), x = clamp((log(1 - clamp(spin, -0.995, 0.998)) - u0) / (log(0.002) - u0), 0, 1) * 26, i = min(25, floor(x)), t = x - i;
  const at = (T: number[]): number => {
    const b = T[i], c = T[i + 1], a = i ? T[i - 1] : 3 * b - 3 * c + T[2], e = i < 25 ? T[i + 2] : 3 * c - 3 * b + T[24];
    return b + 0.5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - e + t * (3 * (b - c) + e - a)));
  };
  return { w: at(RING_W), d: at(RING_D) };
}
const horizon = (m: number, a: number): number => KM * m * (1 + sqrt(max(0, 1 - a * a))); // km
const area = (m: number, a: number): number => 8 * PI * (KM * m) ** 2 * (1 + sqrt(max(0, 1 - a * a))); // km2

// ------------------------------------------------------------------ the wave, in units of the total mass: time GM/c3, one 2-2 mode at distance GM/c2
// The coefficient table of arXiv 1508.07253 (its appendix C). Order: l00 l10 | l01 l11 l21 | l02 l12 l22 | l03 l13 l23
const FIT: Record<string, number[]> = {
  r1: [3931.9, -17395.8, 3132.38, 343966, -1.21626e6, -70698, 1.38391e6, -3.96628e6, -60017.5, 803515, -2.09171e6],
  r2: [-40105.5, 112253, 23561.7, -3.47618e6, 1.13759e7, 754313, -1.30848e7, 3.64446e7, 596227, -7.42779e6, 1.8929e7],
  r3: [83208.4, -191238, -210916, 8.71798e6, -2.69149e7, -1.98898e6, 3.0888e7, -8.39087e7, -1.4535e6, 1.70635e7, -4.27487e7],
  v2: [0.814984, 2.57476, 1.16102, -2.36278, 6.77104, 0.757078, -2.72569, 7.11404, 0.176693, -0.797869, 2.11624],
  g1: [0.0069274, 0.0302047, 0.00630802, -0.120741, 0.262716, 0.00341518, -0.107793, 0.27099, 0.000737419, -0.0274962, 0.0733151],
  g2: [1.01034, 0.000899312, 0.283949, -4.04975, 13.2078, 0.103963, -7.02506, 24.7849, 0.030932, -2.6924, 9.60937],
  g3: [1.30816, -0.00553773, -0.0678292, -0.668983, 3.40315, -0.0529658, -0.992379, 4.82068, -0.00613414, -0.384293, 1.75618],
  s1: [2096.55, 1463.75, 1312.55, 18307.3, -43534.1, -833.289, 32047.3, -108609, 452.251, 8353.44, -44531.3],
  s2: [-10114.1, -44631, -6541.31, -266959, 686328, 3405.64, -437508, 1.63182e6, -7462.65, -114585, 674402],
  s3: [22933.7, 230960, 14961.1, 1.19402e6, -3.10422e6, -3038.17, 1.87203e6, -7.30915e6, 42738.2, 467502, -3.06485e6],
  s4: [-14621.7, -377813, -9608.68, -1.71089e6, 4.33292e6, -22366.7, -2.50197e6, 1.02745e7, -85360.3, -570025, 4.39684e6],
  b2: [-3.2827, -9.05138, -12.4154, 55.4716, -106.051, -11.953, 76.807, -155.332, -3.41293, 25.5724, -54.408],
  b3: [-2.51564e-5, 1.97503e-5, -1.83707e-5, 2.18863e-5, 8.25024e-5, 7.15737e-6, -5.578e-5, 1.91421e-4, 5.44717e-6, -3.22061e-5, 7.97402e-5],
  a2: [-0.0702021, -0.162698, -0.187251, 1.13831, -2.83342, -0.17138, 1.71975, -4.53972, -0.0499834, 0.606207, -1.68277],
  a3: [9.59881, -397.054, 16.2021, -1574.83, 3600.34, 27.0924, -1786.48, 5152.92, 11.1757, -577.8, 1808.73],
  a4: [-0.0298949, 1.40221, -0.0735605, 0.833701, 0.224001, -0.0552029, 0.566719, 0.718693, -0.0155074, 0.157503, 0.210768],
  a5: [0.997441, -0.00788445, -0.0590469, 1.39587, -4.51663, -0.0558534, 1.75166, -5.99021, -0.0179453, 0.59651, -2.06089],
};
interface Tone { amp(f: number): number; /** phase, its first and second derivative */ ph(f: number, noTides?: boolean): [number, number, number]; fRing: number; fMerge: number }

/** The wave as a function of its pitch f (in units of 1/mass). x1 >= x2 are the shares of the mass, kap the pull of the tides (0 for holes). */
function tone(x1: number, x2: number, c1: number, c2: number, kap: number): Tone {
  const n = x1 * x2, n2 = n * n, n3 = n2 * n, dl = x1 - x2, cs = (c1 + c2) / 2, ca = (c1 - c2) / 2, P2 = PI * PI;
  const chi = x1 * c1 + x2 * c2 - ((38 * n) / 113) * (c1 + c2), y = chi - 1;
  const fit = (k: string): number => { const l = FIT[k]; return l[0] + l[1] * n + y * (l[2] + l[3] * n + l[4] * n2 + y * (l[5] + l[6] * n + l[7] * n2 + y * (l[8] + l[9] * n + l[10] * n2))); };
  // The remnant the model was tuned with (1508.07250, eqs. 3.6 and 3.8)
  const S = x1 * x1 * c1 + x2 * x2 * c2, Sh = S / (1 - 2 * n);
  const af = S + 2 * sqrt(3) * n - 4.399 * n2 + 9.397 * n3 - 13.181 * n2 * n2 + (-0.085 * S + 0.102 * S * S - 1.355 * S ** 3 - 0.868 * S ** 4) * n
    + (-5.837 * S - 2.097 * S * S + 4.109 * S ** 3 + 2.064 * S ** 4) * n2;
  const gone = ((0.0559745 * n + 0.580951 * n2 - 0.960673 * n3 + 3.35241 * n2 * n2) * (1 + Sh * (-0.00303023 - 2.00661 * n + 7.70506 * n2))) / (1 + Sh * (-0.67144 - 1.47569 * n + 7.30468 * n2));
  const q = ringing(af), fR = q.w / TAU / (1 - gone), fD = q.d / TAU / (1 - gone);

  // Phase while circling: 3.5 post-Newtonian orders (appendix B), then four fitted terms. Written as a sum of c f^p, with two logarithms.
  const k = 3 / (128 * n), w = PI; // phase = k * sum p_i (pi f)^((i - 5) / 3)
  const so5 = (38645 * PI) / 756 - (65 * PI * n) / 9 + dl * (-732985 / 2268 - (140 * n) / 9) * ca + (-732985 / 2268 + (24260 * n) / 81 + (340 * n2) / 9) * cs;
  const pn = [1, 0, 3715 / 756 + (55 * n) / 9, -16 * PI + (113 * dl * ca) / 3 + (113 / 3 - (76 * n) / 3) * cs,
    15293365 / 508032 + (27145 * n) / 504 + (3085 * n2) / 72 + (-405 / 8 + 200 * n) * ca * ca - (405 / 4) * dl * ca * cs + (-405 / 8 + (5 * n) / 2) * cs * cs, so5,
    11583231236531 / 4694215680 - (6848 * EULER) / 21 - (640 * P2) / 3 + (-15737765635 / 3048192 + (2255 * P2) / 12) * n + (76055 * n2) / 1728 - (127825 * n3) / 1296
      - (6848 / 63) * log(64) + (2270 / 3) * PI * dl * ca + ((2270 * PI) / 3 - 520 * PI * n) * cs,
    (77096675 * PI) / 254016 + (378515 * PI * n) / 1512 - (74045 * PI * n2) / 756 + dl * (-25150083775 / 3048192 + (26804935 * n) / 6048 - (1985 * n2) / 48) * ca
      + (-25150083775 / 3048192 + (10566655595 * n) / 762048 - (1042165 * n2) / 3024 + (5345 * n3) / 36) * cs];
  const co: number[] = [], po: number[] = [];
  pn.forEach((c, i) => { if (c) { co.push(k * c * w ** ((i - 5) / 3)); po.push((i - 5) / 3); } });
  [[fit('s1'), 1, 1], [fit('s2'), 0.75, 4 / 3], [fit('s3'), 0.6, 5 / 3], [fit('s4'), 0.5, 2]].forEach(([c, a, p]) => { co.push((c * a) / n); po.push(p); });
  const l5 = k * so5, l6 = -(6848 / 63) * k * cbrt(w); // times ln(pi f), and f^(1/3) ln(pi f)
  const ins = (f: number): [number, number, number] => {
    const L = log(PI * f), r = cbrt(f);
    let p = l5 * L + l6 * r * L, d = l5 / f + (l6 * r * (L / 3 + 1)) / f, e = -l5 / (f * f) + (l6 * r * (1 / 3 - (2 / 3) * (L / 3 + 1))) / (f * f);
    for (let i = 0; i < co.length; i++) { const v = co[i] * f ** po[i]; p += v; d += (po[i] * v) / f; e += (po[i] * (po[i] - 1) * v) / (f * f); }
    return [p, d, e];
  };
  const b2 = fit('b2') / n, b3 = fit('b3') / n, a2 = fit('a2') / n, a3 = fit('a3') / n, a4 = fit('a4') / n, f0 = fit('a5') * fR;
  const mid = (f: number): [number, number, number] => [b2 * log(f) - b3 / 3 / f ** 3, b2 / f + b3 / f ** 4, -b2 / (f * f) - (4 * b3) / f ** 5];
  const late = (f: number): [number, number, number] => {
    const g = f - f0, m = fD * fD + g * g;
    return [-a2 / f + (4 / 3) * a3 * f ** 0.75 + a4 * atan2(g, fD), a2 / (f * f) + a3 * f ** -0.25 + (a4 * fD) / m, (-2 * a2) / f ** 3 - 0.25 * a3 * f ** -1.25 - (2 * a4 * fD * g) / (m * m)];
  };
  // Joined so that value and slope agree at both seams
  const F1 = 0.018, F2 = 0.5 * fR, A = ins(F1), B = mid(F1), q1 = A[1] - B[1], q0 = A[0] - B[0] - q1 * F1;
  const C = mid(F2), D = late(F2), r1 = C[1] + q1 - D[1], r0 = C[0] + q0 + q1 * F2 - D[0] - r1 * F2;

  // Tides, 1905.06011 eqs. 17-21
  const tide = (f: number): number => {
    const v = cbrt(PI * f), x = v * v, x32 = v * x, x2q = x * x, c1t = 3115 / 1248, c3t = -PI, c2t = 28024205 / 3302208, c5t = (-4283 * PI) / 1092, n5 = 90.550822, n3t = -60.253578, d1 = -15.111208, d2 = 8.0641096;
    const d3 = -(c5t + c3t * d1 - n5) / c1t, nn3 = (c1t * c3t - c5t - c3t * d1 + n5) / c1t;
    return ((-kap * 39) / (16 * n)) * x2q * v * ((1 + (c1t + d1) * x + nn3 * x32 + (c2t + c1t * d1 + d2) * x2q + n5 * x2q * v + n3t * x2q * x) / (1 + d1 * x + d3 * x32 + d2 * x2q));
  };
  const ph = (f: number, noTides = false): [number, number, number] => {
    let u: [number, number, number];
    if (f < F1) u = ins(f);
    else if (f < F2) { u = mid(f); u[0] += q0 + q1 * f; u[1] += q1; }
    else { u = late(f); u[0] += r0 + r1 * f; u[1] += r1; }
    if (kap && !noTides) { const h = f * 1e-3, m = tide(f), l = tide(f - h), g = tide(f + h); u[0] += m; u[1] += (g - l) / (2 * h); u[2] += (g - 2 * m + l) / (h * h); }
    return u;
  };

  // Size, as a multiple of the leading term f^(-7/6)
  const am = [1, 0, -323 / 224 + (451 * n) / 168, (27 * dl * ca) / 8 + (27 / 8 - (11 * n) / 6) * cs,
    -27312085 / 8128512 - (1975055 * n) / 338688 + (105271 * n2) / 24192 + (-81 / 32 + 8 * n) * ca * ca - (81 / 16) * dl * ca * cs + (-81 / 32 + (17 * n) / 8) * cs * cs,
    (-85 * PI) / 64 + (85 * PI * n) / 16 + dl * (285197 / 16128 - (1579 * n) / 4032) * ca + (285197 / 16128 - (15317 * n) / 672 - (2227 * n2) / 1008) * cs,
    -177520268561 / 8583708672 + (545384828789 / 5007163392 - (205 * P2) / 48) * n - (3248849057 * n2) / 178827264 + (34473079 * n3) / 6386688
      + (1614569 / 64512 - (1873643 * n) / 16128 + (2167 * n2) / 42) * ca * ca + ((31 * PI) / 12 - (7 * PI * n) / 3) * cs
      + (1614569 / 64512 - (61391 * n) / 1344 + (57451 * n2) / 4032) * cs * cs + dl * ca * ((31 * PI) / 12 + (1614569 / 32256 - (165961 * n) / 2688) * cs)];
  const cAmp = am.map((c, i) => c * PI ** (i / 3)).concat([fit('r1'), fit('r2'), fit('r3')]);
  const aIns = (f: number): number => { const v = cbrt(f); let s = 0; for (let i = cAmp.length - 1; i >= 0; i--) s = s * v + cAmp[i]; return s; };
  const g1 = fit('g1'), g2 = fit('g2'), g3 = fit('g3'), gd = g3 * fD;
  const aLate = (f: number): number => ((g1 * gd) / ((f - fR) ** 2 + gd * gd)) * exp((-g2 * (f - fR)) / gd);
  const slope = (g: (f: number) => number, f: number): number => (g(f + 1e-6) - g(f - 1e-6)) / 2e-6;
  const f1 = 0.014, f3 = abs(g2 < 1 ? fR + (gd * (sqrt(1 - g2 * g2) - 1)) / g2 : fR - gd / g2), f2 = (f1 + f3) / 2;
  const po5 = quartic(f1, f2, f3, aIns(f1), fit('v2'), aLate(f3), slope(aIns, f1), slope(aLate, f3));
  const A0 = sqrt((2 * n) / (3 * cbrt(PI)));
  // Neutron stars merge, and the wave is strongest, at this pitch (1804.02235, eq. 11)
  const mrg = kap ? (0.3586 * sqrt(x2 / x1) * (1 + 3.354e-2 * kap + 4.315e-5 * kap * kap)) / (1 + 7.542e-2 * kap + 2.236e-4 * kap * kap) / TAU : 0;
  const amp = (f: number): number => {
    let a = f < f1 ? aIns(f) : f < f3 ? po5(f) : aLate(f);
    if (kap) {
      const x = cbrt(PI * f) ** 2;
      a = max(0, a - (9 * kap * x ** 5 * (1 + (449 / 108) * x + (22672 / 9) * x ** 2.89)) / (1 + 13477.8 * x ** 4));
    }
    return (A0 * a) / f ** (7 / 6);
  };
  return { amp, ph, fRing: fR, fMerge: mrg };
}
/** 0 below a, 1 above b, endlessly smooth between. */
function planck(f: number, a: number, b: number): number {
  if (f <= a) return 0;
  if (f >= b) return 1;
  return 1 / (exp((b - a) / (f - a) + (b - a) / (f - b)) + 1);
}
/** The fourth-order curve through three values with given slopes at both ends. */
function quartic(a: number, m: number, b: number, va: number, vm: number, vb: number, da: number, db: number): (f: number) => number {
  const L = b - a, D0 = da * L, D1 = db * L, h = (t: number): number => va + t * (D0 + t * (3 * (vb - va) - 2 * D0 - D1 + t * (2 * (va - vb) + D0 + D1)));
  const tm = (m - a) / L, c = (vm - h(tm)) / (tm * tm * (1 - tm) ** 2);
  return (f) => { const t = (f - a) / L; return h(t) + c * t * t * (1 - t) ** 2; };
}

function fft(re: Float64Array, im: Float64Array): void { // turns numbers per pitch into numbers per time, exp(+i...)
  const N = re.length;
  for (let i = 1, j = 0; i < N; i++) {
    let b = N >> 1;
    for (; j & b; b >>= 1) j ^= b;
    j ^= b;
    if (i < j) { let t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t; }
  }
  for (let len = 2; len <= N; len <<= 1) {
    const h = len >> 1, wr = Float64Array.from({ length: h }, (_, i) => cos((TAU * i) / len)), wi = Float64Array.from({ length: h }, (_, i) => sin((TAU * i) / len));
    for (let i = 0; i < N; i += len) for (let k = 0; k < h; k++) {
      const a = i + k, b = a + h, x = re[b] * wr[k] - im[b] * wi[k], y = re[b] * wi[k] + im[b] * wr[k];
      re[b] = re[a] - x; im[b] = im[a] - y; re[a] += x; im[a] += y;
    }
  }
}

/** The whole history in units of the total mass: knots in time with size, angle and pitch of the wave, and mass sent out. */
interface Track { T: Float64Array; A: Float64Array; F: Float64Array; W: Float64Array; E: Float64Array; P: Float64Array; peakP: number; seam: number }

function track(x1: number, x2: number, c1: number, c2: number, kap: number): Track {
  const n = x1 * x2, g = tone(x1, x2, c1, c2, kap), DT = 0.5, early: number[][] = [], late: number[][] = [];
  // Far apart the pitch changes so slowly that each moment has one pitch: time, size and angle then follow from the phase by themselves
  // ("stationary phase"). Rows: time, size, angle, turning of the wave.
  const slow = (f: number, zero: number): number[] => { const p = g.ph(f), t = p[1] / TAU; return [t - zero, g.amp(f) * sqrt(TAU / p[2]), TAU * f * t - p[0], TAU * f]; };
  let off = 0; // between the angles of the two ways
  if (kap) { // neutron stars: this way up to the merger. What follows was never heard: the wave is let fade within about one turn
    // Very soft stars (tides above about 500): in the last few thousandths of a second this way would let the pitch jump. It is held to climb at
    // most 1 / 0.45 times as fast as for two holes
    const zero = g.ph(g.fMerge)[1] / TAU, steps = ceil(log(g.fMerge / 1e-8) / 0.01);
    let late0 = 0, turn0 = 0, e0 = 0, f0 = g.fMerge;
    for (let i = steps; i >= 0; i--) {
      const f = g.fMerge * exp(0.01 * (i - steps)), r = slow(f, zero), rate = g.ph(f)[2], held = max(rate, 0.45 * g.ph(f, true)[2]), e1 = held - rate;
      const d = ((e0 + e1) / 2) * (f0 - f); late0 += d / TAU; turn0 += (d * (f + f0)) / 2; e0 = e1; f0 = f;
      early.push([r[0] - late0, g.amp(f) * sqrt(TAU / held), r[2] - turn0, r[3]]);
    }
    early.reverse();
    const e = early[steps], one = TAU / e[3];
    for (let t = DT; t < 2.7 * one; t += DT) late.push([t, e[1] * exp(-((t / one) ** 2)), e[2] + e[3] * t, e[3]]);
  } else { // black holes: the last few thousand units of time are turned from pitch to time in full
    const at = (t: number): number => (5 / (256 * n * t)) ** 0.375 / PI, fs = max(0.012, at(2500)), fa = max(0.3 * fs, at(9000)), fb = 0.75 * fs;
    const zero = g.ph(g.fRing)[1] / TAU, N = 2 ** ceil(Math.log2(((zero - g.ph(fa)[1] / TAU) * 1.2 + 700) / DT)), df = 1 / (N * DT), lag = zero - N * DT + 450;
    const re = new Float64Array(N), im = new Float64Array(N);
    for (let i = ceil(fa / df); i < N / 2 && i * df < min(0.5, max(0.35, 1.8 * g.fRing)); i++) {
      const f = i * df, a = g.amp(f) * planck(f, fa, fb) * df, p = g.ph(f)[0] - TAU * f * lag;
      re[i] = a * cos(p); im[i] = -a * sin(p);
    }
    fft(re, im);
    const H = (i: number): number => hypot(re[i], im[i]);
    let top = 0; for (let i = 0; i < N; i++) if (H(i) > H(top)) top = i;
    const tp = (top + (0.5 * (H(top - 1) - H(top + 1))) / (H(top - 1) - 2 * H(top) + H(top + 1))) * DT + lag; // the strongest moment
    const j0 = ceil((g.ph(fs)[1] / TAU - lag) / DT), seam = j0 * DT + lag; // the two ways meet where the pitch is fs
    for (let f = 1e-8; f < fs; f *= 1.01) { const r = slow(f, tp); if (r[0] < seam - tp - 0.5 * DT) early.push(r); }
    let fx = fs; for (let i = 0; i < 6; i++) { const p = g.ph(fx); fx -= (p[1] - TAU * seam) / p[2]; }
    let ang = atan2(im[j0], re[j0]), pr = re[j0], pi = im[j0], a = H(j0);
    off = ang - (TAU * fx * seam - g.ph(fx)[0]);
    const left = remnant(x1, x2, c1, c2), ring = ringing(left.spin), wr = ring.w / left.mass, dr = ring.d / left.mass;
    for (let i = j0; i < N - 2; i++) {
      const t = i * DT + lag - tp, u = smooth((t - 15) / 20); // from 15 to 35 units after the peak the numbers hand over to the pure ringing of the new hole
      if (i > j0) {
        ang += (1 - u) * atan2(im[i] * pr - re[i] * pi, re[i] * pr + im[i] * pi) + u * wr * DT;
        a *= exp((1 - u) * log(H(i) / H(i - 1)) - u * dr * DT);
        pr = re[i]; pi = im[i];
      }
      const w = atan2(im[i + 1] * re[i - 1] - re[i + 1] * im[i - 1], re[i + 1] * re[i - 1] + im[i + 1] * im[i - 1]) / (2 * DT);
      late.push([t, a, ang, (1 - u) * w + u * wr]);
      if (t > 60) break;
    }
  }
  const K = early.length + late.length, T = new Float64Array(K), A = new Float64Array(K), F = new Float64Array(K), W = new Float64Array(K), E = new Float64Array(K), P = new Float64Array(K);
  early.forEach((r, i) => { T[i] = r[0]; A[i] = r[1]; F[i] = r[2] + off; W[i] = r[3]; });
  late.forEach((r, i) => { const o = early.length + i; T[o] = r[0]; A[o] = r[1]; F[o] = r[2]; W[o] = r[3]; });
  let z = 0; while (T[z] < 0 && z < K - 2) z++;
  const F00 = F[z] - W[z] * T[z];
  for (let i = 0; i < K; i++) F[i] -= F00;
  // Power. The 2-2 shape by itself; the others with their leading share, 1.384 (1 - 4n) x, plus one number that makes the peak equal to the fit
  const p22 = (i: number): number => { const da = i > early.length && i < K - 1 ? (A[i + 1] - A[i - 1]) / (T[i + 1] - T[i - 1]) : 0; return (da * da + (A[i] * W[i]) ** 2) / (8 * PI); };
  const want = kap ? 0 : peakPower(x1, x2, c1, c2);
  let c = 0, peakP = 0;
  for (let r = 0; r < 4; r++) {
    let b = 0;
    for (let i = 0; i < K; i++) { const x = cbrt(abs(W[i]) / 2) ** 2; P[i] = p22(i) * (1 + (1.3839 * (1 - 4 * n) + c * x) * x); if (P[i] > P[b]) b = i; }
    peakP = P[b];
    if (!want) break;
    const x = cbrt(W[b] / 2) ** 2; c += (want / peakP - 1) * (1 + (1.3839 * (1 - 4 * n) + c * x) * x) / (x * x);
  }
  E[0] = (n * cbrt(W[0] / 2) ** 2) / 2;
  for (let i = 1; i < K; i++) { // power falls as a power law between far knots: integrate it as one
    const s = -T[i - 1], e = -T[i], r = P[i] / P[i - 1];
    if (i < early.length && e > 1) { const m = log(r) / log(e / s); E[i] = E[i - 1] + (abs(m + 1) < 1e-9 ? P[i - 1] * s * log(s / e) : (P[i - 1] * s - P[i] * e) / (m + 1)); }
    else E[i] = E[i - 1] + ((P[i] + P[i - 1]) / 2) * (T[i] - T[i - 1]);
  }
  return { T, A, F, W, E, P, peakP, seam: early.length };
}

// ------------------------------------------------------------------ how far away
/** Redshift for a luminosity distance in Mpc: flat space, H0 = 67.66 km/s/Mpc, matter 0.3111 (Planck 2018, arXiv 1807.06209, table 2). */
export function redshift(mpc: number): number {
  const dl = (z: number): number => { let s = 0; for (let i = 0; i <= 64; i++) s += (i % 64 ? (i % 2 ? 4 : 2) : 1) / sqrt(0.3111 * (1 + (z * i) / 64) ** 3 + 0.6889); return ((1 + z) * (LIGHT / 67.66) * z * s) / 192; };
  let a = 0, b = 1; while (dl(b) < mpc && b < 1e4) b *= 2;
  for (let i = 0; i < 50; i++) { const m = (a + b) / 2; if (dl(m) < mpc) a = m; else b = m; }
  return (a + b) / 2;
}

/** Years on the way for light or waves from redshift z, in the same universe. */
export function travelTime(z: number): number {
  let s = 0; for (let i = 0; i <= 64; i++) { const y = 1 + (z * i) / 64; s += (i % 64 ? (i % 2 ? 4 : 2) : 1) / (y * sqrt(0.3111 * y ** 3 + 0.6889)); }
  return ((z * s) / 192 / 67.66) * (MPC_KM / 3.15576e7);
}

// ------------------------------------------------------------------ the light after GW170817 (AT2017gfo)
// Days after the merger, light in 1e40 erg/s, kelvin, radius in 1e14 cm: Waxman et al. 2018, arXiv 1711.09638, table of blackbody fits to all published data
const GLOW = [[0.5, 78.2, 10266, 3.7], [0.6, 84.5, 10809, 3.6], [0.8, 73.1, 7093, 6], [1, 61.5, 6351, 6.7], [1.2, 49.7, 5707, 7.6], [1.5, 36.9, 4967, 8.9], [2.5, 24.4, 3751, 12],
  [3.5, 18.7, 3160, 15], [4.5, 14.6, 2836, 17], [5.5, 11.6, 2951, 13], [6.5, 8.84, 2505, 17], [7.5, 6.53, 2452, 16], [8.5, 4.69, 2848, 9.5], [9.5, 3.36, 2857, 0],
  [10.5, 2.47, 2963, 0], [11.5, 1.96, 2808, 0], [12.5, 1.4, 2426, 0], [13.5, 0.964, 1641, 0], [14.5, 0.733, 1625, 0], [15.5, 0.328, 1917, 0], [16.5, 0.261, 1917, 0]];
export interface Glow {
  days: number;
  sure: Sure; // 'measured' from 0.45 to 16.5 days; before that nobody looked: 'unknown', and the numbers are 0
  suns: number; // light sent out, Suns
  kelvin: number; // how hot its colour looks
  km: number; // radius of the glowing surface, 0 when it has become see-through and has none
  colour: string;
}
export const kilonova = {
  from: 0.45, to: 16.5, // days
  /** Seconds after the strongest wave when the flash of gamma rays reached Earth: 1.74 +- 0.05 (arXiv 1710.05834). */
  flash: 1.74,
  at(days: number): Glow {
    if (!(days >= 0.45 && days <= 16.5)) return { days, sure: 'unknown', suns: 0, kelvin: 0, km: 0, colour: days < 0.45 ? 'not seen: nobody had found it yet' : 'too faint to follow' };
    let i = 0; while (i < GLOW.length - 2 && GLOW[i + 1][0] < days) i++;
    const a = GLOW[i], b = GLOW[i + 1], f = clamp(log(days / a[0]) / log(b[0] / a[0]), 0, 1), mix = (k: number): number => a[k] ** (1 - f) * b[k] ** f, T = mix(2);
    return { days, sure: 'measured', suns: (mix(1) * 1e33) / L_SUN, kelvin: T, km: a[3] && b[3] ? mix(3) * 1e9 : 0,
      colour: T > 7500 ? 'blue-white' : T > 5500 ? 'white' : T > 3900 ? 'orange' : 'red, most of it infrared, which eyes cannot see' };
  },
  /** How much was thrown out and what it became. Ranges, because the papers differ. */
  metal: {
    thrown: [0.03, 0.08] as [number, number], // Suns, everything thrown out (arXiv 1710.05443, 1710.05463, 1710.11576)
    speed: [0.1, 0.3] as [number, number], // share of the speed of light
    goldEarths: [3, 13] as [number, number], // Earth masses, if the mix is like the Sun's (arXiv 1710.05875)
    text: 'It threw out about 3 to 8 hundredths of a Sun of matter. Much of it became heavy metals. If the mix is like that in our Sun, 3 to 13 Earths of it was gold.',
  },
};

// ------------------------------------------------------------------ what can be asked for
export const LIMITS = { ratio: 25, ratioChecked: 18, spin: 0.99, spinChecked: 0.85, starFrom: 1, starTo: 2.5, starSpin: 0.2 };
/** Why a pair cannot be worked out, in plain words; null if it can. */
export function cannot(s: MergerSpec): string | null {
  const q = max(s.m1, s.m2) / min(s.m1, s.m2), kind = s.kind ?? 'holes', star = (m: number): boolean => m >= LIMITS.starFrom && m <= LIMITS.starTo;
  if (!(s.m1 > 0 && s.m2 > 0 && Number.isFinite(q))) return 'Both masses must be more than zero.';
  if (q > LIMITS.ratio) return `One may be at most ${LIMITS.ratio} times heavier than the other. The computer solutions this rests on go no further.`;
  if (max(abs(s.s1 ?? 0), abs(s.s2 ?? 0)) > LIMITS.spin) return `A spin must be between -${LIMITS.spin} and ${LIMITS.spin}.`;
  if (kind === 'stars' && !(star(s.m1) && star(s.m2))) return `A neutron star here has between ${LIMITS.starFrom} and ${LIMITS.starTo} Suns of mass.`;
  if (kind === 'mixed' && !star(min(s.m1, s.m2))) return `The neutron star must have between ${LIMITS.starFrom} and ${LIMITS.starTo} Suns of mass.`;
  if (kind === 'stars' && max(abs(s.s1 ?? 0), abs(s.s2 ?? 0)) > LIMITS.starSpin) return `Neutron stars here spin with at most ${LIMITS.starSpin}.`;
  return null;
}

// Joining. In 451 computer solutions (SXS catalog, arXiv 1904.04831) one horizon goes round both about 16 +- 9 units of
// time (GM/c3) before the strongest wave: their own times for it, set against this model started from their first turns.
const JOIN = -16;

export function makeMerger(input: MergerSpec): Merger {
  const no = cannot(input);
  if (no) throw new RangeError(no);
  const kind = input.kind ?? 'holes', stars = kind === 'stars', s1 = input.s1 ?? 0, s2 = input.s2 ?? 0, mpc = max(1e-6, input.mpc ?? 400);
  const spec = { ...input, kind, s1, s2, mpc, z: input.z ?? redshift(mpc), tilt: input.tilt ?? 30 };
  const { m1, m2, z } = spec, M = m1 + m2, x1 = m1 / M, x2 = m2 / M, one = M * SEC, km1 = M * KM; // seconds and km in one unit of the total mass
  const real = realEvents.find((e) => e.id === input.event);

  // Tides: Lambda of each star = 0.0093 (GM/Rc2)^-6 (De et al. 2018, arXiv 1804.08583), both with one radius; put together as in 1905.06011, eq. 7
  const lam = (m: number): number => 0.0093 * ((KM * m) / NS_KM) ** -6;
  const usual = (16 / 13) * ((x1 + 12 * x2) * x1 ** 4 * lam(m1) + (x2 + 12 * x1) * x2 ** 4 * lam(m2)), tides = stars ? max(1, input.tides ?? usual) : 0;
  const starKm = NS_KM * (stars ? (tides / usual) ** (1 / 6) : 1); // stars that are pulled out of shape more easily are larger
  const k = m1 >= m2 ? track(x1, x2, s1, s2, (3 / 16) * tides) : track(x2, x1, s2, s1, (3 / 16) * tides);
  const { T, A, F, W, E, P } = k, K = T.length, Z = K - 1;
  let top = 0, most = 0; for (let i = 0; i < K; i++) if (A[i] > most) { most = A[i]; top = i; }
  if (stars) top = k.seam - 1; // where the pitch is that of the merger: t = 0
  const left = remnant(m1, m2, s1, s2), ring = ringing(left.spin), fade = (ring.d * M) / left.mass, gone = stars ? E[Z] : 1 - left.mass / M;
  const scale = gone / E[Z]; // the wave's own sum differs by 1 or 2 in a hundred from the fit; the running total is made to end at the fit

  // State of the wave at time u (units of the mass): size, angle, turning, sent, power
  const S = new Float64Array(5);
  let last = 0; // where the last look-up was: only a place to start the search, it never changes the answer
  const look = (u: number): Float64Array => {
    if (u <= T[0]) { // earlier than the table: the first rule of all, size and pitch as powers of the time left
      const r = u / T[0], w0 = W[0];
      S[0] = A[0] * r ** -0.25; S[1] = F[0] + (8 / 5) * w0 * T[0] * (r ** 0.625 - 1); S[2] = w0 * r ** -0.375; S[3] = E[0] * r ** -0.25; S[4] = P[0] * r ** -1.25;
      return S;
    }
    if (u >= T[Z]) {
      const d = u - T[Z], g = stars ? 0 : exp(-fade * d);
      S[0] = A[Z] * g; S[1] = F[Z] + W[Z] * d; S[2] = W[Z]; S[3] = E[Z]; S[4] = P[Z] * g * g;
      return S;
    }
    let a = last;
    if (!(T[a] <= u && u < T[a + 1])) {
      if (a + 2 < K && T[a + 1] <= u && u < T[a + 2]) a++;
      else { a = 0; let b = Z; while (b - a > 1) { const m = (a + b) >> 1; if (T[m] <= u) a = m; else b = m; } }
      last = a;
    }
    const b = a + 1, h = T[b] - T[a], t = (u - T[a]) / h, t2 = t * t, t3 = t2 * t;
    S[0] = A[a] + t * (A[b] - A[a]);
    S[1] = (2 * t3 - 3 * t2 + 1) * F[a] + (t3 - 2 * t2 + t) * h * W[a] + (3 * t2 - 2 * t3) * F[b] + (t3 - t2) * h * W[b];
    S[2] = W[a] + t * (W[b] - W[a]); S[3] = E[a] + t * (E[b] - E[a]); S[4] = P[a] + t * (P[b] - P[a]);
    return S;
  };
  /** Moment (units of the mass) when the wave turns with w: it only ever climbs before the peak. */
  const reach = (w: number): number => {
    if (w <= W[0]) return T[0] * (W[0] / w) ** (8 / 3);
    if (w >= W[top]) return 0;
    let a = 0, b = top; while (b - a > 1) { const m = (a + b) >> 1; if (W[m] <= w) a = m; else b = m; }
    return T[a] + ((w - W[a]) / (W[b] - W[a])) * (T[b] - T[a]);
  };

  const watt = MC2 / SEC, toHz = 1 / (TAU * one), strong = Y22 * km1; // W in one unit of power; km for one unit of size
  const rA = stars || (kind === 'mixed' && m1 < m2) ? starKm : horizon(m1, s1), rB = stars || (kind === 'mixed' && m1 >= m2) ? starKm : horizon(m2, s2);
  // Neutron stars touch when Kepler's distance is the sum of their radii
  const uj = stars ? min(-1, reach(2 * (km1 / (rA + rB)) ** 1.5)) : JOIN;
  const uEnd = stars ? T[Z] : T[Z] + log(A[Z] / (1e-3 * A[top])) / fade;
  const peakP = stars ? k.peakP : peakPower(m1, m2, s1, s2);
  const end: End = {
    known: !stars, mass: stars ? M - gone * M : left.mass, massError: 2.2e-4 * M, spin: stars ? 0 : left.spin, spinError: 5e-4, radius: stars ? 0 : horizon(left.mass, left.spin),
    kick: stars ? 0 : kick(m1, m2, s1, s2), ringHz: stars ? 0 : ring.w / (TAU * left.mass * SEC), ringMs: stars ? 0 : (left.mass * SEC * 1000) / ring.d, sent: gone * M,
    peakPower: (peakP * watt) / L_SUN, peakWatts: peakP * watt, areaBefore: stars ? 0 : area(m1, s1) + area(m2, s2), areaAfter: stars ? 0 : area(left.mass, left.spin),
  };
  const inRange = kind === 'holes' && max(m1, m2) / min(m1, m2) <= LIMITS.ratioChecked && max(abs(s1), abs(s2)) <= (abs(x1 - x2) < 0.01 ? 0.98 : LIMITS.spinChecked);

  const at = (t: number, out?: MergerState): MergerState => {
    const u = t / one, s = look(u), o = out ?? ({ a: [0, 0, 0], b: [0, 0, 0] } as unknown as MergerState), joined = u >= uj;
    const turning = s[2] / 2, v = cbrt(turning); // Kepler: distance = (GM / turning^2)^(1/3), speed = distance * turning
    const r = (km1 / (v * v)) * (joined ? 1 - smooth((u - uj) / 25) : 1), f = s[1] / 2, c = cos(f), d = sin(f);
    o.t = t; o.joined = joined; o.phase = !joined ? 'spiral' : u < 0 ? 'merge' : u < uEnd ? 'ring' : 'quiet';
    o.a[0] = x2 * r * c; o.a[1] = x2 * r * d; o.a[2] = 0; o.b[0] = -x1 * r * c; o.b[1] = -x1 * r * d; o.b[2] = 0;
    o.distance = r; o.angle = f; o.turns = turning / (TAU * one); o.hz = s[2] * toHz;
    o.speed = joined ? 0 : v; o.speedA = x2 * o.speed; o.speedB = x1 * o.speed;
    o.strength = s[0] * strong; o.watts = s[4] * watt; o.power = o.watts / L_SUN; o.sent = s[3] * scale * M; o.mass = M - o.sent;
    o.shake = joined && !stars ? min(1, s[0] / A[top]) * smooth((u - uj) / 5) : 0; o.shakeAngle = f;
    return o;
  };
  // Seen from (tilt, turn): space is squeezed along the line that joins the two and stretched across it, two waves a turn
  const shape = (size: number, angle: number, c: number, turn: number): { plus: number; cross: number } => ({ plus: -0.5 * (1 + c * c) * size * cos(angle - 2 * turn), cross: -c * size * sin(angle - 2 * turn) });
  const wave = (t: number, w: Watcher = {}): { plus: number; cross: number } => {
    const s = look(t / one), d = w.km ?? ((w.mpc ?? mpc) * MPC_KM) / (1 + (w.z ?? (w.mpc === undefined ? z : redshift(w.mpc))));
    return shape((s[0] * strong) / d, s[1], cos(((w.tilt ?? spec.tilt) * PI) / 180), ((w.turn ?? 0) * PI) / 180);
  };
  const best = (A[top] * strong * (1 + z)) / (mpc * MPC_KM), c0 = cos((spec.tilt * PI) / 180);
  const atEarth = (t: number): EarthView => {
    const h = wave(t), size = hypot(h.plus, h.cross), earth = 0.5 * size * EARTH_KM * 1000;
    return { t: t * (1 + z), ...h, size, hz: (S[2] * toHz) / (1 + z), earth, protons: earth / PROTON, arm: size * 4000 };
  };
  const since = (hz: number): { seconds: number; waves: number } => { const u = reach((hz * (1 + z)) / toHz); return { seconds: -u * one * (1 + z), waves: -look(u)[1] / TAU }; };
  const when = (hz: number): number => reach(hz / toHz) * one;
  const near = (u: number): number => km1 / look(u)[2];
  const veil = (d: number, n: number): number => { const x = clamp(d / n - 1, 0, 1); return x * x * (3 - 2 * x); };

  const sound = (o: SoundOptions = {}): Sound => {
    const rate = o.rate ?? 44100, slower = max(1e-3, o.slower ?? 1), same = o.how === 'same length', peakHz = (W[top] * toHz) / (1 + z);
    let oct = typeof o.octaves === 'number' ? round(o.octaves) : 0;
    if (o.octaves === 'auto') oct = peakHz < 200 ? ceil(Math.log2(200 / peakHz)) : peakHz > 6000 ? -ceil(Math.log2(peakHz / 6000)) : 0;
    const up = 2 ** oct, stretch = same ? slower : slower / up, mult = same ? slower * up : slower; // seconds heard for each true second; waves heard for each true wave
    const low = (o.fromHz ?? 20) / up, before = min(o.seconds ?? 60, since(min(low, 0.98 * peakHz)).seconds * stretch), e1 = one * (1 + z) * stretch, after = uEnd * e1;
    const zero = ceil(before * rate), n = zero + ceil(max(0.02, after) * rate) + 1, data = new Float32Array(n), g = 0.9 / most, top45 = 0.45 * rate;
    for (let i = 0; i < n; i++) {
      const s = look((i - zero) / rate / e1);
      if (((s[2] * toHz) / (1 + z)) * up < top45) data[i] = g * s[0] * cos(mult * s[1]) * min(1, i / (0.02 * rate), (n - 1 - i) / (0.005 * rate));
    }
    const times = 2 ** abs(oct), how = oct === 0 ? 'True pitch.' : `Moved ${oct > 0 ? 'up' : 'down'} by ${abs(oct)} octave${abs(oct) > 1 ? 's' : ''} (${times} times ${oct > 0 ? 'higher' : 'lower'}), because the true note, ${num(peakHz)} Hz at its strongest, is ${oct < 0 ? 'too high to hear well' : peakHz < 20 ? 'too low to hear' : 'low, and small loudspeakers cannot play it'}.`
      + (same ? ' It lasts as long as the real one, so each wave is heard as several.' : ` It plays ${times} times ${oct > 0 ? 'faster' : 'slower'} than real.`);
    return { data, rate, octaves: oct, zero, seconds: n / rate, peakHz, note: how + (slower === 1 ? '' : ` Then stretched to last ${num(slower)} times longer at the same pitch: waves are repeated.`) };
  };

  const ripple = (out: Float32Array, t: number, reachKm: number): { angle: number; near: number } => {
    const n = out.length >> 1, u = t / one, f0 = look(u)[1], nr = km1 / S[2];
    for (let i = n - 1; i >= 0; i--) { const s = look(u - (reachKm * i) / (n - 1) / km1); out[2 * i] = s[0] * strong; out[2 * i + 1] = s[1] - f0; }
    return { angle: ((f0 % TAU) + TAU) % TAU, near: nr };
  };
  const rippleAt = (x: number, y: number, zz: number, t: number): { plus: number; cross: number } => {
    const d = max(1e-9, hypot(x, y, zz)), v = veil(d, near(t / one)), s = look((t / one) - d / km1);
    return shape((v * s[0] * strong) / d, s[1], zz / d, atan2(y, x));
  };

  // ---------------------------------------------------------------- words
  const what = stars ? 'neutron stars' : kind === 'mixed' ? 'black hole and the neutron star' : 'black holes';
  const events: MergerEvent[] = [], say = (t: number, text: string, sure: Sure = 'predicted'): void => { events.push({ t, text, sure }); };
  const hear = real ? real.seen.from : 20, tb = reach((hear * (1 + z)) / toHz) * one;
  for (const [sec, w] of [[3.15576e7, 'year'], [86400, 'day'], [3600, 'hour'], [60, 'minute']] as [number, string][]) if (sec > 3 * -tb && sec > -2 * uj * one && sec < -T[0] * one) say(-sec, `One ${w} to go. They circle ${often(at(-sec).turns)}, ${num(at(-sec).distance)} km apart.`);
  if (tb < 1.2 * uj * one) say(tb, real ? `The wave is now high enough for the detectors on Earth: ${num(hear)} Hz.` : `On Earth the wave now has ${num(hear)} Hz, the lowest note people can hear.`, real ? 'measured' : 'predicted');
  let half = 0; while (E[half] < 0.5 * E[Z]) half++;
  if (stars) {
    say(uj * one, `They touch. They circle ${often(at(uj * one).turns)}.`);
    say(0, 'They crash together and become one. The wave is at its strongest.');
    say(T[Z] * one, 'What is left is not known: a heavy neutron star, or a black hole. The detectors could not hear it.', 'unknown');
  } else {
    if (T[half] < uj * 1.5) say(T[half] * one, 'Half of all the energy is sent out. The other half goes in the last moments.');
    say(uj * one, kind === 'mixed' ? 'The black hole swallows the neutron star. It may have been torn apart just before: that is not known.' : 'One dark surface closes round both. From here on there is one black hole, and nothing comes back out.');
    say(0, `The wave is strongest. For a moment it carries ${num(end.peakPower)} times the power of the light of the Sun.`, real?.published.peak ? 'measured' : 'predicted');
    say(uEnd * one, `The new black hole is still. It has ${num(end.mass)} Suns of mass. ${num(end.sent)} Suns of mass left as waves.`);
  }
  if (input.event === 'GW170817') {
    const e = 1 / (1 + z);
    say(kilonova.flash * e, 'A short flash of gamma rays reaches Earth, 1.7 seconds after the wave.', 'measured');
    say(0.45 * 86400 * e, 'A telescope finds a new blue-white point of light in the galaxy NGC 4993.', 'measured');
    say(2.5 * 86400 * e, 'The cloud has turned red. Heavy metals in it block the blue light.', 'measured');
    say(16.5 * 86400 * e, 'The glow has almost gone. It faded the way it should if heavy metals like gold and platinum were made in it.', 'measured');
  }
  events.sort((a, b) => a.t - b.t);

  const band = (hz: number): boolean => !!real && hz >= real.seen.from && hz <= real.seen.to;
  const now = (t: number): string => {
    const s = at(t);
    if (stars && s.joined) {
      const g = input.event === 'GW170817' && t > 0 ? kilonova.at((t * (1 + z)) / 86400) : null;
      if (g?.sure === 'measured') return `A cloud of hot metal flies apart and glows ${g.colour.split(',')[0]}, as bright as ${num(g.suns)} Suns.`;
      return t < T[Z] * one ? 'The two neutron stars crash into each other.' : 'Nobody knows what is left: a heavy neutron star, or a black hole.';
    }
    if (s.phase === 'spiral') return `The two ${what} circle each other ${often(s.turns)} and come closer.`.replace('The two black hole and', 'The black hole and');
    if (s.phase === 'merge') return kind === 'mixed' ? 'The neutron star has gone into the black hole. The hole is still out of shape.' : 'One black hole has formed. It is still badly out of shape.';
    if (s.phase === 'ring') return 'The new black hole shakes like a bell that was struck, and falls still.';
    return `One quiet black hole of ${num(end.mass)} Suns is left.`;
  };
  const facts = (t: number): Fact[] => {
    const s = at(t), e = atEarth(t), out: Fact[] = [], add = (label: string, value: string, note?: string, sure: Sure = 'predicted'): void => { out.push(note ? { label, value, note, sure } : { label, value, sure }); };
    const heard: Sure = band(e.hz) ? 'measured' : 'predicted';
    if (!s.joined) {
      add('Distance between them', `${num(s.distance)} km`, 'From centre to centre. Close to the end space is so bent that a distance has no single value: other ways to count differ by about a tenth.');
      add('Turns', s.turns >= 1 ? `${num(s.turns)} a second` : `one in ${time(1 / s.turns)}`, undefined, heard);
      add('Speed past each other', `${num(100 * s.speed)}% of the speed of light`);
    } else if (!stars) {
      add('New black hole', `${num(end.mass)} Suns`, real?.published.mass ? `From the signal: ${range(real.published.mass)} Suns.` : 'From a formula fitted to hundreds of computer solutions.');
      add('Its spin', `${num(100 * abs(end.spin))}% of the most it can have`, end.spin < -0.005 ? 'It turns the other way round than the two circled.' : real?.published.spin ? `From the signal: ${range(real.published.spin.map((x) => 100 * x) as Range)}%.` : undefined);
      add('Width of the dark hole', `${num(2 * end.radius)} km`);
      add('It rings with', `${num(end.ringHz)} Hz`, `The shaking falls to about a third every ${num(end.ringMs)} thousandths of a second.`);
    } else if (t > T[Z] * one) add('What is left', 'not known', `At most ${num(end.mass)} Suns.`, 'unknown');
    if (s.phase !== 'quiet' && !(stars && t > T[Z] * one)) {
      add('Pitch of the wave', `${num(s.hz)} Hz`, z > 0.005 ? `${num(e.hz)} Hz on Earth, because space grew on the way.` : undefined, heard);
      add('Power of the wave', `${num(s.power)} times the light of the Sun`);
      add('Earth is squeezed by', e.earth < 1e-12 ? `${num(e.protons)} times the width of a proton` : `${num(e.earth)} m`, `That is all the whole Earth, 12,742 km wide, changes. The wave has a strength of ${num(e.size)}.`, heard);
    }
    add('Turned into waves so far', `${num(s.sent)} Suns of mass`);
    if (s.phase === 'ring' || s.phase === 'quiet') if (!stars) add('Push it got', `${num(end.kick)} km/s`, 'If the spins point along the axis of the orbit. If they do not, it can be much more.');
    if (input.event === 'GW170817' && t > 0) {
      const g = kilonova.at((t * (1 + z)) / 86400);
      if (g.sure === 'measured') { add('Light of the cloud', `${num(g.suns)} Suns`, 'Known to within 10 to 30%.', 'measured'); add('Its colour', `${g.colour}`, `Like something at ${num(round(g.kelvin / 100) * 100)} degrees above absolute zero.`, 'measured'); add('Gold made', '3 to 13 Earths', 'If the mix is like that in our Sun.', 'predicted'); }
      else if (g.days < kilonova.from) add('Light of the cloud', 'not known', 'No telescope had found the place yet.', 'unknown');
    }
    return out;
  };
  const sure = (t: number): { all: Sure; parts: { what: string; sure: Sure; why: string }[] } => {
    const s = at(t), e = (s.hz) / (1 + z), after = stars && s.joined, g = input.event === 'GW170817' ? kilonova.at((t * (1 + z)) / 86400).sure : 'unknown';
    const w: Sure = after ? 'unknown' : band(e) && s.phase !== 'quiet' ? 'measured' : 'predicted';
    return {
      all: after && t > T[Z] * one ? (g === 'measured' && t > 0 ? 'measured' : 'unknown') : w,
      parts: [
        { what: 'The wave', sure: w, why: w === 'measured' ? 'The detectors heard this part, and it fits.' : w === 'unknown' ? 'No detector has heard two neutron stars at this moment.' : 'Worked out with Einstein’s equations. The same equations fit every signal heard so far.' },
        { what: 'Where the two are', sure: after ? 'unknown' : 'predicted', why: 'Nobody can see them. Their places follow from the wave.' },
        stars ? { what: 'What is left', sure: 'unknown', why: 'A heavy neutron star or a black hole. The signal did not tell.' }
          : { what: 'The new black hole', sure: real?.published.mass ? 'measured' : 'predicted', why: real?.published.mass ? 'Its mass and spin were read from the signal.' : 'From computer solutions of Einstein’s equations.' },
        ...(stars ? [] : [{ what: 'The shape of the shaking hole', sure: 'predicted' as Sure, why: 'That it shakes, how fast and how long is worked out. How big the bumps look is chosen for the picture.' }]),
        ...(input.event === 'GW170817' ? [{ what: 'The light afterwards', sure: 'measured' as Sure, why: 'Seen by many telescopes from 11 hours on. The time before was not seen.' }] : []),
      ],
    };
  };
  return { spec, total: M, radiusA: rA, radiusB: rB, first: T[0] * one, joined: uj * one, last: uEnd * one, end, inRange, at, wave, atEarth,
    peakAtEarth: { size: 0.5 * (1 + c0 * c0) * best, best, hz: (W[top] * toHz) / (1 + z) }, since, when, ripple, rippleAt, sound, events, now, facts, sure, travel: travelTime(z) };
}

/** A timeline from 0 to 1 that gives the last moments room: seconds before the end are spread evenly by their logarithm, the merger itself evenly in time. */
export function timeline(g: Merger, from: number, to = 1.5 * g.last): { t(u: number): number; u(t: number): number } {
  const s = 20 * g.total * SEC, a = Math.asinh(from / s), b = Math.asinh(to / s);
  return { t: (u) => s * Math.sinh(a + (b - a) * u), u: (t) => (Math.asinh(t / s) - a) / (b - a) };
}

/** The pattern in space for a shader (WebGL 2). `strip`: the numbers of g.ripple as an N x 1 RG32F texture, nearest sampling. p in km from the middle,
 *  orbit in the x-y plane. Returns plus and cross; 0 so close in that it is not a wave yet. */
export const rippleGlsl = `
vec2 ripple(vec3 p, sampler2D strip, float reach, float angle, float near) {
  float d = max(length(p), 1e-3), n = float(textureSize(strip, 0).x), x = clamp(d / reach, 0., 1.) * (n - 1.), i = min(floor(x), n - 2.);
  vec2 s = mix(texelFetch(strip, ivec2(int(i), 0), 0).rg, texelFetch(strip, ivec2(int(i) + 1, 0), 0).rg, x - i);
  float c = p.z / d, a = angle + s.y - 2. * (abs(p.x) + abs(p.y) > 0. ? atan(p.y, p.x) : 0.);
  return -s.x / d * smoothstep(near, 2. * near, d) * vec2(.5 * (1. + c * c) * cos(a), c * sin(a));
}`;

// ------------------------------------------------------------------ numbers in words
/** Three figures: 0.0184, 12.7, 1,410, 3.4 million, 1.2 x 10^-21. */
function num(x: number): string {
  if (!Number.isFinite(x)) return 'no end';
  if (x === 0) return '0';
  const a = abs(Number(x.toPrecision(3)));
  if (a >= 1e15 || a < 1e-3) { const e = floor(Math.log10(a) + 1e-12); return `${(Number(x.toPrecision(2)) / 10 ** e).toFixed(1)} × 10${String(e).replace(/./g, (c) => '⁰¹²³⁴⁵⁶⁷⁸⁹'[+c] ?? '⁻')}`; }
  for (const [k, w] of [[1e12, 'trillion'], [1e9, 'billion'], [1e6, 'million']] as [number, string][]) if (a >= k) return `${Number((x / k).toPrecision(3))} ${w}`;
  const w = String(Number(x.toPrecision(3)));
  return a >= 1000 ? w.replace(/\B(?=(\d{3})+$)/g, ',') : w;
}
const often = (turns: number): string => (turns >= 1 ? `${num(turns)} times a second` : `once in ${time(1 / turns)}`);
/** Seconds in words. */
function time(s: number): string {
  for (const [k, w] of [[3.15576e7, 'years'], [86400, 'days'], [3600, 'hours'], [60, 'minutes']] as [number, string][]) if (s >= 1.95 * k) return `${num(s / k)} ${w}`;
  return `${num(s)} seconds`;
}
export type Range = [value: number, plus: number, minus: number]; // 90% of the chance lies between value - minus and value + plus
const range = (r: Range): string => `${num(r[0])}, somewhere from ${num(r[0] - r[2])} to ${num(r[0] + r[1])}`;

// ------------------------------------------------------------------ real events
export interface RealEvent {
  id: string; // also its name: the day it was heard
  date: string;
  title: string;
  text: string; // what is special, one or two plain sentences
  unsure: string; // what is not known about it
  spec: MergerSpec;
  /** Hz on Earth between which the detectors heard it. */
  seen: { from: number; to: number };
  /** As published, for the pair as it was (not stretched by the growth of space). peak in 1e56 erg/s, strain as the detectors heard it at its strongest. */
  published: { m1: Range; m2: Range; total?: Range; spinAlong: Range; mpc: Range; z: Range; mass?: Range; spin?: Range; sent?: Range; peak?: Range; strain?: Range | number; seconds?: number; waves?: number; loudness: number };
  source: string;
}
// s1 = s2 = the measured "effective spin" (the only part of the spins these signals tell well). tilt 30 where it was not measured: the likeliest for a heard signal
export const realEvents: RealEvent[] = [
  { id: 'GW150914', date: '14 September 2015', title: 'The first one heard', text: 'The first gravitational wave ever heard. Two black holes became one. The wave was on its way for 1.2 billion years.',
    unsure: 'How the two holes spun before, and how the orbit was turned, are not well known.',
    spec: { m1: 35.6, m2: 30.6, s1: -0.01, s2: -0.01, mpc: 440, z: 0.09, tilt: 150, event: 'GW150914' }, seen: { from: 35, to: 250 },
    published: { m1: [35.6, 4.7, 3.1], m2: [30.6, 3, 4.4], spinAlong: [-0.01, 0.12, 0.13], mpc: [440, 150, 170], z: [0.09, 0.03, 0.03], mass: [63.1, 3.4, 3], spin: [0.69, 0.05, 0.04], sent: [3.1, 0.4, 0.4], peak: [3.6, 0.4, 0.4],
      strain: 1.0e-21, seconds: 0.2, waves: 8, loudness: 24 }, source: 'arXiv 1602.03837, 1811.12907' },
  { id: 'GW151226', date: '26 December 2015', title: 'Two light black holes', text: 'Two lighter black holes. They were heard for a full second, about 55 waves.', unsure: 'At least one of the two was spinning. How the spins pointed is not known.',
    spec: { m1: 13.7, m2: 7.7, s1: 0.18, s2: 0.18, mpc: 450, z: 0.09, tilt: 30, event: 'GW151226' }, seen: { from: 35, to: 450 },
    published: { m1: [13.7, 8.8, 3.2], m2: [7.7, 2.2, 2.5], spinAlong: [0.18, 0.2, 0.12], mpc: [450, 180, 190], z: [0.09, 0.04, 0.04], mass: [20.5, 6.4, 1.5], spin: [0.74, 0.07, 0.05], sent: [1, 0.1, 0.2], peak: [3.4, 0.7, 1.7],
      strain: [3.4e-22, 0.7e-22, 0.9e-22], seconds: 1, waves: 55, loudness: 13 }, source: 'arXiv 1606.04855, 1811.12907' },
  { id: 'GW170817', date: '17 August 2017', title: 'Two neutron stars, heard and seen', text: 'Two neutron stars. They were heard for about 100 seconds, and then seen: the first time that light and a gravitational wave came from the same place.',
    unsure: 'What was left, a heavy neutron star or a black hole, is not known. How much gold was made is only roughly known.',
    spec: { m1: 1.46, m2: 1.27, s1: 0, s2: 0, kind: 'stars', mpc: 40, z: 0.0099, tilt: 151, event: 'GW170817' }, seen: { from: 24, to: 500 },
    published: { m1: [1.46, 0.12, 0.1], m2: [1.27, 0.09, 0.09], total: [2.73, 0.04, 0.01], spinAlong: [0, 0.02, 0.01], mpc: [40, 7, 15], z: [0.0099, 0.0009, 0.0009], seconds: 100, waves: 3000, loudness: 32.4 },
    source: 'arXiv 1710.05832, 1805.11579, 1811.12907' },
  { id: 'GW190521', date: '21 May 2019', title: 'The first middle-weight black hole', text: 'It left a black hole of about 142 Suns: heavier than the ones single stars leave, far lighter than the giants in the middle of galaxies.',
    unsure: 'Only about four waves were heard. A later study of the same signal gives a pair of 98 and 57 Suns.',
    spec: { m1: 85, m2: 66, s1: 0.08, s2: 0.08, mpc: 5300, z: 0.82, tilt: 30, event: 'GW190521' }, seen: { from: 30, to: 80 },
    published: { m1: [85, 21, 14], m2: [66, 17, 18], total: [150, 29, 17], spinAlong: [0.08, 0.27, 0.36], mpc: [5300, 2400, 2600], z: [0.82, 0.28, 0.34], mass: [142, 28, 16], spin: [0.72, 0.09, 0.12], sent: [7.6, 2.2, 1.9], peak: [3.7, 0.7, 0.9],
      seconds: 0.1, waves: 4, loudness: 14.7 }, source: 'arXiv 2009.01075, 2009.01190, 2108.01045' },
  { id: 'GW230529', date: '29 May 2023', title: 'In the gap', text: 'The heavier one has 2.5 to 4.5 Suns. Between the heaviest neutron stars and the lightest black holes almost nothing had been found before.',
    unsure: 'The heavier one is most likely a black hole and the lighter one a neutron star. The signal alone does not prove it.',
    spec: { m1: 3.6, m2: 1.4, s1: -0.1, s2: -0.1, kind: 'mixed', mpc: 201, z: 0.04, tilt: 30, event: 'GW230529' }, seen: { from: 20, to: 500 },
    published: { m1: [3.6, 0.8, 1.2], m2: [1.4, 0.6, 0.2], total: [5.1, 0.6, 0.6], spinAlong: [-0.1, 0.12, 0.17], mpc: [201, 102, 96], z: [0.04, 0.02, 0.02], loudness: 11.6 }, source: 'arXiv 2404.04248' },
  { id: 'GW250114', date: '14 January 2025', title: 'The clearest one', text: 'The clearest signal so far. It was good enough to check that the surface of a black hole never shrinks: the new one is larger than the two old ones together.',
    unsure: 'How the two spun before is not known, only that hardly any of it was along the axis of the orbit.',
    spec: { m1: 33.6, m2: 32.2, s1: -0.03, s2: -0.03, mpc: 403, z: 0.09, tilt: 45, event: 'GW250114' }, seen: { from: 20, to: 350 },
    published: { m1: [33.6, 1.2, 0.8], m2: [32.2, 0.8, 1.3], total: [65.8, 1.1, 1.2], spinAlong: [-0.03, 0.03, 0.04], mpc: [403, 74, 70], z: [0.09, 0.01, 0.01], mass: [62.7, 1, 1.1], spin: [0.68, 0.01, 0.01], strain: 1e-21, loudness: 80 },
    source: 'arXiv 2509.08054' },
  { id: 'GW231123', date: '23 November 2023', title: 'The heaviest so far', text: 'The heaviest pair heard so far (up to December 2026): together 190 to 265 Suns. Both spun very fast.',
    unsure: 'Their spins most likely did not point along the axis of the orbit, and the models disagree on the masses. This picture leaves the wobble out.',
    spec: { m1: 137, m2: 101, s1: 0.32, s2: 0.32, mpc: 2200, z: 0.4, tilt: 30, event: 'GW231123' }, seen: { from: 30, to: 80 },
    published: { m1: [137, 23, 18], m2: [101, 22, 50], total: [236, 30, 47], spinAlong: [0.32, 0.25, 0.41], mpc: [2200, 1900, 1500], z: [0.4, 0.27, 0.25], mass: [222, 28, 42], spin: [0.84, 0.08, 0.16], sent: [13.4, 4.3, 6.2], waves: 5, loudness: 20.7 },
    source: 'arXiv 2507.08219' },
];
