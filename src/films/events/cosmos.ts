// Sources: docs/credits-films.md.
import { eventFilm, type Stand } from '../film.ts';
import { fit } from '../../screen.ts';

/** Second, distance (1: the side of the ball of space that is followed), yaw, pitch, length of the lens: all of it is the film's own (see the one hold below). */
const from = (t: number, dist: number, yaw: number, pitch: number, zoom = 1): Stand => ({ t, yaw, pitch, zoom, get far() { return fit(dist, dist > 0.9 ? 1.45 : 1); } });

/** From the beginning to the last stars; the end is another one on a phone held upright, or what is left would stand half outside. */
const way = [from(0, 1, 1.9, 0.02, 0.8), from(8, 1, 2.12, 0.1, 0.9), from(16, 1, 2.42, 0.2, 1.2), from(22, 0.9, 2.66, 0.3, 1.45), from(27, 0.75, 2.82, 0.32, 1.35), from(34, 0.5, 3.02, 0.25, 0.95), from(40, 0.34, 3.22, 0.18, 0.9), from(46, 0.25, 3.42, 0.12, 0.9), from(51.5, 0.36, 3.6, 0.13), from(55, 0.56, 3.7, 0.16), from(58.5, 1.05, 3.79, 0.2), from(61.5, 1.45, 3.86, 0.24), from(66, 1.66, 3.97, 0.27), from(68, 1.05, 4.03, 0.29), from(70, 0.42, 4.1, 0.3), from(72.5, 0.315, 4.22, 0.3)];

export default eventFilm({
  id: 'cosmos', title: 'The Big Bang, and everything after', sub: 'Our own universe, 13.8 billion years old so far', seconds: 81,
  lines: [
    { from: 4.6, to: 15.1, say: 'Within the first hour, matter and antimatter destroyed each other. About one particle in a billion had no partner. Every star is made of those.' },
    { from: 16.4, to: 26.4, say: 'For three hundred and seventy thousand years light could get nowhere: loose electrons blocked its way. As space cooled, they settled into atoms.' },
    { from: 34, to: 40.6, say: 'That light is still arriving. Four hundred grains of it are in every cubic centimetre of space.' },
    { from: 42.8, to: 49.9, say: 'The dark that followed lasted about a hundred million years, while matter we have never seen gathered the gas.' },
    { from: 61.5, to: 72.6, say: 'We are early. The last ordinary stars go out in perhaps a hundred trillion years. Then the dark returns, and this time nothing we know of ends it.' },
  ],
  time: [[0, 0], [4.6, 0.035], [16, 0.131], [21, 0.177], [24.5, 0.1842], [27.4, 0.1885], [30.5, 0.206], [34, 0.219], [40.6, 0.236], [43, 0.252], [47, 0.285], [50.5, 0.3095], [53.4, 0.3118], [55, 0.3143], [56.5, 0.3195], [58.5, 0.352], [61.5, 0.4775], [65.8, 0.676], [66.6, 0.6808], [68.4, 0.6821], [70.2, 0.6862], [71.6, 0.6905], [73, 0.6935], [81, 1]],
  holds: [{ from: 0, to: 81, dist: 1, yaw: 0, pitch: 0 }],
  stand: [...way, from(76, 0.24, 4.45, 0.25), from(81, 0.15, 4.85, 0.18)],
  tall: { stand: [...way, from(76, 0.32, 4.45, 0.25), from(81, 0.25, 4.85, 0.18)] },
});
