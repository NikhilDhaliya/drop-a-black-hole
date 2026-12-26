// How big things are: twenty real things side by side at one scale, and the eye backs away from the smallest to the largest.
// Everything is drawn in units of what is looked at now, so the visitor's own zoom stays when the scale goes on. All numbers: physics/sizes.ts.
// Made up: that they stand in a row, the light on the planets and Moon, and where each knot of the web stands.
import * as THREE from 'three';
import type { Params } from '../physics/experiments';
import { factsAt, groupPlaces, GROWN, lookAt, LY_KM, NEAREST, PATHS, PLACE, RULERS, SECONDS, SHELLS, spotIn, THINGS, drawn, when, wide } from '../physics/sizes';
import type { By, Thing } from '../physics/sizes';
import { starColor } from '../physics/star';
import { REAL_STARS } from '../physics/experiments';
import { GalaxyView } from '../scene/galaxy';
import { HoleView } from '../scene/hole';
import { PlanetView } from '../scene/planets';
import type { Weather } from '../scene/planets';
import { StarView } from '../scene/star';
import { Tag } from '../scene/tag';
import { fit, upright } from '../screen';
import { AU_KM, SUN_R } from '../types';
import type { Body, Frame, StarState } from '../types';
import type { Answer, Ask } from './cosmos-worker';
import type { Show, ShowRun, ShowStage, ShowView } from './show';

const { min, max, log, log10, PI, sqrt, sin, cos, hypot } = Math;
const clamp = (x: number, a = 0, b = 1): number => min(b, max(a, x));
const smooth = (a: number, b: number, x: number): number => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const rng = (seed: number) => (): number => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const RIM = 'The first light';
const MILKY = THINGS.findIndex((t) => t.id === 'milky');
const YAW = 3.72, PITCH = 0.16; // chosen so that the Milky Way is seen from above its disc, and its band stands behind the black holes

const ADD = { transparent: true, depthTest: false, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor } as const;
// Soft points: aSize = width in units of the thing, aLeast = never smaller than this many pixels. When it is smaller than a pixel it gets fainter instead.
const DOT_V = `attribute vec3 aCol; attribute vec2 aSize; uniform float uPx, uDpr, uK, uShow; varying vec3 vC;
void main(){ vec4 m = modelViewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * m; float px = aSize.x * uK / max(-m.z, 1e-6) / uPx, s = max(px, aSize.y * uDpr); gl_PointSize = clamp(s, 1., 256.); vC = aCol * uShow * min(1., s * s); if (-m.z < 1e-4) gl_Position = vec4(2., 2., 2., 1.); }`;
const DOT_F = `varying vec3 vC; void main(){ float r = length(gl_PointCoord - .5) * 2.; gl_FragColor = vec4(vC * exp(-r * r * 4.) * smoothstep(1., .7, r), 1.); }`;
// The wall of first light around all that can be seen: a thin shell, brightest at its rim, with the spots of the first light on it.
const WALL_V = `varying vec3 vN, vP, vL; void main(){ vL = position; vN = normalize(mat3(modelMatrix) * position); vec4 w = modelMatrix * vec4(position, 1.); vP = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`;
const WALL_F = `uniform float uShow; varying vec3 vN, vP, vL;
float h(vec3 p){ p = fract(p * .3183099 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float n(vec3 x){ vec3 i = floor(x), f = fract(x); f = f * f * (3. - 2. * f); return mix(mix(mix(h(i), h(i + vec3(1,0,0)), f.x), mix(h(i + vec3(0,1,0)), h(i + vec3(1,1,0)), f.x), f.y), mix(mix(h(i + vec3(0,0,1)), h(i + vec3(1,0,1)), f.x), mix(h(i + vec3(0,1,1)), h(i + vec3(1,1,1)), f.x), f.y), f.z); }
void main(){ float mu = abs(dot(normalize(vN), normalize(vP))), s = n(vL * 16.) * .45 + n(vL * 37.) * .33 + n(vL * 83.) * .22; float rim = pow(1. - mu, 4.6);
  gl_FragColor = vec4(mix(vec3(.80, .26, .08), vec3(1., .62, .26), smoothstep(.32, .68, s)) * (gl_FrontFacing ? .7 * rim : .012 + .35 * rim) * (.55 + .9 * smoothstep(.3, .7, s)) * uShow, 1.); }`;

