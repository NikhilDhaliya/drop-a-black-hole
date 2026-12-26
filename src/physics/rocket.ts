// A Saturn V from the ground to the Moon and home, worked out step by step. SI units, seconds since lift-off. Sources, checks, what is left out: docs/credits-rocket.md.
// Everything lies in one plane, the plane of the orbit: Earth's middle at the origin, the launch pad at (0, GROUND) at time 0, the rocket flies towards +x (seen from the south), and so does the Moon.
import { plain, span } from './facts.ts';

const { sqrt, sin, cos, atan2, abs, min, max, PI, exp, log, hypot, floor } = Math;
const clamp = (x: number, a = 0, b = 1): number => min(b, max(a, x));
const DEG = PI / 180;

export const GROUND = 6.3733e6; // Earth's radius at Cape Kennedy, m
export const MU = 3.986004418e14, MU_MOON = 4.9028e12, MOON_R = 1.7374e6;
export const TURN = 7.292115e-5 * cos(32.5 * DEG); // how fast ground and air move along in the plane of an orbit tilted by 32.5 degrees, rad/s
export const ORBIT = 6.5634e6; // radius of the parking orbit: 185.2 km above the equator, 190 km above this ground
export const G0 = 9.80665;

// ---- the air: US Standard Atmosphere 1976
const LAYERS = [[0, 288.15, -6.5e-3, 101325], [11e3, 216.65, 0, 22632.06], [20e3, 216.65, 1e-3, 5474.889], [32e3, 228.65, 2.8e-3, 868.0187], [47e3, 270.65, 0, 110.9063], [51e3, 270.65, -2.8e-3, 66.93887], [71e3, 214.65, -2e-3, 3.95642]];
const HIGH = [[86, 6.958e-6], [90, 3.416e-6], [95, 1.393e-6], [100, 5.604e-7], [110, 9.708e-8], [120, 2.222e-8], [130, 8.152e-9], [140, 3.831e-9], [150, 2.076e-9], [160, 1.233e-9], [180, 5.194e-10], [200, 2.541e-10], [250, 6.073e-11], [300, 1.916e-11], [400, 2.803e-12], [900, 5.759e-15], [1000, 3.561e-15]].map(([h, d]) => [h * 1000, log(d)]);
export interface Air { d: number /* kg/m³ */; p: number /* Pa */; c: number /* speed of sound, m/s */ }
export function air(h: number): Air {
  if (h >= 86e3) { if (h >= 1e6) return { d: 0, p: 0, c: 274 }; let i = 0; while (HIGH[i + 1][0] < h) i++; const [a, b] = [HIGH[i], HIGH[i + 1]], d = exp(a[1] + ((b[1] - a[1]) * (h - a[0])) / (b[0] - a[0])); return { d, p: d * 287 * 187, c: 274 }; }
  const H = (6356766 * max(0, h)) / (6356766 + max(0, h)); let i = LAYERS.length - 1; while (LAYERS[i][0] > H) i--;
  const [b, T0, L, p0] = LAYERS[i], T = T0 + L * (H - b), p = L ? p0 * (T0 / T) ** (0.0341632 / L) : p0 * exp((-0.0341632 * (H - b)) / T0);
  return { d: p / (287.0529 * T), p, c: sqrt(1.4 * 287.0529 * T) };
}
/** How much the air holds a Saturn V back, by speed in Mach (AS-503 report, figure 20-2). */
const CA: [number, number][] = [[0, 0.14], [0.5, 0.15], [0.8, 0.22], [0.9, 0.3], [1, 0.42], [1.1, 0.53], [1.2, 0.56], [1.35, 0.56], [1.6, 0.5], [2, 0.43], [2.5, 0.385], [3, 0.36], [3.5, 0.345], [4, 0.3], [4.5, 0.255], [5, 0.23], [6, 0.19], [7, 0.165], [8, 0.145]];
export function axial(mach: number): number { let i = 0; while (i < CA.length - 2 && CA[i + 1][0] < mach) i++; const [a, b] = [CA[i], CA[i + 1]]; return a[1] + (b[1] - a[1]) * clamp((mach - a[0]) / (b[0] - a[0])); }
const FACE = (PI / 4) * 10.06 ** 2; // m², what the coefficient refers to

// ---- the two real rockets, from their flight evaluation reports (masses kg, thrust N, flow kg/s, times s)
export interface Rocket {
  id: string; name: string; load: number /* what flies on to the Moon, with its adapter */; start: number /* mass when the arms let go */;
  one: { thrust: number /* at sea level pressure */; flow: number; centre: number /* the middle engine stops */; end: number; left: number /* mass of the empty stage when dropped */; tail: number; sep: number };
  two: { on: number; parts: { until: number; thrust: number; flow: number }[]; drop: number /* stage and rings when dropped */; ring: number; ringAt: number; tower: number; towerAt: number; sep: number };
  three: { on: number; thrust: number; flow: number; again: { thrust: number; flow: number }; fuel: number /* all it carries that can be burned */; vent: number };
  push: number; burnAt: number; /** how far above its way the third stage points in the burn to the Moon, and how far from Earth's middle the burn ends */ tilt: number; cut: number; /** the aim, in degrees, that brings it home */ aim: number; /** the Moon at launch: radius of its path, how it is drawn out, where it stands on it */ moon: { a: number; e: number; nu: number };
}
/** The first stage pushes a little less at the start than on average, and a little more later: it grows by this much around 75 s. */
const GROWS = 0.045;
/** Its push at lift-off, N. */
export const liftOff = (R: Rocket): number => R.one.thrust * (1 - GROWS);
const SEA = 101325 * 9.93; // what one F-1 engine gains without air around it: sea level pressure times the mouth of its nozzle, N
export const ROCKETS: Rocket[] = [
  { id: 'apollo8', name: 'Apollo 8', load: 39_637, start: 2_781_694, one: { thrust: 34_715_000, flow: 13_213, centre: 125.93, end: 153.82, left: 174_440, tail: 3_470, sep: 154.47 },
    two: { on: 157.7, parts: [{ until: 445.6, thrust: 5_086_900, flow: 1224.3 }, { until: 524.04, thrust: 3_877_100, flow: 915 }], drop: 50_840, ring: 4_375, ringAt: 184.5, tower: 4_031, towerAt: 188.6, sep: 524.9 },
    three: { on: 530.5, thrust: 903_200, flow: 214.8, again: { thrust: 897_500, flow: 212.9 }, fuel: 104_600, vent: 1_068 }, push: 3040, burnAt: 10_237.8, tilt: 2.7 * DEG, cut: 6.70431e6, aim: 51.6, moon: { a: 3.85216e8, e: 0.0756, nu: 32 * DEG } },
  { id: 'apollo11', name: 'Apollo 11', load: 45_693, start: 2_899_008, one: { thrust: 34_845_000, flow: 13_223, centre: 135.2, end: 161.63, left: 165_078, tail: 3_667, sep: 162.3 },
    two: { on: 165.6, parts: [{ until: 460.62, thrust: 5_141_500, flow: 1239 }, { until: 497, thrust: 4_093_100, flow: 986 }, { until: 548.22, thrust: 2_930_000, flow: 684 }], drop: 47_124, ring: 3_982, ringAt: 192.3, tower: 4_042, towerAt: 197.9, sep: 549 },
    three: { on: 554.5, thrust: 902_000, flow: 212.5, again: { thrust: 858_500, flow: 204.4 }, fuel: 105_200, vent: 1_080 }, push: 3040, burnAt: 9_856.2, tilt: 0.2 * DEG, cut: 6.7109e6, aim: 44.6, moon: { a: 3.844e8, e: 0.0549, nu: 200 * DEG } },
];

