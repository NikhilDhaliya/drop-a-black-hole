// Dust and rock become planets. Every body, orbit, crash and date comes from physics/planets.ts, worked out in a worker.
// Real: masses, orbits, what hits what and when, how much gas is left, the gap and the one-armed wave a heavy planet makes in the gas.
// Chosen for the eye: bodies are drawn far too large, they circle far too slowly, and the light of the star falls off more gently than it does.
import * as THREE from 'three';
import type { Params } from '../physics/experiments';
import { EARTH_R, familyAt, factsAt, METHOD, placeOf, Sky, timeAt } from '../physics/planets';
import type { PlanetEvent, PlanetOptions, PlanetRun } from '../physics/planets';
import { starColor } from '../physics/star';
import { noiseBlock } from '../scene/star';
import type { Frame } from '../types';
import type { Show, ShowRun, ShowStage, ShowView } from './show';
import type { Answer, Ask } from './planets-worker';

const { min, max, exp, log, sqrt, floor, PI, hypot, atan2, cos, sin, round } = Math;
const clamp = (x: number, a = 0, b = 1): number => min(b, max(a, x));
const smooth = (a: number, b: number, x: number): number => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const ROUNDS = 13; // turns of a body at Earth's distance while the whole story runs; the truth is 200 million
const ROWS = 512, SHARDS = 5, LINES = 14, LINE = 97, BODIES = 72, GAPS = 4;
const EDGE = 14; // AU, where the disc of one Sun ends in physics/planets.ts

const DISC_V = `uniform vec3 uBox; varying vec3 vP; void main(){ vP = position * uBox; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`;
const DISC_F = `precision highp sampler3D; varying vec3 vP; uniform vec3 uCam, uStar; uniform float uR, uThick, uSeed; uniform int uGaps; uniform vec4 uGap[${GAPS}]; uniform vec2 uWave[${GAPS}]; uniform sampler3D uNoise;
float high(float r){ return .036 * r * pow(r, .25); }
float body(vec3 p, float r){ float s = uThick * pow(r / 5., -.75) * exp(-pow(r / (uR * .72), 3.)) * smoothstep(.22, .55, r); if (s < 1e-4) return 0.;
  float a = atan(p.y, p.x);
  for (int i = 0; i < uGaps; i++) { vec4 g = uGap[i]; float x = r / g.x, d = (x - 1.) / g.w; s *= mix(1., g.z, exp(-d * d * d * d)); s *= 1. + .5 * (1. - g.z) * exp(-pow((abs(x - 1.) / g.w - 1.45) / .4, 2.));
    float f = (4.8 - 4. * pow(x, -.25) - .8 * pow(x, 1.25)) / uWave[i].y, lag = a - g.y - (x > 1. ? f : -f); lag -= 6.2831853 * floor(lag / 6.2831853 + .5); s *= 1. + uWave[i].x * exp(-lag * lag * 26.) * exp(-abs(log(x)) * 1.5) * smoothstep(0., .5, abs(x - 1.) / g.w); }
  float turn = log(r) * 2.2; vec2 q = vec2(cos(a + turn), sin(a + turn)); float n = texture(uNoise, vec3(q * .32 + uSeed, log(r) * 1.9)).b; float m = texture(uNoise, vec3(q * .9, log(r) * 5. + uSeed)).a;
  return s * max(.08, .16 + 1.1 * n + 1.3 * (m - .5) + .3 * m); }
void main(){ vec3 d = normalize(vP - uCam); float A = dot(d.xy, d.xy), B = dot(uCam.xy, d.xy), C = dot(uCam.xy, uCam.xy) - uR * uR, D = B * B - A * C; if (D <= 0. || uThick < 1e-3) discard;
  float q = sqrt(D), t0 = max(0., (-B - q) / A), t1 = (-B + q) / A; if (t1 <= 0.) discard;
  float mid = clamp(-uCam.z / (abs(d.z) < 1e-4 ? 1e-4 : d.z), t0, t1), r0 = clamp(length((uCam + d * mid).xy), .3, uR), w = min(3.4 * high(r0) / max(abs(d.z), .03), uR);
  if (uCam.z * d.z > 0.) { t1 = min(t1, max(t0 + 1e-3, (3.4 * high(uR) - abs(uCam.z)) / max(abs(d.z), 1e-4))); mid = t1; r0 = clamp(length((uCam + d * mid).xy), .3, uR); t0 = max(t0, t1 - uR); } /* above the horizon: the haze towards its far edge */ else { t0 = max(t0, mid - w); t1 = min(t1, mid + w); }
  float ds = (t1 - t0) / float(STEPS), j = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))), through = 1.; vec3 col = vec3(0.);
  float surf = body(uCam + d * mid, r0); if (abs(d.z) > .3 && surf < 2e-3 && r0 > 1.) discard;
  for (int i = 0; i < STEPS; i++) { vec3 p = uCam + d * (t0 + (float(i) + j) * ds); float r = length(p.xy); if (r > uR || r < .2) continue; float h = high(r), v = p.z / h, g = exp(-.5 * v * v); float s = abs(r - r0) < .12 * r0 ? surf : body(p, r); float rho = s / (h * 2.5) * g; if (rho < 1e-4) continue;
    float lit = exp(-2. * uThick * g) + .13, c = dot(normalize(p), -d), phase = .55 + .45 * pow(.5 + .5 * -c, 3.) * 2.2; // small grains throw light forwards
    vec3 dust = mix(mix(vec3(1., .62, .34), vec3(1., .74, .5), smoothstep(1., 4., r)), vec3(.62, .66, .78), smoothstep(5., 15., r)); float I = 1.25 * pow(max(r, .3), -.62);
    vec3 glow = vec3(1., .3, .08) * .9 * exp(-max(0., r - .3) * 3.4); float tau = rho * ds; float a = 1. - exp(-tau); col += through * a * (uStar * dust * lit * I * phase + glow); through *= 1. - a; if (through < .01) break; }
  gl_FragColor = vec4(col, 1. - through); }`;

