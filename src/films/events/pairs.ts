// Sources: docs/credits-films.md.
import { eventFilm, type Stand } from '../film.ts';
import { fit } from '../../screen.ts';

/** Second, distance (thousand parsecs), yaw, pitch: all of it is the film's own (see the one hold below); looked at is the way from the Whirlpool (aim 0) to the middle of the two (aim 1). Yaw 0 and pitch 0: as seen from Earth. */
const from = (t: number, dist: number, yaw: number, pitch: number, aim: number): Stand => ({ t, yaw, pitch, aim, get far() { return fit(dist, 1.45); } });

export default eventFilm({
  id: 'pairs', title: 'The Whirlpool and its companion', sub: 'Two galaxies, some thirty million light years from Earth', seconds: 68,
  lines: [
    { from: 4.6, to: 16.7, say: 'In eighteen forty-five an Irish earl turned the largest telescope on Earth to a faint smudge of light, and drew a shape nobody had ever seen in the sky: a spiral.' },
    { from: 23.4, to: 33.2, say: 'Gravity did that. One modern reconstruction puts the meeting three hundred million years back. The earl never knew his spiral was a galaxy at all.' },
    { from: 35.8, to: 42.2, say: 'He drew it by light that had set out some thirty million years before, when there were no people to see it.' },
    { from: 44.8, to: 53.4, say: 'The small galaxy has not left. It is coming round again, each time closer, and most likely the two will end as one.' },
    { from: 54.6, to: 59.4, say: 'What the earl drew is a slow collision, and we arrived in the middle of it.' },
  ],
  time: [[0, 0], [4.6, 0.02], [10, 0.056], [16.4, 0.088], [23.4, 0.235], [35.8, 0.345], [44, 0.365], [54, 0.57], [61.4, 0.72], [68, 0.9]],
  holds: [{ from: 0, to: 68, dist: 1, yaw: 0, pitch: 0 }],
  stand: [from(0, 68, -0.62, 0.3, 0.55), from(8, 63, -0.52, 0.27, 0.5), from(16.4, 55, -0.4, 0.24, 0.4), from(20, 56, -0.28, 0.32, 0.46), from(23.4, 60, -0.14, 0.42, 0.62), from(28, 62, 0.06, 0.42, 0.6), from(33, 65, 0.09, 0.24, 0.4), from(37, 60, 0.03, 0.2, 0.3), from(41.7, 49, 0.02, 0.2, 0.28), from(44.5, 51, 0.06, 0.3, 0.32), from(47, 55, 0.2, 0.47, 0.4), from(50, 56, 0.48, 0.42, 0.44), from(55, 59, 0.76, 0.34, 0.5), from(61, 60, 0.56, 0.62, 0.5), from(68, 56, 0.06, 0.74, 0.36)],
});
