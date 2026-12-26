// The sounds of space: times, pitches and shapes against the published numbers, measured in the finished sound, and loudness that is safe for ears.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SOUNDS, soundOf } from '../src/sounds/index.ts';
import { HITS, pitch } from '../src/sounds/neutrinos.ts';
import { NOTES, LINES, STEP } from '../src/sounds/sun.ts';
import { frame } from '../src/sounds/pulsar.ts';
import { VELA } from '../src/sounds/vela.ts'; import { CRAB, crabHz } from '../src/sounds/crab.ts'; import { PLANETS } from '../src/sounds/planets.ts';
import { GENTLER, FIRST, fading } from '../src/sounds/flare.ts';
import { HOLE, WIDE } from '../src/sounds/failing.ts';
const made = new Map(), get = (id) => { if (!made.has(id)) made.set(id, soundOf(id).make()); return made.get(id); };
const near = (a, b, off, what = '') => assert.ok(Math.abs(a - b) <= off, `${what}: ${a} is not ${b} +- ${off}`), sum = (a) => a.reduce((p, q) => p + q, 0);
/** Strength of one tone in d[from..to), by a Fourier sum with soft ends. */
const tone = (d, rate, hz, from, to) => { const n = to - from, c = 2 * Math.cos((2 * Math.PI * hz) / rate); let a = 0, b = 0; for (let i = 0; i < n; i++) { const w = 0.5 - 0.5 * Math.cos((2 * Math.PI * (i + 0.5)) / n), x = d[from + i] * w + c * a - b; b = a; a = x; } return Math.sqrt(Math.max(0, a * a + b * b - c * a * b)) * (4 / n); };
const power = (d, a, b) => { let e = 0; for (const q of d) for (let i = a; i < b; i++) e += q[i] * q[i]; return e / (b - a) / d.length; };
/** Power of every whole tone in a stretch whose length is a power of two. */
function spectrum(x) {
  const n = x.length, re = Float64Array.from(x), im = new Float64Array(n); for (let i = 1, j = 0; i < n; i++) { let b = n >> 1; for (; j & b; b >>= 1) j ^= b; j ^= b; if (i < j) [re[i], re[j]] = [re[j], re[i]]; }
  for (let len = 2; len <= n; len <<= 1) { const h = len / 2, C = new Float64Array(h), S = new Float64Array(h); for (let k = 0; k < h; k++) { C[k] = Math.cos((2 * Math.PI * k) / len); S[k] = -Math.sin((2 * Math.PI * k) / len); }
    for (let a = 0; a < n; a += len) for (let k = 0; k < h; k++) { const p = a + k, q = p + h, u = re[q] * C[k] - im[q] * S[k], v = re[q] * S[k] + im[q] * C[k]; re[q] = re[p] - u; im[q] = im[p] - v; re[p] += u; im[p] += v; } }
  return re.subarray(0, n / 2).map((r, k) => r * r + im[k] * im[k]);
}
/** Loudness as broadcasters measure it (ITU-R BS.1770): two filters like the ear, blocks of 0.4 s, quiet ones left out. */
function lufs(data, rate) {
  const biquad = (x, [b0, b1, b2, a1, a2]) => { let p = 0, q = 0, r = 0, s = 0; return x.map((v) => { const y = b0 * v + b1 * p + b2 * q - a1 * r - a2 * s; q = p; p = v; s = r; r = y; return y; }); };
  const K = Math.tan((Math.PI * 1681.974450955533) / rate), Q = 0.7071752369554196, V = 10 ** (3.999843853973347 / 20), W = V ** 0.4996667741545416, d = 1 + K / Q + K * K, shelf = [(V + (W * K) / Q + K * K) / d, (2 * (K * K - V)) / d, (V - (W * K) / Q + K * K) / d, (2 * (K * K - 1)) / d, (1 - K / Q + K * K) / d];
  const k = Math.tan((Math.PI * 38.13547087602444) / rate), q = 0.5003270373238773, e = 1 + k / q + k * k, high = [1, -2, 1, (2 * (k * k - 1)) / e, (1 - k / q + k * k) / e], y = data.map((c) => biquad(biquad(Float64Array.from(c), shelf), high));
  const hop = Math.round(rate / 10), parts = []; for (let i = 0; i + hop <= y[0].length; i += hop) { let s = 0; for (const c of y) for (let j = i; j < i + hop; j++) s += c[j] * c[j]; parts.push(s / hop); }
  const blocks = parts.slice(3).map((_, i) => sum(parts.slice(i, i + 4)) / 4), db = (z) => -0.691 + 10 * Math.log10(z), loud = blocks.filter((z) => z > 0 && db(z) > -70), gate = db(sum(loud) / loud.length) - 10, kept = loud.filter((z) => db(z) > gate); return { whole: db(sum(kept) / kept.length), most: db(Math.max(...blocks)) };
}

