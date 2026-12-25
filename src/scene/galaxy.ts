// The Milky Way seen from outside, and from inside its disc: light and dust in three dimensions, from measured numbers.
// Every number and its source: docs/credits-galaxy.md. What nobody has measured (the far side) is filled in alike.
//
// How it is drawn. A map of the disc seen from above is drawn once (young stars, dust, glowing gas, old stars).
// Every pixel then walks along its line of sight through the disc: it adds the light of each layer at its true height
// and lets the dust in front take light away, blue more than red. The bulge is added by formula, so it has no grain.
// Bright single lights (star clouds, glowing gas, the 157 known globular clusters) are points on top.
import * as THREE from 'three';
import { NOISE } from './noise';
import { GALACTIC_NORTH, fromRaDec } from './sky';
import type { Frame } from '../types';

// ---------------------------------------------------------------- where things are
const KPC = 3261.5638; // light years
/** The Sun's distance from the centre, light years (GRAVITY 2019: 8,178 parsecs). */
export const SUN_DISTANCE = 26670;
/** The Sun's height above the middle of the disc, light years (Bennett and Bovy 2019: 20.8 parsecs). */
export const SUN_HEIGHT = 20.8 * 3.2615638;

// The centre is the black hole Sagittarius A*. The disc is tilted against the sky's galactic equator by 0.1 degrees,
// just enough to put the Sun at its measured height.
const TO_CENTRE = fromRaDec(266.416837, -29.007811).normalize();
const NORTH = ((): THREE.Vector3 => {
  const s = SUN_HEIGHT / SUN_DISTANCE, flat = GALACTIC_NORTH.clone().addScaledVector(TO_CENTRE, -GALACTIC_NORTH.dot(TO_CENTRE)).normalize();
  return flat.multiplyScalar(Math.sqrt(1 - s * s)).addScaledVector(TO_CENTRE, -s);
})();
const GX = TO_CENTRE.clone().addScaledVector(NORTH, -TO_CENTRE.dot(NORTH)).normalize(); // in the disc, from the Sun's side to the centre
const GY = new THREE.Vector3().crossVectors(NORTH, GX); // the way the Sun moves

/** The Sun's place seen from the centre of the galaxy: light years, scene axes. */
export function sunFromCentre(): THREE.Vector3 { return TO_CENTRE.clone().multiplyScalar(-SUN_DISTANCE); }
/** A place in the sky (right ascension and declination, J2000, degrees) at a distance from the Sun, seen from the
 *  centre of the galaxy: light years, scene axes. */
export function fromSky(ra: number, dec: number, lightYears: number): THREE.Vector3 { return sunFromCentre().addScaledVector(fromRaDec(ra, dec).normalize(), lightYears); }
/** The galaxy's own axes in the scene: x from the Sun's side through the centre, y the way the Sun moves, z north. */
export const galaxyAxes = (): { x: THREE.Vector3; y: THREE.Vector3; z: THREE.Vector3 } => ({ x: GX.clone(), y: GY.clone(), z: NORTH.clone() });
/** From the galaxy's own axes (light years from the centre) to scene axes. */
export function fromGalaxy(x: number, y: number, z: number): THREE.Vector3 { return new THREE.Vector3().addScaledVector(GX, x).addScaledVector(GY, y).addScaledVector(NORTH, z); }

// ---------------------------------------------------------------- the spiral arms (Reid et al. 2019, table 2)
// An arm is a chain of pieces of ln(R / Rk) = -(b - bk) tan(pitch): R the distance from the centre in kiloparsecs, b the
// angle round the centre in degrees, 0 towards the Sun, growing the way the galaxy turns. `seen` is the part that was
// measured with masers; the rest carries the same winding on.
const rad = Math.PI / 180;
const spiral = (rk: number, bk: number, pitch: number, b: number): number => rk * Math.exp(-(b - bk) * rad * Math.tan(pitch * rad));
export interface Arm { id: string; name: string; at: [number, number][]; seen: [number, number][]; young: number; old: number; wide: number }
export const ARMS: Arm[] = [
  { // Norma (kink 18 deg at 4.46 kpc, pitch -1.0 below and 19.5 above) runs on into the Outer arm (kink 18 deg at 12.24 kpc, 3.0 and 9.4)
    id: 'norma', name: 'Norma and Outer Arm', young: 0.9, old: 0.5, wide: 1,
    at: [[62, spiral(4.46, 18, 19.5, 62)], [18, 4.46], [5, spiral(4.46, 18, -1.0, 5)], [-289, spiral(12.24, 18, 9.4, 71)], [-342, 12.24], [-376, spiral(12.24, 18, 3.0, -16)], [-470, spiral(12.24, 18, 3.0, -16) * Math.exp(94 * rad * Math.tan(9.4 * rad))]],
    seen: [[5, 54], [-376, -289]],
  },
  { // Scutum-Centaurus (kink 23 deg at 4.91 kpc, 14.1 and 12.1)
    id: 'scutum', name: 'Scutum-Centaurus Arm', young: 1.15, old: 1,
    wide: 1, at: [[125, spiral(4.91, 23, 12.1, 125)], [23, 4.91], [0, spiral(4.91, 23, 14.1, 0)], [-400, spiral(4.91, 23, 14.1, 0) * Math.exp(400 * rad * Math.tan(11 * rad))]],
    seen: [[0, 104]],
  },
  { // Sagittarius-Carina (kink 24 deg at 6.04 kpc, 17.1 and 1.0); about 10 degrees beyond its tangent in the southern sky
    id: 'sagittarius', name: 'Sagittarius-Carina Arm', young: 0.95, old: 0.45, wide: 1,
    at: [[230, spiral(6.04, 24, 1.0, 97) * Math.exp(-133 * rad * Math.tan(12 * rad))], [97, spiral(6.04, 24, 1.0, 97)], [24, 6.04], [-20, spiral(6.04, 24, 17.1, -20)], [-330, spiral(6.04, 24, 17.1, -20) * Math.exp(310 * rad * Math.tan(10 * rad))]],
    seen: [[2, 97]],
  },
  { // Perseus (kink 40 deg at 8.87 kpc, 10.3 and 8.7)
    id: 'perseus', name: 'Perseus Arm', young: 1.1, old: 1, wide: 1.1,
    at: [[378, spiral(8.87, 40, 8.7, 378)], [40, 8.87], [-23, spiral(8.87, 40, 10.3, -23)], [-230, spiral(8.87, 40, 10.3, -230)]],
    seen: [[-23, 115]],
  },
  { // The Local Arm, ours: a short piece (9 deg at 8.26 kpc, 11.4)
    id: 'local', name: 'Local Arm', young: 0.7, old: 0.25, wide: 0.8,
    at: [[52, spiral(8.26, 9, 11.4, 52)], [9, 8.26], [-36, spiral(8.26, 9, 11.4, -36)]],
    seen: [[-8, 34]],
  },
];
/** Distance from the centre (kiloparsecs) of an arm at the angle b (degrees, 0 towards the Sun, growing the way the galaxy turns). */
function armRadius(a: Arm, b: number): number {
  const n = a.at; b = Math.min(n[0][0], Math.max(n[n.length - 1][0], b));
  for (let i = 1; i < n.length; i++) if (b >= n[i][0]) { const t = (n[i - 1][0] - b) / (n[i - 1][0] - n[i][0]); return Math.exp(Math.log(n[i - 1][1]) * (1 - t) + Math.log(n[i][1]) * t); }
  return n[n.length - 1][1];
}
const inPlane = (kpc: number, b: number): [number, number] => [-Math.cos(b * rad) * kpc * KPC, Math.sin(b * rad) * kpc * KPC];
/** A point on an arm, for a name: light years from the centre, scene axes. `along` 0 = its inner end, 1 = its outer end. */
export function onArm(id: string, along: number): THREE.Vector3 {
  const a = ARMS.find((q) => q.id === id) ?? ARMS[0], b = a.at[0][0] + (a.at[a.at.length - 1][0] - a.at[0][0]) * Math.min(1, Math.max(0, along)), p = inPlane(armRadius(a, b), b);
  return fromGalaxy(p[0], p[1], 0);
}

