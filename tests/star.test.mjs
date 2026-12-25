// The life of a star, checked against published numbers. Sources:
//  [HPT]  Hurley, Pols & Tout 2000, arXiv astro-ph/0001295
//  [SSE]  their own Fortran program (AMUSE copy, v2023.10.0), run here once at Z = 0.02 to get the numbers below; not part of this project
//  [Y22]  Yusof et al. 2022, arXiv 2201.08645, table 1: detailed models at the same metal content, not rotating
//  [SS08] Schroder & Smith 2008, arXiv 0801.4031, table 1: the future of the Sun
//  [AL97] Adams & Laughlin 1997, arXiv astro-ph/9701131, section 2: the smallest stars
//  [L97]  Laughlin, Bodenheimer & Adams 1997, ApJ 482, 420: the smallest stars in detail
//  [F12]  Fryer et al. 2012, arXiv 1110.1726: what is left after a collapse
import test from 'node:test';
import assert from 'node:assert/strict';
import { makeTrack, starColor, plainPhase } from '../src/physics/star.ts';

const near = (got, want, part, what) => assert.ok(Math.abs(got / want - 1) <= part, `${what}: got ${got}, want ${want} within ${part * 100}%`);
const stage = (t, p) => t.stages.find((s) => s.phase === p);
const span = (t, p) => { const s = stage(t, p); return s ? s.to - s.from : 0; };
const biggest = (t, p) => {
  const s = stage(t, p);
  let best = t.at(s.from);
  for (let i = 0; i <= 20000; i++) { const q = t.at(s.from + ((s.to - s.from) * i) / 20000 * (1 - 1e-13)); if (q.R > best.R) best = q; }
  return best;
};
const masses = Array.from({ length: 200 }, (_, i) => 0.08 * (150 / 0.08) ** (i / 199));

test('the Sun today', () => {
  const s = makeTrack(1).at(4.57e9); // IAU 2015 nominal Sun: 1, 1, 5772 K. The bare [HPT] formulas give L 0.957, R 0.985.
  near(s.L, 1, 0.02, 'L'); near(s.R, 1, 0.02, 'R'); near(s.T, 5772, 0.01, 'T');
  assert.equal(s.phase, 'main');
  near(s.wind, 2e-14, 0.5, 'wind'); // measured solar wind, 2 to 3e-14 Suns a year
});

test('the Sun from birth to remnant', () => {
  const t = makeTrack(1), young = t.at(0);
  near(young.L, 0.70, 0.03, 'L at birth [SS08]'); near(young.R, 0.89, 0.02, 'R at birth [SS08]');
  const ms = span(t, 'main');
  assert.ok(ms > 9.9e9 && ms < 11.1e9, `main sequence ${ms}`); // [SS08] 10.0, [Y22] 9.68, [SSE] 11.003 billion years
  // Red giant tip. [SS08]: 12.17 billion years, L 2730, R 256, T 2602, mass 0.668.
  // Ours: 12.33, L about 2750 (same), but R 186 and T 3065. [HPT] giants of this light are hotter and so smaller, and they use Reimers winds
  // where [SS08] use their own law tied to the star's gravity and warmth. Our second (AGB) maximum is a little larger, about 219.
  const tip = biggest(t, 'redgiant');
  near(tip.age, 12.17e9, 0.03, 'age at the tip'); near(tip.L, 2730, 0.05, 'L at the tip'); near(tip.R, 186, 0.03, 'R at the tip');
  assert.ok(tip.R > 256 * 0.65 && tip.R < 256, 'smaller than Schroder & Smith, by less than a third');
  near(tip.mass, 0.763, 0.01, 'mass at the tip [SSE]');
  assert.ok(biggest(t, 'agb').R < 256);
  assert.equal(t.death.how, 'planetary'); assert.equal(t.death.leaves, 'whitedwarf');
  assert.ok(t.death.remnant > 0.5 && t.death.remnant < 0.56, `remnant ${t.death.remnant}`); // [SS08] 0.54, [SSE] 0.520
});

