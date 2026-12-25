// Two clocks, one of them close to a black hole: checked against papers and against a second calculation that shares no formula with clocks.ts. Sources:
//  [BPT72] Bardeen, Press & Teukolsky 1972, ApJ 178, 347: circles round a hole that spins, and the last one that holds (eqs. 2.12 to 2.21)
//  [T74]   Thorne 1974, ApJ 191, 507: falling gas stops a hole at 99.8% of the fastest spin; there the last circle frees 32% of the rest energy
//  [O16]   Opatrny, Richterek & Bakala 2016, arXiv 1601.02897: the film's hole, 1 - spin = 1.3e-14, one hour is seven years, circle at r = 1.0000379 GM/c^2, sky of 890 C
//  [S19]   Schnittman 2019, arXiv 1910.00940: the same hole, time 60,000 times slower, less than 4e-5 GM/c^2 above the edge
//  [M83]   Marck 1983, Proc. R. Soc. A 385, 431, in the form of Mummery 2023, arXiv 2312.00557: the pull that stretches
//  [A09]   Ashby & Nelson, IAU Symposium 261 (2009), tf.nist.gov/general/pdf/2444.pdf: GPS clocks, -4.4647e-10, 38 microseconds a day
//  [G18]   GRAVITY Collaboration 2018, arXiv 1807.09409: S2 at 120 AU, 7,650 km/s, redshift of 200 km/s
//  [P20]   Poutanen 2020, arXiv 1909.05732: short formula for bent light, good to 0.2% of the angle above 1.5 edge radii
import test from 'node:test';
import assert from 'node:assert/strict';
import * as C from '../src/physics/clocks.ts';
import { sweep } from '../src/physics/fall.ts';

const { PI, sqrt, abs, sin, cos, round } = Math;
const near = (got, want, tol, what) => assert.ok(abs(got - want) <= tol, `${what}: got ${got}, want ${want} within ${tol}`);
const part = (got, want, tol, what) => assert.ok(abs(got / want - 1) <= tol, `${what}: got ${got}, want ${want} within ${tol * 100}%`);
const DAY = 86400, YEAR = 365.25 * DAY;
const FOUR = { near: 1, mass: 4.3e6, spin: 'most', stay: 'four', case: 'trip' }, FILM = { near: 1, mass: 1e8, spin: 'film', stay: 'hour', case: 'trip' }, GPS = { near: 3.919, mass: 4.3e6, spin: 'none', stay: 'day', case: 'earth' }, STAR = { ...C.S2_DIALS, case: 's2' };

test('the last circle that holds, and how slow a clock runs there', () => {
  near(C.lastCircle(1), 5, 1e-12, '[BPT72] no spin: 6 GM/c^2'); part(C.circleAt(5, 1).rate, sqrt(2), 1e-12, 'no spin: 1 / sqrt(1 - 3/6)');
  near(1 + C.lastCircle(0.1), 2.3209, 1e-4, '[BPT72] spin 0.9'); near(1 + C.lastCircle(0.5), 4.233, 1e-3, '[BPT72] spin 0.5'); near(1 + C.lastCircle(0.002), 1.237, 1e-3, '[T74] spin 0.998');
  near(1 + C.lastCircle(1.3e-14), 1.0000379, 1e-6, '[O16] the film'); assert.ok(C.lastCircle(1.3e-14) - C.edgeOf(1.3e-14) < 4e-5, '[S19]');
  const freed = (d) => { const e = C.lastCircle(d), r = 1 + e, a = 1 - d; return 1 - (C.circleAt(e, d).rate * (1 - 2 / r + a / r ** 1.5)) / (1 + a / r ** 1.5); }; // energy left on the circle, from the rate
  near(freed(1), 0.0572, 1e-4, '[BPT72] energy freed without spin'); near(freed(0.002), 0.32, 0.002, '[T74] energy freed at 0.998');
  for (const d of [1, 0.7, 0.3, 0.1, 0.01, 1e-3, 1e-6, 1e-10, 1.3e-14]) { const e = C.lastCircle(d), a = 1 - d, r = 1 + e; if (d > 1e-7) near(r * r - 6 * r + 8 * a * sqrt(r) - 3 * a * a, 0, 1e-9, `equation of the last circle, ${d}`); const K = C.circleAt(e, d).x ** 2; part(K / (r * r), 1 / 3, 1e-6, `[M83] on every last circle the pull is 3 / r^3, ${d}`); part(C.stretchAt(e, sqrt(K)), 3 / r ** 3, 1e-6, 'pull'); }
});

