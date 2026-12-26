// A star that comes too close to a black hole. All numbers come from physics/shred.ts, worked out in a worker while the picture runs.
// Real: the gas, its way, its times, the light bent round the hole. Not known, and said so: how fast the gas settles and how bright it gets.
// Chosen for the eye: brightness is squeezed, because the real range from the first gas to the flare is far too wide for a screen. The star's surface while it is
// round is the lab's own (scene/star.ts). Each drop of gas has a soft warm rim and thin gas a soft glow round it, so that the stream reads as one body of hot gas.
import * as THREE from 'three';
import type { Params } from '../physics/experiments';
import { starColor } from '../physics/star';
import { depthOf, limits, presets } from '../physics/shred';
import type { ShredSetup } from '../physics/shred';
import { HoleView } from '../scene/hole';
import { StarView } from '../scene/star';
import { Tag } from '../scene/tag';
import type { Frame, StarState } from '../types';
import type { Show, ShowRun, ShowStage, ShowView } from './show';
import type { Answer, Ask, Story } from './shred-worker';

const { min, max, exp, log, abs, atan2, floor, hypot } = Math;
const clamp = (x: number, a = 0, b = 1): number => min(b, max(a, x));
const smooth = (a: number, b: number, x: number): number => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const PARTS = 480;

// A drop of gas glows in the colour of its heat and hides what is behind it, so that thick gas is one glowing body and never burns out to white.
const GAS_V = `attribute vec4 aDrop; attribute float aSeen; uniform sampler2D uHeat; uniform vec3 uHole; uniform float uK, uPixel, uShade, uGain, uLeast, uMost, uFat, uHaze, uCore; varying vec3 vC, vE; varying float vA;
void main(){ vec4 m = modelViewMatrix * vec4(aDrop.xyz, 1.); gl_Position = projectionMatrix * m; float near = -m.z / uK;
  float along = dot(m.xyz, uHole) / dot(uHole, uHole), off = length(m.xyz - uHole * along); bool behind = along > 1. && off < uShade * along; // the hole is in front of it
  float px = uFat * aDrop.w / max(near, 1e-9) / uPixel, least = uLeast, T = clamp(aSeen, 1500., 200000.);
  vec3 hue = texture2D(uHeat, vec2(log(T / 1500.) / log(200000. / 1500.), .5)).rgb; float warm = 1. - smoothstep(5500., 12000., T);
  // big drops lie many deep: half of them do the work of all (chosen by pairs, as the drops are made in mirrored pairs)
  float k = min(1., pow(px / least, .7)) * pow(min(1., 5. / px), 1.25), many = smoothstep(16., 28., px); k *= fract(float(gl_VertexID / 2) * .6180339887) < .5 ? 1. - many : 1. + .8 * many;
  gl_PointSize = clamp(px, least, uMost); vE = vec3(1. - .4 * warm, 1. + .2 * warm, 1. + 1.8 * warm); // the rim of a drop of cool gas is redder, as the edge of a star is
  // thin gas, smaller than a few pixels: a wide soft glow as well
  if (uHaze > 0.) { float got = max(px, least); gl_PointSize = uHaze; k *= .9 * got * got / (uHaze * uHaze) * (1. - smoothstep(.35 * uHaze, .8 * uHaze, px)); vE = vec3(1.); }
  float deep = smoothstep(-.4, .5, log(uCore / max(aDrop.w, 1e-9))); // the drops are small where the gas is thick: deep in the star, where it is brighter
  vA = min(1., uGain * k); vC = hue * mix(vec3(1.), mix(vec3(.95, .42, .16), vec3(1.12, .98, .8), deep), warm) * min(pow(T / 5772., .6), 1.6) * .9; if (behind || aDrop.w <= 0. || aSeen <= 0. || vA < 2e-4) gl_Position = vec4(2., 2., 2., 1.); }`;
const GAS_F = `varying vec3 vC, vE; varying float vA; void main(){ float r = length(gl_PointCoord - .5) * 2., g = max(exp(-r * r * 3.) * smoothstep(1., .7, r), 1e-6); gl_FragColor = vec4(vC * vA * pow(vec3(g), vE), vA * g); }`;

