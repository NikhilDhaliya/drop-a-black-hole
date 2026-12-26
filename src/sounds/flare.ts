// The giant flare of the magnetar SGR 1806-20 on 27 December 2004, in X-rays and gamma rays: a warning, a flash, and a glow that beats as the star turns.
// Sources: docs/credits-sounds.md.
import { finish, grain, smooth, through, type Made, type Sound } from './tools.ts';

export const TURN = 7.56; // seconds
/** The glow over one turn, t seconds after the flash: three humps on a floor of 0.1. Places and widths read by eye off Strohmayer and Watts 2006, Figure 1.
 *  At first the second hump is weak; it grows until it is almost as tall as the first: heights read off Palmer 2005, Figure 2 and its long light curve. */
const SECOND = [[5, 0.2], [30, 0.33], [92, 0.56], [159, 0.82], [265, 0.88]] as const, THIRD = [[30, 0.13], [92, 0.13], [159, 0.18], [265, 0.31]] as const;
const hump = (off: number, wide: number): number => { const d = (off - Math.round(off)) / wide; return d * d > 3 ? 0 : Math.exp(-4 * Math.LN2 * d * d); };
export function beat(turn: number, t: number): number { const two = hump(turn - 0.3, 0.09), three = hump(turn + 0.245, 0.045); return 0.1 + hump(turn, 0.18) + (two && two * through(SECOND, t)) + (three && three * through(THIRD, t)); }
/** How the glow fades, t seconds after the flash: a ball of hot plasma, held by the magnetic field, that shrinks (Hurley 2005). */
export const fading = (t: number): number => (t < 382 ? (1 - t / 382) ** (0.606 / (1 - 0.606)) : 0);
/** The flash: 40 ms of faint rise, up within a thousandth of a second, a fifth of a second long, then down by e in 65 ms, with a small second bump 0.43 s after the jump. */
export const flash = (t: number): number => (t < 0 ? 0 : t < 0.04 ? 0.01 * (t / 0.04) : t < 0.041 ? 0.01 + 0.99 * smooth((t - 0.04) / 0.001) : t < 0.24 ? 1 : Math.exp((0.24 - t) / 0.065)) + (t > 0 ? BUMP * Math.exp(-(((t - 0.47) / 0.02) ** 2)) : 0);
const BUMP = 0.2; // its height is ours
/** What is left between the flash and the first hump, t seconds after the jump: in truth still brighter than the humps for about two seconds. Here about five times weaker, so that the flash stands out. */
export const after = (t: number): number => (t < 0.2 ? 0 : 0.8 * smooth((t - 0.2) / 0.1) * Math.exp((0.2 - t) / 1.3));

const RATE = 22050;
/** Seconds from the flash to the first tall hump: the middle of the first ten, less whole turns, in Palmer's light curve (good to 0.2). */
export const FIRST = 3.4;
/** How much louder the flash is here than the tallest hump. In truth it was about 633,000 times brighter than the mean of the glow. */
const FLASH = 1.8;
/** The warning is as strong as a tall hump; in truth it was one to two times that. It also lets one set the volume before the flash comes. */
const WARNING = 1;
/** The mean of the glow over its 380 seconds, tallest hump = 1. */
export const MEAN = (() => { let q = 0; for (let i = 0; i < 5000; i++) { const t = (i + 0.5) * 0.076; q += (beat((t - FIRST) / TURN, t) * fading(t)) / 5000; } return q; })();
export const GENTLER = 2e47 / (1.2e44 / 380) / (FLASH / MEAN);

