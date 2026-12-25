# Credits and sources: the controls (src/ui)

No code was copied or adapted from outside the project. The typeface is DINish (SIL Open Font License 1.1), already in
`public/fonts` and loaded through `src/fonts.css`.

## Numbers used in the words

- Mass of the Moon 7.342 × 10²² kg, Earth 5.9722 × 10²⁴ kg, Jupiter 1.8982 × 10²⁷ kg: NASA planetary fact sheets,
  https://nssdc.gsfc.nasa.gov/planetary/factsheet/ . The Sun's mass comes from `src/types.ts` (`SUN_KG`).
  Used in `weighs()` in `src/ui/ui.ts` ("Weighs 1.13 times as much as Earth").
- Mean distances of the planets from the Sun in AU (Mercury 0.387, Venus 0.723, Earth 1, Mars 1.524, Jupiter 5.203,
  Saturn 9.555, Uranus 19.2, Neptune 30.1): the same fact sheets. Used in `whereabouts()` ("between Mars and Jupiter").
- A black hole's weight from its size uses `holeMass()` from `src/physics/experiments.ts`; the 6-radii least distance in
  the black hole's sentence repeats the rule in that file.
- The Sun's radius 695,700 km and Earth's 6,371 km (ratio 109.2), for "times as wide as Earth": IAU 2015 Resolution B3
  and the fact sheets above.

## How the film of an experiment is drawn (our own choices, not measurements)

- Height: log of the distance from the main star (or from the planet, where only its surroundings matter). The lower edge is a third of the smallest distance at the start, never less than 1/25 of the
  innermost planet's (beside a planet: its surface); the upper edge is 1.7 times the largest. What is farther out or closer in stays at the edge.
- Width: seconds of watching, not years. The bar stands for 30 seconds and makes room by half each time it is full.
- A line that goes up and down faster than the bar can show becomes a band from the least to the greatest distance.

## How the ribbon is drawn (our own choices, not measurements)

- Colour: `starColor(T)` from `src/physics/star.ts`, turned from linear light into screen values (sRGB curve, IEC 61966-2-1).
- Thickness: log of the radius. Anything under 0.7 solar radii is a thread of 1.2 to 2 px; from 0.7 to 2000 solar radii it
  grows from 2 px to the full height of the strip.
- Time is stretched: each living stage gets at least 7.5% of the width, the rest is shared by the fifth root of how long
  the stage lasts, and the remnant gets a fixed fifth (on log time, so that its cooling shows). True ages are printed.
- The strip ends at 500 billion years, or at four times the star's life rounded up to 1, 2 or 5 followed by zeros, if that is longer.
- Speeds of time on the dial go in steps of 1, 3, 10 of each unit, from 1 hour to 100 million years a second.
