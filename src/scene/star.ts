// A star drawn from its numbers. One quad per star: the fragment shader finds where each ray meets the ball and paints the
// boiling surface, the edge, the arches, the corona, the wind and the glare in one go. Nothing here is a texture of the Sun:
// everything comes from one small tileable 3D noise block (made once, below) and the star's state.
// Sources for the numbers and the ideas are listed in docs/credits-starlook.md.
import * as THREE from 'three';
import { SUN_R, type Frame, type Spot, type StarState } from '../types';

// ------------------------------------------------------------------------------------------------ shared noise block
const NOISE_N = 64;
const NOISE_CELLS = 6; // cells along one edge of the block
let block: THREE.Data3DTexture | null = null;

function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

/** Gradient noise that repeats after `period` cells, three octaves, written into `out` (added). */
function gradient(out: Float32Array, N: number, period: number, seed: number, gain: number): void {
  const r = rng(seed); const P = period; const g = new Float32Array(P * P * P * 3);
  for (let i = 0; i < P * P * P; i++) { const z = r() * 2 - 1; const a = r() * Math.PI * 2; const s = Math.sqrt(1 - z * z); g[i * 3] = s * Math.cos(a); g[i * 3 + 1] = s * Math.sin(a); g[i * 3 + 2] = z; }
  const fade = new Float32Array(N); const cell = new Int32Array(N); const fr = new Float32Array(N);
  for (let i = 0; i < N; i++) { const x = ((i + 0.5) / N) * P; cell[i] = Math.floor(x); const f = x - cell[i]; fr[i] = f; fade[i] = f * f * f * (f * (f * 6 - 15) + 10); }
  let o = 0;
  for (let z = 0; z < N; z++) {
    const z0 = cell[z], z1 = (z0 + 1) % P, fz = fr[z], wz = fade[z];
    for (let y = 0; y < N; y++) {
      const y0 = cell[y], y1 = (y0 + 1) % P, fy = fr[y], wy = fade[y];
      for (let x = 0; x < N; x++) {
        const x0 = cell[x], x1 = (x0 + 1) % P, fx = fr[x], wx = fade[x];
        const d = (ix: number, iy: number, iz: number, dx: number, dy: number, dz: number): number => { const k = ((iz * P + iy) * P + ix) * 3; return g[k] * dx + g[k + 1] * dy + g[k + 2] * dz; };
        const a = d(x0, y0, z0, fx, fy, fz), b = d(x1, y0, z0, fx - 1, fy, fz), c = d(x0, y1, z0, fx, fy - 1, fz), e = d(x1, y1, z0, fx - 1, fy - 1, fz);
        const a2 = d(x0, y0, z1, fx, fy, fz - 1), b2 = d(x1, y0, z1, fx - 1, fy, fz - 1), c2 = d(x0, y1, z1, fx, fy - 1, fz - 1), e2 = d(x1, y1, z1, fx - 1, fy - 1, fz - 1);
        const lo = a + (b - a) * wx + (c + (e - c) * wx - a - (b - a) * wx) * wy;
        const hi = a2 + (b2 - a2) * wx + (c2 + (e2 - c2) * wx - a2 - (b2 - a2) * wx) * wy;
        out[o++] += (lo + (hi - lo) * wz) * gain;
      }
    }
  }
}

/** Scales a field to mean 0.5 and a spread (one sigma) of 0.16, as bytes. */
function toBytes(f: Float32Array, data: Uint8Array, ch: number): void {
  let m = 0; for (let i = 0; i < f.length; i++) m += f[i]; m /= f.length;
  let v = 0; for (let i = 0; i < f.length; i++) v += (f[i] - m) ** 2; const s = Math.sqrt(v / f.length) || 1;
  for (let i = 0; i < f.length; i++) data[i * 4 + ch] = Math.max(0, Math.min(255, Math.round((0.5 + ((f[i] - m) / s) * 0.16) * 255)));
}

/** The noise block both views read. r: distance to the nearest cell centre, g: distance to the nearest cell wall,
 *  b and a: two smooth fields (mean 0.5, one sigma 0.16). It repeats in all three directions.
 *  The cells are of unequal size (each centre has its own reach) and their walls are bent, so that a cut through the
 *  block looks like grains, not like tiles. */
export function noiseBlock(): THREE.Data3DTexture {
  if (block) return block;
  const N = NOISE_N, C = NOISE_CELLS, data = new Uint8Array(N * N * N * 4);
  // cell centres, with one ring of copies round the block so that the inner loop needs no wrapping
  const r = rng(7), W = C + 2, pts = new Float32Array(W * W * W * 4), base = new Float32Array(C * C * C * 4);
  for (let i = 0; i < base.length; i++) base[i] = (i & 3) === 3 ? 1 / (0.78 + 0.5 * r() * r()) : 0.04 + 0.92 * r();
  for (let z = 0; z < W; z++) for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
    const k = (((z + C - 1) % C) * C + ((y + C - 1) % C)) * C + ((x + C - 1) % C), o = ((z * W + y) * W + x) * 4;
    pts[o] = x - 1 + base[k * 4]; pts[o + 1] = y - 1 + base[k * 4 + 1]; pts[o + 2] = z - 1 + base[k * 4 + 2]; pts[o + 3] = base[k * 4 + 3];
  }
  // a bend that repeats with the block: whole waves along each edge
  const tau = Math.PI * 2, bend = new Float32Array(N * 3);
  for (let i = 0; i < N; i++) {
    const t = ((i + 0.5) / N) * tau;
    bend[i * 3] = 0.11 * Math.sin(2 * t + 0.7) + 0.06 * Math.sin(5 * t + 2.1); bend[i * 3 + 1] = 0.11 * Math.sin(3 * t + 4.1) + 0.06 * Math.sin(4 * t + 0.3); bend[i * 3 + 2] = 0.1 * Math.sin(2 * t + 2.9) + 0.07 * Math.sin(5 * t + 5.2);
  }
  let o = 0;
  for (let z = 0; z < N; z++) for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    let px = ((x + 0.5) / N) * C + bend[y * 3] + bend[z * 3 + 1], py = ((y + 0.5) / N) * C + bend[z * 3 + 2] + bend[x * 3], pz = ((z + 0.5) / N) * C + bend[x * 3 + 1] + bend[y * 3 + 2];
    px = ((px % C) + C) % C; py = ((py % C) + C) % C; pz = ((pz % C) + C) % C;
    const cx = Math.floor(px), cy = Math.floor(py), cz = Math.floor(pz);
    let f1 = 9, f2 = 9;
    for (let k = cz; k < cz + 3; k++) for (let j = cy; j < cy + 3; j++) {
      let q = ((k * W + j) * W + cx) * 4;
      for (let i = 0; i < 3; i++, q += 4) {
        const dx = pts[q] - px, dy = pts[q + 1] - py, dz = pts[q + 2] - pz, d = Math.sqrt(dx * dx + dy * dy + dz * dz) * pts[q + 3];
        if (d < f1) { f2 = f1; f1 = d; } else if (d < f2) f2 = d;
      }
    }
    data[o] = Math.min(255, (f1 / 0.9) * 255); data[o + 1] = Math.min(255, ((f2 - f1) / 0.62) * 255); o += 4;
  }
  const f = new Float32Array(N * N * N);
  gradient(f, N, 4, 11, 1); gradient(f, N, 8, 12, 0.5); gradient(f, N, 16, 13, 0.27); toBytes(f, data, 2);
  f.fill(0); gradient(f, N, 3, 21, 1); gradient(f, N, 7, 22, 0.52); gradient(f, N, 15, 23, 0.3); toBytes(f, data, 3);
  block = new THREE.Data3DTexture(data, N, N, N);
  block.format = THREE.RGBAFormat; block.type = THREE.UnsignedByteType;
  block.wrapS = block.wrapT = block.wrapR = THREE.RepeatWrapping;
  block.minFilter = THREE.LinearMipmapLinearFilter; block.magFilter = THREE.LinearFilter;
  block.generateMipmaps = true; block.unpackAlignment = 1; block.needsUpdate = true;
  return block;
}

