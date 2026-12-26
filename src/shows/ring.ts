// A moon comes too close, breaks up and becomes a ring. Numbers and paths: physics/ring.ts. Show units: the planet's radius; its axis is y, the ring lies flat.
// Real: sizes and distances, the line, every piece's own path from the moment it leaves, how the arcs wind up. Made up: the look of the breaking, how quickly bumps calm the pieces, the light.
// When the pieces need many turns to spread (a small moon), they are shown circling slower than they do; how they move past each other stays right.
import * as THREE from 'three';
import type { Params } from '../physics/experiments';
import type { Body, Frame } from '../types';
import { BINS, BREAK, CALM, FROM, MOONS, PIECE, PLANETS, TO, clockAt, eventsOf, factsAt, gatheredAt, longAt, makeFate, makePieces, nowAt, piecesAt, quantile, rest, sinkAt, widerAt } from '../physics/ring';
import type { Fate, Pieces } from '../physics/ring';
import { NOISE } from '../scene/noise';
import { PlanetView, tex } from '../scene/planets';
import type { Weather } from '../scene/planets';
import { Tag } from '../scene/tag';
import { fit, upright } from '../screen';
import type { Show, ShowRun, ShowStage, ShowView } from './show';

const { min, max, PI, exp, log, sin, cos, cbrt } = Math;
const clamp = (x: number, a = 0, b = 1): number => min(b, max(a, x));
const smooth = (a: number, b: number, x: number): number => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const SHADE = `uniform vec3 uSun; float shade(vec3 p){ float along = dot(p, uSun); return along > 0. ? 1. : smoothstep(.975, 1.02, length(p - uSun * along)); }`;
const DENSE = `uniform sampler2D uRings; uniform vec4 uBand; uniform float uLine; float h1(float x){ return fract(sin(x * 127.1) * 43758.5453); } float n1(float x){ float i = floor(x), f = fract(x); f = f * f * (3. - 2. * f); return mix(h1(i), h1(i + 1.), f); }
/* how thickly the ring lies at r planet radii. uBand: planet radius / distance of the moon, how much wider it has grown, how much is there, how much of the outer part has gathered */
float dense(float r){ float x = r * uBand.x, q = 1. + (x - 1.) / uBand.y, u = (q - ${FROM.toFixed(2)}) / ${(TO - FROM).toFixed(2)}; if (u < 0. || u > 1.) return 0.; float d = texture2D(uRings, vec2(u, .5)).r / uBand.y; float fine = .62 + .5 * n1(q * 60.) * n1(q * 23. + 7.) + .34 * (n1(q * 420.) - .5) + .22 * (n1(q * 1500.) - .5); float gap = smoothstep(.0, .05, abs(n1(q * 9. + 3.) - .33)); d *= max(0., fine) * (.16 + .84 * gap) * (.62 + .60 * n1(q * 14. + 21.)); d *= 1. - uBand.w * smoothstep(uLine * .985, uLine * 1.02, r); return (1. - exp(-d)) * uBand.z; }`;
const BIT_V = `attribute vec4 aPath; attribute vec4 aLeft; attribute float aChance; uniform float uT, uTurn, uSettle, uD, uR, uWide, uLiquid, uGather, uNew, uNewAt, uScale, uMoon, uPx, uK, uLast, uHot, uShow, uEnd; uniform vec3 uTint; varying vec3 vC; varying float vA; varying float vS; varying float vH; ${SHADE}
void main(){ float a = aPath.x, near = step(aPath.y, 0.), e0 = abs(aPath.y), t = uT - aPath.w; gl_Position = vec4(2., 2., 2., 1.); vA = 0.; vS = 1.; vH = aChance; vC = vec3(0.); gl_PointSize = 1.; if (t <= 0. || uT > aLeft.x) return;
  float calm = a * (1. - e0 * e0), k = t / uSettle, ee = exp(-k), e = e0 * ee, at = calm + (a - calm) * ee * ee, nc = pow(calm, -1.5), M = near * 3.14159265 + nc * t - (nc - pow(a, -1.5)) * uSettle * .5 * (1. - ee * ee); M = mod(M, 6.28318531);
  float E = M + e * sin(M); for (int i = 0; i < 5; i++) E -= (E - e * sin(E) - M) / (1. - e * cos(E)); float nu = 2. * atan(sqrt((1. + e) / (1. - e)) * tan(E * .5)), r = at * (1. - e * cos(E)), turn = aPath.z + nu - uT + uTurn; r = 1. + (r - 1.) * uWide; if (r < uR * 1.004) return;
  float out1 = step(uLiquid, calm), join = out1 * smoothstep(aChance * .8, aChance * .8 + .2, uGather); r = mix(r, uNew, join * .8); float y = aLeft.y * cos(aPath.z + nu - aPath.w) * exp(-k * 1.4) + (aChance - .5) * .0016 * r;
  vec3 p = vec3(cos(turn) * r, y, -sin(turn) * r) * uD; vec4 m = modelViewMatrix * vec4(p, 1.); gl_Position = projectionMatrix * m; float s = uMoon * (.010 + .085 * aLeft.w) * uK * 2. / max(-m.z, 1e-5) / uPx; gl_PointSize = clamp(s, uScale * 1.15, 90.); vS = s / uScale;
  float hot = uHot * smoothstep(.25, .95, aPath.w / uLast) * exp(-t / (uSettle * 1.1)) * (.35 + .65 * aChance), sh = shade(p); vC = uTint * (.55 + .5 * aLeft.z) * (.03 + .97 * sh) + vec3(1.9, .55, .12) * hot; vA = (1. - join) * uShow * min(1., .58 + s / uScale * .4) * (1. - smoothstep(.98, 1., uT / aLeft.x)); }`;
