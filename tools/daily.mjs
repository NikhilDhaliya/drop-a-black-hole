#!/usr/bin/env node
// Makes the list of the days (src/daily-list.ts) and proves it: every puzzle is played through by the page's own gravity before it gets on the list.
//   node tools/daily.mjs pilot [kind]        what each kind is like: how often a blind guess wins, how many tries a simple player needs
//   node tools/daily.mjs make I N            part I of N (weeks are dealt out in turn): writes .cache/daily-I.json
//   node tools/daily.mjs fill I N R          round R: the days that asked the same as another day, once more
//   node tools/daily.mjs join                puts the parts together: src/daily-list.ts
//   node tools/daily.mjs prove I N           plays every day of the finished list with every body in it, at several frame rates
// How it chooses and what "fair" means here: docs/daily.md
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { KINDS, NAMED, starOf, PLANETS, YEAR, play, skyAt } from '../src/daily-kinds.ts';
import { zoneOf } from '../src/physics/life.ts';
import { World } from '../src/physics/world.ts';
import { GM, AU_KM, YEAR_S } from '../src/types.ts';

export const FIRST = Date.UTC(2026, 11, 26), MS = 864e5, WEEKS = 106; // a Saturday; the first week has two days
const KMS = AU_KM / YEAR_S, MOONS = ['moon', 'io', 'europa', 'ganymede', 'callisto', 'titan'];
/** Seeded random numbers. */
export function dice(seed) { let s = seed | 0; const f = () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; f.of = (a) => a[Math.floor(f() * a.length)]; f.in = (a, b) => a + (b - a) * f(); return f; }
const tidy = (x, step) => Number((Math.round(x / step) * step).toPrecision(9));
const nice = (x) => { const p = 10 ** Math.floor(Math.log10(x)), q = x / p; return tidy(q < 2 ? Math.round(q * 20) / 20 * p : q < 5 ? Math.round(q * 10) / 10 * p : Math.round(q * 5) / 5 * p, p / 100); };

