// Is anybody else out there? The Drake equation in our own galaxy. Numbers, places, years and words: physics/others.ts. One show unit is 1,000 light years,
// the centre of the galaxy is the origin, the disc lies flat: x from the Sun's side to the centre, y north.
// Real: the galaxy, how fast calls spread, the size of our own ball of radio, the sky of the Sun close by. Chance, seeded: who begins where and when. Made up: that a call can be seen
// at all, its look, and the places of the single stars near the Sun. Where there are too many senders or calls, a fair share of them is drawn, and the page says so.
import * as THREE from 'three';
import type { Params } from '../physics/experiments';
import type { Frame } from '../types';
import { NEXT, ROW, SAID, SUN, TODAY, ahead, clockAt, factsAt, makeSkies, momentAt, nowAt, ourYears, quietAt, settingOf, yearAt } from '../physics/others';
import type { Skies } from '../physics/others';
import { GalaxyView, galaxyAxes } from '../scene/galaxy';
import { Tag } from '../scene/tag';
import { fit, upright } from '../screen';
import { filmed, type Show, type ShowRun, type ShowStage, type ShowView } from './show';

const { min, max, exp, log, log1p, PI, cos, sin, sqrt, abs } = Math;
const clamp = (x: number, a = 0, b = 1): number => min(b, max(a, x));
const smooth = (a: number, b: number, x: number): number => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const over = (a: number, b: number, x: number): number => smooth(log(a), log(b), log(max(x, 1e-9)));
const ADD = { transparent: true, depthTest: false, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor } as const;
const K = 1 / 1000; // units in a light year
const at3 = (a: { x: number; y: number; z: number }): THREE.Vector3 => new THREE.Vector3(a.x * K, a.z * K, -a.y * K);
const HOME = at3({ x: SUN[0], y: SUN[1], z: SUN[2] });
const FAR = 116;
/** A phone held sideways: the words take the left half, so the picture stands more to the right. */
const low = (): boolean => typeof innerHeight === 'number' && innerHeight < 500 && innerWidth > innerHeight * 1.4;

/** Where the page has its own words: no name is put there. From the left and the top, in points. */
const written = (x: number, y: number, W: number, H: number): boolean => { const [side, top, story, end] = upright() ? [W, 170, 0.655, 0.7] : low() ? [W * 0.46, 115, 0.42, 0.62] : [W * 0.4, 165, 0.64, 0.75]; return y > H * end || (x < side && (y < top || y > H * story)); };

// aR: where the call ends (negative: it goes on, but no more of it is drawn), its front, its strength, how warm.
// A call, where it cuts the disc: a fine bright edge that travels outward, the call itself behind it, and a weaker edge where it ends.
const CALL_V = `attribute vec3 aC; attribute vec4 aR; uniform float uPix; varying float vR; varying vec4 vW; varying vec3 vP;
void main(){ float a = position.x * 6.28318531; vec3 dir = vec3(cos(a), 0., sin(a)); vec4 m0 = modelViewMatrix * vec4(aC + dir * aR.y, 1.); vec3 n = normalize(normalMatrix * vec3(0., 1., 0.)); float flat_ = max(.16, abs(dot(n, normalize(m0.xyz)))), scale = length(modelMatrix[0].xyz), pad = 1.9 * uPix * length(m0.xyz) / scale / flat_;
  float r = position.y < .5 ? max(0., abs(aR.x) - pad) : aR.y + pad; vR = r; vW = aR; vP = aC + dir * r; gl_Position = projectionMatrix * modelViewMatrix * vec4(vP, 1.); }`;
