// Saturn's ring: how much there is of it at each distance, and how its pieces go round. No screen in here.
// Real: the distances, how dense it is there (measured by Cassini), how fast every piece goes round. src/scene/ringlets.ts draws it and lets the pieces go when something heavy comes near.
// Where the numbers come from, what is left out and what is drawn by us: docs/credits-saturnring.md.
import { AU_KM, GM } from '../types.ts';

export const SATURN = { km: 58_232, m: 37_931_206.23 / 1.32712440041e11 }; // mean radius; how heavy it is, Suns
/** The part that is known here, km from Saturn's middle, and how finely. */
export const FROM = 74_000, TO = 140_700, STEP = 100;
export const SIGNS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
/** How much light is held back on the way straight through, 0 to 63, for each 100 km (made by tools/ring.mjs). */
const PROFILE = 'AAAAABBCCECBBBBBBADFEHGDDBBCDDHIDFDEBBMDEEEEDDDEEEEFMEEEEFFFFFFFFGGGGGFFFFFGGGGHJGFFFGGHHHHHGGFFEFFFGGGGFFFPWNEFFFEEJJDKEEEKVUDDDDDGEFQACCDDDEEKNOCJDDDFODDDDGRKFWCERTGFFGHHIJJKLLMPmy13131zxyxvproqrwwosuvrpkklkkkkkovvqstssukqvy2tqlmmsnpstssssvwovtvx0487572668628///9/////4989420596/84424416/03551847/+3//9///+///////9//////+/9///+///////+///+9+++/+//+++/+//+++++++986798799+88887656888956858883784365775276655788861+++97698+/950361ojhkiAAJBFHHEEFEDEEDFFGECCCCBAMIGFFPUYKFGHIIJJKKLMSbhpuvvvsrspoquuxrtnmlqlmjkkiggfhlhefggjhgggfffffffffeeeffeeeeddddcdddcccccccccccbccbbckdbbbbbbbcfnbbbchdbbbabbbbaHAAQfeddikddccbdbcbccdeaddccccaXfZAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAABBCBAAA';
export const HOLDS = Float32Array.from(PROFILE, (c) => SIGNS.indexOf(c) / 63);
/** 0 to 1: the part of the light that does not get through, `km` from Saturn's middle. */
export const holds = (km: number): number => { const x = (km - FROM) / STEP - 0.5, i = Math.floor(x), f = x - i, at = (k: number): number => HOLDS[k] ?? 0; return at(i) * (1 - f) + at(i + 1) * f; };

/** Saturn's axis in the axes of the page (the plane of Earth's orbit, as in src/physics/world.ts). The ring lies at right angles to it, and goes round it the way Saturn turns. */
export const AXIS: readonly [number, number, number] = [0.0855, 0.4624, 0.8825];
/** `n` pieces as [distance in AU, angle], twice as many of them where twice as much light is held back. The first few of them are spread in the same way as all. */
export function spread(n: number): Float32Array {
  const sum = new Float64Array(HOLDS.length + 1); HOLDS.forEach((h, i) => { sum[i + 1] = sum[i] + h * (FROM + (i + 0.5) * STEP); }); const all = sum[HOLDS.length], out = new Float32Array(2 * n);
  for (let k = 0, dice = 1; k < n; k++) { // evenly over the distances, by lot round Saturn
    const q = (((k + 0.5) * 0.6180339887498949) % 1) * all; dice = (Math.imul(dice, 1664525) + 1013904223) >>> 0; const turn = dice / 4294967296; let lo = 0, hi = HOLDS.length; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (sum[m] <= q) lo = m; else hi = m; }
    out[2 * k] = (FROM + (lo + (q - sum[lo]) / (sum[lo + 1] - sum[lo])) * STEP) / AU_KM; out[2 * k + 1] = turn * 2 * Math.PI;
  }
  return out;
}
/** Once round, in years, for a piece `r` AU from something as heavy as `m` Suns. */
export const lap = (r: number, m = SATURN.m): number => 2 * Math.PI * Math.sqrt(r ** 3 / (GM * m));
export const INNER = FROM / AU_KM, OUTER = TO / AU_KM;

/** How hard others pull the ring apart: weight over the cube of the distance, against the same of Saturn at the ring's outer edge. The Sun does 3e-9, Titan 3e-7.
 *  Below LET a piece leaves its circle by about a thousandth of its distance in one turn at most, and all of them are left on their circles. Above it they are let go.
 *  After that, whatever is weaker than CALM is left out. */
export const LET = 1e-4, CALM = 1e-6;
