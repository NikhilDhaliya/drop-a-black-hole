// Today's puzzle on the page: what the visitor has set, how a try goes, and what this browser remembers of it.
// The puzzles themselves are in src/daily.ts and are loaded only when somebody wants one. What it looks like: src/ui/today.ts
import type { Lab } from './main';
import type { Daily, Seen, Values } from './daily';
import type { TodayModel } from './types';

interface Kept { n: number; tries: number; closes: number[]; won: boolean; helped: boolean; set: Values }
const read = <T>(key: string): T | null => { try { return JSON.parse(localStorage.getItem(key) ?? 'null') as T | null; } catch { return null; } };
const write = (key: string, v: unknown): void => { try { localStorage.setItem(key, JSON.stringify(v)); } catch { /* not allowed to keep anything */ } };
const HINT_AFTER = 4; // tries, before the way out is offered
/** How long until the visitor's own midnight. */
function untilNext(): string {
  const now = new Date(), min = Math.ceil((new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1).getTime() - now.getTime()) / 60_000), h = Math.floor(min / 60);
  return h >= 1 ? `${h} hour${h === 1 ? '' : 's'}` : `${min} minute${min === 1 ? '' : 's'}`;
}

export interface Today {
  /** True while the puzzle itself sets up the world: then nothing that happens is somebody walking away. */
  readonly busy: boolean; readonly on: boolean;
  open(): Promise<void>; leave(): void; set(id: string, v: number): void; go(): void; back(): void; help(): void; share(): string;
  step(dt: number): void; model(): TodayModel | null;
}

export function makeToday(lab: () => Lab, sorry: (text: string) => void): Today {
  let d: Daily | null = null, words: typeof import('./daily').shareText | null = null, kept: Kept = { n: 0, tries: 0, closes: [], won: false, helped: false, set: {} };
  let state: TodayModel['state'] = 'set', say = '', over: Seen | null = null, hold = 0, busy = false, opening = false, fresh = false, row = 0;
  /** Puts the world to its beginning, as the dials stand, and stops it there. */
  const lay = (): void => { const L = lab(); busy = true; try { d!.start(L, kept.set); } finally { busy = false; } L.sim.log = []; L.sim.playing = false; };
  const save = (): void => write('puzzle', kept);
  const T: Today = {
    get busy() { return busy; }, get on() { return !!d; },
    async open() {
      if (opening) return; opening = true;
      try {
        const m = await import('./daily'), now = new Date(), q = m.dailyFor(now); words = m.shareText;
        if (!q) return sorry('There is no puzzle for today.');
        const was = read<Kept>('puzzle'), ok = was?.n === q.n && Array.isArray(was.closes) && !!was.set;
        kept = ok ? was! : { n: q.n, tries: 0, closes: [], won: false, helped: false, set: Object.fromEntries(q.dials.map((x) => [x.id, x.value])) };
        row = kept.won ? read<{ last: number; run: number }>('puzzles')?.run ?? 1 : 0;
        d = q; over = null; say = ''; state = kept.won ? 'won' : 'set'; lay();
      } catch { d = null; sorry('The puzzle could not be loaded. Is the internet gone?'); } finally { opening = false; }
    },
    leave() { if (!d) return; d = null; if (state !== 'runs') lab().sim.playing = true; },
    set(id, v) { if (!d) return; kept.set = { ...kept.set, [id]: v }; state = 'set'; fresh = true; }, // laid out at the next picture, not at every step of the hand
    go() {
      if (!d || state === 'runs') return; lay(); fresh = false; const s = lab().sim; s.playing = true; s.wait = Math.min(s.wait, 0.5); over = null; say = ''; state = 'runs';
      if (!kept.won) { kept.tries++; kept.closes.push(0); save(); }
    },
    back() { if (!d) return; over = null; say = ''; state = 'set'; lay(); },
    help() { if (!d) return; if (!kept.won) kept.helped = true; save(); },
    share() { return d && words ? `${words(d.n, kept.tries, kept.won, kept.closes, kept.helped)}\n${location.origin}${location.pathname}#puzzle` : ''; },
    step(dt) {
      if (!d) return; const L = lab();
      if (fresh && state === 'set') { fresh = false; return lay(); }
      if (state === 'set' && L.sim.playing) return T.go(); // the key for "go on" is as good as the button
      if (state !== 'runs') return;
      if (!over) {
        const s = d.see(L); say = s.say; if (!s.done) return; over = s; hold = 1.7;
        if (!kept.won) {
          kept.closes[kept.closes.length - 1] = s.done === 'won' ? 1 : Math.min(0.99, s.close ?? 0);
          if (s.done === 'won') { const was = read<{ last: number; run: number }>('puzzles'); row = was?.last === d.n - 1 ? was.run + 1 : 1; kept.won = true; write('puzzles', { last: d.n, run: row }); }
          save();
        }
      } else if ((hold -= dt) <= 0) state = over.done === 'won' ? 'won' : 'missed'; // first one sees it, then one reads it
    },
    model() {
      if (!d) return null; const { n, title, text, win, may, over: ends, learned, dials } = d;
      return { n, title, text, win, may, over: ends, learned, state, say, tell: over?.tell ?? '', verdict: over ? over.say : '', tries: kept.tries, closes: kept.closes, solved: kept.won, helped: kept.helped,
        hint: d.hint, offer: !kept.won && kept.tries >= HINT_AFTER, row, next: untilNext(), dials: dials.map((x) => ({ ...x, value: kept.set[x.id] ?? x.value })) };
    },
  };
  return T;
}
