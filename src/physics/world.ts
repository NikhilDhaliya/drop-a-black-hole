// Gravity between everything, and what happens when things meet.
// Distance AU, mass Suns, time years. Sources and choices: docs/credits-world.md
import * as A from 'astronomy-engine';
import { GM, C, SUN_R, SUN_KG, AU_KM, YEAR_S, kms } from '../types.ts';
import type { Body, Debris, Kind, StarState, StarTrack, V3, WorldEvent } from '../types.ts';

const { sqrt, abs, min, max, exp, cbrt, hypot, PI } = Math;
const TAU = 2 * PI;
const now = (): number => performance.now();
/** One Sun x (AU per year)^2, in joules. */
export const JOULES = SUN_KG * ((AU_KM * 1000) / YEAR_S) ** 2;

// ------------------------------------------------------------------------------------------ the solar system on a date

const GM_SUN_KM = 1.32712440041e11;
type Row = [id: string, name: string, kind: Kind, gm: number, km: number, color: string, parent?: string];
const ROWS: Row[] = [
  ['sun', 'The Sun', 'star', GM_SUN_KM, 695700, '#fff4ea'],
  ['mercury', 'Mercury', 'planet', 22031.868551, 2439.4, '#9c948c'],
  ['venus', 'Venus', 'planet', 324858.592, 6051.8, '#e6cf9f'],
  ['earth', 'Earth', 'planet', 398600.435507, 6371.0084, '#6f9fd8'],
  ['moon', 'The Moon', 'moon', 4902.800118, 1737.4, '#b9b6b0', 'earth'],
  ['mars', 'Mars', 'planet', 42828.375816, 3389.5, '#c9754b'],
  ['jupiter', 'Jupiter', 'planet', 126686531.9, 69911, '#d3b08c'],
  ['io', 'Io', 'moon', 5959.9155, 1821.49, '#e3cf6f', 'jupiter'],
  ['europa', 'Europa', 'moon', 3202.7121, 1560.8, '#cdbfa8', 'jupiter'],
  ['ganymede', 'Ganymede', 'moon', 9887.8328, 2631.2, '#a3968a', 'jupiter'],
  ['callisto', 'Callisto', 'moon', 7179.2834, 2410.3, '#7d7268', 'jupiter'],
  ['saturn', 'Saturn', 'planet', 37931206.23, 58232, '#e2cc9c'],
  ['titan', 'Titan', 'moon', 8978.1371, 2574.76, '#d9a24e', 'saturn'],
  ['uranus', 'Uranus', 'planet', 5793951.3, 25362, '#a9d6dc'],
  ['neptune', 'Neptune', 'planet', 6835099.97, 24622, '#5d80d6'],
  ['pluto', 'Pluto', 'planet', 869.6, 1188.3, '#c7ab91'],
];
const AE: Record<string, A.Body> = {
  sun: A.Body.Sun, mercury: A.Body.Mercury, venus: A.Body.Venus, earth: A.Body.Earth, moon: A.Body.Moon, mars: A.Body.Mars,
  jupiter: A.Body.Jupiter, saturn: A.Body.Saturn, uranus: A.Body.Uranus, neptune: A.Body.Neptune, pluto: A.Body.Pluto,
};
const TILT = (23.4392911 * PI) / 180; // J2000 equator to ecliptic
const toEcl = (x: number, y: number, z: number): V3 => [x, y * Math.cos(TILT) + z * Math.sin(TILT), z * Math.cos(TILT) - y * Math.sin(TILT)];
const add = (a: V3, b: V3, k = 1): V3 => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];

/** Titan: its orbit as JPL gives it for 2026-12-24, turned forwards or back with its true mean period of 15.945448 days. */
function titan(days: number, mu: number): [V3, V3] {
  const s = new Float64Array(STATES.titan);
  for (let k = 3; k < 6; k++) s[k] *= 365.25;
  const beta = (2 * mu) / hypot(s[0], s[1], s[2]) - (s[3] ** 2 + s[4] ** 2 + s[5] ** 2);
  drift(s, 0, mu, ((days - EPOCH) / 15.945448) * ((TAU * mu) / beta ** 1.5));
  return [[s[0], s[1], s[2]], [s[3], s[4], s[5]]];
}

// Where things were and how fast they moved on 2026-12-24, 0h TDB: JPL Horizons (DE441; sat441 for Titan), AU and AU per day,
// ecliptic J2000, from the centre of mass of the solar system. From Mars outwards: centre of mass of the planet with all its moons.
const EPOCH = 2461398.5 - 2451545; // days from J2000
const STATES: Record<string, number[]> = {
  sun: [-0.0007510448928913389, -0.00489899706496924, 0.0000839318751785867, 0.000005643471833419209, 0.000003261239402117511, -1.231174928565047e-7],
  mercury: [-0.1104020267318078, -0.4577164496830595, -0.02686548779560262, 0.02170262878064479, -0.005204297787876396, -0.002415669078696914],
  venus: [-0.4473123394861056, 0.5569329863297272, 0.0335715749479572, -0.01589825302354526, -0.01269128970960615, 0.0007430672733363913],
  earth: [-0.03157254886975112, 0.9782140910726204, 0.00002056362266964948, -0.01746240557625827, -0.0006008623673290047, 4.505073551567475e-7],
  moon: [-0.03161001333065154, 0.9805930741217621, 0.0001845261301689106, -0.01809848438766066, -0.0006132107161705696, -0.00003609422889360504],
  mars: [-0.9396088738505877, 1.340681209359706, 0.05130263336242772, -0.01094232660995525, -0.00681300053821306, 0.0001254597619110458],
  jupiter: [-3.951057872601465, 3.577614590022705, 0.07358519875308132, -0.005155715509800382, -0.005239283417725632, 0.0001371350355234188],
  saturn: [9.133097571975334, 2.218514846585615, -0.4022221079563542, -0.00162248669067199, 0.005409093001571426, -0.00002947432363140238],
  uranus: [8.632352960057068, 17.39732278282105, -0.04722246712814921, -0.003552218185592277, 0.00156486466304232, 0.00005182777790771991],
  neptune: [29.82128024523644, 1.639927468242848, -0.7210333918638433, -0.0001929939043983373, 0.003153014000750353, -0.00006048361963305825],
  pluto: [20.18814383119974, -29.28520969085263, -2.705915772415135, 0.002674988073621806, 0.001078497664850248, -0.00088916849593323],
  titan: [-0.00450991748026, 0.00639473197151, -0.00284857942655, -0.00267391540783, -0.00136689624843, 0.000970738400119], // from Saturn
};
const REACH = 40 * 365.25; // days from the epoch that are worth integrating; beyond that astronomy-engine gives the state

/** The Sun, the planets and the big moons on a date (milliseconds since 1970), seen from the centre of mass.
 *  Within 40 years of 2026 the planets and our Moon start from JPL's state and are moved to the date by the gravity below;
 *  further away they come from astronomy-engine, whose speeds are rounder. Jupiter's moons: astronomy-engine. Titan: JPL. */
export function solarSystem(ms: number): Body[] {
  const time = A.MakeTime(new Date(ms)), day = time.tt - EPOCH;
  const out: Body[] = [];
  const get = (id: string): Body => out.find((b) => b.id === id)!;
  const jm = A.JupiterMoons(time), near = abs(day) < REACH;
  for (const [id, name, kind, gm, km, color, parent] of ROWS) {
    const m = gm / GM_SUN_KM;
    let pos: V3, vel: V3;
    if (AE[id] && near) {
      const s = STATES[id], k = day < 0 ? -365.25 : 365.25; // back in time: turn every speed round and run forwards
      pos = [s[0], s[1], s[2]];
      vel = [s[3] * k, s[4] * k, s[5] * k];
    } else if (AE[id]) {
      const s = A.BaryState(AE[id], time);
      pos = toEcl(s.x, s.y, s.z);
      vel = toEcl(s.vx * 365.25, s.vy * 365.25, s.vz * 365.25);
    } else {
      pos = [0, 0, 0]; vel = [0, 0, 0]; // relative to the planet for now
      if (id === 'titan') {
        const [x, v] = titan(time.tt, GM * (get('saturn').m + m));
        pos = x; vel = v;
      } else {
        const s = jm[id as 'io'];
        pos = toEcl(s.x, s.y, s.z);
        vel = toEcl(s.vx * 365.25, s.vy * 365.25, s.vz * 365.25);
      }
    }
    out.push({ id, name, kind, m, r: km / AU_KM, pos, vel, look: id, color, ...(parent ? { parent } : {}), ...(id === 'sun' ? { T: 5772, L: 1 } : {}) });
  }
  const riders = out.filter((b) => b.parent === 'jupiter' || b.parent === 'saturn');
  if (near && day !== 0) {
    // planets, each with the mass of its moons, and our Moon in full
    const big = out.filter((b) => !riders.includes(b)).map((b) => ({ ...b, m: b.m + riders.reduce((q, r) => q + (r.parent === b.id ? r.m : 0), 0) }));
    // The relativity term used here turns orbits right but makes them 18 GM/(c2 a) too quick for a given speed; this takes that out.
    for (const b of big) if (b.id !== 'sun') {
      const o = b.parent ? get(b.parent) : get(b.id), d = add(o.pos, get('sun').pos, -1), u = add(o.vel, get('sun').vel, -1);
      b.vel = add(b.vel, u, (6 * GM) / (C * C * hypot(...d)));
    }
    const w = new World(big, 0);
    w.advance(abs(day) / 365.25);
    for (const b of w.bodies) { const o = get(b.id); o.pos = b.pos; o.vel = day < 0 ? [-b.vel[0], -b.vel[1], -b.vel[2]] : b.vel; }
  }
  // Those states are the centre of mass of Jupiter and Saturn with their moons: put the planet and its moons round it.
  for (const host of ['jupiter', 'saturn']) {
    const h = get(host), mine = riders.filter((b) => b.parent === host), M = mine.reduce((q, b) => q + b.m, h.m);
    for (const b of mine) { h.pos = add(h.pos, b.pos, -b.m / M); h.vel = add(h.vel, b.vel, -b.m / M); }
    for (const b of mine) { b.pos = add(b.pos, h.pos); b.vel = add(b.vel, h.vel); }
  }
  centre(out);
  return out;
}

/** Puts the centre of mass at rest at the origin. */
export function centre(bodies: Body[]): void {
  const M = bodies.reduce((s, b) => s + b.m, 0);
  if (!(M > 0)) return;
  let x: V3 = [0, 0, 0], v: V3 = [0, 0, 0];
  for (const b of bodies) {
    x = add(x, b.pos, b.m / M);
    v = add(v, b.vel, b.m / M);
  }
  for (const b of bodies) {
    b.pos = add(b.pos, x, -1);
    b.vel = add(b.vel, v, -1);
  }
}

// ------------------------------------------------------------------------------------------ one body round another, exactly

/** Moves the state s[o..o+5] (position, velocity) by dt on its Kepler orbit round mass mu = G M at the origin.
 *  Universal variables, any shape of orbit, any length of time. Returns the orbit's 2 mu/r - v^2 (above 0: bound). */
