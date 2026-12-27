import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { GM, SUN_R, type Blast, type Death, type Body, type Debris, type Frame, type Seen, type Spot, type StarState, type V3 } from './types';
import type { View } from './director';
import type { Guide } from './films/film';
import { starColor } from './physics/star';
import type { Twin } from './physics/twin';
import { ZoneView } from './scene/zone';
import { PARTS } from './physics/belt';
import type { Zone } from './physics/life';
import type { Smear } from './physics/smear';
import { StarView } from './scene/star';
import { BlastView } from './scene/blast';
import { HoleView } from './scene/hole';
import { SpinView } from './scene/kerr';
import { GALACTIC_CENTRE, Sky } from './scene/sky';
import { FARTHEST, LY, Outside } from './scene/outside';
import { PlanetView, type Weather } from './scene/planets';
import { DebrisView, Trail, hideUniform } from './scene/trails';
import type { Swarm } from './scene/swarm';
import type { Look, Ringlets } from './scene/ringlets';
import type { ShowRun } from './shows/show';
import type { Torn } from './physics/torn';
import type { Wreck } from './scene/wreck';

const scene3 = (p: V3, out = new THREE.Vector3()): THREE.Vector3 => out.set(p[0], p[2], -p[1]);
const MOON_R = 1737.4 / 149_597_870.7;
const smooth = (a: number, b: number, x: number): number => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
export const isSun = (b: Body): boolean => b.kind === 'star' || b.kind === 'whitedwarf' || b.kind === 'neutron';

export interface Scene {
  bodies: Body[];
  states: Map<string, StarState>; // for every star and remnant
  blast: { b: Blast; at: V3; leaves: Death['leaves'] } | null;
  debris: Debris | null;
  /** 'orbits' draws each body's ellipse, 'paths' where it has really been. */
  lines: 'orbits' | 'paths';
  /** 0 to 1: time runs so fast that an orbit is a full even line. */
  blur: number;
  /** Bodies that go round too fast for an eye to follow (physics/smear.ts): drawn as an arc, or a whole ring. */
  smears: ReadonlyMap<string, Smear>;
  gravity: number;
  years: number; // how much world time passed since the last frame
  turn: number; // how fast stars turn on the screen, radians a second
  /** The planets as they were before the visitor changed something, relative to their star, and where that star is now. */
  old: { star: Body; bodies: Body[]; at: V3 } | null;
  anchor: V3 | null; // what the camera turns round when it looks at nothing in particular; without it, the centre of mass
  zone: { z: Zone; at: V3; up: V3 } | null; // where water can stay liquid, round this star, and the axis its planets go round
  twin?: { run: Twin; at: number; turn?: number } | null; // a second run of the same bodies, and the moment of it that belongs to this picture; turn: how far round the lines reach back, for bodies that follow each other on one circle
  belt?: { day: number; changed: boolean; t: number; horizon: (m: number) => number } | null; // the asteroids: years from the day of the list to the start of the experiment (or to now), and years since then
  run?: { t: number; horizon: (m: number) => number } | null; // an experiment is running: years since it began, and how wide a hole is
  torn?: Torn | null; // the small black hole goes through Earth: which moment of it, where, and from which side
  note: { id: string; text: string; from?: string } | null; // said next to a body in place of its name, with a line from the body it is measured from
}

/** Where every body has been, sampled together so that paths can be drawn relative to any of them. */
export class History {
  static readonly N = 1200;
  private readonly at = new Map<string, Float64Array>();
  /** Where the body stood that the view turns with, as an angle round the star. */
  readonly angle = new Float64Array(History.N);
  turn: string | null = null;
  head = 0;
  count = 0;
  clear(): void { this.at.clear(); this.head = 0; this.count = 0; }
  static angleOf(bodies: Body[], id: string): number {
    const b = bodies.find((q) => q.id === id); const c = bodies.reduce((p, q) => (q.m > p.m ? q : p), bodies[0]);
    return b && c && b !== c ? Math.atan2(b.pos[1] - c.pos[1], b.pos[0] - c.pos[0]) : 0;
  }
  add(bodies: Body[]): void {
    this.head = (this.head + 1) % History.N;
    if (this.turn) this.angle[this.head] = History.angleOf(bodies, this.turn);
    this.count = Math.min(History.N, this.count + 1);
    for (const a of this.at.values()) a[this.head * 3] = NaN;
    for (const b of bodies) {
      let a = this.at.get(b.id);
      if (!a) this.at.set(b.id, (a = new Float64Array(History.N * 3).fill(NaN)));
      a[this.head * 3] = b.pos[0]; a[this.head * 3 + 1] = b.pos[1]; a[this.head * 3 + 2] = b.pos[2];
    }
  }
  /** Forget where a body has been: it was moved by hand. */
  forget(id: string): void { this.at.delete(id); }
  of(id: string): Float64Array | undefined { return this.at.get(id); }
  ids(): IterableIterator<string> { return this.at.keys(); }
}

const MIDDLE = new Float64Array(History.N * 3); // the common middle of a system of stars, which stands still
export class Stage {
  readonly renderer: THREE.WebGLRenderer;
  readonly camera = new THREE.PerspectiveCamera(42, 1, 0.004, 1e13);
  readonly history = new History();
  private readonly scene = new THREE.Scene();
  private readonly zone = new ZoneView();
  private kept: { yaw: number; pitch: number; dist: number; want: number } | null = null; // the camera of the place, while a show runs
  private showing: ShowRun | null = null;
  private byHand = false; // the visitor has taken the camera of the show
  private readonly composer: EffectComposer;
  private readonly bloom: UnrealBloomPass;
  readonly sky: Sky;
  /** The galaxy around the place we are at. */
  readonly outside: Outside;
  private readonly blast: BlastView;
  private readonly debris: DebrisView;
  private readonly suns = new Map<string, StarView>();
  private readonly holes = new Map<string, HoleView | SpinView>();
  private readonly planets = new Map<string, PlanetView>();
  private readonly trails = new Map<string, Trail>();
  private readonly labels = new Map<string, HTMLSpanElement>();
  private readonly weather = new Map<string, Weather>();
  private width = 1;
  private height = 1;
  private dpr = 1;
  private time = 0;

  // The camera turns round a body. All positions are true, in AU; the scene itself is always centred on the camera.
  focus = 'sun';
  yaw = 0.6;
  pitch = 0.16;
  dist = 0.03;
  want = 0.03;
  private vyaw = 0;
  private vpitch = 0;
  private held = false;
  private from: V3 = [0, 0, 0];
  private slide = 1; // how far a flight to another body has come, 0 to 1
  private set = 0; // the distance the flight started from
  private lasts = 1.5; // seconds
  private wreck: Wreck | null = null; private wreckAsked = false; private globe: { since: number; turn: THREE.Quaternion } | null = null;
  /** Is there a calculated picture for this minute? */
  hasWreck(minutes: number): boolean { const w = this.wreck; return !!w && minutes >= w.from && minutes <= w.to; }
  /** How much of the picture is the calculated one: all of it, and in its last half hour less and less. */
  private wreckPart(minutes: number): number { return this.hasWreck(minutes) ? 1 - smooth(this.wreck!.to - 32, this.wreck!.to, minutes) : 0; }
  /** Get the calculated Earth ready before it is needed. Without it, or if it cannot be had, the simple dots are drawn. */
  readyWreck(): void {
    if (this.wreckAsked) return; this.wreckAsked = true;
    import('./scene/wreck').then(({ Wreck }) => Wreck.load(this.big)).then((w) => { w.group.visible = false; this.scene.add(w.group); return w.warm(this.renderer, this.scene, this.camera).then(() => { this.wreck = w; }, (e) => { this.scene.remove(w.group); w.dispose(); throw e; }); }).catch((e) => { this.wreckAsked = false; console.warn('No torn Earth:', e); });
  }
  private beltAsked = false;
  /** Get the asteroids and the pieces of Saturn's ring: once the page stands, so that nobody waits for them. `begun`: they are there, and may have to begin at once because an experiment runs already. */
  readyBelt(begun: (w: Swarm | Ringlets) => void): void {
    if (this.beltAsked) return; this.beltAsked = true;
    import('./scene/ringlets').then(({ Ringlets }) => { const w = new Ringlets(this.renderer, this.big ? 1 << 18 : 1 << 16); this.scene.add(w.points); this.ring = w; begun(w); }).catch((e) => console.warn('No pieces of the ring:', e));
    if (!this.renderer.extensions.has('EXT_color_buffer_float')) return;
    import('./scene/swarm').then(({ Swarm }) => { const save = (navigator as { connection?: { saveData?: boolean } }).connection?.saveData, w = new Swarm(this.renderer, save ? 1 : this.big ? 8 : 4, save ? 1 : this.big ? PARTS : 4); this.scene.add(w.mesh); this.swarm = w; begun(w); }).catch((e) => console.warn('No asteroids:', e));
  }
  private focusAt: V3 = [0, 0, 0];
  private camAt: V3 = [0, 0, 0];
  /** CSS pixels the middle of the picture is moved up, to sit clear of the controls below it. */
  raise = 0;
  /** CSS pixels the middle of the picture moves to the left, to stay clear of an open panel. */
  aside = 0; private beside = 0;
  private lift = 0;
  private lean: number | null = null; // the pitch the camera is easing to
  private swing: number | null = null; // the yaw it is easing to
  private lastAngle = 0;
  private readonly spun = new Map<string, number>();
  /** The view turns with this body, so that it seems to stand still. */
  get turnWith(): string | null { return this.history.turn; }
  set turnWith(id: string | null) { this.history.turn = id; this.lastAngle = NaN; }
  /** Called when the visitor zooms by hand. */
  onZoom: () => void = () => undefined;
  /** Where an event's own camera stands now (src/director.ts). Whoever zooms or picks something takes over; turning only turns it. */
  /** In a film only these have a name and a path. */
  cast: ReadonlySet<string> | null = null;
  view: View | null = null; turned = false; onTake: () => void = () => undefined;
  /** The visitor has the camera again, from where it is. */
  private take(): void { if (!this.view) return; this.view = null; this.from = [...this.focusAt]; this.slide = 0; this.set = this.dist; this.long = false; this.onTake(); }
  onPick: (id: string) => void = () => undefined;
  /** Moving bodies by hand: may this one be moved; it is taken (returns the body it is measured from); it is here now; it is let go. */
  canGrab: (id: string) => boolean = () => false;
  onGrab: (id: string) => Body | undefined = () => undefined;
  onDrag: (id: string, to: V3) => void = () => undefined;
  onDrop: (id: string, hand: { au: V3; px: number } | null) => void = () => undefined;
  private grab: { id: string; by: Body | undefined; view: V3 | null; at: V3; off: V3; x: number; y: number } | null = null;
  private screen: { id: string; x: number; y: number; r: number }[] = [];
  /** The asteroids: only in our own solar system, and only on a graphics card that can work them out. */
  swarm: Swarm | null = null;
  /** The pieces of Saturn's ring. */
  ring: Ringlets | null = null; private saturn: Look | null = null;
  /** All that is worked out on the graphics chip and has to know where the heavy bodies went. */
  /** Is something at `x`, `wide` AU to each side, in the picture or close to it? */
  private inside(x: V3, wide: number, k: number): boolean {
    const c = this.camera, [a, b, d] = [0, 1, 2].map((i) => (x[i] - this.camAt[i]) * k), p = new THREE.Vector3(a, d, -b).applyQuaternion(c.quaternion.clone().invert()), w = wide * k, t = Math.tan((c.fov * Math.PI) / 360) * 1.1 * Math.max(0, -p.z);
    return p.length() < w || (p.z < 0 && Math.abs(p.x) < t * c.aspect + w && Math.abs(p.y) < t + w);
  }
  get dust(): (Swarm | Ringlets)[] { return [this.swarm, this.ring].filter((w) => w !== null); }
  /** The line along which a held body would fly: x, y, z in AU, seen from `from`. */
  aim: { points: Float64Array; n: number; from: string; sure: boolean } | null = null; private readonly aimed = new Trail(240, '#ffffff');
  private readonly swept: { t: number; x: number; y: number; at: V3 }[] = []; // where the hand was in the last moments
  /** How the hand moves right now: AU and pixels a second. Null when it rests. */
  hand(): { au: V3; px: number } | null {
    const now = performance.now(), q = this.swept; while (q.length && now - q[0].t > 130) q.shift(); const a = q[0], b = q[q.length - 1]; if (!this.grab || !b || now - b.t > 70 || b.t - a.t < 24) return null;
    const s = (b.t - a.t) / 1000; return { au: [0, 1, 2].map((i) => (b.at[i] - a.at[i]) / s) as V3, px: Math.hypot(b.x - a.x, b.y - a.y) / s };
  }

