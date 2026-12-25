# Where the numbers of the real places come from

All of it was looked up on 24 and 25 December 2026. The code is `src/physics/places.ts`, the checks are `tests/places.test.mjs`.
A number after ± is the error the authors give. "arXiv" numbers can be opened at arxiv.org/abs/NUMBER.

**How the orbits are used.** The papers give an ellipse: size a, shape e, tilt i, node Ω, angle ω, the time of closest approach and
the period P. From these the place and speed of each body on the date asked for are worked out. The period and the time are kept; a follows
from P and the masses (only where the paper gives a and no P, it is the other way round). The angle ω is turned forward for the years that
have passed, as general relativity says. Light left these stars long ago; everything is shown as we see it from Earth on that date.

**Checked against what was really seen** (the tests do this): 14 of the 16 stars of the centre within 6 thousandths of an arc second of their published
places, and S2 at three dates (Gillessen 2017, table 5; S29 has a newer orbit, S301 is not in it); ten of their speeds towards or away from us; Sirius B at four dates (Bond 2017,
table 2); the speeds of the HR 8799 planets (Wang 2021, arXiv 2107.06949); the crossings of Kepler-16b in 2009 and 2010. The published orbits of S18 and S31 give speeds
towards us that are up to 200 to 300 km/s away from the measured ones in the same paper; their places on the sky fit. S14 is off by about 100 km/s, S55 by 300 to 600.

**Positions in our sky.** SIMBAD could not be reached (its server was down on both days). Positions come from the papers named below, from the
NASA Exoplanet Archive (planetary systems) and from NED (Sirius, Betelgeuse).

**Looks.** Nobody has photographed the surface of any of these planets. Their pictures are borrowed from planets and moons near us. Sizes that
nobody has measured follow the usual size for the mass: R = 1.008 M^0.279 below 2.04 Earths and M^0.589 above it (Chen and Kipping 2017,
arXiv 1603.08614); for planets like Jupiter, 1 Jupiter.

## The centre of the Milky Way

| What | Value | Source |
| --- | --- | --- |
| Mass of Sagittarius A* | 4.2996 ± 0.0118 million Suns | GRAVITY Collaboration 2024, arXiv 2409.12261 |
| Distance | 8275.9 ± 8.6 pc = 26,992 light years | the same |
| Position | 17h45m40.034s, −29°00′28.216″ | Gordon and others 2023, arXiv 2212.00632 |

Orbits (a in arc seconds, angles in degrees, closest approach in years):

