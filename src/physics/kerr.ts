// Light round a black hole that spins (Kerr), worked out without a single awkward point.
//
// Units here: the hole's mass, GM/c^2 = 1. Without spin the horizon is at r = 2. `a` is the spin, 0 to 0.998.
// A path of light keeps three numbers: its energy (set to 1 far away), L (its turning round the axis) and Q (Carter's constant).
// Followed backwards from the eye in "Mino time" s, distance and direction come apart. With u = 1/r and n the unit vector from
// the hole towards the light:
//   u'' = c2 u + 3/2 c3 u^2 + 2 c4 u^3,   c2 = a^2 - K,  c3 = 2 (K - 2 a L + a^2),  c4 = -a^2 (K - L^2),   K = Q + L^2
//   n'' = -K n + a^2 z (e_z - 2 z n)
// and space itself, dragged round by the hole, turns n about the axis at the rate -a (2u - a L u^2) / (1 - 2u + a^2 u^2).
// Written like this nothing blows up over the poles, at the turning point, or infinitely far away (u simply passes through zero).
// The graphics chip runs the same steps (src/scene/kerr.ts); this copy in double precision is what the tests hold against
// published numbers.

export const MAX_SPIN = 0.998; // the most that falling gas can give a hole (Thorne 1974)

/** The outer horizon. */
export const horizon = (a: number): number => 1 + Math.sqrt(1 - a * a);

/** The last circle on which gas can go round, the same way as the hole turns (Bardeen, Press and Teukolsky 1972). */
export function lastOrbit(a: number): number {
  const z1 = 1 + Math.cbrt(1 - a * a) * (Math.cbrt(1 + a) + Math.cbrt(1 - a)), z2 = Math.sqrt(3 * a * a + z1 * z1);
  return 3 + z2 - Math.sqrt((3 - z1) * (3 + z1 + 2 * z2));
}

/** Where light itself can circle in the plane of the equator: with the spin, and against it. */
export const lightOrbit = (a: number, withSpin = true): number => 2 * (1 + Math.cos((2 / 3) * Math.acos(withSpin ? -a : a)));

/** What an eye hanging at the distance r and the angle th from the axis needs to turn a direction of view into L and Q. */
export interface Eye { a: number; r: number; th: number; N: number; drag: number; round: number; S: number; D: number }
export function eyeAt(a: number, r: number, th: number): Eye {
  const c = Math.cos(th), s = Math.sin(th), S = r * r + a * a * c * c, D = r * r - 2 * r + a * a, A = (r * r + a * a) ** 2 - a * a * D * s * s;
  return { a, r, th, N: Math.sqrt((S * D) / A), drag: (2 * a * r) / A, round: Math.sqrt(A / S), S, D };
}

/** A path of light: what it keeps, and how it starts at the eye. The state is u, u', n (3), n' (3), and the angle of the dragging. */
export interface Ray { L: number; K: number; seen: number; y: Float64Array }

/** Look towards (x right, y up, z at the hole); "up" is the way the hole's axis points. `seen`: the light's energy at the eye. */
export function shoot(e: Eye, x: number, y: number, z: number): Ray {
  const sin = Math.sin(e.th), cos = Math.cos(e.th), E = 1 / (e.N - e.drag * e.round * sin * x), L = -x * e.round * sin * E;
  const turn = -y * Math.sqrt(e.S) * E, side = x * e.round * E, K = turn * turn + side * side - (e.a * cos) ** 2;
  return { L, K, seen: E, y: Float64Array.of(1 / e.r, (z * Math.sqrt(e.S * e.D) * E) / (e.r * e.r), sin, 0, cos, turn * cos, side, -turn * sin, 0) };
}

/** How fast everything changes. */
function slope(a: number, L: number, K: number, y: Float64Array, d: Float64Array): void {
  const u = y[0], z = y[4], a2 = a * a, c2 = a2 - K, c3 = 2 * (K - 2 * a * L + a2), c4 = -a2 * (K - L * L), g = -K - 2 * a2 * z * z;
  d[0] = y[1]; d[1] = u * (c2 + u * (1.5 * c3 + 2 * c4 * u));
  d[2] = y[5]; d[3] = y[6]; d[4] = y[7]; d[5] = g * y[2]; d[6] = g * y[3]; d[7] = g * z + a2 * z;
  d[8] = (-a * u * (2 - a * L * u)) / Math.max(1 - 2 * u + a2 * u * u, 1e-4);
}
const k1 = new Float64Array(9), k2 = new Float64Array(9), k3 = new Float64Array(9), k4 = new Float64Array(9), t9 = new Float64Array(9);
function advance(a: number, L: number, K: number, y: Float64Array, h: number, out: Float64Array): void {
  slope(a, L, K, y, k1); for (let i = 0; i < 9; i++) t9[i] = y[i] + (h / 2) * k1[i];
  slope(a, L, K, t9, k2); for (let i = 0; i < 9; i++) t9[i] = y[i] + (h / 2) * k2[i];
  slope(a, L, K, t9, k3); for (let i = 0; i < 9; i++) t9[i] = y[i] + h * k3[i];
  slope(a, L, K, t9, k4); for (let i = 0; i < 9; i++) out[i] = y[i] + (h / 6) * (k1[i] + 2 * k2[i] + 2 * k3[i] + k4[i]);
}
const turned = (x: number, y: number, by: number): [number, number] => [x * Math.cos(by) - y * Math.sin(by), x * Math.sin(by) + y * Math.cos(by)];

