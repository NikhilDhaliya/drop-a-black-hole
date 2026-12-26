// A star is wrapped in thin sheets that catch its light: a swarm, as Dyson meant it. SI units inside. Sources, checks, guesses: docs/credits-shell.md.
// Laws: light, heat, weight, orbits. From a published plan (Armstrong and Sandberg 2013): how the work feeds itself. Added here: a digging site cannot get rid of its heat faster than hot ground glows.
import { REAL_STARS } from './experiments.ts';
import { plain, span } from './facts.ts';
import type { Fact } from '../types.ts';

const { sqrt, log, log10, PI, min, max, abs } = Math;
const clamp = (x: number, a = 0, b = 1): number => min(b, max(a, x));
export const G = 6.6743e-11, C = 299_792_458, SB = 5.670374e-8, AU = 1.495978707e11, YEAR = 31_557_600;
export const SUN = { L: 3.828e26, m: 1.98841e30, R: 6.957e8 };
/** All the energy people use, on average: just over 600 exajoules in 2025 (Statistical Review of World Energy 2026). */
export const PEOPLE = 600e18 / YEAR;

export interface Star { id: string; name: string; its: string; m: number; R: number; T: number; L: number /* all in Suns, T in K */ }
const real = (id: string, name: string, its: string): Star => { const s = REAL_STARS[id]; return { id, name, its, m: s.m, R: s.R, T: s.T, L: s.L }; };
export const STARS: Star[] = [
  { id: 'sun', name: 'the Sun', its: 'The Sun', m: 1, R: 1, T: 5772, L: 1 },
  real('proxima', 'Proxima', 'Proxima'),
  { id: 'arcturus', name: 'Arcturus', its: 'Arcturus', m: 1.08, R: 25.4, T: 4286, L: 25.4 ** 2 * (4286 / 5772) ** 4 },
];

export interface Source { id: string; name: string; its: string; a: number /* AU from the Sun; round another star as far as gives it the same light */; m: number; r: number; many: boolean /* loose rocks: nothing to lift them out of, and no lack of ground to cool */ }
export const SOURCES: Source[] = [
  { id: 'mercury', name: 'Mercury', its: 'Mercury', a: 0.387, m: 3.301e23, r: 2.4397e6, many: false },
  { id: 'asteroids', name: 'the asteroids', its: 'The asteroids', a: 2.7, m: 2.39e21, r: 4.7e5, many: true },
  { id: 'earth', name: 'Earth', its: 'Earth', a: 1, m: 5.972e24, r: 6.371e6, many: false },
];
/** From the plan of 2013: a third of the light becomes useful power, a tenth of that moves material, five years from the ground to a finished sheet in its place, half of a world is of use, and it all begins with one square kilometre. */
export const PLAN = { useful: 1 / 3, moves: 0.1, wait: 5 * YEAR, half: 0.5, first: 1e6 };
/** The ground may get this hot, K: rock begins to melt at about 1,000 °C. As much heat stays in it as goes into lifting. */
export const HOT = 1273;
/** Iron melts, K. */
export const MELTS = 1811;

// ---- light, heat, weight
/** Light on a square metre that faces the star, W, `d` metres away. */
export const flux = (s: Star, d: number): number => (s.L * SUN.L) / (4 * PI * d * d);
/** Temperature of black sheets that catch the share `f` of the light, all at one distance. Each gives off heat from both sides; what goes inwards meets other sheets, or leaves through the gaps on the other side.
 *  A lonely sheet: flux / 2 on each side. A closed shell: only the outside counts. */
export const warmth = (s: Star, d: number, f: number): number => (flux(s, d) / (SB * (2 - f))) ** 0.25;
/** So heavy, kg on a square metre, is a sheet that the light of its star just holds up, at any distance: both light and weight fall with the square of the distance. It drinks in all light; a mirror could weigh twice that. */
export const floats = (s: Star): number => (s.L * SUN.L) / (4 * PI * G * s.m * SUN.m * C);
/** The share of the light that is caught. On crossing paths sheets shade each other by chance; sheets that stand still can lie side by side. `a`: all sheets together, in spheres. */
export const caughtBy = (a: number, still: boolean): number => (still ? min(1, a) : -Math.expm1(-a));
export const FULL = 0.99; // a swarm on crossing paths never catches quite all of it: the work ends here
/** On Kardashev's scale, as Sagan wrote it: 1 for a planet's power, 2 for a star's, 3 for a galaxy's. */
export const kardashev = (watts: number): number => (log10(watts) - 6) / 10;

