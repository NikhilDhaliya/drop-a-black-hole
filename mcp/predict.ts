// The same physics as the page, run without one: what will happen, and how a star lives. No page, no network, no files.
import { AU_KM, EARTH_M, SUN_R } from '../src/types.ts';
import type { Body, Fact, Kind, StarState, StarTrack, V3, WorldEvent } from '../src/types.ts';
import { World, kindle, lifeOrbits, mainStar, solarSystem } from '../src/physics/world.ts';
import { EXPERIMENTS, setStarMass } from '../src/physics/experiments.ts';
import { Twin } from '../src/physics/twin.ts';
import type { Need, Params } from '../src/physics/experiments.ts';
import { factsFor, far, orbitOf, plain, span, tell } from '../src/physics/facts.ts';
import { makeTrack, plainPhase } from '../src/physics/star.ts';

export const SUN_AGE = 4.57e9; // years, as on the page
export const STAR_MIN = 0.08, STAR_MAX = 150; // Suns: what makeTrack knows
const MOON_M = 3.6943e-8; // Suns

/** A mistake the agent can put right. The sentence says how. */
export class Plain extends Error {}
/** Nobody has the page open. */
export class NoPage extends Plain {
  url: string;
  /** There was one before. */
  before: boolean;
  constructor(url: string, before = false) { super(`No page is open. Its address is ${url}`); this.url = url; this.before = before; }
}

export interface Change { body: string; massTimes?: number; sizeTimes?: number; distanceAu?: number }
export interface Ask {
  years?: number; experiment?: string; settings?: Params; sunMassSuns?: number; changes?: Change[];
  /** Whose numbers to give at the end. */
  body?: string;
}
export interface Limits { budgetMs: number; signal?: AbortSignal; now?: number }
export interface Happened { afterYears: number; when: string; text: string }
export interface Placed {
  id: string; name: string; circles?: string; distanceAu: number; closestAu?: number; farthestAu?: number; turnYears?: number;
  /** same: within 2% of today. changed: another orbit. leaving: too fast to come back. free: nothing to circle. */
  fate: 'same' | 'changed' | 'leaving' | 'free';
}
export interface Prediction {
  way: 'gravity' | 'life'; askedYears: number; reachedYears: number; stoppedEarly: boolean; tookSeconds: number;
  events: Happened[]; planets: Placed[]; lost: string[]; about: { name: string; facts: Fact[] } | null; notes: string[]; text: string;
}
export interface StageLine { what: string; fromYears: number; toYears: number | null; widthSuns: [number, number]; kelvin: [number, number]; lightSuns: [number, number] }
export interface StarLife {
  birthMassSuns: number; stages: StageLine[]; livesYears: number; ends: string; leaves: string; remnantSuns: number; ejectedSuns: number;
  scienceIsSure: boolean; notes: string[]; text: string;
}

// ---------------------------------------------------------------- words shared with the tools
export const cap = (s: string): string => (s ? s[0].toUpperCase() + s.slice(1) : s);
export const inside = (name: string): string => name.replace(/^The /, 'the '); // a name inside a sentence
export const list = (a: string[]): string => (a.length < 2 ? (a[0] ?? '') : `${a.slice(0, -1).join(', ')} and ${a[a.length - 1]}`);
const bare = (s: string): string => s.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, ' ').replace(/^ ?(the|a|an) /, '').trim();

/** Finds what somebody means among things with an id and a name: "the Moon", "moon", "Black hole", "TRAPPIST 1". */
export function meant<T extends { id: string; name: string }>(all: T[], text: string): T | undefined {
  const t = bare(text), squeezed = t.replace(/ /g, '');
  if (!t) return undefined;
  const whole = all.find((x) => x.id === text) ?? all.find((x) => bare(x.name) === t || bare(x.id) === t || x.id.replace(/[^a-z0-9]/g, '') === squeezed);
  if (whole || t.length < 3) return whole;
  const part = all.filter((x) => bare(x.name).split(' ').includes(t)); // "crab" is enough, as long as only one thing has it
  return part.length === 1 ? part[0] : undefined;
}
export function factLines(facts: Fact[]): string {
  return facts.map((f) => `${f.label}: ${f.value}${f.note ? ` (${f.note})` : ''}`).join('. ') + (facts.length ? '.' : '');
}

