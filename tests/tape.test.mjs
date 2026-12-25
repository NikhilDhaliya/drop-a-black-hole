// The film of an experiment (src/tape.ts): a second look must show what the first one showed. Run: node --test tests/tape.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { Tape, between } from '../src/tape.ts';
import { World, solarSystem, mainStar } from '../src/physics/world.ts';
import { EXPERIMENTS } from '../src/physics/experiments.ts';
import { makeTrack } from '../src/physics/star.ts';

const DT = 1 / 60, WHEN = Date.UTC(2026, 11, 25);
const apart = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
/** An experiment that is filmed for some seconds, as the page does it; `seen` is what every picture showed. */
function film(id, params, seconds, rate, each) {
  const w = new World(solarSystem(WHEN), 1500), x = EXPERIMENTS.find((q) => q.id === id); x.apply(w, params, { track: makeTrack(1), age: 4.57e9 });
  const sim = { pin: null, rate }, tape = new Tape(() => ({ ...sim })), log = [], seen = []; let told = 0; tape.start(); tape.add(0, w, log, mainStar(w)?.pos ?? null);
  for (let i = 0; i < seconds / DT; i++) {
    w.advance(sim.rate * DT); for (; told < w.events.length; told++) log.push({ when: '', text: w.events[told].kind, t: w.events[told].t, mark: `${w.events[told].id} ${w.events[told].kind}` });
    each?.(i, w, sim, tape); tape.add(DT, w, log, mainStar(w)?.pos ?? null); seen.push({ f: tape.film, t: w.t, at: w.bodies.map((b) => ({ id: b.id, pos: [...b.pos], m: b.m })), events: w.events.length, crumbs: w.debris.n });
  }
  return { w, tape, seen, log };
}
/** One picture of a second look. */
const show = (tape, w, playing) => { const a = tape.aim(DT, playing, w.t); if (a.key) w.back(a.key.world); if (a.years > 0) w.advance(a.years); return a; };
const same = (w, s, tol, what) => { assert.deepEqual(w.bodies.map((b) => b.id), s.at.map((b) => b.id), `${what}: the same bodies`); for (const b of w.bodies) { const o = s.at.find((q) => q.id === b.id), size = Math.hypot(...o.pos) + 1e-3; assert.ok(apart(b.pos, o.pos) < tol * size, `${what}: ${b.name} is ${apart(b.pos, o.pos)} AU off`); assert.ok(Math.abs(b.m / o.m - 1) < 1e-9, `${what}: ${b.name} weighs the same`); } }; // a hole may have eaten a crumb more or less

test('keep and back: a world comes back exactly, crumbs and all, and goes on as it did', () => {
  const w = new World(solarSystem(WHEN), 1500); EXPERIMENTS.find((q) => q.id === 'moon-ring').apply(w, {}, { track: makeTrack(1), age: 4.57e9 }); for (let i = 0; i < 40; i++) w.advance(2e-5);
  assert.ok(w.debris.n > 100); const k = w.keep(), twin = w.clone(), pos = w.debris.pos.slice(0, 3 * w.debris.n), n = w.debris.n; for (let i = 0; i < 20; i++) { w.advance(3e-5); twin.advance(3e-5); }
  const after = w.bodies.map((b) => [...b.pos]); assert.deepEqual(twin.bodies.map((b) => [...b.pos]), after); w.back(k); assert.equal(w.debris.n, n); assert.deepEqual(w.debris.pos.slice(0, 3 * n), pos); assert.equal(w.t, k.t);
  for (let i = 0; i < 20; i++) w.advance(3e-5); assert.deepEqual(w.bodies.map((b) => [...b.pos]), after); assert.deepEqual(k.debris, undefined);
});
for (const [id, params, seconds, rate, tol] of [['three-suns', {}, 12, 6 / 365.25, 2e-4], ['hole', { size: 3e6, distance: 1.2 }, 12, 6 / 365.25, 2e-4], ['second-sun', {}, 10, 0.25, 2e-3]])
  test(`${id}: every moment is there again, the second look runs like the first, and the end is the end`, () => {
    const { w, tape, seen, log } = film(id, params, seconds, rate), events = w.events.length, last = seen.at(-1);
    for (const part of [0.83, 0.31, 0.32, 0.6, 0.02]) {
      const s = seen[Math.floor(part * seen.length)]; tape.seek(s.f, w); assert.ok(tape.past); show(tape, w, false); assert.ok(Math.abs(w.t - s.t) <= 1.5 * rate * DT, `${part}: the year`);
      const near = seen.reduce((a, q) => (Math.abs(q.t - w.t) < Math.abs(a.t - w.t) ? q : a)); same(w, near, Math.max(tol, 40 * rate * DT), `at ${part}`); assert.ok(Math.abs(w.events.length - s.events) <= 1); assert.equal(tape.logAt(w.t).length, w.events.filter((e) => e.t <= w.t).length);
    }
    let n = 0; while (tape.past && n++ < 5000) show(tape, w, true); assert.ok(Math.abs(n * DT - 0.98 * seconds) < 0.3, `it took ${n * DT} s`);
    assert.equal(w.t, last.t); same(w, last, 1e-15, 'the end'); assert.equal(w.events.length, events); assert.equal(tape.end, last.f); assert.equal(log.length, events);
  });
