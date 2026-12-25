// Flying close to the speed of light: what the sky looks like, how time runs, and what kills you. Exact special relativity; for the farthest trips also the
// growth of space. Nothing here is a trick of the camera: the same formulas steer spacecraft and are tested every day. Sources and errors: docs/credits-fast.md.
//
// THE ONE NUMBER everything hangs on is the "rush" x (rapidity): speed = tanh x (in units of light), clocks at home run cosh x times faster than yours,
// and light from straight ahead arrives e^x times bluer. At a steady push x simply grows with your own time, so it is also the best dial: 0 to 23.
//   x = 1: 76% of light, x = 3: 99.5%, x = 5.7: the cold glow of the sky turns red hot ahead, x = 23: as fast as growing space lets a 1 g ship go.
//
// COST: every function under 0.01 ms, except trip() to a target farther than 10 million light years: about 70 ms once, and light() 3 ms once.
//
// EXAMPLE, for a sky of stars on the graphics card
//   const x = rush(0.99);                                     // from a speed; or trip('centre').at(ownYears).x
//   const t = light();                                        // RGBA float texture, t.n wide, 1 high, nearest filter: colour and brightness of a glowing body
//   material.vertexShader = FAST_GLSL + `... FastStar s = fastStar(normalize(starDirection), starTemperature); // stars given as seen at rest
//     vec3 where = s.seen; vec3 light = s.color * restBrightness;`
//   material.uniforms = { uWay: {value: directionOfFlight}, uRush: {value: rushUniform(x)}, uLight: {value: texture} };
// and on the processor
//   starSeen(5772, Math.cos(angle), x);                       // { angle, shift, T, rgb, gain }
//   const go = trip('andromeda'); go.own; go.home; go.at(12); go.events; factsAt(go, 12);
import { YEAR_S } from '../types.ts';
import type { Fact as PlainFact } from '../types.ts';
import { plain, span } from './facts.ts';
import { starColor } from './star.ts';

const { acos, asinh, atan, atanh, cosh, exp, log, max, min, pow, sinh, sqrt, tan, tanh, PI } = Math;
export type Sure = 'measured' | 'predicted' | 'unknown';
export interface Fact extends PlainFact { sure?: Sure }

// ---------------------------------------------------------------- numbers
export const LIGHT = 299_792_458; // m/s, exact
export const SKY_T = 2.7255; // K, Fixsen 2009
const G0 = 9.80665; // m/s2, one g, exact
export const PUSH = (G0 * YEAR_S) / LIGHT; // one g in light years per year squared: 1.0323
const H0 = 67.36, OM = 0.3153, OR = 9.2e-5, OL = 1 - OM; // Planck 2018 (OR: light and neutrinos, only for the far edge)
const H = H0 / 977.79222; // per billion years
export const RED_HOT = 798; // K: solid things begin to glow for our eyes (Draper 1847)

