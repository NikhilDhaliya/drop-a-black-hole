// The film of an experiment. While gravity works, the tape keeps the whole world a few times a second, so that one can go back, watch a moment
// again, or change something there and see how it goes then. Places on it are counted in seconds of watching, as in a film: a crash that was
// shown slowly has room, a year in which nothing happens has little.
// Between two moments that were kept the world is worked out again and then set onto the next one: a second look shows the same as the first.
import type { Body, LogLine, V3 } from './types.ts';
import type { Kept, World } from './physics/world.ts';

/** One moment. `rest` is what the page wants to have back besides the world. */
export interface Key<R> { f: number; t: number; changed: boolean; turn: number; world: Kept; rest: R } // turn: which change it was
export interface Mark { f: number; t: number; label: string; weight: number; own: boolean }
/** Whether a body is on the bar: its moons and any hole beside a planet, or everything that goes round the middle. A moon that is looked at after its planet has gone (`alone`) is there as well. */
export const onBar = (r: Row, near: string, alone = ''): boolean => (near ? r.id === near || r.parent === near || (r.kind === 'hole' && !Number.isNaN(r.near[2 * r.from])) : r.kind !== 'moon' || r.id === alone);
/** How far a body was from the middle (and from the planet beside it), least and most in each column. */
export interface Row { id: string; name: string; color: string; kind: Body['kind']; parent?: string; from: number; to: number; far: Float32Array; near: Float32Array }

const COLUMNS = 1600, STEP = 0.1; // seconds a column, at first
const GAP = 0.25, HAND = 0.1; // seconds between two moments that are kept; while a hand moves something
const KEYS = 1200, CRUMBS = 400_000; // more than this is thinned out
const apart = (a: V3, b: V3): number => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

export class Tape<R extends { pin: unknown }> {
  film = 0; // seconds: where the picture is
  end = 0; // how much has been filmed
  last = 0; // years at the end
  past = false; // the picture is not at the end
  speed = 1; // a second look, faster or slower than the first
  version = 0; // counts up when something new is on it
  keys: Key<R>[] = [];
  marks: Mark[] = [];
  lines: LogLine[] = [];
  rows = new Map<string, Row>();
  columns = 0;
  step = STEP;
  private readonly f0 = new Float64Array(COLUMNS);
  private readonly t0 = new Float64Array(COLUMNS);
  private gap = GAP;
  private dirty = false;
  private told = new WeakSet<LogLine>();
  private want: number | null = null;
  private hand = { label: '', f: -9 }; // the last thing the visitor did
  private turn = 0; private touched = -9; // changes are counted; a dial that is turned is one
  private at = -1; // the key the picture comes from
  private readonly save: () => R;
  constructor(save: () => R) { this.save = save; }

  start(): void {
    this.film = this.end = this.last = 0; this.past = false; this.speed = 1; this.keys = []; this.marks = []; this.lines = []; this.rows.clear(); this.columns = 0; this.step = STEP; this.gap = GAP; this.dirty = true;
    this.told = new WeakSet(); this.want = null; this.at = -1; this.hand = { label: '', f: -9 }; this.turn = 0; this.touched = -9; this.version++;
  }
  /** The visitor has changed something. The same change again within two seconds is one change. */
  touch(label = ''): void {
    const again = !!label && this.hand.label === label && this.film - this.hand.f < 2; if (!again && this.film - this.touched > (label ? 0 : 0.2)) this.turn++;
    this.dirty = true; this.touched = this.film; if (!label || this.film < 0.05) return; this.hand = { label, f: this.film }; if (again) return;
    this.marks.push({ f: this.film, t: this.last, label, weight: 2.5, own: true }); this.version++;
  }