type Dots = THREE.Points<THREE.BufferGeometry, THREE.ShaderMaterial>;
const dots = (at: ArrayLike<number>, col: ArrayLike<number>, size: ArrayLike<number>): Dots => {
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(Float32Array.from(at), 3)); g.setAttribute('aCol', new THREE.BufferAttribute(Float32Array.from(col), 3)); g.setAttribute('aSize', new THREE.BufferAttribute(Float32Array.from(size), 2));
  const p = new THREE.Points(g, new THREE.ShaderMaterial({ vertexShader: DOT_V, fragmentShader: DOT_F, uniforms: { uPx: { value: 1 }, uDpr: { value: 1 }, uK: { value: 1 }, uShow: { value: 1 } }, ...ADD })); p.frustumCulled = false; return p; };
const ring = (at: (a: number) => THREE.Vector3, color: string, light: number, n = 256): THREE.Line<THREE.BufferGeometry, THREE.LineBasicMaterial> => {
  const l = new THREE.Line(new THREE.BufferGeometry().setFromPoints(Array.from({ length: n + 1 }, (_, i) => at((i / n) * 2 * PI))), new THREE.LineBasicMaterial({ color, transparent: true, opacity: light, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending })); l.userData.light = light; l.frustumCulled = false; return l; };
const lin = (c: string): THREE.Color => new THREE.Color(c);

/** One thing in the picture. `at`: its middle, scene units, the eye at 0. `r`: half its drawn width, scene units. */
interface Actor { put(at: THREE.Vector3, r: number, show: number, f: Frame, v: ShowView): void; hide(): void; dispose(): void }

const bare = (id: string): Body => ({ id, name: id, kind: 'planet', m: 0, r: 1, pos: [0, 0, 0], vel: [0, 0, 0], look: id, color: THINGS.find((t) => t.id === id)?.color ?? '#ffffff' });
class SizesRun implements ShowRun {
  readonly group = new THREE.Group(); readonly seconds = SECONDS; stages: ShowStage[]; bloom = 0.3;
  private readonly still = new THREE.Group(); private readonly front = new THREE.Group(); private readonly actors: (Actor | null)[] = THINGS.map(() => null); private readonly tags = THINGS.map(() => new Tag('#dfe4ee', true)); private readonly mark = new Tag('#9fc4ff', true);
  private by: By = 'earth'; private worker: Worker | null = null; private web: { at: Float32Array; crowd: Float32Array } | null = null; private webDots: Dots | null = null; private stale = false;
  private readonly dir = new THREE.Vector3(); private readonly right = new THREE.Vector3(); private readonly up = new THREE.Vector3(); private readonly back = new THREE.Vector3(); private readonly sun = new THREE.Vector3(); private readonly lay = new THREE.Vector3();
  private readonly rulers: { earth: PlanetView; sun: StarView; path: THREE.Line<THREE.BufferGeometry, THREE.LineBasicMaterial> }; private readonly weather: Weather;

  constructor(p: Params, private readonly big: boolean) {
    this.group.add(this.still); this.front.renderOrder = 9; this.still.add(this.front); // three.js draws group by group: the words must be in the last one
    // The row runs along the screen as the camera first stands, so that turning the view turns round the row.
    const cp = cos(PITCH); this.back.set(sin(YAW) * cp, sin(PITCH), cos(YAW) * cp); this.right.crossVectors(new THREE.Vector3(0, 1, 0), this.back).normalize(); this.up.crossVectors(this.back, this.right).normalize();
    this.lay.copy(this.up).multiplyScalar(0.95).addScaledVector(this.back, 0.02).addScaledVector(this.right, 0.3).normalize(); this.sun.copy(this.right).multiplyScalar(-0.72).addScaledVector(this.up, 0.42).addScaledVector(this.back, 0.62).normalize(); this.weather = { sun: this.sun, light: [1.3, 1.27, 1.22], frost: 0, scorch: 0, heat: 0, dark: 0 };
    this.rulers = { earth: new PlanetView(bare('earth'), big), sun: new StarView(big), path: ring((a) => this.tilted(cos(a), sin(a), 0), '#6f9fd8', 0.9) };
    this.rulers.earth.order(4); this.rulers.sun.group.traverse((o) => { o.renderOrder = 4; }); this.rulers.path.renderOrder = 4; this.still.add(this.rulers.earth.group, this.rulers.sun.group, this.rulers.path);
    for (const t of this.tags) { this.front.add(t.sprite); t.sprite.center.set(0.5, 0.5); } this.front.add(this.mark.sprite);
    this.stages = THINGS.map((t, k) => ({ at: when(k), label: t.name, when: wide(t).replace(/^About /, '').replace(/ across$/, '').replace(/^A piece /, '') }));
    this.worker = new Worker(new URL('./cosmos-worker.ts', import.meta.url), { type: 'module' }); this.worker.onmessage = (e: MessageEvent<Answer>): void => this.grown(e.data); this.worker.postMessage({ id: 1, recipe: {}, n: 64, box: 5e8 } satisfies Ask);
    this.set(p);
  }
  set(p: Params): void { this.alone = p.by === 'none'; this.by = (['earth', 'sun', 'path'].includes(String(p.by)) ? String(p.by) : 'earth') as By; }
  private alone = false; // nothing is put next to it, as in the film; the numbers are still in Earths

