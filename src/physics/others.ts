// Is anybody else out there? The Drake equation, played out in our own galaxy.
// Measured: how many stars are born, how many of them have a suitable world, how far our own radio has come. Unknown: how often life begins, how often it
// comes to send signals, how long it goes on. Those three are the dials. Which place and which year is chance: seeded, so that the same dials always give
// the same galaxy, and a dial that is turned up adds new ones without moving the old. Every number and its source: docs/credits-others.md.
import { plain, span } from './facts.ts';
import type { Fact } from '../types.ts';

const { min, max, exp, log, sqrt, abs, cos, sin, PI, floor, expm1 } = Math;
const clamp = (x: number, a = 0, b = 1): number => min(b, max(a, x));

// ---------------------------------------------------------------- measured
/** Stars born in the Milky Way each year: 1.65 Suns' worth of gas (Licquia and Newman 2015), 0.57 Suns for a mean new star (Kroupa 2001). */
export const STARS_A_YEAR = 1.65 / 0.574;
/** Rocky worlds with the right warmth for each star: 0.37 to 0.60 for stars like the Sun (Bryson and others 2021), 0.16 for the many small red ones (Dressing and Charbonneau 2015). */
export const WORLDS = 0.3;
/** Our television began to leave Earth in 1936. Light years, so also years. */
export const FIRST = 1936, NOW = 2026, OURS = NOW - FIRST;
export const STARS_NEAR = 339 / ((4 / 3) * PI * 32.616 ** 3); // stars and star pairs in a cubic light year round here: 339 within 10 parsecs (Reyle and others 2021)
/** The Sun's distance from the centre, light years. The galaxy's own axes: x from the Sun's side to the centre, z up. */
export const SUN: readonly [number, number, number] = [-26670, 0, 68];
export const EDGE = 52_000; // light years from the centre, where the picture's disc thins out
const DISC = 8480, THIN = 980, THICK = 2900, BULGE = 0.3, BAR = [2280, 1440, 590], TILT = (27 * PI) / 180; // Bland-Hawthorn and Gerhard 2016, as src/scene/galaxy.ts has them
const OLD = 1e10; // years: before that there were few worlds made of rock

// ---------------------------------------------------------------- the time line
/** Parts of the time line: the past until today; our own call, close by; what comes next. */
export const TODAY = 0.5, NEXT = 0.665;
export const FUTURE = 60_000; // years
const STRETCH = 160_000; // years of the past, if enough happens in them
const CROSS = 100_000; // years after which no call that has ended is left in the disc

export interface Setting { life: number; send: number; lasts: number; worlds: number; luck: number }
/** One civilisation: where (light years from the centre, galaxy axes), and the years it begins and stops sending. Year 0 is today. */
export interface Sender { x: number; y: number; z: number; from: number; to: number; ring: boolean; far: number /* light years to the farthest rim of the disc */; sun: number /* light years to the Sun */ }
/** A call that reaches somebody who is there to hear it. */
export interface Heard { by: Sender; of: Sender; t: number; apart: number; still: boolean /* the sender still sends */; answered: number /* year the answer is back in time, or NaN */ }
export interface Told { at: number; t: number; when: string; text: string; heard?: Heard }
export interface Skies {
  s: Setting; rate: number /* new senders a year */; mean: number /* sending at one time */; span: number /* years of the past that are shown */;
  flock: Float64Array /* the same as `all`, ROW numbers each: x, y, z, from, to, ring, far, sun. Tens of thousands of objects would hold the picture up */; all: Sender[]; share: number /* of all senders, how many are drawn */; rings: number /* of the drawn ones, how many have a ring */; counted: boolean /* few enough to count one by one */; exact: boolean /* and to follow who hears whom */; ours: Sender;
  heard: Heard[]; pairs: Heard[]; told: Told[]; knots: Knot[];
  near: number /* half the time the nearest of an average number is closer to the Sun than this */; front: Heard[] /* who hears our own call */;
  apart: number /* typical distance from one of them to the next, if there is a next one */; ever: number /* answers one of them can expect in its time */;
}
export const ROW = 8;
interface Knot { u: number; t: number; wait: boolean }

const rng = (seed: number) => (): number => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

