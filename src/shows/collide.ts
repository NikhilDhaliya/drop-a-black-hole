// Galaxies that meet. All numbers come from physics/collide.ts: the galaxies pull on each other, slow down and tear; seventy thousand stars move in
// their changing pull, one million years at a time, on the graphics card, with the same formula as in the tests.
// Chosen for the eye: the arms of today's spirals (young stars light up where a turning wave passes), the soft glow between the stars, and the brightness.
import * as THREE from 'three';
import { Tag } from '../scene/tag';
import { fit, upright } from '../screen';
import type { Params } from '../physics/experiments';
import { STARS_GLSL } from '../physics/collide';
import type { Options } from '../physics/collide';
import type { Fact, Frame } from '../types';
import { filmed, type Show, type ShowRun, type ShowStage, type ShowView } from './show';
import type { Answer, Ask, Meeting } from './collide-worker';

const { min, max, exp, abs, floor, ceil, hypot, tan, PI } = Math;
const clamp = (x: number, a = 0, b = 1): number => min(b, max(a, x));
const smooth = (a: number, b: number, x: number): number => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const ROW = 20, TALL = 4096, KEPT = 28, MOMENTS = 700; // numbers a galaxy and row; rows in one column of the texture; kept moments
type V = [number, number, number];

const FLAT_V = `in vec3 position; void main(){ gl_Position = vec4(position.xy, 0., 1.); }`;
// The orbit is folded into columns, because not every phone takes a picture 14,000 lines high.
const PULL = STARS_GLSL.replace(/vec4 got\([^)]*\)\s*\{[^}]*\}/, `vec4 got(int k, int j, int row) { return texelFetch(orbit, ivec2((row / ${TALL}) * 5 * GALAXIES + k * 5 + j, row % ${TALL}), 0); }`);
const stepF = (n: number): string => `precision highp float; precision highp int; precision highp sampler2D; uniform sampler2D orbit, uPos, uVel; uniform int uRow, uSteps; uniform float uKick; const int GALAXIES = ${n};
layout(location = 0) out vec4 oPos; layout(location = 1) out vec4 oVel; ${PULL}
void main(){ ivec2 c = ivec2(gl_FragCoord.xy); vec4 p = texelFetch(uPos, c, 0), v = texelFetch(uVel, c, 0); int home = int(p.w + .5); if (uKick > 0.) v.xyz += starPull(p.xyz, home, uRow) * uKick;
  for (int i = 1; i <= uSteps; i++) { p.xyz += v.xyz; v.xyz += starPull(p.xyz, home, uRow + i); } oPos = p; oVel = v; }`;
const STAR_V = `uniform highp sampler2D uPos, uVel; uniform float uPart, uK, uPixel, uGain, uThird; uniform vec3 uMid[4], uE1[4], uE2[4]; uniform vec4 uArm[4]; uniform vec2 uHome[4]; attribute float aKind; varying vec3 vC; varying float vSoft;
float h(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
void main(){ ivec2 c = ivec2(position.xy); vec4 p = texelFetch(uPos, c, 0), v = texelFetch(uVel, c, 0); vec3 q = p.xyz + v.xyz * uPart; int g = int(p.w + .5); vec4 m = modelViewMatrix * vec4(q, 1.); gl_Position = projectionMatrix * m;
  float near = -m.z / uK, luck = h(position.xy), mixed = uHome[g].y; vec3 d = q - uMid[g]; float core = 1e3; for (int i = 0; i < 4; i++) { vec3 e = q - uMid[i]; if (uHome[i].x > 0.) core = min(core, length(e)); } float x = dot(d, uE1[g]), y = dot(d, uE2[g]), R = sqrt(x * x + y * y) + 1e-3;
  float young = step(1.5, aKind), bulge = step(.5, aKind) * (1. - young); vec4 A = uArm[g];
  float wave = cos(A.x * (atan(y, x) + A.y * log(R) - A.z)); float arm = mix(1., mix(.75 + .35 * wave, .22 + 2.2 * pow(.5 + .5 * wave, 3.), young), A.w * (1. - bulge) * smoothstep(1.5, 4., R) * (1. - smoothstep(16., 26., R)));
  vec3 col = mix(mix(vec3(1., .80, .60), vec3(1., .69, .42), bulge), mix(vec3(.50, .68, 1.), vec3(1., .78, .56), mixed * .85), young); // no gas left, no new blue stars
  float soft = step(luck, .075); float wide = mix(.13 + .19 * fract(luck * 77.), 3.4, soft), px = wide / max(near, .01) / uPixel, least = 1.3; vSoft = soft;
  float fade = min(1., px * px / (least * least)); gl_PointSize = clamp(px, least, 54.);
  float light = uHome[g].x * v.w * arm * mix(.05, 1., smoothstep(0., 11., core)) * mix(1.9, .17 * (1. - smoothstep(4., 48., core)), soft) * (young > .5 ? 1.25 : 1.) * (.35 + 1.3 * fract(luck * 41.));
  vC = col * light * fade * uGain * smoothstep(.5, 6., near); if (g >= 2) vC *= uThird; if (vC.r + vC.g + vC.b < 2e-5) gl_Position = vec4(2., 2., 2., 1.); }`;