// ---- one step after another
export interface State { t: number; x: number; y: number; u: number; v: number; m: number }
/** A path that can be asked for any moment. Between two kept steps it is a cubic that has the right places and speeds at both. */
export class Path {
  n = 0; private a = new Float64Array(6 * 512);
  add(t: number, x: number, y: number, u: number, v: number, m: number): void { if (6 * (this.n + 1) > this.a.length) { const b = new Float64Array(this.a.length * 2); b.set(this.a); this.a = b; } this.a.set([t, x, y, u, v, m], 6 * this.n++); }
  get from(): number { return this.a[0]; } get to(): number { return this.a[6 * (this.n - 1)]; }
  time(i: number): number { return this.a[6 * i]; }
  at(t: number, out: State = { t: 0, x: 0, y: 0, u: 0, v: 0, m: 0 }): State {
    const a = this.a; let lo = 0, hi = this.n - 1; t = clamp(t, a[0], a[6 * hi]); while (hi - lo > 1) { const c = (lo + hi) >> 1; if (a[6 * c] <= t) lo = c; else hi = c; }
    const p = 6 * lo, q = 6 * hi, h = a[q] - a[p]; out.t = t; if (!(h > 0)) { out.x = a[q + 1]; out.y = a[q + 2]; out.u = a[q + 3]; out.v = a[q + 4]; out.m = a[q + 5]; return out; }
    const s = (t - a[p]) / h, s2 = s * s, s3 = s2 * s, k0 = 2 * s3 - 3 * s2 + 1, k1 = (s3 - 2 * s2 + s) * h, k2 = 3 * s2 - 2 * s3, k3 = (s3 - s2) * h, e0 = (6 * s2 - 6 * s) / h, e1 = 3 * s2 - 4 * s + 1, e3 = 3 * s2 - 2 * s;
    out.x = k0 * a[p + 1] + k1 * a[p + 3] + k2 * a[q + 1] + k3 * a[q + 3]; out.y = k0 * a[p + 2] + k1 * a[p + 4] + k2 * a[q + 2] + k3 * a[q + 4]; out.u = e0 * a[p + 1] + e1 * a[p + 3] - e0 * a[q + 1] + e3 * a[q + 3]; out.v = e0 * a[p + 2] + e1 * a[p + 4] - e0 * a[q + 2] + e3 * a[q + 4]; out.m = a[p + 5] + (a[q + 5] - a[p + 5]) * s; return out;
  }
}
type Pull = (t: number, x: number, y: number, u: number, v: number) => [number, number];
const A = [[], [1 / 5], [3 / 40, 9 / 40], [44 / 45, -56 / 15, 32 / 9], [19372 / 6561, -25360 / 2187, 64448 / 6561, -212 / 729], [9017 / 3168, -355 / 33, 46732 / 5247, 49 / 176, -5103 / 18656], [35 / 384, 0, 500 / 1113, 125 / 192, -2187 / 6784, 11 / 84]];
const C = [0, 0.2, 0.3, 0.8, 8 / 9, 1, 1], ERR = [71 / 57600, 0, -71 / 16695, 71 / 1920, -17253 / 339200, 22 / 525, -1 / 40];
const K = Array.from({ length: 7 }, () => new Float64Array(4)), Z = new Float64Array(4);
/** Free flight: Dormand and Prince's step, which watches its own error. `stop` ends it; the last step is cut so that it ends there to a fiftieth of a second. */
export function coast(p: Path | null, s: State, pull: Pull, end: number, stop: (s: State) => boolean, tol = 1e-9, first = 10): State {
  const q: State = { ...s }, y = new Float64Array([s.x, s.y, s.u, s.v]); let t = s.t, h = first; { const g = pull(t, y[0], y[1], y[2], y[3]); K[0].set([y[2], y[3], g[0], g[1]]); }
  for (let tries = 0; t < end - 1e-6 && tries < 40_000; tries++) {
    h = min(h, end - t);
    for (let i = 1; i < 7; i++) { for (let j = 0; j < 4; j++) { let d = 0; for (let k = 0; k < i; k++) d += A[i][k] * K[k][j]; Z[j] = y[j] + h * d; } const g = pull(t + C[i] * h, Z[0], Z[1], Z[2], Z[3]); K[i][0] = Z[2]; K[i][1] = Z[3]; K[i][2] = g[0]; K[i][3] = g[1]; }
    let e0 = 0, e1 = 0, e2 = 0, e3 = 0; for (let i = 0; i < 7; i++) { e0 += ERR[i] * K[i][0]; e1 += ERR[i] * K[i][1]; e2 += ERR[i] * K[i][2]; e3 += ERR[i] * K[i][3]; }
    const err = (h * max(hypot(e0, e1) / hypot(Z[0], Z[1]), hypot(e2, e3) / (hypot(Z[2], Z[3]) + 100))) / tol; if (err > 1 && h > 1e-3) { h *= max(0.2, 0.9 * err ** -0.2); continue; }
    q.t = t + h; q.x = Z[0]; q.y = Z[1]; q.u = Z[2]; q.v = Z[3]; const done = stop(q); if (done && h > 0.02) { h *= 0.5; continue; }
    t += h; y.set(Z); K[0].set(K[6]); p?.add(t, y[0], y[1], y[2], y[3], s.m); if (done) break; h *= clamp(0.9 * max(err, 1e-10) ** -0.2, 0.3, 4);
  }
  return { t, x: y[0], y: y[1], u: y[2], v: y[3], m: s.m };
}

/** Earth's pull and the air's, on something with this much mass behind each square metre of its face. */
const falling = (heavy: number): Pull => (_t, x, y, u, v) => {
  const r = hypot(x, y), g = -MU / (r * r * r); let ax = g * x, ay = g * y; const h = r - GROUND; if (h < 1e6 && Number.isFinite(heavy)) { const wu = u - TURN * y, wv = v + TURN * x, w = hypot(wu, wv), k = (0.5 * air(h).d * w) / heavy; ax -= k * wu; ay -= k * wv; } return [ax, ay];
};

// ---- from the ground into orbit
export interface Look { /** height above the ground, m */ h: number; /** speed among the stars; over the ground, m/s */ v: number; over: number; up: number /* m/s */; /** how far it leans from straight up, over the ground */ lean: number; far: number /* m along the ground from the pad */ }
export function look(s: State): Look {
  const r = hypot(s.x, s.y), ex = s.x / r, ey = s.y / r, up = s.u * ex + s.v * ey, on = s.u * ey - s.v * ex, over = on - TURN * r; let turn = atan2(s.x, s.y) - TURN * s.t; turn -= 2 * PI * floor(turn / (2 * PI) + 0.25);
  return { h: r - GROUND, v: hypot(up, on), over: hypot(over, up), up, lean: atan2(over, up) / DEG, far: turn * GROUND };
}
export interface Climb { path: Path; /** which way it pushes, as an angle from +y towards +x, and how hard (N), once a step */ aim: Float64Array; push: Float64Array; press: { q: number; t: number; h: number }; mach1: { t: number; h: number }; broke: number /* when the air broke it, s, or 0 */; one: State; two: State | null; three: State | null; fuel: number /* left in the third stage, kg */; orbit: boolean; /** it sank back into the air with its engine still burning */ sunk: boolean }
const STEP = 0.5, KICK = 12;
/** 1.4 times the greatest pressure a Saturn V really flew through (Apollo 8: 37.2 kPa); spacecraft parts are built to hold 1.4 times what is planned. */
export const LIMIT = 52_000;
/** The first stage: straight up for 12 seconds, a small push to the side, then always straight into the wind, so that gravity bends its way. */
function first(R: Rocket, extra: number, kick: number, keep: Climb | null): State {
  const o = R.one, s: State = { t: 0, x: 0, y: GROUND, u: TURN * GROUND, v: 0, m: R.start + extra };
  const pushAt = (t: number, h: number): number => { const n = t < o.centre ? 5 : 4, grow = 1 + GROWS * (t / 75 - 1); return (o.thrust * grow * n) / 5 + SEA * n * (1 - air(h).p / 101325); }, flowAt = (t: number): number => (o.flow * (1 + GROWS * (t / 75 - 1)) * (t < o.centre ? 5 : 4)) / 5;
  let way = 0, power = 0;
  const pull = (t: number, x: number, y: number, u: number, v: number, m: number): [number, number] => {
    const r = hypot(x, y), g = -MU / (r * r * r), h = r - GROUND, wu = u - TURN * y, wv = v + TURN * x, w = hypot(wu, wv), a = air(h), D = 0.5 * a.d * w * axial(w / a.c) * FACE, up = atan2(x, y), wind = w > 3 ? atan2(wu, wv) : up, lead = t < KICK ? 0 : t < 30 ? kick * sin((PI * (t - KICK)) / 18) : 0; way = t < KICK ? up : wind + lead; power = pushAt(t, h);
    return [g * x + (power * sin(way) - D * wu) / m, g * y + (power * cos(way) - D * wv) / m];
  };
  const note = (): void => { if (!keep) return; const [,] = pull(s.t, s.x, s.y, s.u, s.v, s.m), L = look(s), a = air(L.h), q = 0.5 * a.d * L.over * L.over; if (q > keep.press.q) keep.press = { q, t: s.t, h: L.h }; if (!keep.mach1.t && L.over > a.c) keep.mach1 = { t: s.t, h: L.h }; keep.aim[keep.path.n] = way; keep.push[keep.path.n] = power; keep.path.add(s.t, s.x, s.y, s.u, s.v, s.m); if (q > LIMIT && !keep.broke) keep.broke = s.t; };
  note();
  while (s.t < o.end - 1e-6) {
    const edge = s.t < o.centre - 1e-6 ? o.centre : o.end, h = min(STEP, edge - s.t), f = flowAt(s.t + h / 2), t0 = s.t + 1e-9, a = pull(t0, s.x, s.y, s.u, s.v, s.m), m2 = s.m - (f * h) / 2, m3 = s.m - f * h;
    const b = pull(t0 + h / 2, s.x + (s.u * h) / 2, s.y + (s.v * h) / 2, s.u + (a[0] * h) / 2, s.v + (a[1] * h) / 2, m2), c = pull(t0 + h / 2, s.x + (s.u * h) / 2 + (a[0] * h * h) / 4, s.y + (s.v * h) / 2 + (a[1] * h * h) / 4, s.u + (b[0] * h) / 2, s.v + (b[1] * h) / 2, m2), d = pull(t0 + h - 2e-9, s.x + s.u * h + (b[0] * h * h) / 2, s.y + s.v * h + (b[1] * h * h) / 2, s.u + c[0] * h, s.v + c[1] * h, m3);
    s.x += s.u * h + ((a[0] + b[0] + c[0]) * h * h) / 6; s.y += s.v * h + ((a[1] + b[1] + c[1]) * h * h) / 6; s.u += ((a[0] + 2 * b[0] + 2 * c[0] + d[0]) * h) / 6; s.v += ((a[1] + 2 * b[1] + 2 * c[1] + d[1]) * h) / 6; s.m = m3; s.t += h; note();
    if (keep?.broke || hypot(s.x, s.y) < GROUND) break;
  }
  return s;
}