/** A place where stars are: 70% in the disc, 30% in the bulge, as their mass is. */
function place(r: () => number): [number, number, number] {
  const bell = (): number => sqrt(-2 * log(1 - r() * 0.999999)) * cos(2 * PI * r());
  if (r() < BULGE) {
    const k = r() < 0.35 ? 0.766 : 1.816, u = bell() * BAR[0] * k, v = bell() * BAR[1] * k, w = bell() * BAR[2] * k;
    return [-u * cos(TILT) - v * sin(TILT), u * sin(TILT) - v * cos(TILT), w];
  }
  let R = Infinity; while (R > EDGE) R = -DISC * log((1 - r()) * (1 - r()));
  const a = 2 * PI * r(), h = r() < 0.12 ? THICK : THIN;
  return [R * cos(a), R * sin(a), -h * log(1 - r() * 0.999) * (r() < 0.5 ? -1 : 1)];
}
export const between = (a: { x: number; y: number; z: number }, b: { x: number; y: number; z: number }): number => sqrt((a.x - b.x) ** 2 + (a.y - b.y) ** 2 + (a.z - b.z) ** 2);

// ---------------------------------------------------------------- how far apart things are
// Counted once, with 40 million places for the Sun, 450 million pairs, and up to 100,000 whole galaxies for the nearest neighbour; the tests throw the dice again.
/** The share of all stars closer to the Sun than 1,500 light years x 1.25 to the power of 0, 1, 2 ... */
const SUN_SHARE = [0.0002775, 0.0004894, 0.0008502, 0.001445, 0.002427, 0.004011, 0.006598, 0.01082, 0.01782, 0.02966, 0.05042, 0.08938, 0.1783, 0.4672, 0.755, 0.8907, 0.9644, 0.9942, 1];
/** The share of all pairs that are closer to each other than 200 light years x 1.4 to the power of 0, 1, 2 ... */
const PAIR_SHARE = [0.0000264, 0.00007233, 0.0001955, 0.0005212, 0.001371, 0.003477, 0.008385, 0.01892, 0.03945, 0.0754, 0.1325, 0.2156, 0.3289, 0.4757, 0.6495, 0.8184, 0.9428, 0.9933, 0.9998, 1];
/** With so many others in the galaxy, half of all have the next one closer than this, light years. With fewer than one: if there is one at all. */
const NEXT_ONE = [[0, 16_646], [1, 13_851], [3, 9834], [10, 5574], [30, 3557], [100, 2292], [300, 1577], [1000, 1050], [3000, 728], [1e4, 488], [3e4, 339], [1e5, 226]] as const;
const share = (table: readonly number[], first: number, step: number, d: number): number => { const x = log(d / first) / log(step), i = floor(x); return x <= 0 ? table[0] * (d / first) ** 3 : i >= table.length - 1 ? 1 : table[i] * (table[i + 1] / table[i]) ** (x - i); };
/** The share of all stars that lie within `d` light years of the Sun. Close by from the measured disc, farther out counted. */
export function nearSun(d: number): number {
  const D = 1500; if (d >= D) return share(SUN_SHARE, D, 1.25, d);
  const thin = (h: number, q: number): number => { let s = 0; const n = 24; for (let i = 0; i < n; i++) { const z = ((i + 0.5) / n) * q; s += PI * (q * q - z * z) * exp(-z / h) / h; } return (s * q) / n; };
  const R = -SUN[0], ground = ((1 - BULGE) * exp(-R / DISC)) / (2 * PI * DISC * DISC * (1 - (1 + EDGE / DISC) * exp(-EDGE / DISC))); return min(SUN_SHARE[0], ground * (0.88 * thin(THIN, d) + 0.12 * thin(THICK, d)));
}
export const nearPair = (d: number): number => share(PAIR_SHARE, 200, 1.4, d);
/** Half the time the nearest of `n` senders is closer to the Sun than this. */
export function nearestOf(n: number): number { if (n <= Math.LN2) return Infinity; let a = 0, b = EDGE * 2; for (let i = 0; i < 60; i++) { const m = (a + b) / 2; if (n * nearSun(m) < Math.LN2) a = m; else b = m; } return b; }
/** The same for one of them and the next. */
export function nextOf(n: number): number {
  const t = NEXT_ONE, z = t[t.length - 1]; if (n >= z[0]) return z[1] * (z[0] / n) ** (1 / 3); let i = 1; while (t[i][0] < n) i++;
  const [n0, d0] = t[i - 1], [n1, d1] = t[i]; return i === 1 ? d0 + (d1 - d0) * n : d0 * (d1 / d0) ** (log(n / n0) / log(n1 / n0));
}
/** How many answers one sender can expect in its time, if everybody answers at once. Two who both last L years and stand d apart can do it if the second
 *  begins in a stretch of 2 (L - d) years, and only if 2 d is less than L. */