export interface Crossing { r: number; phi: number; inward: boolean }
export interface Fate { falls: boolean; /** Where it comes from, if it comes from outside: a unit vector, the eye stands at (sin th, 0, cos th). */ from: [number, number, number]; /** Where it passes the plane of the equator, nearest to the eye first. */ hits: Crossing[]; steps: number }

/** Follow the light back from the eye to where it comes from. `fine`: radians in one step. */
export function follow(a: number, ray: Ray, fine = 0.12, most = 4000): Fate {
  const { L, K } = ray; let y = Float64Array.from(ray.y), o = new Float64Array(9); const hits: Crossing[] = [], stop = (1 / horizon(a)) * 0.9999, k = Math.sqrt(Math.max(K, 0)); let steps = 0;
  const h = 1 / (k / fine + 0.65 / fine);
  /** Where a value passes zero inside a step, from its two ends and slopes. */
  const zero = (p: number, dp: number, q: number, dq: number): number => { let x = p / (p - q); for (let i = 0; i < 12; i++) { const m = 1 - x, f = m * m * ((1 + 2 * x) * p + x * h * dp) + x * x * ((3 - 2 * x) * q - m * h * dq), g = 6 * x * m * (q - p) + m * (1 - 3 * x) * h * dp - x * (2 - 3 * x) * h * dq; x = Math.min(1, Math.max(0, x - f / (g || 1e-30))); } return x; };
  for (; steps < most; steps++) {
    advance(a, L, K, y, h, o);
    const cross = y[4] * o[4] < 0 || (o[4] === 0 && y[4] !== 0) ? zero(y[4], y[7], o[4], o[7]) : 2, out = o[0] <= 0 ? zero(y[0], y[1], o[0], o[1]) : 2;
    if (cross <= Math.min(1, out)) { const m = new Float64Array(9); advance(a, L, K, y, h * cross, m); if (m[0] < stop) { const [px, py] = turned(m[2], m[3], m[8]); hits.push({ r: 1 / m[0], phi: Math.atan2(py, px), inward: m[1] > 0 }); } }
    if (out <= 1) { const m = new Float64Array(9); advance(a, L, K, y, h * out, m); const [px, py] = turned(m[2], m[3], m[8]), len = Math.hypot(px, py, m[4]); return { falls: false, from: [px / len, py / len, m[4] / len], hits, steps }; }
    if (o[0] >= stop) return { falls: true, from: [0, 0, 0], hits, steps };
    const w = y; y = o; o = w;
  }
  return { falls: true, from: [0, 0, 0], hits, steps };
}

/** Does light that is followed back from the eye end at the hole? Decided from what it keeps alone: is there a turning point on its way? */
export function falls(e: Eye, ray: Ray): boolean {
  const a2 = e.a * e.a, c2 = a2 - ray.K, c3 = 2 * (ray.K - 2 * e.a * ray.L + a2), c4 = -a2 * (ray.K - ray.L * ray.L), U = (u: number): number => 1 + u * u * (c2 + u * (c3 + u * c4)), u0 = 1 / e.r;
  // The lowest point of U(u) = u'^2 at u > 0: 2 c2 + 3 c3 u + 4 c4 u^2 = 0
  const A = 4 * c4, B = 3 * c3, C = 2 * c2, disc = Math.max(0, B * B - 4 * A * C), low = c2 >= 0 ? 0 : (-2 * C) / (B + Math.sqrt(disc));
  const barrier = low > 0 && low < 1 / horizon(e.a) && U(low) <= 0;
  if (ray.y[1] > 0) return !(barrier && low > u0); // on its way in: only a barrier in front of it turns it round
  return barrier && low < u0; // on its way out: a barrier outside throws it back in
}

