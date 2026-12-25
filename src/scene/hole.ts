// A black hole that bends light by the real equations (Schwarzschild, no spin).
//
// Everything here is in units of the horizon radius: r = 1 is the horizon, light circles at 1.5, matter can orbit down to 3.
// A light ray stays in one plane. With u = 1/r and the angle p around the hole: u'' = -u + 1.5 u^2, or, once integrated,
// (du/dp)^2 = 1/b^2 - u^2 + u^3, where b is how far off centre the ray was aimed. So the angle swept between two distances is
// an elliptic integral, which is worked out exactly (Carlson's R_F) for a few thousand aims, on the processor, whenever the
// camera moves. The graphics chip only looks the answers up: no stepping per pixel, so it is both exact and cheap.
import * as THREE from 'three';
import type { Frame, HoleLook, Spot } from '../types';

// ------------------------------------------------------------------------------------------------ the equations
/** Aim closer than this and the light falls in: 1.5 x sqrt(3) = 2.598 horizon radii. */
export const B_CRIT = 1.5 * Math.sqrt(3);

/** Carlson's symmetric elliptic integral of the first kind. */
export function rf(x: number, y: number, z: number): number {
  for (let i = 0; i < 40; i++) {
    const a = (x + y + z) / 3;
    const X = 1 - x / a, Y = 1 - y / a, Z = -X - Y;
    if (Math.abs(X) < 0.02 && Math.abs(Y) < 0.02 && Math.abs(Z) < 0.02) {
      const e2 = X * Y - Z * Z, e3 = X * Y * Z;
      return (1 - e2 / 10 + e3 / 14 + (e2 * e2) / 24 - (3 * e2 * e3) / 44) / Math.sqrt(a);
    }
    const sx = Math.sqrt(x), sy = Math.sqrt(y), sz = Math.sqrt(z), l = sx * sy + sx * sz + sy * sz;
    x = (x + l) / 4; y = (y + l) / 4; z = (z + l) / 4;
  }
  return NaN;
}

/** The same for a pair p + iq, p - iq and a real r. */
export function rfPair(p: number, q: number, r: number): number {
  for (let i = 0; i < 40; i++) {
    const a = (2 * p + r) / 3, X = 1 - p / a, Q = q / a, Z = -2 * X;
    if (Math.abs(X) < 0.02 && Math.abs(Q) < 0.02) {
      const xy = X * X + Q * Q, e2 = xy - Z * Z, e3 = xy * Z;
      return (1 - e2 / 10 + e3 / 14 + (e2 * e2) / 24 - (3 * e2 * e3) / 44) / Math.sqrt(a);
    }
    const m = Math.hypot(p, q), l = m + 2 * Math.sqrt(r) * Math.sqrt(Math.max(0, (m + p) / 2));
    p = (p + l) / 4; q /= 4; r = (r + l) / 4;
  }
  return NaN;
}

/** 1/r at the closest point of a ray aimed at b (only for b > B_CRIT). */
export function nearest(b: number): number {
  if (b > 12) { let u = 1 / b; for (let i = 0; i < 9; i++) u = 1 / b / Math.sqrt(1 - u); return u; }
  return 1 / 3 + (2 / 3) * Math.cos(Math.acos(Math.max(-1, Math.min(1, 1 - 13.5 / (b * b)))) / 3 - (2 * Math.PI) / 3);
}

/** Angle around the hole that light sweeps on its way in from infinitely far to the distance 1/u. Exact. */
export function sweep(b: number, u: number): number {
  if (u <= 0) return 0;
  if (b < 1e-4) return b * u;
  const c = 1 / (b * b);
  if (b > B_CRIT) {
    const u2 = nearest(b);
    let u1: number;
    if (b > 12) { u1 = -1 / b; for (let i = 0; i < 9; i++) u1 = -1 / b / Math.sqrt(1 - u1); }
    else u1 = 1 / 3 + (2 / 3) * Math.cos(Math.acos(Math.max(-1, 1 - 13.5 * c)) / 3 + (2 * Math.PI) / 3);
    const u3 = 1 - u1 - u2;
    u = Math.min(u, u2);
    const x1 = Math.sqrt(u - u1), x2 = Math.sqrt(u2 - u), x3 = Math.sqrt(u3 - u), y1 = Math.sqrt(-u1), y2 = Math.sqrt(u2), y3 = Math.sqrt(u3);
    const a = (x1 * x2 * y3 + y1 * y2 * x3) / u, d = (x1 * x3 * y2 + y1 * y3 * x2) / u, e = (x2 * x3 * y1 + y2 * y3 * x1) / u;
    return 2 * rf(a * a, d * d, e * e);
  }
  const C = 13.5 * c - 1, u1 = 1 / 3 - (2 / 3) * Math.cosh(Math.acosh(Math.max(1, C)) / 3);
  const re = (1 - u1) / 2, im = Math.sqrt(Math.max(0, -c / u1 - re * re));
  // The square roots of (u - re) -+ i im and of -re -+ i im
  const root = (p: number, q: number): [number, number] => { const m = Math.hypot(p, q), s = Math.sqrt((m + Math.abs(p)) / 2), t = s ? q / (2 * s) : 0; return p >= 0 ? [s, t] : [Math.abs(t), q < 0 ? -s : s]; };
  const X = root(u - re, -im), Y = root(-re, -im), x1 = Math.sqrt(u - u1), y1 = Math.sqrt(-u1);
  const wr = X[0] * Y[0] + X[1] * Y[1], wi = X[1] * Y[0] - X[0] * Y[1];
  const zr = ((x1 + y1) * wr) / u, zi = ((x1 - y1) * wi) / u;
  const e = ((X[0] * X[0] + X[1] * X[1]) * y1 + (Y[0] * Y[0] + Y[1] * Y[1]) * x1) / u;
  return 2 * rfPair(zr * zr - zi * zi, 2 * zr * zi, e * e);
}

