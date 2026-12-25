// A black hole that leaks away (Hawking 1974). Predicted by accepted theory, never seen: no known hole is small enough to notice. Sources: docs/credits-hawking.md
//
// THE METHOD: how much each kind of particle carries away was worked out here once more from the wave equations round a hole (Regge-Wheeler for light, gravity waves
// and spinless particles, Dirac for electrons, neutrinos and quarks, these with their mass) and agrees with Page 1976 to a few parts in ten thousand (LIGHT_ etc. below are the results).
// The mass then follows from dM/dt = - alpha(M) / M^2, summed from the end of the hole backwards. Not turning, no charge: it loses both long before the end (Page 1976, 1977).
//
// UNITS: kilograms, metres, seconds, watts, kelvin. Lifetimes in seconds (divide by YEAR_S). `left` = seconds until the end: the best clock, because everything
// near the end depends on it alone, whatever the hole weighed at first.
//
// COST: about 15 ms once at load for the table; then holeAt(kg) 0.02 ms, massAt(left) 0.5 microseconds, look() 0.02 ms. Any moment, in any order.
//
// EXAMPLE
//   const kg = massAt(1);                       // one second before the end: 1.3 million kg
//   const h = holeAt(kg);                       // { left, T, watts, radius, kinds, skyWatts, grows, ... }
//   const v = look(kg);                         // { level: 0..1, rgb, band: 'gamma rays', eye: watts of visible light }
//   const left = leftAt(5e11, 0.7);             // timeline 0..1 from a hole of 5e11 kg to its last billionth of a second: x = 0.7
//   factsAt(kg); eventsOf(5e11); parts();       // words
import { SUN_KG, YEAR_S } from '../types.ts';
import type { Fact as PlainFact } from '../types.ts';
import { plain, span } from './facts.ts';
import { EYE, yearsToSize } from './fast.ts';

const { PI, exp, expm1, log, max, min, pow, sqrt, cbrt } = Math;
export type Sure = 'measured' | 'predicted' | 'unknown';
export interface Fact extends PlainFact { sure?: Sure }

// ---------------------------------------------------------------- nature's numbers (CODATA 2018, exact where the SI fixes them)
const G = 6.6743e-11, C = 299_792_458, HBAR = 1.054571817e-34, KB = 1.380649e-23, EV = 1.602176634e-19;
export const SKY_T = 2.7255; // K, the glow of the sky today (Fixsen 2009)
const RATE = (HBAR * C ** 4) / (G * G); // kg3/s: turns alpha into a loss of mass
export const PLANCK_KG = sqrt((HBAR * C) / G); // 2.18e-8 kg: below this nobody knows

export const temperature = (kg: number): number => (HBAR * C ** 3) / (8 * PI * G * KB * kg); // K
export const massOfHeat = (T: number): number => (HBAR * C ** 3) / (8 * PI * G * KB * T); // kg
export const radius = (kg: number): number => (2 * G * kg) / (C * C); // m
/** kT in GeV: the energy scale of what comes out. */
export const energyScale = (kg: number): number => (KB * temperature(kg)) / (EV * 1e9);

