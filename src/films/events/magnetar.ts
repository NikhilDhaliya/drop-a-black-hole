// Sources: docs/credits-films.md.
import { eventFilm, type Stand } from '../film.ts';

/** The Milky Way stands behind the star on the way in. After the flash the camera goes up, so that the star hides the fireball as little as possible while it turns. */
const WIDE: Stand[] = [
  { t: 0, far: 1.8, yaw: 2.35, pitch: -0.05 }, { t: 7, far: 2.1, yaw: 2.45, pitch: -0.08 }, { t: 13, far: 2.1, yaw: 2.52, pitch: -0.08 }, { t: 19, far: 1.2, yaw: 2.58, pitch: -0.02 }, { t: 25, far: 1, yaw: 2.6, pitch: 0.12 }, { t: 29.5, far: 0.8, yaw: 2.65, pitch: 0.45 }, { t: 34.5, far: 0.48, yaw: 2.75, pitch: 0.95 }, { t: 40, far: 0.6, yaw: 2.8, pitch: 0.6 },
  { t: 47, far: 0.95, yaw: 2.8, pitch: 0.15 }, { t: 52, far: 1.02, yaw: 2.8, pitch: 0 }, { t: 58, far: 1.05, yaw: 2.85, pitch: 0.1 }, { t: 66, far: 0.95, yaw: 3, pitch: 0.6 }, { t: 75, far: 0.66, yaw: 3.3, pitch: 0.5 }, { t: 84, far: 0.42, yaw: 3.65, pitch: 0.12 },
];

export default eventFilm({
  id: 'magnetar', title: 'Fly to a magnetar', sub: 'SGR 1806-20, the strongest known, about 28,000 light years away', seconds: 84,
  lines: [
    { from: 4.6, to: 14.7, say: 'The star ahead is twenty-four kilometres wide. At forty times Neptune’s distance from the Sun, an hour in its X-rays would be a deadly dose.' },
    { from: 24.5, to: 34.2, say: 'Energy has weight. At its surface the magnetism alone, with no matter in it, should weigh a hundred and eighty tonnes in every cubic centimetre.' },
    { from: 39.5, to: 45.5, say: 'Nobody has been near one. From afar, it seems that now and then the crust gives way.' },
    { from: 57.5, to: 63, say: 'One fifth of a second. The Sun needs more than fifty thousand years to give off as much.' },
    { from: 64.8, to: 75.6, say: 'Such a flash from this very star reached us on the twenty-seventh of December two thousand and four. A satellite hidden behind the Earth still caught it, reflected off the Moon.' },
  ],
  // Slow until we have come to where an hour is deadly, then fast to where its field opens, and slowly through the first moment of the quake.
  time: [[0, 0], [6, 0.003], [13, 0.0145], [15, 0.09], [17.5, 0.235], [20.5, 0.295], [25, 0.345], [34, 0.6], [39.5, 0.67], [44, 0.71], [50.5, 0.8], [52, 0.82], [52.5, 0.834], [53.5, 0.85], [57.5, 0.876], [64.5, 0.93], [78, 0.957], [84, 0.968]],
  stand: WIDE,
  // On a phone held upright the ball of fire beside the star needs more room.
  tall: { stand: WIDE.map((s) => ({ ...s, far: (s.far ?? 1) * (s.t < 50 ? 1 : s.t < 60 ? 1.15 : 1.35) })) },
});