/** How far light from infinity to infinity is turned, in radians. */
export const deflection = (b: number): number => 2 * sweep(b, nearest(b)) - Math.PI;

/** Half-width of the black disc on the sky for a camera hanging still at distance r. */
export const shadowAngle = (r: number): number => { const a = Math.asin(Math.min(1, (B_CRIT / r) * Math.sqrt(1 - 1 / r))); return r >= 1.5 ? a : Math.PI - a; };

/** Aim of a ray that leaves a camera at r0 at the angle a from the direction of the hole. */
export const aim = (r0: number, a: number): number => (r0 * Math.sin(a)) / Math.sqrt(1 - 1 / r0);

/** Angle around the hole, counted from the camera, at which a ray that escapes is infinitely far. No bending gives pi - a. */
export const exitAngle = (r0: number, a: number): number => {
  const b = aim(r0, a), f = sweep(b, 1 / r0);
  return a < Math.PI / 2 ? 2 * sweep(b, nearest(b)) - f : f;
};

/** Plain step by step integration of u'' = -u + 1.5 u^2 (Runge-Kutta, fourth order). Only used to check and to fill one table. */
export function step(u: number, v: number, h: number): [number, number] {
  const f = (x: number): number => -x + 1.5 * x * x;
  const a = f(u), u2 = u + (h / 2) * v, v2 = v + (h / 2) * a, b = f(u2), u3 = u + (h / 2) * v2, v3 = v + (h / 2) * b, c = f(u3), u4 = u + h * v3, v4 = v + h * c;
  return [u + (h / 6) * (v + 2 * v2 + 2 * v3 + v4), v + (h / 6) * (a + 2 * b + 2 * c + f(u4))];
}

// ------------------------------------------------------------------------------------------------ tables
const N = 1024; // aims on each side of the shadow's edge
const T = 14; // the edge is resolved to e^-14 of its size
const ROWS = 256, COLS = 256, TURN = 2.4; // the paths themselves: aims x angle
const M = 768; // where a star at a given place on the sky shows up
const BODIES = 8;
const R_IN = 3, R_OUT = 14;

const tAt = (i: number): number => T * (i / (N - 1)) ** 2;
const float = (w: number, h: number, format: THREE.PixelFormat = THREE.RGBAFormat): THREE.DataTexture => {
  const t = new THREE.DataTexture(new Float32Array(w * h * (format === THREE.RedFormat ? 1 : 4)), w, h, format, THREE.FloatType);
  t.minFilter = t.magFilter = THREE.NearestFilter; t.generateMipmaps = false; t.needsUpdate = true;
  return t;
};
const bAt = (outer: boolean, t: number): number => { const e = Math.exp(-t); return outer ? (e >= 1 ? 1e9 : B_CRIT / (1 - e)) : Math.max(1e-6, B_CRIT * (1 - e)); };

let shared: { path: THREE.DataTexture; turn: THREE.DataTexture; gas: THREE.DataTexture } | undefined;
/** Tables that are the same for every hole and every camera. Made once. */
function tables(): NonNullable<typeof shared> {
  if (shared) return shared;
  // u(aim, angle from infinity), stored as the difference from a straight line, sin(p) / b, so that it is smooth everywhere.
  const path = float(COLS, ROWS * 2, THREE.RedFormat); const P = path.image.data as Float32Array; const h = TURN / (COLS - 1);
  for (let j = 0; j < ROWS * 2; j++) {
    const outer = j >= ROWS; const b = bAt(outer, T * ((j % ROWS) / (ROWS - 1)) ** 2);
    let w = 0, dw = 0, held = false;
    const g = (p: number, x: number): number => { const u = Math.sin(p) / b + x; return -x + 1.5 * u * u; };
    for (let i = 0; i < COLS; i++) {
      const flat = Math.sin(i * h) / b; if (!held && flat + w > 1.5) held = true;
      P[j * COLS + i] = held ? Math.max(w, 1.5 - flat) : w;
      if (held) continue;
      const n = Math.max(4, Math.min(600, Math.ceil(h / (0.03 * b)))), s = h / n;
      for (let k = 0; k < n; k++) {
        const p = i * h + k * s; if (Math.sin(p) / b + w > 1.5) { held = true; break; }
        const a1 = g(p, w), v2 = dw + (s / 2) * a1, a2 = g(p + s / 2, w + (s / 2) * dw), v3 = dw + (s / 2) * a2, a3 = g(p + s / 2, w + (s / 2) * v2), v4 = dw + s * a3, a4 = g(p + s, w + s * v3);
        w += (s / 6) * (dw + 2 * v2 + 2 * v3 + v4); dw += (s / 6) * (a1 + 2 * a2 + 2 * a3 + a4);
      }
    }
  }
  // For each aim: the angle where the ray enters the disc's outer edge, and where it reaches the inner edge or its nearest point.
  const turn = float(N, 2); const D = turn.image.data as Float32Array;
  for (let i = 0; i < N * 2; i++) {
    const outer = i >= N; const b = bAt(outer, tAt(i % N)); const u = outer ? nearest(b) : 9;
    D[i * 4] = sweep(b, Math.min(u, 1 / R_OUT)); D[i * 4 + 1] = sweep(b, Math.min(u, 1 / R_IN));
  }
  shared = { path, turn, gas: gasTexture() };
  return shared;
}