test('something is changed in the past: what came after is gone, what was before stays', () => {
  const { w, tape } = film('hole', { size: 3e6, distance: 1.2 }, 10, 6 / 365.25), marks = tape.marks.length; assert.ok(marks > 2);
  const f = tape.marks[1].f + 0.05; tape.seek(f, w); show(tape, w, false); tape.cut(w.t); assert.equal(tape.past, false); assert.equal(tape.end, f); assert.ok(tape.marks.length >= 2 && tape.marks.length < marks); assert.ok(tape.keys.every((k) => k.f <= f)); assert.ok([...tape.rows.values()].every((r) => r.to < tape.columns && Number.isNaN(r.far[2 * tape.columns])));
  tape.touch('You move Earth'); w.body('earth') ? (w.body('earth').vel = [0, 0, 0]) : 0; tape.add(0, w, [], null); assert.ok(tape.keys.at(-1).changed); assert.equal(tape.marks.at(-1).label, 'You move Earth'); w.advance(0.01); tape.add(DT, w, [], null); assert.ok(tape.end > f && tape.yearsAt(tape.end) === w.t);
});
test('a change is there again at its own moment, and a dial that is turned is one change', () => {
  let earth; const { w, tape } = film('gravity-double', {}, 6, 3 / 365.25, (i, world, sim, t) => { if (i >= 180 && i < 220) { world.body('earth').m = 1e-5 * (i - 170); t.touch('You change Earth'); } earth = world.body('earth').m; });
  assert.deepEqual(tape.marks.filter((m) => m.own).map((m) => m.label), ['You change Earth']); tape.seek(2.9, w); show(tape, w, false); assert.ok(w.body('earth').m < 4e-6); tape.seek(3.9, w); show(tape, w, false); assert.equal(w.body('earth').m, earth);
});
test('a long film is thinned out and still right; it never grows without end', () => {
  const w = new World(solarSystem(WHEN), 100), tape = new Tape(() => ({ pin: null, rate: 0.02 })), seen = []; tape.start();
  for (let i = 0; i < 9000; i++) { w.advance(0.02 * 0.05); tape.add(0.05, w, [], mainStar(w).pos); if (i % 500 === 0) seen.push({ f: tape.film, t: w.t, at: w.bodies.map((b) => ({ id: b.id, pos: [...b.pos], m: b.m })) }); }
  assert.ok(tape.keys.length <= 1201 && tape.columns <= 1600, `${tape.keys.length} moments, ${tape.columns} columns`); assert.equal(tape.keys[0].f, 0.05);
  for (const s of seen.slice(1)) { assert.ok(Math.abs(tape.yearsAt(s.f) - s.t) < 1e-3, 'years'); assert.ok(Math.abs(tape.filmAt(s.t) - s.f) < 0.1, 'film'); tape.seek(tape.filmAt(s.t), w); show(tape, w, false); same(w, s, 0.02, `after ${s.f} s`); }
  const r = tape.rows.get('mercury'); for (let c = r.from; c <= r.to; c++) assert.ok(r.far[2 * c] > 0.3 && r.far[2 * c + 1] < 0.47 && r.far[2 * c] <= r.far[2 * c + 1]);
});
test('faster or slower than the first time', () => {
  const { w, tape } = film('second-sun', {}, 6, 0.1); tape.seek(0, w); show(tape, w, true); tape.speed = 4; let n = 0; while (tape.past && n++ < 2000) show(tape, w, true); assert.ok(Math.abs(n * DT - 1.5) < 0.1, `${n * DT}`);
});
test('the way between two moments follows the real one', () => {
  const w = new World(solarSystem(WHEN), 100), a = w.keep(), years = 12 / 365.25, all = []; for (let i = 0; i < 8; i++) { w.advance(years / 8); all.push(w.bodies.map((b) => [...b.pos])); }
  let i = 0; for (const q of between(a, w.keep())) { q.forEach((b, j) => { if (b.kind === 'planet') assert.ok(apart(b.pos, all[i][j]) < 0.004, `${b.name} ${apart(b.pos, all[i][j])}`); }); i++; } assert.equal(i, 8);
});

