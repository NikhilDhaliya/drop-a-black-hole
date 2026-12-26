// A star is wrapped in a swarm of thin sheets. Numbers: physics/shell.ts. Show units: the distance of the sheets from the star; the star stands at 0.
// Real: the share of the sky round the star that the sheets cover at every moment, that they block each other and the stars behind, sizes and distances of star, worlds and paths, the mirror path of the glints, who circles how fast against whom.
// Made up: one drawn sheet stands for a huge number of real ones; how slowly they circle; the look of a sheet, and that some are blue and some golden; that sheets right in front of the camera step aside; the colour and the glow of heat that no eye could see; the beams (they would show only where there is dust).
import * as THREE from 'three';
import type { Params } from '../physics/experiments';
import { starColor } from '../physics/star';
import { AU, DONE, HEAT, IN, RINGS, SOURCES, basisAt, clockAt, eventsOf, factsAt, homeOf, makePlan, momentAt, nowAt, placeOf } from '../physics/shell';
import type { Moment, Plan } from '../physics/shell';
import { SUN_R } from '../types';
import type { Body, Frame, StarState } from '../types';
import { PlanetView } from '../scene/planets';
import type { Weather } from '../scene/planets';
import { StarView, blackbody, glowOf } from '../scene/star';
import { Tag } from '../scene/tag';
import { fit, upright } from '../screen';
import type { Show, ShowRun, ShowStage, ShowView } from './show';

const { min, max, PI, exp, log, sin, cos, sqrt, floor, cbrt, atan2, acos } = Math;
const clamp = (x: number, a = 0, b = 1): number => min(b, max(a, x));
const smooth = (a: number, b: number, x: number): number => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const mix = (a: number, b: number, t: number): number => a + (b - a) * t;
const rng = (seed: number) => (): number => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
/** The digits of i in base b, mirrored: numbers from 0 to 1 that stay evenly spread however many one takes. */
const mirror = (i: number, b: number): number => { let f = 1, r = 0; while (i > 0) { f /= b; r += f * (i % b); i = floor(i / b); } return r; };
/** What is drawn after what. Not for groups: three.js would then draw the whole group after everything else. */
const order = (g: THREE.Object3D, n: number): void => g.traverse((o) => { if (!(o as THREE.Group).isGroup) o.renderOrder = n; });
const ADD = { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor } as const;
type Mat = THREE.ShaderMaterial; type U = Record<string, THREE.IUniform>;
const RING_COUNT = 100, SECONDS = 88, SLOW = 0.07; // turns of the sheets in the whole show: 1 / SLOW seconds for one radian

/** A sheet in the picture: struts and four panels when it is large, one flat glint when it is small. */
const SHEET_F = /* glsl */ `varying vec3 vC; varying vec3 vG; varying vec2 vQ; varying float vA, vS;
void main(){ vec2 q = abs(vQ) * 2.; float big = smoothstep(9., 26., vS); vec3 c = vC + vG;
  if (big > 0.) { float w = 1.6 / vS, strut = 1. - smoothstep(w, w * 2., min(min(q.x, q.y), min(1. - q.x, 1. - q.y))); vec2 cell = abs(fract(vQ * vec2(12., 8.)) - .5) * 2.; float fine = smoothstep(40., 90., vS), line = fine * .4 * smoothstep(1. - 40. / vS, 1. - 8. / vS, max(cell.x, cell.y)); float panel = (.86 + .28 * step(0., vQ.x * vQ.y)) * (1. - line), sheen = .8 + .5 * smoothstep(-.6, .6, vQ.x + vQ.y * .6); c = mix(c, vC * panel * (1. - .55 * strut) + vG * sheen * (1. - .7 * strut), big); }
  gl_FragColor = vec4(c, vA); }`;