// ---- the plan
export interface Plan {
  star: Star; from: Source; r: number /* metres */; asked: number /* AU */; pushed: '' | 'melts'; weight: number /* kg/m², as asked */; real: number /* as it has to be */; beta: number /* push of light / pull of the star */; still: boolean; cooled: boolean;
  sphere: number /* m² */; goal: number /* spheres of sheets wanted */; raw: number /* kg that must be dug for it */; enough: boolean;
  t: Float64Array; a: Float64Array; dug: Float64Array; n: number; /** when it is finished, seconds */ end: number; /** spheres of sheets at the end */ last: number; caught: number;
  /** spheres of sheets when the ground is as hot as it may be; 0 if it never is */ brake: number; /** hottest ground until half of the world is gone, K */ ground: number; /** seconds in which the sheets double while nothing holds the work back */ double: number;
}
export interface Wish { star: string; far: number /* AU */; weight: number /* g/m² */; from: string; cooled: boolean }
/** Energy to change from one circle round the star to another, J/kg: two pushes, one at each end. */
function move(s: Star, from: number, to: number): number {
  const mu = G * s.m * SUN.m, a = (from + to) / 2; if (abs(from - to) < 0.02 * from) return 0;
  const one = sqrt(mu * (2 / from - 1 / a)) - sqrt(mu / from), two = sqrt(mu / to) - sqrt(mu * (2 / to - 1 / a)); return (one * one + two * two) / 2;
}
/** Where such a world stands round this star, metres: as warm as at home. */
export const homeOf = (s: Star, b: Source): number => b.a * AU * sqrt(s.L);
/** What sunlight alone gives a square metre of its ground, W, day and night together. */
const shine = (b: Source): number => SUN.L / (4 * PI * (b.a * AU) ** 2) / 4;
/** Hot ground can lose no more heat than this, so no more can be lifted, kg/s. The size of the world cancels out: only how dense it is counts. */
export const digLimit = (b: Source): number => (b.many ? Infinity : (3 * (SB * HOT ** 4 - shine(b))) / (G * (b.m / ((4 / 3) * PI * b.r ** 3))));

