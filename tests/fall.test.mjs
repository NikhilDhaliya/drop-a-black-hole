// Falling into a black hole, checked against textbooks, papers and direct integration. Sources:
//  [EBH]  Taylor, Wheeler & Bertschinger, Exploring Black Holes, 2nd ed., chapters 7 (2020-03-31) and 12 (2019-04-03), eftaylor.com
//  [R15]  Riazuelo 2015, arXiv 1511.06025, eqs. 61 to 66: the dark disc and the colours for one who falls from far away
//  [SP18] Schneider & Perlick 2018, arXiv 1802.04901, eq. 34 and figure 3: the same for any energy
//  [CZ20] Chang & Zhu 2020, arXiv 1911.02190, eq. 40 (falling from rest at any height) and 44
//  [Y19]  Yoshino, Takahashi & Nakao 2019, arXiv 1908.04223, section IV: how a collapsing star reddens and fades
//  [C21]  Chael, Johnson & Lupsasca 2021, arXiv 2106.00683, eq. 31: where the edge itself is seen
//  [M24]  Mummery 2023, arXiv 2312.00557, eqs. 55, 61 and 70: the pull that stretches, and the heaviest hole that can tear a star outside its edge
// The integrations use other coordinates than fall.ts (ingoing Eddington-Finkelstein, regular at the edge) and know nothing of its formulas.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as F from '../src/physics/fall.ts';

const { PI, sqrt, abs, sin, cos, tan, atan, asin, exp, log } = Math;
const DEG = 180 / PI, FAR = 1e10;
const near = (got, want, tol, what) => assert.ok(abs(got - want) <= tol, `${what}: got ${got}, want ${want} within ${tol}`);
const part = (got, want, tol, what) => assert.ok(abs(got / want - 1) <= tol, `${what}: got ${got}, want ${want} within ${tol * 100}%`);

/** Follow light step by step. `way` 1: forwards from the lamp, a = angle of travel from straight up. -1: backwards from the eye, a = angle of looking from
 *  straight down (light travels the opposite way, so that is again its angle of travel from straight up). Returns where it comes from or goes to infinitely far away, the ratio of frequencies and the arrival time, or null if it never gets there. */
function ray(r, E, v, a, way, fine = 0.01, R = 3e3) {
  const up = cos(a), kV = (1 + up) / (E + v), L = r * sin(a);
  const w = (1 - 1 / r) * kV - (-v + E * up); // conserved: frequency far away over frequency here
  let V = 0, turn = 0, p = kV;
  const d = (x, q) => [q, -w + (1 - 1 / x) * q, L / (x * x), -(q * q) / (2 * x * x) + (L * L) / x ** 3];
  for (let n = 0; n < 2e5; n++) {
    const a1 = d(r, p), h = way * fine * Math.min(r / (abs(a1[1]) + abs(a1[2] * r)), (1 + r) / (abs(a1[0]) + 1e-12));
    const a2 = d(r + (h / 2) * a1[1], p + (h / 2) * a1[3]), a3 = d(r + (h / 2) * a2[1], p + (h / 2) * a2[3]), a4 = d(r + h * a3[1], p + h * a3[3]);
    const step = (i) => (h / 6) * (a1[i] + 2 * a2[i] + 2 * a3[i] + a4[i]);
    V += step(0); turn += step(2); r += step(1); p += step(3);
    if (!(r > 1e-6) || V < -300 || (way > 0 && r < 1.4 && a1[1] < 0)) return null;
    if (r > R) { const b = abs(L / w); return { sky: abs(turn) + b / r + b ** 3 / (6 * r ** 3) , shift: w, b, U: V - 2 * (r + log(r - 1)) + (b * b) / (2 * r) }; }
  }
  return null;
}