  // ---------------------------------------------------------------- filming
  /** One more picture, `dt` seconds after the last. `middle` is where distances are counted from, `near` a planet whose surroundings matter. */
  add(dt: number, world: World, log: LogLine[], middle: V3 | null, near = ''): void {
    this.film = this.end += dt; this.last = world.t;
    for (const l of log) if (!this.told.has(l)) {
      this.told.add(l); l.t ??= world.t; this.lines.push(l);
      if (l.mark && this.film > 0.05) { this.marks.push({ f: this.film, t: l.t, label: l.mark, weight: l.weight ?? 1, own: false }); this.version++; }
    }
    this.measure(world, middle, near);
    const n = this.keys.length, k = this.keys[n - 1], rest = this.save();
    if (this.dirty) {
      // while a dial is turned every picture is a change: keep ten a second, and always the newest
      const again = k?.changed && (k.f === this.film || (n > 1 && this.keys[n - 2].changed && this.film - this.keys[n - 2].f < HAND)); if (again) this.keys.pop();
      this.keep(world, rest, true); this.dirty = false; this.version++;
    } else if (!k || this.film - k.f >= (rest.pin ? Math.min(HAND, this.gap) : this.gap)) this.keep(world, rest, false);
  }
  private keep(world: World, rest: R, changed: boolean): void {
    this.keys.push({ f: this.film, t: world.t, changed, turn: this.turn, world: world.keep(), rest });
    if (this.keys.length > KEYS || this.keys.reduce((s, k) => s + k.world.n, 0) > CRUMBS) this.thin();
  }
  /** Every second moment goes. A change stays, unless it is a step in the middle of one that went on for a while. */
  private thin(): void {
    const all = this.keys, was = all.length; let odd = false;
    this.keys = all.filter((k, i) => { if (i === 0 || i === was - 1) return true; const part = (o: Key<R>): boolean => o.changed && o.turn === k.turn; if (k.changed && !(part(all[i - 1]) && part(all[i + 1]))) return true; odd = !odd; return !odd; });
    this.gap = Math.min(4, this.gap * 2);
  }
  private measure(world: World, middle: V3 | null, near: string): void {
    let i = Math.floor(this.film / this.step); while (i >= COLUMNS) { this.halve(); i = Math.floor(this.film / this.step); }
    while (this.columns <= i) { const c = this.columns++; this.f0[c] = this.film; this.t0[c] = world.t; this.version++; }
    const p = near ? world.body(near) : undefined;
    for (const b of world.bodies) {
      let r = this.rows.get(b.id);
      if (!r) this.rows.set(b.id, (r = { id: b.id, name: b.name, color: b.color, kind: b.kind, parent: b.parent, from: i, to: i, far: new Float32Array(2 * COLUMNS).fill(NaN), near: new Float32Array(2 * COLUMNS).fill(NaN) }));
      r.name = b.name; r.color = b.color; r.kind = b.kind;
      const host = b.parent ? world.body(b.parent) : p === b ? undefined : p;
      for (let c = i - r.to > 2 ? i : r.to; c <= i; c++) { this.put(r.far, c, middle ? apart(b.pos, middle) : NaN); this.put(r.near, c, host ? apart(b.pos, host.pos) : NaN); }
      r.to = i;
    }
  }
  private put(a: Float32Array, c: number, v: number): void { if (!(a[2 * c] <= v)) a[2 * c] = v; if (!(a[2 * c + 1] >= v)) a[2 * c + 1] = v; }
  private halve(): void {
    const n = Math.ceil(this.columns / 2);
    for (let c = 0; c < n; c++) { this.f0[c] = this.f0[2 * c]; this.t0[c] = this.t0[2 * c]; }
    for (const r of this.rows.values()) {
      for (const a of [r.far, r.near]) {
        for (let c = 0; c < n; c++) { const lo = a[4 * c], lo2 = a[4 * c + 2], hi = a[4 * c + 1], hi2 = a[4 * c + 3]; a[2 * c] = lo2 < lo || Number.isNaN(lo) ? lo2 : lo; a[2 * c + 1] = hi2 > hi || Number.isNaN(hi) ? hi2 : hi; }
        a.fill(NaN, 2 * n);
      }
      r.from >>= 1; r.to >>= 1;
    }
    this.columns = n; this.step *= 2; this.version++;
  }

