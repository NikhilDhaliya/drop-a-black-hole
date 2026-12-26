// PSR B1257+12, the dead star with the first planets ever found around another star: 161 turns a second, true speed. Sources: docs/credits-sounds.md.
import { frame, RATE, turning, type Turning } from './pulsar.ts';
import type { Sound } from './tools.ts';

export const PLANETS: Turning = {
  hz: 160.8096586618355, bumps: [[-0.046, 0.034, 0.44], [-0.001, 0.069, 0.69], [0.02, 0.186, 0.26]], // the mean flash at 1.4 GHz, to about 3.5 per cent
  seconds: 8, seed: 1257, uneven: 0, hiss: 0.06, gain: 0.53,
};
const f = frame(PLANETS);
export const planets: Sound = {
  id: 'planets', title: 'The pulsar with planets', seconds: f.seconds, rate: RATE, loop: f.loop, how: 'measured',
  make: () => turning(PLANETS),
  line: 'A dead star that turns 161 times a second, so fast that its flashes melt into one low note. This is its true speed and the measured shape of its radio flash; the faint crackle is ours. Three planets go around it.',
};