// ---------------------------------------------------------------- playing over the whole dial
const grid = (d, most) => { const n = Math.round((d.max - d.min) / d.step), jump = Math.max(1, Math.ceil(n / most)), out = []; for (let i = 0; i <= n; i += jump) out.push(tidy(d.min + i * d.step, d.step)); return out; };
/** Plays a puzzle at a setting, once; later the answer is known. */
function player(p, looks) { const known = new Map(); return (v) => { const k = JSON.stringify(v); let s = known.get(k); if (!s) { const r = play(p, v, p.end / looks); s = { done: r.done, turn: r.turn, close: r.close, t: r.t, say: r.say }; known.set(k, s); } return s; }; }
/** The simple player: starts anywhere, turns the dial it is told to turn the way it is told, to somewhere in the middle of what is left. Returns the number of tries. */
function simple(p, at, roll, most = 15) {
  const v = {}, lim = {}; for (const d of p.dials) { lim[d.id] = [d.min, d.max]; v[d.id] = tidy(roll.in(d.min, d.max), d.step); }
  for (let n = 1; n <= most; n++) {
    const s = at({ ...v }); if (s.done === 'won') return n; if (!s.turn) return most;
    const [id, way] = s.turn, d = p.dials.find((q) => q.id === id), l = lim[id]; if (way > 0) l[0] = Math.max(l[0], v[id]); else l[1] = Math.min(l[1], v[id]);
    if (l[1] - l[0] < 1.5 * d.step) { l[0] = Math.max(d.min, v[id] - (way < 0 ? 0.15 * (d.max - d.min) : 0)); l[1] = Math.min(d.max, v[id] + (way > 0 ? 0.15 * (d.max - d.min) : 0)); } // the other dial was turned in between: look again nearby
    let x = tidy(l[0] + (l[1] - l[0]) * roll.in(0.35, 0.65), d.step); if (x === v[id]) x = tidy(v[id] + way * d.step, d.step); v[id] = Math.min(d.max, Math.max(d.min, x));
  }
  return most;
}
/** Everything there is to know about a puzzle: how often a blind guess wins, where the answers are, whether the hints point the right way, how many tries the simple player needs. */
export function measure(p, roll, { looks = 150, most = p.dials.length > 1 ? 17 : 100, plays = 60 } = {}) {
  const at = player(p, looks), [a, b] = p.dials, A = grid(a, most), out = { blind: 0, way: null, room: 0, hints: 1, tries: 99, slow: 99, edge: false };
  if (!b) {
    if (A.length > 60) { const c = A.filter((_, i) => i % 3 === 1); if (c.filter((x) => at({ [a.id]: x }).done === 'won').length > 0.24 * c.length) return { ...out, blind: 0.3 }; } // far too easy: no need to look closer
    const s = A.map((x) => at({ [a.id]: x })), won = s.map((q) => q.done === 'won'), n = won.filter(Boolean).length; out.blind = n / A.length; if (!n) return out;
    if (out.blind > 0.2) return out; let best = [0, -1]; for (let i = 0, j; i < A.length; i = j + 1) { j = i; if (!won[i]) continue; while (won[j + 1]) j++; if (j - i > best[1] - best[0]) best = [i, j]; }
    out.way = [A[Math.round((best[0] + best[1]) / 2)]]; out.room = best[1] - best[0] + 1; const m = Math.max(1, Math.round(A.length * 0.04)); out.edge = won.slice(0, m).some(Boolean) || won.slice(-m).some(Boolean);
    let good = 0, all = 0; s.forEach((q, i) => { if (won[i]) return; all++; if (q.turn && won.some((w, k) => w && (k - i) * q.turn[1] > 0)) good++; }); out.hints = good / all;
  } else {
    const few = grid(a, 7).slice(1, -1).flatMap((x) => grid(b, 7).slice(1, -1).map((y) => at({ [a.id]: x, [b.id]: y }).done === 'won')).filter(Boolean).length; if (few > 10) return out; // far too easy
    const B = grid(b, most), won = A.map((x) => B.map((y) => at({ [a.id]: x, [b.id]: y }).done === 'won')), n = won.flat().filter(Boolean).length; out.blind = n / (A.length * B.length); if (!n) return out; let top = -1;
    won.forEach((row, i) => row.forEach((w, j) => { if (!w) return; let k = 0; for (let x = -2; x <= 2; x++) for (let y = -2; y <= 2; y++) if (won[i + x]?.[j + y]) k++; if (i < 2 || j < 2 || i > A.length - 3 || j > B.length - 3) k -= 9; if (k > top) { top = k; out.way = [A[i], B[j]]; } })); out.room = top;
    out.edge = top < 2 || [a.min, a.max].some((x) => [b.min, b.max].some((y) => at({ [a.id]: x, [b.id]: y }).done === 'won')); // there must be an answer away from the ends, and none with both dials at an end
  }
  if (out.blind > 0.2 || out.blind < 0.02) return out;
  const t = Array.from({ length: plays }, () => simple(p, at, roll)).sort((x, y) => x - y); out.tries = t.reduce((x, y) => x + y, 0) / t.length; out.slow = t[Math.floor(t.length * 0.9)]; out.stuck = t.filter((x) => x >= 15).length;
  return out;
}
export const fair = (m) => m.blind >= 0.03 && m.blind <= 0.15 && !m.edge && m.room >= 2 && m.hints >= 0.95 && m.tries <= 6.2 && m.slow <= 10 && !m.stuck;

