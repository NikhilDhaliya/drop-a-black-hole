// The asteroids: every one that the Minor Planet Center knows, each on its own orbit. No screen in here.
// One asteroid is seven numbers of 16 bits: the shape and place of its orbit, and how bright it is. Where it is on any day follows from them alone (Kepler),
// so nothing has to be stepped until something is changed. Then src/scene/swarm.ts lets them go: from there on they feel every heavy body.
// The list is made by tools/belt.mjs; what is measured, left out and drawn by us: docs/credits-belt.md.
import { GM } from '../types.ts';

/** The list this page has. `epoch`: the moment for which it says where each of them was (0 h, 9 June 2026, terrestrial time), days after noon on 1 January 2000. */
export const LIST = { day: '2026-12-26', epoch: 9655.5, known: 1_604_103, n: 1_603_623 };
export const PART = 1 << 17; // in one file; the brightest come first
export const PARTS = Math.ceil(LIST.n / PART);
export const fileOf = (part: number): string => `/data/asteroids-${LIST.day}/${String(part).padStart(2, '0')}.bin`;

export const NUMBERS = 8; // for one asteroid: six of its orbit, its brightness, and one that is free
const A0 = Math.log(0.45), A1 = Math.log(100); // the shortest and longest half axis that fits, AU
const H0 = 3, H1 = 25.68; // the same for its brightness
const TAU = 2 * Math.PI, Q = 65535;
/** a in AU, e, then i (tilt), node, peri and mean, radians; mean is the mean anomaly at LIST.epoch. h: absolute magnitude, five less is ten times as wide. */
export interface Orbit { a: number; e: number; i: number; node: number; peri: number; mean: number; h: number }

const turnTo = (x: number): number => Math.round((x / TAU - Math.floor(x / TAU)) * 65536) % 65536, clamp = (x: number): number => Math.round(Math.min(1, Math.max(0, x)) * Q);
export function pack(o: Orbit, to: Uint16Array, at: number): void {
  to[at] = clamp((Math.log(o.a) - A0) / (A1 - A0)); to[at + 1] = clamp(o.e); to[at + 2] = clamp(o.i / Math.PI); to[at + 3] = turnTo(o.node); to[at + 4] = turnTo(o.peri); to[at + 5] = turnTo(o.mean); to[at + 6] = clamp((o.h - H0) / (H1 - H0)); to[at + 7] = 0;
}
export const unpack = (d: Uint16Array, at: number): Orbit => ({ a: Math.exp(A0 + ((A1 - A0) * d[at]) / Q), e: d[at + 1] / Q, i: (d[at + 2] / Q) * Math.PI, node: (d[at + 3] / 65536) * TAU, peri: (d[at + 4] / 65536) * TAU, mean: (d[at + 5] / 65536) * TAU, h: H0 + ((H1 - H0) * d[at + 6]) / Q });

/** Two groups go round in step with Jupiter: the Trojans once while it goes round once, the Hildas three times while it goes round twice. Its pull lets each of them run ahead
 *  and fall back a little, and never lose the step. Without that pull they would be spread all round within some hundred years, so here they swing: from half axis, to, the one that
 *  keeps the step, AU, and how long one swing takes, years. */
const JUPITER = 5.2012; // something light goes round there in Jupiter's 4,332.59 days
export const STEP: [from: number, to: number, a: number, swing: number][] = [[5, 5.4, JUPITER, 148], [3.9, 4.05, JUPITER * (2 / 3) ** (2 / 3), 270]];
/** How far the mean anomaly has moved after `t` years. */
function gone(a: number, t: number): number { const n = Math.sqrt(GM / a ** 3), s = STEP.find(([p, q]) => a > p && a < q); if (!s) return n * t; const m = Math.sqrt(GM / s[2] ** 3), w = TAU / s[3]; return m * t + ((n - m) * Math.sin(w * t)) / w; }