/** Streaks of gas: noise that repeats around the disc, long in the direction it flows. */
function gasTexture(): THREE.DataTexture {
  const W = 512, H = 512; const out = new Float32Array(W * H); let sum = 0;
  let seed = 5; const rnd = (): number => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
  for (const [cx, cy, a] of [[4, 9, 0.7], [7, 22, 0.8], [13, 51, 0.7], [29, 110, 0.5], [61, 190, 0.32], [128, 256, 0.2]]) {
    const g = new Float32Array(cx * cy).map(rnd); sum += a;
    for (let y = 0; y < H; y++) {
      const fy = (y / H) * cy, y0 = Math.floor(fy), ty = fy - y0, sy = ty * ty * (3 - 2 * ty), r0 = (y0 % cy) * cx, r1 = ((y0 + 1) % cy) * cx;
      for (let x = 0; x < W; x++) {
        const fx = (x / W) * cx, x0 = Math.floor(fx), tx = fx - x0, sx = tx * tx * (3 - 2 * tx), x1 = (x0 + 1) % cx;
        out[y * W + x] += a * ((g[r0 + x0] * (1 - sx) + g[r0 + x1] * sx) * (1 - sy) + (g[r1 + x0] * (1 - sx) + g[r1 + x1] * sx) * sy);
      }
    }
  }
  const px = new Uint8Array(W * H * 4);
  for (let i = 0; i < W * H; i++) { const v = Math.max(0, Math.min(1, (out[i] / sum - 0.5) * 2.3 + 0.5)); px.fill(Math.round(v * 255), i * 4, i * 4 + 4); }
  const t = new THREE.DataTexture(px, W, H); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true;
  return t;
}

/** The camera's own table: what every direction of view meets, for a camera hanging still at r0. */
export class Lens {
  r0 = 0;
  edge = 0; // angle of the shadow's edge
  ring = 0; // angle of the ring made by something straight behind and very far
  rim = 0; // beyond this angle the sky is left alone
  readonly main = float(N, 2);
  readonly bodies = float(N, BODIES);
  readonly stars = float(M, 1);
  private readonly bend = new Float64Array(N);
  private readonly was = new Float64Array(BODIES).fill(-1);

  /** Bending at an angle outside the shadow, from the table. */
  private bendAt(t: number): number {
    const f = Math.min(N - 1.001, Math.sqrt(t / T) * (N - 1)), i = Math.floor(f), a = tAt(i);
    return this.bend[i] + ((this.bend[i + 1] - this.bend[i]) * (t - a)) / (tAt(i + 1) - a);
  }
  private keep(a: number): number { const x = Math.min(1, Math.max(0, (a / this.rim - 0.45) / 0.55)); return 1 - x * x * (3 - 2 * x); }

  set(r0: number): void {
    if (Math.abs(r0 / this.r0 - 1) < 1e-9) return;
    this.r0 = r0; this.was.fill(-1);
    this.edge = shadowAngle(r0); const tc = Math.tan(this.edge / 2), u0 = 1 / r0, m = this.main.image.data as Float32Array;
    for (let i = 0; i < N; i++) {
      const e = 1 - Math.exp(-tAt(i));
      const a = 2 * Math.atan(tc * e), b = Math.min(aim(r0, a), B_CRIT * 0.9999999);
      m[i * 4] = a < Math.PI / 2 ? sweep(b, u0) : 0;
      const A = i ? 2 * Math.atan(tc / e) : Math.PI, B = i ? aim(r0, A) : 0, o = (N + i) * 4;
      let exit: number, start = 20;
      if (A < Math.PI / 2) { const c = Math.max(B, B_CRIT * 1.0000001), all = 2 * sweep(c, nearest(c)); start = sweep(c, u0); exit = all - start; }
      else { exit = sweep(B, u0); if (B > B_CRIT * 1.02) start = Math.min(20, 2 * sweep(B, nearest(B)) - exit); }
      this.bend[i] = exit - (Math.PI - A);
      m[o] = this.bend[i]; m[o + 1] = start;
    }
    this.main.needsUpdate = true;
    // The Einstein ring: where the bent ray leaves exactly along the line from the camera through the hole.
    const back = (t: number, free: boolean): number => { const a = 2 * Math.atan(tc / -Math.expm1(-t)); return a - (free ? 1 : this.keep(a)) * this.bendAt(t); };
    const solve = (want: number, lo: number, free: boolean): number => { let p = Math.log(lo), q = Math.log(T); for (let i = free ? 30 : 19; i > 0; i--) { const h = (p + q) / 2; if (back(Math.exp(h), free) > want) p = h; else q = h; } return Math.exp((p + q) / 2); };
    this.ring = 2 * Math.atan(tc / -Math.expm1(-solve(0, 1e-9, true)));
    this.rim = 6 * this.ring;
    // Where the light of a star at the angle s from the hole arrives: s > 0 on its own side, s < 0 round the other side.
    const st = this.stars.image.data as Float32Array; const S = new Float64Array(M), Y = new Float64Array(M); let t = 1e-9;
    for (let i = 0; i < M; i++) {
      const q = 1 - (2 * (i + 0.5)) / M, s = Math.max(-Math.PI, Math.min(Math.PI, (q * this.ring) / (1 - Math.abs(q))));
      t = Math.max(1e-9, solve(s, Math.max(1e-9, t * 0.999), false)); S[i] = s; Y[i] = 2 * Math.atan(tc / -Math.expm1(-t));
    }
    for (let i = 0; i < M; i++) {
      const a = Math.max(0, i - 1), b = Math.min(M - 1, i + 1), d = S[a] - S[b];
      st[i * 4] = Y[i] - S[i]; st[i * 4 + 1] = d > 1e-15 ? Math.max(0, (Y[a] - Y[b]) / d) : 0;
    }
    this.stars.needsUpdate = true;
  }