function answers(rate: number, lasts: number): number { const n = 400, a = log(10), b = log(min(lasts / 2, EDGE * 2.4)); let s = 0, was = 0; for (let i = 1; i <= n && b > a; i++) { const p = nearPair(exp(a + ((b - a) * i) / n)); s += (p - was) * 2 * (lasts - exp(a + ((b - a) * (i - 0.5)) / n)); was = p; } return rate * s; }

// ---------------------------------------------------------------- the galaxy of one setting
const DICE = 1982; // the first throw of the dice, chosen so that the first picture tells something
const TOP = 13_000; // at most so many at once
const LIMITS = { life: [1, 1e12], send: [1, 1e6], lasts: [100, 1e9], worlds: [0.05, 1.5], luck: [1, 999] } as const;
const USUAL: Setting = { life: 100, send: 50, lasts: 5000, worlds: WORLDS, luck: 1 };
export function settingOf(p: Record<string, number | string>): Setting {
  const get = (k: keyof Setting): number => { const v = Number(p[k] ?? USUAL[k]); return clamp(Number.isFinite(v) ? v : USUAL[k], LIMITS[k][0], LIMITS[k][1]); };
  return { life: get('life'), send: get('send'), lasts: get('lasts'), worlds: get('worlds'), luck: Math.round(get('luck')) };
}
/** New senders in the whole galaxy each year, and how many send at one time (Drake's N). */
export const rateOf = (s: Setting): number => (STARS_A_YEAR * s.worlds) / (s.life * s.send);
export const meanOf = (s: Setting): number => rateOf(s) * s.lasts;

/** The dice for one kind of sender, thrown once and kept: how rare a galaxy may be and still have it, its place, and three more numbers. */
const thrown = new Map<string, { data: Float64Array; n: number; sum: number; steps: () => number }>();
function throws(luck: number, kind: number, count: number): Float64Array {
  const key = `${luck} ${kind}`; let c = thrown.get(key); if (!c) { if (thrown.size > 12) thrown.clear(); thrown.set(key, (c = { data: new Float64Array(7 * 256), n: 0, sum: 0, steps: rng((luck + DICE) * 7919 + kind * 104_729) })); }
  while (c.sum < count && c.n < 60_000) {
    c.sum -= log(1 - c.steps() * 0.999999); if (c.n * 7 + 7 > c.data.length) { const more = new Float64Array(c.data.length * 2); more.set(c.data); c.data = more; }
    const r = rng((luck + DICE) * 15_485_863 + kind * 32_452_843 + c.n * 2_654_435), p = place(r); const d = c.data, o = 7 * c.n++; d[o] = c.sum; d[o + 1] = p[0]; d[o + 2] = p[1]; d[o + 3] = p[2]; d[o + 4] = r(); d[o + 5] = r(); d[o + 6] = r();
  }
  return c.data.subarray(0, 7 * c.n);
}
/** Throws some dice ahead of time, so that a first step to many senders does not stop the picture. `lights`: at most so many are drawn. True when there are enough. */
export function ahead(luck: number, lights: number, some = 250): boolean { for (const [kind, all] of [[1, 1], [3, 1.6], [4, 0.61]] as const) { const have = thrown.get(`${luck} ${kind}`)?.sum ?? 0, want = all * min(lights, 12_400); if (have < want) { throws(luck, kind, min(want, have + some)); return false; } } return true; }
/** `rings`: at most about so many rings at one time. `lights`: at most so many lights. */
export function makeSkies(s: Setting, rings = 90, lights = 12_500): Skies {
  const rate = rateOf(s), mean = rate * s.lasts, L = s.lasts;
  // Enough of the past that something is seen: the whole history of the galaxy if need be.
  const span = clamp(3.2 / rate, STRETCH, OLD);
  const share = min(1, lights / max(mean, 1e-300), TOP / max(rate * CROSS, 1e-300), 26_000 / max(rate * (span + FUTURE), 1e-300)), few = rate * (span + FUTURE + CROSS + L) < 500;
  const ringed = few ? 1 : min(1, rings / (rate * share * 62_000)); let flock = new Float64Array(ROW * 1024), n = 0;
  /** Senders of one kind, `count` of them on average: the first ones stay the same whatever the count is. */
  const e = new Float64Array(2); /* from, to */ const many = (kind: number, count: number, set: (r1: number, r2: number) => void, every = true): void => {
    const d = throws(s.luck, kind, count);
    for (let o = 0; o < d.length && d[o] < count; o += 7) { if (!every && d[o + 6] >= ringed) continue; set(d[o + 4], d[o + 5]);
      if (n * ROW + ROW > flock.length) { const more = new Float64Array(flock.length * 2); more.set(flock); flock = more; } const w = ROW * n++, x = d[o + 1], y = d[o + 2], z = d[o + 3];
      flock[w] = x; flock[w + 1] = y; flock[w + 2] = z; flock[w + 3] = e[0]; flock[w + 4] = e[1]; flock[w + 5] = d[o + 6] < ringed ? 1 : 0; flock[w + 6] = sqrt(x * x + y * y) + EDGE; flock[w + 7] = sqrt((x - SUN[0]) ** 2 + (y - SUN[1]) ** 2 + (z - SUN[2]) ** 2);
    }
  };
  // Some last half as long as the dial says, some half as long again.
  const long = (r: number): number => L * (0.5 + r);
  many(1, mean * share, (r1, r2) => { const l = L * sqrt(0.25 + 2 * r1); e[0] = -span - r2 * l; e[1] = e[0] + l; }); // sending when the time line begins (long ones are met more often)
  many(2, rate * CROSS * share, (r1, r2) => { e[1] = -span - r1 * CROSS; e[0] = e[1] - long(r2); }, few); // silent by then, but their last call is still on its way
  many(3, rate * span * share, (r1, r2) => { e[0] = -span * r1; e[1] = e[0] + long(r2); });
  many(4, rate * FUTURE * share, (r1, r2) => { e[0] = FUTURE * r1; e[1] = e[0] + long(r2); });
  flock = flock.slice(0, n * ROW); let list: Sender[] | null = null; // the list is only made where somebody asks for it
  const counted = few && share === 1, exact = counted && n < 360, ours: Sender = { x: SUN[0], y: SUN[1], z: SUN[2], from: -OURS, to: -OURS + L, ring: true, far: -SUN[0] + EDGE, sun: 0 };
  const q: Skies = { s, rate, mean, span, flock, get all() { if (!list) { list = []; for (let o = 0; o < flock.length; o += ROW) list.push({ x: flock[o], y: flock[o + 1], z: flock[o + 2], from: flock[o + 3], to: flock[o + 4], ring: flock[o + 5] > 0, far: flock[o + 6], sun: flock[o + 7] }); } return list; }, share, counted, rings: ringed, exact, ours, heard: [], pairs: [], told: [], knots: [], near: nearestOf(mean), front: [], apart: nextOf(mean), ever: answers(rate, L) };
  q.knots = knotsOf(q); if (exact) { meet(q); q.front = q.all.map((b) => hears(ours, b)).filter((h): h is Heard => !!h).sort((a, b) => a.t - b.t); } q.told = tell(q); return q;
}