const GLINT_V = `uniform float uSize; void main(){ gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); gl_PointSize = uSize; }`;
const GLINT_F = `uniform vec3 uCol; uniform float uSoft; void main(){ float r = length(gl_PointCoord - .5) * 2.; gl_FragColor = vec4(uCol * mix(exp(-r * r * 5.), .9 * pow(1. + r * r * 90., -1.15), uSoft) * smoothstep(1., .7, r), 1.); }`; // uSoft 1: the glare of a small, very bright thing, not a ball

class ShredRun implements ShowRun {
  readonly group = new THREE.Group(); seconds = 62; stages: ShowStage[] = []; bloom = 0.4;
  private readonly worker: Worker; private ticket = 0; private waiting: { go: () => void; no: (e: Error) => void } | null = null; private key = ''; private follow = true;
  private years: Float64Array = new Float64Array(2); private look: Float32Array = new Float32Array(3); private story!: Story; private edge = 0.02; private wide = 0.005; private n = 0;
  private busy = false; private told = -1; private shown = 0; private mid = [0, 0, 1, 0, 0, 0, 0, 0]; private readonly glint: THREE.Points<THREE.BufferGeometry, THREE.ShaderMaterial>; private aspect = 1.6; private warm: [number, number, number] = [1, 1, 1];
  private readonly gas: THREE.Points<THREE.BufferGeometry, THREE.ShaderMaterial>; private readonly hole: HoleView; private readonly still = new THREE.Group(); private readonly front = new THREE.Group(); private readonly heat: THREE.DataTexture;
  private readonly tag = new Tag('#dfe5f2', true); private readonly haze: THREE.Points<THREE.BufferGeometry, THREE.ShaderMaterial>; private readonly sun: StarView; private sunIs: StarState = { age: 4.6e9, phase: 'main', mass: 1, R: 1, L: 1, T: 5772, core: 0, wind: 1e-14 }; private long = 1; private core = 1; private got = false; private low = false;

  private readonly faint = { value: 1 }; private get disc(): THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial> { return this.hole.group.children[this.hole.group.children.length - 1] as THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>; }

