// Drives the real page through every experiment and compares what happens on it with what is known. Not part of npm test:
// it needs Chrome and a page that is being served.   node tests/check-app.mjs [http://127.0.0.1:5190/]
// Chrome is looked for at /usr/bin/google-chrome; set CHROME if yours is somewhere else.
// AT_ONCE=4 keeps no more than four pages open (ten need some 3 GB of memory); ONLY='film,tour' runs just these parts, ONLY='-film,tour' all but these.
import { chromium } from 'playwright-core';
const url = process.argv[2] ?? 'http://127.0.0.1:5190/';
const b = await chromium.launch({ executablePath: process.env.CHROME ?? '/usr/bin/google-chrome', args: ['--headless=new', '--use-angle=gl-egl', '--ignore-gpu-blocklist', '--no-first-run'] });
let bad = 0;
const say = (ok, what) => { if (!ok) bad++; console.log(ok ? '  ok  ' : ' MISS ', what); };
try {
  // Independent parts, each on its own page of one Chrome, at the same time.
  const all_errs = [];
  let free = Number(process.env.AT_ONCE ?? 99); const queue = [], only = process.env.ONLY?.replace(/^-/, '').split(','), not = process.env.ONLY?.startsWith('-');
  const part = async (name, work) => {
  if (only && only.includes(name) === !!not) return; if (free > 0) free--; else await new Promise((ok) => queue.push(ok));
  const began = Date.now(), room = await b.newContext(), p = await room.newPage({ viewport: { width: 1000, height: 700 } }); const errs = [];
  p.on('console', (m) => m.type() === 'error' && errs.push(m.text())); p.on('pageerror', (e) => errs.push(e.message));
  await p.goto(url); await p.waitForFunction(() => window.lab); await p.waitForTimeout(1500);
  const wait = (ms) => p.waitForTimeout(ms);
  /** Runs an experiment at a speed until something is true, or the time is up. */
  const until = (test, ms) => p.waitForFunction(test, null, { timeout: ms, polling: 50 }).then(() => true, () => false);
  try { await work({ p, wait, until }); } catch (e) { say(false, `${name} stopped: ${e.message.split('\n')[0]}`); }
  all_errs.push(...errs); await room.close(); console.log(`       (${name}: ${((Date.now() - began) / 1000).toFixed(0)} s)`); if (queue.length) queue.shift()(); else free++; };
  await Promise.all([
    part('back and links', async ({ p, wait, until }) => {
      const head = () => p.evaluate(() => document.querySelector('.ul-id h1, .ul-id').innerText);
      await p.evaluate(() => { lab.openShow('sizes'); }); say(await until(() => /#show=sizes/.test(location.href), 10_000), 'the address says which show is open'); await wait(1200);
      await p.goBack(); await wait(1500); say(/The Sun/.test(await head()) && !p.url().includes('#'), 'the Back button leaves a show');
      await p.goForward(); await wait(2500); say(/How big things are/.test(await head()), 'and Forward opens it again');
      await p.keyboard.press('Escape'); await p.keyboard.press('Escape'); await wait(1000); say(/The Sun/.test(await head()), 'Esc leaves a show');
      await p.goto('about:blank'); await p.goto(`${url}#tour`); await p.waitForFunction(() => window.lab); await wait(2500); say(/Earth/.test(await head()), 'a link to the tour starts at Earth');
      await p.goto('about:blank'); await p.goto(`${url}#show=shred&hole=3e8&star=1&depth=1&at=0.9`); await p.waitForFunction(() => window.lab); await wait(9000); say(/after it went in/.test(await head()), 'a link opens a show with its dials and its moment, and the star is swallowed');
    }),
    part('three', async ({ p, wait, until }) => {
      await p.evaluate(() => lab.run('three-body', {})); await until(() => lab.sim.world.t > 0.3, 20_000); const now = () => p.evaluate(() => ({ km: lab.sim.twin.gap(lab.sim.twin.index(lab.sim.world.t)) * 149597870.7, t: lab.sim.world.t, log: lab.sim.log.map((l) => l.text).join(' '), bodies: lab.sim.world.bodies.map((b) => b.id).join(), marks: lab.tape.marks.map((m) => m.label).join() }));
      const a = await now(); say(a.bodies === 'sun,earth,sun-b,sun-c' && a.km > 1000 && a.km < 1e6 && /second run/.test(a.log), `three suns and Earth, and a second run ${Math.round(a.km)} km away`);
      await until(() => lab.tape.marks.some((m) => m.label === 'The two runs part'), 45000); const b = await now(); say(b.km > 2e7 && b.t < 20 && b.marks.includes('The two runs part'), `the two runs part: ${Math.round(b.km / 1e6)} million km after ${b.t.toFixed(1)} years`);
      await p.evaluate(() => { lab.sim.playing = false; lab.rewind(3); }); await wait(300); const c = await now(); say(Math.abs(c.t - 3) < 0.05 && c.km < 1e6 && !/two runs part/.test(c.log), 'dragged back, the second run goes back as well'); await p.evaluate(() => { lab.sim.playing = true; });
      await until(() => lab.sim.world.events.some((e) => e.id === 'earth'), 45000); await until(() => /second run, Earth left/.test(lab.sim.log.map((l) => l.text).join(' ')), 45000); const d = await now(); say(/Earth fell into the Sun/.test(d.log) && /In the second run, Earth left for good/.test(d.log), 'Earth falls into the Sun in one run and is thrown out in the other');
      await p.evaluate(() => { lab.reset(); lab.run('three-body', { start: 'triangle' }); }); await wait(2500); await p.evaluate(() => lab.setMass(2)); await wait(800); say(await p.evaluate(() => !lab.sim.twin && lab.sim.log.some((l) => /second run ends/.test(l.text))), 'a change ends the second run, and the page says so');
    }),
    part('film', async ({ p, wait, until }) => {
      const at = () => p.evaluate(() => ({ film: lab.tape.film, end: lab.tape.end, past: lab.tape.past, day: lab.sim.since * 365.25, log: lab.sim.log.length, gone: ['mercury', 'venus'].filter((id) => !lab.sim.world.body(id)).length, marks: lab.tape.marks.map((m) => m.label), shown: !document.querySelector('.ul-film').hidden, playing: lab.sim.playing, earth: lab.sim.world.body('earth')?.pos }));
      say(!(await at()).shown, 'without an experiment the bar is the star’s life');
      await p.evaluate(() => { lab.setMass(25); lab.setGravity(1.0001); }); await until(() => lab.tape.marks.filter((m) => /falls in/.test(m.label)).length > 1, 30000); await wait(600); const live = await at(); say(live.shown && live.gone === 2 && live.marks.includes('Mercury falls in'), `an experiment has its own bar, with ${live.marks.length} moments on it`);
      const box = await p.locator('.ul-film .ul-rb-canvas').boundingBox(), scale = await p.evaluate(() => { let s = 30; while (lab.tape.end > s * 0.985) s *= 1.5; return s; }), x = (f) => box.x + (f / scale) * box.width; const back = (await p.evaluate(() => lab.tape.marks.find((m) => m.label === 'Mercury falls in').f)) - 0.5;
      await p.mouse.move(x(live.film) - 5, box.y + 20); await p.mouse.down(); await p.mouse.move(x(back), box.y + 20, { steps: 6 }); await wait(500); const held = await at(); say(held.past && !held.playing && held.gone === 0 && held.log < live.log && Math.abs(held.film - back) < 0.3, 'dragged back: Mercury is there again, and time stands still under the hand');
      await p.mouse.up(); await wait(1500); const on = await at(); say(on.past && on.playing && on.gone >= 1 && on.film > held.film, 'let go: Mercury falls in again'); await p.getByRole('button', { name: 'Back to now' }).click(); await wait(400); const now = await at(); say(!now.past && now.gone === 2 && now.day >= live.day, 'Back to now');
      await p.locator('.ul-film').focus(); await p.keyboard.press('Home'); await wait(400); await p.evaluate(() => lab.place('venus', 3)); await wait(700); const other = await at(); say(!other.past && other.end < live.end && other.marks.includes('You move Venus') && other.gone === 0 && !other.marks.includes('Venus falls in'), 'a change in the past: from there on it goes another way');
      await p.locator('.ul-leave').click(); await wait(600); say(!(await at()).shown, 'after leaving, the star’s life is back');
      await p.evaluate(() => { lab.setMass(8); }); await wait(1500); await p.evaluate(() => lab.setBody('mars', { m: 2 })); await wait(1500); const seen = await p.evaluate(async () => { const out = []; for (const f of [2, 1, 0.5, 1.2]) { lab.tape.seek(f, lab.sim.world); await new Promise((ok) => setTimeout(ok, 120)); out.push(!document.querySelector('.ul-film').hidden); } return out; }); say(seen.every(Boolean), 'the bar stays the same one while it is dragged past the first change');
      await p.evaluate(() => { lab.reset(); lab.run('second-sun'); lab.sim.rate = 0.02; }); await until(() => lab.sim.since > 0.02, 20000); await p.evaluate(() => { lab.place('earth', 60); lab.sim.rate = 2; }); await until(() => lab.sim.since > 4, 30000); const ice = () => p.evaluate(() => lab.stage.climate.find(([id]) => id === 'earth')?.[1] ?? 0), cold = await ice(); await p.evaluate(() => { lab.sim.playing = false; lab.rewind(0.01); }); await wait(300); const mild = await ice(); await p.evaluate(() => lab.tape.seek(lab.tape.end, lab.sim.world)); await wait(200); say(cold > 0.5 && mild < 0.05 && (await ice()) > 0.5, `Earth's seas follow the film: ice ${cold.toFixed(2)}, before it ${mild.toFixed(2)}`);
      await p.evaluate(() => lab.run('hole-earth')); await until(() => lab.sim.since * 365.25 * 24 > 3, 20000); await p.evaluate(() => lab.rewind(1 / 24 / 365.25)); const hour = await at(); say(hour.past && Math.abs(hour.day * 24 - 1) < 0.1, `an agent goes back to a moment: ${(hour.day * 24).toFixed(2)} hours (asked: 1)`);
    }),
    part('films end well', async ({ p, wait, until }) => {
      const s = () => p.evaluate(() => ({ film: lab.movie.film?.id ?? null, hidden: document.querySelector('.ul-cinema').hidden, show: lab.host.show?.id ?? null, here: lab.sim.here.id, stand: lab.stage.stand?.id ?? null, url: location.hash, left: lab.sim.track.death.age - lab.sim.age, goal: lab.sim.goal, zone: lab.sim.zone })), on = () => until(() => lab.movie.film && lab.movie.t > 0.5, 20_000);
      await p.evaluate(() => { lab.go('trappist-1'); }); await wait(800); await p.evaluate(() => { lab.playFilm('hole-earth'); }); await on(); await p.goBack(); await wait(1200); let q = await s(); say(!q.film && q.hidden && q.here === 'trappist-1', 'Back ends a film and is at the place before it');
      await p.evaluate(() => { lab.openShow('merge'); }); await until(() => /#show=merge/.test(location.hash), 15_000); await p.evaluate(() => { lab.playFilm('supernova'); }); await on(); await p.goBack(); say(await until(() => !lab.movie.film && lab.host.show?.id === 'merge', 15_000), 'or at the big event before it');
      await p.evaluate(() => { lab.closeShow(); lab.go('solar'); lab.standOn('mars'); }); await wait(1000); await p.evaluate(() => { lab.playFilm('hole-earth'); }); await on(); await p.goBack(); await wait(1200); q = await s(); say(!q.film && q.stand === 'mars', 'or on the ground of Mars');
      await p.evaluate(() => { lab.standOn(); lab.zone(true); lab.goal('year'); lab.playFilm('supernova'); }); await on(); q = await s(); say(!q.zone && !q.goal, 'a film carries no life zone and no goal'); await p.keyboard.press('Escape'); const left = (await s()).left; say(!(await s()).url, 'the address forgets a film that is over'); say(left > 100 && await until(() => lab.sim.track.death.age - lab.sim.age < 0.01, 25_000), `a star film skipped ${left.toFixed(0)} years before the end: the star ends soon`);
      await p.evaluate(() => { lab.playFilm('hole-earth'); }); await on(); await p.evaluate(() => { Object.defineProperty(document, 'hidden', { get: () => true, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); }); await wait(300); const a = await p.evaluate(() => lab.movie.t); await wait(1500); const c = await p.evaluate(() => { const t = lab.movie.t; delete document.hidden; return t; }); say(Math.abs(c - a) < 0.1, 'a hidden page holds the film'); await wait(2500); const e = await p.evaluate(() => { const m = lab.movie, r = [m.t, m.sound?.currentTime ?? -1]; m.t += 1; return r; }); say(e[0] > c + 1 && Math.abs(e[0] - e[1]) < 0.3, 'and it goes on afterwards, with its voice'); await wait(2500); const g = await p.evaluate(() => [lab.movie.t, lab.movie.sound?.currentTime ?? -1]); say(Math.abs(g[0] - g[1]) < 0.35 && g[1] > e[1] + 1.8, `a film that ran ahead waits for its voice (${g.map((x) => x.toFixed(1)).join(', ')})`);
      await until(() => !document.querySelector('.ul-cinema').classList.contains('is-awake'), 9000); const tap = () => p.evaluate(() => { const b = [...document.querySelectorAll('.ul-c-btn')].at(-1); b.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })); b.dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1 })); }); await tap(); await wait(250); const still = (await s()).film; await tap(); await wait(250); say(still === 'hole-earth' && !(await s()).film, 'a tap on a button that cannot be seen only shows it, the next one skips the film');
    }),
    part('experiments', async ({ p, wait, until }) => { let ok, day, s;
  const ids = await p.evaluate(() => [...document.querySelectorAll('.ul-try-title')].length);
  say(ids >= 16, `${ids} experiments in the list`);
  const all = ['hole', 'hole-earth', 'sun-gone', 'stop-earth', 'moon-falls', 'second-sun', 'swap-star', 'jupiter-star', 'giant-moon', 'rogue', 'gravity-double', 'half-sun', 'push-earth', 'moon-ring', 'twin-earth', 'three-suns', 'three-body'];
  for (const id of all) {
    await p.evaluate((x) => lab.run(x), id); await until(() => lab.sim.since > 0, 25000); await wait(500); // time starts when the camera has settled
    const r = await p.evaluate(() => { const w = lab.sim.world; const m = lab.model(performance.now() + 1e6); return { finite: w.bodies.every((q) => [...q.pos, ...q.vel, q.m, q.r].every(Number.isFinite)), since: lab.sim.since, dist: lab.stage.dist, words: [m.star, m.clock, m.now, ...m.facts.flatMap((f) => [f.label, f.value, f.note ?? '']), ...m.log.map((l) => l.text)].join(' | ') }; });
    say(r.finite && r.since > 0 && Number.isFinite(r.dist) && !/NaN|undefined|Infinity|null/.test(r.words), `${id}: runs, all numbers finite, no broken words`);
  }
    }),
    part('falls', async ({ p, wait, until }) => { let ok, day, s;
  await p.evaluate(() => { lab.run('stop-earth'); lab.sim.rate = 20 / 365.25; }); ok = await until(() => !lab.sim.world.body('earth'), 25000);
  day = await p.evaluate(() => lab.sim.world.events.find((e) => e.id === 'earth')?.t * 365.25); say(ok && day > 60 && day < 66, `Earth stopped: reaches the Sun on day ${day?.toFixed(1)} (known: 63 to 65)`);
  await p.evaluate(() => { lab.run('moon-falls'); lab.sim.rate = 2 / 365.25; }); ok = await until(() => !lab.sim.world.body('moon'), 9000);
  day = await p.evaluate(() => lab.sim.world.events.find((e) => e.id === 'moon')?.t * 365.25); say(ok && day > 4 && day < 5.4, `Moon stopped: hits Earth on day ${day?.toFixed(2)} (known: 4.3 to 5.3)`);
  await p.evaluate(() => { lab.reset(); lab.setMass(25); lab.sim.rate = 6 / 365.25; }); ok = await until(() => !lab.sim.world.body('earth'), 25000);
  day = await p.evaluate(() => lab.sim.world.events.find((e) => e.id === 'earth')?.t * 365.25); say(ok && day > 12.3 && day < 13.6, `Sun 25 times heavier: takes Earth on day ${day?.toFixed(2)} (known: about 13)`);
    }),
    part('life', async ({ p, wait, until }) => { let ok, day, s;
  // the star's own life
  await p.evaluate(() => { lab.reset(); const st = lab.sim.track.stages.find((q) => q.phase === 'redgiant'); lab.setAge(st.to - 1000); }); await wait(300);
  s = await p.evaluate(() => ({ r: lab.model(performance.now()).state.R, mercury: !!lab.sim.world.body('mercury'), earth: !!lab.sim.world.body('earth') })); say(s.r > 100 && s.r < 260 && !s.mercury, `Sun as a red giant: ${s.r.toFixed(0)} times as wide, Mercury ${s.mercury ? 'still there' : 'gone'}`);
  await p.evaluate(() => lab.setAge(5e11)); await wait(300);
  s = await p.evaluate(() => ({ phase: lab.model(performance.now()).state.phase, T: lab.model(performance.now()).state.T })); say(s.phase === 'whitedwarf' && s.T < 50, `500 billion years: ${s.phase} at ${s.T.toFixed(0)} K`);
  for (const [m, want] of [[0.5, 'whitedwarf'], [5, 'whitedwarf'], [12, 'neutron'], [28, 'hole']]) {
    await p.evaluate((x) => { lab.setMass(x); lab.setAge(lab.sim.track.death.age + 1e5); }, m); await wait(400);
    const got = await p.evaluate(() => lab.model(performance.now()).state.phase); say(got === want, `${m} Suns leaves: ${got}`);
  }
    }),
    part('end', async ({ p, wait, until }) => { let ok, day, s;
  // the end, shown from start to finish at its own pace
  await p.evaluate(() => { lab.reset(); lab.setMass(15); lab.watchEnd(); }); const t0 = Date.now(); ok = await until(() => !lab.sim.show, 90_000);
  const after = await p.evaluate(() => lab.sim.age - lab.sim.track.death.age); say(ok && after > 15_000, `watching a 15 Sun star end took ${((Date.now() - t0) / 1000).toFixed(0)} s and reached ${Math.round(after)} years after it`);
    }),
    part('hands', async ({ p, wait, until }) => { let ok, day, s;
  // moving a hole by hand
  await p.evaluate(() => { lab.reset(); lab.run('hole', { radius: 29530, distance: 40, motion: 'still' }); lab.place('hole', 10); }); await wait(700);
  s = await p.evaluate(() => { const w = lab.sim.world; const h = w.body('hole'), u = w.body('sun'); return Math.hypot(...h.pos.map((x, i) => x - u.pos[i])); }); say(Math.abs(s - 10) < 0.01, `hole held by hand at ${s.toFixed(3)} AU (asked: 10)`);
  await p.evaluate(() => lab.letGo()); await wait(1500);
  const d2 = await p.evaluate(() => { const w = lab.sim.world; const h = w.body('hole'), u = w.body('sun'); return h && u ? Math.hypot(...h.pos.map((x, i) => x - u.pos[i])) : 0; }); say(d2 < s, `let go: it comes closer by itself (${d2.toFixed(2)} AU)`);
  await p.evaluate(() => { lab.reset(); lab.place('mars', 1); lab.sim.rate = 0.3; }); await until(() => lab.sim.since > 0.85, 20000);
  const a = await p.evaluate(() => { const w = lab.sim.world; const h = w.body('mars'), u = w.body('sun'); return { d: Math.hypot(...h.pos.map((x, i) => x - u.pos[i])), t: lab.sim.since }; }); say(a.d > 0.8 && a.d < 1.25 && a.t > 0.8, `Mars put at 1 AU still circles there after ${a.t.toFixed(1)} years (${a.d.toFixed(2)} AU)`);
  await p.evaluate(() => { lab.reset(); lab.setBody('jupiter', { m: 100 }); }); await wait(300); say(await p.evaluate(() => lab.sim.world.body('jupiter').kind === 'star'), 'Jupiter 100 times heavier shines');
  await p.evaluate(() => lab.setBody('jupiter', { m: 1 })); await wait(300); say(await p.evaluate(() => lab.sim.world.body('jupiter').kind === 'planet'), 'and at its real weight it is a planet again');
  await p.evaluate(() => { lab.reset(); lab.sim.rate = 1e8; }); await wait(1500); await p.evaluate(() => { lab.sim.rate = 3 / 365.25; }); await wait(500);
  say(await p.evaluate(() => lab.sim.world.bodies.length > 10 && lab.sim.age > 4.6e9), 'fast time and back to slow time');
    }),
    part('shows', async ({ p, wait, until }) => {
  // every finished show, with every choice it offers and the ends of its dials, at five moments: true numbers, whole words, and back to the Sun
  for (const id of await p.evaluate(() => lab.shows.map((s) => s.id))) {
    const r = await p.evaluate(async (id) => { const bad = []; let n = 0; const s = lab.shows.find((q) => q.id === id); const sets = [{}];
      for (const q of s.needs) for (const v of q.kind === 'choice' ? q.options.map((o) => o.value) : [q.min, q.max, ...(q.presets ?? []).map((x) => x.value)]) sets.push({ [q.id]: v });
      for (const q of s.presets ?? []) sets.push(q.set);
      for (const set of sets) { await lab.openShow(id, set); for (const at of [0, 0.3, 0.7, 1, 0.5]) { lab.host.seek(at); lab.host.tick(0.016, false); const m = lab.host.model(); n++;
        const w = [m.clock, m.now, ...m.facts.flatMap((f) => [f.label, f.value, f.note ?? '']), ...m.log.flatMap((l) => [l.when, l.text]), ...m.stages.map((x) => `${x.label} ${x.at}`)].join('|');
        if (/NaN|undefined|Infinity|null/.test(w) || !Number.isFinite(m.run.shape(at).h)) bad.push(`${JSON.stringify(set)} at ${at}`); } }
      lab.closeShow(); return { n, bad }; }, id);
    say(!r.bad.length, `show ${id}: ${r.n} moments, all numbers finite, no broken words ${r.bad.slice(0, 3).join('; ')}`);
  }
  await wait(1500); say(await p.evaluate(() => !lab.host.show && lab.stage.focus === 'sun' && lab.sim.world.bodies.length > 10), 'leaving a show brings the solar system back');
    }),
    part('mouse', async ({ p, wait, until }) => { let ok, day, s;
  // the same with a real mouse
  const spot = (id) => p.evaluate((i) => { const q = lab.stage.screen.find((x) => x.id === i); return q && { x: q.x, y: q.y }; }, id);
  const from = (id) => p.evaluate((i) => { const w = lab.sim.world; const h = w.body(i), u = w.body('sun'); return h && u ? { d: Math.hypot(...h.pos.map((x, k) => x - u.pos[k])), v: Math.hypot(...h.vel.map((x, k) => x - u.vel[k])) * 4.74047 } : null; }, id);
  const pull = async (id, dx, dy) => { await until(() => !lab.stage.flying && Math.abs(Math.log(lab.stage.want / lab.stage.dist)) < 0.01, 15000); /* the camera must have arrived, or the body moves on while the mouse goes there */ await wait(200); let q = null; for (let i = 0; i < 40 && !q; i++) { q = await spot(id); if (!q) await wait(150); } // a busy machine needs a moment longer
    await p.mouse.move(q.x, q.y); await p.mouse.down(); await p.mouse.move(q.x + 8 * Math.sign(dx), q.y, { steps: 2 }); await wait(150); /* the camera glides until the hand takes hold: count from there */ const held = await spot(id); if (held && Math.hypot(held.x - q.x, held.y - q.y) < 40) q = { x: held.x - 8 * Math.sign(dx), y: held.y, mx: q.x, my: q.y }; await p.mouse.move((q.mx ?? q.x) + dx, (q.my ?? q.y) + dy, { steps: 12 }); let under = await spot(id); for (let i = 0; i < 20 && !(under && Math.hypot(under.x - q.x - dx, under.y - q.y - dy) < 4); i++) { await wait(100); under = await spot(id) ?? under; } await wait(250); /* let go while it still moves, it would be thrown */ await p.mouse.up(); /* the picture may come a moment later */ await wait(200); return Math.hypot(under.x - q.x - dx, under.y - q.y - dy); };
  await p.evaluate(() => { lab.reset(); lab.run('hole', { radius: 2953, distance: 2, motion: 'still' }); }); await wait(2500);
  let off = await pull('hole', 160, 60); let h1 = await from('hole'); await wait(800); let h2 = await from('hole');
  say(off < 4 && h1 && h2 && Math.abs(h1.d - h2.d) < 1e-6, `a hole dragged with the mouse stays under it (${off.toFixed(1)} px off) and is then held at ${h2?.d.toFixed(2)} AU`);
  await p.evaluate(() => { lab.reset(); lab.select('all'); lab.stage.want = 6; }); await wait(3000);
  off = await pull('mars', -60, -20); h1 = await from('mars'); const round = Math.sqrt(887.13 / h1.d); say(off < 4 && Math.abs(h1.v / round - 1) < 0.02, `Mars dragged to ${h1.d.toFixed(2)} AU goes on at ${h1.v.toFixed(1)} km/s (a circle there needs ${round.toFixed(1)})`);
  // Thrown: let go while the hand moves. Then taken back with Ctrl+Z.
  await p.evaluate(() => { lab.reset(); lab.select('all'); lab.stage.want = 6; }); await wait(3000); await until(() => !lab.stage.flying && Math.abs(Math.log(lab.stage.want / lab.stage.dist)) < 0.01, 15000); const e0 = await from('earth'), e = await spot('earth');
  await p.mouse.move(e.x, e.y); await p.mouse.down(); for (let i = 1; i <= 14; i++) { await p.mouse.move(e.x + 9 * i, e.y - 5 * i); await wait(12); } const told = await p.evaluate(() => ({ fly: lab.sim.fly, line: lab.stage.aim?.n ?? 0 })); await p.mouse.up(); await wait(100); const said = await p.evaluate(() => lab.sim.log.at(-1)?.text ?? ''), e1 = await from('earth');
  say(/km\/s, it /.test(told.fly) && told.line > 2 && /You throw Earth: .*km\/s/.test(said) && e1 && Math.abs(e1.v - e0.v) > 0.5, `Earth thrown: "${told.fly}", then ${said}`);
  await p.keyboard.press('Control+z'); await wait(500); const e2 = await from('earth'); say(e2 && Math.abs(e2.d - e0.d) < 0.02 && Math.abs(e2.v - e0.v) < 0.5, `Ctrl+Z takes it back: Earth ${e2?.d.toFixed(3)} AU from the Sun at ${e2?.v.toFixed(1)} km/s again`);
  await p.evaluate(() => { lab.reset(); lab.run('sun-gone'); }); await wait(15_000); for (let i = 0; i < 60 && await p.evaluate(() => Math.hypot(...lab.sim.world.body('earth').pos.map((x, i) => x - lab.sim.ghost.pos[i])) < 1.006 || lab.stage.focus !== ''); i++) await wait(300);
  s = await p.evaluate(() => { const w = lab.sim.world, e = w.body('earth'); return { focus: lab.stage.focus, r: Math.hypot(...e.pos.map((x, i) => x - lab.sim.ghost.pos[i])), light: lab.model(performance.now()).now }; }); say(s.focus === '' && s.r > 1.005 && /starlight/.test(s.light), `Sun taken away: after the dark the whole system is shown, Earth ${s.r.toFixed(2)} AU from where the Sun was`);
    }),
  ]);
  await Promise.all([ // the galaxy and the big events keep the graphics card busy: on their own
    part('goals', async ({ p, wait, until }) => {
      const st = () => p.evaluate(() => { const g = lab.model(performance.now()).goal; return g && { id: g.id, state: g.state, say: g.say, why: g.why }; }), over = () => until(() => lab.model(performance.now()).goal?.state !== 'open', 40_000);
      const ways = { year: () => { lab.sim.rate = 0.1; lab.place('earth', 0.42); }, year2: () => { lab.setMass(2.92); lab.sim.rate = 0.1; }, warm: () => { lab.place('earth', 9); lab.sim.rate = 1; }, hole: () => { lab.run('hole', { radius: 2953.25, distance: 500, motion: 'still' }); lab.sim.rate = 5; },
        share: () => { const e = lab.sim.world.body('earth').pos; lab.place('venus', 1, Math.atan2(e[1], e[0]) * 180 / Math.PI + 60); lab.sim.rate = 5; }, out: () => { lab.setBody('jupiter', { m: 1000 }); lab.place('jupiter', 2); lab.sim.rate = 1; }, out2: () => { lab.run('rogue', { mass: 13, miss: 0.01 }); lab.sim.rate = 15 / 365.25; } };
      for (const [id, way] of Object.entries(ways)) { let a, g; for (let k = 0; k < 9; k++) { await p.evaluate((i) => lab.goal(i), id.replace('2', '')); await wait(400); a = await st(); await p.evaluate(way); await over(); g = await st(); if (id !== 'out' || g?.state === 'won') break; } /* the ways that the hints name must work at once; with Jupiter as a third heavy body Earth is hit now and then instead */ say(a?.state === 'open' && g?.state === 'won' && !/NaN|undefined/.test(g.say + g.why), `goal ${id}: ${g?.state}, "${g?.say}"`); }
      await p.evaluate(() => { lab.goal('out'); lab.run('push-earth', {}); }); await over(); say((await st())?.state === 'lost', 'throwing Earth out by hand does not count'); await p.evaluate(() => { lab.goal(); lab.reset(); });
    }),
    part('puzzle', async ({ p, wait, until }) => { // one day of today's puzzle, from the button to the text for friends; what is kept, and what ends it
      const st = () => p.evaluate(() => lab.today.model()), over = () => until(() => lab.today.model()?.state !== 'runs', 60_000), go = () => p.click('.ul-go:visible'), way = () => p.evaluate(() => { const m = lab.today.model(), h = [...m.hint.matchAll(/” to (-?[\d.,]+)/g)].map((x) => Number(x[1].replace(/,/g, ''))); m.dials.forEach((d, i) => lab.today.set(d.id, h[i])); });
      await p.click('.ul-todaybtn'); await until(() => lab.today.on, 8000); await wait(700); let s = await st(); const t0 = await p.evaluate(() => lab.sim.world.t); await wait(500);
      say(s.state === 'set' && s.tries === 0 && t0 === 0 && await p.evaluate(() => lab.sim.world.t) === 0 && /#puzzle$/.test(await p.evaluate(() => lab.address())), `today's puzzle waits for its dials: ${s.title}`);
      await go(); await wait(1500); say(/^Try 1\. /.test(await p.innerText('.ul-goal')), 'a try runs and says how it goes'); await over(); await wait(200); s = await st(); say(s.state === 'missed' && s.tries === 1 && s.tell.length > 5 && await p.isVisible('.ul-day'), `the first setting misses: ${s.verdict} ${s.tell}`);
      await way(); await go(); await over(); s = await st(); const shared = await p.evaluate(() => lab.today.share()); say(s.state === 'won' && s.solved && s.tries === 2 && /Solved in 2 tries, with real gravity\.\n\S █\nhttp.*#puzzle$/.test(shared), `the known way wins: ${s.verdict}`);
      await p.click('.ul-quiet:text("Play it again")'); await wait(300); await go(); await over(); s = await st(); say(s.tries === 2 && s.solved, 'playing it again does not change the result');
      await p.evaluate(() => lab.run('hole', {})); await wait(500); say(await p.evaluate(() => !lab.today.on && lab.sim.did.id === 'hole' && lab.sim.playing) && !await p.isVisible('.ul-day'), 'another experiment ends the puzzle');
      await p.evaluate(() => lab.reset()); await p.goto('about:blank'); await p.goto(`${url}#puzzle`); await until(() => window.lab?.today.on, 15_000); s = await st(); say(s.state === 'won' && s.tries === 2 && s.row === 1, 'the result is still there when one comes back');
      await p.click('.ul-leave'); await wait(600); say(await p.evaluate(() => !lab.today.on && !lab.sim.disturbed && lab.sim.playing && lab.model(performance.now()).untouched), 'and leaving it brings the solar system back');
    }),
    part('tour', async ({ p, wait }) => {
      const stop = () => p.evaluate(() => { const m = lab.model(performance.now()); return { n: m.tour?.n ?? 0, of: m.tour?.of, show: m.show?.id ?? '', place: m.placeId, title: document.querySelector('.ul-tourtitle').textContent, open: !document.querySelector('.ul-panel').hidden, bad: /NaN|undefined|Infinity/.test(document.body.innerText) }; });
      await p.evaluate(() => [...document.querySelectorAll('button')].find((b) => b.textContent === 'Take the tour').click()); await wait(900); let s = await stop(); const met = [];
      for (let i = 1; i <= s.of; i++) { s = await stop(); if (s.n !== i || !s.open || s.bad) break; met.push(s.show || s.place); if (i < s.of) { await p.evaluate(() => [...document.querySelectorAll('.ul-tourfoot button')].find((b) => b.textContent === 'Next').click()); await wait(1600); } }
      say(met.length === s.of && met.at(-1) === 'solar' && ['planets', 'sgr-a', 'fall', 'merge', 'andromeda', 'cosmos'].every((x) => met.includes(x)), `the tour goes through ${met.length} of ${s.of} stops: ${met.join(', ')}`);
      await p.evaluate(() => { for (let i = 0; i < 16; i++) lab.tour(i); lab.tour(9); }); await wait(2500); s = await stop(); say(s.show === '' && s.place === 'sgr-a', `pressing Next quickly ends where it should: ${s.place} ${s.show}`);
      await p.evaluate(() => document.querySelector('[aria-label="End the tour"]').click()); await wait(200); s = await stop(); say(s.n === 0 && !s.open, 'the tour ends');
    }),
    part('places', async ({ p, wait }) => {
      // every place, by the same way a visitor goes there
      const ids = await p.evaluate(() => lab.places.map((q) => q.id));
      const land = async () => { for (let i = 0; i < 80; i++) { await wait(150); if (await p.evaluate(() => lab.stage.flying === 0)) return; } };
      for (const id of [...ids.filter((q) => q !== 'solar'), 'solar']) {
        await p.evaluate((i) => lab.go(i), id); await land(); await p.waitForFunction(() => lab.sim.wait <= 0 || lab.model(0).out, null, { timeout: 8000 }); await wait(700);
        const a = await p.evaluate((i) => { const m = lab.model(performance.now()), w = lab.sim.world, q = lab.places.find((x) => x.id === i), t = document.body.innerText; return { n: w.bodies.length, ok: w.bodies.every((b) => [...b.pos, ...b.vel, b.m, b.r].every(Number.isFinite)), pos: w.bodies.map((b) => b.pos.join()).join(), star: m.star, far: Math.abs(Math.log(lab.stage.dist / (i === 'galaxy' ? 95000 * 63241 : i === 'solar' ? 105 : q.frame))), bad: t.match(/NaN|undefined|Infinity|\[object/)?.[0], out: !!m.out, place: m.place }; }, id);
        await wait(500); const later = await p.evaluate(() => lab.sim.world.bodies.map((b) => b.pos.join()).join());
        say(a.ok && a.n > 1 && a.far < 0.3 && !a.bad && a.out === (id === 'galaxy') && (id === 'galaxy' || later !== a.pos), `place ${id}: ${a.n} bodies move, "${a.star}"${a.bad ? `, says ${a.bad}` : ''}${a.far < 0.3 ? '' : `, camera off by e^${a.far.toFixed(2)}`}`);
      }
      // a link opens what was on the screen when it was copied
      const seen = () => p.evaluate(() => { const m = lab.model(performance.now()); return { url: lab.address().split('#')[1] ?? '', star: m.star, place: m.placeId, show: m.show?.id ?? '', title: lab.sim.title, sky: lab.stage.stand?.id ?? '' }; });
      for (const make of [() => { lab.setMass(3); lab.setAge(2e8); lab.standOn('earth'); }, () => lab.run('hole', { radius: 5000, distance: 3 }), () => { lab.go('trappist-1'); lab.standOn('trappist-1e'); }, async () => { await lab.openShow('merge'); lab.sim.playing = false; lab.host.seek(0.5); }]) {
        await p.evaluate(() => { lab.closeShow(); lab.go('solar'); lab.reset(); }); await wait(300); await p.evaluate(make); await wait(700); const was = await seen();
        await p.evaluate(() => { lab.closeShow(); lab.go('solar'); lab.reset(); }); await wait(300); await p.evaluate((h) => { location.hash = `#${h}`; }, was.url); await wait(1500); const is = await seen();
        const same = (q) => JSON.stringify({ ...q, url: q.url.replace(/(age|at)=[^&]*/, '') }); say(was.url && same(was) === same(is), `link #${was.url} opens the same again${same(was) === same(is) ? '' : `: ${JSON.stringify(is)} instead of ${JSON.stringify(was)}`}`);
        await p.evaluate(() => { history.replaceState(null, '', location.pathname); lab.sim.playing = true; });
      }
      await p.evaluate(() => { lab.closeShow(); lab.go('solar'); lab.reset(); }); await wait(500);
      // the sky of a few worlds, against the real width of the Sun and Jupiter there
      for (const [id, of, deg] of [['earth', 'sun', 0.53], ['io', 'jupiter', 19.6], ['mars', 'sun', 0.35]]) {
        await p.evaluate((i) => lab.standOn(i), id); await wait(700);
        const r = await p.evaluate((q) => { const w = lab.sim.world, a = w.body(q.id), b = w.body(q.of), m = lab.model(performance.now()); return { d: (2 * Math.asin(b.r / Math.hypot(...a.pos.map((x, i) => x - b.pos[i]))) * 180) / Math.PI, say: m.now, title: m.star, on: lab.stage.stand?.id }; }, { id, of });
        say(r.on === id && Math.abs(r.d / deg - 1) < 0.12 && !/NaN|undefined/.test(r.say), `${r.title}: ${of} ${r.d.toFixed(2)} degrees wide (known: about ${deg})`);
      }
      await p.evaluate(() => lab.standOn()); await wait(400); say(await p.evaluate(() => !lab.stage.stand && lab.stage.camera.fov === 42), 'leaving a sky brings the usual view back');
      await p.evaluate(() => lab.go('galaxy')); await land(); await wait(500);
      const spot = await p.evaluate(() => { const q = lab.stage.screen.find((x) => x.id === 'place:sgr-a'); return q && { x: q.x, y: q.y }; }); if (spot) await p.mouse.click(spot.x, spot.y); await wait(500); await land();
      const at = await p.evaluate(() => ({ id: lab.sim.here.id, star: lab.model(performance.now()).star })); say(at.id === 'sgr-a' && /Sagittarius/.test(at.star), `a press on the middle of the galaxy leads to ${at.star}`);
    }),
    part('nothing leaks', async ({ p, wait, until }) => { // what one place or experiment leaves behind must not show in the next
      const notes = () => p.evaluate(() => document.querySelector('.ul-log').innerText);
      await p.evaluate(() => lab.go('cygnus-x1')); await wait(1200); const one = await notes(); await p.evaluate(() => lab.go('sgr-a')); await wait(1200); const two = await notes();
      say(/first black hole ever found/.test(one) && !/first black hole ever found/.test(two) && /4.3 million/.test(two), 'every place shows its own words');
      await p.evaluate(() => { lab.go('solar'); lab.reset(); lab.run('swap-star', { star: 'betelgeuse' }); }); await wait(900); await p.evaluate(() => lab.run('stop-earth')); await wait(600);
      let s = await p.evaluate(() => { const w = lab.sim.world; return { sun: w.body('sun')?.name, m: w.body('sun')?.m, earth: !!w.body('earth'), title: lab.model(performance.now()).title }; }); say(s.sun === 'The Sun' && Math.abs(s.m - 1) < 0.01 && s.earth && s.title === 'Stop Earth in its orbit', `after another star our own Sun is back: ${JSON.stringify(s)}`);
      await p.evaluate(() => { lab.reset(); lab.watchEnd(); lab.setAge(5e11); lab.go('galaxy'); }); await wait(600); s = await p.evaluate(() => ({ m: lab.sim.mass, age: lab.sim.age })); say(Math.abs(s.age - 4.57e9) < 1e7, 'the galaxy has the Sun of today in it');
      await p.evaluate(() => { lab.go('solar'); lab.reset(); lab.tour(5); }); await wait(500); await p.evaluate(() => lab.tour()); await wait(200); s = await p.evaluate(() => ({ off: lab.sim.disturbed, sun: !!lab.sim.world.body('sun'), age: lab.sim.age })); say(!s.off && s.sun && Math.abs(s.age - 4.57e9) < 1e7, 'leaving the tour leads back to the Sun of today');
      // the life zone, by the model of Kopparapu and others: 0.95 to 1.7 AU today, and further out for a brighter Sun
      await p.evaluate(() => { lab.reset(); lab.zone(true); }); await wait(400); const now = await p.evaluate(() => lab.model(performance.now()).now); say(/from 0.95 to 1.7 AU/.test(now) && /Earth is in there/.test(now) && /Mars/.test(now), `life zone today: ${now}`);
      await p.evaluate(() => { lab.setAge(1.19e10); lab.zone(true); }); await wait(400); const late = await p.evaluate(() => lab.model(performance.now()).now); say(/from \d/.test(late) && !/Earth is in there/.test(late), `life zone of the red giant: ${late}`);
    }),
    part('build', async ({ p, wait, until }) => { // a system made by hand, with the panel, the mouse and a link
      const dialTo = (label, v) => p.evaluate(([l, x]) => { const i = [...document.querySelectorAll('.ul-build .ul-dial')].find((q) => q.querySelector('.ul-dial-name').textContent === l).querySelector('input'); i.value = x; i.dispatchEvent(new Event('input', { bubbles: true })); }, [label, v]);
      await p.locator('.ul-open', { hasText: 'Try something' }).click(); await p.locator('.ul-try', { hasText: 'Build your own' }).click(); await p.locator('.ul-stand', { hasText: 'Start with only' }).click(); await wait(300); say(await p.evaluate(() => lab.sim.world.bodies.length === 1 && lab.model(performance.now()).bodies.length === 1), 'only the Sun is left, and the list says so');
      await p.locator('.ul-build .ul-name input').fill('Terra'); await p.locator('.ul-go', { hasText: 'Add it' }).click(); await wait(500); await p.locator('.ul-preset', { hasText: 'Jupiter' }).click(); await dialTo('Path', 0.4); await p.locator('.ul-go', { hasText: 'Add it' }).click(); await wait(600);
      let s = await p.evaluate(() => { const w = lab.sim.world; return w.bodies.map((b) => { const c = w.body('sun'); return { name: b.name, d: Math.hypot(...b.pos.map((x, i) => x - c.pos[i])), m: b.m }; }); }); say(s.length === 3 && s[1].name === 'Terra' && Math.abs(s[1].d - 1.3) < 0.02 && Math.abs(s[2].m - 9.5458e-4) < 1e-6 && Math.abs(s[2].d - 2.21 * 1.4) < 0.05, `two worlds added with the panel: ${s.slice(1).map((b) => `${b.name} at ${b.d.toFixed(2)} AU`).join(', ')}`);
      await dialTo('Distance', 0); say(await p.locator('.ul-build .ul-go').isDisabled(), 'what would be inside the Sun cannot be added'); const url = await p.evaluate(() => lab.address());
      await p.evaluate(() => lab.reset()); await wait(300); say(await p.evaluate(() => lab.sim.world.bodies.length > 10 && !lab.sim.disturbed), 'starting again brings the real system back'); await p.evaluate((h) => { location.hash = h; }, url.split('#')[1]); await wait(900);
      s = await p.evaluate(() => { const w = lab.sim.world, m = lab.model(performance.now()); return { n: w.bodies.map((b) => b.name).join(', '), title: m.title, list: m.bodies.length }; }); say(s.n === 'The Sun, Terra, The new world' && s.title === 'Your own system' && s.list === 3, `a link brings a built system back: ${s.n} (${url.length} letters)`); await p.evaluate(() => history.replaceState(null, '', location.pathname));
      const all = await p.evaluate(() => { const out = []; for (const pl of lab.places.filter((q) => q.id !== 'galaxy')) { lab.go(pl.id); for (const part of [{ made: 'world', suns: 3e-6, au: 3 }, { made: 'world', suns: 0.5, au: 40 }, { made: 'hole', suns: 10, au: 300, stretch: 0.5 }]) { const f = lab.forecast(part), b = lab.addBody(part); if (!f.no !== !!b || /NaN|undefined/.test(f.text)) out.push(`${pl.id}: ${f.text}`); } const m = lab.model(performance.now()); if (!lab.sim.world.bodies.every((b) => [...b.pos, ...b.vel, b.r].every(Number.isFinite)) || /NaN|undefined/.test(JSON.stringify([m.title, m.now, m.facts]))) out.push(pl.id); } return out; }); say(!all.length, `worlds, stars and holes can be added at every place ${all.join(' / ')}`);
      await p.evaluate(() => { lab.go('solar'); lab.reset(); lab.takeAway('sun'); }); await wait(400); say(await p.evaluate(() => !lab.sim.world.body('sun') && !!lab.sim.ghost), 'the Sun can be taken away, and its last light is still on the way');
    }),
    part('phone on its side', async ({ p, wait }) => {
      await p.setViewportSize({ width: 844, height: 390 }); await wait(500); await p.evaluate(() => lab.tour(0)); await wait(700);
      const h = await p.evaluate(() => { const a = document.querySelector('.ul-panel').getBoundingClientRect(), n = [...document.querySelectorAll('.ul-panel .ul-go')].find((q) => q.offsetHeight)?.getBoundingClientRect(); return { h: a.height, next: !!n && n.bottom <= innerHeight && n.top >= 0 }; }); say(h.h > 330 && h.next, `a panel has the whole height: ${Math.round(h.h)} of 390 pixels, and Next is in sight`);
      await p.evaluate(() => { lab.tour(); lab.openShow('impact'); }); await wait(1500); const t = await p.evaluate(() => { const id = document.querySelector('.ul-id').getBoundingClientRect(), log = document.querySelector('.ul-log').getBoundingClientRect(); return [id.bottom, log.top, log.height]; }); say(!t[2] || t[0] <= t[1] + 16, `the words at the top and the log do not cover each other (${t.map(Math.round)})`);
    }),
    part('impact', async ({ p, wait, until }) => { // every real case, against what is known about it
      for (const [id, test, known] of [['chicxulub', (f) => /million megatons/.test(f.Energy) && parseFloat(f.Crater) > 150 && parseFloat(f.Crater) < 210, 'a crater of 180 to 200 km'], ['chelyabinsk', (f) => /^(4|5)\d0,000 tons/.test(f.Energy) && f.Crater === 'none' && /bursts (2\d|3\d)/.test(f['In the air']), 'about 500,000 tons, 27 to 33 km up'], ['tunguska', (f) => f.Crater === 'none' && /^as far/.test(f['Trees fall']), 'fallen trees and no crater'], ['arizona', (f) => parseFloat(f.Crater) > 1 && parseFloat(f.Crater) < 1.5, 'a crater of 1.2 km'], ['apophis', (f) => /megatons/.test(f.Energy) && parseFloat(f.Crater) > 3, 'it would leave a crater of several km']]) {
        await p.evaluate(async (i) => { const s = lab.shows.find((x) => x.id === 'impact'), q = s.presets.find((x) => x.id === i); await lab.openShow('impact', q.set); lab.host.seek(0.9); }, id); await wait(700);
        const r = await p.evaluate(() => { const m = lab.model(performance.now()); return { f: Object.fromEntries(m.show.facts.map((q) => [q.label, q.value])), open: !!lab.host.run }; }); say(r.open && test(r.f), `impact ${id}: ${r.f.Energy}, crater ${r.f.Crater} (known: ${known})`);
      }
      const link = await p.evaluate(async () => { const s = lab.shows.find((x) => x.id === 'impact'); await lab.openShow('impact', s.presets.find((x) => x.id === 'chelyabinsk').set); return lab.address(); }); say(/angle=18/.test(link), `a link keeps how steep it comes in: ${link.split('#')[1]}`);
    }),
  ]);
  say(!all_errs.length, `no errors on the page ${[...new Set(all_errs)].slice(0, 5).join(' / ')}`);
} finally { await b.close(); }
console.log(bad ? `${bad} missed` : 'all as expected'); process.exit(bad ? 1 : 0);
