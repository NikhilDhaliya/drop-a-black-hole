// What the camera of each experiment looks at, moment by moment (src/director.ts does the rest). The rule: whoever matters now is wholly in
// the picture, large enough to be seen, and lit if there is light. A thing that comes at a world is seen from behind that world.
import type { Params } from './physics/experiments.ts';
import type { World } from './physics/world.ts';
import type { Torn } from './physics/torn.ts';
import type { Body, V3 } from './types.ts';
import { across, axes, past } from './director.ts';
import type { Lens, Shot, Subject } from './director.ts';

const apart = (a: V3, b: V3): number => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
export const ball = (b: { pos: V3; r: number }, pad: number, least = 0): Subject => ({ pos: b.pos, r: Math.max(b.r * pad, least) });
export const EARTH = 6371 / 149_597_870.7; // AU
/** Years a second at which two that fall together can be watched: the way that is left always takes a while, and at the end each radius of the
 *  larger one takes three quarters of a second. */
export function watchable(a: Body, b: Body): number {
  const d = [0, 1, 2].map((i) => a.pos[i] - b.pos[i]), v = [0, 1, 2].map((i) => a.vel[i] - b.vel[i]), far = Math.hypot(...d), closing = -(d[0] * v[0] + d[1] * v[1] + d[2] * v[2]) / far, r = Math.max(a.r, b.r); if (closing <= 0) return Infinity;
  return Math.max(r / closing / 0.75, Math.max(0, far - a.r - b.r) / closing / 1.5);
}

/** The same for two that pass each other: the time it takes to go as far as they are apart is at least a second and a half. */
export function passing(a: Body, b: Body): number {
  const d = [0, 1, 2].map((i) => a.pos[i] - b.pos[i]), v = [0, 1, 2].map((i) => a.vel[i] - b.vel[i]); return Math.max(Math.hypot(...d), 3 * (a.r + b.r)) / Math.hypot(...v) / 1.5;
}

/** Behind `a`, looking past it at `b`: how far to the side, `most` at the most, so that `a` is seen in daylight. */
export function daylight(a: V3, b: V3, sun: V3 | undefined, most: number): number {
  if (!sun) return most * 0.56; const day = [sun[0] - a[0], sun[1] - a[1], sun[2] - a[2]], far = Math.hypot(...day); let best = -9, out = most;
  for (const o of [0.6, -0.6, 0.8, -0.8, 1, -1].map((q) => q * most)) { const w = past(a, b, o, 0.16), { back } = axes(w.yaw, w.pitch), light = (back[0] * day[0] + back[1] * day[1] + back[2] * day[2]) / far - Math.abs(o) * 0.2; if (light > best) { best = light; out = o; } }
  return out;
}

/** What a shot may need to know besides the world itself. */
/** What has to be in the picture when Earth is torn: what stays round the hole, and what was thrown back, which gets some 800 km farther every minute (docs/credits-wreck.md). */
export function wreckage(t: Torn): Subject[] {
  const m = Math.max(0, t.minutes), far = 0.65 * (1.5 + 0.126 * m) * EARTH; return [{ pos: t.at, r: (1.6 + 0.02 * m) * EARTH }, { pos: t.at.map((x, i) => x - t.along[i] * far) as V3, r: far }];
}
/** The turn from which the Sun lights what we look at. */
export const sunny = (at: V3, sun: V3): number => Math.atan2(sun[0] - at[0], -(sun[1] - at[1]));
export interface Scene { torn?: Torn | null; id: string; params: Params; world: World; since: number; /** the star, or where it was */ star: Body | null; /** seconds on the screen since it began */ shown: number; dark: boolean }