test('own clock: times from the textbook', () => {
  const rain = F.makeFall({ mass: 1e9, from: FAR }), M = rain.unit / 2; // [EBH] section 12.7: from far away into a billion Suns, time left at each distance (in units of M = half the edge radius)
  for (const [m, seconds, tol] of [[5000, 26 * 365.25 * 86400, 0.02], [500, 300 * 86400, 0.02], [41, 7 * 86400, 0.02], [7, 12 * 3600, 0.08], [3, 3.3 * 3600, 0.02], [1 / 7, 120, 0.05]]) part(rain.atRadius(m / 2).left, seconds, tol, `time left at ${m} M`);
  part(rain.inside, (4 / 3) * M, 1e-6, 'edge to centre from far away: 4/3 M');
  part(F.makeFall({ mass: 1, from: 1 + 1e-7 }).inside, (PI / 2) * F.makeFall({ mass: 1, from: 2 }).unit, 1e-3, 'let go at the edge: pi M, the longest there is (Lewis & Kwan 2007)');
  part(F.makeFall({ mass: 1, from: 30 }).total, (PI / 2) * 30 ** 1.5 * F.edgeMetres(1) / F.LIGHT, 1e-12, 'whole fall from rest: pi/2 sqrt(R^3 / 2GM), as Newton');
  part(F.edgeMetres(1), 2953.25, 1e-5, 'edge of one Sun, metres');
  part(F.massOfEdge(0.01) * 1.98841e30, 6.733e24, 1e-3, 'a hole of 1 cm, kg');
});

test('all clocks against step by step integration', () => {
  for (const from of [1.2, 3, 50, 4000]) {
    const fall = F.makeFall({ mass: 10, from }), E = sqrt(1 - 1 / from), k = fall.unit;
    // In the angle e, r = from sin^2 e: Simpson over dr / v and over the rates of the far clocks.
    const add = (rate, r1) => { const e1 = asin(sqrt(r1 / from)), n = 200000, h = (PI / 2 - e1) / n; let s = 0; for (let i = 0; i <= n; i++) { const e = e1 + i * h, r = from * sin(e) ** 2, v = i === n ? 0 : cos(e) / sin(e) / sqrt(from); s += (i === 0 || i === n ? 1 : i % 2 ? 4 : 2) * rate(r, v) * 2 * from ** 1.5 * sin(e) ** 2; } return (s * h) / 3; };
    for (const r of [1.02, 1.1, 1.19]) {
      const s = fall.atRadius(r), v = s.speed * E;
      near(v * v, 1 / r - 1 / from, 1e-12, 'speed'); near(s.speed, sqrt(1 - (1 - 1 / r) / (E * E)), 1e-12, 'speed against one who hovers');
      part(s.own / k, add(() => 1, r), 1e-8, `own ${from} ${r}`); part(s.far / k, add((x) => E / (1 - 1 / x), r), 1e-6, `far ${from} ${r}`);
      part(s.seen / k, add((x, u) => (E + u) / (1 - 1 / x), r), 1e-6, `seen ${from} ${r}`); part(s.above / k, add((_, u) => 1 / (E + u), r), 1e-8, `above ${from} ${r}`);
    }
    for (const r of [1, 0.5, 0.01, 1e-4]) { const s = fall.atRadius(r); part(s.above / k, add((_, u) => 1 / (E + u), r), 1e-7, `far clock seen from inside ${from} ${r}`); part((s.own + s.left) / k, (PI / 2) * from ** 1.5, 1e-12, 'whole'); assert.equal(s.seen, Infinity); assert.equal(s.far, Infinity); }
    for (const r of [from * 0.999, 1.15, 1, 0.3, 1e-3]) { const s = fall.atRadius(r); part(fall.atOwn(s.own).r, r, 1e-9 + (1e-15 * fall.total) / s.left, 'back from own'); part(fall.atLeft(s.left).r, r, 1e-12, 'back from left'); if (r > 1) { part(fall.atFar(s.far).r, r, 1e-9, 'back from far'); part(fall.watch(0).at(s.seen).r, r, 1e-9, 'back from seen'); } }
  }
});

