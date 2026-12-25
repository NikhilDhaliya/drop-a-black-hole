// Two black holes, or two neutron stars, circle closer and become one. Paths, wave, sound and words come from physics/merge.ts.
// Units of this show: 1 = the edge radius of a hole with the mass of both together (U km). The orbit lies flat; its axis points up.
// Real: where the two are, how large they are, the form, reach and timing of the wave. Chosen for the eye: how high the ripples stand (a real one is
// far smaller than an atom), how big the bumps of the shaking hole look, and the way light bends near TWO holes, which is added up from one and one.
import * as THREE from 'three';
import type { Params } from '../physics/experiments';
import { cannot, makeMerger, realEvents, rippleGlsl, timeline } from '../physics/merge';
import type { Kind, Merger, MergerSpec, Sound } from '../physics/merge';
import { GALACTIC_CENTRE, GALACTIC_NORTH } from '../scene/sky';
import type { Frame } from '../types';
import type { Show, ShowRun, ShowStage, ShowView } from './show';

const { min, max, abs } = Math;
const clamp = (x: number, a = 0, b = 1): number => min(b, max(a, x));
const EDGE = 2.95325; // km: edge radius of one Sun
const PITCH = 0.36;
/** Look down on the orbit so that the Milky Way stands right behind the pair: its light then draws their edges. */
const YAW = ((): number => {
  const from = Math.atan2(-GALACTIC_CENTRE.x, -GALACTIC_CENTRE.z); let best = from, least = 9;
  for (let i = -60; i <= 60; i++) { const y = from + i * 0.02, c = Math.cos(PITCH); const off = abs(-(Math.sin(y) * c * GALACTIC_NORTH.x + Math.sin(PITCH) * GALACTIC_NORTH.y + Math.cos(y) * c * GALACTIC_NORTH.z)); if (off < least) { least = off; best = y; } }
  return best;
})();
const N = 2048, REACH = 150; // points of the wave strip, and how far out the surface goes

const SHEET_V = `varying vec3 vD; void main(){ vec3 e = vec3((position.x + projectionMatrix[2][0]) / projectionMatrix[0][0], (position.y + projectionMatrix[2][1]) / projectionMatrix[1][1], -1.); vD = e * mat3(viewMatrix); gl_Position = vec4(position.xy, 0., 1.); }`;
// Light that passes a hole at b edge radii is turned by about 2/b, and much more close to 2.598, where it runs round it: both ends of the exact law, joined.
const BEND = `
uniform vec4 uHole[2]; uniform vec3 uBulge; uniform vec3 uUp;
float turnBy(float b){ float x = max(b / 2.598 - 1., 1e-4); float near = -log(x) - .4002, wide = 2. / b + 2.945 / (b * b) + 5.2 / (b * b * b); return mix(max(near, wide), wide, smoothstep(.15, .9, x)); }
/** xyz: where on the sky the light comes from; w: 0 where a hole is in the way. */
vec4 bend(vec3 d){ vec3 o = d; float open = 1.;
  for (int i = 0; i < 2; i++) { float R = uHole[i].w; if (R <= 0.) continue; vec3 c = uHole[i].xyz; float along = dot(c, d); vec3 off = c - d * along; float b = length(off); if (along < 0. && b > R) continue;
    float r = R; if (uBulge.z > 0.) { vec3 n = off / max(b, 1e-6); vec3 e = normalize(vec3(cos(uBulge.x), 0., -sin(uBulge.x))); float q = dot(n, e); r *= 1. + uBulge.z * (2. * q * q - 1.); }
    float soft = max(fwidth(b), 1e-6); open *= smoothstep(-.6, .6, (b - 2.598 * r) / soft); float far = length(c); o += off / max(b, 1e-6) * min(turnBy(b / r), 2.6) * -1. * smoothstep(0., .3, along / far); }
  return vec4(normalize(o), open); }`;
