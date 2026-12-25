// What happens when something hits Earth. Equations and numbers in brackets: Collins, Melosh and Marcus 2005, Meteoritics & Planetary Science 40, 817
// ("Earth Impact Effects Program"), read in the paper itself; checked against its table 6 in tests/impact.test.mjs. Estimates: good to about a factor of two
// for craters and blasts, worse for the very largest (the paper says its blast is 2 to 5 times too strong above 10,000 megatons).
//
//   const h = hit({ size: 17000, speed: 12, density: 2630, angle: 60 });   // metres, km/s, kg per m3, degrees above the ground
//   h.energy, h.burst, h.crater?.width, h.fireball, h.quake, h.every        // joules, metres above the ground (0: it reaches the ground), metres, metres, magnitude, years
//   h.push(r), h.wind(r), h.heat(r), h.shake(r), h.debris(r)               // at r metres from the place: pascals, m/s, J/m2, magnitude felt, metres thick
//   h.reach.windows, .wood, .trees, .burns, .fires, .felt                  // how far each goes, metres; 0 where it does not happen
const { sqrt, exp, log, log10, sin, cos, tan, atan, acos, max, min, PI } = Math;

export const MT = 4.18e15; // joules in a megaton of TNT, as in the paper
export const EARTH_R = 6.371e6;
const H = 8000, CD = 2, G = 9.81, RHO0 = 1, SPREAD = 7, P0 = 1e5, SOUND = 330;

export interface Rock { size: number; speed: number; density: number; angle: number; ground?: number }
export interface Reach { panes: number; windows: number; wood: number; trees: number; burns: number; fires: number; felt: number }
export interface Hit {
  rock: Rock; mass: number; energy: number; megatons: number; // on arrival at the top of the air
  breaks: number; // height where it breaks up, metres; 0: it does not
  burst: number; // height of the explosion in the air; 0: it reaches the ground
  speed: number; // km/s when it reaches the ground, or what is left at the burst
  given: number; // joules that go into the ground, or into the air at the burst
  crater: { width: number; depth: number; first: number; simple: boolean } | null; // first: the hole before its walls slide in
  fireball: number; glows: number; bright: number; // radius in metres, how long it glows (s), when it is brightest (s)
  quake: number; every: number;
  push(r: number): number; wind(r: number): number; heat(r: number): number; shake(r: number): number; debris(r: number): number;
  reach: Reach;
}

const strength = (rho: number): number => 10 ** (2.107 + 0.0624 * sqrt(rho)); // (9)

/** Through the air: where it breaks, where it bursts, how fast it arrives. (5) to (20) */
function entry({ size: L, speed, density: rho, angle }: Rock): { breaks: number; burst: number; v: number; wide: number } {
  const v0 = speed * 1000, s = sin((angle * PI) / 180), Y = strength(rho); if (L >= 1000) return { breaks: 0, burst: 0, v: v0, wide: L };
  const slow = (z: number): number => v0 * exp((-3 * RHO0 * exp(-z / H) * CD * H) / (4 * rho * L * s)); // (8)
  const If = (4.07 * CD * H * Y) / (rho * L * v0 * v0 * s); if (If >= 1) return { breaks: 0, burst: 0, v: slow(0), wide: L }; // (12)
  const zs = -H * (log(Y / (RHO0 * v0 * v0)) + 1.308 - 0.314 * If - 1.303 * sqrt(1 - If)); if (zs <= 0) return { breaks: 0, burst: 0, v: slow(0), wide: L }; // (11)
  const air = RHO0 * exp(-zs / H), vs = slow(zs), l = L * s * sqrt(rho / (CD * air)), a = sqrt(SPREAD ** 2 - 1), zb = zs - 2 * H * log(1 + (l / (2 * H)) * a); // (16), (18)
  const whole = zb > 0 ? ((l * L * L) / 24) * a * (8 * (3 + a * a) + ((3 * a * l) / H) * (2 + a * a)) // (19)
    : ((H ** 3 * L * L) / (3 * l * l)) * (3 * (4 + (l / H) ** 2) * exp(zs / H) + 6 * exp((2 * zs) / H) - 16 * exp((3 * zs) / (2 * H)) - 3 * (l / H) ** 2 - 2); // (20), see below
  const v = vs * exp((-3 * CD * air * whole) / (4 * rho * L ** 3 * s)), wide = L * sqrt(1 + ((2 * H) / l) ** 2 * (exp(zs / (2 * H)) - 1) ** 2); // (17), (15)
  return { breaks: zs, burst: max(0, zb), v, wide };
}

/** Largest r with f(r) >= least, where f falls with r. */
function reachOf(f: (r: number) => number, least: number): number {
  let a = 1, b = PI * EARTH_R; if (f(a) < least) return 0; if (f(b) >= least) return b; for (let i = 0; i < 60; i++) { const m = sqrt(a * b); if (f(m) >= least) a = m; else b = m; } return a;
}

