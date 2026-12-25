// The same fall, and the same jump, on other worlds. Gravity and air from NASA's planetary fact sheets; sources and checks: docs/credits-drop.md.
// Metres, seconds, kilograms.
import { plain } from './facts.ts';
const { sqrt, exp, log, max, min, abs, round } = Math;
const clamp = (x: number, a = 0, b = 1): number => min(b, max(a, x));

export interface Ground { id: string; name: string; on: string /* in a sentence: "on Earth" */; g: number /* at the ground, or where the air presses as on Earth; at the equator, its turning included */; air: number /* kg per cubic metre there */; thin: number /* metres up until the air is e times thinner */; solid: boolean }
/** From the weakest pull to the strongest. */
export const GROUNDS: Ground[] = [
  { id: 'pluto', name: 'Pluto', on: 'on Pluto', g: 0.62, air: 8.4e-5, thin: 18_000, solid: true },
  { id: 'titan', name: 'Titan', on: 'on Titan', g: 1.35, air: 5.4, thin: 20_800, solid: true },
  { id: 'moon', name: 'Moon', on: 'on the Moon', g: 1.62, air: 0, thin: 1, solid: true },
  { id: 'mercury', name: 'Mercury', on: 'on Mercury', g: 3.7, air: 0, thin: 1, solid: true },
  { id: 'mars', name: 'Mars', on: 'on Mars', g: 3.69, air: 0.016, thin: 11_000, solid: true },
  { id: 'uranus', name: 'Uranus', on: 'on Uranus', g: 8.69, air: 0.42, thin: 27_700, solid: false },
  { id: 'venus', name: 'Venus', on: 'on Venus', g: 8.87, air: 65, thin: 15_900, solid: true },
  { id: 'saturn', name: 'Saturn', on: 'on Saturn', g: 8.96, air: 0.19, thin: 59_500, solid: false },
  { id: 'earth', name: 'Earth', on: 'on Earth', g: 9.78, air: 1.217, thin: 8_500, solid: true },
  { id: 'neptune', name: 'Neptune', on: 'on Neptune', g: 11.0, air: 0.45, thin: 19_700, solid: false },
  { id: 'jupiter', name: 'Jupiter', on: 'on Jupiter', g: 23.12, air: 0.16, thin: 27_000, solid: false },
  { id: 'sun', name: 'The Sun', on: 'on the Sun', g: 274, air: 2e-4, thin: 150_000, solid: false },
  { id: 'neutron', name: 'Neutron star', on: 'on a neutron star', g: 1.594e12, air: 0, thin: 1, solid: true },
].sort((a, b) => a.g - b.g);
export const ground = (id: string): Ground => GROUNDS.find((q) => q.id === id)!;

export type What = 'person' | 'feather' | 'jump';
/** Weight for each square metre the air pushes on, its push counted in: from how fast they sink through Earth's air (a person lying flat 54 m/s, a feather 1 m/s). */
const sinks = (v: number): number => (1.217 * v * v) / (2 * 9.78);
export const HOLD: Record<What, number> = { person: sinks(54), feather: sinks(1), jump: sinks(95) /* upright, feet first */ };
/** The speed at which the air holds something up as strongly as the world pulls it down. */
export const steady = (w: Ground, what: What): number => (w.air > 0 ? sqrt((2 * HOLD[what] * w.g) / w.air) : Infinity);

// ---- a jump: the legs push with the same force over the same way as in a jump of 45 cm on Earth
export const RISE = 0.45, CROUCH = 0.4;
/** How fast someone leaves the ground, m/s. 0: the legs are too weak (Jupiter is a close case, and the words say so). */
export const leap = (g: number): number => sqrt(max(0, 2 * (9.78 * (RISE + CROUCH) - g * CROUCH)));

export interface Flight { world: Ground; seconds: number /* until it lands, Infinity: never leaves the ground */; speed: number /* at the end */; top: number /* highest place */; height(t: number): number; speedAt(t: number): number }
const NS = { R: 12_000, rs: 4_135 }, LIGHT = 299_792_458; // 1.4 Suns, 12 km

