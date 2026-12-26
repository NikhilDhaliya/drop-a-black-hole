// A star of 15 Suns explodes. The moments are years since the first light leaves its surface. Sources: docs/credits-films.md.
import { between, ease, larger, lasting, room, SUN, turnTo } from './ways.ts';
import type { Film } from './film.ts';
import type { View } from '../director.ts';
import type { V3 } from '../types.ts';

const GIANT = 1409 * SUN; // half as wide as it is on its last day

export const supernova: Film = {
  id: 'supernova', title: 'A star explodes', sub: 'It was born with fifteen times the matter of our Sun', of: { suns: 15 }, seconds: 82,
  lines: [
    { from: 4.6, to: 17.1, say: 'This giant is wider than Jupiter’s orbit, and its gas is, on average, more than two hundred thousand times thinner than air. Its core will take about one second to collapse.' },
    { from: 18.2, to: 22.2, say: 'That second has already passed. Wait for the light.' },
    { from: 31, to: 41, say: 'What you see is less than one percent of the energy. The rest left two days before the first light, as neutrinos, which pass through almost anything.' },
    { from: 42.4, to: 49.5, say: 'It only looks slow because we are backing away. That gas would cross the Atlantic in under two seconds.' },
    { from: 62.4, to: 71.2, say: 'That one second left a ball twenty-four kilometres wide, heavier than the Sun. Nearly all the rest flew off between the stars.' },
    { from: 72.6, to: 78.3, say: 'Nearly all the oxygen you have ever breathed was set free by stars that ended like this.' },
  ],
  time: [[0, -300], [4.6, -300], [17.5, -0.0056], [18.2, -0.0052], [22.2, -0.0008], [23.8, 0], [28, 1e-4], [31, 5e-4], [41.1, 0.05], [42.5, 0.11], [49.8, 8], [61.5, 2200], [67.5, 24_000], [82, 40_000]], grain: 1e-6,
  names: () => [],
  corner: (y, t) => (t < 4.8 ? '' : y < 0 ? `${lasting(-y)} before the light` : `${lasting(y)} after the light`),
  look(c): View | null {
    const { star, t } = c; if (!star) return null;
    const out = room(GIANT, c, 0.72) * (1 - 0.05 * ease(4, 23, t)), wide = larger(out, room(Math.max(GIANT, c.gas), c, 0.84)), near = room(star.r, c, 0.11);
    return { at: [...star.pos] as V3, dist: t < 61 ? wide : between(wide, near, ease(61, 67.5, t)), yaw: turnTo(c.galaxy.yaw - 0.5, 0.011 * t), pitch: 0.12 + 0.1 * ease(42, 61, t) };
  },
};