test('every sound is whole, safe for ears and ends without a click', () => {
  assert.equal(new Set(SOUNDS.map((s) => s.id)).size, SOUNDS.length);
  for (const s of SOUNDS) { const { data, rate } = get(s.id), n = data[0].length; assert.equal(rate, s.rate); near(n / rate, s.seconds, 1.5 / rate, `${s.id} length`); assert.equal(data.length, 2); assert.equal(data[1].length, n);
    let top = 0; for (const d of data) for (let i = 0; i < n; i++) { const v = Math.abs(d[i]); if (!(v <= 0.8001)) assert.fail(`${s.id} at ${i}: ${d[i]}`); if (v > top) top = v; } assert.ok(top > 0.1, `${s.id} is empty`); // 0.8 is -1.9 dBFS
    for (const d of data) assert.ok(Math.abs(d[0]) < 1e-3 && Math.abs(d[n - 1]) < 1e-3, `${s.id} begins or ends with a jump`);
    const { whole, most } = lufs(data, rate); assert.ok(whole > -20 && whole < -16, `${s.id}: ${whole.toFixed(1)} LUFS`); assert.ok(most < -10, `${s.id}: ${most.toFixed(1)} LUFS at its loudest`); near(10 * Math.log10(power([data[0]], 0, n) / power([data[1]], 0, n)), 0, 2.5, `${s.id} left against right`);
    for (const m of s.marks ?? []) assert.ok(m.at >= 0 && m.at <= s.seconds); assert.ok(s.line.length > 80 && s.line.length < 420, `${s.id} line: ${s.line.length}`); }
});
test('the same every time', () => { const a = soundOf('crab').make().data[0], b = get('crab').data[0]; for (let i = 0; i < a.length; i += 97) assert.equal(a[i], b[i]); });
test('where a sound can go on for ever, its end joins its beginning', () => {
  for (const s of SOUNDS.filter((q) => q.loop)) for (const d of get(s.id).data) { const a = Math.round(s.loop[0] * s.rate), b = Math.round(s.loop[1] * s.rate); near(s.loop[0] * s.rate, a, 1e-6); near(s.loop[1] * s.rate, b, 1e-6); let step = 0; for (let i = a; i < b; i++) step = Math.max(step, Math.abs(d[i + 1] - d[i])); assert.ok(Math.abs(d[b - 1] - d[a]) <= step && Math.abs(d[b - 2] - 2 * d[b - 1] + d[a]) <= 2 * step); near(d[b - 1], d[a - 1] / (0.5 - 0.5 * Math.cos((Math.PI * (a - 1)) / a)), 2e-3, s.id); }
});