// ---------------------------------------------------------------- how much gets out: our own solution of the wave equations
// Power of one state of a light particle, in units of hbar c^6 / (G M)^2: no spin, spin 1/2, 1, 2. Page 1976: 4.092e-5, 1.682e-5, 1.918e-6.
const NONE = 7.4387e-5, HALF = 4.0916e-5, ONE = 1.68193e-5, TWO = 1.91837e-6;
// What is left of it when the particle has mass: against mass c2 / kT. Below 1 in a million it does not matter.
const HEAVY = [0, 0.5, 1, 2, 3, 4, 5, 6, 8, 10, 12, 15, 18, 22, 26, 30];
const HEAVY_HALF = [1, 0.9913, 0.9648, 0.8617, 0.705, 0.5142, 0.3204, 0.1748, 0.04518, 0.01101, 0.002443, 2.162e-4, 1.806e-5, 5.7e-7, 1.678e-8, 4.634e-10].map(log);
const HEAVY_NONE = [1, 0.9789, 0.9214, 0.7384, 0.522, 0.3207, 0.1755, 0.09207, 0.02595, 0.006585, 0.001308, 1.241e-4, 9.81e-6, 3.273e-7, 9.04e-9, 2.561e-10].map(log);
function damp(table: number[], x: number): number {
  if (x >= 30) return x > 700 ? 0 : exp(table[15] + ((table[15] - table[14]) / 4) * (x - 30));
  let i = 0; while (HEAVY[i + 1] < x) i++;
  return exp(table[i] + ((table[i + 1] - table[i]) * (x - HEAVY[i])) / (HEAVY[i + 1] - HEAVY[i]));
}
// Light: how much of a wave the hole lets through, against a plain black disc of 27 pi (GM/c2)^2; x = energy / kT.
const SEEN_X = [0.05, 0.1, 0.2, 0.4, 0.7, 1, 1.5, 2, 2.5, 3, 3.5, 4, 4.5, 5, 5.5, 6, 6.5, 7, 7.5, 8, 8.5, 9, 9.5, 10, 11, 12, 13, 14, 15, 16, 18, 20, 23, 26];
const LIGHT_ = [3.1674e-6, 1.2838e-5, 5.2789e-5, 2.2412e-4, 7.5812e-4, 1.7279e-3, 4.7792e-3, 0.010712, 0.021574, 0.040792, 0.073917, 0.12942, 0.21867, 0.3528, 0.53266, 0.73394, 0.90664, 1.0066, 1.0277, 0.9946, 0.93778, 0.88025, 0.83754, 0.82097, 0.88732, 1.0068, 1.0214, 0.95582, 0.90699, 0.93719, 1.0213, 0.93801, 1.0179, 0.9755].map(log);
/** Share of light of energy x (in kT of the hole) that gets through, 0 to about 1. */
export function lightThrough(x: number): number {
  if (x <= 0.05) return exp(LIGHT_[0]) * (x / 0.05) ** 2;
  if (x >= 26) return 1;
  let i = 0; while (SEEN_X[i + 1] < x) i++;
  return exp(LIGHT_[i] + ((LIGHT_[i + 1] - LIGHT_[i]) * log(x / SEEN_X[i])) / log(SEEN_X[i + 1] / SEEN_X[i]));
}

// ---------------------------------------------------------------- what there is to send out
export type Kind = 'light' | 'gravity waves' | 'neutrinos' | 'electrons' | 'muons and taus' | 'pions' | 'quarks and gluons' | 'W, Z and Higgs';
interface Particle { kind: Kind; name: string; GeV: number; states: number; spin: 0 | 0.5 | 1 | 2; charge?: number }
/** Below about 0.3 GeV quarks and gluons cannot fly alone; light ones come out bound as pions. What happens in between is not well known. */
export const FREE = 0.3;
/** Particle Data Group 2024. Neutrinos: the two measured mass steps, NuFIT 6.0; the lightest is not known, 0.001 eV is our choice. */
export const PARTICLES: readonly Particle[] = [
  { kind: 'light', name: 'light', GeV: 0, states: 2, spin: 1 }, { kind: 'gravity waves', name: 'gravity waves', GeV: 0, states: 2, spin: 2 },
  { kind: 'neutrinos', name: 'lightest neutrino', GeV: 1e-12, states: 2, spin: 0.5 }, { kind: 'neutrinos', name: 'second neutrino', GeV: 8.65e-12, states: 2, spin: 0.5 }, { kind: 'neutrinos', name: 'third neutrino', GeV: 5.01e-11, states: 2, spin: 0.5 },
  { kind: 'electrons', name: 'electron', GeV: 0.51099895e-3, states: 4, spin: 0.5, charge: 1 }, { kind: 'muons and taus', name: 'muon', GeV: 0.1056583755, states: 4, spin: 0.5, charge: 1 }, { kind: 'muons and taus', name: 'tau', GeV: 1.77693, states: 4, spin: 0.5, charge: 1 },
  { kind: 'pions', name: 'charged pion', GeV: 0.13957039, states: 2, spin: 0, charge: 1 }, { kind: 'pions', name: 'neutral pion', GeV: 0.1349768, states: 1, spin: 0 },
  { kind: 'quarks and gluons', name: 'up', GeV: FREE, states: 12, spin: 0.5, charge: 2 / 3 }, { kind: 'quarks and gluons', name: 'down', GeV: FREE, states: 12, spin: 0.5, charge: 1 / 3 }, { kind: 'quarks and gluons', name: 'strange', GeV: FREE + 0.0935, states: 12, spin: 0.5, charge: 1 / 3 },
  { kind: 'quarks and gluons', name: 'charm', GeV: 1.273, states: 12, spin: 0.5, charge: 2 / 3 }, { kind: 'quarks and gluons', name: 'bottom', GeV: 4.183, states: 12, spin: 0.5, charge: 1 / 3 }, { kind: 'quarks and gluons', name: 'top', GeV: 172.57, states: 12, spin: 0.5, charge: 2 / 3 },
  { kind: 'quarks and gluons', name: 'gluon', GeV: FREE, states: 16, spin: 1 },
  { kind: 'W, Z and Higgs', name: 'W', GeV: 80.3692, states: 6, spin: 1 }, { kind: 'W, Z and Higgs', name: 'Z', GeV: 91.188, states: 3, spin: 1 }, { kind: 'W, Z and Higgs', name: 'Higgs', GeV: 125.2, states: 1, spin: 0 },
];
function strength(p: Particle, kT: number): number {
  const x = p.GeV / kT;
  if (p.spin === 2) return p.states * TWO;
  if (p.spin === 1) return p.states * ONE * (x ? damp(HEAVY_HALF, x * 0.73) : 1); // heavy spin 1: the curve of spin 1/2, moved to where these carry most energy
  if (p.spin === 0) return p.states * NONE * damp(HEAVY_NONE, x) * (p.kind === 'pions' ? 1 - damp(HEAVY_HALF, FREE / kT) : 1);
  return p.states * HALF * damp(HEAVY_HALF, x) * (1 - 0.029 * (p.charge ?? 0)); // charge: Page 1977, as in Ukwatta et al. 2016
}
/** Loss of mass times mass squared, without units: 3.75e-5 for a hole like a star, 4.2e-3 at the very end. With the share of each kind. */
export function losses(kg: number): { alpha: number; kinds: { kind: Kind; share: number }[] } {
  const kT = energyScale(kg), by = new Map<Kind, number>(); let alpha = 0;
  for (const p of PARTICLES) { const a = strength(p, kT); alpha += a; by.set(p.kind, (by.get(p.kind) ?? 0) + a); }
  return { alpha, kinds: [...by].map(([kind, a]) => ({ kind, share: a / alpha })).filter((k) => k.share > 1e-6).sort((a, b) => b.share - a.share) };
}
const alphaOf = (kT: number): number => { let a = 0; for (const p of PARTICLES) a += strength(p, kT); return a; };

