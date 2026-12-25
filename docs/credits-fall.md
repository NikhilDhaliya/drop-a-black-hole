# Falling into a black hole: sources, checks, what is left out

Code: `src/physics/fall.ts`, tests: `tests/fall.test.mjs`. Written from the equations. The method for the elliptic integral (Carlson) follows this
project's own `src/scene/hole.ts`. No outside code was copied.

Everything is exact general relativity for a hole that does not turn (Schwarzschild 1916) and a small thing that falls from rest. Distances in edge radii.

## Numbers used
| What | Value | Error | Source |
|---|---|---|---|
| Speed of light, Planck's constant | 299,792,458 m/s; 6.62607015e-34 J s | exact | SI |
| G x mass of the Sun | 1.3271244e20 m^3/s^2 | nominal, exact by definition | IAU 2015 resolution B3, [arXiv 1510.07674](https://arxiv.org/abs/1510.07674) |
| Radius of the Sun | 695,700 km | nominal | the same |
| Earth: G m, mean radius | 398,600.435507 km^3/s^2; 6371.0084 km | radius 0.0001 km | [JPL constants, DE440](https://ssd.jpl.nasa.gov/astro_par.html), [JPL planets](https://ssd.jpl.nasa.gov/planets/phys_par.html) |
| Moon: G m, mean radius | 4902.800118 km^3/s^2; 1737.4 km | 0.001; 0.1 km | JPL as above, [JPL moons](https://ssd.jpl.nasa.gov/sats/phys_par/) |
| A person | 1.76 m, 73 kg | a choice | reference man of ICRP Publication 89 (2002); values read in papers that quote it, not in the report itself |
| What a human spine holds when pulled | 4160 N with all neck muscles tight, 1800 N without | people differ; no value found for the waist | Van Ee, Nightingale and others 2000, [SAE 2000-01-SC07](https://saemobilus.sae.org/content/2000-01-SC07), abstract. Measured on necks, used here for the whole spine |
| Ordinary steel (ASTM A36) | breaks at 400 to 550 MPa; 7850 kg/m^3 | the low end is used | the standard's limits and the density of Eurocode 3, both read in tables that quote them, not in the standards |
| Red end of what an eye sees | 700 nm | soft edge | [NASA](https://science.nasa.gov/ems/09_visiblelight/) |
| Hole of M87 | 6.5 +- 0.7 billion Suns | | Event Horizon Telescope 2019, paper I, ApJL 875, L1 |
| Hole of the Milky Way | 4.30 million Suns | 0.25% | GRAVITY 2022, [arXiv 2112.07478](https://arxiv.org/abs/2112.07478) |

A hole with an edge of 1 cm radius weighs 6.73e24 kg, 1.13 Earths.

## Equations
- Path and clocks: a cycloid, r = R cos^2(h), own time = sqrt(R^3 / r_s) / c x (h + sin h cos h). Misner, Thorne and Wheeler, *Gravitation*, 31.3 (from the
  known textbook form, derived again here; the book itself was not opened). Far clocks from the same, with light travel added or taken away.
- Pull that stretches: 2 G M / r^3 per metre, half of it as squeezing from the sides, the same for every speed of a straight fall. Mummery 2023,
  [arXiv 2312.00557](https://arxiv.org/abs/2312.00557), eq. 55 with k = 0; Taylor, Wheeler and Bertschinger, [*Exploring Black Holes*, chapter 7](https://www.eftaylor.com/exploringblackholes/), eq. 74.
- Light: (du/dp)^2 = 1/b^2 - u^2 + u^3. Directions and colours for the falling eye from its own rest frame; one closed formula for falling, hanging still, outside and inside:
  tan(half-width / 2) = (r / 2.598) (1 - (1 - 1.5/r) sqrt(1 + 3/r)) / (E + v), with E^2 - v^2 = 1 - 1/r.
- Fading: colour grows e times redder in 2 r_s/c, a small lamp's direct light e times weaker in r_s/2c, the last light that circled the hole in 2.598 r_s/c. Ames and
  Thorne 1968 (not opened), as told and computed again in Yoshino, Takahashi and Nakao 2019, [arXiv 1908.04223](https://arxiv.org/abs/1908.04223).

## Where things tear
- **Person, ship:** a rod is pulled hardest in the middle, (pull per metre) x mass x length / 8. It breaks where that is more than it holds. Because the pull goes with 1/r^3, a wrong strength
  matters little: 10 times stronger is only 2.15 times closer in. The file gives a range for each. The ship is a solid bar, the best case.
- **Moon, Earth, Sun:** where the hole pulls a stone off the near side: M / (d - R)^2 - M / d^2 = m / R^2. For a heavy hole d = 1.26 R (M/m)^(1/3). Fluid bodies start to lose matter further out,
  at 1.69 R (M/m)^(1/3) (Sridhar and Tremaine 1992, read in Richardson and others 1998, Icarus 134, 47, eq. 3). The dense middle of the Sun holds until about 0.4 to 0.54 R (M/m)^(1/3)
  (Ryu and others 2020, [arXiv 2001.03502](https://arxiv.org/abs/2001.03502); Guillochon and Ramirez-Ruiz 2013, [arXiv 1206.2350](https://arxiv.org/abs/1206.2350)). Those numbers are for stars that swing by, not for a straight fall.
- **Mass above which it happens only inside:** person 6,300 Suns, 100 m ship 16,000, Earth 82 million, Moon 105 million, Sun 162 million. For a person that is weaker (1800 N) it is 9,600, for one 10 times stronger 2,000.
  For a Sun that swings by instead of falling straight, Mummery's eq. 70 gives 90 million.
- A hole lighter than half the thing does not tear it from outside; the file says so and stops there.
- After tearing, every bit falls by itself, from rest against the middle. Real pieces hold on to each other for a while, so this is the longest the thread can be.

## Checked against published values
| What | Published | Here |
|---|---|---|
| Billion-Sun hole, time left at 5000, 500, 41, 7, 3 M and M/7 ([EBH] chapter 12) | 26 years, 300 days, 1 week, 12 h, 3.3 h, 2 min | 26 years, 300 days, 7.06 days, 11.9 h, 3.35 h, 2.09 min |
| Edge to centre from far away; the most possible | 4/3 M; pi M (Lewis and Kwan 2007, [arXiv 0705.1029](https://arxiv.org/abs/0705.1029)) | the same to 1e-6 and 1e-3 |
| From the first pain (1 g at head and feet) to the end, 2 m tall ([EBH] 7.9) | 2/9 s for every mass | 0.200 s for 1.76 m, for every mass |
| Dark disc at the edge, falling from far away: Riazuelo 2015, [arXiv 1511.06025](https://arxiv.org/abs/1511.06025), eqs. 61 to 63 | 84.2 degrees wide, light at the rim 31/8 times the frequency | 84.2, 3.875 |
| Falling from any height: Chang and Zhu 2020, [arXiv 1911.02190](https://arxiv.org/abs/1911.02190), eq. 40; Schneider and Perlick 2018, [arXiv 1802.04901](https://arxiv.org/abs/1802.04901), eq. 34 | formulas; half the sky at the centre | the same to 1e-7 |
| Hanging still: Synge 1966 (as quoted in the two papers above) | sin a = 2.598 sqrt(1 - 1/r) / r | the same to 1e-7 |
| Half-widths at 50, 5, 2.13, 0.25 M ([EBH] figure 8), falling / hanging | 5, 27, 41, 70 / 6, 54, 143 | 4.8, 27.0, 41.0, 70.3 / 5.8, 53.6, 142.9 |
| All light of the sky at 2.13 M ([EBH]) | "ten times" the normal night sky | 8.8 times |
| Where the edge is seen from the side: Chael, Johnson and Lupsasca 2021, [arXiv 2106.00683](https://arxiv.org/abs/2106.00683), eq. 31 | 1.414 r_s (their approximation) | 1.424 r_s |

Two places where [EBH] does not fit: at 41 M its text says the dark patch is 22 degrees wide. Its own figure (2 x 5 degrees at 50 M) and every formula above give 11 degrees across; 22 looks like a slip. And at
M/7 it says the ring glows "1000 times brighter" than the night sky; ours is 2,400 for all frequencies together. The book does not say how it counted.

Against step by step integration in other coordinates (ingoing Eddington-Finkelstein), which knows none of the formulas: 80 rays seen by falling and hovering eyes at r from 0.05 to 20, direction on the far sky
to 2e-5 radians, colour to 1e-9, and rays inside the dark disc never get out; clocks to 1e-6; light sent to watchers at 20, 90 and 160 degrees, arrival to 0.002 r_s/c, colour and place to 1e-5, brightness to 1e-3; the
stretched shape to 1e-4, for holes up to 10 billion Suns (an earlier version lost its digits above about a billion); the time of the last light to 0.3 r_s/c.
The table for the shader is within 0.00012 radians of the exact sky, everywhere up to one full turn round the hole.

## What is left out, and how much it matters
- **Turning.** Real holes are expected to turn. A fast one has an edge up to half as wide, a dark disc that is a little squashed and shifted, and a different inside. Nothing here covers that.
- **The thing's own weight.** It must be light against the hole. For Earth and a 1 cm hole (1.13 Earths) this fails: both would move. `limits` says so in words. Falling things also send out
  gravitational waves; the energy is 0.01 m^2/M c^2 (Davis, Ruffini, Press and Price 1971, PRL 27, 1466, as quoted in [gr-qc/0202019](https://arxiv.org/abs/gr-qc/0202019)), so nothing for a small thing.
- **Size against distance.** The pull is taken as even along the thing. The error is about 1.5 x half its length / distance: nothing for a person, up to tens of per cent for the Sun near a hole of a few Suns.
- **Gas, magnetism, radiation** near the hole: none here. Round a real feeding hole they would kill long before the pull does.
- **The watcher** is infinitely far away. At 100 edge radii all the watcher's times would be 0.5% shorter.
- **Direct light only.** `watch` gives the brightest picture of the falling thing. Light that went round the hole makes fainter ones; only its last moment is worked out (`last`).
- "Metres above the edge" is the difference in r (size of the circle round the hole / 2 pi), not what a tape measure would show.
- **The sky** is taken as infinitely far and unchanging. No light from the star that once made the hole, which is red-shifted to nothing.

## How sure
- **Measured:** light bends at the Sun (eclipse of 1919: Dyson, Eddington and Davidson 1920) and leaves a dark middle in M87* (ring 42 +- 3 millionths of an arc second, Event Horizon Telescope 2019) and in Sagittarius A* (51.8 +- 2.3,
  [arXiv 2311.08680](https://arxiv.org/abs/2311.08680)); light of a star reddens near Sagittarius A* (0.90 +- 0.09 +- 0.15 of Einstein's value, GRAVITY 2018, [arXiv 1807.09409](https://arxiv.org/abs/1807.09409)); stars are torn apart (56 cases in Gezari 2021,
  [arXiv 2104.14580](https://arxiv.org/abs/2104.14580)).
- **Predicted:** the slowing and fading of one falling thing at the edge, passing the edge without noticing, everything seen inside. Some physicists argue for a violent edge (the "firewall", Almheiri and others 2013, see [arXiv 1409.0474](https://arxiv.org/abs/1409.0474)); nothing has been seen of it.
- **Not known:** the centre, and the deep inside of a turning hole (Hamilton and Avelino 2010, [arXiv 0811.1926](https://arxiv.org/abs/0811.1926)).

[EBH]: Taylor, Wheeler and Bertschinger, *Exploring Black Holes*, second edition, drafts of chapters 7 (2020) and 12 (2019), [eftaylor.com](https://www.eftaylor.com/exploringblackholes/). M = half an edge radius.