// ---------------------------------------------------------------- measured shape, in light years
const DISC_LENGTH = 2.6 * KPC, DISC_HEIGHT = 0.3 * KPC; // thin disc: its light falls to 1/e over these (Bland-Hawthorn and Gerhard 2016)
const THICK_LENGTH = 2.0 * KPC, THICK_HEIGHT = 0.9 * KPC, THICK_SHARE = 0.12; // thick disc, and its share of the stars in a column at the Sun
const BAR_ANGLE = 27; // degrees between the bulge's long axis and the line from the Sun to the centre; the near end is ahead of us
const LONG_BAR_ANGLE = 30, LONG_BAR_HALF = 5.0; // degrees, kiloparsecs (Wegg, Gerhard and Portail 2015)
const BULGE = [0.70 * KPC, 0.44 * KPC, 0.18 * KPC]; // 1/e lengths along the bar, across it, and upward (Wegg and Gerhard 2013)
const SHOWN = 0.6; // chosen for the eye: the disc's light is drawn fading outward this much slower than it does (1 = true)
const GAS_HEIGHT = 300; // dust and gas: a layer with this spread about the middle (92 parsecs); newborn stars lie in half of that
const EDGE = 19.5 * KPC; // the picture ends here; stars and gas go on, ever thinner
const MAP = 21 * KPC; // half the width of the map

// The globular clusters we know: galactic longitude and latitude (degrees), distance from the Sun (kiloparsecs),
// brightness (absolute magnitude). Harris 1996, edition of 2010, https://physics.mcmaster.ca/~harris/mwgc.dat (own terms, see CREDITS.md). One had no brightness; it is given -5.
const CLUSTERS = [305.89,-44.89,4.5,-9.42,152.3,-89.38,8.9,-6.75,301.53,-46.25,8.6,-8.43,161.22,-60.76,30.1,-2.46,270.54,-52.12,16.3,-7.8,130.06,19.03,11.1,-2.52,258.34,-48.47,123.3,-4.73,218.1,-41.33,90.1,-5.13,170.53,-9.07,27.2,-7.97,244.51,-35.03,12.1,-8.33,227.23,-29.35,12.9,-7.86,245.63,-16.0,10.8,-6.31,180.37,25.24,82.6,-9.42,195.12,25.54,34.7,-0.35,261.32,7.0,39.4,-5.73,282.19,-11.25,9.6,-9.39,292.27,-19.02,8.1,-4.12,240.15,41.86,92.5,-5.69,277.23,8.64,4.9,-7.45,202.31,71.8,108.7,-6.01,260.99,70.75,48.3,-1.35,252.85,77.19,19.3,-6.17,300.99,-9.88,5.8,-7.79,300.88,11.67,21.2,-6.35,299.63,36.05,10.3,-7.37,303.6,-8.02,6.6,-8.17,332.96,79.76,17.9,-8.71,335.7,78.95,17.4,-6.76,309.1,14.97,5.2,-10.26,42.22,78.71,10.2,-8.88,311.61,10.57,11.7,-8.74,320.28,33.51,32.2,-1.81,42.15,73.59,16.0,-6.98,342.21,49.26,25.2,-7.69,331.06,30.36,35.0,-7.83,307.35,-20.47,18.8,-7.32,332.56,22.07,32.1,-8.85,0.85,45.86,23.2,-5.17,342.95,30.29,12.5,-7.23,3.86,46.8,7.5,-8.81,326.6,4.86,7.7,-7.81,327.58,4.19,10.6,-7.18,328.41,4.34,18.9,-4.06,337.02,13.27,10.4,-8.44,328.77,-2.8,8.0,-6.6,28.74,42.19,76.5,-4.8,352.67,19.46,10.0,-8.23,350.97,15.97,2.2,-7.19,317.74,-15.82,15.4,-6.94,351.93,15.7,8.9,-6.85,342.37,6.94,10.1,-8.36,345.08,9.19,8.2,-4.82,3.37,23.01,6.4,-7.12,351.91,12.1,8.3,-4.02,59.01,40.91,7.1,-8.55,73.64,40.31,30.5,-8.06,15.72,26.31,4.8,-7.31,339.19,-1.85,9.8,-6.45,358.92,13.52,11.5,-6.29,15.14,23.08,4.4,-7.48,347.79,3.31,10.3,-7.15,18.88,24.3,45.1,-5.51,353.57,7.32,6.8,-9.18,356.87,9.38,8.8,-9.13,358.35,9.94,15.3,-7.96,0.13,11.02,9.4,-7.36,357.62,7.83,9.5,-7.78,355.83,5.38,5.9,-7.3,357.18,5.76,10.4,-8.34,68.34,34.86,8.3,-8.21,0.97,8.0,7.8,-6.96,5.54,10.71,7.9,-7.95,4.9,9.72,8.5,-6.42,6.72,10.22,15.1,-8.51,359.59,5.43,9.2,-8.07,341.42,-7.17,5.6,-6.47,16.54,15.15,25.0,-6.15,356.32,2.3,7.5,-5.88,18.41,16.04,3.5,-5.74,356.02,1.31,7.2,-4.48,357.44,2.12,8.2,-6.46,325.55,-17.57,7.6,-6.95,354.84,-0.16,8.2,-7.32,350.18,-3.42,10.9,-7.5,357.57,1.0,6.7,-4.41,350.8,-3.42,8.2,-6.17,345.56,-6.74,9.9,-9.41,21.32,14.81,9.3,-9.1,3.45,3.98,10.6,-7.9,338.17,-11.96,2.3,-6.64,2.1,1.78,5.8,-6.79,28.09,16.23,20.6,-6.67,356.69,-2.47,13.7,-6.98,3.84,1.69,6.9,-7.42,7.73,3.8,8.5,-8.75,353.53,-5.01,11.6,-9.63,358.57,-2.16,6.8,-7.59,355.72,-3.87,11.6,-7.22,5.13,0.76,7.8,-6.91,348.03,-10.01,11.3,-7.2,3.61,-1.99,7.1,-3.71,2.77,-2.5,6.3,-7.0,19.23,6.76,10.6,-8.25,4.49,-1.99,5.8,-6.35,1.02,-3.93,7.7,-7.65,27.18,10.44,6.8,-4.75,1.14,-4.17,7.9,-6.57,20.8,6.78,7.8,-8.29,3.29,-3.31,5.3,-6.35,5.84,-2.2,3.0,-6.94,349.29,-11.19,7.5,-8.52,10.48,0.11,3.6,-6.11,346.9,-12.57,21.4,-4.87,5.26,-3.03,6.0,-7.77,9.79,-0.61,4.9,-4.86,0.2,-6.02,7.4,-6.44,21.83,5.67,5.4,-6.67,8.37,-2.1,4.8,-4.14,0.48,-6.68,10.9,-8.28,3.36,-5.27,6.5,-4.19,14.14,-0.64,5.5,-5,342.14,-16.41,13.5,-7.69,2.79,-7.91,7.9,-7.49,7.8,-5.58,5.5,-8.16,7.9,-7.15,9.4,-7.12,1.72,-10.27,8.8,-7.64,9.81,-6.44,8.1,-6.66,1.53,-11.38,10.0,-6.66,9.89,-7.55,3.2,-8.5,14.11,-6.79,12.8,-5.51,2.85,-12.51,9.0,-7.12,31.31,-0.1,4.2,-5.91,25.35,-4.32,6.9,-7.5,5.61,-14.09,26.5,-9.98,12.88,-10.9,7.1,-5.66,0.07,-17.3,8.7,-7.83,36.2,-2.21,7.9,-6.7,336.49,-25.63,4.0,-7.73,36.11,-3.92,7.4,-7.84,62.66,8.34,9.4,-7.41,3.39,-20.07,22.8,-5.01,52.43,2.72,5.9,-5.79,8.55,-20.79,28.6,-5.29,8.79,-23.27,5.4,-7.57,5.76,-24.56,26.3,-5.07,31.81,-15.57,13.4,-6.92,56.75,-4.56,4.0,-5.61,20.3,-25.75,20.9,-8.57,52.1,-18.89,15.6,-7.45,35.16,-32.68,17.0,-7.04,63.77,-19.41,41.2,-7.67,65.01,-27.31,10.4,-9.19,53.37,-35.77,11.5,-9.03,27.18,-46.84,8.1,-7.45,30.51,-47.68,19.0,-4.47,87.1,-42.7,26.0,-3.76,53.39,-63.48,26.3,-5.81];

