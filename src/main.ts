import { LIST, sinceList } from './physics/belt';
import { KMS, lapOf, thrown, wayOf } from './physics/throw';
import './style.css';
import type { Vector3 } from 'three';
import { AU_KM, GM, SUN_R, YEAR_S, type Blast, type Body, type Death, type LogLine, type StarState, type StarTrack, type UiModel, type V3, type WorldEvent } from './types';
import { Director } from './director';
import { Shots } from './shots';
import { makeTrack, plainPhase } from './physics/star';
import { World, kindle, lifeOrbits, mainStar, rocheDistance, solarSystem } from './physics/world';
import { EXPERIMENTS, REAL_STARS, holeMass, setStarMass, type Params } from './physics/experiments';
import { factsFor, far, fromTo, orbitOf, plain, span, tell } from './physics/facts';
import { Stage, isSun, stateOf } from './stage';
import { makeUi } from './ui/ui';
import { makeCinema } from './ui/cinema';
import { Movie, dark, guideAt, moment, type Film } from './films/film';
import { Tear, type Torn } from './physics/torn';
import { FILMS } from './films/index';
import { fmtAge } from './ui/ribbon';
import type { Place } from './physics/place';
import { GALAXY, PLACES as ALL_PLACES } from './physics/places';
import { fromSky, sunFromCentre } from './scene/galaxy';
import { LY } from './scene/outside';
import { SHOWS } from './shows/index';
import { GOALS, type Goal } from './goals';
import { makeToday } from './today';
import { Twin } from './physics/twin';
import { canDraw, cannot, watch } from './trouble';
import { TOUR } from './tour';
import { zoneOf, type Zone } from './physics/life';
import { Smears } from './physics/smear';
import { fit, upright } from './screen';
import { casesOf, fromAddress, toAddress, type Known, type View } from './address';
import { Host } from './shows/host';
import { add, forecast, pack, unpack, type Part } from './physics/build';
import { Tape, onBar, between as pathBetween, type Key } from './tape';

const SUN_AGE = 4.57e9;
const DAY = 1 / 365.25;
const HOME: Place = { id: 'solar', name: 'Solar system', line: 'Our own Sun, its planets and the moons that are worlds of their own.', lightYears: 0, ra: 0, dec: 0, star: { birthMass: 1, age: SUN_AGE }, bodies: solarSystem, frame: 105, rate: 3 * DAY, assumed: '' };
const PLACES: Place[] = ALL_PLACES.map((p) => (p.id === 'solar' ? HOME : p)).sort((a, b) => a.lightYears - b.lightYears);
const WAYS = [...PLACES, GALAXY];
/** Where a place stands in the galaxy: light years from its centre, scene axes. */
const stands = (p: Place): Vector3 => (p.lightYears > 0 ? fromSky(p.ra, p.dec, p.lightYears) : sunFromCentre());
/** What is not measured there, said on the screen. */
const assumed = (p: Place): string => `${p.star ? `${p.assumed} ` : ''}${p.lightYears > 10 ? 'The stars far behind are the ones seen from Earth.' : ''}`.trim();
const settle = (): void => stage.outside.settle(stands(sim.here), PLACES.filter((p) => p !== sim.here).map((p) => ({ id: p.id, name: p === HOME ? 'The Sun' : p.name, at: stands(p) })));
const HOUR = DAY / 24;
const LIVE_MAX = 100; // years a second: faster than this, time runs by the star's life
const CALM = 3 * DAY;
const big = !matchMedia('(pointer: coarse)').matches && innerWidth > 800;

/** Everything the simulation knows. */
const sim = {
  did: null as { id: string; set: Params } | null, // the experiment that is running, as it was started
  here: HOME,
  came: Date.now(), // when the visitor came to this place, and how many years have passed there since
  stayed: 0,
  mode: 'live' as 'live' | 'life',
  disturbed: false,
  title: '',
  mass: 1,
  track: makeTrack(1) as StarTrack,
  widest: 1, // solar radii, the largest this star ever gets
  age: SUN_AGE,
  drawnAge: SUN_AGE,
  since: 0, // years since the experiment began
  phase: 0, // years the planets have gone round, in life mode
  rate: CALM,
  rateNow: CALM,
  playing: true,
  show: false, // the star's end is being shown: time finds its own pace
  gravity: 1,
  world: new World(solarSystem(Date.now()), big ? 6000 : 2500),
  selected: 'sun',
  log: [] as LogLine[],
  seenEvents: 0,
  freeze: null as StarState | null, // the star's state while an experiment runs
  ghost: null as Body | null, // a star that was taken away and whose last light is still on its way
  pin: null as { id: string; off: V3; drag: boolean } | null, // a body held by hand, and where from the body it is measured from
  old: null as { star: Body; bodies: Body[] } | null, // the planets' orbits before the visitor changed something
  fly: '', // what would become of the held body if it were let go now
  hint: 0, // until when the hole says that it can be moved
  story: null as { rate: number; dark: number } | null, // the Sun has gone: when its last light has passed, show the whole system
  real: new Map<string, { m: number; r: number; T?: number }>(), // what bodies weighed before the visitor changed them
  own: false, // the experiment is only another star, whose life the ribbon shows
  twin: null as Twin | null, // the same bodies once more, one of them moved by a little
  mixed: false, // something else than the star was changed: the bar at the bottom shows the film of the experiment
  near: '', // the planet that the experiment is about, with what is round it
  base: 1, // Suns: the star whose weight is "as it really is" on the dial
  wait: 0, // seconds until time starts, while the camera flies to its place
  slow: null as { rate: number; t: number } | null, // something has just broken: time runs slowly for a moment so that it can be seen
  slowed: 0,
  tour: -1, // the stop of the guided walk, or none
  goal: null as { n: number; held: number; state: 'open' | 'won' | 'lost'; say: string; why: string } | null, // what the visitor tries to bring about
  byHand: false, // something was moved, changed, added or taken away since the start: a link then carries every body
  taken: new Set<string>(), // bodies taken away by hand: they leave the list as well
  touched: new Set<string>(), // bodies the visitor has changed or moved by hand since the start
  zone: false, // show where water stays liquid
  zoneWant: 0, // how far back the camera stands for it: only moved when the ring has outgrown the picture
  belt: false, // the asteroids were asked for: the heading tells what they are
  follow: '', // the camera keeps this visitor and the star in one view
  guest: null as { id: string; min: number; first: number; year: number; said: boolean; lost?: string[] } | null, // somebody passes by: what is left afterwards
  gone: [] as string[], // planets the star has taken, in life mode
  wideAt: 0, // when the camera steps back after the star was changed
  zoomed: false,
};
let start = sim.world.clone().bodies; // the planets as they are today
let life = lifeOrbits(start, sim.track, SUN_AGE);

const widestOf = (t: StarTrack): number => { let r = 0; for (const st of t.stages) { const to = Math.min(st.to, t.death.age * (1 - 1e-9)); if (st.from >= to) break; for (let i = 0; i <= 60; i++) r = Math.max(r, t.at(st.from + ((to - st.from) * i) / 60).R); } return r; };
sim.widest = widestOf(sim.track);

const ui = makeUi(document.getElementById('ui')!, {
  setAge, setMass, select, run, reset, setGravity, setBody, setHole, addBody, takeAway, forecast: (p) => forecast(sim.world, p), watchEnd,
  puzzle: { open: () => void today.open(), leave: () => { const set = today.model()?.state === 'set'; today.leave(); if (set) reset(); }, set: (id, v) => today.set(id, v), go: () => today.go(), back: () => today.back(), help: () => today.help(), share: () => today.share() }, place, letGo, go, standOn, address, openShow, closeShow, film: (id) => void playFilm(id), starEnd, setShow: (p) => void host.set(p), seekShow: (at) => host.seek(at), hearShow: () => host.hear(), tour, zone, belt, goal,
  undo, setPlaying: (on) => { sim.playing = on; }, rewind: (at) => { if (!sim.disturbed) return; if (!tape.past) ownRate = sim.rate; tape.seek(at, sim.world); },
  setRate: (r) => { sim.show = false; sim.rate = sim.disturbed ? Math.min(r, LIVE_MAX) : r; },
});
if (!canDraw()) { cannot(); throw new Error('No WebGL 2 here'); }
const stage = new Stage(document.getElementById('view') as HTMLCanvasElement, document.getElementById('labels')!, big, (e) => ui.wantsPointer(e));
const host = new Host(stage, big);
/** The camera of an experiment, until the visitor takes it. */
const director = new Director(), shots = new Shots(); let directed = false, filmed = 0, filmRate = 0; // filmRate: the experiment's own speed of time
/** A film of the event: it drives time and the camera (src/films). */
const movie: Movie = new Movie(() => filmOver());
const cinema = makeCinema(document.getElementById('ui')!, movie, { pause: () => { sim.playing = !sim.playing; }, skip: () => endFilm() });
stage.onTake = () => { directed = false; director.stop(); };
stage.onZoom = () => { sim.zoomed = true; sim.follow = ''; sim.wideAt = 0; sim.story = null; };
stage.onPick = (id) => { if (id.startsWith('place:')) return go(id.slice(6)); select(id); ui.picked(); };
stage.canGrab = (id) => { const b = sim.world.body(id); return !!b && !!about(b); };
stage.onGrab = (id) => {
  undos.push({ film: tape.film, first: !sim.disturbed }); if (undos.length > 25) undos.shift();
  begin(`Moving ${name(id)}`); sim.byHand = true; sim.touched.add(id); sim.hint = 0; sim.story = null; const b = sim.world.body(id)!; const c = about(b); if (!c) return undefined;
  sim.selected = id; sim.zoomed = true; sim.follow = ''; sim.wideAt = 0; sim.pin = { id, off: less(b.pos, c.pos), drag: true }; return c;
};
stage.onDrag = (id, to) => { const c = sim.pin?.id === id && about(sim.world.body(id)!); if (c) { sim.pin!.off = less(to, c.pos); hold(); aimNow(); } };
stage.onDrop = (id, hand) => {
  const b = sim.world.body(id), c = b && about(b); sim.fly = ''; if (!b || !sim.pin || sim.pin.id !== id) return; sim.pin.drag = false; const v = hand && c && thrown(b, c, hand.au, hand.px, sim.gravity); if (!v) { if (circles(b)) letGo('orbit'); return; }
  // Thrown: real speeds are far too slow to see, so time runs as fast as it takes for one circle there to last some 13 seconds
  const lap = lapOf(b, c, sim.gravity); letGo('throw', v); if (lap / sim.rate > 30 || lap / sim.rate < 6) sim.rate = Math.min(LIVE_MAX, lap / 13); sim.playing = true; sim.log.push({ when: sim.since > 0 ? span(sim.since) : '', text: `You throw ${name(id)}: ${speedOf(v)}.` });
};
const speedOf = (v: V3): string => { const s = Math.hypot(...v) * KMS; return s > 3000 ? `${plain(s / 2997.92458)}% of the speed of light` : `${plain(s)} km/s`; };
/** Where the held body would go if the hand let it go now: a line in the picture and a few words beside it. */
function aimNow(): void {
  const p = sim.pin, b = p?.drag ? sim.world.body(p.id) : undefined, c = b && about(b), h = stage.hand(), v = b && c && h && thrown(b, c, h.au, h.px, sim.gravity); if (!b || !c || !v) { stage.aim = null; sim.fly = ''; return; }
  const w = wayOf(sim.world.bodies, b, c, v, sim.gravity, undefined, big ? 700 : 400, line0); stage.aim = { points: w.points, n: w.n, from: c.id, sure: w.end !== 'close' };
  sim.fly = `${speedOf(v)}, ${w.end === 'hits' ? `it hits ${name(w.by!.id)}` : w.end === 'close' ? `it all but hits ${name(w.by!.id)}` : w.end === 'leaves' ? 'it leaves for good' : `it stays with ${name(c.id)}`}`;
}
const line0 = new Float64Array(3 * 240); let undos: { film: number; first: boolean }[] = []; // moments before something was taken in hand
/** Take back the last thing that was moved or thrown by hand. */
function undo(): boolean {
  const u = undos.pop(); if (!u || !sim.disturbed || stage.aim) return false; if (!u.first && u.film > tape.end) return undo();
  if (u.first) { const eye = { focus: stage.focus, want: stage.want, yaw: stage.yaw, pitch: stage.pitch }; reset(); if (has(eye.focus)) { select(eye.focus); stage.look(eye.focus, eye.want); } stage.yaw = eye.yaw; stage.tilt(eye.pitch); }
  else { rewindTo(u.film); sim.pin = null; if (tape.past) cut(); }
  ui.say('Taken back.'); return true;
}

const home = (): boolean => sim.here.id === 'solar';
const lives = (): boolean => !!sim.here.star;
/** The star of this place, or the black hole or dead star in its middle. */
const main0 = (): Body => start.find((b) => b.id === 'sun') ?? start.find((b) => b.kind === 'hole') ?? start.reduce((a, b) => (b.m > a.m ? b : a));
const sun = (): Body | undefined => sim.world.bodies.find((b) => b.id === 'sun');
const has = (id: string): boolean => sim.world.bodies.some((b) => b.id === id);
const apart = (a: V3, b: V3): number => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const less = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const circles = (b: Body): boolean => b.kind === 'planet' || b.kind === 'moon'; // what goes round by itself when it is put somewhere
/** Writes what the star is now into the body that gravity uses. */
function dress(b: Body, s: StarState): void {
  b.m = s.mass; b.r = s.R * SUN_R; b.T = s.T; b.L = s.L;
  b.kind = s.phase === 'hole' ? 'hole' : s.phase === 'neutron' ? 'neutron' : s.phase === 'whitedwarf' ? 'whitedwarf' : 'star';
}
const smears = new Smears(); // the planets that go round too fast to see
const phaseAt = (age: number): Body[] => { const b = life.bodiesAt(age, sim.phase); const s = b.find((q) => q.id === 'sun'); if (s) dress(s, sim.track.at(age)); return b; };
const newWorld = (bodies: Body[]): World => new World(bodies, big ? 6000 : 2500);

