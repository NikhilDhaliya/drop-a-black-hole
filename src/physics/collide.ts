// Galaxies that meet: the Milky Way, Andromeda, the Triangulum galaxy (M33) and the Large Magellanic Cloud from today on, and three famous
// pairs: the Whirlpool (M51), the Antennae and the Cartwheel.
//
// Two steps, as in Toomre & Toomre 1972. (1) The galaxies themselves: each is a halo of dark matter, a disc and a bulge that pull on the others.
// Moving through each other's halos slows them ("dynamical friction", Chandrasekhar 1943), and big ones tear halo off small ones. The strength of
// both was fitted here to published full computer simulations (van der Marel et al. 2012, arXiv 1205.6865; Boylan-Kolchin et al. 2008, 0707.2960).
// (2) Tens of thousands of stars move in the changing pull of all galaxies. They feel everything and pull on nothing.
// Where the galaxies are and how they move is measured: Sawala et al. 2025 (arXiv 2408.00064) for places, masses and errors, and for the sideways
// motion of Andromeda and M33 Wu et al. of December 2026 (arXiv 2612.10982), from the fourth data release of Gaia. A second team reads the same data
// differently (Gaia Collaboration, arXiv 2612.04025): the dial `sideways` is there because of that. Sources, errors, limits: docs/credits-collide.md
//
// HOW TO USE IT
//   import { makeCollision, makeStars, odds } from './collide.ts';
//   const c = makeCollision();                        // { preset: 'local', sideways: 60, mwMass: 1, m31Mass: 1.3, dark: false, measured: 'sawala' ... }
//   c.start, c.end                                    // billions of years the timeline may run over; 0 is today
//   const s = c.at(4.2);                              // s.galaxies[i] = { pos, vel, spin, halo, merged }, s.phase; c.distance('mw', 'm31', 4.2)
//   c.events; c.facts(4.2); c.now(4.2); c.parts       // words, each marked measured, predicted or unknown
//   const f = makeStars(c, { count: 40000 });         // test stars; f.home, f.kind, f.light never change
//   f.bake(8)                                         // spend 8 ms on looking ahead; returns the share done. Call each frame, or use a Worker (below)
//   f.goto(4.2); f.pos                                // Float32Array x, y, z of every star, in thousands of parsecs. Same t, same stars, whatever came before
//   f.nearest(9)                                      // the time closest to 9 that goto() can show at once, for fast dragging
//   odds({ runs: 300 })                               // how often they merge when the measurements are varied within their errors
//
// UNITS. Lengths in kpc (thousands of parsecs; 1 kpc = 3,261.6 light years), speeds in km/s, masses in Suns, times in billions of years from today
// (the famous pairs start before today, at negative times). `local`: x points from the Sun to the middle of the Milky Way, y the way the Sun turns, z to
// galactic north; the origin is the middle of mass of the four. Whirlpool: x right, y up, z to us, as on the sky (`view`). Antennae: the
// orbit lies in x-y. Cartwheel: the disc lies in x-y. For those two `view` is null: where Earth is was not worked out.
//
// ON THE GRAPHICS CARD. c.orbit.P is a Float32Array of 20 numbers for each galaxy for each million years: put it in a texture 5 * galaxies wide (RGBA32F), one row
// for each million years, and use STARS_GLSL: `vec3 starPull(vec3 p, int home, int row)` gives the pull in kpc per million years squared on a star at p (kpc on the
// stage) that was born in galaxy number `home`. Step all stars with v += a/2; x += v; row += 1; v += a/2 (one million years). f.pos0, f.vel0 are the start. The
// same formula in TypeScript is `starPull`; the test compares the two.
//
// IN A WORKER. In the worker file: `import { serve } from './collide.ts'; serve(self)`. Then post { id, make: {...options}, stars: { count } } once and { id, t } for every
// frame; back come { id, ready: true, start, end, home, kind, light } and { id, t, pos, baked } (pos is handed over, not copied). Between requests it looks ahead by itself.
//
// COST (laptop, Node 22, one core, other work running beside it). makeCollision: 0.2 to 0.4 s for `local`, 0.05 s for the pairs; at 4 us, now 6 us, facts 12 us, distance 1 us.
// makeStars with 40,000 stars: 0.1 s. Playing `local` at 100 million years a second takes about a third of one core at 40,000 stars, in lumps of 10 to 40 ms every 8 million
// years: use a Worker or the graphics card. Looking ahead over all 14 billion years: 30 to 60 s for 40,000 stars, the pairs 2 to 6 s; goto() for a moment not played before
// starts at the last kept moment (every 200 million years): 0.1 to 0.5 s, nothing if it is a `nearest` one. Memory: 25 bytes for each star and kept moment, 70 MB in all for
// 40,000 stars and 14 billion years, plus 8 MB for the orbit. odds: 10 ms a run ('ours'), 4 ms ('paper'). sunFate: 2 s for 1,000 stars over 10 billion years.
import type { Fact as PlainFact } from '../types.ts';

const { sqrt, log, exp, log10, min, max, abs, floor, cos, sin, acos, hypot, cbrt, PI } = Math;
export type V3 = [number, number, number];
export type Sure = 'measured' | 'predicted' | 'unknown';
export interface Fact extends PlainFact { sure?: Sure }
export type PresetId = 'local' | 'whirlpool' | 'antennae' | 'cartwheel';

