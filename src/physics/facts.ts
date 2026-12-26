// Numbers in words. Every value comes from the state of the world at this moment.
import { GM, AU_KM, SUN_R, SUN_KG, EARTH_M, YEAR_S } from '../types.ts';
import type { Body, Fact, StarState, V3, WorldEvent } from '../types.ts';
import { zoneOf } from './life.ts';
import { World, mainStar, rocheDistance } from './world.ts';

const { sqrt, abs, PI, max, round } = Math;
const EARTH_R = 6371.0084; // km
const shines = (b: Body): boolean => b.kind === 'star' || b.kind === 'whitedwarf' || b.kind === 'neutron';

/** Three figures, with thousands marks: 0.0184, 12.7, 1,410, 38,300,000. Very large or small ones in words or powers. */
export function plain(x: number, digits = 3): string {
  if (!Number.isFinite(x)) return 'no end';
  if (x === 0) return '0';
  const a = abs(Number(x.toPrecision(digits))); // rounded first, so that 999.9 million becomes 1 billion
  if (a >= 1e6 && a < 1e15) {
    const [k, w] = a >= 1e12 ? [1e12, 'trillion'] : a >= 1e9 ? [1e9, 'billion'] : [1e6, 'million'];
    return `${plain(x / k, digits)} ${w}`;
  }
  if (a >= 1e15 || a < 1e-4) {
    const two = Number(x.toPrecision(2)), e = Math.floor(Math.log10(abs(two)) + 1e-12);
    return `${(two / 10 ** e).toFixed(1)} × 10${String(e).replace(/./g, (c) => '⁰¹²³⁴⁵⁶⁷⁸⁹'[+c] ?? '⁻')}`;
  }
  const d = max(0, digits - 1 - Math.floor(Math.log10(a) + 1e-12)), q = 10 ** max(0, Math.floor(Math.log10(a)) + 1 - digits);
  return (round(x / q) * q === 0 ? x : d ? x : round(x / q) * q).toLocaleString('en-US', { maximumFractionDigits: d });
}

/** A length of time in words, from microseconds to 1e30 years. */
export function span(years: number): string {
  if (!Number.isFinite(years)) return 'for ever';
  const s = abs(years) * YEAR_S, sign = years < 0 ? 'minus ' : '';
  if (s === 0) return '0 seconds';
  const say = (v: number, unit: string, dp = v < 9.95 ? 1 : 0): string => {
    const t = Number(v.toFixed(dp));
    return `${sign}${t.toLocaleString('en-US')} ${unit}${t === 1 ? '' : 's'}`;
  };
  if (s < 0.9995e-3) return say(s * 1e6, 'microsecond');
  if (s < 0.0995) return say(s * 1e3, 'millisecond');
  if (s < 0.995) return say(s, 'second', 2);
  if (s < 119.5) return say(s, 'second');
  if (s < 119.5 * 60) return say(s / 60, 'minute', 0);
  if (s < 47.5 * 3600) return say(s / 3600, 'hour', 0);
  const d = s / 86400;
  if (d < 729.5) return say(d, 'day', d < 9.95 ? 1 : 0);
  const y = abs(years);
  if (y < 9999.5) return say(y, 'year', y < 99.5 ? 1 : 0);
  if (y < 999500) return `${sign}${(Number(y.toPrecision(3))).toLocaleString('en-US')} years`;
  for (const [k, w] of [[1e6, 'million'], [1e9, 'billion'], [1e12, 'trillion'], [1e15, 'thousand trillion'], [1e18, 'million trillion']] as [number, string][]) {
    if (y < k * 999.5) return `${sign}${Number((y / k).toPrecision(y / k < 10 ? 2 : 3)).toLocaleString('en-US')} ${w} years`;
  }
  return `${sign}${plain(y)} years`;
}

/** A length in AU, in the unit that suits it. */
export function far(au: number): string {
  const km = au * AU_KM;
  if (km < 1e-6) return `${plain(km * 1e6)} mm`;
  if (km < 1e-3) return km < 1e-5 ? `${plain(km * 1e6)} mm` : `${plain(km * 1e5)} cm`;
  if (km < 1) return `${plain(km * 1000)} m`;
  if (au < 0.1) return `${plain(km)} km`;
  if (au < 20000) return `${plain(au)} AU`;
  return count(au / 63241.077, 'light year');
}

