// The screen while a film runs: the picture, a title at the start, the words of the narrator, and four quiet buttons that go away by themselves.
import type { Movie } from '../films/film';

export interface Cinema { update(clock: string, playing: boolean, dark?: number): void; /** pixels that the black bar takes at the top and at the bottom */ bar: number }
export function makeCinema(root: HTMLElement, movie: Movie, on: { pause(): void; skip(): void }): Cinema {
  const make = <T extends HTMLElement = HTMLElement>(tag: string, cls: string, words = ''): T => { const e = document.createElement(tag) as T; e.className = cls; e.textContent = words; return e; };
  const el = make('section', 'ul-cinema'), title = make('div', 'ul-c-title'), name = make('h2', 'ul-c-name'), sub = make('p', 'ul-c-sub'), clock = make('p', 'ul-c-clock'), say = make('p', 'ul-c-say'), foot = make('div', 'ul-c-foot'), start = make<HTMLButtonElement>('button', 'ul-c-start', 'Play the film');
  el.hidden = true; el.dataset.hit = ''; el.setAttribute('aria-label', 'Film'); say.setAttribute('aria-live', 'off'); title.append(name, sub);
  let blind = false; el.addEventListener('pointerdown', () => { blind = !el.classList.contains('is-awake') && !foot.matches(':focus-within'); }, true); // a tap on a button that one cannot see only shows it
  const button = (words: string, act: () => void): HTMLButtonElement => { const b = make<HTMLButtonElement>('button', 'ul-c-btn', words); b.type = 'button'; b.addEventListener('click', (e) => { e.stopPropagation(); if (!(blind && e.detail)) act(); blind = false; wake(); }); foot.append(b); return b; };
  const pause = button('Pause', () => (movie.waiting ? movie.play() : on.pause())), sound = button('Sound off', () => movie.mute()), words = button('Words off', () => { movie.words = !movie.words; }); button('Skip the film', () => on.skip());
  start.type = 'button'; start.addEventListener('click', (e) => { e.stopPropagation(); movie.play(); });
  let began = 0; const veil = make('i', 'ul-c-veil'), soon = make('p', 'ul-c-soon', 'One moment. Your computer is working this out.'); el.append(veil, soon, make('i', 'ul-c-bar'), make('i', 'ul-c-bar ul-c-bar--low'), title, clock, say, foot, start); root.append(el);
  let awake = 0, shade = 0, last = 0; const wake = (): void => { awake = performance.now() + 2600; };
  el.addEventListener('pointermove', wake); el.addEventListener('pointerdown', wake); el.addEventListener('focusin', wake);
  addEventListener('keydown', (e) => {
    if (el.hidden || e.metaKey || e.ctrlKey || e.altKey) return; const typing = (e.target as HTMLElement | null)?.closest?.('.ul-c-btn, .ul-c-start');
    if (e.key === 'Escape') on.skip(); else if (e.key === ' ' && !typing) { if (movie.waiting) movie.play(); else on.pause(); } else if (e.key === 'm') movie.mute(); else if (e.key === 'Tab' || typing) return void wake(); else if (!e.key.startsWith('Arrow')) return;
    e.preventDefault(); e.stopImmediatePropagation(); wake();
  }, true);
  const text = (e: HTMLElement, t: string): void => { if (e.textContent !== t) e.textContent = t; };
  const me: Cinema = { bar: 0, update(now, playing, dark = 0) {
    const f = movie.film, was = !el.hidden; if (!f) { if (was) { el.hidden = true; root.classList.remove('is-film'); } me.bar = 0; return; }
    if (!was) { el.hidden = false; root.classList.add('is-film'); wake(); (document.activeElement as HTMLElement | null)?.blur(); }
    me.bar = innerWidth > innerHeight ? Math.round(Math.min(innerHeight * 0.115, Math.max(0, (innerHeight - innerWidth / 2.2) / 2))) : 0; el.style.setProperty('--bar', `${me.bar}px`); el.classList.toggle('is-wide', me.bar >= 58); // tall enough to hold two lines of words
    const t = performance.now(), wait = movie.held ? (began ||= t, t - began) : (began = 0); shade = movie.held ? 1 : Math.max(dark, shade - Math.min(0.25, (t - last) / 1000) / 1.2); last = t; veil.style.opacity = String(shade); soon.classList.toggle('is-on', movie.held && !movie.waiting && wait > 900); text(name, f.title); text(sub, f.sub); title.classList.toggle('is-on', movie.t > 0.7 && movie.t < 4.6 && !movie.waiting); start.hidden = !movie.waiting;
    if (now) text(clock, now); clock.classList.toggle('is-on', !!now && !movie.held);
    const line = movie.words || movie.muted ? movie.said : ''; if (line) text(say, line); say.classList.toggle('is-on', !!line);
    text(pause, playing ? 'Pause' : 'Go on'); text(sound, movie.muted ? 'Sound on' : 'Sound off'); text(words, movie.words ? 'Words off' : 'Words on'); words.hidden = movie.muted;
    el.classList.toggle('is-awake', performance.now() < awake || !playing || movie.waiting);
  } };
  return me;
}
