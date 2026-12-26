// Sources: docs/credits-films.md.
import { eventFilm, type Stand } from '../film.ts';

const STAND: Stand[] = [
  { t: 0, yaw: -0.23, pitch: -0.014, zoom: 0.62 },
  { t: 8, yaw: -0.13, pitch: -0.016, zoom: 0.85 },
  { t: 15, yaw: -0.04, pitch: -0.018, zoom: 1.12 },
  { t: 20.1, yaw: -0.052, pitch: -0.012, zoom: 1.08 },
  { t: 24.5, yaw: -0.104, pitch: 0.015 },
  { t: 28.3, yaw: -0.078, pitch: 0.002 },
  { t: 33, yaw: -0.037, pitch: -0.002 },
  { t: 37.7, yaw: -0.162, pitch: -0.029 },
  { t: 42.5, yaw: -0.3, pitch: -0.13, zoom: 0.95 },
  { t: 47, yaw: -0.24, pitch: -0.24, zoom: 0.9 },
  { t: 51.5, yaw: -0.12, pitch: -0.18, zoom: 0.98 },
  { t: 56, yaw: -0.05, pitch: -0.09, zoom: 1.08 },
  { t: 61.4, yaw: 0.294, pitch: -0.007 },
  { t: 64.4, yaw: 0.565, pitch: 0.068 },
  { t: 67, yaw: 0.802, pitch: 0.2, zoom: 1.05 },
  { t: 70.8, yaw: 0.95, pitch: 0.24, zoom: 1.15 },
  { t: 70.9, far: 0.62, yaw: -0.33, pitch: -0.07 },
  { t: 77, far: 0.52, yaw: -0.37, pitch: -0.05 },
  { t: 84, far: 0.42, yaw: -0.41, pitch: -0.03 },
];

export default eventFilm({
  id: 'fall', title: 'Fall into a black hole', sub: '4.3 million Suns, as heavy as the hole at the centre of our galaxy', seconds: 84,
  lines: [
    { from: 4.6, to: 16, say: 'Farther from it than Mars is from the Sun, a ship that hovered would weigh nine hundred times its weight on Earth. You fall instead, and feel nothing, for ninety-nine minutes.' },
    { from: 20.1, to: 25.9, say: 'What comes next is Einstein’s theory. Whoever goes to check can never send word back.' },
    { from: 28.3, to: 32.6, say: 'The edge is close now. It has no surface, and gives no warning.' },
    { from: 38.5, to: 46.8, say: 'That was the edge. From it, the centre is twenty-nine seconds away. No engine could make it more than sixty-seven.' },
    { from: 53.1, to: 60.4, say: 'From the first pain to the end is a fifth of a second, whether a hole holds a million Suns or ten billion.' },
    { from: 71.9, to: 79.4, say: 'Outside, nobody saw you cross. In their sky you are still falling, a little fainter every second.' },
  ],
  time: [[0, 0], [13.5, 0.004], [20.1, 0.07], [28.3, 0.2], [37.7, 0.3025], [41.4, 0.3116], [46.4, 0.3265], [51.4, 0.3457], [55.4, 0.3665], [58.4, 0.3878], [61.4, 0.4194], [63.4, 0.4537], [64.4, 0.4809], [65.4, 0.5275], [70.6, 0.955], [70.95, 0.97], [84, 1]], // beyond 0.97 the event shows what those far away see
  stand: STAND, cuts: [70.9],
  tall: { stand: [{ t: 0, yaw: -0.03, pitch: 0, zoom: 0.55 }, { t: 8, yaw: 0.01, pitch: 0, zoom: 0.68 }, { t: 15, yaw: 0.03, zoom: 0.82 }, { t: 20.1, yaw: -0.01, zoom: 0.92 }, ...STAND.filter((s) => s.t > 21 && s.t < 70.9), { t: 70.9, far: 0.7, yaw: -0.33, pitch: -0.07 }, { t: 77, far: 0.62, yaw: -0.37, pitch: -0.05 }, { t: 84, far: 0.54, yaw: -0.41, pitch: -0.03 }] }, // the hole and its ring of light within the narrow picture
});
