// The history of the universe, from its first trillionth of a second to the last black holes. All numbers come from physics/cosmos.ts.
// One ball of space is followed: it always holds the same matter, so it is drawn at nearly the same size while its true width is told in words.
// Real: times, temperatures, the colour of the glow, how lumpy matter is at every size, how gravity gathers it. Chance: where the lumps are.
// Chosen for the eye: dark matter is drawn (nobody could see it), and the spots in the first light are drawn thousands of times too strong. So are the lumps in the
// dark time, before they have grown. Matter and antimatter that meet are drawn as specks, a few for all of them.
import * as THREE from 'three';
import type { Params } from '../physics/experiments';
import { RECIPES, T_DARK, clock, glow, makeCosmos } from '../physics/cosmos';
import type { Cosmos, CosmosEvent, CosmosStage, Moment, Recipe } from '../physics/cosmos';
import { far, plain } from '../physics/facts';
import type { Frame } from '../types';
import type { Show, ShowRun, ShowStage, ShowView } from './show';
import type { Answer, Ask, Step } from './cosmos-worker';

const { min, max, exp, log, log10, abs, sqrt } = Math;
const clamp = (x: number, a = 0, b = 1): number => min(b, max(a, x));
const smooth = (a: number, b: number, x: number): number => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const SIDE = 64, BOX = 5e8; // points along a side; light years across today

