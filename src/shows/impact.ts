// Something hits Earth. All numbers come from physics/impact.ts (Collins, Melosh and Marcus 2005). Show units: kilometres, the place that is hit at the origin,
// up is y, east is x, south is z.
// Real: the map, the size of Earth, the path and its angle, where it breaks and bursts, how wide the fireball, the crater and every circle are, how fast the
// waves run, how what is thrown out flies. Chosen for the eye: the shape and colours of fire and dust, the light of day, and the rock is drawn larger when it
// would be too small to see. Time on the screen runs slower and slower backwards to the hit, faster and faster after it.
import * as THREE from 'three';
import type { Params } from '../physics/experiments';
import { plain } from '../physics/facts';
import { EARTH_R, flight, hit, type Hit } from '../physics/impact';
import { blastNoise } from '../scene/blast-noise';
import { NOISE } from '../scene/noise';
import { sharpen, tex } from '../scene/planets';
import { Tag } from '../scene/tag';
import type { Frame } from '../types';
import type { Show, ShowRun, ShowStage, ShowView } from './show';

const { min, max, exp, log, PI, sqrt, sin, cos, tan, round, atan2 } = Math;
const clamp = (x: number, a = 0, b = 1): number => min(b, max(a, x));
const smooth = (a: number, b: number, x: number): number => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const R = EARTH_R / 1000, AIR = 100, MAP = 900; // km: Earth's radius, where the air begins to matter, half the width of the sharp map
const HIT = 0.24, LATE = 0.9; // where on the timeline it hits, and where the waves have run out

/** Where it hits. Latitude, longitude, degrees. */
const PLACES: Record<string, { name: string; lat: number; lon: number }> = {
  yucatan: { name: 'Yucatán, Mexico', lat: 21.3, lon: -89.5 }, chelyabinsk: { name: 'Chelyabinsk, Russia', lat: 55.15, lon: 61.41 }, tunguska: { name: 'Siberia', lat: 60.886, lon: 101.894 }, arizona: { name: 'Arizona', lat: 35.027, lon: -111.023 }, sahara: { name: 'The Sahara', lat: 23.5, lon: 10 },
  delhi: { name: 'New Delhi', lat: 28.61, lon: 77.21 }, london: { name: 'London', lat: 51.51, lon: -0.13 }, newyork: { name: 'New York', lat: 40.71, lon: -74.01 }, tokyo: { name: 'Tokyo', lat: 35.68, lon: 139.69 }, saopaulo: { name: 'São Paulo', lat: -23.55, lon: -46.63 },
};
const MADE: Record<string, { name: string; density: number }> = { ice: { name: 'ice and dust', density: 1000 }, stone: { name: 'stone', density: 3000 }, iron: { name: 'iron', density: 7800 } };

const km = (m: number): string => (m < 950 ? `${plain(m, 2)} m` : `${plain(m / 1000, m < 9500 ? 2 : 3)} km`);
const secs = (s: number): string => { const n = (x: number, w: string): string => { const v = x < 9.5 && w !== 'second' ? plain(x, 2) : plain(x, x < 9.5 ? 2 : 3); return `${v} ${w}${v === '1' ? '' : 's'}`; }; return s < 100 ? n(s, 'second') : s < 5400 ? n(s / 60, 'minute') : s < 1.3e5 ? n(s / 3600, 'hour') : n(s / 86400, 'day'); };

