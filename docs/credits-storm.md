# A storm from the Sun: sources, checks, what is left out

Code: `src/physics/storm.ts` (numbers, words), `src/shows/storm.ts` (picture). Tests: `tests/storm.test.mjs`. No outside code was copied.

## Formulas
| What | Formula | Source |
|---|---|---|
| The way to Earth | dv/dt = −γ (v − w) abs(v − w) from 20 solar radii on, w = 450 km/s, γ = 0.2 to 0.1 × 10⁻⁷ per km (less for the fastest) | Vršnak and others 2013, drag-based model. Its range for γ is 0.1 to 1 (or 2) × 10⁻⁷. Which γ belongs to which speed is our choice |
| Where the shield ends | r0 = (10.22 + 1.29 tanh(0.184 (Bz + 8.14))) p^(−1/6.6), α = (0.58 − 0.007 Bz)(1 + 0.024 ln p), r = r0 (2 / (1 + cos θ))^α | [Shue and others 1998](https://ui.adsabs.harvard.edu/abs/1998JGR...10317691S), fitted for −18 < Bz < 15 nT and 0.5 < p < 8.5 nPa. Bz is held at −18 for the opening angle beyond that |
| Strength of the storm | dDst*/dt = Q − Dst*/τ, Q = −4.4 (VBs − 0.49), τ = 2.40 exp(9.74 / (4.69 + VBs)) h, Dst = Dst* + 7.26 √p − 11 | O'Brien and McPherron 2000, doi 10.1029/1998JA000437 (constants read in later papers that quote it); drawn mostly from storms weaker than −200 nT, and the page says when it goes beyond |
| How far down the lights come | Dst ≈ 60 − 3400 cos⁶ Λ | [Yokoyama and others 1998](https://opac.geologie.ac.at/ais312/dokumente/copernicus.org/angeo-16-566-1998.pdf); few of its points lie beyond −300 nT. Above −90 nT it is blended into 66°, the usual place on calm nights |
| Seen from a city | angle above the horizon of light 400 km (red) or 110 km (green) up, on a round Earth without bent light | geometry; at least 4° (green) or 5° (red) is asked for, red only below −100 nT (our choice), the Sun at least 12° below the horizon |
| Magnetic latitude of the cities | corrected latitude, AACGM-v2, May 2024: Delhi 24.9 (uncertain so near the equator), Tokyo 29.8, London 47.7, New York 49.1, Sydney −43.7, Tromsø 67.2, Havana 33.7 | worked out with the AACGM-v2 library, for light 110 km up. The picture uses the straight axis (80.8° N, 72.8° W, IGRF-14); the ring is shifted so that it is right at the chosen city |
| Names for the strength | −30, −50, −100, −200, −350 nT | Loewe and Prölss 1997; "largest since 1957" is our own name (May 2024 is sixth) |

## The cloud at Earth
Front region 0.08 AU, cloud 0.25 AU deep, slowing by 22% from front to back, 6 atoms per cm³ in the cloud, usual wind 5 per cm³ at 450 km/s. The gas behind the shock
is squeezed up to 4 times. These are usual values, not those of one storm. In the cloud the field points steadily one way, or turns once.

## Checked against real storms
| Storm | Settings | Comes out | Known |
|---|---|---|---|
| May 2024 | 1350 km/s, 50 nT | 44 h, −397 nT | about −410 nT ([−406 and −412 are both given](https://www.wikiwand.com/en/May_2024_solar_storms)); red light at Hanle, Ladakh; about 43 h for the cloud matched to the arrival, one of at least four ([Hayakawa and others 2024](https://arxiv.org/abs/2407.07665)) |
| 1859 | 3700 km/s, 72 nT | 17.8 h, −912 nT | 17.6 h; −964 (855 to 1087) or −866 (768 to 977) nT, [Love and others 2024](https://pubs.usgs.gov/publication/70257808) |
| March 1989 | 1050 km/s, 88 nT | −595 nT, lights to 40.5° | [−589 nT](https://en.wikipedia.org/wiki/March_1989_geomagnetic_storm), 40.6°. The cloud was not measured: speed and field are chosen to fit |
| July 2012 (missed) | 3000 km/s, 104 nT | 21 h, −1187 nT | 19 h to the probe; Baker and others 2013: about −500 nT, at worst −1182; start at 2500 ± 500 km/s; 109 nT and 2246 km/s at the probe ([Liu and others 2014](https://arxiv.org/abs/1405.6088)), where the rule for the way gives only 1355 km/s. The field here is chosen so that the worst case comes out |
| A usual cloud | 500 km/s, 12 nT, turning | −73 nT | clouds that reached Earth in 1996 to 2009 averaged −76 nT ([Richardson and Cane](https://ui.adsabs.harvard.edu/abs/2010AGUFMSH43C..08R)) |
**Speed and field of the first three were chosen so that the storm fits**; this is no test of the rules, and the page says so.

## Made up or left out
- Made up: the look of the cloud, the curtains, the detail of the field lines (a dipole pressed into the boundary above and drawn out into a tail), the pace of the gas and of the particles,
  how quickly the lights spread (0.3 h) and draw back (4 h) once the field turns.
- Drawn brighter than they are: field lines, boundary and gas cannot be seen at all; the lights are far fainter than the day side.
- Earth's axis is that of late December. The chosen city has midnight at the strongest hour, so the time of day in the real storms is not kept.
- The boundary keeps its shape when Earth's magnetic axis swings with the day. In truth the field lines at the poles lean along.
- Yokoyama's edge is that of the electron rain near midnight. Faint red light was reported far closer to the equator: 29.8° in May 2024, 30.8° in 1859 ([Hayakawa 2018](https://arxiv.org/abs/1811.02786)). The page says so.
- Power grids fail from fast local changes, not from this number; the line appears at −100 nT in storms beyond −200 nT (our choice).
- Left out: several clouds in a row (May 2024 was that), the bow shock as a surface, single bright bursts, weather.
