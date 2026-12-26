// Fall into a black hole that does not turn: riding along, or watching from far away. All numbers come from physics/fall.ts.
// Units of this show: 1 = the radius of the hole's edge. Riding along fills the whole picture: the sky as it reaches the falling eye.
import * as THREE from 'three';
import type { Params } from '../physics/experiments';
import { ROW, SKY_GLSL, eyeUniform, goodStart, makeFall, skyRow, timeWords, whereSeen } from '../physics/fall';
import type { Eye, Fall, Sight, ThingId, Watch } from '../physics/fall';
import { HoleView } from '../scene/hole';
import { GALACTIC_CENTRE } from '../scene/sky';
import type { Frame } from '../types';
import { filmed, type Show, type ShowRun, type ShowStage, type ShowView } from './show';

const { PI, abs, min, max, log, exp, sin, cos } = Math;
const clamp = (x: number, a = 0, b = 1): number => min(b, max(a, x));
const R_END = 1e-3; // where atPace(1) stands
const FAR = 34; // the watcher's camera, edge radii
const LEFT = 0.97; // a film of the ride ends outside: beyond this place on its time line it shows what the far watcher sees

// The hole stands a little beside the middle of the Milky Way, so that there is something to bend.
const YAW = Math.atan2(-GALACTIC_CENTRE.x, -GALACTIC_CENTRE.z) + 0.3, PITCH = Math.asin(-GALACTIC_CENTRE.y) + 0.12;
const DOWN = new THREE.Vector3(sin(YAW) * cos(PITCH), sin(PITCH), cos(YAW) * cos(PITCH)).negate();

// Where each star is seen: its true angle from straight up goes in, the angle from straight down comes out. The first picture of a star covers
// 0 to pi, the second one (light that went round the other side) pi to 2 pi. Points stand closer together near pi, where the bright ring is.
const STARS = 192;
const turnAt = (i: number): number => { const t = (i / (STARS - 1)) * 2 - 1; return PI + Math.sign(t) * PI * 0.9999 * t * t; };
function starRow(e: Eye, out: Float32Array): void {
  for (let i = 0; i < STARS; i++) { const g = max(1e-4, turnAt(i)); out[i] = g <= PI ? whereSeen(e, g, 0) : whereSeen(e, 2 * PI - g, 1); }
}

const RIDE_V = `varying vec3 vD; void main(){ vec3 e = vec3((position.x + projectionMatrix[2][0]) / projectionMatrix[0][0], (position.y + projectionMatrix[2][1]) / projectionMatrix[1][1], -1.); vD = e * mat3(viewMatrix); gl_Position = vec4(position.xy, 0., 1.); }`;
// Light that arrives with its frequency multiplied by s carries s^4 as much energy per patch of sky. The eye gets used to much of that; what is drawn is held in.
const LIGHT = `float gain(float s){ float g = s * s * s * s; return g / (1. + g / 14.); } vec3 hue(float s){ return s > 1. ? mix(vec3(1.), vec3(.60, .76, 1.), 1. - 1. / s) : mix(vec3(1., .34, .07), vec3(1.), clamp((s - .3) / .7, 0., 1.)); }`;
const RIDE_F = `precision highp float; uniform samplerCube uSky; uniform sampler2D uRow; uniform vec3 uDown; uniform vec4 uEye; uniform float uSpread, uOn; varying vec3 vD;
${SKY_GLSL}${LIGHT}
void main(){ vec3 d = normalize(vD); vec4 q = fallSky(d, uDown, uRow, uEye, uSpread); vec3 c = vec3(0.);
  if (q.w > 0.) c = texture(uSky, q.xyz).rgb * gain(q.w) * hue(q.w);
  gl_FragColor = vec4(c * uOn, 1.); }`;
