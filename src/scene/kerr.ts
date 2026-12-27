// A black hole that spins, drawn from the equations in src/physics/kerr.ts.
//
// How it stays fast: light is not followed for every point of the screen. The graphics chip follows it for one small map of directions,
// laid out round the edge of the shadow so that the rings of light get as many rows as the wide sky, and every point of the screen looks
// its answer up there. The map depends on the spin, the distance and the height of the camera over the disc, and on nothing else: going
// round the hole, gas that turns, or a picture with more points cost no new map.
// Lengths: GM/c^2 = 1, half a horizon radius of a hole that does not spin.
import * as THREE from 'three';
import type { Frame, HoleLook, Spot } from '../types';
import { MAX_SPIN, edge, eyeAt, flux, horizon, lastOrbit } from '../physics/kerr';
import { exitAngle } from './hole';

const T = 9; // the edge of the shadow is resolved to e^-9 of its size: a twentieth of a pixel when it fills the screen
const EDGE = 129; // points of the shadow's edge from right to left
const BODIES = 8;
const DISC = 90; // the widest disc

// ------------------------------------------------------------------------------------------------ following the light
const PATHS = /* glsl */ `
#define PI 3.14159265359
uniform float uA; uniform vec4 uEye; /* 1/r, sin, cos, N */ uniform vec4 uEye2; /* drag x round, round, sqrt S, sqrt(S D)/r^2 */
struct Ray { float L, K, seen; float u, w; vec3 n, m; };
Ray shoot(vec3 v){ Ray q; q.seen = 1. / (uEye.w - uEye2.x * uEye.y * v.x); q.L = -v.x * uEye2.y * uEye.y * q.seen; float turn = -v.y * uEye2.z * q.seen, side = v.x * uEye2.y * q.seen;
  q.K = turn * turn + side * side - uA * uA * uEye.z * uEye.z; q.u = uEye.x; q.w = v.z * uEye2.w * q.seen; q.n = vec3(uEye.y, 0., uEye.z); q.m = vec3(turn * uEye.z, side, -turn * uEye.y); return q; }
float dragAt(float u, float L){ return -uA * u * (2. - uA * L * u) / max(1. - 2. * u + uA * uA * u * u, 1e-3); }
`;
const MAP_F = /* glsl */ `
precision highp float; precision highp int; precision highp sampler2D;
${PATHS}
uniform sampler2D uEdgeAt; uniform float uMid, uStop, uHole, uOut, uFine; uniform vec2 uSize;
layout(location = 0) out vec4 oSky; layout(location = 1) out vec4 oA; layout(location = 2) out vec4 oB; layout(location = 3) out vec4 oC;
vec3 C; float a2, KK;
float pull(float u){ return u * (C.x + u * (1.5 * C.y + 2. * C.z * u)); }
vec3 bend(vec3 n){ return -(KK + 2. * a2 * n.z * n.z) * n + vec3(0., 0., a2 * n.z); }
void main(){
  float half_ = uSize.x * .5, col = gl_FragCoord.x - .5, row = gl_FragCoord.y - .5; bool outer = col >= half_ - .5; float i = outer ? col - half_ : col;
  float t = ${T.toFixed(1)} * pow(i / (half_ - 1.), 2.), q = row / uSize.y * 2. * PI, e = 1. - exp(-t);
  float at = (q <= PI ? q : 2. * PI - q) / PI * ${(EDGE - 1).toFixed(1)}; int k = min(int(at), ${EDGE - 2}); float rim = mix(texelFetch(uEdgeAt, ivec2(k, 0), 0).r, texelFetch(uEdgeAt, ivec2(k + 1, 0), 0).r, at - float(k));
  vec3 v = vec3(0., 0., -1.);
  if (!outer || i > .5) { vec2 h = vec2(uMid, 0.) + (outer ? rim / e : rim * e) * vec2(cos(q), sin(q)); float s = dot(h, h); v = vec3(2. * h, 1. - s) / (1. + s); }
  Ray r = shoot(v); a2 = uA * uA; float K = r.K; KK = K; C = vec3(a2 - K, 2. * (K - 2. * uA * r.L + a2), -a2 * (K - r.L * r.L));
  float h = 1. / (sqrt(max(K, 0.)) / uFine + .65 / uFine), u = r.u, w = r.w, drag = 0.; vec3 n = r.n, m = r.m;
  vec4 hit[3]; int hits = 0; for (int j = 0; j < 3; j++) hit[j] = vec4(-1., 0., 1., 0.); oSky = vec4(0.); bool gone = false, fell = false; float low = -uOut * .5;
  for (int step_ = 0; step_ < 110; step_++) {
    // Runge-Kutta, fourth order
    float a1 = pull(u), d1 = dragAt(u, r.L); vec3 b1 = bend(n);
    float u2 = u + .5 * h * w, w2 = w + .5 * h * a1, aa2 = pull(u2), d2 = dragAt(u2, r.L); vec3 n2 = n + .5 * h * m, m2 = m + .5 * h * b1, b2 = bend(n2);
    float u3 = u + .5 * h * w2, w3 = w + .5 * h * aa2, a3 = pull(u3), d3 = dragAt(u3, r.L); vec3 n3 = n + .5 * h * m2, m3 = m + .5 * h * b2, b3 = bend(n3);
    float u4 = u + h * w3, w4 = w + h * a3, a4 = pull(u4), d4 = dragAt(u4, r.L); vec3 n4 = n + h * m3, m4 = m + h * b3, b4 = bend(n4);
    float U = u + h / 6. * (w + 2. * w2 + 2. * w3 + w4), W = w + h / 6. * (a1 + 2. * aa2 + 2. * a3 + a4), D = drag + h / 6. * (d1 + 2. * d2 + 2. * d3 + d4);
    vec3 N = n + h / 6. * (m + 2. * m2 + 2. * m3 + m4), M = m + h / 6. * (b1 + 2. * b2 + 2. * b3 + b4);
    if (hits < 3 && n.z * N.z <= 0. && n.z != 0.) {
      float x = n.z / (n.z - N.z); for (int j = 0; j < 4; j++) { float y = 1. - x, f = y * y * ((1. + 2. * x) * n.z + x * h * m.z) + x * x * ((3. - 2. * x) * N.z - y * h * M.z), g = 6. * x * y * (N.z - n.z) + y * (1. - 3. * x) * h * m.z - x * (2. - 3. * x) * h * M.z; x = clamp(x - f / (abs(g) < 1e-12 ? 1e-12 : g), 0., 1.); }
      float y = 1. - x, p = y * y * (1. + 2. * x), o = x * y * y * h, s = x * x * (3. - 2. * x), z = -x * x * y * h; vec2 xy = p * n.xy + o * m.xy + s * N.xy + z * M.xy; float by = p * drag + o * d1 + s * D + z * dragAt(U, r.L), c = cos(by), sn = sin(by);
      hit[hits] = vec4(p * u + o * w + s * U + z * W, p * w + o * a1 + s * W + z * pull(U), normalize(vec2(xy.x * c - xy.y * sn, xy.x * sn + xy.y * c))); hits++;
    }
    if (!gone && U <= 0.) {
      float x = u / (u - U); for (int j = 0; j < 4; j++) { float y = 1. - x, f = y * y * ((1. + 2. * x) * u + x * h * w) + x * x * ((3. - 2. * x) * U - y * h * W), g = 6. * x * y * (U - u) + y * (1. - 3. * x) * h * w - x * (2. - 3. * x) * h * W; x = clamp(x - f / min(g, -1e-12), 0., 1.); }
      float y = 1. - x, p = y * y * (1. + 2. * x), o = x * y * y * h, s = x * x * (3. - 2. * x), z = -x * x * y * h; vec3 at_ = p * n + o * m + s * N + z * M; float by = drag + (D - drag) * x, c = cos(by), sn = sin(by);
      oSky = vec4(normalize(vec3(at_.x * c - at_.y * sn, at_.x * sn + at_.y * c, at_.z)), mix(m.z, M.z, x)); gone = true;
    }
    u = U; w = W; n = N; m = M; drag = D;
    if (u > (outer ? uHole : uStop)) { fell = true; break; } if (gone && (u < low || hits > 2)) break;
  }
  // Where a crossing is missing, the value runs on past the disc's edges, so that looking up between two rays never invents gas
  for (int j = 0; j < 3; j++) { if (j >= hits) hit[j].x = fell ? uStop : low; hit[j].x = clamp(hit[j].x, low, uStop); }
  oA = hit[0]; oB = hit[1]; oC = hit[2];
}`;

