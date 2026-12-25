// Falling into a black hole that does not turn (Schwarzschild), exact general relativity, any mass.
//
// Units. Distances `r` are in edge radii: r = 1 is the edge (the horizon), r = 0 the centre. `metres` and seconds where it says so, mass in Suns.
// Two people: the FALLER, let go from rest at `from`, with a clock of its own; and the WATCHER, very far away.
//
//   const fall = makeFall({ mass: 4.3e6, from: 20, what: 'person' });      // once per change of a dial: about 0.2 ms
//   const now = fall.atOwn(120);            // 120 s after letting go, by the faller's clock. Also atFar (far clock), atLeft (s before the centre), atRadius, atPace (0 to 1)
//   now.r; now.left; now.dark; now.long;    // where, seconds left, half-width of the dark disc in radians, how many times longer it has been pulled
//   fall.tear.where;                        // 'inside': a person is torn only after passing the edge of this one
//   const side = fall.watch(90);            // what is seen from far away, from the side. About 4 ms, once per angle. watch(0), from straight above, is free
//   side.at(300);                           // the picture that arrives 300 s after the one of letting go: place, slowness, redness, dimness
//   fall.events; fall.facts(now); fall.seenFacts(side.at(300)); PARTS;       // words, and what is measured, predicted, not known
//
// The sky for the one who rides along. Every direction is an angle `psi` from straight down (towards the hole), in radians.
//   const eye = fall.eye(now.r);            // or hoverEye(r): the same place, but hanging still on a rocket (only outside the edge)
//   darkAngle(eye);                         // the hole is a perfect dark disc of this half-width round straight down. Closed formula
//   see(eye, psi);                          // null = dark, else { sky, shift, b }: the light comes from the angle `sky` from straight UP on the far
//                                           // sky (more than pi: it went round the hole), and its frequency was multiplied by `shift`
//   skyRow(eye.r, row);                     // the same for a shader: 512 numbers for this r, exact, about 0.3 ms, so make it every frame
//   SKY_GLSL                                // the shader code that reads them: vec4 fallSky(dir, down, row, eye4, spread), the last two from eyeUniform(eye). skyLook() is its twin here
// One row serves the faller and the hovering watcher at the same r: how they move enters only through eyeUniform.
//
// What each call costs (measured on a laptop, Node 22): atOwn, atLeft, atRadius, watch(90).at, see: 0.001 to 0.002 ms; atFar, watch(0).at, whereSeen: 0.005 to 0.01 ms.
//
// How it works: r, the clocks and the colours have closed formulas (a cycloid, Misner, Thorne & Wheeler, Gravitation, section 31.3). A light ray obeys
// (du/dp)^2 = 1/b^2 - u^2 + u^3, u = 1/r, so the angle it sweeps is an elliptic integral, worked out exactly by Carlson's method as in
// scene/hole.ts. Sources, checks and what is left out: docs/credits-fall.md
import type { Fact } from '../types.ts';
import { plain } from './facts.ts';

const { sqrt, abs, min, max, log, exp, expm1, sin, cos, tan, asin, atan, atan2, acos, hypot, cbrt, floor, PI } = Math;

export type Sure = 'measured' | 'predicted' | 'unknown';
export type ThingId = 'person' | 'ship' | 'moon' | 'earth' | 'sun';

// ------------------------------------------------------------------------------------------------ constants
export const LIGHT = 299_792_458; // m/s, exact
const GM_SUN = 1.3271244e20; // m^3/s^2, nominal, IAU 2015 resolution B3
const G0 = 9.80665; // m/s^2, standard weight
/** Light aimed closer than this to a hole's centre falls in: 1.5 x sqrt(3) edge radii. */
export const B_CRIT = 1.5 * sqrt(3);
const RAD = PI / 180;

/** Radius of the edge in metres. */
export const edgeMetres = (suns: number): number => (2 * GM_SUN * suns) / LIGHT ** 2;
/** Mass in Suns of a hole whose edge has this radius in metres. */
export const massOfEdge = (metres: number): number => (metres * LIGHT ** 2) / (2 * GM_SUN);

// ------------------------------------------------------------------------------------------------ things that fall
export interface Thing {
  id: ThingId;
  name: string; // "a person"
  Name: string; // "The person"
  length: number; // m, along the fall
  mass: number; // Suns
  /** Held together by its strength: the difference in pull, per metre of length, that breaks it (1/s^2). 0: held by its own gravity. */
  holds: number;
  /** The place of tearing could be this many times nearer to or further from the centre, because strength is not known exactly. */
  range: [number, number];
  assumed: string; // plain sentence for the screen
}

const KG = 6.6743e-11 / GM_SUN; // Suns per kilogram
const BODY = { height: 1.76, kg: 73, spine: 4160 }; // m, kg, N
const STEEL = { strength: 400e6, density: 7850, length: 100 }; // Pa, kg/m^3, m
const ball = (id: ThingId, name: string, Name: string, km: number, gm: number, range: [number, number], assumed: string): Thing =>
  ({ id, name, Name, length: 2000 * km, mass: gm / GM_SUN, holds: 0, range, assumed });
export const THINGS: Record<ThingId, Thing> = {
  // A rod of mass m and length L, stretched by k per metre, is pulled hardest in the middle: k m L / 8.
  person: { id: 'person', name: 'a person', Name: 'The person', length: BODY.height, mass: BODY.kg * KG, holds: (8 * BODY.spine) / (BODY.kg * BODY.height), range: [0.46, 1.32],
    assumed: 'A person 1.76 m tall and 73 kg, feet first. The spine gives way at a pull of 4,160 newtons, the weight of about 420 kg.' },
  ship: { id: 'ship', name: 'a steel ship', Name: 'The ship', length: STEEL.length, mass: 1e7 * KG, holds: (8 * STEEL.strength) / (STEEL.density * STEEL.length ** 2), range: [0.9, 2.15],
    assumed: 'A ship 100 m long, pointing down, as strong as a solid bar of ordinary steel. A real, hollow and loaded ship breaks earlier.' },
  moon: ball('moon', 'the Moon', 'The Moon', 1737.4, 4902.800118e9, [1, 1.34], 'The Moon is held together by its own gravity. The strength of its rock hardly counts.'),
  earth: ball('earth', 'the Earth', 'The Earth', 6371.0084, 398600.435507e9, [1, 1.34], 'Earth is held together by its own gravity. The strength of its rock hardly counts.'),
  sun: ball('sun', 'the Sun', 'The Sun', 695_700, GM_SUN, [0.32, 1.34], 'The Sun is held together by its own gravity. Its outside goes first; its dense middle holds out longer.'),
};

/** Stretching at a distance: how much faster the far end is pulled than the near end, per metre of length (1/s^2). Exact, and the same for every faller. */
const stretching = (metres: number, suns: number): number => (2 * GM_SUN * suns) / metres ** 3;