const SWARM_V = /* glsl */ `attribute vec3 aN; attribute vec4 aO; attribute vec3 aS; uniform vec3 uC, uStar, uHot, uFire; uniform float uK, uTurn, uCut, uSide, uPx, uDpr, uLayers, uHeat, uClock, uShow, uBack, uLight, uReal, uGlint, uIn;
varying vec3 vC; varying vec3 vG; varying vec2 vQ; varying float vA, vS;
void main(){ vQ = position.xy; vC = vG = vec3(0.); vA = 0.; vS = 1.; gl_Position = vec4(2., 2., 2., 1.); float up = smoothstep(0., min(.004, uCut * .1), uCut - aO.w); if (up <= 0. || uShow <= 0.) return;
  vec3 u = normalize(abs(aN.y) < .9 ? cross(vec3(0., 1., 0.), aN) : cross(vec3(1., 0., 0.), aN)), v = cross(aN, u); float ph = aO.x + uTurn * pow(aO.z, -1.5), ca = cos(ph), sa = sin(ph); vec3 along = v * ca - u * sa, d = normalize((u * ca + v * sa) * cos(aO.y) + aN * sin(aO.y));
  vec3 p = uC + d * aO.z * uK; vec4 m = viewMatrix * vec4(p, 1.), at = projectionMatrix * m; if (m.z > .03 * uK || (m.z < -.2 * uK && max(abs(at.x), abs(at.y)) > at.w * 1.3)) return; // out of the picture
  float w1 = .13 * sin(aS.x * 6.283 + uClock * (.25 + .5 * aS.y)) + .05 * (aS.z - .5), w2 = .13 * sin(aS.y * 6.283 + uClock * (.2 + .5 * aS.z)) + .05 * (aS.x - .5); vec3 n = normalize(-d + along * w1 + aN * w2), e1 = normalize(along - n * dot(along, n)), e2 = cross(n, e1);
  up *= smoothstep(.025, .11, length(p) / uK); float px = uSide * uK / max(-m.z, 1e-5) / uPx, least = 1.25 * uDpr, grow = max(1., least / px); vS = px * grow / uDpr;
  gl_Position = projectionMatrix * viewMatrix * vec4(p + (e1 * vQ.x * 1.16 + e2 * vQ.y * .86) * uSide * (uLayers > 0. ? sqrt(.45 + 1.1 * fract(aS.x * 7.3)) : 1.) * uK * grow * up, 1.); vA = uShow * min(1., 1.3 / grow);
  vec3 V = normalize(-p), H = normalize(V - d); float face = dot(n, V), gl = max(dot(n, H), 0.), inner = clamp((aO.z - .93) / .14, 0., 1.), shaded = step(exp(-uLayers * inner), aS.z);
  float own = .75 + .5 * aS.y, on = smoothstep(-.02, .06, face) * mix(1., .16, shaded) * uLight; vec3 film = uStar * mix(vec3(1., .80, .56), vec3(.93, .95, 1.), step(.55, aS.x) * .8); vC = film * (.05 + .34 * face) * own * on; vG = film * (.7 * pow(gl, 60.) + 14. * pow(gl, 1100.)) * on * uGlint;
  vec3 panel = mix(vec3(.034, .046, .082), vec3(.105, .078, .042), step(.62, aS.x) * .85) * (.3 + .7 * face) * (.45 + 1.1 * aS.y) * on; vC = mix(vC, panel * uStar * .8, uIn); vG = mix(vG, film * (.13 * pow(gl, 120.) + 2.2 * pow(gl, 1600.)) * on, uIn);
  vC += vec3(.0125, .0145, .019) * uBack * (.4 + 1.2 * aS.x) * (1. - on) * (.2 + .8 * abs(face));
  float deep = clamp(.12 + .74 * (1. - inner) + .42 * (aS.y - .5), 0., 1.), warm = deep * (.35 + .65 * abs(face)); vec3 ember = (.16 + .84 * abs(face)) * mix(vec3(.20, .13, .16), mix(vec3(.85), mix(vec3(1.5, 2.5, 2.7), vec3(1.5, 1.9, 2.4), uReal), smoothstep(.34, .95, warm)), smoothstep(.0, .46, warm)), glow = uHot * ember; vC += uFire * ember; vC = mix(vC, glow, uHeat); vG *= 1. - uHeat;
  float quiet = 1. - .66 * uIn * smoothstep(.2, .7, at.y / max(at.w, 1e-5)); vC *= quiet; vG *= quiet * quiet; } // the words stand at the top
`;
/** Sheets that leave their world: launched from its equator, once round it, and away along its path. Units: the world's radius. */
const STREAM_V = /* glsl */ `attribute vec4 aS; attribute float aI; uniform vec3 uC, uX, uZ, uStar; uniform float uK, uCount, uSide, uPx, uDpr, uClock, uShow; varying vec3 vC; varying vec3 vG; varying vec2 vQ; varying float vA, vS;
void main(){ vQ = position.xy; vC = vG = vec3(0.); vA = 0.; vS = 1.; gl_Position = vec4(2., 2., 2., 1.); float up = clamp(uCount - aI, 0., 1.); if (up <= 0. || uShow <= 0.) return;
  float s = fract(aS.x + uClock * .016), th = 2.05 + 4.23 * (1. - exp(-s * 5.)), rho = 1.03 + 1.9 * s + 22. * s * s * s, wide = .02 + .95 * s * s + .16 * s; vec3 q = uX * (cos(th) * rho + (aS.w - .5) * wide) + uZ * (sin(th) * rho + (aS.z - .5) * wide); q.y += (aS.y - .5) * wide + .16 * sin(s * 9.) * s;
  float a = aS.y * 6.283 + uClock * (.5 + aS.z), b = aS.w * 6.283 + uClock * (.35 + .6 * aS.x); vec3 L = uZ, n = normalize(mix(vec3(sin(a) * cos(b), sin(b), cos(a) * cos(b)), L, smoothstep(.3, .75, s) * .9)), e1 = normalize(cross(n, abs(n.y) < .9 ? vec3(0., 1., 0.) : vec3(1., 0., 0.))), e2 = cross(n, e1);
  vec3 p = uC + q * uK; vec4 m = viewMatrix * vec4(p, 1.); float side = uSide * smoothstep(0., .03, s) * up, px = side * uK / max(-m.z, 1e-5) / uPx, grow = max(1., 1.3 * uDpr / max(px, 1e-4)); vS = px * grow / uDpr; gl_Position = projectionMatrix * viewMatrix * vec4(p + (e1 * position.x + e2 * position.y) * side * uK * grow, 1.);
  float z = dot(q, L), sun = z > 0. ? 1. : smoothstep(.97, 1.03, length(q - L * z)); vec3 V = normalize(-p), H = normalize(V + L); float nl = dot(n, L), nv = dot(n, V), same = step(0., nl * nv), gl = abs(dot(n, H)); vA = uShow * (1. - smoothstep(.9, 1., s)) * min(1., 1.4 / grow);
  vec3 film = uStar * mix(vec3(1., .80, .56), vec3(.93, .95, 1.), step(.55, aS.x) * .8); vC = (film * (.07 + .7 * abs(nl)) * same + vec3(.045, .05, .06)) * mix(.12, 1., sun); vG = film * (.7 * pow(gl, 40.) + 7. * pow(gl, 900.)) * same * sun; }`;
/** The same sheets farther along: strung out ahead of their world on its path, seen at every scale while the view opens. Units: the world's distance from the star. */
const TRAIL_V = /* glsl */ `attribute vec4 aS; uniform vec3 uC, uX, uOut, uStar; uniform float uK, uRb, uLong, uPx, uDpr, uClock, uShow; varying vec3 vC; varying vec3 vG; varying vec2 vQ; varying float vA, vS;
void main(){ vQ = position.xy; vC = vG = vec3(0.); vA = 0.; vS = 1.; gl_Position = vec4(2., 2., 2., 1.); if (uShow <= 0.) return; float lo = log(uRb * 14.), hi = log(max(uLong, uRb * 60.)), f = fract(aS.x + uClock * .004), dl = exp(mix(lo, hi, f)); float hs = sin(dl * .5), wide = min(.012, 1.2 * uRb + .05 * dl);
  vec3 q = uX * sin(dl) - uOut * 2. * hs * hs + uOut * (aS.y + aS.w - 1.) * wide; q.y += (aS.z + fract(aS.w * 7.) - 1.) * wide; vec3 L = -normalize(uOut + q), n = normalize(L + .22 * vec3(sin(aS.y * 6.28 + uClock * .7), sin(aS.z * 6.28 + uClock * .5), sin(aS.w * 6.28 + uClock * .6))), e1 = normalize(cross(n, vec3(0., 1., 0.))), e2 = cross(n, e1);
  vec3 p = uC + q * uK; vec4 m = viewMatrix * vec4(p, 1.); if (m.z > -.02) return; float side = min(.011, .05 * uRb + .006 * dl), px = side * uK / -m.z / uPx, grow = max(1., 1.3 * uDpr / max(px, 1e-4)); vS = px * grow / uDpr; gl_Position = projectionMatrix * viewMatrix * vec4(p + (e1 * position.x + e2 * position.y) * side * uK * grow, 1.);
  vec3 V = normalize(-p), H = normalize(V + L); float nl = dot(n, L), nv = dot(n, V), same = step(0., nl * nv), gl = abs(dot(n, H)); vA = uShow * smoothstep(0., .04, f) * smoothstep(1., .9, f) * min(1., 1.6 / grow); vec3 film = uStar * mix(vec3(1., .80, .56), vec3(.93, .95, 1.), step(.55, aS.z) * .8); vC = film * (.24 + .95 * abs(nl)) * same + vec3(.10, .105, .12); vG = film * (.9 * pow(gl, 30.) + 7. * pow(gl, 900.)) * same; }`;