export function makePlan(w: Wish): Plan {
  const star = STARS.find((s) => s.id === w.star) ?? STARS[0], from = SOURCES.find((s) => s.id === w.from) ?? SOURCES[0], asked = max(0.001, w.far);
  // no closer than iron can bear in a finished shell
  const nearest = sqrt((star.L * SUN.L) / (4 * PI * SB * (MELTS - 40) ** 4)), r = max(asked * AU, nearest), pushed = r > asked * AU * 1.001 ? 'melts' : '';
  const weight = max(1e-4, w.weight / 1000), least = floats(star), still = weight <= least, real = max(weight, least), beta = min(1, least / weight), sphere = 4 * PI * r * r;
  const goal = still ? 1 : -log(1 - FULL), want = (goal * sphere * real) / PLAN.half, all = min(from.m, want), enough = want <= from.m;
  const first = PLAN.first / sphere, per = PLAN.half / (real * sphere), last = max(first, first + all * per);
  const lift = (left: number): number => (from.many ? 5e4 : ((G * from.m) / from.r) * (left / from.m) ** (2 / 3)), home = homeOf(star, from), shift = move(star, home, r) * PLAN.half, cap = w.cooled ? digLimit(from) : Infinity;
  const k = (PLAN.moves * PLAN.useful * flux(star, r) * PLAN.half) / (real * (lift(from.m) + shift)); let s = 1 / PLAN.wait; for (let i = 0; i < 60; i++) s = (s + log(max(1.0001, k / s)) / PLAN.wait) / 2; // each sheet waits five years for its children: s · e^(five years · s) = k
  const T: number[] = [0], A: number[] = [first], D: number[] = [0]; let t = 0, dug = 0, back = 0, brake = 0, ground = 0;
  // what was dug five years ago is a finished sheet now
  const ready = (now: number): number => { const at = now - PLAN.wait; if (at <= 0) return 0; while (back < T.length - 2 && T[back + 1] < at) back++; const u = clamp((at - T[back]) / max(1e-9, T[back + 1] - T[back])); return D[back] + (D[back + 1] - D[back]) * u; };
  for (let i = 0; i < 20_000; i++) {
    const have = first + ready(t) * per, p = PLAN.useful * star.L * SUN.L * (ready(t) > 0 ? caughtBy(have, still) : (PLAN.first / (4 * PI * home * home))), cost = lift(max(1e-9 * from.m, from.m - dug)), rate = dug < all ? min((PLAN.moves * p) / (cost + shift), cap) : 0;
    if (!from.many && dug < all) { const now = from.r * ((from.m - dug) / from.m) ** (1 / 3); if (dug <= 0.5 * from.m) ground = max(ground, ((rate * cost) / (4 * PI * now * now) + shine(from)) ** 0.25 / SB ** 0.25); } if (!brake && rate === cap && dug < all) brake = have;
    const year = t / YEAR, grow = rate / max(dug, 1e-9), dt = dug < all ? min((all - dug) / max(rate, 1e-30) /* not a day longer than the last rock takes */, year < 60 ? 0.05 * YEAR : Infinity, max(0.02 * YEAR, min(0.04 / grow, 0.05 * t + 0.05 * YEAR))) : PLAN.wait / 40;
    dug = dug + rate * dt >= all * (1 - 1e-12) ? all : dug + rate * dt; t += dt; T.push(t); D.push(dug); A.push(max(A[A.length - 1], first + ready(t) * per)); if (dug >= all && T[T.length - 1] - PLAN.wait >= T[D.indexOf(all)]) break;
  }
  A[A.length - 1] = last; const n = T.length;
  return { star, from, r, asked, pushed, weight, real, beta, still, cooled: w.cooled, sphere, goal, raw: want, enough, t: Float64Array.from(T), a: Float64Array.from(A), dug: Float64Array.from(D), n, end: T[n - 1], last, caught: caughtBy(last, still), brake, ground, double: Math.LN2 / s };
}
/** Seconds since the first sheet, when there are `a` spheres of them. */
export function whenAt(p: Plan, a: number): number { let lo = 0, hi = p.n - 1; if (a >= p.last) return p.end; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (p.a[m] <= a) lo = m; else hi = m; } const x = p.a[lo], y = p.a[hi]; return y > x ? p.t[lo] + (p.t[hi] - p.t[lo]) * clamp((a - x) / (y - x)) : p.t[hi]; }
const dugAt = (p: Plan, t: number): number => { let lo = 0, hi = p.n - 1; if (t >= p.end) return p.dug[hi]; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (p.t[m] <= t) lo = m; else hi = m; } return p.dug[lo] + (p.dug[hi] - p.dug[lo]) * clamp((t - p.t[lo]) / max(1, p.t[hi] - p.t[lo])); };
/** One turn round the star, seconds. The push of the light carries part of the weight, so light sheets circle more slowly. */
export const yearOf = (p: Plan): number => (p.still ? Infinity : 2 * PI * sqrt(p.r ** 3 / (G * p.star.m * SUN.m * (1 - p.beta))));

