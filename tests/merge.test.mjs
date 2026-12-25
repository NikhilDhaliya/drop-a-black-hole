// Two bodies circle closer and merge, checked against computer solutions of Einstein's equations and against the real events. Sources:
//  [GW15]  Abbott et al. 2016, arXiv 1602.03837, figure 2: the numerical-relativity wave of GW150914 at Hanford (data file on gwosc.org)
//  [SXS]   Boyle et al. 2019, arXiv 1904.04831: catalog of computer solutions (its metadata file). Every 16th of 399, sorted by number
//  [HL18]  Healy & Lousto 2018, arXiv 1801.08162, tables of peak size and turning of the wave, and of kicks (RIT solutions). Every 11th and 7th row
//  [K17]   Keitel et al. 2017, arXiv 1612.09566, data file of peak power. Every 29th row
//  [B06]   Berti, Cardoso & Will 2006, arXiv gr-qc/0512160, table of fits to the ringing; [B09] Berti, Cardoso & Starinets 2009, arXiv 0905.2975
//  [D18]   Dietrich et al. 2018, arXiv 1804.02235, table of neutron-star solutions: pitch at merger
//  [W18]   Waxman et al. 2018, arXiv 1711.09638: the light after GW170817
//  events: the papers named in realEvents
import test from 'node:test';
import assert from 'node:assert/strict';
import { makeMerger, realEvents, remnant, peakPower, kick, ringing, redshift, travelTime, kilonova, timeline, cannot, rippleGlsl, LIMITS } from '../src/physics/merge.ts';

const { PI, abs, sqrt, cbrt, hypot, cos, sin, exp, log } = Math;
const near = (got, want, part, what) => assert.ok(abs(got / want - 1) <= part, `${what}: got ${got}, want ${want} within ${part * 100}%`);
const inside = (got, [v, up, down], what) => assert.ok(got >= v - down && got <= v + up, `${what}: got ${got}, published ${v} +${up} -${down}`);
const rms = (a) => sqrt(a.reduce((s, x) => s + x * x, 0) / a.length);
const SEC = 1.3271244e20 / 299792458 ** 3, KM = SEC * 299792.458; // one Sun as a time and as a length
const real = (id) => realEvents.find((e) => e.id === id), made = Object.fromEntries(realEvents.map((e) => [e.id, makeMerger(e.spec)]));
const pair = (q, s1 = 0, s2 = 0) => makeMerger({ m1: (100 * q) / (1 + q), m2: 100 / (1 + q), s1, s2 }), U = 100 * SEC; // one unit of its time
/** Size of the wave in units of the mass, as the solutions give it: |h22| r / M. */
const h22 = (g, t) => g.at(t).strength / (sqrt(5 / (4 * PI)) * g.total * KM);

