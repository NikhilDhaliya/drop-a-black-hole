// Computes the torn star beside the page: thousands of drops of gas with pressure, shocks and their own gravity, then each on its own orbit.
import { makeShred, span } from '../physics/shred';
import type { Drops, Shred, ShredSetup } from '../physics/shred';
import type { Fact } from '../types';
import type { ShowStage } from './show';

export type Ask = { id: number; setup: ShredSetup } | { id: number; want: number };
export interface Story { outcome: Shred['outcome'] | null; left: number; facts: Fact[][]; events: { at: number; when: string; text: string }[]; stages: ShowStage[]; log: Float32Array /* light, 0 to 1 */; feed: Float32Array; galaxy: boolean; marks: { tidal: number; near: number; torn: number; back: number; peak: number } }
export type Answer =
  | { kind: 'start'; id: number; n: number; years: Float64Array; look: Float32Array; edge: number; tidal: number; R: number; T: number; story: Story }
  | { kind: 'story'; id: number; look: Float32Array; story: Story }
  | { kind: 'frame'; id: number; at: number; drops: Float32Array /* x y z size */; seen: Float32Array; mid: number[] /* where to look x y r; the middle of the star x y; the middle of all the gas x y and how far it reaches from there */ }
  | { kind: 'broken'; id: number; why: string };
export const PARTS = 480;

const me = self as unknown as { onmessage: ((e: MessageEvent<Ask>) => void) | null; postMessage(m: Answer, move?: Transferable[]): void };
const { max, min, abs, log10 } = Math;
let run: Shred | null = null, now = 0, out: Drops | null = null;
const when = (t: number): string => (abs(t) * 31557600 < 40 ? (run?.outcome === 'swallowed' ? '' : 'closest') : `${span(abs(t))} ${t < 0 ? 'before' : 'after'}`);

function story(r: Shred): Story {
  const c = r.setup, done = r.done, L = r.limits, facts: Fact[][] = [], light = new Float32Array(PARTS + 1), feed = new Float32Array(PARTS + 1);
  const tidy = (f: Fact): Fact => ({ label: f.label, value: f.value === '1 Suns' ? '1 Sun' : f.value, ...(f.note ? { note: f.note.replace(/^1 times as wide as the Sun/, 'As wide as the Sun') } : {}) });
  for (let i = 0; i <= PARTS; i++) {
    const t = r.timeline(i / PARTS); facts.push(done ? r.facts(t).map(tidy) : i ? facts[0] : [{ label: 'Black hole', value: `${c.hole.toLocaleString('en-US', { maximumSignificantDigits: 2 })} Suns` }, { label: 'Gas', value: 'Being worked out', note: 'A few seconds.' }]);
    if (done && t > 0) { const l = r.light(t); light[i] = l.likely > 0 ? min(1, max(0, (log10(l.likely) - 7) / 5)) : 0; feed[i] = min(1, l.fed > 0 ? (0.1 * l.fed * 1.4655e13) / max(1, l.limit) : 0); } // a tenth of its mass as light: 1 Sun a year is 1.47e12 Suns of light
  }
  const soft = light.slice(); for (let i = 0; i <= PARTS; i++) { let s = 0, w = 0; for (let k = -7; k <= 7; k++) { const q = min(PARTS, max(0, i + k)), g = Math.exp(-((k / 4) ** 2)); s += g * soft[q]; w += g; } light[i] = s / w; }
  const seen = r.events.filter((e) => e.t >= r.from && e.t <= r.to), find = (re: RegExp): number => seen.find((e) => re.test(e.text))?.t ?? NaN;
  const marks = { tidal: r.place(find(/tidal radius/)), near: r.place(0), torn: r.place(find(/stream of gas now|no longer holds/)), back: done && r.first > 0 && Number.isFinite(r.first) ? r.place(r.first) : NaN, peak: done && r.peak > 0 && Number.isFinite(r.peak) ? r.place(r.peak) : NaN };
  const stages: ShowStage[] = [{ at: 0, label: 'Falling in', when: when(r.from) }]; const put = (at: number, label: string, t: number): void => { if (Number.isFinite(at) && at > stages[stages.length - 1].at + 0.02 && at < 0.99) stages.push({ at, label, when: when(t).replace('closest', '') }); };
  const gone = done && r.outcome === 'swallowed';
  put(marks.near - 0.03, gone ? 'Gone' : 'Closest', 0); if (!gone && r.outcome !== 'untouched') { put(marks.near + 0.09, 'A stream of gas', r.timeline(marks.near + 0.09)); put(marks.back, 'The gas comes back', done ? r.first : 0); if (done) put(marks.peak + 0.12, 'The flare fades', r.timeline(marks.peak + 0.12)); }
  const far = done && r.outcome !== 'untouched' && !gone ? r.light(r.peak).likely : 0; void L;
  return { outcome: done ? r.outcome : null, left: done ? r.left : 1, facts, events: seen.map((e) => ({ at: r.place(e.t), when: when(e.t), text: e.text })), stages, log: light, feed, galaxy: far > 1.5e10, marks };
}
const looks = (r: Shred): Float32Array => { const a = new Float32Array((PARTS + 1) * 3); for (let i = 0; i <= PARTS; i++) { const l = r.look(r.timeline(i / PARTS)); a.set([l.x, l.y, l.r], 3 * i); } return a; };