// ---- the time line: first by doublings, then by the light that is caught
/** From IN to HEAT the camera is inside, where the star shines as before. */
export const WAIT = 0.02, RINGS = 0.3, DONE = 0.66, IN = 0.715, HEAT = 0.8, SEARCH = 0.92;
const ease = (u: number): number => u * u * (3 - 2 * u);
/** Spheres of sheets when the wide view begins. */
const early = (p: Plan): number => max(p.a[0] * 1.5, min(1e-2, p.last * 0.02));
export function sheetsAt(p: Plan, at: number): number {
  const a0 = p.a[0], a1 = early(p); if (at <= WAIT) return a0; if (at < RINGS) return a0 * (a1 / a0) ** ((at - WAIT) / (RINGS - WAIT)); if (at >= DONE) return p.last;
  const u = (at - RINGS) / (DONE - RINGS), f1 = caughtBy(a1, p.still), f = f1 + (p.caught - f1) * (0.45 * u * u + 0.55 * ease(u)); return p.still ? min(p.last, f) : min(p.last, -log(max(1e-12, 1 - f)));
}
/** The place on the time line where so many sheets are there. */
export function placeOf(p: Plan, a: number): number { let lo = 0, hi = DONE; for (let i = 0; i < 44; i++) { const m = (lo + hi) / 2; if (sheetsAt(p, m) < a) lo = m; else hi = m; } return hi; }
export interface Moment { at: number; t: number; a: number; f: number; power: number /* W caught */; T: number /* of the sheets */; dug: number /* share of the world */; ground: number /* K */; light: number /* share that still gets out as light */; double: number }
export function momentAt(p: Plan, at: number): Moment {
  const a = sheetsAt(p, at), t = at < WAIT ? (at / WAIT) * PLAN.wait : max(PLAN.wait, whenAt(p, a)), f = at >= DONE ? p.caught : caughtBy(a, p.still), dug = dugAt(p, t), d2 = dugAt(p, t + 0.02 * YEAR), rate = (d2 - dug) / (0.02 * YEAR);
  const left = max(1e-9, 1 - dug / p.from.m), size = p.from.r * left ** (1 / 3), cost = ((G * p.from.m) / p.from.r) * left ** (2 / 3);
  return { at, t, a, f, power: f * p.star.L * SUN.L, T: warmth(p.star, p.r, f), dug: dug / p.from.m, ground: p.from.many ? 0 : (((rate * cost) / (4 * PI * size * size) + shine(p.from)) / SB) ** 0.25, light: 1 - f, double: p.double };
}
/** How much warmth reaches Earth, today = 1, and how much light. `inside`: Earth lies inside the shell. A shell outside Earth's path keeps the heat in. */
export function earthGets(p: Plan, f: number): { warmth: number; light: number; inside: boolean } { const d = p.r / AU, inside = d > 1; return { inside, light: inside ? 1 : 1 - f, warmth: !inside ? 1 : 1 + (4 * f) / ((2 - f) * d * d) }; }
/** How many times stronger than the best steel (2 GPa) one solid ball round the star would have to be, only not to be crushed by its own weight. */
export const solid = (p: Plan): number => (G * p.star.m * SUN.m * 7870) / (2 * p.r) / 2e9;

