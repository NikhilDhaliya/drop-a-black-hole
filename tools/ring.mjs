#!/usr/bin/env node
// Makes the line PROFILE of src/physics/saturnring.ts: how much light Saturn's ring holds back at each distance, as Cassini measured it when the star beta Centauri went behind the ring on 18 August 2008.
//   node tools/ring.mjs UVIS_HSP_2008_231_BETCEN_I_TAU10KM.TAB
// The file: https://pds-rings.seti.org/holdings/volumes/COUVIS_8xxx/COUVIS_8001/data/UVIS_HSP_2008_231_BETCEN_I_TAU10KM.TAB (one line for each 10 km; first number: distance in km, fifth: optical depth seen from straight above)
import { readFileSync } from 'node:fs';
import { FROM, SIGNS, STEP, TO } from '../src/physics/saturnring.ts';
const n = Math.round((TO - FROM) / STEP), through = Array.from({ length: n }, () => [0, 0]);
for (const l of readFileSync(process.argv[2], 'utf8').split('\n')) { const x = l.split(',').map(Number), i = Math.floor((x[0] - FROM) / STEP); if (x.length < 5 || i < 0 || i >= n) continue; through[i][0] += Math.exp(-Math.max(0, x[4])); through[i][1]++; } // light is what adds up, not depth
console.log(through.map(([s, k]) => { if (!k) throw new Error('A gap in the file'); return SIGNS[Math.round((1 - s / k) * 63)]; }).join(''));