  /** Same for a body at distance R from the hole: the angle at which each ray passes that distance on its way out. */
  body(i: number, R: number): void {
    if (Math.abs(R / this.was[i] - 1) < 1e-9) return;
    this.was[i] = R; const d = this.bodies.image.data as Float32Array, tc = Math.tan(this.edge / 2), u = 1 / R, k = Math.sqrt(Math.max(1e-6, 1 - u)) / R;
    for (let j = 1; j < N; j++) {
      const a = 2 * Math.atan(tc / -Math.expm1(-tAt(j))), b = aim(this.r0, a), line = Math.asin(Math.min(1, b * k)), f = sweep(Math.max(b, 1e-6), u);
      d[(i * N + j) * 4] = this.bend[j] - f + line; // out
      d[(i * N + j) * 4 + 1] = f - line; // in, still to take off where the camera is
    }
    for (let c = 0; c < 2; c++) d[i * N * 4 + c] = d[(i * N + 1) * 4 + c];
    this.bodies.needsUpdate = true;
  }
  dispose(): void { this.main.dispose(); this.bodies.dispose(); this.stars.dispose(); }
}

// ------------------------------------------------------------------------------------------------ drawing
const COMMON = /* glsl */ `
precision highp float; precision highp sampler2D;
#define PI 3.14159265359
uniform float uR0, uTc, uEdge, uRim, uB, uPixel;
uniform sampler2D uMain;
float tableT(float s, float z, out bool outer){ float h = s / max(1. + z, 1e-7); outer = h > uTc; float x = outer ? 1. - uTc / h : 1. - h / uTc; return min(-log(max(x, 8.4e-7)), ${T.toFixed(1)}); }
// Straight-line look-up in t between two entries that are spaced evenly in sqrt(t)
void entry(float t, out int i, out float f){ float g = min(sqrt(t / ${T.toFixed(1)}) * ${(N - 1).toFixed(1)}, ${(N - 1.001).toFixed(3)}); i = int(g); float a = float(i); f = clamp((g * g - a * a) / (2. * a + 1.), 0., 1.); }
vec4 look(sampler2D m, int row, int i, float f){ return mix(texelFetch(m, ivec2(i, row), 0), texelFetch(m, ivec2(i + 1, row), 0), f); }
float keep(float a){ return 1. - smoothstep(.45 * uRim, uRim, a); }
float shown(float a){ return 1. - smoothstep(.85 * uRim, uRim, a); }
`;
const DEPTH_V = /* glsl */ `
#include <logdepthbuf_pars_vertex>
uniform float uDist;
// Everything is drawn at the depth of the hole itself: what stands in front of it stays in front.
void place(vec4 c){ vec4 h = projectionMatrix * vec4(0., 0., -uDist, 1.); float z = clamp(h.z / h.w, -.999999, .999999); gl_Position = vec4(c.xy, z * c.w, c.w);
  #ifdef USE_LOGARITHMIC_DEPTH_BUFFER
  vFragDepth = 1. + uDist; vIsPerspective = 1.;
  #endif
}`;
const SHEET_V = /* glsl */ `${DEPTH_V}
uniform mat3 uBasis; uniform float uReach; varying vec3 vRay;
void main(){
  if (uReach > 0.) { vRay = vec3(position.xy * uReach, 1.); place(projectionMatrix * vec4(mat3(viewMatrix) * (uBasis * vRay), 1.)); }
  else { vec3 e = vec3((position.x + projectionMatrix[2][0]) / projectionMatrix[0][0], (position.y + projectionMatrix[2][1]) / projectionMatrix[1][1], -1.); vRay = (e * mat3(viewMatrix)) * uBasis; place(vec4(position.xy, 0., 1.)); }
}`;

