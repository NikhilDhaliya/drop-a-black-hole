// The camera that needs no hand: everybody who matters is wholly in the picture, always, and it never jumps.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Director, across, axes, fitAll, holding, inside, past } from '../src/director.ts';
let seed = 7; const rnd = (a = 0, b = 1) => { seed = (seed * 16807) % 2147483647; return a + (b - a) * (seed / 2147483647); };
const lens = { x: 0.5, y: 0.3 }, dot = (a, b) => a.reduce((q, x, i) => q + x * b[i], 0);
test('right, up and back stand square on each other', () => { for (let i = 0; i < 50; i++) { const a = axes(rnd(-7, 7), rnd(-1.5, 1.5)); for (const [p, q] of [['back', 'right'], ['back', 'up'], ['right', 'up']]) assert.ok(Math.abs(dot(a[p], a[q])) < 1e-12); for (const k of ['back', 'right', 'up']) assert.ok(Math.abs(dot(a[k], a[k]) - 1) < 1e-12); } });
test('all fit, and a step closer they would not', () => {
  for (let i = 0; i < 400; i++) { const who = Array.from({ length: 1 + Math.floor(rnd(0, 5)) }, () => ({ pos: [rnd(-1, 1), rnd(-1, 1), rnd(-0.2, 0.2)].map((x) => x * 10 ** rnd(-3, 2)), r: 10 ** rnd(-5, -1) })), v = fitAll(who, rnd(-3, 3), rnd(-1.3, 1.3), lens);
    for (const q of who) assert.ok(inside({ ...q, r: q.r * 0.999999 }, v, { x: lens.x * 1.000001, y: lens.y * 1.000001 }), `case ${i}`);
    const { back } = axes(v.yaw, v.pitch); for (const q of who) assert.ok(v.dist > dot(q.pos.map((x, j) => x - v.at[j]), back) + q.r, 'outside of everything'); assert.ok(!who.every((q) => inside(q, { ...v, dist: v.dist - 1e-3 * v.dist }, lens)), `case ${i}: could be closer`); }
});
test('behind Earth, the Moon is seen past it, both whole', () => {
  const R = 6371, moon = { pos: [384400, 0, 0], r: 1737 }, earth = { pos: [0, 0, 0], r: R * 1.3 }, w = past(earth.pos, moon.pos, 0.35, 0.12), v = fitAll([earth, moon], w.yaw, w.pitch, lens);
  assert.ok(inside(earth, v, { x: lens.x * 1.0001, y: lens.y * 1.0001 }) && inside(moon, v, { x: lens.x * 1.0001, y: lens.y * 1.0001 })); assert.ok(v.dist < 12 * R, `${v.dist / R} radii away`);
  const { back } = axes(v.yaw, v.pitch); assert.ok(back[0] < -0.8, 'the camera is on the far side of Earth');
});
test('from the side, the way between two lies across the picture', () => { const a = [0, 0, 0], b = [1, 2, 0], w = across(a, b, 0.2), { right } = axes(w.yaw, w.pitch); assert.ok(Math.abs(dot(right, b)) / Math.hypot(...b) > 0.999); });
test('it glides: no jump in place, distance or turn when the shot changes, and it arrives', () => {
  const d = new Director(), A = { pos: [0, 0, 0], r: 1 }, B = { pos: [60, 5, 0], r: 0.3 }; let was = null;
  for (let i = 0; i < 900; i++) { const two = i > 300, v = d.next({ cut: two ? 'both' : 'one', who: two ? [A, B] : [A], anchor: A.pos, yaw: two ? 2.5 : 0.2, pitch: two ? 0.1 : 0.7 }, lens, 1 / 60);
    if (was) { assert.ok(Math.abs(Math.log(v.dist / was.dist)) < 0.09, `distance jumps at ${i}`); assert.ok(Math.abs(v.yaw - was.yaw) < 0.04); assert.ok(Math.hypot(...v.at.map((x, j) => x - was.at[j])) < 0.09 * v.dist, `place jumps at ${i}`); } was = v; }
  const end = fitAll([A, B], 2.5, 0.1, lens); assert.ok(Math.abs(was.dist / end.dist - 1) < 1e-3 && inside(A, was, { x: 0.501, y: 0.301 }) && inside(B, was, { x: 0.501, y: 0.301 }));
});
test('somebody who runs away stays in the picture', () => {
  const d = new Director(), sun = { pos: [0, 0, 0], r: 0.05 }; for (let i = 0; i < 1200; i++) { const t = i / 60, e = { pos: [1 + 0.4 * t, 0.3 * t, 0], r: 0.02 }, v = d.next({ cut: 'go', who: [sun, { ...e, r: 0.12 * Math.hypot(...e.pos) }], anchor: sun.pos, yaw: 0.3, pitch: 0.8 }, lens, 1 / 60); assert.ok(inside(e, v, lens), `lost after ${t} s`); }
});
test('from one planet to the whole system and back: on the way there is always somebody in the picture', () => {
  const d = new Director(), jup = { pos: [5.2, 0, 0], r: 0.0016 }, sun = { pos: [0, 0, 0], r: 1.7 }, wide = [sun, { ...jup, r: 0.5 }]; let was;
  for (let i = 0; i < 1500; i++) { const near = i < 300 || i > 900, v = d.next(near ? { cut: 'near', who: [jup], anchor: jup.pos, yaw: 0.4, pitch: 0.2 } : { cut: 'wide', who: wide, anchor: sun.pos, yaw: 0.4, pitch: 0.5 }, lens, 1 / 60);
    assert.ok(inside({ ...jup, r: jup.r / 2 }, v, lens), `Jupiter lost at ${i}`); if (was) assert.ok(Math.abs(Math.log(v.dist / was.dist)) < 0.16, `${i}`); was = v; }
});
test('on every step of a change of view the first one is wholly in the picture', () => {
  const phone = { x: 0.23, y: 0.35 }, R = 6371, earth = { pos: [0, 0, 0], r: R * 1.35 }, d = new Director();
  for (let i = 0; i < 900; i++) { const far = Math.max(9000, 384400 - i * 700), moon = { pos: [far, 0, 0], r: 1737 * 1.6 }, side = far < 45000, w = side ? across(earth.pos, moon.pos, 0.22) : past(earth.pos, moon.pos, 0.2, 0.16), v = d.next({ cut: side ? 'side' : 'behind', who: [side ? { ...earth, r: R * 2 } : earth, moon], anchor: earth.pos, ...w }, phone, 1 / 60); assert.ok(inside(earth, v, { x: phone.x * 1.0001, y: phone.y * 1.0001 }), `Earth cut off at ${i}`); }
});
test('a view that holds somebody already is not touched', () => { const v = fitAll([{ pos: [1, 2, 0], r: 0.1 }], 0.3, 0.4, lens); const w = holding({ pos: [1, 2, 0], r: 0.09 }, v, lens); assert.ok(Math.hypot(...w.at.map((x, i) => x - v.at[i])) < 1e-9); });