const STAR_F = `varying vec3 vC; varying float vSoft; void main(){ float r = length(gl_PointCoord - .5) * 2.; gl_FragColor = vec4(vC * exp(-r * r * mix(3.2, 4.2, vSoft)) * smoothstep(1., .75, r), 1.); }`;
const RING_V = `uniform float uDpr; void main(){ gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); gl_PointSize = 30. * uDpr; }`;
const RING_F = `uniform float uShow, uDpr; void main(){ float r = length(gl_PointCoord - .5) * 30.; float ring = smoothstep(1.3, .4, abs(r - 10.)); float dot = smoothstep(2.2, 1., r); gl_FragColor = vec4(vec3(1., .93, .72) * (ring * .8 + dot) * uShow, 1.); }`;

// Far behind the Whirlpool: small faint galaxies, as on every long photograph of it. Their places are made up.
const FAR_V = `attribute vec4 aLook; uniform float uDpr, uZoom; varying vec4 vL; void main(){ vL = aLook; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); gl_PointSize = aLook.x * uDpr * uZoom * 2.4; }`;
const FAR_F = `varying vec4 vL; void main(){ vec2 q = (gl_PointCoord - .5) * 2.; float c = cos(vL.y), s = sin(vL.y); q = vec2(c * q.x + s * q.y, (c * q.y - s * q.x) / vL.z); float r = length(q); gl_FragColor = vec4(mix(vec3(.62, .70, 1.), vec3(1., .74, .50), vL.w) * (.17 * exp(-r * 3.4) + .10 * exp(-r * r * 60.)) * smoothstep(1., .6, r), 1.); }`;
/** The arms of today's spirals, from maps: how many, how tightly wound (degrees), how fast the wave turns (km/s in each kpc), how strong. Our own: Reid et al. 2019, Bland-Hawthorn and Gerhard 2016. */
const ARMS: Record<string, [number, number, number, number]> = { 'Milky Way': [4, 11, 28, 1], Andromeda: [2, 8, 20, 0.8], 'Triangulum (M33)': [2, 30, 25, 0.7] };
const cross = (a: V, b: V): V => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (a: V): V => { const l = hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };

/** Can this device's graphics card write exact numbers? Most can. */
const exact = ((): (() => boolean) => { let known: boolean | null = null; return () => { if (known === null) { const g = document.createElement('canvas').getContext('webgl2'); known = !!g?.getExtension('EXT_color_buffer_float'); g?.getExtension('WEBGL_lose_context')?.loseContext(); } return known; }; })();
interface Kept { rt: THREE.WebGLRenderTarget; row: number }

export class MeetingRun implements ShowRun {
  private readonly tags = [new Tag('#e8ecf5', true), new Tag('#e8ecf5', true)]; private readonly here = new Tag('#e8ecf5');
  readonly group = new THREE.Group(); seconds = 75; stages: ShowStage[] = []; title?: string; bloom = 0.3;
  private m!: Meeting; private readonly side: number; private readonly worker: Worker; private ticket = 0; private waiting: { go: () => void; no: (e: Error) => void } | null = null; private key = ''; private fate: Fact | null = null;
  private readonly inner = new THREE.Group(); private readonly dots: THREE.Points<THREE.BufferGeometry, THREE.ShaderMaterial>; private readonly ring: THREE.Points<THREE.BufferGeometry, THREE.ShaderMaterial>; private readonly behindAll: THREE.Points<THREE.BufferGeometry, THREE.ShaderMaterial>;
  private orbit: THREE.DataTexture | null = null; private begin: THREE.DataTexture[] = []; private fresh = false; private shown = 0;
  private readonly flat = new THREE.Scene(); private readonly lens = new THREE.OrthographicCamera(); private sheet: THREE.Mesh<THREE.BufferGeometry, THREE.RawShaderMaterial> | null = null;
  private kept: Kept[] = []; private pairs: THREE.WebGLRenderTarget[] = []; private front!: Kept; private current: Kept | null = null; private flip = [0, 0]; private every = 100; private pace = 40;