// ------------------------------------------------------------------------------------------------ colour of a hot body
/** Colour of a glowing body at T kelvin, linear sRGB, brightest channel = 1. Planck's law through the CIE 1931 curves
 *  (the fit of Wyman, Sloan and Shirley 2013), summed from 380 to 780 nm. */
export function blackbody(T: number): [number, number, number] {
  const t = Math.max(400, T); let X = 0, Y = 0, Z = 0;
  const lobe = (l: number, mu: number, s1: number, s2: number): number => { const q = (l - mu) / (l < mu ? s1 : s2); return Math.exp(-0.5 * q * q); };
  for (let l = 380; l <= 780; l += 10) {
    const m = l * 1e-9, B = 1 / (m ** 5 * (Math.exp(Math.min(700, 0.014387769 / (m * t))) - 1)) * 1e-30;
    X += B * (1.056 * lobe(l, 599.8, 37.9, 31) + 0.362 * lobe(l, 442, 16, 26.7) - 0.065 * lobe(l, 501.1, 20.4, 26.2));
    Y += B * (0.821 * lobe(l, 568.8, 46.9, 40.5) + 0.286 * lobe(l, 530.9, 16.3, 31.1));
    Z += B * (1.217 * lobe(l, 437, 11.8, 36) + 0.681 * lobe(l, 459, 26, 13.8));
  }
  const r = Math.max(0, 3.2406 * X - 1.5372 * Y - 0.4986 * Z), g = Math.max(0, -0.9689 * X + 1.8758 * Y + 0.0415 * Z), b = Math.max(0, 0.0557 * X - 0.204 * Y + 1.057 * Z);
  const k = Math.max(r, g, b) || 1;
  return [r / k, g / k, b / k];
}

/** How bright a surface at T looks next to the Sun's (green light, Planck's law), squeezed so that a screen can hold it:
 *  about the fourth root. 3000 K gives 0.28, 4000 K 0.54, 10 000 K 1.5, 40 000 K 2.7, 100 000 K 3.5. */
export function glowOf(T: number): number {
  const u = 26160 / Math.max(300, Math.min(T, 2e5)), s = 91.95 / Math.expm1(Math.min(u, 600));
  return Math.pow(s, s < 1 ? 0.3 : 0.22);
}

// ------------------------------------------------------------------------------------------------ the quad
/** A quad that just covers a ball of radius uExt (scene units) round the object's origin; the whole screen when the
 *  camera is inside that ball. vDir is the ray through each pixel, from the camera, in scene axes. */
export const BOUND_VERT = /* glsl */ `
#include <common>
#include <logdepthbuf_pars_vertex>
uniform float uExt;
varying vec3 vDir;
void main(){
  vec3 o = modelMatrix[3].xyz;
  vec3 c = o - cameraPosition;
  float D = length(c);
  vec4 cc = projectionMatrix * viewMatrix * vec4(o, 1.);
  if (D < uExt * 1.03) {
    vec3 e = vec3((position.x + projectionMatrix[2][0]) / projectionMatrix[0][0], (position.y + projectionMatrix[2][1]) / projectionMatrix[1][1], -1.);
    vDir = e * mat3(viewMatrix);
    // at the depth of the centre, so that what stands in front stays in front
    float z = cc.w > 0. ? clamp(cc.z / cc.w, -1., .999999) : .999999;
    gl_Position = vec4(position.xy, z, 1.);
  } else {
    vec3 z = c / D, x = normalize(cross(z, abs(z.y) < .9 ? vec3(0., 1., 0.) : vec3(1., 0., 0.))), y = cross(x, z);
    float h = D * uExt / sqrt(D * D - uExt * uExt);
    vec3 w = c + (x * position.x + y * position.y) * h;
    vDir = w;
    gl_Position = projectionMatrix * viewMatrix * vec4(w + cameraPosition, 1.);
  }
  #ifdef USE_LOGARITHMIC_DEPTH_BUFFER
  vFragDepth = 1. + max(cc.w, 0.); vIsPerspective = 1.;
  #endif
}`;

/** How many active places (spot groups with their arches) a star can show at once. */
const SITES = 6;
const STEP = Math.log2(3.3); // from one size of cells to the next