export function drift(s: Float64Array, o: number, mu: number, dt: number): number {
  const x = s[o], y = s[o + 1], z = s[o + 2], u = s[o + 3], v = s[o + 4], w = s[o + 5];
  const r0 = sqrt(x * x + y * y + z * z);
  if (!(mu > 0) || r0 === 0) {
    s[o] = x + u * dt; s[o + 1] = y + v * dt; s[o + 2] = z + w * dt;
    return -(u * u + v * v + w * w);
  }
  const eta = x * u + y * v + z * w;
  const beta = (2 * mu) / r0 - (u * u + v * v + w * w);
  const zeta = mu - beta * r0;
  const root = sqrt(abs(beta));
  let X: number;
  if (beta > 0) {
    const P = (TAU * mu) / (beta * root);
    if (abs(dt) > P) dt -= Math.trunc(dt / P) * P;
    X = (dt * beta) / mu;
    // first guess: small steps from the local speed, long ones from the average speed
    if (abs(dt) < 0.1 * P) { const q = dt / r0; if (abs(q * eta) < 0.6 * r0) X = q * (1 - (0.5 * q * eta) / r0); }
  } else {
    X = dt / r0;
    const k = (-2 * mu * (beta / mu) * dt) / (eta / sqrt(mu) + Math.sign(dt) * sqrt(mu / max(-beta, 1e-300)) * (1 - (r0 * beta) / mu)) / sqrt(mu);
    if (abs(X * root) > 1 && k > 1) X = (Math.sign(dt) * Math.log(k)) / root;
  }
  let G1 = 0, G2 = 0, G3 = 0, r = r0;
  let lo = -Infinity, hi = Infinity;
  for (let it = 0, last = false; it < 60; it++) {
    const q = beta * X * X;
    if (abs(q) < 0.05) {
      const X2 = X * X;
      G3 = X * X2 * (1 / 6 - q * (1 / 120 - q * (1 / 5040 - q * (1 / 362880 - q / 39916800))));
      G2 = X2 * (0.5 - q * (1 / 24 - q * (1 / 720 - q * (1 / 40320 - q / 3628800))));
      G1 = X - beta * G3;
    } else if (beta > 0) {
      const a = 0.5 * root * X, h = Math.sin(a);
      G1 = (2 * h * Math.cos(a)) / root; G2 = (2 * h * h) / beta; G3 = (X - G1) / beta;
    } else {
      const a = min(max(root * X, -600), 600), sn = Math.sinh(a), h = Math.sinh(a / 2);
      G1 = sn / root; G2 = (-2 * h * h) / beta; G3 = (X - G1) / beta;
    }
    if (last) break;
    const f = r0 * X + eta * G2 + zeta * G3 - dt;
    r = r0 + eta * G1 + zeta * G2;
    if (f > 0) hi = X; else lo = X;
    const f2 = eta * (1 - beta * G2) + zeta * G1;
    const disc = sqrt(abs(16 * r * r - 20 * f * f2));
    let nx = X - (5 * f) / (r + (r > 0 ? disc : -disc));
    last = abs(nx - X) <= 1e-6 * abs(X) || abs(f) <= 4e-16 * abs(dt); // the next correction would be below rounding
    if (!last && !(nx > lo && nx < hi)) nx = lo > -Infinity && hi < Infinity ? (lo + hi) / 2 : X - Math.sign(f) * max(abs(X), 1e-12);
    X = nx;
  }
  const f = 1 - (mu * G2) / r0, g = dt - mu * G3;
  const nx = f * x + g * u, ny = f * y + g * v, nz = f * z + g * w;
  r = sqrt(nx * nx + ny * ny + nz * nz);
  const fd = (-mu * G1) / (r * r0), gd = 1 - (mu * G2) / r;
  s[o] = nx; s[o + 1] = ny; s[o + 2] = nz;
  s[o + 3] = fd * x + gd * u; s[o + 4] = fd * y + gd * v; s[o + 5] = fd * z + gd * w;
  return beta;
}

// ------------------------------------------------------------------------------------------ Dormand-Prince 8(5,3)
// Coefficients: Hairer, Norsett, Wanner, "Solving Ordinary Differential Equations I", code DOP853 (BSD).

const CS = [0, 0.526001519587677318785587544488e-1, 0.789002279381515978178381316732e-1, 0.118350341907227396726757197510,
  0.281649658092772603273242802490, 1 / 3, 0.25, 0.307692307692307692307692307692, 0.651282051282051282051282051282, 0.6,
  0.857142857142857142857142857142, 1];
// Rows hold the numbers that are not zero; take() names the stage each one belongs to.
const AS: number[][] = [
  [],
  [5.26001519587677318785587544488e-2],
  [1.97250569845378994544595329183e-2, 5.91751709536136983633785987549e-2],
  [2.95875854768068491816892993775e-2, 8.87627564304205475450678981324e-2],
  [2.41365134159266685502369798665e-1, -8.84549479328286085344864962717e-1, 9.24834003261792003115737966543e-1],
  [3.7037037037037037037037037037e-2, 1.70828608729473871279604482173e-1, 1.25467687566822425016691814123e-1],
  [3.7109375e-2, 1.70252211019544039314978060272e-1, 6.02165389804559606850219397283e-2, -1.7578125e-2],
  [3.70920001185047927108779319836e-2, 1.70383925712239993810214054705e-1, 1.07262030446373284651809199168e-1,
    -1.53194377486244017527936158236e-2, 8.27378916381402288758473766002e-3],
  [6.24110958716075717114429577812e-1, -3.36089262944694129406857109825, -8.68219346841726006818189891453e-1,
    2.75920996994467083049415600797e1, 2.01540675504778934086186788979e1, -4.34898841810699588477366255144e1],
  [4.77662536438264365890433908527e-1, -2.48811461997166764192642586468, -5.90290826836842996371446475743e-1,
    2.12300514481811942347288949897e1, 1.52792336328824235832596922938e1, -3.32882109689848629194453265587e1,
    -2.03312017085086261358222928593e-2],
  [-9.3714243008598732571704021658e-1, 5.18637242884406370830023853209, 1.09143734899672957818500254654,
    -8.14978701074692612513997267357, -1.85200656599969598641566180701e1, 2.27394870993505042818970056734e1,
    2.49360555267965238987089396762, -3.0467644718982195003823669022],
  [2.27331014751653820792359768449, -1.05344954667372501984066689879e1, -2.00087205822486249909675718444,
    -1.79589318631187989172765950534e1, 2.79488845294199600508499808837e1, -2.85899827713502369474065508674,
    -8.87285693353062954433549289258, 1.23605671757943030647266201528e1, 6.43392746015763530355970484046e-1],
];
const BS: number[] = [5.42937341165687622380535766363e-2, 4.45031289275240888144113950566, 1.89151789931450038304281599044,
  -5.8012039600105847814672114227, 3.1116436695781989440891606237e-1, -1.52160949662516078556178806805e-1,
  2.01365400804030348374776537501e-1, 4.47106157277725905176885569043e-2];
const E5: number[] = [0.1312004499419488073250102996e-1, -0.1225156446376204440720569753e1, -0.4957589496572501915214079952,
  0.1664377182454986536961530415e1, -0.3503288487499736816886487290, 0.3341791187130174790297318841,
  0.8192320648511571246570742613e-1, -0.2235530786388629525884427845e-1];
const E3 = BS.map((b, i) => b - (i === 0 ? 0.244094488188976377952755905512 : i === 4 ? 0.733846688281611857341361741547 : i === 7 ? 0.220588235294117647058823529412e-1 : 0));

/** Largest error of one step, as a part of the distance to the nearest body: finer when time runs slowly enough to look closely. */
const tolerance = (years: number): number => (years > 0.5 ? 1e-8 : years > 0.12 ? 1e-9 : 1e-10);

// ------------------------------------------------------------------------------------------ small helpers

const isStar = (k: Kind): boolean => k === 'star' || k === 'whitedwarf' || k === 'neutron';
const dist = (a: Body, b: Body): number => hypot(a.pos[0] - b.pos[0], a.pos[1] - b.pos[1], a.pos[2] - b.pos[2]);
const relSpeed = (a: Body, b: Body): number => hypot(a.vel[0] - b.vel[0], a.vel[1] - b.vel[1], a.vel[2] - b.vel[2]);

/** Distance at which `by` pulls `b` apart. Rock and gas planets: the fluid Roche limit, 2.44 r (M/m)^(1/3).
 *  Stars, which hold most of their mass in a dense middle: the tidal radius r (M/m)^(1/3). */
export function rocheDistance(b: { m: number; r: number; kind?: Kind }, by: { m: number }): number {
  return (b.kind && isStar(b.kind) ? 1 : 2.44) * b.r * cbrt(by.m / b.m);
}
/** The same for loose rock of 3 g/cm3: how far from a mass a ring of rubble can last. */
const RHO = (3 * 1000 * (AU_KM * 1000) ** 3) / SUN_KG; // 3 g/cm3 in Suns per AU^3
const rubbleRoche = (m: number): number => 2.44 * cbrt((3 * m) / (4 * PI * RHO));

/** Energy needed to pull a body apart completely, G m^2 / r times 0.6 (even density) or 1.5 (a star). Suns x (AU/yr)^2. */
export const binding = (b: Body, G = GM): number => ((isStar(b.kind) ? 1.5 : 0.6) * G * b.m * b.m) / b.r;

/** Speeds in the hole's simplified gravity can pass c; these keep what is seen and moved below it. Exact below 0.1 c. */
const capF = (v2: number): number => {
  const q = v2 / (C * C);
  if (q < 0.01) return 1;
  return (1 + q ** 8) ** (-1 / 16);
};
const uncapF = (v2: number): number => {
  const q = v2 / (C * C);
  if (q < 0.01) return 1;
  return max(1 - q ** 8, 1e-14) ** (-1 / 16);
};

/** Energy of motion per mass that belongs to the capped speed, from the uncapped one. */
const motion = (w: number): number => (w < C ? 0.5 * w * w : C * (w - 0.5 * C));

const linear = (hex: string): V3 => {
  const n = parseInt(hex.slice(1), 16);
  const f = (c: number): number => { const s = c / 255; return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; };
  return [f((n >> 16) & 255), f((n >> 8) & 255), f(n & 255)];
};

/** A planet or star that gets heavier than about 0.078 Suns starts to shine, a lighter one does not. Sets kind, T and L. */
export function kindle(b: Body): void {
  if (b.kind === 'planet' && b.m > 0.078) {
    b.kind = 'star';
    const R = b.r / SUN_R;
    // the smallest stars: TRAPPIST-1 (0.09 Suns) has 2566 K; steeper below, T from the main sequence above
    b.T = b.m < 0.1 ? 2100 + (b.m - 0.078) * 39000 : 2958 * (b.m / 0.1) ** 0.1;
    b.L = R * R * (b.T / 5772) ** 4;
  }
}

interface Ghost { m: number; x: V3; v: V3; t0: number; felt: Set<string> }
/** Everything a world is made of at one moment, with only the crumbs that are there. `World.back` returns to it. */
export interface Kept {
  frame: { x: V3; v: V3 };
  bodies: Body[]; t: number; gravity: number; h: number; seed: number; perCrumb: number; events: WorldEvent[];
  n: number; pos: Float64Array; vel: Float64Array; heat: Float32Array; color: Float32Array; share: Float32Array;
  strain: Map<string, number>; known: Map<string, { name: string; kind: Kind; m: number; r: number }>; gone: Set<string>; axis: Map<string, V3>; ghosts: Ghost[];
}
interface Rail { moon: number; host: number; mu: number; s: Float64Array; t0: number; reach: number }
type Hit = [number, number];

