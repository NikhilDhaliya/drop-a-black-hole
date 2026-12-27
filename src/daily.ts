// Today's puzzle: one a day, the same for everybody on that calendar day. The page only sets the start; then gravity decides.
// The kinds and how they are judged: src/daily-kinds.ts. The days: src/daily-list.ts, made and proved by tools/daily.mjs. Rules and numbers: docs/daily.md
import type { Lab } from './main.ts';
import { World } from './physics/world.ts';
import { fit, upright } from './screen.ts';
import { LIST } from './daily-list.ts';
import { KINDS, skyAt, type Dial, type Judge, type Puzzle, type Seen, type Values } from './daily-kinds.ts';
export type { Dial, Seen, Values } from './daily-kinds.ts';

const FIRST = Date.UTC(2026, 11, 26), DAY_MS = 864e5;
const WORDS = ['mercury', 'venus', 'earth', 'mars', 'jupiter', 'saturn', 'uranus', 'neptune', 'moon', 'io', 'europa', 'ganymede', 'callisto', 'titan'];
const LONG = new Map(WORDS.map((w) => [w.slice(0, 2), w]));
const rows = LIST.split('\n');
/** How many days there are puzzles for. */
export const DAYS = rows.length;

export interface Daily extends Omit<Puzzle, 'build' | 'judge' | 'view'> {
  n: number; // the first day, 26 December 2026, is 1
  id: string; // which kind of puzzle
  hint: string; // one way that works
  way: Values; // the same as numbers: it was played through before it got on the list
  date: Date; // the moment the world starts at: midnight in Greenwich at the beginning of that day
  puzzle: Puzzle;
  /** Sets up a try on the page and lets it run. */
  start(lab: Lab, v: Values): void;
  /** Ask after every step: how the try that runs is going. */
  see(lab: Lab): Seen;
}

const split = (s: string): (string | number)[] => s.split(',').map((x) => (x !== '' && Number.isFinite(Number(x)) ? Number(x) : x.split('+').map((w) => LONG.get(w) ?? w).join('+')));
/** The number of the puzzle for a calendar day, as the visitor's own calendar has it. */
export const numberOf = (date: Date): number => Math.round((Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) - FIRST) / DAY_MS) + 1;
/** A setting put onto the dial: inside its ends and on one of its steps. */
export const onDial = (d: Dial, x: number): number => { const v = Number.isFinite(x) ? x : d.value; return Number(Math.min(d.max, Math.max(d.min, d.min + Math.round((v - d.min) / d.step) * d.step)).toPrecision(9)); };

/** Puzzle number n, or null when there is none. `thin`: only for tools, fewer bodies. */
export function puzzle(n: number, thin = false): Daily | null {
  const row = rows[n - 1]; if (!Number.isInteger(n) || !row) return null;
  const [id, what, at, way] = row.split(';'), date = new Date(FIRST + (n - 1) * DAY_MS), start = at.split(',').map(Number), good = way.split(',').map(Number), p = KINDS[id](date.getTime(), split(what), start, thin, good);
  const full = (v: Values): Values => Object.fromEntries(p.dials.map((d) => [d.id, onDial(d, v[d.id] ?? d.value)]));
  const value = (d: Dial, x: number): string => `“${d.label}” to ${x.toLocaleString('en-US')}${d.unit === '°' || d.unit === '%' ? '' : ' '}${d.unit}`;
  let judge: Judge | null = null, last: Seen = { say: '' }, seen = -1, world: World | null = null, rate = 0;
  const { title, text, win, may, over, learned, dials, pace, end } = p;
  return {
    n, id, title, text, win, may, over, learned, dials, pace, end, date, puzzle: p, way: Object.fromEntries(dials.map((d, i) => [d.id, good[i]])),
    hint: `Set ${dials.map((d, i) => value(d, good[i])).join(' and ')}.`,
    start(lab, v) {
      const set = full(v), { view } = p; lab.zone(false); lab.go('solar'); lab.reset(); // our own Sun, and nothing left of the last try
      lab.sim.world = new World(skyAt(date.getTime() + Math.round((id === 'launch' || id === 'lighter' ? set.day ?? 0 : 0)) * DAY_MS)); lab.setGravity(1); // from here on it is an experiment, with its film and with the paths as they were
      const w = lab.sim.world = new World(p.build(set), lab.sim.world.debris.heat.length); if (id === 'zone') lab.sim.old = null; if (id === 'moon' || id === 'shot') lab.sim.near = p.view.id; /* the curves below the picture: distances from Earth, not from the Sun */ lab.ringNew();
      Object.assign(lab.sim, { title, rate: pace, wait: 1.2, log: [{ when: '', text }] }); lab.sim.touched.clear(); lab.sim.byHand = false; rate = pace;
      lab.select('all'); lab.sim.selected = view.id; lab.sim.zoomed = true; lab.stage.look(view.id, fit(view.want, 1.8)); lab.stage.tilt(upright() ? Math.max(1, view.tilt) : view.tilt); if (view.zone) { lab.zone(true); lab.stage.look(view.id, fit(view.want, 1.8)); }
      judge = p.judge(set); world = w; seen = w.t; last = judge(w);
    },
    see(lab) {
      const s = lab.sim, w = s.world; if (!judge || last.done) return last;
      if (w !== world || s.gravity !== 1 || s.touched.size || s.byHand) return (last = { say: 'Something else was changed. Only the dials of the puzzle may be used.', done: 'lost', close: 0 });
      if (w.t <= seen) return last; seen = w.t; last = judge(w); // looking back at the film changes nothing
      if (s.rate === rate) s.rate = rate = pace * (last.done ? 1 : last.slow ?? 1); // slower while something happens close by, unless the visitor has set a speed of his own
      return last;
    },
  };
}
/** The puzzle of this calendar day. Before the first day it is the first one, after the last day there is none. */
export const dailyFor = (date: Date): Daily | null => puzzle(Math.max(1, numberOf(date)));

/** What one can send to friends: no answer in it, no address (the page adds it). `close`: how near each try came, 0 to 1. */
export function shareText(n: number, tries: number, won: boolean, close: number[] = [], helped = false): string {
  const d = puzzle(n), bars = close.slice(-12).map((c, i, a) => (won && i === a.length - 1 ? '█' : '▁▂▃▄▅▆▇'[Math.min(6, Math.max(0, Math.floor(c * 7)))])).join(' ');
  return [`Drop a Black Hole, puzzle ${n}: ${d?.title ?? ''}`, won ? `Solved in ${tries} ${tries === 1 ? 'try' : 'tries'}, ${helped ? 'with a hint' : 'with real gravity'}.` : `Not solved after ${tries} ${tries === 1 ? 'try' : 'tries'}. Gravity won.`, bars].filter(Boolean).join('\n');
}