// SXS number, mass ratio, spins, turning at the start, time from there to the common horizon, mass and spin of the new hole
const SXS = [
  ["0008",1.5,0,0,0.014647,5859,0.95527,0.66409], ["0112",5,0,0,0.017593,5609,0.98237,0.41661],
  ["0189",9.167,0,0,0.020686,5172,0.99088,0.2781], ["0217",1,-0.6,0.6,0.014206,6137,0.95133,0.68515],
  ["0247",2,0,0.6,0.015299,5793,0.95783,0.65807], ["0273",2.999,-0.269,-0.849,0.014867,6215,0.97634,0.39238],
  ["0305",1.221,0.33,-0.44,0.017996,3145,0.95202,0.69209], ["0331",2,0,-0.8,0.016222,4345,0.96491,0.57457],
  ["0382",1.75,0,0.8,0.016745,4433,0.95221,0.70005], ["0412",2,-0.2,-0.4,0.016192,4329,0.96612,0.53414],
  ["0461",2,-0.6,0,0.015755,4449,0.9694,0.42668], ["0535",1.25,0.2,-0.8,0.015697,4379,0.95737,0.62533],
  ["1107",10,0,0,0.019446,6705,0.99175,0.26052], ["1178",3,0,0,0.020117,2892,0.97082,0.53944],
  ["1425",6.118,-0.8,0.673,0.018694,3871,0.98998,-0.15134], ["1441",7.999,0.596,-0.478,0.023116,4373,0.98292,0.7214],
  ["1458",3.803,-0.063,0.799,0.018396,4322,0.97638,0.46841], ["1475",1,-0.8,-0.8,0.014879,4265,0.9665,0.42688],
  ["1491",1.66,0.199,-0.696,0.016115,4394,0.95837,0.65034], ["1507",1,0.507,0.288,0.016438,4516,0.93769,0.80293],
  ["1961",4,-0.4,0,0.01772,4225,0.98194,0.25787], ["2097",1,0.3,0,0.014435,6085,0.94716,0.73155],
  ["2116",2,-0.3,0.3,0.014617,6077,0.96457,0.54466], ["2132",2,0.871,-0.85,0.016113,5290,0.94366,0.84164],
];
// share m1 m2 / M2, spins, greatest power in c5/G
const POWER = [
  [0.09222,0,0,0.00011724], [0.12245,0.833,0,0.00043456], [0.16,-0.8,0,0.00026516], [0.17927,0,0,0.00047668],
  [0.1875,-0.8,-0.8,0.00036999], [0.1875,0.8,-0.8,0.00084159], [0.20408,-0.4,-0.4,0.00052999], [0.22222,0.5,0,0.00098041],
  [0.22222,0.5,0.5,0.0010541], [0.23141,0,0.851,0.00094169], [0.2449,-0.5,0.5,0.00091151], [0.24943,0,0,0.0010256],
  [0.25,-0.6,0.6,0.0010291], [0.25,0.2,0.4,0.00119],
];
// mass ratio as named there, spins as named, turning and size of the wave when it is strongest
const PEAK = [
  [0.1429,0.8,0.8,0.4184,0.165], [0.2,0.8,-0.5,0.2842,0.2029], [0.4142,0.4,-0.0686,0.3401,0.3194], [0.4142,-0.8,0,0.3345,0.3162],
  [0.4142,-0.8,0.8,0.4038,0.3265], [0.85,0,0.25,0.369,0.3915], [0.85,-0.5,0.5,0.3642,0.3914], [1,0,0.8,0.3921,0.3937],
  [1.33,0.8,-0.8,0.3398,0.3828], [3,0,-0.67,0.2921,0.2833], [0.1667,0,0,0.3078,0.1812], [0.3333,0.5,0.25,0.3568,0.2872],
  [0.3333,-0.8,-0.8,0.2814,0.2826], [0.5,0.5,0.6,0.4021,0.3462], [0.75,-0.5,0,0.3439,0.3845], [0.75,-0.8,0.8,0.3738,0.3869],
];
const KICK = [
  [0.1429,0.8,0.8,9], [0.2,-0.5,-0.65,194.57], [0.2,0.8,-0.8,222.64], [0.4142,-0.4,0.0686,138.56], [0.4142,0.5,0.25,125.97],
  [0.4142,-0.8,0.1373,122.06], [0.4142,0.8,0.5,68.44], [0.4557,-0.53,0.35,90.16], [0.85,0,-0.6,198.63], [0.85,-0.25,0.25,85.23],
];
// Strain x 1e21 from 0.25005 s, every 1/682.67 s
const NR = [
  0.436,0.368,0.271,0.153,0.022,-0.111,-0.237,-0.345,-0.426,-0.474,-0.484,-0.455,-0.389,-0.291,-0.168,-0.03,0.112,0.245,0.358,0.442,
  0.489,0.494,0.456,0.378,0.266,0.129,-0.02,-0.169,-0.304,-0.412,-0.483,-0.51,-0.489,-0.423,-0.315,-0.176,-0.019,0.141,0.289,0.41,0.492,
  0.524,0.504,0.432,0.314,0.162,-0.008,-0.18,-0.334,-0.454,-0.525,-0.539,-0.493,-0.391,-0.243,-0.064,0.123,0.299,0.442,0.533,0.56,0.518,
  0.411,0.25,0.055,-0.151,-0.34,-0.486,-0.569,-0.575,-0.501,-0.355,-0.155,0.071,0.29,0.471,0.582,0.605,0.533,0.374,0.15,-0.105,-0.347,
  -0.534,-0.631,-0.617,-0.487,-0.262,0.02,0.306,0.538,0.665,0.653,0.497,0.222,-0.114,-0.436,-0.662,-0.725,-0.595,-0.293,0.11,0.5,0.752,
  0.765,0.506,0.039,-0.479,-0.831,-0.827,-0.403,0.29,0.883,0.94,0.263,-0.756,-1.118,-0.094,1.181,0.348,-1.093,0.213,0.552,-0.515,0.114,
  0.166,-0.191,0.074,0.037,-0.07,0.042,-0.001,-0.02,0.017,-0.005,-0.005,0.007,-0.003,-0.001,0.002,-0.001,0,0.001,-0.001,
];