/** Distance from the centre, metres, where the thing comes apart. 0: this hole is so light that it would sink into the thing instead. */
export function tearMetres(thing: Thing, suns: number): number {
  if (thing.holds) return cbrt((2 * GM_SUN * suns) / thing.holds);
  // Held by its own gravity: where the hole pulls a stone off the near side. The body as a whole falls too, so only the difference counts:
  // M / (d - R)^2 - M / d^2 = m / R^2. For a heavy hole this is d = R (2 M / m)^(1/3).
  const R = thing.length / 2, k = suns / thing.mass;
  if (k < 0.5) return 0;
  let lo = 1, hi = 4 + 2 * cbrt(2 * k);
  for (let i = 0; i < 60; i++) { const d = (lo + hi) / 2; if ((k * (2 * d - 1)) / ((d - 1) ** 2 * d * d) > 1) lo = d; else hi = d; }
  return R * lo;
}

/** In Suns: lighter holes tear this thing before it reaches the edge, heavier ones only after. */
export function turningMass(thing: Thing): number {
  if (thing.holds) return massOfEdge(LIGHT / sqrt(thing.holds));
  let lo = 1, hi = 1e15;
  for (let i = 0; i < 100; i++) { const m = sqrt(lo * hi); if (tearMetres(thing, m) > edgeMetres(m)) lo = m; else hi = m; }
  return lo;
}

/** A good height to let it go from, in edge radii: well above the place where it is torn. */
export const goodStart = (mass: number, what: ThingId = 'person'): number => max(20, (5 * tearMetres(THINGS[what], mass) + THINGS[what].length) / edgeMetres(mass));

// ------------------------------------------------------------------------------------------------ the path of light
/** Carlson's symmetric elliptic integral of the first kind. */
function rf(x: number, y: number, z: number): number {
  for (;;) {
    const a = (x + y + z) / 3, X = 1 - x / a, Y = 1 - y / a, Z = -X - Y;
    if (abs(X) < 0.01 && abs(Y) < 0.01 && abs(Z) < 0.01) return series(X * Y - Z * Z, X * Y * Z, a);
    const sx = sqrt(x), sy = sqrt(y), sz = sqrt(z), l = sx * sy + sx * sz + sy * sz;
    x = (x + l) / 4; y = (y + l) / 4; z = (z + l) / 4;
  }
}
/** The same for a pair p + iq, p - iq and a real z. */
function rfPair(p: number, q: number, z: number): number {
  for (;;) {
    const a = (2 * p + z) / 3, X = 1 - p / a, Q = q / a, Z = -2 * X;
    if (abs(X) < 0.01 && abs(Q) < 0.01) { const xy = X * X + Q * Q; return series(xy - Z * Z, xy * Z, a); }
    const m = hypot(p, q), l = m + 2 * sqrt(z) * sqrt(max(0, (m + p) / 2));
    p = (p + l) / 4; q /= 4; z = (z + l) / 4;
  }
}
const series = (e2: number, e3: number, a: number): number => (1 - e2 / 10 + e3 / 14 + (e2 * e2) / 24 - (3 * e2 * e3) / 44) / sqrt(a);

/** The three places where 1/b^2 - u^2 + u^3 is zero, for a ray aimed at b > B_CRIT: u1 < 0 < u2 (its nearest point) < u3. */
function turns(b: number): [number, number, number] {
  let u1: number, u2: number;
  if (b > 12) {
    u2 = 1 / b; u1 = -u2;
    for (let i = 0; i < 12; i++) { u2 = 1 / b / sqrt(1 - u2); u1 = -1 / b / sqrt(1 - u1); }
  } else {
    const a = acos(max(-1, 1 - 13.5 / (b * b))) / 3;
    u2 = 1 / 3 + (2 / 3) * cos(a - (2 * PI) / 3); u1 = 1 / 3 + (2 / 3) * cos(a + (2 * PI) / 3);
  }
  return [u1, u2, 1 - u1 - u2];
}

/** Angle around the hole that light aimed at b sweeps on its way in from infinitely far to the distance 1/u, inside the edge too. Exact. */
export function sweep(b: number, u: number): number {
  if (u <= 0 || b <= 0) return 0;
  if (b > B_CRIT) {
    const [u1, u2, u3] = turns(b); u = min(u, u2);
    const x1 = sqrt(u - u1), x2 = sqrt(u2 - u), x3 = sqrt(u3 - u), y1 = sqrt(-u1), y2 = sqrt(u2), y3 = sqrt(u3);
    return 2 * rf(((x1 * x2 * y3 + y1 * y2 * x3) / u) ** 2, ((x1 * x3 * y2 + y1 * y3 * x2) / u) ** 2, ((x2 * x3 * y1 + y2 * y3 * x1) / u) ** 2);
  }
  // One real zero u1 and a pair re +- i im.
  const c = 1 / (b * b), C = 13.5 * c - 1, u1 = 1 / 3 - (2 / 3) * Math.cosh(Math.acosh(max(1, C)) / 3);
  const re = (1 - u1) / 2, im = sqrt(max(0, -c / u1 - re * re));
  const root = (p: number, q: number): [number, number] => { const m = hypot(p, q), s = sqrt((m + abs(p)) / 2), t = s ? q / (2 * s) : 0; return p >= 0 ? [s, t] : [abs(t), q < 0 ? -s : s]; };
  const X = root(u - re, -im), Y = root(-re, -im), x1 = sqrt(u - u1), y1 = sqrt(-u1);
  const wr = X[0] * Y[0] + X[1] * Y[1], wi = X[1] * Y[0] - X[0] * Y[1], zr = ((x1 + y1) * wr) / u, zi = ((x1 - y1) * wi) / u;
  const e = ((X[0] ** 2 + X[1] ** 2) * y1 + (Y[0] ** 2 + Y[1] ** 2) * x1) / u;
  return 2 * rfPair(zr * zr - zi * zi, 2 * zr * zi, e * e);
}

// Directions. Whoever is at r, moving straight in or out, has two numbers: E = energy per mc^2 (with the hole's pull counted) and v = -dr/d(own time),
// with E^2 - v^2 = 1 - 1/r. Hanging still: v = 0. A direction at the angle psi from straight down has
//   q = (E + v) tan(psi / 2), which is the same number for everybody at this r,
//   aim b = 2 r q / (q^2 + 1 - 1/r), and frequency multiplied by 1 / (E - v cos(psi)).
// The dark disc ends at q = qEdge(r). All of this holds outside, at and inside the edge.
/** Where the dark disc ends: its half-width is 2 atan(qEdge / (E + v)). */
function qEdge(r: number): number {
  const p = (1 - 1.5 / r) * sqrt(1 + 3 / r);
  return (r / B_CRIT) * (p > 0 ? (6.75 * (1 - 1 / r)) / (r * r) / (1 + p) : 1 - p);
}
/** Angle from straight up, on the far sky, of the light that arrives from the direction q (q > qEdge). */
function around(r: number, q: number): number {
  const f = 1 - 1 / r, b = (2 * r * q) / (f + q * q);
  if (f > 0 && q * q < f) { const c = max(b, B_CRIT * (1 + 4e-16)); return 2 * sweep(c, turns(c)[1]) - sweep(c, 1 / r); } // it came past the hole
  return sweep(b, 1 / r);
}