  private readonly card = exact(); private asked = NaN; private told = 0; private zoom = 0; private base = 0;

  constructor(big: boolean, private readonly wish: (p: Params) => Options) {
    this.side = !this.card ? 100 : big ? 264 : 160; const S = this.side, at = new Float32Array(S * S * 3); for (let i = 0; i < S * S; i++) { at[3 * i] = i % S; at[3 * i + 1] = floor(i / S); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(at, 3)); g.setAttribute('aKind', new THREE.BufferAttribute(new Float32Array(S * S), 1));
    const four = <T>(f: () => T): T[] => [f(), f(), f(), f()]; const glow = { transparent: true, depthTest: false, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor } as const;
    this.dots = new THREE.Points(g, new THREE.ShaderMaterial({ vertexShader: STAR_V, fragmentShader: STAR_F, ...glow, uniforms: { uPos: { value: null }, uVel: { value: null }, uPart: { value: 0 }, uK: { value: 1 }, uPixel: { value: 1 }, uGain: { value: 1 }, uThird: { value: 1 }, uMid: { value: four(() => new THREE.Vector3()) }, uE1: { value: four(() => new THREE.Vector3(1, 0, 0)) }, uE2: { value: four(() => new THREE.Vector3(0, 1, 0)) }, uArm: { value: four(() => new THREE.Vector4()) }, uHome: { value: four(() => new THREE.Vector2()) } } }));
    this.dots.frustumCulled = false; this.dots.visible = false; this.inner.add(this.dots);
    this.ring = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(3), 3)), new THREE.ShaderMaterial({ vertexShader: RING_V, fragmentShader: RING_F, ...glow, uniforms: { uShow: { value: 0 }, uDpr: { value: 1 } } }));
    const many = 520, fp = new Float32Array(many * 3), fl = new Float32Array(many * 4); let seed = 11; const chance = (): number => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    for (let i = 0; i < many; i++) { const z = 2 * chance() - 1, w = 2 * PI * chance(), r = Math.sqrt(1 - z * z) * 6000; fp.set([r * Math.cos(w), z * 6000, r * Math.sin(w)], 3 * i); fl.set([4 + 15 * chance() ** 4, PI * chance(), 0.28 + 0.7 * chance(), chance()], 4 * i); }
    this.behindAll = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(fp, 3)).setAttribute('aLook', new THREE.BufferAttribute(fl, 4)), new THREE.ShaderMaterial({ vertexShader: FAR_V, fragmentShader: FAR_F, ...glow, uniforms: { uDpr: { value: 1 }, uZoom: { value: 1 } } })); this.behindAll.frustumCulled = false; this.behindAll.renderOrder = -1; this.behindAll.visible = false; this.inner.add(this.behindAll);
    this.ring.frustumCulled = false; this.ring.renderOrder = 2; this.inner.add(this.ring); this.group.add(this.inner); for (const T of [...this.tags, this.here]) this.group.add(T.sprite);
    this.worker = new Worker(new URL('./collide-worker.ts', import.meta.url), { type: 'module' });
    this.worker.onmessage = (e: MessageEvent<Answer>): void => {
      const a = e.data; if ((a.kind === 'meeting' ? a.meeting.id : a.id) !== this.ticket) return;
      if (a.kind === 'fate') { this.fate = a.facts; return; }
      if (a.kind === 'stars') { const x = this.begin[0]; (x.image.data as Float32Array).set(a.pos); x.needsUpdate = true; this.told = a.t; this.asked = NaN; return; } const w = this.waiting; this.waiting = null; if (a.kind === 'broken') { w?.no(new Error(a.why)); return; } this.take(a.meeting); w?.go();
    };
    this.worker.onerror = (e): void => { const w = this.waiting; this.waiting = null; w?.no(new Error(e.message || 'The worker could not start.')); };
  }

  /** The old picture stays until the new way of the galaxies is known. */
  set(p: Params): Promise<void> {
    const options = this.wish(p), key = JSON.stringify(options); if (key === this.key) return Promise.resolve(); this.key = key;
    this.waiting?.go(); this.worker.postMessage({ id: ++this.ticket, options, side: this.side, card: this.card } satisfies Ask); return new Promise((go, no) => { this.waiting = { go, no }; });
  }
  private take(m: Meeting): void {
    this.m = m; this.fate = null; this.asked = NaN; this.told = m.start; this.stages = m.stages; this.title = m.local ? undefined : m.title; this.seconds = m.local ? 80 : 45; const S = this.side;
    this.orbit?.dispose(); this.begin.forEach((t) => t.dispose()); const float = (d: Float32Array, w: number, h: number): THREE.DataTexture => { const t = new THREE.DataTexture(d as Float32Array<ArrayBuffer>, w, h, THREE.RGBAFormat, THREE.FloatType); t.needsUpdate = true; return t; };
    const columns = ceil(m.rows / TALL), high = min(TALL, m.rows), wide = 5 * m.n, folded = new Float32Array(columns * wide * high * 4);
    for (let r = 0; r < m.rows; r++) folded.set(m.orbit.subarray(r * m.n * ROW, (r + 1) * m.n * ROW), ((r % TALL) * columns + floor(r / TALL)) * wide * 4);
    this.orbit = float(folded, columns * wide, high); this.begin = [float(m.pos, S, S), float(m.vel, S, S)]; const kind = this.dots.geometry.attributes.aKind as THREE.BufferAttribute; (kind.array as Float32Array).set(m.kind); kind.needsUpdate = true;
    this.inner.rotation.set(m.flat ? 0 : -PI / 2, 0, 0); this.fresh = true; this.every = max(20, ceil(m.rows / KEPT));
  }

  // ---- the stars on the graphics card
  private target(): THREE.WebGLRenderTarget { return new THREE.WebGLRenderTarget(this.side, this.side, { count: 2, type: THREE.FloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: false, generateMipmaps: false }); }
  private pass(r: THREE.WebGLRenderer, from: THREE.Texture[], to: THREE.WebGLRenderTarget, row: number, steps: number, kick = 0): void {
    const u = this.sheet!.material.uniforms; u.uPos.value = from[0]; u.uVel.value = from[1]; u.uRow.value = row; u.uSteps.value = steps; u.uKick.value = kick; r.setRenderTarget(to); r.render(this.flat, this.lens);
  }
  private start(r: THREE.WebGLRenderer): void {
    this.fresh = false; const n = this.m.n;
    if (this.sheet) { this.flat.remove(this.sheet); this.sheet.geometry.dispose(); this.sheet.material.dispose(); }
    this.sheet = new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3)), new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: FLAT_V, fragmentShader: stepF(n), depthTest: false, depthWrite: false, blending: THREE.NoBlending, uniforms: { orbit: { value: this.orbit }, uPos: { value: null }, uVel: { value: null }, uRow: { value: 0 }, uSteps: { value: 0 }, uKick: { value: 0 } } }));
    this.sheet.frustumCulled = false; this.flat.add(this.sheet); while (this.pairs.length < 4) this.pairs.push(this.target());
    if (!this.kept.length) this.kept.push({ rt: this.target(), row: 0 }); for (const k of this.kept) k.row = -1;
    this.pass(r, this.begin, this.kept[0].rt, 0, 0, 0.5); this.kept[0].row = 0; this.front = { rt: this.kept[0].rt, row: 0 }; this.current = null; // speeds are kept half a step ahead
  }
  /** Go on from a moment to a later one, in steps of one million years. */
  private walk(r: THREE.WebGLRenderer, from: Kept, row: number, pair: 0 | 2): Kept {
    let rt = from.rt; for (let q = from.row; q < row; q += 64) { const to = this.pairs[pair + (this.flip[pair / 2] ^= 1)]; this.pass(r, rt.textures, to, q, min(64, row - q)); rt = to; } return { rt, row: max(from.row, row) };
  }
  private stars(r: THREE.WebGLRenderer, want: number, dt: number): number {
    const old = r.getRenderTarget(), clear = r.autoClear; r.autoClear = false; if (this.fresh) this.start(r);
    // Look ahead a little in every picture, more when the time asked for is not worked out yet. As much as the graphics card can do without missing pictures.
    const late = want > this.front.row; this.pace = clamp(this.pace * (dt < 0.02 ? 1.12 : dt > (late ? 0.045 : 0.026) ? 0.7 : 1), 8, 1200); let ahead = this.pace * (late ? 1 : 0.4); const last = this.m.rows - 1;
    while (ahead > 0 && this.front.row < last) {
      const k = floor(this.front.row / this.every) + 1, to = min(last, k * this.every, this.front.row + ceil(ahead)); ahead -= to - this.front.row; this.front = this.walk(r, this.front, to, 0);
      if (to === k * this.every) { this.kept[k] ??= { rt: this.target(), row: -1 }; this.pass(r, this.front.rt.textures, this.kept[k].rt, to, 0); this.kept[k].row = to; }
    }
    const row = min(want, this.front.row), near = this.kept[floor(row / this.every)]; let c = this.current; if (!c || c.row > row || c.row < near.row) c = near; this.current = this.walk(r, c, row, 2);
    r.setRenderTarget(old); r.autoClear = clear; return row;
  }

  /** Without the graphics card: ask for the stars at this moment, and show the last answer until it comes. */
  private byWorker(at: number, want: number): number {
    const t = this.when(at); if (Number.isNaN(this.asked) && abs(t - this.told) > 1e-5) { this.asked = t; this.worker.postMessage({ id: this.ticket, want: t } satisfies Ask); }
    const row = floor((this.told - this.m.start) * 1000 + 1e-6); return abs(row - want) < 40 ? want : max(0, min(row, want));
  }

  // ---- numbers between two kept moments
  private place(at: number): [number, number] { const x = clamp(at) * MOMENTS, i = min(MOMENTS - 1, floor(x)); return [i, x - i]; }
  private when(at: number): number { const [i, s] = this.place(at); return this.m.t[i] * (1 - s) + this.m.t[i + 1] * s; }
  private middle(k: number, t: number): V { const m = this.m, x = clamp((t - m.start) * 1000, 0, m.rows - 1.001), r = floor(x), s = x - r, o = (r * m.n + k) * ROW, q = o + m.n * ROW, P = m.orbit; return [P[o] * (1 - s) + P[q] * s, P[o + 1] * (1 - s) + P[q + 1] * s, P[o + 2] * (1 - s) + P[q + 2] * s]; }

  update(at: number, dt: number, f: Frame, v: ShowView): void {
    const m = this.m, u = this.dots.material.uniforms, x = max(0, (this.when(at) - m.start) * 1000), want = min(m.rows - 1, floor(x)); const row = this.card ? this.stars(v.renderer, want, dt) : this.byWorker(at, want), led = m.local && filmed();
    // If the stars are still being worked out, show how far they are: the picture then runs after the hand.
    if (row < want) { let i = 0; const t = m.start + row / 1000; while (i < MOMENTS && m.t[i + 1] < t) i++; this.shown = i / MOMENTS; } else this.shown = at;
    const t = m.start + (row < want ? row : x) / 1000, from = this.card ? this.current!.rt.textures : this.begin; u.uPos.value = from[0]; u.uVel.value = from[1]; u.uPart.value = row < want || !this.card ? 0 : min(1, x - row);
    this.zoom = smooth(0.62, 0.22, v.dist / (this.base || this.away(this.shown))); u.uK.value = v.k; u.uPixel.value = f.pixel; u.uThird.value = led ? 0 : 1; /* the small third galaxy, of which a film does not speak */ u.uGain.value = (1 + 1.6 * smooth(200, 1300, v.dist)) * (264 / this.side) ** 1.2 * (m.flat ? 0.42 : led ? 1 + 0.5 * smooth(0.36, 0.44, at) * (1 - smooth(0.55, 0.75, at)) /* so that a film shows the thin tails */ : 1) /* the Whirlpool's stars lie so close that its middle would be one white plate, without arms */;
    const [i, s] = this.place(this.shown), P = m.orbit, all = m.mass.reduce((a, b) => max(a, b), 0);
    for (let k = m.n; k < 4; k++) (u.uHome.value as THREE.Vector2[])[k].set(0, 0);
    for (let k = 0; k < m.n; k++) {
      const o = (min(m.rows - 1, row) * m.n + k) * ROW, ax: V = unit([P[o + 4], P[o + 5], P[o + 6]]), e1 = unit(cross(abs(ax[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0], ax)), e2 = cross(ax, e1), mix = m.mixed[i * m.n + k] * (1 - s) + m.mixed[(i + 1) * m.n + k] * s, arm = ARMS[m.names[k]];
      (u.uMid.value as THREE.Vector3[])[k].set(...this.middle(k, t)); (u.uE1.value as THREE.Vector3[])[k].set(...e1); (u.uE2.value as THREE.Vector3[])[k].set(...e2); (u.uHome.value as THREE.Vector2[])[k].set(0.16 * (m.mass[k] / all) ** 0.6, mix);
      if (arm) (u.uArm.value as THREE.Vector4[])[k].set(arm[0], 1 / tan((arm[1] * PI) / 180), ((arm[2] * (t - m.start) * 1000) / 977.7922) % (2 * PI), arm[3] * (1 - smooth(0.02, 0.35, mix))); else (u.uArm.value as THREE.Vector4[])[k].set(0, 0, 0, 0);
    }
    // Names, as long as they are two things and stand apart, to the right of each and never over the edge of the picture. A film names our galaxy only when the two have met.
    const px = f.pixel * f.dpr, wide = f.height / f.dpr * v.camera.aspect, /* how far right of its galaxy a name stands: less at the right edge of the picture, so that it is not cut */ off = (p: THREE.Vector3, want: number, long: number): number => { const X = p.clone().sub(v.eye).multiplyScalar(v.k).project(v.camera).x; return min(want, max(4, wide * (1 - X) / 2 - long) * p.distanceTo(v.eye) * px); };
    const right = new THREE.Vector3(Math.cos(v.yaw), 0, -Math.sin(v.yaw)), sized = v.dist * tan((v.camera.fov * PI) / 360) / tan(((v.camera.aspect < 0.8 ? 58 : 42) * PI) / 360) /* as far as it looks: a long lens brings nearer */;
    const S = [0, 1, 2].map((d) => m.sun[i * 3 + d] * (1 - s) + m.sun[(i + 1) * 3 + d] * s) as V, sun = new THREE.Vector3(S[0], S[2], -S[1]);
    const up = new THREE.Vector3(0, 1, 0).applyQuaternion(v.camera.quaternion), clash = (p: THREE.Vector3): number => { const e = p.distanceTo(v.eye) * px, D = p.clone().sub(sun); return led ? max(smooth(14, 24, abs(D.dot(up)) / e), smooth(60, 80, abs(D.dot(right)) / e)) : 1; }; // in a film a name gives way to the Sun's
    this.tags.forEach((T, k) => { const c = this.middle(k, t), p = new THREE.Vector3(c[0], c[2], -c[1]), d = m.apart[i] * (1 - s) + m.apart[i + 1] * s; p.addScaledVector(right, off(p, max(26, 22 * px * p.distanceTo(v.eye)), 84)); T.put(m.names[k].replace(/^the /, 'The '), p, v.eye, px, !m.local ? 0 : led ? 0.9 * clash(p) * smooth(62, 100, d) * (k || this.shown > 0.36 ? 1 : 0) : 0.9 * smooth(90, 170, d) * (k ? 1 : smooth(150, 260, v.dist))); });
    this.behindAll.visible = m.names[0].includes('Whirlpool'); this.behindAll.material.uniforms.uDpr.value = f.dpr;
    this.dots.visible = true; const show = m.local ? 1 - smooth(500, 900, v.dist) * 0.45 : 0; this.ring.visible = show > 0; this.ring.material.uniforms.uShow.value = show; this.ring.material.uniforms.uDpr.value = f.dpr;
    this.here.put('The Sun', sun.addScaledVector(right, 16 * px * v.dist), v.eye, px, show ? 0.85 * (1 - (led ? smooth(300, 450, sized) : smooth(140, 260, sized))) : 0);
    if (show) this.ring.position.set(...S);
  }

  shape(at: number): { h: number; color: string } {
    const [i, s] = this.place(at), d = this.m.apart[i] * (1 - s) + this.m.apart[i + 1] * s, far = Math.max(...this.m.apart), least = Math.min(...this.m.apart), near = this.m.local ? exp(-d / 170) : 0.06 + 0.94 * clamp((far - d) / max(1, far - least)), mix = this.m.mixed[i * this.m.n];
    const c = [120 + 135 * near, 150 + 40 * near, 255 - 145 * max(near, mix)]; return { h: 0.08 + 0.86 * near, color: `rgb(${c.map((x) => Math.round(x * (0.6 + 0.4 * near))).join(' ')})` };
  }
  words(at: number): ReturnType<ShowRun['words']> {
    const w = this.m.words[Math.round(clamp(min(at, this.shown + 1 / MOMENTS)) * MOMENTS)], facts = [...w.facts]; if (this.fate && this.m.local) facts.splice(4, 0, this.fate);
    facts.push({ label: 'The picture', value: `${(this.side * this.side).toLocaleString('en-US')} example stars`, note: this.m.local ? 'Each feels the pull of every galaxy. The arms are drawn as on maps of today. New stars from the gas are not shown.' : 'Each feels the pull of both galaxies. Arms, tails and rings come from gravity alone.' });
    return { ...w, now: at === 0 || at < 0.02 ? this.m.about : w.now, facts };
  }
  events(at: number): { when: string; text: string }[] { return this.m.events.filter((e) => e.at <= at + 1e-6).slice(-5).map(({ when, text }) => ({ when, text })); }
  /** Far enough back for both galaxies. Looks further ahead than the moment itself, so that the view does not swing with every pass. */
  private away(at: number): number { const m = this.m, [i] = this.place(at); let far = 0, sum = 0; for (let k = -40; k <= 40; k += 4) { const q = clamp(i + k, 0, MOMENTS), w = exp(-((k / 22) ** 2)); far += w * m.apart[q]; sum += w; } far /= sum; return fit(m.local ? 88 + 1.06 * far : 72 + 1.15 * far, m.local ? 1.3 : 1.45); }
  /** Stand behind the first galaxy and look towards the other, so that both are in the picture: ours large and near, the other beyond it. */
  private behind(a: V, b: V): number { return Math.atan2(a[0] - b[0], b[1] - a[1]) + (upright() ? 0.32 : 0.62); }
  /** The direction of the line through both, to stand behind it. Which of the two is in front does not count, so that the view turns slowly and never swings round when they pass each other. */
  private line: { m: unknown; yaw: number[] } | null = null;
  private across(at: number): number {
    const m = this.m;
    if (this.line?.m !== m) {
      const raw: number[] = []; for (let i = 0; i <= MOMENTS; i++) { const a = this.middle(0, m.t[i]), b = this.middle(1, m.t[i]), was = raw[i - 1]; let y = Math.atan2(a[0] - b[0], b[1] - a[1]); if (i && m.apart[i] < 45) y = was; else if (i) y -= PI * Math.round((y - was) / PI); raw.push(y); }
      this.line = { m, yaw: raw.map((_, i) => { let s = 0, w = 0; for (let k = -30; k <= 30; k += 3) { const q = exp(-((k / 16) ** 2)); s += q * raw[clamp(i + k, 0, MOMENTS)]; w += q; } return s / w; }) };
    }
    const [i, s] = this.place(at), Y = this.line!.yaw; return Y[i] * (1 - s) + Y[Math.min(MOMENTS, i + 1)] * s;
  }
  /** Zooming in leads to the first galaxy; that is our own. */
  camera(at: number): ReturnType<ShowRun['camera']> {
    const m = this.m, seen = min(at, this.shown || at), t = this.when(seen), a = this.middle(0, t), b = this.middle(1, t), w = 0.5 * (1 - this.zoom), c: V = [a[0] + (b[0] - a[0]) * w, a[1] + (b[1] - a[1]) * w, a[2] + (b[2] - a[2]) * w]; const target: V = m.flat ? c : [c[0], c[2], -c[1]];
    if (m.local && !m.flat && filmed()) { // a film stands where it wants: at first it looks at our galaxy, and at the middle of the two once they are near
      const [i, s] = this.place(seen), d = m.apart[i] * (1 - s) + m.apart[i + 1] * s, to = seen > 0.345 ? 0.5 : 0.5 * smooth(320, 50, d); this.base = 400; return { dist: 60, min: 14, max: 3000, target: [a[0] + (b[0] - a[0]) * to, a[2] + (b[2] - a[2]) * to, -(a[1] + (b[1] - a[1]) * to)], yaw: 0, pitch: 0 };
    }
    if (m.local && !m.flat) { // it begins close to our own galaxy, with the other one far behind it, and draws back until both fit
      const near = fit(62, 1.5), all = this.away(seen) * (upright() ? 1 : 1.12 + 0.16 * smooth(0.2, 0.34, at)), s = smooth(0.012, 0.085, at), dist = exp(Math.log(near) + (Math.log(max(all, near)) - Math.log(near)) * s), part = all > near ? (dist - near) / (all - near) : 1, side = upright() ? 0.14 + 0.2 * s : 0.36 + 0.44 * s;
      this.base = dist; return { dist, min: 14, max: 3000, target: [a[0] + (c[0] - a[0]) * part, a[2] + (c[2] - a[2]) * part, -(a[1] + (c[1] - a[1]) * part)], yaw: this.across(seen) + side, pitch: 0.3 + 0.55 * s };
    }
    this.base = this.away(seen); return { dist: this.away(seen), min: 14, max: 3000, target, ...(at < 0.004 ? { yaw: m.flat ? 0 : m.local ? this.behind(a, b) : 0.6 } : {}), pitch: m.flat ? 0 : m.local ? 0.9 : 0.85 };
  }
  sky(): number { return 0; }
  dispose(): void {
    for (const T of [...this.tags, this.here]) T.dispose(); this.ticket++; this.waiting?.go(); this.waiting = null; this.worker.terminate(); this.orbit?.dispose(); this.begin.forEach((t) => t.dispose()); [...this.pairs, ...this.kept.map((k) => k?.rt)].forEach((t) => t?.dispose());
    this.sheet?.geometry.dispose(); this.sheet?.material.dispose(); this.dots.geometry.dispose(); this.dots.material.dispose(); this.ring.geometry.dispose(); this.ring.material.dispose(); this.behindAll.geometry.dispose(); this.behindAll.material.dispose(); this.group.removeFromParent();
  }
}

