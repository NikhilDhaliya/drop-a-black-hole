# How big things are: sources, checks, what is left out

Code: `src/physics/sizes.ts` (list, words, numbers), `src/shows/sizes.ts` (picture). Tests: `tests/sizes.test.mjs`. No outside code was copied.

## Widths (half of them, as used)
| Thing | Used | Source |
|---|---|---|
| Neutron star J0740+6620 | 12.35 ± 0.75 km | Miller and others 2021, [2105.06979](https://arxiv.org/abs/2105.06979), for 2.08 Suns. The other team alone gets 12.39 (+1.30, −0.98) km |
| Moon, Earth, Jupiter | 1737.4; 6371.0084; 69,911 km | JPL, as in credits-world.md |
| Sirius B, Proxima, Rigel, Betelgeuse, VY Canis Majoris | 0.008098; 0.162; 74.1; 764; 1420 Suns | credits-world.md |
| Sun | 695,700 km | IAU 2015 |
| Sagittarius A*, TON 618 | horizon of 4.297 million and 40.7 billion Suns | a hole that does not turn: 2 G M / c². TON 618: the newer estimate; an older one is 66 billion ([list](https://en.wikipedia.org/wiki/List_of_most_massive_black_holes), read there, not in the papers) |
| Paths of the planets | JPL elements, J2000; Neptune 30.07 AU | credits-world.md |
| Voyager 1 | 173.5 AU: one light day was reached on 18 November 2026, plus 0.3 AU for the weeks since | [NASA/JPL](https://www.jpl.nasa.gov/news/nasas-voyager-1-makes-history-reaching-one-light-day-from-earth/); direction: 35 degrees above the plane of the planets |
| Nearest stars | 23 entries, 22 systems (Proxima belongs to Alpha Centauri) | compared row by row with the [list of nearest stars](https://en.wikipedia.org/wiki/List_of_nearest_stars): places within 0.1 degrees, distances within 0.05 light years, none closer than 12 missing. Struve 2398 could not be read there directly (a summary gave 281.19 degrees; 280.69 is kept, the place of HD 173739) |
| Omega Centauri | 75 light years (its clear part); 450 across with its thin edge | [NASA](https://www.nasa.gov/feature/goddard/caldwell-80). Half of its light inside 24 light years |
| Milky Way | 50,000 light years | the usual figure; newer counts find thin disc stars about twice as far |
| Local Group | 4.7 million light years: the Milky Way and 27 others fit | McConnachie 2012, [1204.1562](https://arxiv.org/abs/1204.1562), tables 1 and 2: every place and distance compared, all agree. Widths of the small ones are rough. NGC 3109, Sextans A and B stand at the border and are left out |
| Web of galaxies | a ball cut from a cube 500 million light years wide | `makeWeb` of the Big Bang show |
| All that can be seen | 46.2 billion light years | `makeCosmos`, the measured recipe (tests compare the two) |

## Made up, and said on the screen or in "Where the numbers come from"
- That the things stand in a row. Their light: planets and the Moon are lit from the upper left.
- The dark spot of a hole is 2.6 times as wide as the hole. Holes are lined up by the width of the spot; the width told is that of the hole.
- The points for the nearest stars are a million times too wide. The Local Group: glows keep a few pixels, so the small galaxies look larger than they are.
- All that can be seen: every point stands for a great many galaxies; colours follow the time the light left (gold: old galaxies near us; blue: young ones; violet: the first; then the dark time; the rim: first light).
