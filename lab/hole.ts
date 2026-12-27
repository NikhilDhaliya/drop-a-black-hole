// One black hole, the real sky, and one Sun-like body to move behind it. window.lab.set({...}) moves everything.
import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { HoleView, shadowAngle } from '../src/scene/hole';
import { heatScale } from '../src/physics/kerr';
import { SpinView } from '../src/scene/kerr';
import { GALACTIC_CENTRE, Sky } from '../src/scene/sky';
import type { Frame, Seen } from '../src/types';

const q = new URLSearchParams(location.search);
const state = {
  dist: 30, // camera to hole, horizon radii
  feeding: 0,
  tilt: 12, // height of the camera above the disc, degrees
  sun: 0, // 1 = there is a body
  sunX: 0, // how far beside the hole the body stands, in its own radii, seen from here without bending
  sunR: 6, // its radius, horizon radii
  sunFar: 200, // its distance behind the hole, horizon radii
  yaw: 0, pitch: 0, // where the hole stands on the sky, degrees from the middle of the Milky Way
  lookX: 0, lookY: 0, // camera turned away from the hole, degrees
  hole: 1, run: 1, bloom: 1,
  kerr: 1, // 0 = the old hole, which cannot spin
  spin: 0, wide: 0, suns: 0, food: 0.01, // wide: outer edge of the disc in GM/c^2; suns and food: the true heat of such a hole's gas; 0 = as in an experiment
};
type State = typeof state;
for (const [k, v] of q) if (k in state) state[k as keyof State] = Number(v);
if (q.has('bare')) document.body.classList.add('bare');

const big = !(q.has('small') || innerWidth < 700);
const canvas = document.querySelector('canvas')!;
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
renderer.toneMapping = THREE.ACESFilmicToneMapping;
const camera = new THREE.PerspectiveCamera(42, 1, 0.004, 1e13), scene = new THREE.Scene();
const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: big ? 4 : 0 }));
const bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.42, 0.62, 1);
composer.addPass(new RenderPass(scene, camera)); composer.addPass(bloom); composer.addPass(new OutputPass());
const sky = new Sky(big), old = new HoleView(big), spun = new SpinView(big);
const ball = new THREE.Mesh(new THREE.SphereGeometry(1, 64, 32), new THREE.MeshBasicMaterial({ color: new THREE.Color(6, 5.4, 4.6) }));
scene.add(sky.group, ball, old.group, spun.group); const hole = { get group(): THREE.Group { return state.kerr ? spun.group : old.group; }, get lens() { return old.lens; } };
let dpr = 1;
const size = (): void => {
  dpr = Math.min(devicePixelRatio, 1.75); renderer.setPixelRatio(dpr); renderer.setSize(innerWidth, innerHeight, false);
  composer.setPixelRatio(dpr); composer.setSize(innerWidth, innerHeight); bloom.setSize(innerWidth * dpr * 0.5, innerHeight * dpr * 0.5);
  camera.aspect = innerWidth / innerHeight; camera.fov = camera.aspect < 0.8 ? 58 : 42; camera.updateProjectionMatrix();
};
size(); addEventListener('resize', size);

