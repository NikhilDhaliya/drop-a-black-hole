# Fall on other worlds: sources, checks, what is left out

Code: `src/physics/drop.ts` (numbers, words), `src/shows/drop.ts` (picture). Tests: `tests/drop.test.mjs`. No outside code was copied.

## Gravity and air
From NASA's [planetary fact sheets](https://nssdc.gsfc.nasa.gov/planetary/factsheet/) (all compared with the sheets on 25 December 2026; Titan is not on them: 1.35 from the Planetary Society, air worked out from 1.5 bar at 94 K): the pull at the equator with the planet's turning
taken off, at the ground or where the air presses as on Earth (1 bar); how thick the air is there; how fast it thins out.

| World | m/s² | kg/m³ | thins out over, km |
|---|---|---|---|
| Pluto | 0.62 | 8.4e-5 (1 Pa of nitrogen at 40 K, worked out) | 18 |
| Titan | 1.35 | 5.4 | 20.8 (worked out from 94 K) |
| Moon, Mercury | 1.62, 3.70 | none | |
| Mars | 3.69 | 0.016 | 11.0 |
| Uranus, Saturn, Neptune, Jupiter | 8.69, 8.96, 11.0, 23.12 | 0.42, 0.19, 0.45, 0.16 | 27.7, 59.5, 19.7, 27 |
| Venus | 8.87 | 65 | 15.9 |
| Earth | 9.78 | 1.217 | 8.5 |
| The Sun | 274 | 2e-4 at the bright surface | 150 |
| Neutron star | 1.594e12: 1.4 Suns, 12 km, with Einstein's correction | none | |

## Falls
- Without air: h = g t² / 2. The neutron star: free fall in Einstein's gravity, by a clock on its ground (1 km: 37 millionths of a second, 18% of the speed of light; 1 km as a tape measure reads it, because space is stretched there).
- With air: the push grows with the square of the speed. A person lying flat sinks at 54 m/s on Earth, a feather at 1 m/s (round value). The same shape factor is used everywhere;
  near the speed of sound it would be larger (only the giants without air come near it, and there it does not count).
- Gravity is kept the same over the height (at most 3 km).

## Jumps
The legs push with the force and over the way (40 cm) that give 45 cm on Earth. So v² / 2 = 9.78 (0.45 + 0.40) − 0.40 g. On Jupiter, on the Sun and on a neutron star this is below zero:
the picture shows no jump. Real legs push harder when they move slowly: on Jupiter perhaps 3 to 6 cm, and the page says "a few centimetres at best". The often quoted 2.7 m for the Moon keep the take-off speed instead; there the legs would push less. Muscles are weaker when they shorten fast,
so the truth lies between: Moon 2.7 to 4.7 m.

## Made up or left out
The row of worlds, all about equally large; Pluto's and Titan's faces (no map in use here); heat, cold, wind, suits.