test('supernova 1987A: 25 hits at the published times', () => {
  const list = [0, 0.024, 0.042, 0.107, 0.303, 0.324, 0.436, 0.477, 0.507, 0.674, 0.686, 1.165, 1.541, 1.586, 1.728, 1.752, 1.915, 2.708, 5.034, 5.606, 7.729, 9.141, 9.219, 10.433, 12.439]; // the checked list, seconds after Kamiokande's first
  assert.equal(HITS.length, 25); HITS.forEach((h, i) => near(h.t, list[i], 5e-4, `hit ${i + 1}`)); assert.deepEqual([0, 1, 2].map((k) => HITS.filter((h) => h.k === k).length), [12, 5, 8]);
  const { data, rate } = get('neutrinos'), at = (t) => Math.round((0.5 + t) * rate), w = Math.round(0.012 * rate); assert.ok(power(data, 0, at(0) - 1) < 1e-20, 'silence before the first');
  for (const h of HITS) { const d = data[h.k === 2 ? 1 : 0], i = at(h.t), hz = pitch(h.mev), before = tone(d, rate, hz, i - w, i), after = tone(d, rate, hz, i, i + w); assert.ok(after > before * 1.5 && after > 0.02, `${h.t} s, ${hz} Hz: ${before} to ${after}`); }
  for (const t of [2.708, 5.034, 5.606, 7.729, 9.141, 10.433, 12.439]) { const a = at(t) - 900, d = data[0].map((v, i) => Math.abs(v) + Math.abs(data[1][i])).subarray(a, a + 1800), quiet = Math.max(...d.subarray(0, 700)), i = d.findIndex((v) => v > quiet * 1.5 + 0.01); near((a + i) / rate - 0.5, t, 0.0015, 'the moment it is heard'); }
  for (const h of HITS.filter((q) => q.t > 5)) { let best = 0, f = 0; const d = data[h.k === 2 ? 1 : 0], i = at(h.t); for (let hz = 200; hz < 1700; hz += 4) { const v = tone(d, rate, hz, i, i + 3000); if (v > best) { best = v; f = hz; } } near(f, pitch(h.mev), 25, 'pitch'); }
});

test('the Sun: every kind of note where it was measured, split by its turning', () => {
  for (const [id, speed] of [['sun', 168000], ['sun-deep', 42000]]) {
    const s = soundOf(id), { data, rate } = get(id), a = Math.round(s.loop[0] * rate), n = 2 ** 19, S = data.map((d) => spectrum(d.subarray(a, a + n))), bin = (nu) => (nu * 1e-6 * speed * n) / rate; assert.ok(s.line.includes(speed.toLocaleString('en-US')));
    const P = (k) => S[0][k] + S[1][k], inside = (l, off, ear) => sum(NOTES[l].slice(4, 13).map((nu) => { let q = 0; for (let k = Math.round(bin(nu + off - 0.3)); k <= bin(nu + off + 0.3); k++) q += ear === undefined ? P(k) : S[ear][k]; return q; }));
    for (const l of [0, 1, 2]) { const offs = Array.from({ length: 41 }, (_, i) => (i - 20) * 0.3), y = offs.map((o) => inside(l, o)), all = sum(y); near(sum(y.map((v, i) => (Math.abs(offs[i]) < 2.5 ? v * offs[i] : 0))) / all, 0, 0.35, `${id}, l = ${l}: how far the notes are off, microhertz`); assert.ok(sum(y.filter((_, i) => Math.abs(offs[i]) < 2)) / all > 0.7, `${id}, l = ${l}: notes stand out`); }
    const mid = (ear) => { let p = 0, q = 0; for (let o = -2.4; o <= 2.4; o += 0.2) { const v = inside(1, o, ear); p += v; q += v * o; } return q / p; }; near(mid(1) - mid(0), 2 * STEP * 0.92, 0.35, `${id}: waves with the turning are higher, and on the right`);
    let p = 0, q = 0; for (let k = Math.round(bin(1700)); k < bin(4200); k++) { p += P(k); q += P(k) * k; } near(((q / p) * rate) / n / speed / 1e-6, 3090, 110, `${id}: loudest around 3,090 microhertz`);
    let out = 0, all = 0; for (let k = 1; k < n / 2; k++) { all += P(k); if (k < bin(1700) || k > bin(4200)) out += P(k); } assert.ok(out / all < 0.01, 'nothing else in it');
  }
  assert.deepEqual(NOTES.map((x) => x.length), [17, 16, 17, 15]); for (const l of LINES) near(sum(l.map((x) => x[1])), 1, 1e-12); near(STEP, 0.398, 0.001);
});