// ---------------------------------------------------------------- mass and time
const LO = log(1e5), HI = log(1e26), STEPS = 1680, lnTau = new Float64Array(STEPS + 1); // table of log(seconds left) against log(kg)
{ let tau = exp(3 * LO) / (3 * RATE * alphaOf(energyScale(1e5))), f0 = 0; const f = (u: number): number => exp(3 * u) / (RATE * alphaOf(energyScale(exp(u))));
  f0 = f(LO); lnTau[0] = log(tau);
  for (let i = 1; i <= STEPS; i++) { const h = (HI - LO) / STEPS, u = LO + i * h, fm = f(u - h / 2), f1 = f(u); tau += (h / 6) * (f0 + 4 * fm + f1); f0 = f1; lnTau[i] = log(tau); } }
/** Seconds a hole of this mass has left, if nothing falls in. */
export function lifeOf(kg: number): number {
  const u = log(kg);
  if (u <= LO) return kg ** 3 / (3 * RATE * alphaOf(energyScale(kg)));
  if (u >= HI) return kg ** 3 / (3 * RATE * alphaOf(energyScale(kg)));
  const x = ((u - LO) / (HI - LO)) * STEPS, i = min(STEPS - 1, Math.floor(x));
  return exp(lnTau[i] + (lnTau[i + 1] - lnTau[i]) * (x - i));
}
/** Mass when this many seconds are left. */
export function massAt(left: number): number {
  if (left <= 0) return 0;
  const l = log(left);
  if (l <= lnTau[0]) return exp(LO + (l - lnTau[0]) / 3);
  if (l >= lnTau[STEPS]) return exp(HI + (l - lnTau[STEPS]) / 3);
  let a = 0, b = STEPS; while (b - a > 1) { const c = (a + b) >> 1; if (lnTau[c] <= l) a = c; else b = c; }
  return exp(LO + ((HI - LO) / STEPS) * (a + (l - lnTau[a]) / (lnTau[b] - lnTau[a])));
}

