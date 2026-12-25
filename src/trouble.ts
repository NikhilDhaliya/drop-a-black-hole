// When the graphics card will not, or no longer. Then the page says so in words, and comes back by itself where it can.
export function tell(title: string, text: string): HTMLElement {
  document.querySelector('.trouble')?.remove(); const box = document.createElement('div'); box.className = 'trouble'; box.setAttribute('role', 'alert');
  const h = document.createElement('h1'), p = document.createElement('p'); h.textContent = title; p.textContent = text; box.append(h, p); document.body.append(box); return box;
}
export const canDraw = (): boolean => { try { return !!document.createElement('canvas').getContext('webgl2'); } catch { return false; } };
export const cannot = (): void => void tell('This page cannot draw here', 'It draws the universe with your graphics card, and this browser does not let it. Try a newer browser, or turn on hardware acceleration in the settings of this one.');
/** Phones take the graphics memory away from a page that has been in the background. It starts again at the same place then. */
export function watch(view: HTMLCanvasElement, address: () => string): void {
  view.addEventListener('webglcontextlost', (e) => {
    e.preventDefault(); let url = ''; try { url = address(); } catch { /* then from the beginning */ }
    const box = tell('One moment', 'The graphics card needed its memory for something else. The page is coming back.');
    const back = (): void => { if (url) history.replaceState(null, '', new URL(url).hash || location.pathname); location.reload(); };
    let tries = 0; try { tries = Number(sessionStorage.getItem('lost') ?? 0); sessionStorage.setItem('lost', String(tries + 1)); setTimeout(() => sessionStorage.removeItem('lost'), 60_000); } catch { /* not allowed to keep anything */ }
    const come = (): void => void setTimeout(back, 600); if (tries < 3) { if (document.visibilityState === 'visible') come(); else document.addEventListener('visibilitychange', come, { once: true }); return; }
    const b = document.createElement('button'); b.textContent = 'Load it again'; b.addEventListener('click', back); box.querySelector('p')!.textContent = 'The graphics card gave up several times in a row. Closing other tabs may help.'; box.append(b); // not round and round for ever
  });
}