const SKY_F = `precision highp float; uniform samplerCube uSky; uniform float uOn; varying vec3 vD; ${BEND}
void main(){ vec4 q = bend(normalize(vD)); gl_FragColor = vec4(texture(uSky, q.xyz).rgb * uOn * q.w, 1.); }`;
const STAR_V = `attribute vec3 aCol; attribute float aMag; uniform float uDpr, uOn; uniform vec4 uHole[2]; varying vec3 vC;
void main(){ vec3 d = normalize(position); float mu = 1.; vec3 o = d;
  for (int i = 0; i < 2; i++) { float R = uHole[i].w; if (R <= 0.) continue; vec3 c = uHole[i].xyz; float D = length(c), along = dot(c, d); if (along < 0.) continue; vec3 off = c - d * along; float beta = length(off) / D, E2 = 2. * R / D; // Einstein ring squared
    float th = .5 * (beta + sqrt(beta * beta + 4. * E2)); o -= off / max(length(off), 1e-6) * (th - beta); float u2 = beta * beta / E2; mu *= clamp((u2 + 2.) / (2. * sqrt(u2 * (u2 + 4.)) + 1e-4) + .5, 1., 12.); if (th * D < 2.7 * R) mu = 0.; }
  o = normalize(o); // turned by one hole, a star may end up behind the other
  for (int i = 0; i < 2; i++) { vec3 c = uHole[i].xyz; float t = dot(c, o); if (uHole[i].w > 0. && t > 0. && length(c - o * t) < 2.7 * uHole[i].w) mu = 0.; }
  gl_Position = vec4(2., 2., 2., 1.); gl_PointSize = 1.; vC = vec3(0.); if (mu <= 0.) return;
  vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * o, 1.); if (p.w <= 0.) return; gl_Position = p.xyww; float f = pow(10., -.4 * (aMag - 1.)) * mu;
  gl_PointSize = min(1.5 + 3.4 * pow(f, .34), 22.) * uDpr; vC = aCol * 1.25 * min(.95 * pow(f, .38) + .16 * smoothstep(0., .004, f), 3.) * uOn; }`;
const STAR_F = `varying vec3 vC; void main(){ float r = length(gl_PointCoord - .5) * 2.; gl_FragColor = vec4(vC * exp(-r * r * 4.2) * smoothstep(1., .7, r), 1.); }`;
// The surface: a flat sheet through the orbit that rises and falls with the wave.
const WAVE_HEAD = `uniform sampler2D uStrip; uniform float uReach, uAngle, uNear, uKm, uTall; ${rippleGlsl}
float lift(vec2 q){ vec3 p = vec3(q.x, -q.y, 0.) * uKm; float d = length(q); return ripple(p, uStrip, uReach, uAngle, uNear).x * uTall * sqrt(max(d, 1.)) * smoothstep(1.5, 9., d); }`;
const WAVE_V = `precision highp float; precision highp sampler2D; ${WAVE_HEAD} varying vec2 vQ; varying float vH; varying vec3 vP;
void main(){ vQ = position.xz; vH = lift(vQ); vec3 p = vec3(vQ.x, vH, vQ.y); vec4 m = modelViewMatrix * vec4(p, 1.); vP = mat3(modelMatrix) * p + modelMatrix[3].xyz; gl_Position = projectionMatrix * m; }`;
const WAVE_F = `precision highp float; varying vec2 vQ; varying float vH; varying vec3 vP; uniform float uFade; ${BEND.replace('vec4 bend', 'vec4 unusedBend')}
float grid(float x){ float w = min(fwidth(x), fwidth(fract(x) < .5 ? fract(x) + 1. : fract(x))); w = min(w, fwidth(fract(x + .5))); float g = abs(fract(x - .5) - .5) / max(w, 1e-5); return (1. - smoothstep(.4, 1.5, g)) * (1. - smoothstep(.18, .5, w)); }
void main(){ float d = length(vQ); float edge = 1. - smoothstep(.12, .8, d / ${REACH.toFixed(1)});
  float lines = max(grid(d / 3.), grid(atan(vQ.y, vQ.x) * 48. / 6.2831853) * smoothstep(3., 9., d)); vec3 up = vec3(.98, .62, .34), down = vec3(.36, .58, 1.); float s = clamp(vH * .8, -1., 1.);
  vec3 c = mix(vec3(.42, .46, .56), s > 0. ? up : down, smoothstep(0., .22, abs(s))); float a = .010 + .064 * lines + abs(s) * (.4 + .26 * lines);
  // behind a hole, or in it, nothing of the sheet is seen
  vec3 v = normalize(vP); float far = length(vP), hide = 1.; for (int i = 0; i < 2; i++) { float R = uHole[i].w; if (R <= 0.) continue; float t = dot(uHole[i].xyz, v); float b = length(uHole[i].xyz - v * t); float cover = smoothstep(2.6, 3.1, b / R); hide *= far > t ? cover : max(cover, smoothstep(4., 9., distance(vP, uHole[i].xyz) / R)); }
  gl_FragColor = vec4(c * a * edge * hide * uFade * smoothstep(2., 6., d), 1.); }`;
