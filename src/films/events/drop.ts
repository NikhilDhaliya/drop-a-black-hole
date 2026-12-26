// Sources: docs/credits-films.md.
import { eventFilm, type Hold, type Stand } from '../film.ts';

/** In a narrow window one stands farther back. */
const narrow = (): number => (typeof innerWidth === 'number' ? Math.max(1, (1.7778 * innerHeight) / innerWidth) : 1);
/** At the Moon while the words are there, beside the neutron star for its line, and round to Pluto while it is the last that falls. */
const holds = (): Hold[] => { const k = narrow(); return [
  { from: 0, to: 17.5, soft: 5, dist: 7 * k, yaw: 0.25, pitch: 0.02, target: [4.16, -2.3, 0] }, { from: 22, to: 31, soft: 3.5, dist: 9 * k, yaw: -0.2, pitch: 0.03, target: [-3.4, -1, 0] },
  { from: 42, to: 82.5, soft: 5.5, dist: 10 * k, yaw: 0.6, pitch: 0.04, target: [3.2, -0.9, 0], then: { target: [4.7, -1.9, 0] } }, { from: 76.4, to: 84, soft: 5.5, dist: 11.2 * k, yaw: 0.62, pitch: 0.05, target: [1.1, -1.1, 0], then: { yaw: 0.36 } },
]; };
const WIDE: Stand[] = [
  { t: 0, far: 0.75, yaw: 0.6, pitch: 0.06 }, { t: 4.6, far: 0.6, yaw: 0.34, pitch: 0.04 }, { t: 8.6, far: 0.41, yaw: -0.08, pitch: 0.02 }, { t: 12, far: 0.4, yaw: -0.3, pitch: 0.01 }, { t: 14, far: 0.53, yaw: -0.27 }, { t: 16, far: 0.72, yaw: -0.18 }, { t: 19, far: 0.8, yaw: -0.1 }, { t: 27, far: 0.8, yaw: -0.25, pitch: 0.03 }, { t: 35, far: 0.78, yaw: -0.05, pitch: 0.01 },
  { t: 43, far: 0.8, yaw: -0.05 }, { t: 52, far: 0.86, yaw: 0 }, { t: 60, far: 0.74, yaw: 0.2 }, { t: 68, far: 0.54, yaw: 0.42 }, { t: 76.4, far: 0.45, yaw: 0.5 }, { t: 78.8, far: 0.72, yaw: 0.36 }, { t: 81.4, far: 0.95, yaw: 0.14 }, { t: 84, far: 0.96, yaw: 0 },
];
/** On a phone held upright the worlds stand in two rows. */
const TALL: Stand[] = [
  { t: 0, far: 1.02, yaw: 0.35, pitch: 0.06 }, { t: 4, far: 0.85, yaw: 0.22, pitch: 0.03 }, { t: 8.6, far: 0.41, yaw: 0, pitch: 0.02 }, { t: 12, far: 0.37, yaw: -0.2, pitch: 0.02 }, { t: 14, far: 0.52, yaw: -0.18 }, { t: 16, far: 0.8, yaw: -0.12 }, { t: 19, far: 1.02, yaw: -0.05 }, { t: 27, far: 1.04, yaw: -0.2, pitch: 0.03 }, { t: 35, far: 1.02, yaw: -0.02, pitch: 0.01 }, { t: 43, far: 1.04, yaw: 0.12 },
  { t: 52, far: 1.06, yaw: 0.05 }, { t: 60, far: 0.95, yaw: 0.12 }, { t: 68, far: 0.78, yaw: 0.2 }, { t: 75, far: 0.66, yaw: 0.24 }, { t: 84, far: 1.04, yaw: 0.1, pitch: 0.04 },
];

const film = eventFilm({
  id: 'drop', title: 'Fall on other worlds', sub: 'One kilometre, thirteen worlds, no air, in real time', seconds: 84,
  lines: [
    { from: 4.6, to: 13.2, say: 'On the last moonwalk of Apollo fifteen, an astronaut let go of a hammer and a falcon’s feather. They reached the dust together.' },
    { from: 14.3, to: 18.6, say: 'Without air, weight changes nothing. Let go.' },
    { from: 24.6, to: 28.2, say: 'The neutron star took thirty-seven millionths of a second.' },
    { from: 29.6, to: 39.8, say: 'From the Sun to Pluto, the fall itself feels the same on every world: like nothing at all. What differs is when it ends, and how hard.' },
    { from: 43, to: 50.3, say: 'Pluto pulls sixteen times more gently than the Earth. You would still land at nearly a hundred and thirty kilometres an hour.' },
    { from: 64, to: 68.7, say: 'None of this has been speeded up. On Pluto, the fall goes on.' },
  ],
  time: [[0, 0], [4.6, 0], [18.7, 0], [24.6, 0.096], [34, 0.249], [43, 0.396], [58, 0.64], [75.5, 0.925], [80.1, 1], [84, 1]],
  stand: WIDE,
  tall: { stand: TALL, holds: [{ from: 0, to: 17.5, soft: 5, dist: 13, yaw: 0.25, pitch: 0.02, target: [0.4, -3.4, 0] }, { from: 43, to: 83.9, soft: 8, dist: 14, yaw: 0.35, pitch: 0.04, target: [0.9, -2, 0], then: { target: [1.3, -1, 0] } }] },
});
/** Asked anew each time: the window may change while the film runs. */
export default Object.defineProperty(film, 'holds', { enumerable: true, get: holds });