/** Hiss, dark and wide, a different one for each ear with a common part; what is loud is also a little brighter. */
function hiss(n: number, seed: number, loud: (t: number) => number, side: (t: number) => number, gain: number): Made {
  const g = grain(seed), L = new Float32Array(n), R = new Float32Array(n), lo = new Float64Array(3), mid = new Float64Array(3), hi = new Float64Array(3); let e = 0, pl = 1, pr = 1, open = 0.05;
  for (let i = 0; i < n; i++) {
    if (i % 16 === 0) { const s = side(i / RATE); pl = Math.sqrt(1 - 0.8 * Math.max(0, s)); pr = Math.sqrt(1 + 0.8 * Math.min(0, s)); }
    if (i % 4 === 0) { e = loud(i / RATE); open = 0.07 + 0.18 * Math.min(1, e); const r = (1 - open) ** 2; e *= Math.sqrt((1 - r) ** 3 / (1 + r)) / open ** 2 / 3; } // a wider filter lets more noise through: taken out again, so that only the brightness sets how loud it is
    const c = g() * 0.8; for (let k = 0; k < 2; k++) { const x = c + g() * 0.6; mid[k] += (x - mid[k]) * open; lo[k] += (mid[k] - lo[k]) * open; hi[k] += (lo[k] - hi[k]) * 0.017; } // between about 60 Hz and 250 to 900 Hz
    L[i] = (lo[0] - hi[0]) * e * pl; R[i] = (lo[1] - hi[1]) * e * pr;
  }
  return finish([L, R], RATE, gain);
}

const AT = 3.3, REAL = AT + 0.04 + FIRST + 3.5 * TURN; // the flash; the end, in the dark before the fifth hump
/** The star turns, so its spots go past us: from left to right at each tall hump. */
const going = (turn: number): number => 0.7 * Math.sin(2 * Math.PI * turn);
const real = (t: number): number => { const s = t - AT, w = t - 0.3; return FLASH * flash(s) + (s > 0.04 ? after(s - 0.04) + smooth((s - 0.04) / 0.3) * beat((s - 0.04 - FIRST) / TURN, s - 0.04) * fading(s - 0.04) : 0) + (w > 0 && w < 1 ? WARNING * smooth(w / 0.02) * smooth((1 - w) / 0.02) : 0); };
export const flare: Sound = {
  id: 'flare', title: 'The flash of a magnetar', seconds: REAL, rate: RATE, how: 'measured', care: 'It has one sudden loud moment, a few seconds in.',
  make: () => hiss(Math.round(REAL * RATE), 2004, (t) => real(t) * smooth((REAL - t) / 1.2), (t) => (t > AT + 0.6 ? going((t - AT - 0.04 - FIRST) / TURN) * smooth((t - AT - 0.6) / 1) : 0), 0.45),
  line: `X-rays and gamma rays of a dead star on 27 December 2004, turned into hiss, at true speed: a warning, the flash, then a glow that beats once a turn, every 7.56 seconds. We cut the wait of 142 seconds before the flash to two. Next to the glow, the flash was about ${(Math.round(GENTLER / 1e4) * 1e4).toLocaleString('en-US')} times stronger than you hear it. You hear 4 of about 50 turns.`,
  marks: [{ at: 0.3, what: 'the warning' }, { at: AT + 0.04, what: 'the flash' }, ...[0, 1, 2, 3].map((k) => ({ at: AT + 0.04 + FIRST + k * TURN, what: 'one turn' }))],
};
const FAST = 10, TAIL = 380 / FAST;
export const flareGlow: Sound = {
  id: 'flare-glow', title: 'The heartbeat after the flash', seconds: TAIL, rate: RATE, how: 'measured',
  make: () => hiss(Math.round(TAIL * RATE), 1806, (t) => beat((t * FAST - FIRST) / TURN, t * FAST) * fading(t * FAST), (t) => 0.4 * going((t * FAST - FIRST) / TURN), 1.1),
  line: 'The glow after the flash of 27 December 2004, all 380 seconds of it, 10 times faster than it was. Each beat is one turn of the star. In each beat a second, weaker bump grows: that was measured, like the fading. The hiss, and its way from left to right, are ours.',
  marks: Array.from({ length: 50 }, (_, k) => ({ at: (FIRST + k * TURN) / FAST, what: 'one turn' })),
};