export const KPC_LY = 3261.56; // light years in a kpc: 1 pc = 648000/pi AU (IAU 2012), light year = 9.4607304725808e15 m
const G = 4.30091e-6; // kpc (km/s)^2 / Sun, from GM of the Sun (IAU 2015) and the parsec
const KMS = 977.7922; // km/s in one kpc per million years
const GK = G / KMS / KMS; // kpc^3 / (million years)^2 / Sun
const H0 = 70; // km/s/Mpc, only used to say what "total mass" (M200) means
const clamp = (x: number, a: number, b: number): number => min(b, max(a, x));
const dot = (a: V3, b: V3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (a: V3): V3 => { const l = hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };

/** Random numbers that are the same every time for the same seed (mulberry32). */
function dice(seed: number): { u(): number; g(): number } {
  let s = seed >>> 0;
  const u = (): number => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  return { u, g: () => sqrt(-2 * log(1 - u())) * cos(2 * PI * u()) };
}

// ------------------------------------------------------------------ what is measured
export interface Sky { ra: number; dec: number; mod: [number, number]; pmra: [number, number]; pmdec: [number, number]; los: [number, number] } // degrees; distance modulus; micro-arcseconds a year; km/s; [value, 1 sigma]
/** Sawala et al. 2025, table 1. Mass in 1e10 Suns (M200), c = how packed the halo is. */
export const SKY: Record<'m31' | 'm33' | 'lmc', Sky & { mass: [number, number]; c: [number, number] }> = {
  m31: { ra: 10.6847, dec: 41.269, mod: [24.407, 0.032], pmra: [48.9, 10.5], pmdec: [-36.9, 8.1], los: [-301, 1], mass: [130, 40], c: [10, 2] },
  m33: { ra: 23.4621, dec: 30.6599, mod: [24.67, 0.07], pmra: [31, 19], pmdec: [-29, 16], los: [-179.2, 1.8], mass: [30, 10], c: [10, 2] },
  lmc: { ra: 78.76, dec: -69.19, mod: [18.477, 0.026], pmra: [1910, 20], pmdec: [229, 47], los: [262.2, 3.4], mass: [15, 5], c: [10, 2] },
};
const MW_MASS: [number, number] = [100, 20], MW_C: [number, number] = [10, 2];
const SUN_AT: V3 = [-8.122, 0, 0]; // kpc, GRAVITY 2018 as used by Sawala et al.
const SUN_V: V3 = [12.9, 245.6, 7.78]; // km/s, the Sun's own motion round the Milky Way (same paper)

export type MeasuredId = 'gaia4' | 'gaia4team' | 'sawala' | 'gaia3' | 'hubble';
interface Motion { name: string; year: number; source: string; m31: [number, number, number, number]; m33?: [number, number, number, number]; c31?: [number, number]; published: string }
/** The sideways motion of Andromeda as different teams measured it: [pmra, error, pmdec, error], micro-arcseconds a year. */
export const MOTIONS: Record<MeasuredId, Motion> = {
  gaia4: { name: 'Gaia DR4, Wu and others', year: 2026, source: 'arXiv 2612.10982', m31: [36.57, 2.15, -24.93, 2.29], m33: [54.39, 2.36, 10.19, 2.31], c31: [15, 2.5], published: 'They merge within 10 billion years in 94% of the runs, typically in 5.1 billion years' },
  gaia4team: { name: 'Gaia DR4, the Gaia team', year: 2026, source: 'arXiv 2612.04025', m31: [19, 5, -68, 11], m33: [67, 4, 9, 5], published: 'No odds given; the team itself asks for caution with these numbers' },
  gaia3: { name: 'Gaia DR3, Wu and others', year: 2026, source: 'arXiv 2603.22863', m31: [45.9, 8.1, -20.5, 6.6], m33: [30.6, 5.7, 19, 5.7], c31: [15, 2.5], published: 'They merge within 10 billion years in 90% of the runs, typically in 6.5 billion years' },
  sawala: { name: 'Gaia EDR3, as used by Sawala and others', year: 2025, source: 'arXiv 2408.00064', m31: [48.9, 10.5, -36.9, 8.1], published: 'They merge within 10 billion years in 54% of the runs, typically in 7.6 billion years' },
  hubble: { name: 'Hubble, van der Marel and others', year: 2012, source: 'arXiv 1205.6864', m31: [0, 0, 0, 0], published: 'They merge, typically in 5.9 billion years' },
};
// Hubble 2012 is given as a speed, not as an angle: (66.1, -76.3, 45.1) km/s seen from the middle of the Milky Way.
const HUBBLE_V: V3 = [66.1, -76.3, 45.1], HUBBLE_E: V3 = [26.7, 19, 26.5];

const D2R = PI / 180;
/** Unit vectors on the sky at (ra, dec) in galactic axes: away from us, east, north. J2000 pole of the Milky Way: 192.85948, 27.12825; node 122.93192 degrees. */
function skyAxes(ra: number, dec: number): { out: V3; east: V3; north: V3 } {
  const a = ra * D2R, d = dec * D2R, ap = 192.85948 * D2R, dp = 27.12825 * D2R, ln = 122.93192 * D2R;
  const toGal = (v: V3): V3 => { // turn about the pole, then tilt, then turn to the galactic centre
    const x = cos(ap) * v[0] + sin(ap) * v[1], y = -sin(ap) * v[0] + cos(ap) * v[1], z = v[2];
    const p = cos(dp) * x + sin(dp) * z, q = -sin(dp) * x + cos(dp) * z; // p: along the pole; q: from the pole to the celestial pole; y: 90 degrees on
    return [cos(ln) * q + sin(ln) * y, sin(ln) * q - cos(ln) * y, p];
  };
  return { out: toGal([cos(d) * cos(a), cos(d) * sin(a), sin(d)]), east: toGal([-sin(a), cos(a), 0]), north: toGal([-sin(d) * cos(a), -sin(d) * sin(a), cos(d)]) };
}
const modToKpc = (m: number): number => 10 ** (m / 5 - 2);
/** Place (kpc) and speed (km/s) seen from the middle of the Milky Way. */
function fromSky(ra: number, dec: number, mod: number, pmra: number, pmdec: number, los: number): { pos: V3; vel: V3 } {
  const { out, east, north } = skyAxes(ra, dec), D = modToKpc(mod), k = 4.740470463e-3 * D; // km/s for one micro-arcsecond a year at D kpc
  const pos = [0, 0, 0] as V3, vel = [0, 0, 0] as V3;
  for (let i = 0; i < 3; i++) { pos[i] = SUN_AT[i] + D * out[i]; vel[i] = SUN_V[i] + los * out[i] + k * (pmra * east[i] + pmdec * north[i]); }
  return { pos, vel };
}
/** The axis a disc turns about, from how it looks on the sky: tilt (0 = face on), position angle of the side of the disc nearest to us (degrees, north over east), and which way it turns. */
export function discAxis(ra: number, dec: number, tilt: number, nearSide: number, clockwise: boolean): V3 {
  const { out, east, north } = skyAxes(ra, dec), p = nearSide * D2R, i = tilt * D2R, s = clockwise ? 1 : -1;
  return [0, 1, 2].map((k) => s * (cos(i) * out[k] + sin(i) * (cos(p) * north[k] + sin(p) * east[k]))) as V3;
}

// ------------------------------------------------------------------ galaxies
export interface Galaxy {
  id: string; name: string;
  halo: { m: number; a: number; ball?: boolean }; // dark matter: Hernquist 1990 sphere of mass m; `ball`: Plummer 1911 sphere, as some published models use
  disc: { m: number; a: number; b: number; rd: number; hz: number }; // Miyamoto-Nagai pull (stars and gas); stars laid out with scale length rd, thickness hz
  bulge: { m: number; a: number }; // Hernquist
  spin: V3; pos: V3; vel: V3; // axis of turning (right hand), kpc, km/s
  share: number; // part of the test stars
  hole?: number; // Suns, black hole in the middle
  m200?: number; // Suns inside the radius where the mean density is 200 times the critical one; the "total mass" papers give
}
const mass = (g: Galaxy): number => g.halo.m + g.disc.m + g.bulge.m;
const mc = (c: number): number => log(1 + c) - c / (1 + c);
const r200 = (m: number): number => cbrt((G * m) / (100 * (H0 / 1000) ** 2));
/** Hernquist length for a halo of mass m and packing c: same density in the middle and same mass inside r200 as the NFW halo (van der Marel et al. 2012, III, section 2.2). */
export const haloSize = (m: number, c: number): number => 1 / (c / (r200(m) * sqrt(2 * mc(c))) - 1 / r200(m));
/** A "total mass" is M200: what lies inside r200. The halo goes on outside, so its whole mass is larger by this factor. */
const whole200 = (m: number, a: number): number => ((r200(m) + a) / r200(m)) ** 2;
const DISC_A = 1.1; // one Miyamoto-Nagai disc with a + b = 1.1 scale lengths is within 13% in speed of a thin exponential disc everywhere from 0.5 to 10 lengths

function galaxy(id: string, name: string, o: { total: number; disc: number; rd: number; bulge?: number; ab?: number; size: number; spin: V3; pos?: V3; vel?: V3; share: number; hole?: number }): Galaxy {
  const hz = 0.12 * o.rd, b = 2 * hz;
  return { id, name, halo: { m: max(0, o.total - o.disc - (o.bulge ?? 0)) * whole200(o.total, o.size), a: o.size }, disc: { m: o.disc, a: DISC_A * o.rd - b, b, rd: o.rd, hz }, bulge: { m: o.bulge ?? 0, a: o.ab ?? 0.5 }, spin: unit(o.spin), pos: o.pos ?? [0, 0, 0], vel: o.vel ?? [0, 0, 0], share: o.share, hole: o.hole };
}
/** Speed of a circular orbit in the disc plane at radius R: with everything, and with the visible matter alone. */
export function turning(g: Galaxy, R: number): { all: number; visible: number } {
  const S = g.disc.a + g.disc.b, vis = (g.disc.m * R * R) / (R * R + S * S) ** 1.5 + (g.bulge.m * R) / (R + g.bulge.a) ** 2;
  const h = g.halo.ball ? (g.halo.m * R * R) / (R * R + g.halo.a ** 2) ** 1.5 : (g.halo.m * R) / (R + g.halo.a) ** 2;
  return { all: sqrt(G * (vis + h)), visible: sqrt(G * vis) };
}
/** Halo length so that the disc turns with the measured speed v at radius R, whatever the total mass (M200). */
function fitHalo(g: Galaxy, total: number, R: number, v: number): Galaxy {
  const need = (v * v) / G - turning(g, R).visible ** 2 / G, dark = max(1e9, total - g.disc.m - g.bulge.m); // need = m R / (R + a)^2
  for (let k = 0; k < 30; k++) { g.halo.m = dark * whole200(total, g.halo.a); g.halo.a = max(4, sqrt((g.halo.m * R) / need) - R); }
  return g;
}

export interface Options {
  preset?: PresetId;
  sideways?: number; // km/s: how fast Andromeda moves across, not towards us. Default: what `measured` gives (15 km/s; the paper's middle value, with errors, is 19 +- 8)
  mwMass?: number; // total mass of the Milky Way in 1e12 Suns (measured 1.0 +- 0.2)
  m31Mass?: number; // Andromeda (1.3 +- 0.4)
  dark?: boolean; // false: only stars and gas, no dark matter. Default true
  measured?: MeasuredId; // whose measurement of the sideways motion
  end?: number; // billions of years, up to 14
  galaxies?: Galaxy[]; // your own instead of the preset's, for tests
}

/** The numbers each disc must reproduce: [radius kpc, km/s]. */
const MW_V: [number, number] = [8.122, 229], M31_V: [number, number] = [25, 226], M33_V: [number, number] = [10, 120], LMC_V: [number, number] = [8.7, 91.7];

function localGalaxies(o: Options, draw?: { dice: ReturnType<typeof dice> }): Galaxy[] {
  const M = MOTIONS[o.measured ?? 'gaia4'];
  const d = draw?.dice, pick = (v: number, e: number): number => { if (!d) return v; let g = d.g(); while (abs(g) > 2) g = d.g(); return v + e * g; };
  const make = (id: 'm31' | 'm33' | 'lmc', pm?: [number, number, number, number]): { pos: V3; vel: V3 } => {
    const s = SKY[id], p = pm ?? [...s.pmra, ...s.pmdec];
    return fromSky(s.ra, s.dec, pick(...s.mod), pick(p[0], p[1]), pick(p[2], p[3]), pick(...s.los));
  };
  const a = make('m31', o.measured === 'hubble' ? undefined : M.m31), t = make('m33', M.m33), l = make('lmc');
  if (o.measured === 'hubble') a.vel = [0, 1, 2].map((i) => pick(HUBBLE_V[i], HUBBLE_E[i])) as V3;
  if (o.sideways !== undefined && Number.isFinite(o.sideways)) { // keep the measured direction and the speed towards us, change the sideways speed
    const u = unit(a.pos), r = dot(a.vel, u), side = unit([0, 1, 2].map((i) => a.vel[i] - r * u[i]) as V3);
    a.vel = [0, 1, 2].map((i) => r * u[i] + (o.sideways as number) * side[i]) as V3;
  }
  const m = (dial: number | undefined, v: [number, number]): number => (dial !== undefined && Number.isFinite(dial) ? pick(max(dial, 0.1) * 100, v[1]) : pick(...v)) * 1e10; // lighter than their own stars and gas they cannot be
  const T = [m(o.mwMass, MW_MASS), m(o.m31Mass, SKY.m31.mass), m(undefined, SKY.m33.mass), m(undefined, SKY.lmc.mass)];
  const gs = [
    galaxy('mw', 'Milky Way', { total: T[0], disc: 5.7e10, rd: 2.6, bulge: 9.2e9, ab: 0.5, size: 30, spin: [0, 0, -1], share: 0.4, hole: 4.3e6 }),
    galaxy('m31', 'Andromeda', { total: T[1], disc: 9.5e10, rd: 5.1, bulge: 3.2e10, ab: 1.1, size: 40, spin: discAxis(SKY.m31.ra, SKY.m31.dec, 77.5, 307.5, false), ...a, share: 0.42, hole: 1.4e8 }),
    galaxy('m33', 'Triangulum (M33)', { total: T[2], disc: 7.2e9, rd: 1.8, size: 20, spin: discAxis(SKY.m33.ra, SKY.m33.dec, 54, 293, true), ...t, share: 0.1 }),
    galaxy('lmc', 'Large Magellanic Cloud', { total: T[3], disc: 3.2e9, rd: 1.5, size: 15, spin: discAxis(SKY.lmc.ra, SKY.lmc.dec, 34, 49, true), ...l, share: 0.08 }),
  ];
  gs[0].disc.hz = 0.3; gs[0].disc.b = 0.6; gs[0].disc.a = DISC_A * 2.6 - 0.6; // measured thickness of the Milky Way's thin disc
  [MW_V, M31_V, M33_V, LMC_V].forEach((q, i) => fitHalo(gs[i], T[i], ...q));
  gs.forEach((g, i) => { g.m200 = T[i]; });
  return gs;
}

interface Preset { title: string; start: number; end: number; hit: number; friction: number; galaxies(o: Options): Galaxy[]; view: { right: V3; up: V3; toEarth: V3 } | null; about: string; source: string }
const rotX = (v: V3, d: number): V3 => [v[0], v[1] * cos(d * D2R) - v[2] * sin(d * D2R), v[1] * sin(d * D2R) + v[2] * cos(d * D2R)];
const rotY = (v: V3, d: number): V3 => [v[0] * cos(d * D2R) + v[2] * sin(d * D2R), v[1], -v[0] * sin(d * D2R) + v[2] * cos(d * D2R)];
const rotZ = (v: V3, d: number): V3 => [v[0] * cos(d * D2R) - v[1] * sin(d * D2R), v[0] * sin(d * D2R) + v[1] * cos(d * D2R), v[2]];
/** Axis of a disc tilted by i against the plane of the orbit, w degrees from its node to the closest point (Toomre & Toomre 1972). Closest point on +x, orbit turning about +z. */
const tilted = (i: number, w: number): V3 => rotZ(rotX([0, 0, 1], i), -w);
/** Two galaxies on an orbit with zero energy (parabola) with closest distance rp for all mass in the middle, `away` kpc apart and coming in. */
function parabola(M: number, rp: number, away: number): { pos: V3; vel: V3 } {
  const c = (2 * rp) / away - 1, f = -acos(clamp(c, -1, 1)), k = sqrt((G * M) / (2 * rp));
  return { pos: [away * cos(f), away * sin(f), 0], vel: [-k * sin(f), k * (1 + cos(f)), 0] };
}
const halves = (g: Galaxy[], p: { pos: V3; vel: V3 }): Galaxy[] => { g[1].pos = p.pos; g[1].vel = p.vel; return g; };

export const PRESETS: Record<PresetId, Preset> = {
  local: {
    title: 'The Milky Way and Andromeda', start: 0, end: 14, hit: 0, friction: 1, view: null, galaxies: (o) => localGalaxies(o), source: 'arXiv 2408.00064, 2612.10982, 1205.6865',
    about: 'Our galaxy and its large neighbour are 2.5 million light years apart and come closer by about 110 kilometres every second.',
  },
  whirlpool: { // Tress et al. 2020, after Dobbs et al. 2010 and Theis & Spinneker 2003. x to the right (west), y up (north), z to us
    title: 'The Whirlpool and its companion', start: -0.424, end: 1, hit: -0.307, friction: 0.3, source: 'arXiv 1909.10520', view: { right: [1, 0, 0], up: [0, 1, 0], toEarth: [0, 0, 1] },
    about: 'A small galaxy swung past a large one and drew two long arms out of it.',
    galaxies: () => {
      const big = galaxy('m51', 'Whirlpool (M51)', { total: 6.04e11 + 5.3e10 + 5.3e9, disc: 5.3e10, rd: 2.26, bulge: 5.3e9, ab: 0.3, size: 28.7, spin: rotX(rotY([0, 0, 1], 20), 10), share: 0.85 });
      const small: Galaxy = { id: 'n5195', name: 'Companion (NGC 5195)', halo: { m: 3.2e10, a: 3, ball: true }, disc: { m: 0, a: 0.1, b: 1, rd: 1, hz: 0.2 }, bulge: { m: 8e9, a: 0.8 }, spin: [0, 0, 1], pos: [-21.91, -8.44, -4.25], vel: [73.2, -31.2, 188.6], share: 0.15 };
      return [big, small];
    },
  },
  antennae: { // Karl et al. 2010. The plane of the orbit is x-y
    title: 'The Antennae', start: -1.212, end: 1, hit: -0.675, friction: 1.35, source: 'arXiv 1003.0685', view: null, // the paper turns its run by (93, 69, 253.5) degrees to match the sky, but does not say where in the plane its orbit starts
    about: 'Two spiral galaxies met twice. The first pass threw out two tails of stars, each longer than the Milky Way is wide.',
    galaxies: () => {
      const one = (id: string, name: string, rd: number, spin: V3): Galaxy => galaxy(id, name, { total: 5.52e11, disc: 4.1e10, rd, bulge: 1.4e10, ab: rd / 5, size: haloSize(5.52e11, 15), spin, share: 0.5 });
      return halves([one('n4038', 'NGC 4038', 6.28, tilted(60, 30)), one('n4039', 'NGC 4039', 4.12, tilted(60, 60))], parabola(1.104e12, 10.4, 168));
    },
  },
  cartwheel: { // Renaud et al. 2018. The disc lies in x-y, the small one falls down through it
    title: 'The Cartwheel', start: -0.254, end: 0.5, hit: -0.149, friction: 0.3, source: 'arXiv 1709.02826', view: null,
    about: 'A galaxy fell straight through the middle of another one. A ring runs outwards, like the ring from a stone in water.',
    galaxies: () => {
      const big: Galaxy = { id: 'cartwheel', name: 'Cartwheel', halo: { m: 2.44e11, a: 6, ball: true }, disc: { m: 6.4e10, a: 3.4, b: 0.3, rd: 3.75, hz: 0.15 }, bulge: { m: 1.2e10, a: 0.6 }, spin: [0, 0, 1], pos: [0, 0, 0], vel: [0, 0, 0], share: 0.9 };
      const small: Galaxy = { id: 'visitor', name: 'The visitor', halo: { m: 1.5e11, a: 3, ball: true }, disc: { m: 0, a: 0.1, b: 1, rd: 1, hz: 0.2 }, bulge: { m: 1e10, a: 1 }, spin: [0, 0, 1], pos: [-0.71, 13.2, 52.6], vel: [13.6, -94.8, -379.4], share: 0.1 };
      return [big, small];
    },
  },
};

// ------------------------------------------------------------------ the orbit of the galaxies
/** Friction and tearing, fitted to published full simulations; see docs/credits-collide.md for how well they do. */
export const FRICTION = { c: 0.39041, k: 0.35905, xv: 1.05164, pw: 0.21334, strip: 0.25592, kap: 2.9879, sq: 1.87405 };

// Hernquist halo: random speed squared in units of GM/a against x = r/a, from the Jeans equation, as a table in log10 x from -3 to 3.
const SN = 600, SIG = new Float64Array(SN + 1);
{ // inwards integral of rho M / r^2 with fine steps in log r
  const lo = log(1e-3), hi = log(1e3), sub = 8, h = (hi - lo) / (SN * sub);
  const f = (u: number): number => { const y = exp(u); return 1 / (1 + y) ** 5; }; // y * rho(y) * (y^2/(1+y)^2) / y^2 with rho = 1/(y (1+y)^3)
  let s = 0; for (let u = hi; u < hi + 12; u += 0.01) s += 0.01 * f(u + 0.005);
  for (let i = SN; i >= 0; i--) { const x = exp(lo + i * sub * h); SIG[i] = s * x * (1 + x) ** 3; if (i) for (let j = 0; j < sub; j++) s += h * f(lo + (i * sub - j - 0.5) * h); }
}
const spread2 = (x: number): number => { const u = clamp((log10(max(x, 1e-9)) + 3) / 6, 0, 1) * SN, i = min(SN - 1, floor(u)); return SIG[i] + (SIG[i + 1] - SIG[i]) * (u - i); };
function erf(x: number): number { // Numerical Recipes erfcc, error under 1.2e-7
  const t = 1 / (1 + 0.5 * x);
  return 1 - t * exp(-x * x - 1.26551223 + t * (1.00002368 + t * (0.37409196 + t * (0.09678418 + t * (-0.18628806 + t * (0.27886807 + t * (-1.13520398 + t * (1.48851587 + t * (-0.82215223 + t * 0.17087277)))))))));
}
/** erf(X) - 2X/sqrt(pi) exp(-X^2): the part of the halo's particles slower than the visitor. */
const slower = (X: number): number => (X < 0.02 ? (4 * X ** 3) / (3 * sqrt(PI)) : erf(X) - ((2 * X) / sqrt(PI)) * exp(-X * X));

function inside(g: Galaxy, r: number, f: number): number {
  const S2 = (g.disc.a + g.disc.b) ** 2, a = g.halo.a;
  const h = g.halo.ball ? (g.halo.m * f * r ** 3) / (r * r + a * a) ** 1.5 : (g.halo.m * f * r * r) / (r + a * sqrt(f)) ** 2;
  return h + (g.disc.m * r ** 3) / (r * r + S2) ** 1.5 + (g.bulge.m * r * r) / (r + g.bulge.a) ** 2;
}
/** Friction, in kpc per million years squared, on a galaxy of mass mi and size ai that moves with v through the halo and stars of g. */
function drag(g: Galaxy, f: number, mi: number, ai: number, r: number, v: number): number {
  const S = g.disc.a + g.disc.b, a = g.halo.a, sf = sqrt(f), am = a * sf;
  let rho = 0, s2 = 1e-12; if (r > 15 * (a + ai) && g.halo.m > 0) return 0; // too thin to matter
  if (g.halo.m > 0) {
    rho = g.halo.ball ? ((3 * f * g.halo.m) / (4 * PI * a ** 3)) * (1 + (r / a) ** 2) ** -2.5 : (f * g.halo.m * am) / (2 * PI * r * (r + am) ** 3);
    s2 = g.halo.ball ? (GK * g.halo.m * f) / (6 * sqrt(r * r + a * a)) : ((GK * g.halo.m * sf) / a) * spread2(r / am);
  } else s2 = (GK * mass(g)) / (6 * sqrt(r * r + S * S));
  if (g.disc.m > 0) rho += ((3 * g.disc.m) / (4 * PI * S ** 3)) * (1 + (r / S) ** 2) ** -2.5;
  if (g.bulge.m > 0) rho += (g.bulge.m * g.bulge.a) / (2 * PI * r * (r + g.bulge.a) ** 3);
  const X = v / sqrt(2 * s2), F = FRICTION;
  const L = F.c * (X / (1 + X)) ** F.xv * 0.5 * log(1 + (r / (F.k * ai)) ** 2);
  return (4 * PI * GK * GK * mi * rho * L * slower(X)) / (v * v);
}

export const ROW = 20; // numbers for each galaxy and million years: [x y z GMhalo] [axis ahalo] [GMdisc a b GMbulge] [friction xyz abulge] [all pull on the centre xyz, reach]
export interface Orbit {
  n: number; galaxies: Galaxy[]; t0: number; // million years at row 0
  rows: number; P: Float32Array; V: Float32Array; // V: velocity in km/s, 3 for each galaxy and row
  H: Float32Array; // pull of galaxy k on the middle of galaxy h: [row][h][k][3]
  kept: Float32Array; // share of the halo kept (over 1: grew by what it tore off), [row][galaxy]
  into: Int8Array; // which galaxy it has sunk into at the end, or -1
  steps: number;
}
interface RawOrbit { n: number; t: Float64Array; Y: Float64Array; D: Float64Array; W: Float64Array; N: number; rows: number; parent: Int8Array; slips: { i: number; t: number; x: V3; v: V3 }[] }

/** Galaxies as points with extended pulls, friction and tearing. Runge-Kutta 4 with steps that shrink near each other. `coarse`: longer steps for odds. */
function travel(gs: Galaxy[], span: number, o: { hmax?: number; hmin?: number; part?: number; push?: number; until?: (y: Float64Array, t: number) => boolean } = {}): RawOrbit {
  const n = gs.length, N = 7 * n, M = gs.map(mass), F = FRICTION, push = o.push ?? 1, np = n * n;
  const y = new Float64Array(N), parent = new Int8Array(n).fill(-1), slips: RawOrbit['slips'] = [], pairW = new Float64Array(np), work = new Float64Array(np);
  gs.forEach((g, i) => { for (let d = 0; d < 3; d++) { y[6 * i + d] = g.pos[d]; y[6 * i + 3 + d] = g.vel[d] / KMS; } y[6 * n + i] = 1; });
  const grip = new Float64Array(np), less = new Float64Array(np); // what depends only on the ratio of the masses
  for (let i = 0; i < np; i++) { const a = M[floor(i / n)], b = M[i % n], q = min(a, b) / max(a, b); grip[i] = push * (1 + q) ** -F.pw; less[i] = (1 - q) ** F.sq; }
  let sunk = false;
  const root = (i: number): number => { while (parent[i] >= 0) i = parent[i]; return i; };
  const together = (a: Float64Array, from = 3): void => { // galaxies that have sunk into each other move as one: share the momentum
    for (let r = 0; r < n; r++) if (parent[r] < 0) for (let d = from; d < 6; d++) {
      let s = 0, m = 0; for (let i = 0; i < n; i++) if (root(i) === r) { s += M[i] * a[6 * i + d]; m += M[i]; }
      for (let i = 0; i < n; i++) if (root(i) === r) a[6 * i + d] = s / m;
    }
  };
  const deriv = (y: Float64Array, out: Float64Array): void => {
    out.fill(0);
    for (let i = 0; i < n; i++) for (let d = 0; d < 3; d++) out[6 * i + d] = y[6 * i + 3 + d];
    for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) {
      if (root(i) === root(j)) continue;
      const a = 6 * i, b = 6 * j, dx = y[b] - y[a], dy = y[b + 1] - y[a + 1], dz = y[b + 2] - y[a + 2], ux = y[b + 3] - y[a + 3], uy = y[b + 4] - y[a + 4], uz = y[b + 5] - y[a + 5];
      const r = sqrt(dx * dx + dy * dy + dz * dz + 0.01), v = sqrt(ux * ux + uy * uy + uz * uz) + 1e-9;
      const fi = max(1e-3, y[6 * n + i]), fj = max(1e-3, y[6 * n + j]), mi = M[i] + gs[i].halo.m * (fi - 1), mj = M[j] + gs[j].halo.m * (fj - 1);
      const ei = inside(gs[i], r, fi), ej = inside(gs[j], r, fj), A = (GK * (ei + ej)) / (r * r * r);
      const ai = gs[i].halo.m > 0 ? gs[i].halo.a * (gs[i].halo.ball ? 1 : sqrt(fi)) : gs[i].disc.a + gs[i].disc.b, aj = gs[j].halo.m > 0 ? gs[j].halo.a * (gs[j].halo.ball ? 1 : sqrt(fj)) : gs[j].disc.a + gs[j].disc.b;
      const lo = M[i] <= M[j] ? i : j, hi = lo === i ? j : i, q = M[lo] / M[hi];
      const D = (grip[i * n + j] * (drag(gs[j], fj, mi, ai, r, v) + drag(gs[i], fi, mj, aj, r, v))) / v;
      const wi = M[j] / (M[i] + M[j]), wj = 1 - wi, gx = -A * dx - D * ux, gy = -A * dy - D * uy, gz = -A * dz - D * uz; // j seen from i
      out[a + 3] -= gx * wi; out[a + 4] -= gy * wi; out[a + 5] -= gz * wi; out[b + 3] += gx * wj; out[b + 4] += gy * wj; out[b + 5] += gz * wj;
      pairW[i * n + j] = D * v * v;
      if (!gs[lo].halo.ball && gs[lo].halo.m > 0 && gs[hi].halo.m > 0 && q < 1) { // the big one pulls halo off the small one, outside the radius where their pulls balance
        const Mh = hi === i ? ei : ej, f = hi === i ? fj : fi, dens = (F.kap * Mh) / (r * r * r), m = f * gs[lo].halo.m, s = gs[lo].halo.a * sqrt(f), K = m / (dens * s * s * s); let u = K < 0.5 ? K / (1 + 1.4 * K) : cbrt(K) - 0.66 + 0.1 / cbrt(K); for (let k = 0; k < 3; k++) u -= (u * (1 + u) * (1 + u) - K) / ((1 + u) * (1 + 3 * u)); // where the mean density inside is `kap` times that of the big one
        const lost = ((F.strip * sqrt((GK * Mh) / (r * r * r))) / (2 * PI)) * m * (1 - (u / (1 + u)) ** 2) * less[i * n + j];
        if (f > 1e-3) { out[6 * n + lo] -= lost / gs[lo].halo.m; out[6 * n + hi] += lost / gs[hi].halo.m; }
      }
    }
    if (sunk) together(out);
  };
  const k1 = new Float64Array(N), k2 = new Float64Array(N), k3 = new Float64Array(N), k4 = new Float64Array(N), z = new Float64Array(N);
  let cap = 4096, T = new Float64Array(cap), Y = new Float64Array(cap * N), D = new Float64Array(cap * N), W = new Float64Array(cap * np), rows = 0, t = 0;
  const keep = (): void => {
    if (rows === cap) { const grow = (a: Float64Array): Float64Array => { const b = new Float64Array(a.length * 2); b.set(a); return b as Float64Array; }; T = grow(T) as never; Y = grow(Y) as never; D = grow(D) as never; W = grow(W) as never; cap *= 2; }
    T[rows] = t; Y.set(y, rows * N); D.set(k1, rows * N); W.set(work, rows * np); rows++;
  };
  deriv(y, k1); keep();
  while (t < span) {
    let h = min(o.hmax ?? 8, span - t + 1e-9);
    for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) {
      if (root(i) === root(j)) continue;
      const a = 6 * i, b = 6 * j, r2 = (y[b] - y[a]) ** 2 + (y[b + 1] - y[a + 1]) ** 2 + (y[b + 2] - y[a + 2]) ** 2, v2 = (y[b + 3] - y[a + 3]) ** 2 + (y[b + 4] - y[a + 4]) ** 2 + (y[b + 5] - y[a + 5]) ** 2;
      h = min(h, max(o.hmin ?? 0.25, ((o.part ?? 0.06) * sqrt(r2 + 1)) / sqrt(v2 + 1e-12)));
      if (r2 < 400) { // so close to the middle for good that it counts as one
        const r = sqrt(r2 + 0.01), w2 = (GK * (inside(gs[i], r, max(1e-3, y[6 * n + i])) + inside(gs[j], r, max(1e-3, y[6 * n + j])))) / r ** 3;
        if (r2 + v2 / w2 < 1.5 ** 2) {
          const ri = root(i), rj = root(j), big = M[ri] >= M[rj] ? ri : rj, small = big === ri ? rj : ri, was = y.slice(); parent[small] = big; sunk = true; together(y, 0);
          for (let m = 0; m < n; m++) if (root(m) === big) slips.push({ i: m, t, x: [0, 1, 2].map((d) => was[6 * m + d] - y[6 * m + d]) as V3, v: [3, 4, 5].map((d) => was[6 * m + d] - y[6 * m + d]) as V3 });
          deriv(y, k1); keep(); // from here on one body; what is left of their motion dies out in makeOrbit
        }
      }
    }
    for (let i = 0; i < N; i++) z[i] = y[i] + (h / 2) * k1[i]; const w1 = pairW.slice(); deriv(z, k2);
    for (let i = 0; i < N; i++) z[i] = y[i] + (h / 2) * k2[i]; deriv(z, k3);
    for (let i = 0; i < N; i++) z[i] = y[i] + h * k3[i]; deriv(z, k4);
    for (let i = 0; i < N; i++) y[i] += (h / 6) * (k1[i] + 2 * k2[i] + 2 * k3[i] + k4[i]);
    t += h; deriv(y, k1); for (let i = 0; i < np; i++) work[i] += (h / 2) * (w1[i] + pairW[i]); pairW.fill(0);
    keep();
    if (o.until?.(y, t)) break;
  }
  return { n, t: T, Y, D, W, N, rows, parent, slips };
}