const GLOW_V = `varying vec3 vD; void main(){ vec3 e = vec3((position.x + projectionMatrix[2][0]) / projectionMatrix[0][0], (position.y + projectionMatrix[2][1]) / projectionMatrix[1][1], -1.); vD = e * mat3(viewMatrix); gl_Position = vec4(position.xy, 0., 1.); }`;
const GLOW_F = `precision highp float; uniform vec3 uCol; uniform vec2 uView; uniform float uBright, uSpots, uFine, uTime, uWave, uPairs, uLeft, uGrain, uBeat; varying vec3 vD;
float h(vec3 p){ p = fract(p * vec3(.1031, .1030, .0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
float n(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * f * (f * (f * 6. - 15.) + 10.); return mix(mix(mix(h(i), h(i + vec3(1,0,0)), f.x), mix(h(i + vec3(0,1,0)), h(i + vec3(1,1,0)), f.x), f.y), mix(mix(h(i + vec3(0,0,1)), h(i + vec3(1,0,1)), f.x), mix(h(i + vec3(0,1,1)), h(i + vec3(1,1,1)), f.x), f.y), f.z); }
// Matter meets antimatter: two specks run together and are gone in a flash. Here and there is one without a partner. n: cells in a radian.
vec3 specks(vec2 q, float n, float k){ vec2 g = q * n, id = floor(g), f = fract(g) - .5; float s = h(vec3(id, k)), x = uBeat * (.7 + .6 * s) + s * 17., turn = floor(x); x -= turn;
  vec3 r = vec3(h(vec3(id, turn + k)), h(vec3(id.yx + 40., turn + k)), h(vec3(id + 90., turn * 1.7 + k))); float w = 1. / (.0021 * n), a = r.y * 40.; vec2 c = f - (r.xy - .5) * .5, to = vec2(cos(a), sin(a)) * .2 * max(0., 1. - x / .62); vec3 o = vec3(0.);
  if (r.z < uPairs) { float near = smoothstep(0., .12, x); if (x < .62) o = near * (vec3(1., .86, .62) * exp(-dot(c - to, c - to) * w * w) + vec3(.80, .66, 1.) * exp(-dot(c + to, c + to) * w * w)); else { float l = length(c) * w; o = exp(-(x - .62) * 13.) * (vec3(3.) * exp(-l * l * .4) + vec3(.5, .6, 1.) * exp(-l * .42)) * smoothstep(.5, .25, max(abs(f.x), abs(f.y))); } }
  vec2 e = f - (vec2(s, fract(s * 71.)) - .5) * .6; if (fract(s * 53.) < .07) o += uLeft * vec3(1.5, 1.28, .92) * (exp(-dot(e, e) * w * w * .5) + .14 * exp(-length(e) * w * .5)); return o; }
// Grains of the first light on their way to us: they come out of the middle of the glow and go by.
float grains(vec2 q){ float o = 0.; for (int i = 0; i < 4; i++) { float z = fract(uBeat * 1.5 + float(i) * .25), n = mix(34., 5., sqrt(z)); vec2 g = q * n + float(i) * 17.3 + floor(uBeat * 1.5 + float(i) * .25) * 5.1, id = floor(g); vec2 c = vec2(h(vec3(id, 5.)), h(vec3(id, 9.))) - .5, e = (fract(g) - .5 - c * .96) / n; o += smoothstep(0., .25, z) * smoothstep(1., .7, z) * step(h(vec3(id, 13.)), .5) * (.35 + .9 * h(vec3(id, 21.))) * exp(-dot(e, e) * 4e5 / (.5 + 2.2 * z)); } return o; }
void main(){ vec3 d = normalize(vD) * uFine; float s = n(d + uTime) * .55 + n(d * 2.1 - uTime) * .3 + n(d * 4.3 + 7.) * .15 - .5;
  vec3 c = uCol * uBright * (1. + uSpots * s * 2.); c = mix(c, c * vec3(1. + s * .5, 1., 1. - s * .6), uSpots);
  const mat3 T = mat3(.36, .48, -.8, -.8, .6, 0., .48, .64, .6); vec3 e = T * d, k = T * e; e += 1.4 * (n(k * .5 + 3.) - .5); float w = n(d * .23 + uTime * vec3(1.6, .7, -1.1)) * .38 + n(e * .29 - uTime * vec3(1.9, -1.2, .8)) * .34 + n(k * .61 + uTime * vec3(-1.3, 1.7, 1.1)) * .28 - .5; w *= 1.25; /* turned against each other, or one would see the squares of the noise */ c *= 1. + uWave * 1.5 * w; // sound in the hot gas
  float busy = max(uPairs, uLeft); c *= 1. - .55 * busy;
  float grain = (h(vec3(gl_FragCoord.xy, 1.)) - .5) / 255.;
  float tall = step(uView.x, uView.y); vec2 q = gl_FragCoord.xy / uView - mix(vec2(.6, .62), vec2(.5, .56), tall); q.x *= uView.x / uView.y; c *= mix(.1, 1.1, exp(-dot(q, q) * mix(4.6, 9., tall)));
  if (busy > .001) { vec3 v = normalize(vD); vec2 at = vec2(atan(v.x, -v.z), asin(clamp(v.y, -1., 1.))); c += specks(at, 9., 1.) + specks(at * mat2(.8, .6, -.6, .8) + 5., 15., 2.) * .8 + specks(at + 11., 26., 3.) * .5; } if (uGrain > .001) c += uGrain * vec3(1., .42, .2) * grains(q);
  gl_FragColor = vec4(max(c + grain * step(.001, uBright), 0.), 1.); }`;
