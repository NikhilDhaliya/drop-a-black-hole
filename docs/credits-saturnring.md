# Saturn's ring out of single pieces

`src/physics/saturnring.ts` (how dense it is, how it turns), `src/scene/ringlets.ts` and `src/scene/kepler.ts` (the graphics chip), `src/physics/pulls.ts` (where the heavy bodies were), `tools/ring.mjs` (makes the profile). Tests: `tests/saturnring.test.mjs`, `tests/pulls.test.mjs`, `tests/check-ring.mjs`. All pages below were opened on 27 December 2026. The show "A moon becomes a ring" is another thing: `docs/credits-ring.md`.

## Measured
- **How dense it is at each distance.** On 18 August 2008 the star beta Centauri went behind the ring, and Cassini's ultraviolet instrument counted how much of its light came through: [the file](https://pds-rings.seti.org/holdings/volumes/COUVIS_8xxx/COUVIS_8001/data/UVIS_HSP_2008_231_BETCEN_I_TAU10KM.TAB), one number for each 10 km. Colwell, Jerousek, Becker and Esposito, "Cassini Orbiter Saturn UVIS Ring Stellar Occultations 3.0", CO-SR-UVIS-HSP-2/4-OCC-V3.0, NASA Planetary Data System, 2020; how such files are made: Colwell and others 2010, AJ 140, 1569. `tools/ring.mjs` takes the light that comes through, averages it over 100 km, and keeps 667 numbers. Data of the Planetary Data System [are in the public domain](https://pds-ppi.igpp.ucla.edu/faq.jsp).
- **Its edges**, as a check: [the table of the PDS Ring-Moon Systems Node](https://pds-rings.seti.org/saturn/saturn_rings_table.html). C ring 74,491 to 91,975 km from the middle of Saturn, B ring to 117,570, A ring 122,050 to 136,770 with the Encke gap at 133,423 to 133,745, F ring at about 140,000. In the file the outer edge of the B ring is 85 km farther in, because Mimas makes it swing.
- **What it is made of.** Almost pure water ice, pieces from about 1 cm to 10 m ([Tiscareno 2011](https://arxiv.org/abs/1112.3305)), a sheet about 10 m thick ([Charnoz and others 2018](https://arxiv.org/abs/1805.08963)).
- **How it lies.** At right angles to Saturn's axis: north pole at right ascension 40.589°, declination 83.537° (IAU, in NASA's [pck00011.tpc](https://naif.jpl.nasa.gov/pub/naif/generic_kernels/pck/pck00011.tpc)).
- **How heavy and wide Saturn is.** GM = 37,931,206.23 km³/s² (Jacobson 2022, AJ 164, 199), mean radius 58,232 km ([JPL](https://ssd.jpl.nasa.gov/planets/phys_par.html)).

## Worked out
- As long as nothing heavy is near, each piece goes round on a circle, as fast as Saturn's pull makes it. At the outer edge of the A ring that is 14.33 hours. With Saturn's flattening, which is left out here, it is 14.30 ([El Moutamid and others 2016](https://arxiv.org/abs/1510.00434)).
- Something pulls the ring apart by the difference between its pull on the near and on the far side: weight over the cube of the distance. When that is more than 1/10,000 of what Saturn does at the ring's outer edge, all pieces are let go. The Sun does 3 billionths, Titan 3 ten-millionths. The same happens when somebody changes Saturn's weight or takes it away.
- From then on Saturn and up to three others pull on each piece. It follows its exact orbit round the one that pulls it apart the most (universal variables; Laguerre and Conway 1986), the others push it at every step. Close to a hole gravity is stronger than Newton's (Paczyński and Wiita 1980). What hits Saturn is gone.
- The pieces are counted from Saturn, which falls itself. When Saturn is gone, they are counted from what took it, or from the Sun.
- Checked against the page's own gravity (`tests/check-ring.mjs`), 40 pieces each. This was run on a computer without a graphics card, which takes longer steps than a usual one: a hole a third as heavy as Saturn passes about 6,000 km outside the ring; 2.9 days later the same 12 are gone in both, the 28 left are spread over 690,000 km, the middle one of them is 3,800 km off and nine of ten less than 28,000. Saturn at half its weight, 2.2 days: none is gone, 56 and 240 km. Saturn taken away, 1.5 days: they are spread over 2.3 million km, 2,600 and 4,600 km. A hole as heavy as the Sun at 3.6 million km, 3.1 days: the same 27 are gone, the 13 left are spread over 110,000 km, twelve of them less than 7,200 km off and one 40,000: it passed the hole so closely that the least difference grows.

## Left out
- The pieces do not pull on each other and never collide. In the real ring they bump into each other gently about once in every turn, and that keeps it flat ([Tiscareno 2011](https://arxiv.org/abs/1112.3305)). So a ring torn apart here does not settle into a new one.
- They do not pull on Saturn or the moons. The whole ring weighs about 0.4 of the moon Mimas (Iess and others 2019).
- Moons do not pull on it, so there are no waves in it.
- The thin D ring inside and the wide faint ones outside (G, E, Phoebe) are not there.

## Drawn by us
- 262,144 dots on a computer, 65,536 on a phone, fewer when the graphics card cannot keep up. Each stands for far more pieces than anybody could count. A dot is about 45 km wide, but never less than one point of the screen and never more than three.
- The colours are those of the picture from Solar System Scope (see `CREDITS.md`). It was laid over the profile to find out how far it reaches: 69,350 to 141,030 km.
- How much light is held back was measured in ultraviolet light and straight through. For the eye, and from other sides, it is a little different.
- The ring looks equally bright from both sides. In truth the side away from the Sun is much darker, and its dense parts are dark there ([NASA](https://science.nasa.gov/photojournal/night-side-ringplane/)).
- While the ring is whole, no piece is shown going round more than once in five seconds, however fast time runs. From afar it is drawn as a plain sheet, without dots.
- Ring and Saturn are drawn at their mean width. In truth Saturn is wider at its equator, 60,268 km.