test('the dark disc against published formulas', () => {
  for (const r of [1.0001, 1.05, 1.3, 1.5, 1.7, 2.5, 5, 25, 1e3]) { // hovering, Synge 1966: sin a = 3 sqrt(3) / 2 sqrt(1 - 1/r) / r, more than half the sky below 1.5
    const s = asin(Math.min(1, F.B_CRIT * sqrt(1 - 1 / r) / r)); near(F.darkAngle(F.hoverEye(r)), r < 1.5 ? PI - s : s, 1e-7, `hovering at ${r}`);
  }
  for (const r of [0.001, 0.0625, 0.4, 0.9999, 1, 1.0001, 1.5, 2, 4, 30, 1e4]) { // falling from far away, [R15] eq. 61 with u = r / M
    const u = 2 * r; part(tan(F.darkAngle(F.fallingEye(r, 1e14)) / 2), (u - (u - 3) * sqrt(1 + 6 / u)) / (3 * sqrt(3) * (1 + sqrt(2 / u))), 1e-5, `falling past ${r}`);
  }
  const rain = (r) => F.fallingEye(r, 1e14);
  near(cos(F.darkAngle(rain(1))), 23 / 31, 1e-6, 'at the edge [R15] eq. 63: 84.2 degrees wide'); near(F.shiftAt(rain(1), F.darkAngle(rain(1))), 31 / 8, 1e-5, 'light at its rim [R15] z = -23/31');
  near(F.darkAngle(rain(1)) * DEG, 42, 0.2, '[CZ20] eq. 44');
  for (const [m, falls, hangs] of [[50, 5, 6], [5, 27, 54], [2.13, 41, 143], [0.25, 70, 0]]) { near(F.darkAngle(rain(m / 2)) * DEG, falls, 0.6, `[EBH] figure 8, falling, ${m} M`); if (hangs) near(F.darkAngle(F.hoverEye(m / 2)) * DEG, hangs, 0.6, `[EBH] figure 8, hanging still, ${m} M`); }
  near(2 * F.darkAngle(rain(3.5)) * DEG, 44, 0.5, '[EBH] at 7 M'); near(2 * F.darkAngle(rain(1 / 14)) * DEG, 150, 0.5, '[EBH] at M/7');
  for (const from of [1.6, 2.5, 5, 100]) {
    const E = sqrt(1 - 1 / from); // [SP18] eq. 34
    near(sin(F.darkAngle(F.fallingEye(1.5, from))), 1 / sqrt(3) / E, 1e-9, 'where light circles'); near(sin(F.darkAngle(F.fallingEye(1, from))), (sqrt(27) * E) / (1 + 6.75 * E * E), 1e-9, 'at the edge');
    near(F.darkAngle(F.fallingEye(1e-9, from)), PI / 2, 1e-4, 'at the centre: half the sky, whatever the start'); near(F.darkPart(F.fallingEye(1e-9, from)), 0.5, 1e-4, 'half');
    for (const r of [1.1, 1.4, 1.55]) { const f0 = 1 - 1 / from, f = 1 - 1 / r, root = sqrt(Math.max(0, F.B_CRIT ** -2 / f - r ** -2)) * Math.sign(r - 1.5); // [CZ20] eq. 40, beta = 1 / b_crit
      const cot = r * sqrt(f0 / f) * (sqrt((f0 - f) / f0 / f) / F.B_CRIT + root); near(1 / tan(F.darkAngle(F.fallingEye(r, from))), cot, 1e-7, `[CZ20] ${from} ${r}`); }
  }
  assert.equal(F.hoverEye(1), null); assert.equal(F.hoverEye(0.5), null);
});

test('the sky from close by against rays followed step by step', () => {
  // [EBH] query 6 (b = 9 M at r = 8 M is seen at 72 degrees) and figure 5 (105 degrees for one who hangs at 3 M is 45 degrees for one who falls)
  near(F.see(F.fallingEye(4, 1e14), 72 / DEG).b, 4.5, 0.03, 'aim'); near(F.see(F.fallingEye(1.5, 1e14), 45 / DEG).b, F.see(F.hoverEye(1.5), 105 / DEG).b, 0.02, 'two eyes, one ray');
  let worst = 0, n = 0;
  for (const [r, from] of [[20, 50], [4, 50], [1.6, 3], [1.5, 1e6], [1.3, 1.4], [1.01, 20], [1, 20], [0.7, 1.2], [0.3, 1e6], [0.05, 10]]) for (const eye of [F.fallingEye(r, from), F.hoverEye(r)]) {
    if (!eye) continue; const rim = F.darkAngle(eye);
    for (const x of [0.003, 0.03, 0.2, 0.5, 0.9]) {
      const psi = rim + (PI - rim) * x, a = F.see(eye, psi), b = ray(r, eye.E, eye.v, psi, -1);
      assert.ok(a && b, `seen at ${r} ${psi}`); near(a.sky, b.sky, 2e-5 * (1 + a.sky), `sky at r ${r}, ${psi * DEG} degrees`); part(a.shift, 1 / b.shift, 1e-9, 'colour'); part(a.b, b.b, 1e-9, 'aim'); worst = Math.max(worst, abs(a.sky - b.sky)); n++;
    }
    for (const x of [0.997, 0.8, 0.3]) { assert.equal(F.see(eye, rim * x), null); assert.equal(ray(r, eye.E, eye.v, rim * x, -1), null, `dark at ${r}, ${rim * x * DEG}`); }
  }
  assert.ok(n === 80, `${n} rays`);
  for (const r of [0.02, 0.8, 1, 1.5, 6, 1e4]) for (const sky of [0.05, 1.5, 3]) for (const image of [0, 1, 2]) { const e = F.fallingEye(r, 1e6); near(F.see(e, F.whereSeen(e, sky, image)).sky, image % 2 ? (image + 1) * PI - sky : image * PI + sky, 1e-7, `star ${sky} image ${image} at ${r}`); }
});

