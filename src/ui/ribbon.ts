// The ribbon: one star's whole life as a strip. Thickness is the star's size at that age, colour is its true colour.
// Time is stretched so that every stage can be seen and grabbed; the true ages are printed at the borders.
import { span } from '../physics/facts.ts';
import type { Phase, Stage, StarTrack } from '../types';
import { starColor } from '../physics/star.ts';

const clamp01 = (x: number): number => (x < 0 ? 0 : x > 1 ? 1 : x);

// ---------------------------------------------------------------- colour
/** The true colour of a glowing body at T kelvin, as three numbers for the screen (0 to 255). */
export function rgbOf(T: number): [number, number, number] {
  const enc = (v: number): number => Math.round(255 * (v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055));
  const [r, g, b] = starColor(T); // linear light
  return [enc(r), enc(g), enc(b)];
}

// ---------------------------------------------------------------- words
const group = (n: number): string => Math.round(n).toLocaleString('en-US');
/** A number to so many figures, zeros kept so that it does not jump about: 4.57, 10.0, 940, 12,400. */
const sigs = (x: number, sig: number): string => {
  const v = Number(x.toPrecision(sig));
  return v >= 1000 ? group(v) : v.toFixed(Math.max(0, sig - 1 - Math.floor(Math.log10(v))));
};

/** An age in plain words: "5 hours", "13 days", "4.57 billion years". */
export function fmtAge(years: number, sig = 3): string {
  if (!(years > 0)) return '0 years';
  const days = years * 365.25;
  if (days < 2) {
    const h = Math.max(1, Math.round(days * 24));
    return h === 1 ? '1 hour' : `${h} hours`;
  }
  if (years < 2) return `${Math.round(days)} days`;
  if (years < 1e6) return `${sigs(years, sig)} years`;
  if (years < 1e9) return `${sigs(years / 1e6, sig)} million years`;
  if (years < 1e12) return `${sigs(years / 1e9, sig)} billion years`;
  return `${sigs(years / 1e12, sig)} trillion years`;
}

// ---------------------------------------------------------------- stretched time
export interface Part { stage: Stage; u0: number; u1: number; t0: number; t1: number; log: boolean }
export interface RibbonMap {
  end: number; // years at the right edge
  parts: Part[];
  u(age: number): number; // 0 to 1 along the ribbon
  age(u: number): number;
  index(age: number): number; // which part
}

const AFTER: Phase[] = ['whitedwarf', 'neutron', 'hole', 'gone'];
/** Years. The remnant's part runs on log time from here: hours after an explosion, centuries after a gentle end. */
const tauOf = (how: string | undefined): number => (how === 'supernova' ? 0.002 : how === 'failed' ? 0.01 : how === 'planetary' ? 300 : 1e6);

function niceUp(x: number): number {
  const p = 10 ** Math.floor(Math.log10(x));
  const f = x / p;
  return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 5 ? 5 : 10) * p;
}

/** Where each age sits on the ribbon. Every stage gets a fair least width; the rest goes by how long it lasts
 *  (softly, by the fifth root), and the remnant gets a fixed fifth because it lasts for ever. */
