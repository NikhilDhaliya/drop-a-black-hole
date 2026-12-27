# The asteroids

`src/physics/belt.ts` (orbits), `src/physics/pulls.ts` (where the heavy bodies were), `src/scene/swarm.ts` (the graphics chip). Tests: `tests/belt.test.mjs`, `tests/pulls.test.mjs`.

**Not ready to publish.** The orbits are drawn by lot, and the numbers they are drawn from have no source yet. They are to be replaced by the real list of the Minor Planet Center; the format (12 bytes for one orbit) is made for it.

## Worked out
- As long as nothing is changed every asteroid goes along its orbit round the Sun (Kepler). Jupiter's pull on it is then left out; over the years a visitor watches it would not show.
- After that every one is pulled by the Sun, by whatever was brought in, and by the planets whose pull is more than 1/25,000 of the Sun's. It follows its exact orbit round the body that pulls it most (universal variables; Laguerre and Conway 1986), and the others push it at every step.
- Close to a hole gravity is stronger than Newton's (Paczyński and Wiita 1980). What comes nearer than light allows is gone, and so is what hits a star or a planet.
- Checked against the page's own gravity (`tests/check-belt.mjs`), 40 asteroids each, distance between the two after the time given: a hole of 5 Suns passing by at 4 AU, 3.2 years: middle 0.004 AU, worst 0.02; a star like the Sun passing at 3 AU, 7.5 years: middle 0.03 AU, nine of ten under 0.12; the few beyond that passed something heavy so closely that the least difference grows.

## Left out
- They do not pull back, nor on each other, and they do not collide.
- Gravity travels at once, except in what the page itself works out for the planets.
- When time runs at tens of years a second, the place of a planet within its turn is only roughly right for them, and fewer of them are shown: as many as the graphics card can follow.

## Drawn by us
- A real asteroid belt is almost empty: from inside it no eye would see one. Each is drawn as a dot, millions of times too large, and as bright as suits the picture.
- Colours: warmer inside, greyer outside, because stony ones are common near Mars and dark ones with carbon farther out. How bright each one is, is by lot: a few large ones, very many small ones.

## Still to be sourced (now by lot)
How many belong to each zone, how stretched and tilted their orbits usually are there, how wide the gaps are that Jupiter keeps empty, and how the Trojans are spread.
