// The MCP server as an agent sees it: started over stdio, with a pretended page on the other side. Run: node --test tests/mcp.test.mjs
import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { cp, mkdtemp, mkdir, readdir, rm, symlink, writeFile } from 'node:fs/promises';
import http from 'node:http';
import net from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { beside } from '../mcp/beside.ts';
import { pageServer } from '../mcp/page.ts';
import { makeTools, use } from '../mcp/tools.ts';
import { Plain, amount, readSettings } from '../mcp/predict.ts';
import { EXPERIMENTS, REAL_STARS } from '../src/physics/experiments.ts';

const root = fileURLToPath(new URL('..', import.meta.url));
let dir;
before(async () => {
  dir = await mkdtemp(join(tmpdir(), 'drop-a-black-hole-test-'));
  await mkdir(join(dir, 'dist/assets'), { recursive: true });
  await writeFile(join(dir, 'dist/index.html'), '<!doctype html><html><head><title>Page</title></head><body><header></header></body></html>');
  await writeFile(join(dir, 'dist/assets/a.js'), 'export {}');
  await writeFile(join(dir, 'secret.txt'), 'not yours');
  await symlink(join(dir, 'secret.txt'), join(dir, 'dist/out.txt'));
});
after(() => rm(dir, { recursive: true, force: true }));

// ---------------------------------------------------------------- a small client: one JSON message on each line
const open = new Set();
after(() => { for (const p of open) p.kill('SIGKILL'); });
async function agent(env = {}, hello = true, folder = root) {
  const p = spawn(process.execPath, ['mcp/server.ts'], { cwd: folder, env: { ...process.env, BLACK_HOLE_DIST: join(dir, 'dist'), BLACK_HOLE_PORT: '0', ...env }, stdio: ['pipe', 'pipe', 'pipe'] });
  open.add(p); p.on('close', () => open.delete(p));
  const waiting = new Map(), stray = []; let id = 0, rest = '', log = '';
  p.stderr.on('data', (d) => { log += d; });
  p.stdout.on('data', (d) => {
    rest += d; const lines = rest.split('\n'); rest = lines.pop();
    for (const l of lines) { let m; try { m = JSON.parse(l); } catch { stray.push(l); continue; } const w = waiting.get(m.id); if (w) { waiting.delete(m.id); m.error ? w.no(new Error(m.error.message)) : w.ok(m.result); } }
  });
  const ask = (method, params = {}) => new Promise((ok, no) => { waiting.set(++id, { ok, no }); p.stdin.write(`${JSON.stringify({ jsonrpc: '2.0', id, method, params })}\n`); });
  const tell = (method, params = {}) => p.stdin.write(`${JSON.stringify({ jsonrpc: '2.0', method, params })}\n`);
  const me = {
    p, ask, tell, stray, log: () => log, lastId: () => id,
    call: async (name, args = {}) => { const r = await ask('tools/call', { name, arguments: args }); return { ...r, text: r.content.map((c) => c.text ?? '').join('\n') }; },
    stop: () => new Promise((ok) => { if (p.exitCode !== null) return ok(p.exitCode); p.on('close', ok); p.stdin.end(); }),
  };
  if (hello) { me.about = await ask('initialize', { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'test', version: '1' } }); tell('notifications/initialized'); }
  return me;
}