/** The edge of the shadow for this eye. A direction is given by its stereographic picture h = (x, y) / (1 + z), in which the hole's middle is
 *  the origin. The shadow is measured from `mid` on the x axis: `far[i]` is how far its edge lies at the angle pi i / (n - 1) from the right. */
export interface Edge { mid: number; far: Float64Array }
export function edge(e: Eye, n: number): Edge {
  const inside = (hx: number, hy: number): boolean => { const q = hx * hx + hy * hy; return falls(e, shoot(e, (2 * hx) / (1 + q), (2 * hy) / (1 + q), (1 - q) / (1 + q))); };
  const reach = (mid: number, c: number, s: number, guess: number): number => {
    let lo = 0, hi = guess; if (inside(mid + c * hi, s * hi)) { lo = hi; for (let i = 0; i < 60; i++) { hi *= 1.3; if (!inside(mid + c * hi, s * hi)) break; lo = hi; } } else { const near = guess * 0.8; if (inside(mid + c * near, s * near)) lo = near; }
    for (let i = 0; i < 44 && hi - lo > hi * 1e-12; i++) { const m = (lo + hi) / 2; if (inside(mid + c * m, s * m)) lo = m; else hi = m; } return (lo + hi) / 2;
  };
  const size = Math.tan(Math.min(1.5, Math.asin(Math.min(1, (5.196 / e.r) * Math.sqrt(Math.max(0.01, 1 - 2 / e.r)))) / 2 + (e.r < 3 ? 0.8 : 0))), right = reach(0, 1, 0, size), left = reach(0, -1, 0, size), mid = (right - left) / 2;
  const far = new Float64Array(n); let g = (right + left) / 2; for (let i = 0; i < n; i++) { const q = (Math.PI * i) / (n - 1); far[i] = g = reach(mid, Math.cos(q), i === n - 1 ? 0 : Math.sin(q), g); } return { mid, far };
}

/** How the gas on a circle at r changes the light it sends out along L, as an eye far away gets it: Doppler shift and gravity together. */
export const shift = (a: number, r: number, L: number): number => Math.sqrt(Math.max(0, 1 - 3 / r + (2 * a) / r ** 1.5)) / ((1 + a / r ** 1.5) * (1 - L / (r ** 1.5 + a)));

// ------------------------------------------------------------------------------------------------ the gas
const orbitE = (a: number, r: number): number => (1 - 2 / r + a / r ** 1.5) / Math.sqrt(1 - 3 / r + (2 * a) / r ** 1.5);
const orbitL = (a: number, r: number): number => (Math.sqrt(r) * (1 - (2 * a) / r ** 1.5 + (a * a) / (r * r))) / Math.sqrt(1 - 3 / r + (2 * a) / r ** 1.5);
/** The share of its mass that gas gives off as light on its way down to the last orbit. */
export const yieldOf = (a: number): number => 1 - orbitE(a, lastOrbit(a));
/** Speed of gas on a circle, as seen by somebody who hangs there: a share of the speed of light. */
export function gasSpeed(a: number, r: number): number { const e = eyeAt(a, r, Math.PI / 2); return (e.round * (1 / (r ** 1.5 + a) - e.drag)) / e.N; }

/** Light that leaves each side of a thin disc at the distances rs, in units of (food per second) c^2 / (GM/c^2)^2: Page and Thorne 1974, equation 12. */
export function flux(a: number, rs: number[]): number[] {
  const r0 = lastOrbit(a), W = (r: number): number => 1 / (r ** 1.5 + a), rest = (r: number): number => orbitE(a, r) - W(r) * orbitL(a, r); let r = r0, sum = 0; const out: number[] = [];
  for (const to of rs) { if (to > r) { const n = Math.max(8, Math.ceil(Math.log(to / r) * 400)), q = (to / r) ** (1 / n); for (let i = 0; i < n; i++) { const b = r * q; sum += rest(Math.sqrt(r * b)) * (orbitL(a, b) - orbitL(a, r)); r = b; } } out.push(to <= r0 ? 0 : ((1.5 * Math.sqrt(to) * W(to) ** 2) / rest(to) ** 2 / (4 * Math.PI * to)) * sum); } return out;
}
/** Kelvin, for a flux of 1 in those units: a hole of `suns` that gives off the share `food` of the most light it can (Eddington's limit, 1.257e31 W for each Sun). */
export const heatScale = (a: number, suns: number, food: number): number => ((food * 1.257e31 * suns) / yieldOf(a) / (1476.625 * suns) ** 2 / 5.670374e-8) ** 0.25;