| Star | a | e | i | Ω | ω | closest | P, years | Source |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| S2 | 0.12502 ± 0.00003 | 0.88444 | 134.67 | 228.21 | 66.279 (for 2010.35) | 2018.3789 | from a: 16.05 | GRAVITY 2024 |
| S29 | 0.39025 ± 0.00094 | 0.96880 | 144.24 | 4.926 | 203.68 (for 1977) | 2021.4102 | from a: 88.5 | GRAVITY 2024 |
| S38 | 0.14249 ± 0.00004 | 0.81807 | 168.69 | 122.43 | 40.065 (for 2000) | 2022.6843 | from a: 19.5 | GRAVITY 2024 |
| S55 (S0-102) | 0.10424 ± 0.00005 | 0.72980 | 159.59 | 319.43 | 327.77 (for 2012) | 2009.4738 | from a: 12.2 | GRAVITY 2024 |
| S301 | 0.0830 ± 0.0004 | 0.9825 ± 0.0013 | 123.278 | 76.0 | 294.7 | 2023.119 | from a: 8.68 (paper: 8.69 ± 0.06) | GRAVITY+ 2026, ESO paper eso2612a |
| S1 | 0.595 ± 0.024 | 0.556 ± 0.018 | 119.14 | 342.04 | 122.3 | 2001.80 ± 0.15 | 166.0 ± 5.8 | Gillessen 2017, arXiv 1611.09144 |
| S4 | 0.3570 ± 0.0037 | 0.3905 ± 0.0059 | 80.33 | 258.84 | 290.8 | 1957.4 ± 1.2 | 77.0 ± 1.0 | the same |
| S8 | 0.4047 ± 0.0014 | 0.8031 ± 0.0075 | 74.37 | 315.43 | 346.70 | 1983.64 ± 0.24 | 92.9 ± 0.4 | the same |
| S9 | 0.2724 ± 0.0041 | 0.644 ± 0.020 | 82.41 | 156.60 | 150.6 | 1976.71 ± 0.92 | 51.3 ± 0.7 | the same |
| S12 | 0.2987 ± 0.0018 | 0.8883 ± 0.0017 | 33.56 | 230.1 | 317.9 | 1995.59 ± 0.04 | 58.9 ± 0.2 | the same |
| S13 | 0.2641 ± 0.0016 | 0.4250 ± 0.0023 | 24.70 | 74.5 | 245.2 | 2004.86 ± 0.04 | 49.00 ± 0.14 | the same |
| S14 | 0.2863 ± 0.0036 | 0.9761 ± 0.0037 | 100.59 | 226.38 | 334.59 | 2000.12 ± 0.06 | 55.3 ± 0.5 | the same |
| S17 | 0.3559 ± 0.0096 | 0.397 ± 0.011 | 96.83 | 191.62 | 326.0 | 1991.19 ± 0.41 | 76.6 ± 1.0 | the same |
| S18 | 0.2379 ± 0.0015 | 0.471 ± 0.012 | 110.67 | 49.11 | 349.46 | 1993.86 ± 0.16 | 41.9 ± 0.2 | the same |
| S21 | 0.2190 ± 0.0017 | 0.764 ± 0.014 | 58.8 | 259.64 | 166.4 | 2027.40 ± 0.17 | 37.0 ± 0.3 | the same |
| S31 | 0.449 ± 0.010 | 0.5497 ± 0.0025 | 109.03 | 137.16 | 308.0 | 2018.07 ± 0.14 | 108.0 ± 1.2 | the same |

- **S2 passes at 7,750 km/s here, not 7,650.** The often quoted 7,650 km/s belongs to an older, lighter black hole (4.1 million Suns). With the mass
  of 2024 the closest approach is 119.6 AU at 7,756 km/s.
- **S62 is left out.** The team that found S301 could not confirm its claimed orbit of 9.9 years, nor that of S4711 (same ESO paper).
- **S301** has two possible orbits that are mirror pictures of each other; we show the first of the paper.
- **S29** has a new orbit since 2021; the one in Gillessen 2017 (e = 0.73) is no longer right.
- Mass, size and heat of S1, S2, S4, S8, S9, S12: Habibi 2017, arXiv 1708.06353 (S2: 13.6 +2.2/−1.8 Suns, 5.53 +1.77/−0.79 solar radii,
  28,513 +2,388/−2,923 K).
- S301: 1.1 to 1.5 Suns, 1.4 to 1.6 solar radii, 5.5 times the light of the Sun (its discovery paper). We use 1.3 Suns and 1.5 radii.
- The other nine are worked out from their infrared brightness (Gillessen 2017; S17 from Habibi 2019), compared with S2. Hot stars (S13, S14, S18,
  S29, S31, S55): the mass whose size and heat at 6.6 million years, the age of S2, give that brightness. S55 has no known type; it is taken as hot.
  Cool stars (S17, S21, S38): heat from their type, K0 III, K2 III and G7.5 III (Habibi 2019, arXiv 1902.07219), size from the brightness
  (4.5 to 7.5 solar radii; the paper expects 4 to 30), and 1 Sun of mass as is usual (paper: 0.5 to 2 at birth). The same method
  gives 8.0 Suns for S9 (measured 8.2) and 9.5 for S1 (measured 12.4), so trust it to about a quarter.
- **How S2's orbit turns.** General relativity: 12.2 arc minutes each turn; GRAVITY measured 1.10 ± 0.19 times that (2020, arXiv 2004.07187).
  `World` gives 8.1 when this was written: its force next to a black hole (Paczynski and Wiita) has two thirds of the effect.

## Alpha Centauri