// ---- words
const degrees = (K: number): string => `${Math.round(K - 273.15) < 0 ? 'minus ' : ''}${plain(abs(Math.round(K - 273.15)))} °C`;
const share = (x: number): string => (x <= 0 ? 'none' : x >= 0.9995 ? 'all of it' : x > 0.985 ? `${plain(100 * x, 3)}%` : x >= 0.0095 ? `${plain(100 * x, 2)}%` : x > 1e-9 ? `1 part in ${plain(1 / x, 2)}` : 'almost nothing');
const area = (m2: number): string => `${plain(m2 / 1e6, 3)} km²`;
const time = (s: number): string => span(s / YEAR < 100 ? s / YEAR : Number((s / YEAR).toPrecision(2)));
const LIKE: [number, string][] = [[1.9, 'like gold leaf'], [10, 'like a sail that flies on sunlight'], [43, 'like kitchen foil'], [80, 'like office paper'], [250, 'like a postcard'], [1000, 'like plastic one millimetre thick'], [3900, 'like iron half a millimetre thick']];
export const like = (g: number): string => { let best = LIKE[0]; for (const l of LIKE) if (abs(log(l[0] / g)) < abs(log(best[0] / g))) best = l; return abs(log(best[0] / g)) < 0.5 ? best[1] : g < 1.2 ? 'lighter than gold leaf' : ''; };
/** One large power station gives about a gigawatt. */
const People = (w: number): string => { const x = w / PEOPLE; return x < 0.01 ? (w < 0.95e9 ? 'less than one large power station' : `as much as ${plain(w / 1e9, 2)} large power stations`) : x < 0.95 ? `${plain(100 * x, 2)}% of what all people use` : `${x < 1e15 ? plain(x, 2) : `${plain(x / 1e15, 2)} million billion`} times what all people use`; };
/** Earth is still there, and not in the way of the sheets. */
const hasEarth = (p: Plan): boolean => p.star.id === 'sun' && p.from.id !== 'earth' && abs(p.r / AU - 1) > 0.04;
const warmer = (x: number): string => (x < 1.005 ? 'as much warmth as now' : `${plain(x, x < 1.1 ? 3 : 2)} times today’s warmth`);
/** How bright a day on Earth is with this share of the light. Full sun gives about 100,000 lux, a cloudy noon 1,000 to 2,000. */
const dayWith = (light: number): string => (light < 5e-4 ? 'It is night all day long.' : light < 0.004 ? 'As dark as at sunset.' : light < 0.03 ? 'About as bright as a cloudy day.' : light < 0.95 ? 'The sheets give off as heat what they take as light.' : 'Hardly anything changes there.');
const cap = (s: string): string => s.slice(0, 1).toUpperCase() + s.slice(1);
/** What the sheets are made of. Another star has no Mercury, but it may have a world like it. */
const world = (p: Plan): string => (p.star.id === 'sun' ? p.from.name : p.from.many ? 'asteroids like ours' : `a world like ${p.from.its}`);
const are = (p: Plan): string => (p.from.many ? 'are' : 'is');