test('how long stars live', () => {
  // [Y22] hydrogen burning, million years. HPT were fitted to models that mix more, so they run 4 to 18% longer.
  for (const [m, myr] of [[0.8, 24110], [1.5, 2544], [2, 1119.5], [5, 93.975], [9, 26.11], [12, 15.151], [25, 6.228], [60, 3.498]]) near(span(makeTrack(m), 'main'), myr * 1e6, 0.2, `main sequence of ${m}`);
  // Small stars: [AL97] eq. 2.1, 10 billion years times M^-alpha with alpha 3 to 4, and "about 10^12 years" for 0.2 Suns
  for (const m of [0.5, 0.2]) { const l = makeTrack(m).death.age; assert.ok(l > 1e10 * m ** -2.75 && l < 1e10 * m ** -4.2, `${m}: ${l}`); }
  near(makeTrack(0.2).death.age, 1e12, 0.2, '0.2 Suns');
  // Whole lives against [SSE], million years
  for (const [m, myr] of [[0.5, 139493.8], [1, 12463.5], [2, 1495.8], [5, 121.5], [10, 27.5], [20, 9.8], [25, 7.8], [40, 5.5], [60, 4.6]]) near(makeTrack(m).death.age, myr * 1e6, 0.007, `life of ${m}`);
});

test('the smallest stars: how long, how large, how much fuel', () => {
  // [L97] section 5 and 3: 1e13 years for 0.08 Suns, "somewhat more than 6 trillion" for 0.1, 1e12 for 0.2
  for (const [m, years] of [[0.08, 1e13], [0.1, 6.1e12], [0.2, 1e12]]) near(makeTrack(m).death.age, years, 0.12, `life of ${m}`);
  // TRAPPIST-1 (Agol et al. 2021, arXiv 2010.01074): 0.09 Suns, 0.119 solar radii
  near(makeTrack(0.09).at(7.6e9).R, 0.119, 0.05, 'size of TRAPPIST-1');
  // Nothing under 0.5 Suns lights helium, so none can shine out more than its hydrogen holds: 0.7% of its mass x c2.
  for (const z of [0.0001, 0.02, 0.03]) for (const m of [0.08, 0.1, 0.12, 0.15, 0.18, 0.2, 0.22, 0.25, 0.4]) {
    const t = makeTrack(m, { z }); let out = 0;
    for (const s of t.stages.slice(0, -1)) for (let i = 0; i < 4000; i++) out += (t.at(s.from + ((s.to - s.from) * (i + 0.5)) / 4000).L * (s.to - s.from)) / 4000;
    const share = out / (0.0071 * 1.4793e13 * (0.76 - 3 * z) * m);
    assert.ok(share < 1, `${m} Suns at Z ${z} shines out ${share} of its fuel`);
    if (m < 0.23) assert.ok(share > 0.85 && t.stages.length === 3, `${m} Suns at Z ${z} burns ${share} in ${t.stages.length} stages`);
  }
});

test('how stars end', () => {
  const end = (m) => { const d = makeTrack(m).death; return [d.how, d.leaves]; };
  assert.deepEqual(end(0.2), ['quiet', 'whitedwarf']);
  assert.deepEqual(end(1), ['planetary', 'whitedwarf']);
  assert.deepEqual(end(5), ['planetary', 'whitedwarf']);
  assert.deepEqual(end(10), ['supernova', 'neutron']);
  assert.deepEqual(end(25), ['failed', 'hole']);
  assert.deepEqual(end(40), ['supernova', 'hole']); // [F12] rapid engine: part of it falls back
  near(makeTrack(5).death.remnant, 0.997, 0.01, 'white dwarf of 5 Suns [SSE]');
  for (const m of [10, 14, 20]) { const r = makeTrack(m).death.remnant; assert.ok(r > 1.05 && r < 2.2, `neutron star ${r}`); }
  for (const m of [18, 25, 8, 40, 120]) assert.equal(makeTrack(m).death.sure, false);
  for (const m of [1, 5, 12]) assert.equal(makeTrack(m).death.sure, true);
  assert.deepEqual(end(0.83), ['quiet', 'whitedwarf']); // it sheds under a ten-thousandth of a Sun at the end: nothing to see
  for (const m of masses) {
    const d = makeTrack(m).death;
    if (d.how === 'planetary') assert.ok(d.ejected > 0.01, `a nebula of ${d.ejected} Suns at ${m}`);
    assert.ok(d.remnant <= d.before.mass + 1e-9 && d.ejected >= 0 && d.ejected <= m, `mass budget at ${m}`);
    if (d.leaves === 'whitedwarf') assert.ok(d.remnant < 1.38);
    if (d.how === 'failed') assert.equal(d.ejected, 0);
    else if (d.how === 'supernova') assert.ok(d.speed > 1000 && d.speed <= 30000);
  }
});

