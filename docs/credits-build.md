# Build your own system: sources, checks, what is left out

Code: `src/physics/build.ts`. Tests: `tests/build.test.mjs` (every published warning is confirmed by the page's own gravity, up to 6,000 years).

| What | Rule | Source |
|---|---|---|
| Size from weight | power laws in four parts: rock, Neptune-like, Jupiter-like, stars; held at Jupiter's width between the last two | Chen and Kipping 2017, [1603.08614](https://arxiv.org/abs/1603.08614). The exact exponents were not read in the paper itself; the tests compare with real planets |
| Two planets side by side | safe when more than 2√3 mutual Hill radii apart | Gladman 1993, [Icarus 106, 247](https://ui.adsabs.harvard.edu/abs/1993Icar..106..247G/abstract) |
| A planet near a second star | largest safe orbit round one star, smallest round both | Holman and Wiegert 1999, [astro-ph/9809315](https://arxiv.org/abs/astro-ph/9809315); known values 0.27, 0.12, 2.39, 3.60 come out right |
| A moon | safe inside about half (0.49) of the Hill radius | the page's own gravity, tried step by step |
| White dwarf sizes | smaller when heavier, none above 1.44 Suns | Nauenberg 1972 |

Left out: planets are not pushed about by gas or tides while they form; a new body is felt by all others at once; at most 40 added bodies; how added worlds look is invented.
