// The camera of an event, so that nobody has to turn it by hand. It is told who matters at this moment and from which side to look; it works
// out where to stand so that all of them are wholly in the free part of the screen, and glides there. As they move, it goes along.
import type { V3 } from './types.ts';

/** Something that must be in the picture: `r` is how much room it gets round its middle. */
export interface Subject { pos: V3; r: number }
/** Half the free picture, as the tangent of the angle from its middle. */
export interface Lens { x: number; y: number }
export interface View { at: V3; dist: number; yaw: number; pitch: number }
/** The first of `who` is the one we look at. `anchor`: the place the camera travels with. `least`: never closer than this. `quick`: seconds a
 *  change of view takes, about. `from`, `swing`: a first picture comes in from farther out (e to this power) and from this much to the side. */
export interface Shot { cut: string; who: Subject[]; anchor: V3; yaw: number; pitch: number; least?: number; quick?: number; from?: number; swing?: number }

const dot = (a: V3, b: V3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const minus = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const near = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));

/** From what we look at to the camera, and the picture's right and up, for this turn and height (the planets' plane is x, y). */
export function axes(yaw: number, pitch: number): { back: V3; right: V3; up: V3 } {
  const s = Math.sin(yaw), c = Math.cos(yaw), sp = Math.sin(pitch), cp = Math.cos(pitch);
  return { back: [s * cp, -c * cp, sp], right: [c, s, 0], up: [-s * sp, c * sp, cp] };
}

/** The nearest place from which all of them fit, seen from this side. Exact, for any depth: each ball sets a limit on each edge of the picture. */
export function fitAll(who: Subject[], yaw: number, pitch: number, lens: Lens): View {
  const { back, right, up } = axes(yaw, pitch), o = who[0].pos;
  const side = (axis: V3, l: number): { from: number; mid: number } => {
    let hi = -Infinity, lo = Infinity; const k = Math.sqrt(1 + l * l); // a ball touches the edge of the picture a little before its middle's distance says so
    for (const q of who) { const d = minus(q.pos, o), a = dot(d, axis), c = dot(d, back); hi = Math.max(hi, a + q.r * k + l * c); lo = Math.min(lo, a - q.r * k - l * c); }
    return { from: (hi - lo) / (2 * l), mid: (hi + lo) / 2 };
  };
  const x = side(right, lens.x), y = side(up, lens.y); let from = Math.max(x.from, y.from);
  for (const q of who) from = Math.max(from, dot(minus(q.pos, o), back) + q.r * 1.05); // never inside anything
  // The point we look at lies as deep as the first of them: distances on the screen are told for that one.
  return { at: [0, 1, 2].map((i) => o[i] + right[i] * x.mid + up[i] * y.mid) as V3, dist: from, yaw, pitch };
}

/** Stand behind `a` and look past it at `b`, `aside` radians off the line between them, `above` radians over it. */
export function past(a: V3, b: V3, aside: number, above: number): { yaw: number; pitch: number } {
  const d = minus(a, b), flat = Math.hypot(d[0], d[1]); return { yaw: Math.atan2(d[0], -d[1]) + aside, pitch: Math.max(-1.4, Math.min(1.4, Math.atan2(d[2], flat) + above)) };
}
/** Stand beside the line from `a` to `b`, so that the way between them lies across the picture. */
export const across = (a: V3, b: V3, above: number, other = false): { yaw: number; pitch: number } => { const d = minus(b, a); return { yaw: Math.atan2(d[1], d[0]) + (other ? Math.PI : 0), pitch: above }; };

/** The same view, moved sideways, and back if need be, just as far as it takes to have this one wholly in the picture. */
export function holding(q: Subject, v: View, lens: Lens): View {
  const { back, right, up } = axes(v.yaw, v.pitch), d = minus(q.pos, v.at), l0 = Math.min(lens.x, lens.y), deep = dot(d, back), z = Math.max(v.dist - deep, (q.r * Math.sqrt(1 + l0 * l0)) / l0), at: V3 = [...v.at];
  for (const [axis, l] of [[right, lens.x], [up, lens.y]] as [V3, number][]) { const a = dot(d, axis), room = Math.max(0, l * z - q.r * Math.sqrt(1 + l * l)), over = Math.sign(a) * Math.max(0, Math.abs(a) - room); for (let i = 0; i < 3; i++) at[i] += axis[i] * over; }
  return { ...v, at, dist: z + deep };
}

