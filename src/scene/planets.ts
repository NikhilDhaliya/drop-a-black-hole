import * as THREE from 'three';
import type { Body, Frame, Spot } from '../types';
import { AU_KM } from '../types';
import { SATURN } from '../physics/saturnring';
import { NOISE } from './noise';

const loader = new THREE.TextureLoader();
const cache = new Map<string, THREE.Texture>();
export function tex(name: string, color = true): THREE.Texture {
  const had = cache.get(name);
  if (had) return had;
  const t = loader.load(`/tex/${name}.webp`);
  if (color) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  t.wrapS = THREE.RepeatWrapping;
  cache.set(name, t);
  return t;
}
export function sharpen(slot: THREE.IUniform, name: string, color: boolean): void {
  let t = fine4.get(name);
  if (!t) { // unpacked beside the page, so that a large picture never holds up a frame; one copy for all who use it
    t = new Promise<THREE.Texture>((ok, no) => {
      const ready = (q: THREE.Texture): void => { if (color) q.colorSpace = THREE.SRGBColorSpace; q.anisotropy = 16; q.wrapS = THREE.RepeatWrapping; q.needsUpdate = true; ok(q); };
      if (typeof createImageBitmap !== 'function') { loader.load(`/tex/${name}.webp`, ready, undefined, no); return; }
      new THREE.ImageBitmapLoader().setOptions({ imageOrientation: 'flipY', premultiplyAlpha: 'none', colorSpaceConversion: 'none' }).load(`/tex/${name}.webp`, (b) => { const q = new THREE.Texture(b); q.flipY = false; ready(q); }, undefined, no);
    });
    fine4.set(name, t); t.catch(() => fine4.delete(name));
  }
  t.then((q) => { slot.value = q; }, () => undefined);
}
const fine4 = new Map<string, Promise<THREE.Texture>>();

/** What the light and the years have done to a surface. */
export interface Weather {
  sun: THREE.Vector3; // direction to the light, scene axes
  light: [number, number, number]; // linear, about 1 for sunlight today
  frost: number; // 0 to 1, seas and air frozen
  scorch: number; // 0 to 1, seas gone
  heat: number; // 0 to 1, the ground itself glows
  dark: number; // 0 to 1, no star shines on it: only starlight, drawn far brighter than it is so that there is something to see
}

const vert = /* glsl */ `
varying vec2 vUv; varying vec3 vN, vP, vL;
void main(){ vUv = uv; vL = normalize(position); vN = normalize(mat3(modelMatrix) * normal); vec4 w = modelMatrix * vec4(position, 1.); vP = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`;

const LAVA = /* glsl */ `${NOISE}
uniform float uHeat, uMolten, uTime;
vec3 lava(vec3 p){ float n = fbm(p * 5. + uTime * .004); float cracks = 1. - smoothstep(0., .09, abs(n - .47)); float pools = smoothstep(.5, .62, fbm(p * 2.6 + 4.));
  float h = clamp(max(uHeat, uMolten), 0., 1.); float g = mix(cracks * .8, 1., smoothstep(.35, 1., h) * (.35 + .65 * pools)) * smoothstep(0., .25, h);
  return mix(vec3(1.4, .16, .02), vec3(3.4, 1.5, .42), pools * h) * g; }`;

/** Light from the whole sky and none from a star, a little stronger from above. */
const DARK = /* glsl */ `uniform float uDark; vec3 starlight(vec3 N, vec3 V){ float up = max(dot(N, normalize(V + vec3(.35, 1.1, 0.))), 0.); return vec3(.62, .78, 1.12) * uDark * (.035 + .15 * up * up); }`;

const plainFrag = /* glsl */ `${LAVA}
${DARK}
uniform sampler2D uMap; uniform vec3 uSun, uLight, uTint, uRim, uRingN, uCentre; uniform float uOpacity, uRimAmt, uRing, uR;
varying vec2 vUv; varying vec3 vN, vP, vL;
void main(){
  vec3 N = normalize(vN), V = normalize(-vP); float d = dot(N, uSun); float lit = smoothstep(-.06, 1., d);
  vec3 c = texture2D(uMap, vUv).rgb * uTint;
  if (uRing > .01) { vec3 rel = vP - uCentre; float dn = dot(uSun, uRingN); float t = -dot(rel, uRingN) / (abs(dn) < 1e-4 ? 1e-4 : dn);
    if (t > 0.) { float r = length(rel + uSun * t) / uR; lit *= 1. - .6 * uRing * smoothstep(1.28, 1.58, r) * (1. - smoothstep(2.28, 2.35, r)); } }
  vec3 col = c * uLight * lit * 1.5 + c * .006;
  col += uRim * pow(1. - max(dot(N, V), 0.), 3.) * uRimAmt * smoothstep(-.2, .6, d) * uLight;
  col += c * starlight(N, V) + lava(vL);
  gl_FragColor = vec4(col, uOpacity); }`;

