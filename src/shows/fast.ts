// The sky from a ship that never stops pushing. All numbers come from physics/fast.ts: exact special relativity, and for the farthest trips the growth of space.
// Real: where every star is seen, its colour and how much brighter or fainter it gets. Chosen for the eye: brightness is squeezed, as everywhere in this app;
// and through the long lens of a film the haze is made of faint stars whose places are by chance.
// The stars are the ones seen from the Sun, all the way; the ship really leaves them behind. That is said on the screen.
import * as THREE from 'three';
import type { Params } from '../physics/experiments';
import { angleSeen, factsAt, FAST_GLSL, glowPatch, light, logGlow, RED_HOT, rushUniform, shift, SKY_T, trip } from '../physics/fast';
import type { Trip } from '../physics/fast';
import { span } from '../physics/facts';
import { starColor } from '../physics/star';
import { fromRaDec, tint, type SkyExtra } from '../scene/sky';
import { Tag } from '../scene/tag';
import { upright } from '../screen';
import type { Frame } from '../types';
import type { Show, ShowRun, ShowStage, ShowView } from './show';

const { min, max, exp, log10, PI, asin, atan2, tan, abs } = Math;
const clamp = (x: number, a = 0, b = 1): number => min(b, max(a, x));
const smooth = (a: number, b: number, x: number): number => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const AU_LY = 1 / 63241.077, SUN_AU = 0.00465047;
type Where = 'proxima' | 'centre' | 'andromeda' | 'last' | 'edge';
/** Where the ship heads. For the two farthest, any direction would do: the Hubble Ultra Deep Field. */
const WAY: Record<Where, THREE.Vector3> = { proxima: fromRaDec(217.4289, -62.6795).normalize(), centre: fromRaDec(266.4168, -29.0078).normalize(), andromeda: fromRaDec(10.6847, 41.2688).normalize(), last: fromRaDec(53.1625, -27.7914).normalize(), edge: fromRaDec(53.1625, -27.7914).normalize() };

const FULL_V = `varying vec3 vD; void main(){ vec3 e = vec3((position.x + projectionMatrix[2][0]) / projectionMatrix[0][0], (position.y + projectionMatrix[2][1]) / projectionMatrix[1][1], -1.); vD = e * mat3(viewMatrix); gl_Position = vec4(position.xy, 0., 1.); }`;
// The Milky Way is light of countless stars: treated as a body that glows at 5,200 K. The thin circle holds the half of the sky that lay ahead at rest.
const FULL_F = `precision highp float; ${FAST_GLSL} uniform samplerCube uSky; uniform float uOn, uRing, uPixel, uLens; varying vec3 vD;
vec4 chance(vec3 p){ vec4 q = fract(vec4(p.xyzx) * vec4(.1031, .1030, .0973, .1099)); q += dot(q, q.wzxy + 33.33); return fract((q.xxyz + q.yzzw) * q.zywx); }
// The picture of the sky ends at a twentieth of a degree. Where a long lens stretches it beyond that, its haze is made of single faint stars. How the light changes them is real, their places are by chance.
vec3 faint(vec3 dir, float D){ vec3 e = normalize(cross(uWay, vec3(0., 1., 0.))), n = cross(uWay, e), sum = vec3(0.); vec2 q = vec2(dot(dir, e), dot(dir, n)); float px = D * uPixel, first = ceil(log(4. * px / .0004) / log(2.4)), near = smoothstep(.6, 1.6, D) * min(9., D);
  for (int m = 0; m < 5; m++) { float k = first + float(m), cell = .0004 * pow(2.4, k), wide = cell / px, on = smoothstep(4., 9., wide) * smoothstep(318., 170., wide), light = .011 * pow(wide / 20., 1.9) * near; vec2 g = floor(q / cell);
    for (int i = -1; i < 2; i++) for (int j = -1; j < 2; j++) { vec2 at = g + vec2(i, j); vec4 h = chance(vec3(at + 511., k * 17. + 300.)); if (h.z > .6) continue; float r = length((at + h.xy) * cell - q) / px; if (r > 5.) continue;
      vec4 a = fastGlow(mix(3400., 9500., h.w * h.w) * D); float f = light * (.3 + 2.2 * h.z * h.z), size = .72 + .6 * min(pow(f, .34), 1.6); sum += mix(vec3(1.), a.rgb, .85) * min(1.4 * pow(f, .38), 2.) * exp(-r * r / (size * size)) * on; } } return sum; }
void main(){ vec3 v = normalize(vD); vec4 look = fastLook(v); vec4 a = fastGlow(5200. * look.w), b = fastGlow(5200.); float grain = 1.6 / float(textureSize(uSky, 0).x) / (look.w * uPixel), far = smoothstep(1.2, 3.5, grain); // pixels on the screen for one of the picture of the sky
  float lens = smoothstep(1., 2.6, uLens); vec3 c = mix(texture(uSky, look.xyz).rgb, textureLod(uSky, look.xyz, 4.).rgb, far) * (a.rgb / b.rgb) * exp(clamp(a.a - b.a, -30., 1.6 + lens * (.6 * log(max(look.w, .6)) - 1.))); c = c / (1. + .5 * max(c.r, max(c.g, c.b))); if (lens > 0. && look.w > .5 && dot(look.xyz, uWay) < -.7) c += faint(look.xyz, look.w) * lens;
  float off = acos(clamp(dot(v, uWay), -1., 1.)), line = 1. - smoothstep(.4, 1.5, abs(off - uRing) / uPixel); c += vec3(.55, .72, 1.) * line * .24 * uOn; gl_FragColor = vec4(c, 1.); }`;
