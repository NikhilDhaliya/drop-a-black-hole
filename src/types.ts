// The contract between the parts. Every part depends on it: change it with care, and all at once.
// Units in physics: distance AU, mass Suns, time years (365.25 days), all doubles. Axes: J2000 ecliptic, z = north.
import type { Vector3, CubeTexture } from 'three';

export type V3 = [number, number, number];

import type { Part } from './physics/build.ts';
export const GM = 39.476926421373; // AU^3 / yr^2 for one Sun (Gaussian constant)
export const C = 63241.077; // speed of light, AU per year
export const AU_KM = 149_597_870.7;
export const SUN_KG = 1.98841e30;
export const SUN_R = 695_700 / AU_KM; // one solar radius in AU
export const EARTH_M = 3.0034896e-6; // Suns
export const YEAR_S = 31_557_600;
/** Schwarzschild radius in AU of a mass in Suns. */
export const rs = (m: number): number => (2 * GM * m) / (C * C);
export const kms = (auPerYear: number): number => (auPerYear * AU_KM) / YEAR_S;

// ---------------------------------------------------------------- stars (physics/star.ts)
export type Phase =
  | 'main' | 'hertzsprung' | 'redgiant' | 'heliumcore' | 'agb' // alive
  | 'naked' // helium star (Wolf-Rayet)
  | 'whitedwarf' | 'neutron' | 'hole' | 'gone';

export interface StarState {
  age: number; // years since birth
  phase: Phase;
  mass: number; // Suns, now
  R: number; // solar radii (for a hole: its horizon)
  L: number; // solar luminosities
  T: number; // surface temperature, K (0 for a hole)
  core: number; // core mass, Suns
  wind: number; // mass loss, Suns per year (0 or more)
}

export interface Stage { phase: Phase; from: number; to: number; label: string }

export interface Death {
  age: number;
  /** planetary: gently shed shell. supernova: core collapse with an explosion. failed: falls straight in, no real explosion. */
  how: 'planetary' | 'supernova' | 'failed' | 'quiet';
  leaves: 'whitedwarf' | 'neutron' | 'hole' | 'nothing';
  remnant: number; // Suns
  ejected: number; // Suns thrown out in the final event
  speed: number; // km/s, typical ejecta speed
  before: StarState; // the last living moment
  sure: boolean; // false where science is still debating the outcome for this birth mass
}

export interface StarTrack {
  birth: number; // Suns
  stages: Stage[]; // in order, last one is the remnant and ends at Infinity
  death: Death;
  /** Exact state at any age, 0 to beyond 1e13 years. Cheap enough to call 100 times a frame. */
  at(age: number): StarState;
}

// ---------------------------------------------------------------- bodies and gravity (physics/world.ts)
export type Kind = 'star' | 'planet' | 'moon' | 'whitedwarf' | 'neutron' | 'hole';

export interface Body {
  id: string;
  name: string;
  kind: Kind;
  m: number; // Suns
  r: number; // AU, physical radius (holes: horizon)
  pos: V3;
  vel: V3; // AU per year
  look?: string; // texture key for planets: 'earth', 'mars', 'moon', ...
  color: string; // for trails, labels and far-away dots
  parent?: string; // a moon's planet
  T?: number; // surface temperature, K, for stars and remnants
  L?: number; // solar luminosities
  /** 0 to 1, how much matter a hole or star is swallowing right now. Fades by itself. */
  feeding?: number;
  /** 0 to 1, how molten the surface is after an impact. Fades slowly. */
  molten?: number;
}

export type WorldEvent = {
  t: number; // world time, years since the experiment began
  kind: 'swallowed' | 'collided' | 'shredded' | 'escaped';
  id: string; // who it happened to
  by?: string; // the other body
  speed?: number; // km/s at that moment
  joules?: number;
};

/** Loose rock and gas after a body breaks up. Positions relative to world origin, AU. Fixed capacity; `n` are in use. */
export interface Debris { n: number; pos: Float64Array; vel: Float64Array; heat: Float32Array; color: Float32Array }

// ---------------------------------------------------------------- drawing (scene/*)
/** The camera always sits at the scene origin. Every object is drawn at `pos` with `k` scene units per AU, which gives
 *  exactly the right picture at any distance, from 10 cm to a light year, without precision trouble. */
export interface Spot { pos: Vector3; k: number; dist: number /* true distance from the camera, AU */ }

