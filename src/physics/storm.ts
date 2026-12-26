// A storm from the Sun: a cloud of gas and magnetism leaves the Sun, crosses to Earth, presses on Earth's magnetic field and lights the sky.
// Formulas fitted to measured storms; sources and checks: docs/credits-storm.md. Times in hours since the flash on the Sun, lengths in Earth radii near Earth.
import { AU_KM } from '../types.ts';
import { plain, span } from './facts.ts';

const { exp, log, sqrt, abs, min, max, sin, cos, asin, acos, atan2, tanh, PI, round } = Math;
const clamp = (x: number, a = 0, b = 1): number => min(b, max(a, x));
const smooth = (a: number, b: number, x: number): number => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const RAD = PI / 180, SUN_KM = 695_700, START = 20 * SUN_KM;
export const WIND = 450, CALM = 5; // the usual wind of the Sun at Earth: km/s, atoms per cubic centimetre

export type Way = 'south' | 'turning' | 'north';
export interface Cloud { speed: number /* km/s when it has left the Sun */; field: number /* nT, when it reaches Earth */; way: Way }

// ---- the way to Earth: the wind of the Sun brakes fast clouds and drags slow ones along (Vrsnak and others 2013)
/** Drag, per km. Clouds that leave very fast are as a rule heavy, and are braked less. */
export const drag = (speed: number): number => 1e-7 * (0.2 - 0.1 * smooth(1000, 2200, speed));
export function placeOf(c: Cloud, hours: number): { km: number; speed: number } {
  const first = START / c.speed / 3600; if (hours <= first) return { km: SUN_KM + max(0, hours) * 3600 * c.speed * (1 - SUN_KM / START), speed: c.speed };
  const t = (hours - first) * 3600, g = drag(c.speed), d = c.speed - WIND, s = 1 + g * abs(d) * t; return { km: START + (Math.sign(d) * log(s)) / g + WIND * t, speed: WIND + d / s };
}
export function arrival(c: Cloud): { hours: number; speed: number } {
  let a = 0, b = 400; for (let i = 0; i < 60; i++) { const m = (a + b) / 2; if (placeOf(c, m).km < AU_KM) a = m; else b = m; } return { hours: b, speed: placeOf(c, b).speed };
}

// ---- what the wind is like at Earth, hour by hour, counted from the moment the front arrives
export interface Wind { speed: number; dense: number; bz: number /* nT, against Earth's field when below 0 */; b: number; press: number /* nPa */; part: 'before' | 'front' | 'cloud' | 'after' }
const pressOf = (n: number, v: number): number => 1.6726e-6 * n * v * v;
export function windAt(c: Cloud, v0: number, h: number): Wind {
  // Usual lengths: the piled-up gas in front 0.08 of the way from the Sun to Earth, the cloud itself 0.25
  const front = (0.08 * AU_KM) / v0 / 3600, body = (0.25 * AU_KM) / v0 / 3600; if (h < 0) return { speed: WIND, dense: CALM, bz: 1, b: 5, press: pressOf(CALM, WIND), part: 'before' };
  const m = max(0, v0 - WIND) / 60, squeeze = 1 + (3 * m * m) / (m * m + 6); // a strong shock squeezes gas four times at most
  if (h < front) { const s = h / front, b = 5 * squeeze + 0.35 * c.field * s, wag = sin(9 * s) * 0.55 + sin(23 * s + 1) * 0.35; return { speed: v0, dense: CALM * squeeze * (1 + 0.7 * s), bz: b * wag, b, press: pressOf(CALM * squeeze * (1 + 0.7 * s), v0), part: 'front' }; }
  const s = (h - front) / body; if (s < 1) {
    const b = c.field * (0.8 + 0.2 * sin(PI * s)), v = v0 * (1 - 0.22 * s), n = 6, up = min(1, sin(PI * s) * 1.7) ** 0.7; const bz = c.way === 'south' ? -b * up : c.way === 'north' ? b * up : b * cos(PI * s);
    return { speed: v, dense: n, bz, b, press: pressOf(n, v), part: 'cloud' };
  }
  const k = exp(-(h - front - body) / 20); return { speed: WIND + (0.78 * v0 - WIND) * k, dense: CALM, bz: 1, b: 5, press: pressOf(CALM, WIND + (0.78 * v0 - WIND) * k), part: 'after' };
}

// ---- Earth's shield (Shue and others 1998): how far it reaches towards the Sun, Earth radii, and how wide it opens
export function shield(press: number, bz: number): { r0: number; flare: number } { return { r0: (10.22 + 1.29 * tanh(0.184 * (bz + 8.14))) * max(0.2, press) ** (-1 / 6.6), flare: (0.58 - 0.007 * max(-18, min(15, bz))) * (1 + 0.024 * log(max(0.2, press))) }; }
export const HIGH = 6.61; // Earth radii from the middle: where television and weather satellites stand