// ---------------------------------------------------------------- what the visitor can do
/** Go to an age of the star. Any experiment ends: the ribbon is the star's own undisturbed life. */
function setAge(age: number): void {
  if (!lives()) return;
  if (sim.disturbed) fresh(); else if (sim.mode === 'live') rebase();
  sim.show = false; sim.age = Math.max(0, age); sim.mode = 'life'; sim.zoomed = false; sim.wideAt = 0;
  sim.world.bodies = phaseAt(sim.age);
}
/** The planets go on from where they are now. */
function rebase(): void {
  if (sim.mass === sim.here.star?.birthMass) { life = lifeOrbits(sim.world.clone().bodies, sim.track, sim.age); sim.phase = 0; }
}
function watchEnd(): void {
  if (!lives()) return;
  const d = sim.track.death; const last = [...sim.track.stages].reverse().find((s) => s.from < d.age)!;
  const lead = Math.min((d.age - last.from) * 0.4, d.how === 'planetary' || d.how === 'quiet' ? Infinity : 300);
  setAge(d.age - lead); select('sun'); sim.playing = true; sim.show = true;
  if (sim.rate < 1e5) sim.rate = 1e5;
}
function fresh(): void {
  undos = []; sim.fly = ''; sim.touched.clear(); sim.taken.clear(); sim.byHand = false; sim.did = null; sim.disturbed = false; sim.title = ''; sim.gravity = 1; sim.log = []; sim.since = 0; sim.freeze = null; sim.seenEvents = 0; sim.ghost = null; sim.pin = null; sim.old = null; sim.story = null; sim.hint = 0; sim.own = false; sim.wait = 0; sim.slow = null; sim.follow = ''; sim.guest = null; sim.wideAt = 0; sim.show = false; sim.twin = null; sim.real.clear();
  sim.world = newWorld(lives() ? phaseAt(sim.age) : start.map((b) => ({ ...b, pos: [...b.pos], vel: [...b.vel] }))); stage.clear(); smears.clear(); stage.turnWith = null;
  if (!has(sim.selected)) select(main0().id);
}
/** From here on, only gravity decides. */
function begin(title: string, own = false): void {
  if (!sim.disturbed) {
    const now = stateNow();
    sim.world = newWorld(sim.world.clone().bodies); sim.world.gravity = sim.gravity;
    sim.since = 0; sim.seenEvents = 0; sim.log = []; sim.freeze = now; stage.history.clear();
    for (const b of sim.world.bodies) sim.real.set(b.id, { m: b.m, r: b.r, T: b.T });
    const s = mainStar(sim.world); // remember how it was, relative to the star
    sim.old = s ? { star: { ...s }, bodies: sim.world.bodies.filter((b) => b.kind === 'planet').map((b) => ({ ...b, pos: less(b.pos, s.pos), vel: less(b.vel, s.vel) })) } : null;
    if (sim.rate > 1) sim.rate = CALM;
    sim.mixed = false; sim.near = ''; tape.start(); for (const w of stage.dust) w.begin(beltNow(), sim.world.frame);
  } else { if (tape.past) cut(); tape.touch(title === OWN ? '' : title.replace(/^Moving /, 'You move ').replace(/^Changing /, 'You change ').replace(/^Another strength.*/, 'You change gravity').replace(/^(The Sun|A star).*/, 'You change the star')); }
  if (!own) sim.mixed = true; if (sim.twin) { sim.twin = null; sim.log.push({ when: span(sim.since), text: 'The second run ends here: it does not have what you change now.' }); }
  sim.own = own; sim.mode = 'live'; sim.disturbed = true; sim.title = title; sim.playing = true; sim.show = false;
}
function setMass(m: number, base?: number): void {
  if (!lives()) return; sim.touched.add('sun'); sim.base = base ?? sim.here.star!.birthMass; const own = sim.here.star!.birthMass; const called = home() ? 'The Sun' : main0().name;
  // The star is swapped for one of the new mass, as far through its life as the old one was.
  const through = Math.min(0.98, sim.age / sim.track.death.age);
  begin(m === own ? `${called} as it really is` : !home() ? `A star of ${many(m, 'Sun')} here instead` : m > 1 ? `The Sun, ${plain(m)} times as heavy` : `The Sun with ${plain(m * 100)}% of its mass`, true); if (sim.rate > 1 || sim.rate < HOUR) sim.rate = CALM;
  sim.mass = m; sim.track = makeTrack(m); sim.widest = widestOf(sim.track); sim.age = through * sim.track.death.age;
  const title = m === own ? sim.here.bodies(sim.came).find((b) => b.id === 'sun')!.name : 'The star'; start.find((b) => b.id === 'sun')!.name = title;
  life = lifeOrbits(start, sim.track, sim.age); sim.phase = 0;
  const s = sim.track.at(sim.age); sim.freeze = s;
  const b = sun(); if (b) { b.name = title; setStarMass(sim.world, m, s); dress(b, s); sim.real.set('sun', { m: b.m, r: b.r, T: b.T }); }
  if (sim.selected === 'sun') { sim.zoomed = false; sim.wideAt = performance.now() + 2600; } // first the star itself, then what it does to the planets
}
function setGravity(g: number): void { begin('Another strength of gravity'); sim.gravity = g; sim.world.gravity = g; }
/** One of the real stars has taken the Sun's place: from here on the ribbon is its life. Birth mass and age are where the star formulas
 *  give the light, heat and mass that are measured. */
const LIVES: Record<string, [birth: number, age: number]> = { proxima: [0.1221, 4.85e9], siriusa: [2.1414, 1.1957e8], vega: [2.2317, 4.9339e8], rigel: [21, 8.3512e6], betelgeuse: [17.528, 1.0406e7], vycma: [28.263, 6.5985e6] };
function adopt(star: string): void {
  const l = LIVES[star], known = REAL_STARS[star], b = sun(); if (!l || !known || !b) return;
  [sim.mass, sim.age] = l; sim.base = sim.mass; sim.track = makeTrack(sim.mass); sim.widest = widestOf(sim.track); sim.drawnAge = sim.age; sim.own = true; sim.mixed = false;
  b.name = start.find((q) => q.id === 'sun')!.name = known.name; life = lifeOrbits(start, sim.track, sim.age); sim.phase = 0; sim.real.set('sun', { m: b.m, r: b.r, T: b.T });
}
function setBody(id: string, c: { m?: number; r?: number }): void {
  if (!has(id)) return;
  if (id === 'sun' && c.m && lives() && isSun(sun()!)) { const base = sim.own ? sim.base : sim.here.star!.birthMass; setMass(Math.min(100, Math.max(0.1, base * c.m)), base); c = { r: c.r }; if (!c.r) return; }
  begin(`Changing ${name(id)}`); sim.byHand = true; sim.touched.add(id); const b = sim.world.bodies.find((q) => q.id === id)!;
  let real = sim.real.get(id); if (!real) sim.real.set(id, (real = { m: b.m, r: b.r }));
  if (c.m) {
    b.m = real.m * c.m;
    const was = start.find((q) => q.id === id)?.kind;
    if (b.kind === 'planet') kindle(b); else if (b.kind === 'star' && was === 'planet' && b.m < 0.078) { b.kind = 'planet'; b.T = undefined; b.L = undefined; }
    if (b.kind === 'hole') b.r = sim.world.horizon(b.m);
  }
  if (c.r && b.kind !== 'hole') {
    const was = b.r; b.r = real.r * c.r; if (stage.focus === id) stage.want = Math.min(Math.max(stage.want, b.r * 3.5), was < b.r ? Infinity : Math.max(stage.want / 8, b.r * 40)); // the camera stands still, so that one sees it grow, until it would no longer fit
    if (isSun(b) && real.T) b.T = real.T * Math.sqrt(real.r / b.r); // its fire gives as much light as before, through a larger or smaller surface
  }
}
const count = (n: number): string => n.toLocaleString('en-US'), dayOf = (day: string): string => new Date(day).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
const many = (x: number, of: string): string => { const n = plain(x); return `${n} ${of}${n === '1' ? '' : 's'}`; };
const cap = (t: string): string => t.charAt(0).toUpperCase() + t.slice(1);
const name = (id: string): string => (sim.world.body(id)?.name ?? sim.world.known.get(id)?.name ?? '').replace(/^The /, 'the ');
/** What a body's distance is counted from. */
function about(b: Body): Body | undefined {
  if (b.kind === 'moon') { const p = sim.world.body(b.parent ?? ''); if (p) return p; }
  const s = mainStar(sim.world); if (s && s !== b) return s;
  return sim.world.bodies.filter((q) => q !== b && isSun(q)).sort((p, q) => q.m - p.m)[0];
}
function place(id: string, au: number, angle?: number): void {
  if (!has(id) || !(au > 0)) return;
  begin(`Moving ${name(id)}`); sim.byHand = true; sim.touched.add(id); const b = sim.world.body(id)!; const c = about(b); if (!c) return;
  const way = less(b.pos, c.pos); const d = Math.hypot(...way) || 1; const turn = ((angle ?? 0) * Math.PI) / 180; sim.hint = 0; sim.story = null;
  const off: V3 = angle === undefined ? [way[0] / d * au, way[1] / d * au, way[2] / d * au] : [Math.cos(turn) * au, Math.sin(turn) * au, 0];
  sim.pin = { id, off, drag: false }; hold();
  if (circles(b)) letGo('orbit');
  else if (!sim.zoomed || stage.focus === id || sim.follow === id) { sim.zoomed = false; stage.look(c.id); sim.follow = id; }
}
/** Where a body stands round what it is measured from, degrees, counted the way the planets go. */
function angleOf(id: string): number | null { const b = sim.world.body(id); const c = b && about(b); return b && c ? ((Math.atan2(b.pos[1] - c.pos[1], b.pos[0] - c.pos[0]) * 180) / Math.PI + 360) % 360 : null; }
/** Keep the body in the visitor's hand where the hand is. Its moons come along. */
function hold(): void {
  const p = sim.pin; if (!p) return; const b = sim.world.body(p.id); const c = b && about(b); if (!b || !c) { sim.pin = null; return; }
  const to: V3 = [c.pos[0] + p.off[0], c.pos[1] + p.off[1], c.pos[2] + p.off[2]]; const move = less(to, b.pos);
  for (const q of sim.world.bodies) if (q === b || q.parent === b.id) { for (let i = 0; i < 3; i++) q.pos[i] += move[i]; stage.history.forget(q.id); }
  if (!circles(b)) b.vel = [...c.vel];
}
/** Whatever was held goes on by itself: from a standstill, or with the speed that keeps it circling, the same way round as before. */
function letGo(how: 'still' | 'orbit' | 'throw' = 'still', v0?: V3): void {
  if (sim.disturbed) { if (tape.past) cut(); tape.touch(how === 'throw' && sim.pin ? `You throw ${name(sim.pin.id)}` : ''); } sim.wait = 0; const p = sim.pin; sim.pin = null; const b = p && sim.world.body(p.id); const c = b && about(b); if (!b || !c) return;
  const r = less(b.pos, c.pos), v = less(b.vel, c.vel); const d = Math.hypot(...r) || 1; let to: V3 = [...c.vel];
  if (how === 'orbit') {
    const cross = (p1: V3, q: V3): V3 => [p1[1] * q[2] - p1[2] * q[1], p1[2] * q[0] - p1[0] * q[2], p1[0] * q[1] - p1[1] * q[0]];
    let n = cross(r, v); if (Math.hypot(...n) < 1e-9 || !circles(b)) n = [0, 0, 1]; let t = cross(n, r); let l = Math.hypot(...t); if (l < 1e-12) { t = [-r[1], r[0], 0]; l = Math.hypot(...t) || 1; }
    const speed = Math.sqrt((GM * sim.world.gravity * (c.m + b.m)) / d); to = [c.vel[0] + (t[0] / l) * speed, c.vel[1] + (t[1] / l) * speed, c.vel[2] + (t[2] / l) * speed];
  }
  if (how === 'throw' && v0) to = [c.vel[0] + v0[0], c.vel[1] + v0[1], c.vel[2] + v0[2]];
  const push = less(to, b.vel); for (const q of sim.world.bodies) if (q === b || q.parent === b.id) for (let i = 0; i < 3; i++) q.vel[i] += push[i];
}
function setHole(id: string, metres: number): void {
  const b = sim.world.body(id); if (!b || b.kind !== 'hole' || !(metres > 0)) return;
  begin(`Changing ${name(id)}`); sim.byHand = true; b.m = holeMass(metres, sim.world.gravity); b.r = sim.world.horizon(b.m); sim.real.delete(id);
}