// Every point stands for one lump of matter. Two sets of shifts, weighed: either the first two orders of theory, or two neighbouring moments of the gravity run.
const WEB_V = `attribute vec3 aStart, aA, aB; attribute float aCrowd; uniform vec2 uW; uniform vec3 uHome; uniform float uRip, uLoose, uSize, uLit, uBorn, uDark, uSeed, uAge, uReach, uK; varying vec3 vC;
float h(vec3 p){ p = fract(p * vec3(.1031, .1030, .0973) * 913.7); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
void main(){ vec3 any = vec3(h(aStart), h(aStart.yzx + 3.1), h(aStart.zxy + 7.7)) - .5; // off the even start, by chance: matter has no grid
  float late = (1. - uLoose) / .75; float loose = mix(1., .8 / (1. + .25 * max(aCrowd - 1., 0.)), late * late); vec3 p = fract(aStart + any * loose * 1.9 / 64. + uW.x * aA + uW.y * aB - uHome + .5) - .5; float r = length(p); p *= 1. + uRip * uRip * 26. * (.7 + .6 * any.x + .3); vec4 m = modelViewMatrix * vec4(p, 1.); gl_Position = projectionMatrix * m;
  float edge = (1. - smoothstep(.40, .5, r)) * (1. - smoothstep(.8, 1.05, r / max(uReach, 1e-4))) * (1. - .75 * uRip); float near = -m.z / uK;
  float crowd = log(max(aCrowd, .05)) / 2.302585, knot = smoothstep(.2, 2.6, crowd); // thin places to crowded ones
  float th = .62 * pow(1. - smoothstep(-.1, 2.35, crowd), .6) + .13 * (any.y + .5), on = smoothstep(th, th + .25, uBorn), born = uLit * on; // the most crowded places light up first
  // stars are born where matter is crowded; young ones shine blue-white, old ones gold and then red
  vec3 young = vec3(.62, .76, 1.), old = vec3(1., .74, .42), last = vec3(1., .30, .12); vec3 star = uAge < 1. ? mix(young, old, uAge) : mix(old, last, uAge - 1.);
  float size = uSize / max(near, .05); float lit = born * knot * knot; float few = born * pow(1. - uBorn, 3.); gl_PointSize = clamp(size * (.7 + 1.5 * knot * born + 1.7 * few), 1., 26.);
  vC = (mix(vec3(.16, .24, .72), vec3(.42, .36, .86), knot) * uDark * (1. - .93 * knot * on * min(1., uLit * 6.)) * mix(.3 + .75 * smoothstep(-.1, 1.3, crowd), .08 + 1.7 * pow(smoothstep(.1, 2., crowd), 1.6), uSeed) + star * (lit * 1.25 + 1.7 * few)) * edge * min(1., size * size * .5) * smoothstep(.02, .16, near); if (edge <= 0.) gl_Position = vec4(2., 2., 2., 1.); }`;
const WEB_F = `varying vec3 vC; void main(){ float r = length(gl_PointCoord - .5) * 2.; gl_FragColor = vec4(vC * exp(-r * r * 3.6) * smoothstep(1., .7, r), 1.); }`;

class CosmosRun implements ShowRun {
  readonly group = new THREE.Group(); seconds = 125; stages: ShowStage[] = []; bloom = 0.36;
  private u!: Cosmos; private ages: CosmosStage[] = []; private news: CosmosEvent[] = []; private key = ''; private ticket = 0;
  private worker: Worker | null = null; private frames: THREE.BufferAttribute[] = []; private every = 1; private rest = Infinity; /* seconds until the web is worked out */ private come = 1; private next: (() => void) | null = null; private zero!: THREE.BufferAttribute; private suns = 0;
  private readonly sheet: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>; private readonly web: THREE.Points<THREE.BufferGeometry, THREE.ShaderMaterial>;