// ---- the storm: how much the ring of current round Earth weakens the field on the ground (O'Brien and McPherron 2000), nT
const push = (w: Wind): number => max(0, -w.bz) * w.speed * 1e-3; // mV/m
export interface Moment { h: number; wind: Wind; dst: number; r0: number; flare: number; edge: number; power: number }
/** The lowest magnetic latitude the lights stand over at midnight, degrees. Large storms: Yokoyama and others 1998; calm days: about 66. */
export function edgeOf(dst: number): number { const storm = acos(clamp((60 - min(0, dst)) / 3400, 1e-4, 1) ** (1 / 6)) / RAD; return 66 + (min(66, storm) - 66) * smooth(-10, -90, dst); }

const STEP = 1 / 30, BEFORE = 3, AFTER = 72; // hours
export interface Storm { cloud: Cloud; travel: number; speed: number; moments: Moment[]; worst: Moment; at(h: number): Moment }
export function makeStorm(c: Cloud): Storm {
  const a = arrival(c), moments: Moment[] = []; let ring = -11, glow = 0.08, oval = 66;
  for (let i = 0; i <= (BEFORE + AFTER) / STEP; i++) {
    const h = -BEFORE + i * STEP, w = windAt(c, a.speed, h), e = push(w), q = e > 0.49 ? -4.4 * (e - 0.49) : 0, tau = 2.4 * exp(9.74 / (4.69 + e)); ring += (q - ring / tau) * STEP; glow += (0.08 + 1.1 * (1 - exp(-e / 14)) - glow) * STEP * 2.2;
    const s = shield(w.press, w.bz), dst = ring + 7.26 * sqrt(w.press) - 11, want = e > 0.49 ? edgeOf(dst) : 66; oval += ((want - oval) * STEP) / (want < oval ? 0.3 : 4);/* spreads at once, draws back within hours */ moments.push({ h, wind: w, dst, r0: s.r0, flare: s.flare, edge: oval, power: glow });
  }
  const worst = moments.reduce((q, m) => (m.dst < q.dst ? m : q));
  return { cloud: c, travel: a.hours, speed: a.speed, moments, worst, at(h) { const x = clamp((h + BEFORE) / STEP, 0, moments.length - 1.001), i = Math.floor(x), k = x - i, p = moments[i], q = moments[i + 1], mix = (u: number, v: number): number => u + (v - u) * k;
    return { h, wind: k < 0.5 ? p.wind : q.wind, dst: mix(p.dst, q.dst), r0: mix(p.r0, q.r0), flare: mix(p.flare, q.flare), edge: mix(p.edge, q.edge), power: mix(p.power, q.power) }; } };
}