  // ---------------------------------------------------------------- going back
  /** Years at a place on the film, and the other way round. */
  yearsAt(f: number): number {
    if (f >= this.end || !this.columns) return this.last; let c = Math.min(this.columns - 1, Math.floor(f / this.step)); while (c > 0 && this.f0[c] > f) c--;
    const f1 = c + 1 < this.columns ? this.f0[c + 1] : this.end, t1 = c + 1 < this.columns ? this.t0[c + 1] : this.last, w = f1 - this.f0[c];
    return this.t0[c] + (t1 - this.t0[c]) * (w > 0 ? Math.min(1, Math.max(0, (f - this.f0[c]) / w)) : 1);
  }
  filmAt(years: number): number {
    if (years >= this.last) return this.end; let a = 0, b = this.end; for (let i = 0; i < 50; i++) { const m = (a + b) / 2; if (this.yearsAt(m) < years) a = m; else b = m; }
    return b;
  }
  /** Go to a place on the film. The next `aim` takes the picture there. */
  seek(f: number, world: World): void {
    if (!this.keys.length) return;
    if (!this.past) { const k = this.keys[this.keys.length - 1]; if (k.f === this.film) { if (k.changed) k.rest = this.save(); else this.keys.pop(); } if (k.f !== this.film || !k.changed || this.dirty) this.keep(world, this.save(), this.dirty); this.dirty = false; this.past = true; this.at = -1; this.speed = 1; }
    this.want = Math.min(this.end, Math.max(0, f));
  }
  /** Whether the world has got to the place on the film. It never goes past the next moment that was kept, and just before time was made to run faster the years that are read off the columns lie beyond that. */
  there(t: number): boolean { return t >= Math.min(this.keys[this.at + 1]?.t ?? Infinity, this.yearsAt(this.film)) - 1e-9 * Math.abs(this.last); }
  /** What to do for the next picture: which moment to put back, if any, and how many years to work out from there. `t` is where the world is. */
  aim(dt: number, playing: boolean, t: number): { key: Key<R> | null; next: Key<R> | null; jump: boolean; years: number; live: boolean } {
    const jump = this.want !== null; let f = this.want ?? this.film; const slow = 1e-9 * Math.abs(this.last);
    if (!jump && playing && this.there(t)) f += dt * this.speed; // only on when the world has got there
    this.want = null; f = Math.min(this.end, f); this.film = f;
    if (f >= this.end && (jump || playing)) { const key = this.keys[this.keys.length - 1]; this.past = false; this.at = -1; return { key, next: null, jump, years: 0, live: true }; }
    let k = this.keys.length - 1; while (k > 0 && this.keys[k].f > f + 1e-9) k--;
    const key = this.keys[k], next = this.keys[k + 1] ?? null, to = Math.min(next?.t ?? Infinity, Math.max(key.t, this.yearsAt(f)));
    const load = k !== this.at || to < t - slow; this.at = k;
    return { key: load ? key : null, next, jump: jump && load, years: Math.max(0, to - (load ? key.t : t)), live: false };
  }
  /** The moment that the picture comes from. */
  get now(): Key<R> | undefined { return this.keys[this.at]; }
  /** The last moments up to here, oldest first. */
  before(most: number): Key<R>[] { const to = this.past ? this.at + 1 : this.keys.length; return this.keys.slice(Math.max(0, to - most), to); }
  /** What the log said by now. */
  logAt(t: number): LogLine[] { return this.lines.filter((l) => (l.t ?? 0) <= t).slice(-60); }

  /** Something is changed here: what came after will not come. */
  cut(t: number): void {
    const f = this.film; this.keys = this.keys.filter((k) => k.f <= f + 1e-9); this.marks = this.marks.filter((m) => m.f <= f && m.t <= t); this.lines = this.lines.filter((l) => (l.t ?? 0) <= t);
    this.columns = Math.min(this.columns, Math.floor(f / this.step) + 1); while (this.columns > 1 && this.f0[this.columns - 1] > f) this.columns--;
    for (const [id, r] of this.rows) { if (r.from >= this.columns) { this.rows.delete(id); continue; } r.far.fill(NaN, 2 * this.columns); r.near.fill(NaN, 2 * this.columns); r.to = Math.min(r.to, this.columns - 1); }
    this.end = f; this.last = t; this.past = false; this.speed = 1; this.at = -1; this.want = null; this.hand = { label: '', f: -9 }; this.touched = -9; this.version++;
  }
}

/** The way between two moments, from places and speeds (a cubic): eight points for each, for drawing paths. */
export function* between(a: Kept, b: Kept, parts = 8): Generator<Body[]> {
  const T = b.t - a.t, was = new Map(a.bodies.map((q) => [q.id, q])); if (!(T > 0)) { yield b.bodies; return; }
  for (let i = 1; i <= parts; i++) {
    const s = i / parts, s2 = s * s, s3 = s2 * s, p0 = 2 * s3 - 3 * s2 + 1, m0 = (s3 - 2 * s2 + s) * T, p1 = 3 * s2 - 2 * s3, m1 = (s3 - s2) * T;
    yield b.bodies.map((q) => { const o = was.get(q.id); return o ? { ...q, pos: [0, 1, 2].map((k) => p0 * o.pos[k] + m0 * o.vel[k] + p1 * q.pos[k] + m1 * q.vel[k]) as V3 } : q; });
  }
}
