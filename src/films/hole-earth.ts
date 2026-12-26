// A black hole as small as a cherry, let go beside Earth. The narration was checked line by line; its sources are in docs/credits-films.md.
import { ball, daylight, EARTH, sunny, wreckage } from '../shots.ts';
import { across, axes, fitAll, past } from '../director.ts';
import type { Shot } from '../director.ts';
import type { V3 } from '../types.ts';
import type { Film } from './film.ts';

const ease = (a: number, b: number, t: number): number => { const x = Math.min(1, Math.max(0, (t - a) / (b - a))); return x * x * (3 - 2 * x); };
const turned = (from: number, to: number, part: number): number => from + Math.atan2(Math.sin(to - from), Math.cos(to - from)) * part;
const CLOSE = 8.4e-13; // AU: 12 cm
const HIT = 28.155; // hours: it reaches the place where the ground was, whatever the date
const MEET = HIT - 3.13 / 60; // the ground has risen by 2,800 km and meets it earlier (docs/credits-wreck.md)
const minutes = (h: number): string => { const m = Math.max(1, Math.round(h * 60)); return m < 100 ? `${m} minute${m === 1 ? '' : 's'}` : `${Math.round(h)} hours`; };
const long = (au: number): string => { const m = au * 149_597_870_700, two = (x: number): string => Number(x.toPrecision(2)).toLocaleString('en-US'); return m < 1 ? `${two(m * 100)} cm` : m < 1000 ? `${two(m)} m` : `${two(m / 1000)} km`; };

export const holeEarth: Film = {
  id: 'hole-earth', title: 'A 1 cm black hole next to Earth', sub: 'As heavy as 1.13 Earths, at half the distance to the Moon', of: { run: 'hole-earth' }, seconds: 76,
  lines: [
    { from: 4.6, to: 15.1, say: 'No star can make a black hole this small. If one exists, it most likely dates from the first second after the Big Bang, three times as old as the Earth.' },
    { from: 17.6, to: 20.2, say: 'Nothing holds it up. Let it fall.' },
    { from: 21.8, to: 30.4, say: 'Earth is already falling to meet it, seventy-nine kilometres in the first hour, and nobody feels the fall, because the ground falls too.' },
    { from: 36.5, to: 46.3, say: 'Seven and a half minutes before it arrives, it pulls anyone beneath it harder than the Earth does. In the last minutes, whatever is loose there falls into the sky.' },
    { from: 58.5, to: 62.5, say: 'The Earth had held itself together for four and a half billion years.' },
    { from: 64.6, to: 69.9, say: 'Moving sideways at one kilometre a second, as the Moon does, the hole would have missed.' },
  ],
  time: [[0, 0], [20, 0], [21.8, 0.4], [30.4, 10], [36.5, 26.7], [46.3, 27.93], [49.5, 28.04], [52.5, MEET], [58, 28.3], [63.3, 28.62], [76, 29.9]], grain: 1e6,
  names: (t) => (t < 52.4 ? ['hole', 'moon'] : ['moon']),
  corner: (h, t, dist) => (t < 4.8 || (h <= 0 && t > 18) ? '' : h <= 0 ? `${long(dist)} away` : h < 26 ? `${minutes(h)} later` : h < MEET ? `${minutes(HIT - h)} before it arrives` : h < HIT ? 'The ground has risen to meet it, 3 minutes early' : `${minutes(h - HIT)} after`),
  look({ t, dt, world, star, lens, yaw, galaxy, torn }) {
    const hole = world.body('hole'), earth = world.body('earth'), moon = world.body('moon'); if (!hole) return null;
    if (earth) {
      const over = past(earth.pos, hole.pos, daylight(earth.pos, hole.pos, star?.pos, Math.atan(lens.x) * 1.25), 0.16);
      if (t < 34) { // over Earth's shoulder; before that, from a hand's breadth away, backwards all the way to there
        const behind: Shot = { cut: 'behind', who: [ball(earth, 1.35), ball(hole, 1, 1.5 * EARTH)], anchor: earth.pos, yaw: over.yaw + Math.max(0, t - 15.4) * 0.012, pitch: over.pitch }; if (t >= 15.4) return behind;
        const end = fitAll(behind.who, behind.yaw, behind.pitch, lens), b = axes(end.yaw, end.pitch).back, cam = [0, 1, 2].map((i) => end.at[i] + b[i] * end.dist - hole.pos[i]) as V3, far = Math.hypot(...cam), way = { yaw: Math.atan2(cam[0], -cam[1]), pitch: Math.asin(cam[2] / far) };
        const go = ease(9.4, 15.2, t), dist = Math.exp(Math.log(CLOSE) + 0.035 * Math.min(t, 9.4) + (Math.log(far / CLOSE) - 0.329) * go), round = ease(7.4, 15.2, t), settle = Math.min(1, dist / far) ** 0.9;
        const from = { yaw: turned(galaxy.yaw - 0.12 + 0.03 * t, way.yaw, round), pitch: galaxy.pitch + (way.pitch - galaxy.pitch) * round }, v = axes(from.yaw, from.pitch).back, look = { yaw: turned(from.yaw, end.yaw, settle), pitch: from.pitch + (end.pitch - from.pitch) * settle }, u = axes(look.yaw, look.pitch).back;
        return { at: [0, 1, 2].map((i) => hole.pos[i] + v[i] * dist - u[i] * dist) as V3, dist, ...look };
      }
      const a = across(earth.pos, hole.pos, 0.2), c = across(earth.pos, hole.pos, 0.2, true), off = (y: number): number => Math.abs(Math.atan2(Math.sin(y - yaw), Math.cos(y - yaw))), side = star ? (Math.cos(a.yaw - sunny(earth.pos, star.pos)) > Math.cos(c.yaw - sunny(earth.pos, star.pos)) ? a : c) : off(a.yaw) < off(c.yaw) ? a : c; // the side where it is day
      return { cut: 'side', who: [ball(earth, 1.3), ball(hole, 1, 0.7 * EARTH)], anchor: earth.pos, yaw: turned(yaw, side.yaw + (side === a ? 0.35 : -0.35), 0.02), pitch: side.pitch, quick: 5 };
    }
    const mid = torn?.at ?? hole.pos; // what flies apart does so round this point
    if (t < 63.3 || !moon) return { cut: 'after', who: torn ? wreckage(torn) : [{ pos: mid, r: (1.7 + 3.4 * ease(54, 66, t)) * EARTH }], anchor: mid, yaw: yaw + 0.06 * dt * (star ? Math.max(-1, Math.min(1, 3 * Math.sin(sunny(mid, star.pos) - yaw))) : 1), pitch: 0.22, quick: 4 };
    const w = past(moon.pos, mid, daylight(moon.pos, mid, star?.pos, Math.min(0.26, Math.atan(lens.x) - 0.16)), lens.x < 0.35 ? 0.16 : 0.04); // the one that moves sideways, and what it misses every month
    return fitAll([ball(moon, (lens.x < 0.35 ? 3 : 1.45) - 0.2 * ease(63, 76, t)), ...(torn ? wreckage(torn) : [{ pos: mid, r: (4.2 + 4.6 * ease(63, 78, t)) * EARTH }])], w.yaw + (t - 63) * 0.006, w.pitch, lens); // a real cut, in the breath between two lines
  },
};
