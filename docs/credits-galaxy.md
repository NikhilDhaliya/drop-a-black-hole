# The Milky Way from outside: sources

| What | Where | Source | Licence |
| --- | --- | --- | --- |
| The 157 globular clusters: place in the sky, distance, brightness | `CLUSTERS` in `src/scene/galaxy.ts` | Harris, W.E. 1996, AJ, 112, 1487, [catalogue of Milky Way globular clusters](https://physics.mcmaster.ca/~harris/mwgc.dat), 2010 edition | Its own terms, not MIT: free for everybody; whoever passes it on must name that website as the source and may not charge a fee for it. Cut down to four numbers per cluster. One cluster (GLIMPSE02) has no measured brightness and is drawn faint |
| Random numbers in the shaders | `src/scene/noise.ts`, and `h42`, `h43` in `src/scene/galaxy.ts` | [Hash without Sine](https://www.shadertoy.com/view/4djSRW) by David Hoskins | MIT |
| The error function used to add up the bulge's light | `erfa` in `src/scene/galaxy.ts` | Abramowitz and Stegun, Handbook of Mathematical Functions, formula 7.1.27 | A formula, no licence needed |

No picture of the galaxy is used. No code was copied except the hash above. The way a sheet draws its own smaller picture first is this project's own (`src/scene/blast.ts`).

## Measured values
- Sun to the centre: 26,670 light years (8,178 pc, with errors of 13 and 22 pc). GRAVITY Collaboration 2019, [A&A 625, L10](https://arxiv.org/abs/1904.05721).
- Sun above the middle of the disc: 68 light years (20.8 pc, error 0.3 pc). Bennett and Bovy 2019, [arXiv:1809.03507](https://arxiv.org/abs/1809.03507).
- The centre is the radio source Sagittarius A*: right ascension 17h 45m 40.04s, declination -29° 00' 28.1". Reid and Brunthaler 2004, [ApJ 616, 872](https://arxiv.org/abs/astro-ph/0408107).
- The plane of the disc and its north: `GALACTIC_NORTH` in `src/scene/sky.ts`, tilted by 0.1° so that the Sun sits 68 light years above the plane.
- Spiral arms: Reid et al. 2019, [arXiv:1910.03357](https://arxiv.org/abs/1910.03357), table 2. Each arm is a spiral with a kink, ln(R / R_kink) = -(angle - angle_kink) tan(pitch):

| Arm | Measured over (angle round the centre, 0° = toward the Sun) | Kink at | Pitch inside / outside the kink | Width |
| --- | --- | --- | --- | --- |
| Norma | 5° to 54° | 18°, 14,500 ly (4.46 kpc) | -1.0° / 19.5° | 460 ly |
| Scutum-Centaurus | 0° to 104° | 23°, 16,000 ly (4.91 kpc) | 14.1° / 12.1° | 750 ly |
| Sagittarius-Carina | 2° to 97° | 24°, 19,700 ly (6.04 kpc) | 17.1° / 1.0° | 880 ly |
| Local Arm (ours) | -8° to 34° | 9°, 26,900 ly (8.26 kpc) | 11.4° | 1,010 ly |
| Perseus | -23° to 115° | 40°, 28,900 ly (8.87 kpc) | 10.3° / 8.7° | 1,140 ly |
| Outer | -16° to 71° | 18°, 39,900 ly (12.24 kpc) | 3.0° / 9.4° | 2,120 ly |

  Arms grow wider outward: width = 336 + 36 (R - 8.15) pc, R in kpc (same paper).
- Disc, bulge and bar: Bland-Hawthorn and Gerhard 2016, [arXiv:1602.07702](https://arxiv.org/abs/1602.07702).
  - Thin disc: its light falls to 1/e every 8,500 light years outward (2.6 kpc, error 0.5) and every 980 light years upward (300 pc, error 50).
  - Thick disc: 6,500 light years outward (2.0 kpc), 2,900 light years upward (900 pc), 12% of the thin disc's stars per area at the Sun.
  - Bulge: a box whose long side lies 27° from the line Sun to centre; its near end is ahead of the Sun in the direction the galaxy turns. Sizes 2,280 : 1,440 : 590 light years (0.70 : 0.44 : 0.18 kpc), from Wegg and Gerhard 2013, [arXiv:1308.0593](https://arxiv.org/abs/1308.0593). It holds 30% of the stars' mass.
  - Long bar: half length 16,300 light years (5.0 kpc, error 0.2), 28° to 33° from the line Sun to centre (30° here), from Wegg, Gerhard and Portail 2015, [arXiv:1504.01401](https://arxiv.org/abs/1504.01401).
  - Halo of old stars: measured to thin with the distance to the power 2.5 out to about 80,000 light years (25 kpc) and 3.7 to 5 beyond, flattened to 0.65. Drawn here with the power 3 everywhere, out to about 300,000 light years.
- Dust: a thin layer, about a third as thick as the stars' disc and thicker outward; the gas is densest about 13,000 to 16,000 light years from the centre and there is little inside 7,500 light years. Li et al. 2018 (LAMOST), Bland-Hawthorn and Gerhard 2016.
- The galaxy turns clockwise seen from its north; the bar's ends and the arms trail.

## Real or made up
- **Measured:** the numbers above, the 157 clusters, and the arm pieces in the table. They cover only the side of the galaxy we can see, about a third of the way round.
- **Filled in:** the far side. Nobody has measured the arms there. Each arm is run on as a spiral of the same kind: Scutum-Centaurus at 11°, Sagittarius-Carina at 12° inward and about 10° outward, Perseus at its measured pitches, and Norma is joined to the Outer arm, which is one common reading and not a settled one. The far side is drawn as rich as the near side.
- **Noise, not data:** every cloud, dust thread, knot of pink gas, feather between arms, and the fine clouds that appear when you come close. They are placed by fixed random numbers, so they are the same on every visit. The single lights are random draws that follow the arms, the disc and the bulge; only the clusters are real.
- **Chosen for the eye, not true:**
  - The disc's light is drawn fading every 14,100 light years outward instead of every 8,500, or the outer arms would be too dark to see next to the middle.
  - Bright parts are pressed together, and inside the disc the picture is made dimmer, as an eye would adapt.
  - Old stars nearer than about 1,300 light years, and blue stars nearer than about 3,900 light years, give no glow: from there they would be seen one by one.
  - Dust lanes are drawn 1.8 times darker from outside than the dust near the Sun is, and 0.85 times from inside.
  - Pink gas is far brighter than in truth, as in long-exposure photographs.
  - Young stars are put in a layer half as thick as the dust.
  - The single lights are far brighter than single stars would be. Read them as bright star clusters.
  - The disc is ended softly near 64,000 light years (19.5 kpc). No firm edge has been measured.
- **Left out:** the warp and the flare of the outer disc, the X shape of the bulge, the two small arms 3 kpc from the centre, the small disc of stars at the very centre, the star streams, and the dwarf galaxies around ours.
