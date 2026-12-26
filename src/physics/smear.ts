// Planets that go round faster than an eye can follow. In dim light the eye adds up what it gets in about a tenth of a second (Bloch's law, rods:
// Kalloniatis and Luu, Webvision, "Temporal Resolution"). What goes round once in that time is seen as an even ring, what goes round half of it as half
// a ring. So a planet becomes an arc and then a ring as time runs faster, the inner ones first. Its name needs a place to stand: it slows down on the
// way and stays at one point of the ring.
import { GM, type Body, type V3 } from '../types.ts';

export const EYE = 0.1; // seconds
const TAU = 2 * Math.PI, { sqrt, hypot, sin, cos, atan2, abs } = Math;
const wrap = (a: number): number => a - TAU * Math.round(a / TAU);
const smooth = (a: number, b: number, x: number): number => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const less = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a: V3, b: V3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const along = (a: V3, k: number): V3 => [a[0] * k, a[1] * k, a[2] * k];

/** The ellipse a body is on. P points to where it is nearest, Q is a quarter turn ahead; turn: where P stands in the plane, so that angles count from
 *  one fixed direction even for a circle, which has no nearest point. */
interface Path { a: number; e: number; w: number; n: number; P: V3; Q: V3; turn: number; mean: number }
export function pathOf(r: V3, v: V3, mu: number): Path | null {
  const R = hypot(...r), v2 = dot(v, v), a = 1 / (2 / R - v2 / mu); if (!(a > 0) || !Number.isFinite(a) || !(mu > 0)) return null;
  const h = cross(r, v), H = hypot(...h); if (!(H > 0)) return null; const rv = dot(r, v);
  const ev = r.map((x, i) => ((v2 - mu / R) * x - rv * v[i]) / mu) as V3, e = hypot(...ev); if (!(e < 1)) return null;
  const P = e > 1e-9 ? along(ev, 1 / e) : along(r, 1 / R), up = along(h, 1 / H), Q = cross(up, P), w = sqrt(1 - e * e);
  const flat: V3 = less([1, 0, 0], along(up, up[0])), F = hypot(...flat), X = F > 1e-6 ? along(flat, 1 / F) : ([0, 1, 0] as V3), Y = cross(up, X);
  const E = atan2(dot(r, Q) / (a * w), dot(r, P) / a + e);
  return { a, e, w, n: sqrt(mu / a ** 3), P, Q, turn: atan2(dot(P, Y), dot(P, X)), mean: E - e * sin(E) };
}
/** Place and speed on the ellipse at a mean anomaly. */
export function onPath(p: Path, mean: number): { r: V3; v: V3 } {
  const M = wrap(mean); let E = p.e < 0.8 ? M + p.e * sin(M) : Math.sign(M || 1) * Math.PI;
  for (let i = 0; i < 40; i++) { const d = (E - p.e * sin(E) - M) / (1 - p.e * cos(E)); E -= d; if (abs(d) < 1e-14) break; }
  const c = cos(E), s = sin(E), k = (p.a * p.n) / (1 - p.e * c), x = p.a * (c - p.e), y = p.a * p.w * s, u = -k * s, t = k * p.w * c;
  return { r: [0, 1, 2].map((i) => x * p.P[i] + y * p.Q[i]) as V3, v: [0, 1, 2].map((i) => u * p.P[i] + t * p.Q[i]) as V3 };
}

const circles = (b: Body): boolean => b.kind === 'planet' || b.kind === 'moon';
/** What a planet goes round: the star, or the common middle of the stars that are nearer to it than the planet is. */
function middle(star: Body, b: Body, all: Body[]): Body {
  const way = (o: Body): number => hypot(...less(o.pos, star.pos)); const near = all.filter((o) => o === star || (o !== b && o.m > 0.01 * star.m && way(o) < way(b))); if (near.length < 2) return star;
  const m = near.reduce((q, o) => q + o.m, 0), mid = (q: 'pos' | 'vel'): V3 => [0, 1, 2].map((i) => near.reduce((t, o) => t + o[q][i] * o.m, 0) / m) as V3; return { ...star, m, pos: mid('pos'), vel: mid('vel') };
}