// The gas is soft, so it is drawn at half the size and laid over the picture.
const LAY_V = `void main(){ gl_Position = vec4(position.xy, 0., 1.); }`;
const LAY_F = `uniform sampler2D uMap; uniform vec2 uSize; void main(){ gl_FragColor = texture2D(uMap, gl_FragCoord.xy / uSize); }`;

// One point for a swarm of rocks. Every rock runs on its own orbit; the shards of a crash start together and spread along the orbit by themselves.
const ROCK_V = `attribute float aRow; attribute vec4 aR; uniform sampler2D uOrbit; uniform float uK, uPixel, uLeast, uGain; uniform vec3 uStar; varying vec3 vC;
void main(){ int row = int(aRow + .5); vec4 A = texelFetch(uOrbit, ivec2(row, 0), 0), B = texelFetch(uOrbit, ivec2(row, 1), 0); bool shard = row >= ${ROWS - SHARDS}; float show = shard ? 1. : step(aR.w, A.w); 
  if (A.x <= 0. || show < .5) { gl_Position = vec4(2., 2., 2., 1.); gl_PointSize = 1.; return; }
  float g1 = (aR.y - .5) * 2., g2 = (aR.z - .5) * 2., a = A.x, h = A.y, g = A.z, l = B.z, fade = 1.;
  if (shard) { float age = A.w, big = 1. - exp(-age * 5.); a *= 1. + .1 * g1 * big; h += .1 * g2 * big; g += .1 * (aR.w - .5) * big; l += (aR.x - .5) * .05 * big - 1.5 * .1 * g1 * age * 6. * inversesqrt(A.x); fade = exp(-age * 2.1) * 2.4; }
  else { a *= 1. + .03 * g1; float e = .012 + .02 * aR.w; h += e * g2; g += e * sin(aR.x * 40.); l += aR.x * 6.2831853; }
  float e2 = min(.9, h * h + g * g), F = l + h * sin(l) - g * cos(l); for (int i = 0; i < 4; i++) { float c = cos(F), s = sin(F); F -= clamp((F - h * s + g * c - l) / (1. - h * c - g * s), -1., 1.); }
  float c = cos(F), s = sin(F), b = 1. / (1. + sqrt(1. - e2)); vec2 p = a * vec2((1. - g * g * b) * c + h * g * b * s - h, (1. - h * h * b) * s + h * g * b * c - g);
  vec2 tilt = B.xy + (shard ? .05 * (1. - exp(-A.w * 5.)) : .012) * vec2(g2, aR.w - .5); float z = p.y * tilt.x - p.x * tilt.y;
  vec4 m = modelViewMatrix * vec4(p, z, 1.); gl_Position = projectionMatrix * m; float near = -m.z / uK, r = length(p);
  float px = .012 * a / near / uPixel; gl_PointSize = clamp(px, uLeast, 3. * uLeast); vec3 rock = mix(vec3(1., .76, .52), vec3(.74, .87, 1.), B.w); if (shard) rock = mix(rock, vec3(1., .42, .12) * 2., exp(-A.w * 3.));
  vC = rock * mix(vec3(1.), uStar, .5) * uGain * fade * pow(max(r, .35), -.42) * (.45 + 1.1 * aR.y * aR.y) * min(1., pow(px / uLeast + .35, 1.2)); }`;
const ROCK_F = `varying vec3 vC; void main(){ float r = length(gl_PointCoord - .5) * 2.; gl_FragColor = vec4(vC * smoothstep(1., .35, r), 1.); }`;

// A world: a lit ball drawn on one point. Heat after a crash lets it glow.
const WORLD_V = `attribute vec4 aLook; attribute vec4 aMade; uniform float uK, uPixel, uDpr, uZoom; uniform vec3 uSun; varying vec3 vSun; varying vec4 vMade; varying float vPx, vSeed;
void main(){ vec4 m = modelViewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * m; if (aLook.x <= 0.) { gl_Position = vec4(2., 2., 2., 1.); gl_PointSize = 1.; return; }
  vPx = aLook.x * uDpr * uZoom; gl_PointSize = 2. * vPx * 1.9 + 2.; vSun = normalize((viewMatrix * vec4(uSun, 1.)).xyz - m.xyz); vMade = vec4(aMade.xyz, aMade.w * (1. - .85 * aMade.y)); vSeed = aLook.y; }`;
