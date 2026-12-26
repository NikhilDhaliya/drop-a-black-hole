// A star of 25 Suns falls in on itself. The moments are years since its core fell in. Sources: docs/credits-films.md.
import { between, ease, larger, lasting, room, SUN, turnTo } from './ways.ts';
import type { Film } from './film.ts';
import type { View } from '../director.ts';
import type { V3 } from '../types.ts';

const BARE = 1.1 * SUN; // half as wide as it is on its last day

export const starToHole: Film = {
  id: 'star-to-hole', title: 'A star turns into a black hole', sub: 'It was born with twenty-five times the matter of our Sun', of: { suns: 25 }, seconds: 72,
  lines: [
    { from: 4.6, to: 10.9, say: 'Does a star this heavy explode, or does it simply go out? Nobody is yet sure.' },
    { from: 12, to: 22, say: 'Its last fuel will burn for about a day. Then its iron heart, smaller than the Earth, will fall inwards at up to a quarter of the speed of light.' },
    { from: 23.1, to: 25.4, say: 'Let its last day begin.' },
    { from: 35.5, to: 46.7, say: 'In two thousand and nine, some twenty million light years away, a star born about this heavy flared for some months, and then faded from sight. It may have ended like this.' },
    { from: 53.4, to: 60, say: 'The core it spent its life building, about as heavy as two million Earths, is now sealed inside.' },
    { from: 61.2, to: 67.4, say: 'Our galaxy should hold a hundred million holes like this one, and almost none has ever been found.' },
  ],
  time: [[0, -300], [4.6, -300], [22.2, -0.02], [25.4, -0.00274], [31.5, 0], [32.3, 1.3e-7], [33.8, 2.6e-7], [48, 0.0046], [52, 0.02], [72, 5]], grain: 1e-7,
  names: () => [],
  corner: (y, t) => (t < 4.8 ? '' : y < 0 ? `${lasting(-y)} before the end` : `${lasting(y)} after the end`),
  look(c): View | null {
    const { star, t } = c; if (!star) return null;
    const out = room(BARE, c, 0.62) * (1 - 0.05 * ease(4, 30, t)), wide = larger(out, room(Math.max(BARE, c.gas), c, 0.8)), near = room(star.r, c, 0.2);
    return { at: [...star.pos] as V3, dist: t < 48 ? wide : between(wide, near, ease(48, 52.8, t)), yaw: turnTo(c.galaxy.yaw - 0.45, 0.0066 * t), pitch: 0.1 };
  },
};