// ------------------------------------------------------------------------------------------------ the gas's pattern, made once
const GAS_MAP_F = /* glsl */ `
precision highp float; layout(location = 0) out vec4 o; uniform vec2 uSize;
float h2(vec2 p, vec2 per){ p = mod(p, per); vec3 q = fract(vec3(p.xyx) * vec3(.1031, .1030, .0973)); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float n2(vec2 p, vec2 per){ vec2 i = floor(p), f = fract(p); f = f * f * f * (f * (f * 6. - 15.) + 10.); return mix(mix(h2(i, per), h2(i + vec2(1, 0), per), f.x), mix(h2(i + vec2(0, 1), per), h2(i + vec2(1, 1), per), f.x), f.y); }
float layer(vec2 p, vec2 f, float seed){ return n2(p * f + seed * vec2(17., 31.), f); }
void main(){
  vec2 p = gl_FragCoord.xy / uSize;
  // Eddies push the streaks about; every number of waves is whole, so that the pattern closes round the disc
  vec2 push = vec2(layer(p, vec2(5., 7.), 1.) - .5, layer(p, vec2(7., 9.), 2.) - .5) * vec2(.05, .035) + vec2(layer(p, vec2(17., 23.), 3.) - .5, layer(p, vec2(19., 29.), 4.) - .5) * vec2(.018, .012); vec2 q = p + push;
  float s = 0., a = 0., amp = 1.; vec2 f = vec2(3., 11.); for (int i = 0; i < 7; i++) { float v = layer(q, f, float(i) + 5.); if (i > 1) v = mix(v, 1. - abs(2. * v - 1.), .55); s += v * amp; a += amp; amp *= .74; f = floor(f * vec2(1.9, 2.05)) + 1.; }
  float d = 0., b = 0.; amp = 1.; f = vec2(9., 27.); for (int i = 0; i < 5; i++) { d += amp * layer(q + push * .5, f, float(i) + 20.); b += amp; amp *= .7; f = floor(f * 2.03) + 1.; }
  float big = layer(q, vec2(2., 3.), 40.) * .6 + layer(q, vec2(5., 6.), 41.) * .4;
  o = vec4(clamp((s / a - .52) * 2.7 + .5, 0., 1.), clamp((d / b - .5) * 2.4 + .5, 0., 1.), clamp((big - .5) * 1.8 + .5, 0., 1.), 1.);
}`;

