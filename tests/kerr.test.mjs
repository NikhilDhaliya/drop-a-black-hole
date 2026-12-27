// The spinning hole's light against published numbers, against our exact formulas without spin, and against a second, plain integrator.
import test from 'node:test';
import assert from 'node:assert/strict';
import { edge, eyeAt, falls, flux, follow, gasSpeed, heatScale, horizon, lastOrbit, lightOrbit, shift, shoot, yieldOf } from '../src/physics/kerr.ts';
import { exitAngle, shadowAngle } from '../src/scene/hole.ts';

const near = (x, y, by, what) => assert.ok(Math.abs(x - y) <= by, `${what}: ${x} is not ${y} within ${by}`);

test('circles that are known: Bardeen, Press and Teukolsky 1972', () => {
  near(lastOrbit(0), 6, 1e-12, 'last orbit, no spin'); near(lastOrbit(0.9), 2.3209, 1e-4, 'last orbit, 0.9'); near(lastOrbit(0.998), 1.237, 1e-3, 'last orbit, 0.998'); near(lastOrbit(1), 1, 1e-6, 'last orbit, 1');
  near(lightOrbit(0), 3, 1e-12, 'light, no spin'); near(lightOrbit(1), 1, 1e-7, 'light, with the spin'); near(lightOrbit(1, false), 4, 1e-7, 'light, against it'); near(horizon(0.998), 1.0632, 1e-4, 'horizon');
});

test('without spin it is the light of the old hole, which is exact', () => {
  for (const r of [8, 30, 400]) for (const th of [0.4, 1.3]) for (const f of [1.02, 1.3, 2, 5]) for (const q of [0.3, 1.9, 4]) {
    const al = Math.min(3, shadowAngle(r / 2) * f), e = eyeAt(0, r, th), g = follow(0, shoot(e, Math.sin(al) * Math.cos(q), Math.sin(al) * Math.sin(q), Math.cos(al)), 0.03);
    assert.equal(g.falls, false); const at = [Math.sin(th), 0, Math.cos(th)], turn = Math.acos(Math.max(-1, Math.min(1, at[0] * g.from[0] + at[2] * g.from[2]))), want = exitAngle(r / 2, al);
    near(turn, Math.abs(Math.atan2(Math.sin(want), Math.cos(want))), 2e-5, `r ${r}, ${f} edges`);
  }
});

test('the shadow: its edge without spin is the known circle, and with spin its ends are light circling in the equator', () => {
  for (const r of [5, 12, 100, 1e5]) { const e = edge(eyeAt(0, r, 1.2), 33), want = Math.tan(shadowAngle(r / 2) / 2); near(e.mid / want, 0, 1e-8, 'middle'); for (const q of e.far) near(q / want, 1, 1e-8, `edge at r ${r}`); }
  // Seen from very far in the plane of the equator, the ends lie at L = -(r^3 - 3r^2 + a^2 r + a^2) / (a (r - 1)) of the two circles of light
  for (const a of [0.3, 0.7, 0.998]) {
    const R = 1e6, e = edge(eyeAt(a, R, Math.PI / 2), 9), L = (r) => -(r ** 3 - 3 * r * r + a * a * r + a * a) / (a * (r - 1));
    near((e.mid + e.far[0]) * 2 * R, -L(lightOrbit(a, false)), 2e-4, `right end, spin ${a}`); near((e.mid - e.far[8]) * 2 * R, -L(lightOrbit(a, true)), 2e-4, `left end, spin ${a}`);
  }
  // From above the pole it is a circle again
  const p = edge(eyeAt(0.998, 200, 1e-4), 17); for (const q of p.far) near(q / p.far[0], 1, 1e-5, 'from the pole');
});

test('the quick test "does it fall in" agrees with following the light', () => {
  let n = 0; for (const a of [0, 0.5, 0.998]) for (const r of [3.2, 6, 40]) for (const th of [0.2, 1.5]) for (let i = 0; i < 60; i++) {
    const z = 1 - (2 * (i + 0.5)) / 60, q = i * 2.399963, s = Math.sqrt(1 - z * z), e = eyeAt(a, r, th), ray = shoot(e, s * Math.cos(q), s * Math.sin(q), z); assert.equal(falls(e, ray), follow(a, ray, 0.03).falls, `spin ${a}, r ${r}, direction ${i}`); n++;
  } assert.equal(n, 1080);
});