test('mass and spin of the new hole: 24 solutions of [SXS]', () => {
  const dm = [], ds = [];
  for (const [n, q, a, b, , , m, s] of SXS) {
    const r = remnant(q / (1 + q), 1 / (1 + q), a, b);
    dm.push(r.mass - m); ds.push(r.spin - s);
    assert.ok(abs(r.mass - m) < 6e-4 && abs(r.spin - s) < 1.5e-3, `SXS:BBH:${n}: ${r.mass} ${r.spin}, want ${m} ${s}`);
  }
  console.log(`new hole: mass off by ${rms(dm).toExponential(1)} of the total, spin by ${rms(ds).toExponential(1)}`);
  assert.ok(rms(dm) < 3e-4 && rms(ds) < 6e-4);
  near(remnant(1, 1e-9, 0.6, 0).spin, 0.6, 1e-6, 'a speck does not change the spin');
  assert.deepEqual(remnant(3, 1, 0.5, -0.2), remnant(1, 3, -0.2, 0.5)); // the order does not matter
});

test('greatest power, kick, and the wave when it is strongest: [K17] [HL18]', () => {
  const p = POWER.map(([n, a, b, l]) => { const x = (1 + sqrt(1 - 4 * n)) / 2; return peakPower(x, 1 - x, a, b) / l - 1; });
  assert.ok(rms(p) < 0.03 && p.every((e) => abs(e) < 0.08), `power ${p.map((x) => x.toFixed(3))}`);
  // [HL18] name the lighter one's spin first
  const k = KICK.map(([q, a, b, v]) => kick(q, 1, a, b) - v);
  assert.ok(k.every((e) => abs(e) < 15) && rms(k) < 8, `kick, km/s: ${k.map((x) => x.toFixed(1))}`);
  const da = [], dw = [];
  for (const [r, a, b, w, h] of PEAK) {
    const g = r < 1 ? makeMerger({ m1: 100 * r, m2: 100, s1: a, s2: b }) : makeMerger({ m1: 100, m2: 100 * r, s1: a, s2: b });
    da.push(h22(g, 0) / h - 1); dw.push(g.at(0).hz * 2 * PI * g.total * SEC / w - 1);
  }
  console.log(`strongest moment: size off by ${(100 * rms(da)).toFixed(1)}%, pitch by ${(100 * rms(dw)).toFixed(1)}%`);
  assert.ok(rms(da) < 0.025 && rms(dw) < 0.09, `size ${da.map((x) => x.toFixed(3))}, pitch ${dw.map((x) => x.toFixed(3))}`);
});

test('the time from the first turns to the common horizon: 24 solutions of [SXS]', () => {
  const off = [], part = [];
  for (const [n, q, a, b, turning, dt] of SXS) {
    const g = pair(q, a, b), t = g.when(turning / (PI * U)) / U + dt; // units of time, 0 = strongest wave
    off.push(t); part.push((t - g.joined / U) / dt);
    assert.ok(t > -60 && t < 25, `SXS:BBH:${n}: common horizon at ${t}`);
  }
  const mid = [...off].sort((x, y) => x - y)[12];
  console.log(`common horizon ${mid.toFixed(1)} units before the peak; time of the whole spiral off by ${(100 * rms(part)).toFixed(2)}%`);
  assert.ok(abs(mid + 16) < 5 && rms(part) < 0.004);
});

test('the wave of GW150914 against the published solution of Einstein’s equations [GW15]', () => {
  const g = makeMerger({ m1: 1.2212, m2: 1, s1: 0.33, s2: -0.44, z: 0 }), rows = NR.map((h, i) => [0.250049797 + (i * 0.2094726563) / 143, h]);
  const fit = (M, t0) => { // best size and phase for this mass and moment; share of the wave's strength that is matched
    let cc = 0, ss = 0, cs = 0, dc = 0, ds = 0, dd = 0;
    for (const [t, h] of rows) { const w = g.wave(((t - t0) * g.total) / M, { km: 1, tilt: 0 }), c = w.plus, s = w.cross; cc += c * c; ss += s * s; cs += c * s; dc += h * c; ds += h * s; dd += h * h; }
    const D = cc * ss - cs * cs; return ((dc * ss - ds * cs) * dc + (ds * cc - dc * cs) * ds) / D / dd;
  };
  let M = 72, t0 = 0.423, best = 0;
  for (let m = 66; m < 80; m += 0.5) for (let t = 0.415; t < 0.43; t += 0.0004) { const f = fit(m, t); if (f > best) { best = f; M = m; t0 = t; } }
  for (let a = 0.25, b = 2e-4; a > 0.004; a /= 2, b /= 2) for (let k = 0; k < 4; k++) for (const [x, y] of [[a, 0], [-a, 0], [0, b], [0, -b]]) { const f = fit(M + x, t0 + y); if (f > best) { best = f; M += x; t0 += y; } }
  console.log(`GW150914: overlap ${sqrt(best).toFixed(5)} for ${M.toFixed(1)} Suns (as stretched by z) and a peak at ${t0.toFixed(4)} s`);
  assert.ok(sqrt(best) > 0.999, `overlap ${sqrt(best)}`);
  // figure 2 also gives speed and distance (in 2GM/c2) at 0.25002 s: 0.32597 and 4.7047
  const s = g.at(((0.250019 - t0) * g.total) / M);
  near(s.speed, 0.32597, 0.005, 'speed'); near(s.distance / (2 * g.total * KM), 4.7047, 0.01, 'distance');
});