test('pulsars turn as fast as measured, and flash in the measured shape', () => {
  for (const [id, o, hz] of [['vela', VELA, 11.182888898688], ['crab', CRAB, 29.53215265 - 3.6572e-10 * 41 * 86400], ['planets', PLANETS, 160.8096586618355]]) {
    const s = soundOf(id), { data, rate } = get(id), f = frame(o), a = Math.round(s.loop[0] * rate), b = Math.round(s.loop[1] * rate), d = data[0].subarray(a, b).map((v, i) => v + data[1][a + i]); near((f.turns / f.points) * rate / hz, 1, 3e-5, `${id}: turns a second`);
    let best = 0, at = 0; for (let x = -20; x <= 20; x += 2) { const v = tone(d, rate, hz * (1 + x * 1e-4), 0, d.length); if (v > best) { best = v; at = x; } } near(at, 0, id === 'vela' ? 12 : 4, `${id}: strongest tone, in 1/10,000 off`); // the note itself, by a Fourier sum
    const N = 1000, y = new Float64Array(N), c = new Float64Array(N); d.forEach((v, i) => { const k = Math.floor((((i + 0.5) * f.turns) / f.points % 1) * N); y[k] += v; c[k]++; }); y.forEach((v, i) => { y[i] = v / c[i]; }); const low = [...y].sort((p, q) => p - q)[N >> 2], top = Math.max(...y), z = y.map((v) => (v - low) / (top - low)), k = z.indexOf(1), wide = (q) => { let l = k, r = k; while (z[l] > q) l--; while (z[r] > q) r++; return (r - l - 1) / N; };
    near(k / N, 0.25, 0.012, 'first flash a quarter of a turn in');
    if (id === 'vela') { near(wide(0.5), 0.0167, 0.002, 'width at half height'); near(wide(0.1), 0.0386, 0.004, 'at a tenth'); assert.ok(Math.max(...z.slice(k + 60, k + 700)) < 0.02, 'no second flash'); }
    if (id === 'crab') { near(wide(0.5), 0.011, 0.002); const second = z.slice(k + 200, k + 700), j = second.indexOf(Math.max(...second)) + 200; near(j / N, 0.4035, 0.004, 'second flash'); near(z[k + j], 0.28, 0.06, 'its height'); /* 0.31 in the published 128 steps, 0.33 in Hankins 2015 */ near(sum(z.slice(k + j - 30, k + j + 30)) / sum(z.slice(k - 30, k + 30)), 0.33, 0.06, 'its share of the light'); }
    if (id === 'planets') { const h = [1, 2, 3, 4, 5, 6, 7, 8].map((m) => tone(d, rate, (m * f.turns * rate) / f.points, 0, d.length)); [1, 0.81, 0.64, 0.49, 0.36, 0.26, 0.18, 0.11].forEach((v, i) => near(h[i] / h[0], v, 0.04, `overtone ${i + 1}`)); }
  }
  near(crabHz(Date.UTC(2027, 10, 15)) - crabHz(Date.UTC(2026, 10, 15)), -0.0115, 1e-4, 'the Crab slows, Hz a year');
});