// ------------------------------------------------------------------------------------------------ the sky from close by
/** Somebody at r. Make it with fall.eye(r), fallingEye(r, from) or hoverEye(r). */
export interface Eye { r: number; E: number; v: number }

export const fallingEye = (r: number, from: number): Eye => ({ r, E: sqrt(1 - 1 / from), v: sqrt(max(0, 1 / r - 1 / from)) });
/** Hanging still on a strong enough rocket. Not possible at or inside the edge: null. */
export const hoverEye = (r: number): Eye | null => (r > 1 ? { r, E: sqrt(1 - 1 / r), v: 0 } : null);
/** Half-width of the dark disc, radians. pi would be a sky that is dark everywhere. */
export const darkAngle = (e: Eye): number => 2 * atan(qEdge(e.r) / (e.E + e.v));
/** Part of the whole sky that is dark, 0 to 1. */
export const darkPart = (e: Eye): number => { const t = (qEdge(e.r) / (e.E + e.v)) ** 2; return t / (1 + t); };
/** Frequency of the sky's light at the angle psi, times what it was far away. A star of temperature T looks like one of T x shift; the whole light of
 *  each patch of sky is shift^4 times as bright. */
export const shiftAt = (e: Eye, psi: number): number => 1 / (e.E - e.v * cos(psi));

export interface Look { sky: number; shift: number; b: number }
/** What is seen at the angle psi from straight down. Exact. null: the dark disc. */
export function see(e: Eye, psi: number): Look | null {
  if (psi >= PI) return { sky: 0, shift: 1 / (e.E + e.v), b: 0 };
  const q = (e.E + e.v) * tan(max(0, psi) / 2);
  if (q <= qEdge(e.r)) return null;
  return { sky: around(e.r, q), shift: shiftAt(e, psi), b: (2 * e.r * q) / (1 - 1 / e.r + q * q) };
}
/** The other way round: where a star at the angle `sky` from straight up on the far sky is seen, as psi. `image` 0: the plain picture. 1: the second one, on
 *  the other side of the dark disc. 2: the third, back on its own side, and so on, each closer to the disc. */
export function whereSeen(e: Eye, sky: number, image = 0): number {
  const want = image % 2 ? (image + 1) * PI - sky : image * PI + sky;
  return want <= 0 ? PI : 2 * atan(solve(e.r, want) / (e.E + e.v));
}
/** All light of the sky that reaches this eye, against the same sky far from everything. Every frequency counted. Closed formula. */
export function skyLight(e: Eye): number {
  const m = cos(darkAngle(e)), a = e.E - e.v * m, b = e.E + e.v;
  return ((1 + m) * (a * a + a * b + b * b)) / (6 * a ** 3 * b ** 3);
}

// The table. Its coordinate z runs from 0 at the rim of the dark disc to 1 straight up, and is stretched so that the thin bright ring near the centre keeps
// enough points: p = qEdge / q, s = r^1.5 / (1 + r^1.5), a = s p / (1 - p + s p), z = 1 - a^(1/3). Near the rim the angle grows without end like
// -log(1 - a); that part and the plain part 2 atan(1 / q) are taken out, and what is left is smooth.
export const ROW = 512;
const spread = (r: number): number => { const s = r * sqrt(r); return s / (1 + s); };
const qAt = (r: number, z: number): number => { const a = (1 - z) ** 3, s = spread(r); return (qEdge(r) * (s + a * (1 - s))) / a; };

/** Solve around(r, q) = angle for q. */
function solve(r: number, angle: number, guess = 0.5): number {
  // around falls steadily from no end at z = 0 to 0 at z = 1. Secant steps, kept inside a shrinking bracket; near the rim z shrinks like e^-angle.
  const f = (y: number): number => around(r, qAt(r, 1 / (1 + exp(-y)))) - angle;
  let lo = -36, hi = 36, y = log(guess / (1 - guess)), fy = f(y), y0 = y + 0.05, f0 = f(y0);
  for (let i = 0; i < 100; i++) {
    if (fy > 0) lo = max(lo, y); else hi = min(hi, y);
    if (hi - lo < 1e-13 * (1 + abs(y)) || abs(fy) < 3e-15) break;
    let n = y - (fy * (y - y0)) / (fy - f0);
    if (!(n > lo && n < hi) || i % 12 === 11) n = (lo + hi) / 2;
    if (abs(n - y) < 1e-14 * (1 + abs(y))) break;
    y0 = y; f0 = fy; y = n; fy = f(y);
  }
  return qAt(r, 1 / (1 + exp(-y)));
}

/** Fill 512 numbers for SKY_GLSL at this r. Exact at every point; the same row for the faller and for the one who hovers there. */
export function skyRow(r: number, out: Float32Array = new Float32Array(ROW)): Float32Array {
  const n = out.length;
  for (let i = 0; i < n - 1; i++) {
    const z = max(1e-6, i / (n - 1)), q = qAt(r, z);
    out[i] = around(r, q) - 2 * atan(1 / q) + log(1 - (1 - z) ** 3);
  }
  out[n - 1] = 0;
  return out;
}

/** What the shader needs besides the row: the four of eye4 (E + v, E, v, and the tangent of half the dark disc's half-width), then spread. */
export const eyeUniform = (e: Eye): [number, number, number, number, number] => [e.E + e.v, e.E, e.v, qEdge(e.r) / (e.E + e.v), spread(e.r)];

/** GLSL ES 3.00. `row` is a ROW x 1 texture, R32F, NEAREST (no extension needed); eye4 and spread come from eyeUniform.
 *  Returns xyz = direction on the far sky to look up, w = shift; w = 0 is the dark disc. `down` is the unit vector to the hole. highp floats. */
export const SKY_GLSL = /* glsl */ `
vec4 fallSky(vec3 dir, vec3 down, highp sampler2D row, vec4 eye4, float spread) {
  float c = clamp(dot(dir, down), -1.0, 1.0);
  vec3 side = dir - down * c;
  float s = length(side);
  float half_ = c > 0.0 ? s / (1.0 + c) : (1.0 - c) / max(s, 1e-20);
  float p = eye4.w / max(half_, 1e-20);
  if (p >= 1.0) return vec4(0.0);
  float near = 1.0 - p;
  float a = spread * p / (near + spread * p);
  float x = (1.0 - pow(a, 1.0 / 3.0)) * ${(ROW - 1).toFixed(1)};
  float i = min(floor(x), ${(ROW - 2).toFixed(1)});
  float left = texelFetch(row, ivec2(int(i), 0), 0).r;
  float right = texelFetch(row, ivec2(int(i) + 1, 0), 0).r;
  float sky = mix(left, right, x - i) + 2.0 * atan(1.0 / (half_ * eye4.x)) - log(near / (near + spread * p));
  vec3 out_ = -down * cos(sky) + side * (sin(sky) / max(s, 1e-20));
  return vec4(out_, 1.0 / (eye4.y - eye4.z * c));
}
`;

