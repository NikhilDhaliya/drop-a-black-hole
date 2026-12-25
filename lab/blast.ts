// What a star leaves when it dies, drawn the way the main page will draw it.
// Sliders, or window.lab.set({ mass: 15, since: 500, dist: 3 }) and window.lab.cost().
import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { BlastView } from '../src/scene/blast';
import { StarView, blackbody } from '../src/scene/star';
import { makeTrack } from '../src/physics/star';
import { SUN_R, kms, type Blast, type Frame, type StarTrack } from '../src/types';

const q = new URLSearchParams(location.search);
const state = {
  mass: 15, // birth mass, Suns: this decides how the star ends
  since: 500, // years since the end
  dist: 3, // camera to the centre, in radii of the blast (below 1 = inside it)
  lookX: 0, lookY: 0, // camera turned away, degrees
  turn: 0, tilt: 0, // walked round the blast and over it, degrees
  speed: 0, // km/s; 0 = what the star's own end gives
  how: 0, // 0 = what the star's own end gives, 1 planetary, 2 supernova, 3 failed
  star: 1, // 1 = also draw what is left in the middle
  run: 1, bloom: 1, blast: 1,
};
type State = typeof state;
for (const [k, v] of q) if (k in state) state[k as keyof State] = Number(v);
if (q.has('bare')) document.body.classList.add('bare');
const HOW: Blast['how'][] = ['quiet', 'planetary', 'supernova', 'failed'];
let track: StarTrack = makeTrack(state.mass);

const big = !(q.has('small') || innerWidth < 700);
const canvas = document.querySelector('canvas')!;
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false });
renderer.toneMapping = THREE.ACESFilmicToneMapping;
const camera = new THREE.PerspectiveCamera(42, 1, 0.004, 1e13), scene = new THREE.Scene();
const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: big ? 4 : 0 }));
const bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.42, 0.62, 1);
composer.addPass(new RenderPass(scene, camera)); composer.addPass(bloom); composer.addPass(new OutputPass());

