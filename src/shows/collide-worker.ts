// Works out a meeting of galaxies beside the page: their way, the words for every moment, and where the stars start. The stars themselves then move on the graphics card.
import { ROW, makeCollision, makeStars, sunFate, years } from '../physics/collide';
import type { Options, Pass, Stars } from '../physics/collide';
import type { Fact } from '../types';
import type { ShowStage, Sure } from './show';

/** `card`: the graphics card moves the stars. Without it they are moved here, fewer of them, one picture for each `want`. */
export interface Ask { id: number; options?: Options; side?: number; card?: boolean; want?: number }
export interface Meeting {
  id: number; local: boolean; title: string; about: string; names: string[]; n: number;
  t: Float32Array; // billions of years from today, for MOMENTS + 1 evenly spaced places on the timeline
  start: number; row0: number; orbit: Float32Array; rows: number; // ROW numbers for each galaxy and million years
  pos: Float32Array; vel: Float32Array; // xyz and home; xyz and light, for side * side stars
  kind: Uint8Array; mass: number[]; // Suns in stars, for each galaxy
  mixed: Float32Array; apart: Float32Array; sun: Float32Array; // for each moment: n numbers; kpc between the two main ones; the Sun's place (3)
  words: { clock: string; now: string; sure: Sure; facts: Fact[] }[];
  events: { at: number; when: string; text: string }[]; stages: ShowStage[]; flat: boolean; // flat: x to the right, y up, z to us, as seen from Earth
}
export type Answer = { kind: 'meeting'; meeting: Meeting } | { kind: 'fate'; id: number; facts: Fact } | { kind: 'stars'; id: number; t: number; pos: Float32Array } | { kind: 'broken'; id: number; why: string };
export const MOMENTS = 700;

const me = self as unknown as { onmessage: ((e: MessageEvent<Ask>) => void) | null; postMessage(m: Answer, move?: Transferable[]): void };
const { abs, exp, min, max, hypot, round } = Math;
const clock = (t: number, local: boolean): string => (abs(t) < 0.0005 ? 'Today' : t > 0 ? `${years(t)} from now` : `${years(t)} ago`) + (local || abs(t) >= 0.0005 ? '' : ', as we see it');
const when = (t: number): string => (abs(t) < 0.0005 ? 'today' : t > 0 ? `in ${years(t)}` : `${years(t)} ago`);
const cut = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);

