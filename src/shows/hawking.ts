// A black hole that leaks away. All numbers come from physics/hawking.ts. Accepted theory, never seen.
// Real: how much it gives off, of what kind, how hot and how small it is at every moment, and the light bent round it.
// Chosen for the eye: the hole always fills the same part of the picture though it shrinks; what flies out is drawn as sparks (in truth waves, about
// 13 times as long as the hole's radius); gamma rays are turned into colours; brightness is squeezed; time on the screen runs slower and slower.
import * as THREE from 'three';
import type { Params } from '../physics/experiments';
import { eventsOf, factsAt, holeAt, LAST, leftAt, look, massAt, placeOfLeft, type HoleEvent, type Kind } from '../physics/hawking';
import { span } from '../physics/facts';
import { starColor } from '../physics/star';
import { HoleView } from '../scene/hole';
import { YEAR_S, type Frame } from '../types';
import { filmed, type Show, type ShowRun, type ShowStage, type ShowView } from './show';

const { min, max, exp, PI, sqrt, cos, sin, floor } = Math;
const clamp = (x: number, a = 0, b = 1): number => min(b, max(a, x));
const smooth = (a: number, b: number, x: number): number => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const END = 0.94; // the hole is gone here; after it the last flash flies off
const KINDS: Kind[] = ['light', 'gravity waves', 'neutrinos', 'electrons', 'muons and taus', 'pions', 'quarks and gluons', 'W, Z and Higgs'];
const TINT: [number, number, number][] = [[1, 0.9, 0.7], [0.45, 0.4, 0.75], [0.3, 0.5, 0.85], [0.45, 0.95, 1], [0.5, 1, 0.7], [1, 0.75, 0.45], [1, 0.45, 0.22], [1, 0.5, 0.75]];

// Each spark is a short line that flies straight out from close to the edge. Which kind it is follows the true shares of the energy.
const RAY_V = `attribute vec4 aWay; attribute vec3 aR; uniform float uTime, uMany, uAfter, uReach; uniform float uUpTo[8]; uniform vec3 uTint[8]; varying vec3 vC;
void main(){ int kind = 7; for (int i = 7; i >= 0; i--) if (aR.y < uUpTo[i]) kind = i; float turn = uTime * (.8 + .4 * aWay.w) + aWay.w * 37., born = floor(turn), go = turn - born;
  float s = fract(sin(born * 12.9898 + aR.z * 78.233) * 43758.5453); vec3 dir = normalize(aWay.xyz + .35 * vec3(s - .5, fract(s * 7.) - .5, fract(s * 13.) - .5)); bool on = aR.x < uMany;
  if (uAfter > 0.) { go = uAfter * (.35 + .65 * aR.z); dir = aWay.xyz; on = aR.x < 1.; }
  float r = 1.15 + uReach * go, l = (.25 + .9 * aR.z) * (uAfter > 0. ? 1. + 14. * uAfter : 1. + .4 * r * .2), at = r + l * position.x; vec4 m = modelViewMatrix * vec4(dir * at, 1.); gl_Position = projectionMatrix * m;
  float fade = smoothstep(0., .06, go) * (uAfter > 0. ? exp(-uAfter * 3.4) * 1.6 : (1. - go) * (1. - go)); vC = uTint[kind] * fade * (.12 + .88 * position.x) * (.35 + .65 * aR.z); if (!on) gl_Position = vec4(2., 2., 2., 1.); }`;
const RAY_F = `varying vec3 vC; uniform float uGain; void main(){ gl_FragColor = vec4(vC * uGain, 1.); }`;
const GLOW_V = `uniform float uSize; void main(){ gl_Position = projectionMatrix * modelViewMatrix * vec4(0., 0., 0., 1.); gl_PointSize = uSize; }`;
const GLOW_F = `uniform vec3 uCol; uniform float uHole, uSize, uShell; void main(){ float r = length(gl_PointCoord - .5) * uSize, x = r / max(uHole, 1.); float ring = uShell > 0. ? exp(-pow((r / uSize * 2. - uShell) / .1, 2.)) * .5 : 0.; float g = uHole > 1. ? exp(-max(0., x - 1.) * 1.5) * smoothstep(.86, 1.06, x) + .07 * exp(-max(0., x - 1.) * .3) * smoothstep(.86, 1.06, x) : exp(-r / uSize * 13.) * 1.6; gl_FragColor = vec4(uCol * (g + ring) * smoothstep(1., .7, r / uSize * 2.), 1.); }`;
const ADD = { transparent: true, depthTest: false, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor } as const;

