import * as THREE from 'three';
import { AU_KM, GM, type Body, type Frame, type V3 } from '../types';
import { AXIS, CALM, LET, OUTER, SATURN, spread } from '../physics/saturnring';
import { Pulls } from '../physics/pulls';
import { KEPLER } from './kepler';
import { RING_MAP, tex } from './planets';
import { hideUniform } from './trails';

// Saturn's ring out of single pieces (src/physics/saturnring.ts), each worked out by itself on the graphics chip. As long as nothing heavy comes near, every piece goes round on its circle, and where it is follows
// from the time alone. When something pulls hard enough at the ring they are let go: from then on Saturn and up to three others pull on each of them, step by step.
// They are counted from Saturn, which falls itself: so what is left of the pull of the others is only what differs from place to place. When Saturn is gone, they are counted from what took it.
// They do not pull back, nor on each other, and nothing is kept of the past: whoever goes back in time has them run again from the moment they were let go.

const ROOM = 4, MOST = 48, PASSES = 3, ASKED = 1024; // bodies at most, the one they are counted from among them; steps at most in one pass; passes at most in one picture; pieces that are asked where they are
const HARD = (GM * SATURN.m) / OUTER ** 3; // how hard Saturn holds the outermost piece, 1/yr^2
const FAST = 2 * Math.PI * 0.2; // while the ring is whole, no piece is shown going round faster than this, radians a second
const PIECE = 45 / AU_KM; // a dot is drawn this wide, AU, but never smaller than a point

const DRAW = /* glsl */ `
uniform sampler2D uMap; uniform vec3 uShift, uSun, uLight, uCentre; uniform vec4 uHide[4]; uniform float uK, uR, uPixel, uLeast, uShow; varying vec4 vC; varying float vWide;
void show(vec3 p, float r, bool there){
  vec3 at = uShift + vec3(p.x, p.z, -p.y) * uK; float far = length(at); gl_Position = projectionMatrix * viewMatrix * vec4(at, 1.); vWide = gl_PointSize = clamp(${PIECE.toExponential(5)} * uK / (far * uPixel), uLeast, uLeast * 3.);
  for (int i = 0; i < 4; i++) { float al = dot(uHide[i].xyz, at) / far; if (uHide[i].w > 0. && al > 0. && far > al && length(uHide[i].xyz - at * (al / far)) < uHide[i].w) there = false; }
  if (!there) gl_Position = vec4(0., 0., 2., 1.); uint h = uint(gl_VertexID) * 2654435769u; h ^= h >> 15; h *= 2246822519u; h ^= h >> 13;
  vec3 rel = at - uCentre; float along = dot(rel, uSun), sh = uR > 0. && along < 0. ? smoothstep(uR * .96, uR * 1.04, length(rel - uSun * along)) : 1.; // the shadow of Saturn
  vC = vec4(texture2D(uMap, vec2((r * ${AU_KM.toFixed(1)} / ${SATURN.km.toFixed(1)} - ${RING_MAP[0].toFixed(5)}) / ${(RING_MAP[1] - RING_MAP[0]).toFixed(5)}, .5)).rgb * uLight * (.03 + .97 * sh) * (.95 + .8 * float(h >> 16) / 65536.), uShow); }`;