/** The path from its let-go (or from the jump) to the ground, with or without the world's air. Worked out step by step; without air it is checked against the school formula. */
export function flight(w: Ground, what: What, height: number, air: boolean): Flight {
  if (w.id === 'neutron') {
    if (what === 'jump') return { world: w, seconds: Infinity, speed: 0, top: 0, height: () => 0, speedAt: () => 0 };
    // Einstein's gravity, in the time of a clock on the ground. Space is stretched there too: `height` is what a tape measure reads, `x` the step in the size of the circles
    const tape = (r: number): number => sqrt(r * (r - NS.rs)) + NS.rs * log(sqrt(r) + sqrt(r - NS.rs)), read = (x: number): number => tape(NS.R + x) - tape(NS.R); let lo0 = 0, hi0 = height; for (let i = 0; i < 60; i++) { const m = (lo0 + hi0) / 2; if (read(m) < height) lo0 = m; else hi0 = m; } const start = hi0;
    const f = (h: number): number => 1 - NS.rs / (NS.R + h), f0 = f(start), n = 4000, hs = [start], ts = [0]; let t = 0;
    for (let i = 1; i <= n; i++) { const a = start * (1 - ((i - 1) / n) ** 2), b = start * (1 - (i / n) ** 2), m = start * (1 - ((i - 0.5) / n) ** 2), v = LIGHT * f(m) * sqrt(max(1e-18, 1 - f(m) / f0)); t += ((a - b) / v) * sqrt(f(0)); hs.push(b); ts.push(t); }
    const at = (x: number): number => { if (x >= t) return 0; let lo = 0, hi = n; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (ts[m] <= x) lo = m; else hi = m; } return hs[lo] + ((hs[hi] - hs[lo]) * (x - ts[lo])) / (ts[hi] - ts[lo]); };
    return { world: w, seconds: t, speed: LIGHT * sqrt(1 - f(0) / f0), top: height, height: (x) => (x >= t ? 0 : read(at(x))), speedAt: (x) => LIGHT * sqrt(max(0, 1 - f(at(x)) / f0)) };
  }
  const v0 = what === 'jump' ? leap(w.g) : 0, h0 = what === 'jump' ? 0 : height; if (what === 'jump' && v0 <= 0) return { world: w, seconds: Infinity, speed: 0, top: 0, height: () => 0, speedAt: () => 0 };
  if (!air || w.air === 0) { const T = (v0 + sqrt(v0 * v0 + 2 * w.g * h0)) / w.g; return { world: w, seconds: T, speed: w.g * T - v0, top: h0 + (v0 * v0) / (2 * w.g), height: (t) => (t >= T ? 0 : max(0, h0 + v0 * t - (w.g * t * t) / 2)), speedAt: (t) => abs(v0 - w.g * min(t, T)) }; }
  // With air: small steps, and a table to look things up in
  const k = 1 / (2 * HOLD[what]), slow = steady(w, what), guess = (what === 'jump' ? (2 * v0) / w.g : sqrt((2 * h0) / w.g)) + h0 / slow, dt = min(guess / 2000, (slow / w.g) * 0.1), hs = [h0], vs = [-v0]; let glide: [h: number, t: number] | null = null; let h = h0, v = -v0, t = 0, top = h0; // v counts downwards
  const pull = (hh: number, vv: number): number => w.g - k * w.air * exp(-hh / w.thin) * vv * abs(vv);
  while (h > 0 || t === 0) { const a = pull(h, v), hm = h - (v * dt) / 2, vm = v + (a * dt) / 2, b = pull(hm, vm); const nh = h - vm * dt; if (nh <= 0 && t > 0) { const s = h / (h - nh); t += dt * s; v += b * dt * s; h = 0; hs.push(0); vs.push(v); break; } h = nh; v += b * dt; t += dt; top = max(top, h); hs.push(h); vs.push(v);
    // As soon as the air carries all of the weight, the rest follows from a formula: the speed is slow · exp(h / 2 thin)
    if (what !== 'jump' && h > 0 && abs(v / (slow * exp(h / (2 * w.thin))) - 1) < 1e-5) { glide = [h, t]; break; } }
  if (glide) { const H = 2 * w.thin, [hs0, ts0] = glide, u0 = exp(-hs0 / H), T = ts0 + (H / slow) * (1 - u0), low = (x: number): number => -H * log(min(1, u0 + (slow * (x - ts0)) / H)), get = (a: number[], x: number): number => { const q = clamp(x / dt, 0, a.length - 1.0001), i = Math.floor(q); return a[i] + (a[i + 1] - a[i]) * (q - i); };
    return { world: w, seconds: T, speed: slow, top, height: (x) => (x >= T ? 0 : x > ts0 ? max(0, low(x)) : get(hs, x)), speedAt: (x) => (x > ts0 ? slow * exp(max(0, low(min(x, T))) / H) : abs(get(vs, x))) }; }
  const T = t, look = (a: number[], x: number): number => { const q = clamp(x / dt, 0, a.length - 1.0001), i = Math.floor(q); return a[i] + (a[i + 1] - a[i]) * (q - i); };
  return { world: w, seconds: T, speed: abs(v), top, height: (x) => (x >= T ? 0 : max(0, look(hs, x))), speedAt: (x) => abs(look(vs, min(x, T))) };
}