export function mapTrack(track: StarTrack): RibbonMap {
  const stages = track.stages;
  const lastFrom = stages.length ? stages[stages.length - 1].from : 0;
  const died = track.death?.age;
  const life = Number.isFinite(died) && died > 0 ? died : lastFrom > 0 ? lastFrom : 1e10;
  const end = Math.min(1e15, Math.max(5e11, niceUp(life * 4)));

  const raw = stages
    .filter((s) => s.from < end && s.to > s.from)
    .map((s) => ({ stage: s, t0: Math.max(0, s.from), t1: Math.min(s.to, end) }));
  if (!raw.length) raw.push({ stage: { phase: 'main', from: 0, to: end, label: '' }, t0: 0, t1: end });
  raw[raw.length - 1].t1 = end;

  const n = raw.length;
  const tail = n > 1 && AFTER.includes(raw[n - 1].stage.phase);
  const TAU = tauOf(track.death?.how);
  const tailShare = tail ? (raw[n - 1].stage.phase === 'gone' ? 0.1 : TAU < 1e6 ? 0.27 : 0.2) : 0;
  const living = tail ? n - 1 : n;
  const least = Math.min(0.075, ((1 - tailShare) / living) * 0.6);
  const w = raw.map((p, i) => (tail && i === n - 1 ? 0 : (p.t1 - p.t0) ** 0.2));
  const sum = w.reduce((a, b) => a + b, 0) || 1;
  const free = 1 - tailShare - least * living;

  const parts: Part[] = [];
  let u = 0;
  raw.forEach((p, i) => {
    const isTail = tail && i === n - 1;
    const share = isTail ? tailShare : least + (free * w[i]) / sum;
    const u1 = i === n - 1 ? 1 : u + share;
    parts.push({ stage: p.stage, u0: u, u1, t0: p.t0, t1: p.t1, log: isTail });
    u = u1;
  });

  const index = (age: number): number => {
    for (let i = 0; i < parts.length; i++) if (age < parts[i].t1) return i;
    return parts.length - 1;
  };
  return {
    end,
    parts,
    index,
    u(age) {
      const a = age < 0 ? 0 : age > end ? end : age;
      const p = parts[index(a)];
      const span = p.t1 - p.t0;
      const f = p.log ? Math.log1p((a - p.t0) / TAU) / Math.log1p(span / TAU) : (a - p.t0) / span;
      return p.u0 + clamp01(f) * (p.u1 - p.u0);
    },
    age(uu) {
      const v = clamp01(uu);
      let p = parts[parts.length - 1];
      for (const q of parts) if (v < q.u1) { p = q; break; }
      const f = clamp01((v - p.u0) / (p.u1 - p.u0));
      const span = p.t1 - p.t0;
      return p.log ? p.t0 + TAU * Math.expm1(f * Math.log1p(span / TAU)) : p.t0 + f * span;
    },
  };
}

// ---------------------------------------------------------------- thickness
const R_THREAD = 0.7; // solar radii: below this the ribbon is a thread
const R_FULL = 2000; // solar radii: the full height of the strip
const LOG_FULL = Math.log10(R_FULL / R_THREAD);

/** Thickness in pixels of a star of R solar radii on a strip H pixels high. A log scale with a floor: a thread of
 *  1.2 to 2 px for anything smaller than 0.7 Suns (1.2 px at 10 km), then 2 px to the full height from 0.7 to 2000 Suns. */
export function thickness(R: number, H: number): number {
  if (!(R > 0)) return 0;
  if (R <= R_THREAD) return 1.2 + 0.8 * clamp01((Math.log10(R) + 5) / (Math.log10(R_THREAD) + 5));
  return 2 + (H - 2) * clamp01(Math.log10(R / R_THREAD) / LOG_FULL);
}

// ---------------------------------------------------------------- the strip itself
export interface RibbonEvents {
  age(years: number): void; // the pointer or the keys moved time
  hold(on: boolean): void; // a drag began or ended
  end(): void; // show how the star ends
  other(): void; // the film of the experiment instead
}

export interface Ribbon {
  el: HTMLElement;
  update(track: StarTrack, age: number, disturbed: boolean, fate: string, other?: boolean): void;
  held(): boolean;
  /** Move time by keys: dir -1 or 1; big for ten times the step; to 'edge' for the stage border, 'end' for the ends. */
  step(dir: number, how?: 'small' | 'big' | 'edge' | 'end'): void;
}

const NAME_FONT = "500 13px DINish, system-ui, sans-serif";
const AGE_FONT = "400 12px DINish, system-ui, sans-serif";

