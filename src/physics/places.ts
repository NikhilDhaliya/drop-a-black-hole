// Real places to travel to. Every number, its source and its error: docs/credits-places.md.
// The bodies stand where they are, seen from Earth, on the date given. Light left them years ago; that delay is not taken off.
// Axes. The centre of the Milky Way: x = west, y = north, z = towards us, so from +z it looks as it does in our sky.
// Everywhere else: x and y in the plane of the orbits, z along their spin, x on the side where Earth is.
import { C, EARTH_M, GM, SUN_R, rs, type Body, type Kind, type V3 } from '../types.ts';
import type { Place } from './place.ts';
import { starColor } from './star.ts';
import { World, centre, solarSystem } from './world.ts';

const RAD = Math.PI / 180, TAU = 2 * Math.PI, YEAR = 365.25;
const LY = 3.261563777; // light years in a parsec
const AU_M = 149597870700, EARTH_R = 6378100 / AU_M, JUP_R = 71492000 / AU_M; // equatorial radii, AU
const JUP_M = 126686531.9 / 132712440041.279; // Jupiter in Suns
const { sqrt, sin, cos, round } = Math;

const julian = (ms: number): number => ms / 86_400_000 + 2440587.5;
/** A year written with decimals, as a Julian date. */
const at = (year: number): number => 2451545 + (year - 2000) * YEAR;
const MJD = 2400000.5;

// ---------------------------------------------------------------- from measured orbits to places and speeds
/** How B goes round A, in the words of the papers: degrees, years, AU, Julian dates. One of P and a is enough.
 *  `node` is where B crosses our sky's plane going away from us, counted from north through east; `peri` is B's own. */
interface Orbit {
  P?: number; a?: number; e?: number; i: number; node?: number; peri?: number;
  T?: number; // when it is closest
  front?: number; // or: when B stands in front of A
  mean?: [deg: number, day: number]; // or: its mean anomaly on a day
  held?: number; // the day `peri` is right for; it turns, as Einstein says
}
const anomaly = (M: number, e: number): number => { // true anomaly, whole turns kept
  const n = round(M / TAU), m = M - n * TAU;
  let E = m + e * sin(m) / (1 - sin(m + e) + sin(m) || 1);
  for (let k = 0; k < 60; k++) { const d = (E - e * sin(E) - m) / (1 - e * cos(E)); E -= Math.max(-1, Math.min(1, d)); if (Math.abs(d) < 1e-14) break; }
  return 2 * Math.atan2(sqrt(1 + e) * sin(E / 2), sqrt(1 - e) * cos(E / 2)) + n * TAU;
};

/** B as seen from A: west, north, towards us. M in Suns; `hole`: the horizon of the black hole in the pair, if there is one. */
function apart(o: Orbit, M: number, hole: number, day: number): [V3, V3] {
  const mu = GM * M, e = o.e ?? 0, a = o.a ?? (M * o.P! ** 2 * (GM / TAU ** 2)) ** (1 / 3), P = o.P ?? TAU * sqrt(a ** 3 / mu);
  const p = a * (1 - e * e), peri = (o.peri ?? 0) * RAD, node = (o.node ?? 0) * RAD, ci = cos(o.i * RAD), si = sin(o.i * RAD);
  const years = (d: number): number => (d - (o.T ?? o.front ?? o.mean![1])) / YEAR;
  let M0 = 0;
  if (o.T === undefined && o.mean) M0 = o.mean[0] * RAD;
  else if (o.T === undefined) { const f = 1.5 * Math.PI - peri, E = 2 * Math.atan2(sqrt(1 - e) * sin(f / 2), sqrt(1 + e) * cos(f / 2)); M0 = E - e * sin(E); }
  const angle = (d: number): number => anomaly(M0 + (TAU * years(d)) / P, e);
  // Gravity near a heavy body is a little stronger than Newton's: per kilogram -GM/r - GM g/r^2. The distance then swings exactly
  // as in Kepler's ellipse, but the angle runs ahead. g is 3 GM/c^2 in general relativity. World has that too, except next to a
  // black hole, where it takes Paczynski and Wiita's force, g = the horizon (= 2 GM/c^2).
  const real = (3 * mu) / (C * C), f = angle(day);
  const u = peri + f + (sqrt(1 + (2 * real) / p) - 1) * (f - angle(o.held ?? o.T ?? o.front ?? o.mean![1]));
  const r = p / (1 + e * cos(f)), vr = sqrt(mu / p) * e * sin(f), vt = sqrt(mu * (p + 2 * (hole || real))) / r;
  const cu = cos(u), su = sin(u), cn = cos(node), sn = sin(node);
  const out: V3 = [-(sn * cu + cn * su * ci), cn * cu - sn * su * ci, -su * si]; // away from A
  const on: V3 = [sn * su - cn * cu * ci, -(cn * su + sn * cu * ci), -cu * si]; // along the way
  return [[r * out[0], r * out[1], r * out[2]], [vr * out[0] + vt * on[0], vr * out[1] + vt * on[1], vr * out[2] + vt * on[2]]];
}

