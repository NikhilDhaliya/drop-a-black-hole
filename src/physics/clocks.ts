// Two clocks and a black hole: one twin stays at home, the other goes down, circles close to the hole, and comes back.
//
// Exact, for a hole that spins (Kerr) or does not (Schwarzschild), in the plane of its equator (Bardeen, Press and Teukolsky 1972):
//   home      a wide circle at 120 GM/c^2 (60 edge radii of a hole that does not spin). Its own clock is counted, about 1% slower than one infinitely far away
//   the way   free fall. One push takes her off the home circle, onto the path that just touches the low circle; a second push there keeps her on it.
//             The way back is the same path flown the other way. Two numbers stay the same on it (energy E, turning L), both clocks are integrals along it
//   the stay  a circle that holds by itself, never lower than the last such circle there is. She may only leave when home will be where she arrives,
//             so the stay is a little longer than was asked for: by less than one meeting of the two circles
// Units inside: GM/c^2 for lengths and GM/c^3 for times; `e` = r - 1, so that nothing is lost for a hole that spins all but as fast as it can
// (the film's hole: 1 - spin = 1.3e-14). Facts and tables are in seconds.
//
// Two cases that are measured use the first order of the same theory, which is exact enough there to ten digits:
//   earth     a satellite against a clock on the ground (GPS)
//   s2        the star S2, which goes down to Sagittarius A* and comes back every 16 years
//
//   const t = makeTrip(params);   // once per change of a dial, about 5 ms
//   const m = momentAt(t, at);    // at = 0 to 1: where she is, what both clocks show
// Sources, checks and what is left out: docs/credits-clocks.md
import type { Fact } from '../types.ts';
import { AU_KM } from '../types.ts';
import { far, plain, span } from './facts.ts';
import { THINGS } from './fall.ts';

const { abs, sqrt, cbrt, min, max, log, log1p, expm1, exp, sin, cos, sinh, cosh, asinh, asin, atan2, atanh, floor, round, PI } = Math;
type Params = Record<string, number | string>;
const clamp = (x: number, a = 0, b = 1): number => min(b, max(a, x));
const smooth = (x: number): number => { const t = clamp(x); return t * t * (3 - 2 * t); };

// ------------------------------------------------------------------------------------------------ constants
const LIGHT = 299_792_458; // m/s, exact
const GM_SUN = 1.3271244e20; // m^3/s^2, IAU 2015 resolution B3
const GM_EARTH = 3.986004418e14; // m^3/s^2, WGS 84
/** How much slower a clock at sea level runs than one far away from Earth, the turning of the ground included: L_G, exact by definition (IAU 2000 resolution B1.9). */
const GROUND = 6.969290134e-10;
const EARTH_R = 6371.0084e3; // m, mean
/** The lowest circle offered round Earth: 400 km up, as the space station. Lower down the air brakes too much. */
export const LOW = 6778.137e3; // m
const HOUR = 3600, DAY = 86400, YEAR = 365.25 * DAY;
export const G0 = 9.80665;
/** Home's circle, GM/c^2. */
export const HOME = 120;
/** GRAVITY Collaboration 2024 (the same numbers as in places.ts): the star S2. */
const S2 = { suns: 4.2996e6, a: 0.12502 * 8275.9 * AU_KM * 1000, e: 0.88444 };
export const SGR = 4.3e6, M87 = 6.5e9;

/** What the dial for the spin means: 1 - spin / the largest possible spin. */
export const SPINS: Record<string, number> = { none: 1, half: 0.5, ninety: 0.1, most: 0.002, film: 1.3e-14 };
export const STAYS: Record<string, number> = { hour: HOUR, day: DAY, month: 30 * DAY, year: YEAR, four: 4 * YEAR, ten: 10 * YEAR };
/** The dials as they stand in the two measured cases. Whoever turns one of them leaves the case and flies to a hole. */
export const EARTH_DIALS = { mass: SGR, spin: 'none' }, S2_DIALS = { near: 1, mass: SGR, spin: 'none', stay: 'year' };

// ------------------------------------------------------------------------------------------------ circles
/** r - 1 of the last circle that holds, for the way round that goes with the spin; `d` = 1 - spin.
 *  r^2 - 6 r + 8 a sqrt(r) - 3 a^2 = 0, written in h = sqrt(r) - 1 so that nothing cancels: 4 h^3 + h^4 = 2 d + 8 d h + 3 d^2 with d counted from the limit. */
export function lastCircle(d: number): number {
  let h = max(cbrt(d / 2), d); for (let i = 0; i < 60; i++) h -= (4 * h ** 3 + h ** 4 - 2 * d - 8 * d * h - 3 * d * d) / (12 * h * h + 4 * h ** 3 - 8 * d);
  return h * (2 + h);
}
/** r - 1 of the hole's edge. */
export const edgeOf = (d: number): number => sqrt(d * (2 - d));
const delta = (e: number, d: number): number => e * e - d * (2 - d);
export interface Circle {
  /** How many times faster a clock infinitely far away runs. */ rate: number;
  /** Turning seen from far away, radians per GM/c^3. */ turn: number;
  /** L - aE */ x: number;
  /** Speed against somebody who only goes along with the turning of space, parts of light speed. */ speed: number;
}
export function circleAt(e: number, d: number): Circle {
  const r = 1 + e, a = 1 - d, y = 1 / sqrt(r), k = -expm1(-0.5 * log1p(e)), q = sqrt(k * k * (1 + 2 * y) - 2 * d * y ** 3), up = 1 + a * y ** 3;
  return { rate: up / q, turn: 1 / (r ** 1.5 + a), x: (sqrt(r) * (1 - a * y)) / q, speed: (r * r - 2 * a * sqrt(r) + a * a) / (sqrt(delta(e, d)) * (r ** 1.5 + a)) };
}
/** How strongly head and feet are pulled apart, 1/(GM/c^3)^2 (Marck 1983). At rest far away it is Newton's 2 / r^3. */
export const stretchAt = (e: number, x: number): number => { const r = 1 + e; return (2 + (3 * x * x) / (r * r)) / r ** 3; };

