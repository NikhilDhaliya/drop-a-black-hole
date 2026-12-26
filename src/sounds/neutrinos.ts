// Supernova 1987A: the 25 hits in three detectors on 23 February 1987, 7:35 UT, at their true times. Sources: docs/credits-sounds.md.
import { TAU, finish, place, room, type Made, type Sound } from './tools.ts';

/** Seconds after the detector's own first hit, and the energy (MeV) of the electron or positron that was seen. Inside one detector the times are good to a
 *  thousandth of a second. `late`: when its first hit came after Kamiokande's, by a fit of 2026 (good to 0.1 to 0.2 s): two of the three clocks were off. */
export const DETECTORS = [
  { name: 'Kamiokande-II, Japan', side: -0.6, late: 0, hits: [[0, 20], [0.107, 13.5], [0.303, 7.5], [0.324, 9.2], [0.507, 12.8], [0.686, 6.3], [1.541, 35.4], [1.728, 21], [1.915, 19.8], [9.219, 8.6], [10.433, 13], [12.439, 8.9]] },
  { name: 'Baksan, Soviet Union', side: 0, late: 41.392 - 41.35, hits: [[0, 12], [0.435, 17.9], [1.71, 23.5], [7.687, 17.5], [9.099, 20.3]] },
  { name: 'IMB, United States', side: 0.6, late: 41.374 - 41.35, hits: [[0, 38], [0.412, 37], [0.65, 28], [1.141, 39], [1.562, 36], [2.684, 36], [5.01, 19], [5.582, 22]] },
] as const;
/** Our choice: 40 Hz for each MeV, from 252 Hz to 1560 Hz. */
export const pitch = (mev: number): number => 40 * mev;
/** All of them in the order in which they are heard. */
export const HITS = DETECTORS.flatMap((d, k) => d.hits.map(([t, mev]) => ({ t: t + d.late, mev, k }))).sort((a, b) => a.t - b.t);

const RATE = 44100, LEAD = 0.5, SECONDS = 14.6, FADE = 0.055, IN = 0.0015;
/** Overtones, a voice for each detector: a pure tone, a hollow one, a brighter one. */
const VOICES = [[[1, 1]], [[1, 1], [3, -1 / 9], [5, 1 / 25]], [[1, 1], [2, 0.25]]] as const;

function make(): Made {
  const n = Math.round(SECONDS * RATE), L = new Float32Array(n), R = new Float32Array(n);
  for (const h of HITS) {
    const [l, r] = place(DETECTORS[h.k].side), loud = Math.sqrt(h.mev / 20), from = (LEAD + h.t) * RATE, m = Math.round(FADE * 9 * RATE);
    for (const [k, a] of VOICES[h.k]) { // each overtone is a swing that turns and shrinks a little from point to point; higher ones die sooner, as in anything that is struck
      const w = (TAU * k * pitch(h.mev)) / RATE, q = Math.exp(-(1 + 0.5 * (k - 1)) / (FADE * RATE)), c = q * Math.cos(w), s = q * Math.sin(w), i0 = Math.ceil(from), t0 = i0 - from; let x = a * loud * q ** t0 * Math.cos(w * t0), y = a * loud * q ** t0 * Math.sin(w * t0);
      for (let i = i0; i < from + m && i < n; i++) { const e = i - from < IN * RATE ? y * (0.5 - 0.5 * Math.cos((Math.PI * (i - from)) / (IN * RATE))) : y; L[i] += e * l; R[i] += e * r; const z = x * c - y * s; y = x * s + y * c; x = z; }
    }
  }
  room([L, R], RATE, 0.11, 1.6); return finish([L, R], RATE, 0.46);
}

export const neutrinos: Sound = {
  id: 'neutrinos', title: 'The 25 clicks of supernova 1987A', seconds: SECONDS, rate: RATE, make, how: 'measured',
  line: 'Each click is one hit in one of three detectors on 23 February 1987, at true speed. Almost all of them are neutrinos, tiny particles from a collapsing star. A higher click means more energy. The rhythm inside each detector is exact; the three clocks could only be lined up to 0.1 or 0.2 seconds. The sound of the click is ours.',
  marks: HITS.map((h) => ({ at: LEAD + h.t, what: `${DETECTORS[h.k].name}: ${h.mev} MeV`, side: DETECTORS[h.k].side })),
};
