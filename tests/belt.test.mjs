// The asteroids: where an orbit puts them, whether that is where NASA has them, how well the files hold an orbit, and what is in the files.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileOf, LIST, NUMBERS, pack, PART, PARTS, sinceList, squeeze, stateAt, STEP, unfold, unpack } from '../src/physics/belt.ts';
import { solarSystem } from '../src/physics/world.ts';
import { GM } from '../src/types.ts';
const DAY0 = Date.UTC(2000, 0, 1, 12) + LIST.epoch * 864e5; // the day of the list
const near = (x, y, by, what) => assert.ok(Math.abs(x - y) <= by, `${what}: ${x} is not ${y} within ${by}`), len = (v) => Math.hypot(...v), apart = (a, b) => len(a.map((x, k) => x - b[k])), deg = Math.PI / 180;
const file = (part) => { const b = readFileSync(new URL(`../public${fileOf(part)}`, import.meta.url)); return b.buffer.slice(b.byteOffset, b.byteOffset + b.length); };
const first = unfold(file(0)), all = Array.from({ length: PART }, (_, k) => unpack(first.data, NUMBERS * k)); // the 131,072 brightest

test('an orbit gives the right distance, speed and time for a turn', () => {
  const o = { a: 2.7, e: 0.3, i: 0.2, node: 1, peri: 2, mean: 0, h: 15 }; near(len(stateAt(o, 0).pos), 2.7 * 0.7, 1e-12, 'nearest to the Sun'); const T = Math.sqrt(2.7 ** 3 / (GM / (4 * Math.PI ** 2))); near(len(stateAt(o, T / 2).pos), 2.7 * 1.3, 1e-9, 'farthest'); near(apart(stateAt(o, T).pos, stateAt(o, 0).pos), 0, 1e-9, 'back after one turn');
  for (const t of [0.3, 1.7, 26.9]) { const s = stateAt(o, t), h = 1e-5, a = stateAt(o, t - h).pos, b = stateAt(o, t + h).pos; near(len(s.vel) ** 2 / 2 - GM / len(s.pos), -GM / 5.4, 1e-9, 'energy'); near(len(s.vel.map((v, k) => v - (b[k] - a[k]) / (2 * h))), 0, 1e-5, 'speed is how the place changes'); }
  near(sinceList(DAY0), 0, 1e-12, 'the day of the list'); near(sinceList(DAY0 + 365.25 * 864e5), 1, 1e-12, 'a year later');
});
test('they are where NASA says they are', () => { // JPL Horizons, seen from the Sun, AU; days are Julian dates. Without the swing that Jupiter gives them 911 would be 0.64 AU off after ten years
  for (const [name, a, e, i, day, at, by] of [
    ['Ceres', 2.7655526, 0.0796923, 10.58803, 2461401.5, [-0.631551, 2.526721, 0.196322], 0.003], ['Vesta', 2.361366, 0.0902037, 7.14393, 2461401.5, [1.980977, 1.53509, -0.286787], 0.004], ['Eros', 1.4582437, 0.222878, 10.82855, 2461401.5, [0.891461, -1.54328, -0.025296], 0.002],
    ['Hilda', 3.9683768, 0.1384847, 7.83139, 2461401.5, [1.198482, 4.329648, -0.275198], 0.003], ['Ceres, ten years on', 2.7655526, 0.0796923, 10.58803, 2464853.5, [-1.487824, 2.07934, 0.341963], 0.06], ['Achilles, ten years on', 5.215907, 0.1481175, 10.31508, 2464853.5, [-3.443719, 3.105506, -0.020737], 0.02], ['Agamemnon, ten years on', 5.2867306, 0.0666811, 21.75361, 2464853.5, [-2.805716, 4.110851, 1.102127], 0.05], ['Hilda, ten years on', 3.9683768, 0.1384847, 7.83139, 2464853.5, [-2.652637, 3.335436, -0.577624], 0.1],
  ]) { const o = all.find((o) => Math.abs(o.a - a) < 2e-4 * a && Math.abs(o.e - e) < 5e-4 && Math.abs(o.i / deg - i) < 0.05); assert.ok(o, `${name} is in the first file`); near(apart(stateAt(o, (day - 2451545 - LIST.epoch) / 365.25).pos, at), 0, by, name); }
});
test('the numbers are fine enough, and a file gives back what was put in', () => {
  let worst = 0; const n = 400, d = new Uint16Array(NUMBERS * n), was = []; for (let k = 0; k < n; k++) { const o = { a: 2 + k / 250, e: (k % 37) / 90, i: (k % 50) * deg, node: k * 1.7, peri: k * 2.3, mean: k * 0.9, h: 5 + (k % 200) / 10 }; was.push(o); pack(o, d, NUMBERS * k); worst = Math.max(worst, apart(stateAt(o, 0).pos, stateAt(unpack(d, NUMBERS * k), 0).pos)); } assert.ok(worst < 1.2e-3, `16 bits: ${worst} AU`);
  const back = unfold(squeeze(d).buffer), now = Array.from({ length: n }, (_, k) => unpack(back.data, NUMBERS * k)); worst = 0; let fall = 0; assert.equal(back.data.length, d.length);
  for (const o of was) { const p = stateAt(o, 0).pos, b = now.reduce((m, q) => (apart(stateAt(q, 0).pos, p) < apart(stateAt(m, 0).pos, p) ? q : m)); worst = Math.max(worst, apart(stateAt(b, 0).pos, p)); assert.ok(Math.abs(b.h - o.h) < 0.2, 'brightness'); } assert.ok(worst < 6e-3, `in the file: ${worst} AU`);
  now.forEach((o, k) => { if (k && o.a * (1 - o.e) < now[k - 1].a * (1 - now[k - 1].e) - 1e-3) fall++; }); assert.equal(fall, 0, 'those that come nearest to the Sun are first'); assert.throws(() => unfold(squeeze(d).buffer.slice(0, 900)), /cut short/);
});
test('the files hold the whole list, and say whose it is', () => {
  let n = 0, faint = -9; for (let k = 0; k < PARTS; k++) { const d = unfold(file(k)).data, here = d.length / NUMBERS; assert.ok(k === PARTS - 1 || here === PART, `file ${k} is full`); n += here; let h = 0, wrong = 0; for (let i = 0; i < here; i++) { const o = unpack(d, NUMBERS * i); h += o.h / here; if (!(o.a > 0.44 && o.a < 101 && o.a * (1 - o.e) > 0.02)) wrong++; } assert.ok(h > faint, `file ${k} is fainter than the one before`); faint = h; assert.equal(wrong, 0, `orbits in file ${k}`); } assert.equal(n, LIST.n); assert.ok(LIST.known - LIST.n < 500, 'hardly any are left out');
  const said = readFileSync(new URL(`../public${fileOf(0).replace(/[^/]+$/, 'README.txt')}`, import.meta.url), 'utf8'); for (const word of ['Minor Planet Center', 'https://www.minorplanetcenter.net/', LIST.n.toLocaleString('en-US')]) assert.ok(said.includes(word), `README.txt says ${word}`);
});
test('they are spread as Jupiter lets them be', () => {
  const small = unfold(file(7)).data, some = Array.from({ length: PART }, (_, k) => unpack(small, NUMBERS * k)), both = all.concat(some), part = (f) => both.filter(f).length / both.length;
  assert.ok(part((o) => o.a > 2.1 && o.a < 3.3) > 0.85, 'most are in the main belt'); for (const [a, w] of [[2.502, 0.004], [2.825, 0.004], [3.279, 0.008]]) assert.ok(part((o) => Math.abs(o.a - a) < w) < 0.2 * part((o) => Math.abs(o.a - a + 0.05) < w), `the gap at ${a} AU`);
  // Trojans stand 60 degrees before and behind Jupiter in its orbit. A Hilda is never near Jupiter when it is farthest from the Sun. Both must stay so
  const turn = (p) => Math.atan2(p[1], p[0]), off = (x) => Math.abs(Math.atan2(Math.sin(x), Math.cos(x))) / deg, T = all.filter((o) => o.a > STEP[0][0] && o.a < STEP[0][1] && o.e < 0.3), H = all.filter((o) => o.a > STEP[1][0] && o.a < STEP[1][1] && o.e > 0.1 && o.e < 0.35); assert.ok(T.length > 10_000 && H.length > 1000);
  for (const t of [0, 30, 150]) {
    const w = solarSystem(DAY0 + t * 365.25 * 864e5), sun = w.find((b) => b.id === 'sun').pos, J = turn(w.find((b) => b.id === 'jupiter').pos.map((x, k) => x - sun[k])), at = T.map((o) => off(turn(stateAt(o, t).pos) - J)).sort((a, b) => a - b); near(at[at.length >> 1], 60, 6, `the usual Trojan, ${t} years on`); assert.ok(at[at.length * 0.02 | 0] > 25, `Trojans keep away from Jupiter, ${t} years on: ${at[at.length * 0.02 | 0]}`);
    const far = H.filter((o) => { const p = len(stateAt(o, t).pos); return p > o.a * (1 + 0.93 * o.e); }).map((o) => off(turn(stateAt(o, t).pos) - J)).sort((a, b) => a - b); assert.ok(far[far.length * 0.05 | 0] > 25, `Hildas far from the Sun are far from Jupiter, ${t} years on: ${far[far.length * 0.05 | 0]}`);
  }
});