// ------------------------------------------------------------------------------------------------ the way between two circles
export interface Leg {
  E: number; x: number;
  /** From home (0) to the low circle (last), all counted from the start. */
  e: Float64Array; own: Float64Array; far: Float64Array; turn: Float64Array; rate: Float64Array;
  /** Speed against the low circle and against home, parts of light speed. */ brake: number; leave: number;
}
/** Free fall from rest in distance at home to the point where it just touches the circle at 1 + e0. */
export function legTo(e0: number, d: number, n = 900): Leg {
  const a = 1 - d, rp = 1 + e0, V = (e: number, x: number): number => { const r = 1 + e; return (a * x + sqrt(delta(e, d) * (r * r + x * x))) / (r * r); };
  let lo = 0, hi = 60; for (let i = 0; i < 90; i++) { const m = (lo + hi) / 2; if (V(e0, m) < V(HOME - 1, m)) lo = m; else hi = m; }
  const x = (lo + hi) / 2, E = V(HOME - 1, x), b = (1 - E) * (1 + E), r3 = (2 * x * x) / (b * HOME * rp); // the third place where the way in and out would stop
  // r = low + (home - low) sin^2(c): both ends are smooth in c. Close to the edge of a fast hole the clocks run apart so quickly that c needs tiny steps there.
  const wide = HOME - rp, c0 = min(0.5, sqrt((e0 - edgeOf(d)) / wide)), Y = asinh(PI / 2 / c0), out: Leg = { E, x, e: new Float64Array(n + 1), own: new Float64Array(n + 1), far: new Float64Array(n + 1), turn: new Float64Array(n + 1), rate: new Float64Array(n + 1), brake: 0, leave: 0 };
  const rates = (y: number): [number, number, number, number] => { const c = c0 * sinh(y), e = e0 + wide * sin(c) ** 2, r = 1 + e, D = delta(e, d), P = E * r * r - a * x, z = (2 * c0 * cosh(y)) / sqrt(b * r * (e0 + 1 - r3 + wide * sin(c) ** 2)); return [z * ((P * (r * r + a * a)) / D + a * x), z * r * r, z * (x + (a * P) / D), e]; };
  const h = Y / n; let was = rates(Y); out.e[0] = HOME - 1; out.rate[0] = was[0] / was[1];
  for (let i = 1; i <= n; i++) { // Simpson, from home inwards
    const y = Y - i * h, mid = rates(y + h / 2), now = rates(y); const add = (k: number): number => (h / 6) * (was[k] + 4 * mid[k] + now[k]);
    out.far[i] = out.far[i - 1] + add(0); out.own[i] = out.own[i - 1] + add(1); out.turn[i] = out.turn[i - 1] + add(2); out.e[i] = now[3]; out.rate[i] = now[0] / now[1]; was = now;
  }
  out.e[n] = e0;
  const against = (c: Circle): number => { const g = c.rate * (E * (1 - a * c.turn) - x * c.turn); return sqrt(max(0, 1 - 1 / (g * g))); };
  out.brake = against(circleAt(e0, d)); out.leave = against(circleAt(HOME - 1, d));
  return out;
}
/** How long a flash needs from 1 + e to home's circle, for light that starts neither with nor against the turning, GM/c^3: dt/dr = sqrt((r^2 + a^2)^2 - a^2 D) / D. */
export function climb(e: number, d: number): number {
  const a = 1 - d, s = edgeOf(d), n = 400, top = log((HOME - 1 - s) / (e - s)), f = (y: number): number => { const g = (e - s) * exp(y), q = s + g, r = 1 + q, D = g * (g + 2 * s); return (sqrt((r * r + a * a) ** 2 - a * a * D) / D) * g; };
  let sum = f(0) + f(top); for (let i = 1; i < n; i++) sum += (i % 2 ? 4 : 2) * f((top * i) / n); return (sum * top) / n / 3;
}

// ------------------------------------------------------------------------------------------------ bent light, for the picture
/** Where something at the distance D (edge radii) from a hole that does not spin is seen, as its distance off centre, for eyes far away at the angle
 *  psi from it (Poutanen 2020, eq. 2, better than Beloborodov 2002). Exact at the edge itself for psi = 90 degrees to 1 part in 1,000. */
export function offCentre(D: number, psi: number): number {
  const u = 1 / D, y = 1 - cos(psi), t = max(1e-6, 1 - y / 2), k = (1 - u) * y * (1 + (u * u * y * y) / 112 - (Math.E / 100) * u * y * (log(t) + y / 2));
  return D * sqrt(max(0, k * (2 - k)) / max(1e-9, 1 - u));
}
/** The same for a camera at the distance r0: the angle from the hole's middle, radians. psi: angle at the hole between the camera and the thing. */
export function seenAt(D: number, psi: number, r0: number): number {
  const c = D * cos(psi), s = D * sin(psi); if (r0 - c < 0.12 * r0 || D > 0.98 * r0) return atan2(s, r0 - c);
  const hold = sqrt(1 - 1 / max(1.01, r0)) / r0; let a = atan2(s, r0 - c);
  for (let i = 0; i < 16; i++) { const b = asin(min(1, offCentre(D, min(PI, psi + a)) * hold)), done = abs(b - a) < 8e-5; a = b; if (done) break; }
  return a;
}
/** Where she is drawn, edge radii: as far outside the edge as she is, so that a spinning hole (whose edge is smaller) fits onto the drawn one. */
export const drawnAt = (e: number, d: number): number => 1 + (e - edgeOf(d)) / 2;

// ------------------------------------------------------------------------------------------------ the whole trip
export type Kind = 'hole' | 'earth' | 's2';
/** How long each part is on the screen, seconds. */
export const SHOWN = { way: 10, stay: 32, back: 10, end: 8 }, SECONDS = 60;
const N = 3200, STEP = SECONDS / N; // moments kept, evenly on the screen
/** Where a hand stands: 12 marks to a turn. */
export const MARK = PI / 6;

export interface Trip {
  kind: Kind; mass: number; d: number; near: number; asked: number;
  /** GM/c^3 in seconds. */ unit: number;
  /** r - 1 of her circle (hole); metres (others). */ low: number;
  /** How many times faster home's clock runs than hers on the circle. For the measured cases use `gain`. */ rate: number;
  /** By how much her clock gains on home's, parts (negative: it loses). */ gain: number;
  way: { her: number; home: number }; stay: { her: number; home: number }; total: { her: number; home: number };
  circle: Circle; leg: Leg | null;
  /** One time round, seconds of home's clock. */ lap: number;
  /** One time round, on the drawing, seconds of watching. */ drawnLap: number;
  /** On the circle her hand needs this long from mark to mark, seconds of her clock. */ mark: number;
  /** The pull that tears a person: 1 and more. */ torn: number;
  /** Where that happens, r - 1, when it does. */ tornAt: number;
  /** When she sends a flash: seconds of watching, and what her clock shows. */ flashes: { s: number; her: number }[];
  her: Float64Array; home: Float64Array; ahead: Float64Array; r: Float64Array; turn: Float64Array; handHer: Float64Array; handHome: Float64Array; pace: Float64Array;
  /** Parts of the time line, 0 to 1. */ marks: { circle: number; back: number; end: number };
}

