// The history of the universe against published numbers and closed formulas. Run: node --test tests/cosmos.test.mjs
// Sources: Planck 2018 VI, table 2 (arXiv 1807.06209); Saikawa & Shirai 2018, data file (1803.01038); Pisanti et al. 2021, appendix B (2011.11537);
// helium 2601.22238, deuterium 2601.22239; MoM-z14 2505.11263; Davis & Lineweaver 2004 (astro-ph/0310808); Caldwell et al. 2003 (astro-ph/0302506);
// Heath 1977 (growth); Takahashi et al. 2012 (clustering, 1208.2701); Madau & Dickinson 2014 (1403.0007). Details: docs/credits-cosmos.md
import test from 'node:test';
import assert from 'node:assert/strict';
import { makeCosmos, makeWeb, fromShares, glow, starBirth, clock, collapsed, Cube, RECIPES, LIMITS, MEASURED, PARTS, T_GREY, T_DARK } from '../src/physics/cosmos.ts';

const near = (x, want, off, what) => assert.ok(Math.abs(x - want) <= off, `${what}: ${x}, want ${want} ± ${off}`);
const close = (x, want, share, what) => near(x, want, Math.abs(want) * share, what);
const MPC = 3261563.777, S = 31557600, HUBBLE = 977.7922e9; // light years; seconds in a year; years for 1 km/s per Mpc
const u = makeCosmos(), of = (id) => makeCosmos(RECIPES.find((r) => r.id === id).recipe);

test('our universe agrees with Planck 2018', () => {
  near(u.today, MEASURED.age.value, MEASURED.age.error, 'age');
  near(u.at(u.today).kms, 67.36, 0.01, 'rate today');
  near(u.shares.ordinary + u.shares.darkMatter, 0.3153, 0.0073, 'share of matter');
  let a = -9, b = -7; for (let i = 0; i < 50; i++) { const m = (a + b) / 2, s = u.atSize(m).shares; if (s.light + s.neutrinos > s.ordinary + s.darkMatter) a = m; else b = m; }
  near(Math.expm1(-a), 3402, 26, 'matter overtakes light');
  const L = u.firstLight, d = u.inner.drag();
  near(L.z, 1089.92, 0.25, 'first light');
  near((L.sound * (1 + L.z)) / MPC, 144.43, 0.26, 'way of sound');
  close(L.angle, 0.010411, 0.0002, 'size of the spots');
  near(d.z, 1059.94, 0.3, 'atoms let go'); near(d.r / MPC, 147.09, 0.26, 'way of sound then');
  near(L.T, 2973, 2, 'heat of the first light');
  close(u.inner.sigma(8 / 0.6736) * u.growth(u.today), 0.8111, 0.015, 'lumpiness'); // 1.3% high: the fit of 1998
});

test('the early heat follows the published count of particles', () => {
  // energy density = pi^2/30 g T^4: read g back from the density
  const table = [[4.993326e-5, 3.4054106], [1.0007256e-4, 4.32032], [5.0062205e-4, 9.9993944], [9.9807909e-4, 10.544401], [0.010006565, 10.745441], [0.099801015, 17.725223], [1.0005874, 69.767232], [100.05182, 101.76043], [10004.491, 104.2757]];
  for (const [GeV, g] of table) {
    const T = GeV * 1e9 * 1.602176634e-19 / 1.380649e-23, m = u.atTemperature(T), kT = 1.380649e-23 * T, hc = 1.054571817e-34 * 299792458;
    close((m.density * 299792458 ** 2 * 30) / (Math.PI ** 2 * kT * (kT / hc) ** 3), g, GeV > 0.05 ? 0.015 : 0.002, `kinds at ${GeV} GeV`);
    close(m.T, T, 1e-4, 'heat and back');
  }
  near(u.atTemperature(1e10).t * S, 0.99, 0.02, 'seconds to ten billion degrees'); // 1/2H with g = 10.6
});

