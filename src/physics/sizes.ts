// How big things are: twenty real things in a row, each beside the next, all at the same scale. Lengths in km.
// Sources: docs/credits-sizes.md. No screen in here.
import { AU_KM, rs } from '../types.ts';
import { REAL_STARS } from './experiments.ts';
import { plain, span } from './facts.ts';

const { exp, log, log10, min, max } = Math;
export const LY_KM = 63241.077 * AU_KM;
const SUN_KM = 695_700, EARTH_KM = 6371.0084, KMS = 299_792.458;

export type Sort = 'star' | 'planet' | 'hole' | 'system' | 'reach' | 'near' | 'cluster' | 'galaxy' | 'group' | 'web' | 'all';
export interface Thing {
  id: string; name: string; sort: Sort;
  r: number; // km, half its true width
  say: string; // what it is
  width?: string; // its width in words, where three figures would claim too much
  sure?: 'traced' | 'predicted'; basis?: string; note?: string;
  color: string;
}
const star = (id: string): number => REAL_STARS[id].R * SUN_KM, hole = (suns: number): number => rs(suns) * AU_KM;

export const THINGS: Thing[] = [
  { id: 'neutron', name: 'A neutron star', sort: 'star', r: 12.35, width: '25 km across', color: '#a9c4ff', basis: 'Measured, give or take 1.5 km', say: 'J0740+6620, the core that a dead giant star left behind. No wider than a city, and heavier than two Suns.' },
  { id: 'moon', name: 'The Moon', sort: 'planet', r: 1737.4, color: '#b9b6b0', say: 'Our Moon. Just over a quarter as wide as Earth.' },
  { id: 'siriusb', name: 'Sirius B', sort: 'star', r: star('siriusb'), color: '#cddcff', say: 'A white dwarf: all that is left of a star that has burnt out. It is as heavy as the Sun and smaller than Earth.' },
  { id: 'earth', name: 'Earth', sort: 'planet', r: EARTH_KM, color: '#6f9fd8', say: 'Home. Everyone who ever lived, lived here.' },
  { id: 'jupiter', name: 'Jupiter', sort: 'planet', r: 69_911, color: '#d3b08c', say: 'The largest planet of the Sun. Eleven Earths side by side are as wide as Jupiter.' },
  { id: 'proxima', name: 'Proxima Centauri', sort: 'star', r: star('proxima'), color: '#ff9a62', say: 'The nearest star after the Sun, and a small one. It is only 1.6 times as wide as Jupiter, but 128 times as heavy.' },
  { id: 'sun', name: 'The Sun', sort: 'star', r: SUN_KM, color: '#ffd9a0', say: 'Our star. The whole path of the Moon around Earth would fit inside it.' },
  { id: 'sgra', name: 'Sagittarius A*', sort: 'hole', r: hole(4.297e6), color: '#8d93a6', basis: 'Worked out from its measured weight', say: 'The black hole in the middle of the Milky Way, as heavy as 4.3 million Suns. It would fit inside the path of Mercury.' },
  { id: 'rigel', name: 'Rigel', sort: 'star', r: star('rigel'), color: '#b8ccff', say: 'A blue-white giant star, the bright foot of Orion. It shines like 120,000 Suns.' },
  { id: 'betelgeuse', name: 'Betelgeuse', sort: 'star', r: star('betelgeuse'), color: '#ff8a4a', say: 'A red giant star near its end. In the place of the Sun it would swallow Mercury, Venus, Earth and Mars.' },
  { id: 'vycma', name: 'VY Canis Majoris', sort: 'star', r: star('vycma'), color: '#ff7a3c', say: 'One of the largest stars known. In the place of the Sun it would swallow Jupiter too.' },
  { id: 'system', name: 'The Sun’s planets', sort: 'system', r: 30.07 * AU_KM, color: '#9fb4d8', say: 'The paths of the eight planets, out to Neptune. The Sun in the middle is far too small to see from here, so its light marks the place.' },
  { id: 'voyager', name: 'Voyager 1’s journey', sort: 'reach', r: 1.0016 * 86_400 * 299_792.458, width: '52 billion km across', color: '#a8c6e8', basis: 'Measured, at the end of 2026', say: 'As far as anything people made has ever come. Voyager 1 left in 1977, and light now needs a whole day to reach it.' },
  { id: 'ton', name: 'TON 618', sort: 'hole', r: hole(4.07e10), color: '#8d93a6', basis: 'Worked out from its weight, which is not well known', say: 'One of the heaviest black holes known: about 40 billion Suns. An older estimate says 66 billion. Its hot gas outshines whole galaxies.' },
  { id: 'near', name: 'The nearest stars', sort: 'near', r: 12 * LY_KM, width: '24 light years across', color: '#ffe2b0', say: 'Every star we know of within 12 light years of the Sun. Between them there is almost nothing.', note: 'The points are drawn about a million times too wide. True to scale, the Sun would be a speck some ten atoms wide on this screen.' },
  { id: 'omega', name: 'Omega Centauri', sort: 'cluster', r: 75 * LY_KM, width: '150 light years across', color: '#ffe0a8', basis: 'Measured. Its thin outer edge reaches farther', say: 'A ball of about ten million old stars, the largest of its kind around the Milky Way.', note: 'Counted with its thin outer edge it is 450 light years wide.' },
  { id: 'milky', name: 'The Milky Way', sort: 'galaxy', r: 50_000 * LY_KM, width: 'About 100,000 light years across', color: '#ffe9c9', basis: 'Measured. A galaxy has no sharp edge', say: 'Our galaxy, with more than a hundred billion stars. The Sun is one of them, about halfway out.', note: 'Some counts follow its thin outer stars twice as far.' },
  { id: 'group', name: 'The Local Group', sort: 'group', r: 4.7e6 * LY_KM, width: 'About 9 million light years across', color: '#c9d4ff', basis: 'Measured. A group has no sharp edge', say: 'The Milky Way, Andromeda and at least 80 small galaxies, held together by gravity. Twenty-eight of them are shown.' },
  { id: 'web', name: 'The web of galaxies', sort: 'web', r: 2.5e8 * LY_KM, width: 'A piece 500 million light years across', color: '#a99cff', sure: 'predicted', basis: 'Grown by the computer, with the measured laws', say: 'Galaxies stand in threads and knots, with empty rooms between them. The real web looks like this. Where the knots stand here is chance.' },
  { id: 'all', name: 'All that can be seen', sort: 'all', r: 46.2e9 * LY_KM, width: 'About 92 billion light years across', color: '#ff9d5c', basis: 'Worked out from the measured growth of space', sure: 'traced', say: 'Everything whose light has had time to reach us. We sit in the middle, as everybody does in their own. How much lies beyond, nobody knows.', note: 'Often given as 93 billion. The last figure depends on how fast space grows, which is still being argued about.' },
];
/** What is seen of a thing on the screen: a hole swallows the light that passes near it, so its dark spot is wider than the hole itself. */
export const SPOT = 1.5 * Math.sqrt(3);
export const drawn = (t: Thing): number => t.r * (t.sort === 'hole' ? SPOT : 1);