  constructor(private readonly big: boolean) {
    const heat = new Float32Array(256 * 4); for (let i = 0; i < 256; i++) heat.set([...starColor(1500 * (200000 / 1500) ** (i / 255)), 1], 4 * i); this.heat = new THREE.DataTexture(heat, 256, 1, THREE.RGBAFormat, THREE.FloatType); this.heat.magFilter = this.heat.minFilter = THREE.NearestFilter; this.heat.needsUpdate = true;
    this.hole = new HoleView(big); this.still.add(this.hole.group); const disc = this.disc.material; disc.uniforms.uFaint = this.faint; disc.fragmentShader = `uniform float uFaint;\n${disc.fragmentShader.replace('c.rgb * uSmall * LIGHT', 'c.rgb * uSmall * LIGHT * uFaint')}`; // the disc of the flare is held in, or its rings burn out to plain white
    this.group.add(this.still); this.hole.group.traverse((o) => { o.renderOrder = 1; });
    this.sun = new StarView(big); this.still.add(this.sun.group); this.sun.group.traverse((o) => { o.renderOrder = o === this.sun.group ? 1 : 2; }); // after the hole and its bent sky, before the gas
    const gasLook = (): THREE.ShaderMaterial => new THREE.ShaderMaterial({ vertexShader: GAS_V, fragmentShader: GAS_F, transparent: true, depthTest: false, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor, uniforms: { uHeat: { value: this.heat }, uHole: { value: new THREE.Vector3() }, uK: { value: 1 }, uPixel: { value: 1 }, uShade: { value: 1 }, uGain: { value: 1 }, uLeast: { value: 1.6 }, uMost: { value: 64 }, uFat: { value: 2.6 }, uHaze: { value: 0 }, uCore: { value: 1 } } });
    this.gas = new THREE.Points(new THREE.BufferGeometry(), gasLook()); this.haze = new THREE.Points(this.gas.geometry, gasLook()); this.haze.frustumCulled = false; this.haze.visible = false; this.haze.rotation.x = -Math.PI / 2; this.haze.renderOrder = 3; this.front.add(this.haze);
    this.gas.frustumCulled = false; this.gas.rotation.x = -Math.PI / 2; this.gas.visible = false; this.gas.renderOrder = 3; this.front.renderOrder = 2; this.front.add(this.gas); this.group.add(this.front); // three.js draws whole groups by their order first
    this.glint = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(3), 3)), new THREE.ShaderMaterial({ vertexShader: GLINT_V, fragmentShader: GLINT_F, transparent: true, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uSize: { value: 9 }, uCol: { value: new THREE.Color() }, uSoft: { value: 0 } } })); this.glint.frustumCulled = false; this.glint.renderOrder = 4; this.front.add(this.glint, this.tag.sprite);
    this.worker = new Worker(new URL('./shred-worker.ts', import.meta.url), { type: 'module' });
    this.worker.onmessage = (e: MessageEvent<Answer>): void => {
      const a = e.data; if (a.id !== this.ticket) return;
      if (a.kind === 'broken') { console.error(a.why); const w = this.waiting; this.waiting = null; w?.no(new Error(a.why)); return; }
      if (a.kind === 'story') { this.story = a.story; this.stages = a.story.stages; this.look = a.look; this.told = -1; return; }
      if (a.kind === 'frame') { this.busy = false; this.told = this.shown = a.at; this.mid = a.mid; const g = this.gas.geometry; (g.attributes.aDrop as THREE.BufferAttribute).set(a.drops).needsUpdate = true; (g.attributes.aSeen as THREE.BufferAttribute).set(a.seen).needsUpdate = true; this.got = true; this.measure(a.drops); return; }
      this.years = a.years; this.look = a.look; this.edge = a.edge; this.wide = a.R * 0.00465047; this.mid = [a.look[0], a.look[1], a.look[2], a.look[0], a.look[1], a.look[0], a.look[1], this.wide]; this.shown = 0; this.long = 1; this.sunIs = { ...this.sunIs, R: a.R, T: a.T, L: a.R ** 2 * (a.T / 5772) ** 4 }; this.warm = starColor(a.T); this.story = a.story; this.stages = a.story.stages; this.busy = false; this.told = -1; this.got = false; this.gas.visible = this.haze.visible = false;
      if (a.n !== this.n) { this.n = a.n; const g = this.gas.geometry; g.dispose(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(3 * a.n), 3)); g.setAttribute('aDrop', new THREE.BufferAttribute(new Float32Array(4 * a.n), 4)); g.setAttribute('aSeen', new THREE.BufferAttribute(new Float32Array(a.n), 1)); }
      const w = this.waiting; this.waiting = null; w?.go();
    };
    this.worker.onerror = (e): void => { const w = this.waiting; this.waiting = null; w?.no(new Error(e.message || 'The worker could not start.')); };
  }
  /** From one frame of drops: how long the gas is beside how wide (1 for a round star). */
  private measure(d: Float32Array): void {
    const w: number[] = []; for (let i = 3; i < d.length; i += 40) if (d[i] > 0) w.push(d[i]); w.sort((a, b) => a - b); this.core = w[w.length >> 1] || 1; // the middle size of a drop
    let n = 0, mx = 0, my = 0; for (let i = 0; i < d.length; i += 20) if (d[i + 3] > 0) { n++; mx += d[i]; my += d[i + 1]; } if (n < 8) { this.long = 99; return; }
    mx /= n; my /= n; let xx = 0, xy = 0, yy = 0; for (let i = 0; i < d.length; i += 20) if (d[i + 3] > 0) { const x = d[i] - mx, y = d[i + 1] - my; xx += x * x; xy += x * y; yy += y * y; }
    const h = hypot(xx - yy, 2 * xy); this.long = Math.sqrt((xx + yy + h) / max(1e-30, xx + yy - h));
  }
  whole(): boolean { return this.story.outcome !== null; }
  set(p: Params): Promise<void> {
    this.sunIs = { ...this.sunIs, mass: Number(p.star) }; this.follow = p.view !== 'hole'; const L = limits(Number(p.hole), Number(p.star)), depth = depthOf(Number(p.hole), Number(p.star), Number(p.depth)); const setup: ShredSetup = { hole: Number(p.hole), star: Number(p.star), depth, gas: depth >= L.swallowed ? 900 : this.big ? 3000 : 2000, drops: this.big ? 18000 : 9000 };
    const key = JSON.stringify(setup); if (key === this.key) return Promise.resolve(); this.key = key; this.waiting?.go();
    this.worker.postMessage({ id: ++this.ticket, setup } satisfies Ask); return new Promise((go, no) => { this.waiting = { go, no }; });
  }

  private mix(a: ArrayLike<number>, at: number, wide = 1, k = 0): number { const x = clamp(at) * PARTS, i = min(PARTS - 1, floor(x)), s = x - i; return a[i * wide + k] * (1 - s) + a[(i + 1) * wide + k] * s; }
  update(at: number, _dt: number, f: Frame, v: ShowView): void {
    if (!this.busy && abs(at - this.told) > 1e-7 && !(this.shown < at && this.story.outcome === null && this.told === this.shown && this.told >= 0 && Math.random() < 0.7)) { this.busy = true; this.worker.postMessage({ id: this.ticket, want: at } satisfies Ask); }
    this.aspect = v.camera.aspect; this.low = f.height / f.dpr < 520; /* a phone on its side: the words take most of the picture */ const u = this.gas.material.uniforms, spot = new THREE.Vector3().copy(this.group.position); // the hole is the origin
    this.still.scale.setScalar(1 / v.k); this.still.position.copy(this.group.position).multiplyScalar(-1 / v.k);
    const feed = this.mix(this.story.feed, this.shown), far = spot.length() / v.k;
    this.hole.group.visible = true; this.hole.update({ rs: this.edge, feeding: max(feed ** 0.5, 0.2 * smooth(this.story.marks.back + 0.1, 0.96, this.shown)), seen: [], sky: v.sky, tilt: new THREE.Vector3(0, 1, 0) }, { pos: spot, k: v.k, dist: far }, f);
    const flaring = this.mix(this.story.log, this.shown); this.faint.value = 1 - 0.42 * flaring; if (this.disc.visible) this.disc.material.uniforms.uHot.value *= 1 + 1.2 * flaring; // the disc hotter the brighter the flare is, up to about 12,000 K: blue-white, the cool end of what is measured
    (u.uHole.value as THREE.Vector3).copy(spot).applyMatrix4(v.camera.matrixWorldInverse); u.uShade.value = 2.6 * this.edge * v.k; u.uK.value = v.k; u.uPixel.value = f.pixel; u.uLeast.value = 1.5 * f.dpr;
    // The star while it is round: the lab's own star. As the hole stretches it, the drops of gas take over.
    const round = 1 - smooth(1.1, 1.6, this.long), loose = smooth(1.03, 1.4, this.long), sunAt = spot.clone().add(new THREE.Vector3(this.mid[3], 0, -this.mid[4]).multiplyScalar(v.k));
    const s = this.story, px = (2 * this.wide * v.k) / f.pixel / max(1e-9, sunAt.length());
    this.sun.group.visible = round > 0.02 && px >= 3;
    if (this.sun.group.visible) { this.sun.update(this.sunIs, { pos: sunAt, k: v.k, dist: sunAt.length() / v.k }, f, { color: this.warm, spin: 0 }); ((this.sun.group.children[0] as THREE.Mesh).material as THREE.ShaderMaterial).uniforms.uI0.value *= round; }
    const late = smooth(s.marks.near + 0.02, s.marks.near + 0.2, this.shown); const home = smooth(s.marks.back - 0.03, s.marks.back + 0.09, this.shown) || 0, fresh = 1 - smooth(s.marks.near + 0.1, s.marks.near + 0.24, this.shown); // home, 1: the camera is close to the hole. fresh: one sees the drops of the torn star from close by, so they are drawn wider and thinner
    u.uCore.value = this.core; u.uGain.value = (this.big ? 1 : 1.3) * (0.16 + 0.12 * late - 0.2 * home) * (1 - 0.25 * fresh) * loose; u.uFat.value = 2.7 + 0.9 * fresh + 0.1 * late + 1.4 * home; u.uMost.value = (64 + 64 * home) * (this.big ? 1 : 0.75); this.bloom = 0.3 + 0.15 * late - 0.25 * home;
    this.gas.visible = this.haze.visible = this.got && loose > 0.01; const h = this.haze.material.uniforms; for (const key of ['uHole', 'uShade', 'uK', 'uPixel', 'uLeast', 'uGain', 'uFat', 'uCore']) h[key].value = u[key].value; h.uHaze.value = (this.big ? 12 : 9) * f.dpr;
    // Seen from so far away that the star is less than a dot: draw it as a point of light, for as long as there is a star.
    const whole = s.outcome === 'partly' || s.outcome === 'untouched' || this.shown < (s.outcome === 'swallowed' ? s.marks.near - 0.004 : s.marks.near + 0.05);
    this.glint.visible = whole && px < 7; this.glint.position.set(this.mid[3], 0, -this.mid[4]); this.glint.material.uniforms.uSize.value = 11 * f.dpr; this.glint.material.uniforms.uSoft.value = 0; (this.glint.material.uniforms.uCol.value as THREE.Color).setRGB(...this.warm).multiplyScalar(1.6 * smooth(7, 3, px));
    if (whole && px >= 7 && px < 40) { this.glint.visible = true; this.glint.material.uniforms.uSize.value = (90 + 3 * px) * f.dpr; this.glint.material.uniforms.uSoft.value = 1; (this.glint.material.uniforms.uCol.value as THREE.Color).setRGB(...this.warm).multiplyScalar(1.1 * round * smooth(7, 10, px) * smooth(40, 22, px)); } // a small sun dazzles
    // The hole while it is too small to be found: its name under it, unless the star is in the way or the edge of the picture would cut the name.
    const pix = f.pixel * f.dpr, wideOf = (R: number, d: number): number => R / max(1e-9, d) / pix, dark = wideOf(2.6 * this.edge, far), beside = spot.angleTo(sunAt) / pix - wideOf(this.wide, sunAt.length() / v.k), seen = spot.clone().applyQuaternion(v.camera.quaternion.clone().invert()), inside = seen.z < 0 ? (Math.tan((v.camera.fov * Math.PI) / 360) * v.camera.aspect - abs(seen.x / seen.z)) / pix : 0;
    this.tag.put('The black hole', new THREE.Vector3(0, -(dark + 3) * pix * far, 0).applyQuaternion(v.camera.quaternion), v.eye, pix, 0.85 * smooth(44, 30, dark) * smooth(40, 54, inside) * (whole ? smooth(10, 40, beside) : 1) * (1 - (smooth(s.marks.back - 0.02, s.marks.back + 0.01, this.shown) || 0)));
    // The light of the flare itself, from close to the hole: a glare while the gas there is too small to see. From close by the gas itself is the light.
    const flare = max(this.mix(s.log, this.shown), s.outcome === 'swallowed' ? 0 : 0.5 * smooth(s.marks.back, s.marks.back + 0.06, this.shown)), discPx = (26 * this.edge) / max(1e-9, far) / f.pixel / f.dpr, small = smooth(240, 40, discPx);
    if (!this.glint.visible && flare > 0.25 && small > 0.01) { this.glint.visible = true; this.glint.position.set(0, 0, 0); this.glint.material.uniforms.uSize.value = 420 * flare ** 1.4 * f.dpr; this.glint.material.uniforms.uSoft.value = 1; (this.glint.material.uniforms.uCol.value as THREE.Color).setRGB(0.5, 0.68, 1).multiplyScalar(2.2 * (flare - 0.2) * small); }
  }

  shape(at: number): { h: number; color: string } {
    const s = this.story, l = this.mix(s.log, at), near = exp(-(((at - s.marks.near) / 0.035) ** 2)); const h = max(0.07 + 0.2 * near, 0.95 * l), c = [255 - 95 * l, 214 - 8 * l, 160 + 95 * l]; return { h, color: `rgb(${c.map((x) => Math.round(x * (0.45 + 0.55 * max(near, l)))).join(' ')})` };
  }
  words(at: number): ReturnType<ShowRun['words']> {
    const s = this.story, x = this.shown > 0 || at > 0.02 ? min(at, max(this.shown, at - 0.012)) : at, t = this.mix(this.years, x), m = s.marks, sec = abs(t) * 31557600;
    const gone = s.outcome === 'swallowed', clock = sec < 40 ? (gone ? 'It goes in' : 'The closest point') : `${long(abs(t))} ${gone ? (t < 0 ? 'before it goes in' : 'after it went in') : `${t < 0 ? 'before' : 'after'} the closest point`}`; const left = Math.round(100 * s.left);
    let now: string;
    if (t < 0) now = x < m.tidal || Number.isNaN(m.tidal) ? 'The star falls towards the hole on a long, thin orbit.' : 'The hole pulls much harder on the near side than on the far side. The star is stretched one way and squeezed the other.';
    else if (s.outcome === 'swallowed') now = 'The star went straight in. From far away there is almost nothing to see.';
    else if (s.outcome === 'untouched') now = 'Shaken, but whole. The star swings round and flies on.';
    else if (Number.isNaN(m.back) || x < m.back) now = s.outcome === 'partly' ? `The outer layers are pulled off. ${left}% of the star holds together and goes on.` : 'What was a star is now a thin stream of gas. One half is caught, the other half leaves for good.';
    else if (x < m.peak + 0.12) now = `The caught gas falls back and crashes into itself close to the hole. It glows blue-white${s.galaxy ? ', about as bright as a whole galaxy' : ''}.`;
    else now = 'Less and less gas comes back. The flare fades over months and years.';
    const facts = s.facts[Math.round(clamp(x) * PARTS)]; return { clock, now, sure: 'predicted', basis: gone ? 'Worked out. Nobody has ever seen a star go in like this.' : 'Seen many times from far away, as a flare. The close view is worked out. Its glow and brightness are set for the eye.', facts: facts.slice(0, 11) };
  }
  events(at: number): { when: string; text: string }[] { return this.story.events.filter((e) => e.at <= at + 1e-6).slice(-5).map(({ when, text }) => ({ when, text })); }
  camera(at: number): ReturnType<ShowRun['camera']> {
    const x = this.shown > 0 ? this.shown : at, [, , , , , px, py, reach] = this.mid, n = this.story.marks.near, d = hypot(px, py), gone = this.story.outcome === 'swallowed'; void at;
    const pull = this.follow && !gone ? smooth(n + 0.03, n + 0.28, x) : 1; // beside the star until it is torn, then beside the stream
    const back = Number.isNaN(this.story.marks.back) ? 9 : this.story.marks.back, home = this.look[this.look.length - 1], narrow = clamp(this.aspect ** -0.7, 1, 1.75) * (this.low ? 1.4 : 1);
    // Close enough that the gas fills the picture; never farther than it takes to see the hole as well. Once gas is back: close to the hole, where it gathers.
    const all = 2.1 * max(min(1.0 * d, 1.2 * home), 14 * this.edge), gas = max(3.3 * reach, 6.5 * this.wide), tight = 62 * this.edge, home2 = smooth(back - 0.03, back + 0.09, x);
    const dist = narrow * (gone ? 23 * this.edge : exp(log(this.follow ? min(gas, all) : all) * (1 - home2) + log(tight) * home2));
    // Aim at the gas, a little towards the hole; once the gas is back, at the hole itself, a little towards the gas.
    const late = this.follow ? smooth(back - 0.12, back - 0.01, x) : 1, aim = gone ? 0 : (1 - late) * (d - min(0.6 * pull * d, 0.14 * dist)) + late * min(0.64 * d, ((0.36 - 0.32 * smooth(back - 0.03, back + 0.05, x)) * dist) / narrow), w = aim / max(d, 1e-9);
    // Stand outside the star's way and look past it at the hole; later beside the stream, so that it lies across the picture.
    const out = this.exit(), side = atan2(out[0], -out[1]) + 1.8, close = atan2(px, -py) + 0.2, turn = Math.atan2(Math.sin(side - close), Math.cos(side - close)), yaw = this.follow && !gone ? close + turn * smooth(0, 0.5, pull) : side;
    return { dist, min: min(2.2 * this.edge, 0.7 * dist), max: 4e4, target: [px * w, 0, -py * w], pitch: 0.1 + 0.5 * pull, yaw };
  }
  /** The way the gas leaves by. */
  private exit(): [number, number] { const x = this.story.marks.near + 0.11; return [this.mix(this.look, x, 3, 0), this.mix(this.look, x, 3, 1)]; }
  /** While the star is one, only the bent light of the stars behind the hole shows where it is: the eye is open for them until the gas itself is the light. */
  sky(at: number): number { const n = this.story.marks.near; return 0.75 + 0.95 * (1 - smooth(n + 0.1, n + 0.3, at)) + 1.1 * exp(-(((at - n) / 0.05) ** 2)); }
  dispose(): void { this.ticket++; this.waiting?.go(); this.waiting = null; this.worker.terminate(); this.hole.dispose(); this.sun.dispose(); this.haze.material.dispose(); this.glint.geometry.dispose(); this.glint.material.dispose(); this.gas.geometry.dispose(); this.gas.material.dispose(); this.heat.dispose(); this.tag.dispose(); this.group.removeFromParent(); }
}
const long = (years: number): string => { const s = years * 31557600, p = (x: number, w: string): string => { const r = x >= 10 ? Math.round(x) : Math.round(x * 10) / 10; return `${r} ${w}${r === 1 ? '' : 's'}`; }; return s < 90 ? p(s, 'second') : s < 5400 ? p(s / 60, 'minute') : s < 129600 ? p(s / 3600, 'hour') : s < 86400 * 120 ? p(s / 86400, 'day') : years < 2 ? p(years * 12, 'month') : p(years, 'year'); };