export interface Frame {
  time: number; // seconds of real time, for surface motion
  dt: number;
  dpr: number;
  height: number; // canvas pixels
  pixel: number; // angle of one pixel, radians
  big: boolean; // false on phones and weak GPUs: use fewer steps and particles
}

/** Something bright or solid that a black hole must bend the light of. Relative to the hole, in horizon radii. */
export interface Seen { pos: Vector3; r: number; color: [number, number, number]; /* linear, may exceed 1 */ glow: number }

export interface HoleLook { rs: number /* AU */; feeding: number; seen: Seen[]; sky: CubeTexture; tilt: Vector3 /* disc axis */; spin?: number /* 0 to 0.998 */; wide?: number /* outer edge of the disc, GM/c^2 */; kelvin?: number /* heat of the gas: heatScale in physics/kerr.ts */ }

export interface Blast {
  how: Death['how'];
  since: number; // years since the event (may be hours)
  speed: number; // km/s
  ejected: number; // Suns
  from: number; // AU, radius of the star that blew up
  skin?: boolean; // its light has not come out everywhere: the star as it was is still drawn
}

// ---------------------------------------------------------------- screen (ui/*)
export interface Fact { label: string; value: string; note?: string }
export interface LogLine {
  when: string; text: string;
  t?: number; // years since the experiment began
  mark?: string; // the same in two or three words, for the film of the experiment
  weight?: number; // which of two marks is shown where there is room for one
}

/** A show that is running (src/shows/show.ts), as the screen needs it. */
export interface ShowModel {
  id: string; title: string; at: number; clock: string; now: string; sure: 'measured' | 'traced' | 'predicted' | 'unknown'; basis?: string; facts: Fact[]; log: LogLine[];
  stages: { at: number; label: string; when?: string }[]; run: { shape(at: number): { h: number; color: string } };
  needs: import('./physics/experiments.ts').Need[]; presets: { id: string; label: string; set: Record<string, number | string> }[]; params: Record<string, number | string>;
  speed: number; hear: { label: string; note: string; on: boolean } | null;
}

/** The film of the experiment that runs (src/tape.ts), as the bar at the bottom draws it. */
export interface FilmModel {
  tape: Pick<import('./tape.ts').Tape<{ pin: unknown }>, 'film' | 'end' | 'past' | 'version' | 'marks' | 'rows' | 'columns' | 'step' | 'yearsAt'>;
  t: number; // years since it began
  first: boolean; // the bar shows the film; otherwise the star's life, and the film only when it is asked for
  from: string; // what distances are counted from: "the Sun"
  near: string; // the planet whose surroundings are drawn, or nothing: the whole system
  bottom: number; top: number; // AU, the lower and upper edge of the bar
}

export interface UiModel {
  film: FilmModel | null; // null: no experiment is running
  show: ShowModel | null;
  shows: { id: string; title: string; line: string; presets?: { id: string; set: Record<string, number | string> }[] }[]; // the menu of shows
  place: string; // "Solar system"
  placeId: string;
  /** The visitor stands above this world and sees its sky. */
  standing?: string;
  /** So far out that the whole galaxy is the picture. */
  out?: boolean;
  /** Everywhere one can go, nearest first. */
  places: { id: string; name: string; line: string; lightYears: number; assumed: string }[];
  life: boolean; // the main body is a star whose whole life is known: the ribbon and the mass dial make sense
  middle: string; // the main body in a sentence: "the Sun", "the star", "the black hole"
  star: string; // "The Sun"
  title: string; // over the picture: the star, the world one looks at, or the experiment
  did: { id: string; set: Record<string, number | string> } | null; // the experiment that runs
  track: StarTrack;
  age: number; // years
  state: StarState;
  clock: string; // "4.57 billion years old", or "64 days into the experiment"
  now: string; // one plain line about what is happening
  playing: boolean;
  rate: number; // years per second
  rateMax: number;
  rateNow: number; // what time really does: slower than the dial near a star's end
  /** How far the selected body is from what it circles, where that can be set by hand. */
  where: { au: number; of: string; moon: boolean; holds: boolean; held: boolean } | null;
  /** The selected body is a black hole: its radius in metres. */
  holeRadius: number | null;
  /** What the selected body weighs and measures against what it really does, 1 = as it is. */
  mult: { m: number; r: number };
  own: boolean; // the experiment is only another star: the ribbon is that star's own life
  /** What the visitor tries to bring about, how it stands, and all there are. */
  goal: { id: string; title: string; text: string; win: string; may: string; over: string; hint: string; say: string; state: 'open' | 'won' | 'lost'; why: string; next: string } | null;
  goals: { id: string; title: string; done: boolean }[];
  /** Today's puzzle, while the visitor plays it. */
  today: TodayModel | null;
  zone: boolean; // the zone where water stays liquid is shown
  belt: { told: boolean } | null; // the asteroids, where there are any; told: the heading tells of them
  dots: { text: string; /** the part of 'Where the numbers come from' */ about: string } | null; // what the fine dots in the picture are
  again: string; // the way back to how things were, or nothing
  untouched: boolean; // the solar system of today, as one finds it on arriving
  tour: { n: number; of: number; title: string; text: string; also?: { label: string; does: 'hear' | 'try' } } | null; // the guided walk, n counted from 1
  perPixel: number; // AU in one pixel of the screen, at the distance of what we look at
  disturbed: boolean; // an experiment is running, the ribbon is history
  bodies: { id: string; name: string; color: string; kind: Kind; alive: boolean }[];
  selected: string;
  facts: Fact[]; // about the selected body, right now
  log: LogLine[]; // newest last
  mass: number; // birth mass of the star on the dial
  gravity: number; // multiplier
}