const CALL_F = `uniform vec3 uWarm, uCool; uniform float uShow, uFill; varying float vR; varying vec4 vW; varying vec3 vP;
void main(){ float w = max(fwidth(vR), 1e-7), o = (vW.y - vR) / w, i = (vR - abs(vW.x)) / w; float in_ = smoothstep(-.6, .6, o) * (vW.x > 0. ? smoothstep(-.6, .6, i) : vW.x < 0. ? smoothstep(0., .6, (vR + vW.x) / (vW.y + vW.x)) : 1.);
  float lead = smoothstep(-.6, .5, o) * (1. - smoothstep(.4, 1.6, o)), end = vW.x > 0. ? smoothstep(-.6, .5, i) * (1. - smoothstep(.4, 1.5, i)) : 0.;
  float d = max(0., vW.y - vR), tail = min(1., vW.y * .16), glow = exp(-d / (1.1 * tail)) * .16 + exp(-d / (.28 * tail)) * .16; float fade = 1. - smoothstep(36., 57., length(vP.xz));
  float a = (lead * .72 + end * .2 + in_ * (glow + .035 * uFill * tail)) * vW.z * fade * uShow; if (a < .002) discard; gl_FragColor = vec4(mix(uCool, uWarm, vW.w) * a, 1.); }`;
// Somebody who sends: a small warm light with a dark rim, so that it stands out from the stars.
const LIGHT_V = `attribute float aA; uniform float uSize, uDpr; varying float vA; void main(){ vA = aA; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); gl_PointSize = uSize * uDpr * (.72 + .28 * min(1., aA)) * (aA > 1. ? 1. + (aA - 1.) * .5 : 1.); if (aA < .01) gl_Position = vec4(2., 2., 2., 1.); }`;
const LIGHT_F = `uniform vec3 uColor; uniform float uDark, uGain; varying float vA; void main(){ float r = length(gl_PointCoord - .5) * 2.; if (r > 1.) discard; float core = exp(-r * r * 26.), halo = exp(-r * r * 5.) * (1. - r); float a = min(1., vA); gl_FragColor = vec4((vec3(1.7, 1.5, 1.2) * core * 1.5 + uColor * halo * .75) * vA * uGain, halo * uDark * a); }`;
// The ball of our own radio: thin as a soap bubble.
const BALL_V = `varying vec3 vN, vE; void main(){ vec4 m = modelViewMatrix * vec4(position, 1.); vN = normalize(normalMatrix * normal); vE = normalize(-m.xyz); gl_Position = projectionMatrix * m; }`;
const BALL_F = `uniform vec3 uColor; uniform float uShow; varying vec3 vN, vE; void main(){ float c = abs(dot(normalize(vN), normalize(vE))), rim = pow(1. - c, 3.); gl_FragColor = vec4(uColor * (.018 + .34 * rim) * uShow, 1.); }`;
const STAR_V = `attribute vec3 aCol; attribute float aB; uniform float uR, uShow, uDpr, uPix; varying vec3 vC; void main(){ vec4 m = modelViewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * m; float d = length(position), in_ = 1. - smoothstep(uR * .985, uR, d), near = clamp(.9 / max(-m.z, .05), .25, 3.2); gl_PointSize = (1.3 + 2.1 * aB * near) * uDpr; vC = mix(aCol * .5, aCol * vec3(1.35, 1.15, .9), in_) * (.22 + aB * near) * uShow * smoothstep(.02, .12, -m.z) * (1. - smoothstep(.24, .32, d)); }`;
const STAR_F = `varying vec3 vC; void main(){ float r = length(gl_PointCoord - .5) * 2.; gl_FragColor = vec4(vC * exp(-r * r * 3.6) * smoothstep(1., .6, r), 1.); }`;
// So many senders that single lights run together.
const SEA_V = `varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`;
const SEA_F = `uniform vec3 uColor; uniform float uShow; varying vec3 vP; void main(){ float r = length(vP.xz); gl_FragColor = vec4(uColor * exp(-r / 17.) * (1. - smoothstep(40., 56., r)) * uShow, 1.); }`;
type Mat = THREE.ShaderMaterial;
const WARM = new THREE.Color('#ffc983'), COOL = new THREE.Color('#a9bfe8');
const rng = (seed: number) => (): number => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