const QUAD_V = `varying vec3 vD; varying vec2 vS; void main(){ vS = position.xy; vec3 e = vec3((position.x + projectionMatrix[2][0]) / projectionMatrix[0][0], (position.y + projectionMatrix[2][1]) / projectionMatrix[1][1], -1.); vD = e * mat3(viewMatrix); gl_Position = vec4(position.xy, 0., 1.); }`;
const QUAD_F = `precision highp float; precision highp sampler3D; ${NOISE}
uniform sampler2D uDay, uNight, uClouds, uMap; uniform sampler3D uSoft; uniform mat3 uGlobe; uniform vec3 uEye, uSun, uPath, uFireC, uTint; uniform float uMapOn, uPixel, uWide, uSec;
uniform vec4 uBlast, uQuake, uZone, uFire, uTrail, uGround; uniform float uZoneOn, uVeil, uLit, uFlash, uDusty, uBurned, uBase; varying vec3 vD; varying vec2 vS;
const float R = ${R.toFixed(1)};
float band(float x, float w){ return 1. - smoothstep(w * .5, w * .5 + 1., abs(x)); }
vec4 globe(sampler2D t, vec2 uv, vec2 dx, vec2 dy){ return textureGrad(t, uv, dx, dy); }
void main(){
  vec3 d = normalize(vD), up0 = vec3(0., R, 0.); float b = dot(uEye + up0, d), c = dot(uEye, uEye) + 2. * R * uEye.y, q = b * b - c; bool ground = q > 0. && b < 0.; float far = 1e7; vec3 col = vec3(0.); float cover = 0.;
  if (ground) {
    float t = c / (-b + sqrt(q)); far = t; vec3 P = uEye + d * t, n = normalize(P + up0); float r = 2. * R * asin(min(1., length(P) / (2. * R))), px = max(t * uPixel / max(.12, -dot(n, d)), 1e-4); vec2 way = normalize(P.xz + 1e-6);
    vec3 g3 = uGlobe * n; vec2 uv = vec2(atan(g3.y, g3.x) / 6.2831853 + .5, asin(clamp(g3.z, -1., 1.)) / 3.14159265 + .5), dx = dFdx(uv), dy = dFdy(uv); dx.x -= floor(dx.x + .5); dy.x -= floor(dy.x + .5);
    vec3 g = globe(uDay, uv, dx, dy).rgb, nite = globe(uNight, uv, dx, dy).rgb; vec2 m = .5 + .5 * vec2(way.x, -way.y) * r / ${MAP.toFixed(1)}; float near = uMapOn * (1. - smoothstep(.72, .97, r / ${MAP.toFixed(1)})); vec3 sharp = pow(texture(uMap, m).rgb, vec3(.88)) * 1.18; g = mix(g, sharp, near);
    float detail = smoothstep(1.6, .35, px); if (detail > 0.) { float rough = fbm(vec3(P.xz * .8, 1.)) * .6 + fbm(vec3(P.zx * 3.1, 5.)) * .4; g *= 1. + detail * .62 * (rough - .48); }
    float sea = smoothstep(.02, .16, g.b - g.r * .9), mu = max(dot(n, uSun), 0.), sunny = dot(n, uSun), day = smoothstep(-.12, .3, sunny);
    // clouds: the real map of them, broken up finer than the map can show, and few near the place so that it can be seen
    float cl = globe(uClouds, uv, dx, dy).r; float fine = smoothstep(26., 6., px); float open = smoothstep(uWide * .5, uWide * 1.5, r); if (fine > 0. && open > 0. && cl > .02) { float torn = fbm(vec3(P.xz * .035, 3.)) * .6 + fbm(vec3(P.zx * .16, 8.)) * .4; cl = mix(cl, smoothstep(.12, .72, cl * 1.25 + (torn - .5) * 1.5) * min(1., cl * 3.), fine); } cl *= open; cl *= smoothstep(uBlast.x * .9, uBlast.x * 1.02 + 1., r) * .6 + .4;
    // what lies on the ground now
    bool changed = r < max(uGround.y, max(uZone.y, uZone.z) * 1.4); float ray = .5; if (changed) { float spread = fbm(n * 38.) * .5 + fbm(n * 9. + 4.) * .5; ray = mix(fbm(vec3(way * 9., 2.)) * .6 + fbm(vec3(way * 26., log(r + 1.) * 1.3)) * .4, spread, smoothstep(uGround.x * 1.5, uGround.x * 14., r)); } float thick = uGround.x > 0. && r < uGround.y ? uGround.x * uGround.x * uGround.x * uGround.x / (112. * max(r * r * r, .125 * uGround.x * uGround.x * uGround.x)) * 1000. : 0.;
    float laid = clamp((log(max(thick, 1e-9)) / 2.3026 + 2.6) / 3.6 + (ray - .5) * .7, 0., 1.) * smoothstep(uGround.y, uGround.y * .8, r) * (1. - .55 * sea * smoothstep(3., .1, thick)); vec3 dust = mix(vec3(.23, .2, .17), vec3(.36, .31, .26), ray); g = mix(g, dust, laid * .92); sea *= 1. - laid;
    float burned = uBurned * (1. - smoothstep(uZone.z * .82, uZone.z * 1.0 + .01, r + (ray - .5) * uZone.z * .25)); g = mix(g, vec3(.035, .03, .028) + g * .12, burned * .85 * (1. - sea)); 
    float down = uZoneOn * (1. - smoothstep(uZone.y * .9, uZone.y + .01, r)) * step(.01, uZone.y); g = mix(g, vec3(.3, .25, .18) * (.6 + .5 * ray), down * .3 * (1. - sea) * (1. - laid));
    float bowl = 0., melt = 0.; if (uGround.z > 0.) { float x = r / uGround.z; float rim = exp(-pow((x - 1.) / .13, 2.)), in1 = 1. - smoothstep(.86, 1., x); vec3 side = normalize(vec3(way.x, 0., way.y)); float slope = x < 1. ? smoothstep(.45, .95, x) : -exp(-(x - 1.) * 5.) * .8; vec3 bent = normalize(n - side * slope * .75); bowl = max(in1, rim * .8); mu = mix(mu, max(dot(bent, uSun), 0.), smoothstep(2.2, 1., x)); g = mix(g, vec3(.26, .22, .19) * (.75 + .5 * ray), bowl); melt = in1 * uGround.w * (.35 + .9 * smoothstep(.42, .66, fbm(vec3(P.xz / uGround.z * 4., 7.)))); }
    float spec = pow(max(dot(n, normalize(uSun - d)), 0.), 160.) * sea * (1. - cl); vec3 light = vec3(1., .95, .88) * (1. - .8 * uVeil);
    vec3 dayC = mix(g * 1.3, vec3(.95, .97, 1.), cl * .82) * (.07 + 1.25 * mu) * light + light * vec3(1., .86, .66) * spec * .15; dayC += vec3(.75, .28, .1) * smoothstep(-.16, .02, sunny) * (1. - smoothstep(.02, .3, sunny)) * .14 * light;
    dayC /= 1. + .75 * max(dayC.r, max(dayC.g, dayC.b)); float alive = smoothstep(uZone.x * .9, uZone.x + 1., r) * .97 + .03; vec3 niteC = nite * nite * vec3(1.7, 1.25, .75) * (1. - cl * .6) * alive * (1. - uVeil) + mix(g, vec3(.9), cl * .8) * vec3(.006, .009, .016); col = mix(niteC, dayC, day);
    // the light of the fire on the land around it
    vec3 toF = uFireC - P; float dF = length(toF), lf = max(dot(n, toF / dF), 0.) * .8 + .2; col += mix(g, vec3(.9), cl * .8) * uTint * uLit * lf * exp(-r / (uFire.w * 7.)) / (1. + pow(dF / uFire.w, 2.) * .22);
    col += vec3(3.2, .9, .16) * melt;
    // the shaking ground, then the blast in the air
    if (uQuake.y > 0.) { float w = max(uQuake.x * .012, px * 1.2); float s = 0.; for (int i = 0; i < 3; i++) s += band((r - uQuake.x + float(i) * w * 3.4) / px, w / px) * (1. - .3 * float(i)); col += vec3(1., .86, .55) * s * uQuake.y * .34; }
    if (uBlast.y > 0.) { float w = max(uBlast.x * .02, px * 1.6), x = (r - uBlast.x) / w; float front = x > 0. ? exp(-x * x * 6.) : exp(x * .9); col += vec3(.86, .92, 1.) * front * uBlast.y * (.1 + .9 * max(day, uLit * .3)) * .62; float back = smoothstep(0., -1., x) * (1. - smoothstep(uZone.y * 1.1, uZone.y * 1.4 + 1., r)); float puff = fbm(vec3(P.xz / uBlast.x * 7., uSec * .1)); col = mix(col, vec3(.5, .42, .33) * (.1 + mu + uLit * .12), back * uDusty * smoothstep(.3, .75, puff + .25 * smoothstep(uBlast.x * .6, uBlast.x, r)) * .75); }
    // how far each thing goes: thin circles
    if (uZoneOn > 0.) { float w = 1.3; col *= 1. - .5 * uZoneOn * max(max(band((r - uZone.x) / px, w + 3.) * step(.01, uZone.x), band((r - uZone.y) / px, w + 3.) * step(.01, uZone.y)), max(band((r - uZone.z) / px, w + 3.) * step(.01, uZone.z), band((r - uZone.w) / px, w + 3.) * step(.01, uZone.w))); vec3 l = vec3(0.); l += vec3(.75, .86, 1.) * band((r - uZone.x) / px, w) * step(.01, uZone.x) * .55; l += vec3(1., .74, .32) * band((r - uZone.y) / px, w) * step(.01, uZone.y) * .95; l += vec3(1., .33, .18) * band((r - uZone.z) / px, w) * step(.01, uZone.z) * .95; l += vec3(.75, .86, 1.) * band((r - uZone.w) / px, w) * step(.01, uZone.w) * .6; col = mix(col, l, clamp(max(l.r, max(l.g, l.b)), 0., 1.) * uZoneOn * .85); }
    float slant = max(-dot(n, d), 0.), haze = 1. - exp(-.055 / (slant + .06)); vec3 air = mix(vec3(.95, .36, .13), vec3(.25, .5, 1.), smoothstep(-.06, .16, sunny)); col = mix(col, air * smoothstep(-.2, .45, sunny) * .62 * light, haze * .72); col = mix(col, vec3(.17, .13, .1) * (.05 + 1.1 * smoothstep(-.1, .9, sunny)), uVeil * .88 * (.8 + .4 * fbm(n * 5. + 2.))); cover = 1.;
  } else {
    float along = -b, h2 = q < 0. ? sqrt(max(0., c + R * R - b * b)) - R : 0.; if (along > 0.) { vec3 n = normalize(uEye + up0 + d * along); float s = dot(n, uSun), a = smoothstep(-.3, .12, s); vec3 low = mix(vec3(.75, .16, .05), vec3(1., .62, .3), smoothstep(-.2, .05, s)); col = (mix(low, vec3(.42, .68, 1.), smoothstep(-.05, .22, s)) * exp(-max(h2, 0.) / 34.) * .95 + vec3(.06, .26, .95) * exp(-max(h2, 0.) / 95.) * .5) * a; col = mix(col, vec3(.2, .15, .11) * exp(-max(h2, 0.) / 60.) * a, uVeil * .85); cover = clamp(max(col.r, max(col.g, col.b)), 0., 1.) * .8; }
  }
  // the path through the air: a bright head, a glowing wake, smoke that stays
  if (uTrail.x < uTrail.y) { vec3 u = uPath, w0 = uEye - vec3(0., uBase, 0.); float a1 = dot(d, u), d0 = dot(d, w0), u0 = dot(u, w0), den = max(1e-6, 1. - a1 * a1), s = clamp((u0 - a1 * d0) / den, uTrail.x, uTrail.y), t = max(1., dot(u * s - w0, d)); { float miss = length(w0 + d * t - u * s) / (t * uPixel), old = (s - uTrail.x) / max(1., uTrail.y - uTrail.x), wide = max(1.3, uTrail.w / (t * uPixel)); float air = smoothstep(uTrail.y, uTrail.y * .55, s) * (1. - smoothstep(far, far + t * uPixel * wide * 9., t));
      col += (vec3(1., .82, .6) * exp(-miss * miss / (wide * wide) * 1.2) * exp(-old * 5.) * 2.6 + vec3(1., .55, .25) * exp(-miss / (wide * 3.)) * exp(-old * 3.) * .55) * uTrail.z * air; float smoke = exp(-miss * miss / (wide * wide * 2.5)) * air * (1. - uTrail.z) * uFlash; col = mix(col, vec3(.72, .7, .68) * (.25 + .75 * uSun.y + uLit * .2), clamp(smoke * .55, 0., 1.)); cover = max(cover, clamp(smoke * .5, 0., 1.)); } }
  // fire and dust: a ball or a dome, walked through step by step
  if (uFire.x > 0.) { vec3 o = uEye - uFireC; o.y /= uFire.y; vec3 e = d; e.y /= uFire.y; float L = length(e); e /= L; float rad = uFire.x * 1.35, B = dot(o, e), C = dot(o, o) - rad * rad, D = B * B - C; if (D > 0.) { float t0 = max(0., -B - sqrt(D)), t1 = min(-B + sqrt(D), far * L); if (t1 > t0) { const int N = 26; float st = (t1 - t0) / float(N), jig = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453); vec3 sum = vec3(0.); float pass = 1.; float px = -B / L * uPixel;
      for (int i = 0; i < N; i++) { vec3 p = (o + e * (t0 + (float(i) + jig) * st)) / uFire.x; float l = length(p); vec3 s = p * .42 + vec3(0., -uSec * .03, uSec * .012); float nz = texture(uSoft, s).a * .62 + texture(uSoft, s * 2.7 + .3).a * .38; float body = smoothstep(1.02 + (nz - .5) * 1.1, .55 + (nz - .5) * .9, l); float hollow = mix(1., smoothstep(.1, .75, l), 1. - uFire.z); float dens = body * hollow * (.4 + 1.6 * smoothstep(.35, .7, nz)); if (dens < .004) continue; float a = 1. - exp(-dens * st / uFire.x * uTrailOpac(uFire.z));
        float heat = uFire.z * (1.12 - .72 * l + (nz - .5) * 1.5); vec3 glow = mix(vec3(.9, .13, .02), vec3(1., .5, .13), smoothstep(.12, .5, heat)); glow = mix(glow, vec3(1., .86, .62), smoothstep(.5, .95, heat)); glow *= 2.1 * smoothstep(.04, .9, heat) * smoothstep(0., .25, uFire.z); float lit = clamp(.35 + .65 * dot(normalize(p + (nz - .5)), uSun), 0., 1.); vec3 smoke = mix(vec3(.2, .17, .15), vec3(.62, .57, .52), lit) * (.12 + .88 * max(uSun.y, .25)) * (.55 + .8 * nz); sum += pass * a * (glow + smoke * (1. - .8 * uFire.z)); pass *= 1. - a; if (pass < .02) break; }
      float show = uFlashOff(); col = mix(col, col * pass + sum, show); cover = max(cover, (1. - pass) * show); } } }
  col *= (1. - .74 * smoothstep(.45, .86, vS.y) * smoothstep(.35, -.35, vS.x)) * (1. - .5 * smoothstep(.8, .95, vS.y) * smoothstep(0., .3, vS.x)) * (1. - .6 * smoothstep(-.1, -.4, vS.y) * smoothstep(.1, -.4, vS.x)); gl_FragColor = vec4(col, cover); }`.replace('float band(', 'float uTrailOpac(float hot){ return mix(1.7, 7., hot); }\nuniform float uFireOn; float uFlashOff(){ return uFireOn; }\nfloat band(');

