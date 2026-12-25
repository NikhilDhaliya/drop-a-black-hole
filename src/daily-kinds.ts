// The puzzles of the day: what each kind sets up, and how it is judged. The page only sets the start; then gravity decides (src/physics/world.ts).
// No DOM and no three.js in here: tools/daily.mjs and tests/daily.test.mjs play whole puzzles in Node. Rules and numbers: docs/daily.md
import { AU_KM, EARTH_M, GM, SUN_R, YEAR_S } from './types.ts';
import type { Body, V3 } from './types.ts';
import { World, drift, rocheDistance, solarSystem } from './physics/world.ts';
import { plainStar } from './physics/experiments.ts';
import { orbitOf, plain } from './physics/facts.ts';
import { zoneOf } from './physics/life.ts';
import { makeTrack } from './physics/star.ts';

const { sqrt, abs, min, max, hypot, cos, sin, acos, atan2, round, PI } = Math;
export const DAY = 1 / 365.25;
const JUPITER = 9.5458e-4; // Suns

export interface Dial { id: string; label: string; unit: string; min: number; max: number; step: number; value: number }
export type Values = Record<string, number>;
export interface Seen {
  /** What is happening, or what came of it, in plain words. */
  say: string;
  /** Won; lost: something was destroyed; missed: nothing broke, but it is not what was asked for. */
  done?: 'won' | 'lost' | 'missed';
  /** 0 to 1: how near this try came. 1 is a win. */
  close?: number;
  /** Which way to turn which dial, in plain words. */
  tell?: string;
  /** The same for a program: the dial, and more (1) or less (-1). */
  turn?: [dial: string, way: 1 | -1];
  /** 0 to 1: time should run this much slower for a moment, because something is happening close by. */
  slow?: number;
  /** Planets that are gone, where that is the question. */
  lost?: string[];
}
export type Judge = (w: World) => Seen; // asked after every step; it only looks
export interface Puzzle {
  title: string; text: string; win: string; may: string; over: string; learned: string; dials: Dial[];
  pace: number; // years a second
  end: number; // years: by then it is decided
  view: { id: string; want: number; tilt: number; zone?: true }; // where the camera stands, AU
  build(v: Values): Body[]; // every body at the start
  judge(v: Values): Judge; // a fresh one for each try; it is asked after every step
}

