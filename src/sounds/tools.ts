// What all the sounds share: noise that is the same every time, a Fourier sum for narrow bands, a soft ceiling, a small room, clean ends.
// Everything here is plain arithmetic on arrays, without the page, so that it also runs in a worker and in the tests.
const { PI, sin, cos, exp, sqrt, abs, tanh, round, floor, log, min, max } = Math;
export const TAU = 2 * PI;

export type Wave = Float32Array<ArrayBuffer>;
/** One channel, or two: left, right. */
export interface Made { data: Wave[]; rate: number }
export interface Sound {
  id: string; title: string; seconds: number; rate: number;
  make(): Made;
  /** The honest sentence to show while it plays. */
  line: string;
  how: 'measured' | 'worked out';
  /** From, to: this stretch joins up with itself, so it can go on for as long as one likes (loopStart and loopEnd of the player). */
  loop?: [from: number, to: number];
  /** What happens when, for a picture that goes along. */
  marks?: { at: number; what: string; /** left -1, right 1 */ side?: number }[];
  /** Say this before it plays: it has a sudden loud moment. */
  care?: string;
}

/** Even random numbers from 0 to 1, always the same ones for the same seed: a sound that was checked is the sound that plays. */
export function dice(seed: number): () => number {
  let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
/** Random numbers in the shape of a bell, spread 1 (Marsaglia's way, two at a time). */
export function bell(seed: number): () => number {
  const r = dice(seed); let kept = 0, has = false;
  return () => { if (has) { has = false; return kept; } let u, v, s; do { u = 2 * r() - 1; v = 2 * r() - 1; s = u * u + v * v; } while (s >= 1 || s === 0); const k = sqrt((-2 * log(s)) / s); kept = v * k; has = true; return u * k; };
}
/** Even noise, spread 1. After a filter that adds up many points it is as good as bell-shaped noise, and it is many times faster. */
export function grain(seed: number): () => number { const r = dice(seed); return () => (r() - 0.5) * 3.4641016; }
export const smooth = (x: number): number => { const t = min(1, max(0, x)); return t * t * (3 - 2 * t); };
/** Straight lines through given points [x, y], flat outside of them. */
export function through(p: readonly (readonly [number, number])[], x: number): number {
  if (x <= p[0][0]) return p[0][1]; for (let i = 1; i < p.length; i++) if (x <= p[i][0]) return p[i - 1][1] + ((p[i][1] - p[i - 1][1]) * (x - p[i - 1][0])) / (p[i][0] - p[i - 1][0]); return p[p.length - 1][1];
}
/** How loud left and right are for a place from -1 to 1, so that the sum of their powers stays the same. */
export const place = (side: number): [number, number] => [cos(((side + 1) * PI) / 4), sin(((side + 1) * PI) / 4)];

/** Fourier sum, in place, length a power of two: x[n] = sum of X[k] e^(+i 2 pi k n / M). */
function sum(re: Float64Array, im: Float64Array, c: Float64Array, s: Float64Array): void {
  const M = re.length;
  for (let i = 1, j = 0; i < M; i++) { let b = M >> 1; for (; j & b; b >>= 1) j ^= b; j ^= b; if (i < j) { let t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t; } }
  for (let len = 2; len <= M; len <<= 1) { const h = len >> 1, step = M / len;
    for (let a = 0; a < M; a += len) for (let k = 0, w = 0; k < h; k++, w += step) { const p = a + k, q = p + h, x = re[q] * c[w] - im[q] * s[w], y = re[q] * s[w] + im[q] * c[w]; re[q] = re[p] - x; im[q] = im[p] - y; re[p] += x; im[p] += y; } }
}
/** The wave of N points whose tones k0, k0 + 1, ... (whole turns in N points) have the strengths re, im. It joins up with itself. Only a narrow band
 *  has tones, so many short sums, each shifted by one point, give the same as one long one and are a few times faster. */
export function band(N: number, k0: number, re: Float64Array, im: Float64Array): Wave {
  const M = re.length, R = N / M, out = new Float32Array(N), a = new Float64Array(M), b = new Float64Array(M), c = new Float64Array(M / 2), s = new Float64Array(M / 2);
  for (let k = 0; k < M / 2; k++) { c[k] = cos((TAU * k) / M); s[k] = sin((TAU * k) / M); }
  const jc = cos((TAU * ((k0 * R) % N)) / N), js = sin((TAU * ((k0 * R) % N)) / N);
  for (let r = 0; r < R; r++) {
    const dc = cos((TAU * r) / N), ds = sin((TAU * r) / N); let wc = 1, ws = 0;
    for (let k = 0; k < M; k++) { a[k] = re[k] * wc - im[k] * ws; b[k] = re[k] * ws + im[k] * wc; const t = wc * dc - ws * ds; ws = wc * ds + ws * dc; wc = t; }
    sum(a, b, c, s); let pc = cos((TAU * ((k0 * r) % N)) / N), ps = sin((TAU * ((k0 * r) % N)) / N);
    for (let m = 0, n = r; m < M; m++, n += R) { out[n] = a[m] * pc - b[m] * ps; const t = pc * jc - ps * js; ps = pc * js + ps * jc; pc = t; }
  }
  return out;
}

/** Loudest allowed: -1.9 dBFS at the points, which keeps the wave between them under -1. Up to 60% nothing is changed, above it bends over softly. */
export const CEILING = 0.8;
export const soft = (x: number): number => { const a = abs(x), k = 0.6 * CEILING; return a <= k ? x : (x < 0 ? -1 : 1) * (k + (CEILING - k) * tanh((a - k) / (CEILING - k))); };

/** Louder by `gain`, under the ceiling, and with ends that come in and go out over `fade` seconds. */
export function finish(data: Wave[], rate: number, gain: number, fade = 0.015): Made {
  const f = max(1, round(fade * rate)); for (const d of data) { const n = d.length; for (let i = 0; i < n; i++) d[i] = soft(d[i] * gain); for (let i = 0; i < f && i < n; i++) { const w = 0.5 - 0.5 * cos((PI * i) / f); d[i] *= w; d[n - 1 - i] *= w; } }
  return { data, rate };
}
/** A wave that joins up with itself, once around and a little more at both ends, so that it can also be played once with clean ends. */
export function around(d: Wave, extra: number): Wave { const n = d.length, o = new Float32Array(n + 2 * extra); for (let i = 0; i < o.length; i++) o[i] = d[(i - extra + n) % n]; return o; }

/** A small dark room: eight echoes of unequal length that feed each other (Jot's way, with Householder's mirror; for up to 60,000 points a second). Adds `wet` of it to both channels.
 *  `last`: seconds until it has fallen by 60 dB. High tones die sooner. The sound is first
 *  smeared a little (two all-pass steps for each ear), so that no single echo can be heard as another click. */
export function room(data: Wave[], rate: number, wet: number, last: number, dark = 0.45): void {
  const L = data[0], R = data[1], n = L.length, per = (x: number): number => round((x * rate) / 44100);
  const blur = (d: Wave, sizes: number[]): Wave => { let v = d; for (const size of sizes) { const m = per(size), o = new Float32Array(n), w = new Float32Array(m); for (let i = 0, a = 0; i < n; i++) { const old = w[a], x = v[i] + 0.6 * old; w[a] = x; o[i] = old - 0.6 * x; if (++a === m) a = 0; } v = o; } return v; };
  const bl = blur(L, [347, 113]), br = blur(R, [379, 127]), size = Int32Array.from([1433, 1601, 1867, 2053, 2251, 2399, 2617, 2797], per), W = 4096, all = new Float32Array(8 * W), low = new Float64Array(8), x = new Float64Array(8), g = Float64Array.from(size, (m) => 10 ** ((-3 * m) / (last * rate)));
  for (let i = 0; i < n; i++) {
    let s = 0; for (let k = 0; k < 8; k++) { low[k] += (all[k * W + ((i - size[k]) & (W - 1))] - low[k]) * (1 - dark) + 1e-18; x[k] = low[k] * g[k]; s += x[k]; } s *= 0.25;
    const p = i & (W - 1), l = bl[i] - s, r = br[i] - s; for (let k = 0; k < 8; k += 2) { all[k * W + p] = x[k] + l; all[(k + 1) * W + p] = x[k + 1] + r; }
    L[i] += wet * (x[0] - x[2] + x[4] - x[6]); R[i] += wet * (x[1] - x[3] + x[5] - x[7]);
  }
}

/** The brightness over one turn as a sum of bell curves: middle (turns), width at half height (turns), height. */
export type Bumps = readonly (readonly [at: number, wide: number, high: number])[];
export function pulse(b: Bumps, turn: number): number { let y = 0; for (const [at, wide, high] of b) { let d = turn - at; d -= round(d); y += high * exp(-4 * Math.LN2 * (d / wide) ** 2); } return y; }
/** The mean over a whole turn, which a loudspeaker cannot play. */
export const mean = (b: Bumps): number => b.reduce((q, [, wide, high]) => q + high * wide * sqrt(PI / (4 * Math.LN2)), 0);
/** So many points, close to `seconds`, that a whole number of turns fits as exactly as can be. */
export function wholeTurns(hz: number, rate: number, seconds: number): { points: number; turns: number } {
  const p = rate / hz; let best = 9, points = 0, turns = 0; for (let k = floor(seconds / p * rate * 0.8); k <= (seconds * rate) / p; k++) { const off = abs(k * p - round(k * p)); if (off < best - 1e-9) { best = off; turns = k; points = round(k * p); } } return { points, turns };
}