const WORLD_F = `precision highp sampler3D; varying vec3 vSun; varying vec4 vMade; varying float vPx, vSeed; uniform vec3 uStar; uniform sampler3D uNoise;
void main(){ vec2 q = (gl_PointCoord - .5) * vec2(2., -2.) * (vPx * 1.9 + 1.) / vPx; float r = length(q), heat = vMade.w, aa = 1.2 / vPx; float cover = smoothstep(1. + aa, 1. - aa, r); vec3 halo = (vec3(1., .36, .1) * heat * .9 + vec3(1., .5, .25) * vMade.y * .16) * exp(-max(0., r - .9) * 3.6) * smoothstep(1.9, 1.2, r);
  vec3 n = vec3(q, sqrt(max(0., 1. - min(1., r * r)))); float day = max(0., dot(n, vSun)); vec3 s = n * .16 + vSeed; float a = texture(uNoise, s).b, b = texture(uNoise, s * 3.1).a, t = clamp(.5 + (a - .5) * 1.1 + (b - .5) * .7, 0., 1.);
  vec3 rock = mix(vec3(.34, .25, .19), vec3(.78, .62, .47), t), ice = mix(vec3(.45, .56, .66), vec3(.92, .96, 1.), t); float band = .5 + .5 * sin(n.y * 13. + (a - .5) * 5. + vSeed * 9.); vec3 gas = mix(vec3(.68, .48, .32), vec3(.96, .86, .7), band);
  vec3 skin = mix(mix(rock, ice, vMade.x), gas, vMade.y), lava = vec3(1.9, .55, .12) * (.35 + 1.2 * smoothstep(.42, .7, t)); vec3 col = skin * (uStar * (day * 1.75 + .16)) + lava * heat * 1.3; col += vec3(.45, .65, 1.) * vMade.z * pow(1. - n.z, 2.5) * day;
  gl_FragColor = vec4(col * cover + halo * (1. - cover), cover); }`;
const LINE_V = `attribute float aA; uniform float uSame; varying float vA; void main(){ vA = aA; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`;
const LINE_F = `varying float vA; void main(){ gl_FragColor = vec4(vec3(.62, .74, 1.) * vA, 1.); }`;
const SPOT_V = `attribute vec4 aC; attribute float aS; uniform float uDpr; varying vec4 vC; void main(){ vC = aC; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); gl_PointSize = aS * uDpr; if (aS <= 0.) gl_Position = vec4(2., 2., 2., 1.); }`;
const SPOT_F = `varying vec4 vC; void main(){ float r = length(gl_PointCoord - .5) * 2.; float core = exp(-r * r * vC.a), wide = .1 * exp(-r * 5.); gl_FragColor = vec4(vC.rgb * (core + wide) * smoothstep(1., .55, r), 1.); }`;
const ADD = { transparent: true, depthTest: false, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor } as const;
const OVER = { ...ADD, blendDst: THREE.OneMinusSrcAlphaFactor } as const;

interface Crash { at: number; e: PlanetEvent; from: number }

class PlanetsRun implements ShowRun {
  readonly group = new THREE.Group(); seconds = 74; stages: ShowStage[] = []; bloom = 0.3;
  private readonly worker = new Worker(new URL('./planets-worker.ts', import.meta.url), { type: 'module' }); private ticket = 0; private waiting: { go: () => void; no: (e: Error) => void } | null = null; private key = '';
  private run!: PlanetRun; private skies!: Sky; private crashes: Crash[] = []; private said: { at: number; when: string; text: string }[] = []; private reach = 12; private gone = 0.5; private giant = NaN; private readonly swarm = new Float32Array(ROWS);
  private readonly half = new THREE.WebGLRenderTarget(2, 2, { type: THREE.HalfFloatType, depthBuffer: false }); private readonly halfScene = new THREE.Scene(); private readonly size = new THREE.Vector2(); private readonly lay: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  private readonly flat = new THREE.Group(); private readonly orbit = new Float32Array(ROWS * 2 * 4); private readonly orbitTex = new THREE.DataTexture(this.orbit, ROWS, 2, THREE.RGBAFormat, THREE.FloatType);
  private readonly disc: THREE.Mesh<THREE.CylinderGeometry, THREE.ShaderMaterial>; private readonly rocks: THREE.Points<THREE.BufferGeometry, THREE.ShaderMaterial>; private readonly worlds: THREE.Points<THREE.BufferGeometry, THREE.ShaderMaterial>; private readonly lines: THREE.LineSegments<THREE.BufferGeometry, THREE.ShaderMaterial>; private readonly spots: THREE.Points<THREE.BufferGeometry, THREE.ShaderMaterial>;
  private readonly ring = new Float32Array(LINE * 3); private aspect = 1.6; private readonly color = new THREE.Vector3(1, 1, 1); private readonly struck = new Map<number, number>(); private readonly byId = new Map<number, number>(); private words3: { at: number; say: ReturnType<ShowRun['words']> } | null = null;

