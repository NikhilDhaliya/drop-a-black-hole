// What an agent can do, and the words it gets back. Knows nothing of how it is transported: only a Page to talk to.
import { z } from 'zod';
import { AU_KM } from '../src/types.ts';
import type { Fact, Kind } from '../src/types.ts';
import type { Place } from '../src/physics/place.ts';
import { solarSystem, World } from '../src/physics/world.ts';
import { EXPERIMENTS, REAL_STARS, holeMass, holeRadius } from '../src/physics/experiments.ts';
import type { Experiment, Need, Params } from '../src/physics/experiments.ts';
import { far, orbitOf, plain, span } from '../src/physics/facts.ts';
import { makeTrack } from '../src/physics/star.ts';
import { EARTH, MOST } from '../src/physics/build.ts';
import { NoPage, Plain, STAR_MAX, STAR_MIN, SUN_AGE, amount, asMeant, cap, deathText, endDoubt, factLines, heavy, inside, list, meant, needText, predict, readSettings, starLife, sunDoubt } from './predict.ts';

/** The one open page. Today over http on this computer (page.ts); later perhaps inside the chat. */
export interface Page {
  connected(): boolean;
  /** Where a person can open it. */
  url: string;
  /** One command of docs/mcp.md. Fails with a plain sentence. */
  send(what: string, details: Record<string, unknown>, timeoutMs?: number): Promise<unknown>;
  /** True as soon as a page is there, false if none came in time. */
  waitFor(ms: number): Promise<boolean>;
}
export interface Answer { text: string; data?: Record<string, unknown>; picture?: { mime: string; base64: string }; failed?: boolean }
export interface Call {
  page: Page; signal?: AbortSignal;
  /** Where predictions are worked out; left out, right here. */
  predict?: typeof predict;
}
export interface Tool { name: string; title: string; description: string; input: z.ZodObject; usesPage: boolean; onlyLooks: boolean; run(args: unknown, call: Call): Promise<Answer> }

/** What the page answers (docs/mcp.md). Read with care: it is written by another part. */
interface State {
  place?: string; placeName?: string; star: string; clock: string; now: string; starAgeYears: number | null; starBirthSuns: number | null; playing: boolean; experiment: string | null;
  /** The speed that was set, and the one time really has where it slows down for what is happening. */
  speedYearsPerSecond: number; realSpeedYearsPerSecond?: number;
  selected: string; factsOf: string; facts: Fact[]; events: { when: string; text: string }[]; note?: string;
  bodies: { id: string; name: string; kind: Kind; massSuns: number | null; distanceAu: number | null; angleDegrees?: number; circles?: string | null; from?: string; held?: boolean; gone?: boolean }[];
  picture?: { mime: string; base64: string }; waited?: { until: string; years: number; seconds: number };
  /** One of the big events is on the screen instead of the place: clock, now, facts and events are its own. */
  show?: { title: string; sure: string; at?: number; moments?: { at: number; label: string; when?: string }[]; dials?: { id: string; label: string; now: number | string; can: string }[] };
  /** The person stands above this world and sees its sky. */
  standingOn?: string;
  /** What the page has filmed of the experiment that runs. */
  film?: { days: number; past: boolean; moments: { day: number; what: string }[] };
}
/** The big events of the page (src/shows/index.ts), and when to use them. Their settings and moments come from the page. */
export const BIG_EVENTS: { id: string; name: string; for: string }[] = [
  { id: 'cosmos', name: 'The Big Bang', for: 'the Big Bang and everything after, how the universe ends, universes made of something else' },
  { id: 'sizes', name: 'How big things are', for: 'true sizes side by side, from a neutron star to all that can be seen; how many Earths fit' },
  { id: 'rocket', name: 'Fly to the Moon', for: 'a Moon rocket: lift-off, stages, orbit, Saturn V, Apollo 8 and 11, and what can go wrong' },
  { id: 'drop', name: 'Fall on other worlds', for: 'fall or jump on 13 worlds, with or without air' },
  { id: 'ring', name: 'A moon becomes a ring', for: 'a moon too close to its planet: Phobos, Triton, rings for Earth' },
  { id: 'storm', name: 'A storm from the Sun', for: 'solar storms, auroras, Earth’s magnetic shield: 1859, 1989, May 2024' },
  { id: 'planets', name: 'Dust becomes planets', for: 'how planets, moons and whole solar systems form round a young star' },
  { id: 'impact', name: 'Something hits Earth', for: 'an asteroid, comet or meteor that hits Earth: the end of the dinosaurs, Chelyabinsk, Tunguska, Apophis, a hit on a city, craters' },
  { id: 'fall', name: 'Fall into a black hole', for: 'what happens to someone or something that falls into a black hole' },
  { id: 'clocks', name: 'Two clocks and a black hole', for: 'twins near a black hole, slowed time, GPS clocks' },
  { id: 'shred', name: 'A star torn apart', for: 'a star that comes too close to a big black hole' },
  { id: 'merge', name: 'Two black holes become one', for: 'black holes or neutron stars that merge, gravitational waves' },
  { id: 'magnetar', name: 'Fly to a magnetar', for: 'magnetars, pulsars, the strongest magnets, what they do to you' },
  { id: 'hawking', name: 'A black hole leaks away', for: 'Hawking radiation: how black holes shrink and end' },
  { id: 'fast', name: 'Almost as fast as light', for: 'flying at nearly the speed of light, how far one could get in a lifetime, slower clocks' },
  { id: 'shell', name: 'Build a shell round the Sun', for: 'a Dyson sphere or swarm: wrap a star in thin sheets, how long it takes, what is seen' },
  { id: 'others', name: 'Is anybody else out there?', for: 'alien civilisations, the Drake equation, SETI, are we alone, how far our radio has come' },
  { id: 'andromeda', name: 'Andromeda meets the Milky Way', for: 'our galaxy and Andromeda in the next billions of years' },
  { id: 'pairs', name: 'Galaxies that met', for: 'galaxies that collide: the Whirlpool, the Antennae, the Cartwheel' },
];

// ---------------------------------------------------------------- fields that forgive how a model writes them
const num = (min: number, max: number, what: string) => z.preprocess((v) => (typeof v === 'string' && v.trim() !== '' && Number.isFinite(Number(v)) ? Number(v) : v), z.number().min(min).max(max)).optional().describe(what);
/** One of a list. "betelgeuse" and "Betelgeuse" are the same. */
const one = (all: { id: string; name?: string }[], what: string) => z.preprocess((v) => (typeof v === 'string' ? (meant(all.map((a) => ({ id: a.id, name: a.name ?? a.id })), v)?.id ?? v) : v), z.enum(all.map((a) => a.id) as [string, ...string[]])).describe(what);
const settingsField = z.looseObject({}).optional(); // checked by readSettings, which can say what is wrong
const four = (x: number): number => Number(x.toPrecision(4));
const bodyWord = 'earth, moon, sun, mercury ... pluto, io, europa, ganymede, callisto, titan, or something added, such as "black hole"';