test('circles against the plain formulas of Bardeen, Press and Teukolsky', () => {
  for (const a of [0, 0.5, 0.9, 0.998]) for (const r of [a < 0.6 ? 7 : 3.1, 10, 40, 120]) {
    const c = C.circleAt(r - 1, 1 - a), W = 1 / (r ** 1.5 + a), g = 1 - 2 / r + (4 * a * W) / r - (r * r + a * a + (2 * a * a) / r) * W * W; // (d own / d far)^2 from the metric itself
    part(c.rate, 1 / sqrt(g), 1e-12, `rate ${a} ${r}`); part(c.turn, W, 1e-13, 'turning');
    const A = (r * r + a * a) ** 2 - a * a * (r * r - 2 * r + a * a); part(c.speed, (A * (W - (2 * a * r) / A)) / (r * r * sqrt(r * r - 2 * r + a * a)), 1e-12, '[BPT72] speed against the turning frame');
  }
});

/** The way down once more: energy from the turning frame of [BPT72], both clocks and the turning by plain summing in r. */
function legAgain(rp, a) {
  const H = C.HOME, V = (r, L) => { const D = r * r - 2 * r + a * a, A = (r * r + a * a) ** 2 - a * a * D; return (2 * a * r * L) / A + sqrt(((D * r * r) / A) * (1 + (L * L * r * r) / A)); };
  let lo = 0, hi = 60; for (let i = 0; i < 200; i++) { const m = (lo + hi) / 2; if (V(rp, m) < V(H, m)) lo = m; else hi = m; } const L = (lo + hi) / 2, E = V(H, L);
  // P^2 - D (r^2 + (L - aE)^2) = (E^2 - 1) r (r - H)(r - rp)(r - r3); the third zero from the sum of the zeros, 2 / (1 - E^2)
  const r3 = 2 / (1 - E * E) - H - rp, n = 400000, w = (H - rp) / 2, h = PI / n; let own = 0, far = 0, turn = 0;
  for (let i = 0; i < n; i++) { const r = rp + w * (1 - cos((i + 0.5) * h)), P = E * (r * r + a * a) - a * L, D = r * r - 2 * r + a * a, z = h / sqrt((1 - E * E) * r * (r - r3)); own += z * r * r; far += z * (((r * r + a * a) * P) / D + a * (L - a * E)); turn += z * ((a * P) / D + L - a * E); }
  return { E, L, own, far, turn };
}
test('the way down against a second calculation', () => {
  for (const [a, k] of [[0, 1.02], [0, 2], [0.5, 1.02], [0.9, 1.1], [0.998, 1.05], [0.998, 6]]) {
    const e0 = (1 + C.lastCircle(1 - a)) * k - 1, leg = C.legTo(e0, 1 - a), n = leg.e.length - 1, w = legAgain(1 + e0, a);
    part(leg.E, w.E, 1e-10, 'energy'); part(leg.x + a * leg.E, w.L, 1e-9, 'turning'); part(leg.own[n], w.own, 1e-7, `her clock ${a} ${k}`); part(leg.far[n], w.far, 1e-6, `far clock ${a} ${k}`); part(leg.turn[n], w.turn, 1e-5, `angle ${a} ${k}`);
  }
  const wide = C.legTo(99, 1), T = PI * 110 ** 1.5; part(wide.far[wide.far.length - 1], T, 0.03, 'far out it is half an orbit of Kepler, 100 to 120');
  // Light straight up without spin: r + 2 ln(r / 2 - 1)
  part(C.climb(5, 1), 120 - 6 + 2 * Math.log((60 - 1) / (3 - 1)), 1e-6, 'light from 6 to 120'); part(C.climb(2, 1), 117 + 2 * Math.log(59 / 0.5), 1e-6, 'light from 3 to 120');
});

