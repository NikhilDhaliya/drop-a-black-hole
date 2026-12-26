// Sources: docs/credits-films.md.
import { eventFilm, type Stand } from '../film.ts';

const STAND: Stand[] = [
  { t: 0, far: 0.706, yaw: 2.23, pitch: -0.1 },
  { t: 6, far: 0.647, yaw: 2.167, pitch: -0.1 },
  { t: 14, far: 0.735, yaw: 2.017, pitch: -0.08 },
  { t: 20, far: 0.853, yaw: 1.85, pitch: -0.05 },
  { t: 26, yaw: 1.7 },
  { t: 32, yaw: 1.5 },
  { t: 38, yaw: 1.27, pitch: -0.01 },
  { t: 44, yaw: 1.065, pitch: -0.02 },
  { t: 51, far: 0.885, yaw: 0.762, pitch: -0.04 },
  { t: 56, far: 1.14, yaw: 0.92, pitch: -0.07 },
  { t: 62, far: 1.27, yaw: 1.25, pitch: -0.1 },
  { t: 69, far: 1.36, yaw: 1.43, pitch: -0.12 },
  { t: 76, far: 1.36, yaw: 1.5, pitch: -0.13 },
];

export default eventFilm({
  id: 'hawking', title: 'A black hole leaks away', sub: '529 million tons in a space smaller than a proton', seconds: 76,
  lines: [
    { from: 4.6, to: 10.2, say: 'Every black hole ever found is colder than empty space, and still growing.' },
    { from: 11.4, to: 18.2, say: 'In nineteen seventy-four Stephen Hawking worked out that a small one would be hot, and slowly leak away.' },
    { from: 20.2, to: 28.4, say: 'One as heavy as a small mountain, made when the universe began, would be ending today. Whether any were made, nobody knows.' },
    { from: 30.8, to: 40.3, say: 'Leaking makes it hotter, and heat makes it leak faster. Its last second gives out what the whole Earth receives from the Sun in eight days.' },
    { from: 56, to: 58.2, say: 'No such flash has ever been seen.' },
    { from: 59.4, to: 69.6, say: 'If Hawking was right, the great ones will go the same way, long after the last star is out. Their flashes may be among the last light the universe makes.' },
  ],
  time: [[0, 0], [4.6, 0.025], [11.4, 0.07], [20.2, 0.15], [30.8, 0.32], [41.7, 0.56], [44, 0.622], [51, 0.94], [52.4, 0.948], [56, 0.965], [62, 0.981], [70, 0.993], [76, 1]],
  stand: STAND,
  holds: [{ from: 19, to: 38, soft: 6, dist: 8.8, yaw: 1.05, pitch: 0.16, target: [-2.3, 0.1, -1.1], then: { dist: 9.4, yaw: 1.2 } }], // to its edge
  tall: { stand: STAND.map((s) => (s.t < 21 ? { ...s, far: (s.far ?? 1) * 1.3 } : s)), holds: [{ from: 19, to: 38, soft: 6, dist: 11.4, yaw: 1.05, pitch: 0.16, target: [0, 1.4, 0], then: { dist: 12.4, yaw: 1.2 } }] },
});
