// The page's side of the agent link: listens to the server on this computer, carries out what the agent asks, and answers with
// what is true afterwards. Loaded only on a page that the server gave out. The contract is docs/mcp.md.
import './link.css';
import type { Lab } from '../main';
import { Sorry, Story, TRIES, Wait, act, captionOf, captionPlace, findBody, keyIn, lookAt, stateOf } from './state.ts';
import type { AgentState, Box, Page, With } from './state.ts';

interface Order { id: number; do: string; with?: With; why?: string }
type Result = AgentState & { waited?: { until: string; years: number; seconds: number }; picture?: { mime: string; base64: string; width: number; height: number } };
const ASLEEP = 'The page is in the background, so its time stands still and nothing is drawn. Ask the visitor to bring it to the front.';

function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls: string, text = ''): HTMLElementTagNameMap[K] { const e = document.createElement(tag); e.className = cls; if (text) e.textContent = text; return e; }

/** Opens the link. Does nothing on a page without a key. */
export function connect(lab: Lab): void {
  const page: Page = lab; const stage = lab.stage; const root = document.getElementById('ui') ?? document.body;
  let key = (window as unknown as { __AGENT__?: { key?: string } }).__AGENT__?.key ?? ''; if (!key) return;
  const story = new Story(page);

  // ---------------------------------------------------------------- one clock for everything here, a step a frame
  const steps = new Set<(dt: number) => void>(); let last = performance.now();
  const beat = (now: number): void => { const dt = Math.min(0.05, Math.max(0, now - last) / 1000); last = now; story.see(); for (const f of [...steps]) f(dt); requestAnimationFrame(beat); };
  requestAnimationFrame(beat);
  let cut: ((why: Sorry) => void)[] = []; // what is still being done when the visitor disconnects the agent
  /** Calls `f` once a frame until it returns something. A page in the background has no frames: `asleep` then decides. */
  const each = <T>(f: (dt: number) => T | undefined, asleep: () => T): Promise<T> => new Promise((ok, no) => {
    let hidden = 0;
    const end = (): void => { steps.delete(step); clearInterval(timer); cut = cut.filter((x) => x !== stop); };
    const stop = (why: Sorry): void => { end(); no(why); };
    const attempt = (g: () => T | undefined): void => { try { const r = g(); if (r !== undefined) { end(); ok(r); } } catch (e) { end(); no(e); } };
    const step = (dt: number): void => attempt(() => f(dt));
    const timer = setInterval(() => { hidden = document.hidden ? hidden + 1 : 0; if (hidden > 2) attempt(asleep); }, 150);
    steps.add(step); cut.push(stop);
  });
  /** The change has been carried through and drawn. */
  const drawn = (n = 2): Promise<boolean> => { let left = n; return each(() => (--left <= 0 ? true : undefined), () => true); };
  const answer = (about?: string): Result => { story.see(); return { ...stateOf(page, story, about), ...(document.hidden ? { note: ASLEEP } : {}) }; };

  // ---------------------------------------------------------------- the camera
  /** The camera has nearly arrived where it is going, or 3 seconds are over. */
  const settled = async (): Promise<void> => { let t = 0; await each((dt) => { t += dt; return t >= 3 || (t > 0.05 && stage.flying <= 0 && !flight && Math.abs(Math.log(stage.dist / stage.want)) < 0.06) || undefined; }, () => true); };
  /** A long flight between two places is over. */
  const landed = async (): Promise<void> => { let t = 0; await each((dt) => { t += dt; return t >= 11 || (stage.flying <= 0 && Math.abs(Math.log(stage.dist / stage.want)) < 0.06) || undefined; }, () => true); };
  let flight: { focus: string; from: number; to: number; set: number; t: number; seconds: number; zoomed: boolean } | null = null;
  steps.add((dt) => {
    const f = flight; if (!f) return;
    if (stage.focus !== f.focus || Math.abs(stage.want / f.set - 1) > 1e-6) { flight = null; return; } // the visitor took the camera
    f.t = Math.min(1, f.t + dt / f.seconds); const e = f.t * f.t * (3 - 2 * f.t);
    f.set = stage.want = Math.exp(Math.log(f.from) + (Math.log(f.to) - Math.log(f.from)) * e);
    if (f.t >= 1) { page.sim.zoomed = f.zoomed; flight = null; }
  });
  async function look(asked: With): Promise<Result> {
    const go = lookAt(page, asked);
    page.closeShow?.(); if (go.id !== 'all') page.sim.selected = ''; // so that a body already in view is framed anew
    page.select(go.id);
    if (go.distanceAu) { stage.want = go.distanceAu; page.sim.zoomed = true; }
    flight = null;
    if (go.seconds > 1.5) { flight = { focus: stage.focus, from: stage.dist, to: stage.want, set: stage.dist, t: 0, seconds: go.seconds, zoomed: page.sim.zoomed }; stage.want = stage.dist; page.sim.zoomed = true; }
    await settled(); return answer(go.id === 'all' ? undefined : go.id);
  }

  // ---------------------------------------------------------------- a picture of the canvas, without the controls
  /** The drawing is thrown away once it is on the screen. So it is copied in the same frame, after everything has been drawn:
   *  a step that is asked for between two frames is the last one of the next. */
  const copy = (): Promise<HTMLCanvasElement> => {
    let out: HTMLCanvasElement | undefined; const c = stage.canvas;
    setTimeout(() => requestAnimationFrame(() => {
      const k = Math.min(1, 1024 / c.width); const to = document.createElement('canvas'); to.width = Math.round(c.width * k); to.height = Math.round(c.height * k);
      const g = to.getContext('2d', { alpha: false }); if (!g) return; g.imageSmoothingQuality = 'high'; g.drawImage(c, 0, 0, to.width, to.height); out = to;
    }));
    let t = 0; return each((dt) => { if ((t += dt) > 3) throw new Sorry('The picture could not be taken. Try again.'); return out; }, () => { throw new Sorry(ASLEEP); });
  };
  async function picture(): Promise<Result> {
    await Promise.race([stage.sky.ready.catch(() => undefined), new Promise((ok) => setTimeout(ok, 5000))]);
    if (document.hidden) throw new Sorry(ASLEEP);
    await settled(); const c = await copy(); let base64 = '';
    for (const q of [0.84, 0.7, 0.5]) { base64 = c.toDataURL('image/jpeg', q).split(',')[1] ?? ''; if (base64.length < 1e6) break; }
    if (!base64) throw new Sorry('The picture could not be taken. Try again.');
    return { ...answer(), picture: { mime: 'image/jpeg', base64, width: c.width, height: c.height } };
  }

  // ---------------------------------------------------------------- the agent's words on the picture
  const words = el('p', 'ag-say'); const text = el('span', ''); words.setAttribute('role', 'status'); words.append(text);
  const shade = root.querySelector('.ul-shade'); if (shade) shade.after(words); else root.prepend(words); // under the controls, so that it never dims them
  let saying = 0; let checked = 0; // seconds left, and since the place was last looked at
  const box = (q: string): Box | null => { const e = root.querySelector<HTMLElement>(q); const r = e && e.childElementCount && e.getClientRects().length ? e.getBoundingClientRect() : null; return r && r.height > 0 ? r : null; };
  function put(): boolean {
    const id = box('.ul-id'); const deck = box('.ul-deck');
    const at = captionPlace({ width: innerWidth, height: innerHeight, deck: deck?.top ?? innerHeight, log: box('.ul-log'), names: box('.ul-side'), panel: box('.ul-panel'), ruler: box('.ul-ruler'), head: innerWidth <= 720 ? (id?.bottom ?? 0) + 8 : 60, tall: words.offsetHeight });
    words.style.setProperty('--wide', `${Math.ceil(text.offsetWidth)}px`); // the dark place behind the words is as wide as they are
    if (at) { words.style.left = `${at.left}px`; words.style.width = `${at.width}px`; words.style.bottom = `${at.bottom}px`; }
    return !!at;
  }
  steps.add((dt) => {
    if (saying <= 0) return;
    if ((checked += dt) > 0.2) { checked = 0; const room = put(); words.classList.toggle('is-on', room); words.classList.toggle('is-away', !room); }
    if (words.classList.contains('is-on') && (saying -= dt) <= 0) words.classList.remove('is-on'); // its time runs only while it can be read
  });
  async function caption(asked: With): Promise<Result> {
    const { text: said, seconds } = captionOf(asked);
    if (!said) { hush(); await drawn(); return answer(); }
    if (saying > 0) { words.classList.remove('is-on'); let t = 0; await each((dt) => (t += dt) > 0.25 || undefined, () => true); }
    text.textContent = said; put(); words.classList.toggle('is-on', put()); // twice: how tall it is follows from how wide it may be
    saying = seconds; checked = 0;
    await drawn(); return answer();
  }
  const hush = (): void => { saying = 0; words.classList.remove('is-on'); };

  // ---------------------------------------------------------------- one command after the other, or side by side
  async function wait(asked: With): Promise<Result> {
    const w = new Wait(page, story, asked);
    const until = await each<string>((dt) => w.step(dt) ?? undefined, () => { throw new Sorry(ASLEEP); });
    return { ...answer(), waited: { until, years: Number(w.years.toPrecision(6)), seconds: Math.round(w.seconds * 10) / 10 } };
  }
  async function carry(o: Order): Promise<Result> {
    const w = o.with ?? {}; if (!['state', 'picture', 'caption', 'wait'].includes(o.do)) lab.endFilm(); // whatever an agent does next, it does without the film
    switch (o.do) {
      case 'state': return answer(w.body === undefined || w.body === null ? undefined : findBody(page, w.body).id);
      case 'look': return look(w);
      case 'wait': return wait(w);
      case 'caption': return caption(w);
      case 'picture': return picture();
      default: { const about = await act(page, o.do, w); await drawn(); if (o.do === 'go') await landed(); return answer(about); }
    }
  }
  const post = (body: object): void => { void fetch(`/agent/reply?key=${encodeURIComponent(key)}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }).catch(() => undefined); };
  function take(data: string): void {
    let o: Order; try { o = JSON.parse(data) as Order; } catch { return; }
    if (!o || typeof o.do !== 'string') return;
    if (o.do === 'bye') { if (o.why !== 'the agent left') return leave('moved'); hang(); return again(); } // its program ended: it may come back
    carry(o).then((result) => post({ id: o.id, ok: true, result }), (e: unknown) => post({ id: o.id, ok: false, error: e instanceof Sorry ? e.message : `The page could not do that: ${e instanceof Error ? e.message : String(e)}.` }));
  }

  // ---------------------------------------------------------------- the line to the server
  type At = 'linked' | 'trying' | 'lost' | 'cut' | 'moved';
  let line: EventSource | null = null; let tries = 0; let timer = 0; let at: At = 'trying';
  function open(): void {
    const s = new EventSource(`/agent/events?key=${encodeURIComponent(key)}`); line = s;
    s.onopen = () => { tries = 0; sign('linked'); };
    s.onmessage = (e: MessageEvent<string>) => { if (line === s) take(e.data); };
    s.onerror = () => { if (line === s) { hang(); again(); } }; // we count the tries ourselves: the browser would go on for ever and fill the console
  }
  function hang(): void { line?.close(); line = null; clearTimeout(timer); }
  function again(): void {
    if (tries >= TRIES.length) return sign('lost');
    sign('trying'); timer = window.setTimeout(() => void retry(), TRIES[tries++] * 1000);
  }
  /** A server that was started again has a new key: it is in the page that it gives out. */
  async function retry(): Promise<void> {
    hang(); const found = await fetch(location.pathname, { cache: 'no-store' }).then((r) => (r.ok ? r.text() : ''), () => ''); if (at !== 'trying' || line) return;
    const k = keyIn(found); if (!k) return again();
    key = k; open();
  }
  const back = (): void => { tries = 0; sign('trying'); void retry(); };
  function leave(why: 'cut' | 'moved'): void {
    hang(); flight = null; hush(); for (const stop of [...cut]) stop(new Sorry(why === 'cut' ? 'The visitor disconnected the agent from the page.' : 'Another page was opened and is the one to use now.'));
    sign(why);
  }
  document.addEventListener('visibilitychange', () => { if (!document.hidden && at === 'lost') back(); });

  // ---------------------------------------------------------------- the sign
  const SAYS: Record<At, [mark: string, more: string, text: string, act: string]> = {
    linked: ['Agent', ' connected', 'An agent can change what you see here. You can still touch everything, at any time.', 'Disconnect it'],
    trying: ['Agent', ' lost, trying again', 'The program of your agent does not answer. The page tries to find it again.', 'Stop trying'],
    lost: ['Agent', ' lost', 'The program of your agent does not answer. Everything else on this page works as before.', 'Try again'],
    cut: ['Agent', ' disconnected', 'The agent cannot change anything here now.', 'Connect it again'],
    moved: ['Agent', ' is on another page', 'Your agent now uses a page that was opened later. This one is yours alone.', 'Use this page instead'],
  };
  const mark = el('button', 'ag-mark ul-quiet'); mark.type = 'button'; const name = el('span', ''); const more = el('span', 'ag-more'); const label = el('span', ''); label.append(name, more);
  const say = el('p', ''); const button = el('button', 'ag-do'); button.type = 'button';
  const about = el('div', 'ag-box'); about.hidden = true; about.append(say, button); mark.append(el('i', 'ag-dot'), label);
  const holder = el('div', 'ag-sign'); holder.dataset.hit = ''; holder.append(mark, about);
  const show = (on: boolean): void => { about.hidden = !on; mark.setAttribute('aria-expanded', String(on)); }; show(false);
  function sign(now: At): void {
    at = now; const [a, b, c, d] = SAYS[now]; name.textContent = a; more.textContent = b; say.textContent = c; button.textContent = d;
    mark.setAttribute('aria-label', a + b); holder.classList.toggle('is-linked', now === 'linked');
  }
  mark.addEventListener('click', () => show(!!about.hidden));
  button.addEventListener('click', () => { show(false); if (at === 'linked' || at === 'trying') leave('cut'); else back(); });
  document.addEventListener('pointerdown', (e) => { if (!about.hidden && !holder.contains(e.target as Node)) show(false); }, true);
  holder.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !about.hidden) { show(false); mark.focus(); e.stopPropagation(); } });
  sign('trying'); (root.querySelector('.ul-top') ?? root).prepend(holder);
  open();
}
