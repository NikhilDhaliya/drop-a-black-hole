// What a dying star throws out: the first light and the fireball of a supernova, the cloud it leaves and the web of
// threads that cloud turns into; the soft shell of a planetary nebula; the flash and the faint, short glow of a star that
// fell straight into a black hole. One quad, the gas added up along each line of sight through two blocks of noise (blast-noise.ts).
// Everything is measured in blast radii (radius = the star's radius + speed x time), so the gas keeps its pattern as
// it grows, and every picture depends only on the time since the end: nothing here moves by the clock on the wall.
// Sources for the numbers and the ideas are listed in docs/credits-starlook.md.
import * as THREE from 'three';
import { YEAR_S, kms, type Blast, type Death, type Frame, type Spot } from '../types';
import { BOUND_VERT, blackbody, glowOf } from './star';
import { blastNoise, type BlastNoise } from './blast-noise';

const HEAD = /* glsl */ `
precision highp float;
precision highp sampler3D;
uniform sampler3D uSoft; // slow fields: r, g sheets; b heaps and clouds; a wide
uniform sampler3D uFine; // detail: r knots, g net of threads, b wisps, a cloud detail
uniform vec3 uCn;    // centre of the blast seen from the camera, in blast radii
uniform float uPix;  // angle of one pixel
uniform float uOut;  // where the drawing ends, blast radii
varying vec3 vDir;
const mat3 TURN = mat3(.36, .48, -.8, -.8, .6, 0., .48, .64, .6);
const vec3 RED = vec3(1., .12, .085);  // hydrogen and nitrogen light
const vec3 DEEP = vec3(.8, .035, .02); // sulphur light
const vec3 TEAL = vec3(.05, .86, .62); // oxygen light
// The slow block is read at its full grain only near the camera, where the creases between coarser cells would show.
vec4 soft(vec3 q, float l){ return textureLod(uSoft, q, l); }
float grain(float t){ return clamp(log2(max(t * uPix, 1e-9) * 410.) + 1., 0., 1.); }
vec4 fine(vec3 q, float l){ return textureLod(uFine, q, l); }
float ign(vec2 p){ return fract(52.9829189 * fract(dot(p, vec2(.06711056, .00583715)))); }
// A sheet of gas is where a slow field g passes through 0, and it shines as (1 + (g / e)^2)^-1.5. Between two readings
// along the line of sight g is taken to change evenly, and the light of that stretch is added up exactly, so a sheet
// far thinner than a step is neither missed nor grainy. F is the sum of that light up to x = g / e. Per unit of length.
float F(float x){ return x * inversesqrt(1. + x * x); }
float thin(float g0, float g1, float f0, float f1, float e){
  float dg = g1 - g0, q = g0 / e;
  return abs(dg) < 1e-3 * e ? pow(1. + q * q, -1.5) : e * (f1 - f0) / dg;
}
// How much a sheet is seen from its edge over a stretch of length seg: 1 along it, little straight through it.
float edgeOn(float g0, float g1, float e, float seg){ return min(40. * e * seg / max(abs(g1 - g0), 1e-6), 1.); }
// Gas right in front of the camera would fill the whole picture with one colour: it fades out in the last stretch.
float near(float t){ return smoothstep(.01, .2, t); }
`;

