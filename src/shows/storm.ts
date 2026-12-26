// A storm from the Sun. All numbers come from physics/storm.ts. One picture from the Sun's surface to Earth's night side: everything is drawn in units of what is
// looked at, so the visitor's own zoom stays when the scale changes a thousand times.
// Real: when the cloud is where, how far Earth's shield is pushed in, where the lights stand, how Earth turns below them, the heights and colours of the lights.
// Made up: the shape of the cloud and of the curtains, how the field lines bend in detail, the pace of the gas that streams past (hundreds of times too slow, or no eye could follow it).
import * as THREE from 'three';
import type { Params } from '../physics/experiments';
import { AU_KM, SUN_R } from '../types';
import type { Body, Frame, StarState } from '../types';
import { atHour, beyond, CITIES, eventsOf, factsAt, hourAt, hours, makeStorm, offset, placeOf, POLE, seen, wide, WIND } from '../physics/storm';
import type { Cloud, Storm, Way } from '../physics/storm';
import { plain } from '../physics/facts';
import { starColor } from '../physics/star';
import { PlanetView } from '../scene/planets';
import type { Weather } from '../scene/planets';
import { StarView } from '../scene/star';
import { Tag } from '../scene/tag';
import { fit, upright } from '../screen';
import type { Show, ShowRun, ShowStage, ShowView } from './show';

const { min, max, exp, log, PI, sin, cos, sqrt, abs, atan2 } = Math;
const clamp = (x: number, a = 0, b = 1): number => min(b, max(a, x));
const smooth = (a: number, b: number, x: number): number => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const ease = (u: number): number => u * u * u * (u * (u * 6 - 15) + 10);
const rng = (seed: number) => (): number => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const SUN_KM = 695_700, FAR = AU_KM / SUN_KM, EARTH = 6371 / SUN_KM; // lengths in half widths of the Sun
const S = new THREE.Vector3(0, 0, 1); // from Earth to the Sun: it is December, the north lies in the dark
const AXIS = new THREE.Vector3(0, 0.917, -0.398).normalize(), TILT = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), AXIS), UP = new THREE.Vector3(0, 1, 0);
const onBall = (lat: number, lon: number): THREE.Vector3 => { const a = (lat * PI) / 180, o = (lon * PI) / 180; return new THREE.Vector3(cos(a) * cos(o), sin(a), -cos(a) * sin(o)); };

const ADD = { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor } as const;
const HASH = `float h1(float p){ p = fract(p * .1031); p *= p + 33.33; p *= p + p; return fract(p); } float n1(float x){ float i = floor(x), f = fract(x); f = f * f * (3. - 2. * f); return mix(h1(i), h1(i + 1.), f); }
float h2(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); } float n2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h2(i), h2(i + vec2(1,0)), f.x), mix(h2(i + vec2(0,1)), h2(i + vec2(1,1)), f.x), f.y); }`;
// The cloud on its way: soft points in a shell, with a rope of loops inside. Units: half widths of the Sun.
const CLOUD_V = `attribute vec4 aDir; attribute vec2 aRand; uniform float uR, uK, uPx, uShow, uYoung; varying vec3 vC;
void main(){ float r = 1. + max(uR - 1., 0.) * (1. - aDir.w); vec3 p = aDir.xyz * r; vec4 m = modelViewMatrix * vec4(p, 1.); gl_Position = projectionMatrix * m; float s = (.035 + .06 * aRand.x) * r * uK / max(-m.z, 1e-4) / uPx; gl_PointSize = clamp(s, 1.5, 120.);
  float front = exp(-aDir.w * 16.), core = smoothstep(.55, .8, aDir.w); vec3 c = mix(vec3(1., .50, .20), vec3(1., .80, .52), front) * (.0045 + .013 * front + .012 * core * uYoung) * (.4 + 1.2 * aRand.y); vC = c * uShow * min(1., s * .5) * mix(1., 1.9, uYoung); if (uR < 1.001) gl_Position = vec4(2., 2., 2., 1.); }`;
const SOFT_F = `varying vec3 vC; void main(){ float r = length(gl_PointCoord - .5) * 2.; gl_FragColor = vec4(vC * exp(-r * r * 4.) * smoothstep(1., .7, r), 1.); }`;
// What presses on what near Earth: a place in Earth's own field, bent so that it stays inside the shield and is drawn out to a tail on the night side. Units: Earth radii.
const BEND = `uniform vec3 uS, uM, uE1, uE2, uU, uW; uniform float uR0, uFlare;
float wall(float c){ return min(uR0 * pow(2. / (1.0001 + c), uFlare), 90.); }
vec3 bend(vec3 p){ float r = length(p); vec3 d = p / r; float R = wall(dot(d, uS)) * .96; float q = r * pow(1. + pow(r / R, 5.), -.2); p = d * q; float x = max(-dot(p, uS), 0.); return p - uS * x * x * .055; }
vec3 field(float L, float a, float o){ float c = cos(a), r = L * c * c; return bend(r * (c * cos(o) * uE1 + c * sin(o) * uE2 + sin(a) * uM)); }`;
const LINE_V = `${BEND} attribute vec3 aL; uniform float uOpen; varying vec4 vC;
void main(){ vec3 p = field(aL.x, aL.y, aL.z); vec4 m = modelViewMatrix * vec4(p, 1.); gl_Position = projectionMatrix * m; float r = length(p), back = max(-dot(p, uS), 0.);
  float outer = smoothstep(uR0 * .75, uR0 * 1.1, aL.x); vec3 c = mix(vec3(.34, .52, .95), vec3(1., .50, .24), outer * uOpen); float plane = .22 + .78 * pow(abs(cos(aL.z)), 6.); vC = vec4(c, (.42 + .30 * outer * uOpen) * plane * smoothstep(1., 1.25, r) * (1. - smoothstep(20., 46., back))); }`;