test('time, size and heat, both ways round, without a jump', () => {
  for (const { id, recipe } of RECIPES) {
    const c = makeCosmos(recipe); let p = null;
    for (let i = 0; i <= 4000; i++) {
      const x = i / 4000, m = c.timeline.at(x);
      near(c.timeline.of(m), x, 1e-9, `${id} timeline`);
      for (const v of [m.t, m.left, m.lnA, m.T, m.H, m.density, m.horizon, ...Object.values(m.shares)]) assert.ok(!Number.isNaN(v), `${id} at ${x}`);
      near(m.shares.light + m.shares.neutrinos + m.shares.hot + m.shares.ordinary + m.shares.darkMatter + Math.max(0, m.shares.darkEnergy), 1, 1e-9, `${id} shares`);
      if (p && p.growing === m.growing) { // size changes as the rate says
        const dt = m.left < 1e6 ? p.left - m.left : m.t - p.t, got = m.lnA - p.lnA;
        if (Math.abs(got) > 1e-5 && Math.abs(got) < 0.03) close(got, ((m.H + p.H) / 2) * dt, 2e-3, `${id} growth at ${x}`);
      }
      p = m;
    }
    for (const t of [1e-9, 1, 1e4, 4e5, 1e8, c.today]) close(c.atSize(c.at(t).lnA).t, t, 1e-8, `${id} there and back`);
  }
  const far = u.at(1e100); assert.ok(far.lnA > 1e88 && far.T > 0 && far.shares.darkEnergy === 1);
});

test('ages and ends against closed formulas', () => {
  const flat = of('nodark'); close(flat.today, ((2 / 3) * HUBBLE) / flat.at(flat.today).kms, 5e-4, 'only matter: 2/(3H)');
  assert.equal(flat.end.kind, 'forever');
  const heavy = of('heavy'), Om = (6 * 0.143) / 0.6736 ** 2, k = Om / (2 * (Om - 1));
  assert.equal(heavy.end.kind, 'crunch');
  close(heavy.end.years, ((2 * Math.PI * k) / Math.sqrt(Om - 1)) * (HUBBLE / 67.36), 5e-4, 'falls together');
  close(heavy.at(heavy.end.turn).a, 2 * k, 1e-3, 'largest size');
  close(heavy.atSize(0, true).T, 2.7255, 1e-9, 'the way back is as hot'); near(heavy.beforeEnd(1 / S).T / u.at(1 / S).T, 1, 1e-6, 'last second like the first');
  assert.equal(heavy.clock(heavy.beforeEnd(180 / S)), '3 minutes before the end');
  // torn apart: sum of dt = da / (a H) by hand
  const rip = of('rip'); let s = 0; const m = rip.shares, dm = 1 - m.darkEnergy, h = 1e-3;
  for (let N = h / 2; N < 30; N += h) s += h / Math.sqrt(dm * Math.exp(-3 * N) + m.darkEnergy * Math.exp(1.5 * N));
  close(rip.end.years - rip.today, (s * HUBBLE) / 67.36, 1e-3, 'torn apart');
  const his = makeCosmos(fromShares(70, 0.3, 0.7, -1.5)); near(his.end.years / 1e9, 35, 1.5, 'Caldwell: 35 billion years');
  const left = Object.fromEntries(his.events().map((e) => [e.id, e.left]));
  close(left['rip-galaxy'], 60e6, 0.05, 'galaxies: 60 million years before'); close(left['rip-planets'], 0.25, 0.15, 'planets: 3 months'); close(left['rip-earth'] * S, 1800, 0.25, 'Earth: 30 minutes');
  const pull = of('pull'); assert.equal(pull.end.kind, 'crunch'); assert.ok(pull.shares.darkEnergy < 0 && !pull.events().some((e) => e.id === 'dark-energy'));
  close(u.at(u.inner.faster()).a, Math.cbrt(0.143 / (2 * (0.6736 ** 2 - 0.143))), 2e-3, 'growth speeds up');
});