/** Twice as big, of the same stuff, is eight times as heavy. That is what people mean, unless a weight is given too. */
export function asMeant(kind: Kind, c: { massTimes?: number; sizeTimes?: number }): { massTimes?: number; sizeTimes?: number; said?: string } {
  const { massTimes, sizeTimes } = c;
  if (sizeTimes === undefined || massTimes !== undefined) return c;
  if (kind === 'hole') return { massTimes: sizeTimes, said: `A black hole ${plain(sizeTimes)} times as wide is also ${plain(sizeTimes)} times as heavy: its width follows from its weight.` };
  if (kind === 'planet' || kind === 'moon') {
    const m = sizeTimes ** 3;
    return { sizeTimes, massTimes: m, said: `${plain(sizeTimes)} times as wide, made of the same stuff, means ${plain(m)} times as heavy. (To change only the width, give massTimes 1 as well.)` };
  }
  return { sizeTimes, said: 'Only its width changed. Its weight and light are as before.' };
}

/** A date far away with enough figures to tell two of them apart: "7.751 billion years". */
const later = (y: number): string => (Math.abs(y) >= 1e6 ? `${plain(y, 4)} years` : span(y));

const HOLE_NOTE = 'Black holes here do not spin and send out no gravitational waves, and their pull is a close approximation of Einstein’s: numbers very near the hole are rough.';
const ORBIT_NOTE = 'The distances are a forecast; where each planet stands on its orbit at that date is not.';
/** What science does not know about a star like the Sun at this age, or null. */
export function sunDoubt(age: number): string | null {
  return age > 1.1e10 ? 'Whether the real Sun will swallow Earth is not settled. Here the Sun reaches 186 to 219 times its width of today and Earth just escapes; other models say 256 times, and then Earth is lost.'
    : age > 8.9e9 ? 'When the Sun runs out of hydrogen is known only roughly: 11.0 billion years after its birth here, 9 to 10 billion in other models.' : null;
}
/** What science does not know about the end of a star of this birth mass, or null. */
export function endDoubt(birth: number, sure: boolean): string | null {
  if (sure) return null;
  return birth < 10 ? 'Science is not sure here: near 8 Suns some stars leave a white dwarf and others a neutron star, and nobody knows the exact border.'
    : `Science is not sure here: from about 16 Suns up some stars explode and others fall straight in without an explosion, with no clear border.${birth > 100 ? ' Above 100 Suns the formulas are stretched beyond the stars they were made for.' : ''}`;
}