test('the four years, and the hour that is seven years', () => {
  const t = C.makeTrip(FOUR); near(t.rate, 10.66, 0.01, 'time at 99.8%'); part(t.rate, 10.7908 / sqrt(1 / (1 - 3 / 120)), 1e-3, 'against home'); assert.equal(C.ageOf(t.total.her), 29); assert.equal(C.ageOf(t.total.home), 67);
  const f = C.makeTrip(FILM); part((f.rate * 3600) / YEAR, 7, 0.02, '[O16] one hour is seven years'); part(C.circleAt(C.lastCircle(1.3e-14), 1.3e-14).rate, 60000, 0.04, '[S19] 60,000 times');
  part(f.lap / 3600, 1.7, 0.01, 'once round, 4 pi GM/c^3 by the clock at home, hours'); assert.ok(f.torn < 1e-6, 'a hundred million Suns do not tear a person'); part(C.stretchAt(C.lastCircle(1.3e-14), C.circleAt(C.lastCircle(1.3e-14), 1.3e-14).x), 3, 2e-4, 'pull 3 (GM/c^3)^-2');
  assert.ok(C.makeTrip({ ...FOUR, mass: 10 }).torn > 1e3, 'ten Suns do');
});

test('what the words promise about pushes, fuel and spin', () => {
  const say = (p, at = 0.4) => { const t = C.makeTrip(p); return C.factsAt(t, C.momentAt(t, at)).map((f) => `${f.label}: ${f.value}. ${f.note ?? ''}`).join(' '); }, t = C.makeTrip(FOUR), c = 299792458;
  // A steady push of one Earth pull, felt on board, reaches the speed v after c / g * artanh(v) on her own clock
  const days = ((c / 9.80665) * Math.atanh(t.leg.brake)) / DAY; near(days, 97, 1, 'days for the push at the hole'); assert.match(say(FOUR), new RegExp(`pull would need ${round(days)} days`));
  const f = (v) => sqrt((1 + v) / (1 - v)), fuel = (f(t.leg.brake) * f(t.leg.leave)) ** 2 - 1; near(fuel, 1.0, 0.01, 'kg of fuel for each kg, light rocket'); assert.match(say(FOUR), /Fuel for that: 1 kg/);
  assert.match(say(FOUR), /The spin here is a choice/); assert.match(say({ ...FOUR, mass: 6.5e9 }), /The real M87\*/); assert.doesNotMatch(say({ ...FOUR, mass: 1e4 }), /is a choice/); // the spin of a real hole is not known
  assert.equal(C.factsAt(C.makeTrip(GPS), C.momentAt(C.makeTrip(GPS), 0.4))[0].label, 'No black hole here'); assert.equal(C.factsAt(C.makeTrip(STAR), C.momentAt(C.makeTrip(STAR), 0.4))[0].label, 'A real star'); // two dials do nothing in these cases until they are turned: say so first
  assert.ok(C.eventsOf(t).some((e) => /when she looks home, the clock there runs 10\.7 times faster than hers/.test(e.text))); assert.ok(C.eventsOf(C.makeTrip(STAR)).some((e) => /7,750 km\/s/.test(e.text)));
});