test('distances: light on its way against distance now', () => {
  const g = u.seen({ z: 14.44 }); near(g.t / 1e6, 280, 5, 'MoM-z14: 280 million years after the beginning');
  let way = 0; const h = 1e-4, H = (a) => u.atSize(Math.log(a)).kms / HUBBLE;
  for (let N = -Math.log(15.44) + h / 2; N < 0; N += h) way += h / (Math.exp(N) * H(Math.exp(N)));
  close(g.now, way, 1e-4, 'distance now'); close(g.then, way / 15.44, 1e-4, 'distance then'); assert.ok(g.lookback < g.now && g.speed > 2);
  for (const q of [u.seen({ now: g.now }), u.seen({ lookback: g.lookback }), u.seen({ t: g.t })]) close(q.z, 14.44, 1e-6, 'other ways to ask');
  const d = makeCosmos(fromShares(70, 0.3, 0.7)); near(d.today / 1e9, 13.5, 0.05, 'Davis & Lineweaver: age'); near(d.edge().seen / 1e9, 46, 1, 'Davis & Lineweaver: edge');
  const e = u.edge(); assert.ok(e.glow < e.seen && e.reach < e.glow); close(e.glow, u.firstLight.distance, 1e-9, 'wall of first light');
  const lost = u.inner.reachLost(16.5 * MPC); close(u.edge(lost).reach, 16.5 * MPC * u.at(lost).a, 1e-6, 'the last signal');
});

test('the first cores agree with the published fit and with the oldest gas', () => {
  const D = [0.00074930781, -0.17962147, 21.264426, -1485.3582, 64085.229, -1682804.2, 24702764, -155641670], Y = [0.219017, 2.59343, -5.61747, -12989, 1001620, -35491800, 628119000, -4485510000];
  const fit = (c, w) => c.reduceRight((s, k) => s * w + k, 0);
  for (const w of [0.012, 0.02237, 0.029]) {
    const q = makeCosmos({ ordinary: w / 0.02237 }).nuclei; close(q.deuterium, fit(D, w), 0.005, `deuterium at ${w}`); near(q.helium, fit(Y, w), 0.0011, `helium at ${w}`);
  }
  near(u.nuclei.helium, 0.2458, 0.0013, 'helium measured'); near(u.nuclei.deuterium, 2.513e-5, 0.028e-5, 'deuterium measured');
  close(u.nuclei.eta, 0.612, 0.002, 'grains of matter per billion of light'); near(u.nuclei.half * S, 246, 15, 'seconds');
  const c = u.nuclei.at(1e3 / S), z = u.nuclei.at(0.05 / S); near(c.neutrons + c.hydrogen + c.deuterium + c.helium, 1, 2e-3, 'nothing lost'); near(z.neutrons, 0.41, 0.03, 'early: nearly even');
});

test('growth of lumps', () => {
  // matter and dark energy only (Heath 1977); ours is lower because neutrinos do not gather
  let s = 0; const Om = 0.143, OL = 0.6736 ** 2 - Om, E = (a) => Math.sqrt(Om / a ** 3 + OL); for (let i = 0; i < 4000; i++) { const x = (i + 0.5) / 4000; s += 1 / (x * E(x)) ** 3 / 4000; }
  const want = 2.5 * Om * E(1) * s, got = u.growth(u.today); assert.ok(got < want && got > want * 0.985, `${got} ${want}`);
  const heavy = of('heavy'), O = (6 * 0.143) / 0.6736 ** 2, k = O / (2 * (O - 1));
  for (const q of [1, 2, Math.PI, 4, 5]) { const c = Math.cos(q), D = 5 * k * ((5 + c) / (1 - c) - (3 * q * Math.sin(q)) / (1 - c) ** 2), m = heavy.atSize(Math.log(k * (1 - c)), q > Math.PI); close(heavy.growth(m), D, 0.006, `closed universe, ${q}`); }
  near(collapsed(0), 1, 1e-3, 'all matter is in some lump'); assert.ok(u.inLumps(1e12, u.today) > 0.2 && u.inLumps(1e12, 5e8) < 1e-4);
  assert.equal(u.lumps.verdict, 'many'); assert.equal(of('light').lumps.verdict, 'none');
  let b = 0; for (let z = 0; z < 5; z += 0.01) if (starBirth(z) > starBirth(b)) b = z; near(b, 1.86, 0.03, 'most stars born'); near(starBirth(b) / starBirth(0), 9, 0.5, 'times today');
});