/** Who hears whom. */
export function hears(of: Sender, by: Sender): Heard | null {
  const apart = between(of, by), t = max(of.from + apart, by.from); if (t > min(of.to + apart, by.to)) return null;
  const back = t + apart; return { by, of, t, apart, still: t <= of.to, answered: back <= of.to ? back : NaN };
}
function meet(q: Skies): void {
  const { all } = q, n = all.length, near = new Int32Array(n * 2).fill(-1), away = new Float64Array(n * 2).fill(Infinity), from = -q.span;
  /** Keeps the two nearest that `i` can talk with. */
  const keep = (i: number, j: number, d: number): void => { const o = i * 2; if (d < away[o]) { away[o + 1] = away[o]; near[o + 1] = near[o]; away[o] = d; near[o] = j; } else if (d < away[o + 1]) { away[o + 1] = d; near[o + 1] = j; } };
  for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) {
    const a = all[i], b = all[j], d = between(a, b); let talk = false;
    for (let k = 0; k < 2; k++) {
      const of = k ? b : a, by = k ? a : b, t = max(of.from + d, by.from); if (t > min(of.to + d, by.to)) continue;
      if (t + d <= of.to) talk = true;
      if (t > by.from && t > from && t < 0) q.heard.push(hears(of, by)!); // the front itself passes while somebody listens
    }
    if (talk) { keep(i, j, d); keep(j, i, d); }
  }
  // Two who can talk: the line stands from the first answer until one of them is silent. Each is joined to the two nearest.
  for (let i = 0; i < n; i++) for (let k = 0; k < 2; k++) { const j = near[i * 2 + k]; if (j < 0 || (j < i && (near[j * 2] === i || near[j * 2 + 1] === i))) continue; const p = hears(all[i], all[j]), r = hears(all[j], all[i]); q.pairs.push(p && p.answered === p.answered ? p : r!); }
  q.heard.sort((a, b) => a.t - b.t);
}

