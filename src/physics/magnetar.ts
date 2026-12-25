// A flight towards a magnetar, the strongest kind of magnet known: what its light, its pull and its magnetism would do to you, and from how far.
// SI units inside. Sources, checks, guesses: docs/credits-magnetar.md.
import { plain, span } from './facts.ts';
const { sqrt, log, exp, log10, min, max, PI, cbrt, round, abs } = Math;
const clamp = (x: number, a = 0, b = 1): number => min(b, max(a, x));

export const STAR = { R: 12_000, GM: 1.8582e20 /* 1.4 Suns */, rs: 4_135 }, AU = 1.495978707e11, SIGMA = 5.670374e-8, LIGHT = 299_792_458, SUN_W = 3.828e26;
export interface Magnet { field: number /* tesla at the surface, over the equator */; light: number /* watts, nearly all X-rays */; period: number /* seconds for one turn */; quake: boolean }
/** Beyond this the lines would have to turn faster than light. They open up, and a wind carries them off. */
export const edgeOfTurning = (m: Magnet): number => (LIGHT * m.period) / (2 * PI);
/** Eight times less at twice the distance, and only half as much beyond the edge. */
export const fieldAt = (m: Magnet, r: number): number => { const e = edgeOfTurning(m); return r < e ? m.field * (STAR.R / r) ** 3 : (m.field * (STAR.R / e) ** 3 * e) / r; };
export const reach = (m: Magnet, tesla: number): number => { const e = edgeOfTurning(m), r = STAR.R * cbrt(m.field / tesla); return r < e ? r : (fieldAt(m, e) * e) / tesla; };
export const flux = (m: Magnet, r: number): number => m.light / (4 * PI * r * r);
const within = (m: Magnet, watts: number): number => sqrt(m.light / (4 * PI * watts));
/** How hot a turning, black hull gets there. */
export const hull = (m: Magnet, r: number): number => (flux(m, r) / (4 * SIGMA)) ** 0.25;
/** The pull on your feet minus the pull on your head, 1.8 m apart, in units of your weight. */
export const stretch = (r: number): number => (2 * STAR.GM * 1.8) / r ** 3 / 9.81;
/** How hot its ground is. The hardest X-rays of the strongest ones are not a glow and do not count. */
export const surfaceHeat = (m: Magnet): number => (min(m.light, 1.6e28) / (4 * PI * STAR.R ** 2 * SIGMA)) ** 0.25;
/** Rays a body takes up, gray per second: 0.7 square metres, 70 kg, everything is stopped. */
export const dose = (m: Magnet, r: number): number => (flux(m, r) * 0.7) / 70;
/** How bright it looks to the eye, as a magnitude. Only the faint tail of its glow is light we can see: 550 nm, a black body. */
export function looks(m: Magnet, r: number): number { const x = 14_388 / 0.55, T = surfaceHeat(m), ratio = ((exp(x / 5772) - 1) / (exp(x / T) - 1)) * (STAR.R / 6.957e8) ** 2; return -26.74 - 2.5 * log10((ratio * AU * AU) / (r * r)); }
export function eye(mag: number): string { return mag > 6 ? 'too faint to see' : mag > 4 ? 'one faint star among many' : mag > 1.5 ? 'an ordinary star' : mag > -1.5 ? 'as bright as the brightest stars' : mag > -5.5 ? 'as bright as Venus' : mag > -10.5 ? 'brighter than any star or planet' : mag > -14 ? 'about as bright as the full Moon' : mag > -25 ? 'a blinding point, brighter than the full Moon' : mag > -29 ? 'about as bright as the Sun' : 'far brighter than the Sun'; }

/** As near as the flight goes, metres from the middle, and the part of the ribbon that is the flight when the crust breaks afterwards. */
export const END = 41_000; const FLY = 0.8;
export interface Mark { id: string; r: number; short: string; text: string }
/** Everything that happens on the way in, farthest first. */
export function marks(m: Magnet): Mark[] {
  const out: Mark[] = [
    { id: 'hour', r: within(m, (5 / 3600 / 0.7) * 70), short: 'A deadly dose in an hour', text: 'One unprotected hour in its X-rays is a deadly dose' },
    { id: 'second', r: within(m, (5 / 0.7) * 70), short: 'A deadly dose in a second', text: 'Now a single second is a deadly dose' },
    { id: 'steel', r: within(m, 4 * SIGMA * 1800 ** 4), short: 'Steel melts', text: 'Its X-rays heat a steel ship until it melts' },
    { id: 'card', r: reach(m, 0.03), short: 'Wipes bank cards', text: 'Its magnetism would wipe the stripe of an old bank card' },
    { id: 'scanner', r: reach(m, 3), short: 'Like a hospital scanner', text: 'As strong as the magnet of a hospital scanner' },
    { id: 'lab', r: reach(m, 45), short: 'Our strongest steady magnet', text: 'As strong as the strongest steady magnet on Earth' },
    { id: 'torn', r: cbrt((2 * STAR.GM * 1.8) / (100 * 9.81)), short: 'Gravity tears you', text: 'Its gravity pulls your feet harder than your head, by 100 times Earth’s pull. No body holds that' },
    { id: 'atoms', r: reach(m, 2.35e5), short: 'Atoms change shape', text: 'The magnetism is stronger than the hold inside an atom. Atoms are squeezed towards thin needles, and no chemistry we know works' },
    { id: 'space', r: reach(m, 4.41e9), short: 'Empty space acts like a crystal', text: 'So strong that empty space itself should split light, a little like a crystal' },
  ];
  return out.filter((q) => q.r > END).sort((a, b) => b.r - a.r);
}

