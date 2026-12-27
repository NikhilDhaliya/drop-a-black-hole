// The asteroids on the real page: what the graphics chip makes of them against the page's own gravity, going back in time, and the highest speed. Not part of npm test:
// it needs Chrome with a graphics card and a page that is being served by `npm run dev`.   node tests/check-belt.mjs [http://127.0.0.1:5190/]   (about a minute; exit code 1 on a miss)
import { chromium } from 'playwright-core';
const url = process.argv[2] ?? 'http://127.0.0.1:5190/', wait = (ms) => new Promise((r) => setTimeout(r, ms));
const b = await chromium.launch({ executablePath: process.env.CHROME ?? '/usr/bin/google-chrome', args: ['--headless=new', '--use-angle=gl-egl', '--ignore-gpu-blocklist', '--no-first-run'] });
let bad = 0; const say = (ok, what) => { if (!ok) bad++; console.log(ok ? '  ok  ' : ' MISS ', what); };
try {
  const p = await (await b.newContext({ viewport: { width: 1440, height: 900 } })).newPage(), errs = []; p.on('console', (m) => m.type() === 'error' && errs.push(m.text())); p.on('pageerror', (e) => errs.push(e.message));
  await p.goto(url); await p.waitForFunction(() => window.lab?.stage.swarm?.count >= 1 << 20, null, { timeout: 30_000 });
  // 40 asteroids from every part of the belt, followed by src/physics/world.ts from the same beginning
  for (const [id, set, rate, years, what, middle, most] of [['hole', { radius: 14766, distance: 4, motion: 'passing by' }, 0.5, 2.5, 'a hole of 5 Suns passes at 4 AU', 0.02, 0.06], ['second-sun', { mass: 1, closest: 3 }, 1, 6, 'a second Sun passes at 3 AU', 0.08, 0.4]]) {
    await p.evaluate(([id, set, rate]) => { const l = window.lab, w = l.stage.swarm; l.reset(); l.run(id, set); window.was = { bodies: l.sim.world.bodies.map((b) => ({ ...b, pos: [...b.pos], vel: [...b.vel] })), day: w.day0, o: w.o0, v: w.v0 }; l.sim.wait = 0; l.sim.rate = rate; }, [id, set, rate]);
    await p.waitForFunction((y) => window.lab.sim.world.t >= y, years, { timeout: 60_000 });
    const r = await p.evaluate(async () => {
      const l = window.lab; l.sim.playing = false; await new Promise((r) => setTimeout(r, 400)); const { World } = await import("/src/physics/world.ts"), { NUMBERS, stateAt, unpack } = await import('/src/physics/belt.ts'); const w = l.stage.swarm, all = 1 << 17, q = w.peek(1, all), W = window.was, sun = W.bodies.find((b) => b.id === 'sun'), pick = Array.from({ length: 40 }, (_, i) => Math.floor(((i + 0.5) / 40) * all));
      const own = pick.map((n, i) => { const s = stateAt(unpack(q.orbits, NUMBERS * n), W.day); return { id: `a${i}`, name: 'a', kind: 'planet', m: 1e-20, r: 1e-9, color: '#fff', pos: s.pos.map((x, k) => x + sun.pos[k]), vel: s.vel.map((x, k) => x + sun.vel[k]) }; });
      const world = new World([...W.bodies.filter((b) => b.kind !== 'moon').map((b) => ({ ...b, pos: [...b.pos], vel: [...b.vel] })), ...own], 10), c = performance.now(); while (world.t < q.t - 1e-12 && performance.now() - c < 30_000) world.advance(Math.min(0.1, q.t - world.t), 200);
      const sh = w.pulls.shifted(q.t), off = pick.map((n, i) => { const b = world.body(`a${i}`), g = [0, 1, 2].map((k) => q.at[6 * n + k]); if (!b || g[0] > 1e8) return !b && g[0] > 1e8 ? 0 : 99; return Math.hypot(...[0, 1, 2].map((k) => b.pos[k] - W.o[k] - W.v[k] * q.t - sh[k] - g[k])); }).sort((a, b) => a - b); l.sim.playing = true; return { t: q.t, reached: world.t, middle: off[20], most: off[36] };
    });
    say(Math.abs(r.reached - r.t) < 1e-6 && r.middle < middle && r.most < most, `${what}: after ${r.t.toFixed(1)} years the middle one is ${r.middle.toFixed(4)} AU off, nine of ten less than ${r.most.toFixed(3)} AU`);
  }
  // Nothing is kept of the past: after going back they run again from the beginning, and must come out the same
  const mean = () => p.evaluate(() => { const w = window.lab.stage.swarm, q = w.peek(1, 1 << 17); let h = 0, n = 0; for (let i = 0; i < q.at.length; i += 6 * 97) if (q.at[i] < 1e8) { h += Math.hypot(q.at[i], q.at[i + 1], q.at[i + 2]); n++; } return { t: q.t, au: h / n }; }), back = (y) => p.evaluate((y) => { const l = window.lab; l.rewind(y); l.sim.playing = false; }, y);
  await p.evaluate(() => { const l = window.lab; l.reset(); l.run('hole', { radius: 14766, distance: 4, motion: 'passing by' }); l.sim.wait = 0; l.sim.rate = 1; }); await p.waitForFunction(() => window.lab.sim.world.t > 3.05, null, { timeout: 30_000 });
  await back(3); await wait(2500); const one = await mean(); await back(1); await wait(1500); const early = await mean(); await back(3); await wait(2500); const two = await mean();
  say(Math.abs(one.t - 3) < 0.05 && Math.abs(early.t - 1) < 0.05 && Math.abs(two.t - one.t) < 1e-6 && Math.abs(one.au - two.au) < 0.05, `back to 1 year and again to 3: ${one.au.toFixed(3)} and ${two.au.toFixed(3)} AU from the middle on average`);
  // As fast as time goes: fewer of them may be seen, but some, and the page must not slow down
  await p.evaluate(() => { const l = window.lab; l.reset(); l.run('push-earth', { percent: 5 }); l.selectAll(); l.stage.look('sun', 9); l.sim.wait = 0; l.sim.rate = 100; }); await wait(4000);
  const f = await p.evaluate(() => new Promise((ok) => { const t = [], seen = []; let q = performance.now(); const go = (n) => { t.push(n - q); q = n; seen.push(Math.min(...window.lab.stage.swarm.quarters.map((x) => x.drawn))); t.length < 90 ? requestAnimationFrame(go) : ok({ ms: t.slice(5).sort((a, b) => a - b)[42], seen: seen.filter((x) => x > 0).length / seen.length, years: window.lab.sim.world.t, count: window.lab.stage.swarm.count }); }; requestAnimationFrame(go); }));
  say(f.ms < 20 && f.seen > 0.8, `100 years a second, ${Math.round(f.years)} years in, ${(f.count / 1e6).toFixed(1)} million of them: ${f.ms.toFixed(1)} ms a picture, seen in ${Math.round(f.seen * 100)}% of the pictures`);
  say(!errs.length, errs.length ? errs.slice(0, 3).join(' | ') : 'no errors');
} finally { await b.close(); }
process.exit(bad ? 1 : 0);
