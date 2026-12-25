import { test } from 'node:test';
import assert from 'node:assert/strict';
import { B_CRIT, Lens, aim, deflection, exitAngle, nearest, shadowAngle, step, sweep } from '../src/scene/hole.ts';

/** Follow the light in tiny steps from u0 until it is infinitely far (u = 0) or inside the horizon. Returns the angle or null. */
function trace(b, u0 = 0, inward = true, h = 2e-4) {
  let u = u0, v = Math.sqrt(Math.max(0, 1 / (b * b) - u * u + u ** 3)) * (inward ? 1 : -1), p = 0;
  for (;;) {
    const [n, w] = step(u, v, h);
    if (n >= 1) return null;
    if (n <= 0) return p + (h * u) / (u - n);
    u = n; v = w; p += h;
  }
}
const near = (a, b, e, m) => assert.ok(Math.abs(a - b) <= e, `${m}: ${a} against ${b}`);

test('far from the hole the bending is 4GM / (c^2 b)', () => {
  // In horizon radii 4GM/c^2 = 2, so 2 / b. The next term is 15 pi / 16 / b^2.
  for (const b of [1e2, 1e3, 1e4, 1e6]) {
    near(deflection(b) * b / 2, 1, 1.6 / b, `b = ${b}`);
    if (b <= 1e4) near((deflection(b) - 2 / b) * b * b, (15 * Math.PI) / 16, 10 / b + 1e-3, `second term, b = ${b}`);
  }
  // Light that grazes the Sun: 1.75 arc seconds, as measured in 1919 and ever since
  const rs = 2.95325, b = 695700 / rs;
  near(deflection(b) * (180 / Math.PI) * 3600, 1.7512, 0.0005, 'edge of the Sun');
});

test('exact formula and step by step integration agree', () => {
  for (const b of [2.5981, 2.6, 2.65, 2.8, 3, 3.5, 4, 5, 8, 20, 100]) near(deflection(b), trace(b) - Math.PI, 2e-6, `b = ${b}`);
  // From a camera at a finite distance, inside and outside the place where light circles, looking in and out
  for (const r0 of [1.05, 1.3, 1.49, 1.51, 2, 3, 6, 30]) for (const part of [0.02, 0.1, 0.3, 0.6, 0.9]) {
    const a = shadowAngle(r0) + part * (Math.PI - shadowAngle(r0));
    near(exitAngle(r0, a), trace(aim(r0, a), 1 / r0, a < Math.PI / 2), 3e-5, `r0 = ${r0}, angle ${a}`);
  }
  // Rays that fall in, down to the horizon itself
  for (const b of [0.05, 0.5, 1.5, 2.5, 2.598]) { let u = 0, v = 1 / b, p = 0; const h = 2e-5; while (u < 0.9) { const o = u; [u, v] = step(u, v, h); p += h; if (u >= 0.9) p -= (h * (u - 0.9)) / (u - o); } near(sweep(b, 0.9), p, 1e-6, `falling, b = ${b}`); }
});

test('known values', () => {
  near(B_CRIT, 2.598076, 1e-6, 'critical aim');
  near(1 / nearest(B_CRIT * (1 + 1e-12)), 1.5, 1e-4, 'light circles at 1.5');
  // Strong bending law (Darwin 1959, Bozza 2002): -ln(b / bc - 1) + ln(216 (7 - 4 sqrt 3)) - pi
  for (const x of [1e-3, 1e-4, 1e-6]) near(deflection(B_CRIT * (1 + x)), -Math.log(x) + Math.log(216 * (7 - 4 * Math.sqrt(3))) - Math.PI, 6 * x * -Math.log(x) + 1e-6, `near the edge, x = ${x}`);
  // A quarter turn, a half turn (light comes straight back) and a full turn, from the integration above
  const at = (d) => { let lo = B_CRIT * (1 + 1e-13), hi = 50; for (let i = 0; i < 80; i++) { const m = (lo + hi) / 2; if (deflection(m) > d) lo = m; else hi = m; } return lo; };
  near(at(Math.PI), 2.6785, 2e-3, 'light comes straight back');
  near(at(2 * Math.PI), 2.6014, 1e-3, 'a full turn');
});

test('the shadow has the right size', () => {
  near(shadowAngle(1e6) * 1e6, 2.598076, 1e-5, 'from far');
  near(shadowAngle(1.5), Math.PI / 2, 1e-9, 'half the sky where light circles');
  near((shadowAngle(3) * 180) / Math.PI, 45, 1e-9, '45 degrees from 3 horizon radii');
  assert.ok(shadowAngle(1.01) > 2.8, 'almost all of the sky at the horizon');
});

test('the tables the picture is drawn from are as good as the formula', () => {
  const T = 14, N = 1024; let worst = 0;
  for (const r0 of [1.02, 1.4, 2, 5, 30, 1000, 1e6]) {
    const l = new Lens(); l.set(r0); const m = l.main.image.data, tc = Math.tan(l.edge / 2);
    for (let k = 0; k < 4000; k++) {
      const t = 13.9 * ((k + 0.37) / 4000) ** 3, a = 2 * Math.atan(tc / -Math.expm1(-t));
      const g = Math.sqrt(t / T) * (N - 1), i = Math.floor(g), f = (g * g - i * i) / (2 * i + 1), o = (N + i) * 4; // the shader's own look-up
      worst = Math.max(worst, Math.abs(m[o] + (m[o + 4] - m[o]) * f - (exitAngle(r0, a) - Math.PI + a)));
    }
    if (r0 >= 1000) near(l.ring / Math.sqrt(2 / r0), 1, 0.03, `Einstein ring from ${r0}`);
  }
  console.log('largest error of the bending table, radians:', worst.toExponential(2));
  assert.ok(worst < 4e-4, `table error ${worst}`);
});

test('a body straight behind the hole makes a ring where the light really goes', () => {
  // Camera at 30, body at 200 behind: find by stepping the ray that passes exactly half way round at that distance
  const r0 = 30, R = 200;
  const arrives = (a) => { const b = aim(r0, a); let u = 1 / r0, v = Math.sqrt(1 / (b * b) - u * u + u ** 3), p = 0; const h = 1e-4; for (;;) { const o = u; [u, v] = step(u, v, h); p += h; if (v < 0 && u < 1 / R) return p - (h * (1 / R - u)) / (o - u); } };
  let lo = 0.1, hi = 0.6; for (let i = 0; i < 30; i++) { const m = (lo + hi) / 2; if (arrives(m) > Math.PI) lo = m; else hi = m; }
  // The same from the tables that the picture uses
  const l = new Lens(); l.set(r0); l.body(0, R); const tc = Math.tan(l.edge / 2), m = l.bodies.image.data, N = 1024;
  let best = 1, at = 0; for (let j = 1; j < N; j++) { const a = 2 * Math.atan(tc / -Math.expm1(-14 * (j / (N - 1)) ** 2)), p = Math.PI - a - Math.asin(Math.min(1, (aim(r0, a) * Math.sqrt(1 - 1 / R)) / R)) + m[j * 4]; if (Math.abs(p - Math.PI) < best) { best = Math.abs(p - Math.PI); at = a; } }
  console.log(`ring radius, degrees: stepping ${((lo * 180) / Math.PI).toFixed(3)}, table (nearest entry) ${((at * 180) / Math.PI).toFixed(3)}`);
  near(at, lo, 0.004, 'ring');
});
