# Black hole and sky: sources

| What | Where | Source | Licence |
| --- | --- | --- | --- |
| Star positions, brightness and colours | `public/data/stars.bin`, `stars-faint.bin` | [HYG Database](https://codeberg.org/astronexus/hyg) 4.1 by David Nash | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). Cut down to the brighter stars and turned to the plane of Earth's orbit |
| Milky Way picture | `public/tex/milkyway.webp`, `milkyway-1k.webp` | [Solar System Scope](https://www.solarsystemscope.com/textures/) | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Resized, made brighter and softer. The fine clouds, dust lanes and star dust on top are noise, not data |
| Random numbers in the shaders | `src/scene/noise.ts` | [Hash without Sine](https://www.shadertoy.com/view/4djSRW) by David Hoskins | MIT |
| Sky code | `src/scene/sky.ts` | Written by the same author for an earlier project, and adapted here | MIT, same author |

The hole's code is written from the equations; no code was copied.

## Equations and values
- Light around a hole without spin: u'' = -u + 1.5 u^2 (u = horizon radius / r). Angles between two distances: Carlson's R_F, [DLMF 19.29](https://dlmf.nist.gov/19.29) and [19.36](https://dlmf.nist.gov/19.36).
- Shadow for a camera hanging still at r: sin a = 2.598 sqrt(1 - 1/r) / r (Synge 1966).
- Light around a hole that spins (`src/physics/kerr.ts`; the experiments use it with spin 0): the paths keep their energy, their turning round the axis and Carter's constant, written so that nothing blows up over the poles. The last circle of the gas: Bardeen, Press and Teukolsky 1972, [ApJ 178, 347](https://ui.adsabs.harvard.edu/abs/1972ApJ...178..347B/abstract). How hot the gas is at each distance: Page and Thorne 1974, equation 12. The most that falling gas can spin a hole up to, 0.998: Thorne 1974. `tests/kerr.test.mjs` holds it against these numbers, against the formulas without spin, and against a second, plain integrator.
- Strong bending near the edge: Darwin 1959; Bozza 2002, [gr-qc/0208075](https://arxiv.org/abs/gr-qc/0208075).
- Using small tables instead of stepping per pixel is an idea also used by E. Bruneton 2020, [arXiv:2010.08735](https://arxiv.org/abs/2010.08735). The tables here are different and no code was taken.
- Disc: circular orbits from 3 horizon radii outward; shift = sqrt(1 - 1.5/r) / (1 - W b) / sqrt(1 - 1/r_camera), W = sqrt(0.5 / r^3), b = the light's turning round the disc's axis. Temperature against distance: Shakura and Sunyaev 1973.

## Real or made up
- Real: every bend, ring, size, the brighter side, the lifted far side, the magnified stars.
- Chosen for the eye: the gas is shown at about 6,500 K at full feeding. Round a hole of a few Suns it would be millions of degrees and shine in X-rays; round a giant one, tens of thousands and blue-white. Its brightness is squeezed so both sides can be seen.
- Chosen for the eye: one turn at the inner edge takes between 7 and 40 seconds on the screen. The real time is 46.2 x horizon radius / c: 4.5 thousandths of a second for 10 Suns, 34 days for 6.5 billion. Inner gas turns faster than outer gas by the true ratio.
- The streaks in the gas are noise. The camera hangs still; it does not fall or orbit.
