// The asteroids between Mars and Jupiter, as many as the computer can follow. No screen in here.
// One asteroid is six numbers of 16 bits, 12 bytes: the shape and place of its orbit. Where it is on any day follows from them alone (Kepler), so
// nothing has to be stepped until something is changed. Then src/scene/swarm.ts lets them go: from there on they feel every heavy body.
// Which orbits: until the real list is here they are drawn by lot, so that they are spread as the known ones are (docs/credits-belt.md).
import { GM } from '../types.ts';

export const BYTES = 12;
const A0 = Math.log(0.5), A1 = Math.log(50); // the longest and shortest half axis that fits, AU
const TAU = 2 * Math.PI, Q = 65535;
/** a in AU, e, then i (tilt), node, peri and mean, radians; mean is the mean anomaly at noon on 1 January 2000. */
export interface Orbit { a: number; e: number; i: number; node: number; peri: number; mean: number }

const turnTo = (x: number): number => Math.round((x / TAU - Math.floor(x / TAU)) * 65536) % 65536;
export function pack(o: Orbit, to: Uint16Array, at: number): void {
  to[at] = Math.round(((Math.log(o.a) - A0) / (A1 - A0)) * Q); to[at + 1] = Math.round(o.e * Q); to[at + 2] = Math.round((o.i / Math.PI) * Q); to[at + 3] = turnTo(o.node); to[at + 4] = turnTo(o.peri); to[at + 5] = turnTo(o.mean);
}
export const unpack = (d: Uint16Array, at: number): Orbit => ({ a: Math.exp(A0 + ((A1 - A0) * d[at]) / Q), e: d[at + 1] / Q, i: (d[at + 2] / Q) * Math.PI, node: (d[at + 3] / 65536) * TAU, peri: (d[at + 4] / 65536) * TAU, mean: (d[at + 5] / 65536) * TAU });

/** Place (AU) and speed (AU a year) seen from the Sun, `t` years after noon on 1 January 2000. The graphics chip does the same (ORBIT below). */
export function stateAt(o: Orbit, t: number): { pos: [number, number, number]; vel: [number, number, number] } {
  const n = Math.sqrt(GM / o.a ** 3), M = (((o.mean + n * t + Math.PI) % TAU) + TAU) % TAU - Math.PI; let E = M + o.e * Math.sin(M) * (1 + o.e * Math.cos(M)); for (let k = 0; k < 6; k++) E -= (E - o.e * Math.sin(E) - M) / (1 - o.e * Math.cos(E));
  const c = Math.cos(E), s = Math.sin(E), b = Math.sqrt(1 - o.e * o.e), x = o.a * (c - o.e), y = o.a * b * s, w = (n * o.a) / (1 - o.e * c), vx = -w * s, vy = w * b * c;
  const cp = Math.cos(o.peri), sp = Math.sin(o.peri), cn = Math.cos(o.node), sn = Math.sin(o.node), ci = Math.cos(o.i), si = Math.sin(o.i), put = (p: number, q: number): [number, number, number] => { const u = cp * p - sp * q, v = sp * p + cp * q; return [cn * u - sn * ci * v, sn * u + cn * ci * v, si * v]; };
  return { pos: put(x, y), vel: put(vx, vy) };
}
/** The same for the graphics chip: from the six numbers, 0 to 1. `t`: years since 2000, given as whole years and the rest, or a century would blur the place. */
export const ORBIT = /* glsl */ `
void orbit(vec3 q, vec3 w, vec2 t, float mu, out vec3 pos, out vec3 vel){
  float a = exp(${A0.toFixed(7)} + ${(A1 - A0).toFixed(7)} * q.x), e = q.y, i = q.z * ${Math.PI.toFixed(8)}, n = sqrt(mu / (a * a * a)); vec3 g = w * ${((TAU * Q) / 65536).toFixed(8)};
  float turns = n / ${TAU.toFixed(8)}, M = (fract(fract(turns * t.x) + turns * t.y + g.z / ${TAU.toFixed(8)} + .5) - .5) * ${TAU.toFixed(8)}, E = M + e * sin(M) * (1. + e * cos(M)); for (int k = 0; k < 3; k++) E -= (E - e * sin(E) - M) / (1. - e * cos(E));
  float c = cos(E), s = sin(E), b = sqrt(max(1. - e * e, 0.)), v = n * a / (1. - e * c); vec2 p = a * vec2(c - e, b * s), d = v * vec2(-s, b * c); float cp = cos(g.y), sp = sin(g.y), cn = cos(g.x), sn = sin(g.x), ci = cos(i), si = sin(i);
  mat2 r = mat2(cp, sp, -sp, cp); p = r * p; d = r * d; pos = vec3(cn * p.x - sn * ci * p.y, sn * p.x + cn * ci * p.y, si * p.y); vel = vec3(cn * d.x - sn * ci * d.y, sn * d.x + cn * ci * d.y, si * d.y); }`;