function tool<S extends z.ZodRawShape>(t: { name: string; title: string; description: string; fields: S; needsPage?: boolean; onlyLooks?: boolean; run(a: z.output<z.ZodObject<S>>, call: Call): Promise<Answer> }): Tool {
  const names = Object.keys(t.fields);
  // An unknown field would be dropped in silence and the person would see something else than they asked for.
  const input = z.strictObject(t.fields, { error: (e) => (e.code === 'unrecognized_keys' ? `there is no field ${(e.keys as string[]).map((k) => `"${k}"`).join(', ')}. ${names.length ? `The fields are: ${names.join(', ')}` : 'This tool takes no fields'}.` : undefined) });
  return { name: t.name, title: t.title, description: t.description, input, usesPage: t.needsPage ?? true, onlyLooks: t.onlyLooks ?? false, run: (args, call) => t.run(args as z.output<z.ZodObject<S>>, call) };
}
const noPage = (url: string, before: boolean): string => `${before ? 'The page is not connected any more: it was closed, or the person has disconnected you there. Unless they did that on purpose, ask them to open this link again' : 'No page is open yet, so there is nothing to show it on. Give the person this link and ask them to open it'}: ${url}\nThen call see_screen with waitForPageSeconds 45: it answers as soon as the page is there. (predict and star_life work without a page.)`;

/** Runs a tool. Mistakes come back as sentences, not as crashes. */
export async function use(t: Tool, args: unknown, call: Call): Promise<Answer> {
  try { return await t.run(args, call); } catch (e) {
    if (e instanceof NoPage) return { text: noPage(e.url, e.before), failed: true };
    if (e instanceof Plain) return { text: e.message, failed: true };
    throw e;
  }
}

// ---------------------------------------------------------------- talking to the page
/** Reads the answer without trusting it: a missing part must not break a sentence. */
function readState(raw: unknown): State {
  const s = (typeof raw === 'object' && raw !== null ? raw : {}) as Partial<State>, text = (v: unknown): string => (typeof v === 'string' ? v : ''), n = (v: unknown): number => (typeof v === 'number' && Number.isFinite(v) ? v : 0);
  return {
    star: text(s.star), clock: text(s.clock), now: text(s.now), starAgeYears: typeof s.starAgeYears === 'number' ? s.starAgeYears : null, starBirthSuns: typeof s.starBirthSuns === 'number' ? s.starBirthSuns : null, speedYearsPerSecond: n(s.speedYearsPerSecond), playing: s.playing !== false, experiment: s.experiment ? String(s.experiment) : null,
    selected: text(s.selected), factsOf: text(s.factsOf) || text(s.selected), facts: Array.isArray(s.facts) ? s.facts.filter((f) => f && typeof f.label === 'string') : [], events: Array.isArray(s.events) ? s.events.filter((e) => e && typeof e.text === 'string') : [],
    bodies: Array.isArray(s.bodies) ? s.bodies.filter((b) => b && typeof b.id === 'string' && typeof b.name === 'string') : [],
    ...(typeof s.place === 'string' ? { place: s.place, placeName: text(s.placeName) } : {}), ...(s.note ? { note: text(s.note) } : {}), ...(s.picture ? { picture: s.picture } : {}), ...(s.waited ? { waited: { until: text(s.waited.until), years: n(s.waited.years), seconds: n(s.waited.seconds) } } : {}),
    ...(s.film && Array.isArray(s.film.moments) ? { film: { days: n(s.film.days), past: s.film.past === true, moments: s.film.moments.slice(-30).filter((k) => k && typeof k.what === 'string').map((k) => ({ day: n(k.day), what: k.what })) } } : {}),
    ...(typeof s.realSpeedYearsPerSecond === 'number' ? { realSpeedYearsPerSecond: s.realSpeedYearsPerSecond } : {}), ...(s.show ? { show: { title: text(s.show.title), sure: text(s.show.sure), ...(Array.isArray(s.show.moments) ? { at: Number(s.show.at) || 0, moments: s.show.moments.slice(0, 20).map((m) => ({ at: Number(m.at) || 0, label: text(m.label), ...(m.when ? { when: text(m.when) } : {}) })) } : {}), ...(Array.isArray(s.show.dials) ? { dials: s.show.dials.slice(0, 8).map((d) => ({ id: text(d.id), label: text(d.label), now: typeof d.now === 'number' ? d.now : text(d.now), can: text(d.can) })) } : {}) } } : {}), ...(s.standingOn ? { standingOn: text(s.standingOn) } : {}),
  };
}
/** Several commands for one question. Each answer of the page carries only the news since the one before: keep them all.
 *  Together they get `seconds`, however slowly the page answers each of them. */
class Talk {
  news: State['events'] = [];
  last!: State;
  private call: Call; private end: number; private seconds: number;
  constructor(call: Call, seconds = 35) { this.call = call; this.seconds = seconds; this.end = Date.now() + seconds * 1000; }
  async say(what: string, details: Record<string, unknown> = {}, timeoutMs = 12_000): Promise<State> {
    if (this.call.signal?.aborted) throw new Plain('The call was stopped.');
    const left = this.end - Date.now(), clean = Object.fromEntries(Object.entries(details).filter(([, v]) => v !== undefined));
    const slow = (): Plain => new Plain(`The page answers so slowly that this was given up after ${this.seconds} seconds; a part of it may have been done. Look with see_screen, and ask the person whether the page still moves.`);
    if (left < 250) throw slow();
    try { this.last = readState(await this.call.page.send(what, clean, Math.min(timeoutMs, left))); } catch (e) { throw left < timeoutMs && Date.now() >= this.end - 20 ? slow() : e; }
    this.news.push(...this.last.events);
    return this.last;
  }
  /** Facts about a body, if it is still there. Never changes what the person has chosen. */
  async factsOf(id: string): Promise<{ name: string; facts: Fact[] } | null> {
    const b = this.last.bodies.find((q) => q.id === id && !q.gone);
    if (!b) return null;
    return { name: b.name, facts: (await this.say('state', { body: id })).facts };
  }
  async body(text: string): Promise<State['bodies'][number]> {
    const s = this.last ?? (await this.say('state')), b = meant(s.bodies.filter((q) => !q.gone), text) ?? meant(s.bodies, text);
    if (!b) throw new Plain(`There is no "${text}" on the page. There are: ${list(s.bodies.filter((q) => !q.gone).map((q) => inside(q.name)))}.`);
    if (b.gone) throw new Plain(`${cap(inside(b.name))} is no longer there. put_everything_back brings it back.`);
    return b;
  }
}
const atHome = (s: State): boolean => s.place === undefined || s.place === 'solar';
const isToday = (s: State): boolean => !s.experiment && atHome(s) && s.star === 'The Sun' && Math.abs((s.starAgeYears ?? 0) - SUN_AGE) < 1e6;
type Row = State['bodies'][number];
const nameOf = (s: State, id: string): string => inside(s.bodies.find((b) => b.id === id)?.name ?? id);
/** What the page counts most distances from (moons aside), and what is counted from there. */
function distances(s: State): { from: string; rows: Row[] } {
  const all = s.bodies.filter((b) => !b.gone && b.kind !== 'moon' && b.distanceAu !== null && b.distanceAu > 0), sets = new Map<string, Row[]>();
  for (const b of all) { const id = b.from ?? b.circles; if (id && id !== b.id) sets.set(id, [...(sets.get(id) ?? []), b]); }
  const [from, rows] = [...sets].sort((a, b) => b[1].length - a[1].length)[0] ?? ['', []];
  return { from, rows };
}
/** The body in the middle, inside a sentence. */
const middle = (s: State): string => nameOf(s, s.bodies.find((b) => b.id === 'sun' && !b.gone)?.id ?? (distances(s).from || 'the Sun'));
/** The body whose facts came with the answer. */
const told = (s: State): { name: string; facts: Fact[] } | null => { const b = s.show ? { name: s.show.title } : s.bodies.find((q) => q.id === s.factsOf); return b && s.facts.length ? { name: b.name, facts: s.facts } : null; };
const SURE: Record<string, string> = { measured: 'This has been measured.', traced: 'This is worked out from what telescopes see today.', predicted: 'This is what accepted theory predicts; nobody has seen it.', unknown: 'What really happened here is not known.' };

