# A star torn apart by a black hole: sources, checks, limits

Code: `src/physics/shred.ts`, written for this project from the papers below. No code was copied. Checks: `tests/shred.test.mjs`.
GRR = Guillochon & Ramirez-Ruiz 2013. Ryu = Ryu, Krolik, Piran & Noble 2020, papers I to IV. n = polytropic index (how strongly the gas is packed to the middle).

## Where the numbers and methods come from
| What | Source | Value and error |
|---|---|---|
| Orbits near the hole | Schwarzschild's metric; exact free fall in the far observer's time. Same method (exact pull of the hole, the star's own gravity as Newton's) in Tejeda et al. 2017, [1701.00303](https://arxiv.org/abs/1701.00303), and Tejeda & Rosswog 2013, [1303.4068](https://arxiv.org/abs/1303.4068) | Innermost circle 6 GM/c2, capture of a fall from far away at angular momentum 4 GM/c (closest point 4 GM/c2). Not an approximate "pseudo-Newtonian" pull |
| Closed form of those orbits | Darwin 1959, Proc. R. Soc. A 249, 180 (the parameters p, e and chi). Our own series and tables for the time | Differs from step-by-step integration by 0.001% to 0.1% for this debris, up to 4% after a full orbit that passes at 5 GM/c2 |
| Tidal radius | R (M/m)^(1/3): Ryu I, [2001.03501](https://arxiv.org/abs/2001.03501) | 47.5 GM/c2 for the Sun and a million Suns |
| Size, light and temperature of the star | `star.ts` (Hurley, Pols & Tout 2000), star two fifths through its main life, 8 billion years at most | see credits-star.md |
| Inner structure | Lane-Emden polytropes. n = 1.5 up to 0.3 Suns, 3 from 1 Sun on; between them set to the centre densities in Law-Smith et al. 2020, table 1, [2007.10996](https://arxiv.org/abs/2007.10996) | Centre / mean density 6.0 and 54.2 |
| Gas | Smoothed particles: Springel & Hernquist 2002, [astro-ph/0111016](https://arxiv.org/abs/astro-ph/0111016) (entropy form); Monaghan 1997 and Balsara 1995 (viscosity); Barnes & Hut 1986 (gravity by a tree) | 3,000 particles, gas with ratio of heats 5/3 |
| Depth where nothing survives | 0.5 (centre / mean density)^(1/3): Law-Smith et al. 2020. Growth near heavy holes: Ryu IV, table 2, [2001.03504](https://arxiv.org/abs/2001.03504) | 0.9 (n 1.5) and 1.9 (n 3) for light holes. Beyond 50 million Suns nobody has computed it: `limits()` carries the trend on |
| Share torn off, peak rate, peak time | GRR, [1206.2350](https://arxiv.org/abs/1206.2350) version 3, fits A to D in the appendix | used in `forecast()` and as the main check |
| Spread of energies | Stone, Sari & Loeb 2013, [1210.3374](https://arxiv.org/abs/1210.3374); Ryu I, fits for star and hole mass | 0.67 to 1.8 G M R / rt^2, 90% of the gas |
| Return of the gas | Kepler's third law on the computed energies. t^(-5/3): Rees 1988, Phinney 1989; t^(-9/4) when a core survives: Coughlin & Nixon 2019, [1907.03034](https://arxiv.org/abs/1907.03034) | From 12 times the peak time on, the curve is continued with these powers, not computed |
| Swallowed whole | Hills 1975; Kesden 2012, [1109.6329](https://arxiv.org/abs/1109.6329) | 110 million Suns for the Sun without spin, up to about 700 million with the fastest spin |
| Where returning gas meets the incoming stream | Half a turn after the closest point, with the extra turning of the orbit: Dai, McKinney & Miller 2015, [1507.04333](https://arxiv.org/abs/1507.04333) | |
| Delay in the disc | Mockler, Guillochon & Ramirez-Ruiz 2019, [1801.08221](https://arxiv.org/abs/1801.08221); thick disc of Shakura & Sunyaev 1973 with alpha 0.1, H/R 0.3 | Assumed; uncertain by 10 times or more |
| Escaping gas cooling | Kasen & Ramirez-Ruiz 2010, [0911.5358](https://arxiv.org/abs/0911.5358) | 10,000 K while hydrogen joins up again, about 5,000 K and clear after about a week |
| Light per mass | Low 0.04%, likely 1%, high 5.7% of the rest energy. Real flares: 0.04% to 8%, Mockler & Ramirez-Ruiz 2021, [2007.12198](https://arxiv.org/abs/2007.12198). 5.7% is the energy given up down to the innermost circle | See "not known" |
| Colour of real flares | Hammerstein et al. 2023, [2203.01461](https://arxiv.org/abs/2203.01461) | 12,600 to 36,300 K at the peak, 30 events |
| Number of flares known | TDECat, Langis et al. 2026, [2506.05476](https://arxiv.org/abs/2506.05476) | 134 up to the end of 2024 |
| Constants | IAU 2015 nominal Sun, CODATA 2018 | |

**AT2019qiz**: Nicholl et al. 2020, [2006.02454](https://arxiv.org/abs/2006.02454). Distance 65.6 Mpc; peak 3.6e43 erg/s; pass 30.6 days before the peak; 20,000 then 15,000 K; 1.0e50 erg in all;
fades as t^-2.54. Fit: hole 10^5.89 (+0.05 -0.06) Suns, star 0.97 +- 0.04 Suns, depth 0.86 +- 0.03; the hole from the stars around it 10^5.75 to 10^6.52, each +- 0.4.
**ASASSN-14li**: Holoien et al. 2016, [1507.01598](https://arxiv.org/abs/1507.01598) (90.3 Mpc, about 1e44 erg/s, 35,000 K, 7e50 erg in 6 months); Miller et al. 2015,
[1510.06348](https://arxiv.org/abs/1510.06348) (X-rays, 50 eV); Alexander et al. 2016, [1510.01226](https://arxiv.org/abs/1510.01226) (radio); Wevers et al. 2017,
[1706.08965](https://arxiv.org/abs/1706.08965) (hole 10^6.23 +- 0.4 Suns). Star and depth: fit in Mockler et al. 2019, which gives a hole of 9 (+2 -3) million Suns; we use the hole measured from the stars.

## Our own runs beside published ones
3,000 particles, a million Suns, the Sun's mass and size, Newton's gravity as in GRR. Theirs in brackets.

| n | depth | share torn off | peak, days | peak, Suns a year |
|---|---|---|---|---|
| 1.5 | 0.6 | 0.07 (0.05) | 54 (73) | 0.08 (0.11) |
| 1.5 | 0.7 | 0.24 (0.24) | 60 (63) | 0.53 (0.51) |
| 1.5 | 0.8 | 0.54 (0.53) | 60 (60) | 0.95 (0.92) |
| 1.5 | 1.0 | 1 (1) | 60 (59) | 1.40 (1.33) |
| 1.5 | 1.5 | 1 (1) | 51 (62) | 1.36 (1.27) |
| 3 | 1.0 | 0.07 (0.08) | 34 (39) | 0.37 (0.37) |
| 3 | 1.3 | 0.31 (0.31) | 27 (31) | 1.59 (1.42) |
| 3 | 1.6 | 0.65 (0.65) | 23 (29) | 2.84 (2.42) |
| 3 | 1.8 | 1 (0.89) | 23 (28) | 3.16 (2.83) |
| 3 | 2.5 | 1 (1) | 21 (29) | 3.41 (2.99) |
| 3 | 3.5 | 1 (1) | 16 (33) | 3.12 (2.20) |

With relativity, depth from which nothing is left, ours (Ryu IV, real stars instead of polytropes): 0.3 Suns at 1e6: 0.8 (0.80), at 1e7: 0.6 to 0.66 (0.51); 1 Sun at 1e7: 1.1 to 1.3 (1.18), at 5e7: 0.8 (0.69).
The two disagree most in shallow passes near heavy holes. For 0.1 Suns at 1e7, depth 0.4, `limits()` and `forecast()` (Ryu's rule) say 89% is lost; our gas loses nothing.

**Checked with a second program**, written on its own for this (other particle code, every pull summed directly, 1,500 to 5,000 particles; near heavy holes with the tidal field of Marck 1983 instead of single orbits):

| hole, star, depth | second program | this module |
|---|---|---|
| Newton, n 3, 1e6 and 1 Sun, 1.2 | 21% lost, peak 31 days, 1.1 Suns a year | GRR's fit: 20% lost |
| Newton, n 3, 1e6 and 1 Sun, 2 | torn, first gas 12.7 days, peak 26.5 days, 2.9 Suns a year | with relativity: torn, 11.7 days, 23.5 days, 3.4 |
| relativity, 1e7 and 0.1 Suns, 0.4 | nothing lost | nothing lost (Ryu's rule: 89%) |
| relativity, 1e7 and 0.3 Suns, 0.51 | 6% lost | Ryu IV: nothing left |
| relativity, 1e7 and 0.3 Suns, 0.66 | 81% lost and still falling at the end of the run | torn |

So near heavy holes both our programs need a deeper pass than Ryu IV. Which one is right we do not know.
AT2019qiz: our peak comes 32 days after the pass (measured 31); with 1% of the mass turned into light it is 2.4 times brighter than measured, and the measured value lies inside our range.

## What the model leaves out, and how much that matters
- **Few particles.** Measured on three passes: four times as many change the share torn off by 0.02, the peak rate by 2 to 6%, the start and the peak time by up to 4%.
  Another random star changes the rate by 5% and the peak time by up to 11%. The first gas back is a handful of particles (we count from the first 0.4% on).
- **Very deep passes.** The star is pressed flatter than the particles can show, and false pushes widen the energies. That is why the dial ends at twice the depth that tears the star
  (`limits().most`). Near that end the peak comes up to twice too early and the rate is up to 40% too high. In truth depth hardly matters once the star is torn (GRR; Stone et al. 2013).
- **Polytropes for stars.** The Sun today has a denser middle than n = 3 (138 instead of 54 times its mean density, Law-Smith et al. 2020): it would hold on to about depth 2.6 instead of 1.9.
  For stars under about 0.5 Suns the error is 10 to 20% in depth.
- **Spin of the hole.** Left out. It moves the innermost circle between 1 and 9 GM/c2, tilts the returning stream so that it can miss itself for many turns, and raises the heaviest hole that gives a flare about 6 times.
- **Speeds** are those a watcher far away would work out. Someone beside the star would measure more: 5% more at a million Suns and depth 2, up to 40% more close to 4 GM/c2.
- **The star's own gravity after the pass.** Once the gas is stretched out it is left out. Real streams are held thinner and may clump. Ours are too thick far out. We have not measured what this does to the return rate.
- **The hole does not move**, and radiation pressure and magnetic fields are left out. Radiation pressure helps to hold up heavy stars, so results above about 10 Suns are rougher. We have not measured how much.
- **"Swallowed whole"** is only offered when the star is small beside the hole. For lighter holes a direct hit would tear the star and part of it would miss: not computed.

## Not known, by anyone
- **How the returning gas settles.** From days to tens of return times in different computer models: Bonnerot & Lu 2020, [1906.05865](https://arxiv.org/abs/1906.05865); Steinberg & Stone 2024, [2206.10641](https://arxiv.org/abs/2206.10641);
  Ryu et al. 2023, [2305.05333](https://arxiv.org/abs/2305.05333); Price et al. 2024, [2404.09381](https://arxiv.org/abs/2404.09381). We let the orbit get rounder within one return time (`settle`), then drain within the time of a thick disc. The motion obeys the orbit law; the pace is our assumption.
- **What makes the light**: streams crashing into each other, or gas near the hole seen through a cloud around it. So the light curve has a low, a likely and a high value, 10 to 100 times apart.
  "Likely" is 1% of the arriving mass, never above Eddington's limit. It follows the arriving gas; that is the usual reading of the data, not a proven fact.
- **The glow of the gas in the picture** (`seen`): the star's skin at first, then 5,000 to 10,000 K for bare gas, and a thin disc's temperature near the hole. Real gas near the hole is probably hidden by its own cloud, which we do not draw.

## Looks
What the numbers give: where each drop of gas is, how wide it is, how hot it looks (`seen`), how much gas reaches the hole and how bright the flare is. Drawn for the eye, in `src/shows/shred.ts`:
- **The whole star** is the lab's own star surface (`scene/star.ts`, credits-starlook.md) for as long as the gas is round. When the gas is 1.1 to 1.6 times as long as it is wide the drops of gas take over. The grains, spots and arches on it are that picture's, not this run's.
- **The gas.** Each drop glows in the colour of its heat and hides what is behind it, so thick gas is one glowing body and thin gas lets the sky through. The rim of a cool drop is drawn redder, as the edge of a star is. Drops smaller than a few pixels get a soft glow, so that a thin stream stays one line. Brightness is squeezed: gas hotter than about 12,600 K is drawn only 1.6 times as bright as gas at the Sun's heat, not thousands of times, and gas too thin to fill a pixel is drawn brighter than it is.
- **The disc at the hole** is the lab's own (`scene/hole.ts`, credits-fall.md), fed by the computed rate. Its heat is set from the flare's light: about 12,000 K at the peak, the cool end of what flares measure (Hammerstein et al. 2023), down to about 6,000 K as it fades. From far away the flare is a soft glare; from close by the glare is left out and the gas itself is the light.
- **The camera** stays close enough that the gas fills the picture, and goes to 62 horizon radii from the hole once gas is back. The far end of the stream is then out of the picture.