- A and B: P 79.762 ± 0.019 years, a 17.493 ± 0.010″, e 0.51947 ± 0.00015, i 79.243°, Ω 205.073°, ω 231.519°, closest 1955.564; parallax 750.81 ± 0.38
  thousandths of an arc second; 1.0788 ± 0.0029 and 0.9092 ± 0.0025 Suns; 1.2175 ± 0.0055 and 0.8591 ± 0.0036 solar radii; 1.5059 and 0.4981 times the
  light of the Sun. Akeson 2021, arXiv 2104.10086. Heat 5,795 and 5,231 ± 20 K: Kervella 2017, arXiv 1610.06185. Age 5.3 ± 0.3 billion years: Joyce and
  Chaboyer 2018, as quoted by Akeson.
- Proxima's path: worked out here from its place, distance (1.3012 pc), motion (−3781.63, +769.42 mas a year; −22.204 ± 0.032 km/s) and those of the pair
  (−3639.95, +700.40; −22.310 km/s, chosen so that the two move apart at the 280 ± 32 m/s of Akeson 2021). Result: a 8,118 AU, e 0.50, 504,000 years, closest in 272,000
  years, i 64.5°, Ω 13.5°, ω 42.0°. Akeson 2021 gives 8,200 +400/−300 AU, 0.497 ± 0.06, 511,000 years and 278,000 years: the same path. **The three angles printed there
  (124.9°, 165°, 151°) would put Proxima 22° away from where it is seen**; they are counted from the plane of the Galaxy: the same path measured that way
  has 121°, 169° and 152°. So they are not used. Proxima goes round in nearly the opposite sense to A and B: the two orbits are 142° apart.
- Proxima: 0.1221 Suns, 0.141 solar radii, 2,900 K, light 10^−2.821. Planets b (11.18465 days, at least 1.055 Earths) and d (5.12338 days, at least 0.26 Earths):
  Suárez Mascareño and others 2025, through the NASA Exoplanet Archive. The tilt of their orbits is not known; they are drawn edge on to us.
- Left out: a possible giant planet about 2 AU from A, seen once by the Webb telescope in August 2024 and not again (Beichman and others 2025, arXiv 2508.03814).

## Sirius

P 50.1284 ± 0.0043 years, a 7.4957 ± 0.0025″, e 0.59142, i 136.336°, Ω 45.400°, ω 149.161°, closest 1994.5715, parallax 0.3789 ± 0.0014″. A: 2.063 ± 0.023 Suns,
1.7144 ± 0.0090 solar radii, 24.74 ± 0.70 times the light, 9,845 ± 64 K. B: 1.018 ± 0.011 Suns, 0.008098 ± 0.000046 radii, 25,369 ± 46 K, light 0.02448. Age 237 to 247 (± 15) million
years; B was a star of about 5 to 5.6 Suns. All from Bond and others 2017, arXiv 1703.10625.

## TRAPPIST-1

- Agol and others 2021, arXiv 2010.01074. Star: 0.0898 Suns, 0.1192 solar radii, 2,566 ± 26 K, light 0.000553 ± 0.000019. Planets b to h, masses in Earths: 1.374 ± 0.069, 1.308 ± 0.056,
  0.388 ± 0.012, 0.692 ± 0.022, 1.039 ± 0.031, 1.321 ± 0.038, 0.326 ± 0.020; sizes in Earths: 1.116, 1.097, 0.788, 0.920, 1.045, 1.129, 0.755 (± 0.014).
- The orbits are those of its table for BJD 2457257.931, run forward once by `World` to 24 December 2026. On the way the planets cross the star within 3 minutes of the 2023
  forecast in the same paper, and within 4 minutes (b, e) and 7 minutes (d) of what the Webb telescope measured in July and December 2024 (arXiv 2512.07695, table 2); without the relativity in `World` b would be 6 minutes out. All seven are put in one plane (really within about 0.2°). The state is good for 4 years
  either side; for dates further away the planets stand as they do at the end of those 4 years.
- Distance 12.43 pc: NASA Exoplanet Archive (Gaia). Age 7.6 ± 2.2 billion years: Burgasser and Mamajek 2017, arXiv 1706.02018.

## 55 Cancri

- Planets: Moutou and others 2026, arXiv 2510.11523. Periods 0.736546, 14.651552, 44.3936, 260.58 and 4,799 days; smallest possible masses 9.35 ± 0.44, 276 ± 9, 56.6 ± 2.2, 48.5 ± 2.8 Earths and
  3.82 ± 0.13 Jupiters **for a star of 1.015 ± 0.051 Suns**.