/** A square that faces the eye and stands just in front of the star, so that the star's own ball does not hide the glow. */
const QUAD_V = /* glsl */ `uniform vec3 uC; uniform float uR, uBall; varying vec2 vQ; void main(){ vQ = position.xy; vec4 m = viewMatrix * vec4(uC, 1.); float D = length(m.xyz), q = max(.05, 1. - uBall / D); m.xyz *= q; m.xy += position.xy * uR * q; gl_Position = projectionMatrix * m; }`;
/** What an eye or a lens adds round a point this bright: a soft glow, and rays that wander as sheets pass in front. */
const GLARE_F = /* glsl */ `varying vec2 vQ; uniform vec3 uStar; uniform float uPower, uSpot, uClock, uRays; float h(float x){ return fract(sin(x * 91.7) * 43758.5); } float n1(float x, float per){ float i = floor(x), f = fract(x); f = f * f * (3. - 2. * f); return mix(h(mod(i, per)), h(mod(i + 1., per)), f); }
void main(){ float r = length(vQ); if (r > 1.) discard; float a = atan(vQ.y, vQ.x) / 6.2832 + .5, x = r / uSpot; float ray = pow(n1(a * 46. + uClock * .11, 46.) * n1(a * 113. - uClock * .17, 113.), 2.2) * 3.4; float g = 2.6 / (1. + x * x * 1.4) + .12 / (1. + x * x * .03) + .03 / (1. + x * .16); float I = g * mix(1., .25 + 1.6 * ray, smoothstep(1.5, 6., x) * uRays); gl_FragColor = vec4(uStar * I * uPower * smoothstep(1., .35, r), 0.); }`;
/** Heat that leaves the whole swarm. Drawn only outside its edge. */
const HALO_F = /* glsl */ `varying vec2 vQ; uniform vec3 uHot; uniform float uPower; void main(){ float r = length(vQ) * 3.; if (r > 3.) discard; gl_FragColor = vec4(uHot * uPower * smoothstep(.97, 1.09, r) * (.26 * exp((1. - r) * 5.) + .12 * exp((1. - r) * 1.4)) * smoothstep(3., 1.7, r), 0.); }`;
/** Light that comes out through the gaps, worked out at the corners of a round net: for each, along the line of sight outside the shell. Whether a place is lit is read in the direction of the star,
 *  so the beams stand still in space while one walks round them. Even steps in the angle round the star, not in length: then the weakening with the square of the distance falls out by itself. */
const BEAM_V = /* glsl */ `uniform vec3 uC; uniform float uK, uGap, uPower; uniform samplerCube uHoles; varying float vI;
void main(){ vec4 m = viewMatrix * vec4(uC, 1.); float D = length(uC) / uK, limb = D > 1.02 ? D / sqrt(D * D - 1.) : 1.; m.xy += position.xy * limb * uK; gl_Position = projectionMatrix * m; vec3 d = normalize((vec4(m.xyz, 0.) * viewMatrix).xyz), o = -uC / uK; float along = -dot(o, d), miss = max(length(o + d * along), 1e-3), out_ = position.z, half_ = sqrt(max(0., 16. - miss * miss)), a = max(0., along - half_), z = along + half_ * smoothstep(1., 1.09, miss); /* behind the edge of the swarm the beams fade in, because the swarm is loose there */
  if (out_ < .5) z = along - sqrt(max(0., 1. - miss * miss)); float fa = atan(a - along, miss), st = (atan(z - along, miss) - fa) / 16., I = 0.; vec3 e = normalize(o + d * along); fa += st * .5;
  for (int i = 0; i < 16; i++) { float r = miss / max(cos(fa), 1e-3), g = textureLod(uHoles, e * cos(fa) + d * sin(fa), 0.).r; I += smoothstep(uGap, uGap + .16, g) * smoothstep(3.6, 1.1, r); fa += st; } vI = I * st / miss * uPower * smoothstep(3.5, 2.4, length(position.xy)); }`;
const BEAM_F = /* glsl */ `varying float vI; uniform vec3 uStar; void main(){ gl_FragColor = vec4(uStar * max(vI, 0.), 0.); }`;
/** x, y: place in the picture, 1 at the edge of the shell; z: 0 in front of the shell, 1 beside it. */
function net(round: number, inner: number, outer: number): THREE.BufferGeometry {
  const at: number[] = [], id: number[] = [], rings: [number, number][] = [...Array.from({ length: inner }, (_, i): [number, number] => [max(0.02, i / (inner - 1)), 0]), ...Array.from({ length: outer }, (_, i): [number, number] => [i < 5 ? 1 + 0.024 * i : 1.096 * (3.5 / 1.096) ** (((i - 4) / (outer - 5)) ** 1.2), 1])];
  rings.forEach(([q, z], j) => { for (let i = 0; i <= round; i++) { const a = (i / round) * 2 * PI; at.push(cos(a) * q, sin(a) * q, z); if (i < round && j + 1 < rings.length && rings[j + 1][1] === z) { const p = j * (round + 1) + i, n = p + round + 1; id.push(p, p + 1, n, p + 1, n + 1, n); } } });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(at, 3)); g.setIndex(id); return g;
}

const bare = (id: string, look: string): Body => ({ id, name: id, kind: 'planet', look, color: '#b9b2a8', m: 1e-7, r: 1, pos: [0, 0, 0], vel: [0, 0, 0] });
const LOOK: Record<string, string> = { mercury: 'mercury', asteroids: 'callisto', earth: 'earth' };
/** A cube of soft random numbers, 0 to 1 and evenly spread, so that the share above x is 1 - x. */
function holes(size: number): THREE.CubeTexture {
  const n = 17, r = rng(91), g = Float32Array.from({ length: (n + 1) ** 3 }, () => r()), at = (x: number, y: number, z: number): number => { const i = floor(x), j = floor(y), k = floor(z), a = x - i, b = y - j, c = z - k, G = (p: number, q: number, s: number): number => g[((s * (n + 1)) + q) * (n + 1) + p]; const l = (p: number, q: number, t: number): number => p + (q - p) * t * t * (3 - 2 * t); return l(l(l(G(i, j, k), G(i + 1, j, k), a), l(G(i, j + 1, k), G(i + 1, j + 1, k), a), b), l(l(G(i, j, k + 1), G(i + 1, j, k + 1), a), l(G(i, j + 1, k + 1), G(i + 1, j + 1, k + 1), a), b), c); };
  const sides: ((u: number, v: number) => [number, number, number])[] = [(u, v) => [1, -v, -u], (u, v) => [-1, -v, u], (u, v) => [u, 1, v], (u, v) => [u, -1, -v], (u, v) => [u, -v, 1], (u, v) => [-u, -v, -1]], raw = new Float32Array(6 * size * size); let q = 0;
  for (const s of sides) for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) { const p = s((2 * (x + 0.5)) / size - 1, (2 * (y + 0.5)) / size - 1), l = Math.hypot(...p), [a, b, c] = p.map((e) => ((e / l) * 0.49 + 0.5) * (n - 0.01)); raw[q++] = at(a, b, c); }
  const order = Float32Array.from(raw).sort(), rank = (v: number): number => { let lo = 0, hi = order.length; while (lo < hi) { const m = (lo + hi) >> 1; if (order[m] < v) lo = m + 1; else hi = m; } return lo / order.length; };
  const t = new THREE.CubeTexture(sides.map((_, f) => { const b = new Uint8Array(size * size * 4); for (let i = 0; i < size * size; i++) { b[4 * i] = Math.round(255 * rank(raw[f * size * size + i])); b[4 * i + 3] = 255; } const d = new THREE.DataTexture(b, size, size); d.needsUpdate = true; return d; }) as unknown as HTMLImageElement[]); t.minFilter = t.magFilter = THREE.LinearFilter; t.generateMipmaps = false; t.needsUpdate = true; return t;
}

