# Fly to orbit, then to the Moon: sources, checks, what is left out

Code: `src/physics/rocket.ts` (numbers, flight, words), `src/shows/rocket.ts` (picture), `tools/cape.py` (maps). Tests: `tests/rocket.test.mjs`. No outside code was copied.

## Where the numbers come from
- **[F8]** Saturn V flight evaluation report AS-503, Apollo 8 (MPR-SAT-FE-69-1): https://ntrs.nasa.gov/api/citations/19690015314/downloads/19690015314.pdf
- **[F11]** the same for AS-506, Apollo 11 (MPR-SAT-FE-69-9): https://ibiblio.org/apollo/Documents/lvfea-AS506-Apollo11.pdf
- **[N]** Apollo by the Numbers, NASA SP-4029: https://www.nasa.gov/wp-content/uploads/static/history/SP-4029/contents.htm (ascent, orbit, weights, translunar injection, timelines)
- **[A]** U.S. Standard Atmosphere 1976: https://ntrs.nasa.gov/api/citations/19770009539/downloads/19770009539.pdf
- **[S]** the safety factor of 1.4 used for rockets that carry people: https://ntrs.nasa.gov/api/citations/20150003482/downloads/20150003482.pdf
- **[M]** the Moon of those two weeks: worked out with [Astronomy Engine](https://github.com/cosinekitty/astronomy)
- **[13]** Apollo 13, burn two hours after the Moon (860.5 ft/s): [N], page `Apollo_13g_Transearth_Phase.htm`; home at about 152 h without it: [Goodman 2009, Apollo 13 guidance, navigation and control challenges](https://ntrs.nasa.gov/api/citations/20090026451/downloads/20090026451.pdf)

| | Apollo 8 | Apollo 11 | from |
|---|---|---|---|
| weight when let go | 2,781,694 kg | 2,899,008 kg | [N] [F8] [F11] |
| what flies on to the Moon | 39,637 kg | 45,693 kg | [N] |
| first stage: push at the ground, flow | 34.715 MN, 13,213 kg/s | 34.845 MN, 13,223 kg/s | [F8] [F11], changed by us, see below |
| middle engine off, end | 125.93 s, 153.82 s | 135.2 s, 161.63 s | [N] |
| second stage: push, flow | 5.09 then 3.88 MN; 1,224 then 915 kg/s | 5.14, 4.09, 2.93 MN; 1,239, 986, 684 kg/s | [F8] [F11] |
| second stage ends | 524.04 s | 548.22 s | [N] |
| third stage: push, flow | 903 kN, 214.8 kg/s; again 898 kN, 212.9 kg/s | 902 kN, 212.5 kg/s; again 859 kN, 204.4 kg/s | [F8] [F11] |
| second burn starts, adds | 10,237.8 s, 3,040 m/s | 9,856.2 s, 3,040 m/s | [N] |

Air: density, pressure and speed of sound from [A]. Drag: the curve of figure 20-2 in [F8], read off by eye. Earth turns under the flight at the rate that belongs to an orbit tilted by 32.5° [N].

## How it is worked out
- Everything lies in one plane. First stage: straight up for 12 seconds, a small push to the side, then always into the wind; gravity bends the way. The dial "how far it leans over" sets that push. The number on the dial is the lean over the ground at the end of the first stage.
- Second and third stage look ahead at every step and steer for a round orbit 190 km up with the least fuel, the way the real computer did (our own version of it, not its program).
- Coasting: Dormand and Prince's step, which watches its own error. Earth and Moon pull; the pull of the Moon on Earth itself is in it. The Moon moves on the ellipse it was on that week.
- Two hours after the Moon the ship may correct its way once, by the smallest push that meets the air at the right angle.

## Checked in the tests (tolerances there)
| Apollo 8 | real | here |
|---|---|---|
| faster than sound | 61.5 s, 7.35 km | 61.5 s, 7.06 km |
| greatest air pressure | 37.2 kPa at 78.9 s | 35.8 kPa at 74 s |
| first stage ends | 65.75 km, 2,713 m/s, 20.7° | 64.6 km, 2,717 m/s, 20.6° |
| second stage ends | 191.5 km, 6,821 m/s | 189.2 km, 6,825 m/s |
| in orbit | 685 s, 7,791 m/s | 686 s, 7,793 m/s |
| burn to the Moon | 317.7 s, to 10,830 m/s | 315.3 s, to 10,835 m/s |
| nearest to the Moon | 69 h 8 min | about 70 h |
| meets the air | 11,040 m/s | 11,001 m/s |

Also: Apollo 11 (stage ends within 2 in 100 in height, 0.5 in 100 in speed; greatest air pressure 33.2 instead of 35.2 kPa); where and when the empty stages fell into the sea; masses at every stage end; the energy after the burn;
the Moon's distance and speed at 0, 72 and 150 h; the number that must not change on the way (Jacobi) holds to 2 in 10,000. A path that comes home by itself takes 143 h here with 70 h to the Moon; Apollo 13's took 77 h there and would have taken 152 h in all.
Aimed 0.3° less far ahead, the default flight hits the Moon. The empty third stage of Apollo 8 passed behind the Moon and now goes round the Sun [N]; "Thrown out" shows a flight like that.
Every dial from end to end and 160 mixtures: no broken number, time runs forwards. Following the hints leads home from six bad starts.

## Set by us, so that the real flight comes out
- First-stage push 1 in 100 above the reports, and the flow of Apollo 11 (13,223 kg/s) fitted to the reported weight at its end. Push and flow grow by about 4.5 in 100 while it burns, so the push at lift-off is 33.15 MN (3,380 tonnes); the nominal value in [F8] is 33.85 MN.
- The tilt of the third stage in the burn to the Moon (2.7° and 0.2°), so that angle and height at its end fit.
- Apollo 11's second stage after 460 s: how the last push is shared out over time is our estimate (one step at 497 s); weight and speed at its end fit.

## Rules of our own
- The air breaks the rocket above 52 kPa: 1.4 times the greatest pressure of Apollo 8, with [S] as the reason for 1.4. The true limit also hangs on how it is turned to the wind, and is not known to us. The page says that the limit is ours.
- The correction after the Moon may cost up to 160 m/s. Apollo 13 used 262.
- A rocket that sinks below 40 km with its engine burning is taken as lost.
- The aim is the angle, at the moment the third stage lights, between the Moon and the far end of the path the ship is about to take. The same aim means the same with every load, lean and push: with more or less on top the burn is shorter or longer, and the wait in orbit is moved by the difference.

## Left out or simplified
- Three dimensions: the Moon's path is tilted to that of the ship. In truth that changes the way home; so the corrections here (0.83 and 40 m/s) say little about those of the real flights.
- Earth's bulge, the pull of the Sun, wind, steering in the first stage, slow leaks in orbit (one loss of about a tonne instead), the fuel of the ship itself. Apollo 8 braked and went round the Moon ten times; here nobody brakes.
- Without a correction Apollo 8 was on its way to pass the Moon at 458 nautical miles, 848 km [F8]; here it is 777 km. With one it passed lower and braked there.
- Aim and push cannot be freely chosen in truth: the moment of the burn decides the aim.

## Picture
- The way, the turning of the rocket, the stages and where they fall, the sizes of rocket, Earth and Moon and the space between are to scale. The empty stages turn over at a rate we made up; they are followed for 400 seconds.
- The Sun stands where it stood at lift-off (Apollo 8: 6.9° up, Apollo 11: 36.5°) [M]. The light of the air is worked out from air and dust; ozone is in it, light that was scattered more than once is only estimated, and how bright it all looks is chosen. The clouds from space are those of another day. The thin high cloud at lift-off is made up; Apollo 8 had cirrus over 4 tenths of the sky [F8] [N]. The thin green line over the night side is the air's own glow 90 km up, drawn brighter than the eye sees it.
- Fire and smoke: how wide the fire opens follows from the thinning air; the shapes and the brightness are made up. The hydrogen fire of the upper stages is drawn far brighter than it was.
- The rocket: height 110.6 m, stages 42, 25 and 18 m, 10.1 and 6.6 m wide (compared only with [Wikipedia's table](https://en.wikipedia.org/wiki/Saturn_V)); paint and small parts by eye. The launch tower, the platform and the hill of concrete under them are only roughly right. Apollo 11's lander rides on the nose of the ship, as it did, and is drawn simply; how it was pulled out of the third stage is not shown. The capsule is smaller than two points on the way and is drawn as a dot.
- Land and sea: `map-cape` NASA Blue Marble through [GIBS](https://gibs.earthdata.nasa.gov); `map-coast` and `map-pad` [USGS The National Map](https://basemap.nationalmap.gov/arcgis/rest/services/USGSImageryOnly/MapServer), today's land, not that of 1968; `moon-4k` and `moon-slope` NASA's [CGI Moon Kit](https://svs.gsfc.nasa.gov/4720) from the Lunar Reconnaissance Orbiter. All public domain. The sea was evened out to one colour.

## Comparisons in the words
A big blue whale is taken as 139 tonnes: [NAMMCO](https://nammco.no/blue-whale/) gives 50 to 150 in the north and up to 190 in the south. Rifle bullet: [930 m/s and more](https://www.nammo.com/products/ammunition/small-caliber-ammunition/5-56mm-series/5-56-mm-x-45-nato-ball/) (the ship: 1,000 to 1,350 m/s when it is said).
Airliners: 31,000 to 42,000 feet, 9.5 to 12.8 km. An apple of 8 cm: 190 km would be 1.2 mm. Walking pace: 0.83 m/s.