- **Mass of the star.** An older, well made measurement gives 0.905 ± 0.015 Suns and 10.2 ± 2.5 billion years (von Braun 2011, arXiv 1106.1152, also used by Bourrier 2018). With 1.015 Suns the life
  story in this app would shine more than twice as bright as the real star, so 0.905 is used, with an age of 8.6 billion years, and the planets' masses are multiplied by
  (0.905/1.015)^(2/3) = 0.926 to match. Star: 0.980 ± 0.016 solar radii, 5,198 ± 31 K, 12.590 pc (Moutou);
  light 0.582 ± 0.014 (von Braun, who measures 0.943 ± 0.010 radii).
- Planet e: 1.875 ± 0.029 Earths wide, tilt 83.59° (Bourrier 2018, arXiv 1807.04301). The other planets are put in the same plane; that is a guess.
- Left out: the red dwarf 55 Cancri B, 1,065 AU away, and its two planets.

## HR 8799

Model 1 of Zurlo and others 2022, arXiv 2207.10684: star 1.47 Suns, parallax 24.526 mas, planets e, d, c, b of 7.41, 9.19, 7.80 and 5.80 Jupiters at 16.1, 26.5, 41.0 and 71.1 AU for the year 1998.83, run forward by
`World`. The model assumes that the four keep step with each other (periods near 1 : 2 : 4 : 8). It lands within 8 thousandths of an arc second of the photographs of 2014 and 2021.
Star: 1.44 ± 0.06 solar radii, 7,193 ± 87 K, light 5.05 ± 0.29 (Baines 2012, arXiv 1210.0556); age 42 million years. Sizes: e 1.17 +0.13/−0.11 Jupiters (GRAVITY 2019), the others 1.2 (Marois 2008), through the
NASA archive. They are hot: about 1,150 to 1,300 K. A fifth planet close in was claimed twice in 2026 with different orbits (arXiv 2609.20996 and 2609.10507) and is left out.

## Kepler-16

Doyle and others 2011, arXiv 1109.3432, table 1, for BJD 2455212.12316: stars 0.6897 ± 0.0035 and 0.20255 Suns, 0.6489 and 0.22623 solar radii, A 4,450 ± 150 K; the pair 41.07922 days, e 0.15944; the planet
0.333 ± 0.016 Jupiters, 0.7538 Jupiter radii, 228.776 days, e 0.0069. Heat of B: 3,300 K, usual for its mass, not measured. Age 2 to 4 billion years: Winn 2011, arXiv 1109.3198. Distance 75.085 pc: NASA archive.
Run forward by `World`, the stars eclipse every 41.0775 days (catalogue: 41.077588) and the planet stops crossing the big star in 2018 and starts again in 2043; the paper foretold
early 2018 and about 2042. Newer masses (Triaud 2022, arXiv 2112.06584: 0.654 and 0.196 Suns) are 4% lower; the older, complete set is used.

## Betelgeuse

- Joyce and others 2020, arXiv 2006.09837: 764 +116/−62 solar radii, 16.5 to 19 Suns now, 18 to 21 at birth, 3,600 ± 25 K, 168.1 +27.5/−14.9 pc, still burning helium. For the ribbon: a star of 18 Suns, 10.1 million years old. It
  then has 17.1 Suns and 774 solar radii, and explodes about 1 million years later.
- **It is not alone.** A companion, now named Siwarha, was worked out from the star's brightness and motion (MacLeod and others 2025, arXiv 2409.11332: 2,109 ± 9 days, circular, in front of the star in 2023.12 ± 0.35, 98 ± 5°, 0.60 ± 0.14 Suns) and
  then seen: Howell 2025, arXiv 2507.15749 (weak), and in 2026 with the VLT. Its mass is argued about: 2 to 3 Suns from the VLT picture, less than 1.5 from Hubble (Goldberg 2025, arXiv 2505.18375); arXiv 2608.11672 explains
  the difference by light mirrored in its bow wave. We take 0.6 Suns, 4,400 K and 0.2 times the light of the Sun. It is expected to fall into Betelgeuse within about 10,000 years.

## Gaia BH21