/** Two groups, each about its own centre, become one: the second goes round the first. */
function join(A: Body[], B: Body[], o: Orbit, day: number): Body[] {
  const all = [...A, ...B], h = all.find((b) => b.kind === 'hole');
  const [x, v] = apart(o, all.reduce((s, b) => s + b.m, 0), h ? rs(h.m) : 0, day);
  for (const b of B) for (let k = 0; k < 3; k++) { b.pos[k] += x[k]; b.vel[k] += v[k]; }
  centre(all);
  return all;
}

/** Turns the view: z along the spin of these bodies about each other, x on Earth's side. */
function flat(bodies: Body[], ids: string[] = bodies.map((b) => b.id)): Body[] {
  const g = bodies.filter((b) => ids.includes(b.id)).map((b) => ({ ...b, pos: [...b.pos] as V3, vel: [...b.vel] as V3 }));
  centre(g);
  const h: V3 = [0, 0, 0];
  for (const { m, pos: x, vel: v } of g) { h[0] += m * (x[1] * v[2] - x[2] * v[1]); h[1] += m * (x[2] * v[0] - x[0] * v[2]); h[2] += m * (x[0] * v[1] - x[1] * v[0]); }
  const H = Math.hypot(...h), z: V3 = [h[0] / H, h[1] / H, h[2] / H], s = sqrt(1 - z[2] * z[2]);
  const x: V3 = [(-z[2] * z[0]) / s, (-z[2] * z[1]) / s, s], y: V3 = [z[1] * x[2] - z[2] * x[1], z[2] * x[0] - z[0] * x[2], z[0] * x[1] - z[1] * x[0]];
  const turn = (q: V3): V3 => [q[0] * x[0] + q[1] * x[1] + q[2] * x[2], q[0] * y[0] + q[1] * y[1] + q[2] * y[2], q[0] * z[0] + q[1] * z[1] + q[2] * z[2]];
  for (const b of bodies) { b.pos = turn(b.pos); b.vel = turn(b.vel); }
  return bodies;
}

/** Lets gravity run from the day the orbits were measured to today, where the planets pull each other out of simple ellipses.
 *  Further than `reach` years it stops: nobody knows where in its orbit such a planet is then. */
function carry(bodies: Body[], years: number, reach: number): Body[] {
  const t = Math.max(-reach, Math.min(reach, years)), way = t < 0 ? -1 : 1, spin = (b: Body): Body => ({ ...b, pos: [...b.pos], vel: [b.vel[0] * way, b.vel[1] * way, b.vel[2] * way] });
  if (!t) return bodies;
  const w = new World(bodies.map(spin));
  w.advance(Math.abs(t));
  const now = bodies.map((b) => spin({ ...b, pos: w.body(b.id)!.pos, vel: w.body(b.id)!.vel }));
  centre(now);
  return now;
}