/** Hamilton's equations in the usual coordinates (r, theta, phi), with nothing taken from kerr.ts but the start. */
function plain(a, r0, th0, ray) {
  const E = 1, L = ray.L, a2 = a * a, H = (r, th, pr, pt) => { const c = Math.cos(th), s = Math.sin(th), S = r * r + a2 * c * c, D = r * r - 2 * r + a2; return (D * pr * pr + pt * pt + (a * E * s - L / s) ** 2 - ((r * r + a2) * E - a * L) ** 2 / D) / (2 * S); };
  const f = ([r, th, , pr, pt]) => { const c = Math.cos(th), s = Math.sin(th), S = r * r + a2 * c * c, D = r * r - 2 * r + a2, d = 1e-5, P = (r * r + a2) * E - a * L; return [(D * pr) / S, pt / S, (-(a * E - L / (s * s)) + (a * P) / D) / S, -(H(r + d, th, pr, pt) - H(r - d, th, pr, pt)) / (2 * d), -(H(r, th + d, pr, pt) - H(r, th - d, pr, pt)) / (2 * d)]; };
  const D = r0 * r0 - 2 * r0 + a2; let y = [r0, th0, 0, ray.y[1] * r0 * r0 / D, -(ray.y[5] * Math.cos(th0) - ray.y[7] * Math.sin(th0))], hit = null; const add = (p, q, h) => p.map((v, i) => v + h * q[i]);
  // Backwards in time, along the light's own momentum: it moves towards the eye with p, so it is followed with -h
  for (let i = 0; i < 4e5; i++) { const h = -0.004 * Math.min(y[0], 40) * Math.min(1, Math.abs(y[0] - 1) + 0.05), k = f(y), l = f(add(y, k, h / 2)), m = f(add(y, l, h / 2)), n = f(add(y, m, h)), o = y.map((v, j) => v + (h / 6) * (k[j] + 2 * l[j] + 2 * m[j] + n[j]));
    if (!hit && (y[1] - Math.PI / 2) * (o[1] - Math.PI / 2) < 0) { const t = (Math.PI / 2 - y[1]) / (o[1] - y[1]); hit = [y[0] + t * (o[0] - y[0]), y[2] + t * (o[2] - y[2])]; } y = o; if (hit || y[0] > 4000 || y[0] < horizon(a) * 1.01) break; }
  return hit;
}
test('with spin: where light passes the disc, against a second integrator', () => {
  let n = 0; for (const [a, r, th] of [[0.6, 20, 1.3], [0.95, 12, 1.0], [0.998, 30, 1.45]]) for (const [x, y] of [[0.25, 0.1], [-0.3, 0.05], [0.05, 0.4], [-0.12, -0.3], [0.5, -0.2]]) {
    const ray = shoot(eyeAt(a, r, th), x, y, Math.sqrt(1 - x * x - y * y)), g = follow(a, ray, 0.05), want = plain(a, r, th, ray); if (!want || !g.hits[0]) continue; n++;
    near(g.hits[0].r / want[0], 1, 3e-4, `distance, spin ${a}, view ${x} ${y}`); near(Math.atan2(Math.sin(g.hits[0].phi - want[1]), Math.cos(g.hits[0].phi - want[1])), 0, 5e-4, `angle, spin ${a}, view ${x} ${y}`);
  } assert.ok(n >= 10, `only ${n} compared`);
});

test('the coarse steps of the graphics chip are close enough', () => {
  let worst = 0; for (const a of [0, 0.9, 0.998]) for (const [x, y] of [[0.3, 0.2], [-0.28, 0.12], [0.1, -0.35], [0.7, 0.1]]) { const ray = shoot(eyeAt(a, 30, 1.4), x, y, Math.sqrt(1 - x * x - y * y)), p = follow(a, ray, 0.12), q = follow(a, ray, 0.01); worst = Math.max(worst, Math.hypot(...p.from.map((v, i) => v - q.from[i]))); }
  assert.ok(worst < 1e-4, `off by ${worst} radians`);
});

test('colour shift: without spin it is the known formula, and gas at the last orbit of a fast hole seen from above is red', () => {
  near(shift(0, 6, 0), Math.sqrt(0.5), 1e-12, 'r = 6 from above'); near(shift(0, 10, 3), Math.sqrt(0.7) / (1 - 3 / 10 ** 1.5), 1e-12, 'r = 10'); assert.ok(shift(0.998, lastOrbit(0.998), 0) < 0.35);
});

test('the heat of the gas: Page and Thorne 1974', () => {
  near(yieldOf(0), 0.0572, 1e-4, 'light from food, no spin'); near(yieldOf(0.998), 0.32, 0.002, 'light from food, 0.998 (Thorne 1974)'); near(gasSpeed(0, 6), 0.5, 1e-9, 'gas at the last orbit goes at half the speed of light');
  const rs = Array.from({ length: 4000 }, (_, i) => 6 + i * 0.01), F = flux(0, rs), top = rs[F.indexOf(Math.max(...F))]; near(top, 9.55, 0.03, 'hottest place without spin');
  const far = 1e7; near(flux(0.5, [far])[0] / (3 / (8 * Math.PI * far ** 3)), 1, 0.002, 'very far out it is the plain formula (the inner edge is still felt as 3.5 over the root of r)');
  // All the light together, as it arrives far away, is the share of the food that is lost: 4 pi r F E, less what falls into the hole (small without spin)
  let sum = 0; const q = Array.from({ length: 6000 }, (_, i) => 6 * 1.0015 ** i), G = flux(0, q); for (let i = 1; i < q.length; i++) sum += 4 * Math.PI * q[i] * G[i] * ((1 - 2 / q[i]) / Math.sqrt(1 - 3 / q[i])) * (q[i] - q[i - 1]); near(sum, yieldOf(0), 6e-4, 'sum of the light');
  near(heatScale(0, 4e10, 0.01) * Math.max(...F) ** 0.25, 8800, 250, 'a hole of 40 billion Suns at 1%');
});