test('real events against their published numbers', () => {
  for (const e of realEvents) {
    const g = made[e.id], p = e.published;
    if (p.mass) inside(g.end.mass, p.mass, `${e.id} mass`);
    if (p.spin) inside(g.end.spin, p.spin, `${e.id} spin`);
    if (p.sent) inside(g.end.sent, p.sent, `${e.id} energy`);
    if (p.peak) inside(g.end.peakWatts / 1e49, p.peak, `${e.id} power`);
  }
  // A detector hears only a part of the wave, from none to all, depending on where it comes from
  for (const id of ['GW150914', 'GW151226', 'GW250114']) { const r = [real(id).published.strain].flat()[0] / made[id].peakAtEarth.size; assert.ok(r > 0.4 && r < 1, `${id}: heard ${r} of it`); }
  const w = made.GW151226.since(35); near(w.seconds, 1, 0.15, 'GW151226 seconds'); near(w.waves, 55, 0.1, 'GW151226 waves');
  const n = made.GW170817.since(24); near(n.seconds, 100, 0.05, 'GW170817 seconds'); near(made.GW170817.since(30).waves, 3000, 0.15, 'GW170817 waves');
  const a = made.GW150914.since(35); assert.ok(a.waves > 5.5 && a.waves < 8.5 && a.seconds > 0.1 && a.seconds < 0.2, `GW150914 ${a.waves} ${a.seconds}`);
  // GW190521: ringing on Earth 66 +4 -3 Hz and 19 +9 -7 thousandths of a second (arXiv 2009.01075)
  const h = made.GW190521; inside(h.end.ringHz / 1.82, [66, 4, 3], 'GW190521 ringing'); inside(h.end.ringMs * 1.82, [19, 9, 7], 'GW190521 fading');
  assert.ok(made.GW250114.end.areaAfter > made.GW250114.end.areaBefore);
  assert.ok(made.GW170817.end.sent >= 0.04 && made.GW170817.end.mass <= 2.8 && !made.GW170817.end.known); // arXiv 1811.12907
  const heavy = realEvents.reduce((x, y) => (x.spec.m1 + x.spec.m2 > y.spec.m1 + y.spec.m2 ? x : y)); assert.equal(heavy.id, 'GW231123');
});

