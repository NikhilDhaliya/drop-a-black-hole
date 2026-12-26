// Sources: docs/credits-films.md.
import { eventFilm, type Hold, type Stand } from '../film.ts';

/** `home`: sideways, so that on a phone Earth, rising beside the ship, is in the picture. */
const stand = (home: number): Stand[] => [
  { t: 0 }, { t: 11, yaw: 0.12, far: 0.92 }, { t: 14.6, yaw: 0.04, far: 0.96 }, { t: 19, far: 0.9 }, { t: 21.4, far: 0.7 }, { t: 23.6, far: 0.5 }, { t: 26, far: 0.74 }, { t: 28, far: 0.9 }, { t: 31, far: 0.88, yaw: 0.16 },
  { t: 33, far: 0.88, yaw: 0.22 }, { t: 36.5, far: 0.82, yaw: 0.1 }, { t: 40.5, far: 0.86, yaw: -0.06 }, { t: 43.5, far: 0.9 }, { t: 48.7, far: 0.95 },
  { t: 48.8, far: 0.8, yaw: -0.02, pitch: 0.06 }, { t: 51.1, far: 0.42, yaw: -0.1, pitch: 0.03 }, { t: 53.6, far: 0.66, yaw: -0.18 }, { t: 57, yaw: 0, far: 0.8 }, { t: 61, far: 0.9 },
  { t: 64.4, far: 1.5, zoom: 1.7, yaw: home }, { t: 67, far: 2, zoom: 2.3, yaw: home }, { t: 69, far: 1.85, zoom: 2.1, pitch: 0.01, yaw: home }, { t: 71.6, far: 1.5, zoom: 1.65, pitch: 0.01, yaw: home - 0.02 }, { t: 72.2, far: 1.34, zoom: 1.6, pitch: 0.02, yaw: home - 0.02 },
  { t: 72.3, far: 1.1, yaw: -0.02, pitch: 0.1 }, { t: 73.6, far: 0.76, yaw: -0.06, pitch: 0.18 }, { t: 77, far: 0.68, yaw: -0.3, pitch: 0.14, aim: 0.95 }, { t: 80.5, far: 0.84, yaw: -0.12, pitch: 0.03, aim: 0.3 }, { t: 84, far: 0.96, aim: 0.2 },
];
// The pad: first with room for the title beside the rocket, then close to the three men. After the engine stops: from above, Earth growing small and the way they took from it.
const pad: Hold = { from: 0, to: 7, soft: 3, dist: 0.27, yaw: -1.2, pitch: -0.1, target: [-0.041, 6373.352, -0.104], then: { yaw: -1.12, dist: 0.255 } }, men: Hold = { from: 4, to: 14.6, soft: 3, dist: 0.075, yaw: -0.8, pitch: -0.06, target: [0, 6373.392, 0] };
const away: Hold = { from: 45.8, to: 48.8, soft: 1.3, dist: 46000, yaw: 0.36, pitch: 1, target: [9000, 7000, 0], then: { dist: 100000, yaw: 0.2, pitch: 0.7, target: [22000, 14000, 0] } };

export default eventFilm({
  id: 'rocket', title: 'To the Moon and home', sub: 'Apollo 8’s rocket, flown with its real push, weight and fuel', seconds: 84,
  lines: [
    { from: 4.6, to: 14, say: 'Three men lie on top of this rocket. It has flown only twice, never with a crew, and last time the third stage would not relight.' },
    { from: 20.3, to: 27, say: 'In two and a half minutes it burns over two thirds of its weight, for a third of the speed it needs to stay up.' },
    { from: 33.2, to: 42.1, say: 'This time the third stage relights. In five minutes they are on course for empty space: the Moon is due there in three days.' },
    { from: 49.2, to: 59.2, say: 'At the Moon, one engine had to brake them into orbit. Had it not lit, they would have gone much like this: round the far side, out of radio’s reach.' },
    { from: 68.5, to: 71.8, say: 'It was Christmas Eve, nineteen sixty-eight.' },
    { from: 72.8, to: 78.7, say: 'Flown this way, six days take seventeen minutes of thrust. All the rest is falling.' },
  ],
  // Where Earth rises, time nearly stands still: from its first rim until it stands free over the Moon.
  time: [[0, 0], [4.6, 0.008], [14.6, 0.027], [19.6, 0.09], [24.2, 0.24], [25.8, 0.277], [27.4, 0.312], [29.5, 0.385], [31.05, 0.404], [31.35, 0.494], [33.5, 0.499], [38.4, 0.553], [39.6, 0.5595], [42.2, 0.5745], [43.4, 0.584], [45.6, 0.5985], [48.55, 0.6145], [48.85, 0.7575], [50.8, 0.7668], [52.5, 0.7712], [54, 0.775], [59.5, 0.787], [61, 0.792], [64.2, 0.8125], [65.2, 0.8158], [67.2, 0.817], [68.8, 0.8182], [70.5, 0.8225], [72.1, 0.8305], [72.4, 0.9], [78.6, 0.955], [84, 1]],
  // Hours and days go by in the dark: once round Earth, three days on the way, one and a half on the way back.
  cuts: [31.2, 48.7, 72.25],
  stand: stand(0),
  holds: [pad, men, away, { from: 76, to: 91, soft: 7, dist: 110000, yaw: -1.05, pitch: 0.05, target: [42000, 5000, 0] }],
  // The event itself lays the way to the Moon from bottom to top on an upright phone.
  tall: { stand: stand(0.085), holds: [{ ...pad, target: [0, 6373.352, 0] }, men, { ...away, dist: 54000, yaw: 0.3, target: [-5000, 12000, 0], then: { dist: 100000, yaw: 0.16, pitch: 0.7, target: [-7000, 27000, 0] } }, { from: 76, to: 91, soft: 7, dist: 450000, yaw: -1.05, pitch: 0.05, target: [46000, 142000, 0] }] },
});
