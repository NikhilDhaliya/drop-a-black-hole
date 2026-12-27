import * as THREE from 'three';
import type { Body, Frame, V3 } from '../types';
import { GM } from '../types';
import { NUMBERS, ORBIT, PART, PARTS, READ } from '../physics/belt';
import { Pulls } from '../physics/pulls';
import type { Belt } from './belt-worker';
import { KEPLER } from './kepler';

// The asteroids that are known (src/physics/belt.ts), a million and more, each one worked out by itself on the graphics chip. As long as nobody has changed anything they go along their orbits: where one is follows
// from the day alone. After that every one of them is pulled by the heavy bodies, step by step. They do not pull back, nor on each other: all asteroids together weigh far less than the Moon.
// What makes it quick: a quarter of them is moved and drawn in each picture, into a picture of its own, and the four are laid over each other; moving and drawing is one pass;
// each one takes as many steps as it needs; and nothing is kept of the past: whoever goes back in time has them run again from the beginning of the experiment.

const QUARTERS = 4, ROOM = 6, MOST = 64; // parts of the picture; heavy bodies at most; steps at most in one pass
const LEG = 2.5; // years in one pass at most
const LEAST = 2e-4; // AU/yr^2: a pull weaker than 1/25,000 of the Sun's is left out. Jupiter and Saturn count; Earth only when it comes near
const BUDGET = 6; // ms for all of them in one picture
const RING = [2.1, 3.3] as const; // AU, the main belt
const FAR = 25; // AU: what circles farther out than this belongs to the belt beyond Neptune. Thinly spread as they are, those get a light of their own, or none would be seen
const SLOW = 5; // seconds for one file: on such a line two files are enough

const DRAW = /* glsl */ `
layout(location=4) in float aH; uniform vec3 uShift; uniform float uK, uGlow, uFar, uLit; uniform mat4 uView; flat out vec3 vC; ${READ}
void show(vec3 p, float a, bool there){
  gl_PointSize = 1.; vC = vec3(0.); if (!there) { gl_Position = vec4(0., 0., 2., 1.); return; }
  gl_Position = uView * vec4(uShift + vec3(p.x, p.z, -p.y) * uK, 1.); gl_Position.z = 0.; if (gl_Position.w < 1e-4) gl_Position = vec4(0., 0., 2., 1.);
  uint h = uint(gl_VertexID) * 2654435769u; h ^= h >> 15; h *= 2246822519u; h ^= h >> 13; float dark = a > 3.5 || float(h >> 16) / 65536. < mix(.2, .75, (a - 2.) / 1.5) ? 1. : 0.; // stony ones inside, dark ones with carbon outside: how many of each is measured, which is which is by lot
  vC = mix(vec3(1., .82, .62), vec3(.55, .62, .7), dark) * shine(aH) * (a > ${FAR}. ? uFar : uGlow) * uLit; }`;