// ---------------------------------------------------------------- settings of an experiment
/** Checks settings against the experiment's own list. Nothing is silently changed: a wrong one gets a sentence. */
export function readSettings(experiment: string, given: Record<string, unknown> = {}): Params {
  const x = EXPERIMENTS.find((q) => q.id === experiment);
  if (!x) throw new Plain(`There is no experiment "${experiment}". There are: ${EXPERIMENTS.map((q) => q.id).join(', ')}.`);
  const out: Params = {}, needs = x.needs ?? [];
  for (const [key, raw] of Object.entries(given)) {
    if (raw === undefined || raw === null) continue;
    const n = needs.find((q) => q.id === key) ?? needs.find((q) => q.id.toLowerCase() === key.toLowerCase());
    if (!n) throw new Plain(`"${experiment}" has no setting ${said(key)}. ${needs.length ? `It has: ${needs.map(needText).join('; ')}.` : 'It has no settings.'}`);
    out[n.id] = readNeed(experiment, n, raw);
  }
  return out;
}
/** What was given, short enough for a sentence. */
const said = (v: unknown): string => { const t = typeof v === 'string' ? v : JSON.stringify(v) ?? String(v); return `"${t.length > 60 ? `${t.slice(0, 60)}…` : t}"`; };
function readNeed(experiment: string, n: Need, raw: unknown): number | string {
  if (n.kind === 'choice') {
    const o = meant(n.options.map((q) => ({ id: q.value, name: q.label })), String(raw));
    if (!o) throw new Plain(`"${n.id}" of "${experiment}" cannot be ${said(raw)}. It can be: ${n.options.map((q) => q.value).join(', ')}.`);
    return o.id;
  }
  const v = typeof raw === 'string' && raw.trim() === '' ? NaN : Number(raw);
  const preset = Number.isFinite(v) ? undefined : meant((n.presets ?? []).map((q) => ({ id: q.label, name: q.label, value: q.value })), String(raw));
  if (preset) return preset.value;
  if (!Number.isFinite(v)) throw new Plain(`"${n.id}" of "${experiment}" must be a number, in ${n.unit}.`);
  // the limits are told with four figures, so one that is copied from there may be a hair outside
  if (v < Math.min(n.min, Number(amount(n.min))) || v > Math.max(n.max, Number(amount(n.max)))) throw new Plain(`"${n.id}" of "${experiment}" must be between ${amount(n.min)} and ${amount(n.max)} ${n.unit}.`);
  return Math.min(n.max, Math.max(n.min, v));
}
/** A number an agent can copy into a field: 0.001, 2953, 1.92e+13. */
export const amount = (x: number): string => { const r = Number(x.toPrecision(4)); return r !== 0 && (Math.abs(r) >= 1e7 || Math.abs(r) < 1e-4) ? r.toExponential() : String(r); };
/** One setting in a few words, for descriptions and for mistakes. */
export function needText(n: Need): string {
  if (n.kind === 'choice') return `${n.id} (${n.label.toLowerCase()}: ${n.options.map((o) => (o.value === n.value ? `${o.value} [usual]` : o.value)).join(', ')})`;
  const what = n.label.replace(/^[A-Z](?=[a-z])/, (c) => c.toLowerCase()), presets = n.presets?.length ? `; ${n.presets.map((p) => `${p.label} = ${amount(p.value)}`).join(', ')}` : '';
  return `${n.id} (${what === n.id ? '' : `${what}, `}${n.unit}, ${amount(n.min)} to ${amount(n.max)}, usual ${amount(n.value)}${presets})`;
}

// ---------------------------------------------------------------- the prediction
const rest = (): Promise<void> => new Promise((r) => setImmediate(r));
const orbitNow = (w: World, id: string): { a: number; e: number } | null => { const o = orbitOf(w, id); return o && o.bound ? o : null; };

/** Another mass for the Sun from one moment to the next, as far through its life as the Sun is now: what the page does. */
function heavierSun(w: World, suns: number): { track: StarTrack; age: number; state: StarState } {
  const through = Math.min(0.98, SUN_AGE / makeTrack(1).death.age), track = makeTrack(suns), age = through * track.death.age, state = track.at(age);
  const s = w.body('sun');
  if (s) s.name = suns === 1 ? 'The Sun' : 'The star';
  setStarMass(w, suns, state);
  return { track, age, state };
}
/** Every body once, with all its changes: twice "2 times its real weight" is still 2 times. The last word counts. */
function together(w: World, changes: Change[]): Change[] {
  const all = new Map<string, Change>();
  for (const c of changes) { const id = meant(w.bodies, c.body)?.id ?? c.body, given = Object.fromEntries(Object.entries(c).filter(([, v]) => v !== undefined)); all.set(id, { ...all.get(id), ...given, body: id }); }
  return [...all.values()];
}
/** The same rules as the page: times what it really weighs; a planet at another distance keeps circling and takes its moons along. */
function change(w: World, c: Change): string {
  const b = meant(w.bodies, c.body);
  if (!b) throw new Plain(`There is no "${c.body}" here. There are: ${list(w.bodies.map((q) => inside(q.name)))}.`);
  const said: string[] = [], m = asMeant(b.kind, c);
  if (m.massTimes !== undefined) {
    b.m *= m.massTimes;
    if (b.kind === 'planet') kindle(b);
    if (b.kind === 'hole') b.r = w.horizon(b.m);
    if (m.massTimes !== 1) said.push(`${plain(m.massTimes)} times as heavy`);
  }
  if (m.sizeTimes !== undefined && b.kind !== 'hole') { b.r *= m.sizeTimes; said.push(`${plain(m.sizeTimes)} times as wide`); }
  if (c.distanceAu !== undefined) {
    const p = b.parent ? w.body(b.parent) : undefined, s = p ?? mainStar(w);
    if ((b.kind !== 'planet' && b.kind !== 'moon') || !s || s === b) throw new Plain(`Only planets and moons can be moved in a prediction. For a black hole at some distance use the experiment "hole".`);
    const rel = b.pos.map((x, i) => x - s.pos[i]) as V3, d = Math.hypot(...rel) || 1, k = Math.sqrt(d / c.distanceAu);
    const move = rel.map((x) => x * (c.distanceAu! / d - 1)), push = b.vel.map((v, i) => (v - s.vel[i]) * (k - 1));
    for (const q of [b, ...w.bodies.filter((o) => o.parent === b.id)]) for (let i = 0; i < 3; i++) { q.pos[i] += move[i]; q.vel[i] += push[i]; }
    said.push(`${far(c.distanceAu)} from ${inside(s.name)}`);
  }
  if (!said.length) throw new Plain(`Say what to change about ${inside(b.name)}: massTimes, sizeTimes or distanceAu.`);
  return `${inside(b.name)} is ${list(said)}`;
}

