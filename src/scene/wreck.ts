// Earth is torn by a black hole of 1.13 Earth masses that falls straight through it. Nothing here is invented movement: 40,000 pieces follow a
// calculation made beforehand (smoothed particle hydrodynamics with self-gravity, docs/credits-wreck.md), kept at some thirty moments.
// Two layers are drawn. The ground: the real globe's map on a skin that is carried along by the pieces under it; where it is stretched it
// breaks into plates, and where it is melted it is gone. The inside: every piece is a soft patch, the patches melt into one surface with a
// depth, a temperature and a place in the old Earth, and that surface is lit by the Sun and glows by its heat. What is too thin for a surface
// is drawn as torn wisps that only add up to one cloud, and what flies alone as a spray of drops.
// This file can be read by the tests without a page: whatever needs one is loaded in Wreck.load().
import * as THREE from 'three';

// ---------------------------------------------------------------- the file
export interface WreckHead {
  n: number; iron: number; // pieces; the first `iron` of them are the core
  at: number[]; step: number[]; // the kept moments, minutes after contact; how finely places are kept there, in 1000 km
  hole: { from: number; every: number; n: number }; // the hole's path has moments of its own, minutes
  touch: number; // minutes: the raised ground meets the hole
}
export interface WreckData extends WreckHead {
  pos: Float32Array[]; // for each moment x, y, z of every piece, 1000 km from the common centre of mass; the hole comes along +x
  T: Uint8Array[]; // temperature: 300 K x 2^(T / 10)
  rho: Uint8Array[]; // density: 1 kg/m3 x 2^(rho / 4)
  deep: Uint8Array[]; // 1: other pieces on all sides, never seen
  path: Float32Array; // x, y, z of the hole
}
export const kelvin = (code: number): number => 300 * 2 ** (code / 10);
/** The place a piece is expected at from the moments before it: a curve through the last three, held back a little. */
export function guess(at: number[], k: number, back: Float32Array[], i: number): number {
  if (k === 0) return 0; const c = back[k - 1][i]; if (k === 1) return c; const b = back[k - 2][i], t = at[k], C = at[k - 1], B = at[k - 2], line = c + ((c - b) * (t - C)) / (C - B); if (k === 2) return line;
  const a = back[k - 3][i], A = at[k - 3], bend = (a * (t - B) * (t - C)) / ((A - B) * (A - C)) + (b * (t - A) * (t - C)) / ((B - A) * (B - C)) + (c * (t - A) * (t - B)) / ((C - A) * (C - B)); return line + 0.7 * (bend - line);
}
/** The file read back. Its numbers are small differences to what was expected, so they pack well (gzip). `rest` lets the page draw in between. */
export async function unpack(file: ArrayBuffer, rest: () => Promise<void> = async () => undefined): Promise<WreckData> {
  if (new DataView(file).getUint32(0) !== 0x57524b31) throw new Error('not the file of the torn Earth'); // "WRK1"
  const long = new DataView(file).getUint32(4, true), head = JSON.parse(new TextDecoder().decode(new Uint8Array(file, 8, long))) as WreckHead, { n } = head;
  const raw = new Uint8Array(await new Response(new Blob([new Uint8Array(file, 8 + long)]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
  const pos: Float32Array[] = [], T: Uint8Array[] = [], rho: Uint8Array[] = [], deep: Uint8Array[] = []; let o = 0;
  for (let k = 0; k < head.at.length; k++) {
    const p = new Float32Array(3 * n), h = head.step[k];
    for (let e = 0; e < 3; e++, o += 2 * n) for (let i = 0, a = 0, b = 0, c = 0; i < n; i++) { // a, b, c: by how much the three pieces before this one were off
      const u = raw[o + i] | (raw[o + n + i] << 8), was = guess(head.at, k, pos, 3 * i + e), v = was + (a + b + c) / 3 + (u & 1 ? -(u + 1) / 2 : u / 2) * h; p[3 * i + e] = v; a = b; b = c; c = v - was; }
    pos.push(p);
    for (const list of [T, rho]) { const q = new Uint8Array(n), w = list[k - 1]; for (let i = 0; i < n; i++) q[i] = raw[o + i] + (w ? w[i] : i ? q[i - 1] : 0); list.push(q); o += n; }
    const d = new Uint8Array(n); for (let i = 0; i < n; i++) d[i] = (raw[o + (i >> 3)] >> (i & 7)) & 1; deep.push(d); o += (n + 7) >> 3; await rest();
  }
  return { ...head, pos, T, rho, deep, path: new Float32Array(raw.slice(o, o + 12 * head.hole.n).buffer) };
}
/** The four moments round this one and how much each counts: a smooth curve through all of them (cubic, the slope at each from its two neighbours). */
export function mixOf(at: number[], m: number): { k: number[]; w: number[] } {
  const last = at.length - 1; m = Math.min(at[last], Math.max(at[0], m)); let i = 0; while (i < last - 1 && at[i + 1] <= m) i++;
  const k = [Math.max(0, i - 1), i, i + 1, Math.min(last, i + 2)], t1 = at[i], t2 = at[i + 1], t0 = i ? at[i - 1] : 2 * t1 - t2, t3 = i + 2 <= last ? at[i + 2] : 2 * t2 - t1, h = t2 - t1, u = (m - t1) / h, w = [0, (1 + 2 * u) * (1 - u) ** 2, u * u * (3 - 2 * u), 0], p = u * (1 - u) ** 2 * h, q = u * u * (u - 1) * h;
  const slope = (a: number, b: number, c: number, x: number): number[] => [(2 * x - b - c) / ((a - b) * (a - c)), (2 * x - a - c) / ((b - a) * (b - c)), (2 * x - a - b) / ((c - a) * (c - b))], A = slope(t0, t1, t2, t1), B = slope(t1, t2, t3, t2);
  for (let j = 0; j < 3; j++) { w[j] += p * A[j]; w[j + 1] += q * B[j]; } return { k, w };
}
/** Where the hole is, in 1000 km from the common centre of mass. */
export function holeAt(d: WreckData, m: number, out: [number, number, number] = [0, 0, 0]): [number, number, number] {
  const { from, every, n } = d.hole, x = Math.min(n - 1.001, Math.max(0, (m - from) / every)), i = Math.floor(x), u = x - i, p = d.path, a = Math.max(0, i - 1), c = i + 1, e = Math.min(n - 1, i + 2);
  for (let j = 0; j < 3; j++) { const p0 = p[3 * a + j], p1 = p[3 * i + j], p2 = p[3 * c + j], p3 = p[3 * e + j]; out[j] = p1 + 0.5 * u * (p2 - p0 + u * (2 * p0 - 5 * p1 + 4 * p2 - p3 + u * (3 * (p1 - p2) + p3 - p0))); } return out;
}

// ---------------------------------------------------------------- the picture
export interface WreckPlace {
  at: THREE.Vector3; k: number; // the common centre of mass in scene units, the camera at the origin; scene units for one AU
  along: THREE.Vector3; up: THREE.Vector3; // scene axes: the way the hole falls, as it was before contact; the side the Earth's north is on (fixes the turn round `along`)
  sun: THREE.Vector3; light: [number, number, number]; // direction to the Sun; its light, about 1 as today
  globe: THREE.Quaternion; // how the page's globe is turned (its ball: +y north, map as on a three.js sphere) at the moment `since`
  show?: number; // 0 to 1: how much of it is seen, once the ground is gone
  since?: number; // minutes, from when on this is drawn in place of the globe; the Earth turns on from there
}
const MM = 1e6 / 149_597_870_700; // 1000 km in AU
const HOLE = 1.127, RE = 6.371, SPIN = (2 * Math.PI) / 1436.07; // the hole's mass, Earths; Earth's radius, 1000 km; its spin, radians a minute
const WIDE = 256, FINE = 0.008; // pieces in a row of the texture; its places are whole numbers of 8 km
const CRUST = 19; // minutes: no ground is left by then

/** Places, heat and density of a piece at this moment. Near the hole a piece runs round it between two kept moments: there its distance and its
 *  direction from the hole are followed, not a straight mean, or everything would shrink onto the hole in between. */
const PIECE = /* glsl */ `
precision highp float; precision highp int; precision highp isampler2DArray;
uniform isampler2DArray uPos; uniform ivec4 uK; uniform vec4 uW, uWay, uHole; uniform vec3 uHoles[4]; uniform float uMix, uMass;
ivec2 cell(int i){ return ivec2(i % ${WIDE}, i / ${WIDE}); }
vec4 raw(int i, int k){ return vec4(texelFetch(uPos, ivec3(cell(i), k), 0)); }
struct Piece { vec3 p, v; float T, rho, deep; bool lost; };
Piece piece(int i){
  Piece q; q.v = vec3(0.); vec4 a[4]; for (int j = 0; j < 4; j++) a[j] = raw(i, uK[j]);
  vec3 line = vec3(0.), d = vec3(0.); float far = 0., most = 0.;
  for (int j = 0; j < 4; j++) { vec3 x = a[j].xyz * ${FINE}, v = x - uHoles[j]; line += uW[j] * x; q.v += uWay[j] * x; d += uW[j] * v; far += uW[j] * length(v); vec3 m = abs(a[j].xyz); most = max(most, max(m.x, max(m.y, m.z))); }
  float near = 1. - smoothstep(3., 5., far); q.p = near > 0. ? mix(line, uHole.xyz + normalize(d + 1e-5) * max(far, 0.), near) : line; q.lost = most > 32000.;
  ivec2 c = ivec2(a[1].w, a[2].w); vec2 T = vec2(c & 127), r = vec2((c >> 7) & 127), s = vec2((c >> 14) & 1);
  q.T = mix(T.x, T.y, uMix); q.rho = mix(r.x, r.y, uMix); q.deep = min(s.x, s.y); return q;
}
float h1(float n){ return fract(sin(n * 12.9898) * 43758.5453); }
vec3 h3(float n){ return vec3(h1(n), h1(n + 17.3), h1(n + 41.7)); }
/** How wide a piece is, 1000 km: the room it has. */
float room(float rho){ return pow(uMass / exp2(rho * .25), .33333); }
`;
/** The colour of glowing rock: a black body (Planck, CIE 1931), brightest channel 1, in steps of 100 K up to 12,800 K. */
const GLOW = /* glsl */ `
uniform sampler2D uGlow;
vec3 glow(float T){ return texture2D(uGlow, vec2(clamp(T / 12800., .004, .996), .5)).rgb; }
float kelvinAt(float code){ float K = 300. * exp2(code * .1); return K < 6000. ? K : 6000. * pow(K / 6000., .12); } // what is hotter lies behind vapour that has shone its heat away: 50,000 K inside looks like 7,700 K
/** How bright. True light grows about ten thousandfold from 1300 to 4000 K; an eye or a camera squeezes that, and so does this. */
float shine(float T){ float x = T / 3000.; x *= x * x; return T < 700. ? 0. : 1.9 * x / (x + 1.5); }
`;
const PIECES_VERT = /* glsl */ `${PIECE}
uniform mat4 uSee; uniform mat4 projectionMatrix_; uniform vec2 uDeep; uniform float uTall; uniform vec3 uRest0;
uniform vec3 uFew; in vec3 aId; // the piece; one beside it, and how far towards that one: a crowd of small shreds stands for a loose piece
uniform float uGround, uBorn; flat out vec4 vA; flat out vec4 vB; flat out vec4 vC; flat out vec3 vD; flat out vec3 vR; flat out vec3 vU; // vR, vU: how the place in the old Earth changes to the right and upwards inside this patch
uniform sampler2D uFront, uVeil;
/** How far z lies behind the farthest of what is seen at five places of this patch. */
float behind(sampler2D wall, vec2 s, vec2 o, float z){ float f = -1.; for (int k = 0; k < 5; k++) { vec2 e = k == 0 ? vec2(0.) : vec2(float(k & 1) * 2. - 1., float(k >> 1 & 1) * 2. - 1.) * .6; f = max(f, textureLod(wall, s + e * o, 0.).r); } return z - uDeep.x - f * (uDeep.y - uDeep.x); }
void main(){
  int i = int(aId.x); gl_Position = vec4(0., 0., 2., 1.); gl_PointSize = 1.; vA = vB = vC = vec4(0.); vR = vU = vec3(0.);
  { ivec2 a = ivec2(raw(i, uK[1]).w, raw(i, uK[2]).w), r = (a >> 7) & 127, T = a & 127; // most leave here, before the dear part
#ifdef GAS
    if (min(r.x, r.y) > (max(T.x, T.y) > 33 ? 49 : 41) && max(T.x, T.y) < 65) return; }
#else
    if (max(r.x, r.y) < 34 || ((a.x & a.y) >> 14) == 1) return; }
#endif
  Piece q = piece(i); if (q.lost || q.deep > .99) return;
  float d = room(q.rho), white = smoothstep(33., 41., q.T), firm = smoothstep(26. + 10. * white, 42. + 8. * white, q.rho) * (1. - smoothstep(64., 74., q.T)); // 90 to 1,400 kg/m3: from vapour full of drops to foam and melt; white-hot it must be denser to hold together; above 25,000 to 50,000 K it is plasma, however dense
#ifdef GAS
  if (firm > .8) return;
#else
  if (firm < .5) return;
#endif
  vec3 X = (raw(i, 0).xyz * ${FINE} - uRest0) / ${RE}; float K = 300. * exp2(q.T * .1), r = min(d * 1.12, 1.6) * uBorn; if (uGround > .5 && K < 1950. && length(X) > .9) return; // under ground that still holds
  vec4 way = uSee * vec4(q.v, 0.); float run = length(way.xy); vec2 along = run > 1e-4 ? way.xy / run : vec2(1., 0.);
  if (aId.z > 0.) { Piece b = piece(int(aId.y)); if (b.lost) return; vec3 to = b.p - q.p; float l = length(to), go = min(1., 3. * d / max(l, 1e-4)) * aId.z; q.p += to * go; X += ((raw(int(aId.y), 0).xyz * ${FINE} - uRest0) / ${RE} - X) * go; }
#ifdef MIST
  float own = h1(aId.x + aId.z * 91.), here = clamp(uFew.y - float(gl_VertexID) / uFew.z, 0., 1.); if (here <= 0.) return; r = min(d, 1.9) * (aId.z > 0. ? (.28 + .95 * own * own) * uFew.x : 1.5); // one wide thin veil and several small shreds
#elif defined(GAS)
  r = min(d, 1.9) * .85;
#endif
  vec4 v = uSee * vec4(q.p, 1.); if (v.z > -r) return;
  gl_Position = projectionMatrix_ * v; float R = r * uTall / -v.z; if (gl_Position.x < -gl_Position.w - R / uTall * 4. * gl_Position.w || abs(gl_Position.y) > gl_Position.w * 1.4) { gl_Position = vec4(0., 0., 2., 1.); return; }
  gl_PointSize = clamp(2. * R, 1.5, 200.);
  float seen = 1., z = -v.z - r * .5; gl_Position.z = clamp((z - uDeep.x) / (uDeep.y - uDeep.x), 0., .9999) * 2. * gl_Position.w - gl_Position.w;
#ifdef SECOND
  if (behind(uFront, gl_Position.xy / gl_Position.w * .5 + .5, .5 * gl_PointSize / vec2(textureSize(uFront, 0)), -v.z) > mix(2.2, 4.5, smoothstep(33., 41., q.T)) * r) { gl_Position = vec4(0., 0., 2., 1.); return; }
#endif
#ifdef MIST
  { vec2 s = gl_Position.xy / gl_Position.w * .5 + .5, o = gl_PointSize / vec2(textureSize(uFront, 0)); float past = behind(uVeil, s, o, -v.z) / d; seen = smoothstep(1.7, 1., past) * here * mix(1., aId.z > 0. ? .22 : .5, smoothstep(.8, 1.9, d)); /* alone it is only a spray: the drops show it */ if (past > 1.7 || behind(uFront, s, o, -v.z) > .5 * r) { gl_Position = vec4(0., 0., 2., 1.); return; } }
#endif
#ifdef MIST
  { float k = 300. * exp2(q.T * .1); if (k > 2600.) k = min(2600. * pow(k / 2600., mix(.4, .9, smoothstep(32., 44., q.rho))), 9000.); q.T = 10. * log2(k / 300.); } // of a loose cloud one sees the cool outside, where its vapour turns to drops; a dense one shines from nearer its heart
#endif
  vA = vec4(X, q.T); vB = vec4(-v.z, r, firm, R); vC = vec4(h3(float(i) + aId.z * 7.7), aId.z);
#ifndef GAS
  vC.w = mix(.6, 1., smoothstep(46., 38., q.rho)) * smoothstep(41., 33., q.T); // how torn its edge is: most where the rock is loose; what is hotter than 3,000 to 5,000 K runs together
#endif
  vD = vec3(along.x, -along.y, seen); float s0 = .045 * r / d; vR = vec3(uSee[0].x, uSee[1].x, uSee[2].x) * s0; vU = vec3(uSee[0].y, uSee[1].y, uSee[2].y) * s0;}`;
/** Where the melt thins out its patches are ragged, or one would see that they are round. */
const RAGGED = /* glsl */ `
float grain(vec2 q, vec3 own){ float a = own.x * 6.28; q = mat2(cos(a), sin(a), -sin(a), cos(a)) * q; return textureLod(uFine, own * 7. + q.x * vec3(.09, .08, .05) + q.y * vec3(-.08, .05, .07), 0.).a - .5; } // aslant, or the grid of the noise shows as steps
bool ragged(float e, float n, float firm, float loose){ return e > mix(.12, .5, smoothstep(.5, .97, firm)) + n * max(1.5 * smoothstep(1., .9, firm), loose) - .1 * loose; }`;
/** Noise that sticks to the rock. Drawn out or squeezed, its detail would become a blur or a flicker: so the size is chosen, in steps of two that melt into
 *  each other, by how much rock lies in one point of the picture (J). `wide` points for one repeat, about six lumps; never larger than `most` repeats in an Earth radius. */
const STICK = /* glsl */ `
vec4 stick(vec3 X, float J, float wide, float most, float o){
  float k = min(log2(1. / max(J * wide, 1e-6)), log2(most)), f = floor(k), t = k - f, s = exp2(f), lod = max(0., log2(max(J * s * 128., 1e-6)));
  vec4 a = textureLod(uFine, X * s + f * .37 + o, lod), b = textureLod(uFine, X * s * 2. + (f + 1.) * .37 + o, lod + 1.); t = smoothstep(.0, 1., t);
  return mix(vec4(.36, .24, .16, .5), mix(a, b, t), 1. / sqrt(t * t + (1. - t) * (1. - t)) * .5 + .5); }`;
/** First pass: how far away the nearest patch is. Flat round patches: cheap, and what is behind them need not be drawn at all. */
const FRONT = /* glsl */ `
precision highp float; precision highp sampler3D;
uniform sampler3D uFine; flat in vec4 vA; flat in vec4 vB; flat in vec4 vC; flat in vec3 vD; layout(location = 0) out vec4 o0;
${RAGGED}
void main(){ if (vB.y <= 0.) discard; vec2 q = gl_PointCoord * 2. - 1.; float e = dot(q, q);
  if (e > 1. || ragged(e, grain(q, vC.xyz), vB.z, vC.w)) discard; o0 = vec4(gl_FragCoord.z, 0., 0., 1.); }`;
/** The same for the thin stuff, coarser: of a cloud of it only the outer layers are seen. */
const VEIL = /* glsl */ `
precision highp float; flat in vec4 vB; layout(location = 0) out vec4 o0; void main(){ if (vB.y <= 0. || dot(gl_PointCoord - .5, gl_PointCoord - .5) > .2) discard; o0 = vec4(gl_FragCoord.z, 0., 0., 1.); }`;
/** Second pass: all patches near the front add up what they carry, the middle of each counting most. */
const BLEND = /* glsl */ `
precision highp float; precision highp sampler3D;
uniform sampler2D uFront; uniform vec2 uDeep; uniform sampler3D uFine;
flat in vec4 vA; flat in vec4 vB; flat in vec4 vC; flat in vec3 vD; flat in vec3 vR; flat in vec3 vU; layout(location = 0) out vec4 o0; layout(location = 1) out vec4 o1;
${RAGGED}
void main(){ if (vB.y <= 0.) discard; vec2 q = gl_PointCoord * 2. - 1.; float e = dot(q, q); if (e > 1.) discard;
  float f = texelFetch(uFront, ivec2(gl_FragCoord.xy), 0).r, front = uDeep.x + f * (uDeep.y - uDeep.x), hot = smoothstep(33., 41., vA.w), z = vB.x - vB.y * (sqrt(1. - e) * mix(.8, .2, hot) - .3), back = z - front, reach = mix(1.5, 4., hot); // white-hot patches melt into each other from deeper down
  if (f > .9995) back = 0.; if (back > vB.y * reach) discard;
  float w = (1. - e) * (1. - e), n = grain(q, vC.xyz); if (ragged(e * .6, n, vB.z, vC.w)) discard; w *= .4 + .6 * vB.z;
  w *= smoothstep(reach, .5, back / vB.y);
  o0 = vec4(back * w, vA.w * w * .01, vB.z * w, w); o1 = vec4((vA.xyz + q.x * vR - q.y * vU) * w, n * w); }`;
/** What is too thin to have a surface, glowing vapour full of drops: patches of torn wisps, drawn out the way they fly, that only add up, on a sheet half as fine. None has a colour of its own, or one would see them singly. */
const GAS = /* glsl */ `
precision highp float; precision highp sampler3D;
uniform sampler2D uFront; uniform vec2 uDeep; uniform sampler3D uFine;
flat in vec4 vA; flat in vec4 vB; flat in vec4 vC; flat in vec3 vD; layout(location = 0) out vec4 o0; layout(location = 1) out vec4 o1;
void main(){ if (vB.y <= 0.) discard; vec2 q = gl_PointCoord * 2. - 1.; vec2 l = vec2(dot(q, vD.xy), dot(q, vec2(-vD.y, vD.x)) * 1.4); float far = dot(l, l); if (far > 1.) discard;
  float f = textureLod(uFront, gl_FragCoord.xy / vec2(textureSize(uFront, 0)) * 2., 0.).r, back = (vB.x - uDeep.x - f * (uDeep.y - uDeep.x)) / vB.y, w = (1. - far) * (1. - far) * vD.z * (vC.w <= 0. ? .22 : .3 + .7 * vC.x);
  if (f < .9995) w *= smoothstep(.9, -.4, back); if (w < .002) discard;
  vec3 at = vC.xyz * 7.; vec4 n = textureLod(uFine, at + vec3(l * vec2(.07, .2), 0.), max(0., log2(26. / vB.w))), m = textureLod(uFine, at.zxy + vec3(l * vec2(.22, .6), .3), max(0., log2(77. / vB.w)));
  float lump = (n.a - .5) + .7 * (m.a - .5); w = w * exp2(4.4 * lump + 2. * (n.b - .16)) - .035; if (w <= 0.) discard; float K = 300. * exp2(vA.w * .1);
  o0 = vec4(K * .001 * w, lump * w, w * w, w); o1 = vec4((m.b - .16) * w, vC.y * w, 0., w); }`;
/** The cloud they make: thin rims have cooled, thick parts let the heat out. */
const CLOUD = /* glsl */ `
precision highp float; precision highp sampler3D;
${GLOW}
uniform sampler2D uC, uD; uniform vec3 uSunV, uLight; layout(location = 0) out vec4 o0;
void main(){
  vec2 t = .5 / vec2(textureSize(uC, 0)), s = gl_FragCoord.xy * t; vec4 a = texture(uC, s); o0 = vec4(0.); if (a.w < .02) discard; vec4 b = texture(uD, s);
  float d = a.w, many = min(sqrt(d * d / max(a.z, 1e-4)), 3.), lump = a.y / d * many, wisp = b.x / d * many, own = b.y / d, S = d, A = 1. - exp(-S * S * 6. - S * .6); // the mean of many is flat: put back what it lost
  vec2 slope = vec2(texture(uC, s + vec2(t.x * 3., 0.)).w - texture(uC, s - vec2(t.x * 3., 0.)).w, texture(uC, s + vec2(0., t.y * 3.)).w - texture(uC, s - vec2(0., t.y * 3.)).w) / d;
  float open_ = smoothstep(-.2, 1.15, lump + .6 * wisp + .6 * (own - .5)), K = a.x / d * 1000., Ks = K * mix(.4, .97, open_ * (.45 + .55 * smoothstep(.1, 1.3, S)));
  vec3 N = normalize(vec3(-slope, 1.)); float sun = .25 + .75 * max(dot(N, uSunV), 0.);
  vec3 col = glow(Ks) * shine(Ks) * 1.5 + vec3(.07, .058, .047) * uLight * sun * (1. - smoothstep(1000., 1500., Ks)); o0 = vec4(col * A, A); }`;
/** Third pass: the sheet becomes a lit, glowing surface. Its fine detail is noise that sticks to the rock, so it is drawn out as the rock is. */
const LIT = /* glsl */ `
precision highp float; precision highp sampler3D;
${GLOW}
uniform sampler2D uFront, uA, uB; uniform vec2 uDeep, uPix; uniform vec3 uSunV, uLight; uniform sampler3D uFine;
layout(location = 0) out vec4 o0;
${STICK}
float deep(ivec2 p){ vec4 a = texelFetch(uA, p, 0); return a.w < .01 ? -1. : uDeep.x + texelFetch(uFront, p, 0).r * (uDeep.y - uDeep.x) + a.x / a.w; }
float slope(float l, float z, float r){ float a = l < 0. ? 9. : z - l, b = r < 0. ? 9. : r - z, s = abs(a) < abs(b) ? a : b; return abs(s) > .9 ? 0. : s; } // over an edge there is no slope
void main(){
  ivec2 p = ivec2(gl_FragCoord.xy); vec4 a = texelFetch(uA, p, 0); float w = a.w; o0 = vec4(0.); if (w < .01) discard; vec4 b = texelFetch(uB, p, 0) / w;
  float T = a.y / w * 100., firm = a.z / w, z = deep(p), px = z * uPix.x * 2.; vec3 X = b.xyz;
  vec3 N = vec3(slope(deep(p - ivec2(2, 0)), z, deep(p + ivec2(2, 0))), slope(deep(p - ivec2(0, 2)), z, deep(p + ivec2(0, 2))), px); N = normalize(N);
  float J = 0.; for (int k = 0; k < 2; k++) { vec3 d[2]; for (int e = 0; e < 2; e++) { ivec2 o = p + (e * 2 - 1) * (k == 0 ? ivec2(5, 0) : ivec2(0, 5)); float cw = texelFetch(uA, o, 0).w; d[e] = cw > .01 ? texelFetch(uB, o, 0).xyz / cw - X : vec3(9.); } float l = length(d[0]), r = length(d[1]), m = min(l, r); J = max(J, m > 5. ? 0. : m / 5.); } J = max(J, 1e-5); // how much rock one point of the picture holds
  vec4 n1 = stick(X, J, 190., .8, 0.), n2 = stick(X, J, 70., 2.3, .37), n3 = stick(X, J, 34., 6.1, .71), n4 = stick(X, J, 16., 15., .13); float lump = (n1.a - .5) + .6 * (n2.a - .5) + .45 * (n3.a - .5) + .3 * (n4.a - .5);
  vec2 bump = vec2(dFdx(lump), dFdy(lump)) / max(px * .5, 1e-5); N = normalize(N - vec3(clamp(bump * .1, -1.5, 1.5), 0.) * N.z);
  float K = kelvinAt(T), hot = smoothstep(2300., 5200., K);
  // Open to space, melt grows a dark skin within seconds; where it is hotter it boils and keeps tearing the skin open, first along lines.
  float wide = mix(.05, .34, hot), crack = max(1. - smoothstep(0., wide, n1.g + lump * .22), .8 * (1. - smoothstep(0., wide, n2.g + lump * .3))), near_ = pow(1. - smoothstep(0., .5, n1.g + lump * .22), 2.), worn = smoothstep(-.12, .5, (n1.a - .5) + .6 * (n2.a - .5)), skin = clamp(mix(.37 + .34 * worn * worn + .16 * near_, .68, hot) + ((n3.a - .5) * .7 + (n4.a - .5) * .5) * .5 + lump * .45 * hot, .28, 1.);
  float Ks = K * mix(skin, 1., crack) * mix(.9, 1., firm) * mix(.9, 1., smoothstep(0., .6, N.z));
  float sun = max(dot(N, uSunV), 0.); vec3 rock = mix(vec3(.05, .042, .038), vec3(.15, .125, .105), clamp(lump + .5, 0., 1.));
  vec3 c = rock * sun * uLight * 1.3 * (1. - smoothstep(1150., 1600., Ks)) + glow(Ks) * shine(Ks) * (1. + 1.2 * lump * smoothstep(5000., 8000., Ks)); // what glows outshines the sunlight on it
  float A = smoothstep(.02, .3, w); o0 = vec4(c * A, A);
}`;
const PASTE = /* glsl */ `
uniform sampler2D uSheet, uMist; uniform vec4 uMap; uniform float uPieces, uShow; void main(){ if (uPieces < .5) discard; vec2 p = gl_FragCoord.xy * uMap.xy; vec4 a = texture2D(uSheet, p), b = texture2D(uMist, p); gl_FragColor = (b + a * (1. - b.a)) * uShow; }`;

// The ground. Its corners were carried along with the pieces under them when the file was read: place and heat, then the way it faces and how
// much wider it has been drawn.
const SKIN_VERT = /* glsl */ `
precision highp float; precision highp int; precision highp sampler2DArray;
uniform sampler2DArray uSkin; uniform ivec4 uK; uniform vec4 uW; uniform float uMix, uLift; uniform mat3 uBody; uniform vec4 uBall; uniform vec2 uTurn; // the page's round globe: its middle and the share of the real shape; its turn
attribute float aAt; // number of the corner
attribute vec3 aDir;
varying vec3 vP, vN, vL; varying vec2 vS;
vec4 tex(int i, int k, int half_){ return texelFetch(uSkin, ivec3(i % 256, i / 256, 2 * k + half_), 0); }
void main(){
  int i = int(aAt + .5); vec4 p = vec4(0.), n; for (int j = 0; j < 4; j++) p += uW[j] * tex(i, uK[j], 0); n = mix(tex(i, uK[1], 1), tex(i, uK[2], 1), uMix); vec3 D = vec3(uTurn.x * aDir.x - uTurn.y * aDir.y, uTurn.y * aDir.x + uTurn.x * aDir.y, aDir.z); p.xyz = mix(uBall.xyz + D * ${RE}, p.xyz, uBall.w); n = mix(vec4(D, 0.), n, uBall.w);
  vec3 N = normalize(n.xyz + 1e-6); vec4 w = modelMatrix * vec4(p.xyz + N * uLift, 1.); vP = w.xyz; vN = normalize(mat3(modelMatrix) * N); vL = uBody * aDir; vS = vec2(exp(n.w), mix(tex(i, uK[1], 0).w, tex(i, uK[2], 0).w, uMix));
  gl_Position = projectionMatrix * viewMatrix * w; }`;
const HIDDEN = /* glsl */ `
uniform sampler2D uFront; uniform vec4 uMap; uniform vec2 uDeep; uniform float uScale, uPieces;
bool hidden(vec3 v, float slack){ if (uPieces < .5) return false; float f = texture2D(uFront, gl_FragCoord.xy * uMap.xy).r; return f < .9995 && v.z / uScale > uDeep.x + f * (uDeep.y - uDeep.x) + slack; }`;
const SKIN = /* glsl */ `
precision highp sampler3D;
${GLOW}
${HIDDEN}
uniform sampler2D uDay, uNight, uClouds; uniform vec3 uSun, uLight, uLamp; uniform float uTime, uLampOn; uniform mat4 uView; uniform sampler3D uFine;
varying vec3 vP, vN, vL; varying vec2 vS;
void main(){
  float eye = -(uView * vec4(vP, 1.)).z; vec3 L = normalize(vL), N = normalize(vN), V = normalize(-vP); if (dot(N, V) < -.2) discard;
  if (hidden(vec3(0., 0., eye), .25 + .3 / max(dot(N, V), .1))) discard; // the patches are flat: where the ground falls away from us they stand out of it
  float u = atan(L.z, -L.x) / 6.2831853, u2 = fract(u); vec2 dx = dFdx(vec2(u, L.y)), dy = dFdy(vec2(u, L.y)), ex = vec2(dFdx(u2), dFdy(u2)); if (abs(ex.x) + abs(ex.y) < abs(dx.x) + abs(dy.x)) { dx.x = ex.x; dy.x = ex.y; }
  vec2 uv = vec2(u2, 1. - acos(clamp(L.y, -1., 1.)) / 3.14159265); float k = 1. / (3.14159265 * sqrt(max(1. - L.y * L.y, 1e-3))); dx.y *= k; dy.y *= k;
  float K = kelvinAt(vS.y), melt = smoothstep(1950., 2500., K), wide = max(vS.x, 1.), open_ = 1. - 1. / wide; // the share of the ground that is gap, if its plates keep their size
  vec4 n = texture(uFine, L * .85), m = texture(uFine, L * 3.1 + .2); float wall = min(n.g * 1.4 + .02, m.g * .8 + .05) + .1 * (m.a - .5);
  float gap = smoothstep(.03, -.03, wall - (open_ * .95 + melt * .8) + .01) * smoothstep(.0, .04, open_ + melt); if (melt > .5 || open_ > .87) discard;
  float d = dot(N, uSun), day = smoothstep(-.1, .35, d);
  vec3 g = textureGrad(uDay, uv, dx, dy).rgb, nite = textureGrad(uNight, uv, dx, dy).rgb; float cl = textureGrad(uClouds, uv + vec2(uTime * .0004, 0.), dx, dy).r * (1. - gap) * (1. - smoothstep(.05, .5, open_ + melt) * .7);
  float sea = smoothstep(.02, .16, g.b - g.r * .9), spec = pow(max(dot(N, normalize(uSun + V)), 0.), 60.) * sea * (1. - cl) * (1. - gap);
  float burnt = smoothstep(.0, .5, melt) * .8 + .6 * smoothstep(.12, .0, wall - open_ * .95) * smoothstep(.02, .1, open_); g *= 1. - .8 * clamp(burnt, 0., 1.);
  vec3 dayC = mix(g * 1.25, vec3(.95, .97, 1.), cl * .85) * (.1 + 1.25 * max(d, 0.)) * uLight + uLight * vec3(1., .86, .66) * spec * .7;
  float dusk = smoothstep(-.16, .02, d) * (1. - smoothstep(.02, .3, d)); dayC += vec3(.75, .28, .1) * dusk * .18 * uLight;
  vec3 niteC = nite * nite * vec3(1.7, 1.25, .75) * (1. - cl * .6) * (1. - smoothstep(.04, .12, open_ + melt)) + g * vec3(.006, .01, .02) + cl * vec3(.004, .007, .013);
  vec3 col = mix(niteC, dayC, day); float graze = 1. - max(dot(N, V), 0.);
  col += mix(vec3(.95, .36, .13), vec3(.22, .5, 1.), smoothstep(-.06, .16, d)) * pow(graze, 2.6) * smoothstep(-.25, .5, d) * .85 * uLight * (1. - gap);
  vec3 to = uLamp - vP; float far = length(to) / uScale; to = normalize(to); // the light of the white-hot rock round the hole
  col += mix(g * 1.3 + .03, vec3(.9), cl * .85) * vec3(1., .62, .3) * uLampOn * max(dot(N, to) + .15, 0.) / (1. + far * far * .12) * (1. - gap);
  float Kg = max(K, 1800.) * mix(.6 + .25 * smoothstep(-.1, .2, n.a - .5 + m.a - .5), 1.08, max(1. - smoothstep(0., .12, m.g), smoothstep(.0, .06, open_) * (1. - smoothstep(.1, .35, open_ + melt)))); col = mix(col, glow(Kg) * shine(Kg) + g * .02, gap);
  gl_FragColor = vec4(col, 1.);
}`;
const AIR = /* glsl */ `
precision highp sampler3D;
${GLOW}
${HIDDEN}
uniform vec3 uSun, uLight, uLamp; uniform mat4 uView; varying vec3 vP, vN, vL; varying vec2 vS;
void main(){ vec3 N = normalize(vN), V = normalize(-vP); float c = dot(N, V); if (c > 0.) discard; float eye = -(uView * vec4(vP, 1.)).z; if (hidden(vec3(0., 0., eye), 3.)) discard;
  float b = 1.06 * sqrt(max(1. - c * c, 0.)), h = b - 1., mu = dot(normalize(N - V * c), uSun);
  float thin = exp(-max(h, 0.) / .0075), wide = exp(-max(h, 0.) / .02), lit = smoothstep(-.3, .12, mu); vec3 low = mix(vec3(.75, .16, .05), vec3(1., .62, .3), smoothstep(-.2, .05, mu));
  vec3 g = mix(low, vec3(.42, .68, 1.), smoothstep(-.05, .22, mu)) * thin * 1.1 + vec3(.06, .26, .95) * wide * .7;
  float a = lit * smoothstep(.055, .035, h) * (1. - smoothstep(.1, 1., vS.x - 1.)) * smoothstep(4.5, 8., length(uLamp - vP) / uScale) * // torn off and blown away near the hole
     (1. - smoothstep(1850., 2100., kelvinAt(vS.y)));
  gl_FragColor = vec4(g * a * uLight, a); }`;
/** Loose drops: each piece of the spray stands for a crowd of them, scattered between it and the pieces that were beside it. */
const DROPS_VERT = /* glsl */ `${PIECE}
${GLOW}
uniform float uDpr, uUnit, uTall, uShow; attribute vec2 aWho; attribute vec4 aHow; varying vec3 vC; varying float vZ;
void main(){
  gl_Position = vec4(0., 0., 2., 1.); gl_PointSize = 1.; vC = vec3(0.); vZ = 0.; { ivec2 c = ivec2(raw(int(aWho.x), uK[1]).w, raw(int(aWho.x), uK[2]).w), r = (c >> 7) & 127; if (min(r.x, r.y) > 30) return; } Piece a = piece(int(aWho.x)); if (a.lost || a.deep > .5 || a.rho > 30.) return; Piece b = piece(int(aWho.y)); if (b.lost) return;
  float r = min(room(a.rho), 6.), lone = smoothstep(.9, 2.2, r); vec3 d = b.p - a.p; float l = length(d); d *= min(1., 2.2 * r / max(l, 1e-4)); vec3 e = h3(aHow.x * 91. + aHow.w * 17.) + h3(aHow.y * 53. + aHow.z * 29.) - 1., p = a.p + d * aHow.w * aHow.w + e * r * 1.2 + a.v * (h1(aHow.z * 71.) - .5) * 2.5 * lone;
  vec4 v = viewMatrix * modelMatrix * vec4(p, 1.); gl_Position = projectionMatrix * v; vZ = -v.z; float K = min(kelvinAt(a.T), 3200.) * mix(.45, .85, aHow.y), size = (.02 + .075 * pow(aHow.x, 5.)) * uUnit * uTall / vZ, see = min(size / uDpr, 1.);
  gl_PointSize = max(size, uDpr) * 1.6; vC = glow(K) * shine(K) * see * mix(.3, 7., lone) * aHow.y * aHow.y * uShow * smoothstep(30., 20., a.rho); }`;
const DROPS = /* glsl */ `${HIDDEN} varying vec3 vC; varying float vZ; void main(){ if (hidden(vec3(0., 0., vZ), 0.)) discard; float r = length(gl_PointCoord - .5) * 2.; gl_FragColor = vec4(vC * exp(-r * r * 3.), 0.); }`;

const sheet = (data: Uint8Array, w: number, h: number): THREE.DataTexture => { const t = new THREE.DataTexture(data, w, h); t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; return t; };
/** A black body's colour from 100 to 12,800 K, linear, brightest channel 1. */
function glowStrip(blackbody: (T: number) => [number, number, number]): THREE.DataTexture { const d = new Uint8Array(128 * 4); for (let i = 0; i < 128; i++) { const c = blackbody(100 * (i + 0.5)); d.set([c[0] * 255, c[1] * 255, c[2] * 255, 255], 4 * i); } return sheet(d, 128, 1); }

/** The ground as a net round the axis of the fall, finest where the hole comes in and goes out, and where the pieces under it carry its corners. */
async function makeSkin(d: WreckData, mid: number[], big: boolean, rest: () => Promise<void>): Promise<{ dir: Float32Array; index: Uint32Array; layers: Float32Array; high: number; count: number }> {
  const rings = big ? 150 : 96, round = big ? 168 : 108, count = rings * round, R = 0.85 * Math.cbrt(40000 / d.n), dir = new Float32Array(3 * count), home = d.pos[0];
  for (let i = 0; i < rings; i++) { const u = i / (rings - 1), a = Math.PI * (u - 0.08 * Math.sin(2 * Math.PI * u)), th = Math.min(Math.PI - 0.004, Math.max(0.004, a)); for (let j = 0; j < round; j++) { const ph = (2 * Math.PI * (j + 0.5 * (i & 1))) / round; dir.set([-Math.cos(th), Math.sin(th) * Math.cos(ph), Math.sin(th) * Math.sin(ph)], 3 * (i * round + j)); } }
  const index = new Uint32Array((rings - 1) * round * 6); let o = 0; for (let i = 0; i < rings - 1; i++) for (let j = 0; j < round; j++) { const e = (j + 1) % round, a = i * round + j, b = i * round + e, c = a + round, f = b + round; index.set(i & 1 ? [a, f, c, a, b, f] : [a, b, c, b, f, c], o); o += 6; }
  // the outer pieces, sorted into boxes
  const cells = new Map<number, number[]>(), box = (x: number, y: number, z: number): number => (Math.floor(x / R) + 40) * 10000 + (Math.floor(y / R) + 40) * 100 + Math.floor(z / R) + 40;
  for (let i = d.iron; i < d.n; i++) { const x = home[3 * i] - mid[0], y = home[3 * i + 1] - mid[1], z = home[3 * i + 2] - mid[2]; if (x * x + y * y + z * z < 27) continue; const c = box(x, y, z), l = cells.get(c); if (l) l.push(i); else cells.set(c, [i]); }
  // Moving least squares: weights that give every straight change of place back exactly, so the ground moves smoothly between the pieces.
  const from: number[] = [], who: number[] = [], much: number[] = [], M = new Float64Array(20);
  for (let v = 0; v < count; v++) {
    from.push(who.length); const X = dir[3 * v] * RE, Y = dir[3 * v + 1] * RE, Z = dir[3 * v + 2] * RE, near: number[] = []; M.fill(0);
    for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) for (let c = -1; c < 2; c++) for (const i of cells.get(box(X + a * R, Y + b * R, Z + c * R)) ?? []) { const x = (home[3 * i] - mid[0] - X) / R, y = (home[3 * i + 1] - mid[1] - Y) / R, z = (home[3 * i + 2] - mid[2] - Z) / R, q = x * x + y * y + z * z; if (q >= 1) continue; const w = (1 - q) ** 2, p = [1, x, y, z]; near.push(i, w, x, y, z); for (let r = 0; r < 4; r++) for (let s = 0; s < 4; s++) M[5 * r + s] += w * p[r] * p[s]; }
    for (let r = 1; r < 4; r++) M[6 * r] += 0.0004 * M[0]; M[4] = 1;
    for (let r = 0; r < 4; r++) { let b = r; for (let s = r + 1; s < 4; s++) if (Math.abs(M[5 * s + r]) > Math.abs(M[5 * b + r])) b = s; for (let c = 0; c < 5; c++) { const t = M[5 * r + c]; M[5 * r + c] = M[5 * b + c]; M[5 * b + c] = t; } const f = 1 / (M[6 * r] || 1); for (let c = 0; c < 5; c++) M[5 * r + c] *= f; for (let s = 0; s < 4; s++) if (s !== r) { const g = M[5 * s + r]; for (let c = 0; c < 5; c++) M[5 * s + c] -= g * M[5 * r + c]; } }
    for (let q = 0; q < near.length; q += 5) { who.push(near[q]); much.push(near[q + 1] * (M[4] + M[9] * near[q + 2] + M[14] * near[q + 3] + M[19] * near[q + 4])); }
    if (!(v % 4000)) await rest();
  }
  from.push(who.length);
  const high = d.at.findIndex((m) => m > CRUST) + 1 || d.at.length, tall = Math.ceil(count / 256), layers = new Float32Array(256 * tall * 4 * 2 * high), area = new Float32Array(count), n = new Float32Array(3 * count), p = new Float32Array(3 * count);
  for (let k = 0; k < high; k++) {
    const P = d.pos[k], T = d.T[k], one = 256 * tall * 4 * 2 * k, two = one + 256 * tall * 4;
    for (let v = 0; v < count; v++) { let x = 0, y = 0, z = 0, t = 0, h = 0; for (let q = from[v]; q < from[v + 1]; q++) { const i = 3 * who[q], w = much[q]; x += w * P[i]; y += w * P[i + 1]; z += w * P[i + 2]; const a = Math.abs(w); t += a * T[who[q]]; h += a; } p[3 * v] = x; p[3 * v + 1] = y; p[3 * v + 2] = z; layers.set([x, y, z, t / h], one + 4 * v); }
    n.fill(0); const size = new Float32Array(count); for (let q = 0; q < index.length; q += 3) { const a = 3 * index[q], b = 3 * index[q + 1], c = 3 * index[q + 2], ux = p[b] - p[a], uy = p[b + 1] - p[a + 1], uz = p[b + 2] - p[a + 2], vx = p[c] - p[a], vy = p[c + 1] - p[a + 1], vz = p[c + 2] - p[a + 2], X = uy * vz - uz * vy, Y = uz * vx - ux * vz, Z = ux * vy - uy * vx, s = Math.hypot(X, Y, Z); for (const e of [a, b, c]) { n[e] += X; n[e + 1] += Y; n[e + 2] += Z; size[e / 3] += s; } }
    for (let i = 0; i < rings; i++) { // at its two ends the net is too fine to tell which way it faces: there a whole ring faces one way
      const th = Math.min(i, rings - 1 - i) * (1.6 / rings), own = Math.min(1, Math.max(0, (th - 0.03) / 0.14)); if (own >= 1) continue; let x = 0, y = 0, z = 0, a = 0; for (let j = 0; j < round; j++) { const v = i * round + j; x += n[3 * v] / round; y += n[3 * v + 1] / round; z += n[3 * v + 2] / round; a += size[v] / round; }
      for (let j = 0; j < round; j++) { const v = i * round + j; n[3 * v] = x + (n[3 * v] - x) * own; n[3 * v + 1] = y + (n[3 * v + 1] - y) * own; n[3 * v + 2] = z + (n[3 * v + 2] - z) * own; size[v] = a + (size[v] - a) * own; } }
    if (k === 0) area.set(size); for (let v = 0; v < count; v++) { const l = Math.hypot(n[3 * v], n[3 * v + 1], n[3 * v + 2]) || 1; layers.set([n[3 * v] / l, n[3 * v + 1] / l, n[3 * v + 2] / l, Math.log(size[v] / area[v])], two + 4 * v); }
    await rest();
  }
  return { dir, index, layers, high, count };
}

export class Wreck {
  readonly group = new THREE.Group();
  /** Minutes after contact when the raised ground meets the hole: a little before the moment the undisturbed ground would. */
  readonly touch: number;
  /** The first and the last moment there is. */
  readonly from: number; readonly to: number;
  private readonly data: WreckData; private readonly big: boolean;
  private readonly u: Record<string, THREE.IUniform>;
  private readonly made: { dispose(): void }[] = []; private readonly passes: [THREE.Scene, THREE.WebGLRenderTarget][];
  private readonly quad: THREE.Mesh; private readonly ground: THREE.Mesh; private readonly air: THREE.Mesh; private readonly drops: THREE.Points;
  private readonly front: THREE.WebGLRenderTarget; private readonly sum: THREE.WebGLRenderTarget; private readonly lit: THREE.WebGLRenderTarget; private readonly mist: THREE.WebGLRenderTarget; private readonly haze: THREE.WebGLRenderTarget; private readonly veil: THREE.WebGLRenderTarget;
  private readonly frame = new THREE.Matrix4(); private readonly hole: [number, number, number] = [0, 0, 0]; private pieces = true; private area: number; private last = 0; private mean = 0; private seen = 0; private readonly gas: THREE.BufferGeometry; private readonly parts: number;

  static async load(big: boolean, url = '/data/wreck-earth.bin'): Promise<Wreck> {
    const rest = (): Promise<void> => new Promise((ok) => setTimeout(ok, 0)); // the page goes on drawing meanwhile
    const [file, planets, star, noise] = await Promise.all([fetch(url).then((r) => { if (!r.ok) throw new Error(`${url}: ${r.status}`); return r.arrayBuffer(); }), import('./planets'), import('./star'), import('./blast-noise')]);
    const d = await unpack(file, rest), mid = [0, 0, 0]; for (let i = 0; i < d.n; i++) for (let e = 0; e < 3; e++) mid[e] += d.pos[0][3 * i + e] / d.n;
    return new Wreck(d, mid, big, await makeSkin(d, mid, big, rest), noise.blastNoise(big), glowStrip(star.blackbody), planets);
  }

  private constructor(d: WreckData, mid: number[], big: boolean, skin: Awaited<ReturnType<typeof makeSkin>>, noise: { fine: THREE.Data3DTexture; ready: boolean; bake(r: THREE.WebGLRenderer): void }, strip: THREE.DataTexture, planets: typeof import('./planets')) {
    this.data = d; this.big = big; this.area = big ? 1e6 : 4.2e5; this.touch = d.touch; this.from = d.at[0]; this.to = d.at[d.at.length - 1];
    const K = d.at.length, tall = Math.ceil(d.n / WIDE), cells = new Int16Array(WIDE * tall * K * 4);
    for (let k = 0; k < K; k++) { const p = d.pos[k], T = d.T[k], r = d.rho[k], s = d.deep[k]; let o = WIDE * tall * 4 * k; for (let i = 0; i < d.n; i++, o += 4) { for (let e = 0; e < 3; e++) cells[o + e] = Math.max(-32767, Math.min(32767, Math.round(p[3 * i + e] / FINE))); cells[o + 3] = T[i] | (r[i] << 7) | (s[i] << 14); } }
    const pos = new THREE.DataArrayTexture(cells, WIDE, tall, K); pos.format = THREE.RGBAIntegerFormat; pos.type = THREE.ShortType; pos.internalFormat = 'RGBA16I'; pos.unpackAlignment = 4; pos.needsUpdate = true;
    const net = new THREE.DataArrayTexture(skin.layers, 256, skin.layers.length / 4 / 256 / (2 * skin.high), 2 * skin.high); net.type = THREE.FloatType; net.needsUpdate = true;
    const u: Record<string, THREE.IUniform> = this.u = {
      uPos: { value: pos }, uSkin: { value: net }, uK: { value: new THREE.Vector4() }, uW: { value: new THREE.Vector4() }, uWay: { value: new THREE.Vector4() }, uHole: { value: new THREE.Vector4() }, uHoles: { value: [0, 1, 2, 3].map(() => new THREE.Vector3()) }, uMix: { value: 0 }, uMass: { value: (5.9722 / d.n) * 1e6 }, uRest0: { value: new THREE.Vector3(...mid) },
      uSee: { value: new THREE.Matrix4() }, projectionMatrix_: { value: new THREE.Matrix4() }, uDeep: { value: new THREE.Vector2(0, 1) }, uTall: { value: 1 }, uPix: { value: new THREE.Vector2() }, uFine: { value: noise.fine }, uGlow: { value: strip },
      uFront: { value: null }, uA: { value: null }, uB: { value: null }, uSheet: { value: null }, uMist: { value: null }, uVeil: { value: null }, uC: { value: null }, uD: { value: null }, uMap: { value: new THREE.Vector4() }, uSun: { value: new THREE.Vector3(1, 0, 0) }, uSunV: { value: new THREE.Vector3() }, uLight: { value: new THREE.Vector3(1, 1, 1) }, uLamp: { value: new THREE.Vector3() }, uLampOn: { value: 0 },
      uDay: { value: planets.tex('earth-day-2k') }, uNight: { value: planets.tex('earth-night-2k') }, uClouds: { value: planets.tex('earth-clouds', false) }, uTime: { value: 0 }, uView: { value: new THREE.Matrix4() }, uBody: { value: new THREE.Matrix3() }, uScale: { value: 1 }, uPieces: { value: 0 }, uUnit: { value: 1 }, uDpr: { value: 1 }, uShow: { value: 1 }, uFew: { value: new THREE.Vector3(1, 1, 1) }, uLift: { value: 0 }, uGround: { value: 1 }, uBorn: { value: 1 }, uBall: { value: new THREE.Vector4() }, uTurn: { value: new THREE.Vector2() },
    };
    if (big) { planets.sharpen(u.uDay, 'earth-day-4k', true); planets.sharpen(u.uClouds, 'earth-clouds-4k', false); } planets.sharpen(u.uNight, 'earth-night-4k', true);
    const half = { type: THREE.HalfFloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, generateMipmaps: false } as const;
    this.front = new THREE.WebGLRenderTarget(2, 2, { ...half, format: THREE.RedFormat, depthBuffer: true }); this.sum = new THREE.WebGLRenderTarget(2, 2, { ...half, count: 2, depthBuffer: false }); this.lit = new THREE.WebGLRenderTarget(2, 2, { ...half, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false });
    this.mist = this.lit.clone(); this.veil = this.front.clone(); this.haze = new THREE.WebGLRenderTarget(2, 2, { ...half, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, count: 2, depthBuffer: false }); u.uC.value = this.haze.textures[0]; u.uD.value = this.haze.textures[1]; u.uVeil.value = this.veil.texture; u.uMist.value = this.mist.texture; u.uFront.value = this.front.texture; u.uA.value = this.sum.textures[0]; u.uB.value = this.sum.textures[1]; u.uSheet.value = this.lit.texture;
    const mat = (vertexShader: string, fragmentShader: string, more: THREE.ShaderMaterialParameters = {}): THREE.ShaderMaterial => { const m = new THREE.ShaderMaterial({ vertexShader, fragmentShader, uniforms: u, transparent: true, ...more }); this.made.push(m); return m; };
    const G3 = { glslVersion: THREE.GLSL3 }, add = { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendEquation: THREE.AddEquation } as const, over = { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor } as const;
    const ids = new THREE.BufferGeometry(); const parts = this.parts = big ? 6 : 3, which = new Float32Array(3 * d.n * parts); let seed = 11; const rnd = (): number => (seed = (Math.imul(seed, 48271) >>> 0) % 2147483647) / 2147483647, beside = (a: number): number => Math.max(0, Math.min(d.n - 1, a + Math.round((rnd() - 0.5) * 14))); // the pieces lie in the file as they lay in the Earth: near in it is near in the rock
    for (let i = 0; i < d.n * parts; i++) which.set([i % d.n, beside(i % d.n), i < d.n ? 0 : 0.15 + 0.7 * rnd()], 3 * i); ids.setAttribute('position', new THREE.BufferAttribute(new Uint8Array(3 * d.n * parts), 3)); ids.setAttribute('aId', new THREE.BufferAttribute(which, 3)); const solid = new THREE.BufferGeometry(); solid.setAttribute('position', ids.getAttribute('position')); solid.setAttribute('aId', ids.getAttribute('aId')); solid.setDrawRange(0, d.n); this.gas = ids;
    const flat = new THREE.BufferGeometry(); flat.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3)); const FLAT = 'void main(){ gl_Position = vec4(position.xy, 0., 1.); }';
    const alone = (o: THREE.Object3D): THREE.Scene => { o.frustumCulled = false; const s = new THREE.Scene(); s.matrixWorldAutoUpdate = false; s.add(o); return s; };
    const passes = this.passes = [
      [alone(new THREE.Points(solid, mat(PIECES_VERT, FRONT, { ...G3, blending: THREE.NoBlending, transparent: false }))), this.front],
      [alone(new THREE.Points(solid, mat(PIECES_VERT, BLEND, { ...G3, ...add, defines: { SECOND: 1 }, depthTest: false, depthWrite: false }))), this.sum],
      [alone(new THREE.Mesh(flat, mat(FLAT, LIT, { ...G3, blending: THREE.NoBlending, depthTest: false, depthWrite: false }))), this.lit],
      [alone(new THREE.Points(solid, mat(PIECES_VERT, VEIL, { ...G3, blending: THREE.NoBlending, transparent: false, defines: { GAS: 1 } }))), this.veil],
      [alone(new THREE.Points(ids, mat(PIECES_VERT, GAS, { ...G3, ...add, defines: { GAS: 1, MIST: 1 }, depthTest: false, depthWrite: false }))), this.haze],
      [alone(new THREE.Mesh(flat, mat(FLAT, CLOUD, { ...G3, blending: THREE.NoBlending, depthTest: false, depthWrite: false }))), this.mist]];
    this.quad = new THREE.Mesh(flat, mat(FLAT, PASTE, { ...over, depthTest: false, depthWrite: false }));
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Uint8Array(3 * skin.count), 3)); g.setAttribute('aAt', new THREE.BufferAttribute(Float32Array.from({ length: skin.count }, (_, i) => i), 1)); g.setAttribute('aDir', new THREE.BufferAttribute(skin.dir, 3)); g.setIndex(new THREE.BufferAttribute(skin.index, 1));
    this.ground = new THREE.Mesh(g, mat(SKIN_VERT, SKIN, { side: THREE.DoubleSide }));
    const airy = mat(SKIN_VERT, AIR, { side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending }); airy.uniforms = { ...u, uLift: { value: 0.06 * RE } }; this.air = new THREE.Mesh(g, airy);
    const per = big ? 9 : 4, n = d.n * per, who = new Float32Array(2 * n), how = new Float32Array(4 * n);
    for (let i = 0; i < n; i++) { const a = i % d.n, b = beside(a); who[2 * i] = a; who[2 * i + 1] = b; for (let e = 0; e < 4; e++) how[4 * i + e] = rnd(); }
    const loose = new THREE.BufferGeometry(); loose.setAttribute('position', new THREE.BufferAttribute(new Uint8Array(3 * n), 3)); loose.setAttribute('aWho', new THREE.BufferAttribute(who, 2)); loose.setAttribute('aHow', new THREE.BufferAttribute(how, 4));
    this.drops = new THREE.Points(loose, mat(DROPS_VERT, DROPS, { ...over, depthTest: false, depthWrite: false }));
    this.made.push(pos, net, strip, this.front, this.sum, this.lit, this.mist, this.haze, this.veil, ids, solid, flat, g, loose);
    [this.quad, this.ground, this.air, this.drops].forEach((o) => { o.frustumCulled = false; this.group.add(o); }); this.order(20);

    const size = new THREE.Vector2(), was = new THREE.Color();
    this.quad.onBeforeRender = (renderer, _scene, camera) => {
      if (!noise.ready) noise.bake(renderer); const to = renderer.getRenderTarget(); if (to) size.set(to.width, to.height); else renderer.getDrawingBufferSize(size);
      const less = Math.min(1, Math.sqrt(this.area / (size.x * size.y))), w = Math.max(2, Math.round(size.x * less)), h = Math.max(2, Math.round(size.y * less)); (u.uMap.value as THREE.Vector4).set(1 / size.x, 1 / size.y, 1, 1); (u.uView.value as THREE.Matrix4).copy(camera.matrixWorldInverse); if (!this.pieces) return;
      if (this.front.width !== w || this.front.height !== h) { for (const t of [this.front, this.sum, this.lit, this.mist]) t.setSize(w, h); this.haze.setSize(Math.ceil(w / 2), Math.ceil(h / 2)); this.veil.setSize(Math.ceil(w / 4), Math.ceil(h / 4)); }
      const cam = camera as THREE.PerspectiveCamera, s = u.uScale.value as number, see = u.uSee.value as THREE.Matrix4; see.multiplyMatrices(cam.matrixWorldInverse, this.group.matrixWorld); for (let i = 0; i < 16; i++) if (i % 4 < 3) see.elements[i] /= s; // the camera in units of 1000 km
      (u.projectionMatrix_.value as THREE.Matrix4).copy(cam.projectionMatrix); u.uTall.value = (cam.projectionMatrix.elements[5] * h) / 2; (u.uPix.value as THREE.Vector2).setScalar(1 / (u.uTall.value as number)); (u.uSunV.value as THREE.Vector3).copy(u.uSun.value as THREE.Vector3).transformDirection(cam.matrixWorldInverse);
      const deep = -see.elements[14]; (u.uDeep.value as THREE.Vector2).set(Math.max(0.05, deep - 90), deep + 110);
      const alpha = renderer.getClearAlpha(), auto = renderer.autoClear, xr = renderer.xr.enabled, tone = renderer.toneMapping; renderer.getClearColor(was); renderer.xr.enabled = false; renderer.autoClear = false; renderer.toneMapping = THREE.NoToneMapping;
      const tall = u.uTall.value as number; for (const [scene, target] of passes) { const wall = target === this.front || target === this.veil; u.uTall.value = target === this.haze ? tall / 2 : target === this.veil ? tall / 4 : tall; renderer.setRenderTarget(target); renderer.setClearColor(wall ? 0xffffff : 0x000000, wall ? 1 : 0); renderer.clear(true, wall, false); renderer.render(scene, camera); }
      u.uTall.value = tall; renderer.setRenderTarget(to); renderer.setClearColor(was, alpha); renderer.autoClear = auto; renderer.xr.enabled = xr; renderer.toneMapping = tone; const v = (cam as THREE.PerspectiveCamera & { viewport?: THREE.Vector4 }).viewport; if (v) renderer.state.viewport(v);
    };
  }

  /** `minutes` after contact, negative before it (see `from`, `to`). */
  update(minutes: number, q: WreckPlace, f: { time: number; dpr: number; height: number }): void {
    const u = this.u, d = this.data, m = Math.min(this.to, Math.max(this.from, minutes)), { k, w } = mixOf(d.at, m), s = q.k * MM, h = holeAt(d, m, this.hole);
    (u.uK.value as THREE.Vector4).set(k[0], k[1], k[2], k[3]); (u.uW.value as THREE.Vector4).set(w[0], w[1], w[2], w[3]); { let h = 0.02, e = mixOf(d.at, m + h); if (e.k[1] !== k[1] || m + h > this.to) e = mixOf(d.at, m + (h = -0.02)); const g = e.w.map((x, i) => (x - w[i]) / h); (u.uWay.value as THREE.Vector4).set(g[0], g[1], g[2], g[3]); } // 1000 km a minute
    u.uMix.value = Math.min(1, Math.max(0, (m - d.at[k[1]]) / (d.at[k[2]] - d.at[k[1]]))); (u.uHole.value as THREE.Vector4).set(h[0], h[1], h[2], 0); const p: [number, number, number] = [0, 0, 0]; k.forEach((e, i) => (u.uHoles.value as THREE.Vector3[])[i].set(...holeAt(d, d.at[e], p)));
    this.turn(q); u.uShow.value = q.show ?? 1;
    this.group.matrixAutoUpdate = false; this.group.matrix.copy(this.frame).scale(new THREE.Vector3(s, s, s)).setPosition(q.at); this.group.matrixWorldNeedsUpdate = true; u.uScale.value = u.uUnit.value = s;
    (u.uSun.value as THREE.Vector3).copy(q.sun).normalize(); (u.uLight.value as THREE.Vector3).set(...q.light); u.uTime.value = f.time; u.uDpr.value = f.dpr; u.uTall.value = 1;
    // from a place in the old Earth to one on the page's globe: turned on by the Earth's own spin until the globe is taken over, then out of the globe's turn
    const turn = new THREE.Matrix4().makeRotationFromQuaternion(q.globe.clone().invert()).multiply(this.frame).multiply(new THREE.Matrix4().makeRotationZ(SPIN * ((q.since ?? this.from) - this.from))); (u.uBody.value as THREE.Matrix3).setFromMatrix4(turn);
    // the tide has raised the ground by 7% of a radius on the near side by then (4% on the far side): it grows out of the round globe over eight minutes, not in one jump
    { const since = q.since ?? this.from, x = Math.min(1, Math.max(0, (m - since) / Math.max(0.5, Math.min(8, this.touch - 1.2 - since)))), a = SPIN * (m - this.from); (u.uBall.value as THREE.Vector4).set(-h[0] * HOLE, -h[1] * HOLE, -h[2] * HOLE, x * x * (3 - 2 * x)); (u.uTurn.value as THREE.Vector2).set(Math.cos(a), Math.sin(a)); }
    (u.uLamp.value as THREE.Vector3).set(h[0] - 2.5, h[1], h[2]).applyMatrix4(this.group.matrix); u.uLampOn.value = 9 * Math.min(1, Math.max(0, (m - this.touch + 0.3) / 1.5));
    // too slow for this machine: a coarser sheet, in steps, down to about half
    { const now = performance.now(), dt = now - this.last; this.last = now; if (dt < 150) { this.mean += (dt - this.mean) * 0.05; if (++this.seen > 60 && this.mean > (this.big ? 18 : 36) && this.area > (this.big ? 6e5 : 2.5e5)) { this.area *= 0.8; this.seen = 0; this.mean = 15; } } }
    const far = q.at.length() / s, few = Math.max(2, Math.min(this.parts, this.parts * 1.25 - far * 0.045)); this.gas.setDrawRange(0, d.n * Math.ceil(few)); (u.uFew.value as THREE.Vector3).set(((this.parts - 1) / (few - 1)) ** 0.4 * (this.big ? 1 : 1.25), few, d.n); // from far away fewer and larger shreds do; the last ones fade
    this.pieces = m > this.touch - 1.2; u.uPieces.value = this.pieces ? 1 : 0; { const x = Math.min(1, Math.max(0, (m - this.touch + 1.2) / 1.1)); u.uBorn.value = x * (2 - x); } // the first of them grow out of the tip of the ground
    u.uGround.value = m < CRUST - 1 ? 1 : 0; this.quad.visible = true; (this.quad.material as THREE.Material).visible = true; this.drops.visible = this.pieces; this.ground.visible = this.air.visible = m < CRUST - 1;
  }
  private turn(q: WreckPlace): THREE.Matrix4 { const x = q.along.clone().normalize(), z = q.up.clone().addScaledVector(x, -q.up.dot(x)).normalize(); return this.frame.makeBasis(x, z.clone().cross(x), z); }
  /** How far the hole is from the common centre of mass along its way, AU: negative before it gets there. */
  holeOut(minutes: number): number { return holeAt(this.data, Math.min(this.to, Math.max(this.from, minutes)))[0] * MM; }
  /** Where the hole is in the scene at that moment, for the camera and its mark. The middle of the Earth's matter is 1.127 times as far from `q.at`, on the other side. */
  holeIn(minutes: number, q: WreckPlace, out = new THREE.Vector3()): THREE.Vector3 { return out.set(...holeAt(this.data, minutes)).applyMatrix4(this.turn(q)).multiplyScalar(q.k * MM).add(q.at); }
  /** Everything the graphics card has to get ready, before it is needed: otherwise the picture stands still for half a second just when the ground meets the hole. */
  async warm(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera): Promise<void> {
    renderer.initTexture(this.u.uPos.value as THREE.Texture); renderer.initTexture(this.u.uSkin.value as THREE.Texture); const was = renderer.getRenderTarget(), seen = [this.group.visible, this.drops.visible, this.ground.visible, this.air.visible]; this.group.visible = this.drops.visible = this.ground.visible = this.air.visible = true;
    renderer.setRenderTarget(this.lit); const all = [renderer.compileAsync(this.group, camera, scene), ...this.passes.map(([s, to]) => { renderer.setRenderTarget(to); return renderer.compileAsync(s, camera); })]; renderer.setRenderTarget(was); [this.group.visible, this.drops.visible, this.ground.visible, this.air.visible] = seen; await Promise.all(all);
    const gl = renderer.getContext(); for (const m of this.made) if (m instanceof THREE.Material) { const q = (renderer.properties.get(m) as { currentProgram?: { program: WebGLProgram } }).currentProgram; if (q && !gl.getProgramParameter(q.program, gl.LINK_STATUS)) throw new Error('a picture program does not work here'); } // then the simple dots are drawn
  }
  /** Place in the order of drawing, as for the page's planets. */
  order(n: number): void { [this.quad, this.ground, this.air, this.drops].forEach((o, i) => { o.renderOrder = n + 0.1 * i; }); }
  dispose(): void { for (const m of this.made) m.dispose(); }
}
