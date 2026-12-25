// What an agent can tell the page to do, what it is told back, and the sentences for what cannot be done.
// Nothing here touches the screen or the network, so that Node can test it. The contract is docs/mcp.md.
import { YEAR_S } from '../types.ts';
import type { Body, Fact, Kind, LogLine, StarState, StarTrack } from '../types.ts';
import type { World } from '../physics/world.ts';
import { mainStar } from '../physics/world.ts';
import { EXPERIMENTS } from '../physics/experiments.ts';
import type { Experiment, Need } from '../physics/experiments.ts';
import { factsFor, far, orbitOf, plain } from '../physics/facts.ts';
import { add, forecast, MOST, WEIGHTS, type Made, type Part } from '../physics/build.ts';

/** The part of `lab` (src/main.ts) that an agent uses. */
export interface Page {
  sim: {
    here?: { star?: { birthMass: number } }; mode: 'live' | 'life'; disturbed: boolean; title: string; mass: number; base?: number; track: StarTrack; age: number; since: number; stayed?: number;
    rate: number; rateNow: number; playing: boolean; show: boolean; world: World; selected: string; log: LogLine[];
    freeze: StarState | null; pin: { id: string; drag?: boolean } | null; zoomed: boolean;
    /** The experiment is only another star, whose life is known. */
    own?: boolean;
  };
  stage: { focus: string; dist: number; want: number; flying?: number; stand?: { id: string } | null };
  model(now: number): { place: string; placeId?: string; life?: boolean; state: StarState; star: string; clock: string; now: string; out?: boolean; rateMax: number; bodies: { id: string; name: string; kind: Kind; alive: boolean }[]; show?: { id: string; title: string; clock: string; now: string; sure: string; facts: Fact[]; log: LogLine[]; at?: number; stages?: { at: number; label: string; when?: string }[]; needs?: Need[]; params?: Record<string, number | string> } | null };
  setAge(years: number): void;
  setMass(suns: number, base?: number): void;
  select(id: string): void;
  run(id: string, settings?: Record<string, number | string>): void;
  reset(): void;
  setGravity(times: number): void;
  setBody(id: string, change: { m?: number; r?: number }): void;
  setHole?(id: string, metres: number): void;
  place(id: string, au: number, angle?: number): void;
  /** Put a new body on its own path; take one away, or without a name all that circles the main star. */
  addBody?(part: Part): Body | null;
  takeAway?(id?: string): void;
  letGo(how?: 'still' | 'orbit'): void;
  watchEnd(): void;
  /** The film of the experiment that runs, and the way to an earlier moment, in years since it began. */
  tape?: { last: number; past: boolean; marks: { t: number; label: string }[] };
  rewind?(years: number): void;
  /** One of the big events is on the screen instead of the place. */
  closeShow?(): void;
  openShow?(id: string, params?: Record<string, number | string>): Promise<boolean>;
  shows?: readonly { id: string; title: string; needs: Need[]; more?: Need[] }[];
  host?: { show: { id: string } | null; set(p: Record<string, number | string>): Promise<void>; seek(at: number): void };
  /** Stand above a planet or moon and see its sky; without an id, leave it. */
  standOn?(id?: string): void;
  zone?(on?: boolean): void;
  go?(place: string): unknown;
  places?: readonly { id: string; name: string }[];
}

export interface AgentBody {
  id: string; name: string; kind: Kind; massSuns: number | null;
  /** Both counted from `circles`, or from `from` where that is given. The angle goes the way the planets go, 0 = the x axis. */
  distanceAu: number | null; angleDegrees?: number; circles: string | null; from?: string; held?: true; gone?: true;
}
export interface AgentEvent { when: string; text: string }
export interface AgentState {
  place: string; placeName: string; star: string; clock: string; now: string; starAgeYears: number | null;
  /** Birth mass of the star whose life is followed; null where the star in the middle is another one, or none. */
  starBirthSuns: number | null;
  speedYearsPerSecond: number; realSpeedYearsPerSecond?: number; playing: boolean;
  experiment: string | null; secondsPassed?: number;
  /** What has been filmed of the experiment: how long, whether the picture is back at an earlier moment, and what happened when (days since it began). */
  film?: { days: number; past: boolean; moments: { day: number; what: string }[] };
  selected: string; camera: { at: string; distanceAu: number };
  factsOf: string; facts: Fact[]; bodies: AgentBody[]; events: AgentEvent[];
  /** A big event is being shown; the place waits behind it. How sure science is of it: measured, predicted or unknown. */
  show?: { id: string; title: string; sure: string; at?: number; moments?: { at: number; label: string; when?: string }[]; dials?: { id: string; label: string; now: number | string; can: string }[] };
  /** The person stands above this world and sees its sky. */
  standingOn?: string;
  note?: string;
}

/** A plain sentence that goes back to the agent: what is wrong and how to do it right. */
export class Sorry extends Error {}

export type With = Record<string, unknown>;
const list = (a: string[]): string => (a.length < 2 ? (a[0] ?? '') : `${a.slice(0, -1).join(', ')} and ${a[a.length - 1]}`);
const six = (x: number): number => Number(x.toPrecision(6));
const low = (s: string): string => s.trim().toLowerCase().replace(/^the /, '');

