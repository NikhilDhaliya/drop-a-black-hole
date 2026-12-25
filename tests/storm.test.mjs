import test from 'node:test';
import assert from 'node:assert/strict';
import { above, arrival, atHour, CITIES, drag, edgeOf, eventsOf, factsAt, hourAt, magnetic, makeStorm, offset, placeOf, seen, shield, sight, sunHeight, windAt } from '../src/physics/storm.ts';

const near = (a, b, by, what) => assert.ok(Math.abs(a - b) <= by, `${what}: ${a}, expected ${b} ± ${by}`);
const may = { speed: 1350, field: 50, way: 'south' }, old = { speed: 3700, field: 72, way: 'south' }, quebec = { speed: 1050, field: 88, way: 'south' };
test('the way to Earth is that of the braking law, step by step', () => {
  for (const c of [may, old, { speed: 400, field: 10, way: 'south' }]) {
    let x = 20 * 695700, v = c.speed, t = x / v; const dt = 5; while (x < 149_597_870.7) { v += -drag(c.speed) * (v - 450) * Math.abs(v - 450) * dt; x += v * dt; t += dt; }
    const a = arrival(c); near(a.hours, t / 3600, 0.1, 'hours'); near(a.speed, v, 2, 'speed'); near(placeOf(c, a.hours).km, 149_597_870.7, 2, 'Earth'); near(placeOf(c, 0).km, 695700, 1, 'the Sun');
  }
  for (let v = 420; v < 4000; v *= 1.05) assert.ok(arrival({ ...may, speed: v }).hours > arrival({ ...may, speed: v * 1.05 }).hours, `faster comes sooner at ${v}`);
});
test('Earth’s shield: the values of Shue 1998', () => { near(shield(2, 0).r0, 10.25, 0.1, 'a calm day'); near(shield(2, 0).flare, 0.59, 0.01, 'opening'); assert.ok(shield(30, -40).r0 < 6.61 && shield(2, 0).r0 > 9); });
test('real storms come out near what was measured', () => {
  const m = makeStorm(may), o = makeStorm(old), q = makeStorm(quebec); near(m.worst.dst, -410, 30, 'May 2024'); near(m.travel, 43, 2, 'its way'); near(o.travel, 17.6, 0.8, '1859, the way'); assert.ok(o.worst.dst < -768 && o.worst.dst > -1087, '1859');
  near(q.worst.dst, -589, 30, 'March 1989'); near(edgeOf(-589), 40.6, 0.5, 'its lights'); near(makeStorm({ speed: 3000, field: 104, way: 'south' }).worst.dst, -1182, 40, '2012, the worst case'); near(makeStorm({ speed: 500, field: 12, way: 'turning' }).worst.dst, -76, 15, 'a usual cloud');
});
test('which way the magnetism points decides', () => {
  for (const v of [700, 1600, 3700]) for (const field of [12, 42, 110]) { const [s, t, n] = ['south', 'turning', 'north'].map((way) => makeStorm({ speed: v, field, way }).worst.dst); assert.ok(s < t && t < n && n > -120, `${v} ${field}: ${s} ${t} ${n}`); }
});
test('every setting gives numbers that hold together', () => {
  for (const speed of [400, 900, 4000]) for (const field of [5, 30, 120]) for (const way of ['south', 'turning', 'north']) for (const city of Object.keys(CITIES)) {
    const s = makeStorm({ speed, field, way }); let last = -1; for (let i = 0; i <= 200; i++) { const h = hourAt(s, i / 200); assert.ok(h >= last, 'time runs forward'); last = h; const m = s.at(h - s.travel); assert.ok(m.r0 > 2 && m.r0 < 13 && m.edge > 20 && m.edge <= 66.01 && m.power >= 0 && m.power < 1.3 && Number.isFinite(m.dst));
      for (const f of factsAt(s, h, city)) assert.ok(!/NaN|undefined|Infinity/.test(f.label + f.value + (f.note ?? '')), JSON.stringify(f)); }
    near(hourAt(s, atHour(s, s.travel)), s.travel, 0.01, 'back and forth'); const e = eventsOf(s, city); for (let i = 1; i < e.length; i++) assert.ok(e[i].hour >= e[i - 1].hour);
  }
});
test('where people stand and what they see', () => {
  near(magnetic(CITIES.london.lat, CITIES.london.lon), 53.5, 1, 'London'); near(magnetic(CITIES.delhi.lat, CITIES.delhi.lon), 20, 1.6, 'Delhi'); near(magnetic(CITIES.tromso.lat, CITIES.tromso.lon), 67, 1, 'Tromsø');
  near(above(400, Math.acos(6371 / 6771) * 180 / Math.PI), 0, 0.01, 'on the horizon'); near(above(400, 0.0001), 90, 0.1, 'overhead');
  const calm = { edge: 66, dst: -11, power: 0.08 }; for (const c of Object.keys(CITIES)) assert.equal(sight(c, calm).sight, c === 'tromso' ? 'overhead' : 'none', `${c} on a calm night`);
  const at = (c, set) => { const s = makeStorm(set); return seen(s, c, s.worst).sight; }; assert.equal(at('london', may), 'overhead'); assert.equal(at('sydney', old), 'overhead'); assert.equal(at('delhi', old), 'red'); assert.equal(at('delhi', may), 'none');
  assert.equal(at('tromso', may), 'beyond', 'in the largest storms the ring leaves the far north'); assert.equal(at('tromso', { speed: 500, field: 12, way: 'turning' }), 'overhead'); near(offset('london'), 5.6, 0.3, 'London');
});
test('nobody sees the lights by day', () => {
  for (const c of Object.keys(CITIES)) for (const set of [may, old, quebec]) { const s = makeStorm(set); near(sunHeight(s, c, s.worst.h), -90 + Math.abs(CITIES[c].lat - 23.4), 0.2, `${c} at midnight`); for (const e of eventsOf(s, c)) if (/could see|stand over/.test(e.text)) assert.ok(sunHeight(s, c, e.hour - s.travel) <= -11.9, `${c}: ${e.text}`); }
});
test('the wind goes through its parts in order and never stops', () => { const seen = []; for (let h = -3; h < 72; h += 0.05) { const w = windAt(may, 810, h); assert.ok(w.speed > 300 && w.press > 0.5); if (seen.at(-1) !== w.part) seen.push(w.part); } assert.deepEqual(seen, ['before', 'front', 'cloud', 'after']); });
