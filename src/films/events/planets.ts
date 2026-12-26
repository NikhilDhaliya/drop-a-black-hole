// Sources: docs/credits-films.md.
import { eventFilm, type Stand } from '../film.ts';
import { fit } from '../../screen.ts';

/** Second, distance (AU), yaw, pitch: all of it is the film's own (see the one hold below). The star is always the middle. Where the giant stands on its way is the same on every machine, so the camera can wait for it. */
const from = (t: number, dist: number, yaw: number, pitch: number): Stand => ({ t, yaw, pitch, get far() { return fit(dist, 2); } });

export default eventFilm({
  id: 'planets', title: 'Dust becomes planets', sub: 'One star like the Sun, and its first 200 million years', seconds: 72,
  lines: [
    { from: 4.6, to: 14.6, say: 'A young star keeps its gas for only a few million years. A giant planet must be built before it is gone, and most stars never manage one.' },
    { from: 15.7, to: 24.7, say: 'In this model one core of ice and rock wins the race. It swells to about the weight of Jupiter, with under a million years to spare.' },
    { from: 32.6, to: 40.8, say: 'The gas had kept the peace. Without it, worlds as heavy as Mars or Earth collide at about ten kilometres a second.' },
    { from: 42.3, to: 49.9, say: 'One such crash is thought to have made our Moon. Other worlds are thrown out for good, into the dark between the stars.' },
    { from: 53.6, to: 62.5, say: 'The same star and the same dust, begun again, give another family. As far as anyone can tell, Earth was one throw of the dice.' },
  ],
  time: [[0, 0], [4.6, 0.02], [15.2, 0.22], [19.5, 0.44], [25.6, 0.478], [26.6, 0.4815], [29.4, 0.4862], [32.6, 0.53], [42, 0.62], [53.6, 0.9], [63.5, 0.94], [72, 1]],
  holds: [{ from: 0, to: 72, dist: 1, yaw: 0, pitch: 0 }],
  stand: [from(0, 16, -1.95, 0.165), from(4.6, 17.5, -1.84, 0.24), from(10, 19, -1.72, 0.4), from(15.2, 13, -1.6, 0.41), from(19.5, 9, -1.49, 0.32), from(23, 7.4, -1.38, 0.28), from(26.5, 7.4, -1.25, 0.3), from(32.6, 7.2, -1.02, 0.42), from(37, 5.8, -0.84, 0.5), from(42, 5.4, -0.64, 0.5), from(48, 6.2, -0.42, 0.3), from(53.6, 6.8, -0.24, 0.22), from(58, 9.6, -0.08, 0.42), from(62, 9.8, 0.08, 0.46), from(65, 8.6, 0.26, 0.33), from(69, 7, 0.54, 0.2), from(72, 6.2, 0.8, 0.14)],
  // Held upright: farther away, so that the giant stays inside, and from higher up, where there is room.
  tall: { stand: [from(0, 16, -1.95, 0.165), from(4.6, 17.5, -1.84, 0.26), from(10, 19, -1.72, 0.44), from(15.2, 13, -1.6, 0.48), from(19.5, 9.4, -1.49, 0.42), from(23, 8.2, -1.38, 0.4), from(26.5, 8.4, -1.25, 0.43), from(32.6, 8.6, -1.02, 0.54), from(37, 7.2, -0.84, 0.62), from(42, 6.8, -0.64, 0.62), from(48, 7.9, -0.42, 0.5), from(53.6, 7.8, -0.24, 0.44), from(58, 9.2, -0.08, 0.56), from(62, 9.2, 0.08, 0.58), from(65, 8.4, 0.26, 0.46), from(69, 7.3, 0.54, 0.31), from(72, 6.8, 0.8, 0.24)] },
});