// ---------------------------------------------------------------- reading what was asked
/** Leaves out what is empty, and says so when a field has another name. */
function only(what: string, w: With, fields: string[]): With {
  const out: With = {};
  for (const [k, v] of Object.entries(w ?? {})) {
    if (v === undefined || v === null) continue;
    if (!fields.includes(k)) throw new Sorry(fields.length ? `“${what}” has no field “${k}”. It takes ${list(fields)}.` : `“${what}” takes no fields.`);
    out[k] = v;
  }
  return out;
}
function number(w: With, k: string, unit: string, min: number, max: number): number | undefined {
  const v = w[k];
  if (v === undefined) return undefined;
  const said = `${plain(min)} to ${plain(max)} ${unit}`;
  if (typeof v !== 'number' || !Number.isFinite(v)) throw new Sorry(`${k} must be a number: ${said}.`);
  if (v < min || v > max) throw new Sorry(`${k} can be ${said}. You gave ${plain(v)}.`);
  return v;
}

/** Finds a body by its id or its name, in any case, with or without "the". */
export function findBody(lab: Page, asked: unknown): Body {
  const bodies = lab.sim.world.bodies; const here = `Here now: ${list(bodies.map((b) => b.id))}.`;
  if (typeof asked !== 'string' || !asked.trim()) throw new Sorry(`Say which body. ${here}`);
  const q = low(asked); const b = bodies.find((x) => x.id === asked) ?? bodies.find((x) => low(x.id) === q || low(x.name) === q) ?? (q === 'star' ? bodies.find((x) => x === mainStar(lab.sim.world) && x.kind !== 'planet' && x.kind !== 'moon') : undefined);
  if (b) return b;
  const was = lab.model(clock()).bodies.find((x) => !x.alive && (low(x.id) === q || low(x.name) === q)) ?? [...lab.sim.world.known].map(([id, x]) => ({ id, ...x })).find((x) => low(x.id) === q || low(x.name) === q);
  if (was) throw new Sorry(`${was.name} is gone. ${here} Put everything back to have it again.`);
  throw new Sorry(`There is no body “${asked}” here. ${here}`);
}
const clock = (): number => performance.now();
const named = (b: Body): string => b.name.replace(/^The /, 'the ');
const visitorHolds = (lab: Page, id?: string): void => { const p = lab.sim.pin; if (p?.drag && (!id || p.id === id)) throw new Sorry('The visitor is moving this body by hand right now. Try again in a few seconds.'); };

/** The settings of an experiment, checked against what it can do. */
function settingsFor(x: Experiment, given: unknown): Record<string, number | string> {
  if (given === undefined) return {};
  if (typeof given !== 'object' || given === null || Array.isArray(given)) throw new Sorry('settings must be an object, for example { "distance": 2 }.');
  const needs = x.needs ?? []; const out: Record<string, number | string> = {};
  const range = (n: Need): string => (n.kind === 'choice' ? `${n.id} (${n.options.map((o) => `“${o.value}”`).join(', ')})` : `${n.id} (${plain(n.min)} to ${plain(n.max)} ${n.unit})`);
  for (const [k, v] of Object.entries(given as With)) {
    if (v === undefined || v === null) continue;
    const n = needs.find((q) => q.id === k);
    if (!n) throw new Sorry(needs.length ? `The experiment “${x.id}” has no setting “${k}”. It has ${list(needs.map(range))}.` : `The experiment “${x.id}” has no settings.`);
    if (n.kind === 'choice') {
      const o = n.options.find((q) => q.value === v || (typeof v === 'string' && (low(q.value) === low(v) || low(q.label) === low(v))));
      if (!o) throw new Sorry(`${k} must be one of ${n.options.map((q) => `“${q.value}”`).join(', ')}.`);
      out[k] = o.value;
    } else out[k] = number({ [k]: v }, k, n.unit, n.min, n.max)!;
  }
  return out;
}

// ---------------------------------------------------------------- the commands that change the world
const SPEED_MAX = 1e8; // years a second
const lives = (lab: Page): boolean => lab.model(clock()).life !== false;
const NO_LIFE = 'In the middle of this place is no star whose life is known, so it has no age, no other mass and no end to watch. Go to another place for that.';
/** The star of the ribbon, still itself: not taken away, and not swapped for one whose life is not known. */
function ownStar(lab: Page): boolean {
  const b = lab.sim.world.body('sun'); const f = lab.sim.disturbed && !lab.sim.own ? lab.sim.freeze : null;
  return lives(lab) && !!b && (!f || b.T === f.T);
}
const STAR_MIN = 0.08, STAR_MAX = 150; // Suns: what the star formulas know
/** What the star of the ribbon really weighs, birth mass in Suns: "twice as heavy" is counted from this. */
const realSuns = (lab: Page): number => (lab.sim.own ? lab.sim.base ?? lab.sim.mass : lab.sim.here?.star?.birthMass ?? 1); // the star that counts as “as it really is”: main.ts keeps it when it is made heavier

