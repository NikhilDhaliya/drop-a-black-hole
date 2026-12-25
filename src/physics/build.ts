// Worlds the visitor adds: what a body of some mass is, the path it starts on, and whether that path can last.
// Sizes of planets: Chen and Kipping 2017 (arXiv 1603.08614). Which paths last: Gladman 1993 (doi 10.1006/icar.1993.1169) for two planets,
// Holman and Wiegert 1999 (arXiv astro-ph/9809315) for planets with a second star, half the Hill radius for moons (tests/build.test.mjs lets the page's own gravity check each).
import { AU_KM, C, GM, SUN_R } from '../types.ts';
import type { Body, Kind, V3 } from '../types.ts';
import { plainStar } from './experiments.ts';
import { zoneOf } from './life.ts';
import { mainStar, rocheDistance, type World } from './world.ts';
import { far, plain, span } from './facts.ts';

export type Made = 'world' | 'whitedwarf' | 'neutron' | 'hole';
/** What the visitor asks for. Suns; AU, the average distance; stretch 0 to 0.95; the angle in degrees, the way the planets go. */
export interface Part { made: Made; suns: number; au: number; stretch?: number; around?: string; angle?: number; name?: string }
export const EARTH = 3.0034896e-6, JUPITER = 9.5458e-4; // Suns
const EARTH_R = 6371.0084 / AU_KM, JUP_R = 69911 / AU_KM;
/** Lightest and heaviest of each, Suns: Ceres to the heaviest ordinary star the formulas know; what dead stars have been found to weigh. */
export const WEIGHTS: Record<Made, [number, number]> = { world: [1.6e-4 * EARTH, 60], whitedwarf: [0.17, 1.35], neutron: [1.17, 2.1], hole: [1e-9, 1e7] };
export const MOST = 40; // bodies the page can follow smoothly
const STAR = 0.078; // Suns: from here on hydrogen burns
const clamp = (x: number, a: number, b: number): number => Math.min(b, Math.max(a, x));

/** The usual size of a planet, AU. Cold gas giants are all about as wide as Jupiter, brown dwarfs too. */
export const usualSize = (suns: number): number => { const m = suns / EARTH; return Math.min(JUP_R, EARTH_R * (m < 2.04 ? 1.008 * m ** 0.279 : 1.008 * 2.04 ** 0.279 * (m / 2.04) ** 0.589)); };
/** White dwarfs: the heavier, the smaller (Nauenberg 1972). */
const dwarfSize = (m: number): number => 0.01125 * SUN_R * Math.sqrt((1.454 / m) ** (2 / 3) - (m / 1.454) ** (2 / 3));