// ---- where people stand
export const POLE = { lat: 80.8, lon: -72.8 }; // Earth's magnetic axis, 2025 (IGRF-14): for drawing
/** `mag`: magnetic latitude with the true, uneven field (AACGM-v2, May 2024), the one the measurements of the lights use. */
export const CITIES: Record<string, { name: string; lat: number; lon: number; mag: number }> = {
  delhi: { name: 'Delhi', lat: 28.61, lon: 77.21, mag: 24.9 }, tokyo: { name: 'Tokyo', lat: 35.68, lon: 139.69, mag: 29.8 }, london: { name: 'London', lat: 51.51, lon: -0.13, mag: 47.7 },
  newyork: { name: 'New York', lat: 40.71, lon: -74.01, mag: 49.1 }, sydney: { name: 'Sydney', lat: -33.87, lon: 151.21, mag: -43.7 }, tromso: { name: 'Tromsø', lat: 69.65, lon: 18.96, mag: 67.2 },
  havana: { name: 'Havana', lat: 23.13, lon: -82.38, mag: 33.7 },
};
/** Latitude counted from the straight magnetic axis, degrees. */
export function magnetic(lat: number, lon: number): number { return asin(sin(lat * RAD) * sin(POLE.lat * RAD) + cos(lat * RAD) * cos(POLE.lat * RAD) * cos((lon - POLE.lon) * RAD)) / RAD; }
/** How much farther from the equator the ring has to be drawn at this city, because the picture uses the straight axis, degrees. */
export const offset = (city: string): number => { const c = CITIES[city]; return abs(magnetic(c.lat, c.lon)) - abs(c.mag); };
/** How high above the horizon something stands that is `km` up and `away` degrees off, degrees. Below 0: under the horizon. */
export const above = (km: number, away: number): number => { const d = max(1e-6, away * RAD), r = 6371 / (6371 + km); return atan2(cos(d) - r, sin(d)) / RAD; };
/** How wide the ring of lights is at midnight, degrees: the same in the picture. In usual storms it still reaches up to 70°; in very large ones it leaves the far north. */
export const wide = (m: { edge: number; dst: number; power: number }): number => max((0.05 + 0.13 * min(1.15, m.power)) / RAD, ((70 - m.edge) / 1.15) * smooth(-300, -100, m.dst));
/** How high the Sun stands there, degrees. It is late December, and the city has midnight at the strongest hour. */
export function sunHeight(s: Storm, city: string, h: number): number { const c = CITIES[city], d = -23.4 * RAD, turn = (2 * PI * (h - s.worst.h)) / 23.934; return asin(sin(c.lat * RAD) * sin(d) - cos(c.lat * RAD) * cos(d) * cos(turn)) / RAD; }
export type Sight = 'overhead' | 'green' | 'red' | 'none' | 'day' | 'beyond';
/** What a clear, dark night shows there. The red light stands up to 400 km high, the green one near 110. On calm nights the faint red of the ring cannot be seen from far away. */
export function sight(city: string, m: { edge: number; dst: number; power: number }): { sight: Sight; high: number } {
  const lat = abs((CITIES[city] ?? CITIES.delhi).mag), away = m.edge - lat; if (away <= 0) return lat > m.edge + 1.15 * wide(m) ? { sight: 'beyond', high: 0 } : { sight: 'overhead', high: 90 };
  const red = min(90, above(400, away)), green = min(90, above(110, away)); return green > 4 ? { sight: 'green', high: red } : red > 5 && m.dst < -100 ? { sight: 'red', high: red } : { sight: 'none', high: red };
}
const CALM_NIGHT = { edge: 66, dst: -11, power: 0.08 };
export function seen(s: Storm, city: string, m: Moment): { sight: Sight; high: number } { return sunHeight(s, city, m.h) > -12 ? { sight: 'day', high: 0 } : sight(city, m); }
export const TELL: Record<Sight, string> = { overhead: 'the lights stand right overhead', green: 'green and red curtains', red: 'a red glow near the horizon', none: 'nothing to see', day: 'it is not dark there now', beyond: 'they have moved away towards the equator' };

// ---- time on the ribbon: the flash, the way, the storm, the days after
const A = 0.11, B = 0.34, D = 0.9;
export function hourAt(s: Storm, at: number): number {
  const x = clamp(at), T = s.travel; if (x < A) return (x / A) ** 1.5 * 1; if (x < B) { const k = (x - A) / (B - A); return 1 + (T - 2 - 1) * (k * k * (3 - 2 * k) * 0.35 + 0.65 * k); }
  return x < D ? T - 2 + ((x - B) / (D - B)) * 32 : T + 30 + ((x - D) / (1 - D)) * 40;
}
export function atHour(s: Storm, hour: number): number { let a = 0, b = 1; for (let i = 0; i < 40; i++) { const m = (a + b) / 2; if (hourAt(s, m) < hour) a = m; else b = m; } return b; }