const STAY = 3.1, GAP = 0.5; // seconds beside each thing; free space before it, in its own half widths
/** Where each one stands along the row, km. The first one is at 0. */
export const PLACE: number[] = THINGS.reduce<number[]>((out, t, i) => { out.push(i ? out[i - 1] + drawn(THINGS[i - 1]) + (1 + GAP) * drawn(t) : 0); return out; }, []);
const starts: number[] = [0];
for (let i = 1; i < THINGS.length; i++) starts.push(starts[i - 1] + STAY + 0.9 + 0.75 * log10(drawn(THINGS[i]) / drawn(THINGS[i - 1])));
export const SECONDS = starts[starts.length - 1] + STAY + 3;
/** When the picture has arrived at a thing, 0 to 1. */
export const when = (i: number): number => starts[i] / SECONDS;

/** What is in the middle at a moment: the scale (km for one half width of the picture's thing), the place along the row, and the thing. */
export function lookAt(at: number): { i: number; go: number; scale: number; x: number } {
  const t = min(1, max(0, at)) * SECONDS; let i = 0; while (i < THINGS.length - 1 && starts[i + 1] <= t) i++;
  const a = drawn(THINGS[i]); if (i === THINGS.length - 1) return { i, go: 0, scale: a, x: PLACE[i] };
  const b = drawn(THINGS[i + 1]), s0 = starts[i] + STAY, u = max(0, (t - s0) / (starts[i + 1] - s0)), go = u * u * u * (u * (u * 6 - 15) + 10);
  // Going back evenly in the logarithm, and sideways in step with it: the eye then backs away from one fixed point.
  const scale = go <= 0 ? a : exp(log(a) + go * (log(b) - log(a))); return { i, go, scale, x: PLACE[i] + ((PLACE[i + 1] - PLACE[i]) * (scale - a)) / (b - a) };
}