const NICE = [1e-6, 2e-6, 5e-6, 1e-5, 2e-5, 5e-5, 1e-4, 2e-4, 5e-4, 1e-3, 2e-3, 5e-3, 0.01, 0.02, 0.05, 0.1, 0.2, 0.5, 1, 2, 5, 10, 15, 30, 60, 120, 180, 300, 600, 900, 1800, HOUR, 2 * HOUR, 3 * HOUR, 6 * HOUR, 12 * HOUR, DAY, 2 * DAY, 3 * DAY, 5 * DAY, 10 * DAY, 15 * DAY, YEAR / 12, YEAR / 6, YEAR / 4, YEAR / 2, YEAR, 2 * YEAR];
const nice = (x: number): number => NICE.reduce((a, b) => (abs(log(b / x)) < abs(log(a / x)) ? b : a));

export function readParams(p: Params): { kind: Kind; near: number; mass: number; spin: string; stay: string } {
  const n = (v: unknown, lo: number, hi: number, or: number): number => { const x = Number(v ?? or); return Number.isFinite(x) ? clamp(x, lo, hi) : or; };
  const near = n(p.near, 1, 12, 1), mass = n(p.mass, 3, 1e10, SGR), spin = String(p.spin) in SPINS ? String(p.spin) : 'most', stay = String(p.stay) in STAYS ? String(p.stay) : 'four';
  const kind: Kind = p.case === 'earth' && mass === EARTH_DIALS.mass && spin === EARTH_DIALS.spin ? 'earth' : p.case === 's2' && near === S2_DIALS.near && mass === S2_DIALS.mass && spin === S2_DIALS.spin && stay === S2_DIALS.stay ? 's2' : 'hole';
  return { kind, near, mass, spin, stay };
}

const list = (): Float64Array => new Float64Array(N + 1);
/** A table read at any place between its entries. */
const read = (a: Float64Array, x: number): number => { const f = clamp(x, 0, a.length - 1), i = min(a.length - 2, floor(f)); return a[i] + (a[i + 1] - a[i]) * (f - i); };

export function makeTrip(p: Params): Trip {
  const { kind, near, mass, spin, stay } = readParams(p);
  const t = { kind, mass, near, asked: STAYS[stay], her: list(), home: list(), ahead: list(), r: list(), turn: list(), handHer: list(), handHome: list(), pace: list(), flashes: [], torn: 0, tornAt: 0, marks: { circle: SHOWN.way / SECONDS, back: (SHOWN.way + SHOWN.stay) / SECONDS, end: 1 - SHOWN.end / SECONDS } } as unknown as Trip;
  if (kind === 'hole') hole(t, SPINS[spin]); else if (kind === 'earth') earth(t); else star(t);
  hands(t); return t;
}

