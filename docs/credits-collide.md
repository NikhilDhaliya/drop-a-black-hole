# Galaxies that meet: sources, choices, errors

Code: `src/physics/collide.ts`, written for this project from the papers below. No code was copied. (Sawala et al. publish theirs under GPL-3.0; it was not opened.)
Tests: `tests/collide.test.mjs`, 16 tests, about 10 seconds.

## What is measured
| What | Value | Source |
|---|---|---|
| Andromeda: distance, speed towards us | modulus 24.407 +- 0.032 (761 kpc), -301 +- 1 km/s seen from the Sun | Sawala et al. 2025, table 1, [2408.00064](https://arxiv.org/abs/2408.00064) |
| M33 | 24.67 +- 0.07, -179.2 +- 1.8 km/s | same |
| Large Magellanic Cloud (LMC) | 18.477 +- 0.026, 262.2 +- 3.4 km/s, sideways 1910 +- 20 and 229 +- 47 micro-arcseconds a year | same; Kallivayalil et al. 2013, [1301.0832](https://arxiv.org/abs/1301.0832) |
| Total masses (M200), 1e12 Suns | Milky Way 1.0 +- 0.2, Andromeda 1.3 +- 0.4, M33 0.3 +- 0.1, LMC 0.15 +- 0.05 | Sawala et al. 2025 |
| Sun: 8.122 kpc from the middle, moving (12.9, 245.6, 7.78) km/s | | same; 25 +- 5 pc above the plane: Bland-Hawthorn & Gerhard 2016, [1602.07702](https://arxiv.org/abs/1602.07702) |
| Andromeda sideways, **default** | 36.57 +- 2.15, -24.93 +- 2.29 micro-arcseconds a year: 19.4 +- 7.8 km/s. Here 15 km/s for the central values | Wu, Huang & Zhang, December 2026, Gaia DR4, [2612.10982](https://arxiv.org/abs/2612.10982). A preprint, two weeks old |
| the same data, another team | 19 (+2 -7), -68 (+5 -17): about 183 km/s | Gaia Collaboration, December 2026, [2612.04025](https://arxiv.org/abs/2612.04025). They ask for caution; Wu et al. say stars of our own galaxy got into the sample |
| older ones to choose from | Gaia EDR3 as in Sawala; Gaia DR3; Hubble | [2408.00064](https://arxiv.org/abs/2408.00064), [2603.22863](https://arxiv.org/abs/2603.22863), van der Marel et al. 2012 [1205.6864](https://arxiv.org/abs/1205.6864) |
| How the discs lie | Andromeda tilt 77.5, position angle 37.5 degrees, north-west side near; M33 54, 23, west side near; both ways of turning seen by Gaia | [2612.10982](https://arxiv.org/abs/2612.10982), [1205.6864](https://arxiv.org/abs/1205.6864). LMC 34 +- 7 degrees, clockwise: van der Marel & Kallivayalil 2014, [1305.4641](https://arxiv.org/abs/1305.4641) |
| Turning speeds | Milky Way 229 km/s at the Sun, falling 1.7 km/s each kpc: Eilers et al. 2019 [1810.09466](https://arxiv.org/abs/1810.09466). Andromeda 226 at 25 kpc: Corbelli et al. 2010 [0912.4133](https://arxiv.org/abs/0912.4133). M33 100 at 4 kpc, 120 to 130 farther out: Corbelli et al. 2014 [1409.2665](https://arxiv.org/abs/1409.2665). LMC 91.7 +- 18.8 at 8.7 kpc: 1305.4641 | |
| Stars and gas, 1e10 Suns | Milky Way 5.43 +- 0.57 in stars, 0.92 of it bulge, and 1.2 gas: McMillan 2017 [1608.00971](https://arxiv.org/abs/1608.00971). Andromeda 10 to 15, 30% bulge: Tamm et al. 2012 [1208.5712](https://arxiv.org/abs/1208.5712). M33 0.48 +- 0.06 and 0.24 gas: 1409.2665. LMC 0.32: 1305.4641 | |
| Random speeds of stars at the Sun | 35 +- 5 km/s across, thickness 300 pc: 1602.07702. Young stars 9 km/s (measured in the LMC, quoted in 1305.4641) | |
| Black holes | 4.30e6 Suns: GRAVITY 2022 [2112.07478](https://arxiv.org/abs/2112.07478). Andromeda 1.4e8 (1.1 to 2.3): Bender et al. 2005 [astro-ph/0509839](https://arxiv.org/abs/astro-ph/0509839) | |
| Stars near us | 0.13 for each cubic parsec up to one Sun of mass: Chabrier 2003 [astro-ph/0304382](https://arxiv.org/abs/astro-ph/0304382), table 4 | |
| Andromeda is six full Moons wide | | [NASA](https://science.nasa.gov/missions/hubble/nasas-hubble-traces-hidden-history-of-andromeda-galaxy/) |

## The model
- **Halos**: Hernquist spheres with the same density in the middle and the same mass inside r200 as the usual NFW halo (as van der Marel et al. 2012, [1205.6865](https://arxiv.org/abs/1205.6865)).
  Their size is set so that the disc turns at the measured speed; so the mass dial changes the outside, not the measured inside. The whole halo is 30 to 50% heavier than M200.
- **Discs**: one Miyamoto-Nagai disc of 1.1 scale lengths: within 13% in speed of a thin exponential disc. **Bulges**: Hernquist, made flat inside 0.26 kpc.
- **Friction**: Chandrasekhar's formula with halo and visible matter, both ways, momentum kept. **Tearing**: the bigger galaxy strips and gains halo. Seven constants (`FRICTION`) were
  fitted to the simulations in the next table (one law for all; also tuned on them, so this is a fit, not a prediction).
- **Merging**: two galaxies count as one when their centres stay within 5 kpc. Halos and discs of similar galaxies swell while they merge, by energy balance (M1^2/a1 + M2^2/a2 = M^2/a).
- **Stars**: test stars, as in Toomre & Toomre 1972. Leapfrog, steps of 1 to 8 million years. 35% of the disc stars are "young and gas": calm and thin. That share is our choice.
  A disc left alone keeps its light profile to 5% and its thickness to 12% for 3 billion years.

## How well it does against full simulations
| Published run | Published | Here |
|---|---|---|
| van der Marel 2012, main run: first pass | 3.97 billion years, 35 kpc | 4.00, 40 |
| farthest after it | 4.79, 172 kpc | 4.85, 174 |
| second time farthest | 6.01, 40 kpc | 5.95, 52 |
| merged | 6.29 | 6.39 |
| M33 passes Andromeda, goes out to | 80, 219 kpc | 77, 228 kpc |
| direct hit | 3.86, 3.2 kpc | 3.89, 1 kpc |
| packed halos: farthest, merged | 123 kpc, 5.5 | 115 kpc, 5.3 |
| Boylan-Kolchin 2008 [0707.2960](https://arxiv.org/abs/0707.2960), 18 small galaxies sinking | 3.5 to 12.5 | 14% too fast on average, 31% at worst (heavy ones on round orbits) |
| Wu et al. 2026 run (Gaia DR3 values, read off their figure) | pass 5.0, farthest 105 kpc, merged 6.05 | 4.85, 126 kpc, 6.50 |
| LMC falls in: Cautun et al. 2019 [1809.09116](https://arxiv.org/abs/1809.09116) | 2.4 (+1.2 -0.8). Sawala: 1.3 | 2.4 |

## How likely is a merger within 10 billion years
| Measurement | Paper | Their recipe, written anew (1,000 runs) | Our galaxies (1,000 runs) |
|---|---|---|---|
| Sawala 2025, only the two | 44% | 45.6 +- 1.6 | |
| with M33 | 63% | 67.9 +- 1.5 | |
| with the LMC | 37% | 37.2 +- 1.5 | |
| all four | 54%, typically 7.6 | 55.3 +- 1.6, 7.7 | 39 +- 1.5, 8.3 |
| Gaia DR3 | 90%, 6.5 | 93.4 +- 0.8, 6.5 | 89 +- 1, 6.8 |
| Gaia DR4, Wu | 94.3%, 5.1 | 97.3 +- 0.5, 5.0 | 95 +- 1, 6.4 |
| Gaia DR4, Gaia team | none given | | 0 of 500 |
| Hubble 2012 | "will merge", 5.9 | | 66 +- 1.5, 7.3 |

M33 case: 3 sigma higher than the paper; not explained. "Merged" in the papers means closer than 20 kpc, so they are earlier. **It is not settled**: from the newest data one team gets nearly certain, the other (by our runs) no
merger. By the dial `sideways`: 15 km/s merges in 6.2 billion years, 60 in 9.2, 76 in 12.4, 90 and more not within 14.

## Where the Sun ends up
Stars within 10% of the Sun's distance and speed, as in van der Marel et al. Their main run at 10 billion years: 85% farther out than today, 10% beyond 50 kpc, 0.1% beyond 100.
Here, same galaxies: 87%, 25%, 4%. **We throw stars too far**, partly because M33 falls in sooner here. Default case: 87% farther out, 13% beyond 50 kpc, half beyond 24 kpc.
Cox & Loeb 2008 [0705.1170](https://arxiv.org/abs/0705.1170): 68% beyond 20 kpc in the end. How often a star comes near M33 (`nearM33`) is not reliable for the same reason.

## The famous pairs
- **Whirlpool**: start of Tress et al. 2020 [1909.10520](https://arxiv.org/abs/1909.10520), after Dobbs et al. 2010 [0912.1201](https://arxiv.org/abs/0912.1201); friction set to 0.3 of ours. Today the companion
  is 7.9 kpc from the middle on the sky, seen are about 11 (at 8.58 Mpc: McQuinn et al. 2016 [1606.04120](https://arxiv.org/abs/1606.04120)), and north of it as seen. Other papers prefer two or more passes.
- **Antennae**: Karl et al. 2010 [1003.0685](https://arxiv.org/abs/1003.0685). Friction 1.35 of ours, set so that the two passes are 0.63 billion years apart (theirs 0.60). Second pass 40, merger 69 million years from
  today on either side (theirs 40, 50). The place of Earth is not worked out: the orbit lies in x-y, and `view` is null.
- **Cartwheel**: Renaud et al. 2018 [1709.02826](https://arxiv.org/abs/1709.02826), friction 0.3 of ours so that the visitor escapes as in their run. Ring: 107 km/s outwards (theirs 120), 21 kpc radius 150 million years after
  the hit (seen: 22, Mayya et al. 2023 [2311.06583](https://arxiv.org/abs/2311.06583)). Measured speed of the ring is only 53 +- 9 km/s (Higdon 1996), which would make it 250 to 400 million years old: the age is not known well.

## Checked with a second program
The Milky Way and Andromeda alone, from today, as 16,000 points that all pull on each other (halos live, not stiff; discs as round lumps; every pull summed directly, softened by 2 kpc). First pass after 3.68 billion years
at 14.0 kpc (this module: 3.71 at 13.9), farthest again 4.35 at 133 kpc (4.23 at 116), second pass 5.16 (4.83), below 20 kpc for good from about 5.5 (merged at 5.25). So the first pass is right, and here we merge about 0.3 to 0.5
billion years too EARLY; against the runs of others it was up to 0.5 too late.

## Rough numbers
- **Stars that touch**: pairs = (stars 1 x stars 2) / (2 pi (R1 + R2)^2) x area of two stars, for discs going straight through each other at 600 km/s: 0.3 (stars of 0.3 Suns) to 4 (all like the Sun) among 640 billion.
  A tilted or distant pass gives fewer. Mean mass 0.3 Suns is our rounding.
- **Black holes**: 17 million years after the galaxies (Schiavi et al. 2020 [2102.10938](https://arxiv.org/abs/2102.10938), upper limit in their run) to 2.6 billion (bare black hole sinking from 1 kpc by friction). Nobody knows better.

## Left out, and how much it matters
- Stars do not pull on each other: no bars, weaker arms and rings, no swelling by their own pull. Gas, new stars and explosions are missing.
- Halos are round and stiff, and the axes of the discs stay fixed. Real ones bend and tilt.
- Other galaxies near us (Small Magellanic Cloud, M32) and the growth of space: small inside this group.
- Without dark matter: Newton's gravity with stars and gas only. Theories that change gravity instead are not shown. What dark matter is made of is not known.
- Times in the far future: friction and shape errors above give about 0.5 billion years; the uncertain masses and sideways speed give much more.