/** Runs time on and says what happened. Lets the server breathe in between, and stops when the time is up. */
export async function predict(ask: Ask, limits: Limits): Promise<Prediction> {
  const began = performance.now(), changes = ask.changes ?? [], x = ask.experiment ? EXPERIMENTS.find((q) => q.id === ask.experiment) : undefined;
  const settings = ask.experiment ? readSettings(ask.experiment, ask.settings) : {};
  if (!ask.experiment && ask.settings && Object.keys(ask.settings).length) throw new Plain('Settings belong to an experiment: give "experiment" as well.');
  const quiet = !x && !changes.length && ask.sunMassSuns === undefined;
  if (ask.years === undefined && quiet) throw new Plain('Say how many years to look ahead: "years".');
  const years = ask.years ?? Math.max(1, (x?.pace?.(settings) ?? x?.rate ?? 0) * 60);
  if (!(Number.isFinite(years) && years !== 0)) throw new Plain('"years" must be a number, and not 0.');
  if (quiet && (years < 0 || years > 1000)) return byLife(years, ask, limits, began);
  if (years < 0) throw new Plain('An experiment can only run forwards: "years" must be more than 0.');

  const start = solarSystem(limits.now ?? Date.now()), w = new World(start, 300), today = new World(w.clone().bodies, 0);
  let track = makeTrack(1), age = SUN_AGE, light = track.at(age);
  const did: string[] = [];
  if (ask.sunMassSuns !== undefined) {
    ({ track, age, state: light } = heavierSun(w, ask.sunMassSuns));
    did.push(`the Sun becomes a star of ${plain(ask.sunMassSuns)} Suns`);
  }
  if (x) { x.apply(w, settings, { track, age }); did.push(setUp(x, settings, w)); }
  for (const c of together(w, changes)) did.push(change(w, c));
  const second = x?.id === 'three-body' ? new Twin(w, 'sun-c', Number(settings.moved ?? 1000), AU_KM) : null; // the same once more, with one star moved by a little
  if (x) for (const b of w.bodies) if (!today.body(b.id)) today.known.set(b.id, { name: b.name, kind: b.kind, m: b.m, r: b.r });

  const step = Math.min(second ? 0.1 : 1, years / 60), end = years * (1 - 1e-12);
  while (w.t < end && performance.now() - began < limits.budgetMs) {
    if (limits.signal?.aborted) break;
    w.advance(Math.min(step, years - w.t), 60); if (second) { second.note(w.t, w.bodies); second.run(60); }
    await rest();
  }
  const early = w.t < end;

  const events = w.events.map((e: WorldEvent) => ({ afterYears: e.t, when: span(e.t), text: tell(e, w) })).filter((e) => e.text);
  const lostIds = w.events.filter((e) => e.kind !== 'escaped' && !w.body(e.id)).map((e) => e.id);
  const lost = [...new Set(lostIds)].map((id) => w.known.get(id)?.name ?? id);
  if (x?.id === 'sun-gone') lost.unshift('The Sun');
  const planets = w.bodies.filter((b) => b.kind === 'planet' || b.id === 'moon' || (!today.body(b.id) && b !== mainStar(w))).map((b) => where(w, b, today));
  const want = ask.body ?? (x && x.focus !== 'sun' && x.focus !== 'hole' ? x.focus : second && !second.ids.includes('earth') ? 'sun' : 'earth');
  const me = meant(w.bodies, want), was = me ? undefined : meant([...w.known].map(([id, k]) => ({ id, name: k.name })), want);
  if (!me && !was) throw new Plain(`There is no "${want}" here. There are: ${list(w.bodies.map((q) => inside(q.name)))}.`);
  const about = me ? { name: me.name, facts: factsFor(w, me.id, light) } : null;

  const notes: string[] = [];
  if (second) { second.note(w.t, w.bodies); second.run(4000); const e = second.world.events.map((q) => `${span(q.t)}: ${tell(q, second.world)}`); notes.push(`With one star ${plain(second.km)} km farther on at the start, everything else the same, it goes like this: ${e.length ? e.join(' ') : 'nothing is hit, swallowed or thrown out.'} At the end the two runs are ${far(second.gap(second.n - 1))} apart.`); }
  if (early) notes.push(`It stopped early: ${plain(w.t)} of ${plain(years)} years were worked out before the ${plain(limits.budgetMs / 1000, 2)} seconds were up${limits.signal?.aborted ? ' or the call was stopped' : ''}. Ask for fewer years, or let it run longer with "seconds".`);
  if (w.bodies.some((b) => b.kind === 'hole') || w.events.some((e) => w.known.get(e.id)?.kind === 'hole')) notes.push(HOLE_NOTE);
  if (years > 20 && events.some((e) => e.afterYears > 1)) notes.push('After bodies have come close to each other, tiny differences grow: later dates are one possible course, not a forecast to the day.');
  if (ask.sunMassSuns !== undefined && ask.sunMassSuns !== 1) notes.push(`The star changes in one moment; it does not grow older during this run. A star of ${plain(ask.sunMassSuns)} Suns lives ${span(track.death.age)} in all (see star_life).`);
  const reached = Math.min(w.t, years);
  const text = [
    `${did.length ? `${cap(did.join('; '))}. After` : 'After'} ${span(reached)}${early ? ` (of the ${span(years)} asked for)` : ''}, by full gravity between all bodies.`,
    events.length ? `What happened:\n${shorten(events.map((e) => `- ${e.when}: ${e.text}`))}` : 'Nothing was hit, swallowed or thrown out in that time.',
    whereText(planets, lost),
    about ? `${cap(inside(about.name))} at the end: ${factLines(about.facts)}` : `${was!.name} is no longer there.`,
    notes.length ? `Good to know: ${notes.join(' ')}` : '',
  ].filter(Boolean).join('\n');
  return { way: 'gravity', askedYears: years, reachedYears: reached, stoppedEarly: early, tookSeconds: (performance.now() - began) / 1000, events, planets, lost, about, notes, text };
}
/** The experiment with its settings in words: "Drop a black hole (radius 10,000 m, ...)". */
function setUp(x: (typeof EXPERIMENTS)[number], p: Params, w: World): string {
  const said = (x.needs ?? []).map((n) => {
    const v = p[n.id] ?? n.value, what = n.label.replace(/^[A-Z](?=[a-z])/, (c) => c.toLowerCase());
    if (n.kind === 'range') return `${what} ${n.unit === 'm' ? far(Number(v) / 1000 / AU_KM) : `${plain(Number(v), 4)}${n.unit === '%' ? '%' : ` ${n.unit}`}`}`;
    const label = n.options.find((o) => o.value === v)?.label ?? String(v);
    return `${what}: ${label.toLowerCase() === v || label.includes(' speed ') ? label.replace(/^./, (c) => c.toLowerCase()) : label}`;
  });
  const h = w.body('hole');
  if (h) said.push(`the hole weighs ${heavy(h.m)}`);
  return `${x.title}${said.length ? ` (${said.join(', ')})` : ''}`;
}
const shorten = (l: string[], most = 24): string => (l.length > most ? [...l.slice(0, most), `- and ${l.length - most} more`] : l).join('\n');

