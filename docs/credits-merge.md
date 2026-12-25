# Two bodies merge: sources, choices, errors

Code: `src/physics/merge.ts`, written for this project from the papers below. No code was copied. Coefficients were read from the papers' TeX or data
files. Tests: `tests/merge.test.mjs`.

## The model
| What | Source | Its own error |
|---|---|---|
| The wave of two black holes, first turn to last ringing | IMRPhenomD: Husa et al. 2016 [1508.07250](https://arxiv.org/abs/1508.07250), Khan et al. 2016 [1508.07253](https://arxiv.org/abs/1508.07253), appendices B and C. Post-Newtonian phase to 3.5 orders, size to 3, then terms fitted to computer solutions of Einstein's equations | Made for one body up to 18 times the other and spins to 0.85 (0.98 for equal masses). The authors: over 99% overlap with the solutions |
| From pitch to time | Ours. Far apart: stationary phase. Last few thousand GM/c³: Fourier transform. Both use the same phase, so nothing is tuned where they meet | At the seam size agrees to 0.2%, pitch to 0.4% |
| Mass and spin of the new hole | Jiménez-Forteza et al. 2017 [1611.00332](https://arxiv.org/abs/1611.00332), fit to 427 solutions | 0.022% of the total mass, 0.0005 in spin |
| Greatest power | Keitel et al. 2017 [1612.09566](https://arxiv.org/abs/1612.09566) | about 3% |
| Kick | Healy & Lousto 2018 [1801.08162](https://arxiv.org/abs/1801.08162), for spins along the axis | 4 km/s |
| Ringing | Teukolsky's equation for a spinning hole, solved with Leaver's continued fractions for a table of 27 spins | table to 0.1%; checked with Berti, Cardoso & Will 2006 [gr-qc/0512160](https://arxiv.org/abs/gr-qc/0512160) and Berti et al. 2009 [0905.2975](https://arxiv.org/abs/0905.2975) |
| Distance, speed | Kepler's rule, distance = (GM / turning²)^(1/3), as in figure 2 of the discovery paper [1602.03837](https://arxiv.org/abs/1602.03837) | see below |
| When one horizon closes round both | 16 GM/c³ before the strongest wave: the times in the SXS catalog, Boyle et al. 2019 [1904.04831](https://arxiv.org/abs/1904.04831), set against this model | ± 9 GM/c³ (3 ms for GW150914). The moment depends on how time is counted near a hole |
| Tides of neutron stars | NRTidalv2: Dietrich et al. 2019 [1905.06011](https://arxiv.org/abs/1905.06011). Pitch at the merger: Dietrich et al. 2018 [1804.02235](https://arxiv.org/abs/1804.02235), eq. 11 | the pitch lies 2 to 5% above that paper's own equal-mass solutions |
| Size of a neutron star | 11.9 ± 1.4 km, from GW170817 itself: [1805.11581](https://arxiv.org/abs/1805.11581). How soft it is: 0.0093 (GM/Rc²)^-6, De et al. 2018 [1804.08583](https://arxiv.org/abs/1804.08583) | gives tides of 403 for GW170817; measured 300, from 70 to 720 [1805.11579](https://arxiv.org/abs/1805.11579) |
| Redshift, years on the way | flat universe, H0 67.66 ± 0.42, matter 0.3111 ± 0.0056: Planck 2018 [1807.06209](https://arxiv.org/abs/1807.06209) | under 1% here |
| GM and light of the Sun | 1.3271244e20 m³/s², 3.828e26 W: IAU 2015 [1510.07674](https://arxiv.org/abs/1510.07674) | by definition |
| G, c, proton | 6.67430(15)e-11, 299,792,458 m/s, radius 0.84075(64) fm: [NIST, CODATA 2022](https://physics.nist.gov/cuu/Constants/) | |
| Hearing | from about 20 Hz: Neuroscience, 2nd ed., [The Audible Spectrum](https://www.ncbi.nlm.nih.gov/books/NBK10924/) (read as a search extract only) | |

## The real events
Values with their 90% ranges are in `realEvents`.

| Event | Source |
|---|---|
| GW150914 | [1602.03837](https://arxiv.org/abs/1602.03837), [1602.03840](https://arxiv.org/abs/1602.03840); masses from GWTC-1 [1811.12907](https://arxiv.org/abs/1811.12907) |
| GW151226 | [1606.04855](https://arxiv.org/abs/1606.04855), GWTC-1 |
| GW170817 | [1710.05832](https://arxiv.org/abs/1710.05832), [1805.11579](https://arxiv.org/abs/1805.11579), GWTC-1; gamma rays 1.74 ± 0.05 s later [1710.05834](https://arxiv.org/abs/1710.05834) |
| GW190521 | [2009.01075](https://arxiv.org/abs/2009.01075), [2009.01190](https://arxiv.org/abs/2009.01190); later masses 98 and 57 from GWTC-2.1 [2108.01045](https://arxiv.org/abs/2108.01045) |
| GW230529 | [2404.04248](https://arxiv.org/abs/2404.04248) |
| GW250114 | [2509.08054](https://arxiv.org/abs/2509.08054) |
| GW231123, the heaviest | [2507.08219](https://arxiv.org/abs/2507.08219). Checked on [gwosc.org](https://gwosc.org) on 25 December 2026: the heaviest pair in GWTC-5.0 has 116 Suns, in GWTC-6.0 129 |

How the orbit was tilted is published for GW170817 (151°) and GW250114 (45°). For GW150914 the paper only says that a view from the side, 45° to 135°, is less likely (chance 0.35); 150° is
ours. For the others we use 30°, where signals are most often heard from: Schutz 2011 [1102.5421](https://arxiv.org/abs/1102.5421).
The pitches in `seen` are the published ones, but the upper ends for GW170817, GW230529 and GW250114 are ours: up to there the signal was strong.

## Model against published values
| | mass left, Suns | spin | sent out, Suns | peak power, 1e56 erg/s |
|---|---|---|---|---|
| GW150914 | 63.0 (63.1 +3.4 −3.0) | 0.68 (0.69 +0.05 −0.04) | 3.15 (3.1 ± 0.4) | 3.65 (3.6 ± 0.4) |
| GW151226 | 20.4 (20.5 +6.4 −1.5) | 0.70 (0.74 +0.07 −0.05) | 0.99 (1.0 +0.1 −0.2) | 3.4 (3.4 +0.7 −1.7) |
| GW190521 | 143.6 (142 +28 −16) | 0.70 (0.72 +0.09 −0.12) | 7.4 (7.6 +2.2 −1.9) | 3.7 (3.7 +0.7 −0.9) |
| GW250114 | 62.7 (62.7 +1.0 −1.1) | 0.68 (0.68 ± 0.01) | 3.13 | 3.7 |
| GW231123 | 224.5 (222 +28 −42) | 0.77 (0.84 +0.08 −0.16) | 13.5 (13.4 +4.3 −6.2) | 4.2 |

These papers use fits of the same family, so the first four columns test our code and the masses put in, not the theory. Independent tests:
- **Published solution for GW150914** (figure 2 of the discovery paper): overlap 0.9998; speed within 0.3%.
- **SXS solutions:** 451 new holes: mass off by 0.011% of the total, spin by 0.00025. 399 whole spirals of up to 8,000 GM/c³: length right to 0.09% (median), 0.3% (nine in ten).
- **RIT solutions:** 181 strongest moments: size to 1.4% (worst 8%), pitch to 4%. 74 kicks to 4 km/s.
- **Energy:** the power summed over time gives the fitted energy to 1.5% for masses up to 1 : 4 and small spins, 5% for fast spins, 10% at worst (1 : 25). The running total is
  scaled to end at the fit; the power is not.
- **Time in the band.** GW151226 from 35 Hz: 1.1 s, 60 waves (published about 1 s, 55). GW170817 from 24 Hz: 101 s (about 100 s), 3,900 waves, 2,700 from 30 Hz
  (published about 3,000). GW150914 from 35 Hz to the peak: 0.12 s, 6 waves (published 0.2 s, about 8, ringing included). GW190521 from 30 Hz: 0.02 s and
  less than one wave to the peak, and about 0.04 s of ringing (published 0.1 s, about 4; for GW231123 about 5): here we are short. Its ringing: 66 Hz, 16 ms (published 66 +4 −3 Hz, 19 +9 −7 ms).
- **Peak strain.** Ours is the whole wave at Earth: 1.7e-21 for GW150914, 5.0e-22 for GW151226. The detectors felt 1.0e-21 and 3.4e-22, because one detector picks up only a part,
  depending on the direction. We do not work out that part.

## The light after GW170817
- Light, colour temperature and size, 0.5 to 16.5 days: Waxman et al. 2018 [1711.09638](https://arxiv.org/abs/1711.09638), fits to all published data. Light known to 10 to 30%.
  Temperature is unsure before day 1 and after day 7, when the cloud is no longer a glowing ball. In between we join the points.
- First seen after 10.9 hours: Drout et al. 2017 [1710.05443](https://arxiv.org/abs/1710.05443). What it looked like before is not known, and we show nothing.
- Thrown out: 0.03 to 0.08 Suns at 0.1 to 0.3 of the speed of light: Drout et al., Kasen et al. 2017 [1710.05463](https://arxiv.org/abs/1710.05463), Villar et al. 2017 [1710.11576](https://arxiv.org/abs/1710.11576).
- Gold: 3 to 13 Earth masses, if the mix is like the Sun's: Côté et al. 2018 [1710.05875](https://arxiv.org/abs/1710.05875). Strontium was seen in the light: Watson et al. 2019 [1910.10510](https://arxiv.org/abs/1910.10510). Gold itself was not, and the words on the screen say only that the light fits it.

## What it leaves out, and how much that matters
- **Wobbling orbits.** Spins point along the axis of the orbit. For GW190521 and GW231123 they most likely did not: the wave would rise and fall and
  the kick could be far larger (up to 5,000 km/s, Healy & Lousto). The published spin of the hole GW231123 left is 0.07 above ours.
- **Higher tones.** Only the main shape of the wave (two waves a turn) is drawn and heard. For two equal holes that is nearly all of it (99%). For 1 : 4 it is 81% of the greatest
  power, for 1 : 8 68%. The numbers for power and energy include the rest, through the fits.
- **Oval orbits.** All orbits are circles. The waves make them round long before the end (1602.03840). For GW250114 that was checked: no sign of an oval (2509.08054).
- **Distance near the end.** Bent space has no single distance. The third post-Newtonian order in another common way of counting (Blanchet 2024 [1310.1528](https://arxiv.org/abs/1310.1528), eq. for gamma)
  differs by under 4% until 10 GM/c² and by up to 8% where the horizons join. After that the distance is only a way to let the drawing run together, in 25 GM/c³.
- **The shape of the shaking hole.** Pitch and fading are worked out. How large the bulge is and how it lies is not: `shake` is the size of the wave against its peak.
- **More than 1 : 18, spins over 0.85.** Outside what the model was made with; `inRange` says so. Over 1 : 25 the size of its merger goes wrong, and `makeMerger` refuses.
- **Neutron stars after they touch.** The wave is made to fade in one turn. In truth the remnant hums at 2 to 4 kHz if it lives (1710.09320, which searched and found nothing). The strongest moment rests on formulas for the pitch;
  its size and power may be off by some tens of percent. For very soft stars (tides over about 500) the published tide formula and our way to time do not fit in the last
  milliseconds; the climb of the pitch is capped there.
- **A hole and a neutron star.** Treated as two holes. If the star is torn apart first, the wave stops early. For GW230529 that had a chance of about 1 in 10.
- **Pattern in space.** Straight travel at the speed of light. The delay close to the holes is left out. Closer than one wavelength over 2 pi there is no wave yet, and nothing is drawn.

## Real or worked out
Measured: the wave between the pitches in `seen`, masses, spins and distances in `published`, the gamma-ray flash and the light. Everything else is predicted by Einstein's
equations. Not known: what the two neutron stars became.
