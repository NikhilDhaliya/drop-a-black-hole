// The history of the universe, from its first trillionth of a second to the last black holes. All numbers come from physics/cosmos.ts.
// One ball of space is followed: it always holds the same matter, so it is drawn at nearly the same size while its true width is told in words.
// Real: times, temperatures, the colour of the glow, how lumpy matter is at every size, how gravity gathers it. Chance: where the lumps are.
// Chosen for the eye: dark matter is drawn (nobody could see it), and the spots in the first light are drawn thousands of times too strong.
import * as THREE from 'three';
import type { Params } from '../physics/experiments';
import { RECIPES, T_DARK, clock, glow, makeCosmos } from '../physics/cosmos';
import type { Cosmos, CosmosEvent, CosmosStage, Moment, Recipe } from '../physics/cosmos';
import { far, plain } from '../physics/facts';
import type { Frame } from '../types';
import type { Show, ShowRun, ShowStage, ShowView } from './show';
import type { Answer, Ask } from './cosmos-worker';

const { min, max, exp, log, log10, abs, sqrt } = Math;
const clamp = (x: number, a = 0, b = 1): number => min(b, max(a, x));
const smooth = (a: number, b: number, x: number): number => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const SIDE = 64, BOX = 5e8; // points along a side; light years across today

const GLOW_V = `varying vec3 vD; void main(){ vec3 e = vec3((position.x + projectionMatrix[2][0]) / projectionMatrix[0][0], (position.y + projectionMatrix[2][1]) / projectionMatrix[1][1], -1.); vD = e * mat3(viewMatrix); gl_Position = vec4(position.xy, 0., 1.); }`;
const GLOW_F = `precision highp float; uniform vec3 uCol; uniform vec2 uView; uniform float uBright, uSpots, uFine, uTime, uWave; varying vec3 vD;
float h(vec3 p){ p = fract(p * vec3(.1031, .1030, .0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
float n(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * f * (f * (f * 6. - 15.) + 10.); return mix(mix(mix(h(i), h(i + vec3(1,0,0)), f.x), mix(h(i + vec3(0,1,0)), h(i + vec3(1,1,0)), f.x), f.y), mix(mix(h(i + vec3(0,0,1)), h(i + vec3(1,0,1)), f.x), mix(h(i + vec3(0,1,1)), h(i + vec3(1,1,1)), f.x), f.y), f.z); }
void main(){ vec3 d = normalize(vD) * uFine; float s = n(d + uTime) * .55 + n(d * 2.1 - uTime) * .3 + n(d * 4.3 + 7.) * .15 - .5;
  vec3 c = uCol * uBright * (1. + uSpots * s * 2.); c = mix(c, c * vec3(1. + s * .5, 1., 1. - s * .6), uSpots);
  float w = n(d * .2 + uTime * vec3(1.6, .7, -1.1)) * .6 + n(d * .47 - uTime * vec3(1.9, -1.2, .8)) * .4 - .5; c *= 1. + uWave * 1.5 * w; // sound in the hot gas
  float grain = (h(vec3(gl_FragCoord.xy, 1.)) - .5) / 255.;
  float tall = step(uView.x, uView.y); vec2 q = gl_FragCoord.xy / uView - mix(vec2(.6, .62), vec2(.5, .56), tall); q.x *= uView.x / uView.y; c *= mix(.1, 1.1, exp(-dot(q, q) * mix(4.6, 9., tall)));
  gl_FragColor = vec4(max(c + grain * step(.001, uBright), 0.), 1.); }`;
// Every point stands for one lump of matter. Two sets of shifts, weighed: either the first two orders of theory, or two neighbouring moments of the gravity run.
const WEB_V = `attribute vec3 aStart, aA, aB; attribute float aCrowd; uniform vec2 uW; uniform vec3 uHome; uniform float uRip, uLoose, uSize, uLit, uDark, uAge, uReach, uK; varying vec3 vC;
float h(vec3 p){ p = fract(p * vec3(.1031, .1030, .0973) * 913.7); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
void main(){ vec3 any = vec3(h(aStart), h(aStart.yzx + 3.1), h(aStart.zxy + 7.7)) - .5; // off the even start, by chance: matter has no grid
  float late = (1. - uLoose) / .75; float loose = mix(1., .8 / (1. + .25 * max(aCrowd - 1., 0.)), late * late); vec3 p = fract(aStart + any * loose * 1.9 / 64. + uW.x * aA + uW.y * aB - uHome + .5) - .5; float r = length(p); p *= 1. + uRip * uRip * 26. * (.7 + .6 * any.x + .3); vec4 m = modelViewMatrix * vec4(p, 1.); gl_Position = projectionMatrix * m;
  float edge = (1. - smoothstep(.40, .5, r)) * (1. - smoothstep(.8, 1.05, r / max(uReach, 1e-4))) * (1. - .75 * uRip); float near = -m.z / uK;
  float knot = smoothstep(.2, 2.6, log(max(aCrowd, .05)) / 2.302585); // thin places to crowded ones
  // stars are born where matter is crowded; young ones shine blue-white, old ones gold and then red
  vec3 young = vec3(.62, .76, 1.), old = vec3(1., .74, .42), last = vec3(1., .30, .12); vec3 star = uAge < 1. ? mix(young, old, uAge) : mix(old, last, uAge - 1.);
  float size = uSize / max(near, .05); float lit = uLit * knot * knot; gl_PointSize = clamp(size * (.7 + 1.5 * knot * uLit), 1., 26.);
  vC = (mix(vec3(.16, .24, .72), vec3(.42, .36, .86), knot) * uDark * (1. - .93 * knot * min(1., uLit * 1.6)) * (.3 + .75 * smoothstep(-.1, 1.3, log(max(aCrowd, .05)) / 2.302585)) + star * lit * 1.25) * edge * min(1., size * size * .5) * smoothstep(.02, .16, near); if (edge <= 0.) gl_Position = vec4(2., 2., 2., 1.); }`;