const copy = (b: Body): Body => ({ ...b, pos: [...b.pos] as V3, vel: [...b.vel] as V3 });
const copyGhost = (g: Ghost): Ghost => ({ ...g, x: [...g.x] as V3, v: [...g.v] as V3, felt: new Set(g.felt) });

// ------------------------------------------------------------------------------------------ the world

export class World {
  bodies: Body[];
  t = 0;
  gravity = 1;
  /** How far and how fast everything has been shifted at once, so that the common middle rests. Whoever follows something that is not a body here needs it. */
  frame: { x: V3; v: V3 } = { x: [0, 0, 0], v: [0, 0, 0] };
  /** Work as exactly as the numbers allow: where a kilometre decides, the errors of the steps have to be far smaller. */
  fine = false;
  events: WorldEvent[] = [];
  debris: Debris;
  /** 0 to 1 (then it breaks): how far tides have pulled a body out of shape. Only bodies under strain are listed. */
  strain = new Map<string, number>();
  /** Everything that was ever here, so that a swallowed planet can still be named. */
  known = new Map<string, { name: string; kind: Kind; m: number; r: number }>();
  /** For drawing paths: called about every `every` years during advance(), with the bodies up to date. */
  watch: { every: number; call: (bodies: Body[]) => void } | null = null;
  /** What the last advance() cost. */
  cost = { steps: 0, rejected: 0, ms: 0, debrisMs: 0 };

  private capacity: number;
  private share: Float32Array; // mass a crumb brings when it lands, Suns
  private ghosts: Ghost[] = [];
  private gone = new Set<string>(); // already reported as escaped
  private axis = new Map<string, V3>(); // spin axis of the loose rock round each body
  private seed = 12345;
  private h = 1e-5;
  private perCrumb = 8e-4; // ms, measured as it runs

  // working state of the integrator: x y z vx vy vz for each integrated body
  private ids: number[] = []; // index into bodies
  private n = 0;
  private y = new Float64Array(0);
  private y1 = new Float64Array(0);
  private yt = new Float64Array(0);
  private K: Float64Array[] = [];
  private mass = new Float64Array(0);
  private hole = new Float64Array(0); // horizon of holes, 0 for the rest
  private meet = new Float64Array(0); // n x n, distance at which a pair touches
  private tear = new Float64Array(0); // n x n, row is torn by column inside this distance
  private pulse = new Float64Array(0); // 1 / time a body needs to change shape
  private near = new Float64Array(0);
  private fresh = false;
  private tol = 1e-10;
  private rails: Rail[] = [];
  private shade: { g: Ghost; on: boolean[] }[] = [];

  constructor(bodies: Body[], capacity = 6000) {
    this.bodies = bodies;
    this.capacity = capacity;
    this.debris = { n: 0, pos: new Float64Array(3 * capacity), vel: new Float64Array(3 * capacity), heat: new Float32Array(capacity), color: new Float32Array(3 * capacity) };
    this.share = new Float32Array(capacity);
    this.remember();
  }

  body(id: string): Body | undefined { return this.bodies.find((b) => b.id === id); }

  add(b: Body): void {
    this.bodies.push(b);
    this.gone.delete(b.id);
    this.remember();
  }

  /** Takes a body away. Its pull goes on until the news, at the speed of light, has reached each other body. */
  remove(id: string): void {
    const i = this.bodies.findIndex((b) => b.id === id);
    if (i < 0) return;
    this.remember();
    const [b] = this.bodies.splice(i, 1);
    this.ghosts.push({ m: b.m, x: [...b.pos], v: [...b.vel], t0: this.t, felt: new Set(this.bodies.map((o) => o.id)) });
  }

  /** Seconds until this body stops feeling something that was removed; 0 if there is no such thing. */
  newsArrivesIn(id: string): number {
    const b = this.body(id);
    let s = 0;
    if (b) for (const g of this.ghosts) if (g.felt.has(id)) s = max(s, (hypot(b.pos[0] - g.x[0], b.pos[1] - g.x[1], b.pos[2] - g.x[2]) / C - (this.t - g.t0)) * YEAR_S);
    return s;
  }

  /** The same shift and push for everything: nothing changes between the bodies. */
  shift(x: V3, v: V3): void { for (const b of this.bodies) { b.pos = add(b.pos, x); b.vel = add(b.vel, v); } this.frame = { x: add(this.frame.x, x), v: add(this.frame.v, v) }; }
  clone(): World {
    const w = new World([], this.capacity);
    w.back(this.keep());
    return w;
  }
  /** This moment, to come back to. What it holds is never changed afterwards. */
  keep(): Kept {
    const d = this.debris, n = d.n;
    return {
      frame: this.frame, bodies: this.bodies.map(copy), t: this.t, gravity: this.gravity, h: this.h, seed: this.seed, perCrumb: this.perCrumb, events: this.events.map((e) => ({ ...e })),
      n, pos: d.pos.slice(0, 3 * n), vel: d.vel.slice(0, 3 * n), heat: d.heat.slice(0, n), color: d.color.slice(0, 3 * n), share: this.share.slice(0, n),
      strain: new Map(this.strain), known: new Map(this.known), gone: new Set(this.gone), axis: new Map(this.axis), ghosts: this.ghosts.map(copyGhost),
    };
  }
  /** Back to a moment that was kept, in this same world. */
  back(k: Kept): void {
    this.bodies = k.bodies.map(copy); this.t = k.t; this.gravity = k.gravity; this.frame = k.frame; this.h = k.h; this.seed = k.seed; this.perCrumb = k.perCrumb; this.events = k.events.map((e) => ({ ...e }));
    const d = this.debris;
    d.n = k.n; d.pos.set(k.pos); d.vel.set(k.vel); d.heat.set(k.heat); d.color.set(k.color); this.share.set(k.share);
    this.strain = new Map(k.strain); this.known = new Map(k.known); this.gone = new Set(k.gone); this.axis = new Map(k.axis); this.ghosts = k.ghosts.map(copyGhost);
    this.rush = 0; this.fresh = false; this.fed = false; this.rails = []; this.shade = [];
  }

  /** Motion plus gravity of the bodies, in Suns x (AU/yr)^2. Times JOULES for joules. */
  energy(): number {
    const G = GM * this.gravity, B = this.bodies;
    let e = 0;
    for (let i = 0; i < B.length; i++) {
      const v2 = B[i].vel[0] ** 2 + B[i].vel[1] ** 2 + B[i].vel[2] ** 2, u = uncapF(v2);
      e += B[i].m * motion(sqrt(v2) * u);
      for (let j = i + 1; j < B.length; j++) {
        const r = dist(B[i], B[j]), M = B[i].m + B[j].m;
        const rh = (B[i].kind === 'hole' ? this.horizon(B[i].m) : 0) + (B[j].kind === 'hole' ? this.horizon(B[j].m) : 0);
        e -= rh > 0 ? G * B[i].m * B[j].m * (1 / (r - rh) + ((3 * G * M) / (C * C) - rh) / (r * r + 400 * rh * rh)) : ((G * B[i].m * B[j].m) / r) * (1 + (3 * G * M) / (C * C * r));
      }
    }
    return e;
  }
  momentum(): V3 {
    let p: V3 = [0, 0, 0];
    for (const b of this.bodies) p = add(p, b.vel, b.m);
    return p;
  }
  /** Horizon of a mass, AU, with the gravity of this world. */
  horizon(m: number): number { return (2 * GM * this.gravity * m) / (C * C); }

  // ---------------------------------------------------------------- moving on

  /** Moves time on by up to `years`; returns how much was done before `budgetMs` ran out (no limit if left out). */
  advance(years: number, budgetMs = Infinity): number {
    const c0 = now(), from = this.t;
    this.cost.steps = this.cost.rejected = this.cost.ms = this.cost.debrisMs = 0;
    if (!(years > 0)) return 0;
    const end = from + years;
    this.tol = this.fine ? 1e-14 : tolerance(years);
    this.remember();
    this.settle();
    let canRail = this.load(years, true);
    const crumbs = this.debris.n;
    const lap = crumbs ? years / this.laps(years, budgetMs) : Infinity;
    let mark = this.t, before = this.snapshot(), seen = this.t;
    const flush = (): void => {
      if (this.debris.n && this.t > mark) this.moveDebris(this.t - mark, before);
      mark = this.t;
      before = this.snapshot();
    };
    while (end - this.t > years * 1e-12) {
      const reserve = this.debris.n * this.perCrumb * 1.3;
      if (now() - c0 > budgetMs - reserve && this.t > from) break;
      const hit = this.step(end - this.t);
      if (hit) {
        this.save();
        flush();
        this.hurry(hit);
        this.touch(this.bodies[this.ids[hit[0]]], this.bodies[this.ids[hit[1]]]);
        this.rush = 0;
        this.settle();
        this.h *= 0.2;
        canRail = this.load(years, canRail);
        before = this.snapshot();
        continue;
      }
      const torn = this.pull();
      if (torn) {
        this.save();
        flush();
        this.hurry(torn);
        this.shred(this.bodies[this.ids[torn[0]]], this.bodies[this.ids[torn[1]]]);
        this.rush = 0;
        this.settle();
        this.h *= 0.5;
        canRail = this.load(years, canRail);
        before = this.snapshot();
        continue;
      }
      if (this.rails.length && this.crowded()) {
        this.save();
        canRail = this.load(years, false);
      }
      if (this.watch && this.t - seen >= this.watch.every) {
        seen = this.t;
        this.save();
        this.watch.call(this.bodies);
      }
      if (this.t - mark >= lap) {
        this.save();
        flush();
        if (this.fed) canRail = this.load(years, canRail); // what landed changed a mass and a speed
      }
    }
    this.save();
    flush();
    const done = this.t - from;
    for (const b of this.bodies) {
      if (b.kind === 'hole') b.r = this.horizon(b.m);
      if (b.feeding) b.feeding = b.feeding < 1e-3 ? 0 : b.feeding * exp(-done / 0.1); // about a month
      if (b.molten) b.molten = b.molten < 1e-3 ? 0 : b.molten * exp(-done / 1000); // a magma ocean crusts over in about 1000 years
    }
    this.leavers();
    this.cost.ms = now() - c0;
    return done;
  }

  private laps(years: number, budget: number): number {
    // finer pieces when bodies move a lot in this call, as many as the budget carries
    const want = Math.ceil(years / 0.003);
    const can = budget === Infinity ? 400 : Math.floor((0.45 * budget) / (this.debris.n * this.perCrumb + 1e-6));
    return max(1, min(want, can));
  }

  private remember(): void {
    for (const b of this.bodies) {
      if (b.kind === 'hole') b.r = this.horizon(b.m);
      this.known.set(b.id, { name: b.name, kind: b.kind, m: b.m, r: b.r });
    }
  }

  private snapshot(): Float64Array {
    const s = new Float64Array(6 * this.bodies.length);
    this.bodies.forEach((b, i) => { s.set(b.pos, 6 * i); s.set(b.vel, 6 * i + 3); });
    return s;
  }

  /** Distance at which two bodies meet. */
  private contact(a: Body, b: Body): number {
    const ha = a.kind === 'hole', hb = b.kind === 'hole';
    if (ha && hb) return 1.1 * (a.r + b.r);
    if (ha || hb) return max(1.1 * (ha ? a.r : b.r), ha ? b.r : a.r);
    return a.r + b.r;
  }