const OWN = 'Your own system';
/** Put a new body here, on its own path. What is here already stays, with whatever was done to it. */
function addBody(p: Part): Body | null {
  closeShow(); if (stage.stand) standOn(); if (stage.far) return null; const c0 = p.around ? sim.world.body(p.around) : mainStar(sim.world); if (!c0) return null;
  if (tape.past && sim.disturbed && forecast(sim.world, p).no) return null; // nothing is changed, so the film stays whole
  begin(OWN); sim.title = OWN; sim.byHand = true; sim.did = null; sim.story = null; sim.follow = ''; sim.guest = null; sim.hint = 0;
  const says = forecast(sim.world, p), b = says.no ? null : add(sim.world, p); if (!b) return null;
  const c = sim.world.body(c0.id)!, wide = p.au * (1 + (p.stretch ?? 0)); sim.touched.add(b.id); sim.real.set(b.id, { m: b.m, r: b.r, T: b.T }); sim.playing = true;
  sim.log.push({ when: sim.since > 0 ? span(sim.since) : '', mark: `${b.name} added`, weight: 2.5, text: `${b.name}: ${says.text.split('. ').slice(1).join('. ')}` });
  // stand where the new path fits, and let time run so that one sees it go round
  const turn = Math.sqrt(p.au ** 3 / (sim.gravity * (c.m + b.m))), want = Math.max(fit(wide * 2.7, 1.5), c.r * 5); if (turn / sim.rate > 40 || turn / sim.rate < 5) sim.rate = Math.min(LIVE_MAX, turn / 14);
  const same = stage.focus === c.id && stage.want >= want * 0.9 && stage.want < want * 6; sim.selected = b.id; sim.zoomed = true; if (!same) { stage.look(c.id, want); if (Math.abs(stage.pitch) < 0.35) stage.tilt(0.6); }
  return b;
}
/** Take a body away. Without a name: everything that circles the star in the middle. */
function takeAway(id?: string): void {
  const s = mainStar(sim.world), all = id === undefined ? sim.world.bodies.filter((b) => b !== s) : sim.world.bodies.filter((b) => b.id === id); if (!all.length || all.length === sim.world.bodies.length) return;
  closeShow(); if (stage.stand && all.some((b) => b.id === stage.stand!.id)) standOn(); const called = all.length === 1 ? name(all[0].id) : '';
  begin(OWN); sim.title = OWN; sim.byHand = true; sim.did = null; sim.story = null; if (sim.pin && all.some((b) => b.id === sim.pin!.id)) sim.pin = null;
  if (s && all.includes(s) && isSun(s)) sim.ghost = { ...s, pos: [...s.pos], vel: [...s.vel], name: `${s.name}, already gone` }; // its last light is still on its way
  for (const b of all) { sim.touched.add(b.id); sim.taken.add(b.id); sim.world.remove(b.id); stage.history.forget(b.id); }
  if (sim.old) sim.old = { ...sim.old, bodies: sim.old.bodies.filter((b) => !sim.taken.has(b.id)) };
  const left = called ? sim.world.bodies.filter((b) => b.parent === id).map((b) => b.name) : [];
  sim.log.push({ when: sim.since > 0 ? span(sim.since) : '', mark: called ? `${cap(called)} taken away` : 'All taken away', weight: 2.5, text: called ? `${cap(called)} is gone.${left.length ? ` ${left.length > 1 ? 'Its moons fly' : `${left[0]} flies`} on without it.` : ''}` : `Only ${s ? name(s.id) : 'empty space'} is left. Add what you like.` });
  if (has(sim.selected) && has(stage.focus)) return; const host0 = all[0].parent; if (all.length === 1 && host0 && has(host0)) { sim.selected = host0; sim.zoomed = true; stage.look(host0, Math.max(stage.want * 4, frameFor(host0) * 8)); } else if (all.length === 1) selectAll(); else { const m = mainStar(sim.world)!; sim.selected = m.id; sim.zoomed = true; if (!has(stage.focus)) stage.look(m.id, Math.max(stage.want, frameFor(m.id))); }
}
/** Every body as it is now, for a link, and back again. */
function openBodies(text: string): void {
  const all = unpack(text, start); if (!all) return; const s = sim.track.at(sim.age), own = all.find((b) => b.id === 'sun'), w = sim.own;
  if (sim.disturbed) { const g = sim.gravity; fresh(); sim.gravity = g; } // nothing of what ran before stays, but for the star and the gravity that the address has set
  begin(OWN, w); sim.mixed = true; sim.title = OWN; sim.byHand = true; sim.did = null; if (own?.T && lives() && Math.abs(own.T / s.T - 1) < 1e-3) own.T = sim.freeze?.T ?? own.T;
  sim.world = newWorld(all); sim.world.gravity = sim.gravity; sim.real.clear(); for (const b of start) sim.real.set(b.id, { m: b.m, r: b.r, T: b.T }); for (const b of all) if (!sim.real.has(b.id)) sim.real.set(b.id, { m: b.m, r: b.r, T: b.T });
  sim.log = [{ when: '', text: 'Somebody built this by hand and sent you the link. From here on, gravity decides.' }]; sim.rate = CALM;
  ringNew();
  const c = mainStar(sim.world), dist = c ? all.filter((b) => b !== c && b.kind !== 'moon').map((b) => ({ d: apart(b.pos, c.pos), own: !start.some((q) => q.id === b.id) })).sort((a, b) => a.d - b.d) : [];
  if (c) { // everything that was added must be in the picture, and of the rest what still can be told apart
    const wide = dist.reduce((s, q) => (q.own || q.d < 30 * dist[0].d ? Math.max(s, q.d) : s), 0); sim.selected = c.id; sim.zoomed = true; stage.look(c.id, Math.max(c.r * 6, fit(wide * 2.7, 1.5))); stage.tilt(0.6); if (wide) sim.rate = Math.min(LIVE_MAX, Math.max(CALM, Math.sqrt(wide ** 3 / (sim.gravity * c.m)) / 30));
    for (const b of start) if (!has(b.id)) sim.taken.add(b.id); if (sim.old) sim.old = { ...sim.old, bodies: sim.old.bodies.filter((b) => !sim.taken.has(b.id)) };
  }
}

