// The same bodies once more, with one of them moved by a little. Both runs go by the same laws. Among three bodies the little grows and grows,
// until the two runs have nothing in common: that is why nobody can say for long what three stars will do.
import type { Body, V3 } from '../types.ts';
import { World } from './world.ts';

const MOST = 40_000; // moments that are kept; then every second one goes

export class Twin {
  readonly ids: string[];
  readonly colors: string[];
  /** Years, then the places of all bodies in the first run, then in the second. */
  private data: Float64Array;
  private readonly wide: number;
  readonly world: World; // the second run
  readonly wide0: number; // the farthest two bodies are apart at the start, AU
  private queue: { t: number; at: Float64Array }[] = [];
  private every = 0;
  n = 0;

  /** `km`: how far the body `id` stands from its place in the first run. */
  readonly km: number;
  constructor(world: World, id: string, km: number, auKm: number) {
    this.km = km;
    this.world = new World(world.bodies.map((b) => ({ ...b, pos: [...b.pos] as V3, vel: [...b.vel] as V3 })), 60); this.world.gravity = world.gravity; this.world.fine = world.fine;
    const b = this.world.body(id); if (b) b.pos[0] += km / auKm;
    this.ids = world.bodies.map((q) => q.id); this.colors = world.bodies.map((q) => q.color); this.wide = 1 + 6 * this.ids.length; this.data = new Float64Array(this.wide * 512);
    this.wide0 = Math.max(...world.bodies.flatMap((a) => world.bodies.map((c) => Math.hypot(a.pos[0] - c.pos[0], a.pos[1] - c.pos[1], a.pos[2] - c.pos[2]))));
    this.note(world.t, world.bodies); this.run();
  }
  private get last(): number { return this.queue.length ? this.queue[this.queue.length - 1].t : this.n ? this.data[(this.n - 1) * this.wide] : -Infinity; }
  /** The first run is here now. What it shows a second time is known already. */
  note(t: number, bodies: Body[]): void {
    if (t <= this.last || t - this.last < this.every) return; const at = new Float64Array(3 * this.ids.length).fill(NaN);
    for (const b of bodies) { const i = this.ids.indexOf(b.id); if (i >= 0) at.set(b.pos, 3 * i); } this.queue.push({ t, at });
  }
  /** Lets the second run catch up, for so many milliseconds. */
  run(budget = Infinity): void {
    const began = performance.now(); let k = 0;
    for (; k < this.queue.length; k++) {
      const { t, at } = this.queue[k], left = budget - (performance.now() - began); if (left <= 0) break;
      this.world.advance(t - this.world.t, left); if (this.world.t < t * (1 - 1e-12)) break;
      if ((this.n + 1) * this.wide > this.data.length) { const more = new Float64Array(this.data.length * 2); more.set(this.data); this.data = more; }
      const o = this.n++ * this.wide, half = 3 * this.ids.length; this.data[o] = t; this.data.set(at, o + 1); this.data.fill(NaN, o + 1 + half, o + this.wide);
      for (const b of this.world.bodies) { const i = this.ids.indexOf(b.id); if (i >= 0) this.data.set(b.pos, o + 1 + half + 3 * i); }
      if (this.n >= MOST) this.thin();
    }
    this.queue.splice(0, k);
  }
  private thin(): void {
    const w = this.wide, n = this.n >> 1; for (let i = 0; i < n; i++) this.data.copyWithin(i * w, 2 * i * w, (2 * i + 1) * w);
    this.n = n; this.every = Math.max(this.every * 2, (1.9 * (this.data[(n - 1) * w] - this.data[0])) / n);
  }
  /** The last moment up to this time, or -1. */
  index(t: number): number { let a = -1, b = this.n; while (b - a > 1) { const m = (a + b) >> 1; if (this.data[m * this.wide] <= t * (1 + 1e-12)) a = m; else b = m; } return a; }
  time(i: number): number { return this.data[i * this.wide]; }
  /** Where a body was in the first run or in the second. It is not a number once the body is gone. */
  x(i: number, body: number, second: boolean, axis: number): number { return this.data[i * this.wide + 1 + (second ? 3 * this.ids.length : 0) + 3 * body + axis]; }
  /** How far the two runs are apart, AU: the body that is farthest from its place in the other run. */
  gap(i: number): number {
    let most = 0; for (let b = 0; b < this.ids.length; b++) { const d = Math.hypot(this.x(i, b, true, 0) - this.x(i, b, false, 0), this.x(i, b, true, 1) - this.x(i, b, false, 1), this.x(i, b, true, 2) - this.x(i, b, false, 2)); if (d > most) most = d; }
    return most;
  }
}