// ------------------------------------------------------------------------------------------------ supernova, and the failed one
const BURST = HEAD + /* glsl */ `
#ifdef FAST
#define MAXN 28
#else
#define MAXN 48
#endif
#define STEP uStep
uniform float uStep; // length of one step along the line of sight, blast radii
#define FS .8
#define FD 1.5
uniform vec4 uFire;  // fireball: radius, how solid, time since first light in crossings of the star by light, heaps
uniform vec3 uHot;   // light of the fireball
uniform vec3 uCold;  // the skin of the star before the light breaks out
uniform float uSkin; // 0: the star as it was is drawn behind this, 1: it is not
uniform vec3 uDull;  // how fast each colour of that skin falls towards its edge
uniform vec3 uFx;    // how much faster each colour falls where the fire is cooler
uniform vec4 uGlare; // strength, width in fireball radii, soft edge, width in pixels
uniform vec4 uCloud; // the cloud of the first years: light, how thick, how clumped, dust
uniform vec4 uEmber; // its colour, and how far the heat of the middle reaches
uniform vec4 uWeb;   // threads: light, thickness of a sheet, knots, net
uniform vec4 uRope;  // sheets seen from the edge: light; how patchy the whole shell is; width of the threads; how much oxygen light
uniform vec4 uShell; // where the threads are: from, full from, full to, to (blast radii)
uniform vec4 uRim;   // outer skins: light, thickness, how many more lie inside the first, haze inside the shell
uniform vec4 uSync;  // glow fed by a neutron star: light, size; the heat of radioactive decay in the very middle; 0
#define RD .045
// The outer skins: one where g is 0 and more at every RD further in. The sum of their light up to g (see F).
float skins(float g, float e){ float y = g / RD, id = clamp(floor(y + .5), -ceil(uRim.z), 0.); return 2. * id + F((y - id) * RD / e); }
float erf(float x){ float x2 = x * x; return sign(x) * sqrt(1. - exp(-x2 * (1.2732 + .147 * x2) / (1. + .147 * x2))); }
float glowAt(vec3 p){ vec4 n = soft(TURN * p * FS + vec3(.13, .37, .71), 1.); return .45 + 1.1 * smoothstep(.3, .75, n.b + .5 * (n.a - .5)); }
uniform vec2 uZone;  // nothing shines inside x or outside y
uniform vec3 uSide;  // the side of the shell that ran into more gas and shines most

// Wide and slow over the sky of the blast: where the shell bulges (the value), where it is torn away (holes).
float lobes(vec3 u, out float holes){
  float d1 = dot(u, vec3(.8, .36, -.48)), d2 = dot(u, vec3(-.31, .81, .5)), d3 = dot(u, vec3(.53, -.46, .71)), d4 = dot(u, vec3(-.7, .1, .71)), d5 = dot(u, vec3(.2, .9, -.39));
  float s = 2.6 * d1 * d2 + 1.1 * d3 * (3. * d4 * d4 - 1.);
  holes = smoothstep(-.9, .4, 2.4 * d5 * d1 - 1.7 * d2 * d4 + .5 * s + .15);
  return s;
}

// What is read at one place on the line of sight.
struct Probe { vec3 p; float r, rr, s, holes, side; vec4 n; float gA, gB, gR; };
Probe probe(vec3 p, float t){
  Probe q; q.p = p; q.r = length(p);
  vec3 u = p / max(q.r, 1e-4);
  q.s = lobes(u, q.holes);
  q.rr = q.r / (.93 + .05 * clamp(q.s, -2., 2.));
  q.side = .4 + 1.2 * smoothstep(-.5, .9, dot(u, uSide) + .3 * q.s);
  q.n = soft(TURN * p * FS + vec3(.13, .37, .71), grain(t));
  q.gA = q.n.r - .5; q.gB = q.n.g - .5;
  q.gR = q.rr * (1. - .2 * (q.n.a - .5) - .1 * (q.n.b - .5)) - 1.;
  return q;
}

void main(){
  vec3 d = normalize(vDir), o = -uCn;
  float tca = -dot(o, d), D = length(o);
  float b2 = max(D * D - tca * tca, 0.), b = sqrt(b2);
  vec3 col = vec3(0.), back = vec3(0.);
  float T = 1., cover = 0., far = 1e9, veil = 0., Tb = -1.; // far: where the line meets the fireball; veil: how much shows of what lies behind that
  float dither = (ign(gl_FragCoord.xy) - .5) / 255.;

  // ---- the fireball: a ball you cannot see into, soft at the edge
  if (uFire.y > 0.) {
    float rp = uFire.x, hit, mu; vec3 n;
    vec3 nc = o / max(D, 1e-5);
    if (D < rp * .94) { hit = 1.; n = d; mu = 1.; far = 0.; } // the camera is inside the fire
    else {
      float px = uPix * D;
      // the outline is lumpy: heaps stand out of it
      vec4 e1 = soft(TURN * normalize(o + d * tca + d * 1e-4) * rp * .7 + .21, 1.);
      float rl = rp * (1. + uFire.w * smoothstep(.5, .95, b / rp) * ((e1.a - .5) * .2 + (e1.b - .5) * .1));
      float edge = max(px * 1.2, rl * uGlare.z);
      hit = tca > 0. ? smoothstep(rl + edge, rl - edge * .7, b) : 0.;
      float h = sqrt(max(rl * rl - b2, 0.));
      n = (o + d * (tca - h)) / rl; mu = h / rl;
      if (hit > 0.) { far = tca - h; veil = mix(1., (1. - uFire.y) * (1. - uFire.y), hit); }
      float w = uGlare.y * rp + uGlare.w * px, hh = max(b - rl, 0.) / w;
      col += uHot * pow(vec3(.5), uFx - uFx.x) * uFire.y * step(0., tca) * uGlare.x * pow(1. + hh, -3.) * (1. - smoothstep(uOut * .6, uOut, b)) * (1. - hit);
    }
    if (hit > 0.) {
      vec3 ps = n * rp;
      vec4 m = soft(TURN * ps * .75 + .21, 1.), m2 = fine(ps * .9 + .4, 2.5);
      // light that left the edge of the disc has further to come than light from its middle
      float tau = uFire.z - (1. - dot(n, nc)) + .05 * (m.b - .5) + .03 * (m2.a - .5);
      float lit = smoothstep(0., .4, tau);
      // heaps of gas, and the hotter rifts between them
      float heap = (m.b - .5) * 3. + (m2.a - .5) * 1.6 + (m2.r - .3) * .8;
      float x = (1. - uFire.w * (.34 * heap + .1)) * (.5 + .5 * mu);
      float xc = clamp(x, .03, 1.), xo = max(x - 1., 0.);
      vec3 hot = uHot * pow(vec3(xc), uFx) * (1. + xo * vec3(.8, 1., 1.2));
      // the skin of the star before: large soft cells, darker and redder at the edge
      vec3 dull = uCold * pow(vec3((.62 + .38 * smoothstep(.2, .8, m.b + .35 * (m2.a - .5))) * (.35 + .65 * mu)), uDull);
      // it heats through orange and white before it turns blue
      // (while the star itself is still drawn behind it, the skin that is not lit yet is the star's own)
      back = (dull * (1. - lit) * uSkin + hot * pow(vec3(lit), vec3(.6, 1.2, 2.4))) * hit * uFire.y; cover = hit * uFire.y * mix(lit, 1., uSkin);
    }
  }

  // ---- the gas, added up from the camera outward
  float h2 = uZone.y * uZone.y - b2;
  if (uZone.y > 0. && h2 > 0.) {
    float h = sqrt(h2), ta = max(tca - h, 0.), tb = veil > 0. ? tca + h : min(tca + h, far);
    if (tb > ta) {
      float e = uWeb.y, eR = uRim.y;
      float lod0 = log2(max(uPix * FD * 128., 1e-6));
      Probe a = probe(o + d * ta, ta); bool had = true;
      vec3 fa = vec3(F((a.gA + .1) / e), F((a.gA - .13) / e), F(a.gB / e)); vec2 fr = vec2(skins(a.gR, eR), skins(a.gR - 2. * eR, 1.6 * eR));
      float tp = ta, k0 = floor((ta - tca) / STEP) + 1.;
      vec4 fcl = uCloud.x > 0. ? fine(TURN * a.p * FD * .55 + .3, 1.2) : vec4(.5);
      for (int i = 0; i < MAXN; i++) {
        float t = min(tca + (k0 + float(i)) * STEP, tb), seg = t - tp;
        vec3 p = o + d * t; float r2 = dot(p, p);
        bool on = r2 < uZone.y * uZone.y && r2 > uZone.x * uZone.x;
        if (on || had) {
          Probe c = probe(p, t);
          vec3 ga = vec3(a.gA + .1, a.gA - .13, a.gB), gc = vec3(c.gA + .1, c.gA - .13, c.gB);
          vec3 fc = vec3(F(gc.x / e), F(gc.y / e), F(gc.z / e)); vec2 fq = vec2(skins(c.gR, eR), skins(c.gR - 2. * eR, 1.6 * eR));
          if (had && seg > 1e-5) {
            float rr = .5 * (a.rr + c.rr), r = .5 * (a.r + c.r), side = .5 * (a.side + c.side), holes = .5 * (a.holes + c.holes);
            vec4 n = .5 * (a.n + c.n);
            float tm = .5 * (tp + t), lod = max(lod0 + log2(max(tm, 1e-4)) - .7, 0.);
            vec3 em = vec3(0.); float dust = 0.;

            // the cloud of the first years: lit from inside by radioactive decay, clumped more and more
            if (uCloud.x > 0.) {
              if (mod(k0 + float(i), 2.) < .5) fcl = fine(TURN * c.p * FD * .55 + .3, max(lod, 1.2)); // soft enough to be read at every other step
              vec4 f = fcl;
              float lump = n.b + (f.a - .5) * .6 + (f.b - .25) * .2;
              float dens = (1. - smoothstep(.3, .95, rr + (lump - .5) * .7 * uCloud.z)) * mix(1., 2.6 * smoothstep(.44 - .08 * uCloud.z, .52 + .2 * uCloud.z, lump), uCloud.z);
              float heat = .12 + 1.6 * exp(-r * r / (uEmber.a * uEmber.a)) + 2.5 * uSync.z * exp(-r * r / .02);
              em += uEmber.rgb * mix(vec3(1.), vec3(1.5, 1.3, .9), uSync.z * exp(-r * r / .04)) * dens * heat * uCloud.x * (1. + .45 * uCloud.y);
              dust += dens * uCloud.y + uCloud.w * smoothstep(.5, .64, lump + .15 * (f.r - .2)) * (1. - smoothstep(.2, .6, rr)) * 2.;
            }

            // (the glow a neutron star feeds is added after the loop, without steps)

            // sheets of gas, and the threads and knots in them
            float ragged = rr + .4 * (n.b - .5) + .25 * (n.a - .5);
            float shell = smoothstep(uShell.x, uShell.y, rr + .5 * (n.a - .5)) * (1. - smoothstep(uShell.z, uShell.w, ragged)) * mix(1., holes, .7) * side * uWeb.x;
            if (shell > .002) {
              vec3 w = vec3(thin(ga.x, gc.x, fa.x, fc.x, e), thin(ga.y, gc.y, fa.y, fc.y, e), thin(ga.z, gc.z, fa.z, fc.z, e));
              float warm0 = rr * 1.05 - .28 + (n.a - .5) * 1.4;
              float bank = mix(1., 3.2 * smoothstep(.47, .64, n.b + .6 * (n.g - .5)), uRope.y) * (.25 + 1.5 * smoothstep(.36, .62, n.b));
              for (int k = 0; k < 3; k++) {
                float wk = w[k];
                if (wk > .06) {
                  // the detail is read where the sheet is crossed
                  float g0 = ga[k], g1 = gc[k];
                  float fx = g0 * g1 < 0. ? g0 / (g0 - g1) : abs(g0) < abs(g1) ? 0. : 1.;
                  vec4 f = fine(TURN * mix(a.p, c.p, fx) * FD + .17 + .31 * float(k), lod);
                  float net = 1. - smoothstep(.02, .07 + .05 * lod, f.g);
                  float wisp = smoothstep(.42, .85, f.b);
                  // threads: where this sheet meets the level surfaces of the other field. Each has its own width; some are missing.
                  float ot = (k < 2 ? mix(a.gB, c.gB, fx) : mix(a.gA, c.gA, fx)) / .15 + .37 * float(k) + (f.a - .5) * .5, id = floor(ot + .5);
                  float hsh = fract(sin(id * 12.9898 + float(k) * 4.1) * 43758.5453);
                  float wd = (.035 + .16 * hsh * hsh) * uRope.z, wmin = 14. * uPix * tm, we = max(wd, wmin);
                  float dd = abs(ot - id) / we;
                  float thread = step(.3, hsh) * (wd / we) / (1. + dd * dd * dd * dd) * (.35 + 1.5 * wisp + .8 * net);
                  float knot = smoothstep(.4, .75, f.r) * (.2 + thread + net);
                  // a sheet seen from its edge piles up into a bright rope, oxygen's light on one face and hydrogen's on the other
                  float rope = wk * edgeOn(g0, g1, e, seg) * (.4 + 1.2 * f.a) * uRope.x;
                  float face = smoothstep(-1.2, 1.2, (g0 + g1) / e);
                  float warm = smoothstep(.25, .8, warm0 + (f.a - .5) * .5);
                  vec3 c3 = mix(RED + DEEP * .4, TEAL * 1.1 + RED * .3, (1. - warm) * uRope.w);
                  em += (c3 * (.006 + uWeb.w * (3. * thread + .5 * net + .15 * wisp) + uWeb.z * 4. * knot) + mix(TEAL * 1.1 + RED * .1, RED + DEEP * .5, smoothstep(.2, .55, mix(face, warm, .3))) * rope + vec3(.9, .7, .5) * 2. * knot * uWeb.z)
                    * wk * bank * shell * smoothstep(.06, .12, wk);
                }
              }
              em += mix(TEAL, RED, smoothstep(.3, .75, warm0)) * (w.x + w.y + w.z) * .006 * shell;
            }

            // the outer skins, where the blast meets the gas between the stars: thin rippled sheets one inside the other,
            // lit in wide patches, seen as bundles of fine lines where the eye looks along them. Oxygen's light runs ahead of hydrogen's.
            if (uRim.x > 0. && max(a.gR, c.gR) > -RD * ceil(uRim.z) - .03 && min(a.gR, c.gR) < .04) {
              // which skin: the one this stretch passes through, or else the nearest
              float gm = .5 * (a.gR + c.gR), y0 = a.gR / RD, y1 = c.gR / RD, kx = floor(max(y0, y1)), deep = -ceil(uRim.z);
              float crossed = step(min(y0, y1), kx) * step(deep - .5, kx) * step(kx, .5);
              float id = clamp(crossed > .5 ? kx : floor(gm / RD + .5), deep, 0.), hsh = fract(sin(id * 7.31 + 1.7) * 43758.5453);
              float dg = c.gR - a.gR, q0 = (gm - id * RD) / eR, flat0 = step(abs(dg), 1e-3 * eR);
              float wr = mix(eR * (fq.x - fr.x) / (dg + flat0), pow(1. + q0 * q0, -1.5), flat0);
              float wt = (1. - flat0) * 1.6 * eR * (fq.y - fr.y) / (dg + flat0);
              float part = smoothstep(.5, .66, n.a + .35 * (hsh - .5) + .4 * (n.g - .5)) * side * side * mix(1., holes, .6) * clamp(uRim.z + id + 1., 0., 1.)
                * max(crossed, smoothstep(.5, .32, abs(gm / RD - id) * step(gm, 0.) * step(deep * RD, gm)));
              if ((wr + wt) * part > .02) {
                float g0 = a.gR - id * RD, g1 = c.gR - id * RD;
                float fx = g0 * g1 < 0. ? g0 / (g0 - g1) : abs(g0) < abs(g1) ? 0. : 1.;
                vec4 f = fine(mix(a.p, c.p, fx) * FD * 1.3 + .61, max(lod + .5, 1.)); // read soft: seen from near, the finest grain of the block would show as facets
                float ed = edgeOn(a.gR, c.gR, eR, seg);
                float oxy = smoothstep(.45, .55, n.g + .25 * (mod(-id, 2.) - .5) + .3 * (f.a - .5));
                em += (mix((RED + DEEP * .3) * 1.7, TEAL * .9 + vec3(.05, .1, .25), oxy) * wr * (ed + .1) + TEAL * wt * min(1.6 * ed, 1.) * .15) * part * (.4 + 1.4 * smoothstep(.2, .7, f.b)) * uRim.x;
              }
            }
            em += (RED * smoothstep(.55, .95, rr) + TEAL * .7 * smoothstep(.85, .4, rr)) * (1. - smoothstep(.93, 1., rr)) * smoothstep(.2, .5, rr) * (.4 + 1.2 * n.b) * side * uRim.w;

            float through = exp(-dust * seg);
            col += T * em * near(tm) * mix(veil, 1., clamp((far - tp) / seg, 0., 1.)) * seg * (dust > 1e-3 ? (1. - through) / (dust * seg) : 1.);
            if (Tb < 0. && t >= far) Tb = T * exp(-dust * max(far - tp, 0.));
            T *= through;
          }
          a = c; fa = fc; fr = fq; had = on;
        }
        tp = t;
        if (t >= tb || T < .01) break;
      }
    }
  }
  // ---- the glow a neutron star feeds, behind the dust: soft, so it is added up without steps and read at four places on the line
  if (uSync.x > 0.) {
    float sa = 1.265 / uSync.y, amp = exp(-sa * sa * b2);
    if (amp > .004) {
      float tc = max(tca, .6 / sa);
      vec4 tq = max(tc + vec4(-.8134, -.2253, .2253, .8134) / sa, 0.);
      float lumps = .25 * (glowAt(o + d * tq.x) + glowAt(o + d * tq.y) + glowAt(o + d * tq.z) + glowAt(o + d * tq.w));
      col += T * vec3(.5, .72, 1.) * uSync.x * amp * .8862 / sa * (1. + erf(tca * sa)) * lumps;
    }
  }
  col += (Tb < 0. ? T : Tb) * back;
  gl_FragColor = vec4(max(col + dither, 0.), 1. - T * (1. - cover));
}`;