// What is thrown out: every speck on its own path round Earth's middle, thrown at 45 degrees; it is gone when it has landed.
const FLY_V = `attribute vec4 aFly; attribute vec4 aOrb; uniform float uSec, uDpr, uHotFor, uPixel; uniform vec3 uEye; varying vec3 vC; const float R = ${R.toFixed(1)};
void main(){ float range = aFly.x, s = uSec / aFly.z; vec2 way = vec2(sin(aFly.y), cos(aFly.y)); vec3 P; bool on = s > 0. && s < 1.;
  if (range < 500.) { float x = range * s; P = vec3(way.x * x, range * s * (1. - s), way.y * x); P.y -= x * x / (2. * R); }
  else { float M = aOrb.w + uSec * aOrb.z, E = M + aOrb.y * sin(M); for (int i = 0; i < 6; i++) E -= (E - aOrb.y * sin(E) - M) / (1. - aOrb.y * cos(E)); float rr = aOrb.x * (1. - aOrb.y * cos(E)), nu = 2. * atan(sqrt((1. + aOrb.y) / (1. - aOrb.y)) * tan(E * .5)); if (nu < 0.) nu += 6.2831853; float phi = nu - 3.14159265 + range / R * .5; P = vec3(way.x * sin(phi) * rr, cos(phi) * rr - R, way.y * sin(phi) * rr); }
  vec3 d = P - uEye; float far = length(d); d /= far; float b = dot(uEye + vec3(0., R, 0.), d), c = dot(uEye, uEye) + 2. * R * uEye.y, q = b * b - c; if (q > 0. && b < 0. && c / (-b + sqrt(q)) < far * .999) on = false;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(P, 1.); float hot = exp(-uSec / uHotFor), back = smoothstep(.93, 1., s) * step(900., range); vC = mix(vec3(.5, .42, .34) * .55, vec3(1.35, .5, .16), clamp(hot * .85 + back * .7, 0., 1.)) * (.35 + .65 * aFly.w) * smoothstep(0., .02, s); gl_PointSize = clamp(1.1 + 1.5 * aFly.w + hot, 1., 3.4) * uDpr; if (!on) gl_Position = vec4(2., 2., 2., 1.); }`;