const SEED = /* glsl */ `#version 300 es
precision highp float; precision highp int; layout(location=0) in vec3 aQ; layout(location=1) in vec3 aW; uniform vec2 uT; uniform float uMu; out vec3 vP; out vec3 vV; ${DRAW} ${ORBIT}
void main(){ orbit(aQ, aW, uT, uMu, vP, vV); show(vP, axis(aQ.x), true); }`;
const STEP = /* glsl */ `#version 300 es
precision highp float; precision highp int; layout(location=0) in vec3 aQ; layout(location=2) in vec3 aP; layout(location=3) in vec3 aV; uniform vec4 uC[${4 * ROOM}]; uniform vec2 uSize[${ROOM}]; uniform int uN; uniform float uDt; out vec3 vP; out vec3 vV; ${DRAW} ${KEPLER}
vec3 at(int j, float s){ return uC[4 * j].xyz + s * (uC[4 * j + 1].xyz + s * (uC[4 * j + 2].xyz + s * uC[4 * j + 3].xyz)); }
/** The pull of all but the one it goes round; of that one only what is stronger than Newton's close to a hole (Paczynski and Wiita). */
vec3 others(vec3 p, int main, float s, float h){ vec3 g = vec3(0.); for (int j = 0; j < uN; j++) { float mu = uC[4 * j].w, rh = uSize[j].y; if (j == main && rh <= 0.) continue; vec3 d = at(j, s) - p; float l = length(d), e = max(l - rh, .3 * l), k = 1. / max(e * e * l, 4. * mu * h * h); g += d * (mu * (j == main ? max(k - 1. / (l * l * l), 0.) : k)); } return g; }
void main(){
  vec3 p = aP, v = aV; bool there = p.x < 1e8;
  if (there && uDt > 0.) {
    int b = 0; float best = -1., q = 0.; for (int j = 0; j < uN; j++) { vec3 d = uC[4 * j].xyz - p; float g = uC[4 * j].w / dot(d, d); if (g > best) { best = g; b = j; } } // the one that pulls the most
    float round = uDt * sqrt(best / length(uC[4 * b].xyz - p)), tight = mix(.02, .35, smoothstep(.4, 1.2, round)); // how far round it goes in this pass: only over a short piece is its way a straight line that tells how close it will come to another
    for (int j = 0; j < uN; j++) { // how fast the pull of the others changes, 1/years: that decides the steps
      vec4 a = uC[4 * j]; vec3 r = p - a.xyz, w = v - (uC[4 * j + 1].xyz + uC[4 * j + 2].xyz + uC[4 * j + 3].xyz) / uDt; float d = length(r), s = length(w), near = clamp(max(d - s * uDt * .5, length(cross(r, w)) / max(s, 1e-9)), d * tight, d); q = max(q, a.w * (j == b ? 5. * uSize[j].y / near : 1.) / (near * near * near + 1e-30)); }
    int n = clamp(int(ceil(uDt * sqrt(q) / .15)), 1, ${MOST}); float h = uDt / float(n); vec3 g = others(p, b, 0., h);
    for (int k = 0; k < n; k++) {
      float s0 = float(k) / float(n), s1 = float(k + 1) / float(n); vec3 o0 = at(b, s0), o1 = at(b, s1), u = (o1 - o0) / h; float mu = uC[4 * b].w, rh = uSize[b].y; // within one step the body it goes round moves straight on
      v += g * h * .5; vec3 r = p - o0, w = v - u; float into = dot(r, w), L2 = dot(cross(r, w), cross(r, w)), e2 = max(0., 1. + (dot(w, w) - 2. * mu / length(r)) * L2 / (mu * mu)), low = L2 / (mu * (1. + sqrt(e2)));
      if (mu > 0.) orbitOn(r, w, mu, h); else r += w * h; if (into < 0. && dot(r, w) > 0. && (low < uSize[b].x || low < 4. * rh)) there = false; if (length(r) < max(uSize[b].x, 1.5 * rh)) there = false; // it went through it, or so close to a hole that nothing comes back
      p = o1 + r; v = w + u; int was = b; best = -1.; for (int j = 0; j < uN; j++) { vec3 d = at(j, s1) - p; float l2 = dot(d, d), f = uC[4 * j].w / l2; if (f > best) { best = f; b = j; } if (l2 < uSize[j].x * uSize[j].x) there = false; }
      g = others(p, was, s1, h); v += g * h * .5; if (was != b) g = others(p, b, s1, h); }
    if (!there) { p = vec3(1e9); v = vec3(0.); } }
  vP = p; vV = v; show(p, axis(aQ.x), there); }`;
const DOT = `#version 300 es
precision mediump float; flat in vec3 vC; out vec4 o; void main(){ o = vec4(vC, 1.); }`;

interface Prog { p: WebGLProgram; u: Record<string, WebGLUniformLocation | null> }
interface Part { orbits: WebGLBuffer; n: number; /** the brightness of all of them together */ light: number; state: WebGLBuffer | null; /** the moment it has come to, and in which run */ t: number; run: number }
interface Quarter { target: THREE.WebGLRenderTarget; /** how many of its parts are in the picture */ drawn: number; /** and how bright they are together */ light: number }
interface Leg { to: number; n: number; curves: Float32Array; sizes: Float32Array }

/** What the page knows about this moment. */
export interface Now { /** years since the experiment began */ t: number; /** years from the day of the list to the beginning of the experiment, or to now while there is none */ day: number; changed: boolean; bodies: Body[]; gravity: number; horizon: (m: number) => number; light: number; /** 0 to 1: how much of them is to be seen */ show: number }