// ---------------------------------------------------------------- the sky feeds it
/** Watts of sky glow (temperature T) that the hole swallows. Long waves pass a small hole by: that is counted. */
export function skyFeeds(kg: number, T = SKY_T): number {
  const y = T / temperature(kg); let s = 0; const n = 240; // energy in kT of the glow: t = 0 to 30
  for (let i = 0; i < n; i++) { const t = ((i + 0.5) / n) * 30; s += (lightThrough(t * y) * t ** 3) / expm1(t); }
  const all = 27 * PI * ((G * kg) / (C * C)) ** 2 * 4 * 5.670374419e-8 * T ** 4; // a black disc of 5.2 times the hole's radius from edge to middle, halved
  return (all * s * (30 / n)) / (PI ** 4 / 15);
}
/** The mass that gains as much from the glow of the sky as it loses. Heavier holes grow, lighter ones shrink. */
export function balance(T = SKY_T): number {
  let a = 0.3 * massOfHeat(T), b = 3 * massOfHeat(T);
  for (let i = 0; i < 50; i++) { const m = sqrt(a * b); if (skyFeeds(m, T) > power(m)) b = m; else a = m; }
  return sqrt(a * b);
}
export const power = (kg: number): number => (alphaOf(energyScale(kg)) * RATE * C * C) / (kg * kg);
let even = 0;
/** Years from now until the sky is cold enough for this hole to start shrinking; 0 if it already does. Only the glow of the sky is counted, no gas or dust. */
export function shrinksIn(kg: number): number { even ||= balance(); return kg <= even ? 0 : yearsToSize(kg / even); }

// ---------------------------------------------------------------- everything at once
export interface Hole {
  kg: number; left: number; T: number; GeV: number; radius: number; watts: number; alpha: number;
  kinds: { kind: Kind; share: number }[]; // of the energy sent out
  skyWatts: number; grows: boolean; // today
  photon: number; // eV: where its own light is strongest
}
export function holeAt(kg: number): Hole {
  const { alpha, kinds } = losses(kg), T = temperature(kg), skyWatts = kg > 1e18 ? skyFeeds(kg) : 0, watts = (alpha * RATE * C * C) / (kg * kg); // lighter: billions of times less than it gives
  return { kg, left: lifeOf(kg), T, GeV: energyScale(kg), radius: radius(kg), watts, alpha, kinds, skyWatts, grows: skyWatts > watts, photon: (6.04 * KB * T) / EV };
}

// ---------------------------------------------------------------- how it looks
export type Band = 'radio waves' | 'microwaves' | 'infrared' | 'visible light' | 'ultraviolet' | 'X-rays' | 'gamma rays';
const bandOf = (eV: number): Band => (eV < 1.24e-6 * 1000 ? (eV < 1.24e-6 ? 'radio waves' : 'microwaves') : eV < 1.65 ? 'infrared' : eV < 3.26 ? 'visible light' : eV < 124 ? 'ultraviolet' : eV < 1.24e5 ? 'X-rays' : 'gamma rays');
export interface Look { band: Band; level: number; rgb: [number, number, number]; eye: number; luminous: number }
/** For the picture. level: 0 to 1, evenly in the logarithm of the power, from 1 watt to the last thousandth of a second. rgb: the true colour of its own light (linear,
 *  brightest 1). eye: watts of that light our eyes could see, as good as none for hot holes: they shine in gamma rays. So a bright picture of the end is a translation; say so. */
export function look(kg: number): Look {
  const T = temperature(kg); let X = 0, Y = 0, Z = 0, eye = 0;
  // power per unit of energy: states / (2 pi hbar) x sum of what gets through x E / (e^x - 1)
  const s = (G * kg) / C ** 3, x0 = (HBAR * 2 * PI * C) / (830e-9 * KB * T);
  for (let j = 0; j < 46; j++) {
    const lam = (380 + 10 * j) * 1e-9, w = (2 * PI * C) / lam, x = (HBAR * w) / (KB * T);
    const shape = (27 * (s * w) ** 2 * lightThrough(x) * HBAR * w * (w / lam)) / (PI * (x > 40 ? exp(min(700, x - x0)) : -expm1(-x) * exp(x - x0))); // W per metre of wavelength, scaled by e^x0
    X += shape * EYE[0][j]; Y += shape * EYE[1][j]; Z += shape * EYE[2][j]; if (j < 38) eye += shape * 1e-8;
  }
  const r = max(0, 3.2404542 * X - 1.5371385 * Y - 0.4985314 * Z), g = max(0, -0.969266 * X + 1.8760108 * Y + 0.041556 * Z), b = max(0, 0.0556434 * X - 0.2040259 * Y + 1.0572252 * Z), k = max(r, g, b) || 1;
  const cut = exp(-x0), P = power(kg);
  return { band: bandOf((6.04 * KB * T) / EV), level: max(0, min(1, log(P) / log(power(massAt(1e-3))))), rgb: [r / k, g / k, b / k], eye: eye * cut, luminous: 683 * Y * 1e-8 * cut };
}
/** Gamma rays sent out each second with energy between lo and hi (GeV), in the last 100 seconds, with those from the decay of other particles. Fit of Ukwatta et al. 2016, good to 15%, above 1 GeV. */
export function gammas(left: number, lo = 1, hi = 1e6): number {
  const kT = 7800 / cbrt(left), n = 200; let sum = 0; // GeV, their eq. 21
  for (let i = 0; i < n; i++) {
    const E = lo * pow(hi / lo, (i + 0.5) / n), x = E / kT, S = 0.5 * (1 + Math.tanh(10 * (x - 0.3))), l = log(x);
    if (x > 60) break;
    const F = x <= 2 ? 1 : exp((-0.0962 - 1.982 * (l - 1.908)) * (1 + Math.tanh(20 * (l - 1.908))));
    sum += E * (6.339e23 * x ** -1.5 * (1 - S) + (1.1367e24 * exp(-x) * S) / (x * (x + 1)) + (1.13e19 * x ** 6 * F) / expm1(x));
  }
  return (sum * log(hi / lo)) / n;
}