test('no holes in time, no NaN, no jumps: 200 masses, 2000 ages each', () => {
  let worst = 0, at = '';
  for (const m of masses) {
    const t = makeTrack(m);
    let end = 0;
    for (const s of t.stages) { assert.equal(s.from, end, `gap in ${m}`); assert.ok(s.to > s.from, `empty ${s.phase} in ${m}`); end = s.to; }
    assert.equal(end, Infinity);
    const n = Math.floor(2000 / t.stages.length);
    for (const s of t.stages) {
      const to = s.to === Infinity ? 1e13 : s.to * (1 - 1e-15);
      const ages = Array.from({ length: n }, (_, i) => s.to === Infinity ? s.from + 1e-3 * (to / 1e-3) ** (i / (n - 1)) : s.from + ((to - s.from) * i) / (n - 1));
      let a = ages[0], p = t.at(a);
      for (const b of ages) {
        const q = t.at(b);
        for (const k of ['mass', 'R', 'L', 'T', 'core', 'wind']) assert.ok(Number.isFinite(q[k]) && q[k] >= 0, `${k} = ${q[k]} at ${b} for ${m}`);
        assert.equal(q.phase, s.phase); assert.ok(q.mass <= p.mass + 1e-12); assert.ok(q.core <= q.mass + 1e-9);
        // Where two ages differ a lot, halve the time between them: a real jump stays, a fast change melts away.
        let x = a, y = b, u = p, v = q;
        const gap = (g, h) => Math.max(Math.abs(Math.log((g.R || 1) / (h.R || 1))), Math.abs(Math.log((g.L || 1) / (h.L || 1))), Math.abs(g.mass - h.mass) / g.mass, Math.abs(g.core - h.core) / g.mass);
        while (gap(u, v) > 0.02 && y - x > Math.max(1e-6, 4e-16 * y)) { const z = (x + y) / 2, w = t.at(z); if (gap(u, w) > gap(w, v)) { y = z; v = w; } else { x = z; u = w; } }
        if (gap(u, v) > worst) { worst = gap(u, v); at = `${m.toFixed(3)} Suns, ${s.phase}, ${x}`; }
        a = b; p = q;
      }
    }
  }
  assert.ok(worst <= 0.02, `jump of ${worst} at ${at}`);
});

test('from one stage to the next, a star that lives on does not leap', () => {
  for (const m of masses) {
    const t = makeTrack(m);
    for (let i = 1; i < t.stages.length; i++) {
      if (i === t.stages.length - 1 && t.death.leaves !== 'whitedwarf') continue; // a collapse is a leap
      const a = t.at(t.stages[i].from * (1 - 1e-13)), b = t.at(t.stages[i].from);
      assert.ok(Math.abs(Math.log(a.R / b.R)) < 0.12 && Math.abs(Math.log(a.L / b.L)) < 0.12, `${m}: ${a.phase} to ${b.phase}, R ${a.R} to ${b.R}, L ${a.L} to ${b.L}`);
    }
  }
});