// ---- faults that were found by looking for them (25 December 2026)
const small = () => new World(solarSystem(WHEN).filter((b) => ['sun', 'earth', 'mars', 'jupiter', 'saturn'].includes(b.id)), 60);
test('a second look never stops where time was made to run faster', () => {
  for (let k = 0; k < 40; k++) {
    const w = small(), tape = new Tape(() => ({ pin: null, rate: 1 })); tape.start(); tape.add(0, w, [], null);
    for (let i = 0; i < 360; i++) { w.advance((i < 170 + k ? 0.008 : 0.09) * DT); tape.add(DT, w, [], null); }
    tape.seek(1.1 + 0.013 * k, w); let n = 0; while (tape.past && n++ < 1200) { const a = tape.aim(DT * (0.9 + 0.2 * ((n * 7919) % 13) / 13), true, w.t); if (a.key) w.back(a.key.world); if (a.years > 0) w.advance(a.years); } assert.equal(tape.past, false, `try ${k}: stands still at ${tape.film} s of ${tape.end}`);
  }
});
test('the same change once more at an earlier moment has its mark, and after the way back to now the last moments are there for the paths', () => {
  const w = small(), tape = new Tape(() => ({ pin: null, rate: 1 })), run = (s) => { for (let i = 0; i < s / DT; i++) { w.advance(0.05 * DT); tape.add(DT, w, [], null); } }; tape.start(); tape.add(0, w, [], null); run(4); tape.touch('You move Mars'); run(3);
  tape.seek(1, w); show(tape, w, false); const back = tape.before(150).length; tape.seek(tape.end, w); show(tape, w, true); assert.equal(tape.past, false); assert.ok(tape.before(150).length > back + 10);
  tape.seek(2, w); show(tape, w, false); tape.cut(w.t); tape.touch('You move Mars'); tape.add(0, w, [], null); assert.deepEqual(tape.marks.map((m) => [m.label, Math.round(m.f)]), [['You move Mars', 2]]);
});
test('changes one after the other all stay on a film that is thinned out; of a dial that is turned the first and the last do', () => {
  const w = small(), tape = new Tape(() => ({ pin: null, rate: 1 })), run = (s) => { for (let i = 0; i < s / 0.05; i++) { w.advance(1e-4); tape.add(0.05, w, [], null); } }; tape.start(); tape.add(0, w, [], null); run(2); const at = [];
  for (const id of ['mars', 'jupiter', 'saturn']) { w.remove(id); tape.touch(); run(0.8); at.push([id, tape.film - 0.3]); }
  for (let i = 0; i < 60; i++) { w.body('earth').m = 1e-5 * (i + 1); tape.touch('You change Earth'); tape.add(0.05, w, [], null); } const turned = tape.film; run(1400); assert.ok(tape.keys.length <= 1201); assert.ok(tape.keys.filter((k) => k.changed).length < 20);
  for (const [id, f] of at) { tape.seek(f, w); show(tape, w, false); assert.equal(w.body(id), undefined, `${id} is still gone`); } tape.seek(turned + 0.2, w); show(tape, w, false); assert.ok(Math.abs(w.body('earth').m - 6e-4) < 1e-12);
});