type Done = string | undefined | Promise<string | undefined>;
/** Carries out a command, whole or not at all. Returns the body that the answer is about.
 *  `look`, `wait`, `caption` and `picture` need the screen and are in link.ts. */
export function act(lab: Page, what: string, asked: With): Done {
  const go = plan(lab, what, asked);
  if (what !== 'show' && (what !== 'time' || Object.keys(asked).some((k) => k !== 'playing'))) lab.closeShow?.(); // what is changed must be seen
  return go();
}
/** Checks everything; what it returns then makes the change. */
function plan(lab: Page, what: string, asked: With): () => Done {
  const { sim } = lab;
  switch (what) {
    case 'time': {
      const w = only(what, asked, ['speed', 'playing', 'starAge', 'experimentDays']);
      const speed = number(w, 'speed', 'years a second', 0, SPEED_MAX); const age = number(w, 'starAge', 'years', 0, 1e14), days = number(w, 'experimentDays', 'days', 0, 1e12);
      if (w.playing !== undefined && typeof w.playing !== 'boolean') throw new Sorry('playing must be true or false.');
      if (speed === undefined && age === undefined && days === undefined && w.playing === undefined) throw new Sorry('Say what to change: speed (years a second), playing (true or false), starAge (years since the star was born) or experimentDays (days since the experiment began).');
      if (days !== undefined) {
        if (age !== undefined) throw new Sorry('Give one of the two: starAge or experimentDays.');
        if (!sim.disturbed || !lab.rewind || !lab.tape) throw new Sorry('No experiment is running, so there is no earlier moment of one to go back to.');
        if (days > lab.tape.last * 365.25 * 1.001) throw new Sorry(`The experiment has run for ${plain(lab.tape.last * 365.25)} days so far. Go to a moment before that, or let time run on.`);
      }
      const max = lab.model(clock()).rateMax;
      if (age !== undefined && !lives(lab)) throw new Sorry(NO_LIFE);
      if (speed !== undefined && age === undefined && speed > max) throw new Sorry(`While every body is moved by gravity, as it is now, time can run at most ${plain(max)} years a second.${lives(lab) ? ` Go to an age of the star first: that ends the experiment and follows the star’s own life, at up to ${plain(SPEED_MAX)} years a second.` : ''}`);
      return () => {
        if (age !== undefined) lab.setAge(age); if (days !== undefined) lab.rewind!(days / 365.25);
        if (speed) { sim.show = false; sim.rate = speed; } // the same as the dial on the screen
        if (speed === 0) sim.playing = false; else if (typeof w.playing === 'boolean') sim.playing = w.playing;
        return age !== undefined ? mainStar(sim.world)?.id : undefined;
      };
    }
    case 'star': {
      const w = only(what, asked, ['mass']); const m = number(w, 'mass', 'Suns', STAR_MIN, STAR_MAX);
      if (m === undefined) throw new Sorry('Give the new mass of the main star in Suns, for example { "mass": 25 }.');
      if (!lives(lab)) throw new Sorry(NO_LIFE);
      if (!sim.world.body('sun')) throw new Sorry('The star of this place is gone in this experiment. Put everything back first, then change its mass.');
      return () => { lab.setMass(m); return 'sun'; };
    }
    case 'change': {
      const w = only(what, asked, ['body', 'massTimes', 'sizeTimes', 'radiusMetres', 'distanceAu', 'angle']); const b = findBody(lab, w.body); const hole = b.kind === 'hole';
      const m = number(w, 'massTimes', 'times its real mass', 0.001, 1e6), r = number(w, 'sizeTimes', 'times its real size', 0.001, 1e4);
      const metres = number(w, 'radiusMetres', 'metres', 0.001, 1.92e13), au = number(w, 'distanceAu', 'AU', 1e-6, 1e5), angle = number(w, 'angle', 'degrees', -360, 360);
      if ([m, r, metres, au, angle].every((x) => x === undefined)) throw new Sorry('Say what to change: massTimes, sizeTimes, the distance or the angle, and for a black hole its radius.');
      if (metres !== undefined && !hole) throw new Sorry(`Only a black hole is set by its radius. For ${named(b)} give sizeTimes: 2 makes it twice as wide.`);
      if (r !== undefined && hole) throw new Sorry('The size of a black hole follows from its mass. Give another radius, or massTimes.');
      if (metres !== undefined && m !== undefined) throw new Sorry('Give massTimes or the radius, not both: the one follows from the other.');
      if (metres !== undefined && !lab.setHole) throw new Sorry('This page cannot change a black hole’s radius yet. Start the experiment “hole” again with another radius.');
      let to = au;
      if (au !== undefined || angle !== undefined) {
        const from = reference(sim.world, b);
        if (!from || b === mainStar(sim.world)) throw new Sorry(`Distances are counted from ${named(b)}. Move another body instead.`);
        visitorHolds(lab, b.id); to ??= apart(b, from);
        if (to < from.r) throw new Sorry(`${plain(to)} AU is inside ${named(from)}, whose surface is ${plain(from.r)} AU from its centre. Give more than that.`);
      }
      // a main star that is made heavier is another star: it gets the size, heat and light that go with its mass
      const suns = (m ?? 1) * realSuns(lab); const another = b.id === 'sun' && !hole && ownStar(lab);
      if (another && m !== undefined && (suns < STAR_MIN || suns > STAR_MAX)) throw new Sorry(`${plain(m)} times would be ${plain(suns)} Suns. A star can weigh ${STAR_MIN} to ${STAR_MAX} Suns here.`);
      if (m !== undefined && !another && !hole && b.id === 'sun' && lives(lab)) throw new Sorry(`The weight of ${named(b)} cannot be changed: it was put here with the weight that was measured. Give the star in the middle another mass in Suns instead.`);
      return () => {
        if (m !== undefined) { if (another) lab.setMass(suns, realSuns(lab)); else lab.setBody(b.id, { m }); }
        if (r !== undefined) lab.setBody(b.id, { r });
        if (metres !== undefined) lab.setHole!(b.id, metres);
        if (to !== undefined) lab.place(b.id, to, angle);
        return b.id;
      };
    }
    case 'add': {
      const w = only(what, asked, ['bodies', 'onlyTheStar']); if (!lab.addBody || !lab.takeAway) throw new Sorry('This page cannot add bodies.'); if (w.onlyTheStar !== undefined && typeof w.onlyTheStar !== 'boolean') throw new Sorry('onlyTheStar must be true or false.');
      const all = Array.isArray(w.bodies) ? w.bodies as With[] : []; if (!all.length && !w.onlyTheStar) throw new Sorry('Say what to add: bodies, a list of { suns, distanceAu }.'); if (all.length > MOST) throw new Sorry(`At most ${MOST} bodies fit here.`);
      // everything is tried on a copy first: either all of it can be done, or nothing is
      const world = sim.world.clone(), s = mainStar(world); if (w.onlyTheStar) for (const b of world.bodies.filter((q) => q !== s)) world.remove(b.id);
      const parts = all.map((one, i): Part & { round?: string } => {
        const q = only('add', one, ['name', 'made', 'suns', 'distanceAu', 'stretch', 'around', 'angle']), said = typeof q.name === 'string' && q.name.trim() ? `“${q.name.trim()}”` : `body ${i + 1} of the list`, made = (q.made ?? 'world') as Made; if (!(made in WEIGHTS)) throw new Sorry(`made must be one of ${Object.keys(WEIGHTS).join(', ')}.`);
        const suns = number(q, 'suns', 'Suns', ...WEIGHTS[made]), au = number(q, 'distanceAu', 'AU', 1e-6, 1e4); if (suns === undefined || au === undefined) throw new Sorry(`Give suns and distanceAu for ${said}.`);
        const name = low(String(q.around ?? '')), c = name ? world.bodies.find((b) => low(b.id) === name || low(b.name) === name) : mainStar(world); if (!c) throw new Sorry(name ? `There is no “${q.around}” that ${said} could go round. There are: ${list(world.bodies.map((b) => b.name))}.` : 'There is nothing left here that anything could go round.');
        const p: Part = { made, suns, au, stretch: number(q, 'stretch', '(0 is a circle)', 0, 0.95), angle: number(q, 'angle', 'degrees', -360, 360), around: c.id, ...(typeof q.name === 'string' ? { name: q.name } : {}) }, f = forecast(world, p);
        if (f.no) throw new Sorry(`${said}: ${f.text}`); const b = add(world, p)!; return { ...p, name: b.name, round: c.name };
      });
      return () => { let last: Body | null = null; if (w.onlyTheStar) lab.takeAway!(); for (const { round, ...p } of parts) last = lab.addBody!({ ...p, around: sim.world.bodies.find((b) => b.name === round)?.id }) ?? last; return last?.id; };
    }
    case 'take': {
      const w = only(what, asked, ['body']); if (!lab.takeAway) throw new Sorry('This page cannot take bodies away.'); const b = findBody(lab, w.body); if (sim.world.bodies.length < 2) throw new Sorry(`${named(b)} is all there is here.`);
      return () => { lab.takeAway!(b.id); return undefined; };
    }
    case 'run': {
      const w = only(what, asked, ['experiment', 'settings']); const q = typeof w.experiment === 'string' ? w.experiment : '';
      const x = EXPERIMENTS.find((e) => e.id === q) ?? EXPERIMENTS.find((e) => low(e.id) === low(q) || low(e.title) === low(q));
      if (!x) throw new Sorry(`${q ? `There is no experiment “${q}”` : 'Say which experiment'}. There are: ${EXPERIMENTS.map((e) => `${e.id} (${e.title})`).join('; ')}.`);
      const settings = settingsFor(x, w.settings);
      return () => {
        const was = sim.world; lab.run(x.id, settings);
        if (sim.world === was) throw new Sorry(`“${x.title}” needs Earth, the Moon or Jupiter, so it works only in the solar system. Go there first.`); // every experiment starts in a new world
        return undefined;
      };
    }
    case 'gravity': {
      const g = number(only(what, asked, ['times']), 'times', 'times its real strength', 0.01, 100);
      if (g === undefined) throw new Sorry('Say how strong gravity should be, for example { "times": 2 }.');
      return () => { lab.setGravity(g); return undefined; };
    }
    case 'letGo': {
      const w = only(what, asked, ['how']); const how = w.how ?? 'still';
      if (how !== 'still' && how !== 'orbit') throw new Sorry('how must be “still” (it starts from a standstill and falls) or “orbit” (it gets the speed that keeps it circling).');
      const held = sim.pin?.id;
      if (!held) throw new Sorry('Nothing is being held in place. Planets and moons go on by themselves as soon as they are moved; a star or a black hole is held after you set its distance.');
      visitorHolds(lab); return () => { lab.letGo(how); return held; };
    }
    case 'watchEnd': only(what, asked, []); if (!lives(lab)) throw new Sorry(NO_LIFE); return () => { lab.watchEnd(); return 'sun'; };
    case 'reset': only(what, asked, []); return () => { lab.reset(); return undefined; };
    case 'go': {
      const w = only(what, asked, ['place']); const all = lab.places ?? []; const q = typeof w.place === 'string' ? w.place : '';
      if (!lab.go || !all.length) throw new Sorry('This page knows only the solar system for now.');
      const p = all.find((x) => x.id === q) ?? all.find((x) => low(x.id) === low(q) || low(x.name) === low(q));
      if (!p) throw new Sorry(`${q ? `There is no place “${q}”` : 'Say where to go'}. There are: ${all.map((x) => `${x.id} (${x.name})`).join('; ')}.`);
      return () => { const r = lab.go!(p.id); return r instanceof Promise ? r.then(() => undefined) : undefined; };
    }
    case 'stand': {
      const w = only(what, asked, ['body']); if (!lab.standOn) throw new Sorry('This page cannot do that.');
      if (w.body === undefined) return () => { lab.standOn!(); return undefined; };
      const b = findBody(lab, w.body); if (b.kind !== 'planet' && b.kind !== 'moon') throw new Sorry(`One can stand on planets and moons only, and ${named(b)} is none.`);
      return () => { lab.standOn!(b.id); return b.id; };
    }
    case 'zone': {
      const w = only(what, asked, ['on']); if (!lab.zone) throw new Sorry('This page cannot do that.'); if (w.on !== undefined && typeof w.on !== 'boolean') throw new Sorry('“on” must be true or false.');
      return () => { lab.zone!(w.on !== false); return undefined; };
    }
    case 'show': {
      const w = only(what, asked, ['id', 'settings', 'moment', 'at']); const all = lab.shows ?? []; if (!lab.openShow || !all.length) throw new Sorry('This page has no big events.');
      const show = all.find((x) => x.id === w.id) ?? all.find((x) => typeof w.id === 'string' && low(x.title) === low(w.id)); if (!show) throw new Sorry(`${typeof w.id === 'string' ? `There is no big event “${w.id}”` : 'Say which big event'}. There are: ${all.map((x) => `${x.id} (${x.title})`).join('; ')}.`);
      const at = number(w, 'at', '(0 is the beginning, 1 the end)', 0, 1), set: Record<string, number | string> = {};
      for (const [k, v] of Object.entries((w.settings ?? {}) as With)) {
        if (v === undefined || v === null) continue; const all = [...show.needs, ...(show.more ?? [])], n = all.find((q) => q.id === k); if (!n) throw new Sorry(`“${show.id}” has no setting “${k}”. It has: ${all.map((q) => `${q.id} (${can(q)})`).join('; ')}.`);
        if (n.kind === 'range') { const x = typeof v === 'string' ? Number(v) : v; set[k] = number({ [k]: x }, k, n.unit, n.min, n.max)!; } else { const o = n.options.find((q) => q.value === v || low(q.label) === low(String(v))); if (!o) throw new Sorry(`${k} can be ${can(n)}.`); set[k] = o.value; }
      }
      const moment = typeof w.moment === 'string' ? low(w.moment) : '';
      return async () => {
        if (lab.host?.show?.id === show.id) { if (Object.keys(set).length) await lab.host.set(set); } else if (!await lab.openShow!(show.id, set)) throw new Sorry('This big event could not be worked out.');
        for (let i = 0; i < 80 && lab.model(clock()).show?.facts.some((f) => f.value.startsWith('Being worked out')); i++) await new Promise((ok) => setTimeout(ok, 150)); // some are worked out for a few seconds
        const stages = lab.model(clock()).show?.stages ?? []; sim.playing = true; if (at !== undefined) lab.host?.seek(at);
        if (moment) { const s = stages.find((q) => low(q.label) === moment) ?? stages.find((q) => low(q.label).includes(moment)); if (!s) throw new Sorry(`It has no moment “${w.moment}”. Its moments: ${stages.map((q) => q.label).join('; ')}.`); lab.host?.seek(s.at); }
        return undefined;
      };
    }
    default: throw new Sorry(`The page does not know “${what}”.`);
  }
}
/** What a dial of a big event can be, in words. */
const can = (n: Need): string => (n.kind === 'range' ? `${plain(n.min)} to ${plain(n.max)}${n.unit ? ` ${n.unit}` : ''}` : n.options.map((o) => o.value).join(', '));