// ---- words
/** Any length in km, in the unit that suits it. */
export const long = (km: number): string => {
  if (km < 1e-8) return km < 1e-13 ? 'smaller than an atom' : `${plain(km * 1e12, 2)} millionths of a mm`; if (km < 1e-5) return `${plain(km * 1e6, 2)} mm`; if (km < 1e-3) return `${plain(km * 1e5, 2)} cm`; if (km < 1) return `${plain(km * 1000, 2)} m`;
  if (km < 3e11) return `${plain(km, km < 1000 ? 3 : 4)} km`; if (km < 0.1 * LY_KM) return `${plain(km / AU_KM)} times the way from Earth to the Sun`; return `${plain(km / LY_KM)} light years`; };
export const wide = (t: Thing): string => t.width ?? (t.r > 1e9 ? `${plain(2 * t.r)} km across` : t.r < 1e5 ? `${Math.round(2 * t.r).toLocaleString('en-US')} km across` : `${plain(2 * t.r, 4)} km across`);

export type By = 'earth' | 'sun' | 'path';
export const RULERS: Record<By, { name: string; one: string; many: string; r: number }> = {
  earth: { name: 'Earth', one: 'Earth', many: 'Earths', r: EARTH_KM },
  sun: { name: 'The Sun', one: 'the Sun', many: 'Suns', r: SUN_KM },
  path: { name: 'Earth’s path', one: 'Earth’s path around the Sun', many: 'of Earth’s paths around the Sun', r: AU_KM },
};
export function factsAt(i: number, by: By): { label: string; value: string; note?: string }[] {
  const t = THINGS[i], q = RULERS[by], n = t.r / q.r, out: { label: string; value: string; note?: string }[] = [];
  out.push({ label: `Next to ${q.one}`, value: Math.abs(n - 1) < 0.01 ? 'The very same' : n > 1 ? `${plain(n, n < 1e6 ? 3 : 2)} ${q.many} in a row` : `${1 / n < 10 ? `${plain(100 * n, 2)}% as wide` : `${plain(1 / n, 2)} of them in a row are as wide as ${q.one}`}` });
  if (n > 1.01 && by !== 'path' && ['star', 'planet', 'hole'].includes(t.sort)) out.push({ label: 'Room inside', value: `for ${plain(n ** 3, 2)} ${q.many}`, note: 'By volume, if they could be melted together.' });
  if (t.sort === 'all') out.push({ label: 'The farthest light', value: 'has travelled for 13.8 billion years', note: 'Space grew behind it all the while. That is why the place it came from is 45 billion light years away by now.' });
  else out.push({ label: 'Light crosses it in', value: span((2 * t.r) / KMS / 31_557_600) });
  // A model one can picture: Earth a pea; later the planets' paths a coin; later the Milky Way a plate.
  const [what, size, real] = t.r < 1.5e10 ? ['Earth were a pea, 8 mm wide', 8e-6, 2 * EARTH_KM] : t.r < 1e16 ? ['the paths of the planets were a coin, 2 cm wide', 2e-5, 60.14 * AU_KM] : ['the Milky Way were a plate, 25 cm wide', 2.5e-4, 1e5 * LY_KM];
  if (!((t.id === 'earth') || t.id === 'milky')) out.push({ label: `If ${what}`, value: `this would be ${long((2 * t.r * (size as number)) / (real as number))} wide` });
  if (t.sort === 'hole') out.push({ label: 'The dark spot', value: '2.6 times as wide as the hole', note: 'A black hole also swallows the light that passes near it. The width given is that of the hole itself.' });
  if (t.sort === 'hole') out.push({ label: 'The gas around it', value: 'drawn as theory says', note: 'No telescope has ever seen it this sharply.' });
  if (t.note) out.push({ label: 'Good to know', value: t.note });
  if (i) { const f = t.r / THINGS[i - 1].r; out.push({ label: 'Compared with the one before', value: `${plain(f, f < 10 ? 2 : 3)} times as wide` }); }
  return out;
}