export class Shots {
  private held = 0; private side = 0; private stage = ''; private aside = 0; private yaw = 0;
  /** Time may run no faster than this now, years a second. */
  pace = Infinity;
  begin(): void { this.pace = Infinity; this.held = 0; this.side = 0; this.stage = ''; this.aside = 0; this.began = NaN; }
  /** The widest it has been, forgotten slowly: the picture does not breathe with every turn. */
  private wide(now: number, dt: number): number { return (this.held = Math.max(now, this.held * Math.exp(-dt * 0.045))); }
  /** The turn a view began with, kept. */
  private began = NaN; private first(yaw: number): number { return (this.began = Number.isNaN(this.began) ? yaw : this.began); }
  /** Grows no faster than this, so that a cloud that flies apart is seen to fly apart. */
  private slow(goal: number, from: number, dt: number): number { return (this.held = Math.min(goal, Math.max(from, this.held * Math.exp(dt * 0.22)))); }
  /** The side chosen once, then kept. */
  private lit(a: Body, b: V3, sun: V3 | undefined, lens: Lens): number { return (this.aside ||= daylight(a.pos, b, sun, Math.atan(lens.x) * 1.25)); /* farther to the side, and both fit only from far away */ }
  /** Which view it is in: it changes back later than it came, so that the camera does not go to and fro between two. */
  private once(name: string): void { this.stage = name; }