/** set: the dials wait. runs: gravity decides. After that it was missed or won. */
export interface TodayModel {
  n: number; title: string; text: string; win: string; may: string; over: string; learned: string; hint: string;
  state: 'set' | 'runs' | 'missed' | 'won'; say: string; // how the try that runs is going
  verdict: string; tell: string; // what came of the last one, and which way to turn the dials
  tries: number; closes: number[]; solved: boolean; helped: boolean; offer: boolean; // offer: enough tries for the hint
  row: number; next: string; // days solved one after the other, and how long until the next puzzle
  dials: { id: string; label: string; unit: string; min: number; max: number; step: number; value: number }[];
}

export interface UiActions {
  setAge(years: number): void; // dragging the ribbon
  /** Go to a place on the film of the experiment, in seconds of watching. */
  rewind(seconds: number): void;
  setMass(suns: number): void;
  /** Take back the last thing moved or thrown by hand. False: there is nothing to take back. */
  undo(): boolean;
  setPlaying(on: boolean): void;
  setRate(yearsPerSecond: number): void;
  select(id: string): void;
  run(experiment: string, params?: Record<string, number | string>): void;
  setGravity(times: number): void;
  setBody(id: string, change: { m?: number; r?: number }): void; // multipliers of the real value
  /** Go to just before the star's end and let it happen. */
  watchEnd(): void;
  /** Put a body at this distance, and if given at this angle: degrees round the star the way the planets go, 0 = the x axis.
   *  Planets and moons get the speed to circle there; anything else is held until letGo. */
  place(id: string, au: number, angle?: number): void;
  /** A held body goes on by itself: from a standstill, or with the speed that keeps it circling. */
  letGo(how?: 'still' | 'orbit'): void;
  /** Another size for a black hole. Its mass follows from it. */
  setHole(id: string, radiusMetres: number): void;
  /** Put a new world or star here, on its own path. Everything else stays. */
  addBody(part: Part): void;
  /** What would come of it. */
  forecast(part: Part): { text: string; no?: boolean };
  /** Take a body away. Without a name: all that circles the star in the middle. */
  takeAway(id?: string): void;
  reset(): void;
  go(place: string): void;
  openShow(id: string, params?: Record<string, number | string>): void;
  closeShow(): void;
  /** Play the film of an event. */
  film(id: string): void;
  /** A star of this birth mass, just before its end. */
  starEnd(suns: number): void;
  setShow(params: Record<string, number | string>): void;
  seekShow(at: number): void;
  hearShow(): void;
  /** The guided walk: go to this stop, counted from 0. Without a number: end it. */
  tour(stop?: number): void;
  /** Start one of the goals. Without a name: leave it. */
  goal(id?: string): void;
  puzzle: { open(): void; leave(): void; set(id: string, v: number): void; go(): void; back(): void; help(): void; share(): string };
  /** Show or hide the zone round the star where water stays liquid. */
  zone(on?: boolean): void;
  /** All asteroids in one view. */
  belt(): void;
  /** The address that opens what is on the screen now. */
  address(): string;
  /** Stand just above a planet or moon and look at its sky, true sizes. Without an id: leave it again. */
  standOn(id?: string): void;
}