/** Leans `lean` degrees (over the ground) when the first stage is empty: finds the push to the side that ends there. */
function leaning(R: Rocket, extra: number, lean: number): number {
  const miss = (k: number): number => { const s = first(R, extra, k, null), l = look(s).lean; return (s.t < R.one.end - 0.01 ? Math.sign(l) * (150 - 40 * (s.t / R.one.end)) : l) - lean; }; // more than flat on its side: it came down again
  let a = -0.002, b = 0.012, fa = miss(a), fb = miss(b); if (fa > 0) return a; if (fb < 0) return b;
  for (let i = 0; i < 24 && b - a > 1e-7; i++) { let c = i % 3 === 2 || fb - fa > 60 ? (a + b) / 2 : a + ((b - a) * -fa) / (fb - fa); c = clamp(c, a + (b - a) * 0.02, b - (b - a) * 0.02); const f = miss(c); if (abs(f) < 0.02) return c; if (f < 0) { a = c; fa = f; } else { b = c; fb = f; } }
  return (a + b) / 2;
}
/** What the third stage can burn and when, from the state it is in. */
interface Burn { until: number; thrust: number; flow: number }
const circle = (r: number): number => sqrt(MU / r);
/** The computer that steers the upper stages, close to what the Saturn's own did: the sine of the angle it pushes above the level changes evenly with time (P + Q t). Again and again it works out ahead where that
 *  would end, and mends P, Q and the time T still to push until the end is level, at the right height and just fast enough. */
class Computer {
  P = 0.35; Q = -7e-4; T = 520; private fresh = true; private readonly burns: Burn[];
  constructor(burns: Burn[]) { this.burns = burns; }
  /** The angle from straight up to push at now. */
  way(s: State): number {
    const r0 = hypot(s.x, s.y), up0 = (s.u * s.x + s.v * s.y) / r0, on0 = (s.u * s.y - s.v * s.x) / r0, last = this.burns[this.burns.length - 1].until, goal = circle(ORBIT);
    if (this.T > 4) for (let k = this.fresh ? 12 : 1; k > 0; k--) {
      let r = r0, up = up0, on = on0, m = s.m, t = s.t, L1 = 0, L2 = 0, S1 = 0, S2 = 0, a = 1; const end = min(last, s.t + this.T);
      for (const b of this.burns) { if (b.until <= t + 1e-6) continue; if (t >= end - 1e-6) break; const to = min(b.until, end), n = b.thrust > 0 ? max(1, Math.ceil((to - t) / 24)) : 1, h = (to - t) / n; if (!(b.thrust > 0)) m -= b.flow;
        for (let i = 0; i < n; i++) { const mid = t + h / 2 - s.t; a = b.thrust > 0 ? b.thrust / (m - (b.flow * h) / 2) : 0; const q = clamp(this.P + this.Q * mid, -0.8, 0.94), da = a * q - MU / (r * r) + (on * on) / r, dl = a * h, on2 = on + h * (a * sqrt(1 - q * q) - (up * on) / r); r += up * h + (da * h * h) / 2; up += da * h; on = on2; S1 += L1 * h + (dl * h) / 2; S2 += L2 * h + (dl * mid * h) / 2; L1 += dl; L2 += dl * mid; if (b.thrust > 0) m -= b.flow * h; t += h; } }
      const e1 = -up, e2 = ORBIT - r, det = L1 * S2 - L2 * S1; if (abs(det) > 1e-3) { const soft = this.fresh ? 0.8 : 0.5; this.P = clamp(this.P + (soft * (e1 * S2 - e2 * L2)) / det, -0.9, 1.2); this.Q = clamp(this.Q + (soft * (L1 * e2 - S1 * e1)) / det, -0.012, this.T > 120 ? 0.0002 : 0.012); }
      this.T = clamp(this.T + clamp((goal - on) / max(a, 3), -60, 60), 1, last - s.t);
    }
    this.fresh = false; return PI / 2 - Math.asin(clamp(this.P, -0.8, 0.94));
  }
  pass(h: number): void { this.P += this.Q * h; this.T = max(0.5, this.T - h); }
}
export function climb(R: Rocket, load: number, lean: number): Climb {
  const extra = load - R.load, c: Climb = { path: new Path(), aim: new Float64Array(3000), push: new Float64Array(3000), press: { q: 0, t: 0, h: 0 }, mach1: { t: 0, h: 0 }, broke: 0, one: null as unknown as State, two: null, three: null, fuel: R.three.fuel, orbit: false, sunk: false };
  const s = first(R, extra, leaning(R, extra, lean), c); c.one = { ...s }; if (s.t < R.one.end - 0.01) return c;
  const add = (th: number, F: number): void => { c.aim[c.path.n] = th; c.push[c.path.n] = F; c.path.add(s.t, s.x, s.y, s.u, s.v, s.m); };
  const fly = (until: number, F: number, flow: number, th: (h: number) => number): void => { // one step with an even push
    while (s.t < until - 1e-6) { const h = min(1, until - s.t), way = th(h), at = way + atan2(s.x, s.y), fx = F * sin(at), fy = F * cos(at), heavy = falling(s.m / (0.4 * FACE)), pull = (t: number, x: number, y: number, u: number, v: number, m: number): [number, number] => { const g = heavy(t, x, y, u, v); return [g[0] + fx / m, g[1] + fy / m]; }; rk(s, h, flow, pull); add(at, F); const r = hypot(s.x, s.y); if (r < GROUND + 40e3 && s.t > R.one.sep + 30 && s.u * s.x + s.v * s.y < -50 * r) { c.sunk = true; return; } }
  };
  const w = R.two, b3 = R.three, brain = new Computer([...w.parts, { until: b3.on, thrust: 0, flow: w.drop }, { until: b3.on + b3.fuel / b3.flow, thrust: b3.thrust, flow: b3.flow }]);
  const wind = (): number => { const L = look(s); return L.lean * DEG; };
  { const L = wind(), at = L + atan2(s.x, s.y), kick = (R.one.tail * 2950) / s.m; s.u += kick * sin(at); s.v += kick * cos(at); } s.m -= R.one.tail; fly(R.one.sep, 0, 0, wind); s.m -= R.one.left; fly(w.on, 0, 0, wind); s.m -= 700;
  let ringed = false, towered = false; for (const b of w.parts) { while (s.t < b.until - 1e-6) { if (!ringed && s.t >= w.ringAt) { s.m -= w.ring; ringed = true; } if (!towered && s.t >= w.towerAt) { s.m -= w.tower; towered = true; } const way = brain.way(s), t0 = s.t; fly(min(b.until, s.t + 1), b.thrust, b.flow, () => way); brain.pass(s.t - t0); if (c.sunk) return c; } }
  c.two = { ...s }; s.m -= w.drop; { const t0 = s.t; fly(b3.on, 0, 0, () => PI / 2); brain.pass(s.t - t0); }
  let used = 0; const dry = b3.on + b3.fuel / b3.flow; let way = PI / 2;
  while (s.t < dry - 1e-6) { const r = hypot(s.x, s.y), on = (s.u * s.y - s.v * s.x) / r, up = (s.u * s.x + s.v * s.y) / r, a = b3.thrust / s.m, left = (circle(r) - on) / a; if (left <= 0.01 && abs(up) < 60) break; if (brain.T > 4) way = brain.way(s); const t0 = s.t; fly(min(dry, s.t + clamp(left, 0.02, 1)), b3.thrust, b3.flow, () => way); brain.pass(s.t - t0); if (c.sunk) return c; }
  used = (s.t - b3.on) * b3.flow; c.fuel = max(0, b3.fuel - used); c.three = { ...s }; c.orbit = low(s) > GROUND + 100e3; return c;
}
function rk(s: State, h: number, f: number, pull: (t: number, x: number, y: number, u: number, v: number, m: number) => [number, number]): void {
  const m2 = s.m - (f * h) / 2, m3 = s.m - f * h, a = pull(s.t, s.x, s.y, s.u, s.v, s.m), b = pull(s.t + h / 2, s.x + (s.u * h) / 2, s.y + (s.v * h) / 2, s.u + (a[0] * h) / 2, s.v + (a[1] * h) / 2, m2), c = pull(s.t + h / 2, s.x + (s.u * h) / 2 + (a[0] * h * h) / 4, s.y + (s.v * h) / 2 + (a[1] * h * h) / 4, s.u + (b[0] * h) / 2, s.v + (b[1] * h) / 2, m2), d = pull(s.t + h, s.x + s.u * h + (b[0] * h * h) / 2, s.y + s.v * h + (b[1] * h * h) / 2, s.u + c[0] * h, s.v + c[1] * h, m3);
  s.x += s.u * h + ((a[0] + b[0] + c[0]) * h * h) / 6; s.y += s.v * h + ((a[1] + b[1] + c[1]) * h * h) / 6; s.u += ((a[0] + 2 * b[0] + 2 * c[0] + d[0]) * h) / 6; s.v += ((a[1] + 2 * b[1] + 2 * c[1] + d[1]) * h) / 6; s.m = m3; s.t += h;
}
/** The ellipse it is on, by Earth's pull alone. */
export function ellipse(s: State): { low: number; high: number; a: number; e: number; /** direction of its nearest point, from +y towards +x */ near: number } {
  const r = hypot(s.x, s.y), v2 = s.u * s.u + s.v * s.v, a = 1 / (2 / r - v2 / MU), rv = s.x * s.u + s.y * s.v, ex = ((v2 - MU / r) * s.x - rv * s.u) / MU, ey = ((v2 - MU / r) * s.y - rv * s.v) / MU, e = hypot(ex, ey); return { low: a * (1 - e), high: e < 1 ? a * (1 + e) : Infinity, a, e, near: atan2(ex, ey) };
}
const low = (s: State): number => ellipse(s).low;