const real = presets.map((q) => ({ id: q.id, label: q.name, set: { hole: q.setup.hole, star: q.setup.star, depth: q.setup.depth } }));
export const shred: Show = {
  id: 'shred', title: 'A star torn apart', line: 'It comes too close to a black hole. Half of it escapes, half falls back and flares.',
  needs: [
    { id: 'hole', label: 'Black hole, Suns', kind: 'range', min: 1e4, max: 1e9, value: 1e6, unit: '', log: true }, { id: 'star', label: 'Star, Suns', kind: 'range', min: 0.1, max: 30, value: 1, unit: '', log: true },
    { id: 'depth', label: 'How deep it dives', kind: 'range', min: 0.4, max: 6, value: 2, unit: '', log: true }, { id: 'view', label: 'Look from', kind: 'choice', value: 'star', options: [{ value: 'star', label: 'Close to the star' }, { value: 'hole', label: 'Farther out' }] },
  ],
  presets: [{ id: 'sun', label: 'A star like ours', set: { hole: 1e6, star: 1, depth: 2 } }, { id: 'home', label: "Our galaxy's hole", set: { hole: 4.3e6, star: 1, depth: 1.8 } }, { id: 'graze', label: 'It survives', set: { hole: 1e6, star: 1, depth: 1.2 } }, { id: 'whole', label: 'Swallowed whole', set: { hole: 3e8, star: 1, depth: 1 } }, ...real],
  open: async (p, big) => { const r = new ShredRun(big); await r.set(p); return r; },
};