const yes = [{ value: 'yes', label: 'As measured' }, { value: 'no', label: 'None' }];
const TEAMS = { gaia4: 15, sawala: 67, gaia4team: 183, hubble: 17 } as const; // km a second sideways
export const andromeda: Show = {
  id: 'andromeda', title: 'Andromeda meets the Milky Way', line: 'What gravity does to the two galaxies in the next billions of years.',
  needs: [
    { id: 'sideways', label: "Andromeda's speed sideways", kind: 'range', min: 0, max: 200, value: 15, unit: 'km/s' },
    { id: 'mw', label: 'Milky Way, trillion Suns', kind: 'range', min: 0.4, max: 3, value: 1, unit: '', log: true },
    { id: 'm31', label: 'Andromeda, trillion Suns', kind: 'range', min: 0.4, max: 4, value: 1.3, unit: '', log: true },
    { id: 'dark', label: 'Dark matter', kind: 'choice', value: 'yes', options: yes },
  ],
  presets: [
    { id: 'gaia4', label: 'Newest measurement, 2026', set: { team: 'gaia4', sideways: 15, mw: 1, m31: 1.3, dark: 'yes' } }, { id: 'gaia4team', label: 'Same data, another team', set: { team: 'gaia4team', sideways: 183, mw: 1, m31: 1.3, dark: 'yes' } },
    { id: 'sawala', label: 'As known in 2025', set: { team: 'sawala', sideways: 67, mw: 1, m31: 1.3, dark: 'yes' } }, { id: 'hubble', label: 'As known in 2012', set: { team: 'hubble', sideways: 17, mw: 1, m31: 1.3, dark: 'yes' } },
    { id: 'nodark', label: 'Without dark matter', set: { team: 'gaia4', sideways: 15, mw: 1, m31: 1.3, dark: 'no' } },
  ],
  open: async (p, big) => { const r = new MeetingRun(big, (q) => { const team = (q.team ?? 'gaia4') as keyof typeof TEAMS, sideways = Number(q.sideways); return { preset: 'local', measured: team, ...(abs(sideways - TEAMS[team]) > 1.5 ? { sideways } : {}), mwMass: Number(q.mw), m31Mass: Number(q.m31), dark: q.dark !== 'no' }; }); await r.set(p); return r; },
};
export const pairs: Show = {
  id: 'pairs', title: 'Galaxies that met', line: 'How the Whirlpool, the Antennae and the Cartwheel got their shapes.',
  needs: [{ id: 'pair', label: 'Which', kind: 'choice', value: 'whirlpool', options: [{ value: 'whirlpool', label: 'Whirlpool' }, { value: 'antennae', label: 'Antennae' }, { value: 'cartwheel', label: 'Cartwheel' }] }, { id: 'dark', label: 'Dark matter', kind: 'choice', value: 'yes', options: yes }],
  open: async (p, big) => { const r = new MeetingRun(big, (q) => ({ preset: q.pair as 'whirlpool', dark: q.dark !== 'no' })); await r.set(p); return r; },
};