// ---- words
const nT = (x: number): string => `${round(abs(x)).toLocaleString('en-US')} nT`;
export const GROUND = 29_800; // nT, Earth's field at the magnetic equator
export const hours = (h: number): string => span(h / 8765.82);
export function eventsOf(s: Storm, city: string): { hour: number; text: string }[] {
  const fast = s.cloud.speed >= 1000, out: { hour: number; text: string }[] = [{ hour: 0, text: 'The Sun throws out a cloud' }, { hour: 499 / 3600, text: fast ? 'The flash reaches Earth. Shortwave radio can fail on the day side' : 'The light of the outburst reaches Earth' }], T = s.travel, name = CITIES[city].name;
  if (s.cloud.speed > 1400) out.push({ hour: 0.7, text: 'The first fast particles can arrive' });
  out.push({ hour: T, text: `The front hits Earth’s shield at ${plain(s.speed, 2)} km/s` }); const low = s.moments.find((m) => m.h >= 0 && m.r0 < HIGH); if (low) out.push({ hour: T + low.h, text: 'The shield is pushed in past the TV satellites on the day side' });
  const quiet = sight(city, CALM_NIGHT).sight, shows = (m: Moment): boolean => ['overhead', 'green', 'red'].includes(seen(s, city, m).sight); const first = s.moments.find((m) => m.h > 0 && shows(m)); if (first && quiet === 'none') out.push({ hour: T + first.h, text: `${name} could see the lights on a clear night` });
  const over = s.moments.find((m) => m.h > 0 && seen(s, city, m).sight === 'overhead'); if (over && quiet !== 'overhead' && first && over.h > first.h + 0.2) out.push({ hour: T + over.h, text: `The lights stand over ${name}` });
  const grid = s.moments.find((m) => m.dst < -100); if (grid && s.worst.dst < -200) out.push({ hour: T + grid.h, text: 'From now on, currents in the ground can disturb power grids' });
  if (s.worst.dst < -30) { out.push({ hour: T + s.worst.h, text: `The storm is at its strongest. Earth’s field on the ground is ${plain((100 * -s.worst.dst) / GROUND, 2)}% weaker (${nT(s.worst.dst)})` }); const calm = s.moments.find((m) => m.h > s.worst.h && m.dst > s.worst.dst * 0.3); if (calm) out.push({ hour: T + calm.h, text: 'Most of the storm is over' }); }
  if (s.worst.dst >= -50) out.push({ hour: T + 14, text: low ? 'The shield was pressed in but stays shut. Hardly any storm follows' : 'Earth’s shield holds. Almost nothing happens' });
  return out.sort((p, q) => p.hour - q.hour);
}
export const strength = (dst: number): string => (dst > -30 ? 'calm' : dst > -50 ? 'a weak storm' : dst > -100 ? 'a storm' : dst > -200 ? 'a strong storm' : dst > -350 ? 'a very strong storm' : dst > -600 ? 'one of the largest since 1957' : 'larger than any measured since 1957');
/** The storm rules were fitted mostly to storms weaker than 200 nT, the shield's to usual winds. */
export const beyond = (s: Storm, m: Moment): boolean => s.worst.dst < -200 || m.wind.press > 8.5 || m.wind.bz < -18 || m.wind.bz > 15;
export function factsAt(s: Storm, hour: number, city: string, known?: string): { label: string; value: string; note?: string }[] {
  const T = s.travel, h = hour - T, m = s.at(h), c = CITIES[city], out: { label: string; value: string; note?: string }[] = [];
  if (h < -1.9) {
    const p = placeOf(s.cloud, hour); out.push({ label: 'The cloud', value: `${plain(p.km / 1e6, 2)} million km from the Sun`, note: `${plain((100 * p.km) / AU_KM, 2)}% of the way to Earth.` }, { label: 'Its speed now', value: `${plain(p.speed, 3)} km/s`, note: s.cloud.speed > WIND ? 'The wind of the Sun, 450 km/s, brakes it.' : 'The wind of the Sun, 450 km/s, drags it along.' }, { label: 'The whole way takes', value: hours(T), note: 'Forecasts like this one often miss by many hours.' });
  } else {
    const q = seen(s, city, m), w = m.wind, at = `At the magnetic equator, ${m.dst < 0 ? '−' : '+'}${nT(m.dst)}.`, part = plain((100 * abs(m.dst)) / GROUND, 2);
    out.push(m.dst > 5 ? { label: 'Earth’s field on the ground', value: `${part}% stronger`, note: `${at} The pressed-in shield adds to it for a short time.` } : { label: 'Earth’s field on the ground', value: m.dst < -5 ? `${part}% weaker` : 'as usual', note: h > s.worst.h + 0.5 && s.worst.dst < -30 ? `${at} At its strongest the storm was ${nT(s.worst.dst)}: ${strength(s.worst.dst)}.` : `${at} That is ${strength(m.dst)}.` });
    out.push({ label: 'The shield reaches', value: `${plain((m.r0 - 1) * 6371, 2)} km towards the Sun`, note: m.r0 < HIGH ? 'TV and weather satellites on the side facing the Sun, 36,000 km up, are outside of it now.' : 'On a calm day about 60,000 km.' });
    out.push({ label: `Seen from ${c.name}`, value: `${TELL[q.sight]}${q.sight === 'green' || q.sight === 'red' ? `, up to ${round(q.high)}° high` : ''}`, note: q.sight === 'day' ? 'In this show it is midnight there at the strongest hour.' : 'On a clear, dark night.' });
    out.push({ label: 'The main lights reach down to', value: `${round(m.edge)}° from the magnetic equator`, note: `${c.name} is at ${round(abs(c.mag))}°. In the largest storms faint red light was seen 5 to 15° closer to the equator.` });
    out.push({ label: 'The wind of the Sun', value: `${plain(w.speed, 3)} km/s`, note: `Its magnetism: ${plain(w.b, 2)} nT, pointing ${w.bz < -2 ? 'against Earth’s own. That opens the shield' : w.bz > 2 ? 'along with Earth’s own. The shield stays shut' : 'sideways'}.` });
  }
  if (known) out.push({ label: 'What is known', value: known }); return out;
}