  constructor(readonly canvas: HTMLCanvasElement, private readonly labelBox: HTMLElement, readonly big: boolean, blocked: (e: Event) => boolean) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false });
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1;
    const target = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: big ? 4 : 0 });
    this.composer = new EffectComposer(this.renderer, target);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.42, 0.62, 1);
    this.composer.addPass(this.bloom);
    this.composer.addPass(new OutputPass());
    this.sky = new Sky(big);
    this.outside = new Outside(this.scene, this.labelBox, big);
    this.blast = new BlastView(big);
    this.debris = new DebrisView(big ? 6000 : 2500);
    this.aimed.mesh.renderOrder = 7; this.aimed.mesh.visible = false; this.scene.add(this.sky.group, this.blast.group, this.debris.points, this.zone.mesh, this.aimed.mesh);
    this.hands(blocked);
    this.resize();
    addEventListener('resize', () => this.resize());
  }

  /** How much of the full sharpness is drawn: less on a graphics card that cannot keep up. A picture that comes late is worse than one with fewer points. */
  private share = 1;
  private readonly beat = { ms: 0, n: 0, late: 0, calm: 0, was: 0, before: 1, scene: '', up: false, stop: false };
  /** Called with the time since the last picture, before the next one is drawn. */
  keepUp(ms: number, scene: string): void {
    const q = this.beat; if (scene !== q.scene) Object.assign(q, { ms: 0, n: 0, late: 0, calm: 0, was: 0, scene, up: false, stop: false });
    if (ms > 400 || document.hidden) { q.ms = q.n = 0; return; } // a pause, or something was being worked out
    q.ms += ms; q.n++; if (q.ms < 1500) return; const mean = q.ms / q.n, least = this.big ? 0.6 : 0.5; q.ms = q.n = 0;
    const to = (share: number): void => { q.before = this.share; q.was = mean; q.late = q.calm = 0; this.share = share; this.resize(); };
    if (q.was && mean > q.was * 0.93 && this.share < q.before) { q.stop = true; q.was = 0; this.share = q.before; this.resize(); return; } // fewer points did not help: it is not the drawing that takes so long
    if (mean > 21 && ((this.swarm?.mesh.visible && this.swarm.fewer()) || this.ring?.fewer())) { q.was = 0; return; } // first fewer asteroids or pieces of the ring, then a less sharp picture
    q.was = 0; if (mean > 28) { q.calm = 0; if (++q.late >= 2 && !q.stop && this.share > least) to(Math.max(least, this.share * Math.min(0.85, Math.max(0.65, 20 / mean)))); }
    else { q.late = 0; if (mean > 18 || this.share >= 1) q.calm = 0; else if (++q.calm >= 5 && !q.up) { q.up = true; to(Math.min(1, this.share * 1.25)); q.was = 0; } } // room again: once in each scene, or it would go up and down for ever
  }
  private resize(): void {
    this.width = innerWidth; this.height = innerHeight;
    this.dpr = Math.min(devicePixelRatio || 1, this.big ? 1.5 : 1.75) * this.share;
    this.renderer.setPixelRatio(this.dpr); this.renderer.setSize(this.width, this.height, false);
    this.composer.setPixelRatio(this.dpr); this.composer.setSize(this.width, this.height);
    this.bloom.setSize(this.width * this.dpr * 0.5, this.height * this.dpr * 0.5);
    this.camera.aspect = this.width / this.height;
    // A phone held upright gets a wider view, so that the same things fit across.
    this.camera.fov = this.wide(); this.zoomed = 1;
    this.camera.updateProjectionMatrix();
  }

  private hands(blocked: (e: Event) => boolean): void {
    const down = new Map<number, { x: number; y: number }>();
    let moved = 0; let pinch = 0;
    const c = this.canvas; let take: string | null = null;
    /** A small enough body under the pointer that can be moved. */
    const under = (e: PointerEvent): string | null => {
      const more = e.pointerType === 'mouse' ? 16 : 24;
      const hit = this.screen.filter((s) => s.r < 60).map((s) => ({ id: s.id, d: Math.hypot(s.x - e.clientX, s.y - e.clientY) - s.r })).filter((s) => s.d < more && this.canGrab(s.id)).sort((a, b) => a.d - b.d)[0];
      return hit?.id ?? null;
    };
    const drag = (e: PointerEvent, dy: number): void => {
      const g = this.grab!; g.x = e.clientX; g.y = e.clientY;
      if (e.shiftKey) { const far = Math.hypot(...[0, 1, 2].map((i) => g.at[i] - this.camAt[i])); g.at[2] -= (dy * 2 * Math.tan((this.camera.fov * Math.PI) / 360) * far) / this.height; this.onDrag(g.id, g.at); const p = this.beneath(e.clientX, e.clientY, g.at); if (p) g.off = [0, 1, 2].map((i) => g.at[i] - p[i]) as V3; return; }
      const p = this.beneath(e.clientX, e.clientY, g.at); if (!p) return;
      g.at = [0, 1, 2].map((i) => p[i] + g.off[i]) as V3; this.swept.push({ t: performance.now(), x: e.clientX, y: e.clientY, at: [...g.at] }); this.onDrag(g.id, g.at);
    };
    const drop = (): void => { const g = this.grab; if (!g) return; const how = this.hand(); this.grab = null; this.swept.length = 0; this.aim = null; if (g.view) { this.from = [...this.focusAt]; this.slide = 0; this.set = this.dist; } this.onDrop(g.id, how); };
    c.addEventListener('pointerdown', (e) => { if (blocked(e)) return; take = down.size ? null : under(e); if (down.size) drop(); c.setPointerCapture(e.pointerId); down.set(e.pointerId, { x: e.clientX, y: e.clientY }); moved = 0; this.held = true; this.vyaw = this.vpitch = 0; pinch = 0; });
    c.addEventListener('dblclick', (e) => { if (!blocked(e)) { this.take(); this.want *= 0.5; this.byHand = true; this.onZoom(); } });
    c.addEventListener('pointermove', (e) => {
      const p = down.get(e.pointerId); if (!p) { if (e.pointerType === 'mouse') c.style.cursor = !blocked(e) && under(e) ? 'move' : ''; return; }
      const dx = e.clientX - p.x; const dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY; moved += Math.abs(dx) + Math.abs(dy);
      if (take && !this.grab && moved > 5) {
        const at = this.placeOf(take); const from = at && this.beneath(e.clientX - dx, e.clientY - dy, at); const id = take; take = null;
        if (at && from) { const by = this.onGrab(id); if (this.slide >= 1) this.want = this.dist; this.lean = this.swing = null; /* the camera stands still under the hand; a flight waits */ this.grab = { id, by, x: e.clientX, y: e.clientY, at, off: [0, 1, 2].map((i) => at[i] - from[i]) as V3, view: this.focus === id && by ? [0, 1, 2].map((i) => this.focusAt[i] - by.pos[i]) as V3 : null }; }
      }
      if (this.grab) return drag(e, dy);
      if (take) return; // it may become a move: do not turn the view meanwhile
      if (down.size === 1) { const k = 0.0042; if (moved > 6) { this.lean = this.swing = null; this.byHand = this.turned = true; } { const z = this.stand ? this.camera.fov / 60 : 1, q = this.stand ? -1 : 1; this.yaw -= dx * k * z * q; this.pitch += dy * k * z; this.vyaw = -dx * k * z * q; this.vpitch = dy * k * z; } }
      else if (down.size === 2) { const [a, b] = [...down.values()]; const d = Math.hypot(a.x - b.x, a.y - b.y); if (pinch) { this.take(); this.want *= pinch / d; this.byHand = true; this.onZoom(); } pinch = d; }
    });
    const up = (e: PointerEvent): void => {
      if (!down.delete(e.pointerId)) return; pinch = 0; take = null; drop(); if (down.size) return; this.held = false;
      if (moved < 6) { const hit = this.screen.map((s) => ({ id: s.id, d: Math.hypot(s.x - e.clientX, s.y - e.clientY) - s.r })).filter((s) => s.d < 16).sort((a, b) => a.d - b.d)[0]; if (hit) this.onPick(hit.id); }
    };
    c.addEventListener('pointerup', up); c.addEventListener('pointercancel', up);
    c.addEventListener('wheel', (e) => { e.preventDefault(); this.take(); this.want *= Math.exp(Math.max(-60, Math.min(60, e.deltaY)) * 0.0024 * (this.want > 2e4 ? (this.want > 1500 * LY && this.want < 14_000 * LY ? 6 : 2.4) : 1) * (e.deltaMode ? 16 : 1)); this.byHand = true; this.onZoom(); }, { passive: false });
  }

  private bodiesNow: Body[] = [];
  private placeOf(id: string): V3 | null { const b = this.bodiesNow.find((q) => q.id === id); return b ? [...b.pos] : null; }
  /** The point under the pointer on the level plane through `at`; seen from the side, on the plane that faces us. */
  private beneath(x: number, y: number, at: V3): V3 | null {
    const t = Math.tan((this.camera.fov * Math.PI) / 360); const q = this.camera.quaternion;
    const d = new THREE.Vector3(((x / this.width) * 2 - 1) * t * this.camera.aspect, (1 - (y / this.height) * 2) * t, -1).applyQuaternion(q); const look = new THREE.Vector3(0, 0, -1).applyQuaternion(q);
    const ray: V3 = [d.x, -d.z, d.y]; const n: V3 = Math.abs(Math.sin(this.pitch)) > 0.2 ? [0, 0, 1] : [look.x, -look.z, look.y]; const dot = (a: V3, b: V3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
    const s = dot([0, 1, 2].map((i) => at[i] - this.camAt[i]) as V3, n) / dot(ray, n); if (!(s > 0) || s > this.dist * 12) return null;
    return [0, 1, 2].map((i) => this.camAt[i] + ray[i] * s) as V3;
  }

  /** A show takes the picture over: nothing else is drawn, and the camera is its own. */
  openShow(run: ShowRun): void {
    this.closeShow(); this.kept = { yaw: this.yaw, pitch: this.pitch, dist: this.dist, want: this.want }; this.showing = run; this.byHand = false; this.lean = this.swing = null; this.vyaw = this.vpitch = 0;
    const c = run.camera(0); this.dist = this.want = c.dist; if (c.pitch !== undefined) this.pitch = c.pitch; if (c.yaw !== undefined) this.yaw = c.yaw; this.kept0 = { yaw: this.yaw, pitch: this.pitch }; this.guided = -1;
    for (const o of this.scene.children) if (o !== this.sky.group) { o.userData.was = o.visible; o.visible = false; }
    for (const el of this.labels.values()) el.style.opacity = '0'; this.outside.hide(); this.screen = []; this.scene.add(run.group);
  }
  closeShow(): void {
    if (!this.showing) return; if (this.zoomed !== 1) this.lensTo(1); this.guide = null; this.scene.remove(this.showing.group); this.showing = null;
    for (const o of this.scene.children) if ('was' in o.userData) { o.visible = o.userData.was as boolean; delete o.userData.was; }
    if (this.kept) { this.yaw = this.kept.yaw; this.pitch = this.kept.pitch; this.dist = this.kept.dist; this.want = this.kept.want; this.kept = null; } this.vyaw = this.vpitch = 0;
  }
  /** The film of a big event leads the camera: beside the event's own (src/films/film.ts). */
  guide: Guide | null = null; private guided = -1; private zoomed = 1;
  private lead(g: Guide, c: ReturnType<ShowRun['camera']>, dt: number, at: number): void {
    const jump = g.snap || this.guided < 0 || Math.abs(at - this.guided) > 0.06, go = (rate: number): number => (jump ? 1 : 1 - Math.exp(-dt * rate)), h = g.hold, turn = (a: number, b: number): number => Math.atan2(Math.sin(b - a), Math.cos(b - a)); this.guided = at;
    let far = c.dist, yaw = c.yaw ?? this.kept0.yaw, pitch = c.pitch ?? this.kept0.pitch; if (h) { far = Math.exp(Math.log(far) + (Math.log(h.dist) - Math.log(far)) * h.w); yaw += turn(yaw, h.yaw) * h.w; pitch += (h.pitch - pitch) * h.w; }
    this.byHand = false; this.vyaw = this.vpitch = 0; this.yaw += turn(this.yaw, yaw + g.yaw) * go(2.6); this.pitch += (pitch + g.pitch - this.pitch) * go(2); this.want = far * g.far; if (jump) this.dist = this.want; if (g.zoom !== this.zoomed) this.lensTo(g.zoom);
  }
  private kept0 = { yaw: 0, pitch: 0.3 }; // how the camera stood when the event was opened: some events leave a turn to the visitor
  private lensTo(zoom: number): void { this.zoomed = zoom; this.camera.fov = (2 * Math.atan(Math.tan((this.wide() * Math.PI) / 360) / zoom) * 180) / Math.PI; this.camera.updateProjectionMatrix(); }
  drawShow(run: ShowRun, at: number, dt: number): void {
    this.time += dt; const f = this.frameOf(dt); const c = run.camera(at), g = this.guide;
    if (g) this.lead(g, c, dt, at); else if (this.guided >= 0) { this.guided = -1; if (this.zoomed !== 1) this.lensTo(1); }
    if (g) { /* the film leads */ } else
    if (!this.byHand) { this.want = c.dist; if (c.pitch !== undefined && !this.held) this.pitch += (c.pitch - this.pitch) * (1 - Math.exp(-dt * 1.8)); if (c.yaw !== undefined && at > 0 && !this.held) this.yaw += Math.atan2(Math.sin(c.yaw - this.yaw), Math.cos(c.yaw - this.yaw)) * (1 - Math.exp(-dt * 2.6)); }
    if (!g) this.want = Math.min(c.max, Math.max(c.min, this.want));
    if (!this.held) { this.yaw += this.vyaw; this.pitch += this.vpitch; const slow = Math.exp(-dt * 4.5); this.vyaw *= slow; this.vpitch *= slow; }
    this.pitch = Math.max(-1.5, Math.min(1.5, this.pitch)); this.dist = Math.exp(Math.log(this.dist) + (Math.log(this.want) - Math.log(this.dist)) * (1 - Math.exp(-dt * 3.4)));
    this.lift += (this.raise - this.lift) * (1 - Math.exp(-dt * 5)); this.beside += (this.aside - this.beside) * (1 - Math.exp(-dt * 5));
    const cp = Math.cos(this.pitch); const back = new THREE.Vector3(Math.sin(this.yaw) * cp, Math.sin(this.pitch), Math.cos(this.yaw) * cp); const eye = back.clone().multiplyScalar(this.dist); const goal = new THREE.Vector3(...(c.target ?? [0, 0, 0])); if (g) { goal.multiplyScalar(g.aim); if (g.hold?.target) goal.lerp(new THREE.Vector3(...g.hold.target), g.hold.aimed); } eye.add(goal);
    this.camera.position.set(0, 0, 0); this.camera.lookAt(back.clone().negate()); this.camera.rotateX(-Math.atan(this.lift * f.pixel * this.dpr)); this.camera.rotateY(-Math.atan(this.beside * f.pixel * this.dpr)); this.camera.updateMatrixWorld();
    const k = 1 / this.dist; run.group.scale.setScalar(k); run.group.position.copy(eye).multiplyScalar(-k); hideUniform.value.forEach((v) => v.set(0, 0, 0, 0));
    this.sky.bake(this.renderer); run.update(at, dt, f, { camera: this.camera, eye, dist: this.dist, k, yaw: this.yaw, pitch: this.pitch, sky: this.sky.cube, held: this.held, renderer: this.renderer });
    this.sky.update(f, run.sky(at)); this.bloom.strength = run.bloom ?? 0.42; this.renderer.toneMappingExposure = 1; this.composer.render(dt);
  }
  /** Half of what is free of the picture, as tangents: `top` and `bottom` CSS pixels are covered, `side` on each side. */
  lens(top: number, bottom: number, side: number): { x: number; y: number } { const p = (2 * Math.tan((this.camera.fov * Math.PI) / 360)) / this.height, h = this.height / 2; return { x: p * Math.max(60, this.width / 2 - Math.abs(this.aside) - side), y: p * Math.max(60, Math.min(h - this.raise - top, h + this.raise - bottom)) }; }
  /** AU in one CSS pixel, at the distance of what we look at. */
  get perPixel(): number { return (this.dist * 2 * Math.tan((this.camera.fov * Math.PI) / 360)) / this.height; }
  private frameOf(dt: number): Frame { return { time: this.time, dt, dpr: this.dpr, height: this.height * this.dpr, pixel: (2 * Math.tan((this.camera.fov * Math.PI) / 360)) / (this.height * this.dpr), big: this.big }; }

  /** Look at another body. The camera glides there. */
  look(id: string, want?: number): void {
    this.climb(); this.take();
    if (id !== this.focus || (want && this.slide >= 1 && Math.abs(Math.log(want / this.dist)) > 0.7)) { this.from = [...this.focusAt]; this.slide = 0; this.set = this.dist; this.focus = id; this.long = false; }
    if (want) this.want = want;
  }
  /** A long flight to `want`, slow enough to see what lies between. `way`: where the old middle of the picture stands, AU from the
   *  new place's own middle, when the place has changed. */
  travel(want: number, way?: V3): void { this.climb(); this.take(); this.from = way ? [this.focusAt[0] + way[0], this.focusAt[1] + way[1], this.focusAt[2] + way[2]] : [...this.focusAt]; if (way) this.focusAt = [...this.from]; this.slide = 0; this.set = this.dist; this.want = want; this.long = true; }
  /** Far enough out for the galaxy to be the thing on the screen. */
  get far(): boolean { return this.want > 2000 * LY && this.dist > 700 * LY; }
  /** The whole Milky Way, from the side that shows it best. */
  leave(): void { const b = this.outside.best(0.72); this.travel(95_000 * LY * Math.min(1.75, Math.max(1, 1.45 / this.camera.aspect))); this.swing = b.yaw; this.lean = b.pitch; this.vyaw = 0; }
  /** Standing just above a world: the wheel is a telescope then, and dragging turns the head. */
  stand: { id: string; fov: number } | null = null;
  private wide(): number { return this.camera.aspect < 0.8 ? 58 : 42; }
  land(id: string): void { this.take(); this.stand = { id, fov: this.wide() * 1.15 }; this.focus = id; this.slide = 1; this.yaw = this.pitch = 0; this.vyaw = this.vpitch = 0; this.swing = this.lean = null; this.turnWith = ''; this.fresh = true; }
  /** Up and away from it again. */
  climb(): void { if (!this.stand) return; this.stand = null; this.camera.up.set(0, 1, 0); this.camera.fov = this.wide(); this.camera.updateProjectionMatrix(); this.yaw = 0; this.pitch = 0.3; }
  private fresh = false;
  /** Near its pole, where the star goes round low above the ground: always day, and everything that moves along the planets' plane
   *  passes along the horizon. The place turns with the star, so that the star stays in front. */
  private lookUp(b: Body, s: Scene, f: Frame): void {
    const st = this.stand!, HIGH = 0.075, ALT = 0.12; // above the air, and low enough to see the ground's detail; so high the horizon lies 21 degrees down and nothing in the planets' plane sets
    const dir = (o: V3): THREE.Vector3 => scene3([o[0] - b.pos[0], o[1] - b.pos[1], o[2] - b.pos[2]]);
    const star = s.bodies.filter((o) => o !== b && o.kind !== 'planet' && o.kind !== 'moon').sort((p, q) => (q.L ?? 0) - (p.L ?? 0) || q.m - p.m)[0]; const to = star ? dir(star.pos).normalize() : new THREE.Vector3(1, 0, 0);
    const north = new THREE.Vector3(0, 1, 0).addScaledVector(to, -to.y).normalize(), up = to.clone().multiplyScalar(Math.sin(ALT)).addScaledVector(north, Math.cos(ALT));
    const ahead = to.clone().addScaledVector(up, -Math.sin(ALT)).normalize(), side = new THREE.Vector3().crossVectors(ahead, up);
    if (this.fresh) { // first look: between the star and the largest other thing in the sky, if both fit
      this.fresh = false; const big = s.bodies.filter((o) => o !== b && o !== star).map((o) => ({ d: dir(o.pos), r: o.r })).sort((p, q) => q.r / q.d.length() - p.r / p.d.length())[0];
      const own = star ? star.r / dir(star.pos).length() : 0, size = big ? big.r / big.d.length() : 0; const turn = big && size > 0.004 ? Math.atan2(big.d.dot(side), big.d.dot(ahead)) : 0; const half = Math.atan(Math.tan((st.fov * Math.PI) / 360) * this.camera.aspect) * 0.72; // both, if they fit; else the large one
      this.yaw = -(Math.abs(turn) / 2 < half ? turn / 2 : size > own * 1.5 ? turn : 0); this.pitch = 0;
    }
    if (this.want !== this.dist) st.fov = Math.min(80, Math.max(0.6, st.fov * (this.want / this.dist)));
    this.dist = this.want = b.r * HIGH; this.focusAt = [...b.pos];
    this.pitch = Math.max(-0.5, Math.min(1.45, this.pitch)); const look = this.pitch - 0.1, cp = Math.cos(look);
    const way = ahead.clone().multiplyScalar(Math.cos(this.yaw) * cp).addScaledVector(side, -Math.sin(this.yaw) * cp).addScaledVector(up, Math.sin(look));
    const h = b.r * (1 + HIGH); this.camAt = [b.pos[0] + up.x * h, b.pos[1] - up.z * h, b.pos[2] + up.y * h];
    if (Math.abs(this.camera.fov - st.fov) > 1e-3) { this.camera.fov += (st.fov - this.camera.fov) * (1 - Math.exp(-f.dt * 9)); this.camera.updateProjectionMatrix(); }
    this.camera.up.copy(up); this.camera.position.set(0, 0, 0); this.camera.lookAt(way); this.camera.rotateX(-Math.atan(this.lift * f.pixel * this.dpr)); this.camera.rotateY(-Math.atan(this.beside * f.pixel * this.dpr)); this.camera.updateMatrixWorld();
  }
  /** Seconds left of the flight to what we look at. */
  get flying(): number { return this.slide < 1 ? (1 - this.slide) * this.lasts : 0; }
  /** The way from one view to another that is easiest to follow: back until both are in the picture, across, and in again
   *  (van Wijk and Nuij 2003, "Smooth and efficient zooming and panning"). `far` is the way between the two in AU. */
  private flight(far: number, to: number, t: number): { u: number; dist: number; long: number } {
    const w = this.set; if (far < 1e-3 * Math.min(w, to)) return { u: t, dist: w * Math.pow(to / w, t), long: Math.abs(Math.log(to / w)) / Math.SQRT2 };
    const b = (at: number, sign: number): number => (to * to - w * w + sign * 4 * far * far) / (4 * at * far);
    const r0 = -Math.asinh(b(w, 1)), r1 = -Math.asinh(b(to, -1)); const long = (r1 - r0) / Math.SQRT2; const r = r0 + (r1 - r0) * t;
    return { u: ((w * Math.cosh(r0)) / (2 * far)) * (Math.tanh(r) - Math.tanh(r0)), dist: (w * Math.cosh(r0)) / Math.cosh(r), long };
  }
  /** Be there at once, without a glide. */
  jump(): void { this.climb(); this.slide = 1; this.dist = this.want * 2.2; }
  /** Turn so that the middle of the Milky Way stands `aside` radians to the side of what we look at. */
  get galaxy(): { yaw: number; pitch: number } { const g = GALACTIC_CENTRE; return { yaw: Math.atan2(-g.x, -g.z), pitch: Math.asin(Math.max(-1, Math.min(1, -g.y))) }; }
  faceGalaxy(aside: number, now = false): void { const g = GALACTIC_CENTRE; this.swing = Math.atan2(-g.x, -g.z) + aside; if (now) this.yaw = this.swing; this.lean = Math.asin(Math.max(-1, Math.min(1, -g.y))) + 0.06; this.vyaw = 0; }
  /** Ease to this height above the planets' plane, unless the visitor takes the camera. */
  tilt(pitch: number): void { this.lean = pitch; }
  /** Swing round to stand on `from`'s side and look towards `to`, `aside` radians off the line between them. */
  face(from: V3, to: V3, aside: number, now = false): void { this.swing = Math.atan2(from[0] - to[0], -(from[1] - to[1])) + aside; if (now) this.yaw = this.swing; this.vyaw = 0; }

  private put(p: V3, r: number, k: number, out: Spot): Spot {
    const x = p[0] - this.camAt[0], y = p[1] - this.camAt[1], z = p[2] - this.camAt[2];
    out.dist = Math.hypot(x, y, z); out.k = k; out.pos.set(x * k, z * k, -y * k); void r;
    return out;
  }

  draw(s: Scene, dt: number): void {
    // The hole feels what it tears apart; the page's own one does not, so while there is the calculated picture its place is taken from there.
    const part = s.torn ? this.wreckPart(s.torn.minutes) : 0; if (part && s.torn) { const { at, along, minutes } = s.torn, out = this.wreck!.holeOut(minutes); s = { ...s, bodies: s.bodies.map((b) => (b.id === 'hole' ? { ...b, pos: b.pos.map((x, i) => x + (at[i] + along[i] * out - x) * part) as V3 } : b)) }; }
    this.time += dt; this.bodiesNow = s.bodies;
    const f = this.frameOf(dt);
    // No focus means the centre of mass of everything.
    const target = this.focus ? s.bodies.find((b) => b.id === this.focus) ?? s.bodies.find(isSun) ?? s.bodies[0] : undefined;
    if (this.turnWith) { const a = History.angleOf(s.bodies, this.turnWith); if (!Number.isNaN(this.lastAngle)) this.yaw += Math.atan2(Math.sin(a - this.lastAngle), Math.cos(a - this.lastAngle)); this.lastAngle = a; }
    if (this.swing !== null) { const d = Math.atan2(Math.sin(this.swing - this.yaw), Math.cos(this.swing - this.yaw)); this.yaw += d * (1 - Math.exp(-dt * 2.2)); if (Math.abs(d) < 0.004) this.swing = null; }
    if (this.lean !== null) { this.pitch += (this.lean - this.pitch) * (1 - Math.exp(-dt * 1.8)); if (Math.abs(this.lean - this.pitch) < 0.002) this.lean = null; }
    // Camera
    if (!this.held) { this.yaw += this.vyaw; this.pitch += this.vpitch; const slow = Math.exp(-dt * 4.5); this.vyaw *= slow; this.vpitch *= slow; if (this.swing === null && !this.stand) this.yaw += dt * 0.004; }
    this.pitch = Math.max(-1.5, Math.min(1.5, this.pitch));
    if (this.far && this.lean === null) { const least = 0.34 * Math.min(1, Math.max(0, (75_000 * LY - this.dist) / (35_000 * LY))); if (Math.abs(this.pitch) < least) this.pitch = this.pitch < 0 ? -least : least; } // close to the disc never along it: it is thin, and drawn as a sheet
    if (target) {
      const floor = target.r * (target.kind === 'hole' ? 5 : 1.12); // closer to a hole than this, all one sees is black
      this.want = Math.min(FARTHEST * LY, Math.max(floor, this.want));
    }
    const all = s.bodies.reduce((q, b) => q + b.m, 0);
    const g = this.grab; const by = g?.view && s.bodies.find((b) => b.id === g.by?.id);
    // While the body we look at is in the visitor's hand, the camera stands still.
    const goal = by ? ([0, 1, 2].map((i) => by.pos[i] + g!.view![i]) as V3) : target?.pos ?? s.anchor ?? (all > 0 ? ([0, 1, 2].map((i) => s.bodies.reduce((q, b) => q + b.pos[i] * b.m, 0) / all) as V3) : this.focusAt);
    const on = this.stand && s.bodies.find((b) => b.id === this.stand!.id); if (this.stand && !on) this.climb();
    if (this.view && !on && !g) { const v = this.view; this.slide = 1; this.lean = this.swing = null; if (!this.turned) { this.yaw = v.yaw; this.pitch = v.pitch; } this.focusAt = [v.at[0], v.at[1], v.at[2]]; this.dist = this.want = v.dist; }
    else if (this.slide < 1 && !on) {
      const way = Math.hypot(goal[0] - this.from[0], goal[1] - this.from[1], goal[2] - this.from[2]);
      if (this.slide === 0) { const long = this.flight(way, this.want, 0).long; this.lasts = this.long ? Math.max(1.6, Math.min(5, 1 + 0.25 * long)) : Math.max(0.9, Math.min(2.3, 0.75 + 0.13 * long)); }
      if (!this.grab) this.slide = Math.min(1, this.slide + Math.min(dt, 0.05) / this.lasts); const e = this.slide * this.slide * (3 - 2 * this.slide);
      const at = this.flight(way, this.want, e); this.dist = at.dist; this.focusAt = [0, 1, 2].map((i) => this.from[i] + (goal[i] - this.from[i]) * at.u) as V3;
    }
    if (this.slide >= 1 && !(this.view && !on && !g)) { this.focusAt = [...goal]; this.dist = Math.exp(Math.log(this.dist) + (Math.log(this.want) - Math.log(this.dist)) * (1 - Math.exp(-dt * 3.4))); }
    this.lift += (this.raise - this.lift) * (this.time < 0.5 ? 1 : 1 - Math.exp(-dt * 5)); this.beside += (this.aside - this.beside) * (1 - Math.exp(-dt * 5));
    const cp = Math.cos(this.pitch);
    const back = new THREE.Vector3(Math.sin(this.yaw) * cp, Math.sin(this.pitch), Math.cos(this.yaw) * cp);
    const aside = this.outside.shift(this.focusAt, this.dist);
    this.camAt = [this.focusAt[0] + back.x * this.dist + aside[0], this.focusAt[1] - back.z * this.dist + aside[1], this.focusAt[2] + back.y * this.dist + aside[2]];
    this.camera.position.set(0, 0, 0); this.camera.lookAt(back.clone().negate()); this.camera.rotateX(-Math.atan(this.lift * f.pixel * this.dpr)); this.camera.rotateY(-Math.atan(this.beside * f.pixel * this.dpr)); this.camera.updateMatrixWorld();
    if (on) this.lookUp(on, s, f);
    const k = 1 / this.dist;

    const spots = new Map<string, Spot>();
    const drawn = new Map<string, number>(); // radius in scene units, enlarged when far
    for (const b of s.bodies) {
      const spot = this.put(b.pos, b.r, k, { pos: new THREE.Vector3(), k, dist: 0 });
      const extra = !!this.cast && !this.cast.has(b.id) && (b.kind === 'planet' || b.kind === 'moon'); // in a film only those it is about are drawn larger than they are
      const least = (b.kind === 'hole' || extra ? 0 : on ? 1.3 : 2.5 + 2.6 * Math.max(0, Math.log10(b.r / MOON_R))) * f.pixel * this.dpr * spot.dist;
      const r = Math.pow(Math.pow(b.r, 4) + Math.pow(least, 4), 0.25);
      spots.set(b.id, spot); drawn.set(b.id, r * k);
    }
    const lights = s.bodies.filter((b) => isSun(b) && (b.L ?? 0) > 0);

    // What hides the lines behind it: the biggest four on the screen.
    const hiders = s.bodies.filter((b) => (s.smears.get(b.id)?.part ?? 0) < 0.5 || this.riding(b, s, spots.get(b.id)!.dist) > 0.5).map((b) => ({ b, a: (drawn.get(b.id) ?? 0) / Math.max(1e-30, spots.get(b.id)!.pos.length()) })).sort((a, b) => b.a - a.a).slice(0, 4);
    hideUniform.value.forEach((v, i) => { const h = hiders[i]; if (h && h.a > 2 * f.pixel) { const p = spots.get(h.b.id)!.pos; v.set(p.x, p.y, p.z, drawn.get(h.b.id)! * 0.98); } else v.set(0, 0, 0, 0); });

    // Stars and remnants
    const far = [...s.bodies].sort((a, b) => spots.get(b.id)!.dist - spots.get(a.id)!.dist);
    const rank = new Map(far.map((b, i) => [b.id, i + 10]));
    for (const b of s.bodies.filter(isSun)) {
      let v = this.suns.get(b.id);
      if (!v) { v = new StarView(this.big); this.suns.set(b.id, v); this.scene.add(v.group); }
      const st = s.states.get(b.id) ?? stateOf(b);
      const spot = spots.get(b.id)!;
      const show = drawn.get(b.id)! / Math.max(1e-30, st.R * SUN_R);
      const spin = (this.spun.get(b.id) ?? 0) + s.turn * dt; this.spun.set(b.id, spin);
      v.group.visible = true;
      v.update(st, { pos: spot.pos, k: show, dist: spot.dist }, f, { color: starColor(Math.max(500, st.T)), spin });
      v.group.traverse((o) => { o.renderOrder = rank.get(b.id)!; });
    }
    this.drop(this.suns, s, (b) => isSun(b), (v) => v.dispose());

    // Planets and moons
    this.saturn = null;
    for (const b of s.bodies.filter((q) => q.kind === 'planet' || q.kind === 'moon')) {
      let v = this.planets.get(b.id);
      if (!v) { v = new PlanetView(b, this.big); this.planets.set(b.id, v); this.scene.add(v.group); }
      const spot = spots.get(b.id)!; const r = drawn.get(b.id)!;
      let show = 1; const w = this.feel(b, lights, s, dt); const grown = r / k / b.r;
      if (grown > 1.5) { const q = 0.42 * smooth(1.5, 5, grown); w.light = w.light.map((x) => Math.max(x, q)) as [number, number, number]; } // a mark must be seen even where no star shines
      // Drawn far larger than it is, a planet is only a mark: lit from our side, and left out where it would sit on its star.
      if (grown > 1.5) w.sun.lerp(spot.pos.clone().normalize().negate(), 0.92 * smooth(1.5, 5, grown)).normalize();
      if (grown > 3 && b.kind === 'planet') for (const l of lights) { const p = spots.get(l.id)!; const between = p.pos.clone().normalize().angleTo(spot.pos.clone().normalize()); const sum = drawn.get(l.id)! / p.pos.length() + r / spot.pos.length(); show = Math.min(show, smooth(0.95, 1.5, between / sum)); }
      if (b.kind === 'moon' && b.parent) { const p = spots.get(b.parent); if (p) { const apart = p.pos.clone().normalize().angleTo(spot.pos.clone().normalize()) / f.pixel / this.dpr; const sum = (drawn.get(b.parent)! / p.pos.length() + r / spot.pos.length()) / f.pixel / this.dpr; show = smooth(1.2, 2.2, apart / sum) || (spot.dist < b.r * 400 ? 1 : 0); } }
      const fast = s.smears.get(b.id); if (fast) show *= Math.max(1 - smooth(0.2, 0.7, fast.part), this.riding(b, s, spot.dist));
      v.update(b, spot, r, w, show, f, b.look === 'earth' ? 1.2 : 0);
      v.order(rank.get(b.id)!);
      if (b.id === 'saturn') { this.saturn = { pos: spot.pos, radius: r, sun: w.sun, light: w.light, show, grown, order: rank.get(b.id)! }; v.sheetOf(this.ring?.sheet ?? 1, this.ring?.left ?? 1, b, grown); }
    }
    this.drop(this.planets, s, (b) => b.kind === 'planet' || b.kind === 'moon', (v) => v.dispose());

    // Holes, with the bright things whose light they bend
    for (const b of s.bodies.filter((q) => q.kind === 'hole')) {
      let v = this.holes.get(b.id);
      if (!v) { v = import.meta.env.DEV && new URLSearchParams(location.search).has('oldhole') ? new HoleView(this.big) : new SpinView(this.big); this.holes.set(b.id, v); this.scene.add(v.group); }
      const seen: Seen[] = s.bodies.filter((q) => q !== b && q.kind !== 'hole').map((q) => {
        const sun = isSun(q); const c = sun ? starColor(q.T ?? 5772) : new THREE.Color(q.color).toArray() as [number, number, number]; const g = sun ? 2.2 : 0.5;
        return { pos: scene3([(q.pos[0] - b.pos[0]) / b.r, (q.pos[1] - b.pos[1]) / b.r, (q.pos[2] - b.pos[2]) / b.r]), r: drawn.get(q.id)! / k / b.r, color: [c[0] * g, c[1] * g, c[2] * g] as [number, number, number], glow: sun ? 1 : 0 };
      }).sort((p, q) => q.r / q.pos.length() - p.r / p.pos.length()).slice(0, 8);
      v.group.visible = true;
      v.update({ rs: b.r, feeding: b.feeding ?? 0, seen, sky: this.sky.cube, tilt: new THREE.Vector3(0.18, 0.96, 0.2).normalize() }, spots.get(b.id)!, f, this.renderer);
      v.group.traverse((o) => { o.renderOrder = rank.get(b.id)!; });
    }
    this.drop(this.holes, s, (b) => b.kind === 'hole', (v) => v.dispose());
    this.drawBelt(s, f, k, !!on);
    this.ring?.update({ t: s.run?.t ?? 0, changed: !!s.run, bodies: s.bodies, years: s.years }, this.saturn, f, this.camAt, k, (x, wide) => this.inside(x, wide, k));

    let flash = 0;
    this.blast.leaves = s.blast?.leaves ?? null;
    if (s.blast) flash = this.blast.update(s.blast.b, this.put(s.blast.at, 0, k, { pos: new THREE.Vector3(), k, dist: 0 }), f);
    else this.blast.update(null, { pos: new THREE.Vector3(0, 0, -1), k, dist: 1 }, f);
    this.blast.group.traverse((o) => { o.renderOrder = 200; });

    const cam = this.camAt;
    this.tearEarth(s, lights, k, f, rank, part);
    if (s.debris) this.debris.update(s.debris, (x, y, z, out, i) => { out[i] = (x - cam[0]) * k; out[i + 1] = (z - cam[2]) * k; out[i + 2] = -(y - cam[1]) * k; }, f, 1 - part); else this.debris.points.visible = false;
    this.debris.points.renderOrder = 150;
    this.zone.update(on || this.outside.part(this.dist) > 0.01 ? null : s.zone?.z ?? null, s.zone ? this.put(s.zone.at, 0, k, { pos: new THREE.Vector3(), k, dist: 0 }).pos : this.zone.mesh.position, scene3(s.zone?.up ?? [0, 0, 1]).normalize(), k, dt);
    this.drawTrails(s, k, f, spots, drawn); if (this.cast) for (const [id, t] of this.trails) if (!this.cast.has(id)) t.mesh.visible = false;
    if (part && s.torn!.minutes > -3) { const l = this.trails.get('hole'); if (l) l.mesh.visible = false; }
    this.drawLabels(s, spots, drawn, f);

    // Time and the camera go on while a body is held under the pointer: it stays under it.
    if (this.grab) { const h = this.grab; const p = this.beneath(h.x, h.y, h.at); if (p) { h.at = [0, 1, 2].map((i) => p[i] + h.off[i]) as V3; this.onDrag(h.id, h.at); } }
    this.sky.bake(this.renderer);
    this.sky.update(f, 1 - this.outside.part(this.dist));
    if (this.warming > 0 && this.time > 4 && this.slide >= 1) { this.warming--; this.outside.warm(f); }
    this.bloom.strength = (target?.kind === 'hole' ? 0.22 : s.blast && s.blast.b.since < 0.3 ? 0.13 : 0.42) + Math.min(0.25, flash * 0.13); // light must not flood the dark of a hole; and a ball that fills half the picture glows enough by itself
    this.renderer.toneMappingExposure = 1 + Math.min(0.3, flash * 0.15);
    this.composer.render(dt);
  }

  private drawBelt(s: Scene, f: Frame, k: number, on: boolean): void {
    const w = this.swarm; if (!w) return; const B = s.belt, d = this.dist; if (!B) { w.mesh.visible = false; return; }
    const light = s.bodies.reduce((q, b) => q + (isSun(b) ? b.L ?? 0 : 0), 0); // from close by a planet, and from where the whole system is a point, there is nothing to see of them
    w.update({ ...B, bodies: s.bodies, gravity: s.gravity, light, show: on || this.cast ? 0 : smooth(0.25, 0.9, d) * (1 - smooth(60, 160, d)) }, f, this.camera, this.camAt, k, d);
  }
  private drop<T extends { group: THREE.Object3D }>(map: Map<string, T>, s: Scene, is: (b: Body) => boolean, end: (v: T) => void): void {
    for (const [id, v] of map) if (!s.bodies.some((b) => b.id === id && is(b))) { this.scene.remove(v.group); end(v); map.delete(id); }
  }

  /** 0 to 1: the camera flies along with this body, right beside it, and so sees it as it is however fast time runs. */
  private riding(b: Body, s: Scene, dist: number): number {
    if (this.stand) return b.id === this.stand.id || s.bodies.find((q) => q.id === this.stand!.id)?.parent === b.id ? 1 : 0;
    const at = s.bodies.find((q) => q.id === this.focus); if (!at || (at !== b && at.parent !== b.id)) return 0;
    const about = (b.kind === 'moon' && s.bodies.find((q) => q.id === b.parent)) || s.bodies.find((q) => q.kind !== 'planet' && q.kind !== 'moon'); if (!about) return 0;
    return 1 - smooth(0.03, 0.2, dist / Math.hypot(b.pos[0] - about.pos[0], b.pos[1] - about.pos[1], b.pos[2] - about.pos[2]));
  }
  /** The calculated Earth in place of the globe, while there is one for this moment. */
  private tearEarth(s: Scene, lights: Body[], k: number, f: Frame, rank: Map<string, number>, show: number): void {
    const w = this.wreck, t = s.torn; if (!t) this.globe = null; if (!w) return;
    const v = this.planets.get('earth'); w.group.visible = show > 0; if (!t || !show) return;
    if (v && (!this.globe || t.minutes < this.globe.since)) this.globe = { since: t.minutes, turn: v.facing() }; if (v) v.group.visible = false;
    const turn = this.globe?.turn ?? new THREE.Quaternion(), sun = lights[0] ? scene3([0, 1, 2].map((i) => lights[0].pos[i] - t.at[i]) as V3).normalize() : new THREE.Vector3(1, 0, 0);
    w.update(t.minutes, { at: this.put(t.at, 0, k, { pos: new THREE.Vector3(), k, dist: 0 }).pos, k, along: scene3(t.along), up: new THREE.Vector3(0, 1, 0).applyQuaternion(turn), sun, light: lights[0] ? [1, 1, 1] : [0, 0, 0], globe: turn, since: this.globe?.since, show }, f);
    w.order(rank.get('earth') ?? rank.get('hole') ?? 10);
  }
  /** Light and weather. Seas take time to freeze and to boil away: 3.5e27 J against the sunlight that Earth catches. */
  private feel(b: Body, lights: Body[], s: Scene, dt: number): Weather {
    let w = this.weather.get(b.id);
    if (!w) this.weather.set(b.id, (w = { sun: new THREE.Vector3(1, 0, 0), light: [1, 1, 1], frost: 0, scorch: 0, heat: 0, dark: 0 }));
    let flux = 0; let best = 0; const c = [0, 0, 0];
    for (const l of lights) {
      const d = [l.pos[0] - b.pos[0], l.pos[1] - b.pos[1], l.pos[2] - b.pos[2]] as V3; const q = (l.L ?? 0) / Math.max(1e-12, d[0] ** 2 + d[1] ** 2 + d[2] ** 2);
      flux += q; if (q > best) { best = q; scene3(d, w.sun).normalize(); const col = starColor(l.T ?? 5772); const day = starColor(5772); for (let i = 0; i < 3; i++) c[i] = Math.min(1.6, 0.25 + 0.75 * (col[i] / day[i])); }
    }
    const e = flux > 0 ? Math.min(1.45, Math.max(0.05, Math.pow(flux, 0.13))) : 0;
    w.light = [c[0] * e, c[1] * e, c[2] * e];
    // Eyes need a moment to get used to the dark.
    const night = 1 - smooth(-7, -4.5, Math.log10(Math.max(flux, 1e-12))); w.dark += (night - w.dark) * (1 - Math.exp(-dt * (night > w.dark ? 0.9 : 6)));
    w.heat = smooth(900, 2300, 278.3 * Math.pow(flux, 0.25));
    if (b.look === 'earth') {
      const ease = (from: number, to: number, tau: number): number => from + (to - from) * (1 - Math.exp(-Math.abs(s.years) / tau));
      w.frost = ease(w.frost, 1 - smooth(0.45, 0.82, flux), 1.5);
      w.scorch = ease(w.scorch, smooth(1.06, 1.4, flux), 1300 / Math.max(1, flux));
    }
    return w;
  }
  /** How far seas have frozen or burnt away, for the film of an experiment. */
  get climate(): [id: string, frost: number, scorch: number][] { return [...this.weather].filter(([, w]) => w.frost > 0 || w.scorch > 0).map(([id, w]) => [id, w.frost, w.scorch]); }
  set climate(all) { for (const [id, w] of this.weather) { const q = all.find((a) => a[0] === id); w.frost = q?.[1] ?? 0; w.scorch = q?.[2] ?? 0; } }
  /** Start fresh: no leftover ice or fire. */
  clear(): void { this.weather.clear(); this.history.clear(); }

  private drawTrails(s: Scene, k: number, f: Frame, spots: Map<string, Spot>, drawn: Map<string, number>): void {
    const cam = this.camAt; const live = new Set<string>();
    const get = (id: string, color: string): Trail => { let t = this.trails.get(id); if (!t) { t = new Trail(History.N + 1, color); t.mesh.renderOrder = 5; this.trails.set(id, t); this.scene.add(t.mesh); } live.add(id); return t; };
    const write = (t: Trail, i: number, x: number, y: number, z: number, a: number): void => { t.data[i * 4] = (x - cam[0]) * k; t.data[i * 4 + 1] = (z - cam[2]) * k; t.data[i * 4 + 2] = -(y - cam[1]) * k; t.data[i * 4 + 3] = a; };
    const star = s.bodies.filter((b) => b.kind !== 'planet' && b.kind !== 'moon').sort((a, b) => b.m - a.m)[0];
    if (this.stand) { for (const t of this.trails.values()) t.mesh.visible = false; return; }
    if (s.lines === 'orbits') {
      for (const b of s.bodies) {
        if (b === star) continue;
        const about = b.kind === 'moon' ? s.bodies.find((q) => q.id === b.parent) : this.common(star, b, s); if (!about) continue;
        const t = get(b.id, b.color); const n = this.ellipse(b, about, s, t, write);
        const reach = Math.hypot(b.pos[0] - about.pos[0], b.pos[1] - about.pos[1], b.pos[2] - about.pos[2]);
        // A moon's orbit shows only near its planet; a planet's fades when the camera is right beside the planet.
        const near = b.kind === 'moon' ? 1 - smooth(20, 60, this.dist / reach) : smooth(0.0004, 0.02, this.dist / reach) * (0.35 + 0.65 * smooth(0.02, 0.4, this.dist / reach));
        t.show(n, near * 0.75, f, this.width * this.dpr);
        // Too fast to follow: the planet itself is spread over the way it goes in a tenth of a second.
        const fast = s.smears.get(b.id); if (!fast || fast.part < 0.08) continue; const ring = get(`ring ${b.id}`, b.color); ring.mesh.renderOrder = 6;
        const m = this.ellipse(b, about, s, ring, write, fast.part), size = Math.min(5, 2 * (drawn.get(b.id)! / Math.max(1e-30, spots.get(b.id)!.pos.length())) / f.pixel / this.dpr);
        ring.show(m, near * (1 - this.riding(b, s, spots.get(b.id)!.dist)) * smooth(0.08, 0.3, fast.part), f, this.width * this.dpr, Math.max(1.6, size * 0.62));
      }
    } else {
      const N = History.N; const H = this.history; const ref = !this.focus ? undefined : star && H.of(this.focus) && s.bodies.some((b) => b.id === this.focus) ? this.focus : star?.id; const r = ref ? H.of(ref) : undefined; const now = s.bodies.find((b) => b.id === ref);
      for (const id of H.ids()) {
        const a = H.of(id)!; const b = s.bodies.find((q) => q.id === id); if (id === ref) continue;
        const host = b?.kind === 'moon' ? s.bodies.find((q) => q.id === b.parent) : undefined; const ha = host && H.of(host.id);
        if (b && host && ha && H.count > 1) {
          // A moon that goes far round its planet between two samples would draw a tangle: show the ellipse it is on instead.
          const i = H.head * 3, j = ((H.head - 1 + N) % N) * 3; const step = Math.hypot(a[i] - ha[i] - a[j] + ha[j], a[i + 1] - ha[i + 1] - a[j + 1] + ha[j + 1], a[i + 2] - ha[i + 2] - a[j + 2] + ha[j + 2]);
          const reach = Math.hypot(b.pos[0] - host.pos[0], b.pos[1] - host.pos[1], b.pos[2] - host.pos[2]);
          if (step > 0.25 * reach) { const t = get(id, b.color); t.show(this.ellipse(b, host, s, t, write), (1 - smooth(20, 60, this.dist / reach)) * 0.5, f, this.width * this.dpr); continue; }
        }
        const had = this.trails.get(id); const t = get(id, b?.color ?? '#9a9a9a'); if (!b && !had) continue;
        // One turn round what it circles is enough: older turns would pile up into a glare. Where one step of time is a large part of
        // a turn, the path between two looks is unknown: draw the ellipse it is on now.
        const round = s.twin?.turn ?? 6.1, mid = s.twin?.turn ? MIDDLE : b && star && b !== star ? H.of((b.kind === 'moon' && b.parent && H.of(b.parent) ? b.parent : star.id)) : undefined; let turned = 0;
        if (b && mid && b.kind === 'planet' && H.count > 2) {
          const p = H.head * 3, q = ((H.head - 1 + N) % N) * 3; const R = Math.hypot(a[p] - mid[p], a[p + 1] - mid[p + 1], a[p + 2] - mid[p + 2]);
          if (Math.hypot(a[p] - mid[p] - a[q] + mid[q], a[p + 1] - mid[p + 1] - a[q + 1] + mid[q + 1], a[p + 2] - mid[p + 2] - a[q + 2] + mid[q + 2]) > 0.35 * R) { t.show(this.ellipse(b, star!, s, t, write), 0.6, f, this.width * this.dpr, 1.1); continue; }
        }
        let n = 0;
        for (let j = 0; j < H.count; j++) {
          const i = ((H.head - j + N) % N) * 3; if (Number.isNaN(a[i])) { if (n) break; continue; }
          // Drawn as seen from the body in the middle: take away where that body was, add where it is now.
          const with0 = r !== undefined && now !== undefined && !Number.isNaN(r[i]);
          const ox = with0 ? now.pos[0] - r[i] : 0, oy = with0 ? now.pos[1] - r[i + 1] : 0, oz = with0 ? now.pos[2] - r[i + 2] : 0;
          let x = a[i] + ox, y = a[i + 1] + oy; const z = a[i + 2] + oz;
          if (H.turn && now) { const w = H.angle[H.head] - H.angle[i / 3]; const c = Math.cos(w), q = Math.sin(w); const dx = x - now.pos[0], dy = y - now.pos[1]; x = now.pos[0] + dx * c - dy * q; y = now.pos[1] + dx * q + dy * c; }
          if (mid && n) { const q = ((H.head - j + 1 + N) % N) * 3; const X = a[i] - mid[i], Y = a[i + 1] - mid[i + 1], Z = a[i + 2] - mid[i + 2]; const R = Math.hypot(X, Y, Z); turned += Math.hypot(X - a[q] + mid[q], Y - a[q + 1] + mid[q + 1], Z - a[q + 2] + mid[q + 2]) / Math.max(R, 1e-12); if (!(turned < round)) break; }
          const age = Math.max(j / H.count, turned / round); write(t, n++, x, y, z, Math.pow(1 - age, 1.4));
        }
        // in the turning view only the paths that nearly stand still say something
        t.show(n, (b ? (b.kind === 'moon' ? 0.35 : 0.85) : 0.4) * (H.turn && id !== 'twin' ? 0.06 : 1), f, this.width * this.dpr, 1.25);
      }
    }
    if (s.twin && s.twin.at >= 0) { // the second run: the same colours, thin and faint, and a dot where each body is there
      const { run, at } = s.twin, here = run.ids.indexOf(this.focus), now = here >= 0 ? s.bodies.find((b) => b.id === this.focus) : undefined, first = Math.max(0, at - History.N + 1);
      for (let b = 0; b < run.ids.length; b++) {
        const t = get(`second ${run.ids[b]}`, run.colors[b]), dot = get(`dot ${run.ids[b]}`, run.colors[b]); let n = 0, d = 0; const px = this.dist * 0.0016;
        for (let i = at; i >= first; i--) {
          const x = run.x(i, b, true, 0), o = now ? [0, 1, 2].map((q) => now.pos[q] - run.x(i, here, false, q)) : [0, 0, 0]; if (Number.isNaN(x) || Number.isNaN(o[0])) { if (n) break; continue; }
          const y = run.x(i, b, true, 1) + o[1], z = run.x(i, b, true, 2) + o[2], off = Math.hypot(x - run.x(i, b, false, 0), y - o[1] - run.x(i, b, false, 1), z - o[2] - run.x(i, b, false, 2)), seen = Number.isNaN(off) ? 1 : smooth(px, 4 * px, off); // on top of the first run there is nothing to see
          if (i === at && seen > 0.5) for (; d < 2; d++) write(dot, d, x + o[0] + (d - 0.5) * this.dist * 0.004, y, z, 1);
          write(t, n++, x + o[0], y, z, seen * (1 - (at - i) / History.N) ** 1.4);
        }
        t.show(n, 0.5, f, this.width * this.dpr, 0.9);
        dot.show(d, 0.75, f, this.width * this.dpr, 5);
      }
    }
    if (s.old && !this.turnWith) { // how things were: thin and grey, to compare with
      const { star: sun, bodies, at } = s.old; const about: Body = { ...sun, pos: at, vel: [0, 0, 0] }; const plain: Scene = { ...s, blur: 1, gravity: 1 };
      for (const b of bodies) {
        const d = Math.hypot(...b.pos); const t = get(`old ${b.id}`, '#8f959e');
        const n = this.ellipse({ ...b, pos: [at[0] + b.pos[0], at[1] + b.pos[1], at[2] + b.pos[2]] }, about, plain, t, write);
        t.show(n, 0.42 * smooth(0.12, 0.7, this.dist / d), f, this.width * this.dpr, 0.9);
      }
    }
    const from = s.note?.from && s.bodies.find((b) => b.id === s.note!.from); const to = s.note && s.bodies.find((b) => b.id === s.note!.id);
    if (from && to) { const t = get('ruler', '#dfe5f2'); for (let i = 0; i <= 32; i++) { const q = i / 32; write(t, i, from.pos[0] + (to.pos[0] - from.pos[0]) * q, from.pos[1] + (to.pos[1] - from.pos[1]) * q, from.pos[2] + (to.pos[2] - from.pos[2]) * q, 0.35 + 0.65 * q); } t.show(33, 0.5, f, this.width * this.dpr, 1); }
    for (const [id, t] of this.trails) if (!live.has(id)) t.mesh.visible = false;
    const A = this.aim, o = A && s.bodies.find((b) => b.id === A.from); if (!A || !o || A.n < 2) this.aimed.mesh.visible = false; // where a held body would fly
    else { for (let i = 0; i < A.n; i++) write(this.aimed, i, o.pos[0] + A.points[3 * i], o.pos[1] + A.points[3 * i + 1], o.pos[2] + A.points[3 * i + 2], 1 - (0.75 * i) / A.n); this.aimed.show(A.n, 0.9, f, this.width * this.dpr, 1.6); }
  }

  /** The ellipse a body is on right now, brightest just behind it. Returns the number of points, 0 if it is not on one. */
  /** What a body goes round: the star, or the common middle of the stars that are nearer to it than the body is. */
  private common(star: Body | undefined, b: Body, s: Scene): Body | undefined {
    if (!star) return undefined; const way = (o: Body): number => Math.hypot(o.pos[0] - star.pos[0], o.pos[1] - star.pos[1], o.pos[2] - star.pos[2]);
    const all = [star, ...s.bodies.filter((o) => o !== star && o !== b && o.m > 0.01 * star.m && way(o) < way(b))]; if (all.length < 2) return star;
    const m = all.reduce((q, o) => q + o.m, 0), mid = (q: 'pos' | 'vel'): V3 => [0, 1, 2].map((i) => all.reduce((t, o) => t + o[q][i] * o.m, 0) / m) as V3;
    return { ...star, m, pos: mid('pos'), vel: mid('vel') };
  }
  private ellipse(b: Body, about: Body, s: Scene, t: Trail, write: (t: Trail, i: number, x: number, y: number, z: number, a: number) => void, part = 0): number {
    const mu = GM * s.gravity * (about.m + b.m); const r = [0, 1, 2].map((i) => b.pos[i] - about.pos[i]); const v = [0, 1, 2].map((i) => b.vel[i] - about.vel[i]);
    const R = Math.hypot(...r); const v2 = v[0] ** 2 + v[1] ** 2 + v[2] ** 2; const a = 1 / (2 / R - v2 / mu); if (!(a > 0) || !Number.isFinite(a) || a > 1e5) return 0;
    const h = [r[1] * v[2] - r[2] * v[1], r[2] * v[0] - r[0] * v[2], r[0] * v[1] - r[1] * v[0]]; const rv = r[0] * v[0] + r[1] * v[1] + r[2] * v[2];
    const ev = r.map((x, i) => ((v2 - mu / R) * x - rv * v[i]) / mu); const e = Math.hypot(...ev); if (e >= 1) return 0;
    const H = Math.hypot(...h); const p = e > 1e-6 ? ev.map((x) => x / e) : r.map((x) => x / R); const q = [(h[1] * p[2] - h[2] * p[1]) / H, (h[2] * p[0] - h[0] * p[2]) / H, (h[0] * p[1] - h[1] * p[0]) / H];
    const w = Math.sqrt(1 - e * e); const px = (r[0] * p[0] + r[1] * p[1] + r[2] * p[2]) / a + e; const py = (r[0] * q[0] + r[1] * q[1] + r[2] * q[2]) / a / w; const E0 = Math.atan2(py, px);
    const n = 256;
    for (let i = 0; i <= n; i++) {
      const E = E0 - (i / n) * Math.PI * 2; const x = a * (Math.cos(E) - e), y = a * w * Math.sin(E); const tail = Math.pow(1 - i / n, 1.7) * 0.85 + 0.1;
      if (part) { // as bright as the time it spends there: it is slowest, and the ring brightest, where it is farthest out
        const back = i / n + (e * (Math.sin(E) - Math.sin(E0))) / (2 * Math.PI), here = part >= 1 ? 1 : 1 - smooth(part * 0.82, part, back);
        write(t, i, about.pos[0] + x * p[0] + y * q[0], about.pos[1] + x * p[1] + y * q[1], about.pos[2] + x * p[2] + y * q[2], here * (1 - e * Math.cos(E))); continue;
      }
      write(t, i, about.pos[0] + x * p[0] + y * q[0], about.pos[1] + x * p[1] + y * q[1], about.pos[2] + x * p[2] + y * q[2], tail + (0.5 - tail) * s.blur);
    }
    return n + 1;
  }

  private warming = 12; // pictures during which the map of the galaxy is drawn ahead of time
  private long = false;
  private readonly seenAt = new Map<string, number>();
  private readonly sides = new Map<string, number>();
  private readonly sway = new Map<string, number>();
  private drawLabels(s: Scene, spots: Map<string, Spot>, drawn: Map<string, number>, f: Frame): void {
    this.screen = []; const v = new THREE.Vector3(); const used: { x: number; y: number }[] = [];
    const list = [...s.bodies].sort((a, b) => (b.id === this.focus ? 1 : 0) - (a.id === this.focus ? 1 : 0) || (b.kind === 'hole' ? 1 : 0) - (a.kind === 'hole' ? 1 : 0) || b.r - a.r);
    for (const b of list) {
      let el = this.labels.get(b.id);
      if (!el) { el = document.createElement('span'); this.labelBox.append(el); this.labels.set(b.id, el); }
      const said = s.note?.id === b.id ? s.note.text : b.name; if (el.textContent !== said) el.textContent = said;
      const spot = spots.get(b.id)!; const hole = b.kind === 'hole'; let ang = (drawn.get(b.id)! * (hole ? 2.6 : 1)) / Math.max(1e-30, spot.pos.length()) / f.pixel / this.dpr;
      const ring = hole && ang < 5; if (ring) ang = 6; // nothing to see from here, so mark the place
      v.copy(spot.pos).project(this.camera); const front = spot.pos.dot(this.camera.getWorldDirection(new THREE.Vector3())) > 0;
      const x = (v.x * 0.5 + 0.5) * this.width, y = (0.5 - v.y * 0.5) * this.height;
      const on = front && x > -20 && x < this.width + 20 && y > -20 && y < this.height + 20;
      let show = on && ang < this.height * 0.12; // a body that fills the picture needs no name on it
      if (b.kind === 'moon' || b.kind === 'planet') show = show && (this.planets.get(b.id)?.group.visible === true || this.trails.get(`ring ${b.id}`)?.mesh.visible === true);
      if (b.kind === 'moon') show = show && this.dist < 0.2;
      const hidden = on && hideUniform.value.some((h) => { if (h.w <= 0) return false; const d = spot.pos.clone().normalize(); const c = new THREE.Vector3(h.x, h.y, h.z); const al = c.dot(d); return al > 0 && spot.pos.length() > al * 1.0001 && c.distanceTo(d.multiplyScalar(al)) < h.w && c.distanceTo(spot.pos) > h.w * 0.5; });
      if (hidden || (this.cast && !this.cast.has(b.id))) show = false;
      if (this.big && x + ang < 150 && y > 150 && !ring) show = false; // the list of names is there
      if (s.note?.id === b.id && on) show = true;
      if (y < (this.width <= 720 ? 128 : 112) && x < (this.width <= 720 ? this.width * 0.72 : 440) && b.id !== this.focus && !ring) show = false; // the heading is there
      if (on && !hidden) this.screen.push({ id: b.id, x, y, r: ang });
      // In an experiment the path trails behind the body: the name goes on the side it is moving to.
      const was = this.seenAt.get(b.id); const side = this.sides.get(b.id) ?? 1; let to = side; if (was && s.lines === 'paths') { const mx = x - was; if (Math.abs(mx) > 0.12) to = mx < 0 ? -1 : 1; const v = (this.sway.get(b.id) ?? side) * 0.96 + to * 0.04; this.sway.set(b.id, v); to = v > 0.4 ? 1 : v < -0.4 ? -1 : side; } else if (s.lines !== 'paths') to = 1; if (ring) to = 1;
      this.seenAt.set(b.id, x); this.sides.set(b.id, to);
      const long = el.offsetWidth || 40; if (to > 0 && x + ang + 12 + long > this.width && x - ang - 12 - long > 0) to = -1; else if (to < 0 && x - ang - 12 - long < 0) to = 1; // never cut at the edge
      const lx = to > 0 ? x + ang + 8 : x - ang - 8 - long, ly = y - 6; if (show && used.some((u) => Math.abs(u.x - lx) < 58 && Math.abs(u.y - ly) < 14)) show = false; if (show) used.push({ x: lx, y: ly });
      el.style.opacity = show ? '1' : '0'; el.classList.toggle('me', b.id === this.focus || s.note?.id === b.id); el.classList.toggle('ring', ring); el.classList.toggle('says', s.note?.id === b.id);
      if (show) el.style.transform = `translate(${lx.toFixed(1)}px, ${ly.toFixed(1)}px)`;
    }
    for (const [id, el] of this.labels) if (!s.bodies.some((b) => b.id === id)) { el.remove(); this.labels.delete(id); }
    this.screen.push(...this.outside.draw(this.camAt, this.dist, f, this.camera, this.width, this.height, used, !!this.cast));
  }
}

/** A star that came in from outside has no life story here, only what it is now. */
export function stateOf(b: Body): StarState {
  const R = b.r / SUN_R; const T = b.T ?? 5772;
  return { age: 0, phase: b.kind === 'whitedwarf' ? 'whitedwarf' : b.kind === 'neutron' ? 'neutron' : R > 12 && T < 6000 ? (R > 300 ? 'agb' : 'redgiant') : 'main', mass: b.m, R, L: b.L ?? 1, T, core: 0, wind: 0 };
}