const plate = (): THREE.InstancedBufferGeometry => { const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); return g; };
/** The same sheets in two orders: `out` as they are built, so that those still to come cost nothing; `inn` from the innermost outwards. Seen from inside, that is from near to far, and what is hidden costs little. */
interface Lay { out: THREE.InstancedBufferGeometry; inn: THREE.InstancedBufferGeometry; ranks: Float32Array }
class ShellRun implements ShowRun {
  readonly group = new THREE.Group(); readonly seconds = SECONDS; stages: ShowStage[] = []; bloom = 0.42; title?: string; private home = '';
  private plan!: Plan; private said: ReturnType<typeof eventsOf> = []; private at = -1; private m!: Moment; private state!: StarState; private tint: [number, number, number] = [1, 1, 1];
  private readonly still = new THREE.Group(); private readonly front = new THREE.Group(); private readonly star: StarView; private readonly weather: Weather = { sun: new THREE.Vector3(1, 0, 0), light: [1.15, 1.12, 1.06], frost: 0, scorch: 0, heat: 0, dark: 0 };
  private readonly swarm: THREE.Mesh<THREE.InstancedBufferGeometry, Mat>; private readonly stream: THREE.Mesh<THREE.InstancedBufferGeometry, Mat>; private readonly trail: THREE.Mesh<THREE.InstancedBufferGeometry, Mat>; private readonly glare: THREE.Mesh<THREE.BufferGeometry, Mat>; private readonly halo: THREE.Mesh<THREE.BufferGeometry, Mat>; private readonly beams: THREE.Mesh<THREE.BufferGeometry, Mat>;
  private readonly path: THREE.Line<THREE.BufferGeometry, THREE.LineBasicMaterial>; private readonly dot: THREE.Sprite; private readonly speck: THREE.Sprite; private readonly tags = [new Tag('#ffffff'), new Tag('#ffffff'), new Tag('#9fc2ee')]; private readonly many: number;
  private world: PlanetView | null = null; private body!: Body; private lays?: [Lay, Lay]; private n = 0; private ranks: Float32Array = new Float32Array(0); private readonly cube: THREE.CubeTexture;