test('GPS: 38 microseconds a day, two effects against each other', () => {
  const t = C.makeTrip(GPS); part(t.gain, 4.4647e-10, 2e-4, '[A09] whole effect'); near(t.gain * DAY * 1e6, 38.6, 0.05, 'a day'); part(t.lap, 43082, 5e-4, 'twice round in a star day'); part(t.low, 26561.75e3, 2e-4, '[A09] size of the orbit');
  const say = C.factsAt(t, C.momentAt(t, 0.4)).map((f) => `${f.label} ${f.value}`).join('. '); assert.match(say, /gains 45\.\d micro/); assert.match(say, /loses 7\.2 micro/); assert.match(say, /38\.6 micro/);
  near((1.5 * 3.986004418e14) / 299792458 ** 2 / 6.969290134e-10 / 1000, 9545, 2, 'where both agree, km from the middle'); assert.ok(C.makeTrip({ ...GPS, near: 1.40 }).gain < 0 && C.makeTrip({ ...GPS, near: 1.42 }).gain > 0, 'below it a clock loses, above it gains');
  // The whole trip once more: gain = both effects from speed and height, summed over a Kepler ellipse stepped in time
  const GM = 3.986004418e14, c2 = 299792458 ** 2, R = 6371.0084e3; let r = R, v = 0, w = sqrt((2 * GM * t.low) / (R * (R + t.low))) / R, time = 0, ahead = 0; const L = w * R * R, f = (x) => (L * L) / x ** 3 - GM / (x * x), rate = (x, u) => 6.969290134e-10 - (GM / x + (u * u + (L / x) ** 2) / 2) / c2;
  for (const h = 0.05; !(v < 0 && time > 100);) { const v1 = v + (h / 2) * f(r), r1 = r + h * v1, v2 = v1 + (h / 2) * f(r1); ahead += (h / 2) * (rate(r, v) + rate(r1, v2)); r = r1; v = v2; time += h; } part(time, t.way.home, 1e-4, 'way up'); part(2 * ahead + DAY * t.gain, t.ahead[t.ahead.length - 1], 1e-4, 'gathered on the whole trip');
});

test('the star S2', () => {
  const t = C.makeTrip(STAR), AU = 1.495978707e11, at = t.r.indexOf(Math.min(...t.r)), m = C.momentAt(t, at / (t.r.length - 1)); part(t.low / AU, 120, 0.01, '[G18] closest, AU'); near(((m.pace - 1) * 299792458) / 1000, 200, 10, '[G18] slow time and speed together, km/s');
  part(sqrt(1.3271244e20 * 4.2996e6 * (2 / t.low - 1 / (0.12502 * 8275.9 * AU))) / 1000, 7650, 0.02, '[G18] speed, km/s'); part(t.lap / YEAR, 16.05, 0.005, 'years for one round');
  part(-t.ahead[t.ahead.length - 1], t.pace.reduce((s, p, i) => s + (i ? ((p + t.pace[i - 1]) / 2 - 1) * (t.home[i] - t.home[i - 1]) : 0), 0), 1e-4, 'what it loses is the sum over the way');
});

test('where bent light shows a lamp', () => {
  // Light that leaves D and is seen at the aim b has turned by psi on its way to far away. fall.ts knows that angle exactly.
  for (const D of [1.5, 2, 3, 6, 20]) for (const psi of [0.3, 0.9, 1.3, PI / 2]) part(sweep(C.offCentre(D, psi), 1 / D), psi, 0.01, `[P20] angle ${D} ${psi}`);
  near(2 * C.offCentre(1.00001, PI / 2), 2.848, 0.03, 'the edge itself, seen from the side, GM/c^2'); let was = 0; for (let psi = 0.02; psi < 2.9; psi += 0.02) { const a = C.seenAt(1.5, psi, 30); assert.ok(a >= was - 1e-9 && a < 0.2, `goes on outwards ${psi}`); was = a; }
  for (const r0 of [10, 30, 100]) near(C.seenAt(9.9 * r0, 0.4, r0), Math.atan2(9.9 * r0 * sin(0.4), r0 - 9.9 * r0 * cos(0.4)), 1e-9, 'behind the camera: straight');
});