// a plain field of far stars, to see what the gas hides and how bright it is next to them
{
  const n = 2600, p = new Float32Array(n * 3), c = new Float32Array(n * 3); let seed = 5;
  const r = (): number => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  for (let i = 0; i < n; i++) {
    const z = r() * 2 - 1, a = r() * 6.2832, s = Math.sqrt(1 - z * z); p.set([s * Math.cos(a) * 9e11, z * 9e11, s * Math.sin(a) * 9e11], i * 3);
    const k = Math.pow(r(), 5) * 2.2 + 0.06, col = blackbody(3000 + 9000 * r()); c.set([col[0] * k, col[1] * k, col[2] * k], i * 3);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('color', new THREE.BufferAttribute(c, 3));
  const pts = new THREE.Points(g, new THREE.PointsMaterial({ size: 1.6, sizeAttenuation: false, vertexColors: true })); pts.frustumCulled = false; scene.add(pts);
}
const left = new StarView(big), view = new BlastView(big); scene.add(left.group, view.group);
left.group.traverse((o) => { o.renderOrder = 10; }); view.group.traverse((o) => { o.renderOrder = 200; });
let dpr = 1;
const size = (): void => {
  dpr = Math.min(devicePixelRatio, big ? 1.5 : 1.75); renderer.setPixelRatio(dpr); renderer.setSize(innerWidth, innerHeight, false);
  composer.setPixelRatio(dpr); composer.setSize(innerWidth, innerHeight); bloom.setSize(innerWidth * dpr * 0.5, innerHeight * dpr * 0.5);
  camera.aspect = innerWidth / innerHeight; camera.fov = camera.aspect < 0.8 ? 58 : 42; camera.updateProjectionMatrix();
};
size(); addEventListener('resize', size);

const rad = Math.PI / 180, note = document.querySelector('p')!;
let time = Number(q.get('t') ?? 0), last = performance.now(), flash = 0, now: Blast = { how: 'quiet', since: 0, speed: 0, ejected: 0, from: 1 };
const words = (y: number): string => y < 1 / 8766 ? `${(y * 525960).toPrecision(3)} minutes` : y < 1 / 365.25 ? `${(y * 8766).toPrecision(3)} hours` : y < 1 ? `${(y * 365.25).toPrecision(3)} days` : `${Number(y.toPrecision(3))} years`;
function step(dt: number): void {
  time += dt;
  const d = track.death;
  now = { how: state.how ? HOW[state.how] : d.how, since: state.since, speed: state.speed || d.speed || (state.how === 1 ? 20 : state.how === 2 ? 5000 : 0), ejected: d.ejected, from: d.before.R * SUN_R };
  const R = now.from + (now.speed / kms(1)) * now.since; // AU
  camera.rotation.set((state.lookY - state.tilt) * rad, (state.turn - state.lookX) * rad, 0, 'YXZ'); camera.updateMatrixWorld();
  const f: Frame = { time, dt, dpr, height: innerHeight * dpr, pixel: (2 * Math.tan((camera.fov * rad) / 2)) / (innerHeight * dpr), big };
  // as on the main page: the camera stands one scene unit from the thing it looks at
  const dist = state.dist * R, k = 1 / dist, pos = new THREE.Vector3(-Math.sin(state.turn * rad) * Math.cos(state.tilt * rad), -Math.sin(state.tilt * rad), -Math.cos(state.turn * rad) * Math.cos(state.tilt * rad));
  view.group.visible = !!state.blast; view.group.rotation.y = 0; view.leaves = d.leaves;
  flash = view.update(now, { pos, k, dist }, f);
  const st = track.at(d.age + now.since);
  left.group.visible = !!state.star && now.since > 0.7;
  // the least size the main page keeps for a small body: a few pixels
  left.update(st, { pos, k: Math.max(k, (3 * f.pixel) / (Math.max(st.R, 1e-9) * SUN_R)), dist }, f, { color: blackbody(Math.max(500, st.T)), spin: time * 0.05 });
  bloom.enabled = !!state.bloom; bloom.strength = 0.42 + Math.min(1.2, flash * 0.5); renderer.toneMappingExposure = 1 + Math.min(1.5, flash * 0.6);
}
function frame(t: number): void {
  const dt = Math.min(0.1, (t - last) / 1000) * state.run; last = t; step(dt); composer.render(dt);
  const R = now.from + (now.speed / kms(1)) * now.since;
  note.textContent = `A star born with ${Number(state.mass.toPrecision(3))} Suns ends as: ${now.how}. ${words(now.since)} after, ${Math.round(now.speed)} km/s, ${now.ejected.toPrecision(3)} Suns thrown out, ${R < 2000 ? `${R.toPrecision(3)} AU` : `${(R / 63241).toPrecision(3)} light years`} across the radius, flash ${flash.toFixed(2)}`;
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// ---- controls
const form = document.querySelector('form')!;
const sliders: [keyof State, string, number, number, boolean?][] = [['mass', 'Birth mass (Suns)', 0.5, 60, true], ['since', 'Years since the end', 1e-6, 1e5, true], ['dist', 'Distance (blast radii)', 0.05, 200, true], ['lookX', 'Look sideways', -180, 180], ['how', 'End (0 = its own)', 0, 3]];
const refresh = (): void => { for (const [k, , , , log] of sliders) { const i = form.querySelector<HTMLInputElement>(`#${k}`)!; i.value = String(log ? Math.log(state[k]) : state[k]); i.nextElementSibling!.textContent = k === 'since' ? words(state.since) : Number(state[k].toPrecision(3)).toString(); } };
for (const [k, name, lo, hi, log] of sliders) {
  const l = document.createElement('label'), i = document.createElement('input'), o = document.createElement('span');
  l.textContent = name; l.htmlFor = i.id = k; i.type = 'range'; i.min = String(log ? Math.log(lo) : lo); i.max = String(log ? Math.log(hi) : hi); i.step = k === 'how' ? '1' : 'any';
  i.oninput = () => { state[k] = log ? Math.exp(Number(i.value)) : Number(i.value); if (k === 'mass') track = makeTrack(state.mass); refresh(); }; form.append(l, i, o);
}
refresh();

/** Graphics time of a whole frame in ms, with the blast and without it, taken in turns under steady load. */
const cost = async (n = 24): Promise<Record<string, number>> => {
  const gl = renderer.getContext() as WebGL2RenderingContext, px = new Uint8Array(4), t: number[][] = [[], []];
  const one = (on: boolean): number => { view.group.visible = on; const a = performance.now(); for (let i = 0; i < 6; i++) composer.render(0); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); return (performance.now() - a) / 6; };
  await new Promise(requestAnimationFrame); one(true); one(false); for (let i = 0; i < n; i++) { t[1].push(one(true)); t[0].push(one(false)); }
  const mid = (a: number[]): number => a.sort((p, q) => p - q)[a.length >> 1]; const w = mid(t[1]), o = mid(t[0]);
  view.group.visible = !!state.blast;
  return { with: +w.toFixed(2), without: +o.toFixed(2), blast: +(w - o).toFixed(2) };
};
const YEAR = { minute: 1 / 525960, hour: 1 / 8766, day: 1 / 365.25, year: 1 };
const lab = {
  state, view, cost, YEAR,
  set: (s: Partial<State>): void => { if (s.mass && s.mass !== state.mass) track = makeTrack(s.mass); Object.assign(state, s); refresh(); },
  now: (): Blast & { flash: number } => ({ ...now, flash }),
  death: (): unknown => track.death,
};
(window as unknown as { lab: typeof lab }).lab = lab;