/** The gas as it stands now, laid out by angle (across) and by the logarithm of the distance (up). It turns faster further in, so any pattern is
 *  wound up; two patterns take turns so that it never winds for ever, mixed so that the contrast stays the same. Mixed once a picture. */
const NOW_F = /* glsl */ `
precision highp float; layout(location = 0) out vec4 o; uniform sampler2D uGas; uniform vec2 uNowSize, uSpan; uniform float uClock;
void main(){
  vec2 p = gl_FragCoord.xy / uNowSize; float l = uSpan.x + p.y / uSpan.y, turn = exp(-1.5 * l), c1 = fract(uClock), c2 = fract(uClock + .5), m = abs(2. * c1 - 1.), even = inversesqrt(m * m + (1. - m) * (1. - m)); const vec2 F = vec2(7., 5.);
  vec2 p1 = vec2(p.x - turn * (c1 * 3. + .5), l * .62), p2 = vec2(p.x + .37 - turn * (c2 * 3. + .5), l * .62 + .41); vec3 s = clamp(.5 + ((texture(uGas, p1).rgb - .5) * m + (texture(uGas, p2).rgb - .5) * (1. - m)) * even, 0., 1.);
  float fine = clamp(.5 + ((texture(uGas, p1 * F).g - .5) * m + (texture(uGas, p2 * F).g - .5) * (1. - m)) * even, 0., 1.); o = vec4(clamp(s.r * (.62 + .76 * fine) * (.72 + .56 * s.b) * .75, 0., 1.), s.b, fine, 1.);
}`;

