# A moon becomes a ring: sources, checks, what is left out

Code: `src/physics/ring.ts` (numbers, paths, words), `src/shows/ring.ts` (picture). Tests: `tests/ring.test.mjs`. No outside code was copied.

## The line
d = 2.44 R (planet density / moon density)^(1/3), for a moon that gives way like a liquid. Good for large moons. Small solid ones hold on longer: Phobos is already far inside that line (it circles at 2.76 Mars radii,
the line is at 3.1). [Black and Mittal 2015](https://pure.psu.edu/en/publications/the-demise-of-phobos-and-development-of-a-martian-ring-system/) let it break in 20 to 40 million years; at about 1.2 Mars radii
according to [Berkeley's news](https://news.berkeley.edu/?p=54151). So its factor here is 0.95 instead of 2.44. The ring then lasts 1 to 100 million years.
Triton: about 3.6 billion years until the line ([Chyba and others 1989](https://ui.adsabs.harvard.edu/abs/1989A%26A...219L..23C)); 1.4 in another case; newer work doubts the time scale.
Our Moon moves away, 3.8 cm a year. Masses and radii: NASA fact sheets, from memory. Saturn's rings 1.54e19 kg (Iess and others 2019).

## The pieces
- The moon loses its outside first, on the near and on the far side, over 2.6 turns (our guess). A piece that leaves at x (in units of the moon's distance) turns with the moon: speed Ω d (1 + x), so a = 1 / (2 / (1 + x) − (1 + x)²).
- From then on each follows its own Kepler path; the graphics card works it out for 90,000 pieces at any moment. Checked in the tests against a step-by-step calculation.
- Bumps: paths become round and flat with the same turning (angular momentum) in about a fifth of the shown turns. Our guess; the end state follows from the laws, the time does not.
- Paths that would meet the planet end there: "falls at once". Pieces too fast to stay (a light planet with a heavy moon) are counted as "flies off for good" and not drawn.
- A sinking moon would break at the line. Set closer than that, the show says "suppose it came this close in one piece".

## Later
- Spreading: viscosity of a dense ring with clumps, ν = 26 r*⁵ G² Σ² / Ω³, r* = 1.07 × distance / line (Daisaka and others 2001, as given by [Salmon and others 2010](https://arxiv.org/abs/1006.0633)). Width grows with the fourth root of time, at most 3.4 times (our cap; reached by the heavy rings only). For our Moon that starts within weeks; heat would slow it (rock melts and boils), perhaps to 100 years.
- Outside the line for liquids pieces gather into one new moon, at the distance that keeps their turning (angular momentum); Kokubo and others give about 1.3 times the line for our Moon's disk, here 1.26. How much of it gathers is not known; the number on the page is all of it.

## Made up or left out
The look of the breaking, cracks, glow; how long the moon is drawn out (twice as long as wide at the line, from Roche's shapes; more while it breaks: a guess); one big new moon; pieces drawn far larger than most would be;
the planet's bulge, which would turn the paths; Triton circles backwards; what the planet suffers. A small moon needs dozens of turns until the ring closes: it is shown circling slower, and the page says how much.