test('all the light of the sky: the closed formula against a sum', () => {
  for (const e of [F.fallingEye(0.1, 30), F.fallingEye(1, 1e6), F.fallingEye(3, 5), F.hoverEye(1.2)]) { const rim = F.darkAngle(e), n = 20000, h = (PI - rim) / n; let s = 0; for (let i = 0; i < n; i++) { const p = rim + (i + 0.5) * h; s += (F.shiftAt(e, p) ** 4 * sin(p) * h) / 2; } part(F.skyLight(e), s, 1e-4, `r ${e.r}`); }
  part(F.skyLight(F.fallingEye(1.065, 1e14)), 10, 0.15, '[EBH] just before the edge: ten times the normal night sky');
});

test('the table and the shader give the same sky as the exact formula', () => {
  // The shader text itself, run as JavaScript.
  const js = F.SKY_GLSL.replace(/vec4 fallSky\(.*\{/, '').replace(/\}\s*$/, '').replace(/float |vec3 /g, 'let ').replace(/dir - down \* c/, 'sub(dir, mul(down, c))').replace(/-down \* cos\(sky\) \+ side \* \((.*)\);/, 'sub(mul(side, $1), mul(down, cos(sky)));')
    .replace(/texelFetch\(row, ivec2\((.*), 0\), 0\)\.r/g, 'row[$1]').replace(/int\(i\)/g, 'i').replace(/length\(/g, 'Math.hypot(...').replace(/vec4\(0\.0\)/, 'null').replace(/vec4\(out_, /, '[out_, ').replace(/ \* c\)\);/, ' * c)];');
  const shader = new Function('dir', 'down', 'row', 'eye4', 'spread', `const {pow,floor,min,max,atan,log,cos,sin}=Math; const clamp=(x,a,b)=>min(b,max(a,x)), mix=(a,b,t)=>a+(b-a)*t, dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2], mul=(a,k)=>a.map(x=>x*k), sub=(a,b)=>a.map((x,i)=>x-b[i]); ${js}`);
  const row = new Float32Array(F.ROW); let worst = 0;
  for (const r of [0.003, 0.05, 0.6, 1, 1.49, 1.5, 1.7, 4, 40, 1e5]) {
    F.skyRow(r, row); assert.ok(row.every(Number.isFinite));
    for (const eye of [F.fallingEye(r, 1e7), F.hoverEye(r)]) {
      if (!eye) continue; const [a, b, c, d, spread] = F.eyeUniform(eye), rim = F.darkAngle(eye);
      for (let i = 1; i < 400; i++) {
        const psi = rim + (PI - rim) * (i / 400) ** 2, want = F.see(eye, psi), got = F.skyLook(eye, row, psi), g = shader([sin(psi) * 0.6, -cos(psi), sin(psi) * 0.8], [0, -1, 0], row, { x: a, y: b, z: c, w: d }, spread);
        if (want.sky > 2 * PI) continue;
        worst = Math.max(worst, abs(got.sky - want.sky)); near(g[1], want.shift, 1e-6 * want.shift, 'shader colour');
        for (const [j, x] of [sin(got.sky) * 0.6, cos(got.sky), sin(got.sky) * 0.8].entries()) near(g[0][j], x, 1e-6, `shader direction at r ${r}, ${psi * DEG}`);
      }
      assert.equal(F.skyLook(eye, row, rim * 0.999), null); assert.equal(shader([sin(rim * 0.99), -cos(rim * 0.99), 0], [0, -1, 0], row, { x: a, y: b, z: c, w: d }, spread), null);
    }
  }
  assert.ok(worst < 2e-4, `worst error ${worst} radians on the far sky`); // a pixel of a 1440 wide picture is about 0.001
});

test('seen from far away: fading laws', () => {
  const f = F.makeFall({ mass: 1, from: 10 }), w = f.watch(0), k = f.unit;
  // [Y19]: colour as e^(-t / 4M) = e^(-t / 2 edge radii); a small lamp's direct light as the fourth power of that
  for (const t of [120, 200, 1000]) { const a = w.at(t * k), b = w.at((t + 2) * k), c = w.at((t + 0.5) * k); near(log(a.shift / b.shift), 1, 1e-6, 'redder by e in 2'); near((a.log10dim - c.log10dim) * Math.LN10, 1, 1e-6, 'dimmer by e in 0.5'); assert.ok(b.r >= 1 && b.logEdge < a.logEdge); }
  part(f.fade.red, 2 * k, 1e-12, 'red'); part(f.fade.light, k / 2, 1e-12, 'light'); part(1 / (f.fade.rest / k * 2), 0.192454, 1e-4, '[Y19] section IV C, 1 / (3 sqrt 3) per M: light that circled the hole');
  part(F.makeFall({ mass: 1e6, from: 1.8 }).watch(0).at(0).shift, sqrt(1 - 1 / 1.8), 1e-9, 'at rest: the redshift of a lamp that hangs still');
});

test('seen from the side: rays followed step by step from the lamp to the watcher', () => {
  const from = 12, f = F.makeFall({ mass: 1, from });
  const send = (r, sky) => { const e = F.fallingEye(r, from); let a = 0, b = PI; for (let i = 0; i < 40; i++) { const m = (a + b) / 2, o = ray(r, e.E, e.v, m, 1, 0.02, 2e3); if (o && o.sky < sky) a = m; else b = m; } return [a, ray(r, e.E, e.v, a, 1, 0.005, 2e4)]; };
  for (const side of [20, 90, 160]) {
    const w = f.watch(side), A = side / DEG, [, first] = send(from, A);
    for (const r of [10, 3, 1.5, 1.1]) {
      const [a, o] = send(r, A), s = w.at(w.when(r)), d = 1e-3;
      near(s.r, r, 1e-5 * r, 'there and back'); near(w.when(r) / f.unit, f.atRadius(r).above / f.unit + o.U - first.U, 2e-3, `arrival from ${r} at ${side}`); part(s.shift, o.shift, 1e-5, `colour ${r} ${side}`); part(s.across, o.b, 1e-5, `place ${r} ${side}`);
      part(s.dim, o.shift ** 2 * abs((cos(send(r, A + d)[0]) - cos(send(r, A - d)[0])) / (cos(A + d) - cos(A - d))), 1e-3, `brightness ${r} ${side}`); assert.ok(a > 0);
    }
    const late = w.when(1.001), l1 = w.at(late), l2 = w.at(late + 2 * f.unit), l3 = w.at(late + 400 * f.unit); near(log(l1.shift / l2.shift), 1, 3e-3, 'same law from every side'); near((l1.log10dim - l2.log10dim) * Math.LN10, 4, 0.02, 'same fading'); near(l3.across, w.stops, 1e-6, 'it stands still');
  }
  part(f.watch(90).stops, sqrt(2), 0.01, '[C21] eq. 31: the edge is seen at 2 sqrt(2) M, well inside the dark disc (2.6)');
  near(f.watch(1).at(5 * f.unit).r, f.watch(0).at(5 * f.unit).r, 5e-3, 'one degree off is nearly straight above');
});

test('the last light, added up ray by ray', () => {
  const from = 10, f = F.makeFall({ mass: 1, from }), T = 30, k = f.unit; let N = 0; const n = 48, lo = 5e-4, hi = 9, at = f.atRadius(1.5).seen / k;
  const x0 = from + log(from - 1);
  for (let i = 0; i < n; i++) { // part of all light sent that arrives later than T after the lamp was seen at 1.5
    const s = (log(hi) - log(lo)) / n, r = 1 + exp(log(lo) + (i + 0.5) * s), e = F.fallingEye(r, from), go = (a) => ray(r, e.E, e.v, a, 1, 0.05, 300);
    let a = 0, b = PI; for (let j = 0; j < 46; j++) { const m = (a + b) / 2; if (go(m)) a = m; else b = m; } const rim = a;
    const seen = (q) => { const o = go(q); return o ? f.atRadius(r).above / k + o.U + 2 * x0 : Infinity; };
    a = 0; b = rim; if (seen(0) > at + T) b = 0; else for (let j = 0; j < 40; j++) { const m = (a + b) / 2; if (seen(m) < at + T) a = m; else b = m; }
    N += (abs(cos(b) - cos(rim)) / 2) * ((r - 1) * s) / e.v;
  }
  // f.last: when rate x N = 1. So a lamp of 1 / (N x unit) bits of light a second must have its last one at T.
  const watts = (6.62607015e-34 * F.LIGHT / 550e-9) / (N * k); near(f.last(watts) / k, at + T, 0.3, 'last light');
  assert.ok(f.last(100) > f.watch(0).when(1.0001));
});

test('what tears where', () => {
  const g = 9.80665;
  for (const mass of [F.massOfEdge(0.01), 10, 4.3e6, 6.5e9]) {
    const f = F.makeFall({ mass, from: 1e4 * F.goodStart(mass) }), ouch = f.events.find((e) => e.id === 'ouch');
    part(f.atRadius(ouch.r).left, (2 / 9) * sqrt(1.76 / 2), 0.05, '[EBH] section 7.9: from the first pain to the end 2/9 s for 2 m, whatever the mass'); near(f.atRadius(ouch.r).ends, 1, 1e-6, 'one g at head and feet');
    part(f.tear.left, 2 / 3 / sqrt(F.THINGS.person.holds), 1e-3, 'torn 0.04 s before the end, whatever the mass'); part(f.atRadius(f.tear.r).stretch, F.THINGS.person.holds, 1e-9, 'pull there');
    assert.equal(f.tear.where, mass < 6307 ? 'outside' : 'inside'); assert.ok(f.tear.range[0] < f.tear.metres && f.tear.metres < f.tear.range[1]);
  }
  part((F.THINGS.person.holds * 73 * 1.76) / 8, 4160, 1e-9, 'pull in the middle of a rod'); part((F.THINGS.ship.holds * 7850 * 100 ** 2) / 8, 400e6, 1e-9, 'pull in a steel bar');
  // A stone on the near side of the Moon, worked out by hand at the place where it lifts off
  for (const [id, gm, R] of [['moon', 4.9028e12, 1.7374e6], ['earth', 3.986e14, 6.371e6], ['sun', 1.32712e20, 6.957e8]]) for (const mass of [5, 1e5]) { const d = F.tearMetres(F.THINGS[id], mass), G = 1.32712e20 * mass; part(G / (d - R) ** 2 - G / d ** 2, gm / R ** 2, 1e-3, id); if (mass > 10) part(d, R * (2 * G / gm) ** (1 / 3), 0.02, `${id}: R (2 M / m)^(1/3)`); }
  // [M24] eq. 55 for a straight fall (k = 0): the pull at the edge is 1 / (4 M^2), set equal to the star's own gravity m / R^3. A star that swings by instead has eq. 70, 0.56 of this
  const suns = 695700 / (F.edgeMetres(1) / 2000); part(F.turningMass(F.THINGS.sun), suns ** 1.5 / 2, 0.003, 'Sun: 1.6e8'); part(F.turningMass(F.THINGS.sun) * 2 * sqrt(5 / 64), 9.0e7, 0.01, 'and [M24] eq. 70');
  for (const t of Object.values(F.THINGS)) { const m = F.turningMass(t); assert.equal(F.makeFall({ mass: m * 0.99, from: 1e9, what: t.id }).tear.where, 'outside'); assert.equal(F.makeFall({ mass: m * 1.01, from: 1e9, what: t.id }).tear.where, 'inside'); }
  assert.equal(F.makeFall({ mass: F.massOfEdge(0.01), from: 1e11, what: 'sun' }).tear.where, 'sinks'); assert.equal(F.makeFall({ mass: 10, from: 30 }).tear.atOnce, true);
  part(F.THINGS.ship.holds / (g / 1), 4.16, 0.01, 'a 100 m ship breaks at 4 g more for every metre');
});

test('the pulled out shape against the equation of neighbouring paths', () => {
  for (const [mass, what, from] of [[10, 'person', 400], [4.3e6, 'person', 20], [1e6, 'sun', 60], [6.5e9, 'person', 20], [1e10, 'person', 1000]]) { // the last two: torn so deep inside that a careless formula loses every digit
    const f = F.makeFall({ mass, from, what }), S = from ** 1.5; let e = asin(sqrt(f.tear.r / from)), x = 1, dx = 0, y = 1, dy = 0; const n = 100000, h = -(e - asin(sqrt((f.tear.r * 0.01) / from))) / n;
    const at = (q) => from * sin(q) ** 2, slope = (q) => -2 * S * sin(q) ** 2; // d(own time) / de
    const d = (q, s) => { const c = slope(q), r3 = at(q) ** 3; return [s[1] * c, (s[0] / r3) * c, s[3] * c, (-s[2] / (2 * r3)) * c]; };
    let s = [x, dx, y, dy];
    for (let i = 0; i < n; i++) { const go = (a, k) => a.map((v, j) => v + k[j]); const a = d(e, s), b = d(e + h / 2, go(s, a.map((v) => (v * h) / 2))), c = d(e + h / 2, go(s, b.map((v) => (v * h) / 2))), g = d(e + h, go(s, c.map((v) => v * h))); s = s.map((v, j) => v + (h / 6) * (a[j] + 2 * b[j] + 2 * c[j] + g[j])); e += h; }
    const t = f.atRadius(at(e)); part(t.long, s[0], 1e-4, `length, ${what}`); part(t.thin, s[2], 1e-3, `width, ${what}`); near(f.atRadius(f.tear.r).long, 1, 1e-6, 'whole when torn'); assert.equal(f.atRadius(Math.min(from, f.tear.r * 1.01)).long, 1);
  }
});

test('let go right above the edge, more than half of the sky can be dark inside, and the words do not deny it', () => {
  const low = F.makeFall({ mass: 1e9, from: 1.05 }), high = F.makeFall({ mass: 1e9, from: 20 }), says = (f) => f.facts(f.atRadius(0.99)).some((x) => /never fills more than half/.test(x.note ?? ''));
  assert.ok(low.atRadius(0.99).dark > PI / 2 && !says(low)); assert.ok(says(high));
  for (const from of [1.18, 1.3, 5, 1e6]) { const f = F.makeFall({ mass: 1e9, from }); for (let r = 1; r > 1e-4; r *= 0.9) assert.ok(f.atRadius(r).dark < PI / 2, `${from} ${r}`); }
});

test('words, order and cost', () => {
  const said = [];
  for (const mass of [F.massOfEdge(0.01), 1, 10, 6307, 4.3e6, 6.5e9]) for (const what of Object.keys(F.THINGS)) {
    const f = F.makeFall({ mass, from: F.goodStart(mass, what), what }), w = f.watch(60);
    for (const v of ['faller', 'watcher']) { const t = f.events.filter((e) => e.view === v).map((e) => (v === 'faller' ? e.own : e.seen)); assert.deepEqual(t, [...t].sort((a, b) => a - b)); if (v === 'faller') assert.equal(t[0], 0); }
    let last = Infinity, seen = Infinity; for (let i = 0; i <= 200; i++) { const s = f.atPace(i / 200); assert.ok(s.r <= last && s.dark > 0 && s.dark <= PI / 2 + 1e-9 && s.long >= 1 && s.thin <= 1 && s.thin >= 0, `${mass} ${what} ${i}`); last = s.r; said.push(...f.facts(s)); const q = w.at((i / 200) * f.last()); assert.ok(q.r <= seen && q.dim > -1); seen = q.r; said.push(...f.seenFacts(q)); }
    said.push(...f.facts(f.atRadius(1)), ...f.facts(f.atRadius(0)), ...f.facts(f.atFar(f.total * 50)), ...f.events.map((e) => ({ label: e.id, value: e.text, note: e.sure })), ...f.limits.map((t) => ({ label: 'limit', value: t })), { label: 'tear', value: f.tear.text }, { label: 'thing', value: f.thing.assumed });
  }
  for (const x of said) for (const t of [x.label, x.value, x.note ?? 'ok']) assert.ok(t.length > 1 && !/NaN|undefined|Infinity|null|no end| {2}/.test(t), JSON.stringify(x));
  assert.deepEqual([...new Set(F.PARTS.map((p) => p.sure))].sort(), ['measured', 'predicted', 'unknown']);
  const row = new Float32Array(F.ROW); F.skyRow(1.2, row); let t = performance.now(); for (let i = 0; i < 50; i++) F.skyRow(0.5 + i / 20, row); t = (performance.now() - t) / 50; assert.ok(t < 4, `a row took ${t} ms`);
});