// ------------------------------------------------------------------------------------------------ drawing
const LOOK = /* glsl */ `
precision highp float; precision highp int; precision highp sampler2D;
${PATHS}
uniform sampler2D uSkyMap, uHitA, uHitB, uHitC, uEdgeAt; uniform vec2 uSize; uniform float uMid, uPixel, uRim;
struct Spot2 { bool outer; float g, t, gap; /* pixels from the edge */ ivec4 c; vec2 f; vec2 per; /* cells of the map in one pixel */ };
float rimAt(float q){ float at = abs(q) / PI * ${(EDGE - 1).toFixed(1)}; int k = min(int(at), ${EDGE - 2}); return mix(texelFetch(uEdgeAt, ivec2(k, 0), 0).r, texelFetch(uEdgeAt, ivec2(k + 1, 0), 0).r, at - float(k)); }
Spot2 find(vec2 h, float off){ // off: this many pixels further out
  Spot2 s; vec2 d = h - vec2(uMid, 0.); float px = uPixel * (1. + dot(h, h)) * .5, far = max(length(d) + off * px, 1e-9), q = atan(d.y, d.x), rim = rimAt(q); s.gap = (far - rim) / px; s.outer = far > rim;
  float x = max(s.outer ? 1. - rim / far : 1. - far / rim, 1e-6), n = uSize.x * .5 - 1.; s.t = min(-log(x), ${T.toFixed(1)}); s.g = min(sqrt(s.t / ${T.toFixed(1)}) * n, n - .001);
  float i = floor(s.g), row = fract(q / (2. * PI)) * uSize.y, j = floor(row); s.f = vec2(clamp((s.g * s.g - i * i) / (2. * i + 1.), 0., 1.), row - j); int o = s.outer ? int(uSize.x * .5) : 0; s.c = ivec4(int(i) + o, int(j) % int(uSize.y), int(i) + 1 + o, (int(j) + 1) % int(uSize.y));
  s.per = vec2(min((s.outer ? rim / (far * far) : 1. / rim) / x * n * n / (2. * ${T.toFixed(1)} * max(s.g, .5)) * px, 40.), min(uSize.y / (2. * PI) * px / far, 40.)); return s; }
vec4 take(sampler2D m, Spot2 s){ return mix(mix(texelFetch(m, s.c.xy, 0), texelFetch(m, s.c.zy, 0), s.f.x), mix(texelFetch(m, s.c.xw, 0), texelFetch(m, s.c.zw, 0), s.f.x), s.f.y); }
vec4 take(sampler2D m, Spot2 s, out vec4 dx, out vec4 dy){ vec4 a = texelFetch(m, s.c.xy, 0), b = texelFetch(m, s.c.zy, 0), c = texelFetch(m, s.c.xw, 0), d = texelFetch(m, s.c.zw, 0); dx = mix(b - a, d - c, s.f.y) * s.per.x; dy = mix(c - a, d - b, s.f.x) * s.per.y; return mix(mix(a, b, s.f.x), mix(c, d, s.f.x), s.f.y); }
float keep(float a){ return 1. - smoothstep(.45 * uRim, uRim, a); }
float shown(float a){ return 1. - smoothstep(.85 * uRim, uRim, a); }
`;
const PLACE = /* glsl */ `
#include <logdepthbuf_pars_vertex>
uniform float uDist;
void place(vec4 c){ vec4 h = projectionMatrix * vec4(0., 0., -uDist, 1.); float z = clamp(h.z / h.w, -.999999, .999999); gl_Position = vec4(c.xy, z * c.w, c.w);
  #ifdef USE_LOGARITHMIC_DEPTH_BUFFER
  vFragDepth = 1. + uDist; vIsPerspective = 1.;
  #endif
}`;
const SHEET_V = /* glsl */ `${PLACE}
uniform mat3 uBasis; uniform float uReach; out vec3 vRay;
void main(){
  if (uReach > 0.) { vRay = vec3(position.xy * uReach, 1.); place(projectionMatrix * vec4(mat3(viewMatrix) * (uBasis * vRay), 1.)); }
  else { vec3 e = vec3((position.x + projectionMatrix[2][0]) / projectionMatrix[0][0], (position.y + projectionMatrix[2][1]) / projectionMatrix[1][1], -1.); vRay = (e * mat3(viewMatrix)) * uBasis; place(vec4(position.xy, 0., 1.)); }
}`;
const BACK_F = /* glsl */ `
#include <logdepthbuf_pars_fragment>
${LOOK}
uniform mat3 uBasis, uFrame; uniform samplerCube uSky; uniform float uDim, uGain, uShift; uniform int uCount; uniform vec4 uAt[${BODIES}], uHue[${BODIES}]; in vec3 vRay; out vec4 oC_;
void main(){
  #include <logdepthbuf_fragment>
  vec3 v = normalize(vRay); float a = acos(clamp(v.z, -1., 1.)); vec2 h = v.xy / max(1. + v.z, 1e-6); Spot2 s = find(h, 0.); float open = smoothstep(-.6, .6, s.gap);
  if (open <= 0.) { oC_ = vec4(0., 0., 0., 1.); return; }
  if (!s.outer) { s = find(h, .6 - s.gap); }
  vec4 e = take(uSkyMap, s); vec3 from = normalize(e.xyz), to = uFrame * from, d = normalize(mix(uBasis * v, to, keep(a)));
  vec3 c = texture(uSky, d).rgb * uDim * uGain * vec3(1. / uShift, 1., uShift), lit = vec3(0.); float hide = 0.;
  if (uCount > 0) {
    // Far from the hole the light runs along a line past it, bent only a little more: u = sin p / b + (1 - cos p)^2 / b^2, with p counted from where it comes from
    Ray r = shoot(v); float ss = max(1. - from.z * from.z, 1e-6), S = sqrt(ss); vec3 side = vec3(-from.y, from.x, 0.) / S, down = vec3(from.xy * from.z / S, -S), miss = e.w / S * down + r.L / S * side; float b = max(length(miss), 1e-4); miss /= b;
    for (int k = 0; k < uCount; k++) {
      float R = length(uAt[k].xyz); if (v.z < 0. && R < 1. / uEye.x) continue;
      float x = clamp(b / R, 0., 1.), p = asin(x); p = asin(clamp(x - (1. - cos(p)) * (1. - cos(p)) / b, 0., 1.));
      vec3 off = uAt[k].xyz - R * (cos(p) * from + sin(p) * miss); off -= from * dot(off, from) * step(length(off), .5 * R); float q = length(off) / uAt[k].w + max(b / R - 1., 0.) * R / uAt[k].w;
      float z = max(length(vec2(dFdx(q), dFdy(q))), 1e-6); if (z > 1e4) continue;
      float on = z < 1. ? clamp((1. - q) / z + .5, 0., 1.) : exp(-q * q / (z * z)) / z, mu = sqrt(max(0., 1. - q * q)); lit = mix(lit, uHue[k].rgb * (.45 + .55 * mu) * 1.15 * min(1., 2.2 / max(uHue[k].r, max(uHue[k].g, uHue[k].b))), on); hide = max(hide, on);
      float g = max(q - 1., 0.); lit += uHue[k].rgb * uHue[k].w * (1. - on) * (.05 * exp(-g * 2.5) + .006 * exp(-g * .6)) * min(1., 1. / z);
    }
  }
  oC_ = vec4((c * (1. - hide) + lit) * open, shown(a));
}`;
const STAR_V = /* glsl */ `${LOOK}
${PLACE}
in vec3 aCol; in float aMag; uniform mat3 uBasis, uFrame; uniform float uSide, uRing, uDpr, uDim, uGain, uShift; out vec3 vC;
vec3 comes(vec2 h){ return normalize(take(uSkyMap, find(h, 0.)).xyz); }
void main(){
  gl_Position = vec4(2., 2., 2., 1.); gl_PointSize = 1.; vC = vec3(0.); vec3 d = normalize(position) * uBasis; float s = length(d.xy), b = atan(s, d.z); if (b > uRim * 1.01) return; vec2 Y = s > 1e-9 ? d.xy / s : vec2(1., 0.);
  vec3 star = normalize(position) * uFrame, P = normalize(cross(star, abs(star.z) < .8 ? vec3(0., 0., 1.) : vec3(1., 0., 0.))), Q = cross(star, P);
  // A first guess from a hole without spin, then three steps of Newton in the map
  float g = b * uSide, a = .5 * (g + sqrt(g * g + 4. * uRing * uRing)); vec2 h = Y * uSide * tan(min(a, 2.9) * .5), miss = vec2(1.); mat2 J = mat2(1.); vec2 mid = vec2(uMid, 0.);
  for (int i = 0; i < 4; i++) { vec2 w = h - mid; float far = length(w), rim = rimAt(atan(w.y, w.x)); if (far < rim * 1.0005) { h = mid + w / far * rim * 1.0005; far = rim; } float n = max(far * .012, 1e-7); vec3 p = comes(h), px = comes(h + vec2(n, 0.)), py = comes(h + vec2(0., n));
    miss = vec2(dot(p, P), dot(p, Q)); if (dot(p, star) < 0.) miss = normalize(miss + 1e-9) * 1.5; J = mat2(dot(px - p, P), dot(px - p, Q), dot(py - p, P), dot(py - p, Q)) / n; if (i == 3) break; float det = determinant(J); if (abs(det) < 1e-9) return; vec2 go = -(inverse(J) * miss); h += go * min(1., .5 * far / max(length(go), 1e-9)); }
  if (length(miss) > max(.004, uPixel * 2.)) return; float q = dot(h, h); vec3 ray = vec3(2. * h, 1. - q) / (1. + q); a = acos(clamp(ray.z, -1., 1.)); if (a > uRim) return; float w = keep(a); if (w < 1.) ray = normalize(mix(d, ray, w));
  // The hole gathers more or less of the star's light: the real magnification of a gravitational lens
  float mu = min(4. / ((1. + q) * (1. + q)) / max(abs(determinant(J)), 1e-6), 60.) * uGain * shown(a) * uDim; if (mu < 4e-4) return; mu = mix(uDim, mu, w);
  float f = pow(10., -.4 * (aMag - 1.)) * mu; vec4 c = projectionMatrix * vec4(mat3(viewMatrix) * (uBasis * ray), 1.); if (c.w <= 0.) return; place(c);
  gl_PointSize = min(1.5 + 3.4 * pow(f, .34), 22.) * uDpr; vC = aCol * vec3(1. / uShift, 1., uShift) * 1.25 * min(.95 * pow(f, .38) + .16 * smoothstep(0., .004, f), 3.);
}`;
const STAR_F = /* glsl */ `
#include <logdepthbuf_pars_fragment>
in vec3 vC; out vec4 o; void main(){
  #include <logdepthbuf_fragment>
  float r = length(gl_PointCoord - .5) * 2.; o = vec4(vC * exp(-r * r * 4.2) * smoothstep(1., .7, r), 1.); }`;
