# The asteroids

`src/physics/belt.ts` (orbits), `src/physics/pulls.ts` (where the heavy bodies were), `src/scene/swarm.ts` and `src/scene/kepler.ts` (the graphics chip), `src/scene/belt-worker.ts` (reads the files), `tools/belt.mjs` (makes the files out of the list). Tests: `tests/belt.test.mjs`, `tests/pulls.test.mjs`, `tests/check-belt.mjs`. All pages below were opened on 27 December 2026.

## Measured
- **The orbits.** The MPC Orbit Database of the Minor Planet Center, [the list of 26 December 2026](https://www.minorplanetcenter.net/iau/MPCORB.html): 1,604,103 asteroids, the number that also stood on [its front page](https://www.minorplanetcenter.net/). By [its own count](https://www.minorplanetcenter.net/mpc/summary) about 92 in 100 are in the main belt. Gaps, Hildas and Trojans are not put in by us. They are in the list.
- **How bright.** The magnitude H in the same list. It follows from the width and from how light the ground is: width in km = 1329 / √(share of light thrown back) × 10^(−H/5) ([Masiero and others 2011](https://arxiv.org/abs/1109.4096)). A dot is as bright as its asteroid is wide, all taken as equally light ground.
- **How many are stony, how many dark.** At 2 AU 4 stony ones to 1 dark one, at 3.5 AU 1 to 3 ([Ivezić and others 2001](https://arxiv.org/abs/astro-ph/0105511)). In between a straight line. Farther out all are dark: beyond 3.5 AU no stony ones were found ([DeMeo and Carry 2013](https://arxiv.org/abs/1307.2424)). Which one is which is by lot, because for most of them nobody has measured it.
- **How empty it is.** From one asteroid wider than a mile to the next it is about 1.9 million miles, 3 million km ([NASA](https://science.nasa.gov/mission/dawn/faq/)).

## Worked out
- As long as nothing is changed every asteroid goes along its orbit round the Sun (Kepler), from the place the list gives for 9 June 2026. The pull of the planets is then left out, except for the next point.
- **In step with Jupiter.** Trojans stand about 60° before and behind Jupiter ([Emery and others 2015](https://arxiv.org/abs/1506.01658)). Hildas go round three times while Jupiter goes round twice. Without Jupiter's pull they would lose that place within some hundred years. So all with a half axis from 5 to 5.4 AU swing about Jupiter's own pace, once in 148 years (measured ones: [about 150](https://arxiv.org/abs/1303.2900)), and those from 3.9 to 4.05 AU about the pace of the Hildas, once in 270 years (Hilda herself: 260, [Alfvén and Arrhenius 1976](https://ntrs.nasa.gov/citations/19770006016)). One swing time for all is our shortcut.
- **Checked against NASA's own places** ([JPL Horizons](https://ssd.jpl.nasa.gov/horizons/)): Ceres, Vesta, Eros and Hilda at the end of 2026 are at most 0.004 AU off; ten years later Ceres, Achilles and Agamemnon at most 0.06 AU, Hilda 0.09.
- Once something is changed, every one is pulled by the Sun, by whatever was brought in, and by the planets whose pull is more than 1/25,000 of the Sun's. It follows its exact orbit round the body that pulls it most (universal variables; Laguerre and Conway 1986), and the others push it at every step.
- Close to a hole gravity is stronger than Newton's (Paczyński and Wiita 1980). What comes nearer than light allows is gone, and so is what hits a star or a planet.
- Checked against the page's own gravity (`tests/check-belt.mjs`), 40 asteroids each, on a computer without a graphics card, which takes longer steps than a usual one: a hole of 5 Suns passing at 4 AU, 2.5 years: the middle one 0.015 AU off, nine of ten less than 0.044; a star like the Sun passing at 3 AU, 6 years: 0.06 to 0.08 and 0.39 AU (0.047 and 0.38 when time runs at a quarter of the speed). The few beyond that passed something heavy so closely that the least difference grows.

## The files
- 13 files, 13.9 MB, `public/data/asteroids-2026-12-26/`, the brightest asteroids in the first. The page loads as many as the graphics card can follow, on slow lines two.
- 1,603,623 of the 1,604,103 are in them. The 480 with a half axis over 100 AU are left out: so long an axis does not fit the short form.
- 1,805 orbits are given for another day than the rest. They were brought to the same day along their ellipse. 274 have no magnitude in the list (130 nothing, 144 the number 99.99) and count as faint ones, magnitude 22.
- Rounded to 68 bits for each. That moves a place in the main belt by about a thousandth of an AU, and beyond Neptune by about 0.02 AU, 0.17 at most.

## Left out
- They do not pull back, nor on each other, and they do not collide. All of them together weigh about 3 % of our Moon ([Pitjeva and Pitjev 2018](https://arxiv.org/abs/1811.05191)).
- Gravity travels at once, except in what the page itself works out for the planets.
- When time runs at tens of years a second, the place of a planet within its turn is only roughly right for them, and fewer of them are shown.
- How well an orbit is known differs very much ([what the MPC's U means](https://www.minorplanetcenter.net/iau/info/UValue.html)). The page does not say which ones are uncertain.
- More are found every day. The page keeps the list of its date until `tools/belt.mjs` is run again.

## Drawn by us
- A real asteroid belt is almost empty: from inside it no eye would see one. Each is drawn as a dot, millions of times too large, and as bright as suits the picture: never more than six times as bright as one of magnitude 17, never less than a quarter as bright.
- Those beyond Neptune are far fainter in truth. They have a brightness of their own here, so that they can be seen at all. The two gaps in their ring are not real either: there the Milky Way stands behind them, and the searches keep away from its many stars ([Shankman and others 2017](https://arxiv.org/abs/1706.05348)).
