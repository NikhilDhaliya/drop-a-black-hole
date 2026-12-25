# Two clocks and a black hole: sources, checks, what is left out

Code: `src/physics/clocks.ts`, picture: `src/shows/clocks.ts`, tests: `tests/clocks.test.mjs`. Written from the equations; no outside code was copied.

The clocks are exact general relativity for a hole that spins (Kerr) or does not (Schwarzschild), in the plane of its equator. Lengths in GM/c^2.

## Numbers used
| What | Value | Source |
|---|---|---|
| Speed of light; G x mass of the Sun | 299,792,458 m/s; 1.3271244e20 m^3/s^2 | exact; IAU 2015 resolution B3, [arXiv 1510.07674](https://arxiv.org/abs/1510.07674) |
| Earth: G m; mean radius | 3.986004418e14 m^3/s^2; 6371.0084 km | WGS 84, as used in [Ashby and Nelson 2009](https://tf.nist.gov/general/pdf/2444.pdf); [JPL](https://ssd.jpl.nasa.gov/planets/phys_par.html) |
| A clock on the ground against one far from Earth, the turning of the ground included | slower by 6.969290134e-10 | L_G, exact by definition, IAU 2000 resolution B1.9 |
| Path of a GPS satellite | 26,564 km from the middle (3.919 on the dial) | half a star day per round; Ashby 26,561.75 km |
| S2: hole, size and shape of its path | 4.2996e6 Suns; 0.12502 arc seconds at 8,275.9 parsec; 0.88444 | GRAVITY 2024, [arXiv 2409.12261](https://arxiv.org/abs/2409.12261), the same numbers as in `places.ts` |
| S2: closest in May 2018 | 120 AU, 7,650 km/s, redshift 200 km/s | GRAVITY 2018, [arXiv 1807.09409](https://arxiv.org/abs/1807.09409); a second team: Do and others 2019, [arXiv 1907.10731](https://arxiv.org/abs/1907.10731) |
| S2: its mass | 13.6 (+2.2, -1.8) Suns, "14" on the screen | Habibi and others 2017, [arXiv 1708.06353](https://arxiv.org/abs/1708.06353) |
| M87* | 6.5 +- 0.7 billion Suns | [Event Horizon Telescope 2019, paper I](https://doi.org/10.3847/2041-8213/ab0ec7) |
| M87*: does it spin? | yes, nobody knows how fast. 90% in the show is a choice | Cui and others 2023, Nature 621, 711, [arXiv 2310.09015](https://arxiv.org/abs/2310.09015) |
| Sagittarius A*: how fast does it spin? | nobody is sure: at most 10% of the limit, or about 90%. 99.8% in the show is a choice | Fragione and Loeb 2020, [arXiv 2008.11734](https://arxiv.org/abs/2008.11734); Daly and others, [arXiv 2310.12108](https://arxiv.org/abs/2310.12108) |
| The fastest spin falling gas allows | 99.8% of the limit | [Thorne 1974](https://ui.adsabs.harvard.edu/abs/1974ApJ...191..507T/abstract) |
| The film's hole | 100 million Suns, spin 1 - 1.3e-14 of the limit, worked out by Kip Thorne for the film | Opatrny, Richterek and Bakala 2016, [arXiv 1601.02897](https://arxiv.org/abs/1601.02897); Schnittman 2019, [arXiv 1910.00940](https://arxiv.org/abs/1910.00940) |
| Fastest thing built | 192 km/s, Parker Solar Probe | [Guinness World Records](https://www.guinnessworldrecords.com/world-records/66135-fastest-spacecraft-speed) |
| What tears a person | as in `fall.ts` | `docs/credits-fall.md` |

## Equations
- Circles, their clock rate, turning and speed, and the last circle that holds: Bardeen, Press and Teukolsky 1972, [ApJ 178, 347](https://ui.adsabs.harvard.edu/abs/1972ApJ...178..347B/abstract).
  Written in r - 1 and 1 - spin, so that the film's hole does not drown in rounding.
- The way: free fall on the path that touches both circles. Its energy and turning follow from "no motion in or out" at both ends; both clocks and the angle are integrals along it.
- Pull from head to feet: Marck 1983 in the form of Mummery 2023, [arXiv 2312.00557](https://arxiv.org/abs/2312.00557). On every last circle it is 3/r^3.
- GPS and S2: the first order of the same theory. Only the difference of the two clocks is added up.
- Light's climb: straight along the shortest way out in the equator's plane, no turning of its own.
- Where a lamp near the hole is seen: Poutanen 2020, [arXiv 1909.05732](https://arxiv.org/abs/1909.05732), eq. 2.
- Fuel: a perfect rocket that turns fuel into light (e to the sum of the pushes, as rapidities). No such engine exists.

## What was checked (`node --test tests/clocks.test.mjs`)
| Number | Here | Published |
|---|---|---|
| Last circle: no spin, 0.9, 0.998, film | 6; 2.3209; 1.237; 1.0000373 | 6; 2.32; 1.24; 1.0000379 (Opatrny and others) |
| Energy freed on the way to it: no spin, 0.998 | 5.72%; 32% | 5.72%; 32% (Thorne) |
| Film: one hour there | 6.97 years against home, 7.06 against far away | 7 years; "roughly 60,000 times" (Schnittman) |
| GPS a day | +38.6 = 45.8 - 7.2 microseconds | 4.4647e-10, which is 38.6 a day (Ashby and Nelson) |
| Where height and speed cancel | 3,170 km up | follows from the two numbers above |
| S2 at its closest | 119.6 AU, 7,750 km/s, 207 km/s | 120 AU, 7,650 km/s, 200 km/s (older mass and distance) |

The way down was calculated a second time from other formulas by plain summing (agrees to 1 part in 100,000 or better); the GPS trip by stepping a satellite through time. Every
dial was run over its range, more than 1,000 trips: no clock runs back, she always ends where home is, no word holds a broken number.

The main numbers were worked out a third time, apart from this code, with 50 digits and straight from the formulas of Bardeen, Press and Teukolsky: circles, rates, pushes, fuel, both clocks on the way, the climb of light, GPS and S2. All agree with the screen.

## Chosen by us
- **Home** is a circle of its own, 60 times as far out as the edge of a hole that does not spin. A clock there runs 1.3% slower than one far from everything. "At home" always means that clock.
- **The trip:** two short, strong pushes each way, free fall between. They take no time here. A real ship with an engine a person can stand would need far longer for such speeds, about a month per 10% of light speed. The panel says so, with the days an engine as strong as Earth's pull would need.
- **The wait:** she can only leave when home will be where she arrives. So the stay is up to one meeting longer than the dial says. The show says so when it matters.
- **The twins** are 25 when they part.
- **In the film's case** the way in and out costs home four more years: on the last stretch she whirls round the hole 10,000 times. That comes from the simple path chosen here; the film does not speak of it.
- **"Both agree about it":** what she sees of the clock at home is the average over one round. Within a round it looks faster while she moves toward it, and slower while she moves away.
- **"890 °C"** is Opatrny's number for a planet on that circle in today's sky glow.

## Drawn differently from what is true
- The hole is drawn as one that does not spin. Its edge and hers are laid on each other, so "how far above the edge" is right and the bending is close, but the lopsided shadow of a fast hole is missing.
- Distances are true up to 3 edge radii and pressed together farther out: home is drawn about five times nearer than it is.
- Home stands still and the picture turns with it.
- She circles slowly enough for an eye. The real time for one round stands in the panel.
- Light crosses the picture in a few seconds. The rings are flashes in the plane of her circle; their speed is chosen, their moment of leaving and their colour are not.
  Because the drawn light is slower, the marks under home's line stand a little late, all by the same amount. Their spacing is true.
  A ring that comes close to the hole is let fade there: that part of the light bends round or falls in, and is not worked out.
  Flashes that would be infrared or radio are drawn in the deepest red. Colour is what the average flash has: the to and fro of her own motion (the Doppler effect of each round) is left out.
- The time line shows the speed of her clock, averaged over about one second of the show, so the four pushes make no hard edges in it.
- Right after they part, her clock is really a little ahead for a while (up to about 0.3%), because she moves more slowly than home does and is hardly any lower. The readings call that "the same".
- Near each other the two clocks are set side by side, about one clock apart, so that both can be read. In truth they meet.
- The hands: at every moment the two speeds stand to each other exactly as the two clocks do. How fast both are shown changes along the way, so that hers still moves.
- Glowing gas is drawn round holes above 100,000 Suns. How much is made up. M87* and Sagittarius A* do have some, seen in radio light.
- For S2, Earth's clock stands beside the orbit; Earth is 27,000 light years away. S2 is a point of light, larger than true.
- The flying clock round Earth goes up on half an oval from the ground. Real rockets do not. Earth does not turn in the picture; the clock on the ground does count its turning.

## Left out
- Paths against the spin, over the poles, and the circles between the last one that holds and the edge: they exist, but the smallest nudge ends them.
- The weight of the ship, waves it sends out, heat and radiation of real gas. Close to a feeding hole that radiation would kill long before the pull does.
- Earth's flattening (it changes GPS clocks by less than one part in a thousand of the effect) and the oval shape of real GPS paths.
- The spin of Sagittarius A* in the S2 case, and the slow turning of the star's path: both change its lost hours by less than 1%.

## Weak points
- The strength of a person is a rough number. The lightest harmless hole goes with its square root only.
- GRAVITY measured slow time and speed together; how the 207 km/s split between them was not measured apart.
- The books and Marck 1983 were read in papers that quote them, not themselves; of Thorne 1974 and Bardeen and others 1972 only the abstract and the quoted formulas.
- That a push takes no time is far from any real engine. It changes the way, not the wait on the circle.