const speed = (k: number): string => (k > 0.1 * 299792.458 ? `${k > 0.995 * 299792.458 ? 'more than 99' : plain(k / 2997.92458, 2)}% of the speed of light` : k < 0.1 ? `${plain(k * 1000)} m/s` : `${plain(k)} km/s`);
/** Against an average: on an oval orbit the value of this very day is not 1. */
const times = (x: number, one: string): string => (abs(x - 1) < 0.015 ? `the same as ${one}` : x >= 1 ? `${plain(x)} times ${one}` : x > 0.0995 ? `${plain(x * 100, 2)}% of ${one}` : x > 0 ? `1/${plain(1 / x)} of ${one}` : 'none');
const count = (x: number, one: string): string => { const t = plain(x); return `${t} ${one}${t === '1' ? '' : 's'}`; };
const weight = (m: number): string => (m >= 0.05 ? count(m, 'Sun') : m >= 0.05 * EARTH_M ? count(m / EARTH_M, 'Earth') : count(m / 3.6943e-8, 'Moon'));
const minus = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const len = (a: V3): number => sqrt(a[0] ** 2 + a[1] ** 2 + a[2] ** 2);

export interface Orbit { around: Body; a: number; e: number; years: number; distance: number; bound: boolean }

/** The body that rules this one: the one in whose sphere of influence it is, among the heavier ones. */
export function ruler(world: World, b: Body): Body | undefined {
  let best: Body | undefined, q = Infinity;
  for (const o of world.bodies) {
    if (o === b || o.m <= b.m) continue;
    const d = len(minus(o.pos, b.pos)), k = (d * d) / o.m ** 0.8;
    if (k < q) { q = k; best = o; }
  }
  return best;
}

/** The orbit a body is on at this moment (a planet together with its moons). */
export function orbitOf(world: World, id: string): Orbit | null {
  const b = world.body(id), o = b && ruler(world, b);
  if (!b || !o) return null;
  let m = b.m, x: V3 = [b.pos[0] * b.m, b.pos[1] * b.m, b.pos[2] * b.m], v: V3 = [b.vel[0] * b.m, b.vel[1] * b.m, b.vel[2] * b.m];
  for (const k of world.bodies) {
    if (k === b || k.m >= b.m || ruler(world, k) !== b) continue;
    const r = len(minus(k.pos, b.pos)), u = len(minus(k.vel, b.vel));
    if (0.5 * u * u - (GM * world.gravity * (b.m + k.m)) / r > 0) continue;
    m += k.m;
    for (let c = 0; c < 3; c++) { x[c] += k.pos[c] * k.m; v[c] += k.vel[c] * k.m; }
  }
  // With another star nearer to the middle, it goes round the common middle of both.
  const all = [o, ...world.bodies.filter((k) => k !== o && k !== b && k.m > 0.01 * o.m && len(minus(k.pos, o.pos)) < len(minus(b.pos, o.pos)))], M = all.reduce((s, k) => s + k.m, 0);
  const mid = (q: 'pos' | 'vel'): V3 => [0, 1, 2].map((c) => all.reduce((s, k) => s + k[q][c] * k.m, 0) / M) as V3;
  const r3 = minus([x[0] / m, x[1] / m, x[2] / m], mid('pos')), v3 = minus([v[0] / m, v[1] / m, v[2] / m], mid('vel'));
  const mu = GM * world.gravity * (m + M), r = len(r3), a = 1 / (2 / r - len(v3) ** 2 / mu);
  const h = len([r3[1] * v3[2] - r3[2] * v3[1], r3[2] * v3[0] - r3[0] * v3[2], r3[0] * v3[1] - r3[1] * v3[0]]);
  const e = sqrt(max(0, 1 - (h * h) / (mu * a)));
  return { around: o, a, e, years: a > 0 ? 2 * PI * sqrt(a ** 3 / mu) : Infinity, distance: len(minus(b.pos, o.pos)), bound: a > 0 };
}