const BACK_F = /* glsl */ `
#include <logdepthbuf_pars_fragment>
${COMMON}
uniform mat3 uBasis; uniform samplerCube uSky; uniform float uDim, uGain, uShift; uniform sampler2D uBodies; uniform int uCount;
uniform vec4 uAt[${BODIES}]; uniform vec4 uHue[${BODIES}]; uniform vec2 uFar[${BODIES}]; varying vec3 vRay;
void main(){
  #include <logdepthbuf_fragment>
  vec3 v = normalize(vRay); float s = length(v.xy); vec2 Y = s > 1e-12 ? v.xy / s : vec2(1., 0.); float a = atan(s, v.z);
  bool outer; float t = tableT(s, v.z, outer); int i; float f; entry(t, i, f);
  vec4 m = look(uMain, 1, i, f); float w = keep(a), beta = a - m.x * w;
  vec3 d = vec3(Y * sin(beta), cos(beta));
  vec3 c = texture(uSky, uBasis * d).rgb * uDim * uGain * vec3(1. / uShift, 1., uShift);
  vec3 lit = vec3(0.); float hide = 0.;
  vec3 X = vec3(0., 0., -1.), Q = vec3(Y, 0.);
  for (int k = 0; k < uCount; k++) {
    // The ray passes the body's distance from the hole here; from there on it is as good as straight.
    vec4 e = look(uBodies, k, i, f); float side = uB * s * uFar[k].y, line = asin(min(side, 1.)), far = max(side, 1.);
    float q = 1e6;
    for (int o = 0; o < 2; o++) {
      if (o == 1 && uFar[k].x < .5) break;
      float p = o == 0 ? PI - a - line + e.x * w : line + e.y - m.y;
      if (p < 0. || (o == 1 && v.z < 0.)) continue;
      vec3 r = cos(p) * X + sin(p) * Q, g = cos(p) * Q - sin(p) * X; float bu = min(side, 1.), cu = sqrt(1. - bu * bu);
      vec3 tangent = (o == 0 ? cu : -cu) * r + bu * g, off = uAt[k].xyz - r * far; float l2 = dot(off, off);
      off -= tangent * dot(off, tangent); if (l2 < 1. + uAt[k].w * uAt[k].w) q = min(q, length(off) / uAt[k].w);
    }
    float z = max(length(vec2(dFdx(q), dFdy(q))), 1e-6); if (q > 1e5 || z > 1e4) continue;
    float on = z < 1. ? clamp((1. - q) / z + .5, 0., 1.) : exp(-q * q / (z * z)) / z;
    float mu = sqrt(max(0., 1. - q * q)); lit = mix(lit, uHue[k].rgb * (.45 + .55 * mu) * 1.15 * min(1., 2.2 / max(uHue[k].r, max(uHue[k].g, uHue[k].b))), on); hide = max(hide, on);
    // Light spread round a bright body, the same look as a glare in the eye
    float h = max(q - 1., 0.); lit += uHue[k].rgb * uHue[k].w * (1. - on) * (.05 * exp(-h * 2.5) + .006 * exp(-h * .6)) * min(1., 1. / z);
  }
  c = c * (1. - hide) + lit;
  float open = smoothstep(-.6, .6, (a - uEdge) / uPixel);
  gl_FragColor = vec4(outer || open > 0. ? c * open : vec3(0.), shown(a));
}`;

const STAR_V = /* glsl */ `${DEPTH_V}
${COMMON}
attribute vec3 aCol; attribute float aMag; uniform mat3 uBasis; uniform sampler2D uStars; uniform float uSide, uRing, uDpr, uDim, uGain, uShift; varying vec3 vC;
void main(){
  vec3 d = normalize(position) * uBasis; float s = length(d.xy), b = atan(s, d.z), g = b * uSide; vec2 Y = s > 1e-9 ? d.xy / s : vec2(1., 0.);
  gl_Position = vec4(2., 2., 2., 1.); gl_PointSize = 1.; vC = vec3(0.);
  if (b > uRim * 1.01) return;
  float q = g / (abs(g) + uRing), x = clamp((1. - q) * ${(M / 2).toFixed(1)} - .5, 0., ${(M - 1.001).toFixed(3)}); vec4 e = mix(texelFetch(uStars, ivec2(int(x), 0), 0), texelFetch(uStars, ivec2(int(x) + 1, 0), 0), fract(x));
  float a = g + e.x; if (a > uRim || a <= uEdge) return;
  // The hole gathers more or less of the star's light: the real magnification of a gravitational lens
  float mu = min(e.y * sin(a) / max(s, 1e-5), 60.) * uGain * shown(a) * uDim; if (mu < 4e-4) return;
  float f = pow(10., -.4 * (aMag - 1.)) * mu;
  vec3 ray = vec3(Y * uSide * sin(a), cos(a)); vec4 c = projectionMatrix * vec4(mat3(viewMatrix) * (uBasis * ray), 1.); if (c.w <= 0.) return; place(c);
  // Same size and light as in the plain sky (scene/sky.ts)
  float size = 1.5 + 3.4 * pow(f, .34); gl_PointSize = min(size, 22.) * uDpr;
  vC = aCol * vec3(1. / uShift, 1., uShift) * 1.25 * min(.95 * pow(f, .38) + .16 * smoothstep(0., .004, f), 3.);
}`;
const STAR_F = /* glsl */ `
#include <logdepthbuf_pars_fragment>
varying vec3 vC; void main(){
  #include <logdepthbuf_fragment>
  float r = length(gl_PointCoord - .5) * 2.; gl_FragColor = vec4(vC * exp(-r * r * 4.2) * smoothstep(1., .7, r), 1.); }`;