const BIT_F = `${NOISE} varying vec3 vC; varying float vA; varying float vS; varying float vH; uniform vec3 uEye;
void main(){ if (vA < .004) discard; vec2 q = (gl_PointCoord - .5) * 2.; float big = smoothstep(2.5, 6., vS), lit = 1.; if (big > 0.) { float w = vH * 6.28; q = mat2(cos(w), sin(w), -sin(w), cos(w)) * q; q *= vec2(1.05, 1.05 + .75 * fract(vH * 37.)); vec2 u = normalize(q + 1e-5); q *= 1. + .55 * n3(vec3(u * 1.7, vH * 90.)) * big; float s = length(q); vec3 n = vec3(q, sqrt(max(0., 1. - s * s))), c = floor(vec3(q * 2.6, vH * 50.) + n3(vec3(q * 2.2, vH * 70.)) * 1.6); n = normalize(n + (vec3(h31(c), h31(c + 7.), h31(c + 13.)) - .5) * .95); vec3 e = vec3(uEye.xy * vec2(1., -1.), uEye.z); e.xy = mat2(cos(w), sin(w), -sin(w), cos(w)) * e.xy; lit = mix(1., (.05 + 1.2 * max(0., dot(n, e))) * (.65 + .6 * n3(vec3(q * 6., vH * 30.))), big); } float r = length(q); gl_FragColor = vec4(vC * lit, vA * smoothstep(1., mix(.45, .8, big), r)); }`;
const FLAT_V = `varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`;
const RING_F = `varying vec3 vP; uniform vec3 uTint; ${SHADE} ${DENSE} void main(){ float d = dense(length(vP.xz)); if (d < .003) discard; gl_FragColor = vec4(uTint * (.28 + .48 * d) * (.02 + .98 * shade(vP)) * .92, d); }`;
const DIM_F = `${NOISE} varying vec3 vP; uniform vec3 uSun; uniform float uNear; ${DENSE} void main(){ float t = -vP.y / (abs(uSun.y) < 1e-3 ? 1e-3 : uSun.y), d = 0.; if (t > 0. && uBand.z > 0.) { vec3 q = vP + uSun * t; d = dense(length(q.xz)) * smoothstep(0., .1, dot(vP, uSun)) * .8; }
  if (uNear > 0.) { float rough = fbm(vP * 34. + fbm(vP * 60.)) * .55 + fbm(vP * 240.) * .45, pit = 0.; vec3 c = vP * 70.; vec3 i = floor(c), f = fract(c) - .5; float s = h31(i); pit = smoothstep(.75, 1., s) * smoothstep(.36, .30, length(f)) * smoothstep(.12, .3, length(f - uSun * .1)); d = max(d, uNear * clamp((.56 - rough) * 2.1 + pit * .25, 0., .62)); } gl_FragColor = vec4(.05, .01, 0., d); }`;
