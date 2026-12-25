# Stars: sources, choices, differences

Code: `src/physics/star.ts`, written for this project from the papers below. No code was copied.

## Where the numbers come from
| What | Source |
|---|---|
| Life of a star: times, light, size, core, winds | Hurley, Pols & Tout 2000, MNRAS 315, 543, [arXiv astro-ph/0001295](https://arxiv.org/abs/astro-ph/0001295). Coefficient tables read from the paper's TeX by a script, not typed |
| Light and size at birth | Tout, Pols, Eggleton & Han 1996, MNRAS 281, 257, tables 1 and 2 ([ADS scan](https://articles.adsabs.harvard.edu/pdf/1996MNRAS.281..257T)) |
| What a collapse leaves | Fryer et al. 2012, [arXiv 1110.1726](https://arxiv.org/abs/1110.1726), rapid engine; electron-capture cores give way at 1.38 Suns (same paper) |
| Energy of explosions | 1e51 erg usual; about 1e50 for electron capture: Kitaura et al. 2006, [astro-ph/0512065](https://arxiv.org/abs/astro-ph/0512065) |
| White dwarf cooling | Hurley & Shara 2003, [astro-ph/0302119](https://arxiv.org/abs/astro-ph/0302119): L falls as t^-1.18, then t^-6.48 after 9 billion years. Never below 2.7 K |
| Smallest stars (under 0.23 Suns) | Adams & Laughlin 1997, [astro-ph/9701131](https://arxiv.org/abs/astro-ph/9701131), section 2, after Laughlin, Bodenheimer & Adams 1997, [ApJ 482, 420](https://iopscience.iop.org/article/10.1086/304125): lifetimes too |
| Size of the smallest stars, as a check | TRAPPIST-1: Agol et al. 2021 [2010.01074](https://arxiv.org/abs/2010.01074) |
| Settling after the helium flash | Bildsten et al. 2012, [arXiv 1111.6867](https://arxiv.org/abs/1111.6867) |
| Neutron star size | 12.3 km down to 11 km: Riley et al. 2021 [2105.06980](https://arxiv.org/abs/2105.06980), Miller et al. 2021 [2105.06979](https://arxiv.org/abs/2105.06979), Capano et al. 2020 [1908.10352](https://arxiv.org/abs/1908.10352) |
| Neutron star cooling | Shape after Page et al. 2004 [astro-ph/0403657](https://arxiv.org/abs/astro-ph/0403657) and Yakovlev & Pethick 2004 [astro-ph/0402143](https://arxiv.org/abs/astro-ph/0402143); after a million years T falls as 1/sqrt(t) as in Hurley et al. The table itself is our rounding, not a published fit |
| Where the outcome is debated | Smartt et al. 2009 [0809.0403](https://arxiv.org/abs/0809.0403), Doherty et al. 2015 [1410.5431](https://arxiv.org/abs/1410.5431), Sukhbold et al. 2016 [1510.04643](https://arxiv.org/abs/1510.04643) |
| Colour | CIE 1931 2-degree observer, 10 nm steps, numbers as listed in [colour-science](https://github.com/colour-science/colour) (BSD-3-Clause); sRGB matrix IEC 61966-2-1 |

Checked against: Yusof et al. 2022 [2201.08645](https://arxiv.org/abs/2201.08645) (star lifetimes), Schroder & Smith 2008
[0801.4031](https://arxiv.org/abs/0801.4031) (the Sun's future), and the authors' own Fortran program (the copy in AMUSE v2023.10.0), run once for comparison only.

## Where we differ from Hurley, Pols & Tout, on purpose
- **The Sun today.** Their formulas give 0.957 L and 0.985 R. A nudge of 4% and 1.5%, only for stars within a few hundredths of one Sun, gives 1 and 1.
- **No instant jumps.** The fall after the helium flash takes a few hundred thousand years, and the second dredge-up the last tenth of its phase.
- **Printing slips in the arXiv text**, found because the pieces did not join: radius alpha needs `a59 + M^a61`, radius beta `a74 - 1`; the great-eruption wind uses
  `(x - 1)^3`, as in their program.
- **Under 0.5 Suns** their formulas are stretched and make the star swell. We slide to nearly constant size at 0.23 Suns. Under 0.23 the star brightens, turns
  blue and shrinks to a helium white dwarf. The shape of that path is ours; its end points follow Adams & Laughlin.
- **Under 0.2 Suns** their lifetimes come out up to half of what Laughlin et al. find, so they are stretched by (0.2 / mass)^(2/3). The last bright stretch under 0.23 Suns
  lasts as long as the leftover hydrogen allows (95% burnt in all). Their smallest-size rule (0.0258) is replaced by that of cold matter (0.0128): it made 0.09 Suns 17% too large.
- **Above 100 Suns** the formulas are simply carried on. They stay smooth, but nobody fitted them there.
- **White dwarfs** start cooling from the light the star had when its envelope went, so nothing jumps.
- **The Sun's present wind** (2e-14 Suns a year) is shown for small stars but not taken off their mass.

## Known limits
- The Sun as a red giant reaches 186 solar radii, and 219 the second time. Schroder & Smith get 256. Ours is hotter (3065 K against 2602 K) at the same light.
- Hydrogen burning lasts 4 to 18% longer than in Yusof et al.
- Under about 0.91 Suns the star sheds less than 0.01 Suns at the end, so we call it a quiet end, without a nebula.
- "Ejected" for a planetary nebula is the most gas lost in any 50,000 years: the visible shell, not all that the star ever lost.
- A black hole's mass is 0.9 of what fell in (Fryer et al.); the missing tenth leaves as neutrinos. Many think the loss is smaller.
- No thermal pulses, no spin, no companions, no pair-instability explosions.
- He burning: we follow the printed formula for the exponent, their program uses a slightly different one, so our light there is up to 10% higher.