// The equations of a shaking black hole (Teukolsky) solved with Leaver's method: two continued fractions that must both be zero. 2M = 1 inside.
const add = (...z) => [z.reduce((s, x) => s + x[0], 0), z.reduce((s, x) => s + x[1], 0)], mul = (a, b) => [a[0] * b[0] - a[1] * b[1], a[0] * b[1] + a[1] * b[0]], times = (a, k) => [a[0] * k, a[1] * k];
const div = (a, b) => { const d = b[0] ** 2 + b[1] ** 2; return [(a[0] * b[0] + a[1] * b[1]) / d, (a[1] * b[0] - a[0] * b[1]) / d]; }, re = (x) => [x, 0];
const chain = (al, be, ga, N) => { let x = re(0); for (let n = N; n >= 1; n--) x = div(mul(al(n - 1), ga(n)), add(be(n), times(x, -1))); return add(be(0), times(x, -1)); };
const root = (f, x) => { for (let i = 0; i < 40; i++) { const y = f(x), d = times(add(f(add(x, re(1e-6))), times(y, -1)), 1e6), s = div(y, d); x = add(x, times(s, -1)); if (hypot(...s) < 1e-12) break; } return x; };
function shaking(spin) { // l = m = 2 of a gravitational wave: s = -2
  let w = [0.747343, -0.177925], A = re(4); // no spin; then up in small steps
  for (let k = 1, K = Math.ceil(abs(spin) / 0.1) || 1; k <= K; k++) {
    const a = (spin * k) / K / 2, b = sqrt(1 - 4 * a * a);
    const angle = (c, X) => chain((n) => re(-2 * (n + 1) * (n + 5)), (n) => add(re(n * (n - 1) + 6 * n), times(c, -4 * n), times(c, -6), re(6), times(mul(c, c), -1), re(-2), times(X, -1)), (n) => times(c, 2 * n), 25);
    const ring = (x) => {
      A = root((X) => angle(times(x, a), X), A);
      const i = [-x[1], x[0]], h = add(times(x, 0.5), re(-2 * a)), ih = [-h[1], h[0]], p = times(mul(add(times(x, 4), [0, 2]), h), 1 / b), x2 = mul(x, x);
      const c0 = add(re(3), times(i, -1), times(ih, -2 / b)), c1 = add(re(-4), times(i, 2 * (2 + b)), times(ih, 4 / b)), c2 = add(re(1), times(i, -3), times(ih, -2 / b));
      const c3 = add(times(x2, 4 + 2 * b - a * a), times(x, -4 * a), re(1), times(i, 2 + b), times(A, -1), p), c4 = add(re(-1), times(x2, -2), times(i, 1), times(p, -1));
      return chain((n) => add(re(n * n), times(add(c0, re(1)), n), c0), (n) => add(re(-2 * n * n), times(add(c1, re(2)), n), c3), (n) => add(re(n * n), times(add(c2, re(-3)), n), c4, times(c2, -1), re(2)), spin > 0.98 ? 1500 : 300);
    };
    w = root(ring, w);
  }
  return { w: w[0] / 2, d: -w[1] / 2 };
}
test('the ringing: solved again here, and the published fits [B06] [B09]', () => {
  const still = ringing(0); near(still.w, 0.3737, 2e-4, 'no spin, pitch'); near(still.d, 0.089, 6e-4, 'no spin, fading');
  for (const a of [-0.85, -0.4, 0, 0.35, 0.685, 0.8, 0.95, 0.99]) { const r = ringing(a), t = shaking(a); near(r.w, t.w, 6e-4, `pitch at ${a}`); near(r.d, t.d, 1e-3, `fading at ${a}`); }
  for (let a = 0; a <= 0.99; a += 0.03) { const r = ringing(a); near(r.w, 1.5251 - 1.1568 * (1 - a) ** 0.1292, 0.019, `pitch at ${a}`); near(r.w / (2 * r.d), 0.7 + 1.4187 * (1 - a) ** -0.499, 0.0095, `quality at ${a}`); }
});

test('long before the end the time left is the one of Peters (1964): 5/256 of ...', () => {
  for (const [q, s] of [[1, 0], [3, 0.5], [18, -0.5]]) {
    const g = pair(q, s, 0), n = q / (1 + q) ** 2, v = 0.01, t = (5 / (256 * n)) * v ** -8;
    near(-g.when((v ** 3) / (PI * U)) / U, t, 0.002, `q ${q}`);
    const far = g.at(-1e25 * U); near(far.speed, (5 / (256 * n * 1e25)) ** 0.125, 0.001, 'before the table'); near(far.watts / (3.6283e52 * 6.4 * n * n * far.speed ** 10), 1, 0.01, 'power, 32/5 n2 v10');
  }
  near(redshift(440), 0.0935, 0.02, 'redshift'); near(travelTime(0.09), 1.2e9, 0.03, 'years on the way');
});