// ---------------------------------------------------------------- bodies
const hue = (T: number): string => '#' + starColor(T).map((x) => round(255 * (x <= 0.0031308 ? 12.92 * x : 1.055 * x ** (1 / 2.4) - 0.055)).toString(16).padStart(2, '0')).join('');
/** A star or what is left of one: Suns, solar radii, kelvin, and its light in Suns (from size and heat if not given). */
const sun = (id: string, name: string, m: number, R: number, T: number, L = R * R * (T / 5772) ** 4, kind: Kind = 'star'): Body =>
  ({ id, name, kind, m, r: R * SUN_R, pos: [0, 0, 0], vel: [0, 0, 0], color: hue(T), T, L });
const hole = (id: string, name: string, m: number): Body => ({ id, name, kind: 'hole', m, r: rs(m), pos: [0, 0, 0], vel: [0, 0, 0], color: '#dfe5f2', T: 0, L: 0, feeding: 0 });
/** The usual size of a planet of this many Earths (Chen and Kipping 2017), Earth radii. */
const usual = (m: number): number => (m < 2.04 ? 1.008 * m ** 0.279 : 1.008 * 2.04 ** 0.279 * (m / 2.04) ** 0.589);
/** A planet: mass in Earths, radius in Earths. */
const planet = (id: string, name: string, look: string, color: string, earths: number, R = usual(earths)): Body =>
  ({ id, name, kind: 'planet', m: earths * EARTH_M, r: R * EARTH_R, pos: [0, 0, 0], vel: [0, 0, 0], look, color });
const JUP = JUP_M / EARTH_M; // Jupiter in Earths
const JR = JUP_R / EARTH_R;

// ---------------------------------------------------------------- the centre of the Milky Way
const SGR = { m: 4.2996e6, pc: 8275.9 }; // GRAVITY 2024
const arc = (seconds: number): number => seconds * SGR.pc; // AU
// id, a (arcseconds) or 0, e, i, node, peri, closest (year), period (years) or 0, Suns, solar radii, K, year the angles hold for
type Row = [string, number, number, number, number, number, number, number, number, number, number, number?];
const S_STARS: Row[] = [
  // GRAVITY 2024. S2's body: Habibi 2017. The other bodies: from their brightness, see docs
  ['S2', 0.12502, 0.88444, 134.67, 228.21, 66.279, 2018.3789, 0, 13.6, 5.53, 28513, 2010.35],
  ['S29', 0.39025, 0.9688, 144.24, 4.9259, 203.68, 2021.4102, 0, 3.9, 2.3, 14500, 1977],
  ['S38', 0.14249, 0.81807, 168.69, 122.43, 40.065, 2022.6843, 0, 1, 4.5, 4900, 2000],
  ['S55', 0.10424, 0.7298, 159.59, 319.43, 327.77, 2009.4738, 0, 2.7, 1.9, 11300, 2012],
  // GRAVITY+ 2026, the first of its two mirror solutions
  ['S301', 0.083, 0.9825, 123.278, 76, 294.7, 2023.119, 0, 1.3, 1.5, 7220],
  // Gillessen 2017
  ['S1', 0, 0.556, 119.14, 342.04, 122.3, 2001.8, 166, 12.4, 5.19, 27450],
  ['S4', 0, 0.3905, 80.33, 258.84, 290.8, 1957.4, 77, 12.2, 5.23, 27288],
  ['S8', 0, 0.8031, 74.37, 315.43, 346.7, 1983.64, 92.9, 13.2, 5.11, 28274],
  ['S9', 0, 0.644, 82.41, 156.6, 150.6, 1976.71, 51.3, 8.2, 3.89, 22202],
  ['S12', 0, 0.8883, 33.56, 230.1, 317.9, 1995.59, 58.9, 7.6, 4.07, 20882],
  ['S13', 0, 0.425, 24.7, 74.5, 245.2, 2004.86, 49, 5.9, 3, 18600],
  ['S14', 0, 0.9761, 100.59, 226.38, 334.59, 2000.12, 55.3, 6.1, 3.1, 19000],
  ['S17', 0, 0.397, 96.83, 191.62, 326, 1991.19, 76.6, 1, 7.5, 4600],
  ['S18', 0, 0.471, 110.67, 49.11, 349.46, 1993.86, 41.9, 3.9, 2.3, 14500],
  ['S21', 0, 0.764, 58.8, 259.64, 166.4, 2027.4, 37, 1, 5.2, 4400],
  ['S31', 0, 0.5497, 109.03, 137.16, 308, 2018.07, 108, 6.1, 3.1, 19000],
];
function centreOfGalaxy(ms: number): Body[] {
  const black = hole('sgr-a', 'Sagittarius A*', SGR.m), all = [black];
  for (const [name, a, e, i, node, peri, T, P, m, R, K, held] of S_STARS) {
    const s = sun(name.toLowerCase(), name, m, R, K);
    [s.pos, s.vel] = apart({ ...(a ? { a: arc(a) } : { P }), e, i, node, peri, T: at(T), held: at(held ?? T) }, SGR.m + m, rs(SGR.m), julian(ms));
    all.push(s);
  }
  centre(all);
  return all;
}