const LINE_F = `uniform float uShow; varying vec4 vC; void main(){ gl_FragColor = vec4(vC.rgb * vC.a * uShow, 1.); }`;
const WALL_V = `${BEND} varying vec3 vP, vN; varying float vX; vec3 at(float t, float o){ float r = wall(cos(t)); return r * (cos(t) * uS + sin(t) * (cos(o) * uU + sin(o) * uW)); }
void main(){ float t = position.x, o = position.y; vec3 p = at(t, o), a = at(t + .01, o) - p, b = at(max(t, .02), o + .01) - at(max(t, .02), o); vN = normalize(cross(a, b)); vec4 w = modelMatrix * vec4(p, 1.); vP = w.xyz; vX = -dot(p, uS); gl_Position = projectionMatrix * viewMatrix * w; }`;
const WALL_F = `uniform float uShow, uPress; varying vec3 vP, vN; varying float vX; void main(){ float g = 1. - abs(dot(normalize(vN), normalize(vP))); vec3 c = mix(vec3(.16, .34, .95), vec3(.95, .55, .30), uPress); gl_FragColor = vec4(c * (.004 + .11 * pow(g, 3.5)) * (1. - smoothstep(6., 38., vX)) * uShow, 1.); }`;
// The gas that streams past, round the shield
const FLOW_V = `${BEND} attribute vec4 aSeed; uniform float uClock, uPx, uK, uMany, uShow; uniform vec3 uHue; varying vec3 vC;
void main(){ float x = 34. - fract(aSeed.x + uClock * (.92 + .16 * aSeed.w)) * 84.; float rho = aSeed.y * 30., o = aSeed.z * 6.2832; float w = uR0 * 1.18, wide = x < w ? sqrt(2.45 * w * (w - x)) : 0.; float q = pow(pow(rho, 4.) + pow(wide, 4.), .25);
  vec3 p = x * uS + q * (cos(o) * uU + sin(o) * uW); vec4 m = modelViewMatrix * vec4(p, 1.); gl_Position = projectionMatrix * m; float squeeze = 1. + 2.4 * exp(-(q - wide) * .7) * step(x, w) * smoothstep(-30., 6., x);
  gl_PointSize = clamp(.13 * uK / max(-m.z, 1e-4) / uPx, 1.3, 4.5); vC = uHue * uShow * step(aSeed.w, uMany) * squeeze * (.35 + .65 * aSeed.y) * smoothstep(34., 26., x) * smoothstep(-50., -30., x) * smoothstep(.03, .2, -m.z); }`;
// Fast particles from the tail, along the field lines down to the ring of light
const RAIN_V = `${BEND} attribute vec4 aSeed; uniform float uClock, uPx, uK, uShow, uEdge, uPower; varying vec3 vC;
void main(){ float L = 1. / pow(cos(uEdge + .03 + .10 * aSeed.x), 2.), top = acos(sqrt(1. / L)), k = fract(aSeed.y + uClock * 3.); float side = aSeed.z < .5 ? 1. : -1.; float a = side * top * pow(k, .8), o = 3.1416 + (fract(aSeed.z * 2.) - .5) * 2.3;
  vec3 p = field(L, a, o); vec4 m = modelViewMatrix * vec4(p, 1.); gl_Position = projectionMatrix * m; gl_PointSize = clamp(.075 * uK / max(-m.z, 1e-4) / uPx, 1.2, 4.); vC = vec3(.55, 1., .72) * uShow * step(aSeed.w, uPower) * .55 * smoothstep(0., .1, k) * smoothstep(.03, .2, -m.z); }`;
// The lights: thin shells from 95 to 420 km up. Green oxygen low, red oxygen high, a purple lower hem of nitrogen when it is strong.
const GLOW_V = `varying vec3 vN, vP; void main(){ vN = normalize(position); vec4 w = modelMatrix * vec4(position, 1.); vP = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`;
const GLOW_F = `${HASH} uniform vec3 uS, uM, uE1, uE2; uniform float uEdge, uWide, uPower, uHigh, uTime, uShow; varying vec3 vN, vP;
void main(){ vec3 n = normalize(vN); float lat = asin(clamp(abs(dot(n, uM)), 0., 1.)), o = atan(dot(n, uE2), dot(n, uE1)), night = .5 - .5 * cos(o), side = sign(dot(n, uM));
  float edge = uEdge + .13 * (1. - night), wide = uWide, y = (lat - edge) / wide; if (y < -.45 || y > 1.35) discard;
  vec2 ring = vec2(cos(o), sin(o)) * 3.2; float warp = n2(ring * 1.3 + uTime * .05 + side * 9.) + .5 * n2(ring * 3.7 - uTime * .08);
  // folded curtains: a few bright lines along the ring, each with rays
  float lines = 0.; for (int i = 0; i < 4; i++) { float fi = float(i), c = .06 + fi * .29 + .30 * (warp - .75) + .035 * sin(o * (13. + 5. * fi) + uTime * .25 + fi * 2.); float d = (y - c) / (.022 + .012 * fi); float gap = smoothstep(.30, .72, n2(ring * .97 + vec2(fi * 17., uTime * .06 + fi * 3.))); lines += exp(-d * d) * (i == 0 ? .35 + .9 * gap : 1.05 * gap * (1. - .16 * fi)); }
  float rays = .30 + 1.5 * n1(abs(o) * 210. + 6. * warp + uTime * .4) * n1(abs(o) * 57. - uTime * .25 + 3.); /* nothing may jump where the angle starts anew, at midnight */ float soft = smoothstep(-.12, .12, y) * smoothstep(1.3, .4, y) * .045;
  float green = exp(-pow((uHigh - 118.) / 42., 2.)), hem = exp(-pow((uHigh - 95.) / 10., 2.)) * smoothstep(.5, 1.1, uPower), red = smoothstep(150., 270., uHigh) * exp(-pow((uHigh - 270.) / 110., 2.));
  float bright = (.25 + .75 * night) * (.16 + .34 * uPower); float redSoft = smoothstep(-.45, .02, y) * (.25 + .75 * smoothstep(.45, .0, y)) * smoothstep(1.2, .3, y) * (.55 + .7 * n2(ring * 1.25 + 40.)) * smoothstep(.35, 1.05, uPower);
  vec3 c = (vec3(.03, 1., .30) * green * (lines * rays + soft) + vec3(.75, .18, 1.) * hem * lines * rays * .30 + vec3(1., .07, .13) * red * (lines * rays * .16 + soft * .5 + redSoft * .30)) * bright;
  float day = smoothstep(-.12, .12, dot(n, uS)); c *= 1. - .93 * day; // sunlight hides it
  gl_FragColor = vec4(c * uShow * .5, 1.); }`;
