// Sources: docs/credits-films.md.
import { eventFilm, type Stand } from '../film.ts';

/** It begins beside the rock (aim 1.351 is the rock itself), lets it fall ahead, and stands still over the Gulf when it strikes. Then up and back, always with the wound in the picture, until the globe is whole, and down again to the same place. */
const WIDE: Stand[] = [
  { t: 0, far: 0.028, aim: 1.3483, pitch: 0.1, yaw: -0.12 }, { t: 4.6, far: 0.03, aim: 1.348, pitch: 0.08, yaw: -0.02 }, { t: 9, far: 0.045, aim: 1.351, pitch: -0.05, yaw: 0.04 }, { t: 12, far: 0.065, aim: 1.351, pitch: -0.32, yaw: 0.06 }, { t: 17.1, far: 0.135, aim: 1.351, pitch: -0.33, yaw: 0.02 }, { t: 18.7, far: 0.27, aim: 1.1, pitch: -0.24, yaw: 0.02 },
  { t: 20, far: 0.5, aim: 0.6, pitch: -0.1, yaw: 0.02 }, { t: 22.5, far: 0.78, aim: 0.25, pitch: -0.01, yaw: 0.01 }, { t: 27.5, far: 0.95, aim: 0, yaw: -0.05 }, { t: 36.6, far: 1.05, aim: 0.1, pitch: 0.12, yaw: -0.08 }, { t: 42, far: 1.05, aim: 0.7, pitch: 0.25, yaw: -0.05 }, { t: 47, far: 1.05, aim: 0.98, pitch: 0.2, yaw: 0.2 },
  { t: 52, far: 1.02, aim: 0.95, pitch: 0.08, yaw: 0.52 }, { t: 57, far: 0.62, aim: 0.6, pitch: -0.12, yaw: 0.76 }, { t: 63, far: 0.27, aim: 0.2, pitch: -0.13, yaw: 0.92 }, { t: 68, far: 0.11, aim: 0.02, pitch: -0.12, yaw: 1.04 },
];

export default eventFilm({
  id: 'impact', title: 'An asteroid hits the Earth', sub: 'About 15 km of stone at about 20 km a second, 66 million years ago', seconds: 68,
  lines: [
    { from: 4.6, to: 11.1, say: 'Six hours ago this rock was as far away as the Moon. It is fifteen kilometres wide.' },
    { from: 12, to: 17.3, say: 'When its front touches the Earth, its back will still be higher than airliners fly.' },
    { from: 27.5, to: 34.9, say: 'It struck sixty-six million years ago. How large the rock was, and how fast, is not well known.' },
    { from: 36.6, to: 45.8, say: 'Three thousand kilometres away, rock fell back from space after about seventeen minutes. The sound of the impact took two and a half hours.' },
    { from: 51, to: 56.9, say: 'Three of every four kinds of plants and animals died out. We descend from the fourth.' },
  ],
  // The last five and a half seconds before the hit run at their true speed. The dust closes before the words of the dead are said, and then stands, not wholly closed: the lands can still be made out.
  time: [[0, 0], [4.6, 0.04], [9.5, 0.12], [14, 0.2], [15.5, 0.2067], [16.75, 0.2133], [18, 0.2213], [18.5, 0.2253], [19.5, 0.24], [27.5, 0.43], [36.6, 0.56], [47, 0.8], [50, 0.912], [51.5, 0.934], [53.5, 0.942], [68, 0.95]],
  stand: WIDE,
  // On a phone held upright a little farther back while the globe is to be seen whole.
  tall: { stand: WIDE.map((s) => (s.t >= 42 && s.t <= 57 ? { ...s, far: (s.far ?? 1) * 1.16 } : s)) },
});