let slow: { id: number; f: Stars; busy: boolean } | null = null;
function work(id: number, options: Options, side: number, card: boolean): void {
  const c = makeCollision(options), local = c.preset === 'local', [A, B] = c.galaxies.map((g) => g.id), merge = c.merges(A, B);
  // Real passes, not the small waves on the way that the pull of the others makes.
  const all = c.passes(A, B), near: Pass[] = all.filter((p, i) => p.kind === 'near' && p.kpc < 400 && (i + 1 >= all.length || all[i + 1].kpc > 1.12 * p.kpc) && (merge === null || p.t < merge));
  const end = local ? min(c.end, merge !== null ? merge + 2.6 : near.length ? max(near[near.length - 1].t + 3, 9) : 12) : min(c.end, 0.75 * c.end + 0.25 * max(0, merge ?? 0)), start = c.start;
  // The timeline runs slower while galaxies pass through each other, and lingers at today for the pairs that can be seen now.
  const wide = local ? 0.32 : (end - start) * 0.055, strong = local ? 4.2 : 1.8;
  const pace = (t: number): number => 1 + near.slice(0, 5).reduce((s, p) => s + strong * (local ? 1 : 1 / (1 + p.kpc / 40)) * exp(-(((t - p.t) / wide) ** 2)), 0) + (local ? 0 : 2.2 * exp(-((t / (wide * 0.8)) ** 2)));
  const FINE = 8000, sum = new Float64Array(FINE + 1); for (let i = 1; i <= FINE; i++) sum[i] = sum[i - 1] + pace(start + ((i - 0.5) / FINE) * (end - start));
  const t = new Float32Array(MOMENTS + 1); { let k = 0; for (let i = 0; i <= MOMENTS; i++) { const w = (i / MOMENTS) * sum[FINE]; while (k < FINE - 1 && sum[k + 1] < w) k++; t[i] = start + ((k + (w - sum[k]) / (sum[k + 1] - sum[k])) / FINE) * (end - start); } t[0] = start; t[MOMENTS] = end; }
  const placed = (x: number): number => { let i = 0; while (i < MOMENTS && t[i + 1] < x) i++; return i >= MOMENTS ? 1 : (i + (x - t[i]) / max(1e-9, t[i + 1] - t[i])) / MOMENTS; };

  const n = c.galaxies.length, mixed = new Float32Array((MOMENTS + 1) * n), apart = new Float32Array(MOMENTS + 1), sun = new Float32Array((MOMENTS + 1) * 3), words: Meeting['words'] = [];
  const one = local ? makeStars(c, { count: 10 }) : null; // star 0 is the Sun, at its measured place and speed
  let facts: Fact[] = [];
  for (let i = 0; i <= MOMENTS; i++) {
    const s = c.at(t[i]); s.galaxies.forEach((g, k) => { mixed[i * n + k] = g.mixed; }); apart[i] = c.distance(A, B, t[i]);
    let sunOut = 0; if (one) { one.goto(t[i]); sun.set(one.pos.subarray(0, 3), i * 3); const g = s.galaxies[0].pos; sunOut = hypot(one.pos[0] - g[0], one.pos[1] - g[1], one.pos[2] - g[2]); }
    if (i % 2 === 0 || !facts.length) { facts = c.facts(t[i]).map(({ label, value, note }) => ({ label, value, ...(note ? { note } : {}) })); if (one) facts.splice(3, 0, { label: 'The Sun, in the ring', value: `${(round(sunOut * 32.6156) * 100).toLocaleString('en-US')} light years from the centre`, note: 'One possible way. A tiny change today sends it elsewhere.' }); }
    words.push({ clock: clock(abs(t[i]) < 0.6 * abs(t[min(MOMENTS, i + 1)] - t[max(0, i - 1)]) ? 0 : t[i], local), now: c.now(t[i]), sure: local ? (abs(t[i]) < 1e-6 ? 'measured' : 'predicted') : t[i] < 1e-4 ? 'traced' : 'predicted', facts });
  }
  const events = c.events.filter((e) => e.t <= end).map((e) => ({ at: placed(e.t), when: cut(when(e.t)), text: e.text.replace(/^Today\. /, '') }));
  const stages: ShowStage[] = []; const stage = (x: number, label: string): void => { if (x <= end && (!stages.length || x > start)) stages.push({ at: stages.length ? placed(x) : 0, label, when: when(x) }); };
  if (local) stage(start, 'Coming closer'); else stage(start, 'Before they met');
  near.slice(0, local ? 2 : 4).forEach((p, i) => stage(p.t - (local ? 0.12 : 0), i ? 'Again' : local ? (p.kpc < 60 ? 'Through each other' : 'Past each other') : 'They meet'));
  if (merge !== null) stage(merge, 'One galaxy'); else if (local && near.length) stage(near[near.length - 1].t + 1.2, 'Apart again');
  if (!local) stage(0, 'As we see it'); stages.sort((a, b) => a.at - b.at);

  const f = makeStars(c, { count: side * side, ...(card ? {} : { every: 100 }) }), N = side * side, pos = new Float32Array(N * 4), vel = new Float32Array(N * 4);
  for (let i = 0; i < N; i++) { const h = f.home[i]; pos.set([f.pos0[3 * i], f.pos0[3 * i + 1], f.pos0[3 * i + 2], h], 4 * i); vel.set([f.vel0[3 * i], f.vel0[3 * i + 1], f.vel0[3 * i + 2], f.light[i]], 4 * i); }
  const rows = min(c.orbit.rows, Math.ceil((end - start) * 1000) + 2), orbit = c.orbit.P.slice(0, rows * n * ROW), kind = f.kind.slice();
  const counts = c.galaxies.map((_, h) => max(1, f.home.reduce((s, x) => s + (x === h ? 1 : 0), 0)));
  const meeting: Meeting = { id, local, title: c.title, about: c.about, names: c.galaxies.map((g) => g.name), n, t, start, row0: 0, orbit, rows, pos, vel, kind, mass: c.galaxies.map((g, h) => (g.disc.m + g.bulge.m) / counts[h]), mixed, apart, sun, words, events, stages, flat: !!c.view };
  me.postMessage({ kind: 'meeting', meeting }, [t.buffer, orbit.buffer, pos.buffer, vel.buffer, kind.buffer, mixed.buffer, apart.buffer, sun.buffer]);
  slow = card ? null : { id, f, busy: false }; if (slow) ahead(slow);
  if (local) { // where stars like the Sun end up, out of three hundred
    const [s] = sunFate(c, [end], { runs: 300 }), pct = (x: number): string => `${round(x * 20) * 5}%`;
    me.postMessage({ kind: 'fate', id, facts: { label: 'Stars like the Sun, in the end', value: s.twice > 0.05 ? `${pct(s.twice)} are thrown twice as far out` : 'nearly all stay where they are', note: `Out of 300 stars on the Sun's way.${s.over100 > 0.01 ? ` ${pct(max(0.05, s.over100))} go beyond 300,000 light years.` : ''}` } });
  }
}
/** Without the graphics card: look further ahead between the questions. */
function ahead(s: NonNullable<typeof slow>): void { if (s !== slow) return; if (s.f.bake(14) < 1) setTimeout(ahead, 0, s); }
function look(id: number, t: number): void {
  if (!slow || slow.id !== id) return; const p = slow.f.goto(slow.f.nearest(t) < t - 0.3 ? slow.f.nearest(t) : t), n = slow.f.n, pos = new Float32Array(4 * n); for (let i = 0; i < n; i++) { pos[4 * i] = p[3 * i]; pos[4 * i + 1] = p[3 * i + 1]; pos[4 * i + 2] = p[3 * i + 2]; pos[4 * i + 3] = slow.f.home[i]; }
  me.postMessage({ kind: 'stars', id, t: slow.f.nearest(t) < t - 0.3 ? slow.f.nearest(t) : t, pos }, [pos.buffer]);
}
me.onmessage = (e): void => { try { const a = e.data; if (a.options) work(a.id, a.options, a.side ?? 100, a.card !== false); else if (a.want !== undefined) look(a.id, a.want); } catch (x) { me.postMessage({ kind: 'broken', id: e.data.id, why: String(x) }); } };