// ---------------------------------------------------------------- colour and brightness of a glowing body
/** CIE 1931 colour matching, 380 to 830 nm in steps of 10 (CIE 018:2019): how our eyes take in light. Rows: red, green (also brightness), blue. */
export const EYE: readonly (readonly number[])[] = [
  [0.001368, 0.004243, 0.01431, 0.04351, 0.1344, 0.2839, 0.3483, 0.3362, 0.2908, 0.1954, 0.09564, 0.03201, 0.0049, 0.0093, 0.06327, 0.1655, 0.2904, 0.4334, 0.5945, 0.7621, 0.9163, 1.026, 1.062, 1.003, 0.8544, 0.6424, 0.4479, 0.2835, 0.1649, 0.0874, 0.04677, 0.0227, 0.01136, 0.00579, 0.002899, 0.00144, 0.0006901, 0.0003323, 0.0001662, 8.308e-05, 4.151e-05, 2.067e-05, 1.025e-05, 5.086e-06, 2.523e-06, 1.251e-06],
  [3.9e-05, 0.00012, 0.000396, 0.00121, 0.004, 0.0116, 0.023, 0.038, 0.06, 0.09098, 0.139, 0.208, 0.323, 0.503, 0.71, 0.862, 0.954, 0.995, 0.995, 0.952, 0.87, 0.757, 0.631, 0.503, 0.381, 0.265, 0.175, 0.107, 0.061, 0.032, 0.017, 0.00821, 0.004102, 0.002091, 0.001047, 0.00052, 0.0002492, 0.00012, 6e-05, 3e-05, 1.499e-05, 7.466e-06, 3.703e-06, 1.837e-06, 9.109e-07, 4.518e-07],
  [0.00645, 0.02005, 0.06785, 0.2074, 0.6456, 1.386, 1.747, 1.772, 1.669, 1.288, 0.813, 0.4652, 0.272, 0.1582, 0.07825, 0.04216, 0.0203, 0.00875, 0.0039, 0.0021, 0.00165, 0.0011, 0.0008, 0.00034, 0.00019, 5e-05, 2e-05, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
];
/** Natural logarithm of the brightness for our eyes (candela per square metre) of a body that glows at T kelvin. Good from 50 K to the hottest. */
export function logGlow(T: number): number {
  const c2 = 14387.768775; // um K
  if (T < 30) return -c2 / (0.6 * max(T, 1e-6)); // nothing at all for eyes
  let sum = 0; const x0 = c2 / (0.6 * T);
  for (let j = 0; j < 46; j++) {
    const um = 0.38 + 0.01 * j, x = c2 / (um * T);
    sum += (EYE[1][j] * exp(-(x - x0))) / (pow(um, 5) * -Math.expm1(-x));
  }
  return log(683 * 1.191042972e8 * 0.01 * sum) - x0; // 2 h c^2 = 1.191e8 W um^4 / m2 / sr
}
export interface LightTable { data: Float32Array; n: number; from: number; to: number }
let table: LightTable | null = null;
/** For the shader: red, green, blue (linear, brightest 1) and the natural logarithm of the brightness, against log T from 500 K to 1 million K. */
export function light(): LightTable {
  if (table) return table;
  const n = 256, from = 500, to = 1e6, data = new Float32Array(4 * n);
  for (let i = 0; i < n; i++) { const T = from * pow(to / from, i / (n - 1)); data.set(starColor(T), 4 * i); data[4 * i + 3] = logGlow(T); }
  return (table = { data, n, from, to });
}

// ---------------------------------------------------------------- the view
/** Rush from the speed in units of light, and back. Close to light give the gap (1 - speed) to rushFromGap: plain numbers run out of digits. */
export const rush = (speed: number): number => atanh(speed);
export const rushFromGap = (gap: number): number => 0.5 * log((2 - gap) / gap);
export const speedOf = (x: number): number => tanh(x);
/** One minus the speed, exact also very close to light. */
export const gapOf = (x: number): number => 2 / (exp(2 * x) + 1);
export const clockRate = (x: number): number => cosh(x);

/** How much bluer (above 1) or redder (below 1) light from this star arrives. c: cosine of the angle between star and flight, as seen at rest. */
export const shift = (c: number, x: number): number => exp(-x) + sinh(x) * (1 + c);
/** The angle from the direction of flight at which a star appears, from its angle at rest (radians). All stars crowd forward. */
export const angleSeen = (angle: number, x: number): number => (angle >= PI ? PI : 2 * atan(exp(-x) * tan(angle / 2)));
/** The other way round: which part of the sky at rest is seen at this angle. */
export const angleAtRest = (seen: number, x: number): number => angleSeen(seen, -x);

export interface Seen { angle: number; shift: number; T: number; rgb: [number, number, number]; gain: number; energy: number }
/** One star of surface temperature T. gain: how many times brighter it looks to our eyes than at rest. energy: the same for all its light together. */
export function starSeen(T: number, c: number, x: number): Seen {
  const D = shift(c, x), hot = T * D;
  return { angle: angleSeen(acos(max(-1, min(1, c))), x), shift: D, T: hot, rgb: starColor(hot), gain: exp(logGlow(hot) - logGlow(T)) / (D * D), energy: D * D };
}
/** Temperature of the cold glow of the sky in a direction, given by the angle from the direction of flight as seen on board. */
export const skyGlow = (seen: number, x: number): number => SKY_T / (exp(-x) + sinh(x) * 2 * Math.sin(seen / 2) ** 2);

/** Fill the uniform uRush: sinh x, exp(-x), cosh x, x. */
export const rushUniform = (x: number): [number, number, number, number] => [sinh(x), exp(-x), cosh(x), x];
/** GLSL 3 (WebGL 2). Uniforms: uWay (unit vector of the flight), uRush (rushUniform), uLight (light(): RGBA32F, nearest). Good to about x = 11 in single precision. */
export const FAST_GLSL = /* glsl */ `
uniform vec3 uWay; uniform vec4 uRush; uniform highp sampler2D uLight;
struct FastStar { vec3 seen; vec3 color; float shift; float T; };
// colour (brightest channel 1) and natural log of the brightness of a body glowing at T kelvin
vec4 fastGlow(float T) {
  float u = clamp(log(T / 500.0) / 7.60090246, 0.0, 1.0) * 255.0; int i = int(min(u, 254.0));
  vec4 k = mix(texelFetch(uLight, ivec2(i, 0), 0), texelFetch(uLight, ivec2(i + 1, 0), 0), u - float(i));
  if (T > 1.0e6) k.a += log(T / 1.0e6); // far beyond visible light the glow grows in step with T
  if (T < 500.0) k.a -= 24400.0 * (1.0 / T - 1.0 / 500.0); // and fades fast below
  return k;
}
// dir: where the star is, seen at rest. T: its surface, kelvin. color: multiply by its brightness at rest.
FastStar fastStar(vec3 dir, float T) {
  FastStar s; vec3 h = dir + uWay; float near = 0.5 * dot(h, h); // 1 + cos, without losing digits behind the ship
  s.shift = uRush.y + uRush.x * near;
  s.seen = normalize(dir + uWay * (uRush.x + (uRush.z - 1.0) * (near - 1.0)));
  s.T = T * s.shift; vec4 a = fastGlow(s.T), b = fastGlow(T);
  s.color = a.rgb * exp(min(a.a - b.a, 60.0)) / (s.shift * s.shift);
  return s;
}
// For a picture of the sky (Milky Way, galaxies): v is where the pixel looks on board. Returns the direction to look up in the sky at rest; w is the shift.
vec4 fastLook(vec3 v) {
  vec3 h = v - uWay; float gap = 0.5 * dot(h, h); // 1 - cos
  float D = 1.0 / (uRush.y + uRush.x * gap);
  return vec4(normalize(v + uWay * (-uRush.x + (uRush.z - 1.0) * (1.0 - gap))), D);
}
// The cold glow of the sky in that direction: colour and natural log of its brightness. Below 500 K the eye sees nothing.
vec4 fastSky(vec3 v) { return fastGlow(${SKY_T} * fastLook(v).w); }
`;

// ---------------------------------------------------------------- what is out there to hurt you
/** Dose rate in gray per second from thin gas hitting an unshielded person 20 cm thick: atoms per cubic centimetre (1 is usual between the stars of our galaxy). */
export function gasDose(x: number, atoms = 1): number {
  const b = tanh(x), g = cosh(x), E = (g - 1) * 938.272; // MeV per proton
  if (E < 10) return 0; // goes about 1 mm deep: stopped by clothes and skin
  const bg2 = sinh(x) ** 2, Tmax = (1.022 * bg2) / (1 + (2 * g) / 1836.15 + (1 / 1836.15) ** 2);
  const loss = (0.307075 * 0.5551 * (0.5 * log((1.022 * bg2 * Tmax) / 75e-6 ** 2) - b * b)) / (b * b); // Bethe, water, MeV cm2/g; without the density effect, which lowers it by up to a third
  return atoms * 1e6 * b * LIGHT * min(loss, E / 20) * 1.602176634e-14; // protons /m2/s x MeV cm2/g in J m2/kg
}
/** How warm the glow of the sky alone makes a turning ship, kelvin (a black ball). */
export const skyHeats = (x: number): number => SKY_T * pow(1 + (4 / 3) * sinh(x) ** 2, 0.25);

// ---------------------------------------------------------------- growing space
/** Size of space (today 1) t billion years from now, and the reverse: years until it has grown to `size`. Flat, dark energy that never changes. */
const K = 1.5 * sqrt(OL) * H, NOW = asinh(sqrt(OL / OM)) / K;
export const sizeAfter = (gyr: number): number => pow(OM / OL, 1 / 3) * pow(sinh(K * (NOW + gyr)), 2 / 3);
export const yearsToSize = (size: number): number => { const q = 1.5 * log(size) + 0.5 * log(OL / OM); return ((q > 15 ? q + log(2) : asinh(exp(q))) / K - NOW) * 1e9; };
const grow = (a: number): number => H * sqrt(OM / (a * a * a) + OL); // per billion years
/** Light years, in the size of today, that light can cover from now on. Nothing beyond can ever be reached: the event horizon. */
export const REACH = ((): number => { let s = 0; const n = 4000; for (let i = 0; i < n; i++) { const u = (i + 0.5) / n; s += 1 / grow(1 / u); } return (s / n) * 1e9; })();
/** Light years, in the size of today, to the farthest things whose light has had time to reach us. */
export const EDGE = ((): number => { let s = 0; const n = 4000; for (let i = 0; i < n; i++) { const r = (i + 0.5) / n, a = r * r; s += (2 * r) / (H * sqrt(OR + OM * a + OL * a ** 4)); } return (s / n) * 1e9; })();

// ---------------------------------------------------------------- trips
export interface Target { id: string; name: string; ly: number; error: number; far: boolean; note: string; source: string }
/** Distances now. */
export const TARGETS: Record<'proxima' | 'centre' | 'andromeda' | 'last' | 'edge', Target> = {
  proxima: { id: 'proxima', name: 'Proxima, the nearest star', ly: 4.2465, error: 0.0003, far: false, note: 'It has at least one planet about as heavy as Earth.', source: 'Gaia DR3, parallax 768.067 ± 0.050 mas' },
  centre: { id: 'centre', name: 'The middle of the Milky Way', ly: 26992, error: 28, far: false, note: 'A black hole of 4.3 million Suns sits there.', source: 'GRAVITY, 8275.9 ± 8.6 pc' },
  andromeda: { id: 'andromeda', name: 'The Andromeda galaxy', ly: 2.482e6, error: 0.036e6, far: false, note: 'The nearest large galaxy.', source: '761 ± 11 kpc, Li et al. 2021' },
  last: { id: 'last', name: 'As far as anyone can ever go', ly: 0.99 * REACH, error: 0.2e9, far: true, note: 'Space grows faster and faster. Things farther away than this can never be reached, not even by light.', source: 'Planck 2018' },
  edge: { id: 'edge', name: 'The edge of what we can see', ly: EDGE, error: 0.3e9, far: true, note: 'Nobody can get there: it moves away faster than any ship or light can follow.', source: 'Planck 2018' },
};

/** A moment of a trip. own: years on board. home: years at home. gone, left: light years, in the size space has today. */
export interface Moment { own: number; home: number; gone: number; left: number; x: number; speed: number; gap: number; rate: number; braking: boolean; ahead: number /* sky glow straight ahead, K */; size: number /* of space, today 1 */ }
export interface TripEvent { t: number; home: number; text: string; sure: Sure }
export interface Trip { target: Target; g: number; stop: boolean; possible: boolean; own: number; home: number; top: number /* largest rush */; fuel: number /* kg per kg that arrives, for a perfect light engine */; at(own: number): Moment; events: TripEvent[] }

/** Push at g (1 = as heavy as on Earth) for the first half, turn round, and brake for the second half. stop = false: push all the way. */
export function trip(to: keyof typeof TARGETS | Target, g = 1, stop = true): Trip {
  const target = typeof to === 'string' ? TARGETS[to] : to, p = g * PUSH, d = target.ly;
  let own = 0, home = 0, top = 0, turn = 0, at: (s: number) => Moment, possible = true;
  const moment = (s: number, t: number, gone: number, x: number, braking: boolean, size: number): Moment =>
    ({ own: s, home: t, gone, left: max(0, d - gone), x, speed: tanh(x), gap: gapOf(x), rate: cosh(x), braking, ahead: (SKY_T / size) * exp(x), size });
  if (!target.far) {
    // cosh - 1 = 2 sinh^2(half) keeps all digits for short times
    const way = (s: number): number => (2 * sinh((p * s) / 2) ** 2) / p, half = stop ? d / 2 : d;
    turn = (2 / p) * asinh(sqrt((p * half) / 2)); own = stop ? 2 * turn : turn; top = p * turn; home = ((stop ? 2 : 1) * sinh(top)) / p;
    at = (s0) => {
      const s = max(0, min(own, s0)), back = stop && s > turn, u = back ? own - s : s;
      return moment(s, back ? home - sinh(p * u) / p : sinh(p * u) / p, back ? d - way(u) : way(u), p * u, back, 1);
    };
  } else {
    // Heyl 2005: dx/ds = g - H sinh x, home clock dt/ds = cosh x, way in today's size sinh x / size. Runge-Kutta in own time, 0.02 years a step at 1 g, and as much
    // rush a step at any other push.
    const step = 0.02 / g, never = 60 / g, gH = (a: number): number => grow(a) * 1e-9;
    const fly = (sTurn: number, keep: number[][] | null): number[] => {
      let s = 0, x = 0, t = 0, w = 0;
      const f = (push: number, x1: number, t1: number): [number, number, number] => { const a = sizeAfter(t1 * 1e-9); return [push - gH(a) * sinh(x1), cosh(x1), sinh(x1) / a]; };
      for (let i = 0; i < 60000; i++) {
        if (!stop && !possible && s >= never) { if (keep) keep.push([s, x, t, w, 0]); break; } // it cannot be reached: shown for so long
        const braking = s >= sTurn - 1e-9; let h = braking ? step : min(step, sTurn - s);
        if (braking && x < 2 * step * p) { h = x / p; } // the last bit: land at rest
        if (keep) keep.push([s, x, t, w, braking ? 1 : 0]);
        if (braking && x <= 1e-9) break;
        const q = braking ? -p : p, a = f(q, x, t), b = f(q, x + (h / 2) * a[0], t + (h / 2) * a[1]), c = f(q, x + (h / 2) * b[0], t + (h / 2) * b[1]), e = f(q, x + h * c[0], t + h * c[1]);
        x = max(0, x + (h / 6) * (a[0] + 2 * b[0] + 2 * c[0] + e[0])); t += (h / 6) * (a[1] + 2 * b[1] + 2 * c[1] + e[1]); w += (h / 6) * (a[2] + 2 * b[2] + 2 * c[2] + e[2]); s += h;
        if (braking && h < step && x < 1e-6) x = 0;
        if (!stop && w >= d) { if (keep) keep.push([s, x, t, w, 0]); break; }
      }
      return [s, x, t, w];
    };
    possible = d < REACH;
    const reach = possible ? d : 0.999 * REACH; // if it cannot be done: show the ship falling short
    let lo = 1 / g, hi = 400 / g;
    if (stop) for (let i = 0; i < 34 && hi - lo > 1e-6 / g; i++) { const m = (lo + hi) / 2; if (fly(m, null)[3] < reach) lo = m; else hi = m; if (i === 6 && hi > 390 / g) break; }
    const rows: number[][] = [], end = fly(stop ? lo : 1e9 / g, rows);
    turn = stop ? lo : end[0]; own = end[0]; home = end[2]; for (const r of rows) top = max(top, r[1]);
    const land = stop && possible && end[3] > 0 ? d / end[3] : 1; // the search for the turning point ends some 100 light years short of 16 billion: closed here
    at = (s0) => {
      const s = max(0, min(own, s0)); let l = 0, h = rows.length - 1;
      while (h - l > 1) { const c = (l + h) >> 1; if (rows[c][0] <= s) l = c; else h = c; }
      const A = rows[l], B = rows[h], u = B[0] > A[0] ? (s - A[0]) / (B[0] - A[0]) : 0, m = (i: number): number => A[i] + (B[i] - A[i]) * u;
      const t = A[2] > 0 ? A[2] * pow(B[2] / A[2], u) : m(2);
      return moment(s, t, m(3) * land, m(1), s > turn, sizeAfter(t * 1e-9));
    };
  }
  const events: TripEvent[] = [], when = (x: number): number => x / p, say = (own0: number, text: string, sure: Sure = 'predicted'): void => { if (own0 <= own) events.push({ t: own0, home: at(own0).home, text, sure }); };
  say(0, !stop ? 'The ship starts, and never stops pushing.' : g > 0.95 && g < 1.05 ? 'The ship starts. It pushes all the way, so everybody on board stands as on Earth.'
    : `The ship starts. It pushes all the way, so everybody on board weighs ${plain(g, 2)} times as much as on Earth.`);
  const to90 = when(atanh(0.9)); if (to90 < turn) say(to90, '90% of the speed of light. Clocks at home now run 2.3 times faster than on board.');
  let deadly = 0.1; while (gasDose(deadly) * 60 < 5) deadly += 0.001;
  if (when(deadly) < turn) say(when(deadly), `${plain(tanh(deadly) * 100, 2)}% of the speed of light. Outside the ship, the thin gas between the stars would now give a deadly dose in less than a minute.`);
  const red = log(RED_HOT / SKY_T); if (when(red) < turn) say(when(red), 'The oldest light of the sky, cold as space until now, glows dark red straight ahead.');
  let boil = 5; while (skyHeats(boil) < 373.15) boil += 0.002;
  if (when(boil) < turn) say(when(boil), 'The glow of the sky alone now heats the ship above the boiling point of water.');
  if (stop) say(turn, `${target.far ? '' : 'Halfway. '}The ship turns round and brakes from here on.`);
  if (possible) say(own, stop ? `Arrived, ${span(home)} after the start by the clocks at home.` : `Racing past, ${span(home)} after the start by the clocks at home.`);
  else say(own, 'The ship falls short. The target runs away faster than light can follow.');
  events.sort((a, b) => a.t - b.t);
  return { target, g, stop, possible, own, home, top, fuel: exp(p * own) - 1, at, events };
}

// ---------------------------------------------------------------- words
const lightYears = (ly: number): string => (ly < 0.01 ? `${plain(ly * 63241.077)} AU` : `${plain(ly)} light years`);
/** A speed in words that stay readable next to light. */
export function speedWords(x: number): { value: string; note?: string } {
  const b = tanh(x), gap = gapOf(x);
  if (b < 0.1) return { value: `${plain((b * LIGHT) / 1000)} km a second` };
  if (gap > 1e-4) return { value: `${plain(b * 100, gap < 0.01 ? 5 : 3)}% of light` };
  const slow = gap * LIGHT; // m/s slower than light
  return { value: slow >= 1 ? `${plain(slow, 2)} m a second slower than light` : slow >= 1e-3 ? `${plain(slow * 1000, 2)} mm a second slower than light` : 'as good as light', note: slow < 1e-3 ? `In one year light gets only ${lengthWords(slow * YEAR_S)} ahead.` : undefined };
}
const lengthWords = (m: number): string => (m >= 1000 ? `${plain(m / 1000, 2)} km` : m >= 1 ? `${plain(m, 2)} m` : m >= 1e-6 ? `${plain(m * 1000, 2)} mm` : m >= 1e-9 ? `${plain(m * 1e9, 2)} nanometres` : 'less than an atom');

export function factsAt(go: Trip, own: number): Fact[] {
  const m = go.at(own), s = speedWords(m.x), out: Fact[] = [];
  out.push({ label: 'Speed', value: s.value, note: s.note, sure: 'predicted' });
  out.push({ label: 'Time on board', value: span(m.own), sure: 'predicted' }, { label: 'Time at home', value: span(m.home), note: m.rate > 1.01 ? `One day on board is ${span((m.rate * 1) / 365.25)} at home.` : undefined, sure: 'predicted' });
  out.push({ label: 'Still to go', value: lightYears(m.left), note: m.size > 1.01 ? `In the size space has today. Since the start it has grown ${plain(m.size, 3)} times.` : undefined, sure: 'predicted' });
  out.push(sees(m.x));
  out.push({ label: 'Glow of the sky ahead', value: `${plain(m.ahead)} K`, note: m.ahead < RED_HOT ? `Far too cold to see. ${m.x > 0.001 ? 'Everywhere else it is colder still.' : 'At rest it is the same all round.'}` : m.ahead < 1e4 ? 'Our eyes would see it as a glowing patch ahead.' : m.ahead < 5e8 ? 'It is blinding, and most of it is ultraviolet light or X-rays.' : 'It has become deadly gamma rays.', sure: 'predicted' });
  const dose = gasDose(m.x), kill = 5 / dose;
  if (dose > 5 / 86400 / 365) out.push({ label: 'Gas hitting the ship', value: kill < 1 ? 'deadly in less than a second' : `deadly in ${span(kill / YEAR_S)}`, note: `For a body without a shield, with one atom in each cubic centimetre.${go.target.ly > 1e6 ? ' Between the galaxies there are about a million times fewer.' : ''}`, sure: 'predicted' });
  if (go.fuel > 0.01) out.push({ label: 'Fuel', value: go.fuel > 1e30 ? 'more than there is' : `${plain(go.fuel, 2)} kg for each kg that arrives`, note: 'With a perfect engine that turns all fuel into light. Nobody knows how to build one.', sure: 'predicted' });
  return out;
}
function sees(x: number): Fact {
  const wide = (2 * angleSeen(PI / 2, x) * 180) / PI;
  return { label: 'Half of all stars', value: wide > 1 ? `are inside a circle ${plain(wide, 3)}° wide ahead` : `are inside a circle ${plain(wide * 60, 2)} arc minutes wide ahead`, note: wide < 1 ? 'The full Moon is 31 wide.' : 'At rest it is 180°.', sure: 'predicted' };
}

export const parts = (): { what: string; sure: Sure; text: string }[] => [
  { what: 'Moving clocks run slow', sure: 'measured', text: 'Tested with clocks in planes and satellites, and with particles at 99.94% of the speed of light: right to two parts in a thousand.' },
  { what: 'Stars crowd forward, turn blue ahead and red behind', sure: 'measured', text: 'Earth moves at 30 km a second and that already shifts every star by up to 20 arc seconds. At higher speed: predicted by the same formula.' },
  { what: 'A sky seen near the speed of light', sure: 'predicted', text: 'Nobody has seen it. Each star is drawn as a glowing body with one temperature.' },
  { what: 'A ship that pushes for years', sure: 'unknown', text: 'Physics allows it. No known engine can do it.' },
  { what: 'The farthest one can go', sure: 'predicted', text: 'It depends on dark energy staying as it is. Nobody knows what dark energy is.' },
];
/** Plain view sizes for a picture: half-width in radians of the bright patch ahead where the sky glows above T kelvin, 0 if nowhere. */
export function glowPatch(x: number, T = RED_HOT): number {
  const q = (SKY_T / T - exp(-x)) / (2 * sinh(x));
  return q <= 0 ? 0 : q >= 1 ? PI : 2 * Math.asin(sqrt(q));
}
