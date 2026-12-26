// Sources: docs/credits-films.md.
import { eventFilm, type Stand } from '../film.ts';
import { fit } from '../../screen.ts';

/** Second, distance (thousand parsecs), yaw, pitch, length of the lens: all of it is the film's own (see the one hold below). Looked at is our galaxy while the other is far, and the middle of the two when they are near.
 * At first the camera goes back while the lens grows longer: our galaxy keeps its size and the other grows behind it. */
const from = (t: number, dist: number, yaw: number, pitch: number, zoom = 1): Stand => ({ t, yaw, pitch, zoom, get far() { return fit(dist, 1.5); } });
/** From the meeting to the end. */
const after = [from(42, 140, 1.09, 1.01), from(44.6, 160, 1.08, 1.13), from(48, 168, 1.09, 1.24), from(52, 166, 1.14, 1.24), from(55, 152, 1.27, 1.11), from(58, 138, 1.43, 0.95), from(63, 108, 1.69, 0.74), from(68, 92, 1.88, 0.56), from(72, 86, 2.1, 0.42), from(76, 95, 2.42, 0.32), from(82, 130, 2.95, 0.26)];

export default eventFilm({
  id: 'andromeda', title: 'Andromeda meets the Milky Way', sub: '2.5 million light years apart, and falling towards each other', seconds: 82,
  lines: [
    { from: 4.6, to: 14.9, say: 'Andromeda is six full Moons wide in our sky, mostly too faint to see. Every second our two galaxies are a hundred and ten kilometres closer.' },
    { from: 15.8, to: 24.4, say: 'It may still miss: two teams read its sideways drift from the same data, and disagree. In this future it does not.' },
    { from: 26.7, to: 36.1, say: 'If the Sun were a table-tennis ball, the nearest star would be over a thousand kilometres away. Two galaxies can meet and hardly a star is touched.' },
    { from: 44.6, to: 53.1, say: 'Perhaps no star was struck. But of ten stars on paths like the Sun’s, this model sends seven more than twice as far out.' },
    { from: 63, to: 71.8, say: 'Six billion years from now, one galaxy is left. The Sun still shines in it, and the Milky Way is gone from every sky.' },
  ],
  time: [[0, 0], [4.6, 0.008], [15, 0.06], [26.5, 0.25], [37.6, 0.345], [44.6, 0.43], [52, 0.51], [63, 0.8], [72.5, 0.88], [82, 1]],
  holds: [{ from: 0, to: 82, dist: 1, yaw: 0, pitch: 0 }],
  stand: [from(0, 66, 0.887, 0.47, 1.3), from(4, 76, 0.85, 0.5, 1.45), from(8, 95, 0.79, 0.497, 1.8), from(12, 122, 0.735, 0.491, 2.2), from(16, 148, 0.695, 0.505, 2.55), from(20, 162, 0.678, 0.56, 2.65), from(24, 162, 0.7, 0.615, 2.45), from(27, 156, 0.77, 0.68, 2.15), from(30, 150, 0.9, 0.765, 1.8), from(32, 144, 0.98, 0.81, 1.6), from(35, 133, 1.06, 0.86, 1.3), from(37.6, 122, 1.09, 0.88, 1.1), from(39.5, 120, 1.1, 0.9), ...after],
  tall: { stand: [from(0, 100, 0.667, 0.5, 1.3), from(4, 112, 0.65, 0.525, 1.45), from(8, 130, 0.627, 0.527, 1.8), from(12, 150, 0.6, 0.52, 2.2), from(16, 170, 0.577, 0.53, 2.55), from(20, 180, 0.565, 0.585, 2.65), from(24, 180, 0.572, 0.645, 2.4), from(27, 180, 0.6, 0.705, 2.1), from(30, 190, 0.7, 0.765, 1.8), from(32, 190, 0.8, 0.79, 1.6), from(35, 170, 0.94, 0.8, 1.3), from(37.6, 145, 1.04, 0.82, 1.1), from(39.5, 134, 1.08, 0.88), from(42, 145, 1.09, 1.01), ...after.slice(1)] },
});