const FRAG = /* glsl */ `
precision highp float;
precision highp sampler3D;
#include <logdepthbuf_pars_fragment>
uniform sampler3D uN;
uniform vec3 uCn;      // centre of the star from the camera, in star radii
uniform mat3 uRot;     // scene axes to the star's own turning axes
uniform vec3 uCol;     // colour of the surface, brightest channel 1
uniform vec3 uExp;     // how much faster blue falls than red when the gas is cooler
uniform vec3 uRim;     // colour of the thin layer and the arches at the edge
uniform vec3 uGas;     // colour of the wind
uniform vec3 uHalo;    // colour of the light that spills over the edge
uniform float uI0, uPix, uEdge, uSeed, uTime, uSel;
uniform vec4 uGran;    // grains: block lengths per radius of the largest, contrast, clock (0..1), light and shade over wide areas
uniform vec4 uLump;    // ragged outline: size, block lengths per radius of the giant cells, clock, depth of the soft air above the surface
uniform vec4 uSpot;    // 1 = a few giant cells and no grains, (free), slow clock, bright lanes
uniform vec4 uKind;    // red dwarf 0..1, hot star 0..1, log2 of the block points per pixel at which grains look best, (free)
uniform vec4 uAtm;     // thin red layer, arches, corona, corona reach
uniform vec4 uWind;    // strength, clock, 0 dusty and slow .. 1 hot and fast, shells
uniform vec4 uGlare;   // strength, width in star radii, limb darkening, 1 = clean hard ball
uniform vec4 uSite[${SITES}];  // active places: direction on the star, size (radians)
uniform vec4 uSiteK[${SITES}]; // strength 0..1, turn of the pair, flare now, eruption 0..1
uniform vec4 uBeam;    // axis of the two beams (scene axes), strength
varying vec3 vDir;

#define TS ${NOISE_N.toFixed(1)}
#define STEP ${STEP.toFixed(5)}
#ifdef FAST
#define LEVELS 1
#else
#define LEVELS 2
#endif
const mat3 TURN = mat3(.36, .48, -.8, -.8, .6, 0., .48, .64, .6); // keeps the block's own axes away from the star's
vec4 N(vec3 p, float lod){ return textureLod(uN, p, lod); }
float sg(float v){ return (v - .5) * 6.25; } // a smooth field in sigmas
float ign(vec2 p){ return fract(52.9829189 * fract(dot(p, vec2(.06711056, .00583715)))); }
// the block read at a whole level l with rounded steps between its points: no creases when it is blown up very large
vec4 NS(vec3 p, float l){ float s = TS * exp2(-l); p = p * s - .5; vec3 i = floor(p), f = p - i; f = f * f * (3. - 2. * f); return textureLod(uN, (i + f + .5) / s, l); }

// Boiling. The block holds cells in three dimensions and the star's surface is a ball cut through it. Letting that ball
// grow slowly makes every grain open, live and close again in its own place, as real ones do. Grains of many sizes lie
// inside each other (each 3.3 times finer); the two sizes nearest to what the eye reads best are drawn, and they hand
// over to the next as the camera moves or as the ball grows. No size is larger than the star's largest grains (uGran.x).
// A grain is a soft bright heap with a thin, soft, darker lane round it. Sizes much wider than the eye's best are drawn
// as heaps only (light and shade over a group of grains), and the block is read at the level that fits a pixel, so that
// from far away the lanes melt into a fine low texture.
// sel: log2 of the size of a pixel on the surface; squash: extra blur where the surface turns away from us.
float boil(vec3 q, float sel, float squash, vec3 warp, out float lanes){
  float x = 0.; lanes = 0.;
  float base = sel + log2(uGran.x) + uGran.z * STEP; // the largest size, measured against the best size (0 = just right)
  float n = max(ceil((-STEP - base) / STEP + 1e-4), 0.);
  vec3 push = warp;
  for (int k = 0; k < LEVELS; k++) {
    float l = base + n * STEP;
    if (l < STEP) {
      float w = cos(1.5708 * clamp(l / STEP, -1., 1.)); w *= w;
      float f = exp2(l - sel);
      w *= smoothstep(-.35, .12, log2(f / uGran.x));
      if (w > .01) {
        vec4 A = N(q * f + push + uSeed, l + uKind.z + squash + .5);
        float wide = clamp(-l / STEP, 0., 1.); // 1: far wider than the best size
        float lane = 1. - smoothstep(.0, mix(.5, .95, wide), A.g); lane *= sqrt(lane);
        float heap = .4 - A.r;
        float body = smoothstep(.05, .95, A.g); // high in the middle of a grain, most in a wide one
        x += w * ((body - .36) * mix(.6, .2, wide) + heap * mix(.42, .5, wide) - lane * mix(.1, .08, wide) + (A.b - .5) * .45);
        lanes += lane * w * (1. - wide);
        // the wider grains push the finer ones about: their edges bend, no two are alike
        push = warp + vec3(sg(A.b), sg(A.a), sg(A.b) - sg(A.a)) * (.036 * w);
      }
    }
    n += 1.;
  }
  return 1. + x;
}

// Arches of gas over the nearest active place: glowing bands standing on the surface, each a ring in its own leaning plane.
// The ray is (o, d) in the star's own axes; only what lies outside the ball counts.
float arches(vec3 o, vec3 d, float px){
  int best = -1; float near = 1.;
  for (int i = 0; i < ${SITES}; i++) {
    vec4 si = uSite[i]; float reach = min(si.w, .13) * (2.6 + 4.6 * uSiteK[i].w);
    vec3 oa = si.xyz - o; float ta = dot(oa, d); vec3 pa = oa - d * ta;
    float k = dot(pa, pa) / (reach * reach);
    if (uSiteK[i].x > .02 && ta > 0. && k < near) { near = k; best = i; }
  }
  float sum = 0.;
  if (best >= 0) {
    vec4 si = uSite[best], sk = uSiteK[best];
    vec3 a = si.xyz; float s = si.w;
    vec3 east = normalize(cross(vec3(0., 1., 0.), a)), north = cross(a, east);
    float cs = cos(sk.y), sn = sin(sk.y);
    vec3 u = east * cs + north * sn, v = north * cs - east * sn;
    for (int j = 0; j < 3; j++) {
      // each ring stands on its own pair of feet, turned a third of a circle from the last, and leans a little
      float fj = float(j), lean = (fj - 1.) * .22 + sin(sk.y * 7. + fj * 2.1) * .2, ca = cos(fj * 2.2 + sk.y * 3.), sa = sin(fj * 2.2 + sk.y * 3.);
      vec3 uj = u * ca + v * sa, vj = v * ca - u * sa;
      float sz = min(s, .13), rho = sz * (.6 + .62 * fj), power = 1. - .22 * fj;
      if (j == 2 && sk.w > 0.) { rho = sz * (1.84 + 4.4 * sk.w); power = .56 + 2.4 * pow(1. - sk.w, 1.6) * smoothstep(0., .1, sk.w); }
      vec3 up = a * cos(lean) + vj * sin(lean), n = a * sin(lean) - vj * cos(lean), c = a * (1. - .25 * rho);
      float dn = dot(d, n);
      float t = dot(c - o, n) / (abs(dn) < 1e-4 ? 1e-4 : dn);
      vec3 X = o + d * t, Xc = X - c; float out_ = dot(X, X) - 1., rr = length(Xc);
      float w0 = rho * .08 + .002, w = max(w0, px * t * .8), dr = (rr - rho) / w;
      float ang = atan(dot(Xc, up), dot(Xc, uj));
      // threads along the band, and knots of gas running down it
      float fibre = .7 + .3 * sin(dr * 4.5 + ang * 5. + fj * 1.7) * sin(ang * 13. + dr * 2.3 - uTime * .35);
      float run = .6 + .4 * sin(ang * (3. + fj) + fj * 2. + sk.y * 5. - uTime * (.7 + .25 * fj));
      float band = exp(-dr * dr) * fibre + .22 * exp(-dr * dr * .08) * step(rr, rho + w); // and a faint sheet hanging inside
      sum += t > 0. && out_ > 0. ? band * w0 / w * smoothstep(0., .006, out_) * min(1., abs(dn) * 4.) * run * sk.x * power * (1. + 2.5 * sk.z) : 0.;
    }
  }
  return sum;
}

void main(){
  #include <logdepthbuf_fragment>
  vec3 d = normalize(vDir);
  float tca = dot(uCn, d), D = length(uCn);
  vec3 m = tca > 0. ? d * tca - uCn : -uCn; // where the ray passes closest to the centre
  float b = length(m);
  vec3 e = m / max(b, 1e-6), es = uRot * e;
  vec3 ch = uCn / D, ek = uRot * normalize(e - ch * dot(e, ch) + ch * 1e-5); // the same, kept on the edge circle: rays stay straight on the screen
  float pxo = uPix * max(tca, D * .02); // one pixel there, in star radii
  float lodo = log2(pxo * TS);
  float dither = 1. + (ign(gl_FragCoord.xy) - .5) * .07;

  // ragged outline: the same field lifts the surface and brightens it
  float rl = 1., soft = uLump.w, lfs = 0.;
  if (uLump.x > .0005) {
    float lf = NS(es * uLump.y + uLump.z * vec3(.31, .17, -.23) + uSeed, 1.).b;
    float lf2 = N(es * uLump.y * 3.1 - uLump.z * vec3(.23, .31, .17) + uSeed, lodo + log2(uLump.y * 3.1)).a;
    lfs = sg(lf) + sg(lf2) * .5;
    rl += uLump.x * (sg(lf) * .4 + sg(lf2) * .07) * smoothstep(.25, .8, b);
  }
  float edge = max(pxo, soft);
  float cov = tca > 0. || D < rl ? clamp((rl - b) / edge + .5, 0., 1.) : 0.;
  cov *= min(1., 1.5 / (pxo * pxo)); // smaller than a pixel: fainter, not jagged

  vec3 col = vec3(0.);
  if (cov > 0.) {
    float bb = min(b, rl * .9995), z = sqrt(rl * rl - bb * bb);
    vec3 n = (e * bb - d * z) / rl; // the point we look at, on a ball of radius 1
    float mu = z / rl;
    vec3 q = uRot * n;
    float tHit = max(tca - z, 1e-5), px = uPix * tHit;
    float squash = -log2(max(mu, .14)) * .6, sel = uSel + .3 * log2(tHit / max(D - 1., 1e-4)), lod = log2(px * TS) + squash;

    // slow wide field: light and shade over a tenth of the star and more
    vec3 pg = q * uLump.y + uSeed, drift = uLump.z * vec3(.31, .17, -.23);
    float lg = lod + log2(uLump.y);
    vec4 G = uSpot.x > .5 && lg < 1. ? NS(pg + drift, 1.) : N(pg + drift, lg);
    float g1 = sg(G.b), g2 = sg(G.a);

    float lanes = 0., x = 1.;
    if (uGran.y > .004) x = max(1. + (boil(TURN * q, sel, squash, vec3(g2, g1, g2 - g1) * .03, lanes) - 1.) * uGran.y, .05);
    x *= 1. + uGran.w * (g1 * .6 + g2 * .45);

    // a giant: a few huge cells. Hot gas wells up in broad bright heaps, cools, and sinks in dark winding lanes between
    // them. Three sizes of the smooth field, each bent by the one before, so that nothing in it is round or straight.
    if (uSpot.x > .002) {
      vec3 wv = vec3(g1, g2, -g1 - g2);
      vec3 ph = TURN * (pg * 2.3) + wv * .05 + uLump.z * vec3(-.21, .26, .14);
      vec4 H = lg < -.6 ? NS(ph, 1.) : N(ph, lg + 1.6);
      float h1 = sg(H.b), h2 = sg(H.a);
      vec4 K = N(pg * 6.1 + vec3(h1, h2, h1 - h2) * .034 + wv * .03 - uLump.z * vec3(.3, .1, -.33), max(lg + 3., 1.1));
      float k1 = sg(K.b), k2 = sg(K.a);
      float up = smoothstep(-2., .3, .62 * g1 + .85 * h1 + .3 * k1);
      float crack = 1. - smoothstep(.0, 1.15, abs(h2 + .3 * k2 + .35 * g2));
      float xg = mix(.25, .8, up * up) * (1. - .6 * crack * sqrt(crack) * (1. - .35 * up)) * (1. + .09 * k1 + .05 * k2);
      x = mix(x, xg, uSpot.x);
    }

    // the nearest active place. On a star like the Sun: a pair of spots, each a dark core in a striped grey ring, and
    // brighter ground round it. On a red dwarf: wide dark blots without a ring.
    float dark = 0., plage = 0., flash = 0., thread = 0., nearest = 22.; int best = -1;
    for (int i = 0; i < ${SITES}; i++) {
      float c2 = max(2. - 2. * dot(q, uSite[i].xyz), 0.) / (uSite[i].w * uSite[i].w);
      if (uSiteK[i].x > .02 && c2 < nearest) { nearest = c2; best = i; }
    }
    if (best >= 0) {
      vec4 si = uSite[best], sk = uSiteK[best]; float seed = float(best);
      float c = sqrt(nearest);
      vec3 east = normalize(cross(vec3(0., 1., 0.), si.xyz)), north = cross(si.xyz, east);
      vec2 p = vec2(dot(q, east), dot(q, north)) / si.w;
      float cs = cos(sk.y), sn = sin(sk.y); p = vec2(cs * p.x + sn * p.y, cs * p.y - sn * p.x);
      float aa = px / (si.w * max(mu, .2)) * 1.2, grow = .35 + .65 * sk.x;
      vec2 d1 = p - vec2(.52, .02), d2 = p + vec2(.6, -.1), d3 = p - vec2(-.08, .5), d4 = p - vec2(.05, -.62);
      float r1 = length(d1) / (.5 * grow), r2 = length(d2) / (.38 * grow), r3 = length(d3) / (.2 * grow), r4 = length(d4) / (.15 * grow);
      float r = r1; vec2 dd = d1;
      if (r2 < r) { r = r2; dd = d2; } if (r3 < r) { r = r3; dd = d3; } if (r4 < r) { r = r4; dd = d4; }
      if (uKind.x > .5) {
        vec4 B = N(q * 1.7 + seed * .37 + uSeed, max(lod + .9, 1.3));
        float rb = -log(exp(-3. * r1) + exp(-3. * r2) + exp(-3. * r3 * .6) + exp(-3. * r4 * .5)) / 3. + sg(B.b) * .3 + sg(B.a) * .16 + g1 * .1;
        float core = 1. - smoothstep(.3 - aa, .95 + aa, rb), ring = 1. - smoothstep(.6, 1.7, rb + sg(B.a) * .2);
        dark = (core * .75 + ring * .25) * smoothstep(0., .25, sk.x) * (1. - smoothstep(1.5, 2.1, c));
        plage = sk.x * exp(-c * c / 3.2) * .4;
      } else {
        float th = atan(dd.y, dd.x);
        float fib = .5 + .5 * sin(th * 31. + r * 4. + sin(th * 5. + seed) * 1.6 + lanes * 2.);
        r += (lanes - .25) * .16 + sin(th * 3. + seed * 1.7) * .1 + sin(th * 7. - seed) * .05 + g1 * .05;
        float pen = (1. - smoothstep(.86 - aa, 1. + aa, r + fib * .05)) * smoothstep(0., .25, sk.x);
        float umb = 1. - smoothstep(.3 - aa, .42 + aa, r + fib * .05);
        dark = pen * mix(mix(.68, .48, fib * smoothstep(.35, 1., r)), 1., umb);
        plage = sk.x * exp(-c * c / 3.2);
        // a dark thread or two beside the group: an arch seen from above
        float th1 = abs(length(p - vec2(.2, 2.1)) - 1.7) / (.035 + aa), th2 = abs(length(p + vec2(1.9, 1.3)) - 1.5) / (.03 + aa);
        thread = sk.x * max(exp(-th1 * th1) * smoothstep(1.5, .9, abs(p.x - .1)), exp(-th2 * th2) * smoothstep(1.2, .7, abs(p.y - .3)) * .8) * .03 / (.03 + aa * .5);
      }
      vec2 f1 = p - vec2(.05, .24), f2 = p - vec2(-.1, -.2);
      flash = sk.z * (exp(-dot(f1, f1) / (.012 + .1 * aa)) + exp(-dot(f2, f2) / (.02 + .1 * aa)) + .1 * exp(-c * c / 1.2) * (.3 + lanes));
    }
    x *= 1. + plage * uSpot.w * (.03 + lanes * (.1 + 1.3 * pow(1. - mu, 1.5)) + .1 * clamp(g2 * .5 + .5, 0., 1.));
    // bright lanes near the edge of any star that boils
    x *= 1. + uSpot.w * lanes * .55 * pow(1. - mu, 2.) * clamp(.5 + g1 * .6, 0., 1.);
    x *= (1. - mix(.42, .7, uKind.x) * dark) * (1. - .16 * thread) * (1. - .55 * uKind.x);

    // the edge: we see higher, cooler gas there. Cooler gas is dimmer and redder, hotter gas brighter and whiter.
    float ld = 1. - uGlare.z * (1. - mu) - uGlare.z * .2 * (1. - mu) * (1. - mu);
    x = max(x * max(ld, .24), 1e-4);
    float xc = min(x, 1.), xo = max(x - 1., 0.);
    col = uCol * uI0 * pow(vec3(xc), uExp) * (1. + xo * vec3(.7, 1., 1.25)) * (1. - .8 * dark * dark * (1. - uKind.x));
    col += vec3(.7, .85, 1.) * flash * 7. * max(uI0, .45);
    // hot caps of a neutron star
    if (uBeam.w > 0.) { float a = abs(dot(n, uBeam.xyz)); col += uCol * uI0 * 2.5 * smoothstep(.8, .98, a); }
    // soft air above a huge star, seen against the star itself
    col *= 1. + soft * 4. * pow(1. - mu, 2.);
  }

  // ------------------------------------------------------------------ above the edge
  vec3 glow = vec3(0.);
  float h = max(b - rl, 0.);
  float fade = 1. - smoothstep(uEdge * .62, uEdge * .98, b);
  float front = tca > 0. ? 1. : .5;
  if (fade > 0. && cov < 1.) {
    // thin bright layer with a hairy top
    if (uAtm.x > 0. && h < .1) {
      float hair = N(ek * 11. + uTime * .004 + uSeed, lodo + 3.5).r;
      float hair2 = N(ek * 31. - uTime * .007, lodo + 5.).b;
      float Hc = .0028 * (.5 + 1.2 * hair) + .003 * max(sg(hair2), 0.);
      glow += uRim * uI0 * uAtm.x * (.8 * exp(-h / Hc) + .035 * exp(-h / (Hc * 2. + .004)));
    }
    // a huge star has no sharp edge: thin warm air stands above it, deeper over the bulges
    if (soft > 0.) glow += uCol * vec3(1., .5, .24) * uI0 * (.5 * exp(-h / (soft * (1.3 + .5 * clamp(lfs, -1.5, 2.5)))) + .12 * exp(-h / (soft * 7.)));
    // arches standing on the edge
    if (uAtm.y > 0. && h < .7) glow += uRim * uI0 * uAtm.y * 1.1 * arches(uRot * (-uCn), uRot * d, uPix);
    // corona: pearly, in fine rays, long only in a few streamers
    if (uAtm.z > 0.) {
      vec3 ec = normalize(mix(ek, es, .3));
      vec4 C2 = N(ec * 2.3 + uSpot.z * vec3(-.07, .05, .09) + uSeed, lodo + 1.2);
      vec4 C3 = N(ec * 7.7 - uSpot.z * vec3(.09, .03, -.06), lodo + 2.9);
      float wide = sin(dot(ek, vec3(2.1, 1.3, -1.7)) + uSeed * 40. + uSpot.z) * sin(dot(ek, vec3(-1.2, 2.6, 1.9)) + uSeed * 23.) + .5 * sin(dot(ek, vec3(3.4, -2.2, 2.9)) + uSeed * 9. - uSpot.z);
      float st = smoothstep(-.35, 1.05, wide + sg(C2.a) * .12);
      float ray = clamp(.5 + sg(C2.b) * .26 + sg(C3.a) * .08, 0., 1.);
      float hairs = mix(1., .7 + .6 * clamp(.5 + sg(C3.b) * .3, 0., 1.), smoothstep(0., .25, h));
      float L = (.09 + .7 * st * st + .08 * ray) * uAtm.w;
      float inner = .1 / pow(1. + h / .05, 2.3);
      float outer = .085 * (.25 + .75 * ray * ray * hairs) * (.22 + st) / pow(1. + h / L, 3.);
      glow += mix(uCol, vec3(1.), .6) * uI0 * uAtm.z * (inner + outer) * front;
    }
    // wind: gas leaving. Cool giants shed it in slow broken shells and puffs, hot stars blow it out fast in fine rays.
    if (uWind.x > 0.) {
      float hot = uWind.z;
      vec2 ph = uWind.y + vec2(0., .5), t = fract(ph), w = 1. - abs(2. * t - 1.), id = floor(ph);
      float rr = mix(log(max(b, .5)) * .75, b * .3, hot), fa = mix(.36, 1.5, hot), gI = min(uI0, 1.);
      vec4 W1 = N(es * (fa + rr - t.x * .4) + id.x * .37 + uSeed, lodo + log2(fa + .6));
      vec4 W2 = N(es * (fa + rr - t.y * .4) + id.y * .37 + .5 + uSeed, lodo + log2(fa + .6));
      float wb = sg(mix(W1.b, W2.b, w.y)) * 1.3, wa = sg(mix(W1.a, W2.a, w.y)) * 1.3;
      float cool = (.22 + 1.5 * smoothstep(-.3, 1.5, wb)) * (.45 + .55 * smoothstep(-1., 1., wa));
      vec4 R = N(ek * 4.6 + uSeed, lodo + 2.2);
      float rays = clamp(.5 + sg(R.b) * .32 + sg(R.a) * .12, 0., 1.);
      float fast = (.25 + 1.1 * rays * rays) * (.6 + .5 * smoothstep(-1., 1., wb));
      float fall = 1. / (pow(max(b, 1.), mix(2.2, 2.7, hot)) * (1. + pow(h / mix(3., 2., hot), 2.)));
      glow += uGas * gI * uWind.x * mix(cool * .13, fast * .15, hot) * uWind.w * fall * front;
      // the air right above the surface is thick with it
      glow += uGas * gI * uWind.x * .16 * exp(-h / (.04 + .1 * (1. - hot)));
    }
    // light spilling over the edge of a ball this bright, as in any eye or lens
    glow += uHalo * uI0 * (.2 * exp(-h / .04) + .014 / (1. + h * h * 20.)) * front;
    // glare: what any eye or lens adds round a point this bright
    float gw = uGlare.y;
    glow += mix(uCol, vec3(1.), .35) * uI0 * uGlare.x * (pow(1. + (h / gw) * (h / gw), -1.35) * .55 + exp(-h / (gw * .35)) * .45) * front;
    glow *= fade * dither;
  }

  // two beams of a neutron star, sweeping
  if (uBeam.w > 0.) {
    vec3 a = uBeam.xyz, o = -uCn;
    float da = dot(d, a), oa = dot(o, a), od = dot(o, d), den = max(1. - da * da, 2e-3);
    float t = max((da * oa - od) / den, 0.);
    vec3 p = o + d * t; float s = dot(p, a), ax = abs(s), dp = length(p - a * s);
    float wd = .22 + ax * .06 + pxo * .7;
    float I = 1.7 * exp(-dp * dp / (wd * wd)) * exp(-ax / (uEdge * .32)) * smoothstep(.7, 1.6, ax) / sqrt(den + .03) * (.3 / (.3 + ax * .02));
    // when a beam points at us the whole point flashes
    float at = pow(abs(dot(a, normalize(o))), 90.);
    glow += vec3(.5, .7, 1.) * uI0 * uBeam.w * (I * .2 + at * 1.2 * pow(1. + h * h / 4., -1.3)) * (1. - smoothstep(uEdge * .7, uEdge, b)) * dither;
  }

  gl_FragColor = vec4(col * cov + glow * (1. - cov), cov);
}`;