/** Where the camera should go. `distanceAu` undefined: a good distance for this body. */
export function lookAt(lab: Page, asked: With): { id: string; distanceAu?: number; seconds: number } {
  const w = only('look', asked, ['at', 'distanceAu', 'seconds']); const seconds = number(w, 'seconds', 'seconds', 0, 60) ?? 0; const d = number(w, 'distanceAu', 'AU', 1e-12, 4e6);
  const all = typeof w.at === 'string' && ['all', 'everything', 'whole system'].includes(low(w.at));
  const b = all ? mainStar(lab.sim.world) : findBody(lab, w.at);
  if (b && d !== undefined) { const least = b.r * (b.kind === 'hole' ? 5 : 1.12); if (d < least) throw new Sorry(`The camera cannot go closer to ${named(b)} than ${far(least)} (${plain(least)} AU) from its centre.`); }
  return { id: all ? 'all' : b!.id, distanceAu: d, seconds };
}

const apart = (a: Body, b: Body): number => Math.hypot(a.pos[0] - b.pos[0], a.pos[1] - b.pos[1], a.pos[2] - b.pos[2]);
const angleOf = (b: Body, c: Body): number => Math.round((Math.atan2(b.pos[1] - c.pos[1], b.pos[0] - c.pos[0]) * 180) / Math.PI + 360) % 360;
/** What a body's distance is counted from: a moon's planet, for all others the main star. The same rule as in main.ts. */
function reference(w: World, b: Body): Body | undefined {
  const p = b.kind === 'moon' && b.parent ? w.body(b.parent) : undefined; if (p) return p;
  const s = mainStar(w); return s === b ? undefined : s;
}