const shines = (k: Kind): boolean => k !== 'planet' && k !== 'moon';
function where(w: World, b: Body, today: World): Placed {
  const o = orbitOf(w, b.id), s = mainStar(w);
  const from = o?.around ?? (s && s !== b ? s : undefined), d = from ? Math.hypot(b.pos[0] - from.pos[0], b.pos[1] - from.pos[1], b.pos[2] - from.pos[2]) : 0;
  const out: Placed = { id: b.id, name: b.name, distanceAu: d, fate: 'free', ...(from ? { circles: from.name } : {}) };
  if (!o || (b.kind !== 'moon' && !shines(o.around.kind))) return out;
  if (!o.bound) return { ...out, fate: 'leaving' };
  const old = orbitNow(today, b.id), slack = b.kind === 'moon' ? 0.05 : 0.02; // the Moon's orbit breathes by itself
  const same = old && Math.abs(o.a / old.a - 1) < slack && Math.abs(o.e - old.e) < slack;
  return { ...out, closestAu: o.a * (1 - o.e), farthestAu: o.a * (1 + o.e), turnYears: o.years, fate: same ? 'same' : 'changed' };
}
function whereText(planets: Placed[], lost: string[]): string {
  const names = (l: Placed[]): string => cap(list(l.map((p) => inside(p.name)))), by = (f: Placed['fate']): Placed[] => planets.filter((p) => p.fate === f);
  const lines = by('changed').map((p) => {
    const round = p.farthestAu! / p.closestAu! < 1.1;
    return `- ${cap(inside(p.name))} circles ${inside(p.circles!)} ${round ? `at ${far((p.closestAu! + p.farthestAu!) / 2)}` : `between ${far(p.closestAu!)} and ${far(p.farthestAu!)}`}, once in ${span(p.turnYears!)}.`;
  });
  for (const from of new Set(by('leaving').map((p) => p.circles!))) {
    const l = by('leaving').filter((p) => p.circles === from);
    lines.push(`- Too fast to come back to ${inside(from)}: ${list(l.map((p) => `${inside(p.name)} (now ${far(p.distanceAu)} away)`))}.`);
  }
  const free = by('free'), same = by('same');
  if (free.length) lines.push(`- ${names(free)} ${free.length > 1 ? 'fly' : 'flies'} straight on, with nothing to circle.`);
  if (same.length) lines.push(`- ${names(same)} ${same.length > 1 ? 'keep the orbits they have' : 'keeps the orbit it has'} today.`);
  if (lost.length) lines.push(`- No longer there: ${list(lost.map(inside))}.`);
  return lines.length ? `Where things are then:\n${lines.join('\n')}` : '';
}