// ---------------------------------------------------------------- time
/** The past on the time line. While a call begins or ends and crosses the galaxy, time runs evenly; the silence between is shortened. */
function knotsOf(q: Skies): Knot[] {
  const T = q.span; if (T <= STRETCH * 1.3) return [{ u: 0, t: -T, wait: false }, { u: 1, t: 0, wait: false }];
  const busy: [number, number][] = []; for (const a of q.all) for (const t of [a.from, a.to]) if (t > -T && t < -1) busy.push([max(-T, t - 3000), min(0, t + 62_000)]);
  busy.sort((a, b) => a[0] - b[0]); const one: [number, number][] = []; for (const b of busy) { const e = one[one.length - 1]; if (e && b[0] <= e[1] + 5000) e[1] = max(e[1], b[1]); else one.push([...b]); }
  const slow = one.reduce((s, b) => s + b[1] - b[0], 0); if (slow > T * 0.7) return [{ u: 0, t: -T, wait: false }, { u: 1, t: 0, wait: false }];
  const gaps: [number, number][] = []; let t = -T; for (const b of [...one, [0, 0] as [number, number]]) { if (b[0] > t) gaps.push([t, b[0]]); t = b[1]; }
  const part = one.length ? min(0.55, 0.13 * gaps.length) : 1, w = gaps.map((g) => (g[1] - g[0]) ** 0.25), sum = w.reduce((a, b) => a + b, 0), out: Knot[] = [{ u: 0, t: -T, wait: false }]; let u = 0, g = 0, b = 0; t = -T;
  while (g < gaps.length || b < one.length) {
    if (g < gaps.length && gaps[g][0] <= t + 1e-6 * T && (b >= one.length || gaps[g][0] < one[b][0])) { u += (part * w[g]) / sum; t = gaps[g++][1]; out.push({ u, t, wait: true }); }
    else { u += ((1 - part) * (one[b][1] - one[b][0])) / slow; t = one[b++][1]; out.push({ u, t, wait: false }); }
  }
  out[out.length - 1].u = 1; out[out.length - 1].t = 0; return out;
}
const softly = (x: number): number => x * x * (3 - 2 * x);
const BEND = 4; // the future starts slowly, while our call is still small
/** The year at this place of the time line; 0 is today. */
export function yearAt(q: Skies, at: number): number {
  if (at >= NEXT) return (FUTURE * expm1(BEND * clamp((at - NEXT) / (1 - NEXT)))) / expm1(BEND);
  if (at >= TODAY) return -OURS + ourYears(at);
  const u = clamp(at / TODAY), k = q.knots; let i = 1; while (i < k.length - 1 && k[i].u < u) i++;
  const a = k[i - 1], b = k[i], x = b.u > a.u ? clamp((u - a.u) / (b.u - a.u)) : 1; return min(-OURS, a.t + (b.t - a.t) * (b.wait ? 0.04 * x + 0.96 * softly(x) : x));
}
/** How long our own call has been under way, years, while the picture is close to us. */
export const ourYears = (at: number): number => (at >= NEXT ? OURS + FUTURE * expm1(BEND * clamp((at - NEXT) / (1 - NEXT))) / expm1(BEND) : OURS * clamp((at - TODAY - 0.05) / (NEXT - TODAY - 0.075)));
/** Where on the time line a year is. */
export function atOf(q: Skies, t: number): number { let a = t > 0 ? NEXT : 0, b = t > 0 ? 1 : TODAY; for (let i = 0; i < 44; i++) { const m = (a + b) / 2; if (yearAt(q, m) < t) a = m; else b = m; } return (a + b) / 2; }
/** Nobody sends here and no call is on its way: the show may hurry. */
export const quietAt = (q: Skies, at: number): boolean => q.counted && at > 0.03 && at < TODAY - 0.02 && !momentAt(q, yearAt(q, at)).calls && !momentAt(q, yearAt(q, at + 0.012)).calls;
/** How many times faster than usual the past runs here. */
export function hasteAt(q: Skies, at: number): number { if (at >= TODAY) return 1; const e = 0.002, v = (yearAt(q, min(TODAY, at + e)) - yearAt(q, max(0, at - e))) / (min(TODAY, at + e) - max(0, at - e)); return v / (STRETCH / TODAY); }
export function clockAt(q: Skies, at: number): string {
  if (at >= NEXT) { const t = yearAt(q, at); return t < 0.5 ? 'Today' : `In ${span(t >= 1000 ? Number(t.toPrecision(3)) : Math.round(t))}`; }
  if (at >= TODAY) { const y = ourYears(at); return y >= OURS - 0.5 ? 'Today' : y <= 0 ? 'The year 1936' : `The year ${floor(FIRST + y)}`; }
  return `${span(Number((-yearAt(q, at)).toPrecision(3)))} ago`;
}