export class Swarm {
  readonly mesh: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  readonly pulls = new Pulls();
  private readonly gl: WebGL2RenderingContext; private readonly seed: Prog; private readonly step: Prog; private readonly vao: WebGLVertexArrayObject; private readonly tf: WebGLTransformFeedback;
  private readonly parts: Part[] = []; private spare: WebGLBuffer | null = null; private readonly quarters: Quarter[]; private turn = 0; private w = 0; private h = 0;
  private run = 0; private o0: V3 = [0, 0, 0]; private v0: V3 = [0, 0, 0]; private day0 = 0; private t0 = 0;
  private readonly worker: Worker; private asked = 0; private readonly timer: { TIME_ELAPSED_EXT: number; GPU_DISJOINT_EXT: number } | null; private clock: WebGLQuery | null = null; private timing = false; private readonly took: number[] = []; private settled = 0;
  /** ms on the graphics chip for one picture, middle value; NaN: this one does not tell. */
  cost = NaN;

  private want: number; private readonly most: number;
  /** `want`: files at the beginning, `most`: files at most. */
  constructor(private readonly renderer: THREE.WebGLRenderer, want: number, most: number) {
    const g = (this.gl = renderer.getContext() as WebGL2RenderingContext); g.getExtension('EXT_color_buffer_float'); this.timer = g.getExtension('EXT_disjoint_timer_query_webgl2');
    this.seed = this.program(SEED); this.step = this.program(STEP); this.vao = g.createVertexArray()!; this.tf = g.createTransformFeedback()!;
    this.quarters = Array.from({ length: QUARTERS }, () => { const target = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, format: THREE.RGBFormat, internalFormat: 'R11F_G11F_B10F', depthBuffer: false, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }); return { target, drawn: 0, light: 0 }; });
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending,
      uniforms: { uA: { value: this.quarters.map((q) => q.target.texture) }, uShow: { value: [0, 0, 0, 0] } }, vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }',
      fragmentShader: `uniform sampler2D uA[${QUARTERS}]; uniform float uShow[${QUARTERS}]; varying vec2 vUv; void main(){ vec3 c = vec3(0.); ${this.quarters.map((_, i) => `c += texture2D(uA[${i}], vUv).rgb * uShow[${i}];`).join(' ')} gl_FragColor = vec4(c, 1.); }` }));
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 3; this.mesh.visible = false;
    this.want = Math.min(PARTS, want); this.most = Math.min(PARTS, most); this.worker = new Worker(new URL('./belt-worker.ts', import.meta.url), { type: 'module' }); this.worker.onmessage = (e: MessageEvent<Belt>): void => this.take(e.data); this.ask();
  }
  /** How many there are now. */
  get count(): number { return this.parts.reduce((s, p) => s + p.n, 0); }
  private ask(): void { if (this.parts.length === this.asked && this.asked < this.want) this.worker.postMessage({ part: this.asked++ }); }
  private take({ data, light, took }: Belt): void {
    if (!data) { this.want = this.asked = this.parts.length; this.settled = 9; return; } if (this.parts.length >= this.want) return;
    const g = this.gl, b = g.createBuffer()!; g.bindBuffer(g.ARRAY_BUFFER, b); g.bufferData(g.ARRAY_BUFFER, data, g.STATIC_DRAW); g.bindBuffer(g.ARRAY_BUFFER, null); this.renderer.resetState(); this.parts.push({ orbits: b, n: data.length / NUMBERS, light, state: null, t: 0, run: -1 });
    if (took > SLOW) { this.settled = 9; this.want = Math.max(this.parts.length, Math.min(2, this.want)); } this.ask();
  }
  private program(vs: string): Prog {
    const g = this.gl, p = g.createProgram()!; for (const [t, s] of [[g.VERTEX_SHADER, vs], [g.FRAGMENT_SHADER, DOT]] as const) { const x = g.createShader(t)!; g.shaderSource(x, s); g.compileShader(x); g.attachShader(p, x); if (import.meta.env.DEV && !g.getShaderParameter(x, g.COMPILE_STATUS)) console.error(g.getShaderInfoLog(x)); }
    g.transformFeedbackVaryings(p, ['vP', 'vV'], g.INTERLEAVED_ATTRIBS); g.linkProgram(p); if (!g.getProgramParameter(p, g.LINK_STATUS)) console.error(g.getProgramInfoLog(p));
    const u: Prog['u'] = {}; for (let i = 0; i < (g.getProgramParameter(p, g.ACTIVE_UNIFORMS) as number); i++) { const n = g.getActiveUniform(p, i)!.name.replace('[0]', ''); u[n] = g.getUniformLocation(p, n); } return { p, u };
  }

  /** An experiment begins: from the orbits they are on now, gravity decides. */
  begin(now: Now, frame?: { x: V3; v: V3 }): void { const s = now.bodies.find((b) => b.id === 'sun'); if (!s) return; this.run++; this.o0 = [...s.pos]; this.v0 = [...s.vel]; this.t0 = now.t; this.day0 = now.day; this.pulls.start(now.t, now.bodies, now.horizon, now.gravity, frame); }
  note(t: number, bodies: readonly Body[], horizon: (m: number) => number, gravity: number, frame: { x: V3; v: V3 }): void { this.pulls.note(t, bodies, horizon, gravity, frame); }
  /** Something is changed at a moment that was passed already. */
  cut(t: number): void { this.pulls.cut(t); if (this.parts.some((p) => p.t > t)) this.run++; }
  /** The place they are counted from: it goes on evenly as the Sun did at the beginning, whatever becomes of the Sun; and is shifted when everything is. */
  private readonly origin = (t: number): V3 => { const x = this.pulls.shifted(t), d = t - this.t0; return [this.o0[0] + this.v0[0] * d + x[0], this.o0[1] + this.v0[1] * d + x[1], this.o0[2] + this.v0[2] * d + x[2]]; };

  /** Move and draw a quarter of them. `cam`: AU; `k`: scene units in one AU. */
  update(now: Now, f: Frame, camera: THREE.PerspectiveCamera, cam: V3, k: number, dist: number): void {
    const sun = now.bodies.find((b) => b.id === 'sun'), on = now.show > 0.004 && this.parts.length > 0 && (now.changed || !!sun); this.mesh.visible = on; if (!on) return;
    const g = this.gl, size = this.renderer.getDrawingBufferSize(new THREE.Vector2()); if (size.x !== this.w || size.y !== this.h) { this.w = size.x; this.h = size.y; for (const q of this.quarters) { q.target.setSize(this.w, this.h); q.drawn = 0; } }
    const view = new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse), from = now.changed ? this.origin(now.t) : sun!.pos, shift = [(from[0] - cam[0]) * k, (from[2] - cam[2]) * k, -(from[1] - cam[1]) * k];
    // As bright as is right for this many on this much of the screen: a soft band from afar, single dots from close by
    const perAu = 1 / (dist * f.pixel), dots = Math.PI * (RING[1] ** 2 - RING[0] ** 2) * 0.5 * perAu * perAu;
    this.read(); const Q = this.quarters, i = (this.turn = (this.turn + 1) % QUARTERS), q = Q[i], mine = this.parts.filter((_, j) => j % QUARTERS === i), had = this.renderer.getRenderTarget(); this.renderer.setRenderTarget(q.target);
    const time = this.timer && !this.clock ? g.createQuery() : null; if (time) { g.beginQuery(this.timer!.TIME_ELAPSED_EXT, time); this.clock = time; this.timing = false; }
    g.bindVertexArray(this.vao); g.disable(g.DEPTH_TEST); g.disable(g.SCISSOR_TEST); g.disable(g.CULL_FACE); g.colorMask(true, true, true, true); g.bindTransformFeedback(g.TRANSFORM_FEEDBACK, this.tf); g.enable(g.BLEND); g.blendEquation(g.FUNC_ADD); g.blendFunc(g.ONE, g.ONE); g.clearColor(0, 0, 0, 0); g.clear(g.COLOR_BUFFER_BIT);
    const look = (p: Prog): void => { const glow = Math.min(0.3, (0.07 * dots) / Math.max(1, Q.reduce((s, x) => s + x.light, 0))); g.uniformMatrix4fv(p.u.uView, false, view.elements); g.uniform3f(p.u.uShift, shift[0], shift[1], shift[2]); g.uniform1f(p.u.uK, k); g.uniform1f(p.u.uGlow, glow); g.uniform1f(p.u.uFar, Math.max(glow, 0.05)); g.uniform1f(p.u.uLit, 0.3 + 0.7 * Math.min(1, now.light)); };
    let passes = 0, drawn = 0, light = 0;
    if (!now.changed) {
      g.useProgram(this.seed.p); const whole = Math.floor(now.day); g.uniform2f(this.seed.u.uT, whole, now.day - whole); g.uniform1f(this.seed.u.uMu, GM * now.gravity * sun!.m); q.light = mine.reduce((s, p) => s + p.light, 0); look(this.seed);
      for (const p of mine) { this.bind(p, null); g.drawArrays(g.POINTS, 0, p.n); drawn++; }
    } else {
      // So many passes as there is time for. One part after the other is brought up to now: when time runs so fast that not all of them can follow, fewer are seen, and the page does not slow down.
      const room = Math.max(6, Math.min(60, Math.floor(BUDGET / this.each))), fresh = mine.filter((p) => p.run !== this.run || now.t < p.t - 1e-12); if (fresh.length) this.sow(fresh);
      const legs = new Map<number, Leg>(); g.useProgram(this.step.p); if (!q.drawn) q.light = mine.reduce((s, p) => s + p.light, 0); look(this.step);
      for (const p of mine) {
        if (passes >= room) break; const pace = (now.t - p.t) / (0.5 * room); // years in one pass, so that it arrives
        do { // the last pass is also the one that draws
          let l = legs.get(p.t); if (!l) legs.set(p.t, (l = this.leg(p.t, now.t, pace))); const last = l.to >= now.t; g.uniform4fv(this.step.u.uC, l.curves, 0, 16 * l.n); g.uniform2fv(this.step.u.uSize, l.sizes); g.uniform1i(this.step.u.uN, l.n); g.uniform1f(this.step.u.uDt, l.to - p.t);
          if (!last) g.enable(g.RASTERIZER_DISCARD); this.bind(p, p.state); g.bindBufferBase(g.TRANSFORM_FEEDBACK_BUFFER, 0, this.spare); g.beginTransformFeedback(g.POINTS); g.drawArrays(g.POINTS, 0, p.n); g.endTransformFeedback(); g.bindBufferBase(g.TRANSFORM_FEEDBACK_BUFFER, 0, null); g.disable(g.RASTERIZER_DISCARD);
          const s = p.state; p.state = this.spare; this.spare = s; p.t = l.to; passes++; if (last) { drawn++; light += p.light; break; } } while (passes < room);
      }
      q.light += (light - q.light) * 0.1;
    }
    if (time) { g.endQuery(this.timer!.TIME_ELAPSED_EXT); this.timing = true; this.asPasses = Math.max(1, passes || drawn); }
    g.bindTransformFeedback(g.TRANSFORM_FEEDBACK, null); g.bindVertexArray(null); g.bindBuffer(g.ARRAY_BUFFER, null); this.renderer.resetState(); this.renderer.setRenderTarget(had); q.drawn = drawn;
    const u = this.mesh.material.uniforms.uShow.value as number[]; for (let j = 0; j < QUARTERS; j++) u[j] = Q[j].drawn ? u[j] + (now.show - u[j]) * (1 - Math.exp(-f.dt * 5)) : 0;
  }
  private each = 0.9; private asPasses = 1; // ms for one pass of one part
  /** What pulls from `t` on, as far as one curve for each body reaches. */
  private leg(t: number, now: number, pace: number): Leg {
    const far = Math.min(now, t + Math.min(LEG, Math.max(0.4, pace))), chief = this.pulls.chief(t, far, this.origin, RING, ROOM, LEAST), ids = chief.length ? chief : ['sun'], strict = this.pulls.chief(t, far, this.origin, RING, ROOM, LEAST * 5).length, curves = new Float32Array(16 * ROOM), sizes = new Float32Array(2 * ROOM), to = this.pulls.curves(t, far, ids, this.origin, curves, strict, pace); this.pulls.sizes(to, ids, sizes); return { to, n: ids.length, curves, sizes };
  }
  /** Out of the orbits: where each of them is at the beginning of the experiment, and how fast. */
  private sow(mine: Part[]): void {
    const g = this.gl, s = this.seed; g.useProgram(s.p); const whole = Math.floor(this.day0); g.uniform2f(s.u.uT, whole, this.day0 - whole); g.uniform1f(s.u.uMu, GM); g.enable(g.RASTERIZER_DISCARD); this.spare ??= this.room();
    for (const p of mine) { p.run = this.run; p.t = this.t0; p.state ??= this.room(); this.bind(p, null); g.bindBufferBase(g.TRANSFORM_FEEDBACK_BUFFER, 0, p.state); g.beginTransformFeedback(g.POINTS); g.drawArrays(g.POINTS, 0, p.n); g.endTransformFeedback(); g.bindBufferBase(g.TRANSFORM_FEEDBACK_BUFFER, 0, null); }
    g.disable(g.RASTERIZER_DISCARD);
  }
  private room(): WebGLBuffer { const g = this.gl, b = g.createBuffer()!; g.bindBuffer(g.ARRAY_BUFFER, b); g.bufferData(g.ARRAY_BUFFER, PART * 24, g.DYNAMIC_COPY); g.bindBuffer(g.ARRAY_BUFFER, null); return b; }
  private bind(p: Part, state: WebGLBuffer | null): void {
    const g = this.gl, wide = 2 * NUMBERS; g.bindBuffer(g.ARRAY_BUFFER, p.orbits); g.enableVertexAttribArray(0); g.vertexAttribPointer(0, 3, g.UNSIGNED_SHORT, true, wide, 0); g.enableVertexAttribArray(4); g.vertexAttribPointer(4, 1, g.UNSIGNED_SHORT, true, wide, 12); if (!state) { g.enableVertexAttribArray(1); g.vertexAttribPointer(1, 3, g.UNSIGNED_SHORT, true, wide, 6); g.disableVertexAttribArray(2); g.disableVertexAttribArray(3); }
    else { g.disableVertexAttribArray(1); g.bindBuffer(g.ARRAY_BUFFER, state); g.enableVertexAttribArray(2); g.vertexAttribPointer(2, 3, g.FLOAT, false, 24, 0); g.enableVertexAttribArray(3); g.vertexAttribPointer(3, 3, g.FLOAT, false, 24, 12); } g.bindBuffer(g.ARRAY_BUFFER, null); // what is written to may not be bound here as well
  }
  /** How long the graphics chip needs, and with that how many it can take: more only where there is plenty of room. */
  private read(): void {
    const g = this.gl; if (!this.clock || !this.timing || !g.getQueryParameter(this.clock, g.QUERY_RESULT_AVAILABLE)) return;
    const ms = (g.getQueryParameter(this.clock, g.QUERY_RESULT) as number) / 1e6, bad = g.getParameter(this.timer!.GPU_DISJOINT_EXT) as boolean; g.deleteQuery(this.clock); this.clock = null; this.timing = false; if (bad) return; this.each += (ms / this.asPasses - this.each) * 0.05;
    this.took.push(ms); if (this.took.length < 40) return; this.cost = [...this.took].sort((a, b) => a - b)[20]; this.took.length = 0;
    if (this.parts.length === this.want && this.settled < 5 && this.want < this.most) { const to = Math.min(this.most, this.want * 2); if ((this.cost * to) / this.want < 3) { this.settled++; this.want = to; this.ask(); } }
  }
  /** Fewer of them, on a graphics card that cannot keep up. False: there are few already. */
  fewer(): boolean { if (this.parts.length <= QUARTERS) return false; const g = this.gl; this.settled = 9; this.want = this.asked = Math.max(QUARTERS, this.parts.length >> 1); for (const p of this.parts.splice(this.want)) { g.deleteBuffer(p.orbits); if (p.state) g.deleteBuffer(p.state); } return true; }
  /** For tests: place and speed of the first `n` of a part, seen from the origin. */
  peek(part: number, n: number): { t: number; at: Float32Array; orbits: Uint16Array } { const g = this.gl, p = this.parts[part], at = new Float32Array(n * 6), orbits = new Uint16Array(n * NUMBERS); g.bindBuffer(g.ARRAY_BUFFER, p.orbits); g.getBufferSubData(g.ARRAY_BUFFER, 0, orbits); if (p.state) { g.bindBuffer(g.ARRAY_BUFFER, p.state); g.getBufferSubData(g.ARRAY_BUFFER, 0, at); } g.bindBuffer(g.ARRAY_BUFFER, null); this.renderer.resetState(); return { t: p.t, at, orbits }; }
}