/** The undisturbed solar system far ahead or back: the Sun's own life, and orbits that widen as it loses mass. */
function byLife(years: number, ask: Ask, limits: Limits, began: number): Prediction {
  const age = SUN_AGE + years;
  if (age < 0) throw new Plain(`The Sun is 4.57 billion years old: "years" cannot be less than -${amount(SUN_AGE)}.`);
  const start = solarSystem(limits.now ?? Date.now()), track = makeTrack(1), life = lifeOrbits(start, track, SUN_AGE);
  const state = track.at(age), w = new World(life.bodiesAt(age, 0), 0), name = (id: string): string => start.find((b) => b.id === id)?.name ?? id;
  const lo = Math.min(age, SUN_AGE), hi = Math.max(age, SUN_AGE), ahead = years > 0;
  const seen: { at: number; text: string }[] = [];
  if (ahead) {
    for (const s of track.stages) if (s.from > lo && s.from <= hi) seen.push({ at: s.from, text: s.from >= track.death.age ? `The Sun is spent: ${deathText(track)}` : `The Sun: ${s.label.toLowerCase()}, ${plain(track.at(s.from).R)} times as wide as today.` });
    for (const o of life.at(age)) if (!start.find((b) => b.id === o.id)?.parent) {
      if (o.swallowedAt !== undefined) seen.push({ at: o.swallowedAt, text: `${name(o.id)} is inside the Sun.` });
      if (o.freedAt !== undefined) seen.push({ at: o.freedAt, text: `${name(o.id)} is free.` });
    }
  }
  seen.sort((a, b) => a.at - b.at);
  const events = seen.map((e) => ({ afterYears: e.at - SUN_AGE, when: later(e.at - SUN_AGE), text: e.text }));
  const lost = start.filter((b) => (b.kind === 'planet' || b.id === 'moon') && !w.body(b.id)).map((b) => b.name);
  const today = new World(start, 0), planets = w.bodies.filter((b) => b.kind === 'planet' || b.id === 'moon').map((b) => where(w, b, today));
  const me = meant(w.bodies, ask.body ?? 'earth'), about = me ? { name: me.name, facts: factsFor(w, me.id, state) } : null;
  if (!me && !meant(start, ask.body ?? 'earth')) throw new Plain(`There is no "${ask.body}" here. There are: ${list(start.map((q) => inside(q.name)))}.`);
  const air = ahead ? (state.L > 1.05 ? 'Temperatures assume that a planet keeps the air it has; in truth Earth’s seas and air change long before that.' : null) : years < -1e8 ? 'Temperatures assume the air of today; the air of the young planets was different.' : null;
  const notes = [ahead ? sunDoubt(age) : null, ORBIT_NOTE, air].filter((s): s is string => !!s);
  const text = [
    `${cap(later(Math.abs(years)))} ${ahead ? 'from now' : 'ago'}, if nothing from outside disturbs it. ${starText(state, 1, 'The Sun')}`,
    events.length ? `On the way there:\n${events.map((e) => `- in ${e.when}: ${e.text}`).join('\n')}` : '',
    whereText(planets, lost),
    about ? `${cap(inside(about.name))} then: ${factLines(about.facts)}` : '',
    `Good to know: ${notes.join(' ')}`,
  ].filter(Boolean).join('\n');
  return { way: 'life', askedYears: years, reachedYears: years, stoppedEarly: false, tookSeconds: (performance.now() - began) / 1000, events, planets, lost, about, notes, text };
}

