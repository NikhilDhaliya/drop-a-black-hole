// The controls over the picture. Few, quiet, exact. The page is written to only when something changed.
import './ui.css';
import { AU_KM, C, SUN_KG, YEAR_S } from '../types';
import type { Death, Fact, Kind, StarTrack, UiActions, UiModel } from '../types';
import { EXPERIMENTS, REAL_STARS, holeMass } from '../physics/experiments.ts';
import { makeTrack } from '../physics/star.ts';
import { far, span } from '../physics/facts.ts';
import type { Experiment, Need } from '../physics/experiments.ts';
import { fmtAge, makeRibbon } from './ribbon';
import { makeTimeline } from './timeline';
import { makeFilm } from './film';
import { SOURCES } from './sources';
import { makeSounds } from './sounds';
import { ENDS, FILMS, filmOf, filmOfShow } from '../films/index';
import { makeTodayPanel } from './today';
import { EARTH, JUPITER, WEIGHTS, weigh, type Made, type Part } from '../physics/build.ts';

const LY = 63241.077; // AU in one light year

// ---------------------------------------------------------------- numbers in words
const fig = (x: number, sig = 2): string => {
  const v = Number(x.toPrecision(sig));
  return v >= 1000 ? Math.round(v).toLocaleString('en-US') : String(v);
};
const plural = (n: string, word: string): string => `${n} ${word}${n === '1' ? '' : 's'}`;

/** A length in metres, in the unit a person would use. */
export function fmtLength(m: number): string {
  if (m < 0.01) return `${fig(m * 1000)} mm`;
  if (m < 1) return `${fig(m * 100)} cm`;
  if (m < 1000) return `${fig(m)} m`;
  const km = m / 1000;
  if (km < 1e6) return `${fig(km)} km`;
  if (km < 1e9) return `${fig(km / 1e6)} million km`;
  return `${fig(km / 1e9)} billion km`;
}

/** A weight in kilograms against the Moon, Earth, Jupiter or the Sun. */
export function weighs(kg: number): string {
  const ladder: [string, number][] = [['the Sun', SUN_KG], ['Jupiter', 1.8982e27], ['Earth', 5.9722e24], ['the Moon', 7.342e22]];
  const [name, unit] = ladder.find(([, u]) => kg / u >= 0.3) ?? ladder[3];
  const x = kg / unit;
  if (x >= 1e9) return `Weighs as much as ${fig(x / 1e9)} billion Suns.`;
  if (x >= 1e6) return `Weighs as much as ${fig(x / 1e6)} million Suns.`;
  if (x >= 1.06) return `Weighs ${fig(x, 3)} times as much as ${name}.`;
  if (x >= 0.94) return `Weighs about as much as ${name}.`;
  if (x >= 0.75) return `Weighs a little less than ${name}.`;
  if (x >= 0.55) return `Weighs a little more than half of ${name}.`;
  if (x >= 0.45) return `Weighs half as much as ${name}.`;
  if (x >= 0.3) return `Weighs about a third of ${name}.`;
  return `Weighs ${fig(x * 100)}% of ${name}.`;
}

/** A distance from the Sun, said by the planets' paths. */
export function whereabouts(au: number): string {
  const paths: [string, number][] = [['Mercury', 0.387], ['Venus', 0.723], ['Earth', 1], ['Mars', 1.524], ['Jupiter', 5.203], ['Saturn', 9.555], ['Uranus', 19.2], ['Neptune', 30.1]];
  if (au < 0.33) return 'closer to the Sun than Mercury';
  if (au > 300) return `${fig(au / 30.1)} times as far out as Neptune`;
  if (au > 36) return 'beyond Neptune';
  const on = paths.find(([, a]) => Math.abs(Math.log(au / a)) < 0.07);
  if (on) return `as far out as ${on[0]}`;
  const k = paths.findIndex(([, a]) => a > au);
  return k <= 0 ? 'closer to the Sun than Mercury' : k < 0 ? 'beyond Neptune' : `between ${paths[k - 1][0]} and ${paths[k][0]}`;
}

type Range = Extract<Need, { kind: 'range' }>;
/** A chosen number with its unit. */
function needText(n: Range, v: number): string {
  switch (n.unit) {
    case 'm': return fmtLength(v);
    case '%': return `${fig(v, 3)}%`;
    case 'Suns': return plural(fig(v, 3), 'Sun');
    case 'Jupiters': return plural(fig(v, 3), 'Jupiter');
    case 'days': return plural(fig(v, 3), 'day');
    case 'times': return `${fig(v, 3)} times`;
    case 'tesla': return v < 1e9 ? `${fig(v / 1e6, 3)} million` : `${fig(v / 1e9, 3)} billion`;
    case 'tons': return v < 1e6 ? `${fig(v, 3)} tons` : v < 1e9 ? `${fig(v / 1e6, 3)} million tons` : v < 1e12 ? `${fig(v / 1e9, 3)} billion tons` : v < 7e17 ? `${fig(v / 1e12, 3)} trillion tons` : v < 6e20 ? `${fig(v / 7.342e19, 2)} Moons` : v < 1e26 ? `${fig(v / 5.9722e21, 2)} Earths` : v < 2e32 ? plural(fig(v / 1.98841e27, 2), 'Sun') : `${fig(v / 1.98841e33, 2)} million Suns`;
    default: return `${fig(v, 3)} ${n.unit}`;
  }
}

/** What the chosen numbers mean, where there is more to say than the numbers themselves. */
function meaningOf(x: Experiment, p: Record<string, number | string>, home = true): string {
  if (x.id === 'hole') {
    const r = Number(p.radius);
    const asked = Number(p.distance);
    const least = (6 * r) / (AU_KM * 1000); // the experiment keeps it outside its own reach
    const at = least > asked ? `${fig(least)} AU away` : home ? whereabouts(asked) : `${fig(asked)} AU away`;
    const why = least > asked ? 'It is so large that it cannot come closer: it' : 'It';
    const how = p.motion === 'passing by' ? `${why} comes from far out, and at its closest it is ${at}` : p.motion === 'in orbit' ? `${why} circles ${at}` : `${why} starts from a standstill, ${at}`;
    return `${weighs(holeMass(r) * SUN_KG)} ${how}.`;
  }
  if (x.id === 'swap-star') {
    const st = REAL_STARS[String(p.star)];
    if (!st) return '';
    const wide = st.kind === 'hole' ? '' : st.R * 695_700 < 100 ? ` and is ${fig(2 * st.R * 695_700)} km wide` : st.R < 0.1 ? ` and is ${fig(st.R * 109.2)} times as wide as Earth` : ` and is ${fig(st.R, 3)} times as wide as the Sun`;
    return `${st.name[0].toUpperCase()}${st.name.slice(1)}: ${st.about}. It weighs ${plural(fig(st.m, 3), 'Sun')}${wide}.`;
  }
  const au = x.needs?.find((n): n is Range => n.kind === 'range' && n.unit === 'AU');
  if (x.id === 'second-sun' && au && home) return `At its closest the visitor is ${whereabouts(Number(p[au.id]))}.`;
  return '';
}

// ---------------------------------------------------------------- words
/** A speed of time in words: "12 days a second". */
export function fmtRate(yearsPerSecond: number): string {
  const sec = yearsPerSecond * YEAR_S;
  const h = sec / 3600;
  let what: string;
  if (sec < 1.5) what = '1 second';
  else if (sec < 59.5) what = plural(fig(sec), 'second');
  else if (sec < 3570) what = plural(fig(sec / 60), 'minute');
  else if (h < 23.5) what = plural(fig(h), 'hour');
  else if (h < 24 * 27) what = plural(fig(h / 24), 'day');
  else if (yearsPerSecond < 0.96) what = plural(fig(yearsPerSecond * 12), 'month');
  else if (yearsPerSecond < 1e6) what = plural(fig(yearsPerSecond), 'year');
  else what = `${fig(yearsPerSecond / 1e6)} million years`;
  return `${what} a second`;
}

export function fmtMass(suns: number): string {
  if (!(suns > 0)) return 'no star';
  const s = suns < 1 ? suns.toFixed(2) : suns < 10 ? suns.toFixed(1) : String(Math.round(suns));
  return s === '1.0' ? '1 Sun' : `${s} Suns`;
}

/** Mass and size against the real one. */
const asHeavy = (x: number): string => (Math.abs(Math.log10(x)) < 0.012 ? 'as it really is' : x > 1 ? `${fig(x)} times as heavy` : `${fig(x * 100)}% as heavy`);
const asWide = (x: number): string => (Math.abs(Math.log10(x)) < 0.012 ? 'as it really is' : x > 1 ? `${fig(x)} times as wide` : `${fig(x * 100)}% as wide`);

const gravityWords = (x: number): string => {
  if (Math.abs(Math.log10(x)) < 0.012) return 'as it really is';
  return x > 1 ? `${fig(x)} times stronger` : `${fig(1 / x)} times weaker`;
};

/** The star's end in two short sentences, and a third where science is not sure. */
export function fateOf(d: Death | undefined): string {
  if (!d || !Number.isFinite(d.age)) return '';
  const lives = `Shines for ${fmtAge(d.age, 2).replace(/\.0+ /, ' ')}.`;
  const left = d.leaves === 'whitedwarf' ? 'a white dwarf' : d.leaves === 'neutron' ? 'a neutron star' : d.leaves === 'hole' ? 'a black hole' : 'nothing';
  const end =
    d.how === 'supernova' ? `Explodes and leaves ${left}.`
    : d.how === 'failed' ? `Falls in on itself and leaves ${left}.`
    : d.how === 'planetary' ? `Blows off its outer layers and leaves ${left}.`
    : `Fades into ${left}.`;
  return `${lives} ${end}${d.sure ? '' : ' Science is not sure about this ending.'}`;
}

// speeds of time on the dial: round steps of each unit, like the stops on a shutter. The two below an hour are there
// because some experiments are over in minutes.
const HOUR = 1 / 8766;
const STOPS: number[] = [
  HOUR / 60, HOUR / 6, HOUR, 3 * HOUR, 6 * HOUR, 12 * HOUR, 24 * HOUR, 3 * 24 * HOUR, 10 * 24 * HOUR, 1 / 12, 3 / 12,
  1, 3, 10, 30, 100, 300, 1e3, 3e3, 1e4, 3e4, 1e5, 3e5, 1e6, 3e6, 1e7, 3e7, 1e8,
];