// ---------------------------------------------------------------- small helpers
const plus = (a: V3, b: V3, k = 1): V3 => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const less = (a: V3, b: V3): V3 => plus(a, b, -1);
const times = (a: V3, k: number): V3 => [a[0] * k, a[1] * k, a[2] * k];
const dot = (a: V3, b: V3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const len = (a: V3): number => hypot(a[0], a[1], a[2]);
const unit = (a: V3): V3 => times(a, 1 / (len(a) || 1));
const perYear = (kmPerS: number): number => (kmPerS * YEAR_S) / AU_KM;
const inKms = (auPerYear: number): number => (auPerYear * AU_KM) / YEAR_S;
/** Slower time while two are closer than `d`. */
const calm = (now: number, d: number, least = 0.1): number => max(least, min(1, now / d));
const near = (off: number, scale: number): number => 0.99 * 2 ** (-abs(off) / scale); // half as close for every `scale` that is missing

export const PLANETS = ['mercury', 'venus', 'earth', 'mars', 'jupiter', 'saturn', 'uranus', 'neptune'];
const NAME: Record<string, string> = { mercury: 'Mercury', venus: 'Venus', earth: 'Earth', mars: 'Mars', jupiter: 'Jupiter', saturn: 'Saturn', uranus: 'Uranus', neptune: 'Neptune', moon: 'the Moon', io: 'Io', europa: 'Europa', ganymede: 'Ganymede', callisto: 'Callisto', titan: 'Titan' };
const YEAR: Record<string, number> = { mercury: 87.97, venus: 224.7, earth: 365.26, mars: 686.98, jupiter: 4332.6, saturn: 10759, uranus: 30688, neptune: 60182 }; // days
const MOONS: Record<string, string[]> = { earth: ['moon'], jupiter: ['io', 'europa', 'ganymede', 'callisto'], saturn: ['titan'] };
const cap = (t: string): string => t.charAt(0).toUpperCase() + t.slice(1);
const names = (ids: string[]): string => { const n = ids.map((id) => NAME[id]); return n.length < 2 ? n[0] ?? 'nobody' : `${n.slice(0, -1).join(', ')} and ${n.at(-1)}`; };
/** The same, but a number when there are many. */
const few = (ids: string[], all = 8): string => (ids.length === all ? 'all eight planets' : ids.length > 4 ? `${ids.length} planets` : names(ids));
const days = (years: number): string => { const d = round(years / DAY); return `${d.toLocaleString('en-US')} day${d === 1 ? '' : 's'}`; };
/** An amount as one says it: 23, 120, 1,400. */
const about = (x: number): number => { const a = abs(x), q = a < 20 ? 1 : a < 200 ? 5 : a < 1000 ? 10 : 100; return round(a / q) * q; };
const ago = (d: number): string => { const n = about(d); return `${n.toLocaleString('en-US')} day${n === 1 ? '' : 's'}`; };

const skies = new Map<number, Body[]>();
/** The solar system as it really stands at this moment. Copies: they may be changed. */
export function skyAt(ms: number): Body[] {
  let s = skies.get(ms); if (!s) { s = solarSystem(ms); if (skies.size > 4000) skies.clear(); skies.set(ms, s); }
  return s.map((b) => ({ ...b, pos: [...b.pos] as V3, vel: [...b.vel] as V3 }));
}
/** Planets with the weight of their moons in them, and those nearer to the Sun than `inside` (AU) as a part of the Sun: enough for a first look, and ten times as fast. */
export function lean(all: Body[], inside = 0, moons: string[] = []): Body[] {
  const sunk = PLANETS.filter((id) => (YEAR[id] / 365.25) ** (2 / 3) < inside), out = all.filter((b) => !sunk.includes(b.id) && (!b.parent || moons.includes(b.id)));
  for (const h of out) {
    const f = [h, ...all.filter((b) => !out.includes(b) && (b.parent && !sunk.includes(b.parent) ? b.parent === h.id : h.id === 'sun'))]; if (f.length < 2) continue;
    const M = f.reduce((s, b) => s + b.m, 0), mid = (q: 'pos' | 'vel'): V3 => [0, 1, 2].map((i) => f.reduce((s, b) => s + b[q][i] * b.m, 0) / M) as V3;
    const pos = mid('pos'), vel = mid('vel'); h.pos = pos; h.vel = vel; h.m = M;
  }
  return out;
}
const get = (B: Body[], id: string): Body => B.find((b) => b.id === id)!;
/** Adds a body at `rel` from the Sun, moving with `vel` against it. The others get the push back, so that nothing drifts out of the picture. */
function bring(B: Body[], b: Omit<Body, 'pos' | 'vel'>, rel: V3, vel: V3): void {
  const s = get(B, 'sun'), M = B.reduce((q, o) => q + o.m, 0), share = b.m / (M + b.m), v = plus(s.vel, vel), at = plus(s.pos, rel);
  for (const o of B) o.vel = plus(o.vel, vel, -share);
  B.push({ ...b, pos: at, vel: plus(v, vel, -share) });
}
const PROBE: Omit<Body, 'pos' | 'vel'> = { id: 'probe', name: 'The probe', kind: 'planet', m: 4e-28, r: 1e-13, color: '#ffffff', look: 'moon' }; // 800 kg; so small that nothing tears it apart

/** The path of a body round the Sun as it is now: how far out it is in each direction. */
function pathOf(B: Body[], id: string): { n: V3; at(dir: V3): number; h: number } {
  const s = get(B, 'sun'), b = get(B, id), r = less(b.pos, s.pos), v = less(b.vel, s.vel), mu = GM * (s.m + b.m), hv = cross(r, v), e = less(times(cross(v, hv), 1 / mu), unit(r)), n = unit(hv);
  return { n, h: len(hv), at: (d) => { const f = unit(less(d, times(n, dot(d, n)))); return dot(hv, hv) / mu / (1 + dot(e, f)); } };
}
/** The closest two bodies came, also between two looks: a smooth curve through both ends. */
class Gap {
  least = Infinity; t = 0; private x: V3 | null = null; private v: V3 = [0, 0, 0]; private t0 = 0;
  see(a: Body, b: Body, t: number): void {
    const x = less(a.pos, b.pos), v = less(a.vel, b.vel);
    if (this.x && t > this.t0) {
      const h = t - this.t0, [p, u] = [this.x, this.v];
      const at = (s: number): number => { const s2 = s * s, s3 = s2 * s; return len([0, 1, 2].map((i) => p[i] * (2 * s3 - 3 * s2 + 1) + u[i] * h * (s3 - 2 * s2 + s) + x[i] * (3 * s2 - 2 * s3) + v[i] * h * (s3 - s2)) as V3); };
      let k = 0; for (let i = 1; i <= 16; i++) if (at(i / 16) < at(k / 16)) k = i;
      let lo = max(0, k - 1) / 16, hi = min(16, k + 1) / 16; for (let i = 0; i < 24; i++) { const c = lo + (hi - lo) / 3, d = hi - (hi - lo) / 3; if (at(c) < at(d)) hi = d; else lo = c; }
      const s = (lo + hi) / 2; if (at(s) < this.least) { this.least = at(s); this.t = this.t0 + s * h; }
    } else if (!this.x) { this.least = len(x); this.t = t; }
    this.x = x; this.v = v; this.t0 = t;
  }
}
/** When a traveller gets to a planet's path, and how many days before (+) or after (-) the planet it is there. */
class Crossing {
  t = 0; days = 0; found = false; best = Infinity; // best: how much further out or in it had to go, AU
  private f0 = 0; private d0 = 0; private t0 = -1; private readonly path; private readonly planet; private readonly who; private readonly inward: boolean;
  constructor(start: Body[], planet: string, who: string, inward: boolean) { this.path = pathOf(start, planet); this.planet = planet; this.who = who; this.inward = inward; }
  see(w: World): void {
    const s = w.body('sun'), p = w.body(this.planet), q = w.body(this.who); if (!s || !p || !q || this.found) return;
    const rq = less(q.pos, s.pos), rp = less(p.pos, s.pos), n = this.path.n, flat = less(rq, times(n, dot(rq, n)));
    const f = (len(flat) - this.path.at(rq)) * (this.inward ? -1 : 1); // below 0: not there yet
    const ahead = atan2(dot(cross(rp, flat), n), dot(rp, flat)), d = (ahead / DAY) * (dot(rp, rp) / this.path.h); // the angle between them, in days of the planet
    if (this.t0 >= 0 && this.f0 < 0 && f >= 0) { const k = this.f0 / (this.f0 - f); this.t = this.t0 + (w.t - this.t0) * k; this.days = abs(d - this.d0) < 0.4 * abs(2 * PI * dot(rp, rp) / this.path.h / DAY) ? this.d0 + (d - this.d0) * k : d; this.found = true; }
    this.best = min(this.best, max(0, -f)); this.f0 = f; this.d0 = d; this.t0 = w.t;
  }
}
/** Has the planet left the Sun for good? */
const leaves = (w: World, id: string): boolean => { const o = orbitOf(w, id); return !o || (!o.bound && o.around.id === 'sun'); };
/** The path round the Sun that a body is on now. */
function round1(w: World, id: string): { a: number; e: number; near: number; far: number; free: boolean; speed: number } | null {
  const s = w.body('sun'), b = w.body(id); if (!s || !b) return null;
  const r = less(b.pos, s.pos), v = less(b.vel, s.vel), mu = GM * w.gravity * (s.m + b.m), inv = 2 / len(r) - dot(v, v) / mu, h = cross(r, v), e = sqrt(max(0, 1 - (dot(h, h) / mu) * inv)), a = 1 / inv;
  return { a, e, near: dot(h, h) / mu / (1 + e), far: inv > 0 ? a * (1 + e) : Infinity, free: inv <= 0, speed: inv < 0 ? sqrt(-mu * inv) : 0 };
}
/** What passes by, by its weight in Suns. */
function visitor(m: number): { b: Omit<Body, 'pos' | 'vel'>; name: string; a: string } {
  const big = 69911 / AU_KM;
  if (m < 0.0125) { const n = round(m / JUPITER); return { b: { id: 'visitor', name: 'The lost planet', kind: 'planet', m, r: big, look: 'neptune', color: '#7f8fb8' }, name: 'the lost planet', a: `A lost planet is coming, as heavy as ${n} Jupiters and without a star of its own.` }; }
  if (m < 0.075) return { b: { id: 'visitor', name: 'The brown dwarf', kind: 'planet', m, r: big, look: 'jupiter', color: '#b4694a' }, name: 'the brown dwarf', a: `A brown dwarf is coming. That is a ball of gas too light to become a star, as heavy as ${round(m / JUPITER)} Jupiters.` };
  const s = plainStar(m); return { b: { id: 'visitor', name: 'The other star', kind: 'star', m, r: s.r, T: s.T, L: s.L, color: m > 1.6 ? '#cfdcff' : m > 0.7 ? '#fff4ea' : '#ffc08a' }, name: 'the other star', a: `Another star is coming, ${abs(m - 1) < 0.01 ? 'as heavy as the Sun' : m < 1 ? `with ${round(m * 100)}% of the Sun’s weight` : `${m === 2 ? 'twice' : `${plain(m)} times`} as heavy as the Sun`}.` };
}

/** `thin`: only the bodies that matter, for a first look (a number: only planets farther out than this). `start`: where the dials stand at first. `way`: one setting that works, found beforehand by tools/daily.mjs. */
export type Make = (ms: number, p: (string | number)[], start: number[], thin: boolean | number, way?: number[]) => Puzzle;
const dial = (id: string, label: string, u: string, lo: number, hi: number, step: number, value: number): Dial => ({ id, label, unit: u, min: lo, max: hi, step, value });

// ---------------------------------------------------------------- 1. a year of another length
/** planet, shortest and longest year that count (days; years from Jupiter outwards), dial from and to (percent of the Sun's weight), step */
const year: Make = (ms, [id, lo, hi, from, to, step], [v0], thin) => {
  const P = String(id), n = NAME[P], base = YEAR[P], big = base > 1500, u = big ? 365.25 : 1, a = Number(lo) * u, b = Number(hi) * u, mid = (a + b) / 2, long = mid > base, au = (base / 365.25) ** (2 / 3);
  const say = (d: number): string => (big ? `${plain(d / 365.25, 3)} years` : `${round(d).toLocaleString('en-US')} days`);
  return {
    title: `Give ${n} a year of ${say(mid)}`,
    text: `${n} needs ${say(base)} for one trip round the Sun. Make it about ${say(mid)}, only by making the Sun ${long ? 'lighter' : 'heavier'}.`,
    win: `${n} is back where it started after ${say(a).replace(/ (days|years)$/, '')} to ${say(b)}.`,
    may: 'Choose what the Sun weighs. It changes in one moment, and nothing else is touched.',
    over: `${n} takes too long, comes back too soon, or never comes back.`,
    learned: long ? 'The planet keeps its speed, so a lighter Sun cannot hold it as close. Take away a quarter and a year becomes more than twice as long. Take away about half and there is no year any more: the planet never comes back.'
      : 'A heavier Sun pulls the planet in, and close to the Sun it races. Then it swings out again to where it started. With twice the weight a year is less than half as long, with four times the weight about a fifth.',
    dials: [dial('sun', 'The Sun’s weight', '% of today', Number(from), Number(to), Number(step), v0)],
    pace: (max(mid, base * 0.6) * DAY) / 11, end: b * DAY * 1.5, view: { id: 'sun', want: au * (long ? 6.5 : 3.8), tilt: 0.9 },
    build(v) { const B = skyAt(ms), L = thin ? lean(B, au * 0.9) : B; get(L, 'sun').m *= v.sun / 100; return L; },
    judge() {
      let dir: V3 | null = null, norm: V3 = [0, 0, 1], turned = 0, last = 0, done: Seen | null = null;
      return (w) => {
        if (done) return done; const s = w.body('sun'), p = w.body(P); if (!s || !p) return (done = { say: `${n} is gone.`, done: 'lost', close: 0 });
        const r = less(p.pos, s.pos); if (!dir) { dir = unit(r); norm = unit(cross(r, less(p.vel, s.vel))); last = w.t; return { say: `${n} sets off.` }; }
        const side = cross(norm, dir), at = atan2(dot(r, side), dot(r, dir)), was = turned % (2 * PI); let more = at - was; while (more < 0) more += 2 * PI; while (more >= 2 * PI) more -= 2 * PI; // planets only go one way round
        const before = turned; turned += more; const o = round1(w, P)!, t0 = last; last = w.t; const now = w.t / DAY;
        const end = (d: number, came: boolean): Seen => {
          const off = Math.log(d / mid), ok = came && d >= a && d <= b, way = d > mid ? 1 : -1;
          return (done = ok ? { say: `${n} is back after ${say(d)}. That is what was asked for.`, done: 'won', close: 1 }
            : { say: came ? `${n} is back after ${say(d)}. That is ${way > 0 ? 'too late' : 'too soon'}.` : Number.isFinite(d) ? `${n} is still far away. Its year is ${say(d)} long now.` : `${n} flies away and does not come back.`, done: 'missed', close: near(off, 0.35), tell: way > 0 ? 'A heavier Sun pulls it back sooner.' : 'A lighter Sun lets it take longer.', turn: ['sun', way as 1 | -1] });
        };
        if (turned >= 2 * PI) return end((t0 + ((w.t - t0) * (2 * PI - before)) / (turned - before || 1)) / DAY, true);
        if (now > b * 1.12) return end(o.free ? Infinity : max(b * 1.13, (2 * PI * sqrt(o.a ** 3 / (GM * (s.m + p.m)))) / DAY), false);
        return { say: `${big ? `After ${plain(w.t, 2)} years` : `Day ${round(now)}`}: ${n} has gone ${round((turned / 2 / PI) * 100)}% of the way round.` };
      };
    },
  };
};

// ---------------------------------------------------------------- 2. throw a planet out
/** planet, weight of the visitor (Jupiters), when the planet itself is at the crossing (days; years from Jupiter outwards), turn of the path (degrees), speed far away (km/s), dial from and to, step */
const out: Make = (ms, [id, jup, when, aside, fast, from, to, step], [v0], thin) => {
  const P = String(id), n = NAME[P], m = Number(jup) * JUPITER, who = visitor(m), big = YEAR[P] > 4000, u = big ? 'years' : 'days', k = big ? 365.25 : 1, T = Number(when) * k * DAY, long = Number(to) * k * DAY + YEAR[P] * DAY * 0.45;
  const start = (): Body[] => { const B = skyAt(ms); return thin ? lean(B, 0.5 * (YEAR[P] / 365.25) ** (2 / 3)) : B; };
  return {
    title: `Throw ${n} out`,
    text: `${who.a} Its path crosses the path of ${n}. If it comes by at the right moment, its pull throws ${n} out of the solar system.`,
    win: `${n} flies away from the Sun too fast to ever come back.`,
    may: `Choose when ${who.name} crosses the path of ${n}. Where it crosses stays the same.`,
    over: `${n} is hit, or it stays with the Sun.`,
    learned: `A heavy body that passes close by pulls the planet along for a while. Pulled forwards, the planet gets so fast that the Sun cannot hold it. Pulled backwards, it slows down and falls inwards. Which of the two it is depends on who comes first. Space probes use the same trick with planets.`,
    dials: [dial('day', `When it crosses`, u === 'days' ? 'days from now' : 'years from now', Number(from), Number(to), Number(step), v0)],
    pace: long / 16, end: long, view: { id: 'sun', want: (YEAR[P] / 365.25) ** (2 / 3) * 4.2, tilt: 0.8 },
    build(v) {
      const B = start(), f = new World(lean(skyAt(ms)), 1); f.advance(T);
      const s = f.body('sun')!, p = f.body(P)!, r = less(p.pos, s.pos), rv = less(p.vel, s.vel), n1 = unit(cross(r, rv)), o = unit(r), fwd = cross(n1, o);
      const mu = GM * (s.m + m), speed = sqrt(perYear(Number(fast)) ** 2 + (2 * mu) / len(r)), g = (Number(aside) * PI) / 180;
      const vel = times(unit(plus(plus(times(o, -cos(g)), fwd, sin(g)), n1, 0.12)), speed), q = new Float64Array([...r, ...vel]);
      drift(q, 0, mu, -v.day * k * DAY); bring(B, who.b, [q[0], q[1], q[2]], [q[3], q[4], q[5]]); return B;
    },
    judge() {
      let c: Crossing | null = null, done: Seen | null = null, a0 = 0; const g = new Gap();
      return (w) => {
        if (done) return done; if (!w.body(P)) return (done = { say: `${n} was destroyed: ${who.name} hit it.`, done: 'lost', close: 0.8, tell: 'Almost too good a shot. Move the day a little.', turn: ['day', (c?.days ?? 1) > 0 ? -1 : 1] });
        const p = w.body(P)!, q = w.body('visitor'); if (!c) { c = new Crossing(w.bodies, P, 'visitor', true); a0 = round1(w, P)!.a; } c.see(w); if (q) g.see(q, p, w.t);
        const slow = q ? calm(len(less(q.pos, p.pos)), 0.12 * (YEAR[P] / 365.25) ** (2 / 3), 0.2) : 1; if (!c.found) return { say: `${cap(who.name)} is on its way.`, slow };
        const o = round1(w, P)!, early = c.days > 0; const there = abs(c.days) < 0.5 ? 'at the same moment as' : `${ago(c.days)} ${early ? 'before' : 'after'}`;
        if (w.t < c.t + YEAR[P] * DAY * 0.4) return { say: `${cap(who.name)} crossed the path of ${n} ${there} ${n}.`, slow };
        if (leaves(w, P)) return (done = { say: `${n} leaves for good, ${plain(inKms(o.speed), 2)} km a second too fast for the Sun.`, done: 'won', close: 1 });
        const what = o.a > a0 * 1.03 ? `It pulled ${n} onto a wider path, but not out.` : o.a < a0 * 0.97 ? `It slowed ${n} down: the path is smaller now.` : `${n} hardly felt it.`;
        return (done = { say: `${cap(who.name)} came ${there} ${n}. ${what}`, done: 'missed', close: near(c.days, YEAR[P] * 0.03), tell: early ? 'It was too early. Let it come later.' : 'It was too late. Let it come sooner.', turn: ['day', early ? 1 : -1] });
      };
    },
  };
};

// ---------------------------------------------------------------- 3. the launch window
/** from, to, speed left when the home planet is behind it (km/s; 0: it is a dial), days to choose from, how near counts (AU), slowest and fastest on the dial */
const launch: Make = (ms, [id, goal, kms, wait, reach, slow, quick, step], start, thin, way) => {
  const H = String(id), Q = String(goal), h = NAME[H], q = NAME[Q], inward = YEAR[Q] < YEAR[H], R = Number(reach), two = !Number(kms), ra = (YEAR[H] / 365.25) ** (2 / 3), rb = (YEAR[Q] / 365.25) ** (2 / 3);
  const half = 0.5 * ((ra + rb) / 2) ** 1.5, end = half * 1.45, wide = max(ra, rb);
  return {
    title: `Send a probe from ${h} to ${q}`,
    text: `A probe leaves ${h}${two ? '' : ` at ${plain(Number(kms))} km a second`}, ${inward ? 'backwards along the path, so that it falls towards the Sun' : 'forwards along the path, so that it climbs away from the Sun'}. After that it only coasts. ${cap(q)} has to be there when it arrives.`,
    win: `The probe comes nearer to ${q} than ${plain(R)} AU, that is ${plain(R * AU_KM, 2)} km.`,
    may: two ? 'Choose the day of the launch and the speed.' : 'Choose the day of the launch. The planets stand where they really will be on that day.',
    over: `The probe misses ${q}.`,
    learned: `This is a launch window. The probe needs months or years for the way, so one has to aim at where the planet will be. ${H === 'earth' || Q === 'earth' ? `The right moment comes back only every ${days(DAY / abs(1 / YEAR[H] - 1 / YEAR[Q]))}.` : 'The right moment comes back, but one has to wait for it.'} Real probes steer a little on the way and get much closer.`,
    dials: [dial('day', 'Launch', 'days from now', 0, Number(wait), Number(wait) > 1000 ? 10 : 1, start[0]), ...(two ? [dial('speed', 'Speed away from the planet', 'km/s', Number(slow), Number(quick), Number(step), start[1])] : [])],
    pace: end / 14, end, view: { id: 'sun', want: wide * 3.7, tilt: 1.05 },
    build(v) {
      const all = skyAt(ms + round(v.day) * 864e5), B = thin ? lean(all, 0.6 * min(ra, rb)) : all, s = get(B, 'sun'), p = get(B, H), dir = times(unit(less(p.vel, s.vel)), inward ? -1 : 1), d = 0.015, sp = perYear(two ? v.speed : Number(kms));
      bring(B, PROBE, plus(less(p.pos, s.pos), dir, d), plus(less(p.vel, s.vel), dir, sqrt(sp * sp + (2 * GM * p.m) / d))); return B;
    },
    judge(v) {
      let c: Crossing | null = null, done: Seen | null = null; const g = new Gap();
      return (w) => {
        if (done) return done; const a = w.body('probe'), b = w.body(Q); if (!a || !b) return (done = w.events.some((e) => e.id === 'probe' && e.by === Q) ? { say: `The probe hit ${q}. That is as near as it gets.`, done: 'won', close: 1 } : { say: 'The probe is lost.', done: 'lost', close: 0 });
        c ??= new Crossing(w.bodies, Q, 'probe', inward); c.see(w); g.see(a, b, w.t); const now = len(less(a.pos, b.pos));
        if (g.least <= R) return (done = { say: `The probe is ${plain(g.least, 2)} AU from ${q}. It is there.`, done: 'won', close: 1 });
        const s = w.body('sun')!, turned = w.t > half * 0.3 && dot(less(a.pos, s.pos), less(a.vel, s.vel)) * (inward ? 1 : -1) > 0;
        if (w.t < end && !(now > g.least * 1.6 + 0.2 * rb && (c.found ? w.t > c.t + 0.25 * half : turned))) return { say: c.found ? `The probe is at the path of ${q}.` : `Day ${round(w.t / DAY)}: the probe is ${plain(now, 2)} AU from ${q}.`, slow: calm(now, 0.15 * rb, 0.3) };
        if (!c.found && c.best > R) return (done = { say: `The probe turned round ${plain(c.best, 2)} AU short of the path of ${q}.`, done: 'missed', close: near(c.best, 0.3 * rb) * 0.5, tell: two ? 'It needs more speed.' : 'Try another day.', turn: two ? ['speed', 1] : ['day', 1] });
        // Each day of waiting moves the place where the probe arrives by a day of the home planet, and the goal by a day of its own: only the difference counts.
        const early = c.days > 0, d = abs(c.days), gain = 1 / YEAR[H] - 1 / YEAR[Q], again = 1 / abs(gain), W = Number(wait), day = v.day; let shift = -c.days / YEAR[Q] / gain;
        for (const s of [shift - again, shift + again]) if (day + s >= 0 && day + s <= W && (day + shift < 0 || day + shift > W)) shift = s;
        const plainly = abs(shift) < 0.35 * again, right = !two && way ? way[0] - day : shift; // planets do not go round evenly: far from the right day only the answer itself knows which chance is meant
        const why = plainly && right * shift > 0 ? `${cap(h)} is ${inward ? 'slower' : 'faster'} than ${q}, so waiting ${shift < 0 ? 'only makes it worse' : 'helps'}. ` : 'That is far from the right day. '; shift = right;
        return (done = { say: `The probe got to the path of ${q} ${ago(d)} ${early ? 'before' : 'after'} ${q}. It came no nearer than ${plain(g.least, 2)} AU.`, done: 'missed', close: near(shift, again * 0.08), tell: `${why}Launch ${shift < 0 ? 'earlier' : 'later'}.`, turn: ['day', shift < 0 ? -1 : 1] });
      };
    },
  };
};

// ---------------------------------------------------------------- 4. the slingshot
/** planet, farthest point of the probe's path (AU), days before the meeting, how far in front it would pass (million km), what is asked, limit, dial up to (m/s), step */
const sling: Make = (ms, [id, far, before, miss, want, limit, most, step], [v0], thin) => {
  const P = String(id), n = NAME[P], T = Number(before) * DAY, X = Number(limit), inwards = want === 'in', rp = (YEAR[P] / 365.25) ** (2 / 3), off = Number(miss), end = T + max(0.55 * T, 0.6 * rp ** 0.5 * DAY * 200);
  return {
    title: inwards ? `Use ${n} to dive towards the Sun` : `Use ${n} as a slingshot`,
    text: `A probe is on its way to ${n} and will pass it in ${Number(before)} days. If you do nothing, it passes ${plain(abs(off))} million km ${off > 0 ? 'in front of' : 'behind'} ${n}. A small push now changes what the pull of ${n} does to it.`,
    win: inwards ? `After ${n} the probe falls to less than ${plain(X)} AU from the Sun, that is ${plain(X * AU_KM, 2)} km.` : `After ${n} the probe is so fast that it leaves the Sun for good.`,
    may: `Give the probe one push to the side. Minus pushes it towards the front of ${n}, plus towards the back.`,
    over: `The probe falls into ${n}, or it goes on circling ${inwards ? 'too far out' : 'the Sun'}.`,
    learned: `${n} drags along what passes behind it, and slows down what passes in front of it. A small push, made early enough, decides between leaving the Sun for ever and falling back to it. Voyager 1 and 2 got the speed to leave for ever in just this way.`,
    dials: [dial('push', 'Push to the side', 'm/s', -Number(most), Number(most), Number(step), v0)],
    pace: end / 15, end, view: { id: P, want: 0.12 * rp ** 0.5, tilt: 1.1 },
    build(v) {
      const all = skyAt(ms), B = thin ? lean(all, 0.5 * rp) : all, f = new World(lean(skyAt(ms), 0.5 * rp), 1); f.advance(T);
      const s = f.body('sun')!, p = f.body(P)!, r = less(p.pos, s.pos), V = less(p.vel, s.vel), n1 = unit(cross(r, V)), o = unit(r), t = cross(n1, o), d = len(r), Q = max(Number(far), d * 1.0001), inner = 1;
      const h = sqrt((GM * 2 * inner * Q) / (inner + Q)), vt = h / d, vr = sqrt(max(0, GM * (2 / d - 2 / (inner + Q)) - vt * vt)), vel = plus(times(o, vr), t, vt), rel = less(vel, V);
      let side = unit(cross(n1, rel)); if (dot(side, V) > 0) side = times(side, -1); // towards the back of the planet
      const q = new Float64Array([...plus(r, side, (-off * 1e6) / AU_KM), ...vel]); drift(q, 0, GM * (1 + p.m), -T);
      bring(B, PROBE, [q[0], q[1], q[2]], plus([q[3], q[4], q[5]], side, perYear(v.push / 1000))); return B;
    },
    judge() {
      let done: Seen | null = null, front = true; const g = new Gap();
      return (w) => {
        if (done) return done; const a = w.body('probe'), p = w.body(P), s = w.body('sun')!; const side = (): string => (front ? 'in front of' : 'behind');
        if (!a || !p) return (done = { say: `The probe fell into ${n}.`, done: 'lost', close: 0.6, tell: inwards ? 'Let it pass farther in front.' : 'Let it pass farther behind.', turn: ['push', inwards ? -1 : 1] });
        const was = g.least, n1 = cross(less(p.pos, s.pos), less(p.vel, s.vel)); g.see(a, p, w.t); if (g.least < was) front = dot(cross(less(a.pos, p.pos), less(a.vel, p.vel)), n1) < 0; // which way round it goes tells the side, however sharp the bend
        const now = len(less(a.pos, p.pos)), o = round1(w, 'probe')!; if (w.t < T * 0.8 || (w.t < end && now < 0.45 * rp ** 0.5) || now < g.least * 3 + 0.02) return { say: now < g.least * 1.01 ? `${plain(now * AU_KM / 1e6, 2)} million km to ${n}.` : `It passed ${plain((g.least * AU_KM) / 1e6, 2)} million km ${side()} ${n}.`, slow: calm(now, 0.035, 0.06) };
        const by = `It passed ${plain((g.least * AU_KM) / 1e6, 2)} million km ${side()} ${n}`, ok = inwards ? !o.free && o.near < X : o.free;
        if (ok) return (done = { say: inwards ? o.near < SUN_R ? `${by} and falls straight into the Sun.` : `${by} and falls to ${plain(o.near, 2)} AU from the Sun.` : `${by} and leaves the Sun for good.`, done: 'won', close: 1 });
        const wide = Math.log(max(1e-9, g.least / (5e6 / AU_KM)));
        if (!inwards) return (done = { say: `${by}. ${front ? `That made it slower: it stays within ${plain(o.far, 2)} AU of the Sun.` : `That made it faster, but it still comes back from ${plain(o.far, 2)} AU.`}`, done: 'missed', close: front ? near(3 + max(0, wide), 1.5) : near(1.6 * rp / (o.far - rp * 0.9), 1.2), tell: front ? 'It has to pass behind the planet.' : 'Let it pass nearer, but still behind.', turn: ['push', front ? 1 : -1] });
        const over = dot(cross(less(a.pos, s.pos), less(a.vel, s.vel)), n1) < 0 || o.free; // it was bent so sharply that it now goes the wrong way round
        return (done = { say: `${by}. ${o.free ? 'That made it so fast that it leaves the Sun.' : `Now it comes no nearer to the Sun than ${plain(o.near, 2)} AU.`}`, done: 'missed', close: near((o.free ? rp : o.near - X) / rp + (front ? 0 : 0.6), 0.3), tell: !front ? 'It has to pass in front of the planet.' : over ? 'Let it pass a little farther away, still in front.' : 'Let it pass nearer, but still in front.', turn: ['push', !front || over ? -1 : 1] });
      };
    },
  };
};

// ---------------------------------------------------------------- 5. a world in the life zone
/** Stars whose names one may know: weight at birth and age as in src/physics/places.ts and src/main.ts, where the sources are. */
export const NAMED: Record<string, [called: string, mass: number, R: number, T: number, L: number]> = { // measured, all from docs/credits-places.md: weight, size and light in Suns, heat in kelvin
  proxima: ['Proxima Centauri, the nearest star after the Sun, small and red', 0.1221, 0.141, 2900, 0.00151], alpha: ['Alpha Centauri A, a near neighbour much like the Sun', 1.0788, 1.2175, 5795, 1.5059],
  trappist: ['TRAPPIST-1, a tiny red star with seven planets of its own', 0.0898, 0.1192, 2566, 0.000553], cancri: ['55 Cancri, a star with five known planets', 0.905, 0.98, 5198, 0.582],
};
/** A star with a name as it was measured, any other ("0.4@5": weight at birth in Suns, age in billion years) as the page's own story of the stars has it. */
export const starOf = (which: string): { mass: number; R: number; T: number; L: number } => { const own = NAMED[which]; if (own) return { mass: own[1], R: own[2], T: own[3], L: own[4] }; const [birth, age] = which.split('@').map(Number); return makeTrack(birth).at(age * 1e9); };
/** the star: a name, or its weight at birth (Suns) and age (billion years) as "0.4@5"; where Earth starts (AU; 0: it is a dial), farthest on the dial, its step, fastest (km/s), its step */
const zone: Make = (ms, [which, at0, far, s1, fast, s2], start) => {
  const own = NAMED[String(which)], [birth, age] = own ? [0, 0] : String(which).split('@').map(Number), st = starOf(String(which)), z = zoneOf(st.L, st.T)!, turn = 2 * PI * sqrt(((z.inner + z.outer) / 2) ** 3 / (GM * st.mass)), two = !Number(at0);
  const hue = st.T < 3900 ? 'red' : st.T < 5200 ? 'orange' : st.T < 6000 ? 'yellow' : 'white', old = `${age < 1 ? `${round(age * 1000)} million` : `${plain(age, 3)} billion`} years old`, giant = st.R > 6;
  const words = own ? own[0] : birth === 1 ? `the Sun when it is ${old}${giant ? ' and has become a red giant' : ''}` : `${hue === 'orange' ? 'an' : 'a'} ${hue} star, ${old}, with ${plain(st.mass * 100, 2)}% of the Sun’s weight`;
  return {
    title: birth === 1 ? 'Find Earth a place under an older Sun' : own ? `Find Earth a place at ${own[0].split(',')[0]}` : 'Find Earth a place under another star',
    text: `This is ${words}. It gives ${st.L > 1.15 ? `${plain(st.L, 2)} times as much light as the Sun today` : st.L > 0.87 ? 'about as much light as the Sun today' : st.L > 0.01 ? `${plain(st.L * 100, 2)}% of the light of our Sun` : `${plain(1 / st.L, 2)} times less light than our Sun`}. ${two ? 'Put Earth where water stays liquid, and give it the speed to stay there.' : `Earth is put ${plain(Number(at0))} AU from it, where water stays liquid. Give it the speed to stay there.`}`,
    win: 'For one whole turn Earth never leaves the life zone, the band in the picture where water can stay liquid.',
    may: two ? 'Choose how far from the star Earth starts, and how fast it flies sideways. From the Sun, Earth is 1 AU away.' : 'Choose how fast Earth flies sideways.',
    over: 'Earth gets too hot or too cold on its way, or falls into the star.',
    learned: 'At each distance only one speed gives a round path. Slower, and the world falls in and bakes. Faster, and it swings out and freezes. A weak star has its life zone close by, and close by a world has to be quick: around the smallest stars a year there lasts only days.',
    dials: [...(two ? [dial('far', 'Distance from the star', 'AU', Number(s1), Number(far), Number(s1), start[0])] : []), dial('speed', 'Speed', 'km/s', 0, Number(fast), Number(s2), start[two ? 1 : 0])],
    pace: turn / 13, end: turn * 2, view: { id: 'sun', want: z.outer * 4, tilt: 1, zone: true },
    build(v) {
      const all = skyAt(ms), s = get(all, 'sun'), e = get(all, 'earth'), r = less(e.pos, s.pos), n = unit(cross(r, less(e.vel, s.vel))), o = unit(r);
      Object.assign(s, { name: own ? own[0].split(',')[0] : birth === 1 ? 'The Sun' : 'The star', kind: 'star', m: st.mass, r: st.R * SUN_R, T: st.T, L: st.L, pos: [0, 0, 0], vel: [0, 0, 0] }); e.pos = times(o, two ? v.far : Number(at0)); e.vel = times(cross(n, o), perYear(v.speed)); return [s, e];
    },
    judge(v) {
      let done: Seen | null = null, lo = Infinity, hi = 0, dir: V3 | null = null, was = 0, turned = 0; const at = two ? v.far : Number(at0), circle = sqrt((GM * st.mass) / at);
      return (w) => {
        if (done) return done; const s = w.body('sun')!, e = w.body('earth'); const slow = perYear(v.speed) < circle, inside = at >= z.inner && at <= z.outer;
        const verdict = (say: string, off: number, how: 'lost' | 'missed'): Seen => (done = { say, done: how, close: near(off, 0.5), ...(!inside ? { tell: at < z.inner ? 'Start farther out: it is too hot there.' : 'Start closer in: it is too cold there.', turn: ['far', at < z.inner ? 1 : -1] as [string, 1 | -1] } : { tell: slow ? 'It needs more speed.' : 'It needs less speed.', turn: ['speed', slow ? 1 : -1] as [string, 1 | -1] }) });
        const wrong = (inside ? 0 : abs(Math.log(at / (at < z.inner ? z.inner : z.outer)))) + abs(Math.log(perYear(v.speed) / circle));
        if (!e) return verdict('Earth fell into the star.', wrong, 'lost');
        const r = less(e.pos, s.pos), d = len(r), o = round1(w, 'earth')!; lo = min(lo, d); hi = max(hi, d); if (!dir) dir = unit(r); const deg = acos(max(-1, min(1, dot(unit(r), dir)))); if (dot(cross(dir, r), cross(r, less(e.vel, s.vel))) >= 0) turned = max(turned, deg); else turned = max(turned, 2 * PI - deg);
        const round2 = turned > PI && deg < was && deg < 0.3; was = deg;
        const say = (x: number, y: number): string => (x < z.inner && y > z.outer ? `Earth goes from ${plain(x, 2)} to ${plain(y, 2)} AU: first it bakes, then it freezes.` : x < z.inner ? `Earth comes as near as ${plain(x, 2)} AU. That is too hot.` : `Earth goes out to ${plain(y, 2)} AU. That is too cold.`);
        if ((o.free && d > z.outer * 2.5) || d > z.outer * 6) return verdict('Earth flies away from the star and freezes.', wrong, 'missed');
        if (!o.free && w.t > 0.35 * turn && (turned > 2 * PI - 0.35 || round2 || w.t > 1.05 * 2 * PI * sqrt(o.a ** 3 / (GM * st.mass)) || (!inside && w.t > turn) || w.t > turn * 1.8)) { const x = min(lo, o.near), y = max(hi, o.far); return x >= z.inner && y <= z.outer ? (done = { say: `Earth stays between ${plain(x, 2)} and ${plain(y, 2)} AU. The seas stay liquid.`, done: 'won', close: 1 }) : x < st.R * SUN_R ? verdict('Earth falls into the star.', wrong, 'lost') : verdict(say(x, y), wrong, 'missed'); }
        return { say: `Earth is ${plain(d, 2)} AU from the star. Water stays liquid from ${plain(z.inner, 2)} to ${plain(z.outer, 2)} AU.` };
      };
    },
  };
};

// ---------------------------------------------------------------- 6. a star passes
/** weight of the star (Suns), direction it passes (degrees), who has to go, dial from and to (AU), step */
const star: Make = (ms, [suns, turn, who, from, to, step], [v0], thin) => {
  const m = Number(suns), go = String(who).split('+').filter((x) => x !== 'none'), stay = PLANETS.filter((id) => !go.includes(id)), vis = visitor(m), end = 34;
  return {
    title: go.length ? `Let a star take ${go.length > 2 ? `${go.length} planets` : names(go)}` : 'Let a star pass and keep all planets',
    text: `${vis.a} It flies through the solar system and is gone again. How near it comes to the Sun decides which planets are lost.`,
    win: `${names(go)} ${go.length > 1 ? 'leave' : 'leaves'} the Sun for good. The other ${stay.length} planets stay.`,
    may: 'Choose how near the star comes to the Sun. 1 AU is as far as Earth is from the Sun.',
    over: 'A planet that should stay is lost, or one that should go stays.',
    learned: 'The outer planets are held only weakly, so a passing star takes them first. Our planets still go round on almost round paths, so nothing like this can have happened since they were young. The next close visitor, Gliese 710, will pass in 1.3 million years, more than 10,000 times as far from the Sun as Earth is: far too far away to do this.',
    dials: [dial('near', 'How near it comes', 'AU', Number(from), Number(to), Number(step), v0)],
    pace: end / 18, end, view: { id: 'sun', want: 95, tilt: 0.9 },
    build(v) {
      const all = skyAt(ms), B = thin ? lean(all, typeof thin === 'number' ? thin : 0.9) : all, mu = GM * (1 + m), D = 60, q = v.near, vi = perYear(20), e = 1 + (q * vi * vi) / mu, p = q * (1 + e), nu = -acos(max(-1, min(1, (p / D - 1) / e))), k = sqrt(mu / p), g = (Number(turn) * PI) / 180, i = 0.2;
      const flat = (x: number, y: number): V3 => [x * cos(g) - y * cos(i) * sin(g), x * sin(g) + y * cos(i) * cos(g), y * sin(i)];
      bring(B, vis.b, flat(D * cos(nu), D * sin(nu)), flat(-k * sin(nu), k * (e + cos(nu)))); return B;
    },
    judge() {
      let done: Seen | null = null, here: string[] = []; const g = new Gap();
      return (w) => {
        if (done) return done; if (!here.length) here = PLANETS.filter((id) => w.body(id)); const s = w.body('sun')!, x = w.body('visitor'); if (x && s) g.see(x, s, w.t); const lost = here.filter((id) => !w.body(id) || leaves(w, id) || orbitOf(w, id)!.around.id === 'visitor'), broke = here.find((id) => !w.body(id));
        if (w.t < end) return { say: x && len(less(x.pos, s.pos)) > g.least * 1.01 ? (lost.length ? `Too fast for the Sun right now: ${few(lost)}.` : 'No planet is lost so far.') : `The star is ${plain(len(less(x?.pos ?? s.pos, s.pos)), 2)} AU from the Sun.` };
        const more = lost.filter((id) => !go.includes(id)), miss = go.filter((id) => !lost.includes(id)); if (!more.length && !miss.length && !broke) return (done = { say: `${names(go)} ${go.length > 1 ? 'are' : 'is'} gone, and all the others stay.`, done: 'won', close: 1, lost });
        const near2 = more.length >= miss.length; return (done = { say: `${lost.length ? `Lost: ${few(lost)}.` : 'All planets stay.'} ${more.length ? `${cap(few(more))} should have stayed.` : `${names(miss)} should be gone, too.`}`, done: 'missed', close: near(more.length + miss.length, 1.5), tell: near2 ? 'Keep the star farther away.' : 'Let the star come nearer.', turn: ['near', near2 ? 1 : -1], lost });
      };
    },
  };
};

// ---------------------------------------------------------------- 7. a moon falls past its planet
/** moon, what is asked (pass or ring), how near it has to come (km), dial up to (%), step */
const moon: Make = (ms, [id, what, limit, most, step], [v0], thin) => {
  const M = String(id), B0 = skyAt(ms), m0 = get(B0, M), P = m0.parent!, n = NAME[M], N = cap(n), p = NAME[P], ring = what === 'ring', L = Number(limit), h0 = get(B0, P), d0 = len(less(m0.pos, h0.pos)), T = 2 * PI * sqrt(d0 ** 3 / (GM * (h0.m + m0.m))), roche = rocheDistance(m0, h0) * AU_KM;
  const kmOf = (x: number): string => `${plain(round((x * AU_KM) / 1000) * 1000, 3)} km`;
  return {
    title: ring ? `Turn ${n} into a ring` : `Let ${n} skim past ${p}`,
    text: ring ? `Slow ${n} down so that it falls towards ${p}. If it comes too near, the pull of ${p} tears it to pieces. If it falls too steeply, it hits ${p}.` : `Slow ${n} down so that it falls past ${p}, as near as you dare. Too near, and ${p} pulls it to pieces.`,
    win: ring ? `${N} breaks up before it touches ${p}.` : `${N} passes ${p} nearer than ${plain(L)} km and stays in one piece.`,
    may: `Choose how much of its speed ${n} keeps. Today it circles at ${plain(inKms(len(less(m0.vel, h0.vel))), 2)} km a second.`,
    over: ring ? `${N} hits ${p}, or passes in one piece.` : `${N} breaks up, hits ${p}, or passes too far away.`,
    learned: `A moon that comes too near is pulled harder on its near side than on its far side, until it comes apart. For ${n} that happens about ${plain(roche, 2)} km from the middle of ${p}. The rubble spreads into a ring. ${P === 'saturn' ? 'Perhaps Saturn’s rings were made like this.' : 'Saturn’s rings may have come from a moon that got too near.'}`,
    dials: [dial('speed', 'Speed it keeps', '%', 0, Number(most), Number(step), v0)],
    pace: T / 24, end: T * 0.62, view: { id: P, want: d0 * 2.6, tilt: 0.9 },
    build(v) { const all = skyAt(ms), B = thin ? lean(all, 0, MOONS[P]) : all, a = get(B, M), h = get(B, P); a.vel = plus(h.vel, less(a.vel, h.vel), v.speed / 100); return B; },
    judge() {
      let done: Seen | null = null; const g = new Gap();
      return (w) => {
        if (done) return done; const a = w.body(M), h = w.body(P)!; const up = (say: string, close: number, how: 'lost' | 'missed', way: 1 | -1): Seen => (done = { say, done: how, close, tell: way > 0 ? `Let ${n} keep more of its speed.` : `Take more speed away.`, turn: ['speed', way] });
        if (!a) { const e = w.events.find((q) => q.id === M || q.by === M); if (e?.kind === 'shredded') return ring ? (done = { say: `${N} is pulled to pieces. The rubble spreads round ${p}.`, done: 'won', close: 1 }) : up(`${N} came too near and was pulled to pieces.`, 0.75, 'lost', 1); return up(`${N} fell onto ${e?.by === P || !e?.by ? p : NAME[e.by] ?? 'something'}.`, ring ? 0.6 : 0.4, 'lost', 1); }
        g.see(a, h, w.t); const d = len(less(a.pos, h.pos)), past = d > g.least * 1.25 && w.t > g.t && w.t > T * 0.05;
        if (!past && w.t < T * 0.6) return { say: `${N} is ${kmOf(d)} from ${p}.`, slow: calm(d, 0.35 * d0, 0.15) };
        const km = g.least * AU_KM; if (!ring && km <= L) return (done = { say: `${N} passed ${p} at ${kmOf(g.least)} and is still in one piece.`, done: 'won', close: 1 });
        return up(`${N} passed ${p} at ${kmOf(g.least)}, in one piece. ${ring ? 'That is too far away to break it.' : 'It has to come nearer.'}`, near(Math.log(km / (ring ? roche : L)), 0.7), 'missed', -1);
      };
    },
  };
};

// ---------------------------------------------------------------- 8. the Sun loses weight
/** who has to go, days to choose from (0: no choice), dial from and to (%), step */
const lighter: Make = (ms, [who, wait, from, to, step], start, thin) => {
  const go = String(who).split('+'), stay = PLANETS.filter((id) => !go.includes(id)), W = Number(wait), end = 20, short = go.length <= stay.length;
  return {
    title: short ? `Take ${names(go)} from the Sun` : `Leave the Sun only ${names(stay)}`,
    text: `Make the Sun lighter in one moment. It then holds its planets less well, and some fly away. ${short ? `Only ${names(go)} may go.` : `Only ${names(stay)} may stay.`}`,
    win: short ? `${names(go)} ${go.length > 1 ? 'leave' : 'leaves'} the Sun for good, and the other ${stay.length} planets stay.` : `${names(stay)} ${stay.length > 1 ? 'stay' : 'stays'} with the Sun, and the other ${go.length} planets leave for good.`,
    may: W ? 'Choose the day, and how much of the Sun is taken away.' : 'Choose how much of the Sun is taken away.',
    over: 'A planet that should stay is lost, or one that should go stays.',
    learned: 'On a round path a planet is lost when half of the Sun is gone. Real paths are a little oval. A planet that is near the Sun just now is fast and gets away more easily; one that is far out just now is slow and stays longer. So it depends on the day who goes first.',
    dials: [...(W ? [dial('day', 'The day', 'days from now', 0, W, 1, start[1])] : []), dial('part', 'Part of the Sun taken away', '%', Number(from), Number(to), Number(step), start[0])],
    pace: end / 16, end, view: { id: 'sun', want: 26, tilt: 0.9 },
    build(v) { const all = skyAt(ms + round(v.day ?? 0) * 864e5), B = thin ? lean(all) : all; get(B, 'sun').m *= 1 - v.part / 100; return B; },
    judge() {
      let done: Seen | null = null;
      return (w) => {
        if (done) return done; const lost = PLANETS.filter((id) => !w.body(id) || leaves(w, id)); if (w.t < end) return { say: lost.length ? `Too fast to come back: ${few(lost)}.` : 'All planets still circle the Sun.' };
        const more = lost.filter((id) => !go.includes(id)), miss = go.filter((id) => !lost.includes(id)); if (!more.length && !miss.length) return (done = { say: `Gone for good: ${names(lost)}. The rest stays.`, done: 'won', close: 1 });
        const less1 = more.length >= miss.length; return (done = { say: `${lost.length ? `Gone for good: ${few(lost)}.` : 'No planet has left.'} ${more.length ? `${cap(few(more))} should have stayed.` : `${names(miss)} should be gone${lost.length ? ', too' : ''}.`}`, done: 'missed', close: near(more.length + miss.length, 2.5), tell: less1 ? 'Take away less.' : 'Take away more.', turn: ['part', less1 ? -1 : 1] });
      };
    },
  };
};

// ---------------------------------------------------------------- 9. a shot at the Moon
/** speed (km/s; 0: it is a dial), how near counts (km), slowest and fastest on the dial */
const shot: Make = (ms, [kms, reach, slow, quick], start, thin) => {
  const two = !Number(kms), R = Number(reach), base = thin ? lean(skyAt(ms), 0, ['moon']) : skyAt(ms), E = get(base, 'earth'), M = get(base, 'moon'), d0 = len(less(M.pos, E.pos)), T = 7 * DAY;
  const hours = (d: number): string => { const x = abs(d) * 24; return x < 47.5 ? `${max(1, round(x))} hour${round(x) <= 1 ? '' : 's'}` : `${about(x / 24)} days`; };
  return {
    title: 'Shoot at the Moon',
    text: `A cannon stands on Earth, as in Jules Verne’s story of 1865, and shoots straight up${two ? '' : ` at ${plain(Number(kms), 4)} km a second`}. The Moon is ${plain(round((d0 * AU_KM) / 1000) * 1000)} km away today and moves on while the shell flies. Think of the air as gone.`,
    win: `The shell comes nearer to the Moon than ${plain(R)} km, or hits it.`,
    may: `Choose how far ahead of the Moon you aim${two ? ', and how fast the shell leaves the cannon' : ''}.`,
    over: 'The shell falls back to Earth or flies past.',
    learned: 'The Moon runs 13 degrees along its path every day, so one has to aim well ahead of it. A shell that is only just fast enough needs almost five days and gets there at a crawl. With 11.0 km a second it turns back halfway, with 11.1 it reaches the Moon, and from 11.2 on Earth cannot hold it at all.',
    dials: [dial('aim', 'Aim ahead of the Moon', '°', 0, 90, 1, start[0]), ...(two ? [dial('speed', 'Speed of the shell', 'km/s', Number(slow), Number(quick), 0.05, start[1])] : [])],
    pace: T / 24, end: T, view: { id: 'earth', want: d0 * 2.7, tilt: 1.1 },
    build(v) {
      const B = thin ? lean(skyAt(ms), 0, ['moon']) : skyAt(ms), e = get(B, 'earth'), m = get(B, 'moon'), s = get(B, 'sun'), r = less(m.pos, e.pos), n = unit(cross(r, less(m.vel, e.vel))), o = unit(r), f = cross(n, o), g = (v.aim * PI) / 180, dir = plus(times(o, cos(g)), f, sin(g));
      bring(B, { ...PROBE, name: 'The shell' }, plus(less(e.pos, s.pos), dir, e.r + 1 / AU_KM), plus(less(e.vel, s.vel), dir, perYear(two ? v.speed : Number(kms)))); return B;
    },
    judge() {
      let done: Seen | null = null, top = 0, f0 = 0, a0 = 0, t0 = -1, off: number | null = null; const g = new Gap();
      return (w) => {
        if (done) return done; const a = w.body('probe'), e = w.body('earth')!, m = w.body('moon')!;
        if (!a) return (done = w.events.some((x) => x.id === 'probe' && x.by === 'moon') ? { say: 'The shell hit the Moon.', done: 'won', close: 1 } : { say: `The shell fell back to Earth from ${plain(round((top * AU_KM) / 1000) * 1000)} km.`, done: 'lost', close: 0.2, tell: two ? 'It needs more speed.' : 'Aim elsewhere.', turn: two ? ['speed', 1] : ['aim', 1] });
        g.see(a, m, w.t); const x = less(a.pos, e.pos), y = less(m.pos, e.pos), d = len(x), n = unit(cross(y, less(m.vel, e.vel))), ahead = atan2(dot(cross(y, x), n), dot(y, x)), f = d - len(y); top = max(top, d);
        if (g.least * AU_KM <= R) return (done = { say: `The shell is ${plain(g.least * AU_KM, 2)} km from the Moon. That is near enough.`, done: 'won', close: 1 });
        if (off === null && t0 >= 0 && f0 < 0 && f >= 0) off = a0 + ((ahead - a0) * -f0) / (f - f0); f0 = f; a0 = ahead; t0 = w.t;
        const falls = d < top * 0.97 && off === null; if (falls) return (done = { say: `The shell turns round ${plain(round((top * AU_KM) / 1000) * 1000)} km from Earth and falls back.`, done: 'missed', close: near((len(y) - top) / len(y), 0.5) * 0.6, tell: two ? 'It needs more speed.' : 'Aim elsewhere.', turn: two ? ['speed', 1] : ['aim', 1] });
        if (off === null || (w.t < T && d < len(y) * 1.12 && !(f < 0))) return { say: `${plain(round((d * AU_KM) / 1000) * 1000)} km from Earth, ${plain(round((len(less(a.pos, m.pos)) * AU_KM) / 1000) * 1000)} km from the Moon.`, slow: calm(len(less(a.pos, m.pos)), 0.3 * len(y), 0.3) };
        const early = off > 0, hrs = off / (2 * PI) * 27.32; return (done = { say: `The shell got to the Moon’s path ${hours(hrs)} ${early ? 'before' : 'after'} the Moon.`, done: 'missed', close: near(off, 0.35), tell: `${early ? 'Aim less far ahead' : 'Aim farther ahead'}${two ? (early ? ', or make the shell slower' : ', or make the shell faster') : ''}.`, turn: ['aim', early ? -1 : 1] });
      };
    },
  };
};

export const KINDS: Record<string, Make> = { year, out, launch, sling, zone, star, moon, lighter, shot };
export { EARTH_M, JUPITER, YEAR, NAME };
/** Plays a whole try. `step`: years between two looks, as the page takes them; `on` hears each look. */
export function play(p: Puzzle, v: Values, step = p.end / 900, on?: (s: Seen, w: World) => void, crumbs = 40): Seen & { t: number; world: World } {
  const w = new World(p.build(v), crumbs), j = p.judge(v); let s = j(w); while (!s.done && w.t < p.end * 1.5) { w.advance(step); s = j(w); on?.(s, w); }
  return { ...s, t: w.t, world: w };
}