/** The same sums as SKY_GLSL, for checks and for anything drawn without a shader. */
export function skyLook(e: Eye, row: Float32Array, psi: number): { sky: number; shift: number } | null {
  const t = tan(min(psi, PI - 1e-9) / 2), p = qEdge(e.r) / (e.E + e.v) / t, s = spread(e.r);
  if (!(p < 1)) return null;
  const a = (s * p) / (1 - p + s * p), x = (1 - cbrt(a)) * (row.length - 1), i = min(floor(x), row.length - 2);
  return { sky: row[i] + (row[i + 1] - row[i]) * (x - i) + 2 * atan(1 / (t * (e.E + e.v))) - log((1 - p) / (1 - p + s * p)), shift: shiftAt(e, psi) };
}

// ------------------------------------------------------------------------------------------------ the fall
export interface FallSetup { mass: number /* Suns */; from: number /* edge radii, more than 1 */; what?: ThingId }

export interface FallState {
  r: number; // edge radii
  metres: number; // from the centre (size of the circle through here / 2 pi)
  own: number; // s on the faller's clock since letting go
  left: number; // s on that clock until the centre
  far: number; // s on a far clock, no light travel counted. Infinity at and inside the edge
  seen: number; // s: when the watcher straight above sees this moment, counted from seeing it let go. Infinity at and inside the edge
  above: number; // s: what the faller reads on a far clock straight above. Finite everywhere
  speed: number | null; // part of the speed of light, against somebody hanging still at this place. null inside: nobody can
  stretch: number; // pull apart along the fall, 1/s^2 (times the length in metres = m/s^2). Sideways it squeezes with half of this
  ends: number; // g at each end of the falling thing (1 = its weight on Earth), away from the middle
  dark: number; // half-width of the dark disc for the faller, radians
  long: number; // length / length at the start. 1 until torn, then every bit falls by itself
  thin: number; // width / width at the start
  torn: boolean;
  hover: { dark: number; pull: number /* g the rocket must give */; shift: number } | null; // for somebody hanging still here
}

export interface Tear {
  where: 'outside' | 'inside' | 'sinks'; // sinks: this hole is lighter than about half the thing and would go into it
  r: number; metres: number; // 0 when it sinks
  own: number; left: number; seen: number; // s, as in FallState
  atOnce: boolean; // it was let go below the place where it is torn
  range: [number, number]; // metres: strength is not known better than this
  turn: number; // Suns: above this mass it is torn only inside the edge
  text: string;
}

export interface Sight {
  r: number; logEdge: number; // where it is in this picture; natural log of (r - 1), which goes on when r - 1 is too small for a number
  own: number; // s on its clock as seen
  across: number; // edge radii: how far from the middle of the hole it is seen (the dark disc of the hole reaches to 2.598)
  shift: number; // frequency, and speed of its clock, against the same lamp here
  dim: number; // its whole light, against the same lamp at the same distance without the hole
  log10dim: number;
}
export interface Watch {
  side: number; // degrees between the watcher and straight above, 0 to 175
  stops: number; // edge radii: where in the picture it seems to stop for ever
  at(seconds: number): Sight;
  when(r: number): number; // s: when it is seen at r
}

export interface FallEvent { id: string; view: 'faller' | 'watcher'; own: number; seen: number; r: number; text: string; sure: Sure }

export interface Fall {
  mass: number; from: number; thing: Thing;
  edge: number; // metres
  unit: number; // s: light crosses one edge radius
  E: number;
  total: number; // s on its own clock to the centre
  toEdge: number; // s on its own clock to the edge
  inside: number; // s from the edge to the centre
  most: number; // s: the longest anybody could make the inside last, with any rocket
  /** s: for the watcher near the end, wavelength and slowness grow e times in `red`, the light falls e times in `light`; the faint rest that circled the hole in `rest`. */
  fade: { red: number; light: number; rest: number };
  /** s after seeing it let go: when the last bit of light (one photon) of a lamp of so many watts comes out of the hole, in any direction. Good to about one `rest`. */
  last(watts?: number, nanometres?: number): number;
  tear: Tear;
  limits: string[]; // plain sentences: what is only roughly right for this choice
  events: FallEvent[]; // in the order of the faller's clock first, then the watcher's, by `seen`
  atOwn(seconds: number): FallState;
  atLeft(seconds: number): FallState;
  atRadius(r: number): FallState;
  /** By a far clock, no light travel counted. It comes ever closer to the edge and never gets there. */
  atFar(seconds: number): FallState;
  /** 0 to 1, evenly in the logarithm of the distance down to r = 0.001: a good pace for a film. Not real time. */
  atPace(p: number): FallState;
  eye(r: number): Eye;
  watch(degrees: number): Watch;
  facts(s: FallState): Fact[];
  seenFacts(s: Sight): Fact[];
}

const R_END = 1e-3;

