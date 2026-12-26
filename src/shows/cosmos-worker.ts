// Grows the web of matter beside the page: about 6 seconds of gravity that must not stop the picture.
import { makeCosmos, makeWeb } from '../physics/cosmos';
import type { Recipe } from '../physics/cosmos';

export interface Ask { id: number; recipe: Partial<Recipe>; n: number; box: number; /** say after each step how long the rest should take */ tell?: boolean }
export type Answer =
  | { id: number; kind: 'start'; first: Float32Array; second: Float32Array; crowd: Float32Array; suns: number; home: [number, number, number] }
  | { id: number; kind: 'done'; frames: Float32Array[]; every: number; crowd: Float32Array; home: [number, number, number] };
/** How many seconds the rest should take. */
export interface Step { id: number; kind: 'step'; rest: number }
const me = self as unknown as { onmessage: ((e: MessageEvent<Ask>) => void) | null; postMessage(m: Answer | Step, move?: Transferable[]): void };
const STEPS = 16; // of real gravity, see makeWeb
let now = 0;
me.onmessage = (e): void => {
  const { id, recipe, n, box, tell } = e.data; now = id;
  const u = makeCosmos(recipe), web = makeWeb(u, { n, box, seed: 5 }), at = new Float32Array(web.count * 3);
  const late = Number.isFinite(u.end.years) ? Math.min(u.today, 0.8 * (u.end.turn ?? u.end.years)) : u.today;
  const crowd = (): Float32Array => { const c = new Float32Array(web.count); web.place(late, at); web.crowd(at, c); return c; };
  /** Where the most crowded place is: the picture is centred on it, so that something is left there when all the rest has gone out of reach. */
  const home = (c: Float32Array): [number, number, number] => { let b = 0; for (let i = 0; i < c.length; i++) if (c[i] > c[b]) b = i; return [at[b * 3], at[b * 3 + 1], at[b * 3 + 2]]; };
  const c0 = crowd(); me.postMessage({ id, kind: 'start', first: web.first.slice(), second: web.second.slice(), crowd: c0, home: home(c0), suns: web.suns });
  let steps = 0; const began = performance.now();
  const go = (): void => {
    if (id !== now) return; // another recipe was asked for meanwhile
    if (web.step()) { steps++; if (tell) me.postMessage({ id, kind: 'step', rest: ((performance.now() - began) / 1000) * Math.max(0, STEPS / steps - 1) }); setTimeout(go, 0); return; }
    const c = crowd(); me.postMessage({ id, kind: 'done', frames: web.frames, every: web.every, crowd: c, home: home(c) });
  };
  setTimeout(go, 0);
};
