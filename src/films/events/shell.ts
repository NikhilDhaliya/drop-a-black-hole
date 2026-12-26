// Sources: docs/credits-films.md.
import { eventFilm, type Stand } from '../film.ts';

// Round the swarm the camera goes slowly the other way than the event's own, so that the middle of the Milky Way stands behind the ball as it goes dark, and beside it at the end.
// `back`: how much further away it stands while the words speak of Earth, so that Earth's path is in the picture on a narrow screen too.
// `sun`: turned further towards the Sun when the way leads from Mercury to it: a narrow screen would not have it in the picture yet.
const stand = (back: number, sun = 0): Stand[] => [
  { t: 0, far: 0.55, yaw: -0.5 }, { t: 5, far: 0.58, yaw: -0.52 }, { t: 11, far: 0.9, yaw: -0.48 }, { t: 14, far: 0.95, yaw: -0.4 }, { t: 16, far: 1, yaw: -0.36 }, { t: 18, yaw: -0.46 }, { t: 20, yaw: -0.36 + sun }, { t: 22, yaw: -0.28 + sun }, { t: 25, far: 0.9, yaw: -0.32 },
  { t: 30, far: 0.75, yaw: -0.82 }, { t: 38, far: 0.72, yaw: -2.24, pitch: -0.04 }, { t: 45.5, far: 0.7 * back, yaw: -3.34, pitch: -0.17 }, { t: 50.4, far: 0.72 * back, yaw: -3.68, pitch: -0.16 }, { t: 53, far: 0.9, yaw: -4.08, pitch: -0.08 }, { t: 56, far: 0.8, yaw: -4.5, pitch: 0 },
  { t: 59, far: 0.68, yaw: -4.98 }, { t: 64, far: 0.75, yaw: -5.5 }, { t: 70, far: 0.85, yaw: -5.95 }, { t: 79, far: 0.95, yaw: -6.6, pitch: -0.12 }, { t: 88, far: 0.97, yaw: -7.3, pitch: -0.2 }, // it still moves when the film ends
];

export default eventFilm({
  id: 'shell', title: 'A shell round the Sun', sub: 'Allowed by physics, never seen. How fast it could go is a guess', seconds: 79,
  lines: [
    { from: 4.6, to: 13.7, say: 'An older civilisation might give itself away by its heat, once it uses all its star’s light. Freeman Dyson saw that in nineteen sixty.' },
    { from: 16, to: 24.6, say: 'Say machines could do it. Each sheet powers the making of more. In twenty years they gather a billion times humanity’s power.' },
    { from: 27, to: 35.8, say: 'By our reckoning, heat sets the pace: dig faster, and the ground melts. It takes eight centuries, and under a tenth of Mercury.' },
    { from: 46.6, to: 50.8, say: 'Earth gets as much warmth as before, and a hundredth of the light.' },
    { from: 59.4, to: 71.9, say: 'Five million stars have been searched for such heat, which no eye can see. Seven looked odd; galaxies behind them may be why. The rest, as far as we know, still give their light away.' },
  ],
  time: [[0, 0], [4.6, 0.02], [15.4, 0.12], [26.4, 0.29], [38.3, 0.53], [46.5, 0.67], [50.6, 0.692], [52.1, 0.725], [55, 0.783], [56.9, 0.815], [59.6, 0.88], [66, 0.93], [79, 1]],
  stand: stand(1),
  tall: { stand: stand(1.9, 0.3) },
  holds: [{ from: 59, to: 70, soft: 4.5, dist: 2.4, yaw: 9.0, pitch: 0.12, target: [0, 0.5, 0] }],
});