export function makeFall(setup: FallSetup): Fall {
  const mass = setup.mass, r0 = max(1 + 1e-9, setup.from), thing = THINGS[setup.what ?? 'person'];
  const edge = edgeMetres(mass), unit = edge / LIGHT, E = sqrt(1 - 1 / r0), k = sqrt(r0 - 1), S = r0 * sqrt(r0);

  // The path: r = r0 sin^2(e), e from pi/2 at the start to 0 at the centre; h = pi/2 - e. Own time left = S (e - sin e cos e).
  const lens = (e: number): number => (e < 0.05 ? e ** 3 * (2 / 3 - e * e * (2 / 15 - e * e * (4 / 315 - (e * e * 2) / 2835))) : e - sin(e) * cos(e));
  const angleLeft = (left: number): number => { // e from own time left
    const L = left / S;
    if (L <= 0) return 0;
    if (L < 0.285) { let e = cbrt(1.5 * L); for (let i = 0; i < 6; i++) e -= (lens(e) - L) / (2 * sin(e) ** 2); return e; }
    let h = max(0, (PI / 2 - L) / 2); const M = h * 2; for (let i = 0; i < 8; i++) h -= (h + sin(h) * cos(h) - M) / (2 * cos(h) ** 2);
    return PI / 2 - h;
  };
  const total = (S * PI) / 2, atEdge = asin(1 / sqrt(r0));

  // Clocks far away, in units of edge radius / c. t: far time. t - r* - log..: when light sent straight up arrives. t + r* + log..: far clock seen from here.
  const common = (r: number, T: number): number => { const h = atan(T); return 2 * log((k + T) / k) + log(r / r0) + k * (2 * h + r0 * h + r * T); };
  const seenOf = (r: number, T: number, lx: number): number => (r === r0 ? 0 : common(r, T) + 2 * (log(r0 - 1) - lx) + (r0 - r));
  const aboveOf = (r: number, T: number): number => common(r, T) - (r0 - r);

  // What it looks like once torn: every bit falls by itself (exact neighbours of the path, Jacobi's equation), from rest against the middle at the tear.
  const metresTear = tearMetres(thing, mass), rTear = min(metresTear / edge, r0);
  // Along the fall the two solutions are cot e, which grows without end at the centre, and `calm`, which dies out there like e^4: they never cancel each other.
  const calm = (e: number): number => { const q = e * e; return e < 0.3 ? q * q * (1 / 5 - q * (2 / 105 - q * (1 / 525 - q * (2 / 51975 - (q * 382) / 70945875)))) : 1 - (1.5 * e - sin(2 * e) / 4) / tan(e); };
  // The mix of the two that is 1 and stands still at the tear: along, then across (there the two are sin^2 e and sin e cos e).
  const eTear = metresTear ? asin(min(1, sqrt(rTear / r0))) : PI / 2, sT = sin(eTear), cT = cos(eTear);
  const calmRise = eTear < 0.3 ? ((sT * sT - calm(eTear) / (sT * sT)) * sT) / cT : (1.5 * eTear - sin(2 * eTear) / 4) / (sT * sT) - ((1.5 - cos(2 * eTear) / 2) * cT) / sT;
  const longAt = (e: number): number => (calmRise / (sT * sT) / tan(e)) + calm(e) / sT ** 4;
  const thinAt = (e: number): number => { const x = sin(e) / sT; return x * (2 * cT * cos(e) - (cT * cT - sT * sT) * x); };

  const state = (e: number, given?: number, logEdge?: number): FallState => {
    const r = given ?? r0 * (e < PI / 4 ? sin(e) ** 2 : 1 - cos(e) ** 2), h = PI / 2 - e, T = 1 / tan(e), lx = logEdge ?? (r > 1 ? log(r - 1) : -Infinity), out = lx > -Infinity;
    const v = T / sqrt(r0), metres = r * edge, stretch = stretching(metres, mass), torn = metresTear > 0 && r <= rTear, eye: Eye = { r, E, v };
    const f = exp(lx) / r;
    return {
      r, metres, own: r === r0 ? 0 : unit * S * (h + sin(h) * cos(h)), left: unit * S * lens(e),
      far: r === r0 ? 0 : out ? unit * (common(r, T) + log(r0 - 1) - lx) : Infinity, seen: out ? unit * seenOf(r, T, lx) : Infinity, above: r === r0 ? 0 : r > 0 ? unit * aboveOf(r, T) : unit * (k * (2 + r0) * (PI / 2) - r0 - log(r0 - 1)),
      speed: out ? v / E : null, stretch, ends: (stretch * thing.length) / 2 / G0, dark: r > 0 ? darkAngle(eye) : PI / 2,
      long: torn ? (r > 0 ? max(1, longAt(e)) : Infinity) : 1, thin: torn ? (r > 0 ? min(1, max(0, thinAt(e))) : 0) : 1, torn,
      hover: out ? { dark: 2 * atan(qEdge(r) / sqrt(f)), pull: LIGHT ** 2 / (2 * edge * r * r * sqrt(f)) / G0, shift: 1 / sqrt(f) } : null,
    };
  };
  const atRadius = (r: number): FallState => { r = min(r0, max(0, r)); return state(r > 0 ? atan2(sqrt(r), sqrt(r0 - r)) : 0, r); };
  const atLeft = (s: number): FallState => state(angleLeft(min(total, max(0, s / unit))));
  const atOwn = (s: number): FallState => {
    const M = max(0, s / unit / S);
    if (M > 1) return atLeft(total * unit - s);
    let h = M / 2; for (let i = 0; i < 8; i++) h -= (h + sin(h) * cos(h) - M) / (2 * cos(h) ** 2);
    return state(PI / 2 - h);
  };

  /** p of pathAt at which a time that grows for ever reaches t. */
  const search = (time: (p: number) => number, t: number): number => {
    if (t <= 0) return 0;
    let lo = 0, hi = 1;
    while (time(hi) < t && hi < 1e6) { lo = hi; hi *= 2; }
    for (let i = 0; i < 60 && hi - lo > 1e-14 * hi; i++) { const m = (lo + hi) / 2; if (time(m) < t) lo = m; else hi = m; }
    return (lo + hi) / 2;
  };
  const atFar = (s: number): FallState => {
    const q = pathAt(search((p) => { const a = pathAt(p); return common(a.r, a.T) + p * p; }, max(0, s / unit)));
    return state(atan2(1, q.T), q.r, q.lx);
  };

  const events: FallEvent[] = [];
  const tear = makeTear();
  const last = (watts = 100, nm = 550): number => {
    // Light that leaves near r = 1.5 almost sideways circles the hole and leaks out, e times less every B_CRIT units of time (Ames & Thorne 1968).
    // How much of it there is was added up ray by ray once (tests/fall.test.mjs does it again): rate x unit x e^(REST - time / B_CRIT).
    const rate = watts / ((6.62607015e-34 * LIGHT) / (nm * 1e-9)), at = seenOf(min(1.5, r0), sqrt(max(0, r0 / min(1.5, r0) - 1)), log(min(1.5, r0) - 1));
    return max(0, unit * (at + B_CRIT * (REST(r0) + log(max(1, rate * unit)))));
  };
  const watches = new Map<number, Watch>();
  const watch = (degrees: number): Watch => {
    const side = min(175, max(0, abs(degrees))); let w = watches.get(side);
    if (!w) watches.set(side, (w = side < 0.01 ? watchAbove() : watchSide(side)));
    return w;
  };

  const fall: Fall = {
    mass, from: r0, thing, edge, unit, E, total: total * unit, toEdge: unit * S * (PI / 2 - lens(atEdge)), inside: unit * S * lens(atEdge), most: (unit * PI) / 2,
    fade: { red: 2 * unit, light: unit / 2, rest: B_CRIT * unit }, last, tear, events, limits: makeLimits(), atOwn, atLeft, atRadius, atFar,
    atPace: (p) => atRadius(p <= 0 ? r0 : r0 * (R_END / r0) ** min(1, p)),
    eye: (r) => fallingEye(min(r, r0), r0), watch,
    facts: (s) => fallFacts(fall, s), seenFacts: (s) => sightFacts(fall, s),
  };
  makeEvents();
  return fall;

  function makeTear(): Tear {
    const turn = turningMass(thing), sinks = metresTear === 0;
    if (sinks) return { where: 'sinks', r: 0, metres: 0, own: 0, left: 0, seen: 0, atOnce: false, range: [0, 0], turn, text: `This hole is lighter than ${thing.name}. It would not tear it apart from outside, but sink into it.` };
    const s = atRadius(rTear), where = rTear > 1 ? 'outside' : 'inside', atOnce = metresTear / edge >= r0;
    const text = atOnce ? `${thing.Name} is torn apart the moment it is let go. The start is too close.`
      : where === 'outside' ? `${thing.Name} is torn apart before the edge, ${lengthWords(metresTear)} from the centre.`
        : `${thing.Name} passes the edge in one piece and is torn apart inside, ${lengthWords(metresTear)} from the centre.`;
    return { where, r: rTear, metres: rTear * edge, own: s.own, left: s.left, seen: s.seen, atOnce, range: [metresTear * thing.range[0], metresTear * thing.range[1]], turn, text };
  }

  function makeLimits(): string[] {
    const out: string[] = [];
    if (tear.where === 'sinks') out.push(`The hole is lighter than ${thing.name}. In truth ${thing.name} would hardly move, and the hole would do the falling. The path here is only right for something small.`);
    else {
      if (thing.mass > 0.01 * mass) out.push(`The hole is not much heavier than ${thing.name}, so it would also be pulled along. Here it stays where it is.`);
      if (thing.length / 2 > 0.1 * metresTear) out.push(`${thing.Name} is large compared with the distance at which it is torn, so its stretched shape is only roughly right.`);
      if (thing.length > edge) out.push(`The hole is smaller than ${thing.name}. What is followed here is its middle. Most of the rest would miss the edge, or arrive later as a thin stream.`);
    }
    out.push('The hole does not turn, has no gas round it, and shines no light of its own.');
    return out;
  }

  // -------------------------------------------------------------------------------------- the far watcher
  // Along the path r - 1 = x0 e^(-p^2): even steps in p follow both the slow start and the endless end.
  function pathAt(p: number): { r: number; lx: number; T: number; own: number } {
    const lx = log(r0 - 1) - p * p, x = exp(lx), r = 1 + x, T = sqrt(((r0 - 1) * -expm1(-p * p)) / r), h = atan(T);
    return { r, lx, T, own: unit * S * (h + (T * r) / r0) };
  }
  function sight(p: number, across: number, lnShift: number, lnDim: number): Sight {
    const s = pathAt(p);
    return { r: s.r, logEdge: s.lx, own: s.own, across, shift: exp(lnShift), dim: exp(lnDim), log10dim: lnDim / Math.LN10 };
  }
  /** ln(E - v) without loss near the edge. */
  function lnUp(r: number, lx: number, T: number): number { return lx - log(r) - log(E + T / sqrt(r0)); }

  function watchAbove(): Watch {
    const time = (p: number): number => { const s = pathAt(p); return seenOf(s.r, s.T, s.lx); };
    return {
      side: 0, stops: 0,
      when: (r) => (r <= 1 ? Infinity : atRadius(r).seen),
      at(seconds) {
        const p = search(time, max(0, seconds / unit)), s = pathAt(p), g = lnUp(s.r, s.lx, s.T);
        return sight(p, 0, g, 4 * g);
      },
    };
  }

  function watchSide(degrees: number): Watch {
    const N = 320, angle = degrees * RAD, pEnd = sqrt(max(log((r0 - 1) / 1e-9), 1)), step = pEnd / (N - 1);
    const U = new Float64Array(N), B = new Float64Array(N), G = new Float64Array(N), D = new Float64Array(N);
    for (let i = 0; i < N; i++) {
      const { r, lx, T } = pathAt(i * step), f = exp(lx) / r, q = solve(r, angle), b = (2 * r * q) / (f + q * q), up = exp(lnUp(r, lx, T)); // up = E - v
      const rs = r + lx; // the tortoise distance
      const t = common(r, T) + log(r0 - 1) - lx;
      // Light sent out at this aim. It goes straight out, or (seen past the hole) first in to its nearest point and then out.
      let delay: number;
      if (q * q >= f) delay = longer(b, 0, 1 / r) - rs;
      else { const u2 = turns(max(b, B_CRIT * (1 + 1e-15)))[1]; delay = rs - 2 * (1 / u2 + log(1 / u2 - 1)) + longer(b, 0, u2) + longer(b, 1 / r, u2); }
      U[i] = t + delay; B[i] = b;
      const g = (up * (q * q + f)) / (q * q + up * up); G[i] = log(g);
      // Brightness: how a narrow cone of light, as it leaves the lamp, is spread over the far sky, times shift^2.
      const d = 1e-5 * q, turned = (around(r, q - d) - around(r, q + d)) / (2 * d), cone = (4 * q * up * up) / (q * q + up * up) ** 2;
      D[i] = 2 * G[i] + log(cone / (sin(angle) * turned));
    }
    const u0 = U[0]; for (let i = 0; i < N; i++) U[i] -= u0;
    const read = (a: Float64Array, x: number): number => { // smooth curve through the points
      const i = min(N - 2, max(0, floor(x))), t = x - i, p1 = a[i], p2 = a[i + 1], p0 = i ? a[i - 1] : 3 * p1 - 3 * p2 + a[i + 2], p3 = i < N - 2 ? a[i + 2] : 3 * p2 - 3 * p1 + a[i - 1];
      return p1 + 0.5 * t * (p2 - p0 + t * (2 * p0 - 5 * p1 + 4 * p2 - p3 + t * (3 * (p1 - p2) + p3 - p0)));
    };
    const end = N - 1;
    return {
      side: degrees, stops: B[end],
      when: (r) => { if (r <= 1) return Infinity; const p = sqrt(max(0, log((r0 - 1) / (r - 1)))); return unit * (p <= pEnd ? read(U, p / step) : U[end] + 2 * (p * p - pEnd * pEnd)); },
      at(seconds) {
        const u = max(0, seconds / unit);
        if (u >= U[end]) { const over = (u - U[end]) / 2; return sight(sqrt(pEnd * pEnd + over), B[end], G[end] - over, D[end] - 4 * over); } // the endless end is a pure exponential
        let lo = 0, hi = end;
        while (hi - lo > 1) { const m = (lo + hi) >> 1; if (U[m] <= u) lo = m; else hi = m; }
        let a = lo, b = lo + 1;
        for (let i = 0; i < 40; i++) { const m = (a + b) / 2; if (read(U, m) < u) a = m; else b = m; }
        const x = (a + b) / 2;
        return sight(x * step, read(B, x), read(G, x), read(D, x));
      },
    };
  }

  function makeEvents(): void {
    const add = (id: string, r: number, text: string, sure: Sure = 'predicted'): void => { if (r > r0) return; const s = atRadius(r); events.push({ id, view: 'faller', own: s.own, seen: s.seen, r, text, sure }); };
    add('start', r0, `${thing.Name} is let go and begins to fall.`);
    if (thing.id === 'person') add('ouch', cbrt((stretching(1, mass) * thing.length) / 2 / G0) / edge, 'Head and feet are now pulled apart as hard as Earth pulls on them. It begins to hurt.');
    if (tear.where !== 'sinks') add('tear', rTear, thing.id === 'person' ? 'The pull along the body is now more than a human spine can hold. The body is torn apart.'
      : thing.id === 'ship' ? 'The pull along the ship is now more than steel can hold. The ship breaks.'
        : `The hole now pulls at the near side of ${thing.name} harder than ${thing.name} can hold it. ${thing.Name} comes apart.`, thing.id === 'sun' && rTear > 1 && mass > 1e5 ? 'measured' : 'predicted'); // stars torn by the giant holes of galaxies have been seen
    else { add('meets', thing.length / 2 / edge, `The hole reaches ${thing.name} and sinks into it.`); return finish(); }
    add('orbit', 3, 'Closer to the hole than this, no orbit lasts.');
    add('ring', 1.5, 'At this distance light itself can run in a circle round the hole.');
    add('edge', 1, rTear > 1 ? 'What is left of it passes the edge. From now on there is no way back.' : 'It passes the edge. There is nothing to see or feel there, but from now on there is no way back.');
    add('centre', 0, 'The centre. What happens here, nobody knows.', 'unknown');
    finish();
  }
  function finish(): void {
    events.sort((a, b) => a.own - b.own);
    if (tear.where === 'sinks') return;
    // What the far watcher sees, from straight above.
    const w = watch(0), list: FallEvent[] = [], see_ = (id: string, seen: number, text: string, sure: Sure = 'predicted'): void => { const s = w.at(seen); list.push({ id, view: 'watcher', own: s.own, seen, r: s.r, text, sure }); };
    const whenShift = (g: number): number => { // seen time when the frequency has fallen to g of the lamp's own
      if (E <= g) return -1;
      const s = pathAt(search((p) => { const a = pathAt(p); return -lnUp(a.r, a.lx, a.T); }, -log(g))); return unit * seenOf(s.r, s.T, s.lx);
    };
    see_('seen-start', 0, `The far watcher sees ${thing.name} being let go.`);
    const red = whenShift(550 / 700), slow = whenShift(0.1), dim = whenShift(1e-6 ** 0.25);
    if (red > 0) see_('seen-red', red, 'A green lamp on it now looks deep red, the last colour an eye can see. After this, only cameras for heat and radio would find it.');
    if (slow > 0) see_('seen-slow', slow, 'Its clock seems to run 10 times slower than the watcher’s own.');
    if (dim > 0) see_('seen-dim', dim, 'Its light is now a million times weaker than without the hole.');
    see_('seen-last', last(), 'The very last bit of light of a 100 watt lamp on it arrives. It was never seen to pass the edge.');
    events.push(...list.sort((a, b) => a.seen - b.seen));
  }
}