/** The acceleration one galaxy gives at (x, y, z) from its middle; adds to out, returns the square of the turning rate there. */
function pull(P: Float32Array, o: number, x: number, y: number, z: number, out: Float64Array): number {
  const r2 = x * x + y * y + z * z + 0.01, r = sqrt(r2), ah = P[o + 7];
  let q = ah < 0 ? P[o + 3] / ((r2 + ah * ah) * sqrt(r2 + ah * ah)) : P[o + 3] / (r * (r + ah) * (r + ah)); // halo
  const ab = P[o + 15], rb = sqrt(r2 + 0.06); q += P[o + 11] / (rb * (rb + ab) * (rb + ab)); // bulge, flat inside 0.26 kpc so that steps of a million years are enough
  const md = P[o + 8]; let w = q;
  if (md > 0) { // disc, Miyamoto & Nagai 1975
    const sx = P[o + 4], sy = P[o + 5], sz = P[o + 6], a = P[o + 9], b = P[o + 10], h = sx * x + sy * y + sz * z, e = sqrt(h * h + b * b), d2 = max(1e-6, r2 - h * h + (a + e) * (a + e)), k = md / (d2 * sqrt(d2)), s = (k * h * a) / e;
    q += k; w += k; out[0] -= s * sx; out[1] -= s * sy; out[2] -= s * sz;
  }
  out[0] -= q * x; out[1] -= q * y; out[2] -= q * z;
  return w;
}