const GAS_F = /* glsl */ `
#include <logdepthbuf_pars_fragment>
${COMMON}
uniform sampler2D uPath, uTurn, uGas; uniform vec3 uN, uE1, uE2; uniform float uFine, uFeed, uClock, uHot, uSmall; varying vec3 vRay;
#define LIGHT .95
#define COLS ${COLS.toFixed(1)}
#define ROWS ${ROWS.toFixed(1)}
// Light of a glowing body at temperature T (in units of 6500 K): Planck's law, with the three wavelengths set so that the
// screen colour is right at 4000 K (1 : 0.64 : 0.33). Brightness is squeezed a little, as an eye does, or half the disc is lost.
vec3 glow(float T){ vec3 c = vec3(36.7, 75.7, 220.4) / (exp(min(vec3(3.629, 4.34, 5.4) / max(T, .06), 60.)) - 1.); float l = dot(c, vec3(.21, .72, .07)) + 1e-6; return c * pow(l, -.3) / (1. + .22 * pow(l, .7)); }
float pathU(float row, float p, float b){ float x = clamp(p * (COLS - 1.) / ${TURN.toFixed(2)}, 0., COLS - 1.001); int i = int(x), j = int(row); vec2 f = vec2(fract(x), fract(row));
  float w = mix(mix(texelFetch(uPath, ivec2(i, j), 0).r, texelFetch(uPath, ivec2(i + 1, j), 0).r, f.x), mix(texelFetch(uPath, ivec2(i, j + 1), 0).r, texelFetch(uPath, ivec2(i + 1, j + 1), 0).r, f.x), f.y);
  return w + sin(p) / b; }
// Light of the gas (rgb) and how much it hides (a) in the direction at the angle a from the hole, on the side Y
vec4 gas(float a, vec2 Y){
  float s = sin(a), cz = cos(a); bool outer; float t = tableT(s, cz, outer); int i; float f; entry(t, i, f);
  vec4 m = look(uMain, outer ? 1 : 0, i, f);
  float b = max(uB * s, 1e-4), exitP = PI - a + m.x, start = outer ? m.y : m.x;
  if (!outer && cz < 0.) return vec4(0.);
  bool past = b > ${B_CRIT.toFixed(7)}; float bt = min(-log(max(past ? 1. - ${B_CRIT.toFixed(7)} / b : 1. - b / ${B_CRIT.toFixed(7)}, 8.4e-7)), ${T.toFixed(1)});
  int bi; float bf; entry(bt, bi, bf); vec2 edge = look(uTurn, past ? 1 : 0, bi, bf).xy;
  float row = (past ? ROWS : 0.) + min(sqrt(bt / ${T.toFixed(1)}) * (ROWS - 1.), ROWS - 1.001);
  // The disc's plane crosses this ray's plane at the angle pd, at the slope A
  float ny = dot(uN.xy, Y), nz = -uN.z, A = max(sqrt(ny * ny + nz * nz), 1e-4), pd = atan(-nz, ny);
  float spin = -b * (Y.y * uN.x - Y.x * uN.y);
  const float THICK = .013; float half1 = 2.5 * THICK / A; half1 = half1 < 1. ? asin(half1) : PI * .5;
  // Light that went round the hole several times makes images thinner than the slices in main(): they would only come out as dots
  float fine = 1. - smoothstep(uFine - 1., uFine + .3, t);
  vec3 light = vec3(0.); float clear = 1.;
  for (int o = 0; o < 2; o++) {
    // First the way in, then, if the ray escapes, the way out
    if (o == 0 ? cz < 0. : !outer) continue;
    float p0, p1; if (o == 0) { p0 = max(edge.x, start) - start; p1 = edge.y - start; } else { p0 = exitP - min(edge.y, exitP); p1 = exitP - edge.x; }
    if (p1 <= p0) continue;
    float pn = pd + PI * floor((.5 * (p0 + p1) - pd) / PI + .5); p0 = max(p0, pn - half1); p1 = min(p1, pn + half1); if (p1 <= p0) continue;
    // Looking down on the gas a few steps are plenty; along it, more
    int steps = A > .3 ? 3 : A > .16 ? min(4, STEPS) : STEPS; float dp = (p1 - p0) / float(steps);
    for (int k = 0; k < steps; k++) {
      float p = p0 + (float(k) + .5) * dp, u = pathU(row, o == 0 ? p + start : exitP - p, b); if (u < ${(1 / R_OUT).toFixed(6)} || u > ${(1 / R_IN + 0.004).toFixed(6)}) continue;
      float r = 1. / u, z = A * sin(p - pn) / THICK;
      vec3 at = vec3(Y * sin(p), -cos(p)), go = vec3(Y * cos(p), sin(p)); vec2 flat2 = vec2(dot(at, uE1), dot(at, uE2)); float az = atan(flat2.y, flat2.x) / (2. * PI);
      // How far the pattern moves from one step to the next: the texture is blurred along that line, so steps never show
      float du = (o == 0 ? 1. : -1.) * sqrt(max(1. / (b * b) - u * u + u * u * u, 0.)) * dp / u, daz = dot(uN, cross(at, go)) / max(dot(flat2, flat2), 1e-4) * dp / (2. * PI);
      float turn = pow(3. * u, 1.5), ring = log(r / 3.) * .85;
      // The gas turns faster further in, so any pattern is wound up; two patterns take turns so that it never winds for ever
      float c1 = fract(uClock * .4), c2 = fract(uClock * .4 + .5), mixer = abs(2. * c1 - 1.);
      float foot = uPixel * uR0 * u * .16 / max(A, .12) * (o == 1 && outer && b < 3.6 ? 12. : 1.); vec2 across = vec2(foot * .3, foot);
      float w1 = turn * (c1 * 2.5 + .6), w2 = turn * (c2 * 2.5 + .6);
      float n = mix(textureGrad(uGas, vec2(az - w1, ring), vec2(daz - 1.5 * w1 * du, -.85 * du), across).r, textureGrad(uGas, vec2(az + .37 - w2, ring + .41), vec2(daz - 1.5 * w2 * du, -.85 * du), across).r, mixer);
      float body = smoothstep(3., 3.25, r) * (1. - smoothstep(4. + 3. * uFeed, 7. + 6.5 * uFeed, r * (1.13 - .26 * n)));
      float thin = exp(-.5 * z * z) * body * (.12 + 2.3 * n * n);
      // Length of the path through the gas, in units of the disc's thickness
      float tau = thin * uFeed * 7. * dp * sqrt(1. / (b * b) + u * u * u) / (u * THICK * 2.5066);
      // Doppler shift from the true orbital speed, and the climb out of the hole's gravity, both exact
      float shift = sqrt(1. - 1.5 * u) / (1. - sqrt(.5 * u * u * u) * spin) / sqrt(1. - 1. / uR0);
      float heat = uHot * pow(3. * u, .75) * pow(max(1. - sqrt(3. * u), 0.), .25) / .4877;
      float stop = (1. - exp(-tau)) * (o == 1 ? fine : 1.); light += clear * stop * glow(heat * shift) * (.28 + 1.7 * n * n); clear *= 1. - stop;
    }
  }
  return vec4(light, 1. - clear);
}
void main(){
  #include <logdepthbuf_fragment>
  vec3 v = normalize(vRay); float s = length(v.xy); vec2 Y = s > 1e-12 ? v.xy / s : vec2(1., 0.); float a = atan(s, v.z);
  vec4 c;
  // The photon ring is thinner than a pixel: close to the shadow's edge the pixel is cut into slices
  float e = (a - uEdge) / uPixel;
  if (abs(e) < 3.) { c = vec4(0.); for (int k = 0; k < 8; k++) c += gas(max(a + (float(k) - 3.5) * .16 * uPixel, 1e-7), Y); c /= 8.; }
  else if (abs(e) < 16.) { c = .25 * (gas(a - .375 * uPixel, Y) + gas(a - .125 * uPixel, Y) + gas(a + .125 * uPixel, Y) + gas(a + .375 * uPixel, Y)); }
  else c = gas(a, Y);
  if (c.a < 5e-4) discard;
  gl_FragColor = vec4(c.rgb * uSmall * LIGHT, c.a * uSmall);
}`;

