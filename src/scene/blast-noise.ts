// The two blocks of noise that the gas of a dead star is drawn from. The graphics card works them out once, a few
// slices a frame, so the page never stops for it. Both repeat in all three directions.
//   soft (128 cubed, 96 on phones): slow fields without fine detail, read once at every step along a line of sight.
//     (Far more cells than its slow shapes need: with fewer, the creases between cells show when you stand inside the gas.)
//                     r, g: two fields whose level surfaces are the sheets of gas; b: heaps and clouds; a: a wide slow field.
//   fine (128 cubed, 96 on phones): the detail, read only where there is gas.
//                     r: knots; g: distance to the nearest wall of a foam of bent cells (a cut through it is a net of threads);
//                     b: wisps, the ridges of a bent field; a: cloud detail over several sizes.
// Sources for the ideas are listed in docs/credits-starlook.md.
import * as THREE from 'three';

const VERT = /* glsl */ `void main(){ gl_Position = vec4(position.xy, 0., 1.); }`;

const LIB = /* glsl */ `
precision highp float;
precision highp int;
uniform float uZ; // depth of this slice, 0 to 1
uniform float uN; // texels along an edge
uint mixb(uint x){ x ^= x >> 16; x *= 0x7feb352du; x ^= x >> 15; x *= 0x846ca68bu; x ^= x >> 16; return x; }
uint cellh(ivec3 c, int per, uint seed){ ivec3 m = ((c % per) + per) % per; return mixb(uint(m.x) + mixb(uint(m.y) + mixb(uint(m.z) + seed))); }
vec3 rnd(uint h){ return vec3(float(h & 1023u), float((h >> 10) & 1023u), float((h >> 20) & 1023u)) / 1023.; }
// smooth noise from random slopes on a grid that repeats after per cells
float gn(vec3 x, int per, uint seed){
  vec3 i = floor(x), f = x - i, w = f * f * f * (f * (f * 6. - 15.) + 10.); ivec3 c = ivec3(i);
  float v[8];
  for (int k = 0; k < 8; k++) { ivec3 o = ivec3(k & 1, (k >> 1) & 1, k >> 2); v[k] = dot(rnd(cellh(c + o, per, seed)) * 2. - 1., f - vec3(o)); }
  return mix(mix(mix(v[0], v[1], w.x), mix(v[2], v[3], w.x), w.y), mix(mix(v[4], v[5], w.x), mix(v[6], v[7], w.x), w.y), w.z);
}
vec3 gn3(vec3 x, int per, uint seed){ return vec3(gn(x, per, seed), gn(x + .37, per, seed + 101u), gn(x + .71, per, seed + 202u)); }
// distances to the three nearest cell centres of a grid of cells that repeats after per cells
vec3 cells(vec3 x, int per, uint seed){
  vec3 i = floor(x), f = x - i; ivec3 c = ivec3(i); vec3 d = vec3(9.);
  for (int z = -1; z <= 1; z++) for (int y = -1; y <= 1; y++) for (int q = -1; q <= 1; q++) {
    ivec3 o = ivec3(q, y, z); vec3 r = vec3(o) + .08 + .84 * rnd(cellh(c + o, per, seed)) - f; float e = dot(r, r);
    if (e < d.x) d = vec3(e, d.xy); else if (e < d.y) d.yz = vec2(e, d.y); else if (e < d.z) d.z = e;
  }
  return sqrt(d);
}
`;

const SOFT = LIB + /* glsl */ `
void main(){
  vec3 x = vec3(gl_FragCoord.xy / uN, uZ);
  vec3 y = x + .2 * gn3(x * 2., 2, 11u);
  float r = gn(y * 3., 3, 21u) + .42 * gn(y * 6. + .3, 6, 22u);
  float g = gn(y * 4. + .5, 4, 31u) + .4 * gn(y * 7. + .1, 7, 32u);
  float b = gn(y * 4., 4, 41u) + .55 * gn(y * 8., 8, 42u) + .28 * gn(x * 16., 16, 43u);
  float a = gn(x * 2. + .25, 2, 51u) + .5 * gn(y * 4. + .6, 4, 52u);
  gl_FragColor = clamp(.5 + vec4(r * .62, g * .66, b * .6, a * .6), 0., 1.);
}`;