// ---------------------------------------------------------------- the life of a star
/** "110 times as wide as the Sun", "1.8 times as wide as Earth", "23 km wide". */
function wide(R: number): string {
  if (R <= 0) return 'gone';
  return R >= 0.05 ? (Math.abs(R - 1) < 0.015 ? 'as wide as the Sun today' : `${plain(R)} times as wide as the Sun today`) : R * SUN_R * AU_KM > 1000 ? `${plain((R * SUN_R * AU_KM) / 6371.0084)} times as wide as Earth` : `${plain(2 * R * SUN_R * AU_KM)} km wide`;
}
const shine = (L: number): string => (L >= 0.01 ? `${plain(L)} times the light of the Sun today` : L > 0 ? `1/${plain(1 / L)} of the light of the Sun today` : 'no light');
export function starText(s: StarState, birth: number, name: string): string {
  if (s.phase === 'gone') return `${name} is gone, nothing is left of it.`;
  if (s.phase === 'hole') return `${name} is a black hole of ${plain(s.mass)} Suns, ${wide(s.R)}.`;
  return `${name}, ${span(s.age)} old: ${plainPhase(s, birth).replace(/^./, (c) => c.toLowerCase())}, ${wide(s.R)}, ${plain(s.T)} K, ${shine(s.L)}.`;
}
/** How a star ends, in one or two sentences. */
export function deathText(track: StarTrack): string {
  const d = track.death;
  const left = d.leaves === 'nothing' ? 'Nothing is left.' : `What is left is a ${d.leaves === 'hole' ? 'black hole' : d.leaves === 'neutron' ? 'neutron star' : 'white dwarf'} of ${plain(d.remnant)} Suns, ${wide(track.at(d.age * (1 + 1e-9)).R)}.`;
  if (d.how === 'supernova') return `it explodes as a supernova and throws out ${plain(d.ejected)} Suns of gas at about ${plain(d.speed, 2)} km/s. ${left}`;
  if (d.how === 'failed') return `it falls straight in, without a real explosion. ${left}`;
  if (d.how === 'planetary') return `it gently lets go of its outer layers, a glowing shell of ${plain(d.ejected, 2)} Suns of gas that spreads at about ${plain(d.speed, 2)} km/s. ${left}`;
  return `its fire goes out quietly, with no shell of gas to see. ${left}`;
}

