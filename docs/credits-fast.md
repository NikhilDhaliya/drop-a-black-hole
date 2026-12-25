# Close to the speed of light: sources, choices, errors

Code: `src/physics/fast.ts`, written for this project. No code was copied. Tests: `tests/fast.test.mjs`.

## Formulas
Special relativity, exact. With the rush x (rapidity): speed tanh x, clocks cosh x, shift of light D = cosh x + sinh x cos(angle), angle seen tan(a'/2) = e^-x tan(a/2).
A glowing body stays a glowing body of temperature T × D; its light per patch of sky grows as D⁴, its patch shrinks as 1/D². The tests work these out a second way.

| What | Source | Value, error |
|---|---|---|
| Moving clocks | Bailey et al. 1977, Nature 268, 301 (read as abstract): muons at 99.94% of light | agrees to 2 parts in 1,000 (95% sure) |
| Eye | CIE 1931, table CIE 018:2019, the same as in `star.ts` | brightness of freezing platinum comes out at 59.6 candela per cm²; the old standard was 60 |
| Glow of the sky | 2.7255 K, Fixsen 2009 [0911.1955](https://arxiv.org/abs/0911.1955) | our own motion of 369.82 km/s gives the measured 3.362 mK, Planck 2018 [1807.06205](https://arxiv.org/abs/1807.06205) |
| When things glow for our eyes | 798 K, Draper 1847 (through Wikipedia) | about 10 K; the first glow is grey rather than red |
| One g | 9.80665 m/s², by definition | 1.0323 light years per year² |
| Proxima | parallax 768.067 ± 0.050 mas, Gaia DR3 | 4.2465 ± 0.0003 light years |
| Middle of the Milky Way | 8275.9 ± 8.6 pc, as in `docs/credits-places.md` | 26,992 ± 28 light years |
| Andromeda | 761 ± 11 kpc, Li et al. 2021 (as in `docs/credits-collide.md`) | 2.48 ± 0.04 million light years. It comes closer by 110 km/s: 900 light years during the trip, left out |
| Trips in growing space | Heyl 2005 [astro-ph/0509268](https://arxiv.org/abs/astro-ph/0509268) eq. 8 | summed in steps of 0.02 years. Against the exact formula for a trip to Andromeda: 0.02% |
| Size of the visible universe, farthest reach | Planck 2018 [1807.06209](https://arxiv.org/abs/1807.06209): H0 67.36 ± 0.54, matter 0.3153 ± 0.0073 | 46.1 and 16.7 billion light years, about 1%. Holds only if dark energy never changes |
| Gas between the stars | Bethe's formula for protons in water; a person 20 cm thick; one atom per cm³ | up to a third too high above 90% of light. In space: from 0.01 to 100 atoms per cm³. Edelstein & Edelstein 2012 (Natural Science 4, 749, through space.com): 61 sievert a second at 99% with their denser gas; ours 19 gray, and one gray of fast protons counts as 1 to several sievert |
| Deadly dose | 5 gray here; half of all people die from 2.5 to 5: [CDC](https://www.cdc.gov/radiation-emergencies/hcp/clinical-guidance/ars.html) | |

## Results
| Trip at 1 g, braking for the second half | on board | at home |
|---|---|---|
| Proxima | 3.54 years | 5.87 years |
| Middle of the Milky Way | 19.8 | 27,000 |
| Andromeda | 28.6 | 2.48 million |
| 99% of the farthest anyone can reach (16.5 billion light years) | 50.3 | 80 billion |
| Edge of the visible universe | never | never |

Heyl finds a bit more than 50 years for the farthest one-way trip and a top clock rate near 1.4 × 10^10; ours is 1.8 × 10^10, for he uses the growth of today and space grows slower later.
The sky ahead begins to glow after 5.5 years, and alone heats the ship to the boiling point of water after 10.1 years. Gas is deadly long before, from 14% of light. That number is
where our count begins: slower atoms are taken to stop in clothes and skin. At 14% they go 1.2 mm deep, so they burn the skin and a millimetre of metal stops them; from about 54% they pass
through the whole body. Between the galaxies there is on average only about 2.5 atoms in ten cubic metres (all ordinary matter spread out, Planck 2018), a million times and more below what we count with; the facts say so.
Checked by a second program (own steps, own growth of space): 50.250 years on board and 80.50 billion at home for the farthest trip. At a push from 0.001 to 100 g the farthest trip arrives too
(an earlier version stopped short below 0.1 g and said it had arrived).

## Left out
- Real stars are not perfect glowing bodies. Lines and dust are not shifted here. Cool stars shine differently in infrared, which becomes visible ahead: errors of a factor 2 in brightness are possible.
- Radio sources, X-ray sources and quasars, which would become visible behind or ahead.
- Depth: stars passed on the way move past the ship; `fastStar` needs their directions from where the ship is.
- The shader was not compiled on a graphics card. The test repeats its sums in single precision on the processor: good to 0.2% up to x = 9.
- Drag of gas and light on the ship.