const SPOT_V = `uniform float uPx, uSize; void main(){ gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); gl_PointSize = uSize; }`;
const SPOT_F = `uniform vec3 uCol; void main(){ float r = length(gl_PointCoord - .5) * 2.; gl_FragColor = vec4(uCol * (exp(-r * r * 26.) * 1.4 + exp(-r * 5.) * .55) * smoothstep(1., .6, r), 1.); }`;
// The spots the flash comes from: a thin skin on the Sun that takes light away. Dark cores in striped grey rings; their pattern is made up, the group is as large as the one Carrington drew.
const SITE = new THREE.Vector3(0.62, 0.3, -0.72).normalize(), GROUP = 0.17; // half as wide as the drawn piece, in half widths of the Sun
const DARK_V = `uniform vec3 uA, uB, uC, uCam; varying vec2 vP; varying float vTurn; void main(){ vP = position.xy; vec3 n = normalize(uC + (uA * position.x + uB * position.y) * ${GROUP}); vTurn = dot(n, normalize(uCam - n)); gl_Position = projectionMatrix * modelViewMatrix * vec4(n * 1.0005, 1.); }`;
const DARK_F = `${HASH} uniform float uShow; varying vec2 vP; varying float vTurn;
vec2 spot(vec2 p, vec2 c, vec2 r, float s){ vec2 q = p - c; float a = atan(q.y, q.x), d = length(q / r) + .26 * (n2(q / r * 2.6 + s) - .5) + .12 * (n2(q / r * 7. + s) - .5); float ring = 1. - smoothstep(.92, 1.06, d), core = 1. - smoothstep(.44, .58, d + .1 * n1(a * 9. + s)); return vec2(ring * (.72 + .5 * n1(a * 26. + s * 3.) * smoothstep(1.1, .5, d)), core); }
void main(){ if (vTurn < 0.) discard; vec2 p = vP, m = vec2(0.); m = max(m, spot(p, vec2(-.50, .06), vec2(.26, .23), 3.)); m = max(m, spot(p, vec2(.12, -.02), vec2(.34, .25), 11.)); m = max(m, spot(p, vec2(.58, .16), vec2(.17, .15), 23.)); m = max(m, spot(p, vec2(.40, -.36), vec2(.12, .10), 31.)); m = max(m, spot(p, vec2(-.16, .38), vec2(.10, .08), 41.)); m = max(m, spot(p, vec2(-.78, -.22), vec2(.08, .07), 53.)); m = max(m, spot(p, vec2(.80, -.06), vec2(.07, .06), 61.));
  vec3 c = mix(vec3(1.), vec3(.50, .36, .25), clamp(m.x, 0., 1.)); c = mix(c, vec3(.05, .025, .015), m.y); gl_FragColor = vec4(mix(vec3(1.), c, uShow * smoothstep(0., .12, vTurn)), 1.); }`;
type Mat = THREE.ShaderMaterial; type Dots = THREE.Points<THREE.BufferGeometry, Mat>;
const spot = (): Dots => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(3), 3)); const p = new THREE.Points(g, new THREE.ShaderMaterial({ vertexShader: SPOT_V, fragmentShader: SPOT_F, uniforms: { uPx: { value: 1 }, uSize: { value: 1 }, uCol: { value: new THREE.Vector3() } }, ...ADD })); p.frustumCulled = false; return p; };

/** The picture's path: at, the place looked at (0 the Sun, 1 Earth), how wide (half widths of the Sun per unit of the picture), yaw, pitch. */
const NEAR = 5; // the camera's distance in units of the picture
type Key = [at: number, at01: number, unit: number, yaw: number, pitch: number];
class StormRun implements ShowRun {
  readonly group = new THREE.Group(); readonly seconds = 88; stages: ShowStage[] = []; bloom = 0.42; title?: string;
  private storm!: Storm; private city = 'delhi'; private known = ''; private old = false; private missed = false; private began = -1; private keys: Key[] = []; private said: { at: number; when: string; text: string }[] = []; private turn0 = 0;
  private readonly still = new THREE.Group(); private readonly front = new THREE.Group(); private readonly near = new THREE.Group(); private readonly sun: StarView; private readonly dark: THREE.Mesh<THREE.BufferGeometry, Mat>; private readonly earth: PlanetView; private readonly body: Body; private readonly weather: Weather = { sun: S, light: [1.25, 1.2, 1.14], frost: 0, scorch: 0, heat: 0, dark: 0 };
  private readonly field = { uS: { value: S.clone() }, uM: { value: new THREE.Vector3(0, 1, 0) }, uE1: { value: new THREE.Vector3() }, uE2: { value: new THREE.Vector3() }, uU: { value: new THREE.Vector3() }, uW: { value: new THREE.Vector3() }, uR0: { value: 10 }, uFlare: { value: 0.58 }, uPx: { value: 1 }, uK: { value: 1 }, uShow: { value: 1 }, uTime: { value: 0 }, uClock: { value: 0 }, uEdge: { value: 1.1 }, uWide: { value: 0.06 }, uPower: { value: 0 } };
  private readonly own = { open: { value: 0 }, press: { value: 0 }, many: { value: 0.3 }, hue: { value: new THREE.Vector3(1, 1, 1) } };
  private readonly cloud: Dots; private readonly flow: Dots; private readonly rain: Dots; private readonly lines: THREE.LineSegments<THREE.BufferGeometry, Mat>; private readonly wall: THREE.Mesh<THREE.BufferGeometry, Mat>; private readonly shells: THREE.Mesh<THREE.BufferGeometry, Mat>[] = [];
  private readonly flash = spot(); private readonly earthSpot = spot(); private readonly sunSpot = spot(); private readonly home = spot(); private readonly rings: THREE.Line<THREE.BufferGeometry, THREE.LineBasicMaterial>[] = []; private readonly tags = { sun: new Tag('#e8d3ae'), earth: new Tag('#c3cad8'), city: new Tag('#ffffff'), sat: new Tag('#aeb6c6'), edge: new Tag('#aeb6c6') }; private readonly high: THREE.Line<THREE.BufferGeometry, THREE.LineBasicMaterial>;
  private flowClock = 0; private lastHour = 0;