// Average distance from the Sun today (AU) and average surface temperature today (K; giants: where the air is as thick as ours)
const TODAY: Record<string, [au: number, kelvin: number, what: string]> = {
  mercury: [0.3871, 440, 'day and night side together'], venus: [0.7233, 737, 'if its thick air stays as it is'], earth: [1, 288, 'if the air stays as it is'],
  moon: [1, 250, 'day and night side together'], mars: [1.5237, 210, 'if its thin air stays as it is'],
  jupiter: [5.2026, 165, 'in the clouds, where the air is as thick as ours'], saturn: [9.5549, 134, 'in the clouds, where the air is as thick as ours'],
  uranus: [19.2184, 76, 'in the clouds, where the air is as thick as ours'], neptune: [30.1104, 72, 'in the clouds, where the air is as thick as ours'],
  pluto: [39.48, 44, 'day and night side together'], io: [5.2026, 110, 'between its volcanoes'], europa: [5.2026, 102, 'on the ice'],
  ganymede: [5.2026, 110, 'on the ice'], callisto: [5.2026, 134, 'on the ice'], titan: [9.5549, 94, 'if its thick air stays as it is'],
};
/** Heat a planet still gets from its own inside when it is dark, K. */
const INSIDE: Record<string, number> = { earth: 35, venus: 35, jupiter: 110, saturn: 90, neptune: 57, uranus: 45 };

/** Sunlight falling on a place, 1 = at 1 AU from today's Sun. */
export function sunlight(world: World, b: Body, star?: StarState): number {
  let s = 0;
  const main = mainStar(world);
  for (const o of world.bodies) {
    if (o === b || !shines(o)) continue;
    const L = o.L ?? (o === main && star ? star.L : 0), d = max(len(minus(o.pos, b.pos)), o.r);
    s += L / (d * d);
  }
  return s;
}

/** Strength of the tides on Earth, today = 1 (today: Moon 1 part, Sun 0.46). */
export function tidesOnEarth(world: World): number {
  const e = world.body('earth');
  if (!e) return 0;
  let s = 0;
  for (const o of world.bodies) if (o !== e) s += o.m / max(len(minus(o.pos, e.pos)), e.r) ** 3;
  const today = 3.6943e-8 / (384399 / AU_KM) ** 3 + 1;
  return (s * world.gravity) / today;
}

/** On a path so stretched, round a star, that light and heat change far too much over the year for one number. */
function stretched(world: World, b: Body): boolean { let o = orbitOf(world, b.id); if (o && b.kind === 'moon' && !shines(o.around)) o = orbitOf(world, o.around.id); return !!o && o.bound && o.e > 0.3 && shines(o.around); }

/** Sunlight averaged over a full turn, where the orbit is close to a circle: this sets the average temperature. */
function yearly(world: World, b: Body, now: number, star: StarState): number {
  let o = orbitOf(world, b.id);
  if (o && b.kind === 'moon' && !shines(o.around)) o = orbitOf(world, o.around.id);
  if (!o || !o.bound || o.e > 0.3 || !shines(o.around)) return now;
  const L = o.around.L ?? (o.around === mainStar(world) ? star.L : 0);
  return max(0, now + L * (1 / (o.a * o.a * sqrt(1 - o.e * o.e)) - 1 / (o.distance * o.distance)));
}

const GIANTS = ['jupiter', 'saturn', 'uranus', 'neptune'];
const celsius = (K: number): string => (K > 2000 ? `${plain(K - 273.15)} °C` : `${round(K - 273.15).toLocaleString('en-US').replace('-', '−')} °C`);
const cap = (s: string): string => s[0].toUpperCase() + s.slice(1);