// ------------------------------------------------------------------------------------------------ planetary nebula
// A barrel of gas round the star, thin at both ends: seen along its axis it is a ring. Blue and teal inside (helium and
// oxygen light), amber where that adds to hydrogen's, red at the outer edge. Its inner wall is a sheet, added up as above;
// the fine older shells outside are round and evenly spaced. The knots with tails are drawn one by one (KNOT below).
const SHELL = HEAD + /* glsl */ `
#ifdef FAST
#define STEP .12
#define MAXN 28
#else
#define STEP .09
#define MAXN 36
#endif
#define FS .8
#define FD 1.5
uniform vec4 uGas;   // light; how ripe (0: young, thin bright bubbles; 1: old, a wide soft ring); older shells outside; dust in the ring
uniform vec4 uRing;  // the ring, in barrel radii: inner wall, full from, full to, outer edge
uniform vec3 uAxis;  // the long axis of the barrel
// colour from the middle (0) over the inner wall (.45) to the outer edge of the ring (1) and beyond
vec3 tint(float x){
  vec3 c = mix(vec3(.14, .3, 1.), TEAL, clamp((x - .1) / .34, 0., 1.));
  c = mix(c, vec3(.7, .95, .35), clamp((x - .46) / .12, 0., 1.));
  c = mix(c, vec3(1., .5, .07), clamp((x - .54) / .16, 0., 1.));
  c = mix(c, RED, clamp((x - .66) / .24, 0., 1.));
  return mix(c, DEEP, clamp((x - .97) / .38, 0., 1.));
}
struct Probe { vec3 p; float r, s, open; vec4 n; };
Probe probe(vec3 p, float t){
  Probe q; q.p = p; q.r = length(p);
  vec3 u = p / max(q.r, 1e-4); float m = dot(u, uAxis), sh = q.r * (1.3 - .3 * m * m);
  q.open = 1. - .8 * smoothstep(.45, .95, abs(m));
  q.n = sh < 1.2 ? soft(TURN * p * FS + vec3(.41, .13, .77), grain(t)) : vec4(.5);
  q.s = sh * (1. - .17 * (q.n.b - .5) - .13 * (q.n.a - .5));
  return q;
}
// the older shells outside: thin, evenly spaced, round. The sum of their light up to r.
float shells(float r){ float x = (r - 1.03) / .1 + .12 * sin(r * 23.), id = clamp(floor(x + .5), 0., 3.); return 2. * id + F((x - id) * .1 / .007); }

void main(){
  vec3 d = normalize(vDir), o = -uCn;
  float tca = -dot(o, d);
  float b2 = max(dot(o, o) - tca * tca, 0.), h2 = uOut * uOut - b2;
  vec3 col = vec3(0.); float T = 1.;
  float dither = (ign(gl_FragCoord.xy) - .5) / 255.;
  if (h2 > 0.) {
    float h = sqrt(h2), ta = max(tca - h, 0.), tb = tca + h;
    if (tb > ta) {
      float eW = mix(.012, .03, uGas.y), eB = .01, in0 = uRing.x, bub = in0 * .56;
      float lod0 = log2(max(uPix * FD * 128., 1e-6));
      Probe a = probe(o + d * ta, ta);
      float gb0 = a.r * (1. - .34 * (a.n.g - .5)) - bub;
      float fw = F((a.s - in0) / eW), fb = F(gb0 / eB), fh = shells(a.r);
      float tp = ta, k = floor((ta - tca) / STEP) + 1.;
      vec3 wallTint = tint(.44) + vec3(.08, .12, .1);
      for (int i = 0; i < MAXN; i++) {
        // far outside the ring all is smooth or added up exactly: three steps at once
        float k3 = k + 2., e3 = k3 * STEP;
        if (k3 <= 0. ? b2 + e3 * e3 > 1.3 : (k >= 1. && a.r > 1.14)) k = k3;
        float t = min(tca + k * STEP, tb), seg = t - tp; k += 1.;
        Probe c = probe(o + d * t, t);
        float gb1 = c.r * (1. - .34 * (c.n.g - .5)) - bub;
        float cw = F((c.s - in0) / eW), cb = F(gb1 / eB), ch = shells(c.r);
        if (seg > 1e-5) {
          float s = .5 * (a.s + c.s), r = .5 * (a.r + c.r), open = .5 * (a.open + c.open);
          vec4 n = .5 * (a.n + c.n);
          vec3 pm = .5 * (a.p + c.p);
          float tm = .5 * (tp + t), lod = max(lod0 + log2(max(tm, 1e-4)) - .7, 0.);
          vec3 em = vec3(0.); float dust = 0.;
          float x = s < in0 ? .45 * s / in0 : .45 + .55 * (s - in0) / (uRing.w - in0);
          // the thin hot gas inside the wall
          if (s < in0 + .05) em += tint(x * .8) * (.1 + .9 * x * x) * (.55 + .9 * n.b) * (1. - smoothstep(in0 - .02, in0 + .05, s)) * smoothstep(0., .1, s);
          float ring = s > in0 - .01 && s < uRing.w ? smoothstep(in0 - .01, uRing.y, s) * (1. - smoothstep(uRing.z, uRing.w, s)) : 0.;
          float wall = thin(a.s - in0, c.s - in0, fw, cw, eW);
          if (ring + wall > .004) {
            // clouds in the ring, and fine hair along the way out from the star
            vec4 f1 = fine(TURN * pm * FD * .8 + .3, max(lod, .8)), f2 = s < in0 + .3 ? fine(normalize(pm) * 3.3 + pm * .4 + .7, max(lod, .5)) : vec4(.5, .5, .3, .5);
            float cloud = clamp(.5 + 2.2 * (f1.a - .5) + 1.2 * (n.b - .5), .08, 1.6), hair = .55 + 1.1 * f2.b + .5 * (1. - smoothstep(.03, .12, f2.g));
            float xx = x + .2 * (n.a - .5) + .16 * (f1.a - .5);
            float bank = .2 + 1.7 * smoothstep(.36, .64, n.g + .6 * (n.a - .5));
            em += tint(xx) * ring * cloud * bank * mix(.45, 1., open) * mix(1., hair, .35 + .5 * uGas.y) * (.6 + 2.4 * exp(-(s - in0) * 9.)) * 1.5;
            dust = ring * (.25 + 2.6 * smoothstep(.45, .75, f1.b * .9 + n.r * .6)) * uGas.w;
            em += wallTint * wall * (.12 + edgeOn(a.s, c.s, eW, seg)) * (.35 + 1.3 * f1.a + .5 * f2.b) * mix(.5, 1., open) * mix(2.6, 1.6, uGas.y);
          }
          // a young shell has a second, smaller bubble inside the first
          if (uGas.y < 1. && s < in0) {
            float inner = thin(gb0, gb1, fb, cb, eB) * (1. - uGas.y);
            if (inner > .002) em += vec3(.45, .7, 1.) * inner * (.2 + edgeOn(gb0, gb1, eB, seg)) * (.5 + 1.2 * n.b) * 1.6;
          }
          // outside: thin red gas, and the fine older shells
          if (s > uRing.z) {
            float out1 = smoothstep(uRing.z, uRing.w, s) * (1. - smoothstep(1.05, 1.4, r));
            em += DEEP * out1 * (.02 + .09 * smoothstep(.4, .7, n.b + .3 * (n.a - .5))) * mix(.6, 1.6, uGas.y);
            float sh = abs(c.r - a.r) < 1e-5 ? 0. : .007 * (ch - fh) / (c.r - a.r);
            em += mix(vec3(.35, .6, .75), RED, .25 + .5 * uGas.y) * sh * min(.28 * seg / max(abs(c.r - a.r), 1e-6), 1.) * uGas.z * (1. - smoothstep(1., 1.42, r)) * smoothstep(.97, 1.03, r) * (.25 + .8 * n.b) * .5;
          }
          float through = exp(-dust * seg);
          col += T * em * near(tm) * seg * (dust > 1e-3 ? (1. - through) / (dust * seg) : 1.);
          T *= through;
        }
        a = c; fw = cw; fb = cb; fh = ch; gb0 = gb1; tp = t;
        if (t >= tb || T < .01) break;
      }
    }
  }
  gl_FragColor = vec4(max(col * uGas.x + dither, 0.), 1. - T);
}`;

