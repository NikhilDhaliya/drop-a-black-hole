// A star that fails to explode: how space itself would shake, by a computer model of a star of 40 Suns that does not spin (model NR of Pan, Liebendörfer,
// Couch and Thielemann, arXiv 2010.02453). Its newborn neutron star rings higher and higher as it is crushed; 776 ms after the bounce a black hole closes
// over it and the wave stops. All three voices are read off that model's own picture (Figure 9, top row). Sources: docs/credits-sounds.md.
import { finish, grain, TAU, through, type Made, type Sound } from './tools.ts';

/** Seconds from the bounce to the black hole. */
export const HOLE = 0.776;
type Voice = readonly (readonly [ms: number, hz: number, strong: number])[];
/** The note itself: time, pitch, strength (10^-23 at 33,000 light-years, both ways of shaking together). */
export const NOTE: Voice = [[0, 150, 1.4], [37, 150, 1.2], [100, 152, 0.66], [125, 190, 0.7], [150, 405, 0.65], [175, 458, 0.74], [200, 543, 0.9], [225, 638, 0.97], [250, 745, 0.89], [275, 842, 1.08], [300, 960, 1.4], [325, 1058, 0.95], [350, 1162, 0.93], [375, 1240, 0.86], [400, 1300, 0.85], [425, 1374, 1.1], [450, 1450, 0.95], [475, 1535, 1], [500, 1620, 1], [525, 1700, 1.7], [550, 1770, 1.55], [575, 1850, 1.5], [600, 1910, 1.7], [625, 1955, 2.4], [650, 2015, 2.25], [675, 2060, 2.6], [700, 2115, 2.3], [725, 2160, 3.1], [750, 2230, 3.6], [776, 2304, 3.4]];
/** A hum below it, while the shock front above the neutron star sloshes. */
const HUM: Voice = [[180, 225, 0], [200, 232, 0.9], [225, 246, 1.7], [250, 250, 1.85], [275, 262, 1.5], [300, 275, 1.4], [325, 340, 1.1], [350, 346, 1], [375, 358, 1.1], [400, 360, 1], [425, 360, 0.7], [450, 360, 0.4], [500, 365, 0.2], [776, 365, 0.25]];
/** A second, weaker note under the first, late. */
const UNDER: Voice = [[450, 1290, 0], [475, 1320, 0.26], [500, 1400, 0.31], [550, 1490, 0.55], [600, 1520, 0.62], [650, 1570, 0.88], [700, 1650, 0.85], [725, 1680, 1.4], [750, 1750, 1.45], [776, 1848, 1.13]];
/** Hz: a line as wide as this has 94.55% of its power within 100 Hz of its middle, which is what another model of a star that fails gives (12.25 Suns, arXiv 2302.07092). */
export const WIDE = 100 / Math.tan((0.9455 * Math.PI) / 2) * 2;

const RATE = 44100, LEAD = 0.3, AFTER = 2.2, CUT = 0.0009;
/** `slow`: how many times slower than it is, and so also how many times lower. */
/** The dice (`seed`) are chosen so that the random swelling has no dip just before the end. */
export function note(slow: number, gain: number, seed: number): Made {
  const cut = Math.round((LEAD + HOLE * slow) * RATE), n = cut + Math.round(AFTER * RATE), data = [new Float32Array(n), new Float32Array(n)], g = grain(seed), from = Math.round(LEAD * RATE), dt = 1 / (RATE * slow);
  for (const v of [NOTE, HUM, UNDER]) {
    const hz = v.map(([t, f]) => [t / 1000, f] as const), high = v.map(([t, , a]) => [t / 1000, a] as const); let phase = 0, f = 0, a = 0;
    const keep = Math.exp(-Math.PI * WIDE * dt), kick = Math.sqrt(1 - keep * keep), z = Float64Array.from({ length: 6 }, g); // random kicks that die away: the size and the turn of three swings, one for each way of shaking and a common one
    for (let i = from; i < cut; i++) {
      const t = (i - from) * dt; if ((i - from) % 16 === 0) { f = through(hz, t); a = through(high, t) ** 0.75 * Math.min(1, (1200 / Math.max(f, 1)) ** 0.5); } // kinder to the ear: it grows less than in the model, and is softer above 1200 Hz
      for (let k = 0; k < 6; k++) z[k] = z[k] * keep + kick * g(); phase = (phase + f * dt) % 1; const c = Math.cos(TAU * phase), s = Math.sin(TAU * phase);
      const x = z[4] * c - z[5] * s; data[0][i] += a * (0.7 * x + 0.7 * (z[0] * c - z[1] * s)); data[1][i] += a * (0.7 * x + 0.7 * (z[2] * c - z[3] * s));
    }
  }
  const come = Math.round(0.012 * RATE), go = Math.round(CUT * RATE); // the end is the one place where a wave is cut on purpose: gone in 0.9 ms, as in the models (under 1 ms)
  for (const d of data) { for (let i = 0; i < come; i++) d[from + i] *= 0.5 - 0.5 * Math.cos((Math.PI * i) / come); for (let i = 0; i < go; i++) d[cut - 1 - i] *= 0.5 - 0.5 * Math.cos((Math.PI * i) / go); }
  return finish(data, RATE, gain);
}
const sound = (id: string, title: string, slow: number, gain: number, seed: number, line: string): Sound => ({
  id, title, seconds: LEAD + HOLE * slow + AFTER, rate: RATE, how: 'worked out', make: () => note(slow, gain, seed), line,
  marks: [{ at: LEAD, what: 'the core bounces' }, { at: LEAD + HOLE * slow, what: 'the black hole closes' }],
});
export const failing = sound('failing', 'A star becomes a black hole', 1, 0.062, 112, 'Not a recording: a computer model of a star 40 times as heavy as the Sun that fails to explode. Its core shakes space at this pitch and speed, higher and higher, and stops in less than a thousandth of a second when the black hole closes over it. How loud it is here is our choice.');
export const failingSlow = sound('failing-slow', 'A star becomes a black hole, slowed down', 4, 0.085, 27, 'Not a recording: a computer model of a star 40 times as heavy as the Sun that fails to explode, played 4 times slower, and so 4 times lower. Its core shakes space higher and higher, and stops when the black hole closes over it. How loud it is here is our choice.');