/** What there is to know about a body right now. `star` is the state of the main star, used where the world has no light of its own. */
export function factsFor(world: World, id: string, star: StarState): Fact[] {
  const b = world.body(id);
  if (!b) return [];
  if (b.kind === 'hole') return aboutHole(world, b);
  if (shines(b)) return aboutStar(world, b, star);
  const out: Fact[] = [], G = world.gravity;
  const o = orbitOf(world, id), light = world.bodies.filter((x) => x !== b && (shines(x) || x.kind === 'hole')).sort((x, y) => y.m / len(minus(y.pos, b.pos)) ** 2 - x.m / len(minus(x.pos, b.pos)) ** 2)[0];
  const news = world.newsArrivesIn(id);
  if (news > 0) out.push({ label: 'Still being pulled', value: `for ${span(news / YEAR_S)}`, note: 'by what is no longer there: gravity travels at the speed of light' });
  if (o) {
    const moon = b.kind === 'moon' && !shines(o.around) && o.around.kind !== 'hole';
    const free = !shines(o.around) && o.around.kind !== 'hole' && !moon;
    if (!o.bound) out.push({ label: moon ? 'Its month' : 'Its year', value: 'It has none', note: free ? 'it flies straight on, with nothing to circle' : `too fast to come back to ${named(o.around)}` });
    else {
      const grazes = o.a * (1 - o.e) < o.around.r + b.r;
      out.push({ label: moon ? 'One turn takes' : 'Its year', value: span(o.years), note: grazes ? `if it did not hit ${named(o.around)} first` : o.e > 0.2 ? `between ${far(o.a * (1 - o.e))} and ${far(o.a * (1 + o.e))} from ${named(o.around)}` : undefined });
    }
    if (moon) out.push({ label: `Distance from ${named(o.around)}`, value: far(o.distance) });
  } else if (!news) out.push({ label: 'Its year', value: 'It has none', note: 'nothing left to circle' });
  if (light) {
    const d = len(minus(light.pos, b.pos));
    out.push({ label: `Distance from ${named(light)}`, value: far(d), note: / AU$/.test(far(d)) ? '1 AU is the distance from Earth to the Sun' : undefined });
  }
  const own = TODAY[id] ?? (b.look === 'earth' ? TODAY.earth : undefined), s = sunlight(world, b, star), rel = s * (own?.[0] ?? 1) ** 2;
  // light is no faster than gravity: until the news arrives the place is lit as before
  const late = news > 0 && s === 0;
  out.push(late ? { label: 'Sunlight', value: 'as before', note: 'the last light is still on its way' } : { label: 'Sunlight', value: times(rel, own ? 'its average today' : 'what Earth gets') });
  // today's temperature is measured with the heat from inside in it, so that part does not change with the light
  const mean = yearly(world, b, s, star) * (own?.[0] ?? 1) ** 2, inside = (INSIDE[id] ?? 30) ** 4;
  const T = (((own?.[1] ?? 278.3) ** 4 - inside) * mean + inside) ** 0.25, basis = own?.[2] ?? 'for a dark ball without air';
  if ((b.molten ?? 0) > 0.05) out.push({ label: 'Average temperature', value: 'Molten rock', note: 'the surface melted in the impact' });
  else if (!late && stretched(world, b)) out.push({ label: 'Temperature in today’s light', value: celsius(T), note: 'the path is so long and thin that no single number fits the whole year' });
  else if (!late) out.push({ label: 'Average temperature', value: celsius(T), note: mean < 0.5 || mean > 2 ? `${basis}, once it has settled` : basis });
  if (light) {
    const d = len(minus(light.pos, b.pos)), hole = light.kind === 'hole';
    const angle = 2 * Math.asin(Math.min(1, ((hole ? (3 * sqrt(3)) / 2 : 1) * light.r) / d)) * (180 / PI), sun = 2 * Math.asin(SUN_R / (own?.[0] ?? 1)) * (180 / PI), k = angle / sun;
    out.push({ label: `${cap(named(light))} in its sky`, value: angle < 1 / 60 ? 'a point' : `${plain(angle)}° wide`, note: angle < 1 / 60 ? undefined : hole ? 'the dark shadow; the Sun is 0.53° wide seen from Earth' : abs(k - 1) < 0.04 ? `as wide as ${own ? 'it looks from there today' : 'the Sun looks from Earth'}` : `${k > 1 ? `${plain(k, 2)} times` : `${plain(k * 100, 2)}% of`} the Sun’s average width ${own ? 'in its sky' : 'seen from Earth'} today` });
  }
  if (id === 'earth') out.push({ label: 'Tides in the sea', value: times(tidesOnEarth(world), 'the average today') });
  const strain = world.strain.get(id) ?? 0;
  if (strain > 0.02) out.push({ label: 'Being pulled apart', value: `${round(strain * 100)}%`, note: 'at 100% it breaks up' });
  if (o) {
    const lim = rocheDistance(b, o.around);
    if (o.distance < 8 * lim && lim > o.around.r) out.push({ label: 'Breaks up closer than', value: far(lim), note: `from ${named(o.around)}` });
  }
  const g = (6.6743e-11 * G * b.m * SUN_KG) / (b.r * AU_KM * 1000) ** 2;
  out.push({ label: 'Mass', value: weight(b.m), note: `gravity at ${GIANTS.includes(id) ? 'its cloud tops' : 'the surface'} ${abs(g / 9.82 - 1) < 0.005 ? `the same as ${id === 'earth' ? 'today' : 'ours'}` : plain(g / 9.82, 2) === '1' ? 'almost the same as ours' : `${plain(g / 9.82, 2)} times ours`}` });
  return out;
}