  /** Bodies to flat arrays. Moons that nothing disturbs may ride a Kepler orbit when the step is long. */
  private load(years: number, mayRail: boolean): boolean {
    const B = this.bodies, G = GM * this.gravity;
    this.rails = [];
    const riding = new Set<number>();
    if (mayRail && !this.ghosts.length) {
      B.forEach((b, i) => {
        if (!b.parent) return;
        const hi = B.findIndex((o) => o.id === b.parent);
        if (hi < 0 || B[hi].kind === 'hole' || b.m > 0.01 * B[hi].m) return;
        const p = B[hi];
        const s = new Float64Array(6);
        for (let k = 0; k < 3; k++) { s[k] = b.pos[k] - p.pos[k]; s[k + 3] = b.vel[k] - p.vel[k]; }
        const mu = G * (p.m + b.m), r = hypot(s[0], s[1], s[2]);
        const beta = (2 * mu) / r - (s[3] ** 2 + s[4] ** 2 + s[5] ** 2);
        if (!(beta > 0)) return;
        const a = mu / beta, P = TAU * sqrt((a * a * a) / mu);
        if (years < 1.5 * P) return;
        const hx = s[1] * s[5] - s[2] * s[4], hy = s[2] * s[3] - s[0] * s[5], hz = s[0] * s[4] - s[1] * s[3];
        const e = sqrt(max(0, 1 - ((hx * hx + hy * hy + hz * hz) * beta) / (mu * mu)));
        if (e > 0.5 || a * (1 - e) < 1.2 * max(p.r + b.r, rocheDistance(b, p))) return;
        this.rails.push({ moon: i, host: hi, mu, s, t0: this.t, reach: a * (1 + e) });
        riding.add(i);
      });
    }
    this.ids = B.map((_, i) => i).filter((i) => !riding.has(i));
    const n = this.ids.length;
    if (this.y.length !== 6 * n) {
      this.y = new Float64Array(6 * n); this.y1 = new Float64Array(6 * n); this.yt = new Float64Array(6 * n);
      this.K = Array.from({ length: 13 }, () => new Float64Array(6 * n));
      this.mass = new Float64Array(n); this.hole = new Float64Array(n); this.near = new Float64Array(n); this.pulse = new Float64Array(n);
      this.meet = new Float64Array(n * n); this.tear = new Float64Array(n * n);
    }
    this.n = n;
    const slot = new Map<number, number>();
    this.ids.forEach((bi, i) => {
      const b = B[bi];
      slot.set(bi, i);
      const u = uncapF(b.vel[0] ** 2 + b.vel[1] ** 2 + b.vel[2] ** 2);
      for (let k = 0; k < 3; k++) { this.y[6 * i + k] = b.pos[k]; this.y[6 * i + 3 + k] = b.vel[k] * u; }
      this.mass[i] = b.m;
      this.hole[i] = b.kind === 'hole' ? this.horizon(b.m) : 0;
      this.pulse[i] = sqrt((G * b.m) / b.r ** 3);
    });
    if (this.rails.length) {
      const hosts = new Set(this.rails.map((r) => r.host));
      for (const hi of hosts) {
        const i = slot.get(hi)!;
        let M = B[hi].m;
        for (const r of this.rails) if (r.host === hi) M += B[r.moon].m;
        for (const r of this.rails) if (r.host === hi) for (let k = 0; k < 6; k++) this.y[6 * i + k] += (r.s[k] * B[r.moon].m) / M;
        this.mass[i] = M;
      }
    }
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
      const a = B[this.ids[i]], b = B[this.ids[j]];
      this.meet[i * n + j] = i === j ? 0 : this.contact(a, b);
      this.tear[i * n + j] = i === j || a.kind === 'hole' || b.m < 0.3 * a.m ? 0 : rocheDistance(a, b);
    }
    this.shade = this.ghosts.map((g) => ({ g, on: this.ids.map((bi) => g.felt.has(B[bi].id)) }));
    this.fresh = false;
    return mayRail;
  }

  /** Flat arrays back to bodies. */
  private save(): void {
    const B = this.bodies, y = this.y;
    this.ids.forEach((bi, i) => {
      const b = B[bi], o = 6 * i;
      const f = capF(y[o + 3] ** 2 + y[o + 4] ** 2 + y[o + 5] ** 2);
      b.pos = [y[o], y[o + 1], y[o + 2]];
      b.vel = [y[o + 3] * f, y[o + 4] * f, y[o + 5] * f];
    });
    if (!this.rails.length) return;
    const now6 = this.rails.map((r) => { const s = r.s.slice(); drift(s, 0, r.mu, this.t - r.t0); return s; });
    for (const hi of new Set(this.rails.map((r) => r.host))) {
      const h = B[hi], M = this.mass[this.ids.indexOf(hi)];
      this.rails.forEach((r, q) => { if (r.host === hi) for (let k = 0; k < 3; k++) { h.pos[k] -= (now6[q][k] * B[r.moon].m) / M; h.vel[k] -= (now6[q][k + 3] * B[r.moon].m) / M; } });
      this.rails.forEach((r, q) => {
        if (r.host !== hi) return;
        const s = now6[q];
        B[r.moon].pos = [h.pos[0] + s[0], h.pos[1] + s[1], h.pos[2] + s[2]];
        B[r.moon].vel = [h.vel[0] + s[3], h.vel[1] + s[4], h.vel[2] + s[5]];
      });
    }
  }

  /** Is anything close enough to a riding moon to disturb it? */
  private crowded(): boolean {
    const y = this.y, n = this.n;
    for (const r of this.rails) {
      const h = this.ids.indexOf(r.host);
      for (let j = 0; j < n; j++) {
        if (j === h) continue;
        const d = sqrt((y[6 * j] - y[6 * h]) ** 2 + (y[6 * j + 1] - y[6 * h + 1]) ** 2 + (y[6 * j + 2] - y[6 * h + 2]) ** 2);
        const own = this.bodies[this.ids[j]].parent === this.bodies[r.host].id;
        if (own ? d < 1.2 * r.reach : d < 5 * r.reach || (this.mass[j] / this.mass[h]) * (r.reach / d) ** 3 > 1e-4) return true;
      }
    }
    return false;
  }

  private acc(Y: Float64Array, out: Float64Array, t: number): void {
    const n = this.n, m = this.mass, H = this.hole, G = GM * this.gravity, gr = (6 * G) / (C * C);
    for (let i = 0; i < n; i++) {
      const o = 6 * i, u = Y[o + 3], v = Y[o + 4], w = Y[o + 5], v2 = u * u + v * v + w * w;
      if (v2 < 0.01 * C * C) { out[o] = u; out[o + 1] = v; out[o + 2] = w; } else { const f = capF(v2); out[o] = u * f; out[o + 1] = v * f; out[o + 2] = w * f; }
      out[o + 3] = 0; out[o + 4] = 0; out[o + 5] = 0;
    }
    for (let i = 0; i < n; i++) {
      const o = 6 * i, x = Y[o], y = Y[o + 1], z = Y[o + 2], mi = m[i], hi = H[i];
      let ax = 0, ay = 0, az = 0;
      for (let j = i + 1; j < n; j++) {
        const p = 6 * j, dx = Y[p] - x, dy = Y[p + 1] - y, dz = Y[p + 2] - z;
        const r2 = dx * dx + dy * dy + dz * dz, r = sqrt(r2), rh = hi + H[j];
        let k: number;
        if (rh === 0) k = (G * (r + gr * (mi + m[j]))) / (r2 * r2); // Newton, plus the term that turns Mercury's orbit
        else { const q = max(r - rh, 0.02 * rh), s2 = r2 + 400 * rh * rh; k = G / (q * q * r) + (G * (gr * (mi + m[j]) - 2 * rh)) / (s2 * s2); } // Paczynski and Wiita near a hole; far out the term that turns orbits as Einstein says
        const ki = k * m[j], kj = k * mi;
        ax += ki * dx; ay += ki * dy; az += ki * dz;
        out[p + 3] -= kj * dx; out[p + 4] -= kj * dy; out[p + 5] -= kj * dz;
      }
      out[o + 3] += ax; out[o + 4] += ay; out[o + 5] += az;
    }
    for (const { g, on } of this.shade) {
      const s = t - g.t0;
      for (let i = 0; i < n; i++) {
        if (!on[i]) continue;
        const o = 6 * i, dx = g.x[0] + g.v[0] * s - Y[o], dy = g.x[1] + g.v[1] * s - Y[o + 1], dz = g.x[2] + g.v[2] * s - Y[o + 2];
        const k = (G * g.m) / (dx * dx + dy * dy + dz * dz) ** 1.5;
        out[o + 3] += k * dx; out[o + 4] += k * dy; out[o + 5] += k * dz;
      }
    }
  }

  /** The news that something is gone reaches some bodies: they stop feeling it. Returns time to the next arrival. */
  private news(): number {
    let wait = Infinity;
    for (const { g, on } of this.shade) {
      for (let i = 0; i < this.n; i++) {
        if (!on[i]) continue;
        const o = 6 * i, y = this.y;
        const gap = hypot(y[o] - g.x[0], y[o + 1] - g.x[1], y[o + 2] - g.x[2]) - C * (this.t - g.t0);
        if (gap < 1e-9) { on[i] = false; g.felt.delete(this.bodies[this.ids[i]].id); this.fresh = false; } else wait = min(wait, gap / C);
      }
    }
    if (this.ghosts.length) {
      const live = new Set(this.bodies.map((b) => b.id));
      this.ghosts = this.ghosts.filter((g) => [...g.felt].some((id) => live.has(id)));
      if (!this.ghosts.length) this.shade = [];
    }
    return wait;
  }

  private take(h: number): number {
    const N = 6 * this.n, y = this.y, yt = this.yt, y1 = this.y1, t = this.t, TOL = this.tol;
    const [k0, k1, k2, k3, k4, k5, k6, k7, k8, k9, k10, k11] = this.K;
    let a: number[];
    a = AS[1];
    for (let i = 0; i < N; i++) yt[i] = y[i] + h * (a[0] * k0[i]);
    this.acc(yt, k1, t + CS[1] * h);
    a = AS[2];
    for (let i = 0; i < N; i++) yt[i] = y[i] + h * (a[0] * k0[i] + a[1] * k1[i]);
    this.acc(yt, k2, t + CS[2] * h);
    a = AS[3];
    for (let i = 0; i < N; i++) yt[i] = y[i] + h * (a[0] * k0[i] + a[1] * k2[i]);
    this.acc(yt, k3, t + CS[3] * h);
    a = AS[4];
    for (let i = 0; i < N; i++) yt[i] = y[i] + h * (a[0] * k0[i] + a[1] * k2[i] + a[2] * k3[i]);
    this.acc(yt, k4, t + CS[4] * h);
    a = AS[5];
    for (let i = 0; i < N; i++) yt[i] = y[i] + h * (a[0] * k0[i] + a[1] * k3[i] + a[2] * k4[i]);
    this.acc(yt, k5, t + CS[5] * h);
    a = AS[6];
    for (let i = 0; i < N; i++) yt[i] = y[i] + h * (a[0] * k0[i] + a[1] * k3[i] + a[2] * k4[i] + a[3] * k5[i]);
    this.acc(yt, k6, t + CS[6] * h);
    a = AS[7];
    for (let i = 0; i < N; i++) yt[i] = y[i] + h * (a[0] * k0[i] + a[1] * k3[i] + a[2] * k4[i] + a[3] * k5[i] + a[4] * k6[i]);
    this.acc(yt, k7, t + CS[7] * h);
    a = AS[8];
    for (let i = 0; i < N; i++) yt[i] = y[i] + h * (a[0] * k0[i] + a[1] * k3[i] + a[2] * k4[i] + a[3] * k5[i] + a[4] * k6[i] + a[5] * k7[i]);
    this.acc(yt, k8, t + CS[8] * h);
    a = AS[9];
    for (let i = 0; i < N; i++) yt[i] = y[i] + h * (a[0] * k0[i] + a[1] * k3[i] + a[2] * k4[i] + a[3] * k5[i] + a[4] * k6[i] + a[5] * k7[i] + a[6] * k8[i]);
    this.acc(yt, k9, t + CS[9] * h);
    a = AS[10];
    for (let i = 0; i < N; i++) yt[i] = y[i] + h * (a[0] * k0[i] + a[1] * k3[i] + a[2] * k4[i] + a[3] * k5[i] + a[4] * k6[i] + a[5] * k7[i] + a[6] * k8[i] + a[7] * k9[i]);
    this.acc(yt, k10, t + CS[10] * h);
    a = AS[11];
    for (let i = 0; i < N; i++) yt[i] = y[i] + h * (a[0] * k0[i] + a[1] * k3[i] + a[2] * k4[i] + a[3] * k5[i] + a[4] * k6[i] + a[5] * k7[i] + a[6] * k8[i] + a[7] * k9[i] + a[8] * k10[i]);
    this.acc(yt, k11, t + CS[11] * h);
    for (let i = 0; i < N; i++) y1[i] = y[i] + h * (BS[0] * k0[i] + BS[1] * k5[i] + BS[2] * k6[i] + BS[3] * k7[i] + BS[4] * k8[i] + BS[5] * k9[i] + BS[6] * k10[i] + BS[7] * k11[i]);
    // error, measured against the distance to the nearest body and the speed gravity gives over that distance
    let e5 = 0, e3 = 0;
    for (let o = 0, b = 0; o < N; o += 6, b++) {
      const d = this.near[b], g = sqrt(k0[o + 3] * k0[o + 3] + k0[o + 4] * k0[o + 4] + k0[o + 5] * k0[o + 5]);
      const sx = 1 / (TOL * d), sv = 1 / (TOL * (sqrt(g * d) + 1e-8));
      for (let i = o; i < o + 6; i++) {
        const w = i < o + 3 ? sx : sv;
        const a5 = w * (E5[0] * k0[i] + E5[1] * k5[i] + E5[2] * k6[i] + E5[3] * k7[i] + E5[4] * k8[i] + E5[5] * k9[i] + E5[6] * k10[i] + E5[7] * k11[i]);
        const a3 = w * (E3[0] * k0[i] + E3[1] * k5[i] + E3[2] * k6[i] + E3[3] * k7[i] + E3[4] * k8[i] + E3[5] * k9[i] + E3[6] * k10[i] + E3[7] * k11[i]);
        e5 = max(e5, a5, -a5); e3 = max(e3, a3, -a3);
        if (a5 !== a5) return NaN;
      }
    }
    return e5 === 0 && e3 === 0 ? 0 : (h * e5 * e5) / sqrt(e5 * e5 + 0.01 * e3 * e3);
  }

  private step(limit: number): Hit | null {
    const n = this.n, y = this.y;
    const room = this.shade.length ? min(limit, this.news()) : limit;
    if (!this.fresh) { this.acc(y, this.K[0], this.t); this.fresh = true; }
    for (let i = 0; i < n; i++) this.near[i] = Infinity;
    for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) {
      const p = 6 * i, q = 6 * j;
      const d = sqrt((y[p] - y[q]) ** 2 + (y[p + 1] - y[q + 1]) ** 2 + (y[p + 2] - y[q + 2]) ** 2);
      if (d < this.near[i]) this.near[i] = d;
      if (d < this.near[j]) this.near[j] = d;
    }
    for (let i = 0; i < n; i++) if (this.near[i] === Infinity) this.near[i] = 1;
    let h = min(this.h, room), hit: Hit | null = null;
    const floor = max(abs(this.t), 1e-9) * 4e-16;
    for (let k = 0; ; k++) {
      const e = this.take(h);
      if (e <= 1 || h <= floor || k > 60) {
        const next = h * min(6, max(0.33, 0.9 * (e || 1e-20) ** -0.125));
        this.h = h < this.h ? max(this.h, next) : next;
        if (k > 0) this.h = next;
        break;
      }
      this.cost.rejected++;
      h *= Number.isFinite(e) ? max(0.1, 0.9 * e ** -0.125) : 0.1;
      this.h = h;
    }
    this.acc(this.y1, this.K[12], this.t + h);
    const found = this.search(h);
    if (found) {
      h = found.h;
      hit = found.pair;
      this.take(h);
      this.acc(this.y1, this.K[12], this.t + h);
    }
    [this.y, this.y1] = [this.y1, this.y];
    [this.K[0], this.K[12]] = [this.K[12], this.K[0]];
    this.t += h;
    this.cost.steps++;
    return hit;
  }

  /** First touch during the step just tried, found on the smooth curve between its two ends. */
  private search(h: number): { h: number; pair: Hit } | null {
    const n = this.n, a = this.y, b = this.y1, A0 = this.K[0], A1 = this.K[12];
    let best = h, pair: Hit | null = null;
    for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) {
      const p = 6 * i, q = 6 * j, D = this.meet[i * n + j];
      const x0 = a[q] - a[p], y0 = a[q + 1] - a[p + 1], z0 = a[q + 2] - a[p + 2];
      const x1 = b[q] - b[p], y1 = b[q + 1] - b[p + 1], z1 = b[q + 2] - b[p + 2];
      const d0 = sqrt(x0 * x0 + y0 * y0 + z0 * z0), d1 = sqrt(x1 * x1 + y1 * y1 + z1 * z1);
      const v0 = sqrt((A0[q] - A0[p]) ** 2 + (A0[q + 1] - A0[p + 1]) ** 2 + (A0[q + 2] - A0[p + 2]) ** 2);
      const v1 = sqrt((A1[q] - A1[p]) ** 2 + (A1[q + 1] - A1[p + 1]) ** 2 + (A1[q + 2] - A1[p + 2]) ** 2);
      if ((d0 + d1 - 1.6 * max(v0, v1) * h) / 2 > D) continue;
      // near the speed limit the same pull adds less and less speed
      const slow = (Y: Float64Array, o: number): number => capF(Y[o + 3] ** 2 + Y[o + 4] ** 2 + Y[o + 5] ** 2) ** 17;
      const gp0 = slow(a, p), gq0 = slow(a, q), gp1 = slow(b, p), gq1 = slow(b, q);
      const at = (s: number): number => {
        // quintic through position, speed and acceleration at both ends
        const s2 = s * s, s3 = s2 * s, s4 = s3 * s, s5 = s4 * s;
        const H0 = 1 - 10 * s3 + 15 * s4 - 6 * s5, H1 = s - 6 * s3 + 8 * s4 - 3 * s5, H2 = 0.5 * (s2 - 3 * s3 + 3 * s4 - s5);
        const H3 = 10 * s3 - 15 * s4 + 6 * s5, H4 = -4 * s3 + 7 * s4 - 3 * s5, H5 = 0.5 * (s3 - 2 * s4 + s5);
        let d2 = 0;
        for (let c = 0; c < 3; c++) {
          const X = H0 * (a[q + c] - a[p + c]) + H3 * (b[q + c] - b[p + c]) + h * (H1 * (A0[q + c] - A0[p + c]) + H4 * (A1[q + c] - A1[p + c]))
            + h * h * (H2 * (gq0 * A0[q + 3 + c] - gp0 * A0[p + 3 + c]) + H5 * (gq1 * A1[q + 3 + c] - gp1 * A1[p + 3 + c]));
          d2 += X * X;
        }
        return sqrt(d2) - D;
      };
      let prev = 0, hitAt = -1;
      let low = d0 - D, lowS = 0;
      for (let k = 1; k <= 24; k++) {
        const s = k / 24, v = at(s);
        if (v < 0) { hitAt = s; break; }
        if (v < low) { low = v; lowS = s; }
        prev = s;
      }
      if (hitAt < 0 && low < 0.15 * (v0 + v1) * h && lowS > 0) {
        // maybe it dipped below between two looks
        let l = max(0, lowS - 1 / 24), r = min(1, lowS + 1 / 24);
        for (let k = 0; k < 40; k++) { const m1 = l + (r - l) / 3, m2 = r - (r - l) / 3; if (at(m1) < at(m2)) r = m2; else l = m1; }
        if (at(l) < 0) { hitAt = l; prev = max(0, lowS - 1 / 24); }
      }
      if (hitAt < 0) continue;
      let l = prev, r = hitAt;
      for (let k = 0; k < 50; k++) { const m = (l + r) / 2; if (at(m) < 0) r = m; else l = m; }
      if (r * h <= best) { best = max(r * h, h * 1e-9); pair = [i, j]; }
    }
    return pair ? { h: best, pair } : null;
  }

  private lastPull = 0;
  /** Tides: inside its Roche distance a body is drawn out, faster the deeper it is. When it has been drawn out by a
   *  factor of about e^2.5 it is gone. So a quick dive past the limit is survived, and staying inside is not. */
  private pull(): Hit | null {
    const n = this.n, y = this.y, dt = this.t - this.lastPull;
    this.lastPull = this.t;
    if (!(dt > 0)) return null;
    for (let i = 0; i < n; i++) {
      let q = 0, who = -1;
      for (let j = 0; j < n; j++) {
        const D = this.tear[i * n + j];
        if (D === 0) continue;
        const dx = y[6 * i] - y[6 * j], dy = y[6 * i + 1] - y[6 * j + 1], dz = y[6 * i + 2] - y[6 * j + 2], d2 = dx * dx + dy * dy + dz * dz;
        if (d2 < D * D) { const s = (D * D / d2) ** 1.5; if (s > q) { q = s; who = j; } }
      }
      const b = this.bodies[this.ids[i]];
      if (who >= 0) {
        const s = (this.strain.get(b.id) ?? 0) + (dt * this.pulse[i] * sqrt(q - 1)) / (isStar(b.kind) ? 1 : 2.5);
        if (s >= 1) { this.strain.delete(b.id); return [i, who]; }
        this.strain.set(b.id, s);
      } else if (this.strain.size && this.strain.has(b.id)) {
        const s = this.strain.get(b.id)! * exp(-dt * this.pulse[i] * 0.3);
        if (s < 0.01) this.strain.delete(b.id); else this.strain.set(b.id, s);
      }
    }
    return null;
  }

  /** Bodies that already overlap (a giant star put where the planets are). */
  private settle(): void {
    for (let again = true; again;) {
      again = false;
      const B = this.bodies;
      outer: for (let i = 0; i < B.length; i++) for (let j = i + 1; j < B.length; j++) {
        const d = dist(B[i], B[j]), c = this.contact(B[i], B[j]);
        if (d < c * (1 - 1e-6)) {
          const k = this.events.length;
          this.touch(B[i], B[j]);
          if (d < 0.97 * c) for (const e of this.events.slice(k)) if (e.kind === 'swallowed') { delete e.speed; delete e.joules; } // it did not fall: it was inside from the start
          again = true;
          break outer;
        }
      }
    }
    this.lastPull = this.t;
  }

  private leavers(): void {
    const B = this.bodies, G = GM * this.gravity;
    if (this.ghosts.length || B.length < 2) return;
    let M = 0, x: V3 = [0, 0, 0], v: V3 = [0, 0, 0];
    for (const b of B) { M += b.m; x = add(x, b.pos, b.m); v = add(v, b.vel, b.m); }
    for (const b of B) {
      if (this.gone.has(b.id) || b.m > 0.5 * M) continue;
      const rest = M - b.m, cx = add([0, 0, 0], add(x, b.pos, -b.m), 1 / rest), cv = add([0, 0, 0], add(v, b.vel, -b.m), 1 / rest);
      const d = add(b.pos, cx, -1), u = add(b.vel, cv, -1), far = hypot(...d);
      if (far < 60 || d[0] * u[0] + d[1] * u[1] + d[2] * u[2] < 0) continue;
      let e = 0.5 * (u[0] ** 2 + u[1] ** 2 + u[2] ** 2), nearest = Infinity;
      for (const o of B) if (o !== b) { const r = dist(o, b); e -= (G * o.m) / r; if (o.m > b.m) nearest = min(nearest, r); }
      const bound = B.some((o) => o !== b && o.m > b.m && 0.5 * hypot(...add(b.vel, o.vel, -1)) ** 2 < (G * (o.m + b.m)) / dist(o, b)); // still circles something, even if that itself flies off with the rest
      if (e > 0 && nearest > 20 && !bound) {
        this.gone.add(b.id);
        this.events.push({ t: this.t, kind: 'escaped', id: b.id, speed: kms(hypot(...u)) });
      }
    }
  }

  // ---------------------------------------------------------------- meetings

  /** Speed when they meet. At a horizon: what somebody hovering there would measure, always below c. */
  private meetingSpeed(a: Body, b: Body): number {
    const v = relSpeed(a, b);
    const h = a.kind === 'hole' && (b.kind !== 'hole' || a.m >= b.m) ? a : b.kind === 'hole' ? b : null;
    if (!h) return min(v, 0.999999 * C);
    const d = dist(a, b), rh = (a.kind === 'hole' ? this.horizon(a.m) : 0) + (b.kind === 'hole' ? this.horizon(b.m) : 0);
    if (d <= rh) return min(v, 0.999999 * C);
    const w = this.rush || v * uncapF(v * v);
    const E = motion(w) - (GM * this.gravity * (a.m + b.m)) / (d - rh);
    const g = (1 + E / (C * C)) / sqrt(1 - rh / d);
    return g > 1 && w > 0.05 * C ? C * sqrt(1 - 1 / (g * g)) : min(v, 0.999999 * C);
  }

  /** Speed of a pair against each other without the limit, taken before rounding hides it. */
  private rush = 0;
  private hurry([i, j]: Hit): void {
    const y = this.y, p = 6 * i + 3, q = 6 * j + 3;
    this.rush = hypot(y[p] - y[q], y[p + 1] - y[q + 1], y[p + 2] - y[q + 2]);
  }

  private note(kind: WorldEvent['kind'], b: Body, by: Body | undefined, speed?: number, energy?: number): void {
    this.known.set(b.id, { name: b.name, kind: b.kind, m: b.m, r: b.r });
    this.events.push({ t: this.t, kind, id: b.id, ...(by ? { by: by.id } : {}), ...(speed !== undefined ? { speed: kms(speed) } : {}), ...(energy !== undefined ? { joules: energy * JOULES } : {}) });
  }

  private drop(b: Body): void {
    const i = this.bodies.indexOf(b);
    if (i >= 0) this.bodies.splice(i, 1);
    this.strain.delete(b.id);
    for (const g of this.ghosts) g.felt.delete(b.id);
  }

  /** `a` takes in mass m at x with speed v: mass, momentum and centre of mass are kept. */
  private absorb(a: Body, m: number, x: V3, v: V3): void {
    const M = a.m + m;
    if (!(M > 0)) return;
    a.pos = add(a.pos, add(x, a.pos, -1), m / M);
    a.vel = add(a.vel, add(v, a.vel, -1), m / M);
    a.m = M;
    if (a.kind === 'hole') a.r = this.horizon(M);
  }

  private swallow(a: Body, b: Body): void {
    const v = this.meetingSpeed(a, b), mu = (a.m * b.m) / (a.m + b.m), be = v / C;
    const E = be > 0.1 ? (1 / sqrt(1 - min(be * be, 1 - 1e-12)) - 1) * mu * C * C : 0.5 * mu * v * v;
    this.note('swallowed', b, a, v, E);
    a.feeding = a.kind === 'hole' ? 1 : min(1, (a.feeding ?? 0) + 0.3 + (20 * b.m) / a.m);
    this.drop(b);
    this.absorb(a, b.m, b.pos, b.vel);
  }

  private touch(a: Body, b: Body): void {
    if (b.m > a.m) [a, b] = [b, a];
    const G = GM * this.gravity;
    if (a.kind === 'hole' || b.kind === 'hole') {
      const h = a.kind === 'hole' ? a : b, o = h === a ? b : a;
      if (o.kind === 'hole' || h.r >= 0.3 * o.r) return this.swallow(h, o);
      if (isStar(o.kind) && h.m < 0.01 * o.m) return this.swallow(o, h); // sinks to the middle; eating the star takes millions of years
      if (h.m < 0.1 * o.m) return this.swallow(h, o);
      return this.shred(o, h);
    }
    const v = relSpeed(a, b), E = (0.5 * v * v * a.m * b.m) / (a.m + b.m), U = binding(a, G) + binding(b, G);
    if (isStar(a.kind) !== isStar(b.kind)) {
      const s = isStar(a.kind) ? a : b, o = s === a ? b : a;
      if (s.r < o.r) return this.shred(o, s);
      return this.swallow(s, o);
    }
    const bomb = a.kind === 'whitedwarf' && b.kind === 'whitedwarf' && a.m + b.m > 1.44; // carbon burns at once: type Ia
    if (E > U || bomb) {
      // both fly apart, with the energy that is left over after pulling them to pieces (type Ia: about 1.2e44 J)
      const left = sqrt((2 * max(E - U, bomb ? 1.2e44 / JOULES : 0)) / (a.m + b.m));
      const M = a.m + b.m, x = add(a.pos, add(b.pos, a.pos, -1), b.m / M), vel = add(a.vel, add(b.vel, a.vel, -1), b.m / M);
      this.note('shredded', b, a, v, E);
      this.note('shredded', a, b, v, E);
      this.drop(a); this.drop(b);
      for (const o of [a, b]) this.scatter(o, this.crumbs(0.4), x, vel, left, null);
      return;
    }
    this.note('collided', b, a, v, E);
    const M = a.m + b.m, lost = min(0.5, (0.5 * E) / U); // Leinhardt and Stewart 2012: loss grows in step with the energy, half at break-up
    const from = add(b.pos, a.pos, -1), dir = add([0, 0, 0], from, 1 / (hypot(...from) || 1));
    const r = isStar(a.kind) ? a.r * (M / a.m) ** 0.8 : cbrt(a.r ** 3 + b.r ** 3);
    const at = add(a.pos, dir, a.r);
    const oldM = a.m, oldR = a.r;
    this.drop(b);
    this.absorb(a, b.m, b.pos, b.vel);
    a.r = r;
    if (isStar(a.kind)) {
      if (a.kind === 'neutron' && a.m > 2.2) { a.kind = 'hole'; a.r = this.horizon(a.m); a.T = 0; a.L = 0; a.feeding = 1; } else if (a.kind === 'whitedwarf') a.r = oldR * cbrt(oldM / a.m);
      else { a.L = (a.L ?? oldM ** 3.5) * (M / oldM) ** 3.5; a.T = 5772 * (a.L / (a.r / SUN_R) ** 2) ** 0.25; }
      a.feeding = 1;
    } else if (a.m < 3e-5) { // up to 10 Earths: heavier ones are gas and have no rock to melt
      // 5 MJ melts a kilogram of rock; the outer 3 percent of the planet makes the surface
      a.molten = min(1, (a.molten ?? 0) + E * JOULES / (0.03 * a.m * SUN_KG * 5e6));
    }
    if (a.kind !== 'hole') this.splash(a, b.color, at, dir, lost * M);
  }

  /** b comes apart near `by`. The part that is bound to `by` counts as its mass from now on, so that far away the pull is right. */
  private shred(b: Body, by: Body): void {
    this.note('shredded', b, by, this.meetingSpeed(b, by), binding(b, GM * this.gravity));
    this.drop(b);
    this.scatter(b, this.crumbs(0.6), b.pos, b.vel, 0, by);
    if (by.kind === 'hole') by.feeding = max(by.feeding ?? 0, 0.5);
  }

  private rnd(): number {
    this.seed = (this.seed + 0x6d2b79f5) | 0;
    let t = Math.imul(this.seed ^ (this.seed >>> 15), 1 | this.seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  /** Makes room for a part of the capacity, thinning out what is there when it is full. */
  private crumbs(part: number): number {
    const want = Math.floor(this.capacity * part);
    while (this.capacity - this.debris.n < want) this.kill(Math.floor(this.rnd() * this.debris.n));
    return want;
  }

  private kill(i: number): void {
    const d = this.debris, l = --d.n;
    if (i === l) return;
    d.pos.copyWithin(3 * i, 3 * l, 3 * l + 3); d.vel.copyWithin(3 * i, 3 * l, 3 * l + 3); d.color.copyWithin(3 * i, 3 * l, 3 * l + 3);
    d.heat[i] = d.heat[l]; this.share[i] = this.share[l];
  }

  private put(x: V3, v: V3, heat: number, color: V3, share: number): void {
    const d = this.debris;
    if (d.n >= this.capacity) return;
    const i = d.n++, k = 0.7 + 0.6 * this.rnd();
    d.pos.set(x, 3 * i); d.vel.set(v, 3 * i);
    d.color.set([color[0] * k, color[1] * k, color[2] * k], 3 * i);
    d.heat[i] = heat; this.share[i] = share;
  }

  private ball(): V3 {
    for (;;) {
      const p: V3 = [2 * this.rnd() - 1, 2 * this.rnd() - 1, 2 * this.rnd() - 1];
      if (p[0] ** 2 + p[1] ** 2 + p[2] ** 2 <= 1) return p;
    }
  }

  private scatter(b: Body, n: number, about: V3, vel: V3, burst: number, by: Body | null): void {
    const c = isStar(b.kind) ? ([1, 0.75, 0.5] as V3) : linear(b.color), G = GM * this.gravity;
    const speed = vel;
    let bound = 0, bx: V3 = [0, 0, 0], bv: V3 = [0, 0, 0];
    for (let i = 0; i < n; i++) {
      const p = this.ball(), x = add(b.pos, p, b.r);
      let v = speed;
      if (burst > 0) { const o = add(x, about, -1), l = hypot(...o) || 1; v = add(speed, o, (burst * (0.5 + this.rnd())) / l); }
      let mine = b.m / n;
      if (by) {
        const d = hypot(x[0] - by.pos[0], x[1] - by.pos[1], x[2] - by.pos[2]);
        const u2 = (v[0] - by.vel[0]) ** 2 + (v[1] - by.vel[1]) ** 2 + (v[2] - by.vel[2]) ** 2;
        if (0.5 * u2 - (G * by.m) / d < 0) { bound += mine; bx = add(bx, x, mine); bv = add(bv, v, mine); mine = 0; }
      }
      this.put(x, v, isStar(b.kind) ? 1 : burst > 0 ? 1 : 0.6, c, mine);
    }
    if (by && bound > 0) this.absorb(by, bound, add([0, 0, 0], bx, 1 / bound), add([0, 0, 0], bv, 1 / bound));
  }

  /** Rock thrown up by an impact: most falls back, some stays in orbit, some leaves. */
  private splash(a: Body, color: string, at: V3, dir: V3, m: number): void {
    const n = this.crumbs(min(0.4, 0.08 + (4 * m) / a.m)), c = linear(color), c2 = linear(a.color);
    const esc = sqrt((2 * GM * this.gravity * a.m) / a.r);
    a.m -= m;
    for (let i = 0; i < n; i++) {
      let p = this.ball();
      const up = p[0] * dir[0] + p[1] * dir[1] + p[2] * dir[2];
      if (up < 0) p = add(p, dir, -2 * up);
      const l = hypot(...p) || 1, s = esc * min(2.5, 0.62 * (1 - this.rnd()) ** (-1 / 3)); // few fast ones, many slow ones
      const x = add(add(at, p, 0.35 * a.r), dir, 0.05 * a.r);
      const aim = add(add([0, 0, 0], p, 1 / l), dir, 0.5), k = hypot(...aim);
      this.put(x, add(a.vel, aim, s / k), 1, this.rnd() < 0.5 ? c : c2, m / n);
    }
  }

  // ---------------------------------------------------------------- loose rock

  /** Every crumb rides a Kepler orbit round the body that rules it, and is nudged by the others (kick, drift, kick).
   *  Crumbs do not pull on anything. Close to a planet or a hole they bump into each other: that takes out up-and-down
   *  and in-and-out motion and keeps the turning, so that a cloud settles into a flat ring. */
  private fed = false;
  private moveDebris(dt: number, before: Float64Array): void {
    this.fed = false;
    const c0 = now(), D = this.debris, B = this.bodies, nb = B.length, G = GM * this.gravity, count = D.n;
    if (!nb) { for (let i = 0; i < 3 * D.n; i++) D.pos[i] += D.vel[i] * dt; return; }
    const P0 = before, P1 = this.snapshot();
    if (P0.length !== P1.length) return;
    const pos = D.pos, vel = D.vel, hot = D.heat;
    const mu = Float64Array.from(B, (b) => G * b.m), w = Float64Array.from(B, (b) => b.m ** -0.8), size2 = Float64Array.from(B, (b) => b.r * b.r);
    const top = max(...B.map((b) => b.m));
    // who matters as a nudge: round a planet, the few that raise real tides there; round the star, all planets
    const list = B.map((p, i) => {
      const tide = B.map((o, j) => (j === i ? 0 : o.m / dist(o, p) ** 3)), most = max(...tide);
      return Int32Array.from(B.map((_, j) => j).filter((j) => j !== i && (p.m < 0.1 * top ? tide[j] > 1e-3 * most : B[j].m > 1e-7 * top)));
    });
    const pulls = (P: Float64Array): Float64Array => {
      const I = new Float64Array(3 * nb);
      for (let p = 0; p < nb; p++) for (const j of list[p]) {
        const dx = P[6 * j] - P[6 * p], dy = P[6 * j + 1] - P[6 * p + 1], dz = P[6 * j + 2] - P[6 * p + 2];
        const k = mu[j] / (dx * dx + dy * dy + dz * dz) ** 1.5;
        I[3 * p] += k * dx; I[3 * p + 1] += k * dy; I[3 * p + 2] += k * dz;
      }
      return I;
    };
    const I0 = pulls(P0), I1 = pulls(P1);
    const isH = B.map((b) => b.kind === 'hole');
    const ring = B.map((b) => 3 * rubbleRoche(b.m));
    const eat = B.map((b, i) => (isH[i] ? max(4 * b.r, 0.01 * rubbleRoche(b.m)) : b.r)); // Newton's closest point 4 r_s = no way back
    const WARM = (800 / 278.3) ** 2, glow = Float64Array.from(B, (b) => sqrt(b.L ?? 0) / WARM); // closer than this to a star, rock glows
    const axes = B.map((b) => this.axis.get(b.id));
    const spin = new Float64Array(3 * nb), landed = new Float64Array(nb), landedN = new Float64Array(nb), lx = new Float64Array(3 * nb);
    const s = new Float64Array(6), cool = exp(-dt / 0.02);
    const kick = (p: number, P: Float64Array, I: Float64Array, h: number): void => {
      const X = s[0] + P[6 * p], Y = s[1] + P[6 * p + 1], Z = s[2] + P[6 * p + 2];
      let ax = -I[3 * p], ay = -I[3 * p + 1], az = -I[3 * p + 2];
      const L = list[p];
      for (let q = 0; q < L.length; q++) {
        const j = L[q], o = 6 * j, dx = P[o] - X, dy = P[o + 1] - Y, dz = P[o + 2] - Z, r2 = dx * dx + dy * dy + dz * dz + size2[j];
        const k = mu[j] / (r2 * sqrt(r2));
        ax += k * dx; ay += k * dy; az += k * dz;
      }
      s[3] += ax * h; s[4] += ay * h; s[5] += az * h;
    };
    for (let i = D.n - 1; i >= 0; i--) {
      const o = 3 * i, X = pos[o], Y = pos[o + 1], Z = pos[o + 2];
      let p = 0, best = Infinity;
      for (let j = 0, k = 0; j < nb; j++, k += 6) { const dx = P0[k] - X, dy = P0[k + 1] - Y, dz = P0[k + 2] - Z, q = (dx * dx + dy * dy + dz * dz) * w[j]; if (q < best) { best = q; p = j; } }
      const b6 = 6 * p, m = mu[p];
      s[0] = X - P0[b6]; s[1] = Y - P0[b6 + 1]; s[2] = Z - P0[b6 + 2];
      s[3] = vel[o] - P0[b6 + 3]; s[4] = vel[o + 1] - P0[b6 + 4]; s[5] = vel[o + 2] - P0[b6 + 5];
      let r = sqrt(s[0] * s[0] + s[1] * s[1] + s[2] * s[2]);
      const local = TAU * sqrt((r * r * r) / m); // time of one turn here
      const soft = 0.5 * dt * min(1, (0.2 * local) / dt); // many turns in one step: the nudges average out
      kick(p, P0, I0, soft);
      const eta0 = s[0] * s[3] + s[1] * s[4] + s[2] * s[5];
      const hx = s[1] * s[5] - s[2] * s[4], hy = s[2] * s[3] - s[0] * s[5], hz = s[0] * s[4] - s[1] * s[3], h2 = hx * hx + hy * hy + hz * hz;
      const beta = drift(s, 0, m, dt);
      r = sqrt(s[0] * s[0] + s[1] * s[1] + s[2] * s[2]);
      const sl = h2 / m, q = sl / (1 + sqrt(max(0, 1 - (sl * beta) / m))); // closest point of the orbit
      if (q < eat[p] && (r < eat[p] || (eta0 < 0 && s[0] * s[3] + s[1] * s[4] + s[2] * s[5] > 0) || (beta > 0 && dt > (TAU * m) / (beta * sqrt(beta))))) {
        landed[p] += this.share[i]; landedN[p]++;
        for (let c = 0; c < 3; c++) lx[3 * p + c] += this.share[i] * D.vel[o + c];
        this.kill(i);
        continue;
      }
      if (r > 5000 && beta < 0) { this.kill(i); continue; }
      kick(p, P1, I1, soft);
      let heat = hot[i] * cool;
      const close = ring[p] / r;
      if (beta > 0 && close > 0.1) {
        spin[3 * p] += hx; spin[3 * p + 1] += hy; spin[3 * p + 2] += hz;
        const ax = axes[p], e = 1 - exp((-dt * min(1, close * close * close)) / (20 * local));
        if (ax && e > 1e-5) {
          const z = s[0] * ax[0] + s[1] * ax[1] + s[2] * ax[2], vz = s[3] * ax[0] + s[4] * ax[1] + s[5] * ax[2];
          for (let c = 0; c < 3; c++) { s[c] -= e * z * ax[c]; s[3 + c] -= e * vz * ax[c]; }
          const rr = s[0] * s[0] + s[1] * s[1] + s[2] * s[2], vr = (e * (s[0] * s[3] + s[1] * s[4] + s[2] * s[5])) / rr;
          s[3] -= vr * s[0]; s[4] -= vr * s[1]; s[5] -= vr * s[2];
          if (isH[p]) { const g = 1 - min(0.02, dt / (600 * local)); s[3] *= g; s[4] *= g; s[5] *= g; } // friction in a disc feeds the hole
        }
        if (isH[p]) heat = max(heat, min(1, 0.25 * close));
      }
      if (glow[p] > r) heat = max(heat, min(1, (278.3 * sqrt(glow[p] * WARM / r) - 800) / 2500)); // warmed by the star, glows above 800 K
      hot[i] = heat;
      pos[o] = s[0] + P1[b6]; pos[o + 1] = s[1] + P1[b6 + 1]; pos[o + 2] = s[2] + P1[b6 + 2];
      vel[o] = s[3] + P1[b6 + 3]; vel[o + 1] = s[4] + P1[b6 + 4]; vel[o + 2] = s[5] + P1[b6 + 5];
    }
    for (let p = 0; p < nb; p++) {
      const l = hypot(spin[3 * p], spin[3 * p + 1], spin[3 * p + 2]);
      if (l > 0) this.axis.set(B[p].id, [spin[3 * p] / l, spin[3 * p + 1] / l, spin[3 * p + 2] / l]);
      if (!landedN[p]) continue;
      const b = B[p];
      if (landed[p] > 0) this.fed = true;
      if (landed[p] > 0) this.absorb(b, landed[p], b.pos, [lx[3 * p] / landed[p], lx[3 * p + 1] / landed[p], lx[3 * p + 2] / landed[p]]);
      if (isH[p] || isStar(b.kind)) b.feeding = min(1, (b.feeding ?? 0) + landedN[p] / 300);
    }
    const ms = now() - c0;
    this.cost.debrisMs += ms;
    if (count > 200) this.perCrumb += 0.2 * (ms / count - this.perCrumb);
  }
}

// ------------------------------------------------------------------------------------------ the star's mass, live

/** The star of this world: the Sun if it is there, else the heaviest star, else the heaviest thing. */
export function mainStar(world: World): Body | undefined {
  const heavy = (l: Body[]): Body | undefined => l.reduce<Body | undefined>((a, b) => (!a || b.m > a.m ? b : a), undefined);
  return world.body('sun') ?? heavy(world.bodies);
}

export const kindOf = (s: StarState): Kind => (s.phase === 'whitedwarf' || s.phase === 'neutron' || s.phase === 'hole' ? s.phase : 'star');

/** Gives the star another mass from this moment on, with the size and light of `state`. Nothing else is touched. */
export function setStarMass(world: World, suns: number, state: StarState): void {
  const s = mainStar(world);
  if (!s) return;
  s.m = suns;
  s.kind = kindOf(state);
  s.r = s.kind === 'hole' ? world.horizon(suns) : state.R * SUN_R;
  s.T = state.T;
  s.L = state.L;
}

// ------------------------------------------------------------------------------------------ Life: orbits as a function of age

export interface LifeOrbit { id: string; a: number; swallowedAt?: number; freedAt?: number }
export interface Life { at(age: number): LifeOrbit[]; bodiesAt(age: number, phaseYears: number): Body[] }

/** Orbits over the whole life of a star, as a pure function of its age.
 *  `start` is the system at age `nowAge`; planets keep those distances at that age whatever the star of `track` weighs.
 *  (If the star is already dead at nowAge, `start` is taken as the system at birth.)
 *  Slow mass loss widens an orbit (a x M stays the same) and leaves its shape. Tides raised on a giant star with a deep
 *  convective shell pull a close planet in (Zahn 1977, as in Schroder and Smith 2008). A supernova takes the mass away in
 *  one moment: from where each planet is then, it gets a new ellipse, or is free when its speed is above escape speed. */
export function lifeOrbits(start: Body[], track: StarTrack, nowAge: number): Life {
  const sun = start.find((b) => b.id === 'sun') ?? start.reduce((a, b) => (b.m > a.m ? b : a));
  const death = track.death, sudden = death.how === 'supernova' || death.how === 'failed';
  const alive = nowAge < death.age;
  const refM = track.at(alive ? nowAge : 0).mass;
  const m1 = death.remnant, m0 = death.before.mass;
  const v0 = (death.speed * YEAR_S) / AU_KM;

  // ages to look at: dense in every stage, denser towards its end, where giants are largest
  const ages: number[] = [];
  for (const st of track.stages) {
    if (st.phase === 'whitedwarf' || st.phase === 'neutron' || st.phase === 'hole' || st.phase === 'gone') continue;
    const to = min(st.to, death.age), L = to - st.from;
    if (!(L > 0)) continue;
    const k = st.phase === 'main' ? 200 : 900;
    for (let i = 0; i < k; i++) ages.push(st.from + L * (1 - (1 - i / k) ** 2.5));
  }
  ages.sort((a, b) => a - b);
  ages.push(death.age * (1 - 1e-12));
  const seen = ages.map((a) => track.at(a));
  const planets = start.filter((b) => b !== sun && !(b.parent && start.some((o) => o.id === b.parent))).sort((a, b) => dist(a, sun) - dist(b, sun));
  const moons = start.filter((b) => b !== sun && !planets.includes(b));

  interface Path {
    b: Body; s: Float64Array; a0: number; e: number; mu: number;
    inner: Body[]; // other stars nearer to the middle: this body goes round the common middle of all of them
    w: number; // their mass, and its own when it is heavy: added to the main star's, Suns
    shrink: Float64Array; // what tides did, 1 = nothing
    swallowedAt?: number; freedAt?: number;
    after?: { s: Float64Array; a: number; free: boolean }; // state just after the explosion
  }
  const paths: Path[] = planets.map((b) => {
    const s = new Float64Array(6);
    const inner = planets.filter((o) => o !== b && o.m > 0.01 * sun.m && dist(o, sun) < dist(b, sun)), near = inner.reduce((q, o) => q + o.m, 0), w = near + (b.m > 0.01 * sun.m ? b.m : 0);
    for (let k = 0; k < 3; k++) for (const o of [sun, ...inner]) { const q = o.m / (sun.m + near); s[k] += (b.pos[k] - o.pos[k]) * q; s[k + 3] += (b.vel[k] - o.vel[k]) * q; }
    const mu = GM * (sun.m + near + b.m), r = hypot(s[0], s[1], s[2]);
    const a = 1 / (2 / r - (s[3] ** 2 + s[4] ** 2 + s[5] ** 2) / mu);
    const hx = s[1] * s[5] - s[2] * s[4], hy = s[2] * s[3] - s[0] * s[5], hz = s[0] * s[4] - s[1] * s[3];
    const e = sqrt(max(0, 1 - (hx * hx + hy * hy + hz * hz) / (mu * a)));
    const p: Path = { b, s, a0: a, e, mu, inner, w, shrink: new Float64Array(ages.length).fill(1) };
    let k = 1;
    for (let i = 0; i < ages.length; i++) {
      const st = seen[i], d = ((a * (refM + w)) / (st.mass + w)) * k, R = st.R * SUN_R;
      if (i > 0 && st.phase !== 'main' && st.phase !== 'naked' && st.T < 7000 && ages[i] > (alive ? nowAge : 0)) {
        const env = max(0, st.mass - st.core), q = b.m / st.mass;
        const turn = cbrt((env * 1.989e33 * (st.R * 6.957e10) ** 2) / (st.L * 3.828e33)) / YEAR_S; // years a bubble needs, about 1
        if (turn > 0) {
          // d ln a / dt = -2 x 6 (lambda2 / t_f) (M_env/M) q (1 + q) (R / a)^8, lambda2 = 0.019 alpha^(4/3), alpha = 1.7
          const rate = (12 * 0.0386 * (env / st.mass) * q * (1 + q) * (R / d) ** 8) / turn;
          k *= exp(-min(rate * (ages[i] - ages[i - 1]), 3));
        }
      }
      p.shrink[i] = k;
      if (p.swallowedAt === undefined && R >= ((a * (refM + w)) / (st.mass + w)) * k * (1 - e)) {
        let lo = i ? ages[i - 1] : 0, hi = ages[i];
        const k0 = i ? p.shrink[i - 1] : 1;
        for (let it = 0; it < 50 && i; it++) {
          const mid = (lo + hi) / 2, f = track.at(mid), kk = k0 + ((k - k0) * (mid - ages[i - 1])) / (ages[i] - ages[i - 1]);
          if (f.R * SUN_R >= ((a * (refM + w)) / (f.mass + w)) * kk * (1 - e)) hi = mid; else lo = mid;
        }
        p.swallowedAt = hi;
        p.shrink.fill(k, i);
        break;
      }
    }
    if (sudden && p.swallowedAt === undefined) {
      const at = scaled(p, ((a * (refM + w)) / (m0 + w)) * k, m0), d = hypot(at[0], at[1], at[2]), v2 = at[3] ** 2 + at[4] ** 2 + at[5] ** 2;
      const alpha = m1 + w > 0 ? 2 / d - v2 / (GM * (m1 + w)) : -1;
      const free = !(alpha > 0);
      p.after = { s: at, a: free ? Infinity : 1 / alpha, free };
      if (free) p.freedAt = death.age + (v0 > 0 ? d / v0 : 0); // when the shell of gas has passed it
      else if (death.leaves !== 'nothing' && (1 / alpha) * (1 - sqrt(max(0, 1 - ang2(at) / (GM * (m1 + w)) * alpha))) < track.at(death.age * (1 + 1e-9)).R * SUN_R) p.swallowedAt = death.age;
    }
    return p;
  });

  function ang2(s: Float64Array): number { return (s[1] * s[5] - s[2] * s[4]) ** 2 + (s[2] * s[3] - s[0] * s[5]) ** 2 + (s[0] * s[4] - s[1] * s[3]) ** 2; }
  /** The starting ellipse at size a round mass M, same place on it. */
  function scaled(p: Path, a: number, M: number, phase = 0): Float64Array {
    const s = p.s.slice(), mu0 = p.mu;
    if (phase) drift(s, 0, mu0, phase);
    const k = a / p.a0, v = sqrt((GM * (M + p.w)) / mu0 / k);
    for (let c = 0; c < 3; c++) { s[c] *= k; s[c + 3] *= v; }
    return s;
  }
  const tide = (p: Path, age: number): number => {
    if (age <= ages[0]) return 1;
    let lo = 0, hi = ages.length - 1;
    if (age >= ages[hi]) return p.shrink[hi];
    while (hi - lo > 1) { const m = (lo + hi) >> 1; if (ages[m] <= age) lo = m; else hi = m; }
    return p.shrink[lo] + ((p.shrink[hi] - p.shrink[lo]) * (age - ages[lo])) / (ages[hi] - ages[lo] || 1);
  };
  const size = (p: Path, age: number, M: number): number => {
    if (p.after && age >= death.age) return p.after.free ? hypot(...place(p, age, 0).subarray(0, 3)) : (p.after.a * (m1 + p.w)) / ((M || m1) + p.w);
    return ((p.a0 * (refM + p.w)) / max(M + p.w, 1e-9)) * tide(p, age);
  };
  /** Position and speed relative to the star. */
  function place(p: Path, age: number, phase: number): Float64Array {
    const M = track.at(age).mass;
    if (!p.after || age < death.age) return scaled(p, ((p.a0 * (refM + p.w)) / max(M + p.w, 1e-9)) * tide(p, age), M, phase);
    const s = p.after.s.slice();
    // the gas leaves at 1% of the speed of light: its pull is taken as gone at once, though it passes the planet some days later
    if (p.after.free) drift(s, 0, GM * (m1 + p.w), age - death.age); // true years: once free it does not come round again
    else drift(s, 0, GM * (m1 + p.w), phase);
    return s;
  }

  return {
    at(age) {
      const M = track.at(age).mass;
      const own = new Map<string, LifeOrbit>();
      for (const p of paths) {
        own.set(p.b.id, { id: p.b.id, a: size(p, age, M), ...(p.swallowedAt !== undefined && age >= p.swallowedAt ? { swallowedAt: p.swallowedAt } : {}), ...(p.freedAt !== undefined && age >= p.freedAt ? { freedAt: p.freedAt } : {}) });
      }
      return start.filter((b) => b !== sun).map((b) => {
        const mine = own.get(b.id);
        if (mine) return mine;
        const host = start.find((o) => o.id === b.parent)!, h = own.get(host.id);
        return { ...(h ?? {}), id: b.id, a: dist(b, host) } as LifeOrbit;
      });
    },
    bodiesAt(age, phase) {
      const st = track.at(age), out: Body[] = [];
      const kind = kindOf(st);
      if (st.phase !== 'gone' && st.mass > 0) {
        out.push({ ...sun, kind, m: st.mass, r: kind === 'hole' ? (2 * GM * st.mass) / (C * C) : st.R * SUN_R, T: st.T, L: st.L, pos: [0, 0, 0], vel: [0, 0, 0] });
      }
      for (const p of paths) {
        if (p.swallowedAt !== undefined && age >= p.swallowedAt) continue;
        const s = place(p, age, phase), near = out.filter((o) => p.inner.some((q) => q.id === o.id)), all = (out[0]?.id === sun.id ? st.mass : 0) + near.reduce((q, o) => q + o.m, 0);
        for (const o of near) for (let k = 0; k < 3; k++) { s[k] += (o.pos[k] * o.m) / all; s[k + 3] += (o.vel[k] * o.m) / all; }
        out.push({ ...p.b, pos: [s[0], s[1], s[2]], vel: [s[3], s[4], s[5]] });
      }
      for (const b of moons) {
        const h0 = start.find((o) => o.id === b.parent)!, h = out.find((o) => o.id === b.parent);
        if (!h) continue;
        const s = new Float64Array(6);
        for (let k = 0; k < 3; k++) { s[k] = b.pos[k] - h0.pos[k]; s[k + 3] = b.vel[k] - h0.vel[k]; }
        if (phase) drift(s, 0, GM * (h0.m + b.m), phase);
        out.push({ ...b, pos: [h.pos[0] + s[0], h.pos[1] + s[1], h.pos[2] + s[2]], vel: [h.vel[0] + s[3], h.vel[1] + s[4], h.vel[2] + s[5]] });
      }
      const order = new Map(start.map((b, i) => [b.id, i]));
      out.sort((a, b) => order.get(a.id)! - order.get(b.id)!);
      centre(out);
      return out;
    },
  };
}