const STAR_V = `attribute vec3 aCol; attribute float aMag; uniform sampler2D uStars; uniform vec3 uDown; uniform vec4 uEye; uniform float uDpr, uOn, uSecond; varying vec3 vC;
${LIGHT}
float at(float g){ float t = (g - ${PI}) / ${(PI * 0.9999).toFixed(8)}; float x = (sign(t) * sqrt(abs(t)) * .5 + .5) * ${(STARS - 1).toFixed(1)}; x = clamp(x, 0., ${(STARS - 1.001).toFixed(3)}); return mix(texelFetch(uStars, ivec2(int(x), 0), 0).r, texelFetch(uStars, ivec2(int(x) + 1, 0), 0).r, fract(x)); }
void main(){ vec3 p = normalize(position); float c = dot(p, -uDown), s = length(p + uDown * c); vec3 side = s > 1e-6 ? (p + uDown * c) / s : vec3(1., 0., 0.);
  float sky = atan(s, c), g = mix(sky, 6.2831853 - sky, uSecond), h = .004; float psi = at(g), slope = abs(at(min(g + h, 6.283)) - at(max(g - h, 0.))) / (2. * h);
  gl_Position = vec4(2., 2., 2., 1.); gl_PointSize = 1.; vC = vec3(0.);
  float shift = 1. / (uEye.y - uEye.z * cos(psi)); // the hole gathers light: a patch of sky is seen larger or smaller than it is
  float f = pow(10., -.4 * (aMag - 1.)) * min(slope * sin(psi) / max(s, 1e-4), 60.) * gain(shift); if (f < 6e-4) return;
  vec3 ray = uDown * cos(psi) + side * (uSecond > .5 ? -1. : 1.) * sin(psi); vec4 q = projectionMatrix * vec4(mat3(viewMatrix) * ray, 1.); if (q.w <= 0.) return; gl_Position = q.xyww;
  gl_PointSize = min(1.5 + 3.4 * pow(f, .34), 22.) * uDpr; vC = aCol * hue(shift) * 1.25 * min(.95 * pow(f, .38) + .16 * smoothstep(0., .004, f), 3.) * uOn; }`;
const STAR_F = `varying vec3 vC; void main(){ float r = length(gl_PointCoord - .5) * 2.; gl_FragColor = vec4(vC * exp(-r * r * 4.2) * smoothstep(1., .7, r), 1.); }`;
const LAMP_V = `uniform float uSize; void main(){ gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); gl_PointSize = uSize; }`;
const LAMP_F = `uniform vec3 uCol; void main(){ float r = length(gl_PointCoord - .5) * 2.; gl_FragColor = vec4(uCol * (exp(-r * r * 60.) * 3. + exp(-r * 7.) * .5) * smoothstep(1., .6, r), 1.); }`;
const ADD = { transparent: true, depthWrite: false, depthTest: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor } as const;

const line = (n: number): THREE.DataTexture => { const t = new THREE.DataTexture(new Float32Array(n), n, 1, THREE.RedFormat, THREE.FloatType); t.needsUpdate = true; return t; };

/** A clock that is seen to move: hours, minutes and seconds as long as those are of a size to follow. */
function clockWords(s: number): string {
  if (s < 119.5 || s > 47.5 * 3600) return timeWords(s);
  const t = Math.round(s), h = Math.floor(t / 3600), m = Math.floor((t % 3600) / 60);
  return `${h ? `${h} h ` : ''}${m} min ${String(t % 60).padStart(2, '0')} s`;
}

class FallRun implements ShowRun {
  readonly group = new THREE.Group();
  seconds = 80; stages: ShowStage[] = []; bloom = 0.42;
  private fall!: Fall; private riding = true; private sight!: Watch; private side = 90; private readonly sights = new Map<number, Watch>();
  private readonly row = line(ROW); private readonly stars = line(STARS);
  private readonly u = { uSky: { value: null as THREE.Texture | null }, uRow: { value: this.row }, uStars: { value: this.stars }, uDown: { value: DOWN }, uEye: { value: new THREE.Vector4() }, uSpread: { value: 0 }, uDpr: { value: 1 }, uOn: { value: 0 } };
  private readonly ride = new THREE.Group(); private readonly points: THREE.Points[] = [];
  private readonly sheet: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  private readonly hole: HoleView; private readonly lamp: THREE.Points<THREE.BufferGeometry, THREE.ShaderMaterial>;
  private readonly none = new THREE.BufferGeometry(); private shown = -1; private on = 0;
  private left = false;
  /** The place on the watcher's own time line when the picture is his, else null. When the film is over his picture stays, until the visitor goes back on the time line. */
  private watched(at: number): number | null { if (!this.riding) return at; this.left = at > LEFT && (this.left || filmed()); return this.left ? 0.3 + (0.283 * (at - LEFT)) / (1 - LEFT) : null; }