function makeOrbit(gs: Galaxy[], start: number, end: number, push: number): Orbit {
  const n = gs.length, span = Math.round((end - start) * 1000), R = travel(gs, span, { push }), rows = span + 1, N = R.N;
  // middle of mass at rest at the origin
  const M = gs.map(mass), tot = M.reduce((a, b) => a + b, 0), c0 = [0, 0, 0], v0 = [0, 0, 0];
  for (let i = 0; i < n; i++) for (let d = 0; d < 3; d++) { c0[d] += (M[i] * gs[i].pos[d]) / tot; v0[d] += (M[i] * gs[i].vel[d]) / tot / KMS; }
  const P = new Float32Array(rows * n * ROW), V = new Float32Array(rows * n * 3), H = new Float32Array(rows * n * n * 3), kept = new Float32Array(rows * n), into = R.parent.slice() as Int8Array;
  // two galaxies of similar mass heat each other when they merge: energy lost by friction swells halo and disc (energy balance: M1^2/a1 + M2^2/a2 = M^2/a)
  const heat = gs.map(() => null as null | { p: number; W: number; a: number });
  for (let i = 0; i < n; i++) if (R.parent[i] >= 0) {
    const j = R.parent[i], q = M[i] / M[j]; if (q < 0.35 || !gs[i].halo.m || gs[i].halo.ball) continue;
    const p = min(i, j) * n + max(i, j), W = R.W[(R.rows - 1) * n * n + p], mi = gs[i].halo.m, mj = gs[j].halo.m, a = (mi + mj) ** 2 / (mi * mi / gs[i].halo.a + mj * mj / gs[j].halo.a);
    heat[i] = { p, W, a }; heat[j] = { p, W, a };
  }
  const y = new Float64Array(N), g = new Float64Array(3), X = new Float64Array((rows + 2) * n * 3), Y = new Float64Array(X.length); // places, one row more on both sides; Y without the last swings
  const row = (m: number, k: number): number => { // state at m million years between steps k and k + 1; returns the share of the step done
    const h = R.t[k + 1] - R.t[k] || 1, s = clamp((m - R.t[k]) / h, -1, 2), o0 = k * N, o1 = o0 + N, a0 = (1 + 2 * s) * (1 - s) ** 2, b0 = s * (1 - s) ** 2 * h, a1 = s * s * (3 - 2 * s), b1 = s * s * (s - 1) * h;
    for (let i = 0; i < N; i++) y[i] = a0 * R.Y[o0 + i] + b0 * R.D[o0 + i] + a1 * R.Y[o1 + i] + b1 * R.D[o1 + i];
    return clamp(s, 0, 1);
  };
  const at = new Float64Array(n * n).fill(Infinity); for (const z of R.slips) for (const w of R.slips) if (w.t === z.t) at[z.i * n + w.i] = min(at[z.i * n + w.i], z.t); // when two became one
  const one = (i: number, j: number, m: number): boolean => m >= at[i * n + j];
  let k = 0;
  for (let m = -1; m <= rows; m++) {
    while (k < R.rows - 2 && R.t[k + 1] <= m) k++;
    const s = row(m, k);
    for (let i = 0; i < n; i++) for (let d = 0; d < 3; d++) {
      let x = y[6 * i + d] - c0[d] - v0[d] * m; Y[((m + 1) * n + i) * 3 + d] = x;
      for (const z of R.slips) if (z.i === i && m >= z.t) { const u = m - z.t; x += (z.x[d] + (z.v[d] + z.x[d] / 10) * u) * exp(-u / 10); } // the last swings die out within some ten million years
      X[((m + 1) * n + i) * 3 + d] = x;
    }
    if (m < 0 || m >= rows) continue;
    for (let i = 0; i < n; i++) {
      const o = (m * n + i) * ROW, g0 = gs[i], f = max(1e-3, y[6 * n + i]), w = heat[i], q = w ? clamp((R.W[k * n * n + w.p] * (1 - s) + R.W[(k + 1) * n * n + w.p] * s) / w.W, 0, 1) : 0;
      const ah = g0.halo.ball ? -g0.halo.a : g0.halo.a * sqrt(f), S = g0.disc.a + g0.disc.b;
      P.set([0, 0, 0, GK * g0.halo.m * f, ...g0.spin, w ? ah + (w.a - ah) * q : ah || 1, GK * g0.disc.m, g0.disc.a * (1 - q), g0.disc.b + (1.3 * S - g0.disc.b) * q, GK * g0.bulge.m, 0, 0, 0, g0.bulge.a, 0, 0, 0, max(abs(ah) || 0, 3 * S)], o);
      kept[m * n + i] = f;
    }
  }
  for (let m = 0; m < rows; m++) {
    for (let i = 0; i < n; i++) for (let d = 0; d < 3; d++) { // speed from the places themselves
      P[(m * n + i) * ROW + d] = X[((m + 1) * n + i) * 3 + d]; V[(m * n + i) * 3 + d] = ((X[((m + 2) * n + i) * 3 + d] - X[(m * n + i) * 3 + d]) / 2) * KMS;
    }
    for (let i = 0; i < n; i++) { // what is not the plain pull of the others: friction and its counter-push
      const o = (m * n + i) * ROW, q = ((m + 1) * n + i) * 3, e = 3 * n, N3 = [0, 1, 2].map((d) => Y[q + d - e] - 2 * Y[q + d] + Y[q + d + e]); let [nx, ny, nz] = N3, kink = false;
      for (const z of R.slips) if (z.i === i && abs(m - z.t) < 2.5) kink = true;
      for (let j = 0; j < n; j++) if (j !== i) {
        const p = (m * n + j) * ROW; g[0] = g[1] = g[2] = 0; pull(P, p, P[o] - P[p], P[o + 1] - P[p + 1], P[o + 2] - P[p + 2], g);
        const u = ((m * n + i) * n + j) * 3; H[u] = g[0]; H[u + 1] = g[1]; H[u + 2] = g[2]; if (!one(i, j, m)) { nx -= g[0]; ny -= g[1]; nz -= g[2]; } // inside a merged pair only plain pull counts
      }
      if (!kink) { P[o + 12] = nx; P[o + 13] = ny; P[o + 14] = nz; }
      for (let d = 0; d < 3; d++) { let t = P[o + 12 + d]; for (let j = 0; j < n; j++) t += H[((m * n + i) * n + j) * 3 + d]; P[o + 16 + d] = t; }
    }
  }
  return { n, galaxies: gs, t0: Math.round(start * 1000), rows, P, V, H, kept, into, steps: R.rows };
}

// ------------------------------------------------------------------ the pull on a star
const NEW = new Float64Array(3), TMP = new Float64Array(3);
/** Pull on a star at (x, y, z) on the stage that was born in galaxy `home`, in kpc per million years squared. All galaxies, nothing left out. */
export function starPull(orb: Orbit, row: number, home: number, x: number, y: number, z: number, out: Float64Array = new Float64Array(3)): Float64Array {
  const { P, n } = orb, b = row * n * ROW, h = b + home * ROW; let k = 0, sx = 0, sy = 0, sz = 0; out[0] = out[1] = out[2] = 0;
  for (let j = 0; j < n; j++) {
    const o = b + j * ROW, dx = x - P[o], dy = y - P[o + 1], dz = z - P[o + 2]; pull(P, o, dx, dy, dz, out);
    const c2 = (P[h] - P[o]) ** 2 + (P[h + 1] - P[o + 1]) ** 2 + (P[h + 2] - P[o + 2]) ** 2, own = j === home ? 1 : (c2 / (c2 + 100)) ** 2; // while two centres are within some 10 kpc stars stay with their own
    const w = 1 / (1 + (dx * dx + dy * dy + dz * dz) / (P[o + 19] * P[o + 19])) ** 2, ww = w * w * own; k += ww; sx += ww * P[o + 12]; sy += ww * P[o + 13]; sz += ww * P[o + 14];
  }
  out[0] += sx / k; out[1] += sy / k; out[2] += sz / k;
  return out;
}
/** The same for the graphics card (WebGL2). Needs `uniform highp sampler2D orbit;` filled from Orbit.P and `const int GALAXIES`. */
export const STARS_GLSL = /* glsl */ `
vec4 got(int k, int j, int row) { return texelFetch(orbit, ivec2(k * 5 + j, row), 0); }
vec3 starPull(vec3 p, int home, int row) {
  vec4 h0 = got(home, 0, row);
  float ax = 0.0; float ay = 0.0; float az = 0.0;
  float k = 0.0; float sx = 0.0; float sy = 0.0; float sz = 0.0;
  for (int j = 0; j < GALAXIES; j++) {
    vec4 A = got(j, 0, row); vec4 B = got(j, 1, row); vec4 C = got(j, 2, row); vec4 D = got(j, 3, row); vec4 E = got(j, 4, row);
    float x = p.x - A.x; float y = p.y - A.y; float z = p.z - A.z;
    float r2 = x * x + y * y + z * z + 0.01; float r = sqrt(r2);
    float s2 = r2 + B.w * B.w;
    float q = B.w < 0.0 ? A.w / (s2 * sqrt(s2)) : A.w / (r * (r + B.w) * (r + B.w));
    float rb = sqrt(r2 + 0.06); q += C.w / (rb * (rb + D.w) * (rb + D.w));
    float h = B.x * x + B.y * y + B.z * z; float e = sqrt(h * h + C.z * C.z);
    float d2 = max(0.000001, r2 - h * h + (C.y + e) * (C.y + e));
    float m = C.x / (d2 * sqrt(d2)); float s = m * h * C.y / e;
    q += m;
    ax -= q * x + s * B.x; ay -= q * y + s * B.y; az -= q * z + s * B.z;
    float cx = h0.x - A.x; float cy = h0.y - A.y; float cz = h0.z - A.z; float c2 = cx * cx + cy * cy + cz * cz;
    float w = 1.0 / (1.0 + (r2 - 0.01) / (E.w * E.w)); w = w * w; w = w * w; if (j != home) { w = w * (c2 / (c2 + 100.0)) * (c2 / (c2 + 100.0)); }
    k += w; sx += w * D.x; sy += w * D.y; sz += w * D.z;
  }
  return vec3(ax + sx / k, ay + sy / k, az + sz / k);
}`;