const BLEND = { transparent: true, depthWrite: false, depthTest: true } as const;

export class HoleView {
  readonly group = new THREE.Group();
  readonly lens = new Lens();
  private readonly u: Record<string, THREE.IUniform>;
  private readonly back: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
  private readonly gas: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
  private readonly stars: THREE.Points<THREE.BufferGeometry, THREE.ShaderMaterial>[] = [];
  private readonly none = new THREE.BufferGeometry();
  private clock = 0;

  constructor(big: boolean) {
    const s = tables(); const sheet = new THREE.PlaneGeometry(2, 2);
    const v3 = (): THREE.Vector3 => new THREE.Vector3(); const v4 = (): THREE.Vector4 => new THREE.Vector4();
    this.u = {
      uR0: { value: 100 }, uTc: { value: 0 }, uEdge: { value: 0 }, uRim: { value: 1 }, uRing: { value: 1 }, uB: { value: 1 }, uPixel: { value: 1e-3 }, uDist: { value: 1 }, uDpr: { value: 1 },
      uBasis: { value: new THREE.Matrix3() }, uSky: { value: null }, uDim: { value: 1 }, uGain: { value: 1 }, uShift: { value: 1 },
      uMain: { value: this.lens.main }, uBodies: { value: this.lens.bodies }, uStars: { value: this.lens.stars }, uCount: { value: 0 },
      uAt: { value: Array.from({ length: BODIES }, v4) }, uHue: { value: Array.from({ length: BODIES }, v4) }, uFar: { value: Array.from({ length: BODIES }, () => new THREE.Vector2()) },
      uPath: { value: s.path }, uTurn: { value: s.turn }, uGas: { value: s.gas }, uN: { value: v3() }, uE1: { value: v3() }, uE2: { value: v3() }, uFeed: { value: 0 }, uClock: { value: 0 }, uFine: { value: 6 }, uHot: { value: 1 }, uSmall: { value: 1 },
    };
    const mat = (vertexShader: string, fragmentShader: string, own: Record<string, THREE.IUniform>, more: Partial<THREE.ShaderMaterialParameters>): THREE.ShaderMaterial => new THREE.ShaderMaterial({ ...BLEND, ...more, vertexShader, fragmentShader, uniforms: { ...this.u, ...own } });
    // Order matters and follows the order of creation: bent sky and bodies, then stars, then the gas in front of them.
    this.back = new THREE.Mesh(sheet, mat(SHEET_V, BACK_F, { uReach: { value: 1 } }, { side: THREE.DoubleSide }));
    for (const side of [1, -1]) {
      const m = mat(STAR_V, STAR_F, { uSide: { value: side } }, { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor });
      for (let i = 0; i < 2; i++) this.stars.push(new THREE.Points(this.none, m));
    }
    this.gas = new THREE.Mesh(sheet, mat(SHEET_V, GAS_F, { uReach: { value: 1 } }, { side: THREE.DoubleSide, defines: { STEPS: big ? 6 : 4 }, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor }));
    for (const o of [this.back, ...this.stars, this.gas]) { o.frustumCulled = false; this.group.add(o); }
  }

