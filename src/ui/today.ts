// The panel of today's puzzle: what is asked, the dials, how the last try went, and in the end the result to send to friends.
import type { TodayModel, UiActions } from '../types';
import type { button, dial, el } from './ui';

interface Kit { el: typeof el; button: typeof button; dial: typeof dial; close(): HTMLButtonElement }
export function makeTodayPanel(sec: HTMLElement, { el, button, dial, close }: Kit, on: UiActions['puzzle'], shut: () => void): { paint(m: TodayModel | null): void } {
  const text = (n: HTMLElement, s: string): void => { if (n.textContent !== s) n.textContent = s; };
  const head = el('div', 'ul-head'), word = el('p', 'ul-tourcount'), x = close();
  x.addEventListener('click', () => on.leave()); head.append(word, x);
  const title = el('h2', 'ul-title ul-tourtitle'); title.tabIndex = -1;
  const last = el('p', 'ul-tourtext ul-hint'), tell = el('p', 'ul-tourtext ul-day-tell'), bars = el('div', 'ul-day-bars'), about = el('p', 'ul-tourtext');
  last.setAttribute('aria-live', 'polite'); bars.setAttribute('role', 'img');
  const rules = el('dl', 'ul-rules'), rule = (name: string): [HTMLElement, HTMLElement] => { const t = el('dt', '', name), d = el('dd'); rules.append(t, d); return [t, d]; };
  const win = rule('You win when'), may = rule('You may'), ends = rule('A try is lost when');
  const more = button('ul-stand', 'All the rules'), dialBox = el('div', 'ul-params ul-day-dials'), ask = button('ul-stand', 'Show me one way'), hint = el('p', 'ul-tourtext ul-hint'), next = el('p', 'ul-day-next');
  hint.setAttribute('aria-live', 'polite');
  const foot = el('div', 'ul-tourfoot'), again = button('ul-quiet', 'Play it again'), go = button('ul-go', 'Start');
  const hand = el('div', 'ul-day-hand'); // what the hand needs is always in sight, however long the rules are
  foot.append(again, go); hand.append(dialBox, foot); sec.append(head, title, last, tell, bars, about, rules, more, ask, hint, next, hand);

  let m: TodayModel | null = null, shown = '', all = false, asked = false, dials: { id: string; d: ReturnType<typeof dial>; unit: string }[] = [];
  more.addEventListener('click', () => { all = true; shown = ''; });
  ask.addEventListener('click', () => { asked = true; shown = ''; on.help(); });
  again.addEventListener('click', () => on.back());
  let back = 0;
  go.addEventListener('click', () => {
    if (m?.state !== 'won') { on.go(); return shut(); }
    const words = on.share(), touch = matchMedia('(pointer: coarse)').matches && !!navigator.share;
    const done = (t: string): void => { go.textContent = t; clearTimeout(back); back = window.setTimeout(() => (go.textContent = touch ? 'Share' : 'Copy the result'), 2200); };
    if (touch) return void navigator.share({ text: words }).catch(() => undefined);
    void (navigator.clipboard?.writeText(words) ?? Promise.reject(new Error('none'))).then(() => done('Copied'), () => { hint.textContent = words; hint.hidden = false; done('Copy it from here'); });
  });
  const value = (v: number, unit: string): string => `${v.toLocaleString('en-US')}${unit === '°' || unit === '%' ? '' : ' '}${unit}`;

  return {
    paint(now) {
      const other = now?.n !== m?.n; m = now; if (!m) { shown = ''; asked = all = false; return; }
      if (other) {
        dialBox.textContent = ''; asked = all = false;
        dials = m.dials.map((q) => { const d = dial({ name: q.label, min: q.min, max: q.max, step: q.step, stack: true, input: (v) => { d.set(v, value(v, q.unit)); on.set(q.id, v); } }); dialBox.append(d.el); return { id: q.id, d, unit: q.unit }; });
      }
      for (const { id, d, unit } of dials) { const v = m.dials.find((q) => q.id === id)!.value; d.set(v, value(v, unit)); }
      if (m.solved) text(next, `${m.row > 1 ? `${m.row} days in a row. ` : ''}The next puzzle comes in ${m.next}.`);
      const key = [m.n, m.state, m.tries, m.verdict, m.solved, m.offer, all, asked].join('|'); if (key === shown) return; shown = key;
      const won = m.state === 'won', tried = m.tries > 0, first = !tried && !won, tries = `${m.tries} ${m.tries === 1 ? 'try' : 'tries'}`;
      text(word, won ? `Solved in ${tries}${m.helped ? ', with a hint' : ''}` : `Today’s puzzle, number ${m.n}${tried ? `. ${tries} so far` : ''}`); word.classList.toggle('is-won', won);
      text(title, m.title); text(last, m.verdict); text(tell, won ? '' : m.tell); last.hidden = !last.textContent; tell.hidden = !tell.textContent;
      bars.hidden = !won; if (won) { bars.textContent = ''; for (const c of m.closes.slice(-12)) { const i = el('i', c === 1 ? 'is-won' : ''); i.style.height = `${Math.round(12 + 88 * c)}%`; bars.append(i); } bars.setAttribute('aria-label', `How near each of the ${tries} came`); }
      text(about, won ? m.learned : m.text); text(win[1], m.win); text(may[1], m.may); text(ends[1], m.over);
      const full = first || all; about.hidden = !won && !full && !!m.verdict; rules.hidden = won; for (const e of [...may, ...ends]) e.hidden = !full; more.hidden = won || full;
      dialBox.hidden = won; ask.hidden = won || !m.offer || asked; hint.hidden = !asked || won; if (asked) text(hint, m.hint); next.hidden = !won;
      again.hidden = !won; text(go, won ? (matchMedia('(pointer: coarse)').matches && !!navigator.share ? 'Share' : 'Copy the result') : tried ? 'Try again' : 'Start');
    },
  };
}