  constructor(p: Params, private readonly big: boolean) {
    this.many = big ? 36_000 : 18_000; this.group.add(this.still); this.star = new StarView(big); this.still.add(this.star.group); order(this.star.group, 4);
    const un = (o: Record<string, number>): U => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, { value: v }])), v3 = (): THREE.IUniform => ({ value: new THREE.Vector3() });
    this.swarm = new THREE.Mesh(new THREE.InstancedBufferGeometry(), new THREE.ShaderMaterial({ vertexShader: SWARM_V, fragmentShader: SHEET_F, transparent: true, depthWrite: true, side: THREE.DoubleSide, uniforms: { uC: v3(), uStar: v3(), uHot: v3(), uFire: v3(), ...un({ uK: 1, uTurn: 0, uCut: 0, uSide: 0.01, uPx: 1, uDpr: 1, uLayers: 0, uHeat: 0, uClock: 0, uShow: 1, uBack: 1, uLight: 1, uReal: 0, uGlint: 1, uIn: 0 }) } })); this.swarm.renderOrder = 2;
    this.stream = new THREE.Mesh(plate(), new THREE.ShaderMaterial({ vertexShader: STREAM_V, fragmentShader: SHEET_F, transparent: true, depthWrite: true, side: THREE.DoubleSide, uniforms: { uC: v3(), uX: v3(), uZ: v3(), uStar: v3(), ...un({ uK: 1, uCount: 0, uSide: 0.1, uPx: 1, uDpr: 1, uClock: 0, uShow: 1 }) } })); this.stream.renderOrder = 2;
    { const n = 2600, r = rng(17), s = new Float32Array(n * 4), id = new Float32Array(n), g = this.stream.geometry; for (let i = 0; i < n; i++) { s.set([i === 0 ? 0.055 : i < 12 ? (0.02 + 0.0093 * i * 7) % 0.13 : r(), i === 0 ? 0.62 : r(), r(), r()], i * 4); id[i] = i; } g.setAttribute('aS', new THREE.InstancedBufferAttribute(s, 4)); g.setAttribute('aI', new THREE.InstancedBufferAttribute(id, 1)); g.instanceCount = n; }
    this.trail = new THREE.Mesh(plate(), new THREE.ShaderMaterial({ vertexShader: TRAIL_V, fragmentShader: SHEET_F, transparent: true, depthWrite: true, side: THREE.DoubleSide, uniforms: { uC: v3(), uX: v3(), uOut: v3(), uStar: v3(), ...un({ uK: 1, uRb: 1, uLong: 1, uPx: 1, uDpr: 1, uClock: 0, uShow: 1 }) } })); this.trail.renderOrder = 2;
    { const n = big ? 5000 : 2200, r = rng(23), s = new Float32Array(n * 4), g = this.trail.geometry; for (let i = 0; i < n * 4; i++) s[i] = r(); g.setAttribute('aS', new THREE.InstancedBufferAttribute(s, 4)); g.instanceCount = n; }
    const flat = (): THREE.BufferGeometry => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); return g; };
    this.glare = new THREE.Mesh(flat(), new THREE.ShaderMaterial({ vertexShader: QUAD_V, fragmentShader: GLARE_F, ...ADD, uniforms: { uC: v3(), uStar: v3(), ...un({ uR: 1, uBall: 0, uPower: 1, uSpot: 0.02, uClock: 0, uRays: 1 }) } })); this.glare.renderOrder = 5; this.halo = new THREE.Mesh(flat(), new THREE.ShaderMaterial({ vertexShader: QUAD_V, fragmentShader: HALO_F, ...ADD, depthTest: false, uniforms: { uC: v3(), uHot: v3(), ...un({ uR: 1, uBall: 0, uPower: 0 }) } })); this.halo.renderOrder = 6; this.cube = holes(big ? 96 : 64);
    this.beams = new THREE.Mesh(big ? net(210, 7, 16) : net(200, 7, 14), new THREE.ShaderMaterial({ vertexShader: BEAM_V, fragmentShader: BEAM_F, ...ADD, side: THREE.DoubleSide, depthTest: false, uniforms: { uC: v3(), uStar: v3(), uHoles: { value: this.cube }, ...un({ uK: 1, uGap: 0.5, uPower: 0 }) } })); this.beams.renderOrder = 6;
    this.path = new THREE.Line(new THREE.BufferGeometry().setFromPoints(Array.from({ length: 361 }, (_, i) => new THREE.Vector3(cos((i / 180) * PI), 0, sin((i / 180) * PI)))), new THREE.LineBasicMaterial({ color: '#7fa6d8', transparent: true, depthWrite: false })); this.path.renderOrder = 3;
    { const c = document.createElement('canvas'); c.width = c.height = 32; const g = c.getContext('2d')!, r = g.createRadialGradient(16, 16, 0, 16, 16, 15); r.addColorStop(0, '#fff'); r.addColorStop(0.55, '#fff'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 32, 32); this.dot = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false, toneMapped: false })); this.dot.renderOrder = 8; this.speck = new THREE.Sprite(this.dot.material.clone()); this.speck.renderOrder = 8; }
    this.still.add(this.swarm, this.stream, this.trail, this.glare, this.halo, this.beams, this.path, this.dot, this.speck, this.front); this.front.renderOrder = 9; for (const t of this.tags) this.front.add(t.sprite); this.still.traverse((o) => { o.frustumCulled = false; }); this.set(p);
  }

  set(p: Params): void {
    const was = this.plan?.from.id; this.plan = makePlan({ star: String(p.star), far: Number(p.far), weight: Number(p.weight), from: String(p.from), cooled: p.heat !== 'no' }); const q = this.plan, s = q.star; this.at = -1; this.said = eventsOf(q);
    this.state = { age: 4.6e9, phase: s.R > 10 ? 'redgiant' : 'main', mass: s.m, R: s.R, L: s.L, T: s.T, core: 0, wind: 1e-14 }; const c = starColor(s.T), top = max(...c); this.tint = [c[0] / top, c[1] / top, c[2] / top];
    if (was !== q.from.id) { if (this.world) { this.still.remove(this.world.group); this.world.dispose(); } this.body = bare(q.from.id, LOOK[q.from.id]); this.world = new PlanetView(this.body, this.big); order(this.world.group, 1); this.still.add(this.world.group); }
    this.lay(q.still); this.weather.light = [1.15 * mix(1, this.tint[0], 0.8), 1.12 * mix(1, this.tint[1], 0.8), 1.06 * mix(1, this.tint[2], 0.8)]; const ours = s.id === 'sun'; this.title = ours ? undefined : `Build a shell round ${s.name}`; this.home = ours ? (q.from.many ? 'Ceres, the largest asteroid' : q.from.its) : q.from.many ? 'An asteroid like Ceres' : `A world like ${q.from.its}`;
    const half = q.caught > 0.55 ? placeOf(q, q.still ? 0.5 : Math.LN2) : 0;
    this.stages = [{ at: 0, label: 'The first sheets' }, { at: RINGS, label: q.still ? 'Sheets that hang still' : 'A swarm' }, ...(half > RINGS + 0.08 && half < DONE - 0.06 ? [{ at: half, label: 'Half the light' }] : []), { at: DONE, label: q.caught > 0.9 ? 'It goes dark' : 'Nothing left to build with' }, ...(this.dives() > 0.9 ? [{ at: IN + 0.02, label: 'Inside' }] : []), { at: HEAT + 0.02, label: 'Only heat' }]; if (q.caught <= 0.9) this.stages[this.stages.length - 1].label = 'Its heat';
  }
  /** Gives every sheet its path. Both ways are worked out once, while the show opens: 100 narrow rings, each a little nearer or farther than the next, so that nothing meets. Sheets that hang still lie side by side. */
  private lay(still: boolean): void {
    if (!this.lays) this.lays = [this.build(false), this.build(true)]; const l = this.lays[still ? 1 : 0]; this.swarm.geometry = l.out; this.ranks = l.ranks; this.n = l.ranks.length;
  }
  private build(still: boolean): Lay {
    const n = still ? floor(this.many * 0.5) : this.many, N = new Float32Array(n * 3), O = new Float32Array(n * 4), S = new Float32Array(n * 3), r = rng(5), v = new THREE.Vector3(), d = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3(), y = new THREE.Vector3(0, 1, 0), x = new THREE.Vector3(1, 0, 0);
    if (still) {
      // islands that grow round a few places, each at its own height, until they meet
      const seeds = Array.from({ length: 56 }, () => { const h = 2 * r() - 1, t = 2 * PI * r(), q = sqrt(1 - h * h); return { p: new THREE.Vector3(q * cos(t), h, q * sin(t)), slow: 0.7 + 0.9 * r(), high: 1 + 0.026 * (r() - 0.5) }; }), late = new Float32Array(n), near = 1.6 / sqrt(n);
      for (let i = 0; i < n; i++) {
        const h = 1 - (2 * i + 1) / n, t = i * PI * (3 - sqrt(5)), q = sqrt(1 - h * h); d.set(q * cos(t) + near * (r() - 0.5), h + near * (r() - 0.5), q * sin(t) + near * (r() - 0.5)).normalize(); let best = 9, high = 1; for (const s of seeds) { const far = sqrt(max(0, 2 - 2 * d.dot(s.p))) * s.slow; if (far < best) { best = far; high = s.high; } }
        late[i] = best + 0.16 * r() * r(); x.set(r() - 0.5, r() - 0.5, r() - 0.5); v.crossVectors(d, x).normalize(); a.crossVectors(Math.abs(v.y) < 0.9 ? y : a.set(1, 0, 0), v).normalize(); b.crossVectors(v, a); N.set([v.x, v.y, v.z], i * 3); O.set([atan2(d.dot(b), d.dot(a)), 0, high + 0.004 * (r() - 0.5), 0], i * 4);
      }
      Array.from({ length: n }, (_, i) => i).sort((p, q) => late[p] - late[q]).forEach((p, i) => { O[p * 4 + 3] = (i + 0.5) / n; });
    }
    else for (let i = 0; i < n; i++) {
      const j = floor(mirror(i + 1, 2) * RING_COUNT), wide = min(1, 0.12 + j / 12), lean = j === 0 ? 0.03 : acos(1 - wide * mirror(j, 2)), turn = 2 * PI * mirror(j, 3) + 0.4; v.set(sin(lean) * cos(turn), cos(lean), sin(lean) * sin(turn)); N.set([v.x, v.y, v.z], i * 3);
      const u = (r() + r()) - 1, ahead = r(); O.set([0.9 + PI / 2 + 2 * PI * ahead, u * (0.032 + 0.03 * mirror(j + 1, 5)), j === 0 ? 1 : 0.93 + 0.14 * mirror(j + 1, 7), (j / RING_COUNT) * 0.9 + 0.1 * (0.8 * ahead + 0.2 * r())], i * 4);
    }
    for (let i = 0; i < n * 3; i++) S[i] = r();
    const line = (key: number): number[] => Array.from({ length: n }, (_, i) => i).sort((p, q) => O[p * 4 + key] - O[q * 4 + key]), as = (sheets: number[]): THREE.InstancedBufferGeometry => { const g = plate(); for (const [name, w, z] of [['aN', N, 3], ['aO', O, 4], ['aS', S, 3]] as const) { const o = new Float32Array(w.length); sheets.forEach((p, i) => { for (let c = 0; c < z; c++) o[i * z + c] = w[p * z + c]; }); g.setAttribute(name, new THREE.InstancedBufferAttribute(o, z)); } return g; };
    const built = line(3); return { out: as(built), inn: as(line(2)), ranks: Float32Array.from(built, (p) => O[p * 4 + 3]) };
  }

  private now(at: number): Moment { if (at !== this.at) { this.m = momentAt(this.plan, at); this.at = at; } return this.m; }
  /** Sheets drawn, as a share of all there are to draw. They grow in number faster than in size, and their areas together are always the true share. */
  private drawn(a: number): { cut: number; count: number; side: number } { const full = this.plan.still ? 1 : 4.605, cut = min(1, (a / full) ** (this.plan.still ? 1 : 0.6)), count = max(1, Math.round(cut * this.n)); return { cut: count >= this.n ? 1.02 : this.ranks[count], count, side: sqrt((4 * PI * a) / max(1, cut * this.n)) * (this.plan.still ? mix(1.19, 1.42, a) : 1.155 + 0.05 * (a / full)) /* sheets of one ring hide each other a little: measured with random rays, the share comes out right to about two hundredths */ }; }
  /** Radians the sheets have gone round. */
  private turn(at: number): number { return at * SECONDS * SLOW * (this.plan.still ? 0 : sqrt(max(0, 1 - this.plan.beta))); }
  private homeAt(at: number): { far: number; angle: number } { const far = homeOf(this.plan.star, this.plan.from) / this.plan.r; return { far, angle: 0.9 + at * SECONDS * SLOW * far ** -1.5 * (far < 0.6 ? far ** 1.5 * 2 : 1) }; }

  shape(at: number): { h: number; color: string } {
    const m = momentAt(this.plan, at), hot = smooth(HEAT - 0.01, HEAT + 0.08, at), c = this.tint, light = 0.06 + 0.42 * m.light, h = mix(light, 0.06 + 0.42 * max(m.f, m.light), hot), dark = 0.35 + 0.65 * sqrt(m.light), say = (x: number, y: number): number => Math.round(255 * mix(Math.pow(x, 1 / 2.2) * dark, y, hot * m.f)); return { h, color: `rgb(${say(c[0], 0.86)} ${say(c[1], 0.34)} ${say(c[2], 0.2)})` };
  }

  update(at: number, _dt: number, f: Frame, v: ShowView): void {
    const q = this.plan, m = this.now(at), low = innerHeight < 500 && !upright(), k = v.k, zero = this.group.position, side = new THREE.Vector3(1, 0, 0).applyQuaternion(v.camera.quaternion), C = zero.clone().addScaledVector(side, low ? 0.34 * v.dist * k : 0) /* on a phone held sideways the picture stands beside the words */, eye = new THREE.Vector3(), clock = at * SECONDS; this.still.scale.setScalar(1 / k); this.still.position.copy(zero).multiplyScalar(-1 / k);
    const from = v.eye.length(), inside = 1 - smooth(0.86, 1.02, from), heat = smooth(HEAT, HEAT + 0.08, at) * (1 - inside), wide = smooth(0.285, 0.34, at), unit = q.r / AU, star = new THREE.Vector3(...this.tint);
    // The star itself. From outside it shows only through the gaps; from inside it is as bright as ever.
    const open = mix(m.light, 1, inside), kAU = k / unit, sunPx = ((q.star.R * SUN_R) / unit / max(from, 1e-6)) / f.pixel / f.dpr, bright = open ** 0.7 * (1 - heat * smooth(0.3, 0.9, m.f)); this.star.group.visible = bright > 0.004; if (this.star.group.visible) { this.star.update(this.state, { pos: C, k: kAU, dist: C.length() / kAU }, f, { color: this.tint, spin: 0.02 * clock }); ((this.star.group.children[0] as THREE.Mesh).material as Mat).uniforms.uI0.value *= bright * (1 - 0.45 * inside * smooth(60, 160, sunPx)); }
    { const u = this.glare.material.uniforms, D = C.length(), seen = low ? smooth(-0.24, -0.06, C.dot(side) / D) : 1 /* on a phone held sideways the words stand there */, spot = max(0.012 * D, ((q.star.R * SUN_R) / unit) * k * 0.9), power = (0.85 * bright * (1 - 0.2 * inside) * seen * (1 - smooth(60, 220, sunPx))) / (1 + (sunPx / 26) ** 2); this.glare.visible = power > 0.004; (u.uC.value as THREE.Vector3).copy(C); (u.uStar.value as THREE.Vector3).copy(star); u.uR.value = max(D * 0.42 * min(1, 0.25 + power), spot * 8); u.uBall.value = ((q.star.R * SUN_R) / unit) * k * 1.06; u.uSpot.value = spot / u.uR.value; u.uPower.value = power; u.uClock.value = clock; u.uRays.value = 0.12 + 0.5 * smooth(0.02, 0.4, m.f); }
    // The world that gives the material
    const home = this.homeAt(at), out = new THREE.Vector3(cos(home.angle), 0, -sin(home.angle)), rb = q.from.r / q.r, P = C.clone().addScaledVector(out, home.far * k), near = P.length(), size = rb * cbrt(max(1e-3, 1 - m.dug)) * k, bodyPx = size / near / f.pixel / f.dpr; this.weather.sun.copy(out).negate();
    this.body.molten = q.from.many || !q.cooled ? 0 : 0.3 * smooth(700, 1273, m.ground); if (!q.cooled) this.body.molten = 0.9 * smooth(700, 3500, m.ground); if (this.world) { this.world.group.visible = bodyPx > 0.4; if (this.world.group.visible) this.world.update(this.body, { pos: P, k: 1, dist: near }, size, this.weather, 1, { ...f, time: 0 }, 1.2 + clock * 0.01); }
    { const u = this.trail.material.uniforms, show = smooth(0.05, 0.13, at) * (1 - smooth(0.32, 0.4, at)); this.trail.visible = show > 0.01; (u.uC.value as THREE.Vector3).copy(P); (u.uOut.value as THREE.Vector3).copy(out); (u.uX.value as THREE.Vector3).set(-sin(home.angle), 0, -cos(home.angle)); (u.uStar.value as THREE.Vector3).copy(star); u.uK.value = home.far * k; u.uRb.value = rb / home.far; u.uPx.value = f.pixel; u.uDpr.value = f.dpr; u.uClock.value = clock; u.uShow.value = show; u.uLong.value = 5 * smooth(0.1, 0.31, at); }
    { const u = this.stream.material.uniforms, count = min(2600, max(1, m.a * q.sphere / 1e6) ** 2.2) /* the more there are, the smaller the part of a square kilometre that one drawn sheet stands for */, show = 1 - smooth(0.5, 6, near / (rb * k) / 60); this.stream.visible = show > 0.01; (u.uC.value as THREE.Vector3).copy(P); (u.uZ.value as THREE.Vector3).copy(out).negate(); (u.uX.value as THREE.Vector3).set(-sin(home.angle), 0, -cos(home.angle)); (u.uStar.value as THREE.Vector3).copy(star); u.uK.value = rb * k; u.uCount.value = count; u.uSide.value = 0.03 + 0.17 * count ** -0.45; u.uPx.value = f.pixel; u.uDpr.value = f.dpr; u.uClock.value = clock; u.uShow.value = show; }
    // The sheets round the star
    { const u = this.swarm.material.uniforms, d = this.drawn(m.a); const lay = this.lays![q.still ? 1 : 0], near = from < 1.1; this.swarm.geometry = near ? lay.inn : lay.out; this.swarm.geometry.instanceCount = near ? this.n : d.count; this.swarm.material.blending = m.a > 0.2 && wide === 1 ? THREE.NoBlending : THREE.NormalBlending; this.swarm.visible = wide > 0; (u.uC.value as THREE.Vector3).copy(C); (u.uStar.value as THREE.Vector3).copy(star); u.uK.value = k; u.uTurn.value = this.turn(at); u.uCut.value = d.cut; u.uSide.value = d.side; u.uPx.value = f.pixel; u.uDpr.value = f.dpr; u.uLayers.value = q.still ? 0 : m.a; u.uHeat.value = heat; u.uClock.value = clock; u.uShow.value = wide; u.uLight.value = q.still ? 0.72 : 1; u.uGlint.value = smooth(1.3, 3, from); /* close to the star every sheet would send the light straight back at the eye */ u.uIn.value = 1 - smooth(0.9, 2.2, from); u.uReal.value = m.T > 900 ? 1 : 0;
      const seen = blackbody(m.T), glow = min(1.2, 14 * glowOf(m.T)) * smooth(650, 900, m.T) * (0.25 + 0.75 * m.f) * (1 - 0.72 * inside); (u.uFire.value as THREE.Vector3).set(...seen).multiplyScalar(glow); const strong = 0.42 + 0.2 * clamp((m.T - 300) / 600); (u.uHot.value as THREE.Vector3).set(...(m.T > 900 ? seen : ([1, 0.235, 0.075] as [number, number, number]))).multiplyScalar(m.T > 900 ? 0.9 : strong * 1.5); }
    { const u = this.beams.material.uniforms, gap = m.light, power = 0.5 * smooth(0.62, 0.25, gap) * smooth(0.012, 0.06, gap) * (1 - heat) * wide * (1 - smooth(1.4, 1.05, from)); this.beams.visible = power > 0.004; (u.uC.value as THREE.Vector3).copy(C); (u.uStar.value as THREE.Vector3).copy(star); u.uK.value = k; u.uGap.value = 1 - max(0.02, gap * 0.4); u.uPower.value = power; }
    { const u = this.halo.material.uniforms, power = heat * smooth(0.02, 0.6, m.f) * smooth(1.05, 1.5, from); this.halo.visible = power > 0.004; (u.uC.value as THREE.Vector3).copy(C); (u.uHot.value as THREE.Vector3).copy(this.swarm.material.uniforms.uHot.value as THREE.Vector3); u.uR.value = 3 * k * (from > 1.02 ? from / sqrt(from * from - 1) : 1); u.uPower.value = power; }
    // Earth's path, for scale, and names
    const sunny = q.star.id === 'sun', E = 1 / unit, lineOn = sunny ? 0.34 * smooth(0.3, 0.36, at) * (1 - 0.5 * heat) * (1 - smooth(0.55, 0.8, E / v.dist)) * smooth(1.6, 3.4, from) : 0; this.path.visible = lineOn > 0.01; this.path.position.copy(C); this.path.scale.setScalar(E * k); this.path.material.opacity = lineOn;
    const up = new THREE.Vector3(0, 1, 0).applyQuaternion(v.camera.quaternion), px = f.pixel * f.dpr, put = (t: Tag, text: string, p: THREE.Vector3, lift: number, o: number, aside = 0): void => t.put(text, p.clone().addScaledVector(up, lift * px * p.length()).addScaledVector(side, aside * px * p.length()), eye, px, o);
    const off = P.angleTo(new THREE.Vector3(0, 0, -1).applyQuaternion(v.camera.quaternion)), named = 1 - smooth(0.285, 0.31, at); put(this.tags[0], this.home, P, -bodyPx - 18, smooth(0.028, 0.036, at) * (1 - smooth(130, 210, bodyPx)) * named * smooth(34, 60, P.angleTo(C) / px) * (low ? 1 : 1 - (upright() ? smooth(0.09, 0.12, off) : smooth(0.3, 0.36, off))));
    this.speck.visible = bodyPx < 2.5 && at < 0.36; this.speck.position.copy(P); this.speck.scale.setScalar(4.5 * px * near); this.speck.material.color.set('#e6ddd0'); this.speck.material.opacity = (1 - smooth(1.2, 2.5, bodyPx)) * (1 - smooth(0.31, 0.36, at));
     put(this.tags[1], q.star.its, C, 0.7 * sunPx + 46, smooth(0.19, 0.215, at) * (1 - smooth(0.285, 0.315, at)), -38);
    const front = upright() && E > 1.12, a = v.yaw + (front ? 0 : upright() ? -2.44 : low ? 2.2 : 0.8), spot = C.clone().add(new THREE.Vector3(sin(a), 0, cos(a)).multiplyScalar(E * k)); this.dot.visible = lineOn > 0.02; this.dot.position.copy(spot); this.dot.scale.setScalar(5 * px * spot.length()); (this.dot.material as THREE.SpriteMaterial).color.set('#8fbcff'); (this.dot.material as THREE.SpriteMaterial).opacity = min(1, lineOn * 3); const half = (f.height / f.dpr / 2) * v.camera.aspect, fits = front ? 1 : smooth(84, 104, half * (1 - spot.clone().project(v.camera).x)); /* only where it does not run over the edge */ put(this.tags[2], 'Earth’s path', spot, front ? 20 : upright() ? 40 : 14, fits * lineOn * 2.6 * (front ? smooth(4.7, 5.3, from) : E > 1.12 ? 1 : E < 0.9 && E > 0.5 ? 1 - smooth(0.3, 0.6, m.f) : 0), front ? -50 : 0);
  }

  words(at: number): ReturnType<ShowRun['words']> { const m = this.now(at), q = this.plan; return { clock: clockAt(q, m), now: nowAt(q, m), sure: at >= RINGS ? 'predicted' : 'unknown', basis: basisAt(q, m), facts: factsAt(q, m) }; }
  events(at: number): { when: string; text: string }[] { return this.said.filter((e) => e.at <= at + 1e-6).slice(-5).map(({ when, text }) => ({ when, text })); }
  /** With enough sheets to stand behind, the camera goes in through a gap for a while. A giant star would fill the picture: it stays farther from it. */
  private dives(): number { return smooth(0.45, 0.62, this.plan.caught); }
  camera(at: number): ReturnType<ShowRun['camera']> {
    const q = this.plan, rb = q.from.r / q.r, home = this.homeAt(at), H = innerHeight, tall = upright(), low = H < 500 && !tall, room = low || tall ? 0 : (1.351 * H) / max(120, H - 480); // so far back that a ball fits between the words and the time line
    const go = smooth(0.125, 0.3, at), close = rb * (tall ? 7.5 : max(6.4, 2 * room)), far = tall ? 5.4 : low ? 7.4 : max(fit(6.3, 1.2), 1.82 * room), end = far * mix(1, 1.16, smooth(HEAT, 1, at)), wide = exp(mix(log(close), log(end), go));
    const dive = this.dives() * smooth(DONE + 0.03, IN + 0.02, at) * (1 - smooth(HEAT - 0.02, HEAT + 0.025, at)), dist = exp(mix(log(wide), log(clamp((9 * q.star.R * SUN_R * AU) / q.r, 0.5, 0.82)), dive)), stay = (1 - min(1, wide / end) ** 1.4) * (1 - smooth(0.23, 0.3, at)), out = PI / 2 + home.angle;
    // first Mercury from the side, then past it at the star, then slowly round the swarm
    const yaw = out - 1.25 + 0.12 * smooth(0, 0.12, at) + (low ? 1.28 : tall ? 1.07 : 1) * smooth(0.105, 0.18, at) + 0.45 * smooth(0.22, 1, at) + 0.5 * smooth(IN - 0.02, HEAT + 0.02, at);
    return { dist, min: at < 0.2 ? rb * 2.4 : 0.25, max: 60, yaw, pitch: 0.2 - 0.16 * smooth(0.09, 0.15, at) + 0.26 * smooth(0.24, 0.35, at) - 0.16 * dive, target: [cos(home.angle) * home.far * stay, 0, -sin(home.angle) * home.far * stay] };
  }
  /** The long way out goes faster, the visit inside slower. */
  hurry(at: number): number { return 1 + 0.5 * smooth(0.14, 0.17, at) * (1 - smooth(0.26, 0.29, at)) - 0.25 * smooth(DONE + 0.03, IN, at) * (1 - smooth(HEAT - 0.01, HEAT + 0.02, at)); }
  sky(at: number): number { return 0.75 - 0.35 * smooth(HEAT, HEAT + 0.08, at) + 0.4 * smooth(0.94, 1, at) /* at the end all the other stars, which hide nothing */ + 1.25 * smooth(0.59, 0.665, at) * (1 - smooth(0.7, 0.73, at)); /* the light is out: eyes get used to the dark, and the ball stands black before the Milky Way */ }
  dispose(): void { this.world?.dispose(); this.star.dispose(); this.cube.dispose(); for (const t of this.tags) t.dispose(); (this.dot.material as THREE.SpriteMaterial).map?.dispose(); (this.dot.material as THREE.SpriteMaterial).dispose(); this.speck.material.dispose(); for (const l of this.lays!) { l.out.dispose(); l.inn.dispose(); } for (const o of [this.swarm, this.stream, this.trail, this.glare, this.halo, this.beams, this.path]) { o.geometry.dispose(); (o.material as THREE.Material).dispose(); } this.group.removeFromParent(); }
}