// ---------------------------------------------------------------- what is going on at one moment
export interface Moment { t: number; sending: number; calls: number; gone: number; over: number; nearest: number }
/** Counted one by one where all are drawn, otherwise what is to be expected on average. */
export function momentAt(q: Skies, t: number): Moment {
  if (!q.counted) { const left = q.rate * 62_000; return { t, sending: q.mean, calls: q.mean + left, gone: left, over: q.mean, nearest: q.near }; }
  let sending = 0, calls = 0, gone = 0, over = 0, nearest = Infinity;
  for (const a of q.all) { if (a.from > t || t - a.to > a.far) continue; calls++; const d = a.sun; if (t >= a.from + d && t <= a.to + d) over++; if (t <= a.to) { sending++; if (d < nearest) nearest = d; } else gone++; }
  return { t, sending, calls, gone, over, nearest };
}
export const reach = (a: Sender, t: number): [out: number, back: number] => [max(0, t - a.from), max(0, t - a.to)];

// ---------------------------------------------------------------- words
const two = (x: number): number => Number(x.toPrecision(2));
export const ly = (d: number): string => (d < 1.5 ? '1 light year' : `${plain(d < 10 ? Math.round(d) : two(d))} light years`);
const whole = (n: number): string => ['Nobody', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten'][n] ?? plain(n);
const about = (n: number): string => `about ${plain(two(n))}`;
const sureOf = (q: Skies, n: number): string => (q.counted ? plain(n) : about(n));
const years = (y: number): string => span(y >= 100 ? two(y) : Math.round(y));
/** How long until the next one, on average. */
export const everyOf = (q: Skies): string => years(1 / q.rate);

const L0 = (q: Skies): number => q.s.lasts;
function tell(q: Skies): Told[] {
  const out: Told[] = [], ago = (t: number): string => (t < 0 ? `${span(Number((-t).toPrecision(2)))} ago` : `In ${span(two(max(1, t)))}`);
  const free = (at: number, gap: number): boolean => out.every((e) => abs(e.at - at) > gap);
  const put = (t: number, text: string, gap = 0.045, heard?: Heard): boolean => { const at = atOf(q, t); if (!free(at, gap) || (t < 0 && at > TODAY - 0.02)) return false; out.push({ at, t, when: ago(t), text, heard }); return true; };
  if (q.exact) {
    // Of all that happens only a few things are told, the rarest first.
    const early = yearAt(q, 0.05), past = q.heard.filter((h) => h.t > early), took = (h: Heard): string => years(h.apart * 2);
    // Of very many, some spread over the whole time; first those far from the bright middle, where a name can be read.
    const some = (a: Heard[]): Heard[] => { const step = max(1, floor(a.length / 60)); return a.filter((_, i) => i % step === 0); }, off = (a: Sender): number => (a.x ** 2 + a.y ** 2 > 7000 ** 2 ? 0 : 1), clear = (h: Heard): number => off(h.by) + off(h.of);
    let n = 0; for (const h of some(past.filter((x) => x.answered === x.answered))) if (n < 3 && put(h.t, `Heard ${ly(h.apart)} away. The two can talk. An answer takes ${took(h)}.`, 0.05, h)) n++;
    n = 0; for (const h of some(past.filter((x) => !x.still)).sort((a, b) => clear(a) - clear(b) || b.t - b.of.to - (a.t - a.of.to))) if (n < 4 && put(h.t, `Heard ${ly(h.apart)} away. The sender has been gone for ${years(h.t - h.of.to)}.`, 0.06, h)) n++;
    n = 0; for (const h of some(past.filter((x) => x.still && x.answered !== x.answered)).sort((a, b) => clear(a) - clear(b))) if (n < 2 && put(h.t, `Heard ${ly(h.apart)} away. An answer would come back too late.`, 0.06, h)) n++;
    const born = q.all.filter((a) => a.from > -q.span && a.from < 0); if (born.length <= 6) for (const a of born) { const alone = !q.heard.some((h) => h.of === a || h.by === a); put(a.from, a.to < 0 ? `Somebody begins to send, and falls silent after ${years(a.to - a.from)}.${alone ? ' Nobody else is there to hear it.' : ''}` : `Somebody new begins to send, ${ly(a.sun)} from the Sun.`, 0.02); }
  }
  // Our own call, and who hears it.
  out.push({ at: TODAY + 0.05, t: -OURS, when: '1936', text: 'The first strong television leaves Earth.' });
  if (q.exact) {
    const got = q.front.filter((h) => h.t > 0 && h.t < FUTURE); let n = 0;
    for (const h of got) { if (n > 2) break; if (put(h.t, `We are heard ${ly(h.apart)} away. ${h.answered === h.answered ? `An answer needs ${years(h.apart)} more.` : h.still ? 'An answer would come too late for us.' : `By your dial, we have been gone for ${years(h.t - q.ours.to)}.`}`, 0.05, h)) n++; }
    if (!got.length) put(FUTURE * 0.72, 'Our call has passed most of the galaxy. Nobody was there to hear it.', 0.02);
  }
  if (!q.exact && q.mean > 1) {
    const d = q.near, back = 2 * d - OURS, year = (t: number): string => (t < 0 ? String(floor(NOW + t)) : ago(t)), say = (t: number, text: string): void => { if (t < FUTURE) out.push({ at: t < 0 ? TODAY + 0.05 + ((NEXT - TODAY - 0.075) * (t + OURS)) / OURS : atOf(q, t), t, when: year(t), text }); };
    say(d - OURS, `Our call may have reached the nearest of them, ${ly(d)} away.`); if (2 * d < L0(q)) say(back, back < 0 ? 'An answer could have been here by now. None has come.' : 'The first answer could be here.');
  }
  const stop = q.ours.to; if (stop > 0 && stop < FUTURE) put(stop, 'By your dial, we fall silent now. Our call goes on without us.', 0.012);
  return out.sort((a, b) => a.at - b.at);
}

export function nowAt(q: Skies, at: number): string {
  const t = yearAt(q, at), m = momentAt(q, t), L = q.s.lasts;
  if (at >= NEXT) {
    const r = ourYears(at), end = q.ours.to; if (at < NEXT + 0.045) return 'Suppose we go on for as long as your dial says. Then our call spreads through the whole galaxy.';
    return `Our call has come ${ly(r)}. ${t > end ? `By your dial we have been silent for ${years(t - end)}, and it still goes on.` : 'By your dial we are still sending.'}`;
  }
  if (at >= TODAY) return ourYears(at) <= 0 ? 'Here, one more begins to send: we do. All our radio since then lies in one small ball round the Sun.' : 'This ball is all the space that our radio and television have reached so far, drawn at its true size.';
  if (at < 0.075 && m.calls) {
    if (q.exact && q.pairs.length <= 15) return 'Each ring is a call from a civilisation, spreading at the speed of light. Gold: it still sends. White: it is gone.';
    const one = q.share < 0.5 ? `Each light stands for ${plain(two(max(2, Math.round(1 / q.share))))} civilisations that send radio.` : 'Each light is a civilisation that sends radio.';
    return `${one} ${q.mean > 3e4 ? 'Together their calls fill the whole galaxy.' : q.exact ? 'A thin line joins two that are close enough to talk.' : 'The rings are some of their calls, spreading at the speed of light.'}`;
  }
  if (!m.sending && !m.calls) {
    if (q.all.some((a) => a.from < 0)) return `Silence. Nobody sends, and no call is on its way.${hasteAt(q, at) > 30 ? ' Time runs faster here.' : ''}`;
    return at < 0.15 ? 'Silence. Nobody sends, and no call is on its way.' : at < 0.32 ? `By your dials, a new one begins every ${everyOf(q)} on average. The galaxy is far too young for that.` : 'Billions of years go by, and the galaxy stays silent. If this is right, we are the first.';
  }
  if (at > 0.28 && m.over > 10) return `If this is right, ${sureOf(q, m.over)} calls pass Earth at every moment. We have not found one yet.`;
  if (L > 2 * CROSS && q.exact && m.sending > 5) return `${whole(m.sending)} are sending. They last so long that nearly all of them have long heard each other.`;
  if (q.share < 0.5) return `About ${plain(two(q.mean))} are sending at once. One in ${plain(two(max(2, Math.round(1 / q.share))))} is drawn.`;
  if (!q.exact) return `About ${plain(two(q.mean))} are sending at once. New ones begin, old ones fall silent, and their calls cross each other.`;
  const old = m.gone === 1 ? 'one call still crosses the galaxy, and its sender is gone' : `${m.gone <= 10 ? whole(m.gone).toLowerCase() : m.gone} calls still cross the galaxy, and their senders are gone`;
  if (!m.sending) return `Nobody is sending at this moment. But ${old}.`;
  return `${whole(m.sending)} ${m.sending === 1 ? 'is' : 'are'} sending at this moment.${m.gone ? ` ${old[0].toUpperCase()}${old.slice(1)}.` : ''}`;
}

export function factsAt(q: Skies, at: number): Fact[] {
  const t = yearAt(q, at), L = q.s.lasts;
  if (at >= TODAY && at < NEXT) {
    const r = max(1, ourYears(at)), stars = max(1, STARS_NEAR * (4 / 3) * PI * r ** 3);
    return [
      { label: 'Our radio has come', value: ly(r) },
      { label: 'The galaxy is', value: `${plain(two(100_000 / (2 * r)))} times wider` },
      { label: 'Stars it has passed', value: stars < 1.5 ? 'none yet' : about(stars) },
      { label: 'Searched by 2018', value: 'like one hot tub', note: 'out of all the oceans' },
      { label: 'Found so far', value: 'nobody' },
    ];
  }
  if (at >= NEXT) {
    const r = ourYears(at), front = q.front, heard = front.filter((h) => h.t <= t).length, first = front.filter((h) => h.answered === h.answered).sort((a, b) => a.answered - b.answered)[0];
    const near = q.near, inTime = q.exact ? !!first : 2 * near <= L, back = q.exact ? (first ? first.answered + OURS : 0) : 2 * near;
    return [
      { label: 'Our call has come', value: ly(r) },
      { label: 'Heard by', value: q.exact ? (heard ? whole(heard).toLowerCase() : 'nobody so far') : r < near ? 'nobody so far' : q.mean * nearSun(r) < 2 ? 'perhaps one' : about(Math.round(q.mean * nearSun(r))) },
      { label: 'An answer for us', value: inTime ? `${years(back)} after 1936` : 'not in our time', note: inTime ? 'if the nearest answers' : q.exact && !front.length ? 'nobody hears us' : `if we last ${years(L)}` },
      { label: 'We are', value: t > q.ours.to ? 'silent' : 'still sending' },
    ];
  }
  const m = momentAt(q, t), sure = q.counted, facts: Fact[] = [], age = 1.38e10 * q.rate;
  facts.push({ label: 'Sending now', value: sure ? whole(m.sending).toLowerCase() : about(m.sending), ...(q.share < 0.5 ? { note: `one in ${plain(two(max(2, Math.round(1 / q.share))))} is drawn` } : {}) });
  if (q.share >= 0.5) facts.push({ label: 'On average, a new one', value: 1 / q.rate < 1.5 ? 'every year' : `every ${everyOf(q)}`, ...(age < 0.5 ? { note: `${plain(two(1 / age))} times the age of the universe` } : {}) });
  if (q.mean * (1 + CROSS / L) > 0.02) facts.push({ label: 'Nearest to us', value: m.sending >= 1 ? ly(m.nearest) : 'nobody now' }, { label: 'Calls passing Earth', value: sure ? (m.over ? plain(m.over) : 'none') : about(m.over) });
  if (q.mean > 0.02) facts.push({ label: 'Can two of them talk?', value: q.ever < 0.05 ? 'almost never' : q.ever < 0.7 ? 'rarely' : q.ever < 4 ? 'sometimes' : 'yes', note: `answer after ${years(2 * q.apart)}` });
  if (age < 1) facts.push({ label: 'Ever, before us', value: age > 0.1 ? 'perhaps one' : 'very likely nobody', note: 'in the galaxy’s whole life' });
  return facts;
}
export const SAID = {
  play: (q: Skies): string => { const n = STARS_A_YEAR * q.s.worlds; return `Measured: ${n > 0.75 && n < 1.35 ? 'roughly one new suitable world a year' : n < 2 ? `roughly ${plain(two(n * 10))} new suitable worlds in ten years` : `roughly ${plain(two(n))} new suitable worlds a year`}. Unknown: the dials`; },
  near: 'Measured. Most of it is too faint to be heard beyond a few light years; only strong beams carry farther',
  next: 'Light is sure to travel like this. How long we last, and who is there, nobody knows',
};