  constructor(p: Params, big: boolean) {
    this.sheet = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ vertexShader: RIDE_V, fragmentShader: RIDE_F, uniforms: this.u, depthTest: false, depthWrite: false, transparent: true }));
    this.sheet.frustumCulled = false; this.sheet.renderOrder = -8; this.ride.add(this.sheet);
    for (const second of [0, 1]) { const m = new THREE.ShaderMaterial({ ...ADD, vertexShader: STAR_V, fragmentShader: STAR_F, uniforms: { ...this.u, uSecond: { value: second } } }); for (let i = 0; i < 2; i++) { const q = new THREE.Points(this.none, m); q.frustumCulled = false; q.renderOrder = -7; q.userData.set = i; this.points.push(q); this.ride.add(q); } }
    this.hole = new HoleView(big);
    this.lamp = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(3), 3)), new THREE.ShaderMaterial({ ...ADD, vertexShader: LAMP_V, fragmentShader: LAMP_F, uniforms: { uSize: { value: 60 }, uCol: { value: new THREE.Color() } } }));
    this.lamp.frustumCulled = false; this.lamp.renderOrder = 5; this.group.add(this.ride, this.hole.group, this.lamp); this.set(p);
  }

  set(p: Params): void {
    const mass = Number(p.mass), what = String(p.what) as ThingId; this.riding = p.view !== 'far';
    this.fall = makeFall({ mass, from: goodStart(mass, what), what }); this.sights.clear(); this.look(this.side); this.shown = -1;
    const f = this.fall, t = f.tear, s: ShowStage[] = [{ at: 0, label: 'Letting go', when: 'at rest' }];
    if (this.riding) {
      if (t.where !== 'sinks' && !t.atOnce && t.r > R_END) s.push({ at: this.paceOf(t.r), label: `${f.thing.Name} is torn`, when: `${timeWords(t.left)} before the end` });
      s.push({ at: this.paceOf(1), label: 'The edge', when: `after ${timeWords(f.toEdge)}` }, { at: 1, label: 'The centre', when: `after ${timeWords(f.total)}` });
    } else {
      const placeOf = (test: (s: Sight) => boolean): number => { let a = 0, b = 1; for (let i = 0; i < 30; i++) { const m = (a + b) / 2; if (test(this.seen(m))) b = m; else a = m; } return b; };
      s.push({ at: placeOf((q) => q.shift < 530 / 700), label: 'It turns red' }, { at: placeOf((q) => q.shift < 0.12), label: 'Too red to see' });
    }
    this.stages = s.sort((a, b) => a.at - b.at);
  }
  private paceOf(r: number): number { return clamp(log(this.fall.from / r) / log(this.fall.from / R_END)); }
  /** The view from the side costs 10 ms to prepare, so it is kept for every five degrees. */
  private look(degrees: number): void { this.side = clamp(Math.round(degrees / 5) * 5, 5, 175); let w = this.sights.get(this.side); if (!w) this.sights.set(this.side, (w = this.fall.watch(this.side))); this.sight = w; this.tellSightings(); }
  /** What the watcher's clock shows: the way in first, evenly in the distance; then the long fading, evenly in time. */
  private seen(at: number): Sight {
    const r1 = 1.12, turn = 0.62; const t1 = this.sight.when(r1);
    if (at <= turn) return this.sight.at(at <= 0 ? 0 : this.sight.when(1 + (this.fall.from - 1) * exp(-(at / turn) * log((this.fall.from - 1) / (r1 - 1)))));
    return this.sight.at(t1 + ((at - turn) / (1 - turn)) * 26 * this.fall.fade.red);
  }
  /** What this watcher sees happen. The physics file tells it for somebody straight above; from the side the light comes at other times. */
  private sightings: { t: number; text: string }[] = [];
  private tellSightings(): void {
    const w = this.sight, f = this.fall, what = f.thing.name; const list = [{ t: 0, text: `From far away one sees ${what} being let go.` }];
    const first = (test: (s: Sight) => boolean): number | null => { let a = 0, b = w.when(1.0005); if (!test(w.at(b))) return null; for (let i = 0; i < 40; i++) { const m = (a + b) / 2; if (test(w.at(m))) b = m; else a = m; } return b; };
    if (f.tear.where === 'outside' && !f.tear.atOnce) list.push({ t: w.when(f.tear.r), text: `The hole pulls ${what} apart. The pieces go on falling.` });
    const red = first((s) => s.shift < 530 / 700); if (red !== null) list.push({ t: red, text: 'Its light has grown so long that green now looks deep red.' });
    const half = first((s) => s.shift < 0.5); if (half !== null) list.push({ t: half, text: 'Its clock is seen to run at half speed. A white-hot lamp on it glows orange.' });
    const faint = first((s) => s.log10dim < -4); if (faint !== null) list.push({ t: faint, text: 'Its light is now ten thousand times weaker. It has not been seen to reach the edge, and it never will be.' });
    this.sightings = list.filter((e) => Number.isFinite(e.t)).sort((a, b) => a.t - b.t);
  }
  private when(at: number): number { const s = this.seen(at); return s.r > 1.0001 ? this.sight.when(s.r) : this.sight.when(1.12) + ((at - 0.62) / 0.38) * 26 * this.fall.fade.red; }

  shape(at: number): { h: number; color: string } {
    if (this.riding) { const s = this.fall.atPace(at); const pull = Math.log10(max(1e-6, (s.stretch * this.fall.thing.length) / 9.80665)); return { h: clamp((pull + 6) / 22, 0.03), color: s.r > 1 ? '#d9dde8' : '#ff9a4d' }; }
    const s = this.seen(at); return { h: clamp(1 + s.log10dim / 12, 0.02), color: `rgb(255 ${Math.round(235 * clamp(s.shift ** 0.7))} ${Math.round(215 * clamp(s.shift ** 1.5))})` };
  }
  update(at: number, _dt: number, f: Frame, v: ShowView): void {
    const extra = v.sky.userData as { stars?: THREE.BufferGeometry[] }, far = this.watched(at); this.ride.visible = far === null; this.hole.group.visible = this.lamp.visible = far !== null;
    if (far === null) {
      const s = this.fall.atPace(at), e = this.fall.eye(s.r);
      if (this.shown !== s.r) { this.shown = s.r; skyRow(s.r, this.row.image.data as unknown as Float32Array); starRow(e, this.stars.image.data as unknown as Float32Array); this.row.needsUpdate = this.stars.needsUpdate = true; const [a, b, c, d, w] = eyeUniform(e); this.u.uEye.value.set(a, b, c, d); this.u.uSpread.value = w; }
      this.u.uSky.value = v.sky; this.u.uDpr.value = f.dpr; this.on = min(1, this.on + f.dt * 1.5); const late = clamp((at - 0.55) / 0.4), dark = late * late * (3 - 2 * late); this.u.uOn.value = this.on * (1 + 0.4 * clamp((0.05 - at) / 0.04) + 2.2 * dark); this.bloom = 0.42 + 0.3 * dark; // almost all is dark at the end: the eye opens for the band that is left
      for (const p of this.points) p.geometry = extra.stars?.[p.userData.set as number] ?? this.none;
      return;
    }
    const spot = { pos: v.eye.clone().multiplyScalar(-v.k), k: v.k, dist: v.eye.length() };
    this.hole.update({ rs: 1, feeding: 0, seen: [], sky: v.sky, tilt: new THREE.Vector3(0, 1, 0) }, spot, f);
    // It falls along a fixed line; from where the camera stands that line makes this angle with the line of sight.
    const back = v.eye.clone().normalize(), axis = FALLS; const angle = back.angleTo(axis); if (abs((angle * 180) / PI - this.side) > 4) this.look((angle * 180) / PI);
    const s = this.seen(far), across = axis.clone().addScaledVector(back, -axis.dot(back)).normalize(); (this.lamp.geometry.getAttribute('position') as THREE.BufferAttribute).setXYZ(0, across.x * s.across, across.y * s.across, across.z * s.across); this.lamp.geometry.getAttribute('position').needsUpdate = true;
    const lit = 10 ** max(-12, s.log10dim), w = clamp(s.shift, 0.02, 1.6); this.lamp.material.uniforms.uSize.value = 90 * f.dpr * (0.35 + 0.65 * clamp(1 + s.log10dim / 5));
    (this.lamp.material.uniforms.uCol.value as THREE.Color).setRGB(1, clamp(w ** 0.75), clamp(w ** 1.7)).multiplyScalar(1.6 * clamp(this.riding ? 2 * lit ** 0.2 : lit ** 0.3) * clamp((s.shift - 0.03) / 0.3));
  }
  words(at: number): ReturnType<ShowRun['words']> {
    const f = this.fall, thing = f.thing.name, far = this.watched(at);
    if (far === null) {
      const s = f.atPace(at); const own = s.left < 0.02 * f.total ? (at >= 1 ? 'The end' : `${clockWords(s.left)} left`) : `${clockWords(s.own)} since letting go`;
      const now = at >= 0.999 ? 'What is at the centre, nobody knows. Here the theory ends.' : s.r < 1 ? `Inside. Every way leads to the centre, ${timeWords(s.left)} from now.${at > 0.62 ? ' That thin band is all the sky you have left.' : ''}` : s.torn ? `Near side and far side are pulled so differently that ${thing} has come apart.` : s.r < 1.5 ? 'Close to the edge. Nothing marks it, and one falls through without noticing.' : 'Riding along. The dark disc is the hole, and it bends the light of every star around it.';
      return { clock: own, now, sure: at >= 0.985 ? 'unknown' : 'predicted', facts: f.facts(s) };
    }
    const s = this.seen(far); const now = s.shift > 0.7 ? `A lamp marks ${thing}, which is far too small to see from here.` : s.shift > 0.12 ? 'Its light climbs out ever more slowly: it seems to brake, and turns red.' : 'It is never seen to cross the edge. Its picture stands still and goes out.';
    return { clock: `${clockWords(this.when(far))} since it was let go`, now, sure: 'predicted', facts: f.seenFacts(s) };
  }
  events(at: number): { when: string; text: string }[] {
    const f = this.fall;
    if (!this.riding) { const now = this.when(at); return this.sightings.filter((e) => e.t <= now * (1 + 1e-9)).map((e) => ({ when: timeWords(e.t), text: e.text })); }
    // Close to the end the time since the start hardly changes any more: say how much is left instead.
    const now = f.atPace(at).own; const left = f.total - now;
    return f.events.filter((e) => e.view === 'faller' && e.own <= now * (1 + 1e-12) + 1e-15 * f.total && (e.r > R_END || left <= 0 || at >= 1)).map((e) => ({ when: e.own < 0.97 * f.total ? timeWords(e.own) : `${timeWords(f.total - e.own)} left`, text: e.text }));
  }
  hurry(at: number): number { return at > 0.6 && at < 0.95 ? 1.9 : 1; } // little changes between the edge and the last moment
  camera(at: number): ReturnType<ShowRun['camera']> {
    if (this.watched(at) !== null) return { dist: FAR, min: 6, max: 200, pitch: PITCH, yaw: YAW };
    // The dark disc grows to half of the sky: look up as it does, so that its rim and the stars stay in the picture.
    const dark = this.fall.atPace(at).dark; return { dist: 1, min: 1, max: 1, yaw: YAW, pitch: max(-1.46, PITCH - 1.3 * max(0, dark - 0.16)) };
  }
  sky(at: number): number { return this.watched(at) === null ? 0 : 1; }
  dispose(): void { this.hole.dispose(); this.sheet.geometry.dispose(); this.sheet.material.dispose(); for (const p of this.points) (p.material as THREE.Material).dispose(); this.lamp.geometry.dispose(); this.lamp.material.dispose(); this.row.dispose(); this.stars.dispose(); this.none.dispose(); this.group.removeFromParent(); }
}
/** The line along which it falls, seen from the far camera: from the upper right. */
const FALLS = ((): THREE.Vector3 => { const back = DOWN.clone().negate(), right = new THREE.Vector3(0, 1, 0).cross(back).normalize(), up = back.clone().cross(right); return right.multiplyScalar(0.86).addScaledVector(up, 0.5).normalize(); })();

export const fall: Show = {
  id: 'fall', title: 'Fall into a black hole', line: 'Ride along past the edge, or watch from far away.',
  needs: [
    { id: 'view', label: 'Where you are', kind: 'choice', value: 'ride', options: [{ label: 'Riding along', value: 'ride' }, { label: 'Watching from far away', value: 'far' }] },
    { id: 'mass', label: 'Mass of the hole', kind: 'range', min: 3, max: 1e10, value: 4.3e6, unit: 'Suns', log: true, presets: [{ label: '10 Suns', value: 10 }, { label: 'Sagittarius A*', value: 4.3e6 }, { label: 'M87*', value: 6.5e9 }] },
    { id: 'what', label: 'What falls', kind: 'choice', value: 'person', options: [{ label: 'A person', value: 'person' }, { label: 'A steel ship', value: 'ship' }, { label: 'The Moon', value: 'moon' }, { label: 'Earth', value: 'earth' }, { label: 'The Sun', value: 'sun' }] },
  ],
  open: async (p, big) => new FallRun(p, big),
};