// ---- to the Moon
export interface Spot { x: number; y: number; u: number; v: number }
/** Where the Moon is: on the ellipse it was on that week, turned so that `from` is its direction at lift-off (from +y towards +x). */
export function moonAt(R: Rocket, from: number, t: number, out: Spot = { x: 0, y: 0, u: 0, v: 0 }): Spot {
  const { a, e, nu } = R.moon, mu = MU + MU_MOON, n = sqrt(mu / (a * a * a)), E0 = 2 * Math.atan(sqrt((1 - e) / (1 + e)) * Math.tan(nu / 2)), M = E0 - e * sin(E0) + n * t; let E = M + e * sin(M); for (let i = 0; i < 4; i++) E -= (E - e * sin(E) - M) / (1 - e * cos(E));
  const k = sqrt(1 - e * e), X = a * (cos(E) - e), Y = a * k * sin(E), Ed = n / (1 - e * cos(E)), U = -a * sin(E) * Ed, V = a * k * cos(E) * Ed, q = from - nu, c = cos(q), d = sin(q); // angle grows from +y towards +x
  out.x = X * d + Y * c; out.y = X * c - Y * d; out.u = U * d + V * c; out.v = U * c - V * d; return out;
}
/** Earth and Moon pull together. Earth itself falls towards the Moon, and the frame goes with it. */
export const both = (R: Rocket, from: number): Pull => { const m: Spot = { x: 0, y: 0, u: 0, v: 0 }, g: [number, number] = [0, 0]; return (t, x, y) => { moonAt(R, from, t, m); const r = hypot(x, y), dx = x - m.x, dy = y - m.y, d = hypot(dx, dy), l = hypot(m.x, m.y), a = -MU / (r * r * r), b = -MU_MOON / (d * d * d), c = -MU_MOON / (l * l * l); g[0] = a * x + b * dx + c * m.x; g[1] = a * y + b * dy + c * m.y; return g; }; };