  constructor(private readonly big: boolean) {
    this.orbitTex.needsUpdate = true; const noise = { value: noiseBlock() }, star = { value: this.color }; this.flat.rotation.x = -PI / 2; this.group.add(this.flat);
    const v4 = (n: number): THREE.Vector4[] => Array.from({ length: n }, () => new THREE.Vector4());
    const tube = new THREE.CylinderGeometry(1, 1, 1, 48, 1); tube.rotateX(PI / 2);
    this.disc = new THREE.Mesh(tube, new THREE.ShaderMaterial({ vertexShader: DISC_V, fragmentShader: DISC_F, side: THREE.BackSide, defines: { STEPS: big ? 11 : 8 }, ...OVER, uniforms: { uBox: { value: new THREE.Vector3(1, 1, 1) }, uCam: { value: new THREE.Vector3() }, uStar: star, uR: { value: 20 }, uThick: { value: 1 }, uSeed: { value: 0 }, uGaps: { value: 0 }, uGap: { value: v4(GAPS) }, uWave: { value: Array.from({ length: GAPS }, () => new THREE.Vector2(0, 0.05)) }, uNoise: noise } }));
    const n = big ? 150 : 70, count = (ROWS - SHARDS) * n + SHARDS * 420, row = new Float32Array(count), r4 = new Float32Array(count * 4); let s = 7; const chance = (): number => { s = (s * 16807) % 2147483647; return s / 2147483647; };
    for (let i = 0; i < count; i++) { row[i] = i < (ROWS - SHARDS) * n ? floor(i / n) : ROWS - SHARDS + floor((i - (ROWS - SHARDS) * n) / 420); for (let k = 0; k < 4; k++) r4[4 * i + k] = chance(); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(count * 3), 3)); g.setAttribute('aRow', new THREE.BufferAttribute(row, 1)); g.setAttribute('aR', new THREE.BufferAttribute(r4, 4));
    this.rocks = new THREE.Points(g, new THREE.ShaderMaterial({ vertexShader: ROCK_V, fragmentShader: ROCK_F, ...ADD, uniforms: { uOrbit: { value: this.orbitTex }, uK: { value: 1 }, uPixel: { value: 1 }, uLeast: { value: 1.5 }, uGain: { value: 1 }, uStar: star } }));
    const w = new THREE.BufferGeometry(); w.setAttribute('position', new THREE.BufferAttribute(new Float32Array(BODIES * 3), 3)); w.setAttribute('aLook', new THREE.BufferAttribute(new Float32Array(BODIES * 4), 4)); w.setAttribute('aMade', new THREE.BufferAttribute(new Float32Array(BODIES * 4), 4));
    this.worlds = new THREE.Points(w, new THREE.ShaderMaterial({ vertexShader: WORLD_V, fragmentShader: WORLD_F, ...OVER, uniforms: { uK: { value: 1 }, uPixel: { value: 1 }, uDpr: { value: 1 }, uZoom: { value: 1 }, uSun: { value: new THREE.Vector3() }, uStar: star, uNoise: noise } }));
    const l = new THREE.BufferGeometry(); l.setAttribute('position', new THREE.BufferAttribute(new Float32Array(LINES * (LINE - 1) * 6), 3)); l.setAttribute('aA', new THREE.BufferAttribute(new Float32Array(LINES * (LINE - 1) * 2), 1)); this.lines = new THREE.LineSegments(l, new THREE.ShaderMaterial({ vertexShader: LINE_V, fragmentShader: LINE_F, ...ADD }));
    const p = new THREE.BufferGeometry(); p.setAttribute('position', new THREE.BufferAttribute(new Float32Array(18), 3)); p.setAttribute('aC', new THREE.BufferAttribute(new Float32Array(24), 4)); p.setAttribute('aS', new THREE.BufferAttribute(new Float32Array(6), 1)); this.spots = new THREE.Points(p, new THREE.ShaderMaterial({ vertexShader: SPOT_V, fragmentShader: SPOT_F, ...ADD, uniforms: { uDpr: { value: 1 } } }));
    this.lay = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ vertexShader: LAY_V, fragmentShader: LAY_F, ...OVER, uniforms: { uMap: { value: this.half.texture }, uSize: { value: this.size } } })); this.disc.frustumCulled = false; this.disc.matrixAutoUpdate = false; this.halfScene.add(this.disc);
    [this.lay, this.rocks, this.lines, this.spots, this.worlds].forEach((o, i) => { o.frustumCulled = false; o.renderOrder = i + 1; this.flat.add(o); });
    this.worker.onmessage = (e: MessageEvent<Answer>): void => { const a = e.data; if (a.id !== this.ticket) return; const w = this.waiting; this.waiting = null; if ('why' in a) { console.error(a.why); w?.no(new Error(a.why)); return; } this.take(a.run); w?.go(); };
    this.worker.onerror = (e): void => { const w = this.waiting; this.waiting = null; w?.no(new Error(e.message || 'The worker could not start.')); };
  }
  set(p: Params): Promise<void> {
    const opts: PlanetOptions = { star: Number(p.star), disc: Number(p.disc), gas: Number(p.gas) * 1e6, seed: round(Number(p.seed)) }, key = JSON.stringify(opts); if (key === this.key) return Promise.resolve(); this.key = key; this.waiting?.go();
    this.worker.postMessage({ id: ++this.ticket, opts } satisfies Ask); return new Promise((go, no) => { this.waiting = { go, no }; });
  }
  /** How far the story is worked out, 0 to 1. */
  private ready = 1;
  whole(): boolean { return this.ready >= 1; }
  private take(run: PlanetRun): void {
    this.run = run; this.ready = run.ready >= run.time.length ? 1 : (run.ready - 2) / (run.time.length - 1); this.skies = new Sky(run, ROUNDS); this.words3 = null; const put = (t: number): number => placeOf(run, t), m = run.opts.star, T = 5772 * m ** 0.55, c = starColor(T); this.color.set(...c);
    this.gone = put(run.opts.gas); this.giant = put(run.events.find((e) => e.kind === 'giant')?.t ?? NaN); this.disc.material.uniforms.uSeed.value = (run.opts.seed * 0.377) % 1;
    this.crashes = run.events.filter((e) => (e.kind === 'impact' || e.kind === 'moon' || e.kind === 'bounce' || e.text.includes('rubble')) && e.by !== undefined && (e.m1 ?? 0) + (e.m2 ?? 0) > 0.15).map((e) => ({ at: put(e.t), e, from: 0 })); let last = -1; for (const x of this.crashes) { x.from = max(last, x.at - 0.02); last = x.at; }
    this.swarm.fill(0); for (let p = 0; p < run.id.length; p++) if (run.small[p]) this.swarm[run.id[p]] = max(this.swarm[run.id[p]], run.data[p * 10]);
    const end = familyAt(run, run.time[run.time.length - 1], 0.3).filter((q) => q.e < 0.5 && q.a < 34); this.reach = clamp(max(4, ...end.map((q) => q.a * (1 + q.e))), 4, 26);
    const say: { at: number; when: string; text: string }[] = [{ at: 0, when: 'start', text: 'A disc of gas and dust circles a young star. How grains get past a centimetre is still debated, so this starts with rocks 10 km wide.' }, { at: 0.03, when: '', text: 'Worlds are drawn thousands of times too large here, and they circle far too slowly. Otherwise there would be nothing to see.' }];
    for (const e of run.events) if (e.kind !== 'end' && ((e.m1 ?? 9) + (e.m2 ?? 9) > 0.15)) say.push({ at: put(e.t), when: years(e.t), text: e.text }); this.said = say.sort((a, b) => a.at - b.at);
    const at = (t: number): string => years(t), stages: ShowStage[] = [{ at: 0, label: 'Dust and rocks', when: 'start' }], add = (x: number, label: string, t: number): void => { if (Number.isFinite(x) && x > stages[stages.length - 1].at + 0.07 && x < 0.95) stages.push({ at: x, label, when: at(t) }); };
    add(0.12, 'Embryos', timeAt(run, 0.12)); add(this.giant, 'A giant forms', timeAt(run, this.giant)); add(this.gone, 'The gas is gone', run.opts.gas); add(max(this.gone + 0.13, 0.66), 'Great crashes', timeAt(run, max(this.gone + 0.13, 0.66))); add(0.9, 'A family of planets', timeAt(run, 0.9)); this.stages = stages;
  }

  update(at: number, _dt: number, f: Frame, v: ShowView): void {
    at = min(at, this.ready); const run = this.run, s = this.skies, t = timeAt(run, at), root = run.opts.star ** (1 / 3), el = (s as unknown as { el: Float64Array }).el; s.at(t); this.aspect = v.camera.aspect;
    const o = this.orbit, W = this.worlds.geometry.attributes, pos = W.position as THREE.BufferAttribute, look = W.aLook as THREE.BufferAttribute, made = W.aMade as THREE.BufferAttribute; o.fill(0); this.byId.clear(); for (let i = 0; i < s.n; i++) this.byId.set(s.id[i], i);
    for (let i = 0; i < s.n; i++) if (s.small[i] && s.id[i] < ROWS - SHARDS) { const r = 4 * s.id[i], q = r + 4 * ROWS, e = 6 * i; o[r] = s.a[i]; o[r + 1] = el[e + 1]; o[r + 2] = el[e + 2]; o[r + 3] = clamp(s.mass[i] / this.swarm[s.id[i]]) ** 0.8; o[q] = el[e + 3]; o[q + 1] = el[e + 4]; o[q + 2] = el[e + 5] % (2 * PI); o[q + 3] = smooth(0.05, 0.4, s.ice[i]); }
    // Two that are about to crash are led to each other: where on its orbit a body is, nobody knows, so this is ours to choose.
    this.struck.clear(); let shard = 0; const flash: number[] = [];
    for (const x of this.crashes) {
      if (at < x.from || at > x.at + 0.32) continue; const i = this.byId.get(x.e.id), j = this.byId.get(x.e.by!); if (i === undefined) continue; const P = s.pos;
      if (at < x.at && j !== undefined && x.at > x.from) { const w = smooth(0, 1, (at - x.from) / (x.at - x.from)), ra = hypot(P[3 * i], P[3 * i + 1]), rb = hypot(P[3 * j], P[3 * j + 1]), pa = atan2(P[3 * i + 1], P[3 * i]), pb = atan2(P[3 * j + 1], P[3 * j]); let d = pa - pb; d -= 2 * PI * round(d / (2 * PI)); const r = rb + (ra - rb) * w * w, p = pb + d * w; P[3 * j] = r * cos(p); P[3 * j + 1] = r * sin(p); P[3 * j + 2] += (P[3 * i + 2] - P[3 * j + 2]) * w; }
      if (at >= x.at) {
        const age = (at - x.at) * this.seconds, m = (x.e.m1 ?? 0) + (x.e.m2 ?? 0); this.struck.set(x.e.id, max(this.struck.get(x.e.id) ?? 0, exp(-age / 3.2)));
        if (age < 1.6) flash.push(P[3 * i], P[3 * i + 1], P[3 * i + 2], (age < 0.06 ? age / 0.06 : exp(-(age - 0.06) * 3.2)) * clamp(0.45 + 0.4 * m ** 0.4, 0, 1.5));
        if (age < 6 && shard < SHARDS && s.gas[i] < 0.3) { /* a giant swallows what falls into it: no rubble */  const r = 4 * (ROWS - 1 - shard++), q = r + 4 * ROWS, e = 6 * i; o[r] = s.a[i]; o[r + 1] = el[e + 1]; o[r + 2] = el[e + 2]; o[r + 3] = max(1e-3, age * 0.33); o[q] = el[e + 3]; o[q + 1] = el[e + 4]; o[q + 2] = el[e + 5] % (2 * PI); o[q + 3] = smooth(0.05, 0.4, s.ice[i]); }
      }
    }
    this.orbitTex.needsUpdate = true;
    // The worlds, far ones first, and the lines of the heaviest.
    const all: number[] = []; for (let i = 0; i < s.n; i++) if (!s.small[i] && s.mass[i] > 0.008) all.push(i); all.sort((a, b) => s.mass[b] - s.mass[a]); all.length = min(all.length, BODIES); const eye = new THREE.Vector3().copy(v.eye), far = (i: number): number => hypot(s.pos[3 * i] - eye.x, s.pos[3 * i + 1] + eye.z, s.pos[3 * i + 2] - eye.y);
    const L = this.lines.geometry.attributes, lp = (L.position as THREE.BufferAttribute).array as Float32Array, la = (L.aA as THREE.BufferAttribute).array as Float32Array; la.fill(0); let q = 0;
    for (const i of all.slice(0, LINES)) { const b = 0.2 * clamp(0.25 + 0.5 * s.mass[i] ** 0.3) * smooth(0.03, 0.12, at) * (s.e[i] > 0.6 ? (s.e[i] > 0.88 && s.mass[i] > 0.05 ? 1.6 : 0.4) : 1); /* a body on its way out for good has a bright line */ s.ring(i, LINE, this.ring); for (let k = 0; k < LINE - 1; k++, q += 2) { lp.set(this.ring.subarray(3 * k, 3 * k + 6), 3 * q); la[q] = b * (0.35 + 0.65 * k / LINE); la[q + 1] = b * (0.35 + (0.65 * (k + 1)) / LINE); } } (L.position as THREE.BufferAttribute).needsUpdate = (L.aA as THREE.BufferAttribute).needsUpdate = true;
    const near = (i: number): number => clamp((v.dist / max(1e-3, far(i))) ** 0.6, 0.55, 2.4); all.sort((a, b) => far(b) - far(a));
    for (let k = 0; k < BODIES; k++) { const i = all[k]; if (i === undefined) { look.setX(k, 0); continue; } const wide = s.radius[i] / EARTH_R; pos.setXYZ(k, s.pos[3 * i], s.pos[3 * i + 1], s.pos[3 * i + 2]); look.setXYZW(k, 4.1 * wide ** 0.62 * near(i), (s.id[i] * 0.6180339) % 1, 0, 0); made.setXYZW(k, smooth(0.05, 0.45, s.ice[i]), smooth(0.08, 0.5, s.gas[i]), s.mass[i] > 0.4 ? 0.5 : 0, this.struck.get(s.id[i]) ?? 0); }
    pos.needsUpdate = look.needsUpdate = made.needsUpdate = true;
    // The gas: gaps and waves of the heavy ones, how deep and how wide by Kanagawa and others 2015 and 2016.
    const u = this.disc.material.uniforms, R = EDGE * 1.7 * sqrt(sqrt(run.opts.star)), thick = s.thickness; this.lay.visible = thick > 0.00002; (u.uBox.value as THREE.Vector3).set(R, R, R * 0.9); (u.uCam.value as THREE.Vector3).set(v.eye.x, -v.eye.z, v.eye.y); u.uR.value = R; u.uThick.value = 1.5 * run.opts.disc ** 0.3 * thick ** 0.8;
    const heavy = all.filter((i) => s.mass[i] > 6).sort((a, b) => s.mass[b] - s.mass[a]); (u.uGap.value as THREE.Vector4[]).forEach((g, k) => { const i = heavy[k]; if (i === undefined) { g.set(0, 0, 1, 1); return; } const m = (s.mass[i] * 3.0035e-6) / run.opts.star, h = 0.036 * s.a[i] ** 0.25, K = (m * m) / h ** 5 / 1e-3; g.set(s.a[i], atan2(s.pos[3 * i + 1], s.pos[3 * i]), 1 / (1 + 0.04 * K), max(0.05, 0.205 * ((m * m) / h ** 3 / 1e-3) ** 0.25)); (u.uWave.value as THREE.Vector2[])[k].set(clamp(0.45 * (m / h ** 3), 0, 1.4), h); });
    u.uGaps.value = min(GAPS, heavy.length); if (this.lay.visible) this.haze(v);
    const rock = this.rocks.material.uniforms; rock.uK.value = v.k; rock.uPixel.value = f.pixel; rock.uLeast.value = (this.big ? 1.45 : 1.3) * f.dpr; rock.uGain.value = (this.big ? 0.5 : 0.62) * (1 - 0.45 * thick) * clamp((14 / v.dist) ** 0.25, 0.8, 1.3);
    const wu = this.worlds.material.uniforms; wu.uDpr.value = f.dpr; wu.uZoom.value = clamp((16 / v.dist) ** 0.35, 0.6, 3) * (this.big ? 1 : 0.8); (wu.uSun.value as THREE.Vector3).copy(this.group.position); void root;
    const sp = this.spots.geometry.attributes, S = clamp((16 / v.dist) ** 0.5, 0.5, 4), c = this.color, put = (k: number, x: number, y: number, z: number, r: number, g: number, b: number, sharp: number, size: number): void => { (sp.position as THREE.BufferAttribute).setXYZ(k, x, y, z); (sp.aC as THREE.BufferAttribute).setXYZW(k, r, g, b, sharp); (sp.aS as THREE.BufferAttribute).setX(k, size); };
    put(0, 0, 0, 0, 7 * c.x, 7 * c.y, 7 * c.z, 90, min(150, 105 * S) * run.opts.star ** 0.3); for (let k = 0; k < 5; k++) { const w = flash[4 * k + 3] ?? 0; put(k + 1, flash[4 * k] ?? 0, flash[4 * k + 1] ?? 0, flash[4 * k + 2] ?? 0, 3.4 * w, 2.5 * w, 1.6 * w, 22, w > 0.004 ? 95 * S ** 0.6 : 0); } this.spots.material.uniforms.uDpr.value = f.dpr * (this.big ? 1 : 0.75); for (const a of Object.values(sp)) (a as THREE.BufferAttribute).needsUpdate = true;
  }

  private haze(v: ShowView): void {
    const r = v.renderer; r.getDrawingBufferSize(this.size); const w = max(2, this.size.x >> 1), h = max(2, this.size.y >> 1); if (this.half.width !== w || this.half.height !== h) this.half.setSize(w, h);
    this.flat.updateWorldMatrix(true, false); this.disc.matrix.copy(this.flat.matrixWorld).scale(this.disc.material.uniforms.uBox.value as THREE.Vector3);
    const to = r.getRenderTarget(), auto = r.autoClear, was = r.getClearColor(new THREE.Color()), alpha = r.getClearAlpha(); r.setRenderTarget(this.half); r.setClearColor(0, 0); r.autoClear = true; r.render(this.halfScene, v.camera); r.setRenderTarget(to); r.setClearColor(was, alpha); r.autoClear = auto;
  }
  shape(at: number): { h: number; color: string } {
    const gas = at < this.gone + 0.05 ? this.gasAt(at) : 0; let hit = 0; for (const c of this.crashes) hit = max(hit, exp(-(((at - c.at) / 0.006) ** 2)) * clamp(0.25 + 0.35 * ((c.e.m1 ?? 0) + (c.e.m2 ?? 0)) ** 0.4)); const h = max(0.07 + 0.75 * gas, hit), k = hit > 0.07 + 0.75 * gas ? 1 : 0;
    return { h, color: k ? 'rgb(255 150 84)' : `rgb(${[150 + 60 * gas, 142 + 34 * gas, 146 - 20 * gas].map(round).join(' ')})` };
  }
  private gasAt(at: number): number { const t = timeAt(this.run, at) / this.run.opts.gas; return t >= 1 ? 0 : clamp(1 - t ** 0.5); }
  words(at: number): ReturnType<ShowRun['words']> {
    const x = round(at * 1500) / 1500; if (this.words3?.at === x) return this.words3.say; if (x > this.ready) return { clock: 'A moment', now: 'The rest of the story is still being worked out.', sure: 'predicted', facts: [{ label: 'This system', value: 'Being worked out', note: 'A few seconds.' }] };
    const run = this.run, t = timeAt(run, x), all = familyAt(run, t, 0.05), end = x > 0.965, big = all.filter((m) => m.mass > 0.3 && m.e < 0.6 && m.a < 60);
    const near = this.crashes.find((c) => x >= c.at && x < c.at + 0.02), giant = Number.isFinite(this.giant) && x >= this.giant && x < this.giant + 0.07; let now: string;
    if (end) now = `${big.length === 1 ? 'One planet is' : `${big.length} planets are`} left. Other chances give another family.`;
    else if (giant) now = 'A core of ice and rock grew so heavy that it pulls in gas by itself. It becomes a giant and cuts a gap into the disc.';
    else if (near) now = near.e.kind === 'bounce' ? 'Two worlds graze each other and fly on.' : `Two worlds crash${near.e.speed ? ` at ${round(near.e.speed)} km a second` : ''}. The rock melts.`;
    else if (x < 0.1) now = 'Rocks pull each other in. The largest pull hardest, so they grow fastest.';
    else if (x < this.gone - 0.02) now = 'Each embryo eats the ring around it. The gas keeps their orbits round and apart.';
    else if (x < this.gone + 0.06) now = 'The gas is gone: much of it fell into the young star, and its light blew the rest away. Now the orbits stretch, and begin to cross.';
    else now = 'Worlds pull each other off their ways. Some crash and join, some are thrown out for ever.';
    const facts = end ? big.slice(0, 9).map((m) => ({ label: `At ${m.a < 10 ? m.a.toFixed(1) : round(m.a)} times Earth’s distance`, value: `${m.mass < 10 ? m.mass.toFixed(1) : round(m.mass)} Earth masses`, note: `${{ rock: 'Rock', 'ice and rock': 'Ice and rock', giant: 'A gas giant', 'small giant': 'Ice and rock under a deep shell of gas' }[m.kind]}${m.moon > 0 ? ', perhaps with a moon from a crash' : ''}. One year lasts ${span(m.year)}.` })) : factsAt(run, t).slice(1);
    if (!end) facts.push({ label: 'How this is made', value: 'gravity and chance', note: METHOD });
    const say = { clock: t < 1000 ? 'The disc has just formed' : `${span(t)} after the disc formed`, now, sure: 'predicted' as const, basis: 'Worked out from theory. Telescopes see young discs, but nobody can watch one for millions of years.', facts }; this.words3 = { at: x, say }; return say;
  }
  events(at: number): { when: string; text: string }[] { return this.said.filter((e) => e.at <= at + 1e-6).slice(-5).map(({ when, text }) => ({ when, text })); }
  camera(at: number): ReturnType<ShowRun['camera']> {
    const narrow = clamp((1.6 / this.aspect) ** 0.75, 1, 2.1), g = this.gone, k = this.run.opts.star ** 0.5, start = 27 * k, mid = 19 * k, rock = 6.4 * k, end = 2.9 * this.reach;
    const mix = (a: number, b: number, x: number): number => exp(log(a) * (1 - x) + log(b) * x); let d = mix(start, mid, smooth(0, max(0.15, g - 0.12), at)); d = mix(d, rock, smooth(g + 0.0, g + 0.13, at)); d = mix(d, end, smooth(0.86, 0.97, at));
    return { dist: d * narrow, min: 0.6, max: 260, pitch: 0.5 - 0.16 * smooth(0, 0.3, at) + 0.22 * smooth(g, g + 0.14, at), yaw: 0.6 + 0.9 * at };
  }
  sky(): number { return 0.55; }
  dispose(): void { this.ticket++; this.waiting?.go(); this.waiting = null; this.worker.terminate(); this.half.dispose(); for (const o of [this.disc, this.lay, this.rocks, this.worlds, this.lines, this.spots]) { o.geometry.dispose(); o.material.dispose(); } this.orbitTex.dispose(); this.group.removeFromParent(); }
}
const span = (y: number): string => { const p = (x: number, w: string): string => { const r = x >= 10 ? round(x) : round(x * 10) / 10; return `${r >= 1000 ? r.toLocaleString('en-US') : r} ${w}${r === 1 || w.endsWith('million') ? '' : 's'}`; }; return y < 0.9 ? p(y * 365.25, 'day') : y < 1000 ? p(y, 'year') : y < 1e6 ? p(round(y / 10 ** max(0, floor(Math.log10(y)) - 1)) * 10 ** max(0, floor(Math.log10(y)) - 1), 'year') : `${y >= 1e7 ? round(y / 1e6) : round(y / 1e5) / 10} million years`; };
const years = (y: number): string => span(y);

