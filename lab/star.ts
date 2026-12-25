// One star, drawn the way the main page will draw it. Sliders, or window.lab.set({...}) and window.lab.show('betelgeuse').
import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { StarView, blackbody } from '../src/scene/star';
import { makeTrack } from '../src/physics/star';
import { SUN_R, type Frame, type StarState, type StarTrack } from '../src/types';

const q = new URLSearchParams(location.search);
const state = {
  mass: 1, // birth mass, Suns
  life: 0.3, // 0 = birth, 1 = far into the life of what is left
  dist: 6.5, // camera to the centre, star radii
  lookX: 0, lookY: 0, // camera turned away from the star, degrees
  spin: 0.05, // turns in radians per second
  turn: 0, // turned by hand, radians
  min: 0, // 1 = keep the least size on the screen that the main page keeps
  run: 1, bloom: 1, star: 1, exposure: 1,
};
type State = typeof state;
for (const [k, v] of q) if (k in state) state[k as keyof State] = Number(v);
if (q.has('bare')) document.body.classList.add('bare');

/** States that do not come from a track: real stars, and remnants at a chosen temperature. */
const fixed: Record<string, StarState> = {
  sun: { age: 4.57e9, phase: 'main', mass: 1, R: 1, L: 1, T: 5772, core: 0, wind: 2e-14 },
  redgiant: { age: 1.2e10, phase: 'redgiant', mass: 0.95, R: 60, L: 850, T: 4100, core: 0.4, wind: 2e-8 },
  agb: { age: 1.23e10, phase: 'agb', mass: 0.7, R: 260, L: 5200, T: 3000, core: 0.55, wind: 4e-6 },
  betelgeuse: { age: 9e6, phase: 'heliumcore', mass: 17, R: 800, L: 1e5, T: 3600, core: 6, wind: 2e-6 },
  reddwarf: { age: 5e9, phase: 'main', mass: 0.15, R: 0.18, L: 0.003, T: 3100, core: 0, wind: 1e-14 },
  blue: { age: 2e6, phase: 'main', mass: 40, R: 10, L: 2.6e5, T: 42000, core: 0, wind: 2e-6 },
  wolfrayet: { age: 5e6, phase: 'naked', mass: 14, R: 1.6, L: 3e5, T: 90000, core: 14, wind: 2e-5 },
  wdyoung: { age: 1.24e10, phase: 'whitedwarf', mass: 0.55, R: 0.014, L: 30, T: 100000, core: 0.55, wind: 0 },
  wdyellow: { age: 1.6e10, phase: 'whitedwarf', mass: 0.55, R: 0.0125, L: 1e-4, T: 5500, core: 0.55, wind: 0 },
  wdred: { age: 3e10, phase: 'whitedwarf', mass: 0.55, R: 0.0125, L: 1e-5, T: 3000, core: 0.55, wind: 0 },
  wddark: { age: 1e13, phase: 'whitedwarf', mass: 0.55, R: 0.0125, L: 1e-9, T: 600, core: 0.55, wind: 0 },
  neutron: { age: 1e7, phase: 'neutron', mass: 1.4, R: 1.7e-5, L: 0.2, T: 1e6, core: 1.4, wind: 0 },
};
let pinned: StarState | null = q.get('show') ? fixed[q.get('show')!] ?? null : null;
let track: StarTrack = makeTrack(state.mass);

/** The slider gives every stage of the life the same room, so that the short ones can be reached. */
function ageOf(t: StarTrack, life: number): number {
  const n = t.stages.length, x = Math.min(0.999999, Math.max(0, life)) * n, i = Math.floor(x), f = x - i, s = t.stages[i];
  return Number.isFinite(s.to) ? s.from + (s.to - s.from) * f : s.from + (Math.pow(10, f * 13) - 1);
}

const big = !(q.has('small') || innerWidth < 700);
const canvas = document.querySelector('canvas')!;
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false });
renderer.toneMapping = THREE.ACESFilmicToneMapping;
const camera = new THREE.PerspectiveCamera(42, 1, 0.004, 1e13), scene = new THREE.Scene();
const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: big ? 4 : 0 }));
const bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.42, 0.62, 1);
composer.addPass(new RenderPass(scene, camera)); composer.addPass(bloom); composer.addPass(new OutputPass());

// a plain field of far stars, to see what the star hides and how bright it is next to them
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
const view = new StarView(big); scene.add(view.group);
let dpr = 1;
const size = (): void => {
  dpr = Math.min(devicePixelRatio, big ? 1.5 : 1.75); renderer.setPixelRatio(dpr); renderer.setSize(innerWidth, innerHeight, false);
  composer.setPixelRatio(dpr); composer.setSize(innerWidth, innerHeight); bloom.setSize(innerWidth * dpr * 0.5, innerHeight * dpr * 0.5);
  camera.aspect = innerWidth / innerHeight; camera.fov = camera.aspect < 0.8 ? 58 : 42; camera.updateProjectionMatrix();
};
size(); addEventListener('resize', size);

