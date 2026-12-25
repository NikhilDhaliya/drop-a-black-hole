// The timeline of a show, in the place where a star's life is otherwise. It looks and moves like the ribbon.
import type { ShowModel } from '../types';

export interface Timeline { el: HTMLElement; update(m: ShowModel): void; held(): boolean; step(dir: number, big: boolean): void }

export function makeTimeline(on: { seek(at: number): void; hold(on: boolean): void }): Timeline {
  const el = document.createElement('div');
  el.className = 'ul-rb ul-tl'; el.tabIndex = 0; el.dataset.hit = '';
  el.setAttribute('role', 'slider'); el.setAttribute('aria-label', 'Time. Drag, or use the arrow keys.'); el.setAttribute('aria-valuemin', '0'); el.setAttribute('aria-valuemax', '1000');
  const head = document.createElement('div'); head.className = 'ul-rb-head';
  const canvas = document.createElement('canvas'); canvas.className = 'ul-rb-canvas'; canvas.setAttribute('aria-hidden', 'true');
  const foot = document.createElement('div'); foot.className = 'ul-rb-foot'; foot.setAttribute('aria-hidden', 'true');
  const ph = document.createElement('i'); ph.className = 'ul-rb-ph';
  const clock = document.createElement('span'); clock.className = 'ul-rb-age'; head.append(clock);
  el.append(head, canvas, foot, ph);
  const ctx = canvas.getContext('2d')!; const ruler = document.createElement('canvas').getContext('2d')!;
  const width = (t: string, font: string): number => { ruler.font = `${font} DINish, system-ui, sans-serif`; return Math.ceil(ruler.measureText(t.replace(/\d/g, '0')).width); };

  let W = 0, H = 0, m: ShowModel | null = null, held = false, left = 0, now = -1, names: (HTMLElement | null)[] = [], key: unknown = null, asked = '', textW = 0;
  new ResizeObserver(() => { const w = canvas.clientWidth, h = canvas.clientHeight; if (w === W && h === H) return; W = w; H = h; key = null; asked = ''; if (m) update(m); }).observe(canvas);
  void document.fonts.ready.then(() => { key = null; asked = ''; if (m) update(m); });

  function draw(s: ShowModel): void {
    const dpr = Math.min(window.devicePixelRatio || 1, 2); canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr); ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, W, H);
    const mid = H / 2; ctx.fillStyle = 'rgba(255,255,255,0.07)'; for (const p of s.stages.slice(1)) ctx.fillRect(Math.round(p.at * W), 0, 1, H);
    const xs: number[] = []; for (let x = 0; x <= W; x += 2) xs.push(x); const q = xs.map((x) => s.run.shape(Math.min(1, x / W)));
    const paint = ctx.createLinearGradient(0, 0, W, 0); q.forEach((v, i) => paint.addColorStop(Math.min(1, xs[i] / W), v.color));
    ctx.beginPath(); xs.forEach((x, i) => ctx.lineTo(x, mid - Math.max(0.75, (q[i].h * H) / 2))); for (let i = xs.length - 1; i >= 0; i--) ctx.lineTo(xs[i], mid + Math.max(0.75, (q[i].h * H) / 2)); ctx.closePath(); ctx.fillStyle = paint; ctx.fill();
  }
  function label(s: ShowModel): void {
    foot.textContent = ''; names = []; const taken: [number, number][] = [];
    const add = (cls: string, t: string, x: number): HTMLElement => { const e = document.createElement(cls === 'ul-rb-tick' ? 'i' : 'span'); e.className = cls; e.textContent = t; e.style.left = `${Math.round(x)}px`; foot.append(e); return e; };
    const wide = s.stages.map((p, i) => (s.stages[i + 1]?.at ?? 1) - p.at); s.stages.forEach((p) => add('ul-rb-tick', '', p.at * W)); add('ul-rb-tick', '', W - 1); names = s.stages.map(() => null);
    for (const i of s.stages.map((_, k) => k).sort((a, b) => wide[b] - wide[a])) {
      const p = s.stages[i]; const w = Math.max(width(p.label, '500 13px'), p.when ? width(p.when, '400 12px') : 0); const x = Math.min(p.at * W, W - w);
      if (x < p.at * W - 40 || taken.some(([a, b]) => x < b + 12 && x + w > a - 12)) continue;
      taken.push([x, x + w]); names[i] = add('ul-rb-name', p.label, x); if (p.when) add('ul-rb-when', p.when, x);
    }
  }
  function update(s: ShowModel): void {
    m = s; if (!W) return;
    if (key !== s.stages) { key = s.stages; now = -1; draw(s); label(s); }
    ph.style.transform = `translate3d(${(s.at * W).toFixed(1)}px,0,0)`;
    let i = 0; for (let k = 0; k < s.stages.length; k++) if (s.stages[k].at <= s.at + 1e-9) i = k;
    if (i !== now) { names[now]?.classList.remove('is-now'); names[i]?.classList.add('is-now'); now = i; el.setAttribute('aria-valuetext', s.stages[i]?.label ?? ''); }
    const part = s.stages[i]?.label ?? ''; let t = names[i] || !part || s.id === 'sizes' || /^(The end|Gone|The closest point)$/.test(s.clock) ? s.clock : `${part}, ${/^\d/.test(s.clock) ? s.clock : s.clock[0].toLowerCase() + s.clock.slice(1)}`; if (t !== asked) { asked = t; textW = width(t, '500 14px'); if (textW > W - 6) { t = s.clock; textW = width(t, '500 14px'); } clock.textContent = t; }
    clock.style.transform = `translate3d(${Math.max(0, Math.min(W - textW, s.at * W - textW / 2)).toFixed(1)}px,0,0)`;
    el.setAttribute('aria-valuenow', String(Math.round(s.at * 1000)));
  }
  const uAt = (e: PointerEvent): number => Math.min(1, Math.max(0, (e.clientX - left) / (W || 1)));
  el.addEventListener('pointerdown', (e) => { if (e.button !== 0) return; left = canvas.getBoundingClientRect().left; held = true; el.classList.add('is-held'); try { el.setPointerCapture(e.pointerId); } catch { /* a made-up event */ } on.hold(true); on.seek(uAt(e)); });
  el.addEventListener('pointermove', (e) => { if (held) on.seek(uAt(e)); });
  const drop = (): void => { if (!held) return; held = false; el.classList.remove('is-held'); on.hold(false); };
  for (const t of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) el.addEventListener(t, drop);
  const step = (dir: number, big: boolean): void => { if (m) on.seek(m.at + dir * (big ? 1 / 30 : 1 / 300)); };
  el.addEventListener('keydown', (e) => {
    const k = e.key; if (k === 'ArrowLeft' || k === 'ArrowDown') step(-1, e.shiftKey); else if (k === 'ArrowRight' || k === 'ArrowUp') step(1, e.shiftKey); else if (k === 'Home') on.seek(0); else if (k === 'End') on.seek(1); else return; e.preventDefault();
  });
  return { el, update, held: () => held, step };
}
