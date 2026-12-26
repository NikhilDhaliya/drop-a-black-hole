// A flight towards a magnetar. All numbers come from physics/magnetar.ts. The camera stands where "you" are: 5 units of the picture are the distance, at every scale.
// Real: the distances of the rings, the shape of a dipole's lines, one turn in its true time (slowed when it is faster than 3 seconds), and how the star bends its own light, so that more than half of it is seen.
// Made up: the lines can be seen at all, the pattern on its crust, the cracks, the look of the fireball.
import * as THREE from 'three';
import type { Params } from '../physics/experiments';
import type { Frame } from '../types';
import { atDistance, distance, edgeOfTurning, eventsOf, factsAt, far, farShort, fieldAt, makeRide, quakeAt, STAR } from '../physics/magnetar';
import type { Ride } from '../physics/magnetar';
import { Tag } from '../scene/tag';
import { fit, upright } from '../screen';
import type { Show, ShowRun, ShowStage, ShowView } from './show';

const { min, max, exp, log2, PI, sin, cos, sqrt, floor } = Math;
const clamp = (x: number, a = 0, b = 1): number => min(b, max(a, x));
const smooth = (a: number, b: number, x: number): number => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const rng = (seed: number) => (): number => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const NEAR = 5;
/** Part of a turn at which the star stands when its flash lets go of the picture. */
const AFTER = 0.52;
const ADD = { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor } as const;
const NOISE = `float h3(vec3 p){ p = fract(p * .1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
float n3(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(mix(h3(i), h3(i + vec3(1,0,0)), f.x), mix(h3(i + vec3(0,1,0)), h3(i + vec3(1,1,0)), f.x), f.y), mix(mix(h3(i + vec3(0,0,1)), h3(i + vec3(1,0,1)), f.x), mix(h3(i + vec3(0,1,1)), h3(i + vec3(1,1,1)), f.x), f.y), f.z); }
vec2 cell(vec3 p){ vec3 i = floor(p), f = fract(p); vec2 d = vec2(9.); for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) for (int z = -1; z <= 1; z++) { vec3 g = vec3(x, y, z), o = vec3(h3(i + g), h3(i + g + 17.3), h3(i + g + 41.7)); float q = length(g + o - f); if (q < d.x) d = vec2(q, d.x); else if (q < d.y) d.y = q; } return d; }`;
// The star: a disc that faces us. Light leaves it on bent ways, so its rim shows ground that lies well round the corner.
const STAR_V = `varying vec2 vQ; void main(){ vQ = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`;
const STAR_F = `${NOISE} varying vec2 vQ; uniform vec3 uX, uY, uZ; uniform mat3 uTurn; uniform float uBend, uCrack, uShow; uniform vec3 uTint;
void main(){ float s = length(vQ); if (s >= 1.) discard; float ca = sqrt(1. - s * s), cp = 1. - (1. - ca) / (1. - uBend), sp = sqrt(max(0., 1. - cp * cp)); vec2 d = s > 1e-4 ? vQ / s : vec2(0.); vec3 n = uTurn * (cp * uZ + sp * (d.x * uX + d.y * uY));
  float cap = exp(-pow(acos(clamp(abs(n.y), 0., 1.)) / .42, 2.)), belt = .5 + .5 * n3(n * 5.); vec2 c = cell(n * 5.5 + .6 * n3(n * 9.)); float plate = smoothstep(.02, .16, c.y - c.x), fine = n3(n * 34.) * .5 + n3(n * 80.) * .25;
  vec2 c2 = cell(n * 15. + 1.2 * n3(n * 12.)); float grain = smoothstep(.0, .10, c2.y - c2.x); vec3 col = uTint * (.16 + .46 * belt * belt + .30 * fine) * (.55 + .45 * plate) * (.80 + .20 * grain) + vec3(.55, .74, 1.2) * cap * cap * (1.1 + .5 * fine); float open = uCrack * smoothstep(.30, .72, n3(n * 2.3 + 4.)), hot = (1. - smoothstep(.0, .055, c.y - c.x)) * open + .35 * (1. - smoothstep(.0, .05, c2.y - c2.x)) * open * open; col += vec3(2.4, 1.35, .55) * hot + vec3(.9, .30, .08) * exp(-(c.y - c.x) * 14.) * open * .5; col *= .62 + .38 * ca; gl_FragColor = vec4(col * uShow, 1.); }`;
