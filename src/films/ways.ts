// Small tools that the star films share.
import type { Cast } from './film.ts';

/** A direction, turned a little further. */
export const turnTo = (yaw: number, more: number): number => Math.atan2(Math.sin(yaw + more), Math.cos(yaw + more));
export const ease = (a: number, b: number, t: number): number => { const x = Math.min(1, Math.max(0, (t - a) / (b - a))); return x * x * (3 - 2 * x); };
export const between = (a: number, b: number, x: number): number => Math.exp(Math.log(a) + (Math.log(b) - Math.log(a)) * x);
/** The larger of two, without a corner where one overtakes the other. */
export const larger = (a: number, b: number): number => (a ** 6 + b ** 6) ** (1 / 6);
const YEAR_H = 8766;
/** A length of time in the unit a person would use. */
export const lasting = (years: number): string => {
  const h = years * YEAR_H, say = (x: number, w: string): string => { const n = x >= 100 ? Number(x.toPrecision(2)) : Math.max(1, Math.round(x)); return `${n.toLocaleString('en-US')} ${w}${n === 1 ? '' : 's'}`; };
  return h < 1 / 60 ? say(h * 3600, 'second') : h < 1.5 ? say(h * 60, 'minute') : h < 48 ? say(h, 'hour') : years < 1 ? say(h / 24, 'day') : say(years, 'year');
};
/** As far away as a ball of this radius needs to fill this part of the picture, across or up, whichever is narrower. */
export const room = (r: number, c: Cast, part: number): number => r / Math.sin(Math.atan(Math.min(c.lens.x, c.lens.y) * part));
export const SUN = 0.00465047; // AU, half as wide as our Sun