The Gaia team's paper on black holes in Data Release 4, December 2026, arXiv 2612.04279: 172.78 ± 0.13 days, 10.24 +0.79/−0.73 Suns, a white dwarf of 0.37 ± 0.03 Suns at about 8,600 K, log g about 7.43 (so 0.0194 solar radii), parallax 5.019 ± 0.114 mas,
"currently the nearest known". The angles are from the Gaia archive (gaiadr4.nss_two_body_orbit, source 4967649197068254080): e 0.030 ± 0.024, i 160.2 ± 4.2°, Ω 59 ± 12°, ω 47 ± 44°, closest 49.6 ± 20.6 days before 2017.5. The orbit is so round that ω
and the date are only known together. **A nearer one, "Gaia BH27" at 420 light years, was in the news in December 2026, but its paper (arXiv 2612.05617) was withdrawn on 7 December "pending consultation with collaborators".** So the page says "the nearest confirmed". If it comes back, those words must change.

## The pulsar with planets

PSR B1257+12, Konacki and Wolszczan 2003, arXiv astro-ph/0305536: planets of 0.020 ± 0.002, 4.3 ± 0.2 and 3.9 ± 0.2 Earths, 25.262, 66.5419 and 98.2114 days, e 0, 0.0186 and 0.0252, i 53 ± 4° and 47 ± 3° (the first planet's tilt is not known, 50° is taken); the pulsar turns once in 6.2185 ms
and is taken to weigh 1.4 Suns. Distance 710 +43/−38 pc: Yan 2013, arXiv 1211.0111.

## The double pulsar

PSR J0737−3039, Kramer and others 2021, arXiv 2112.06795: 0.1022515592973 days, e 0.087777, 1.338185 and 1.248868 Suns (± 0.000014), tilt 89.35°, 735 ± 60 pc, and an orbit that turns by 16.899 degrees a year. `World` gives 16.90. The two come together through gravitational waves; the
formula of Peters (1964) gives 86 million years. `World` does not shrink the orbit; in the time anyone watches it would not show.

Size and heat of all three pulsars: 12 km and 200,000 K, usual values. The one old pulsar with a measured surface has 125,000 to 350,000 K (Durant 2012, arXiv 1111.2346).

## Cygnus X-1

Miller-Jones and others 2021, arXiv 2102.09091: hole 21.2 ± 2.2 Suns, star 40.6 +7.7/−7.1 Suns, 22.3 solar radii, 31,138 K, light 10^5.625, e 0.0189, i 27.51° from the light of the star; the radio pictures of the same paper show the hole going round clockwise in our sky, so the full tilt is 180 − 27.51 = 152.49°. ω 306.6° (the star's), 2.22 ± 0.18 kpc. 5.599829 ± 0.000016 days and the date the star stood in front (HJD 2441874.707): Brocksopp 1999, as quoted there. Newer: Ramachandran 2025,
arXiv 2504.05885: hole 12.7 to 17.8 Suns, star 29 +6/−3. The older set is used because all its numbers fit each other and the rest of the app uses it. The Gaia team found the wobble of the star again in 2026 and a distance of about 1.97 kpc (arXiv 2612.04279), a little nearer than used here.

## Life stories against measurements

What `makeTrack` says at the chosen age, compared with the real star:

| Star | born with, age | size | heat | light |
| --- | --- | --- | --- | --- |
| Alpha Centauri A | 1.0788 Suns, 5.3 billion years | −2% | +4% | +11% |
| Sirius A | 2.063 Suns, 242 million years | +6% | −8% | −19% |
| TRAPPIST-1 | 0.0898 Suns, 7.6 billion years | −2% | +7% | +24% |
| 55 Cancri A | 0.905 Suns, 8.6 billion years | −6% | +5% | +18% |
| HR 8799 | 1.47 Suns, 42 million years | −1% | −3% | −15% |
| Kepler-16 A | 0.6897 Suns, 3 billion years | 0% | −4% | −16% |
| Betelgeuse | 18 Suns, 10.1 million years | +1% | +2% | +13% |

Most of the difference is chemistry. `makeTrack` can take it into account: with z = 0.03 (Alpha Centauri and 55 Cancri have more iron than the Sun) and z = 0.01 (Sirius A has a little less inside) the light comes out within 4%, 1% and 1%.