function begin(id: number, setup: ShredSetup): void {
  now = id; const r = (run = makeShred(setup)); out = r.drops(); r.work(5);
  const years = new Float64Array(PARTS + 1); for (let i = 0; i <= PARTS; i++) years[i] = r.timeline(i / PARTS);
  me.postMessage({ kind: 'start', id, n: out.n, years, look: looks(r), edge: r.limits.edge, tidal: r.limits.tidal, R: r.star.R, T: r.star.T, story: story(r) });
  const go = (): void => { if (id !== now) return; try { if (!r.work(14)) { setTimeout(go, 0); return; } me.postMessage({ kind: 'story', id, look: looks(r), story: story(r) }); } catch (x) { me.postMessage({ kind: 'broken', id, why: String(x) }); } };
  setTimeout(go, 0);
}
function frame(id: number, at: number): void {
  const r = run, o = out; if (!r || !o || id !== now) return; let t = r.timeline(at); if (t > r.ready) { t = r.ready; at = r.place(t); } r.at(t, o);
  const drops = new Float32Array(4 * o.n); for (let i = 0; i < o.n; i++) { const gone = o.fate[i] === 4; drops[4 * i] = o.pos[3 * i]; drops[4 * i + 1] = o.pos[3 * i + 1]; drops[4 * i + 2] = o.pos[3 * i + 2]; drops[4 * i + 3] = gone ? 0 : o.size[i]; }
  const seen = o.seen.slice(), l = r.look(t), c = r.middle(t); let gx = 0, gy = 0, g = 0; for (let i = 0; i < o.n; i++) if (drops[4 * i + 3] > 0) { gx += drops[4 * i]; gy += drops[4 * i + 1]; g++; } gx /= g || 1; gy /= g || 1;
  const reach: number[] = []; for (let i = 0; i < o.n; i += 13) if (drops[4 * i + 3] > 0) reach.push(Math.hypot(drops[4 * i] - gx, drops[4 * i + 1] - gy)); reach.sort((a, b) => a - b);
  me.postMessage({ kind: 'frame', id, at, drops, seen, mid: [l.x, l.y, l.r, c.x, c.y, gx, gy, reach[(reach.length * 0.97) | 0] ?? 0] }, [drops.buffer, seen.buffer]);
}
me.onmessage = (e): void => { const a = e.data; try { if ('setup' in a) begin(a.id, a.setup); else frame(a.id, a.want); } catch (x) { me.postMessage({ kind: 'broken', id: a.id, why: String(x) }); } };