const clamp01 = (x: number): number => Math.min(1, Math.max(0, x));
const sstep = (a: number, b: number, x: number): number => { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const mix = (a: number, b: number, t: number): number => a + (b - a) * t;

/** Everything the picture needs that is not read straight from the state. Each field glides to its new value. */
interface Look {
  cells: number; gran: number; giant: number; huge: number; lump: number; soft: number; active: number; dwarf: number; plage: number;
  rim: number; arch: number; corona: number; reach: number; wind: number; hot: number; shells: number; glare: number; glareW: number;
  limb: number; clean: number; beam: number; pulse: number; flare: number; warm: number; boost: number; pace: number;
}

function lookOf(s: StarState): Look {
  const T = Math.max(300, s.T), R = Math.max(1e-7, s.R);
  const compact = s.phase === 'whitedwarf' || s.phase === 'neutron';
  const ns = s.phase === 'neutron';
  const conv = compact ? 0 : 1 - sstep(6400, 9000, T); // a boiling outer layer: only in cooler stars
  // Cells grow with the star: 22 of the biggest along a radius of the Sun (finer sizes inside them), one or two on a supergiant.
  const cells = Math.min(30, Math.max(1.1, 30 * Math.pow(1 + R / 2.5, -0.75) * Math.pow(Math.min(1.2, T / 5772), 0.8)));
  const huge = sstep(6, 2.5, cells); // few, giant cells
  const dwarf = compact ? 0 : sstep(4500, 3500, T) * sstep(1.6, 0.8, R); // small red dwarf: dark, spotted, flaring
  const sunlike = conv * sstep(9, 3, R);
  const lw = Math.log10(Math.max(1e-30, s.wind));
  const wind = compact ? 0 : sstep(-8.6, -4.4, lw);
  const hot = sstep(5200, 11000, T);
  return {
    cells: cells / NOISE_CELLS,
    gran: compact ? 0 : mix(0.3, 1, conv) * (1 - huge) * (1 - 0.5 * dwarf),
    giant: compact ? 0 : mix(0.12, 0.04, conv),
    huge: conv * huge,
    lump: conv * 0.045 * huge * sstep(40, 300, R),
    soft: conv * 0.03 * huge * sstep(30, 300, R),
    active: sunlike * mix(0.6, 1, dwarf),
    dwarf,
    plage: conv * mix(1, 0.5, huge),
    rim: compact ? 0 : mix(0.2, 1, conv) * (1 - 0.8 * huge),
    arch: sunlike,
    corona: compact ? 0 : mix(0.55, 1, conv) * mix(1, 0.12, huge),
    reach: mix(1, 1.5, huge),
    wind, hot,
    shells: mix(1, 0.75, hot),
    glare: compact ? 0.45 : 0.04 + 0.3 * hot,
    glareW: compact ? 0.14 : mix(1.2, 0.5, hot),
    limb: compact ? 0.72 : mix(0.8, 0.6, hot),
    clean: compact ? 1 : 0,
    beam: ns ? 1 : 0,
    pulse: s.phase === 'agb' ? 0.045 + 0.035 * wind : 0,
    flare: compact ? 0 : sunlike * mix(0.25, 1, dwarf),
    warm: 1 - sstep(5500, 12000, T),
    boost: compact ? (ns ? 1.7 : 1.5) : 1,
    pace: Math.pow(22 / cells, 0.55),
  };
}

const AXIS = new THREE.Vector3(Math.sin(0.126), Math.cos(0.126), 0); // the Sun's own tilt, 7.25 degrees, for every star
const QUAD = new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, -1, 0, 1, 1, 0, -1, 1, 0]);