export function makeRibbon(on: RibbonEvents): Ribbon {
  const el = document.createElement('div');
  el.className = 'ul-rb';
  el.tabIndex = 0;
  el.setAttribute('role', 'slider');
  el.setAttribute('aria-label', "The star's life. Drag, or use the arrow keys, to move time.");
  el.setAttribute('aria-valuemin', '0');
  el.setAttribute('aria-valuemax', '1000');
  el.dataset.hit = '';

  const head = document.createElement('div');
  head.className = 'ul-rb-head';
  const ageLabel = document.createElement('span');
  ageLabel.className = 'ul-rb-age';
  const note = document.createElement('span');
  note.className = 'ul-rb-note';
  const noteA = document.createElement('span');
  noteA.className = 'ul-rb-note-a';
  noteA.textContent = 'An experiment is running. ';
  const noteB = document.createElement('span');
  const DRAG = 'Drag here to start fresh at that age.';
  noteB.textContent = DRAG;
  note.append(noteA, noteB);
  const fateEl = document.createElement('span');
  fateEl.className = 'ul-rb-fate';
  const fateText = document.createElement('span');
  const watch = document.createElement('button');
  watch.type = 'button';
  watch.className = 'ul-watch';
  watch.textContent = 'Watch it happen';
  watch.addEventListener('pointerdown', (e) => e.stopPropagation());
  watch.addEventListener('keydown', (e) => e.stopPropagation());
  watch.addEventListener('click', () => on.end());
  const swap = document.createElement('button'); // to the film of the experiment, where only the star was changed
  swap.type = 'button';
  swap.className = 'ul-watch ul-swap';
  swap.textContent = 'The experiment';
  swap.hidden = true;
  swap.addEventListener('pointerdown', (e) => e.stopPropagation());
  swap.addEventListener('keydown', (e) => e.stopPropagation());
  swap.addEventListener('click', () => on.other());
  fateEl.append(fateText, watch, swap);
  const scale = document.createElement('span'); // short stages are drawn wide enough to be seen
  scale.className = 'ul-rb-scale';
  scale.textContent = 'Not to scale';
  head.append(scale, note, fateEl, ageLabel);

  const canvas = document.createElement('canvas');
  canvas.className = 'ul-rb-canvas';
  canvas.setAttribute('aria-hidden', 'true');
  const foot = document.createElement('div');
  foot.className = 'ul-rb-foot';
  foot.setAttribute('aria-hidden', 'true');
  const head2 = document.createElement('i');
  head2.className = 'ul-rb-ph';
  const ghost = document.createElement('i');
  ghost.className = 'ul-rb-ghost';
  el.append(head, canvas, foot, ghost, head2);

  const ctx = canvas.getContext('2d')!;
  const ruler = document.createElement('canvas').getContext('2d')!;
  // on the page every digit is as wide as a 0 (tabular numbers); the ruler is told so
  const width = (text: string, font: string): number => {
    ruler.font = font;
    return Math.ceil(ruler.measureText(text.replace(/\d/g, '0')).width);
  };

  let W = 0;
  let H = 0;
  let track: StarTrack | null = null;
  let map: RibbonMap | null = null;
  let age = NaN;
  let disturbed = false;
  let fate = '';
  let stale = true; // picture and labels must be made again
  let part = -1;
  let ageText = '';
  let ageW = 0;
  let nameEls: (HTMLElement | null)[] = [];
  let shown: boolean[] = [];
  let held = false;
  let left = 0;
  let hoverU = -1;

  new ResizeObserver(() => {
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    if (w !== W || h !== H) {
      W = w;
      H = h;
      stale = true;
      if (track) update(track, age, disturbed, fate, !swap.hidden);
    }
  }).observe(canvas);
  // the labels are measured before they are placed, so they are placed again once the typeface is really there
  const FONTS = [NAME_FONT, AGE_FONT, '500 14px DINish', '400 13px DINish'];
  void Promise.all(FONTS.map((f) => document.fonts.load(f))).then(() => {
    stale = true;
    ageText = '';
    if (track) update(track, age, disturbed, fate, !swap.hidden);
  });

  // ------------------------------------------------------------ drawing
  function draw(): void {
    if (!track || !map || W < 2 || H < 2) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const cw = Math.round(W * dpr);
    const ch = Math.round(H * dpr);
    if (canvas.width !== cw || canvas.height !== ch) {
      canvas.width = cw;
      canvas.height = ch;
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    const mid = H / 2;

    // sample the life: every 2 px, and tight on both sides of each border so that a snap stays a snap
    const us: number[] = [];
    for (let x = 0; x <= W; x += 2) us.push(x / W);
    if (us[us.length - 1] < 1) us.push(1);
    for (const p of map.parts) us.push(Math.max(0, p.u0 + 1e-7), Math.min(1, p.u1 - 1e-7));
    us.sort((a, b) => a - b);

    const xs: number[] = [];
    const hs: number[] = [];
    const cs: string[] = [];
    const holes: [number, number][] = [];
    for (const u of us) {
      const s = track.at(map.age(u));
      const x = u * W;
      let h = thickness(s.R, H);
      let css = 'rgba(0,0,0,0)';
      if (s.phase === 'hole') {
        h = 0;
        const last = holes[holes.length - 1];
        if (last && x - last[1] <= 2.5) last[1] = x;
        else holes.push([x, x]);
      } else if (s.phase === 'gone') {
        h = 0;
      } else {
        const [r, g, b] = rgbOf(s.T);
        // a remnant fades as it cools; the living star is always at full strength
        const a = AFTER.includes(s.phase) ? 0.1 + 0.9 * clamp01((s.T - 1200) / 3300) ** 1.5 : 1;
        css = `rgba(${r},${g},${b},${a.toFixed(3)})`;
      }
      xs.push(x);
      hs.push(h);
      cs.push(css);
    }

    // stage borders, very faint, behind the star
    ctx.fillStyle = 'rgba(255,255,255,0.07)';
    for (const p of map.parts.slice(1)) ctx.fillRect(Math.round(p.u0 * W), 0, 1, H);

    // the star
    const paint = ctx.createLinearGradient(0, 0, W, 0);
    for (let i = 0; i < xs.length; i++) paint.addColorStop(clamp01(xs[i] / W), cs[i]);
    ctx.beginPath();
    ctx.moveTo(xs[0], mid - hs[0] / 2);
    for (let i = 1; i < xs.length; i++) ctx.lineTo(xs[i], mid - hs[i] / 2);
    for (let i = xs.length - 1; i >= 0; i--) ctx.lineTo(xs[i], mid + hs[i] / 2);
    ctx.closePath();
    ctx.fillStyle = paint;
    ctx.fill();

    // a black hole: a hollow thread
    for (const [a, b] of holes) {
      ctx.fillStyle = 'rgba(255,255,255,0.3)';
      ctx.fillRect(a, mid - 2, b - a, 1);
      ctx.fillRect(a, mid + 1, b - a, 1);
    }

    // the end
    const d = track.death;
    if (d && Number.isFinite(d.age) && d.age < map.end) {
      const x = map.u(d.age) * W;
      const before = thickness(d.before.R, H);
      if (d.how === 'supernova') {
        // what is thrown out: a soft half-round haze to the right of the moment, no outline
        ctx.save();
        ctx.beginPath();
        ctx.rect(x, 0, W - x, H);
        ctx.clip();
        ctx.translate(x, mid);
        ctx.scale(1.7, 1);
        const out = ctx.createRadialGradient(0, 0, 0, 0, 0, H / 2);
        out.addColorStop(0, 'rgba(214,226,255,0.5)');
        out.addColorStop(0.3, 'rgba(214,226,255,0.24)');
        out.addColorStop(0.7, 'rgba(214,226,255,0.07)');
        out.addColorStop(1, 'rgba(214,226,255,0)');
        ctx.fillStyle = out;
        ctx.beginPath();
        ctx.arc(0, 0, H / 2, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
        // the flash itself: a thin bright lens, as tall as the strip
        ctx.save();
        ctx.translate(x, mid);
        ctx.scale(0.1, 1);
        const flash = ctx.createRadialGradient(0, 0, 0, 0, 0, H / 2);
        flash.addColorStop(0, 'rgba(255,255,255,1)');
        flash.addColorStop(0.4, 'rgba(232,240,255,0.8)');
        flash.addColorStop(1, 'rgba(200,216,255,0)');
        ctx.fillStyle = flash;
        ctx.beginPath();
        ctx.arc(0, 0, H / 2, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      } else if (d.how === 'planetary') {
        // the outer layers drift away: a fan from the giant's last full size, thinning to nothing. Four fans of
        // slightly different spread, laid over each other, give it a soft edge.
        let k = 0;
        for (let i = 0; i < xs.length && xs[i] <= x; i++) if (xs[i] > x - 40 && hs[i] >= hs[k]) k = i;
        const from = Math.max(before, hs[k]);
        const len = Math.min(H * 1.1, (1 - map.u(d.age)) * W * 0.6);
        const tint = cs[k].replace(/[\d.]+\)$/, '');
        const out = ctx.createLinearGradient(x, 0, x + len, 0);
        out.addColorStop(0, `${tint}0.075)`);
        out.addColorStop(0.5, `${tint}0.025)`);
        out.addColorStop(1, `${tint}0)`);
        ctx.fillStyle = out;
        for (const spread of [0.5, 0.38, 0.26, 0.14]) {
          const reach = (H - from) * spread;
          ctx.beginPath();
          ctx.moveTo(x, mid - from / 2);
          ctx.quadraticCurveTo(x + len * 0.5, mid - from / 2 - reach, x + len, mid - from / 2 - reach);
          ctx.lineTo(x + len, mid + from / 2 + reach);
          ctx.quadraticCurveTo(x + len * 0.5, mid + from / 2 + reach, x, mid + from / 2);
          ctx.closePath();
          ctx.fill();
        }
      }
    }
  }

  // ------------------------------------------------------------ names and ages under the strip
  function label(): void {
    if (!map) return;
    foot.textContent = '';
    nameEls = [];
    shown = [];
    const parts = map.parts;
    const taken: [number, number][] = [];
    const free = (a: number, b: number): boolean => taken.every(([c, d]) => b + 10 < c || a > d + 10);

    // ticks
    for (const p of parts) {
      const t = document.createElement('i');
      t.className = 'ul-rb-tick';
      t.style.left = `${Math.round(p.u0 * W)}px`;
      foot.append(t);
    }
    const endTick = document.createElement('i');
    endTick.className = 'ul-rb-tick';
    endTick.style.left = `${W - 1}px`;
    foot.append(endTick);

    // names: the widest stages choose first, a name that would run into another is left out
    const order = parts.map((_, i) => i).sort((a, b) => parts[b].u1 - parts[b].u0 - (parts[a].u1 - parts[a].u0));
    const nameAt: (number | null)[] = parts.map(() => null);
    for (const i of order) {
      const text = parts[i].stage.label;
      if (!text) continue;
      const w = width(text, NAME_FONT);
      let x = parts[i].u0 * W;
      if (x + w > W) x = W - w;
      if (x < parts[i].u0 * W - 24 || !free(x, x + w)) continue;
      taken.push([x, x + w]);
      nameAt[i] = x;
    }
    parts.forEach((p, i) => {
      const x = nameAt[i];
      shown[i] = x !== null;
      if (x === null) return void nameEls.push(null);
      const s = document.createElement('span');
      s.className = 'ul-rb-name';
      s.textContent = p.stage.label;
      s.style.left = `${Math.round(x)}px`;
      foot.append(s);
      nameEls.push(s);
    });

    // ages at the borders, with as many digits as it takes to tell neighbours apart
    const ages = parts.map((p) => p.t0);
    const texts = ages.map((a, i) => {
      if (i === 0) return 'Birth';
      for (let sig = 3; sig < 7; sig++) {
        const t = fmtAge(a, sig);
        if (t !== fmtAge(ages[i - 1], sig) && (i + 1 >= ages.length || t !== fmtAge(ages[i + 1], sig))) return t;
      }
      return fmtAge(a, 6);
    });
    const spots: [number, number][] = [];
    const ok = (a: number, b: number): boolean => spots.every(([c, d]) => b + 12 < c || a > d + 12);
    const put = (text: string, x: number): void => {
      const s = document.createElement('span');
      s.className = 'ul-rb-when';
      s.textContent = text;
      s.style.left = `${Math.round(x)}px`;
      foot.append(s);
    };
    const endText = `until ${fmtAge(map.end, 3).replace(/\.0+ /, ' ')}`;
    const endW = width(endText, AGE_FONT);
    spots.push([W - endW, W]);
    put(endText, W - endW);
    const dead = parts.findIndex((p) => AFTER.includes(p.stage.phase));
    const turn = [0, ...(dead > 0 ? [dead] : []), ...order.filter((i) => i !== 0 && i !== dead)];
    for (const i of turn) {
      const x = parts[i].u0 * W;
      const w = width(texts[i], AGE_FONT);
      if (x + w > W || !ok(x, x + w)) continue;
      spots.push([x, x + w]);
      put(texts[i], x);
    }
  }

  // ------------------------------------------------------------ the playhead
  function place(): void {
    if (!map || !W) return;
    const u = map.u(age);
    const x = u * W;
    const at = `translate3d(${x.toFixed(1)}px,0,0)`;
    if (at !== shownAt) head2.style.transform = shownAt = at; // written only when it moved by a tenth of a pixel
    const i = map.index(age);
    if (i !== part) {
      nameEls[part]?.classList.remove('is-now');
      nameEls[i]?.classList.add('is-now');
      part = i;
    }
    const name = map.parts[i].stage.label;
    // soon after the end the age no longer changes to the eye: count from the end instead
    const past = track && map.parts[i].log ? age - track.death.age : -1;
    const when = past >= 0 && past < 1e6 ? `${span(past)} after the end` : fmtAge(age, track && Math.abs(age / track.death.age - 1) < 0.02 ? 5 : 3);
    const text = shown[i] || !name ? when : `${when}, ${name.toLowerCase()}`;
    if (text !== ageText) {
      ageText = text;
      ageLabel.textContent = text;
      ageW = width(text, "500 14px DINish, system-ui, sans-serif");
      el.setAttribute('aria-valuetext', name ? `${when}, ${name}` : when);
    }
    const now = String(Math.round(u * 1000));
    if (now !== shownNow) el.setAttribute('aria-valuenow', (shownNow = now));
    const lx = Math.max(0, Math.min(W - ageW, x - ageW / 2));
    const lat = `translate3d(${lx.toFixed(1)}px,0,0)`;
    if (lat !== shownLabelAt) ageLabel.style.transform = shownLabelAt = lat;
    // the line about the star's end gives way when the age comes near it
    const off = lx + ageW > W - fateW - 24;
    if (off !== fateOff) fateEl.classList.toggle('is-off', (fateOff = off));
    const under = lx + ageW > W - 130 - (swap.hidden ? 0 : 110); // and the button only when it would be covered
    if (under !== watchOff) fateEl.classList.toggle('is-under', (watchOff = under));
    const first = lx < 90;
    if (first !== scaleOff) scale.classList.toggle('is-off', (scaleOff = first));
  }
  let fateW = 0;
  let fateOff = false;
  let watchOff = false;
  let scaleOff = false;
  let shownAt = '';
  let shownLabelAt = '';
  let shownNow = '';

  function update(t: StarTrack, a: number, dist: boolean, f: string, other = false): void {
    const fresh = t !== track || stale || other === swap.hidden;
    swap.hidden = !other;
    if (fresh) {
      track = t;
      map = mapTrack(t);
      stale = false;
      part = -1;
      shownAt = '';
      draw();
      label();
    }
    if (f !== fate || fresh) {
      fate = f;
      fateText.textContent = f;
      fateW = width(f, "400 13px DINish, system-ui, sans-serif") + (other ? 230 : 120);
    }
    if (dist !== disturbed) {
      disturbed = dist;
      el.classList.toggle('is-history', dist);
      if (!dist) ghost.classList.remove('is-on');
    }
    if (fresh || a !== age) {
      age = a;
      place();
    }
  }

  // ------------------------------------------------------------ hands
  /** The first and last two pixels are the very ends. */
  const uAt = (e: PointerEvent): number => {
    const x = e.clientX - left;
    return x < 2 ? 0 : x > W - 3 ? 1 : clamp01(x / (W || 1));
  };
  el.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 || !map || held) return; // a second finger changes nothing
    left = canvas.getBoundingClientRect().left;
    held = true;
    el.classList.add('is-held');
    try { el.setPointerCapture(e.pointerId); } catch { /* a made-up event has no pointer to hold */ }
    on.hold(true);
    on.age(map.age(uAt(e)));
  });
  el.addEventListener('pointermove', (e) => {
    if (!map) return;
    if (held) return void on.age(map.age(uAt(e)));
    if (disturbed && e.pointerType === 'mouse') {
      left = canvas.getBoundingClientRect().left;
      const u = uAt(e);
      if (u !== hoverU) {
        hoverU = u;
        ghost.style.transform = `translate3d(${(u * W).toFixed(1)}px,0,0)`;
        ghost.classList.add('is-on');
        noteA.hidden = true;
        noteB.textContent = `Press here to start fresh at ${fmtAge(map.age(u))}.`;
      }
    }
  });
  const drop = (): void => {
    if (!held) return;
    held = false;
    el.classList.remove('is-held');
    on.hold(false);
  };
  el.addEventListener('pointerup', drop);
  el.addEventListener('pointercancel', drop);
  el.addEventListener('lostpointercapture', drop);
  el.addEventListener('pointerleave', () => {
    hoverU = -1;
    ghost.classList.remove('is-on');
    noteA.hidden = false;
    noteB.textContent = DRAG;
  });

  function step(dir: number, how: 'small' | 'big' | 'edge' | 'end' = 'small'): void {
    if (!map) return;
    const u = map.u(age);
    let to = u + dir * (how === 'big' ? 1 / 30 : 1 / 300);
    if (how === 'end') to = dir < 0 ? 0 : 1;
    if (how === 'edge') {
      const edges = [0, ...map.parts.map((p) => p.u1)];
      to = dir > 0 ? (edges.find((v) => v > u + 1e-6) ?? 1) : ([...edges].reverse().find((v) => v < u - 1e-6) ?? 0);
    }
    on.age(map.age(clamp01(to)));
  }
  el.addEventListener('keydown', (e) => {
    const k = e.key;
    const dir = k === 'ArrowLeft' || k === 'ArrowDown' || k === 'PageDown' || k === 'Home' ? -1 : 1;
    if (k === 'ArrowLeft' || k === 'ArrowRight' || k === 'ArrowUp' || k === 'ArrowDown') step(dir, e.shiftKey ? 'big' : 'small');
    else if (k === 'PageUp' || k === 'PageDown') step(dir, 'edge');
    else if (k === 'Home' || k === 'End') step(dir, 'end');
    else return;
    e.preventDefault();
  });

  return { el, update, held: () => held, step };
}