const FLY_F = `varying vec3 vC; void main(){ float r = length(gl_PointCoord - .5) * 2.; gl_FragColor = vec4(vC * smoothstep(1., .3, r), 0.); }`;
const GLARE_V = `uniform float uSize; void main(){ gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); gl_PointSize = uSize; }`;
const GLARE_F = `uniform vec3 uCol; void main(){ float r = length(gl_PointCoord - .5) * 2.; float g = exp(-r * r * 46.) * 2.2 + exp(-r * 7.) * .55; gl_FragColor = vec4(uCol * g * smoothstep(1., .5, r), 0.); }`;
const OVER = { transparent: true, depthTest: false, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor } as const;
const ADD = { ...OVER, blendDst: THREE.OneFactor } as const;


/** A point on the ground, r kilometres away in the direction `a` (0 is south, growing to the east). */
const onGround = (r: number, a: number, lift = 0): THREE.Vector3 => { const p = r / R; return new THREE.Vector3(sin(a) * sin(p) * (R + lift), cos(p) * (R + lift) - R, cos(a) * sin(p) * (R + lift)); };

class ImpactRun implements ShowRun {
  readonly group = new THREE.Group(); seconds = 62; stages: ShowStage[] = []; bloom = 0.34;
  private h!: Hit; private place = 'sahara'; private from = 60; private start = 1; private last = 1; private t1 = 0.1; private near = 500; private wide = 900; private news: { at: number; when: string; text: string }[] = []; private kept: { at: number; say: ReturnType<ShowRun['words']> } | null = null; private readonly noise;
  private readonly maps = new Map<string, THREE.Texture>(); private readonly path = new THREE.Vector3(); private drawn = '';
  private readonly u = { uDay: { value: tex('earth-day-2k') as THREE.Texture }, uNight: { value: tex('earth-night-2k') as THREE.Texture }, uClouds: { value: tex('earth-clouds', false) as THREE.Texture }, uMap: { value: null as THREE.Texture | null }, uMapOn: { value: 0 }, uSoft: { value: null as THREE.Texture | null }, uGlobe: { value: new THREE.Matrix3() }, uEye: { value: new THREE.Vector3() }, uSun: { value: new THREE.Vector3() }, uPath: { value: this.path }, uFireC: { value: new THREE.Vector3() }, uTint: { value: new THREE.Vector3() }, uPixel: { value: 0.001 }, uWide: { value: 500 }, uSec: { value: 0 },
    uBlast: { value: new THREE.Vector4() }, uQuake: { value: new THREE.Vector4() }, uZone: { value: new THREE.Vector4() }, uFire: { value: new THREE.Vector4() }, uTrail: { value: new THREE.Vector4() }, uGround: { value: new THREE.Vector4() }, uZoneOn: { value: 0 }, uVeil: { value: 0 }, uLit: { value: 0 }, uBase: { value: 0 }, uFlash: { value: 0 }, uDusty: { value: 0 }, uBurned: { value: 0 }, uFireOn: { value: 0 }, uDpr: { value: 1 }, uHotFor: { value: 30 } };
  private readonly quad: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>; private readonly fly: THREE.Points<THREE.BufferGeometry, THREE.ShaderMaterial>; private readonly glare: THREE.Points<THREE.BufferGeometry, THREE.ShaderMaterial>; private readonly rock: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
  private readonly tags = [new Tag('#ffffff'), new Tag('#ff8a68', true), new Tag('#ffc85e', true), new Tag('#cfe0ff', true), new Tag('#cfe0ff', true), new Tag('#ffe6b0')];