// Lines of the field. aLine: which size (powers of the square root of two), angle along the line, turn round the axis
const LINE_V = `attribute vec4 aLine; uniform float uFirst, uR, uMax, uLift; varying float vA; varying float vN;
void main(){ float L = pow(2., (uFirst + aLine.x) * .5); float top = acos(min(1., sqrt(uR / max(L, uR)))), a = aLine.y * top, r = L * cos(a) * cos(a); vec3 p = r * vec3(cos(a) * cos(aLine.z), sin(a), cos(a) * sin(aLine.z)); vec4 m = modelViewMatrix * vec4(p, 1.); gl_Position = projectionMatrix * m;
  float size = L / 5.; vA = step(uR * 1.15, L) * smoothstep(.045, .16, size) * (1. - smoothstep(.55, 1.25, size)) * (1. - smoothstep(uMax * .45, uMax, L)) * smoothstep(.12, 1.1, -m.z) * aLine.w; vN = clamp(1. - r / L, 0., 1.); }`;
const LINE_F = `uniform float uShow; uniform vec3 uTint; varying float vA; varying float vN; void main(){ gl_FragColor = vec4(mix(vec3(.16, .26, .95), uTint + .35, vN * vN) * vA * uShow, 1.); }`;
// The fireball: hot gas held between two feet of the field, and the flash that leaves
const BALL_V = `attribute vec4 aLine; attribute vec2 aRand; uniform float uR, uK, uPx, uHeat, uTime, uGrow; varying vec3 vC;
void main(){ float L = uR * mix(1.02, aLine.x, uGrow), top = acos(min(1., sqrt(uR / max(L, uR)))), a = aLine.y * top, r = max(uR, L * cos(a) * cos(a)); float o = aLine.z + .03 * sin(uTime * (2. + 3. * aRand.x) + aRand.y * 40.); vec3 p = r * vec3(cos(a) * cos(o), sin(a), cos(a) * sin(o)); vec4 m = modelViewMatrix * vec4(p, 1.); gl_Position = projectionMatrix * m;
  float s = (.05 + .11 * aRand.x) * uR * uK / max(-m.z, 1e-4) / uPx; gl_PointSize = clamp(s, 1., 150.); vC = mix(vec3(1., .22, .05), vec3(1., .58, .28), clamp(uHeat * 1.3 - .25 * aRand.y, 0., 1.)) * (.015 + .075 * aRand.y) * uHeat * min(1., s * .5); if (uHeat < .004) gl_Position = vec4(2., 2., 2., 1.); }`;
const SOFT_F = `varying vec3 vC; void main(){ float r = length(gl_PointCoord - .5) * 2.; gl_FragColor = vec4(vC * exp(-r * r * 4.) * smoothstep(1., .7, r), 1.); }`;
const SPOT_V = `uniform float uSize; void main(){ gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); gl_PointSize = uSize; }`;
const SPOT_F = `uniform vec3 uCol; uniform float uWide; void main(){ vec2 q = (gl_PointCoord - .5) * 2.; float r = length(q); gl_FragColor = vec4(uCol * (exp(-r * r * 420.) * 3. + exp(-r * 16.) * .9 + exp(-r * 5.) * .16 * uWide) * smoothstep(1., .5, r), 1.); }`;
// The first moment of the flash fills the whole picture; and the front of the light that runs outward, soft and brightest at its edge.
const BLIND_V = `varying vec2 vS; void main(){ vS = position.xy; gl_Position = vec4(position.xy, 0., 1.); }`;
const BLIND_F = `uniform vec2 uAt; uniform float uHow, uAspect; varying vec2 vS; void main(){ float r = length((vS - uAt) * vec2(uAspect, 1.)); gl_FragColor = vec4(mix(vec3(.62, .78, 1.15), vec3(1.5, 1.5, 1.5), exp(-r * r * .9)) * uHow * exp(-r * r * mix(1.6, .04, smoothstep(.1, .85, uHow))), 1.); }`;
const FRONT_V = `varying vec2 vQ; void main(){ vQ = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`;
const FRONT_F = `uniform float uWide, uShow; varying vec2 vQ; void main(){ float x = (length(vQ) - 1.) / uWide; gl_FragColor = vec4(vec3(.55, .70, 1.) * uShow * (x > 0. ? exp(-x * x) : .6 * exp(-x * x * .5) + .4 * exp(x * .28)), 1.); }`;
type Mat = THREE.ShaderMaterial;