function aboutHole(world: World, b: Body): Fact[] {
  const out: Fact[] = [], earth = 6371.0084 / AU_KM;
  out.push({ label: 'Width of its horizon', value: far(2 * b.r), note: 'from inside, not even light comes back' });
  out.push({ label: 'Mass', value: weight(b.m), note: b.m >= 0.05 && b.m < 2.5 ? 'lighter than any black hole found so far' : b.m < 0.05 ? 'no black hole this light has ever been found' : undefined });
  const f = b.feeding ?? 0, last = [...world.events].reverse().find((e) => e.by === b.id);
  const what = last ? named(world.known.get(last.id)) : '';
  out.push({ label: 'Swallowing', value: f > 0.02 ? (what ? `what is left of ${what}` : 'loose gas and rock') : b.id === 'sgr-a' ? 'a little thin gas' : 'nothing', note: f > 0.02 ? 'the gas glows because it rubs against itself on the way in' : b.id === 'sgr-a' ? 'its faint radio glow was photographed in 2022; it is not drawn here' : 'so it is quite dark' });
  out.push({ label: 'Its own temperature', value: `${plain(6.1687e-8 / b.m / world.gravity)} K`, note: 'Hawking’s prediction, never measured; empty space has 2.7 K' });
  const tear = rocheDistance({ m: EARTH_M, r: earth, kind: 'planet' }, b);
  out.push(tear > 3 * b.r
    ? { label: 'Earth breaks up closer than', value: far(tear), note: 'the near side is pulled harder than the far side' }
    : { label: 'Earth could go', value: 'all the way in', note: `whole: this hole is so large that its pull is even; nothing keeps circling closer than ${far(3 * b.r)} if it does not spin` });
  if (tear > 3 * b.r) out.push({ label: 'No steady circle closer than', value: far(3 * b.r), note: 'without engines everything falls in from there; closer to one that spins' });
  return out;
}