const BALL_V = `varying vec3 vN, vE; void main(){ vN = normalize(mat3(modelMatrix) * normal); vec4 p = modelMatrix * vec4(position, 1.); vE = -normalize(p.xyz); gl_Position = projectionMatrix * viewMatrix * p; }`;
const BALL_F = `uniform vec3 uCol; varying vec3 vN, vE; void main(){ float m = max(dot(normalize(vN), normalize(vE)), 0.); gl_FragColor = vec4(uCol * (.1 + .9 * m) + vec3(.1, .08, .02) * m * m, 1.); }`;
const ADD = { transparent: true, depthWrite: false, depthTest: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor } as const;

const ago = (t: number): string => {
  if (abs(t) < 5e-7) return 'At the peak';
  const s = abs(t), say = s >= 1 ? `${s.toFixed(2)} seconds` : s >= 0.0995 ? `${s.toFixed(3)} seconds` : `${(s * 1000).toFixed(s < 0.00995 ? 2 : 1)} thousandths of a second`;
  return t < 0 ? `${say} before the peak` : `${say} after the peak`;
};

class MergeRun implements ShowRun {
  readonly group = new THREE.Group(); title = ''; seconds = 62; stages: ShowStage[] = []; bloom = 0.42; hear?: ShowRun['hear'];
  private g!: Merger; private line!: ReturnType<typeof timeline>; private km = 1; private stars = false; private from = -1;
  private readonly strip = new THREE.DataTexture(new Float32Array(N * 2), N, 1, THREE.RGFormat, THREE.FloatType);
  private readonly u = {
    uSky: { value: null as THREE.Texture | null }, uOn: { value: 0 }, uDpr: { value: 1 }, uHole: { value: [new THREE.Vector4(), new THREE.Vector4()] }, uBulge: { value: new THREE.Vector3() }, uUp: { value: new THREE.Vector3(0, 1, 0) },
    uStrip: { value: this.strip }, uReach: { value: 1 }, uAngle: { value: 0 }, uNear: { value: 0 }, uKm: { value: 1 }, uTall: { value: 1 }, uFade: { value: 1 },
  };
  private readonly made: { dispose(): void }[] = []; private readonly points: THREE.Points[] = []; private readonly balls: THREE.Mesh<THREE.SphereGeometry, THREE.ShaderMaterial>[] = []; private readonly none = new THREE.BufferGeometry();