// ------------------------------------------------------------------------------------------------ orbits by lot
/** Half axes: from, to (AU), how many of a thousand, and the usual size of e and i (degrees) there. */
export const ZONES = [
  { name: 'Hungarias', from: 1.8, to: 2, share: 18, e: 0.07, i: 21, flat: 2.5 }, { name: 'close to Earth', from: 0.8, to: 2.8, share: 26, e: 0.42, i: 11, flat: 0 }, { name: 'inner belt', from: 2.1, to: 2.5, share: 335, e: 0.14, i: 5.2, flat: 0 },
  { name: 'middle belt', from: 2.5, to: 2.82, share: 330, e: 0.145, i: 8.6, flat: 0 }, { name: 'outer belt', from: 2.82, to: 3.27, share: 268, e: 0.125, i: 9.4, flat: 0 }, { name: 'Cybeles', from: 3.27, to: 3.7, share: 4, e: 0.08, i: 9, flat: 0 }, { name: 'Hildas', from: 3.92, to: 4.0, share: 5, e: 0.17, i: 8, flat: 0 }, { name: 'Trojans', from: 5.08, to: 5.32, share: 14, e: 0.07, i: 11, flat: 0 },
] as const;
/** Where Jupiter's pull has emptied the belt (Kirkwood 1866): one turn of Jupiter for 4, 3, 5/2, 7/3 and 2 of theirs. */
export const GAPS: [a: number, half: number][] = [[2.065, 0.03], [2.502, 0.017], [2.825, 0.009], [2.958, 0.006], [3.279, 0.03]];

const rng = (seed: number) => (): number => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
/** `n` asteroids, beginning with number `first`: the same ones every time. `jupiter`: its mean longitude at 2000, for those that share its orbit. */
export function byLot(first: number, n: number, jupiter = 0.6005): Uint16Array {
  const out = new Uint16Array(n * 6), all = ZONES.reduce((s, z) => s + z.share, 0), r = rng(first * 7919 + 11);
  for (let k = 0; k < n; k++) {
    let u = r() * all, z: (typeof ZONES)[number] = ZONES[ZONES.length - 1]; for (const q of ZONES) { if (u < q.share) { z = q; break; } u -= q.share; }
    let a = 0; do a = z.from + (z.to - z.from) * r(); while (z.name !== 'Trojans' && z.name !== 'Hildas' && GAPS.some(([g, h]) => Math.abs(a - g) < h * (0.7 + 0.6 * r())));
    // e and i spread as distances from a middle do when two directions are drawn by lot (Rayleigh); near Earth only what comes within 1.3 AU of the Sun
    let e = 0; do e = z.e * 0.8 * Math.sqrt(-2 * Math.log(1 - r())); while (e > 0.95 || (z.name === 'close to Earth' ? a * (1 - e) > 1.3 : a * (1 - e) < 1.35 || (a < 3.8 && a * (1 + e) > 4.6)));
    const i = z.flat ? z.i + z.flat * (r() + r() + r() - 1.5) : z.i * 0.8 * Math.sqrt(-2 * Math.log(1 - r())), node = r() * TAU, peri = r() * TAU; let mean = r() * TAU;
    if (z.name === 'Trojans') mean = jupiter + (r() < 0.6 ? 1 : -1) * (Math.PI / 3) + (r() + r() + r() - 1.5) * 0.5 - node - peri; // 60 degrees before Jupiter and behind it; more of them before it
    pack({ a, e, i: Math.min(Math.PI, (i * Math.PI) / 180), node, peri, mean }, out, k * 6);
  }
  return out;
}
/** Years since noon on 1 January 2000. */
export const since2000 = (ms: number): number => (ms - 946_728_000_000) / 31_557_600_000;
