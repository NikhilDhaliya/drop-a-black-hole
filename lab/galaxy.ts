// The Milky Way, drawn the way the main page will draw it. Drag to turn, wheel to move in and out,
// or window.lab.set({ dist: 150000, lat: 35, lon: 20 }) and window.lab.cost().
import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { GalaxyView, fromGalaxy, galaxyAxes, sunFromCentre } from '../src/scene/galaxy';
import { Sky } from '../src/scene/sky';
import type { Frame } from '../src/types';

const q = new URLSearchParams(location.search);
const state = {
  at: 0, // what the camera turns round: 0 = the centre of the galaxy, 1 = the Sun
  dist: 160000, // camera to that place, light years
  lat: 90, // height of the camera above the disc, degrees (90 = from the north, face-on)
  lon: 0, // round the disc, degrees; 0 = from the Sun's side
  lookX: 0, lookY: 0, // camera turned away, degrees
  opacity: 1,
  sky: 0, // how bright the real night sky is behind it, 0 to 1
  bloom: 1, exposure: 1, run: 1, galaxy: 1,
  flat: 0, // 1 to 4: one layer of the map by itself (young stars, dust, glowing gas, old stars)
};
type State = typeof state;
for (const [k, v] of q) if (k in state) state[k as keyof State] = Number(v);
if (q.has('bare')) document.body.classList.add('bare');

const big = !(q.has('small') || innerWidth < 700);
const canvas = document.querySelector('canvas')!;
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false });
renderer.toneMapping = THREE.ACESFilmicToneMapping;
const camera = new THREE.PerspectiveCamera(42, 1, 0.004, 1e13), scene = new THREE.Scene();
const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: big ? 4 : 0 }));
const bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.42, 0.62, 1);
composer.addPass(new RenderPass(scene, camera)); composer.addPass(bloom); composer.addPass(new OutputPass());
const sky = new Sky(big), view = new GalaxyView(big);
scene.add(sky.group, view.group);
// one layer of the map, flat on the screen
const layer = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
  depthTest: false, depthWrite: false, transparent: true, uniforms: { uMap: { value: (view as unknown as { map: THREE.WebGLRenderTarget }).map.texture }, uWhich: { value: 0 }, uAspect: { value: 1 } },
  vertexShader: `varying vec2 vUv; uniform float uAspect; void main(){ vUv = vec2(.5 + position.x * .5 * uAspect, .5 + position.y * .5); gl_Position = vec4(position.xy, 0., 1.); }`,
  fragmentShader: `uniform sampler2D uMap; uniform int uWhich; varying vec2 vUv; void main(){ vec4 m = texture2D(uMap, vUv); m *= m; float v = uWhich == 1 ? m.r : uWhich == 2 ? m.g : uWhich == 3 ? m.b : m.a; gl_FragColor = vec4(vec3(v) * step(abs(vUv.x - .5), .5), 1.); }`,
}));
layer.frustumCulled = false; layer.renderOrder = 100; scene.add(layer);
let dpr = 1;
const size = (): void => {
  dpr = Math.min(devicePixelRatio, big ? 1.5 : 1.75); renderer.setPixelRatio(dpr); renderer.setSize(innerWidth, innerHeight, false);
  composer.setPixelRatio(dpr); composer.setSize(innerWidth, innerHeight); bloom.setSize(innerWidth * dpr * 0.5, innerHeight * dpr * 0.5);
  camera.aspect = innerWidth / innerHeight; camera.fov = camera.aspect < 0.8 ? 58 : 42; camera.updateProjectionMatrix();
  layer.material.uniforms.uAspect.value = camera.aspect;
};
size(); addEventListener('resize', size);