/** What a body of this mass is, how wide, how hot and how it is drawn. `light`: the sunlight it gets, times what Earth gets. */
export function matter(made: Made, suns: number, light = 1, moon = false): Pick<Body, 'kind' | 'm' | 'r' | 'color'> & Partial<Body> {
  const m = clamp(suns, ...WEIGHTS[made]);
  if (made === 'hole') return { kind: 'hole', m, r: (2 * GM * m) / (C * C), color: '#dfe5f2', T: 0, L: 0, feeding: 0 };
  if (made === 'neutron') { const r = 12 / AU_KM, T = 6e5; return { kind: 'neutron', m, r, T, L: (r / SUN_R) ** 2 * (T / 5772) ** 4, color: '#b9ccff' }; }
  if (made === 'whitedwarf') { const r = dwarfSize(m), T = 12000; return { kind: 'whitedwarf', m, r, T, L: (r / SUN_R) ** 2 * (T / 5772) ** 4, color: '#d5e0ff' }; }
  if (m > STAR) { const s = plainStar(m); return { kind: 'star', m, r: s.r, T: s.T, L: s.L, color: s.T > 7500 ? '#cdd9ff' : s.T > 5400 ? '#ffe9c4' : s.T > 3900 ? '#ffc98f' : '#ff9d63' }; }
  const e = m / EARTH, cold = light < 0.32, hot = light > 1.1;
  const [look, color] = e > 60 ? ['jupiter', '#d8b48a'] : e > 8 ? ['neptune', '#5f86e0'] : e > 0.4 ? (hot ? ['venus', '#e6c78f'] : cold ? ['europa', '#c9d3d8'] : ['sea', '#4f8fd0']) : cold ? ['ganymede', '#a9b4bd'] : e > 0.05 ? ['mars', '#c9754b'] : ['mercury', '#a39a92'];
  return { kind: moon ? 'moon' : 'planet', m, r: usualSize(m), look, color };
}
/** What it is, for the panel. */
export function called(made: Made, suns: number): string {
  if (made === 'hole') return 'a black hole'; if (made === 'neutron') return 'a neutron star'; if (made === 'whitedwarf') return 'a white dwarf';
  const e = suns / EARTH, j = suns / JUPITER;
  if (suns > STAR) return suns < 0.5 ? 'a red dwarf, a small cool star' : suns < 0.8 ? 'an orange star, smaller than the Sun' : suns < 1.2 ? 'a star like the Sun' : suns < 2.5 ? 'a white star, brighter than the Sun' : 'a blue star, very bright and soon burnt out';
  return j > 13 ? 'a brown dwarf: too heavy for a planet, too light to burn like a star' : e > 60 ? 'a gas giant' : e > 8 ? 'an ice giant, like Neptune' : e > 2 ? 'a super-Earth: rock below, thick air above' : e > 0.4 ? 'a rocky world like Earth' : e > 0.05 ? 'a small rocky world' : 'a small bare world, like our Moon';
}
/** A mass in the unit one would say it in. */
export const weigh = (suns: number): string => (suns >= 0.0126 ? `${plain(suns)} Sun${plain(suns) === '1' ? '' : 's'}` : suns >= 60 * EARTH ? `${plain(suns / JUPITER)} Jupiter${plain(suns / JUPITER) === '1' ? '' : 's'}` : suns >= 0.00095 * EARTH ? `${plain(suns / EARTH)} Earth${plain(suns / EARTH) === '1' ? '' : 's'}` : `${plain((suns / EARTH) * 81.3)} Moon${plain((suns / EARTH) * 81.3) === '1' ? '' : 's'}`);