const GAS_F = /* glsl */ `
#include <logdepthbuf_pars_fragment>
${LOOK}
uniform sampler2D uNow, uGas, uHeat; uniform float uHeatTo; uniform vec2 uWay; /* the camera's place round the disc */ uniform vec2 uSpan; uniform float uIn, uWide, uSoft, uFeed, uSmall, uLight; in vec3 vRay; out vec4 oC_;
#define THICK .016
// Light of a glowing body at temperature T (in units of 6500 K): Planck's law, with the three wavelengths set so that the screen colour is right at
// 4000 K (1 : 0.64 : 0.33). The brightest gas would hide all the rest, so brightness is squeezed, as an eye does; uLight is the exposure.
vec3 glow(float T){ vec3 c = vec3(36.7, 75.7, 220.4) / (exp(min(vec3(3.629, 4.34, 5.4) / max(T, .06), 60.)) - 1.); float l = dot(c, vec3(.21, .72, .07)) + 1e-6, x = pow(l * uLight, .34); return c / l * 1.6 * x / (1. + .3 * x); }
vec4 gas(vec4 c, vec4 dx, vec4 dy, Ray q){
  float u = c.x; if (u < 1. / (uWide * 1.2) || u > 1. / uIn + .02) return vec4(0.);
  float r = 1. / u, flat_ = sqrt(max(q.K - q.L * q.L, 1e-5)), root = sqrt(u) * u, sh = sqrt(max(1. - 3. * u + 2. * uA * root, 0.)) / ((1. + uA * root) * (1. - q.L / (r * sqrt(r) + uA)));
  vec2 at = normalize(c.zw); float az = atan(at.y * uWay.x + at.x * uWay.y, at.x * uWay.x - at.y * uWay.y) / (2. * PI), lr = log(r / uIn);
  // How far the pattern moves in one pixel, both ways: read off the map itself, so there are no seams
  vec2 dlr = vec2(-dx.x, -dy.x) * r, daz = vec2(at.x * dx.w - at.y * dx.z, at.x * dy.w - at.y * dy.z) / (2. * PI); vec2 gx = vec2(daz.x, dlr.x * uSpan.y), gy = vec2(daz.y, dlr.y * uSpan.y);
  // Slope of the light's way through the layer of gas, in the gas's own frame (exact), and how far it drifts sideways inside
  float mu = clamp(flat_ * sh / r, .03, 1.), run = THICK / flat_, slr = clamp(-c.y * r * run, -.12, .12), saz = clamp((-q.L + dragAt(u, q.L)) * run, -.12, .12) / (2. * PI);
  float blur = min(abs(dlr.x) + abs(dlr.y), .6), body = smoothstep(uIn * (1. - .5 * blur), uIn * (1.07 + .5 * blur), r), thick = max(uFeed, .02) * 3.2 / mu, sum = 0., clear = 1.;
  // Close by, finer streaks than the texture holds
  float near = 1. - smoothstep(.0002, .0009, max(length(gx), length(gy))), grain = 1.; if (near > 0.) { const vec2 F = vec2(23., 17.); grain = 1. + near * (textureGrad(uGas, vec2(az, lr * .62) * F, vec2(daz.x, dlr.x * .62) * F, vec2(daz.y, dlr.y * .62) * F).g - .5) * .9; }
  for (int k = 0; k < 2; k++) { // an upper and a lower layer
    float x = float(k) * 1.1 - .55; vec2 s = textureGrad(uNow, vec2(az + saz * x, (lr + slr * x - uSpan.x) * uSpan.y), gx, gy).rg; float n = s.r / .75 * grain, over = r * exp(slr * x) * (1.16 - .3 * s.g), rest = body * (1. - smoothstep(uWide * uSoft, uWide, over)), stop = 1. - exp(-rest * (.3 + 2.6 * n * n) * thick * .5);
    sum += clear * stop * (.12 + 2.1 * n * n); clear *= 1. - stop;
  }
  float hx = clamp(lr / uHeatTo, 0., 1.) * 126.99; float heat = mix(texelFetch(uHeat, ivec2(int(hx), 0), 0).r, texelFetch(uHeat, ivec2(int(hx) + 1, 0), 0).r, fract(hx)); // Page and Thorne 1974
  return vec4(glow(heat * sh * q.seen) * sum, 1. - clear);
}
vec4 layers(vec2 h, float off, Ray q){
  Spot2 s = find(h, off); vec4 dx, dy, c = take(uHitA, s, dx, dy), sum = gas(c, dx, dy, q), g; if (sum.a > .985) return sum;
  c = take(uHitB, s, dx, dy); g = gas(c, dx, dy, q); sum += g * (1. - sum.a);
  if (s.outer && s.t > .4 && sum.a < .985) { c = take(uHitC, s, dx, dy); g = gas(c, dx, dy, q); sum += g * (1. - sum.a); } return sum;
}
void main(){
  #include <logdepthbuf_fragment>
  vec3 v = normalize(vRay); vec2 h = v.xy / max(1. + v.z, 1e-6); Ray q = shoot(v); vec2 e = h - vec2(uMid, 0.); float gap = (length(e) - rimAt(atan(e.y, e.x))) / (uPixel * (1. + dot(h, h)) * .5); vec4 c;
  // The rings of light close to the shadow's edge are thinner than a pixel: there it is cut into slices
  if (abs(gap) < 3.) { c = vec4(0.); for (int k = 0; k < 6; k++) c += layers(h, (float(k) - 2.5) / 6., q); c /= 6.; } else if (abs(gap) < 14.) c = .5 * (layers(h, -.25, q) + layers(h, .25, q)); else c = layers(h, 0., q);
  if (c.a < 5e-4) discard; oC_ = vec4(c.rgb * uSmall, c.a * uSmall);
}`;

