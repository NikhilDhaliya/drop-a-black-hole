// A dead star that turns and sweeps a beam of radio waves past us, as a sound: the loudspeaker moves as the brightness does. Shared by vela.ts, crab.ts, planets.ts.
// No echo here: it would put flashes between the flashes that the star does not have.
import { bell, dice, grain, finish, mean, place, wholeTurns, type Bumps, type Made } from './tools.ts';

export const RATE = 44100;
export interface Turning {
  hz: number; seconds: number; bumps: Bumps; seed: number; gain: number;
  /** where each bump sits, left to right */ sides?: readonly number[];
  /** how much single flashes differ; their mean stays as measured */ uneven: number;
  /** now and then a flash this many times stronger, about once in so many turns */ giant?: readonly [times: number, every: number];
  /** how much of the crackle of a radio goes with the brightness alone */ hiss: number;
}
const END = 0.02; // seconds at both ends that come in and go out, outside of the stretch that can go on for ever

export function frame(o: Turning): { points: number; turns: number; seconds: number; loop: [number, number] } {
  const { points, turns } = wholeTurns(o.hz, RATE, o.seconds), end = Math.round(END * RATE); return { points, turns, seconds: (points + 2 * end) / RATE, loop: [end / RATE, (end + points) / RATE] };
}
export function turning(o: Turning): Made {
  const { points, turns } = frame(o), end = Math.round(END * RATE), n = points + 2 * end, L = new Float32Array(n), R = new Float32Array(n), B = o.bumps.length, u = o.uneven;
  const g = bell(o.seed), d = dice(o.seed + 1), side = o.bumps.map((_, k) => place(o.sides?.[k] ?? 0)), flat = o.bumps.map((b) => mean([b])), near = o.bumps.map((b) => b[1] * 2.2);
  const strong = new Float64Array(turns * B); for (let t = 0; t < turns; t++) { const big = o.giant && d() < 1 / o.giant[1] ? o.giant[0] : 1, one = Math.exp(u * g() - (u * u) / 2) * big, two = Math.exp(u * g() - (u * u) / 2); for (let k = 0; k < B; k++) strong[t * B + k] = o.sides && o.sides[k] !== o.sides[0] ? two : one; }
  // The crackle: a pulsar's radio waves are themselves noise that swells and falls with the flash, so its size goes as the root of the brightness. Kept between about 350 and 2000 Hz, so that it does not hiss in the ear.
  const crackle = new Float32Array(points), noise = grain(o.seed + 2); for (let i = 0, a = 0, b = 0, c = 0; i < points; i++) { a += (noise() - a) * 0.24; b += (a - b) * 0.24; c += (b - c) * 0.05; crackle[i] = (b - c) * o.hiss * 2.9; }
  const per = points / turns;
  for (let i = 0; i < n; i++) {
    const j = (i - end + points) % points, x = j / per + 0.25; let l = 0, r = 0, p = 0, pl = 0, pr = 0; // a quarter of a turn ahead, so that the ends lie in the dark between two flashes
    for (let k = 0; k < B; k++) { const [at, wide, high] = o.bumps[k], c = Math.round(x - 0.5 - at), off = x - 0.5 - at - c, y = Math.abs(off) < near[k] ? high * Math.exp(-2.772588722 * (off / wide) ** 2) * strong[(((c % turns) + turns) % turns) * B + k] : 0; l += (y - flat[k]) * side[k][0]; r += (y - flat[k]) * side[k][1]; p += y; pl += y * side[k][0]; pr += y * side[k][1]; }
    if (p > 1e-5) { const h = crackle[j] / Math.sqrt(p); l += h * pl; r += h * pr; }
    L[i] = l; R[i] = r;
  }
  return finish([L, R], RATE, o.gain, END);
}