  constructor(p: Params, private readonly big: boolean) {
    const { u } = this; this.noise = blastNoise(big); u.uSoft.value = this.noise.soft; if (big) { sharpen(u.uDay, 'earth-day-4k', true); sharpen(u.uClouds, 'earth-clouds-4k', false); } sharpen(u.uNight, 'earth-night-4k', true);
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ vertexShader: QUAD_V, fragmentShader: QUAD_F, uniforms: u, ...OVER })); this.quad.renderOrder = 1;
    this.fly = new THREE.Points(new THREE.BufferGeometry(), new THREE.ShaderMaterial({ vertexShader: FLY_V, fragmentShader: FLY_F, uniforms: u, ...ADD })); this.fly.renderOrder = 3;
    this.glare = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(3), 3)), new THREE.ShaderMaterial({ vertexShader: GLARE_V, fragmentShader: GLARE_F, uniforms: { uSize: { value: 10 }, uCol: { value: new THREE.Color() } }, ...ADD })); this.glare.renderOrder = 4;
    // the rock: a ball with dents
    const g = new THREE.IcosahedronGeometry(1, big ? 24 : 14), a = g.attributes.position, w = new THREE.Vector3(), dents = Array.from({ length: 16 }, (_, i) => { const z = 1 - (2 * (i + 0.5)) / 16, f = i * 2.39996; return { at: new THREE.Vector3(sqrt(1 - z * z) * cos(f), z, sqrt(1 - z * z) * sin(f)), wide: 0.16 + 0.34 * ((i * 0.618) % 1) }; });
    for (let i = 0; i < a.count; i++) { w.fromBufferAttribute(a, i).normalize(); let r = 1 + 0.1 * sin(3.1 * w.x + 1.3) * cos(2.7 * w.y) + 0.06 * sin(6.3 * w.z + 4.1 * w.x) + 0.018 * sin(17 * w.x + 9 * w.y) * sin(15 * w.z); for (const d of dents) { const x = w.angleTo(d.at) / d.wide; r += -0.11 * d.wide * 2 * exp(-x * x * x * 2.2) + 0.035 * exp(-(((x - 1.05) / 0.22) ** 2)); } a.setXYZ(i, w.x * r * 1.12, w.y * r * 0.94, w.z * r * 0.95); } g.computeVertexNormals();
    this.rock = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: { uSun: u.uSun, uHeat: { value: 0 }, uTint: { value: new THREE.Vector3(1, 1, 1) } }, vertexShader: 'varying vec3 vN, vL; void main(){ vN = normalize(mat3(modelMatrix) * normal); vL = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: `${NOISE} uniform vec3 uSun, uTint; uniform float uHeat; varying vec3 vN, vL; void main(){ vec3 n = normalize(vN); float f = fbm(vL * 5.) * .55 + fbm(vL * 17.) * .45; float l = max(dot(n, uSun), 0.) * (.75 + .5 * f) + .025; gl_FragColor = vec4(uTint * (.3 + .5 * f) * l * 1.6 + vec3(1.5, .62, .2) * uHeat * (.35 + 1.1 * f), 1.); }`, transparent: true })); this.rock.renderOrder = 5;
    for (const o of [this.quad, this.fly, this.glare, this.rock]) { o.frustumCulled = false; this.group.add(o); } for (const t of this.tags) this.group.add(t.sprite); this.set(p);
  }

  set(p: Params): void {
    this.kept = null; const made = MADE[String(p.made)] ?? MADE.stone, angle = Number(p.angle ?? 45); this.h = hit({ size: Number(p.size), speed: Number(p.speed), density: made.density, angle }); this.place = PLACES[String(p.place)] ? String(p.place) : 'sahara'; this.from = Number(p.from ?? 60);
    const h = this.h, q = (this.from * PI) / 180, s = sin((angle * PI) / 180), c = cos((angle * PI) / 180); this.path.set(sin(q) * c, s, -cos(q) * c); // towards where it comes from; `from` is a compass direction
    const pl = PLACES[this.place], la = (pl.lat * PI) / 180, lo = (pl.lon * PI) / 180, up = [cos(la) * cos(lo), cos(la) * sin(lo), sin(la)], east = [-sin(lo), cos(lo), 0], south = [sin(la) * cos(lo), sin(la) * sin(lo), -cos(la)]; this.u.uGlobe.value.set(east[0], up[0], south[0], east[1], up[1], south[1], east[2], up[2], south[2]);
    this.u.uMapOn.value = 0; const have = this.maps.get(this.place); if (have) { this.u.uMap.value = have; this.u.uMapOn.value = 1; } else { const mine = this.place; new THREE.TextureLoader().load(`/tex/map-${mine}.webp`, (t) => { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 16; this.maps.set(mine, t); if (this.place === mine) { this.u.uMap.value = t; this.u.uMapOn.value = 1; } }); }
    // how wide the picture is, from the hit to the last circle
    const reach = h.reach, ball = this.ballOf() / 1000, outer = min(1.9 * R, max(reach.trees * 2.2, reach.windows * 1.35, reach.burns * 1.5, (h.crater?.width ?? 0) * 2.5, h.burst ? reach.panes : min(reach.panes, reach.windows * 2.6), 60000) / 1000); this.near = clamp(max(ball * 9, (h.burst / 1000) * 7), 170, 9000); this.wide = clamp(outer * 2.5, 190, 3.3 * R);
    this.start = (this.near * 1.25) / h.rock.speed; this.t1 = clamp((ball / h.rock.speed) * 0.25, 0.35, 4); const slow = max(outer * 1.05, 40) / 0.33; this.last = max(slow, h.glows * 1.2, 600);
    this.throwOut(); const at = (t: number): number => this.placeOf(t), stages: ShowStage[] = [{ at: 0, label: 'On its way', when: `${plain(h.rock.speed)} km a second` }], add = (t: number, label: string, when: string): void => { const x = at(t), last = stages[stages.length - 1]; if (x > last.at + 0.115 && x < LATE - 0.1) stages.push({ at: x, label, when }); };
    stages.push({ at: HIT, label: h.burst ? 'It bursts in the air' : 'It hits', when: h.burst ? `${km(h.burst)} up` : `at ${plain(h.speed, 2)} km a second` }); const ring = (r: number, label: string): void => { if (r > 0) add(this.blastAt(r / 1000), label, `${secs(this.blastAt(r / 1000))} after`); };
    if (h.fireball) add(h.bright * 3, 'The fireball', `${km(h.fireball * 2)} wide`); ring(reach.trees, 'Trees fall as far as here'); if (reach.windows < PI * EARTH_R * 0.98) ring(reach.windows, 'Windows break'); if (!reach.windows) ring(reach.panes, 'The first windows break'); stages.push({ at: LATE, label: 'What is left', when: h.megatons > 1e5 ? 'and the years after' : 'afterwards' }); this.stages = stages;
    const e: { at: number; when: string; text: string }[] = [], say = (t: number, text: string, when = t < 0 ? `${secs(-t)} before` : t === 0 ? 'the hit' : secs(t)): void => { e.push({ at: at(t), when, text }); }, d = h.rock, every = h.every;
    say(-this.start * 0.98, `${d.size < 950 ? 'A' : 'An asteroid'}${d.size < 950 ? ` piece of ${made.name}` : ''} ${km(d.size)} wide comes in, at ${plain(d.speed)} km a second.`); if (h.breaks > 0) say(-(h.breaks - h.burst) / 1000 / (d.speed * s), `The air breaks it apart, ${km(h.breaks)} up.`);
    say(0, h.burst ? `It bursts ${km(h.burst)} above the ground.` : `It hits the ground${h.speed < d.speed * 0.97 ? `, slowed to ${plain(h.speed, 2)} km a second` : ''}.`, h.burst ? 'the burst' : 'the hit'); if (h.fireball) say(h.bright, `Rock turns to glowing gas, ${km(h.fireball * 2)} wide.`); if (h.crater) say(max(this.t1 * 2, 0.6 * sqrt(h.crater.first)), `A hole ${km(h.crater.first)} wide is open${h.crater.simple ? '.' : '. Its walls slide in.'}`);
    if (this.sea) say(max(this.t1 * 6, 2.6 * sqrt(h.crater!.first)), 'The hole closes again. A sea of melted rock is left.'); else if (h.crater && !h.crater.simple) say(max(this.t1 * 6, 2.6 * sqrt(h.crater.first)), `The crater is ${km(h.crater.width)} wide now, and ${km(h.crater.depth)} deep.`); if (h.quake > 4) say(100 / 5, `The ground shakes 100 km away: magnitude ${plain(h.quake, 2)}.`); if (reach.wood > 2000) say(this.blastAt(reach.wood / 1000), `The blast flattens wooden houses as far as ${this.circle(reach.wood)}.`); if (reach.trees > 1000) say(this.blastAt(reach.trees / 1000), `Nine of ten trees are down as far as ${this.circle(reach.trees)}.`); if (reach.windows > 0) say(this.blastAt(reach.windows / 1000), `Windows shatter as far as ${this.circle(reach.windows)}.`); else if (reach.panes > 0) say(this.blastAt(reach.panes / 1000), `The first windows break as far as ${km(reach.panes)} away.`); else say(this.blastAt(30), 'On the ground there is a bang, and nothing breaks.');
    if (h.crater && h.crater.width > 5e4) say(flight(3e6), 'Rock that was thrown out rains down 3,000 km away.'); this.news = e.sort((x, y) => x.at - y.at); if (every > 1.38e10) this.news.push({ at: LATE + 0.03, when: 'how often', text: 'Not once in the age of the Universe, at the rate of today.' });
  }
  /** Too large for a crater that stays (the paper: a first hole of more than 1,500 km). */
  private get sea(): boolean { return (this.h.crater?.first ?? 0) > 1.5e6; }
  private circle(r: number): string { return r > PI * EARTH_R * 0.98 ? 'the other side of Earth' : `${km(r)} away`; }
  /** How large the glowing ball is drawn, metres. Below 15 km a second the paper counts no fireball; the flash itself is always there. */
  private ballOf(): number { const h = this.h; return h.fireball || 0.002 * h.given ** (1 / 3); }
  /** When the blast is r km from the place: with the speed of sound, as in the paper. */
  private blastAt(r: number): number { return Math.hypot(r, this.h.burst / 1000) / 0.33; }
  private timeOf(at: number): number { if (at < HIT) { const x = 1 - at / HIT; return -this.start * x ** 1.7; } const x = min(1, (at - HIT) / (LATE - HIT)); return this.t1 * ((1 + this.last / this.t1) ** x - 1); }
  private placeOf(t: number): number { return t < 0 ? HIT * (1 - min(1, -t / this.start) ** (1 / 1.7)) : HIT + (LATE - HIT) * min(1, log(1 + t / this.t1) / log(1 + this.last / this.t1)); }

  private throwOut(): void {
    const c = this.h.crater, key = c ? `${c.first}|${this.h.given}` : ''; if (key === this.drawn) return; this.drawn = key; this.fly.visible = !!c; if (!c) return;
    const n = this.big ? 26000 : 12000, r0 = c.first / 2000, far = this.h.given < 200 * 4.18e15 ? max(c.width / 1000, this.h.fireball / 1000) : min((PI / 2) * R * 0.98, max(c.width * 1.6 / 1000, r0 * 90)), fly = new Float32Array(n * 4), orb = new Float32Array(n * 4); let q = 7; const chance = (): number => { q = (q * 16807) % 2147483647; return q / 2147483647; };
    for (let i = 0; i < n; i++) { const x = chance(), r = r0 * (far / r0) ** (x ** 1.35), a = 2 * PI * chance(), clump = 1 + 0.07 * sin(a * 5 + 1) + 0.06 * sin(a * 11 + 2.3) + 0.05 * sin(a * 23 + 0.7) + 0.16 * (chance() - 0.5), rr = min(far, r * clump), T = flight(rr * 1000); fly.set([rr, a, T, chance()], 4 * i);
      const D = rr / R, v2 = (2 * 9.81e-3 * R * tan(D / 2)) / (1 + tan(D / 2)), g = v2 / (9.81e-3 * R), e = sqrt(0.5 * ((g - 1) ** 2 + 1)), A = v2 / (2 * 9.81e-3 * (1 - e * e)), nu = PI - D / 2, E = 2 * atan2(sqrt(1 - e) * sin(nu / 2), sqrt(1 + e) * cos(nu / 2)); orb.set([A, e, sqrt((9.81e-3 * R * R) / A ** 3), E - e * sin(E)], 4 * i); }
    const g = this.fly.geometry; g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute('aFly', new THREE.BufferAttribute(fly, 4)); g.setAttribute('aOrb', new THREE.BufferAttribute(orb, 4));
  }

  update(at: number, _dt: number, f: Frame, v: ShowView): void {
    const { u, h } = this, t = this.timeOf(at), hitYet = at >= HIT, end = smooth(LATE - 0.01, LATE + 0.04, at), perPx = f.pixel, r = h.rock, burst = h.burst / 1000, s = this.path.y, ball = this.ballOf() / 1000, after = max(0, t); if (!this.noise.ready) this.noise.bake(v.renderer);
    u.uEye.value.copy(v.eye); u.uPixel.value = perPx; u.uDpr.value = f.dpr; u.uSec.value = after; u.uWide.value = this.wideAt(at) * 0.4; u.uSun.value.set(-0.62, 0.42, 0.3).normalize();
    // the rock, from where it comes to where it ends
    const ahead = this.aheadAt(t), base = new THREE.Vector3(0, burst, 0), where = this.path.clone().multiplyScalar(ahead).add(base), high = where.y, dist = v.eye.distanceTo(where), seen = 6 + 22 * smooth(HIT * 0.95, 0, at), rad = max(r.size / 2000, seen * perPx * f.dpr * dist), hot = smooth(130, 45, high) * (hitYet ? 0 : 1);
    this.rock.visible = !hitYet; this.rock.position.copy(where); this.rock.scale.setScalar(rad); this.rock.rotation.set(0.4 + at * 9, 1 + at * 5, 0.3); this.rock.material.uniforms.uHeat.value = hot; (this.rock.material.uniforms.uTint.value as THREE.Vector3).set(...(r.density < 1500 ? [0.75, 0.85, 1] : r.density > 6000 ? [0.95, 0.85, 0.76] : [0.95, 0.88, 0.8]) as [number, number, number]);
    const ended = base, enter = (AIR - burst) / s; u.uBase.value = burst; u.uFireC.value.copy(ended); u.uTrail.value.set(ahead, enter, hitYet ? exp(-after / max(0.4, this.t1 * 6)) : hot, clamp(r.size / 1000 * 1.4, 0.35, 60)); u.uFlash.value = hitYet ? smooth(0, 1, after / 3) * exp(-after / 500) : 0; if (ahead > enter) u.uTrail.value.x = 1e9;
    // fire: it swells, shines as long as the paper says, then rises as dust
    const lasts = h.glows || clamp(ball * 9, 1.5, 60), bright = h.bright || ball / max(5, h.speed), swell = hitYet ? min(1, (after / max(bright, 1e-3)) ** 0.42) * (1 + 0.5 * smooth(lasts * 0.6, lasts * 8, after)) : 0, heat = hitYet ? exp(-after / (lasts * 0.62)) : 0, gone = exp(-max(0, after - lasts * 3) / (lasts * (h.burst ? 5 : 9))) * (1 - end), lift = h.burst ? 0 : min(18, ball * 1.2) * smooth(lasts * 0.6, lasts * 6, after); if (h.burst) u.uFireC.value.y += min(8, ball * 6) * smooth(lasts, lasts * 12, after); else u.uFireC.value.set(0, lift * 0.6, 0);
    u.uFire.value.set(hitYet ? ball * swell : 0, h.burst ? 0.9 : 0.86 + 0.25 * smooth(lasts, lasts * 6, after), heat, ball); u.uFireOn.value = hitYet ? gone * smooth(0.6, 3, (ball * swell) / (v.dist * perPx * f.dpr)) : 0;
    const flash = hitYet ? 0.85 * exp(-after / (bright * 2.5 + this.t1)) + 0.15 * heat : hot * 0.12; u.uLit.value = hitYet ? 2.6 * heat + 1.6 * flash : 0; u.uTint.value.set(1, 0.55 + 0.35 * heat, 0.25 + 0.55 * heat * heat);
    const g = this.glare.material.uniforms, look = (ball * swell) / (v.eye.distanceTo(ended) * perPx); (this.glare.geometry.attributes.position as THREE.BufferAttribute).setXYZ(0, where.x, where.y, where.z).needsUpdate = true; this.glare.visible = flash > 0.01; g.uSize.value = min(2000, ((hitYet ? 110 * f.dpr : 60 * f.dpr) + 4.2 * look) * (0.5 + 0.5 * flash)); (g.uCol.value as THREE.Color).setRGB(1, 0.7 + 0.2 * flash, 0.42 + 0.4 * flash).multiplyScalar(hitYet ? 1.5 * flash : hot * 0.7);
    // waves
    const front = hitYet ? sqrt(max(0, (after * 0.33) ** 2 - burst * burst)) : 0, press = front > 0 ? h.push(front * 1000) : 0, out = this.wide * 0.62, power = clamp((Math.log10(max(press, 1)) - 2.2) / 2.2); u.uBlast.value.set(front, front > 0 ? power * smooth(PI * R, PI * R * 0.8, front) * (1 - end) : 0, 0, 0); u.uDusty.value = h.reach.trees > 0 ? smooth(0, 0.05, front / max(1, this.wide)) * (1 - smooth(1.5, 4, front / (h.reach.trees / 1000))) * (1 - end) : 0;
    const quake = after * 5, felt = !h.burst && quake > 1 ? h.shake(min(quake, PI * R) * 1000) : 0; u.uQuake.value.set(quake, quake < PI * R ? clamp((felt - 2.5) / 5) * smooth(0, 0.04, quake / out) * (1 - end) : 0, 0, 0);
    // what stays
    const done = (x: number): number => (x > 0 && front > x / 1000 ? 1 : 0), re = h.reach, cap = (x: number): number => (x > PI * EARTH_R * 0.9 ? 0 : x / 1000), panes = re.windows ? 0 : cap(re.panes); u.uZone.value.set(done(re.windows) * cap(re.windows), done(re.trees) * cap(re.trees), after > lasts * 0.3 ? cap(re.burns) : 0, done(re.panes) * panes); u.uZoneOn.value = 1; u.uBurned.value = smooth(lasts * 0.1, lasts, after); if (!h.fireball) u.uBurned.value = 0;
    if (h.crater) { const open = min(1, (after / (0.6 * sqrt(h.crater.first))) ** 0.5), first = h.crater.first / 1000, slide = smooth(1, 4, after / (0.6 * sqrt(h.crater.first))); let lo = 0, hi = (PI / 2) * R; for (let i = 0; i < 26; i++) { const m = (lo + hi) / 2; if (flight(m * 1000) < after) lo = m; else hi = m; } const small = h.given < 200 * 4.18e15 ? max(h.crater.width, h.fireball) / 1000 : 1e9; u.uGround.value.set(first, min(small, max(first * 0.6 * open, lo)), (first + (h.crater.width / 1000 - first) * slide) * 0.5 * open, (1 - end) * exp(-after / 9000) * smooth(0, 1, h.speed - 12)); } else u.uGround.value.set(0, 0, 0, 0);
    u.uHotFor.value = lasts * 0.5; const veil = h.megatons > 1e5 ? smooth(LATE + 0.01, 0.985, at) * smooth(5, 7.4, Math.log10(h.megatons)) : 0; u.uVeil.value = veil;
    // words in the picture, to the right of the place, each on its own circle
    const placed: THREE.Vector3[] = [], px = v.dist * perPx * f.dpr, side = v.yaw + PI / 2, tag = (k: number, text: string, km1: number, on: number, turn: number): boolean => { const T = this.tags[k]; if (km1 <= 0 || on < 0.02 || km1 / px < 26) { T.put('', onGround(0, 0), v.eye, 1, 0); return false; } const p = onGround(km1, side + turn); if (placed.some((x) => x.distanceTo(p) < 20 * px)) { T.put('', p, v.eye, 1, 0); return false; } placed.push(p); const away = p.clone().sub(v.eye).normalize(), n = p.clone().add(new THREE.Vector3(0, R, 0)).normalize(); T.put(text, p, v.eye, perPx * f.dpr, on * smooth(0.02, 0.16, -away.dot(n)) * (1 - 0.0 * veil)); return true; };
    const z = u.uZone.value, wide = h.crater ? h.crater.width / 2000 : 0, shown = done(re.windows) || done(re.trees) || at > LATE - 0.04; tag(0, h.crater ? (this.sea ? 'Melted rock' : `Crater, ${km(h.crater.width)} wide`) : '', wide, shown && h.crater ? 1 : 0, 0.75); tag(1, 'Fires as far as here', z.z, 0.95 * smooth(1, 2, after / max(1, lasts * 0.3)), -1.5); tag(2, 'Trees fall', z.y, 0.95, -1.5); tag(3, 'Windows shatter', z.x, 0.95, -1.5); tag(4, 'The first windows break', z.w, 0.95, -1.5); tag(5, 'The ground shakes', quake, u.uQuake.value.y > 0.05 && quake < this.wide * 0.6 ? 0.85 : 0, -0.85);
  }

  /** Kilometres left on its path. */
  private aheadAt(t: number): number { return t < 0 ? -t * this.h.rock.speed : 0; }
  private wideAt(at: number): number { const a = this.near, b = this.wide; return a * (b / a) ** smooth(HIT + 0.05, HIT + 0.05 + (LATE - HIT) * 0.72, at); }
  camera(at: number): ReturnType<ShowRun['camera']> { const d = this.wideAt(at), high = smooth(1500, 9000, d); const look = this.path.clone().multiplyScalar(this.aheadAt(this.timeOf(at)) * 0.74); look.y += (this.h.burst / 1000) * 0.5 * (1 - smooth(HIT + 0.1, HIT + 0.5, at)); const deep = 6371 * 0.95 * smooth(3500, 14000, d); look.y -= deep; /* far back, the whole globe is what one looks at */ return { dist: d, target: [look.x, look.y, look.z], min: max(60, deep * 1.5), max: 30000, pitch: 0.5 + 0.42 * high, yaw: -0.32 + 0.5 * at }; }
  sky(at: number): number { return 0.8 - 0.5 * smooth(HIT, HIT + 0.05, at); }

  shape(at: number): { h: number; color: string } {
    if (at < HIT) { const x = at / HIT; return { h: 0.05 + 0.07 * x ** 4, color: `rgb(${[150 + 90 * x ** 3, 150 + 20 * x ** 3, 155 - 40 * x ** 3].map(round).join(' ')})` }; }
    const x = (at - HIT) / (LATE - HIT), k = exp(-x * 4.2), c = [255, 236 - 120 * smooth(0, 0.35, x) + 20 * smooth(0.35, 1, x), 205 - 160 * smooth(0, 0.3, x) + 80 * smooth(0.4, 1, x)], g = smooth(0.35, 0.95, x); return { h: at > LATE ? 0.05 : 0.05 + 0.92 * k, color: `rgb(${c.map((q, i) => round(q + ([118, 112, 108][i] - q) * g)).join(' ')})` };
  }

  words(at: number): ReturnType<ShowRun['words']> {
    const k = round(at * 1200) / 1200; if (this.kept?.at === k) return this.kept.say; const h = this.h, r = h.rock, t = this.timeOf(k), re = h.reach, made = Object.values(MADE).find((m) => m.density === r.density)!, Mt = h.megatons, front = t > 0 ? sqrt(max(0, (t * 0.33) ** 2 - (h.burst / 1000) ** 2)) : 0; let now: string;
    if (k < HIT) { const up = -t * r.speed * this.path.y + h.burst / 1000; now = up > AIR ? 'It comes in from space. Nothing slows it down.' : h.breaks && up * 1000 < h.breaks ? 'The air in front of it is crushed so hard that it breaks apart.' : 'It is in the air now. The air in front of it glows.'; }
    else if (k >= LATE) now = h.energy > 1e27 ? 'Glowing rock vapour wraps the whole Earth, and the top of all seas boils away. Whatever lives on could only be deep down.' : Mt > 3e7 ? 'Dust and soot hide the Sun for years. Plants die first, then those who eat them. 66 million years ago three of every four kinds of living things died out.' : Mt > 1e5 ? 'Dust spreads round the whole world and dims the Sun. Harvests could fail everywhere.' : Mt > 1e3 ? 'A whole region is destroyed. The rest of the world goes on.' : h.crater ? 'A hole in the ground, and broken land around it.' : re.windows ? 'No crater. Everything happened in the air.' : 'No crater, and hardly a trace.';
    else if (t < (h.glows || 3)) now = h.burst ? 'All its energy goes into the air at once. For a moment it is brighter than the Sun.' : h.fireball ? 'Rock turns to gas hotter than a flame. Whoever sees it is burned.' : 'It stops within moments. All its motion turns into heat, and into throwing rock.';
    else if (h.crater && front < re.windows / 1000) now = h.given < 200 * 4.18e15 ? 'The blast runs outward through the air, as fast as sound.' : 'The ground shakes first, then the rock comes down, then the blast arrives.';
    else now = re.windows ? 'The blast gets weaker with every kilometre.' : 'The blast is on its way. It sounds like thunder, far too loud.';
    const times = Mt / 0.015, bombs = times < 0.95 ? 'less than the bomb of Hiroshima' : times < 1e6 ? `${plain(times, 2)} times the bomb of Hiroshima` : `${plain((h.energy) / 6e20, 2)} times what all people use in a year`, facts = [
      { label: 'Energy', value: Mt < 1 ? `${plain(Mt * 1e6, 2)} tons of TNT` : `${plain(Mt, 2)} megatons of TNT`, note: `${bombs[0].toUpperCase()}${bombs.slice(1)}.` },
      { label: 'In the air', value: h.burst ? `bursts ${km(h.burst)} up` : h.breaks ? 'breaks up, but reaches the ground' : 'hardly slowed', note: h.breaks ? `It comes apart ${km(h.breaks)} up. ${h.burst ? 'What is left falls as small stones.' : `It hits the ground at ${plain(h.speed, 2)} km a second.`}` : `It hits the ground at ${plain(h.speed, 3)} km a second.` },
      this.sea ? { label: 'Crater', value: 'none that lasts', note: 'The hole is so large that it fills with melted rock and closes again.' } : h.crater ? { label: 'Crater', value: `${km(h.crater.width)} wide`, note: `${km(h.crater.depth)} deep.` } : { label: 'Crater', value: 'none' },
      ...(h.fireball ? [{ label: 'Burns and fires', value: re.burns ? `as far as ${km(re.burns)}` : 'none', note: `The fireball is ${km(h.fireball * 2)} wide and glows for ${secs(h.glows)}. Where Earth’s curve hides it, nobody is burned.` }] : []),
      { label: 'Trees fall', value: re.trees ? `as far as ${this.circle(re.trees).replace(' away', '')}` : 'nowhere', note: 'Winds of more than 62 m a second blow down nine of ten.' },
      { label: re.windows ? 'Windows shatter' : 'The first windows break', value: re.windows || re.panes ? `as far as ${this.circle(re.windows || re.panes).replace(' away', '')}` : 'nowhere', note: Mt > 1e4 ? 'For a hit this large the real blast is probably 2 to 5 times weaker than this estimate.' : undefined },
      ...(h.crater ? [{ label: 'Earthquake', value: h.quake > 3 ? `magnitude ${plain(h.quake, 2)}` : 'too weak to feel', note: h.quake > 9.5 ? 'More than any earthquake ever measured. The strongest was 9.5.' : undefined }] : []),
      { label: 'How often', value: h.every > 1.38e10 ? 'never again, most likely' : `about every ${plain(h.every, 1)} years`, note: h.every > 1.38e10 ? 'Things this large hit Earth only when it was young.' : 'Somewhere on Earth, on average, for a hit with this energy.' },
      { label: 'How it is drawn', value: `${made.name}, coming in at ${plain(r.angle, 2)}°`, note: 'The rock is drawn larger than it is. Waves of the sea are left out: how large they get is disputed. The map is today’s. Fire and dust have the right size, their shapes are made up.' },
    ]; const say = { clock: k >= LATE ? (Mt > 1e5 ? 'The years after' : 'Afterwards') : t < 0 ? `${secs(-t)} before` : `${secs(t)} after`, now, sure: 'predicted' as const, basis: 'An estimate, from craters and bomb tests that were measured. The truth may be half as much or twice as much.', facts }; this.kept = { at: k, say }; return say;
  }
  events(at: number): { when: string; text: string }[] { return this.news.filter((e) => e.at <= at + 1e-6).slice(-5).map(({ when, text }) => ({ when, text })); }
  dispose(): void { this.quad.geometry.dispose(); this.quad.material.dispose(); this.fly.geometry.dispose(); this.fly.material.dispose(); this.glare.geometry.dispose(); this.glare.material.dispose(); this.rock.geometry.dispose(); this.rock.material.dispose(); for (const t of this.tags) t.dispose(); for (const t of this.maps.values()) t.dispose(); this.group.removeFromParent(); }
}