const BLEND = { transparent: true, depthWrite: false, depthTest: true, glslVersion: THREE.GLSL3 } as const;
const PLAIN_V = 'void main(){ gl_Position = vec4(position.xy, 0., 1.); }';
let pattern: THREE.WebGLRenderTarget | undefined;
const PEAK = Math.max(...flux(0, Array.from({ length: 60 }, (_, i) => 8 + i * 0.06))) ** 0.25; // the hottest gas without spin, for a scale of 1 K

export class SpinView {
  readonly group = new THREE.Group();
  /** How often the light has been followed anew: for tests of the speed. */
  maps = 0;
  private readonly u: Record<string, THREE.IUniform>;
  private readonly back: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>; private readonly gas: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>; private readonly stars: THREE.Points<THREE.BufferGeometry, THREE.ShaderMaterial>[] = [];
  private readonly none = new THREE.BufferGeometry(); private readonly map: THREE.WebGLRenderTarget; private readonly rim: THREE.DataTexture; private now: THREE.WebGLRenderTarget | null = null; private readonly mix: THREE.ShaderMaterial; private readonly trace: THREE.ShaderMaterial; private readonly pass = new THREE.Scene(); private readonly flat = new THREE.Camera(); private readonly pen: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
  private clock = 0; private was = [NaN, NaN, NaN, NaN]; private ring = 1;

  constructor(private readonly big: boolean) {
    const sheet = new THREE.PlaneGeometry(2, 2), W = big ? 512 : 320, H = big ? 320 : 192;
    this.map = new THREE.WebGLRenderTarget(W, H, { count: 4, type: THREE.FloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: false, generateMipmaps: false });
    this.rim = new THREE.DataTexture(new Float32Array(EDGE), EDGE, 1, THREE.RedFormat, THREE.FloatType); this.rim.minFilter = this.rim.magFilter = THREE.NearestFilter;
    const v4 = (): THREE.Vector4 => new THREE.Vector4(), m3 = (): THREE.Matrix3 => new THREE.Matrix3(), one = (value: number): THREE.IUniform => ({ value });
    this.u = {
      uA: one(0), uEye: { value: v4() }, uEye2: { value: v4() }, uEdgeAt: { value: this.rim }, uMid: one(0), uStop: one(1), uHole: one(1), uOut: one(1 / 30), uFine: one(0.15), uSize: { value: new THREE.Vector2(W, H) },
      uSkyMap: { value: this.map.textures[0] }, uHitA: { value: this.map.textures[1] }, uHitB: { value: this.map.textures[2] }, uHitC: { value: this.map.textures[3] },
      uPixel: one(1e-3), uRim: one(1), uRing: one(1), uDist: one(1), uDpr: one(1), uBasis: { value: m3() }, uFrame: { value: m3() }, uSky: { value: null }, uDim: one(1), uGain: one(1), uShift: one(1),
      uCount: one(0), uAt: { value: Array.from({ length: BODIES }, v4) }, uHue: { value: Array.from({ length: BODIES }, v4) },
      uGas: { value: null }, uNow: { value: null }, uSpan: { value: new THREE.Vector2(-0.05, 0.5) }, uNowSize: { value: new THREE.Vector2(1, 1) }, uWay: { value: new THREE.Vector2(1, 0) }, uIn: one(6), uWide: one(28), uSoft: one(0.5), uFeed: one(0), uClock: one(0), uHeat: { value: null }, uHeatTo: one(1), uSmall: one(1), uLight: one(0.8),
    };
    const mat = (vertexShader: string, fragmentShader: string, own: Record<string, THREE.IUniform>, more: Partial<THREE.ShaderMaterialParameters>): THREE.ShaderMaterial => new THREE.ShaderMaterial({ ...BLEND, ...more, vertexShader, fragmentShader, uniforms: { ...this.u, ...own } });
    const add = { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor } as const;
    this.trace = mat(PLAIN_V, MAP_F, {}, { transparent: false, depthTest: false }); this.mix = mat(PLAIN_V, NOW_F, {}, { transparent: false, depthTest: false }); this.pen = new THREE.Mesh(sheet, this.trace); this.pen.frustumCulled = false; this.pass.add(this.pen);
    // Order matters and follows the order of creation: bent sky and bodies, then stars, then the gas in front of them
    this.back = new THREE.Mesh(sheet, mat(SHEET_V, BACK_F, { uReach: one(1) }, { side: THREE.DoubleSide }));
    for (const side of [1, -1]) { const m = mat(STAR_V, STAR_F, { uSide: one(side) }, { ...add, blendDst: THREE.OneFactor }); for (let i = 0; i < 2; i++) this.stars.push(new THREE.Points(this.none, m)); }
    this.gas = new THREE.Mesh(sheet, mat(SHEET_V, GAS_F, { uReach: one(1) }, { side: THREE.DoubleSide, ...add, blendDst: THREE.OneMinusSrcAlphaFactor }));
    for (const o of [this.back, ...this.stars, this.gas]) { o.frustumCulled = false; this.group.add(o); }
  }