const rad = Math.PI / 180, axes = galaxyAxes(), note = document.querySelector('p')!;
let time = 0, last = performance.now();
function step(dt: number): void {
  time += dt;
  const la = state.lat * rad, lo = state.lon * rad;
  // from the place we turn round to the camera, in the galaxy's own axes, then in the scene's
  const out = fromGalaxy(-Math.cos(la) * Math.cos(lo), -Math.cos(la) * Math.sin(lo), Math.sin(la));
  const cam = (state.at ? sunFromCentre() : new THREE.Vector3()).addScaledVector(out, state.dist); // light years from the centre, scene axes
  const up = Math.abs(state.lat) > 89.9 ? axes.x.clone().multiplyScalar(Math.sign(state.lat)) : axes.z;
  camera.up.copy(up); camera.position.set(0, 0, 0); camera.lookAt(out.clone().negate());
  camera.rotateY(-state.lookX * rad); camera.rotateX(state.lookY * rad); camera.updateMatrixWorld();
  const f: Frame = { time, dt, dpr, height: innerHeight * dpr, pixel: (2 * Math.tan((camera.fov * rad) / 2)) / (innerHeight * dpr), big };
  const k = 1 / state.dist; // as on the main page: what we look at is one scene unit away
  sky.bake(renderer); sky.update(f, state.sky); sky.group.visible = state.sky > 0;
  view.update(cam.clone().multiplyScalar(-k), k, state.galaxy ? state.opacity : 0, f);
  layer.visible = state.flat > 0; layer.material.uniforms.uWhich.value = state.flat;
  bloom.enabled = !!state.bloom; renderer.toneMappingExposure = state.exposure;
}
function frame(t: number): void {
  const dt = Math.min(0.1, (t - last) / 1000) * state.run; last = t; step(dt); composer.render(dt);
  note.textContent = `${Math.round(state.dist).toLocaleString('en')} light years from ${state.at ? 'the Sun' : 'the centre'}, ${state.lat.toFixed(0)} degrees above the disc`;
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// ---- controls
const form = document.querySelector('form')!;
const sliders: [keyof State, string, number, number, boolean?][] = [['dist', 'Distance (light years)', 100, 2e6, true], ['lat', 'Height above the disc', -90, 90], ['lon', 'Round the disc', -180, 180], ['at', 'Round the Sun', 0, 1], ['opacity', 'Shown', 0, 1], ['sky', 'Night sky behind', 0, 1]];
const refresh = (): void => { for (const [k, , , , log] of sliders) { const i = form.querySelector<HTMLInputElement>(`#${k}`)!; i.value = String(log ? Math.log(state[k]) : state[k]); i.nextElementSibling!.textContent = Number(state[k].toPrecision(3)).toString(); } };
for (const [k, name, lo, hi, log] of sliders) {
  const l = document.createElement('label'), i = document.createElement('input'), o = document.createElement('span');
  l.textContent = name; l.htmlFor = i.id = k; i.type = 'range'; i.min = String(log ? Math.log(lo) : lo); i.max = String(log ? Math.log(hi) : hi); i.step = k === 'at' ? '1' : 'any';
  i.oninput = () => { state[k] = log ? Math.exp(Number(i.value)) : Number(i.value); refresh(); }; form.append(l, i, o);
}
refresh();
{
  let down: { x: number; y: number } | null = null;
  canvas.addEventListener('pointerdown', (e) => { down = { x: e.clientX, y: e.clientY }; canvas.setPointerCapture(e.pointerId); });
  canvas.addEventListener('pointermove', (e) => { if (!down) return; state.lon -= (e.clientX - down.x) * 0.25; state.lat = Math.max(-90, Math.min(90, state.lat + (e.clientY - down.y) * 0.25)); down = { x: e.clientX, y: e.clientY }; refresh(); });
  canvas.addEventListener('pointerup', () => { down = null; });
  canvas.addEventListener('wheel', (e) => { e.preventDefault(); state.dist = Math.max(30, Math.min(5e6, state.dist * Math.exp(Math.max(-60, Math.min(60, e.deltaY)) * 0.0024))); refresh(); }, { passive: false });
}

/** Graphics time of a whole frame in ms, with the galaxy and without it, taken in turns under steady load. */
const cost = async (n = 24): Promise<Record<string, number>> => {
  const gl = renderer.getContext() as WebGL2RenderingContext, px = new Uint8Array(4), t: number[][] = [[], []];
  const one = (on: boolean): number => { view.group.visible = on; const a = performance.now(); for (let i = 0; i < 6; i++) composer.render(0); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); return (performance.now() - a) / 6; };
  await new Promise(requestAnimationFrame); one(true); one(false); for (let i = 0; i < n; i++) { t[1].push(one(true)); t[0].push(one(false)); }
  const mid = (a: number[]): number => a.sort((p, q) => p - q)[a.length >> 1]; const w = mid(t[1]), o = mid(t[0]);
  view.group.visible = true;
  return { with: +w.toFixed(2), without: +o.toFixed(2), galaxy: +(w - o).toFixed(2) };
};
const lab = {
  state, view, cost,
  set: (s: Partial<State>): void => { Object.assign(state, s); refresh(); },
  gpu: (): string => { const gl = renderer.getContext(); const e = gl.getExtension('WEBGL_debug_renderer_info'); return e ? String(gl.getParameter(e.UNMASKED_RENDERER_WEBGL)) : 'unknown'; },
};
(window as unknown as { lab: typeof lab }).lab = lab;
