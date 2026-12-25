// The real night sky: every star the eye can see, in its true place, and the Milky Way behind them.
// Adapted from an earlier project by the same author. Data and pictures: docs/credits-hole.md.
import * as THREE from 'three';
import { NOISE } from './noise';
import type { Frame } from '../types';

type P = [number, number, number];
/** Ecliptic (z north) to the scene, where y is up. */
const toScene = (p: P): P => [p[0], p[2], -p[1]];
const EPS = (23.4392911 * Math.PI) / 180;
/** Right ascension and declination (J2000, degrees) to a direction in the scene. */
export function fromRaDec(ra: number, dec: number): THREE.Vector3 {
  const a = (ra * Math.PI) / 180, d = (dec * Math.PI) / 180, x = Math.cos(d) * Math.cos(a), y = Math.cos(d) * Math.sin(a), z = Math.sin(d);
  return new THREE.Vector3(...toScene([x, y * Math.cos(EPS) + z * Math.sin(EPS), -y * Math.sin(EPS) + z * Math.cos(EPS)]));
}
export const GALACTIC_CENTRE = fromRaDec(266.4051, -28.9362).normalize();
export const GALACTIC_NORTH = fromRaDec(192.8595, 27.1283).normalize();

/** B-V colour index to a gentle star colour (linear). */
const STOPS: [number, THREE.Color][] = ([[-0.3, '#a3beff'], [0, '#cbdaff'], [0.4, '#fff8f0'], [0.8, '#ffe2b8'], [1.3, '#ffc186'], [2, '#ff9c5c']] as [number, string][]).map(([b, c]) => [b, new THREE.Color(c)]);
export function tint(ci: number): THREE.Color {
  for (let i = 1; i < STOPS.length; i++) if (ci <= STOPS[i][0]) return STOPS[i - 1][1].clone().lerp(STOPS[i][1], Math.max(0, (ci - STOPS[i - 1][0]) / (STOPS[i][0] - STOPS[i - 1][0])));
  return STOPS[STOPS.length - 1][1];
}

/** What a black hole needs besides the cube: the stars themselves, so that it can bend them one by one. In cube.userData. */
export interface SkyExtra { stars: THREE.BufferGeometry[]; dim: number }

export class Sky {
  readonly group = new THREE.Group();
  /** The Milky Way with its unresolved star dust, linear light. The catalogue stars are not in it: see SkyExtra. */
  readonly cube: THREE.CubeTexture;
  readonly ready: Promise<void>;
  private readonly target: THREE.WebGLCubeRenderTarget;
  private readonly bakeMat: THREE.ShaderMaterial;
  private readonly band: THREE.ShaderMaterial;
  private readonly stars: THREE.ShaderMaterial;
  private readonly extra: SkyExtra = { stars: [], dim: 1 };
  private readonly quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
  private readonly bakeScene = new THREE.Scene();
  private readonly bakeCamera = new THREE.Camera();
  private face = 6; // the next side of the cube to draw; 6 = done