  /** `look.sky` is Sky.cube: the Milky Way. Its userData carries the catalogue stars, which are bent one by one and stay points. */
  update(look: HoleLook, spot: Spot, f: Frame): void {
    const u = this.u; const r0 = Math.max(1.0005, spot.dist / look.rs); const L = this.lens;
    const feed = Math.min(1, Math.max(0, look.feeding));
    // Far away: nothing is left to see once the whole bent zone is smaller than a pixel or so.
    const ringPx = Math.sqrt(2 / r0) / f.pixel, discPx = feed > 0.004 ? R_OUT / r0 / f.pixel : 0;
    if (ringPx < 0.35 && discPx < 0.35) { this.back.visible = this.gas.visible = false; for (const p of this.stars) p.visible = false; return; }
    L.set(r0);
    u.uR0.value = r0; u.uTc.value = Math.tan(L.edge / 2); u.uEdge.value = L.edge; u.uRim.value = L.rim; u.uRing.value = L.ring; u.uB.value = r0 / Math.sqrt(1 - 1 / r0);
    u.uPixel.value = f.pixel; u.uDist.value = spot.pos.length(); u.uDpr.value = f.dpr;
    const c = spot.pos.clone().normalize(), right = new THREE.Vector3(0, 1, 0); if (Math.abs(c.y) > 0.9) right.set(1, 0, 0); right.cross(c).normalize();
    const up = c.clone().cross(right), B = u.uBasis.value as THREE.Matrix3; B.set(right.x, up.x, c.x, right.y, up.y, c.y, right.z, up.z, c.z);
    const into = (v: THREE.Vector3): THREE.Vector3 => v.set(v.dot(right), v.dot(up), v.dot(c));
    // Light falling to a camera that hangs in the hole's gravity arrives bluer and stronger (energy per area goes as shift^4). Held at 6.
    const shift = 1 / Math.sqrt(1 - 1 / r0); u.uGain.value = Math.min(6, shift ** 4); u.uShift.value = Math.min(1.25, Math.sqrt(shift));
    const extra = look.sky.userData as { stars?: THREE.BufferGeometry[]; dim?: number };
    u.uSky.value = look.sky; u.uDim.value = extra.dim ?? 1;
    const reach = (a: number): number => (a > 1.05 ? 0 : Math.tan(a) * 1.01 + 2 * f.pixel);
    this.back.visible = true; this.back.material.uniforms.uReach.value = reach(L.rim);
    this.stars.forEach((p, i) => { const g = extra.stars?.[i % 2]; p.geometry = g ?? this.none; p.visible = !!g; });
    // Bodies
    const n = Math.min(BODIES, look.seen.length); u.uCount.value = n;
    for (let i = 0; i < n; i++) {
      const b = look.seen[i], R = Math.max(1.2, b.pos.length()), p = into(b.pos.clone()); L.body(i, R);
      (u.uAt.value as THREE.Vector4[])[i].set(p.x / R, p.y / R, p.z / R, Math.max(1e-9, b.r / R));
      (u.uHue.value as THREE.Vector4[])[i].set(...b.color, b.glow);
      (u.uFar.value as THREE.Vector2[])[i].set(p.z > 0 && R < r0 ? 1 : 0, Math.sqrt(1 - 1 / R) / R);
    }
    // Gas
    this.gas.visible = feed > 0.004;
    if (this.gas.visible) {
      const axis = look.tilt.clone().normalize(), e1 = Math.abs(axis.y) < 0.9 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(1, 0, 0); e1.cross(axis).normalize(); const e2 = axis.clone().cross(e1);
      (u.uN.value as THREE.Vector3).copy(into(axis)); (u.uE1.value as THREE.Vector3).copy(into(e1)); (u.uE2.value as THREE.Vector3).copy(into(e2));
      u.uFeed.value = feed; u.uFine.value = Math.min(13, Math.log(L.edge / (0.16 * f.pixel))); u.uHot.value = 1.0 * Math.pow(feed, 0.25);
      // One turn at the inner edge takes 46.2 horizon radii / c. Shown at that speed where the eye can follow it, else slowed or hurried.
      const lap = Math.min(40, Math.max(7, (46.2 * look.rs * 149_597_870.7) / 299_792.458)); this.clock += f.dt / lap; u.uClock.value = this.clock;
      u.uSmall.value = Math.min(1, discPx / 1.5);
      this.gas.material.uniforms.uReach.value = reach(Math.asin(Math.min(1, (R_OUT + 1.2) / r0)) || 2);
    }
  }

  dispose(): void {
    this.lens.dispose(); this.back.geometry.dispose(); this.none.dispose();
    for (const o of [this.back, ...this.stars, this.gas]) o.material.dispose();
    this.group.removeFromParent();
  }
}
