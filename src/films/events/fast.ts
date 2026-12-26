// Sources: docs/credits-films.md.
import { eventFilm } from '../film.ts';

export default eventFilm({
  id: 'fast', title: 'Almost as fast as light', sub: 'One g without end: 27,000 light years in ten and a half years on board', seconds: 76,
  lines: [
    { from: 4.6, to: 17.1, say: 'A dropped apple gains nearly ten metres a second, every second. This ship pushes no harder, and never stops. In a year it reaches three quarters of the speed of light.' },
    { from: 18.3, to: 27.9, say: 'Its engine does not exist. At this speed the thin gas between the stars is radiation that kills an unshielded crew in seconds.' },
    { from: 28.8, to: 38.2, say: 'Behind every star lies the oldest light there is, left by the Big Bang. At home it is less than three degrees above absolute zero.' },
    { from: 45.2, to: 48.1, say: 'The ship’s own speed has made it glow.' },
    { from: 56.3, to: 62.3, say: 'On board, ten and a half years have passed. At home, twenty-seven thousand.' },
    { from: 63.6, to: 69.7, say: 'If the crew call home from the galaxy’s heart, the message needs another twenty-seven thousand years.' },
  ],
  time: [[0, 0], [4.6, 0.035], [9, 0.11], [18, 0.25], [28, 0.45], [37.5, 0.64], [45.5, 0.75], [53, 0.91], [58.5, 0.985], [63, 0.998], [76, 1]],
  // The sky ahead shrinks to a point. The lens grows longer with it, but more slowly than the sky shrinks, until the ship is there; then it goes nearer, until all the light there is fills the picture.
  stand: [
    { t: 0, zoom: 0.78, yaw: -0.2, pitch: -0.06 }, { t: 10, zoom: 0.82, yaw: -0.1, pitch: -0.035 }, { t: 21, zoom: 1, yaw: 0, pitch: 0 }, { t: 28, zoom: 1.25, yaw: 0.02 }, { t: 34, zoom: 1.9 }, { t: 38, zoom: 2.8, yaw: -0.01 }, { t: 41.5, zoom: 4.6 }, { t: 45, zoom: 7 }, { t: 48, zoom: 10 }, { t: 53, zoom: 19, yaw: 0.003 }, { t: 58, zoom: 27, yaw: 0.002 }, { t: 63, zoom: 34, yaw: 0 }, { t: 70, zoom: 47, yaw: -0.001 }, { t: 76, zoom: 64, yaw: -0.001 }, { t: 83, zoom: 88, yaw: -0.001 }, // it still goes nearer when the film ends
  ],
});
