# A black hole goes straight through Earth: sources, checks, what is left out

Code: `src/scene/wreck.ts` (reads the file, draws it). Data: `public/data/wreck-earth.bin`, 2.9 MB. Tests: `tests/wreck.test.mjs`. The calculation was made beforehand with our own program
(`tools/wreck/sph.c`; how to run it stands at its top); no outside code was copied. `check.mjs` beside it prints the numbers below; `node pack.mjs DIR/run.snap frames.json out.bin` makes the file of the page.

## What happens
A hole of 1.127 Earth masses, 1 cm in radius, falls from rest at 192,200 km and passes 11 km beside the middle of the Earth. Minute 0 is the moment it is 6,371 km from the middle.
- The ground rises towards it by 2,800 km and meets it 3 minutes earlier. The hole needs about 14 minutes to cross; the whole Earth is drawn out and squeezed along its path.
- Ten minutes after contact, squeezed and hit by shock waves, half of the Earth's matter is hotter than 17,000 K; it cools again as it spreads. After an hour about half of the matter is vapour.
- After 90 minutes 0.23 Earth masses lie within 5,000 km of the hole, 0.28 within 10,000 km. After three hours a tenth of the Earth is gone for good. The rest stays bound: 0.29 close to the hole (within 10,000 km), 0.55 thrown out behind and bound to fall back, half of that within about ten hours.

