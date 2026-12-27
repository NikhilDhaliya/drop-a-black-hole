#!/usr/bin/env node
// Makes the asteroids of the page out of the list of the Minor Planet Center: public/data/asteroids-<day>/, one file for each 131,072 of them.
//   node tools/belt.mjs                      takes today's list from the Minor Planet Center (about 95 MB; it is kept in .cache/)
//   node tools/belt.mjs MPCORB.DAT.gz        takes this one
// It ends with the line that belongs into src/physics/belt.ts (LIST). Then take the old folder away and run `node --test tests/belt.test.mjs`.
// The test finds Ceres and the others by their orbits of 9 June 2026: when the list goes over to another day, take their half axis, e and tilt from the new list.
// The list: https://www.minorplanetcenter.net/iau/MPCORB.html, how a line is built: https://www.minorplanetcenter.net/iau/info/MPOrbitFormat.html
import { createReadStream, createWriteStream, existsSync, mkdirSync, rmSync, statSync, utimesSync, writeFileSync } from 'node:fs';
import { createInterface } from 'node:readline';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { createGunzip } from 'node:zlib';
import { NUMBERS, PART, pack, squeeze } from '../src/physics/belt.ts';

const FROM = 'https://www.minorplanetcenter.net/iau/MPCORB/MPCORB.DAT.gz', root = new URL('../', import.meta.url), deg = Math.PI / 180; let path = process.argv[2];
if (!path) {
  path = new URL('.cache/MPCORB.DAT.gz', root).pathname; mkdirSync(new URL('.cache/', root), { recursive: true });
  const r = await fetch(FROM); if (!r.ok) throw new Error(`${FROM}: ${r.status}`); await pipeline(Readable.fromWeb(r.body), createWriteStream(path)); const at = new Date(r.headers.get('last-modified') ?? Date.now()); utimesSync(path, at, at);
}
const day = statSync(path).mtime.toISOString().slice(0, 10);
/** A date in five signs: K2669 is 9 June 2026. Days after noon on 1 January 2000. */
const digit = (c) => (c <= '9' ? Number(c) : c.charCodeAt(0) - 55), dateOf = (s) => (Date.UTC((digit(s[0]) * 100) + Number(s.slice(1, 3)), digit(s[3]) - 1, digit(s[4])) - 946_728_000_000) / 864e5;

const all = [], head = []; let begun = false, known = 0; const days = new Map();
for await (const l of createInterface({ input: createReadStream(path).pipe(createGunzip()), crlfDelay: Infinity })) {
  if (!begun) { if (l.startsWith('----------')) begun = true; else head.push(l); continue; } if (!l.trim()) continue;
  const num = (a, b) => { const s = l.slice(a, b).trim(); return s ? Number(s) : NaN; }, h = num(8, 13), t = dateOf(l.slice(20, 25)), o = { h: h > -2 && h < 40 ? h : 22, t, mean: num(26, 35) * deg, peri: num(37, 46) * deg, node: num(48, 57) * deg, i: num(59, 68) * deg, e: num(70, 79), n: num(80, 91) * deg, a: num(92, 103) };
  if (![o.t, o.mean, o.peri, o.node, o.i, o.e, o.n, o.a].every(Number.isFinite)) { console.warn('Not read:', l.slice(0, 110)); continue; }
  known++; days.set(t, (days.get(t) ?? 0) + 1); if (o.a < 100 && o.a > 0.45 && o.e < 1) all.push(o);
}
const epoch = [...days].sort((a, b) => b[1] - a[1])[0][0]; for (const o of all) o.mean += o.n * (epoch - o.t); // nearly all are given for the same day; the others are brought there along their orbits
all.sort((a, b) => a.h - b.h || a.a - b.a);
const dir = new URL(`public/data/asteroids-${day}/`, root); if (existsSync(dir)) rmSync(dir, { recursive: true }); mkdirSync(dir, { recursive: true }); let bytes = 0;
for (let k = 0; k * PART < all.length; k++) {
  const some = all.slice(k * PART, (k + 1) * PART), d = new Uint16Array(some.length * NUMBERS); some.forEach((o, i) => pack(o, d, i * NUMBERS)); const f = squeeze(d); bytes += f.length; writeFileSync(new URL(`${String(k).padStart(2, '0')}.bin`, dir), f);
  console.log(`${String(k).padStart(2, '0')}.bin  ${some.length} asteroids, magnitude ${some[0].h} to ${some.at(-1).h}, ${(f.length / 1e6).toFixed(2)} MB`);
}
// What the Minor Planet Center asks of whoever passes its list on: its own words, its name, and where to get a newer one.
writeFileSync(new URL('README.txt', dir), `The asteroids of "Drop a Black Hole"

Source: the MPC Orbit (MPCORB) Database of the Minor Planet Center, the list of ${day}.
The Minor Planet Center is hosted by the Center for Astrophysics | Harvard & Smithsonian, under the International Astronomical Union, and is funded by NASA.
A new list every day: https://www.minorplanetcenter.net/iau/MPCORB.html (file: ${FROM})

What was changed: ${all.length.toLocaleString('en-US')} of the ${known.toLocaleString('en-US')} orbits are here, those with a half axis under 100 AU. Of each only the orbit and the magnitude H are kept, rounded and put into
a short form (src/physics/belt.ts reads it). Names, observers, computers and references are in the list itself. ${(known - days.get(epoch)).toLocaleString('en-US')} orbits that are given for another day than the rest were
brought to that day along their ellipse. Made by tools/belt.mjs.

The words that stand at the head of the list:

${head.join('\n').trim()}
`);
console.log(`\n${(bytes / 1e6).toFixed(1)} MB. For src/physics/belt.ts:\nexport const LIST = { day: '${day}', epoch: ${epoch}, known: ${known.toLocaleString('en-US').replaceAll(',', '_')}, n: ${all.length.toLocaleString('en-US').replaceAll(',', '_')} };`);
