// Sources: docs/credits-films.md.
import { eventFilm, type Hold, type Stand } from '../film.ts';

// First from the left, so that the next, larger thing stands behind the small one like a wall. From the black hole on from the right: there the larger ones stay out of the picture.
const stand = (last: number): Stand[] => [
  { t: 0, yaw: -0.45, far: 0.8, pitch: 0.01 }, { t: 8.6, yaw: -0.34, far: 0.86, pitch: 0.04 }, { t: 14, yaw: -0.36, far: 0.92 }, { t: 17.4, yaw: -0.12, far: 1.15, pitch: 0.02 }, { t: 20.2, yaw: -0.12, far: 1.12, pitch: 0.02 }, { t: 24, yaw: -0.08, far: 0.9 }, { t: 27.8, yaw: 0.04, far: 1.05, pitch: 0.04 }, { t: 31, yaw: 0.12, far: 0.92 },
  { t: 35, yaw: 0.22, far: 0.8 }, { t: 40, yaw: 0.2, far: 0.76, pitch: 0.12 }, { t: 43.3, yaw: 0.29, far: 0.5, pitch: 0.17 }, { t: 45.2, yaw: 0.28, far: 0.85, pitch: 0.13 }, { t: 46.6, yaw: 0.26, far: 1.06, pitch: 0.1 }, { t: 50.6, yaw: 0.14, far: 0.95, pitch: 0.04 }, { t: 53, yaw: 0.1, far: 0.76, pitch: 0.08 }, { t: 55.4, yaw: 0.08, far: 0.8, pitch: 0.12 },
  { t: 57.8, yaw: 0.14, far: 0.58, pitch: 0.18 }, { t: 60.4, yaw: 0.24, far: 0.64, pitch: 0.12 }, { t: 63.6, yaw: 0.42, far: 0.46, pitch: 0.04 }, { t: 66.6, yaw: 0.56, far: 0.86 }, { t: 70, yaw: 0.68, far: 0.73, pitch: 0 }, { t: 76.4, yaw: 0.94, far: 0.8 }, { t: 79.5, yaw: 1.1, far: last + 0.06, pitch: 0.08 }, { t: 85, yaw: 1.44, far: last, pitch: 0.24 }, { t: 94, yaw: 2, far: last - 0.03, pitch: 0.44 }, // it still moves when the film ends
];

const LAST: Hold = { from: 69.6, to: 81, soft: 4.8, dist: 2.1, yaw: 3.72, pitch: 0.1, target: [0, 0.78, 0] };

export default eventFilm({
  id: 'sizes', title: 'How big things are', sub: 'From 25 kilometres to 92 billion light years', seconds: 85, set: { by: 'none' },
  lines: [
    { from: 4.6, to: 11.6, say: 'A twenty-minute drive would cross this star: twenty-five kilometres. It outweighs two Suns.' },
    { from: 14.4, to: 19.9, say: 'Sirius B is a burnt-out star as heavy as the Sun. It is smaller than the Earth.' },
    { from: 27.2, to: 35.8, say: 'The black hole at our galaxy’s centre holds four million Suns. The dying star Betelgeuse is some forty times as wide.' },
    { from: 40.3, to: 50.6, say: 'In forty-nine years, Voyager One got as far as light does in a day. The black hole TON six-eighteen is nine such days wide, perhaps more.' },
    { from: 58.8, to: 64.4, say: 'This web was grown in a computer from measured laws. The real one looks much like it.' },
    { from: 70.2, to: 79.4, say: 'Whatever lies beyond this rim, its light is still on its way. From far enough, if space grows ever faster, it will never arrive.' },
  ],
  time: [[0, 0], [8.6, 0.0305], [12.8, 0.06], [14.8, 0.101], [17.6, 0.1425], [20.2, 0.1735], [23.4, 0.248], [26.4, 0.31], [27.6, 0.3315], [31, 0.3628], [32.9, 0.4], [34, 0.4214], [36.4, 0.4527], [38.2, 0.497], [40, 0.5406], [41.2, 0.5554], [44.6, 0.5867], [46, 0.604], [50.2, 0.6353], [51, 0.6375], [51.9, 0.666], [52.9, 0.712], [54, 0.774], [56.8, 0.804], [57.7, 0.828], [58.5, 0.8587], [59.6, 0.8808], [64.3, 0.9121], [66.1, 0.9384], [85, 1]],
  stand: stand(0.7),
  tall: { stand: stand(0.64), holds: [LAST] },
  holds: [{ from: 0, to: 8, soft: 3.9, dist: 6.5, yaw: 3.72, pitch: 0.16, target: [0, -0.52, 0] }, LAST], // the star above the title
});