// ---------------------------------------------------------------- proposals: what each kind could ask on a day
const EARTHS = Object.fromEntries(PLANETS.map((id) => [id, (YEAR[id] / 365.25) ** (2 / 3)]));
const LOTS = {
  year(r) {
    const id = r.of(['mercury', 'venus', 'earth', 'mars', 'jupiter', 'saturn', 'uranus', 'neptune']), long = r() < 0.45, base = YEAR[id], big = base > 1500, u = big ? 365.25 : 1, mid = nice((base / u) * (long ? r.in(1.3, 3) : r.in(0.2, 0.75)));
    const tol = r.of([0.03, 0.04, 0.05, 0.07, 0.09]), q = big ? (mid < 10 ? 0.1 : mid < 40 ? 0.5 : 1) : mid < 100 ? 1 : 5, a = tidy(mid * (1 - tol), q), b = tidy(mid * (1 + tol), q); if (b - a < q * 1.5) return null;
    const p = long ? [id, a, b, r.of([30, 40, 50]), 100, r.of([0.5, 1])] : [id, a, b, 100, r.of([400, 500, 600, 800]), r.of([2, 5])]; return { p, start: [100] };
  },
  out(r) {
    const [id, ms1] = r.of([['mercury', [60, 80, 100, 120, 150, 200, 250]], ['venus', [25, 30, 35, 40, 45, 50, 60, 70, 80, 100, 120, 150]], ['mars', [13, 20, 25, 30, 35, 40, 45, 50, 60, 70, 80, 100, 120]], ['jupiter', [25, 30, 35, 40, 45, 50, 60, 70, 80, 100, 120, 150]], ['saturn', [20, 25, 30, 35, 40, 45, 50, 60, 70, 80, 100, 120, 150]], ['uranus', [20, 25, 30, 35, 40, 45, 50, 60, 70, 80, 100, 120, 150]], ['neptune', [20, 25, 30, 35, 40, 45, 50, 60, 70, 80, 100, 120, 150]]]);
    const P = YEAR[id], big = P > 4000, u = big ? 365.25 : 1, step = big ? (P > 20000 ? 0.5 : 0.1) : 1, w = (P / u) * r.in(0.35, 0.7), T = Math.max(big ? 2 : 25, w * r.in(0.3, 0.75)), from = big ? tidy(Math.max(1, T - w * r.in(0.2, 0.8)), 1) : tidy(Math.max(10, T - w * r.in(0.2, 0.8)), 10), to = tidy(from + w, big ? 1 : 10);
    return { p: [id, r.of(ms1), tidy(T, step), r.of([15, 25, 35, 45, 55, 65]), r.of([10, 20]), from, to, step], start: [from] };
  },
  launch(r, ms) {
    const [h, q, v, R] = r.of([['earth', 'mars', [4, 5, 6, 8, 10], [0.1, 0.15, 0.2]], ['earth', 'venus', [3.5, 4, 5, 6, 8], [0.05, 0.1]], ['earth', 'jupiter', [9.5, 10, 11, 12, 14], [0.35, 0.5]], ['earth', 'saturn', [11, 12, 13, 14], [0.5, 0.7]], ['earth', 'mercury', [9, 10, 11], [0.05, 0.08]], ['mars', 'earth', [3.5, 4, 5, 6], [0.05, 0.1]], ['venus', 'earth', [3.5, 4, 5, 6], [0.05, 0.1]], ['venus', 'mars', [6, 7, 8], [0.1, 0.15]], ['mars', 'jupiter', [7, 8, 9, 10], [0.35, 0.5]], ['mercury', 'venus', [8, 10, 12], [0.05, 0.08]], ['mercury', 'earth', [11, 13, 15], [0.1]], ['mars', 'venus', [6, 7, 8], [0.05, 0.1]], ['jupiter', 'saturn', [4, 5, 6], [0.5, 0.7]], ['saturn', 'jupiter', [3, 4], [0.5]], ['jupiter', 'mars', [7, 8], [0.15, 0.2]]]);
    // first where the window is, then how many days there are to choose from: never so many that the planets have gone half round each other
    const again = 1 / Math.abs(1 / YEAR[h] - 1 / YEAR[q]), two = r() < 0.4, s = r.of(v), reach = r.of(R), look = KINDS.launch(ms, [h, q, s, again / 2, reach], [0], true), step = Math.max(1, again / 150), hit = []; for (let d = 0; d < again / 2; d += step) if (play(look, { day: Math.round(d) }, look.end / 120).done === 'won') hit.push(d); if (!hit.length) return null;
    const mid = hit[hit.length >> 1], wait = tidy(Math.min(mid + again * 0.5, mid / r.in(0.2, 0.8)), again > 200 ? 10 : 5), slow = tidy(Math.max(2, Math.min(s * r.in(0.5, 0.8), s - 1)), 0.5), quick = tidy(s * r.in(1.15, 1.6), 0.5); if (wait < 20) return null;
    return { p: two ? [h, q, 0, wait, reach, slow, Math.max(slow + 2, quick), 0.1] : [h, q, s, wait, reach], start: two ? [0, slow] : [0] };
  },
  sling(r) {
    const [id, F, T, push, inn] = r.of([['jupiter', [6, 7, 8, 9, 11, 14], [80, 100, 120], [600, 800, 1000, 1500], [0.05, 0.1, 0.15, 0.2, 0.3]], ['saturn', [11, 12, 14, 17, 20], [100, 150, 200], [200, 300, 400, 600], [0.1, 0.2, 0.3]], ['uranus', [20.5, 22, 25, 30], [150, 200, 300], [40, 60, 100, 150], [0.1, 0.2, 0.3, 0.5]], ['neptune', [31, 33, 36, 42], [150, 200, 300], [40, 60, 100, 150], [0.1, 0.2, 0.3, 0.5]]]);
    const far = r.of(F), days = r.of(T), most = r.of(push), want = r() < 0.6 ? 'out' : 'in', off = Number((r.in(-0.7, 0.7) * (most * days * 86.4e-6)).toPrecision(2)); if (Math.abs(off) < 0.1) return null;
    return { p: [id, far, days, off, want, want === 'in' ? r.of(inn) : 0, most, most === 800 ? 20 : tidy(most / 50, most >= 500 ? 5 : 1)], start: [0] };
  },
  zone(r) {
    const which = r.of([...Object.keys(NAMED), '1@8', '1@9', '1@10', '1@11', '1@11.5', '1@12', '1@12.2', '1@12.3', ...[0.15, 0.2, 0.25, 0.3, 0.35, 0.4, 0.45, 0.5, 0.6].flatMap((m) => [1, 5, 9].map((a) => `${m}@${a}`)), ...[0.7, 0.75, 0.8, 0.85, 0.9].flatMap((m) => [1, 5, 9].map((a) => `${m}@${a}`)), ...[1.1, 1.15, 1.2].flatMap((m) => [0.5, 2, 4].map((a) => `${m}@${a}`)), '1.3@1', '1.3@2.5', '1.4@1', '1.4@2']);
    const own = NAMED[which], s = starOf(which), z = zoneOf(s.L, s.T); if (!z || z.rough && !own || s.T < 2500) return null;
    const mid = Math.sqrt(z.inner * z.outer), round = Math.sqrt((GM * s.mass) / mid) * KMS, two = r() < 0.55, at = Number((mid * r.in(0.8, 1.22)).toPrecision(2)), step = round > 60 ? 2 : round > 20 ? 1 : 0.5, fast = tidy(round * (two ? r.in(1.35, 1.8) : r.in(1.5, 2.8)), step * 10), s1 = [0.001, 0.002, 0.005, 0.01, 0.02, 0.05, 0.1, 0.2, 0.5, 1].find((x) => z.outer * 2 < x * 80), far = tidy(z.outer * r.in(1.3, 1.8), s1 * 10);
    return { p: two ? [which, 0, far, s1, fast, step] : [which, at, 0, 0, fast, step], start: two ? [far, 0] : [0] }; // far away and at rest: the first try shows Earth falling
  },
  star(r, ms) {
    const m = r.of([0.2, 0.3, 0.5, 0.8, 1, 1.5, 2, 3, 5]), turn = 10 * Math.floor(r() * 36), to = r.of([25, 30, 40, 50]), p = [m, turn, 'none', 1, to, 0.5], q = KINDS.star(ms, p, [to], 3), seen = new Map();
    for (let x = 1; x <= to; x += 1) { const s = play(q, { near: x }, q.end / 100), lost = s.lost.join('+'); if (!seen.has(lost)) seen.set(lost, []); seen.get(lost).push(x); }
    const fit = [...seen].filter(([k, v]) => k && k.split('+').length < 7 && v.length >= 2 && v.length <= to * 0.16 && v[0] > 2 && v.at(-1) < to - 2); if (!fit.length) return null; return { p: [m, turn, r.of(fit)[0], 1, to, 0.5], start: [to] };
  },
  moon(r) {
    const [id, near] = r.of([['moon', [22000, 25000, 30000, 35000, 40000]], ['io', [130000, 135000, 140000, 150000]], ['europa', [140000, 150000, 160000, 180000]], ['ganymede', [165000, 180000, 200000, 250000]], ['callisto', [170000, 200000, 250000, 300000]], ['titan', [115000, 130000, 150000, 170000]]]), ring = r() < 0.2, most = r.of([70, 80, 90, 100]);
    return { p: [id, ring ? 'ring' : 'pass', ring ? 0 : r.of(near), most, 1], start: [most] };
  },
  lighter(r, ms) {
    const all = skyAt(ms), s = all[0], f = PLANETS.map((id) => { const g = all.filter((b) => b.id === id || b.parent === id), M = g.reduce((q, b) => q + b.m, 0), of = (k) => [0, 1, 2].map((i) => g.reduce((q, b) => q + b[k][i] * b.m, 0) / M - s[k][i]); return [id, 100 * (1 - (Math.hypot(...of('vel')) ** 2 * Math.hypot(...of('pos'))) / 2 / GM)]; }).sort((a, b) => a[1] - b[1]);
    const cuts = []; for (let i = 0; i < 7; i++) if (f[i + 1][1] - f[i][1] > 1.6) cuts.push(i + 1); if (!cuts.length) return null; const n = r.of(cuts), go = f.slice(0, n).map((x) => x[0]), from = r.of([10, 20, 25, 30]), to = r.of([70, 75, 80, 90]);
    return { p: [PLANETS.filter((id) => go.includes(id)).join('+'), 0, from, to, 0.5], start: [from] };
  },
  shot(r) { const two = r() < 0.45, R = r.of([8000, 10000, 12000, 15000, 18000, 20000, 25000, 30000]); return { p: two ? [0, R, 10.8, r.of([11.5, 11.8, 12, 12.5])] : [tidy(r.in(11.09, 12.2), 0.05), R], start: two ? [0, 10.8] : [0] }; },
};
/** What the visitor would call the same puzzle. */
export const same = (kind, p) => `${kind}:${{ year: () => [p[0], Math.round((p[1] + p[2]) / 2)], out: () => [p[0], p[1]], launch: () => [p[0], p[1], p[2], p[4]], sling: () => [p[0], p[4], p[5], p[2], p[3]], zone: () => [p[0], p[1]], star: () => [p[0], p[2]], moon: () => p.slice(0, 3), lighter: () => [p[0]], shot: () => [p[0], p[1]] }[kind]().join(',')}`;
/** A proposal for a kind on a day, measured. */
export function propose(kind, ms, r) {
  const c = LOTS[kind](r, ms); if (!c) return null; let p = KINDS[kind](ms, c.p, c.start, true), o = { most: kind === 'star' ? 60 : undefined, looks: kind === 'star' ? 100 : undefined }, m = measure(p, r, o); if (!m.way) return { no: c.p.join(',') };
  if (kind === 'launch' && c.p[2]) { p = KINDS[kind](ms, c.p, c.start, true, m.way); m = measure(p, r); } return { kind, ...c, m };
}