// ---------------------------------------------------------------- the map of the disc, drawn once
const fl = (x: number): string => (Number.isInteger(x) ? x.toFixed(1) : String(+x.toPrecision(7)));
/** The arms as shader code: every piece adds its ridge of young stars, its dust lane on the inner side, and its old stars. */
function armCode(): string {
  let s = '';
  ARMS.forEach((a, n) => {
    const hi = a.at[0][0] * rad, lo = a.at[a.at.length - 1][0] * rad;
    for (let i = 1; i < a.at.length; i++) {
      const [b0, r0] = a.at[i - 1], [b1, r1] = a.at[i], slope = Math.log(r1 / r0) / ((b1 - b0) * rad), parts = Math.ceil((b0 - b1) / 300);
      // a piece may not reach round the whole circle, or it would meet itself
      for (let j = 0; j < parts; j++) {
        const from = b0 + ((b1 - b0) * j) / parts, to = b0 + ((b1 - b0) * (j + 1)) / parts;
        s += `piece(R, be, rag, ${fl(to * rad)}, ${fl(from * rad)}, ${fl(Math.log(r0) + (from - b0) * rad * slope)}, ${fl(slope)}, ${fl(hi)}, ${fl(lo)}, vec4(${fl(a.young)}, ${fl(a.old)}, ${fl(a.wide)}, ${fl(n * 7.3 + 1)}), arm);\n`;
      }
    }
  });
  return s;
}
const BAKE = /* glsl */ `${NOISE}
varying vec2 vUv;
const float TAU = 6.2831853;
float fb(vec2 p, float z){ return fbm(vec3(p, z)); }
float ridge(vec3 q){ float a = .5, s = 0.; for (int i = 0; i < 5; i++) { float n = 1. - abs(2. * n3(q) - 1.); s += a * n * n; q = q * 2.07 + 5.3; a *= .5; } return s; }
// Noise that is drawn out along a winding of the given pitch, as everything in a turning disc is. It closes round the circle.
vec3 wound(float R, float be, float tanPitch, float across, float along, float seed){ float a = be + log(R) / tanPitch; return vec3(cos(a) * across, sin(a) * across, log(R) * along + seed); }
// One piece of an arm between the angles lo and hi. arm: x young stars, y dust lane, z glowing gas, w old stars.
void piece(float R, float be, float rag, float lo, float hi, float lnR0, float slope, float armHi, float armLo, vec4 k, inout vec4 arm){
  float b = be + TAU * ceil((lo - be) / TAU); if (b > hi) return;
  float Ra = exp(lnR0 + (b - hi) * slope);
  float w = max((.336 + .036 * (Ra - 8.15)) * k.z, .17);                        // the arm's measured width grows outward (kiloparsecs)
  float s = (R - Ra) / (w * sqrt(1. + slope * slope));
  // an arm is bright in some stretches and nearly broken in others
  float ends = smoothstep(armHi, armHi - .45, b) * smoothstep(armLo, armLo + 1.3, b) * (.32 + 1.05 * smoothstep(.28, .72, n3(vec3(b * 2.3, k.w, .5))));
  float sy = s + rag * 1.5;
  arm.x += k.x * ends * (exp(-.5 * (sy - .5) * (sy - .5) / .9) + .3 * exp(-.5 * (sy - 1.2) * (sy - 1.2) / 5.));
  arm.y += k.x * ends * exp(-.5 * (sy + 1.1) * (sy + 1.1) / .42);
  arm.z += k.x * ends * exp(-.5 * (sy - .05) * (sy - .05) / .55);
  arm.w += k.y * ends * exp(-.5 * s * s / 8.);
}
// Round knots scattered on a grid: glowing gas and star clouds come in beads, a few large and many small.
float knots(vec2 p, float cell, float much, float seed){
  vec2 g = p / cell, i = floor(g); float s = 0.;
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
    vec2 c = i + vec2(x, y); float h1 = h31(vec3(c, seed)), h2 = h31(vec3(c, seed + 3.7)), h3 = h31(vec3(c, seed + 8.1)), h4 = h31(vec3(c, seed + 12.9));
    vec2 d = g - c - vec2(h1, h2); float big = h3 * h3 * h3 * h3, r = .06 + .3 * big;
    s += step(1. - much, h4) * exp(-dot(d, d) / (r * r)) * (.4 + 1.8 * big);
  }
  return s;
}
void main(){
  vec2 p = (vUv * 2. - 1.) * ${fl(MAP / KPC)};                                      // kiloparsecs; the Sun is at (-8.18, 0)
  // nothing in a galaxy is a clean curve: push every place a little, in broad sweeps, middling ones and small ones
  vec2 q = p + (vec2(fb(p * .3, 1.), fb(p * .3, 9.)) - .5) * 1.25 + (vec2(fb(p * 1.1, 4.), fb(p * 1.1, 14.)) - .5) * .42 + (vec2(fb(p * 3.9, 2.), fb(p * 3.9, 12.)) - .5) * .12;
  float R = max(length(q), .02), be = atan(q.y, -q.x), R0 = length(p);
  float c3 = fb(q * 2.6, 3.), c4 = fb(q * 8.5, 6.), c5 = fb(q * 22., 16.);
  float rag = (c3 - .5) + (c4 - .5) * .5;
  vec4 arm = vec4(0.);
  ${armCode()}
  // the bar, in its own axes: u along it, v across, towards the side that leads as the galaxy turns
  float ca = ${fl(Math.cos(LONG_BAR_ANGLE * rad))}, sa = ${fl(Math.sin(LONG_BAR_ANGLE * rad))};
  vec2 bq = p + (q - p) * .3; float u = -bq.x * ca + bq.y * sa, v = bq.x * sa + bq.y * ca;
  float along = abs(u) / ${fl(LONG_BAR_HALF)};
  float bar = exp(-pow(along / .8, 3.4)) * exp(-.5 * v * v / (.3 + .45 * along * along));
  // the ring that the bar ends in, where the arms begin
  float ring = exp(-.5 * pow((length(vec2(u / 1.24, v)) - 3.75) / .4, 2.));
  // the bar's two dust lanes run along its leading edges
  float side = sign(u), lane = exp(-.5 * pow((v * side - (.14 + .22 * along + .3 * along * along)) / (.07 + .08 * along), 2.)) * smoothstep(.04, .2, along) * smoothstep(1.05, .75, along);

  // gas and dust: little inside 3 kiloparsecs except in the bar's lanes, most in a ring at 4 to 5, thinning outward
  float rim = smoothstep(${fl(EDGE / KPC)}, 10.5, R0 + (c3 - .5) * 3.);
  float gas = smoothstep(2.3, 4.5, R0) * exp(-max(R0 - 4.8, 0.) / 4.4) * rim;
  // star clouds on every scale, a little drawn out along the winding
  float c1 = fbm(wound(R, be, .5, 3.2, 3.6, 0.)), c2 = fbm(wound(R, be, .36, 7., 9., 5.));
  float cloud = smoothstep(.36, .68, c1 * .5 + c2 * .32 + c3 * .34);                      // 0 to 1, patchy
  float fine = (.5 + c4) * (.7 + .6 * c5);
  // dark threads: the lanes are ragged, and feathers leave an arm outward at a steeper angle than the arm itself
  float thread = ridge(wound(R, be, .3, 5.5, 8., 2.) + vec3(q * .5, 0.));
  float feather = ridge(wound(R, be, .9, 11., 4., 8.) + vec3(q * .25, 0.));
  float fil = ridge(vec3(q * 1.9 + vec2(c3, c1) * .9, 11.));
  float murk = smoothstep(.4, .7, fb(q * 1.5 + 4., 19.) * .7 + c4 * .4);

  float inArm = min(arm.x, 1.6);
  float young = gas * (.03 + .05 * cloud + inArm * (.07 + 2.1 * cloud * cloud * cloud)) * fine;
  young += gas * inArm * (1.1 * knots(q, .55, .3, 21.) + .8 * knots(q, .23, .25, 27.)) + ring * (.03 + .1 * cloud) * fine;
  young += gas * .22 * pow(feather, 4.) * 6. * smoothstep(.1, .6, inArm) * fine;
  float beads = knots(q, .42, .24, 2.) * 2.2 + knots(q, .17, .2, 5.) * 1.3 + knots(q, .08, .12, 7.) * .8;
  float glow = gas * (min(arm.z, 1.5) * beads * (.4 + cloud) + .1 * knots(q, .3, .05, 9.)) * 2.6 + ring * knots(q, .2, .12, 15.) * .12;
  float dust = gas * 2.6 * (min(arm.y, 1.5) * (.45 + 1.7 * thread + 1.6 * fil * fil + 1. * murk)
      + smoothstep(.15, .9, inArm) * pow(feather, 3.) * 3.2 + (.1 + .5 * inArm) * murk * (.4 + 2. * fil * fil) + .22 * thread * thread)
    + lane * (2.2 + 2.6 * fil) + ring * (.5 + 2.4 * thread * murk);
  // old stars: fewer between the bar and its ring, where the bar has swept them up
  float swept = exp(-pow(R0 / 3.6, 4.)) * (1. - min(1., bar * 1.4)) * .5;
  float old = (1. - swept) * (1. + arm.w * .5 * (.7 + .6 * c3) + (c3 - .5) * .28 + (c4 - .5) * .14) + bar * exp(R0 / 2.6) * .42 + ring * .3;
  // stored as square roots, to keep the faint parts
  gl_FragColor = sqrt(clamp(vec4(young * 2.5, dust * .2, glow, old * .2), 0., 1.));
}`;

