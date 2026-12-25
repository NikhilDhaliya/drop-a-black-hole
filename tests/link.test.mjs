// The agent link, as far as it needs no browser: commands, sentences, events, waiting, the place of the caption.
// Run: node --test tests/link.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { World, solarSystem } from '../src/physics/world.ts';
import { makeTrack } from '../src/physics/star.ts';
import { AU_KM, SUN_R } from '../src/types.ts';
import { EXPERIMENTS } from '../src/physics/experiments.ts';
import { add as addTo } from '../src/physics/build.ts';
import { CAPTION_MAX, Sorry, Story, TRIES, Wait, act, captionOf, captionPlace, findBody, keyIn, lookAt, stateOf } from '../src/agent/state.ts';

const NOW = Date.UTC(2026, 11, 24);
/** A page without a screen: the real world and the real star, and a list of what was called. */
function page(more = {}) {
  const calls = []; const note = (name) => (...a) => { calls.push([name, ...a]); };
  const track = makeTrack(1); const age = 4.57e9;
  const sim = { mode: 'live', disturbed: false, title: '', mass: 1, track, age, since: 0, rate: 0.01, rateNow: 0.01, playing: true, show: false, world: new World(solarSystem(NOW), 100), selected: 'sun', log: [], freeze: null, pin: null, zoomed: false };
  const start = sim.world.bodies.map(({ id, name, kind }) => ({ id, name, kind }));
  const lab = {
    calls, sim, stage: { focus: 'sun', dist: 0.03, want: 0.03 },
    model: () => ({ place: 'Solar system', star: 'The Sun', clock: '', now: '', placeId: 'solar', life: true, state: track.at(sim.age), rateMax: sim.disturbed ? 100 : 1e8, bodies: start.map((b) => ({ ...b, alive: !!sim.world.body(b.id) })) }),
    setAge: (y) => { calls.push(['setAge', y]); sim.age = y; sim.disturbed = false; sim.mode = 'life'; },
    ...Object.fromEntries(['setMass', 'select', 'reset', 'setGravity', 'setBody', 'setHole', 'place', 'letGo', 'watchEnd'].map((n) => [n, note(n)])),
    run: (...a) => { calls.push(['run', ...a]); sim.world = new World(solarSystem(NOW), 100); }, ...more,
  };
  return lab;
}
const hole = { id: 'hole', name: 'The black hole', kind: 'hole', m: 1, r: 2 * 9.87e-9, pos: [0, 5, 0], vel: [0, 0, 0], color: '#fff' };
const experiment = (lab) => { Object.assign(lab.sim, { disturbed: true, title: 'Trying', freeze: lab.sim.track.at(lab.sim.age) }); const s = lab.sim.world.body('sun'); s.T = lab.sim.freeze.T; return lab; };
/** The sentence that comes back for something that cannot be done. */
const sorry = (f) => { try { f(); } catch (e) { assert.ok(e instanceof Sorry, String(e)); assert.match(e.message, /[.!]$/); assert.doesNotMatch(e.message, /undefined|NaN|null|\[object/); return e.message; } assert.fail('it was done'); };

test('bodies are added all together or not at all', () => {
  const lab = page(); Object.assign(lab, { addBody: (p) => { lab.calls.push(['addBody', p]); return addTo(lab.sim.world, p); }, takeAway: (id) => { lab.calls.push(['takeAway', id]); for (const b of [...lab.sim.world.bodies]) if (id === undefined ? b.id !== 'sun' : b.id === id) lab.sim.world.remove(b.id); } });
  const last = act(lab, 'add', { onlyTheStar: true, bodies: [{ name: 'Terra', suns: 3e-6, distanceAu: 1 }, { name: 'Luna', suns: 3e-8, distanceAu: 0.002, around: 'terra' }, { made: 'hole', suns: 5, distanceAu: 80, stretch: 0.1 }] });
  assert.deepEqual(lab.calls.map(([n]) => n), ['takeAway', 'addBody', 'addBody', 'addBody']); assert.deepEqual(lab.sim.world.bodies.map((b) => b.name), ['The Sun', 'Terra', 'Luna', 'The black hole']); assert.equal(last, lab.sim.world.bodies[3].id); assert.equal(lab.sim.world.bodies[2].parent, lab.sim.world.bodies[1].id);
  const n = lab.calls.length, no = (w, say) => { assert.match(sorry(() => act(lab, 'add', w)), say); assert.equal(lab.calls.length, n, 'nothing was done'); };
  no({}, /bodies/); no({ bodies: [{ suns: 1 }] }, /distanceAu/); no({ bodies: [{ suns: 3e-6, distanceAu: 2 }, { suns: 3e-6, distanceAu: 0.001 }] }, /inside the Sun/); no({ bodies: [{ suns: 3e-6, distanceAu: 1, around: 'Vulcan' }] }, /no “Vulcan”.*Terra/); no({ bodies: [{ suns: 99, made: 'neutron', distanceAu: 1 }] }, /1.17 to 2.1 Suns/); no({ bodies: [{ suns: 3e-6, distanceAu: 2, size: 4 }] }, /no field “size”/);
  act(lab, 'take', { body: 'Luna' }); assert.equal(lab.sim.world.bodies.length, 3); assert.match(sorry(() => act(lab, 'take', { body: 'luna' })), /gone|no body/);
});
test('every command reaches the right function, with the right numbers', () => {
  const one = (what, w, lab = page()) => { act(lab, what, w); return lab.calls; };
  assert.deepEqual(one('star', { mass: 25 }), [['setMass', 25]]);
  assert.deepEqual(one('change', { body: 'earth', massTimes: 2, sizeTimes: 3 }), [['setBody', 'earth', { m: 2 }], ['setBody', 'earth', { r: 3 }]]);
  assert.deepEqual(one('change', { body: 'the Sun', massTimes: 25 }), [['setMass', 25, 1]], 'a heavier Sun is another star, with its size and light');
  assert.deepEqual(one('change', { body: 'Mars', distanceAu: 1, angle: 90 }), [['place', 'mars', 1, 90]]);
  const turned = one('change', { body: 'mars', angle: 180 })[0]; assert.equal(turned[0], 'place'); assert.ok(turned[2] > 1.38 && turned[2] < 1.67, `only the angle: Mars keeps its distance (${turned[2]} AU)`);
  assert.deepEqual(one('run', { experiment: 'hole', settings: { radius: 0.01, distance: 1, motion: 'Still' } }), [['run', 'hole', { radius: 0.01, distance: 1, motion: 'still' }]]);
  assert.deepEqual(one('gravity', { times: 2 }), [['setGravity', 2]]);
  assert.deepEqual(one('reset', {}), [['reset']]); assert.deepEqual(one('watchEnd', {}), [['watchEnd']]);
  const h = page(); h.sim.world.add({ ...hole }); h.sim.pin = { id: 'hole', drag: false };
  act(h, 'change', { body: 'hole', radiusMetres: 10 }); act(h, 'letGo', { how: 'orbit' }); act(h, 'letGo', {}); assert.deepEqual(h.calls, [['setHole', 'hole', 10], ['letGo', 'orbit'], ['letGo', 'still']]);
  const g = page({ places: [{ id: 'solar', name: 'Solar system' }, { id: 'sgr-a', name: 'The centre of the Milky Way' }], go: (p) => g.calls.push(['go', p]) });
  act(g, 'go', { place: 'centre of the milky way' }); assert.deepEqual(g.calls, [['go', 'sgr-a']]);
});

test('time: speed, stopping, and the star’s age', () => {
  const lab = page(); lab.sim.show = true; act(lab, 'time', { speed: 1e6 }); assert.equal(lab.sim.rate, 1e6); assert.equal(lab.sim.show, false);
  act(lab, 'time', { speed: 0 }); assert.equal(lab.sim.playing, false); assert.equal(lab.sim.rate, 1e6, 'the dial stays where it was');
  act(lab, 'time', { playing: true, starAge: 7e9, speed: 1e7 }); assert.deepEqual([lab.sim.playing, lab.sim.age, lab.sim.rate], [true, 7e9, 1e7]);
  const x = experiment(page()); assert.match(sorry(() => act(x, 'time', { speed: 1000 })), /at most 100 years a second.*age of the star.*100 million years a second/s);
  act(x, 'time', { speed: 1000, starAge: 1e9 }); assert.equal(x.sim.rate, 1000, 'starAge ends the experiment, so the speed is free again');
});

test('back to an earlier day of the experiment', () => {
  const x = experiment(page()); x.rewind = (y) => x.calls.push(['rewind', y]); x.tape = { last: 100 / 365.25, past: false, marks: [{ t: 23 / 365.25, label: 'Mercury falls in' }] };
  act(x, 'time', { experimentDays: 22 }); assert.equal(x.calls[0][0], 'rewind'); assert.ok(Math.abs(x.calls[0][1] * 365.25 - 22) < 1e-9);
  assert.match(sorry(() => act(x, 'time', { experimentDays: 300 })), /run for 100 days/); assert.match(sorry(() => act(x, 'time', { experimentDays: 3, starAge: 1e9 })), /one of the two/); assert.match(sorry(() => act(page(), 'time', { experimentDays: 3 })), /No experiment/);
  assert.deepEqual(stateOf(x, new Story(x)).film, { days: 100, past: false, moments: [{ day: 23, what: 'Mercury falls in' }] });
});
test('what cannot be done comes back as a sentence, and nothing is half done', () => {
  const lab = page(); const no = (what, w, re) => assert.match(sorry(() => act(lab, what, w)), re);
  no('change', { body: 'vulcan', massTimes: 2 }, /no body “vulcan”.*sun.*earth/);
  no('change', { body: 'earth' }, /massTimes, sizeTimes/);
  no('change', { body: 'earth', mass: 2 }, /no field “mass”/);
  no('change', { body: 'earth', massTimes: 2, distanceAu: 0.001 }, /inside the Sun/);
  no('change', { body: 'earth', massTimes: '2' }, /must be a number/);
  no('change', { body: 'sun', distanceAu: 2 }, /counted from the Sun/);
  no('change', { body: 'earth', radiusMetres: 2 }, /Only a black hole/);
  no('star', { mass: 5000 }, /0\.08 to 150 Suns/); no('star', {}, /in Suns/);
  no('run', { experiment: 'big-bang' }, /There are: hole/); no('run', { experiment: 'hole', settings: { size: 3 } }, /radius \(.* m\), distance .*motion/);
  no('run', { experiment: 'hole', settings: { distance: 1e6 } }, /0\.02 to 2,000 AU/); no('run', { experiment: 'sun-gone', settings: { fast: 1 } }, /no settings/);
  no('letGo', {}, /Nothing is being held/); no('time', {}, /speed/); no('go', { place: 'x' }, /only the solar system/); no('dance', {}, /does not know/);
  assert.deepEqual(lab.calls, []);
  const h = page(); h.sim.world.add({ ...hole }); assert.match(sorry(() => act(h, 'change', { body: 'hole', sizeTimes: 2 })), /follows from its mass/);
  h.sim.pin = { id: 'hole', drag: true }; assert.match(sorry(() => act(h, 'change', { body: 'hole', distanceAu: 2 })), /visitor/); assert.match(sorry(() => act(h, 'letGo', {})), /visitor/);
  const gone = experiment(page()); gone.sim.world.remove('earth'); assert.match(sorry(() => findBody(gone, 'Earth')), /Earth is gone.*Put everything back/);
  const far = page({ run: () => {} }); assert.match(sorry(() => act(far, 'run', { experiment: 'moon-falls' })), /only in the solar system/);
  const m = lab.model; lab.model = () => ({ ...m(), life: false, rateMax: 100 }); for (const [what, w] of [['star', { mass: 2 }], ['watchEnd', {}], ['time', { starAge: 1 }]]) no(what, w, /no star whose life is known/); no('time', { speed: 500 }, /at most 100 years a second\.$/); assert.equal(stateOf(lab, new Story(lab)).starAgeYears, null); lab.model = m;
  gone.sim.world.remove('sun'); assert.match(sorry(() => act(gone, 'star', { mass: 2 })), /gone.*Put everything back/); assert.match(sorry(() => findBody(gone, 'the Sun')), /The Sun is gone/); assert.match(sorry(() => findBody(gone, 'star')), /no body “star”/); assert.equal(findBody(lab, 'the star').id, 'sun');
  assert.match(sorry(() => lookAt(lab, { at: 'earth', distanceAu: 1e-6 })), /closer/); assert.equal(lookAt(lab, { at: 'all' }).id, 'all'); assert.equal(lookAt(lab, { at: 'Jupiter', distanceAu: 1 }).id, 'jupiter');
});

test('a star that was swapped or made heavier: what it weighs is counted from what it really weighs, and never silently cut', () => {
  const swapped = (name, own, mass, T, kind = 'star') => { const lab = experiment(page()); Object.assign(lab.sim, { own, mass }); Object.assign(lab.sim.world.body('sun'), { name, T, kind }); return lab; }; const act2 = (lab, w) => { act(lab, 'change', { body: 'sun', ...w }); return lab.calls; };
  assert.deepEqual(act2(swapped('Vega', true, 2.25, 9500), { massTimes: 2 }), [['setMass', 4.5, 2.25]], 'twice Vega, not twice the Sun');
  { const heavy = swapped('The star', true, 25, 34000); heavy.sim.base = 1; assert.deepEqual(act2(heavy, { massTimes: 2 }), [['setMass', 2, 1]], 'the Sun that was made heavier is still counted from the real Sun'); }
  for (const times of [500, 0.01]) assert.match(sorry(() => act2(page(), { massTimes: times })), /0\.08 to 150 Suns/, 'main.ts would cut it to 100');
  const dwarf = swapped('Sirius B', false, 1, 25369, 'whitedwarf'); assert.match(sorry(() => act2(dwarf, { massTimes: 2 })), /cannot be changed/); act(dwarf, 'star', { mass: 5 }); assert.deepEqual(dwarf.calls, [['setMass', 5]]);
  const birth = (lab) => stateOf(lab, new Story(lab)).starBirthSuns; assert.deepEqual([birth(page()), birth(swapped('Vega', true, 2.25, 9500)), birth(dwarf)], [1, 2.25, null], 'whose life the page can show');
});

test('no sentence sends the agent to a command that it does not have', () => {
  const lab = page(); const x = experiment(page()); x.sim.playing = false; const said = []; const hear = (f) => said.push(sorry(f));
  for (const [what, w] of [['change', { body: 'earth' }], ['change', { body: 'sun', massTimes: 500 }], ['letGo', {}], ['star', {}], ['run', { experiment: 'x' }]]) hear(() => act(lab, what, w));
  hear(() => act(x, 'time', { speed: 1e6 })); hear(() => new Wait(x, new Story(x), { years: 1 })); x.sim.world.remove('sun'); hear(() => act(x, 'star', { mass: 3 })); hear(() => findBody(x, 'the Sun')); hear(() => act(page({ run: () => {} }), 'run', { experiment: 'moon-falls' }));
  for (const t of said) assert.doesNotMatch(t, /“(reset|time|solar|letGo|star|change)”|starAge|radiusMetres/, t);
});

test('the settings of every experiment, at their defaults, are accepted', () => {
  for (const x of EXPERIMENTS) { const lab = page(); act(lab, 'run', { experiment: x.id, settings: Object.fromEntries((x.needs ?? []).map((n) => [n.id, n.value])) }); assert.equal(lab.calls[0][1], x.id); }
});

test('a big event on the screen: it is told, and put away before something else is changed', () => {
  const lab = page({ closeShow: () => { lab.calls.push(['closeShow']); } }); const show = { id: 'fall', title: 'Fall into a black hole', clock: '2 seconds left', now: 'Outside the edge.', sure: 'predicted', facts: [{ label: 'Speed', value: '1' }], log: [{ when: '1 s', text: 'It turns red.' }] };
  const m = lab.model; lab.model = () => ({ ...m(), show }); const story = new Story(lab); story.see(); show.log = [...show.log.map((l) => ({ ...l })), { when: '2 s', text: 'It is gone.' }]; const s = stateOf(lab, story);
  assert.deepEqual(s.show, { id: 'fall', title: 'Fall into a black hole', sure: 'predicted' }); assert.equal(s.clock, '2 seconds left'); assert.deepEqual(s.events, [{ when: '2 s', text: 'It is gone.' }], 'its lines are told once, though they are written anew every frame');
  act(lab, 'time', { playing: false }); assert.deepEqual(lab.calls, []); sorry(() => act(lab, 'star', { mass: 1e9 })); assert.deepEqual(lab.calls, [], 'a mistake changes nothing');
  act(lab, 'star', { mass: 2 }); assert.deepEqual(lab.calls, [['closeShow'], ['setMass', 2]]);
});

test('the state: who circles whom, how far, who is gone', () => {
  const lab = page(); const story = new Story(lab); let s = stateOf(lab, story); const at = (id) => s.bodies.find((b) => b.id === id);
  assert.equal(at('earth').circles, 'sun'); assert.ok(at('earth').distanceAu > 0.98 && at('earth').distanceAu < 1.02);
  assert.equal(at('moon').circles, 'earth'); assert.ok(Math.abs(at('moon').distanceAu * AU_KM - 384400) < 30000, 'the Moon’s distance is counted from Earth');
  assert.equal(at('sun').circles, null); assert.equal(at('sun').distanceAu, null); assert.equal(s.experiment, null); assert.equal(s.place, 'solar'); assert.ok(at('mars').angleDegrees >= 0 && at('mars').angleDegrees < 360); assert.equal(s.secondsPassed, undefined); assert.equal(s.factsOf, 'sun');
  assert.equal(stateOf(lab, story, 'earth').factsOf, 'earth');
  experiment(lab); const w = lab.sim.world; const e = w.body('earth'); e.vel = [...w.body('sun').vel]; const far = w.body('mars'); far.vel = far.vel.map((v) => v * 3); w.remove('venus'); lab.sim.since = 1;
  s = stateOf(lab, story); assert.equal(at('earth').circles, null, 'stopped: it falls, it does not circle'); assert.equal(at('earth').from, 'sun'); assert.equal(at('mars').circles, null, 'too fast to be held');
  assert.deepEqual([at('venus').gone, at('venus').distanceAu], [true, null]); assert.equal(s.secondsPassed, 31557600); assert.equal(s.experiment, 'Trying');
  w.add({ ...hole }); lab.sim.pin = { id: 'hole', drag: false }; s = stateOf(lab, story); assert.equal(at('hole').held, true); assert.equal(at('hole').circles, null);
  assert.doesNotMatch(JSON.stringify(s), /NaN|undefined|Infinity/);
});

test('events are told once, and the first line of an experiment is none', () => {
  const lab = experiment(page()); const story = new Story(lab); lab.sim.log = [{ when: '', text: 'What this one does.' }]; story.see(); assert.equal(story.news, false);
  lab.sim.log.push({ when: '64 days', text: 'Earth fell into the Sun.' }); assert.equal(story.news, true);
  assert.deepEqual(stateOf(lab, story).events, [{ when: '64 days', text: 'Earth fell into the Sun.' }]); assert.deepEqual(stateOf(lab, story).events, []);
});

test('the experiment is taken back: what happens again is told again, what is jumped over is not', () => {
  const x = experiment(page()), story = new Story(x), falls = { when: '64 days', text: 'Earth fell in.', t: 0.2 }, leaves = { when: '1 year', text: 'Mars left.', t: 1 }; x.sim.rate = x.sim.rateNow = 0.1; x.sim.since = 0.19; story.see(); x.sim.since = 0.2; x.sim.log.push(falls); story.see(); assert.equal(story.take().length, 1);
  x.sim.since = 0.1; x.sim.log = []; story.see(); assert.equal(story.news, false); for (const t of [0.11, 0.12, 0.13]) { x.sim.since = t; story.see(); } x.sim.since = 0.14; story.see(); assert.equal(story.news, false); for (let t = 0.15; t < 0.205; t += 0.01) { x.sim.since = t; if (t >= 0.2) x.sim.log = [falls]; story.see(); } assert.deepEqual(story.take().map((e) => e.text), ['Earth fell in.']);
  x.sim.since = 0.1; x.sim.log = []; story.see(); x.sim.since = 0.9; x.sim.log = [falls]; story.see(); assert.equal(story.news, false, 'back to now'); x.sim.log = [falls, leaves]; x.sim.since = 1; story.see(); assert.deepEqual(story.take().map((e) => e.text), ['Mars left.']);
});
test('the Sun’s whole life: its stages, the planets it takes and its end are events; a hand on the ribbon is not', () => {
  const lab = page(); const s = lab.sim; const all = s.world.bodies; const story = new Story(lab); s.mode = 'life'; story.see(); const heard = [];
  const go = (age) => { s.rateNow = Math.max(1, (age - s.age) * 20); s.age = age; const R = s.track.at(age).R * SUN_R; s.world.bodies = all.filter((b) => b.kind !== 'planet' || Math.hypot(...b.pos) > R); story.see(); heard.push(...story.take()); };
  const d = s.track.death.age; for (let i = 1; i <= 4000; i++) { const x = i / 4000; go(d - (d - 4.57e9) * (1 - x) ** 4 + (x === 1 ? 10 : 0)); }
  const said = heard.map((e) => `${e.when}: ${e.text}`); assert.ok(said.length >= 5 && said.length < 14, said.join('\n'));
  assert.ok(said.some((t) => /Mercury.* inside the star/.test(t)), 'Mercury'); assert.match(said.at(-1), /let go of its outer layers and left a white dwarf of 0\.5\d* Suns/); assert.doesNotMatch(said.join(), /undefined|NaN/);
  s.age = 1e9; story.see(); s.playing = false; s.age = 1.2e10; story.see(); assert.deepEqual(story.take(), []);
  const big = page(); big.sim.track = makeTrack(30); big.sim.mode = 'life'; big.sim.age = big.sim.track.death.age - 1; const b = new Story(big); big.sim.rateNow = 100; big.sim.age += 2; b.see(); assert.match(b.take()[0].text, /left a (black hole|neutron star) of .* Suns\./);
});

test('waiting: an event, years, seconds, a visitor who changes something, time that stands still', () => {
  const lab = experiment(page()); const story = new Story(lab); const s = lab.sim; s.rate = s.rateNow = 1; const run = (w, each, n = 5000) => { for (let i = 0; i < n; i++) { if (s.playing) s.since += 1 / 60; each?.(i); story.see(); const r = w.step(1 / 60); if (r) return r; } return null; };
  let w = new Wait(lab, story, { untilEvent: true }); assert.equal(run(w, (i) => { if (i === 100) s.log.push({ when: '1 year', text: 'x.' }); }), 'event'); assert.ok(Math.abs(w.seconds - 101 / 60) < 0.05); story.take();
  w = new Wait(lab, story, { years: 2 }); assert.equal(run(w), 'years'); assert.ok(Math.abs(w.years - 2) < 0.02);
  w = new Wait(lab, story, { years: 1e6, seconds: 900 }); assert.equal(run(w), 'seconds'); assert.ok(Math.abs(w.seconds - 45) < 0.1, 'never more than 45 seconds');
  w = new Wait(lab, story, { untilEvent: true }); assert.equal(run(w, (i) => { if (i === 30) s.world = new World([], 10); }), 'changed');
  w = new Wait(lab, story, { untilEvent: true }); assert.equal(run(w, (i) => { if (i === 30) s.playing = false; }), 'paused'); assert.ok(w.seconds < 3);
  assert.match(sorry(() => new Wait(lab, story, { years: 1 })), /stands still/); w = new Wait(lab, story, { seconds: 1 }); assert.equal(run(w), 'seconds');
});

test('the caption: its words, how long it stays, and where it stands', () => {
  assert.deepEqual(captionOf({ text: '  <b>Two</b>\n words ' }), { text: '<b>Two</b> words', seconds: 6 }, 'text stays text'); assert.equal(captionOf({ text: '' }).text, '');
  const two = 'The Sun now weighs 25 times as much. Earth cannot hold its circle any more and falls: it reaches the Sun on day 13.'; assert.ok(captionOf({ text: two }).seconds > 17 && captionOf({ text: two }).seconds < 25);
  assert.match(sorry(() => captionOf({ text: 'x'.repeat(CAPTION_MAX + 1) })), /two short sentences/); assert.equal(captionOf({ text: 'a', seconds: 9 }).seconds, 9); sorry(() => captionOf({}));
  const box = (left, top, right, bottom) => ({ left, top, right, bottom }); const hits = (p, h, tall, b) => p.left < b.right && p.left + p.width > b.left && h - p.bottom - tall < b.bottom && h - p.bottom > b.top;
  for (const [width, height, deck] of [[1440, 900, 678], [1280, 720, 510], [1024, 768, 546], [800, 700, 480], [390, 844, 656], [360, 640, 452]]) {
    const phone = width <= 720; const pad = phone ? 16 : 28; const names = phone ? null : box(18, 158, 150, deck - 110); const panel = phone ? null : box(width - 368, 74, width - 28, deck - 14); const tall = 72;
    for (const lines of [0, 1, 4]) for (const open of [null, panel]) for (const ruler of [null, box((open ? open.left - 24 : width - pad) - 190, deck - 44, open ? open.left - 24 : width - pad, deck - 14)]) {
      if (phone && ruler && lines) continue; // ui.css hides it there
      const log = lines ? box(pad, deck - 18 - lines * 25, pad + Math.min(600, (phone ? 0.9 : 0.48) * width), deck - 18) : null; const p = captionPlace({ width, height, deck, log, names, panel: open, ruler, head: 60, tall }); const what = `${width}x${height}, log ${lines}, panel ${!!open}, ruler ${!!ruler}`;
      if (!p) { assert.ok(width < 1024 && open, `no room: ${what}`); continue; }
      assert.ok(p.left >= pad && p.left + p.width <= width - pad && p.width >= 260 && height - p.bottom <= deck, what); for (const b of [log, open, names, ruler]) if (b) assert.ok(!hits(p, height, tall, b), `${what}: ${JSON.stringify([p, b])}`);
    }
  }
  assert.equal(captionPlace({ width: 390, height: 844, deck: 656, log: null, names: null, panel: box(8, 300, 382, 650), head: 120, tall: 80 }), null, 'a phone with an open sheet has no room');
});

test('the link: the key of a server that was started again, and few tries', () => {
  assert.equal(keyIn('<head><script>window.__AGENT__={key:"ab-12"}</script>'), 'ab-12'); assert.equal(keyIn('<script>window.__AGENT__ = {"key": "x9"};</script>'), 'x9'); assert.equal(keyIn('<html></html>'), null);
  assert.ok(TRIES.length <= 6 && TRIES.every((t, i) => !i || t > TRIES[i - 1]));
});

test('big events and the sky of a world', async () => {
  const calls = [], shows = [{ id: 'fall', title: 'Fall into a black hole', needs: [{ id: 'mass', label: 'Mass', kind: 'range', min: 3, max: 1e10, value: 10, unit: 'Suns' }, { id: 'view', label: 'Where', kind: 'choice', value: 'ride', options: [{ label: 'Riding along', value: 'ride' }, { label: 'From far', value: 'far' }] }] }];
  const host = { show: null, set: async (p) => { calls.push(['set', p]); }, seek: (at) => calls.push(['seek', at]) };
  const lab = page({ shows, host, closeShow: () => { host.show = null; calls.push(['closeShow']); }, openShow: async (id, p) => { host.show = shows[0]; calls.push(['open', id, p]); return true; }, standOn: (id) => calls.push(['stand', id]) });
  const real = lab.model; lab.model = (n) => ({ ...real(n), show: host.show && { id: 'fall', title: 'Fall into a black hole', clock: 'x', now: 'y', sure: 'predicted', facts: [], log: [], at: 0.2, stages: [{ at: 0, label: 'Falling' }, { at: 0.7, label: 'The edge' }], needs: shows[0].needs, params: { mass: 10, view: 'far' } } });
  await act(lab, 'show', { id: 'fall', settings: { mass: '20', view: 'From far' } }); assert.deepEqual(calls.pop(), ['open', 'fall', { mass: 20, view: 'far' }]); assert.equal(calls.length, 0, 'an event is not closed to open one');
  await act(lab, 'show', { id: 'fall', moment: 'the edge' }); assert.deepEqual(calls.splice(0), [['seek', 0.7]]);
  await act(lab, 'show', { id: 'fall', settings: { mass: 5 }, at: 0.5 }); assert.deepEqual(calls.splice(0), [['set', { mass: 5 }], ['seek', 0.5]]);
  const s = stateOf(lab, new Story(lab)); assert.deepEqual(s.show.moments.map((m) => m.label), ['Falling', 'The edge']); assert.match(s.show.dials[0].can, /3 to 10 billion Suns/); assert.equal(s.show.dials[1].now, 'far');
  assert.match(sorry(() => act(lab, 'show', { id: 'nova' })), /no big event “nova”.*fall/); assert.match(sorry(() => act(lab, 'show', { id: 'fall', settings: { mass: 1 } })), /3 to 10 billion Suns/); assert.match(sorry(() => act(lab, 'show', { id: 'fall', settings: { speed: 1 } })), /no setting “speed”.*mass/);
  await assert.rejects(async () => act(lab, 'show', { id: 'fall', moment: 'lunch' }), /Falling; The edge/); calls.length = 0;
  act(lab, 'stand', { body: 'Earth' }); assert.deepEqual(calls.splice(0), [['closeShow'], ['stand', 'earth']]); assert.match(sorry(() => act(lab, 'stand', { body: 'sun' })), /planets and moons only/);
});
