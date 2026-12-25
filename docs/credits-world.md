# Sources: gravity, meetings, experiments, facts

Files: `src/physics/world.ts`, `src/physics/experiments.ts`, `src/physics/facts.ts`, `tests/world.test.mjs`, and `tests/check-world.mjs`: a
second, plain integrator written on its own, to compare with.

## Copied numbers and code
- **Dormand-Prince 8(5,3) coefficients** (the tables `CS`, `AS`, `BS`, `E5`, `E3` in `world.ts`), from SciPy 1.18.1,
  `scipy/integrate/_ivp/dop853_coefficients.py`, after DOP853 by E. Hairer and G. Wanner: Hairer, Norsett, Wanner,
  *Solving Ordinary Differential Equations I*, 2nd ed., Springer 1993. The stepping code here is our own. SciPy licence:

  > Copyright (c) 2001-2002 Enthought, Inc. 2003, SciPy Developers. All rights reserved. Redistribution and use in source and
  > binary forms, with or without modification, are permitted provided that the following conditions are met: 1. Redistributions of
  > source code must retain the above copyright notice, this list of conditions and the following disclaimer. 2. Redistributions in
  > binary form must reproduce the above copyright notice, this list of conditions and the following disclaimer in the documentation
  > and/or other materials provided with the distribution. 3. Neither the name of the copyright holder nor the names of its
  > contributors may be used to endorse or promote products derived from this software without specific prior written permission.
  > THIS SOFTWARE IS PROVIDED BY THE COPYRIGHT HOLDERS AND CONTRIBUTORS "AS IS" AND ANY EXPRESS OR IMPLIED WARRANTIES, INCLUDING, BUT
  > NOT LIMITED TO, THE IMPLIED WARRANTIES OF MERCHANTABILITY AND FITNESS FOR A PARTICULAR PURPOSE ARE DISCLAIMED. IN NO EVENT SHALL
  > THE COPYRIGHT OWNER OR CONTRIBUTORS BE LIABLE FOR ANY DIRECT, INDIRECT, INCIDENTAL, SPECIAL, EXEMPLARY, OR CONSEQUENTIAL DAMAGES
  > (INCLUDING, BUT NOT LIMITED TO, PROCUREMENT OF SUBSTITUTE GOODS OR SERVICES; LOSS OF USE, DATA, OR PROFITS; OR BUSINESS
  > INTERRUPTION) HOWEVER CAUSED AND ON ANY THEORY OF LIABILITY, WHETHER IN CONTRACT, STRICT LIABILITY, OR TORT (INCLUDING NEGLIGENCE
  > OR OTHERWISE) ARISING IN ANY WAY OUT OF THE USE OF THIS SOFTWARE, EVEN IF ADVISED OF THE POSSIBILITY OF SUCH DAMAGE.
- **astronomy-engine 2.1.19** (MIT, Don Cross, https://github.com/cosinekitty/astronomy): Jupiter's moons, and everything for dates
  more than 40 years from 2026. Not copied, used as a package.
- **Starting state of the planets, the Moon and Titan**: JPL Horizons, https://ssd.jpl.nasa.gov/horizons/ (DE441; sat441l for
  Titan), vectors for JD 2461398.5 TDB, centre 500@0, ecliptic of J2000. The test compares with Horizons for JD 2465051.

## Masses and sizes
- GM of the Sun and planets: JPL DE440 (Park et al. 2021). Moons: JPL satellite ephemerides (jup365, sat441). Mean radii: IAU 2015 report.
- Titan's mean period 15.945448 days: https://ssd.jpl.nasa.gov/sats/elem/

