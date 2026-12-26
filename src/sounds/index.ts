// The sounds of space, made here from published numbers. Nobody could hear them out there: they are light, radio waves, X-rays, hits in a detector or
// shaking space, turned into sound. Each says how. Best first.
import type { Sound } from './tools.ts';
import { neutrinos } from './neutrinos.ts';
import { sun, sunDeep } from './sun.ts';
import { vela } from './vela.ts';
import { planets } from './planets.ts';
import { crab } from './crab.ts';
import { flare, flareGlow } from './flare.ts';
import { failing, failingSlow } from './failing.ts';
export type { Made, Sound, Wave } from './tools.ts';
export const SOUNDS: readonly Sound[] = [neutrinos, sun, sunDeep, vela, planets, crab, flare, flareGlow, failing, failingSlow];
export const soundOf = (id: string): Sound | undefined => SOUNDS.find((s) => s.id === id);
