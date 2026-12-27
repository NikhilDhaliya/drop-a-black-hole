// Throwing a body by hand: how fast it goes, and where gravity would take it. No screen in here.
// The hand cannot be taken as it is: at the page's usual pace of time a planet creeps, and any real movement of a hand would be thousands of km/s.
// So the hand is measured against the speed that keeps a body circling there: 600 pixels a second is just that, 850 is enough to leave for good.
import { GM, type Body, type V3 } from '../types.ts';

const CIRCLE = 600, LEAST = 90, MOST = 3; // pixels a second for a circle; slower than this is no throw; at most so many times the speed of a circle
const LIGHT = 63_241.077; // AU a year
export const KMS = 4.740470446; // km/s in one AU a year

const len = (v: V3): number => Math.hypot(v[0], v[1], v[2]);
/** The speed a hand gives, AU a year, seen from `c`. `hand`: which way it moves; `px`: how fast, pixels a second. Null: it only put the body down. */
export function thrown(b: Body, c: Body, hand: V3, px: number, gravity = 1): V3 | null {
  const l = len(hand); if (!(px >= LEAST) || !(l > 0)) return null; const d = Math.max(1e-9, Math.hypot(b.pos[0] - c.pos[0], b.pos[1] - c.pos[1], b.pos[2] - c.pos[2]));
  const v = Math.min(0.3 * LIGHT, Math.min(MOST, px / CIRCLE) * Math.sqrt((GM * gravity * (b.m + c.m)) / d)); return [(hand[0] / l) * v, (hand[1] / l) * v, (hand[2] / l) * v];
}
/** Years for one circle where the body is now. */
export const lapOf = (b: Body, c: Body, gravity = 1): number => 2 * Math.PI * Math.sqrt(Math.hypot(b.pos[0] - c.pos[0], b.pos[1] - c.pos[1], b.pos[2] - c.pos[2]) ** 3 / (GM * gravity * (b.m + c.m)));

export interface Way { /** x, y, z in AU, seen from `c` where it stands now */ points: Float64Array; n: number; /** 'close': it passes something heavy so closely that the least change of the throw decides what follows; the line ends there */ end: 'hits' | 'close' | 'leaves' | 'stays'; by?: Body; /** years */ after: number }
/** Where a body goes if it is let go now with the speed `v` seen from `c`. Everything that is heavy pulls and moves; moons are left out. For a line on the
 *  screen: Newton's gravity in at most `most` steps, short where bodies pass close. */
export function wayOf(all: Body[], b: Body, c: Body, v: V3, gravity = 1, years = 1.6 * lapOf(b, c, gravity), most = 700, out = new Float64Array(3 * 240)): Way {
  const list = [b, ...all.filter((q) => q !== b && (q === c || (q.kind !== 'moon' && q.m > 1e-8)))], n = list.length, C = list.indexOf(c), p = new Float64Array(3 * n), w = new Float64Array(3 * n), a = new Float64Array(3 * n), mu = list.map((q) => GM * gravity * q.m);
  list.forEach((q, i) => { for (let k = 0; k < 3; k++) { p[3 * i + k] = q.pos[k] - c.pos[k]; w[3 * i + k] = q.vel[k] - c.vel[k]; } }); for (let k = 0; k < 3; k++) w[k] = v[k];
  const start = Math.hypot(p[0] - p[3 * C], p[1] - p[3 * C + 1], p[2] - p[3 * C + 2]), risky = list.map((q, j) => (j !== C && j > 0 && q.m > 1e-3 * c.m ? 0.03 * start * Math.min(1, Math.sqrt(q.m / c.m)) : 0));
  let quick = 0, hit = -1, edge = -1; // how fast the strongest pull changes, 1/years, whoever feels it: the star itself may swing past a hole; whom it touches; whom it all but touches
  const pull = (): void => { a.fill(0); quick = 0; for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) { const x = p[3 * j] - p[3 * i], y = p[3 * j + 1] - p[3 * i + 1], z = p[3 * j + 2] - p[3 * i + 2], q = x * x + y * y + z * z, d = Math.sqrt(q), f = 1 / Math.max(q * d, 1e-30);
    a[3 * i] += mu[j] * f * x; a[3 * i + 1] += mu[j] * f * y; a[3 * i + 2] += mu[j] * f * z; a[3 * j] -= mu[i] * f * x; a[3 * j + 1] -= mu[i] * f * y; a[3 * j + 2] -= mu[i] * f * z; quick = Math.max(quick, Math.sqrt((mu[i] + mu[j]) * f)); if (i === 0) { if (d < list[j].r + b.r) hit = j; else if (d < risky[j]) edge = j; } } };
  const room = Math.floor(out.length / 3); let m = 0, t = 0, last = 0; const note = (): void => { if (m < room) { for (let k = 0; k < 3; k++) out[3 * m + k] = p[k] - p[3 * C + k]; m++; } };
  pull(); note(); const every = years / (room - 2);
  for (let s = 0; s < most && t < years; s++) {
    const h = Math.min(years / 160, 0.045 / Math.max(quick, 1e-12), years - t + 1e-15); for (let i = 0; i < 3 * n; i++) { w[i] += (h / 2) * a[i]; p[i] += h * w[i]; } pull(); for (let i = 0; i < 3 * n; i++) w[i] += (h / 2) * a[i]; t += h;
    if (hit > 0) { note(); return { points: out, n: m, end: 'hits', by: list[hit], after: t }; } if (edge > 0) { note(); return { points: out, n: m, end: 'close', by: list[edge], after: t }; } if (t - last >= every) { note(); last = t; }
  }
  const rel = (q: Float64Array): V3 => [q[0] - q[3 * C], q[1] - q[3 * C + 1], q[2] - q[3 * C + 2]], d = len(rel(p)), u = len(rel(w)), free = (u * u) / 2 - (mu[0] + mu[C]) / d > 0;
  return { points: out, n: m, end: free && d > start ? 'leaves' : 'stays', after: t };
}