const [ex, ey] = ((): [V3, V3] => { const l = Math.hypot(AXIS[0], AXIS[1]), a: V3 = [-AXIS[1] / l, AXIS[0] / l, 0]; return [a, [AXIS[1] * a[2] - AXIS[2] * a[1], AXIS[2] * a[0] - AXIS[0] * a[2], AXIS[0] * a[1] - AXIS[1] * a[0]]]; })(); // two directions in the plane of the ring; from the first to the second is the way it goes round
const vec = (v: readonly number[]): string => `vec3(${v.map((x) => x.toFixed(8)).join(', ')})`, MU = (GM * SATURN.m).toFixed(9);
/** On its circle: `s` is distance and angle, `t` the years it has been going round. */
const CIRCLE = /* glsl */ `void circle(vec2 s, float t, out vec3 p, out vec3 v){ float n = sqrt(${MU} / s.x) / s.x, a = s.y + n * t; vec2 w = normalize(vec2(cos(a), sin(a))); vec3 x = ${vec(ex)}, y = ${vec(ey)}; p = s.x * (w.x * x + w.y * y); v = s.x * n * (w.x * y - w.y * x); }`; // made one long: some graphics chips are not exact here, and then it would be no circle
const DOT = 'varying vec4 vC; varying float vWide; void main(){ if (vWide > 2.5) { vec2 q = gl_PointCoord - .5; if (dot(q, q) > .25) discard; } gl_FragColor = vC; }';
const SEED = `#version 300 es
precision highp float; layout(location=0) in vec2 aS; uniform float uT; out vec3 vP; out vec3 vV; ${CIRCLE} void main(){ circle(aS, uT, vP, vV); gl_Position = vec4(0., 0., 2., 1.); }`;
const STEP = /* glsl */ `#version 300 es
precision highp float; precision highp int; layout(location=1) in vec3 aP; layout(location=2) in vec3 aV; uniform vec4 uC[${4 * ROOM}]; uniform vec2 uSize[${ROOM}]; uniform int uN; uniform float uDt; uniform vec3 uToP, uToV; out vec3 vP; out vec3 vV; ${KEPLER}
vec3 at(int j, float s){ return uC[4 * j].xyz + s * (uC[4 * j + 1].xyz + s * (uC[4 * j + 2].xyz + s * uC[4 * j + 3].xyz)); }
/** One body's pull; close to a hole stronger than Newton's (Paczynski and Wiita). */
vec3 pull(int j, vec3 d, float h, bool more){ float mu = uC[4 * j].w, rh = uSize[j].y, l = length(d), e = max(l - rh, .3 * l), k = 1. / max(e * e * l, 4. * mu * h * h); return d * mu * (more ? max(k - 1. / (l * l * l), 0.) : k); }
/** The pull of all but the one it goes round, less what they do to the body all are counted from. */
vec3 others(vec3 p, int main, float s, float h){ vec3 g = vec3(0.); for (int j = 0; j < uN; j++) { vec3 a = at(j, s); if (j > 0) g -= pull(j, a, h, false); if (j != main) g += pull(j, a - p, h, false); else if (uSize[j].y > 0.) g += pull(j, a - p, h, true); } return g; }
int chief(vec3 p, float s){ int b = 0; float best = -1.; for (int j = 0; j < uN; j++) { float l = length(at(j, s) - p), g = uC[4 * j].w / (l * l * l); if (g > best) { best = g; b = j; } } return b; }
void main(){
  vec3 p = aP + uToP, v = aV + uToV; bool there = aP.x < 1e8;
  if (there && uDt > 0.) {
    int b = chief(p, 0.), n = 1; float h = uDt;
    if (uN > 1 || uSize[0].y > 0.) { // steps short enough for how fast the pull of the others changes; where that is not small, almost thirty in one turn
      float q = 0., own = 0.; for (int j = 0; j < uN; j++) { vec4 a = uC[4 * j]; vec3 r = p - a.xyz, w = v - (uC[4 * j + 1].xyz + uC[4 * j + 2].xyz + uC[4 * j + 3].xyz) / uDt; float d = length(r), s = length(w), near = clamp(max(d - s * uDt * .5, length(cross(r, w)) / max(s, 1e-9)), d * .05, d), g = a.w / (near * near * near + 1e-30); if (j != b) q = max(q, g); else own = max(own, g * 5. * uSize[j].y / near); }
      vec4 a = uC[4 * b]; float d = length(p - a.xyz); q = max(max(q, own), min(a.w / (d * d * d) * .2, q * 100.));
      n = clamp(int(ceil(uDt * sqrt(q) / .1)), 1, ${MOST}); h = uDt / float(n); }
    vec3 g = others(p, b, 0., h);
    for (int k = 0; k < n; k++) {
      float s1 = float(k + 1) / float(n); vec3 o0 = at(b, float(k) / float(n)), o1 = at(b, s1), u = (o1 - o0) / h; float mu = uC[4 * b].w, rh = uSize[b].y;
      v += g * h * .5; vec3 r = p - o0, w = v - u; float into = dot(r, w), L2 = dot(cross(r, w), cross(r, w)), e2 = max(0., 1. + (dot(w, w) - 2. * mu / length(r)) * L2 / (mu * mu)), low = L2 / (mu * (1. + sqrt(e2)));
      orbitOn(r, w, mu, h); if (((into < 0. && dot(r, w) > 0.) || (e2 < 1. && h * sqrt(mu) > 3. * pow(length(r), 1.5))) && (low < uSize[b].x || low < 4. * rh)) there = false; if (length(r) < max(uSize[b].x, 1.5 * rh)) there = false; // it struck, or came so close to a hole that nothing comes back
      p = o1 + r; v = w + u; for (int j = 0; j < uN; j++) if (length(at(j, s1) - p) < uSize[j].x) there = false;
      g = others(p, b, s1, h); v += g * h * .5; int was = b; b = chief(p, s1); if (was != b) g = others(p, b, s1, h); }
  }
  if (!there) { p = vec3(1e9); v = vec3(0.); } vP = p; vV = v; gl_Position = vec4(0., 0., 2., 1.); }`;

