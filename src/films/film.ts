// A film of an event: a narrator, music and a camera of its own. The physics is the page's own and is not changed; only the speed of time is,
// so that each moment is there when its words are. The sound is the clock.
import type { Body } from '../types.ts';
import type { Params } from '../physics/experiments.ts';
import type { World } from '../physics/world.ts';
import type { Lens, Shot, View } from '../director.ts';
import type { Torn } from '../physics/torn.ts';
import { upright } from '../screen.ts';

/** From, to: seconds of the film. */
export interface Line { from: number; to: number; say: string }
export interface Cast { t: number; dt: number; world: World; star: Body | null; /** how far out the thrown-off gas is, AU; 0 before a star's end */ gas: number; /** the middle of the torn Earth and the way the hole went, when the page has the calculated picture of it */ torn?: Torn | null; lens: Lens; /** how the camera stands now */ yaw: number; pitch: number; /** the turn that has the middle of the Milky Way behind what we look at */ galaxy: { yaw: number; pitch: number } }
export interface Film {
  id: string; // its sound is public/films/<id>.mp3
  title: string; sub: string;
  of: { run: string } | { suns: number } | { show: string; set?: Params };
  seconds: number;
  lines: Line[];
  /** Which moment of the event is on the screen at which second: hours since an experiment began, or years since a star's end, or a big event's own time line from 0 to 1. */
  time: [film: number, moment: number][];
  /** Up to about this moment time goes evenly from one entry to the next, beyond it in powers of ten. */
  grain: number;
  names(t: number): string[]; // who has a name in the picture
  /** What the corner says: the time, or how far away we are (AU). */
  corner(moment: number, t: number, dist: number): string;
  /** What the camera looks at: a shot for the director, or a view of its own. Nothing: as in the experiment without a film. */
  look(c: Cast): Shot | View | null;
  /** A big event has a camera of its own. The film keeps to it, and says here by how much it stands elsewhere, and when: `far` times as far away, turned by so many radians, seen through a lens that is `zoom` times as long, aimed at `aim` times the event's own aim (0: at its middle). */
  stand?: Stand[];
  /** From one second to another the camera stays at one place, in the event's own units, whatever the event's camera does. It gets there and leaves within `soft` seconds. */
  holds?: Hold[];
  /** At these seconds the picture goes softly through black: time jumps there, and the camera may stand somewhere else at once. */
  cuts?: number[];
  /** Another way for the camera on a phone held upright. What is left out is as on a wide screen. */
  tall?: { stand?: Stand[]; holds?: Hold[] };
}
export interface Stand { t: number; far?: number; yaw?: number; pitch?: number; zoom?: number; aim?: number }
interface Spot { dist: number; yaw: number; pitch: number; target?: [number, number, number] }
/** `then`: where the camera is at the end of the hold; it goes there evenly. Two holds that overlap while one comes and the other goes blend into each other. */
export interface Hold extends Spot { from: number; to: number; soft?: number; then?: Partial<Spot> }
export interface Guide { far: number; yaw: number; pitch: number; zoom: number; aim: number; /** how much of it counts, 0 to 1 */ hold: (Spot & { w: number; /** and of its target */ aimed: number }) | null; /** be there at once, without gliding */ snap: boolean }
/** A film of a big event (src/shows): the event keeps its clock, its picture and its numbers; the film moves its time line and leads the camera. */
export function eventFilm(f: Pick<Film, 'id' | 'title' | 'sub' | 'seconds' | 'lines' | 'time' | 'holds' | 'cuts' | 'tall'> & { set?: Params; stand: Stand[] }): Film {
  const { set, ...rest } = f; return { ...rest, of: { show: f.id, ...(set ? { set } : {}) }, grain: 1e6, names: () => [], corner: () => '', look: () => null };
}
/** A smooth way through values given at some seconds: no stop, no jerk, and hardly beyond the values themselves. */
function along(p: readonly Stand[], t: number, y: (s: Stand) => number): number {
  const n = p.length; if (n < 2 || t <= p[0].t) return y(p[0]); if (t >= p[n - 1].t) return y(p[n - 1]); const i = p.findIndex((_, k) => t < p[k + 1].t), h = p[i + 1].t - p[i].t, x = (t - p[i].t) / h;
  const v = (k: number): number => (k <= 0 || k >= n - 1 ? 0 : (y(p[k + 1]) - y(p[k - 1])) / (p[k + 1].t - p[k - 1].t)), a = y(p[i]), b = y(p[i + 1]), lo = Math.min(a, b), hi = Math.max(a, b), spare = (hi - lo) * 0.1;
  return Math.min(hi + spare, Math.max(lo - spare, (1 + 2 * x) * (1 - x) ** 2 * a + x * (1 - x) ** 2 * h * v(i) + x * x * (3 - 2 * x) * b + x * x * (x - 1) * h * v(i + 1)));
}
/** How dark the picture is at second t, from 0 to 1: only round a cut. */
export const dark = (f: Film, t: number): number => Math.max(0, ...(f.cuts ?? []).map((c) => Math.min(1, 1.25 - Math.abs(t - c) / 0.4)));
/** Where the camera of a big event's film stands at second t. */
export function guideAt(f: Film, t: number, tall = upright()): Guide {
  const all = (tall && f.tall?.stand) || f.stand || [{ t: 0 }], ease = (x: number): number => { const c = Math.min(1, Math.max(0, x)); return c * c * (3 - 2 * c); };
  let lo = 0, hi = Infinity; for (const c of f.cuts ?? []) if (c <= t) lo = Math.max(lo, c); else hi = Math.min(hi, c); // each part between two cuts has a way of its own
  const part = all.filter((s) => s.t >= lo && s.t < hi), p = part.length ? part : [[...all].reverse().find((s) => s.t < lo) ?? all[0]];
  let W = 0, A = 0, dist = 0, yaw = 0, pitch = 0, first = 0; const goal: [number, number, number] = [0, 0, 0];
  for (const h of (tall && f.tall?.holds) || f.holds || []) {
    const s = h.soft ?? 2, w = Math.min(ease((t - h.from) / s + (h.from === 0 ? 1 : 0)), ease((h.to - t) / s + (h.to >= f.seconds ? 1 : 0))); if (w <= 0) continue; const x = Math.min(1, Math.max(0, (t - h.from) / (h.to - h.from))), n = h.then, mix = (u: number, v = u): number => u + (v - u) * x, y = mix(h.yaw, n?.yaw); if (!W) first = y;
    W += w; dist += w * mix(Math.log(h.dist), n?.dist === undefined ? undefined : Math.log(n.dist)); yaw += w * (first + Math.atan2(Math.sin(y - first), Math.cos(y - first))); pitch += w * mix(h.pitch, n?.pitch); if (h.target) { A += w; h.target.forEach((q, k) => { goal[k] += w * mix(q, n?.target?.[k]); }); }
  }
  const hold = W ? { w: Math.min(1, W), dist: Math.exp(dist / W), yaw: yaw / W, pitch: pitch / W, aimed: Math.min(1, W) * (A / W), ...(A ? { target: goal.map((q) => q / A) as [number, number, number] } : {}) } : null;
  return { far: Math.exp(along(p, t, (s) => Math.log(s.far ?? 1))), yaw: along(p, t, (s) => s.yaw ?? 0), pitch: along(p, t, (s) => s.pitch ?? 0), zoom: Math.exp(along(p, t, (s) => Math.log(s.zoom ?? 1))), aim: along(p, t, (s) => s.aim ?? 1), hold, snap: dark(f, t) > 0.9 };
}