const less = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const len = (a: V3): number => Math.hypot(...a);
const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
/** Which way is up for what circles `c`: the way its planets or moons already go. */
function upOf(w: World, at: Body): V3 {
  const up: V3 = [0, 0, 0], c = at.kind === 'planet' ? at : mainStar(w) ?? at;
  for (const b of w.bodies) if (b !== c && (c.kind === 'planet' ? b.parent === c.id : b.kind === 'planet')) { const n = cross(less(b.pos, c.pos), less(b.vel, c.vel)), l = len(n); if (l > 0) for (let i = 0; i < 3; i++) up[i] += n[i] / l; }
  const l = len(up); return l > 0.3 ? [up[0] / l, up[1] / l, up[2] / l] : [0, 0, 1];
}
/** The body a part goes round: the one asked for, or the star in the middle. */
export const middleOf = (w: World, around?: string): Body | undefined => (around ? w.body(around) : undefined) ?? mainStar(w);
/** Everything that goes round with `c` closer in than `au`: this is what the new body and `c` share the pull with. Moons count where their planet is. */
const kin = (w: World, c: Body, au: number): Body[] => w.bodies.filter((b) => { if (b === c) return true; const p = (b.parent && b.parent !== c.id && w.body(b.parent)) || b; return (c === mainStar(w) || b.parent === c.id) && len(less(p.pos, c.pos)) < au; });
/** Light that falls on this distance from `c`, times what Earth gets from the Sun. */
function lightAt(w: World, c: Body, au: number): number {
  let s = 0; for (const b of w.bodies) if ((b.L ?? 0) > 0) s += b.L! / Math.max(1e-9, (b === c ? au : len(less(b.pos, c.pos))) ** 2); return s;
}
/** The angle with the most room round it, degrees. */
function room(w: World, c: Body, r: number, x: V3, y: V3): number {
  let best = 0, most = -1;
  for (let a = 0; a < 360; a += 10) { const t = (a * Math.PI) / 180, p = [0, 1, 2].map((i) => c.pos[i] + r * (x[i] * Math.cos(t) + y[i] * Math.sin(t))) as V3; let near = Infinity; for (const b of w.bodies) if (b !== c) near = Math.min(near, len(less(b.pos, p)) / Math.max(1, 1e3 * b.r / r)); if (near > most * 1.001) { most = near; best = a; } }
  return best;
}
let count = 0;
/** Puts a part into the world, at the far end of its path, and gives back what was added. Nothing is pushed: the common middle stays where it was. */
export function add(w: World, p: Part): Body | null {
  const c = middleOf(w, p.around); if (!c || w.bodies.length >= MOST || !(p.au > 0)) return null;
  const moon = (c.kind === 'planet' || c.kind === 'moon') && p.made === 'world' && p.suns < 0.3 * c.m, e = clamp(p.stretch ?? 0, 0, 0.95), what = matter(p.made, p.suns, lightAt(w, c, p.au), moon), r = p.au * (1 + e);
  const up = upOf(w, c), side: V3 = Math.abs(up[0]) < 0.9 ? [1, 0, 0] : [0, 1, 0], y0 = cross(up, side), l = len(y0), y: V3 = [y0[0] / l, y0[1] / l, y0[2] / l], x = cross(y, up);
  const t = ((p.angle ?? room(w, c, r, x, y)) * Math.PI) / 180, all = kin(w, c, p.au), inner = all.reduce((s, b) => s + b.m, 0);
  if (what.kind === 'hole') what.r = w.horizon(what.m);
  const v = Math.sqrt(((GM * w.gravity * (inner + what.m)) / p.au) * ((1 - e) / (1 + e))), rel = [0, 1, 2].map((i) => r * (x[i] * Math.cos(t) + y[i] * Math.sin(t))) as V3, go = [0, 1, 2].map((i) => v * (y[i] * Math.cos(t) - x[i] * Math.sin(t))) as V3;
  let id = `own-${++count}`; while (w.body(id) || w.known.has(id)) id = `own-${++count}`;
  const b: Body = { ...what, id, name: alone(w, clean(p.name)) || nameFor(w, what.kind), pos: [0, 1, 2].map((i) => c.pos[i] + rel[i]) as V3, vel: [0, 1, 2].map((i) => c.vel[i] + go[i]) as V3, ...(moon ? { parent: c.id } : {}) };
  const share = what.m / (inner + what.m); for (const o of [...all, b]) for (let i = 0; i < 3; i++) { o.vel[i] -= go[i] * share; }
  w.add(b); return b;
}
/** Letters, digits and simple marks only: a name can come from anybody's link. */
export const clean = (t?: string): string => (t ?? '').normalize('NFC').replace(/[^\p{L}\p{M}\p{N} '’.-]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 24);
/** Two bodies of one name could not be told apart. */
function alone(w: World, name: string): string { let t = name; for (let n = 2; t && w.bodies.some((b) => b.name.toLowerCase() === t.toLowerCase()); n++) t = `${name.slice(0, 21)} ${n}`; return t; }
function nameFor(w: World, kind: Kind): string {
  const [first, more] = kind === 'hole' ? ['The black hole', 'Black hole'] : kind === 'star' ? ['The new star', 'Star'] : kind === 'neutron' ? ['The neutron star', 'Neutron star'] : kind === 'whitedwarf' ? ['The white dwarf', 'White dwarf'] : kind === 'moon' ? ['The new moon', 'Moon'] : ['The new world', 'World'];
  const used = new Set([...w.bodies, ...w.known.values()].map((b) => b.name)); if (!used.has(first)) return first; for (let n = 2; ; n++) if (!used.has(`${more} ${n}`)) return `${more} ${n}`;
}

/** What will come of it, in words. `no`: it cannot be put there. */
export function forecast(w: World, p: Part): { text: string; no?: boolean } {
  const c = middleOf(w, p.around); if (!c) return { text: 'There is nothing it could go round.', no: true };
  const e = clamp(p.stretch ?? 0, 0, 0.95), moon = c.kind === 'planet' || c.kind === 'moon', light = lightAt(w, c, p.au), b = { ...matter(p.made, p.suns, light, moon), id: '', name: '', pos: [0, 0, 0], vel: [0, 0, 0] } as Body, near = p.au * (1 - e), its = c.name.replace(/^The /, 'the ');
  const cap = (t: string): string => t.charAt(0).toUpperCase() + t.slice(1), says = [`${cap(called(p.made, b.m))}.`];
  if (w.bodies.length >= MOST) return { text: `There are ${w.bodies.length} bodies here already, as many as this page can follow. Take one away first.`, no: true };
  if (near <= c.r + b.r) return { text: `${says[0]} That is inside ${its}: give it more distance${e > 0 ? ' or a rounder path' : ''}.`, no: true };
  const inner = kin(w, c, p.au).reduce((s, q) => s + q.m, 0), years = Math.sqrt(p.au ** 3 / (((inner + b.m) * w.gravity * GM) / (4 * Math.PI ** 2)));
  says.push(`One turn round ${its} takes ${span(years)}.`);
  const tear = Math.max(rocheDistance(b, c), rocheDistance(c, b)); if (near < tear) { says.push(rocheDistance(c, b) > rocheDistance(b, c) ? `So close it tears ${its} apart.` : `${cap(its)} will tear it apart: nothing like it holds together closer than ${far(tear)}.`); return { text: says.join(' ') }; }
  const worry = trouble(w, c, b, p.au, e); if (worry) says.push(worry);
  if (!moon && b.kind === 'planet' && b.m < 10 * EARTH) { const s = w.bodies.filter((q) => (q.L ?? 0) > 0), z = s.length === 1 && s[0] === c ? zoneOf(c.L!, c.T!) : null; says.push(z && near >= z.inner && p.au * (1 + e) <= z.outer ? 'Water could stay liquid there.' : light > 0 ? `Sunlight there: ${light >= 0.995 ? `${plain(light, 2)} times` : `${plain(light * 100, 2)}% of`} what Earth gets.` : 'No light reaches it.'); }
  return { text: says.join(' ') };
}
const hill = (m: number, M: number): number => Math.cbrt(m / (3 * M));
const names = (l: Body[]): string => { const a = l.map((b) => b.name.replace(/^The /, 'the ')); return a.length < 2 ? a[0] : a.length > 3 ? `${a.slice(0, 2).join(', ')} and ${a.length - 2} more` : `${a.slice(0, -1).join(', ')} and ${a.at(-1)}`; };
/** Planets of `c` that keep their place when a second star of mass m goes round it: closer in than the first number, or further out than both together, the second. AU. */
export function lasting(M: number, m: number, a: number, e: number): [number, number] {
  const u = clamp(m / (M + m), 0.1, 0.9), q = clamp(e, 0, 0.8);
  return [a * (0.464 - 0.38 * u - 0.631 * q + 0.586 * u * q + 0.15 * q * q - 0.198 * u * q * q), a * (1.6 + 5.1 * q - 2.22 * q * q + 4.12 * u - 4.27 * q * u - 5.09 * u * u + 4.61 * q * q * u * u)];
}
/** What on this path cannot last, said in one sentence; nothing if all is well. */
export function trouble(w: World, c: Body, b: Body, a: number, e: number): string {
  if (c.kind === 'planet' || c.kind === 'moon') {
    const s = mainStar(w); if (s && s !== c) { const reach = len(less(c.pos, s.pos)) * hill(c.m, s.m); if (a * (1 + e) > 0.49 * reach) return `Too far out to stay: ${s.name.replace(/^The /, 'the ')} pulls away whatever goes round ${c.name.replace(/^The /, 'the ')} further than ${far(0.49 * reach)}.`; }
    const cut = w.bodies.filter((q) => q.parent === c.id && close(w, q, c, b, a, e)); return cut.length ? `It comes too close to ${names(cut)} for both to stay.` : '';
  }
  const rest = w.bodies.filter((q) => q !== c && q.kind !== 'moon');
  if (b.m > 0.02 * c.m) {
    const [inn, out] = lasting(c.m, b.m, a, e), lost = rest.filter((q) => { const d = path(w, q, c, len(less(q.pos, c.pos)) > a ? b.m : 0); return d && d.a * (1 - d.e) < out && d.a * (1 + d.e) > Math.max(0, inn); });
    return lost.length ? `It throws ${names(lost)} off ${lost.length > 1 ? 'their paths' : 'its path'}, sooner or later.` : rest.length ? 'The planets can live with it.' : '';
  }
  const big = rest.find((q) => q.m > 0.02 * c.m && (() => { const d = path(w, q, c); if (!d) return false; const [inn, out] = lasting(c.m, q.m, d.a, d.e); return a * (1 - e) < out && a * (1 + e) > Math.max(0, inn); })());
  if (big) return `${big.name} will throw it off its path, sooner or later.`;
  const cut = rest.filter((q) => close(w, q, c, b, a, e)); if (!cut.length) return '';
  const cross0 = cut.some((q) => { const d = path(w, q, c)!; return a * (1 - e) < d.a * (1 + d.e) && a * (1 + e) > d.a * (1 - d.e); });
  return `Its path ${cross0 ? 'crosses' : 'comes too close to'} that of ${names(cut)}: sooner or later they hit, or one throws the other out.`;
}
/** The path of q round c and whatever heavy goes round c closer in, if it is bound. `more`: Suns that are about to join them. */
function path(w: World, q: Body, c: Body, more = 0): { a: number; e: number } | null {
  const near = len(less(q.pos, c.pos)), all = w.bodies.filter((b) => b === c || (b !== q && b.m > 0.01 * c.m && len(less(b.pos, c.pos)) < near)), M = all.reduce((s, b) => s + b.m, 0), mid = (k: 'pos' | 'vel'): V3 => [0, 1, 2].map((i) => all.reduce((s, b) => s + b[k][i] * b.m, 0) / M) as V3;
  const r = less(q.pos, mid('pos')), v = less(q.vel, mid('vel')), d = len(r), mu = GM * w.gravity * (M + q.m + more), a = 1 / (2 / d - len(v) ** 2 / mu); if (!(a > 0)) return null;
  return { a, e: Math.sqrt(Math.max(0, 1 - len(cross(r, v)) ** 2 / (mu * a))) };
}
/** Two paths round c with less than 2√3 shared Hill radii between them: no wall keeps those two apart. */
function close(w: World, q: Body, c: Body, b: Body, a: number, e: number): boolean {
  const d = path(w, q, c); if (!d) return false; const out = a > d.a ? a * (1 - e) - d.a * (1 + d.e) : d.a * (1 - d.e) - a * (1 + e);
  return out < 2 * Math.sqrt(3) * hill(q.m + b.m, c.m) * ((a + d.a) / 2);
}

// ---------------------------------------------------------------- a whole system in a link
const KINDS: Kind[] = ['star', 'planet', 'moon', 'hole', 'neutron', 'whitedwarf'], LOOKS = ['jupiter', 'neptune', 'venus', 'europa', 'sea', 'ganymede', 'mars', 'mercury', 'earth', 'saturn', 'uranus', 'pluto', 'moon', 'io', 'callisto', 'titan', 'sun'];
const n = (x: number, d: number): string => String(Number(x.toPrecision(d))).replace('+', '');
/** Every body as text: what it is, where it is and how it moves. `known`: the bodies of this place, whose names and looks need not be said. Moons are counted from their planet. */
export function pack(bodies: Body[], known: Body[]): string {
  return bodies.map((b) => {
    const was = known.find((q) => q.id === b.id), p = b.parent ? bodies.find((q) => q.id === b.parent) : undefined, x = p ? less(b.pos, p.pos) : b.pos, v = p ? less(b.vel, p.vel) : b.vel, same = (a?: number, c?: number): boolean => (a ?? 0) === (c ?? 0) || Math.abs((a ?? 0) / (c || 1) - 1) < 1e-7;
    const f = [b.id, ...x.map((q) => n(q, 7)), ...v.map((q) => n(q, 7))];
    if (!was || !same(was.m, b.m) || !same(was.r, b.r) || was.kind !== b.kind || !same(was.T, b.T) || !same(was.L, b.L)) f.push(String(KINDS.indexOf(b.kind)), n(b.m, 6), n(b.r, 6), n(b.T ?? 0, 5), n(b.L ?? 0, 5));
    if (!was) f.push(String(LOOKS.indexOf(b.look ?? 'moon')), b.color.replace('#', ''), b.parent ?? '', clean(b.name));
    else if (was.name !== b.name) f.push(clean(b.name));
    return f.join('_');
  }).join('*');
}
/** Reads it back. Anything that cannot be true makes the whole text worth nothing: null. */
export function unpack(text: string, known: Body[]): Body[] | null {
  const out: Body[] = [], parts = text.split('*'); if (!text || parts.length > MOST) return null;
  for (const part of parts) {
    const f = part.split('_'), was = known.find((q) => q.id === f[0]), num = f.slice(1, 7).map(Number);
    if (!/^[a-z0-9-]{1,24}$/.test(f[0]) || out.some((q) => q.id === f[0]) || num.length < 6 || !num.every(Number.isFinite) || len(num.slice(0, 3) as V3) > 1e7 || len(num.slice(3) as V3) >= C || (!was && f.length !== 16) || (was && ![7, 8, 12, 13].includes(f.length))) return null;
    const b: Body = { ...(was ?? { id: f[0], name: '', kind: 'planet', m: 0, r: 0, color: '#ffffff' }), pos: num.slice(0, 3) as V3, vel: num.slice(3) as V3 };
    if (was && f.length % 5 === 3) b.name = clean(f.pop()) || b.name;
    if (f.length > 7) {
      const [k, m, r, T, L] = f.slice(7, 12).map(Number); if (!KINDS[k] || !(m > 0 && m <= 1e11) || !(r > 0 && r < 1e4) || !(T >= 0 && T < 1e10) || !(L >= 0 && L < 1e12)) return null;
      b.kind = KINDS[k]; b.m = m; b.r = r; if (b.kind === 'planet' || b.kind === 'moon') { delete b.T; delete b.L; } else { b.T = T; b.L = L; }
    }
    if (!was) { const [look, color, parent, name] = f.slice(12), planet = b.kind === 'planet' || b.kind === 'moon'; if (!/^[0-9a-f]{6}$/i.test(color)) return null; b.color = `#${color}`; if (planet) b.look = LOOKS[Number(look)] ?? 'moon'; if (parent) b.parent = parent; b.name = clean(name) || 'A world'; }
    out.push(b);
  }
  for (const b of out) if (b.parent) { const p = out.find((q) => q.id === b.parent); if (!p) delete b.parent; else if (p.parent) return null; } // its planet is gone: it goes on alone
  for (const b of out) if (b.parent) { const p = out.find((q) => q.id === b.parent)!; for (let i = 0; i < 3; i++) { b.pos[i] += p.pos[i]; b.vel[i] += p.vel[i]; } }
  return out.some((b) => b.m > 0) ? out : null;
}