class OthersRun implements ShowRun {
  readonly group = new THREE.Group(); readonly seconds = 90; stages: ShowStage[] = []; bloom = 0.34;
  private q!: Skies; private readonly root = new THREE.Group(); private readonly front = new THREE.Group(); private readonly galaxy: GalaxyView; private readonly turn: THREE.Quaternion;
  private readonly calls: THREE.Mesh<THREE.InstancedBufferGeometry, Mat>; private readonly lights: THREE.Points<THREE.BufferGeometry, Mat>; private readonly threads: THREE.LineSegments<THREE.BufferGeometry, THREE.LineBasicMaterial>;
  private readonly ball: THREE.Mesh<THREE.BufferGeometry, Mat>; private readonly near: THREE.Points<THREE.BufferGeometry, Mat>; private readonly sun: THREE.Points<THREE.BufferGeometry, Mat>; private readonly sea: THREE.Mesh<THREE.BufferGeometry, Mat>;
  private readonly tags = [new Tag('#fff8e6'), new Tag('#ffffff'), new Tag('#c9d6f0')]; private readonly most: { calls: number; lights: number }; private dist = FAR; private readonly fine: number; private ready = false; private live = new Int32Array(0); private inner = new Float32Array(0); private count: Float32Array = new Float32Array(0);