const earthFrag = /* glsl */ `${LAVA}
${DARK}
uniform sampler2D uDay, uNight, uClouds; uniform vec3 uSun, uLight; uniform float uOpacity, uFrost, uScorch, uLife;
varying vec2 vUv; varying vec3 vN, vP, vL;
void main(){
  vec3 N = normalize(vN), V = normalize(-vP); float d = dot(N, uSun); float day = smoothstep(-.1, .35, d) * (1. - uDark);
  vec3 g = texture2D(uDay, vUv).rgb; vec3 nite = texture2D(uNight, vUv).rgb; float cl = texture2D(uClouds, vec2(vUv.x + uTime * .0004, vUv.y)).r;
  float sea = smoothstep(.02, .16, g.b - g.r * .9); float rough = fbm(vL * 9.);
  // Frozen: the sea turns to cracked white ice, snow over the land. Scorched: sea beds of salt, bare brown rock.
  vec3 ice = mix(vec3(.62, .74, .86), vec3(.92, .95, .98), rough) * (1. - .35 * smoothstep(.04, .0, abs(fbm(vL * 14. + 3.) - .48)));
  float frozen = smoothstep(0., 1., uFrost * 1.6 - (1. - abs(vL.y)) * .6);
  g = mix(g, ice, frozen * .96);
  vec3 dry = mix(vec3(.3, .16, .09), vec3(.5, .39, .29), sea * (.4 + .6 * rough)) * (.45 + .75 * rough);
  g = mix(g, dry, uScorch); sea *= (1. - uScorch) * (1. - frozen);
  cl *= (1. - frozen * .8) * (1. - smoothstep(.55, 1., uScorch)); cl = mix(cl, clamp(cl + .55 * fbm(vL * 4. + uTime * .01), 0., 1.), smoothstep(.05, .4, uScorch) * (1. - smoothstep(.55, .9, uScorch)));
  float spec = pow(max(dot(N, normalize(uSun + V)), 0.), 60.) * sea * (1. - cl);
  vec3 dayC = mix(g * 1.25, vec3(.95, .97, 1.), cl * .85) * (.1 + 1.25 * max(d, 0.)) * uLight + uLight * vec3(1., .86, .66) * spec * .7;
  float dusk = smoothstep(-.16, .02, d) * (1. - smoothstep(.02, .3, d)); dayC += vec3(.75, .28, .1) * dusk * .18 * uLight;
  vec3 niteC = nite * nite * vec3(1.7, 1.25, .75) * (1. - cl * .6) * uLife + g * vec3(.006, .01, .02) + cl * vec3(.004, .007, .013);
  niteC += mix(g, vec3(.95, .97, 1.), cl * .85) * starlight(N, V);
  vec3 col = mix(niteC, dayC, day);
  float graze = 1. - max(dot(N, V), 0.); vec3 air = mix(vec3(.95, .36, .13), mix(vec3(.22, .5, 1.), vec3(.8, .55, .35), uScorch), smoothstep(-.06, .16, d));
  col += air * pow(graze, 2.6) * smoothstep(-.25, .5, d) * .85 * uLight * (1. - .75 * uFrost) * (1. - smoothstep(.6, 1., uScorch));
  col = mix(col, col * .5, clamp(uHeat, 0., 1.)) + lava(vL);
  gl_FragColor = vec4(col, uOpacity); }`;

const airFrag = /* glsl */ `
uniform vec3 uSun, uCentre, uLight; uniform float uOpacity, uGround, uFrost, uScorch;
varying vec3 vP;
void main(){ vec3 D = normalize(vP), O = -uCentre; float along = -dot(O, D); if (along < 0.) discard;
  vec3 P = O + D * along; float r = length(P); float h = (r - uGround) / uGround; float mu = dot(P / r, uSun);
  float thin = exp(-max(h, 0.) / .0075), wide = exp(-max(h, 0.) / .02); float lit = smoothstep(-.3, .12, mu);
  vec3 low = mix(vec3(.75, .16, .05), vec3(1., .62, .3), smoothstep(-.2, .05, mu));
  vec3 blue = mix(vec3(.42, .68, 1.), vec3(.95, .7, .45), uScorch);
  vec3 c = mix(low, blue, smoothstep(-.05, .22, mu)) * thin * 1.1 + vec3(.06, .26, .95) * wide * .7 * (1. - uScorch);
  float a = lit * step(0., h + .004) * smoothstep(.055, .035, h) * (1. - .8 * uFrost) * (1. - smoothstep(.6, 1., uScorch));
  gl_FragColor = vec4(c * a * uOpacity * uLight, a * uOpacity); }`;