  constructor(p: Params, big: boolean) {
    const add = <T extends THREE.Object3D>(o: T, order: number): T => { o.frustumCulled = false; o.renderOrder = order; this.group.add(o); return o; };
    const flat = new THREE.PlaneGeometry(2, 2), sky = new THREE.ShaderMaterial({ vertexShader: SHEET_V, fragmentShader: SKY_F, uniforms: this.u, depthTest: false, depthWrite: false, transparent: true }); add(new THREE.Mesh(flat, sky), -8);
    const star = new THREE.ShaderMaterial({ ...ADD, vertexShader: STAR_V, fragmentShader: STAR_F, uniforms: this.u }); for (let i = 0; i < 2; i++) this.points.push(add(new THREE.Points(this.none, star), -7));
    const ball = new THREE.SphereGeometry(1, 64, 40); for (let i = 0; i < 2; i++) { const m = new THREE.ShaderMaterial({ vertexShader: BALL_V, fragmentShader: BALL_F, uniforms: { uCol: { value: new THREE.Color(0.42, 0.6, 1.0) } }, transparent: true }); this.balls.push(add(new THREE.Mesh(ball, m), 1)); this.made.push(m); }
    // rings closer together near the middle
    const R = big ? 420 : 220, A = big ? 288 : 160, pos = new Float32Array((R + 1) * (A + 1) * 3), at: number[] = [];
    for (let i = 0; i <= R; i++) for (let j = 0; j <= A; j++) { const d = 1.2 + (REACH - 1.2) * (i / R) ** 1.25, a = (j / A) * 2 * Math.PI; pos.set([d * Math.cos(a), 0, d * Math.sin(a)], (i * (A + 1) + j) * 3); if (i < R && j < A) { const q = i * (A + 1) + j; at.push(q, q + 1, q + A + 1, q + 1, q + A + 2, q + A + 1); } }
    const sheet = new THREE.BufferGeometry(); sheet.setAttribute('position', new THREE.BufferAttribute(pos, 3)); sheet.setIndex(at);
    const wave = new THREE.ShaderMaterial({ ...ADD, vertexShader: WAVE_V, fragmentShader: WAVE_F, uniforms: this.u, side: THREE.DoubleSide }); add(new THREE.Mesh(sheet, wave), 2);
    this.made.push(flat, sky, star, ball, sheet, wave, this.strip, this.none); this.set(p);
  }

  set(p: Params): void {
    const real = realEvents.find((e) => e.id === p.event); let spec: MergerSpec;
    const m1 = Number(p.m1), m2 = Number(p.m2), s = Number(p.spin);
    // A real event stays itself until one of its numbers is changed.
    if (real && abs(m1 / real.spec.m1 - 1) < 0.03 && abs(m2 / real.spec.m2 - 1) < 0.03 && abs(s - (real.spec.s1 ?? 0)) < 0.03) spec = real.spec;
    else {
      const kind = String(p.kind ?? 'holes') as Kind; const heavy = max(m1, m2), light = max(min(m1, m2), heavy / 25);
      spec = { m1: m1 >= m2 ? heavy : light, m2: m1 >= m2 ? light : heavy, s1: s, s2: s, kind }; if (cannot(spec)) spec = { ...spec, kind: 'holes' };
    }
    const g = (this.g = makeMerger(spec)); this.stars = g.spec.kind === 'stars'; this.title = this.stars ? 'Two neutron stars become one' : 'Two black holes become one'; this.km = EDGE * g.total; this.from = -1.5 * (g.total / 66.2); this.line = timeline(g, this.from);
    this.stages = [{ at: 0, label: 'Circling', when: ago(this.from) }, { at: this.line.u(g.joined), label: this.stars ? 'They touch' : 'One surface round both' }, { at: this.line.u(0), label: 'The strongest wave' }, { at: this.line.u(g.last), label: this.stars ? 'Not known' : 'The new hole is still' }];
    let made: Sound | null = null; const sound = (): Sound => (made ??= g.sound({ octaves: 'auto', seconds: 12 }));
    this.hear = { label: 'Hear the wave', note: 'The true wave, made into sound. Where it is too low to hear, it is moved up by whole octaves.', sound };
  }
  private t(at: number): number { return this.line.t(clamp(at)); }