  constructor(p: Params, private readonly big: boolean) {
    this.most = { calls: big ? 320 : 160, lights: big ? 12_500 : 4000 }; this.galaxy = new GalaxyView(big); this.fine = this.galaxy.fine * 0.86; this.galaxy.star.y = 0.42;
    const g = galaxyAxes(); this.turn = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(g.x, g.z, g.y.clone().negate()));
    this.group.add(this.galaxy.group, this.root, this.front); this.front.renderOrder = 9;
    const n = big ? 200 : 128, ring = new THREE.InstancedBufferGeometry(), pos = new Float32Array((n + 1) * 6), idx: number[] = []; for (let i = 0; i <= n; i++) { pos.set([i / n, 0, 0, i / n, 1, 0], i * 6); if (i < n) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); }
    ring.setAttribute('position', new THREE.BufferAttribute(pos, 3)); ring.setIndex(idx); ring.setAttribute('aC', new THREE.InstancedBufferAttribute(new Float32Array(this.most.calls * 3), 3).setUsage(THREE.DynamicDrawUsage)); ring.setAttribute('aR', new THREE.InstancedBufferAttribute(new Float32Array(this.most.calls * 4), 4).setUsage(THREE.DynamicDrawUsage));
    this.calls = new THREE.Mesh(ring, new THREE.ShaderMaterial({ ...ADD, side: THREE.DoubleSide, vertexShader: CALL_V, fragmentShader: CALL_F, uniforms: { uPix: { value: 1e-3 }, uWarm: { value: WARM }, uCool: { value: COOL }, uShow: { value: 1 }, uFill: { value: 1 } } })); this.calls.renderOrder = 2;
    const dots = (count: number, uniforms: Record<string, THREE.IUniform>): THREE.Points<THREE.BufferGeometry, Mat> => { const b = new THREE.BufferGeometry(); b.setAttribute('position', new THREE.BufferAttribute(new Float32Array(count * 3), 3).setUsage(THREE.DynamicDrawUsage)); b.setAttribute('aA', new THREE.BufferAttribute(new Float32Array(count), 1).setUsage(THREE.DynamicDrawUsage)); return new THREE.Points(b, new THREE.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false, premultipliedAlpha: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, vertexShader: LIGHT_V, fragmentShader: LIGHT_F, uniforms: { uColor: { value: WARM }, uDark: { value: 0.5 }, uGain: { value: 1 }, uSize: { value: 12 }, uDpr: { value: 1 }, ...uniforms } })); };
    this.lights = dots(this.most.lights + 2000, {}); this.lights.renderOrder = 4; this.sun = dots(1, { uColor: { value: new THREE.Color('#ffe9b0') } }); this.sun.renderOrder = 5; (this.sun.geometry.getAttribute('position') as THREE.BufferAttribute).setXYZ(0, HOME.x, HOME.y, HOME.z);
    const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(600 * 6), 3).setUsage(THREE.DynamicDrawUsage)); lg.setAttribute('color', new THREE.BufferAttribute(new Float32Array(600 * 6), 3).setUsage(THREE.DynamicDrawUsage)); this.threads = new THREE.LineSegments(lg, new THREE.LineBasicMaterial({ ...ADD, vertexColors: true })); this.threads.renderOrder = 3;
    this.ball = new THREE.Mesh(new THREE.SphereGeometry(1, 96, 64), new THREE.ShaderMaterial({ ...ADD, vertexShader: BALL_V, fragmentShader: BALL_F, side: THREE.FrontSide, uniforms: { uColor: { value: WARM }, uShow: { value: 1 } } })); this.ball.position.copy(HOME); this.ball.renderOrder = 6;
    this.sea = new THREE.Mesh(new THREE.CircleGeometry(57, 96).rotateX(-PI / 2), new THREE.ShaderMaterial({ ...ADD, side: THREE.DoubleSide, vertexShader: SEA_V, fragmentShader: SEA_F, uniforms: { uColor: { value: WARM }, uShow: { value: 0 } } })); this.sea.renderOrder = 1;
    this.near = new THREE.Points(this.stars(big ? 7000 : 3000), new THREE.ShaderMaterial({ ...ADD, vertexShader: STAR_V, fragmentShader: STAR_F, uniforms: { uR: { value: 0 }, uShow: { value: 0 }, uDpr: { value: 1 }, uPix: { value: 1e-3 } } })); this.near.position.copy(HOME); this.near.renderOrder = 5;
    this.live = new Int32Array(this.most.calls); this.root.add(this.sea, this.calls, this.threads, this.lights, this.near, this.sun, this.ball); this.root.traverse((o) => { o.frustumCulled = false; }); for (const t of this.tags) this.front.add(t.sprite); this.set(p);
  }
  /** Stars round the Sun, as many reds and yellows as there are; the places are made up. */
  private stars(n: number): THREE.BufferGeometry {
    const r = rng(11), pos = new Float32Array(n * 3), col = new Float32Array(n * 3), b = new Float32Array(n);
    for (let i = 0; i < n; i++) { const d = 0.32 * Math.cbrt(r()), z = 2 * r() - 1, a = 2 * PI * r(), s = sqrt(1 - z * z), kind = r(); pos.set([d * s * cos(a), d * z, d * s * sin(a)], i * 3); col.set(kind < 0.72 ? [1, 0.62, 0.4] : kind < 0.86 ? [1, 0.8, 0.58] : kind < 0.94 ? [1, 0.94, 0.82] : [0.78, 0.87, 1], i * 3); b[i] = kind < 0.72 ? 0.12 + 0.2 * r() : kind < 0.94 ? 0.3 + 0.4 * r() : 0.7 + 0.5 * r(); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('aCol', new THREE.BufferAttribute(col, 3)); g.setAttribute('aB', new THREE.BufferAttribute(b, 1)); return g;
  }
  set(p: Params): void {
    const s = settingOf(p); this.q = makeSkies(s, this.big ? 80 : 48, this.most.lights); this.ready = false; const fl = this.q.flock; this.inner = new Float32Array(fl.length / ROW); for (let o = 0, i = 0; o < fl.length; o += ROW) this.inner[i++] = exp(-((fl[o] * K) ** 2 + (fl[o + 1] * K) ** 2) / 90);
    const heard = this.q.told.find((e) => e.heard && e.at > 0.07 && e.at < TODAY - 0.1), quiet = !momentAt(this.q, yearAt(this.q, 0)).calls;
    this.stages = [{ at: 0, label: quiet ? 'Silence' : 'Calls in the dark', when: clockAt(this.q, 0) }, ...(heard ? [{ at: heard.at, label: 'One is heard' }] : []), { at: TODAY, label: 'Our own call', when: 'since 1936' }, { at: NEXT, label: 'If we go on', when: 'the next 60,000 years' }];
    this.count = new Float32Array(361); for (let i = 0; i <= 360; i++) { const m = momentAt(this.q, yearAt(this.q, i / 360)); this.count[i] = m.sending + (i / 360 > TODAY + 0.05 && m.t < this.q.ours.to ? 1 : 0); } for (let i = 0; i <= 360; i++) this.count[i] = log1p(this.count[i]) / (log1p(this.count[i]) + 1.6);
  }
  /** How many are sending. */
  shape(at: number): { h: number; color: string } { const x = at * 360, i = min(359, Math.floor(x)), h = this.count[i] + (this.count[i + 1] - this.count[i]) * (x - i); const w = min(1, h * 2.4); return { h: 0.025 + 0.22 * h, color: `rgb(${Math.round(112 + 82 * w)} ${Math.round(126 + 36 * w)} ${Math.round(156 - 42 * w)})` }; }

  update(at: number, _dt: number, f: Frame, v: ShowView): void {
    const q = this.q, t = yearAt(q, at), px = f.pixel, k = v.k, L = q.s.lasts; this.dist = v.dist;
    // The disc lies flat in the show; the sky and the galaxy are where they are. So the camera turns with the disc, and the stars behind it stay true.
    v.camera.quaternion.premultiply(this.turn); if (low()) v.camera.rotateY(Math.atan(0.17 * innerWidth * px * f.dpr)); v.camera.updateMatrixWorld(); this.group.position.set(0, 0, 0); this.group.scale.setScalar(1); this.root.scale.setScalar(k); this.root.quaternion.copy(this.turn);
    const world = (p: THREE.Vector3): THREE.Vector3 => p.clone().sub(v.eye).multiplyScalar(k).applyQuaternion(this.turn), centre = world(new THREE.Vector3()); this.root.position.copy(centre);
    const out = over(2, 9, v.dist) /* from close by the clouds have no finer detail */, wide = over(6, 40, v.dist), g = this.galaxy, film = filmed(), quiet = film ? 0.3 + 0.7 * smooth(0.27, 0.33, at) : 1; /* a film speaks first of who sends, then of calls whose senders are gone */ g.eye.x = (1 - 0.62 * over(0.7, 6, v.dist) + 0.1 * over(25, 90, v.dist)) * (1 - 0.3 * over(0.7, 3, v.dist) * (1 - over(14, 50, v.dist))) * 0.95; g.fine = this.fine * (v.dist > 2.5 && v.dist < 48 ? 0.8 : 1) * (q.mean * q.share > 1000 ? 0.74 : 1) /* under many lights and rings nobody sees the finest grain of the clouds */; g.update(centre, k * K, out, f);
    // Lights
    const lp = this.lights.geometry.getAttribute('position') as THREE.BufferAttribute, la = this.lights.geometry.getAttribute('aA') as THREE.BufferAttribute, soft = clamp(L * 0.3, 60, 1100), cap = la.count, rp = this.calls.geometry.getAttribute('aC') as THREE.InstancedBufferAttribute, rr = this.calls.geometry.getAttribute('aR') as THREE.InstancedBufferAttribute; let n = 0, m = 0;
    const far = over(1.5, 8, v.dist), others = 1 - 0.5 * smooth(NEXT, NEXT + 0.12, at), size = Math.log10(max(1, q.mean)), many = (1 - 0.62 * smooth(1.6, 3.6, size)) * (1 - smooth(4.6, 6.4, size));
    const P = lp.array as Float32Array, A = la.array as Float32Array, C = rp.array as Float32Array, R = rr.array as Float32Array;
    if (!this.ready && at > 0.004) this.ready = ahead(q.s.luck, this.most.lights);
    const flock = q.flock, live = this.live, inner = this.inner, dense = smooth(2.5, 4, size), band = (n: number): number => min(clamp(125 / max(1, n), n > 90 ? 0.55 : 1.2, 30), n > 40 ? max(0.2, v.dist * 0.04) : max(1.2, v.dist * 0.5)); // no more of a call is drawn than its front, where there are many
    let calls = 0; if (far > 0.01) for (let o = 0; o < flock.length; o += ROW) {
      const since = t - flock[o + 3]; if (since <= 0) continue; const past = t - flock[o + 4];
      if (past < soft && n < cap) { P[n * 3] = flock[o] * K; P[n * 3 + 1] = flock[o + 2] * K; P[n * 3 + 2] = -flock[o + 1] * K; A[n++] = past <= 0 && since > soft * 5 ? 1 - dense * 0.72 * inner[o / ROW] : ((since < soft ? smooth(0, soft, since) : 1) * (past > 0 ? 1 - smooth(0, soft, past) : 1) + (since < soft * 5 ? 0.9 * exp(-since / soft) * smooth(0, soft * 0.2, since) : 0)) * (1 - dense * 0.72 * inner[o / ROW]); }
      if (flock[o + 5] && past < flock[o + 6] && since < flock[o + 6] + 25_000 && calls < live.length - 1) live[calls++] = o;
    }
    const wideMost = band(calls), call = (x: number, y: number, z: number, ro: number, ri: number, reach: number, mine: boolean, warm: number): void => {
      const r = ro * K, cut = r - ri * K > wideMost; if (cut && r - wideMost > reach * K) return; const o = m * 4, i = m++ * 3; C[i] = x * K; C[i + 1] = z * K; C[i + 2] = -y * K;
      R[o] = cut ? wideMost - r : ri * K; R[o + 1] = r; R[o + 2] = (0.34 + 0.66 * exp(-r / (mine ? 60 : 16))) * (mine ? 1.7 : many * far * others * (ri > 0 ? quiet : 1)) * smooth(0, 0.25, r) * (1 - smooth(reach * K * 0.86, reach * K, ri * K)); R[o + 3] = warm;
    };
    for (let c = 0; c < calls; c++) { const o = live[c], past = t - flock[o + 4]; call(flock[o], flock[o + 1], flock[o + 2], t - flock[o + 3], max(0, past), flock[o + 6], false, past < 0 ? 1 : max(0, 1 - past / 9000) * 0.9 + 0.1); }
    if (t > q.ours.from) call(q.ours.x, q.ours.y, q.ours.z, t - q.ours.from, max(0, t - q.ours.to), q.ours.far, true, 1);
    this.lights.geometry.setDrawRange(0, n); for (const [a, c] of [[lp, 3], [la, 1]] as const) { a.clearUpdateRanges(); a.addUpdateRange(0, n * c); a.needsUpdate = true; } this.calls.geometry.instanceCount = m; for (const [a, c] of [[rp, 3], [rr, 4]] as const) { a.clearUpdateRanges(); a.addUpdateRange(0, m * c); a.needsUpdate = true; }
    const full = smooth(4.4, 6.8, size), lu = this.lights.material.uniforms, cu = this.calls.material.uniforms, lots = smooth(1.5, 4, Math.log10(max(1, q.mean * q.share))); lu.uSize.value = 20 - 15 * lots + 1.5 * full; lu.uDpr.value = f.dpr; lu.uDark.value = 0.55 - 0.3 * lots; lu.uGain.value = (1 - 0.5 * lots + (this.big ? 0.55 : 0.1) * full) * far; this.lights.visible = far > 0.01; cu.uPix.value = px; cu.uShow.value = over(0.15, 2.5, v.dist); cu.uFill.value = 1 - 0.8 * lots; this.calls.visible = m > 0 && v.dist > 0.16;
    this.sea.material.uniforms.uShow.value = (this.big ? 0.24 : 0.18) * full * wide; this.bloom = 0.34 - 0.08 * lots - 0.14 * full; this.sea.visible = this.sea.material.uniforms.uShow.value > 0.002;
    // Two who can talk, and one call that is being told about
    const tp = this.threads.geometry.getAttribute('position') as THREE.BufferAttribute, tc = this.threads.geometry.getAttribute('color') as THREE.BufferAttribute; let j = 0; const line = (a: THREE.Vector3, b: THREE.Vector3, c: THREE.Color, sa: number, sb: number): void => { if (j > tp.count - 2) return; sa *= far; sb *= far; tp.setXYZ(j, a.x, a.y, a.z); tc.setXYZ(j++, c.r * sa, c.g * sa, c.b * sa); tp.setXYZ(j, b.x, b.y, b.z); tc.setXYZ(j++, c.r * sb, c.g * sb, c.b * sb); };
    for (const h of q.pairs) { const end = min(h.of.to, h.by.to), a = smooth(h.answered - 1, h.answered + 1500, t) * (1 - smooth(end, end + 1500, t)) * 0.5 * exp(-h.apart / 30_000); if (a > 0.004) line(at3(h.of), at3(h.by), WARM, a, a); }
    let telling: THREE.Vector3 | null = null, from: THREE.Vector3 | null = null, told = 0, gone = false; for (const e of q.told) { if (!e.heard || at < e.at || at > e.at + (film ? 0.09 : 0.05)) continue; const a = smooth(e.at, e.at + 0.006, at) * (1 - smooth(e.at + (film ? 0.076 : 0.036), e.at + (film ? 0.09 : 0.05), at)); if (a <= told) continue; told = a; telling = at3(e.heard.by); from = at3(e.heard.of); gone = !e.heard.still; }
    if (telling && from) line(from, telling, gone ? COOL : WARM, told * 0.45, told * 0.9);
    this.threads.geometry.setDrawRange(0, j); for (const a of [tp, tc]) { a.clearUpdateRanges(); a.addUpdateRange(0, j * 3); a.needsUpdate = true; } this.threads.visible = j > 0 && far > 0.01;
    // Our own place and our own call
    const y = at < TODAY ? 0 : ourYears(at), r = y * K, su = this.sun.material.uniforms; su.uDpr.value = f.dpr; su.uSize.value = 11 + 5 * (1 - wide) + 9 * lots * wide /* it has to stand out from many lights */; su.uDark.value = 0.5 + 0.45 * lots * wide; su.uGain.value = 1 + 0.5 * lots * wide; (this.sun.geometry.getAttribute('aA') as THREE.BufferAttribute).setX(0, y > 0 && t < q.ours.to ? 1 : 0.55); (this.sun.geometry.getAttribute('aA') as THREE.BufferAttribute).needsUpdate = true;
    const close = 1 - over(3, 14, v.dist); this.ball.visible = r > 0 && close > 0.01; this.ball.scale.setScalar(max(r, 1e-6)); this.ball.material.uniforms.uShow.value = close * (1 - smooth(1.2, 5, r)); const nu = this.near.material.uniforms; nu.uShow.value = 1 - over(0.9, 3.2, v.dist); nu.uR.value = max(1e-6, r); nu.uDpr.value = f.dpr; this.near.visible = nu.uShow.value > 0.01;
    // Names
    const eye = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0).applyQuaternion(v.camera.quaternion), spots: THREE.Vector3[] = [], put = (tag: Tag, text: string, p: THREE.Vector3, lift: number, o: number): void => { const w = world(p), d = w.length(), s = w.clone().project(v.camera), H = f.height / f.dpr, W = H * v.camera.aspect, X = s.x * W / 2, Y = s.y * H / 2; const free = s.z < 1 && (film ? H / 2 - Y < H * 0.8 : !written(X + W / 2, H / 2 - Y, W, H)) && !spots.some((c) => abs(c.y - Y) < 20 && abs(c.x - X) < 150) && X + W / 2 > 8 && W / 2 - X > 60; if (o > 0.02 && free) spots.push(new THREE.Vector3(X, Y, 0)); tag.put(text, w.addScaledVector(up, lift * px * f.dpr * d), eye, px * f.dpr, free ? o : 0); };
    put(this.tags[0], y > 0 && r > 0.3 && wide > 0.5 ? 'Our call began here' : 'The Sun', HOME, r > 0 && close > 0.5 ? -16 : 0, 1);
    const tell = film && (at < NEXT + 0.14 || at > 0.92) ? 0 : told * wide; put(this.tags[1], 'Heard here', telling ?? HOME, 0, telling ? tell : 0); put(this.tags[2], gone ? 'Nobody here any more' : from && from.distanceTo(HOME) < 1e-6 ? '' : 'The sender', from ?? HOME, 0, from && !film ? tell * 0.9 : 0);
  }

  words(at: number): ReturnType<ShowRun['words']> { const near = at >= TODAY && at < NEXT; return { clock: clockAt(this.q, at), now: nowAt(this.q, at), sure: near ? 'measured' : 'unknown', basis: near ? SAID.near : at >= NEXT ? SAID.next : SAID.play(this.q), facts: factsAt(this.q, at) }; }
  events(at: number): { when: string; text: string }[] { return this.q.told.filter((e) => e.at <= at + 1e-6).slice(upright() ? -2 : -3).map(({ when, text }) => ({ when, text })); }
  camera(at: number): ReturnType<ShowRun['camera']> {
    const far = fit(FAR, 1.9) * (upright() || low() ? 1 : clamp(860 / innerHeight, 1, 1.25)) /* on a low screen the words take more of the height */, close = fit(0.52, 1.2), y = ourYears(at) * K, back = at < NEXT ? 0 : smooth(-0.04, 0.42, (at - NEXT) / (1 - NEXT)), w = at < NEXT ? smooth(TODAY - 0.015, TODAY + 0.075, at) : 1 - back, dist = max(exp(log(far) * (1 - w) + log(close) * w), at > NEXT ? min(far, 6 * y) : 0);
    // Whoever comes close, by hand or with the show, comes close to the Sun.
    const home = 1 - over(24, 122, this.dist); return { dist, min: 0.06, max: 260, yaw: -1.35 + 0.5 * at, pitch: (upright() ? 0.78 - 0.5 * w : 0.5 - 0.26 * w) + 1.1 * w * (1 - w) /* on the way it looks down, so that the bright middle does not stand behind the words */, target: [HOME.x * home, HOME.y * home, HOME.z * home] };
  }
  sky(): number { return 0.25 + 0.6 * (1 - over(2, 9, this.dist)); }
  /** Where nothing at all happens, time on the bar runs faster. */
  hurry(at: number): number { return quietAt(this.q, at) ? 2.4 : 1; }
  dispose(): void { this.galaxy.dispose(); for (const t of this.tags) t.dispose(); for (const o of [this.calls, this.lights, this.threads, this.ball, this.near, this.sun, this.sea]) { o.geometry.dispose(); (o.material as THREE.Material).dispose(); } this.group.removeFromParent(); }
}