function aboutStar(world: World, b: Body, star: StarState): Fact[] {
  const out: Fact[] = [], R = b.r / SUN_R, main = mainStar(world) === b, L = b.L ?? (main ? star.L : 0), T = b.T ?? (main ? star.T : 0);
  const near = [['Mercury', 0.3871], ['Venus', 0.7233], ['Earth', 1], ['Mars', 1.5237], ['Jupiter', 5.2026], ['Saturn', 9.5549]] as [string, number][];
  const within = near.filter(([, a]) => a < b.r).pop();
  out.push({ label: 'Width', value: far(2 * b.r), note: b.kind === 'neutron' ? 'as wide as a city' : R < 0.05 ? `${plain((b.r * AU_KM) / EARTH_R)} times Earth` : abs(R - 1) < 0.02 ? '109 times Earth' : `${plain(R)} times the Sun today${within ? `; it reaches past the orbit of ${within[0]}` : ''}` });
  out.push({ label: 'Mass', value: weight(b.m) });
  out.push({ label: 'Light', value: abs(L - 1) < 0.015 ? 'as much as the Sun today' : L >= 1 ? `${plain(L)} times the Sun today` : L > 0.0995 ? `${plain(L * 100, 2)}% of the Sun today` : L > 0 ? `1/${plain(1 / L)} of the Sun today` : 'none' });
  out.push({ label: 'Surface temperature', value: `${plain(T)} K`, note: `${plain(T - 273.15, 3)} °C, ${T > 30000 ? 'most of its light is ultraviolet or X-rays' : T > 7500 ? 'blue-white' : T > 6000 ? 'white' : T > 5000 ? 'white, a little yellow' : T > 3700 ? 'orange' : T > 800 ? 'red to orange' : 'too cold to glow'}` });
  const comfy = sqrt(L);
  const z = b.kind === 'neutron' ? null : zoneOf(L, T);
  if (z) out.push(z.outer < b.r ? { label: 'Water stays liquid', value: 'nowhere', note: 'the zone would be inside it' } : { label: 'Water stays liquid', value: fromTo(Number(z.inner.toPrecision(2)), Number(z.outer.toPrecision(2))), note: `away from it, on a world of rock. Far out only if its air is thick with carbon dioxide. As much light as Earth gets now: at ${far(comfy)}${z.rough ? '. Rough: the formula was not made for a star like this' : ''}` });
  if (b.kind !== 'star') out.push({ label: 'One spoonful weighs', value: `${plain((b.m * SUN_KG * 5e-6) / ((4 / 3) * PI * (b.r * AU_KM * 1000) ** 3) / 1000)} tonnes`, note: '5 ml, on average' });
  if (b.kind === 'neutron') {
    out.push({ label: 'It spins', value: '10 to 30 times a second while young', note: 'The Crab pulsar 30 times, Vela 11 times. Here it is slowed to once a second, so that you can follow it.' });
    out.push({ label: 'The two beams', value: 'mostly radio waves', note: 'No eye would see them. They are drawn as light.' });
  }
  const inside = world.events.filter((e) => e.kind === 'swallowed' && e.by === b.id).map((e) => named(world.known.get(e.id)));
  if (inside.length) out.push({ label: 'Has swallowed', value: cap(list(inside)) });
  const next = world.bodies.filter((o) => o !== b && o.m < b.m).map((o) => ({ o, d: len(minus(o.pos, b.pos)) - b.r - o.r })).sort((x, y) => x.d - y.d)[0];
  if (next) out.push({ label: 'Closest to it', value: `${cap(named(next.o))}, ${far(next.d)} above its surface` });
  if ((b.feeding ?? 0) > 0.05) out.push({ label: 'Swallowing', value: 'yes, right now' });
  return out;
}

/** Two distances with their unit said once, where it is the same. */
export const fromTo = (a: number, b: number): string => { const p = far(a), q = far(b), unit = q.replace(/^[\d.,]+ /, ''); return `${p.endsWith(` ${unit}`) ? p.slice(0, -unit.length - 1) : p} to ${q}`; };
const list = (a: string[]): string => (a.length < 2 ? (a[0] ?? '') : `${a.slice(0, -1).join(', ')} and ${a[a.length - 1]}`);
/** Name inside a sentence: "the Sun", "Earth". */
const named = (b?: { name: string }): string => (b ? b.name.replace(/^The /, 'the ') : 'something');

/** One plain sentence for the log. */
export function tell(e: WorldEvent, world: World): string {
  const k = world.known.get(e.id), h = e.by ? world.known.get(e.by) : undefined;
  const who = cap(named(k)), by = named(h), at = e.speed !== undefined ? ` at ${speed(e.speed)}` : '';
  if (e.kind === 'swallowed') {
    if (k?.kind === 'hole' && h?.kind !== 'hole') return `${who} sank into ${by}${at}. It would eat the star from the inside. How long that takes is not well known.`;
    if (k?.kind === 'hole') return `${who} and ${by} became one black hole.`;
    if (h?.kind === 'hole') return `${who} went into ${by}${at}.`;
    if (e.speed === undefined) return `${cap(by)} is so wide that ${named(k)} is inside it.`;
    return `${who} fell into ${by}${at}.`;
  }
  if (e.kind === 'collided') return `${who} hit ${by}${at}, ${bang(e.joules)}.`;
  if (e.kind === 'shredded') {
    // two that broke each other are noted as a pair
    if (world.events.some((o) => o !== e && o.kind === 'shredded' && o.t === e.t && o.id === e.by && o.by === e.id)) return `${who} hit ${by}${at}, and nothing was left of ${k?.name === h?.name ? 'them' : 'either'}.`;
    return `${who} was torn apart by ${by}.`;
  }
  return `${who} left for good${e.speed ? `, at ${speed(e.speed)}` : ''}.`;
}

const bang = (J = 0): string => {
  const chicxulub = J / 3e23; // the impact that ended the dinosaurs
  return chicxulub > 2 ? `${plain(chicxulub, 2)} times the energy of the impact that ended the dinosaurs` : `with ${plain(J)} joules`;
};
