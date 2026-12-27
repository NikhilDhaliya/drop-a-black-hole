// Where every heavy body was at every moment of an experiment, so that the graphics chip can work out what they did to millions of asteroids (src/scene/swarm.ts),
// also a second time, after the visitor has gone back. No screen in here.
// Between two moments that are kept a body goes along the cubic curve that fits place and speed at both ends (Hermite). A moment is dropped only when that curve still finds it.
import { GM, type Body, type V3 } from '../types.ts';

const W = 9; // numbers for one body: place, speed, pull (AU^3/yr^2), size and horizon (AU)
interface Row { t: number; ids: string[]; d: Float64Array; /** how far everything has been shifted at once up to here, and how fast it goes on */ x: V3; v: V3; /** the page's own number for x at that moment */ own: V3 }
type Frame = { x: V3; v: V3 }; const REST: Frame = { x: [0, 0, 0], v: [0, 0, 0] };
const same = (a: Row, b: Row): boolean => a.ids.length === b.ids.length && a.ids.every((id, i) => id === b.ids[i]);

/** Place of a body between rows `a` and `b`, `s` from 0 to 1. Moved by hand it has no speed that fits: then along a straight line. */
function between(a: Row, b: Row, i: number, j: number, s: number, out: Float64Array): void {
  const h = b.t - a.t, A = a.d, B = b.d, o = i * W, q = j * W; let off = 0, way = 0;
  for (let k = 0; k < 3; k++) { const x = B[q + k] - A[o + k]; off += Math.abs(x - ((A[o + 3 + k] + B[q + 3 + k]) / 2) * h); way += Math.abs(x); }
  const line = off > 0.25 * way + 1e-9, s2 = s * s, s3 = s2 * s, u = 2 * s3 - 3 * s2 + 1, v = (s3 - 2 * s2 + s) * h, w = (s3 - s2) * h;
  for (let k = 0; k < 3; k++) out[k] = line ? A[o + k] + (B[q + k] - A[o + k]) * s : u * A[o + k] + v * A[o + 3 + k] + (1 - u) * B[q + k] + w * B[q + 3 + k];
}

export class Pulls {
  private rows: Row[] = []; private loose: Row[] = []; // loose: dropped since the last moment that is kept for good
  private readonly tmp = new Float64Array(3);
  private readonly most: number; private readonly tol: number; // rows at most; how far off a dropped moment may be found, AU
  constructor(most = 24_000, tol = 1e-5) { this.most = most; this.tol = tol; }
  get from(): number { return this.rows[0]?.t ?? 0; }
  get to(): number { return this.rows[this.rows.length - 1]?.t ?? 0; }
  get size(): number { return this.rows.length; }