// ---------------------------------------------------------------- what happened since the last answer
const born = (age: number): string => `${plain(age, 4)} years old`;
/** Listens to the world between two answers. Experiments write their own log; the star's life has none, so its turns are noted here. */
export class Story {
  private readonly told = new Set<LogLine>();
  private again = new Set<LogLine>(); // told before, but the picture has gone back to before it: it will happen once more
  private life: AgentEvent[] = [];
  private was: { world: World; track: StarTrack; mode: string; age: number; stage: number; planets: string[]; at: number } | null = null;
  private readonly lab: Page;
  constructor(lab: Page) { this.lab = lab; this.see(); this.take(); }

  /** Call once a frame. */
  see(): void {
    const s = this.lab.sim; const was = this.was;
    const stage = s.track ? s.track.stages.findIndex((q) => s.age < q.to) : -1;
    const now = { world: s.world, track: s.track, mode: s.disturbed ? 'experiment' : s.mode, age: s.age, stage, planets: s.world.bodies.filter((b) => b.kind === 'planet').map((b) => b.id), at: s.disturbed ? s.since : -1 };
    this.was = now;
    if (!was) return;
    if (was.world === now.world && was.at >= 0 && now.at >= 0) this.film(was.at, now.at, Math.max(s.rateNow, s.rate) * 0.2);
    if (was.world !== now.world) { this.again.clear(); this.life = []; return; } // another beginning: what happened before it is no longer true here
    // only what time itself did, not a hand on the ribbon
    if (now.mode !== 'life' || was.mode !== 'life' || was.track !== now.track || !s.playing || !(now.age > was.age) || now.age - was.age > s.rateNow * 0.2) return;
    const d = s.track.death; const name = this.lab.model(clock()).star;
    if (was.age < d.age && now.age >= d.age) this.life.push({ when: born(d.age), text: ending(name, s.track) });
    else if (now.stage !== was.stage && now.stage >= 0) this.life.push({ when: born(now.age), text: `${name} enters another part of its life: ${s.track.stages[now.stage].label.toLowerCase()}.` });
    const lost = was.planets.filter((id) => !now.planets.includes(id));
    if (lost.length && now.age < d.age) { const rows = this.lab.model(clock()).bodies; this.life.push({ when: born(now.age), text: `${list(lost.map((id) => rows.find((q) => q.id === id)?.name ?? id))} ${lost.length > 1 ? 'are' : 'is'} inside the star now.` }); }
  }
  /** The film of the experiment was taken back, or forward: what happens again is news again, what is only jumped over is not. */
  private film(was: number, now: number, most: number): void {
    if (now < was) for (const l of this.told) { if ((l.t ?? 0) > now) { this.told.delete(l); this.again.add(l); } }
    else for (const l of this.again) if ((l.t ?? 0) <= now) { this.again.delete(l); if (now - was > most) this.told.add(l); }
  }
  private readonly seen = new Set<string>(); // of a show: its lines are written anew every frame
  private static key(l: LogLine): string { return `${l.when}|${l.text}`; }
  private fresh(): LogLine[] {
    const show = this.lab.model(clock()).show; if (show) return show.log.filter((l) => !this.seen.has(Story.key(l))); this.seen.clear();
    return this.lab.sim.log.filter((l) => l.when /* the first line of an experiment has none: it only says what is tried */ && !this.told.has(l));
  }
  get news(): boolean { return this.life.length > 0 || this.fresh().length > 0; }
  /** Everything new, oldest first. It is told once. */
  take(): AgentEvent[] {
    const log = this.fresh(); for (const l of log) { this.told.add(l); this.seen.add(Story.key(l)); }
    const out = [...this.life, ...log.map(({ when, text }) => ({ when, text }))]; this.life = [];
    return out;
  }
}
function ending(name: string, track: StarTrack): string {
  const d = track.death; const left = d.leaves === 'nothing' ? 'nothing' : `a ${{ whitedwarf: 'white dwarf', neutron: 'neutron star', hole: 'black hole' }[d.leaves]} of ${plain(d.remnant)} Suns`;
  const how = d.how === 'supernova' ? 'exploded as a supernova' : d.how === 'failed' ? 'fell in on itself without a real explosion' : d.how === 'planetary' ? 'let go of its outer layers' : 'ran out of fuel and went out';
  return `${name} ${how} and left ${left}.${d.sure ? '' : ' Science is not sure about this ending for a star of this mass.'}`;
}

