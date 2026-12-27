// Saturn's ring on the real page: what the graphics chip makes of its pieces against the page's own gravity, and going back in time. Not part of npm test:
// it needs Chrome with a graphics card and a page that is being served by `npm run dev`.   node tests/check-ring.mjs [http://127.0.0.1:5190/] [soft]   (about a minute; exit code 1 on a miss; `soft`: without a graphics card, much slower)
import { chromium } from 'playwright-core';
const url = process.argv[2] ?? 'http://127.0.0.1:5190/', soft = process.argv.includes('soft'), only = process.argv.find((x) => /^\d$/.test(x)), wait = (ms) => new Promise((r) => setTimeout(r, ms)), long = soft ? 600_000 : 60_000;
const b = await chromium.launch({ executablePath: process.env.CHROME ?? '/usr/bin/google-chrome', args: ['--headless=new', ...(soft ? ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox'] : ['--use-angle=gl-egl']), '--ignore-gpu-blocklist', '--no-first-run'] });
let bad = 0; const say = (ok, what) => { if (!ok) bad++; console.log(ok ? '  ok  ' : ' MISS ', what); };
// what is done to Saturn, how fast time goes and how long, years
const CASES = [
  ['a hole a third as heavy as Saturn comes past, close to the ring', (l) => l.addBody({ made: 'hole', suns: 1e-4, au: 0.0035, stretch: 0.72, around: 'saturn' }), 0.002, 0.008],
  ['Saturn is taken away', (l) => l.takeAway('saturn'), 0.002, 0.004],
  ['Saturn weighs half as much', (l) => l.setBody('saturn', { m: 0.5 }), 0.002, 0.006],
  ['a hole of one Sun comes past Saturn', (l) => l.addBody({ made: 'hole', suns: 1, au: 0.06, stretch: 0.6, around: 'saturn' }), 0.002, 0.0085],
];
try {
  const p = await (await b.newContext({ viewport: soft ? { width: 480, height: 300 } : { width: 1440, height: 900 } })).newPage(), errs = []; p.on('console', (m) => m.type() === 'error' && errs.push(m.text())); p.on('pageerror', (e) => errs.push(e.message));
  await p.goto(url); await p.waitForFunction(() => window.lab?.stage.ring && window.lab.stage.swarm, null, { timeout: long }); if (soft) await p.evaluate(() => { const s = window.lab.stage; s.keepUp = () => 0; s.swarm.want = 1; });
  for (const [i, [what, change, rate, years]] of CASES.entries()) {
    if (only && +only !== i) continue;
    await p.evaluate(([f, rate]) => { const l = window.lab, copy = (b) => ({ ...b, pos: [...b.pos], vel: [...b.vel] }); l.reset(); l.select('saturn'); const saturn = copy(l.sim.world.body('saturn')); (0, eval)(f)(l); window.was = { saturn, bodies: l.sim.world.bodies.map(copy) }; l.stage.look(l.sim.world.body('saturn') ? 'saturn' : 'sun', l.sim.world.body('saturn') ? 0.004 : 1); l.sim.wait = 0; l.sim.playing = true; l.sim.rate = rate; }, [change.toString(), soft ? rate / 2 : rate]);
    await p.waitForFunction((y) => window.lab.sim.world.t >= y, years, { timeout: long }); await p.evaluate(() => { window.lab.sim.playing = false; }); await wait(soft ? 5000 : 500);
    const r = await p.evaluate(async () => {
      const l = window.lab, R = l.stage.ring, W = window.was, copy = (b) => ({ ...b, pos: [...b.pos], vel: [...b.vel] }), [{ World }, { AXIS, SATURN, spread }, { AU_KM, GM }] = await Promise.all(['/src/physics/world.ts', '/src/physics/saturnring.ts', '/src/types.ts'].map((x) => import(x)));
      if (!R.loose || !R.halves) return { no: JSON.stringify({ t: l.sim.world.t, loose: R.loose, at: R.at, seen: R.points.visible }) };
      const all = 1 << 10, q = R.peek(all), seeds = spread(all), pick = Array.from({ length: 40 }, (_, i) => Math.floor(((i + 0.5) / 40) * all)), len = Math.hypot(AXIS[0], AXIS[1]), X = [-AXIS[1] / len, AXIS[0] / len, 0], Y = [AXIS[1] * X[2] - AXIS[2] * X[1], AXIS[2] * X[0] - AXIS[0] * X[2], AXIS[0] * X[1] - AXIS[1] * X[0]];
      const world = new World(W.bodies.map(copy), 10), go = (to) => { const c = performance.now(); while (world.t < to - 1e-12 && performance.now() - c < 40_000) world.advance(Math.min(1e-3, to - world.t), 200); }; go(q.from); const s = world.body('saturn') ?? W.saturn;
      pick.forEach((n, i) => { const r = seeds[2 * n], w = Math.sqrt((GM * SATURN.m) / r) / r, a = seeds[2 * n + 1] + w * q.turned; world.add({ id: `a${i}`, name: 'a', kind: 'planet', m: 1e-20, r: 1e-13, color: '#fff', pos: s.pos.map((x, k) => x + r * (Math.cos(a) * X[k] + Math.sin(a) * Y[k])), vel: s.vel.map((x, k) => x + r * w * (Math.cos(a) * Y[k] - Math.sin(a) * X[k])) }); }); go(q.t);
      const h = world.body(q.host), there = pick.filter((n) => q.at[3 * n] < 1e8), mid = (v) => v.sort((a, b) => a - b)[v.length >> 1], c = [0, 1, 2].map((k) => mid(there.map((n) => q.at[3 * n + k]))), wide = mid(there.map((n) => Math.hypot(...c.map((x, k) => q.at[3 * n + k] - x)))) * AU_KM, off = pick.map((n, i) => { const b = world.body(`a${i}`), g = [0, 1, 2].map((k) => q.at[3 * n + k]), gone = g[0] > 1e8; return !b || gone ? (!b && gone ? -1 : 9e9) : Math.hypot(...[0, 1, 2].map((k) => b.pos[k] - h.pos[k] - g[k])) * AU_KM; }).sort((a, b) => a - b), rest = off.filter((x) => x >= 0);
      return { t: q.t, now: l.sim.world.t, from: q.from, host: q.host, reached: world.t, lost: pick.filter((n) => q.at[3 * n] > 1e8).length, middle: rest[rest.length >> 1] ?? 0, most: off[36], agree: off.filter((x) => x < 0.01 * wide).length, wide, off: off.map(Math.round).join(' '), seen: R.points.visible, left: R.left };
    });
    if (r.no) { say(false, `${what}: they are not on their own: ${r.no}`); continue; } if (soft) console.log(JSON.stringify(r));
    say(Math.abs(r.reached - r.t) < 1e-9 && Math.abs(r.t - r.now) < 1e-9 && r.agree >= 20 && r.most < 0.1 * r.wide, `${what}: after ${(r.t * 365.25).toFixed(1)} days ${r.lost} of 40 are gone in both, those left are spread over ${Math.round(r.wide)} km and the middle one of them is ${Math.round(r.middle)} km off; 36 of the 40 are gone in both or less than ${Math.round(Math.max(0, r.most))} km off`);
  }
  // Nothing is kept of the past: after going back they run again from the moment they were let go, and must come out the same
  if (!only || only === '4') {
    const peek = () => p.evaluate(() => { const R = window.lab.stage.ring; if (!R.halves || !R.loose) return null; const q = R.peek(1000); return { t: q.t, at: [...q.at] }; }), back = async (y) => { await p.evaluate((y) => { const l = window.lab; l.rewind(y); l.sim.playing = false; }, y); await wait(soft ? 12_000 : 2000); return peek(); };
    await p.evaluate(([f, rate]) => { const l = window.lab; l.reset(); l.select('saturn'); (0, eval)(f)(l); l.stage.look('saturn', 0.004); l.sim.wait = 0; l.sim.playing = true; l.sim.rate = rate; }, [CASES[0][1].toString(), 0.002]); await p.waitForFunction(() => window.lab.sim.world.t > 0.0051, null, { timeout: long });
    const one = await back(0.005), early = await back(0.002), two = await back(0.005), far = one && two ? Array.from({ length: 1000 }, (_, i) => Math.hypot(...[0, 1, 2].map((k) => one.at[3 * i + k] - two.at[3 * i + k])) * 149_597_870.7).sort((a, b) => a - b) : [9e9];
    say(!!one && !!early && !!two && Math.abs(early.t - 0.002) < 3e-4 && Math.abs(one.t - two.t) < 1e-9 && far[far.length >> 1] < 1000, `back to ${((early?.t ?? 0) * 365.25).toFixed(1)} days and again to ${((two?.t ?? 0) * 365.25).toFixed(1)}: the middle one is ${Math.round(far[far.length >> 1])} km from where it was`);
  }
  say(!errs.length, errs.length ? errs.slice(0, 3).join(' | ') : 'no errors');
} finally { await b.close(); }
process.exit(bad ? 1 : 0);
