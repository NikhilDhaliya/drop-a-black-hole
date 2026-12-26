// Sources: docs/credits-films.md.
import { eventFilm, type Stand } from '../film.ts';

/** Earth and Moon whole in one picture, nearer and nearer until it cracks; the arcs from above; the finished ring from low over its edge. At the end the new moon comes round in front of us. */
const WIDE: Stand[] = [
  { t: 0, far: 0.95, pitch: -0.08 }, { t: 4.6, far: 1, pitch: -0.05, aim: 0.6 }, { t: 11, far: 1.5, aim: 0.55, yaw: -0.32, pitch: 0.1 }, { t: 15.5, far: 0.98, aim: 0.8, yaw: -0.27, pitch: 0 }, { t: 20, far: 0.68, aim: 0.92, yaw: -0.2, pitch: -0.05 }, { t: 23.5, far: 0.63, aim: 0.95, yaw: -0.15, pitch: -0.05 }, { t: 25.7, far: 0.78, aim: 0.89, yaw: -0.08, pitch: 0 },
  { t: 28, far: 1.25, aim: 0.74, yaw: 0.02, pitch: 0.1 }, { t: 30.3, far: 1.5, aim: 0.6, yaw: 0.04, pitch: 0.22 }, { t: 33.5, far: 1.2, aim: 0.3, yaw: -0.05, pitch: 0.36 }, { t: 41, far: 1.1, aim: 0, yaw: -0.12, pitch: 0.4 }, { t: 47, far: 0.78, yaw: -0.3, pitch: -0.12 }, { t: 53, far: 0.62, yaw: -0.4, pitch: -0.2 },
  { t: 61, far: 1.12, yaw: -0.62, pitch: 0.05 }, { t: 67, far: 0.85, yaw: -0.92, pitch: -0.04 }, { t: 74, far: 0.64, yaw: -1.02, pitch: -0.18 }, { t: 80, far: 0.56, yaw: -1.07, pitch: -0.23 },
];
/** On a phone held upright: farther back, and more from behind the Moon, so that it stands before the Earth and not beside it. */
const TALL: Stand[] = [
  { t: 0, far: 1.1, yaw: 0.45, pitch: 0 }, { t: 4.6, far: 1.15, yaw: 0.4, pitch: 0.02, aim: 0.6 }, { t: 11, far: 2.1, aim: 0.5, yaw: 0.02, pitch: 0.18 }, { t: 15.5, far: 1.5, aim: 0.7, yaw: 0, pitch: 0.08 }, { t: 20, far: 1.02, aim: 0.88, yaw: 0, pitch: 0.02 }, { t: 23.5, far: 0.98, aim: 0.9, yaw: 0.02, pitch: 0.02 }, { t: 25.7, far: 1.2, aim: 0.85, yaw: 0.05, pitch: 0.06 },
  { t: 28, far: 1.85, aim: 0.7, yaw: 0.1, pitch: 0.18 }, { t: 30.3, far: 2.1, aim: 0.58, yaw: 0.06, pitch: 0.3 }, { t: 33.5, far: 1.45, aim: 0.3, yaw: 0, pitch: 0.45 }, { t: 40, far: 1.3, aim: 0, yaw: -0.12, pitch: 0.5 }, { t: 47, far: 1.3, yaw: -0.3, pitch: 0.3 }, { t: 53, far: 1.15, yaw: -0.4, pitch: 0.22 },
  { t: 61, far: 1.45, yaw: -0.62, pitch: 0.25 }, { t: 67, far: 1.1, yaw: -0.92, pitch: 0.05 }, { t: 74, far: 0.85, yaw: -1.02, pitch: -0.1 }, { t: 80, far: 0.75, yaw: -1.07, pitch: -0.17 },
];

export default eventFilm({
  id: 'ring', title: 'A moon becomes a ring', sub: 'Our Moon, brought down to 10,800 km above the ground', seconds: 80,
  lines: [
    { from: 4.6, to: 10.5, say: 'The Moon is leaving us, thirty-eight millimetres a year. Suppose it came back.' },
    { from: 11.8, to: 22.8, say: 'At this height it would circle the Earth nearly four times a day, with tides eleven thousand times as strong as now. A moon this large should give way much like a liquid.' },
    { from: 33, to: 40.4, say: 'Each piece is now a moon of its own. How long this takes is a guess. That it ends in a flat ring is not.' },
    { from: 43, to: 48.1, say: 'This ring would outweigh all of Saturn’s rings almost five thousand times.' },
    { from: 50, to: 56.5, say: 'Mars may do this for real. Its moon Phobos sinks eighteen millimetres closer each year.' },
    { from: 60, to: 67.2, say: 'Our Moon was probably born this way, from a ring of molten debris round the young Earth. This would be the second time.' },
  ],
  time: [[0, 0], [4.6, 0.03], [11.8, 0.15], [25, 0.2], [30.3, 0.29], [33, 0.39], [43, 0.57], [50, 0.7], [60, 0.78], [67, 0.935], [80, 1]],
  stand: WIDE, tall: { stand: TALL },
});
