// Gets the asteroids, one file at a time, and unpacks them beside the page. Everything else the page loads goes first.
import { fileOf, unfold } from '../physics/belt.ts';
export interface Belt { part: number; /** nothing: this file could not be had */ data?: Uint16Array; light: number; /** seconds the line took for it */ took: number }
/** Two more tries when the line breaks off for a moment. */
async function get(url: string): Promise<Response> { for (const wait of [3000, 12_000]) { try { const r = await fetch(url, { priority: 'low' } as RequestInit); if (r.status < 500) return r; } catch { /* no line */ } await new Promise((r) => setTimeout(r, wait)); } return fetch(url); }
onmessage = async (e: MessageEvent<{ part: number }>): Promise<void> => {
  const { part } = e.data, from = performance.now(), say = (b: Belt, move: Transferable[] = []): void => (self as unknown as Worker).postMessage(b, move);
  try { const r = await get(fileOf(part)); if (!r.ok) throw new Error(`${r.status}`); const file = await r.arrayBuffer(), took = (performance.now() - from) / 1000, d = unfold(file); say({ part, ...d, took }, [d.data.buffer]); }
  catch (x) { console.warn(`Asteroids, file ${part}:`, x); say({ part, light: 0, took: 0 }); }
};