/** An active place: a pair of spots that grows, lives for a minute or two and fades, with arches over it and now and then a flare. */
interface Site { at: THREE.Vector3; size: number; turn: number; born: number; life: number; flareAt: number; power: number; erupt: boolean; next: number }

export class StarView {
  readonly group: THREE.Object3D = new THREE.Group();
  private readonly mesh: THREE.Mesh;
  private readonly mat: THREE.ShaderMaterial;
  private look: Look | null = null;
  private readonly clock = { gran: 0, slow: 0, wind: 0, pulse: 0, beam: 0 };
  private readonly sites: Site[] = [];
  private readonly rand = rng((Math.random() * 1e9) | 0);
  private last = -1;

  constructor(readonly big: boolean) {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(QUAD, 3));
    const v4 = (): THREE.Vector4 => new THREE.Vector4();
    this.mat = new THREE.ShaderMaterial({
      vertexShader: BOUND_VERT, fragmentShader: FRAG, defines: big ? {} : { FAST: 1 }, transparent: true, depthWrite: false, depthTest: true,
      blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor,
      uniforms: {
        uN: { value: noiseBlock() }, uExt: { value: 1 }, uCn: { value: new THREE.Vector3() }, uRot: { value: new THREE.Matrix3() },
        uCol: { value: new THREE.Vector3(1, 1, 1) }, uExp: { value: new THREE.Vector3(1, 1, 1) }, uRim: { value: new THREE.Vector3() }, uGas: { value: new THREE.Vector3() }, uHalo: { value: new THREE.Vector3() },
        uI0: { value: 1 }, uPix: { value: 0.001 }, uEdge: { value: 3 }, uSeed: { value: this.rand() }, uTime: { value: 0 }, uSel: { value: 0 },
        uGran: { value: v4() }, uLump: { value: v4() }, uSpot: { value: v4() }, uKind: { value: v4() }, uAtm: { value: v4() }, uWind: { value: v4() }, uGlare: { value: v4() },
        uSite: { value: Array.from({ length: SITES }, v4) }, uSiteK: { value: Array.from({ length: SITES }, v4) }, uBeam: { value: v4() },
      },
    });
    this.mesh = new THREE.Mesh(g, this.mat); this.mesh.frustumCulled = false;
    this.group.add(this.mesh);
    for (let i = 0; i < SITES; i++) this.sites.push({ at: new THREE.Vector3(0, 1, 0), size: 0.05, turn: 0, born: -1e9, life: 1, flareAt: -1e9, power: 0, erupt: false, next: 0 });
  }

  /** A new active place: in two belts on a star like the Sun, anywhere (and much bigger) on a red dwarf. */
  private spawn(S: Site, L: Look, time: number, age01: number): void {
    const r = this.rand;
    S.size = mix(0.06 + 0.09 * r() * r(), 0.14 + 0.3 * r(), L.dwarf);
    for (let n = 0; n < 12; n++) { // not on top of another one: each is drawn alone
      const lat = (r() < 0.5 ? -1 : 1) * mix(0.12 + 0.42 * r(), Math.asin(r()), L.dwarf), lon = r() * Math.PI * 2;
      S.at.set(Math.cos(lat) * Math.cos(lon), Math.sin(lat), Math.cos(lat) * Math.sin(lon));
      if (this.sites.every((o) => o === S || o.born < -1e8 || o.at.angleTo(S.at) > 2.2 * (o.size + S.size))) break;
    }
    S.turn = (r() - 0.5) * 0.7 + (r() < 0.5 ? Math.PI : 0);
    S.life = 70 + 110 * r(); S.born = time - age01 * S.life; S.flareAt = -1e9; S.power = 0; S.erupt = false;
    S.next = time + (3 + 14 * r()) / Math.max(0.1, L.flare);
  }

  update(s: StarState, spot: Spot, f: Frame, extra: { color: [number, number, number]; spin: number }): void {
    if (s.phase === 'hole' || s.phase === 'gone' || !(s.R > 0)) { this.mesh.visible = false; return; }
    this.mesh.visible = true;
    const want = lookOf(s);
    const first = this.last < 0;
    const dt = first ? 0 : Math.min(0.1, Math.max(0, f.time - this.last)); this.last = f.time;
    if (!this.look) this.look = want;
    else { const k = 1 - Math.exp(-dt * 5); const L = this.look as unknown as Record<string, number>; const W = want as unknown as Record<string, number>; for (const key in W) L[key] += (W[key] - L[key]) * k; }
    const L = this.look; const u = this.mat.uniforms; const c = this.clock;
    c.slow += dt / 60 / Math.sqrt(L.pace); c.wind += (dt / mix(11, 3.2, L.hot)); c.pulse += dt / 9; c.beam += dt * 6.2832; // once a second: real young ones turn 10 to 30 times, which would only flicker, and quick flicker can harm
    u.uTime.value = f.time % 3600;

    // breathing of a dying giant: bigger and cooler, then smaller and hotter
    const breath = Math.sin(c.pulse * Math.PI * 2);
    const R = s.R * SUN_R * spot.k * (1 + L.pulse * breath);
    const bright = 1 - L.pulse * 2.2 * Math.sin(c.pulse * Math.PI * 2 - 1.2);

    const col = extra.color; const top = Math.max(col[0], col[1], col[2], 1e-6);
    (u.uCol.value as THREE.Vector3).set(col[0] / top, col[1] / top, col[2] / top);
    const D = spot.pos.length() / (s.R * SUN_R * spot.k); // distance in star radii
    const px = f.pixel * D; // one pixel at the star, in star radii
    const small = sstep(0.004, 0.06, px); // 1 when the star is a few pixels wide
    const g = glowOf(s.T), I0 = 1.05 * Math.pow(g, g < 1 ? 0.6 : 0.55) * (1 + 0.5 * L.huge) * mix(1, L.boost, small) * bright
      * mix(1, 0.6, sstep(0.3, 0.9, 1 / D) * (1 - L.huge)); // from close by the eye gets used to it, and the grains show
    u.uI0.value = I0;
    (u.uExp.value as THREE.Vector3).set(1 - 0.5 * L.warm, 1 + 0.5 * L.warm, 1 + 3.5 * L.warm);
    { const e = u.uExp.value as THREE.Vector3, h = 0.55, k = (1 - L.clean) * (1 - L.huge); (u.uHalo.value as THREE.Vector3).set(k, k * Math.pow(h, e.y - e.x), k * Math.pow(h, e.z - e.x)).multiply(u.uCol.value as THREE.Vector3); }
    // the thin layer and the arches glow in hydrogen's red on a star like the Sun, in the star's own colour on a hot one
    const red = (1 - L.hot) * (1 - L.clean) * 0.72; const cv = u.uCol.value as THREE.Vector3;
    (u.uRim.value as THREE.Vector3).set(mix(cv.x, 1, red), mix(cv.y, 0.2, red), mix(cv.z, 0.17, red));
    (u.uGas.value as THREE.Vector3).set(mix(cv.x * 1, 0.5, L.hot), mix(cv.y * 0.6, 0.66, L.hot), mix(cv.z * 0.36, 1, L.hot));

    const glareW = L.glareW + (L.clean > 0.5 ? 3.5 : 2.4) * px;
    let edge = Math.max(1.5 + 1.6 * L.corona * L.reach + 5.5 * L.wind + 2 * L.lump, 1 + glareW * (L.clean > 0.5 ? 14 : 2.6));
    if (L.beam > 0.01) edge = Math.max(edge, mix(70, 26, small)); // far away the beams stay short on the screen
    this.mesh.position.copy(spot.pos);
    u.uExt.value = edge * R; u.uEdge.value = edge; u.uPix.value = f.pixel;
    (u.uCn.value as THREE.Vector3).copy(spot.pos).divideScalar(R);

    // turning: about the star's own axis
    const q = new THREE.Quaternion().setFromAxisAngle(AXIS, -extra.spin); const tilt = new THREE.Quaternion().setFromUnitVectors(AXIS, new THREE.Vector3(0, 1, 0));
    (u.uRot.value as THREE.Matrix3).setFromMatrix4(new THREE.Matrix4().makeRotationFromQuaternion(tilt.multiply(q)));

    // which cell sizes to draw: about 6 pixels wide when the whole star is in the picture, 14 when its surface fills it
    const pxNear = f.pixel * Math.max(D - 1, 1e-4);
    const best = Math.log2((NOISE_N / NOISE_CELLS) / mix(5, 16, sstep(0.25, 1.2, 1 / D))); // block points per pixel then
    const sel = Math.log2(pxNear * NOISE_N) - best;
    u.uSel.value = sel;
    // the ball grows through the block at the speed that gives the cells in view a life of some seconds
    const seen = Math.max(Math.pow(2, -sel), L.cells * 1.5);
    c.gran = (c.gran + dt / (NOISE_CELLS * 24 * L.pace * seen * Math.LN2 * STEP)) % 1;
    (u.uGran.value as THREE.Vector4).set(L.cells, L.gran, c.gran, L.giant);
    (u.uLump.value as THREE.Vector4).set(L.lump, Math.min(0.62, Math.max(0.33, L.cells * 1.62 + 0.03)), c.slow * 2.2, L.soft);
    (u.uKind.value as THREE.Vector4).set(L.dwarf, L.hot, best, 0);
    (u.uSpot.value as THREE.Vector4).set(L.huge, 0, c.slow, L.plage);
    (u.uAtm.value as THREE.Vector4).set(L.rim, L.arch, L.corona, L.reach);
    (u.uWind.value as THREE.Vector4).set(L.wind, c.wind, L.hot, L.shells);
    (u.uGlare.value as THREE.Vector4).set(Math.max(L.glare, 0.22 * small) * mix(0.12, 1, small), glareW, L.limb, L.clean);

    // active places and their flares
    const at = u.uSite.value as THREE.Vector4[], ak = u.uSiteK.value as THREE.Vector4[];
    for (let i = 0; i < SITES; i++) {
      const S = this.sites[i];
      const on = L.active * SITES > i + 0.5;
      if (!on) { ak[i].set(0, 0, 0, 0); S.born = -1e9; continue; }
      if (f.time > S.born + S.life) this.spawn(S, L, f.time, first || S.born < -1e8 ? this.rand() * 0.8 : 0);
      const a = (f.time - S.born) / S.life, grown = sstep(0, 0.14, a) * (1 - sstep(0.62, 1, a));
      if (f.time > S.next && grown > 0.5) { S.flareAt = f.time; S.power = (0.3 + 0.9 * this.rand() ** 2) * mix(0.7, 1.3, L.dwarf); S.erupt = S.power > 0.55; S.next = f.time + (5 + 22 * this.rand()) / Math.max(0.1, L.flare); }
      const fa = f.time - S.flareAt;
      const flare = fa < 0 || fa > 30 ? 0 : S.power * Math.min(1, fa / 0.15) * Math.exp(-Math.max(0, fa - 0.15) / 1.4);
      const erupt = S.erupt && fa >= 0 && fa < 9 ? fa / 9 : 0;
      at[i].set(S.at.x, S.at.y, S.at.z, S.size);
      ak[i].set(grown, S.turn, flare > 0.003 ? flare : 0, erupt);
    }

    // beams of a neutron star: the magnetic axis leans 50 degrees and turns with the star (slowed down to once a second)
    if (L.beam > 0.01) {
      const a = new THREE.Vector3(Math.sin(0.87), Math.cos(0.87), 0).applyAxisAngle(new THREE.Vector3(0, 1, 0), c.beam).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), AXIS));
      (u.uBeam.value as THREE.Vector4).set(a.x, a.y, a.z, L.beam * mix(0.2, 1, small));
    } else (u.uBeam.value as THREE.Vector4).set(0, 1, 0, 0);
  }

  dispose(): void { this.mesh.geometry.dispose(); this.mat.dispose(); }
}