/** ln of how much circling light there is, see `last`: a curve through 0.774, 0.740, 0.703, 0.612, 0.39 for starts at no end, 10, 5, 3 and 2. */
const REST = (r0: number): number => (r0 > 2 ? 0.774 - 0.33 / r0 - 4 / r0 ** 4 : 0.35);

/** How much later than light sent straight out at b = 0: the integral of b^2 / (P (1 + P)) over u, P = sqrt(1 - b^2 u^2 (1 - u)). */
function longer(b: number, from: number, to: number): number {
  let sum = 0;
  if (b <= B_CRIT) {
    const bit = (a: number, c: number): void => { for (let i = 0; i < 24; i++) { const u = a + (c - a) * GX[i], P = sqrt(max(1e-300, 1 - b * b * u * u * (1 - u))); sum += ((c - a) * GW[i] * b * b) / (P * (1 + P)); } };
    const cuts = [0, 0.4, 0.6, 2 / 3, 0.74, 0.86, 1].filter((x) => x > from && x < to);
    let a = from; for (const c of cuts) { bit(a, c); a = c; } bit(a, to);
    return sum;
  }
  // With a nearest point u2: u = u2 (1 - w^2) takes the root out.
  const [u1, u2, u3] = turns(b), w1 = sqrt(max(0, 1 - from / u2)), w0 = sqrt(max(0, 1 - to / u2)), n = 4;
  for (let j = 0; j < n; j++) for (let i = 0; i < 24; i++) {
    const a = w0 + ((w1 - w0) * j) / n, w = a + ((w1 - w0) / n) * GX[i], u = u2 * (1 - w * w), R = b * sqrt(u2 * (u3 - u) * (u - u1)); // P = R w
    sum += (((w1 - w0) / n) * GW[i] * 2 * u2 * b * b) / (R * (1 + R * w));
  }
  return sum;
}