const left = (s: number): string => (s >= 1e-6 ? span(s / YEAR_S) : `${Math.max(1, Math.round(s * 1e9))} billionths of a second`);

class HawkingRun implements ShowRun {
  readonly group = new THREE.Group(); seconds = 66; stages: ShowStage[] = []; bloom = 0.35;
  private start = 1e12; private said: (HoleEvent & { at: number })[] = []; private readonly hole: HoleView; private readonly still = new THREE.Group(); private readonly front = new THREE.Group(); private kept: { at: number; say: ReturnType<ShowRun['words']> } | null = null; private levels = new Float32Array(241);
  private readonly rays: THREE.LineSegments<THREE.BufferGeometry, THREE.ShaderMaterial>; private readonly glow: THREE.Points<THREE.BufferGeometry, THREE.ShaderMaterial>;

  constructor(p: Params, big: boolean) {
    this.hole = new HoleView(big); this.still.add(this.hole.group); this.group.add(this.still); this.hole.group.traverse((o) => { o.renderOrder = 1; }); this.front.renderOrder = 2; this.group.add(this.front); // three.js draws whole groups by their order first
    const n = big ? 5200 : 2600, end = new Float32Array(n * 6), way = new Float32Array(n * 8), r3 = new Float32Array(n * 6); let q = 11; const chance = (): number => { q = (q * 16807) % 2147483647; return q / 2147483647; };
    for (let i = 0; i < n; i++) { const z = 2 * chance() - 1, a = 2 * PI * chance(), s = sqrt(1 - z * z), w = [s * cos(a), z, s * sin(a), chance()], r = [(i + 0.5) / n, chance(), chance()]; for (let k = 0; k < 2; k++) { end[6 * i + 3 * k] = k; way.set(w, 8 * i + 4 * k); r3.set(r, 6 * i + 3 * k); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(end, 3)); g.setAttribute('aWay', new THREE.BufferAttribute(way, 4)); g.setAttribute('aR', new THREE.BufferAttribute(r3, 3));
    this.rays = new THREE.LineSegments(g, new THREE.ShaderMaterial({ vertexShader: RAY_V, fragmentShader: RAY_F, ...ADD, uniforms: { uTime: { value: 0 }, uMany: { value: 0 }, uAfter: { value: 0 }, uReach: { value: 13 }, uGain: { value: 1 }, uUpTo: { value: new Float32Array(8) }, uTint: { value: TINT.map((c) => new THREE.Vector3(...c)) } } }));
    this.glow = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(3), 3)), new THREE.ShaderMaterial({ vertexShader: GLOW_V, fragmentShader: GLOW_F, ...ADD, uniforms: { uSize: { value: 10 }, uCol: { value: new THREE.Color() }, uHole: { value: 1 }, uShell: { value: 0 } } }));
    for (const [i, o] of [this.glow, this.rays].entries()) { o.frustumCulled = false; o.renderOrder = 2 + i; this.front.add(o); } this.set(p);
  }
  set(p: Params): void {
    this.start = Number(p.mass) * 1000; this.kept = null; // the dial is in tons
    const place = (s: number): number => (s <= LAST ? END : END * clamp(placeOfLeft(this.start, s))); this.said = eventsOf(this.start).map((e) => ({ ...e, at: e.left <= 0 ? END + 0.012 : place(e.left) }));
    for (let i = 0; i <= 240; i++) this.levels[i] = this.levelOf(massAt(leftAt(this.start, i / 240)));
    const stages: ShowStage[] = [{ at: 0, label: this.said[0].text.includes('feed') ? 'Too cold to shrink today' : 'It leaks', when: `${left(leftAt(this.start, 0))} left` }], add = (re: RegExp, label: string): void => { const e = this.said.find((x) => re.test(x.text)); if (e && e.at > stages[stages.length - 1].at + 0.11 && e.at < 0.86) stages.push({ at: e.at, label, when: `${left(e.left)} left` }); };
    add(/Hotter than the sky/, 'Hotter than the sky'); add(/light we could see/, 'Red hot'); add(/electrons/, 'Matter comes out'); add(/quarks/, 'Quarks come out'); add(/One minute/, 'The last minute'); stages.push({ at: END, label: 'The end', when: 'nobody knows what is left' }); this.stages = stages;
  }
  /** 0 to 1: how much it gives off, squeezed. The whole range, from a hole like the Sun to the last moment, is 10^56. */
  private levelOf(kg: number): number { const P = holeAt(kg).watts; return clamp((Math.log10(P) + 29) / 58) ** 1.6 * 0.75 + 0.25 * look(kg).level; }
  private kgAt(at: number): number { return massAt(leftAt(this.start, min(1, at / END))); }

  /** The sparks fly on by the clock on the wall while the time line moves, however slowly a film moves it. */
  private flow = 0; private was = 0;
  update(at: number, dt: number, f: Frame, v: ShowView): void {
    const gone = at >= END, after = gone ? (at - END) / (1 - END) : 0, kg = this.kgAt(at), h = holeAt(kg), level = this.levelOf(kg), here = new THREE.Vector3().copy(this.group.position), far = here.length() / v.k;
    this.still.scale.setScalar(1 / v.k); this.still.position.copy(this.group.position).multiplyScalar(-1 / v.k); this.hole.group.visible = !gone; if (!gone) this.hole.update({ rs: 1, feeding: 0, seen: [], sky: v.sky, tilt: new THREE.Vector3(0, 1, 0) }, { pos: here, k: v.k, dist: far }, f);
    const u = this.rays.material.uniforms; let sum = 0; for (let i = 0; i < 8; i++) { sum += h.kinds.find((k) => k.kind === KINDS[i])?.share ?? 0; (u.uUpTo.value as Float32Array)[i] = i === 7 ? 1.01 : sum; }
    if (at !== this.was) this.flow += min(dt, 0.1) * (0.16 + 0.1 * level); this.was = at; u.uTime.value = this.flow; u.uMany.value = 0.01 + 0.99 * level ** 3.4; u.uAfter.value = gone ? max(1e-4, after) : 0; u.uReach.value = gone ? 60 : 13; u.uGain.value = gone ? 1.6 : (0.5 + 0.9 * level) * this.warm(at);
    // Cold is drawn red, hot blue: a translation, because its own light is far outside of what eyes see.
    const T = 1300 * (26000 / 1300) ** (clamp(level) ** 1.7), c = starColor(T), g = this.glow.material.uniforms, size = min(v.renderer.domElement.clientWidth, v.renderer.domElement.clientHeight) * f.dpr, edge = 2.6 / sqrt(max(1, far * far - 6.76)) / f.pixel; const lit = this.warm(at), s = gone ? 5 * exp(-after * 5) : 0.03 + 0.62 * level ** 3 + 1.6 * smooth(0.98, 1, at / END);
    (g.uCol.value as THREE.Color).setRGB(c[0], c[1], c[2]).multiplyScalar(s * lit); g.uHole.value = gone ? 0 : edge; g.uSize.value = min(gone ? size * (0.5 + 1.2 * after) + max(0, edge * 9 - size * 0.5) * exp(-after * 18) : max(size * 0.5, edge * 9), 2047); /* the last glow runs on into the flash */ g.uShell.value = gone ? 0.75 * after : 0; this.glow.visible = !gone || after < 0.98; this.rays.visible = !gone || after < 0.98;
  }

  /** The film speaks of the great cold holes first: its hole gives off nothing until the words come to the small ones. */
  private warm(at: number): number { return at < 0.12 && filmed() ? 0.04 + 0.96 * smooth(0.07, 0.115, at) : 1; }

  shape(at: number): { h: number; color: string } {
    if (at > END) { const k = exp(-(at - END) * 90); return { h: 0.03 + 0.97 * k, color: `rgb(${[200, 215, 255].map((x) => Math.round(x * (0.4 + 0.6 * k))).join(' ')})` }; }
    const x = (at / END) * 240, i = min(239, floor(x)), l = this.levels[i] + (this.levels[i + 1] - this.levels[i]) * (x - i), c = starColor(1300 * 20 ** (clamp(l) ** 1.7)); return { h: 0.04 + 0.92 * l ** 2.2, color: `rgb(${c.map((q) => Math.round(255 * clamp(q) ** 0.45)).join(' ')})` };
  }
  words(at: number): ReturnType<ShowRun['words']> {
    const k = Math.round(at * 1500) / 1500; if (this.kept?.at === k) return this.kept.say; const gone = k >= END, s = leftAt(this.start, min(1, k / END)), kg = this.kgAt(k), h = holeAt(kg); let now: string;
    if (gone) now = 'A flash of gamma rays, and it is gone. Whether something is left behind, nobody knows.';
    else if (h.grows && k < 0.03) now = 'Today such a hole takes in more from the cold glow of the sky than it gives off. Here it is alone in empty space.';
    else if (h.T < 2.7255) now = 'It leaks so little that nothing could ever notice. The larger the hole, the colder it is.';
    else if (h.T < 1e6) now = 'The smaller it gets, the hotter it gets, and the faster it shrinks.';
    else if (h.T < 1e10) now = 'Smaller than an atom, and already as hot as the inside of a star. It gives off X-rays.';
    else if (kg > 1e11) now = 'A tiny hole, heavy as a mountain, hotter than the middle of any star. It gives off gamma rays and particles.';
    else if (s > 3600 * 24 * 365) now = 'Lighter than a mountain now, and far hotter than the middle of any star.';
    else if (s > 60) now = 'It runs away now: hotter, brighter, smaller, faster.';
    else now = 'The last moments. What is left of its mass flies off as fast particles and gamma rays.';
    const facts = gone ? [{ label: 'Time left', value: 'none' }, { label: 'Gave off in its last second', value: `${(Math.round(massAt(1) / 1e4) * 10).toLocaleString('en-US')} tons of mass, as energy`, note: 'That is what telescopes look for. They have found no such flash so far.' }, { label: 'What is left', value: 'not known', note: 'That needs a theory of gravity for the very small. There is none yet.' }] : factsAt(kg).slice(0, 8); if (!gone) facts.push({ label: 'How it is drawn', value: 'not to scale', note: 'The hole is kept the same size on the screen while it shrinks. The sparks stand for waves that are longer than the hole is wide. Red is cold and blue is hot, but no eye could see it.' });
    const say = { clock: gone ? 'Gone' : k < 0.07 && filmed() ? '' : `${left(s)} left`, now, sure: gone ? ('unknown' as const) : ('predicted' as const), facts }; this.kept = { at: k, say }; return say;
  }
  events(at: number): { when: string; text: string }[] { return this.said.filter((e) => e.at <= at + 1e-6).slice(-5).map((e) => ({ when: e.at === 0 ? 'start' : e.left <= 0 ? 'the end' : `${left(e.left)} left`, text: e.text })); }
  hurry(at: number): number { return 1 + 0.9 * smooth(0.04, 0.1, at) * (1 - smooth(0.62, 0.7, at)); }
  camera(at: number): ReturnType<ShowRun['camera']> { return { dist: 17 + 5 * smooth(0.7, 1, at), min: 4, max: 160, pitch: 0.2, yaw: 0.9 + 0.7 * at }; }
  sky(at: number): number { return 0.85 - 0.45 * smooth(0.6, END, at) * (1 - smooth(END + 0.02, 1, at)) + 0.65 * smooth(END + 0.025, 1, at); }
  dispose(): void { this.hole.dispose(); this.rays.geometry.dispose(); this.rays.material.dispose(); this.glow.geometry.dispose(); this.glow.material.dispose(); this.group.removeFromParent(); }
}


export const hawking: Show = {
  id: 'hawking', title: 'A black hole leaks away', line: 'By Hawking’s theory black holes give off a little heat. Small ones would shrink, get hotter, and end in a flash.',
  needs: [{ id: 'mass', label: 'Mass at the start', kind: 'range', min: 1e3, max: 1e34, value: 5.29e8, unit: 'tons', log: true }],
  presets: [
    { id: 'now', label: 'One that ends today', set: { mass: 5.29e8 } }, { id: 'mountain', label: 'As heavy as a mountain', set: { mass: 1e9 } }, { id: 'moon', label: 'As the Moon', set: { mass: 7.35e19 } }, { id: 'sun', label: 'As the Sun', set: { mass: 1.98841e27 } }, { id: 'home', label: "Our galaxy's hole", set: { mass: 8.55e33 } },
  ],
  open: async (p, big) => new HawkingRun(p, big),
};
