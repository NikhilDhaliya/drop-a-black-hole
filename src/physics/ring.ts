// A moon that comes too close to its planet, breaks up and becomes a ring. SI units inside. Sources, checks, guesses: docs/credits-ring.md.
import { plain, span } from './facts.ts';
const { sqrt, cbrt, exp, PI, min, max, abs, sin, acos, asin } = Math;
const clamp = (x: number, a = 0, b = 1): number => min(b, max(a, x));
const G = 6.6743e-11, YEAR = 31_557_600;

export interface Planet { id: string; name: string; m: number; r: number /* mean radius, m */; look: string; color: string }
export interface Moon { id: string; name: string; its: string; m: number; r: number; /** where it breaks, in units of r_planet · (density ratio)^(1/3): 2.44 for something that gives way like a liquid */ hold: number; tint: [number, number, number]; hot: number }
export const PLANETS: Planet[] = [
  { id: 'earth', name: 'Earth', m: 5.972e24, r: 6.371e6, look: 'earth', color: '#7fb2f0' }, { id: 'mars', name: 'Mars', m: 6.417e23, r: 3.3895e6, look: 'mars', color: '#e07a50' },
  { id: 'jupiter', name: 'Jupiter', m: 1.898e27, r: 6.9911e7, look: 'jupiter', color: '#dcb48c' }, { id: 'neptune', name: 'Neptune', m: 1.0241e26, r: 2.4622e7, look: 'neptune', color: '#6f8ff0' },
];
export const MOONS: Moon[] = [
  { id: 'moon', name: 'the Moon', its: 'The Moon', m: 7.346e22, r: 1.7374e6, hold: 2.44, tint: [1, 0.97, 0.92], hot: 1 },
  { id: 'phobos', name: 'Phobos', its: 'Phobos', m: 1.06e16, r: 1.108e4, hold: 0.95 /* solid enough to come closer: about 1.2 Mars radii, Black and Mittal 2015 */, tint: [0.72, 0.6, 0.52], hot: 0 },
  { id: 'triton', name: 'Triton', its: 'Triton', m: 2.139e22, r: 1.3534e6, hold: 2.44, tint: [1.12, 1.0, 0.95], hot: 0 },
];
export const SATURNS = 1.54e19; // kg, all of Saturn's rings (Iess and others 2019)
const density = (b: { m: number; r: number }): number => b.m / ((4 / 3) * PI * b.r ** 3);
/** The border for something that gives way like a liquid, metres from the planet's middle. */
export const border = (p: Planet, m: Moon, hold = 2.44): number => hold * p.r * cbrt(density(p) / density(m));