function run(id: string, params: Params = {}): void {
  const x = EXPERIMENTS.find((q) => q.id === id); if (!x || (!home() && !ANYWHERE.has(id))) return; walkOff();
  if (sim.did?.id === 'swap-star') reset(); else if (sim.disturbed) fresh(); sim.rate = CALM; // the next experiment has our own Sun again
  const before = mainStar(sim.world);
  begin(x.title); sim.did = { id, set: params }; tear.clear(); if (id === 'hole-earth') stage.readyWreck();
  x.apply(sim.world, params, { track: sim.track, age: sim.age });
  sim.gravity = sim.world.gravity; sim.rate = x.pace?.(params) ?? x.rate; if (!has('saturn')) ringNew();
  if (id === 'three-body') { sim.old = null; for (const b of start) if (!has(b.id)) sim.taken.add(b.id); sim.twin = new Twin(sim.world, 'sun-c', Math.max(params.start === 'rest' ? 1000 : 1, Number(params.moved ?? 1000)), AU_KM); sim.mixed = true; }
  if (id === 'sun-gone' && before) sim.ghost = { ...before, pos: [...before.pos], vel: [...before.vel], name: `${before.name}, already gone` };
  sim.log = [{ when: '', text: home() ? x.line : id === 'sun-gone' ? 'Gravity travels at the speed of light: the near ones notice first, the far ones later.' : inPlace(x.line) }];
  if (!home()) sim.title = inPlace(x.title);
  if (id === 'swap-star') adopt(String(params.star ?? 'betelgeuse'));
  if (['hole-earth', 'moon-falls', 'giant-moon', 'moon-ring'].includes(id)) sim.near = 'earth';
  frame(id, params); sim.wait = 1.4; opening(id, params); if (home()) { directed = true; filmed = 0; filmRate = sim.rate; stage.turned = false; shots.begin(); director.stop(); }
  if (id === 'hole') sim.hint = performance.now() + 9000;
  sim.story = id === 'sun-gone' && home() ? { rate: sim.rate, dark: 0 } : null;
}
/** The first line under the picture: what was really done, with its numbers. */
function opening(id: string, p: Params): void {
  const h = sim.world.body('hole'), s = mainStar(sim.world); const say = (text: string): void => { sim.log.push({ when: '', text }); };
  if (id === 'hole' && h) {
    const c = about(h); const d = c ? apart(h.pos, c.pos) : 0; const near = Math.max(Number(p.distance ?? 2), (h.r * 6)); const sunName = c ? name(c.id) : middle();
    const how = p.motion === 'passing by' ? `on its way in. At its closest it will be ${far(near)} from ${sunName}` : p.motion === 'in orbit' ? `circling ${far(d)} from ${sunName}` : `standing still, ${far(d)} from ${sunName}`;
    sim.log = [{ when: '', text: `A black hole as heavy as ${h.m > 0.02 ? many(h.m, 'Sun') : many(h.m / 3.0034896e-6, 'Earth')} and ${far(2 * h.r)} wide, ${how}.` }];
  }
  if (id === 'three-body') { const k = sim.twin!.km; say(`${p.start === 'triangle' ? 'As long as all three keep their places to a hair, they turn like this for ever. Nothing in nature is that exact.' : p.start === 'rest' ? 'White dwarfs of 0.6, 0.8 and 1 Sun, let go at the same moment.' : 'Earth starts one AU from its own Sun, as today, but two more suns are near.'} The faint lines are a second run: all the same, but one star starts ${moved()} farther on${p.start === 'rest' ? '' : k < 1390 ? ', less than a thousandth of its own width' : ''}.${p.start === 'rest' && Number(p.moved ?? 1000) < 1000 ? ' With less, the rounding of the computer would count as much as the move.' : ''}`); }
  if (id === 'push-earth') { const o = orbitOf(sim.world, 'earth'); if (o) say(o.bound ? `Not enough to leave: Earth now needs ${span(o.years)} for one turn and comes back.` : 'That is enough: Earth will not come back.'); }
  const passing = id === 'second-sun' ? 'star' : id === 'rogue' ? 'rogue' : id === 'hole' && p.motion === 'passing by' ? 'hole' : ''; const g = sim.world.body(passing);
  if (g && s) { const d = apart(g.pos, s.pos); sim.guest = { id: passing, min: d, first: d, year: sim.old?.bodies.find((b) => b.id === 'earth') ? 1 : 0, said: false }; sim.follow = passing === 'rogue' ? '' : passing; }
  else if (id === 'hole') sim.follow = 'hole';
}
/** When a visitor has gone again: what it has left behind. */
function farewell(): void {
  const g = sim.guest, v = g && sim.world.body(g.id), s = mainStar(sim.world); if (!g || g.said) return; if (!v || !s || v === s) { sim.guest = null; return; }
  const d = apart(v.pos, s.pos); if (d < g.min) { g.min = d; return; } if (d < Math.max(3 * g.min, 0.8 * g.first)) return;
  g.said = true; const lost: string[] = []; for (const b of sim.world.bodies) if (b.kind === 'planet') { const o = orbitOf(sim.world, b.id); if (o && !o.bound) lost.push(name(b.id)); }
  const e = g.year ? orbitOf(sim.world, 'earth') : null; const words = [`${v.name} is leaving. It came as close as ${far(g.min)}.`];
  if (e?.bound) words.push(Math.abs(e.years - 1) < 0.002 && e.e < 0.03 ? 'Earth goes on almost as before.' : `Earth now needs ${span(e.years)} for one turn, between ${far(e.a * (1 - e.e))} and ${far(e.a * (1 + e.e))} from ${name(e.around.id)}.`);
  if (lost.length) words.push(`Lost: ${lost.join(', ')}.`); g.lost = sim.world.bodies.filter((b) => b.kind === 'planet' && orbitOf(sim.world, b.id)?.bound === false).map((b) => b.id);
  sim.log.push({ when: span(sim.since), text: words.join(' '), mark: `${v.name} is leaving`, weight: 2 });
}
/** Keep the visitor and the star in one view: closer in as it comes closer. The visitor's own zoom ends this. */
function follow(): void {
  const b = sim.follow ? sim.world.body(sim.follow) : undefined; const c = b && about(b); if (!b || !c || stage.focus !== c.id || sim.guest?.said) { if (sim.follow && sim.wait <= 0) sim.follow = ''; return; }
  stage.want = Math.max(fit(apart(b.pos, c.pos) * 2.8, 1.6), c.r * 7, b.r * 14);
}
/** Where the camera stands when an experiment starts: far enough back to see what it does. */
function frame(id: string, p: Params): void {
  const n = (k: string, or: number): number => { const v = Number(p[k] ?? or); return Number.isFinite(v) ? v : or; };
  const s = mainStar(sim.world); const at = (id2: string, want: number, sel = id2): void => { sim.selected = has(sel) ? sel : has(id2) ? id2 : sim.world.bodies[0].id; sim.zoomed = true; stage.look(id2, want); };
  const near = 400_000 * 1.9 / AU_KM; const main = s?.id ?? '';
  stage.tilt(0.5);
  if (!home()) { // elsewhere everything has another size: stand where the whole place fits
    const h = sim.world.body('hole'); const d = h && s ? apart(h.pos, s.pos) : 0;
    return id === 'sun-gone' ? (sim.selected = sim.world.bodies[0].id, sim.zoomed = true, stage.look('', sim.here.frame)) : at(main, Math.max(sim.here.frame, (id === 'hole' ? Math.max(n('distance', 2), (h?.r ?? 0) * 6, d) : id === 'second-sun' ? n('closest', 2) : 0) * 2.9), h ? 'hole' : main);
  }
  switch (id) {
    case 'hole': { const h = sim.world.body('hole'); const d = Math.max(n('distance', 2), (h?.r ?? 0) * 6); if (h && s && apart(h.pos, s.pos) > 0) stage.face(h.pos, s.pos, upright() ? -0.4 : -0.9, true); return at(main, fit(Math.max(3.6, d * 2.9), 1.6), 'hole'); }
    case 'hole-earth': case 'moon-falls': case 'giant-moon': if (s && has('earth')) stage.face(s.pos, sim.world.body('earth')!.pos, 0.7, true); sim.follow = id === 'moon-falls' ? 'moon' : ''; return at('earth', fit(id === 'giant-moon' ? near * 1.3 : near, 2), id === 'moon-falls' ? 'moon' : 'earth');
    case 'moon-ring': if (s && has('earth')) stage.face(s.pos, sim.world.body('earth')!.pos, 0.7, true); return at('earth', (n('distance', 14000) * 6.5) / AU_KM);
    case 'sun-gone': { stage.tilt(0.12); if (sim.ghost && has('earth')) stage.face(sim.world.body('earth')!.pos, sim.ghost.pos, 0.3, true); return at('earth', (6371 * 7) / AU_KM); }
    case 'second-sun': return at(main, fit(Math.max(7, n('closest', 2) * 4), 1.7));
    case 'swap-star': return at(main, Math.max(4, (s?.r ?? 0) * 4.6));
    case 'jupiter-star': return at(main, fit(15, 1.8), 'jupiter');
    case 'rogue': return at(main, fit(3.6, 1.6), 'rogue');
    case 'twin-earth': { stage.tilt(1.25); stage.turnWith = 'earth'; const e = sim.world.body('earth'); if (e && s) { stage.yaw = Math.atan2(e.pos[1] - s.pos[1], e.pos[0] - s.pos[0]); } return at(main, fit(4, 1.5), 'earth'); }
    case 'three-suns': stage.tilt(1.1); return at('', fit(n('size', 0.2) * 3.4, 1.6), 'sun');
    case 'three-body': stage.tilt(1.2); return at('', fit(p.start === 'triangle' ? 2.4 : p.start === 'rest' ? 10 : 17, 1.6), has('earth') ? 'earth' : 'sun');
    case 'stop-earth': case 'push-earth': return at(main, fit(id === 'push-earth' ? 6 : 3.2, 1.6), 'earth');
    case 'half-sun': return at(main, fit(7, 1.6));
    default: return at(main, fit(3.6, 1.6));
  }
}
function reset(): void {
  walkOff();
  const p = sim.here; const star = p.star ?? { birthMass: 1, age: SUN_AGE };
  sim.mass = star.birthMass; sim.track = makeTrack(star.birthMass); sim.widest = widestOf(sim.track); sim.age = sim.drawnAge = star.age; sim.phase = 0; sim.came = Date.now(); sim.stayed = 0; sim.gone = [];
  start = p.bodies(sim.came); if (p.star) life = lifeOrbits(start, sim.track, star.age); sim.selected = main0().id; fresh();
  sim.mode = 'live'; sim.rate = p.rate; sim.playing = true;
  if (home()) { sim.zoomed = false; select('sun'); stage.tilt(0.16); } else { stage.look(main0().id, wideAt(p)); stage.tilt(0.55); sim.zoomed = true; sim.log = [{ when: '', text: p.line }, { when: '', text: assumed(p) }].filter((l) => l.text); }
}
const fadeIn = (): void => void document.getElementById('view')!.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 1100, easing: 'ease' });
/** One of the big events. The place stays as it is and waits. */
async function openShow(id: string, params?: Params): Promise<boolean> { const ok = await host.open(id, params); if (ok) { sim.playing = true; fadeIn(); } return ok; }
function closeShow(): void { eventTicket++; if (movie.film && 'show' in movie.film.of) { movie.end(); stage.guide = null; stage.cast = null; } if (!host.show && !host.busy) return; host.close(); fadeIn(); }
/** The zone round the star of this place where water can stay liquid, as the star is now. */
function zoneNow(): { z: Zone; at: V3; up: V3 } | null {
  const s = sim.zone && !stage.far && !stage.stand ? mainStar(sim.world) : undefined; if (!s || !isSun(s) || s.kind === 'neutron') return null; const st = stateFor(s), z = zoneOf(st.L, st.T); if (!z || z.outer < s.r) return null;
  const up: V3 = [0, 0, 0]; for (const b of sim.world.bodies) if (b.kind === 'planet') { const r = less(b.pos, s.pos), v = less(b.vel, s.vel), n = [r[1] * v[2] - r[2] * v[1], r[2] * v[0] - r[0] * v[2], r[0] * v[1] - r[1] * v[0]], l = Math.hypot(...n); if (l > 0) for (let i = 0; i < 3; i++) up[i] += n[i] / l; }
  return { z, at: s.pos, up: Math.hypot(...up) > 0.1 ? up : [0, 0, 1] };
}
/** Today's puzzle ends when the visitor begins something else. */
const today = makeToday(() => lab, (t) => ui.say(t));
function walkOff(): void { if (!today.busy) today.leave(); }
/** Something to bring about: start it, or without a name leave it. Everything stays as it is then. */
function goal(id?: string): void {
  walkOff();
  const n = GOALS.findIndex((g) => g.id === id); if (n < 0) { sim.goal = null; return; }
  sim.tour = -1; sim.goal = null; GOALS[n].start(lab); sim.goal = { n, held: 0, state: 'open', say: '', why: '' };
}
/** Is it done? Asked again after every step, `years` after the last time. */
function judge(years: number): void {
  const q = sim.goal; if (!q || q.state !== 'open') return; const g = GOALS[q.n], s = g.see(lab); const inHand = !!sim.pin && !g.hand; q.held = s.ok && !inHand && sim.disturbed ? q.held + years : 0;
  q.say = s.ok && inHand ? `${s.say} Let go of ${name(sim.pin!.id)} first.` : s.ok && g.hold >= 1 ? `${s.say.replace(/\.$/, '')}: ${Math.floor(Math.min(q.held, g.hold))} of ${g.hold} years.` : s.ok && !inHand && sim.disturbed && g.hold < 1 ? `${s.say} Good. Now let time run.` : s.say;
  if (s.lost) { q.state = 'lost'; q.why = s.lost; } else if (s.ok && q.held >= g.hold) { q.state = 'won'; q.why = g.learned; try { localStorage.setItem(`done:${g.id}`, '1'); } catch { /* not allowed to keep anything */ } }
}
const rulesOf = ({ id, title, text, win, may, over, hint }: Goal) => ({ id, title, text, win, may, over, hint });
const wasDone = (id: string): boolean => { try { return localStorage.getItem(`done:${id}`) === '1'; } catch { return false; } };
const zoneFit = (z: Zone): number => z.outer * (upright() ? 5 : 3.4);
function zone(on = !sim.zone): void {
  sim.zone = on; if (!on) return; const q = zoneNow(); const s = mainStar(sim.world); if (!q || !s) return;
  const all = zoneFit(q.z); sim.zoneWant = all; if (stage.focus !== s.id || stage.want < all * 0.5 || stage.want > all * 3.5) { sim.selected = s.id; sim.zoomed = s.id !== 'sun' || sim.disturbed; stage.look(s.id, all); stage.tilt(0.72); }
}
/** The asteroids, all of them in one view. */
function belt(): void { const s = mainStar(sim.world); sim.story = null; sim.follow = ''; if (s) sim.selected = s.id; stage.look(s ? s.id : '', upright() ? 13 : 8.5); stage.tilt(0.8); sim.zoomed = sim.belt = true; }
/** The asteroids, or null where there are none: they are drawn in our own solar system of today, and while something is being tried out there. */
function rocks(): { shown: number; seen: boolean; told: boolean } | null {
  const w = stage.swarm; if (!w?.count || !home() || stage.far || stage.stand || host.show || Math.abs(sim.mass - 1) >= 0.01 || !(sim.disturbed || sim.mode === 'live')) return null;
  const seen = w.mesh.visible; return { shown: w.count, seen, told: seen && sim.belt && !sim.disturbed };
}
/** What the fine dots in the picture are, for the quiet line above the ruler. */
function dots(): UiModel['dots'] {
  const r = rocks(), ring = stage.ring; if (stage.stand || host.show) return null;
  if (ring?.points.visible) return { text: `Each dot ${ring.left > 0.99 ? 'in the ring' : 'of the ring'} stands for countless pieces of ice`, about: 'saturnring' };
  return r?.seen && !r.told ? { text: `The fine dots are real asteroids: ${count(r.shown)} of the ${count(LIST.known)} known`, about: 'asteroids' } : null;
}
/** Which worlds the zone holds. */
function zoneSays(): string {
  const q = zoneNow(); if (!q) return sim.zone && !stage.far && !stage.stand ? mainStar(sim.world)?.kind === 'neutron' ? ' No life zone is worked out for a dead star like this.' : ' Water could stay liquid nowhere here.' : '';
  const inside = sim.world.bodies.filter((b) => b.kind === 'planet' && apart(b.pos, q.at) >= q.z.inner && apart(b.pos, q.at) <= q.z.outer), list = (a: Body[]): string => (a.length < 2 ? a[0].name : `${a.slice(0, -1).map((b) => b.name).join(', ')} and ${a.at(-1)!.name}`);
  const ground = inside.filter((b) => b.m < 2.5e-5 && b.id !== 'mars'), giants = inside.filter((b) => b.m >= 2.5e-5), two = (x: number): number => Number(x.toPrecision(2)), says: string[] = []; // 2.5e-5 Suns: about 8 Earths, from there on mostly gas
  if (ground.length) says.push(`${list(ground)} ${ground.length < 2 ? 'is' : 'are'} in there now.`); if (inside.some((b) => b.id === 'mars')) says.push(`Mars is in there${ground.length ? ' too' : ''}, but its air is too thin.`); if (giants.length) says.push(`${list(giants)} ${giants.length < 2 ? 'is' : 'are'} in there${says.length ? ' too' : ''}, but ${giants.length < 2 ? 'has' : 'have'} no ground for a sea.`);
  return ` Water could stay liquid from ${fromTo(two(q.z.inner), two(q.z.outer))}. ${says.join(' ') || 'No planet is in there.'}`;
}
/** The guided walk. It stays where it is while the visitor looks at something else. */
function tour(stop?: number): void {
  if (stop === undefined || !TOUR[stop]) { // whoever leaves the walk gets the Sun of today back, not the last stop's dead or missing one
    const was = sim.tour; sim.tour = -1; if (was >= 0 && !host.show && home() && !stage.far && (sim.disturbed || Math.abs(sim.age - SUN_AGE) > 1e6 || sim.mass !== 1)) reset(); return;
  }
  sim.goal = null; sim.tour = stop; TOUR[stop].go(lab);
}
/** Travel to another place. Only that place exists then. */
const wideAt = (p: Place): number => fit(p.frame, p.id === 'cygnus-x1' ? 2.1 : 1.35);
function go(id: string): void {
  sim.belt = false;
  if (id === GALAXY.id) { closeShow(); if (sim.disturbed || (home() && (sim.mass !== 1 || Math.abs(sim.age - SUN_AGE) > 1e6))) reset(); // out there the Sun is the Sun of today
    sim.zoomed = true; sim.follow = ''; return stage.leave(); }
  const p = PLACES.find((q) => q.id === id); if (!p) return; sim.goal = null;
  closeShow(); const want = p === HOME ? 105 : wideAt(p);
  if (p === sim.here && stage.dist > 2e4) { sim.selected = mainStar(sim.world)?.id ?? sim.selected; sim.zoomed = true; stage.look(sim.selected, want); stage.travel(want); stage.tilt(p === HOME ? 0.3 : 0.55); return; }
  const same = p === sim.here, w = stands(sim.here).sub(stands(p)).multiplyScalar(LY);
  sim.here = p; reset(); settle(); fadeIn(); if (same) return stage.jump();
  sim.wait = 1; sim.zoomed = true; stage.travel(want, [w.x, -w.z, w.y]);
}
/** The experiments that make sense at any star. The others are about Earth, the Moon or Jupiter. */
const ANYWHERE = new Set(['hole', 'sun-gone', 'second-sun', 'swap-star', 'gravity-double', 'half-sun']);
const middle = (): string => (home() ? 'the Sun' : main0().kind === 'hole' ? 'the black hole' : 'the star');
/** A sentence about the Sun, said about the star of this place. */
const inPlace = (t: string): string => t.replace(/([Tt])he Sun\b/g, (_, a: string) => a + middle().slice(1));
/** What the main star is right now, by its own life where that is known. */
function stateNow(): StarState {
  if (lives()) return sim.track.at(sim.age);
  const b = mainStar(sim.world) ?? sim.world.bodies[0]; const s = stateOf(b); return b.kind === 'hole' ? { ...s, phase: 'hole', L: 0, T: 0 } : s;
}
function select(id: string): void {
  sim.story = null; sim.follow = ''; sim.belt = false;
  if (id === 'all') return selectAll();
  if (!has(id)) return;
  const same = sim.selected === id && stage.focus === id; sim.selected = id; sim.zoomed = false; sim.wideAt = 0; stage.look(id, same ? undefined : frameFor(id));
  const b = sim.world.body(id)!; const s = mainStar(sim.world); if (same) return;
  if (b.kind === 'hole') stage.faceGalaxy(0.25); // dark on dark shows nothing: put the brightest sky behind it
  else if (s && !isSun(b)) { stage.face(s.pos, b.pos, 0.85); stage.tilt(0.2); } // on its day side, a little round the edge
}
/** Stand just above a planet or moon, or leave it again. */
function standOn(id?: string): void {
  const b = id === undefined ? undefined : sim.world.body(id); if (id !== undefined && (!b || !circles(b))) return;
  closeShow(); sim.story = null; sim.follow = ''; sim.wideAt = 0; sim.zoomed = true;
  if (b) { sim.selected = b.id; stage.land(b.id); } else if (stage.stand) { const was = sim.world.body(stage.stand.id), s = mainStar(sim.world); stage.climb(); if (was) { stage.look(was.id, frameFor(was.id)); stage.jump(); if (s && s !== was) stage.face(s.pos, was.pos, 0.85, true); stage.tilt(0.2); } }
  fadeIn();
}
/** An angle in the sky, in words. */
const wide = (rad: number): string => { const d = (rad * 180) / Math.PI; return d >= 0.095 ? `${plain(d, 2)} degree${plain(d, 2) === '1' ? '' : 's'}` : d * 60 >= 0.95 ? `${plain(d * 60, 2)} minutes of arc` : 'only a point'; };
/** What stands in the sky of a world, and how large it looks. */
function skyOf(b: Body): string {
  const seen = sim.world.bodies.filter((o) => o !== b).map((o) => { const d = apart(o.pos, b.pos); return { o, a: 2 * Math.asin(Math.min(1, o.r / d)), light: (o.L ?? 0) / (d * d) }; }).sort((p, q) => q.a - p.a);
  const star = [...seen].sort((p, q) => q.light - p.light)[0]; if (!star) return 'Nothing else is left in this sky.';
  const lit = star.light > 1e-9, other = seen.find((s) => s !== star && s.a > 0.0009); const says = (s: { o: Body; a: number }): string => `${name(s.o.id).replace(/^the /, 'The ')} is ${wide(s.a)}${s.a > 0.00027 ? ' wide' : ''} here`;
  return `${says(star)}${lit ? `, and its light is ${star.light > 0.95 && star.light < 1.05 ? 'as strong as on Earth today' : star.light >= 1 ? `${plain(star.light, 2)} times as strong as on Earth today` : `${plain(star.light * 100, 2)}% of what Earth gets today`}` : ''}.${other ? ` ${says(other)}.` : ''}${b.id === 'earth' && sim.age < 5e9 ? '' : ' From Earth, the Sun and the Moon are half a degree wide today.'}`;
}
const KNOWN: Known = { places: WAYS.map((p) => p.id), runs: EXPERIMENTS, shows: SHOWS.map((s) => ({ id: s.id, needs: s.needs, more: s.more, cases: casesOf(s) })) };
/** The address that opens what is on the screen now. */
function address(): string {
  if (movie.film) return `${location.origin}${location.pathname}#film=${movie.film.id}`;
  if (today.on && !host.show) return `${location.origin}${location.pathname}#puzzle`;
  const star = sim.here.star, s = host.model(); const view: View = s ? { show: { id: s.id, set: s.params, at: s.at } } : { place: stage.far ? GALAXY.id : sim.here.id };
  if (!s && !stage.far) {
    if (sim.disturbed && sim.byHand) { view.bodies = pack(sim.world.bodies, sim.here.bodies(sim.came)); if (sim.gravity !== 1) view.gravity = sim.gravity; if (sim.own) { view.mass = sim.mass; view.age = sim.age; } }
    else if (sim.disturbed && sim.did) view.run = sim.did;
    else if (sim.disturbed && sim.gravity !== 1) view.gravity = sim.gravity;
    else if (star && (!sim.disturbed || sim.own)) { const other = Math.abs(sim.mass / star.birthMass - 1) > 1e-6; if (other) view.mass = sim.mass; if (sim.mode === 'life' || other) view.age = sim.age; }
    if (stage.stand) view.sky = stage.stand.id;
    if (sim.zone) view.zone = true;
  }
  return `${location.origin}${location.pathname}${toAddress(view, KNOWN)}`;
}
/** Opens what an address says. */
async function openAddress(hash: string): Promise<void> {
  const film = /^#film=([a-z-]+)$/.exec(hash)?.[1]; if (film && playFilm(film)) return;
  const trial = import.meta.env.DEV && /^#trial=([a-z-]+)$/.exec(hash)?.[1]; if (trial) { await openShow(trial); return; } // not on the menu yet: only on the computer it is built on
  if (hash === '#tour') return tour(0); if (hash === '#puzzle') return today.open();
  const v = fromAddress(hash, KNOWN); if (v.show) { if (await openShow(v.show.id, v.show.set)) host.seek(v.show.at); return; }
  if (v.place) go(v.place); if (v.run) run(v.run.id, v.run.set); if (v.mass !== undefined) setMass(v.mass); if (v.age !== undefined) setAge(v.age); if (v.gravity !== undefined) setGravity(v.gravity); if (v.bodies) openBodies(v.bodies); if (v.zone) zone(true); if (v.sky) standOn(v.sky);
}
/** The Sun and all its planets in one view. */
function selectAll(): void {
  const s = mainStar(sim.world); if (!s) return; sim.story = null; sim.follow = ''; sim.belt = false; const on = isSun(s) || s.kind === 'hole';
  if (on) sim.selected = s.id; stage.look(on ? s.id : '', sim.here.frame); stage.tilt(0.5); sim.zoomed = true; // with no star left, look at where it was
}
/** A good distance to see a body from. */
function frameFor(id: string): number {
  const b = sim.world.body(id)!;
  if (b.kind === 'hole') return b.r * 20;
  if (b.kind === 'neutron') return b.r * 45; // far enough back to see its beams
  return b.r * (isSun(b) ? 5.5 : 6);
}