// ---------------------------------------------------------------- which kind on which day
export const DAYS = 2 + 7 * WEEKS, GOAL = [4.9, 2.8, 3.1, 3.4, 3.7, 4.1, 4.5]; // how many tries the simple player should need, Sunday first
const SHARE = { year: 1.1, shot: 1.1, launch: 0.95, sling: 1.1, zone: 1.1, star: 0.9, out: 0.5, moon: 0.25, lighter: 0.05 }, NOT = { out: [1, 2], moon: [0, 5, 6] };
/** The kinds in a mixed order: none again within four days, the hard ones not early in the week. */
export function plan() {
  const r = dice(2026), out = [], owed = Object.fromEntries(Object.keys(SHARE).map((k) => [k, r()])), kinds = Object.keys(SHARE);
  for (let n = 0; n < DAYS; n++) {
    const wd = new Date(FIRST + n * MS).getUTCDay(); for (const k of kinds) owed[k] += SHARE[k] / 7; const free = kinds.filter((k) => !out.slice(-4).includes(k) && !NOT[k]?.includes(wd));
    free.sort((a, b) => owed[b] - owed[a]); const k = free[Math.floor(r() * Math.min(2, free.length))]; owed[k] -= 1; out.push(k);
  }
  return out;
}
/** With every body in it, and in steps like those of a slow and of a fast screen, the answer must still be an answer; where the dials stand at first must not be one, nor their ends. */
export function sound(c, ms) {
  const p = KINDS[c.kind](ms, c.p, c.start, false, c.m.way), v = (a) => Object.fromEntries(p.dials.map((d, i) => [d.id, a[i]]));
  const lost = (a) => play(p, v(a), p.end / 900).done !== 'won', ends = p.dials.reduce((all, d) => all.flatMap((a) => [[...a, d.min], [...a, d.max]]), [[]]);
  return lost(c.start) && ends.every(lost) && [240, 900, 2100].every((k) => play(p, v(c.m.way), p.end / k).done === 'won');
}
const short = (x) => (typeof x === 'string' ? x.split('+').map((w) => (PLANETS.includes(w) || MOONS.includes(w) ? w.slice(0, 2) : w)).join('+') : x);
/** The best of some proposals for one day. `used`: what was asked on other days. */
function choose(n, kinds, used, tries = 14) {
  const ms = FIRST + n * MS, wd = new Date(ms).getUTCDay(), goal = n < 2 ? 3.2 : GOAL[wd];
  for (const kind of kinds) {
    const r = dice(1000 * n + kind.length * 7 + kind.charCodeAt(1)); let best = null;
    for (let i = 0; i < tries; i++) { if (best && i > 6 && ['launch', 'star', 'out'].includes(kind)) break; const c = propose(kind, ms, r); if (!c?.m || !fair(c.m) || used.has(same(kind, c.p))) continue; const off = Math.abs(c.m.tries - goal); if (best && off >= best.off) continue; if (!sound(c, ms)) continue; best = { ...c, off }; if (off < (i < 4 ? 0.35 : i < 7 || !['launch', 'star', 'out'].includes(kind) ? 0.6 : 9)) break; }
    if (best) return { n, kind, p: best.p, start: best.start, way: best.m.way, blind: Number(best.m.blind.toFixed(3)), tries: Number(best.m.tries.toFixed(2)), slow: best.m.slow };
  }
  return null;
}
/** What else could be asked on this day: first what was not asked, and will not be, for the longest time; never the same kind two days running. */
const others = (all, n) => { const wd = new Date(FIRST + n * MS).getUTCDay(), gap = (k) => { for (let d = 1; d < 9; d++) if (all[n - d] === k || all[n + d] === k) return d; return 9; }; return [...(gap(all[n]) > 1 ? [all[n]] : []), ...['year', 'shot', 'sling', 'zone', 'star', 'launch'].filter((k) => k !== all[n] && gap(k) > 1 && !NOT[k]?.includes(wd)).sort((a, b) => gap(b) - gap(a))]; };