// ---------------------------------------------------------------- small parts
export function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', text = ''): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text) e.textContent = text;
  return e;
}
export function button(cls: string, text: string, name?: string): HTMLButtonElement {
  const b = el('button', cls, text);
  b.type = 'button';
  if (name) b.setAttribute('aria-label', name);
  return b;
}
const ICON = {
  play: '<svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><path d="M3.5 1.6v12.8L14 8z" fill="currentColor"/></svg>',
  pause: '<svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><path d="M3 2h3.4v12H3zM9.6 2H13v12H9.6z" fill="currentColor"/></svg>',
  close: '<svg viewBox="0 0 14 14" width="14" height="14" aria-hidden="true"><path d="M2 2l10 10M12 2L2 12" stroke="currentColor" stroke-width="1.4" fill="none" stroke-linecap="round"/></svg>',
  go: '<svg viewBox="0 0 8 14" width="8" height="14" aria-hidden="true"><path d="M1.5 1.5L7 7l-5.5 5.5" stroke="currentColor" stroke-width="1.3" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  again: '<svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><path d="M3.2 5.2A5.6 5.6 0 1 1 2.4 8.6M3 1.8v3.7h3.7" stroke="currentColor" stroke-width="1.6" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  back: '<svg viewBox="0 0 8 14" width="8" height="14" aria-hidden="true"><path d="M6.5 1.5L1 7l5.5 5.5" stroke="currentColor" stroke-width="1.3" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>',
};

let dials = 0;
interface Dial {
  el: HTMLElement;
  input: HTMLInputElement;
  /** Show a value. The needle is left alone while a finger holds it. */
  set(v: number, text: string, force?: boolean): void;
}
export function dial(o: { name: string; min: number; max: number; step: number; mark?: number; snap?: number; stack?: boolean; wide?: string; who?: () => string; input(v: number): void }): Dial {
  const wrap = el('label', `ul-dial${o.stack ? ' ul-dial--stack' : ''}`);
  const name = el('span', 'ul-dial-name', o.name);
  const track = el('span', 'ul-dial-track');
  const input = el('input');
  input.type = 'range';
  input.min = String(o.min);
  input.max = String(o.max);
  input.step = String(o.step);
  const value = el('output', 'ul-dial-value');
  if (o.wide) value.style.minWidth = o.wide;
  name.id = `ul-dial-${++dials}`;
  input.setAttribute('aria-labelledby', name.id); // the name alone: the value is read out as the value
  track.append(input);
  const frac = (v: number): number => (v - Number(input.min)) / (Number(input.max) - Number(input.min) || 1);
  if (o.mark !== undefined) {
    const mark = el('i', 'ul-dial-mark');
    mark.style.setProperty('--at', frac(o.mark).toFixed(4));
    track.append(mark);
  }
  wrap.append(name, track, value);

  let down = false;
  let whose = ''; // the body it was set for when the hand took it
  let shownText = '';
  let shownV = NaN;
  const fill = (v: number): void => input.style.setProperty('--p', Math.min(1, Math.max(0, frac(v))).toFixed(4));
  input.addEventListener('pointerdown', () => {
    down = true;
    whose = o.who?.() ?? '';
    wrap.classList.add('is-held');
    wrap.closest('.ul')?.classList.add('is-dialing'); // on a phone everything else steps aside, so that one sees what the hand does
  });
  const up = (): void => {
    down = false;
    wrap.classList.remove('is-held');
    wrap.closest('.ul')?.classList.remove('is-dialing');
  };
  input.addEventListener('pointerup', up);
  input.addEventListener('pointercancel', up);
  input.addEventListener('blur', up);
  input.addEventListener('input', () => {
    if (down && o.who && o.who() !== whose) return; // that body is gone: the next one must not feel this hand
    let v = Number(input.value);
    // a soft stop at the true value, for the hand only: keys must be able to walk past it
    if (down && o.snap !== undefined && o.mark !== undefined && Math.abs(v - o.mark) < o.snap) {
      v = o.mark;
      input.value = String(v);
    }
    shownV = v;
    fill(v);
    o.input(v);
  });
  return {
    el: wrap,
    input,
    set(v, text, force) {
      if (text !== shownText) {
        shownText = text;
        value.textContent = text;
        input.setAttribute('aria-valuetext', text);
      }
      if ((down && (!o.who || o.who() === whose)) || (!force && Math.abs(v - shownV) < o.step / 2)) return;
      shownV = v;
      input.value = String(v);
      fill(Number(input.value));
    },
  };
}

type FactEls = { value: HTMLElement; note: HTMLElement }[];
/** Writes the facts, touching only what changed. Gives back what is on the page now. */
function paintFacts(box: HTMLElement, fs: Fact[], was: Fact[], els: FactEls): [Fact[], FactEls] {
  let same = fs.length === was.length && !!box.childElementCount === !!fs.length;
  for (let i = 0; same && i < fs.length; i++) same = fs[i].label === was[i].label && !!fs[i].note === !!was[i].note;
  if (!same) {
    box.textContent = '';
    const fresh: FactEls = [];
    for (const f of fs) {
      const dd = el('dd');
      const value = el('span', 'ul-fact-value', f.value);
      const note = el('span', 'ul-fact-note', f.note ?? '');
      dd.append(value);
      if (f.note) dd.append(note);
      box.append(el('dt', '', f.label), dd);
      fresh.push({ value, note });
    }
    return [fs.map((f) => ({ ...f })), fresh];
  }
  fs.forEach((f, i) => {
    if (f.value !== was[i].value) els[i].value.textContent = was[i].value = f.value;
    if (f.note !== was[i].note) els[i].note.textContent = was[i].note = f.note ?? '';
  });
  return [was, els];
}

/** The dials and choices for a list of numbers one can set. `vals` is written to; `set` shows what is in it after a change from outside. */
function needRows(of: string, needs: Need[], vals: Record<string, number | string>, say: (t: string) => string, tell: (id: string) => void): { els: HTMLElement[]; set(): void } {
  const els: HTMLElement[] = [];
  const sets: (() => void)[] = [];
  for (const p of needs) {
    vals[p.id] ??= p.value;
    const block = el('div', 'ul-param');
    if (p.kind === 'choice') {
      const set = el('fieldset', 'ul-choice');
      set.append(el('legend', 'ul-dial-name', say(p.label)));
      for (const o of p.options) {
        const lab = el('label', 'ul-option');
        const r = el('input');
        r.type = 'radio';
        r.name = `ul-${of}-${p.id}`;
        r.value = o.value;
        r.checked = o.value === vals[p.id];
        sets.push(() => void (r.checked = o.value === vals[p.id]));
        r.addEventListener('change', () => {
          vals[p.id] = o.value;
          tell(p.id);
        });
        lab.append(r, el('i', 'ul-radio'), el('span', '', o.label));
        set.append(lab);
      }
      block.append(set);
    } else {
      const to = (v: number): number => (p.log ? Math.log10(v) : v);
      const from = (t: number): number => (p.log ? 10 ** t : t);
      const lo = to(p.min);
      const hi = to(p.max);
      // a linear range moves in round steps: 55%, 55.5%, never 55.23%
      const rough = (hi - lo) / 200;
      const ten = 10 ** Math.floor(Math.log10(rough));
      const step = p.log ? (hi - lo) / 400 : (rough / ten <= 1 ? 1 : rough / ten <= 2 ? 2 : rough / ten <= 5 ? 5 : 10) * ten;
      const presetBtns: [number, HTMLButtonElement][] = [];
      const mark = (v: number): void => {
        for (const [pv, b] of presetBtns) b.classList.toggle('is-on', Math.abs(to(pv) - to(v)) < (hi - lo) / 600);
      };
      const d = dial({
        name: say(p.label), min: lo, max: hi, step, stack: true,
        input(t) {
          const v = Math.min(p.max, Math.max(p.min, Number(from(t).toPrecision(p.log ? 3 : 6))));
          vals[p.id] = v;
          d.set(t, needText(p, v));
          mark(v);
          tell(p.id);
        },
      });
      const put = (): void => {
        const v = Number(vals[p.id]);
        d.set(to(v), needText(p, v), true);
        mark(v);
      };
      sets.push(put);
      block.append(d.el);
      if (p.presets?.length) {
        const line = el('div', 'ul-presets');
        for (const ps of p.presets) {
          const b = button('ul-preset', ps.label);
          b.addEventListener('click', () => {
            vals[p.id] = ps.value;
            d.set(to(ps.value), needText(p, ps.value));
            mark(ps.value);
            tell(p.id);
          });
          presetBtns.push([ps.value, b]);
          line.append(b);
        }
        block.append(line);
      }
      put();
    }
    els.push(block);
  }
  return { els, set: () => sets.forEach((f) => f()) };
}

type View = '' | 'time' | 'body' | 'try' | 'params' | 'places' | 'show' | 'sources' | 'tour' | 'goal' | 'today' | 'build';