// ---------------------------------------------------------------- a small page: keeps what it is told, answers like the real one
function get(url, { method = 'GET', headers = {}, body } = {}) {
  return new Promise((ok, no) => {
    const q = http.request(url, { method, headers, agent: false }, (r) => { let t = ''; r.on('data', (d) => { t += d; }); r.on('end', () => ok({ status: r.statusCode, headers: r.headers, text: t })); r.on('error', no); });
    q.on('error', no); q.end(body);
  });
}
const PICTURE = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=';
const body = (id, name, kind, massSuns, distanceAu, circles) => ({ id, name, kind, massSuns, distanceAu, circles });
async function page(url, { answers = {}, headers = {} } = {}) {
  const key = (await get(url)).text.match(/__AGENT__=\{key:"([^"]+)"\}/)[1], base = new URL(url).origin;
  const state = {
    star: 'The Sun', clock: '4.57 billion years old', now: 'Burning steadily, as wide as today.', starAgeYears: 4.57e9, speedYearsPerSecond: 3 / 365.25, playing: true, experiment: null, selected: 'earth',
    facts: [{ label: 'Its year', value: '365 days' }], events: [], bodies: [body('sun', 'The Sun', 'star', 1, 0), body('earth', 'Earth', 'planet', 3e-6, 1, 'sun'), body('moon', 'The Moon', 'moon', 3.7e-8, 0.00257, 'earth'), { ...body('hole', 'The black hole', 'hole', 3.4, 2, 'sun'), held: true }],
  };
  const got = [], bye = []; let ended; const over = new Promise((r) => { ended = r; });
  const reply = (m) => get(`${base}/agent/reply?key=${key}`, { method: 'POST', headers: { 'content-type': 'application/json', origin: base }, body: JSON.stringify(m) });
  const line = await new Promise((ok, no) => {
    const q = http.get(`${base}/agent/events?key=${key}`, { headers: { accept: 'text/event-stream', ...headers }, agent: false }, ok); q.on('error', no);
  });
  let rest = '', lastId = '';
  line.setEncoding('utf8');
  line.on('data', (d) => {
    rest += d; const parts = rest.split('\n\n'); rest = parts.pop();
    for (const part of parts) for (const l of part.split('\n')) {
      if (l.startsWith('id: ')) lastId = l.slice(4);
      if (!l.startsWith('data: ')) continue;
      const m = JSON.parse(l.slice(6));
      if (m.do === 'bye') { bye.push(m); continue; }
      got.push([m.do, m.with]);
      const a = answers[m.do];
      if (a === 'never') continue;
      const special = typeof a === 'function' ? a(m.with, state) : a;
      if (special instanceof Error) void reply({ id: m.id, ok: false, error: special.message });
      else void reply({ id: m.id, ok: true, result: { ...state, ...(m.do === 'picture' ? { picture: { mime: 'image/png', base64: PICTURE } } : {}), ...(special ?? {}) } });
    }
  });
  line.on('close', ended); line.on('error', ended);
  return { key, base, got, bye, over, answers, status: line.statusCode, lastId: () => lastId, close: () => line.destroy(), reply };
}
const linkIn = (text) => text.match(/http:\/\/127\.0\.0\.1:\d+\//)?.[0];
const until = async (f) => { for (let i = 0; i < 500; i++) { if (f()) return; await new Promise((r) => setTimeout(r, 10)); } assert.fail('waited too long'); };

// ---------------------------------------------------------------- the tests
test('tools and instructions', async (t) => {
  const a = await agent();
  assert.equal(a.about.serverInfo.name, 'drop-a-black-hole');
  assert.match(a.about.instructions, /write_on_screen/);
  const { tools } = await a.ask('tools/list'), by = new Map(tools.map((x) => [x.name, x])), words = JSON.stringify(tools).length + a.about.instructions.length;
  t.diagnostic(`${tools.length} tools, ${words} characters: ${[...by.keys()].join(', ')}`);
  assert.ok(tools.length >= 10 && tools.length <= 18);
  assert.ok(words < 27_500, 'an agent carries this in every talk');
  for (const x of tools) {
    assert.equal(x.inputSchema.type, 'object', x.name); assert.ok(!x.inputSchema.anyOf && !x.inputSchema.oneOf, x.name);
    assert.equal(x.inputSchema.additionalProperties, false, x.name); assert.ok(x.title && x.description.length > 60, x.name);
    for (const [k, f] of Object.entries(x.inputSchema.properties ?? {})) assert.ok(f.description, `${x.name}.${k} says what it is`);
  }
  const run = by.get('run_experiment');
  assert.deepEqual(run.inputSchema.properties.experiment.enum, EXPERIMENTS.map((x) => x.id));
  for (const x of EXPERIMENTS) for (const n of x.needs ?? []) assert.ok(run.description.includes(`${n.id} (`), `${x.id}: ${n.id}`);
  assert.deepEqual(by.get('change_sun').inputSchema.properties.realStar.enum, Object.values(REAL_STARS).map((s) => s.name));
  assert.equal(by.get('add_black_hole').inputSchema.properties.distanceAu.maximum, 2000);
  assert.deepEqual(a.stray, [], 'nothing but messages on stdout');
  assert.equal(await a.stop(), 0, 'it ends by itself when the agent leaves');
});

test('the newer handshake (2026-07-28) works too', async () => {
  const a = await agent({}, false);
  const env = { 'io.modelcontextprotocol/protocolVersion': '2026-07-28', 'io.modelcontextprotocol/clientInfo': { name: 'test', version: '1' }, 'io.modelcontextprotocol/clientCapabilities': {} };
  const d = await a.ask('server/discover', { _meta: env });
  assert.ok(d.supportedVersions.includes('2026-07-28'), JSON.stringify(d).slice(0, 300));
  const r = await a.ask('tools/call', { name: 'star_life', arguments: {}, _meta: env });
  assert.match(r.content[0].text, /lives 12\.5 billion years/);
  assert.equal(await a.stop(), 0);
});

test('predict and star_life work without a page; mistakes get a sentence', async () => {
  const a = await agent();
  const stop = await a.call('predict', { experiment: 'stop-earth', years: 1 });
  assert.match(stop.text, /63 days: Earth fell into the Sun at 61\d km\/s/);
  assert.deepEqual(stop.structuredContent.lost.toSorted(), ['Earth', 'The Moon']);
  assert.equal(stop.structuredContent.stoppedEarly, false);
  assert.ok(Math.abs(stop.structuredContent.events[0].afterYears * 365.25 - 63.4) < 1.5);
  const far = await a.call('predict', { years: '5e9' }); // a number written as text is understood
  assert.match(far.text, /The Sun, 9\.6 billion years old/); assert.match(far.text, /9 to 10 billion/);
  const giant = await a.call('predict', { years: 7.85e9 });
  assert.match(giant.text, /Mercury is inside the Sun/); assert.match(giant.text, /not settled/);
  const moon = await a.call('predict', { changes: [{ body: 'the Moon', sizeTimes: 2 }], years: 1 });
  assert.match(moon.text, /8 times as heavy/); assert.match(moon.text, /Tides in the sea: \d(\.\d+)? times/);
  const c0 = Date.now(), long = await a.call('predict', { experiment: 'push-earth', years: 1e6, seconds: 1 });
  assert.equal(long.structuredContent.stoppedEarly, true); assert.match(long.text, /stopped early/); assert.ok(Date.now() - c0 < 6000);
  const hole = await a.call('predict', { experiment: 'hole', settings: { radius: 10000, distance: 2, motion: 'Still' }, years: 1 });
  assert.match(hole.text, /3\.39 Suns/); assert.match(hole.text, /do not spin/);
  // every limit that is told can be used as it is told
  for (const e of EXPERIMENTS) for (const n of e.needs ?? []) if (n.kind !== 'choice') for (const v of [n.min, n.max]) { const s = readSettings(e.id, { [n.id]: Number(amount(v)) })[n.id]; assert.ok(s >= n.min && s <= n.max, `${e.id} ${n.id} ${amount(v)}`); }
  // the same body named again and again: always times its real weight, never times what the change before had made of it
  const twice = await a.call('predict', { changes: Array.from({ length: 12 }, (_, i) => ({ body: i % 2 ? 'Earth' : 'earth', massTimes: 1e6 })), years: 1, seconds: 2 });
  assert.equal(twice.isError, undefined, twice.text); assert.match(twice.text, /^Earth is 1 million times as heavy\. After/);

  const s20 = await a.call('star_life', { massSuns: 20 });
  assert.match(s20.text, /supernova/); assert.match(s20.text, /not sure/); assert.equal(s20.structuredContent.scienceIsSure, false); assert.equal(s20.structuredContent.leaves, 'neutron star');

  for (const [name, args, say] of [
    ['star_life', { massSuns: 1000 }, /150/], ['star_life', { mass: 20 }, /no field "mass".*massSuns/], ['predict', {}, /years/], ['predict', { experiment: 'stop-earth', settings: { speed: 3 } }, /percent/],
    ['predict', { experiment: 'stop-earth', settings: { percent: 500 } }, /between 10 and 100/], ['predict', { experiment: 'nonsense' }, /stop-earth/], ['predict', { experiment: 'moon' }, /moon-falls/], ['predict', { changes: [{ body: 'Vulcan', massTimes: 2 }], years: 1 }, /no "Vulcan".*Earth/],
    ['predict', { years: 5, settings: { percent: 3 } }, /experiment/], ['add_black_hole', { radiusKm: 10 }, /radiusMeters/], ['predict', { experiment: 'hole', settings: { motion: { x: 'y'.repeat(9000) } } }, /^.{1,300}$/s],
  ]) { const r = await a.call(name, args); assert.equal(r.isError, true, name); assert.match(r.text, say); }
  assert.equal(await a.stop(), 0);
});

test('a page is driven: commands, answers, events, picture, and what the page may refuse', async () => {
  const a = await agent();
  const none = await a.call('add_black_hole', { radiusMeters: 10000, distanceAu: 2 }), url = linkIn(none.text);
  assert.equal(none.isError, true); assert.ok(url, none.text); assert.match(none.text, /see_screen/);

  // the page is opened while the agent waits for it
  const look = a.call('see_screen', { waitForPageSeconds: 10 }), p = await page(url, { answers: {
    wait: (w) => ({ waited: { until: w.untilEvent ? 'event' : 'seconds', years: 0.17, seconds: 12 }, events: [w.untilEvent ? { when: '63 days', text: 'The Moon fell into the Sun at 615 km/s.' } : { when: '63 days', text: 'Earth fell into the Sun at 613 km/s.' }], experiment: 'Stop Earth in its orbit', now: 'Stop Earth in its orbit', clock: '63 days into the experiment' }),
    change: (w) => (w.massTimes > 100 ? new Error('That is too heavy.') : {}),
  } });
  const seen = await look;
  assert.deepEqual(seen.content.map((c) => c.type), ['text', 'image']); assert.equal(seen.content[1].data, PICTURE); assert.match(seen.text, /The Sun, 4\.57 billion years old/); assert.match(seen.text, /Its year: 365 days/);

  const did = async (name, args, want) => { p.got.length = 0; const r = await a.call(name, args); assert.ok(!r.isError, r.text); assert.deepEqual(p.got.filter(([w]) => w !== 'state'), want, name); return r; };
  const hole = await did('add_black_hole', { radiusMeters: 10000, distanceAu: 2 }, [['run', { experiment: 'hole', settings: { radius: 10000, distance: 2, motion: 'still' } }]]);
  assert.match(hole.text, /weighs 3\.39 Suns/); assert.match(hole.text, /20 km wide/);
  const sgr = EXPERIMENTS[0].needs[0].presets.find((q) => q.label === 'Sagittarius A*').value;
  const E = 3.0034896e-6; await did('add_bodies', { onlyTheStar: true, bodies: [{ name: 'Terra', massEarths: 1, distanceAu: 1 }, { what: 'black hole', massSuns: '5', distanceAu: 80 }, { massEarths: 0.01, distanceKm: 149597.8707, around: 'Terra' }] }, [['add', { onlyTheStar: true, bodies: [{ name: 'Terra', suns: E, distanceAu: 1 }, { made: 'hole', suns: 5, distanceAu: 80 }, { suns: 0.01 * E, distanceAu: 0.001, around: 'Terra' }] }]]);
  await did('take_away', { body: 'the Moon' }, [['take', { body: 'moon' }]]); for (const [args, say] of [[{}, /bodies/], [{ bodies: [{ massEarths: 1 }] }, /distance/], [{ bodies: [{ massEarths: 1, massSuns: 1, distanceAu: 1 }] }, /one mass/]]) { const r = await a.call('add_bodies', args); assert.ok(r.isError); assert.match(r.text, say); }
  await did('change_body', { body: 'hole', radiusMeters: 20000 }, [['change', { body: 'hole', radiusMetres: 20000 }]]);
  await did('add_black_hole', { sameAs: 'sagittarius a*', distanceAu: 30 }, [['run', { experiment: 'hole', settings: { radius: sgr, distance: 30, motion: 'still' } }]]);
  await did('change_body', { body: 'the black hole', distanceTimes: 0.5 }, [['change', { body: 'hole', distanceAu: 1 }]]);
  await did('change_body', { body: 'Black hole', letGo: true }, [['letGo', { how: 'still' }]]);
  await did('change_body', { body: 'Black hole', distanceAu: 3, angleDegrees: 180, letGo: 'orbit' }, [['change', { body: 'hole', distanceAu: 3, angle: 180 }], ['letGo', { how: 'orbit' }]]);
  await did('change_body', { body: 'hole', sizeTimes: 3 }, [['change', { body: 'hole', massTimes: 3 }]]);
  const moon = await did('change_body', { body: 'moon', sizeTimes: 2 }, [['change', { body: 'moon', massTimes: 8, sizeTimes: 2 }]]);
  assert.match(moon.text, /8 times as heavy/); assert.deepEqual(p.got.at(-1), ['state', { body: 'earth' }], 'the tides are in the numbers of Earth');
  await did('go_to_time', { yearsFromToday: 5e9, lookAt: 'the solar system' }, [['time', { starAge: 9.57e9 }], ['look', { at: 'all' }]]);
  await did('go_to_time', { experimentDay: 12.5 }, [['time', { experimentDays: 12.5 }]]); assert.ok((await a.call('go_to_time', { experimentDay: 1, starAgeYears: 1 })).isError);
  p.answers.time = { experiment: 'Stop Earth in its orbit', film: { days: 100, past: true, moments: [{ day: 64.2, what: 'Earth falls in' }] } }; const back = (await a.call('go_to_time', { experimentDay: 60 })).text; delete p.answers.time;
  assert.match(back, /Its moments: Earth falls in \(day 64\.2\)\. So far it has run for 100 days/); assert.match(back, /second look at an earlier moment: the experiment has already run to day 100/); p.got.length = 0;
  await did('go_to', { body: 'Earth' }, [['look', { at: 'earth' }]]);
  await did('set_speed', { timesFaster: 10 }, [['time', { speed: 30 / 365.25, playing: true }]]);
  await did('set_speed', { paused: true }, [['time', { playing: false }]]);
  await did('change_sun', { realStar: 'betelgeuse' }, [['run', { experiment: 'swap-star', settings: { star: 'betelgeuse', speeds: 'keep' } }]]);
  await did('change_sun', { massSuns: 25 }, [['star', { mass: 25 }]]);
  const boom = await did('watch_star_die', { massSuns: 20 }, [['star', { mass: 20 }], ['watchEnd', {}]]);
  assert.match(boom.text, /explodes as a supernova/); assert.match(boom.text, /not sure/);
  await did('run_experiment', { experiment: 'stop-earth' }, [['run', { experiment: 'stop-earth', settings: {} }]]);
  const w = await did('wait_for_event', { seconds: 5 }, [['wait', { untilEvent: true, seconds: 5 }], ['wait', { seconds: 2 }]]);
  assert.match(w.text, /63 days: Earth fell into the Sun/); assert.match(w.text, /63 days into the experiment/); assert.equal(w.structuredContent.events.length, 2, 'what comes right after it is told as well');
  p.answers.state = (_w, s) => (p.got.length === 1 ? { ...s, events: [{ when: '64 days', text: 'It has already happened.' }] } : {});
  assert.match((await did('wait_for_event', { seconds: 5 }, [['wait', { seconds: 2 }]])).text, /already happened/); delete p.answers.state;
  await did('write_on_screen', { text: 'Earth <b>falls</b>\u202e\nnow', seconds: 5 }, [['caption', { text: 'Earth <b>falls</b> now', seconds: 5 }]]);
  await did('put_everything_back', {}, [['reset', {}]]);

  // what the page would refuse half way is refused before anything is changed
  for (const [args, say] of [[{ body: 'moon', sizeTimes: 0.05 }, /0\.1 to 100 times as wide/], [{ body: 'earth', distanceAu: 2, letGo: 'fall' }, /stop-earth/], [{ body: 'sun', letGo: 'fall' }, /not being held/]]) {
    p.got.length = 0; const r = await a.call('change_body', args); assert.equal(r.isError, true); assert.match(r.text, say); assert.deepEqual(p.got.map(([w]) => w), ['state']);
  }
  await did('change_body', { body: 'earth', distanceAu: 2, letGo: 'orbit' }, [['change', { body: 'earth', distanceAu: 2 }]]); // it circles by itself
  // a big event on the screen is told as such, not as if it happened to the Sun
  p.answers.state = (_w, s) => ({ ...s, show: { title: 'Fall into a black hole', sure: 'predicted' }, clock: '15 min since letting go', now: 'Riding along.', facts: [{ label: 'Speed', value: '2.8% of the speed of light' }], selected: 'sun', factsOf: 'sun' });
  const show = await did('see_screen', { picture: false, body: 'earth' }, []); delete p.answers.state;
  assert.match(show.text, /big event.*“Fall into a black hole”\. 15 min since letting go: Riding along\./); assert.match(show.text, /Fall into a black hole now: Speed/); assert.match(show.text, /accepted theory predicts/); assert.doesNotMatch(show.text, /The Sun|Distances|a second\./); assert.equal(show.structuredContent.bigEvent, 'Fall into a black hole');
  // blowing up a star starts from the real Sun, whatever was there before
  p.answers.state = (_w, s) => ({ ...s, star: 'Betelgeuse', starBirthSuns: 17.5, experiment: 'Put another star in the Sun’s place' });
  p.answers.watchEnd = (_w, s) => ({ ...s, star: 'Betelgeuse', starBirthSuns: 17.5 }); assert.match((await did('watch_star_die', {}, [['watchEnd', {}]])).text, /The end of Betelgeuse, .*supernova[\s\S]*not sure/); delete p.answers.watchEnd;
  const usual = p.answers.change; p.answers.change = (_w, s) => ({ ...s, starBirthSuns: 35.06, bodies: s.bodies.map((b) => (b.id === 'sun' ? { ...b, massSuns: 29.5 } : b)) });
  assert.match((await did('change_body', { body: 'sun', massTimes: 2 }, [['change', { body: 'sun', massTimes: 2 }]])).text, /born with 35\.1 Suns, 2 times as much as it really was, so it weighs 29\.5 Suns at this age/); p.answers.change = usual;
  await did('watch_star_die', { massSuns: 12 }, [['reset', {}], ['star', { mass: 12 }], ['watchEnd', {}]]); delete p.answers.state;

  const no = await a.call('change_body', { body: 'earth', massTimes: 500 });
  assert.equal(no.isError, true); assert.equal(no.text, 'That is too heavy.');
  assert.match((await a.call('change_body', { body: 'Vulcan', massTimes: 2 })).text, /no "Vulcan" on the page.*Earth/);
  p.got.length = 0; // called together, done one after the other
  await Promise.all([a.call('write_on_screen', { text: 'one' }), a.call('put_everything_back'), a.call('write_on_screen', { text: 'two' })]);
  assert.deepEqual(p.got.map(([x, d]) => d.text ?? x), ['one', 'reset', 'two']);
  assert.equal(await a.stop(), 0);
  await p.over; assert.equal(p.bye.length, 1, 'the page hears that the agent left');
  await assert.rejects(get(url), 'the port is free again');
});

test('other places: the right command, and home again for what needs Earth', async () => {
  const places = [{ id: 'solar', name: 'Solar system', line: 'Home.', lightYears: 0, assumed: '' }, { id: 'sgr-a', name: 'The centre of the Milky Way', line: 'A black hole of 4.3 million Suns.', lightYears: 26700, assumed: 'The gas is left out.' }].map((p) => ({ ...p, ra: 0, dec: 0, bodies: () => [], frame: 1, rate: 1 }));
  const tools = new Map((await makeTools(places)).map((t) => [t.name, t])), got = []; let at = 'sgr-a';
  // the page counts from one body and that body from another: each distance is told once, from where it is counted
  const page = { connected: () => true, url: 'http://127.0.0.1:1/', waitFor: async () => true, send: async (what, w) => {
    got.push([what, w]); if (what === 'go') at = w.place;
    if (what === 'run' && at !== 'solar' && w.experiment === 'stop-earth') throw new Plain('It works only in the solar system.');
    return at === 'solar' ? { place: at, star: 'The Sun', clock: '', now: '', starAgeYears: 4.57e9, playing: true, bodies: [body('sun', 'The Sun', 'star', 1, null), body('earth', 'Earth', 'planet', 3e-6, 1, 'sun')] }
      : { place: at, placeName: 'The centre of the Milky Way', star: 'Sagittarius A*', clock: '3 days here', now: '', starAgeYears: null, playing: true, bodies: [body('sgr-a', 'Sagittarius A*', 'hole', 4.3e6, null), body('s2', 'S2', 'star', 14, 1000, 'sgr-a'), body('s29', 'S29', 'star', 10, 1500, 'sgr-a'), { ...body('odd', 'Sagittarius B', 'hole', 10, 1200, 's2') }] };
  } };
  const did = async (name, args) => { got.length = 0; const t = tools.get(name), a = await use(t, t.input.parse(args), { page }); return { ...a, got: got.filter(([w]) => w !== 'state') }; };
  const go = await did('go_to', { place: 'centre of the Milky Way' });
  assert.deepEqual(go.got, [['go', { place: 'sgr-a' }]]); assert.match(go.text, /26,700 light years/); assert.match(go.text, /4\.3 million Suns/); assert.match(go.text, /The gas is left out/); assert.match(go.text, /On the page \(the centre of the Milky Way\)/); assert.match(go.text, /Distances from Sagittarius A\* now: S2 1,000 AU, S29 1,500 AU\./);
  assert.match((await did('add_black_hole', { sameAs: 'One Sun', distanceAu: 100 })).text, /from Sagittarius A\*/); assert.equal(at, 'sgr-a');
  assert.match((await did('put_everything_back', {})).text, /place "solar"/);
  assert.deepEqual((await did('go_to_time', { yearsFromToday: 5e9 })).got, [['go', { place: 'solar' }], ['time', { starAge: 9.57e9 }]]);
  at = 'sgr-a';
  assert.deepEqual((await did('run_experiment', { experiment: 'stop-earth' })).got.map(([w]) => w), ['reset', 'run', 'go', 'run']); assert.equal(at, 'solar');
});

test('a page that answers slowly: all commands of one tool together have a limit', async (t) => {
  t.mock.timers.enable({ apis: ['Date'] }); const slow = (ms) => { const asked = []; return { asked, connected: () => true, url: 'http://127.0.0.1:1/', waitFor: async () => true, send: async (what, _w, limit) => { asked.push(limit); if (ms >= limit) { t.mock.timers.tick(limit); throw new Plain('It did not answer.'); } t.mock.timers.tick(ms); return { star: 'Betelgeuse', experiment: 'x', starAgeYears: 1, playing: false, bodies: [body('sun', 'The Sun', 'star', 1, null), body('earth', 'Earth', 'planet', 3e-6, 1, 'sun')], waited: what === 'wait' ? { until: 'event', years: 1, seconds: 1 } : undefined }; } }; };
  const tools = await makeTools();
  for (const [name, args, most] of [['see_screen', {}, 35], ['go_to', { body: 'earth' }, 35], ['go_to_time', { yearsFromToday: 1e9, lookAt: 'earth' }, 35], ['set_speed', { paused: true }, 35], ['change_sun', { realStar: 'Vega' }, 35], ['watch_star_die', { massSuns: 20 }, 35], ['add_black_hole', {}, 35], ['change_body', { body: 'earth', massTimes: 2 }, 35], ['run_experiment', { experiment: 'stop-earth' }, 35], ['wait_for_event', { seconds: 45 }, 65], ['write_on_screen', { text: 'x' }, 35], ['put_everything_back', {}, 35]]) for (const ms of [9_000, 11_900, 1e9]) {
    const x = tools.find((q) => q.name === name), page2 = slow(ms), from = Date.now(), a = await use(x, x.input.parse(args), { page: page2 }), took = (Date.now() - from) / 1000;
    assert.ok(took <= most, `${name} took ${took} s`); assert.ok(page2.asked.length); if (ms === 1e9) assert.equal(a.failed, true, name); if (a.failed) assert.match(a.text, /did not answer|answers so slowly/);
  }
});

test('a prediction that the physics cannot finish is given up; the next one works', async () => {
  // The time has to be long enough for a slow computer to reach the step that never ends. Before that, the prediction just stops early.
  const work = beside(700), hard = { changes: [{ body: 'earth', massTimes: 1e72 }], years: 5 }, c0 = Date.now();
  const [stuck, beside2] = await Promise.allSettled([work(hard, { budgetMs: 1500 }), new Promise((r) => setTimeout(r, 400)).then(() => work({ experiment: 'stop-earth', years: 0.01 }, { budgetMs: 1500 }))]);
  assert.match(stuck.reason.message, /too extreme/); assert.ok(stuck.reason instanceof Plain && Date.now() - c0 < 5000); assert.equal(beside2.status, 'rejected', 'it had to wait for the same thread');
  assert.match((await work({ experiment: 'stop-earth', years: 1 }, { budgetMs: 5000 })).text, /63 days: Earth fell into the Sun/);
  await assert.rejects(work({ body: 'Vulcan', years: 1, experiment: 'stop-earth' }, { budgetMs: 2000 }), (e) => e instanceof Plain && /Vulcan/.test(e.message));
  const stop = new AbortController(), p = work({ experiment: 'push-earth', years: 1e9 }, { budgetMs: 30_000, signal: stop.signal }); setTimeout(() => stop.abort(), 50); await assert.rejects(p, /stopped/);
});

test('the agent leaves while the page is being built: nothing stays behind', async () => {
  const copy = join(dir, 'copy'), left = async () => (await readdir(join(copy, '.cache'))).filter((n) => n !== 'page-of-mine'), env = { BLACK_HOLE_DIST: '' };
  await mkdir(join(copy, '.cache/page-999999999'), { recursive: true }); await mkdir(join(copy, '.cache/page-of-mine')); // one that a killed server left, and a folder of somebody else
  for (const f of ['mcp', 'src', 'index.html', 'package.json', 'vite.config.ts', 'CREDITS.md']) await cp(join(root, f), join(copy, f), { recursive: true });
  await symlink(join(root, 'node_modules'), join(copy, 'node_modules'));
  const a = await agent(env, true, copy); void a.call('see_screen'); await until(() => /building/.test(a.log())); await new Promise((r) => setTimeout(r, 150));
  assert.equal(await a.stop(), 0); assert.deepEqual(await left(), []); assert.ok(!(await readdir(copy)).includes('dist'));
  const b = await agent(env, true, copy), link = linkIn((await b.call('see_screen')).text); assert.match((await get(link)).text, /__AGENT__/, 'and the next one builds it'); assert.deepEqual(await left(), []);
  assert.equal(await b.stop(), 0);
});

test('strangers are refused', async () => {
  const a = await agent(), url = linkIn((await a.call('see_screen')).text), { key, base, close } = await page(url), port = new URL(url).port;
  const status = async (path, o) => (await get(base + path, o)).status, reply = `/agent/reply?key=${key}`, post = (body2, headers = {}) => ({ method: 'POST', body: body2, headers });
  const home = await get(url);
  assert.equal(home.headers['cache-control'], 'no-store'); assert.match(home.headers['content-security-policy'], /frame-ancestors 'none'/); assert.equal(home.headers['access-control-allow-origin'], undefined);
  for (const h of ['cross-origin-opener-policy', 'cross-origin-resource-policy']) assert.equal(home.headers[h], 'same-origin', `${h}: another site can open the page, but not hold on to it`);
  assert.ok(key.length >= 32); assert.ok(home.text.indexOf('__AGENT__') < home.text.indexOf('<title>'));
  assert.equal(await status('/assets/a.js'), 200);
  assert.equal(await status('/', { headers: { host: `localhost:${port}` } }), 200);

  assert.equal(await status('/agent/events?key=wrong'), 403); assert.equal(await status('/agent/events'), 403); assert.equal(await status(`/agent/reply?key=${key.slice(1)}x`, post('{}')), 403);
  for (const host of ['evil.example', `evil.example:${port}`, '127.0.0.1', `127.0.0.1.evil.example:${port}`]) assert.equal(await status('/', { headers: { host } }), 403, host);
  for (const origin of ['http://evil.example', 'null', 'http://127.0.0.1:1', `https://127.0.0.1:${port}`]) { assert.equal(await status(reply, post('{}', { origin })), 403, origin); assert.equal(await status('/', { headers: { origin } }), 403, origin); }
  assert.equal(await status(reply, post('{}', { 'sec-fetch-site': 'cross-site' })), 403);
  assert.equal(await status(reply, post('not json')), 400); assert.equal(await status(reply, post('[]')), 400); assert.equal(await status(reply, post(JSON.stringify({ id: 999, ok: true }))), 410);
  assert.equal(await status(reply), 405); assert.equal(await status('/', { method: 'DELETE' }), 405);
  // too large, whether it says so or not
  assert.equal(await status(reply, post('x', { 'content-length': String(9 * 1024 * 1024) })).catch(() => 413), 413);
  const streamed = await new Promise((ok) => { const q = http.request(base + reply, { method: 'POST', agent: false }, (r) => { ok(r.statusCode); r.resume(); }); q.on('error', () => ok('cut')); const mb = Buffer.alloc(1024 * 1024, 'x'); for (let i = 0; i < 9; i++) q.write(mb); q.end(); });
  assert.ok(streamed === 413 || streamed === 'cut', String(streamed));
  for (const path of ['/../secret.txt', '/%2e%2e/secret.txt', '/..%2fsecret.txt', '/out.txt', '/assets', '/%00', '/%zz', '/nothing']) assert.ok([400, 404].includes(await status(path)), path);
  // only this computer can reach it at all
  assert.equal(await new Promise((ok) => { const s = net.connect({ host: '127.0.0.2', port: Number(port) }, () => { s.destroy(); ok('open'); }); s.on('error', () => ok('closed')); }), 'closed');
  assert.equal((await a.call('see_screen', { picture: false })).isError, undefined, 'and the real page still works');
  close(); await a.stop();
});

test('whoever says nothing, or never comes to an end, is cut off; the line to the page stays', { timeout: 15_000 }, async (t) => {
  const server = pageServer({ root, dist: join(dir, 'dist'), port: 0, patience: 300 }), mine = []; t.after(() => { for (const c of mine) c.destroy(); return server.close(); }); await server.open(); const port = Number(new URL(server.url).port), one = await page(server.url);
  const send = (words) => new Promise((ok) => { const c = net.connect({ port, host: '127.0.0.1', allowHalfOpen: true }, () => { if (words) c.write(words); }); mine.push(c); c.on('error', () => {}); c.resume(); c.on('close', ok); c.on('end', () => { const t = setInterval(() => (c.destroyed ? clearInterval(t) : c.write('x')), 20); }); }); // it never hangs up by itself
  const all = ['', 'GET / HTTP/1.1\r\nHos', `POST /agent/reply?key=${one.key} HTTP/1.1\r\nHost: 127.0.0.1:${port}\r\nContent-Length: 90\r\n\r\n{`].flatMap((words) => Array.from({ length: 20 }, () => send(words)));
  assert.equal((await get(server.url)).status, 200, 'the page still comes meanwhile'); await Promise.all(all);
  assert.equal((await server.send('state', {})).star, 'The Sun'); assert.equal(server.connected(), true); await server.close(); await one.over; assert.deepEqual(one.bye, [{ do: 'bye', why: 'the agent left' }]);
});

test('the newest page is the one that is driven', async () => {
  const a = await agent(), url = linkIn((await a.call('see_screen')).text), one = await page(url, { answers: { caption: 'never' } });
  const lost = a.call('write_on_screen', { text: 'hello' });
  await until(() => one.got.length === 1);
  const two = await page(url);
  await one.over;
  assert.deepEqual(one.bye, [{ do: 'bye', why: 'another page' }]);
  const l = await lost; assert.doesNotMatch(l.text, /http/); assert.equal(l.isError, true); assert.match(l.text, /second time/);
  assert.equal((await a.call('write_on_screen', { text: 'hello' })).isError, undefined); assert.equal(one.got.length, 1); assert.equal(two.got.length, 1);
  // a browser opens a lost line again by itself: the old page must not take over again
  assert.equal((await get(`${one.base}/agent/events?key=${one.key}`, { headers: { 'last-event-id': one.lastId() } })).status, 204);
  assert.equal((await a.call('put_everything_back')).isError, undefined); assert.equal(two.got.length, 2);
  // a page that is loaded again is found again
  two.close(); await two.over; await new Promise((r) => setTimeout(r, 300)); /* a busy computer notices late */ const again = a.call('put_everything_back'); await new Promise((r) => setTimeout(r, 100)); const three = await page(url);
  assert.equal((await again).isError, undefined); assert.equal(three.got.length, 1);
  // loaded again, or closed for good, while something was asked: the agent hears which, and gets the link
  three.answers.caption = 'never'; let asked = a.call('write_on_screen', { text: 'x' }); await until(() => three.got.length === 2); three.close(); await three.over; await new Promise((r) => setTimeout(r, 300)); const four = await page(url, { answers: { caption: 'never' } });
  assert.match((await asked).text, /loaded again before it answered/);
  asked = a.call('write_on_screen', { text: 'x' }); await until(() => four.got.length === 1); four.close(); const gone = await asked;
  assert.match(gone.text, /not connected any more.*disconnected you/); assert.equal(linkIn(gone.text), url); assert.match((await a.call('see_screen')).text, /not connected any more/);
  await a.stop();
});

test('a call can be stopped, and a port that is taken is passed over', async () => {
  const taken = net.createServer(); await new Promise((r) => taken.listen(0, '127.0.0.1', r));
  const { port } = taken.address(), a = await agent({ BLACK_HOLE_PORT: String(port) }), url = linkIn((await a.call('see_screen')).text);
  assert.notEqual(new URL(url).port, String(port));
  const p = await page(url, { answers: { wait: 'never' } });
  a.call('wait_for_event', { seconds: 40 }).catch(() => {});
  const n = a.lastId();
  await until(() => p.got.some(([w]) => w === 'wait'));
  a.tell('notifications/cancelled', { requestId: n, reason: 'enough' });
  assert.equal((await a.call('put_everything_back')).isError, undefined, 'the next one does not wait for it');
  await a.stop(); taken.close();
});

test('every big event of the page is known to the server, by the same id', async () => {
  const { BIG_EVENTS } = await import('../mcp/tools.ts'); const { readFileSync } = await import('node:fs');
  const index = readFileSync(new URL('../src/shows/index.ts', import.meta.url), 'utf8'), names = /SHOWS: Show\[\] = \[([^\]]*)\]/.exec(index)[1].split(',').map((x) => x.trim()).filter(Boolean);
  const ids = names.map((n) => { const file = new RegExp(`import \\{[^}]*\\b${n}\\b[^}]*\\} from '\\./([^']+)'`).exec(index)[1].replace(/\.ts$/, ''); return new RegExp(`export const ${n}: Show = \\{\\s*id: '([^']+)'`).exec(readFileSync(new URL(`../src/shows/${file}.ts`, import.meta.url), 'utf8'))[1]; });
  assert.deepEqual(BIG_EVENTS.map((e) => e.id).sort(), ids.sort());
});

test('three bodies: both runs are told', async () => {
  const { predict } = await import('../mcp/predict.ts'), { text } = await predict({ experiment: 'three-body', settings: {}, years: 40 }, { budgetMs: 20_000 });
  assert.match(text, /24\.1 years: Earth fell into the Sun/); assert.match(text, /1,000 km farther on.*36\.[4-6] years: Earth left for good/);
});