export const impact: Show = {
  id: 'impact', title: 'Something hits Earth', line: 'From a rock like a house to one that ends an age. Choose how large, how fast, and where.',
  needs: [
    { id: 'size', label: 'How wide', kind: 'range', min: 5, max: 1e5, value: 15000, unit: 'm', log: true },
    { id: 'speed', label: 'How fast', kind: 'range', min: 11.2, max: 72, value: 20, unit: 'km/s' },
    { id: 'made', label: 'Made of', kind: 'choice', value: 'stone', options: [{ value: 'ice', label: 'Ice and dust' }, { value: 'stone', label: 'Stone' }, { value: 'iron', label: 'Iron' }] },
    { id: 'place', label: 'Where', kind: 'choice', value: 'yucatan', options: Object.entries(PLACES).map(([value, p]) => ({ value, label: p.name })) },
  ],
  more: [{ id: 'angle', label: 'How steep', kind: 'range', min: 5, max: 90, value: 60, unit: '°' }, { id: 'from', label: 'Where it comes from', kind: 'range', min: 0, max: 360, value: 45, unit: '° (0 north, 90 east)' }],
  presets: [
    { id: 'chicxulub', label: 'The end of the dinosaurs', set: { size: 15000, speed: 20, made: 'stone', place: 'yucatan', angle: 60, from: 45 } },
    { id: 'chelyabinsk', label: 'Chelyabinsk, 2013', set: { size: 19, speed: 19, made: 'stone', place: 'chelyabinsk', angle: 18, from: 103 } },
    { id: 'tunguska', label: 'Tunguska, 1908', set: { size: 60, speed: 15, made: 'stone', place: 'tunguska', angle: 45, from: 110 } },
    { id: 'arizona', label: 'The crater in Arizona', set: { size: 45, speed: 12.8, made: 'iron', place: 'arizona', angle: 45, from: 30 } },
    { id: 'apophis', label: 'If Apophis hit (it will miss)', set: { size: 375, speed: 12.6, made: 'stone', place: 'sahara', angle: 45, from: 60 } },
  ],
  open: async (p, big) => new ImpactRun(p, big),
};
