// The Sun rings: sound is shut in inside it, and lifts and drops its face about once in five minutes. Its measured notes, sped up. Sources: docs/credits-sounds.md.
import { around, band, bell, finish, place, through, type Made, type Sound } from './tools.ts';

/** Notes of the quiet Sun, microhertz, by the number of nodal lines on its face (l = 0, 1, 2, 3): Birmingham's telescopes, 8,640 days (Broomhall 2009, Table 3). */
export const NOTES: readonly (readonly number[])[] = [
  [1822.196, 1957.421, 2093.518, 2228.749, 2362.788, 2496.18, 2629.668, 2764.142, 2899.022, 3033.754, 3168.618, 3303.52, 3438.992, 3574.893, 3710.717, 3846.993, 3984.214],
  [1885.081, 2020.793, 2156.784, 2291.993, 2425.595, 2559.162, 2693.347, 2828.15, 2963.322, 3098.14, 3233.139, 3368.469, 3504.129, 3640.475, 3777.067, 3913.57],
  [1810.304, 1945.797, 2082.102, 2217.656, 2352.222, 2485.873, 2619.668, 2754.439, 2889.578, 3024.689, 3159.821, 3295.063, 3430.748, 3566.949, 3703.044, 3839.717, 3976.93],
  [1865.293, 2001.243, 2137.788, 2273.516, 2407.643, 2541.671, 2676.149, 2811.318, 2946.935, 3082.273, 3217.683, 3353.335, 3489.409, 3626.078, 3762.53],
];
const at = (l: number, first: number, y: number[]): [number, number][] => y.map((v, i) => [NOTES[l][first + i], v]);
/** Width of a note, microhertz: it lives 1 / (pi x width), three to four days where the Sun is loudest. SOHO/MDI, l = 0, and l = 1 above 3,500. */
const WIDE = [...at(0, 2, [0.715, 0.872, 0.936, 0.992, 0.885, 0.874, 0.822, 0.865, 1.046, 1.413, 2.223]), ...at(1, 12, [3.126, 4.551, 6.261, 6.556])];
/** Strength, only the ratios count. SOHO/MDI, l = 0; the last two are ours, going on as before. */
const HIGH = at(0, 0, [0.473, 0.634, 0.83, 1.08, 1.39, 1.828, 2.337, 2.892, 3.543, 4.125, 4.234, 3.908, 3.199, 2.495, 1.917, 1.47, 1.13]);
/** How much power of each kind is left when the whole face is seen as one point (GOLF, Salabert 2011, Table 1). */
const SEEN = [1, 1.73, 0.884, 0.167];
/** The Sun turns, so waves that run with it come a little higher and waves against it lower: a note is l + 1 lines, `m` steps from its middle, each
 *  with its share of the power. Shares measured by GOLF (Table 2: 0.634 and 0.400). One step: 0.43 by MDI, less Earth's own round of 1 / year. */
export const STEP = 0.43 - 1e6 / (365.25 * 86400);
export const LINES: readonly (readonly (readonly [m: number, share: number])[])[] = [[[0, 1]], [[-1, 0.5], [1, 0.5]], [[-2, 1 / 2.634], [0, 0.634 / 2.634], [2, 1 / 2.634]], [[-3, 1 / 2.8], [-1, 0.4 / 2.8], [1, 0.4 / 2.8], [3, 1 / 2.8]]];

const FADE = 0.02;
/** Gusts in the boiling gas under the Sun's face kick each note at random, and it dies away again: that is noise with a peak at the note, as wide as the note
 *  lives short. So we throw dice for every tone under all the peaks and add the tones up. */
export function ring(speed: number, rate: number, points: number, tones: number, gain: number, seed: number): Made {
  const r = bell(seed), extra = Math.round(FADE * rate), df = rate / points, scale = speed / 1e6 / df, k0 = Math.round(2790 * scale - tones / 2);
  const [lr, li, rr, ri] = [0, 1, 2, 3].map(() => new Float64Array(tones));
  NOTES.forEach((notes, l) => { for (const nu of notes) for (const [m, share] of LINES[l]) {
    const mid = (nu + m * STEP) * scale - k0, half = (through(WIDE, nu) * scale) / 2, a = through(HIGH, nu) * Math.sqrt((SEEN[l] * share * half) / Math.PI), [gl, gr] = place(l ? (0.75 * m) / l : 0), far = Math.ceil(half * 120);
    for (let k = Math.max(0, Math.ceil(mid - far)); k <= Math.min(tones - 1, mid + far); k++) { const h = a / Math.sqrt((k - mid) ** 2 + half * half), x = h * r(), y = h * r(); lr[k] += x * gl; li[k] += y * gl; rr[k] += x * gr; ri[k] += y * gr; }
  } });
  return finish([around(band(points, k0, lr, li), extra), around(band(points, k0, rr, ri), extra)], rate, gain);
}

const sound = (id: string, title: string, speed: number, rate: number, points: number, tones: number, gain: number, seed: number, tail: string): Sound => ({
  id, title, seconds: (points + 2 * Math.round(FADE * rate)) / rate, rate, make: () => ring(speed, rate, points, tones, gain, seed), how: 'measured', loop: [Math.round(FADE * rate) / rate, (Math.round(FADE * rate) + points) / rate],
  line: `The whole Sun rings, about one swing every five minutes. These are its measured notes, played by our code ${speed.toLocaleString('en-US')} times faster. ${tail} The Sun's boiling gas kicks the notes at random; which one swells when is left to chance here.`,
});
export const sun = sound('sun', 'The Sun ringing', 168_000, 22050, 2 ** 19, 2 ** 14, 0.0066, 5, 'One second here is almost two days on the Sun.');
export const sunDeep = sound('sun-deep', 'The Sun ringing, lower and slower', 42_000, 11025, 2 ** 19, 2 ** 13, 0.0074, 5, 'One second here is almost twelve hours on the Sun. It is a deep hum: use headphones.');
