// The list of real sounds: one plays at a time, and what it is, how it was made and what is ours is told while it does.
import type { Sound } from '../sounds/index';
import type { button, el } from './ui';

export interface SoundList { list: HTMLElement; /** Get the list ready; it is only loaded when somebody wants it. */ open(): void; play(id: string): void; stop(): void }
interface Kit { el: typeof el; button: typeof button }
export function makeSounds({ el, button }: Kit): SoundList {
  const list = el('div', 'ul-hearlist'), rows = el('ul', 'ul-tries');
  list.append(el('p', 'ul-hear-word', 'Space is silent. These are measurements of it, turned into sound. Two are worked out instead, and say so.'), rows);
  const row = new Map<string, { b: HTMLButtonElement; state: HTMLElement; more: HTMLElement; bar: HTMLElement }>(), made = new Map<string, AudioBuffer>();
  let all: Promise<readonly Sound[]> | null = null, ctx: AudioContext | null = null, now: { id: string; node: AudioBufferSourceNode; gain: GainNode; from: number } | null = null, asked = 0;
  /** On an iPhone whose switch is on silent, only sound of this kind is heard. */
  const loud = (on: boolean): void => { const a = (navigator as Navigator & { audioSession?: { type: string } }).audioSession; if (a) a.type = on ? 'playback' : 'auto'; };
  /** To be called inside the tap itself: later, Safari lets no sound begin. */
  const ready = (): AudioContext => { ctx ??= new AudioContext(); loud(true); void ctx.resume(); return ctx; };
  const paint = (): void => { for (const [id, r] of row) { const on = now?.id === id; r.b.setAttribute('aria-pressed', String(on)); r.state.textContent = on ? 'Stop' : 'Listen'; r.more.hidden = !on; } };
  const stop = (): void => {
    asked++; loud(false); const n = now; now = null; if (!n || !ctx) return paint();
    n.gain.gain.setTargetAtTime(0, ctx.currentTime, 0.012); n.node.onended = null; n.node.stop(ctx.currentTime + 0.08); paint(); // let go softly, or it clicks
  };
  const start = (s: Sound): void => {
    stop(); const me = asked, c = ready(); row.get(s.id)!.state.textContent = 'One moment';
    setTimeout(() => { // the word is on the screen before the sum begins
      if (me !== asked) return; let b = made.get(s.id);
      if (!b) { const { data, rate } = s.make(); b = c.createBuffer(data.length, data[0].length, rate); data.forEach((d, i) => b!.copyToChannel(d, i)); made.set(s.id, b); }
      const node = c.createBufferSource(), gain = c.createGain(); node.buffer = b; if (s.loop) { node.loop = true; [node.loopStart, node.loopEnd] = s.loop; }
      node.connect(gain).connect(c.destination); node.onended = () => { if (now?.node === node) { now = null; loud(false); paint(); } }; node.start(); now = { id: s.id, node, gain, from: c.currentTime }; paint(); row.get(s.id)!.b.parentElement!.scrollIntoView({ block: 'center' }); requestAnimationFrame(run);
    }, 30);
  };
  const run = (): void => { if (!now || !ctx) return; const b = made.get(now.id)!, r = row.get(now.id)!; r.bar.style.transform = `scaleX(${Math.min(1, ((ctx.currentTime - now.from) % b.duration) / b.duration)})`; requestAnimationFrame(run); };
  const load = (): Promise<readonly Sound[]> => (all ??= import('../sounds/index').then(({ SOUNDS }) => {
    for (const s of SOUNDS) {
      const li = el('li', 'ul-hear'), b = button('ul-try ul-goto', ''), words = el('span', 'ul-goto-words'), state = el('span', 'ul-goto-far', 'Listen'), more = el('div', 'ul-hear-more'), bar = el('i', 'ul-hear-bar');
      words.append(el('span', 'ul-try-title', s.title)); if (s.care) words.append(el('span', 'ul-goto-line', s.care)); else if (s.how === 'worked out') words.append(el('span', 'ul-goto-line', 'Worked out, not measured'));
      b.append(words, state); more.append(bar, el('p', '', s.line)); more.hidden = true; more.setAttribute('aria-live', 'polite'); b.addEventListener('click', () => (now?.id === s.id ? stop() : start(s))); li.append(b, more); rows.append(li); row.set(s.id, { b, state, more, bar });
    }
    paint(); return SOUNDS;
  }).catch((e) => { all = null; throw e; }));
  const failed = el('p', 'ul-hear-word', 'The sounds could not be loaded. Open this again, or reload the page.'); failed.hidden = true; list.append(failed);
  const open = (): Promise<readonly Sound[] | void> => load().then((q) => { failed.hidden = true; return q; }, () => { failed.hidden = false; });
  return { list, open: () => void open(), play: (id) => { stop(); ready(); const me = asked; void open().then((q) => { const s = q?.find((x) => x.id === id); if (s && me === asked) start(s); }); }, stop };
}