const STAR_V = `precision highp float; ${FAST_GLSL} attribute float aMag, aT; uniform float uDpr, uPixel, uLens; varying vec3 vC;
void main(){ FastStar s = fastStar(position, aT); vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * s.seen, 1.); gl_Position = p.xyww; float gain = max(s.color.r, max(s.color.g, s.color.b));
  float f = pow(10., -.4 * (aMag - 1.)) * gain; vec3 hue = s.color / max(gain, 1e-30); float size = min(1.5 + 3.4 * pow(f, .34), 20.), sharp = max(min(size, 1.7), size / uLens); /* through a long lens a star stays a point, and gets brighter */
  float crowd = clamp(pow(2. / (s.shift * uPixel) / 260., 1.1), .0015, 1.); /* thousands of points on one spot would only burn it out */
  gl_PointSize = sharp * uDpr; vC = mix(vec3(1.), hue, .8) * 1.25 * min(.95 * pow(f, .38) + .16 * smoothstep(0., .004, f), 3.) * crowd * (size / sharp);
  if (f < 2e-6 || p.w <= 0.) gl_Position = vec4(2., 2., 2., 1.); }`;
const STAR_F = `varying vec3 vC; void main(){ float r = length(gl_PointCoord - .5) * 2.; gl_FragColor = vec4(vC * exp(-r * r * 4.2) * smoothstep(1., .7, r), 1.); }`;
// A sun: a disc when it is near enough to be one, else a point with a soft glow.
const SUN_V = `attribute vec4 aC; attribute vec2 aS; uniform float uDpr; varying vec4 vC; varying vec2 vS; void main(){ vC = aC; vS = aS; vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.); gl_Position = p.xyww; gl_PointSize = aS.x * uDpr; if (p.w <= 0. || aC.a <= 0.) gl_Position = vec4(2., 2., 2., 1.); }`;
const SUN_F = `varying vec4 vC; varying vec2 vS; void main(){ float r = length(gl_PointCoord - .5) * vS.x, R = max(vS.y, .9), edge = 1. - smoothstep(R - .8, R + .8, r), mu = sqrt(max(0., 1. - r * r / (R * R))); float halo = exp(-max(0., r - R) / (2. + R * .35)) * .38 + .1 * exp(-max(0., r - R) / (10. + R)); vec3 c = vC.rgb * (edge * (.55 + .6 * mu) * 1.8 + (1. - edge) * halo); gl_FragColor = vec4(c * vC.a * smoothstep(vS.x * .5, vS.x * .32, r), 1.); }`;
const ADD = { transparent: true, depthTest: false, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor } as const;

/** Surface temperature from the colour the catalogue gives (Ballesteros 2012). The sky keeps only the tint, so it is looked up backwards. */
const warmth: [number, number][] = Array.from({ length: 116 }, (_, i) => { const ci = -0.3 + i * 0.02, c = tint(ci); return [c.b / c.r, 4600 * (1 / (0.92 * ci + 1.7) + 1 / (0.92 * ci + 0.62))]; });
const heatOf = (r: number, b: number): number => { const q = b / r; let i = 0; while (i < warmth.length - 1 && warmth[i][0] > q) i++; return warmth[i][1]; };