  constructor(p: Params) {
    this.sheet = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ vertexShader: GLOW_V, fragmentShader: GLOW_F, depthTest: false, depthWrite: false, transparent: true, uniforms: { uCol: { value: new THREE.Color() }, uView: { value: new THREE.Vector2(1, 1) }, uBright: { value: 0 }, uSpots: { value: 0 }, uFine: { value: 20 }, uTime: { value: 0 }, uWave: { value: 0 }, uPairs: { value: 0 }, uLeft: { value: 0 }, uGrain: { value: 0 }, uBeat: { value: 0 } } }));
    this.sheet.frustumCulled = false; this.sheet.renderOrder = -8; this.group.add(this.sheet);
    const N = SIDE ** 3, start = new Float32Array(N * 3); let i = 0; for (let x = 0; x < SIDE; x++) for (let y = 0; y < SIDE; y++) for (let z = 0; z < SIDE; z++) { start[i++] = (x + 0.5) / SIDE; start[i++] = (y + 0.5) / SIDE; start[i++] = (z + 0.5) / SIDE; }
    const g = new THREE.BufferGeometry(), a = new THREE.BufferAttribute(start, 3); g.setAttribute('position', a); g.setAttribute('aStart', a); this.zero = new THREE.BufferAttribute(new Float32Array(N * 3), 3); g.setAttribute('aA', this.zero); g.setAttribute('aB', this.zero); g.setAttribute('aCrowd', new THREE.BufferAttribute(new Float32Array(N).fill(1), 1));
    this.web = new THREE.Points(g, new THREE.ShaderMaterial({ vertexShader: WEB_V, fragmentShader: WEB_F, transparent: true, depthTest: false, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
      uniforms: { uW: { value: new THREE.Vector2() }, uHome: { value: new THREE.Vector3(0.5, 0.5, 0.5) }, uRip: { value: 0 }, uLoose: { value: 1 }, uSize: { value: 2 }, uLit: { value: 0 }, uBorn: { value: 0 }, uDark: { value: 0 }, uSeed: { value: 0 }, uAge: { value: 0 }, uReach: { value: 9 }, uK: { value: 1 } } }));
    this.web.frustumCulled = false; this.group.add(this.web); this.set(p);
  }

  set(p: Params): void {
    const H0 = Number(p.H0 ?? 0); const recipe: Partial<Recipe> = { matter: Number(p.matter), ordinary: min(1, Number(p.matter)), dark: Number(p.dark), w: Number(p.w), wa: Number(p.wa ?? 0), ...(H0 > 0 ? { H0 } : {}) };
    const key = JSON.stringify(recipe); if (key === this.key) return; this.key = key;
    const ours = RECIPES.find((r) => r.id === p.recipe); const wish = p.recipe && ours && abs(Number(p.matter) - (ours.recipe.matter ?? 1)) < 0.02 && abs(Number(p.dark) - (ours.recipe.dark ?? 1)) < 0.03 && abs(Number(p.w) - (ours.recipe.w ?? -1)) < 0.03 ? ours.recipe : recipe;
    const u = (this.u = makeCosmos(wish)); this.ages = u.stages(); this.news = u.events();
    const T = u.timeline; this.stages = []; for (const s of this.ages) { if (T.of(s.to) <= 0) continue; this.stages.push({ at: this.stages.length ? s.at : 0, label: s.name, when: this.when(max(s.from, 1e-12 / 3.15576e7), s.left) }); }
    // The web of this universe. Until its gravity has been worked out, the first two orders of theory stand in.
    const id = ++this.ticket; this.rest = Infinity; this.worker ??= this.hire(); this.worker.postMessage({ id, recipe: wish, n: SIDE, box: BOX, tell: true } satisfies Ask);
  }
  /** The first galaxies are 40 seconds into the film: it may begin as soon as the web is sure to be there by then. */
  whole(): boolean { return this.rest < 20; }
  private hire(): Worker {
    const w = new Worker(new URL('./cosmos-worker.ts', import.meta.url), { type: 'module' });
    w.onmessage = (e: MessageEvent<Answer | Step>): void => {
      const m = e.data; if (m.id !== this.ticket) return; if (m.kind === 'step') { this.rest = m.rest; return; } const g = this.web.geometry;
      const crowd = (): void => { this.drop(); g.setAttribute('aCrowd', new THREE.BufferAttribute(m.crowd, 1)); (this.web.material.uniforms.uHome.value as THREE.Vector3).set(...m.home); };
      if (m.kind === 'start') { this.next = null; crowd(); this.frames = [new THREE.BufferAttribute(m.first, 3), new THREE.BufferAttribute(m.second, 3)]; this.every = 0; this.suns = m.suns; } else { this.rest = 0; this.next = (): void => { crowd(); this.frames = m.frames.map((f) => new THREE.BufferAttribute(f, 3)); this.every = m.every; }; }
    };
    return w;
  }
  /** Give the old shifts back to the graphics card before new ones come. */
  private drop(): void { const g = this.web.geometry; g.setAttribute('aA', this.zero); g.setAttribute('aB', this.zero); g.dispose(); this.frames = []; }

  /** A time in words: counted from the beginning, or, close to an end, how long is left. */
  private when(t: number, left: number): string { const e = this.u.end.years; return Number.isFinite(e) && Number.isFinite(left) && left < 0.02 * e ? (left > 0 ? `${clock(left)} left` : 'The end') : clock(t); }
  private moment(at: number): Moment { return this.u.timeline.at(clamp(at)); }
  private age(at: number, t: number): CosmosStage { let s = this.ages[0]; for (const q of this.ages) if (q.from <= t && q.at <= at + 1e-9) s = q; return s; }
  /** How brightly stars shine, 0 to 1, and how old they are on the whole: 0 young, 1 like today's, 2 the last red ones. */
  private stars(t: number): { lit: number; age: number; /** how many of them there are yet, 0 to 1, and how bright those are */ born: number; shine: number } {
    const [first] = this.u.lumps.firstStars; if (!Number.isFinite(first) || this.u.lumps.verdict === 'none') return { lit: 0, age: 0, born: 0, shine: 0 }; const l = log10(max(t, 1)), f = log10(first);
    const born = smooth(f, f + 1.1, l), shine = (1 - 0.35 * smooth(9.6, 10.2, l)) * (1 - 0.45 * smooth(10.5, 10.95, l)) * (1 - 0.9 * smooth(11, 13.2, l)) * (1 - smooth(13.4, 14.1, l));
    return { born, shine, lit: born * shine, age: smooth(9, 10.2, l) + smooth(10.4, 12, l) };
  }

  shape(at: number): { h: number; color: string } {
    const m = this.moment(at), a = exp(min(m.lnA, 20)); const h = a < 1 ? 0.07 + 0.38 * sqrt(a) : 0.45 + 0.55 * (1 - exp(-(a - 1) / 8));
    if (m.T > T_DARK) { const [r, g, b] = glow(m.T).color.map((x) => Math.round(255 * x ** (1 / 2.2))); return { h, color: `rgb(${r} ${g} ${b})` }; }
    const s = this.stars(m.t), k = 0.22 + 0.78 * s.lit; if (s.lit < 0.02 && m.t > 1e13) return { h, color: 'rgb(58 60 70)' }; const c = s.age < 1 ? [170 + 85 * s.age, 195 + 5 * s.age, 255 - 125 * s.age] : [255, 200 - 100 * (s.age - 1), 130 - 80 * (s.age - 1)];
    return { h, color: `rgb(${c.map((x) => Math.round(60 * (1 - k) + x * k)).join(' ')})` };
  }
  update(at: number, dt: number, f: Frame, v: ShowView): void {
    const m = this.moment(at), u = this.u, g = glow(m.T), q = this.sheet.material.uniforms, w = this.web.material.uniforms;
    // The eye gets used to light over a huge range: every ten times more is one step brighter here.
    const see = g.nits > 0 || g.night > 0 ? clamp((log10(max(g.nits, g.night * 0.01, 1e-9)) + 4) / 11) : 0; const fog = smooth(-0.25, 0.1, log(u.firstLight.t / max(m.t, 1e-60)));
    (q.uView.value as THREE.Vector2).set(f.height * v.camera.aspect, f.height); (q.uCol.value as THREE.Color).setRGB(...g.color); q.uBright.value = 0.62 * see ** 1.7 * (1 + 0.9 * smooth(-22, -58, log(max(m.t, 1e-60)))) /* the first instants blind */; q.uWave.value = fog * smooth(-46, -28, log(max(m.t, 1e-60))); q.uSpots.value = 0.2 * smooth(-3.5, 0.5, log(max(m.t, 1e-60) / u.firstLight.t)); q.uFine.value = 26; q.uTime.value = at * 6 * fog;
    const heat = log10(m.T); q.uPairs.value = 0.8 * smooth(18.6, 16, heat) * smooth(8.8, 12.4, heat) ** 1.3; q.uLeft.value = smooth(11.6, 9.4, heat) * smooth(5.8, 8, heat); q.uGrain.value = smooth(3.22, 3.12, heat) * smooth(2.8, 2.9, heat); q.uBeat.value = at * 62; // the last antimatter goes at a billion degrees
    // Where matter has gone by now. The first sketch of the web goes out softly before the real one comes.
    if (this.next) { this.come = this.web.visible ? this.come - dt / 0.7 : 0; if (this.come <= 0) { this.come = 0; this.next(); this.next = null; } } else this.come = min(1, this.come + dt / 1.2);
    const D = u.growth(m.t); const geo = this.web.geometry; const F = this.frames;
    if (F.length && !this.every) { geo.setAttribute('aA', F[0]); geo.setAttribute('aB', F[1]); (w.uW.value as THREE.Vector2).set(D, D * D); }
    else if (F.length) { const x = clamp(D / this.every, 0, F.length - 1.0001), i = Math.floor(x); geo.setAttribute('aA', F[i]); geo.setAttribute('aB', F[i + 1]); (w.uW.value as THREE.Vector2).set(1 - (x - i), x - i); }
    const s = this.stars(m.t), clear = (1 - fog) * (1 - smooth(0.04, 0.3, see)) * smooth(0, 1, this.come);
    // Growing dark energy pulls even galaxies apart, faster and faster: evenly in the logarithm of the time that is left.
    const left = m.left; w.uRip.value = u.end.kind === 'rip' ? smooth(log10(2e8), log10(3e-8), log10(max(left, 1e-9))) : 0; w.uLoose.value = 1 - 0.75 * smooth(0.03, 0.75, D / u.growth(u.today)); w.uLit.value = s.shine * clear; w.uBorn.value = s.born; w.uAge.value = s.age; const cold = smooth(11.2, 13.4, log10(max(1, m.t)));
    w.uDark.value = clear * (1 - 0.3 * s.lit) * (1 - see) * (1 - 0.8 * cold) * (1 - 0.5 * smooth(13.4, 16, log10(max(1, m.t)))) * (1 - 0.9 * smooth(17, 90, log10(max(1, m.t)))) /* thinner and thinner, into black */ * (1 - 0.6 * (1 - s.born)) /* the dark age is dark */; w.uSeed.value = smooth(log(0.006), log(0.035), log(D / u.growth(u.today))) * (1 - smooth(log(0.06), log(0.3), log(D / u.growth(u.today))));
    // What will never be reached again goes out of the picture, from the rim inwards.
    const a = exp(min(m.lnA, 600)); const reach = u.edge(m.t).reach / a / BOX; w.uReach.value = Number.isFinite(reach) && reach > 0 ? max(reach, 0.055) : 9;
    // Space grows: shown gently, because the true change is too large for any picture.
    const grow = exp(0.3 * clamp(m.lnA, -2.2, 1.6)); this.web.scale.setScalar(grow); this.web.rotation.set(0.25, at * 2.2, 0); w.uK.value = v.k * grow; w.uSize.value = 0.0022 / f.pixel;
    this.web.visible = F.length > 0 && clear > 0.001;
  }
  words(at: number): ReturnType<ShowRun['words']> {
    const m = this.moment(at), s = this.age(at, m.t), e = this.u.end; const left = m.left;
    const facts = this.u.facts(m).slice(1).map(({ label, value, note }) => ({ label, value, note }));
    facts.unshift({ label: 'This ball of space', value: `${far((BOX * exp(min(m.lnA, 600)) * 63241.077))} wide`, note: `It always holds the same matter: ${plain(this.suns * SIDE ** 3 * 0.5236 || 1)} Suns. One point is ${plain(this.suns || 1)} Suns.` });
    if (m.T < T_DARK && this.stars(m.t).lit < 0.3) facts.splice(1, 0, { label: 'The blue threads', value: 'Dark matter', note: 'Drawn here, though no eye could see it.' });
    if (m.t > 0.02 * this.u.firstLight.t && m.T > T_DARK) facts.splice(1, 0, { label: 'The spots in the glow', value: 'Drawn 20,000 times too strong', note: 'The real ones differ by about one part in a hundred thousand.' });
    const part = m.t / 13.8e9; if (Math.abs(this.u.today / 13.8e9 - 1) < 0.02 && part <= 1.0005) facts.splice(1, 0, { label: 'If all of it were one year', value: calendar(part), note: part > 0.9995 ? 'Everything people have ever written down fits into the last 12 seconds.' : 'From the beginning on 1 January to today at midnight on 31 December.' });
    return { clock: Number.isFinite(left) && left < 0.02 * e.years ? left > 0 ? `${clock(left)} before the end` : 'The end' : `${clock(m.t)} after the beginning`, now: `${s.is} ${s.looks === 'Not known.' ? '' : s.looks === 'Black.' ? 'Black to any eye: the blue points are dark matter, drawn so that we see where it is.' : s.looks}`.trim(), sure: this.u.ours && m.t > this.u.today * 1.0005 && s.sure !== 'unknown' ? 'predicted' : s.sure, ...(this.u.ours && m.t > this.u.today * 1.0005 ? { basis: 'The future, worked out from what is measured today.' } : {}), facts: facts.slice(0, 9) };
  }
  events(at: number): { when: string; text: string }[] { const t = this.moment(at).t; return this.news.filter((e) => e.t <= t && e.at <= at + 1e-9).slice(-5).map((e) => ({ when: this.when(e.t, e.left), text: e.text })); }
  hurry(at: number): number { return 1 + 1.4 * smooth(0.7, 0.74, at); } // from here on hardly anything changes to the eye
  camera(at: number): ReturnType<ShowRun['camera']> { const m = this.moment(at), reach = this.u.edge(m.t).reach / exp(min(m.lnA, 600)) / BOX; const close = Number.isFinite(reach) ? smooth(0.5, 0.05, reach) : 0;
    return { dist: (1.28 - 0.4 * smooth(0.4, 0.7, at)) * (1 - close) + 0.34 * close, min: 0.18, max: 4, pitch: 0.22 }; }
  sky(): number { return 0; }
  dispose(): void { this.ticket++; this.worker?.terminate(); this.worker = null; this.drop(); this.sheet.geometry.dispose(); this.sheet.material.dispose(); this.web.material.dispose(); this.group.removeFromParent(); }
}