export const shell: Show = {
  id: 'shell', title: 'Build a shell round the Sun', line: 'Take a planet apart, wrap its star in thin sheets, and watch the star go dark. Physics allows it. Nobody has ever seen it.',
  needs: [
    { id: 'far', label: 'How far out, in AU (Earth is at 1)', kind: 'range', min: 0.03, max: 3, value: 0.387, unit: 'AU', log: true },
    { id: 'weight', label: 'One square metre weighs', kind: 'range', min: 0.5, max: 5000, value: 80, unit: 'g', log: true },
    { id: 'star', label: 'The star', kind: 'choice', value: 'sun', options: [{ value: 'sun', label: 'The Sun' }, { value: 'proxima', label: 'Proxima' }, { value: 'arcturus', label: 'Arcturus' }] },
    { id: 'from', label: 'Made from', kind: 'choice', value: 'mercury', options: SOURCES.map((s) => ({ value: s.id, label: s.its.replace(/^The /, '').replace(/^./, (c) => c.toUpperCase()) })) },
  ],
  more: [{ id: 'heat', label: 'Count the heat of the digging', kind: 'choice', value: 'yes', options: [{ value: 'yes', label: 'Yes' }, { value: 'no', label: 'No, as in the plan of 2013' }] }],
  presets: [
    { id: 'paper', label: 'Thin as paper', set: { star: 'sun', far: 0.387, weight: 80, from: 'mercury', heat: 'yes' } },
    { id: 'plan', label: 'Plan of 2013', set: { star: 'sun', far: 0.387, weight: 3920, from: 'mercury', heat: 'no' } },
    { id: 'light', label: 'Held up by light', set: { star: 'sun', far: 0.387, weight: 0.7, from: 'mercury', heat: 'yes' } },
    { id: 'dwarf', label: 'A red dwarf', set: { star: 'proxima', far: 0.05, weight: 80, from: 'asteroids', heat: 'yes' } },
    { id: 'oven', label: 'Earth inside', set: { star: 'sun', far: 1.5, weight: 10, from: 'mercury', heat: 'yes' } },
  ],
  open: async (p, big) => new ShellRun(p, big),
};
