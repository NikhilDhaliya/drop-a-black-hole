// Runs one show at a time: its time, its dials, its sound.
import type { Params } from '../physics/experiments';
import type { Stage } from '../stage';
import type { ShowModel } from '../types';
import { SHOWS, TRIAL } from './index';
import type { Show, ShowRun } from './show';

export class Host {
  show: Show | null = null;
  run: ShowRun | null = null;
  at = 0;
  params: Params = {};
  speed = 1;
  busy = false;
  private ticket = 0;
  private context: AudioContext | null = null;
  private sounding: AudioBufferSourceNode | null = null;

  constructor(private readonly stage: Stage, private readonly big: boolean) {}

  /** What a show starts with: its dials, and the first of its real cases. */
  static defaults(s: Show): Params { return { ...Object.fromEntries(s.needs.map((n) => [n.id, n.value])), ...(s.presets?.[0]?.set ?? {}) }; }

  /** Open a show. The old picture stays until the new one is ready. */
  async open(id: string, given: Params = {}): Promise<boolean> {
    const show = [...SHOWS, ...TRIAL].find((s) => s.id === id); if (!show) return false;
    const mine = ++this.ticket; this.busy = true;
    const params = { ...Host.defaults(show), ...given };
    let run: ShowRun;
    try { await document.fonts?.load('500 26px DINish').catch(() => undefined); /* names in a picture are painted once: their letters must be there by then */ run = await show.open(params, this.big); } finally { if (mine === this.ticket) this.busy = false; }
    if (mine !== this.ticket) { run.dispose(); return false; } // the visitor went elsewhere meanwhile
    this.end(); this.show = show; this.run = run; this.params = params; this.at = 0;
    this.stage.openShow(run); return true;
  }
  close(): void { this.ticket++; this.busy = false; this.end(); }
  private end(): void { this.hush(); if (!this.run) return; this.stage.closeShow(); this.run.dispose(); this.run = null; this.show = null; }

  /** Move dials. Only the last of many quick moves is carried out in full. */
  private next: Params | null = null; private working = false;
  async set(p: Params): Promise<void> {
    if (!this.run) return; this.params = { ...this.params, ...p }; this.next = this.params; if (this.working) return;
    this.working = true;
    try { while (this.next && this.run) { const n = this.next; this.next = null; await this.run.set(n); } } finally { this.working = false; }
  }
  /** What the clock of the event says now, for a film of it. */
  get clock(): string { return this.run?.words(this.at).clock ?? ''; }
  seek(at: number): void { this.at = Math.min(1, Math.max(0, at)); }

  tick(dt: number, playing: boolean): void {
    const r = this.run; if (!r) return;
    if (playing) this.at = Math.min(1, this.at + (dt * this.speed * (r.hurry?.(this.at) ?? 1)) / r.seconds);
    // Whatever goes wrong inside a show ends the show, never the page.
    try { this.stage.drawShow(r, this.at, dt); } catch (e) { console.error('A show stopped:', e); this.close(); }
  }

  hear(): void {
    const h = this.run?.hear; if (!h) return; if (this.sounding) return this.hush();
    const c = (this.context ??= new AudioContext()); void c.resume(); const s = h.sound();
    const buffer = c.createBuffer(1, s.data.length, s.rate); buffer.copyToChannel(s.data as Float32Array<ArrayBuffer>, 0);
    const node = c.createBufferSource(); node.buffer = buffer; node.connect(c.destination); node.onended = () => { if (this.sounding === node) this.sounding = null; }; node.start(); this.sounding = node;
  }
  private hush(): void { const s = this.sounding; this.sounding = null; try { s?.stop(); } catch { /* it had ended */ } }

  model(): ShowModel | null {
    const r = this.run, s = this.show; if (!r || !s) return null;
    return { id: s.id, title: r.title ?? s.title, at: this.at, stages: r.stages, run: r, needs: s.needs, presets: s.presets ?? [], params: this.params, speed: this.speed, hear: r.hear ? { ...r.hear, on: !!this.sounding } : null, ...r.words(this.at), log: r.events(this.at) };
  }
}