  next(s: Scene, lens: Lens, dt: number): Shot | null { this.pace = Infinity; const q = this.pick(s, lens, dt); if (q) { if (Number.isNaN(q.yaw)) q.yaw = this.yaw + dt * 0.012; this.yaw = q.yaw; } return q; }
  private pick(s: Scene, lens: Lens, dt: number): Shot | null {
    const w = s.world, b = (id: string): Body | undefined => w.body(id), sun = s.star, earth = b('earth'), moon = b('moon'), hole = b('hole'); this.side += dt * 0.012; const turn = this.side;
    const wide = (cut: string, who: (Subject | undefined | false)[], at: Body | { pos: V3 }, yaw: number, pitch: number, more: Partial<Shot> = {}): Shot => ({ cut, who: who.filter((q): q is Subject => !!q), anchor: at.pos, yaw: yaw + turn, pitch, from: 0.45, swing: -0.25, ...more });
    /** From that side of the line between two that is nearer to where the camera is. */
    const beside = (a: V3, c: V3, above: number, more: number): { yaw: number; pitch: number } => { const p = across(a, c, above), q = across(a, c, above, true), off = (y: number): number => Math.abs(Math.atan2(Math.sin(y - this.yaw), Math.cos(y - this.yaw))), v = off(p.yaw) <= off(q.yaw) ? p : q, d = Math.sin(this.yaw - v.yaw); return { yaw: v.yaw + Math.sign(d || 1) * more, pitch: v.pitch }; };
    /** Two that will meet: from behind the one that is hit, then from the side when they are close. */
    const meet = (hit: Body, comes: Body, near: number, pad = 1.35): Shot => {
      this.pace = watchable(hit, comes); const d = apart(hit.pos, comes.pos), close = d < near * (this.stage === 'side' ? 1.5 : 1); this.once(close ? 'side' : ''); if (close) { const v = beside(hit.pos, comes.pos, 0.22, 0.5); return { cut: 'side', who: [ball(hit, 2), ball(comes, 1.6)], anchor: hit.pos, yaw: v.yaw, pitch: v.pitch, quick: 3 }; }
      const v = past(hit.pos, comes.pos, this.lit(hit, comes.pos, sun?.pos, lens), 0.16); return { cut: 'behind', who: [ball(hit, pad), ball(comes, 1.8, d * 0.012)], anchor: hit.pos, yaw: v.yaw + turn, pitch: v.pitch, from: 0.9, swing: -0.5 };
    };
    switch (s.id) {
      case 'hole': {
        if (!hole) return null; const all = ['mercury', 'venus', 'earth', 'mars'].map(b).filter((q): q is Body => !!q && apart(q.pos, hole.pos) < 4);
        if (!sun || sun === hole) return wide('alone', [ball(hole, 9)], hole, NaN, 0.34, { quick: 5 });
        const v = across(sun.pos, hole.pos, 0.36); return wide('both', [ball(hole, 7.5, 0.02), ball(sun, 2.4), ...all.map((q) => ball(q, 1, 0.03))], hole, v.yaw + 0.3, v.pitch, { quick: 4 });
      }
      case 'hole-earth': {
        if (earth && hole) return meet(earth, hole, 7 * EARTH); if (!hole) return null;
        if (s.torn) { this.pace = (s.torn.minutes < 20 ? 5 : 5 + 0.16 * (s.torn.minutes - 20)) / 525_960; return { cut: 'torn', who: wreckage(s.torn), anchor: s.torn.at, yaw: NaN, pitch: 0.26, quick: 3 }; } // slowly enough to be watched
        const c = w.debris, far: number[] = []; for (let i = 0; i < c.n; i += 7) { const q = Math.hypot(c.pos[3 * i] - hole.pos[0], c.pos[3 * i + 1] - hole.pos[1], c.pos[3 * i + 2] - hole.pos[2]); if (q < 400 * EARTH) far.push(q); } far.sort((p, q) => p - q); const r = far.length ? far[Math.floor(far.length * 0.55)] : 0;
        return wide('after', [ball(hole, 1, this.slow(Math.max(4.5 * EARTH, Math.min(60 * EARTH, r * 1.15)), 4.5 * EARTH, dt))], hole, NaN, 0.34, { quick: 3 });
      }
      case 'moon-falls': if (earth && moon) return meet(earth, moon, 8 * EARTH); return earth ? wide('after', [ball(earth, 2.1)], earth, NaN, 0.3, { quick: 3 }) : null;
      case 'giant-moon': { if (!earth || !moon) return earth ? wide('after', [ball(earth, 2.4)], earth, 0.8, 0.3) : null; const v = past(earth.pos, moon.pos, Math.atan(lens.x) * 0.95, 0.14); return { cut: 'behind', who: [ball(earth, 1.5), ball(moon, 1.6)], anchor: earth.pos, yaw: v.yaw, pitch: v.pitch, from: 0.9, swing: -0.5 }; }
      case 'moon-ring': return earth ? wide('ring', [ball(earth, 1, Math.max(2.8 * EARTH, moon ? apart(earth.pos, moon.pos) * 1.15 : 0))], earth, 0.7, 0.34) : null;
      case 'sun-gone': {
        if (!earth || !sun) return null; if (!s.dark) { const v = past(earth.pos, sun.pos, Math.atan(lens.x) * 0.95, 0.07); return { cut: 'light', who: [ball(earth, 1.35), ball(sun, 3)], anchor: earth.pos, yaw: v.yaw, pitch: v.pitch, from: 0.7, swing: -0.4 }; }
        return wide('straight on', [{ pos: sun.pos, r: 0.2 }, ...['mercury', 'venus', 'earth', 'mars'].map(b).filter((q): q is Body => !!q).map((q) => ball(q, 1, 0.12 * apart(q.pos, sun.pos)))], sun, 0.4, 0.85, { quick: 6 });
      }
      case 'stop-earth': {
        if (!sun) return null; if (!earth) return wide('gone', [ball(sun, 2.2)], sun, NaN, 0.2, { quick: 5 }); const d = apart(earth.pos, sun.pos), v = across(sun.pos, earth.pos, 0.42);
        const ride = d < (this.stage === 'ride' ? 0.75 : 0.6) && Number(s.params.percent ?? 100) > 95; this.once(ride ? 'ride' : ''); if (ride) { this.pace = watchable(sun, earth); const p = past(earth.pos, sun.pos, Math.atan(lens.x) * 0.9, 0.08); return { cut: 'ride', who: [ball(earth, 1.7), ball(sun, 0.35)], anchor: earth.pos, yaw: p.yaw, pitch: p.pitch, quick: 3.4 }; } // the Sun may fill the sky behind Earth
        return wide('fall', [{ pos: sun.pos, r: 0.42 }, ball(earth, 1, 0.1)], sun, v.yaw + 0.25, v.pitch);
      }
      case 'push-earth': case 'half-sun': {
        if (!sun) return null; const who = (s.id === 'push-earth' ? ['earth'] : ['venus', 'earth', 'mars']).map(b).filter((q): q is Body => !!q && apart(q.pos, sun.pos) < 45), far = Math.max(1, ...who.map((q) => apart(q.pos, sun.pos)));
        return wide('leaving', [{ pos: sun.pos, r: Math.min(1.7, 0.9 + far * 0.1) }, ...who.map((q) => ball(q, 1, 0.09 * far))], sun, 0.35, 0.62);
      }
      case 'second-sun': { const star = b('star'); if (!sun) return null; const d = star ? apart(star.pos, sun.pos) : 99; return wide(d < 26 ? 'visit' : 'after', [{ pos: sun.pos, r: 1.75 }, d < 26 && star ? ball(star, 4, 0.3) : { pos: sun.pos, r: 5.6 }], sun, this.first(star ? across(sun.pos, star.pos, 0).yaw + 0.3 : 0.35), 0.55, { quick: 5 }); }
      case 'swap-star': { const jup = b('jupiter'); return sun ? wide('star', [ball(sun, 1.25, 1.7), jup && apart(jup.pos, sun.pos) < 7 ? ball(jup, 1, 0.25) : undefined], sun, 0.5, 0.36) : null; }
      case 'jupiter-star': { const jup = b('jupiter'); if (!sun || !jup) return null; if (s.shown < 5) return wide('it lights', [ball(jup, 3.4)], jup, across(sun.pos, jup.pos, 0).yaw - 0.7, 0.2); return wide('two stars', [{ pos: sun.pos, r: 1.7 }, ball(jup, 3, 0.5)], sun, 0.35, 0.5, { quick: 6 }); }
      case 'rogue': {
        const guest = b('rogue'); if (!sun) return null; if (!guest) return wide('after', [{ pos: sun.pos, r: 1.75 }], sun, 0.35, 0.55, { quick: 5 }); const d = earth ? apart(guest.pos, earth.pos) : 9;
        if (earth && d < 0.12) { this.pace = passing(earth, guest); const v = past(earth.pos, guest.pos, this.lit(earth, guest.pos, sun.pos, lens), 0.14); return { cut: 'by', who: [ball(earth, 1.6), ball(guest, 1.6)], anchor: earth.pos, yaw: v.yaw, pitch: v.pitch, quick: 4 }; }
        return wide('plane', [{ pos: sun.pos, r: 1.15 }, apart(guest.pos, sun.pos) < 6 ? ball(guest, 1, 0.12) : undefined], sun, 0.35, 0.6, { quick: 4 });
      }
      case 'gravity-double': return sun ? wide('orbits', [{ pos: sun.pos, r: 1.75 }], sun, 0.35, 0.66) : null;
      case 'twin-earth': return sun && earth ? { cut: 'turning', who: [{ pos: sun.pos, r: 1.16 }], anchor: sun.pos, yaw: Math.atan2(earth.pos[1] - sun.pos[1], earth.pos[0] - sun.pos[0]), pitch: 1.25, from: 0.45 } : null;
      case 'three-suns': case 'three-body': {
        const all = w.bodies.filter((q) => q.kind !== 'planet' && q.kind !== 'moon'), m = all.reduce((q, o) => q + o.m, 0); if (!m) return null; const mid = [0, 1, 2].map((i) => all.reduce((q, o) => q + o.pos[i] * o.m, 0) / m) as V3;
        const far = [...all, ...(s.id === 'three-body' && earth && apart(earth.pos, mid) < 14 ? [earth] : [])].map((o) => apart(o.pos, mid) + o.r * 3); return wide('dance', [{ pos: mid, r: this.wide(Math.max(...far) * 1.08, dt) }], { pos: mid }, 0.2, 1.05);
      }
    }
    return null;
  }
}