// Knots of dense gas at the inner wall of an old shell (the Helix has thousands): the star's light eats at the side
// that faces it, which glows, and the gas behind each knot trails away from the star as a dark tail. One small sheet each.
const KNOT_VERT = /* glsl */ `
attribute vec3 aDir;  // where it is, seen from the star
attribute vec4 aK;    // how far past the inner wall (barrel radii), length of the tail, half width (blast radii), a number of its own
uniform vec3 uAxis;
uniform vec4 uKnot;   // blast radius in scene units, inner wall, how many are shown (0 to 1), angle of one pixel
uniform float uFade;  // how much of them this drawing shows (small ones are drawn sharp, large ones with the gas)
varying vec3 vQ;      // along the tail and across it, in half widths; length of the tail
varying vec2 vShow;   // how much of it is drawn; how far it stands on our side of the star
void main(){
  float m = dot(aDir, uAxis), r0 = (uKnot.y + aK.x) / (1.3 - .3 * m * m);
  vec4 v0 = modelViewMatrix * vec4(aDir * r0 * uKnot.x, 1.), v1 = modelViewMatrix * vec4(aDir * (r0 + aK.y) * uKnot.x, 1.);
  vec3 ray = normalize(v0.xyz), ax = v1.xyz - v0.xyz; ax -= dot(ax, ray) * ray;
  float len = length(ax), w = aK.z * uKnot.x, wmin = .9 * uKnot.w * length(v0.xyz), we = max(w, wmin);
  vec3 an = len > 1e-9 ? ax / len : normalize(cross(ray, vec3(.3, 1., .2))), side = cross(ray, an);
  float along = -2.2 * we + position.x * (len + 4.4 * we);
  gl_Position = projectionMatrix * vec4(v0.xyz + an * along + side * position.y * 2.2 * we, 1.);
  vQ = vec3(along / we, position.y * 2.2, len / we);
  vec3 centre = (modelViewMatrix * vec4(0., 0., 0., 1.)).xyz;
  vShow = vec2(smoothstep(aK.w, aK.w + .15, uKnot.z * 1.15) * uFade * w / we, smoothstep(-.6, .5, dot(normalize(v0.xyz - centre), -ray)));
}`;
const KNOT_FRAG = /* glsl */ `
precision highp float;
varying vec3 vQ;
varying vec2 vShow;
void main(){
  float a = vQ.x, c = vQ.y, ta = clamp(a / max(vQ.z, 1e-3), 0., 1.);
  float head = exp(-(a * a + c * c) * 1.1);
  float wide = mix(1., .3, ta);
  float tail = step(0., a) * pow(1. - ta, 1.3) * exp(-c * c / (wide * wide) * 1.3);
  // the lit face looks at the star, which is where the tail does not point
  float face = exp(-((a + .8) * (a + .8) * 3. + c * c * 1.6));
  float dark = clamp(max(head, .9 * tail), 0., 1.) * .85 * vShow.x * (.2 + .8 * vShow.y);
  vec3 glow = (vec3(.35, .9, .8) * face * .55 + vec3(1., .3, .2) * tail * .05) * vShow.x;
  gl_FragColor = vec4(glow, dark);
}`;