// ---------------------------------------------------------------- the walk through the disc
const bulgeAxes = (k: number): string => `vec3(${BULGE.map((s) => fl(1 / (s * k) ** 2)).join(', ')})`;
const GAS = /* glsl */ `
const float IG = ${fl(0.5 / GAS_HEIGHT ** 2)}, GN = ${fl(1 / (GAS_HEIGHT * Math.sqrt(2 * Math.PI)))}, INV = ${fl(0.5 / MAP)};
const vec3 REDDEN = vec3(.62, 1., 1.42);  // dust takes more blue light than red
float erfa(float x){ float a = abs(x), d = 1. + a * (.278393 + a * (.230389 + a * (.000972 + a * .078108))); d *= d; return sign(x) * (1. - 1. / (d * d)); }`;
const VOLUME = /* glsl */ `
precision highp float;
uniform sampler2D uMap; uniform vec3 uCam; uniform mat3 uGal; uniform float uPix, uTexel; uniform vec4 uTune; uniform vec3 uArt;
varying vec3 vD;
${GAS}
const float RD = ${fl(EDGE)}, ZT = 8500., ZB = 1150., NEAR = ${fl(1300 ** 2)}; // nearer than about NEAR the stars are seen one by one, not as a glow
const float IL1 = ${fl(SHOWN / DISC_LENGTH)}, IH1 = ${fl(1 / DISC_HEIGHT)}, IL2 = ${fl(SHOWN / THICK_LENGTH)}, IH2 = ${fl(1 / THICK_HEIGHT)};
const float THIN = ${fl(1 / (2 * DISC_HEIGHT))}, THICK = ${fl((THICK_SHARE * Math.exp(SHOWN * (SUN_DISTANCE / THICK_LENGTH - SUN_DISTANCE / DISC_LENGTH))) / (2 * THICK_HEIGHT))};
const vec2 BAR = vec2(${fl(Math.cos(BAR_ANGLE * rad))}, ${fl(Math.sin(BAR_ANGLE * rad))});
const vec3 OLD = vec3(1., .76, .48), YOUNG = vec3(.4, .64, 1.15), GLOW = vec3(1., .2, .33);
const vec3 CORE = vec3(1., .76, .47) * ${fl((0.3 / 0.7) * DISC_LENGTH ** 2 / (4 * BULGE[0] * BULGE[1] * BULGE[2]))};
// Four different soft clouds at once, of every size from top down to from (the width of a screen point there), which
// stay where they are as one comes closer: only finer ones are added. Hash: "Hash without Sine" by David Hoskins (MIT).
vec4 h42(vec2 p){ vec4 q = fract(vec4(p.xyxy) * vec4(.1031, .1030, .0973, .1099)); q += dot(q, q.wzxy + 33.33); return fract((q.xxyz + q.yzzw) * q.zywx); }
vec4 h43(vec3 p){ vec4 q = fract(vec4(p.xyzx) * vec4(.1031, .1030, .0973, .1099)); q += dot(q, q.wzxy + 33.33); return fract((q.xxyz + q.yzzw) * q.zywx); }
vec4 vn2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h42(i), h42(i + vec2(1., 0.)), f.x), mix(h42(i + vec2(0., 1.)), h42(i + vec2(1., 1.)), f.x), f.y); }
vec4 vn3(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); vec2 e = vec2(1., 0.);
  return mix(mix(mix(h43(i), h43(i + e.xyy), f.x), mix(h43(i + e.yxy), h43(i + e.xxy), f.x), f.y), mix(mix(h43(i + e.yyx), h43(i + e.xyx), f.x), mix(h43(i + e.yxx), h43(i + e.xxx), f.x), f.y), f.z); }
vec4 clouds2(vec2 p, float from, float top){ vec4 s = vec4(0.); float all = 0., a = 1., l = top, lf = log2(top / (2. * from));
  for (int i = 0; i < 7; i++) { float w = a * clamp(lf - float(i), 0., 1.); if (w <= 0.) break; s += w * (vn2(p / l + 31.7 * float(i)) - .5); all += a; a *= .62; l *= .5; p = vec2(p.x * .8 + p.y * .6, p.y * .8 - p.x * .6); }
  return .5 + s / max(all, 1e-6) * 1.7; }
vec4 clouds3(vec3 p, float from, float top){ vec4 s = vec4(0.); float all = 0., a = 1., l = top, lf = log2(top / (2. * from));
  for (int i = 0; i < 5; i++) { float w = a * clamp(lf - float(i), 0., 1.); if (w <= 0.) break; s += w * (vn3(p / l + 31.7 * float(i)) - .5); all += a; a *= .62; l *= .5; p = vec3(p.x * .8 + p.y * .6, p.y * .8 - p.x * .6, p.z); }
  return .5 + s / max(all, 1e-6) * 1.7; }
float discEdge(float R){ return clamp((RD - R) * ${fl(1 / (5 * KPC))}, 0., 1.); }
// old stars away from the gas layer: the thin disc and the thick disc
float oldAt(vec3 p){ float R = length(p.xy), z = abs(p.z), top = clamp(1. - z * z / (ZT * ZT), 0., 1.); return (THIN * exp(-R * IL1 - z * IH1) + THICK * exp(-R * IL2 - z * IH2) * top * top) * discEdge(R); }
void main(){
  vec3 rd = normalize(uGal * vD), ro = uCam;
  vec3 jq = fract(vec3(gl_FragCoord.xyx) * vec3(.1031, .1030, .0973)); jq += dot(jq, jq.yzx + 33.33); float jit = fract((jq.x + jq.y) * jq.z);
  // where the line of sight is inside the disc's drum
  float a = dot(rd.xy, rd.xy), b = dot(ro.xy, rd.xy), c = dot(ro.xy, ro.xy) - RD * RD, t0 = 0., t1 = -1.;
  if (a > 1e-10) { float h = b * b - a * c; if (h > 0.) { h = sqrt(h); t0 = (-b - h) / a; t1 = (-b + h) / a; } } else if (c < 0.) { t0 = -1e9; t1 = 1e9; }
  float iz = 1. / (abs(rd.z) > 1e-6 ? rd.z : 1e-6), za = (-ZT - ro.z) * iz, zb = (ZT - ro.z) * iz;
  float tt0 = max(max(t0, min(za, zb)), 0.), tt1 = min(t1, max(za, zb));
  za = (-ZB - ro.z) * iz; zb = (ZB - ro.z) * iz;
  float tb0 = max(tt0, min(za, zb)), tb1 = min(tt1, max(za, zb));

  // the bulge: two bells that together fall off like the measured one. Along a straight line a bell is a bell again,
  // so its light between any two distances is known exactly, with no grain.
  vec3 q = vec3(ro.x * BAR.x - ro.y * BAR.y, ro.x * BAR.y + ro.y * BAR.x, ro.z), d = vec3(rd.x * BAR.x - rd.y * BAR.y, rd.x * BAR.y + rd.y * BAR.x, rd.z);
  vec3 k1 = ${bulgeAxes(0.766)}, k2 = ${bulgeAxes(1.816)};
  float A1 = dot(d * d, k1), B1 = dot(q * d, k1), C1 = dot(q * q, k1), A2 = dot(d * d, k2), B2 = dot(q * d, k2), C2 = dot(q * q, k2);
  float s1 = sqrt(.5 * A1), s2 = sqrt(.5 * A2), m1 = -B1 / A1, m2 = -B2 / A2;
  float P1 = uTune.x * .481 * exp(-.5 * max(C1 - B1 * B1 / A1, 0.)) * 1.2533141 / sqrt(A1), P2 = uTune.x * .208 * exp(-.5 * max(C2 - B2 * B2 / A2, 0.)) * 1.2533141 / sqrt(A2);
  float F1 = erfa(-m1 * s1), F2 = erfa(-m2 * s2);
  bool bulge = P1 + P2 > 2e-4;

  vec3 col = vec3(0.), T = vec3(1.);
  if (tt1 > tt0) {
    bool gasLayer = tb1 > tb0;
    float e0 = gasLayer ? tb0 : tt1;
    // in front of the gas layer: old stars only, nothing in the way
    if (e0 > tt0) { float len = e0 - tt0, s = 0.; for (int i = 0; i < 3; i++) { float w = (float(i) + jit) * .3333, t = e0 - len * w * w; s += oldAt(ro + rd * t) * w * t * t / (t * t + NEAR); } col += OLD * s * len * .6667; }
    if (gasLayer) {
      if (bulge) { float f = erfa((tb0 - m1) * s1); col += CORE * P1 * (f - F1); F1 = f; f = erfa((tb0 - m2) * s2); col += CORE * P2 * (f - F2); F2 = f; }
      // through the gas layer: short steps near the eye, longer ones far away
      float flat_ = sqrt(a), soft = 260. + .02 * tb0, span = tb1 - tb0;
      float n = clamp(ceil(span * flat_ / uTune.z) + 6., 8., uTune.w), grow = pow((tb1 + soft) / (tb0 + soft), 1. / n), e = tb0;
      float lod = log2((tb0 + soft) * max(uPix, (grow - 1.) * flat_ * .5) * uTexel), lodStep = log2(grow);
      // Close by, the map is too coarse. Finer clouds are laid over it, the same ones every time: seen from above they lie
      // on the disc, seen from inside the gas layer they stand in the sky. fine: young stars, dust, glowing gas.
      vec3 fine = vec3(1.); vec2 warp = vec2(0.);
      float tp = -ro.z * iz, high = smoothstep(150., 700., abs(ro.z)), up = abs(rd.z);
      float wP = high * smoothstep(.03, .2, up) * step(0., tp) * clamp(-.5 * log2(max(tp, 1.) * uPix * uTexel) - .15, 0., 1.), wS = 1. - high;
      if (wP > 0.) {
        vec4 v = clouds2(ro.xy + rd.xy * tp, tp * uPix * inversesqrt(max(up, .05)), 900.);
        fine += wP * (exp2((v.yxz - .5) * vec3(3.6, 5.6, 5.)) * vec3(.92, .8, .7) - 1.);
        warp = (v.wy - .5) * (150. * wP);                                               // ragged edges where the map would be soft
      }
      if (wS > 0.) {
        vec4 v = clouds3(rd * vec3(1., 1., 2.4), uPix, .45);
        fine += wS * (exp2((v.yxz - .5) * vec3(3.6, 6.4, 5.)) * vec3(.92, .76, .85) - 1.);
      }
      for (int i = 0; i < 40; i++) {
        if (float(i) >= n) break;
        float e2 = (e + soft) * grow - soft, dt = e2 - e, t = e + dt * jit; vec3 p = ro + rd * t;
        float R = length(p.xy), z = abs(p.z);
        vec4 m = textureLod(uMap, (p.xy + warp) * INV + .5, lod); m *= m; m.rgb *= fine;
        float g = exp(-p.z * p.z * IG), lift = clamp(1. - z * z * ${fl(1 / 1150 ** 2)}, 0., 1.);
        float old = THIN * exp(-R * IL1 - z * IH1) * (1. + (m.a * 5. - 1.) * lift) + THICK * exp(-R * IL2 - z * IH2);
        float gy = g * g; gy *= gy * 2. * GN;                                        // newborn stars and their glowing gas lie deep inside the dust layer
        // glowing gas is drawn where it can be seen as knots, not as a haze; the few bright blue stars are seen one by one from farther than the many faint old ones
        vec3 em = OLD * old * discEdge(R) * (t * t / (t * t + NEAR)) + (YOUNG * (m.r * .4 * uTune.y) + GLOW * (m.b * .7 * uTune.y * clamp(1.7 - lod * .45, .12, 1.))) * (gy * t * t / (t * t + NEAR * 9.));
        vec3 k = REDDEN * (m.g * 5. * g * GN * dt * uArt.z), att = 1. / (1. + k * (1. + .5 * k)), Tm = T * (1. + .5 * k) * att; // light made inside a step is dimmed by the step's own dust
        col += Tm * em * dt;
        if (bulge) { float f1 = erfa((e2 - m1) * s1), f2 = erfa((e2 - m2) * s2); col += Tm * CORE * (P1 * (f1 - F1) + P2 * (f2 - F2)); F1 = f1; F2 = f2; }
        T *= att; e = e2; lod += lodStep;
        if (T.r < .012) { T = vec3(0.); break; } // nothing shines through any more
      }
      // behind the gas layer
      float len = tt1 - tb1; if (len > 0. && T.r > 0.) { float s = 0.; for (int i = 0; i < 3; i++) { float w = (float(i) + jit) * .3333; s += oldAt(ro + rd * (tb1 + len * w * w)) * w; } col += T * OLD * s * len * .6667; }
    }
  }
  col += T * CORE * (P1 * (1. - F1) + P2 * (1. - F2));
  // the halo: old stars far out on every side, thinning with the cube of the distance, a little flattened
  { vec3 hk = vec3(1., 1., ${fl(1 / 0.65 ** 2)}) * ${fl(1 / (1.5 * KPC) ** 2)}; float A = dot(rd * rd, hk), B = dot(ro * rd, hk), C = dot(ro * ro, hk), qv = 1. + max(C - B * B / A, 0.), sA = sqrt(A);
    float far = clamp(1.6 - sqrt(qv) * ${fl(1.5 / 60)}, 0., 1.);                          // it is drawn out to about 300,000 light years
    col += vec3(1., .86, .7) * (.5 + .5 * T) * (uTune.x * ${fl(0.02 / (1.5 * KPC))} * far * (1. - (B / sA) / sqrt(qv + B * B / A)) / (qv * sA)); }
  float seen = 1. - dot(T, vec3(.3, .5, .2));
  // the brightest parts are held back, as on film, so that the middle keeps its colour
  col *= uArt.x; col /= 1. + dot(col, vec3(.25, .6, .15)) / uArt.y;
  gl_FragColor = vec4(col, seen);
}`;
const SHEET_VERT = `varying vec3 vD; void main(){ vec3 e = vec3((position.x + projectionMatrix[2][0]) / projectionMatrix[0][0], (position.y + projectionMatrix[2][1]) / projectionMatrix[1][1], -1.); vD = e * mat3(viewMatrix); gl_Position = vec4(position.xy, 0., 1.); }`;