// ---------------------------------------------------------------- nearby and famous
function alphaCentauri(ms: number): Body[] {
  const day = julian(ms);
  const AB = join([sun('sun', 'Alpha Centauri A', 1.0788, 1.2175, 5795, 1.5059)], [sun('alpha-cen-b', 'Alpha Centauri B', 0.9092, 0.8591, 5231, 0.4981)],
    { P: 79.762, e: 0.51947, i: 79.243, node: 205.073, peri: 231.519, T: at(1955.564) }, day);
  let far = [sun('proxima', 'Proxima Centauri', 0.1221, 0.141, 2900, 10 ** -2.82102)];
  const near: [Body, number, number][] = [[planet('proxima-d', 'Proxima d', 'mercury', '#a89b90', 0.26), 5.12338, 2460557.55], [planet('proxima-b', 'Proxima b', 'mars', '#c98a62', 1.055), 11.18465, 2460548.59]];
  for (const [p, P, front] of near) far = join(far, [{ ...p, parent: 'proxima' }], { P: P / YEAR, i: 90, front }, day);
  // from where Proxima stands and how it moves against A and B; its size, shape and date agree with the orbit in Akeson 2021 (see docs)
  return flat(join(AB, far, { a: 8118, e: 0.5, i: 64.5, node: 13.5, peri: 42, T: at(2019.5) + 272000 * YEAR }, day), ['sun', 'alpha-cen-b']);
}

function sirius(ms: number): Body[] {
  return flat(join([sun('sun', 'Sirius A', 2.063, 1.7144, 9845, 24.74)], [sun('sirius-b', 'Sirius B', 1.018, 0.008098, 25369, 0.02448, 'whitedwarf')],
    { P: 50.1284, e: 0.59142, i: 136.336, node: 45.4, peri: 149.161, T: at(1994.5715) }, julian(ms)));
}