const FINE = LIB + /* glsl */ `
void main(){
  vec3 x = vec3(gl_FragCoord.xy / uN, uZ);
  vec3 w1 = gn3(x * 4., 4, 61u), w2 = gn3(x * 9., 9, 64u);
  vec3 y = x + .075 * w1 + .028 * w2;
  // knots: a few large, many small
  vec3 k1 = cells(y * 8., 8, 71u), k2 = cells(x * 17. + .5, 17, 72u);
  float knots = max(max(1. - k1.x * 2.6, 0.), .8 * max(1. - k2.x * 2.9, 0.));
  // a foam of bent cells of two sizes: 0 on a wall. The small walls are thinner and are missing in places.
  vec3 c1 = cells(y * 6., 6, 81u), c2 = cells(y * 13. + .3, 13, 82u);
  float gone = smoothstep(-.08, .12, gn(x * 5. + .2, 5, 83u));
  float web = min((c1.y - c1.x) * 2.1, (c2.y - c2.x) * 2.5 + .1 + .5 * gone);
  // wisps: ridges of a bent field, over three sizes
  vec3 z = x + .11 * w1 + .05 * w2;
  float n1 = gn(z * 7., 7, 91u), n2 = gn(z * 15. + .4, 15, 92u), n3 = gn(z * 31. + .7, 31, 93u);
  float r1 = 1. - min(abs(n1) * 3.2, 1.), r2 = 1. - min(abs(n2) * 3.2, 1.), r3 = 1. - min(abs(n3) * 3.4, 1.);
  float wisps = r1 * r1 * .55 + r2 * r2 * (.2 + .5 * r1) * .5 + r3 * r3 * (.15 + .6 * r2) * .3;
  // cloud detail
  float cloud = gn(x * 6., 6, 95u) + .5 * gn(y * 12., 12, 96u) + .27 * gn(y * 24., 24, 97u) + .14 * gn(x * 48., 48, 98u);
  gl_FragColor = clamp(vec4(knots, web, wisps, .5 + cloud * .58), 0., 1.);
}`;

export interface BlastNoise { soft: THREE.Data3DTexture; fine: THREE.Data3DTexture; ready: boolean; bake(renderer: THREE.WebGLRenderer): void }

function target(n: number): THREE.WebGL3DRenderTarget {
  const t = new THREE.WebGL3DRenderTarget(n, n, n, { depthBuffer: false });
  const x = t.texture;
  x.format = THREE.RGBAFormat; x.type = THREE.UnsignedByteType; x.colorSpace = THREE.NoColorSpace;
  x.wrapS = x.wrapT = x.wrapR = THREE.RepeatWrapping;
  x.minFilter = THREE.LinearMipmapLinearFilter; x.magFilter = THREE.LinearFilter;
  x.generateMipmaps = true; x.mipmapsAutoUpdate = false;
  return t;
}

const made = new Map<boolean, BlastNoise>();

/** The blocks for this size of machine. Call bake once a frame until ready is true; before that the blocks are empty. */
export function blastNoise(big: boolean): BlastNoise {
  const had = made.get(big); if (had) return had;
  const jobs = [{ rt: target(big ? 128 : 96), frag: SOFT, per: 16 }, { rt: target(big ? 128 : 96), frag: FINE, per: big ? 8 : 12 }];
  const scene = new THREE.Scene(), cam = new THREE.Camera();
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
  const mats = jobs.map((j) => new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: j.frag, uniforms: { uZ: { value: 0 }, uN: { value: j.rt.width } }, depthTest: false, depthWrite: false, blending: THREE.NoBlending }));
  const mesh = new THREE.Mesh(geo, mats[0]); mesh.frustumCulled = false; scene.add(mesh);
  let job = 0, slice = 0;
  const was = new THREE.Color();
  const noise: BlastNoise = {
    soft: jobs[0].rt.texture, fine: jobs[1].rt.texture, ready: false,
    bake(renderer) {
      if (noise.ready) return;
      const to = renderer.getRenderTarget(), cube = renderer.getActiveCubeFace(), level = renderer.getActiveMipmapLevel();
      const alpha = renderer.getClearAlpha(), auto = renderer.autoClear, xr = renderer.xr.enabled, tone = renderer.toneMapping; renderer.getClearColor(was);
      renderer.xr.enabled = false; renderer.autoClear = false; renderer.toneMapping = THREE.NoToneMapping;
      for (let n = 0; n < jobs[job].per && job < jobs.length; n++) {
        const j = jobs[job], N = j.rt.width, m = mats[job];
        mesh.material = m; m.uniforms.uZ.value = (slice + 0.5) / N;
        // the smaller copies of the block are made once, after its last slice
        if (slice === N - 1) j.rt.texture.mipmapsAutoUpdate = true;
        renderer.setRenderTarget(j.rt, slice); renderer.render(scene, cam);
        if (++slice === N) { j.rt.texture.mipmapsAutoUpdate = false; slice = 0; job++; if (job === jobs.length) break; }
      }
      renderer.setRenderTarget(to, cube, level); renderer.setClearColor(was, alpha); renderer.autoClear = auto; renderer.xr.enabled = xr; renderer.toneMapping = tone;
      if (job === jobs.length) { noise.ready = true; geo.dispose(); for (const m of mats) m.dispose(); }
    },
  };
  made.set(big, noise);
  return noise;
}