const MOON_V = `${NOISE} uniform float uRough, uLong, uCut; varying vec3 vN, vL, vP; varying vec2 vUv;
float bump(vec3 n){ return 1. + uRough * ((fbm(n * 2.1 + 3.) - .5) * 1.5 + (fbm(n * 6.) - .5) * .55) + uCut * (fbm(n * 3.4 + 9.) - .5) * .75; } vec3 put(vec3 n){ vec3 p = n * bump(n); p.x *= uLong; p.yz /= sqrt(uLong); return p; }
void main(){ vUv = uv; vec3 n = normalize(position), a = normalize(cross(n, abs(n.y) > .9 ? vec3(1., 0., 0.) : vec3(0., 1., 0.))), b = cross(n, a), p = put(n); vec3 q = cross(put(normalize(n + a * .02)) - p, put(normalize(n + b * .02)) - p); vN = normalize(mat3(modelMatrix) * (dot(q, n) < 0. ? -q : q)); vL = n; vec4 w = modelMatrix * vec4(p, 1.); vP = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`;
const MOON_F = `${NOISE} uniform sampler2D uMap; uniform vec3 uSun, uTint; uniform float uCrack, uHot, uRough, uPlain; varying vec3 vN, vL, vP; varying vec2 vUv;
void main(){ float mu = dot(normalize(vN), uSun); vec3 g = mix(texture2D(uMap, vUv).rgb, vec3(.34 + .16 * fbm(vL * 2.4 + 5.) + .1 * smoothstep(-.1, -.5, vL.y)), uPlain) * uTint; float fine = fbm(vL * 18.) * .6 + fbm(vL * 55.) * .4; g *= .72 + .56 * fine; g = mix(g, uTint * .2 * (.6 + .8 * fine), clamp(uRough * 3., 0., .8)); float w = abs(fbm(vL * 4.6 + 2.) - .5) * 9.; float open = uCrack * (1. - smoothstep(0., .10 + .75 * uCrack, w)); g *= 1. - open * .75; vec3 col = g * (max(mu, 0.) * 1.45 + .012); col += vec3(2.4, .62, .12) * open * uHot * (1. - smoothstep(0., .5, w)) * .9; gl_FragColor = vec4(col, 1.); }`;
type Mat = THREE.ShaderMaterial;
const SPAN = BREAK * 0.72;

class RingRun implements ShowRun {
  readonly group = new THREE.Group(); readonly seconds = 78; stages: ShowStage[] = []; bloom = 0.3; title?: string;
  private f!: Fate; private q!: Pieces; private said: { at: number; when: string; text: string }[] = []; private planet: PlanetView | null = null; private body!: Body; private readonly weather: Weather = { sun: new THREE.Vector3(1, 0, 0), light: [1.2, 1.17, 1.12], frost: 0, scorch: 0, heat: 0, dark: 0 };
  private readonly still = new THREE.Group(); private readonly round = new THREE.Group(); private readonly front = new THREE.Group(); private readonly sun = new THREE.Vector3(1, 0, 0); private readonly rings: THREE.DataTexture;
  private readonly bits: THREE.Points<THREE.BufferGeometry, Mat>; private readonly sheet: THREE.Mesh<THREE.BufferGeometry, Mat>; private readonly dim: THREE.Mesh<THREE.BufferGeometry, Mat>; private readonly moon: THREE.Mesh<THREE.BufferGeometry, Mat>; private readonly young: THREE.Mesh<THREE.BufferGeometry, Mat>;
  private readonly line: THREE.Line<THREE.BufferGeometry, THREE.LineBasicMaterial>; private readonly tags = [new Tag('#ffb48c'), new Tag('#ffffff'), new Tag('#ffffff')]; private readonly count: number; private outer = 3;