// ---- the whole flight
export interface Dials { flight: number /* place in ROCKETS */; lean: number /* degrees */; load: number /* kg */; push: number /* m/s */; aim: number /* degrees */ }
export type End = 'air' /* broken by the air */ | 'sea' /* never reached an orbit */ | 'orbit' /* no fuel left for the Moon */ | 'short' /* turned round before the Moon */ | 'miss' | 'hit' | 'flung' /* leaves Earth for good */ | 'wide' /* a loop of weeks */ | 'steep' | 'past' | 'home';
export interface Trip {
  d: Dials; R: Rocket; climb: Climb; end: End; /** when nothing more happens, s */ over: number;
  /** the coast round Earth, the burn, the way to the Moon and on */ orbit: Path | null; burn: Path | null; out: Path | null; /** the empty stages, and what is left of a rocket that broke or fell short */ drops: { t: number; path: Path }[]; wreck: Path | null;
  from: number /* where the Moon was at lift-off */; go: { on: number; off: number; got: number /* m/s */; dry: boolean; from: number; to: number /* speeds */; left: number /* kg */; tilt: number } | null;
  /** nearest to the Moon */ pass: { t: number; d: number /* above its ground */; ahead: number /* -1 behind it on its path, 1 in front */; v: number; behind: boolean; dark: [number, number] | null /* Earth hidden, no radio */ } | null;
  /** furthest from Earth */ top: { t: number; r: number }; fix: { t: number; v: number } | null /* the one small correction on the way home */; need: number /* what it would have taken, m/s */; low: number /* nearest point to the ground on the way back, m */; speed: number /* at the end, m/s */;
}
const LEAD = 10.8 * DEG /* how far round Earth the real ones got in half the burn */, EDGE = GROUND + 121_920 /* where the air begins to bite, 400,000 feet */, NEAR = 6e7;
/** The most the ship may change its speed on the way home. Apollo 13's great burn after its turn round the Moon was 262 m/s; our own rule is a good half of that. */
export const MEND = 160;
const lone: Pull = (_t, x, y) => { const r = hypot(x, y), a = -MU / (r * r * r); return [a * x, a * y]; };
const turnOf = (s: { x: number; y: number }): number => atan2(s.x, s.y);
const wrap = (a: number): number => a - 2 * PI * Math.round(a / (2 * PI));
/** Where the Moon stood at lift-off: placed so that the real burn began when the real one did, with the aim that brings our ship behind the Moon and home. */
const starts: { from: number; bend: number }[] = [];
function realAim(i: number): { from: number; bend: number } {
  if (starts[i] === undefined) { const R = ROCKETS[i], c = climb(R, R.load, 66), t = c.three!, s = coast(null, { ...t, m: t.m - R.three.vent }, lone, R.burnAt, () => false, 1e-10), m = moonAt(R, 0, R.burnAt); starts[i] = { from: wrap(turnOf(s) + LEAD + PI - R.aim * DEG - turnOf(m)), bend: bend(R, s, R.push, c.fuel, tiltFor(R, s, R.push, c.fuel)) }; } return starts[i];
}
export const moonStart = (i: number): number => realAim(i).from;
/** How far round Earth, from where the burn begins, the nearest point of the new path lies. Its far end is just opposite, and that is what is aimed. */
function bend(R: Rocket, s: State, push: number, fuel: number, tilt: number): number { return wrap(ellipse(burnOut(R, s, push, fuel, lone, null, tilt, 8).s).near - turnOf(s)); }
/** The third stage pushes again until the ship is `push` faster, or empty. */
function burnOut(R: Rocket, s: State, push: number, fuel: number, pull: Pull, path: Path | null, tilt: number, step = 1): { s: State; dry: boolean; left: number } {
  s = { ...s }; const { thrust, flow } = R.three.again, goal = hypot(s.u, s.v) + push; let left = fuel; path?.add(s.t, s.x, s.y, s.u, s.v, s.m);
  for (let i = 0; i < 2000; i++) { const v = hypot(s.u, s.v); if (v >= goal - 0.01 || left <= 1) break; const h = min(step, left / flow, max(0.002, (goal - v) / (thrust / s.m))); rk(s, h, flow, (t, x, y, u, w, m) => { const g = pull(t, x, y, u, w), a = atan2(u, w) - tilt; return [g[0] + (thrust / m) * sin(a), g[1] + (thrust / m) * cos(a)]; }); left -= flow * h; path?.add(s.t, s.x, s.y, s.u, s.v, s.m); }
  return { s, dry: hypot(s.u, s.v) < goal - 1, left: max(0, left) };
}
/** How far above its way it must point so that the burn ends as far from Earth as the real one did, also with another load: as the real computer took care of. */
function tiltFor(R: Rocket, s: State, push: number, fuel: number): number {
  const off = (a: number): number => { const e = burnOut(R, s, push, fuel, lone, null, a, 8).s; return hypot(e.x, e.y) - R.cut; }; let a = R.tilt, b = R.tilt + 2 * DEG, fa = off(a), fb = off(b);
  for (let i = 0; i < 6 && abs(fa) > 40; i++) { const c = clamp(a - (fa * (b - a)) / (fb - fa || 1), -8 * DEG, 24 * DEG); b = a; fb = fa; a = c; fa = off(a); if (a === b) break; } return a;
}
const HOURS = 3600, LONG = 14 * 24 * HOURS;
let kept: { key: string; c: Climb } | null = null; // the way up stays the same while only the push and the aim are moved
export function trip(d: Dials): Trip {
  const R = ROCKETS[d.flight] ?? ROCKETS[0], key = `${R.id} ${d.load} ${d.lean}`, c = kept?.key === key ? kept.c : climb(R, d.load, d.lean), o = R.one, w = R.two; kept = { key, c };
  const T: Trip = { d, R, climb: c, end: 'air', over: 0, orbit: null, burn: null, out: null, drops: [], wreck: null, from: moonStart(d.flight), go: null, pass: null, top: { t: 0, r: 0 }, fix: null, need: 0, low: 0, speed: 0 };
  const ground = (s: State): boolean => hypot(s.x, s.y) < GROUND;
  const fall = (s: State, heavy: number): Path => { const p = new Path(); p.add(s.t, s.x, s.y, s.u, s.v, s.m); coast(p, s, falling(heavy), s.t + 3 * HOURS, ground, 1e-7, 1); return p; };
  const crash = (s: State, heavy: number, end: End): Trip => { T.end = end; T.wreck = ground(s) ? null : fall(s, heavy); T.over = T.wreck ? T.wreck.to : s.t; const l = T.wreck ? T.wreck.at(T.over) : s; T.speed = look(l).over; T.top = { t: 0, r: 0 }; const p = T.wreck; for (let i = 0; p && i < p.n; i++) { const q = p.at(p.time(i)), r = hypot(q.x, q.y); if (r > T.top.r) T.top = { t: q.t, r }; } for (let i = 0; i < c.path.n; i += 4) { const q = c.path.at(c.path.time(i)), r = hypot(q.x, q.y); if (r > T.top.r) T.top = { t: q.t, r }; } return T; };
  if (c.one.t < o.end - 0.01) return crash(c.one, 1500, c.broke ? 'air' : 'sea');
  { const s = c.path.at(o.sep + 0.01); T.drops.push({ t: s.t, path: fall({ ...s, m: o.left }, 700) }); }
  const last = c.path.at(c.path.to); if (!c.two) return crash(last, 700, 'sea');
  T.drops.push({ t: c.two.t, path: fall({ ...c.two, m: w.drop }, 240) }); if (!c.three || !c.orbit) return crash(c.three ?? last, 400, 'sea');
  // round Earth, until the far end of the path it is about to take lies where it aims
  const s3 = { ...c.three, m: c.three.m - R.three.vent }, still = R.burnAt; const wait = coast(null, s3, lone, still, () => false, 1e-10), pace = MU ** 0.5 / ellipse(s3).a ** 1.5, m0 = moonAt(R, T.from, still), slow = (m0.u * m0.y - m0.v * m0.x) / (m0.x * m0.x + m0.y * m0.y);
  const useful = c.fuel, tilt = reach(c, R) < d.push - 20 || useful < 200 ? R.tilt : tiltFor(R, wait, d.push, useful), lead = LEAD + (useful < 200 ? 0 : clamp(bend(R, wait, d.push, useful, tilt) - realAim(d.flight).bend, -0.2, 0.2)), on = still + wrap(turnOf(m0) + d.aim * DEG - PI - lead - turnOf(wait)) / (pace - slow); T.orbit = new Path(); T.orbit.add(s3.t, s3.x, s3.y, s3.u, s3.v, s3.m);
  if (useful < 200) { const e = coast(T.orbit, s3, lone, s3.t + 24 * HOURS, () => false, 1e-9); T.end = 'orbit'; T.over = e.t; T.speed = hypot(e.u, e.v); T.top = { t: e.t, r: ellipse(s3).high }; return T; }
  const pull = both(R, T.from), b0 = coast(T.orbit, s3, lone, on, () => false, 1e-10); T.burn = new Path(); const b = burnOut(R, b0, d.push, useful, pull, T.burn, tilt), v0 = hypot(b0.u, b0.v), v1 = hypot(b.s.u, b.s.v);
  T.go = { on, off: b.s.t, got: v1 - v0, dry: b.dry, from: v0, to: v1, left: b.left, tilt };
  // three bodies: Earth, Moon, ship
  const m: Spot = { x: 0, y: 0, u: 0, v: 0 }, far = b.s.t + 6 * HOURS, begin = { ...b.s, m: d.load }; let near = Infinity, at: State = begin, side = 1, behind = false, turned = false, best = 0, peri = false; T.out = new Path(); T.out.add(begin.t, begin.x, begin.y, begin.u, begin.v, begin.m);
  const see = (s: State): boolean => {
    moonAt(R, T.from, s.t, m); const dx = s.x - m.x, dy = s.y - m.y, D = hypot(dx, dy), l = hypot(m.x, m.y), r = hypot(s.x, s.y); if (D < MOON_R) return true; if (D < near) { near = D; at = { ...s }; }
    const across = (dx * m.y - dy * m.x) / l, deep = (dx * m.x + dy * m.y) / l; if (deep > 0 && D < NEAR && across * side < 0 && s.t > far) behind = true; side = across || side;
    if (r > best) { best = r; T.top = { t: s.t, r }; } const rv = s.x * s.u + s.y * s.v; if (rv < 0 && r < 2e8) turned = true; if (turned && r < 3e8 && rv >= 0 && s.t > b.s.t + 3000) { peri = true; return true; } if (s.t > far && r < EDGE) return true; return r > 3e9;
  };
  const e1 = coast(T.out, begin, pull, b.s.t + LONG, see, 1e-10, 20); T.speed = hypot(e1.u, e1.v); T.over = e1.t; const el = ellipse(e1), done = hypot(e1.x, e1.y);
  { // the nearest moment, between two steps
    let lo = at.t - 3000, hi = at.t + 3000; const D = (t: number): number => { const q = T.out!.at(t); moonAt(R, T.from, t, m); return hypot(q.x - m.x, q.y - m.y); }; for (let i = 0; i < 40; i++) { const a1 = lo + (hi - lo) * 0.382, a2 = lo + (hi - lo) * 0.618; if (D(a1) < D(a2)) hi = a2; else lo = a1; } const t = clamp((lo + hi) / 2, T.out.from, T.out.to), q = T.out.at(t); near = D(t); const vv = hypot(m.u, m.v);
    T.pass = { t, d: max(0, near - MOON_R), ahead: ((q.x - m.x) * m.u + (q.y - m.y) * m.v) / vv / near, v: hypot(q.u - m.u, q.v - m.v), behind, dark: null };
    let a = 0, b = 0; if (near < NEAR) for (let h = max(T.out.from, t - 4 * HOURS); h < min(T.out.to, t + 4 * HOURS); h += 20) { const z = T.out.at(h); moonAt(R, T.from, h, m); const l = hypot(z.x, z.y), along = (m.x * z.x + m.y * z.y) / l, off = abs(m.x * z.y - m.y * z.x) / l; if (along < l && off < MOON_R) { if (!a) a = h; b = h; } } if (b > a) T.pass.dark = [a, b]; // the straight line to Earth goes through the Moon
  }
  moonAt(R, T.from, e1.t, m); if (hypot(e1.x - m.x, e1.y - m.y) < MOON_R + 100) { T.end = 'hit'; T.speed = hypot(e1.u - m.u, e1.v - m.v); T.pass.d = 0; return T; }
  if (near > NEAR && best < 3.3e8) { T.end = 'short'; return T; } if (near > NEAR) { T.end = 'miss'; return T; }
  const back = done < EDGE + 1e4 || peri; if (!back) { T.end = el.a < 0 ? 'flung' : 'wide'; return T; } if (!behind) { T.end = 'short'; return T; }
  // on the way home: one correction two hours after the nearest point
  const tc = T.pass.t + 2 * HOURS, start = T.out.at(tc), ends = (dx: number, dy: number, p: Path | null = null): { q: number; s: State } => { let t2 = false; const s = coast(p, { ...start, u: start.u + dx, v: start.v + dy }, pull, tc + LONG, (z) => { const r = hypot(z.x, z.y), rv = z.x * z.u + z.y * z.v; if (rv < 0 && r < 3e8) t2 = true; return p ? (r < EDGE || (t2 && rv > 0)) : (rv < 0 && r < 4e7) || (t2 && rv > 0) || r > 2e9; }, p ? 1e-10 : 1e-8, 60); return { q: Math.sign(s.u * s.y - s.v * s.x) * sqrt(low(s)), s }; };
  const goal = sqrt(GROUND + 45e3); let dx = 0, dy = 0, now = ends(0, 0).q; T.low = now * now - GROUND; const want = now < 0 ? -goal : goal; let other = false;
  for (let i = 0; i < 6 && abs(now - want) > 0.8; i++) { const a = (ends(dx + 0.5, dy).q - now) / 0.5, bb = (ends(dx, dy + 0.5).q - now) / 0.5, g = a * a + bb * bb, step = (want - now) / g, lim = min(1, 80 / (abs(step) * sqrt(g))); dx += a * step * lim; dy += bb * step * lim; now = ends(dx, dy).q; if (hypot(dx, dy) > 400) { other = true; break; } }
  T.need = hypot(dx, dy); if (other || T.need > MEND || abs(now - want) > 6) { T.end = T.low < 30e3 ? 'steep' : 'past'; return T; }
  if (T.need > 0.3) { const p = new Path(); const old = T.out; for (let i = 0; i < old.n && old.time(i) < tc - 1; i++) { const q = old.at(old.time(i)); p.add(q.t, q.x, q.y, q.u, q.v, q.m); } p.add(start.t, start.x, start.y, start.u, start.v, start.m); p.add(start.t + 0.01, start.x, start.y, start.u + dx, start.v + dy, start.m); const e2 = ends(dx, dy, p).s; T.out = p; T.fix = { t: tc, v: T.need }; T.over = e2.t; T.speed = hypot(e2.u, e2.v); }
  T.end = 'home'; return T;
}