test('every dial at every place: clocks run forwards, words are whole', () => {
  let trips = 0; const bad = /NaN|undefined|Infinity|null|!|(?<![.,\d])1 (days|hours|minutes|seconds|years|tons)\b|— |–/;
  const cases = []; for (const spin of Object.keys(C.SPINS)) for (const stay of Object.keys(C.STAYS)) for (const n of [1, 1.0001, 1.37, 4, 12]) for (const mass of [3, 10, 2500, 1.6e4, 4.3e6, 6.5e9, 1e10]) cases.push({ near: n, mass, spin, stay, case: 'trip' });
  for (const stay of Object.keys(C.STAYS)) for (const n of [1, 1.2, 1.408, 3.919, 12]) cases.push({ ...GPS, near: n, stay }); cases.push(STAR, {}, { near: 'x', mass: NaN, spin: '?', stay: 7, case: 3 }, { near: -4, mass: 1e99 });
  for (const p of cases) {
    const t = C.makeTrip(p), id = JSON.stringify(p), N = t.her.length - 1; trips++;
    for (let i = 0; i <= N; i++) { for (const k of ['her', 'home', 'ahead', 'r', 'turn', 'handHer', 'handHome', 'pace']) if (!Number.isFinite(t[k][i])) assert.fail(`${k}[${i}] = ${t[k][i]} ${id}`); if (i && !(t.home[i] >= t.home[i - 1] && t.her[i] >= t.her[i - 1] && t.handHer[i] > t.handHer[i - 1] && t.handHome[i] > t.handHome[i - 1])) assert.fail(`a clock stands still or runs back at ${i} ${id}`); if (t.turn[i] < (t.turn[i - 1] ?? -9) - 1e-9) assert.fail(`she turns back at ${i} ${id}`); }
    near(t.turn[N] / (2 * PI), t.kind === 's2' ? 0.5 : round(t.turn[N] / (2 * PI)), 1e-6, `ends at home ${id}`); near(t.r[N], t.r[0], abs(t.r[0]) * 1e-9, `ends as high as it began ${id}`);
    if (t.kind === 'hole') { assert.ok(t.low >= C.lastCircle(t.d) - 1e-15 && t.total.home > t.total.her && t.stay.her >= t.asked * (1 - 1e-9), id); // she may only leave when home will be there: the true angles must close
      const h = C.circleAt(C.HOME - 1, t.d), L = t.leg, m = L.e.length - 1, stay = (t.stay.her / t.unit) * t.circle.rate, gap = (2 * L.turn[m] + t.circle.turn * stay - h.turn * (2 * L.far[m] + stay)) / (2 * PI); near(gap - round(gap), 0, 1e-5 + 1e-9 * abs(gap), `home is there when she arrives ${id}`); }
    let was = -1; for (const f of t.flashes) { assert.ok(f.s > was); was = f.s; }
    const words = [C.basisOf(t).basis]; let at0 = -1; for (const e of C.eventsOf(t)) { assert.ok(e.at >= at0 - 1e-9 && e.at <= 1, `order of events ${id}`); at0 = e.at; words.push(e.when, e.text); assert.ok(e.text.length < 175, `${e.text.length}: ${e.text}`); }
    for (const at of [0, 0.02, 0.1, 0.16, 0.17, 0.4, 0.52, 0.71, 0.8, 0.9, 1]) { const m = C.momentAt(t, at), now = C.nowWords(t, m, at); assert.ok(now.length <= 92, `${now.length}: ${now}`); const [a, b] = C.readings(t, m), ahead = C.aheadWords(t, m); if (t.kind === 'hole' && m.home > 0 && (a === b) !== /same/.test(ahead)) assert.fail(`the clocks show ${a} and ${b}, the words say ${ahead} ${id}`); words.push(now, ahead, a, b, ...C.factsAt(t, m).flatMap((f) => [f.label, f.value, f.note ?? ''])); }
    for (const w of words) if (bad.test(w)) assert.fail(`"${w}" ${id}`);
  }
  assert.ok(trips > 1000);
});

test('whoever turns a dial of a measured case flies to a hole', () => {
  assert.equal(C.makeTrip(GPS).kind, 'earth'); assert.equal(C.makeTrip({ ...GPS, near: 2 }).kind, 'earth'); assert.equal(C.makeTrip({ ...GPS, mass: 5e6 }).kind, 'hole'); assert.equal(C.makeTrip({ ...GPS, spin: 'half' }).kind, 'hole');
  assert.equal(C.makeTrip(STAR).kind, 's2'); assert.equal(C.makeTrip({ ...STAR, near: 2 }).kind, 'hole'); assert.equal(C.makeTrip({ ...STAR, stay: 'four' }).kind, 'hole'); assert.equal(C.makeTrip(FOUR).kind, 'hole');
});
