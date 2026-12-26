// Sources: docs/credits-films.md.
import { eventFilm, type Stand } from '../film.ts';

const STAND: Stand[] = [
  { t: 0, far: 0.48, yaw: -0.069, pitch: -0.05 },
  { t: 7, far: 0.47, yaw: -0.009, pitch: -0.045 },
  { t: 15.9, far: 0.562, yaw: 0.071, pitch: -0.03 },
  { t: 25, far: 0.672, yaw: 0.101, pitch: -0.02 },
  { t: 32, far: 0.818, yaw: 0.061, pitch: 0.0 },
  { t: 38, far: 0.895, yaw: -0.009, pitch: 0.05 },
  { t: 41.5, yaw: -0.059, pitch: 0.14 },
  { t: 45.5, far: 1.53, yaw: -0.119, pitch: 0.42 },
  { t: 50.5, far: 2.21, yaw: -0.209, pitch: 0.56 },
  { t: 54.5, far: 3.32, yaw: -0.269, pitch: 0.49 },
  { t: 58.5, far: 4, yaw: -0.299, pitch: 0.3 },
  { t: 62, far: 4.7, yaw: -0.29, pitch: 0.24 },
  { t: 66, far: 5.4, yaw: -0.24, pitch: 0.2 },
  { t: 70.5, far: 5.6, yaw: -0.16, pitch: 0.17 },
  { t: 77, far: 5, yaw: -0.02, pitch: 0.13 },
];

export default eventFilm({
  id: 'merge', title: 'Two black holes become one', sub: 'The first gravitational wave ever measured, 14 September 2015', seconds: 77,
  lines: [
    { from: 4.6, to: 13.5, say: 'This happened. A wave from these two black holes crossed the Earth in September twenty fifteen, after about a billion years on the way.' },
    { from: 15.9, to: 22.6, say: 'No telescope saw them. All we know of them was read from two tenths of a second of that one wave.' },
    { from: 24.6, to: 36.4, say: 'Each weighs about thirty Suns, yet they could circle each other inside the Moon. Three Suns of mass leave as ripples in space, most of it in a few hundredths of a second.' },
    { from: 50.5, to: 55.3, say: 'The new black hole rang, close to middle C, and fell still.' },
    { from: 57, to: 63.2, say: 'The wave stretched the whole Earth by the width of about six protons, and two machines noticed.' },
    { from: 65.6, to: 70.8, say: 'It did not stop for us. Tonight it is more than eleven light years further on.' },
  ],
  time: [[0, 0], [4.6, 0.02], [15.9, 0.14], [25.1, 0.26], [36.5, 0.46], [41.5, 0.6177], [45.5, 0.7015], [50.5, 0.9], [55.3, 0.93], [62, 0.946], [66, 0.956], [70.8, 0.97], [77, 1]],
  stand: STAND,
  tall: { stand: STAND.map((s) => ({ ...s, far: (s.far ?? 1) * (s.t < 39 ? 1.4 : s.t < 42 ? 1.3 : s.t < 60 ? 1 : 1.25) })) }, // the ring of light from side to side
});