// b to h: name, look, colour, Earths, Earth radii
const SEVEN: [string, string, string, number, number][] = [
  ['b', 'mercury', '#a39a92', 1.374, 1.116], ['c', 'moon', '#c4b7a4', 1.308, 1.097], ['d', 'mars', '#c9754b', 0.388, 0.788], ['e', 'titan', '#d9a24e', 0.692, 0.92],
  ['f', 'ganymede', '#a9b4bd', 1.039, 1.045], ['g', 'europa', '#c9d3d8', 1.321, 1.129], ['h', 'pluto', '#c7ab91', 0.326, 0.755],
];
// They pull each other so much that no table of simple orbits is right for long. So the orbits of Agol 2021 were run forward once with this
// same World, from the day they are given for, 2015 August 22, to this day. AU and AU a year, the star first.
const SEVEN_DAY = 2461398.5; // 2026 December 24, 0h
const SEVEN_AT: number[][] = [
  [-0.00000158706880451, -7.16693573956e-9, 0, -0.000764132581467, 0.0000515147857526, 0], // sun
  [0.00150290012121, -0.0114155826057, 0, 17.4152408479, 2.28715276748, 0], // b
  [-0.0140759930212, 0.0071421607821, 0, -6.77573212571, -13.3804720179, 0], // c
  [-0.00834351743102, -0.0207279518963, 0, 11.6698417019, -4.68559382545, 0], // d
  [0.0176375616539, -0.0231919802039, 0, 8.84390851765, 6.63201868308, 0], // e
  [0.0160880007287, -0.0352646123072, 0, 8.67078295007, 3.9565941202, 0], // f
  [0.0150009605408, 0.0445418332736, 0, -8.20534618313, 2.79974004918, 0], // g
  [0.0562444061732, 0.0259256496486, 0, -3.17336309172, 6.86707861569, 0], // h
];
function trappist(ms: number): Body[] {
  const all = SEVEN.map(([n, look, color, m, R]) => planet(`trappist-1${n}`, `TRAPPIST-1${n}`, look, color, m, R));
  all.unshift(sun('sun', 'TRAPPIST-1', 0.0898, 0.1192, 2566, 5.53e-4));
  all.forEach((b, k) => { const s = SEVEN_AT[k]; b.pos = [s[0], s[1], s[2]]; b.vel = [s[3], s[4], s[5]]; });
  centre(all);
  return carry(all, (julian(ms) - SEVEN_DAY) / YEAR, 4);
}

function cancri(ms: number): Body[] {
  // Moutou 2026 for a star of 1.015 Suns. Here it has 0.905 (see docs), so the planets' masses go down by the same two thirds power.
  const less = (0.905 / 1.015) ** (2 / 3), day = julian(ms);
  const rows: [Body, number, number, number, number][] = [ // days, in front of the star, e, the star's own peri in radians
    [planet('55-cancri-e', '55 Cancri e', 'io', '#d98a4e', 9.35 * less, 1.875), 0.736546, 2455500.2546, 0.01, -0.1],
    [planet('55-cancri-b', '55 Cancri b', 'jupiter', '#d3b08c', 276 * less, JR), 14.651552, 2455495.595, 0.0029, 0.41],
    [planet('55-cancri-c', '55 Cancri c', 'uranus', '#a9d6dc', 56.6 * less), 44.3936, 2455491.23, 0.088, 0.54],
    [planet('55-cancri-f', '55 Cancri f', 'neptune', '#5d80d6', 48.5 * less), 260.58, 2455236.4, 0.063, 1.75],
    [planet('55-cancri-d', '55 Cancri d', 'jupiter', '#cf9f86', 3.82 * JUP * less, JR), 4799, 2451517.8, 0.0913, -1.57],
  ];
  let all = [sun('sun', '55 Cancri A', 0.905, 0.98, 5198, 0.582)];
  for (const [p, P, front, e, w] of rows) all = join(all, [p], { P: P / YEAR, front, e, i: 83.59, peri: w / RAD + 180 }, day);
  return flat(all);
}

function cygnus(ms: number): Body[] {
  // tilt 180 - 27.51: radio telescopes saw it go round clockwise
  return flat(join([{ ...hole('cygnus-x1', 'Cygnus X-1', 21.2), feeding: 0.4 }], [sun('hd-226868', 'HD 226868', 40.6, 22.3, 31138, 10 ** 5.625)],
    { P: 5.599829 / YEAR, e: 0.0189, i: 152.49, peri: 306.6, front: 2441874.707 }, julian(ms)));
}

function kepler16(ms: number): Body[] {
  const day = 2455212.12316; // Doyle 2011 gives everything for this day, and counts angles from the side of the star that faces us
  const o = (P: number, e: number, i: number, node: number, peri: number, long: number): Orbit => ({ P: P / YEAR, e, i, node, peri: peri + 180, mean: [long - peri, day] });
  const two = join([sun('sun', 'Kepler-16 A', 0.6897, 0.6489, 4450)], [sun('kepler-16-b-star', 'Kepler-16 B', 0.20255, 0.22623, 3300)], o(41.07922, 0.15944, 90.3401, 0, 263.464, 92.352), day);
  return flat(carry(join(two, [planet('kepler-16b', 'Kepler-16b', 'jupiter', '#d8bf98', 0.333 * JUP, 0.7538 * JR)], o(228.776, 0.0069, 90.0322, 0.003, 318, 106.51), day), (julian(ms) - day) / YEAR, 60));
}