## The calculation
- Smoothed particle hydrodynamics, 40,000 pieces of 1.5e20 kg, each about 300 km wide at first; they pull each other (a tree of cells, with quadrupoles) and press on each other (about 92 neighbours, Wendland kernel, shock viscosity α 1.5, β 3 with Balsara's switch). One time step for all: 4.8 s during the fall, then about 0.5 s, at the shortest 0.03 s.
- Matter: Tillotson's law for iron (Benz and others 1987) and olivine rock (Marinova and others 2011), numbers from table A1 of [Reinhardt and Stadel 2017](https://arxiv.org/abs/1701.08296). Iron core 32.5% of the mass. No pull between torn pieces (negative pressure is cut off, as they do).
- Temperature is not part of that law. It is worked out from the heat left after squeezing is taken off, with a heat capacity of 1,190 J/kg/K (rock) and 449 (iron); where matter has room it boils near 3,000 K and first uses its heat for that.
- The Earth begins layered and at rest: rock 1,600 to 2,700 K (Katsura and others 2010), core 4,050 K at its top (Anzellini and others 2013) to 6,350 K in the middle, turning once a day. The hole starts at 6 Earth radii with the speed of its fall; the tide it has raised before that (0.9% of a radius) is left out.
- The hole pulls and is pulled. Within 560 km its pull is softened (a spline, 200 km), because the pieces are not finer than that. Farther away it is exact.

## Checks
| | here | known or expected |
|---|---|---|
| Earth's radius, layers worked out | 6,495 km; the settled pieces reach 6,240, so their edge is near 6,380 | 6,371 |
| Pressure in the middle; at the core's edge | 415; 136 GPa | 364; 136 (PREM, Dziewonski and Anderson 1981) |
| Density in the middle | 14,800 kg/m³ | 13,100 |
| Core radius | 3,316 km | 3,480 |
| Left alone for an hour (20,000 pieces) | outermost piece moves 1 km, layers keep density and heat within 1% | at rest |
| Two points, 6,371 km apart | 3,808 s after the start, 16.27 km/s | 3,820 s, 16.04 km/s (the raised ground pulls a little more) |
| Stretch by the tide before the contact, against a formula with nothing left free (a fluid ball of the same turning moment as one swing, Radau and Darwin) | 6% more than the formula at 24,000 km, 10% at 13,000, 16% at 10,000 | the formula is for small tides; close by the ground runs ahead of it |
| The raised ground flies free and meets the hole | when that is 9,180 km from the middle | 9,600 km for a loose stone from the same ground |
| Energy over 4 hours | changes by 0.085e30 J of 238e30 (0.04%) | 0 |
| Common middle | moves less than 2 km | 0 |

- Half the pieces (20,000) give the same picture: hole after an hour at 12,212 instead of 12,298 km, 0.226 instead of 0.224 Earth masses within 5,000 km of it, gone for good 0.084 in both. The amount of vapour differs by 0.01.
- Run again from the start for a check, with 8,000 pieces: the same shares near the hole within 0.01 after an hour (within 5,000 km 0.229), gone for good 0.084, the hole at 12,043 km. The count of what is tied to the hole alone, not to both together, swings by 0.1 and more from run to run, so it is not used here.
- Half the shock viscosity (8,000 pieces): shares near the hole within 0.01, gone for good 0.09 to 0.12 instead of 0.08 to 0.09, vapour 0.05 less at an hour.
- A start twice as far away (12 Earth radii, 8,000 pieces): after the contact the same within 0.02, but the ground meets the hole 0.9 minutes later, 2.6 instead of 3.5 minutes before minute 0. So "3 minutes" is good to about one minute.
- The two began at rest, so together they are bound by 14e30 J and cannot part as a whole. What is gone for good carries 28e30 J away; the rest is bound that much tighter (42e30 J), as it must be.
- Softening of 100 or 400 km instead of 200 changes these shares by less than 0.01 (20,000 pieces; 100 km followed for 40 minutes, 400 km for an hour). With 400 km the ground meets the hole one minute later.

## What the hole swallows
A piece ends in it only if it comes straight at it, within 4 G M / (c v), about 370 m. That tube through the Earth holds some 4e16 kg, a hundred-millionth of the Earth: nothing for the movement, so it is not counted.
Matter from farther out turns round the hole and has to lose its turning first; how much of it gets in is not known. An upper bound (Bondi and Hoyle, everything that could be caught) would be 0.3 Earth masses in 12 minutes; a disk so thick that light cannot leave it throws most of that out again.
**The heat this would set free is not in the calculation.** Even 4e16 kg could give some 2e32 J, about as much as it takes to pull the whole Earth apart. So the real event may well be more violent than the one shown.

## The file
32 moments between minute −21 and 151, chosen where the movement changes most; in between a smooth curve (cubic). It misses the calculated places by 0.6 picture points on average, 4.6 for the worst tenth at the worst moment. Near the hole distance and direction are followed, not a straight mean. Kept in steps of 14 to 40 km.

## The picture
- The ground is the page's own globe (maps: see the other credits), carried along by the pieces under it. It cracks where it is drawn wider and is gone where the rock below melts, about 1,950 to 2,500 K.
- Colour: a black body of the calculated temperature (Planck, CIE 1931).
- What is dense enough is one surface. What is loose is one cloud: wisps drawn out along the flight, which only add up in thickness. A piece that flies alone is a faint haze and up to nine sparks.

## Made up or left out
- Brightness is squeezed: true light grows about ten thousandfold from 1,300 to 4,000 K. What is hotter than 6,000 K inside is shown at 6,000 to 10,000 K, because one sees only the outside of the vapour.
- The dark skins, the cracks in them and the finer detail of melt, shreds and sparks: noise that is carried along with the rock. The calculation knows nothing smaller than about 300 km. That melt open to space gets a dark skin within seconds is known from lava; how much of it stays closed here is a guess.
- Loose matter is shown cooler than calculated, by a guess: the calculation does not let light carry heat away, and of a cloud one sees the outside, where vapour turns to drops. Below 2,600 K nothing is changed before the skins; loose vapour of 17,000 K is shown as 5,500 K; nothing above 9,000 K. Thin rims are darker still.
- Temperatures near the hole (tens to hundreds of thousands of K) are an upper number: splitting of atoms would use up part of the heat.
- Strength of rock, sea, air, chemistry, magnetic fields, the Moon and the Sun's pull. Shaking and waves of the sea before contact.
- When the page's round globe is handed over, the tide has already raised the ground by 7% of a radius on the near side and 4 to 5% on the far side. That bulge grows in over eight minutes instead of being there at once.