export function hit(rock: Rock): Hit {
  const rho = rock.density, ground = rock.ground ?? 2700, s = sin((rock.angle * PI) / 180), L = rock.size, v0 = rock.speed * 1000, mass = (PI / 6) * rho * L ** 3, energy = 0.5 * mass * v0 * v0; // (1)
  const { breaks, burst, v } = entry(rock), left = 0.5 * mass * v * v, given = burst > 0 ? energy - left : left, Mt = given / MT;
  let crater: Hit['crater'] = null;
  if (!burst) {
    const first = 1.161 * (rho / ground) ** (1 / 3) * L ** 0.78 * v ** 0.44 * G ** -0.22 * s ** (1 / 3), simple = first < 2560, width = simple ? 1.25 * first : (1000 * 1.17 * (first / 1000) ** 1.13) / 3.2 ** 0.13; // (21), (22), (27)
    const deep = first / (2 * sqrt(2)), rim = (0.07 * first ** 4) / width ** 3, filled = 2.8 * 0.032 * width ** 3 * ((deep + rim) / (deep * width ** 2)); // (25), (48), (24)
    crater = { width, first, simple, depth: simple ? deep + rim - filled : 1000 * 0.4 * (width / 1000) ** 0.3 }; // (26), (28)
  }
  const hot = !burst && v >= 15000, fireball = burst || !hot ? 0 : 0.002 * given ** (1 / 3), glows = fireball ? (3e-3 * given) / (2 * PI * fireball ** 2 * 5.67e-8 * 3000 ** 4) : 0; // (32), (35)
  const quake = burst ? 0 : 0.67 * log10(given) - 5.87; // (40)
  const kt = given / (MT / 1000), third = kt ** (1 / 3), zb1 = burst / third;
  const push = (r: number): number => { // (54) to (58)
    const r1 = max(r, 1) / third, far = (rx: number): number => ((75000 * rx) / (4 * r1)) * (1 + 3 * (rx / r1) ** 1.3); if (!burst) return far(290);
    // Tests with bombs end at 550 m for 1 kiloton. Higher up: the same fall with distance, along the straight line from the burst. Both agree at 550 m within 4%.
    if (zb1 >= 550) { const d = Math.hypot(r1, zb1); return ((75000 * 290) / (4 * d)) * (1 + 3 * (290 / d) ** 1.3); }
    const edge = (550 * zb1) / (1.2 * (550 - zb1)); return r1 > edge ? far(289 + 0.65 * zb1) : 3.14e11 * zb1 ** -2.6 * exp(-34.87 * zb1 ** -1.73 * r1);
  };
  const wind = (r: number): number => { const p = push(r) / P0; return ((5 * p) / 7) * (SOUND / sqrt(1 + (6 * p) / 7)); }; // (59)
  const heat = (r: number): number => { // (34), (36), (37)
    if (!fireball) return 0; const h = (1 - cos(r / EARTH_R)) * EARTH_R; if (h >= fireball || r > (PI / 2) * EARTH_R) return 0; const d = acos(h / fireball), part = (2 / PI) * (d - (h / fireball) * sin(d)); return (part * 3e-3 * given) / (2 * PI * r * r);
  };
  const shake = (r: number): number => { const km = r / 1000; return burst ? 0 : km < 60 ? quake - 0.0238 * km : km < 700 ? quake - 0.0048 * km - 1.1644 : quake - 1.66 * log10(r / EARTH_R) - 6.399; }; // (41)
  const debris = (r: number): number => (crater && !(given < 200 * MT && r > fireball && r > crater.width) ? crater.first ** 4 / (112 * r ** 3) : 0); // (47); small ones cannot throw through the air
  const least = Mt ** (1 / 6) * 1e6; // (39), table 1
  return { rock, mass, energy, megatons: energy / MT, breaks, burst, speed: v / 1000, given, crater, fireball, glows, bright: fireball ? fireball / v : 0, quake, every: 109 * (energy / MT) ** 0.78, push, wind, heat, shake, debris, // (3), (33)
    reach: { panes: reachOf(push, 500), windows: reachOf(push, 6900), wood: reachOf(push, 26800), trees: reachOf(wind, 62), burns: reachOf(heat, 0.42 * least), fires: reachOf(heat, 0.33 * least), felt: burst ? 0 : reachOf(shake, 3) } }; // tables 4, 1, 2; panes: the first windows break at 500 Pa (Popova and others 2013, Chelyabinsk; Gi and Brown 2018)
}

/** Seconds until what is thrown out lands r metres away, thrown at 45 degrees. (49) to (52); good to a quarter of the way round Earth. */
export function flight(r: number): number {
  const D = min(r / EARTH_R, PI / 2 - 1e-3), v2 = (2 * G * EARTH_R * tan(D / 2)) / (1 + tan(D / 2)), q = v2 / (G * EARTH_R), e = -sqrt(0.5 * ((q - 1) ** 2 + 1)), a = v2 / (2 * G * (1 - e * e));
  return ((2 * a ** 1.5) / sqrt(G * EARTH_R ** 2)) * (2 * atan(sqrt((1 - e) / (1 + e)) * tan(D / 4)) - (e * sqrt(1 - e * e) * sin(D / 2)) / (1 + e * cos(D / 2)));
}