function pulsarPlanets(ms: number): Body[] {
  let all = [sun('b1257', 'PSR B1257+12', 1.4, 12 / 695700, 2e5, undefined, 'neutron')];
  const rows: [Body, number, number, number, number, number][] = [ // days, e, i, the pulsar's own peri, closest
    [planet('b1257-a', 'Planet A', 'moon', '#b9b6b0', 0.02), 25.262, 0, 50, 0, 49765.1],
    [planet('b1257-b', 'Planet B', 'mercury', '#a8897a', 4.3), 66.5419, 0.0186, 53, 250.4, 49768.1],
    [planet('b1257-c', 'Planet C', 'callisto', '#8a8076', 3.9), 98.2114, 0.0252, 47, 108.3, 49766.5],
  ];
  for (const [p, P, e, i, w, T] of rows) all = join(all, [p], { P: P / YEAR, e, i, peri: w + 180, T: MJD + T }, julian(ms));
  return flat(all);
}

function betelgeuse(ms: number): Body[] {
  // the star's mass and light are those of its life story at the age below, so that nothing jumps when time starts
  return flat(join([sun('sun', 'Betelgeuse', 17.1, 764, 3600)], [sun('siwarha', 'Siwarha', 0.6, 0.77, 4400, 0.2)], { P: 2109 / YEAR, i: 98, front: at(2023.12) }, julian(ms)));
}

function gaiaBH21(ms: number): Body[] {
  return flat(join([hole('gaia-bh21', 'Gaia BH21', 10.24)], [sun('bh21-star', 'The white dwarf', 0.37, 0.0194, 8600, undefined, 'whitedwarf')],
    { P: 172.779255 / YEAR, e: 0.0296875, i: 160.21, node: 58.894, peri: 47.466, T: at(2017.5) - 49.61014 }, julian(ms)));
}

function hr8799(ms: number): Body[] {
  // Zurlo 2022, model 1: each planet measured from the star, 1998.83
  const day = at(1998.83), star = sun('sun', 'HR 8799', 1.47, 1.44, 7193, 5.05), all = [star];
  const rows: [string, string, number, number, number, number, number, number][] = [ // Jupiters, Jupiter radii, a, e, peri, mean anomaly
    ['e', '#e0b48a', 7.4060918, 1.17, 16.1038912, 0.147675953, 110.816707, -23.17195], ['d', '#d9a274', 9.18999484, 1.2, 26.45172667, 0.114600334, 29.0594738, 60.1752106],
    ['c', '#cf9f86', 7.79611845, 1.2, 40.9861801, 0.05380902, 92.3879462, 145.5347082], ['b', '#c98d79', 5.80235941, 1.2, 71.1427851, 0.01667073, 42.970438, -49.1049354],
  ];
  for (const [n, color, m, R, a, e, peri, mean] of rows) {
    const p = planet(`hr-8799-${n}`, `HR 8799 ${n}`, 'jupiter', color, m * JUP, R * JR);
    [p.pos, p.vel] = apart({ a, e, i: 26.8734271, node: 62.1852189, peri, mean: [mean, day] }, star.m + p.m, 0, day);
    all.push(p);
  }
  centre(all);
  return flat(carry(all, (julian(ms) - day) / YEAR, 1000));
}

function doublePulsar(ms: number): Body[] {
  return flat(join([sun('pulsar-a', 'Pulsar A', 1.338185, 12 / 695700, 2e5, undefined, 'neutron')], [sun('pulsar-b', 'Pulsar B', 1.248868, 12 / 695700, 2e5, undefined, 'neutron')],
    { P: 0.1022515592973 / YEAR, e: 0.087777, i: 89.35, peri: 204.753686 + 180, T: MJD + 55700.23301754 }, julian(ms)));
}