test('smooth and the same from every side; the power adds up to what is gone', () => {
  for (const g of [...Object.values(made), pair(1, 0.9, 0.9), pair(1, -0.9, -0.9), pair(LIMITS.ratio), pair(LIMITS.ratio, -0.8), pair(LIMITS.ratio, 0.8), pair(6, 0.5, -0.9)]) {
    const u = g.total * SEC, stars = g.spec.kind === 'stars', tl = timeline(g, -3e6 * u, g.last * 1.4), name = `${g.spec.event ?? ''} ${g.spec.m1} ${g.spec.m2} ${g.spec.s1}`;
    let last = g.at(tl.t(0)), sum = 0; const from = last.sent;
    for (let i = 1; i <= 40000; i++) {
      const s = g.at(tl.t(i / 40000)), dt = s.t - last.t, w = PI * (s.hz + last.hz) / 2;
      for (const k in s) if (typeof s[k] === 'number') assert.ok(Number.isFinite(s[k]), `${name}: ${k} at ${s.t}`);
      assert.ok(s.sent >= last.sent && s.distance <= last.distance * (1 + 1e-9), `${name}: goes back at ${s.t / u}`);
      if (s.t < 0) assert.ok(s.hz >= last.hz * (1 - 1e-4) && s.strength >= last.strength * (1 - 2e-3), `${name}: wave falls before its peak at ${s.t / u}`);
      assert.ok(abs((s.angle - last.angle) / (w * dt) - 1) < 0.006, `${name}: angle and turning disagree at ${s.t / u}: ${(s.angle - last.angle) / (w * dt)}`);
      const step = hypot(s.a[0] - last.a[0], s.a[1] - last.a[1], s.b[0] - last.b[0], s.b[1] - last.b[1]) / 299792.458; assert.ok(step <= 1.2 * dt, `${name}: jumps at ${s.t / u}`);
      sum += ((s.watts + last.watts) / 2) * dt; last = s;
    }
    const part = sum / 1.98841e30 / 299792458 ** 2 / (last.sent - from), wild = g.spec.kind === 'holes' && Math.max(g.spec.m1, g.spec.m2) / Math.min(g.spec.m1, g.spec.m2) > 8;
    assert.ok(abs(part - 1) < (wild ? 0.14 : 0.035), `${name}: power adds up to ${part} of what is gone`);
    if (!stars) near(last.mass, g.end.mass, 1e-5, `${name}: mass at the end`);
    const ts = Array.from({ length: 60 }, (_, i) => tl.t(((i * 37) % 60) / 60)), one = ts.map((t) => JSON.stringify(g.at(t))); // jumping about
    ts.map((t, i) => [t, i]).reverse().forEach(([t, i]) => assert.equal(JSON.stringify(g.at(t)), one[i]));
  }
});

test('two neutron stars: pitch when they merge [D18], tides, contact', () => {
  for (const [m, tides, khz] of [[1.35, 127.5, 2.567], [1.375, 347.3, 1.978], [1.35, 392.1, 2.01], [1.3717, 1013.4, 1.535], [1.375, 1389.4, 1.416], [1.35, 1536.7, 1.405]])
    near(makeMerger({ m1: m, m2: m, kind: 'stars', tides }).at(0).hz, khz * 1000, 0.06, `${m} Suns, ${tides}`); // the paper's own formula lies 2 to 5% above these six
  const soft = makeMerger({ m1: 1.4, m2: 1.4, kind: 'stars', tides: 100 }), firm = makeMerger({ m1: 1.4, m2: 1.4, kind: 'stars', tides: 1000 }), holes = makeMerger({ m1: 1.4, m2: 1.4 });
  assert.ok(soft.when(400) < firm.when(400) && holes.when(400) < soft.when(400) + 1e-3, 'tides make the end come sooner');
  const g = made.GW170817, s = g.at(g.joined - 1e-9); near(s.distance, 2 * 11.9, 0.001, 'they touch'); assert.ok(g.joined < 0 && !s.joined);
});