export function clockAt(p: Plan, m: Moment): string { return m.at >= DONE ? `${p.enough ? 'Finished' : 'The material is used up'} after ${time(p.end)}${m.at >= HEAT ? ', seen by its heat' : ''}` : m.t < 0.5 * YEAR ? 'The first sheet' : `${time(m.t)} after the first sheet`; }
export function nowAt(p: Plan, m: Moment): string {
  const { at, f } = m, B = world(p), S = p.star.name, away = p.from.id === 'earth' && p.star.id === 'sun' ? 'Nobody could live on Earth any more. ' : '';
  if (at < 0.1) return `Machines turn rock from ${B} into thin sheets that catch the light of ${S}. The power goes into making more sheets.`;
  if (at < RINGS) return p.brake && m.a >= p.brake ? `The ground is now so hot from the digging that it almost melts. They cannot dig any faster. ${away}`.trim() : `Every new sheet helps to make the next. So their number doubles, again and again.`;
  if (at < DONE) {
    if (p.pushed && at < 0.4) return `Any closer to ${S}, and iron sheets would melt. So they stay ${plain(p.r / AU, 2)} AU away.`;
    if (p.still) return f < 0.5 ? `These sheets are so light that the light of ${S} alone holds them up. They do not circle. They hang still.` : 'The sheets hang side by side, and the gaps close.';
    return f < 0.35 ? 'Not one solid ball, but a swarm. Each sheet goes its own way round, so nothing has to hold it up.' : f < 0.62 ? `About half of the light is caught. From outside, ${S} grows dim.` : 'Sheets shade each other now. The last gaps are the hardest to fill.';
  }
  if (at < HEAT) {
    if (at >= IN && f > 0.55) return `Behind the sheets ${S} shines as brightly as ever. ${f >= 0.9995 ? 'Its light just does not get out.' : `Only ${share(1 - f)} of its light finds a way out.`}`;
    if (f <= 0.9) return `There is nothing left to build with. ${f < 0.0005 ? 'Almost all' : cap(share(1 - f))} of the light still gets out.`;
    return `${f >= 0.9995 ? `From outside, the light of ${S} is gone.` : `From outside, ${S} is ${plain(1 / (1 - f), 2)} times dimmer.`}${m.T > 900 ? ' What you see now is the glow of the hot sheets.' : ''}`;
  }
  if (f < 0.01) return at < SEARCH ? 'The light that was caught leaves again as heat. With so few sheets, nobody far away would notice.' : 'Astronomers search for stars with too little light and too much heat. They would miss this one.';
  if (at < SEARCH) return m.T > 900 ? 'All the light that was caught leaves again as heat. These sheets are so hot that an eye would see them glow.' : 'All the light that was caught leaves again as heat. Here you see that heat. It carries just as much power as the light did.';
  return 'Astronomers search for stars like this, with too little light and too much heat. Nobody has found one.';
}
export function basisAt(p: Plan, m: Moment): string {
  if (m.at >= HEAT) return m.T > 900 ? 'Allowed by the laws of nature, never seen' : `Allowed by the laws of nature, never seen${m.f < 0.01 ? '' : '. The colour is made up: no eye could see this glow'}`;
  return m.at < RINGS ? `How fast machines could do it is a guess${p.cooled ? '' : '. This plan of 2013 leaves out the heat of the digging'}. The sheets are drawn far too large` : `Allowed by the laws of nature, never seen. The speed is a guess${m.f > 0.35 && m.f < 0.97 && p.caught > 0.9 && m.at < DONE ? '. The beams would show only in dust' : ''}`;
}
export function factsAt(p: Plan, m: Moment): Fact[] {
  const { at, f } = m, out: Fact[] = [], S = p.star.name, B = world(p), g = p.weight * 1000;
  if (at < RINGS) {
    const A = m.a * p.sphere, w = m.a <= p.a[0] * 1.001 ? (PLAN.first * SUN.L) / (4 * PI * (p.from.a * AU) ** 2) : m.power, braked = p.brake > 0 && m.a > p.brake;
    out.push({ label: 'Sheets so far', value: area(A), note: at <= WAIT ? 'It takes five years until the next ones are ready.' : (braked ? 'From here on the heat of the ground sets the pace.' : `On average they double every ${time(m.double)}.`) });
    out.push({ label: 'Useful power', value: People(w * PLAN.useful), note: 'A third of the light they catch.' });
    if (!p.from.many) out.push({ label: `The ground of ${B}`, value: degrees(m.ground), note: p.cooled ? 'The work heats it. Rock begins to melt at about 1,000 °C.' : p.ground > 2000 ? `With half of it gone it would be at ${degrees(Number(p.ground.toPrecision(2)))}. The plan did not count this.` : 'The work heats it.' });
    out.push({ label: 'One square metre weighs', value: `${plain(p.real * 1000)} g`, note: p.still && g < p.real * 990 ? `Any lighter, and the light of ${S} would blow it away.` : p.beta > 0.2 ? (p.still ? 'Light alone can hold it up.' : `Light carries ${share(p.beta)} of its weight.`) : `${cap(like(g)) || 'Thin metal and glass'}.` });
    return out;
  }
  const small = f < 0.0095;
  out.push(at < HEAT ? { label: 'Light caught', value: share(f), note: p.enough || at < DONE ? (p.still || m.a < 1.05 ? undefined : `It takes ${plain(m.a, 2)} layers of sheets, because they shade each other.`) : `It would take ${plain(p.goal / p.last, 2)} times as many sheets to finish.` } : { label: 'What gets out', value: f >= 0.9995 ? 'only heat' : f < 0.0005 ? 'almost all as light' : `${share(1 - f)} as light, ${small ? 'the rest' : share(f)} as heat`, note: f >= 0.9995 ? 'As much power as the light had.' : 'Together as much power as before.' });
  if (at >= DONE && hasEarth(p)) { const e = earthGets(p, f); out.push({ label: 'Earth would get', value: e.inside ? warmer(e.warmth) : e.light < 5e-4 ? 'as much warmth, no daylight' : e.light > 0.9995 ? 'as much warmth and light as now' : `as much warmth, ${share(e.light)} of the light`, note: e.inside ? (e.warmth < 1.005 ? 'It lies inside, but there are too few sheets to matter.' : 'It lies inside, and the hot sheets shine back on it.') : dayWith(e.light) }); }
  out.push({ label: 'Power caught', value: People(m.power), note: `${kardashev(m.power).toFixed(1)} on Kardashev’s scale. People are at 0.7, all of the Sun is 2.1.` });
  out.push({ label: 'Heat of the sheets', value: degrees(m.T), note: m.T > MELTS - 60 ? 'Almost the heat at which iron melts.' : f < 0.5 ? 'Each gives off heat from both sides.' : 'They warm each other. Only the outside can cool.' });
  if (at < 0.5 && p.pushed) out.push({ label: 'Distance', value: `${plain(p.r / AU, 2)} AU`, note: 'Any closer, and iron would melt.' });
  else if (at < 0.5 && !p.still) out.push({ label: 'Why no solid ball', value: 'It would drift', note: `Inside a ball the pulls cancel out, so nothing keeps it round ${S}. And it would need steel ${plain(solid(p), 1)} times stronger than ours.` });
  else if (at < 0.5) out.push({ label: 'One square metre weighs', value: `${plain(p.real * 1000)} g`, note: `At this weight the push of the light is as strong as the pull of ${S}, at any distance.` });
  out.push({ label: p.star.id === 'sun' ? `Used of ${B}` : 'Material used', value: m.dug > 0.9995 ? 'all' : share(m.dug), note: p.enough ? undefined : m.at >= DONE ? 'Half of it is of use.' : 'It will not be enough.' });
  if (at >= 0.5 && at < DONE) out.push({ label: 'Once round takes', value: p.still ? 'They hang still' : time(yearOf(p)) });
  if (at >= DONE) {
    out.push({ label: 'It took', value: time(p.end), note: p.cooled ? (p.brake ? `The heat of the digging sets the pace.${p.star.id === 'sun' && p.from.id === 'mercury' && p.end > 60 * YEAR ? ' A plan of 2013 left it out and came to 31 years.' : ''}` : undefined) : `The authors of the plan came to 31 years, until all of Mercury is dug up. They left out how hot the work makes it.` });
  }
  return out;
}
/** Round words for the time line: what happens when. */
export function eventsOf(p: Plan): { at: number; when: string; text: string }[] {
  const out: { at: number; when: string; text: string }[] = [{ at: 0, when: 'start', text: 'One square kilometre of sheets begins to work' }], say = (a: number, text: string): void => { if (a > p.a[0] && a < p.last) out.push({ at: placeOf(p, a), when: time(whenAt(p, a)), text }); };
  const enough = PEOPLE / PLAN.useful / flux(p.star, p.r); say(enough / p.sphere, `${area(enough)} of sheets: as much power as all people use today`);
  if (p.brake) say(p.brake, `The ground of ${world(p)} is close to melting. They cannot dig any faster`);
  const layer = (f: number): number => (p.still ? f : -log(1 - f)); if (p.caught > 0.012) say(layer(0.01), `One hundredth of the light is caught`); if (p.caught > 0.52) say(layer(0.5), 'Half of the light is caught');
  out.push({ at: DONE, when: time(p.end), text: p.enough ? `${p.still ? 'All' : '99%'} of the light is caught, with ${share(p.raw / p.from.m)} of ${world(p)}` : `${cap(world(p))} ${are(p)} used up. ${share(p.caught)} of the light is caught` });
  if (hasEarth(p) && p.caught > 0.005) { const e = earthGets(p, p.caught); out.push({ at: DONE + 0.03, when: 'then', text: e.inside ? `Earth lies inside. The hot sheets shine back on it, and it gets ${warmer(e.warmth)}` : `Earth gets as much warmth as before, but ${e.light < 5e-4 ? 'no daylight' : `only ${share(e.light)} of the light${e.light > 0.004 && e.light < 0.03 ? ', like a cloudy day' : ''}`}` }); }
  out.push({ at: HEAT + 0.07, when: 'so far', text: 'Of 100,000 galaxies, none hides more than 85% of its starlight (2015)' }, { at: SEARCH, when: 'so far', text: 'In 2024 seven of 5 million stars looked odd. For at least three, the heat seems to come from a galaxy far behind them' }); return out.sort((a, b) => a.at - b.at);
}