  constructor(big: boolean) {
    const x = GALACTIC_CENTRE, z = GALACTIC_NORTH, y = new THREE.Vector3().crossVectors(z, x).normalize();
    const size = big ? 2048 : 1024;
    this.target = new THREE.WebGLCubeRenderTarget(size, { format: THREE.RGBFormat, type: THREE.UnsignedInt101111Type, depthBuffer: false, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false });
    this.cube = this.target.texture as THREE.CubeTexture;
    this.cube.userData = this.extra as unknown as Record<string, unknown>;
    this.bakeMat = new THREE.ShaderMaterial({
      depthTest: false, depthWrite: false,
      uniforms: { uMap: { value: null }, uX: { value: x }, uY: { value: y }, uZ: { value: z }, uFace: { value: 0 }, uSize: { value: size } },
      vertexShader: `varying vec2 vP; void main(){ vP = position.xy; gl_Position = vec4(position.xy, 0., 1.); }`,
      fragmentShader: /* glsl */ `${NOISE} uniform sampler2D uMap; uniform vec3 uX, uY, uZ; uniform int uFace; uniform float uSize; varying vec2 vP;
        vec3 way(vec2 p){ return uFace == 0 ? vec3(1., -p.y, -p.x) : uFace == 1 ? vec3(-1., -p.y, p.x) : uFace == 2 ? vec3(p.x, 1., p.y) : uFace == 3 ? vec3(p.x, -1., -p.y) : uFace == 4 ? vec3(p.x, -p.y, 1.) : vec3(-p.x, -p.y, -1.); }
        void main(){
          vec3 w = normalize(way(vP)), d = vec3(dot(w, uX), dot(w, uY), dot(w, uZ));
          float l = atan(d.y, d.x), b = asin(clamp(d.z, -1., 1.));
          // The picture is stored with galactic south at the top, brighter than life, and soft. Real dust is sharper than that:
          // its lanes are added from noise that follows the picture, so the shape is real and the fine grain is not.
          vec3 c = textureLod(uMap, vec2(.5 - l / 6.2831853, .5 - b / 3.14159265), 0.).rgb * .8;
          vec3 warp = vec3(fbm(d * 5.), fbm(d * 5. + 9.), fbm(d * 5. + 17.)) - .5;
          float cloud = fbm(d * 9. + warp) * .72 + fbm(d * 27. + warp * 3.) * .32 + fbm(d * 90.) * .16;
          c *= .32 + 2.5 * cloud * cloud;
          float lane = exp(-b * b * 70.) * smoothstep(.44, .7, fbm(d * vec3(6., 6., 15.) + warp * 2.6 + 3.)) + .5 * exp(-b * b * 40.) * smoothstep(.5, .74, fbm(d * 24. + warp * 5.));
          c *= 1. - .82 * min(lane, 1.);
          float much = dot(c, vec3(.3, .5, .2));
          c = mix(c, much * vec3(1.32, 1.02, .74), .55 * exp(-l * l * 2.6 - b * b * 22.)); // the old yellow stars toward the centre
          // Star dust: the Milky Way is made of stars too faint to see one by one
          vec2 g = gl_FragCoord.xy + float(uFace) * 4099.; float h = h31(vec3(floor(g), 3.)), k = h31(vec3(floor(g), 11.));
          float dust = pow(h, 14.) * 5. + pow(h, 160.) * 22.;
          c = c * .82 + c * dust * mix(vec3(.75, .9, 1.25), vec3(1.25, .95, .7), k) * .42;
          c = c * vec3(1.05, .97, 1.) + vec3(.0013, .0016, .003);
          gl_FragColor = vec4(c * (1. + (h31(vec3(g, 1.)) - .5) * .05), 1.); }`,
    });
    this.quad.material = this.bakeMat; this.quad.frustumCulled = false; this.bakeScene.add(this.quad);
    this.band = new THREE.ShaderMaterial({
      side: THREE.DoubleSide, depthWrite: false, depthTest: false, transparent: true,
      uniforms: { uSky: { value: this.cube }, uDim: { value: 0 } },
      vertexShader: `varying vec3 vD; void main(){ vec3 e = vec3((position.x + projectionMatrix[2][0]) / projectionMatrix[0][0], (position.y + projectionMatrix[2][1]) / projectionMatrix[1][1], -1.); vD = e * mat3(viewMatrix); gl_Position = vec4(position.xy, 0., 1.); }`,
      fragmentShader: `uniform samplerCube uSky; uniform float uDim; varying vec3 vD; void main(){ gl_FragColor = vec4(texture(uSky, vD).rgb * uDim, 1.); }`,
    });
    const sheet = new THREE.Mesh(this.quad.geometry, this.band); sheet.frustumCulled = false; sheet.renderOrder = -10; this.group.add(sheet);
    // Size and light are the same formulas as in scene/hole.ts, so a star does not change when a hole takes over drawing it.
    this.stars = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, depthTest: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
      uniforms: { uDpr: { value: 1 }, uDim: { value: 1 } },
      vertexShader: `attribute vec3 aCol; attribute float aMag; uniform float uDpr, uDim; varying vec3 vC;
        void main(){ vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.); gl_Position = p.xyww;
          float f = pow(10., -.4 * (aMag - 1.)) * uDim; gl_PointSize = min(1.5 + 3.4 * pow(f, .34), 22.) * uDpr;
          vC = aCol * 1.25 * min(.95 * pow(f, .38) + .16 * smoothstep(0., .004, f), 3.); }`,
      fragmentShader: `varying vec3 vC; void main(){ float r = length(gl_PointCoord - .5) * 2.; gl_FragColor = vec4(vC * exp(-r * r * 4.2) * smoothstep(1., .7, r), 1.); }`,
    });
    this.ready = this.load(big);
    this.ready.catch(() => undefined);
  }

  private async load(big: boolean): Promise<void> {
    const get = async (url: string): Promise<ArrayBuffer> => { const r = await fetch(url); if (!r.ok) throw new Error(`${url}: ${r.status}`); return r.arrayBuffer(); };
    const picture = new THREE.TextureLoader().loadAsync(`/tex/${big ? 'milkyway' : 'milkyway-1k'}.webp`).then((t) => { t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; this.bakeMat.uniforms.uMap.value = t; this.face = 0; });
    const bright = get('/data/stars.bin').then((b) => this.points(b));
    void bright.then(() => get('/data/stars-faint.bin')).then((b) => this.points(b)).catch(() => undefined);
    await Promise.all([picture, bright]);
  }

  private points(bin: ArrayBuffer): void {
    const d = new Int16Array(bin), n = Math.floor(d.length / 5), pos = new Float32Array(n * 3), col = new Float32Array(n * 3), mag = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      pos.set(toScene([d[i * 5] / 32767, d[i * 5 + 1] / 32767, d[i * 5 + 2] / 32767]), i * 3);
      mag[i] = d[i * 5 + 3] / 1000; const c = tint(d[i * 5 + 4] / 1000); col.set([c.r, c.g, c.b], i * 3);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('aCol', new THREE.BufferAttribute(col, 3)); g.setAttribute('aMag', new THREE.BufferAttribute(mag, 1));
    const p = new THREE.Points(g, this.stars); p.frustumCulled = false; p.renderOrder = -9;
    this.group.add(p); this.extra.stars.push(g);
  }

  /** After a phone took back its graphics memory: draw the cube again. */
  again(): void { if (this.bakeMat.uniforms.uMap.value) this.face = 0; }

  /** Call every frame. Draws one side of the cube per call once the picture has arrived, then costs nothing. */
  bake(renderer: THREE.WebGLRenderer): void {
    if (this.face > 5) return;
    const before = renderer.getRenderTarget();
    this.bakeMat.uniforms.uFace.value = this.face;
    this.cube.generateMipmaps = this.face === 5;
    renderer.setRenderTarget(this.target, this.face); renderer.render(this.bakeScene, this.bakeCamera); renderer.setRenderTarget(before);
    this.face++;
  }

  /** `dim`: 1 = the full sky, 0 = black. */
  update(f: Frame, dim: number): void {
    const u = this.band.uniforms.uDim;
    u.value = this.face > 5 && this.bakeMat.uniforms.uMap.value ? Math.min(dim, u.value + f.dt * 1.5) : 0; // comes up softly once drawn
    this.extra.dim = u.value; this.stars.uniforms.uDim.value = dim; this.stars.uniforms.uDpr.value = f.dpr;
  }
}