test('the wave for a watcher, the squeeze of the Earth, and the pattern in space', () => {
  const g = made.GW150914, t = -0.03, d = 1e6, top = g.wave(t, { km: d, tilt: 0 }), s = g.at(t);
  near(hypot(top.plus, top.cross), s.strength / d, 1e-9, 'from above: a circle');
  assert.ok(abs(g.wave(t, { km: d, tilt: 90 }).cross) < 1e-15 * s.strength / d);
  let edge = 0; for (let i = 0; i < 400; i++) edge = Math.max(edge, abs(g.wave(t + i * 1e-4, { km: d, tilt: 90 }).plus) / g.at(t + i * 1e-4).strength * d); near(edge, 0.5, 1e-3, 'from the side: half');
  const w = g.wave(t, { km: d, tilt: 0, turn: (s.angle * 180) / PI }); near(w.plus, -s.strength / d, 1e-9, 'squeezed along the line between the two'); assert.ok(abs(w.cross) < 1e-9 * abs(w.plus));
  // far apart the size is 4 n v^2 GM/c^2, the formula for two moving points
  const e = g.at(-1e6), n = (35.6 * 30.6) / 66.2 ** 2; near(e.strength, 4 * n * e.speed ** 2 * 66.2 * KM, 0.01, 'size of the wave');
  const E = g.atEarth(0); near(E.earth, 0.5 * E.size * 12742016.8, 1e-9, 'Earth'); assert.ok(E.protons > 3 && E.protons < 10); near(g.peakAtEarth.best, 1.95e-21, 0.02, 'strongest at best');
  // the pattern: what is there now left the middle d / c ago
  const at = (x, y, z, u) => g.rippleAt(x, y, z, u), c = 299792.458;
  for (const [tilt, turn] of [[0, 0], [50, 20], [90, 130], [170, -70]]) {
    const q = (tilt * PI) / 180, f = (turn * PI) / 180, R = 9000, a = at(R * sin(q) * cos(f), R * sin(q) * sin(f), R * cos(q), 0.02), b = g.wave(0.02 - R / c, { km: R, tilt, turn });
    assert.ok(abs(a.plus - b.plus) < 1e-9 * s.strength / R + 1e-15 && abs(a.cross - b.cross) < 1e-9, `${tilt} ${turn}`);
  }
  const N = 512, reach = 20000, strip = new Float32Array(2 * N), r = g.ripple(strip, 0.01, reach);
  for (const [x, y, z] of [[3000, 500, 0], [-9000, 12000, 4000], [100, 7000, 9000], [0, 0, 15000], [50, 60, 0]]) { // the same sums as rippleGlsl
    const D = hypot(x, y, z), p = (D / reach) * (N - 1), i = Math.floor(p), f = p - i, m = (k) => strip[2 * i + k] * (1 - f) + strip[2 * i + 2 + k] * f, v = Math.min(1, Math.max(0, D / r.near - 1));
    const a = r.angle + m(1) - 2 * Math.atan2(y, x), cc = z / D, k = (-m(0) / D) * v * v * (3 - 2 * v), want = at(x, y, z, 0.01), full = s.strength / D;
    assert.ok(abs(k * 0.5 * (1 + cc * cc) * cos(a) - want.plus) < 0.04 * full && abs(k * cc * sin(a) - want.cross) < 0.04 * full, `strip at ${x} ${y} ${z}`);
  }
  assert.ok(rippleGlsl.includes('vec2 ripple(vec3 p') && r.near > 0 && r.angle >= 0 && r.angle < 7);
});

test('the sound', () => {
  const waves = (s, from, to) => { let n = 0; for (let i = s.zero + Math.round(from * s.rate); i < s.zero + to * s.rate; i++) if (s.data[i] <= 0 && s.data[i + 1] > 0) n++; return n; };
  const turned = (g, from, to) => (g.at(to / (1 + g.spec.z)).angle - g.at(from / (1 + g.spec.z)).angle) / PI; // true waves between two moments on Earth's clock
  const same = (got, want, what) => assert.ok(abs(got - want) <= 1.01, `${what}: ${got} waves, want ${want}`);
  const g = made.GW170817, s = g.sound(), { zero } = s; assert.ok(zero > 2.6e6 && s.data instanceof Float32Array && s.octaves === 0 && s.note === 'True pitch.'); near(s.seconds, 60, 0.01, 'length');
  same(waves(s, -30, -0.1), turned(g, -30, -0.1), 'true pitch');
  let max = 0, where = 0; s.data.forEach((x, i) => { if (abs(x) > max) { max = abs(x); where = i; } }); assert.ok(max > 0.7 && max <= 0.9001 && abs(where - s.zero) < 60);
  const b = made.GW231123, up = b.sound({ octaves: 'auto' }), long = b.sound({ octaves: 3, how: 'same length' }), slow = b.sound({ octaves: 3, slower: 20 });
  assert.equal(up.octaves, 3); assert.match(up.note, /3 octaves.*8 times higher.*8 times faster/s); assert.match(long.note, /each wave is heard as several/); assert.match(slow.note, /20 times longer/);
  near(long.seconds / up.seconds, 8, 0.03, 'faster is shorter'); same(waves(up, -1, -0.01), turned(b, -8, -0.08), '3 octaves up by playing 8 times faster');
  same(waves(long, -8, -0.08), 8 * turned(b, -8, -0.08), 'same length');
  same(waves(slow, -20, -0.2), 20 * turned(b, -8, -0.08), 'slow motion');
  for (const m of [up, long, slow]) for (const x of m.data) assert.ok(abs(x) <= 0.9001);
  assert.ok(makeMerger({ m1: 0.02, m2: 0.02 }).sound({ octaves: 'auto', seconds: 2 }).octaves < 0);
});

