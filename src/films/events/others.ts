// Sources: docs/credits-films.md.
import { eventFilm, type Stand } from '../film.ts';
import { fit } from '../../screen.ts';

/** Second, distance (thousand light years), yaw, pitch: all of it is the film's own (see the one hold below); what is looked at is the event's: the middle of the galaxy from far away, the Sun from close by. */
const from = (t: number, dist: number, yaw: number, pitch: number): Stand => ({ t, yaw, pitch, get far() { return fit(dist, Math.min(1.9, Math.max(1.2, 1.46 + 0.14 * Math.log(dist)))); } });

export default eventFilm({
  id: 'others', title: 'Is anybody else out there?', sub: 'The Milky Way, where about one suitable world forms each year', seconds: 78,
  lines: [
    { from: 4.6, to: 14, say: 'Each year this galaxy makes roughly one new world of the right size and warmth for life. That much is measured. Nothing after it is.' },
    { from: 15.6, to: 25.7, say: 'Suppose one such world in five thousand learns radio and sends for five thousand years. Then the galaxy mostly holds one voice, or none.' },
    { from: 27, to: 36.8, say: 'A call outlives its callers, crossing the galaxy for up to a hundred thousand years. Nearly every voice in this sky is from someone already gone.' },
    { from: 44.5, to: 50.6, say: 'Our own voice, all ninety years of it. By the same guess, we have five thousand.' },
    { from: 59.8, to: 64.8, say: 'Eleven hundred years after our last word, someone with better ears hears us.' },
    { from: 66.6, to: 70.5, say: 'To them, we are one more voice from someone already gone.' },
  ],
  time: [[0, 0], [4.6, 0.02], [15, 0.12], [26.5, 0.27], [37.7, 0.475], [44.5, 0.63], [48.5, 0.655], [50, 0.673], [54.6, 0.806], [59.8, 0.822], [69.9, 0.9], [78, 1]],
  holds: [{ from: 0, to: 78, dist: 1, yaw: 0, pitch: 0 }],
  stand: [from(0, 80, -1.98, 0.17), from(5, 82, -1.84, 0.25), from(15, 80, -1.52, 0.46), from(26, 67, -1.2, 0.64), from(32, 72, -1.06, 0.76), from(34.5, 74, -1.01, 0.81), from(36, 69, -0.98, 0.84), from(37.2, 51, -0.96, 0.85), from(38.5, 25, -0.95, 0.8), from(40, 6.6, -0.96, 0.62), from(41.5, 1.35, -0.97, 0.4), from(42.8, 0.55, -0.97, 0.27), from(44.5, 0.41, -0.95, 0.22), from(47, 0.37, -0.91, 0.21), from(49, 0.47, -0.86, 0.23), from(50, 1.2, -0.84, 0.3), from(51, 2.9, -0.82, 0.42), from(52.5, 8.6, -0.79, 0.57), from(54.6, 21, -0.74, 0.66), from(57, 29, -0.7, 0.66), from(59.8, 34, -0.65, 0.62), from(63.5, 56, -0.58, 0.6), from(68, 82, -0.46, 0.58), from(72, 97, -0.28, 0.48), from(78, 114, 0.08, 0.37)],
  // Held upright, the Sun has to stand below the middle of the galaxy and not beside it, and the picture reaches so high that a low view shows the edge of the clouds.
  tall: { stand: [from(0, 80, -1.98, 0.17), from(5, 82, -1.84, 0.25), from(15, 80, -1.52, 0.46), from(26, 67, -1.2, 0.64), from(32, 72, -1.06, 0.76), from(34.5, 74, -1.01, 0.81), from(36, 69, -0.98, 0.86), from(37.2, 51, -0.96, 0.88), from(38.5, 25, -0.95, 0.88), from(40, 6.6, -0.96, 0.8), from(41.5, 1.35, -0.98, 0.64), from(42.8, 0.55, -1, 0.36), from(44.5, 0.41, -1.02, 0.24), from(47, 0.37, -1.06, 0.22), from(49, 0.47, -1.1, 0.28), from(50, 1.2, -1.12, 0.42), from(51, 2.9, -1.14, 0.58), from(52.5, 8.6, -1.17, 0.7), from(54.6, 21, -1.21, 0.7), from(57, 29, -1.27, 0.67), from(59.8, 34, -1.33, 0.62), from(63.5, 56, -1.42, 0.6), from(68, 80, -1.54, 0.6), from(72, 88, -1.7, 0.58), from(78, 98, -2.05, 0.62)] },
});