/** Counts time until something happens. `step` once a frame; it says why the waiting is over, or null. */
export class Wait {
  years = 0;
  seconds = 0;
  private idle = 0;
  private last: { world: World; disturbed: boolean; at: number };
  private readonly lab: Page; private readonly story: Story;
  private readonly want: { untilEvent: boolean; years: number; seconds: number };
  constructor(lab: Page, story: Story, asked: With) {
    const w = only('wait', asked, ['untilEvent', 'years', 'seconds']); this.lab = lab; this.story = story;
    if (w.untilEvent !== undefined && typeof w.untilEvent !== 'boolean') throw new Sorry('untilEvent must be true or left out.');
    if (typeof w.seconds === 'number' && w.seconds > 45) w.seconds = 45;
    const years = number(w, 'years', 'years', 1e-9, 1e14); const until = w.untilEvent === true;
    this.want = { untilEvent: until, years: years ?? Infinity, seconds: number(w, 'seconds', 'seconds', 0, 45) ?? (until || years !== undefined ? 45 : 5) };
    if (!lab.sim.playing && (until || years !== undefined) && !(until && story.news)) throw new Sorry('Time stands still, so nothing can happen. Let it run first.');
    this.last = this.now();
  }
  private now(): { world: World; disturbed: boolean; at: number } { const s = this.lab.sim; return { world: s.world, disturbed: s.disturbed, at: s.disturbed ? s.since : lives(this.lab) ? s.age : s.stayed ?? 0 }; }
  step(dt: number): 'event' | 'years' | 'seconds' | 'changed' | 'paused' | null {
    const now = this.now(); const was = this.last; this.last = now; this.seconds += dt;
    const moved = now.at - was.at; const own = this.want.years < Infinity || this.want.untilEvent;
    // the visitor, or another command, started something else or dragged the ribbon
    if (now.world !== was.world || now.disturbed !== was.disturbed || moved < 0 || moved > Math.max(this.lab.sim.rateNow, this.lab.sim.rate) * 0.2) { if (own) return 'changed'; } else this.years += moved;
    if (this.want.untilEvent && this.story.news) return 'event';
    if (this.years >= this.want.years) return 'years';
    if (this.seconds >= this.want.seconds) return 'seconds';
    this.idle = this.lab.sim.playing ? 0 : this.idle + dt;
    return own && this.idle > 1.5 ? 'paused' : null;
  }
}