// ---------------------------------------------------------------- the camera follows the story
const smooth = (a: number, b: number, x: number): number => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const between = (a: number, b: number, x: number): number => Math.exp(Math.log(a) + (Math.log(b) - Math.log(a)) * x);
/** How far the thrown-out gas has got, AU, and how fast it moves, km/s. It flies freely until it has swept up as much gas
 *  as it weighs itself; after that it slows down, radius growing with time to the power 2/5 (Sedov). Between the stars there is
 *  taken to be one atom in each cubic centimetre, so 12 Suns of gas fly freely for about 17 light years. */
function gasAt(d: Death, after: number): { r: number; v: number } {
  const from = d.before.R * SUN_R; const v = d.speed / 4.740470446;
  if (d.how === 'failed') return { r: from + (2000 / 4.740470446) * after, v: 2000 }; // a thousandth of a Sun, as fast as in the best sums for such a star (Fernandez and others 2018)
  if (d.how !== 'supernova') return { r: from + v * after, v: d.speed };
  const free = 2.23 * 206_265 * Math.cbrt(d.ejected); const t0 = free / v;
  if (after < t0) return { r: from + v * after, v: d.speed };
  const r = free * (after / t0) ** 0.4; return { r: from + r, v: ((0.4 * r) / after) * 4.740470446 };
}
/** How long the gas of the star's end is worth looking at, years. */
const shown = (d: Death): number => (d.how === 'planetary' ? 40_000 : d.how === 'supernova' ? 20_000 : d.how === 'failed' ? 0.01 : 0);
/** Near an ordinary star the camera stands close. When the star swells it steps back once, to where the planets' orbits
 *  fit, and then stands still: that is how one sees the star grow over them. After an explosion it keeps ahead of the gas. */
function direct(): void {
  follow();
  const s = sun(); if (!s || sim.selected !== 'sun' || stage.focus !== 'sun') return;
  if (sim.zone && !sim.disturbed && !sim.zoomed) { const q = zoneNow(); if (q) { const all = zoneFit(q.z); if (!sim.zoneWant || all > sim.zoneWant * 1.45 || all < sim.zoneWant / 2.6) sim.zoneWant = all; stage.want = sim.zoneWant; return; } }
  const close = frameFor('sun'); let want = close;
  if (sim.disturbed) { if (sim.zoomed) return; if (sim.wideAt) want = performance.now() > sim.wideAt ? Math.max(3.4, s.r * 5) : close; else return; }
  else {
    const d = sim.track.death; const after = sim.age - d.age; const wide = Math.max(3.3, sim.widest * SUN_R * 4.6);
    if (after < 0) { const r0 = sim.track.at(0).R; if (sim.widest / r0 > 10) { const x = smooth(Math.log(1.75), Math.log(5), Math.log(s.r / SUN_R / r0)); want = between(close, wide, x); if (x > 0.02 && x < 0.98) stage.tilt(0.16 + 0.34 * x); } }
    else if (s.kind === 'whitedwarf' && (s.T ?? 9999) < 2500) want = between(close, fit(26, 1.6), smooth(Math.log(2500), Math.log(700), Math.log(Math.max(1, s.T!)))); // it goes dark: the last thing to see are the planets that still circle it
    else if (after < shown(d)) { const gas = gasAt(d, after).r; want = between(close, Math.max(gas * (d.how === 'planetary' ? 4.1 : 5.8), close), d.how === 'failed' ? 1 - smooth(0.0045, shown(d), after) : Math.sqrt(1 - after / shown(d))); } // the hole is tiny: do not go down to it before the glow is gone
  }
  if (!sim.zoomed) stage.want = want; else if (stage.want < s.r * 1.3) stage.want = s.r * 1.3;
}

/** Years a second for the star's life. The last stages are short: time slows down for them, and after the end it counts up
 *  from minutes, so that nothing is missed. */
function pace(): number {
  const d = sim.track.death; const st = sim.track.stages.find((q) => sim.age < q.to) ?? sim.track.stages.at(-1)!; const after = sim.age - d.age; const soft = d.how === 'planetary' || d.how === 'quiet';
  if (after < 0) return Math.min(Math.max((st.to - st.from) / 6, 1e-9), Math.max((d.age - sim.age) * (soft ? 0.8 : 1.6), soft ? 30 : 2e-6));
  return d.how === 'failed' ? Math.max(after * 0.6, 1.2e-7) : Math.max(after * 0.55, soft ? 40 : 3e-6); // a star that falls straight in flashes for a second or two only
}

// ---------------------------------------------------------------- a film of an event
/** Hours since it began, or years since the star's end, as the film wants it now. */
const filmTime = (f: Film): number => ('run' in f.of ? moment(f, movie.t) * HOUR : sim.track.death.age + moment(f, movie.t));
/** A film of a big event: the event is opened first, then its time line and its camera follow the film. */
async function playEvent(f: Film, show: string, set?: Params): Promise<void> {
  const mine = ++eventTicket, back = restoring; if (today.on) today.leave(); if (stage.stand) standOn(); sim.playing = true; movie.begin(f, true); const ok = await host.open(show, set ?? {}).catch(() => false); if (mine !== eventTicket || movie.film !== f) return; if (!ok) return endFilm();
  filmStep(f.id, back); for (let i = 0; i < 200 && host.run?.whole?.() === false; i++) { await new Promise((go) => setTimeout(go, 100)); if (mine !== eventTicket || movie.film !== f) return; } // at most 20 seconds
  movie.held = false;
}
let eventTicket = 0;
function guide(f: Film): void { host.seek(moment(f, movie.t)); stage.guide = guideAt(f, movie.t); }
const tear = new Tear(); let torn: Torn | null = null; // the small black hole goes through Earth
function playFilm(id: string): boolean {
  const f = FILMS.find((q) => q.id === id); if (!f) return false; ui.close(); if ('show' in f.of) { void playEvent(f, f.of.show, f.of.set); return true; } eventTicket++; closeShow(); if (today.on) today.leave(); if (stage.stand) standOn(); if (!home() || stage.far) go('solar'); reset(); sim.zone = false; sim.goal = null;
  if ('run' in f.of) { run(f.of.run); sim.wait = 0; } else { setMass(f.of.suns); setAge(sim.track.death.age + f.time[0][1]); select('sun'); }
  directed = false; director.stop(); stage.view = null; stage.turned = false; sim.playing = true; movie.begin(f); filmStep(id, restoring); fadeIn(); return true;
}
/** It has ended, or the visitor has had enough: the event goes on, and now it is theirs. */
function filmOver(): void {
  stage.cast = null; stage.guide = null; sim.playing = true; if (!restoring) history.replaceState(null, '', host.run ? new URL(address()).hash : location.pathname + location.search); // or the film would play again whenever the page is loaded anew
  if (host.run || host.busy) return; if (sim.disturbed && sim.did) { directed = true; filmRate = sim.rate; if (stage.view) director.adopt(stage.view); } else { stage.view = null; director.stop(); sim.show = true; } // a star that has not ended yet does so soon
}
function endFilm(): void { if (movie.film) { movie.end(); filmOver(); } }
/** A film is one step for the browser's Back button. */
function filmStep(id: string, back: boolean): void { if (!back) history.pushState(null, '', `#film=${id}`); stands0 = whereNow(); }
/** Our Sun's place is taken by a star of this birth mass, and it dies before our eyes. */
function starEnd(suns: number): void { closeShow(); if (today.on) today.leave(); if (stage.stand) standOn(); if (!home() || stage.far) go('solar'); reset(); setMass(suns); watchEnd(); fadeIn(); }
function filmLook(f: Film, dt: number): void {
  stage.cast = new Set(f.names(movie.t));
  const bar = cinema.bar, phone = innerWidth <= 720, lens = stage.lens(bar + (phone ? 96 : 30), bar + (phone ? 150 : bar >= 58 ? 30 : 70), phone ? 14 : 60);
  if (sim.disturbed) filmed += dt; const star = sim.ghost ?? mainStar(sim.world) ?? null, c = f.look({ t: movie.t, dt, world: sim.world, star, gas: lives() && !sim.disturbed && sim.age > sim.track.death.age ? gasAt(sim.track.death, sim.age - sim.track.death.age).r : 0, torn, lens, yaw: stage.yaw, pitch: stage.pitch, galaxy: stage.galaxy }) ?? (sim.did ? shots.next({ id: sim.did.id, params: sim.did.set, world: sim.world, since: sim.since, star, shown: filmed, dark: !!sim.ghost && !sim.story, torn }, lens, dt) : null);
  if (!c) return; if ('cut' in c) stage.view = director.next(c, lens, dt); else { stage.view = c; director.adopt(c); }
}