const status = (s: State): string => {
  if (s.show) return `On the page, instead of the place, a big event is shown: “${s.show.title}”. ${s.clock}: ${s.now.replace(/\.?$/, '.')}${s.playing ? '' : ' Time is paused.'}`;
  const at = s.experiment ? `${s.clock}: ${s.now.replace(/\.$/, '')}` : `${s.star || 'The star'}, ${s.clock}`;
  return `On the page${atHome(s) || !s.placeName ? '' : ` (${inside(s.placeName)})`}: ${at}.${s.experiment || !s.now ? '' : ` ${s.now.replace(/\.?$/, '.')}`} ${s.playing ? `Time runs at ${span(s.speedYearsPerSecond)} a second${s.realSpeedYearsPerSecond ? `, for the moment only ${span(s.realSpeedYearsPerSecond)}, so that nothing is missed` : ''}.` : 'Time is paused.'}${s.film?.past ? ` This is a second look at an earlier moment: the experiment has already run to day ${plain(s.film.days, 4)}. Whatever is changed now makes it go another way from here.` : ''}`;
};
interface Extra { first?: string[]; about?: ({ name: string; facts: Fact[] } | null)[]; notes?: (string | null | undefined)[]; next?: string; bodies?: boolean }
function report(t: Talk, x: Extra = {}): Answer {
  const s = t.last, gone = s.show ? [] : s.bodies.filter((b) => b.gone), { from, rows } = distances(s), now = status(s);
  const notes = [s.note, s.show ? `${SURE[s.show.sure] ?? ''} see_screen, write_on_screen and wait_for_event leave this event on the screen, and so does pausing it; show_big_event changes it, every other tool puts it away.`.trim() : null, ...(x.notes ?? [])].filter((n): n is string => !!n && !now.includes(n));
  const text = [
    ...(x.first ?? []), now,
    t.news.length ? `What happened since the last answer:\n${t.news.slice(-24).map((e) => `- ${e.when ? `${e.when}: ` : ''}${e.text}`).join('\n')}` : '',
    x.bodies && rows.length && !s.show ? `Distances from ${nameOf(s, from)} now: ${rows.map((b) => `${inside(b.name)} ${far(b.distanceAu!)}`).join(', ')}.` : '',
    gone.length ? `No longer there: ${list(gone.map((b) => inside(b.name)))}.` : '',
    ...(x.about ?? []).filter((a) => a !== null).map((a) => `${cap(inside(a.name))} now: ${factLines(a.facts)}`),
    notes.length ? `Good to know: ${notes.join(' ')}` : '', x.next ?? '',
  ].filter(Boolean).join('\n');
  return { text, data: round({
    answer: text, clock: s.clock, starAgeYears: s.starAgeYears, speedYearsPerSecond: s.speedYearsPerSecond, playing: s.playing, experiment: s.experiment, ...(s.show ? { bigEvent: s.show.title } : {}), selected: s.selected, events: t.news,
    ...(x.bodies ? { bodies: s.bodies.map((b) => (b.gone ? { id: b.id, name: b.name, gone: true } : { id: b.id, name: b.name, kind: b.kind, massSuns: b.massSuns, distanceAu: b.distanceAu, from: b.from ?? b.circles ?? undefined, angleDegrees: b.angleDegrees, held: b.held })) } : {}),
  }) };
}
/** Six figures are enough for anybody. */
function round<T>(v: T): T {
  if (typeof v === 'number') return (Number.isFinite(v) ? Number(v.toPrecision(6)) : null) as T;
  if (Array.isArray(v)) return v.map(round) as T;
  if (typeof v === 'object' && v !== null) return Object.fromEntries(Object.entries(v).map(([k, w]) => [k, round(w)])) as T;
  return v;
}
const WAIT = 'To see what comes of it, call wait_for_event.';

// ---------------------------------------------------------------- the tools
const need = <K extends Need['kind']>(x: Experiment, id: string, kind: K): Extract<Need, { kind: K }> => x.needs!.find((n) => n.id === id && n.kind === kind) as Extract<Need, { kind: K }>;
const experimentLines = (): string => EXPERIMENTS.map((x) => `- ${x.id}: ${x.title}.${x.needs ? ` Settings: ${x.needs.map(needText).join('; ')}.` : ''}`).join('\n');

