// When the 1 cm black hole of the experiment gets to Earth, the picture of it comes from a calculation made beforehand (docs/credits-wreck.md).
// It fits only this one fall, so everything that could make it another one is asked first.
import { mainStar, type World } from './world.ts';
import { GM, type V3 } from '../types.ts';

const KM = 149_597_870.7, EARTH_KM = 6371, FROM_KM = 192_200, HOLE = 1.127; // Earth masses
const GM_BOTH = 398_600.44 * (1 + HOLE); // km3/s2
const YEAR_MIN = 525_960;
/** Minutes in which two points that were let go at FROM_KM fall from there to this distance. */
const fallen = (km: number): number => { const x = Math.min(1, km / FROM_KM); return (Math.sqrt(FROM_KM ** 3 / (2 * GM_BOTH)) * (Math.acos(Math.sqrt(x)) + Math.sqrt(x * (1 - x)))) / 60; };
/** How many minutes from now the hole is one Earth radius from the middle, seen from this distance; negative before it. */
export const minuteAt = (km: number): number => fallen(km) - fallen(EARTH_KM);

export interface Torn { minutes: number; /** the common centre of mass */ at: V3; /** from the hole to Earth */ along: V3 }
/** Remembers the last moment with a whole Earth. Afterwards the centre of mass of both goes on from there round the Sun, as nothing inside can move it. */
export class Tear {
  private last: { t: number; minutes: number; at: V3; v: V3; along: V3 } | null = null;
  clear(): void { this.last = null; }
  /** Null: too early, or not that fall. */
  at(w: World): Torn | null {
    const hole = w.body('hole'), earth = w.body('earth'); if (!hole || w.gravity !== 1) return null;
    if (!earth) {
      const b = this.last, s = mainStar(w); if (!b || !w.events.some((q) => q.id === 'earth' && q.by === 'hole' && (q.kind === 'shredded' || q.kind === 'swallowed'))) return null;
      const dt = w.t - b.t, from = s ? [0, 1, 2].map((i) => s.pos[i] - s.vel[i] * dt - b.at[i]) : [0, 0, 0], g = s ? (GM * s.m) / Math.hypot(...from) ** 3 : 0;
      return { minutes: b.minutes + dt * YEAR_MIN, at: b.at.map((x, i) => x + b.v[i] * dt + 0.5 * g * from[i] * dt * dt) as V3, along: b.along };
    }
    this.last = null; const d = [0, 1, 2].map((i) => earth.pos[i] - hole.pos[i]) as V3, far = Math.hypot(...d), km = far * KM; if (km > 21_000) return null;
    const v = [0, 1, 2].map((i) => earth.vel[i] - hole.vel[i]), speed = Math.hypot(...v), aim = Math.abs(d[0] * v[0] + d[1] * v[1] + d[2] * v[2]) / (far * speed || 1);
    if (Math.abs(earth.r * KM - EARTH_KM) > 30 || Math.abs(hole.m / earth.m - HOLE) > 0.01 || aim < 0.9995) return null; // another Earth, another hole, or not straight at it
    const mean = (a: V3, b: V3): V3 => [0, 1, 2].map((i) => (a[i] * earth.m + b[i] * hole.m) / (earth.m + hole.m)) as V3;
    const l = this.last = { t: w.t, minutes: minuteAt(km), at: mean(earth.pos, hole.pos), v: mean(earth.vel, hole.vel), along: d.map((x) => x / far) as V3 }; return { minutes: l.minutes, at: l.at, along: l.along };
  }
}