let watchLeft = 0;
function tick(dt: number): void {
  const f = movie.film && !('show' in movie.film.of) ? movie.film : null; if (f) movie.step(dt, sim.playing);
  let moved = 0; const again = sim.disturbed && tape.past; sim.rateNow = sim.rate;
  if (!lives()) sim.rate = Math.min(sim.rate, LIVE_MAX);
  if (sim.mode === 'live' && !sim.disturbed && sim.rate > LIVE_MAX) { rebase(); sim.mode = 'life'; }
  if (sim.mode === 'life') {
    if (f) { const to = filmTime(f); sim.rateNow = dt > 0 ? Math.max(0, to - sim.age) / dt : 0; sim.phase += to - sim.age; sim.age = to; }
    else if (sim.playing) {
      const p = pace(); const r = (sim.rateNow = sim.show ? Math.min(p, 1e8) : Math.min(sim.rate, p));
      sim.age += r * dt; sim.phase += r * dt;
      if (sim.show && sim.age - sim.track.death.age > Math.max(2, shown(sim.track.death) * 1.3)) { sim.show = false; sim.rate = 1000; }
    }
    sim.world.bodies = smears.update(phaseAt(sim.age), sim.playing ? sim.rateNow : 0, dt, false);
    moved = Math.abs(sim.age - sim.drawnAge); // dragging the ribbon moves time as well
    news();
  } else if (sim.disturbed && tape.past) moved = replay(dt);
  else if (sim.playing) {
    if (sim.wait > 0) sim.wait = Math.max(sim.wait - dt, stage.flying); // nothing starts before the camera has arrived
    if (sim.slow && (sim.slow.t += dt) > 5.5) sim.slow = null;
    let r = sim.wait > 0 ? 0 : sim.slow && sim.slow.rate < sim.rate ? between(sim.slow.rate, sim.rate, smooth(2, 5.5, sim.slow.t)) : sim.rate; if (directed && sim.rate === filmRate) r = Math.min(r, shots.pace); // what falls together is seen to meet, unless the visitor chose a speed
    if (f && dt > 0) r = Math.min(LIVE_MAX, Math.max(0, filmTime(f) - sim.since) / dt);
    // Held next to something heavy, the star would fall away under the hand between two looks: take smaller steps, and if need be slow down.
    const p = sim.pin && sim.world.body(sim.pin.id); const c = p && about(p); let steps = 1;
    if (p && c && !circles(p)) { const fall = Math.sqrt(apart(p.pos, c.pos) ** 3 / (GM * sim.gravity * (p.m + c.m))); r = Math.min(r, (fall * 0.06 * 24) / Math.max(dt, 0.004)); steps = Math.min(24, Math.ceil((r * dt) / (fall * 0.06))); }
    const years = r * dt; hold();
    if (sim.disturbed) noteDust(sim.world.bodies); // what was put there or changed since the last picture
    const often = Math.max(years / 6, Math.min(years, 0.004)); let told = sim.world.t;
    if (sim.disturbed) sim.world.watch = { every: stage.ring?.near ? years / 60 : often, call: (b) => { noteDust(b); if (sim.world.t - told < often) return; told = sim.world.t; stage.history.add(b); watchLeft++; sim.twin?.note(told, b); } }; // the ring wants small steps, the paths do not
    else sim.world.watch = null;
    watchLeft = 0; for (let i = 0; i < steps && years > 0; i++) { moved += sim.world.advance(years / steps, (big ? 8 : 10) / steps); hold(); }
    if (sim.twin) { sim.twin.note(sim.world.t, sim.world.bodies); sim.twin.run(big ? 5 : 6); }
    if (sim.disturbed) { if (!watchLeft) stage.history.add(sim.world.bodies); sim.since += moved; noteDust(sim.world.bodies); }
    else { sim.stayed += moved; if (lives()) { sim.age += moved; const s = sun(); if (s) dress(s, sim.track.at(sim.age)); } }
    if (sim.ghost) for (let i = 0; i < 3; i++) sim.ghost.pos[i] += sim.ghost.vel[i] * moved;
    if (dt > 0) sim.rateNow = moved < years * 0.9 ? moved / dt : sim.wait > 0 ? sim.rate : r;
    farewell();
  }
  const second = sim.disturbed && tape.past; // a second look: everything is known already
  sim.drawnAge = sim.age; if (!second) judge(again ? 0 : moved); // years that were seen before do not count twice
  today.step(dt);
  for (; !second && sim.seenEvents < sim.world.events.length; sim.seenEvents++) {
    const E = sim.world.events; const e = E[sim.seenEvents]; let text = tell(e, sim.world), mark = markOf(e); if (!text) continue;
    if (e.kind === 'swallowed' && e.speed === undefined) { // several at once: a giant star put where they were
      const all = [e]; while (E[sim.seenEvents + 1]?.kind === 'swallowed' && E[sim.seenEvents + 1].speed === undefined && E[sim.seenEvents + 1].by === e.by) all.push(E[++sim.seenEvents]);
      const names = all.filter((q) => sim.world.known.get(q.id)?.kind !== 'moon').map((q) => name(q.id)); if (names.length > 1) mark = { mark: `${names.length} worlds are inside`, weight: Math.max(...all.map((q) => markOf(q).weight)) };
      if (names.length > 1) text = `${cap(name(e.by ?? ''))} is so wide that ${names.slice(0, -1).join(', ')} and ${names.at(-1)} are inside it.`;
    }
    if (e.kind === 'collided' && E.slice(0, sim.seenEvents).some((q) => q.kind === 'collided' && q.id === e.by && q.by === e.id && e.t - q.t < 0.1)) continue; // the same two again, told the other way round
    if (e.kind === 'shredded' && sim.seenEvents && E[sim.seenEvents - 1].kind === 'shredded' && E[sim.seenEvents - 1].id === e.by && E[sim.seenEvents - 1].by === e.id) continue; // both broke up in one crash: once is enough
    if (e.kind === 'escaped' && sim.guest?.said && (e.id === 'sun' || e.id === sim.guest.id || sim.guest.lost?.includes(e.id))) continue; // the farewell has said so
    if (e.kind === 'escaped' && e.id === 'sun') text = `The two part for good${e.speed ? `, at ${plain(e.speed)} km/s` : ''}. The Sun keeps the planets that still circle it.`;
    sim.log.push({ when: span(e.t), text, t: e.t, ...mark }); if (sim.log.length > 60) sim.log.shift();
    const by = e.by ? sim.world.body(e.by) : undefined; const was = sim.world.known.get(e.id);
    if (by && was && e.kind !== 'escaped' && !(e.kind === 'swallowed' && e.speed === undefined) && !sim.slow && performance.now() - sim.slowed > 9000) { // let it be seen
      const d = Math.max(e.kind === 'shredded' ? rocheDistance(was, by) : 0, by.r * 1.6); sim.slow = { rate: (2 * Math.PI * Math.sqrt(d ** 3 / (GM * sim.gravity * by.m))) / 2.2, t: 0 }; sim.slowed = performance.now();
    }
  }
  if (!second) tellTwin();
  if (!second && sim.ghost && sim.disturbed && has('earth') && sim.world.newsArrivesIn('earth') <= 0 && sim.since > 0 && !sim.log.some((l) => l.text.startsWith('Now Earth'))) sim.log.push({ when: span(sim.since), mark: 'Earth feels it', weight: 3, text: 'Now Earth feels that the Sun is gone. It flies straight on, at 30 km a second.' });
  if (!second && sim.story && sim.playing) { // the last sunlight has passed Earth: a while of darkness, then all the planets, each on its straight line
    if (sim.rate !== sim.story.rate) sim.story = null;
    else if (sim.world.newsArrivesIn('earth') <= 0 && (sim.story.dark += dt) > 6) { sim.story = null; sim.rate = 15 * DAY; allOut(); }
  }
  if (sim.disturbed && !second) tape.add(moved > 0 && !again ? dt : 0, sim.world, sim.log, sim.ghost?.pos ?? mainStar(sim.world)?.pos ?? null, sim.near);
  if (!has(sim.selected)) { // what we were looking at is gone: look at what took it
    const by = [...sim.world.events].reverse().find((e) => e.id === sim.selected)?.by; const to = by && has(by) ? by : mainStar(sim.world)?.id ?? sim.world.bodies[0]?.id;
    if (to) { const watched = stage.focus === sim.selected; sim.selected = to; if (watched && directed) stage.focus = to; else if (watched) stage.look(to, Math.max(stage.dist, frameFor(to))); sim.zoomed = true; }
  }
  if (stage.focus && !has(stage.focus)) { const to = mainStar(sim.world)?.id ?? sim.world.bodies[0]?.id; if (to && directed) stage.focus = to; else if (to) stage.look(to, Math.max(stage.dist, frameFor(to))); }
  torn = sim.did?.id === 'hole-earth' ? tear.at(sim.world) : null; if (torn && !stage.hasWreck(torn.minutes)) torn = null;
  if (f) filmLook(f, dt); else if (directed) film(dt); else direct();

  if (sim.disturbed) smears.clear();
  let bodies = sim.ghost && sim.world.newsArrivesIn(stage.focus) > 0 ? [...sim.world.bodies, sim.ghost] : sim.disturbed || sim.mode === 'life' ? sim.world.bodies : smears.update(sim.world.bodies, sim.playing ? sim.rateNow : 0, dt, true);
  const states = new Map<string, StarState>();
  for (const b of bodies) if (isSun(b)) states.set(b.id, stateFor(b));
  const d = sim.track.death; const after = sim.age - d.age; const s = sun(); const mid = mainStar(sim.world); const place0 = sim.ghost?.pos ?? (mid && !circles(mid) ? mid.pos : null);
  const blast: { b: Blast; at: V3; leaves: Death['leaves'] } | null = lives() && !sim.disturbed && after > 0 && after < 90_000 && s ? { leaves: d.leaves, b: { how: d.how, since: after, speed: ((gasAt(d, after).r - d.before.R * SUN_R) / after) * 4.740470446, ejected: d.ejected, from: d.before.R * SUN_R }, at: s.pos } : null;
  // Until the light has broken through everywhere, the star still looks as it did: light needs this long to cross half of it.
  const skin = !!blast && (d.how === 'supernova' || d.how === 'failed') && after * YEAR_S < 1.5 * d.before.R * SUN_R * 499.005; if (skin) { blast!.b.skin = true; const was = sim.track.at(d.age - 1e-3); states.set('sun', was); bodies = bodies.map((b) => (b.id === 'sun' ? { ...b, kind: 'star', r: was.R * SUN_R, T: was.T } : b)); }
  stage.draw({ bodies, states, blast, debris: sim.disturbed ? sim.world.debris : null, torn, lines: sim.disturbed ? 'paths' : 'orbits', blur: sim.mode === 'life' ? 0.85 : Math.min(1, sim.rate / 6), smears: smears.now, gravity: sim.gravity, years: moved, old: sim.disturbed && sim.old && place0 ? { ...sim.old, at: place0 } : null, anchor: sim.ghost ? sim.ghost.pos : null, note: noteNow(), belt: home() && Math.abs(sim.mass - 1) < 0.01 && (sim.disturbed || sim.mode === 'live') ? { day: beltDay(), changed: sim.disturbed, t: sim.world.t, horizon: horizonOf } : null, run: sim.disturbed ? { t: sim.world.t, horizon: horizonOf } : null, twin: sim.twin && { run: sim.twin, at: sim.twin.index(sim.world.t), turn: sim.did?.set.start === 'triangle' ? 2.05 : undefined }, zone: zoneNow(), turn: sim.playing ? Math.min(0.12, 0.015 + (sim.rateNow / 0.07) * 6.28) : 0 }, dt);
}
/** Years from the day of the list to now, or to the beginning of the experiment: that is what decides where the asteroids are. */
const beltDay = (): number => sinceList(sim.came) + sim.stayed;
const horizonOf = (m: number): number => sim.world.horizon(m);
/** Where the heavy bodies are now: for all that is worked out on the graphics chip. */
const noteDust = (bodies: readonly Body[]): void => { for (const w of stage.dust) w.note(sim.world.t, bodies, horizonOf, sim.gravity, sim.world.frame); };
/** What is there now was never otherwise: the ring does not begin with the Saturn of before. */
const ringNew = (): void => stage.ring?.begin(beltNow(), sim.world.frame);
const beltNow = () => ({ t: sim.world.t, day: beltDay(), changed: true, bodies: sim.world.bodies, gravity: sim.gravity, horizon: horizonOf, light: 1, show: 1 });
/** The experiment's own camera: who matters now, and where to stand so that all of them are in the free part of the picture. */
function film(dt: number): void {
  if (!sim.disturbed || !sim.did) { directed = false; stage.view = null; director.stop(); return; }
  if (sim.playing) filmed += dt; const star = sim.ghost ?? mainStar(sim.world) ?? null;
  const phone = innerWidth <= 720, deck = parseFloat(uiBox.style.getPropertyValue('--deck')) || 0, lens = stage.lens(phone ? 120 : 84, deck, phone ? 14 : 180);
  const s = shots.next({ id: sim.did.id, params: sim.did.set, world: sim.world, since: sim.since, star, shown: filmed, dark: !!sim.ghost && !sim.story, torn }, lens, dt);
  if (!s) { directed = false; stage.view = null; director.stop(); return; }
  if (stage.turned) { s.yaw = stage.yaw; s.pitch = stage.pitch; s.cut += ' by hand'; }
  stage.view = director.next(s, lens, dt);
}
/** The dark is over: every planet on its straight line. */
const allWide = (): number => (innerWidth < innerHeight ? 9 : 6);
function allOut(): void { if (directed) { stage.focus = ''; return; } stage.look('', allWide()); stage.tilt(0.8); sim.zoomed = true; }