/** Place (AU) and speed (AU a year) seen from the Sun, `t` years after LIST.epoch. The graphics chip does the same (ORBIT below). */
export function stateAt(o: Orbit, t: number): { pos: [number, number, number]; vel: [number, number, number] } {
  const n = Math.sqrt(GM / o.a ** 3), M = (((o.mean + gone(o.a, t) + Math.PI) % TAU) + TAU) % TAU - Math.PI; let E = M + o.e * Math.sin(M) * (1 + o.e * Math.cos(M)); for (let k = 0; k < 8; k++) E -= (E - o.e * Math.sin(E) - M) / (1 - o.e * Math.cos(E));
  const c = Math.cos(E), s = Math.sin(E), b = Math.sqrt(1 - o.e * o.e), x = o.a * (c - o.e), y = o.a * b * s, w = (n * o.a) / (1 - o.e * c), vx = -w * s, vy = w * b * c;
  const cp = Math.cos(o.peri), sp = Math.sin(o.peri), cn = Math.cos(o.node), sn = Math.sin(o.node), ci = Math.cos(o.i), si = Math.sin(o.i), put = (p: number, q: number): [number, number, number] => { const u = cp * p - sp * q, v = sp * p + cp * q; return [cn * u - sn * ci * v, sn * u + cn * ci * v, si * v]; };
  return { pos: put(x, y), vel: put(vx, vy) };
}
/** How bright its dot is: as it is wide, against one of magnitude 17. A really large one is not drawn brighter than a star, and a really small one can still be seen. */
export const shine = (h: number): number => Math.min(6, Math.max(0.25, 10 ** (-0.2 * (h - 17))));
/** For the graphics chip: half axis and brightness out of the numbers, 0 to 1. */
export const READ = /* glsl */ `
float axis(float x){ return exp(${A0.toFixed(7)} + ${(A1 - A0).toFixed(7)} * x); }
float shine(float x){ return clamp(pow(10., -.2 * (${(H0 - 17).toFixed(2)} + ${(H1 - H0).toFixed(2)} * x)), .25, 6.); }`;
/** The same as stateAt: from the first six numbers. `t`: years since LIST.epoch, given as whole years and the rest, or a century would blur the place. */
export const ORBIT = /* glsl */ `
void orbit(vec3 q, vec3 w, vec2 t, float mu, out vec3 pos, out vec3 vel){
  float a = axis(q.x), e = q.y, i = q.z * ${Math.PI.toFixed(8)}, n = sqrt(mu / (a * a * a)), m = n, late = 0.; vec3 g = w * ${((TAU * Q) / 65536).toFixed(8)};
  ${STEP.map(([from, to, s, T]) => `if (a > ${from.toFixed(2)} && a < ${to.toFixed(2)}) { m = sqrt(mu / ${(s ** 3).toFixed(5)}); late = (n - m) * sin((t.x + t.y) * ${(TAU / T).toFixed(8)}) * ${(T / TAU / TAU).toFixed(7)}; }`).join('\n  ')}
  float turns = m / ${TAU.toFixed(8)}, M = (fract(fract(turns * t.x) + turns * t.y + late + g.z / ${TAU.toFixed(8)} + .5) - .5) * ${TAU.toFixed(8)}, E = M + e * sin(M) * (1. + e * cos(M)); for (int k = 0; k < 4; k++) E -= (E - e * sin(E) - M) / (1. - e * cos(E));
  float c = cos(E), s = sin(E), b = sqrt(max(1. - e * e, 0.)), v = n * a / (1. - e * c); vec2 r2 = a * vec2(c - e, b * s), d = v * vec2(-s, b * c); float cp = cos(g.y), sp = sin(g.y), cn = cos(g.x), sn = sin(g.x), ci = cos(i), si = sin(i);
  mat2 r = mat2(cp, sp, -sp, cp); r2 = r * r2; d = r * d; pos = vec3(cn * r2.x - sn * ci * r2.y, sn * r2.x + cn * ci * r2.y, si * r2.y); vel = vec3(cn * d.x - sn * ci * d.y, sn * d.x + cn * ci * d.y, si * d.y); }`;

// ------------------------------------------------------------------------------------------------ the files
/** Bits for e, i, node, peri, mean and h. With them a place in the main belt is off by about a thousandth of an AU, beyond Neptune by some hundredths: less than what is unknown about many of these orbits. */
const BITS = [11, 12, 13, 13, 13, 6] as const, EACH = BITS.reduce((s, b) => s + b, 0);
/** One file: how many (4 bytes), then for each, from the shortest half axis to the longest, a 0 for every step that its half axis is longer than the last one's, a 1, and the rest. */
export function squeeze(d: Uint16Array): Uint8Array {
  const n = d.length / NUMBERS, order = Uint32Array.from({ length: n }, (_, i) => i).sort((p, q) => d[NUMBERS * p] - d[NUMBERS * q] || p - q), last = n ? d[NUMBERS * order[n - 1]] : 0, out = new Uint8Array(4 + Math.ceil((last + n * (1 + EACH)) / 8)); new DataView(out.buffer).setUint32(0, n, true);
  let at = 32, a = 0; const put = (x: number, bits: number): void => { for (let b = bits - 1; b >= 0; b--, at++) if ((x >> b) & 1) out[at >> 3] |= 128 >> (at & 7); };
  for (const i of order) { const o = NUMBERS * i; at += d[o] - a; a = d[o]; put(1, 1); BITS.forEach((b, k) => { const x = d[o + 1 + k], turn = k > 1 && k < 5; put(turn ? Math.round(x / 2 ** (16 - b)) % 2 ** b : Math.round((x / Q) * (2 ** b - 1)), b); }); }
  return out;
}
/** Back to the seven numbers, those that come nearest to the Sun first: the graphics chip works on neighbours together, and near the Sun it needs finer steps. `light`: the brightness of all of them together. */
export function unfold(file: ArrayBuffer): { data: Uint16Array; light: number } {
  const n = new DataView(file).getUint32(0, true), f = new Uint8Array(file), raw = new Uint16Array(n * NUMBERS), near = new Float32Array(n); let at = 32, a = 0, light = 0;
  const get = (bits: number): number => { let x = 0; for (let left = bits; left > 0;) { const room = 8 - (at & 7), k = Math.min(room, left); x = (x << k) | ((f[at >> 3] >> (room - k)) & ((1 << k) - 1)); at += k; left -= k; } return x; };
  for (let i = 0; i < n; i++) {
    const o = NUMBERS * i; while (!((f[at >> 3] >> (7 - (at & 7))) & 1)) { if (at >= f.length * 8) throw new Error('This list of asteroids is cut short'); a++; at++; } at++; raw[o] = a;
    for (let k = 0; k < 6; k++) { const b = BITS[k], x = get(b); raw[o + 1 + k] = k > 1 && k < 5 ? x * 2 ** (16 - b) : Math.round((x / (2 ** b - 1)) * Q); }
    near[i] = Math.exp(A0 + ((A1 - A0) * a) / Q) * (1 - raw[o + 1] / Q); light += shine(H0 + ((H1 - H0) * raw[o + 6]) / Q);
  }
  const order = Uint32Array.from({ length: n }, (_, i) => i).sort((p, q) => near[p] - near[q]), data = new Uint16Array(raw.length); order.forEach((i, to) => data.set(raw.subarray(NUMBERS * i, NUMBERS * i + NUMBERS), NUMBERS * to)); return { data, light };
}
/** Years since LIST.epoch. */
export const sinceList = (ms: number): number => ((ms - 946_728_000_000) / 864e5 - LIST.epoch) / 365.25;