// ---------------------------------------------------------------- single lights
/** Star clouds, glowing gas, old stars and the globular clusters, as points: place (light years, galaxy axes), colour, light. */
function lights(big: boolean): THREE.BufferGeometry {
  let seed = 20261224;
  const r = (): number => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const bell = (): number => Math.sqrt(-2 * Math.log(r() + 1e-9)) * Math.cos(6.2831853 * r());
  const pos: number[] = [], col: number[] = [], kind: number[] = [];
  const add = (x: number, y: number, z: number, c: [number, number, number], light: number, size: number): void => { pos.push(x, y, z); col.push(c[0] * light, c[1] * light, c[2] * light); kind.push(size); };
  const gasAt = (kpc: number): number => Math.min(1, Math.max(0, (kpc - 2.3) / 2.2)) * Math.exp(-Math.max(kpc - 4.8, 0) / 4.4) * Math.min(1, Math.max(0, (EDGE / KPC - kpc) / 7));
  const much = big ? 1 : 0.45;
  // along the arms: clouds of young stars, each a handful of lights close together, and glowing gas
  const weight = ARMS.map((a) => a.young * (a.at[0][0] - a.at[a.at.length - 1][0]));
  const all = weight.reduce((p, c) => p + c, 0);
  for (let i = 0, n = Math.round(2500 * much); i < n; i++) {
    let w = r() * all, a = ARMS[0]; for (let j = 0; j < ARMS.length; j++) { if (w < weight[j]) { a = ARMS[j]; break; } w -= weight[j]; }
    const b = a.at[0][0] + (a.at[a.at.length - 1][0] - a.at[0][0]) * r(), R = armRadius(a, b);
    if (r() > (R * gasAt(R)) / 2.2) continue;
    const wide = Math.max(0.17, (0.336 + 0.036 * (R - 8.15)) * a.wide), [cx, cy] = inPlane(R + (0.4 + 1.25 * bell()) * wide, b + (bell() * 12) / R), cz = bell() * 110;
    const spread = 50 + 330 * r() * r(), pink = r() < 0.3;
    for (let j = 0, m = pink ? 1 + Math.floor(r() * 3) : 3 + Math.floor(r() * 12); j < m; j++) {
      const x = cx + bell() * spread, y = cy + bell() * spread, z = cz + bell() * spread * 0.5, t = r();
      if (pink) add(x, y, z, [1, 0.24, 0.38], 0.7 + 2 * r() * r(), 2.2);
      else add(x, y, z, t < 0.75 ? [0.5, 0.7, 1] : t < 0.92 ? [0.85, 0.92, 1] : [1, 0.55, 0.3], 0.2 + 1.8 * Math.pow(r(), 4), 1);
    }
  }
  // old stars of the disc, everywhere
  for (let i = 0, n = Math.round(8000 * much); i < n; i++) {
    const R = -DISC_LENGTH * 1.25 * Math.log(r() * r() + 1e-9), an = r() * 6.2831853; if (R > EDGE) continue;
    const h = r() < 0.85 ? DISC_HEIGHT : THICK_HEIGHT;
    add(R * Math.cos(an), R * Math.sin(an), -h * Math.log(r() + 1e-9) * (r() < 0.5 ? -1 : 1), [1, 0.78 + 0.16 * r(), 0.5 + 0.3 * r()], 0.2 + 1.2 * Math.pow(r(), 5), 1);
  }
  // old stars of the bulge
  const ca = Math.cos(BAR_ANGLE * rad), sa = Math.sin(BAR_ANGLE * rad);
  for (let i = 0, n = Math.round(1500 * much); i < n; i++) {
    const k = r() < 0.35 ? 0.766 : 1.816, u = bell() * BULGE[0] * k, v = bell() * BULGE[1] * k;
    add(-u * ca - v * sa, u * sa - v * ca, bell() * BULGE[2] * k, [1, 0.74 + 0.14 * r(), 0.42 + 0.25 * r()], 0.25 + 1.2 * Math.pow(r(), 5), 1);
  }
  // the globular clusters, each where it really is
  const sun = [-Math.sqrt(SUN_DISTANCE ** 2 - SUN_HEIGHT ** 2), 0, SUN_HEIGHT];
  for (let i = 0; i < CLUSTERS.length; i += 4) {
    const l = CLUSTERS[i] * rad, b = CLUSTERS[i + 1] * rad, d = CLUSTERS[i + 2] * KPC;
    add(sun[0] + d * Math.cos(b) * Math.cos(l), sun[1] + d * Math.cos(b) * Math.sin(l), sun[2] + d * Math.sin(b), [1, 0.9, 0.72], Math.min(4, 0.9 * Math.pow(10, -0.4 * (CLUSTERS[i + 3] + 7.5) * 0.6)), 3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('aCol', new THREE.BufferAttribute(new Float32Array(col), 3)); g.setAttribute('aKind', new THREE.BufferAttribute(new Float32Array(kind), 1));
  return g;
}
const LIGHTS_VERT = /* glsl */ `
uniform sampler2D uMap; uniform vec3 uCam; uniform mat3 uBack; uniform float uOpacity, uDpr, uPix; uniform vec3 uArt; uniform vec2 uStar;
attribute vec3 aCol; attribute float aKind; varying vec3 vC;
${GAS}
void main(){
  vec3 rel = position - uCam; float dist = length(rel); vec3 dir = rel / dist;
  vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * (uBack * rel), 1.); gl_Position = p.xyww;
  // dust between the light and the eye: the layer's share between their two heights, along the slope of the line
  float reach = min(dist, 700. / max(abs(dir.z), 1e-3)), m = 0.; // the stretch of the line that lies in the dust layer
  for (int i = 0; i < 4; i++) { float g = textureLod(uMap, (position.xy - dir.xy * reach * (.125 + .25 * float(i))) * INV + .5, 3.).g; m += g * g * .25; }
  float IS = ${fl(1 / (GAS_HEIGHT * Math.SQRT2))}, part = abs(erfa(uCam.z * IS) - erfa(position.z * IS)) * .5 / max(abs(dir.z), 1e-4);
  float tau = m * 5. * uArt.z * min(part, dist * GN * max(exp(-position.z * position.z * IG), exp(-uCam.z * uCam.z * IG)));
  // nearer lights are brighter, but far less than in truth, or one near star would blind the picture;
  // from far away they fade as the disc shrinks, so that they stay a part of it
  float near = pow(uStar.x / dist, .9), big = aKind > 2.5 ? 1. : 0., soft = aKind > 1.5 ? 1. : 0.;
  float size = clamp((1.3 + .9 * soft + 1.6 * big) * (1. + .5 * sqrt(near)), 1.5, 9.);
  gl_PointSize = size * uDpr;
  vC = aCol * exp(-tau * REDDEN) * uStar.y * uOpacity * uArt.x * min(near, 14.) * min(near, 1.) * 5. / (size * size) * smoothstep(40., 400., dist);
}`;
const LIGHTS_FRAG = `varying vec3 vC; void main(){ float r = length(gl_PointCoord - .5) * 2.; gl_FragColor = vec4(vC * exp(-r * r * 4.) * smoothstep(1., .6, r), 1.); }`;
// The soft light is worked out on a smaller sheet and pasted in here; single stars are added at full sharpness.
const PASTE = /* glsl */ `
uniform sampler2D uHalf; uniform vec2 uRes; uniform vec3 uCam; uniform mat3 uGal; uniform float uOpacity, uPix, uGrain; varying vec3 vD;
float h21(vec2 p){ vec3 q = fract(vec3(p.xyx) * vec3(.1031, .1030, .0973)); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
// single stars, fixed to the disc: a grid whose every cell may hold one. size: light years per cell.
float starsAt(vec2 xy, float size){ vec2 g = xy / size, c = floor(g), f = g - c - .5; float h = h21(c + 7.), k = h21(c * 1.7 + 91.); vec2 o = (vec2(k, fract(k * 57.3)) - .5) * .6; float d = dot(f - o, f - o); return step(.72, h) * (.25 + 7. * pow(fract(h * 31.7), 6.)) * exp(-d * 28.); }
void main(){
  vec4 c = texture2D(uHalf, gl_FragCoord.xy / uRes);
  if (c.a + c.r + c.g + c.b < .0015) discard; // empty sky costs nothing
  // single stars where the line of sight crosses the middle of the disc, on two scales that take turns as one moves in
  vec3 rd = normalize(uGal * vD); float tp = -uCam.z / (abs(rd.z) > 1e-6 ? rd.z : 1e-6);
  if (uGrain > 0. && tp > 0.) {
    vec2 xy = uCam.xy + rd.xy * tp; float want = log2(tp * uPix * 2.6), lv = floor(want), fr = want - lv;
    float st = starsAt(xy, exp2(lv)) * (1. - fr) + starsAt(xy, exp2(lv + 1.)) * fr;
    c.rgb *= 1. + st * uGrain * smoothstep(.04, .3, abs(rd.z));
  }
  gl_FragColor = c * uOpacity;
}`;

/** How much old starlight is around a place (light years, galaxy axes): the disc's glow straight up from there, and the bulge's. */
function around(x: number, y: number, z: number): number {
  const ca = Math.cos(BAR_ANGLE * rad), sa = Math.sin(BAR_ANGLE * rad), u = x * ca - y * sa, v = x * sa + y * ca;
  const m = (u / BULGE[0]) ** 2 + (v / BULGE[1]) ** 2 + (z / BULGE[2]) ** 2, core = (0.3 / 0.7) * DISC_LENGTH ** 2 / (4 * BULGE[0] * BULGE[1] * BULGE[2]);
  return 0.5 * Math.exp((-Math.hypot(x, y) * SHOWN) / DISC_LENGTH - Math.abs(z) / DISC_HEIGHT) + core * 500 * (0.481 * Math.exp(-0.5 * m / 0.766 ** 2) + 0.208 * Math.exp(-0.5 * m / 1.816 ** 2));
}

export class GalaxyView {
  readonly group = new THREE.Group();
  private readonly map: THREE.WebGLRenderTarget;
  private readonly bake: THREE.Mesh;
  private readonly bakeScene = new THREE.Scene();
  private readonly bakeCamera = new THREE.Camera();
  private readonly volume: THREE.ShaderMaterial;
  private readonly paste: THREE.ShaderMaterial;
  private readonly stars: THREE.ShaderMaterial;
  private readonly sheet: THREE.Mesh;
  private readonly points: THREE.Points;
  private readonly half = new THREE.WebGLRenderTarget(2, 2, { type: THREE.HalfFloatType, depthBuffer: false });
  private readonly halfScene = new THREE.Scene();
  private scale = 1;
  private strip = 0; // the next strip of the map to draw
  private readonly strips: number;
  private shown = 0;
  /** Numbers to try in the lab. x: the bulge's light, y: young stars and gas, z: light years per step, w: most steps. */
  readonly tune: THREE.Vector4;
  /** x: brightness of the picture, y: the light below which nothing is squeezed, z: how dark the dust is (1 = as measured near the Sun). */
  readonly art = new THREE.Vector3(1, 2.2, 1.8);
  /** How dark the dust is: x from inside the layer, y from far outside (1 = a face-on lane takes away about two thirds). */
  readonly dust = new THREE.Vector2(0.85, 1.8);
  /** x: brightness of the picture far outside, y: the starlight around the camera at which the eye has halved it. */
  readonly eye = new THREE.Vector2(1, 0.08);
  /** x: the distance in light years at which single lights have their plain brightness, y: their brightness, z: fine single stars in the disc. */
  readonly star = new THREE.Vector3(160000, 1, 1);
  /** How finely the soft light is worked out: samples across one screen point (CSS pixel). */
  fine: number;

  constructor(readonly big: boolean) {
    const size = big ? 2048 : 1024;
    this.strips = big ? 8 : 4; this.fine = big ? 0.72 : 0.6;
    this.tune = new THREE.Vector4(1, 1.9, big ? 420 : 520, big ? 28 : 24);
    this.map = new THREE.WebGLRenderTarget(size, size, { depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, wrapS: THREE.ClampToEdgeWrapping, wrapT: THREE.ClampToEdgeWrapping });
    this.map.texture.colorSpace = THREE.NoColorSpace;
    const quad = new THREE.PlaneGeometry(2, 2);
    this.bake = new THREE.Mesh(quad, new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }`, fragmentShader: BAKE }));
    this.bake.frustumCulled = false; this.bakeScene.add(this.bake);
    const over = {
      depthTest: false, depthWrite: false, transparent: true, premultipliedAlpha: true, blending: THREE.CustomBlending,
      blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor,
    } as const;
    // rows are the galaxy's axes: scene direction -> galaxy direction
    const gal = new THREE.Matrix3().set(GX.x, GX.y, GX.z, GY.x, GY.y, GY.z, NORTH.x, NORTH.y, NORTH.z), cam = new THREE.Vector3();
    this.volume = new THREE.ShaderMaterial({
      depthTest: false, depthWrite: false, blending: THREE.NoBlending, vertexShader: SHEET_VERT, fragmentShader: VOLUME,
      uniforms: { uMap: { value: this.map.texture }, uCam: { value: cam }, uGal: { value: gal }, uPix: { value: 0.001 }, uTexel: { value: size / (2 * MAP) }, uTune: { value: this.tune }, uArt: { value: this.art } },
    });
    this.paste = new THREE.ShaderMaterial({ ...over, uniforms: { uHalf: { value: this.half.texture }, uRes: { value: new THREE.Vector2(2, 2) }, uCam: { value: cam }, uGal: { value: gal }, uOpacity: { value: 0 }, uPix: { value: 0.001 }, uGrain: { value: 1 } }, vertexShader: SHEET_VERT, fragmentShader: PASTE });
    this.sheet = new THREE.Mesh(quad, this.paste); this.sheet.frustumCulled = false; this.sheet.renderOrder = -8;
    const inner = new THREE.Mesh(quad, this.volume); inner.frustumCulled = false; this.halfScene.add(inner);
    this.stars = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, depthTest: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
      uniforms: { uMap: { value: this.map.texture }, uCam: { value: cam }, uBack: { value: gal.clone().transpose() }, uOpacity: { value: 0 }, uDpr: { value: 1 }, uPix: { value: 0.001 }, uArt: { value: this.art }, uStar: { value: new THREE.Vector2() } },
      vertexShader: LIGHTS_VERT, fragmentShader: LIGHTS_FRAG,
    });
    this.points = new THREE.Points(lights(big), this.stars); this.points.frustumCulled = false; this.points.renderOrder = -7;
    this.group.add(this.sheet, this.points);
    const was = new THREE.Color(), at = new THREE.Vector2();
    this.sheet.onBeforeRender = (renderer, _scene, camera) => {
      const to = renderer.getRenderTarget(), alpha = renderer.getClearAlpha(), auto = renderer.autoClear, xr = renderer.xr.enabled; renderer.getClearColor(was);
      renderer.xr.enabled = false; renderer.autoClear = false;
      if (this.strip < this.strips) { // one strip of the map per frame, so that no frame is held up
        const h = Math.ceil(size / this.strips);
        this.map.scissorTest = true; this.map.scissor.set(0, this.strip * h, size, h);
        renderer.setRenderTarget(this.map); renderer.render(this.bakeScene, this.bakeCamera); this.strip++;
      }
      if (to) at.set(to.width, to.height); else renderer.getDrawingBufferSize(at);
      const w = Math.max(2, Math.ceil(at.x * this.scale)), h = Math.max(2, Math.ceil(at.y * this.scale));
      if (this.half.width !== w || this.half.height !== h) this.half.setSize(w, h);
      (this.paste.uniforms.uRes.value as THREE.Vector2).copy(at);
      renderer.setRenderTarget(this.half); renderer.render(this.halfScene, camera);
      renderer.setRenderTarget(to); renderer.setClearColor(was, alpha); renderer.autoClear = auto; renderer.xr.enabled = xr;
      const v = (camera as THREE.PerspectiveCamera & { viewport?: THREE.Vector4 }).viewport; if (v) renderer.state.viewport(v);
    };
  }

  /** After a phone took back its graphics memory: draw the map again. */
  again(): void { this.strip = 0; this.shown = 0; }

  /** `centre`: the galaxy's centre in scene units, the camera at the origin. `k`: scene units per light year. `opacity`: 0 to 1. */
  update(centre: THREE.Vector3, k: number, opacity: number, f: Frame): void {
    const on = opacity > 0.003 && k > 0;
    this.group.visible = on; if (!on) return;
    this.shown = this.strip >= this.strips ? Math.min(1, this.shown + f.dt * 1.5) : 0; // comes up softly once the map is drawn
    const u = this.volume.uniforms, s = this.stars.uniforms, x = -centre.x / k, y = -centre.y / k, z = -centre.z / k;
    const cam = (u.uCam.value as THREE.Vector3).set(x * GX.x + y * GX.y + z * GX.z, x * GY.x + y * GY.y + z * GY.z, x * NORTH.x + y * NORTH.y + z * NORTH.z);
    // inside the disc there is starlight all round, and the eye takes in less of it
    this.art.x = this.eye.x / (1 + around(cam.x, cam.y, cam.z) / this.eye.y);
    // seen from far, the dust lanes are drawn darker than the dust near the Sun is; from inside the layer, as it is
    const out = Math.min(1, Math.max(0, (Math.abs(cam.z) - 400) / 3000)); this.art.z = this.dust.x + (this.dust.y - this.dust.x) * out * out * (3 - 2 * out);
    // the soft light is worked out for about half the screen's points on a big screen, a third on a small one
    // (inside the gas layer the sky is all soft cloud, and a third fewer points do)
    this.scale = Math.min(1, Math.max(0.25, this.fine * (Math.abs(cam.z) < 700 ? 0.82 : 1) / f.dpr));
    u.uPix.value = f.pixel / this.scale;
    const p = this.paste.uniforms; p.uPix.value = f.pixel; p.uGrain.value = this.star.z;
    s.uOpacity.value = opacity * opacity * this.shown; s.uDpr.value = f.dpr; s.uPix.value = f.pixel; (s.uStar.value as THREE.Vector2).set(this.star.x, this.star.y);
    this.paste.uniforms.uOpacity.value = opacity * this.shown;
  }

  dispose(): void {
    this.map.dispose(); this.half.dispose(); this.volume.dispose(); this.paste.dispose(); this.stars.dispose(); (this.bake.material as THREE.Material).dispose(); this.sheet.geometry.dispose(); this.points.geometry.dispose();
  }
}
