# Dust becomes planets: sources, choices, errors

Code: `src/physics/planets.ts`, written for this project from the papers below. No code was copied. Tests: `tests/planets.test.mjs`.

## The method, and why
A direct run follows every round of every body: a hundred million rounds, days of computing. So here every close pass is drawn by chance with its true odds and
then worked out as two bodies passing each other. Sizes, masses and years are true: no enlarged radii. Each seed of chance gives another system; nothing is scripted.
Where a body stands on its orbit is not known to the model. The picture puts it somewhere and turns it by Kepler's law, far slower than real.

| Step | Source | Values used, and their error |
|---|---|---|
| Dust in the disc | Ida & Lin 2004 [astro-ph/0312144](https://arxiv.org/abs/astro-ph/0312144) eq. 11, 12, 15 | rock 10 g/cm² at 1 AU times `disc`, falling as distance^-1.5; 4.2 times more beyond the snow line; gas 2,400 g/cm² times `disc`. Seen in real discs: 0.1 to 30 times this |
| Snow line | same, eq. 15 | 2.7 AU × (star mass)², for 170 K. In real discs it moves with time by a factor 2 or more |
| First bodies grow | same, eq. 6 and 20 | 120,000 years to one Earth mass at 1 AU, as mass^(1/3). Starts from rocks 10 km wide (10^18 g). Rates uncertain by a factor of about 3 |
| Gas pulled in | same, eq. 33, 34, 38 | core above 10 Earths × (feeding rate)^(1/4); time 10^9 years × mass^-3; stops when the gap opens. The authors call these simplified |
| How long gas lasts | Mamajek 2009 [0906.5011](https://arxiv.org/abs/0906.5011); Haisch, Lada & Lada 2001 [astro-ph/0104347](https://arxiv.org/abs/astro-ph/0104347) | drawn from exp(-t / 2.5 million years), 1 to 10 million. Our own Sun: about 3.8 million years (Wang et al. 2017, Science, read as abstract) |
| Calm neighbours upset each other | Zhou, Lin & Sun 2007 [0705.2164](https://arxiv.org/abs/0705.2164) in the form of Ida & Lin 2010 [1006.2584](https://arxiv.org/abs/1006.2584) eq. 15, 16 | a fit; single cases scatter by a factor 2.5 (we draw that scatter) |
| Odds of a pass | Kessler 1981 (not opened; formula worked out again and checked by direct sampling: 4.06 against 4.40, 1.45 against 1.07, 4.38 against 4.65 in units of 10^-5) | |
| Merge or fly on | Genda, Kokubo & Ida 2012 [1109.4330](https://arxiv.org/abs/1109.4330) eq. 16 | from simulated crashes |
| Too fast: the smaller one breaks | Leinhardt & Stewart 2012 [1106.6084](https://arxiv.org/abs/1106.6084), appendix 8.1 | c* = 1.9 ± 0.3. If less than half of the smaller body survives, it becomes a swarm of rubble; the larger one stays whole here |
| Moon from a crash | Canup 2008 in the form of Elser et al. 2011 [1105.4616](https://arxiv.org/abs/1105.4616) eq. 1 to 5; at most half of the thrown-up rock becomes the moon | good to a factor 2; only for bodies up to 10 Earths together |
| Size of planets | Zeng et al. 2019 [1906.04253](https://arxiv.org/abs/1906.04253); giants Chen & Kipping 2017 [1603.08614](https://arxiv.org/abs/1603.08614) | 2 to 5%; in between, for shells of gas, about 25% |
| Slow trade of stretch and tilt | Laplace-Lagrange theory (Murray & Dermott, textbook, not opened) | first order: Jupiter and Saturn come out within 25% of the full answer |

Cited in the code but not opened by us: Öpik 1951, Arnold 1965, Wetherill 1985, Gladman 1993, Wisdom 1980, Duncan 1989, Tanaka & Ward 2004, Hayashi 1981, Hartmann 1998.

**One number was set by us.** Far passes stir orbits four times as strongly as pure chance says (`STIR`), because neighbours meet again and again. We tried 2, 3, 4 and 6
against the published runs further down and kept 4. So the match with them is not a blind test: with 2 the orbits come out calmer (stretch 0.05), with 6 only 1.6 bodies are
heavier than half an Earth. How near and how far passes are drawn (`TURN`, `WIDE`, `FLOOR`) was chosen earlier, also looking at full simulations of 8 bodies that we ran ourselves.

**A fault that was found by looking at the picture.** In the first version each pass that happened a little above the highest point of an orbit tipped that orbit a little. Whole
systems ended lying on their side (75 to 80 degrees), and the angular momentum along the axis fell to a sixth. Now only the change of speed tips an orbit. The total keeps its direction within
2 degrees and its size within a few percent (what is lost goes with bodies thrown out), and `tests/planets.test.mjs` watches it.

## Against published simulations
The last crashes: 16 bodies between 0.5 and 1.5 AU, 2.3 Earths in all (ours 2.2). Kokubo & Genda 2010 [1003.4384](https://arxiv.org/abs/1003.4384), table 1, 50 full runs; ours 50 runs, 0.7 s each.

| | Published | Ours | Published, always merging | Ours |
|---|---|---|---|---|
| Planets left | 3.6 ± 0.8 | 3.2 ± 0.9 | 3.1 ± 0.6 | 3.1 ± 0.8 |
| heavier than half an Earth | 2.0 ± 0.5 | 1.8 ± 0.5 | 2.0 ± 0.6 | 1.8 ± 0.5 |
| between 0.5 and 1.5 AU | 1.6 ± 0.6 | 2.0 ± 1.2 | 1.7 ± 0.6 | 2.3 ± 1.1 |
| Heaviest, Earths | 1.18 ± 0.23 | 1.27 ± 0.31 | 1.26 ± 0.25 | 1.26 ± 0.32 |
| where, AU | 0.79 ± 0.27 | 0.80 ± 0.25 | 0.77 ± 0.24 | 0.81 ± 0.16 |
| its stretch, tilt | 0.12, 0.07 | 0.09, 0.06 | 0.12, 0.06 | 0.07, 0.05 |
| Second, Earths | 0.72 ± 0.20 | 0.64 ± 0.21 | 0.72 ± 0.23 | 0.65 ± 0.21 |
| where, AU | 0.91 ± 0.50 | 1.13 ± 0.57 | 0.97 ± 0.52 | 0.98 ± 0.49 |
| Crashes that merge | 12.4 ± 0.8 | 12.8 ± 0.9 | 12.9 ± 0.6 | 12.9 ± 0.8 |
| Crashes that fly on | 11.8 ± 7.7 | 6.7 ± 4.9 | - | - |

± is the scatter from run to run. Number, mass and place agree within it. Orbits come out a quarter calmer than they should. Last crash after 82 ± 69 million years; Raymond et al. 2009
[0905.3750](https://arxiv.org/abs/0905.3750) find 79 to 160 for whole systems.

## Whole systems, 20 seeds each, star like the Sun
| `disc` | Solids, Earths | Systems with a giant | Planets inside the snow line | their middle mass, Earths | thrown out |
|---|---|---|---|---|---|
| 0.7 | 32 | 0 | 2.5 | 1.0 | 1.3 |
| 1 | 46 | 0 | 2.1 | 2.1 | 3.2 |
| 2 (default) | 93 | 4 (20%) | 1.9 | 4.1 | 5.2 |
| 3 | 139 | 8 | 2.0 | 5.1 | 6.3 |
| 4 | 185 | 10 | 1.9 | 6.1 | 5.6 |

Seen in the sky: 17 to 20% of stars like the Sun have a gas giant within 20 AU (Cumming et al. 2008 [0803.3357](https://arxiv.org/abs/0803.3357)). That our default gives the same is partly luck: it hangs on
the disc mass and the gas time. No published run has exactly these dials, so this table is a result, not a test.
Energy was checked over whole runs: it changes only in crashes. An earlier version without breaking let bodies graze each other at 10 to 30 times escape speed and sink towards the star; that is gone.

## The Moon
When it formed is debated: 95 ± 32 million years after the first solids, Jacobson et al. 2014 [1504.01421](https://arxiv.org/abs/1504.01421); within about 60, Barboni et al. 2017;
between 4.43 and 4.53 billion years ago, Nimmo et al. 2024 (the last two read as abstracts). In these runs crashes that can leave a moon come mostly in the first 10 million years, soon after the gas is gone.

## Left out, and how much it matters
- **Planets drift through the gas** (migration). Its speed and even its direction are not settled. Here planets stay where they form. Hot Jupiters and tight chains of super-Earths cannot appear. This is the largest gap.
- **Growth from pebbles**, which may make cores faster, and **viscous flow** of the disc.
- **Resonances**, and stretch beyond first order.
- **Dust to rocks 10 km wide**: grains stop at millimetres to centimetres (Blum 2018 [1802.00221](https://arxiv.org/abs/1802.00221), read as abstract). How they get further is not known; we start after that.
- **Uranus and Neptune**: cores that far out grow too slowly here, as in the papers.
- About half of the solids stay behind as small rock beyond the giants after 200 million years. Real belts lose most of it by grinding to dust, which is not in the model. Small bodies thrown to orbits hundreds of AU wide are real physics, but their number is not tested.