// ---------------------------------------------------------------- run
const [what, one, two] = process.argv.slice(2);
if (what === 'pilot') for (const kind of one ? [one] : Object.keys(LOTS)) {
  const r = dice(7), c = performance.now(); let ok = 0, all = 0; const T = [];
  for (let i = 0; i < Number(two ?? 24); i++) { const q = propose(kind, FIRST + MS * Math.floor(r() * 740), r); all++; if (!q?.m) { console.log(kind, 'nothing', q?.no ?? ''); continue; } const f = fair(q.m); if (f) { ok++; T.push(q.m.tries); } console.log(kind, f ? 'FAIR' : '    ', q.p.join(','), `blind ${(q.m.blind * 100).toFixed(1)}% room ${q.m.room} hints ${q.m.hints.toFixed(2)} tries ${q.m.tries.toFixed(1)} slow ${q.m.slow} edge ${q.m.edge} way ${q.m.way}`); }
  console.log(`${kind}: ${ok} of ${all} fair, tries ${T.sort((a, b) => a - b).map((x) => x.toFixed(1)).join(' ')}, ${((performance.now() - c) / all / 1000).toFixed(1)} s each`);
}
const CACHE = new URL('../.cache/', import.meta.url), part = (i) => new URL(`daily-${i}.json`, CACHE); if (what) mkdirSync(CACHE, { recursive: true });
if (what === 'make') {
  const all = plan(), used = new Set(), done = [], [i, N] = [Number(one), Number(two)], c0 = performance.now(), last = Number(process.argv[5] ?? DAYS); try { done.push(...JSON.parse(readFileSync(part(i), 'utf8'))); for (const d of done) used.add(same(d.kind, d.p)); } catch { /* a fresh start */ }
  for (let n = 0; n < last; n++) { if (Math.floor((n + 5) / 7) % N !== i || done.some((d) => d.n === n)) continue; const d = choose(n, others(all, n), used); if (!d) { console.log(`day ${n + 1}: nothing fair for ${all[n]}`); continue; } used.add(same(d.kind, d.p)); done.push(d); writeFileSync(part(i), JSON.stringify(done)); console.log(`${((performance.now() - c0) / 1000).toFixed(0)} s, day ${n + 1}: ${same(d.kind, d.p)} ${d.kind === all[n] ? '' : `(not ${all[n]}) `}blind ${(d.blind * 100).toFixed(1)}%, ${d.tries} tries`); }
}
/** All parts together. Two parts may have found the same question: then only the first stays, and the other day is open again. */
function gather() {
  const seen = new Set(), keep = [], all = plan();
  for (let i = 0; i < 400; i++) { let days = []; try { days = JSON.parse(readFileSync(part(i), 'utf8')); } catch { continue; } for (const d of days) { const k = same(d.kind, d.p); if (seen.has(k) || keep.some((q) => q.n === d.n)) continue; seen.add(k); keep.push(d); all[d.n] = d.kind; } }
  return { keep, seen, all, open: Array.from({ length: DAYS }, (_, n) => n).filter((n) => !keep.some((d) => d.n === n)) };
}
/** The open days, once more, with everything known that is asked elsewhere: part I of N of round R (1, 2, ...). */
if (what === 'fill') {
  const [i, N, R] = [Number(one), Number(two), Number(process.argv[5] ?? 1)], { seen, all, open } = gather(), done = [], c0 = performance.now(); console.log(`${open.length} open days`);
  for (const n of open.filter((_, k) => k % N === i)) { const d = choose(n, others(all, n), seen, 20); if (!d) { console.log(`day ${n + 1}: nothing`); continue; } seen.add(same(d.kind, d.p)); all[n] = d.kind; done.push(d); writeFileSync(part(100 * R + i), JSON.stringify(done)); console.log(`${((performance.now() - c0) / 1000).toFixed(0)} s, day ${n + 1}: ${same(d.kind, d.p)}, ${d.tries} tries`); }
}
/** The list as it goes into the page: one line a day. Names are cut to two letters, src/daily.ts puts them back. */
if (what === 'join') {
  const { keep, seen, all } = gather();
  for (let n = 0; n < DAYS; n++) { if (keep.some((d) => d.n === n)) continue; const d = choose(n, others(all, n), seen, 20); if (!d) { console.log(`day ${n + 1}: nothing`); continue; } seen.add(same(d.kind, d.p)); all[n] = d.kind; keep.push(d); console.log(`day ${n + 1} once more: ${same(d.kind, d.p)}`); }
  for (const d of keep) KINDS[d.kind](FIRST + d.n * MS, d.p, d.start, true).dials.forEach((x, i) => { d.way[i] = tidy(x.min + Math.round((d.way[i] - x.min) / x.step) * x.step, x.step); }); // on a step of its dial
  keep.sort((a, b) => a.n - b.n); writeFileSync(new URL('daily-all.json', CACHE), JSON.stringify(keep)); if (keep.length !== DAYS) { console.log(`${DAYS - keep.length} days are missing`); process.exit(1); }
  const text = keep.map((d) => [d.kind, d.p.map(short).join(','), d.start.join(','), d.way.join(',')].join(';')).join('\n');
  writeFileSync(new URL('../src/daily-list.ts', import.meta.url), `// Made by tools/daily.mjs, which played every one of these puzzles through before it wrote it down. Do not change by hand.\n// One line a day from 2026-12-26 on: the kind; what is asked; where the dials stand at first; one setting that works.\nexport const LIST = \`${text}\`;\n`);
  console.log(`${keep.length} days, ${(text.length / 1024).toFixed(1)} KB`);
}
if (what === 'table') { // for docs/daily.md
  const days = JSON.parse(readFileSync(new URL('daily-all.json', CACHE), 'utf8')), mean = (a) => a.reduce((x, y) => x + y, 0) / a.length, row = (name, a) => console.log(`| ${name} | ${a.length} | ${(100 * Math.min(...a.map((d) => d.blind))).toFixed(1)} to ${(100 * Math.max(...a.map((d) => d.blind))).toFixed(1)}%, mostly ${(100 * mean(a.map((d) => d.blind))).toFixed(1)}% | ${mean(a.map((d) => d.tries)).toFixed(1)} (${Math.min(...a.map((d) => d.tries)).toFixed(1)} to ${Math.max(...a.map((d) => d.tries)).toFixed(1)}) | ${Math.max(...a.map((d) => d.slow))} |`);
  for (const k of Object.keys(LOTS)) row(k, days.filter((d) => d.kind === k)); ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'].forEach((w, i) => row(w, days.filter((d) => new Date(FIRST + d.n * MS).getUTCDay() === i)));
}
/** Every day of the finished list once more, now with every body in it and as a page would play it. */
if (what === 'prove') {
  const { puzzle, DAYS: N } = await import('../src/daily.ts'), bad = []; let wins = 0, same2 = 0, asked = 0, thin2 = 0, cost = 0, steps = 0, c0 = performance.now(); const took = {};
  const go = (p, v, fps, r) => { // frames of uneven length, and slower where the page is slower
    const w = new World(p.build(v), 60), j = p.judge(v), c = performance.now(); let s = j(w), k = 0; while (!s.done && w.t < p.end * 1.5) { w.advance((p.pace * (s.slow ?? 1) * (r ? r.in(0.4, 1.6) : 1)) / fps); s = j(w); k++; }
    if (fps === 60) { cost += performance.now() - c; steps += k; } s.sec = k / fps; return s;
  };
  const only = process.argv[5]?.split(',').map(Number); // some days only
  for (let n = Number(one) + 1; n <= N; n += Number(two)) {
    if (only && !only.includes(n)) continue; const r = dice(n), d = puzzle(n), p = d.puzzle, t = puzzle(n, true).puzzle, first = Object.fromEntries(p.dials.map((x) => [x.id, x.value])), say = (x) => bad.push(`day ${n} ${d.title}: ${x}`);
    for (const fps of [10, 30, 60, 144]) if (go(p, d.way, fps, fps === 30 ? r : null).done !== 'won') say(`the known answer does not win at ${fps} pictures a second`); else wins++;
    if (go(p, first, 60).done === 'won') say('it is won before a dial is turned');
    for (const end of p.dials.length < 2 ? [{ [p.dials[0].id]: p.dials[0].min }, { [p.dials[0].id]: p.dials[0].max }] : [0, 1, 2, 3].map((k) => Object.fromEntries(p.dials.map((x, i) => [x.id, (k >> i) & 1 ? x.max : x.min])))) if (go(p, end, 60).done === 'won') say(`the end of a dial wins: ${JSON.stringify(end)}`);
    for (let k = 0; k < 2; k++) { const v = Object.fromEntries(p.dials.map((x) => [x.id, tidy(r.in(x.min, x.max), x.step)])), a = go(p, v, 12, r), b = go(p, v, 120), c = go(t, v, 60); asked++; (took[d.id] ??= []).push(b.sec); if (a.done === b.done && String(a.turn) === String(b.turn)) same2++; else say(`${JSON.stringify(v)}: ${a.done} ${a.turn} at 12, ${b.done} ${b.turn} at 120 pictures a second`); if ((b.done === 'won') === (c.done === 'won')) thin2++; }
    if (n % 20 === Number(one) % 20) console.log(`day ${n}, ${((performance.now() - c0) / 1000).toFixed(0)} s, ${bad.length} remarks`);
  }
  console.log(`${wins} wins of the known answer; the same outcome at 12 and at 120 pictures a second for ${same2} of ${asked} other settings; with fewer bodies the same winner for ${thin2} of ${asked}`); for (const b of bad) console.log(b);
  for (const [k, a] of Object.entries(took)) { a.sort((x, y) => x - y); console.log(`${k}: a try takes ${a[0].toFixed(0)} to ${a.at(-1).toFixed(0)} s, mostly ${a[a.length >> 1].toFixed(0)}`); }
  console.log(`one step and its judgement: ${(cost / steps).toFixed(2)} ms`);
}