  /** A new experiment. */
  start(t: number, bodies: readonly Body[], horizon: (m: number) => number, gravity = 1, frame: Frame = REST): void { this.rows = []; this.loose = []; this.note(t, bodies, horizon, gravity, frame); }
  /** Something is changed at `t`: what was noted after it did not happen. */
  cut(t: number): void { while (this.rows.length > 1 && this.rows[this.rows.length - 1].t > t) this.rows.pop(); this.loose = []; }
  /** Moments that are known already (a second look) are left as they are. */
  note(t: number, bodies: readonly Body[], horizon: (m: number) => number, gravity = 1, frame: Frame = REST): void {
    const R = this.rows, last = R[R.length - 1]; if (last && t < last.t) return;
    const heavy = bodies.filter((b) => b.kind !== 'moon' && b.m > 1e-8).sort((a, b) => b.m - a.m).slice(0, 14).sort((a, b) => (a.id < b.id ? -1 : 1)), d = new Float64Array(heavy.length * W);
    heavy.forEach((b, i) => { d.set(b.pos, i * W); d.set(b.vel, i * W + 3); d[i * W + 6] = GM * gravity * b.m; d[i * W + 7] = b.r; d[i * W + 8] = b.kind === 'hole' ? horizon(b.m) : 0; });
    const e: Row = { t, ids: heavy.map((b) => b.id), d, x: last ? [0, 1, 2].map((k) => last.x[k] + last.v[k] * (t - last.t) + frame.x[k] - last.own[k]) as V3 : [0, 0, 0], v: last ? [0, 1, 2].map((k) => frame.v[k] - this.v0[k]) as V3 : [0, 0, 0], own: frame.x }; if (!last) this.v0 = frame.v; if (!last) { R.push(e); return; }
    if (t === last.t) { if (same(last, e) && last.d.every((x, i) => x === d[i]) && last.v.every((x, i) => x === e.v[i]) && last.x.every((x, i) => x === e.x[i])) return; if (R.length > 1 && R[R.length - 2].t === t) R[R.length - 1] = e; else R.push(e); this.loose = []; return; }
    const a = R[R.length - 2]; if (a && a.t < last.t && this.loose.length < 10 && same(a, e) && [...this.loose, last].every((q) => this.finds(a, e, q))) { this.loose.push(last); R[R.length - 1] = e; return; }
    R.push(e); this.loose = []; if (R.length > this.most) this.rows = R.filter((r, i) => i % 2 === 0 || i > R.length / 2 || r.t === R[i - 1].t || r.t === R[i + 1]?.t);
  }
  private finds(a: Row, b: Row, q: Row): boolean {
    if (!same(a, q) || [0, 1, 2].some((k) => a.v[k] !== q.v[k] || a.v[k] !== b.v[k] || Math.abs(a.x[k] + a.v[k] * (b.t - a.t) - b.x[k]) > 1e-9)) return false; const s = (q.t - a.t) / (b.t - a.t);
    for (let i = 0; i < q.ids.length; i++) { const o = i * W; if (q.d[o + 6] !== a.d[o + 6] || b.d[o + 6] !== a.d[o + 6]) return false; between(a, b, i, i, s, this.tmp); for (let k = 0; k < 3; k++) if (Math.abs(this.tmp[k] - q.d[o + k]) > this.tol) return false; }
    return true;
  }
  private v0: V3 = [0, 0, 0];
  /** How far everything has been shifted at once up to `t`, since the experiment began. */
  shifted(t: number): V3 { const r = this.rows[this.at(t)]; return r ? [r.x[0] + r.v[0] * (t - r.t), r.x[1] + r.v[1] * (t - r.t), r.x[2] + r.v[2] * (t - r.t)] : [0, 0, 0]; }
  /** One body at `t`: its place, speed (AU a year), pull and size; null if it is not there. At the very moment it is taken away: as it was just before. */
  where(id: string, t: number): { x: V3; v: V3; mu: number; r: number } | null {
    const R = this.rows, i = this.still(id, t), a = R[i], p = a ? a.ids.indexOf(id) : -1; if (p < 0) return null; const b = R[i + 1], q = b ? b.ids.indexOf(id) : -1, o = p * W, h = t - a.t, x: V3 = [0, 0, 0], v: V3 = [0, 0, 0];
    if (b && q >= 0 && b.t > a.t && h > 0) { const s = h / (b.t - a.t); between(a, b, p, q, s, this.tmp); for (let k = 0; k < 3; k++) { x[k] = this.tmp[k]; v[k] = a.d[o + 3 + k] * (1 - s) + b.d[q * W + 3 + k] * s; } } else for (let k = 0; k < 3; k++) { v[k] = a.d[o + 3 + k]; x[k] = a.d[o + k] + v[k] * h; }
    return { x, v, mu: a.d[o + 6], r: a.d[o + 7] };
  }
  /** The last moment that is known at which this body is still there, from `t` on; Infinity if it is there to the end. */
  last(id: string, t: number): number { const R = this.rows; for (let i = this.at(t); i < R.length; i++) if (!R[i].ids.includes(id)) return i ? R[i - 1].t : -Infinity; return Infinity; }
  /** What pulls at the surroundings of `id` between two moments: for each other body its pull over the cube of the least distance, 1/yr^2. */
  tides(id: string, ta: number, tb: number): Map<string, number> { const out = new Map<string, number>(), R = this.rows; for (let i = this.still(id, ta); i < R.length && (R[i].t < tb || R[i].t === ta); i++) this.tide(id, i, out); return out; }
  private tide(id: string, i: number, out: Map<string, number>): number {
    const a = this.rows[i], b = this.rows[i + 1], p = a.ids.indexOf(id) * W; let all = 0; if (p < 0) return 0; const q = b && b.t > a.t ? b.ids.indexOf(id) * W : -1;
    a.ids.forEach((other, j) => { const o = j * W, n = q < 0 ? -1 : b.ids.indexOf(other) * W; if (o === p) return; let xx = 0, xw = 0, ww = 0; // the way from one row to the next is taken as a straight line
      for (let k = 0; k < 3; k++) { const x = a.d[o + k] - a.d[p + k], w = n < 0 ? 0 : b.d[n + k] - b.d[q + k] - x; xx += x * x; xw += x * w; ww += w * w; } const s = ww > 0 ? Math.min(1, Math.max(0, -xw / ww)) : 0, d = Math.sqrt(Math.max(1e-24, xx + s * (2 * xw + s * ww))), g = a.d[o + 6] / d ** 3; all += g; if (g > (out.get(other) ?? 0)) out.set(other, g); });
    return all;
  }
  /** What pulls at the surroundings of the place `x` at `t`, the hardest first: its pull over the cube of the distance (`least` AU at least), 1/yr^2. Only what is still there a moment later. */
  round(x: V3, t: number, least = 1e-9): [string, number][] { const a = this.rows[this.at(t)]; return a.ids.map((id, j): [string, number] => { const o = j * W; return [id, a.d[o + 6] / Math.max(least, Math.hypot(...x.map((c, k) => a.d[o + k] + a.d[o + 3 + k] * (t - a.t) - c))) ** 3]; }).filter(([id]) => this.last(id, t) > t).sort((p, q) => q[1] - p[1]); }
  /** The first moment from `ta` to `tb` at which all others together pull harder at the surroundings of `id` than `least` (1/yr^2), or at which its own pull is no longer `mu`; Infinity if there is none. */
  stirred(id: string, ta: number, tb: number, least: number, mu = 0): number {
    const R = this.rows, none = new Map<string, number>(); for (let i = this.at(ta); i < R.length && (R[i].t < tb || R[i].t === ta); i++) { const p = R[i].ids.indexOf(id); if (p < 0 || (mu && Math.abs(R[i].d[p * W + 6] / mu - 1) > 1e-3) || this.tide(id, i, none) > least) return Math.max(ta, R[i].t); } return Infinity;
  }
  /** The next moment after `t` at which something jumps, or Infinity. */
  jump(t: number): number { const R = this.rows; for (let i = this.at(t) + 1; i < R.length - 1; i++) if (R[i].t === R[i + 1].t) return R[i].t; return Infinity; }
  /** The row at `t` or the last before it. */
  private at(t: number): number { let lo = 0, hi = this.rows.length - 1; while (lo < hi) { const m = (lo + hi + 1) >> 1; if (this.rows[m].t <= t) lo = m; else hi = m - 1; } return lo; }