// ---------------------------------------------------------------- the answer
export function stateOf(lab: Page, story: Story, about?: string): AgentState {
  const { sim, stage } = lab; const w = sim.world; const m = lab.model(clock()); const main = mainStar(w);
  const bodies = w.bodies.map((b): AgentBody => {
    const o = orbitOf(w, b.id); const round = o && o.bound && o.a * (1 - o.e) > o.around.r + b.r && sim.pin?.id !== b.id ? o.around : null; // on its way into something is not circling it
    const from = reference(w, b) ?? (b === main ? round ?? undefined : undefined);
    return {
      id: b.id, name: b.name, kind: b.kind, massSuns: six(b.m), distanceAu: from ? six(apart(b, from)) : null, ...(from ? { angleDegrees: angleOf(b, from) } : {}), circles: round?.id ?? null,
      ...(from && from !== round ? { from: from.id } : {}), ...(sim.pin?.id === b.id ? { held: true as const } : {}),
    };
  });
  const lost = new Map<string, { name: string; kind: Kind; m?: number }>();
  for (const r of m.bodies) if (!r.alive) lost.set(r.id, { ...r, m: w.known.get(r.id)?.m });
  if (sim.disturbed) for (const [id, k] of w.known) if (!w.body(id)) lost.set(id, k);
  for (const [id, k] of lost) bodies.push({ id, name: k.name, kind: k.kind, massSuns: k.m === undefined ? null : six(k.m), distanceAu: null, circles: null, gone: true });

  const of = about && w.body(about) ? about : sim.selected;
  const facts = factsFor(w, of, m.state);
  const slow = sim.playing && sim.rateNow < sim.rate * 0.85;
  return {
    place: m.placeId ?? 'solar', placeName: m.place, star: m.star, clock: m.clock, now: m.now, starAgeYears: m.life === false ? null : sim.age, starBirthSuns: ownStar(lab) || (m.life !== false && !sim.disturbed) ? sim.mass : null,
    speedYearsPerSecond: sim.rate, ...(slow ? { realSpeedYearsPerSecond: six(sim.rateNow) } : {}), playing: sim.playing,
    experiment: sim.disturbed ? sim.title : null, ...(sim.disturbed ? { secondsPassed: six(sim.since * YEAR_S), ...(lab.tape ? { film: { days: six(lab.tape.last * 365.25), past: lab.tape.past, moments: lab.tape.marks.slice(-30).map((k) => ({ day: six(k.t * 365.25), what: k.label })) } } : {}) } : {}),
    selected: sim.selected, camera: { at: stage.focus || 'centre of mass', distanceAu: six(stage.dist) },
    factsOf: of, facts: m.out ? [] : facts, bodies: m.out ? bodies.map((b) => ({ ...b, distanceAu: null })) : bodies, // from outside the galaxy one star's planets say nothing
    events: story.take(),
    ...(stage.stand ? { standingOn: stage.stand.id } : {}),
    ...(m.show ? { show: { id: m.show.id, title: m.show.title, sure: m.show.sure, ...(m.show.stages ? { at: six(m.show.at ?? 0), moments: m.show.stages.map((q) => ({ at: six(q.at), label: q.label, ...(q.when ? { when: q.when } : {}) })), dials: (m.show.needs ?? []).map((n) => ({ id: n.id, label: n.label, now: m.show!.params?.[n.id] ?? n.value, can: can(n) })) } : {}) }, clock: m.show.clock, now: m.show.now, facts: m.show.facts } : {}),
  };
}