/** The moment on the screen at second t. It never goes back and has no jerks (Fritsch and Carlson's way through given points). */
export function moment(f: Film, t: number): number {
  const p = f.time, n = p.length, y = p.map((q) => Math.asinh(q[1] / f.grain)); if (t <= p[0][0]) return p[0][1]; if (t >= p[n - 1][0]) return p[n - 1][1];
  const steep = (i: number): number => (y[i + 1] - y[i]) / (p[i + 1][0] - p[i][0]), i = p.findIndex((_, k) => t < p[k + 1][0]), h = p[i + 1][0] - p[i][0];
  const lean = (k: number): number => { if (k === 0) return steep(0); if (k === n - 1) return steep(n - 2); const a = steep(k - 1), b = steep(k); return a <= 0 || b <= 0 ? 0 : (2 * a * b) / (a + b); };
  const x = (t - p[i][0]) / h, m0 = lean(i) * h, m1 = lean(i + 1) * h; return Math.sinh((1 + 2 * x) * (1 - x) ** 2 * y[i] + x * (1 - x) ** 2 * m0 + x * x * (3 - 2 * x) * y[i + 1] + x * x * (x - 1) * m1) * f.grain;
}

export class Movie {
  film: Film | null = null; t = 0; muted = false; words = true;
  /** The browser lets no sound start without a click: the first picture waits for one. */
  waiting = false;
  /** The event is still being worked out: the film stands at its beginning. */
  held = false;
  private sound: HTMLAudioElement | null = null; private patience = 0; private running = false;
  private readonly over: () => void;
  constructor(over: () => void) { this.over = over; document.addEventListener('visibilitychange', () => { if (document.hidden) this.sound?.pause(); }); } // a hidden page draws no pictures: the voice waits too, and step() lets it go on
  /** To be called inside the click, or some browsers let no sound start. `held`: get ready, but wait for `held` to be taken away. */
  begin(f: Film, held = false): void {
    this.end(); this.film = f; this.held = held; this.t = 0; this.patience = 0; this.running = false; this.waiting = false;
    const s = (this.sound = new Audio(`films/${f.id}.mp3`)); s.preload = 'auto'; s.muted = this.muted; s.onplaying = () => { this.running = true; if (this.held) s.pause(); }; s.onerror = () => { if (this.sound === s) this.fetched(s); }; this.play();
  }
  /** Some browsers play no sound from a server that cannot hand out a file in parts, as ours: then the whole file is fetched first. */
  private fetched(s: HTMLAudioElement): void {
    const drop = (): void => { if (this.sound === s) this.sound = null; }; if (s.src.startsWith('blob:')) return drop();
    fetch(s.src).then((r) => (r.ok && /audio/.test(r.headers.get('content-type') ?? '') ? r.blob() : Promise.reject(new Error('no sound')))).then((b) => { if (this.sound !== s) return; s.src = URL.createObjectURL(b); this.play(); }).catch(drop);
  }
  /** Also called by the click that the browser waits for. */
  play(): void { const s = this.sound; this.waiting = false; s?.play().catch((e: Error) => { if (this.sound === s && e.name === 'NotAllowedError') this.waiting = true; }); }
  mute(): void { this.muted = !this.muted; if (this.sound) this.sound.muted = this.muted; }
  end(): void { if (!this.film) return; const s = this.sound; this.film = this.sound = null; this.held = false; s?.pause(); if (s?.src.startsWith('blob:')) URL.revokeObjectURL(s.src); s?.removeAttribute('src'); }
  /** One picture further. The film waits for its sound and never moves the sound: our server cannot start a file in the middle. After a few seconds without any, it goes on by itself with written words. */
  step(dt: number, playing: boolean): void {
    const f = this.film, s = this.sound; if (!f || this.waiting || this.held) return;
    if (!playing || document.hidden) { if (s && !s.paused) s.pause(); return; }
    if (s?.paused && !s.ended) this.play();
    if (s && !s.ended && (!this.running || s.currentTime < this.t - 0.3)) { if ((this.patience += dt) < 4) return; this.sound = null; this.words = true; s.pause(); } else this.patience = 0;
    this.t += dt; if (this.sound && s && !s.ended) { const off = s.currentTime - this.t; this.t += off > 0.3 ? off : off * Math.min(1, dt * 3); }
    if (this.t >= f.seconds) { this.end(); this.over(); }
  }
  get said(): string { const l = this.film?.lines.find((q) => this.t >= q.from - 0.05 && this.t < q.to + 0.7); return l?.say ?? ''; }
}