test('what the eye sees', () => {
  const sun = glow(5772); close(sun.suns, 1, 1e-9, 'face of the Sun'); assert.equal(sun.eye, 'blinding'); close(sun.nits, 1.84e9, 0.02, 'cd/m2');
  const l = glow(u.firstLight.T); assert.ok(l.color[0] === 1 && l.color[1] < 0.6 && l.color[2] < 0.3, 'orange'); assert.equal(glow(700).eye, 'grey'); assert.equal(glow(3).eye, 'dark'); assert.equal(glow(1e12).color[2], 1);
  near(T_GREY, 787, 2, 'colour ends'); near(T_DARK, 676, 2, 'dark'); near(u.atTemperature(T_DARK).t / 1e6, 4.1, 0.1, 'million years');
});

test('words: complete, in order, true to the numbers', () => {
  const sure = ['measured', 'predicted', 'unknown'], rubbish = /NaN|undefined|Infinity|null|no end/;
  for (const { id, recipe } of [...RECIPES, ...[...Array(12).keys()].map((c) => ({ id: `corner ${c}`, recipe: Object.fromEntries(Object.entries(LIMITS).filter(([k]) => k !== 'H0' || c % 3).map(([k, v], i) => [k, v[((c * 23 + 9) >> i) & 1]])) }))]) {
    const c = makeCosmos(recipe), ev = c.events(), st = c.stages();
    assert.equal(st[0].from, 0); assert.equal(st.at(-1).to, c.end.years);
    st.forEach((s, i) => { if (i) { assert.equal(st[i - 1].to, s.from, id); assert.ok(s.at >= st[i - 1].at, `${id} ${s.id}`); } assert.ok(sure.includes(s.sure)); for (const w of [s.name, s.is, s.looks, s.how]) assert.ok(w.length > 2 && !rubbish.test(w), `${id} ${s.id}`); });
    ev.forEach((e, i) => { if (i) assert.ok(e.t >= ev[i - 1].t && e.at >= ev[i - 1].at - 1e-12, `${id} ${e.id}`); assert.ok(sure.includes(e.sure) && e.text.length < 130 && !rubbish.test(e.text + e.how), `${id} ${e.id}: ${e.text}`); });
    if (id !== 'ours') assert.ok(!ev.some((e) => e.sure === 'measured'), `${id}: nothing can be measured in another universe`);
    for (let i = 0; i <= 25; i++) for (const f of c.facts(c.timeline.at(i / 25))) assert.ok(f.label && f.value && !rubbish.test(f.value + (f.note ?? '')) && sure.includes(f.sure), `${id} ${JSON.stringify(f)}`);
  }
  const at = Object.fromEntries(u.events().map((e) => [e.id, e])); assert.ok(at.sun.t < at.today.t && at.farthest.t > at.dark.t && at.light.sure === 'measured' && at.start.sure === 'unknown' && at.swell.sure === 'unknown');
  assert.equal(clock(0), '0 seconds'); assert.equal(u.clock(13.8e9), '13.8 billion years'); assert.ok(PARTS.every((p) => sure.includes(p.sure)));
  assert.deepEqual(makeCosmos({ matter: NaN, dark: Infinity }).recipe, makeCosmos().recipe); assert.ok(makeCosmos({ matter: 0.05 }).changed);
});

test('words: what is said to be over is over', () => {
  // electrons and antielectrons at the moment 'pairs' is shown, per proton or neutron: a separate sum over a Fermi gas, without the few left over
  const T = u.at(u.events().find((e) => e.id === 'pairs').t).T, th = (1.380649e-23 * T) / (9.1093837e-31 * 299792458 ** 2); let sum = 0; const h = 0.01;
  for (let p = h / 2; p < 60 * Math.max(1, th); p += h) sum += (h * p * p) / (Math.exp(Math.sqrt(1 + p * p) / th) + 1);
  const pairs = (sum / Math.PI ** 2) * (1 / 3.8615927e-13) ** 3, baryons = 0.2515 * (T / 2.7255) ** 3 * (4 / 11) * 1.0;
  assert.ok(pairs / baryons > 1e6, 'far more antimatter than what will be left'); assert.doesNotMatch(u.events().find((e) => e.id === 'pairs').text, /have cancelled|is left over/);
  // helium holds its electrons earlier than hydrogen: the first atoms are older than the half-way moment of hydrogen
  assert.doesNotMatch(u.events().find((e) => e.id === 'atoms').text, /first atoms/);
  // nobody has looked at exploding stars in a universe that is not there
  const other = makeCosmos({ matter: 0.3 }).events(); for (const e of other) assert.doesNotMatch(e.how, /exploding stars|pattern of the first light|same measurements/, e.id);
});