// ---------------------------------------------------------------- small rules of the link and the caption
/** The key in a page that the server gave out. */
export const keyIn = (html: string): string | null => /__AGENT__\s*=\s*\{\s*"?key"?\s*:\s*["']([^"']+)["']/.exec(html)?.[1] ?? null;
/** Seconds to wait before each new try to reach the server. After the last one the page gives up. */
export const TRIES = [1, 3, 8, 20, 40];

export const CAPTION_MAX = 320;
/** The words on the picture and how long they stay: long enough to read them twice, unhurried. */
export function captionOf(asked: With): { text: string; seconds: number } {
  const w = only('caption', asked, ['text', 'seconds']);
  if (typeof w.text !== 'string') throw new Sorry('Give text: one or two short sentences. An empty text takes the caption away.');
  const text = w.text.replace(/\s+/g, ' ').trim(); const long = [...text].length;
  if (long > CAPTION_MAX) throw new Sorry(`That is ${long} letters. The picture has room for ${CAPTION_MAX}: keep it to two short sentences.`);
  return { text, seconds: number(w, 'seconds', 'seconds', 1, 120) ?? Math.min(48, Math.max(6, 2 + long * 0.15)) };
}

export interface Box { left: number; top: number; right: number; bottom: number }
/** Where the caption can stand: just above the deck, in the middle, clear of the log, the names, the ruler and an open panel.
 *  Null where there is no room at all (a phone with a sheet open). */
export function captionPlace(o: { width: number; height: number; deck: number; log: Box | null; names: Box | null; panel: Box | null; ruler?: Box | null; head: number; tall: number }): { left: number; width: number; bottom: number } | null {
  const phone = o.width <= 720; const pad = phone ? 16 : 28; const most = Math.min(540, o.width - 2 * pad);
  if (phone && o.panel) return null;
  const right = o.panel ? o.panel.left - 28 : o.width - pad;
  const fit = (left: number, least: number, bottom: number): { left: number; width: number; bottom: number } | null => {
    const width = Math.min(most, right - left);
    if (width < least || bottom - o.tall < o.head) return null;
    return { left: Math.round(Math.min(Math.max(o.width / 2 - width / 2, left), right - width)), width: Math.round(width), bottom: Math.round(o.height - bottom) };
  };
  const free = (bottom: number): number => (o.names && o.names.bottom > bottom - o.tall ? o.names.right + 24 : pad); // beside the names, where they reach that far down
  /** The ruler is small: step over it. */
  const over = (p: { left: number; width: number; bottom: number } | null, least: number, from = 0): typeof p => {
    const r = o.ruler, foot = p && o.height - p.bottom; return p && r && foot && p.left + p.width > r.left && p.left < r.right && foot > r.top - 8 && foot - o.tall < r.bottom ? fit(Math.max(from, free(r.top - 10)), least, r.top - 10) : p;
  };
  const base = o.deck - (phone ? 12 : 18);
  if (!o.log) return over(fit(free(base), 260, base), 260);
  // the log grows while things happen: leave it all the room it may take
  const next = Math.max(o.log.right, pad + Math.min(600, o.width * 0.48)) + 40; const beside = phone ? null : over(fit(next, 360, base), 360, next);
  return beside ?? fit(!phone && o.names ? o.names.right + 24 : pad, 260, o.log.top - 14);
}
