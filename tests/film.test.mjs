// The films: time never goes back, every line fits, and the moments the words speak of are the ones on the screen.
import test from 'node:test'; import assert from 'node:assert/strict'; import { existsSync, readFileSync } from 'node:fs';
import { FILMS } from '../src/films/index.ts'; import { dark, guideAt, moment } from '../src/films/film.ts'; import { BIG_EVENTS } from '../mcp/tools.ts';
import { EXPERIMENTS } from '../src/physics/experiments.ts'; import { World, solarSystem } from '../src/physics/world.ts'; import { makeTrack } from '../src/physics/star.ts';
const ALL = FILMS, of = (id) => ALL.find((f) => f.id === id), DAY = 1 / 365.25;
test('a film begins, ends, and never goes back in time', () => {
  for (const f of ALL) {
    assert.equal(f.time[0][0], 0, f.id); assert.equal(f.time.at(-1)[0], f.seconds, f.id); let was = -Infinity;
    for (let t = 0; t <= f.seconds; t += 1 / 60) { const m = moment(f, t); assert.ok(Number.isFinite(m) && m >= was - Math.abs(was) * 1e-9, `${f.id} at ${t}`); was = m; }
    for (const [t, m] of f.time) assert.ok(Math.abs(moment(f, t) - m) <= Math.abs(m) * 1e-6 + f.grain * 1e-6, `${f.id}: ${m} at ${t}`);
  }
});
test('the lines follow each other with a breath between, none too fast to read', () => {
  for (const f of ALL) f.lines.forEach((l, i) => { const next = f.lines[i + 1]?.from ?? f.seconds; assert.ok(l.from >= (i ? 0 : 4.4) && l.to > l.from && next - l.to >= 0.9, `${f.id}: ${l.say}`); assert.ok(l.say.length / (l.to - l.from) < 20, `${f.id}: ${l.say}`); });
});
test('what a film is about exists, and a listed film has its sound', () => {
  for (const f of ALL) if ('show' in f.of) assert.ok(BIG_EVENTS.some((e) => e.id === f.of.show), f.id); else if ('run' in f.of) assert.ok(EXPERIMENTS.some((x) => x.id === f.of.run), f.id); else assert.ok(['supernova', 'failed'].includes(makeTrack(f.of.suns).death.how), f.id);
  const there = FILMS.filter((f) => existsSync(new URL(`../public/films/${f.id}.mp3`, import.meta.url))); assert.ok(there.length === 0 || there.length === FILMS.length, `only ${there.map((f) => f.id)}`); // none in a copy of the repository, all of them where the page is published from
  assert.equal(new Set(ALL.map((f) => f.id)).size, ALL.length);
});
test('the film of a big event stays on its time line, and its camera moves without a jump or a jerk', () => {
  for (const f of ALL) for (const tall of [false, true]) if ('show' in f.of) {
    const stand = (tall && f.tall?.stand) || f.stand, holds = (tall && f.tall?.holds) || f.holds || []; assert.ok(f.time[0][1] >= 0 && f.time.at(-1)[1] <= 1 && stand.length > 1 && stand[0].t === 0 && stand.at(-1).t >= f.seconds, f.id); let a = guideAt(f, 0, tall), was = null;
    for (let t = 1 / 60; t <= f.seconds; t += 1 / 60) { const b = guideAt(f, t, tall); if (b.snap) { a = b; was = null; continue; } /* in the dark it may jump */ const v = [(b.yaw - a.yaw) * 60, (b.pitch - a.pitch) * 60, Math.log(b.far / a.far) * 60]; assert.ok(Math.abs(v[0]) < 0.5 && Math.abs(v[1]) < 0.35 && Math.abs(v[2]) < 1.2, `${f.id} at ${t.toFixed(1)}: ${v}`); if (was) v.forEach((x, k) => assert.ok(Math.abs(x - was[k]) < 0.05, `${f.id} jerks at ${t.toFixed(1)}`)); was = v; a = b; }
    for (let t = 1 / 60, a = guideAt(f, 0, tall).hold; t <= f.seconds; t += 1 / 60) { const g = guideAt(f, t, tall), b = g.hold; if (a && b && a.w > 0.02 && b.w > 0.02 && !g.snap) assert.ok(Math.abs(b.yaw - a.yaw) < 0.03 && Math.abs(b.pitch - a.pitch) < 0.03 && Math.abs(Math.log(b.dist / a.dist)) < 0.08, `${f.id}: its holds jump at ${t.toFixed(1)}`); a = b; }
    for (const c of f.cuts ?? []) assert.ok(dark(f, c) === 1 && dark(f, c - 0.6) === 0 && !f.lines.some((l) => l.from < c && l.to > c), `${f.id}: nobody speaks over the cut at ${c}`); // the picture goes black there
    for (const h of holds) assert.ok(h.to > h.from && h.dist > 0 && guideAt(f, (h.from + h.to) / 2, tall).hold?.w > 0.99, `${f.id}: ${h.from}`);
  }
});
test('the words are said at their moment', () => {
  const at = (id, words, end = false) => { const f = of(id), l = f.lines.find((q) => q.say.includes(words)); assert.ok(l, words); return moment(f, end ? l.to : l.from); };
  assert.ok(at('hole-earth', 'Let it fall') === 0); assert.ok(Math.abs(moment(of('hole-earth'), 52.5) - (28.155 - 3.13 / 60)) < 1e-6); // contact: 28.155 h in the simulation of 24 dates, 3.13 minutes less because the ground has risen
  assert.ok(at('hole-earth', 'In the last minutes', true) < 28.155 - 7.5 / 60); // foretold, not told afterwards
  assert.ok(at('supernova', 'will take about one second', true) < -1.9 * DAY); assert.ok(at('supernova', 'already passed') >= -1.95 * DAY && at('supernova', 'already passed', true) < 0); // the core falls in 1.9 days before the light
  assert.ok(at('supernova', 'What you see') > 0 && at('supernova', 'only looks slow', true) < 1290); // the gas is not slowed down before that
  assert.ok(at('star-to-hole', 'about a day') < -DAY); assert.ok(Math.abs(at('star-to-hole', 'last day begin', true) / DAY + 1) < 0.05); assert.ok(at('star-to-hole', 'sealed inside') > 2 * DAY);
});
test('Earth is torn on its day side, whatever the date', () => {
  for (let month = 0; month < 12; month++) {
    const w = new World(solarSystem(Date.UTC(2027, month, 9))); EXPERIMENTS.find((x) => x.id === 'hole-earth').apply(w, {}, {}); w.advance(27.9 / 8766); const e = w.body('earth'), s = w.body('sun');
    for (const yaw of [0, 2, 4]) {
      const shot = of('hole-earth').look({ t: 47, dt: 1 / 60, world: w, star: s, gas: 0, torn: null, lens: { x: 0.6, y: 0.3, w: 1, h: 1 }, yaw, pitch: 0.1, galaxy: { yaw: 0, pitch: 0 } });
      const h = w.body('hole'), to = Math.atan2(h.pos[1] - e.pos[1], h.pos[0] - e.pos[0]), sun = Math.atan2(s.pos[0] - e.pos[0], -(s.pos[1] - e.pos[1])), sides = [to, to + Math.PI].map((y) => Math.cos(y - sun)); // turned() goes there bit by bit: which of the two is it nearer to?
      const goes = Math.sin(shot.yaw - yaw), day = sides[0] > sides[1] ? [to + 0.35, to] : [to + Math.PI - 0.35, to + Math.PI]; assert.ok(goes * Math.sin(day[0] - yaw) >= 0, `month ${month + 1}, from ${yaw}`);
    }
  }
});
test('how wide the two giants are drawn is how wide they are', () => {
  for (const [file, name, suns] of [['supernova', 'GIANT', 15], ['star-to-hole', 'BARE', 25]]) { const text = readFileSync(new URL(`../src/films/${file}.ts`, import.meta.url), 'utf8'), R = Number(new RegExp(`${name} = ([\\d.]+) \\* SUN`).exec(text)[1]), real = makeTrack(suns).death.before.R; assert.ok(Math.abs(R / real - 1) < 0.05, `${name}: ${R} and ${real}`); }
});