/** From where to where the picture of Saturn's ring reaches, in Saturn's radii: found by laying it over what Cassini measured (69,350 to 141,030 km). */
export const RING_MAP = [1.19093, 2.42187] as const;
const ringFrag = /* glsl */ `
uniform sampler2D uMap; uniform float uOpacity, uR, uSheet; uniform vec3 uSun, uLight, uCentre; varying vec3 vP, vL2;
void main(){ float r = length(vL2.xz); float u = (r - ${RING_MAP[0]}) / ${(RING_MAP[1] - RING_MAP[0]).toFixed(5)}; if (u < 0. || u > 1.) discard; vec4 t = texture2D(uMap, vec2(u, .5));
  vec3 rel = vP - uCentre; float along = dot(rel, uSun); float off = length(rel - uSun * along); float sh = along < 0. ? smoothstep(uR * .96, uR * 1.04, off) : 1.;
  gl_FragColor = vec4(t.rgb * 1.35 * uLight * (.03 + .97 * sh), t.a * uOpacity * uSheet); }`;

const SPIN: Record<string, number> = { earth: 0.05, sea: 0.04, jupiter: 0.09, saturn: 0.085, mars: 0.045, venus: -0.004, mercury: 0.004, uranus: 0.07, neptune: 0.07, moon: 0 };
const TILT: Record<string, [number, number, number]> = { saturn: [0.0855, 0.8825, -0.4624], uranus: [-0.21, -0.14, 0.97], earth: [0, 0.917, -0.398], mars: [0.446, 0.893, 0.055], jupiter: [-0.015, 0.999, -0.035] };
const TINT: Record<string, [string, number, number, number]> = {
  pluto: ['moon', 1.15, 0.95, 0.78], io: ['moon', 1.5, 1.25, 0.55], europa: ['moon', 1.5, 1.42, 1.3], ganymede: ['moon', 0.95, 0.88, 0.8], callisto: ['moon', 0.62, 0.56, 0.5], titan: ['venus', 1.05, 0.72, 0.32],
};
/** One colour everywhere, as a picture. */
const flat = (r: number, g: number, b: number): THREE.Texture => { const t = new THREE.DataTexture(new Uint8Array([r, g, b, 255]), 1, 1); t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; return t; };
const sphere = new THREE.SphereGeometry(1, 96, 64);
const fine = new THREE.SphereGeometry(1, 192, 128);
const tmp = new THREE.Vector3();

export class PlanetView {
  readonly group = new THREE.Group();
  private readonly u: Record<string, THREE.IUniform>;
  private readonly mats: THREE.ShaderMaterial[] = [];
  private readonly ball: THREE.Mesh;
  private readonly look: string;
  private readonly sheet = { value: 1 }; private readonly shade = { value: 0 };
  private ring: THREE.Mesh | null = null;