// ---- the pieces: each leaves the moon on its near or its far side, turning with it, and then follows its own path round the planet
export const PIECE = 9; // numbers for each piece
export interface Pieces { n: number; /** a, e, turn of the path's far point, when it left (in 1/2π turns of the moon), hits at (same clock, or 1e9), tilt, node, size, chance */ data: Float32Array; /** how much of the moon ends up at each distance, in units of the moon's distance */ rings: Float64Array; falls: number; beyond: number; /** never comes back */ gone: number; /** where what lies beyond the line would gather, in units of the moon's distance */ meet: number }
export const BINS = 256, FROM = 0.3, TO = 2.9; // distances covered by `rings`
/** One piece that leaves from x (in units of the moon's distance; negative: towards the planet), turning with the moon. */
export function path(x: number): { a: number; e: number; near: boolean } { const r = 1 + x, a = 1 / (2 / r - r * r); return { a, e: abs(1 - r / a), near: x < 0 }; }
function rng(seed: number): () => number { return () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
/** How much is left of the moon, as a share of its radius, `t` after it began to break. `last`: when the rest falls apart. */
export const rest = (t: number, last: number): number => cbrt(max(0, 1 - gone(t, last)));
const gone = (t: number, last: number): number => { const x = clamp(t / last); return x * x * (1.6 - 0.6 * x); };
const when = (share: number, last: number): number => { let a = 0, b = last; for (let i = 0; i < 30; i++) { const c = (a + b) / 2; if (gone(c, last) < share) a = c; else b = c; } return a; };

export interface Fate { p: Planet; m: Moon; d: number; border: number; breaks: boolean; turn: number /* seconds for one turn */; size: number /* the moon's radius / d */; last: number /* 2π × turns until it is all apart */; close: number /* turns until the pieces are all round */; turns: number /* turns that the first part shows */; settle: number /* 2π × turns, how fast they come to rest */; end: number /* seconds at the end */; grow: number /* seconds until bumps have begun to widen the ring: then 1.19 times, later with the fourth root of time */; liquid: number }
export const BREAK = 0.2, CALM = 0.64; // where on the ribbon it begins to break, and where hours turn into years
export function makeFate(p: Planet, m: Moon, radii: number): Fate {
  const d = max(radii, 1.02 + (2 * m.r) / p.r) * p.r, line = border(p, m, m.hold), turn = 2 * PI * sqrt(d ** 3 / (G * p.m)), size = m.r / d, breaks = d < line;
  const spread = 12 * size * 1.15, close = 1 / spread; // turns: paths that differ by 8 sizes in width differ by 12 in time
  const turns = clamp(close * 1.25, 7, 400), wide = 8 * size * d * 0.5, sigma = m.m / (2 * PI * d * wide), om = (2 * PI) / turn, rs = (1.07 * d) / border(p, m), nu = (26 * rs ** 5 * G * G * sigma * sigma) / om ** 3, grow = (wide * wide) / nu;
  return { p, m, d, border: line, liquid: border(p, m), breaks, turn, size, last: 2 * PI * 2.6, close, turns, settle: 2 * PI * turns * 0.22, end: m.id === 'phobos' ? 5e7 * YEAR : 100 * YEAR, grow };
}
export function makePieces(f: Fate, n: number): Pieces {
  const r = rng(5), data = new Float32Array(n * PIECE), rings = new Float64Array(BINS); let falls = 0, beyond = 0, away = 0, turning = 0; const R = f.p.r / f.d;
  for (let i = 0; i < n; i++) {
    const share = (i + r()) / n, t0 = when(share, f.last), body = f.size * rest(t0, f.last), side = r() < 0.5 ? -1 : 1, core = share > 0.8 ? r() : 1, x = side * body * (0.35 + 0.95 * sqrt(r())) * core + f.size * 0.05 * (r() - 0.5), y = body * (r() - 0.5) * 0.9, z = body * (r() - 0.5) * 0.9, q = path(x);
    if (!(q.a > 0 && q.a < 1e3)) { away++; data.set([1, 0, 0, t0, t0 + 1e-3, 0, 0, 0, 0], i * PIECE); continue; } // flung out for good
    // where on its path it starts: farthest from the planet if it leaves on the near side, nearest if on the far side
    const far = t0 + y - (q.near ? PI : 0), n0 = q.a ** -1.5; let hits = 1e9; if (q.a * (1 - q.e) < R) { falls++; const E = 2 * PI - acos(clamp((1 - R / q.a) / q.e, -1, 1)); hits = t0 + (E - q.e * sin(E) - PI) / n0; }
    const calm = q.a * (1 - q.e * q.e); if (hits > 1e8) { const b = Math.floor(((calm - FROM) / (TO - FROM)) * BINS); if (b >= 0 && b < BINS) rings[b]++; if (calm * f.d > f.liquid) { beyond++; turning += sqrt(calm); } }
    data.set([q.a, q.e * (q.near ? -1 : 1), far, t0, hits, z, r() * 2 * PI, r() ** 5, r()], i * PIECE);
  }
  for (let b = 0; b < BINS; b++) rings[b] /= n; return { n, data, rings, falls: falls / n, beyond: beyond / n, gone: away / n, meet: beyond ? (turning / beyond) ** 2 : 1 };
}

// ---- time
/** Seconds since it began to break. */
export function secondsAt(f: Fate, at: number): number { if (at <= BREAK) return 0; const T1 = f.turns * f.turn; if (at < CALM) return T1 * ((at - BREAK) / (CALM - BREAK)) ** 2; return T1 * (f.end / T1) ** clamp((at - CALM) / (1 - CALM)); }
/** The clock of the pieces, 2π for one turn of the moon. Years later it only goes on slowly: by then all is evenly spread. */
export function piecesAt(f: Fate, at: number): number { const x = max(0, at - BREAK) / (CALM - BREAK), k = 2 * PI * f.turns; return x < 1 ? k * x * x : k * (1 + 0.8 * (1 - exp(-(x - 1) * 2.5))); }
/** How much wider the ring is than at first. A spreading ring slows itself down: width grows with the fourth root of time. */
export const widerAt = (f: Fate, at: number): number => (at <= CALM ? 1 : min(3.4, (1 + secondsAt(f, at) / max(f.grow, 0.05 * YEAR)) ** 0.25));
/** 0 to 1: how much of what lies outside the border has gathered. */
export const gatheredAt = (at: number): number => { const x = clamp((at - 0.74) / 0.2); return x * x * (3 - 2 * x); };
/** Its height while it sinks, metres from the planet's middle. */
export const sinkAt = (f: Fate, at: number): number => { const x = clamp(at / BREAK); return f.d * (1 + 0.55 * (1 - x) ** 2); };
/** How much longer than wide it is drawn out: about twice at the border, if it gives way. */
export const longAt = (f: Fate, d: number): number => { if (f.m.hold < 2) return 1; const q = min(1, (f.liquid / d) ** 3); return 1 + 0.26 * q + 0.7 * q ** 6; };

// ---- words
const km = (r: number): string => `${plain(r / 1000, r < 1e6 ? 2 : 3)} km`;
const time = (s: number): string => (s < 5400 ? (s < 90 ? '1 minute' : `${plain(s / 60, 2)} minutes`) : s < 1.7e5 ? `${plain(s / 3600, 2)} hours` : s < 1.9 * YEAR ? `${plain(s / 86_400, 2)} days` : span(s / YEAR));
const many = (x: number): string => (x >= 1.5 ? `${plain(x, 2)} times` : `${plain(x * 100, 2)}% of`);
export const TODAY: Record<string, string> = { 'earth-moon': 'In truth the Moon moves away from us, 3.8 cm every year.', 'mars-phobos': 'Mars really pulls it down, about 2 cm every year. This may happen in 20 to 40 million years.', 'neptune-triton': 'Neptune really pulls it down. It may cross the line in about 3.6 billion years.' };
export function clockAt(f: Fate, at: number): string { const s = secondsAt(f, at); return s <= 0 || !f.breaks ? `${km(sinkAt(f, at) - f.p.r)} above ${f.p.id === 'earth' ? 'the ground' : f.p.name}` : `${time(s)} after it began to break`; }
export function nowAt(f: Fate, q: Pieces, at: number): string {
  const known = TODAY[`${f.p.id}-${f.m.id}`], real = known && f.d > 0.85 * f.border ? known : `${known ? known.split('. ')[0].replace(/\.$/, '') + '. ' : ''}Suppose ${known ? 'it' : f.m.name} came this close${known ? '' : ` to ${f.p.name}`}${f.d < 0.85 * f.border ? ' in one piece' : ''}.`, s = secondsAt(f, at), T1 = f.turns * f.turn;
  if (at < BREAK * 0.75) return real; if (!f.breaks) return f.border < f.p.r ? `So small and sticky a moon would reach ${f.p.name} in one piece.` : f.m.hold < 2 && f.d < 1.44 * f.p.r * cbrt(density(f.p) / density(f.m)) ? 'It holds, but only because its rubble sticks together. Its own gravity is already too weak.' : `It holds. Outside the line its own gravity is stronger than ${f.p.name}’s pull on its two sides.`;
  if (at < BREAK + 0.02) return f.m.hold < 2 ? 'Too close. Phobos is cracked and full of holes, and now it gives way.' : 'Too close. The near side is pulled much harder than the far side, and its own gravity can no longer hold it.';
  if (at < 0.42) return `The near side falls ahead, the far side stays behind. ${q.falls > 0.02 ? `Some of it falls on ${f.p.name}.` : 'Every piece now follows its own path.'}`;
  if (at < CALM) return s < T1 * 0.75 ? 'Inner pieces circle faster than outer ones. So the arcs wind up.' : 'The pieces bump into each other until all go the same way round, in one thin sheet.';
  if (at < 0.76 || q.beyond < 0.03) return f.m.id === 'phobos' ? `A ring of dark dust and rock. It slowly spreads, and rains down on ${f.p.name}.` : `A ring, ${plain((f.m.m * (1 - q.falls - q.gone)) / SATURNS, 2)} times as heavy as all of Saturn’s rings.`;
  return 'Outside the line pieces can hold together again. They gather into a new, smaller moon.';
}
export function factsAt(f: Fate, q: Pieces, at: number): { label: string; value: string; note?: string }[] {
  const d = sinkAt(f, at), s = secondsAt(f, at), out: { label: string; value: string; note?: string }[] = [], early = at < BREAK || !f.breaks;
  out.push(f.border < f.p.r ? { label: 'The line', value: 'there is none', note: `Small and a little sticky, ${f.m.name} holds all the way down.` } : { label: 'The line', value: `${km(f.border - f.p.r)} up`, note: f.m.hold < 2 ? `Small and a little sticky, ${f.m.name} holds until here. A large moon of the same stuff would break at ${km(f.liquid - f.p.r)}.` : `Closer than this, ${f.p.name} pulls ${f.m.name} apart.` });
  if (early) { out.push({ label: 'Once round takes', value: time(2 * PI * sqrt(d ** 3 / (G * f.p.m))) }); const wide = (2 * asin(min(1, f.m.r / (d - f.p.r))) * 180) / PI; out.push({ label: 'Seen from below', value: `${many(wide / 0.518)}${wide / 0.518 >= 1.5 ? ' as wide as' : ' the width of'} our Moon`, note: 'If it stayed round.' }); if (f.p.id === 'earth') out.push({ label: 'Tides', value: `${many((f.m.m / 7.346e22) * (3.844e8 / d) ** 3)}${(f.m.m / 7.346e22) * (3.844e8 / d) ** 3 >= 1.5 ? ' as strong as' : ''} the Moon’s today` }); }
  else { const w = widerAt(f, at), a = quantile(q, 0.03), b = quantile(q, 0.97), lo = max(f.p.r, f.d * (1 + (a - 1) * w)), hi = q.beyond > 0.03 && gatheredAt(at) > 0.9 ? f.liquid : f.d * (1 + (b - 1) * w); out.push({ label: 'Still in one piece', value: `${plain(100 * (1 - gone(piecesAt(f, at), f.last)), 2)}%` }); if (s > f.turn * 2) out.push({ label: 'The ring reaches', value: `from ${km(lo - f.p.r)} to ${km(hi - f.p.r)} up` }); out.push({ label: f.m.id === 'phobos' ? 'It weighed at first' : 'It weighs', value: `${many((f.m.m * (1 - q.falls - q.gone - (q.beyond > 0.03 ? q.beyond * gatheredAt(at) : 0))) / SATURNS)} all of Saturn’s rings` }); if (q.gone > 0.005) out.push({ label: 'Flies off for good', value: `${plain(q.gone * 100, 2)}%` }); if (q.falls > 0.005) out.push({ label: `Falls on ${f.p.name} at once`, value: `${plain(q.falls * 100, 2)}%` }); if (q.beyond > 0.03 && at > 0.74) out.push({ label: 'Lies outside the line', value: `${plain(q.beyond * 100, 2)}%`, note: `Enough for a moon ${km(2 * f.m.r * cbrt(q.beyond))} wide, if all of it gathers.` }); }
  return out;
}
/** Below this distance lies the share `x` of what became a ring. */
export function quantile(q: Pieces, x: number): number { let all = 0; for (const v of q.rings) all += v; let sum = 0; for (let b = 0; b < BINS; b++) { sum += q.rings[b]; if (sum >= x * all) return FROM + ((b + 0.5) / BINS) * (TO - FROM); } return TO; }
export function eventsOf(f: Fate, q: Pieces): { at: number; when: string; text: string }[] {
  if (!f.breaks) return [{ at: BREAK * 0.9, when: km(f.d - f.p.r), text: f.border < f.p.r ? 'Nothing breaks' : `It stays outside the line at ${km(f.border - f.p.r)}. Nothing breaks` }];
  const at = (s: number): number => { let a = BREAK, b = 1; for (let i = 0; i < 40; i++) { const c = (a + b) / 2; if (secondsAt(f, c) < s) a = c; else b = c; } return a; }, out = [{ at: BREAK, when: km(f.d - f.p.r), text: `${f.m.its} begins to break. Pieces leave on the side that faces ${f.p.name} and on the far side` }];
  const apart = (f.last / (2 * PI)) * f.turn; out.push({ at: at(apart), when: `about ${time(apart)}`, text: 'Nothing is left of it in one piece' }); const round = f.close * f.turn; if (round > apart * 1.05) out.push({ at: at(round), when: time(round), text: `The pieces reach all the way round ${f.p.name}` });
  const calm = (f.settle / (2 * PI)) * f.turn * 3; out.push({ at: at(max(calm, round * 1.1)), when: `about ${time(max(calm, round * 1.1))}`, text: 'They have bumped into each other so often that a flat, thin ring is left' });
  if (q.beyond > 0.03) out.push({ at: 0.8, when: time(secondsAt(f, 0.8)), text: `Outside the line, pieces stick together again${f.p.id === 'earth' ? '. Our own Moon was probably born in a similar way, from the ring of rubble after a great crash' : ''}` });
  out.push(f.m.id === 'phobos' && f.p.id === 'mars' ? { at: 0.97, when: 'in the end', text: 'Such a ring lasts 1 to 100 million years. Then all of Phobos has rained down on Mars' } : { at: 0.97, when: 'in the end', text: `The inner part slowly sinks and rains down on ${f.p.name}` }); return out.sort((a, b) => a.at - b.at);
}