// Gauss-Legendre points on 0 to 1, found by Newton's method.
const GX = new Float64Array(24), GW = new Float64Array(24);
for (let i = 0; i < 24; i++) {
  let x = cos((PI * (i + 0.75)) / 24.5), d = 1;
  for (let j = 0; j < 20; j++) { let a = 1, b = x; for (let n = 2; n <= 24; n++) { const c = ((2 * n - 1) * x * b - (n - 1) * a) / n; a = b; b = c; } d = (24 * (x * b - a)) / (x * x - 1); x -= b / d; }
  GX[i] = (1 - x) / 2; GW[i] = 1 / ((1 - x * x) * d * d);
}

// ------------------------------------------------------------------------------------------------ words
/** Seconds in words a 14-year-old reads easily, from trillionths of a second to billions of years. */
export function timeWords(s: number, digits = 2): string {
  if (!Number.isFinite(s)) return 'for ever';
  const a = abs(s), sign = s < 0 ? 'minus ' : '', one = (v: number, unit: string): string => { const t = plain(v, digits); return `${sign}${t} ${unit}${t === '1' ? '' : 's'}`; };
  if (a === 0) return '0 seconds';
  const part = (v: number, name: string): string => { const t = plain(v, digits); return `${sign}${t} ${name}${t === '1' ? '' : 's'} of a second`; };
  if (a < 0.995e-9) return a < 0.995e-15 ? 'less than a thousand-trillionth of a second' : part(a * 1e12, 'trillionth');
  if (a < 0.995e-6) return part(a * 1e9, 'billionth');
  if (a < 0.995e-3) return part(a * 1e6, 'millionth');
  if (a < 0.0995) return part(a * 1e3, 'thousandth');
  if (a < 119.5) return one(a, 'second');
  if (a < 119.5 * 60) return one(a / 60, 'minute');
  if (a < 47.5 * 3600) return one(a / 3600, 'hour');
  if (a < 729.5 * 86400) return one(a / 86400, 'day');
  return one(a / 31_557_600, 'year');
}