function hole(t: Trip, d: number): void {
  const e0 = (1 + lastCircle(d)) * t.near - 1, unit = (GM_SUN * t.mass) / LIGHT ** 3, c = circleAt(e0, d), h = circleAt(HOME - 1, d), leg = legTo(e0, d), n = leg.e.length - 1;
  const wayFar = leg.far[n], wayOwn = leg.own[n]; t.d = d; t.unit = unit; t.low = e0; t.circle = c; t.leg = leg; t.rate = c.rate / h.rate; t.gain = 1 / t.rate - 1;
  // Home has to be there when she arrives: 2 x her turning on the way + on the circle = home's turning in the whole time + full turns.
  const gap = c.turn - h.turn, want = (t.asked / unit) * c.rate, k = Math.ceil((gap * want + 2 * leg.turn[n] - 2 * h.turn * wayFar) / (2 * PI) - 1e-9), stayFar = max(want, (2 * PI * k - 2 * leg.turn[n] + 2 * h.turn * wayFar) / gap);
  t.way = { her: wayOwn * unit, home: (wayFar / h.rate) * unit }; t.stay = { her: (stayFar / c.rate) * unit, home: (stayFar / h.rate) * unit }; t.total = { her: 2 * t.way.her + t.stay.her, home: 2 * t.way.home + t.stay.home };
  t.lap = ((2 * PI) / c.turn / h.rate) * unit;
  const strong = THINGS.person.holds * unit * unit; t.torn = stretchAt(e0, c.x) / strong;
  if (t.torn >= 1) for (let i = 0; i <= n; i++) if (stretchAt(leg.e[i], leg.x) >= strong) { t.tornAt = max(e0, leg.e[i]); break; }
  // The way on the screen: a mixture of evenly along the fall, evenly in the distance as it is drawn, and evenly in how far the clocks have run apart
  const q = new Float64Array(n + 1), fall = new Float64Array(n + 1), down1 = new Float64Array(n + 1), slow = new Float64Array(n + 1), press = (r: number): number => (r < 6 ? r / 6 : 1 + log(r / 6)); let b = 0;
  for (let i = 1; i <= n; i++) { b += abs(log(leg.rate[i] / leg.rate[i - 1])); fall[i] = PI / 2 - asin(sqrt(clamp((leg.e[i] - e0) / (HOME - 1 - e0)))); down1[i] = press(HOME) - press(1 + leg.e[i]); slow[i] = b; }
  const w = clamp(b / 5, 0.12, 0.55); for (let i = 0; i <= n; i++) q[i] = (1 - w) * (0.45 * (fall[i] / fall[n]) + 0.55 * (down1[i] / down1[n])) + w * (slow[i] / b); q[n] = 1;
  const at = new Float64Array(1201); for (let i = 0, j = 0; i <= 1200; i++) { const x = i / 1200; while (j < n - 1 && q[j + 1] < x) j++; at[i] = j + clamp((x - q[j]) / max(1e-300, q[j + 1] - q[j])); }
  // Her place on the drawing, against home, which stands still there. No faster than an eye can follow.
  const TOP = (2 * PI) / 5.2, last = (N * (SECONDS - SHOWN.end)) / SECONDS, true1 = (gap * stayFar) / SHOWN.stay, spin1 = min(TOP, true1);
  const run = (s: number): { e: number; own: number; far: number; turn: number; rate: number } => { // the way down, s = seconds of watching
    const f = read(at, clamp(s / SHOWN.way) * 1200); return { e: read(leg.e, f), own: read(leg.own, f), far: read(leg.far, f), turn: read(leg.turn, f) - h.turn * read(leg.far, f), rate: read(leg.rate, f) }; };
  const swing = new Float64Array(2401); { let was = run(0).turn; for (let i = 1; i <= 2400; i++) { const s = (i / 2400) * SHOWN.way, now = run(s).turn, v = max(0, (now - was) / (SHOWN.way / 2400)), most = 1.25 * TOP + (spin1 - 1.25 * TOP) * smooth((s - SHOWN.way + 2) / 2); swing[i] = swing[i - 1] + min(v, most) * (SHOWN.way / 2400); was = now; } }
  const down = swing[2400], turns = spin1 === true1 && k < 4 ? k : max(round((2 * down + spin1 * SHOWN.stay) / (2 * PI)), Math.ceil(down / PI + 0.2)), circ = (2 * PI * turns - 2 * down) / SHOWN.stay; // full turns, so that she ends at home
  t.drawnLap = (2 * PI) / max(1e-9, circ);
  const endPace = min((run(0.25).far - run(0).far) / 0.25, (0.03 * (2 * wayOwn + stayFar / c.rate)) / SHOWN.end); // side by side again, both clocks run on
  for (let i = 0; i <= N; i++) {
    const s = i * STEP; let own: number, away: number, e: number, turn: number;
    if (s <= SHOWN.way) { const m = run(s); own = m.own; away = m.far; e = m.e; turn = read(swing, (s / SHOWN.way) * 2400); t.pace[i] = m.rate / h.rate; }
    else if (s <= SHOWN.way + SHOWN.stay) { const f = (s - SHOWN.way) / SHOWN.stay; own = wayOwn + (f * stayFar) / c.rate; away = wayFar + f * stayFar; e = e0; turn = down + circ * (s - SHOWN.way); t.pace[i] = t.rate; }
    else if (i <= last) { const z = ((SHOWN.way + SHOWN.stay + SHOWN.back - s) / SHOWN.back) * SHOWN.way, m = run(z); own = 2 * wayOwn + stayFar / c.rate - m.own; away = 2 * wayFar + stayFar - m.far; e = m.e; turn = 2 * down + circ * SHOWN.stay - read(swing, (z / SHOWN.way) * 2400); t.pace[i] = m.rate / h.rate; }
    else { const more = (s - SECONDS + SHOWN.end) * endPace; own = 2 * wayOwn + stayFar / c.rate + more / h.rate; away = 2 * wayFar + stayFar + more; e = HOME - 1; turn = 2 * down + circ * SHOWN.stay; t.pace[i] = 1; }
    t.her[i] = own * unit; t.home[i] = (away / h.rate) * unit; t.ahead[i] = t.her[i] - t.home[i]; t.r[i] = e; t.turn[i] = turn;
  }
}

/** Up from the ground, a stay, and down again. The clocks differ by parts in ten billion, so only the difference is added up. */
function earth(t: Trip): void {
  const r = LOW * t.near, m = GM_EARTH / LIGHT ** 2, a = (r + EARTH_R) / 2, ec = (r - EARTH_R) / (r + EARTH_R), w = sqrt(GM_EARTH / a ** 3), way = PI / w;
  t.d = 1; t.unit = m / LIGHT; t.low = r; t.leg = null; t.gain = GROUND - (1.5 * m) / r; t.rate = 1 - t.gain; t.circle = { rate: 1 + (1.5 * m) / r, turn: 0, x: 0, speed: sqrt(GM_EARTH / r) / LIGHT };
  t.lap = 2 * PI * sqrt(r ** 3 / GM_EARTH); const stay = t.asked; t.way = { her: way, home: way }; t.stay = { her: stay * (1 + t.gain), home: stay };
  const up = (E: number): { t: number; ahead: number; r: number; turn: number } => ({ t: (E - ec * sin(E)) / w, ahead: (GROUND + m / (2 * a)) * ((E - ec * sin(E)) / w) - ((2 * m) / a) * (E / w), r: a * (1 - ec * cos(E)), turn: 2 * atan2(sqrt(1 + ec) * sin(E / 2), sqrt(1 - ec) * cos(E / 2)) });
  const top = up(PI), TOP = (2 * PI) / 6.4, laps = min(TOP, ((2 * PI) / t.lap) * (stay / SHOWN.stay)), turns = max(1, round((2 * PI + laps * SHOWN.stay) / (2 * PI))), circ = turns < 2 ? 0 : ((turns - 1) * 2 * PI) / SHOWN.stay; t.drawnLap = circ ? (2 * PI) / circ : Infinity;
  const ease = (s: number, T: number): number => PI * (s / T), pace = up(PI / 24).t / (SHOWN.back / 24);
  for (let i = 0; i <= N; i++) {
    const s = i * STEP; let time: number, ahead: number, q: number, turn: number, gain: number; const g = (x: number): number => GROUND + m / (2 * a) - (2 * m) / x;
    if (s <= SHOWN.way) { const u = up(ease(s, SHOWN.way)); time = u.t; ahead = u.ahead; q = u.r; turn = u.turn; gain = g(q); }
    else if (s <= SHOWN.way + SHOWN.stay) { const f = (s - SHOWN.way) / SHOWN.stay; time = way + f * stay; ahead = top.ahead + f * stay * t.gain; q = r; turn = PI + circ * (s - SHOWN.way); gain = t.gain; }
    else if (s <= SECONDS - SHOWN.end) { const u = up(ease(SECONDS - SHOWN.end - s, SHOWN.back)); time = 2 * way + stay - u.t; ahead = 2 * top.ahead + stay * t.gain - u.ahead; q = u.r; turn = 2 * PI + circ * SHOWN.stay - u.turn; gain = g(q); }
    else { time = 2 * way + stay + (s - SECONDS + SHOWN.end) * pace; ahead = 2 * top.ahead + stay * t.gain; q = EARTH_R; turn = 2 * PI + circ * SHOWN.stay; gain = 0; }
    t.home[i] = time; t.ahead[i] = ahead; t.her[i] = time + ahead; t.r[i] = q; t.turn[i] = turn; t.pace[i] = 1 - gain;
  }
  const end = round((SECONDS - SHOWN.end) / STEP); t.total = { her: t.her[end], home: t.home[end] };
}

