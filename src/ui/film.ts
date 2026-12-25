// The bar at the bottom while an experiment runs: a film of it. It grows as time runs. Every world is a line, as high as it is far from the middle,
// so that one sees at a glance who comes closer, who falls in and who leaves. Drag it back and the moment is there again.
import { span } from '../physics/facts';
import { onBar } from '../tape';
import type { FilmModel } from '../types';

export interface FilmBar { el: HTMLElement; update(m: FilmModel, selected: string, other: boolean): void; held(): boolean; step(dir: number, big: boolean): void }

const NAME = '500 13px', SMALL = '400 12px', AGE = '500 14px', BUTTON = '500 13px';
/** Seconds that the whole bar stands for: when it is full, it makes room. */
const room = (end: number): number => { let s = 30; while (end > s * 0.985) s *= 1.5; return s; };

export function makeFilm(on: { seek(at: number): void; hold(on: boolean): void; other(): void }): FilmBar {
  const make = <T extends HTMLElement = HTMLElement>(tag: string, cls: string, words = ''): T => { const e = document.createElement(tag) as T; e.className = cls; e.textContent = words; return e; };
  const el = make('div', 'ul-rb ul-film'); el.tabIndex = 0; el.dataset.hit = '';
  el.setAttribute('role', 'slider'); el.setAttribute('aria-label', 'The film of this experiment. Drag back, or use the arrow keys, to see a moment again.'); el.setAttribute('aria-valuemin', '0'); el.setAttribute('aria-valuemax', '1000');
  const head = make('div', 'ul-rb-head'), says = make('span', 'ul-rb-scale'), clock = make('span', 'ul-rb-age'), ends = make('span', 'ul-rb-fate');
  const back = make<HTMLButtonElement>('button', 'ul-watch', 'Back to now'), swap = make<HTMLButtonElement>('button', 'ul-watch ul-swap', 'The star’s life');
  for (const b of [back, swap]) { b.type = 'button'; b.addEventListener('pointerdown', (e) => e.stopPropagation()); b.addEventListener('keydown', (e) => e.stopPropagation()); }
  back.addEventListener('click', () => m && on.seek(m.tape.end)); swap.addEventListener('click', () => on.other()); ends.append(back, swap); head.append(says, ends, clock);
  const canvas = make<HTMLCanvasElement>('canvas', 'ul-rb-canvas'); canvas.setAttribute('aria-hidden', 'true');
  const foot = make('div', 'ul-rb-foot'); foot.setAttribute('aria-hidden', 'true');
  const hover = make('i', 'ul-rb-ghost'), ph = make('i', 'ul-rb-ph'); el.append(head, canvas, foot, hover, ph);
  const ctx = canvas.getContext('2d')!, sheet = document.createElement('canvas'), pen = sheet.getContext('2d')!, ruler = document.createElement('canvas').getContext('2d')!;
  const width = (t: string, font: string): number => { ruler.font = `${font} DINish, system-ui, sans-serif`; return Math.ceil(ruler.measureText(t.replace(/\d/g, '0')).width); };

  let W = 0, H = 0, dpr = 1, m: FilmModel | null = null, chosen = '', film: unknown = null, version = -1, key = '', scale = 30, held = false, finger = -1, left = 0, over = -1, spots: { x: number; w: number; f: number; e: HTMLElement }[] = [], lit: HTMLElement | null = null, saysW = 0, clockText = '', clockW = 0, endsW = 0, drawn = '';
  const redo = (): void => { key = ''; drawn = ''; clockText = ''; saysW = 0; if (m) update(m, chosen, !swap.hidden); };
  new ResizeObserver(() => { const w = canvas.clientWidth, h = canvas.clientHeight; if (w === W && h === H) return; W = w; H = h; dpr = Math.min(window.devicePixelRatio || 1, 2); for (const c of [canvas, sheet]) { c.width = Math.round(W * dpr); c.height = Math.round(H * dpr); } redo(); }).observe(canvas);
  void document.fonts.ready.then(redo);

  /** All lines, onto a sheet of their own: while the picture is in the past the sheet is laid down twice, faint and clear. */
  function draw(s: FilmModel): void {
    const T = s.tape, px = (T.step / scale) * W, lo = Math.log(s.bottom), hi = Math.log(s.top), foot0 = H - 1.5, y = (d: number): number => { const v = d > 0 ? (Math.log(d) - lo) / (hi - lo) : 0; return foot0 - Math.min(1, Math.max(0, v)) * (H - 5); };
    pen.setTransform(dpr, 0, 0, dpr, 0, 0); pen.clearRect(0, 0, W, H); const edge = (T.end / scale) * W;
    pen.fillStyle = 'rgba(255,255,255,0.055)'; for (const k of T.marks) pen.fillRect(Math.round((k.f / scale) * W), 0, 1, H);
    const rows = [...T.rows.values()].filter((r) => onBar(r, s.near, chosen)).sort((a, b) => Number(a.id === chosen) - Number(b.id === chosen));
    for (const r of rows) {
      const data = s.near ? r.near : r.far, middle = r.id === s.near || data[2 * r.to] === 0, mine = r.id === chosen, thick = mine ? 2.2 : middle ? 2 : 1.4, up: [number, number][] = [], down: [number, number][] = [];
      const skip = Math.max(1, Math.floor(0.7 / px)); // no more points than the bar has pixels
      for (let c = r.from; c <= r.to; c += skip) {
        let a = Infinity, b = -Infinity; for (let q = c; q < c + skip && q <= r.to; q++) { const v = data[2 * q], w = data[2 * q + 1]; if (v < a) a = v; if (w > b) b = w; }
        if (middle && !(b > 0)) a = b = 0; else if (!(b >= a)) continue;
        const x = Math.min(edge, c * px), top = y(b), low = y(a), fat = Math.max(0, thick - (low - top)) / 2; up.push([x, top - fat]); down.push([x, low + fat]);
      }
      if (!up.length) continue; const lost = r.to < T.columns - 2, x1 = lost ? Math.min(edge, (r.to + 1) * px) : edge; up.push([x1, up[up.length - 1][1]]); down.push([x1, down[down.length - 1][1]]);
      pen.beginPath(); for (const [a, b] of up) pen.lineTo(a, b); for (let i = down.length - 1; i >= 0; i--) pen.lineTo(...down[i]); pen.closePath();
      pen.fillStyle = r.color; pen.globalAlpha = mine ? 1 : 0.62; pen.fill();
      if (lost) { pen.beginPath(); pen.arc(x1, (up[up.length - 1][1] + down[down.length - 1][1]) / 2, 2.6, 0, 7); pen.fill(); } // here it ends
      pen.globalAlpha = 1;
    }
  }
  function lay(s: FilmModel): void {
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, canvas.width, canvas.height); const x = Math.round((s.tape.film / scale) * W * dpr);
    ctx.fillStyle = 'rgba(255,255,255,0.1)'; ctx.fillRect(0, canvas.height - Math.round(dpr), canvas.width, Math.round(dpr)); // as far as there is room
    if (!s.tape.past) return void ctx.drawImage(sheet, 0, 0);
    ctx.globalAlpha = 0.3; ctx.drawImage(sheet, 0, 0); ctx.globalAlpha = 1; if (x < 1) return; ctx.clearRect(0, 0, x, canvas.height); ctx.drawImage(sheet, 0, 0, x, canvas.height, 0, 0, x, canvas.height);
  }
  /** What happened, under the bar. Where there is no room for all names, the weightier one stays and says how many more there are. */
  function label(s: FilmModel): void {
    foot.textContent = ''; spots = []; lit = null; const all = [{ f: 0, t: 0, label: 'Start', weight: 0, own: false }, ...s.tape.marks], taken: { a: number; b: number; x: number; more: number; e: HTMLElement; label: string }[] = []; let tick = -9;
    const add = (tag: string, cls: string, words: string, x: number): HTMLElement => { const e = make(tag, cls, words); e.style.left = `${Math.round(x)}px`; foot.append(e); return e; };
    for (const k of all) { const x = (k.f / scale) * W; if (x - tick > 2) add('i', 'ul-rb-tick', '', (tick = x)); }
    for (const k of all.map((k, i) => ({ ...k, i })).sort((a, b) => b.weight - a.weight || b.i - a.i)) {
      const x = (k.f / scale) * W, when = k.f ? span(k.t) : '', w = Math.max(width(k.label, NAME) + (k.f ? 20 : 0), width(when, SMALL)), right = x + w > W, a = right ? Math.max(0, x - w) : x, b = a + w, hit = taken.find((t) => a < t.b + 14 && b > t.a - 14);
      if (hit) { if (k.weight && Math.abs(hit.x - x) < 70) hit.e.textContent = `${hit.label} +${++hit.more}`; continue; }
      const e = add('span', 'ul-rb-name', k.label, a); taken.push({ a, b, x, more: 0, e, label: k.label }); spots.push({ x: a, w, f: k.f, e }); if (when) add('span', 'ul-rb-when', when, a);
      if (right) { e.style.left = 'auto'; e.style.right = `${Math.round(W - x)}px`; const t = foot.lastElementChild as HTMLElement; if (t !== e) { t.style.left = 'auto'; t.style.right = e.style.right; } }
    }
  }
  function update(s: FilmModel, selected: string, other: boolean): void {
    if (film !== s.tape || s.tape.end < 0.2) { film = s.tape; scale = room(s.tape.end); } m = s; chosen = selected; swap.hidden = !other; if (!W || !H) return;
    const want = room(s.tape.end); if (!held && scale !== want) scale = Math.abs(want / scale - 1) < 0.004 ? want : scale * (want / scale) ** 0.14;
    const k = `${scale} ${selected} ${s.near} ${s.bottom} ${s.top}`;
    if (k !== key || version !== s.tape.version) { const names = `${scale} ${s.tape.marks.length} ${s.tape.marks.at(-1)?.f}`; draw(s); if (names !== drawn) { drawn = names; label(s); } key = k; version = s.tape.version; lay(s); } else if (s.tape.past || el.classList.contains('is-past')) lay(s);
    el.classList.toggle('is-past', s.tape.past);
    const x = (s.tape.film / scale) * W, words = span(s.t); ph.style.transform = `translate3d(${x.toFixed(1)}px,0,0)`;
    if (el.getAttribute('aria-valuetext') !== words) el.setAttribute('aria-valuetext', words);
    back.hidden = !s.tape.past; endsW = (back.hidden ? 0 : width(back.textContent!, BUTTON) + 14) + (swap.hidden ? 0 : width(swap.textContent!, BUTTON) + 14);
    // under the mouse stands the time of that place, otherwise the time of the picture; never on top of the buttons
    const spot = over < 0 ? '' : asked(s, over), show = spot || words, mid = over < 0 ? x : Math.min(over, (s.tape.end / scale) * W); if (show !== clockText) { clock.textContent = clockText = show; clockW = width(show, AGE); }
    const lx = Math.max(0, Math.min(W - clockW - (endsW ? endsW + 6 : 0), mid - clockW / 2)); clock.style.transform = `translate3d(${lx.toFixed(1)}px,0,0)`; if (over >= 0) hover.style.transform = `translate3d(${mid.toFixed(1)}px,0,0)`;
    const line = `Distance from ${s.from}${W > 560 ? '. Drag back to see a moment again.' : ''}`; if (says.textContent !== line || !saysW) { says.textContent = line; saysW = width(line, SMALL); }
    says.classList.toggle('is-off', lx < saysW + 16);
    el.setAttribute('aria-valuenow', String(Math.round((s.tape.film / Math.max(1e-9, s.tape.end)) * 1000)));
    let now: HTMLElement | null = null, f = -1; for (const q of spots) if (q.f <= s.tape.film + 1e-6 && q.f > f) { f = q.f; now = q.e; } if (now !== lit) { lit?.classList.remove('is-now'); now?.classList.add('is-now'); lit = now; }
  }

  // ---------------------------------------------------------------- hands
  const at = (e: PointerEvent): number => { const s = m!, f = ((e.clientX - left) / (W || 1)) * scale; return f > s.tape.end - (4 / W) * scale ? s.tape.end : Math.max(0, f); };
  el.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 || !m || held) return; left = canvas.getBoundingClientRect().left; const name = spots.find((q) => q.e === e.target); leave();
    if (name) { on.seek(Math.max(0, name.f - 1)); return; } // to just before it happens
    held = true; finger = e.pointerId; el.classList.add('is-held'); try { el.setPointerCapture(e.pointerId); } catch { /* a made-up event has no pointer to hold */ } on.hold(true); on.seek(at(e));
  });
  function leave(): void { over = -1; hover.classList.remove('is-on'); clock.classList.remove('is-asked'); }
  /** The time at a place on the bar, and what happened there. */
  function asked(s: FilmModel, px: number): string {
    const f = Math.min(s.tape.end, (px / (W || 1)) * scale), near = s.tape.marks.reduce<{ d: number; label: string }>((a, k) => { const d = Math.abs(k.f - f) * (W / scale); return d < a.d ? { d, label: k.label } : a; }, { d: 7, label: '' }).label;
    return `${span(s.tape.yearsAt(f))}${near ? `, ${near}` : ''}`;
  }
  el.addEventListener('pointermove', (e) => {
    if (held) { if (e.pointerId === finger) on.seek(at(e)); return; } if (e.pointerType !== 'mouse' || !m) return; if (ends.contains(e.target as Node)) return leave();
    left = canvas.getBoundingClientRect().left; over = Math.min(W, Math.max(0, e.clientX - left)); hover.classList.add('is-on'); clock.classList.add('is-asked'); update(m, chosen, !swap.hidden);
  });
  el.addEventListener('pointerleave', leave);
  const drop = (e: PointerEvent): void => { if (!held || e.pointerId !== finger) return; held = false; el.classList.remove('is-held'); on.hold(false); };
  for (const t of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) el.addEventListener(t, drop);
  const step = (dir: number, big: boolean): void => { if (m) on.seek(Math.min(m.tape.end, Math.max(0, m.tape.film + dir * scale * (big ? 1 / 30 : 1 / 200)))); };
  el.addEventListener('keydown', (e) => {
    const k = e.key; if (!m) return; const f = m.tape.film, all = [0, ...m.tape.marks.map((q) => Math.max(0, q.f - 1)), m.tape.end];
    if (k === 'ArrowLeft' || k === 'ArrowDown') step(-1, e.shiftKey); else if (k === 'ArrowRight' || k === 'ArrowUp') step(1, e.shiftKey); else if (k === 'Home') on.seek(0); else if (k === 'End') on.seek(m.tape.end);
    else if (k === 'PageUp') on.seek(all.find((q) => q > f + 0.05) ?? m.tape.end); else if (k === 'PageDown') on.seek(all.findLast((q) => q < f - 0.3) ?? 0); else return; e.preventDefault();
  });
  return { el, update, held: () => held, step };
}