const rad = Math.PI / 180, Y = new THREE.Vector3(0, 1, 0);
let time = 0, last = performance.now(), cpu = 0;
function frame(now: number): void {
  const dt = Math.min(0.1, (now - last) / 1000) * state.run; last = now; time += dt;
  const dir = GALACTIC_CENTRE.clone().applyAxisAngle(Y, state.yaw * rad), side = new THREE.Vector3().crossVectors(dir, Y).normalize();
  dir.applyAxisAngle(side, state.pitch * rad); const up = side.clone().cross(dir).normalize();
  const eye = dir.clone().applyAxisAngle(up, -state.lookX * rad).applyAxisAngle(side, state.lookY * rad);
  camera.up.copy(up); camera.lookAt(eye); camera.updateMatrixWorld();
  const f: Frame = { time, dt, dpr, height: innerHeight * dpr, pixel: (2 * Math.tan((camera.fov * rad) / 2)) / (innerHeight * dpr), big };
  const k = 1; const spot = { pos: dir.clone().multiplyScalar(k), k: k / state.dist, dist: state.dist };
  // The body: sunX radii beside the line through the hole
  const at = dir.clone().multiplyScalar(state.sunFar).addScaledVector(side, state.sunX * state.sunR);
  const seen: Seen[] = state.sun ? [{ pos: at, r: state.sunR, color: [6, 5.4, 4.6], glow: 1 }] : [];
  ball.visible = !!state.sun; ball.position.copy(dir).multiplyScalar(state.dist).add(at).multiplyScalar(k / state.dist); ball.scale.setScalar((state.sunR * k) / state.dist);
  sky.bake(renderer); sky.update(f, 1);
  old.group.visible = !!state.hole && !state.kerr; spun.group.visible = !!state.hole && !!state.kerr; const a = performance.now();
  const look = { rs: 1, feeding: state.feeding, seen, sky: sky.cube, tilt: up.clone().applyAxisAngle(side, -state.tilt * rad), spin: state.spin, wide: state.wide || undefined, kelvin: state.suns ? heatScale(state.spin, state.suns, state.food) : undefined };
  if (state.hole) { if (state.kerr) spun.update(look, spot, f, renderer); else old.update(look, spot, f); }
  cpu += (performance.now() - a - cpu) * 0.05;
  bloom.enabled = !!state.bloom; composer.render(dt); requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// ---- controls
const form = document.querySelector('form')!;
const sliders: [keyof State, string, number, number, boolean?][] = [['dist', 'Distance (horizon radii)', 1.01, 1e5, true], ['kerr', 'New hole', 0, 1], ['spin', 'Spin', 0, 0.998], ['feeding', 'Feeding', 0, 1], ['wide', 'Edge of the disc', 0, 90], ['tilt', 'Height above the disc', -90, 90], ['sun', 'Star behind it', 0, 1], ['sunX', 'Star, sideways', -12, 12], ['yaw', 'Around the sky', -180, 180]];
const refresh = (): void => { for (const [k, , , , log] of sliders) { const i = form.querySelector<HTMLInputElement>(`#${k}`)!; i.value = String(log ? Math.log(state[k]) : state[k]); i.nextElementSibling!.textContent = Number(state[k].toPrecision(3)).toString(); } };
for (const [k, name, lo, hi, log] of sliders) {
  const l = document.createElement('label'), i = document.createElement('input'), o = document.createElement('span');
  l.textContent = name; l.htmlFor = i.id = k; i.type = 'range'; i.min = String(log ? Math.log(lo) : lo); i.max = String(log ? Math.log(hi) : hi); i.step = k === 'sun' || k === 'kerr' ? '1' : 'any';
  i.oninput = () => { state[k] = log ? Math.exp(Number(i.value)) : Number(i.value); refresh(); }; form.append(l, i, o);
}
refresh();

/** Graphics time of a whole frame in ms, with the hole and without it, taken in turns under steady load. */
const cost = async (n = 24): Promise<Record<string, number>> => {
  const gl = renderer.getContext() as WebGL2RenderingContext, px = new Uint8Array(4), t: number[][] = [[], []];
  const one = (on: boolean): number => { hole.group.visible = on; const a = performance.now(); for (let i = 0; i < 6; i++) composer.render(0); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); return (performance.now() - a) / 6; };
  await new Promise(requestAnimationFrame); one(true); one(false); for (let i = 0; i < n; i++) { t[1].push(one(true)); t[0].push(one(false)); }
  const mid = (a: number[]): number => a.sort((p, q) => p - q)[a.length >> 1]; const w = mid(t[1]), o = mid(t[0]);
  return { with: +w.toFixed(2), without: +o.toFixed(2), hole: +(w - o).toFixed(2), cpu: +cpu.toFixed(2) };
};
const lab = { state, set: (s: Partial<State>): void => { Object.assign(state, s); refresh(); }, cost, cpu: () => cpu, shadow: () => shadowAngle(state.dist) / rad, lens: hole.lens, hole, sky, spun, gl: renderer };
declare global { interface Window { lab: typeof lab } }
window.lab = lab;