const rad = Math.PI / 180, MOON_R = 1737.4 / 149_597_870.7, note = document.querySelector('p')!;
let time = Number(q.get('t') ?? 0), last = performance.now(), turn = 0, now: StarState = fixed.sun;
function step(dt: number): void {
  time += dt; turn += dt * state.spin;
  now = pinned ?? track.at(ageOf(track, state.life));
  camera.rotation.set(state.lookY * rad, -state.lookX * rad, 0, 'YXZ'); camera.updateMatrixWorld();
  const f: Frame = { time, dt, dpr, height: innerHeight * dpr, pixel: (2 * Math.tan((camera.fov * rad) / 2)) / (innerHeight * dpr), big };
  // as on the main page: the camera stands one scene unit from the thing it looks at
  const r = now.R * SUN_R, dist = state.dist * r, k = 1 / dist;
  const least = (2.5 + 2.6 * Math.max(0, Math.log10(r / MOON_R))) * f.pixel * dpr * dist;
  const drawn = state.min ? Math.pow(Math.pow(r, 4) + Math.pow(least, 4), 0.25) : r;
  view.group.visible = !!state.star;
  view.update(now, { pos: new THREE.Vector3(0, 0, -1), k: (drawn / r) * k, dist }, f, { color: blackbody(Math.max(500, now.T)), spin: turn + state.turn });
  bloom.enabled = !!state.bloom; renderer.toneMappingExposure = state.exposure;
}
function frame(t: number): void {
  const dt = Math.min(0.1, (t - last) / 1000) * state.run; last = t; step(dt); composer.render(dt);
  note.textContent = `${now.phase}, ${now.mass.toPrecision(3)} Suns, ${now.R.toPrecision(3)} Sun radii, ${Math.round(now.T)} K, ${now.L.toPrecision(3)} Sun lights, wind ${now.wind.toExponential(1)} Suns a year, ${now.age.toExponential(3)} years old`;
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// ---- controls
const form = document.querySelector('form')!;
const sliders: [keyof State, string, number, number, boolean?][] = [['mass', 'Birth mass (Suns)', 0.1, 60, true], ['life', 'Through its life', 0, 1], ['dist', 'Distance (star radii)', 1.12, 3000, true], ['spin', 'Turning', 0, 0.6], ['lookX', 'Look sideways', -40, 40]];
const refresh = (): void => { for (const [k, , , , log] of sliders) { const i = form.querySelector<HTMLInputElement>(`#${k}`)!; i.value = String(log ? Math.log(state[k]) : state[k]); i.nextElementSibling!.textContent = Number(state[k].toPrecision(3)).toString(); } };
for (const [k, name, lo, hi, log] of sliders) {
  const l = document.createElement('label'), i = document.createElement('input'), o = document.createElement('span');
  l.textContent = name; l.htmlFor = i.id = k; i.type = 'range'; i.min = String(log ? Math.log(lo) : lo); i.max = String(log ? Math.log(hi) : hi); i.step = 'any';
  i.oninput = () => { state[k] = log ? Math.exp(Number(i.value)) : Number(i.value); if (k === 'mass') track = makeTrack(state.mass); if (k === 'mass' || k === 'life') pinned = null; refresh(); }; form.append(l, i, o);
}
refresh();

/** Graphics time of a whole frame in ms, with the star and without it, taken in turns under steady load. */
const cost = async (n = 24): Promise<Record<string, number>> => {
  const gl = renderer.getContext() as WebGL2RenderingContext, px = new Uint8Array(4), t: number[][] = [[], []];
  const one = (on: boolean): number => { view.group.visible = on; const a = performance.now(); for (let i = 0; i < 6; i++) composer.render(0); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); return (performance.now() - a) / 6; };
  await new Promise(requestAnimationFrame); one(true); one(false); for (let i = 0; i < n; i++) { t[1].push(one(true)); t[0].push(one(false)); }
  const mid = (a: number[]): number => a.sort((p, q) => p - q)[a.length >> 1]; const w = mid(t[1]), o = mid(t[0]);
  view.group.visible = !!state.star;
  return { with: +w.toFixed(2), without: +o.toFixed(2), star: +(w - o).toFixed(2) };
};
const lab = {
  state, fixed, view, cost,
  set: (s: Partial<State>): void => { if (s.mass && s.mass !== state.mass) track = makeTrack(s.mass); if (s.mass !== undefined || s.life !== undefined) pinned = null; Object.assign(state, s); refresh(); },
  /** A named star, or any state you pass. */
  show: (s: string | StarState, dist?: number): void => { pinned = typeof s === 'string' ? fixed[s] : s; if (dist) state.dist = dist; refresh(); },
  /** Jump the clock, to see another moment of the boiling. */
  skip: (seconds: number): void => { for (let i = 0; i < Math.ceil(seconds * 20); i++) step(0.05); },
  now: (): StarState => now,
  /** Put an active place where you want it: degrees north and east of the middle of the disc as seen with turn 0. */
  site: (i: number, lat: number, lon: number, size = 0.1, flare = 0): void => { const S = (view as unknown as { sites: { at: THREE.Vector3; size: number; born: number; life: number; flareAt: number; power: number; erupt: boolean; next: number }[] }).sites[i]; S.at.set(Math.cos(lat * rad) * Math.sin(lon * rad), Math.sin(lat * rad), Math.cos(lat * rad) * Math.cos(lon * rad)); S.size = size; S.born = time - 3e5; S.life = 1e6; S.next = flare ? time : 1e9; if (flare) { S.next = time + 0.01; } },
  gpu: (): string => { const gl = renderer.getContext(); const e = gl.getExtension('WEBGL_debug_renderer_info'); return e ? String(gl.getParameter(e.UNMASKED_RENDERER_WEBGL)) : 'unknown'; },
};
(window as unknown as { lab: typeof lab }).lab = lab;