  constructor(body: Body, big: boolean) {
    this.look = body.look ?? 'moon';
    const u: Record<string, THREE.IUniform> = {
      uSun: { value: new THREE.Vector3(1, 0, 0) }, uLight: { value: new THREE.Vector3(1, 1, 1) }, uDark: { value: 0 }, uOpacity: { value: 1 }, uCentre: { value: new THREE.Vector3() }, uR: { value: 1 }, uGround: { value: 1 },
      uTime: { value: 0 }, uHeat: { value: 0 }, uMolten: { value: 0 }, uFrost: { value: 0 }, uScorch: { value: 0 }, uLife: { value: 1 },
    };
    this.u = u;
    const mat = (frag: string, extra: Record<string, THREE.IUniform>, more: THREE.ShaderMaterialParameters = {}): THREE.ShaderMaterial => {
      const m = new THREE.ShaderMaterial({ vertexShader: vert, fragmentShader: frag, uniforms: { ...u, ...extra }, transparent: true, ...more });
      this.mats.push(m);
      return m;
    };
    const tilt = TILT[this.look];
    if (tilt) this.group.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), tmp.set(...tilt).normalize());
    if (this.look === 'earth' || this.look === 'sea') { // 'sea': an invented world under one ocean, with clouds, and nobody's lights at night
      const sea = this.look === 'sea', own = { uDay: { value: sea ? flat(6, 34, 74) : tex('earth-day-2k') }, uNight: { value: sea ? flat(0, 0, 0) : tex('earth-night-2k') }, uClouds: { value: tex('earth-clouds', false) } };
      if (big) { if (!sea) sharpen(own.uDay, 'earth-day-4k', true); sharpen(own.uClouds, 'earth-clouds-4k', false); }
      if (!sea) sharpen(own.uNight, 'earth-night-4k', true);
      this.ball = new THREE.Mesh(fine, mat(earthFrag, own));
      const air = new THREE.Mesh(fine, mat(airFrag, {}, { depthWrite: false, side: THREE.BackSide, blending: THREE.AdditiveBlending }));
      air.scale.setScalar(1.06);
      this.group.add(this.ball, air);
    } else {
      const [pic, r, g, b] = TINT[this.look] ?? [this.look, 1, 1, 1];
      const airy = ['venus', 'jupiter', 'saturn', 'uranus', 'neptune', 'titan', 'mars'].includes(this.look);
      const ringN = new THREE.Vector3(...(tilt ?? [0, 1, 0])).normalize();
      this.ball = new THREE.Mesh(sphere, mat(plainFrag, {
        uMap: { value: tex(pic) }, uTint: { value: new THREE.Vector3(r, g, b) }, uRim: { value: new THREE.Color(body.color) }, uRimAmt: { value: airy ? 0.35 : 0 },
        uRing: this.shade, uRingN: { value: ringN },
      }));
      this.group.add(this.ball);
      if (this.look === 'saturn') {
        const ring = new THREE.Mesh(new THREE.RingGeometry(RING_MAP[0], RING_MAP[1], 160, 1).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
          uniforms: { ...u, uMap: { value: tex('saturn-ring') }, uSheet: this.sheet }, transparent: true, depthWrite: false, side: THREE.DoubleSide, fragmentShader: ringFrag,
          vertexShader: `varying vec3 vP, vL2; void main(){ vL2 = position; vec4 w = modelMatrix * vec4(position, 1.); vP = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
        }));
        this.mats.push(ring.material as THREE.ShaderMaterial);
        this.ring = ring;
        this.group.add(ring);
      }
    }
    this.group.traverse((o) => { o.frustumCulled = false; });
  }

  /** `radius` in scene units, already enlarged when the body is far away. */
  update(b: Body, spot: Spot, radius: number, w: Weather, opacity: number, f: Frame, turn: number): void {
    this.group.visible = opacity > 0.01;
    if (!this.group.visible) return;
    this.group.position.copy(spot.pos);
    this.group.scale.setScalar(radius);
    this.ball.rotation.y = f.time * (SPIN[this.look] ?? 0.02) + turn;
    const u = this.u;
    u.uSun.value.copy(w.sun); u.uLight.value.set(...w.light); u.uDark.value = w.dark; u.uOpacity.value = opacity; u.uCentre.value.copy(spot.pos); u.uR.value = radius; u.uGround.value = radius;
    u.uTime.value = f.time; u.uHeat.value = w.heat; u.uMolten.value = b.molten ?? 0; u.uFrost.value = w.frost; u.uScorch.value = w.scorch;
    u.uLife.value = Math.max(0, 1 - 3 * Math.max(w.frost - 0.3, w.scorch, w.heat, b.molten ?? 0));
  }

  /** How much of Saturn's ring is drawn as a plain sheet, and how much of it is still there to throw a shadow, 0 to 1. It keeps its width when somebody changes the globe; as a mark, `grown` times too large, it goes with the globe. */
  sheetOf(part: number, left: number, b: Body, grown: number): void { if (!this.ring) return; const own = SATURN.km / AU_KM / b.r; this.sheet.value = part; this.shade.value += (left - this.shade.value) * 0.1; this.ring.visible = part > 0.01; this.ring.scale.setScalar(Math.max(Math.min(1, own), own / grown)); }
  order(n: number): void { this.group.traverse((o) => { o.renderOrder = n; }); }
  /** How the globe is turned now. */
  facing(): THREE.Quaternion { this.group.updateWorldMatrix(true, true); return this.ball.getWorldQuaternion(new THREE.Quaternion()); }
  dispose(): void { for (const m of this.mats) m.dispose(); }
}