  private paint(r: THREE.WebGLRenderer, to: THREE.WebGLRenderTarget, m: THREE.ShaderMaterial): void { const was = r.getRenderTarget(), auto = r.autoClear; this.pen.material = m; r.autoClear = false; r.setRenderTarget(to); r.render(this.pass, this.flat); r.setRenderTarget(was); r.autoClear = auto; }

  /** The heat of the gas against its distance, from the food alone: more spin leaves it as it was far out and makes the middle hotter. `kelvin`: see heatScale in physics/kerr.ts. */
  private hot = [NaN, NaN, NaN]; private readonly heat = new THREE.DataTexture(new Float32Array(128), 128, 1, THREE.RedFormat, THREE.FloatType);
  private warm(a: number, kelvin: number, wide: number): void {
    if (this.hot[0] === a && this.hot[1] === kelvin && this.hot[2] === wide) return; this.hot = [a, kelvin, wide]; const r0 = lastOrbit(a), to = Math.log((wide * 1.3) / r0), T = flux(a, Array.from({ length: 128 }, (_, i) => r0 * Math.exp((to * i) / 127))).map((q) => (kelvin * Math.pow(q, 0.25)) / 6500);
    (this.heat.image.data as Float32Array).set(T); this.heat.needsUpdate = true; this.u.uHeat.value = this.heat; this.u.uHeatTo.value = to;
    // Exposure: chosen so that gas as hot as the hottest, seen from above, is just short of white
    const top = Math.max(0.06, ...T), l = [36.7, 75.7, 220.4].map((q, i) => q / Math.expm1([3.629, 4.34, 5.4][i] / top)); this.u.uLight.value = 0.1 / (0.21 * l[0] + 0.72 * l[1] + 0.07 * l[2]);
  }