// ---------------------------------------------------------------- the timeline
export const LAST = 1e-9; // s: where the timeline stops
/** Seconds left at place x (0 to 1) on a timeline from a hole of startKg to its last billionth of a second. The last minutes get as much room as the first billions of years. */
export const leftAt = (startKg: number, x: number): number => lifeOf(startKg) * pow(LAST / lifeOf(startKg), max(0, min(1, x)));
export const placeOfLeft = (startKg: number, left: number): number => log(left / lifeOf(startKg)) / log(LAST / lifeOf(startKg));
export interface HoleEvent { left: number; kg: number; text: string; sure: Sure }

const TNT = 4.184e9; // J in a ton of explosive (TNT)
export function eventsOf(startKg: number): HoleEvent[] {
  const out: HoleEvent[] = [], life = lifeOf(startKg), say = (kg: number, text: string, sure: Sure = 'predicted'): void => { if (kg <= startKg) out.push({ left: lifeOf(kg), kg, text, sure }); };
  const hot = (GeV: number): number => (HBAR * C ** 3) / (8 * PI * G * GeV * 1e9 * EV), peak = 4.5; // mass at which kT is this
  even ||= balance();
  out.push({ left: life, kg: startKg, text: `A black hole of ${kilos(startKg)}, ${lengthWords(radius(startKg))} from middle to edge.${startKg > even ? ' Today the glow of the sky would still feed it. Here it is alone in cold, empty space.' : ''}`, sure: 'predicted' });
  say(even, 'Hotter than the sky of today. Even out there it would now lose more than it takes in.');
  say(massOfHeat(798), 'Hot enough to glow in light we could see. But it is far too small for any eye.');
  say(hot(0.51099895e-3 / peak), 'Hot enough to throw out electrons and their antimatter twins.');
  say(hot(0.1056583755 / peak), 'Hot enough for muons, heavy cousins of the electron.');
  say(hot(FREE / peak), 'Hot enough for quarks and gluons, the pieces inside atoms. It now shrinks several times faster.');
  say(hot(172.57 / peak), 'Far hotter than anything ever made on Earth. It sends out every kind of particle we have found.');
  out.push({ left: 60, kg: massAt(60), text: `One minute left. ${plain(massAt(60) / 1000, 2)} tons remain.`, sure: 'predicted' });
  out.push({ left: 1, kg: massAt(1), text: `One second left. The energy still to come equals ${plain((massAt(1) * C * C) / TNT, 2)} tons of explosive.`, sure: 'predicted' });
  const sun = massForPower(3.828e26); out.push({ left: lifeOf(sun), kg: sun, text: 'For this last moment it gives off more power than the Sun.', sure: 'predicted' });
  out.push({ left: 0, kg: 0, text: 'The end. Nobody knows if anything is left: that needs a theory of gravity for the very small.', sure: 'unknown' });
  return out.filter((e) => e.left <= life).sort((a, b) => b.left - a.left);
}
/** The mass of a hole that gives off this many watts. */
export function massForPower(watts: number): number { let a = 1e-3, b = 1e32; for (let i = 0; i < 120; i++) { const m = sqrt(a * b); if (power(m) > watts) a = m; else b = m; } return sqrt(a * b); }