// ------------------------------------------------------------------ test stars
export interface StarOptions { count?: number; seed?: number; every?: number /* million years between kept moments, default 200 */; only?: string /* id: stars of one galaxy */ }
export interface Stars {
  n: number; home: Uint8Array /* index of the galaxy it was born in */; kind: Uint8Array /* 0 old disc, 1 bulge, 2 young stars and gas: calmer, thinner, further out */; light: Float32Array /* how much of its galaxy's light it stands for, mean 1 */; born: Float32Array /* kpc from the middle at the start */;
  pos0: Float32Array; vel0: Float32Array; // start: kpc and kpc per million years, on the stage
  pos: Float32Array; // after goto: kpc on the stage
  goto(t: number): Float32Array; bake(ms?: number): number; nearest(t: number): number; readonly baked: number;
  /** Kpc from the middle of galaxy k (index) for each star, at the time of the last goto. */
  from(k: number, out?: Float32Array): Float32Array;
}
const BLOCK = 8; // million years between two moments of the stars that are joined by a smooth curve

/** Fill stars of galaxy g from i0 to i1: an exponential disc and a round bulge that would stay as they are if nobody came by. `g` with its halo sets today's measured speeds; `from`: place and speed (kpc per million years) of its middle. */
function layStars(g: Galaxy, h: number, i0: number, i1: number, S: { home: Uint8Array; kind: Uint8Array; light: Float32Array; born: Float32Array; pos0: Float32Array; vel0: Float32Array }, d: ReturnType<typeof dice>, from: ArrayLike<number>): void {
  const row = new Float32Array(ROW), set = [0, 0, 0, GK * g.halo.m, 0, 0, 1, g.halo.ball ? -g.halo.a : g.halo.a, GK * g.disc.m, g.disc.a, g.disc.b, GK * g.bulge.m, 0, 0, 0, g.bulge.a, 0, 0, 0, 1]; row.set(set);
  const f = new Float64Array(3), at = (R: number, z: number): [number, number] => { f[0] = f[1] = f[2] = 0; pull(row, 0, R, 0, z, f); return [-f[0], -f[2]]; };
  const rd = g.disc.rd, far = 7 * rd, z0 = 2 * g.disc.hz, vc = (R: number): number => sqrt(max(0, R * at(R, 0)[0]));
  // tables over R: speed, turning, spread across the disc
  const T = 140, dR = far / T, Vc = new Float64Array(T + 1), K = new Float64Array(T + 1), Sz = new Float64Array(T + 1);
  for (let i = 0; i <= T; i++) {
    const R = max(0.02, i * dR), e = 0.01 * R; Vc[i] = vc(R); K[i] = 1 + (log(vc(R + e)) - log(vc(R - e))) / (log(R + e) - log(R - e)); // 1 + slope; half of it is (spread along / spread across the turning)^2
    let s = 0, w = 0; for (let j = 0; j < 40; j++) { const u = (j + 0.5) / 10, q = 1 / Math.cosh(u) ** 2; s += q * u * z0 * at(R, u * z0)[1]; w += q; } Sz[i] = sqrt(s / w); // mean of z times the pull = mean of vz^2
  }
  const pick = (A: Float64Array, R: number): number => { const u = min(T - 1e-6, R / dR), i = floor(u); return A[i] + (A[i + 1] - A[i]) * (u - i); };
  // bulge: random speeds from the Jeans equation with everything counted as round
  const ab = g.bulge.a, BN = 120, br = (i: number): number => ab * 10 ** (-2 + (3.2 * i) / BN), Sb = new Float64Array(BN + 1), nu = (r: number): number => 1 / (r * (r + ab) ** 3); { let s = 0; for (let i = BN; i >= 0; i--) { const r = br(i); if (i < BN) { const r1 = br(i + 1), m = sqrt(r * r1); s += nu(m) * at(m, 0)[0] * (r1 - r); } Sb[i] = sqrt(s / nu(r)); } }
  const YOUNG = 0.35, calm = 9 / KMS; // young stars and gas: 9 km/s across (young stars of the Large Magellanic Cloud, Olsen & Massey 2007), and spread further out than old stars
  const nb = Math.round((i1 - i0) * clamp((g.bulge.m / (g.bulge.m + g.disc.m)) || 0, 0, 1)), ax = unit(g.spin), e1 = unit(cross(abs(ax[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0], ax)), e2 = cross(ax, e1);
  const wide = 1.4, spreadR = 0.153 * pick(Vc, 3.1 * rd); // 35 of 229 km/s at the Sun (Bland-Hawthorn & Gerhard 2016); the same share in the other discs
  let sum = 0;
  for (let i = i0; i < i1; i++) {
    let p: V3, v: V3, light = 1; const bulge = i - i0 < nb, young = !bulge && d.u() < YOUNG;
    if (bulge) {
      let r = Infinity; while (r > 12 * ab) { const u = sqrt(d.u()); r = (ab * u) / (1 - u); }
      const c = 2 * d.u() - 1, q = 2 * PI * d.u(), s = sqrt(1 - c * c); p = [r * s * cos(q), r * s * sin(q), r * c];
      const k = clamp(((log10(max(r, 1e-3) / ab) + 2) / 3.2) * BN, 0, BN - 1e-6), j = floor(k), sg = Sb[j] + (Sb[j + 1] - Sb[j]) * (k - j); let a = 9; do { v = [d.g(), d.g(), d.g()]; a = hypot(...v); } while (a > 2.6); v = [v[0] * sg, v[1] * sg, v[2] * sg];
    } else { // more test stars far out than there is light, each standing for less: the faint edge is where tails come from
      let R = 2 * far; while (R > far) R = -wide * rd * log(max(1e-12, d.u() * d.u())); light = young ? 1 : exp(-R / rd + R / (wide * rd)) * wide * wide;
      const q = 2 * PI * d.u(), V = pick(Vc, R), z = (young ? 0.4 : 1) * z0 * Math.atanh(clamp(2 * d.u() - 1, -0.9999, 0.9999)), sR = young ? calm : min(spreadR * exp(-(R - 3.1 * rd) / (2 * rd)), 0.45 * V);
      const k2 = clamp(pick(K, R) / 2, 0.1, 1), mean2 = V * V + sR * sR * (1 - k2 - (2 * R) / rd); // a disc with random speeds turns a little slower than a circular orbit (Jeans equation)
      const vt = sqrt(max(0, mean2)) + d.g() * sR * sqrt(k2), vr = d.g() * sR, vz = d.g() * (young ? 0.4 : 1) * pick(Sz, R);
      p = [R * cos(q), R * sin(q), z]; v = [vr * cos(q) - vt * sin(q), vr * sin(q) + vt * cos(q), vz];
    }
    S.home[i] = h; S.kind[i] = bulge ? 1 : young ? 2 : 0; S.light[i] = light; S.born[i] = hypot(p[0], p[1]); sum += light;
    for (let k = 0; k < 3; k++) { S.pos0[3 * i + k] = from[k] + p[0] * e1[k] + p[1] * e2[k] + p[2] * ax[k]; S.vel0[3 * i + k] = from[3 + k] + v[0] * e1[k] + v[1] * e2[k] + v[2] * ax[k]; }
  }
  for (let i = i0; i < i1; i++) S.light[i] *= (i1 - i0) / sum;
}

interface Moving { X: Float32Array; U: Float32Array; A: Float32Array; L: Uint8Array; Q: Float32Array; b: number }
const stepOf = (w2: number): number => (w2 > 0.0625 ? 1 : w2 > 0.0156 ? 2 : w2 > 0.0039 ? 4 : 8); // million years: a quarter of a radian at most
/** Move all stars through one block. X, U, A: place, speed and pull on the stage; L: step of each star. A star keeps the step that the innermost part of its way needs: steps that
 * change along every turn would slowly drain its energy. Q remembers the fastest turning since the last kept moment. Deterministic: the same start gives the same end. */
function block(orb: Orbit, row0: number, home: Uint8Array, { X, U, A, L, Q }: Moving, n: number): void {
  const { P, H, n: ng } = orb, g = NEW, used = new Int32Array(ng), dist = new Float64Array(ng * ng), fast = new Float64Array(ng * ng), f32 = Math.fround;
  const end = min(orb.rows - 1, row0 + BLOCK), len = end - row0;
  for (let i = 0; i < ng; i++) for (let j = 0; j < ng; j++) { // the closest they come in this block
    let m = Infinity; for (const r of [row0, end]) { const a = (r * ng + i) * ROW, b = (r * ng + j) * ROW; m = min(m, hypot(P[a] - P[b], P[a + 1] - P[b + 1], P[a + 2] - P[b + 2])); } dist[i * ng + j] = max(0, m - 4);
    const a = (row0 * ng + i) * 3, b = (row0 * ng + j) * 3; fast[i * ng + j] = ((orb.V[a] - orb.V[b]) ** 2 + (orb.V[a + 1] - orb.V[b + 1]) ** 2 + (orb.V[a + 2] - orb.V[b + 2]) ** 2) / (KMS * KMS); // speed of the pass, squared
  }
  for (let i = 0; i < n; i++) {
    const h = home[i], c = 3 * i; let x = X[c], y = X[c + 1], z = X[c + 2], u = U[c], v = U[c + 1], w = U[c + 2], ax = A[c], ay = A[c + 1], az = A[c + 2], nu = 0;
    TMP[0] = TMP[1] = TMP[2] = 0; const o0 = (row0 * ng + h) * ROW, x0 = x - P[o0], y0 = y - P[o0 + 1], z0 = z - P[o0 + 2]; let w2 = pull(P, o0, x0, y0, z0, TMP); const r = sqrt(x0 * x0 + y0 * y0 + z0 * z0);
    for (let k = 0; k < ng; k++) if (k !== h) { const o = (row0 * ng + k) * ROW, d = max(1, dist[h * ng + k] - r); if ((2 * (P[o + 3] + P[o + 8] + P[o + 11])) / (d * d * d) > 1e-3 * w2) used[nu++] = k; }
    for (let k = 0; k < nu; k++) { const o = (row0 * ng + used[k]) * ROW, q = fast[h * ng + used[k]] / ((x - P[o]) ** 2 + (y - P[o + 1]) ** 2 + (z - P[o + 2]) ** 2 + 1); if (q > w2) w2 = q; }
    let t = 0, l = L[i], most = Q[i];
    while (t < len) {
      if (w2 > most) most = w2; const need = stepOf(w2); if (need < l) l = need; let s = l; while (t % s || t + s > len) s >>= 1;
      u += ax * s * 0.5; v += ay * s * 0.5; w += az * s * 0.5; x = f32(x + u * s); y = f32(y + v * s); z = f32(z + w * s); t += s;
      const row = row0 + t, b = row * ng, oh = (b + h) * ROW, hx = x - P[oh], hy = y - P[oh + 1], hz = z - P[oh + 2]; g[0] = P[oh + 16]; g[1] = P[oh + 17]; g[2] = P[oh + 18]; w2 = pull(P, oh, hx, hy, hz, g);
      if (nu) {
        const a0 = P[oh + 19], d0 = hx * hx + hy * hy + hz * hz; let q = 1 / (1 + d0 / (a0 * a0)) ** 2; q *= q; let k0 = q, nx = q * P[oh + 12], ny = q * P[oh + 13], nz = q * P[oh + 14];
        for (let k = 0; k < nu; k++) {
          const j = used[k], o = (b + j) * ROW, e = ((b + h) * ng + j) * 3, dx = x - P[o], dy = y - P[o + 1], dz = z - P[o + 2]; const wk = max(pull(P, o, dx, dy, dz, g), fast[h * ng + j] / (dx * dx + dy * dy + dz * dz + 1)); if (wk > w2) w2 = wk;
          g[0] -= H[e]; g[1] -= H[e + 1]; g[2] -= H[e + 2]; const a1 = P[o + 19], cx = P[oh] - P[o], cy = P[oh + 1] - P[o + 1], cz = P[oh + 2] - P[o + 2], c2 = cx * cx + cy * cy + cz * cz; q = 1 / (1 + (dx * dx + dy * dy + dz * dz) / (a1 * a1)) ** 2; q *= q * (c2 / (c2 + 100)) ** 2; k0 += q; nx += q * P[o + 12]; ny += q * P[o + 13]; nz += q * P[o + 14];
        }
        g[0] += nx / k0 - P[oh + 12]; g[1] += ny / k0 - P[oh + 13]; g[2] += nz / k0 - P[oh + 14];
      }
      ax = g[0]; ay = g[1]; az = g[2]; u += ax * s * 0.5; v += ay * s * 0.5; w += az * s * 0.5;
    }
    X[c] = x; X[c + 1] = y; X[c + 2] = z; U[c] = u; U[c + 1] = v; U[c + 2] = w; L[i] = l; Q[i] = most; A[c] = ax; A[c + 1] = ay; A[c + 2] = az;
  }
}

const middle = (c: Collision, h: number): number[] => [0, 1, 2, 3, 4, 5].map((k) => (k < 3 ? c.orbit.P[h * ROW + k] : c.orbit.V[h * 3 + k - 3] / KMS));
function starsFrom(c: Collision, init: { home: Uint8Array; kind: Uint8Array; light: Float32Array; born: Float32Array; pos0: Float32Array; vel0: Float32Array }, every: number): Stars & { row(): number; state(): { X: Float32Array; U: Float32Array } } {
  const orb = c.orbit, n = init.home.length, { home } = init, ng = orb.n, E = max(1, Math.round(every / BLOCK)), last = floor((orb.rows - 1) / BLOCK);
  type S = Moving;
  const empty = (): S => ({ X: new Float32Array(3 * n), U: new Float32Array(3 * n), A: new Float32Array(3 * n), L: new Uint8Array(n).fill(8), Q: new Float32Array(n), b: -1 });
  const frames: { X: Float32Array; U: Float32Array; L: Uint8Array }[] = [{ X: init.pos0.slice(), U: init.vel0.slice(), L: new Uint8Array(n).fill(8) }];
  const feel = (s: S): void => { for (let i = 0; i < n; i++) { const k = 3 * i; starPull(orb, s.b * BLOCK, home[i], s.X[k], s.X[k + 1], s.X[k + 2], NEW); s.A[k] = NEW[0]; s.A[k + 1] = NEW[1]; s.A[k + 2] = NEW[2]; } };
  const load = (s: S, f: number): void => { s.X.set(frames[f].X); s.U.set(frames[f].U); s.L.set(frames[f].L); s.Q.fill(0); s.b = f * E; feel(s); };
  const step = (s: S): void => { block(orb, s.b * BLOCK, home, s, n); s.b++; if (s.b % E === 0) { feel(s); for (let i = 0; i < n; i++) s.L[i] = stepOf(s.Q[i]); s.Q.fill(0); } }; // a fresh pull at every kept moment, so that it does not matter how one got there
  const front = empty(), one = empty(), two = empty(); load(front, 0);
  const push = (): void => { step(front); if (front.b % E === 0) frames.push({ X: front.X.slice(), U: front.U.slice(), L: front.L.slice() }); };
  const copy = (a: S, b: S): void => { b.X.set(a.X); b.U.set(a.U); b.A.set(a.A); b.L.set(a.L); b.Q.set(a.Q); b.b = a.b; };
  const pos = new Float32Array(3 * n), last0 = { t: c.start, m: 0 };
  const bring = (b: number): void => { // `two` to block b + 1 and `one` to block b
    if (one.b === b && two.b === b + 1) return;
    while (front.b < min(b + 1, last)) push();
    const f = min(frames.length - 1, floor(b / E));
    if (!(two.b >= f * E && two.b <= b)) load(two, f);
    while (two.b < b) step(two);
    copy(two, one); step(two);
  };
  return {
    n, ...init, pos,
    get baked() { return front.b / last; },
    bake(ms = 8) { const t0 = performance.now(); while (front.b < last && performance.now() - t0 < ms) push(); return front.b / last; },
    nearest(t) { const m = (t - c.start) * 1000, k = clamp(Math.round(m / (E * BLOCK)), 0, frames.length - 1); return c.start + min((k * E * BLOCK) / 1000, c.end - c.start); },
    goto(t) {
      const m = clamp((t - c.start) * 1000, 0, last * BLOCK), b = min(last - 1, floor(m / BLOCK + 1e-9)), s = (m - b * BLOCK) / BLOCK; bring(b);
      const a0 = (1 + 2 * s) * (1 - s) ** 2, b0 = s * (1 - s) ** 2 * BLOCK, a1 = s * s * (3 - 2 * s), b1 = s * s * (s - 1) * BLOCK;
      for (let k = 0; k < 3 * n; k++) pos[k] = a0 * one.X[k] + b0 * one.U[k] + a1 * two.X[k] + b1 * two.U[k];
      last0.t = t; last0.m = m; return pos;
    },
    from(k, out = new Float32Array(n)) {
      const r = Math.round(last0.m), o = (min(orb.rows - 1, r) * ng + k) * ROW; for (let i = 0; i < n; i++) out[i] = hypot(pos[3 * i] - orb.P[o], pos[3 * i + 1] - orb.P[o + 1], pos[3 * i + 2] - orb.P[o + 2]); return out;
    },
    row: () => floor(last0.m), state: () => one,
  };
}
const blank = (n: number) => ({ home: new Uint8Array(n), kind: new Uint8Array(n), light: new Float32Array(n), born: new Float32Array(n), pos0: new Float32Array(3 * n), vel0: new Float32Array(3 * n) });

/** Test stars for every galaxy of a collision. In `local`, star 0 is the Sun itself, at its measured place and speed. */
export function makeStars(c: Collision, o: StarOptions = {}): Stars {
  const n = max(10, floor(o.count ?? 40000)), S = blank(n), d = dice(o.seed ?? 1), gs = c.whole, share = gs.map((g) => (o.only && o.only !== g.id ? 0 : g.share)), tot = share.reduce((a, b) => a + b, 0);
  let i = 0, sum = 0;
  gs.forEach((g, h) => { sum += share[h]; const to = h === gs.length - 1 ? n : Math.round((n * sum) / tot); if (to > i) layStars(g, h, i, to, S, d, middle(c, h)); i = to; });
  if (c.preset === 'local' && S.home[0] === 0) { const at = middle(c, 0); for (let k = 0; k < 3; k++) { S.pos0[k] = at[k] + SUN_AT[k] + (k === 2 ? 0.025 : 0); S.vel0[k] = at[3 + k] + SUN_V[k] / KMS; } S.kind[0] = 0; S.light[0] = 1; S.born[0] = 8.122; } // 25 pc above the plane (Bland-Hawthorn & Gerhard 2016)
  return starsFrom(c, S, o.every ?? 200);
}

// ------------------------------------------------------------------ words
const plain = (v: number): string => { const p = v >= 100 ? 10 ** (floor(log10(v)) - 1) : v >= 10 ? 1 : 0.1, x = Math.round(v / p) * p; return x >= 1000 ? Math.round(x).toLocaleString('en-US') : String(+x.toFixed(1)); };
export function lightYears(kpc: number): string { const l = kpc * KPC_LY; return l >= 1e6 ? `${+(l / 1e6).toFixed(l >= 1e7 ? 0 : 1)} million light years` : `${plain(l)} light years`; }
/** 5.12 -> "5.1 billion years"; 0.03 -> "30 million years". */
export function years(t: number): string { const a = abs(t); return a >= 0.9995 ? `${+a.toFixed(1)} billion years` : `${plain(a * 1000)} million years`; }
const when = (t: number): string => (abs(t) < 0.0005 ? 'today' : t < 0 ? `${years(t)} ago` : `in ${years(t)}`);
const pct = (x: number): string => `${Math.round(x * 100)}%`;

export interface GalaxyState { id: string; name: string; pos: V3; vel: V3; spin: V3; halo: number /* share of its dark halo it still has; over 1: it took from others */; mixed: number /* 0 = a disc as today, 1 = its disc is scattered into a round cloud */; merged: string | null /* id of the galaxy it has sunk into */ }
export interface State { t: number; galaxies: GalaxyState[]; phase: 'apart' | 'near' | 'merging' | 'one' }
export interface CollideEvent { id: string; t: number; text: string; sure: Sure }
export interface Pass { t: number; kpc: number; kind: 'near' | 'far'; speed: number /* km/s */ }
export interface Collision {
  preset: PresetId; title: string; about: string; start: number; end: number; dark: boolean; options: Options; view: Preset['view'];
  galaxies: Galaxy[]; /** with their dark matter, also when `dark` is false: today's speeds of the stars come from these */ whole: Galaxy[];
  orbit: Orbit; at(t: number): State; distance(a: string, b: string, t: number): number /* kpc */; speed(a: string, b: string, t: number): { towards: number; across: number; all: number } /* km/s */;
  passes(a: string, b: string): Pass[]; /** when the two middles come within 5 kpc (16,000 light years) for good, or null */ merges(a: string, b: string): number | null;
  events: CollideEvent[]; facts(t: number): Fact[]; now(t: number): string; parts: { what: string; sure: Sure; text: string }[];
}

const NOT_SURE = ' It is not settled: a study of 2025 found 54%, and two teams read the newest data differently.';
export function makeCollision(options: Options = {}): Collision {
  const preset = options.preset ?? 'local', p = PRESETS[preset], dark = options.dark ?? true, whole = options.galaxies ?? p.galaxies(options), start = p.start, end = max(start + 0.01, min(options.end ?? p.end, 14));
  const galaxies = dark ? whole : whole.map((g) => ({ ...g, halo: { ...g.halo, m: 0 } }));
  const orbit = makeOrbit(galaxies, start, end, p.friction), n = orbit.n, idx = (id: string): number => { const i = galaxies.findIndex((g) => g.id === id); if (i < 0) throw new Error(`no galaxy ${id}`); return i; };
  const has = (id: string): boolean => galaxies.some((g) => g.id === id);
  const place = (t: number): [number, number] => { const m = clamp((t - start) * 1000, 0, orbit.rows - 1), r = min(orbit.rows - 2, floor(m)); return [r, m - r]; };
  const P = (r: number, i: number, k: number): number => orbit.P[(r * n + i) * ROW + k], V = (r: number, i: number, k: number): number => orbit.V[(r * n + i) * 3 + k];
  const sep = (r: number, i: number, j: number): number => hypot(P(r, i, 0) - P(r, j, 0), P(r, i, 1) - P(r, j, 1), P(r, i, 2) - P(r, j, 2));
  const distance = (a: string, b: string, t: number): number => { const [r, s] = place(t), i = idx(a), j = idx(b); return sep(r, i, j) * (1 - s) + sep(r + 1, i, j) * s; };
  const speed = (a: string, b: string, t: number): { towards: number; across: number; all: number } => {
    const [r] = place(t), i = idx(a), j = idx(b), x = [0, 1, 2].map((k) => P(r, j, k) - P(r, i, k)) as V3, v = [0, 1, 2].map((k) => V(r, j, k) - V(r, i, k)) as V3, all = hypot(...v), towards = -dot(unit(x), v);
    return { towards, across: sqrt(max(0, all * all - towards * towards)), all };
  };
  const known = new Map<number, number>(), mergeRow = (i: number, j: number): number => { // first row from which they stay within 5 kpc, or -1
    const key = min(i, j) * n + max(i, j), had = known.get(key); if (had !== undefined) return had;
    let r = orbit.rows - 1; if (sep(r, i, j) > 5) r = -2; else while (r > 0 && sep(r, i, j) <= 5) r--;
    known.set(key, r + 1); return r + 1;
  };
  const tAt = (r: number): number => start + r / 1000;
  const passes = (a: string, b: string): Pass[] => {
    const i = idx(a), j = idx(b), out: Pass[] = [], m = mergeRow(i, j), to = m < 0 ? orbit.rows - 1 : m;
    for (let r = 1; r < to; r++) { const d = sep(r, i, j), d0 = sep(r - 1, i, j), d1 = sep(r + 1, i, j); if ((d < d0 && d <= d1) || (d > d0 && d >= d1)) { const kind = d < d0 ? 'near' as const : 'far' as const; if (out.length && abs(out[out.length - 1].kpc - d) < 0.5) { out.pop(); continue; } out.push({ t: tAt(r), kpc: d, kind, speed: speed(a, b, tAt(r)).all }); } }
    return out;
  };
  const merges = (a: string, b: string): number | null => { const r = mergeRow(idx(a), idx(b)); return r < 0 ? null : tAt(r); };
  const local = preset === 'local', A = galaxies[0].id, B = galaxies[1].id, main = { passes: passes(A, B), merge: merges(A, B) }, first = main.passes.find((q) => q.kind === 'near');

  const at = (t: number): State => {
    const [r, s] = place(t), lerp = (f: (r: number) => number): number => f(r) * (1 - s) + f(r + 1) * s;
    const gs = galaxies.map((g, i): GalaxyState => {
      const S0 = g.disc.a + g.disc.b, k = orbit.into[i];
      return { id: g.id, name: g.name, pos: [0, 1, 2].map((d) => lerp((q) => P(q, i, d))) as V3, vel: [0, 1, 2].map((d) => lerp((q) => V(q, i, d))) as V3, spin: g.spin, halo: lerp((q) => orbit.kept[q * n + i]), mixed: g.disc.m && S0 ? clamp(1 - lerp((q) => P(q, i, 9)) / g.disc.a, 0, 1) : 0, merged: k >= 0 && sep(r, i, k) <= 5 && r >= mergeRow(i, k) ? galaxies[k].id : null };
    });
    const d = sep(r, 0, 1), one = main.merge !== null && t >= main.merge;
    return { t, galaxies: gs, phase: one ? 'one' : first && t > first.t && main.merge !== null ? 'merging' : d < 120 ? 'near' : 'apart' };
  };

  // ---- events
  const events: CollideEvent[] = []; const say = (id: string, t: number, text: string, sure: Sure = 'predicted'): void => { if (t >= start - 1e-9 && t <= end + 1e-9) events.push({ id, t, text, sure }); };
  if (local) {
    say('today', 0, dark ? 'Today. Andromeda is 2.5 million light years away and comes closer by about 110 kilometres every second.' : 'Today, but all dark matter is gone. The stars keep the speed they have now, and only stars and gas still pull.', dark ? 'measured' : 'predicted');
    if (!dark) say('loose', 0.1, 'The pull is now too weak for the outer stars. They fly off in almost straight lines.');
    for (const [a, b, an, bn] of [['mw', 'm31', 'The Milky Way', 'Andromeda'], ['mw', 'lmc', 'The Milky Way', 'the Large Magellanic Cloud'], ['m31', 'm33', 'Andromeda', 'the Triangulum galaxy'], ['mw', 'm33', 'The Milky Way', 'the Triangulum galaxy']] as const) {
      if (!has(a) || !has(b)) continue;
      const ps = a === 'mw' && b === 'm31' ? main.passes : passes(a, b), m = a === 'mw' && b === 'm31' ? main.merge : merges(a, b); let k = 0;
      for (const q of ps) {
        if (q.kind === 'near') k++;
        if (a === 'mw' && b === 'm31') {
          if (q.kind === 'near' && k <= 3) say(`pass${k}`, q.t, `${an} and ${bn} pass each other, their centres ${lightYears(q.kpc)} apart, at ${plain(q.speed)} kilometres a second.`);
          else if (q.kind === 'far' && k >= 1 && k <= 2 && q.kpc > 25) say(`far${k}`, q.t, `They are ${lightYears(q.kpc)} apart and start to fall back together.`);
          else if (q.kind === 'far' && k === 0 && q.t > 0.02) say('turn', q.t, `They stop moving apart, ${lightYears(q.kpc)} from each other.`);
        } else if (q.kind === 'near' && k <= 2 && q.kpc < 120 && (m === null || q.t < m)) say(`${b}-${a}-${k}`, q.t, `${bn[0].toUpperCase()}${bn.slice(1)} passes ${an.replace('The', 'the')} at ${lightYears(q.kpc)}.`);
      }
      if (m !== null && !(b === 'm33' && a === 'mw' && has('m31') && merges('m31', 'm33') !== null)) say(a === 'mw' && b === 'm31' ? 'merge' : `${b}-in`, m, a === 'mw' && b === 'm31' ? 'The two centres have sunk into each other. The two galaxies are one.' : `${bn[0].toUpperCase()}${bn.slice(1)} has sunk into ${an.replace('The', 'the')} and is no longer a galaxy of its own.`);
    }
    if (main.merge === null) say('apart', end, `${when(end)[0].toUpperCase()}${when(end).slice(1)} the two galaxies are ${lightYears(sep(orbit.rows - 1, 0, 1))} apart and have not merged.`);
  } else {
    const words = { whirlpool: ['The companion swings past the Whirlpool', 'the companion'], antennae: ['The two galaxies meet for the first time', 'the two'], cartwheel: ['The visitor falls through the disc, close to its middle', 'the visitor'] }[preset];
    let k = 0; for (const q of main.passes) if (q.kind === 'near') { k++; if (k === 1) say('pass1', q.t, `${words[0]}: ${lightYears(q.kpc)} between the centres.`); else if (k <= 3) say(`pass${k}`, q.t, `They pass each other again, ${lightYears(q.kpc)} apart.`); }
    say('today', 0, { whirlpool: 'About today: this is how we see the Whirlpool in the sky.', antennae: 'About today: the two are close to becoming one, with two long tails behind them.', cartwheel: 'About today: the ring has run far out into the disc. Its true age is not well known.' }[preset], 'predicted');
    if (main.merge !== null) say('merge', main.merge, 'The two centres have sunk into each other. The two galaxies are one.'); else if (preset === 'whirlpool') say('stop', end, 'They go on circling, closer each time, and will most likely become one. This calculation ends here.');
  }
  events.sort((a, b) => a.t - b.t);

  const M = MOTIONS[options.measured ?? 'gaia4'], hits = starHits(whole[0], whole[1]), holes = blackHoles(whole[0], whole[1]), v0 = local && has('m31') && has('mw') ? speed('mw', 'm31', 0) : null, d0 = sep(0, 0, 1);
  const hand = options.sideways !== undefined && Number.isFinite(options.sideways), weighed = (options.mwMass === undefined || abs(options.mwMass * 100 / MW_MASS[0] - 1) < 0.01) && (options.m31Mass === undefined || abs(options.m31Mass * 100 / SKY.m31.mass[0] - 1) < 0.01); // moved by the visitor: not measured any more
  const facts = (t: number): Fact[] => {
    const v = speed(A, B, t), d = distance(A, B, t), out: Fact[] = [], one = main.merge !== null && t >= main.merge, today = local && abs(t) < 0.001;
    out.push({ label: 'Between the two centres', value: one ? 'less than 16,000 light years' : lightYears(d), sure: today ? 'measured' : 'predicted' });
    if (!one) out.push({ label: v.towards >= 0 ? 'Coming closer by' : 'Moving apart by', value: `${plain(abs(v.towards))} km a second`, note: `And ${plain(v.across)} km a second sideways${today && hand ? ', set by hand' : ''}.`, sure: today && !hand ? 'measured' : 'predicted' });
    if (local) {
      const wider = Math.atan(21 / d) / Math.atan(21 / d0); // an angle: 3.1 degrees today, so 21 kpc from its middle to its edge
      if (!one) out.push({ label: 'Andromeda in our sky', value: d < 21 ? 'its stars are all around us' : wider > 1.05 ? `${plain(wider)} times as wide as today` : d0 / d < 0.95 ? 'smaller than today' : 'as wide as six full Moons', note: d0 / d > 1.05 || d0 / d < 0.95 ? undefined : 'Most of it is too faint for our eyes.', sure: today ? 'measured' : 'predicted' });
      out.push({ label: 'Do they merge?', value: main.merge !== null ? `Here: ${when(main.merge)}` : `Here: not within ${years(end)}`, note: !dark ? (main.merge === null ? 'Without dark matter almost nothing slows them down, and their pull is too weak to bring them back.' : 'They fall almost straight at each other. Then stars and gas alone can hold them together.') : !hand ? `${M.published} (${M.name}, ${M.year}).${NOT_SURE}` : `Set by hand: ${plain(options.sideways as number)} km a second sideways.${NOT_SURE}`, sure: 'predicted' });
      const s = turning(whole[0], 24.5), l = at(t).galaxies.find((g) => g.id === 'lmc');
      out.push({ label: 'Stars 80,000 light years out, today', value: 'turn at about 200 km a second', note: `Stars and gas alone could only hold them at ${plain(s.visible)} km a second. ${dark ? 'The rest is dark matter.' : 'So without dark matter they fly off.'}`, sure: 'measured' });
      if (dark && l) out.push({ label: 'Large Magellanic Cloud', value: l.merged ? 'has sunk in' : `${lightYears(distance('mw', 'lmc', t))} from our centre`, note: l.merged || t < 0.01 ? undefined : `It has ${pct(min(1, l.halo))} of its dark matter left.`, sure: today ? 'measured' : 'predicted' });
    }
    out.push({ label: 'Stars that hit each other', value: 'almost none', note: `Even if one disc went straight through the other, only about ${hits.high < 1.5 ? 'one pair' : `${Math.ceil(hits.high)} pairs`} at most would touch, among ${plain(hits.stars / 1e9)} billion stars.`, sure: 'predicted' });
    if (local) out.push({ label: 'Black holes in the middles', value: '4.3 million and 140 million Suns', note: one ? `They join too, somewhere between ${years(holes.soonest)} and ${years(holes.latest)} after the galaxies.` : undefined, sure: one ? 'unknown' : 'measured' });
    return out;
  };
  const now = (t: number): string => {
    if (local && !dark) return t < 0.05 ? 'Without dark matter: only stars and gas pull.' : main.merge === null ? 'Without dark matter the outer stars fly off, and the galaxies pass each other by.' : t < main.merge ? 'Without dark matter the outer stars fly off. The galaxies fall almost straight at each other.' : 'The two middles stay together. The outer stars have flown off.';
    const s = at(t).phase; if (s === 'one') return t - (main.merge as number) < 1 ? 'The two are one. Its stars still swing back and forth.' : 'One large round galaxy, made of the stars of both.';
    const near = main.passes.filter((q) => q.kind === 'near'), last = [...near].reverse().find((q) => q.t <= t), next = near.find((q) => q.t > t), comes = speed(A, B, t).towards > 0;
    if (s === 'merging' || (last && s === 'near')) return next && next.t - t < 0.04 ? 'They are about to pass each other again.' : comes ? `They fall back together${s === 'merging' ? ', a little closer each time' : ''}.` : last && t - last.t < 0.12 ? 'They have just passed each other. Tails of stars grow.' : 'They swing apart, slower and slower.';
    if (s === 'near') return next && next.t - t < 0.12 ? 'They are about to meet.' : 'They are falling towards each other.';
    return speed(A, B, t).towards > 0 ? 'They are falling towards each other.' : 'They are moving apart.';
  };
  const parts: Collision['parts'] = local ? [
    { what: 'Where the galaxies are now, and how fast they come closer', sure: 'measured', text: 'Distances are known to 2 to 4%, the speed towards us to 1 km a second.' },
    { what: 'How fast Andromeda moves sideways', sure: hand ? 'unknown' : 'measured', text: `Hard to measure. Here: ${plain(v0?.across ?? 0)} km a second${hand ? ', set by hand' : ''}. In December 2026 two teams found about 20 and about 180 from the same data.` },
    { what: 'How heavy the galaxies are', sure: weighed ? 'measured' : 'unknown', text: `${weighed ? 'Known' : 'Set by hand here. Really known'} to about 20% for the Milky Way and 30% for Andromeda. Most of it is dark matter.` },
    { what: 'Dark matter', sure: 'unknown', text: 'Its pull is measured in many ways. What it is made of, nobody knows.' },
    { what: 'The way of the galaxies', sure: 'predicted', text: 'Follows from gravity. Small errors today grow large in five billion years, so the times can be off by billions of years.' },
    { what: 'The single stars', sure: 'predicted', text: 'Each dot is an example, not a real star. They feel the pull of all galaxies but do not pull on each other.' },
    { what: 'New stars and gas', sure: 'unknown', text: 'Gas would clump and make new stars when the galaxies meet. That is not shown here.' },
  ] : [
    { what: 'How it looks today', sure: 'measured', text: 'Seen with telescopes. The picture here is computed, not a photograph.' },
    { what: 'The way the two took', sure: 'predicted', text: `One published way that ends up looking like the real one (${p.source}). Other ways may fit too.` },
    { what: 'The single stars', sure: 'predicted', text: 'Each dot is an example, not a real star. They feel the pull of both galaxies but do not pull on each other.' },
    ...(preset === 'cartwheel' ? [{ what: 'Which galaxy fell through', sure: 'unknown' as Sure, text: 'There are three small galaxies nearby. It is not certain which one it was.' }] : []),
  ];
  return { preset, title: p.title, about: p.about, start, end, dark, options: { ...options }, view: p.view, galaxies, whole, orbit, at, distance, speed, passes, merges, events, facts, now, parts };
}

// ------------------------------------------------------------------ the Sun, stars that touch, black holes
export interface SunFate { t: number; stars: number; closer: number /* share now closer to the middle than the Sun is today */; twice: number /* more than twice as far */; over50: number /* beyond 50 kpc = 163,000 light years */; over100: number; middle: number /* kpc, half are closer */; nearM33: number /* share that was ever within 10 kpc of M33 */; distances: Float32Array /* sorted, kpc */ }
/** Where the Sun may end up: many stars that today go round as the Sun does, at every place of its circle. Same choice as van der Marel et al. 2012: within 10% of its distance and speed. */
export function sunFate(c: Collision, times: number[], o: { runs?: number; seed?: number } = {}): SunFate[] {
  const n = o.runs ?? 1000, S = blank(n), d = dice(o.seed ?? 5), h = c.whole.findIndex((g) => g.id === 'mw'), g = c.whole[h], B = blank(64), R0 = 8.122, v0 = turning(g, R0).all; let i = 0;
  if (h < 0) throw new Error('only for collisions with the Milky Way');
  const ax = unit(g.spin), at = middle(c, h);
  while (i < n) {
    layStars({ ...g, bulge: { ...g.bulge, m: 0 } }, h, 0, 64, B, d, [0, 0, 0, 0, 0, 0]);
    for (let k = 0; k < 64 && i < n; k++) {
      const p: V3 = [B.pos0[3 * k], B.pos0[3 * k + 1], B.pos0[3 * k + 2]], v: V3 = [B.vel0[3 * k], B.vel0[3 * k + 1], B.vel0[3 * k + 2]], z = dot(p, ax), R = sqrt(dot(p, p) - z * z), vz = dot(v, ax) * KMS, vp = sqrt(dot(v, v) * KMS * KMS - vz * vz);
      if (abs(R / R0 - 1) > 0.1 || abs(vp / v0 - 1) > 0.1 || abs(vz) > 30) continue;
      S.home[i] = h; S.light[i] = 1; S.born[i] = R; for (let q = 0; q < 3; q++) { S.pos0[3 * i + q] = at[q] + p[q]; S.vel0[3 * i + q] = at[3 + q] + v[q]; } i++;
    }
  }
  const f = starsFrom(c, S, 1e5), im = c.whole.findIndex((q) => q.id === 'm33'), met = new Uint8Array(n), D = new Float32Array(n), out: SunFate[] = [];
  for (const t of [...times].sort((a, b) => a - b)) {
    if (im >= 0) for (let u = out.length ? out[out.length - 1].t : c.start; u < t; u += 0.024) { f.goto(u); f.from(im, D); for (let k = 0; k < n; k++) if (D[k] < 10) met[k] = 1; }
    f.goto(t); const a = f.from(h).sort(), part = (x: number): number => a.reduce((s, r) => s + (r > x ? 1 : 0), 0) / n;
    out.push({ t, stars: n, closer: 1 - part(R0), twice: part(2 * R0), over50: part(50), over100: part(100), middle: a[floor(n / 2)], nearM33: met.reduce((s, q) => s + q, 0) / n, distances: a });
  }
  return out;
}

/** How many pairs of stars touch when two discs pass straight through each other, middle on middle: the most that can happen. */
export function starHits(a: Galaxy, b: Galaxy, speed = 600): { low: number; high: number; stars: number } {
  const MEAN = 0.3; // Suns for each star near us: 0.13 stars and 0.035 Suns in a cubic parsec (Chabrier 2003, table 4), plus a few heavier ones
  const na = (a.disc.m + a.bulge.m) / MEAN, nb = (b.disc.m + b.bulge.m) / MEAN, crowd = (na * nb) / (2 * PI * ((a.disc.rd + b.disc.rd) * 1000) ** 2); // pairs in each square parsec, added over the discs
  const touch = (R: number, m: number): number => { const r = 2 * R * 2.2546e-8; return PI * r * r * (1 + (2 * 617.5 ** 2 * m) / R / 2 / (speed * speed)); }; // two stars of R solar radii and m Suns, in square parsecs; their own pull helps
  return { low: crowd * touch(0.3, 0.3), high: crowd * touch(1, 1), stars: na + nb };
}

/** Roughly when the two big black holes meet after their galaxies have merged, in billions of years. Rough on purpose: published times differ by a factor of a hundred. */
export function blackHoles(a: Galaxy, b: Galaxy): { masses: number[]; soonest: number; latest: number } {
  const m = [a.hole ?? 0, b.hole ?? 0].sort((x, y) => x - y), v = 250, r = 1, ln = 6; // from 1 kpc out, circular speed 250 km/s
  return { masses: m, soonest: 0.017, latest: m[0] ? ((1.17 * r * r * v) / (ln * G * m[0]) * KMS) / 1000 : 0 };
}

// ------------------------------------------------------------------ how likely
export interface Odds { runs: number; merged: number /* share within `within` */; error: number /* 1 sigma, from the number of runs */; middle: number | null /* billions of years, half of those that merge are earlier */; early: number | null; late: number | null /* 16% and 84% */; times: number[]; closest: number[] /* kpc */ }
export interface OddsOptions extends Options { runs?: number; seed?: number; within?: number; /** 'ours': this file's galaxies. 'paper': points with simpler friction, written after Sawala et al. 2025, to check against their odds */ rule?: 'ours' | 'paper'; with?: ('m33' | 'lmc')[] /* who else is there; default both */ }
/** Vary every measured number within its error, run each case and count. Generator: one run for each `next()`, so that a page can spread the work. */
export function* oddsRuns(o: OddsOptions = {}): Generator<Odds, Odds> {
  const runs = o.runs ?? 300, within = o.within ?? 10, d = dice(o.seed ?? 11), times: number[] = [], closest: number[] = [], paper = o.rule === 'paper', who = ['mw', 'm31', ...(o.with ?? ['m33', 'lmc'])];
  const M = MOTIONS[o.measured ?? 'gaia4'], pick = (v: number, e: number): number => { let g = d.g(); while (abs(g) > 2) g = d.g(); return v + e * g; };
  const sum = (n: number): Odds => { const s = [...times].sort((a, b) => a - b), q = (p: number): number | null => (s.length ? s[min(s.length - 1, floor(p * s.length))] : null), k = times.length / n; return { runs: n, merged: k, error: sqrt(max(k * (1 - k), 0.25 / n) / n), middle: q(0.5), early: q(0.16), late: q(0.84), times: s, closest }; };
  for (let i = 0; i < runs; i++) {
    const gs = localGalaxies(o, { dice: d }).filter((g) => who.includes(g.id)); let r: [number, number];
    if (o.dark === false) for (const g of gs) g.halo.m = 0;
    if (paper) r = points(gs.map((g) => ({ M: g.m200 as number, c: g.id === 'm31' && M.c31 ? pick(...M.c31) : pick(...MW_C), pos: g.pos, vel: g.vel })), within * 1000);
    else {
      let near = Infinity, t1 = Infinity;
      const R = travel(gs, within * 1000, { hmax: 60, hmin: 1, part: 0.12, until: (y, t) => { const s = hypot(y[0] - y[6], y[1] - y[7], y[2] - y[8]); near = min(near, s); if (s > 20) t1 = Infinity; else if (t1 === Infinity) t1 = t; return t - t1 > 200; } });
      r = [t1 === Infinity || R.t[R.rows - 1] < t1 ? Infinity : t1, near];
    }
    if (r[0] < Infinity) times.push(r[0] / 1000); closest.push(r[1]); yield sum(i + 1);
  }
  return sum(runs);
}
export function odds(o: OddsOptions = {}): Odds { const g = oddsRuns(o); let r = g.next(), last = r.value; while (!r.done) { last = r.value; r = g.next(); } return last; }

/** The recipe of Sawala et al. 2025, written anew from their text: point masses softened by 20 kpc, friction only inside the heavier halo, merged below 20 kpc. Returns [million years or Infinity, closest kpc] for the first two. */
function points(b: { M: number; c: number; pos: V3; vel: V3 }[], span: number): [number, number] {
  const n = b.length, x = new Float64Array(3 * n), v = new Float64Array(3 * n), a = new Float64Array(3 * n), alive = b.map(() => true), rs = b.map((g) => r200(g.M) / g.c), tag = b.map((_, i) => 1 << i);
  b.forEach((g, i) => { for (let d = 0; d < 3; d++) { x[3 * i + d] = g.pos[d]; v[3 * i + d] = g.vel[d] / KMS; } });
  const M = b.map((g) => g.M), c = b.map((g) => g.c); let near = Infinity, done = Infinity;
  const force = (): void => {
    a.fill(0);
    for (let i = 0; i < n; i++) if (alive[i]) for (let j = i + 1; j < n; j++) if (alive[j]) {
      const p = 3 * i, q = 3 * j, dx = x[q] - x[p], dy = x[q + 1] - x[p + 1], dz = x[q + 2] - x[p + 2], r2 = dx * dx + dy * dy + dz * dz, k = GK / ((r2 + 400) * sqrt(r2 + 400));
      a[p] += k * M[j] * dx; a[p + 1] += k * M[j] * dy; a[p + 2] += k * M[j] * dz; a[q] -= k * M[i] * dx; a[q + 1] -= k * M[i] * dy; a[q + 2] -= k * M[i] * dz;
      const h = M[i] >= M[j] ? i : j, s = h === i ? j : i, r = sqrt(r2), R2 = rs[h] * c[h];
      if (r < R2) {
        const eps = rs[s] >= 8 ? 2.2 * rs[s] - 14 : 0.45 * rs[s], L = log(r / eps); if (L <= 0) continue;
        const u = r / rs[h], rho = M[h] / (4 * PI * rs[h] ** 3 * mc(c[h])) / (u * (1 + u) ** 2), vm = sqrt((0.2162 * GK * M[h]) / (rs[h] * mc(c[h]))), sg = (vm * 1.4393 * u ** 0.354) / (1 + 1.1756 * u ** 0.725);
        const wx = v[3 * s] - v[3 * h], wy = v[3 * s + 1] - v[3 * h + 1], wz = v[3 * s + 2] - v[3 * h + 2], w = sqrt(wx * wx + wy * wy + wz * wz) + 1e-12, f = (4 * PI * GK * GK * M[s] * rho * L * slower(w / (SQ2 * sg))) / (w * w * w), fs = M[h] / (M[h] + M[s]);
        a[3 * s] -= f * fs * wx; a[3 * s + 1] -= f * fs * wy; a[3 * s + 2] -= f * fs * wz; a[3 * h] += f * (1 - fs) * wx; a[3 * h + 1] += f * (1 - fs) * wy; a[3 * h + 2] += f * (1 - fs) * wz;
      }
    }
  };
  force(); const H = 1;
  for (let t = 0; t < span; t += H) {
    for (let k = 0; k < 3 * n; k++) { v[k] += (a[k] * H) / 2; x[k] += v[k] * H; }
    for (let i = 0; i < n; i++) if (alive[i]) for (let j = i + 1; j < n; j++) if (alive[j]) {
      const r = hypot(x[3 * i] - x[3 * j], x[3 * i + 1] - x[3 * j + 1], x[3 * i + 2] - x[3 * j + 2]); if ((tag[i] & 1 && tag[j] & 2) || (tag[i] & 2 && tag[j] & 1)) near = min(near, r);
      if (r < 20) {
        const h = M[i] >= M[j] ? i : j, s = h === i ? j : i, m = M[h] + M[s]; for (let d = 0; d < 3; d++) { x[3 * h + d] = (M[h] * x[3 * h + d] + M[s] * x[3 * s + d]) / m; v[3 * h + d] = (M[h] * v[3 * h + d] + M[s] * v[3 * s + d]) / m; }
        M[h] = m; rs[h] = r200(m) / c[h]; alive[s] = false; tag[h] |= tag[s]; if ((tag[h] & 3) === 3 && done === Infinity) done = t + H;
      }
    }
    if (done < Infinity) return [done, near];
    force(); for (let k = 0; k < 3 * n; k++) v[k] += (a[k] * H) / 2;
  }
  return [done, near];
}
const SQ2 = sqrt(2);

// ------------------------------------------------------------------ for a Worker
export interface StarAsk { id: number; make?: Options; stars?: StarOptions; t?: number }
/** Put `serve(self)` in a worker file. See the top of this file for the messages. */
export function serve(scope: { postMessage(m: unknown, transfer?: Transferable[]): void; onmessage: ((e: { data: StarAsk }) => void) | null }): void {
  let c: Collision | null = null, f: Stars | null = null, turn = 0;
  const ahead = (mine: number): void => { if (mine !== turn || !f) return; if (f.bake(12) < 1) setTimeout(ahead, 0, mine); };
  scope.onmessage = ({ data: a }) => {
    if (a.make) {
      c = makeCollision(a.make); f = makeStars(c, a.stars); turn++;
      scope.postMessage({ id: a.id, ready: true, start: c.start, end: c.end, home: f.home, kind: f.kind, light: f.light }); setTimeout(ahead, 0, turn);
    }
    if (a.t !== undefined && f) { const pos = f.goto(a.t).slice(); scope.postMessage({ id: a.id, t: a.t, pos, baked: f.baked }, [pos.buffer]); }
  };
}