export interface Drop { what: What; height: number; air: boolean; flights: Flight[]; longest: number; top: number; span: number /* seconds of the whole story */; pace: number /* seconds of the story in one second */; step: number /* seconds between two dots */ }
/** The round number just below: 1, 2 or 5 times a power of ten. */
export const nice = (x: number): number => { const p = 10 ** Math.floor(Math.log10(x)); return (x / p >= 5 ? 5 : x / p >= 2 ? 2 : 1) * p; };
export const LONG = 64; // seconds the show may take
export function makeDrop(what: What, height: number, air: boolean): Drop {
  const flights = GROUNDS.map((w) => flight(w, what, height, air)), real = flights.filter((f) => Number.isFinite(f.seconds)), longest = max(...real.map((f) => f.seconds)), span = what === 'jump' ? max(24, longest * 2.2) : longest * 1.06 + 1.2;
  return { what, height, air, flights, longest, top: what === 'jump' ? max(...real.map((f) => f.top)) : height, span, pace: max(1, span / LONG), step: nice(longest / 55) };
}
const REST = 1.1; // seconds between two jumps
/** Where someone is after `t` seconds: a jump begins again and again. */
export function heightAt(d: Drop, i: number, t: number): number { const f = d.flights[i]; if (d.what !== 'jump') return f.height(t); if (!Number.isFinite(f.seconds)) return 0; const x = max(0, t - 0.6) % (f.seconds + REST); return t < 0.6 ? 0 : f.height(x); }

// ---- words
export const clockOf = (s: number): string => (s < 1e-3 ? `${plain(s * 1e6, 2)} millionths of a second` : s < 0.1 ? `${plain(s * 1000, 2)} thousandths of a second` : s < 100 ? `${plain(s, 3)} seconds` : s < 6000 ? `${plain(s / 60, 3)} minutes` : `${plain(s / 3600, 2)} hours`);
export const speedOf = (v: number): string => (v > 3e6 ? `${plain(v / LIGHT * 100, 2)}% of the speed of light` : v < 10 ? `${plain(v, 2)} m/s` : `${plain(v * 3.6, 2)} km/h`);
export const tall = (m: number): string => (m < 1 ? `${round(m * 100)} cm` : m < 1000 ? `${plain(m, 2)} m` : `${plain(m / 1000, 2)} km`);
export function landings(d: Drop): { t: number; text: string }[] {
  if (d.what === 'jump') return []; return d.flights.map((f) => ({ t: f.seconds, text: `${f.world.name}: down after ${clockOf(f.seconds)}, at ${speedOf(f.speed)}` })).sort((a, b) => a.t - b.t);
}
export function nowOf(d: Drop, t: number): string {
  if (d.what === 'jump') return 'The same legs, without a space suit. On light worlds they throw you high. On Jupiter you would hardly get off the ground.';
  const who = d.what === 'person' ? 'You fall' : 'A feather falls', up = d.flights.filter((f) => f.seconds > t).length;
  if (t < 1.2) return `${who} from ${tall(d.height)} on many worlds at once. ${d.air ? 'Each world has its own air, if it has any.' : 'All air is taken away.'}`;
  if (!up) return d.air ? 'All are down. Thick air can hold you up better than weak gravity can.' : `All are down. ${d.what === 'feather' ? 'Without air a feather falls exactly like you.' : 'Without air, only gravity decides. How heavy you are makes no difference.'}`;
  const v = d.flights.find((f) => f.world.id === 'venus')!, e = d.flights.find((f) => f.world.id === 'earth')!; if (d.air && t > e.seconds && t < v.seconds) return `Venus has nearly the pull of Earth, but its air is 50 times thicker. It slows ${d.what === 'person' ? 'you' : 'the feather'} to ${speedOf(steady(v.world, d.what))}.`;
  return d.air ? 'The air pushes back harder the faster you go. Soon the speed stays the same.' : `A dot stays behind every ${d.step === 0.5 ? 'half second' : d.step === 1 ? 'second' : d.step < 1 ? `${plain(d.step, 1)} seconds` : `${d.step} seconds`}. The gaps grow, because the fall gets faster and faster.`;
}
export function factsAt(d: Drop, t: number): { label: string; value: string; note?: string }[] {
  const by = (id: string): Flight => d.flights.find((f) => f.world.id === id)!;
  if (d.what === 'jump') return [...['earth', 'moon', 'mars', 'titan', 'pluto'].map((id) => { const f = by(id); return { label: f.world.name, value: `${tall(f.top)} high`, note: `In the air for ${clockOf(f.seconds)}.` }; }), { label: 'Jupiter', value: 'a few centimetres at best' }, { label: 'The Sun', value: 'no jump at all', note: 'You would weigh 28 times as much as on Earth.' }];
  const row = (id: string): { label: string; value: string; note?: string } => { const f = by(id), down = t >= f.seconds; return { label: f.world.name, value: down ? `down after ${clockOf(f.seconds)}` : `${tall(max(0.01, f.height(t)))} up`, note: `${down ? 'At' : 'Falling at'} ${speedOf(down ? f.speed : f.speedAt(t))}.${id === 'jupiter' ? ' It has no ground: the fall ends where its air presses as ours does.' : ''}` }; };
  return [row('earth'), row('moon'), row('mars'), row('venus'), row('jupiter'), { label: 'A neutron star', value: `down after ${clockOf(by('neutron').seconds)}`, note: `At ${speedOf(by('neutron').speed)}, by a clock on its ground.` }];
}