export async function makeTools(places: Place[] = []): Promise<Tool[]> {
  const holeX = EXPERIMENTS.find((x) => x.id === 'hole')!, swapX = EXPERIMENTS.find((x) => x.id === 'swap-star')!;
  const radius = need(holeX, 'radius', 'range'), distance = need(holeX, 'distance', 'range'), motion = need(holeX, 'motion', 'choice'), star = need(swapX, 'star', 'choice'), speeds = need(swapX, 'speeds', 'choice');
  const real = new World(solarSystem(Date.now()), 0), orbits = ['mercury', 'venus', 'earth', 'mars', 'jupiter', 'saturn', 'uranus', 'neptune'].map((id) => `${real.body(id)!.name} ${Number(orbitOf(real, id)!.a.toPrecision(2))}`).join(', ');
  const experiments = EXPERIMENTS.map((x) => ({ id: x.id, name: x.title }));
  const from = z.enum(['today', 'page']).optional().describe('today (usual): the place as it is today, everything earlier is undone. page: the date and star now on the page');
  /** Starts an experiment and gives the state right after. */
  const start = async (t: Talk, startFrom: string | undefined, experiment: string, settings: Params): Promise<State> => {
    const s = await t.say('state');
    if (startFrom !== 'page' && !isToday(s)) await t.say('reset');
    t.news = []; // what happened to the world before is of no use now
    try { return await t.say('run', { experiment, settings }); } catch (e) {
      if (atHome(s) || !(e instanceof Plain)) throw e;
      await t.say('go', { place: 'solar' }, 20_000); t.news = []; // most experiments are about Earth, the Moon or Jupiter
      return t.say('run', { experiment, settings });
    }
  };

  /** The real solar system, wherever the page is now. */
  const home = (t: Talk, s: State): Promise<State> => (atHome(s) ? t.say('reset') : t.say('go', { place: 'solar' }, 20_000));

  return [
    tool({
      name: 'see_screen', title: 'See what the page shows', onlyLooks: true,
      description: 'See the page as the person sees it: a picture, the time, what happened, and the numbers of one body. Use it for "show me what it looks like now", before you explain what is on the screen, and to check that a page is open (it gives the link if not). Example: {"body": "earth"}',
      fields: {
        body: z.string().max(60).optional().describe(`Whose numbers to give; left out, the one the person has chosen. ${cap(bodyWord)}`),
        picture: z.boolean().optional().describe('false: only numbers, no picture. Usual: true'),
        waitForPageSeconds: num(0, 45, 'If no page is open, wait this long for the person to open the link'),
      },
      async run(a, call) {
        if (a.waitForPageSeconds) await call.page.waitFor(a.waitForPageSeconds * 1000);
        const t = new Talk(call), s = await t.say(a.picture === false ? 'state' : 'picture', {}, 20_000), pic = s.picture;
        const out = report(t, { about: [a.body && !s.show ? await t.factsOf((await t.body(a.body)).id) : told(s)], bodies: true });
        if (a.picture === false) return out;
        if (!pic || !/^image\/(png|jpeg|webp)$/.test(pic.mime) || !/^[A-Za-z0-9+/]+=*$/.test(pic.base64)) return { ...out, text: `${out.text}\n(The page could not make a picture.)` };
        return { text: out.text, picture: pic }; // text and picture only: some clients drop the picture when there is structured content too
      },
    }),
    tool({
      name: 'go_to', title: 'Look at a body or go to a place',
      description: `Move the camera${places.length ? ', or travel to another place in the universe' : ''}. Use it for "show me Saturn" and "show me the whole solar system" (body "all")${places.length ? ', "show me our galaxy" (place "galaxy"), "show me the black hole in the middle of the Milky Way" (place). Example: {"place": "sgr-a"}' : '. Example: {"body": "saturn"}'}${places.length ? `\nPlaces:\n${places.map((p) => `- ${p.id}: ${p.name}`).join('\n')}` : ''}`,
      fields: {
        ...(places.length ? { place: one(places.map((p) => ({ id: p.id, name: p.name })), 'A place from the list').optional() } : {}),
        body: z.string().max(60).optional().describe(`"all" for the star with all its planets, or a body: ${bodyWord}`),
        distanceAu: num(1e-9, 1e6, 'How far away the camera stands, in AU. Left out: a good distance'),
        lifeZone: z.boolean().optional().describe('true: draw the ring round the star where water can stay liquid (the habitable zone) and say which planets are in it. It follows the star as it ages. false: take it away'),
      },
      async run(a, call) {
        const t = new Talk(call), first: string[] = [], notes: string[] = [], id = 'place' in a ? (a.place as string | undefined) : undefined;
        if (!id && !a.body && a.lifeZone === undefined) throw new Plain(`Say where to: ${places.length ? '"place" or ' : ''}"body", for example {"body": "saturn"} or {"body": "all"}.`);
        if (id) {
          const p = places.find((q) => q.id === id)!;
          await t.say('go', { place: id }, 20_000);
          first.push(`${cap(p.name)}, ${p.lightYears < 1e-3 ? 'our own' : `${plain(p.lightYears)} light years from us`}. ${p.line}`);
          if (p.assumed) notes.push(p.assumed);
        }
        if (a.body) {
          const all = /^(all|everything|(the )?(whole )?(solar )?system)$/i.test(a.body.trim());
          await t.say('look', { at: all ? 'all' : (await t.body(a.body)).id, distanceAu: a.distanceAu });
        }
        if (a.lifeZone !== undefined) await t.say('zone', { on: a.lifeZone });
        return report(t, { first, notes, about: [told(t.last)], bodies: true });
      },
    }),
    tool({
      name: 'go_to_time', title: 'Go to another time',
      description: 'Jump far ahead or back in the life of the Sun, or of the star that is there: {"yearsFromToday": 5e9, "lookAt": "all"}. That ends a running experiment. For days or centuries: set_speed. Or see a moment of the running experiment again: {"experimentDay": 23.5}',
      fields: {
        yearsFromToday: num(-SUN_AGE, 1e13, 'Years from today, for the real Sun. Below 0: the past'),
        starAgeYears: num(0, 1e14, 'Instead: the age of the star on the page, years. The Sun is 4.57e9 now'),
        experimentDay: num(0, 1e12, 'Instead: a day of the experiment'),
        lookAt: z.string().max(60).optional().describe('What to look at there: "all", "sun" or a planet'),
      },
      async run(a, call) {
        if ([a.yearsFromToday, a.starAgeYears, a.experimentDay].filter((v) => v !== undefined).length !== 1) throw new Plain('Give one of the three: yearsFromToday, starAgeYears or experimentDay.');
        const t = new Talk(call), first: string[] = [], look = async (): Promise<void> => { if (a.lookAt) { const all = /^(all|everything|(the )?(solar )?system)$/i.test(a.lookAt.trim()); await t.say('look', { at: all ? 'all' : (await t.body(a.lookAt)).id }); } };
        if (a.experimentDay !== undefined) {
          await t.say('time', { experimentDays: a.experimentDay }); await look(); const f = t.last.film;
          return report(t, { first: ['Back at an earlier moment of the experiment.', f?.moments.length ? `Its moments: ${f.moments.map((k) => `${k.what} (day ${plain(k.day, 4)})`).join('; ')}. So far it has run for ${plain(f.days, 4)} days.` : ''].filter(Boolean), about: [told(t.last)], bodies: true });
        }
        let age = a.starAgeYears;
        if (age === undefined) {
          const s = await t.say('state');
          if (s.star !== 'The Sun' || !atHome(s)) { await home(t, s); first.push('The real Sun is back: these years count from today.'); }
          age = SUN_AGE + a.yearsFromToday!;
        }
        await t.say('time', { starAge: age });
        await look();
        const sun = t.last.star === 'The Sun', about = await t.factsOf('earth');
        return report(t, { first, about: [about], bodies: true, notes: [sun ? sunDoubt(age) : null, 'The planets’ distances are a forecast; where each one stands on its orbit at that date is not.'] });
      },
    }),
    tool({
      name: 'set_speed', title: 'Make time faster, slower, or stop it',
      description: 'How fast time runs on the page, or pause it: "make time go faster" ({"timesFaster": 10}), "one month a second" ({"daysPerSecond": 30}). An experiment runs at 100 years a second at most.',
      fields: {
        timesFaster: num(1e-6, 1e9, 'Times the speed it has now: 0.1 is ten times slower'),
        daysPerSecond: num(1e-7, 1e9, 'Days that pass in one second'),
        yearsPerSecond: num(1e-10, 1e8, 'Years that pass in one second'),
        paused: z.boolean().optional().describe('true stops time, false lets it run on'),
      },
      async run(a, call) {
        const given = [a.timesFaster, a.daysPerSecond, a.yearsPerSecond].filter((v) => v !== undefined).length;
        if (given > 1 || (given === 0 && a.paused === undefined)) throw new Plain('Give one of: timesFaster, daysPerSecond, yearsPerSecond, or paused.');
        const t = new Talk(call), s = await t.say('state'), want = a.yearsPerSecond ?? (a.daysPerSecond !== undefined ? a.daysPerSecond / 365.25 : a.timesFaster !== undefined ? s.speedYearsPerSecond * a.timesFaster : undefined);
        const most = s.experiment || s.starAgeYears === null ? 100 : 1e8, speed = want === undefined ? undefined : Math.min(want, most);
        await t.say('time', { speed, playing: a.paused !== undefined ? !a.paused : given ? true : undefined });
        return report(t, { notes: [want !== undefined && want > most ? `${cap(span(want))} a second was asked for; ${most === 100 ? 'while an experiment runs, 100 years a second is the most, because every body is moved by gravity' : 'the most is 100 million years a second'}.` : null] });
      },
    }),
    tool({
      name: 'change_sun', title: 'Change the Sun or put another star in its place',
      description: `Swap the Sun for a real star, or give it another mass, and gravity decides what becomes of the planets. Use it for "swap the Sun for Betelgeuse" ({"realStar": "Betelgeuse"}) and "make the Sun 25 times heavier" ({"massSuns": 25}).`,
      fields: {
        realStar: one(star.options.map((o) => ({ id: o.label, name: o.label })), 'A real star, with its measured mass, size and heat').optional(),
        massSuns: num(STAR_MIN, STAR_MAX, 'Instead: the new mass of the star, in Suns. Its size and light follow from that'),
        planets: one(speeds.options.map((o) => ({ id: o.value, name: o.label })), 'Only with realStar. keep (usual): the planets keep the speed they have. fit: they get the speed that suits the new star').optional(),
        startFrom: z.enum(['today', 'page']).optional().describe('today: undo everything earlier first. page: keep what is on the page. Usual: today with realStar, page with massSuns'),
      },
      async run(a, call) {
        if ((a.realStar === undefined) === (a.massSuns === undefined)) throw new Plain('Give one of the two: realStar or massSuns.');
        const t = new Talk(call);
        if (a.massSuns !== undefined) {
          if (a.planets === 'fit') throw new Plain('planets "fit" works only with realStar. With massSuns the planets always keep the speed they have.');
          if (a.startFrom === 'today' && !isToday(await t.say('state'))) { await t.say('reset'); t.news = []; }
          const was = cap(middle(await t.say('state')));
          const s = await t.say('star', { mass: a.massSuns });
          return report(t, { first: [`${was} is a star of ${plain(a.massSuns)} ${a.massSuns === 1 ? 'Sun' : 'Suns'} now, as far through its life as the star before it was. Such a star lives ${span(makeTrack(a.massSuns).death.age)} in all.`], about: [(await t.factsOf('earth')) ?? told(s)], next: WAIT });
        }
        const id = star.options.find((o) => o.label === a.realStar)!.value, s = REAL_STARS[id];
        const before = await t.say('state'), was = before.experiment && a.startFrom !== 'page' && atHome(before) ? 'the Sun' : middle(before);
        const now = await start(t, a.startFrom, swapX.id, { star: id, speeds: a.planets ?? speeds.value });
        return report(t, { first: [`${s.name} is in the place of ${was}: ${s.about}. It weighs ${plain(s.m)} Suns${s.kind === 'hole' ? '' : s.R > 0.01 ? `, is ${plain(s.R)} times as wide as the Sun and ${plain(s.T)} K hot` : `, is ${plain(2 * s.R * 695700)} km wide and ${plain(s.T)} K hot`}.`], about: [(await t.factsOf('earth')) ?? told(now)], next: WAIT });
      },
    }),
    tool({
      name: 'watch_star_die', title: 'Watch a star end',
      description: 'Show the end of a star, from shortly before to long after: an explosion, a collapse, or a gentle shell of gas, whatever its mass leads to. Use it for "blow up a star of 20 Suns" ({"massSuns": 20}) and "how will the Sun die" ({"massSuns": 1}).',
      fields: { massSuns: num(STAR_MIN, STAR_MAX, 'Birth mass of the star in Suns. Left out: the star that is on the page. Stars of about 10 to 15 Suns surely explode') },
      async run(a, call) {
        const t = new Talk(call), s = await t.say('state');
        if (a.massSuns !== undefined && !isToday(s)) await home(t, s);
        if (a.massSuns !== undefined && a.massSuns !== 1) await t.say('star', { mass: a.massSuns });
        t.news = [];
        const end = await t.say('watchEnd');
        const birth = a.massSuns ?? end.starBirthSuns ?? undefined, track = birth === undefined ? undefined : makeTrack(birth), who = inside(end.star);
        const first = track && birth !== undefined ? [`The end of ${/^(A |No |$)/.test(end.star) ? `a star of ${plain(birth)} Suns` : who}, ${span(track.death.age)} after its birth. What will be seen: ${deathText(track)}`] : [];
        if (a.massSuns === undefined && s.starBirthSuns === null) first.unshift(`The life of the star that was in the middle is not worked out here. This is the star that belongs in this place.`);
        const calm = track && track.death.how !== 'supernova' ? 'It is not an explosion. Stars born with about 10 to 15 Suns surely explode.' : null;
        return report(t, { first, notes: [track && birth !== undefined ? endDoubt(birth, track.death.sure) : null, birth === 1 ? sunDoubt(1.2e10) : null, calm], next: 'Time finds its own pace here: slow at the end, faster after. Do not change it; call wait_for_event.' });
      },
    }),
    tool({
      name: 'add_black_hole', title: 'Add a black hole',
      description: `Put a black hole into the solar system, or into the place that is on the page. Use it for "a black hole of 10 km next to the Sun, 2 AU away" ({"radiusMeters": 10000, "distanceAu": 2}) and "a supermassive black hole at Neptune's distance" ({"sameAs": "Sagittarius A*", "distanceAu": 30}). To move it afterwards ("closer"): change_body. Mean distances from the Sun in AU: ${orbits}.`,
      fields: {
        radiusMeters: num(radius.min, four(radius.max), 'Its radius (of the horizon) in metres: 1 cm = 0.01, 10 km = 10000. The mass follows from it: 2953 m for each Sun'),
        massSuns: num(four(holeMass(radius.min)), four(holeMass(radius.max)), 'Instead: its mass in Suns. Earth weighs 0.000003 Suns'),
        sameAs: one((radius.presets ?? []).map((p) => ({ id: p.label })), 'Instead: the size of a known one. Sagittarius A* is the one in the middle of the Milky Way').optional(),
        distanceAu: num(distance.min, distance.max, `Distance from the Sun (elsewhere: from the star in the middle) in AU; for a passing one, the closest it comes. Usual: ${amount(distance.value)}`),
        motion: one(motion.options.map((o) => ({ id: o.value, name: o.label })), 'still (usual): it starts standing still. passing by: it comes from far away and flies past. in orbit: it circles the Sun').optional(),
        startFrom: from,
      },
      async run(a, call) {
        const preset = radius.presets?.find((p) => p.label === a.sameAs)?.value, given = [a.radiusMeters, a.massSuns, preset].filter((v) => v !== undefined);
        if (given.length > 1) throw new Plain('Give one of: radiusMeters, massSuns or sameAs.');
        const metres = Math.max(radius.min, Math.min(radius.max, a.radiusMeters ?? preset ?? (a.massSuns !== undefined ? holeRadius(a.massSuns) : radius.value))), m = holeMass(metres), au = a.distanceAu ?? distance.value, how = a.motion ?? 'still';
        const t = new Talk(call), s = await start(t, a.startFrom, holeX.id, { radius: metres, distance: au, motion: how }), h = s.bodies.find((b) => b.id === 'hole');
        const km = metres / 1000 / AU_KM, at = h?.distanceAu ?? au, round = h?.from ?? h?.circles, mid = round ? nameOf(s, round) : middle(s);
        const first = [`A black hole with a radius of ${far(km)} (${far(2 * km)} wide) weighs ${heavy(m)}.`, how === 'passing by' ? `It comes in from ${far(at)} away and will pass ${mid} at about ${far(Math.max(au, 6 * km))}.` : `It is ${far(at)} from ${mid} and ${how === 'still' ? 'starts standing still; from now on gravity moves it' : 'circles it'}.`];
        const pushed = au < 6 * km ? `A hole this large cannot start closer than 6 times its own radius, so it stands at ${far(6 * km)}, not at ${far(au)}.` : null;
        return report(t, { first, notes: [pushed, 'It does not spin here, and no gravitational waves are worked out.', m < 2.5 ? 'No black hole this light has ever been found.' : null], next: `${WAIT} To move it: change_body with body "black hole".` });
      },
    }),
    tool({
      name: 'change_body', title: 'Change a body: weight, size, distance',
      description: 'Make a planet, moon, star or black hole heavier, bigger, or put it closer or farther away; everything else stays. Use it for "bring it closer" ({"body": "black hole", "distanceTimes": 0.5}), "make the Moon twice as big" ({"body": "moon", "sizeTimes": 2}), "move Earth to where Mars is" ({"body": "earth", "distanceAu": 1.52}). For another mass of the Sun use change_sun.',
      fields: {
        body: z.string().max(60).describe(cap(bodyWord)),
        sizeTimes: num(1e-3, 1e3, 'Width, in times its real width. Alone it means a bigger body of the same stuff: twice as wide is 8 times as heavy'),
        massTimes: num(1e-3, 1e6, 'Weight, in times its real weight. Alone it leaves the size as it is'),
        distanceTimes: num(1e-4, 1e4, 'Times the distance it has now: 0.5 is half as far'),
        distanceAu: num(1e-6, 1e5, 'Distance in AU: from the star, for a moon from its planet'),
        distanceKm: num(1, 1e13, 'The same in km, handy for moons'),
        angleDegrees: num(-360, 360, 'In which direction from the star, the way the planets go round; the angles of the others are in the answer of see_screen'),
        radiusMeters: num(radius.min, four(radius.max), 'Only for a black hole: its new radius in metres'),
        letGo: z.preprocess((v) => (v === true || v === 'true' ? 'fall' : v), z.enum(['fall', 'orbit'])).optional().describe('Let go of a black hole or star that is held at its distance. fall: it starts from a standstill. orbit: it gets the speed to circle'),
      },
      async run(a, call) {
        const places3 = [a.distanceTimes, a.distanceAu, a.distanceKm].filter((v) => v !== undefined).length;
        if (places3 > 1) throw new Plain('Give one of: distanceTimes, distanceAu or distanceKm.');
        if (!places3 && [a.sizeTimes, a.massTimes, a.radiusMeters, a.angleDegrees, a.letGo].every((v) => v === undefined)) throw new Plain('Say what to change: sizeTimes, massTimes, a distance, angleDegrees or letGo.');
        const t = new Talk(call), b = await t.body(a.body), m = asMeant(b.kind, a), small = b.kind === 'planet' || b.kind === 'moon', first: string[] = m.said ? [m.said] : [], did: string[] = [], notes: string[] = [];
        if (a.distanceTimes !== undefined && !(b.distanceAu! > 0)) throw new Plain(`${cap(inside(b.name))} has nothing to be measured from: its distance cannot be changed.`);
        const au = a.distanceAu ?? (a.distanceKm !== undefined ? a.distanceKm / AU_KM : a.distanceTimes !== undefined ? b.distanceAu! * a.distanceTimes : undefined);
        if (a.radiusMeters !== undefined && b.kind !== 'hole') throw new Plain(`Only a black hole is set by its radius. For ${inside(b.name)} give sizeTimes: 2 makes it twice as wide.`);
        // everything that cannot be done is said before anything is changed
        if (a.massTimes === undefined && m.massTimes !== undefined && (m.massTimes < 1e-3 || m.massTimes > 1e6)) throw new Plain(`${plain(a.sizeTimes!)} times as wide, of the same stuff, would be ${plain(m.massTimes)} times as heavy. Here a body can become 0.001 to 1 million times as heavy: that is 0.1 to 100 times as wide. To change only the width, give massTimes 1 as well.`);
        if (a.letGo === 'fall' && small) throw new Plain(`${cap(inside(b.name))} is not held by anything, so it cannot be let go. A planet or a moon that is moved gets the speed to circle at its new distance. To make Earth or the Moon fall, use run_experiment: stop-earth or moon-falls.`);
        if (a.letGo && !small && !b.held && au === undefined && a.angleDegrees === undefined) throw new Plain(`${cap(inside(b.name))} is not being held: gravity moves it already. It is held after its distance is set; give distanceAu together with letGo.`);
        const change = { massTimes: m.massTimes, sizeTimes: m.sizeTimes, radiusMetres: a.radiusMeters, distanceAu: au, angle: a.angleDegrees };
        if (Object.values(change).some((v) => v !== undefined)) await t.say('change', { body: b.id, ...change });
        const born = t.last.starBirthSuns, now = t.last.bodies.find((q) => q.id === b.id)?.massSuns; // a star with a life loses weight on the way: the factor is about its birth
        if (m.massTimes !== undefined && b.id === 'sun' && born && now) did.push(`has the weight of a star born with ${heavy(born)}, ${plain(m.massTimes)} times as much as it really was, so it weighs ${heavy(now)} at this age`);
        else if (m.massTimes !== undefined && m.massTimes !== 1) did.push(`weighs ${plain(m.massTimes)} times ${b.kind === 'hole' ? 'what it did when it came' : 'what it really weighs'}`);
        if (m.sizeTimes !== undefined) did.push(`is ${plain(m.sizeTimes)} times as wide as it really is`);
        if (a.radiusMeters !== undefined) did.push(`has a radius of ${far(a.radiusMeters / 1000 / AU_KM)} and weighs ${heavy(holeMass(a.radiusMeters))}`);
        if (au !== undefined) {
          const round = b.from ?? b.circles;
          did.push(`is ${far(au)} from ${round ? inside(t.last.bodies.find((q) => q.id === round)?.name ?? round) : b.kind === 'moon' ? 'its planet' : 'the star'}${small ? ', with the speed that lets it circle there' : ''}`);
          if (!small && !a.letGo) notes.push(`${cap(inside(b.name))} is held at that distance while everything else moves. To let it fall: change_body with letGo "fall".`);
        }
        if (a.angleDegrees !== undefined) did.push(`stands at an angle of ${plain(a.angleDegrees)}°`);
        if (a.letGo && !small) { await t.say('letGo', { how: a.letGo === 'orbit' ? 'orbit' : 'still' }); did.push(a.letGo === 'orbit' ? 'is let go with the speed that lets it circle' : 'is let go: from now on gravity moves it'); }
        first.push(did.length ? `${cap(inside(b.name))} ${list(did)}.` : `${cap(inside(b.name))} circles by itself; nothing had to be changed.`);
        const about = [await t.factsOf(b.id)];
        if (b.kind === 'moon' && b.id === 'moon') about.push(await t.factsOf('earth')); // the tides are in Earth's numbers
        return report(t, { first, about, notes, next: WAIT });
      },
    }),
    tool({
      name: 'add_bodies', title: 'Add planets, moons, stars: build a system',
      description: 'Put new bodies on their own paths, one or many at once. Use it for "give Mars a moon" ({"bodies": [{"massEarths": 0.01, "distanceKm": 100000, "around": "mars"}]}) and "build a system with two suns and three planets" (onlyTheStar true, and all of them in bodies). Mass decides what it is: from 0.078 Suns a star, below that a planet. The answer says how long each turn takes and which paths cannot last.',
      fields: {
        bodies: z.array(z.strictObject({
          name: z.string().max(24).optional().describe('Its name'),
          what: z.preprocess((v) => (typeof v === 'string' ? ({ planet: 'world', moon: 'world', star: 'world', 'white dwarf': 'whitedwarf', 'neutron star': 'neutron', 'black hole': 'hole' } as Record<string, string>)[v.toLowerCase().trim()] ?? v : v), z.enum(['world', 'whitedwarf', 'neutron', 'hole'])).optional().describe('world (usual): planet, moon or star'),
          massEarths: num(1.6e-4, 2e7, 'Mass in Earths; Jupiter is 318'), massSuns: num(4e-10, 1e7, 'or in Suns'),
          distanceAu: num(1e-6, 1e4, 'Average distance in AU'), distanceKm: num(100, 1e12, 'or in km'),
          around: z.string().max(60).optional().describe('What it goes round, if not the star in the middle; can be a name earlier in this list'),
          stretch: num(0, 0.95, 'Eccentricity: 0 a circle (usual), 0.9 like a comet'), angleDegrees: num(-360, 360, 'Where on its path it starts'),
        })).max(MOST).optional().describe('The new bodies, inner ones first'),
        onlyTheStar: z.boolean().optional().describe('true: first take away all that circles the star'),
      },
      async run(a, call) {
        if (!a.bodies?.length && !a.onlyTheStar) throw new Plain('Give bodies: a list such as [{"massEarths": 1, "distanceAu": 2}].');
        const bodies = (a.bodies ?? []).map((b, i) => {
          const said = b.name ? `"${b.name}"` : `body ${i + 1}`, m = [b.massEarths !== undefined ? b.massEarths * EARTH : undefined, b.massSuns].filter((v) => v !== undefined), d = [b.distanceAu, b.distanceKm !== undefined ? b.distanceKm / AU_KM : undefined].filter((v) => v !== undefined);
          if (m.length !== 1) throw new Plain(`Give one mass for ${said}: massEarths or massSuns.`); if (d.length !== 1) throw new Plain(`Give one distance for ${said}: distanceAu or distanceKm.`);
          return { ...(b.name ? { name: b.name } : {}), ...(b.what ? { made: b.what } : {}), suns: m[0], distanceAu: d[0], ...(b.stretch !== undefined ? { stretch: b.stretch } : {}), ...(b.around ? { around: b.around } : {}), ...(b.angleDegrees !== undefined ? { angle: b.angleDegrees } : {}) };
        });
        const t = new Talk(call); await t.say('state'); if (t.last.show) t.news = [];
        await t.say('add', { bodies, ...(a.onlyTheStar ? { onlyTheStar: true } : {}) });
        return report(t, { first: [bodies.length ? `${bodies.length === 1 ? 'It is' : `All ${bodies.length} are`} there${a.onlyTheStar ? ', and nothing else but the star' : ''}. What each does is below.` : `Only ${middle(t.last)} is left.`], about: [bodies.length === 1 ? told(t.last) : null], bodies: bodies.length > 1, notes: ['The looks of added worlds are invented; mass, size and path are physics.'], next: `${WAIT} “Copy link” on the page keeps all of it, so the person can send it to somebody.` });
      },
    }),
    tool({
      name: 'take_away', title: 'Take one body away',
      description: 'Make one body disappear. Use it for "what if Jupiter was gone" ({"body": "jupiter"}). For the Sun: run_experiment sun-gone. All but the star: add_bodies with onlyTheStar.',
      fields: { body: z.string().max(60).describe(cap(bodyWord)) },
      async run(a, call) { const t = new Talk(call), b = await t.body(a.body); await t.say('take', { body: b.id }); return report(t, { first: [`${cap(inside(b.name))} is gone.`], next: WAIT }); },
    }),
    tool({
      name: 'run_experiment', title: 'Run a ready-made experiment',
      description: `Start one of the experiments of the page. Use it for "what if Earth stopped" ({"experiment": "stop-earth"}), "take the Sun away", "make gravity twice as strong", "let another star pass". Black holes: add_black_hole is easier. Settings left out get their usual value.\n${experimentLines()}`,
      fields: { experiment: one(experiments, 'Which one'), settings: settingsField.describe('Its settings, for example {"percent": 50}'), startFrom: from },
      async run(a, call) {
        const x = EXPERIMENTS.find((q) => q.id === a.experiment)!, settings = readSettings(x.id, a.settings), t = new Talk(call), s = await start(t, a.startFrom, x.id, settings);
        const focus = meant(s.bodies.filter((b) => !b.gone), x.focus);
        return report(t, { first: [`${x.title}. ${x.line}`], about: [focus ? await t.factsOf(focus.id) : null], next: WAIT });
      },
    }),
    tool({
      name: 'show_big_event', title: 'Show one of the great events of the universe',
      description: `Show a big event on the whole page, worked out with real physics: ${BIG_EVENTS.map((e) => `${e.id} (${e.for})`).join('; ')}. The answer lists its moments and its settings: call it again with the same event to jump to a moment or to change a setting. Example: {"event": "cosmos"}, then {"event": "cosmos", "moment": "First light"}`,
      fields: {
        event: one(BIG_EVENTS, 'Which one'),
        moment: z.string().max(80).optional().describe('Go to this moment of it, by the label from the list of moments'),
        position: num(0, 1, 'Or go here: 0 is its beginning, 1 its end'),
        settings: settingsField.describe('Its settings, by the names from the list, for example {"mass": 10}'),
      },
      async run(a, call) {
        const t = new Talk(call), s = await t.say('show', { id: a.event, settings: a.settings, moment: a.moment, at: a.position }, 60_000), w = s.show;
        const first = [w?.moments?.length ? `Its moments: ${w.moments.map((m) => `${m.label}${m.when ? ` (${m.when})` : ''}`).join('; ')}.` : '', w?.dials?.length ? `Its settings: ${w.dials.map((d) => `${d.id}, now ${typeof d.now === 'number' ? plain(d.now) : d.now} (${d.label.toLowerCase()}: ${d.can})`).join('; ')}.` : ''].filter(Boolean);
        return report(t, { first, about: [told(s)], next: 'It runs by itself. Explain what is seen, or call wait_for_event.' });
      },
    }),
    tool({
      name: 'stand_on', title: 'Stand on a planet or moon and see its sky',
      description: 'Put the person just above a planet or a moon, looking at its sky with everything as large as it really is there. Use it for "how big does Jupiter look from Io", "what would the sky look like when the Sun is a giant" (go_to_time first), "the sky of TRAPPIST-1e" (go_to that place first). Time and changes go on; go_to leaves it. Example: {"body": "io"}',
      fields: { body: z.string().max(60).describe(`Where to stand: ${bodyWord}`) },
      async run(a, call) { const t = new Talk(call), b = await t.body(a.body); await t.say('stand', { body: b.id }); return report(t, { first: [`Standing just above ${inside(b.name)}, looking at its sky.`] }); },
    }),
    tool({
      name: 'wait_for_event', title: 'Let time run until something happens', onlyLooks: true,
      description: 'Wait while time runs on the page, until something happens (a body falls in, is torn apart, leaves; a star dies), and hear what. Use it after every experiment, before you explain. Example: {"seconds": 40}',
      fields: {
        seconds: num(1, 45, 'Wait at most this many real seconds. Usual: 30'),
        years: num(1e-9, 1e13, 'Instead of an event: until so many years have passed on the page'),
      },
      async run(a, call) {
        const seconds = a.seconds ?? 30, t = new Talk(call, seconds + 20), before = await t.say('state');
        if (!before.playing) await t.say('time', { playing: true });
        const already = a.years === undefined && t.news.length > 0; // it happened between the last answer and this call
        let s = already ? before : await t.say('wait', { untilEvent: a.years === undefined, years: a.years, seconds }, (seconds + 10) * 1000);
        const w = s.waited;
        if (already || w?.until === 'event') s = await t.say('wait', { seconds: 2 }); // things come in groups: Earth and the Moon, all the planets of a star that is torn apart
        const passed = w && w.years > 0 ? `, ${span(w.years)} on the page` : '';
        const first = w?.until === 'changed' ? ['Something else was started on the page while you waited, perhaps by the person.'] : w?.until === 'paused' ? ['Time was stopped on the page while you waited, perhaps by the person.']
          : t.news.length ? [] : [`Nothing happened in ${plain(w?.seconds ?? seconds)} seconds${passed}. ${a.years === undefined ? (s.show ? 'Wait again.' : 'Wait again, or make time faster with set_speed.') : ''}`.trim()];
        return report(t, { first, about: [told(s)] });
      },
    }),
    tool({
      name: 'write_on_screen', title: 'Write a caption on the picture',
      description: 'Put one or two short sentences of your own on the picture, in the language of the person. Use it to say what is about to be seen, and for "explain on the screen what I am seeing" (call see_screen first and use its numbers). Example: {"text": "Earth has stopped. In 63 days it falls into the Sun."}',
      fields: { text: z.string().max(300).describe('Plain text, at most 300 characters. Empty: take the caption away'), seconds: num(2, 120, 'How long it stays. Left out: long enough to read it twice') },
      async run(a, call) {
        const text = a.text.replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u202a-\u202e\u2066-\u2069]+/g, ' ').replace(/ +/g, ' ').trim(), t = new Talk(call);
        await t.say('caption', { text, seconds: a.seconds });
        return report(t, { first: [text ? `On the picture now: "${text}"` : 'The caption is gone.'] });
      },
    }),
    tool({
      name: 'put_everything_back', title: 'Put everything back',
      description: 'Everything as it really is today: ends every experiment, undoes every change, gives time its usual speed. Use it for "put everything back", "start again", "bring Earth back".',
      fields: {},
      async run(_a, call) { const t = new Talk(call), s = await t.say('reset'); t.news = []; return report(t, { first: [`Everything is as it really is, today.${atHome(s) ? '' : ' To go home: go_to with place "solar".'}`] }); },
    }),
    tool({
      name: 'predict', title: 'Work out what would happen, without the page', needsPage: false, onlyLooks: true,
      description: 'Work out what would happen with the same physics, without showing it: what falls in or flies off and when, and where the planets are at the end. Use it for questions about numbers and dates, or to know what is coming before you show it. Works without a page. With "years" alone: the solar system as it is, up to billions of years ahead. Examples: {"experiment": "stop-earth", "years": 1}, {"changes": [{"body": "moon", "massTimes": 8}], "years": 2}, {"experiment": "hole", "settings": {"radius": 10000, "distance": 2, "motion": "still"}, "years": 3}',
      fields: {
        years: num(-SUN_AGE, 1e13, 'How many years to look ahead. With experiments a few hundred can be worked out in time'),
        experiment: one(experiments, 'An experiment, the same as in run_experiment').optional(),
        settings: settingsField.describe('Its settings, the same as in run_experiment'),
        sunMassSuns: num(STAR_MIN, STAR_MAX, 'Give the Sun this mass at the start, in Suns'),
        changes: z.array(z.strictObject({ body: z.string().max(60).describe('A planet, a moon or the Sun'), massTimes: num(1e-3, 1e6, 'Times its real weight'), sizeTimes: num(1e-3, 1e3, 'Times its real width'), distanceAu: num(1e-6, 1e5, 'Distance from the Sun, for a moon from its planet, in AU') })).max(12).optional().describe('Changes to bodies at the start'),
        body: z.string().max(60).optional().describe('Whose numbers to give at the end. Usual: Earth'),
        seconds: num(1, 40, 'How long it may work on it. Usual: 10'),
      },
      async run({ seconds, ...ask }, call) {
        const p = await (call.predict ?? predict)(ask as Parameters<typeof predict>[0], { budgetMs: (seconds ?? 10) * 1000, signal: call.signal });
        return { text: p.text, data: round({ answer: p.text, askedYears: p.askedYears, reachedYears: p.reachedYears, stoppedEarly: p.stoppedEarly, events: p.events, planets: p.planets, lost: p.lost }) };
      },
    }),
    tool({
      name: 'star_life', title: 'The life of a star', needsPage: false, onlyLooks: true,
      description: 'How a star of a given birth mass lives and ends: its stages with their lengths, sizes and heat, what is left of it, and how sure science is. Use it for "how long does a star of 20 Suns live" and "what becomes of the Sun". Works without a page. Example: {"massSuns": 20}',
      fields: { massSuns: num(STAR_MIN, STAR_MAX, 'Birth mass in Suns. Left out: 1, the Sun') },
      async run(a) { const l = starLife(a.massSuns ?? 1), { text, notes: _notes, ...data } = l; return { text, data: round({ answer: text, ...data }) }; },
    }),
  ];
}

export const INSTRUCTIONS = `Drop a Black Hole is a universe with real physics, on a page in the person's own browser. You drive it and explain; they watch, and may touch anything at any time. So go by the state in each answer, not by what you did last.

To show something well: 1. write_on_screen, one short sentence on what is about to be seen. 2. One tool that does it. 3. wait_for_event, until something has happened. 4. Tell the person what it means, with the numbers of the answers and their units. Do not make up numbers, and pass on what "Good to know" says is not certain.

If no page is open, an answer gives you the link: show it to the person, then call see_screen with waitForPageSeconds.
Questions about what would happen, how much and when: predict and star_life. They need no page.
The great events (the Big Bang, falling into a black hole, colliding galaxies ...): show_big_event. The sky of another world: stand_on.
run_experiment, add_black_hole and change_sun with a real star begin with the place as it is today. change_body, add_bodies, take_away and change_sun with massSuns change what is on the page, so they can be added to an experiment. One experiment runs at a time.
Use short, simple words, in the language of the person. AU is the distance from Earth to the Sun: say so once.`;