// ---- things made of many
/** The planets' paths: size (AU), how oval, tilt, where the tilt starts, where the near end lies (degrees), colour. JPL, J2000. */
export const PATHS: [number, number, number, number, number, string][] = [
  [0.38710, 0.20563, 7.005, 48.331, 77.456, '#b3a89c'], [0.72333, 0.00678, 3.395, 76.680, 131.533, '#e2c892'], [1.00000, 0.01671, 0, 0, 102.947, '#6f9fd8'], [1.52366, 0.09341, 1.851, 49.579, 336.041, '#d98259'],
  [5.20336, 0.04839, 1.305, 100.556, 14.754, '#d3b08c'], [9.53707, 0.05415, 2.484, 113.715, 92.432, '#e0cb9a'], [19.1913, 0.04717, 0.770, 74.230, 170.964, '#9fd6dc'], [30.0690, 0.00859, 1.769, 131.722, 44.971, '#5f82e0'],
];
/** Every star system known within 12 light years: right ascension, declination (degrees), light years, colour, name where it is shown. */
export const NEAREST: [number, number, number, string, string?][] = [
  [219.90, -60.83, 4.344, '#ffe9b8', 'Alpha Centauri'], [217.43, -62.68, 4.2465, '#ff8a55'], [269.45, 4.69, 5.963, '#ff8a55', 'Barnard’s star'], [162.33, -53.32, 6.50, '#b5482c'], [133.80, -7.24, 7.43, '#7a3022'], [164.12, 7.01, 7.856, '#ff7f4d'],
  [165.83, 35.97, 8.304, '#ff9a62'], [101.29, -16.72, 8.709, '#d5e2ff', 'Sirius'], [24.75, -17.95, 8.77, '#ff7f4d'], [282.46, -23.84, 9.706, '#ff8a55'], [355.48, 44.18, 10.306, '#ff7f4d'], [53.23, -9.46, 10.474, '#ffc98a', 'Epsilon Eridani'],
  [346.47, -35.85, 10.72, '#ff9a62'], [176.94, 0.80, 11.007, '#ff8a55'], [339.64, -15.30, 11.11, '#ff7f4d'], [316.72, 38.75, 11.40, '#ffb877'], [114.83, 5.23, 11.46, '#fff4dc', 'Procyon'], [280.69, 59.63, 11.49, '#ff8a55'],
  [4.60, 44.02, 11.62, '#ff9a62'], [127.46, 26.78, 11.68, '#ff7f4d'], [330.84, -56.79, 11.87, '#ffc08a'], [26.02, -15.94, 11.912, '#ffe2ab', 'Tau Ceti'], [53.99, -44.51, 11.98, '#ff7f4d'],
];
const KPC = 3261.5638; // light years
/** The larger galaxies of the Local Group: right ascension, declination (degrees), distance (thousand parsecs), width (light years), light (Suns), name where it is shown. McConnachie 2012. */
export const GROUP: [number, number, number, number, number, string?][] = [
  [10.68, 41.27, 783, 152000, 2.6e10, 'Andromeda'], [23.46, 30.66, 809, 61000, 3e9, 'Triangulum'], [80.89, -69.76, 51, 32000, 1.5e9], [13.19, -72.83, 64, 19000, 4.6e8], [283.83, -30.55, 26, 10000, 2.1e7], [40.00, -34.45, 147, 5000, 2e7], [15.04, -33.71, 86, 3000, 2.3e6],
  [152.12, 12.31, 254, 2500, 5.5e6], [168.37, 22.15, 233, 1500, 7.4e5], [10.67, 40.87, 805, 6500, 3.2e8], [10.09, 41.69, 824, 17000, 3.3e8], [8.30, 48.51, 676, 9000, 6.2e7], [9.74, 48.34, 617, 8000, 6.8e7], [5.07, 59.30, 794, 5000, 8.6e7],
  [296.24, -14.80, 459, 7000, 1e8, 'Barnard’s galaxy'], [16.20, 2.12, 755, 10000, 1e8], [0.49, -15.46, 933, 8000, 4.3e7], [149.86, 30.75, 798, 4000, 6e6], [352.15, 14.74, 920, 3000, 6.6e6], [311.72, -12.85, 1072, 2000, 1.6e6], [340.46, -64.42, 887, 2000, 5.6e5], [6.55, -11.04, 755, 3000, 2.6e6],
  [292.50, -17.68, 1067, 2500, 3.5e6], [27.78, -44.44, 415, 2000, 7.7e5], [11.42, 38.04, 745, 4000, 3.9e6], [19.12, 33.42, 652, 5000, 7.6e6], [139.01, 52.84, 1361, 3000, 8.3e6],
];
export const spotIn = (ra: number, dec: number, d: number): [number, number, number] => { const a = (ra * Math.PI) / 180, b = (dec * Math.PI) / 180; return [d * Math.cos(b) * Math.cos(a), d * Math.cos(b) * Math.sin(a), d * Math.sin(b)]; };
/** The group with the middle between the two large ones at 0, light years (sky axes). */
export function groupPlaces(): { at: [number, number, number]; wide: number; light: number; name?: string }[] {
  const all = [{ at: [0, 0, 0] as [number, number, number], wide: 100000, light: 2e10, name: 'The Milky Way' as string | undefined }, ...GROUP.map(([ra, dec, kpc, w, light, name]) => ({ at: spotIn(ra, dec, kpc * KPC), wide: w, light, name }))];
  const mid = all[1].at.map((x) => x / 2); return all.map((g) => ({ ...g, at: [g.at[0] - mid[0], g.at[1] - mid[1], g.at[2] - mid[2]] }));
}
/** How far lumps have grown by today: makeCosmos().growth(today), checked in the tests. */
export const GROWN = 0.7793;
/** What light from a place this far away (billion light years today) shows us: how long ago it left, in billion years. From the measured recipe of the universe, checked in the tests. */
export const SHELLS: { gly: number; ago: number; z: number }[] = [
  { gly: 0, ago: 0, z: 0 }, { gly: 11.1, ago: 7.95, z: 1 }, { gly: 17.3, ago: 10.5, z: 2 }, { gly: 27.5, ago: 12.9, z: 6 }, { gly: 32.3, ago: 13.4, z: 11.4 }, { gly: 45.2, ago: 13.8, z: 1090 },
];