  /** Units of `look.seen`: horizon radii of a hole without spin, as for HoleView. */
  update(look: HoleLook, spot: Spot, f: Frame, renderer: THREE.WebGLRenderer): void {
    const u = this.u, a = Math.min(MAX_SPIN, Math.max(0, look.spin ?? 0)), r0 = Math.max(horizon(a) * 1.02, (2 * spot.dist) / look.rs), feed = Math.min(1, Math.max(0, look.feeding)), wide = Math.min(DISC, look.wide ?? 2 * (7 + 6.5 * feed));
    const ringPx = 2 / Math.sqrt(r0) / f.pixel, discPx = feed > 0.004 ? wide / r0 / f.pixel : 0; if (ringPx < 0.35 && discPx < 0.35) { this.back.visible = this.gas.visible = false; for (const p of this.stars) p.visible = false; return; }
    if (!pattern) {
      const w = this.big ? 2048 : 1024, h = this.big ? 2048 : 1024; pattern = new THREE.WebGLRenderTarget(w, h, { depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, anisotropy: 4 });
      const m = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: PLAIN_V, fragmentShader: GAS_MAP_F, depthTest: false, depthWrite: false, uniforms: { uSize: { value: new THREE.Vector2(w, h) } } }); this.paint(renderer, pattern, m); m.dispose();
    } u.uGas.value = pattern.texture;
    // The camera's own directions: x to the right, y the way the axis points, z at the hole
    const c = spot.pos.clone().normalize(), axis = look.tilt.clone().normalize(), out = c.clone().negate(), cos = Math.max(-1, Math.min(1, out.dot(axis))), th = Math.min(Math.PI - 1e-3, Math.max(1e-3, Math.acos(cos))), wayX = out.clone().addScaledVector(axis, -cos);
    if (wayX.lengthSq() < 1e-8) wayX.set(1, 0, 0).addScaledVector(axis, -axis.x); wayX.normalize(); const wayY = axis.clone().cross(wayX), up = axis.clone().multiplyScalar(Math.sin(th)).addScaledVector(wayX, -Math.cos(th)), right = wayY;
    (u.uBasis.value as THREE.Matrix3).set(right.x, up.x, c.x, right.y, up.y, c.y, right.z, up.z, c.z); (u.uFrame.value as THREE.Matrix3).set(wayX.x, wayY.x, axis.x, wayX.y, wayY.y, axis.y, wayX.z, wayY.z, axis.z);
    const e1 = new THREE.Vector3(Math.abs(axis.x) < 0.9 ? 1 : 0, Math.abs(axis.x) < 0.9 ? 0 : 1, 0); e1.addScaledVector(axis, -e1.dot(axis)).normalize(); (u.uWay.value as THREE.Vector2).set(wayX.dot(e1), wayX.dot(axis.clone().cross(e1)));
    // A new map only when something that bends light has changed by more than could be seen
    const now = [a, Math.log(r0), th, wide], slack = f.pixel * 0.25; if (!now.every((v, i) => Math.abs(v - this.was[i]) <= (i === 1 || i === 2 ? slack : 1e-6))) {
      this.was = now; this.maps++; const e = eyeAt(a, r0, th), E = edge(e, EDGE); (u.uEye.value as THREE.Vector4).set(1 / r0, Math.sin(th), Math.cos(th), e.N); (u.uEye2.value as THREE.Vector4).set(e.drag * e.round, e.round, Math.sqrt(e.S), Math.sqrt(e.S * e.D) / (r0 * r0));
      (this.rim.image.data as Float32Array).set(E.far); this.rim.needsUpdate = true; u.uA.value = a; u.uMid.value = E.mid; u.uIn.value = lastOrbit(a); u.uWide.value = wide; u.uOut.value = 1 / wide; u.uHole.value = 0.999 / horizon(a); u.uStop.value = Math.min(0.995 / horizon(a), 1.4 / lastOrbit(a));
      let lo = 1e-7, hi = Math.PI / 2; for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2, x = exitAngle(r0 / 2, m); if (!(x < Math.PI)) lo = m; else hi = m; } this.ring = hi; u.uRing.value = hi; u.uRim.value = 6 * hi;
      this.paint(renderer, this.map, this.trace);
    }
    u.uPixel.value = f.pixel; u.uDist.value = spot.pos.length(); u.uDpr.value = f.dpr;
    const blue = 1 / Math.sqrt(Math.max(0.02, 1 - 2 / r0)); u.uGain.value = Math.min(6, blue ** 4); u.uShift.value = Math.min(1.25, Math.sqrt(blue));
    const extra = look.sky.userData as { stars?: THREE.BufferGeometry[]; dim?: number }; u.uSky.value = look.sky; u.uDim.value = extra.dim ?? 1;
    const reach = (x: number): number => (x > 1.05 ? 0 : Math.tan(x) * 1.01 + 2 * f.pixel); this.back.visible = true; this.back.material.uniforms.uReach.value = reach(6 * this.ring); this.stars.forEach((p, i) => { const g = extra.stars?.[i % 2]; p.geometry = g ?? this.none; p.visible = !!g; });
    const n = Math.min(BODIES, look.seen.length); u.uCount.value = n; for (let i = 0; i < n; i++) { const b = look.seen[i], p = b.pos; (u.uAt.value as THREE.Vector4[])[i].set(2 * p.dot(wayX), 2 * p.dot(wayY), 2 * p.dot(axis), Math.max(1e-9, 2 * b.r)); (u.uHue.value as THREE.Vector4[])[i].set(...b.color, b.glow); }
    this.gas.visible = feed > 0.004; if (!this.gas.visible) return;
    u.uFeed.value = feed; u.uSoft.value = look.wide ? 0.55 : (4 + 3 * feed) / (7 + 6.5 * feed); this.warm(a, look.kelvin ?? (6500 * Math.pow(feed, 0.25)) / PEAK, wide); u.uSmall.value = Math.min(1, discPx / 1.5); this.gas.material.uniforms.uReach.value = reach(r0 > wide * 1.6 ? Math.asin((wide * 1.22) / r0) + 4 / r0 : 2);
    // One turn at the inner edge, 2 pi (r^1.5 + a) GM/c^3. Shown at that speed where the eye can follow it, else slowed or hurried.
    const lap = Math.min(40, Math.max(7, (Math.PI * (lastOrbit(a) ** 1.5 + a) * look.rs * 149_597_870.7) / 299_792.458)); this.clock += (f.dt / lap) * 0.4; u.uClock.value = this.clock % 1;
    // The pattern as large as it can be seen, no larger
    const span = Math.log((wide * 1.3) / lastOrbit(a)) + 0.05, w = Math.min(this.big ? 1536 : 1024, discPx > 400 ? 1536 : discPx > 150 ? 1024 : 512), h = w / 3; (u.uSpan.value as THREE.Vector2).set(-0.05, 1 / span); (u.uNowSize.value as THREE.Vector2).set(w, h);
    if (this.now?.width !== w) { this.now?.dispose(); this.now = new THREE.WebGLRenderTarget(w, h, { depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, wrapS: THREE.RepeatWrapping, anisotropy: this.big ? 8 : 4 }); u.uNow.value = this.now.texture; }
    this.paint(renderer, this.now, this.mix);
  }

  dispose(): void { this.map.dispose(); this.now?.dispose(); this.heat.dispose(); this.rim.dispose(); this.back.geometry.dispose(); this.none.dispose(); for (const o of [this.back, ...this.stars, this.gas]) o.material.dispose(); this.trace.dispose(); this.mix.dispose(); this.group.removeFromParent(); }
}