/** One whole orbit of S2, from its far end through the closest point (May 2018) and out again. */
function star(t: Trip): void {
  const m = (GM_SUN * S2.suns) / LIGHT ** 2, a = S2.a, e = S2.e, w = sqrt((m * LIGHT ** 2) / a ** 3);
  t.mass = S2.suns; t.d = 1; t.unit = m / LIGHT; t.low = a * (1 - e); t.leg = null; t.circle = { rate: 1, turn: 0, x: 0, speed: 0 }; t.lap = (2 * PI) / w; t.drawnLap = SECONDS;
  t.gain = m / (2 * a) - (2 * m) / t.low; t.rate = 1 - t.gain;
  // The closest point a little before the middle, and slower there: evenly in the angle seen from the middle of the oval
  for (let i = 0; i <= N; i++) { const E = -PI + (2 * PI * i) / N, r = a * (1 - e * cos(E)); t.home[i] = (E - e * sin(E) + PI) / w; t.ahead[i] = (m / (2 * a)) * t.home[i] - ((2 * m) / a) * ((E + PI) / w); t.her[i] = t.home[i] + t.ahead[i]; t.r[i] = r; t.turn[i] = 2 * atan2(sqrt(1 + e) * sin(E / 2), sqrt(1 - e) * cos(E / 2)); t.pace[i] = 1 + (2 * m) / r - m / (2 * a); }
  t.way = { her: t.her[N] / 2, home: t.home[N] / 2 }; t.stay = { her: 0, home: 0 }; t.total = { her: t.her[N], home: t.home[N] }; t.marks = { circle: 0.4, back: 0.6, end: 1 };
}

/** How the hands turn. At every moment the two speeds stand to each other exactly as the two clocks do; how quickly both are shown is chosen:
 *  far apart, hers gets slower and home's gets faster, so that hers is still seen to move. On the circle a mark is a round length of time. */
function hands(t: Trip): void {
  const FREE = PI / 3; // a turn in six seconds
  const count = 20 + 18 / t.rate, m = nice(t.stay.her / count) || 1, slow = t.kind === 's2' ? FREE : (MARK * (t.stay.her / m)) / SHOWN.stay, L = log(max(1.02, t.rate));
  t.mark = t.kind === 's2' ? 0 : m; let was = 0; const flashes: { s: number; her: number }[] = [];
  for (let i = 0; i <= N; i++) {
    const s = i * STEP, legs = t.kind === 's2' ? 0 : s < SHOWN.way ? smooth(s / SHOWN.way) : s < SHOWN.way + SHOWN.stay ? 1 : smooth((SECONDS - SHOWN.end - s) / SHOWN.back), far = clamp(log(max(1, t.pace[i])) / L);
    const w = legs <= 0 ? 0 : legs >= 1 ? 1 : t.rate > 1.02 ? min(1, 0.5 * legs + 0.5 * far) : legs, v = FREE * (slow / FREE) ** w;
    if (i) { t.handHer[i] = t.handHer[i - 1] + v * STEP; t.handHome[i] = t.handHome[i - 1] + v * t.pace[i] * STEP; }
    const now = floor(t.handHer[i] / MARK + 1e-9); if (now > was) { was = now; if (s < SECONDS - SHOWN.end || t.kind === 's2') flashes.push({ s, her: t.her[i] }); }
  }
  t.flashes = flashes;
}

export type Part = 'way' | 'circle' | 'back' | 'home';
export interface Moment { s: number; part: Part; her: number; home: number; ahead: number; r: number; turn: number; handHer: number; handHome: number; /** how many times faster home's clock runs right now */ pace: number }
export function momentAt(t: Trip, at: number): Moment {
  const x = clamp(at) * N, s = clamp(at) * SECONDS, g = (a: Float64Array): number => read(a, x), k = t.marks;
  return { s, part: at < k.circle ? 'way' : at < k.back ? 'circle' : at < k.end || t.kind === 's2' ? 'back' : 'home', her: g(t.her), home: g(t.home), ahead: g(t.ahead), r: g(t.r), turn: g(t.turn), handHer: g(t.handHer), handHome: g(t.handHome), pace: g(t.pace) };
}