export function starLife(birthMassSuns: number): StarLife {
  if (!(birthMassSuns >= STAR_MIN && birthMassSuns <= STAR_MAX)) throw new Plain(`The birth mass must be between ${STAR_MIN} and ${STAR_MAX} Suns. Lighter than ${STAR_MIN} a ball of gas never lights up; heavier than ${STAR_MAX} our formulas do not reach.`);
  const track = makeTrack(birthMassSuns), d = track.death, stages: StageLine[] = [], lines: string[] = [];
  for (const s of track.stages) {
    const to = Math.min(s.to, d.age), dead = s.from >= d.age * (1 - 1e-12);
    if (dead) break;
    let r0 = Infinity, r1 = 0, t0 = Infinity, t1 = 0, l0 = Infinity, l1 = 0;
    for (let i = 0; i <= 200; i++) {
      const q = track.at(Math.min(s.from + ((to - s.from) * i) / 200, to - (to - s.from) * 1e-9));
      r0 = Math.min(r0, q.R); r1 = Math.max(r1, q.R); t0 = Math.min(t0, q.T); t1 = Math.max(t1, q.T); l0 = Math.min(l0, q.L); l1 = Math.max(l1, q.L);
    }
    stages.push({ what: s.label, fromYears: s.from, toYears: to, widthSuns: [r0, r1], kelvin: [t0, t1], lightSuns: [l0, l1] });
    lines.push(`- ${s.label}: ${s.from === 0 ? `the first ${span(to)}` : `from ${span(s.from)}, for ${span(to - s.from)}`}. ${range(r0, r1)} times as wide as the Sun today, ${range(t0, t1)} K, ${range(l0, l1)} times its light.`);
  }
  const last = track.stages[track.stages.length - 1], soon = track.at(d.age * (1 + 1e-9));
  stages.push({ what: last.label, fromYears: d.age, toYears: null, widthSuns: [soon.R, soon.R], kelvin: [soon.T, soon.T], lightSuns: [soon.L, soon.L] });
  const notes = [endDoubt(birthMassSuns, d.sure), birthMassSuns > 0.9 && birthMassSuns < 1.1 ? sunDoubt(1.2e10) : null,
    d.leaves === 'hole' ? 'Black holes left by stars come out light here, up to about 8 Suns: the formulas of 2000 have strong winds, newer models leave 20 Suns and more.' : null,
    'A single star that does not spin and has no companion; ages from published formulas (Hurley, Pols and Tout 2000), good to some 10 to 20%.'].filter((s): s is string => !!s);
  const sun = birthMassSuns === 1 ? ` The Sun is now ${span(SUN_AGE)} old, so ${span(d.age - SUN_AGE)} are left.` : ` The Sun lives ${span(makeTrack(1).death.age)}.`;
  const text = [`A star born with ${plain(birthMassSuns)} ${birthMassSuns === 1 ? 'Sun' : 'Suns'} of mass lives ${span(d.age)}.${sun}`, ...lines, `How it ends: ${deathText(track)}`, `Good to know: ${notes.join(' ')}`].join('\n');
  return {
    birthMassSuns, stages, livesYears: d.age, ends: { planetary: 'gentle shell of gas', supernova: 'supernova', failed: 'falls straight in', quiet: 'goes out quietly' }[d.how],
    leaves: { whitedwarf: 'white dwarf', neutron: 'neutron star', hole: 'black hole', nothing: 'nothing' }[d.leaves], remnantSuns: d.remnant, ejectedSuns: d.ejected, scienceIsSure: d.sure, notes, text,
  };
}
const range = (a: number, b: number): string => (b / a < 1.05 ? plain(b) : `${plain(a)} to ${plain(b)}`);

/** Weight in words, for the answers about a black hole. */
export const heavy = (suns: number): string => (suns >= 0.05 ? `${plain(suns)} ${plain(suns) === '1' ? 'Sun' : 'Suns'}` : suns >= 0.05 * EARTH_M ? `${plain(suns / EARTH_M)} Earths` : `${plain(suns / MOON_M)} Moons`);