  constructor(p: Params, big: boolean) {
    this.group.add(this.still); this.front.renderOrder = 9; this.still.add(this.near, this.front); this.near.renderOrder = 4;
    this.sun = new StarView(big); this.still.add(this.sun.group); this.sun.group.traverse((o) => { o.renderOrder = 1; });
    { const a = new THREE.Vector3().crossVectors(UP, SITE).normalize(); this.dark = new THREE.Mesh(new THREE.PlaneGeometry(2, 2, 24, 24), new THREE.ShaderMaterial({ vertexShader: DARK_V, fragmentShader: DARK_F, uniforms: { uA: { value: a }, uB: { value: new THREE.Vector3().crossVectors(SITE, a) }, uC: { value: SITE }, uCam: { value: new THREE.Vector3() }, uShow: { value: 1 } }, transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.DstColorFactor, blendDst: THREE.ZeroFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor })); this.dark.frustumCulled = false; this.dark.renderOrder = 2; const skin = new THREE.Group(); skin.renderOrder = 1; skin.add(this.dark); this.still.add(skin); } // a group's order counts first: after the Sun
    this.body = { id: 'earth', name: 'Earth', kind: 'planet', m: 0, r: 1, pos: [0, 0, 0], vel: [0, 0, 0], look: 'earth', color: '#6f9fd8' }; this.earth = new PlanetView(this.body, big); this.earth.order(3); this.still.add(this.earth.group);
    const r = rng(5), attr = (n: number, k: number, f: (i: number) => number[]): THREE.BufferAttribute => { const a = new Float32Array(n * k); for (let i = 0; i < n; i++) a.set(f(i), i * k); return new THREE.BufferAttribute(a, k); };
    const points = (g: THREE.BufferGeometry, v: string, more: Record<string, THREE.IUniform>): Dots => { const q = new THREE.Points(g, new THREE.ShaderMaterial({ vertexShader: v, fragmentShader: SOFT_F, uniforms: { ...this.field, uShow: { value: 1 }, ...more }, depthTest: true, ...ADD })); q.frustumCulled = false; return q; };
    { // the cloud: a wide front, an empty room behind it, and a rope of loops that is still tied to the Sun
      const n = big ? 26000 : 12000, g = new THREE.BufferGeometry(), out = new THREE.Vector3(0, 0, -1), sideways = new THREE.Vector3(1, 0, 0); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); const two = new Float32Array(n * 2);
      g.setAttribute('aDir', attr(n, 4, (i) => { two[2 * i] = r(); two[2 * i + 1] = r(); const d = new THREE.Vector3(); if (i % 5 < 3) { const a = 0.80 * sqrt(r()) * (0.9 + 0.2 * r()), o = r() * 2 * PI, b = 0.72 * a; d.copy(out).multiplyScalar(cos(a)).addScaledVector(sideways, sin(a) * cos(o)).addScaledVector(UP, sin(b) * sin(o)).normalize(); const lumps = 0.02 * sin(o * 5 + a * 9) + 0.02 * sin(a * 17 + o * 2); return [d.x, d.y, d.z, 0.16 * (a / 0.8) ** 2 + max(0, lumps) + 0.10 * r() ** 2.5]; }
        const loop = (r() - 0.5) * 2, a = loop * 0.62, wind = r() * 2 * PI + loop * 14, thick = 0.09 * (0.6 + 0.4 * r()); d.copy(out).multiplyScalar(cos(a)).addScaledVector(sideways, sin(a)).addScaledVector(UP, thick * 2.2 * sin(wind)).normalize(); return [d.x, d.y, d.z, 0.42 + 0.5 * loop * loop + thick * cos(wind)]; }));
      g.setAttribute('aRand', new THREE.BufferAttribute(two, 2)); this.cloud = points(g, CLOUD_V, { uR: { value: 1 }, uYoung: { value: 1 }, uK: { value: 1 } }); this.still.add(this.cloud);
    }
    const seeds = (n: number): THREE.BufferGeometry => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute('aSeed', attr(n, 4, () => [r(), sqrt(r()), r(), r()])); return g; };
    this.flow = points(seeds(big ? 15000 : 7000), FLOW_V, { uMany: this.own.many, uHue: this.own.hue }); this.rain = points(seeds(big ? 1500 : 800), RAIN_V, {});
    { const at: number[] = [], N = 120; for (const lat of [54, 61.5, 67, 71, 74.5]) for (let o = 0; o < 8; o++) { const L = 1 / cos((lat * PI) / 180) ** 2, top = (lat * PI) / 180, q = (o / 8) * 2 * PI; for (let i = 0; i < N; i++) for (const e of [0, 1]) at.push(L, -top + (2 * top * (i + e)) / N, q); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(at.length), 3)); g.setAttribute('aL', new THREE.BufferAttribute(new Float32Array(at), 3)); this.lines = new THREE.LineSegments(g, new THREE.ShaderMaterial({ vertexShader: LINE_V, fragmentShader: LINE_F, uniforms: { ...this.field, uShow: { value: 1 }, uOpen: this.own.open }, depthTest: true, ...ADD })); }
    { const g = new THREE.BufferGeometry(), at: number[] = [], index: number[] = [], A = 60, O = 72; for (let i = 0; i <= A; i++) for (let j = 0; j <= O; j++) at.push(0.001 + (i / A) * 2.75, (j / O) * 2 * PI, 0); for (let i = 0; i < A; i++) for (let j = 0; j < O; j++) { const q = i * (O + 1) + j; index.push(q, q + 1, q + O + 1, q + 1, q + O + 2, q + O + 1); }
      g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(at), 3)); g.setIndex(index); this.wall = new THREE.Mesh(g, new THREE.ShaderMaterial({ vertexShader: WALL_V, fragmentShader: WALL_F, uniforms: { ...this.field, uShow: { value: 1 }, uPress: this.own.press }, depthTest: true, side: THREE.DoubleSide, ...ADD })); }
    const ball = new THREE.SphereGeometry(1, 160, 96); for (const km of big ? [96, 106, 118, 132, 150, 180, 220, 265, 315, 370] : [100, 118, 140, 200, 270, 350]) { const m = new THREE.Mesh(ball, new THREE.ShaderMaterial({ vertexShader: GLOW_V, fragmentShader: GLOW_F, uniforms: { ...this.field, uShow: { value: 1 }, uHigh: { value: km } }, depthTest: true, side: THREE.DoubleSide, ...ADD })); m.scale.setScalar(1 + km / 6371); m.userData.part = big ? 1 : 1.65; this.shells.push(m); }
    this.near.add(this.wall, this.lines, this.flow, this.rain, ...this.shells); this.near.traverse((o) => { o.frustumCulled = false; o.renderOrder = 4; });
    const circle = (R: number, color: string, y = false): THREE.Line<THREE.BufferGeometry, THREE.LineBasicMaterial> => { const l = new THREE.Line(new THREE.BufferGeometry().setFromPoints(Array.from({ length: 257 }, (_, i) => new THREE.Vector3(R * cos((i / 128) * PI), 0, R * sin((i / 128) * PI)))), new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0.4, depthTest: true, depthWrite: false, blending: THREE.AdditiveBlending })); l.frustumCulled = false; if (y) l.quaternion.copy(TILT); return l; };
    for (const [a, c] of [[0.387, '#b3a89c'], [0.723, '#e2c892'], [1, '#6f9fd8']] as [number, string][]) { const l = circle(a, c); this.rings.push(l); this.still.add(l); } this.high = circle(6.61, '#c9cfdb', true); this.near.add(this.high);
    for (const q of [this.flash, this.sunSpot, this.earthSpot, this.home]) { this.front.add(q); if (q !== this.flash) q.material.depthTest = false; } for (const t of Object.values(this.tags)) this.front.add(t.sprite);
    this.set(p);
  }
  set(p: Params): void {
    const way = String(p.way) as Way, c: Cloud = { speed: Number(p.speed), field: Number(p.field), way: ['south', 'turning', 'north'].includes(way) ? way : 'south' }; this.city = CITIES[String(p.city)] ? String(p.city) : 'delhi';
    this.storm = makeStorm(c); const q = CASES.find((k) => abs(Number(k.set.speed) - c.speed) < 1 && abs(Number(k.set.field) - c.field) < 0.5 && k.set.way === c.way); this.known = q?.known ?? ''; this.title = q?.title; this.old = q?.id === 'carrington'; this.missed = p.then === 'missed';
    // The city that was chosen has midnight when the storm is at its strongest.
    const here = CITIES[this.city], d = onBall(here.lat, here.lon), w = S.clone().negate().applyQuaternion(TILT.clone().invert()); this.turn0 = atan2(w.x, w.z) - atan2(d.x, d.z);
    const T = this.storm.travel, worst = clamp(atHour(this.storm, T + this.storm.worst.h), 0.5, 0.8), north = here.lat > 0, tall = upright();
    const wideEarth = 6.4 * EARTH, close = (tall ? 0.74 : 0.84) * EARTH, wideSun = tall ? 78 : 84, mid = tall ? 0.5 : 0.43;
    this.keys = [[0, 0, 1.25, 1.15, 0.12], [0.075, 0, 1.9, 1.35, 0.14], [0.145, mid, wideSun, PI / 2, 0.42], [0.28, mid, wideSun, PI / 2, 0.42], [0.342, 1, wideEarth, PI / 2 + 0.12, 0.2], [0.455, 1, wideEarth, PI / 2 + 0.3, 0.2], [max(0.5, worst - 0.09), 1, close, 2.75, north ? 0.66 : -0.62], [min(0.86, worst + 0.12), 1, close * 0.94, 3.05, north ? 0.74 : -0.7], ...(this.missed ? [[MISS - 1e-4, 1, wideEarth, PI / 2 + 0.35, 0.2], [MISS, 0, tall ? 140 : 98, 0.68, 0.7], [MISS + 0.45 * (1 - MISS), 0, tall ? 140 : 98, 0.84, 0.6], [MISS + 0.8 * (1 - MISS), 1, wideEarth * 1.25, 0.95, 0.24], [1, 1, wideEarth, 0.85, 0.2]] as Key[] : [[0.93, 1, wideEarth * 1.6, PI / 2 + 0.35, 0.2], [1, 1, wideEarth * 1.6, PI / 2 + 0.45, 0.2]] as Key[])];
    this.said = eventsOf(this.storm, this.city).map((e) => ({ at: e.hour <= 0 ? 0 : atHour(this.storm, e.hour), when: e.hour <= 0 ? 'start' : hours(e.hour), text: e.text }));
    this.stages = [{ at: 0, label: 'The flash', when: 'start' }, { at: 0.115, label: 'On its way', when: hours(hourAt(this.storm, 0.115)) }, { at: atHour(this.storm, T), label: 'It arrives', when: `after ${hours(T)}` }, { at: worst, label: this.storm.worst.dst < -30 ? 'The strongest hour' : 'The shield holds', when: `after ${hours(T + this.storm.worst.h)}` }, { at: this.missed ? 0.84 : 0.9, label: 'It calms down' }, ...(this.missed ? [{ at: MISS, label: 'The one that missed', when: 'July 2012' }] : [])];
  }
  /** What is looked at: from key to key. The scale goes evenly in its logarithm, the place in step with it, so that the eye flies towards one fixed point. */
  private look(at: number): { x: number; unit: number; yaw: number; pitch: number } {
    const K = this.keys; let i = 0; while (i < K.length - 2 && K[i + 1][0] <= at) i++; const a = K[i], b = K[i + 1], u = ease(clamp((at - a[0]) / (b[0] - a[0]))), unit = exp(log(a[2]) + (log(b[2]) - log(a[2])) * u);
    const w = a[1] === b[1] ? 0 : abs(b[2] - a[2]) < 1e-12 ? u : (unit - a[2]) / (b[2] - a[2]); return { x: (a[1] + (b[1] - a[1]) * w) * FAR, unit, yaw: a[3] + (b[3] - a[3]) * u, pitch: a[4] + (b[4] - a[4]) * u };
  }

  shape(at: number): { h: number; color: string } {
    const h = hourAt(this.storm, at), m = this.storm.at(h - this.storm.travel); if (h < this.storm.travel - 0.2) { const k = exp(-((h - 0.12) ** 2) / 0.05); return { h: 0.05 + 0.5 * k, color: `rgb(${Math.round(150 + 105 * k)} ${Math.round(140 + 60 * k)} ${Math.round(130 - 20 * k)})` }; }
    const x = clamp(-m.dst / 700) ** 0.6, c = [[96, 190, 140], [230, 200, 90], [255, 110, 70]], q = x < 0.5 ? [c[0], c[1], x * 2] as const : [c[1], c[2], x * 2 - 1] as const; return { h: 0.06 + 0.94 * x, color: `rgb(${[0, 1, 2].map((i) => Math.round(q[0][i] + (q[1][i] - q[0][i]) * (q[2] as number))).join(' ')})` };
  }

  update(at: number, dt: number, f: Frame, v: ShowView): void {
    const s = this.storm, hour = hourAt(s, at), h = hour - s.travel, m = s.at(h), l = this.look(at), unit = v.k / l.unit, zero = this.group.position, px = f.pixel * f.dpr, eye = new THREE.Vector3();
    this.still.scale.setScalar(1 / v.k); this.still.position.copy(zero).multiplyScalar(-1 / v.k); const place = (z: number): THREE.Vector3 => new THREE.Vector3(zero.x, zero.y, zero.z + (l.x - z) * unit); // z: half widths of the Sun towards Earth
    const sunAt = place(0), earthAt = place(FAR), sunPx = unit / sunAt.length() / px, earthR = EARTH * unit, earthPx = earthR / earthAt.length() / px, up = UP.clone().applyQuaternion(v.camera.quaternion);
    // The Sun, the flash on it, the cloud
    const there = this.missed && at >= MISS ? 1 : smooth(0.15, 0.4, l.x / FAR); /* Earth has a name when the picture is about it */ this.sun.group.visible = sunPx > 5; if (this.sun.group.visible) { const k = unit / SUN_R; this.sun.update(SUN, { pos: sunAt, k, dist: sunAt.length() / k }, f, { color: starColor(5772), spin: 0 }); }
    const put = (d: Dots, p: THREE.Vector3, size: number, col: [number, number, number], b: number): void => { d.visible = b > 0.002; if (!d.visible) return; d.position.copy(p); d.material.uniforms.uSize.value = size * f.dpr; (d.material.uniforms.uCol.value as THREE.Vector3).set(...col).multiplyScalar(b); };
    const burst = hour <= 0 ? 0 : this.old ? smooth(0, 0.03, hour) * exp(-((hour / 0.055) ** 2)) * 1.5 /* Carrington's was gone after five minutes */ : smooth(0, 0.06, hour) * exp(-hour / 0.42); this.dark.visible = sunPx > 25; if (this.dark.visible) { this.dark.position.copy(sunAt); this.dark.scale.setScalar(unit); (this.dark.material.uniforms.uCam.value as THREE.Vector3).copy(sunAt).divideScalar(-unit); this.dark.material.uniforms.uShow.value = smooth(25, 70, sunPx); } put(this.flash, sunAt.clone().addScaledVector(SITE, unit * 1.0), clamp(sunPx * 3.4, 20, min(620, (0.9 * f.height * v.camera.aspect) / f.dpr)), [1, 0.93, 0.82], burst * 1.7 * smooth(3, 12, sunPx));
    put(this.sunSpot, sunAt, 46, [1, 0.86, 0.62], 3.2 * (1 - smooth(5, 11, sunPx)) * (1 - smooth(8, 40, earthPx))); put(this.earthSpot, earthAt, 20, [0.5, 0.72, 1], 1.3 * (1 - smooth(1.5, 6, earthPx)) * there);
    const two = this.missed && at >= MISS, R = placeOf(two ? SECOND : s.cloud, two ? second(at) : hour).km / SUN_KM, c = this.cloud.material.uniforms; this.cloud.rotation.y = two ? ASIDE : 0; const seen = l.x > 0.6 * FAR ? smooth(0.05, 2, l.unit) : 1; this.cloud.visible = seen > 0.01 && hour > 0.05; if (this.cloud.visible) { this.cloud.position.copy(sunAt); this.cloud.scale.setScalar(unit); c.uR.value = 1 + (R - 1) * smooth(0.04, 0.16, hour); c.uYoung.value = 1 - smooth(4, 40, l.unit); c.uShow.value = seen; }
    const F = this.field; F.uPx.value = f.pixel; this.cloud.material.uniforms.uK.value = unit; F.uTime.value = f.time;
    const mid = smooth(15, 45, l.unit); this.rings.forEach((q, i) => { const on = i === 2 ? smooth(1.2, 9, l.unit) : mid; /* Earth's own path leads the eye to it */ q.visible = on > 0.01; q.position.copy(sunAt); q.scale.setScalar(FAR * unit); q.material.opacity = 0.42 * on; });
    // Earth, its shield, the lights
    const here = CITIES[this.city], turn = this.turn0 + (2 * PI * (h - s.worst.h)) / 23.934, spin = new THREE.Quaternion().setFromAxisAngle(UP, turn), world = (lat: number, lon: number): THREE.Vector3 => onBall(lat, lon).applyQuaternion(spin).applyQuaternion(TILT);
    if (this.began < 0) this.began = f.time; const warm = f.time - this.began < 4; // drawn unseen at first: getting them ready would stop the picture in the middle of the flight
    this.earth.group.visible = warm || earthPx > 0.5; if (this.earth.group.visible) this.earth.update(this.body, { pos: earthAt, k: 1, dist: earthAt.length() }, earthR, this.weather, 1, { ...f, time: 0 }, turn);
    if (this.old) for (const o of this.earth.group.children) { const life = ((o as THREE.Mesh).material as Mat | undefined)?.uniforms?.uLife; if (life) life.value = 0; } // no electric light on the night side in 1859
    const show = smooth(0.15, 3.5, earthPx); /* small as it is: the flight to Earth never crosses an empty picture */ this.near.visible = warm || show > 0.01; if (this.near.visible) {
      this.near.position.copy(earthAt); this.near.scale.setScalar(earthR); F.uK.value = earthR;
      const M = F.uM.value.copy(world(POLE.lat, POLE.lon)); F.uE1.value.copy(S).addScaledVector(M, -S.dot(M)).normalize(); F.uE2.value.crossVectors(M, F.uE1.value); F.uU.value.copy(M).addScaledVector(S, -S.dot(M)).normalize(); F.uW.value.crossVectors(S, F.uU.value); F.uR0.value = m.r0; F.uFlare.value = m.flare; F.uEdge.value = ((m.edge + offset(this.city)) * PI) / 180; F.uPower.value = clamp(m.power, 0, 1.15); F.uWide.value = (wide(m) * PI) / 180;
      const far = 1 - smooth(35, 120, earthPx), w = m.wind, busy = w.part === 'before' || w.part === 'after' ? 0 : 1; F.uShow.value = show; this.own.open.value += (smooth(2, 12, max(0, -w.bz)) - this.own.open.value) * (1 - exp(-dt * 3)); this.own.press.value = smooth(3, 25, w.press); this.own.many.value = clamp(0.16 + w.dense / 26, 0, 1); this.own.hue.value.set(0.34, 0.5, 0.95).lerp(new THREE.Vector3(1.05, 0.58, 0.28), this.own.press.value * 0.4 + 0.6 * busy).multiplyScalar(0.55 * far);
      // Only while time runs on the ribbon does the gas stream; its pace follows the wind
      this.flowClock += dt * 0.085 * (w.speed / WIND) * (abs(hour - this.lastHour) > 1e-9 ? 1 : 0.35); F.uClock.value = this.flowClock; for (const q of [this.wall, this.lines] as { material: Mat }[]) q.material.uniforms.uShow.value = show * far; this.flow.material.uniforms.uShow.value = show * far; this.rain.material.uniforms.uShow.value = show * (0.16 + 0.84 * far);
      for (const q of this.shells) q.material.uniforms.uShow.value = show * q.userData.part; this.high.visible = !this.old; this.high.material.opacity = 0.5 * show * far * smooth(6, 14, earthPx);
    }
    this.lastHour = hour;
    // Words in the picture
    const T = this.tags, dot = world(here.lat, here.lon), cityAt = earthAt.clone().addScaledVector(dot, earthR * 1.004), faces = smooth(0.05, 0.25, dot.dot(cityAt.clone().normalize().negate())), town = faces * smooth(60, 120, earthPx); put(this.home, cityAt, 11, [1, 1, 1], town * 1.2); T.city.put(here.name, cityAt.clone().addScaledVector(up, 0), eye, px, town);
    T.sun.put('The Sun', sunAt.clone().addScaledVector(up, 16 * px * sunAt.length()), eye, px, mid * (1 - smooth(6, 20, sunPx))); T.earth.put('Earth', earthAt.clone().addScaledVector(up, 16 * px * earthAt.length()), eye, px, there * (1 - smooth(1.5, 6, earthPx)));
    const satAt = earthAt.clone().addScaledVector(new THREE.Vector3(0.35, 0, 0.93).normalize().applyQuaternion(TILT), earthR * 6.61); T.sat.put('TV satellites', satAt, eye, px, this.near.visible && !this.old ? 0.8 * show * smooth(9, 16, earthPx) * (1 - smooth(35, 60, earthPx)) : 0);
    const c0 = Math.cos(0.5), out = m.r0 * (2 / (1.0001 + c0)) ** m.flare * earthR, edgeAt = earthAt.clone().addScaledVector(S, out * c0).addScaledVector(F.uU.value as THREE.Vector3, -out * Math.sin(0.5)); const half = f.height / f.dpr / 2, on = (p: THREE.Vector3): THREE.Vector3 => { const q = p.clone().project(v.camera); return new THREE.Vector3(q.x * half * v.camera.aspect, q.y * half, 0); }, e0 = on(earthAt), e1 = on(edgeAt), long = 172, side = half * v.camera.aspect; // not across Earth, and not over the edge of the screen
    const off = Math.hypot(clamp(e0.x, e1.x, e1.x + long) - e0.x, e1.y - e0.y) * f.dpr; T.edge.put('The edge of Earth’s shield', edgeAt, eye, px, this.near.visible ? 0.8 * show * smooth(9, 16, earthPx) * (1 - smooth(35, 60, earthPx)) * smooth(2.6, 3.4, off / earthPx) * smooth(4, 24, side - e1.x - long) * smooth(4, 24, side + e1.x) : 0);
  }

  words(at: number): ReturnType<ShowRun['words']> {
    if (this.missed && at >= MISS) { const t = second(at), q = placeOf(SECOND, t); return { clock: `July 2012, ${hours(t)} after it left the Sun`, now: 'This cloud crossed Earth’s path where Earth was not. One week earlier it would have struck.', sure: 'measured', basis: 'A probe that stood in its way measured it. Its path between is worked out', facts: [{ label: 'The cloud', value: `${plain(q.km / 1e6, 2)} million km from the Sun`, note: 'It passed the distance of Earth after 18.6 hours.' }, { label: 'Earth', value: 'a quiet day', note: 'The cloud flew off to the other side of the Sun, 121° ahead of Earth.' }] }; }
    const s = this.storm, hour = hourAt(s, at), h = hour - s.travel, m = s.at(h), c = CITIES[this.city], q = seen(s, this.city, m); let now: string;
    if (hour < 0.14) now = 'A knot of magnetism on the Sun snaps. The flash needs 8 minutes to reach Earth; the cloud it throws out takes much longer.';
    else if (h < -1.9) now = hour < 1.2 ? 'A billion tons of hot gas fly off, with a magnetic field of their own.' : `The cloud is on its way. ${s.cloud.speed > WIND + 100 ? 'The thin wind of the Sun brakes it.' : 'It swims along in the wind of the Sun.'}`;
    else if (h < 0) now = 'Earth’s magnetic field is a shield: the wind of the Sun flows round it. In a few hours the cloud will be here.';
    else if (m.wind.part === 'front') now = 'The front is here. The piled-up gas pushes the shield in from the day side.';
    else if (m.wind.part === 'cloud' && m.wind.bz > 2) now = 'The cloud’s magnetism points the same way as Earth’s. The two do not join, and almost nothing gets in.';
    else if (m.wind.part === 'cloud' && m.wind.bz < -2) now = `The cloud’s magnetism points against Earth’s: the two join, and the shield opens. Fast particles rain down along the field and light the air. ${q.sight === 'overhead' ? `The lights stand over ${c.name}.` : q.sight === 'green' || q.sight === 'red' ? `They can be seen from ${c.name}.` : ''}`.trim();
    else if (m.wind.part === 'cloud') now = 'The cloud’s magnetism is turning. The way it points decides everything.'; else now = 'The cloud has passed. The ring of current round Earth fades, and the lights draw back towards the poles.';
    const clockNow = this.old && hour < 0.11 ? `11:${18 + Math.floor(hour * 60)} in Greenwich, 1 September 1859` : hour < 1 ? `${hours(hour)} after the flash` : h < -0.05 ? `${hours(-h)} before it arrives` : `${hours(max(0, h))} after it arrived`;
    return { clock: clockNow, now, sure: 'predicted', basis: h < -1.9 ? 'Worked out with a rule fitted to measured clouds' : `Worked out with formulas fitted to measured storms${beyond(s, m) ? '. This one goes beyond what they were fitted to' : ''}`, facts: factsAt(s, hour, this.city, this.known) };
  }
  events(at: number): { when: string; text: string }[] { return this.said.filter((e) => e.at <= at + 1e-6).slice(-5).map(({ when, text }) => ({ when, text })); }
  camera(at: number): ReturnType<ShowRun['camera']> { const l = this.look(at); return { dist: fit(NEAR, 1.5), min: 1.6, max: 60, yaw: l.yaw, pitch: l.pitch }; }
  sky(): number { return 0.55; }
  dispose(): void { this.sun.dispose(); this.earth.dispose(); for (const t of Object.values(this.tags)) t.dispose(); this.still.traverse((o) => { const m = o as THREE.Mesh; if (m.geometry && !this.earth.group.getObjectById(o.id)) { m.geometry.dispose(); (m.material as THREE.Material | undefined)?.dispose(); } }); this.group.removeFromParent(); }
}
// A second cloud, for the film of 1859: that of July 2012, on the last piece of the ribbon. It took 18.6 hours to Earth's distance and left 121 degrees ahead of Earth (the probe that met it stood there).
const MISS = 0.93, SECOND: Cloud = { speed: 3500, field: 104, way: 'south' }, ASIDE = (121 * PI) / 180, second = (at: number): number => ((at - MISS) / (1 - MISS)) * 60; // hours since it left
const SUN: StarState = { age: 4.6e9, phase: 'main', mass: 1, R: 1, L: 1, T: 5772, core: 0, wind: 0 };