test('remnants cool', () => {
  const t = makeTrack(1), T = (y) => t.at(t.death.age + y).T;
  assert.ok(T(0) > 60000);
  assert.ok(T(1e9) > 6000 && T(1e9) < 9500, `1 billion years: ${T(1e9)}`); // detailed models: about 7000 to 8500 K
  assert.ok(T(1e10) > 2500 && T(1e10) < 4500, `10 billion years: ${T(1e10)}`); // about 3500 to 4000 K
  assert.ok(T(5e11) < 100, `500 billion years: ${T(5e11)}`);
  for (let y = 1, last = Infinity; y < 1e15; y *= 1.3) { assert.ok(T(y) <= last); last = T(y); }
  const n = makeTrack(12), N = (y) => n.at(n.death.age + y);
  assert.ok(N(0).T > 1e7); near(N(1e5).T, 1e6, 0.2, 'neutron star at 100,000 years'); assert.ok(N(1e6).T < 6e5);
  const km = N(0).R * 695700; assert.ok(km >= 11 && km <= 12.5, `${km} km`);
  const h = makeTrack(25), H = h.at(h.death.age + 1);
  near(H.R * 695700, 2.95325 * H.mass, 1e-3, 'horizon'); assert.equal(H.T, 0); assert.equal(H.L, 0);
});

test('colour of a glowing body', () => {
  // Positions on the CIE 1931 chart: illuminant A is a 2856 K black body at x 0.4476, y 0.4074; 6500 K sits at 0.3135, 0.3237.
  const want = (x, y) => {
    const X = x / y, Z = (1 - x - y) / y;
    const c = [3.2404542 * X - 1.5371385 - 0.4985314 * Z, -0.969266 * X + 1.8760108 + 0.041556 * Z, 0.0556434 * X - 0.2040259 + 1.0572252 * Z], k = Math.max(...c);
    return c.map((v) => Math.max(0, v / k));
  };
  for (const [T, x, y] of [[2856, 0.4476, 0.4074], [6500, 0.3135, 0.3237]]) starColor(T).forEach((v, i) => assert.ok(Math.abs(v - want(x, y)[i]) < 0.01, `${T} K channel ${i}: ${v} against ${want(x, y)[i]}`));
  for (let T = 300; T < 3e5; T *= 1.02) {
    const c = starColor(T);
    near(Math.max(...c), 1, 0.01, 'brightest channel');
    assert.ok(c.every((v) => v >= 0 && v <= 1));
  }
  assert.ok(starColor(500)[2] < 0.01 && starColor(500)[1] < 0.05);
  const hot = starColor(1e5); assert.ok(hot[2] > 0.99 && hot[0] < 0.35);
  assert.deepEqual(starColor(NaN), starColor(500));
});

test('words for every moment', () => {
  for (const m of masses) { const t = makeTrack(m); for (const s of t.stages) assert.match(plainPhase(t.at(s.from), m), /^[A-Z][a-z, ]+/); }
  assert.equal(plainPhase(makeTrack(1).at(4.57e9), 1), 'Burning steadily');
});

test('odd input stays finite', () => {
  for (const m of [0, -1, NaN, 1e9]) assert.ok(Number.isFinite(makeTrack(m).at(1e9).R));
  for (const z of [0.0001, 0.001, 0.004, 0.03]) for (const m of [0.08, 0.3, 1, 1.9, 2.1, 5, 12, 30, 100, 150]) {
    const t = makeTrack(m, { z }); assert.ok(Number.isFinite(t.death.age));
    for (let a = 0; a < t.death.age; a += t.death.age / 200) { const q = t.at(a); assert.ok(q.R > 0 && q.L > 0 && Number.isFinite(q.T), `${m} at Z ${z}, ${a}`); }
  }
  assert.equal(makeTrack(1).at(-5).age, 0);
});

test('speed', () => {
  let worst = 0, a = performance.now();
  for (const m of masses) { const b = performance.now(); makeTrack(m * 1.0001); worst = Math.max(worst, performance.now() - b); }
  const each = (performance.now() - a) / masses.length, t = makeTrack(1);
  a = performance.now(); let s = 0;
  for (let i = 0; i < 1e6; i++) s += t.at(1.3e4 * i).R;
  const us = (performance.now() - a) / 1e3;
  console.log(`makeTrack ${each.toFixed(2)} ms on average, ${worst.toFixed(1)} at worst; at() ${us.toFixed(2)} microseconds`);
  assert.ok(each < 15 && worst < 60 && us < 3 && s > 0);
});
