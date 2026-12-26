// The Vela pulsar, 11 turns a second, true speed. Sources: docs/credits-sounds.md.
import { frame, RATE, turning, type Turning } from './pulsar.ts';
import type { Sound } from './tools.ts';

export const VELA: Turning = {
  hz: 11.182888898688, // April 2024 (arXiv 2512.17990)
  bumps: [[-0.0005, 0.0112, 0.91], [0.0086, 0.0085, 0.29], [0.0151, 0.0261, 0.21]], // the mean flash at 1.4 GHz, to half a per cent
  seconds: 10, seed: 11, uneven: 0.12, hiss: 1.4, gain: 0.75,
};
const f = frame(VELA);
export const vela: Sound = {
  id: 'vela', title: 'The Vela pulsar', seconds: f.seconds, rate: RATE, loop: f.loop, how: 'measured',
  make: () => turning(VELA),
  line: 'Every tick stands for one turn of a dead star: 11 a second, its true speed. Radio telescopes measured the shape of its flash, and here that brightness moves the loudspeaker. The crackle, and how much the ticks differ, are ours.',
};