const CASES: { id: string; label: string; title: string; known: string; set: Params }[] = [
  { id: 'may2024', label: 'May 2024', title: 'The storm of May 2024', known: 'Earth’s field fell by about 410 nT on 11 May 2024. Cameras in Ladakh, India, caught a red glow in the north. In truth at least four clouds came one after another; here they are drawn as one.', set: { speed: 1350, field: 50, way: 'south' } },
  { id: 'carrington', label: '1859', title: 'The storm of 1859', known: 'The cloud took 17.6 hours. How strong the storm was is worked out from old records: somewhere between 770 and 1,090 nT. Nobody measured the cloud: its speed and magnetism are chosen to fit.', set: { speed: 3700, field: 72, way: 'south' } },
  { id: 'quebec', label: 'March 1989', title: 'The storm that switched off Quebec', known: 'Earth’s field fell by 589 nT. Quebec lost its electricity within 90 seconds, for nine hours. Nobody measured the cloud: its speed and magnetism are chosen to fit.', set: { speed: 1050, field: 88, way: 'south' } },
  { id: 'missed', label: 'The one that missed', title: 'The cloud that missed us in 2012', known: 'In July 2012 it flew off to where Earth was not, and met a probe after 19 hours. Had it hit Earth: about 500 nT, at the very worst 1,182. Here it is set for the worst.', set: { speed: 3000, field: 104, way: 'south' } },
  { id: 'usual', label: 'A usual one', title: 'A usual cloud', known: '', set: { speed: 500, field: 12, way: 'turning' } },
];
export const storm: Show = {
  id: 'storm', title: 'A storm from the Sun', line: 'The Sun throws a cloud at Earth. The shield bends, and the sky lights up. Turn the cloud’s magnetism round and see what changes.',
  needs: [
    { id: 'speed', label: 'Speed when it leaves the Sun', kind: 'range', min: 400, max: 4000, value: 1350, unit: 'km/s', log: true },
    { id: 'field', label: 'Its magnetism at Earth (a calm day: 5)', kind: 'range', min: 5, max: 120, value: 50, unit: 'nT', log: true },
    { id: 'way', label: 'Which way that points', kind: 'choice', value: 'south', options: [{ value: 'south', label: 'Against Earth’s' }, { value: 'turning', label: 'Turning' }, { value: 'north', label: 'Along with it' }] },
    { id: 'city', label: 'Look up from', kind: 'choice', value: 'delhi', options: Object.entries(CITIES).map(([value, c]) => ({ value, label: c.name })) },
  ],
  presets: CASES.map(({ id, label, set }) => ({ id, label, set })),
  open: async (p, big) => new StormRun(p, big),
};