export const others: Show = {
  id: 'others', title: 'Is anybody else out there?', line: 'Others light up in the Milky Way, call out, and fall silent. You choose what nobody knows.',
  needs: [
    { id: 'life', label: 'Life begins on one world in', kind: 'range', min: 1, max: 1e12, value: 100, unit: '', log: true },
    { id: 'send', label: 'Life learns to send on one in', kind: 'range', min: 1, max: 1e6, value: 50, unit: '', log: true },
    { id: 'lasts', label: 'They keep sending for', kind: 'range', min: 100, max: 1e9, value: 5000, unit: 'years', log: true },
  ],
  more: [
    { id: 'worlds', label: 'Suitable worlds for each star (measured: about 0.3)', kind: 'range', min: 0.05, max: 1.5, value: 0.3, unit: '' },
    { id: 'luck', label: 'Another throw of the dice: other places and years, the same odds', kind: 'range', min: 1, max: 999, value: 1, unit: '' },
  ],
  presets: [
    { id: 'few', label: 'Few, and soon gone', set: { life: 100, send: 50, lasts: 5000, worlds: 0.3 } },
    { id: 'drake', label: 'Drake’s guess, 1961', set: { life: 1, send: 7, lasts: 100_000, worlds: 0.3 } },
    { id: 'many', label: 'Very hopeful', set: { life: 1, send: 1, lasts: 10_000_000, worlds: 0.3 } },
    { id: 'lasting', label: 'Rare, but they last', set: { life: 1000, send: 1000, lasts: 100_000_000, worlds: 0.3 } },
    { id: 'alone', label: 'We may be alone', set: { life: 1e12, send: 300, lasts: 10_000, worlds: 0.3 } },
  ],
  open: async (p, big) => new OthersRun(p, big),
};