  constructor(p: Params, private readonly big: boolean) {
    this.count = big ? 90_000 : 36_000; this.group.add(this.still); this.still.add(this.round, this.front); this.front.renderOrder = 9; const sun = { value: this.sun }, dense = { uRings: { value: null as THREE.Texture | null }, uBand: { value: new THREE.Vector4(1, 1, 0, 0) }, uLine: { value: 9 } };
    this.rings = new THREE.DataTexture(new Float32Array(BINS), BINS, 1, THREE.RedFormat, THREE.FloatType); dense.uRings.value = this.rings; const U = (o: Record<string, number>): Record<string, THREE.IUniform> => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, { value: v }]));
    this.bits = new THREE.Points(new THREE.BufferGeometry(), new THREE.ShaderMaterial({ vertexShader: BIT_V, fragmentShader: BIT_F, transparent: true, depthWrite: false, uniforms: { uSun: sun, uEye: { value: new THREE.Vector3() }, uTint: { value: new THREE.Vector3() }, ...U({ uT: 0, uTurn: 0, uSettle: 1, uD: 1, uR: 1, uWide: 1, uLiquid: 9, uGather: 0, uNew: 1, uNewAt: 0, uScale: 1, uMoon: 1, uPx: 1, uK: 1, uLast: 1, uHot: 0, uShow: 1, uEnd: 1 }) } })); this.bits.renderOrder = 4;
    this.sheet = new THREE.Mesh(new THREE.RingGeometry(1, 9, 256, 1).rotateX(-PI / 2), new THREE.ShaderMaterial({ vertexShader: FLAT_V, fragmentShader: RING_F, transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uSun: sun, uTint: { value: new THREE.Vector3() }, ...dense } })); this.sheet.renderOrder = 3;
    this.dim = new THREE.Mesh(new THREE.SphereGeometry(1.0015, 128, 96), new THREE.ShaderMaterial({ vertexShader: FLAT_V, fragmentShader: DIM_F, transparent: true, depthWrite: false, uniforms: { uSun: sun, uNear: { value: 0 }, ...dense } })); this.dim.renderOrder = 2;
    const ball = (): THREE.Mesh<THREE.BufferGeometry, Mat> => { const m = new THREE.Mesh(new THREE.SphereGeometry(1, big ? 160 : 96, big ? 112 : 64), new THREE.ShaderMaterial({ vertexShader: MOON_V, fragmentShader: MOON_F, transparent: true, uniforms: { uMap: { value: tex('moon') }, uSun: sun, uTint: { value: new THREE.Vector3(1, 1, 1) }, ...U({ uRough: 0, uLong: 1, uCut: 0, uCrack: 0, uHot: 0, uPlain: 0 }) } })); m.renderOrder = 1; return m; };
    this.moon = ball(); this.young = ball(); this.line = new THREE.Line(new THREE.BufferGeometry().setFromPoints(Array.from({ length: 257 }, (_, i) => new THREE.Vector3(cos((i / 128) * PI), 0, sin((i / 128) * PI)))), new THREE.LineBasicMaterial({ color: '#ff9a68', transparent: true, depthWrite: false }));
    this.round.add(this.bits, this.sheet, this.dim, this.moon, this.young, this.line); this.round.traverse((o) => { o.frustumCulled = false; }); for (const t of this.tags) this.front.add(t.sprite); this.set(p);
  }
  set(p: Params): void {
    const planet = PLANETS.find((x) => x.id === p.planet) ?? PLANETS[0], moon = MOONS.find((x) => x.id === p.moon) ?? MOONS[0], was = this.f?.p.id; this.f = makeFate(planet, moon, Number(p.near)); const f = this.f; this.q = makePieces(f, this.count); this.said = eventsOf(f, this.q);
    if (was !== planet.id) { if (this.planet) { this.round.parent!.remove(this.planet.group); this.planet.dispose(); } this.body = { id: planet.id, name: planet.name, kind: planet.id === 'jupiter' || planet.id === 'neptune' ? 'gas' : 'rock', look: planet.look, color: planet.color, m: 1e-6, r: 1, pos: [0, 0, 0], vel: [0, 0, 0] } as unknown as Body; this.planet = new PlanetView(this.body, this.big); this.planet.group.quaternion.identity(); this.planet.group.traverse((o) => { if (o instanceof THREE.Mesh) o.renderOrder = 0; }); this.still.add(this.planet.group); }
    const d = this.q.data, n = this.q.n, a = new Float32Array(n * 4), b = new Float32Array(n * 4), c = new Float32Array(n); for (let i = 0; i < n; i++) { const o = i * PIECE; a.set([d[o], d[o + 1], d[o + 2], d[o + 3]], i * 4); b.set([d[o + 4], d[o + 5], (d[o + 6] / PI) % 1, d[o + 7]], i * 4); c[i] = d[o + 8]; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute('aPath', new THREE.BufferAttribute(a, 4)); g.setAttribute('aLeft', new THREE.BufferAttribute(b, 4)); g.setAttribute('aChance', new THREE.BufferAttribute(c, 1)); this.bits.geometry.dispose(); this.bits.geometry = g;
    { const v = this.rings.image.data as Float32Array, top = max(...this.q.rings, 1e-9); for (let i = 0; i < BINS; i++) { let s = 0, w = 0; for (let j = -3; j <= 3; j++) { const k = i + j; if (k < 0 || k >= BINS) continue; const h = exp(-j * j / 3); s += this.q.rings[k] * h; w += h; } v[i] = (s / w / top) * 3.2; } this.rings.needsUpdate = true; }
    const far = f.d / f.p.r, wide = widerAt(f, 1), edge = far * (1 + (quantile(this.q, 0.97) - 1) * (this.q.beyond > 0.03 ? 1 : wide)); this.outer = f.breaks ? max(1.35, edge, this.q.beyond > 0.03 ? this.fresh() * 1.05 : 0) : far * 1.05; const yaw = this.yawAt(0.26); this.sun.set(sin(yaw - 0.55), 0.36, cos(yaw - 0.55)).normalize(); this.weather.sun = this.sun;
    this.stages = f.breaks ? [{ at: 0, label: 'It comes closer' }, { at: BREAK, label: 'It breaks' }, { at: 0.42, label: 'The arcs wind up' }, { at: CALM, label: 'A ring' }, ...(this.q.beyond > 0.03 ? [{ at: 0.8, label: 'A new moon' }] : [{ at: 0.86, label: 'It spreads' }])] : [{ at: 0, label: 'It comes closer' }, { at: BREAK, label: 'It holds' }];
  }
  /** Where the new moon gathers, planet radii: it keeps the turning of what it is made of. */
  private fresh(): number { return max(this.f.liquid * 1.02, this.q.meet * this.f.d) / this.f.p.r; }
  private clock(at: number): number { return this.f.breaks ? piecesAt(this.f, at) : max(0, at - BREAK) ** 1.6 * 2 * PI * 7; }
  /** The direction of the moon, or where it would be. */
  private turnAt(at: number): number { const slow = this.f.breaks ? min(1, 8 / this.f.turns) : 1; return this.clock(at) * slow - (at < BREAK ? 1.15 * (1 - at / BREAK) ** 1.6 : 0); }
  private yawAt(at: number): number { const a = this.turnAt(at); return PI / 2 + a - 0.72; }

  shape(at: number): { h: number; color: string } { const f = this.f; if (!f.breaks) return { h: 0.2 + 0.2 * smooth(0, BREAK, at), color: 'rgb(150 170 210)' }; const x = at < BREAK ? 0.16 + 0.2 * (at / BREAK) ** 2 : at < CALM ? 0.36 + 0.54 * exp(-(((at - 0.33) / 0.1) ** 2)) : 0.36 - 0.12 * smooth(CALM, 1, at), hot = at < BREAK ? 0 : exp(-(((at - 0.33) / 0.13) ** 2)); return { h: x, color: `rgb(${Math.round(160 + 95 * hot)} ${Math.round(172 - 10 * hot)} ${Math.round(205 - 90 * hot)})` }; }

  update(at: number, _dt: number, f: Frame, v: ShowView): void {
    const F = this.f, zero = this.group.position, eye = new THREE.Vector3(), px = f.pixel * f.dpr, k = v.k, R = F.p.r, far = F.d / R, T = this.clock(at), turn = this.turnAt(at); this.still.scale.setScalar(1 / k); this.still.position.copy(zero).multiplyScalar(-1 / k); const c = zero.clone();
    this.planet!.update(this.body, { pos: c, k: 1, dist: c.length() }, k, this.weather, 1, { ...f, time: 0 }, turn * 0.25 + 0.4); this.round.position.copy(c); this.round.scale.setScalar(k);
    const u = this.bits.material.uniforms, wide = widerAt(F, at), gather = F.breaks && this.q.beyond > 0.03 ? gatheredAt(at) : 0, fresh = this.fresh() / far, on = F.breaks ? smooth(CALM - 0.13, CALM + 0.05, at) : 0; this.bits.visible = F.breaks && at > BREAK;
    u.uT.value = T; u.uTurn.value = turn; u.uSettle.value = F.settle; u.uD.value = far; u.uR.value = 1 / far; u.uWide.value = wide; u.uLiquid.value = F.liquid / F.d; u.uGather.value = gather; u.uNew.value = fresh; u.uScale.value = f.dpr; u.uMoon.value = F.m.r / R; u.uPx.value = px; u.uK.value = k; u.uLast.value = F.last; u.uHot.value = F.m.hot; u.uShow.value = 1 - 0.45 * on; (u.uTint.value as THREE.Vector3).set(...F.m.tint).multiplyScalar(0.62); (u.uEye.value as THREE.Vector3).copy(this.sun).applyQuaternion(v.camera.quaternion.clone().invert());
    const s = this.sheet.material.uniforms;  (s.uBand.value as THREE.Vector4).set(1 / far, wide, on, gather); s.uLine.value = F.liquid / R; (s.uTint.value as THREE.Vector3).set(...F.m.tint).multiplyScalar(0.7); this.sheet.visible = on > 0.004; const rock = F.p.id === 'mars' ? smooth(1.6, 0.35, v.dist) : 0; this.dim.material.uniforms.uNear.value = rock; this.dim.visible = on > 0.004 || rock > 0.004;
    // The moon itself, drawn out towards the planet, then smaller and smaller
    const left = F.breaks ? rest(T, F.last) : 1, sink = sinkAt(F, at) / R, m = this.moon.material.uniforms, going = 1 - left, size = (F.m.r / R) * left; this.moon.visible = left > 0.03; const spot = (a: number, r: number): THREE.Vector3 => new THREE.Vector3(cos(a) * r, 0, -sin(a) * r);
    this.moon.position.copy(spot(turn, sink)); this.moon.rotation.y = turn; this.moon.scale.setScalar(size); m.uLong.value = longAt(F, sinkAt(F, at)) + (F.breaks ? 0.4 * smooth(0, 0.5, going) * (F.m.hold > 2 ? 1 : 0.6) : 0); m.uRough.value = F.m.hold < 2 ? 0.26 : 0; m.uCut.value = F.breaks ? smooth(0, 0.35, going) : 0; m.uCrack.value = F.breaks ? smooth(BREAK - 0.035, BREAK + 0.07, at) : 0; m.uHot.value = F.m.hot; m.uPlain.value = this.young.material.uniforms.uPlain.value = F.m.id === 'triton' ? 0.86 : 0; (m.uTint.value as THREE.Vector3).set(...F.m.tint);
    const y = this.young.material.uniforms, grown = cbrt(this.q.beyond * gather); this.young.visible = gather > 0.01; const newTurn = turn + (fresh ** -1.5 - 1) * T + 1.4; if (this.young.visible) { this.young.position.copy(spot(newTurn, fresh * far)); this.young.rotation.y = newTurn; this.young.scale.setScalar((F.m.r / R) * grown); y.uRough.value = 0.16 * (1 - smooth(0.5, 1, gather)); y.uHot.value = F.m.hot; y.uCrack.value = 0.45 * (1 - 0.5 * gather); (y.uTint.value as THREE.Vector3).set(...F.m.tint); }
    // The line, and names
    const near = this.near(at), gone = F.breaks ? smooth(0.37, 0.47, at) : 0, lineOn = (1 - 0.8 * near) * (0.75 - 0.65 * gone); /* it has done its work when the ring is there */ this.line.scale.setScalar(F.border / R); this.line.material.opacity = lineOn; const up = new THREE.Vector3(0, 1, 0).applyQuaternion(v.camera.quaternion), put = (t: Tag, text: string, p: THREE.Vector3, lift: number, o: number): void => { const q = p.multiplyScalar(k).add(c), d = q.length(); t.put(text, q.addScaledVector(up, lift * px * d), eye, px, o); };
    const tall = upright(), yaw = v.yaw + (tall ? PI + 0.64 : -0.75), side = new THREE.Vector3(sin(yaw), 0, cos(yaw)).multiplyScalar(F.border / R), name = 'Inside this line a moon breaks', at0 = side.clone().multiplyScalar(k).add(c).project(v.camera), half = (f.height / f.dpr / 2) * v.camera.aspect; // on the other side than the moon, and only where it fits
    put(this.tags[0], name, side, tall ? 36 : -13, lineOn * (1 - near) * (1 - smooth(0.24, 0.32, at)) * smooth(0, 20, (at0.x + 1) * half) * smooth(200, 230, (1 - at0.x) * half)); 
    const moonPx = (size * k) / max(1e-6, this.moon.position.clone().multiplyScalar(k).add(c).length()) / px;
    put(this.tags[1], F.m.its, this.moon.position.clone(), moonPx + 16, (at < BREAK * 0.9 || !F.breaks) && !this.behind(this.moon.position, c, k) ? 1 - smooth(120, 200, moonPx) : 0); const yp = this.young.position.clone(); put(this.tags[2], 'A new moon', yp, ((F.m.r / R) * grown * k) / max(1e-6, yp.clone().multiplyScalar(k).add(c).length()) / px + 14, smooth(0.35, 0.7, gather) * (this.young.visible && !this.behind(this.young.position, c, k) ? 1 : 0));
  }
  /** Is something at `p` (planet radii) hidden by the planet, whose middle is at `c`? */
  private behind(p: THREE.Vector3, c: THREE.Vector3, k: number): boolean { const q = p.clone().multiplyScalar(k).add(c), far = q.length(); q.divideScalar(far); const along = c.dot(q); return along > 0 && along < far && c.lengthSq() - along * along < k * k; }
  /** 0 to 1: how closely the camera follows the moon. */
  private near(at: number): number { return this.f.breaks ? smooth(0.05, SPAN, at) * (1 - smooth(0.26, 0.41, at)) : 0; }

  words(at: number): ReturnType<ShowRun['words']> { const f = this.f, slow = f.turns / 8; return { clock: clockAt(f, at), now: nowAt(f, this.q, at), sure: 'predicted', basis: `Worked out from the law of gravity${f.breaks ? '. How quickly it breaks and how the pieces come to rest are simple guesses' : ''}${f.breaks && slow > 1.2 && at > BREAK ? `. They circle ${slow.toFixed(0)} times faster than shown` : ''}`, facts: factsAt(f, this.q, at) }; }
  events(at: number): { when: string; text: string }[] { return this.said.filter((e) => e.at <= at + 1e-6).slice(-5).map(({ when, text }) => ({ when, text })); }
  camera(at: number): ReturnType<ShowRun['camera']> {
    const f = this.f, w = this.near(at), wide = fit(max(5, 2.6 * (sinkAt(f, at) / f.p.r)) * (1 - smooth(0.2, 0.4, at)) + max(5, 2.75 * this.outer) * smooth(0.2, 0.4, at), 1.5), close = fit((f.m.r / f.p.r) * 9, 1.5), a = this.turnAt(at), s = sinkAt(f, at) / f.p.r, dist = exp(log(wide) * (1 - w) + log(close) * w), off = s - 0.36 * dist * (1 - w), to = w > 0 ? ((off + Math.sqrt(off * off + 0.01)) / 2) * smooth(0, 0.12, w) : 0;
    return { dist, min: (f.m.r / f.p.r) * 2.5, max: 90, yaw: f.breaks ? this.yawAt(min(at, 0.27)) - 0.75 * max(0, at - 0.27) : this.yawAt(BREAK) + 0.4 * at, pitch: 0.34 - 0.16 * w, target: [cos(a) * min(s, to), 0, -sin(a) * min(s, to)] };
  }
  sky(): number { return 0.7; }
  dispose(): void { this.planet?.dispose(); for (const t of this.tags) t.dispose(); this.rings.dispose(); for (const o of [this.bits, this.sheet, this.dim, this.moon, this.young, this.line]) { o.geometry.dispose(); (o.material as THREE.Material).dispose(); } this.group.removeFromParent(); }
}

export const ring: Show = {
  id: 'ring', title: 'A moon becomes a ring', line: 'A planet tears its moon apart, and the pieces wind up into a ring. Mars may really do this one day.',
  needs: [
    { id: 'near', label: 'How close it comes, in planet radii', kind: 'range', min: 1.1, max: 5, value: 2.7, unit: '' },
    { id: 'moon', label: 'The moon', kind: 'choice', value: 'moon', options: [{ value: 'moon', label: 'Our Moon' }, { value: 'triton', label: 'Triton' }, { value: 'phobos', label: 'Phobos' }] },
    { id: 'planet', label: 'The planet', kind: 'choice', value: 'earth', options: PLANETS.map((p) => ({ value: p.id, label: p.name })) },
  ],
  presets: [
    { id: 'moon', label: 'If our Moon came close', set: { planet: 'earth', moon: 'moon', near: 2.7 } },
    { id: 'phobos', label: 'Mars, a real forecast', set: { planet: 'mars', moon: 'phobos', near: 1.2 } },
    { id: 'triton', label: 'Neptune, a possible future', set: { planet: 'neptune', moon: 'triton', near: 2.2 } },
  ],
  open: async (p, big) => new RingRun(p, big),
};