  /** A place in a thing that has a flat side: x, y along it, z above it. Leans towards us, so that it is seen from above. */
  private tilted(x: number, y: number, z: number, lean = 0.42): THREE.Vector3 { const c = cos(lean), s = sin(lean); return new THREE.Vector3().addScaledVector(this.right, x).addScaledVector(this.up, y * s + z * c).addScaledVector(this.back, -y * c + z * s); }

  // ---- the web of galaxies: grown by gravity beside the page while the small things are shown
  private grown(m: Answer): void {
    const n = 64, N = n ** 3, at = new Float32Array(N * 3), frames = m.kind === 'start' ? [m.first, m.second] : m.frames; // growth today is 1 for the first picture; the last quarter of the frames holds it
    let weigh: [number, Float32Array][];
    if (m.kind === 'start') weigh = [[GROWN, frames[0]], [GROWN * GROWN, frames[1]]]; else { const x = clamp(GROWN / m.every, 0, frames.length - 1.0001), i = Math.floor(x); weigh = [[1 - (x - i), frames[i]], [x - i, frames[i + 1]]]; }
    const r = rng(7); let q = 0; for (let x = 0; x < n; x++) for (let y = 0; y < n; y++) for (let z = 0; z < n; z++) {
      const loose = 0.45 / (1 + 0.25 * max(m.crowd[q / 3] - 1, 0)), s = [x, y, z]; for (let c = 0; c < 3; c++) { const v = (s[c] + 0.5 + (r() - 0.5) * loose * 1.9) / n + weigh[0][0] * weigh[0][1][q + c] + weigh[1][0] * weigh[1][1][q + c] - m.home[c] + 0.5; at[q + c] = (v - Math.floor(v) - 0.5) * 2; } q += 3; }
    this.web = { at, crowd: m.crowd }; this.stale = true; if (m.kind === 'done') { this.worker?.terminate(); this.worker = null; }
  }
  private weave(): Dots {
    const w = this.web, at: number[] = [], col: number[] = [], size: number[] = [], dark = lin('#5a4fd8'), young = lin('#8f9cff'), gold = lin('#ffd9a0'), c = new THREE.Color();
    if (w) for (let i = 0; i < w.crowd.length; i++) { const x = w.at[3 * i], y = w.at[3 * i + 1], z = w.at[3 * i + 2], r = hypot(x, y, z); if (r > 1) continue;
      const knot = smooth(0.2, 2.6, log10(max(w.crowd[i], 0.05))), edge = 1 - smooth(0.86, 1, r); c.copy(dark).lerp(young, min(1, knot * 2)).multiplyScalar(0.16 + 0.22 * knot).lerp(gold, 0.5 * knot * knot).multiplyScalar((0.62 - 0.44 * knot * knot) * edge); at.push(x, y, z); col.push(c.r, c.g, c.b); size.push(0.008 + 0.009 * knot, 1.1 + 0.7 * knot); }
    return dots(at, col, size);
  }

  /** Makes the next things ready while nothing moves, one at a time, so that no picture is held up when they come in. The two slowest
   *  ones are made in the first moments, when the eye has nothing to compare with yet; the galaxy is drawn too faint to see until its map is there. */
  private ahead(i: number, still: boolean, f: Frame, v: ShowView): void {
    const n = this.frames++, make = (k: number): void => { if (this.actors[k]) return; const a = (this.actors[k] = this.make(THINGS[k])); a.hide(); void v.renderer.compileAsync(this.still, v.camera).catch(() => undefined); };
    if (n === 1) { make(MILKY); make(THINGS.findIndex((t) => t.sort === 'hole')); }
    if (n < 24) this.warm = true; else if (this.warm) { this.warm = false; this.actors[MILKY]?.hide(); }
    if (this.warm && n > 1) this.actors[MILKY]!.put(this.back.clone().multiplyScalar(-6), 1, 0.004, f, v);
    if (!still || n < 40 || n % 14) return; const next = this.actors.findIndex((a, k) => !a && k > i - 1); if (next >= 0) make(next);
  }
  private frames = 0; private warm = false;

