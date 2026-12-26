# The films: who says what, and how we know

Code: `src/films/` (`film.ts` plays them; the 19 big events are in `events/`), `src/ui/cinema.ts` (the screen). Tests: `tests/film.test.mjs`.
A film does not have a physics of its own. It is the page's simulation with a camera, a narrator and a speed of time that changes, so that each moment is there when its words are.

**Voice:** read by a computer voice of ElevenLabs ("George"). No known narrator was imitated. **Music:** made with Eleven Music, one piece for each film. The sound files are not in the repository; without them a film runs with written words.

## A 1 cm black hole next to Earth
- *No star can make a black hole this small.* The lightest known holes weigh a few Suns ([GW230529](https://arxiv.org/abs/2404.04248), about 3.6). The only known idea for small ones is the first second after the Big Bang ([2312.06782](https://arxiv.org/abs/2312.06782)). None has been found, so the line says "if one exists".
- *Three times as old as the Earth.* 13.8 billion years against 4.54 billion.
- *Seventy-nine kilometres in the first hour.* Pull of the hole at 192,200 km: 0.0122 m/s²; half of that times an hour squared.
- *Seven and a half minutes before it arrives.* In the simulation the hole is then 5,920 km above the ground. There it pulls the ground's loose things up as hard as Earth pulls them down. Worked out for the place straight below, on a round Earth that does not bulge or spin.
- *Four and a half billion years.* Age of the Earth.
- *Moving sideways at one kilometre a second.* With the Moon's speed, 1.022 km/s, the simulation was run for a year, for 4 dates and both directions: the hole never came closer than 20,756 km to the middle of the Earth, and never tore it apart. In 6 of the 8 runs it tore the Moon apart instead. So the line says "missed", not "harmless".
- Contact comes 28 hours and 9 minutes after the start, on all 24 dates we tried, if the Earth keeps its shape. It does not: the ground rises towards the hole and meets it 3 minutes earlier. The clock in the corner and the "seven and a half minutes" count to where the ground was before.
- Earth torn apart is a calculation of its own, made beforehand: `credits-wreck.md`. It takes over from the page's simulation at 21 minutes before contact (`src/physics/torn.ts`) and ends 151 minutes after it. From then on the page's simpler simulation goes on: its pieces are dots, and its hole does not feel their pull, so it is farther away.

## A star explodes (15 Suns)
- *Wider than Jupiter's orbit, thinner than air.* Radius 6.55 AU, 9.95 Suns of matter: on average 0.000005 kg in a cubic metre, 244,000 times thinner than air. The core is dense.
- *One second.* [Woosley and Janka 2005](https://arxiv.org/abs/astro-ph/0601261), table 1.
- *Two days before the first light.* The blast needs 1.9 days from the core to the surface of a star this wide: [Kistler, Haxton and Yüksel 2013](https://arxiv.org/abs/1211.6770), equation 5.
- *Less than one percent.* 99.6% of the energy leaves as neutrinos. Of the rest most is movement, and light is a small part.
- *Across the Atlantic in under two seconds.* 5,540 km at 3,439 km/s: 1.6 seconds.
- *Twenty-four kilometres, heavier than the Sun.* 24.2 km and 1.31 Suns here; 8.5 Suns are thrown out.
- *Nearly all the oxygen.* [NASA, Chandra](https://chandra.si.edu/photo/2017/casa_life/).
- The first light sweeps over the star from the middle to the edge, because light from the edge has farther to come to us: about 55 minutes.
- **Drawn, not seen:** the first light is mostly ultraviolet. The threads of gas are invented in detail. The neutron star turns once a second here; real young ones turn 10 to 30 times. Its beams are mostly radio waves.

## A star turns into a black hole (25 Suns)
- *Nobody is yet sure.* [Sukhbold and others 2016](https://arxiv.org/abs/1510.04643) find almost no explosions from 22 to 25 Suns; [Burrows and others 2024](https://arxiv.org/abs/2412.07831) explode most.
- *About a day.* The last fuel is silicon: 1 day for 25 Suns in Weaver, Zimmerman and Woosley 1978, table I.
- *Smaller than the Earth.* The iron heart of a heavy star is about 3,000 km in radius when it begins to fall in, half as wide as the Earth: [Janka and others 2007](https://arxiv.org/abs/astro-ph/0612072), figure 1.
- *A quarter of the speed of light.* Woosley and Janka 2005.
- *In two thousand and nine.* N6946-BH1: [Adams and others 2017](https://arxiv.org/abs/1609.01283). What happened to it is debated (another idea: two stars that merged), so the line says "may". They put it 5.96 million parsecs away: 19.4 million light years.
- *Two million Earths.* The core weighs 6.29 Suns.
- *A hundred million holes.* A computed number, not a count: [Olejak and others 2020](https://arxiv.org/abs/1908.08775).
- *Almost none has ever been found.* Up to 2015, 59 likely ones that flare in X-rays were known in our galaxy, 17 of them confirmed by the motion of their companion: [Corral-Santana and others 2016](https://arxiv.org/abs/1510.08869).
- What the end looks like: see "collapsed star" in `credits-starlook.md`.

# The films of the 19 big events
Each of these films shows one event of "See it happen" with its usual settings, so its physics and most of its numbers are in that event's own `credits-*.md`. Below is what the narrator adds, or rounds. "Worked out" means: with the formulas of the page. Papers with a link were opened and read for these lines.

## The Big Bang, and everything after
- *One particle in a billion had no partner.* 0.61 protons and neutrons for every billion grains of light. Why any were left is not known. The last antielectrons are gone after about an hour.
- *Three hundred and seventy thousand years; four hundred grains in every cubic centimetre.* 371,769 years here, as in Planck 2018; 411 grains of light in each cm³ today.
- *A hundred trillion years.* The end of ordinary stars: [Adams and Laughlin 1997](https://arxiv.org/abs/astro-ph/9701131). It could be ten times sooner or later. "Ordinary", because colliding brown dwarfs go on making a few small stars.
- *Nothing we know of ends it.* Holds if dark energy stays as measured.

## Andromeda meets the Milky Way
- *It may still miss.* From the same Gaia data one team finds a merger 94% likely ([2612.10982](https://arxiv.org/abs/2612.10982)), another a sideways drift about ten times as fast ([2612.04025](https://arxiv.org/abs/2612.04025)). The film shows the page's usual future, with a drift of 15 km/s.
- *A hundred and ten kilometres closer every second.* Between the two galaxies. Seen from the Sun, which moves too, it is 301.
- *A table-tennis ball.* The Sun as a ball of 40 mm puts the nearest star 1,155 km away.
- *Seven of ten stars like the Sun, over twice as far out.* 69% in this model, which throws stars somewhat too far. [Cox and Loeb 2008](https://arxiv.org/abs/0705.1170) also find the Sun most likely much farther out.
- *The Sun still shines.* It is largest 7.59 billion years from now: [Schröder and Smith 2008](https://arxiv.org/abs/0801.4031). One galaxy is left after 6.25.

## The Whirlpool and its companion
- *Eighteen forty-five.* Lord Rosse, his 6-foot telescope and the first spiral: [NASA](https://science.nasa.gov/wp-content/uploads/2023/07/hubble-litho-galaxies-m51-whirlpool-and-companion.pdf).
- *Gravity did that; three hundred million years back.* One way that ends up looking like the real pair, not the only one: [Dobbs and others 2010](https://arxiv.org/abs/0912.1201), [Tress and others 2020](https://arxiv.org/abs/1909.10520).
- *Thirty million years.* 28 million light years (McQuinn and others 2016); NASA says 31.

## Dust becomes planets
- *Most stars never manage one.* 17 to 20% of stars like the Sun have a gas giant within 20 AU.
- *In this model one core wins the race.* The run was repeated 35 times with the start changed by parts in a hundred trillion, as other computers would round it: one giant each time, of 305 to 323 Earths (Jupiter: 318), 0.88 million years before the gas is gone.
- *About ten kilometres a second.* The middle of the crashes without the giant; most lie between 6 and 15.
- *One throw of the dice.* Those 36 runs end in 36 different families. It is a statement about models.

## Is anybody else out there?
- *Roughly one new world each year.* 0.86. The share of suitable worlds in it may be three times off either way.
- *One in five thousand, for five thousand years* is a guess, and said to be one. Then 0.86 are sending on average: nobody for 42% of the time, one for 36%.
- *Nearly every voice is from someone already gone.* 91% of the calls in the film's stretch of time.
- *Eleven hundred years after our last word.* By the same guess we stop 4,910 years from now, and are heard after 6,000, by someone with better ears than ours: see `credits-others.md`.

## Fall into a black hole
- *Nine hundred times its weight.* 926 times at the start, 254 million km from the hole. Mars is never farther than 249 million km from the Sun.
- *Twenty-nine seconds; no more than sixty-seven.* 28.7 for this fall; the most for any path is π GM/c³ = 66.5: [Lewis and Kwan 2007](https://arxiv.org/abs/0705.1029).
- *A fifth of a second from the first pain.* Pain: head and feet pulled apart as hard as Earth pulls. The time does not depend on the weight of the hole.
- What happens inside is Einstein's theory and cannot be checked from outside. The line says so.

## Two clocks and a black hole
- *Half a minute, four million laps.* 29.3 seconds by her clock, 4.31 million laps.
- *In twenty eighteen we saw a star.* S2: [GRAVITY 2018](https://arxiv.org/abs/1807.09409) measured 0.90 ± 0.09 ± 0.15 of what Einstein's theory gives.
- *Young enough to be his daughter.* He is 38.6 years older at the end.

## A star torn apart
- *Four times as wide as the star.* 5.9 million km against 1.39 million, for a hole that does not spin.
- *At least five billion years more.* 6.4 here before it swells.
- *Within a month; tens of billions of Suns.* The first gas is back after 12 days, most after 27. The light is about 38 billion Suns and uncertain: 20 to 203. Real flares reached 9 and 26 billion.
- *Over a hundred have been caught.* 134 up to the end of 2024: [2506.05476](https://arxiv.org/abs/2506.05476).
- *A thousand times heavier swallows it whole.* The limit is 114 million Suns without spin and about 700 million with the most spin: [Kesden 2011](https://arxiv.org/abs/1109.6329).

## Two black holes become one
- *Two tenths of a second.* [The discovery, 2016](https://arxiv.org/abs/1602.03837).
- *About a billion years on the way.* 1.26 for the distance used here, with a range from 0.8 to 1.6.
- *Three Suns, most of it in a few hundredths of a second.* 3.15 in all, 2.0 of them in 0.04 seconds.
- *Close to middle C.* 269 Hz at the hole, 246 on Earth, because space grew on the way. Middle C is 262.
- *Six protons.* 6.5 at the strongest moment. The distance is known to about a third, so "about".
- **The tone you hear in the middle is the wave itself:** the pitch it had at the holes, held for as long as the film slows that moment down, and louder where the wave was stronger. Soft overtones are added so that small speakers can play it.

## A black hole leaks away
- *Colder than empty space.* The lightest known hole would have 0.000000017 degrees above absolute zero, and the glow of the sky has 2.7.
- *As heavy as a small mountain.* 529 million tons end after 13.8 billion years. As rock: a cone 500 m high.
- *Eight days.* The last second gives out 1.2 × 10²³ joules.
- *No such flash has ever been seen.* Searches: `credits-hawking.md`.
- *Among the last light.* [Adams and Laughlin 1997](https://arxiv.org/abs/astro-ph/9701131). "Among", because dead stars may explode later still: [Caplan 2020](https://arxiv.org/abs/2008.02296).

## An asteroid hits the Earth
- *Six hours ago as far away as the Moon.* 6.2 hours, if it came at 20 km/s. Its size and speed are not well known, and the narrator says so.
- *Three thousand kilometres away.* Rock thrown up at 45 degrees comes down after 17.0 minutes. That it rained back: [Kring, LPI](https://www.lpi.usra.edu/science/kring/Chicxulub/global-effects/). Sound: 330 m/s.
- *Three of every four kinds.* At least 75%: [LPI](https://www.lpi.usra.edu/science/kring/Chicxulub/).

## The storm of 1859
- *A white light, gone five minutes later.* 11:18 to 11:23, from Carrington's own report: [Oliveira 2019](https://arxiv.org/abs/1910.02795), [Hayakawa and others 2019](https://arxiv.org/abs/1908.10326).
- *More than three days.* 84 hours for a cloud of 500 km/s.
- *Built to fit.* Nobody measured the cloud of 1859. Its speed and magnetism are chosen to fit the old records.
- *Cuba, sparks and fires; one week earlier.* [NASA](https://science.nasa.gov/science-research/planetary-science/23jul_superstorm/). The lights of the storm four nights before were seen in Havana as well: [Hayakawa and others 2018](https://arxiv.org/abs/1811.02786). The cloud of 2012 took 18.6 hours: [Liu and others 2014](https://arxiv.org/abs/1405.6088).

## Fly to a magnetar
- *A deadly dose in an hour.* 5 gray, 1,239 times as far out as Earth is from the Sun. Neptune is 30 times as far out.
- *A hundred and eighty tonnes.* The energy of a field of 200 billion tesla, as mass: 177 tonnes in a cm³. The field is worked out from how the star slows down, so "should".
- *A fifth of a second.* [Hurley and others 2005](https://arxiv.org/abs/astro-ph/0502329), [Palmer and others 2005](https://arxiv.org/abs/astro-ph/0503030). For 28,000 light years its energy is what the Sun gives off in 56,000 years.
- *Reflected off the Moon.* The satellite Coronas-F: [Mazets and others 2005](https://arxiv.org/abs/astro-ph/0502541).

## A moon becomes a ring
- *Eleven thousand times.* The force that raises tides, from 17,200 km instead of 384,400.
- *How long this takes is a guess.* Loose rubble with friction can hold on somewhat closer in: [Leinhardt and others 2012](https://arxiv.org/abs/1206.2677). So "should".
- *Five thousand times Saturn's rings.* 4,770.
- *Phobos.* 1.8 metres in a hundred years: [NASA](https://science.nasa.gov/mars/moons/phobos/).
- *Born from a ring.* [NASA](https://science.nasa.gov/moon/formation/), [Salmon and Canup 2012](https://arxiv.org/abs/1210.0932).

## Fall on other worlds
- *A hammer and a falcon's feather.* [NASA](https://nssdc.gsfc.nasa.gov/planetary/lunar/apollo_15_feather_drop.html).
- *Like nothing at all.* From the Sun to Pluto. On the neutron star head and feet would be torn apart, so the line starts at the Sun.
- *None of this has been speeded up.* The fall runs in real time: 56.8 seconds on Pluto.

## To the Moon and home
- *Flown only twice; the third stage would not relight.* [Apollo 6](https://www.nasa.gov/mission/apollo-6/), and the [press kit of Apollo 8](https://ntrs.nasa.gov/api/citations/19690003059/downloads/19690003059.pdf).
- *Over two thirds of its weight, a third of the speed.* 70%; 2,717 of 7,793 m/s.
- *Had it not lit.* The page flies the path without that burn. It is the path the press kit describes for this case. The real crew did brake into orbit.
- *Christmas Eve.* In this flight Earth comes up behind the Moon on 24 December 1968 at 11:04 UTC.
- *Seventeen minutes of thrust.* 16.5 to 16.7.

## Almost as fast as light
- *Three quarters of the speed of light in a year.* 0.775 after a year on board, 0.718 after a year at home.
- *Kills an unshielded crew in seconds.* About 10 gray a second with one atom in each cm³, 1 with a tenth of that.
- *Its own speed has made it glow.* The oldest light, 2.7 degrees at home, looks hotter than 798 K straight ahead after five and a half years on board.
- *Twenty-seven thousand years.* 10.6 years on board, 26,993 at home.

## How big things are
- *Twenty-five kilometres, two Suns.* PSR J0740+6620, 24.7 km: [Miller and others 2021](https://arxiv.org/abs/2105.06979). At 75 km an hour that is a drive of 20 minutes.
- *Some forty times as wide.* 42. The size of Betelgeuse is uncertain by 10 to 15%.
- *Voyager 1.* One light day from Earth on 18 November 2026: [JPL](https://www.jpl.nasa.gov/news/nasas-voyager-1-makes-history-reaching-one-light-day-from-earth/).
- *Nine days wide, perhaps more.* 9.3 light days for 40.7 billion Suns; another estimate of 66 billion gives 15.
- *It will never arrive.* From more than about 63 billion light years away, if dark energy stays as measured.

## A shell round the Sun
- *Freeman Dyson, 1960.* [Science 131, 1667](https://www.osti.gov/biblio/4165164).
- *Twenty years, eight centuries, under a tenth of Mercury.* The page's own plan: 0.94 billion times what people use after 20 years, finished after 830, with 9.4% of Mercury. How fast machines could work is a guess.
- *Heat sets the pace.* A rule of this project: the ground may not pass 1,000 °C.
- *Five million stars, seven looked odd.* [Suazo and others 2024](https://arxiv.org/abs/2405.02927). Galaxies behind them: [Ren and others 2024](https://arxiv.org/abs/2405.14921), and [2607.03619](https://arxiv.org/abs/2607.03619) for three of the seven. Hence "may".

# All films

## Left out or changed for the eye
- Other planets are not drawn as larger dots in a film, and stars have no names.
- The clock in the corner always shows the true moment.
- The far galaxies round the Whirlpool stand at made-up places. They are there so that one sees the camera move.
- The small Triangulum galaxy flies along in the event of Andromeda, but is hidden in its film, which does not speak of it.
- The sunspots of 1859 are not copied from Carrington's drawing. The cloud of 2012 leaves 121 degrees away from Earth, towards the probe that it struck. Its shape is our own.
- In the first moments after the Big Bang a few sparks stand for far more matter and antimatter than any picture can hold.
- The colour of the torn star shows how deep in the star the gas was.
- The swarm round the Sun glows orange because it is seen by its heat. No eye could see that.