// ---------------------------------------------------------------- the whole thing
export function makeUi(
  root: HTMLElement,
  actions: UiActions,
): { update(m: UiModel): void; say(text: string): void; wantsPointer(e: Event): boolean; picked(): void; holding(): boolean; close(): void } {
  root.classList.add('ul');
  const calm = window.matchMedia('(prefers-reduced-motion: reduce)');
  const small = window.matchMedia('(max-width: 720px), (max-height: 500px)');
  let view: View = '';
  let last: UiModel | null = null;
  let opener: HTMLElement | null = null;

  // ---- top left: where we are
  const id = el('header', 'ul-id');
  const place = el('p', 'ul-place');
  const placeBtn = button('ul-where', '');
  const placeName = el('span');
  placeBtn.append(placeName);
  placeBtn.insertAdjacentHTML('beforeend', '<svg viewBox="0 0 10 6" width="10" height="6" aria-hidden="true"><path d="M1 1l4 4 4-4" stroke="currentColor" stroke-width="1.2" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>');
  placeBtn.dataset.hit = '';
  placeBtn.setAttribute('aria-expanded', 'false');
  place.append(placeBtn);
  const star = el('h1', 'ul-star');
  const clock = el('p', 'ul-clock');
  const nowEl = el('p', 'ul-now');
  const sureEl = el('p', 'ul-sure');
  sureEl.hidden = true;
  const goalEl = el('p', 'ul-goal');
  goalEl.hidden = true;
  const goalSay = el('span'), goalRules = button('ul-watch', 'Rules'), todayStop = button('ul-watch', 'Stop');
  todayStop.dataset.hit = '';
  todayStop.addEventListener('click', () => actions.puzzle.back());
  goalRules.dataset.hit = '';
  goalEl.append(goalSay, goalRules, todayStop);
  id.append(place, star, clock, nowEl, sureEl, goalEl);

  // ---- the bodies
  const bodies = el('nav', 'ul-bodies');
  bodies.setAttribute('aria-label', 'Look at');
  bodies.dataset.hit = '';
  const bodyList = el('ul');
  bodies.append(bodyList);
  const side = el('div', 'ul-side');
  side.append(bodies);

  // ---- top right
  const top = el('div', 'ul-top');
  top.dataset.hit = '';
  const again = button('ul-quiet', 'Start again');
  const tryBtn = button('ul-open', 'Try something');
  tryBtn.setAttribute('aria-expanded', 'false');
  const leave = button('ul-quiet ul-leave', 'Leave');
  leave.addEventListener('click', () => {
    show('');
    if (last?.standing) return actions.standOn();
    if (last?.show) return actions.closeShow();
    actions.puzzle.leave();
    actions.goal();
    actions.reset();
  });
  const dialsBtn = button('ul-open ul-dials', 'Change it');
  dialsBtn.setAttribute('aria-expanded', 'false');
  const makeShare = (cls: string): HTMLButtonElement => {
    const b = button(cls, 'Copy link');
    let back = 0;
    b.addEventListener('click', () => {
      const url = actions.address(), done = (t: string): void => { b.textContent = t; clearTimeout(back); back = window.setTimeout(() => (b.textContent = 'Copy link'), 2200); };
      void (navigator.clipboard?.writeText(url) ?? Promise.reject(new Error('none'))).then(() => done('Link copied'), () => { location.hash = new URL(url).hash; done('It is in the address bar'); });
    });
    return b;
  };
  const share = makeShare('ul-quiet ul-share');
  const tourBtn = button('ul-quiet ul-tourbtn', 'Take the tour');
  tourBtn.addEventListener('click', () => {
    if (last?.tour) show('tour');
    else actions.tour(0);
  });
  const todayBtn = button('ul-quiet ul-todaybtn', 'Today’s puzzle');
  todayBtn.addEventListener('click', () => actions.puzzle.open());
  const seeBtn = button('ul-open', 'See it happen');
  seeBtn.setAttribute('aria-expanded', 'false');
  const dropBtn = button('ul-quiet is-first ul-dropbtn', 'Drop a black hole'); // what this page is named after
  dropBtn.addEventListener('click', () => {
    if (last?.did?.id === 'hole') return openParams(EXPERIMENTS.find((x) => x.id === 'hole')!);
    show('');
    actions.run('hole');
  });
  const filmBtn = button('ul-quiet', 'Watch the film');
  let filmNow = '';
  filmBtn.addEventListener('click', () => { show(''); actions.film(filmNow); });
  top.append(filmBtn, tourBtn, todayBtn, dropBtn, share, leave, again, seeBtn, tryBtn, dialsBtn);

  // ---- one line for big moments
  const sayEl = el('p', 'ul-say');
  sayEl.setAttribute('role', 'status');

  // ---- what happened
  const log = el('ol', 'ul-log');
  log.setAttribute('aria-label', 'What happened');
  log.setAttribute('aria-live', 'polite');

  // ---- the deck: ribbon and time
  const deck = el('div', 'ul-deck');
  deck.dataset.hit = '';
  let resume = false;
  // like a film timeline: time stands still under the hand and runs on when it lets go
  const hold = (on: boolean): void => {
    if (on) {
      resume = !!last?.playing;
      if (resume) actions.setPlaying(false);
    } else if (resume) {
      resume = false;
      actions.setPlaying(true);
    }
  };
  let asked = false; // where only the star was changed, the bar shows its life, or its film for whoever asks
  const ribbon = makeRibbon({ age: (y) => actions.setAge(y), end: () => actions.watchEnd(), hold, other: () => void (asked = true) });
  const film = makeFilm({ seek: (at) => actions.rewind(at), hold, other: () => void (asked = false) });
  film.el.hidden = true;
  const line = makeTimeline({ seek: (at) => actions.seekShow(at), hold: () => undefined });
  line.el.hidden = true;
  const row = el('div', 'ul-row');
  const play = button('ul-play', '', 'Play');
  play.innerHTML = ICON.play;
  let stops = STOPS;
  const speed = dial({
    name: 'Speed of time', min: 0, max: STOPS.length - 1, step: 1, wide: '11.6em',
    input: (i) => actions.setRate(stops[Math.round(i)]),
  });
  speed.el.classList.add('ul-speed');
  const mass = dial({
    name: "The star's mass", min: -1, max: 2, step: 0.01, mark: 0, snap: 0.025, wide: '4.6em',
    input: (v) => actions.setMass(Number((10 ** v).toPrecision(3))),
  });
  mass.el.classList.add('ul-mass');
  let massHeld = false;
  let massTimer = 0;
  mass.input.addEventListener('input', () => {
    massHeld = true;
    window.clearTimeout(massTimer);
    massTimer = window.setTimeout(() => (massHeld = false), 1600);
  });
  const gap = el('span', 'ul-gap');
  const rateTab = button('ul-tab ul-tab--rate', '');
  const starTab = button('ul-tab ul-tab--star', 'Star');
  const bodiesTab = button('ul-tab', 'Bodies');
  const tryTab = button('ul-tab', 'Try');
  const seeTab = button('ul-tab', 'Shows');
  const dialsTab = button('ul-tab ul-tab--dials', 'Change it');
  for (const t of [rateTab, starTab, bodiesTab, tryTab, seeTab, dialsTab]) t.setAttribute('aria-expanded', 'false');
  const hearBtn = button('ul-quiet ul-hear', '');
  hearBtn.hidden = true;
  hearBtn.addEventListener('click', () => actions.hearShow());
  row.append(play, hearBtn, speed.el, rateTab, gap, starTab, bodiesTab, tryTab, seeTab, dialsTab, mass.el);
  deck.append(ribbon.el, film.el, line.el, row);

  // ---- the panel on the right (a sheet on a phone)
  const panel = el('aside', 'ul-panel');
  panel.dataset.hit = '';
  panel.hidden = true;
  const closeBtn = (): HTMLButtonElement => {
    const b = button('ul-x', '', 'Close');
    b.innerHTML = ICON.close;
    b.addEventListener('click', () => show(''));
    return b;
  };
  const section = (name: string): HTMLElement => {
    const s = el('section', 'ul-sec');
    s.setAttribute('aria-label', name);
    s.hidden = true;
    panel.append(s);
    return s;
  };

  // the guided walk
  const secTour = section('The tour');
  const tourHead = el('div', 'ul-head');
  const tourCount = el('p', 'ul-tourcount');
  const tourX = closeBtn();
  tourX.setAttribute('aria-label', 'End the tour');
  tourX.addEventListener('click', () => actions.tour());
  tourHead.append(tourCount, tourX);
  const tourTitle = el('h2', 'ul-title ul-tourtitle');
  tourTitle.tabIndex = -1;
  const tourText = el('p', 'ul-tourtext');
  tourText.setAttribute('aria-live', 'polite');
  const tourAlso = button('ul-watch ul-touralso', '');
  tourAlso.addEventListener('click', () => {
    if (last?.tour?.also?.does === 'hear') return actions.hearShow();
    actions.tour();
    show('try');
  });
  const tourBack = button('ul-quiet', 'Back');
  const tourNext = button('ul-go', 'Next');
  tourBack.addEventListener('click', () => last?.tour && actions.tour(last.tour.n - 2));
  tourNext.addEventListener('click', () => {
    if (!last?.tour) return;
    if (last.tour.n < last.tour.of) return actions.tour(last.tour.n);
    actions.tour();
    show('');
  });
  const tourFoot = el('div', 'ul-tourfoot');
  tourFoot.append(tourBack, tourAlso, tourNext);
  secTour.append(tourHead, tourTitle, tourText, tourFoot);
  let tourShown = 0;
  /** Somebody who has never been here: the way in stands out, and one line says what the ribbon is for. */
  let firstTime = ((): boolean => { try { return !localStorage.getItem('been'); } catch { return false; } })();
  const been = (): void => { if (!firstTime) return; firstTime = false; try { localStorage.setItem('been', '1'); } catch { /* not allowed to keep anything */ } };
  function paintTour(m: UiModel): void {
    const t = m.tour;
    tourBtn.hidden = t ? view === 'tour' : !m.untouched;
    todayBtn.hidden = !m.untouched || !!t;
    again.hidden = !m.again || !!m.today;
    filmNow = t || m.today || m.goal ? '' : m.show ? filmOfShow(m.show.id)?.id ?? '' : filmOf(m.did?.id, m.track.birth)?.id ?? '';
    filmBtn.hidden = !filmNow;
    if (m.again) text(again, m.again);
    const again1 = m.did?.id === 'hole' && !t && !m.goal && !m.today && !m.standing && !m.out; // another one, of another size
    dropBtn.hidden = !(m.untouched && !t) && !again1;
    dropBtn.classList.toggle('is-first', !again1);
    text(dropBtn, again1 ? 'Drop another' : 'Drop a black hole');
    top.classList.toggle('is-start', m.untouched && !t);
    text(tourBtn, t ? 'Back to the tour' : 'Take the tour');
    if (!t) {
      if (view === 'tour') show('');
      tourShown = 0;
      return;
    }
    if (t.n === tourShown) {
      if (t.also?.does === 'hear') text(tourAlso, m.show?.hear?.on ? 'Stop' : t.also.label);
      return;
    }
    tourShown = t.n;
    text(tourCount, `${t.n} of ${t.of}`);
    text(tourTitle, t.title);
    text(tourText, t.text);
    tourBack.style.visibility = t.n > 1 ? '' : 'hidden';
    tourAlso.hidden = !t.also;
    if (t.also) text(tourAlso, t.also.label);
    text(tourNext, t.n < t.of ? 'Next' : 'Look around');
    show('tour');
  }

  // something to bring about
  const secGoal = section('A goal');
  const goalHead = el('div', 'ul-head');
  const goalWord = el('p', 'ul-tourcount');
  const goalX = closeBtn();
  goalX.addEventListener('click', () => { if (last?.goal && last.goal.state !== 'open') actions.goal(); });
  goalHead.append(goalWord, goalX);
  const goalTitle = el('h2', 'ul-title ul-tourtitle');
  const goalText = el('p', 'ul-tourtext');
  goalText.setAttribute('aria-live', 'polite');
  // the rules, one under the other, and one way that works for whoever asks for it
  const goalRuleList = el('dl', 'ul-rules');
  const rule = (name: string): HTMLElement => { const d = el('dd'); goalRuleList.append(el('dt', '', name), d); return d; };
  const goalWin = rule('You win when');
  const goalMay = rule('You may');
  const goalOver = rule('It is lost when');
  const goalHint = el('p', 'ul-tourtext ul-hint');
  goalHint.setAttribute('aria-live', 'polite');
  const goalAsk = button('ul-stand', 'Show me one way');
  goalAsk.addEventListener('click', () => { goalHint.textContent = last?.goal?.hint ?? ''; goalHint.hidden = false; goalAsk.hidden = true; });
  goalRules.addEventListener('click', () => show(view === 'goal' ? '' : 'goal'));
  const goalLeave = button('ul-quiet', 'Give up');
  const goalGo = button('ul-go', 'Go');
  goalLeave.addEventListener('click', () => {
    actions.goal();
    show('');
  });
  goalGo.addEventListener('click', () => {
    const g = last?.goal;
    if (!g || g.state === 'open') show('');
    else actions.goal(g.state === 'won' ? g.next : g.id);
  });
  const goalFoot = el('div', 'ul-tourfoot');
  goalFoot.append(goalLeave, goalGo);
  secGoal.append(goalHead, goalTitle, goalText, goalRuleList, goalAsk, goalHint, goalFoot);
  let goalShown = '';
  function paintGoal(m: UiModel): void {
    const g = m.goal;
    goalEl.hidden = !g || g.state !== 'open' || !!m.show;
    root.classList.toggle('has-goal', !goalEl.hidden);
    if (!g) {
      if (view === 'goal') show('');
      goalShown = '';
      return;
    }
    text(goalSay, `Goal: ${g.title.charAt(0).toLowerCase()}${g.title.slice(1)}. ${g.say}`);
    const now = `${g.id} ${g.state}`;
    if (now === goalShown) return;
    goalShown = now;
    text(goalWord, g.state === 'open' ? 'Can you do it?' : g.state === 'won' ? 'You did it' : 'Not this time');
    goalWord.classList.toggle('is-won', g.state === 'won');
    text(goalTitle, g.title);
    text(goalText, g.state === 'open' ? g.text : g.why);
    goalRuleList.hidden = g.state !== 'open';
    text(goalWin, g.win);
    text(goalMay, g.may);
    text(goalOver, g.over);
    goalAsk.hidden = g.state === 'won';
    goalHint.hidden = true;
    text(goalLeave, g.state === 'open' ? 'Give up' : 'Leave it');
    text(goalGo, g.state === 'open' ? 'Go' : g.state === 'won' ? 'The next one' : 'Try again');
    show('goal');
  }

  // today's puzzle
  const secToday = section('Today’s puzzle');
  secToday.classList.add('ul-day');
  const todayPanel = makeTodayPanel(secToday, { el, button, dial, close: closeBtn }, actions.puzzle, () => show(''));
  let todayShown = '';
  function paintToday(m: UiModel): void {
    const t = m.today, state = t?.state ?? '';
    root.classList.toggle('is-today', !!t);
    root.classList.toggle('is-laid', state === 'set');
    todayPanel.paint(t);
    if (t) {
      goalEl.hidden = state !== 'runs';
      root.classList.toggle('has-goal', !goalEl.hidden);
      text(goalSay, `Try ${t.tries}. ${t.say}`);
    }
    goalRules.hidden = !!t;
    todayStop.hidden = !t;
    if (state === todayShown) return;
    todayShown = state;
    if (state === 'runs') show('');
    else if (state) show('today');
    else if (view === 'today') show('');
  }

  // time and star (phone only: on a wide screen these sit in the deck)
  const secTime = section('Speed and star');
  const timeHead = el('div', 'ul-head');
  timeHead.append(el('h2', 'ul-title', 'Speed and star'), closeBtn());
  const fateLine = el('p', 'ul-fate');
  const watchEnd = button('ul-watch', 'Watch it happen');
  watchEnd.addEventListener('click', () => {
    actions.watchEnd();
    show('');
  });
  secTime.append(timeHead);

  // one body: facts and two dials
  const secBody = section('Facts');
  const bodyHead = el('div', 'ul-head');
  const bodyDot = el('i', 'ul-dot');
  const bodyName = el('h2', 'ul-title');
  bodyName.tabIndex = -1;
  const bodySlot = el('div', 'ul-slot');
  bodyHead.append(bodyDot, bodyName, bodySlot, closeBtn());
  const facts = el('dl', 'ul-facts');
  const change = el('div', 'ul-change');
  const who = (): string => last?.selected ?? '';
  const heavier = dial({
    name: 'Mass', min: -1, max: 3, step: 0.02, mark: 0, snap: 0.04, stack: true, who,
    input(v) {
      if (!last) return;
      const x = Number((10 ** v).toPrecision(3));
      actions.setBody(last.selected, { m: x });
      heavier.set(v, asHeavy(x));
    },
  });
  const bigger = dial({
    name: 'Size', min: -1, max: 3, step: 0.02, mark: 0, snap: 0.04, stack: true, who,
    input(v) {
      if (!last) return;
      const x = Number((10 ** v).toPrecision(3));
      actions.setBody(last.selected, { r: x });
      bigger.set(v, asWide(x));
    },
  });
  // where it is: by hand, on a scale of tens
  const further = dial({
    name: 'Distance', min: -2.7, max: 3.3, step: 0.01, stack: true, who,
    input(v) {
      if (last) actions.place(last.selected, 10 ** v * reach());
    },
  });
  /** What 1 on the distance dial means: 1 AU, for a moon 100,000 km. */
  const reach = (): number => (last?.where?.moon ? 1e5 / AU_KM : 1);
  const holding = el('p', 'ul-holding');
  const release = button('ul-go', 'Let it go');
  release.addEventListener('click', () => actions.letGo('still'));
  const send = button('ul-go', 'Let it circle');
  send.addEventListener('click', () => actions.letGo('orbit'));
  const hands = el('span', 'ul-hands');
  hands.append(release, send);
  holding.append(el('span', '', 'You are holding it there. Time runs on.'), hands);
  // a black hole has one number: its radius says how heavy it is
  const wide = dial({
    name: 'Radius', min: -3, max: 13.28, step: 0.02, stack: true, who,
    input(v) {
      if (last) actions.setHole(last.selected, 10 ** v);
    },
  });
  const byHand = el('p', 'ul-byhand', 'Drag it in the picture to move it.');
  change.append(byHand, further.el, holding, wide.el, heavier.el, bigger.el);
  const moonBtn = button('ul-stand', 'Give it a moon');
  moonBtn.addEventListener('click', () => openBuild(last?.selected));
  const takeBtn = button('ul-stand', 'Take it away');
  takeBtn.addEventListener('click', () => { if (last) actions.takeAway(last.selected); });
  const does = el('div', 'ul-does');
  const standBtn = button('ul-stand', 'See its sky');
  standBtn.addEventListener('click', () => { if (last) actions.standOn(last.selected); show(''); });
  const ringBtn = button('ul-stand', 'Hear it');
  let hearWhat = '';
  ringBtn.addEventListener('click', () => { const id = hearWhat; opener = ringBtn; show('places'); pick(false, true); sounds.play(id); });
  does.append(standBtn, ringBtn, moonBtn, takeBtn);
  secBody.append(bodyHead, does, change, facts); // dials first: the numbers below them may grow and shrink

  // everywhere one can go
  const secPlaces = section('Places');
  const placesHead = el('div', 'ul-head');
  const placesTitle = button('ul-title ul-two', 'Go somewhere');
  const eventsTitle = button('ul-title ul-two', 'See it happen');
  const listenTitle = button('ul-title ul-two', 'Listen');
  const twoGap = el('span', 'ul-gap');
  placesHead.append(placesTitle, eventsTitle, listenTitle, twoGap, closeBtn());
  const sounds = makeSounds({ el, button });
  const placeList = el('ul', 'ul-tries');
  const eventList = el('ul', 'ul-tries');
  let eventsOn = false, listenOn = false;
  const menuLit = (): void => {
    placeBtn.setAttribute('aria-expanded', String(view === 'places' && !eventsOn && !listenOn));
    for (const b of [seeBtn, seeTab]) b.setAttribute('aria-expanded', String(view === 'places' && eventsOn));
  };
  const pick = (events: boolean, listen = false): void => {
    eventsOn = events;
    listenOn = listen;
    placeList.hidden = events || listen;
    eventList.hidden = !events;
    sounds.list.hidden = !listen;
    if (listen) sounds.open();
    else sounds.stop();
    placesTitle.setAttribute('aria-pressed', String(!events && !listen));
    eventsTitle.setAttribute('aria-pressed', String(events));
    listenTitle.setAttribute('aria-pressed', String(listen));
    menuLit();
    panel.scrollTop = 0;
  };
  placesTitle.addEventListener('click', () => pick(false));
  eventsTitle.addEventListener('click', () => pick(true));
  listenTitle.addEventListener('click', () => pick(false, true));
  pick(false);
  // how each part is worked out, and what to read
  const secSources = section('Where the numbers come from');
  const sourcesHead = el('div', 'ul-head');
  const sourcesTitle = el('h2', 'ul-title', 'Where the numbers come from');
  sourcesTitle.tabIndex = -1;
  sourcesHead.append(sourcesTitle, closeBtn());
  const sourceList = el('div', 'ul-sources');
  const sourceEls = new Map(SOURCES.map((s) => {
    const box = el('section');
    const links = el('ul');
    for (const [label, url] of s.from) {
      const a = el('a', '', label);
      a.href = url;
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
      const li = el('li');
      li.append(a);
      links.append(li);
    }
    box.append(el('h3', '', s.title), el('p', '', s.how), el('p', 'ul-sources-not', s.not), links);
    sourceList.append(box);
    return [s.id, box] as const;
  }));
  const licences = el('p', 'ul-sources-end', 'Pictures, stars, letters and code by others, with their licences: ');
  const credits = el('a', '', 'credits');
  credits.href = '/credits.txt';
  credits.target = '_blank';
  licences.append(credits, '.');
  secSources.append(sourcesHead, sourceList, licences);
  const openSources = (part: string): void => {
    show('sources');
    const at = sourceEls.get(part);
    if (at) panel.scrollTop = at.offsetTop - 64;
  };
  /** A quiet way there from every panel, to the part that belongs to what is on the screen. */
  const toSources = (about: () => string): HTMLElement => {
    const b = button('ul-tosources', 'Where the numbers come from');
    b.addEventListener('click', () => {
      opener = b;
      openSources(about());
    });
    const foot = el('div', 'ul-foot');
    foot.append(b, makeShare('ul-tosources ul-share-foot'));
    return foot;
  };
  secPlaces.append(placesHead, placeList, eventList, sounds.list, toSources(() => ''));
  secBody.append(toSources(() => { const kind = last?.bodies.find((b) => b.id === last?.selected)?.kind; return kind === 'hole' ? 'holes' : kind === 'planet' || kind === 'moon' ? (last?.placeId === 'solar' ? 'gravity' : 'places') : 'stars'; }));

  // a show: its dials, its real cases, its numbers
  const secShow = section('Change it');
  const showHead = el('div', 'ul-head');
  const showTitle = el('h2', 'ul-title', 'Change it');
  showTitle.tabIndex = -1;
  showHead.append(showTitle, closeBtn());
  const showPresets = el('div', 'ul-presets ul-cases');
  const showDials = el('div', 'ul-params');
  const showFacts = el('dl', 'ul-facts');
  const hearNote = el('p', 'ul-byhand');
  secShow.append(showHead, showPresets, showDials, hearNote, showFacts, toSources(() => (last?.show?.id === 'pairs' ? 'andromeda' : last?.show?.id ?? '')));
  let showShown = '';
  let showVals: Record<string, number | string> = {};
  let showRows: { set(): void } | null = null;
  let showCopy: Fact[] = [];
  let showEls: { value: HTMLElement; note: HTMLElement }[] = [];
  let caseBtns: { b: HTMLButtonElement; set: Record<string, number | string> }[] = [];
  const SURE = { measured: 'Measured', traced: 'Worked out from what telescopes see today', predicted: 'What accepted theory predicts. Nobody has seen it yet.', unknown: 'Nobody knows this yet' };
  function paintShow(m: UiModel): void {
    const s = m.show;
    root.classList.toggle('is-show', !!s);
    line.el.hidden = !s;
    const filming = !s && !!m.film && (m.film.first ? !(m.own && massHeld) : asked);
    if (!m.film) asked = false;
    ribbon.el.hidden = !!s || filming;
    film.el.hidden = !filming;
    if (filming) film.update(m.film!, m.selected, m.life && !m.film!.first);
    sureEl.hidden = !s;
    if (!s) {
      hearBtn.hidden = true;
      if (view === 'show') show('');
      showShown = '';
      return;
    }
    line.update(s);
    text(sureEl, s.basis ?? SURE[s.sure]);
    if (s.id !== showShown) {
      showShown = s.id;
      showVals = { ...s.params };
      showDials.textContent = '';
      const rows = needRows(`show-${s.id}`, s.needs, showVals, (t) => t, (nid) => actions.setShow({ [nid]: showVals[nid] }));
      showRows = rows;
      showDials.append(...rows.els);
      showPresets.textContent = '';
      caseBtns = s.presets.map((p) => {
        const b = button('ul-preset', p.label);
        b.addEventListener('click', () => actions.setShow(p.set));
        showPresets.append(b);
        return { b, set: p.set };
      });
      showPresets.hidden = !s.presets.length;
      hearBtn.hidden = hearNote.hidden = !s.hear;
      if (!m.tour) show('');
    }
    // the dials follow what an agent or a real case has set
    if (Object.keys(s.params).some((k) => s.params[k] !== showVals[k]) && !showDials.matches(':active')) {
      Object.assign(showVals, s.params);
      showRows?.set();
    }
    for (const c of caseBtns) c.b.classList.toggle('is-on', Object.entries(c.set).every(([k, v]) => s.params[k] === v));
    if (s.hear) {
      text(hearBtn, s.hear.on ? 'Stop' : s.hear.label);
      text(hearNote, s.hear.note);
    }
    if (view === 'show') [showCopy, showEls] = paintFacts(showFacts, s.facts, showCopy, showEls);
  }
  let placesShown: UiModel['places'] | null = null;
  const placeRows = new Map<string, HTMLElement>();
  function paintPlaces(m: UiModel): void {
    if (m.places !== placesShown) {
      placesShown = m.places;
      placeList.textContent = '';
      placeRows.clear();
      for (const p of m.places) {
        const li = el('li');
        const b = button('ul-try ul-goto', '');
        const words = el('span', 'ul-goto-words');
        words.append(el('span', 'ul-try-title', p.name), el('span', 'ul-goto-line', p.line));
        b.append(words, el('span', 'ul-goto-far', p.lightYears < 0.001 ? 'home' : `${fig(p.lightYears, 3)} light years`));
        b.addEventListener('click', () => {
                actions.go(p.id);
          show('');
        });
        li.append(b);
        placeList.append(li);
        placeRows.set(p.id, b);
      }
    }
    if (!eventList.childElementCount) {
      const row = (title: string, line: string, more: string, does: () => void): void => {
        const li = el('li');
        const b = button('ul-try ul-goto', '');
        const words = el('span', 'ul-goto-words');
        words.append(el('span', 'ul-try-title', title), el('span', 'ul-goto-line', line));
        b.append(words);
        if (more) b.append(el('span', 'ul-goto-far', more));
        b.addEventListener('click', () => {
          show('');
          does();
        });
        li.append(b);
        eventList.append(li);
      };
      for (const f of FILMS) if (!('show' in f.of)) row(f.title, f.sub, 'film', () => actions.film(f.id));
      for (const e of ENDS) if (!filmOf(undefined, e.suns)) row(e.title, e.line, '', () => actions.starEnd(e.suns));
      for (const s of m.shows) { const f = filmOfShow(s.id); row(s.title, s.line, f ? 'film' : '', () => (f ? actions.film(f.id) : actions.openShow(s.id))); } // after its film, or when it is skipped, the event is there with its dials
    }
    eventsTitle.hidden = !m.shows.length;
    for (const [id, b] of placeRows) {
      const here = m.out ? id === 'galaxy' : id === m.placeId; b.classList.toggle('is-here', here);
      if (here) b.setAttribute('aria-current', 'true'); else b.removeAttribute('aria-current');
    }
  }
  /** The words of an experiment were written for the Sun: say them about the star of this place. */
  const there = (t: string): string => (!last || last.placeId === 'solar' ? t : t.replace(/([Tt])he Sun\b/g, (_, a: string) => a + last!.middle.slice(1)));
  const ANYWHERE = new Set(['hole', 'sun-gone', 'second-sun', 'swap-star', 'gravity-double', 'half-sun']);

  // the experiments: plain rows; what each one does is told in one place, under the list
  const secTry = section('Try something');
  const tryHead = el('div', 'ul-head');
  const tryTitle = button('ul-title ul-two', 'Try something');
  const goalsTitle = button('ul-title ul-two', 'Can you do it?');
  tryHead.append(tryTitle, goalsTitle, el('span', 'ul-gap'), closeBtn());
  const tryList = el('ul', 'ul-tries');
  const RULE = 'Each one only changes how things start. After that, gravity decides.';
  const about = el('p', 'ul-about', RULE);
  const tryRows = new Map<string, { li: HTMLElement; title: HTMLElement; b: HTMLButtonElement }>();
  {
    const li = el('li', 'ul-try-own');
    const b = button('ul-try', '');
    const arrow = el('span', 'ul-try-go');
    arrow.innerHTML = ICON.go;
    b.append(el('span', 'ul-try-title', 'Build your own system'), arrow);
    b.addEventListener('click', (e) => {
      openBuild();
      if (e.detail === 0) buildTitle.focus();
    });
    li.append(b);
    tryList.append(li);
  }
  {
    const li = el('li', 'ul-try-any');
    const b = button('ul-try', '');
    b.append(el('span', 'ul-try-title', 'Surprise me'));
    const had: string[] = [];
    b.addEventListener('click', () => {
      if (!last) return;
      const m = last, all: [string, () => void][] = [
        ...EXPERIMENTS.filter((x) => m.placeId === 'solar' || ANYWHERE.has(x.id)).map((x): [string, () => void] => [x.id, () => actions.run(x.id)]),
        ...m.shows.flatMap((s) => (s.presets?.length ? s.presets : [{ id: '', set: {} }]).map((q): [string, () => void] => [`${s.id} ${q.id}`, () => actions.openShow(s.id, q.set)])),
        ...m.places.filter((q) => q.id !== m.placeId).map((q): [string, () => void] => [q.id, () => actions.go(q.id)]),
      ].filter(([id]) => !had.includes(id));
      const [id, does] = all[Math.floor(Math.random() * all.length)];
      had.push(id);
      if (had.length > 20) had.shift();
      show('');
      does();
    });
    li.append(b);
    tryList.append(li);
  }
  {
    const li = el('li', 'ul-try-end');
    const b = button('ul-try', '');
    const arrow = el('span', 'ul-try-go');
    arrow.innerHTML = ICON.go;
    b.append(el('span', 'ul-try-title', 'Blow up a star'), arrow);
    b.addEventListener('click', (e) => {
      openEnd();
      if (e.detail === 0) paramTitle.focus();
    });
    li.append(b);
    tryList.append(li);
  }
  for (const x of EXPERIMENTS) {
    const li = el('li');
    const b = button('ul-try', '');
    const title = el('span', 'ul-try-title', x.title);
    b.append(title);
    tryRows.set(x.id, { li, title, b });
    if (x.needs?.length) {
      const arrow = el('span', 'ul-try-go');
      arrow.innerHTML = ICON.go;
      b.append(arrow);
    }
    const tell = (): void => void (about.textContent = there(x.line));
    const quiet = (): void => void (about.textContent = RULE);
    b.addEventListener('pointerenter', (e) => e.pointerType === 'mouse' && tell());
    b.addEventListener('pointerleave', quiet);
    b.addEventListener('focus', tell);
    b.addEventListener('blur', quiet);
    b.setAttribute('aria-description', x.line);
    const film = filmOf(x.id);
    b.addEventListener('click', (e) => {
      if (film && last?.placeId === 'solar') {
        actions.film(film.id);
        show('');
      } else if (x.needs?.length) {
        openParams(x);
        if (e.detail === 0) paramTitle.focus();
      } else {
        actions.run(x.id);
        show('');
      }
    });
    li.append(b);
    if (film && x.needs?.length) { // the film shows it one way; the dials are one step beside it
      const own = button('ul-try-own', 'Set it up yourself');
      own.addEventListener('click', () => openParams(x));
      li.classList.add('has-own');
      li.append(own);
      b.querySelector('.ul-try-go')?.remove();
      b.append(el('span', 'ul-goto-far', 'film'));
    }
    tryList.append(li);
  }
  const gravity = dial({
    name: 'Gravity everywhere', min: -1, max: 1, step: 0.01, mark: 0, snap: 0.03, stack: true,
    input: (v) => actions.setGravity(Number((10 ** v).toPrecision(3))),
  });
  gravity.el.classList.add('ul-gravity');
  const goalList = el('ul', 'ul-tries');
  const todayTry = button('ul-try', '');
  todayTry.append(el('span', 'ul-try-title', 'Today’s puzzle'), el('span', 'ul-goto-far', 'a new one every day'));
  todayTry.addEventListener('click', () => actions.puzzle.open());
  const goalsAbout = el('p', 'ul-about ul-about--goals', 'Something to bring about. Each one tells you its rules first, and shows one way if you are stuck.');
  const pickTry = (goals: boolean): void => {
    tryList.hidden = gravity.el.hidden = about.hidden = goals;
    goalList.hidden = goalsAbout.hidden = !goals;
    tryTitle.setAttribute('aria-pressed', String(!goals));
    goalsTitle.setAttribute('aria-pressed', String(goals));
    panel.scrollTop = 0;
  };
  tryTitle.addEventListener('click', () => pickTry(false));
  goalsTitle.addEventListener('click', () => pickTry(true));
  pickTry(false);
  let goalsShown = '';
  secTry.append(tryHead, tryList, gravity.el, about, goalList, goalsAbout);

  // one experiment's numbers
  const secParams = section('Set it up');
  const back = button('ul-back', '');
  back.innerHTML = `${ICON.back}<span>All experiments</span>`;
  back.addEventListener('click', (e) => {
    show('try');
    if (e.detail === 0) tryTitle.focus();
  });
  const paramHead = el('div', 'ul-head');
  const paramTitle = el('h2', 'ul-title');
  paramTitle.tabIndex = -1;
  paramHead.append(paramTitle, closeBtn());
  const paramLine = el('p', 'ul-line');
  const paramBody = el('div', 'ul-params');
  const meaning = el('p', 'ul-meaning');
  meaning.setAttribute('aria-live', 'polite');
  const go = button('ul-go', 'Start');
  const paramFoot = el('div', 'ul-foot');
  paramFoot.append(meaning, go);
  secParams.append(back, paramHead, paramLine, paramBody, paramFoot);
  let running: Experiment | null = null;
  let vals: Record<string, number | string> = {};
  go.addEventListener('click', () => {
    if (!running) {
      actions.setMass(Number(vals.mass));
      actions.watchEnd();
      show('');
      return;
    }
    actions.run(running.id, { ...vals });
    // the hole can be moved by hand afterwards: leave its dials open where there is room for them
    show(running.id === 'hole' && !small.matches ? 'body' : '');
  });

  /** Choose a star by its mass, read how it will end, and watch it. */
  function openEnd(): void {
    running = null;
    const need: Need = { id: 'mass', label: 'Mass of the star', kind: 'range', min: 0.5, max: 100, value: 15, unit: 'Suns', log: true, presets: [{ label: 'The Sun', value: 1 }, { label: 'Neutron star', value: 15 }, { label: 'Black hole', value: 30 }] };
    vals = {};
    paramTitle.textContent = 'Blow up a star';
    paramLine.textContent = 'A star of this mass takes the Sun’s place, close to its end. How it ends depends on its mass alone.';
    go.textContent = 'Watch this star';
    paramBody.textContent = '';
    const tell = (): void => {
      meaning.hidden = false;
      meaning.textContent = fateOf(makeTrack(Number(vals.mass)).death);
    };
    paramBody.append(...needRows('end', [need], vals, (t) => t, tell).els);
    tell();
    show('params');
  }

  function openParams(x: Experiment): void {
    running = x;
    vals = {};
    paramTitle.textContent = there(x.title);
    paramLine.textContent = there(x.line);
    go.textContent = x.id === 'hole' ? 'Drop it' : 'Start';
    paramBody.textContent = '';
    const tell = (): void => {
      const t = meaningOf(x, vals, last?.placeId === 'solar');
      meaning.textContent = t;
      meaning.hidden = !t;
    };
    paramBody.append(...needRows(x.id, x.needs ?? [], vals, there, tell).els);
    tell();
    show('params');
  }

  // ---- build your own: one body after another, each on its own path
  const secBuild = section('Build your own system');
  const buildBack = button('ul-back', '');
  buildBack.innerHTML = `${ICON.back}<span>All experiments</span>`;
  buildBack.addEventListener('click', () => show('try'));
  const buildHead = el('div', 'ul-head');
  const buildTitle = el('h2', 'ul-title', 'Build your own system');
  buildTitle.tabIndex = -1;
  buildHead.append(buildTitle, closeBtn());
  const clear = button('ul-stand', '');
  clear.addEventListener('click', () => actions.takeAway());
  const part: Record<string, number | string> = { made: 'world', around: '', stretch: 0 };
  const weights: Record<Made, number> = { world: EARTH, whitedwarf: 0.6, neutron: 1.4, hole: 10 };
  let away = 1.3; // AU from a star
  let up = 4e5; // km from a planet
  const partNow = (): Part => ({ made: part.made as Made, suns: weights[part.made as Made], au: part.around ? up / AU_KM : away, stretch: Number(part.stretch), ...(part.around ? { around: String(part.around) } : {}), name: nameIn.value });
  const madeRow = needRows('build', [{ id: 'made', label: 'What', kind: 'choice', value: 'world', options: [{ label: 'World or star', value: 'world' }, { label: 'White dwarf', value: 'whitedwarf' }, { label: 'Neutron star', value: 'neutron' }, { label: 'Black hole', value: 'hole' }] }], part, (t) => t, () => paintPart(true));
  const heavy = dial({ name: 'How heavy', min: 0, max: 1, step: 0.0025, stack: true, input: (v) => {
    const [a, b] = WEIGHTS[part.made as Made];
    weights[part.made as Made] = Number((a * (b / a) ** v).toPrecision(3));
    paintPart();
  } });
  const heavyPre = el('div', 'ul-presets');
  const pres = ([['Moon', 0.0123 * EARTH], ['Earth', EARTH], ['Neptune', 17.15 * EARTH], ['Jupiter', JUPITER], ['Sun', 1]] as [string, number][]).map(([label, m]) => {
    const b = button('ul-preset', label);
    b.addEventListener('click', () => { weights.world = m; paintPart(true); });
    heavyPre.append(b);
    return [m, b] as const;
  });
  const roundSlot = el('div', 'ul-param');
  const awayDial = dial({ name: 'Distance', min: 0, max: 1, step: 0.0025, stack: true, input: (v) => {
    if (part.around) up = Number((2000 * 5e4 ** v).toPrecision(3)); else away = Number((0.002 * 5e5 ** v).toPrecision(3));
    paintPart();
  } });
  const longDial = dial({ name: 'Path', min: 0, max: 0.95, step: 0.01, stack: true, input: (v) => { part.stretch = v; paintPart(); } });
  const nameLab = el('label', 'ul-name');
  const nameIn = el('input');
  nameIn.type = 'text';
  nameIn.maxLength = 24;
  nameIn.autocomplete = 'off';
  nameIn.spellcheck = false;
  nameIn.placeholder = 'if you like';
  nameLab.append(el('span', 'ul-dial-name', 'Name'), nameIn);
  const buildSays = el('p', 'ul-meaning');
  buildSays.setAttribute('aria-live', 'polite');
  const addBtn = button('ul-go', 'Add it');
  nameIn.addEventListener('keydown', (e) => { if (e.key === 'Enter') addBtn.click(); });
  const buildFoot = el('div', 'ul-foot');
  buildFoot.append(buildSays, addBtn);
  const buildBody = el('div', 'ul-params');
  const heavyRow = el('div', 'ul-param');
  heavyRow.append(heavy.el, heavyPre);
  buildBody.append(...madeRow.els, heavyRow, roundSlot, awayDial.el, longDial.el, nameLab);
  secBuild.classList.add('ul-build');
  secBuild.append(buildBack, buildHead, clear, buildBody, buildFoot);
  addBtn.addEventListener('click', () => {
    actions.addBody(partNow());
    nameIn.value = '';
    if (part.around) up = Math.min(1e8, up * 1.7); else away = Math.min(1000, away * 1.7); // the next one goes further out
    if (small.matches) return show(''); // on a phone the panel hides what was just added
    window.setTimeout(() => { if (view === 'build') { aroundRow(); paintPart(true); } }, 60); // what was added can have a moon of its own
  });
  /** What it can go round: the star in the middle, and the planet that is looked at. */
  function aroundRow(planet = last?.bodies.find((b) => b.id === last!.selected && b.alive && b.kind === 'planet')?.id): void {
    roundSlot.textContent = '';
    const p = last?.bodies.find((b) => b.id === (planet || part.around) && b.alive);
    if (part.around && !last?.bodies.some((b) => b.id === part.around && b.alive)) part.around = '';
    roundSlot.hidden = !p;
    if (!p) return void (part.around = '');
    if (part.around && part.around !== p.id) part.around = p.id;
    const mid = last!.middle;
    roundSlot.append(...needRows('build', [{ id: 'around', label: 'Goes round', kind: 'choice', value: '', options: [{ label: mid.charAt(0).toUpperCase() + mid.slice(1), value: '' }, { label: p.name, value: p.id }] }], part, (t) => t, () => paintPart(true)).els);
  }
  let saidAt = 0;
  function paintPart(all = false): void {
    const made = part.made as Made, m = weights[made], [a, b] = WEIGHTS[made];
    if (all) madeRow.set();
    heavy.set(Math.log(m / a) / Math.log(b / a), made === 'world' ? weigh(m) : plural(fig(m, 3), 'Sun'), all);
    heavyPre.hidden = made !== 'world';
    for (const [w, btn] of pres) btn.classList.toggle('is-on', Math.abs(w / m - 1) < 0.02);
    awayDial.set(part.around ? Math.log(up / 2000) / Math.log(5e4) : Math.log(away / 0.002) / Math.log(5e5), part.around ? `${fig(up, 3)} km` : `${fig(away, 3)} AU`, all);
    const e = Number(part.stretch);
    longDial.set(e, e < 0.005 ? 'a circle' : e < 0.25 ? 'almost a circle' : e < 0.6 ? 'an oval' : e < 0.85 ? 'long and thin' : 'like a comet’s', all);
    saidAt = performance.now();
    const f = actions.forecast(partNow());
    text(buildSays, f.text);
    addBtn.disabled = !!f.no;
  }
  function openBuild(round?: string): void {
    part.around = round ?? '';
    if (round) { part.made = 'world'; if (weights.world > 0.01 * EARTH) weights.world = 0.005 * EARTH; } else if (weights.world < 0.006 * EARTH) weights.world = EARTH;
    aroundRow(round);
    paintPart(true);
    show('build');
  }

  // ---- put it on the page
  const shade = el('div', 'ul-shade');
  // how large things are: a line of known length, and how long light needs for it
  const ruler = el('p', 'ul-ruler');
  const rulerLine = el('i');
  const rulerText = el('span');
  // what the many dots are, for as long as they are in the picture
  const dots = button('ul-dots', ''); let dotsAbout = '';
  dots.dataset.hit = '';
  dots.addEventListener('click', () => { opener = dots; openSources(dotsAbout); });
  ruler.append(dots, rulerText, rulerLine);
  let rulerPx = 0;
  function paintRuler(per: number, what: UiModel['dots']): void {
    ruler.hidden = !(per > 0);
    dots.hidden = !what;
    if (what) { text(dots, what.text); dotsAbout = what.about; }
    if (!(per > 0)) return;
    // 1, 2 or 5 times a power of ten: in AU where that is a number one can grasp, otherwise in km
    const want = 150 * per;
    const unit = want >= 6e4 ? LY : want >= 0.2 ? 1 : 1 / AU_KM;
    const ten = 10 ** Math.floor(Math.log10(want / unit));
    const n = want / unit / ten;
    const au = (n >= 5 ? 5 : n >= 2 ? 2 : 1) * ten * unit;
    const px = Math.round(au / per);
    if (px !== rulerPx) rulerLine.style.width = `${(rulerPx = px)}px`;
    text(rulerText, `${Math.abs(au - 1) < 1e-9 ? '1 AU, from Earth to the Sun' : unit === 1 && au < 6e4 ? `${fig(au, 3)} AU` : far(au)}. Light needs ${span(au / C)}.`);
  }

  root.append(shade, id, side, top, sayEl, log, ruler, panel, deck);

  const sections: Record<Exclude<View, ''>, HTMLElement> = { time: secTime, body: secBody, try: secTry, params: secParams, build: secBuild, places: secPlaces, show: secShow, sources: secSources, tour: secTour, goal: secGoal, today: secToday };
  function show(v: View): void {
    const was = view;
    view = v;
    panel.hidden = !v;
    for (const [k, s] of Object.entries(sections)) s.hidden = k !== v;
    root.classList.toggle('has-panel', !!v);
    root.classList.toggle('has-menu', v === 'places');
    const trying = v === 'try' || v === 'params' || v === 'build';
    tryBtn.setAttribute('aria-expanded', String(trying));
    tryTab.setAttribute('aria-expanded', String(trying));
    bodiesTab.setAttribute('aria-expanded', String(v === 'body'));
    rateTab.setAttribute('aria-expanded', String(v === 'time'));
    starTab.setAttribute('aria-expanded', String(v === 'time'));
    menuLit();
    for (const b of [dialsBtn, dialsTab]) b.setAttribute('aria-expanded', String(v === 'show'));
    if (v) panel.scrollTop = 0;
    if (v !== 'places') sounds.stop();
    if (!v && was && opener?.isConnected && panel.contains(document.activeElement)) opener.focus();
    if (!v) opener = null;
    if (v === 'body' && last) paintBody(last, true);
  }
  const toggle = (v: View, from: HTMLElement, focus?: HTMLElement) => (e: MouseEvent): void => {
    const open = v === 'try' ? view === 'try' || view === 'params' || view === 'build' : view === v;
    if (open) return show('');
    opener = from;
    show(v);
    if (e.detail === 0) focus?.focus();
  };
  tryBtn.addEventListener('click', toggle('try', tryBtn, tryTitle));
  tryTab.addEventListener('click', toggle('try', tryTab, tryTitle));
  bodiesTab.addEventListener('click', toggle('body', bodiesTab, bodyName));
  /** The same menu has two ways in: the places, and the shows. A press on the other one turns the page. */
  const menu = (from: HTMLElement, events: () => boolean) => (e: MouseEvent): void => {
    const want = events(), other = view === 'places' && (eventsOn !== want || listenOn);
    pick(want);
    if (other) show('');
    toggle('places', from, want ? eventsTitle : placesTitle)(e);
  };
  placeBtn.addEventListener('click', menu(placeBtn, () => !!last?.show));
  for (const b of [seeBtn, seeTab]) b.addEventListener('click', menu(b, () => true));
  dialsBtn.addEventListener('click', toggle('show', dialsBtn, showTitle));
  dialsTab.addEventListener('click', toggle('show', dialsTab, showTitle));
  rateTab.addEventListener('click', toggle('time', rateTab, speed.input));
  starTab.addEventListener('click', toggle('time', starTab, mass.input));
  again.addEventListener('click', () => {
    if (last?.show) {
      actions.seekShow(0); // the dials stay as they are
      actions.setPlaying(true);
      return;
    }
    if (last?.out) actions.go('solar');
    else if (last?.goal) actions.goal(last.goal.id);
    else if (last?.did) actions.run(last.did.id, last.did.set);
    else actions.reset();
  });
  const playPause = (): void => {
    if (last?.show && last.show.at >= 1) actions.seekShow(0);
    else if (last?.playing) return actions.setPlaying(false);
    actions.setPlaying(true);
  };
  play.addEventListener('click', playPause);

  // wide screen or phone: the same parts in other places
  function arrange(): void {
    const phone = small.matches;
    root.classList.toggle('is-phone', phone);
    if (phone) {
      secTime.append(speed.el, mass.el, fateLine, watchEnd);
      bodySlot.append(bodies);
    } else {
      row.insertBefore(speed.el, rateTab);
      row.append(mass.el);
      side.append(bodies);
      if (view === 'time') show('');
    }
    speed.el.classList.toggle('ul-dial--stack', phone);
    mass.el.classList.toggle('ul-dial--stack', phone);
  }
  small.addEventListener('change', arrange);
  arrange();
  const measure = (): void => root.style.setProperty('--deck', `${deck.offsetHeight}px`);
  new ResizeObserver(measure).observe(deck);
  new ResizeObserver(() => root.style.setProperty('--logh', `${log.offsetHeight}px`)).observe(log);
  measure();

  // keys: space plays, arrows move time, Escape closes
  const onKey = (e: KeyboardEvent): void => {
    if ((e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey && e.key.toLowerCase() === 'z' && !e.defaultPrevented && !(e.target as HTMLElement | null)?.closest?.('input, textarea')) { if (!last?.show && actions.undo()) e.preventDefault(); return; }
    if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.key === 'Escape' && view) {
      show(view === 'params' || view === 'build' ? 'try' : '');
      e.preventDefault();
      return;
    }
    if (e.key === 'Escape' && (last?.show || last?.standing)) return last.show ? actions.closeShow() : actions.standOn();
    const t = e.target as HTMLElement | null;
    if (e.key === ' ' && t?.tagName !== 'INPUT' && t?.getAttribute?.('role') === 'slider') { playPause(); e.preventDefault(); return; } // the bar at the bottom: a press gives it the focus
    if (t && t !== document.body && t.closest?.('input, button, select, textarea, a, [role="slider"], [contenteditable]')) return;
    if (e.key === ' ') playPause();
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') (last?.show ? line.step(e.key === 'ArrowLeft' ? -1 : 1, e.shiftKey) : !film.el.hidden ? film.step(e.key === 'ArrowLeft' ? -1 : 1, e.shiftKey) : ribbon.step(e.key === 'ArrowLeft' ? -1 : 1, e.shiftKey ? 'big' : 'small'));
    else return;
    e.preventDefault();
  };
  window.addEventListener('keydown', onKey);

  // ---------------------------------------------------------------- painting, only what changed
  const seen = new Map<Node, string>();
  const text = (n: HTMLElement, s: string): void => {
    if (seen.get(n) === s) return;
    seen.set(n, s);
    n.textContent = s;
  };

  let placeShown = '';
  let track: StarTrack | null = null;
  let fate = '';
  let playing = '';
  let rate = NaN;
  let rateReal = NaN;
  let rateAt = 0;
  let rateMax = NaN;
  let massShown = NaN;
  let gravityShown = NaN;
  let disturbed = false;

  type B = UiModel['bodies'][number];
  let bodyCopy: B[] = [];
  let bodyBtns = new Map<string, HTMLButtonElement>();
  let selected = '';
  let zoneBtn = button('', '');
  let beltBtn = button('', '');
  function paintBodies(m: UiModel): void {
    const bs = m.bodies;
    let same = bs.length === bodyCopy.length;
    for (let i = 0; same && i < bs.length; i++) {
      const a = bs[i];
      const b = bodyCopy[i];
      same = a.id === b.id && a.name === b.name && a.color === b.color && a.alive === b.alive && a.kind === b.kind;
    }
    if (!same) {
      const hadFocus = (document.activeElement as HTMLElement | null)?.dataset?.body;
      bodyCopy = bs.map((b) => ({ ...b }));
      bodyBtns = new Map();
      bodyList.textContent = '';
      const everything = el('li');
      const wide = button('ul-body ul-body--all', 'Whole system');
      wide.setAttribute('aria-label', 'See the whole system');
      wide.addEventListener('click', () => actions.select('all'));
      everything.append(wide);
      const life = el('li');
      zoneBtn = button('ul-body ul-body--all', 'Life zone');
      zoneBtn.title = 'Where water stays liquid';
      zoneBtn.addEventListener('click', () => actions.zone());
      life.append(zoneBtn);
      beltBtn = button('ul-body ul-body--all', 'Asteroids');
      beltBtn.addEventListener('click', () => actions.belt());
      bodyList.append(everything);
      if (bs.find((b) => b.kind !== 'moon')?.kind !== 'hole') bodyList.append(life);
      const rocks = el('li');
      rocks.append(beltBtn);
      bodyList.append(rocks);
      let planet = '';
      for (const b of bs) {
        const li = el('li');
        const btn = button(`ul-body${b.kind === 'moon' ? ' ul-body--moon' : ''}`, '');
        btn.dataset.body = b.id;
        if (b.kind !== 'moon') planet = b.id;
        btn.dataset.of = planet;
        const dot = el('i', 'ul-dot');
        dot.style.background = b.color;
        btn.append(dot, el('span', '', b.name));
        if (!b.alive) {
          btn.classList.add('is-gone');
          btn.setAttribute('aria-label', `${b.name}, gone`);
        }
        btn.addEventListener('click', (e) => {
          actions.select(b.id);
          if (!small.matches) {
            opener = btn;
            show('body');
            if (e.detail === 0) bodyName.focus();
          }
        });
        li.append(btn);
        bodyList.append(li);
        bodyBtns.set(b.id, btn);
      }
      selected = '';
      if (hadFocus) bodyBtns.get(hadFocus)?.focus();
      fade();
    }
    zoneBtn.classList.toggle('is-on', m.zone);
    zoneBtn.setAttribute('aria-pressed', String(m.zone));
    beltBtn.parentElement!.hidden = !m.belt;
    beltBtn.classList.toggle('is-on', !!m.belt?.told);
    if (m.selected !== selected) {
      bodyBtns.get(selected)?.classList.remove('is-on');
      bodyBtns.get(selected)?.removeAttribute('aria-current');
      selected = m.selected;
      const b = bodyBtns.get(selected);
      b?.classList.add('is-on');
      for (const q of bodyBtns.values()) q.classList.toggle('is-near', q.dataset.of === b?.dataset.of); // where the list is short, only these moons are in it
      b?.setAttribute('aria-current', 'true');
      if (small.matches) b?.scrollIntoView({ block: 'nearest', inline: 'center' });
    }
  }
  // a long list fades where there is more to scroll to
  function fade(): void {
    const more = bodies.scrollHeight - bodies.clientHeight;
    bodies.classList.toggle('has-below', more > 2 && bodies.scrollTop < more - 2);
    bodies.classList.toggle('has-above', more > 2 && bodies.scrollTop > 2);
  }
  bodies.addEventListener('scroll', fade, { passive: true });
  // the wheel zooms, also over the list, unless there is more list than fits
  let justPicked = false;
  bodies.addEventListener('click', () => (justPicked = true));
  bodies.addEventListener('pointerleave', () => (justPicked = false));
  bodies.addEventListener('wheel', (e) => {
    if (small.matches || (!justPicked && bodies.scrollHeight > bodies.clientHeight + 2)) return;
    e.preventDefault();
    document.getElementById('view')?.dispatchEvent(new WheelEvent('wheel', e));
  }, { passive: false });
  new ResizeObserver(fade).observe(bodies);

  let factCopy: Fact[] = [];
  let factEls: { value: HTMLElement; note: HTMLElement }[] = [];
  let shownBody = '';
  let shownKind: Kind | '' = '';
  function paintBody(m: UiModel, force = false): void {
    if (view !== 'body') return;
    const me = m.bodies.find((b) => b.id === m.selected);
    if (force || m.selected !== shownBody || (me?.kind ?? '') !== shownKind) {
      shownBody = m.selected;
      shownKind = me?.kind ?? '';
      text(bodyName, me?.name ?? '');
      bodyDot.style.background = me?.color ?? 'transparent';
      bigger.el.hidden = heavier.el.hidden = me?.kind === 'hole'; // a hole's size is its mass
      wide.el.hidden = me?.kind !== 'hole';
      change.hidden = !me || !me.alive;
      standBtn.hidden = !me?.alive || (me.kind !== 'planet' && me.kind !== 'moon');
      hearWhat = !me?.alive ? '' : me.kind === 'neutron' ? 'vela' : me.id === 'sun' && m.placeId === 'solar' && m.life && !m.disturbed && Math.abs(m.track.birth - 1) < 0.01 && m.state.phase === 'main' ? 'sun' : '';
      ringBtn.hidden = !hearWhat;
      text(ringBtn, me?.kind === 'neutron' ? 'Hear one like it' : 'Hear it ring');
      moonBtn.hidden = !me?.alive || me.kind !== 'planet';
      takeBtn.hidden = !me?.alive || m.bodies.filter((b) => b.alive).length < 2;
    }
    heavier.set(Math.log10(m.mult.m), asHeavy(m.mult.m));
    bigger.set(Math.log10(m.mult.r), asWide(m.mult.r));
    const w = m.where;
    further.el.hidden = byHand.hidden = !w;
    if (m.holeRadius) wide.set(Math.log10(m.holeRadius), fmtLength(m.holeRadius));
    if (w) {
      const one = w.moon ? 1e5 / AU_KM : 1;
      further.set(Math.log10(Math.max(1e-9, w.au / one)), w.au < 0.02 ? `${fig(w.au * AU_KM, 3)} km` : `${fig(w.au, 3)} AU`);
    }
    holding.hidden = !w?.held;
    [factCopy, factEls] = paintFacts(facts, m.facts, factCopy, factEls);
  }

  let logHeld = false; // somebody is reading further up
  log.addEventListener('scroll', () => (logHeld = log.scrollTop < log.scrollHeight - log.clientHeight - 6), { passive: true });
  let logLen = -1;
  let logLast = '';
  function paintLog(lines: UiModel['log']): void {
    const n = lines.length;
    const tail = lines.map((l) => `${l.when}\n${l.text}`).join('\n');
    if (n === logLen && tail === logLast) return;
    const grew = n > logLen && logLen >= 0;
    logLen = n;
    logLast = tail;
    log.textContent = '';
    const from = 0;
    for (let i = from; i < n; i++) {
      const li = el('li', `ul-log-${Math.min(3, n - 1 - i)}`);
      if (lines[i].when) li.append(el('span', 'ul-log-when', lines[i].when));
      li.append(el('span', 'ul-log-text', lines[i].text));
      if (grew && i === n - 1 && !calm.matches) li.classList.add('is-new');
      log.append(li);
    }
    if (!logHeld) log.scrollTop = log.scrollHeight;
  }

  function update(m: UiModel): void {
    last = m;
    text(placeName, m.show ? 'See it happen' : m.place);
    text(star, m.show?.title ?? m.title);
    text(clock, m.show?.clock ?? m.clock);
    text(nowEl, m.show?.now ?? (firstTime && m.untouched && !m.tour && m.title === m.star ? `${m.now} Drag the ribbon at the bottom to age it.` : m.now));
    if (!m.untouched || m.tour) been();
    paintShow(m);
    paintTour(m);
    paintGoal(m);
    paintToday(m);
    const goals = `${m.placeId} ${m.goals.map((g) => (g.done ? 1 : 0)).join('')}`;
    if (goals !== goalsShown) {
      goalsShown = goals;
      goalsTitle.hidden = m.placeId !== 'solar';
      if (goalsTitle.hidden) pickTry(false);
      goalList.textContent = '';
      const daily = el('li');
      daily.append(todayTry);
      goalList.append(daily);
      for (const g of m.goals) {
        const li = el('li');
        const b = button('ul-try', '');
        b.append(el('span', 'ul-try-title', g.title));
        if (g.done) b.append(el('span', 'ul-goto-far', 'done'));
        b.addEventListener('click', () => actions.goal(g.id));
        li.append(b);
        goalList.append(li);
      }
    }

    if (m.track !== track) {
      track = m.track;
      fate = fateOf(m.track.death);
      text(fateLine, fate);
    }
    root.classList.toggle('is-stand', !!m.standing && !m.show);
    root.classList.toggle('is-out', !!m.out && !m.show);
    if (m.placeId !== placeShown) {
      placeShown = m.placeId;
      paintPlaces(m);
      root.classList.toggle('no-life', !m.life);
      for (const x of EXPERIMENTS) {
        const r = tryRows.get(x.id)!;
        r.li.hidden = m.placeId !== 'solar' && !ANYWHERE.has(x.id);
        r.title.textContent = there(x.title);
        r.b.setAttribute('aria-description', there(x.line));
      }
    }
    // changing the star's mass is an experiment too, but while the hand is on that dial the ribbon must stay clear
    ribbon.update(m.track, m.age, m.disturbed && !m.own && !massHeld, fate, !!m.film && !m.film.first);
    if (m.disturbed !== disturbed) {
      disturbed = m.disturbed;
      root.classList.toggle('is-trying', disturbed);
    }

    const now = m.show && m.show.at >= 1 ? 'again' : m.playing ? 'pause' : 'play';
    if (now !== playing) {
      playing = now;
      play.innerHTML = ICON[now];
      play.setAttribute('aria-label', { again: 'Play it again', pause: 'Pause', play: 'Play' }[now]);
    }
    if (m.rateMax !== rateMax) {
      rateMax = m.rateMax;
      stops = STOPS.filter((s) => s <= rateMax * 1.0001);
      if (!stops.length) stops = [STOPS[0]];
      speed.input.max = String(stops.length - 1);
      rate = NaN;
    }
    // near a star's end time runs slower than the dial says: say what it really does, a few times a second
    const real = m.playing && m.rateNow < m.rate * 0.85 ? m.rateNow : m.rate;
    const at = performance.now();
    if (m.rate !== rate || (real !== rateReal && at - rateAt > 250)) {
      rate = m.rate;
      rateReal = real;
      rateAt = at;
      let near = 0;
      for (let i = 1; i < stops.length; i++) if (Math.abs(Math.log(stops[i] / real)) < Math.abs(Math.log(stops[near] / real))) near = i;
      const words = fmtRate(real);
      speed.set(near, words, true);
      text(rateTab, words);
    }
    if (m.mass !== massShown) {
      massShown = m.mass;
      mass.set(Math.log10(Math.max(0.1, m.mass)), fmtMass(m.mass));
    }
    if (m.gravity !== gravityShown) {
      gravityShown = m.gravity;
      gravity.set(Math.log10(m.gravity), gravityWords(m.gravity));
    }

    if (!m.show) {
      paintBodies(m);
      paintBody(m);
      if (view === 'build') {
        const others = m.bodies.filter((b) => b.alive).length > 1;
        clear.hidden = !others;
        text(clear, `Start with only ${m.middle}`);
        if (performance.now() - saidAt > 400 && !root.classList.contains('is-dialing')) paintPart(); // the world moves on, and so does what would come of it
      }
    }
    paintLog(m.show?.log ?? m.log);
    paintRuler(m.show ? 0 : m.perPixel, m.dots);
  }

  // ---------------------------------------------------------------- one line, then gone
  let sayTimer = 0;
  function say(line: string): void {
    window.clearTimeout(sayTimer);
    sayEl.textContent = line;
    sayEl.classList.remove('is-on');
    if (!line) return;
    void sayEl.offsetWidth; // start the fade again when two lines come close together
    sayEl.classList.add('is-on');
    sayTimer = window.setTimeout(() => sayEl.classList.remove('is-on'), Math.max(3800, line.length * 75));
  }

  function wantsPointer(e: Event): boolean {
    if (ribbon.held() || line.held() || film.held()) return true;
    const t = e.target;
    return t instanceof Element && root.contains(t) && !!t.closest('[data-hit]');
  }

  /** A world was touched in the picture: show its panel, where there is room for one and no other is being read. */
  const picked = (): void => { if (!small.matches && !last?.show && (view === '' || view === 'places' || view === 'try')) show('body'); };
  return { update, say, wantsPointer, picked, holding: () => line.held(), close: () => show('') };
}