const EVERYWHERE = new THREE.Sphere(new THREE.Vector3(), Infinity); // where they are only the graphics chip knows
interface Prog { p: WebGLProgram; u: Record<string, WebGLUniformLocation | null> }
interface Half { p: WebGLBuffer; v: WebGLBuffer; shape: THREE.BufferGeometry }
/** The pieces are on their own since `t`; `turned`: years they had been going round by then; `hosts`: what they are counted from, and since when. */
interface Loose { t: number; turned: number; hosts: { t: number; id: string; p: V3; v: V3 }[] }
/** What the page knows about this moment: years since the experiment began, if there is one, and years since the last picture. */
export interface Dust { t: number; changed: boolean; bodies: Body[]; years: number }
/** How Saturn is drawn: its place and radius in the scene, the light on it, how much of it is to be seen, and how many times too large it is. */
export interface Look { pos: THREE.Vector3; radius: number; sun: THREE.Vector3; light: readonly [number, number, number]; show: number; grown: number; order: number }

export class Ringlets {
  readonly points: THREE.Points<THREE.BufferGeometry, THREE.ShaderMaterial>; readonly pulls = new Pulls(24_000, 1e-7);
  /** 0 to 1: how much of the plain sheet is still to be drawn under the dots. */
  sheet = 1; /** how much of the ring is still round Saturn */ left = 1; /** something heavy is near: its way is wanted in small steps */ near = false;
  private readonly gl: WebGL2RenderingContext; private readonly seed: Prog; private readonly step: Prog; private readonly vao: WebGLVertexArrayObject; private readonly tf: WebGLTransformFeedback; private readonly seeds: WebGLBuffer;
  private readonly whole: THREE.BufferGeometry; private readonly calm: THREE.ShaderMaterial; private readonly free: THREE.ShaderMaterial; private halves: [Half, Half] | null = null; private n: number;
  private turned = 0; private loose: Loose | null = null; private known = 0; private at = 0; private host = 0; private ready = false; private shown = 0; private apart = 0;
  private cloud: { x: V3; wide: number } | null = null; private asked: { sync: WebGLSync; at: string; copy: WebGLBuffer } | null = null; private rest = 0; private unseen = Infinity; private worked = 0; // where the loose pieces are, asked now and then, without waiting for the answer