// ------------------------------------------------------------------------------------------------ words
/** A length of time in words, finer than `span` where one decimal says more: 2.7 hours. */
const years = (s: number): string => (s >= 7170 && s < 35820 ? `${Number((s / HOUR).toFixed(1))} hours` : s >= 119.5 && s < 597 ? `${Number((s / 60).toFixed(1))} minutes` : span(s / YEAR));
const many = (n: number, one: string): string => `${n.toLocaleString('en-US')} ${one}${n === 1 ? '' : 's'}`;
const two = (n: number): string => String(n).padStart(2, '0');
/** What a clock shows. `whole` decides the units: both clocks of a trip get the same ones. */
export function reading(s: number, whole: number, kind: Kind = 'hole', fine = false): string {
  const v = max(0, s);
  if (kind === 'earth') { const u = round(v * 1e6), d = floor(u / 8.64e10), r = u - d * 8.64e10; return `${d ? `${many(d, 'day')} ` : ''}${two(floor(r / 3.6e9))}:${two(floor((r % 3.6e9) / 6e7))}:${two(floor((r % 6e7) / 1e6))}.${String(r % 1e6).padStart(6, '0')}`; }
  if (whole >= 2 * YEAR) { const y = floor(v / YEAR + 1e-12), d = floor((v - y * YEAR) / DAY); return `${y || kind === 's2' ? `${many(y, 'year')} ` : ''}${many(max(0, d), 'day')}${kind === 's2' ? ` ${max(0, floor((v - y * YEAR - d * DAY) / HOUR))} h` : ''}`; }
  if (whole >= 2 * DAY) { const d = floor(v / DAY); return `${many(d, 'day')} ${floor((v - d * DAY) / HOUR)} h${fine ? ` ${two(floor((v % HOUR) / 60))} min` : ''}`; }
  if (whole >= 2 * HOUR) { const h = floor(v / HOUR); return `${h} h ${two(floor((v - h * HOUR) / 60))} min`; }
  if (whole >= 120) { const m = floor(v / 60); return `${m} min ${two(floor(v - m * 60))} s`; }
  return whole >= 1 ? `${v.toFixed(2)} s` : whole >= 1e-3 ? `${(v * 1e3).toFixed(whole >= 0.1 ? 0 : 2)} ms` : `${(v * 1e6).toFixed(1)} µs`;
}
/** What becomes of green light (530 nanometres) whose waves arrive this many times longer. */
export function colourSeen(times: number): { name: string; long: string } {
  const m = 530e-9 * times, long = m < 1e-6 ? `${round(m * 1e9)} millionths of a mm` : m < 1e-3 ? `${plain(m * 1e3, 2)} mm` : m < 1 ? `${plain(m * 100, 2)} cm` : `${plain(m, 2)} m`;
  return { name: m < 565e-9 ? 'green' : m < 590e-9 ? 'yellow' : m < 625e-9 ? 'orange' : m < 750e-9 ? 'red' : m < 1e-4 ? 'infrared, too red to see' : m < 1e-3 ? 'far infrared, too red to see' : 'radio waves', long };
}
const slower = (r: number): string => (r >= 1.995 ? `${plain(r)} times slower` : `${plain((1 - 1 / r) * 100, r > 1.1 ? 2 : 2)}% slower`);
/** Whole years, as people count their age. Both are 25 when they part. */
export const ageOf = (s: number): number => 25 + floor(s / YEAR + 1e-9);
/** Is the trip long enough to speak of ages? */
export const ages = (t: Trip): boolean => t.kind === 'hole' && t.torn < 1 && t.total.home >= 1.5 * YEAR;
/** Older than this nobody is told to be. */
export const OLDEST = 100;
const alive = (t: Trip): boolean => ageOf(t.total.home) <= OLDEST;
const micro = (s: number): string => { const u = abs(s) * 1e6; return u < 1000 ? `${plain(u, u < 9.95 ? 2 : 3)} microseconds` : `${plain(u / 1000, 3)} milliseconds`; };
const metres = (t: Trip, r: number): number => r * t.unit * LIGHT;
const lengthOf = (m: number): string => (m < 1e12 && m >= 1000 ? `${plain(m / 1000)} km` : far(m / 1000 / AU_KM));

/** Both clocks, as they are written on the screen. Where hers all but stands still it gets finer units of its own. */
/** So close together that the words call them the same, and the readings then have to look it. */
const alike = (t: Trip, m: Moment): boolean => -m.ahead < 0.002 * m.home && -m.ahead < 1e-3 * t.total.home;
export function readings(t: Trip, m: Moment): [string, string] {
  if (t.kind === 'earth') { const h = floor(m.home + 1e-9); return [reading(h + m.ahead, 0, 'earth'), reading(h, 0, 'earth')]; } // full seconds on the ground, so that the difference is plain to see
  const slow = t.kind === 'hole' && t.rate > 1000 && m.home > 1.2 * m.her, whole = t.kind === 'hole' ? max(m.home, t.way.home / 20) : t.total.home;
  if (m.part === 'way' && t.kind === 'hole' && alike(t, m)) { const lead = reading(m.home, whole).split(' ').slice(0, 2).join(' '); return [lead, lead]; } // no finer than the eye needs, while they still agree
  const say: [string, string] = [reading(m.her, slow ? m.her : whole, t.kind, slow), reading(m.home, whole, t.kind)];
  if (say[0] !== say[1] || t.kind !== 'hole' || alike(t, m)) return say; const less = whole >= DAY ? min(whole, 1.9 * YEAR) : whole / 20; // the words say that one is ahead: then a finer reading has to show it
  return [reading(m.her, less, t.kind, true), reading(m.home, less, t.kind, true)];
}
export function aheadWords(t: Trip, m: Moment): string {
  const d = m.ahead; if (m.home <= 0) return 'Both clocks at zero';
  if (t.kind === 'earth') return abs(d) < 5e-8 ? 'Both clocks show the same' : d > 0 ? `The satellite is ${micro(d)} ahead` : `The satellite is ${micro(d)} behind`;
  if (t.kind === 's2') return d > -60 ? 'Both clocks show the same' : `The star is ${years(-d)} behind`;
  return alike(t, m) ? 'Both clocks show the same' : `Home is ${years(-d)} ahead`;
}

export function nowWords(t: Trip, m: Moment, at: number): string {
  const dead = t.torn >= 1, it = dead ? 'It' : 'She';
  if (t.kind === 'earth') { const up = t.gain > 0; return m.part === 'way' ? 'A clock goes up from the ground. Its twin stays at home.' : m.part === 'circle' ? (up ? 'High up, time runs a little faster than on the ground.' : 'So low and so fast, the clock runs slower than on the ground.') : m.part === 'back' ? 'It comes down again, with the difference it has gathered.' : `Side by side again. The clock that flew is ${micro(m.ahead)} ${m.ahead > 0 ? 'ahead' : 'behind'}, for ever.`; }
  if (t.kind === 's2') return at < 0.3 ? 'A real star falls toward the black hole in the middle of our galaxy.' : at < 0.45 ? 'It falls faster and faster, and its time runs slower and slower.' : at < 0.55 ? 'Closest to the hole. Its time now runs slowest.' : at < 0.97 ? 'It climbs out again. What its clock has lost stays lost.' : `Once round, and its clock has lost ${years(-m.ahead)} against ours.`;
  if (m.part === 'way') return at < 0.06 ? `${dead ? 'Her clock leaves home alone' : 'She leaves her twin brother at home'} and falls toward the hole.` : m.pace > 1.15 ? 'The closer to the hole, the slower time runs. Look at the two hands.' : 'Still far out. Both clocks run almost alike.';
  if (m.part === 'circle') return t.rate >= 1.995 ? `${it} circles close to the hole. One hour here is ${years(t.rate * HOUR)} at home.` : `${it} circles the hole. Time runs ${slower(t.rate)} here than at home.`;
  if (m.part === 'back') return m.pace > 1.15 ? `${it} climbs away, and the two hands come closer in speed.` : 'Both clocks run alike again. But what hers has missed stays missing.';
  if (ages(t) && !alive(t)) return `She is back, ${ageOf(m.her)} years old. At home ${years(t.total.home)} have gone by.`;
  return ages(t) ? `Together again. She is ${ageOf(m.her)}, her twin brother is ${ageOf(m.home)}.` : `Together again. ${dead ? 'It' : 'She'} was away for ${years(t.total.her)}, or ${years(t.total.home)}. Both are true.`;
}

