// Reads what sph.c has written. A frame: t (s), hole, hv, and f(i, k): 0-2 place (Mm), 3-5 speed (km/s), 6 heat (MJ/kg), 7 density (1e6 kg/m3), 8 smoothing length (Mm).
import { openSync, readSync, fstatSync, readFileSync } from 'node:fs';
export function open(file) {
  const fd = openSync(file), b4 = Buffer.alloc(4); readSync(fd, b4, 0, 4, 0); const N = b4.readInt32LE(0), rec = 56 + N * 36, n = Math.floor((fstatSync(fd).size - 4) / rec), buf = new ArrayBuffer(rec);
  const mat = matOf(file.replace(/[^/]*$/, 'earth.bin'), N);
  return { N, n, mat, frame(i) { const b = new ArrayBuffer(rec); readSync(fd, new Uint8Array(b), 0, rec, 4 + i * rec); const s = new Float64Array(b, 0, 7); return { t: s[0] * 1e3, hole: [...s.slice(1, 4)], hv: [...s.slice(4, 7)], q: new Float32Array(b, 56, N * 9) }; } };
}
function matOf(f, N) { const b = readFileSync(f), at = 4 + 4 + 8 + 48, ids = new Int32Array(b.buffer.slice(b.byteOffset + at, b.byteOffset + at + 4 * N)), out = new Uint8Array(N); for (let i = 0; i < N; i++) out[ids[i]] = b[at + 4 * N + i]; return out; }
export const TIL = [{ r0: 7.86e-3, a: .5, b: 1.5, A: .128, B: .105, u0: 9.5, us: 1.42, uc: 8.45, cv: 4.49e-4 }, { r0: 3.5e-3, a: .5, b: 1.4, A: .131, B: .049, u0: 550, us: 4.5, uc: 15, cv: 1.19e-3 }];
const cold = TIL.map((t) => { const NC = 4000, h = 4 * t.r0 / NC, c = new Float64Array(NC + 1); let u = 0; const f = (r, u) => { const e = r / t.r0, m = e - 1; return ((t.a + t.b / (u / (t.u0 * e * e) + 1)) * r * u + t.A * m + t.B * m * m) / (r * r); }; for (let i = NC / 4; i < NC; i++) { for (let k = 0; k < 8; k++) { const r = (i + k / 8) * h, q = h / 8, a = f(r, u); u += .5 * q * (a + f(r + q, u + a * q)); } c[i + 1] = u; } return c; });
export const ucold = (m, r) => { const x = r / TIL[m].r0 * 1000; if (x >= 4000) return cold[m][4000] * x / 4000; const i = Math.floor(x); return cold[m][i] + (cold[m][i + 1] - cold[m][i]) * (x - i); };
// Heat above the cold rock turned into a temperature. Rock that has room boils: the energy between the first and the last vapour (Tillotson's own numbers) goes into that, not into temperature.
const BOIL = [3130, 3000]; // K: iron boils at 3,134 K; molten rock at about 3,000 K at low pressure
export function heat(m, rho, u) { const t = TIL[m], w = Math.max(0, u - ucold(m, rho)); let T = w / t.cv; if (rho < t.r0 && T > BOIL[m]) { const L = t.uc - t.us, x = Math.min(1, (w - BOIL[m] * t.cv) / L), T2 = BOIL[m] + Math.max(0, w - BOIL[m] * t.cv - L) / t.cv, f = Math.min(1, (t.r0 - rho) / (.25 * t.r0)); T = T + (T2 - T) * f; return [T, x * f]; } return [T, 0]; }