export const planets: Show = {
  id: 'planets', title: 'Dust becomes planets', line: 'Rocks round a young star grow, crash and throw each other out, until a family of planets is left.',
  needs: [
    { id: 'star', label: 'Star, Suns', kind: 'range', min: 0.3, max: 2, value: 1, unit: '', log: true }, { id: 'disc', label: 'Rock and gas to build from', kind: 'range', min: 0.3, max: 5, value: 2, unit: '×', log: true },
    { id: 'gas', label: 'The gas lasts, million years', kind: 'range', min: 0.5, max: 10, value: 4, unit: '', log: true }, { id: 'seed', label: 'Roll of the dice', kind: 'range', min: 1, max: 99, value: 27, unit: '' },
  ],
  presets: [
    { id: 'ours', label: 'A disc like ours', set: { star: 1, disc: 2, gas: 4, seed: 27 } }, { id: 'twogiants', label: 'Two giants', set: { star: 1, disc: 4.5, gas: 5, seed: 4 } },
    { id: 'red', label: 'A small red star', set: { star: 0.35, disc: 1.5, gas: 3, seed: 5 } }, { id: 'nogiant', label: 'No giant', set: { star: 1, disc: 1.2, gas: 4, seed: 23 } },
  ],
  open: async (p, big) => { const r = new PlanetsRun(big); await r.set(p); return r; },
};