test('wave sums are exact', () => {
  for (const n of [4, 8, 16]) {
    const c = new Cube(n), v = Float64Array.from({ length: n ** 3 }, (_, i) => Math.sin(i * i * 1.3) + 0.2), k = new Float64Array(n * n * (n + 2)), w = new Float64Array(n ** 3); c.forward(v, k);
    for (const [a, b, d] of [[0, 0, 0], [1, 2, 1], [3, 1, n / 2]]) {
      let r = 0, im = 0; for (let i = 0; i < v.length; i++) { const p = (-2 * Math.PI * (a * Math.floor(i / n / n) + b * (Math.floor(i / n) % n) + d * (i % n))) / n; r += v[i] * Math.cos(p); im += v[i] * Math.sin(p); }
      const o = ((a * n + b) * (n / 2 + 1) + d) * 2; near(k[o], r, 1e-10, 'real'); near(k[o + 1], im, 1e-10, 'imaginary');
    }
    c.back(k, w); for (let i = 0; i < v.length; i++) near(w[i] / n ** 3, v[i], 1e-12, 'there and back');
  }
});

test('the pull on the points does not depend on the mesh or the number of steps', () => {
  // On an even start, mesh waves finer than the points once pulled up to twice too hard; early growth must be that of the straight paths
  for (const [mesh, steps] of [[64, 24], [128, 60]]) {
    const web = makeWeb(u, { n: 32, box: 5e8, seed: 5, mesh, steps }); while (web.frames.length < 6) web.step();
    const i = web.frames.length - 1, D = i * web.every; let a = 0, b = 0; for (let q = 0; q < web.first.length; q++) { a += web.frames[i][q] * web.first[q]; b += web.first[q] ** 2; }
    close(a / b / D, 1, 0.03, `growth on a mesh of ${mesh} in ${steps} steps`);
  }
});

