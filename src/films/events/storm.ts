// Sources: docs/credits-films.md.
import { eventFilm, type Hold, type Stand } from '../film.ts';

const WIDE: Stand[] = [
  { t: 0, far: 0.85 }, { t: 5, far: 0.95 }, { t: 14, far: 1.05 }, { t: 17.5, far: 1.08 }, { t: 19.7, far: 1.5 }, { t: 23, far: 0.95, yaw: 0.05 }, { t: 28, far: 0.85, yaw: -0.05 }, { t: 32, far: 0.92 }, { t: 36, far: 0.8, yaw: -0.1 }, { t: 40, far: 0.72 },
  { t: 45, far: 0.79, yaw: -0.05 }, { t: 49, far: 0.78, pitch: -0.03 }, { t: 54.7, far: 0.77, pitch: -0.08, yaw: 0.16 }, { t: 54.9, far: 1 }, { t: 64, far: 0.92 }, { t: 65.3, far: 1.05 }, { t: 70, far: 0.88, yaw: -0.08 }, { t: 78, far: 0.52, yaw: -0.3 },
];
/** On a phone held upright both the Sun and the Earth must fit, and the whole ring. */
const TALL: Stand[] = [{ t: 0, far: 0.9 }, { t: 5, far: 1 }, { t: 14, far: 1.05 }, { t: 17.5, far: 1.15 }, { t: 19.7, far: 1.75 }, { t: 23, far: 1.12, yaw: 0.05 }, { t: 28, far: 1.06, yaw: -0.05 }, ...WIDE.filter((s) => s.t >= 32).map((s) => (s.t >= 45 && s.t < 54.8 ? { ...s, far: (s.far ?? 1) * 1.06 } : s))];
const D = 5; // the event's own distance
/** The Sun above the title, then down to the spots until the light has come and gone, and back as the cloud leaves. Later the whole ring of lights in the picture while it is bright. */
const holds = (k: number): Hold[] => [
  { from: 0, to: 8, soft: 3.9, dist: D * k * 0.85, yaw: 1.95, pitch: 0.12, target: [0, -0.28, 0] }, { from: 4, to: 15.5, soft: 4.5, dist: 1.5 * k, yaw: 1.95, pitch: 0.2, target: [0.44, 0.22, -0.56], then: { dist: 1.35 * k, yaw: 1.85 } },
  { from: 12.5, to: 21.5, soft: 3.5, dist: 8 * k, yaw: 1.5, pitch: 0.14, target: [0, 0, -1.8] },
  { from: 40, to: 52, soft: 5.5, dist: D * k, yaw: 2.78, pitch: 0.5, target: [0, 0.08, 0] }, { from: 46, to: 54.8, soft: 0.1, dist: D * k, yaw: 2.78, pitch: 0.5, target: [0, 0.08, 0] },
];

export default eventFilm({
  id: 'storm', title: 'The storm of 1859', sub: 'A cloud from the Sun that reached the Earth in 17.6 hours', seconds: 78, set: { speed: 3700, field: 72, way: "south", city: "havana", then: "missed" },
  lines: [
    { from: 4.6, to: 15.1, say: 'On the first of September eighteen fifty-nine, Richard Carrington was drawing sunspots when a white light flared up among them. Five minutes later it was gone.' },
    { from: 17.1, to: 25.2, say: 'What left the Sun that morning reached the Earth in seventeen and a half hours. An ordinary cloud needs more than three days.' },
    { from: 27, to: 32.9, say: 'That cloud was never measured. This one is built to fit what the magnetic needles recorded.' },
    { from: 46.5, to: 53.5, say: 'The northern lights reached Cuba. Telegraph wires threw sparks, and some set their own offices on fire.' },
    { from: 56, to: 64.3, say: 'In July two thousand and twelve, a cloud almost as fast crossed the Earth’s orbit. One week earlier, and it would have struck us.' },
  ],
  time: [[0, 0], [4.6, 0.001], [10.2, 0.0015], [11.3, 0.0095], [13.6, 0.019], [15.2, 0.025], [17.5, 0.05], [20, 0.1], [25, 0.2], [29.3, 0.285], [30.3, 0.3], [31.1, 0.332], [32, 0.34], [34, 0.375], [39, 0.455], [45.5, 0.5], [53.5, 0.525], [54.7, 0.53], [54.9, 0.93], [57, 0.9385], [60.5, 0.952], [64, 0.961], [65.1, 0.9635], [65.3, 0.9835], [69.5, 0.988], [78, 1]],
  cuts: [54.8, 65.2],
  stand: WIDE, holds: holds(1),
  tall: { stand: TALL, holds: holds(1.5) },
});