  // ---- the actors, made when they are first needed
  private make(t: Thing): Actor {
    const add = (...o: THREE.Object3D[]): void => { this.still.add(...o); };
    if (t.sort === 'planet') {
      const v = new PlanetView(bare(t.id), this.big), b = bare(t.id); v.order(3); add(v.group);
      return { put: (at, r, show, f) => v.update(b, { pos: at, k: 1, dist: at.length() }, r, this.weather, show, f, t.id === 'earth' ? 1.2 : t.id === 'moon' ? 2.4 : 0), hide: () => { v.group.visible = false; }, dispose: () => { v.dispose(); v.group.removeFromParent(); } };
    }
    if (t.sort === 'star') {
      const v = new StarView(this.big), q = REAL_STARS[t.id === 'neutron' ? 'crab' : t.id], R = (t.r / AU_KM) / SUN_R, T = t.id === 'neutron' ? 1e6 : t.id === 'sun' ? 5772 : q.T;
      const s: StarState = { age: 0, phase: t.id === 'neutron' ? 'neutron' : t.id === 'siriusb' ? 'whitedwarf' : R > 300 ? 'agb' : 'main', mass: t.id === 'neutron' ? 2.08 : t.id === 'sun' ? 1 : q.m, R, L: t.id === 'neutron' ? R * R * (T / 5772) ** 4 : t.id === 'sun' ? 1 : q.L, T, core: 0, wind: 0 }, color = starColor(T); let spin = 0;
      v.group.traverse((o) => { o.renderOrder = 3; }); add(v.group);
      return { put: (at, r, _show, f) => { v.group.visible = true; spin += f.dt * 0.03; const k = r / (R * SUN_R); v.update(s, { pos: at, k, dist: at.length() / k }, f, { color, spin }); }, hide: () => { v.group.visible = false; }, dispose: () => { v.dispose(); v.group.removeFromParent(); } };
    }
    if (t.sort === 'hole') {
      const v = new HoleView(this.big), size = t.r / AU_KM; v.group.traverse((o) => { o.renderOrder = 1; }); add(v.group); // two holes must never stand in one picture: each draws the bent sky all around itself
      return { put: (at, r, show, f, w) => { v.group.visible = true; const k = (r / (drawn(t) / AU_KM)); v.update({ rs: size, feeding: (t.id === 'sgra' ? 0.25 : 0.4) * show, seen: [], sky: w.sky, tilt: this.lay }, { pos: at, k, dist: at.length() / k }, f); }, hide: () => { v.group.visible = false; }, dispose: () => { v.dispose(); v.group.removeFromParent(); } };
    }
    if (t.sort === 'galaxy') {
      const v = new GalaxyView(this.big); add(v.group);
      return { put: (at, r, show, f) => v.update(at, (r / t.r) * LY_KM, show, f), hide: () => { v.group.visible = false; }, dispose: () => { v.dispose(); v.group.removeFromParent(); } };
    }
    // Things made of points and lines, built at half width 1
    const g = new THREE.Group(), points: Dots[] = [], names: { text: string; main: boolean; tag: Tag; at: THREE.Vector3 }[] = []; let wall: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial> | null = null; add(g);
    const name = (text: string, at: THREE.Vector3, main = true): void => { const tag = new Tag('#c3cad8'); names.push({ text, main, tag, at }); this.front.add(tag.sprite); }, put = (d: Dots): void => { points.push(d); g.add(d); };
    if (t.id === 'system' || t.id === 'voyager') {
      const R = t.r / AU_KM, far = t.id === 'voyager';
      for (const [a, e, tip, node, near, color] of PATHS) { const i = (tip * PI) / 180, O = (node * PI) / 180, w = ((near - node) * PI) / 180; g.add(ring((E) => { const x = a * (cos(E) - e), y = a * sqrt(1 - e * e) * sin(E), u = x * cos(w) - y * sin(w), q = x * sin(w) + y * cos(w); return this.tilted((u * cos(O) - q * sin(O) * cos(i)) / R, (u * sin(O) + q * cos(O) * cos(i)) / R, (q * sin(i)) / R); }, color, far ? 0.6 : 0.85)); }
      if (far) {
        // Where it really is: 35 degrees above the plane of the planets
        const [x, y, z] = spotIn(255.9, 35.1, 1), v = this.tilted(x, y, z); put(dots([0, 0, 0, v.x, v.y, v.z, v.x, v.y, v.z], [1.6, 1.4, 1.1, 1.1, 1.3, 1.6, 0.16, 0.22, 0.32], [0, 4, 0, 5, 0, 22])); name('Voyager 1', v); name('Neptune’s path', this.tilted(0.13, 0.12, 0));
        const way = Array.from({ length: 260 }, (_, k) => (k + 1) / 261); put(dots(way.flatMap((k) => [v.x * k, v.y * k, v.z * k]), way.flatMap((k) => [0.3 + 0.5 * k, 0.4 + 0.6 * k, 0.5 + 0.8 * k]), way.flatMap(() => [0, 2.6]))); // brighter towards where it is now
        g.add(ring((a) => this.tilted(cos(a), sin(a), 0), '#7f93bd', 0.36)); const l = new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints([v, this.tilted(x, y, 0)]), new THREE.LineBasicMaterial({ color: '#a8c6e8', transparent: true, opacity: 0.3, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending })); l.userData.light = 0.3; l.frustumCulled = false; g.add(l);
      } else { put(dots([0, 0, 0, 0, 0, 0], [1.6, 1.4, 1.1, 0.35, 0.28, 0.16], [0, 7, 0.09, 26])); name('Neptune’s path', this.tilted(0.74, 0.67, 0)); name('Jupiter’s path', this.tilted(0.13, 0.115, 0)); }
    } else if (t.id === 'near') {
      const at: number[] = [0, 0, 0], col: number[] = [1.5, 1.3, 1], size: number[] = [0, 9], drop: THREE.Vector3[] = []; name('The Sun', new THREE.Vector3());
      for (const [ra, dec, ly, color, nm] of NEAREST) { const [x, y, z] = spotIn(ra, dec, ly).map((q) => q / 12), p = this.tilted(x, y, z), c = lin(color), s = ra === 217.43 ? 4.5 : nm ? 8 : 6; at.push(p.x, p.y, p.z); col.push(c.r * 1.25, c.g * 1.25, c.b * 1.25); size.push(0, s); if (ra !== 217.43) drop.push(p, this.tilted(x, y, 0)); if (nm) name(nm, p, nm === 'Alpha Centauri'); }
      put(dots(at, col, size)); for (const r of [1 / 3, 2 / 3, 1]) g.add(ring((a) => this.tilted(r * cos(a), r * sin(a), 0), '#7f93bd', r === 1 ? 0.5 : 0.26));
      const l = new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(drop), new THREE.LineBasicMaterial({ color: '#7f93bd', transparent: true, opacity: 0.34, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending })); l.userData.light = 0.34; l.frustumCulled = false; g.add(l);
    } else if (t.id === 'omega') {
      // Plummer's law with half of the light inside 24 light years, as measured; a little flat, because it turns.
      const r = rng(3), n = this.big ? 60000 : 26000, at: number[] = [], col: number[] = [], size: number[] = [], kinds: [string, number][] = [['#ffdcae', 0.9], ['#ffe9cf', 0.8], ['#fff3e2', 0.7], ['#ff9f5e', 2.2], ['#9fc0ff', 1.7]].map(([c, l]) => [c as string, l as number]), c = new THREE.Color();
      while (at.length < n * 3) { const q = 18.6 / sqrt(max(1e-9, r() ** (-2 / 3) - 1)) / 75; if (q > 3) continue; const z = 2 * r() - 1, a = r() * 2 * PI, s = sqrt(1 - z * z), p = this.tilted(q * s * cos(a), q * s * sin(a), q * z * 0.85, 0.2), u = r(), [k, l] = kinds[u < 0.4 ? 0 : u < 0.72 ? 1 : u < 0.93 ? 2 : u < 0.98 ? 3 : 4], bright = l * (0.25 + 0.75 * r() ** 3); c.set(k).multiplyScalar(0.95 * bright); at.push(p.x, p.y, p.z); col.push(c.r, c.g, c.b); size.push(0.004, u > 0.93 ? 2.1 : 1.25); }
      put(dots(at, col, size));
    } else if (t.id === 'group') {
      const at: number[] = [], col: number[] = [], size: number[] = [], drop: THREE.Vector3[] = [], R = 4.7e6;
      for (const o of groupPlaces()) { const [x, y, z] = o.at.map((q) => q / R), p = this.tilted(x, y, z, 0.3), h = clamp((log10(o.light) - 5.5) / 5), c = lin(o.light > 1e9 ? '#ffe6c4' : '#c5d2ff'), m = 0.5 + 1.1 * h; at.push(p.x, p.y, p.z, p.x, p.y, p.z); col.push(c.r * m, c.g * m, c.b * m, c.r * 0.25 * h * h, c.g * 0.25 * h * h, c.b * 0.25 * h * h); size.push((o.wide / R) * 1.2, 2.6 + 2.5 * h, (o.wide / R) * 4, 5 + 16 * h * h); if (o.light > 5e7) drop.push(p, this.tilted(x, y, 0, 0.3)); if (o.name) name(o.name, p, o.light > 1e10); }
      put(dots(at, col, size)); g.add(ring((a) => this.tilted(cos(a), sin(a), 0, 0.3), '#7f93bd', 0.42)); const l = new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(drop), new THREE.LineBasicMaterial({ color: '#7f93bd', transparent: true, opacity: 0.22, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending })); l.userData.light = 0.22; l.frustumCulled = false; g.add(l);
    } else if (t.id === 'web') { this.webDots = this.weave(); this.stale = false; put(this.webDots); } else {
      // Seen from here outwards is seen back in time: old gold galaxies near us, young blue ones far out, then the dark time, then the wall of first light.
      const r = rng(11), n = this.big ? 70000 : 30000, at: number[] = [], col: number[] = [], size: number[] = [], c = new THREE.Color(), old = lin('#ffd3a0'), young = lin('#8fb0ff'), first = lin('#7a5cff'), R = 46.2, end = SHELLS[4].gly + 4;
      while (at.length < n * 3) { const x = 2 * r() - 1, y = 2 * r() - 1, z = 2 * r() - 1, q = hypot(x, y, z); if (q > end / R) continue; const G = q * R; c.copy(old).lerp(young, smooth(6, 22, G)).lerp(first, smooth(25, end, G)); const l = (0.5 + 0.9 * r() ** 4) * (1 - 0.86 * smooth(26, end, G)); at.push(x, y, z); col.push(c.r * l, c.g * l, c.b * l); size.push(0.003, 1.15); }
      put(dots(at, col, size)); wall = new THREE.Mesh(new THREE.SphereGeometry(SHELLS[5].gly / R, 96, 64), new THREE.ShaderMaterial({ vertexShader: WALL_V, fragmentShader: WALL_F, uniforms: { uShow: { value: 1 } }, side: THREE.DoubleSide, ...ADD })); wall.frustumCulled = false; g.add(wall);
      name('We are here', new THREE.Vector3()); name(RIM, new THREE.Vector3());
      put(dots([0, 0, 0], [1.3, 1.3, 1.4], [0, 6]));
    }
    g.traverse((o) => { o.renderOrder = 3; });
    return {
      put: (at, r, show, f, v) => {
        if (t.id === 'web' && this.stale) { const old = points.pop(); if (old) { old.removeFromParent(); old.geometry.dispose(); old.material.dispose(); } this.webDots = this.weave(); this.webDots.renderOrder = 3; put(this.webDots); this.stale = false; }
        g.visible = true; g.position.copy(at); g.scale.setScalar(r);
        const near = t.id === 'all' ? clamp((r / at.length() / 0.2) ** 1.5, 1, 3) : 1; /* its points get no larger when one comes nearer, so they get brighter */ for (const d of points) { const u = d.material.uniforms; u.uPx.value = f.pixel; u.uDpr.value = f.dpr; u.uK.value = r; u.uShow.value = show * near; } if (wall) wall.material.uniforms.uShow.value = show;
        g.children.forEach((o) => { if (o.userData.light) ((o as THREE.Line).material as THREE.LineBasicMaterial).opacity = o.userData.light * show; });
        const px = r / at.length() / f.pixel / f.dpr, here = smooth(60, 85, px) * show, all = smooth(130, 190, px) * show, eye = new THREE.Vector3(); const placed: THREE.Vector2[] = [], high = f.height / f.dpr; for (const q of [...names].sort((a, b) => Number(b.main) - Number(a.main))) { // two names never lie on each other: the greater one stays
          if (q.text === RIM) q.at.set(0.72, 0.72, 0).transformDirection(v.camera.matrixWorld); // on the edge, from wherever one looks
          const p = q.at.clone().multiplyScalar(r).add(at), n = p.clone().applyMatrix4(v.camera.matrixWorldInverse).applyMatrix4(v.camera.projectionMatrix), s = new THREE.Vector2((n.x * high * v.camera.aspect) / 2, (n.y * high) / 2), on = (q.main ? here : all) * (n.z < 1 ? this.clear(n.y) : 0), free = !placed.some((o) => Math.abs(o.y - s.y) < 17 && Math.abs(o.x - s.x) < 112); if (free && on > 0.02) placed.push(s); q.tag.put(q.text, p, eye, f.pixel * f.dpr, free ? on * 0.9 : 0); }
      },
      hide: () => { g.visible = false; for (const q of names) q.tag.sprite.visible = false; },
      dispose: () => { for (const q of names) q.tag.dispose(); g.traverse((o) => { const m = o as THREE.Mesh; m.geometry?.dispose(); (m.material as THREE.Material | undefined)?.dispose(); }); g.removeFromParent(); },
    };
  }

  shape(at: number): { h: number; color: string } { const l = lookAt(at), c = lin(THINGS[l.i].color), h = 0.06 + (0.9 * log10(l.scale / 12)) / log10(THINGS[THINGS.length - 1].r / 12); if (l.go > 0) c.lerp(lin(THINGS[l.i + 1].color), l.go); return { h, color: `#${c.getHexString()}` }; }

  update(at: number, _dt: number, f: Frame, v: ShowView): void {
    const l = lookAt(at); const unit = v.k / l.scale, tall = upright(), low = innerHeight < 500, off = new THREE.Vector3().copy(this.group.position); // the eye is at 0; `off` is where the middle of the picture stands
    this.still.scale.setScalar(1 / v.k); this.still.position.copy(this.group.position).multiplyScalar(-1 / v.k); // drawn in scene units: no number gets too large for the graphics card
    this.dir.copy(tall ? this.up : this.right); if (tall) this.dir.negate();
    const ahead = v.camera.getWorldDirection(new THREE.Vector3()), up = new THREE.Vector3(0, 1, 0).applyQuaternion(v.camera.quaternion), px = f.pixel * f.dpr, corner = Math.atan(Math.tan((v.camera.fov * PI) / 360) * hypot(1, v.camera.aspect)), eye = new THREE.Vector3(), pos = new THREE.Vector3();
    THINGS.forEach((t, i) => {
      const r = drawn(t) * unit; pos.copy(off).addScaledVector(this.dir, (PLACE[i] - l.x) * unit); const d = pos.length(), wideOf = r / d, half = wideOf / px;
      // Out of the picture, or too small to see: not drawn at all.
      const seen = d > r * 1.02 && half > 0.4 && pos.angleTo(ahead) - Math.asin(min(1, wideOf * (t.sort === 'star' ? 1.6 : 1.05))) < corner, tag = this.tags[i];
      // It fades in from a point: a thing with fine lines in it would otherwise be a bright speck
      if (!seen) { this.actors[i]?.hide(); tag.sprite.visible = false; return; } this.actors[i] ??= this.make(t); this.actors[i]!.put(pos.clone(), r, t.sort !== 'hole' ? smooth(1, 6, half) : l.i >= i ? smooth(1, 6, half) : l.i + 1 === i ? smooth(0.5, 0.98, l.go) : 0, f, v);
      const label = (low && i !== (l.go > 0.5 ? l.i + 1 : l.i) ? 0 : 1) * smooth(9, 20, half) * (1 - smooth(0.35, 0.6, wideOf)); const under = pos.clone().addScaledVector(up, -(r * (t.sort === 'cluster' ? 1.02 : 1.05) + 17 * px * d)); tag.put(t.name, under, eye, px, label * this.clear(under.clone().applyMatrix4(v.camera.matrixWorldInverse).applyMatrix4(v.camera.projectionMatrix).y)); });
    this.rule(l.i, l.go, unit, off, up, f, px, tall); this.ahead(l.i, l.go <= 0, f, v);
  }

  /** On a phone held upright the words stand in the lower part of the picture: no names there. `y`: height in the picture, -1 to 1. */
  private clear(y: number): number { return upright() ? smooth(-0.62, -0.5, y) * (1 - smooth(0.84, 0.9, y)) : 1; }

  /** The ruler: Earth, the Sun or Earth's path, at the same scale, on the free side of what is looked at. */
  private rule(i: number, go: number, unit: number, off: THREE.Vector3, up: THREE.Vector3, f: Frame, px: number, tall: boolean): void {
    const q = RULERS[this.by], t = THINGS[i], R = this.rulers, show = go > 0 ? 1 - smooth(0, 0.15, go) : 1, r = q.r * unit, big = drawn(t) * unit; R.earth.group.visible = R.sun.group.visible = R.path.visible = false; this.mark.sprite.visible = false;
    if (this.alone || t.id === this.by || q.r > t.r * 0.8 || show < 0.02 || (this.by === 'path' && (t.sort === 'system' || t.sort === 'reach')) || t.r > 1e13) return; // among the stars nobody expects to see it: the panel has the number
    const pos = off.clone().addScaledVector(tall ? this.right : this.dir, tall ? big * 0.62 : big + max(r * 1.25, big * 0.14)); if (tall) pos.addScaledVector(this.up, -(big + max(r * 1.3, big * 0.16))); const d = pos.length(), half = r / d / px, body = show * smooth(0.6, 1.6, half);
    if (body > 0.01) { if (this.by === 'earth') R.earth.update(bare('earth'), { pos, k: 1, dist: d }, r, this.weather, body, f, 1.2); else if (this.by === 'sun') { R.sun.group.visible = true; const k = r / SUN_R; R.sun.update({ age: 4.6e9, phase: 'main', mass: 1, R: 1, L: 1, T: 5772, core: 0, wind: 0 }, { pos, k, dist: d / k }, f, { color: starColor(5772), spin: 0.3 }); } else { R.path.visible = true; R.path.position.copy(pos); R.path.scale.setScalar(r); R.path.material.opacity = 0.9 * body; } }
    const small = half < 1.6, words = this.mark.sprite; words.center.set(small && !tall ? 0 : 0.5, 0.5);
    if (small && tall) pos.copy(off).addScaledVector(up, -(big + 62 * px * d)); // on a narrow screen under the name
    this.mark.put(small ? `${q.name}: too small to see` : q.name, small ? pos : pos.clone().addScaledVector(up, r + 15 * px * d), new THREE.Vector3(), px, show * 0.95);
  }

  words(at: number): ReturnType<ShowRun['words']> { const l = lookAt(at), i = l.go > 0.5 ? l.i + 1 : l.i, t = THINGS[i]; return { clock: wide(t), now: `${t.name}. ${t.say}`, sure: t.sure ?? 'measured', ...(t.basis ? { basis: t.basis } : {}), facts: factsAt(i, this.by) }; }
  events(at: number): { when: string; text: string }[] { const l = lookAt(at), i = l.go > 0.5 ? l.i + 1 : l.i; return THINGS.slice(max(0, i - (upright() ? 0 : 4)), i + 1).map((t) => ({ when: wide(t).replace(/^About /, '').replace(/ across$/, '').replace(/^A piece /, ''), text: t.name })); }
  camera(): ReturnType<ShowRun['camera']> { return { dist: fit(5, 1.5), min: 1.35, max: 90, pitch: PITCH, yaw: YAW }; }
  /** Beyond the solar system the stars of the sky would be things in the row themselves. */
  sky(at: number): number { const l = lookAt(at), dark = (i: number): number => (THINGS[i]?.sort === 'hole' ? 1 : 0), e = smooth(0, 1, l.go), hole = dark(l.i) * (1 - e) + dark(l.i + 1) * e; return (0.55 + 0.45 * hole) * (1 - smooth(log(8e11), log(6e13), log(l.scale))); }
  dispose(): void { this.worker?.terminate(); this.worker = null; for (const a of this.actors) a?.dispose(); for (const t of [...this.tags, this.mark]) t.dispose(); this.rulers.earth.dispose(); this.rulers.sun.dispose(); this.rulers.path.geometry.dispose(); this.rulers.path.material.dispose(); this.group.removeFromParent(); }
}

export const sizes: Show = {
  id: 'sizes', title: 'How big things are', line: 'From a dead star no wider than a city to everything that can be seen, side by side.',
  needs: [{ id: 'by', label: 'Put next to it', kind: 'choice', value: 'earth', options: [{ value: 'earth', label: 'Earth' }, { value: 'sun', label: 'The Sun' }, { value: 'path', label: 'Earth’s path' }, { value: 'none', label: 'Nothing' }] }],
  open: async (p, big) => new SizesRun(p, big),
};
