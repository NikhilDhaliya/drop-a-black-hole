// Sources: docs/credits-films.md.
import { eventFilm, type Stand } from '../film.ts';

const STAND: Stand[] = [
  { t: 0, far: 0.94, yaw: 0.1, pitch: -0.03 },
  { t: 6, yaw: 0.12, pitch: -0.02 },
  { t: 13, far: 1.02, yaw: 0.17, pitch: -0.03 },
  { t: 20, far: 0.98, yaw: 0.2 },
  { t: 27, far: 1.06, yaw: 0.2, pitch: -0.04 },
  { t: 35, yaw: 0.16, pitch: 0 },
  { t: 43, far: 0.94, yaw: 0.22, pitch: 0.05 },
  { t: 50, far: 0.98, yaw: 0.27, pitch: 0.03 },
  { t: 57, far: 0.95, yaw: 0.22, pitch: -0.04 },
  { t: 65, far: 0.7, yaw: 0.14, pitch: -0.05 },
  { t: 69.8, far: 0.72, yaw: 0.16, pitch: -0.05 },
  { t: 75, far: 0.97, yaw: 0.21, pitch: -0.06 },
];

export default eventFilm({
  id: 'clocks', title: 'Two clocks and a black hole', sub: 'She circles a hole of 4.3 million Suns for four years of her own time', seconds: 75,
  lines: [
    { from: 4.6, to: 11.4, say: 'Twins are born minutes apart, and that is how they stay. Unless one of them goes somewhere like this.' },
    { from: 13.6, to: 22.6, say: 'By her own clock, one lap of this black hole will take half a minute, and she will make four million of them. To her, nothing will seem slow.' },
    { from: 26.4, to: 39.1, say: 'This journey is beyond anything we can build. But in twenty eighteen we saw a star sweep past the black hole at our galaxy’s centre, and its light showed time running slow, as Einstein said it would.' },
    { from: 44, to: 50.4, say: 'Four years have passed for her. She turns for home, towards a brother she remembers at twenty-five.' },
    { from: 62, to: 63.5, say: 'Neither clock was wrong.' },
    { from: 65, to: 69.1, say: 'They were born minutes apart, and she is young enough to be his daughter.' },
  ],
  time: [[0, 0], [4.6, 0.01], [13.6, 0.08], [26.4, 0.22], [44.5, 0.7], [57, 0.8667], [65, 0.905], [75, 1]],
  stand: STAND,
  holds: [
    { from: 0, to: 13, soft: 6.4, dist: 14, yaw: 2.95, pitch: 0.13, target: [-11, -0.9, 1] },
    { from: 13, to: 35, soft: 7, dist: 21, yaw: 2.89, pitch: 0.17, target: [-2.7, 0.3, 0] },
    { from: 28, to: 53, soft: 7, dist: 18.5, yaw: 2.9, pitch: 0.2, target: [-5.3, -0.2, 0.5] },
    { from: 46, to: 74.9, soft: 6.4, dist: 13.5, yaw: 2.9, pitch: 0.13, target: [-11.2, 0, 1.2] },
  ],
  tall: { stand: STAND.map((s) => (s.far && s.far < 0.8 ? { ...s, far: 0.86 } : s)), holds: [
    { from: 0, to: 13, soft: 6.4, dist: 14, yaw: 2.95, pitch: 0.13, target: [-7.9, 0.6, 1.8] },
    { from: 13, to: 35, soft: 7, dist: 32, yaw: 2.89, pitch: 0.17, target: [-4, -2, 0] },
    { from: 28, to: 53, soft: 7, dist: 33, yaw: 2.9, pitch: 0.2, target: [-3.9, -2.2, 0.3] },
    { from: 46, to: 74.9, soft: 6.4, dist: 14, yaw: 2.9, pitch: 0.13, target: [-7.5, 1.2, 2] },
  ] },
});