// ---------------------------------------------------------------- the list
export const PLACES: Place[] = [
  {
    id: 'solar', name: 'Solar system', line: 'Our own Sun, its planets and the moons that are worlds of their own.', lightYears: 0, ra: 0, dec: 0,
    star: { birthMass: 1, age: 4.57e9 }, bodies: solarSystem, frame: 105, rate: 1 / YEAR,
    assumed: 'Nothing here is made up: places and speeds come from NASA\'s tables and, for Jupiter\'s moons, from published formulas.',
  },
  {
    id: 'alpha-centauri', name: 'Alpha Centauri', lightYears: 1.3319 * LY, ra: 219.8589, dec: -60.8316, star: { birthMass: 1.0788, age: 5.3e9 }, bodies: alphaCentauri, frame: 110, rate: 4,
    line: 'The nearest stars to the Sun. Two of them, much like the Sun, circle each other every 80 years. The third, Proxima, is a small red star with two planets of its own, 12,000 times as far from them as Earth is from the Sun.',
    assumed: 'Nobody has seen the planets of Proxima: their sizes and looks are guesses. The long path of Proxima is known only roughly.',
  },
  {
    id: 'sirius', name: 'Sirius', lightYears: LY / 0.3789, ra: 101.28854, dec: -16.71314, star: { birthMass: 2.063, age: 2.42e8 }, bodies: sirius, frame: 95, rate: 2.5,
    line: 'The brightest star of our night sky is two stars. The faint one, Sirius B, is what is left of a burnt-out star: as heavy as the Sun, but smaller than Earth.',
    assumed: 'Both stars and their orbit are well measured. The light of the larger one follows the formula for its mass, a fifth too faint.',
  },
  {
    id: 'trappist-1', name: 'TRAPPIST-1', lightYears: 12.42989 * LY, ra: 346.6263919, dec: -5.0434618, star: { birthMass: 0.0898, age: 7.6e9 }, bodies: trappist, frame: 0.21, rate: 1 / YEAR,
    line: 'Seven planets, from three quarters of Earth’s width to a little more than Earth’s, around a red star hardly wider than Jupiter. On the nearest one a year lasts a day and a half. All seven would fit well inside the orbit of Mercury.',
    assumed: 'The planets are measured, but nobody has seen them: their looks are invented. The star is drawn a quarter too bright.',
  },
  {
    id: '55-cancri', name: '55 Cancri', lightYears: 12.59 * LY, ra: 133.1468, dec: 28.3298, star: { birthMass: 0.905, age: 8.6e9 }, bodies: cancri, frame: 18, rate: 0.02,
    line: 'Five planets around a star much like the Sun. The nearest one is a world twice as wide as Earth where a year lasts less than 18 hours, and its star looks 65 times as wide as the Sun does from Earth.',
    assumed: 'Only planet e has a measured size. The other sizes and the looks are guesses. The masses are the smallest possible ones.',
  },
  {
    id: 'hr-8799', name: 'HR 8799', lightYears: LY / 0.024525662, ra: 346.8701, dec: 21.134, star: { birthMass: 1.47, age: 4.2e7 }, bodies: hr8799, frame: 240, rate: 10,
    line: 'Four giant planets, each at least five times as heavy as Jupiter, that telescopes have really photographed and watched moving. They are only about 42 million years old and still glow from their birth.',
    assumed: 'The photographs show only points of light, so the cloud bands are borrowed from Jupiter. The rest of each path is calculated.',
  },
  {
    id: 'kepler-16', name: 'Kepler-16', lightYears: 75.0852 * LY, ra: 289.0758, dec: 51.7572, star: { birthMass: 0.6897, age: 3e9 }, bodies: kepler16, frame: 2.5, rate: 10 / YEAR,
    line: 'A planet with two suns in its sky. It is about as heavy as Saturn and goes round both of them every 229 days, while they circle each other every 41 days.',
    assumed: 'Nobody has seen the planet: its clouds are borrowed from Jupiter. The heat of the smaller star is the usual one for its mass.',
  },
  {
    id: 'betelgeuse', name: 'Betelgeuse', lightYears: 168.1 * LY, ra: 88.7927, dec: 7.4068, star: { birthMass: 18, age: 1.01e7 }, bodies: betelgeuse, frame: 28, rate: 0.3,
    line: 'A red giant star roughly 750 times as wide as the Sun. In the place of the Sun it would swallow Mars. It is near the end of its life and will explode, most likely in more than 100,000 years. A small star, Siwarha, goes round it every six years.',
    assumed: 'The mass of Siwarha is still argued about: 0.6 to 3 Suns. We took 0.6, with the size and light usual for that mass.',
  },
  {
    id: 'gaia-bh21', name: 'Gaia BH21', lightYears: LY / 0.005019, ra: 32.14816, dec: -37.37585, bodies: gaiaBH21, frame: 4.6, rate: 10 / YEAR,
    line: 'The nearest confirmed black hole, announced in December 2026. It is as heavy as ten Suns and gives off no light. What gave it away is the small burnt-out star that it swings round every 173 days.',
    assumed: 'The orbit is measured, but where on it the star stands today is uncertain by about a twentieth of a turn.',
  },
  {
    id: 'psr-b1257', name: 'The pulsar with planets', lightYears: 710 * LY, ra: 195.0149, dec: 12.6824, bodies: pulsarPlanets, frame: 1.6, rate: 5 / YEAR,
    line: 'The first planets ever found outside the solar system, in 1992. They circle a dead star the size of a city that turns 161 times a second. The smallest weighs less than two of our Moons.',
    assumed: 'The pulsar is taken to weigh 1.4 Suns. Nobody has seen the planets: their sizes are guessed and their looks invented.',
  },
  {
    id: 'double-pulsar', name: 'The double pulsar', lightYears: 735 * LY, ra: 114.4635, dec: -30.6613, bodies: doublePulsar, frame: 0.02, rate: 600 / (YEAR * 86400),
    line: 'Two dead stars, each heavier than the Sun and only about 24 km wide, race round each other in 2 hours and 27 minutes. In about 85 million years they will crash together.',
    assumed: 'Orbit and masses are measured very exactly. The size and heat of the two stars are the usual ones, not measured.',
  },
  {
    id: 'cygnus-x1', name: 'Cygnus X-1', lightYears: 2220 * LY, ra: 299.5903, dec: 35.2016, bodies: cygnus, frame: 1.2, rate: 0.5 / YEAR,
    line: 'The first black hole ever found. It weighs about 21 Suns and circles a blue star 22 times as wide as the Sun every 5.6 days, feeding on the gas that blows off the star.',
    assumed: 'We use the masses measured in 2021. Newer work, from 2025, finds 13 to 18 Suns for the hole and about 29 for the star.',
  },
  {
    id: 'sgr-a', name: 'The centre of the Milky Way', lightYears: SGR.pc * LY, ra: 266.41681, dec: -29.00784, bodies: centreOfGalaxy, frame: 14000, rate: 1,
    line: 'A black hole as heavy as 4.3 million Suns and sixteen real stars on their measured orbits around it. S2 went past it in May 2018 at almost 7,800 km a second. S301, announced in 2026, passes at 25,000 km a second, 8% of the speed of light.',
    assumed: 'The orbits are measured. Size and heat are measured for six of the stars and worked out from brightness for the others.',
  },
];

export const placeById = (id: string): Place | undefined => PLACES.find((p) => p.id === id);
/** Not a place to be at, but the view of everything: the camera leaves the place it is at. */
export const GALAXY: Pick<Place, 'id' | 'name' | 'line' | 'lightYears' | 'ra' | 'dec' | 'assumed'> = {
  id: 'galaxy', name: 'The Milky Way from outside', line: 'All of our galaxy: 100,000 light years of stars, gas and dust, with the Sun as one point in it.', lightYears: 95_000, ra: 266.4, dec: -29,
  assumed: 'Arms, bar and dust stand where telescopes measured them. The side behind the centre is hidden from us and is filled in alike.',
};