class MagnetarRun implements ShowRun {
  readonly group = new THREE.Group(); readonly seconds = 84; stages: ShowStage[] = []; bloom = 0.42; title?: string;
  private ride!: Ride; private known = ''; private who = ''; private said: { at: number; when: string; text: string }[] = []; private readonly still = new THREE.Group(); private readonly field = new THREE.Group(); private readonly front = new THREE.Group();
  private readonly star: THREE.Mesh<THREE.BufferGeometry, Mat>; private readonly lines: THREE.LineSegments<THREE.BufferGeometry, Mat>; private readonly ball: THREE.Points<THREE.BufferGeometry, Mat>; private readonly spots: THREE.Points<THREE.BufferGeometry, Mat>[] = [];
  private readonly rings: THREE.Line<THREE.BufferGeometry, THREE.LineBasicMaterial>[] = []; private readonly tags: Tag[] = []; private readonly shell: THREE.Mesh<THREE.BufferGeometry, Mat>; private readonly blind: THREE.Mesh<THREE.BufferGeometry, Mat>;

  constructor(p: Params, big: boolean) {
    this.group.add(this.still); this.still.add(this.field, this.front); this.front.renderOrder = 9; const r = rng(11), V = (): { value: THREE.Vector3 } => ({ value: new THREE.Vector3() });
    this.star = new THREE.Mesh(new THREE.CircleGeometry(1, 96), new THREE.ShaderMaterial({ vertexShader: STAR_V, fragmentShader: STAR_F, uniforms: { uX: V(), uY: V(), uZ: V(), uTurn: { value: new THREE.Matrix3() }, uBend: { value: STAR.rs / STAR.R }, uCrack: { value: 0 }, uShow: { value: 1 }, uTint: { value: new THREE.Vector3(0.10, 0.20, 0.78) } }, transparent: true })); this.star.renderOrder = 1; this.still.add(this.star);
    { const at: number[] = [], K = 17, O = big ? 12 : 9, N = big ? 72 : 44; for (let k = 0; k < K; k++) for (let o = 0; o < O; o++) { const turn = ((o + (k % 2) * 0.5) / O) * 2 * PI, bright = 0.45 + 0.55 * r(); for (let i = 0; i < N; i++) for (const e of [0, 1]) at.push(k, -1 + (2 * (i + e)) / N, turn, bright); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array((at.length / 4) * 3), 3)); g.setAttribute('aLine', new THREE.BufferAttribute(new Float32Array(at), 4)); this.lines = new THREE.LineSegments(g, new THREE.ShaderMaterial({ vertexShader: LINE_V, fragmentShader: LINE_F, uniforms: { uFirst: { value: 0 }, uR: { value: 1 }, uMax: { value: 1e9 }, uLift: { value: 0 }, uShow: { value: 1 }, uTint: { value: new THREE.Vector3(0.45, 0.62, 1) } }, ...ADD })); }
    { const n = big ? 11000 : 5500, a = new Float32Array(n * 4), b = new Float32Array(n * 2), g = new THREE.BufferGeometry(); for (let i = 0; i < n; i++) { const loop = floor(r() * 46), q = rng(loop * 7 + 3), side = q() + q() + q() - 1.5, high = 1.06 + 1.5 * q() ** 1.3, wild = r() < 0.25 ? 1 : 0.12; a.set([high + (r() - 0.5) * 0.35 * wild, (r() * 2 - 1) * 0.995, side * 0.66 + (r() - 0.5) * 0.30 * wild, 0], i * 4); b.set([r(), r()], i * 2); } g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute('aLine', new THREE.BufferAttribute(a, 4)); g.setAttribute('aRand', new THREE.BufferAttribute(b, 2));
      this.ball = new THREE.Points(g, new THREE.ShaderMaterial({ vertexShader: BALL_V, fragmentShader: SOFT_F, uniforms: { uR: { value: 1 }, uK: { value: 1 }, uPx: { value: 1 }, uHeat: { value: 0 }, uTime: { value: 0 }, uGrow: { value: 0 } }, ...ADD })); }
    this.field.add(this.lines, this.ball); this.field.traverse((o) => { o.frustumCulled = false; o.renderOrder = 4; });
    for (let i = 0; i < 2; i++) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(3), 3)); const q = new THREE.Points(g, new THREE.ShaderMaterial({ vertexShader: SPOT_V, fragmentShader: SPOT_F, uniforms: { uSize: { value: 1 }, uCol: V(), uWide: { value: 1 } }, depthTest: false, ...ADD })); q.frustumCulled = false; this.spots.push(q); this.front.add(q); }
    const circle = (color: string): THREE.Line<THREE.BufferGeometry, THREE.LineBasicMaterial> => { const l = new THREE.Line(new THREE.BufferGeometry().setFromPoints(Array.from({ length: 193 }, (_, i) => new THREE.Vector3(cos((i / 96) * PI), sin((i / 96) * PI), 0))), new THREE.LineBasicMaterial({ color, transparent: true, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending })); l.frustumCulled = false; this.front.add(l); return l; };
    for (let i = 0; i < 9; i++) { this.rings.push(circle('#8fa3cc')); const t = new Tag('#d6deee'); this.tags.push(t); this.front.add(t.sprite); } const flat = (half: number, vertexShader: string, fragmentShader: string, uniforms: Record<string, THREE.IUniform>): THREE.Mesh<THREE.BufferGeometry, Mat> => { const q = new THREE.Mesh(new THREE.PlaneGeometry(2 * half, 2 * half), new THREE.ShaderMaterial({ vertexShader, fragmentShader, uniforms, depthTest: false, ...ADD })); q.frustumCulled = false; this.front.add(q); return q; };
    this.shell = flat(1.6, FRONT_V, FRONT_F, { uWide: { value: 0.1 }, uShow: { value: 0 } }); this.blind = flat(1, BLIND_V, BLIND_F, { uAt: { value: new THREE.Vector2() }, uHow: { value: 0 }, uAspect: { value: 1 } }); this.set(p);
  }
  set(p: Params): void {
    const c = CASES.find((k) => Math.abs(Number(k.set.field) / Number(p.field) - 1) < 0.02), period = Number(p.period ?? c?.set.period ?? 7.5), light = Number(p.light ?? c?.set.light ?? 6e28);
    this.ride = makeRide({ field: Number(p.field), light, period, quake: String(p.quake) !== 'no' }); this.known = c?.known ?? ''; this.who = c?.id ?? ''; this.title = c?.title; this.said = eventsOf(this.ride);
    const near = atDistance(this.ride, 4e8), torn = this.ride.marks.find((m) => m.id === 'torn')!; this.stages = [{ at: 0, label: 'Far out', when: farShort(this.ride.from) }, { at: near, label: 'As far as the Moon', when: '400,000 km' }, { at: atDistance(this.ride, torn.r), label: 'Too close', when: farShort(torn.r) }, ...(this.ride.quakes ? [{ at: this.ride.fly, label: 'The crust breaks' }] : [{ at: 0.985, label: 'Above the ground', when: farShort(distance(this.ride, 1)) }])];
  }

  shape(at: number): { h: number; color: string } {
    const s = quakeAt(this.ride, at); if (s >= 0) { const h = s < 0.25 ? 1 : 0.62 * exp(-s / 140) + 0.1; return { h, color: s < 0.25 ? 'rgb(255 244 224)' : `rgb(255 ${Math.round(120 + 110 * h)} ${Math.round(60 + 120 * h)})` }; }
    const x = clamp((Math.log10(fieldAt(this.ride.m, distance(this.ride, at))) + 9) / 20.5); return { h: 0.05 + 0.72 * x ** 1.5, color: `rgb(${Math.round(70 + 90 * x)} ${Math.round(92 + 96 * x)} ${Math.round(170 + 85 * x)})` };
  }

  private white = false; private phase = 0;
  update(at: number, _dt: number, f: Frame, v: ShowView): void {
    const ride = this.ride, D = distance(ride, at), unit = v.k, zero = this.group.position, px = f.pixel * f.dpr, eye = new THREE.Vector3(), km = NEAR / D; // km: units of the picture per metre
    this.still.scale.setScalar(1 / v.k); this.still.position.copy(zero).multiplyScalar(-1 / v.k); const at0 = zero.clone(), dist = at0.length(), up = new THREE.Vector3(0, 1, 0).applyQuaternion(v.camera.quaternion), right = new THREE.Vector3(1, 0, 0).applyQuaternion(v.camera.quaternion), look = at0.clone().normalize().negate();
    const R = STAR.R * km * unit, seen = R / sqrt(1 - STAR.rs / STAR.R), starPx = seen / dist / px, s = quakeAt(ride, at), slow = max(1, 3 / ride.m.period), round = ride.m.period * slow; if (s < 0.04) this.white = false; else if (!this.white) { this.white = true; this.phase = AFTER - f.time / round; } /* while all is white nobody sees it: from here on the ball of fire stands where the camera can see it at the end */ const turn = (f.time / round + this.phase) * 2 * PI;
    // Axis of turning, then the magnetic axis 35 degrees off it
    const spin = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), -0.24).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), turn)).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), 0.6));
    this.star.visible = starPx > 0.6; if (this.star.visible) { const u = this.star.material.uniforms, x = right.clone().addScaledVector(look, -right.dot(look)).normalize(), y = new THREE.Vector3().crossVectors(look, x); this.star.position.copy(at0); this.star.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, look)); this.star.scale.setScalar(seen); (u.uX.value as THREE.Vector3).copy(x); (u.uY.value as THREE.Vector3).copy(y); (u.uZ.value as THREE.Vector3).copy(look);
      (u.uTurn.value as THREE.Matrix3).setFromMatrix4(new THREE.Matrix4().makeRotationFromQuaternion(spin.clone().invert())); u.uCrack.value = ride.quakes ? smooth(ride.fly - 0.05, ride.fly + 0.02, at) * (s > 0 ? exp(-s / 120) : 1) : 0; u.uShow.value = 1; }
    // The lines: always those whose size suits the distance
    this.field.position.copy(at0); this.field.scale.setScalar(unit); this.field.quaternion.copy(spin); const l = this.lines.material.uniforms; l.uFirst.value = 0; l.uR.value = STAR.R * km; l.uMax.value = edgeOfTurning(ride.m) * km; const whole = 2 * log2(STAR.R * km) ; l.uFirst.value = whole + 2 * max(0, floor((2 * log2(NEAR * 0.16) - whole) / 2)); const blind = this.blindAt(s); l.uShow.value = 0.62 * (1 - blind) * smooth(0, 0.02, (NEAR * 0.5) / max(l.uMax.value as number, 1e-9) > 1.6 ? 0 : 1); this.lines.visible = (l.uMax.value as number) > NEAR * 0.05;
    const b = this.ball.material.uniforms, heat = s >= 0 ? smooth(0.05, 0.4, s) * (0.12 + 0.88 * exp(-s / 130)) * (1 - smooth(330, 400, s)) : 0; this.ball.visible = heat > 0.004; b.uR.value = STAR.R * km; b.uK.value = unit; b.uPx.value = f.pixel; b.uHeat.value = heat; b.uTime.value = f.time; b.uGrow.value = smooth(0.02, 0.6, s);
    const put = (q: THREE.Points<THREE.BufferGeometry, Mat>, size: number, col: [number, number, number], bright: number, wide: number): void => { q.visible = bright > 0.003; q.position.copy(at0); q.material.uniforms.uSize.value = size * f.dpr; (q.material.uniforms.uCol.value as THREE.Vector3).set(...col).multiplyScalar(bright); q.material.uniforms.uWide.value = wide; };
    const glare = 1 - smooth(6, 60, starPx), closer = clamp(1 - Math.log10(D / 1e9) / 5.5); put(this.spots[0], 150 + 420 * closer, [0.62, 0.76, 1], glare * (0.55 + 0.75 * closer), closer);
    const flash = s >= 0 ? smooth(0, 0.03, s) * exp(-max(0, s - 0.1) / 0.22) : 0; put(this.spots[1], 1500, [1, 0.94, 0.86], flash * 2.4, 2.4);
    this.blind.visible = blind > 0.003; if (this.blind.visible) { const u = this.blind.material.uniforms, c = at0.clone().project(v.camera); (u.uAt.value as THREE.Vector2).set(c.x, c.y); u.uHow.value = blind; u.uAspect.value = v.camera.aspect; }
    // The rings, each a distance at which something begins
    const wideOut = s >= 0 ? 0 : 1; this.rings.forEach((ring, i) => { const m = ride.marks[i], tag = this.tags[i]; const size = m ? (m.r * km) / NEAR : 0, on = m ? wideOut * smooth(0.012, 0.05, size) * (1 - (i ? smooth(0.42, 0.75, size) : smooth(0.8, 1.1, size))) : 0; ring.visible = on > 0.01; if (!m || !ring.visible) { tag.put('', at0, eye, px, 0); return; }
      const r = m.r * km * unit; ring.position.copy(at0); ring.quaternion.copy(v.camera.quaternion); ring.scale.setScalar(r); ring.material.opacity = 0.5 * on; const tall = upright(), a = tall ? PI / 2 : 0.62 - 0.1 * (i % 2), aside = tall ? -(10 * tag.sprite.scale.x) / max(tag.sprite.scale.y, 1e-12) : 7; tag.put(m.short, at0.clone().addScaledVector(right, r * cos(a)).addScaledVector(up, r * sin(a)).addScaledVector(right, aside * px * dist).addScaledVector(up, (tall ? 11 : 7) * px * dist), eye, px, on * smooth(0.035, 0.085, size) * (1 - (i ? smooth(tall ? 0.24 : 0.3, tall ? 0.32 : 0.4, size) : smooth(0.62, 0.85, size)))); });
    const out = s >= 0 ? s * 0.9 : -1; this.shell.visible = out > 0 && out < 2.4; if (this.shell.visible) { this.shell.position.copy(at0); this.shell.quaternion.copy(v.camera.quaternion); const r = seen * (1 + 5 * out); this.shell.scale.setScalar(r); const u = this.shell.material.uniforms; u.uWide.value = min(0.3, (7 * px * dist * f.dpr) / r); u.uShow.value = 0.6 * (1 - blind) * (1 - out / 2.4) ** 1.5; }
  }

  words(at: number): ReturnType<ShowRun['words']> {
    const ride = this.ride, r = distance(ride, at), s = quakeAt(ride, at), first = (id: string): number => ride.marks.find((m) => m.id === id)?.r ?? 0; let now: string;
    if (s >= 0) now = s < 0.4 ? 'The magnetism snaps into a new shape and cracks the crust.' : 'A ball of fire hangs on, held by the magnetism, and blinks as the star turns.';
    else if (r > first('hour')) now = `A dead star the size of a city, and ${this.who === 'sgr1806' ? 'the strongest magnet we know of' : 'a very strong magnet'}. ${this.who === 'geminga' ? 'Most of its light is gamma rays, the rest mostly soft X-rays.' : 'Nearly all of its light is X-rays.'}`;
    else if (r > first('steel')) now = 'It is not the magnetism that gets you first. It is the X-rays.'; else if (r > edgeOfTurning(ride.m)) now = 'Whatever comes this close melts.';
    else if (r > max(first('torn'), first('atoms'))) now = 'The rest is for a visitor that no light can hurt. Now the magnetism grows: eight times for every halving of the distance.'; else if (r > 9e4 && (r > first('atoms') || (r < first('torn') && first('torn') < first('atoms')))) now = 'Gravity now pulls much harder on your feet than on your head.';
    else if (r > 9e4) now = 'Here the magnetism is stronger than the forces inside atoms.'; else now = 'The star bends its own light, so you see more than half of its ground at once. The pale patches are its magnetic poles.';
    const slow = 3 / ride.m.period; return { clock: s >= 0 ? (s < 1 ? `${s.toFixed(2)} seconds after the quake` : s < 100 ? `${Math.round(s)} seconds after the quake` : `${(s / 60).toFixed(1)} minutes after the quake`) : `${far(r)} away`, now, sure: 'predicted', basis: `${this.who ? 'Worked out from its measured slowing-down and light' : 'A made-up star, worked out with the same rules as the real ones'}. Nobody has been near one${slow > 1.05 && r < 1e8 ? `. Its turning is shown ${slow.toFixed(0)} times too slow` : ''}`, facts: factsAt(ride, at, this.known) };
  }
  events(at: number): { when: string; text: string }[] { return this.said.filter((e) => e.at <= at + 1e-6).slice(-5).map(({ when, text }) => ({ when, text })); }
  camera(at: number): ReturnType<ShowRun['camera']> { const s = quakeAt(this.ride, at), back = 1 + 1.5 * smooth(this.ride.fly - 0.01, this.ride.fly + 0.05, this.ride.quakes ? at : 0) * (s >= 0 || this.ride.quakes ? 1 : 0); return { dist: fit(NEAR, 1.4) * back, min: 2.2, max: 60, yaw: 0.5 + 0.7 * at, pitch: 0.2 }; }
  /** How blinded we are: wholly in the first tenth of a second, then it goes. */
  private blindAt(s: number): number { return s < 0 ? 0 : smooth(0, 0.012, s) * (1 - smooth(0.03, 0.2, s)); }
  sky(at: number): number { return 1 - this.blindAt(quakeAt(this.ride, at)); }
  dispose(): void { for (const t of this.tags) t.dispose(); this.still.traverse((o) => { const m = o as THREE.Mesh; if (m.geometry && !(o instanceof THREE.Sprite)) { m.geometry.dispose(); (m.material as THREE.Material | undefined)?.dispose(); } }); this.group.removeFromParent(); }
}