class FastRun implements ShowRun {
  readonly group = new THREE.Group(); seconds = 70; stages: ShowStage[] = []; bloom = 0.3;
  private go!: Trip; private way = WAY.proxima; private look = 'ahead'; private where: Where = 'proxima'; private bend = 1; private halt = ''; private kept: { at: number; say: ReturnType<ShowRun['words']> } | null = null;
  private readonly u = { uWay: { value: new THREE.Vector3() }, uRush: { value: new THREE.Vector4() }, uLight: { value: null as THREE.Texture | null }, uSky: { value: null as THREE.Texture | null }, uDpr: { value: 1 }, uLens: { value: 1 }, uOn: { value: 0 }, uRing: { value: 1.57 }, uPixel: { value: 0.001 } };
  private readonly sheet: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>; private readonly stars: THREE.ShaderMaterial; private readonly done = new Set<THREE.BufferGeometry>(); private readonly points: THREE.Points[] = []; private readonly suns: THREE.Points<THREE.BufferGeometry, THREE.ShaderMaterial>; private readonly half = new Tag('#cfe0ff');

  constructor(p: Params) {
    const t = light(), tex = new THREE.DataTexture(t.data as Float32Array<ArrayBuffer>, t.n, 1, THREE.RGBAFormat, THREE.FloatType); tex.magFilter = tex.minFilter = THREE.NearestFilter; tex.needsUpdate = true; this.u.uLight.value = tex;
    this.sheet = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ vertexShader: FULL_V, fragmentShader: FULL_F, uniforms: this.u, depthTest: false, depthWrite: false, transparent: true })); this.sheet.frustumCulled = false; this.sheet.renderOrder = 1; this.sheet.visible = false; this.group.add(this.sheet);
    this.stars = new THREE.ShaderMaterial({ vertexShader: STAR_V, fragmentShader: STAR_F, uniforms: this.u, ...ADD });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(9), 3)); g.setAttribute('aC', new THREE.BufferAttribute(new Float32Array(12), 4)); g.setAttribute('aS', new THREE.BufferAttribute(new Float32Array(6), 2));
    this.suns = new THREE.Points(g, new THREE.ShaderMaterial({ vertexShader: SUN_V, fragmentShader: SUN_F, uniforms: this.u, ...ADD })); this.suns.frustumCulled = false; this.suns.renderOrder = 3; this.group.add(this.suns, this.half.sprite); this.set(p);
  }
  set(p: Params): void {
    this.where = String(p.where) as Where; this.look = String(p.look); const g = Number(p.push), near = this.where === 'proxima'; this.go = trip(this.where, g, near); this.way = WAY[this.where]; this.bend = near ? 1 : 1.7; this.kept = null;
    // The near star is reached and visited. The others are raced past: stopping there is told in a number.
    if (near) this.halt = ''; else { const q = this.where === 'edge' ? null : trip(this.where, g, true); this.halt = q ? `${span(q.own)} on board` : ''; }
    const own = this.go.own, at = (t: number): number => this.placeOf(t), stages: ShowStage[] = [{ at: 0, label: 'Start', when: 'at rest' }], add = (t: number, label: string): void => { const x = at(t); if (t > 0 && x > stages[stages.length - 1].at + 0.08 && x < 0.93) stages.push({ at: x, label, when: `${span(t)} on board` }); };
    const when = (x: number): number => { let a = 0, b = near ? own / 2 : own; for (let i = 0; i < 40; i++) { const m = (a + b) / 2; if (this.go.at(m).x < x) a = m; else b = m; } return a; }, top = this.go.top;
    if (top > 1.5) add(when(1.472), '90% of light'); if (top > 3.2) add(when(3.0), '99.5% of light'); if (top > 6) add(when(5.68), 'The sky glows ahead'); if (near) add(own / 2, 'Halfway, braking');
    stages.push({ at: near ? 0.95 : 0.94, label: near ? 'Arrival' : this.go.possible ? 'Racing past' : 'Out of reach', when: `${span(own)} on board` }); this.stages = stages;
  }
  private ownAt(at: number): number { return this.go.own * clamp(at) ** this.bend; }
  private placeOf(own: number): number { return clamp(own / this.go.own) ** (1 / this.bend); }

  update(at: number, _dt: number, f: Frame, v: ShowView): void {
    const m = this.go.at(this.ownAt(at)), x = min(m.x, 10), u = this.u, deg = (v.camera.fov * PI) / 180, extra = v.sky.userData as unknown as SkyExtra; u.uWay.value.copy(this.way); u.uRush.value.set(...rushUniform(x)); u.uDpr.value = f.dpr; u.uSky.value = v.sky;
    const high = v.renderer.domElement.clientHeight || 900, perPx = (2 * tan(deg / 2)) / high; u.uPixel.value = perPx; u.uRing.value = angleSeen(PI / 2, m.x); this.sheet.visible = extra.stars.length > 0; u.uOn.value = smooth(0.04, 0.3, m.x) * smooth(3, 10, u.uRing.value / perPx) * (1 - smooth(4.3, 5.4, m.x)) /* gone before the oldest light begins to glow in its middle, also through a long lens */;
    u.uLens.value = max(1, tan((v.camera.aspect < 0.8 ? 29 : 21) * PI / 180) / tan(deg / 2) / 2.5); // how long the lens of a film is
    { // the thin circle says for some seconds what it is
      const tall = upright(), R = u.uRing.value, a = tall ? PI / 2 : -0.35, E = v.camera.matrixWorld.elements, aside = new THREE.Vector3(E[0], E[1], E[2]).multiplyScalar(Math.cos(a)).addScaledVector(new THREE.Vector3(E[4], E[5], E[6]), Math.sin(a)); aside.addScaledVector(this.way, -aside.dot(this.way)).normalize();
      const on = u.uOn.value * smooth(1.12, 1.3, m.x) * (1 - smooth(2.1, 2.45, m.x)) * (tall ? 1 - smooth(0.36, 0.4, R / perPx / high) : 1); this.half.put('Half of all the stars', this.way.clone().multiplyScalar(Math.cos(R)).addScaledVector(aside, Math.sin(R)).add(v.eye), v.eye, perPx, 0.95 * on); this.half.sprite.center.set(tall ? 0.5 : 1, tall ? 1.35 : 0.5);
    }
    for (const g of extra.stars) if (!this.done.has(g)) {
      this.done.add(g); const c = g.attributes.aCol.array, n = g.attributes.aCol.count, T = new Float32Array(n); for (let i = 0; i < n; i++) T[i] = heatOf(c[3 * i], c[3 * i + 2]);
      const own = new THREE.BufferGeometry(); own.setAttribute('position', g.attributes.position); own.setAttribute('aMag', g.attributes.aMag); own.setAttribute('aT', new THREE.BufferAttribute(T, 1)); const p = new THREE.Points(own, this.stars); p.frustumCulled = false; p.renderOrder = 2; this.points.push(p); this.group.add(p);
    }
    // Our Sun behind, the star ahead, and the spot in which everything ahead ends up.
    const G = this.suns.geometry.attributes, put = (k: number, dir: THREE.Vector3, back: boolean, au: number, R: number, T: number, mag: number): void => {
      const D = shift(back ? -1 : 1, m.x), gain = exp(clamp(logGlow(T * D) - logGlow(T), -60, 40)) / (D * D), wide = (R * SUN_AU) / au / D / perPx, light = 10 ** (-0.4 * (mag + 5 * log10(au * AU_LY / 32.6156) - 1)) * gain, s = clamp(0.5 * light ** 0.3, 0, 4), c = starColor(clamp(T * D, 1500, 40000)); // mag is as seen from 32.6 light years
      (G.position as THREE.BufferAttribute).setXYZ(k, dir.x, dir.y, dir.z); (G.aC as THREE.BufferAttribute).setXYZW(k, c[0], c[1], c[2], s < 0.02 ? 0 : min(1.7, s)); (G.aS as THREE.BufferAttribute).setXY(k, min(1000, 2 * wide * 1.5 + 6 + 34 * min(1.7, s) + wide), wide);
    };
    const gone = max(1, m.gone / AU_LY), left = max(0.05, m.left / AU_LY); put(0, this.way.clone().negate(), true, gone, 1, 5772, 4.83); if (this.where === 'proxima') put(1, this.way, false, left, 0.154, 2900, 15.6); else (G.aC as THREE.BufferAttribute).setW(1, 0);
    const patch = glowPatch(m.x), T = (SKY_T / m.size) * exp(m.x), px = patch / perPx, glow = T > RED_HOT * 0.9 ? clamp((logGlow(min(T, 1e7)) + 6) / 28) : 0, crowd = smooth(2.4, 4.2, m.x) * exp(-max(0, m.x - 4) * 0.28) * 0.9, c = starColor(clamp(T, 1200, 60000)), s = glow * clamp(0.35 + px * 0.25, 0.35, 1.5);
    (G.position as THREE.BufferAttribute).setXYZ(2, this.way.x, this.way.y, this.way.z); (G.aC as THREE.BufferAttribute).setXYZW(2, c[0] * s + crowd * 0.75, c[1] * s + crowd * 0.87, c[2] * s + crowd, s + crowd > 0.01 ? 1 : 0); (G.aS as THREE.BufferAttribute).setXY(2, 12 + 3.4 * px + 60 * min(1.4, s + crowd), max(1.2, px)); for (const a of Object.values(G)) (a as THREE.BufferAttribute).needsUpdate = true;
  }

  shape(at: number): { h: number; color: string } { const m = this.go.at(this.ownAt(at)), q = m.x / this.go.top; return { h: 0.05 + 0.9 * q, color: m.braking ? 'rgb(255 176 112)' : 'rgb(140 176 255)' }; }
  words(at: number): ReturnType<ShowRun['words']> {
    const k = Math.round(at * 1200) / 1200; if (this.kept?.at === k) return this.kept.say;
    const go = this.go, own = this.ownAt(k), m = go.at(own), x = m.x, near = this.where === 'proxima', end = k > 0.995; let now: string;
    if (end && near) now = `Arrived. On board ${span(go.own)} went by, at home ${span(go.home)}.`;
    else if (end) now = go.possible ? `Racing past the goal. At home, ${span(go.home)} have gone by.` : 'It cannot be reached. Space ahead grows faster than any ship can cross it.';
    else if (m.braking) now = x > 0.5 ? 'The ship has turned round and brakes. Little by little the stars go back to their places.' : 'Almost there. The sky looks as it did at home, but for one star.';
    else if (x < 0.25) now = 'The ship pushes, and never stops. For now the stars stand still.';
    else if (x < 1.3) now = 'The stars slide forward, to where the ship is going. Ahead they turn blue, behind they turn red.';
    else if (x < 3.4) now = 'Half of all stars are inside the thin circle now. Behind the ship it gets dark.';
    else if (x < 5.68) now = 'Almost all starlight comes from one spot ahead, and most of it has become ultraviolet light and X-rays.';
    else now = 'The spot ahead is the oldest light there is. It was colder than ice, and the speed of the ship makes it glow. Everything beside you and behind you has gone dark.';
    const facts = factsAt(go, own).slice(0, 8); if (this.halt) facts.push({ label: 'To stop there as well', value: this.halt, note: 'The ship would have to turn round halfway and brake.', sure: 'predicted' }); facts.push({ label: 'Not drawn', value: 'other stars on the way', note: 'All the way these are the stars seen from the Sun. A real ship would leave them behind and meet others.' });
    const say = { clock: `${m.own < 0.003 ? 'Start' : `${span(m.own)} on board, ${span(m.home)} at home`}`, now, sure: 'predicted' as const, facts }; this.kept = { at: k, say }; return say;
  }
  events(at: number): { when: string; text: string }[] { const own = this.ownAt(at); return this.go.events.filter((e) => e.t <= own + 1e-9).slice(-5).map((e) => ({ when: e.t < 1e-6 ? 'start' : span(e.t), text: e.text })); }
  hurry(at: number): number { return 1 + 1.2 * smooth(0.68, 0.74, at) * (1 - smooth(0.92, 0.95, at)); }
  camera(): ReturnType<ShowRun['camera']> {
    // A little beside the way, so that the spot ahead does not hide behind words.
    const up = new THREE.Vector3(0, 1, 0), side = new THREE.Vector3().crossVectors(this.way, up).normalize(), d = this.look === 'ahead' ? this.way.clone() : this.look === 'back' ? this.way.clone().negate() : side; const b = d.negate();
    return { dist: 1, min: 1, max: 1, pitch: asin(clamp(b.y, -1, 1)), yaw: abs(b.x) + abs(b.z) < 1e-6 ? 0 : atan2(b.x, b.z) };
  }
  sky(): number { return 0; }
  dispose(): void { this.half.dispose(); this.sheet.geometry.dispose(); this.sheet.material.dispose(); this.stars.dispose(); for (const p of this.points) p.geometry.dispose(); this.suns.geometry.dispose(); this.suns.material.dispose(); this.u.uLight.value?.dispose(); this.group.removeFromParent(); }
}


export const fast: Show = {
  id: 'fast', title: 'Almost as fast as light', line: 'A ship that never stops pushing. The stars crowd ahead, and time at home runs away.',
  needs: [
    { id: 'where', label: 'Where to', kind: 'choice', value: 'centre', options: [{ value: 'proxima', label: 'The nearest star' }, { value: 'centre', label: 'Middle of our galaxy' }, { value: 'andromeda', label: 'Andromeda' }, { value: 'last', label: 'As far as anyone can go' }, { value: 'edge', label: 'The edge of what we see' }] },
    { id: 'push', label: 'How hard it pushes', kind: 'range', min: 0.1, max: 10, value: 1, unit: '× your weight', log: true },
    { id: 'look', label: 'Look', kind: 'choice', value: 'ahead', options: [{ value: 'ahead', label: 'Ahead' }, { value: 'side', label: 'To the side' }, { value: 'back', label: 'Back home' }] },
  ],
  open: async (p) => new FastRun(p),
};