// The gas is worked out on a sheet of its own, with fewer pixels the more of the screen it fills, and pasted in.
const PASTE = /* glsl */ `
precision highp float;
uniform sampler2D uHalf;
uniform vec4 uMap; // screen pixel to place on the sheet, and the last place that was drawn
varying vec3 vDir;
void main(){ gl_FragColor = texture2D(uHalf, min(gl_FragCoord.xy * uMap.xy, uMap.zw)); }`;

const clamp01 = (x: number): number => Math.min(1, Math.max(0, x));
const sstep = (a: number, b: number, x: number): number => { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const mix = (a: number, b: number, t: number): number => a + (b - a) * t;
const QUAD = new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, -1, 0, 1, 1, 0, -1, 1, 0]);
const AU_PER_YEAR = 1 / kms(1); // one km/s, in AU a year
const LIGHT_S = 499.005; // seconds for light to cross one AU
const SUN = 0.00465047; // the Sun's radius, AU
/** Ages at which the look of a supernova's gas is set down, log10 of years: 3, 30, 300, 1000, 3000, 15 000 years. */
const AGES = [0.5, 1.5, 2.5, 3, 3.5, 4.2];
/** The value at x of a curve through (xs[i], v[i]), eased between the points and flat outside them. */
function ramp(x: number, xs: number[], v: number[]): number {
  if (x <= xs[0]) return v[0];
  for (let i = 1; i < xs.length; i++) if (x < xs[i]) return mix(v[i - 1], v[i], sstep(xs[i - 1], xs[i], x));
  return v[v.length - 1];
}
const v3 = (): THREE.Vector3 => new THREE.Vector3(), v4 = (): THREE.Vector4 => new THREE.Vector4();

/** The knots of an old shell: most of them near the waist of the barrel, just past its inner wall, the smallest the most.
 *  Two drawings of the same knots: one for the picture, one for the sheet of the gas. */
function makeKnots(n: number, blend: THREE.ShaderMaterialParameters, axis: THREE.Vector3): [THREE.Mesh, THREE.Mesh] {
  let seed = 20231;
  const r = (): number => { seed = (Math.imul(seed, 48271) >>> 0) % 2147483647; return seed / 2147483647; };
  const dir = new Float32Array(n * 3), k = new Float32Array(n * 4);
  const ax = axis.clone().normalize(), e1 = new THREE.Vector3(1, 0, 0).cross(ax).normalize(), e2 = ax.clone().cross(e1), v = new THREE.Vector3();
  for (let i = 0; i < n; i++) {
    // they come in loose groups round the waist
    const lat = (r() + r() + r() - 1.5) * 0.4, lon = r() * 6.2832 + 0.5 * Math.sin(i * 0.37), c = Math.cos(lat);
    v.copy(e1).multiplyScalar(c * Math.cos(lon)).addScaledVector(e2, c * Math.sin(lon)).addScaledVector(ax, Math.sin(lat));
    dir.set([v.x, v.y, v.z], i * 3);
    const deep = Math.pow(r(), 1.7), size = 0.0016 + 0.0042 * Math.pow(r(), 3);
    k.set([-0.02 + 0.26 * deep, (0.04 + 0.12 * r()) * (1 - 0.5 * deep), size * (1 - 0.35 * deep), 0.85 * r()], i * 4);
  }
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([0, -1, 0, 1, -1, 0, 1, 1, 0, 0, -1, 0, 1, 1, 0, 0, 1, 0]), 3));
  g.setAttribute('aDir', new THREE.InstancedBufferAttribute(dir, 3)); g.setAttribute('aK', new THREE.InstancedBufferAttribute(k, 4));
  g.instanceCount = n;
  const one = (): THREE.Mesh => {
    const mat = new THREE.ShaderMaterial({ uniforms: { uAxis: { value: axis }, uKnot: { value: new THREE.Vector4() }, uFade: { value: 1 } }, vertexShader: KNOT_VERT, fragmentShader: KNOT_FRAG, ...blend, side: THREE.DoubleSide });
    const mesh = new THREE.Mesh(g, mat); mesh.frustumCulled = false; mesh.visible = false;
    return mesh;
  };
  return [one(), one()];
}