/** A change of view on its way: 1 at the start, 0 when it is over; it never swings over. While nothing changes there is none, so that
 *  whoever moves is followed without lagging behind. */
class Way {
  x = 0; v = 0;
  fade(seconds: number, dt: number): number { const w = 4 / seconds, k = Math.exp(-w * dt), j = (this.v + w * this.x) * dt; this.v = (this.v - w * j) * k; return (this.x = (this.x + j) * k); }
}

export class Director {
  private cut = ''; private was: { dist: number; off: V3 } | null = null; private last: View | null = null; private way = new Way(); private kept = false; private r = 0; private room = 0; // of the one we look at: the room it had before, and has now
  private from = { yaw: 0, pitch: 0, dist: 0, off: [0, 0, 0] as V3 }; // the old view as seen from the new one
  get on(): boolean { return !!this.was; }
  /** Go on from this view, which somebody else has chosen. */
  adopt(v: View): void { this.last = v; this.was = { dist: 0, off: [0, 0, 0] }; this.cut = ''; this.way.x = 1; this.way.v = 0; this.kept = false; this.room = 0; }
  stop(): void { this.was = this.last = null; this.way.x = this.way.v = 0; }
  /** The next picture. `shot.cut` names it: with another name the camera glides from the old view to the new one. */
  next(s: Shot, lens: Lens, dt: number): View {
    const v = fitAll(s.who, s.yaw, s.pitch, lens), dist = Math.log(Math.max(v.dist, s.least ?? 0)), size = Math.exp(dist), off = minus(v.at, s.anchor).map((x) => x / size) as V3, was = this.was;
    if (!was) { this.from = { yaw: s.swing ?? 0, pitch: 0, dist: s.from ?? 0, off: [0, 0, 0] }; this.way.x = 1; this.way.v = 0; }
    else if (s.cut !== this.cut || Math.abs(dist - was.dist) > 0.06 || Math.hypot(...minus(off, was.off)) > 0.06) {
      const l = this.last!, o = minus(l.at, v.at); this.from = { yaw: near(l.yaw - s.yaw), pitch: l.pitch - s.pitch, dist: Math.log(l.dist) - dist, off: o.map((x) => x / size) as V3 }; this.way.v = Math.min(0, this.way.v) * 0.5; this.way.x = 1;
    }
    const fresh = !was || s.cut !== this.cut; this.was = { dist, off }; this.cut = s.cut;
    // From the old middle to the new one in step with the distance: going out, the camera first backs off and then moves over; going in, it
    // moves over while it is still far away. So neither of the two is ever lost on the way.
    const x = this.way.fade(s.quick ?? 3, Math.min(dt, 0.05)), f = this.from, far = Math.exp(dist + f.dist * x), part = Math.abs(f.dist) < 0.02 ? x : (Math.exp(f.dist * x) - 1) / (Math.exp(f.dist) - 1);
    const view: View = { yaw: s.yaw + f.yaw * x, pitch: Math.max(-1.5, Math.min(1.5, s.pitch + f.pitch * x)), dist: far, at: off.map((o, i) => s.anchor[i] + (o + f.off[i] * part) * size) as V3 };
    // Whom we look at does not leave the picture again once it is there. One that is not there yet is not dragged in.
    const me = s.who[0]; if (fresh) this.r = this.last ? Math.min(this.room, me.r) : me.r; const own = { pos: me.pos, r: me.r + (this.r - me.r) * x }; this.room = own.r;
    this.kept = (this.kept && !fresh) || inside(own, fresh && this.last ? this.last : view, { x: lens.x * 1.02, y: lens.y * 1.02 }); return (this.last = this.kept ? holding(own, view, lens) : view);
  }
}
/** Whether a ball is wholly inside the picture. For tests and for checks on the page. */
export function inside(q: Subject, v: View, lens: Lens): boolean {
  const { back, right, up } = axes(v.yaw, v.pitch), d = minus(q.pos, v.at), z = v.dist - dot(d, back); if (z <= 0) return false;
  const edge = (axis: V3, l: number): boolean => Math.abs(dot(d, axis)) + q.r * Math.sqrt(1 + l * l) <= l * z * (1 + 1e-9); return edge(right, lens.x) && edge(up, lens.y);
}