// ---------------------------------------------------------------- the film of the experiment
/** What a moment of the film brings back besides the world. */
function keepRest() {
  const { did, title, mass, base, track, widest, age, gravity, seenEvents, freeze, old, own, mixed, byHand, rate, twin } = sim;
  return { did, title, mass, base, track, widest, age, gravity, seenEvents, freeze, old, own, mixed, byHand, rate, twin, life, climate: stage.climate, called: start.find((b) => b.id === 'sun')?.name, story: sim.story && { ...sim.story }, ghost: sim.ghost && { ...sim.ghost, pos: [...sim.ghost.pos] as V3 },
    pin: sim.pin && { ...sim.pin, drag: false }, guest: sim.guest && { ...sim.guest }, goal: sim.goal && { ...sim.goal }, real: new Map(sim.real), taken: new Set(sim.taken), touched: new Set(sim.touched) };
}
type Rest = ReturnType<typeof keepRest>;
const tape = new Tape<Rest>(keepRest);
let ownRate = 0; // the speed that the film has set: another one means that the visitor has turned the dial
function back(k: Key<Rest>, jump: boolean): void {
  const { life: l, called, story, ghost, pin, guest, goal: g, real, taken, touched, rate, climate, mixed: _, ...plainRest } = k.rest; // which bar is at the bottom does not change under the hand: see cut
  const was = new Map(sim.world.bodies.map((b) => [b.id, b.pos])); sim.world.back(k.world); Object.assign(sim, plainRest); life = l; stage.climate = climate; const s0 = start.find((b) => b.id === 'sun'); if (s0 && called) s0.name = called;
  sim.ghost = ghost && { ...ghost, pos: [...ghost.pos] }; sim.pin = pin && { ...pin }; sim.guest = guest && { ...guest }; if (g && sim.goal?.n === g.n) sim.goal = { ...g };
  sim.real = new Map(real); sim.taken = new Set(taken); sim.touched = new Set(touched); sim.slow = null; sim.wait = 0; sim.hint = 0; sim.drawnAge = sim.age;
  const before = !!sim.story, wide = !stage.stand && stage.focus === '' && stage.want === allWide(); sim.story = story && (before || (jump && wide)) ? { ...story } : null; // whoever has looked elsewhere keeps the camera
  if (sim.story && !before) { frame('sun-gone', {}); stage.jump(); } else if (before && !story) allOut();
  sim.rate = ownRate = Math.min(LIVE_MAX, rate * tape.speed);
  if (!jump && k.changed) for (const b of sim.world.bodies) { const p = was.get(b.id); if (p && apart(p, b.pos) > 1e-7 * Math.hypot(...b.pos)) stage.history.forget(b.id); } // put somewhere else by hand: no line leads there
}
/** The paths up to the moment that is shown now. */
function retrace(): void {
  const H = stage.history, ks = tape.before(150); H.clear(); if (ks[0]) H.add(ks[0].world.bodies);
  for (let i = 1; i < ks.length; i++) { for (const all of pathBetween(ks[i - 1].world, ks[i].world)) H.add(all); if (ks[i].changed || ks[i].rest.pin) for (const b of ks[i].world.bodies) { const o = ks[i - 1].world.bodies.find((q) => q.id === b.id); if (ks[i].rest.pin?.id === b.id || (o && ks[i].t === ks[i - 1].t && apart(o.pos, b.pos) > 0)) H.forget(b.id); } }
}
/** The picture goes along the film, from one kept moment to the next. Gives back the years that have passed. */
function replay(dt: number): number {
  if (sim.rate !== ownRate && tape.now) tape.speed = Math.min(1e6, Math.max(1e-6, sim.rate / tape.now.rest.rate));
  const from = sim.world.t, a = tape.aim(dt, sim.playing, from); if (a.key) { back(a.key, a.jump); if (a.jump) retrace(); }
  if (a.years > 0) {
    const w = sim.world, t0 = w.t, p = sim.pin, q = a.next?.rest.pin, k = tape.now!, steps = p ? 4 : 1; w.watch = { every: a.years / 6, call: (b) => stage.history.add(b) };
    for (let i = 0; i < steps; i++) {
      w.advance(a.years / steps, (big ? 9 : 11) / steps);
      if (p && sim.pin) { if (q?.id === p.id && a.next) { const x = Math.min(1, Math.max(0, (w.t - k.t) / Math.max(1e-15, a.next.t - k.t))), o = k.rest.pin!.off; sim.pin.off = [0, 1, 2].map((j) => o[j] + (q.off[j] - o[j]) * x) as V3; } hold(); } // the hand moves again as it did
    }
    if (sim.ghost) for (let i = 0; i < 3; i++) sim.ghost.pos[i] += sim.ghost.vel[i] * (w.t - t0);
  }
  if (a.key || a.years > 0) stage.history.add(sim.world.bodies);
  const moved = sim.world.t - from; sim.since = sim.world.t; if (dt > 0 && sim.playing && !a.jump) sim.rateNow = Math.max(0, moved / dt);
  sim.log = tape.logAt(sim.since); if (!a.live) sim.seenEvents = sim.world.events.length;
  return a.jump ? 0 : Math.abs(moved);
}
/** Go to a moment of the experiment, counted in years since it began. */
function rewind(years: number): void {
  if (sim.disturbed) rewindTo(tape.filmAt(years));
}
function rewindTo(film: number): void {
  if (!tape.past) ownRate = sim.rate; tape.seek(film, sim.world); const playing = sim.playing; sim.playing = false;
  let n = 0; do replay(0); while (++n < 60 && tape.past && !tape.there(sim.world.t)); sim.playing = playing;
}
/** Something is changed at a moment that was on the film: from here on it goes another way. */
function cut(): void { sim.mixed = tape.now?.rest.mixed ?? sim.mixed; tape.cut(sim.world.t); for (const w of stage.dust) w.cut(sim.world.t); sim.log = tape.logAt(sim.since); sim.seenEvents = sim.world.events.length; ui.say('From here on it goes another way.'); }
/** An event in two or three words, and how much it matters where there is room for only one. */
function markOf(e: WorldEvent): { mark: string; weight: number } {
  const k = sim.world.known.get(e.id), h = sim.world.known.get(e.by ?? ''), who = k?.name ?? '', pair = e.kind !== 'escaped' && sim.world.events.some((o) => o !== e && o.t === e.t && o.id === e.by && o.by === e.id);
  const mark = e.kind === 'swallowed' ? (k?.kind === 'hole' && h?.kind === 'hole' ? 'They become one' : e.speed === undefined ? `${who} is inside` : `${who} falls in`) : pair ? 'Both break up' : e.kind === 'collided' ? `${who} hits ${(h?.name ?? '').replace(/^The /, 'the ')}` : e.kind === 'shredded' ? `${who} is torn apart` : `${who} leaves`;
  return { mark, weight: [e.id, e.by].includes('earth') ? 4 : e.id === 'sun' || k?.kind === 'hole' ? 3.5 : k?.kind === 'planet' && e.id !== 'pluto' ? 2 : 1 };
}
/** What the bar at the bottom needs of it. */
function filmNow(): UiModel['film'] {
  if (!sim.disturbed) return null; const me = sim.world.body(sim.selected), moonOf = me?.kind === 'moon' && me.parent && has(me.parent) ? me.parent : '', p = moonOf || (sim.near && has(sim.near) && (sim.selected === sim.near || stage.focus === sim.near) ? sim.near : '');
  const main = mainStar(sim.world), planet = p ? sim.world.body(p) : undefined; let near = Infinity, inner = 0, wide = 0;
  for (const r of tape.rows.values()) { if (!onBar(r, p, sim.selected)) continue; const d = (p ? r.near : r.far)[2 * r.from]; if (d > 0) { near = Math.min(near, d); wide = Math.max(wide, d); if (r.kind === 'planet') inner = Math.min(inner || d, d); } }
  return { tape, t: sim.since, first: sim.mixed, from: planet ? name(p) : sim.ghost ? `where ${middle()} was` : main ? name(main.id) : '', near: p, bottom: planet ? planet.r : Math.max(near / 3, inner / 25), top: wide * 1.7 };
}
/** What stands next to a body that is in the visitor's hand. */
function noteNow(): { id: string; text: string; from?: string } | null {
  const p = sim.pin; const b = p && sim.world.body(p.id); const c = b && about(b);
  if (p && b && c && sim.fly) return { id: p.id, text: `${b.name}: ${sim.fly}`, from: c.id };
  if (p && b && c) return { id: p.id, text: `${b.name}, ${far(Math.hypot(...p.off))} from ${name(c.id)}`, from: c.id };
  if (sim.hint > performance.now() && has('hole')) return { id: 'hole', text: `${sim.world.body('hole')!.name}: drag it where you want it` };
  return null;
}
/** The star's own story while it is the star of the ribbon; otherwise only what it is now. */
function stateFor(b: Body): StarState {
  if (b.id !== 'sun' || !lives()) return stateOf(b);
  if (!sim.disturbed) return sim.track.at(sim.age);
  const f = sim.freeze!; return b.T === f.T ? { ...f, mass: b.m, R: b.r / SUN_R } : stateOf(b);
}
/** In life mode there are no events: say it when a planet is gone. */
function news(): void {
  const gone = start.filter((b) => b.kind === 'planet' && !has(b.id)).map((b) => b.id);
  for (const id of gone) if (!sim.gone.includes(id) && sim.playing) ui.say(`${start.find((b) => b.id === id)!.name} is inside the star now.`);
  sim.gone = gone;
}