const CASES: { id: string; label: string; title: string; known: string; set: Params }[] = [
  { id: 'sgr1806', label: 'The strongest known', title: 'Fly to the strongest magnetar', known: 'SGR 1806−20, about 28,000 light years away. It turns once in 7.5 seconds. On 27 December 2004 its flash outshone the full Moon, in rays we cannot see.', set: { field: 2e11, light: 6e28, period: 7.5, quake: 'yes' } },
  { id: 'sgr1935', label: 'The one that calls', title: 'Fly to the magnetar that calls', known: 'SGR 1935+2154, some 13,000 to 41,000 light years away. In April 2020 it sent a radio flash of a thousandth of a second, the first one ever traced to its source in our galaxy.', set: { field: 2.2e10, light: 1.7e27, period: 3.25, quake: 'yes' } },
  { id: 'geminga', label: 'A usual neutron star', title: 'Fly to a usual neutron star', known: 'Geminga, about 800 light years away, turns four times a second. A thousand times weaker than the strongest magnetar, and still three trillion times stronger than Earth. Its gamma rays and its wind are left out here; they reach much farther.', set: { field: 1.6e8, light: 6.4e24, period: 0.237, quake: 'no' } },
];
export const magnetar: Show = {
  id: 'magnetar', title: 'Fly to a magnetar', line: 'The strongest magnet known. What would it do to you, and from how far? At the end its crust breaks.',
  needs: [
    { id: 'field', label: 'Its magnetism, tesla', kind: 'range', min: 1e8, max: 2e11, value: 2e11, unit: 'tesla', log: true },
    { id: 'quake', label: 'The crust breaks', kind: 'choice', value: 'yes', options: [{ value: 'yes', label: 'Yes' }, { value: 'no', label: 'No' }] },
  ],
  presets: CASES.map(({ id, label, set }) => ({ id, label, set })),
  open: async (p, big) => new MagnetarRun(p, big),
};