// ---- the show: how its time runs, and what it says
const km = (m: number, digits = 3): string => (abs(m) < 995 ? `${plain(m, 2)} m` : `${plain(m / 1000, digits)} km`), kms = (v: number): string => `${plain(v / 1000, 3)} km a second`, hours = (s: number): string => span(s / 31_557_600), tonnes = (kg: number): string => `${plain(kg / 1000, 3)} tonnes`;
export function clock(t: number): string {
  if (t < 0) { const n = Math.ceil(-t); return `${n} second${n === 1 ? '' : 's'} before lift-off`; } const s = floor(t), two = (n: number): string => String(n).padStart(2, '0'); if (s < 3600) return `${floor(s / 60)}:${two(s % 60)} after lift-off`; if (s < 86_400) return `${floor(s / 3600)} h ${two(floor(s / 60) % 60)} min after lift-off`;
  const d = floor(s / 86_400), h = floor(s / 3600) % 24; return `${d} day${d === 1 ? '' : 's'}${h ? ` ${h} h` : ''} after lift-off`;
}
/** What the third stage could still add with this load and lean, m/s (it loses about 145 m/s of its push to climbing). */
export const reach = (c: Climb, R: Rocket): number => (c.three ? max(0, (R.three.again.thrust / R.three.again.flow) * log((c.three.m - R.three.vent) / (c.three.m - R.three.vent - c.fuel)) - 145) : 0);
export interface Mark { at: number; t: number }
export interface Told { clock: string; now: string; sure: 'predicted'; basis: string; facts: { label: string; value: string; note?: string }[] }
export type Part = 'pad' | 'first' | 'upper' | 'orbit' | 'burn' | 'way' | 'moon' | 'back' | 'end';
/** Where on the timeline the whole of Earth is in the picture and the ship goes round it. */
export const ROUND: readonly [number, number] = [0.437, 0.468];
export class Story {
  readonly T: Trip; readonly marks: Mark[]; readonly stages: { at: number; label: string; when?: string }[] = []; readonly news: { at: number; when: string; text: string }[] = []; private readonly slope: number[] = [];
  /** Places on the timeline: the first stage drops, the orbit is reached, the burn begins and ends, the Moon comes near, it is over. */
  readonly sep: number; readonly ring: number; readonly go: number; readonly gone: number; readonly near: number; readonly past: number; readonly done: number;
  constructor(T: Trip) {
    this.T = T; const R = T.R, o = R.one, c = T.climb, m: [number, number][] = [[0, -5], [0.085, 12]], p = T.pass, close = !!p && p.t - 5 * HOURS > (T.go?.off ?? 0) + 6 * HOURS; let sep = 0.285, ring = 0.4, go = 2, gone = 2, near = 2, past = 2, done = 0.955;
    if (T.end === 'air') { sep = 2; ring = 2; done = 0.44; m.push([0.2, c.one.t - 4], [0.27, c.one.t + 8], [done, T.over], [1, T.over + 30]); }
    else if (T.end === 'sea') { ring = 2; done = 0.56; const last = c.path.to; if (last > o.end + 60) m.push([0.27, o.end - 4], [0.3, o.end + 14], [0.4, last], [done, max(last + 5, T.over)], [1, max(last + 5, T.over) + 60]); else { sep = last > o.end ? 0.285 : 2; m.push([0.3, last], [done, max(last + 5, T.over)], [1, max(last + 5, T.over) + 60]); } }
    else {
      m.push([0.27, o.end - 4], [0.3, o.end + 14], [0.39, c.three!.t], [0.41, c.three!.t + 90], [ROUND[0], c.three!.t + 280]); // while the camera draws back, the ship hardly moves
      if (!T.go) { done = 0.6; m.push([done, c.three!.t + 3.2 * 5300], [1, c.three!.t + 5 * 5300]); }
      else { go = 0.495; gone = 0.567; m.push([ROUND[1], T.go.on - 300], [0.49, T.go.on - 60], [gone, T.go.off + 60]); if (close || T.top.t > T.go.off + 14 * HOURS) m.push([0.603, T.go.off + 1.6 * HOURS]);
        if (T.end === 'short' && (!close || p!.d > NEAR)) { near = 0.76; m.push([near, T.top.t], [done, T.over], [1, T.over + 60]); }
        else if (T.end === 'hit') { near = 0.735; past = 2; done = 0.82; m.push([near, T.over - 4 * HOURS], [done, T.over], [1, T.over + 2]); }
        else { near = 0.735; past = 0.875; m.push([near, p!.t - 5 * HOURS], ...(p!.d >= 9e6 ? [[0.805, p!.t]] : p!.dark && p!.behind && p!.dark[1] > p!.t && p!.dark[1] < p!.t + 9000 ? [[0.775, p!.t - 2100], [0.812, p!.dark[1] - 120], [0.848, p!.dark[1] + 700]] /* time to see Earth come up */ : [[0.775, p!.t - 2100], [0.845, p!.t + 2700]]) as [number, number][], [past, p!.t + 5.5 * HOURS], [done, max(T.over, p!.t + 12 * HOURS)], [1, max(T.over, p!.t + 12 * HOURS) + 60]); } }
    }
    this.sep = sep; this.ring = ring; this.go = go; this.gone = gone; this.near = near; this.past = past; this.done = done;
    for (let i = 1; i < m.length; i++) if (m[i][1] <= m[i - 1][1]) m[i][1] = m[i - 1][1] + 1; this.marks = m.map(([at, t]) => ({ at, t }));
    const d = m.slice(1).map((q, i) => (q[1] - m[i][1]) / (q[0] - m[i][0])); this.slope = m.map((_, i) => (i === 0 ? d[0] : i === m.length - 1 ? d[i - 1] : 2 / (1 / d[i - 1] + 1 / d[i]))); // never runs backwards (Fritsch and Carlson)
    this.tell();
  }
  /** Seconds since lift-off at this place on the timeline. */
  time(at: number): number { const m = this.marks; at = clamp(at); let i = 0; while (i < m.length - 2 && m[i + 1].at <= at) i++; const a = m[i], b = m[i + 1], h = b.at - a.at, s = clamp((at - a.at) / h), s2 = s * s, s3 = s2 * s; return a.t * (2 * s3 - 3 * s2 + 1) + b.t * (3 * s2 - 2 * s3) + h * (this.slope[i] * (s3 - 2 * s2 + s) + this.slope[i + 1] * (s3 - s2)); }
  /** Where on the timeline a time lies. */
  place(t: number): number { let lo = 0, hi = 1; for (let i = 0; i < 40; i++) { const c = (lo + hi) / 2; if (this.time(c) < t) lo = c; else hi = c; } return hi; }
  part(at: number): Part { if (at >= this.done) return 'end'; const t = this.time(at), c = this.T.climb; if (t < 0) return 'pad'; if (this.T.end === 'air' || t < min(this.T.R.one.sep, c.path.to)) return 'first'; if (at < min(this.ring, 0.41) && (!c.three || t < c.three.t) || this.T.end === 'sea') return 'upper'; const g = this.T.go; if (!g || t < g.on) return 'orbit'; if (t < g.off) return 'burn'; return at < this.near ? 'way' : at < this.past ? 'moon' : 'back'; }
  /** The ship at a time: where, how fast, how heavy, which way it points and how hard it is pushed. */
  ship(t: number): State & { way: number; push: number; stage: 1 | 2 | 3 | 4 /* 4: only the ship */; wreck: boolean } {
    const T = this.T, c = T.climb, R = T.R, path = t <= c.path.to ? c.path : T.wreck && t > c.path.to ? T.wreck : T.orbit && t <= (T.go?.on ?? Infinity) ? T.orbit : T.burn && t <= T.go!.off ? T.burn : T.out ?? T.wreck ?? c.path, s = path.at(t), wreck = path === T.wreck || (t > c.path.to && path === c.path); let way = atan2(s.u, s.v), push = 0;
    if (path === c.path) { let lo = 0, hi = path.n - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (path.time(m) <= t) lo = m; else hi = m; } const k = clamp((t - path.time(lo)) / max(1e-9, path.time(hi) - path.time(lo))); way = c.aim[lo] + wrap(c.aim[hi] - c.aim[lo]) * k; push = t < 0 || (c.push[hi] === 0 && k > 0.02) ? 0 : c.push[hi]; if (t < 12) way = atan2(s.x, s.y); }
    else if (path === T.burn) { push = R.three.again.thrust; way = atan2(s.u, s.v) - T.go!.tilt; }
    return { ...s, way, push, stage: t < min(R.one.sep, c.path.to + 1) || !c.two && T.end === 'air' ? 1 : t < R.two.sep ? 2 : t < (T.go ? T.go.off + 40 : Infinity) ? 3 : 4, wreck };
  }
  moon(t: number, out?: Spot): Spot { return moonAt(this.T.R, this.T.from, max(0, t), out); }

  private tell(): void {
    const T = this.T, R = T.R, c = T.climb, S = this.stages, add = (at: number, label: string, when?: string): void => { S.push(when ? { at, label, when } : { at, label }); }, e = (t: number, text: string): void => { this.news.push({ at: this.place(t), when: t < 3600 ? `${floor(max(0, t) / 60)}:${String(floor(max(0, t)) % 60).padStart(2, '0')}` : t < 86_400 ? `${floor(t / 3600)} h ${String(floor(t / 60) % 60).padStart(2, '0')} min` : `${floor(t / 86_400)} d ${floor(t / 3600) % 24} h`, text }); };
    add(0, 'On the pad', 'Cape Kennedy'); add(this.place(0.5) + 0.03, 'First stage', `${tonnes(R.start + T.d.load - R.load)}`); e(0, `Lift-off. ${tonnes(liftOff(R) / G0)} of push lift ${tonnes(R.start + T.d.load - R.load)}.`);
    if (c.mach1.t) e(c.mach1.t, `Faster than sound, ${km(c.mach1.h, 2)} up.`);
    if (T.end === 'air') { e(c.one.t, `The air presses with ${plain(c.press.q / 9806.65, 2)} tonnes on every square metre. The rocket breaks.`); add(0.215, 'It breaks', `${km(look(c.one).h, 2)} up`); e(T.over, 'The pieces fall into the sea.'); add(this.done, 'What went wrong'); return; }
    e(c.press.t, `The air presses hardest now, ${plain(c.press.q / 9806.65, 2)} tonnes on every square metre.`);
    if (c.one.t < R.one.end - 0.01 || c.path.to <= R.one.end) { e(T.over, 'It falls into the sea.'); add(this.done, 'What went wrong'); return; }
    const l1 = look(c.one); e(c.one.t, `The first stage is empty: ${km(l1.h)} up, ${kms(l1.v)}. It drops off.`); add(this.sep, 'Second stage', `${km(l1.h, 2)} up`);
    if (c.two) { const l2 = look(c.two); e(c.two.t, `The second stage is empty and drops off, ${km(l2.h)} up.`); }
    if (T.end === 'sea') { const l = look(c.path.at(c.path.to)); if (c.sunk) e(c.path.to, `The engine still burns, but at ${kms(l.v)} it is too slow to stay up. It sinks back into the air.`); else if (c.path.to > R.two.sep) e(c.path.to, `All fuel is gone at ${kms(l.v)}. That is too slow to stay up.`); e(T.over, 'What is left of it falls into the sea.'); add(this.done, 'What went wrong'); return; }
    e(c.three!.t, `In orbit, ${km(ORBIT - GROUND, 2)} up. The engine stops.`); add(this.ring, 'Round Earth', `${kms(circle(ORBIT))}`); if (!T.go) { add(this.done, 'What went wrong'); return; }
    const g = T.go, p = T.pass!; e(g.on, 'The third stage lights again.'); e(g.off, g.dry ? `The fuel is gone. It got ${plain(g.got / 1000, 3)} km a second faster, not ${plain(T.d.push / 1000, 3)}.` : `${kms(g.to)}. ${T.end === 'short' ? 'The engine stops, as you set it.' : 'Fast enough to leave Earth far behind.'} The empty stage drops off.`);
    add(this.go, 'To the Moon', `${plain((g.off - g.on) / 60, 2)} minutes`); add(this.gone, T.end === 'short' && this.near > 0.75 ? 'Falling up' : 'Three days of falling up', 'engine off');
    if (T.end === 'short' && this.past > 1) { e(T.top.t, `It turns round, ${km(T.top.r - GROUND, 2)} from Earth.`); if (this.near < 1) add(this.near, 'It turns round', `${km(T.top.r - GROUND, 2)} away`); e(T.over, 'It is back at Earth.'); add(this.done, 'What went wrong'); return; }
    if (T.end === 'hit') { e(T.over, `It hits the Moon at ${kms(T.speed)}.`); add(this.near, 'The Moon', `day ${floor(p.t / 86_400) + 1}`); add(this.done, 'What went wrong'); return; }
    { const [a, b] = p.dark ?? [0, 0]; if (p.dark && b > a) { e(a, 'Behind the Moon. No radio reaches it.'); } } e(p.t, `Nearest to the Moon, ${km(p.d, 2)} above ${p.behind ? 'its far side' : 'the ground'}.`); if (p.dark && p.dark[1] > p.dark[0]) e(p.dark[1], `Earth comes up over the edge of the Moon, after ${hours(p.dark[1] - p.dark[0])}.`);
    add(this.near, p.d > 3e7 ? 'Past the Moon' : p.behind ? 'Behind the Moon' : 'Past the Moon', `${km(p.d, 2)} away`); if (T.fix) e(T.fix.t, `One push of ${plain(T.fix.v, 2)} m a second puts it exactly on the way home.`); const home = T.end === 'home', back = home || T.end === 'steep' || T.end === 'past' || T.end === 'short'; add(this.past, back ? 'Falling home' : 'Away', back ? hours(T.over - p.t) : undefined);
    if (home) e(T.over, `It meets the air at ${kms(T.speed)}. Home.`); else if (T.end === 'steep') e(T.over, 'It falls straight into the air, far too steeply.'); else if (T.end === 'past') e(T.over, `It rushes past Earth, ${km(T.low, 2)} away.`); add(this.done, home ? 'Home' : 'What went wrong', home ? hours(T.over) : undefined); this.news.sort((a, b) => a.at - b.at);
  }
  events(at: number): { when: string; text: string }[] { return this.news.filter((n) => n.at <= at + 1e-6).slice(-5).map(({ when, text }) => ({ when, text })); }

  /** What came of it, and what to try. */
  result(): { what: string; hint: string } {
    const T = this.T, R = T.R, c = T.climb, d = T.d, g = T.go, p = T.pass, lean = d.lean < 55 ? 'Let it lean over further, about 68 degrees: it climbs higher than it needs.' : d.lean > 80 ? 'Let it lean over less, about 68 degrees: down here the air holds it back and gravity eats its push.' : '', best = abs(d.lean - 68) < 13, most = best ? 0 : reach(climb(R, d.load, 68), R), light = 'Put less on top.';
    switch (T.end) {
      case 'air': return { what: `It leaned over too far and too soon. Deep in thick air it flew ${kms(look(c.one).over)}, and the air broke it.`, hint: d.load > 105_000 ? light : 'Let it lean over less, so that it climbs out of the thick air first.' };
      case 'sea': return { what: c.path.to < R.one.end ? 'It never got away from the ground.' : c.sunk ? `It was too heavy to get fast enough in time. At ${kms(look(c.path.at(c.path.to)).v)} it sank back into the air and burned. To stay up it needs ${kms(circle(ORBIT))}.` : `The fuel was gone at ${kms(look(c.path.at(c.path.to)).v)}. To stay up it needs ${kms(circle(ORBIT))}. So it fell back, and burned in the air.`, hint: d.load > 105_000 ? light : lean || light };
      case 'orbit': return { what: 'It circles Earth and has no fuel left to leave.', hint: d.load > 60_000 ? light : lean || light };
      case 'short': if (g!.dry) return { what: `The fuel ran out in the push to the Moon. It turned round ${km(T.top.r - GROUND, 2)} from Earth and fell back.`, hint: !best && most > d.push ? lean || light : light }; return p!.d < NEAR ? { what: 'It turned round just before the Moon and fell back to Earth.', hint: 'Push a little harder, or aim further ahead.' } : { what: `It was a little too slow. ${km(T.top.r - GROUND, 2)} from Earth it turned round and fell back.`, hint: `Push harder. ${plain(R.push / 1000, 3)} km a second is what Apollo used.` };
      case 'hit': return { what: `It fell onto the Moon at ${kms(T.speed)}. No brakes, no landing.`, hint: d.push < 3030 ? 'Push a little harder, so that it gets there just before the Moon and swings round behind it.' : 'Aim a little further ahead, one or two degrees. Then it passes in front of the Moon and swings round behind it.' };
      case 'miss': case 'flung': case 'wide': { const by = `${km(p!.d, 2)}`, after = T.end === 'flung' ? 'It left Earth for good and now goes round the Sun.' : T.end === 'wide' ? 'It is on a loop round Earth that takes many weeks. Nobody has air for that long.' : '';
        if (g!.dry) return { what: `The fuel ran out before the push was done. It got ${plain(g!.got / 1000, 3)} km a second faster, not ${plain(d.push / 1000, 3)}, and missed the Moon by ${by}.`, hint: !best && most > d.push ? lean || light : light };
        if (p!.ahead < 0) return { what: p!.d < 2e7 ? `It flew past just behind the moving Moon, ${by} away. The Moon pulled it along and made it faster. ${after}` : `The Moon had already gone by, ${by} further on. ${after}`.trim(), hint: d.push < 3030 ? 'Push a little harder, so that it gets there sooner.' : `Aim further ahead of the Moon${p!.d > 1.5e7 ? `, about ${plain(max(2, Math.round(p!.d / 6e6)), 2)} degrees` : ', a degree or two'}.` };
        return { what: p!.d < 2e7 && T.end !== 'miss' ? `It was too fast when it passed the Moon, ${by} away. ${after}` : `It came before the Moon was there, ${by} away. ${after}`.trim(), hint: d.push > 3065 ? `Push less. ${plain(R.push / 1000, 3)} km a second is what Apollo used.` : `Aim less far ahead of the Moon${p!.d > 1.5e7 ? `, about ${plain(max(2, Math.round(p!.d / 6e6)), 2)} degrees` : ', a degree or two'}.` }; }
      case 'steep': return { what: `It swung round behind the Moon, but on the way back it fell straight at Earth. The air would have stopped it far too hard. Setting that right takes ${plain(T.need, 2)} m a second, more than we allow it.`, hint: 'Aim a little less far ahead, half a degree at a time.' };
      case 'past': return { what: `It swung round behind the Moon, but on the way back it missed Earth by ${km(max(0, T.low), 2)}.`, hint: d.push < 3030 ? 'Push a little harder.' : 'Aim a little further ahead, half a degree at a time.' };
      case 'home': return { what: `It went round behind the Moon, ${km(p!.d, 2)} above the far side, and came home${!T.fix ? ' by itself' : T.need < 10 ? ` almost by itself. One push of ${plain(T.fix.v, 2)} m a second set it right` : `. But that took a push of ${plain(T.fix.v, 2)} m a second to set its way right`}.`, hint: p!.d > 8e6 ? 'Aim less far ahead to pass closer. A little too close, and it hits.' : T.need > 45 ? 'Try tenths of a degree. Some aims need a much smaller push.' : 'Now try more on top. Or aim a little less far ahead, and see it hit the Moon.' };
    }
  }
  words(at: number): Told {
    const T = this.T, R = T.R, c = T.climb, t = this.time(at), part = this.part(at), s = this.ship(max(0, t)), L = look(s), a = air(max(0, L.h)), q = 0.5 * a.d * L.over * L.over, r = hypot(s.x, s.y), felt = part === 'pad' ? 1 : s.push / s.m / G0, m = this.moon(t), D = hypot(s.x - m.x, s.y - m.y) - MOON_R, start = R.start + T.d.load - R.load, facts: Told['facts'] = [], f = (label: string, value: string, note?: string): void => { facts.push(note ? { label, value, note } : { label, value }); }; let now = '';
    const real = abs(R.load - T.d.load) < 300 && abs(T.d.lean - 66) < 0.6, asFlown = real && abs(T.d.push - R.push) < 0.6 && abs(T.d.aim - R.aim) < 0.06, drawn = 'The numbers are worked out in one flat plane, and the Moon really leaves that plane a little. The land is today’s. Fire and smoke have the right size, their shapes are made up.';
    if (part === 'pad') { now = `A Saturn V, ${plain(110.6, 3)} m tall. Nine of every ten kilograms on the pad are fuel.`; f('It weighs', tonnes(start), `As much as ${Math.round(start / 139e3)} big blue whales.`); f('On top', tonnes(T.d.load), `Only ${plain((T.d.load / start) * 100, 2)} of every 100 kg. All the rest is there to lift it.`); f('Its push', tonnes(liftOff(R) / G0), `Only ${plain((liftOff(R) / G0 / start - 1) * 100, 2)} in 100 more than its weight. So it rises slowly at first.`); }
    else if (part === 'first') {
      const over = T.end === 'air' && t > c.one.t; now = over ? 'The rocket has come apart. What is left falls towards the sea.' : t < 12 ? 'It rises straight up, slowly. In these ten seconds it burns 130 tonnes of fuel.' : t < (c.mach1.t || 60) ? (T.d.lean < 4 ? 'It goes straight up. That is the short way out of the air, but it gives no speed along the ground.' : 'Now it leans over a little. From here gravity itself bends its way.') : L.h < 16e3 ? 'It is faster than sound, and still in thick air. The air presses hardest here.' : L.h < 30e3 ? 'The air gets thin. The fire begins to spread, because less and less holds it together.' : 'The air is almost gone. The fire spreads wide, because nothing holds it together any more.';
      f('Height', L.h < 10 ? `${Math.round(max(0, L.h))} m` : km(L.h), L.h > 9.5e3 && L.h < 12.8e3 ? 'As high as airliners fly.' : undefined); if (t < 55) f('Speed over the ground', `${plain(L.over * 3.6, 2)} km an hour`); else f('Speed', kms(L.v), 'The turning Earth gave it 0.4 of that for nothing. Orbit needs 7.8.'); if (q > 900) f('The air presses with', `${plain(q / 9806.65, 2)} tonnes on a square metre`, `It breaks at ${plain(LIMIT / 9806.65, 2)}. That limit is our own, 1.4 times what Apollo 8 flew through.`); if (!over) { f('It pushes you down', felt < 0.02 ? 'not at all' : `${plain(felt, 2)} times your weight`, felt < 0.02 ? 'The engines are off, and you float.' : undefined); f('Left of the rocket', `${plain((s.m / start) * 100, 2)} of 100 kg`, `It burns ${plain(R.one.flow / 1000, 2)} tonnes a second.`); }
    } else if (part === 'upper') {
      const falls = s.wreck; now = falls ? 'It is not fast enough to stay up. It falls back.' : t < R.two.on + 40 ? 'The empty first stage drops off and falls into the sea. Five smaller engines take over. They burn hydrogen, and their flame is hard to see.' : t < R.two.sep ? (L.up > 300 ? 'It still climbs, but more and more of its push goes into speed along the ground.' : L.up > -60 ? (cos(s.way - atan2(s.x, s.y)) > 0.35 ? 'It hardly climbs any more. A part of its push only holds it up, the rest makes it faster along the ground.' : 'It hardly climbs any more. Nearly all the push goes into speed along the ground.') : 'It climbed higher than it needs. Now it sinks a little, while it gets faster along the ground.') : 'One last engine. It stops the moment the ship is fast enough to fall round Earth instead of down.';
      f('Height', km(max(0, L.h)), real && abs(t - c.one.t) < 25 ? 'The real one dropped its first stage at 66 km.' : undefined); f('Speed', kms(L.v), `It needs ${kms(circle(ORBIT))} to stay up.`); if (!falls) { f('It pushes you down', felt < 0.02 ? 'not at all' : `${plain(felt, 2)} times your weight`, felt < 0.02 ? 'The engines are off, and you float.' : undefined); f('Left of the rocket', `${plain((s.m / start) * 100, 2)} of 100 kg`); } f('From the pad', km(max(0, L.far)));
    } else if (part === 'orbit') { const can = reach(c, R); now = T.go ? 'It falls round Earth, once in an hour and a half. Everybody on board floats. It waits for the right moment.' : 'It falls round Earth, once in an hour and a half. The tanks are empty.'; f('Height', km(L.h), 'If Earth were an apple, this would be one millimetre above its skin.'); f('Speed', kms(L.v), 'From one side of a city to the other in three seconds.'); f('Fuel left', tonnes(c.fuel), `Enough to get ${plain(can / 1000, 3)} km a second faster. You want ${plain(T.d.push / 1000, 3)}.`); f('Lift-off to orbit', `${plain((c.three!.t) / 60, 3)} minutes`); }
    else if (part === 'burn') { now = 'The third stage lights again. The ship must point at a place where nothing is yet: the Moon gets there in three days.'; f('Speed', kms(L.v), `It wants ${kms(T.go!.from + T.d.push)}.`); f('Height', km(L.h)); f('Aimed', `${plain(T.d.aim, 3)}° ahead of the Moon`, 'One degree is 6,600 km out there, almost twice the width of the Moon.'); f('It pushes you down', felt < 0.02 ? 'not at all' : `${plain(felt, 2)} times your weight`, felt < 0.02 ? 'The engines are off, and you float.' : undefined); }
    else if (part === 'way' || part === 'moon' || part === 'back') {
      const p = T.pass!, slow = r > 2.4e8; now = part === 'way' ? (T.end === 'short' && t > T.top.t ? 'It has turned round. Earth pulls it back.' : slow ? 'Earth has pulled at it all the way. Now it is only a little faster than a rifle bullet, and still climbing.' : 'The engine is off. It climbs like a ball that was thrown, and gets slower all the time.') : part === 'moon' ? (T.end === 'short' && this.near > 0.75 ? 'Its speed is used up. Here it turns round and falls back.' : T.end === 'hit' ? 'The Moon pulls it in. Nothing can stop it any more.' : p.d > 3e7 ? 'The Moon is far away. It hardly bends the path.' : p.dark && t >= p.dark[0] && t <= p.dark[1] ? 'It is behind the Moon. Nobody on Earth can hear it.' : t < p.t ? 'The Moon pulls it in, and it gets faster.' : T.end === 'home' || T.end === 'steep' || T.end === 'past' ? 'The Moon has bent its path right round. Now it flies back towards Earth.' : p.ahead < 0 ? 'The Moon has pulled it along and made it faster.' : 'The Moon has bent its path, but not far enough round to send it home.') : T.end === 'home' ? 'It falls home. Every hour it gets faster.' : T.end === 'steep' || T.end === 'past' || T.end === 'short' ? 'It falls back towards Earth.' : 'It moves away. Nothing on board can bring it back.';
      f('From Earth', km(max(0, r - GROUND), 3), r > 3e7 ? `Light needs ${plain(r / 299_792_458, 2)} ${plain(r / 299_792_458, 2) === '1' ? 'second' : 'seconds'}.` : undefined); f('From the Moon', km(max(0, D), 3)); f('Speed', kms(L.v), part === 'way' ? `It started with ${kms(T.go!.to)}.` : 'As seen from Earth.'); if (part === 'moon' && p.d < 3e7) f('Nearest point', T.end === 'hit' ? 'below the ground' : `${km(p.d, 2)} above it`, asFlown && R.id === 'apollo8' ? 'The real one was on its way to 848 km, until it steered closer.' : undefined); if (part === 'way' && T.end !== 'short') f('To the Moon', hours(max(0, p.t - t)));
    } else {
      const res = this.result(); now = `${res.what} ${res.hint}`; const g = T.go, p = T.pass; if (T.end === 'home') { f('The whole flight', hours(T.over), R.id === 'apollo8' ? 'Apollo 8 took 6.1 days, with ten turns round the Moon.' : 'Apollo 11 took 8.1 days, with the landing.'); f('Behind the Moon', `${km(p!.d, 2)} above the ground`, p!.dark && p!.dark[1] > p!.dark[0] ? `Without radio for ${hours(p!.dark[1] - p!.dark[0])}.` : undefined); f('Correction on the way', `${plain(T.need, 2)} m a second`, T.need < 2 ? 'Walking pace, after a third of a million kilometres.' : `We allow it ${MEND}. Apollo 13 used 262.`); f('It meets the air at', kms(T.speed), 'The heat shield takes all of that away.'); }
      else { if (T.end === 'air') f('The air pressed with', `${plain(c.press.q / 9806.65, 2)} tonnes on a square metre`, 'The limit is our own, 1.4 times what Apollo 8 flew through.'); f('Highest speed', kms(max(look(c.path.at(c.path.to)).v, g?.to ?? 0)), g ? undefined : `Orbit needs ${kms(circle(ORBIT))}.`); f('Furthest from Earth', km(max(0, T.top.r - GROUND), 3), T.end === 'flung' ? 'After two weeks. It goes on and on.' : undefined); if (p && T.end !== 'short') f('Nearest to the Moon', T.end === 'hit' ? 'it hit' : km(p.d, 2), T.end === 'flung' && p.ahead < 0 && p.d < 1e7 ? 'The empty third stage of Apollo 8 was thrown out like this, 1,260 km above the Moon. It goes round the Sun.' : undefined); if (T.climb.orbit) f('Fuel left in orbit', tonnes(c.fuel), `Enough for ${plain(reach(c, R) / 1000, 3)} km a second. The Moon takes about ${plain(R.push / 1000, 3)}.`); }
      f('How it is worked out', 'step by step, with real numbers', drawn);
    }
    return { clock: clock(min(t, T.over)), now, sure: 'predicted', basis: `Worked out from the real push, weight and fuel of ${R.name}. ${asFlown ? 'Each stage ends within 3 in 100 of the real flight.' : real ? 'Up to orbit it is within 3 in 100 of the real flight. The rest is yours.' : 'You changed it, so no real flight checks it.'}`, facts };
  }
}
