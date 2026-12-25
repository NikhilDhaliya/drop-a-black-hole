# Build a shell round the Sun: sources, checks, what is left out

Code: `src/physics/shell.ts` (numbers, words), `src/shows/shell.ts` (picture). Tests: `tests/shell.test.mjs`. No outside code was copied.
Nobody has ever seen such a thing. The light, the heat and the weights are physics. That anybody could build it, and how fast, is a guess, and the page says so.

## The idea
- [Dyson 1960, Science 131, 1667](https://www.osti.gov/biblio/4165164): a people that keeps growing would in the end catch all the light of its star, and would then be seen by its heat. In a letter of the same year he calls a solid ball "mechanically impossible" and means "a loose collection or swarm of objects traveling on independent orbits around the star" (read as quoted in Wright 2020, not in the letter itself).
- [Wright 2020, "Dyson Spheres"](https://arxiv.org/abs/2006.16734): why a solid ball drifts and is crushed, how light a sheet must be to hang still, how the heat gets out.

## Light, heat, weight (laws, checked against published numbers)
| What | Here | Published |
|---|---|---|
| Sheet that the Sun's light just holds up, black, at any distance | 0.77 g/m² | about 0.8 g/m² (Wright 2020, equation 23) |
| Lonely black sheet at 1 AU, both sides give off heat | 331 K | textbook value |
| Closed shell at 1 AU, only the outside gives off heat | 394 K | textbook value |
| Kardashev's scale, Sagan's formula (log10 of the watts, minus 6, divided by 10) | people 0.73, all of the Sun 2.06 | the usual values |

- Heat of the sheets: T⁴ = light on them / (σ (2 − caught share)). It goes from the lonely sheet to the closed shell. Real sheets differ: those farther in are hotter. The picture of the heat shows that, the number is one for all.
- Shading: sheets on crossing paths cover each other by chance, so `a` balls full of sheet catch 1 − e^(−a). For 99% it takes 4.6. The work ends there. Sheets that hang still can lie side by side and need one.
- Solid ball: stress from its own weight G M ρ / (2 r), iron, against 2 GPa for very strong steel. Rounded to one figure.
- No closer than iron can bear: a closed shell stays under 1,771 K (iron melts at 1,811 K). If the dial asks for less, the sheets stay farther out and the page says so.
- Light on Earth: with 99% caught, one hundredth of the daylight is left. Full sun gives about 100,000 lux, a cloudy noon 1,000 to 2,000 ([Daylight, table](https://en.wikipedia.org/wiki/Daylight)), so the page says "like a cloudy day" and not "no daylight". Only sheets that hang still close all gaps.
- Earth: outside the shell it gets the same power as before, as heat. Inside, the shell also shines on it from all sides: 1 + 4 f / ((2 − f) r²) times today's. That is power received, not a forecast of the weather.

## The building
From [Armstrong and Sandberg 2013, "Eternity in six hours"](https://doi.org/10.1016/j.actaastro.2013.04.002), section 4 (read in the authors' preprint): begin with 1 km² of collectors; a third of the light becomes useful power; a tenth of that lifts material, the rest goes into making things and is lost; five years from the ground to a finished sheet in its place; half of Mercury is of use, which gives 3.92 kg on each square metre at Mercury's distance. They come to 31 years and 85 days, most of the digging in the last four years.
- The same rules worked out again here: all of Mercury is dug up after about 35 years (13% more than theirs; with an average instead of the exact energy for lifting it is 32.6), and the last sheets are in place five years later. The reason for the difference was not found.
- How long it takes was worked out a second time by a separate, simpler sum in even steps of a hundredth of a year: 830 years for "Thin as paper" and 8,640 for the plan of 2013 with cooled ground, both within 0.3% of the show.
- **Added here: the heat of the digging.** The paper names the hot ground as a worry but does not count it. Here as much heat stays in the ground as goes into lifting (a guess: a launcher that wastes half), and the ground may not get hotter than 1,000 °C, where rock begins to melt. Ground that hot can only lose so much, so Mercury can only be dug so fast. That turns 40 years into centuries. Others have made the same objection ([The Quantum Milkman](https://thequantummilkman.substack.com/p/disassembling-mercury-at-high-temperature), a blog). The setting "Count the heat of the digging" takes the rule away.
- 80 g/m² for "Thin as paper" is a choice, not a design. The paper itself expects far thinner sheets than 3.92 kg/m² to be possible.
- Changing from one path to another costs energy (two pushes, Hohmann); it is counted. Loose rocks need next to no lifting and there is no lack of ground to cool.

## Numbers
- The Sun: IAU nominal values. Proxima: the table of real stars in this project. Arcturus: 1.08 Suns, 25.4 times as wide, 4,286 K ([Ramírez and Allende Prieto 2011](https://arxiv.org/abs/1109.4425)).
- Mercury 3.301e23 kg, Earth 5.972e24 kg (NASA fact sheets). Asteroid belt 2.39e21 kg ([Pitjeva and Pitjev 2018](https://arxiv.org/abs/1811.05191)). Ceres stands for all of them in the picture and wears the face of Callisto, a moon of Jupiter, because no map of Ceres is in use here.
- A large power station: about 1 gigawatt, like a [typical nuclear reactor](https://www.energy.gov/ne/articles/infographic-how-much-power-does-nuclear-reactor-produce).
- All the energy people use: just over 600 exajoules in 2025 (Statistical Review of World Energy 2026, read in press reports, not in the report itself).

## The search
- [Griffith and others 2015](https://arxiv.org/abs/1504.03418): about 100,000 galaxies seen by the WISE telescope, none turns more than 85% of its starlight into heat. (50 of them could turn more than half into heat; dust is the likely reason.)
- [Suazo and others 2024](https://arxiv.org/abs/2405.02927): 7 of 5 million stars give off more heat than they should. [Ren, Garrett and Siemion 2024](https://arxiv.org/abs/2405.14921): radio sources lie next to three of them, probably galaxies far behind. [Ren and others 2026](https://arxiv.org/abs/2607.03619): sharper pictures show other sources beside more of them; for some there is no such explanation yet. So "at least three" and "seems".

## Made up in the picture
- One drawn sheet stands for a huge number of real ones (if they were a kilometre wide, for trillions). Real ones would be far too small to see. The share of the sky that they cover is true: counted with 4,000 random rays from the star, it is right to about three hundredths.
- How slowly they circle; the hundred rings; the look of a sheet, blue or golden (a sheet that catches all light would be black); that sheets right in front of the camera step aside when one flies through a gap; that seen from inside they are darker at the top, so that the words can be read; that the first ones leave from Mercury's equator.
- The beams would show only where there is dust. Rays round the star are what an eye adds to something so bright.
- The colour of the heat, and the glow round the ball: no eye could see it. Sheets above 630 °C are drawn in the colour that they really have.
- Round another star, a world like Mercury, Earth or our asteroids is assumed, where it gets the same light as at home. Nobody knows of such ones there.

## Left out
Crashes between the sheets, and steering; the push of the trapped heat on a closed shell (it could then weigh up to about 1.3 g/m² and still float); mirrors (they could weigh twice as much as black sheets and float); that the shell warms the star a little; the wind of the star; what is done with the power; Jupiter, which is almost all gas.