const WEB_F = `varying vec3 vC; void main(){ float r = length(gl_PointCoord - .5) * 2.; gl_FragColor = vec4(vC * exp(-r * r * 3.6) * smoothstep(1., .7, r), 1.); }`;

class CosmosRun implements ShowRun {
  readonly group = new THREE.Group(); seconds = 125; stages: ShowStage[] = []; bloom = 0.36;
  private u!: Cosmos; private ages: CosmosStage[] = []; private news: CosmosEvent[] = []; private key = ''; private ticket = 0;
  private worker: Worker | null = null; private frames: THREE.BufferAttribute[] = []; private every = 1; private zero!: THREE.BufferAttribute; private suns = 0;
  private readonly sheet: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>; private readonly web: THREE.Points<THREE.BufferGeometry, THREE.ShaderMaterial>;

  constructor(p: Params) {
    this.sheet = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ vertexShader: GLOW_V, fragmentShader: GLOW_F, depthTest: false, depthWrite: false, transparent: true, uniforms: { uCol: { value: new THREE.Color() }, uView: { value: new THREE.Vector2(1, 1) }, uBright: { value: 0 }, uSpots: { value: 0 }, uFine: { value: 20 }, uTime: { value: 0 }, uWave: { value: 0 } } }));
    this.sheet.frustumCulled = false; this.sheet.renderOrder = -8; this.group.add(this.sheet);
    const N = SIDE ** 3, start = new Float32Array(N * 3); let i = 0; for (let x = 0; x < SIDE; x++) for (let y = 0; y < SIDE; y++) for (let z = 0; z < SIDE; z++) { start[i++] = (x + 0.5) / SIDE; start[i++] = (y + 0.5) / SIDE; start[i++] = (z + 0.5) / SIDE; }
    const g = new THREE.BufferGeometry(), a = new THREE.BufferAttribute(start, 3); g.setAttribute('position', a); g.setAttribute('aStart', a); this.zero = new THREE.BufferAttribute(new Float32Array(N * 3), 3); g.setAttribute('aA', this.zero); g.setAttribute('aB', this.zero); g.setAttribute('aCrowd', new THREE.BufferAttribute(new Float32Array(N).fill(1), 1));
    this.web = new THREE.Points(g, new THREE.ShaderMaterial({ vertexShader: WEB_V, fragmentShader: WEB_F, transparent: true, depthTest: false, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
      uniforms: { uW: { value: new THREE.Vector2() }, uHome: { value: new THREE.Vector3(0.5, 0.5, 0.5) }, uRip: { value: 0 }, uLoose: { value: 1 }, uSize: { value: 2 }, uLit: { value: 0 }, uDark: { value: 0 }, uAge: { value: 0 }, uReach: { value: 9 }, uK: { value: 1 } } }));
    this.web.frustumCulled = false; this.group.add(this.web); this.set(p);
  }

  set(p: Params): void {
    const H0 = Number(p.H0 ?? 0); const recipe: Partial<Recipe> = { matter: Number(p.matter), ordinary: min(1, Number(p.matter)), dark: Number(p.dark), w: Number(p.w), wa: Number(p.wa ?? 0), ...(H0 > 0 ? { H0 } : {}) };
    const key = JSON.stringify(recipe); if (key === this.key) return; this.key = key;
    const ours = RECIPES.find((r) => r.id === p.recipe); const wish = p.recipe && ours && abs(Number(p.matter) - (ours.recipe.matter ?? 1)) < 0.02 && abs(Number(p.dark) - (ours.recipe.dark ?? 1)) < 0.03 && abs(Number(p.w) - (ours.recipe.w ?? -1)) < 0.03 ? ours.recipe : recipe;
    const u = (this.u = makeCosmos(wish)); this.ages = u.stages(); this.news = u.events();
    const T = u.timeline; this.stages = []; for (const s of this.ages) { if (T.of(s.to) <= 0) continue; this.stages.push({ at: this.stages.length ? s.at : 0, label: s.name, when: this.when(max(s.from, 1e-12 / 3.15576e7), s.left) }); }
    // The web of this universe. Until its gravity has been worked out, the first two orders of theory stand in.
    const id = ++this.ticket; this.worker ??= this.hire(); this.worker.postMessage({ id, recipe: wish, n: SIDE, box: BOX } satisfies Ask);
  }
  private hire(): Worker {
    const w = new Worker(new URL('./cosmos-worker.ts', import.meta.url), { type: 'module' });
    w.onmessage = (e: MessageEvent<Answer>): void => {
      const m = e.data; if (m.id !== this.ticket) return; const g = this.web.geometry;
      this.drop(); g.setAttribute('aCrowd', new THREE.BufferAttribute(m.crowd, 1)); (this.web.material.uniforms.uHome.value as THREE.Vector3).set(...m.home);
      if (m.kind === 'start') { this.frames = [new THREE.BufferAttribute(m.first, 3), new THREE.BufferAttribute(m.second, 3)]; this.every = 0; this.suns = m.suns; } else { this.frames = m.frames.map((f) => new THREE.BufferAttribute(f, 3)); this.every = m.every; }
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
  private stars(t: number): { lit: number; age: number } {
    const [first] = this.u.lumps.firstStars; if (!Number.isFinite(first) || this.u.lumps.verdict === 'none') return { lit: 0, age: 0 }; const l = log10(max(t, 1)), f = log10(first);
    return { lit: smooth(f, f + 1.1, l) * (1 - 0.35 * smooth(9.6, 10.2, l)) * (1 - 0.8 * smooth(11, 13.6, l)) * (1 - smooth(13.6, 14.2, l)), age: smooth(9, 10.2, l) + smooth(10.8, 13, l) };
  }

  shape(at: number): { h: number; color: string } {
    const m = this.moment(at), a = exp(min(m.lnA, 20)); const h = a < 1 ? 0.07 + 0.38 * sqrt(a) : 0.45 + 0.55 * (1 - exp(-(a - 1) / 8));
    if (m.T > T_DARK) { const [r, g, b] = glow(m.T).color.map((x) => Math.round(255 * x ** (1 / 2.2))); return { h, color: `rgb(${r} ${g} ${b})` }; }
    const s = this.stars(m.t), k = 0.22 + 0.78 * s.lit; if (s.lit < 0.02 && m.t > 1e13) return { h, color: 'rgb(58 60 70)' }; const c = s.age < 1 ? [170 + 85 * s.age, 195 + 5 * s.age, 255 - 125 * s.age] : [255, 200 - 100 * (s.age - 1), 130 - 80 * (s.age - 1)];
    return { h, color: `rgb(${c.map((x) => Math.round(60 * (1 - k) + x * k)).join(' ')})` };
  }
  update(at: number, _dt: number, f: Frame, v: ShowView): void {
    const m = this.moment(at), u = this.u, g = glow(m.T), q = this.sheet.material.uniforms, w = this.web.material.uniforms;
    // The eye gets used to light over a huge range: every ten times more is one step brighter here.
    const see = g.nits > 0 || g.night > 0 ? clamp((log10(max(g.nits, g.night * 0.01, 1e-9)) + 4) / 11) : 0; const fog = smooth(-0.25, 0.1, log(u.firstLight.t / max(m.t, 1e-60)));
    (q.uView.value as THREE.Vector2).set(f.height * v.camera.aspect, f.height); (q.uCol.value as THREE.Color).setRGB(...g.color); q.uBright.value = 0.62 * see ** 1.7; q.uWave.value = fog * smooth(-46, -28, log(max(m.t, 1e-60))); q.uSpots.value = 0.2 * smooth(-3.5, 0.5, log(max(m.t, 1e-60) / u.firstLight.t)); q.uFine.value = 26; q.uTime.value = at * 6 * fog;
    // Where matter has gone by now
    const D = u.growth(m.t); const geo = this.web.geometry; const F = this.frames;
    if (F.length && !this.every) { geo.setAttribute('aA', F[0]); geo.setAttribute('aB', F[1]); (w.uW.value as THREE.Vector2).set(D, D * D); }
    else if (F.length) { const x = clamp(D / this.every, 0, F.length - 1.0001), i = Math.floor(x); geo.setAttribute('aA', F[i]); geo.setAttribute('aB', F[i + 1]); (w.uW.value as THREE.Vector2).set(1 - (x - i), x - i); }
    const s = this.stars(m.t), clear = (1 - fog) * (1 - smooth(0.5, 0.72, see));
    // Growing dark energy pulls even galaxies apart, faster and faster: evenly in the logarithm of the time that is left.
    const left = m.left; w.uRip.value = u.end.kind === 'rip' ? smooth(log10(2e8), log10(3e-8), log10(max(left, 1e-9))) : 0; w.uLoose.value = 1 - 0.75 * smooth(0.03, 0.75, D / u.growth(u.today)); w.uLit.value = s.lit * clear; w.uAge.value = s.age; const cold = smooth(13.5, 17, log10(max(1, m.t)));
    w.uDark.value = clear * (1 - 0.3 * s.lit) * (1 - see) * (1 - 0.8 * cold);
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