## Physics, and what is simplified
- **Relativity near ordinary bodies**: potential -GM/r (1 + 3GM/(c2 r)), Nobili and Roxburgh 1986. It turns an orbit by exactly the right
  amount (Mercury's 43 arcsec a century), but not every effect of relativity is in it.
- **Black holes**: Paczynski and Wiita 1980, -GM/(r - rs). Last stable orbit at 3 rs is exact, speeds and times very near the hole are
  not. Speeds are kept below c by our own smooth limit, which does nothing below 0.1 c. A body counts as swallowed at 1.1 rs. The speed
  in the log is what somebody hovering at that spot would measure. Holes do not spin and send out no gravitational waves.
- **Gravity travels at c**: only for a body that is *removed*. When a body is added, or a mass is changed, all others feel it at once.
- **Breaking up**: planets and moons inside the fluid Roche distance 2.44 r (M/m)^(1/3); stars inside r (M/m)^(1/3). They need time to come
  apart: the strain grows at sqrt((d_Roche/d)^3 - 1) x sqrt(Gm/r^3), and the body is gone after 2.5 e-folds (stars: 1). The numbers 2.5 and 1
  are our choice; this is why the falling Moon arrives in one piece, and Earth reaches the Sun whole.
- **Collisions**: more energy than 0.6 Gm2/r (planets) or 1.5 Gm2/r (stars) of both together: both are gone. Else they merge and lose mass in
  proportion, after Leinhardt and Stewart 2012 (ApJ 745, 79). Two white dwarfs above 1.44 Suns blow up (type Ia, 1.2e44 J). A neutron
  star above 2.2 Suns becomes a hole.
- **A small hole in a big body**: lighter than 1% of a star, it sinks in and the star goes on (eating it would take very long: Bellinger et
  al. 2023, ApJ 959, 113). Lighter than 10% of a planet, it eats the planet at once here, which is far too fast.
- **Loose rock**: test pieces that feel all bodies and pull on nothing, so no new moon can form from them. The mass that is bound to the
  body that did the breaking is given to that body at once. Close to a planet or hole pieces bump into each other: modelled as a loss of
  up-and-down and in-and-out motion over 20 turns (it keeps the turning), and in discs round holes a slow loss of turning over 600 turns.
  Those two numbers are our choice.
- **A hole's meal**: pieces count as eaten when their closest point is inside 4 rs (the exact capture limit for slow matter) or, for tiny
  holes, inside 1% of the Roche distance for rock.
- **Moons at high speed of time** ride Kepler orbits when nothing disturbs them. Jupiter's flattening is left out, so Io's place along its
  orbit is wrong by about 100 degrees after 10 years; its orbit stays right.
- **Life**: a x M constant for slow loss; tides on giants after Zahn 1977 as used by Schroder and Smith 2008 (MNRAS 386, 155). Whether the
  real Sun will swallow Earth is not settled: small changes in the Sun's mass loss decide it.
- Not in it: drag of a star's gas on a planet that grazes it, the pull of the gas thrown out by a supernova, asteroids, Charon and Triton.

## Real stars in "Put another star in the Sun's place"
Mass and radius in Suns, temperature in K, light in Suns.

| Star | Mass | Radius | T | Light | Source |
|---|---|---|---|---|---|
| Proxima Centauri | 0.1221 | 0.162 | 2833 | 0.001567 | Kervella+ 2017 (mass); Anugu+ 2026 (size, T); Pineda+ 2021 (light) |
| Sirius A | 2.063 | 1.7144 | 9845 | 24.74 | Bond+ 2017; Davis+ 2011 (T) |
| Vega | 2.15 | 2.418 to 2.726 (2.52 used) | 8910 to 10070 (9500 used) | 47.2 | Monnier+ 2012 |
| Rigel | 21 | 74.1 | 12100 | 120,000 | Shultz+ 2014; Baines+ 2017; Przybilla+ 2010; Moravveji+ 2012 |
| Betelgeuse | 17.75 (16.5 to 19) | 764 | 3600 | 87,100 | Joyce+ 2020 |
| VY Canis Majoris | 17 (+-8) | 1420 | 3490 | 270,000 | Wittkowski+ 2012 |
| Sirius B | 1.018 | 0.008098 | 25369 | 0.02448 | Bond+ 2017 |
| Crab pulsar | 1.4 (assumed) | 12 km (assumed) | 1.6 million, an upper limit | 1.76, heat of the surface only | Becker and Aschenbach 1995 (T) |
| Cygnus X-1 | 21.2 | horizon | | 0 | Miller-Jones+ 2021; newer work (Ramachandran+ 2025) says 14 to 17.5 |

Read through the Wikipedia pages of these stars on 2026-12-24, which cite the papers above; the papers themselves were not opened.
UY Scuti was left out: newer work makes it smaller (909 Suns wide) than VY Canis Majoris. The Crab pulsar's wind carries about 100,000 times
the Sun's power and would strip the planets; that is not modelled.
Sagittarius A*: 4.3 million Suns (GRAVITY 2022). M87*: 6.5 billion Suns (EHT 2019).

## Other numbers
- Figure of eight for three stars: Moore 1993; Chenciner and Montgomery 2000 (Annals of Mathematics 152, 881).
- Made-up stars and Jupiter as a star: rounded main-sequence power laws; the smallest stars after TRAPPIST-1 (0.09 Suns, 2566 K). The
  exact limit for shining, 0.078 Suns, is known to a few thousandths.
- Temperatures today: NASA planetary fact sheets, scaled with the sunlight of a whole turn (for orbits close to a circle) to the power
  1/4. The heat from inside the planets (rounded) is part of the measured value and does not change with the light.
- Lightest black holes known: about 3.6 Suns (GW230529, 2.5 to 4.5), https://en.wikipedia.org/wiki/GW230529
- Hawking temperature 6.17e-8 K for one Sun. Dinosaur impact: 3e23 J (Chicxulub, order of magnitude).

## The three-body problem (`three-body` in `src/physics/experiments.ts`, `src/physics/twin.ts`, tests in `tests/twin.test.mjs`)
- *Let go from rest*: masses 3, 4 and 5 at the corners of a 3-4-5 triangle ([Burrau 1913; Szebehely and Peters 1967](https://ui.adsabs.harvard.edu/abs/1967AJ.....72..876S/abstract)). Here 0.6, 0.8 and 1 Sun, white dwarfs (small, so that they do not touch), 1 AU
  per unit of length. Checked against a second program (Dormand-Prince, tolerance 1e-13, Newton only): closest meeting 0.000414 at 15.830, and the places at 10, 20 and 30 units of time to 0.02. After that the last digits decide. With Einstein's part and 1 AU per unit it goes another way than the
  published solution (there the lightest star is thrown out).
- *A perfect triangle*: Lagrange 1772; three times one Sun, 0.5 AU from the middle. It is not stable for equal masses: the difference grows a hundredfold every half year here.
- *With Earth among them*: made up, picked from about 2,000 tries for a short, rich story: Earth falls into the Sun after 24.1 years; with one star moved by 1,000 km the runs part after about 15 years, and Earth is thrown out after 36.5 years. The same at 20, 47, 60 and 144 pictures a second.
- The second run: the same laws, one star moved along x. `World.fine` sets the tolerance to 1e-14 for this experiment. With no move at all the two runs still differ, because they take other steps: 0.1 km after 13 years for Earth, 24 km after 12 years from rest, nothing for the triangle. So a move of
  1,000 km counts a hundred times more at least, and 1 km would mean nothing for the start from rest: there the page takes 1,000 km as the least.
- 1,000 km is 0.07 % of the Sun's width.