export class BlastView {
  readonly group: THREE.Object3D = new THREE.Group();
  /** What the star left in the middle, if the page knows it: only a neutron star feeds a glow inside the cloud. Left
   *  unset, it is guessed from the blast (in our star model only the stripped, light-shelled stars leave a hole). */
  leaves: Death['leaves'] | null = null;
  private readonly mesh: THREE.Mesh;
  private readonly burst: THREE.ShaderMaterial; // drawn straight into the picture: the fireball alone
  private readonly burstOff: THREE.ShaderMaterial; // the same, drawn on the sheet: as soon as there is gas
  private readonly shell: THREE.ShaderMaterial;
  private readonly paste: THREE.ShaderMaterial;
  private readonly noise: BlastNoise;
  private readonly sheet = new THREE.WebGLRenderTarget(2, 2, { type: THREE.HalfFloatType, depthBuffer: false });
  private readonly half = new THREE.Scene();
  private readonly inner: THREE.Mesh;
  private readonly big: boolean;
  private readonly knots: [THREE.Mesh, THREE.Mesh]; // small on the screen: drawn sharp into the picture; large: on the sheet with the gas
  private gone = false;
  private scale = 0.5; // pixels of the sheet per pixel of the picture, along one side

  constructor(big: boolean) {
    this.big = big;
    this.noise = blastNoise(big);
    const blend = {
      transparent: true, depthWrite: false, depthTest: true, premultipliedAlpha: true, blending: THREE.CustomBlending,
      blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor,
    } as const;
    const off = { depthTest: false, depthWrite: false, blending: THREE.NoBlending } as const;
    const defines = big ? {} : { FAST: 1 };
    const fire = {
      uSoft: { value: this.noise.soft }, uFine: { value: this.noise.fine }, uExt: { value: 1 }, uCn: { value: new THREE.Vector3(0, 0, -5) }, uPix: { value: 0.001 }, uOut: { value: 1.02 },
      uFire: { value: v4() }, uHot: { value: v3() }, uCold: { value: v3() }, uSkin: { value: 1 }, uDull: { value: v3() }, uFx: { value: new THREE.Vector3(1, 1, 1) }, uGlare: { value: v4() },
      uStep: { value: 0.055 }, uCloud: { value: v4() }, uEmber: { value: v4() }, uWeb: { value: v4() }, uShell: { value: v4() }, uRope: { value: v4() }, uRim: { value: v4() }, uSync: { value: v4() }, uZone: { value: new THREE.Vector2() },
      uSide: { value: new THREE.Vector3(-0.62, 0.35, 0.7).normalize() },
    };
    this.burst = new THREE.ShaderMaterial({ uniforms: fire, vertexShader: BOUND_VERT, fragmentShader: BURST, defines, ...blend });
    this.burstOff = new THREE.ShaderMaterial({ uniforms: fire, vertexShader: BOUND_VERT, fragmentShader: BURST, defines, ...off });
    this.shell = new THREE.ShaderMaterial({
      uniforms: { uSoft: fire.uSoft, uFine: fire.uFine, uExt: { value: 1 }, uCn: { value: new THREE.Vector3(0, 0, -5) }, uPix: { value: 0.001 }, uOut: { value: 1.02 }, uGas: { value: v4() }, uRing: { value: v4() }, uAxis: { value: new THREE.Vector3(0.42, 0.8, 0.43).normalize() } },
      vertexShader: BOUND_VERT, fragmentShader: SHELL, defines, ...off,
    });
    this.paste = new THREE.ShaderMaterial({ uniforms: { uExt: { value: 1 }, uHalf: { value: this.sheet.texture }, uMap: { value: v4() } }, vertexShader: BOUND_VERT, fragmentShader: PASTE, ...blend });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(QUAD, 3));
    this.mesh = new THREE.Mesh(g, this.burst); this.mesh.frustumCulled = false; this.mesh.visible = false;
    this.inner = new THREE.Mesh(g, this.shell); this.inner.frustumCulled = false; this.half.add(this.inner);
    this.group.add(this.mesh);
    this.knots = makeKnots(big ? 2600 : 1400, blend, this.shell.uniforms.uAxis.value as THREE.Vector3);
    this.group.add(this.knots[0]); this.half.add(this.knots[1]); this.knots[1].renderOrder = 1;
    // The blocks of noise are made in the first frames of the page, a few slices at a time, by a thing that draws nothing.
    if (!this.noise.ready) {
      const none = new THREE.BufferGeometry(); none.setAttribute('position', new THREE.BufferAttribute(new Float32Array(9), 3));
      const baker = new THREE.Mesh(none, new THREE.MeshBasicMaterial({ colorWrite: false, depthTest: false, depthWrite: false })); baker.frustumCulled = false;
      baker.onBeforeRender = (renderer, _scene, camera) => {
        this.noise.bake(renderer);
        if (!this.noise.ready) return;
        baker.visible = false; this.group.remove(baker); none.dispose(); (baker.material as THREE.Material).dispose();
        setTimeout(() => this.warm(renderer, camera), 0);
      };
      this.group.add(baker);
    }
    const size = new THREE.Vector2(), was = new THREE.Color();
    this.mesh.onBeforeRender = (renderer, _scene, camera) => {
      if (this.mesh.material !== this.paste) return;
      const to = renderer.getRenderTarget(), sh = this.sheet;
      if (to) size.set(to.width, to.height); else renderer.getDrawingBufferSize(size);
      if (sh.width !== size.x || sh.height !== size.y) sh.setSize(size.x, size.y);
      const w = Math.max(2, Math.ceil(size.x * this.scale)), h = Math.max(2, Math.ceil(size.y * this.scale));
      sh.viewport.set(0, 0, w, h); sh.scissor.set(0, 0, w, h); sh.scissorTest = true;
      (this.paste.uniforms.uMap.value as THREE.Vector4).set(w / size.x / sh.width, h / size.y / sh.height, (w - 0.5) / sh.width, (h - 0.5) / sh.height);
      const alpha = renderer.getClearAlpha(), auto = renderer.autoClear, xr = renderer.xr.enabled; renderer.getClearColor(was);
      renderer.xr.enabled = false; renderer.autoClear = false;
      renderer.setRenderTarget(sh); renderer.setClearColor(0x000000, 0); renderer.clear(true, false, false);
      renderer.render(this.half, camera);
      renderer.setRenderTarget(to); renderer.setClearColor(was, alpha); renderer.autoClear = auto; renderer.xr.enabled = xr;
      const v = (camera as THREE.PerspectiveCamera & { viewport?: THREE.Vector4 }).viewport; if (v) renderer.state.viewport(v);
    };
  }

  /** Draws the blast b at spot (spot.pos its centre in scene units, spot.k scene units per AU, the camera at the origin).
   *  Returns how strongly it lights the whole picture: 0 nothing, about 1 the weeks of the fireball, 2.5 the first flash. */
  update(b: Blast | null, spot: Spot, f: Frame): number {
    const m = this.mesh; this.knots[0].visible = this.knots[1].visible = false;
    if (!b || b.how === 'quiet' || !(b.since >= 0) || !(spot.k > 0) || !this.noise.ready) { m.visible = false; return 0; }
    const yr = Math.max(b.since, 1e-12), days = yr * 365.25, sec = yr * YEAR_S, lg = Math.log10(yr);
    const from = Math.max(b.from, 1e-6);
    const D = spot.pos.length();
    let R = (from + Math.max(0, b.speed) * AU_PER_YEAR * yr) * spot.k; // scene units
    let flash = 0, out = 1.08;

    if (b.how === 'planetary') {
      // Young: small bright bubbles and the fine shells of the star's last pulses. Old: a wide soft ring, knots at its inner wall.
      const u = this.shell.uniforms;
      const glow = sstep(1.3, 2.6, lg), old = 1 / (1 + Math.pow(yr / 30000, 2)), ripe = sstep(2.9, 4.2, lg);
      const k = mix(1.25, 1.2, ripe) * glow * old * (0.75 + 0.25 * Math.min(1, b.ejected));
      if (k < 1e-4) { m.visible = false; return 0; }
      out = 1.46;
      (u.uGas.value as THREE.Vector4).set(k, ripe, mix(0.5, 0.15, ripe), mix(0.6, 1.3, ripe));
      (u.uRing.value as THREE.Vector4).set(mix(0.66, 0.5, ripe), mix(0.72, 0.64, ripe), mix(0.8, 0.82, ripe), mix(0.92, 1.02, ripe));
      this.place(this.shell, spot, R, out, f, 0.36);
      const kn = sstep(3.5, 4.25, lg) * Math.min(1, k * 2);
      const near = sstep(300, 520, R / f.pixel / D); // the blast radius on the screen, pixels
      [1 - near, near].forEach((fade, i) => {
        const kt = this.knots[i], ku = (kt.material as THREE.ShaderMaterial).uniforms;
        kt.visible = kn * fade > 0.003; kt.position.copy(spot.pos); kt.updateMatrixWorld();
        (ku.uKnot.value as THREE.Vector4).set(R, mix(0.66, 0.5, ripe), kn, i ? f.pixel / this.scale : f.pixel); ku.uFade.value = fade;
      });
      return 0;
    }

    const u = this.burst.uniforms; u.uSkin.value = b.skin ? 0 : 1;
    const none = (): void => { for (const k of ['uCloud', 'uWeb', 'uRope', 'uRim', 'uSync']) (u[k].value as THREE.Vector4).set(0, 0, 0, 0); (u.uZone.value as THREE.Vector2).set(0, 0); };
    if (b.how === 'failed') {
      // Every star of ours that does this has already lost its hydrogen: small and very hot. The light of the shock leaves it
      // in the time light needs to cross it, a second or two. Then a thousandth of a Sun of gas flies off, a ball about ten
      // times fainter than the star was, and after about a day it is so thin that nothing is left to see (Fernandez 2018).
      const solid = 1 - sstep(0.8, 1.7, days); if (solid < 2e-3) { m.visible = false; return 0; }
      const cross = from * LIGHT_S, clock = Math.min(9, sec / cross), burst = Math.exp(-Math.max(0, sec - cross) / 1.5);
      const wide = R / (spot.k * SUN), T = mix(Math.max(6000, 86300 / Math.sqrt(wide)), 2.5e5, burst); // 50,000 Suns of light from a ball this wide
      const lit = sstep(0, 1.3, clock), hot = blackbody(T), I = 0.8 * mix(1.05, 2.1, sstep(5500, 20000, T)) + 2.4 * burst * lit, cold = blackbody(30000), warm = 1 - sstep(5500, 12000, T);
      R = Math.max(R, 1.6 * f.pixel * D); const px = (f.pixel * D) / R, glareW = 0.08 + 0.55 * burst * lit, glarePx = 3 + 4 * burst; out = Math.max(out, 1 + (glareW + glarePx * px) * 12);
      (u.uFire.value as THREE.Vector4).set(1, solid, clock, 0.1);
      (u.uHot.value as THREE.Vector3).set(hot[0] * I, hot[1] * I, hot[2] * I);
      (u.uCold.value as THREE.Vector3).set(cold[0] * 1.6, cold[1] * 1.6, cold[2] * 1.6); (u.uDull.value as THREE.Vector3).set(1, 0.9, 0.8); // so hot a skin does not redden
      (u.uGlare.value as THREE.Vector4).set((0.15 + 2.2 * burst * lit) * solid, glareW, 0.04 + 0.5 * (1 - solid), glarePx);
      (u.uFx.value as THREE.Vector3).set(mix(1.7, 0.5, warm), mix(1.25, 1.7, warm), mix(0.8, 5, warm)); none();
      this.place(this.burst, spot, R, out, f, 0);
      return solid * (0.03 + 1.9 * burst * lit);
    }

    // ---- supernova
    // The fireball: the first light sweeps over the disc, then all of it blazes; it cools from a quarter of a million degrees
    // to about 6000 in some weeks, stays there while the hydrogen clears (about 100 days), then thins and you see into it.
    const ld = Math.log10(days);
    const T = Math.min(2.5e5, Math.max(5800, 2e4 * Math.pow(days, -0.45)));
    const solid = 1 - sstep(Math.log10(150), Math.log10(420), ld);
    const rp = mix(1, 0.88, sstep(0.3, 1.8, ld)) * mix(1, 0.36, sstep(Math.log10(55), Math.log10(240), ld)) * mix(1, 0.45, sstep(Math.log10(200), Math.log10(420), ld));
    const clock = Math.min(9, sec / (from * LIGHT_S)); // in times light needs to cross the star's radius
    const lit = sstep(0, 1.3, clock);
    // Brightness is squeezed to what a screen can hold: blinding in the first hours, then a ball you can look at.
    // (while the first light still sweeps over the disc it is held back, or its glare would hide the sweep)
    const hot = blackbody(T), I = (mix(1.05, 2.1, sstep(5500, 20000, T)) + 0.9 * Math.exp(-days / 0.12)) * mix(0.45, 1, sstep(0.7, 1.4, clock));
    const uv = sstep(3e4, 1.2e5, T); // the hottest light is mostly ultraviolet: a camera shows it violet-blue
    const late = sstep(Math.log10(30), Math.log10(140), ld); // the last weeks of the ball are orange
    const warm = 1 - sstep(5500, 12000, T); // cooler gas is redder as well as dimmer, as on a star
    (u.uFx.value as THREE.Vector3).set(mix(1.7, 0.5, warm), mix(1.25, 1.7, warm), mix(0.8, 5, warm)); // a hot ball is bluest at its edge, a cool one reddest
    const Tc = Math.min(30000, Math.max(3400, 3400 * Math.pow(from / 3, -0.45))), cold = blackbody(Tc), Ic = Math.max(1.05, 1.05 * glowOf(Tc));
    if (solid > 0) R = Math.max(R, 1.6 * f.pixel * D); // a far fireball still shows as a point
    const px = (f.pixel * D) / R; // one pixel, in blast radii
    const small = sstep(0.02, 0.3, px), glareW = 0.1 + 0.4 * lit * small, glarePx = 3.5 + 5 * small; // far away it is a point with a wide glare
    if (solid > 0) out = Math.max(out, rp * (1 + (glareW + glarePx * px / rp) * 12));
    const heaps = mix(0.1, 1, sstep(-0.5, 1.9, ld));
    (u.uFire.value as THREE.Vector4).set(rp, solid, clock, heaps);
    (u.uHot.value as THREE.Vector3).set(hot[0] * I * mix(1, 0.8, uv), hot[1] * I * mix(1, 0.72, uv) * mix(1, 0.74, late), hot[2] * I * mix(1, 1.25, uv) * mix(1, 0.45, late));
    (u.uCold.value as THREE.Vector3).set(cold[0] * Ic, cold[1] * Ic, cold[2] * Ic); (u.uDull.value as THREE.Vector3).set(0.55, 1.25, 2);
    (u.uGlare.value as THREE.Vector4).set(mix(0.3, 1.5, small) * solid * sstep(0.8, 1.5, clock), glareW, mix(0.03, 0.06, sstep(0, 1.7, ld)) + 0.5 * sstep(Math.log10(70), Math.log10(300), ld), glarePx);

    // After it: a cloud lit from inside for some years, then the web of threads, lit again when it runs into the gas round it.
    const neutron = (this.leaves ?? (from < 0.05 && b.ejected < 4.4 ? 'hole' : 'neutron')) === 'neutron';
    const cloud = sstep(Math.log10(25), Math.log10(140), ld) / (1 + yr / 5) * (1 - sstep(70, 180, yr));
    const clumped = sstep(Math.log10(90), Math.log10(1100), ld);
    const thick = 9 * (1 - sstep(Math.log10(110), Math.log10(600), ld));
    const dusty = 7 * sstep(0.02, 0.4, lg) / (1 + Math.pow(yr / 60, 1.5));
    (u.uCloud.value as THREE.Vector4).set(2.2 * cloud, thick, clumped, dusty);
    { const e = sstep(-0.3, 1.3, lg); (u.uEmber.value as THREE.Vector4).set(1, mix(0.36, 0.17, e), mix(0.1, 0.055, e), 0.42); } // orange, then the red of hydrogen as it thins
    // What the gas looks like at each age (log10 of years): eased from one column to the next.
    const at = (...v: number[]): number => ramp(lg, AGES, v);
    const old = 1 / (1 + Math.pow(yr / 22000, 2));
    const web = at(0, 0.25, 1.3, 1.5, 1.3, 0.6) * old, rim = at(0, 0, 0.1, 0.07, 0.25, 1) * old;
    const sync = neutron ? at(0, 0, 0.3, 1, 0.8, 0.12) : 0;
    // inside an old, thin shell little light comes from any one direction: there the picture is exposed longer, as a camera would
    const dim = sstep(3.2, 4.2, lg), gain = 1 + 3 * dim * (1 - sstep(0.6, 1.05, D / R));
    (u.uWeb.value as THREE.Vector4).set(1.5 * web * gain, at(0.04, 0.034, 0.028, 0.018, 0.012, 0.007), at(0, 0, 0.6, 0.15, 0, 0), at(0.1, 0.2, 1, 1, 0.8, 0.3));
    (u.uRope.value as THREE.Vector4).set(at(0, 0, 0.1, 0.15, 0.5, 1), at(0, 0, 0, 0, 0.3, 1), 1, at(0, 0.15, 1, 1, 1, 0.8));
    (u.uShell.value as THREE.Vector4).set(at(0.1, 0.15, 0.45, 0.3, 0.4, 0.7), at(0.3, 0.4, 0.62, 0.6, 0.7, 0.88), 0.9, 1.02);
    (u.uRim.value as THREE.Vector4).set(5 * rim * gain, 0.004, at(0, 0, 0, 0, 1, 3), 0.012 * web);
    (u.uSync.value as THREE.Vector4).set(0.5 * sync, at(0.4, 0.4, 0.5, 0.62, 0.5, 0.3), 1 / (1 + Math.pow(yr / 2.5, 2)), 0);
    // nothing lies in the hollow middle of an old shell: the line of sight skips it
    (u.uZone.value as THREE.Vector2).set(cloud > 0 ? 0 : Math.max(0, 0.8 * ((u.uShell.value as THREE.Vector4).x - 0.22)), cloud + web + rim > 0.002 ? 1.08 : 0);
    // The soft cloud of the first decades is added up in longer steps and on fewer pixels than the fine threads after it.
    const young = cloud > 0 ? 1 - sstep(1.5, 2.2, lg) : 0;
    u.uStep.value = this.big ? mix(0.055, 0.07, young) : mix(0.085, 0.1, young);
    this.place(this.burst, spot, R, out, f, cloud + web + rim > 0.002 ? mix(0.43, 0.39, young) : 0);
    flash = solid * (0.06 + 1.9 * Math.exp(-days / 0.15)) * (0.05 + 0.95 * sstep(0.3, 1.5, clock)) + 0.1 * cloud;
    return flash;
  }

  /** Has the graphics card build the programs ahead of time, in the background, so that the page does not stop for a
   *  moment when a star dies. Called between two frames, with the sheet as the place drawn to, as it will be then. */
  private warm(renderer: THREE.WebGLRenderer, camera: THREE.Camera): void {
    if (this.gone) return;
    const all = new THREE.Scene();
    for (const mat of [this.burst, this.shell, this.paste]) { const w = new THREE.Mesh(this.mesh.geometry, mat); w.frustumCulled = false; all.add(w); }
    const k = new THREE.Mesh(this.knots[0].geometry, this.knots[0].material); k.frustumCulled = false; all.add(k);
    const to = renderer.getRenderTarget();
    renderer.setRenderTarget(this.sheet);
    void renderer.compileAsync(all, camera).catch(() => undefined);
    renderer.setRenderTarget(to);
  }

  /** Puts the quad in place. Gas goes on the sheet, and gets fewer pixels the more of the screen it fills: never many
   *  more than a disc of some hundred pixels has, and never fewer than `least` a side for each pixel of the picture.
   *  The fireball alone (least = 0) is drawn straight, so that from far it stays a sharp point. */
  private place(mat: THREE.ShaderMaterial, spot: Spot, R: number, out: number, f: Frame, least: number): void {
    const m = this.mesh, u = mat.uniforms;
    m.visible = true; m.position.copy(spot.pos);
    (u.uCn.value as THREE.Vector3).copy(spot.pos).multiplyScalar(1 / R);
    u.uExt.value = out * R; u.uOut.value = out;
    if (!least) { u.uPix.value = f.pixel; m.material = mat; return; }
    const D = spot.pos.length(), wide = (D > out * R ? Math.asin((out * R) / D) : Math.PI) / f.pixel; // its radius on the screen, pixels
    this.scale = Math.min(1, Math.max(this.big ? least : 0.85 * least, (this.big ? 250 : 170) / wide));
    u.uPix.value = f.pixel / this.scale;
    this.inner.material = mat === this.burst ? this.burstOff : mat; this.inner.position.copy(spot.pos); this.inner.updateMatrixWorld();
    this.paste.uniforms.uExt.value = out * R; m.material = this.paste;
  }

  dispose(): void {
    this.gone = true;
    this.mesh.geometry.dispose(); this.knots[0].geometry.dispose(); for (const k of this.knots) (k.material as THREE.Material).dispose(); this.burst.dispose(); this.burstOff.dispose(); this.shell.dispose(); this.paste.dispose(); this.sheet.dispose();
  }
}