test('the web of matter clusters as in the big computer models', () => {
  const N = 32, box = 5e8, L = box / MPC, M = 64, cube = new Cube(M), out = new Float32Array(3 * N ** 3), t = u.today, D = u.growth(t);
  const spectrum = () => { // power in shells of k
    const r = new Float64Array(M ** 3), k = new Float64Array(M * M * (M + 2)), P = new Float64Array(20), W = new Float64Array(20), f = (i) => (i > M / 2 ? i - M : i), sinc = (i) => (i ? Math.sin((Math.PI * i) / M) / ((Math.PI * i) / M) : 1);
    for (let p = 0; p < N ** 3; p++) { const x = out[3 * p] * M, y = out[3 * p + 1] * M, z = out[3 * p + 2] * M, i = Math.floor(x), j = Math.floor(y), l = Math.floor(z), a = x - i, b = y - j, c = z - l; for (let q = 0; q < 8; q++) r[(((i + (q >> 2)) % M) * M + ((j + ((q >> 1) & 1)) % M)) * M + ((l + (q & 1)) % M)] += (q >> 2 ? a : 1 - a) * ((q >> 1) & 1 ? b : 1 - b) * (q & 1 ? c : 1 - c); }
    cube.forward(r, k);
    for (let x = 0; x < M; x++) for (let y = 0; y < M; y++) for (let z = 0; z < M / 2; z++) { const i = f(x), j = f(y), q = Math.hypot(i, j, z), b = Math.floor(2 * Math.log2(q)); if (!q || b > 19) continue; const o = ((x * M + y) * (M / 2 + 1) + z) * 2, m = z ? 2 : 1; P[b] += (m * (k[o] ** 2 + k[o + 1] ** 2)) / (sinc(i) * sinc(j) * sinc(z)) ** 4; W[b] += m; }
    return P.map((p, b) => p / W[b]);
  };
  const start = new Float64Array(20), moved = new Float64Array(20);
  for (let seed = 1; seed <= 4; seed++) {
    const web = makeWeb(u, { n: N, box, seed }), e = 1e-3; let p = 0;
    for (let a = 0; a < N; a++) for (let b = 0; b < N; b++) for (let c = 0; c < N; c++) for (const q of [a, b, c]) { const x = (q + 0.5) / N + e * web.first[p]; out[p++] = x - Math.floor(x); }
    spectrum().forEach((v, b) => { start[b] += v / e / e; });
    while (web.step()); web.place(t, out); spectrum().forEach((v, b) => { moved[b] += v; });
    if (seed > 1) continue;
    close(web.suns * web.count, (0.143 * 1.87834e-26 * (box * 9.4607304725808e15) ** 3) / 1.98841e30, 1e-3, 'mass in the cube');
    const last = web.frames.at(-1), mean = [0, 0, 0]; for (let i = 0; i < last.length; i++) mean[i % 3] += last[i] / web.count; for (const m of mean) near(m, 0, 1e-6, 'nothing moves as a whole');
    const again = makeWeb(u, { n: N, box, seed }), a = new Float32Array(out.length), b = new Float32Array(out.length), early = u.atSize(-Math.log(12)); web.place(early, a); again.place(early, b);
    let far = 0; for (let i = 0; i < a.length; i++) { const d = Math.abs(a[i] - b[i]); far = Math.max(far, Math.min(d, 1 - d)); } assert.ok(far * N < 0.1, `early on gravity and the straight paths agree: ${far * N}`);
    again.place(t, a); makeWeb(u, { n: N, box, seed }).place(t, b); assert.deepEqual(a, b);
    web.crowd(out, new Float32Array(web.count)); const w = web.weights(t); near(w.w.reduce((x, y) => x + y, 0), 1, 1e-9, 'weights');
  }
  // Takahashi et al. 2012: how much stronger than small lumps would be
  const DL = (k) => (k ** 3 * u.inner.power(k) * D * D) / (2 * Math.PI ** 2), s2 = (R) => { let q = 0; for (let x = Math.log(1e-4); x < Math.log(20 / R); x += 0.02) { const k = Math.exp(x); q += DL(k) * Math.exp(-((k * R) ** 2)) * 0.02; } return q; };
  let a = 0.01, b = 30; for (let i = 0; i < 50; i++) { const m = Math.sqrt(a * b); if (s2(m) > 1) a = m; else b = m; }
  const f = (x) => Math.log(s2(a * Math.exp(x))), h = 0.02, n = -(f(h) - f(-h)) / (2 * h) - 3, C = -(f(h) - 2 * f(0) + f(-h)) / h / h, Om = 0.3153;
  const an = 10 ** (1.5222 + 2.8553 * n + 2.3706 * n ** 2 + 0.9903 * n ** 3 + 0.225 * n ** 4 - 0.6038 * C), bn = 10 ** (-0.5642 + 0.5864 * n + 0.5716 * n ** 2 - 1.5474 * C), cn = 10 ** (0.3698 + 2.0404 * n + 0.8161 * n ** 2 + 0.5869 * C), g = 0.1971 - 0.0843 * n + 0.846 * C;
  const al = Math.abs(6.0835 + 1.3373 * n - 0.1959 * n ** 2 - 5.5274 * C), be = 2.0379 - 0.7354 * n + 0.3157 * n ** 2 + 1.249 * n ** 3 + 0.398 * n ** 4 - 0.1682 * C, nu = 10 ** (5.2105 + 3.6902 * n);
  const boost = (k) => { const y = k * a, d = DL(k); return (d * ((1 + d) ** be / (1 + al * d)) * Math.exp(-(y / 4 + (y * y) / 8)) + (an * y ** (3 * Om ** -0.0307)) / (1 + bn * y ** (Om ** -0.0585) + (cn * Om ** 0.0743 * y) ** (3 - g)) / (1 + nu / y / y)) / d; };
  const ratio = (s) => { const k = ((2 * Math.PI) / L) * 2 ** ((s + 0.5) / 2); return moved[s] / start[s] / D / D / boost(k); };
  for (const s of [4, 5, 6]) near(ratio(s), 1, 0.15, `lumps in shell ${s}, k = 0.24 to 0.69 h/Mpc`);
  // Known limit of this coarse web (32 points a side): waves shorter than about 40 million light years come out too weak, never too strong
  assert.ok(ratio(7) > 0.65 && ratio(7) < 1, `smallest lumps: ${ratio(7)}`);
});
