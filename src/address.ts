// What is on the screen, written into the address, so that a link opens the same thing again.
// Only what can be named goes in: a place, an age, a star's mass, an experiment with its settings, a big event with its settings and moment.
import type { Need } from './physics/experiments.ts';

type Settings = Record<string, number | string>;
export interface View {
  place?: string; // left out: the solar system
  age?: number; mass?: number; // the star's, years and Suns
  run?: { id: string; set: Settings };
  show?: { id: string; set: Settings; at: number };
  sky?: string; // standing on this world
  zone?: boolean; // the zone of liquid water is shown
  bodies?: string; gravity?: number; // everything as somebody has left it (physics/build.ts reads and writes it), and how strong gravity is
}
/** What the page knows; anything else in an address is left out. */
export interface Known { places: readonly string[]; runs: readonly { id: string; needs?: readonly Need[] }[]; shows: readonly KnownShow[] }
/** `more`: settings without a dial on the screen. `cases`: what the real cases of a show set besides that, by name, first what it starts with. */
export interface KnownShow { id: string; needs: readonly Need[]; more?: readonly Need[]; cases?: Readonly<Record<string, readonly (number | string | undefined)[]>> }
/** Everything the real cases set that has no dial, so that a link to one of them opens that one. */
export function casesOf(s: { needs: readonly Need[]; more?: readonly Need[]; presets?: readonly { set: Settings }[] }): Record<string, (number | string | undefined)[]> {
  const own = new Set([...s.needs, ...(s.more ?? [])].map((n) => n.id)), out: Record<string, (number | string | undefined)[]> = {}, all = s.presets ?? [];
  for (const p of all) for (const k of Object.keys(p.set)) if (!own.has(k)) out[k] ??= [all[0].set[k], ...new Set(all.map((q) => q.set[k]).filter((v) => v !== undefined))];
  return out;
}

const short = (x: number): string => String(Number(x.toPrecision(7)));
const write = (q: URLSearchParams, set: Settings, needs: readonly Need[] = []): void => { for (const n of needs) { const v = set[n.id]; if (v !== undefined && v !== n.value) q.set(n.id, typeof v === 'number' ? short(v) : v); } };
export function toAddress(v: View, known: Known): string {
  const q = new URLSearchParams();
  if (v.show) { q.set('show', v.show.id); q.set('at', String(Math.round(v.show.at * 1e4) / 1e4)); const s = known.shows.find((x) => x.id === v.show!.id); write(q, v.show.set, [...(s?.needs ?? []), ...(s?.more ?? [])]); for (const [k, all] of Object.entries(s?.cases ?? {})) { const x = v.show.set[k]; if (x !== undefined && x !== all[0]) q.set(k, String(x)); } return `#${q}`; }
  if (v.place && v.place !== 'solar') q.set('place', v.place);
  if (v.run) { q.set('try', v.run.id); write(q, v.run.set, known.runs.find((s) => s.id === v.run!.id)?.needs); }
  else { if (v.mass !== undefined) q.set('mass', short(v.mass)); if (v.age !== undefined) q.set('age', short(v.age)); }
  if (v.gravity !== undefined) q.set('gravity', short(v.gravity));
  if (v.bodies) q.set('bodies', v.bodies);
  if (v.sky) q.set('sky', v.sky);
  if (v.zone) q.set('zone', '1');
  const s = q.toString(); return s ? `#${s}` : '';
}
/** Reads an address. Numbers outside what a dial allows are brought to its nearest end, unknown words are left out. */
export function fromAddress(hash: string, known: Known): View {
  const q = new URLSearchParams(hash.replace(/^#/, '')), out: View = {};
  const num = (k: string, min: number, max: number): number | undefined => { const t = q.get(k); if (t === null || t.trim() === '') return undefined; const x = Number(t); return Number.isFinite(x) ? Math.min(max, Math.max(min, x)) : undefined; };
  const read = (needs: readonly Need[] = []): Settings => {
    const set: Settings = {};
    for (const n of needs) if (n.kind === 'range') { const x = num(n.id, n.min, n.max); if (x !== undefined) set[n.id] = x; } else { const o = n.options.find((p) => p.value === q.get(n.id)); if (o) set[n.id] = o.value; }
    return set;
  };
  const show = known.shows.find((s) => s.id === q.get('show')); if (show) { const set = read([...show.needs, ...(show.more ?? [])]); for (const [k, all] of Object.entries(show.cases ?? {})) { const t = q.get(k), x = t === null ? undefined : all.find((v) => v !== undefined && String(v) === t); if (x !== undefined) set[k] = x; } return { show: { id: show.id, at: num('at', 0, 1) ?? 0, set } }; }
  const place = q.get('place'); if (place && known.places.includes(place)) out.place = place;
  const run = known.runs.find((s) => s.id === q.get('try'));
  if (run) out.run = { id: run.id, set: read(run.needs) }; else { const mass = num('mass', 0.1, 100), age = num('age', 0, 1e14); if (mass !== undefined) out.mass = mass; if (age !== undefined) out.age = age; }
  const sky = q.get('sky'); if (sky && /^[a-z0-9-]{1,40}$/i.test(sky)) out.sky = sky;
  if (q.get('zone') === '1') out.zone = true;
  if (!out.run) { const g = num('gravity', 0.01, 100), all = q.get('bodies'); if (g !== undefined) out.gravity = g; if (all && all.length < 12000) out.bodies = all; }
  return out;
}