export function basisOf(t: Trip): { sure: 'measured' | 'predicted'; basis: string } {
  if (t.kind === 'earth') return abs(t.near - 3.919) < 0.05 ? { sure: 'measured', basis: 'Measured every day by the clocks of GPS satellites' } : { sure: 'predicted', basis: 'The rule that GPS satellites prove every day' };
  if (t.kind === 's2') return { sure: 'measured', basis: 'Its slower time was measured in 2018. The rest follows' };
  return { sure: 'predicted', basis: 'Worked out with Einstein’s theory. Nobody has flown there' };
}

/** The lightest hole that would not tear a person apart on this circle, Suns. */
const safest = (t: Trip): number => t.mass * sqrt(t.torn);
export interface Told { at: number; when: string; text: string }
export function eventsOf(t: Trip): Told[] {
  const out: Told[] = [], k = t.marks, add = (at: number, text: string): void => { const h = momentAt(t, at).home; out.push({ at, when: h > 0 ? years(h) : 'start', text }); };
  if (t.kind === 'earth') {
    const high = t.gain > 0; add(0, 'Both clocks are set to zero.'); add(k.circle, `On its circle, ${lengthOf(t.low - EARTH_R)} up. ${high ? 'There Earth pulls less, and time runs faster.' : 'It moves so fast that its time runs slower.'}`);
    add(k.circle + 0.17, `Each day it ${high ? 'gains' : 'loses'} ${micro(t.gain * DAY)}.`); if (abs(t.near - 3.919) < 0.05) add(k.circle + 0.34, 'So the clocks of GPS satellites are built to tick slower by just that much.'); add(k.end, 'Both tick alike again. The difference stays.'); return out;
  }
  if (t.kind === 's2') {
    add(0, 'The star S2 is as far from the hole as it ever gets, 1,950 times as far as Earth from the Sun.'); const v = sqrt(GM_SUN * S2.suns * (2 / t.low - 1 / S2.a)) / 1000; add(0.5, `Closest to the hole, 17 light hours away, at ${plain(v, 3)} km/s. Telescopes watched it in 2018.`);
    add(0.53, 'Its light reaches us redder, as if it flew away 200 km/s faster than it does. Slow time and speed do that.'); add(0.97, 'In 16 years it comes back, and loses the same again.'); return out;
  }
  const c = t.circle, leg = t.leg!, dead = t.torn >= 1, its = dead ? 'its' : 'her', light = climb(t.low, t.d) * t.unit; add(0, 'Both clocks are set to zero.');
  if (dead) { let i = 0; const at = (j: number): number => momentAt(t, (j / 400) * k.circle).r; while (i < 400 && at(i) > t.tornAt) i++; add(min(k.circle - 0.004, max(0.02, (i / 400) * k.circle)), `Here the hole would tear a person apart. So she stays at home too, and only her clock flies.`); }
  add(k.circle, `An engine push of ${plain((leg.brake * LIGHT) / 1000, 2)} km/s, ${plain(leg.brake * 100, 2)}% of the speed of light, puts ${dead ? 'it' : 'her'} on ${t.near < 1.005 ? 'the closest circle that holds' : 'this circle'}.`);
  if (t.rate > 1000) add(k.circle + 0.045, `On the last stretch she whirled round the hole ${plain(leg.turn[leg.turn.length - 1] / (2 * PI), 2)} times. That alone took ${years(t.way.home)} at home.`);
  if (t.stay.her > 1.3 * t.asked) add(k.circle + 0.045, `Home must be in the right place when ${dead ? 'it' : 'she'} arrives, so ${dead ? 'it' : 'she'} has to wait here for ${years(t.stay.her)}.`);
  const seen = colourSeen(t.rate); add(k.circle + 0.09, `Each time ${its} hand passes a mark, a flash of light leaves. At home they arrive ${t.rate >= 1.995 ? `${plain(t.rate)} times farther apart` : `${plain((t.rate - 1) * 100, 2)}% farther apart`}, and ${seen.name === 'radio waves' ? 'as radio waves' : seen.name.startsWith('infra') || seen.name.startsWith('far') ? 'too red for any eye' : 'redder'}.`);
  if (t.rate > 1000) add(k.circle + 0.2, `Even light needs ${years(light)} to climb from here to home.`); else if (!dead) add(k.circle + 0.2, `The pull on her body is tiny, because this hole is so heavy. A hole lighter than ${plain(safest(t), 2)} Suns would tear her apart here.`);
  if (t.rate > 1000) add(k.circle + 0.32, 'Even the faint glow left over from the Big Bang falls in so strongly here that it would bake her at 890 °C.'); else add(k.circle + 0.32, `One time round takes ${years(t.lap)}, at ${plain(c.speed * 100, 2)}% of the speed of light.`);
  add(k.circle + 0.42, `Both agree about it: when ${dead ? 'a camera beside her clock' : 'she'} looks home, the clock there runs ${t.rate >= 1.995 ? `${plain(t.rate)} times faster` : `${plain((t.rate - 1) * 100, 2)}% faster`} than ${dead ? 'the one beside it' : 'hers'}.`);
  add(k.back, t.rate > 1000 ? `Her time on the circle cost ${years(t.stay.home)} at home. The way in and out costs ${years(2 * t.way.home)}.` : `The same push again. Then ${dead ? 'it' : 'she'} coasts all the way home.`);
  add(k.end, ages(t) && !alive(t) ? 'Her twin brother died long ago, and so did everybody she knew.' : ages(t) ? `They were both 25 when they parted. Now he is ${years(t.total.home - t.total.her)} older than his twin.` : `At home ${years(t.total.home - t.total.her)} more have gone by.`);
  return out;
}