// ---------------------------------------------------------------- words
const many = (n: string, one: string): string => `${n} ${one}${n === '1' ? '' : 's'}`;
const kilos = (kg: number): string => (kg >= 0.01 * SUN_KG ? many(plain(kg / SUN_KG), 'Sun') : kg >= 1e21 ? many(plain(kg / 5.9722e24, 2), 'Earth') : kg >= 1e6 ? `${plain(kg / 1000)} tons` : kg >= 1 ? `${plain(kg)} kg` : `${plain(kg * 1000)} grams`);
const lengthWords = (m: number): string => (m >= 1000 ? `${plain(m / 1000)} km` : m >= 1 ? `${plain(m)} m` : m >= 1e-4 ? `${plain(m * 1000)} mm` : m >= 1e-6 ? `${plain(m * 1e6)} thousandths of a mm` : m >= 1e-9 ? `${plain(m * 1e9)} millionths of a mm` : `${plain(m, 2)} m`);
const short = (s: number): string => (s >= 1e-6 ? span(s / YEAR_S) : `${plain(s * 1e9)} billionths of a second`);
const NAMES: Record<Kind, string> = { light: 'light', 'gravity waves': 'gravity waves', neutrinos: 'neutrinos', electrons: 'electrons', 'muons and taus': 'muons and taus', pions: 'pions', 'quarks and gluons': 'quarks and gluons', 'W, Z and Higgs': 'W, Z and Higgs particles' };
export function factsAt(kg: number): Fact[] {
  if (kg < PLANCK_KG) return [{ label: 'What is left', value: 'not known', note: 'Smaller than this, no theory we have can be trusted.', sure: 'unknown' }];
  const h = holeAt(kg), v = look(kg), out: Fact[] = [], suns = h.watts / 3.828e26;
  out.push({ label: 'Mass', value: kilos(kg) }, { label: 'Middle to edge', value: lengthWords(h.radius), note: h.radius < 8.4e-16 ? 'Smaller than a proton.' : h.radius < 1e-10 ? 'Smaller than an atom.' : undefined, sure: 'predicted' });
  out.push({ label: 'Temperature', value: `${plain(h.T)} K`, note: h.T < SKY_T ? `Colder than the glow of the sky, ${SKY_T} K.` : undefined, sure: 'predicted' });
  out.push({ label: 'Gives off', value: suns > 0.01 ? `${plain(suns)} times the power of the Sun` : `${plain(h.watts)} watts`, note: h.kinds.slice(0, 3).map((k) => `${plain(k.share * 100, 2)}% ${NAMES[k.kind]}`).join(', ') + '.', sure: 'predicted' });
  if (kg > 1e20) {
    const wait = shrinksIn(kg);
    out.push({ label: 'Would take in today', value: `${plain(h.skyWatts)} watts`, note: h.grows ? `From the glow of the sky. So a hole like this grows now, and starts to shrink in some ${wait > 1e9 && wait < 1e12 ? `${Math.round(wait / 1e11) * 100 || Math.round(wait / 1e10) * 10} billion years` : span(wait)}, if space goes on growing as it does now.` : 'From the glow of the sky. That is less than it gives off, so it shrinks.', sure: 'predicted' });
  }
  out.push({ label: h.grows ? 'Would last, with nothing falling in' : 'Time left', value: short(h.left), sure: 'predicted' });
  out.push({ label: 'Its light is mostly', value: v.band, note: v.band === 'gamma rays' ? 'Our eyes would see nothing. The picture turns gamma rays into colours.' : v.band === 'visible light' ? 'But so little that no eye could see it.' : 'Our eyes cannot see it.', sure: 'predicted' });
  return out;
}

export const parts = (): { what: string; sure: Sure; text: string }[] => [
  { what: 'That black holes leak', sure: 'predicted', text: 'Stephen Hawking worked it out in 1974. Almost all physicists accept it. Nobody has seen it.' },
  { what: 'That such small holes exist', sure: 'unknown', text: 'They could only have been made in the first moments of the universe. Telescopes look for their last flash and have found none so far.' },
  { what: 'Which particles come out', sure: 'predicted', text: 'All kinds we know, each once the hole is hot enough. Kinds we have not found yet would make the end faster.' },
  { what: 'The brightness and colour in the picture', sure: 'predicted', text: 'The end shines in gamma rays. They are turned into colours here, and the brightness is squeezed so that the screen can show it.' },
  { what: 'The very last moment', sure: 'unknown', text: 'When the hole is lighter than a grain of dust, about 0.02 milligrams, no known theory works.' },
];