test('the flare of 2004: a beat of 7.56 s, a flash that is up in a thousandth of a second, and a glow that fades as it did', () => {
  const env = (id, step) => { const { data, rate } = get(id), w = Math.round(step * rate); return Array.from({ length: Math.floor(data[0].length / w) }, (_, i) => Math.sqrt(power(data, i * w, (i + 1) * w))); };
  const period = (y, step, lo, hi) => { const m = sum(y) / y.length; let best = -1, at = 0; for (let k = Math.round(lo / step); k <= hi / step; k++) { let s = 0; for (let i = 0; i + k < y.length; i++) s += (y[i] - m) * (y[i + k] - m); s /= y.length - k; if (s > best) { best = s; at = k * step; } } return at; };
  near(period(env('flare', 0.03).slice(Math.round(4.2 / 0.03), Math.round(32.4 / 0.03)), 0.03, 5, 10), 7.56, 0.12, 'beat'); near(period(env('flare-glow', 0.004).slice(0, 3000), 0.004, 0.5, 1), 0.756, 0.008, 'beat, ten times faster');
  const { data, rate } = get('flare'), at = Math.round(3.34 * rate), ms = Math.round(rate / 1000), flash = Math.sqrt(power(data, at + 3 * ms, at + 195 * ms)); assert.ok(Math.sqrt(power(data, at - 30 * ms, at)) < flash / 50, 'faint before'); assert.ok(Math.sqrt(power(data, at + 2 * ms, at + 12 * ms)) > flash / 2, 'full at once');
  const hump = Math.sqrt(power(data, at + 3.2 * rate, at + 3.6 * rate)); let b = 0; for (let i = 0; i < 4000; i++) { const p = i / 4000, g = (q, w) => Math.exp(-4 * Math.LN2 * (Math.min(Math.abs(p - q), 1 - Math.abs(p - q)) / w) ** 2); b += (0.1 + g(0, 0.18) + 0.5 * g(0.3, 0.09) + 0.15 * g(0.755, 0.045)) / 4000; } // the second hump at its mean height
  const mean = b * (sum(Array.from({ length: 380 }, (_, i) => (1 - (i + 0.5) / 382) ** 1.538)) / 380), gentler = 2e47 / (1.2e44 / 380) / (flash / (hump * mean)); assert.ok(gentler / GENTLER > 0.75 && gentler / GENTLER < 1.35, `${gentler} against ${GENTLER}`); assert.match(soundOf('flare').line, /about 50,000 times stronger/);
  assert.ok(Math.sqrt(power(data, at + 0.8 * rate, at + 1.6 * rate)) > 0.25 * hump, 'no silence between the flash and the glow: it was still bright then'); { let p = 0, q = 0; for (let t = 9.5; t < 12.4; t += 0.05) { const v = power(data, at + Math.round(t * rate), at + Math.round((t + 0.05) * rate)); p += v; q += v * (t + 0.025); } near(q / p, 3.42 + 7.56, 0.2, 'the second tall hump, seconds after the flash: where the light curve has it'); }
  { const y = env('flare-glow', 0.0252), high = (t) => { let p = 0, q = 0; const k = Math.round((t - FIRST) / 7.56); for (let j = k - 1; j <= k + 1; j++) { const v = (x) => y[Math.round((FIRST + (j + x) * 7.56) / 0.252 - 0.5)], low = v(0.55); p += v(0.3) - low; q += v(0) - low; } return p / q; }; const [a, b] = [high(20), high(200)]; assert.ok(a < 0.45 && b > 0.55 && b > 2 * a, `the second hump grows: ${a} to ${b}`); }
  const g = env('flare-glow', 0.756), k = (t) => Math.floor(t / 0.756); for (const t of [10, 20, 30]) { const q = (g[k(t)] + g[k(t) + 1] + g[k(t) - 1]) / (g[0] + g[1] + g[2]) , want = fading(10 * (k(t) + 0.5) * 0.756) / fading(10 * 1.5 * 0.756); assert.ok(q / want > 0.8 && q / want < 1.25, `glow after ${t} s: ${q} for ${want}`); }
});

test('the failing star: its note climbs as in the model and is cut dead', () => {
  near(WIDE, 17.2, 0.2, 'width that keeps 94.55% within 100 Hz'); assert.equal(HOLE, 0.776);
  for (const [id, slow] of [['failing', 1], ['failing-slow', 4]]) { const { data, rate } = get(id), cut = Math.round((0.3 + HOLE * slow) * rate), w = Math.round(0.03 * slow * rate);
    for (const [ms, want] of [[300, 961], [425, 1374], [525, 1700], [600, 1935], [675, 2056], [725, 2147], [760, 2262]]) { const mid = Math.round((0.3 + (ms / 1000) * slow) * rate), a = Math.min(mid - (w >> 1), cut - w); let p = 0, q = 0; for (let hz = want - 130; hz <= want + 130; hz += 10) { let v = 0; for (const d of data) v += tone(d, rate, hz / slow, a, a + w) ** 2; p += v; q += v * hz; } near(q / p, want, 60, `${id}: pitch at ${ms} ms`); } // read off the model's figure
    for (const d of data) for (let i = cut; i < d.length; i++) if (d[i] !== 0) assert.fail('silence after the hole'); assert.ok(data[0].length - cut >= 2 * rate, 'two seconds of it');
    const k = Math.round(rate / 1000); assert.ok(power(data, cut - 25 * k, cut - k) > 0.5 * power(data, cut - w, cut - k) && power(data, cut - 25 * k, cut - k) > 1e-3, 'loud at the end'); assert.ok(power(data, cut - 6 * k, cut - k) > 0.4 * power(data, cut - 31 * k, cut - 6 * k), 'and until a thousandth of a second before'); assert.equal(soundOf(id).how, 'worked out'); }
});