/** One body: how much of its round the eye sees at once (1 and more: all of it), and how often it goes round in a second. */
export interface Smear { part: number; turns: number }
export class Smears {
  /** Only bodies that are drawn as more than a point. */
  readonly now = new Map<string, Smear>();
  private readonly at = new Map<string, number>(); // where the names stand, as a mean longitude
  private readonly part = new Map<string, number>();
  clear(): void { this.now.clear(); this.at.clear(); this.part.clear(); }

  /** Where to draw each body. `rate`: years a second; `keep`: the true places count (dates), so a planet goes back to its own when time slows down. Without
   *  it a planet goes on from where its name stood: after millions of years nobody knows where it is. Bodies slow enough to follow come back untouched. */
  update(bodies: Body[], rate: number, dt: number, keep: boolean, gravity = 1): Body[] {
    this.now.clear(); const star = bodies.filter((b) => !circles(b)).sort((a, b) => b.m - a.m)[0]; if (!star) return bodies;
    const moved = new Map<string, Body>();
    for (const b of [...bodies.filter((q) => q.kind === 'planet'), ...bodies.filter((q) => q.kind === 'moon')]) {
      const host = b.kind === 'moon' && b.parent ? bodies.find((q) => q.id === b.parent) : undefined, about = host ?? middle(star, b, bodies);
      const p = pathOf(less(b.pos, about.pos), less(b.vel, about.vel), GM * gravity * (about.m + b.m)), to = (host && moved.get(host.id)) ?? about;
      const put = (r: V3, v: V3): void => void moved.set(b.id, { ...b, pos: [0, 1, 2].map((i) => to.pos[i] + r[i]) as V3, vel: [0, 1, 2].map((i) => to.vel[i] + v[i]) as V3 });
      if (!p) { this.at.delete(b.id); this.part.delete(b.id); if (to !== about) put(less(b.pos, about.pos), less(b.vel, about.vel)); continue; }
      const turns = (rate * p.n) / TAU, aim = Math.min(turns * EYE, 1.2), was = this.part.get(b.id) ?? aim, part = abs(aim - was) < 1e-4 ? aim : was + (aim - was) * (1 - Math.exp(-dt * 5)); this.part.set(b.id, part);
      if (part > 0.02) this.now.set(b.id, { part, turns });
      const calm = smooth(0.35, 1, part), real = p.mean + p.turn; let at = this.at.get(b.id);
      if (at === undefined && calm > 0) at = real;
      else if (at !== undefined) {
        at += p.n * rate * dt * (1 - calm);
        if (keep && calm < 1) { const off = wrap(real - at); at = calm === 0 && abs(off) < 0.002 ? undefined : at + off * (1 - Math.exp(-dt * 6)) * (1 - calm); }
      }
      if (at === undefined) { this.at.delete(b.id); if (to !== about) put(less(b.pos, about.pos), less(b.vel, about.vel)); continue; }
      this.at.set(b.id, (at = wrap(at))); const s = onPath(p, at - p.turn); put(s.r, s.v);
    }
    if (!moved.size) return bodies;
    // The star swings round the common middle once for every round of a heavy planet. With the planets standing still it stands still too.
    const out = bodies.map((b) => moved.get(b.id) ?? b), all = bodies.reduce((q, b) => q + b.m, 0); const d = [0, 1, 2].map((i) => out.reduce((q, b, k) => q + (bodies[k].pos[i] - b.pos[i]) * b.m, 0) / all) as V3;
    return out.map((b) => ({ ...b, pos: [b.pos[0] + d[0], b.pos[1] + d[1], b.pos[2] + d[2]] as V3 }));
  }
}
