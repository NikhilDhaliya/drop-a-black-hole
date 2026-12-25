# The history of the universe: sources, choices, limits

Code: `src/physics/cosmos.ts`, written for this project from the papers below. No code was copied. Errors are one sigma unless it says otherwise.

## What is measured
| What | Value | Source |
|---|---|---|
| Expansion rate today, from the first light | 67.36 ± 0.54 km/s/Mpc | Planck 2018 VI, table 2, [arXiv 1807.06209](https://arxiv.org/abs/1807.06209) |
| The same from stars and galaxies near us | 73.50 ± 0.81 | H0DN 2026, [2510.23823](https://arxiv.org/abs/2510.23823). The two do not agree, and nobody knows why; the app uses Planck's and says so |
| All matter; ordinary matter (times h²) | 0.1430 ± 0.0011; 0.02237 ± 0.00015 | Planck 2018 |
| Share of matter; bending of space | 0.3153 ± 0.0073; 0.0007 ± 0.0019 | Planck 2018 |
| First lumps: strength, tilt | (2.100 ± 0.030)e-9; 0.9649 ± 0.0042 | Planck 2018 |
| Half of all atoms split again by starlight | stretch z = 7.67 ± 0.73 | Planck 2018 |
| Glow today | 2.7255 ± 0.0006 K | Fixsen 2009, [0911.1955](https://arxiv.org/abs/0911.1955) |
| Pressure of dark energy, if constant | w = −1.028 ± 0.031 | Planck 2018 with supernovae and galaxy maps |
| Dark energy, if it changes | w0 = −0.838 ± 0.055, wa = −0.62 +0.22/−0.19 | DESI DR2 with first light and Pantheon+, [2503.14738](https://arxiv.org/abs/2503.14738). Other supernova sets: −0.667 / −1.09 (Union3), −0.752 / −0.86 (DES). Preferred over "never changes" by 2.8 to 4.2 sigma |
| The same, newer | w0 = −0.82 ± 0.05, wa = −0.63 +0.21/−0.18, 3.0 sigma | DES six years, [2605.27221](https://arxiv.org/abs/2605.27221) |
| Helium from the first minutes | 0.2458 ± 0.0013 of the mass | LBT Yp project 2026, [2601.22238](https://arxiv.org/abs/2601.22238) |
| Heavy hydrogen | (2.513 ± 0.028)e-5 per hydrogen | as averaged in [2601.22239](https://arxiv.org/abs/2601.22239) |
| Farthest galaxy, MoM-z14 | z = 14.44 ± 0.02 | Naidu et al. 2025, [2505.11263](https://arxiv.org/abs/2505.11263). Still the record in October 2026, [2610.12121](https://arxiv.org/abs/2610.12121) |
| End of the splitting of atoms | z = 5.3, 67 quasars | Bosman et al., [2108.03699](https://arxiv.org/abs/2108.03699) |
| Births of stars | fit, eq. 15 | Madau & Dickinson 2014, [1403.0007](https://arxiv.org/abs/1403.0007) |
| Oldest grains round the Sun | 4,567.30 ± 0.16 million years | Connelly et al. 2012, Science 338, 651. **Read only in summaries, not in the paper itself** |
| Waves in space from inflation | not found: r < 0.036 (95%) | BICEP/Keck, [2110.00483](https://arxiv.org/abs/2110.00483) |

## What is computed, and from what
| What | Source |
|---|---|
| Constants of nature | CODATA 2022 (NIST). Ionisation energies: NIST Atomic Spectra Database. Masses of lithium and beryllium: AME2020 |
| Kinds of particles in the early heat, electrons and positrons vanishing | Saikawa & Shirai 2018, [1803.01038](https://arxiv.org/abs/1803.01038), appendix C |
| Neutrinos | 3.044 kinds: [2008.01074](https://arxiv.org/abs/2008.01074). Mass 0.06 eV, with the fit of Komatsu et al. 2011, [1001.4538](https://arxiv.org/abs/1001.4538). They go free at about 2 MeV (3 MeV for two of the kinds): Dolgov 2002, [hep-ph/0202122](https://arxiv.org/abs/hep-ph/0202122) |
| Particles get mass; quarks bind | 159.5 ± 1.5 GeV, [1508.07161](https://arxiv.org/abs/1508.07161); 156.5 ± 1.5 MeV, [1812.08235](https://arxiv.org/abs/1812.08235) |
| First cores | Rates: Serpico et al. 2004, [astro-ph/0408076](https://arxiv.org/abs/astro-ph/0408076); deuterium burning: Pisanti et al. 2021, [2011.11537](https://arxiv.org/abs/2011.11537); life of a neutron 878.3 ± 0.4 s |
| First atoms | Seager, Sasselov & Scott 1999, [astro-ph/9909275](https://arxiv.org/abs/astro-ph/9909275), with the small corrections that [CAMB](https://github.com/cmbant/CAMB) uses (numbers read in its recfast.f90) |
| Strength of lumps at every size | Eisenstein & Hu 1998, [astro-ph/9709112](https://arxiv.org/abs/astro-ph/9709112) |
| Share of matter in heavy lumps | Sheth & Tormen 1999, [astro-ph/9901122](https://arxiv.org/abs/astro-ph/9901122) |
| Moving the web | Zel'dovich 1970; second order: Scoccimarro 1998, [astro-ph/9711187](https://arxiv.org/abs/astro-ph/9711187); gravity steps: Feng et al. 2016, [1603.00476](https://arxiv.org/abs/1603.00476) |
| First stars, wording | review [2303.12500](https://arxiv.org/abs/2303.12500); the very first after about 30 million years: [astro-ph/0604050](https://arxiv.org/abs/astro-ph/0604050); possible group LAP1-B: [2508.03842](https://arxiv.org/abs/2508.03842) |
| Lithium: three times too much | Pitrou et al. 2018, [1801.08023](https://arxiv.org/abs/1801.08023) |
| Times given for inflation | begins about 1e-36 s: Caldwell et al. 2003, table 1; until 1e-32 s: [ESA](https://www.esa.int/Science_Exploration/Space_Science/Planck/The_cosmic_microwave_background_and_inflation). Guesses, not measurements |
| Torn apart | Caldwell, Kamionkowski & Weinberg 2003, [astro-ph/0302506](https://arxiv.org/abs/astro-ph/0302506). Our galaxy's round at the Sun: 8.122 kpc, 229 km/s, Eilers et al. 2019, [1810.09466](https://arxiv.org/abs/1810.09466) |
| The Sun's end | 7.59 billion years from now: Schröder & Smith 2008, [0801.4031](https://arxiv.org/abs/0801.4031) |
| Distance of the Virgo cluster | 16.5 Mpc, [astro-ph/0702510](https://arxiv.org/abs/astro-ph/0702510) |
| Last stars, stars leaving galaxies | Adams & Laughlin 1997, [astro-ph/9701131](https://arxiv.org/abs/astro-ph/9701131) |
| Protons | live longer than 2.4e34 years (90%), Super-Kamiokande, [2010.16098](https://arxiv.org/abs/2010.16098) |
| Black holes leaking | Hawking's formula as in `star.ts` |
| What the eye can see | Blackwell 1946 and CIE 191:2010, both as quoted in Crumey 2014, [1405.4209](https://arxiv.org/abs/1405.4209). Curves of the eye: CIE 1924 and 1951, numbers as listed in [colour-science](https://github.com/colour-science/colour) (BSD-3-Clause) |

## Ours next to the published numbers
| What | Ours | Published |
|---|---|---|
| Age | 13.798 billion years | 13.797 ± 0.023 (Planck) |
| Matter overtakes light | z = 3403 | 3402 ± 26 (Planck) |
| First light | z = 1089.92 | 1089.92 ± 0.25 (Planck) |
| Way of sound by then | 144.44 Mpc | 144.43 ± 0.26 (Planck) |
| Size of the spots, times 100 | 1.04117 | 1.04110 ± 0.00031 (Planck) |
| Atoms let go of light; way of sound | z = 1059.94; 147.10 Mpc | 1059.94 ± 0.30; 147.09 ± 0.26 (Planck) |
| Lumpiness (sigma 8) | 0.821 | 0.811 ± 0.006 (Planck): **1.3% too high** |
| Helium | 0.2461 | measured 0.2458 ± 0.0013; Pisanti's fit 0.2470; other programs 0.2467 to 0.2471 |
| Heavy hydrogen | 2.515e-5 | measured 2.513 ± 0.028; Pisanti's fit 2.520; others 2.46 to 2.49 |
| MoM-z14's light left at | 282 million years | 280 (its paper) |
| Closed universe, six times the matter | ends at 102.5 billion years | 102.5 (exact formula) |
| Torn apart, w = −1.5: galaxies, planets, Earth | 61 million years, 103 days, 24 minutes before | 60 million years, 3 months, 30 minutes (Caldwell) |
| Lumps against Takahashi et al. 2012, [1208.2701](https://arxiv.org/abs/1208.2701), 64 points a side | within about 15% for waves longer than 55 million light years, in the mean of 4 seeds, part of it chance | their fit to computer models |

The first light agrees this closely because those small corrections were fitted to better programs. Without them it comes out at z = 1090.4.

**Checked with a second calculation**, written on its own (own sums over the particles in the early heat, own steps for the size of space): time at 1e10 K 1.005 seconds (here 1.009), at 1e9 K 167.6 (167.7), age 13.7975 billion years
(13.7975), edge of what we can see 46.164 billion light years (46.164). While the event "cancelling out" is shown, at 29 seconds, there are still 400 million antielectrons for every proton or neutron; they are gone after about an hour.

## Choices
- **The clock** starts where the known equations point back to. Whatever happened before the first trillionth of a second may have taken any time; nothing later changes.
- **"Tested"** ends at 1e16 K, about 0.9 TeV a particle, roughly what quarks carry when they collide in the largest machine. A round number.
- **Today**, in another universe, is when the glow has cooled to 2.7255 K. So the amounts of matter are compared at equal heat.
- **Changing dark energy** follows w = w0 + wa (1 − a). For the past that is the usual test; for the far future it is a guess, and the app says so.
- **Impossible wishes** are held back and `changed` says how: no hot beginning, or less matter than ordinary matter alone.
- **First stars** light up when rare dense places (4 to 3 sigma) of a million Suns collapse. The review gives 100 to 300 million years; ours is 134 to 208.
- **Starlight splitting atoms in another universe**: when as much matter sits in lumps over 100 million Suns as in ours at z = 7.67.
- **Fine waves in the web** pull only once the points have moved 0.15 to 0.5 of the way to their neighbours. Taken in from the start they pulled up to twice too hard.

## What is left out, and how much it matters
- **Helium** is 0.0009 lower than the best programs (0.4%), less than the error of the measurement. Twelve reactions and eight cores are followed; the rest changes these four by less than that. Only between 0.01 and 0.03 for ordinary matter has it been compared; outside, `doubts` says so.
- **Lithium** comes out at 4.8e-10, others say 4.9 to 5.6e-10, stars show about a third. It is computed but not shown as fact.
- **On the way back** in a universe that falls together, breaking the cores is taken from balance, not followed step by step. Heat made by stars is left out: such a sky would glow a little earlier.
- **Particles in the early heat**: the fit misses its own table by up to 4% near 0.18 GeV and under 0.2% below 10 MeV.
- **Lumps**: the fit of 1998 is good to about 5%, for up to half ordinary matter and 0.17 to 1.75 times our matter; the 1.3% above comes from there and from neutrinos. Beyond, the numbers show the way, not the value.
- **Heavy lumps** are counted with a formula tested on computer models of universes like ours, and used here for the far future and for other recipes too. **How exact it is there, we did not check.**
- **The web**: gravity only, no gas, no stars. With 64 points a side, one point is 5e11 Suns, so single galaxies are not resolved. Waves of 40 million light years come out about 10% too weak today, of 29 million about 25%, smaller ones more. It never shows more clumping than there should be. Before gravity steps are run, the straight paths are good early on; today their waves of 100 million light years are only half as strong as they should be.
- **How far light gets** uses the simple cross-section. Above about a billion degrees light really goes farther.
- **Neutrinos** are taken to weigh 0.06 eV in all, the least that fits. The sky maps allow up to 0.12.
- **Far future**: collisions of galaxies with each other, matter that falls apart, and new physics are not in it. Black hole lives use the formula for light only; more kinds of particles make them somewhat shorter. Times of 1e14 to 1e20 years are good to a factor of ten.
- **Atoms torn apart** in a rip is said in words only. No time is computed.