// ---------------------------------------------------------------- what the screen says
/** How far the second run has gone from this one. */
function apartNow(): string {
  const w = sim.twin, i = w ? w.index(sim.world.t) : -1; if (!w || i < 0) return ''; const d = w.gap(i);
  return `The second run is ${far(d)} away from this one.`;
}
const moved = (): string => `${plain(sim.twin?.km ?? 0)} km`;
/** What happens in the second run, and when the two part. */
function tellTwin(): void {
  const w = sim.twin; if (!w || !w.n) return; const say = (when: number, text: string, mark: string, weight: number): void => { if (!sim.log.some((l) => l.text === text)) sim.log.push({ when: span(when), text, t: when, mark, weight }); };
  const i = w.index(sim.world.t); if (i > 0 && !sim.log.some((l) => l.mark === 'The two runs part') && w.gap(i) > 0.04 * w.wide0) say(w.time(i), `Here the two runs part. ${moved()} at the start ${w.km < 1.5 ? 'has' : 'have'} become ${far(w.gap(i))}, and soon the two have nothing in common.`, 'The two runs part', 3.6);
  const E = w.world.events; for (const e of E) if (e.t <= sim.world.t && !E.some((o) => o.t === e.t && o.id === e.by && o.by === e.id && E.indexOf(o) < E.indexOf(e))) { const text = tell(e, w.world), who = w.world.known.get(e.id)?.name ?? ''; if (text) say(e.t, `In the second run, ${text.replace(/^The /, 'the ')}`, `Second run: ${who.replace(/^The /, 'the ')} ${e.kind === 'escaped' ? 'leaves' : e.kind === 'swallowed' ? 'falls in' : e.kind === 'collided' ? 'is hit' : 'is torn apart'}`, e.id === 'earth' ? 3.5 : 1); }
}
/** Why there is a ring where a planet was. */
function rushing(): string {
  if (sim.disturbed || stage.stand) return ''; const rings = sim.world.bodies.filter((b) => b.kind === 'planet' && (smears.now.get(b.id)?.part ?? 0) > 0.9); if (!rings.length) return '';
  const b = rings.find((q) => q.id === 'earth') ?? rings.at(-1)!, n = smears.now.get(b.id)!.turns;
  return ` ${b.name} goes round ${plain(n, 2)} times a second now, so all you see is its ring.`;
}
function told(): { clock: string; now: string } {
  if (stage.far) return { clock: `${plain(Math.max(1000, stage.dist / LY), 2)} light years away`, now: `${stage.dist > 3e4 * LY ? 'The Milky Way, about 100,000 light years across. The Sun is one of its 100 to 400 billion stars.' : 'Between the arms of the Milky Way.'} ${GALAXY.assumed}` };
  if (sim.disturbed) {
    const lit = sim.world.bodies.some((b) => isSun(b) && (b.L ?? 0) > 0) || (sim.ghost && sim.world.newsArrivesIn(stage.focus || 'earth') > 0);
    return { clock: `${span(sim.since)} into the experiment`, now: lit ? apartNow() : 'No star shines here now. The faint light is starlight, drawn far brighter than it is.' };
  }
  if (!lives()) { const at = new Date(sim.came + sim.stayed * 365.25 * 86_400_000); const when = Number.isNaN(at.getTime()) || sim.stayed > 5000 ? `${span(sim.stayed)} from now` : at.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }); return { clock: when, now: (sim.here.assumed + rushing()).trim() }; }
  const s = sim.track.at(sim.age); const d = sim.track.death; const after = sim.age - d.age;
  const wide = s.R >= 1.05 ? `${plain(s.R, s.R < 10 ? 2 : 3)} times as wide as the Sun today` : s.R > 0.95 ? (home() ? 'as wide as today' : 'as wide as the Sun') : s.R > 0.06 ? `${plain(s.R * 100, 2)}% as wide as the Sun today` : s.phase === 'hole' ? `${far(2 * s.R * SUN_R)} wide` : s.R > 1e-3 ? `${plain(s.R * 109.2, 2)} times as wide as Earth` : `${far(2 * s.R * SUN_R)} wide`;
  const eaten = sim.gone.filter((id) => id !== 'pluto').map((id) => start.find((b) => b.id === id)!.name);
  if (after > 0 && after < 1e6) {
    const g = gasAt(d, after); const gas = 2 * g.r;
    const said = d.how === 'supernova' ? `after the explosion. The gas flies off at ${plain(g.v, 2)} km/s and is ${far(gas)} across.` : d.how === 'planetary' ? `after it let go of its outer layers. The gas is ${far(gas)} across.` : d.how === 'failed' ? 'after it fell in on itself.' : 'after its fire went out.';
    return { clock: `${span(after)} ${said.split('. ')[0].replace(/\.$/, '')}`, now: said.includes('. ') ? said.split('. ').slice(1).join('. ') : `${plainPhase(s, sim.mass)}, ${wide}.` };
  }
  return { clock: `${fmtAge(sim.age)} old`, now: `${plainPhase(s, sim.mass)}, ${wide}.${eaten.length ? ` It has swallowed ${eaten.length < 3 ? eaten.join(' and ') : `every planet out to ${eaten.at(-1)}`}.` : ''}${rushing()}` };
}
/** The world that fills the picture, if it is not a star. */
const portrait = (): Body | undefined => {
  const b = sim.world.body(sim.selected); if (!b || !(b.kind === 'planet' || b.kind === 'moon') || stage.far || stage.stand) return undefined;
  if (stage.focus === b.id) return stage.want < b.r * 60 ? b : undefined;
  const p = b.kind === 'moon' && b.parent === stage.focus ? sim.world.body(b.parent) : undefined; return p && stage.want < 7 * apart(b.pos, p.pos) ? b : undefined; // a moon and its planet in one picture
};
function headline(title: string): { title: string; clock: string; now: string } {
  const all = rocks(); if (all?.told) return { title: 'Asteroids', clock: `${count(LIST.known)} were known on ${dayOf(LIST.day)}`, now: `Each fine dot is one, on its measured orbit. ${count(all.shown)} are drawn, far too large. In truth large ones are about 3 million km apart.${zoneSays()}` };
  const t = told(), more = zoneSays(), b = sim.disturbed ? undefined : portrait(), c = b && about(b); let now = t.now;
  if (b && c) { const f = (l: string): string | undefined => facts.find((q) => q.label === l)?.value, turn = f(b.kind === 'moon' ? 'One turn takes' : 'Its year'), T = f('Average temperature'); const d = apart(b.pos, c.pos), km = d * AU_KM; now = `${km < 1e7 ? far(d) : km < 1e9 ? `${plain(km / 1e6, 3)} million km` : `${plain(km / 1e9, 3)} billion km`} from ${name(c.id)}.${turn ? ` One trip round ${name(c.id)} takes ${turn}.` : ''}${T ? ` ${T} on average.` : ''}`; }
  return { title: b ? (stage.focus === b.id ? b.name : `${sim.world.body(stage.focus)!.name} and ${name(b.id)}`) : sim.disturbed && sim.title && !stage.stand && !stage.far ? sim.title : title, clock: b && lives() ? `${title} is ${t.clock}` : t.clock, now: (more && now && !/[.!?]$/.test(now) ? `${now}.${more}` : now + more).trim() };
}

/** What the button beside "Copy link" offers: the way back to how things were, if anything has changed. */
function wayBack(): string {
  if (stage.far && !host.show) return 'Back to the Sun'; if (host.show || sim.disturbed || sim.goal) return 'Start again'; if (stage.stand) return '';
  const own = sim.here.star ?? { birthMass: 1, age: SUN_AGE }; return (lives() ? sim.mass !== own.birthMass || Math.abs(sim.age - own.age) > 1e6 : sim.stayed > 2) ? 'Back to today' : '';
}
let facts: UiModel['facts'] = []; let factsAt = 0; let factsOf = '';
function model(now: number): UiModel {
  const s = sim.disturbed ? sim.freeze! : stateNow(); const me = sim.world.body(sim.selected);
  if (Math.abs(now - factsAt) > 200 || factsOf !== sim.selected) { factsAt = now; factsOf = sim.selected; facts = me ? factsFor(sim.world, sim.selected, s) : []; }
  const c = me && about(me); const holds = !!me && me.kind !== 'planet' && me.kind !== 'moon';
  const row = (b: Body, alive: boolean): UiModel['bodies'][number] => ({ id: b.id, name: b.name, color: b.color, kind: b.kind, alive });
  const known = new Set(start.map((b) => b.id)); const extra = sim.world.bodies.filter((b) => !known.has(b.id)).map((b) => row(b, true));
  const rows = start.filter((b) => !sim.taken.has(b.id)).map((b) => { const live = sim.world.body(b.id); return row(live ?? b, !!live); }); rows.splice(rows[0]?.kind === 'planet' ? 0 : 1, 0, ...extra.filter((b) => b.kind !== 'moon'));
  for (const b of extra) if (b.kind === 'moon') { const i = rows.findIndex((q) => q.id === sim.world.body(b.id)!.parent); let k = i < 0 ? rows.length : i + 1; while (i >= 0 && rows[k]?.kind === 'moon') k++; rows.splice(k, 0, b); } // a moon stands under its planet
  const star = sim.disturbed ? sun()?.name : undefined; const mid = lives() || sim.disturbed ? mainStar(sim.world) : main0();
  const called = star ?? start.find((b) => b.id === 'sun')?.name ?? 'The Sun';
  const title = home() ? (sim.disturbed && !star ? 'No Sun' : called === 'The star' ? `A star of ${many(sim.mass, 'Sun')}` : called) : mid && !circles(mid) ? (mid.name === 'The star' ? `A star of ${many(sim.mass, 'Sun')}` : mid.name) : 'No star';
  const standing = stage.stand && sim.world.body(stage.stand.id); const over = stage.far ? 'The Milky Way' : stage.stand ? `The sky of ${name(stage.stand.id)}` : title;
  return {
    film: filmNow(), again: wayBack(),
    today: host.show ? null : today.model(),
    untouched: !sim.goal && !today.on && home() && !sim.disturbed && !stage.far && !stage.stand && !host.show && sim.mass === 1 && Math.abs(sim.age - SUN_AGE) < 1e6, goal: sim.goal && { ...rulesOf(GOALS[sim.goal.n]), say: sim.goal.say, state: sim.goal.state, why: sim.goal.why, next: GOALS[(sim.goal.n + 1) % GOALS.length].id }, goals: GOALS.map((g) => ({ id: g.id, title: g.title, done: wasDone(g.id) })), tour: sim.tour < 0 ? null : { n: sim.tour + 1, of: TOUR.length, title: TOUR[sim.tour].title, text: TOUR[sim.tour].text, also: TOUR[sim.tour].also },
    show: host.model(), shows: SHOWS, place: stage.far ? 'The Milky Way' : sim.here.name, out: stage.far, placeId: sim.here.id, places: WAYS, life: lives(), middle: middle(), star: over, did: sim.did, standing: stage.stand?.id, track: sim.track, age: sim.age, state: s,
    zone: sim.zone, belt: rocks(), dots: dots(), ...headline(over), ...(standing ? { now: skyOf(standing) } : {}), playing: sim.playing, rate: sim.rate, rateMax: sim.disturbed || !lives() ? LIVE_MAX : 1e8, rateNow: sim.rateNow, disturbed: sim.disturbed,
    where: me && c && me !== mainStar(sim.world) ? { au: apart(me.pos, c.pos), of: name(c.id), moon: me.kind === 'moon' && c.id === me.parent, holds, held: sim.pin?.id === me.id } : null,
    holeRadius: me?.kind === 'hole' ? me.r * AU_KM * 1000 : null, bodies: rows, selected: sim.selected, facts, log: sim.log, mass: sim.disturbed && !sim.own ? sun()?.m ?? 0 : sim.mass, gravity: sim.gravity, own: sim.own, perPixel: stage.stand ? 0 : stage.perPixel,
    mult: sim.disturbed && me && sim.real.has(me.id) ? { m: me.id === 'sun' && sim.own && isSun(me) ? sim.mass / sim.base : me.m / sim.real.get(me.id)!.m, r: me.r / sim.real.get(me.id)!.r } : { m: 1, r: 1 },
  };
}

let last = performance.now();
function loop(now: number): void {
  stage.keepUp(now - last, whereNow()); const dt = Math.min(0.05, (now - last) / 1000); last = now;
  const event = movie.film && 'show' in movie.film.of ? movie.film : null; if (event) { movie.step(dt, sim.playing); if (movie.film === event) guide(event); }
  if (home() && !host.run && !movie.film && now > 2500 && !(import.meta.env.DEV && new URLSearchParams(location.search).has('nobelt'))) stage.readyBelt((w) => { if (sim.disturbed) w.begin(beltNow(), sim.world.frame); });
  if (event && !host.run && !movie.held) endFilm(); // the event could not go on
  if (host.run) host.tick(dt, !movie.film && sim.playing && !ui.holding()); else tick(dt);
  const m = model(now); ui.update(m); cinema.update(movie.film ? (host.run ? host.clock : movie.film.corner(moment(movie.film, movie.t), movie.t, stage.dist)) : '', sim.playing, movie.film ? dark(movie.film, movie.t) : 0);
  requestAnimationFrame(loop);
}
stage.want = stage.dist = frameFor('sun'); stage.faceGalaxy(-0.75, true); stage.tilt(0.16);
const uiBox = document.getElementById('ui')!;
/** Keep the middle of the picture clear of the controls, and on a phone clear of an open sheet as well. */
const raise = (): void => {
  if (movie.film) { stage.raise = stage.aside = 0; return; }
  const panel = uiBox.querySelector<HTMLElement>('.ul-panel'), phone = innerWidth <= 720, sheet = phone ? panel?.offsetHeight ?? 0 : 0; stage.aside = phone || !panel?.offsetWidth ? 0 : (panel.offsetLeft > innerWidth / 3 ? 0.5 : -0.5) * (panel.offsetWidth + 16);
  stage.raise = ((parseFloat(uiBox.style.getPropertyValue('--deck')) || 0) + sheet) * (sheet ? 0.45 : 0.36); };
setInterval(raise, 200);
void stage.sky.ready.finally(() => { document.getElementById('view')!.classList.add('on'); });
settle(); requestAnimationFrame(loop);
// The browser's Back button goes back through the places and shows, and the address always says where one is.
const whereNow = (): string => (host.show ? `show ${host.show.id}` : today.on ? 'puzzle' : stage.far ? GALAXY.id : `${sim.here.id}${stage.stand ? ` ${stage.stand.id}` : ''}`);
let stands0 = whereNow(), restoring = false, walked = false;
const restore = async (): Promise<void> => {
  restoring = true;
  try { if (location.hash.length > 1) await openAddress(location.hash); else { closeShow(); if (today.on) reset(); if (stage.stand) standOn(); if (stage.far || !home()) go('solar'); } }
  finally { restoring = false; stands0 = whereNow(); }
};
setInterval(() => {
  if (restoring || host.busy) return; const w = whereNow(); if (w === stands0) return; stands0 = w; ui.say('');
  const walking = sim.tour >= 0; history[walking && walked ? 'replaceState' : 'pushState'](null, '', new URL(address()).hash || location.pathname + location.search); walked = walking; // the whole tour is one step back
}, 200);
addEventListener('popstate', () => { restoring = true; endFilm(); sim.tour = -1; walked = false; void restore(); });

// For tests, pictures and agents.
const lab = { sim, stage, ui, setAge, setMass, select, selectAll, run, reset, setGravity, setBody, setHole, addBody, takeAway, forecast: (p: Part) => forecast(sim.world, p), watchEnd, place, letGo, go, standOn, address, openAddress, tour, zone, goal, today, undo, places: WAYS, shows: SHOWS, host, openShow, closeShow, angleOf, model, tape, ringNew, movie, playFilm, endFilm, rewind, HOUR, REAL_STARS };
export type Lab = typeof lab;
Object.assign(window, { lab });
if (location.hash.length > 1) void restore(); // only now: the tour needs all of the above
watch(document.getElementById('view') as HTMLCanvasElement, address);
if ('__AGENT__' in window) void import('./agent/link').then((m) => m.connect(lab)); // only on a page that an agent's server gave out