test('the light after GW170817 [W18]', () => {
  const a = kilonova.at(1), b = kilonova.at(5), L = 3.828e33;
  near(a.suns * L, 6.15e41, 0.001, 'light at 1 day'); near(a.kelvin, 6351, 0.001, 'K'); near(a.km / 299792.458 / 86400, 0.26, 0.03, 'speed of its edge');
  assert.ok(b.suns < a.suns && b.kelvin < 3200 && b.colour.startsWith('red') && kilonova.at(0.5).colour === 'blue-white');
  assert.equal(kilonova.at(0.2).sure, 'unknown'); assert.equal(kilonova.at(0.2).suns, 0); assert.equal(kilonova.at(30).sure, 'unknown');
});

test('words: plain, whole and in order, at every moment', () => {
  const g = [...Object.values(made), makeMerger({ m1: 4e6, m2: 1e6, mpc: 4000 }), makeMerger({ m1: 2, m2: 1.2, kind: 'stars' }), makeMerger({ m1: 1.4, m2: 8, kind: 'mixed' })];
  for (const m of g) {
    let last = -Infinity;
    for (const e of m.events) { assert.ok(e.t >= last, 'in order'); last = e.t; assert.match(e.text, /^[A-Z].*\.$/); }
    for (const t of [-1e12, -1e5, -1, m.joined * 1.5, m.joined * 0.5, m.last * 0.5, m.last * 2, 5, 6e4, 3e5, 1e7]) {
      const all = [m.now(t), ...m.facts(t).flatMap((f) => [f.label, f.value, f.note ?? '']), ...m.sure(t).parts.flatMap((p) => [p.what, p.why])];
      for (const w of all) assert.ok(!/NaN|undefined|Infinity|null|\be[+-]\d|\.\d*,\d/.test(w), w);
      assert.ok(['measured', 'predicted', 'unknown'].includes(m.sure(t).all) && m.facts(t).length >= 2);
    }
  }
  assert.equal(made.GW150914.sure(-0.05).all, 'measured'); assert.equal(made.GW150914.sure(-1000).all, 'predicted'); assert.equal(made.GW170817.sure(60).all, 'unknown'); assert.equal(made.GW170817.sure(1e5).all, 'measured');
  assert.ok(cannot({ m1: 100, m2: 1 }) && cannot({ m1: 0, m2: 1 }) && cannot({ m1: 5, m2: 5, kind: 'stars' }) && cannot({ m1: 5, m2: 5, s1: 1 }) && !cannot({ m1: 5, m2: 5 }));
  assert.throws(() => makeMerger({ m1: 100, m2: 1 }), RangeError);
});

test('fast enough', () => {
  const g = made.GW150914, s = g.at(0), strip = new Float32Array(1024), clock = (n, f) => { for (let i = 0; i < n; i++) f(i); const a = performance.now(); for (let i = 0; i < n; i++) f(i); return (performance.now() - a) / n; };
  const make = clock(8, (i) => pair(1 + i / 4, 0.3)), at = clock(2e5, (i) => g.at(-((i * 7919) % 1000) / 1000, s)), rip = clock(500, (i) => g.ripple(strip, -i / 500, 2e4)), facts = clock(2000, (i) => g.facts(-i / 2000));
  const a = performance.now(); made.GW170817.sound(); const sound = performance.now() - a;
  console.log(`makeMerger ${make.toFixed(1)} ms, at ${(at * 1e3).toFixed(2)} us, ripple of 512 ${rip.toFixed(3)} ms, facts ${facts.toFixed(3)} ms, 60 s of sound ${sound.toFixed(0)} ms`);
  assert.ok(make < 200 && at < 0.005 && rip < 1 && facts < 0.5 && sound < 3000);
});

test('a hole left turning against the orbit: words without a minus sign, and the text of GW230529 as its paper says', () => {
  const g = makeMerger({ m1: 50, m2: 5, s1: -0.85, s2: -0.85 }), f = g.facts(g.last * 1.1).find((x) => x.label === 'Its spin');
  assert.ok(g.end.spin < -0.3 && /^[\d.]+% of the most/.test(f.value) && /other way/.test(f.note), JSON.stringify(f));
  assert.ok(!/other way/.test(makeMerger({ m1: 30, m2: 30 }).facts(1).find((x) => x.label === 'Its spin').note ?? ''));
  assert.ok(!makeMerger(realEvents.find((e) => e.id === 'GW170817').spec).events.some((e) => e.sure === 'measured' && /were made: gold/.test(e.text)), 'gold itself was not seen');
  assert.match(realEvents.find((e) => e.id === 'GW230529').text, /2\.5 to 4\.5 Suns/); // title and abstract of arXiv 2404.04248
});