  constructor(private readonly renderer: THREE.WebGLRenderer, n: number) {
    const g = (this.gl = renderer.getContext() as WebGL2RenderingContext), dots = spread(n); this.n = n;
    this.seed = this.program(SEED); this.step = this.program(STEP); this.vao = g.createVertexArray()!; this.tf = g.createTransformFeedback()!; this.seeds = g.createBuffer()!; g.bindBuffer(g.ARRAY_BUFFER, this.seeds); g.bufferData(g.ARRAY_BUFFER, dots, g.STATIC_DRAW); g.bindBuffer(g.ARRAY_BUFFER, null);
    const uniforms = { uMap: { value: tex('saturn-ring') }, uShift: { value: new THREE.Vector3() }, uSun: { value: new THREE.Vector3(1, 0, 0) }, uLight: { value: new THREE.Vector3(1, 1, 1) }, uCentre: { value: new THREE.Vector3() }, uHide: hideUniform, uK: { value: 1 }, uR: { value: 0 }, uPixel: { value: 1e-3 }, uLeast: { value: 1 }, uShow: { value: 1 }, uT: { value: 0 } };
    const mat = (vertexShader: string): THREE.ShaderMaterial => new THREE.ShaderMaterial({ uniforms, vertexShader, fragmentShader: DOT, transparent: true, depthWrite: false });
    this.calm = mat(`uniform float uT; ${DRAW} ${CIRCLE} void main(){ vec3 p, v; circle(position.xy, uT, p, v); show(p, position.x, true); }`); this.free = mat(`attribute vec2 seed; ${DRAW} void main(){ show(position, seed.x, position.x < 1e8); }`);
    this.whole = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(dots, 2)); this.points = new THREE.Points(this.whole, this.calm); this.whole.boundingSphere = EVERYWHERE; this.points.frustumCulled = false; this.points.visible = false; renderer.resetState();
  }
  get count(): number { return this.n; }
  private program(vs: string): Prog {
    const g = this.gl, p = g.createProgram()!; for (const [t, s] of [[g.VERTEX_SHADER, vs], [g.FRAGMENT_SHADER, '#version 300 es\nprecision mediump float; out vec4 o; void main(){ o = vec4(0.); }']] as const) { const x = g.createShader(t)!; g.shaderSource(x, s); g.compileShader(x); g.attachShader(p, x); if (import.meta.env.DEV && !g.getShaderParameter(x, g.COMPILE_STATUS)) console.error(g.getShaderInfoLog(x)); }
    g.transformFeedbackVaryings(p, ['vP', 'vV'], g.SEPARATE_ATTRIBS); g.linkProgram(p); if (!g.getProgramParameter(p, g.LINK_STATUS)) console.error(g.getProgramInfoLog(p));
    const u: Prog['u'] = {}; for (let i = 0; i < (g.getProgramParameter(p, g.ACTIVE_UNIFORMS) as number); i++) { const n = g.getActiveUniform(p, i)!.name.replace('[0]', ''); u[n] = g.getUniformLocation(p, n); } return { p, u };
  }

  /** An experiment begins. */
  begin(now: { t: number; bodies: Body[]; gravity: number; horizon: (m: number) => number }, frame?: { x: V3; v: V3 }): void { this.pulls.start(now.t, now.bodies, now.horizon, now.gravity, frame); this.loose = this.cloud = null; this.known = now.t; this.ready = this.near = false; this.left = 1; }
  note(t: number, bodies: readonly Body[], horizon: (m: number) => number, gravity: number, frame: { x: V3; v: V3 }): void { this.pulls.note(t, bodies, horizon, gravity, frame); }
  /** Something is changed at a moment that was passed already. */
  cut(t: number): void { this.cloud = null; this.pulls.cut(t); this.known = Math.min(this.known, t); if (this.loose && this.loose.t >= t) this.loose = null; else if (this.at > t) this.ready = false; if (this.loose) this.loose.hosts = this.loose.hosts.filter((h) => h.t <= t); }

  /** `cam`: AU; `k`: scene units in one AU; `look`: how Saturn is drawn now, or null if it is not there; `inside`: is such a thing in the picture? */
  update(now: Dust, look: Look | null, f: Frame, cam: V3, k: number, inside: (x: V3, wide: number) => boolean): void {
    const u = this.calm.uniforms, slow = Math.sqrt(HARD) * 2.6; // the innermost piece, radians a year
    if (now.changed) this.watch(now); else this.loose = null;
    const loose = this.loose && now.t >= this.loose.t ? this.loose : null; if (!loose) { this.turned += Math.min(now.years, (FAST * f.dt) / slow); this.left = 1; }
    const place = (): { host: Body | undefined; seen: number; here: boolean } => {
      const id = loose ? (loose.hosts[this.ready ? this.host : 0] ?? loose.hosts[0]).id : 'saturn', host = now.bodies.find((b) => b.id === id), c = loose && id !== 'saturn' ? this.cloud : null, mid = [0, 1, 2].map((i) => (host?.pos[i] ?? 0) + (c?.x[i] ?? 0)); // when Saturn is gone they are not round the one they are counted from
      const size = Math.max(OUTER, (loose && this.cloud?.wide) || 0), wide = size / (f.pixel * Math.max(1e-9, Math.hypot(mid[0] - cam[0], mid[1] - cam[1], mid[2] - cam[2]))) / f.dpr; // on the screen, CSS pixels
      return { host, here: inside(mid as V3, loose ? 3 * size : size), seen: host && (look?.show ?? 1) > 0.01 && (look?.grown ?? 1) < 1.5 ? smooth(loose ? 8 : 45, loose ? 20 : 110, wide) : 0 };
    };
    let { host, seen, here } = place(), there = seen > 0; if (there) this.unseen = 0; else this.unseen++; // from far away it is enough to know what becomes of a few of them
    if (loose) { const done = this.follow(loose, now, this.unseen > 90 ? ASKED : this.n); ({ host, seen, here } = place()); there = done && seen > 0 && this.worked === this.n; if (!done && this.worked === this.n) this.unseen = 0; } this.apart += ((loose ? 1 : 0) - this.apart) * (1 - Math.exp(-f.dt * 2.5)); if (!loose && this.apart < 0.01) this.apart = 0;
    this.shown = there ? this.shown + (seen - this.shown) * (1 - Math.exp(-f.dt * 6)) : 0; const p = this.points; p.visible = this.shown > 0.01 && here; this.sheet = (look?.grown ?? 1) > 1.5 ? this.left : (1 - 0.5 * this.shown) * (1 - this.apart) + (1 - this.shown) * this.apart * this.left; if (!p.visible || !host) return;
    p.material = loose ? this.free : this.calm; p.geometry = loose ? this.halves![0].shape : this.whole; p.geometry.setDrawRange(0, this.n); p.renderOrder = (look?.order ?? 10) + 0.5;
    u.uShift.value.set((host.pos[0] - cam[0]) * k, (host.pos[2] - cam[2]) * k, -(host.pos[1] - cam[1]) * k); u.uK.value = k; u.uT.value = this.turned; u.uPixel.value = f.pixel; u.uLeast.value = Math.max(1, f.dpr * 1.05); u.uShow.value = this.shown * (look?.show ?? 1) * (0.75 + 0.25 * this.apart);
    if (look) { u.uCentre.value.copy(look.pos); u.uR.value = look.radius; u.uSun.value.copy(look.sun); u.uLight.value.set(...look.light); } else u.uR.value = 0;
  }
  /** Is something pulling at it? */
  private watch(now: Dust): void {
    const P = this.pulls, from = Math.min(this.known, now.t); this.near = now.bodies.some((b) => b.id === 'saturn') && P.stirred('saturn', now.t, now.t, HARD * CALM * 0.1) < Infinity;
    if (!this.loose && now.t > this.known) { const t = P.stirred('saturn', from, now.t, HARD * LET, GM * SATURN.m); this.known = now.t; if (t < Infinity) { const s = P.where('saturn', t); this.ready = false; this.cloud = null; if (s) this.loose = { t, turned: this.turned, hosts: [{ t, id: 'saturn', p: [0, 0, 0], v: [0, 0, 0] }] }; } }
  }
  /** Bring the first `n` of the loose pieces to now. False: they are not there yet. */
  private follow(L: Loose, now: Dust, n: number): boolean {
    const g = this.gl, P = this.pulls; this.halves ??= [this.half(), this.half()]; g.bindVertexArray(this.vao); g.bindTransformFeedback(g.TRANSFORM_FEEDBACK, this.tf); g.enable(g.RASTERIZER_DISCARD);
    if (!this.ready || now.t < this.at - 1e-13 || n > this.worked) { this.ready = true; this.cloud = null; this.at = L.t; this.host = 0; g.useProgram(this.seed.p); g.uniform1f(this.seed.u.uT, L.turned); g.bindBuffer(g.ARRAY_BUFFER, this.seeds); g.enableVertexAttribArray(0); g.vertexAttribPointer(0, 2, g.FLOAT, false, 0, 0); g.disableVertexAttribArray(1); g.disableVertexAttribArray(2); this.worked = n; this.into(this.halves[0]); }
    this.worked = n; let quiet = false; g.useProgram(this.step.p); const u = this.step.u, C = new Float32Array(16 * ROOM), S = new Float32Array(2 * ROOM), still = (): V3 => [0, 0, 0];
    for (let pass = 0; pass < PASSES && this.at < now.t; pass += quiet ? 0.25 : 1) {
      const here = L.hosts[this.host], end = Math.min(now.t, P.last(here.id, this.at)); let to = here, p = still(), v = still();
      if (end <= this.at) { // what they are counted from is gone: from now on, from what pulls the hardest there
        let next = L.hosts[this.host + 1]; if (!next) { const was = P.where(here.id, this.at), c = this.cloud?.x ?? [0, 0, 0], by = was && P.round(was.x.map((x, i) => x + c[i]) as V3, this.at)[0]?.[0], it = by ? P.where(by, this.at) : null; if (!was || !by || !it) break; next = { t: this.at, id: by, p: was.x.map((x, i) => x - it.x[i]) as V3, v: was.v.map((x, i) => x - it.v[i]) as V3 }; L.hosts.push(next); }
        this.host++; to = next; p = next.p; v = next.v; this.cloud = { x: p.map((x, i) => x + (this.cloud?.x[i] ?? 0)) as V3, wide: this.cloud?.wide ?? OUTER }; }
      const last = to === here ? end : Math.min(now.t, P.last(to.id, this.at)), own = to.id === 'saturn', o = (t: number): V3 => P.where(to.id, t)?.x ?? still(); let till = last, ids = [to.id]; quiet = own;
      if (own) { const t = P.stirred('saturn', this.at, last, HARD * CALM, P.where('saturn', this.at)?.mu); if (t < Infinity) { if (t > this.at) till = t; else quiet = false; } }
      if (!quiet) { // as far as the steps of one pass reach; when time runs so fast that they do not, in longer steps
        const most = own ? (MOST * 0.22) / (Math.sqrt(HARD) * 2.6) : 0.01, reach = Math.min(last, this.at + Math.max(most, (now.t - this.at) / (4 * PASSES))), T = P.tides(to.id, this.at, reach), c = this.cloud; if (!own && c) for (const t of [this.at, reach]) for (const [id, x] of P.round(o(t).map((q, i) => q + c.x[i]) as V3, t, c.wide * 0.3)) if (id !== to.id && x > (T.get(id) ?? 0)) T.set(id, x); // also what is near them, wherever they are
        const strong = [...T].sort((a, b) => b[1] - a[1]).slice(0, ROOM - 1); ids = [to.id, ...strong.filter(([, x]) => x > HARD * CALM * 0.1 || !own).map(([id]) => id)];
        const tol = Math.min(3e-4, 7e-4 * Math.cbrt((GM * SATURN.m) / Math.max(1e-30, strong[0]?.[1] ?? 0))); till = P.curves(this.at, reach, ids, o, C, ids.length, 0, tol, 1e-8, tol); }
      else { C.fill(0); C[3] = P.where(to.id, this.at)?.mu ?? 0; }
      P.sizes(this.at, ids, S); g.uniform4fv(u.uC, C); g.uniform2fv(u.uSize, S); g.uniform1i(u.uN, ids.length); g.uniform1f(u.uDt, till - this.at); g.uniform3f(u.uToP, ...p); g.uniform3f(u.uToV, ...v);
      const a: Half = this.halves[0], b: Half = this.halves[1]; g.disableVertexAttribArray(0); for (const [i, x] of [[1, a.p], [2, a.v]] as const) { g.bindBuffer(g.ARRAY_BUFFER, x); g.enableVertexAttribArray(i); g.vertexAttribPointer(i, 3, g.FLOAT, false, 0, 0); } this.into(b); this.halves = [b, a]; this.at = till;
    }
    g.disable(g.RASTERIZER_DISCARD); g.bindTransformFeedback(g.TRANSFORM_FEEDBACK, null); g.bindVertexArray(null); g.bindBuffer(g.ARRAY_BUFFER, null);
    this.ask(L.hosts[this.host].id); this.renderer.resetState(); return now.t - this.at < Math.max(0.02, 8 * now.years); // a little late is not seen: they are drawn round where Saturn is now
  }
  private into(h: Half): void { const g = this.gl; g.bindBuffer(g.ARRAY_BUFFER, null); g.bindBufferBase(g.TRANSFORM_FEEDBACK_BUFFER, 0, h.p); g.bindBufferBase(g.TRANSFORM_FEEDBACK_BUFFER, 1, h.v); g.beginTransformFeedback(g.POINTS); g.drawArrays(g.POINTS, 0, this.worked); g.endTransformFeedback(); g.bindBufferBase(g.TRANSFORM_FEEDBACK_BUFFER, 0, null); g.bindBufferBase(g.TRANSFORM_FEEDBACK_BUFFER, 1, null); }
  private half(): Half {
    const g = this.gl, room = (): WebGLBuffer => { const b = g.createBuffer()!; g.bindBuffer(g.ARRAY_BUFFER, b); g.bufferData(g.ARRAY_BUFFER, this.n * 12, g.DYNAMIC_COPY); g.bindBuffer(g.ARRAY_BUFFER, null); return b; }, p = room(), v = room();
    const shape = new THREE.BufferGeometry(); shape.setAttribute('position', new THREE.GLBufferAttribute(p, g.FLOAT, 3, 4, this.n) as unknown as THREE.BufferAttribute); shape.setAttribute('seed', this.whole.getAttribute('position')); shape.boundingSphere = EVERYWHERE; return { p, v, shape };
  }
  /** Where they are, and how many are still near Saturn, by the first of them. The graphics chip gives the answer a few pictures later, so that the page does not have to wait. */
  private ask(host: string): void {
    const g = this.gl, q = this.asked;
    if (q) {
      if (g.getSyncParameter(q.sync, g.SYNC_STATUS) !== g.SIGNALED) return; g.deleteSync(q.sync); this.asked = null; const at = new Float32Array(3 * ASKED); g.bindBuffer(g.COPY_READ_BUFFER, q.copy); g.getBufferSubData(g.COPY_READ_BUFFER, 0, at); g.bindBuffer(g.COPY_READ_BUFFER, null); g.deleteBuffer(q.copy); if (q.at !== host) return;
      const all = Array.from({ length: ASKED }, (_, i) => i).filter((i) => at[3 * i] < 1e8), mid = (v: number[]): number => v.sort((a, b) => a - b)[v.length >> 1] ?? 0, own = host === 'saturn', x = own ? [0, 0, 0] as V3 : [0, 1, 2].map((k) => mid(all.map((i) => at[3 * i + k]))) as V3, far = all.map((i) => Math.hypot(at[3 * i] - x[0], at[3 * i + 1] - x[1], at[3 * i + 2] - x[2]));
      this.left = own ? far.filter((d) => d < 3 * OUTER).length / ASKED : 0; this.cloud = { x, wide: mid(far) };
    } else if (++this.rest > 20 || !this.cloud) { this.rest = 0; const copy = g.createBuffer()!; g.bindBuffer(g.COPY_READ_BUFFER, this.halves![0].p); g.bindBuffer(g.COPY_WRITE_BUFFER, copy); g.bufferData(g.COPY_WRITE_BUFFER, 12 * ASKED, g.STREAM_READ); g.copyBufferSubData(g.COPY_READ_BUFFER, g.COPY_WRITE_BUFFER, 0, 0, 12 * ASKED); g.bindBuffer(g.COPY_READ_BUFFER, null); g.bindBuffer(g.COPY_WRITE_BUFFER, null); this.asked = { sync: g.fenceSync(g.SYNC_GPU_COMMANDS_COMPLETE, 0)!, at: host, copy }; g.flush(); }
  }
  /** Fewer of them, on a graphics card that cannot keep up. False: there are few already. */
  fewer(): boolean { if (!this.points.visible || this.n <= 1 << 14) return false; this.n >>= 1; return true; }
  /** For tests: place and speed of the first `n`, and what they are counted from. */
  peek(n: number): { t: number; from: number; host: string; turned: number; at: Float32Array; v: Float32Array } { const g = this.gl, L = this.loose!, at = new Float32Array(3 * n), v = new Float32Array(3 * n); for (const [b, a] of [[this.halves![0].p, at], [this.halves![0].v, v]] as const) { g.bindBuffer(g.ARRAY_BUFFER, b); g.getBufferSubData(g.ARRAY_BUFFER, 0, a); } g.bindBuffer(g.ARRAY_BUFFER, null); this.renderer.resetState(); return { t: this.at, from: L.t, host: L.hosts[this.host].id, turned: L.turned, at, v }; }
}
const smooth = (a: number, b: number, x: number): number => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