/** All of time from the beginning to today, told as one year. */
function calendar(part: number): string {
  if (part > 0.9995) return '31 December, midnight'; const d = new Date(Date.UTC(2023, 0, 1) + part * 365 * 86_400_000), day = `${d.getUTCDate()} ${['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'][d.getUTCMonth()]}`;
  return part * 365 * 1440 < 1 ? '1 January, the first minute' : part * 365 < 1 ? `${day}, ${d.getUTCHours()}:${String(d.getUTCMinutes()).padStart(2, '0')} at night` : day;
}

export const cosmos: Show = {
  id: 'cosmos', title: 'The Big Bang, and everything after', line: 'From the first moments to the last. Change what the universe is made of.',
  needs: [
    { id: 'matter', label: 'Matter, times ours', kind: 'range', min: 0.05, max: 20, value: 1, unit: '', log: true },
    { id: 'dark', label: 'Dark energy, times ours', kind: 'range', min: -3, max: 10, value: 1, unit: '' },
    { id: 'w', label: 'Dark energy: below −1 it grows, above it thins out', kind: 'range', min: -3, max: 0, value: -1, unit: '' },
  ],
  presets: RECIPES.map((r) => ({ id: r.id, label: r.name, set: { recipe: r.id, matter: r.recipe.matter ?? 1, dark: r.recipe.dark ?? 1, w: r.recipe.w ?? -1, wa: r.recipe.wa ?? 0, H0: r.recipe.H0 ?? 0 } })),
  open: async (p) => new CosmosRun(p),
};