  shape(at: number): { h: number; color: string } { const s = this.g.at(this.t(at)); const top = this.g.at(0).strength; return { h: clamp(s.strength / top, 0.015), color: s.joined ? '#ff9a4d' : '#7ea6ff' }; }
  update(at: number, _dt: number, f: Frame, v: ShowView): void {
    const g = this.g, t = this.t(at), s = g.at(t), u = this.u, K = this.km; u.uSky.value = v.sky; u.uDpr.value = f.dpr; u.uOn.value = min(1, u.uOn.value + f.dt * 1.5);
    const extra = v.sky.userData as { stars?: THREE.BufferGeometry[] }; this.points.forEach((p, i) => { p.geometry = extra.stars?.[i] ?? this.none; });
    const put = (q: readonly number[]): THREE.Vector3 => new THREE.Vector3(q[0] / K, q[2] / K, -q[1] / K); const a = put(s.a), b = put(s.b); const rel = (q: THREE.Vector3): THREE.Vector3 => q.clone().sub(v.eye).multiplyScalar(v.k);
    const whole = !this.stars && g.end.known ? g.end.radius / K : 0; const r1 = g.radiusA / K, r2 = g.radiusB / K;
    if (this.stars) { // neutron stars: they do bend light, about a third as much as a hole of their size would
      u.uHole.value[0].set(0, 0, 0, 0); u.uHole.value[1].set(0, 0, 0, 0); this.balls.forEach((m, i) => { m.visible = true; m.position.copy(i ? b : a); m.scale.setScalar(i ? r2 : r1); });
    } else {
      // From the moment one surface closes round both, the two discs flow into the one that is left.
      const flow = s.joined ? clamp((t - g.joined) / (0 - g.joined)) : 0, e = flow * flow * (3 - 2 * flow); const A = rel(a.multiplyScalar(1 - e)), B = rel(b.multiplyScalar(1 - e));
      u.uHole.value[0].set(A.x, A.y, A.z, (r1 + (whole - r1) * e) * v.k); u.uHole.value[1].set(B.x, B.y, B.z, e >= 0.999 ? 0 : r2 * (1 - e * 0.999) * v.k); for (const m of this.balls) m.visible = false;
    }
    u.uBulge.value.set(s.shakeAngle, 0, s.joined && !this.stars ? 0.16 * s.shake * clamp((t - g.joined) / -g.joined) : 0);
    const reach = REACH * K, r = g.ripple(this.strip.image.data as unknown as Float32Array, t, reach); this.strip.needsUpdate = true;
    u.uReach.value = reach; u.uAngle.value = r.angle; u.uNear.value = r.near; u.uKm.value = K; u.uTall.value = (3.1 * K) / g.at(0).strength; u.uFade.value = 1;
  }
  words(at: number): ReturnType<ShowRun['words']> { const t = this.t(at); return { clock: ago(t), now: this.g.now(t), sure: this.g.sure(t).all, facts: this.g.facts(t).map(({ label, value, note }) => ({ label, value, note })) }; }
  events(at: number): { when: string; text: string }[] { const t = this.t(at); return this.g.events.filter((e) => e.t <= t).slice(-5).map((e) => ({ when: e.t < -1.5 ? '' : ago(e.t).replace(' of a second', ''), text: e.text })); }
  camera(at: number): ReturnType<ShowRun['camera']> { const s = this.g.at(this.t(at)); return { dist: clamp((s.distance / this.km) * 5.5, 19, 46), min: 7, max: 130, yaw: YAW, pitch: PITCH }; }
  sky(): number { return 0; }
  dispose(): void { for (const m of this.made) m.dispose(); this.group.removeFromParent(); }
}

export const merge: Show = {
  id: 'merge', title: 'Two black holes become one', line: 'The wave they send through space, and its real sound.',
  needs: [
    { id: 'm1', label: 'Mass of the first', kind: 'range', min: 1, max: 150, value: 35.6, unit: 'Suns', log: true },
    { id: 'm2', label: 'Mass of the second', kind: 'range', min: 1, max: 150, value: 30.6, unit: 'Suns', log: true },
    { id: 'spin', label: 'How they spin', kind: 'range', min: -0.85, max: 0.85, value: -0.01, unit: '' },
  ],
  presets: realEvents.filter((e) => e.spec.kind !== 'mixed').map((e) => ({ id: e.id, label: e.id === 'GW170817' ? 'Two neutron stars' : e.title, set: { event: e.id, m1: e.spec.m1, m2: e.spec.m2, spin: e.spec.s1 ?? 0, kind: e.spec.kind ?? 'holes' } })),
  open: async (p, big) => new MergeRun(p, big),
};