  /** The same, but the one before it if this body is taken away at that very moment. */
  private still(id: string, t: number): number { const R = this.rows, i = this.at(t); return i > 0 && R[i].t === t && R[i - 1].t === t && !R[i].ids.includes(id) ? i - 1 : i; }

  /** The bodies that matter most between two moments for something that lies `ring` AU from `o`: heavy ones, near ones. */
  chief(ta: number, tb: number, o: (t: number) => V3, ring: readonly [number, number], n: number, least: number): string[] {
    const mark = new Map<string, number>(), mid = (ring[0] + ring[1]) / 2, half = (ring[1] - ring[0]) / 2, i0 = this.at(ta), i1 = Math.min(this.rows.length - 1, this.at(tb) + 1), step = Math.max(1, Math.floor((i1 - i0) / 6));
    for (let i = i0; i <= i1; i += step) { const r = this.rows[i], c = o(r.t); r.ids.forEach((id, j) => { const p = j * W, q = Math.hypot(r.d[p] - c[0], r.d[p + 1] - c[1], r.d[p + 2] - c[2]), d = Math.max(half / 2, Math.abs(q - mid) - half); mark.set(id, Math.max(mark.get(id) ?? 0, r.d[p + 6] / (d * d))); }); }
    return [...mark].filter(([, x]) => x > least).sort((a, b) => b[1] - a[1]).slice(0, n).map(([id]) => id);
  }
  /** Place seen from `o` and pull of each body at `n` + 1 moments from `ta` to `tb`; at a jump, before it at the end and after it at the beginning. A body that is not there has no pull. */
  fill(ta: number, tb: number, n: number, ids: readonly string[], o: (t: number) => V3, out: Float64Array | Float32Array): void {
    const R = this.rows; let i = this.at(ta); out.fill(0);
    for (let k = 0; k <= n; k++) {
      const t = ta + ((tb - ta) * k) / n, c = o(t); while (i < R.length - 1 && (R[i + 1].t < t || (k === 0 && R[i + 1].t <= t))) i++; const a = R[i], b = R[i + 1];
      for (let j = 0; j < ids.length; j++) {
        const p = a.ids.indexOf(ids[j]), at = (k * ids.length + j) * 4; if (p < 0) continue; const q = b ? b.ids.indexOf(ids[j]) : -1, h = t - a.t;
        if (b && q >= 0 && b.t > a.t) between(a, b, p, q, h / (b.t - a.t), this.tmp); else for (let x = 0; x < 3; x++) this.tmp[x] = a.d[p * W + x] + a.d[p * W + 3 + x] * h;
        for (let x = 0; x < 3; x++) out[at + x] = this.tmp[x] - c[x]; out[at + 3] = a.d[p * W + 6];
      }
    }
  }
  private readonly nodes = new Float64Array(4 * 7 * 8);
  /** For the graphics chip: one curve for each body from `ta` to at most `tb`, c0 + s (c1 + s (c2 + s c3)), s from 0 to 1, four times four numbers; the fourth of c0 is the pull.
   *  Shorter if one curve does not find the way to `tol` AU for something as heavy as the Sun, up to 0.01 AU for what is light, or if something jumps. Gives back where it ends.
   *  (never more than `most`). Only the first `strict` bodies can shorten it, and planets not below `lazy` years: when time runs that fast, a planet's place within its turn no longer shows. */
  curves(ta: number, tb: number, ids: readonly string[], o: (t: number) => V3, out: Float32Array, strict = ids.length, lazy = 0, tol = 3e-4, least = 0.004, most = 0.01): number {
    const N = this.nodes, m = ids.length; let end = Math.min(tb, this.jump(ta)); if (end <= ta) end = tb;
    for (;;) {
      this.fill(ta, end, 6, ids, o, N); let worst = 0; // moments 0, 1/6 ... 1: through those at 0, 1/3, 2/3 and 1, checked at the others
      for (let j = 0; j < m; j++) {
        let off = 0; const at = (k: number, x: number): number => N[(k * m + j) * 4 + x], near = Math.max(tol, Math.min(most, (tol * GM) / Math.max(1e-9, at(0, 3)))) * Math.max(1, Math.hypot(at(3, 0), at(3, 1), at(3, 2)) / 5); out[16 * j + 3] = at(0, 3); if (at(0, 3) !== at(6, 3)) off = Math.max(off, Math.abs(at(0, 3) - at(6, 3)) > 0.002 * at(0, 3) ? 2 : 0);
        for (let x = 0; x < 3; x++) {
          const a = at(0, x), b = at(2, x), c = at(4, x), d = at(6, x), c1 = -5.5 * a + 9 * b - 4.5 * c + d, c2 = 9 * a - 22.5 * b + 18 * c - 4.5 * d, c3 = -4.5 * a + 13.5 * b - 13.5 * c + 4.5 * d;
          out[16 * j + x] = a; out[16 * j + 4 + x] = c1; out[16 * j + 8 + x] = c2; out[16 * j + 12 + x] = c3; for (const k of [1, 3, 5]) { const s = k / 6; off = Math.max(off, Math.abs(a + s * (c1 + s * (c2 + s * c3)) - at(k, x)) / near); }
        }
        if (j < strict && (at(0, 3) > 0.1 * GM || end - ta > lazy)) worst = Math.max(worst, off);
      }
      if (worst <= 1 || end - ta <= least) return end; end = ta + (end - ta) / 2;
    }
  }
  /** Size and horizon of each body, AU. */
  sizes(t: number, ids: readonly string[], out: Float32Array): void { const r = this.rows[this.at(t)]; ids.forEach((id, j) => { const p = r.ids.indexOf(id); out[2 * j] = p < 0 ? 0 : r.d[p * W + 7]; out[2 * j + 1] = p < 0 ? 0 : r.d[p * W + 8]; }); }
}