// ---- the way in: distance along the ribbon. The empty part goes quickly, the last part slowly
export interface Ride { m: Magnet; from: number; fly: number; marks: Mark[]; quakes: boolean }
/** Only magnetars have quakes like that: 1e10 tesla is our border, near the weakest that had strong bursts. */
export function makeRide(m: Magnet): Ride { const q = marks(m), quakes = m.quake && m.field >= 1e10; return { m, from: q[0].r * 2, fly: quakes ? FLY : 1, marks: q, quakes }; }
const MID = 4e8; // metres: the Moon's distance
export function distance(ride: Ride, at: number): number {
  const x = clamp(at / ride.fly), k = 0.36, a = log(ride.from), b = log(max(MID, END * 2)), c = log(END); if (x < k) return exp(a + (b - a) * (x / k)); const u = (x - k) / (1 - k); return exp(b + (c - b) * (u - 0.35 * u * (1 - u)));
}
export function atDistance(ride: Ride, r: number): number { let a = 0, b = ride.fly; for (let i = 0; i < 50; i++) { const c = (a + b) / 2; if (distance(ride, c) > r) a = c; else b = c; } return b; }

// ---- the crust breaks: seconds since the flash
export function quakeAt(ride: Ride, at: number): number { if (!ride.quakes || at <= ride.fly + 0.02) return -1; const x = (at - ride.fly - 0.02) / (0.96 - ride.fly); return 0.02 * (exp(x * log(400 / 0.02 + 1)) - 1); }
/** Energy of the flash, joules, if it went out evenly: 2e46 erg at 15 kpc, moved to 8.7 kpc, and growing with the square of the field. */
export const flashJ = (m: Magnet): number => 2e39 * (8.7 / 15) ** 2 * (m.field / 2e11) ** 2;

// ---- words
export const far = (r: number): string => (r > 0.05 * AU ? `${plain(r / AU, 2)} times Earth’s distance from the Sun` : r > 1e9 ? `${plain(r / 1e9, 2)} million km` : `${plain(r / 1000, 2)} km`);
export const farShort = (r: number): string => (r > 0.05 * AU ? `${plain(r / AU, 2)} AU` : r > 1e9 ? `${plain(r / 1e9, 2)} million km` : `${plain(r / 1000, 2)} km`);
const big = (x: number): string => { if (x >= 1 && x < 1e18) { const [d, w] = x >= 1e12 ? [1e12, ' trillion'] : x >= 1e9 ? [1e9, ' billion'] : x >= 1e6 ? [1e6, ' million'] : [1, '']; return plain(x / d, 2) + w; } return plain(x, 2); };
export const teslas = (b: number): string => (b < 2e-6 ? 'hardly any' : b < 1e-3 ? `${big(b * 1e6)} millionths of a tesla` : `${big(b)} tesla`);
export function factsAt(ride: Ride, at: number, known?: string): { label: string; value: string; note?: string }[] {
  const { m } = ride, r = distance(ride, at), s = quakeAt(ride, at), real = abs(m.field / 2e11 - 1) < 0.02, out: { label: string; value: string; note?: string }[] = [], b = fieldAt(m, r), f = flux(m, r), sec = 5 / dose(m, r), inside = r < edgeOfTurning(m), T = hull(m, r), g = stretch(r);
  if (s >= 0) out.push({ label: 'The flash gives off', value: `as much as the Sun in ${big(flashJ(m) / SUN_W / 3.156e7)} years`, note: real ? 'Nearly all of it in the first fifth of a second, if it went out evenly.' : 'A guess, scaled from the flash of 2004.' });
  if (s >= 0 && s < 0.2) out.push({ label: 'It shines on you with', value: `${big(flashJ(m) / 0.2 / (4 * PI * r * r) / 1361)} times sunlight on Earth` });
  if (s < 0) out.push({ label: 'Its X-rays', value: f > 1361 * 0.02 ? `${big(f / 1361)} times sunlight on Earth` : `${plain((f / 1361) * 100, 2)}% of sunlight on Earth`, note: sec < 1e-3 ? 'A deadly dose in under a thousandth of a second.' : `A deadly dose after ${span(sec / 31_557_600)}, without a wall.` });
  out.push({ label: 'Its magnetism', value: teslas(b), note: inside ? (b > 1 ? `${big(b / 5e-5)} times Earth’s own.` : `Earth’s own is 50 millionths of a tesla.`) : `Beyond ${farShort(edgeOfTurning(m))} it cannot turn along, and a thin wind carries it off.` });
  if (s < 0) out.push({ label: 'A black ship would heat to', value: T > 3300 ? 'it would boil away' : `${round(T - 273).toLocaleString('en-US')} °C`.replace('-', '−'), note: 'If it keeps turning.' });
  out.push({ label: 'Its gravity', value: g < 1e-3 ? 'the same on head and feet' : `pulls your feet harder than your head, by ${big(g)} times Earth’s pull` });
  out.push({ label: 'To your eyes', value: eye(looks(m, r)), note: 'Most of its light is rays we cannot see.' }); if (known) out.push({ label: 'What is known', value: known }); return out;
}
export function eventsOf(ride: Ride): { at: number; when: string; text: string }[] {
  const out = ride.marks.map((q) => ({ at: atDistance(ride, q.r), when: farShort(q.r), text: q.text })); if (ride.quakes) out.push({ at: ride.fly + 0.02, when: 'the quake', text: 'Its crust breaks. In a fifth of a second it gives off an enormous flash. One in 2004 disturbed the top of Earth’s air from 28,000 light years away' }, { at: ride.fly + 0.02 + (0.96 - ride.fly) * (log(1 / 0.02 + 1) / log(400 / 0.02 + 1)), when: 'after 1 second', text: 'A ball of fire stays behind, held by the magnetism. It fades in a little over six minutes and blinks each time it turns' }); return out.sort((a, b) => a.at - b.at);
}