export function lengthWords(m: number): string {
  if (m < 0.01) return `${plain(m * 1000, 2)} mm`;
  if (m < 1) return `${plain(m * 100, 2)} cm`;
  if (m < 1000) return `${plain(m, 3)} m`;
  if (m < 9.461e15 / 10) return `${plain(m / 1000, 3)} km`;
  return `${plain(m / 9.4607e15, 3)} light years`;
}
const degreesWords = (rad: number): string => `${plain(rad / RAD, rad / RAD < 10 ? 2 : 3)} degrees`;
const percent = (x: number): string => (x > 0.9995 ? 'more than 99.9%' : x > 0.99 ? `${plain(x * 100, 3)}%` : `${plain(x * 100, 2)}%`);

function fallFacts(f: Fall, s: FallState): Fact[] {
  const facts: Fact[] = [], hole = s.r > 1 ? lengthWords(s.metres - f.edge) : s.r === 1 ? 'here' : 'already passed';
  facts.push({ label: 'Distance to the edge', value: hole, note: s.r > 1 ? `The edge is ${lengthWords(f.edge)} from the centre.` : `${lengthWords(s.metres)} left to the centre.` });
  facts.push({ label: 'Time left', value: s.r > 0 ? timeWords(s.left) : 'none', note: s.r > 1 ? `By its own clock. From the edge to the centre it takes ${timeWords(f.inside)}.` : `By its own clock. Even the best rocket could not stretch the time inside beyond ${timeWords(f.most)}.` });
  if (s.speed !== null) facts.push({ label: 'Speed', value: `${percent(s.speed)} of the speed of light`, note: 'Measured by somebody who hangs still at this place.' });
  const pull = (s.stretch * f.thing.length) / G0;
  facts.push({ label: f.thing.id === 'person' ? 'Pull between head and feet' : 'Pull between the two ends', value: Number.isFinite(pull) ? `${plain(pull, 2)} times Earth’s pull` : 'without limit', note: s.torn ? `Torn apart. ${s.long < 1e6 && s.long > 1.05 ? `The pieces are spread ${plain(s.long, 2)} times as long as it was.` : ''}`.trim() : f.tear.where === 'sinks' ? f.tear.text : `It breaks ${lengthWords(f.tear.metres)} from the centre, ${f.tear.where === 'inside' ? 'inside' : 'outside'} the edge.` });
  facts.push({ label: 'The hole in its sky', value: `${degreesWords(2 * s.dark)} wide`, note: s.hover ? `For somebody hanging still here: ${degreesWords(2 * s.hover.dark)}.` : f.from > 1.18 ? 'It never fills more than half the sky for one who falls.' : 'At the centre it fills exactly half of the sky.' });
  if (s.r > 0) {
    const e = f.eye(s.r), up = e.E + e.v, rim = 1 / shiftAt(e, s.dark);
    facts.push({ label: 'Light from straight above', value: waves(up), note: `At the rim of the dark disc: ${waves(rim)}. Shorter waves are bluer and brighter, longer ones redder and dimmer.` });
  }
  facts.push({ label: 'A far clock above, as it sees it', value: `${timeWords(s.above, 3)} since the start`, note: `Its own clock shows ${timeWords(s.own, 3)}. ${s.r <= 1 ? 'It never gets to see the whole future of the world outside.' : ''}`.trim() });
  if (s.hover) facts.push({ label: 'To hang still here', value: Number.isFinite(s.hover.pull) ? `${plain(s.hover.pull, 2)} times Earth’s pull` : 'impossible', note: 'That is how hard a rocket would have to push.' });
  return facts;
}

const waves = (x: number): string => (abs(x - 1) < 0.005 ? 'waves as long as normal' : x > 1 ? `waves ${plain(x, 3)} times as long` : `waves ${plain(1 / x, 3)} times shorter`);

function sightFacts(f: Fall, s: Sight): Fact[] {
  const x = exp(s.logEdge), away = x * f.edge, short = x < 1e-5 ? (x * f.unit) / f.E : f.toEdge - s.own; // the difference of two long times would lose its last digits
  return [
    { label: 'Seen at', value: away > 1e-15 ? `${lengthWords(away)} above the edge` : 'less than a trillionth of a millimetre above the edge', note: 'It is never seen to pass the edge.' },
    { label: 'Its clock, as seen', value: s.shift > 1e-12 ? s.shift > 1.005 ? `${plain(s.shift, 3)} times faster` : s.shift > 0.095 ? `${percent(min(1, s.shift))} of normal speed` : `${plain(1 / s.shift, 2)} times slower` : 'stopped', note: `By its own clock this is ${timeWords(short)} before the edge. The picture of the edge itself never arrives.` },
    { label: 'Its light', value: s.log10dim > 0.005 ? `${plain(10 ** s.log10dim, 3)} times brighter than without the hole` : s.log10dim > -0.005 ? 'as bright as without the hole' : s.log10dim > -300 ? `${plain(10 ** -s.log10dim, 2)} times weaker` : 'gone', note: `Near the end it halves every ${timeWords(f.fade.light * Math.LN2)}.` },
    { label: 'Its colour', value: s.shift > 1e-12 ? waves(1 / s.shift) : 'waves more than a trillion times as long', note: 'Longer waves are redder. Past deep red the eye sees nothing.' },
  ];
}

/** For each part of what is shown: how sure it is. Sources in docs/credits-fall.md. */
export const PARTS: { what: string; sure: Sure; text: string }[] = [
  { what: 'light-bends', sure: 'measured', text: 'Light bends near a mass. Seen at the Sun since 1919, and as the dark middle of two black holes, M87* and Sagittarius A*.' },
  { what: 'light-reddens', sure: 'measured', text: 'Light that climbs away from a black hole gets redder. Measured on a star passing the one in the middle of our galaxy, in 2018.' },
  { what: 'tears', sure: 'measured', text: 'Black holes tear stars apart. Telescopes have caught the flares of many of them.' },
  { what: 'slows-and-fades', sure: 'predicted', text: 'Seen from far away, a falling thing slows, reddens and fades at the edge. Nobody has watched one thing do it yet.' },
  { what: 'edge', sure: 'predicted', text: 'The one who falls notices nothing at the edge of a big hole. That is Einstein’s theory; nobody can go and report back.' },
  { what: 'inside', sure: 'predicted', text: 'The view inside is worked out with Einstein’s theory for a hole that does not turn. It can never be checked from outside.' },
  { what: 'turning', sure: 'unknown', text: 'Real holes are expected to turn, and what the deep inside of a turning hole is like is not settled.' },
  { what: 'centre', sure: 'unknown', text: 'What is at the centre is not known. The theory says “no size at all” there, which tells us the theory ends.' },
];
