// The Crab pulsar, almost 30 turns a second, two flashes a turn, true speed. Sources: docs/credits-sounds.md.
import { frame, RATE, turning, type Turning } from './pulsar.ts';
import type { Sound } from './tools.ts';

/** Turns a second at a moment (milliseconds since 1970): Jodrell Bank's table for 15 November 2026, and how it slows. */
export const crabHz = (when: number): number => 29.53215265072 - 3.6571965e-10 * ((when - Date.UTC(2026, 10, 15)) / 1000);
export const CRAB: Turning = {
  hz: crabHz(Date.UTC(2026, 11, 26)),
  bumps: [[0, 0.011, 1], [0.4035, 0.0146, 0.25], [-0.104, 0.021, 0.03]], // main flash, second flash, faint bump before: 1.4 GHz (Hankins 2015)
  sides: [-0.3, 0.45, -0.3], seconds: 10, seed: 1054, uneven: 0.3, giant: [2, 37], hiss: 1.4, gain: 0.75,
};
const f = frame(CRAB);
export const crab: Sound = {
  id: 'crab', title: 'The Crab pulsar', seconds: f.seconds, rate: RATE, loop: f.loop, how: 'measured',
  make: () => turning(CRAB),
  line: 'This dead star turns almost 30 times a second and flashes twice each turn. These are its radio flashes at true speed, at the very bottom of what we can hear. We put the strong flash to the left and the weak one to the right. The crackle, and how much the flashes differ, are ours.',
};