const partsOf = (x: number): string => (x >= 1 ? `${plain(x)} times her weight` : x > 0.0995 ? `${plain(x * 100, 2)}% of her weight` : x > 1e-6 ? `1/${plain(1 / x, 2)} of her weight` : 'less than a millionth of her weight');
export function factsAt(t: Trip, m: Moment): Fact[] {
  const f: Fact[] = [];
  if (t.kind === 'earth') {
    const mm = GM_EARTH / LIGHT ** 2, high = (GROUND - mm / t.low) * DAY, fast = -(mm / (2 * t.low)) * DAY, all = t.gain * DAY;
    f.push({ label: 'No black hole here', value: 'Earth slows time too', note: 'Only far less. Turn the mass or the spin above, and the trip goes to a black hole instead.' });
    f.push({ label: 'Since lift-off', value: `${years(m.home)}`, note: abs(m.ahead) < 5e-8 ? 'Both clocks show the same.' : `The clock that flies is ${micro(m.ahead)} ${m.ahead > 0 ? 'ahead' : 'behind'}.` });
    f.push({ label: 'On its circle', value: `${all > 0 ? 'gains' : 'loses'} ${micro(all)} a day`, note: 'A microsecond is a millionth of a second.' });
    f.push({ label: 'Being high up', value: `gains ${micro(high)} a day`, note: 'Farther from Earth, time runs faster.' });
    f.push({ label: 'Being fast', value: `loses ${micro(fast)} a day`, note: `It moves at ${plain((t.circle.speed * LIGHT) / 1000)} km/s, and a moving clock runs slower.` });
    f.push({ label: 'Height', value: lengthOf(t.low - EARTH_R), note: `At ${lengthOf((1.5 * mm) / GROUND - EARTH_R)} both effects are equally strong, and the clocks agree.` });
    f.push({ label: 'Why it matters', value: `light flies ${lengthOf(abs(all) * LIGHT)} in that time`, note: 'A phone finds its place from how long signals travel. One day without this correction would spoil it.' });
    return f;
  }
  if (t.kind === 's2') {
    const g = m.pace - 1, v = sqrt(GM_SUN * S2.suns * (2 / m.r - 1 / S2.a)) / 1000;
    f.push({ label: 'A real star', value: 'as heavy as 14 Suns', note: 'Nobody can change its path. Turn any dial above, and you fly to a black hole yourself.' });
    f.push({ label: 'Its clock loses', value: `${plain(g * DAY, 2)} seconds a day`, note: 'Right now, against a clock on Earth.' });
    f.push({ label: 'Its light', value: `${plain(g * 100, 2)}% redder`, note: `As if it flew away from us ${plain((g * LIGHT) / 1000, 2)} km/s faster than it does. No eye would see it, but telescopes did.` });
    f.push({ label: 'Distance to the hole', value: far(m.r / 1000 / AU_KM), note: `${plain(m.r / (2 * t.unit * LIGHT), 2)} times the hole’s own radius.` });
    f.push({ label: 'Speed', value: `${plain(v, 3)} km/s` });
    f.push({ label: 'Each time round', value: `loses ${years(t.her[0] - t.ahead[N])}`, note: `One round takes ${years(t.lap)}.` });
    return f;
  }
  const c = t.circle, leg = t.leg!, dead = t.torn >= 1, seen = colourSeen(t.rate), her = dead ? 'its' : 'her';
  f.push({ label: 'Since they parted', value: `${years(m.her)} for ${dead ? 'her clock' : 'her'}`, note: `${years(m.home)} at home.` });
  f.push({ label: 'Her clock now', value: m.pace < 1.0005 ? 'as fast as at home' : `${slower(m.pace)}`, note: `On ${her} circle: ${slower(t.rate)}. One hour there is ${years(t.rate * HOUR)} at home.` });
  f.push({ label: 'Her flashes', value: `one every ${years(t.mark)}`, note: `While ${dead ? 'it' : 'she'} circles. At home they arrive ${years(t.mark * t.rate)} apart. A green flash ${seen.name === 'radio waves' ? `arrives as radio waves ${seen.long} long` : seen.name === 'green' ? 'still looks green' : `turns ${seen.name}`}.` });
  const pull = (stretchAt(t.low, c.x) / t.unit ** 2) * THINGS.person.length / G0, safe = safest(t);
  f.push({ label: 'Pull from head to feet', value: partsOf(pull), note: dead ? `Nobody survives that. On this circle a hole needs ${plain(safe, 2)} Suns to be harmless enough.` : `She would not feel it. It would kill her at a hole lighter than ${plain(safe, 2)} Suns.` });
  f.push({ label: 'One time round', value: years(t.lap), note: `At ${plain(c.speed * 100, 2)}% of the speed of light.${t.drawnLap * 3 < t.lap || t.lap < t.stay.home / 40 ? ' It is drawn far slower.' : ''}` });
  f.push({ label: 'Distance from the middle', value: lengthOf(metres(t, 1 + t.low)), note: t.low - edgeOf(t.d) < 0.01 ? `Only ${lengthOf(metres(t, t.low - edgeOf(t.d)))} outside the edge, the point of no return.` : `The edge, the point of no return, is at ${lengthOf(metres(t, 1 + edgeOf(t.d)))}.` });
  f.push({ label: 'Four pushes', value: `${plain((2 * (leg.brake + leg.leave) * LIGHT) / 1000, 2)} km/s in all`, note: `The fastest thing we have built does 192 km/s. Here a push takes no time. An engine only as strong as Earth’s pull would need ${years((atanh(leg.brake) * LIGHT) / G0)} for the one at the hole.` });
  f.push({ label: 'Fuel for that', value: `${plain(exp(2 * atanh(leg.brake) + 2 * atanh(leg.leave)) - 1, 2)} kg for each kg that comes back`, note: 'And that is with a perfect engine, which turns all its fuel into light. Nobody knows how to build one.' });
  if (t.d < 1e-6) f.push({ label: 'Can such a hole exist?', value: 'very unlikely', note: 'Falling gas should stop a hole at 99.8% of the fastest spin. The film needs one that lacks only 0.0000000000013%. Kip Thorne worked that out for the film.' });
  else if (t.d === SPINS.most) f.push({ label: 'Why 99.8%?', value: 'gas cannot spin it faster', note: 'Gas that falls in spins a hole up. But the light of that gas falls in too, and holds it back at this point.' });
  if (t.mass === SGR || t.mass === M87) f.push({ label: `The real ${t.mass === SGR ? 'Sagittarius A*' : 'M87*'}`, value: 'nobody is sure how fast it spins', note: 'It is as heavy as this hole. The spin here is a choice.' });
  return f;
}
